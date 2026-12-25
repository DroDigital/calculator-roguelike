// The director. The engine settles an action at once and says what happened; this plays it back at a human speed.
// Nobody ever waits for it: press something while it is running and it catches up on the spot.

import { signal } from '@preact/signals';
import {
  ENEMIES, FAMOUS, OPS, PATTERN, PATTERNS, STICKERS, WORDS, digitAt, foe, patternValue, statsOf,
  type Action, type Beat, type Ev, type Outcome, type PatternId, type Refusal, type Run,
} from '../engine/index.ts';
import { confetti, dropDigit, float, move, quake, shards, shot, splat, spot } from './fx.ts';
import { LOOKS } from './looks.ts';
import { sound } from './sound.ts';
import { ask, calm, doIt, settings, sheet, shown, truth } from './state.ts';
import { hushTip, tips } from './tips.ts';
import { NO, full, mult, short } from './words.ts';

// ───────────────────────── what is on screen while a hit plays out

export interface Lcd { main: string; top: string; flags: readonly PatternId[]; mode: 'hit' | 'error' | 'word'; word: string }
export const lcd = signal<Lcd | null>(null);
export const led = signal<number | null>(null);
export const hp = signal(0);
export const battery = signal(0);
export const cents = signal(0);
export type Mood = 'idle' | 'arrive' | 'hurt' | 'bite' | 'smug' | 'sleep' | 'dead';
export const mood = signal<Mood>('idle');
/** The last few sums, and how the newest one is adding up. */
export interface Line { sum: string; value: string; beats: { label: string; n: string }[]; mult: string; total: string; error?: boolean }
export const tape = signal<Line[]>([]);
export const message = signal<{ text: string; key: number } | null>(null);
export const trick = signal(0);
export const banner = signal<{ text: string; sub?: string; cls: string; key: number } | null>(null);
export interface Toast { key: number; title: string; text: string; kind: 'word' | 'famous' | 'note' }
export const toasts = signal<Toast[]>([]);
export const playing = signal(false);

// ───────────────────────── time

let rush = false;
const sleepers = new Set<() => void>();
export function wait(ms: number): Promise<void> {
  if (rush || ms <= 0) return Promise.resolve();
  return new Promise((ok) => {
    const done = () => { clearTimeout(id); sleepers.delete(done); ok(); };
    const id = setTimeout(done, ms / settings.value.speed);
    sleepers.add(done);
  });
}
export function hurry(): void {
  if (!playing.value) return;
  rush = true;
  for (const wake of [...sleepers]) wake();
}

const rolls = new Map<object, number>();
/** Rolls a number on screen to where it should be. */
function roll(s: { value: number }, to: number, ms: number): void {
  cancelAnimationFrame(rolls.get(s) ?? 0);
  const from = s.value;
  if (ms <= 0 || from === to || calm.value) { s.value = to; return; }
  const t0 = performance.now();
  const len = ms / settings.value.speed;
  const go = (now: number) => {
    const k = Math.min(1, (now - t0) / len);
    s.value = k === 1 ? to : Math.round(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) rolls.set(s, requestAnimationFrame(go));
  };
  rolls.set(s, requestAnimationFrame(go));
}
/** Straight to it, with nothing left moving. */
function settle(r: Run): void {
  roll(battery, r.battery, 0);
  roll(cents, r.cents, 0);
  if (r.fight) roll(hp, r.fight.hp, 0);
}
export function sync(): void { if (shown.value) settle(shown.value); }
/** The show fell over. Never mind the show: put the real state on screen. */
function catchUp(): void {
  const r = truth();
  wipe();
  mood.value = 'idle';
  banner.value = null;
  shown.value = r && structuredClone(r);
  sync();
}

// ───────────────────────── sending an action

const queue: (() => Promise<void> | void)[] = [];
async function pump(): Promise<void> {
  if (playing.value) return;
  playing.value = true;
  while (queue.length) {
    try { await queue.shift()!(); } catch (e) { console.error(e); catchUp(); }
  }
  playing.value = false;
  rush = false;
  tips();
}

let key = 1;
export function say(text: string): void {
  const m = { text, key: key++ };
  message.value = m;
  setTimeout(() => { if (message.value === m) message.value = null; }, 1500);
}
export function refuse(why: Refusal): void {
  say(NO[why]);
  sound.no();
  move('lcd', 'shake');
}

