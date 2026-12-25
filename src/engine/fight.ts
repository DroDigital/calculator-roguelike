import { foe } from './content/enemies.ts';
import { MODELS } from './content/models.ts';
import { OPS } from './content/operators.ts';
import { STICKERS, type Landed, type StickerDef } from './content/stickers.ts';
import { digitAt, heal, hurt, pay, statsOf } from './core.ts';
import { FAMOUS } from './famous.ts';
import { EMPTY_TRAIL, acting, advance, resolve } from './hit.ts';
import { chance, rand, shuffle } from './rng.ts';
import type { Door, Entry, Ev, Fight, Outcome, Play, Run, Src, Sticker, Trail } from './types.ts';
import { WORDS } from './words.ts';

export const ERROR_COST = 10;
/** Finishing a number with no more than this share of it to spare is a perfect zero. */
export const PERFECT = { spare: 0.01, battery: 10, cents: 4 };
/** Bites get worse the longer a fight drags on. */
export const drag = (turn: number): number => 1 + 0.15 * (turn - 1);

const keySlots = (run: Run): number[] => run.pad.flatMap((k, i) => (k ? [i] : []));
const ctx = (run: Run, ev: Ev[], by: Src = { t: 'enemy' }) => ({ run, f: run.fight!, ev, by });

function each(run: Run, fn: (def: StickerDef, s: Sticker, by: Src) => void): void {
  // On a copy: a sticker may peel itself off.
  run.stickers.slice().forEach((s, i) => { if (!run.fight?.mem[`off${s.uid}`]) fn(STICKERS[s.id]!, s, { t: 'sticker', i }); });
}
export const wears = (run: Run, id: string): boolean => run.stickers.some((s) => s.id === id && !run.fight?.mem[`off${s.uid}`]);

// ───────────────────────── turns

export function startFight(run: Run, door: Door, ev: Ev[]): void {
  const f: Fight = {
    enemy: door.enemy!, tier: door.kind === 'elite' || door.kind === 'boss' ? door.kind : 'normal',
    hp: door.hp!, max: door.hp!, atk: 0, turn: 0, eq: 0, clears: 0,
    lit: [], bag: shuffle(run, 'fight', keySlots(run)), spent: [], jammed: [], bounced: [],
    trail: structuredClone(EMPTY_TRAIL), a: null, op: null, b: null, undo: [], halved: false, stunned: false,
    mem: { atk: door.atk! }, bent: {}, errors: 0, note: '', over: false,
  };
  run.fight = f;
  run.phase = 'fight';
  foe(f).fightStart?.(ctx(run, ev));
  each(run, (def, s, by) => def.fightStart?.(ctx(run, ev, by), s));
  f.clears = statsOf(run).clears;
  nextTurn(run, ev);
}

/** Light more keys. */
export function draw(run: Run, count: number, ev: Ev[]): void {
  const f = run.fight!;
  const drawn: number[] = [];
  while (drawn.length < count) {
    if (!f.bag.length) {
      if (!f.spent.length) break;
      f.bag = shuffle(run, 'fight', f.spent);
      f.spent = [];
    }
    const s = f.bag.shift()!;
    f.lit.push(s);
    drawn.push(s);
  }
  if (drawn.length) ev.push({ t: 'draw', slots: drawn });
}

function nextTurn(run: Run, ev: Ev[]): void {
  const f = run.fight!;
  const enemy = foe(f);
  const st = statsOf(run);
  f.turn++;
  f.eq = st.equals;
  f.halved = f.stunned = false;
  f.bounced = [];
  f.undo = [];
  f.note = '';
  delete f.mem.held;
  ev.push({ t: 'turn', n: f.turn });
  draw(run, st.hand - f.lit.length, ev);
  const base = f.mem.atk! * drag(f.turn);
  f.atk = Math.round(enemy.bite ? enemy.bite(base, ctx(run, ev)) : base);
  enemy.turnStart?.(ctx(run, ev));
  const { sun } = MODELS[run.model]!;
  if (sun) heal(run, sun, ev, { t: 'model' });
  each(run, (def, s, by) => def.turnStart?.(ctx(run, ev, by), s));
}

/** What the number will take off the battery when this turn ends. */
export function nextBite(run: Run): number {
  const f = run.fight!;
  if (f.stunned) return 0;
  return Math.max(0, (f.halved ? Math.ceil(f.atk / 2) : f.atk) - statsOf(run).armor);
}

/** Put typed digits back as if they had never been pressed. */
export function untype(f: Fight): void {
  for (const s of [...(f.a?.slots ?? []), ...(f.b?.slots ?? [])]) if (!f.lit.includes(s)) f.lit.push(s);
  f.a = f.b = f.op = null;
  f.undo = [];
}

