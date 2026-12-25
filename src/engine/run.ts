// A run, and everything you can do to one. `act` is the only way in: it changes the run and returns what happened,
// in order, for the interface to play back.

import { EVENTS, EVENT_IDS, type Opt, type X } from './content/events.ts';
import { ITEMS } from './content/items.ts';
import { MODELS } from './content/models.ts';
import { addSticker, heal, makeKey, pay, spend, statsOf } from './core.ts';
import { back, endTurn, equals, operate, press, startFight, toss, untype, type Refusal } from './fight.ts';
import { HEAL_FOR_SALE, ODDS, cut, openStore, place, rollBoss, rollDoors, rollPicks, rollShelves, rollStickers, sellPrice } from './loot.ts';
import { PATTERNS } from './patterns.ts';
import { makeRng, pick } from './rng.ts';
import type { Ev, Log, PatternId, Run } from './types.ts';

export const CHAPTERS = ['Arithmetic', 'Geometry', 'Algebra', 'Statistics', 'Calculus', 'Zero'] as const;
export const LAST_CHAPTER = CHAPTERS.length;
/** problem, choice, choice, store, test */
export const STEPS = 5;
const STORE_STEP = 3;
const REST_AFTER_TEST = 30;
const SKIP_PAYS = 2;

export type Action =
  | { t: 'digit'; slot: number; as?: number }
  | { t: 'op'; i: number }
  | { t: 'equals' }
  | { t: 'back' }
  | { t: 'clear' }
  | { t: 'end' }
  | { t: 'item'; i: number; at?: number }
  | { t: 'door'; i: number }
  | { t: 'take'; i: number; at?: number }
  | { t: 'skip' }
  | { t: 'buy'; i: number; at?: number }
  | { t: 'restock' }
  | { t: 'recharge' }
  | { t: 'pop'; at: number }
  | { t: 'leave' }
  | { t: 'choose'; i: number; at?: number }
  | { t: 'sell'; i: number }
  | { t: 'drop'; i: number }
  | { t: 'shift'; from: number; to: number }
  | { t: 'move'; from: number; to: number }
  | { t: 'last'; key: '1' | '0' | '÷' | '=' }
  | { t: 'endless' };

export interface Result { why: Refusal | null; ev: Ev[] }

const newLog = (): Log => ({
  fights: 0, bosses: 0, exact: 0, hits: 0, errors: 0, best: 0, bestResult: 0, bestSum: '', earned: 0, spent: 0,
  words: [], famous: [], patterns: {}, killer: '',
});

export interface NewRun { seed: string; model?: string; grade?: number; daily?: boolean }

export function newRun({ seed, model = 'standard', grade = 1, daily = false }: NewRun): Run {
  const m = MODELS[model]!;
  const run: Run = {
    v: 1, seed, model, grade, daily, rng: makeRng(seed), uid: 1, phase: 'doors', chapter: 1, step: 0, battery: 0,
    cents: 4 + (m.cents ?? 0), pad: [], ops: structuredClone(m.ops), stickers: [], items: m.items?.slice() ?? [],
    levels: Object.fromEntries(PATTERNS.map((p) => [p, 1])) as Record<PatternId, number>,
    perm: {}, boss: { kind: 'boss' }, doors: [], fight: null, reward: null, store: null, event: null, met: [], last: '',
    endless: false, log: newLog(),
  };
  run.pad = m.pad.map((d) => (d === null ? null : makeKey(run, d)));
  for (const id of m.stickers ?? []) addSticker(run, id);
  run.battery = statsOf(run).maxBattery;
  if (grade >= 6) run.battery = Math.ceil(run.battery * 0.75);
  run.boss = rollBoss(run);
  run.doors = rollDoors(run);
  return run;
}

export function act(run: Run, a: Action): Result {
  const ev: Ev[] = [];
  const why = apply(run, a, ev);
  if (!why) settle(run, ev);
  return { why, ev };
}

