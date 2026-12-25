import { heal, hurt, pay } from '../core.ts';
import type { Hit } from '../hit.ts';
import { reverseDigits, sortDigitsDown } from '../numbers.ts';
import { PATTERNS, patternsOf, type PatternId } from '../patterns.ts';
import { chance } from '../rng.ts';
import type { Ev, Fight, Run, Src, Stats, Sticker } from '../types.ts';
import { nearestWord } from '../words.ts';

export interface StickerDef {
  id: string;
  name: string;
  /** 0 common, 1 uncommon, 2 rare */
  rarity: 0 | 1 | 2;
  text: string;
  /** for stickers that keep count */
  now?: (s: Sticker, run: Run) => string;
  start?: number;
  stats?: Partial<Stats>;
  /** changes the answer itself */
  bend?: (v: number, h: Hit, s: Sticker, limit: number) => number;
  /** changes the multiplier */
  score?: (h: Hit, s: Sticker) => void;
  /** after a hit has landed for real */
  landed?: (h: Landed, s: Sticker) => void;
  fightStart?: (x: Ctx, s: Sticker) => void;
  turnStart?: (x: Ctx, s: Sticker) => void;
  turnEnd?: (x: Ctx, s: Sticker) => void;
  overflow?: (x: Ctx, s: Sticker) => void;
  won?: (x: Ctx & { exact: boolean; line: (label: string, cents: number) => void }, s: Sticker) => void;
}

export interface Ctx { run: Run; f: Fight; ev: Ev[]; by: Src }
export interface Landed extends Ctx { value: number; patterns: readonly PatternId[]; peel: (why: string) => void }

const isOdd = (v: number) => Math.abs(v % 2) === 1;
const divides = (d: number, v: number) => v !== 0 && v % d === 0;
const bits = (n: number) => { let c = 0; for (let x = n; x; x &= x - 1) c++; return c; };

/** ×n when the hit has the pattern. */
const boost = (p: PatternId, n: number) => (h: Hit) => { if (h.has(p)) h.times(n); };

const CORNERS = [0, 2, 9, 11];
/** Every line of three on a pad three wide and four tall. */
export const LINES: number[][] = (() => {
  const out: number[][] = [];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 3; x++) {
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]] as const) {
        const ex = x + dx * 2;
        const ey = y + dy * 2;
        if (ex >= 0 && ex < 3 && ey < 4) out.push([0, 1, 2].map((k) => (y + dy * k) * 3 + x + dx * k));
      }
    }
  }
  return out;
})();

