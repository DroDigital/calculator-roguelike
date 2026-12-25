// Every sound is made here from scratch: no files, just oscillators and noise.

import { effect } from '@preact/signals';
import { settings } from './state.ts';

let ctx: AudioContext | null = null;
let sfx: GainNode;
let mus: GainNode;
let hiss: AudioBuffer;

/** Browsers only allow sound after a tap, so every tap tries. */
export function wake(): void {
  if (!ctx) {
    try { ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 5;
    squash.connect(ctx.destination);
    sfx = ctx.createGain();
    mus = ctx.createGain();
    sfx.connect(squash);
    mus.connect(squash);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes();
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}
/** Quiet while nobody is looking, and back again after. */
export function rest(quiet: boolean): void { if (ctx) void (quiet ? ctx.suspend() : ctx.resume()).catch(() => {}); }
function volumes(): void {
  const { sound: loud, music: tuneful } = settings.value; // read before anything else, or the effect below never hears of a change
  if (!ctx) return;
  sfx.gain.value = loud ** 2 * 0.9;
  mus.gain.setTargetAtTime(tuneful ** 2 * 1.1, ctx.currentTime, 0.1);
}
effect(volumes);

interface Tone { f: number; to?: number; d?: number; v?: number; type?: OscillatorType; at?: number; a?: number; lp?: number; out?: AudioNode }
function tone({ f, to, d = 0.12, v = 0.3, type = 'triangle', at = 0, a = 0.003, lp, out }: Tone): void {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0004, t + a + d);
  if (lp) {
    const q = ctx.createBiquadFilter();
    q.type = 'lowpass';
    q.frequency.value = lp;
    o.connect(q).connect(g);
  } else o.connect(g);
  g.connect(out ?? sfx);
  o.start(t);
  o.stop(t + a + d + 0.05);
}
interface Noise { d?: number; v?: number; at?: number; kind?: BiquadFilterType; f?: number; to?: number; q?: number; out?: AudioNode }
function noise({ d = 0.05, v = 0.3, at = 0, kind = 'highpass', f = 2000, to, q = 0.8, out }: Noise): void {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = hiss;
  const b = ctx.createBiquadFilter();
  b.type = kind;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  const g = ctx.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0004, t + d);
  s.connect(b).connect(g).connect(out ?? sfx);
  s.start(t, Math.random() * 0.5, d + 0.05);
}

const semi = (n: number): number => 2 ** (n / 12);
// Ten digits, two octaves of a five-note scale: any number you type is a tune.
const FIVE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const step = (i: number): number => MAJOR[i % 7]! + 12 * Math.floor(i / 7);

