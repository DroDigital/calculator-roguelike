// Players of different skill, all playing through act() like anyone else.

import { ITEMS, act, newRun, optionsOf, place, solve, statsOf, type Good, type Num, type Run, type Step } from '../src/engine/index.ts';

export interface Skill {
  name: string;
  /** how many sums come to mind at each step; 0 is all of them */
  tries: number;
  beam: number;
  /** hands tried in their head when choosing what to take; 0 picks at random */
  think: number;
  /** throws a bad hand away */
  toss: boolean;
  items: boolean;
}

export const SKILLS: Record<string, Skill> = {
  novice: { name: 'novice', tries: 12, beam: 1, think: 1, toss: false, items: false },
  casual: { name: 'casual', tries: 30, beam: 1, think: 3, toss: true, items: true },
  good: { name: 'good', tries: 120, beam: 2, think: 6, toss: true, items: true },
  expert: { name: 'expert', tries: 0, beam: 4, think: 10, toss: true, items: true },
};

type Go = (a: Parameters<typeof act>[1]) => unknown;

export interface FightLog { chapter: number; tier: string; enemy: string; turns: number; hits: number; lost: number; won: boolean }
export interface RunLog { won: boolean; chapter: number; step: number; killer: string; fights: FightLog[]; power: { chapter: number; step: number; log: number }[]; stickers: string[]; ops: string[]; battery: number[]; cents: number[]; presses: number; taken: string[]; offered: string[]; best: number }

export function play(seed: string, skill: Skill, opts: { model?: string; grade?: number; watch?: (run: Run) => void } = {}): RunLog {
  const run = newRun({ seed, model: opts.model, grade: opts.grade });
  let s = 1;
  for (const c of seed) s = (s * 31 + c.charCodeAt(0)) % 2147483647 || 1;
  const rand = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  const log: RunLog = { won: false, chapter: 1, step: 0, killer: '', fights: [], power: [], stickers: [], ops: [], battery: [], cents: [], presses: 0, taken: [], offered: [], best: 0 };
  const go = (a: Parameters<typeof act>[1]) => { const r = act(run, a); if (!r.why) log.presses++; return r.why; };

  for (let guard = 0; guard < 4000; guard++) {
    if (run.phase === 'lost') break;
    if (run.phase === 'finale' || run.phase === 'won') { log.won = true; break; }
    opts.watch?.(run);
    if (run.phase === 'doors') {
      if (run.step === 0) { log.battery[run.chapter - 1] = run.battery; log.cents[run.chapter - 1] = run.cents; }
      go({ t: 'door', i: pickDoor(run, skill, rand) });
    } else if (run.phase === 'fight') fight(run, skill, rand, go, log);
    else if (run.phase === 'reward') reward(run, skill, rand, go, log);
    else if (run.phase === 'store') store(run, skill, rand, go, log);
    else {
      const opts = optionsOf(run);
      if (!opts.length) go({ t: 'choose', i: 0 });
      else {
        const start = Math.floor(rand() * opts.length);
        for (let k = 0; k < opts.length; k++) {
          const i = (start + k) % opts.length;
          const o = opts[i]!;
          const at = o.target === 'key' ? worstKey(run) : o.target === 'sticker' ? 0 : undefined;
          if (!go({ t: 'choose', i, at })) break;
        }
      }
    }
  }
  log.chapter = run.chapter;
  log.step = run.step;
  log.killer = run.log.killer;
  log.stickers = run.stickers.map((x) => x.id);
  log.ops = run.ops.map((x) => x.id);
  log.best = run.log.best;
  return log;
}

function pickDoor(run: Run, skill: Skill, rand: () => number): number {
  if (run.doors.length === 1) return 0;
  if (!skill.think) return Math.floor(rand() * run.doors.length);
  const full = statsOf(run).maxBattery;
  const want = (d: Run['doors'][number]) => {
    const low = run.battery / full;
    if (d.kind === 'recess') return low < 0.45 ? 5 : 1.5;
    if (d.kind === 'event') return low < 0.3 ? 3 : 2;
    if (d.kind === 'elite') return low > 0.7 ? 4 : 0;
    return low < 0.35 ? 0.5 : d.reward === 'sticker' ? 3 : 2.4;
  };
  let best = 0;
  run.doors.forEach((d, i) => { if (want(d) > want(run.doors[best]!)) best = i; });
  return best;
}