const LIST: StickerDef[] = [
  // ── common
  { id: 'star', name: 'Gold Star', rarity: 0, text: '+4 mult.', score: (h) => h.plus(4) },
  { id: 'even', name: 'Even Keel', rarity: 0, text: 'Even results: +6 mult.', score: (h) => { if (!isOdd(h.value)) h.plus(6); } },
  { id: 'odd', name: 'Odd Socks', rarity: 0, text: 'Odd results: +6 mult.', score: (h) => { if (isOdd(h.value)) h.plus(6); } },
  { id: 'barcode', name: 'Barcode', rarity: 0, text: 'Adds the last digit of the result to mult.', score: (h) => h.plus(Math.abs(h.value % 10)) },
  { id: 'seven', name: 'Lucky Seven', rarity: 0, text: '+4 mult for each 7 in the result.', score: (h) => h.plus(4 * h.count(7)) },
  { id: 'snowman', name: 'Snowman', rarity: 0, text: '+4 mult for each 8 in the result.', score: (h) => h.plus(4 * h.count(8)) },
  { id: 'zero', name: 'Zero Sugar', rarity: 0, text: '+4 mult for each 0 in the result.', score: (h) => h.plus(4 * h.count(0)) },
  { id: 'banana', name: 'Banana 4011', rarity: 0, text: '+2 mult for each 4, 0 or 1 in the result.', score: (h) => h.plus(2 * (h.count(4) + h.count(0) + h.count(1))) },
  { id: 'times', name: 'Times New Roman', rarity: 0, text: '× hits: +5 mult.', score: (h) => { if (h.op === 'mul') h.plus(5); } },
  { id: 'plus', name: 'Plus Size', rarity: 0, text: '+ hits: +9 mult.', score: (h) => { if (h.op === 'add') h.plus(9); } },
  { id: 'minus', name: 'Reduced to Clear', rarity: 0, text: '− hits: +9 mult.', score: (h) => { if (h.op === 'sub') h.plus(9); } },
  { id: 'work', name: 'Show Your Work', rarity: 0, text: 'Every digit in the chain counts twice.', score: (h) => h.plus(h.digits) },
  { id: 'five', name: 'High Five', rarity: 0, text: 'Results that divide by 5: +7 mult.', score: (h) => { if (divides(5, h.value)) h.plus(7); } },
  { id: 'nine', name: 'Cloud Nine', rarity: 0, text: 'Results that divide by 9: +9 mult.', score: (h) => { if (divides(9, h.value)) h.plus(9); } },
  { id: 'dozen', name: 'Dozen Eggs', rarity: 0, text: 'Results that divide by 12: +12 mult.', score: (h) => { if (divides(12, h.value)) h.plus(12); } },
  { id: 'third', name: 'Checked by No. 3', rarity: 0, text: 'Your third calculation each turn: +10 mult.', score: (h) => { if (h.nth === 3) h.plus(10); } },
  { id: 'ribbon', name: 'First Place', rarity: 0, text: 'Your first calculation each turn: ×3 mult.', score: (h) => { if (h.nth === 1) h.times(3); } },
  { id: 'corner', name: 'Corner Shop', rarity: 0, text: '+3 mult for each corner key in the chain.', score: (h) => h.plus(3 * h.keys.filter((k) => CORNERS.includes(k)).length) },
  { id: 'smile', name: 'Sticker Collection', rarity: 1, text: '+2 mult for every sticker you have.', score: (h) => h.plus(2 * h.run.stickers.length) },
  { id: 'fragile', name: 'Fragile', rarity: 0, text: '×3 mult. Falls off after 9 hits.', start: 9, now: (s) => `${s.n} left.`,
    score: (h, s) => { if (s.n > h.ahead) h.times(3); },
    landed: (x, s) => { if (--s.n <= 0) x.peel('It fell off.'); } },
  { id: 'note', name: 'Sticky Note', rarity: 0, text: 'The first digit you press each turn stays lit.' },
  { id: 'apple', name: 'Teacher’s Apple', rarity: 0, text: 'Recharge 6 after every fight.', won: (x) => heal(x.run, 6, x.ev, x.by) },
  { id: 'cell', name: 'Solar Cell', rarity: 0, text: 'Recharge 2 at the start of every turn.', turnStart: (x) => heal(x.run, 2, x.ev, x.by) },
  { id: 'surge', name: 'Surge Protector', rarity: 0, text: 'Every bite does 4 less.', stats: { armor: 4 } },
  { id: 'piggy', name: 'Piggy Bank', rarity: 0, text: 'After every fight: 1¢ for each 4¢ you have, up to 6¢.',
    won: (x) => x.line('Piggy Bank', Math.min(6, Math.floor(x.run.cents / 4))) },
  { id: 'price', name: 'Priced to Sell', rarity: 0, text: 'Results ending in 9 pay 1¢.', landed: (x) => { if (Math.abs(x.value % 10) === 9) pay(x.run, 1, x.ev, x.by); } },
  { id: 'scratch', name: 'Scratch Card', rarity: 0, text: 'Every hit has a 1 in 5 chance of 3¢.', landed: (x) => { if (chance(x.run, 'fight', 0.2)) pay(x.run, 3, x.ev, x.by); } },
  { id: 'student', name: 'Student Discount', rarity: 0, text: 'The store takes a quarter off.', stats: { discount: 25 } },

  // ── uncommon: pattern stickers
  { id: 'rib', name: 'Prime Rib', rarity: 1, text: 'PRIME hits: ×2 mult.', score: boost('prime', 2) },
  { id: 'there', name: 'Be There', rarity: 1, text: 'SQUARE hits: ×2.5 mult.', score: boost('square', 2.5) },
  { id: 'ice', name: 'Ice Cube', rarity: 1, text: 'CUBE hits: ×4 mult.', score: boost('cube', 4) },
  { id: 'racecar', name: 'Racecar', rarity: 1, text: 'MIRROR hits: ×3 mult.', score: boost('mirror', 3) },
  { id: 'record', name: 'Broken Record', rarity: 1, text: 'REPEAT hits land three times.', score: (h) => { if (h.has('repeat')) h.again(2); } },
  { id: 'ladder', name: 'Step Ladder', rarity: 1, text: 'STAIRS hits: ×6 mult.', score: boost('stairs', 6) },
  { id: 'round', name: 'Round Trip', rarity: 1, text: 'ROUND hits: ×2 mult, and 1¢.', score: boost('round', 2), landed: (x) => { if (x.patterns.includes('round')) pay(x.run, 1, x.ev, x.by); } },
  { id: 'strip', name: 'Power Strip', rarity: 1, text: '2ⁿ hits: ×2 mult, and they don’t use up a calculation.', score: (h) => { if (h.has('pow2')) { h.times(2); h.free = true; } } },
  { id: 'pins', name: 'Bowling Pins', rarity: 1, text: 'TRIANGLE hits: ×3 mult.', score: boost('triangle', 3) },
  { id: 'snail', name: 'Golden Snail', rarity: 1, text: 'FIBONACCI hits: ×4 mult.', score: boost('fib', 4) },
  { id: 'bee', name: 'Spelling Bee', rarity: 1, text: 'WORD hits: ×4 mult.', score: boost('word', 4) },
  { id: 'autograph', name: 'Autograph', rarity: 1, text: 'FAMOUS hits: ×4 mult.', score: boost('famous', 4) },
  { id: 'variety', name: 'Variety Pack', rarity: 1, text: '+3 mult for each different pattern you have hit this fight.',
    score: (h) => { let m = h.t.seen; for (const p of h.patterns) m |= 1 << PATTERNS.indexOf(p); h.plus(3 * bits(m)); } },
  { id: 'major', name: 'Double Major', rarity: 1, text: 'Hits with two or more patterns: ×2 mult.', score: (h) => { if (h.patterns.length > 1) h.times(2); } },

  // ── uncommon: everything else
  { id: 'pie', name: 'Pi Day', rarity: 1, text: 'Results with a 3, a 1 and a 4 in them: ×3.14 mult.', score: (h) => { if (h.count(3) && h.count(1) && h.count(4)) h.times(3.14); } },
  { id: 'answer', name: 'The Answer', rarity: 1, text: 'Results that divide by 42: ×4.2 mult.', score: (h) => { if (divides(42, h.value)) h.times(4.2); } },
  { id: 'tictac', name: 'Tic-Tac-Toe', rarity: 1, text: 'Once the keys you pressed this turn make a line of three on the pad: ×2 mult.',
    score: (h) => { const k = h.turnKeys; if (LINES.some((l) => l.every((c) => k.includes(c)))) h.times(2); } },
  { id: 'less', name: 'Less Is More', rarity: 1, text: 'Chains of one or two digits: ×2.5 mult.', score: (h) => { if (h.digits <= 2) h.times(2.5); } },
  { id: 'masher', name: 'Button Masher', rarity: 1, text: 'Pressing = on its own: +5 mult, then +10, then +15.', score: (h) => { if (h.p.kind === 'repeat') h.plus(5 * (h.t.mash + 1)); } },
  { id: 'gap', name: 'Mind the Gap', rarity: 1, text: '+3 mult for every empty slot on your keypad.', now: (_, r) => `Now +${3 * gaps(r)}.`, score: (h) => h.plus(3 * gaps(h.run)) },
  { id: 'offby', name: 'Near Enough', rarity: 1, text: 'A result with no pattern turns into the nearest one that has one, up to 3 away.', bend: (v, _h, _s, limit) => nearPattern(v, limit) },
  { id: 'wayup', name: 'This Way Up', rarity: 1, text: 'If a result is bigger backwards, it goes in backwards.', bend: (v) => (v > 0 ? Math.max(v, reverseDigits(v)) : v) },
  { id: 'roundup', name: 'Rounding Up', rarity: 1, text: 'Results round up to the next ten. +3 mult.', bend: (v, _h, _s, limit) => { const r = Math.ceil(v / 10) * 10; return r >= limit ? v : r; }, score: (h) => h.plus(3) },
  { id: 'pipe', name: 'Overflow Pipe', rarity: 1, text: 'Overflow wraps around instead of breaking: you keep the digits that fit. +4 mult when it does.', score: (h) => { if (h.wrapped) h.plus(4); } },
  { id: 'seeme', name: 'See Me After Class', rarity: 1, text: 'With 40 battery or less: ×2.5 mult.', score: (h) => { if (h.run.battery <= 40) h.times(2.5); } },
  { id: 'extra', name: 'Extra Credit', rarity: 1, text: '+3 mult. Every perfect zero adds 6 more, for good.', start: 3, now: (s) => `Now +${s.n}.`, score: (h, s) => h.plus(s.n), won: (x, s) => { if (x.exact) s.n += 6; } },
  { id: 'growth', name: 'Growth Chart', rarity: 1, text: 'Every fight you win adds 2 mult, for good.', start: 2, now: (s) => `Now +${s.n}.`, score: (h, s) => h.plus(s.n), won: (_, s) => { s.n += 2; } },
  { id: 'receipts', name: 'Keep Your Receipts', rarity: 1, text: '+1 mult for every 5¢ you have ever spent.', now: (_, r) => `Now +${Math.floor(r.log.spent / 5)}.`, score: (h) => h.plus(Math.floor(h.run.log.spent / 5)) },
  { id: 'nuke', name: 'Radioactive', rarity: 1, text: '×2 mult. Lose 5 battery every turn.', score: (h) => h.times(2), turnEnd: (x) => hurt(x.run, 5, 'cost', x.ev) },
  { id: 'punch', name: 'Punch Card', rarity: 1, text: 'Every 8th calculation: ×8 mult.', now: (s) => (s.n % 8 === 7 ? 'Next one!' : `${7 - (s.n % 8)} to go.`), score: (h, s) => { if ((s.n + h.ahead) % 8 === 7) h.times(8); }, landed: (_, s) => { s.n++; } },
  { id: 'numlock', name: 'Num Lock', rarity: 1, text: '+1 lit key.', stats: { hand: 1 } },

  // ── rare
  { id: 'carbon', name: 'Carbon Copy', rarity: 2, text: 'Does whatever the sticker to its right does to a hit.' },
  { id: 'lives', name: 'Nine Lives', rarity: 2, text: 'The next time your battery would run out, it goes to 9 instead. Once.' },
  { id: 'order', name: 'Descending Order', rarity: 2, text: 'The digits of every result are sorted, biggest first.', bend: (v) => sortDigitsDown(v) },
  { id: 'foam', name: 'Memory Foam', rarity: 2, text: 'Your chain carries over to the next turn.' },
  { id: 'large', name: 'Large Print', rarity: 2, text: 'Numbers can be one digit longer.', stats: { width: 1 } },
  { id: 'spell', name: 'Spell Check', rarity: 2, text: 'A result within 1% of a word becomes the word.', bend: (v, _h, _s, limit) => { const w = nearestWord(v, v * 0.01); return w !== null && w < limit ? w : v; } },
  { id: 'holo', name: 'Hologram', rarity: 2, text: 'Your third calculation each turn lands twice.', score: (h) => { if (h.nth === 3) h.again(); } },
  { id: 'attend', name: 'Perfect Attendance', rarity: 2, text: 'Every fight you win without an error adds ×0.1 mult. An error starts it again.', now: (s) => `Now ×${(1 + s.n * 0.1).toFixed(1)}.`,
    start: 1, score: (h, s) => h.times(1 + s.n * 0.1), won: (x, s) => { if (!x.f.errors) s.n++; }, overflow: (_, s) => { s.n = 0; } },
  { id: 'overtime', name: 'Overtime', rarity: 2, text: '+1 calculation every turn.', stats: { equals: 1 } },
];

/** Nudged to the closest number with a pattern; the higher one if it is a tie. */
function nearPattern(v: number, limit: number): number {
  if (v <= 0 || patternsOf(v).length) return v;
  for (let d = 1; d <= 3; d++) {
    if (v + d < limit && patternsOf(v + d).length) return v + d;
    if (v - d > 0 && patternsOf(v - d).length) return v - d;
  }
  return v;
}

const gaps = (run: Run) => run.pad.reduce((n, k) => n + (k ? 0 : 1), 0);


export const STICKERS: Record<string, StickerDef> = Object.fromEntries(LIST.map((s) => [s.id, s]));
export const STICKER_IDS: string[] = LIST.map((s) => s.id);
export const STICKER_PRICE = [5, 7, 10] as const;
