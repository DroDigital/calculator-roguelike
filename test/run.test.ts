import { describe, expect, it } from 'vitest';
import {
  CHAPTERS, ENEMIES, OPS, act, digitsFor, finish, isOpen, newMeta, newRun, optionsOf, packMeta, packRun, place, priceOf, rollOps, rollStickers,
  sellPrice, solve, statsOf, unpackMeta, unpackRun, writeOut, type Action, type Run,
} from '../src/engine/index.ts';
import { Bench } from './help.ts';

/** A tiny random number source of the test's own, so tests never touch the run's. */
const dice = (seed: number) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

/** Something legal-looking to do next. Not good, just varied. */
function anything(run: Run, r: () => number): Action {
  const n = (k: number) => Math.floor(r() * k);
  if (r() < 0.02 && run.items.length) return { t: 'item', i: n(run.items.length), at: n(12) };
  if (r() < 0.02) return { t: 'shift', from: n(5), to: n(5) };
  if (r() < 0.02) return { t: 'move', from: n(12), to: n(12) };
  switch (run.phase) {
    case 'doors': return { t: 'door', i: n(run.doors.length) };
    case 'fight': {
      const f = run.fight!;
      const x = r();
      if (x < 0.5 && f.lit.length) return { t: 'digit', slot: f.lit[n(f.lit.length)]!, as: n(10) };
      if (x < 0.75) return { t: 'op', i: n(run.ops.length) };
      if (x < 0.93) return { t: 'equals' };
      if (x < 0.95) return { t: 'back' };
      return x < 0.98 ? { t: 'clear' } : { t: 'end' };
    }
    case 'reward': return r() < 0.1 || !run.reward!.picks.length ? { t: 'skip' } : { t: 'take', i: n(run.reward!.picks.length), at: r() < 0.7 ? n(12) : undefined };
    case 'store': {
      const x = r();
      if (x < 0.5) return { t: 'buy', i: n(run.store!.shelves.length), at: r() < 0.7 ? n(12) : undefined };
      if (x < 0.6) return { t: 'restock' };
      if (x < 0.7) return { t: 'recharge' };
      if (x < 0.75) return { t: 'pop', at: n(12) };
      if (x < 0.8) return { t: 'sell', i: n(5) };
      return { t: 'leave' };
    }
    case 'event': return { t: 'choose', i: n(Math.max(1, optionsOf(run).length)), at: n(12) };
    case 'finale': return { t: 'last', key: (['1', '0', '÷', '='] as const)[n(4)]! };
    default: return { t: 'endless' };
  }
}

function check(run: Run): void {
  const f = run.fight;
  expect(Number.isFinite(run.battery) && run.battery >= 0).toBe(true);
  expect(run.battery).toBeLessThanOrEqual(statsOf(run).maxBattery);
  expect(Number.isInteger(run.cents) && run.cents >= 0, `cents ${run.cents}`).toBe(true);
  expect(run.pad.length).toBe(12);
  expect(run.ops.length).toBe(4);
  expect(run.items.length).toBeLessThanOrEqual(statsOf(run).pocket);
  for (const k of run.pad) if (k) expect(k.d >= 0 && k.d <= 9 && Number.isInteger(k.d)).toBe(true);
  if (!f || f.over) return;
  expect(Number.isFinite(f.hp) && f.hp > 0, `hp ${f.hp}`).toBe(true);
  expect(f.hp).toBeLessThanOrEqual(f.max);
  // Every key is in exactly one place, unless it is being typed or has bounced.
  const piles = [...f.lit, ...f.bag, ...f.spent, ...f.jammed];
  expect(new Set(piles).size, 'a key is in two places').toBe(piles.length);
  const typed = new Set([...(f.a?.slots ?? []), ...(f.b?.slots ?? [])]);
  run.pad.forEach((k, i) => { if (k) expect(piles.includes(i) || typed.has(i), `key ${i} is lost`).toBe(true); else expect(piles.includes(i)).toBe(false); });
}