export const sound = {
  key(d: number) { noise({ d: 0.012, v: 0.22, f: 2600 }); tone({ f: 392 * semi(FIVE[d]!), d: 0.11, v: 0.2 }); },
  op() { noise({ d: 0.012, v: 0.2, f: 1800 }); tone({ f: 660, to: 440, d: 0.06, v: 0.24, type: 'sine' }); tone({ f: 330, to: 220, d: 0.08, v: 0.16 }); },
  no() { tone({ f: 150, d: 0.09, v: 0.16, type: 'square', lp: 700 }); },
  tap() { noise({ d: 0.01, v: 0.14, f: 3000 }); tone({ f: 520, d: 0.04, v: 0.1, type: 'sine' }); },
  equals() { noise({ d: 0.05, v: 0.4, kind: 'lowpass', f: 1400 }); tone({ f: 170, to: 70, d: 0.13, v: 0.5, type: 'sine' }); noise({ d: 0.02, v: 0.2, f: 3200, at: 0.05 }); },
  /** The multiplier climbing: one step up the scale each time. */
  beat(i: number, times: boolean) {
    const f = 330 * semi(step(Math.min(i, 20)));
    tone({ f, d: 0.13, v: 0.2 });
    tone({ f: f * 2, d: 0.07, v: 0.08, type: 'sine' });
    if (times) { tone({ f: f * 1.5, d: 0.2, v: 0.16, type: 'square', lp: 2400 }); noise({ d: 0.04, v: 0.1, f: 5000 }); }
  },
  hit(p: number) {
    noise({ d: 0.1 + p * 0.25, v: 0.35 + p * 0.3, kind: 'lowpass', f: 1800 + p * 2500, to: 200 });
    tone({ f: 150 + p * 40, to: 38, d: 0.18 + p * 0.25, v: 0.55, type: 'sine' });
    tone({ f: 460 + p * 120, to: 120, d: 0.07 + p * 0.05, v: 0.2 + p * 0.12, type: 'square', lp: 1900 }); // a phone can't play the thump, so give it a crack
    if (p > 0.5) noise({ d: 0.3, v: 0.16, kind: 'bandpass', f: 900, to: 160, q: 1.4, at: 0.05 });
  },
  dud() { tone({ f: 260, to: 200, d: 0.08, v: 0.2, type: 'sine' }); tone({ f: 180, to: 140, d: 0.1, v: 0.18, type: 'sine', at: 0.07 }); },
  clatter() { for (let i = 0; i < 4; i++) tone({ f: 900 + Math.random() * 900, d: 0.05, v: 0.15, type: 'square', lp: 3000, at: i * 0.055 + Math.random() * 0.02 }); },
  error() { for (const at of [0, 0.17]) { tone({ f: 196, to: 185, d: 0.13, v: 0.26, type: 'sawtooth', lp: 1500, at }); tone({ f: 139, d: 0.13, v: 0.2, type: 'square', lp: 900, at }); } },
  bite() { for (const at of [0, 0.08]) noise({ d: 0.05, v: 0.5, kind: 'bandpass', f: 1300 - at * 6000, q: 1.6, at }); tone({ f: 105, to: 50, d: 0.2, v: 0.5, type: 'sine' }); },
  heal() { [0, 4, 7].forEach((n, i) => tone({ f: 523 * semi(n), d: 0.13, v: 0.2, type: 'sine', at: i * 0.05 })); },
  coin() { tone({ f: 988, d: 0.06, v: 0.17, type: 'square', lp: 5000 }); tone({ f: 1319, d: 0.22, v: 0.18, type: 'square', lp: 5000, at: 0.06 }); },
  spend() { tone({ f: 1319, d: 0.05, v: 0.15, type: 'square', lp: 4000 }); tone({ f: 784, d: 0.14, v: 0.15, type: 'square', lp: 4000, at: 0.05 }); },
  light(i: number) { tone({ f: 880 * semi(FIVE[i % 10]!), d: 0.05, v: 0.075, type: 'sine' }); },
  dark() { tone({ f: 300, to: 170, d: 0.1, v: 0.18 }); },
  print(n = 3) { for (let i = 0; i < n; i++) noise({ d: 0.022, v: 0.5, kind: 'bandpass', f: 3400 + (i % 2) * 700, q: 3, at: i * 0.036 }); },
  tear() { noise({ d: 0.2, v: 0.6, kind: 'bandpass', f: 1400, to: 5200, q: 0.9 }); },
  whoosh() { noise({ d: 0.3, v: 0.8, kind: 'bandpass', f: 300, to: 1700, q: 1.4 }); },
  word() { [0, 7, 12, 16].forEach((n, i) => tone({ f: 392 * semi(n), d: 0.34, v: 0.19, at: i * 0.045 })); },
  stamp() { noise({ d: 0.07, v: 0.5, kind: 'lowpass', f: 700 }); tone({ f: 120, to: 60, d: 0.14, v: 0.5, type: 'sine' }); },
  glass() { for (let i = 0; i < 7; i++) tone({ f: 1800 + Math.random() * 2600, d: 0.09, v: 0.08, type: 'sine', at: Math.random() * 0.16 }); noise({ d: 0.12, v: 0.2, f: 5200 }); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone({ f: 392 * semi(n), d: 0.16, v: 0.27, at: i * 0.075 })); },
  perfect() { [0, 4, 7, 11, 12, 16, 19, 24].forEach((n, i) => { tone({ f: 523 * semi(n), d: 0.4, v: 0.19, type: 'sine', at: i * 0.05 }); tone({ f: 1046 * semi(n), d: 0.2, v: 0.06, at: i * 0.05 + 0.02 }); }); },
  lose() { [0, -1, -3, -6, -10, -15].forEach((n, i) => tone({ f: 330 * semi(n), to: 310 * semi(n - 0.5), d: 0.3, v: 0.32, type: 'sawtooth', lp: 1100, at: i * 0.17 })); },
  /** Something that should not have been divided. */
  vanish() { noise({ d: 1.9, v: 0.5, kind: 'bandpass', f: 180, to: 6500, q: 1.1 }); for (let i = 0; i < 12; i++) tone({ f: 131 * semi(FIVE[i % 10]! + 12 * Math.floor(i / 5)), d: 1.6 - i * 0.09, v: 0.1, type: 'sine', at: i * 0.13, a: 0.05 }); },
  open() { noise({ d: 0.09, v: 0.4, kind: 'bandpass', f: 900, to: 2400 }); },
  arrive() { tone({ f: 90, to: 190, d: 0.16, v: 0.3, type: 'sine' }); noise({ d: 0.05, v: 0.24, kind: 'lowpass', f: 600, at: 0.15 }); },
};

