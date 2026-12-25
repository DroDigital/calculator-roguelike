// What is each thing worth? Takes builds from the middle of simulated runs, adds one thing to each,
// and prints how much bigger a turn gets. 1.00 means no change; 2.00 means twice the damage.
//   node tools/worth.ts [kind=sticker|op|card|key] [chapters=1,3,5] [builds=24]

import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { COATINGS, OPS, OP_IDS, PATTERNS, STICKERS, STICKER_IDS, place, statsOf, type Good, type Run } from '../src/engine/index.ts';
import { SKILLS, play, power } from './bots.ts';

interface Job { kind: string; chapter: number; from: number; to: number }
const HANDS = 6;

const goods = (kind: string): Good[] => (
  kind === 'sticker' ? STICKER_IDS.map((id) => ({ k: 'sticker', id }))
    : kind === 'op' ? OP_IDS.map((id) => ({ k: 'op', id, lv: 1 }))
      : kind === 'card' ? PATTERNS.map((id) => ({ k: 'card', id }))
        : [...COATINGS, 'plain' as const, 'blank' as const].flatMap((f) => [1, 5, 9].map((d) => ({ k: 'key' as const, d, f }))));
const label = (g: Good) => (g.k === 'key' ? g.f : g.id);

if (!isMainThread) {
  const j = workerData as Job;
  const out: Record<string, number[]> = {};
  for (let i = j.from; i < j.to; i++) {
    let at: Run | null = null;
    play(`worth${j.chapter}-${i}`, SKILLS.novice!, { watch: (r) => {
      r.battery = Math.max(r.battery, 60); // nobody dies in a laboratory
      if (r.fight) r.fight.hp = Math.min(r.fight.hp, 1);
      if (!at && r.phase === 'doors' && r.chapter === j.chapter && r.step === 2) at = structuredClone(r);
    } });
    if (!at) continue;
    const run: Run = at;
    // Leave room for one more sticker, so nothing has to go.
    while (run.stickers.length >= statsOf(run).slots) run.stickers.pop();
    const base = power(run, HANDS, 60);
    for (const g of goods(j.kind)) {
      let best = -Infinity;
      if (g.k === 'sticker' && run.stickers.some((s) => s.id === g.id)) continue;
      if (g.k === 'op' && run.ops.some((o) => o.id === g.id)) continue;
      const spots = g.k === 'op' ? run.ops.map((_, k) => k) : g.k === 'key' ? [run.pad.findIndex((k) => k?.d === g.d)] : [undefined];
      for (const spot of spots) {
        if (spot === -1) continue;
        const r = structuredClone(run);
        if (place(r, g, spot, [])) continue;
        best = Math.max(best, power(r, HANDS, 60) - base);
      }
      if (best > -Infinity) (out[label(g)] ??= []).push(best);
    }
  }
  parentPort!.postMessage(out);
} else {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) as Record<string, string>;
  const kind = args.kind ?? 'sticker';
  const chapters = (args.chapters ?? '1,3,5').split(',').map(Number);
  const builds = Number(args.builds ?? 24);
  const cores = availableParallelism();
  const table: Record<string, Record<string, string>> = {};
  const total: Record<string, number> = {};
  for (const chapter of chapters) {
    const parts = await Promise.all(Array.from({ length: cores }, (_, k) => new Promise<Record<string, number[]>>((ok, bad) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { kind, chapter, from: Math.floor((builds * k) / cores), to: Math.floor((builds * (k + 1)) / cores) } satisfies Job });
      w.on('message', ok);
      w.on('error', bad);
    })));
    const all: Record<string, number[]> = {};
    for (const p of parts) for (const [k, v] of Object.entries(p)) (all[k] ??= []).push(...v);
    for (const [k, v] of Object.entries(all)) {
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      (table[k] ??= {})[`chapter ${chapter}`] = Math.exp(m).toFixed(2);
      total[k] = (total[k] ?? 0) + m / chapters.length;
    }
  }
  console.table(Object.entries(table).sort(([a], [b]) => total[b]! - total[a]!).map(([id, row]) => ({
    id, rarity: kind === 'sticker' ? STICKERS[id]!.rarity : kind === 'op' ? OPS[id as keyof typeof OPS].rarity : '', ...row, all: Math.exp(total[id]!).toFixed(2),
  })));
}
