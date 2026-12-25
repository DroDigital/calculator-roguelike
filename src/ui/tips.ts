// One, the number you are carrying, talks you through your first few sums and then mostly shuts up.

import { signal } from '@preact/signals';
import { MODELS, OPS, PATTERN, currentPlay, digitAt, isPerfect, preview, resolve, statsOf, type Run } from '../engine/index.ts';
import { ask, meta, saveMeta, screen, shown } from './state.ts';
import { full } from './words.ts';

export interface Tip { id: string; text: string }
export const tip = signal<Tip | null>(null);
/** The key One would press next. */
export const glow = signal<string | null>(null);

const known = (id: string): boolean => meta.value.tips.includes(id);
const learn = (id: string): void => { if (!known(id)) saveMeta((m) => { m.tips.push(id); }); };

interface Rule {
  id: string;
  /** what to say, or null if this isn't the moment */
  when: (r: Run) => string | null | false | undefined;
  /** which key to point at while it is up */
  point?: (r: Run) => string | null;
  /** goes away by itself once this is no longer true */
  live?: boolean;
}

// ───────────────────────── a first sum to try

/** Two digits × one digit: a good hit that doesn't finish the job, and still fits if you press = again. */
export function starter(r: Run): { a: number[]; op: number; b: number[] } | null {
  const f = r.fight!;
  const op = r.ops.findIndex((o) => o.id === 'mul');
  const i = op >= 0 ? op : r.ops.findIndex((o) => !OPS[o.id].unary);
  if (i < 0 || f.lit.length < 3) return null;
  let best: { a: number[]; op: number; b: number[] } | null = null;
  let top = -1;
  for (const x of f.lit) for (const y of f.lit) for (const z of f.lit) {
    if (x === y || y === z || x === z) continue;
    const a = `${digitAt(r, x)}${digitAt(r, y)}`;
    const b = String(digitAt(r, z));
    if (a[0] === '0' || b === '0' || b === '1') continue;
    const out = resolve(r, f, f.trail, { kind: 'typed', op: i, a: Number(a), b: Number(b), bs: b, slots: [x, y, z], digits: 3, fresh: true, lit: [] }, null, true);
    if (out.error) continue;
    const good = Math.min(out.damage, 1e6) / (out.damage >= f.hp ? 1e4 : 1) + (out.value * Number(b) < 10 ** statsOf(r).digits ? 1e7 : 0);
    if (good > top) { top = good; best = { a: [x, y], op: i, b: [z] }; }
  }
  return best;
}
let plan: { a: number[]; op: number; b: number[] } | null = null;
const planText = (r: Run): string => `${plan!.a.map((s) => digitAt(r, s)).join('')} ${OPS[r.ops[plan!.op]!.id].sym} ${plan!.b.map((s) => digitAt(r, s)).join('')}`;
/** The next key of the plan, if what has been typed so far still agrees with it. */
function nextKey(r: Run): string | null {
  const f = r.fight!;
  if (!plan) return null;
  const a = f.a?.slots ?? [];
  if (f.op === null) {
    if (a.some((s, i) => plan!.a[i] !== s)) return null;
    return a.length < plan.a.length ? `key-${plan.a[a.length]}` : `op-${plan.op}`;
  }
  const b = f.b?.slots ?? [];
  if (f.op !== plan.op || b.some((s, i) => plan!.b[i] !== s)) return null;
  return b.length < plan.b.length ? `key-${plan.b[b.length]}` : 'equals';
}

// ───────────────────────── the rules, most urgent first

const fight = (r: Run) => (r.phase === 'fight' && !r.fight!.over ? r.fight! : null);
const clean = (r: Run) => { const f = r.fight!; return !f.a && !f.b && f.op === null; };
const secretly = (r: Run) => r.fight?.enemy === 'x' || !!MODELS[r.model]!.blind;

