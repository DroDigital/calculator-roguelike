// How hard is it? Plays a lot of runs and prints what happened.
//   npm run sim -- [skill=casual] [runs=200] [model=standard] [grade=1]

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { CHAPTERS } from '../src/engine/index.ts';
import { SKILLS, play, type RunLog } from './bots.ts';

interface Job { skill: string; from: number; to: number; model: string; grade: number; tag: string }

if (!isMainThread) {
  const j = workerData as Job;
  const out: RunLog[] = [];
  for (let i = j.from; i < j.to; i++) out.push(play(`${j.tag}${i}`, SKILLS[j.skill]!, { model: j.model, grade: j.grade }));
  parentPort!.postMessage(out);
} else {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))) as Record<string, string>;
  const runs = Number(args.runs ?? 200);
  const cores = Math.min(Number(args.cores ?? 99), availableParallelism());
  for (const skill of (args.skill ?? 'casual').split(',')) {
    for (const model of (args.model ?? 'standard').split(',')) {
      for (const grade of (args.grade ?? '1').split(',').map(Number)) {
        const started = Date.now();
        const parts = await Promise.all(Array.from({ length: cores }, (_, k) => new Promise<RunLog[]>((ok, bad) => {
          const w = new Worker(new URL(import.meta.url), { workerData: { skill, model, grade, tag: args.tag ?? 'sim', from: Math.floor((runs * k) / cores), to: Math.floor((runs * (k + 1)) / cores) } satisfies Job });
          w.on('message', ok);
          w.on('error', bad);
        })));
        report(`${skill} · ${model} · grade ${grade}`, parts.flat(), (Date.now() - started) / 1000, args);
      }
    }
  }
}

function report(title: string, logs: RunLog[], secs: number, args: Record<string, string>): void {
  const pct = (n: number, d: number) => `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const wins = logs.filter((l) => l.won);
  console.log(`\n${title}: ${pct(wins.length, logs.length)} of ${logs.length} runs won  (${secs.toFixed(0)}s)`);
  console.log(`presses per run ${avg(logs.map((l) => l.presses)).toFixed(0)}, fights ${avg(logs.map((l) => l.fights.length)).toFixed(1)}`);
  const rows = CHAPTERS.map((name, c) => {
    const here = logs.filter((l) => l.chapter > c || (l.chapter === c + 1));
    const died = logs.filter((l) => !l.won && l.chapter === c + 1);
    const by = (tier: string) => { const fs = logs.flatMap((l) => l.fights.filter((f) => f.chapter === c + 1 && f.tier === tier)); return `${avg(fs.map((f) => f.turns)).toFixed(1)}t ${avg(fs.map((f) => f.lost)).toFixed(0)}b`; };
    return { chapter: name, reach: pct(here.length, logs.length), die: pct(died.length, here.length), battery: avg(here.map((l) => l.battery[c]!)).toFixed(0), cents: avg(here.map((l) => l.cents[c]!)).toFixed(0), normal: by('normal'), elite: by('elite'), boss: by('boss') };
  });
  console.table(rows);
  if (args.power) {
    // What a turn is worth, chapter by chapter: the middle player, and the weakest and strongest quarter.
    const q = (xs: number[], p: number) => Math.round(Math.exp(xs.slice().sort((a, b) => a - b)[Math.floor(xs.length * p)] ?? 0)).toLocaleString('en');
    console.table(CHAPTERS.flatMap((name, c) => [0, 1, 2, 4].map((step) => {
      const xs = logs.flatMap((l) => l.power.filter((x) => x.chapter === c + 1 && x.step === step).map((x) => x.log));
      return { at: `${name} ${step}`, n: xs.length, weak: q(xs, 0.25), middle: q(xs, 0.5), strong: q(xs, 0.75) };
    })));
  }
  if (args.enemies) {
    const m = new Map<string, { n: number; turns: number; lost: number; died: number }>();
    for (const f of logs.flatMap((l) => l.fights)) { const e = m.get(`${f.chapter} ${f.tier} ${f.enemy}`) ?? { n: 0, turns: 0, lost: 0, died: 0 }; e.n++; e.turns += f.turns; e.lost += f.lost; e.died += f.won ? 0 : 1; m.set(`${f.chapter} ${f.tier} ${f.enemy}`, e); }
    console.table([...m].sort(([a], [b]) => (a < b ? -1 : 1)).map(([enemy, e]) => ({ enemy, n: e.n, turns: (e.turns / e.n).toFixed(1), lost: (e.lost / e.n).toFixed(0), died: pct(e.died, e.n) })));
  }
  if (args.picks) {
    const seen = new Map<string, { offered: number; taken: number; wins: number; ended: number }>();
    const at = (k: string) => { let e = seen.get(k); if (!e) seen.set(k, (e = { offered: 0, taken: 0, wins: 0, ended: 0 })); return e; };
    for (const l of logs) {
      for (const o of l.offered) at(o).offered++;
      for (const t of l.taken) if (!t.startsWith('buy ')) at(t).taken++;
      for (const s of l.stickers) { const e = at(`sticker ${s}`); e.ended++; if (l.won) e.wins++; }
      for (const o of l.ops) { const e = at(`op ${o}`); e.ended++; if (l.won) e.wins++; }
    }
    console.table([...seen].filter(([, e]) => e.offered > 4 || e.ended > 4).sort((a, b) => b[1].taken / Math.max(1, b[1].offered) - a[1].taken / Math.max(1, a[1].offered)).map(([thing, e]) => ({ thing, offered: e.offered, taken: pct(e.taken, e.offered), 'at the end': e.ended, 'of those won': pct(e.wins, e.ended) })));
  }
}
