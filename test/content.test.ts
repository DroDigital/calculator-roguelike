import { describe, expect, it } from 'vitest';
import {
  COATINGS, ENEMIES, ENEMY_IDS, EVENTS, EVENT_IDS, FINISH, GRADES, ITEMS, ITEM_IDS, MODELS, MODEL_IDS, OPS, STICKERS, STICKER_IDS,
  act, newRun, optionsOf, pageText, poolFor, statsOf, type Run,
} from '../src/engine/index.ts';
import { Bench } from './help.ts';

const all = '7894561230';
/** Multiplier with a sticker, minus or over the one without. */
const mult = (stickers: string[], sum: string, o: ConstructorParameters<typeof Bench>[0] = {}) =>
  new Bench({ pad: all, chapter: 4, ...o, stickers }).one(sum).mult;

describe('stickers', () => {
  // sticker, sum, what it should make of the multiplier, and a pad if the usual one can't type it
  const cases: [string, string, (base: number) => number, string?][] = [
    ['star', '12×8=', (m) => m + 4],
    ['even', '12×8=', (m) => m + 6],
    ['even', '13×7=', (m) => m],
    ['odd', '13×7=', (m) => m + 6],
    ['barcode', '13×6=', (m) => m + 8],
    ['seven', '70+7=', (m) => m + 8, '7707'],
    ['snowman', '80+8=', (m) => m + 8, '8088'],
    ['zero', '50×40=', (m) => m + 12, '5400'],
    ['banana', '40+1=', (m) => m + 4],
    ['times', '12×8=', (m) => m + 5],
    ['times', '12+8=', (m) => m],
    ['plus', '12+8=', (m) => m + 6],
    ['minus', '12-8=', (m) => m + 6],
    ['work', '12×8=', (m) => m + 3],
    ['five', '12+3=', (m) => m + 7],
    ['nine', '12+6=', (m) => m + 9],
    ['dozen', '12×8=', (m) => m + 12],
    ['ribbon', '12×8=', (m) => m * 2],
    ['corner', '70×8=', (m) => m + 6], // 7 and 0
    ['smile', '12×8=', (m) => m + 2],
    ['fragile', '12×8=', (m) => m * 3],
    ['rib', '90+7=', (m) => m * 2],
    ['there', '9×=', (m) => m * 2],
    ['ice', '9×==', (m) => m * 2.5],
    ['racecar', '37×3=', (m) => m * 2.5, '373'],
    ['ladder', '99×5-39=', (m) => m * 4, '99539'], // 456
    ['round', '50×40=', (m) => m * 1.5, '5400'],
    ['pins', '50+5=', (m) => m * 2.5, '505'],
    ['snail', '5+8=', (m) => m * 3],
    ['bee', '35×21-2=', (m) => m * 5, '35212'], // 733 is EEL
    ['autograph', '80+20=', (m) => m * 4, '8020'],
    ['variety', '37×3=', (m) => m + 6, '373'],
    ['major', '37×3=', (m) => m * 2, '373'],
    ['pie', '78×4+2=', (m) => m * 3.14, '7842'], // 314
    ['answer', '80+4=', (m) => m * 4.2],
    ['less', '9×=', (m) => m * 2.5],
    ['less', '12×8=', (m) => m],
    ['masher', '15×2==', (m) => m + 5],
    ['gap', '12×8=', (m) => m + 8],
    ['offby', '12×8=', (m) => m + 4], // 97 is prime
    ['extra', '12×8=', (m) => m + 3],
    ['growth', '12×8=', (m) => m + 2],
    ['nuke', '12×8=', (m) => m * 2],
    ['third', '15×2===', (m) => m + 10],
    ['attend', '12×8=', (m) => m * 1.2],
  ];
  for (const [id, sum, want, pad = all] of cases) {
    it(`${STICKERS[id]!.name}: ${sum}`, () => {
      expect(mult([id], sum, { pad })).toBeCloseTo(want(mult([], sum, { pad })), 6);
    });
  }
  it('count from left to right', () => {
    expect(mult(['star', 'ribbon'], '12×8=')).toBe((3 + 4) * 2);
    expect(mult(['ribbon', 'star'], '12×8=')).toBe(3 * 2 + 4);
  });
  it('Carbon Copy does what its neighbour does', () => {
    expect(mult(['carbon', 'star'], '12×8=')).toBe(3 + 8);
    expect(mult(['star', 'carbon'], '12×8=')).toBe(3 + 4);
    expect(mult(['carbon', 'carbon', 'star'], '12×8=')).toBe(3 + 12);
  });
  it('Fragile falls off after 12 hits', () => {
    const b = new Bench({ pad: all, stickers: ['fragile'] });
    for (let i = 0; i < 4; i++) { b.light(); b.run.battery = 100; b.type('12==='); }
    expect(b.run.stickers).toEqual([]);
    expect(b.got('peel').map((e) => e.id)).toEqual(['fragile']);
  });
  it('Broken Record lands three times', () => {
    const b = new Bench({ pad: '373', stickers: ['record'] });
    b.type('37×3=');
    expect(b.f.max - b.f.hp).toBe(111 * 15 * 3);
  });
  it('Power Strip gives powers of two away', () => {
    const b = new Bench({ pad: all, chapter: 6, stickers: ['strip'] });
    expect(b.values('2×========')).toEqual([4, 8, 16, 32, 64, 128, 256, 512]);
    expect(b.f.eq).toBe(3);
  });
  it('Overflow Pipe wraps around', () => {
    const b = new Bench({ pad: all, stickers: ['pipe'] });
    const o = b.one('97×53='); // 5141
    expect(o.value).toBe(141);
    expect(o.mult).toBe(4 + 8 + 5);
    expect(new Bench({ pad: all, chapter: 6, stickers: ['pipe'], ops: ['pow'] }).values('97^86=')).toEqual([Number(97n ** 86n % 10n ** 8n)]);
  });
  it('Memory Foam keeps the chain', () => {
    const b = new Bench({ pad: all, stickers: ['foam'] });
    b.type('12×8=');
    act(b.run, { t: 'end' });
    expect(b.f.trail.acc).toBe(96);
    b.light();
    expect(b.one('+1=')).toMatchObject({ value: 97, mult: 4 + 2 + 4 });
  });
  it('Sticky Note holds the first digit of the turn', () => {
    const b = new Bench({ pad: all, stickers: ['note'] });
    expect(b.values('77=')).toEqual([77]);
    expect(b.run.stickers.length).toBe(1);
  });
  it('This Way Up, Rounding Up, Descending Order and Spell Check bend the answer', () => {
    const bent = (id: string, sum: string) => new Bench({ pad: all, chapter: 4, stickers: [id] }).one(sum).value;
    expect(bent('wayup', '12×3=')).toBe(63);
    expect(bent('roundup', '12×3=')).toBe(40);
    expect(bent('order', '12×3=')).toBe(63);
    expect(bent('spell', '89×=')).toBe(7921);
    expect(bent('spell', '35×21=')).toBe(736); // 735 is one away from GEL
  });
  it('Tic-Tac-Toe wants three in a row', () => {
    const b = new Bench({ pad: all, stickers: ['tictac'] });
    expect(b.one('78+9=').mult).toBe(2 * (3 + 2));
  });
  it('Punch Card pays out on the eighth calculation', () => {
    const b = new Bench({ pad: all, stickers: ['punch'] });
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) { b.light(); seen.push(...b.type('54===').map((o) => o!.mult)); }
    expect(seen).toEqual([2, 2, 2, 2, 2, 2, 2, 16, 2]);
  });
  it('Nine Lives works once', () => {
    const b = new Bench({ pad: all, stickers: ['lives'], atk: 500 });
    act(b.run, { t: 'end' });
    expect(b.run.battery).toBe(9);
    act(b.run, { t: 'end' });
    expect(b.run.phase).toBe('lost');
  });
  it('have names, text and a rarity', () => {
    expect(STICKER_IDS.length).toBeGreaterThan(60);
    expect(new Set(STICKER_IDS).size).toBe(STICKER_IDS.length);
    for (const id of STICKER_IDS) expect(STICKERS[id]!.text).toMatch(/[.!?]$/);
  });
});

