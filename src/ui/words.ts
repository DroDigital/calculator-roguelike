// Saying numbers, and the calculator's own short messages.

import { ENEMIES, GRADES, MODELS, type Refusal, type Run } from '../engine/index.ts';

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

/** What you would send to a friend: a square for each chapter, and how it ended. */
export function report(r: Run, letter: string): string {
  const won = r.phase === 'won';
  const done = won ? 6 : Math.min(6, r.chapter - 1);
  const [, y, m, d] = (r.daily && /(\d+)-(\d+)-(\d+)/.exec(r.seed)) || [];
  const which = y ? `homework for ${new Date(+y, +m! - 1, +d!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : `seed ${r.seed}`;
  const where = `chapter ${r.chapter}${r.chapter > 6 ? ' of 6' : ''}`;
  return [
    `Carry the One, ${which}`,
    `${MODELS[r.model]!.name}, ${GRADES[r.grade - 1]!.name.toLowerCase()}`,
    '🟩'.repeat(done) + (done < 6 ? '🟥' : '') + '⬜'.repeat(Math.max(0, 5 - done)),
    `Mark: ${letter}. ${won ? 'Finished the book!' : r.log.killer ? `Stopped by ${ENEMIES[r.log.killer]!.name} in ${where}.` : `Reached ${where}.`}`,
    `${full(r.log.fights)} ${r.log.fights === 1 ? 'number' : 'numbers'} beaten${r.log.best ? `, biggest hit ${short(r.log.best, 1e12)}` : ''}.`,
  ].join('\n');
}