export function endTurn(run: Run, ev: Ev[]): void {
  const f = run.fight!;
  untype(f);
  each(run, (def, s, by) => def.turnEnd?.(ctx(run, ev, by), s));
  if (run.battery <= 0) { lose(run, ev); return; }

  if (f.stunned) ev.push({ t: 'skip', why: 'Stapled down.' });
  else {
    const n = nextBite(run);
    if (n === 0) ev.push({ t: 'skip', why: f.atk ? 'Didn’t get through.' : 'Resting.' });
    else if (!hurt(run, n, 'bite', ev)) { lose(run, ev); return; }
  }
  foe(f).turnEnd?.(ctx(run, ev));

  // The display clears, unless something remembers.
  const keep = f.mem.clip || wears(run, 'foam');
  delete f.mem.clip;
  const t = f.trail;
  f.trail = { ...structuredClone(EMPTY_TRAIL), fightHits: t.fightHits, last: t.last, lastOp: t.lastOp, seen: t.seen, results: t.results };
  if (keep) Object.assign(f.trail, { acc: t.acc, rep: t.rep, keys: t.keys, digits: t.digits, chainHits: t.chainHits });
  nextTurn(run, ev);
}

// ───────────────────────── typing

export type Refusal =
  | 'dark' | 'long' | 'unary' | 'empty' | 'spent' | 'last' | 'broken' | 'none' | 'phase' | 'poor' | 'full' | 'where' | 'sold' | 'boss' | 'cant';

const snapshot = (f: Fight): string => JSON.stringify([f.lit, f.bounced, f.a, f.op, f.b, f.mem.held ?? 0]);
function restore(f: Fight, s: string): void {
  let held: number;
  [f.lit, f.bounced, f.a, f.op, f.b, held] = JSON.parse(s);
  if (held) f.mem.held = held;
  else delete f.mem.held;
}

/** Adding a digit to a number: a twin key types two if there is room. */
export const typeDigit = (text: string, d: number, twin: boolean, width: number): string =>
  text + (twin && text.length + 2 <= width ? `${d}${d}` : `${d}`);

/** Press a digit key. `as` is the digit wanted from a blank key. Returns why not, if not. */
export function press(run: Run, slot: number, as?: number): Refusal | null {
  const f = run.fight!;
  if (!f.lit.includes(slot)) return 'dark';
  if (f.eq <= 0) return 'spent';
  if (f.op !== null && OPS[run.ops[f.op]!.id].unary) return 'unary';
  const { width } = statsOf(run);
  const second = f.op !== null;
  const now: Entry = (second ? f.b : f.a) ?? { slots: [], text: '' };
  if (now.text.length >= width) return 'long';
  const key = run.pad[slot]!;
  const d = key.f === 'blank' ? (as ?? key.d) : digitAt(run, slot);
  f.undo.push(snapshot(f));
  const next: Entry = { slots: [...now.slots, slot], text: typeDigit(now.text, d, key.f === 'twin', width) };
  if (second) f.b = next;
  else f.a = next;
  // Rubber bounces back once. A sticky note holds on to the first key of the turn.
  if (key.f === 'rubber' && !f.bounced.includes(slot)) f.bounced.push(slot);
  else if (!f.mem.held && wears(run, 'note')) f.mem.held = 1;
  else f.lit = f.lit.filter((s) => s !== slot);
  return null;
}

/** Press an operator. A sum that is already waiting gets worked out first, as on any pocket calculator. */
export function operate(run: Run, i: number, ev: Ev[]): Refusal | null {
  const f = run.fight!;
  if (!run.ops[i]) return 'none';
  if (f.mem.out === i + 1) return 'broken';
  if (f.eq <= 0) return 'spent';
  if (f.op === i && !f.b) return null;
  const waiting = f.b || (f.op !== null && OPS[run.ops[f.op]!.id].unary);
  if (waiting) {
    if (f.eq === 1) return 'last';
    const why = equals(run, ev);
    if (why || f.over || run.phase !== 'fight' || f.trail.acc === null) return why;
  }
  if (!f.a && f.trail.acc === null) return 'empty';
  f.undo.push(snapshot(f));
  f.op = i;
  return null;
}

export function back(run: Run): Refusal | null {
  const f = run.fight!;
  const s = f.undo.pop();
  if (!s) return 'empty';
  restore(f, s);
  return null;
}

