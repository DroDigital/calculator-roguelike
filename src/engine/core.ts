import { foe } from './content/enemies.ts';
import { MODELS } from './content/models.ts';
import { STICKERS } from './content/stickers.ts';
import type { Ev, FinishId, Key, Run, Src, Stats } from './types.ts';

export const BASE_STATS: Stats = {
  digits: 3, width: 2, hand: 6, equals: 3, clears: 3, slots: 5, pocket: 2, maxBattery: 100, armor: 0, discount: 0,
};

/** The display grows by a digit a chapter: 3 working digits in chapter 1, all 8 by chapter 6. Past 15 floats lie. */
export const digitsFor = (chapter: number): number => Math.min(15, chapter + 2);

export function statsOf(run: Run): Stats {
  const s: Stats = { ...BASE_STATS, digits: digitsFor(run.chapter) };
  const add = (more: Partial<Stats> | undefined) => {
    if (more) for (const k in more) s[k as keyof Stats] += more[k as keyof Stats]!;
  };
  add(run.perm);
  for (const st of run.stickers) if (!run.fight?.mem[`off${st.uid}`]) add(STICKERS[st.id]!.stats);
  if (run.fight) add(foe(run.fight).stats);
  if (run.grade >= 4) s.clears -= 1;
  if (run.grade >= 10) s.slots -= 1;
  add(MODELS[run.model]!.stats);
  s.clears = Math.max(0, s.clears);
  return s;
}

export function heal(run: Run, n: number, ev: Ev[], by?: Src): void {
  const to = Math.min(statsOf(run).maxBattery, run.battery + Math.round(n));
  const got = to - run.battery;
  if (got <= 0) return;
  run.battery = to;
  ev.push({ t: 'heal', n: got, by });
}

/** Lose battery. Returns false if that was the last of it. */
export function hurt(run: Run, n: number, why: 'bite' | 'error' | 'cost', ev: Ev[]): boolean {
  const loss = Math.max(0, Math.round(n));
  if (loss === 0) return run.battery > 0;
  run.battery -= loss;
  ev.push({ t: 'hurt', n: loss, why });
  if (run.battery > 0) return true;
  const i = run.stickers.findIndex((s) => s.id === 'lives');
  if (i >= 0) {
    run.stickers.splice(i, 1);
    run.battery = 9;
    ev.push({ t: 'peel', id: 'lives', why: 'Eight to go.' });
    ev.push({ t: 'heal', n: 9 });
    return true;
  }
  run.battery = 0;
  return false;
}

export function pay(run: Run, n: number, ev: Ev[], by?: Src): void {
  if (n <= 0) return;
  run.cents += n;
  run.log.earned += n;
  ev.push({ t: 'cents', n, by });
}

export function spend(run: Run, n: number, ev?: Ev[]): boolean {
  if (run.cents < n) return false;
  run.cents -= n;
  run.log.spent += n;
  if (n > 0) ev?.push({ t: 'cents', n: -n });
  return true;
}

export const makeKey = (run: Run, d: number, f: FinishId = 'plain'): Key => ({ id: run.uid++, d, f });

/** The digit a key types right now: some numbers tamper with your keypad during a fight. */
export function digitAt(run: Run, slot: number): number {
  return run.fight?.bent[slot] ?? run.pad[slot]!.d;
}

export function addSticker(run: Run, id: string): void {
  run.stickers.push({ id, uid: run.uid++, n: STICKERS[id]!.start ?? 0 });
}