describe('a run', () => {
  it('survives thousands of random button presses', () => {
    let fights = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = dice(seed * 7919);
      const run = newRun({ seed: `fuzz${seed}`, grade: 1 + (seed % 10), model: ['standard', 'adder', 'solar', 'kiddo', 'sci', 'lemon', 'black'][seed % 7] });
      for (let i = 0; i < 1500 && run.phase !== 'lost'; i++) {
        if (seed % 2) run.battery = Math.max(run.battery, 40); // half the runs refuse to die, to see the later chapters
        if (seed % 2 && run.fight && r() < 0.1) run.fight.hp = Math.min(run.fight.hp, 9);
        act(run, anything(run, r));
        check(run);
      }
      fights += run.log.fights;
    }
    expect(fights).toBeGreaterThan(300);
  });

  it('is the same every time for the same seed and presses', () => {
    const play = () => {
      const r = dice(99);
      const run = newRun({ seed: 'again' });
      const seen: string[] = [];
      for (let i = 0; i < 800; i++) seen.push(JSON.stringify(act(run, anything(run, r)).ev));
      return packRun(run) + seen.join();
    };
    expect(play()).toBe(play());
  });

  it('can be saved and loaded at any moment without anything changing', () => {
    const r1 = dice(5);
    const r2 = dice(5);
    const a = newRun({ seed: 'save' });
    let b = newRun({ seed: 'save' });
    for (let i = 0; i < 600; i++) {
      act(a, anything(a, r1));
      act(b, anything(b, r2));
      b = unpackRun(packRun(b))!;
      expect(b).toEqual(a);
    }
  });

  it('goes problem, choice, choice, store, test, and then the display grows', () => {
    const run = newRun({ seed: 'walk' });
    const seen: string[] = [];
    while (run.chapter === 1) {
      seen.push(run.phase === 'doors' ? `${run.step}:${run.doors.map((d) => d.kind).join('/')}` : run.phase);
      if (run.phase === 'doors') act(run, { t: 'door', i: 0 });
      else if (run.phase === 'fight') { run.fight!.hp = 1; run.fight!.mem.back = 1; const slot = run.fight!.lit.find((s) => run.pad[s]!.d > 0)!; act(run, { t: 'digit', slot }); act(run, { t: 'equals' }); } else if (run.phase === 'reward') act(run, { t: 'skip' });
      else if (run.phase === 'store') act(run, { t: 'leave' });
      else act(run, { t: 'choose', i: 0, at: 0 });
      expect(seen.length).toBeLessThan(80);
    }
    expect(seen[0]).toBe('0:fight');
    expect(seen).toContain('store');
    expect(seen).toContain('4:boss');
    expect(statsOf(run).digits).toBe(4);
    expect(run.phase).toBe('doors');
  });

  it('pays for a win, and gives a better sticker for a test', () => {
    const b = new Bench({ pad: '7894561230', hp: 200 });
    const cents = b.run.cents;
    b.type('54×3=');
    expect(b.run.phase).toBe('reward');
    expect(b.run.cents).toBe(cents + 4 + 3); // the fight, and 3 C left over
    expect(b.run.reward!.picks.length).toBe(3);
    act(b.run, { t: 'take', i: 0 });
    expect(b.run.stickers.length).toBe(1);
    expect(b.run.phase).toBe('doors');
    expect(b.run.step).toBe(1);
  });

  it('ends when the battery does', () => {
    const b = new Bench({ pad: '7894561230', atk: 1000, enemy: 'table' });
    act(b.run, { t: 'end' });
    expect(b.run.phase).toBe('lost');
    expect(b.run.log.killer).toBe('table');
    expect(act(b.run, { t: 'equals' }).why).toBe('phase');
  });

  it('counts finishing a number on your last volt as a win', () => {
    const b = new Bench({ pad: '7894561230', enemy: 'balance', hp: 50 });
    b.run.battery = 2;
    b.type('97=');
    expect(b.run.phase).toBe('reward');
    expect(b.run.battery).toBeGreaterThan(0);
  });

  it('ends with one divided by zero, and nothing else', () => {
    const b = new Bench({ pad: '7894561230', enemy: 'nought', chapter: 6, hp: 50 });
    b.run.step = 4;
    b.type('97=');
    expect(b.run.phase).toBe('finale');
    const key = (k: '1' | '0' | '÷' | '=') => act(b.run, { t: 'last', key: k });
    for (const k of ['1', '0', '÷', '1', '='] as const) key(k);
    expect(b.run.phase).toBe('finale');
    for (const k of ['1', '÷', '0'] as const) key(k);
    expect(b.run.last).toBe('1÷0');
    key('=');
    expect(b.run.phase).toBe('won');
    act(b.run, { t: 'endless' });
    expect(b.run.reward!.picks.length).toBe(3);
    act(b.run, { t: 'take', i: 0 });
    expect(b.run.chapter).toBe(7);
    expect(statsOf(b.run).digits).toBe(9);
    expect(b.run.doors[0]!.hp).toBeGreaterThan(0);
  });
});

