// A number, alive. Its body is its health: the digits themselves, with eyes on top and legs underneath.
// Everything is drawn in units where a digit is 100 tall, then scaled to whatever space there is.

import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { FACE } from './fonts/faces.ts';
import { ASIDE, HATS } from './hats.tsx';
import { LOOKS, ONE, type Look } from './looks.ts';
import type { Mood } from './play.ts';
import { full, stack } from './words.ts';

let ids = 0;
const useClip = (): string => useMemo(() => `c${++ids}`, []);
const clamp = (lo: number, v: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ───────────────────────── the digits

/** One line of digits. `y` is where its top is: 0 for the bottom row, less for the ones standing on it. */
interface Row { text: string; xs: number[]; rot: number[] | null; width: number; size: number; y: number }
interface Body { rows: Row[]; width: number }
const STOREY = 116;

function layRow(look: Look, text: string, y: number): Row {
  const face = FACE[look.font];
  const u = 100 / face.h;
  // An x is only as tall as an x, so it has to be bigger to look a digit in the eye.
  if (text === 'x') return { text, xs: [0], rot: null, width: 112, size: 195, y };
  const cell = face.w * u * (look.thin ? 1.04 : 0.98) + 3;
  const comma = face.comma * u * 0.92 + 1;
  const widths = [...text].map((c) => (c === ',' ? comma : cell));
  const mid = Math.ceil(text.length / 2);
  const gap = look.split && text.length > 1 ? 34 : 0;
  const width = widths.reduce((a, b) => a + b, 0) + gap;
  let x = -width / 2;
  const xs = widths.map((w, i) => { if (i === mid) x += gap; const at = x + w / 2; x += w; return Math.round(at * 10) / 10; });
  const j = look.jumble;
  return { text, xs, rot: j ? widths.map((_, i) => Math.round(Math.sin((i - y) * 12.9898 + 4) * j)) : null, width, size: u, y };
}

function layout(look: Look, text: string, rows = 1): Body {
  const lines = stack(text, rows);
  const laid = lines.map((t, i) => layRow(look, t, (i + 1 - lines.length) * STOREY));
  return { rows: laid, width: Math.max(...laid.map((r) => r.width)) };
}

/** The bottom row goes in first, so that the others stand in front of it. */
function Glyphs({ rows, look, mark }: { rows: Row[]; look: Look; mark?: boolean }) {
  return (
    <>
      {rows.map((r, i) => {
        const at = { x: r.xs.join(' '), rotate: r.rot?.join(' '), 'font-family': look.font, 'font-size': r.size, 'text-anchor': 'middle' as const };
        return (
          <g key={r.y} data-r={mark && !i ? 'foe-digit' : undefined}>
            {look.thin
              ? <text {...at} y={r.y + 105} fill="#000" opacity=".2">{r.text}</text>
              : <text {...at} y={r.y + 107} fill={look.ink} stroke={look.ink} stroke-width="12" stroke-linejoin="round">{r.text}</text>}
            <text {...at} y={r.y + 100} fill={look.fill} stroke={look.thin ? 'none' : look.ink} stroke-width="11" stroke-linejoin="round" paint-order="stroke">{r.text}</text>
          </g>
        );
      }).reverse()}
    </>
  );
}

// ───────────────────────── eyes

const WHITE = '#fffdf8';
const DARK = '#1d1b1a';
/** Something to draw a feature with when it has to show up on top of the body. */
const edge = (look: Look): string => (look.ink.toLowerCase() === '#fff6e4' || look.ink.startsWith('#ff') || look.ink === '#efe6ff' ? DARK : look.ink);

function Eye({ x, r, lid = 0, pupil = 0.46, cross = 0, fill, line, mad = false }: { x: number; r: number; lid?: number; pupil?: number; cross?: number; fill: string; line: string; mad?: boolean }) {
  const clip = useClip();
  return (
    <g transform={`translate(${x} 0)`}>
      <clipPath id={clip}><circle r={r} /></clipPath>
      <circle r={r} fill={WHITE} stroke={line} stroke-width="4.5" />
      <g class="pupil" style={{ '--r': `${r * 0.42}px` }}>
        <circle cx={cross} cy={r * 0.08} r={r * pupil} fill={DARK} />
        {!mad && <circle cx={cross + r * 0.16} cy={r * -0.12} r={r * pupil * 0.32} fill="#fff" />}
      </g>
      <g clip-path={`url(#${clip})`}>
        <rect class="lid" x={-r - 2} y={-r - 2} width={r * 2 + 4} height={r * 2 + 4} fill={fill} stroke={line} stroke-width="4" style={{ '--lid': lid }} />
      </g>
      <circle r={r} fill="none" stroke={line} stroke-width="4.5" />
    </g>
  );
}

function Face({ look, mood, worried, width, k }: { look: Look; mood: Mood; worried: boolean; width: number; k: number }): JSX.Element {
  const line = edge(look);
  const stroke = { fill: 'none', stroke: line, 'stroke-width': 6, 'stroke-linecap': 'round' as const, 'stroke-linejoin': 'round' as const };
  const lidFill = look.thin || look.ghost ? '#d9d2c2' : look.fill;
  const single = look.eyes === 'one';
  const r = single ? 25 : look.eyes === 'big' ? 21 : 17;
  const off = single ? 0 : r + 2;
  const spots = single ? [0] : [-off, off];

  if (mood === 'dead') {
    return <g>{spots.map((x) => <g key={x} transform={`translate(${x} 0)`}><circle r={r} fill={WHITE} stroke={line} stroke-width="4.5" /><path d={`M${-r * 0.42} ${-r * 0.42}L${r * 0.42} ${r * 0.42}M${r * 0.42} ${-r * 0.42}L${-r * 0.42} ${r * 0.42}`} {...stroke} stroke={DARK} /></g>)}</g>;
  }
  if (mood === 'hurt') {
    return <g>{spots.map((x) => <g key={x} transform={`translate(${x} 0) scale(${x > 0 || single ? -1 : 1} 1)`}><circle r={r} fill={lidFill} stroke={line} stroke-width="4.5" /><path d={`M${-r * 0.4} ${-r * 0.44}L${r * 0.42} 0L${-r * 0.4} ${r * 0.44}`} {...stroke} /></g>)}</g>;
  }

  const lid = mood === 'sleep' ? 1 : mood === 'smug' ? 0.5 : look.eyes === 'sleepy' ? 0.42 : look.eyes === 'shifty' ? 0.36 : 0;
  const pupil = worried ? 0.24 : mood === 'bite' ? 0.34 : look.eyes === 'big' ? 0.56 : 0.46;
  const eyes = (scale = 1) => (
    <g transform={scale === 1 ? undefined : `scale(${scale})`}>
      {spots.map((x, i) => (
        <Eye key={x} x={x} r={look.eyes === 'mad' && i ? r * 0.72 : r} lid={lid} line={line} fill={lidFill} mad={look.eyes === 'mad'}
          pupil={look.eyes === 'mad' ? 0.22 : pupil} cross={look.eyes === 'cross' ? -Math.sign(x) * r * 0.36 : 0} />
      ))}
    </g>
  );
  const sad = worried || mood === 'sleep';
  const brow = sad ? null : look.brow;
  return (
    <g>
      {look.eyes === 'mask' && <path d={`M${-off * 2 - 6} -10q${off * 2 + 6}-16 ${off * 4 + 12} 0l8 5-10 8q${-off * 2 - 4} 18 ${-off * 4 - 8} 0l-10-8z`} fill={DARK} stroke={look.ink === '#fff1f6' ? look.ink : DARK} stroke-width="3" />}
      {look.eyes === 'twins' ? <><g transform={`translate(${-width / k / 4.2} 0)`}>{eyes(0.86)}</g><g transform={`translate(${width / k / 4.2} 0)`}>{eyes(0.86)}</g></>
        : look.eyes === 'shades'
          ? <g><path d="M-41-10h82l-3 13q-5 14-18 14-14 0-18-19h-4q-4 19-18 19-13 0-18-14z" fill="#0c0b0e" stroke="#fff6e4" stroke-width="3.5" stroke-linejoin="round" /><path d="M-31-4l9 9M12-4l9 9" stroke="#fff" stroke-width="3" opacity=".6" /></g>
          : eyes()}
      {look.eyes === 'glasses' && <g {...stroke} stroke-width="5">{spots.map((x) => <circle key={x} cx={x} r={r + 5} />)}<path d={`M${-off - r - 5}-2l-13-6M${off + r + 5}-2l13-6`} /></g>}
      {look.eyes === 'monocle' && <g {...stroke} stroke="#ffd23f" stroke-width="5"><circle cx={off} r={r + 5} /><path d={`M${off + r + 2} 8q10 22 2 40`} stroke-width="3" /></g>}
      {(look.eyes === 'lashes' || look.lash) && <g {...stroke} stroke-width="4">{spots.map((x) => <path key={x} d={`M${x - 9}-19l-5-9M${x}-21v-10M${x + 9}-19l5-9`} />)}</g>}
      {brow === 'angry' && <path d={`M${-off - 15}-${r + 9}L${-6}-${r - 5}M${off + 15}-${r + 9}L6-${r - 5}`} {...stroke} stroke={look.thin ? DARK : line} stroke-width="8" />}
      {brow === 'flat' && <path d={`M${-off - 14}-${r + 1}H-5M5-${r + 1}H${off + 14}`} {...stroke} stroke-width="8" />}
      {brow === 'posh' && <path d={`M${-off - 13}-${r + 2}q13-7 25 2M${off - 11}-${r + 8}q12-10 25 0`} {...stroke} stroke-width="6" />}
      {sad && <path d={`M${-off - 15}-${r - 3}L-7-${r + 9}M${off + 15}-${r - 3}L7-${r + 9}`} {...stroke} stroke-width="6" />}
      {look.beak && <path d="M-11 5q11-9 22 0l-9 19q-2 5-4 0z" fill={look.beak} stroke={line} stroke-width="4" stroke-linejoin="round" />}
      {look.tash && <path d="M0 21q-9-8-20-3-10 5-22 0 8 17 25 14 11-2 17-7 6 5 17 7 17 3 25-14-12 5-22 0-11-5-20 3z" fill="#fff6e4" stroke={line} stroke-width="4" stroke-linejoin="round" />}
      {look.bow && !look.hat && <g transform={`translate(${off + r + 7} -13) rotate(24)`} fill={look.bow} stroke={line} stroke-width="4" stroke-linejoin="round"><path d="M0 0l-15-11v22zM0 0l15-11v22z" /><circle r="5" /></g>}
      {worried && <path class="sweat" d={`M${off + r + 8}-14q9 13 0 17-9-4 0-17z`} fill="#9ddcff" stroke={DARK} stroke-width="3" />}
    </g>
  );
}

// ───────────────────────── arms and legs

const glove = (x: number, y: number, line: string) => <circle cx={x} cy={y} r="9" fill="#fffdf8" stroke={line} stroke-width="4" />;

function Arms({ look, half, k }: { look: Look; half: number; k: number }) {
  if (!look.arms) return null;
  const line = look.thin ? DARK : look.ink;
  const hose = { fill: 'none', stroke: line, 'stroke-width': 7, 'stroke-linecap': 'round' as const };
  const side = (s: 1 | -1, how: string) => {
    const at = `translate(${s * (half + 1)} 46) scale(${s * k} ${k})`;
    switch (how) {
      case 'up': return <g transform={at}><path d="M0 0q22 2 24-32" {...hose} />{glove(24, -37, line)}</g>;
      case 'wave': return <g transform={at}><g class="wave"><path d="M0 0q24 2 25-30" {...hose} />{glove(25, -35, line)}</g></g>;
      case 'down': return <g transform={at}><path d="M0 0q17 6 16 34" {...hose} />{glove(16, 38, line)}</g>;
      case 'shield': return <g transform={at}><path d="M0 0q14 2 20 10" {...hose} /><circle cx="26" cy="13" r="25" fill="#e8432e" stroke={line} stroke-width="4" /><circle cx="26" cy="13" r="15" fill="#ffd23f" stroke={line} stroke-width="3" /><path d="M20 18h5v-12h5v12h4" fill="none" stroke={line} stroke-width="4" /></g>;
      case 'scales': return <g transform={at}><path d="M0 0h26" {...hose} /><path d="M26 0L12 28h28z" fill="none" stroke={line} stroke-width="3" stroke-linejoin="round" /><path d="M9 28h34q-4 13-17 13T9 28z" fill="#ffd23f" stroke={line} stroke-width="4" stroke-linejoin="round" /></g>;
      case 'bag': return <g transform={at}><path d="M0 0q17 6 17 26" {...hose} />{glove(17, 28, line)}<path d="M5 34h27l3 30H2z" fill="#d9a066" stroke={line} stroke-width="4" stroke-linejoin="round" /><path d="M12 34q6-13 13 0" fill="none" stroke={line} stroke-width="3" /></g>;
      default: return <g transform={at}><path d="M0-2q30 6 10 32H3" {...hose} />{glove(4, 30, line)}</g>;
    }
  };
  const [l, r] = look.arms === 'wave' ? ['hips', 'wave'] : look.arms === 'shield' ? ['shield', 'wave'] : look.arms === 'bag' ? ['hips', 'bag'] : [look.arms, look.arms];
  return <>{side(-1, l!)}{side(1, r!)}</>;
}

/** How far the body is off the ground. */
const legLength = (look: Look, k: number): number => (!look.legs ? 6 : look.legs === 'wheels' ? 17 * k : look.legs === 'table' ? 32 * k : 27 * k);

function Legs({ look, half, k }: { look: Look; half: number; k: number }) {
  const line = look.thin ? DARK : look.ink;
  const h = legLength(look, k) / k;
  const at = (x: number, inner: JSX.Element) => <g key={x} transform={`translate(${x} 100) scale(${(x < 0 ? -1 : 1) * k} ${k})`}>{inner}</g>;
  const spread = (n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -half * 0.8 + (half * 1.6 * i) / (n - 1)));
  const hose = { fill: 'none', stroke: line, 'stroke-width': 7, 'stroke-linecap': 'round' as const };
  switch (look.legs) {
    case undefined: return null;
    case 'table': return <>{spread(clamp(3, Math.round(half / k / 34), 4)).map((x) => at(x, <path d={`M-6-4h12l-2 ${h + 3}h-8z`} fill={look.fill} stroke={line} stroke-width="4" stroke-linejoin="round" />))}</>;
    case 'wheels': return <>{spread(clamp(2, Math.round(half / k / 34), 4)).map((x) => at(x, <g class="spin"><circle cy="3" r="15" fill="#26222b" stroke={line} stroke-width="4" /><circle cy="3" r="6.5" fill="#fff6e4" /><path d="M0-3v12M-6 3H6" stroke="#26222b" stroke-width="2.5" /></g>))}</>;
    case 'many': return <>{spread(clamp(3, Math.round(half / k / 26), 6)).map((x) => at(x, <><path d={`M0 0v${h - 6}`} {...hose} /><path d={`M-7 ${h + 1}q0-10 9-10 11 0 13 10z`} fill={look.shoe} stroke={line} stroke-width="4" stroke-linejoin="round" /></>))}</>;
    default: {
      const x = Math.min(half * 0.62, 58 * k);
      const boot = look.legs === 'boots';
      return <>{[-x, x].map((p) => at(p, <><path d={`M0 0v${h - 8}`} {...hose} />
        {boot ? <path d={`M-8 ${h - 15}h15v7q15 0 17 11H-8z`} fill="#26222b" stroke={line === DARK ? '#000' : line} stroke-width="4" stroke-linejoin="round" />
          : <path d={`M-9 ${h + 2}q-2-13 9-13 5 0 7 4 16-1 18 9z`} fill={look.shoe} stroke={line} stroke-width="4" stroke-linejoin="round" />}</>))}</>;
    }
  }
}

