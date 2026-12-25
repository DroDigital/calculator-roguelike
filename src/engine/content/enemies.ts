import { digitsFor, hurt } from '../core.ts';
import type { Hit } from '../hit.ts';
import { reverseDigits } from '../numbers.ts';
import { int, pick, rand, shuffle } from '../rng.ts';
import type { Ev, Fight, Outcome, Run, Stats } from '../types.ts';

interface Ctx { run: Run; f: Fight; ev: Ev[] }

export interface EnemyDef {
  id: string;
  name: string;
  /** chapters it can turn up in */
  chapters: number[];
  tier: 'normal' | 'elite' | 'boss';
  /** multipliers on the chapter's usual size and bite */
  hp: number;
  atk: number;
  /** its trick, in one breath */
  quirk: string;
  /** what it is like */
  line: string;
  /** patterns don't count */
  blind?: boolean;
  /** no previews, no health */
  hidden?: boolean;
  stats?: Partial<Stats>;
  bend?: (v: number, h: Hit) => number;
  damage?: (d: number, h: Hit) => number;
  fightStart?: (x: Ctx) => void;
  turnStart?: (x: Ctx) => void;
  turnEnd?: (x: Ctx) => void;
  /** this turn's bite, given the usual one */
  bite?: (base: number, x: Ctx) => number;
  hit?: (x: Ctx & { out: Outcome; digits: number }) => void;
  /** return the number it comes back as, or 0 to die */
  dying?: (x: Ctx & { exact: boolean }) => number;
}

const odd = (v: number) => Math.abs(v % 2) === 1;
const PI = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4];

const quirk = (x: Ctx, text: string) => x.ev.push({ t: 'quirk', text });

/** Take keys out for the rest of the fight. */
export function jam(x: Ctx, slots: number[]): void {
  if (!slots.length) return;
  const { f } = x;
  for (const s of slots) {
    f.lit = f.lit.filter((k) => k !== s);
    f.bag = f.bag.filter((k) => k !== s);
    f.spent = f.spent.filter((k) => k !== s);
    f.jammed.push(s);
  }
  x.ev.push({ t: 'jam', slots });
}

