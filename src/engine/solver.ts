// Looks ahead through the sums you could do this turn. The Cheat Sheet uses it, and so do the simulated players.

import { OPS } from './content/operators.ts';
import { digitAt, statsOf } from './core.ts';
import { isPerfect, playOf, typeDigit } from './fight.ts';
import { advance, resolve } from './hit.ts';
import type { Entry, Fight, Outcome, Play, Run, Stats, Trail } from './types.ts';

/** A number you could type, which lit keys it takes, and what any blank ones are standing in for. */
export interface Num extends Entry { as: (number | undefined)[]; mask: number }
export interface Step { a: Num | null; op: number | null; b: Num | null; play: Play; out: Outcome }
export interface Line { steps: Step[]; damage: number; kills: boolean; perfect: boolean; score: number }

interface Node { t: Trail; used: number; eq: number; hp: number; steps: Step[]; damage: number; care: number; perfect: boolean; score: number }

interface Token { slot: number; d: number; blank: boolean; twin: boolean }

/** One entry per press available: a rubber key that has not bounced yet is two. */
function tokensOf(run: Run, f: Fight): Token[] {
  const out: Token[] = [];
  for (const slot of f.lit) {
    const k = run.pad[slot]!;
    const t: Token = { slot, d: digitAt(run, slot), blank: k.f === 'blank', twin: k.f === 'twin' };
    out.push(t);
    if (k.f === 'rubber' && !f.bounced.includes(slot)) out.push(t);
  }
  return out;
}

/** Every number up to `width` digits those keys can type. */
export function numbers(tokens: Token[], width: number, cap = 400): Num[] {
  const out: Num[] = [];
  const seen = new Set<string>();
  const grow = (n: Num) => {
    for (let i = 0; i < tokens.length; i++) {
      if (n.mask & (1 << i)) continue;
      const k = tokens[i]!;
      for (let d = k.blank ? 0 : k.d; d <= (k.blank ? 9 : k.d); d++) {
        const text = typeDigit(n.text, d, k.twin, width);
        const next: Num = { text, slots: [...n.slots, k.slot], as: [...n.as, k.blank ? d : undefined], mask: n.mask | (1 << i) };
        const id = `${text}:${next.slots.join()}`;
        if (seen.has(id)) continue;
        seen.add(id);
        out.push(next);
        if (text.length < width) grow(next);
      }
    }
  };
  grow({ text: '', slots: [], as: [], mask: 0 });
  if (out.length <= cap) return out;
  const keep = out.length / cap;
  return Array.from({ length: cap }, (_, i) => out[Math.floor(i * keep)]!);
}

export interface SolveOpts {
  /** how many lines to keep at each step */
  beam: number;
  /** what a point of battery is worth, as a share of the number's full size */
  care?: number;
  /** look at only this many sums at each step, picked by `rand` */
  tries?: number;
  rand?: () => number;
  /** stop after this many calculations */
  depth?: number;
}

