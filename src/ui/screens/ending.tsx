// The last sum, and the marked paper you get back however it ends.

import { useState } from 'preact/hooks';
import { ENEMIES, GRADES, MODELS, type Run } from '../../engine/index.ts';
import { openPad } from '../act.ts';
import { Btn, Tap, useSize } from '../bits.tsx';
import { Creature, One } from '../creature.tsx';
import { Digits } from '../digits.tsx';
import { move } from '../fx.ts';
import { lcd, message, playing, send, sync } from '../play.ts';
import { sound } from '../sound.ts';
import { chapterName } from '../stage.tsx';
import { begin, news, screen, shown } from '../state.ts';
import { tips } from '../tips.ts';
import { full, report, short } from '../words.ts';
import { Mini } from './cover.tsx';

// ───────────────────────── 1 ÷ 0

export function Finale() {
  const r = shown.value!;
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const live = lcd.value;
  const press = (key: '1' | '0' | '÷' | '=') => {
    if (send({ t: 'last', key }, key !== '=')) { sound.no(); return; }
    if (key === '=') return;
    if (key === '÷') sound.op(); else sound.key(Number(key));
    move(`last-${key}`, 'press');
  };
  const parts = r.last.split('÷');
  const ready = parts.length === 2 && parts[1] !== '' && Number(parts[1]) === 0;
  return (
    <main class={`finale ${playing.value && live ? 'breaking' : ''}`}>
      <div class="finale-art" ref={ref}>{w > 0 && <Creature id="nought" n={0} max={1} w={w} h={h} />}</div>
      <div class="finale-one"><One h={86} pose="point" /><p class="bubble">It’s at zero. It <em>is</em> zero. Hitting it won’t help. There’s one sum nobody’s supposed to do.</p></div>
      <section class={`skin model-${r.model} last-calc`} data-r="calc" aria-label="What’s left of your calculator">
        <div class="lcd" data-r="lcd"><span class="dots">{message.value?.text ?? live?.top ?? r.last.replace('÷', ' ÷ ')}</span><span class="main" data-r="lcd-main"><Digits text={live?.main ?? (parts[1] || parts[0] || '0')} cells={8} /></span></div>
        <div class="pad">
          {(['1', '0', '÷', '='] as const).map((k) => (
            <Tap key={k} name={k === '=' ? 'equals' : `last-${k}`} class={`key ${k === '=' ? `eq ${ready ? '' : 'idle'}` : k === '÷' ? 'op' : 'num plain lit'}`} onPress={() => press(k)} aria-label={k === '÷' ? 'divided by' : k === '=' ? 'equals' : k}><span class="face">{k}</span></Tap>
          ))}
        </div>
      </section>
    </main>
  );
}

// ───────────────────────── marks

interface Mark { letter: string; note: string }
const mark = (r: Run): Mark => {
  if (r.phase === 'won') return r.log.errors === 0 ? { letter: 'A+', note: 'Flawless. Who are you?' } : { letter: 'A', note: 'You carried it all the way.' };
  if (r.endless) return { letter: 'A+', note: 'The book had stopped. You hadn’t.' };
  switch (r.chapter) {
    case 1: return { letter: 'F', note: 'See me.' };
    case 2: return { letter: 'E', note: 'It’s a start.' };
    case 3: return { letter: 'D', note: 'Getting the idea.' };
    case 4: return { letter: 'C', note: 'Above average. We checked.' };
    case 5: return { letter: 'B', note: 'Good work. Tidy.' };
    default: return { letter: 'B+', note: 'So close to nothing.' };
  }
};

const again = (r: Run): void => {
  begin({ model: r.model, grade: r.grade, ...(r.daily ? { seed: r.seed, daily: true } : {}) });
  sound.whoosh();
  openPad(false);
  sync();
  tips();
};

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* not allowed here, or not there at all: try the old way */ }
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.style.cssText = 'position:fixed;opacity:0';
  document.body.append(box);
  box.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { box.remove(); }
}

/** Something to send to a friend. Where nothing may be copied, it is shown instead, ready to be picked up by hand. */
function Share({ text }: { text: string }) {
  const [is, set] = useState<'idle' | 'copied' | 'shown'>('idle');
  if (is === 'shown') return <textarea class="share" readOnly rows={7} value={text} aria-label="Your result, to copy" onFocus={(e) => e.currentTarget.select()} />;
  return <Btn kind="small" name="share" onPress={() => { void copy(text).then((ok) => set(ok ? 'copied' : 'shown')); }}><span aria-live="polite">{is === 'copied' ? 'Copied!' : 'Copy result'}</span></Btn>;
}

/** One and Zero, side by side. */
function Ten() {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  return (
    <header class="ten">
      <div class="ten-art" ref={ref}>{w > 0 && <><One h={h * 0.98} pose="cheer" /><Creature id="nought" n={0} max={1} w={Math.min(w * 0.56, h * 1.1)} h={h} mood="smug" still /></>}</div>
      <h1>With a One and a Zero you can make any number there is.</h1>
    </header>
  );
}

export function Ending() {
  const r = shown.value!;
  const won = r.phase === 'won';
  const m = mark(r);
  const l = r.log;
  const rows: [string, string][] = [
    ['Got as far as', `Chapter ${r.chapter}, ${chapterName(r.chapter)}`],
    ...(won || !l.killer ? [] : [['Stopped by', ENEMIES[l.killer]!.name] as [string, string]]),
    ['Numbers beaten', full(l.fights)],
    ['Biggest hit', l.best ? short(l.best, 1e12) : 'None'],
    ...(l.bestSum ? [['From', l.bestSum] as [string, string]] : []),
    ['Perfect zeros', full(l.exact)],
    ['Errors', full(l.errors)],
    ...(l.words.length ? [['Words spelled', l.words.slice(0, 6).join(', ') + (l.words.length > 6 ? '…' : '')] as [string, string]] : []),
    ...(l.famous.length ? [['Famous numbers', full(l.famous.length)] as [string, string]] : []),
  ];
  return (
    <main class={`ending ${won ? 'won' : ''}`}>
      <div class="scroll">
        {won && <Ten />}
        <section class="marked">
          <div class="marked-top">
            <div><h2>{won ? 'The end of the book' : 'The battery ran out'}</h2><p class="note">{m.note}</p></div>
            <b class="letter-mark" aria-label={`Mark: ${m.letter}`}>{m.letter}</b>
          </div>
          <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div class="marked-foot">
            <p class="hint-line">{MODELS[r.model]!.name}, {GRADES[r.grade - 1]!.name.toLowerCase()} · {r.daily ? r.seed : `seed ${r.seed}`}</p>
            <Share text={report(r, m.letter)} />
          </div>
        </section>
        {news.value.map((id) => (
          <section class="unlocked" key={id}><Mini m={MODELS[id]!} /><div><p>New calculator</p><h2>{MODELS[id]!.name}</h2><p>{MODELS[id]!.text}</p></div></section>
        ))}
        <div class="end-row">
          {won && <Btn kind="main wide two" onPress={() => { send({ t: 'endless' }); tips(); }}><b>Keep going</b><small>The numbers don’t stop. They never did.</small></Btn>}
          <Btn kind={won ? 'pale wide' : 'main wide'} silent onPress={() => again(r)}>{r.daily ? 'Do it again' : 'Another go'}</Btn>
          <Btn kind="pale wide" onPress={() => { screen.value = 'title'; }}>Close the book</Btn>
        </div>
      </div>
    </main>
  );
}