/** C: throw away what you have typed, or everything lit if you have typed nothing, and light that many new keys. */
export function toss(run: Run, ev: Ev[]): Refusal | null {
  const f = run.fight!;
  if (f.clears <= 0) return 'spent';
  const typed = [...new Set([...(f.a?.slots ?? []), ...(f.b?.slots ?? [])])];
  const out = typed.length ? typed : f.lit.slice();
  if (!out.length) return 'empty';
  f.clears--;
  f.a = f.b = f.op = null;
  f.undo = [];
  f.lit = f.lit.filter((s) => !out.includes(s));
  ev.push({ t: 'dim', slots: out });
  // They only join the used pile once the new ones are lit, so you never get the same key straight back.
  draw(run, out.length, ev);
  f.spent.push(...out);
  if (!f.lit.length) draw(run, statsOf(run).hand, ev);
  return null;
}

// ───────────────────────── the sum

/** What = means, given what has been typed and what is on the display. */
export function playOf(run: Run, t: Trail, a: Entry | null, op: number | null, b: Entry | null, lit: number[], out = 0): Play | null {
  const slots = a ? (b ? a.slots.concat(b.slots) : a.slots) : b ? b.slots : [];
  const digits = (a ? a.text.length : 0) + (b ? b.text.length : 0);
  const fresh = !!a;
  const left = slots.length ? lit.filter((s) => !slots.includes(s)) : lit;
  if (op !== null) {
    const x = a ? Number(a.text) : t.acc;
    if (x === null) return null;
    if (OPS[run.ops[op]!.id].unary) return { kind: 'unary', op, a: x, b: 0, bs: '', slots, digits, fresh, lit: left };
    if (b) return { kind: 'typed', op, a: x, b: Number(b.text), bs: b.text, slots, digits, fresh, lit: left };
    return { kind: 'self', op, a: x, b: x, bs: String(Math.abs(x)), slots, digits, fresh, lit: left };
  }
  if (a) return { kind: 'bare', op: -1, a: Number(a.text), b: 0, bs: '', slots, digits, fresh, lit: left };
  if (!t.rep || t.acc === null || (t.rep.op >= 0 && out === t.rep.op + 1)) return null;
  return { kind: 'repeat', op: t.rep.op, a: t.acc, b: t.rep.b, bs: t.rep.bs, slots, digits, fresh, lit: left };
}

/** The sum that = would work out right now. */
export function currentPlay(run: Run): Play | null {
  const f = run.fight!;
  return playOf(run, f.trail, f.a, f.op, f.b, f.lit, f.mem.out);
}

/** What = would do, without doing it. */
export function preview(run: Run): (Outcome & { free: boolean }) | null {
  const f = run.fight;
  if (!f || f.over || f.eq <= 0) return null;
  const p = currentPlay(run);
  return p && resolve(run, f, f.trail, p, null);
}

export function sumText(run: Run, p: Play): string {
  if (p.op < 0) return String(p.a);
  const o = OPS[run.ops[p.op]!.id];
  if (o.id === 'fact') return `${p.a}!`;
  if (o.id === 'sq') return `${p.a}²`;
  if (o.unary) return `${o.sym} ${p.a}`;
  return `${p.a} ${o.sym} ${p.bs}`;
}

/** Would this finish the number, and with how little to spare? */
export const isPerfect = (f: Fight, hp: number, damage: number): boolean => damage >= hp && damage - hp <= f.max * PERFECT.spare;

// ───────────────────────── pressing =

