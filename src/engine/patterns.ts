import { FAMOUS } from './famous.ts';
import {
  FIBONACCI, POWERS_OF_TWO, isCube, isMirror, isPrime, isRepeat, isSquare, isStairs, isTriangular,
} from './numbers.ts';
import { WORDS } from './words.ts';

export const PATTERNS = [
  'prime', 'square', 'cube', 'mirror', 'repeat', 'stairs', 'round', 'pow2', 'triangle', 'fib', 'word', 'famous',
] as const;
export type PatternId = (typeof PATTERNS)[number];

export interface PatternDef {
  name: string;
  /** what the LCD can fit */
  lcd: string;
  /** multiplier it adds at level 1, and what each level after that is worth */
  base: number;
  step: number;
  rule: string;
  examples: string;
  /** the flash card that raises it */
  card: string;
}

export const PATTERN: Record<PatternId, PatternDef> = {
  prime: { name: 'Prime', lcd: 'PRIME', base: 4, step: 6, card: 'Euclid', rule: 'Nothing divides it but 1 and itself.', examples: '7, 97, 991' },
  square: { name: 'Square', lcd: 'SQ', base: 3, step: 6, card: 'Pythagoras', rule: 'Some number times itself.', examples: '81, 144, 961' },
  cube: { name: 'Cube', lcd: 'CUBE', base: 4, step: 8, card: 'Fermat', rule: 'Some number times itself, times itself.', examples: '125, 729, 1331' },
  mirror: { name: 'Mirror', lcd: 'MIRROR', base: 5, step: 8, card: 'Hannah', rule: 'Three digits or more, the same backwards.', examples: '121, 989, 4334' },
  repeat: { name: 'Repeat', lcd: 'REPEAT', base: 7, step: 10, card: 'Echo', rule: 'Two digits or more, all the same.', examples: '77, 333, 9999' },
  stairs: { name: 'Stairs', lcd: 'STAIRS', base: 9, step: 12, card: 'Escher', rule: 'Three digits or more, each one step up, or each one step down.', examples: '456, 987, 2345' },
  round: { name: 'Round', lcd: 'ROUND', base: 3, step: 6, card: 'Brahmagupta', rule: 'Ends in 00.', examples: '300, 4500' },
  pow2: { name: 'Power of two', lcd: '2ⁿ', base: 5, step: 8, card: 'Ada', rule: '2 doubled, and doubled, and doubled.', examples: '64, 512, 4096' },
  triangle: { name: 'Triangle', lcd: 'TRI', base: 4, step: 8, card: 'Gauss', rule: '1 + 2 + 3 + 4 and so on.', examples: '55, 820, 5050' },
  fib: { name: 'Fibonacci', lcd: 'FIB', base: 6, step: 10, card: 'Rabbits', rule: '1, 2, 3, 5, 8: each is the last two added up.', examples: '89, 610, 4181' },
  word: { name: 'Word', lcd: 'WORD', base: 8, step: 12, card: 'Beghilos', rule: 'Turn the display upside down and read it.', examples: '7738, 35006' },
  famous: { name: 'Famous', lcd: '★', base: 6, step: 10, card: 'Trivia', rule: 'A number people have heard of.', examples: '42, 404, 1729' },
};

const TEST: Record<PatternId, (n: number, s: string) => boolean> = {
  prime: (n) => isPrime(n),
  square: (n) => n > 3 && isSquare(n),
  cube: (n) => n > 7 && isCube(n),
  mirror: (_, s) => s.length >= 3 && isMirror(s),
  repeat: (_, s) => s.length >= 2 && isRepeat(s),
  stairs: (_, s) => s.length >= 3 && isStairs(s),
  round: (n) => n % 100 === 0,
  pow2: (n) => n > 3 && POWERS_OF_TWO.has(n),
  triangle: (n) => n > 2 && isTriangular(n),
  fib: (n) => n > 4 && FIBONACCI.has(n),
  word: (n) => WORDS.has(n),
  famous: (n) => FAMOUS.has(n),
};

const NONE: readonly PatternId[] = [];
const cache = new Map<number, readonly PatternId[]>();

/** Every pattern this number has. Only positive whole numbers have any. */
export function patternsOf(n: number): readonly PatternId[] {
  if (n <= 0 || !Number.isSafeInteger(n)) return NONE;
  let found = cache.get(n);
  if (!found) {
    const s = String(n);
    found = PATTERNS.filter((p) => TEST[p](n, s));
    if (cache.size > 200_000) cache.clear();
    cache.set(n, found);
  }
  return found;
}

export const patternValue = (p: PatternId, level: number): number => PATTERN[p].base + PATTERN[p].step * (level - 1);
