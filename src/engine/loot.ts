// What is behind the doors, on the receipts and in the school store.

import { ENEMIES, poolFor, type EnemyDef } from './content/enemies.ts';
import { ITEMS, ITEM_IDS } from './content/items.ts';
import { COATINGS, FINISH, OPS, OP_IDS } from './content/operators.ts';
import { STICKERS, STICKER_IDS, STICKER_PRICE } from './content/stickers.ts';
import { addSticker, makeKey, pay, statsOf } from './core.ts';
import type { Refusal } from './fight.ts';
import { PATTERNS } from './patterns.ts';
import { chance, int, pick, rand, shuffle, weighted, type Stream } from './rng.ts';
import type { Door, Ev, FinishId, Good, PatternId, RewardKind, Run, Shelf, Store } from './types.ts';

export const OP_SLOTS = 4;
export const PAD_SLOTS = 12;

// ───────────────────────── how big, and how hard it bites

/**
 * How big an ordinary number is at each step of each chapter (the store step has none; the last is the chapter test).
 * Fitted to what a turn is worth to a middling player at that point: see `npm run sim -- power=1`.
 */
const SIZE = [
  [4000, 12_000, 18_000, 0, 70_000],
  [300_000, 420_000, 540_000, 0, 1.9e6],
  [5e6, 6.5e6, 8e6, 0, 2.8e7],
  [9e7, 1.15e8, 1.4e8, 0, 4.4e8],
  [1.35e9, 1.6e9, 1.9e9, 0, 4.4e9],
  [2.7e10, 3.3e10, 4e10, 0, 1.1e11],
];
const BITE = [8, 10, 12, 14, 16, 18];
const TIER = { normal: 1, elite: 1.6, boss: 1 } as const;
/** Past the end of the book everything keeps growing. */
const ENDLESS = 30;

export function sizeOf(run: Run, def: EnemyDef, tier: keyof typeof TIER, step: number): number {
  const c = run.chapter;
  const base = SIZE[Math.min(c, 6) - 1]![step]! * ENDLESS ** Math.max(0, c - 6);
  const grade = (run.grade >= 2 ? 1.15 : 1) * (run.grade >= 8 ? 1.2 : 1) * (tier === 'boss' && run.grade >= 5 ? 1.3 : 1);
  return Math.round(base * TIER[tier] * def.hp * grade * (0.94 + rand(run, 'doors') * 0.12));
}

export function biteOf(run: Run, def: EnemyDef, tier: keyof typeof TIER): number {
  const c = run.chapter;
  const base = BITE[Math.min(c, 6) - 1]! + 4 * Math.max(0, c - 6);
  return (base + (run.grade >= 3 ? 2 : 0)) * def.atk * (tier === 'normal' ? 1 : tier === 'elite' ? 1.2 : 1.3);
}

function fightDoor(run: Run, kind: 'fight' | 'elite' | 'boss', step: number, reward?: RewardKind, id?: string): Door {
  const tier = kind === 'fight' ? 'normal' : kind;
  const pool = poolFor(run.chapter, tier);
  const fresh = pool.filter((e) => !run.met.includes(e.id));
  const def = id ? ENEMIES[id]! : pick(run, 'doors', fresh.length ? fresh : pool);
  run.met.push(def.id);
  return { kind, enemy: def.id, hp: sizeOf(run, def, tier, step), atk: biteOf(run, def, tier), reward };
}

const KINDS: [RewardKind, number][] = [['sticker', 30], ['key', 26], ['card', 18], ['op', 16], ['item', 10]];

export function rollBoss(run: Run): Door {
  return fightDoor(run, 'boss', 4);
}

