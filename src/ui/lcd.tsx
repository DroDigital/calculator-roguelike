// The display: a line of dots for the sum, seven-segment digits for the answer, and a row of patterns that light up.
// Beside it, the red window with the multiplier.

import { OPS, PATTERN, PATTERNS, currentPlay, statsOf, sumText, type PatternId, type Run } from '../engine/index.ts';
import { Digits } from './digits.tsx';
import { lcd, led, message, playing } from './play.ts';
import { next, secret, sheet, shown } from './state.ts';
import { sound } from './sound.ts';
import { full, mult, short } from './words.ts';

interface Face { main: string; top: string; flags: readonly PatternId[]; soft: boolean; flip: boolean; bad: boolean }

function faceOf(r: Run): Face {
  const live = lcd.value;
  const say = message.value?.text;
  if (live) return { main: live.main, top: say ?? (live.mode === 'word' ? live.word : live.top), flags: live.flags, soft: false, flip: live.mode === 'word', bad: live.mode === 'error' };
  const f = r.fight;
  if (!f || r.phase !== 'fight') return { main: r.phase === 'lost' ? '' : '0', top: say ?? '', flags: [], soft: false, flip: false, bad: false };
  const p = currentPlay(r);
  const out = next.value;
  const typed = f.b?.text ?? f.a?.text ?? (f.trail.acc === null ? '0' : String(f.trail.acc));
  const base = { main: typed, soft: true, flip: false, bad: false };
  if (say) return { ...base, top: say, flags: [] };
  const hide = secret(r);
  const clean = !f.a && !f.b && f.op === null;
  if (clean && f.note) return { ...base, top: f.note, flags: [] };
  if (!p || !out) return { ...base, top: f.op !== null && f.a ? `${f.a.text} ${OPS[r.ops[f.op]!.id].sym}` : '', flags: [] };
  // Waiting for a second number: don't shout about what 37 × 37 would do.
  if (p.kind === 'self') return { ...base, top: `${p.a} ${OPS[r.ops[p.op]!.id].sym} _`, flags: hide ? [] : out.patterns };
  const answer = hide ? '?' : out.error === 'overflow' ? (out.raw < 1e15 ? full(out.raw) : short(out.raw)) : out.error ? 'Error' : full(out.value);
  return { ...base, top: `${sumText(r, p)} = ${answer}`, flags: hide ? [] : out.patterns };
}

export function Lcd() {
  const r = shown.value!;
  const st = statsOf(r);
  const face = faceOf(r);
  const cells = Math.max(8, st.digits);
  const broken = cells - st.digits;
  return (
    <button type="button" class={`lcd ${face.bad ? 'bad' : ''} ${r.phase === 'lost' ? 'off' : ''}`} data-r="lcd" aria-label={`Display: ${face.top || face.main}. Opens the formula sheet.`}
      data-title="The display" data-tip={`${st.digits} working digits. Tap for the formula sheet.`} onClick={() => { sound.open(); sheet.value = { k: 'crib' }; }}>
      <span class={`dots ${face.top.length > 26 ? 'tiny' : face.top.length > 19 ? 'small' : ''}`}>{face.top}</span>
      <span class="main" data-r="lcd-main">
        <Digits text={face.main} cells={cells} commas flip={face.flip} />
        {broken > 0 && <span class="masking" style={{ width: `${(broken / cells) * 100}%` }}><i>{broken > 3 ? `${st.digits} digits` : broken > 1 ? st.digits : ''}</i></span>}
      </span>
      <span class="flags" aria-hidden="true">
        {PATTERNS.map((id) => <i key={id} data-r={`flag-${id}`} class={face.flags.includes(id) ? (face.soft ? 'lit soft' : 'lit') : ''}>{PATTERN[id].lcd}</i>)}
      </span>
    </button>
  );
}

export function Led() {
  const r = shown.value!;
  const out = next.value;
  const live = led.value;
  const soft = live === null && !playing.value;
  const n = live ?? (soft && out && !out.error && r.phase === 'fight' ? (secret(r) ? '?' : out.mult) : null);
  const text = n === null || n === '?' ? '' : mult(n).replaceAll(',', '');
  return (
    <span class={`led ${soft ? 'soft' : ''}`} data-r="led" data-title="The multiplier" data-tip="What your answer is multiplied by. 1 for every digit in the chain, plus operators, patterns, keys and stickers." role="img" aria-label={n === null ? 'multiplier' : `times ${n}`}>
      <b>×</b>
      {n === '?' ? <em>?</em> : /[^\d.]/.test(text) ? <em>{text}</em> : <Digits text={text} cells={Math.max(3, text.replace('.', '').length)} />}
    </span>
  );
}
