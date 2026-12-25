import { describe, expect, it } from 'vitest';
import {
  FAMOUS, PATTERNS, WORDS, isCube, isMirror, isPrime, isRepeat, isSquare, isStairs, isTriangular, nearestWord, nextPrime, patternsOf, patternValue,
  powMod, reverseDigits, sortDigitsDown,
} from '../src/engine/index.ts';

const slowPrime = (n: number) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };

describe('numbers', () => {
  it('knows its primes', () => {
    for (let n = -3; n < 20_000; n++) expect(isPrime(n), String(n)).toBe(slowPrime(n));
    expect(isPrime(99_999_989)).toBe(true);
    expect(isPrime(99_999_999)).toBe(false);
    expect(isPrime(2_147_483_647)).toBe(true);
    expect(isPrime(3_215_031_751)).toBe(false); // fools Miller–Rabin with bases 2, 3, 5 and 7
    expect(isPrime(9_007_199_254_740_881)).toBe(true);
  });
  it('finds the next prime', () => {
    expect([-5, 0, 2, 3, 7, 8, 89, 113, 996].map(nextPrime)).toEqual([2, 2, 3, 5, 11, 11, 97, 127, 997]);
  });
  it('knows squares, cubes and triangles', () => {
    for (let i = 0; i < 9000; i++) {
      expect(isSquare(i * i)).toBe(true);
      expect(isSquare(i * i + 2)).toBe(false);
      expect(isCube(i ** 3)).toBe(true);
      if (i > 1) expect(isCube(i ** 3 + 1)).toBe(false);
      if (i > 0) expect(isTriangular((i * (i + 1)) / 2)).toBe(true);
    }
    expect(isTriangular(4)).toBe(false);
  });
  it('reads digits', () => {
    expect(['7', '121', '4334', '1231'].map(isMirror)).toEqual([true, true, true, false]);
    expect(['77', '999', '998'].map(isRepeat)).toEqual([true, true, false]);
    expect(['123', '987', '124', '135', '891', '901', '3210'].map(isStairs)).toEqual([true, true, false, false, false, false, true]);
    expect([120, -120, 7, 0].map(reverseDigits)).toEqual([21, -21, 7, 0]);
    expect(sortDigitsDown(3141)).toBe(4311);
  });
  it('raises to powers without losing the last digits', () => {
    expect(powMod(3n, 200n, 1000n)).toBe(3n ** 200n % 1000n);
  });
});

describe('patterns', () => {
  const p = (n: number) => patternsOf(n).join(' ');
  it('reads the examples printed on the formula sheet', () => {
    expect(p(97)).toContain('prime');
    expect(p(144)).toContain('square');
    expect(p(144)).toContain('fib');
    expect(p(729)).toBe('square cube');
    expect(p(4334)).toBe('mirror');
    expect(p(333)).toBe('mirror repeat');
    expect(p(9999)).toContain('repeat');
    expect(p(456)).toContain('stairs');
    expect(p(4500)).toBe('round');
    expect(p(512)).toContain('pow2');
    expect(p(512)).toContain('cube');
    expect(p(5050)).toContain('triangle');
    expect(p(4181)).toContain('fib');
    expect(p(7738)).toContain('word');
    expect(p(1729)).toContain('famous');
  });
  it('gives nothing to zero, negatives and dull numbers', () => {
    expect(patternsOf(0)).toEqual([]);
    expect(patternsOf(-7)).toEqual([]);
    expect(patternsOf(20)).toEqual([]);
  });
  it('is worth more at each level', () => {
    for (const id of PATTERNS) expect(patternValue(id, 3)).toBeGreaterThan(patternValue(id, 2));
  });
});

describe('words', () => {
  const flip: Record<string, string> = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'h', 5: 's', 6: 'g', 7: 'l', 8: 'b', 9: 'g' };
  it('spells every word upside down', () => {
    expect(WORDS.size).toBeGreaterThan(200);
    for (const [n, w] of WORDS) expect([...String(n)].reverse().map((c) => flip[c]).join('')).toBe(w);
  });
  it('knows the ones everybody knows', () => {
    expect(WORDS.get(7738)).toBe('bell');
    expect(WORDS.get(35006)).toBe('goose');
    expect(WORDS.get(35009)).toBe('goose');
  });
  it('spell-checks', () => {
    expect(nearestWord(7739, 5)).toBe(7738); // bell
    expect(nearestWord(7738, 5)).toBe(7738);
    expect(nearestWord(7736, 5)).toBe(7735); // sell is closer
    expect(nearestWord(2_000_000, 5)).toBeNull();
  });
});

describe('famous numbers', () => {
  it('are positive, fit the display and have something to say', () => {
    expect(FAMOUS.size).toBeGreaterThan(100);
    for (const [n, why] of FAMOUS) {
      expect(Number.isSafeInteger(n) && n > 0, String(n)).toBe(true);
      expect(why.length, String(n)).toBeGreaterThan(4);
      expect(why.length, String(n)).toBeLessThan(140);
    }
  });
});