function apply(run: Run, a: Action, ev: Ev[]): Refusal | null {
  switch (a.t) {
    // ── in a fight
    case 'digit': return fighting(run) ?? press(run, a.slot, a.as);
    case 'op': return fighting(run) ?? operate(run, a.i, ev);
    case 'equals': return fighting(run) ?? equals(run, ev);
    case 'back': return fighting(run) ?? back(run);
    case 'clear': return fighting(run) ?? toss(run, ev);
    case 'end': return fighting(run) ?? (endTurn(run, ev), null);

    // ── anywhere
    case 'item': {
      const id = run.items[a.i];
      const def = id === undefined ? null : ITEMS[id];
      if (!def) return 'none';
      const f = run.phase === 'fight' && !run.fight!.over ? run.fight : null;
      if (run.phase === 'finale' || run.phase === 'won' || run.phase === 'lost') return 'phase';
      if (def.fight && !f) return 'phase';
      if (def.target && (a.at === undefined || !run.pad[a.at])) return 'where';
      if (f) untype(f);
      const why = def.use({ run, f: f!, ev, slot: a.at ?? -1 });
      if (!why) run.items.splice(a.i, 1);
      return why;
    }
    case 'sell': {
      const s = run.stickers[a.i];
      if (!s) return 'none';
      if (run.phase === 'fight') return 'phase';
      run.stickers.splice(a.i, 1);
      pay(run, sellPrice(s.id), ev);
      return null;
    }
    case 'drop': return run.items[a.i] ? (run.items.splice(a.i, 1), null) : 'none';
    case 'shift': {
      if (!run.stickers[a.from] || !run.stickers[a.to]) return 'none';
      const [s] = run.stickers.splice(a.from, 1);
      run.stickers.splice(a.to, 0, s!);
      return null;
    }
    case 'move': {
      if (run.phase === 'fight') return 'phase';
      if (!run.pad[a.from]) return 'none';
      const k = run.pad[a.from]!;
      run.pad[a.from] = run.pad[a.to]!;
      run.pad[a.to] = k;
      return null;
    }

    // ── choosing a door
    case 'door': {
      const door = run.phase === 'doors' ? run.doors[a.i] : undefined;
      if (!door) return 'phase';
      run.doors = [door];
      if (door.kind === 'event' || door.kind === 'recess') openEvent(run, door.kind, ev);
      else startFight(run, door, ev);
      return null;
    }

    // ── a receipt, or something a word problem gave you
    case 'take': {
      const g = run.phase === 'reward' ? run.reward!.picks[a.i] : undefined;
      if (!g) return 'phase';
      const why = place(run, g, a.at, ev);
      if (why) return why;
      onward(run, ev);
      return null;
    }
    case 'skip':
      if (run.phase !== 'reward') return 'phase';
      if (run.reward!.picks.length) pay(run, SKIP_PAYS, ev);
      onward(run, ev);
      return null;

    // ── the school store
    case 'buy': {
      const shelf = run.phase === 'store' ? run.store!.shelves[a.i] : undefined;
      if (!shelf) return 'phase';
      if (shelf.sold) return 'sold';
      if (run.cents < shelf.price) return 'poor';
      const why = place(run, shelf.good, a.at, ev);
      if (why) return why;
      spend(run, shelf.price, ev);
      shelf.sold = true;
      return null;
    }
    case 'restock': {
      if (run.phase !== 'store') return 'phase';
      if (!spend(run, cut(run, run.store!.restock), ev)) return 'poor';
      run.store!.restock++;
      run.store!.shelves = rollShelves(run);
      return null;
    }
    case 'recharge': {
      if (run.phase !== 'store') return 'phase';
      if (run.battery >= statsOf(run).maxBattery) return 'cant';
      if (!spend(run, cut(run, run.store!.battery), ev)) return 'poor';
      run.store!.battery += 2;
      heal(run, HEAL_FOR_SALE, ev);
      return null;
    }
    case 'pop': {
      if (run.phase !== 'store') return 'phase';
      if (!run.pad[a.at]) return 'none';
      if (run.pad.filter(Boolean).length <= 4) return 'cant';
      if (!spend(run, cut(run, run.store!.pop), ev)) return 'poor';
      run.store!.pop += 2;
      run.pad[a.at] = null;
      return null;
    }
    case 'leave':
      if (run.phase !== 'store') return 'phase';
      onward(run, ev);
      return null;

    // ── a word problem
    case 'choose': {
      if (run.phase !== 'event') return 'phase';
      const x: X = { run, data: run.event!.data, ev };
      const opts = optionsOf(run);
      if (!opts.length) { // the last page: turn it
        if (run.reward) { run.phase = 'reward'; run.event = null; ev.push({ t: 'phase' }); } else onward(run, ev);
        return null;
      }
      const o = opts[a.i];
      if (!o) return 'none';
      if (o.need && !o.need(x)) return 'cant';
      if (o.target === 'key' && (a.at === undefined || !run.pad[a.at])) return 'where';
      if (o.target === 'sticker' && (a.at === undefined || !run.stickers[a.at])) return 'where';
      run.event!.page = o.go(x, a.at ?? -1);
      return null;
    }

    // ── the end
    case 'last': return run.phase === 'finale' ? lastSum(run, a.key, ev) : 'phase';
    case 'endless':
      if (run.phase !== 'won') return 'phase';
      run.endless = true;
      run.reward = { lines: [], picks: rollStickers(run, 'loot', 3, ODDS.rare), digit: true, exact: false };
      run.phase = 'reward';
      ev.push({ t: 'phase' });
      return null;
  }
}