export function equals(run: Run, ev: Ev[]): Refusal | null {
  const f = run.fight!;
  if (f.eq <= 0) return 'spent';
  const p = currentPlay(run);
  if (!p) return 'empty';
  const out = resolve(run, f, f.trail, p, () => rand(run, 'fight'));
  const enemy = foe(f);

  // The keys are used either way.
  for (const s of p.slots) if (!f.lit.includes(s) && !f.spent.includes(s)) f.spent.push(s);
  f.undo = [];
  f.a = f.b = f.op = null;
  f.note = '';

  if (out.error) {
    f.errors++;
    run.log.errors++;
    const cost = ERROR_COST * (run.grade >= 9 ? 2 : 1);
    ev.push({ t: 'error', why: out.error, cost, raw: out.raw, sum: sumText(run, p) });
    each(run, (def, s, by) => def.overflow?.(ctx(run, ev, by), s));
    if (hurt(run, cost, 'error', ev)) endTurn(run, ev);
    else lose(run, ev);
    return null;
  }

  if (!out.free) f.eq--;
  const from = f.hp;
  const hits: number[] = [];
  let exact = false;
  if (out.damage > 0) {
    for (let i = 0; i < out.strikes && f.hp > 0; i++) {
      exact = isPerfect(f, f.hp, out.damage);
      f.hp = Math.max(0, f.hp - out.damage);
      hits.push(f.hp);
    }
  } else if (out.damage < 0) {
    // A negative answer gives some back.
    f.hp = Math.min(f.max, f.hp - out.damage);
    hits.push(f.hp);
  }
  const opId = p.op < 0 ? null : run.ops[p.op]!.id;
  f.trail = advance(run, f.trail, p, out);
  delete f.mem.pen;
  ev.push({ t: 'hit', out, play: p, op: opId, sum: sumText(run, p), n: f.trail.turnHits, from, hits });
  record(run, p, out, ev);

  // Keys, operator, stickers, then the number's reply.
  const op = opId && OPS[opId];
  if (op?.heal) heal(run, op.heal, ev, { t: 'op', slot: p.op });
  if (op?.halve) f.halved = true;
  for (const slot of p.slots) {
    const by: Src = { t: 'key', slot };
    if (f.mem[`hex${slot}`]) hurt(run, 6, 'cost', ev);
    switch (run.pad[slot]?.f) {
      case 'gold': pay(run, 1, ev, by); break;
      case 'solar': heal(run, 2, ev, by); break;
      case 'glass': if (chance(run, 'fight', 1 / 6)) shatter(run, slot, ev); break;
      default:
    }
  }
  for (const [i, s] of run.stickers.slice().entries()) {
    const a = acting(run, i);
    // A copied sticker lends its effect, not its punch holes.
    if (!a?.def.landed || (s !== a.s && a.def.start !== undefined) || (s !== a.s && a.def.id === 'punch')) continue;
    const x: Landed = {
      ...ctx(run, ev, { t: 'sticker', i }), value: out.value, patterns: out.patterns,
      peel: (why) => { run.stickers = run.stickers.filter((o) => o.uid !== s.uid); ev.push({ t: 'peel', id: s.id, why }); },
    };
    a.def.landed(x, a.s);
  }
  if (f.hp > 0) enemy.hit?.({ ...ctx(run, ev), out, digits: p.digits });
  else {
    const again = enemy.dying?.({ ...ctx(run, ev), exact }) ?? 0;
    if (again <= 0) {
      run.battery = Math.max(1, run.battery); // finishing it on your last volt counts
      win(run, exact, ev);
      return null;
    }
    f.hp = again;
    ev.push({ t: 'enemy', hp: again, from: 0 });
  }
  if (run.battery <= 0) lose(run, ev);
  else if (f.eq <= 0) endTurn(run, ev);
  return null;
}

function shatter(run: Run, slot: number, ev: Ev[]): void {
  const f = run.fight!;
  run.pad[slot] = null;
  f.lit = f.lit.filter((s) => s !== slot);
  f.bag = f.bag.filter((s) => s !== slot);
  f.spent = f.spent.filter((s) => s !== slot);
  ev.push({ t: 'shatter', slot });
}

function record(run: Run, p: Play, out: Outcome, ev: Ev[]): void {
  const { log } = run;
  log.hits++;
  const total = out.damage * out.strikes;
  if (total > log.best) {
    log.best = total;
    log.bestResult = out.value;
    log.bestSum = sumText(run, p);
  }
  for (const q of out.patterns) log.patterns[q] = (log.patterns[q] ?? 0) + 1;
  const word = WORDS.get(out.value);
  if (word && !log.words.includes(word)) { log.words.push(word); ev.push({ t: 'new', kind: 'word', n: out.value }); }
  if (FAMOUS.has(out.value) && !log.famous.includes(out.value)) { log.famous.push(out.value); ev.push({ t: 'new', kind: 'famous', n: out.value }); }
}

// ───────────────────────── endings

function lose(run: Run, ev: Ev[]): void {
  run.battery = 0;
  run.phase = 'lost';
  run.fight!.over = true;
  run.log.killer = run.fight!.enemy;
  ev.push({ t: 'lose' });
}

const PURSE: Record<Fight['tier'], number> = { normal: 4, elite: 7, boss: 9 };

function win(run: Run, exact: boolean, ev: Ev[]): void {
  const f = run.fight!;
  f.over = true;
  run.log.fights++;
  if (f.tier === 'boss') run.log.bosses++;
  ev.push({ t: 'win', exact });
  const lines = [{ label: foe(f).name, cents: PURSE[f.tier] }];
  if (exact) {
    run.log.exact++;
    heal(run, PERFECT.battery, ev);
    lines.push({ label: 'Perfect zero', cents: PERFECT.cents });
  }
  if (f.clears > 0) lines.push({ label: f.clears === 1 ? '1 C left' : `${f.clears} C left`, cents: f.clears });
  each(run, (def, s, by) => def.won?.({ ...ctx(run, ev, by), exact, line: (label, cents) => { if (cents > 0) lines.push({ label, cents }); } }, s));
  run.reward = { lines, picks: [], digit: f.tier === 'boss', exact };
}