const RULES: Rule[] = [
  { id: 'sum', live: true, point: nextKey,
    when: (r) => {
      const f = fight(r);
      if (!f || f.trail.fightHits > 0 || f.turn > 1) return null;
      if (clean(r)) plan = starter(r);
      if (!plan) return null;
      if (nextKey(r) === 'equals') { const o = preview(r)!; return `Now press =. ${full(o.value)} times the red number is how hard you hit.`; }
      return `This number’s health is the number. Get it down to 0. Try ${planText(r)}.`;
    } },
  { id: 'overflow', when: (r) => {
    const f = fight(r);
    const o = f && preview(r);
    const p = f && currentPlay(r);
    if (!o || secretly(r) || o.error !== 'overflow' || p!.kind === 'self') return null;
    return `Careful. ${o.raw < 1e12 ? full(o.raw) : 'That'} won’t fit on ${statsOf(r).digits} digits. Press = on that and you get an error: no hit, and 10 battery gone. Go on from here with an operator instead.`;
  } },
  { id: 'zero', when: (r) => (fight(r) && preview(r)?.error === 'zero' ? 'Don’t. Somebody did that once, and that’s why we’re here. It costs 10 battery.' : null) },
  { id: 'again', live: true, point: () => 'equals',
    when: (r) => {
      const f = fight(r);
      const o = f && clean(r) && f.trail.turnHits === 1 && f.eq > 0 ? preview(r) : null;
      return o && !o.error && o.damage > 0 && `Press = again. It repeats the last bit, like any calculator. You get ${statsOf(r).equals} of those a turn.`;
    } },
  { id: 'pattern', when: (r) => {
    const f = fight(r);
    const o = f && !secretly(r) ? preview(r) : null;
    const id = o?.patterns[0];
    if (!o || !id || f!.trail.fightHits === 0) return null;
    return `Oh, ${full(o.value)} is special: ${PATTERN[id].name.toUpperCase()}. ${PATTERN[id].rule} Patterns add to the red number, and that’s how you hurt the big ones.`;
  } },
  { id: 'perfect', when: (r) => {
    const f = fight(r);
    const o = f && !secretly(r) ? preview(r) : null;
    return !!o && o.damage >= f!.hp && !isPerfect(f!, f!.hp, o.damage) && f!.trail.fightHits > 0
      && 'That’ll do it. If you can finish one with almost nothing left over, that’s a perfect zero: 10 battery and 4¢.';
  } },
  { id: 'carry', when: (r) => {
    const f = fight(r);
    return !!f && known('again') && clean(r) && f.trail.turnHits >= 2 && f.eq > 0 && f.trail.acc !== null
      && `You can also carry on from ${full(f.trail.acc)}. Press an operator, then some more digits. Every digit in the chain adds 1 to the red number.`;
  } },
  { id: 'bite', when: (r) => {
    const f = fight(r);
    return f?.turn === 2 && clean(r) && f.trail.turnHits === 0
      && 'No more = left, so it bit you. That’s your battery, top left. You get your = back every turn, and new keys for the ones you used.';
  } },
  { id: 'clear', when: (r) => {
    const f = fight(r);
    return !!f && f.turn >= 2 && known('bite') && clean(r) && f.clears > 0 && f.trail.turnHits === 0 && r.log.fights >= 1
      && 'Bad keys? C swaps the digits you’ve typed for new ones. If you haven’t typed any, it swaps the lot.';
  } },
  { id: 'reward', when: (r) => (r.phase === 'reward' && !!r.reward?.picks.some((p) => p.k === 'sticker') && r.stickers.length === 0
    ? 'Take a sticker. They go on the calculator and change what your hits are worth, left to right.' : null) },
  { id: 'doors', when: (r) => (r.phase === 'doors' && r.doors.length > 1 ? 'Pick one. The tag says what you get for it. The big one at the bottom is the test at the end of the chapter.' : null) },
  { id: 'store', when: (r) => (r.phase === 'store' ? 'The school store. That’s 99. They’ve been nearly a hundred for as long as I’ve known them.' : null) },
  { id: 'test', when: (r) => (r.phase === 'doors' && r.doors[0]?.kind === 'boss' ? 'Here’s the test. Read what it does first. Pass, and your display gets a digit longer.' : null) },
];

