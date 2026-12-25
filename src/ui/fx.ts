// Things that fly, shake and fall. All of it is decoration: nothing here changes the game.

import { calm } from './state.ts';

/** Anything worth pointing at carries a data-r name: key-3, sticker-0, lcd, foe… */
export const find = (name: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-r="${name}"]`);

export interface Spot { x: number; y: number; w: number; h: number }
export function spot(name: string): Spot {
  const r = find(name)?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : { x: innerWidth / 2, y: innerHeight / 3, w: 100, h: 100 };
}

type Move = 'pop' | 'big' | 'shake' | 'press' | 'jolt' | 'wiggle' | 'drop';
// Scale, rotate and translate are their own properties here, so these add to whatever transform an element already has.
const MOVES: Record<Move, { frames: Keyframe[]; ms: number; ease?: string }> = {
  pop: { frames: [{ scale: 1 }, { scale: 1.22, rotate: '-4deg', offset: 0.35 }, { scale: 0.97, rotate: '2deg', offset: 0.7 }, { scale: 1 }], ms: 280 },
  big: { frames: [{ scale: 1 }, { scale: 1.45, rotate: '-7deg', offset: 0.3 }, { scale: 0.94, rotate: '4deg', offset: 0.65 }, { scale: 1 }], ms: 380 },
  shake: { frames: [0, -7, 6, -5, 4, -2, 0].map((x) => ({ translate: `${x}px 0` })), ms: 320 },
  press: { frames: [{ translate: '0 0' }, { translate: '0 4px', offset: 0.3 }, { translate: '0 0' }], ms: 160 },
  jolt: { frames: [{ translate: '0 0' }, { translate: '0 9px', offset: 0.2 }, { translate: '0 -3px', offset: 0.55 }, { translate: '0 0' }], ms: 300 },
  wiggle: { frames: [{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '8deg' }, { rotate: '-5deg' }, { rotate: '0deg' }], ms: 360 },
  drop: { frames: [{ translate: '0 -18px', opacity: 0 }, { translate: '0 3px', opacity: 1, offset: 0.7 }, { translate: '0 0' }], ms: 260 },
};
export function move(name: string, kind: Move, power = 1): void {
  const m = MOVES[kind];
  if (calm.value && kind !== 'pop') return;
  find(name)?.animate(m.frames, { duration: m.ms * power, easing: m.ease ?? 'ease-out' });
}

/** The whole room jumps. */
export function quake(power: number): void {
  if (calm.value || power <= 0) return;
  const p = Math.min(1, power) * 13;
  const f = Array.from({ length: 9 }, (_, i) => {
    const k = p * (1 - i / 9);
    return { translate: `${(Math.random() - 0.5) * 2 * k}px ${(Math.random() - 0.5) * 2 * k}px` };
  });
  find('app')?.animate([...f, { translate: '0 0' }], { duration: 160 + power * 260 });
}

// ───────────────────────── labels that float off

let layer: HTMLElement | null = null;
export const setLayer = (el: HTMLElement | null): void => { layer = el; };

/** The nearest place to x where something this wide is all on the screen. */
const inside = (x: number, width: number): number => Math.max(width / 2 + 6, Math.min(innerWidth - width / 2 - 6, x));
/** How much to shrink something this wide so that it can be. Billions are wide. */
const squeeze = (width: number): number => Math.min(1, (innerWidth - 24) / width);

export function float(text: string, at: string | Spot, cls = '', dy = -46, ms = 900): void {
  if (!layer) return;
  const s = typeof at === 'string' ? spot(at) : at;
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.textContent = text;
  layer.append(el);
  const wide = el.offsetWidth * 1.12;
  const k = squeeze(wide);
  el.style.left = `${inside(s.x, wide * k)}px`;
  el.style.top = `${s.y}px`;
  el.animate(
    [{ translate: '-50% -30%', scale: 0.4 * k, opacity: 0 }, { translate: `-50% calc(-50% + ${dy * 0.55}px)`, scale: 1.12 * k, opacity: 1, offset: 0.18 },
      { translate: `-50% calc(-50% + ${dy * 0.8}px)`, scale: k, opacity: 1, offset: 0.7 }, { translate: `-50% calc(-50% + ${dy}px)`, scale: 0.9 * k, opacity: 0 }],
    { duration: ms, easing: 'ease-out' },
  ).finished.then(() => el.remove(), () => el.remove());
}

/** The damage itself, thrown from the display at the number. */
export function shot(text: string, from: string, to: string, ms: number, cls = ''): void {
  if (!layer) return;
  const a = spot(from);
  const b = spot(to);
  const el = document.createElement('div');
  el.className = `shot ${cls}`;
  el.textContent = text;
  layer.append(el);
  const mid = { x: a.x + (b.x - a.x) * 0.5 + 40 * Math.sign(a.x - b.x || 1), y: Math.min(a.y, b.y) + Math.abs(b.y - a.y) * 0.45 };
  const wide = el.offsetWidth * 1.15;
  const k = squeeze(wide);
  const at = (x: number, y: number) => `calc(${inside(x, wide * k)}px - 50%) calc(${y}px - 50%)`;
  el.animate(
    [{ translate: at(a.x, a.y), scale: 0.5 * k, rotate: '-8deg', opacity: 0.6 }, { translate: at(a.x, a.y - 14), scale: 1.15 * k, rotate: '-4deg', opacity: 1, offset: 0.35 },
      { translate: at(mid.x, mid.y), scale: k, rotate: '5deg', offset: 0.7 }, { translate: at(b.x, b.y), scale: 0.72 * k, rotate: '14deg', opacity: 1 }],
    { duration: ms, easing: 'cubic-bezier(.5,0,.9,.6)' },
  ).finished.then(() => el.remove(), () => el.remove());
}

// ───────────────────────── bits: ink, confetti and digits that have been knocked off

interface Bit { x: number; y: number; vx: number; vy: number; g: number; a: number; va: number; age: number; life: number; size: number; color: string; edge: string; text: string; font: string; floor: number }
let canvas: HTMLCanvasElement | null = null;
let pen: CanvasRenderingContext2D | null = null;
let bits: Bit[] = [];
let running = 0;
let last = 0;
export function setCanvas(c: HTMLCanvasElement | null): void { canvas = c; pen = c?.getContext('2d') ?? null; }

function tick(now: number): void {
  if (!canvas || !pen) { running = 0; return; }
  const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
  last = now;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = innerWidth;
  const h = innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
  bits = bits.filter((b) => b.age < b.life && b.y < h + 80);
  for (const b of bits) {
    b.age += dt;
    b.vy += b.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.va * dt;
    if (b.floor && b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -0.45; b.vx *= 0.7; b.va *= 0.5; }
    const fade = Math.min(1, (b.life - b.age) / 0.25);
    pen.save();
    pen.globalAlpha = Math.max(0, fade);
    pen.translate(b.x, b.y);
    pen.rotate(b.a);
    pen.fillStyle = b.color;
    if (b.text) {
      pen.font = `${b.size}px "${b.font}"`;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      if (b.edge) { pen.lineWidth = b.size * 0.16; pen.lineJoin = 'round'; pen.strokeStyle = b.edge; pen.strokeText(b.text, 0, 0); }
      pen.fillText(b.text, 0, 0);
    } else if (b.edge === 'paper') pen.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
    else { pen.beginPath(); pen.arc(0, 0, b.size / 2, 0, 7); pen.fill(); }
    pen.restore();
  }
  if (bits.length) running = requestAnimationFrame(tick);
  else { running = 0; pen.clearRect(0, 0, w, h); }
}
function add(b: Partial<Bit> & { x: number; y: number }): void {
  if (bits.length > 260) return;
  bits.push({ vx: 0, vy: 0, g: 1500, a: 0, va: 0, age: 0, life: 1, size: 10, color: '#1d1b1a', edge: '', text: '', font: 'Jost', floor: 0, ...b });
  if (!running) { last = performance.now(); running = requestAnimationFrame(tick); }
}
const any = (a: number, b: number): number => a + Math.random() * (b - a);

export function splat(at: Spot, colors: string[], n: number, power = 1): void {
  if (calm.value) n = Math.min(n, 5);
  for (let i = 0; i < n; i++) {
    const a = any(0, Math.PI * 2);
    const v = any(80, 460) * power;
    add({ x: at.x + any(-0.3, 0.3) * at.w, y: at.y + any(-0.3, 0.3) * at.h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180 * power, size: any(4, 15), life: any(0.35, 0.8), color: colors[i % colors.length]! });
  }
}
export function confetti(at: Spot, colors: string[], n: number): void {
  if (calm.value) return;
  for (let i = 0; i < n; i++) {
    add({ x: at.x + any(-0.4, 0.4) * at.w, y: at.y, vx: any(-330, 330), vy: any(-760, -240), g: 1100, va: any(-14, 14), a: any(0, 6), size: any(8, 17), life: any(0.9, 1.7), color: colors[i % colors.length]!, edge: 'paper' });
  }
}
/** A digit comes off and bounces away. */
export function dropDigit(at: Spot, text: string, font: string, color: string, edge: string, size: number, floor: number): void {
  add({ x: at.x, y: at.y, vx: any(-260, 260), vy: any(-520, -260), va: any(-9, 9), size, text, font, color, edge, floor, life: 1.5 });
}
export const shards = (at: Spot, color: string, n = 14): void => {
  for (let i = 0; i < n; i++) add({ x: at.x, y: at.y, vx: any(-300, 300), vy: any(-420, 60), va: any(-15, 15), size: any(6, 14), color, edge: 'paper', life: any(0.4, 0.9) });
};
