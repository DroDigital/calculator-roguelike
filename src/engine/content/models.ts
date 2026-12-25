import type { Hit } from '../hit.ts';
import type { Meta } from '../meta.ts';
import type { Op, Stats } from '../types.ts';

export interface ModelDef {
  id: string;
  name: string;
  line: string;
  text: string;
  /** 12 slots, top left to bottom right; null is a gap */
  pad: (number | null)[];
  ops: Op[];
  stickers?: string[];
  items?: string[];
  cents?: number;
  stats?: Partial<Stats>;
  score?: (h: Hit) => void;
  /** recharge at the start of every turn */
  sun?: number;
  /** answers stay hidden until you press = */
  blind?: boolean;
  unlock: string;
  open: (m: Meta) => boolean;
}

const PAD = [7, 8, 9, 4, 5, 6, 1, 2, 3, 0, null, null];
const op = (id: Op['id'], lv = 1): Op => ({ id, lv });

const LIST: ModelDef[] = [
  { id: 'standard', name: 'Summa 3', line: 'Found at the back of a drawer.', text: 'Three working digits, ten keys, four operators.',
    pad: PAD, ops: [op('div'), op('mul'), op('sub'), op('add')], unlock: '', open: () => true },
  { id: 'adder', name: 'Tallyman', line: 'An adding machine. It adds.', text: 'No × or ÷. Four calculations a turn, and it starts with Glue, Mark up and Plus Size.',
    pad: PAD, ops: [op('pct'), op('glue'), op('sub'), op('add', 2)], stickers: ['plus'], stats: { equals: 1 },
    unlock: 'Reach chapter 3.', open: (m) => m.chapter >= 3 },
  { id: 'solar', name: 'Solaris', line: 'Keep near a window.', text: 'Recharges 5 at the start of every turn, but only holds 50 battery.',
    pad: PAD, ops: [op('div'), op('mul'), op('sub'), op('add')], stats: { maxBattery: -50 }, sun: 5,
    unlock: 'Land 5 perfect zeros.', open: (m) => m.exact >= 5 },
  { id: 'kiddo', name: 'My First Sums', line: 'Ages 3 and up.', text: 'Only digits 1 to 5, two of each. MIRROR, REPEAT and STAIRS are worth three times as much.',
    pad: [1, 2, 3, 4, 5, 1, 2, 3, 4, 5, null, null], ops: [op('div'), op('mul'), op('sub'), op('add')],
    score: (h) => { for (const p of ['mirror', 'repeat', 'stairs'] as const) if (h.has(p)) h.plus(2 * TRIPLE[p]); },
    unlock: 'Spell 5 different words.', open: (m) => m.words.length >= 5 },
  { id: 'sci', name: 'Logarithm', line: 'For serious work only.', text: 'Starts with x² and Σ in place of ÷ and −. One sticker slot fewer.',
    pad: PAD, ops: [op('sq'), op('mul'), op('sum'), op('add')], stats: { slots: -1 },
    unlock: 'Find 20 famous numbers.', open: (m) => m.famous.length >= 20 },
  { id: 'lemon', name: 'The Lemon', line: 'No refunds.', text: 'Five keys have fallen off. Every gap in the pad is worth +3 mult.',
    pad: [7, null, 9, 4, 5, null, null, 2, 3, null, 1, null], ops: [op('div'), op('mul'), op('sub'), op('add')], stats: { hand: -1 },
    score: (h) => h.plus(3 * h.run.pad.filter((k) => !k).length),
    unlock: 'Overflow 10 times.', open: (m) => m.errors >= 10 },
  { id: 'black', name: 'Black Box', line: 'It knows. It isn’t saying.', text: 'You don’t see an answer until you press =. ×1.5 mult.',
    pad: PAD, ops: [op('div'), op('mul'), op('sub'), op('add')], blind: true, score: (h) => h.times(1.5),
    unlock: 'Finish the book.', open: (m) => m.wins >= 1 },
];

const TRIPLE = { mirror: 5, repeat: 7, stairs: 9 } as const;

export const MODELS: Record<string, ModelDef> = Object.fromEntries(LIST.map((m) => [m.id, m]));
export const MODEL_IDS = LIST.map((m) => m.id);

/** Every grade keeps the rules of the ones below it. */
export const GRADES: { name: string; text: string }[] = [
  { name: 'Grade 1', text: 'The book as written.' },
  { name: 'Grade 2', text: 'Numbers are 15% bigger.' },
  { name: 'Grade 3', text: 'Numbers bite for 2 more.' },
  { name: 'Grade 4', text: 'One C fewer in every fight.' },
  { name: 'Grade 5', text: 'Chapter tests are 30% bigger.' },
  { name: 'Grade 6', text: 'You start with 75 battery.' },
  { name: 'Grade 7', text: 'Everything in the store costs 1¢ more.' },
  { name: 'Grade 8', text: 'Numbers are another 20% bigger.' },
  { name: 'Grade 9', text: 'Errors cost twice as much battery.' },
  { name: 'Grade 10', text: 'One sticker slot fewer.' },
];
