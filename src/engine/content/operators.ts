import { nextPrime, powMod, reverseText } from '../numbers.ts';
import type { FinishId, OpId } from '../types.ts';

export interface OpDef {
  id: OpId;
  sym: string;
  name: string;
  text: string;
  /** the little print on the keycap */
  sub: string;
  /** needs no second number */
  unary: boolean;
  /** 0 common, 1 uncommon, 2 rare */
  rarity: 0 | 1 | 2;
  run(a: number, b: number, x: OpCtx): number;
  /** the last digits of an answer too big for a float, for stickers that let overflow wrap around */
  wrap?(a: bigint, b: bigint, x: { bs: string; mod: bigint }): bigint;
  /** built-in multiplier */
  plus?: number;
  /** built-in recharge */
  heal?: number;
  /** halves the next bite */
  halve?: boolean;
  /** true if the operator itself is a gamble */
  luck?: boolean;
}

export interface OpCtx {
  bs: string;
  /** first number that does not fit on the display */
  limit: number;
  /** null when only previewing */
  roll: (() => number) | null;
}

const digits = (n: number) => String(Math.abs(n));
const sign = (n: number) => (n < 0 ? -1 : 1);

export const OPS: Record<OpId, OpDef> = {
  add: {
    id: 'add', sym: '+', name: 'Add', sub: '+2 mult', unary: false, rarity: 0, plus: 2,
    text: 'Adds. The hit gets +2 mult.',
    run: (a, b) => a + b,
  },
  sub: {
    id: 'sub', sym: '−', name: 'Take away', sub: 'recharge 2', unary: false, rarity: 0, heal: 2,
    text: 'Takes away. Recharges your battery by 2.',
    run: (a, b) => a - b,
  },
  mul: {
    id: 'mul', sym: '×', name: 'Times', sub: '', unary: false, rarity: 0,
    text: 'Multiplies. This is how numbers get big.',
    run: (a, b) => a * b,
    wrap: (a, b, { mod }) => (a * b) % mod,
  },
  div: {
    id: 'div', sym: '÷', name: 'Divide', sub: 'half bite', unary: false, rarity: 0, halve: true,
    text: 'Divides, rounding down. Halves the next bite you take.',
    run: (a, b) => (b === 0 ? NaN : Math.trunc(a / b)),
  },
  pct: {
    id: 'pct', sym: '%', name: 'Mark up', sub: '+b%', unary: false, rarity: 0, plus: 2,
    text: 'Adds that many percent, rounding down. 200 % 50 is 300. The hit gets +2 mult.',
    run: (a, b) => Math.trunc((a * (100 + b)) / 100),
  },
  tens: {
    id: 'tens', sym: '×10', name: 'Nought', sub: 'add a 0', unary: true, rarity: 0,
    text: 'Sticks a 0 on the end. Needs no second number.',
    run: (a) => a * 10,
  },
  glue: {
    id: 'glue', sym: '&', name: 'Glue', sub: '12&3=123', unary: false, rarity: 0, plus: 2,
    text: 'Sticks the second number on the end. 12 & 34 is 1234. The hit gets +2 mult.',
    run: (a, _b, { bs }) => sign(a) * Number(digits(a) + bs),
    wrap: (a, _b, { bs, mod }) => BigInt(String(a) + bs) % mod,
  },
  sq: {
    id: 'sq', sym: 'x²', name: 'Square', sub: 'SQ', unary: true, rarity: 1,
    text: 'The number times itself. Always a SQUARE. Needs no second number.',
    run: (a) => a * a,
    wrap: (a, _b, { mod }) => (a * a) % mod,
  },
  sum: {
    id: 'sum', sym: 'Σ', name: 'Pile up', sub: 'TRI', unary: true, rarity: 1,
    text: 'Adds up every number from 1 to this one. Σ of 10 is 55. Always a TRIANGLE.',
    run: (a) => (a < 0 ? -1 : 1) * ((Math.abs(a) * (Math.abs(a) + 1)) / 2),
    wrap: (a, _b, { mod }) => ((a * (a + 1n)) / 2n) % mod,
  },
  next: {
    id: 'next', sym: 'P→', name: 'Next prime', sub: 'PRIME', unary: true, rarity: 1, plus: 3,
    text: 'Jumps to the next prime up. Always a PRIME. The hit gets +3 mult.',
    run: (a) => nextPrime(a),
  },
  fibo: {
    id: 'fibo', sym: 'F', name: 'Rabbits', sub: '5F8=13', unary: false, rarity: 1, plus: 4,
    text: 'Adds, and each = after that adds the number before. 5 F 8 goes 13, 21, 34, 55. The hit gets +4 mult.',
    run: (a, b) => a + b,
  },
  flip: {
    id: 'flip', sym: '⇋', name: 'Looking glass', sub: 'MIRROR', unary: true, rarity: 1,
    text: 'Writes the number, then writes it again backwards. 37 becomes 3773. Needs no second number.',
    run: (a) => sign(a) * Number(digits(a) + reverseText(digits(a))),
    wrap: (a, _b, { mod }) => BigInt(String(a) + reverseText(String(a))) % mod,
  },
  fact: {
    id: 'fact', sym: '!', name: 'Factorial', sub: '5!=120', unary: true, rarity: 1, plus: 3,
    text: 'Times every number below it. 5! is 5 × 4 × 3 × 2 × 1. The hit gets +3 mult.',
    run: (a) => {
      if (a < 0) return NaN;
      let r = 1;
      for (let i = 2; i <= a && r < Infinity; i++) r *= i;
      return r;
    },
    wrap: (a, _b, { mod }) => {
      let r = 1n;
      for (let i = 2n; i <= a && r !== 0n; i++) r = (r * i) % mod;
      return r;
    },
  },
  ran: {
    id: 'ran', sym: 'RAN', name: 'Random', sub: 'who knows', unary: true, rarity: 1, luck: true,
    text: 'Any number the display can hold. Nobody knows which.',
    run: (_a, _b, { limit, roll }) => (roll ? 1 + Math.floor(roll() * (limit - 1)) : Math.floor(limit / 2)),
  },
  pow: {
    id: 'pow', sym: 'xʸ', name: 'Power', sub: '3xʸ4=81', unary: false, rarity: 2,
    text: 'The first number, times itself, as many times as the second says. 3 xʸ 4 is 81.',
    run: (a, b) => (b < 0 ? (Math.abs(a) === 1 ? a ** b : 0) : a ** b),
    wrap: (a, b, { mod }) => powMod(a, b, mod),
  },
  ditto: {
    id: 'ditto', sym: '〃', name: 'Ditto', sub: '7→77', unary: true, rarity: 2,
    text: 'Writes the number twice. 7 becomes 77, then 7777. Needs no second number.',
    run: (a) => sign(a) * Number(digits(a) + digits(a)),
    wrap: (a, _b, { mod }) => BigInt(String(a) + String(a)) % mod,
  },
};