/** Let go of the last hit, so the display shows what is being typed. */
function wipe(): void { lcd.value = null; led.value = null; }

/** Do it, then show it. Returns why not, if it can't be done. */
export function send(a: Action, quiet = false): Refusal | null {
  if (playing.value) hurry();
  const done = doIt(a);
  if (!done) return 'phase';
  const { why, ev, after } = done;
  if (why) { if (!quiet) refuse(why); return why; }
  message.value = null;
  if (!ev.length && !playing.value) { wipe(); shown.value = after; settle(after); tips(); return null; }
  if (ev.length) hushTip();
  queue.push(() => playback(ev, after));
  void pump();
  return null;
}

// ───────────────────────── playing it back

function patch(change: (r: Run) => void): void {
  if (!shown.value) return;
  const r = structuredClone(shown.value);
  change(r);
  shown.value = r;
}

async function playback(ev: Ev[], after: Run): Promise<void> {
  const before = shown.value;
  const fighting = !!before?.fight && before.phase === 'fight';
  // A new fight: put it on stage first, with nothing lit.
  if (!fighting && after.phase === 'fight') {
    const r = structuredClone(after);
    r.fight!.lit = [];
    wipe();
    tape.value = [];
    sheet.value = null;
    ask.value = null;
    roll(hp, after.fight!.max, 0);
    mood.value = 'arrive';
    shown.value = r;
    sound.arrive();
    if (r.fight!.tier === 'boss') { banner.value = { text: `Chapter test`, sub: ENEMIES[r.fight!.enemy]!.name, cls: 'test', key: key++ }; await wait(900); banner.value = null; }
    await wait(360);
    mood.value = 'idle';
  }
  if (!ev.length) wipe();
  for (const e of ev) await show(e, after);
  if (after.phase !== 'fight') { wipe(); mood.value = 'idle'; banner.value = null; }
  shown.value = after;
  settle(after);
}

const label = (r: Run, b: Beat): string => {
  switch (b.by.t) {
    case 'digits': return b.n === 1 ? '1 digit' : `${b.n} digits`;
    case 'key': return r.pad[b.by.slot] ? `${digitAt(r, b.by.slot)} key` : 'key';
    case 'op': return OPS[r.ops[b.by.slot]!.id].name;
    case 'pattern': return PATTERN[b.by.id].name;
    case 'sticker': return STICKERS[r.stickers[b.by.i]?.id ?? '']?.name ?? 'Sticker';
    case 'enemy': return foe(r.fight!).name;
    case 'model': return 'Calculator';
    case 'item': return 'Red Pen';
  }
};
const nudge = (b: Beat['by']): void => {
  if (b.t === 'key') move(`key-${b.slot}`, 'pop');
  else if (b.t === 'op') move(`op-${b.slot}`, 'pop');
  else if (b.t === 'sticker') move(`sticker-${b.i}`, 'big');
};

const cut = (v: number): string => (Math.abs(v) >= 1e15 ? short(v, 0) : String(v));

