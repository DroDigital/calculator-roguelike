// One press of =, worked out. Pure: the live game, the preview on the display and the solver all come through
// here, so what you are shown is what happens.

import { foe } from './content/enemies.ts';
import { MODELS } from './content/models.ts';
import { OPS, OP_LEVEL } from './content/operators.ts';
import { STICKERS, type StickerDef } from './content/stickers.ts';
import { statsOf } from './core.ts';
import { countDigit } from './numbers.ts';
import { PATTERNS, patternValue, patternsOf } from './patterns.ts';
import type { Beat, Fight, Op, OpId, Outcome, PatternId, Play, Run, Src, Sticker, Trail } from './types.ts';

export class Hit {
  run: Run;
  f: Fight;
  t: Trail;
  p: Play;
  op: OpId | null;
  raw = 0;
  value = 0;
  digits: number;
  patterns: readonly PatternId[] = [];
  mult = 0;
  strikes = 1;
  /** does not use up a calculation */
  free = false;
  wrapped = false;
  unsure = false;
  beats: Beat[] = [];
  by: Src = { t: 'digits' };
  roll: (() => number) | null;
  quiet: boolean;

  constructor(run: Run, f: Fight, t: Trail, p: Play, roll: (() => number) | null, quiet: boolean) {
    this.run = run;
    this.f = f;
    this.t = t;
    this.p = p;
    this.op = p.op < 0 ? null : run.ops[p.op]!.id;
    this.digits = Math.max(1, (p.fresh ? 0 : t.digits) + p.digits);
    this.roll = roll;
    this.quiet = quiet;
  }

  /** Slots used so far in this chain, this sum included. */
  get keys(): number[] { return this.p.fresh ? this.p.slots : this.t.keys.concat(this.p.slots); }
  get turnKeys(): number[] { return this.t.turnKeys.concat(this.p.slots); }
  /** Which calculation of the turn this is, from 1. */
  get nth(): number { return this.t.turnHits + 1; }
  /** Hits between the real fight and this one: 0 unless the solver is looking ahead. */
  get ahead(): number { return this.t.fightHits - this.f.trail.fightHits; }

  has(p: PatternId): boolean { return this.patterns.includes(p); }
  count(d: number): number { return countDigit(this.value, d); }

  plus(n: number): void {
    if (n === 0) return;
    this.mult += n;
    if (!this.quiet) this.beats.push({ by: this.by, k: '+', n, mult: this.mult });
  }
  times(n: number): void {
    if (n === 1) return;
    this.mult *= n;
    if (!this.quiet) this.beats.push({ by: this.by, k: 'x', n, mult: this.mult });
  }
  again(n = 1): void {
    this.strikes += n;
    if (!this.quiet) this.beats.push({ by: this.by, k: 'again', n, mult: this.mult });
  }
}

/** The sticker that actually acts at position i: Carbon Copy defers to its right-hand neighbour. */
export function acting(run: Run, i: number): { def: StickerDef; s: Sticker } | null {
  for (let j = i; j < run.stickers.length; j++) {
    const s = run.stickers[j]!;
    if (run.fight?.mem[`off${s.uid}`]) return null;
    if (s.id !== 'carbon') return { def: STICKERS[s.id]!, s };
  }
  return null;
}

const fail = (error: 'overflow' | 'zero', raw: number): Outcome & { free: boolean } => ({
  error, raw, value: 0, bends: [], patterns: [], mult: 0, beats: [], damage: 0, strikes: 0, trick: null, unsure: false, free: false,
});

