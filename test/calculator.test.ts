import { describe, expect, it } from 'vitest';
import { act, currentPlay } from '../src/engine/index.ts';
import { Bench } from './help.ts';

const all = '7894561230';

describe('the calculator', () => {
  it('works out a sum, and = again repeats the last operation', () => {
    expect(new Bench({ pad: '373' }).values('37×3===')).toEqual([111, 333, 999]);
    expect(new Bench({ pad: all }).values('7+30===')).toEqual([37, 67, 97]);
    expect(new Bench({ pad: all, chapter: 3 }).values('2×5===')).toEqual([10, 50, 250]);
  });
  it('uses the display itself when an operator has no second number', () => {
    expect(new Bench({ pad: all, chapter: 3 }).values('9×===')).toEqual([81, 729, 6561]);
    expect(new Bench({ pad: all, chapter: 3 }).values('9×=×=')).toEqual([81, 6561]);
  });
  it('works out a waiting sum when you press another operator', () => {
    const b = new Bench({ pad: all });
    expect(b.values('5×3+')).toEqual([15]);
    expect(b.f.eq).toBe(2);
    expect(b.values('7=')).toEqual([22]);
  });
  it('lets you change your mind about an operator', () => {
    const b = new Bench({ pad: all });
    expect(b.values('8×+-2=')).toEqual([6]);
  });
  it('hits with a lone number, and again', () => {
    expect(new Bench({ pad: all }).values('97==')).toEqual([97, 97]);
  });
  it('starts over when you type after an answer', () => {
    const b = new Bench({ pad: all });
    b.type('12×3=');
    expect(b.f.trail.digits).toBe(3);
    b.type('45=');
    expect(b.f.trail.digits).toBe(2);
    expect(b.f.trail.chainHits).toBe(1);
  });
  it('keeps numbers to two digits', () => {
    const b = new Bench({ pad: all });
    b.type('12');
    expect(act(b.run, { t: 'digit', slot: b.f.lit[0]! }).why).toBe('long');
    const wide = new Bench({ pad: all, stickers: ['large'] });
    expect(wide.values('123=')).toEqual([123]);
  });
  it('counts a leading zero as a digit you used', () => {
    const b = new Bench({ pad: all });
    const o = b.one('05+9=');
    expect(o.value).toBe(14);
    expect(o.mult).toBe(3 + 2); // three digits, and + itself
  });
  it('divides rounding down', () => {
    expect(new Bench({ pad: all }).values('97÷8=')).toEqual([12]);
  });
  it('only lets you use lit keys, once each', () => {
    const b = new Bench({ pad: all });
    const slot = b.f.lit[0]!;
    expect(act(b.run, { t: 'digit', slot }).why).toBeNull();
    expect(act(b.run, { t: 'digit', slot }).why).toBe('dark');
  });
  it('gives three calculations, then takes its turn', () => {
    const b = new Bench({ pad: all, atk: 5 });
    b.type('12==');
    expect(b.f.turn).toBe(1);
    b.type('=');
    expect(b.f.turn).toBe(2);
    expect(b.run.battery).toBe(95);
    expect(b.f.eq).toBe(3);
    expect(b.f.trail.acc).toBeNull();
  });
  it('will not let an operator spend the last calculation for you', () => {
    const b = new Bench({ pad: all });
    b.type('12==×5');
    expect(act(b.run, { t: 'op', i: 3 }).why).toBe('last');
  });
  it('undoes typing, one press at a time, back to the last =', () => {
    const b = new Bench({ pad: all });
    b.type('12×3');
    const lit = b.f.lit.length;
    act(b.run, { t: 'back' });
    expect(b.f.lit.length).toBe(lit + 1);
    expect(b.f.b).toBeNull();
    act(b.run, { t: 'back' });
    expect(b.f.op).toBeNull();
    act(b.run, { t: 'back' });
    act(b.run, { t: 'back' });
    expect(b.f.a).toBeNull();
    expect(act(b.run, { t: 'back' }).why).toBe('empty');
    expect(b.f.lit.sort()).toEqual(b.run.pad.flatMap((k, i) => (k ? [i] : [])).sort());
  });
});

