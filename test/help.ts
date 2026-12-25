import { act, newRun, preview, statsOf, type Ev, type FinishId, type NewRun, type OpId, type Outcome, type Run } from '../src/engine/index.ts';

type Hit = Extract<Ev, { t: 'hit' }>;

/** A bench to try sums on: a chosen pad, everything lit, and a number too big to finish. */
export class Bench {
  run: Run;
  ev: Ev[] = [];

  constructor(o: Partial<NewRun> & { pad?: string; ops?: OpId[]; stickers?: string[]; chapter?: number; enemy?: string; hp?: number; atk?: number } = {}) {
    this.run = newRun({ seed: o.seed ?? 'bench', ...o });
    const { run } = this;
    if (o.chapter) run.chapter = o.chapter;
    // "37g" is a 3 and a golden 7
    if (o.pad !== undefined) {
      const coat: Record<string, FinishId> = { g: 'gold', n: 'neon', l: 'glass', r: 'rubber', s: 'steel', t: 'twin', b: 'blank', o: 'solar' };
      const keys = [...o.pad.matchAll(/(\d|_)([a-z]?)/g)].map(([, d, f]) => (d === '_' ? null : { id: run.uid++, d: Number(d), f: coat[f!] ?? 'plain' as const }));
      run.pad = Array.from({ length: 12 }, (_, i) => keys[i] ?? null);
    }
    if (o.ops) run.ops = o.ops.map((id) => ({ id, lv: 1 }));
    run.stickers = (o.stickers ?? []).map((id, i) => ({ id, uid: 900 + i, n: 0 }));
    for (const s of run.stickers) s.n = START[s.id] ?? 0;
    run.doors = [{ kind: 'fight', enemy: o.enemy ?? 'fry', hp: o.hp ?? 1e12, atk: o.atk ?? 5, reward: 'sticker' }];
    this.ev = act(run, { t: 'door', i: 0 }).ev;
    this.light();
  }

  get f() { return this.run.fight!; }
  light() { this.f.lit = this.run.pad.flatMap((k, i) => (k ? [i] : [])); this.f.bag = []; this.f.spent = []; return this; }

  /** Key in a string: digits, operators by symbol, and =. Returns what each = did. */
  type(text: string): (Outcome | null)[] {
    const outs: (Outcome | null)[] = [];
    for (const c of text.replaceAll(' ', '')) {
      let r;
      if (/\d/.test(c)) {
        const slot = this.f.lit.find((s) => this.run.pad[s]!.f !== 'blank' && (this.f.bent[s] ?? this.run.pad[s]!.d) === Number(c)) ?? this.f.lit.find((s) => this.run.pad[s]!.f === 'blank');
        if (slot === undefined) throw new Error(`no lit ${c} in ${text}`);
        r = act(this.run, { t: 'digit', slot, as: Number(c) });
      } else if (c === '=') r = act(this.run, { t: 'equals' });
      else r = act(this.run, { t: 'op', i: this.run.ops.findIndex((o) => SYM[o.id] === c) });
      if (r.why) throw new Error(`${c} in ${text}: ${r.why}`);
      this.ev.push(...r.ev);
      const hit = r.ev.find((e): e is Hit => e.t === 'hit');
      if (hit) outs.push(hit.out);
      else if (r.ev.some((e) => e.t === 'error')) outs.push(null);
    }
    return outs;
  }
  values(text: string) { return this.type(text).map((o) => o?.value ?? null); }
  one(text: string) { return this.type(text).at(-1)!; }
  peek() { return preview(this.run); }
  stats() { return statsOf(this.run); }
  got<T extends Ev['t']>(t: T) { return this.ev.filter((e): e is Extract<Ev, { t: T }> => e.t === t); }
}

const START: Record<string, number> = { fragile: 12, extra: 3, growth: 2, attend: 1 };
/** One character per operator, for tests. */
const SYM: Record<OpId, string> = {
  add: '+', sub: '-', mul: '×', div: '÷', pct: '%', tens: 'N', glue: '&', sq: 'S', sum: 'Σ', next: 'P', fibo: 'F', flip: 'M', fact: '!', ran: 'R', pow: '^', ditto: 'D',
};