function fight(run: Run, skill: Skill, rand: () => number, go: Go, log: RunLog): void {
  const f = run.fight!;
  if (skill.think) log.power.push({ chapter: run.chapter, step: run.step, log: power(run, 4, skill.tries || 300) });
  const from = run.battery;
  const { chapter } = run;
  let guard = 0;
  while (run.phase === 'fight' && !f.over && guard++ < 200) {
    if (skill.items && (f.tier !== 'normal' || run.battery < 35) && f.trail.turnHits === 0) {
      const i = run.items.findIndex((id) => ITEMS[id]!.fight && !['clip', 'pass', 'eraser'].includes(id));
      if (i >= 0) go({ t: 'item', i });
      const e = run.items.indexOf('eraser');
      if (e >= 0 && f.tier === 'boss') go({ t: 'item', i: e });
    }
    if (run.items.includes('aaa') && run.battery < statsOf(run).maxBattery - 30) go({ t: 'item', i: run.items.indexOf('aaa') });
    const line = solve(run, { beam: skill.beam, tries: skill.tries, rand, care: 0.01, depth: 6 });
    const poor = !line || line.damage <= 0 || (!line.kills && line.damage * f.eq < f.max * 0.12);
    if (poor && skill.toss && f.clears > 0 && f.lit.length && rand() < 0.8) { go({ t: 'clear' }); continue; }
    if (!line || line.damage <= 0) { go({ t: 'end' }); continue; }
    if (!key(line.steps[0]!, go)) go({ t: 'end' });
  }
  log.fights.push({ chapter, tier: f.tier, enemy: f.enemy, turns: f.turn, hits: f.trail.fightHits, lost: from - run.battery, won: run.phase !== 'lost' });
}

/** Press the keys for one step. */
export function key({ a, op, b }: Step, go: Go): boolean {
  const type = (n: Num) => n.slots.every((slot, i) => !go({ t: 'digit', slot, as: n.as[i] }));
  if (a && !type(a)) return false;
  if (op !== null && go({ t: 'op', i: op })) return false;
  if (b && !type(b)) return false;
  return !go({ t: 'equals' });
}

const name = (g: Good) => (g.k === 'key' ? `key ${g.f}` : `${g.k} ${g.id}`);

/** Average hand, in the head: the log of what a turn would do. The same hands for every option, so they compare fairly. */
export function power(run: Run, hands: number, tries = 40): number {
  let sum = 0;
  for (let i = 0; i < hands; i++) {
    const r = structuredClone(run);
    r.phase = 'doors';
    r.fight = null;
    r.rng.fight = 1234567 * (i + 1);
    r.battery = Math.max(r.battery, 60);
    r.doors = [{ kind: 'fight', enemy: 'table', hp: 1e18, atk: 1, reward: 'sticker' }];
    act(r, { t: 'door', i: 0 });
    let k = 7 * (i + 1);
    const line = solve(r, { beam: 1, tries, care: 0, depth: 6, rand: () => { k = (k * 48271) % 2147483647; return k / 2147483647; } });
    sum += Math.log(Math.max(1, line?.damage ?? 1));
  }
  return sum / hands;
}

const NUDGE: Record<string, number> = {
  apple: 0.12, cell: 0.2, surge: 0.28, piggy: 0.2, price: 0.06, scratch: 0.14, student: 0.1, lives: 0.3, foam: 0.1, attend: 0.25, growth: 0.25, extra: 0.1, receipts: 0.1, pipe: 0.05,
};