const LIST: EnemyDef[] = [
  // ── 1 · Arithmetic
  { id: 'fry', name: 'Small Fry', chapters: [], tier: 'normal', hp: 0.5, atk: 0.6, quirk: 'No tricks.', line: 'Its first day.' },
  { id: 'oddball', name: 'Oddball', chapters: [1, 2], tier: 'normal', hp: 0.8, atk: 1, quirk: 'Even results do half.', line: 'Not like the others.',
    damage: (d, h) => (odd(h.value) ? d : d / 2) },
  { id: 'even', name: 'Break Even', chapters: [1, 2], tier: 'normal', hp: 0.8, atk: 1, quirk: 'Odd results do half.', line: 'Never up, never down.',
    damage: (d, h) => (odd(h.value) ? d / 2 : d) },
  { id: 'plusone', name: 'Plus One', chapters: [1, 2], tier: 'normal', hp: 0.85, atk: 0.9, quirk: 'Grows by a tenth every turn.', line: 'Wasn’t on the list.',
    turnEnd: (x) => regrow(x, 0.1) },
  { id: 'takeaway', name: 'Takeaway', chapters: [1, 2], tier: 'normal', hp: 0.9, atk: 0.9, quirk: 'Takes one of your keys every turn. You get them back.', line: 'Do you want fries with that?',
    turnEnd: (x) => { const from = x.f.lit.length ? x.f.lit : x.f.bag; if (x.f.lit.length + x.f.bag.length + x.f.spent.length > 5 && from.length) jam(x, [pick(x.run, 'enemy', from)]); } },
  { id: 'table', name: 'Times Table', chapters: [1], tier: 'normal', hp: 1.25, atk: 0.7, quirk: 'No tricks. Just sturdy.', line: 'Four legs. Seats twelve.' },

  // ── 2 · Geometry
  { id: 'hippo', name: 'Hippotenuse', chapters: [2, 3], tier: 'normal', hp: 1.15, atk: 1, quirk: 'Bites every other turn, twice as hard.', line: 'The long side of the river.',
    bite: (b, { f }) => (f.turn % 2 ? 0 : b * 2.1) },
  { id: 'perry', name: 'Perry Meter', chapters: [2, 3], tier: 'normal', hp: 0.95, atk: 0.9, quirk: 'Every = costs 1¢. No change? 3 battery.', line: 'Two hours maximum.',
    hit: (x) => { if (x.run.cents > 0) { x.run.cents--; x.ev.push({ t: 'cents', n: -1 }); } else hurt(x.run, 3, 'cost', x.ev); } },
  { id: 'bus', name: 'Rhom Bus', chapters: [2, 3], tier: 'normal', hp: 0.9, atk: 1, quirk: 'Runs over your highest lit key every turn.', line: 'Stops for nobody.',
    turnStart: (x) => {
      const { f, run } = x;
      if (f.lit.length < 2) return;
      const top = f.lit.reduce((a, b) => (digit(run, f, b) > digit(run, f, a) ? b : a));
      f.lit = f.lit.filter((s) => s !== top);
      f.spent.push(top);
      x.ev.push({ t: 'dim', slots: [top] });
    } },
  { id: 'acute', name: 'Acute Angle', chapters: [2, 3], tier: 'normal', hp: 0.95, atk: 0.9, quirk: 'Your first hit each turn does half.', line: 'Aw. Look at it.',
    damage: (d, h) => (h.nth === 1 ? d / 2 : d) },
  { id: 'obtuse', name: 'Obtuse Angle', chapters: [2, 3], tier: 'normal', hp: 0.8, atk: 0.9, quirk: 'Doesn’t get it. Patterns don’t count.', line: 'You would have to explain the joke.', blind: true },
  { id: 'polly', name: 'Polly Gon', chapters: [2, 3, 4], tier: 'normal', hp: 0.95, atk: 1, quirk: 'A result you have already used in this fight does nothing.', line: 'Heard that one. Heard that one.',
    damage: (d, h) => (h.t.results.includes(h.value) ? 0 : d) },

  // ── 3 · Algebra
  { id: 'variable', name: 'The Variable', chapters: [3, 4], tier: 'normal', hp: 1, atk: 1, quirk: 'Its bite is different every turn.', line: 'Could be anything, really.',
    bite: (b, { run }) => b * (0.2 + rand(run, 'enemy') * 1.7) },
  { id: 'imaginary', name: 'Imaginary Friend', chapters: [3, 4], tier: 'normal', hp: 0.55, atk: 1, quirk: 'Every second hit goes straight through it.', line: 'The square root of minus one.',
    damage: (d, h) => (h.t.fightHits % 2 ? 0 : d) },
  { id: 'slope', name: 'Slippery Slope', chapters: [3, 4, 5], tier: 'normal', hp: 0.85, atk: 1, quirk: 'Results have to climb. One that isn’t bigger than the last does nothing.', line: 'First it is one little sum.',
    damage: (d, h) => (h.t.turnHits > 0 && h.value <= (h.t.last ?? 0) ? 0 : d) },
  { id: 'like', name: 'Like Terms', chapters: [3, 4], tier: 'normal', hp: 0.85, atk: 1, quirk: 'Results where no digit appears twice do half.', line: 'They finish each other’s.',
    damage: (d, h) => { const s = String(Math.abs(h.value)); return new Set(s).size === s.length ? d / 2 : d; } },

  // ── 4 · Statistics
  { id: 'outlier', name: 'Outlier', chapters: [4, 5], tier: 'normal', hp: 0.65, atk: 1, quirk: 'Only your biggest hit each turn counts.', line: 'Works alone.',
    damage: (d, h) => (h.t.turnHits ? Math.max(0, d - h.t.bestDamage) : d) },
  { id: 'deviant', name: 'Standard Deviant', chapters: [4, 5], tier: 'normal', hp: 1, atk: 1, quirk: 'Hits do anything from half to one and a half.', line: 'Within two of normal.',
    damage: (d, h) => { h.unsure = true; return d * (h.roll ? 0.5 + h.roll() : 1); } },
  { id: 'bell', name: 'Bell Curve', chapters: [4, 5], tier: 'normal', hp: 1, atk: 1, quirk: 'Your second hit each turn does double. The others do two thirds.', line: 'Best in the middle.',
    damage: (d, h) => (h.nth === 2 ? d * 2 : (d * 2) / 3) },
  { id: 'pie', name: 'Pie Chart', chapters: [4, 5], tier: 'normal', hp: 0.9, atk: 0.9, quirk: 'Grows back an eighth every turn.', line: '73% crust.',
    turnEnd: (x) => regrow(x, 0.125) },

  // ── 5 · Calculus
  { id: 'tangent', name: 'Tangent', chapters: [5, 6], tier: 'normal', hp: 0.9, atk: 1, quirk: 'Goes off on one. Your lit keys change after every =.', line: 'Anyway, as I was saying.',
    hit: (x) => {
      const { f, run } = x;
      if (f.hp <= 0 || !f.lit.length) return;
      const n = f.lit.length;
      f.bag = shuffle(run, 'enemy', f.bag.concat(f.spent, f.lit));
      f.spent = [];
      f.lit = f.bag.splice(0, n);
      x.ev.push({ t: 'draw', slots: f.lit.slice() });
    } },
  { id: 'hospital', name: 'L’Hôpital', chapters: [5, 6], tier: 'normal', hp: 0.85, atk: 1, quirk: 'At half its number it checks in and gets 30% back. Once.', line: 'Take a ticket.',
    hit: (x) => { if (x.f.hp > 0 && x.f.hp <= x.f.max / 2 && !x.f.mem.in) { x.f.mem.in = 1; quirk(x, 'Checked in.'); regrow(x, 0.3); } } },
  { id: 'integral', name: 'The Integral', chapters: [5, 6], tier: 'normal', hp: 1, atk: 0.75, quirk: 'It all adds up. Its bite grows by half every turn.', line: 'The area under your curve.',
    bite: (b, { f }) => b * 1.5 ** (f.turn - 1) },
  { id: 'tiny', name: 'Infinitesimal', chapters: [5, 6], tier: 'normal', hp: 0.8, atk: 1, quirk: 'Too small to see. Results that don’t fill the display miss.', line: 'Hello? Down here.',
    damage: (d, h) => (String(Math.abs(h.value)).length < digitsNow(h.run) ? 0 : d) },
  { id: 'gap', name: 'Discontinuity', chapters: [5, 6], tier: 'normal', hp: 0.95, atk: 1, quirk: 'One of your operators is out of order each turn.', line: 'Mind the',
    turnStart: (x) => { x.f.mem.out = 1 + int(x.run, 'enemy', x.run.ops.length); } },

  // ── 6 · Zero
  { id: 'suspect', name: 'Prime Suspect', chapters: [6], tier: 'normal', hp: 0.95, atk: 1, quirk: 'PRIME hits do triple. The rest do three quarters.', line: 'Only answers to itself. And 1.',
    damage: (d, h) => (h.has('prime') ? d * 3 : d * 0.75) },
  { id: 'pirate', name: 'Pi Rate', chapters: [6], tier: 'normal', hp: 1, atk: 0.9, quirk: 'Steals 3¢ a turn.', line: 'Three, point one four, arr.',
    turnEnd: (x) => { const n = Math.min(3, x.run.cents); if (n) { x.run.cents -= n; x.ev.push({ t: 'cents', n: -n }); } } },
  { id: 'googol', name: 'Googol', chapters: [6], tier: 'normal', hp: 1.5, atk: 0.75, quirk: 'No tricks. Just enormous.', line: 'One, and a hundred noughts.' },
  { id: 'irrational', name: 'Irrational', chapters: [6], tier: 'normal', hp: 1, atk: 1, quirk: 'Bites for four times the next digit of pi.', line: 'Goes on and on.',
    bite: (_b, { f }) => 4 * PI[(f.turn - 1) % PI.length]! },

  // ── the hard ones
  { id: 'borrower', name: 'The Borrower', chapters: [1, 2], tier: 'elite', hp: 0.9, atk: 1, quirk: 'Borrows one of your stickers until you win.', line: 'You’ll get it straight back.',
    fightStart: (x) => {
      if (!x.run.stickers.length) return;
      const s = pick(x.run, 'enemy', x.run.stickers);
      x.f.mem[`off${s.uid}`] = 1;
    } },
  { id: 'bean', name: 'Bean Counter', chapters: [1, 2, 3], tier: 'elite', hp: 0.95, atk: 0.7, quirk: 'Its bite grows by 1 for every digit you use.', line: 'It is keeping track.',
    hit: (x) => { x.f.atk += x.digits; } },
  { id: 'hexagon', name: 'Hexagon', chapters: [2, 3, 4], tier: 'elite', hp: 1, atk: 0.9, quirk: 'Puts a hex on two keys. Using one costs 6 battery.', line: 'Six sides, all of them bad.',
    fightStart: (x) => { const s = shuffle(x.run, 'enemy', x.run.pad.map((k, i) => (k ? i : -1)).filter((i) => i >= 0)); x.f.mem[`hex${s[0]}`] = 1; if (s.length > 1) x.f.mem[`hex${s[1]}`] = 1; } },
  { id: 'lowest', name: 'Lowest Common Denominator', chapters: [3, 4, 5], tier: 'elite', hp: 0.42, atk: 1, quirk: 'Every digit of your result counts as the lowest one.', line: 'It will drag you down to its level.',
    damage: (d, h) => { const s = String(Math.abs(h.value)); const low = [...s].sort()[0]!; return h.value ? d * (Number(low.repeat(s.length)) / Math.abs(h.value)) : 0; } },
  { id: 'margin', name: 'Margin of Error', chapters: [4, 5, 6], tier: 'elite', hp: 0.13, atk: 1, quirk: 'Your display is one digit shorter.', line: 'Plus or minus you.', stats: { digits: -1 } },
  { id: 'asymptote', name: 'Asymptote', chapters: [5, 6], tier: 'elite', hp: 0.95, atk: 1, quirk: 'The first time it should reach 0, it stops at 1.', line: 'So close. Always so close.',
    dying: (x) => { if (x.f.mem.near) return 0; x.f.mem.near = 1; quirk(x, 'Not quite.'); return 1; } },
  { id: 'perfect', name: 'Perfectionist', chapters: [5, 6], tier: 'elite', hp: 0.6, atk: 1, quirk: 'Hits with no pattern do nothing.', line: '496. Not 495.',
    damage: (d, h) => (h.patterns.length ? d : 0) },

  // ── chapter tests
  { id: 'pemdas', name: 'General Pemdas', chapters: [1], tier: 'boss', hp: 0.85, atk: 1, quirk: 'Never the same operator twice in a row. The second one does nothing.', line: 'There is an ORDER to these things.',
    damage: (d, h) => (h.op && h.t.lastOp === h.op ? 0 : d) },
  { id: 'remainder', name: 'The Remainder', chapters: [1], tier: 'boss', hp: 0.8, atk: 1, quirk: 'Unless you finish on a perfect zero, it comes back once at a quarter of its size.', line: 'There’s always something left over.',
    dying: (x) => { if (x.exact || x.f.mem.back) return 0; x.f.mem.back = 1; quirk(x, 'Remainder.'); return Math.ceil(x.f.max / 4); } },
  { id: 'cumference', name: 'Sir Cumference', chapters: [2], tier: 'boss', hp: 0.95, atk: 1, quirk: 'His shield takes your first hit every turn.', line: 'He got that size from too much pi.',
    damage: (d, h) => (h.nth === 1 ? 0 : d) },
  { id: 'symmetry', name: 'Miss Symmetry', chapters: [2], tier: 'boss', hp: 0.85, atk: 1, quirk: 'Every result goes in backwards.', line: '.sdrawkcab ti daer ehS',
    bend: (v) => reverseDigits(v) },
  { id: 'x', name: 'X', chapters: [3], tier: 'boss', hp: 0.85, atk: 0.95, quirk: 'You can’t see what = will do, or what is left of it.', line: 'Stop asking. She’s not coming back.', hidden: true },
  { id: 'balance', name: 'The Equation', chapters: [3], tier: 'boss', hp: 0.95, atk: 0.7, quirk: 'Whatever you do to one side: every = costs you 3 battery.', line: 'It has to be fair.',
    hit: (x) => { hurt(x.run, 3, 'cost', x.ev); } },
  { id: 'mean', name: 'The Mean', chapters: [4], tier: 'boss', hp: 0.85, atk: 1.1, quirk: 'Every hit is averaged with the one before it.', line: 'It isn’t personal. It’s everybody.',
    damage: (d, h) => (h.t.turnHits ? (d + h.t.lastDamage) / 2 : d) },
  { id: 'house', name: 'The House', chapters: [4], tier: 'boss', hp: 0.75, atk: 1, quirk: 'Names a digit every turn. Results with it in do nothing.', line: 'Always wins. In the long run.',
    turnStart: (x) => { x.f.mem.digit = int(x.run, 'enemy', 10); quirk(x, `No ${x.f.mem.digit}s.`); },
    damage: (d, h) => (h.count(h.f.mem.digit ?? -1) ? 0 : d) },
  { id: 'limit', name: 'The Limit', chapters: [5], tier: 'boss', hp: 1, atk: 1, quirk: 'No hit can take more than half of what’s left, until there’s hardly anything left.', line: 'It gets nearer and nearer.',
    damage: (d, h) => (h.f.hp > h.f.max * 0.02 ? Math.min(d, Math.ceil(h.f.hp / 2)) : d) },
  { id: 'derivative', name: 'Dr. Derivative', chapters: [5], tier: 'boss', hp: 0.95, atk: 1, quirk: 'Every turn, every key on your pad goes down by 1.', line: 'Constants vanish. You are a constant.',
    turnStart: (x) => {
      const { run, f } = x;
      if (f.turn === 1) return;
      const slots: number[] = [];
      run.pad.forEach((k, i) => { if (k && digit(run, f, i) > 0) { f.bent[i] = digit(run, f, i) - 1; slots.push(i); } });
      x.ev.push({ t: 'bend', slots });
    } },
  { id: 'nought', name: 'Zero', chapters: [6], tier: 'boss', hp: 1.15, atk: 1.1, quirk: 'Every turn it turns one of your keys into a 0. Fill it until it overflows.', line: 'It was here first.',
    turnStart: (x) => {
      const { run, f } = x;
      const live = run.pad.map((_, i) => i).filter((i) => run.pad[i] && digit(run, f, i) !== 0);
      if (!live.length) return;
      const s = pick(run, 'enemy', live);
      f.bent[s] = 0;
      x.ev.push({ t: 'bend', slots: [s] });
    } },
];