// ───────────────────────── things One has worked out over the years

const own = (r: Run, need: string): boolean => {
  const have = r.pad.flatMap((k) => (k ? [k.d] : []));
  return [...need].every((c) => { const i = have.indexOf(Number(c)); if (i < 0) return false; have.splice(i, 1); return true; });
};
const has = (r: Run, id: string): boolean => r.ops.some((o) => o.id === id);
const SECRETS: { id: string; text: string; when: (r: Run) => boolean }[] = [
  { id: 's37', text: 'Between you and me: 37 × 9 is 333. Then press + and =, and = again.', when: (r) => own(r, '379') && has(r, 'mul') && has(r, 'add') },
  { id: 's30', text: 'I like 7 + 30. Then just keep pressing =.', when: (r) => own(r, '730') && has(r, 'add') },
  { id: 'sturn', text: 'Turn a 7738 upside down some time. There’s a word in it. Lots of numbers have one.', when: (r) => r.chapter >= 2 },
  { id: 'shold', text: '+ 0 changes nothing, so it hits with the same answer again. So does ÷ 1. If you like an answer, keep it.', when: (r) => own(r, '0') && has(r, 'add') },
  { id: 'sself', text: 'An operator with no second number uses the one you’ve got. 12 × = is 144.', when: (r) => has(r, 'mul') && r.chapter >= 2 },
  { id: 'sneg', text: 'Careful with −. If an answer goes below zero you’re giving it back.', when: (r) => has(r, 'sub') },
  { id: 'sfew', text: 'Fewer keys isn’t worse. The ones you like come round more often.', when: (r) => r.chapter >= 2 },
  { id: 'sfact', text: '3! is 6. 6! is 720. That’s 3 ! = and then ! =, with one key.', when: (r) => own(r, '3') && has(r, 'fact') },
  { id: 'sfib', text: '5 F 8. Then =, =, =. Rabbits.', when: (r) => own(r, '58') && has(r, 'fibo') },
  { id: 'sorder', text: 'You can swap your stickers round. Adding first and multiplying after is nearly always better.', when: (r) => r.stickers.length >= 3 },
  { id: 'spad', text: 'Between fights you can move your keys about, too. Tap one.', when: (r) => r.chapter >= 2 },
];

let quiet = '';
/** Look at what is on the screen and see if there is anything to say about it. */
export function tips(): void {
  const r = shown.value;
  const now = tip.value;
  glow.value = null;
  if (!r || screen.value !== 'game' || ask.value) { tip.value = null; return; }
  const rule = now && RULES.find((x) => x.id === now.id);
  if (rule) {
    const text = rule.when(r);
    if (text) {
      if (text !== now.text) tip.value = { id: rule.id, text };
      glow.value = rule.point?.(r) ?? null;
      return;
    }
    learn(rule.id);
    tip.value = null;
  } else if (now) {
    // A secret stays up until the page turns.
    if (`${r.chapter}.${r.step}.${r.phase}` === quiet) return;
    tip.value = null;
  }
  for (const x of RULES) {
    if (known(x.id)) continue;
    const text = x.when(r);
    if (!text) continue;
    tip.value = { id: x.id, text };
    glow.value = x.point?.(r) ?? null;
    return;
  }
  const place = `${r.chapter}.${r.step}.${r.phase}`;
  if (r.phase === 'doors' && place !== quiet && (r.step === 1 || r.step === 0) && r.chapter + r.step > 1) {
    const s = SECRETS.find((x) => !known(x.id) && x.when(r));
    if (s) { quiet = place; learn(s.id); tip.value = { id: s.id, text: s.text }; }
  }
}
/** Tapped away, or something is about to happen on the page. */
export function hushTip(): void {
  if (tip.value) learn(tip.value.id);
  tip.value = null;
  glow.value = null;
}