export function solve(run: Run, opts: SolveOpts): Line | null {
  const f = run.fight!;
  const st = statsOf(run);
  const tokens = tokensOf(run, f).slice(0, 30);
  const nums = numbers(tokens, st.width);
  const lit = f.lit;
  const care = opts.care ?? 0.012;
  const out = f.mem.out ?? 0;
  const ops = run.ops.map((o, i) => ({ i, unary: OPS[o.id].unary })).filter(({ i }) => out !== i + 1);

  let beam: Node[] = [{ t: f.trail, used: 0, eq: f.eq, hp: f.hp, steps: [], damage: 0, care: 0, perfect: false, score: 0 }];
  let best: Node | null = null;
  const depth = opts.depth ?? 8;

  for (let level = 0; level < depth && beam.length; level++) {
    const next: Node[] = [];
    for (const n of beam) {
      if (n.eq <= 0) continue;
      const free = nums.filter((x) => !(x.mask & n.used));
      const consider = (a: Num | null, op: number | null, b: Num | null) => {
        const child = step(run, f, st, n, a, op, b, lit, out, care);
        if (child) next.push(child);
      };
      if (n.t.rep && n.t.acc !== null) consider(null, null, null);
      if (opts.tries) {
        // A person: a few sums that come to mind, about half of them carrying on from the answer.
        const some = <T>(xs: readonly T[]): T | undefined => xs[Math.floor(opts.rand!() * xs.length)];
        for (let i = 0; i < opts.tries; i++) {
          const a = n.t.acc !== null && opts.rand!() < 0.5 ? null : some(free) ?? null;
          if (!a && n.t.acc === null) break;
          const o = opts.rand!() < 0.06 ? undefined : some(ops);
          if (!o) { if (a) consider(a, null, null); continue; }
          const b = o.unary || opts.rand!() < 0.06 ? null : some(free) ?? null;
          if (!b || !a || !(a.mask & b.mask)) consider(a, o.i, b);
        }
        continue;
      }
      if (n.t.acc !== null) {
        for (const o of ops) {
          consider(null, o.i, null);
          if (!o.unary) for (const b of free) consider(null, o.i, b);
        }
      }
      for (const a of free) {
        consider(a, null, null);
        for (const o of ops) {
          consider(a, o.i, null);
          if (!o.unary) for (const b of free) if (!(b.mask & a.mask)) consider(a, o.i, b);
        }
      }
    }
    next.sort((x, y) => y.score - x.score);
    beam = [];
    const same = new Set<string>();
    for (const n of next) {
      if (!best || worth(n, f) > worth(best, f)) best = n;
      if (n.hp <= 0) continue;
      const id = `${n.t.acc}/${n.used}/${n.damage}`;
      if (beam.length < opts.beam && !same.has(id)) { same.add(id); beam.push(n); }
    }
    if (best && best.hp <= 0 && best.perfect) break;
  }
  if (!best) return null;
  return { steps: best.steps, damage: best.damage, kills: best.hp <= 0, perfect: best.perfect, score: worth(best, f) };
}

/** What a finished line is worth: killing it beats anything, a perfect zero beats a messy one. */
function worth(n: Node, f: Fight): number {
  if (n.hp <= 0) return 10 + (n.perfect ? 5 : 0) - n.steps.length * 0.01;
  return Math.min(1, n.damage / f.hp) + n.care;
}

function step(run: Run, f: Fight, st: Stats, n: Node, a: Num | null, op: number | null, b: Num | null, lit: number[], broken: number, care: number): Node | null {
  const used = n.used | (a?.mask ?? 0) | (b?.mask ?? 0);
  const left = n.used ? lit.filter((s) => !n.t.turnKeys.includes(s)) : lit;
  const play = playOf(run, n.t, a, op, b, left, broken);
  if (!play) return null;
  const out = resolve(run, f, n.t, play, null, true, st);
  if (out.error) return null;
  const total = out.damage * out.strikes;
  const t = advance(run, n.t, play, out);
  const eq = n.eq - (out.free ? 0 : 1);
  const hp = total >= 0 ? n.hp - total : Math.min(f.max, n.hp - total);
  const kills = hp <= 0;
  const last = n.hp - out.damage * (Math.min(out.strikes, Math.ceil(n.hp / Math.max(1, out.damage))) - 1);
  const perfect = kills && isPerfect(f, last, out.damage);
  const def = op === null ? null : OPS[run.ops[op]!.id];
  const saved = n.care + care * ((def?.heal ?? 0) + (def?.halve && !f.halved ? f.atk / 2 : 0));
  const node: Node = { t, used, eq, hp, steps: [...n.steps, { a, op, b, play, out }], damage: n.damage + total, care: saved, perfect, score: 0 };
  // How promising is it? What it has done, plus what more presses of = or more digits might add.
  let ahead = 0;
  if (!kills && eq > 0) {
    let at = t;
    for (let i = 0; i < eq; i++) {
      const again = playOf(run, at, null, null, null, left, broken);
      const o = again && resolve(run, f, at, again, null, true, st);
      if (!o || o.error) break;
      ahead += o.damage * o.strikes;
      at = advance(run, at, again, o);
    }
    ahead = Math.max(ahead, eq * Math.abs(out.value) * (out.mult * 0.6 + t.digits * 0.6 + 2) * 0.8);
  }
  node.score = kills ? 10 + (perfect ? 5 : 0) : Math.min(1.2, (node.damage + ahead) / f.hp) + saved;
  return node;
}

/** The line as you would key it in: 95 × 10 = + 27 = = */
export function writeOut(run: Run, line: Line): string {
  return line.steps.map(({ a, op, b }) => [a?.text, op === null ? '' : OPS[run.ops[op]!.id].sym, b?.text, '='].filter(Boolean).join(' ')).join('  ');
}
