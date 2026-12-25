// Seeded randomness. Every kind of draw has its own stream, so what you buy never changes what you fight,
// and a seed is a whole run.

export const STREAMS = ['doors', 'loot', 'store', 'fight', 'event', 'enemy'] as const;
export type Stream = (typeof STREAMS)[number];
export type Rng = Record<Stream, number>;
export interface HasRng { rng: Rng }

/** FNV-1a, good enough to spread seeds that differ by one character. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

export function makeRng(seed: string): Rng {
  return Object.fromEntries(STREAMS.map((s) => [s, hash(`${seed}/${s}`)])) as Rng;
}

/** Mulberry32: next float in [0, 1). */
export function rand(r: HasRng, s: Stream): number {
  let t = (r.rng[s] = (r.rng[s] + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const int = (r: HasRng, s: Stream, n: number): number => Math.floor(rand(r, s) * n);
export const between = (r: HasRng, s: Stream, lo: number, hi: number): number => lo + int(r, s, hi - lo + 1);
export const chance = (r: HasRng, s: Stream, p: number): boolean => rand(r, s) < p;
export const pick = <T>(r: HasRng, s: Stream, xs: readonly T[]): T => xs[int(r, s, xs.length)]!;

export function shuffle<T>(r: HasRng, s: Stream, xs: readonly T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(r, s, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function weighted<T>(r: HasRng, s: Stream, xs: readonly T[], weight: (x: T) => number): T {
  let total = 0;
  for (const x of xs) total += weight(x);
  let roll = rand(r, s) * total;
  for (const x of xs) {
    roll -= weight(x);
    if (roll < 0) return x;
  }
  return xs[xs.length - 1]!;
}