async function hit(e: Extract<Ev, { t: 'hit' }>): Promise<void> {
  const { out } = e;
  const r = shown.value!;
  const f = r.fight!;
  const line: Line = { sum: e.sum, value: cut(out.value), beats: [], mult: '', total: '' };
  const print = () => { tape.value = [...tape.value.slice(0, -1), { ...line, beats: line.beats.slice() }]; };
  sound.equals();
  move('equals', 'press');
  sheet.value = null;
  tape.value = [...tape.value.slice(-30), line];

  // The answer, and anything that bends it.
  const start = out.bends.length || out.raw !== out.value ? out.raw : out.value;
  const fits = String(Math.abs(start)).length <= statsOf(r).digits;
  const base = { top: `${e.sum} =`, flags: [], mode: 'hit' as const, word: '' };
  lcd.value = { ...base, main: fits ? cut(start) : cut(out.bends[0]?.to ?? out.value) };
  led.value = 0;
  patch((s) => { const x = s.fight!; x.a = x.b = x.op = null; x.note = ''; if (!out.free) x.eq = Math.max(0, x.eq - 1); x.undo = []; });
  if (!fits) float('wrapped round', 'lcd', 'small', -30);
  move('lcd-main', 'pop');
  await wait(110);
  for (const b of out.bends) {
    nudge(b.by);
    lcd.value = { ...lcd.value!, main: cut(b.to) };
    move('lcd-main', 'pop');
    sound.beat(2, false);
    await wait(190);
  }

  // The multiplier, one reason at a time. Later reasons come quicker.
  let i = 0;
  for (const b of out.beats) {
    const n = b.k === '+' ? `${b.n < 0 ? '−' : '+'}${mult(Math.abs(b.n))}` : b.k === 'x' ? `×${mult(b.n)}` : b.n === 1 ? 'again' : `${b.n + 1} times`;
    line.beats.push({ label: label(r, b), n: b.by.t === 'digits' ? mult(b.n) : n });
    print();
    led.value = b.mult;
    move('led', b.k === 'x' ? 'big' : 'pop', 0.7);
    sound.beat(i, b.k !== '+');
    nudge(b.by);
    if (b.by.t === 'pattern') {
      const { id } = b.by;
      lcd.value = { ...lcd.value!, flags: [...lcd.value!.flags, id] };
      if (id === 'word') { lcd.value = { ...lcd.value, mode: 'word', word: (WORDS.get(out.value) ?? '').toUpperCase() }; sound.whoosh(); setTimeout(() => sound.word(), 180); await wait(420); }
    }
    if (b.by.t !== 'digits') float(n, b.by.t === 'pattern' ? `flag-${b.by.id}` : b.by.t === 'sticker' ? `sticker-${b.by.i}` : b.by.t === 'op' ? `op-${b.by.slot}` : b.by.t === 'key' ? `key-${b.by.slot}` : 'led', b.k === '+' ? 'plus' : 'times', -38, 650);
    await wait(Math.max(60, 150 - i * 11));
    i++;
  }
  line.mult = mult(out.mult);
  line.total = short(out.damage, 1e9);
  print();

  // And there it goes.
  const max = f.max;
  let from = e.from;
  for (let k = 0; k < Math.max(1, e.hits.length); k++) {
    const to = e.hits[k] ?? from;
    const power = Math.min(1, Math.log10(1 + Math.abs(from - to)) / Math.log10(1 + max)) * Math.min(1, 0.35 + Math.abs(from - to) / Math.max(1, from));
    const none = out.damage === 0;
    shot(none ? '0' : full(Math.abs(out.damage)), 'led', 'foe', 270 / settings.value.speed, `${out.damage < 0 ? 'good' : ''} ${none ? 'dud' : ''}`);
    move('calc', 'jolt', 0.8);
    await wait(250);
    if (out.trick) trick.value++;
    if (none) { sound.dud(); float('no effect', 'foe', 'small'); mood.value = 'smug'; }
    else if (out.damage < 0) { sound.heal(); float(`+${short(-out.damage)}`, 'foe', 'plus'); mood.value = 'smug'; }
    else {
      mood.value = 'hurt';
      sound.hit(power);
      quake(power * 0.9);
      const look = LOOKS[f.enemy]!;
      splat(spot('foe'), [look.fill, look.ink, look.fill], Math.round(6 + power * 26), 0.6 + power * 0.7);
      lose(from, to, f.enemy);
      if (out.trick === 'weak') float('weak', 'foe', 'small', -80);
      if (out.trick === 'strong') float('strong!', 'foe', 'times', -80);
    }
    roll(hp, to, 420);
    from = to;
    await wait(k < e.hits.length - 1 ? 170 : 260);
  }
  if (mood.value !== 'dead') mood.value = 'idle';
}