describe('numbers with tricks', () => {
  const hurtBy = (enemy: string, sum: string, o = {}) => new Bench({ pad: all, chapter: 4, enemy, ...o }).type(sum).map((x) => Math.round((60 * x!.damage) / (x!.value * x!.mult)) / 60);
  it('halve what they do not like', () => {
    expect(hurtBy('oddball', '12×8=')).toEqual([0.5]);
    expect(hurtBy('oddball', '13×7=')).toEqual([1]);
    expect(hurtBy('even', '13×7=')).toEqual([0.5]);
    expect(hurtBy('acute', '12==')).toEqual([0.5, 1]);
    expect(hurtBy('bell', '12==')).toEqual([2 / 3, 2]);
    expect(hurtBy('imaginary', '12==')).toEqual([1, 0]);
    expect(hurtBy('polly', '12==')).toEqual([1, 0]);
    expect(hurtBy('slope', '12=+3=')).toEqual([1, 1]);
    expect(hurtBy('slope', '12=-3=')).toEqual([1, 0]);
    expect(hurtBy('cumference', '12==')).toEqual([0, 1]);
    expect(hurtBy('pemdas', '12+3+5=')).toEqual([1, 0]);
  });
  it('Obtuse Angle gets no patterns', () => {
    expect(new Bench({ pad: '373', enemy: 'obtuse' }).one('37×3=')).toMatchObject({ patterns: [], mult: 3 });
  });
  it('Miss Symmetry reads backwards', () => {
    expect(new Bench({ pad: all, enemy: 'symmetry' }).one('12×8=')).toMatchObject({ value: 69, raw: 96 });
  });
  it('The Remainder comes back once', () => {
    const b = new Bench({ pad: all, enemy: 'remainder', hp: 100 });
    b.type('12×8=');
    expect(b.f.hp).toBe(25);
    b.type('=');
    expect(b.run.phase).toBe('reward');
  });
  it('Asymptote stops at 1', () => {
    const b = new Bench({ pad: all, enemy: 'asymptote', hp: 100 });
    b.type('12×8=');
    expect(b.f.hp).toBe(1);
  });
  it('The House bans a digit', () => {
    const b = new Bench({ pad: all, enemy: 'house' });
    b.f.mem.digit = 9;
    expect(b.one('12×8=').damage).toBe(0);
    expect(b.one('54=')).toMatchObject({ damage: 108 });
  });
  it('Margin of Error takes a digit away', () => {
    expect(new Bench({ pad: all, enemy: 'margin', chapter: 4 }).stats().digits).toBe(5);
  });
  it('Discontinuity breaks an operator', () => {
    const b = new Bench({ pad: all, enemy: 'gap', chapter: 5 });
    const out = b.f.mem.out! - 1;
    b.type('12');
    expect(act(b.run, { t: 'op', i: out }).why).toBe('broken');
  });
  it('Dr. Derivative and Zero only touch your keys for the fight', () => {
    const b = new Bench({ pad: all, enemy: 'derivative', chapter: 5 });
    act(b.run, { t: 'end' });
    b.light();
    expect(b.values('86=')).toEqual([86]); // was 97
    expect(b.run.pad[2]!.d).toBe(9);
  });
  it('The Borrower gives your sticker back', () => {
    const b = new Bench({ pad: all, enemy: 'borrower', stickers: ['star'], hp: 200 });
    expect(b.one('12×8=').mult).toBe(3);
    expect(b.run.phase).toBe('reward');
    expect(b.run.stickers.map((s) => s.id)).toContain('star');
  });
  it('fill every chapter', () => {
    for (let c = 1; c <= 6; c++) {
      expect(poolFor(c, 'normal').length, `chapter ${c}`).toBeGreaterThanOrEqual(4);
      expect(poolFor(c, 'elite').length, `chapter ${c}`).toBeGreaterThanOrEqual(1);
      expect(poolFor(c, 'boss').length, `chapter ${c}`).toBeGreaterThanOrEqual(1);
    }
    for (const id of ENEMY_IDS) expect(ENEMIES[id]!.quirk).toMatch(/[.!?]$/);
  });
});

