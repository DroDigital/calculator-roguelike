import type { PatternId } from './patterns.ts';
import type { Rng } from './rng.ts';

export type { PatternId };

// ───────────────────────── what you carry

export type FinishId = 'plain' | 'gold' | 'neon' | 'glass' | 'rubber' | 'steel' | 'twin' | 'blank' | 'solar';
export interface Key { id: number; d: number; f: FinishId }

export type OpId =
  | 'add' | 'sub' | 'mul' | 'div' | 'sq' | 'pow' | 'glue' | 'fact' | 'sum' | 'next' | 'fibo' | 'pct'
  | 'ditto' | 'flip' | 'tens' | 'ran';
export interface Op { id: OpId; lv: number }

/** `n` is the sticker's own counter, if it keeps one. */
export interface Sticker { id: string; uid: number; n: number }

export interface Stats {
  /** working digits on the display */
  digits: number;
  /** digits per typed number */
  width: number;
  hand: number;
  equals: number;
  clears: number;
  slots: number;
  pocket: number;
  maxBattery: number;
  /** taken off every bite */
  armor: number;
  /** percent off in the store */
  discount: number;
}

// ───────────────────────── a sum, and what it did

/** Everything about the turn so far that scoring may look at. The solver copies these to look ahead. */
export interface Trail {
  /** the finished result on the display, or null if nothing has been worked out yet this turn */
  acc: number | null;
  /** what a bare = repeats */
  rep: { op: number; b: number; bs: string } | null;
  /** pad slots and digits used in this chain */
  keys: number[];
  digits: number;
  /** hits so far: this turn, this chain, and bare = in a row */
  turnHits: number;
  chainHits: number;
  mash: number;
  fightHits: number;
  /** result before this one, anywhere in the fight */
  last: number | null;
  lastOp: OpId | null;
  lastDamage: number;
  bestDamage: number;
  /** bitmask of patterns hit this fight */
  seen: number;
  turnKeys: number[];
  results: number[];
}

/** One press of =: the display `a`, an operator slot (-1 for none), and maybe a second number. */
export interface Play {
  kind: 'typed' | 'self' | 'repeat' | 'unary' | 'bare';
  op: number;
  a: number;
  b: number;
  /** the second number as typed: 05 is not 5 to a glue stick */
  bs: string;
  /** slots pressed for this sum, and how many digits they typed */
  slots: number[];
  digits: number;
  /** true when the sum begins a new chain */
  fresh: boolean;
  /** lit slots left over once these are pressed */
  lit: number[];
}

export type Src =
  | { t: 'digits' }
  | { t: 'key'; slot: number }
  | { t: 'op'; slot: number }
  | { t: 'pattern'; id: PatternId }
  | { t: 'sticker'; i: number }
  | { t: 'enemy' }
  | { t: 'model' }
  | { t: 'item' };

/** One step of the multiplier climbing, for the interface to play back. */
export interface Beat { by: Src; k: '+' | 'x' | 'again'; n: number; mult: number }

export interface Outcome {
  error: null | 'overflow' | 'zero';
  raw: number;
  value: number;
  bends: { by: Src; to: number }[];
  patterns: readonly PatternId[];
  mult: number;
  beats: Beat[];
  /** damage per strike, after the enemy's trick */
  damage: number;
  strikes: number;
  /** set when the enemy's trick changed the damage */
  trick: null | 'weak' | 'strong' | 'none';
  /** luck is involved, so a preview can only guess */
  unsure: boolean;
  /** did not use up a calculation */
  free: boolean;
}

// ───────────────────────── a fight

export interface Entry { slots: number[]; text: string }

