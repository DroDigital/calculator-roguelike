// What survives between runs.

import { MODELS, MODEL_IDS } from './content/models.ts';
import type { Run } from './types.ts';

export interface Meta {
  v: 1;
  runs: number;
  wins: number;
  /** furthest chapter reached */
  chapter: number;
  /** highest grade beaten, per calculator */
  grades: Record<string, number>;
  exact: number;
  errors: number;
  best: number;
  bestSum: string;
  words: string[];
  famous: number[];
  stickers: string[];
  enemies: string[];
  /** which calculators have been announced as unlocked */
  shown: string[];
  tips: string[];
  /** best homework per day */
  daily: Record<string, { chapter: number; best: number; won: boolean }>;
}

export const newMeta = (): Meta => ({
  v: 1, runs: 0, wins: 0, chapter: 0, grades: {}, exact: 0, errors: 0, best: 0, bestSum: '',
  words: [], famous: [], stickers: [], enemies: [], shown: ['standard'], tips: [], daily: {},
});

const union = <T>(a: T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];

/** Things worth writing down as they happen, so quitting halfway loses nothing. */
export function notice(m: Meta, run: Run): void {
  m.words = union(m.words, run.log.words);
  m.famous = union(m.famous, run.log.famous);
  m.stickers = union(m.stickers, run.stickers.map((s) => s.id));
  if (run.fight) m.enemies = union(m.enemies, [run.fight.enemy]);
  m.chapter = Math.max(m.chapter, run.chapter);
  if (run.log.best > m.best) { m.best = run.log.best; m.bestSum = run.log.bestSum; }
}

/** The run is over (or its book is finished): add it up. Returns the calculators that opened. */
export function finish(m: Meta, run: Run): string[] {
  notice(m, run);
  const won = run.phase === 'won';
  m.runs++;
  m.exact += run.log.exact;
  m.errors += run.log.errors;
  if (won) {
    m.wins++;
    m.grades[run.model] = Math.max(m.grades[run.model] ?? 0, run.grade);
  }
  if (run.daily) {
    const was = m.daily[run.seed];
    if (!was || run.log.best > was.best || run.chapter > was.chapter || won) {
      m.daily[run.seed] = { chapter: Math.max(was?.chapter ?? 0, run.chapter), best: Math.max(was?.best ?? 0, run.log.best), won: won || !!was?.won };
    }
  }
  const news = MODEL_IDS.filter((id) => MODELS[id]!.open(m) && !m.shown.includes(id));
  m.shown.push(...news);
  return news;
}

export const isOpen = (m: Meta, model: string): boolean => MODELS[model]!.open(m);
/** Highest grade you may play with this calculator. */
export const gradeFor = (m: Meta, model: string): number => Math.min(10, (m.grades[model] ?? 0) + 1);