describe('the pencil case', () => {
  const use = (id: string, o: ConstructorParameters<typeof Bench>[0] = {}, at?: number) => {
    const b = new Bench({ pad: all, ...o });
    b.run.items = [id];
    const r = act(b.run, { t: 'item', i: 0, at });
    expect(r.why).toBeNull();
    expect(b.run.items).toEqual([]);
    return b;
  };
  it('Eraser rubs out a trick', () => {
    expect(use('eraser', { enemy: 'oddball' }).one('12×8=').trick).toBeNull();
    const b = use('eraser', { enemy: 'margin', chapter: 4 });
    expect(b.stats().digits).toBe(6);
  });
  it('Coffee, Red Pen, Stapler and AAA', () => {
    expect(use('coffee').f.eq).toBe(5);
    const pen = use('pen');
    expect(pen.type('12×8==').map((o) => o!.mult)).toEqual([9, 3]);
    const st = use('stapler', { atk: 30 });
    act(st.run, { t: 'end' });
    expect(st.run.battery).toBe(100);
    const b = new Bench({ pad: all });
    b.run.battery = 40;
    b.run.items = ['aaa'];
    act(b.run, { t: 'item', i: 0 });
    expect(b.run.battery).toBe(65);
  });
  it('Cheat Sheet writes something you can really type', () => {
    const b = use('cheat');
    expect(b.f.note).toMatch(/=/);
    expect(b.type(b.f.note).every((o) => o)).toBe(true);
  });
  it('Rubber Band relights what you used', () => {
    const b = new Bench({ pad: all });
    b.type('12×8=');
    b.run.items = ['band'];
    act(b.run, { t: 'item', i: 0 });
    expect(b.f.lit.length).toBe(10);
  });
  it('changes keys', () => {
    expect(use('marker', {}, 0).run.pad[0]!.f).toBe('neon');
    expect(use('white', {}, 0).run.pad[0]!.f).toBe('blank');
    expect(use('pencil', {}, 0).run.pad[0]!.d).toBe(8);
    expect(use('pencil', {}, 2).run.pad[2]!.d).toBe(0);
    expect(use('scissors', {}, 0).run.pad[0]).toBeNull();
    expect(use('copy', {}, 0).run.pad[10]).toMatchObject({ d: 7, f: 'plain' });
  });
  it('Hall Pass walks out without a reward', () => {
    const b = use('pass');
    expect(b.run.phase).toBe('doors');
    expect(b.run.step).toBe(1);
    const t = new Bench({ pad: all });
    t.f.tier = 'boss';
    t.run.items = ['pass'];
    expect(act(t.run, { t: 'item', i: 0 }).why).toBe('boss');
  });
  it('is kept if it would do nothing', () => {
    const b = new Bench({ pad: all });
    b.run.items = ['aaa'];
    expect(act(b.run, { t: 'item', i: 0 }).why).toBe('cant');
    expect(b.run.items).toEqual(['aaa']);
  });
});