describe('the store and what you can carry', () => {
  const store = () => {
    const run = newRun({ seed: 'shop' });
    run.step = 2;
    run.phase = 'reward';
    run.reward = { lines: [], picks: [], digit: false, exact: false };
    act(run, { t: 'skip' });
    expect(run.phase).toBe('store');
    return run;
  };
  it('sells things once, for their price', () => {
    const run = store();
    run.cents = 50;
    const i = run.store!.shelves.findIndex((s) => s.good.k === 'sticker');
    const { price } = run.store!.shelves[i]!;
    expect(act(run, { t: 'buy', i }).why).toBeNull();
    expect(run.cents).toBe(50 - price);
    expect(run.stickers.length).toBe(1);
    expect(act(run, { t: 'buy', i }).why).toBe('sold');
    run.cents = 0;
    expect(act(run, { t: 'buy', i: i + 1 }).why).toBe('poor');
  });
  it('restocks for more each time, recharges and pops keys', () => {
    const run = store();
    run.cents = 50;
    act(run, { t: 'restock' });
    act(run, { t: 'restock' });
    expect(run.cents).toBe(50 - 3 - 4);
    run.battery = 10;
    act(run, { t: 'recharge' });
    expect(run.battery).toBe(35);
    expect(run.cents).toBe(43 - 5);
    act(run, { t: 'pop', at: 0 });
    expect(run.pad[0]).toBeNull();
    expect(act(run, { t: 'leave' }).why).toBeNull();
    expect(run.doors.map((d) => d.kind)).toEqual(['boss']);
    expect(run.doors[0]!.enemy).toBe(run.boss.enemy);
  });
  it('makes room: a sticker for a sticker, an operator for an operator', () => {
    const run = newRun({ seed: 'full' });
    for (const id of ['star', 'even', 'odd', 'seven', 'zero']) place(run, { k: 'sticker', id }, undefined, []);
    expect(place(run, { k: 'sticker', id: 'times' }, undefined, [])).toBe('full');
    const c = run.cents;
    expect(place(run, { k: 'sticker', id: 'times' }, 1, [])).toBeNull();
    expect(run.stickers.map((s) => s.id)).toEqual(['star', 'times', 'odd', 'seven', 'zero']);
    expect(run.cents).toBe(c + sellPrice('even'));
    expect(place(run, { k: 'op', id: 'sq', lv: 1 }, undefined, [])).toBe('where');
    expect(place(run, { k: 'op', id: 'sq', lv: 1 }, 0, [])).toBeNull();
    expect(run.ops[0]).toEqual({ id: 'sq', lv: 1 });
    expect(place(run, { k: 'op', id: 'sq', lv: 2 }, undefined, [])).toBeNull();
    expect(run.ops[0]!.lv).toBe(2);
    expect(place(run, { k: 'key', d: 7, f: 'neon' }, undefined, [])).toBeNull();
    expect(run.pad[10]).toMatchObject({ d: 7, f: 'neon' });
  });
  it('gives a quarter off with a Student Discount', () => {
    const run = newRun({ seed: 'cheap' });
    expect(priceOf(run, { k: 'sticker', id: 'holo' })).toBe(10);
    place(run, { k: 'sticker', id: 'student' }, undefined, []);
    expect(priceOf(run, { k: 'sticker', id: 'holo' })).toBe(7);
  });
  it('never offers a sticker you have, or an operator twice', () => {
    const run = newRun({ seed: 'dupes' });
    for (const id of ['star', 'even', 'odd']) place(run, { k: 'sticker', id }, undefined, []);
    for (let i = 0; i < 200; i++) {
      const s = rollStickers(run, 'loot', 3).map((g) => (g.k === 'sticker' ? g.id : ''));
      expect(new Set(s).size).toBe(3);
      for (const id of ['star', 'even', 'odd']) expect(s).not.toContain(id);
      const o = rollOps(run, 'loot', 3).map((g) => (g.k === 'op' ? g.id : ''));
      expect(new Set(o).size).toBe(3);
      expect(run.ops.map((x) => x.id)).toContain(o[2]);
      for (const id of o) expect(OPS[id as keyof typeof OPS]).toBeTruthy();
    }
  });
});