export function rollDoors(run: Run): Door[] {
  const used: RewardKind[] = [];
  const fight = (kind: 'fight' | 'elite' = 'fight'): Door => {
    if (kind === 'elite') return fightDoor(run, 'elite', run.step, 'sticker');
    const reward = weighted(run, 'doors', KINDS.filter(([k]) => !used.includes(k)), (k) => k[1])[0];
    used.push(reward);
    return fightDoor(run, 'fight', run.step, reward);
  };
  const problem = (): Door => ({ kind: 'event' });
  const recess = (): Door => ({ kind: 'recess' });
  switch (run.step) {
    case 0:
      if (run.chapter === 1) return [fightDoor(run, 'fight', 0, 'sticker', 'fry')];
      return [fight(), fight()];
    case 1: return [fight(), chance(run, 'doors', 0.8) ? problem() : fight(), chance(run, 'doors', 0.25) ? recess() : fight()];
    case 2: return [fight('elite'), chance(run, 'doors', 0.5) ? problem() : fight(), chance(run, 'doors', 0.65) ? recess() : problem()];
    default: return [run.boss];
  }
}

// ───────────────────────── things to pick from

type Odds = readonly [number, number, number];
const oddsFor = (run: Run): Odds => {
  const c = Math.min(6, run.chapter) - 1;
  return [68 - 8 * c, 28 + 5 * c, 4 + 3 * c];
};
export const ODDS = { elite: [0, 78, 22], boss: [0, 55, 45], rare: [0, 0, 1], common: [1, 0, 0], uncommon: [0, 1, 0] } as const satisfies Record<string, Odds>;

export function rollStickers(run: Run, s: Stream, n: number, odds: Odds = oddsFor(run)): Good[] {
  const have = new Set(run.stickers.map((x) => x.id));
  const out: Good[] = [];
  while (out.length < n) {
    const pool = STICKER_IDS.filter((id) => !have.has(id));
    if (!pool.length) break;
    const rarity = weighted(run, s, [0, 1, 2] as const, (r) => odds[r]);
    const right = pool.filter((id) => STICKERS[id]!.rarity === rarity);
    const id = pick(run, s, right.length ? right : pool);
    have.add(id);
    out.push({ k: 'sticker', id });
  }
  return out;
}

export const rollCoat = (run: Run, s: Stream): FinishId => pick(run, s, COATINGS);

export function rollKeys(run: Run, s: Stream, n: number): Good[] {
  const ds = shuffle(run, s, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n);
  return ds.map((d) => {
    const r = rand(run, s);
    return { k: 'key', d, f: r < 0.05 ? 'blank' : r < 0.18 ? 'plain' : rollCoat(run, s) };
  });
}

/** Operators you don't have, plus at least one chance to improve one you do. */
export function rollOps(run: Run, s: Stream, n: number): Good[] {
  const mine = run.ops.map((o) => o.id);
  const out: Good[] = [];
  const news = OP_IDS.filter((id) => !mine.includes(id));
  while (out.length < n - (n > 1 ? 1 : 0) && news.length) {
    const id = weighted(run, s, news, (x) => [5, 4, 2][OPS[x].rarity]!);
    news.splice(news.indexOf(id), 1);
    out.push({ k: 'op', id, lv: 1 });
  }
  if (out.length < n) {
    const o = pick(run, s, run.ops);
    out.push({ k: 'op', id: o.id, lv: o.lv + 1 });
  }
  return out;
}

/** One of the three is always a pattern you have been hitting. */
export function rollCards(run: Run, s: Stream, n: number): Good[] {
  const top = PATTERNS.filter((p) => run.log.patterns[p]).sort((a, b) => run.log.patterns[b]! - run.log.patterns[a]!).slice(0, 4);
  const first = top.length ? pick(run, s, top) : null;
  const rest = shuffle(run, s, PATTERNS.filter((p) => p !== first));
  const ids: PatternId[] = first ? [first, ...rest] : rest;
  return shuffle(run, s, ids.slice(0, n)).map((id) => ({ k: 'card', id }));
}