describe('overflow and dividing by zero', () => {
  it('is an error that costs battery and ends the turn', () => {
    const b = new Bench({ pad: all, atk: 5 });
    expect(b.type('97×53=')).toEqual([null]);
    expect(b.got('error')[0]).toMatchObject({ why: 'overflow', cost: 10, raw: 5141 });
    expect(b.run.battery).toBe(85);
    expect(b.f.turn).toBe(2);
    expect(b.f.hp).toBe(b.f.max);
  });
  it('shows up in the preview first', () => {
    const b = new Bench({ pad: all });
    b.type('97×53');
    expect(b.peek()?.error).toBe('overflow');
  });
  it('happens when you divide by zero', () => {
    const b = new Bench({ pad: all });
    expect(b.type('5÷0=')).toEqual([null]);
    expect(b.got('error')[0]!.why).toBe('zero');
  });
  it('gets a digit further away every chapter', () => {
    expect(new Bench({ pad: all, chapter: 2 }).values('97×53=')).toEqual([5141]);
    expect(new Bench({ pad: all, chapter: 6 }).stats().digits).toBe(8);
  });
});

describe('damage', () => {
  it('is the result times the multiplier', () => {
    const b = new Bench({ pad: all });
    const o = b.one('12×8=');
    expect(o).toMatchObject({ value: 96, mult: 3, damage: 288 });
    expect(b.f.max - b.f.hp).toBe(288);
  });
  it('keeps counting digits while the chain goes on', () => {
    const b = new Bench({ pad: all });
    expect(b.type('12×8=-4=').map((o) => o!.mult)).toEqual([3, 4]);
  });
  it('adds patterns up', () => {
    const o = new Bench({ pad: '373' }).one('37×3=');
    expect(o.patterns).toEqual(['mirror', 'repeat']);
    expect(o.mult).toBe(3 + 5 + 7);
  });
  it('is previewed exactly', () => {
    const b = new Bench({ pad: all, stickers: ['star', 'ribbon', 'odd'] });
    b.type('12×8');
    const seen = b.peek()!;
    const o = b.one('=');
    expect(o).toEqual(seen);
  });
  it('heals the number if the answer is negative', () => {
    const b = new Bench({ pad: all, hp: 1000 });
    b.type('97=');
    const hp = b.f.hp;
    expect(b.one('3-8=')).toMatchObject({ value: -5, patterns: [] });
    expect(b.f.hp).toBe(hp + 10);
  });
  it('never goes past zero, and a near miss is a perfect zero', () => {
    const b = new Bench({ pad: all, hp: 287 });
    b.type('12×8=');
    expect(b.got('win')).toEqual([{ t: 'win', exact: true }]);
    expect(b.run.phase).toBe('reward');
    const messy = new Bench({ pad: all, hp: 200 });
    messy.type('12×8=');
    expect(messy.got('win')).toEqual([{ t: 'win', exact: false }]);
  });
});