/** Digits that have been knocked off fall on the floor. */
function lose(from: number, to: number, enemy: string): void {
  const plain = (n: number) => full(n).replaceAll(',', ''); // String() would turn the biggest ones into 1e+21
  const text = plain(from);
  const gone = text.length - (to > 0 ? plain(to).length : 0);
  if (gone <= 0) return;
  const s = spot('foe-digit');
  const look = LOOKS[enemy]!;
  // They come off the front, which is the top row when it is standing on its own shoulders.
  const drawn = document.querySelector<SVGTextElement>('g[data-r=foe-digit] text, text[data-r=foe-digit]');
  const row = drawn?.textContent?.replace(/\D/g, '').length || text.length;
  const size = Math.min(170, Math.max(24, Number(drawn?.getAttribute('font-size') ?? 0) * (drawn?.getScreenCTM()?.d ?? 0) * 1.1));
  const floor = spot('calc').y - spot('calc').h / 2 - 8;
  for (let i = 0; i < Math.min(gone, 12); i++) dropDigit({ ...s, x: s.x - s.w / 2 + (((i % row) + 0.5) / row) * s.w }, text[i]!, look.font, look.fill, look.ink, size, floor);
  sound.clatter();
}

async function show(e: Ev, after: Run): Promise<void> {
  const r = shown.value!;
  switch (e.t) {
    case 'hit': await hit(e); break;

    case 'error': {
      const zero = e.why === 'zero';
      sound.equals();
      move('equals', 'press');
      sheet.value = null;
      lcd.value = { main: 'E', top: zero ? `${e.sum} =` : `${e.sum} = ${short(e.raw, 1e12)}`, flags: [], mode: 'error', word: '' };
      led.value = null;
      tape.value = [...tape.value.slice(-30), { sum: e.sum, value: 'Error', beats: [], mult: '', total: '', error: true }];
      if (r.phase === 'fight') patch((s) => { const x = s.fight!; x.a = x.b = x.op = null; x.eq = 0; });
      await wait(90);
      sound.error();
      move('lcd', 'shake');
      quake(0.5);
      float(zero ? 'You can’t divide by zero' : 'Doesn’t fit', 'lcd', 'bad', -52, 1300);
      if (r.phase !== 'fight') setTimeout(() => sound.vanish(), 500 / settings.value.speed);
      await wait(r.phase === 'fight' ? 620 : 2050);
      break;
    }

    case 'hurt':
      if (e.why === 'bite') {
        mood.value = 'bite';
        await wait(calm.value ? 90 : 330);
        sound.bite();
        quake(0.28 + e.n / 60);
        move('calc', 'shake');
      } else sound.dark();
      roll(battery, Math.max(0, battery.value - e.n), 300);
      move('battery', 'big');
      float(`−${e.n}`, 'battery', 'bad', e.why === 'bite' ? 52 : 40, 1000);
      await wait(e.why === 'bite' ? 380 : 160);
      mood.value = 'idle';
      break;

    case 'heal':
      sound.heal();
      roll(battery, battery.value + e.n, 300);
      if (e.by) nudge(e.by);
      float(`+${e.n}`, 'battery', 'good', 44, 900);
      await wait(110);
      break;

    case 'cents':
      roll(cents, cents.value + e.n, 250);
      if (e.n > 0) sound.coin(); else sound.spend();
      if (e.by) nudge(e.by);
      move('cents', 'pop');
      float(`${e.n > 0 ? '+' : '−'}${Math.abs(e.n)}¢`, 'cents', e.n > 0 ? 'coin' : 'bad', 44, 900);
      await wait(90);
      break;

    case 'enemy':
      mood.value = 'smug';
      trick.value++;
      float(`+${short(e.hp - e.from)}`, 'foe', 'plus');
      sound.heal();
      roll(hp, e.hp, 420);
      await wait(460);
      mood.value = 'idle';
      break;

    case 'skip':
      if (after.phase === 'fight' && r.fight?.stunned) { mood.value = 'sleep'; }
      float(e.why, 'foe', 'small');
      await wait(420);
      mood.value = 'idle';
      break;

    case 'turn':
      wipe();
      patch((s) => {
        const x = s.fight;
        const y = after.fight;
        if (!x) return;
        x.a = x.b = x.op = null;
        x.turn = e.n;
        x.eq = statsOf(s).equals;
        x.halved = x.stunned = false;
        x.trail.acc = null;
        x.trail.rep = null;
        if (y && y.turn === e.n) { x.trail.acc = y.trail.acc; x.trail.rep = y.trail.rep; x.atk = y.atk; }
      });
      if (e.n > 1) await wait(120);
      break;

    case 'draw': {
      // Off first: some numbers shuffle the lot.
      for (const slot of e.slots) if (r.fight?.lit.includes(slot)) { patch((s) => { s.fight!.lit = []; }); break; }
      let i = 0;
      for (const slot of e.slots) {
        patch((s) => { if (s.fight && !s.fight.lit.includes(slot)) s.fight.lit.push(slot); });
        sound.light(i++);
        move(`key-${slot}`, 'drop', 0.7);
        await wait(42);
      }
      break;
    }

    case 'dim':
      patch((s) => { if (s.fight) { s.fight.lit = s.fight.lit.filter((x) => !e.slots.includes(x)); s.fight.a = s.fight.b = s.fight.op = null; } });
      sound.dark();
      await wait(140);
      break;

    case 'jam':
      patch((s) => { if (s.fight) { s.fight.lit = s.fight.lit.filter((x) => !e.slots.includes(x)); s.fight.jammed.push(...e.slots); } });
      trick.value++;
      sound.stamp();
      for (const slot of e.slots) move(`key-${slot}`, 'shake');
      await wait(260);
      break;

    case 'bend':
      patch((s) => { if (s.fight && after.fight) for (const slot of e.slots) s.fight.bent[slot] = after.fight.bent[slot]!; });
      trick.value++;
      sound.dark();
      for (const slot of e.slots) move(`key-${slot}`, 'big');
      await wait(300);
      break;

    case 'shatter':
      shards(spot(`key-${e.slot}`), '#bfe3ea', 22);
      sound.glass();
      patch((s) => { s.pad[e.slot] = null; });
      float('It broke', `key-${e.slot}`, 'small');
      await wait(260);
      break;

    case 'peel': {
      const i = r.stickers.findIndex((s) => s.id === e.id);
      if (i >= 0) {
        float(e.why, `sticker-${i}`, 'small', -54, 1300);
        shards(spot(`sticker-${i}`), '#f4f1e8', 8);
        patch((s) => { s.stickers.splice(i, 1); });
      }
      sound.tear();
      await wait(380);
      break;
    }

    case 'quirk':
      trick.value++;
      float(e.text, 'foe', 'small', -80, 1200);
      await wait(260);
      break;

    case 'new': toast(e); break;
    case 'say': toastNote(e.text); break;

    case 'win': {
      const at = spot('foe');
      const look = LOOKS[r.fight!.enemy]!;
      mood.value = 'dead';
      tape.value = tape.value.slice();
      await wait(180);
      if (e.exact) {
        banner.value = { text: 'Perfect zero', sub: 'Nothing left over: +10 battery, +4¢', cls: 'perfect', key: key++ };
        sound.perfect();
        confetti(at, ['#ffd23f', '#fff6e4', '#ff7aa8', '#4fc3f7', look.fill], 90);
        await wait(1150);
      } else {
        sound.win();
        confetti(at, [look.fill, look.ink, '#fff6e4'], 46);
        await wait(720);
      }
      break;
    }

    case 'lose':
      sound.lose();
      lcd.value = { main: '', top: '', flags: [], mode: 'error', word: '' };
      patch((s) => { if (s.fight) s.fight.lit = []; });
      await wait(1300);
      break;

    case 'finale':
      mood.value = 'dead';
      sound.whoosh();
      await wait(900);
      break;

    case 'phase': break;
  }
}

// ───────────────────────── things worth telling you about

function push(t: Omit<Toast, 'key'>): void {
  const x = { ...t, key: key++ };
  toasts.value = [...toasts.value.slice(-1), x];
  setTimeout(() => { toasts.value = toasts.value.filter((y) => y !== x); }, 3600);
}
function toast(e: Extract<Ev, { t: 'new' }>): void {
  if (e.kind === 'word') push({ kind: 'word', title: String(e.n), text: 'upside down, it’s a word' });
  else push({ kind: 'famous', title: full(e.n), text: FAMOUS.get(e.n) ?? '' });
}
export const toastNote = (text: string): void => push({ kind: 'note', title: '', text });

/** Everything a pattern is worth right now, for the preview flags and the crib sheet. */
export const worth = (r: Run, id: PatternId): number => patternValue(id, r.levels[id]);
export const hasAny = (o: Outcome | null): boolean => !!o && PATTERNS.some((p) => o.patterns.includes(p));
