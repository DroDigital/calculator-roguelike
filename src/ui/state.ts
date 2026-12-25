// What the interface knows. `run` is the truth; `shown` is what is on the screen, which lags behind while a hit plays out.

import { computed, signal } from '@preact/signals';
import {
  MODELS, act, digitAt, finish, gradeFor, isOpen, newRun, notice, packMeta, packRun, preview, unpackMeta, unpackRun, MODEL_IDS,
  type Action, type Good, type Meta, type Refusal, type Run,
} from '../engine/index.ts';

// ───────────────────────── keeping things between visits

const KEYS = { run: 'carry.run', meta: 'carry.meta', settings: 'carry.settings' } as const;
function load(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function store(key: string, text: string | null): void {
  try { if (text === null) localStorage.removeItem(key); else localStorage.setItem(key, text); } catch { /* private window: play on, forget later */ }
}

export interface Settings { sound: number; music: number; speed: 1 | 2; calm: boolean }
const plain: Settings = { sound: 0.8, music: 0.5, speed: 1, calm: false };
export const settings = signal<Settings>((() => {
  try { return { ...plain, ...JSON.parse(load(KEYS.settings) ?? '{}') as Partial<Settings> }; } catch { return plain; }
})());
export function set(change: Partial<Settings>): void {
  settings.value = { ...settings.value, ...change };
  store(KEYS.settings, JSON.stringify(settings.value));
}
const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const calm = computed(() => settings.value.calm || !!still?.matches);

export const meta = signal<Meta>(unpackMeta(load(KEYS.meta)));
export function saveMeta(change?: (m: Meta) => void): void {
  const m = structuredClone(meta.value);
  change?.(m);
  meta.value = m;
  store(KEYS.meta, packMeta(m));
}

// ───────────────────────── where we are

export type Screen = 'title' | 'setup' | 'intro' | 'game';
export const screen = signal<Screen>('title');

/** Something laid over the page. */
export type Sheet =
  | { k: 'crib' } | { k: 'log' } | { k: 'settings' } | { k: 'quit' } | { k: 'tape' }
  | { k: 'sticker'; i: number } | { k: 'item'; i: number } | { k: 'key'; slot: number } | { k: 'op'; i: number }
  | { k: 'good'; good: Good; i: number; from: 'store' | 'reward' }
  | { k: 'blank'; slot: number };
export const sheet = signal<Sheet | null>(null);

/** Waiting for a tap on something of yours: where a new key goes, which sticker makes way. */
export interface Ask { what: 'slot' | 'key' | 'op' | 'sticker' | 'item'; text: string; then: (at: number) => Refusal | null | void }
export const ask = signal<Ask | null>(null);

/** Calculators that opened when the last run ended. */
export const news = signal<string[]>([]);

// ───────────────────────── the run

let run: Run | null = unpackRun(load(KEYS.run));
export const shown = signal<Run | null>(run && structuredClone(run));
export const truth = (): Run | null => run;
export const hasSave = signal(!!run && run.phase !== 'lost');

function save(): void {
  if (!run) return;
  const over = run.phase === 'lost' || (run.phase === 'won' && !run.endless);
  store(KEYS.run, over ? null : packRun(run));
  hasSave.value = !over;
}

/** Do something to the run. The caller plays the events back. */
export function doIt(a: Action): { why: Refusal | null; ev: ReturnType<typeof act>['ev']; after: Run } | null {
  if (!run) return null;
  const was = run.phase;
  const next = structuredClone(run); // worked out on a copy, so a run is never left half done
  const { why, ev } = act(next, a);
  if (!why) {
    run = next;
    const ended = (run.phase === 'lost' || run.phase === 'won') && run.phase !== was;
    if (ended) saveMeta((m) => { news.value = finish(m, run!); });
    else if (ev.length || run.phase !== was) saveMeta((m) => notice(m, run!));
    save();
  }
  return { why, ev, after: structuredClone(run) };
}

export function begin(opts: { seed?: string; model: string; grade: number; daily?: boolean }): void {
  run = newRun({ seed: opts.seed ?? freshSeed(), model: opts.model, grade: opts.grade, daily: opts.daily });
  news.value = [];
  shown.value = structuredClone(run);
  save();
}
export function abandon(): void {
  run = null;
  shown.value = null;
  hasSave.value = false;
  store(KEYS.run, null);
}
/** For the test page: drop straight into any state. */
export function setRun(r: Run): void {
  run = r;
  shown.value = structuredClone(r);
}

const freshSeed = (): string => {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0]! % 1e8).padStart(8, '0');
};

// ───────────────────────── homework: the same book for everybody, once a day

const two = (n: number): string => String(n).padStart(2, '0');
export const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export function homework(): { seed: string; model: string } {
  const [y, m, d] = today().split('-').map(Number) as [number, number, number];
  const day = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  // The Black Box would be a mean thing to hand to a beginner.
  const pool = MODEL_IDS.filter((id) => id !== 'black');
  return { seed: `homework ${today()}`, model: pool[day % pool.length]! };
}

// ───────────────────────── worked out from the above

export const model = computed(() => MODELS[shown.value?.model ?? 'standard']!);
export const next = computed(() => {
  const r = shown.value;
  return r?.phase === 'fight' ? preview(r) : null;
});
/** The number's trick or your own calculator keeps the answer from you. */
export const secret = (r: Run): boolean => !!model.value.blind || (r.fight?.enemy === 'x' && !r.fight.mem.rubbed);
export const digitOn = (r: Run, slot: number): number => (r.fight ? digitAt(r, slot) : r.pad[slot]!.d);
export const openModels = computed(() => MODEL_IDS.filter((id) => isOpen(meta.value, id)));
export const topGrade = (id: string): number => gradeFor(meta.value, id);