/** The best way to put `g` into this run, and how much better it makes things. */
function weigh(run: Run, g: Good, hands: number, base: number, weak: Weak): { gain: number; at?: number } {
  if (g.k === 'item') return { gain: run.items.length < statsOf(run).pocket ? 0.14 : -1 };
  const tries: (number | undefined)[] = [];
  if (g.k === 'sticker') { tries.push(run.stickers.length < statsOf(run).slots ? undefined : weak.sticker); } else if (g.k === 'op') { if (run.ops.some((o) => o.id === g.id)) tries.push(undefined); else tries.push(weak.op); } else if (g.k === 'key') { const gap = run.pad.indexOf(null); if (gap >= 0) tries.push(gap); tries.push(worstKey(run)); } else tries.push(undefined);
  let best = { gain: -9, at: undefined as number | undefined };
  for (const at of tries) {
    const r = structuredClone(run);
    if (place(r, g, at, [])) continue;
    let gain = power(r, hands) - base;
    if (g.k === 'sticker') gain += NUDGE[g.id] ?? 0;
    if (g.k === 'sticker' && at !== undefined) gain -= NUDGE[run.stickers[at]!.id] ?? 0;
    if (gain > best.gain) best = { gain, at };
  }
  return best;
}

interface Weak { sticker: number; op: number }
/** Which sticker and which operator would be missed least. */
function weakest(run: Run, hands: number): Weak {
  const without = (cut: (r: Run) => void): number => { const r = structuredClone(run); cut(r); return power(r, hands); };
  const most = (xs: number[]): number => xs.reduce((b, x, i) => (x > xs[b]! ? i : b), 0);
  return {
    sticker: most(run.stickers.map((s, i) => without((r) => r.stickers.splice(i, 1)) - (NUDGE[s.id] ?? 0))),
    op: most(run.ops.map((_, i) => without((r) => r.ops.splice(i, 1)))),
  };
}

function worstKey(run: Run): number {
  const worth = [2, 2, 3, 3, 4, 4, 5, 6, 7, 8];
  let at = 0;
  let low = 99;
  run.pad.forEach((k, i) => { if (!k) return; const w = worth[k.d]! + (k.f === 'plain' ? 0 : 6); if (w < low) { low = w; at = i; } });
  return at;
}

function reward(run: Run, skill: Skill, rand: () => number, go: Go, log: RunLog): void {
  const { picks } = run.reward!;
  log.offered.push(...picks.map(name));
  if (!picks.length) { go({ t: 'skip' }); return; }
  if (!skill.think) {
    const i = Math.floor(rand() * picks.length);
    log.taken.push(name(picks[i]!));
    if (go({ t: 'take', i }) && go({ t: 'take', i, at: Math.floor(rand() * 4) })) go({ t: 'skip' });
    return;
  }
  const base = power(run, skill.think);
  const weak = weakest(run, skill.think);
  const all = picks.map((g) => weigh(run, g, skill.think, base, weak));
  let best = 0;
  all.forEach((w, i) => { if (w.gain > all[best]!.gain) best = i; });
  if (all[best]!.gain < 0) { go({ t: 'skip' }); return; }
  log.taken.push(name(picks[best]!));
  if (go({ t: 'take', i: best, at: all[best]!.at })) go({ t: 'skip' });
}

function store(run: Run, skill: Skill, rand: () => number, go: Go, log: RunLog): void {
  if (run.battery < statsOf(run).maxBattery * 0.55) go({ t: 'recharge' });
  if (!skill.think) {
    for (let k = 0; k < 6; k++) {
      const i = Math.floor(rand() * run.store!.shelves.length);
      if (go({ t: 'buy', i })) go({ t: 'buy', i, at: Math.floor(rand() * 4) });
    }
    go({ t: 'leave' });
    return;
  }
  for (let k = 0; k < 9; k++) {
    const base = power(run, skill.think);
    const weak = weakest(run, skill.think);
    let best = { gain: 0.05, i: -1, at: undefined as number | undefined };
    run.store!.shelves.forEach((sh, i) => {
      if (sh.sold || sh.price > run.cents) return;
      const w = weigh(run, sh.good, skill.think, base, weak);
      const gain = w.gain / Math.sqrt(sh.price);
      if (gain > best.gain) best = { gain, i, at: w.at };
    });
    if (best.i < 0) {
      if (run.cents < run.store!.restock + 6 || go({ t: 'restock' })) break;
      continue;
    }
    log.taken.push(`buy ${name(run.store!.shelves[best.i]!.good)}`);
    if (go({ t: 'buy', i: best.i, at: best.at })) break;
  }
  if (run.battery < statsOf(run).maxBattery - 25 && run.cents > 10) go({ t: 'recharge' });
  go({ t: 'leave' });
}