// ───────────────────────── all together

const TALL: Partial<Record<string, number>> = { witch: 66, topper: 50, fries: 48, antenna: 50, roof: 40, cowboy: 40, pirate: 42, propeller: 44, bell: 44, helm: 44, general: 48, hair: 36, warden: 38, spikes: 44, mohawk: 34, crest: 44, fedora: 42, steam: 30, level: 18, cloth: 0 };

interface Shape { k: number; b: Body; tall: number; legs: number; side: number }
function measure(look: Look, text: string, rows: number): Shape {
  const b = layout(look, text, rows);
  const k = clamp(0.92, 0.6 + b.width * 0.00125, 2.2);
  const hat = look.hat ? TALL[look.hat] ?? 34 : 4;
  const legs = legLength(look, k);
  return { k, b, tall: k * (22 + hat) + 104 + (b.rows.length - 1) * STOREY + legs, legs, side: look.arms === 'scales' || look.arms === 'shield' ? 54 * k : look.arms ? 38 * k : 10 };
}
const scaleFor = (s: Shape, w: number, h: number): number => Math.min((w - 10) / (s.b.width + 2 * s.side), Math.max(s.b.rows.length > 1 ? 0 : 0.36, (h - 8) / s.tall));
/** A long number stands on its own shoulders, as soon as that makes it properly bigger. */
function shapeFor(look: Look, text: string, w: number, h: number): Shape {
  let best = measure(look, text, 1);
  const groups = text.split(',').length;
  for (let rows = 2; rows <= Math.min(groups > 4 ? 4 : 3, groups); rows++) {
    const s = measure(look, text, rows);
    if (scaleFor(s, w, h) > scaleFor(best, w, h) * 1.25) best = s;
  }
  return best;
}