export function resolve(
  run: Run, f: Fight, t: Trail, p: Play, roll: (() => number) | null, quiet = false, st = statsOf(run),
): Outcome & { free: boolean } {
  const h = new Hit(run, f, t, p, roll, quiet);
  const enemy = foe(f);
  const limit = 10 ** st.digits;
  const op: Op | null = p.op < 0 ? null : run.ops[p.op]!;
  const def = op && OPS[op.id];

  // 1. the arithmetic
  const raw = def ? def.run(p.a, p.b, { bs: p.bs, limit, roll }) : p.a;
  if (def?.luck) h.unsure = true;
  if (Number.isNaN(raw)) return fail('zero', raw);
  h.raw = raw;
  let v = raw;

  const wraps = run.stickers.some((_, i) => acting(run, i)?.def.id === 'pipe');
  const fits = (): boolean => {
    if (Math.abs(v) < limit) return true;
    if (!wraps) return false;
    h.wrapped = true;
    return true;
  };
  if (!fits()) return fail('overflow', raw);
  if (h.wrapped) {
    const mod = BigInt(limit);
    if (def?.wrap && p.a >= 0 && p.b >= 0) v = Number(def.wrap(BigInt(p.a), BigInt(p.b), { bs: p.bs, mod }));
    else v = Number.isFinite(raw) ? Number(BigInt(Math.trunc(Math.abs(raw))) % mod) : 0;
  }

  // 2. stickers and tricks that bend the answer
  const bends: Outcome['bends'] = [];
  for (let i = 0; i < run.stickers.length; i++) {
    const a = acting(run, i);
    if (!a?.def.bend) continue;
    const to = a.def.bend(v, h, a.s, limit);
    if (to === v) continue;
    v = to;
    if (!fits()) return fail('overflow', v);
    v %= limit;
    bends.push({ by: { t: 'sticker', i }, to: v });
  }
  if (enemy.bend) {
    const to = enemy.bend(v, h);
    if (to !== v) bends.push({ by: { t: 'enemy' }, to });
    v = to;
  }
  v += 0; // no negative zero on this display
  h.value = v;

  // 3. what is special about it
  h.patterns = enemy.blind ? [] : patternsOf(v);

  // 4. the multiplier: digits, keys, operator, patterns, then stickers from left to right
  h.plus(h.digits);
  for (const slot of h.keys) {
    if (run.pad[slot]?.f === 'neon') { h.by = { t: 'key', slot }; h.plus(5); }
  }
  for (const slot of p.lit) {
    if (run.pad[slot]?.f === 'steel') { h.by = { t: 'key', slot }; h.plus(5); }
  }
  if (op) {
    h.by = { t: 'op', slot: p.op };
    h.plus((def!.plus ?? 0) + OP_LEVEL * (op.lv - 1));
  }
  for (const id of h.patterns) {
    h.by = { t: 'pattern', id };
    h.plus(patternValue(id, run.levels[id]));
  }
  for (const slot of h.keys) {
    if (run.pad[slot]?.f === 'glass') { h.by = { t: 'key', slot }; h.times(1.5); }
  }
  h.by = { t: 'model' };
  MODELS[run.model]!.score?.(h);
  for (let i = 0; i < run.stickers.length; i++) {
    const a = acting(run, i);
    if (!a?.def.score) continue;
    h.by = { t: 'sticker', i };
    a.def.score(h, a.s);
  }
  if (f.mem.pen && h.ahead === 0) { h.by = { t: 'item' }; h.times(3); }

  // 5. the damage, and whatever the enemy makes of it
  const plain = Math.round(v * h.mult);
  let damage = plain;
  let trick: Outcome['trick'] = null;
  if (enemy.damage && plain > 0) {
    damage = Math.max(0, Math.round(enemy.damage(plain, h)));
    if (damage !== plain) trick = damage === 0 ? 'none' : damage < plain ? 'weak' : 'strong';
  }
  return {
    error: null, raw, value: v, bends, patterns: h.patterns, mult: h.mult, beats: h.beats,
    damage: damage + 0, strikes: h.strikes, trick, unsure: h.unsure, free: h.free,
  };
}

export const EMPTY_TRAIL: Trail = {
  acc: null, rep: null, keys: [], digits: 0, turnHits: 0, chainHits: 0, mash: 0, fightHits: 0,
  last: null, lastOp: null, lastDamage: 0, bestDamage: 0, seen: 0, turnKeys: [], results: [],
};

export const maskOf = (ps: readonly PatternId[]): number => ps.reduce((m, p) => m | (1 << PATTERNS.indexOf(p)), 0);

/** The turn as it stands after a hit. */
export function advance(run: Run, t: Trail, p: Play, out: Outcome): Trail {
  const op = p.op < 0 ? null : run.ops[p.op]!.id;
  // Rabbits remember: the next = adds the number that was on the display before this one.
  const b = op === 'fibo' && p.kind === 'repeat' ? p.a : p.b;
  const total = out.damage * out.strikes;
  return {
    acc: out.value,
    rep: { op: p.op, b, bs: op === 'fibo' ? String(b) : p.bs },
    keys: p.fresh ? p.slots : t.keys.concat(p.slots),
    digits: Math.max(1, (p.fresh ? 0 : t.digits) + p.digits),
    turnHits: t.turnHits + 1,
    chainHits: p.fresh ? 1 : t.chainHits + 1,
    mash: p.kind === 'repeat' ? t.mash + 1 : 0,
    fightHits: t.fightHits + 1,
    last: out.value,
    lastOp: op,
    lastDamage: total,
    bestDamage: Math.max(t.bestDamage, total),
    seen: t.seen | maskOf(out.patterns),
    turnKeys: t.turnKeys.concat(p.slots),
    results: t.results.concat(out.value),
  };
}