describe('the solver', () => {
  it('finds a line you can type that does what it says', () => {
    for (let i = 0; i < 12; i++) {
      const b = new Bench({ pad: '7894561230', seed: `solve${i}`, hp: 1e9, chapter: 1 + (i % 6) });
      b.f.lit = b.f.lit.filter((_, k) => (k * 7 + i) % 10 < 6);
      const line = solve(b.run, { beam: 20 })!;
      const text = writeOut(b.run, line);
      const outs = b.type(text.replaceAll('−', '-').replaceAll('⇋', 'M'));
      expect(outs.every(Boolean), text).toBe(true);
      expect(outs.reduce((n, o) => n + o!.damage * o!.strikes, 0), text).toBe(line.damage);
    }
  });
  it('beats typing the biggest number you can', () => {
    const b = new Bench({ pad: '7894561230', hp: 1e9 });
    expect(solve(b.run, { beam: 20, care: 0 })!.damage).toBeGreaterThan(98 * 2 * 3 * 5);
  });
});

describe('records', () => {
  it('add up, and open calculators', () => {
    const m = newMeta();
    expect(isOpen(m, 'standard')).toBe(true);
    expect(isOpen(m, 'black')).toBe(false);
    const run = newRun({ seed: 'meta' });
    run.chapter = 6;
    run.phase = 'won';
    run.log.words.push('bell');
    expect(finish(m, run).sort()).toEqual(['adder', 'black']);
    expect(m).toMatchObject({ runs: 1, wins: 1, chapter: 6, words: ['bell'], grades: { standard: 1 } });
    expect(finish(m, run)).toEqual([]);
    expect(unpackMeta(packMeta(m))).toEqual(m);
  });
  it('throw away anything broken', () => {
    expect(unpackRun(null)).toBeNull();
    expect(unpackRun('{"v":1')).toBeNull();
    expect(unpackRun('{"v":2}')).toBeNull();
    const run = newRun({ seed: 'old' });
    run.stickers.push({ id: 'gone', uid: 1, n: 0 });
    expect(unpackRun(packRun(run))).toBeNull();
    expect(unpackMeta('nope')).toEqual(newMeta());
  });
});

it('six chapters, eight digits', () => {
  expect(CHAPTERS.length).toBe(6);
  expect(digitsFor(1)).toBe(3);
  expect(digitsFor(6)).toBe(8);
  expect(ENEMIES.nought!.chapters).toEqual([6]);
});