export interface CreatureProps { id: string; n: number; max: number; w: number; h: number; mood?: Mood; worried?: boolean; rubbed?: boolean; still?: boolean; hidden?: boolean; mid?: boolean }

export function Creature({ id, n, max, w, h, mood = 'idle', worried = false, rubbed = false, still = false, hidden = false, mid = false }: CreatureProps) {
  const look = LOOKS[id]!;
  const top = useClip();
  const low = useClip();
  if (look.ring) return <Ring look={look} n={n} w={w} h={h} mood={mood} worried={worried} still={still} />;
  const x = id === 'x' && !rubbed && mood !== 'dead';
  const text = x ? 'x' : full(n);
  const s = shapeFor(look, text, w, h);
  // It may get bigger as its digits go, but only so much.
  const most = scaleFor(shapeFor(look, x ? 'x' : full(Math.max(max, n)), w, h), w, h) * 1.55;
  const scale = Math.min(scaleFor(s, w, h), most, 1.5) * (look.size ?? 1);
  const { k, b } = s;
  const { rows } = b;
  const foot = mid ? h / 2 + (s.tall * scale) / 2 : h - 4;
  // Legs go on the bottom row, arms on the middle one, and the head on top.
  const half = rows.at(-1)!.width / 2;
  const waist = rows[rows.length >> 1]!;
  const head = rows[0]!;
  const crown = Math.max(head.width, Math.min(b.width, 170));
  const hat = look.hat && HATS[look.hat](look.felt ?? look.fill, edge(look), crown);
  const aside = look.hat ? ASIDE[look.hat] : undefined;
  const wide = look.hat === 'cloth' || look.hat === 'roof' || look.hat === 'bows';
  // It opens in the middle: between two rows, or straight through the only one.
  const bite = mood === 'bite';
  const cut = Math.ceil(rows.length / 2);
  const through = rows.length === 1;
  const jaw = through ? 50 : rows[cut]!.y + 50 - STOREY / 2;
  const upper = through ? rows : rows.slice(0, cut);
  const lower = through || !bite ? rows : rows.slice(cut);
  const mouth = Math.min(half * 0.94, upper.at(-1)!.width * 0.47, 150);
  const teeth = Math.max(3, Math.round(mouth / 15));
  const zig = (dir: 1 | -1) => `M${-mouth} ${jaw}${Array.from({ length: teeth }, () => `l${mouth / teeth} ${dir * 17}l${mouth / teeth} ${dir * -17}`).join('')}z`;
  return (
    <svg class={`creature is-${mood} ${look.ghost ? 'ghostly' : ''} ${still ? 'frozen' : ''}`} width={w} height={h} role="img" aria-label={hidden || x ? 'its number is hidden' : full(n)}>
      <g transform={`translate(${w / 2} ${foot})`}>
        <g class="scale" key={rows.length} style={{ transform: `scale(${scale})` }}>
          <ellipse class="shadow" rx={half * 0.86 + 12} ry={5 + 4 * k} fill="#000" opacity=".2" />
          <g class="mood">
            <g class={`motion m-${look.motion}`}>
              <g transform={`translate(0 ${-100 - s.legs})${look.skew ? ` skewX(${look.skew})` : ''}`}>
                {bite && <rect class="mouth" x={-mouth - 3} y={jaw - 22} width={mouth * 2 + 6} height="44" rx="12" fill="#5c0a14" />}
                <g class="jaw low">
                  <Legs look={look} half={half} k={k} />
                  <g transform={`translate(0 ${waist.y})`}><Arms look={look} half={waist.width / 2} k={k} /></g>
                  {bite && <clipPath id={low}><rect x={-half - 30} y="50" width={b.width + 60} height="100" /></clipPath>}
                  {bite && <path class="teeth" d={zig(-1)} fill="#fff" />}
                  <g clip-path={bite && through ? `url(#${low})` : undefined}><Glyphs rows={lower} look={look} mark={!still} /></g>
                </g>
                <g class="jaw up">
                  {bite && (
                    <>
                      <clipPath id={top}><rect x={-half - 30} y="-60" width={b.width + 60} height="110.4" /></clipPath>
                      <path class="teeth" d={zig(1)} fill="#fff" />
                      <g clip-path={through ? `url(#${top})` : undefined}><Glyphs rows={upper} look={look} /></g>
                    </>
                  )}
                  <g transform={`translate(0 ${head.y})`}>
                    {hat && wide && <g transform="translate(0 -2)">{hat}</g>}
                    <g transform={`translate(0 ${look.hat === 'cloth' ? -14 * k : look.hat === 'roof' ? 14 : 4 - 5 * k}) scale(${k})`}><Face look={look} mood={mood} worried={worried} width={crown} k={k} /></g>
                    {hat && !wide && <g transform={`translate(${aside === undefined ? 0 : (aside - 0.5) * head.width} ${aside === undefined ? -21 * k : look.hat === 'steam' ? -26 * k : -4}) scale(${k})`}>{hat}</g>}
                  </g>
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Zero: a hole with eyes. What is left of it is written inside. */
function Ring({ look, n, w, h, mood, worried, still }: { look: Look; n: number; w: number; h: number; mood: Mood; worried: boolean; still: boolean }) {
  const s = Math.min(w / 330, h / 268, 1.35);
  const text = full(n);
  const sizeIn = (rows: string[]) => Math.min(46, 104 / rows.length, (rows.length > 1 ? 305 : 330) / Math.max(3, ...rows.map((t) => t.length)));
  let rows = [text];
  for (let i = 2; i <= 4; i++) if (sizeIn(stack(text, i)) > sizeIn(rows) * 1.15) rows = stack(text, i);
  const size = sizeIn(rows);
  return (
    <svg class={`creature ring is-${mood} ${still ? 'frozen' : ''}`} width={w} height={h} role="img" aria-label={full(n)}>
      <g transform={`translate(${w / 2} ${h / 2 + 12 * s})`}>
        <g class="scale" style={{ transform: `scale(${s})` }}>
          <g class="mood"><g class={`motion m-${look.motion}`}>
            <ellipse class="void" rx="146" ry="118" fill="#17161a" />
            <ellipse rx="128" ry="100" fill="#050507" stroke="#fffdf8" stroke-width="36" />
            <ellipse class="march" rx="128" ry="100" fill="none" stroke="#17161a" stroke-width="3" stroke-dasharray="3 16" />
            {mood === 'dead' || (still && !n) ? null : rows.map((t, i) => (
              <text key={i} data-r={still || i ? undefined : 'foe-digit'} y={8 + size * 0.36 + (i - (rows.length - 1) / 2) * size} text-anchor="middle" font-family="Jost" font-weight="800" font-size={size} fill="#fffdf8">{t}</text>
            ))}
            <g transform="translate(0 -96) scale(1.5)"><Face look={look} mood={mood} worried={worried} width={200} k={1} /></g>
          </g></g>
        </g>
      </g>
    </svg>
  );
}

// ───────────────────────── One

/** The number you are carrying. */
export function One({ h, pose = 'stand', mood = 'idle' }: { h: number; pose?: 'stand' | 'sit' | 'point' | 'cheer'; mood?: Mood }) {
  const line = ONE.ink;
  const hose = { fill: 'none', stroke: line, 'stroke-width': 7, 'stroke-linecap': 'round' as const };
  const look: Look = { font: 'abril-fatface', fill: ONE.fill, ink: ONE.ink, eyes: 'big', motion: 'bob' };
  const foot = (x: number) => <path d={`M${x - 9} 131q-2-13 9-13 5 0 7 4 16-1 18 9z`} fill={ONE.shoe} stroke={line} stroke-width="4" stroke-linejoin="round" />;
  return (
    <svg class={`one is-${mood}`} height={h} width={h * 0.86} viewBox="-68 -24 136 160" aria-hidden="true">
      <g class="motion m-bob">
        {pose === 'sit' ? <><path d="M-11 97q-4 14 10 14M13 97q0 16 16 14" {...hose} /></> : <><path d="M-12 98v24M14 98v24" {...hose} />{foot(-12)}{foot(14)}</>}
        <path d={pose === 'cheer' ? 'M-25 52q-22 0-24-32' : 'M-25 52q-24 4-12 28'} {...hose} />
        {glove(pose === 'cheer' ? -49 : -36, pose === 'cheer' ? 15 : 82, line)}
        <path d={pose === 'cheer' ? 'M28 52q22 0 24-32' : pose === 'point' ? 'M28 54q18 2 30-6' : 'M28 52q24 4 12 28'} {...hose} />
        {glove(pose === 'cheer' ? 52 : pose === 'point' ? 60 : 39, pose === 'cheer' ? 15 : pose === 'point' ? 46 : 82, line)}
        <path d="M-41 21Q-14 13-7-16H20V80q0 9 14 10v13H-29V90q13-1 13-10V33q-9 6-25 5z" fill={ONE.fill} stroke={line} stroke-width="7" stroke-linejoin="round" />
        <g transform="translate(4 22) scale(.74)"><Face look={look} mood={mood} worried={false} width={60} k={1} /></g>
        <path d="M-3 47q6 7 13 0" fill="none" stroke={line} stroke-width="4" stroke-linecap="round" />
      </g>
    </svg>
  );
}

/** 99, who runs the school store and is nearly a hundred. */
export function Shopkeeper({ h, mood = 'idle' }: { h: number; mood?: Mood }) {
  const look: Look = { font: 'alfa-slab-one', fill: '#ffb02e', ink: DARK, eyes: 'glasses', motion: 'bob', arms: 'wave' };
  const b = layout(look, '99');
  const line = { stroke: DARK, 'stroke-width': 5, 'stroke-linejoin': 'round' as const };
  return (
    <svg class={`shopkeeper is-${mood}`} height={h} width={h * 1.36} viewBox="-108 -52 212 156" aria-hidden="true">
      <g class="motion m-bob">
        <Arms look={look} half={b.width / 2} k={0.9} />
        <Glyphs rows={b.rows} look={look} />
        <path d="M-58 83H58l5 25H-63z" fill="#f4f1e8" {...line} /><path d="M-18 91h36v17h-36z" fill="#ddd6c2" {...line} stroke-width="3" /><path d="M4 95l9-23 7 3-9 22z" fill="#e8432e" {...line} stroke-width="3" />
        <g transform="translate(0 -6) scale(.9)"><Face look={look} mood={mood} worried={false} width={b.width} k={1} /></g>
        <path d="M-44-22q44-30 88 0l15 13q-59-21-118 0z" fill="#2f9e5f" {...line} />
      </g>
    </svg>
  );
}

// ───────────────────────── the front cover

/** 28 + 74, at the moment the 1 gets carried. */
export function Cover() {
  const top: Look = { font: 'alfa-slab-one', fill: '#ffc73a', ink: '#1d1b1a', eyes: 'pair', brow: 'angry', motion: 'sway' };
  const low: Look = { font: 'alfa-slab-one', fill: '#fff6e4', ink: '#1d1b1a', eyes: 'shifty', brow: 'flat', motion: 'bob' };
  const a = layout(top, '28');
  const b = layout(low, '74');
  const ax = a.rows[0]!.xs[0]!;
  return (
    <svg class="cover-art" viewBox="-150 -92 268 412" aria-hidden="true">
      <g class="motion m-sway"><Glyphs rows={a.rows} look={top} /><g transform="translate(37 -4) scale(.98)"><Face look={top} mood="idle" worried={false} width={a.width} k={1} /></g></g>
      <g transform="translate(0 122)">
        <g class="motion m-bob"><Glyphs rows={b.rows} look={low} /><g transform="translate(-33 3) scale(.92)"><Face look={low} mood="idle" worried={false} width={b.width} k={1} /></g></g>
        <path d="M-116 34v44M-138 56h44" stroke="#1d1b1a" stroke-width="17" stroke-linecap="round" />
      </g>
      <path d="M-142 241Q-20 235 112 240" fill="none" stroke="#1d1b1a" stroke-width="11" stroke-linecap="round" />
      <text x="36" y="318" text-anchor="middle" font-family="Pen" font-size="104" fill="#fff6e4">2</text>
      <g transform={`translate(${ax - 43} -93)`}><One h={100} pose="cheer" /></g>
    </svg>
  );
}