describe('operators', () => {
  const with4 = (id: Parameters<typeof Bench.prototype.type>[0], o: ConstructorParameters<typeof Bench>[0]) => new Bench({ pad: all, chapter: 5, ...o }).values(id);
  it('each do their thing', () => {
    expect(with4('5F8====', { ops: ['fibo'], stickers: ['overtime'] })).toEqual([13, 21, 34, 55]);
  });
  it('mark up by a percentage', () => expect(with4('90%50==', { ops: ['pct'], pad: '90505' })).toEqual([135, 202]));
  it('glue, keeping the nought in 05', () => expect(with4('12&05=', { ops: ['glue'] })).toEqual([1205]));
  it('square, pile up, jump to primes', () => {
    expect(with4('12S==', { ops: ['sq'] })).toEqual([144, 20736]);
    expect(with4('10Σ==', { ops: ['sum'] })).toEqual([55, 1540]);
    expect(with4('8P===', { ops: ['next'] })).toEqual([11, 13, 17]);
  });
  it('mirror, double, factorial and power', () => {
    expect(with4('37M=', { ops: ['flip'] })).toEqual([3773]);
    expect(with4('7D==', { ops: ['ditto'] })).toEqual([77, 7777]);
    expect(with4('5!=', { ops: ['fact'] })).toEqual([120]);
    expect(with4('3^4=', { ops: ['pow'] })).toEqual([81]);
    expect(with4('7N==', { ops: ['tens'] })).toEqual([70, 700]);
  });
  it('take no second number when they do not need one', () => {
    const b = new Bench({ pad: all, chapter: 5, ops: ['sq', 'add'] });
    b.type('12S');
    expect(act(b.run, { t: 'digit', slot: b.f.lit[0]! }).why).toBe('unary');
    expect(b.values('+')).toEqual([144]);
  });
  it('+ adds multiplier, − recharges, ÷ halves the bite', () => {
    expect(new Bench({ pad: all }).one('12+8=').mult).toBe(3 + 2);
    const m = new Bench({ pad: all });
    m.run.battery = 50;
    m.type('12-8=');
    expect(m.run.battery).toBe(52);
    const d = new Bench({ pad: all, atk: 9 });
    d.type('80÷2=');
    act(d.run, { t: 'end' });
    expect(d.run.battery).toBe(95);
  });
  it('get +3 mult for each level', () => {
    const b = new Bench({ pad: all });
    b.run.ops[1]!.lv = 3;
    expect(b.one('12×8=').mult).toBe(3 + 6);
  });
});

describe('keys', () => {
  it('gold pays and solar recharges', () => {
    const b = new Bench({ pad: '1g2o8' });
    b.run.battery = 50;
    const c = b.run.cents;
    b.type('12×8=');
    expect(b.run.cents).toBe(c + 1);
    expect(b.run.battery).toBe(52);
  });
  it('neon counts for the whole chain, steel while you leave it alone', () => {
    const b = new Bench({ pad: '1n283s' });
    expect(b.type('12×8=-3=').map((o) => o!.mult)).toEqual([3 + 4 + 3, 4 + 4]);
  });
  it('glass multiplies', () => {
    expect(new Bench({ pad: '1l28' }).one('12×8=').mult).toBe(4.5);
  });
  it('twins type twice when there is room', () => {
    expect(new Bench({ pad: '3t7' }).values('3×7=')).toEqual([231]);
    expect(new Bench({ pad: '3t7' }).values('73=')).toEqual([73]);
  });
  it('blanks are whatever you like', () => {
    expect(new Bench({ pad: '0b0b' }).values('97=')).toEqual([97]);
  });
  it('rubber bounces back once', () => {
    const b = new Bench({ pad: '7r1' });
    expect(b.values('77+1=')).toEqual([78]);
    expect(b.f.lit).toEqual([]);
  });
});

describe('C', () => {
  it('swaps typed digits for new ones', () => {
    const b = new Bench({ pad: all });
    b.f.lit = [0, 1, 2, 3, 4, 5];
    b.f.bag = [6, 7, 8, 9];
    b.type('78');
    act(b.run, { t: 'clear' });
    expect(b.f.a).toBeNull();
    expect([...b.f.lit].sort()).toEqual([2, 3, 4, 5, 6, 7]);
    expect(b.f.spent).toEqual([0, 1]);
    expect(b.f.clears).toBe(2);
  });
  it('swaps the whole hand if nothing is typed', () => {
    const b = new Bench({ pad: all });
    b.f.lit = [0, 1, 2, 3, 4, 5];
    b.f.bag = [6, 7, 8, 9];
    act(b.run, { t: 'clear' });
    expect(b.f.lit).toEqual([6, 7, 8, 9]);
    expect(b.f.clears).toBe(2);
  });
  it('runs out', () => {
    const b = new Bench({ pad: all });
    for (let i = 0; i < 3; i++) expect(act(b.run, { t: 'clear' }).why).toBeNull();
    expect(act(b.run, { t: 'clear' }).why).toBe('spent');
  });
});

it('has nothing to work out before you type', () => {
  const b = new Bench({ pad: all });
  expect(currentPlay(b.run)).toBeNull();
  expect(act(b.run, { t: 'equals' }).why).toBe('empty');
  expect(act(b.run, { t: 'op', i: 0 }).why).toBe('empty');
});