// ───────────────────────── music
// Each chapter's tune is a number, one digit a beat, played on something like a marimba in a schools programme.

interface Tune { bpm: number; root: number; scale: number[]; digits: string; bass: number[]; swing: number }
const TUNES: Tune[] = [
  { bpm: 112, root: 48, scale: [0, 2, 4, 7, 9], digits: '1234543212345678765432345676543210', bass: [0, 7, 5, 7], swing: 0.12 }, // counting
  { bpm: 104, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], digits: '3141592653589793238462643383279502', bass: [0, 5, 7, 3], swing: 0 }, // pi
  { bpm: 100, root: 53, scale: [0, 2, 4, 6, 7, 9, 11], digits: '1123581321345589144233377610987159', bass: [0, 2, 7, 4], swing: 0.16 }, // rabbits
  { bpm: 118, root: 43, scale: [0, 2, 4, 5, 7, 9, 10], digits: '4543465443524645345654344', bass: [0, 10, 5, 7], swing: 0.2 }, // two dice, averaged
  { bpm: 96, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], digits: '2718281828459045235360287471352662', bass: [0, 8, 3, 10], swing: 0 }, // e
  { bpm: 76, root: 48, scale: [0, 1, 4, 6, 7, 10], digits: '1000100010101000100000010', bass: [0, 0, 1, 0], swing: 0 }, // nearly nothing
];
let tune = 0;
let heat = 0; // 0 between fights, 1 in a fight, 2 in a test
let beat = 0;
let due = 0;
let timer: ReturnType<typeof setInterval> | undefined;

const hz = (midi: number): number => 440 * semi(midi - 69);
function pluck(f: number, at: number, v: number): void {
  tone({ f, d: 0.34, v, type: 'sine', at, out: mus });
  tone({ f: f * 4, d: 0.07, v: v * 0.3, type: 'sine', at, out: mus });
}
function sixteenth(at: number): void {
  const t = TUNES[tune]!;
  const bar = Math.floor(beat / 8);
  const i = beat % 8;
  const note = (deg: number, oct = 0): number => hz(t.root + 12 * (oct + Math.floor(deg / t.scale.length)) + t.scale[((deg % t.scale.length) + t.scale.length) % t.scale.length]!);
  const chord = t.bass[bar % t.bass.length]!;
  const d = Number(t.digits[beat % t.digits.length]);
  if (d && (heat > 0 || i % 2 === 0) && !(bar % 8 === 7 && i > 4)) pluck(note(d, 2), at, i % 4 === 0 ? 0.2 : 0.13);
  if (heat > 0) {
    if (i === 0 || i === 3 || (heat > 1 && i % 2 === 0)) tone({ f: hz(t.root - 12 + chord), d: 0.22, v: 0.42, type: 'triangle', lp: 700, at, out: mus });
    if (i % 4 === 2) noise({ d: 0.03, v: 0.12, f: 6500, at, out: mus });
    if (i === 4) tone({ f: 740, to: 620, d: 0.03, v: 0.12, type: 'sine', at, out: mus });
    if (heat > 1 && i % 2) noise({ d: 0.015, v: 0.07, f: 8000, at, out: mus });
  } else if (i === 0) tone({ f: hz(t.root - 12 + chord), d: 0.5, v: 0.22, type: 'triangle', lp: 500, at, out: mus });
  if (beat % 16 === 0) for (const n of [0, 2, 4]) tone({ f: hz(t.root + 12 + chord) * semi(t.scale[n % t.scale.length]!), d: 1.9, a: 0.25, v: 0.035, type: 'sawtooth', lp: 900, at, out: mus });
  beat++;
}
/** Call as often as you like: it only does something when the chapter or the mood changes. */
export function music(chapter: number, mood: number): void {
  tune = (chapter - 1) % TUNES.length;
  heat = mood;
  if (timer !== undefined) return;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running' || settings.value.music === 0 || document.hidden) { due = 0; return; }
    const now = ctx.currentTime;
    if (due < now) due = now + 0.05;
    while (due < now + 0.14) {
      const t = TUNES[tune]!;
      const len = 60 / (t.bpm * (heat > 1 ? 1.12 : 1)) / 2;
      sixteenth(due - now + (beat % 2 ? t.swing * len : 0));
      due += len;
    }
  }, 40);
}
export function hush(): void { clearInterval(timer); timer = undefined; }