describe('word problems', () => {
  const open = (id: string, seed = 'events'): Run => {
    const run = newRun({ seed });
    run.battery = 60;
    run.cents = 20;
    run.stickers = [{ id: 'star', uid: 500, n: 0 }];
    run.doors = [{ kind: 'recess' }];
    act(run, { t: 'door', i: 0 });
    run.event = { id, page: 'start', data: {}, note: '' };
    EVENTS[id]!.start?.({ run, data: run.event.data, ev: [] });
    return run;
  };
  for (const id of [...EVENT_IDS, 'recess']) {
    it(`${EVENTS[id]!.title}: every way through ends`, () => {
      const first = optionsOf(open(id)).length;
      expect(first).toBeGreaterThan(1);
      for (let i = 0; i < first; i++) {
        for (let k = 0; k < 12; k++) {
          const run = open(id, `${id}${i}${k}`);
          let steps = 0;
          while (run.phase === 'event' && steps++ < 60) {
            expect(pageText(run)).not.toMatch(/undefined|NaN/);
            const opts = optionsOf(run);
            for (const o of opts) expect(`${o.label} ${o.hint ?? ''}`).not.toMatch(/undefined|NaN/);
            const at = steps === 1 ? i : k % Math.max(1, opts.length);
            const o = opts[at];
            const r = act(run, { t: 'choose', i: at, at: o?.target === 'key' ? run.pad.findIndex(Boolean) : 0 });
            if (r.why) { expect(r.why).toBe('cant'); break; }
          }
          expect(run.battery).toBeGreaterThan(0);
          expect(run.cents).toBeGreaterThanOrEqual(0);
          expect(steps).toBeLessThan(60);
          if (run.phase === 'reward') act(run, { t: 'skip' });
        }
      }
    });
  }
  it('Monty Hall: switching wins two times in three', () => {
    let wins = 0;
    const n = 3000;
    for (let i = 0; i < n; i++) {
      const run = open('monty', `m${i}`);
      act(run, { t: 'choose', i: i % 3 });
      act(run, { t: 'choose', i: 1 });
      if (run.event!.page === 'car') wins++;
    }
    expect(wins / n).toBeGreaterThan(0.63);
    expect(wins / n).toBeLessThan(0.7);
  });
  it('the Hotel moves every key up one', () => {
    const run = open('hilbert');
    act(run, { t: 'choose', i: 0 });
    expect(run.pad.map((k) => k?.d ?? null)).toEqual([8, 9, 0, 5, 6, 7, 2, 3, 4, 1, null, null]);
  });
});

describe('calculators, grades and coats of paint', () => {
  it('all start up', () => {
    for (const id of MODEL_IDS) {
      const run = newRun({ seed: 'x', model: id });
      expect(MODELS[id]!.pad.length).toBe(12);
      expect(run.battery).toBe(statsOf(run).maxBattery);
      act(run, { t: 'door', i: 0 });
      expect(run.fight!.lit.length).toBe(statsOf(run).hand);
    }
    expect(newRun({ seed: 'x', model: 'solar' }).battery).toBe(50);
    expect(newRun({ seed: 'x', grade: 6 }).battery).toBe(75);
    expect(GRADES.length).toBe(10);
  });
  it('are all described', () => {
    for (const id of ITEM_IDS) expect(ITEMS[id]!.text).toMatch(/[.!?]$/);
    for (const o of Object.values(OPS)) expect(o.text).toMatch(/[.!?]$/);
    for (const c of COATINGS) expect(FINISH[c].text).toMatch(/[.!?]$/);
  });
});
