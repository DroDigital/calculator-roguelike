// The facts about numbers that the whole game stands on.

const SMALL_PRIMES: number[] = [];
{
  const n = 10_000;
  const composite = new Uint8Array(n + 1);
  for (let i = 2; i <= n; i++) {
    if (composite[i]) continue;
    SMALL_PRIMES.push(i);
    for (let j = i * i; j <= n; j += i) composite[j] = 1;
  }
}

/** Exact for every integer up to 2^53: trial division while it is cheap, then Miller–Rabin with fixed bases. */
export function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  for (const p of SMALL_PRIMES) {
    if (p * p > n) return true;
    if (n % p === 0) return n === p;
  }
  if (n < 100_000_000) return true;
  return millerRabin(BigInt(n));
}

function millerRabin(n: bigint): boolean {
  let d = n - 1n;
  let r = 0;
  while ((d & 1n) === 0n) { d >>= 1n; r++; }
  outer: for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    let x = powMod(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < r; i++) {
      x = (x * x) % n;
      if (x === n - 1n) continue outer;
    }
    return false;
  }
  return true;
}

export function powMod(base: bigint, exp: bigint, mod: bigint): bigint {
  let r = 1n;
  let b = base % mod;
  for (let e = exp; e > 0n; e >>= 1n) {
    if (e & 1n) r = (r * b) % mod;
    b = (b * b) % mod;
  }
  return r;
}

export function nextPrime(n: number): number {
  if (n < 2) return 2;
  let p = n + 1 + (n % 2); // the next odd number after n
  while (!isPrime(p)) p += 2;
  return p;
}

export const isSquare = (n: number): boolean => n >= 0 && Math.round(Math.sqrt(n)) ** 2 === n;
export const isCube = (n: number): boolean => Math.round(Math.cbrt(n)) ** 3 === n;
export const isTriangular = (n: number): boolean => n > 0 && isSquare(8 * n + 1);

export const POWERS_OF_TWO: ReadonlySet<number> = new Set(Array.from({ length: 53 }, (_, i) => 2 ** i));
export const FIBONACCI: ReadonlySet<number> = (() => {
  const s = new Set<number>();
  for (let a = 1, b = 2; a < 2 ** 53; [a, b] = [b, a + b]) s.add(a);
  return s;
})();

export const reverseText = (s: string): string => s.split('').reverse().join('');
/** 120 backwards is 21: leading zeros fall off, as they would on a display. */
export const reverseDigits = (n: number): number => Math.sign(n) * Number(reverseText(String(Math.abs(n))));
export const isMirror = (s: string): boolean => {
  for (let i = 0, j = s.length - 1; i < j; i++, j--) if (s[i] !== s[j]) return false;
  return true;
};
export const isRepeat = (s: string): boolean => {
  for (let i = 1; i < s.length; i++) if (s[i] !== s[0]) return false;
  return true;
};
/** 1234 or 8765: every digit one more, or one less, than the last. */
export const isStairs = (s: string): boolean => {
  const step = s.charCodeAt(1) - s.charCodeAt(0);
  if (step !== 1 && step !== -1) return false;
  for (let i = 2; i < s.length; i++) if (s.charCodeAt(i) - s.charCodeAt(i - 1) !== step) return false;
  return true;
};
export const sortDigitsDown = (n: number): number =>
  Math.sign(n) * Number(String(Math.abs(n)).split('').sort().reverse().join(''));
export const countDigit = (n: number, d: number): number => {
  const c = String(d);
  let k = 0;
  for (const x of String(Math.abs(n))) if (x === c) k++;
  return k;
};
