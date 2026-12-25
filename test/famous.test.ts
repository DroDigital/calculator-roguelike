import { describe, expect, it } from 'vitest';
import { FAMOUS, isPrime } from '../src/engine/index.ts';

const sum = (n: number) => { let s = 0; for (let i = 1; i < n; i++) if (n % i === 0) s += i; return s; };
const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
const sorted = (n: number, w: number) => String(n).padStart(w, '0').split('').sort();
const kaprekar = (n: number, w: number) => Number(sorted(n, w).reverse().join('')) - Number(sorted(n, w).join(''));
const shifted = (x: number, digits: number) => Math.floor(x * 10 ** digits + 1e-9);

/** Every claim on the list that is arithmetic rather than culture. */
const FACTS: Record<number, () => boolean> = {
  28: () => sum(28) === 28,
  52: () => Math.floor(365 / 7) === 52,
  64: () => 8 * 8 === 64,
  144: () => 12 * 12 === 144,
  180: () => 3 * 60 === 180,
  256: () => 2 ** 8 === 256,
  343: () => 7 ** 3 === 343,
  495: () => { for (const n of [100, 211, 998, 756]) { let x = n; for (let i = 0; i < 10; i++) x = kaprekar(x, 3); if (x !== 495) return false; } return true; },
  496: () => sum(496) === 496,
  720: () => factorial(6) === 720 && 2 * 360 === 720,
  1024: () => 2 ** 10 === 1024,
  1089: () => { for (const n of [732, 951, 310, 847]) { const r = (x: number) => Number([...String(x).padStart(3, '0')].reverse().join('')); const d = Math.abs(n - r(n)); if (d + r(d) !== 1089) return false; } return true; },
  1440: () => 24 * 60 === 1440,
  1729: () => 1 ** 3 + 12 ** 3 === 1729 && 9 ** 3 + 10 ** 3 === 1729,
  1760: () => 5280 / 3 === 1760,
  2048: () => 2 ** 11 === 2048,
  2520: () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((d) => 2520 % d === 0) && !Array.from({ length: 2519 }, (_, i) => i + 1).some((n) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every((d) => n % d === 0)),
  314: () => shifted(Math.PI, 2) === 314,
  2718: () => shifted(Math.E, 3) === 2718,
  3141: () => shifted(Math.PI, 3) === 3141,
  3600: () => 60 * 60 === 3600,
  4096: () => 64 ** 2 === 4096 && 16 ** 3 === 4096 && 2 ** 12 === 4096,
  5040: () => factorial(7) === 5040,
  5280: () => 1760 * 3 === 5280,
  6174: () => { for (const n of [3524, 1112, 9998, 2005]) { let x = n; for (let i = 0; i < 10; i++) x = kaprekar(x, 4); if (x !== 6174) return false; } return true; },
  8128: () => sum(8128) === 8128,
  8760: () => 365 * 24 === 8760,
  12321: () => 111 * 111 === 12321,
  14142: () => shifted(Math.SQRT2, 4) === 14142,
  16180: () => shifted((1 + Math.sqrt(5)) / 2, 4) === 16180,
  27182: () => shifted(Math.E, 4) === 27182,
  31415: () => shifted(Math.PI, 4) === 31415,
  40320: () => factorial(8) === 40320 && 28 * 24 * 60 === 40320,
  43560: () => (5280 * 5280) / 640 === 43560,
  65536: () => 2 ** 16 === 65536,
  86400: () => 24 * 3600 === 86400,
  112358: () => [1, 1, 2, 3, 5, 8].join('') === '112358',
  142857: () => [2, 3, 4, 5, 6].every((k) => sorted(142857 * k, 6).join() === sorted(142857, 6).join()),
  161803: () => shifted((1 + Math.sqrt(5)) / 2, 5) === 161803,
  235711: () => [2, 3, 5, 7, 11].join('') === '235711',
  271828: () => shifted(Math.E, 5) === 271828,
  299792: () => Math.floor(299792458 / 1000) === 299792,
  314159: () => shifted(Math.PI, 5) === 314159 && isPrime(314159),
  362880: () => factorial(9) === 362880,
  525600: () => 365 * 24 * 60 === 525600,
  604800: () => 7 * 86400 === 604800,
  1048576: () => 2 ** 20 === 1048576,
  1234321: () => 1111 * 1111 === 1234321,
  2718281: () => shifted(Math.E, 6) === 2718281,
  3141592: () => shifted(Math.PI, 6) === 3141592,
  3628800: () => factorial(10) === 3628800 && 6 * 604800 === 3628800,
  8675309: () => isPrime(8675309),
  11235813: () => [1, 1, 2, 3, 5, 8, 13].join('') === '11235813',
  12345679: () => 12345679 * 9 === 111111111,
  16777216: () => 2 ** 24 === 16777216,
  23571113: () => [2, 3, 5, 7, 11, 13].join('') === '23571113',
  27182818: () => shifted(Math.E, 7) === 27182818,
  31415926: () => shifted(Math.PI, 7) === 31415926,
  31536000: () => 365 * 86400 === 31536000,
  39916800: () => factorial(11) === 39916800,
  73939133: () => { for (let n = 73939133; n > 0; n = Math.floor(n / 10)) if (!isPrime(n)) return false; return true; },
  4815162342: () => [4, 8, 15, 16, 23, 42].join('') === '4815162342',
};

describe('famous numbers tell the truth', () => {
  for (const [n, check] of Object.entries(FACTS)) {
    it(`${n}: ${FAMOUS.get(Number(n))}`, () => {
      expect(FAMOUS.has(Number(n))).toBe(true);
      expect(check()).toBe(true);
    });
  }
});