const fighting = (run: Run): Refusal | null => (run.phase === 'fight' && !run.fight!.over ? null : 'phase');

export const optionsOf = (run: Run): Opt[] => {
  const e = run.event!;
  return EVENTS[e.id]!.pages[e.page]!.opts?.({ run, data: e.data, ev: [] }) ?? [];
};
export const pageText = (run: Run): string => {
  const e = run.event!;
  const { text } = EVENTS[e.id]!.pages[e.page]!;
  return typeof text === 'string' ? text : text({ run, data: e.data, ev: [] });
};

function openEvent(run: Run, kind: 'event' | 'recess', ev: Ev[]): void {
  let id = 'recess';
  if (kind === 'event') {
    const can = EVENT_IDS.filter((e) => EVENTS[e]!.need?.(run) ?? true);
    const fresh = can.filter((e) => !run.met.includes(`?${e}`));
    id = pick(run, 'event', fresh.length ? fresh : can);
    run.met.push(`?${id}`);
  }
  run.event = { id, page: 'start', data: {}, note: '' };
  run.phase = 'event';
  EVENTS[id]!.start?.({ run, data: run.event.data, ev });
  ev.push({ t: 'phase' });
}

/** After every action: if that finished a fight, hand over what it was worth. */
function settle(run: Run, ev: Ev[]): void {
  const f = run.fight;
  if (run.phase !== 'fight' || !f?.over) return;
  if (f.mem.left) { onward(run, ev); return; }
  if (f.enemy === 'nought' && !run.endless) {
    run.phase = 'finale';
    run.last = '';
    ev.push({ t: 'finale' });
    return;
  }
  const reward = run.reward!;
  const kind = run.doors[0]?.reward ?? 'sticker';
  run.fight = null; // borrowed stickers come back here
  for (const l of reward.lines) pay(run, l.cents, ev);
  if (f.tier === 'boss') heal(run, REST_AFTER_TEST, ev);
  reward.picks = rollPicks(run, kind, f.tier);
  run.phase = 'reward';
  ev.push({ t: 'phase' });
}

/** On to the next step of the chapter, or the next chapter. */
function onward(run: Run, ev: Ev[]): void {
  run.fight = null;
  run.reward = null;
  run.event = null;
  run.store = null;
  run.step++;
  if (run.step >= STEPS) {
    run.step = 0;
    run.chapter++;
    run.boss = rollBoss(run);
  }
  if (run.step === STORE_STEP) {
    run.phase = 'store';
    run.doors = [];
    run.store = openStore(run);
  } else {
    run.phase = 'doors';
    run.doors = rollDoors(run);
  }
  ev.push({ t: 'phase' });
}

/** Four keys left: 1, ÷, 0 and =. */
function lastSum(run: Run, key: string, ev: Ev[]): Refusal | null {
  if (key !== '=') {
    const [a = '', b] = run.last.split('÷');
    if (key === '÷') { if (b !== undefined || !a) return 'cant'; } else if ((b ?? a).length >= 2) return 'long';
    run.last += key;
    return null;
  }
  const [a, b] = run.last.split('÷');
  if (!a || b === '') return 'empty';
  run.last = '';
  if (b === undefined || Number(b) !== 0) {
    ev.push({ t: 'say', text: b === undefined ? `${Number(a)}. It’s still there.` : `${Math.trunc(Number(a) / Number(b))}. It’s still there.` });
    return null;
  }
  run.phase = 'won';
  run.fight = null;
  ev.push({ t: 'error', why: 'zero', cost: 0, raw: NaN, sum: `${a} ÷ ${b}` }, { t: 'phase' });
  return null;
}