const digit = (run: Run, f: Fight, slot: number) => f.bent[slot] ?? run.pad[slot]!.d;
const digitsNow = (run: Run) => digitsFor(run.chapter) + (run.perm.digits ?? 0);

function regrow(x: Ctx, part: number): void {
  const { f } = x;
  const from = f.hp;
  f.hp = Math.min(f.max, f.hp + Math.round(f.max * part));
  if (f.hp !== from) x.ev.push({ t: 'enemy', hp: f.hp, from });
}

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const ENEMY_IDS = LIST.map((e) => e.id);
export const poolFor = (chapter: number, tier: EnemyDef['tier']): EnemyDef[] =>
  LIST.filter((e) => e.tier === tier && e.chapters.includes(((chapter - 1) % 6) + 1));

const rubbed = new Map<string, EnemyDef>();
/** The number as it is right now: an eraser takes its trick away. */
export function foe(f: Fight): EnemyDef {
  const def = ENEMIES[f.enemy]!;
  if (!f.mem.rubbed) return def;
  let bare = rubbed.get(def.id);
  if (!bare) {
    const { id, name, chapters, tier, hp, atk, line } = def;
    rubbed.set(id, (bare = { id, name, chapters, tier, hp, atk, line, quirk: 'Rubbed out.' }));
  }
  return bare;
}