export interface Fight {
  enemy: string;
  tier: 'normal' | 'elite' | 'boss';
  hp: number;
  max: number;
  atk: number;
  turn: number;
  eq: number;
  clears: number;
  lit: number[];
  bag: number[];
  spent: number[];
  /** gone until the fight ends */
  jammed: number[];
  /** keys that have already bounced back this turn */
  bounced: number[];
  trail: Trail;
  /** the number being typed, and the operator waiting for it */
  a: Entry | null;
  op: number | null;
  b: Entry | null;
  undo: string[];
  /** ÷ and the stapler */
  halved: boolean;
  stunned: boolean;
  /** the enemy's own notes */
  mem: Record<string, number>;
  /** per-slot digit changes that last for this fight */
  bent: Record<number, number>;
  errors: number;
  /** what the cheat sheet wrote out for this turn */
  note: string;
  /** won or lost, waiting for the curtain */
  over: boolean;
}

// ───────────────────────── between fights

export type RewardKind = 'sticker' | 'key' | 'op' | 'card' | 'item';
export interface Door {
  kind: 'fight' | 'elite' | 'boss' | 'event' | 'recess';
  enemy?: string;
  hp?: number;
  atk?: number;
  reward?: RewardKind;
}

export type Good =
  | { k: 'sticker'; id: string }
  | { k: 'key'; d: number; f: FinishId }
  | { k: 'op'; id: OpId; lv: number }
  | { k: 'card'; id: PatternId }
  | { k: 'item'; id: string };

export interface Reward {
  lines: { label: string; cents: number }[];
  picks: Good[];
  /** a chapter test was beaten: the display grows */
  digit: boolean;
  exact: boolean;
}

export interface Shelf { good: Good; price: number; sold: boolean }
export interface Store { shelves: Shelf[]; restock: number; battery: number; pop: number }

export interface EventState { id: string; page: string; data: Record<string, number>; note: string }

export type Phase = 'doors' | 'fight' | 'reward' | 'store' | 'event' | 'finale' | 'won' | 'lost';

export interface Log {
  fights: number;
  bosses: number;
  exact: number;
  hits: number;
  errors: number;
  best: number;
  bestResult: number;
  bestSum: string;
  earned: number;
  spent: number;
  words: string[];
  famous: number[];
  patterns: Partial<Record<PatternId, number>>;
  killer: string;
}

export interface Run {
  v: 1;
  seed: string;
  model: string;
  grade: number;
  daily: boolean;
  rng: Rng;
  uid: number;
  phase: Phase;
  chapter: number;
  step: number;
  battery: number;
  cents: number;
  pad: (Key | null)[];
  ops: Op[];
  stickers: Sticker[];
  items: string[];
  levels: Record<PatternId, number>;
  /** permanent changes to stats from events and models */
  perm: Partial<Stats>;
  /** this chapter's test, known from its first page */
  boss: Door;
  doors: Door[];
  fight: Fight | null;
  reward: Reward | null;
  store: Store | null;
  event: EventState | null;
  /** numbers fought and word problems read, so they don't come round again too soon */
  met: string[];
  /** what has been typed of the last sum of all */
  last: string;
  endless: boolean;
  log: Log;
}

// ───────────────────────── what the interface hears about

export type Ev =
  | { t: 'draw'; slots: number[] }
  | { t: 'hit'; out: Outcome; play: Play; op: OpId | null; sum: string; n: number; from: number; hits: number[] }
  | { t: 'error'; why: 'overflow' | 'zero'; cost: number; raw: number; sum: string }
  | { t: 'quirk'; text: string }
  | { t: 'heal'; n: number; by?: Src }
  | { t: 'hurt'; n: number; why: 'bite' | 'error' | 'cost' }
  | { t: 'cents'; n: number; by?: Src }
  | { t: 'enemy'; hp: number; from: number }
  | { t: 'jam'; slots: number[] }
  | { t: 'dim'; slots: number[] }
  | { t: 'bend'; slots: number[] }
  | { t: 'shatter'; slot: number }
  | { t: 'peel'; id: string; why: string }
  | { t: 'skip'; why: string }
  | { t: 'turn'; n: number }
  | { t: 'new'; kind: 'famous' | 'word'; n: number }
  | { t: 'win'; exact: boolean }
  | { t: 'lose' }
  | { t: 'finale' }
  | { t: 'say'; text: string }
  | { t: 'phase' };