export const OP_IDS = Object.keys(OPS) as OpId[];
/** Multiplier each level past the first adds to an operator's hits. */
export const OP_LEVEL = 3;

// ───────────────────────── key finishes

export interface FinishDef { name: string; text: string; price: number }

export const FINISH: Record<FinishId, FinishDef> = {
  plain: { name: 'Plain', text: 'Just a digit.', price: 2 },
  gold: { name: 'Gold', text: 'Pays 1¢ each time you use it.', price: 4 },
  neon: { name: 'Neon', text: '+4 mult in any chain that uses it.', price: 4 },
  glass: { name: 'Glass', text: '×1.5 mult in any chain that uses it. 1 in 6 chance to shatter.', price: 4 },
  rubber: { name: 'Rubber', text: 'Bounces back. You can press it twice a turn.', price: 4 },
  steel: { name: 'Steel', text: '+3 mult to every hit while it is lit and you leave it alone.', price: 4 },
  twin: { name: 'Twin', text: 'Types its digit twice.', price: 4 },
  blank: { name: 'Blank', text: 'Can be any digit you like.', price: 6 },
  solar: { name: 'Solar', text: 'Recharges 2 each time you use it.', price: 4 },
};
export const COATINGS: FinishId[] = ['gold', 'neon', 'glass', 'rubber', 'steel', 'twin', 'solar'];