export const rollItems = (run: Run, s: Stream, n: number): Good[] =>
  shuffle(run, s, ITEM_IDS.filter((id) => !run.items.includes(id))).slice(0, n).map((id) => ({ k: 'item', id }));

export function rollPicks(run: Run, kind: RewardKind, tier: 'normal' | 'elite' | 'boss' = 'normal'): Good[] {
  switch (kind) {
    case 'sticker': return rollStickers(run, 'loot', 3, tier === 'normal' ? undefined : ODDS[tier]);
    case 'key': return rollKeys(run, 'loot', 3);
    case 'op': return rollOps(run, 'loot', 3);
    case 'card': return rollCards(run, 'loot', 3);
    case 'item': return rollItems(run, 'loot', 3);
  }
}

// ───────────────────────── the school store

export const HEAL_FOR_SALE = 25;

export function priceOf(run: Run, g: Good): number {
  let p: number;
  switch (g.k) {
    case 'sticker': p = STICKER_PRICE[STICKERS[g.id]!.rarity]; break;
    case 'key': p = FINISH[g.f].price; break;
    case 'op': p = g.lv > 1 ? 3 + g.lv : [4, 6, 8][OPS[g.id].rarity]!; break;
    case 'card': p = 4; break;
    case 'item': p = ITEMS[g.id]!.price; break;
  }
  return cut(run, p);
}

/** What anything costs once the grade and any discount have had their say. */
export function cut(run: Run, p: number): number {
  return Math.max(1, Math.floor((p + (run.grade >= 7 ? 1 : 0)) * (1 - statsOf(run).discount / 100)));
}

export function rollShelves(run: Run): Shelf[] {
  const goods = [
    ...rollStickers(run, 'store', 3), ...rollOps(run, 'store', 2).slice(int(run, 'store', 2)).slice(0, 1), ...rollCards(run, 'store', 1), ...rollKeys(run, 'store', 2),
    ...rollItems(run, 'store', 2),
  ];
  return goods.map((good) => ({ good, price: priceOf(run, good), sold: false }));
}

export const openStore = (run: Run): Store => ({ shelves: rollShelves(run), restock: 3, battery: 5, pop: 3 });

export const sellPrice = (id: string): number => Math.floor(STICKER_PRICE[STICKERS[id]!.rarity] / 2);

// ───────────────────────── taking something home

/** `at` says where it goes: a pad slot, an operator slot, or the sticker or item it replaces. */
export function place(run: Run, g: Good, at: number | undefined, ev: Ev[]): Refusal | null {
  switch (g.k) {
    case 'sticker': {
      if (run.stickers.length < statsOf(run).slots) { addSticker(run, g.id); return null; }
      if (at === undefined) return 'full';
      const old = run.stickers[at];
      if (!old) return 'none';
      // The old one gets sold, the new one goes where it was.
      pay(run, sellPrice(old.id), ev);
      addSticker(run, g.id);
      run.stickers[at] = run.stickers.pop()!;
      return null;
    }
    case 'key': {
      const slot = at ?? run.pad.indexOf(null);
      if (slot < 0) return 'full';
      if (slot >= PAD_SLOTS) return 'none';
      run.pad[slot] = makeKey(run, g.d, g.f);
      return null;
    }
    case 'op': {
      const own = run.ops.find((o) => o.id === g.id);
      if (own) { own.lv++; return null; }
      if (run.ops.length < OP_SLOTS && at === undefined) { run.ops.push({ id: g.id, lv: g.lv }); return null; }
      if (at === undefined) return 'where';
      if (!run.ops[at]) return 'none';
      run.ops[at] = { id: g.id, lv: g.lv };
      return null;
    }
    case 'card': run.levels[g.id]++; return null;
    case 'item':
      if (run.items.length < statsOf(run).pocket) { run.items.push(g.id); return null; }
      if (at === undefined) return 'full';
      if (!run.items[at]) return 'none';
      run.items[at] = g.id;
      return null;
  }
}
