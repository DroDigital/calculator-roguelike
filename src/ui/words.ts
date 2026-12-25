// Saying numbers, and the calculator's own short messages.

import type { Refusal } from '../engine/index.ts';

/** 1234567 → 1,234,567 */
export const full = (n: number): string => Math.round(n).toLocaleString('en-US');

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
/** 1234567 → 1.23M, once it is too long to read at a glance. */
export function short(n: number, from = 1e7): string {
  const a = Math.abs(n);
  if (a < from) return full(n);
  const i = Math.min(UNITS.length - 1, Math.floor(Math.log10(a) / 3));
  const v = n / 1000 ** i;
  return `${v.toFixed(Math.abs(v) < 10 ? 2 : Math.abs(v) < 100 ? 1 : 0)}${UNITS[i]}`;
}
/** A multiplier: 19, 28.5, 1,204 */
export const mult = (n: number): string => {
  const a = Math.abs(n);
  if (a >= 100_000) return short(n, 0);
  if (a >= 100 || Number.isInteger(n)) return full(n);
  return n.toFixed(1).replace(/\.0$/, '');
};

/** What the display says when a key does nothing. */
export const NO: Record<Refusal, string> = {
  dark: 'That key is dark', long: 'Two digits at most', unary: 'Needs no second number', empty: 'Type a number first',
  spent: 'None left', last: 'Last one: press =', broken: 'Out of order', none: 'Nothing there', phase: 'Not now',
  poor: 'Not enough change', full: 'No room', where: 'Where?', sold: 'Sold out', boss: 'Not during a test', cant: 'Can’t do that',
};

/** Break a number at its commas into this many lines, the longer ones underneath. */
export function stack(text: string, rows: number): string[] {
  const groups = text.split(',');
  const n = Math.min(rows, groups.length);
  const out: string[] = [];
  for (let i = 0, at = 0; i < n; i++) {
    const take = Math.floor((groups.length + i) / n);
    out.push(groups.slice(at, at + take).join(',') + (i < n - 1 ? ',' : ''));
    at += take;
  }
  return out;
}
