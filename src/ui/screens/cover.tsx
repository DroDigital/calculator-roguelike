// The front cover, how it all started, and picking a calculator.

import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { GRADES, MODELS, MODEL_IDS, OPS, type ModelDef } from '../../engine/index.ts';
import { padOpen } from '../act.ts';
import { StickerArt } from '../art.tsx';
import { Btn, useSize } from '../bits.tsx';
import { Cover, Creature, One } from '../creature.tsx';
import { Digits } from '../digits.tsx';
import { sync } from '../play.ts';
import { sound } from '../sound.ts';
import { chapterName } from '../stage.tsx';
import { begin, calm, hasSave, homework, meta, openModels, saveMeta, screen, sheet, shown, today, topGrade } from '../state.ts';
import { tips } from '../tips.ts';
import { short } from '../words.ts';

/** Open the book where it was left. */
export function resume(): void {
  screen.value = 'game';
  padOpen.value = false;
  sync();
  tips();
}
function start(opts: Parameters<typeof begin>[0]): void {
  begin(opts);
  sound.whoosh();
  resume();
}

const chosen = signal(0);
const grade = signal(1);
const seed = signal('');
const daily = signal(false);

/** The first run skips the choosing: there is only one calculator, and one grade. */
function play(): void {
  daily.value = false;
  if (meta.value.runs === 0 && openModels.value.length === 1) { if (meta.value.tips.includes('intro')) start({ model: 'standard', grade: 1 }); else { slide.value = 0; screen.value = 'intro'; } return; }
  screen.value = 'setup';
}

export function CoverPage() {
  const r = shown.value;
  const h = homework();
  const done = meta.value.daily[h.seed];
  return (
    <main class="cover">
      <div class="cover-text">
        <h1><span>Carry</span> <span>the One</span></h1>
        <p>Somebody divided by zero. The numbers went bad. All but One.</p>
      </div>
      <div class="cover-box"><Cover /></div>
      <nav class="cover-menu">
        {hasSave.value && r && (
          <Btn kind="main wide two" onPress={resume}><b>Carry on</b><small>Chapter {r.chapter}, {chapterName(r.chapter)} · {MODELS[r.model]!.name}</small></Btn>
        )}
        <Btn kind={hasSave.value ? 'pale wide' : 'main wide'} onPress={play}>{hasSave.value ? 'New run' : 'Open the book'}</Btn>
        <div class="trio">
          <Btn kind="pale two" onPress={() => { daily.value = true; screen.value = 'setup'; }}><b>Homework</b><small>{done ? (done.won ? 'Finished!' : `Reached chapter ${done.chapter}`) : 'New every day'}</small></Btn>
          <Btn kind="pale two" onPress={() => { sheet.value = { k: 'log' }; }}><b>Number log</b><small>{meta.value.words.length + meta.value.famous.length} found</small></Btn>
          <Btn kind="pale" onPress={() => { sheet.value = { k: 'settings' }; }}>Settings</Btn>
        </div>
      </nav>
    </main>
  );
}

// ───────────────────────── how it started

const slide = signal(0);
const SLIDES: { text: string; cls: string; art: () => JSX.Element }[] = [
  { text: 'Somebody divided by zero.', cls: 's-lcd', art: () => <div class="intro-lcd"><span>1 ÷ 0 =</span><Digits text="E" cells={8} /></div> },
  { text: 'All the numbers went bad.', cls: 's-bad', art: () => <Mob /> },
  { text: 'All but One.', cls: 's-one', art: () => <One h={210} /> },
  { text: 'Digits are ammo. Operators are weapons. = is the trigger. Carry the One to the end of the book.', cls: 's-go', art: () => <One h={230} pose="cheer" /> },
];
export const MOB = [['hippo', 88_063], ['pemdas', 4096], ['cumference', 31_415], ['polly', 7207], ['fry', 580]] as const;
function Mob() {
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  return (
    <div class="mob" ref={ref}>
      {w > 0 && MOB.map(([id, n], i) => (
        <span key={id} style={{ animationDelay: `${i * 0.13}s` }}><Creature id={id} n={n} max={n} w={Math.min(w, 430)} h={Math.min(h / 5.3, 130)} mood="idle" /></span>
      ))}
    </div>
  );
}
export function Intro() {
  const i = slide.value;
  const s = SLIDES[i]!;
  const done = () => { saveMeta((m) => { if (!m.tips.includes('intro')) m.tips.push('intro'); }); start({ model: 'standard', grade: 1 }); };
  const on = () => { sound.tap(); if (i < SLIDES.length - 1) slide.value = i + 1; else done(); };
  return (
    <main class={`intro ${s.cls}`} onClick={(e) => { if (!(e.target as Element).closest('button')) on(); }}>
      <div class="intro-art" key={`a${i}`}>{s.art()}</div>
      <p key={i} role="status">{s.text}</p>
      <div class="intro-foot">
        <Btn kind="plain" silent onPress={done}>Skip</Btn>
        <Btn kind="main" silent onPress={on}>{i < SLIDES.length - 1 ? 'Next' : 'Chapter 1'}</Btn>
      </div>
    </main>
  );
}

// ───────────────────────── which calculator, which grade

/** A calculator at arm's length. */
export function Mini({ m, locked = false }: { m: ModelDef; locked?: boolean }) {
  return (
    <span class={`mini skin model-${m.id} ${locked ? 'locked' : ''}`} aria-hidden="true">
      <i class="mini-screen">{!locked && <Digits text={MINI[m.id] ?? '0'} cells={8} />}</i>
      <span class="mini-pad">
        {[0, 1, 2, 3].map((row) => [0, 1, 2].map((c) => { const d = m.pad[row * 3 + c]; return d === null ? <i key={`${row}${c}`} class="hole" /> : <i key={`${row}${c}`} class="num">{locked ? '' : d}</i>; }).concat(<i key={`o${row}`} class="opk">{locked ? '' : OPS[m.ops[row]!.id].sym}</i>))}
      </span>
      {m.stickers && !locked && <span class="mini-sticker"><StickerArt id={m.stickers[0]!} /></span>}
    </span>
  );
}
const MINI: Record<string, string> = { standard: '123', adder: '99999', solar: '365', kiddo: '1234', sci: '2.718281', lemon: '0.7', black: '' };

export function Setup() {
  const day = daily.value;
  const h = homework();
  const ids = day ? [h.model] : MODEL_IDS;
  const i = day ? 0 : Math.min(chosen.value, ids.length - 1);
  const m = MODELS[ids[i]!]!;
  const open = day || openModels.value.includes(m.id);
  const top = topGrade(m.id);
  const g = day ? 1 : Math.min(grade.value, top);
  const pick = (n: number) => { sound.tap(); chosen.value = (n + ids.length) % ids.length; };
  const beaten = meta.value.grades[m.id] ?? 0;
  const past = meta.value.daily[h.seed];
  return (
    <main class="setup">
      <div class="scroll">
        <header class="running"><h1>{day ? 'Homework' : 'Pick a calculator'}</h1><button type="button" class="round" aria-label="Back to the cover" onClick={() => { sound.tap(); screen.value = 'title'; }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></header>
        {day && <p class="lead">Everybody gets the same book and the same calculator on {pretty(today())}. {past ? `Your best so far: chapter ${past.chapter}, biggest hit ${short(past.best, 1e9)}.` : 'You can redo it as often as you like.'}</p>}
        {!day && (
          <div class="shelf" role="radiogroup" aria-label="Calculators">
            {ids.map((id, k) => (
              <button type="button" role="radio" key={id} aria-checked={k === i} class={`${k === i ? 'on' : ''}`} onClick={(e) => { pick(k); e.currentTarget.scrollIntoView({ behavior: calm.value ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); }} aria-label={`${MODELS[id]!.name}${openModels.value.includes(id) ? '' : ', locked'}`}>
                <Mini m={MODELS[id]!} locked={!openModels.value.includes(id)} />
              </button>
            ))}
          </div>
        )}
        <section class={`spec ${day ? 'today' : ''}`}>
          {day && <Mini m={m} />}
          <div>
            <h2>{open ? m.name : 'Locked'}</h2>
            {open ? <><p class="line-of">{m.line}</p><p>{m.text}</p>{beaten > 0 && !day && <p class="beaten">Finished the book in grade {beaten}.</p>}</> : <p class="to-open">{m.unlock}</p>}
          </div>
        </section>
        {open && !day && (
          <section class="grade">
            <button type="button" class="step" disabled={g <= 1} aria-label="Lower grade" onClick={() => { sound.tap(); grade.value = g - 1; }}>−</button>
            <div role="status"><h2>{GRADES[g - 1]!.name}</h2><p>{GRADES[g - 1]!.text}{g > 2 ? ' And everything below.' : ''}</p></div>
            <button type="button" class="step" disabled={g >= 10} aria-label="Higher grade" onClick={() => { if (g >= top) { sound.no(); locked.value = true; setTimeout(() => { locked.value = false; }, 2600); return; } sound.tap(); grade.value = g + 1; }}>+</button>
            <p class="bars" aria-hidden="true">{Array.from({ length: 10 }, (_, k) => <i key={k} class={k < g ? 'on' : k < top ? '' : 'no'} />)}</p>
            {locked.value && <p class="locked-note" role="status">Finish the book in grade {top} first.</p>}
          </section>
        )}
        {open && !day && <label class="seed"><span>Seed</span><input type="text" inputMode="text" maxLength={24} placeholder="leave empty for a surprise" value={seed.value} onInput={(e) => { seed.value = e.currentTarget.value; }} /></label>}
        <Btn kind="main wide" disabled={!open} silent onPress={() => start(day ? { seed: h.seed, model: h.model, grade: 1, daily: true } : { seed: seed.value.trim() || undefined, model: m.id, grade: g })}>{hasSave.value ? 'Start over with this' : 'Open the book'}</Btn>
      </div>
    </main>
  );
}
const locked = signal(false);
const pretty = (d: string): string => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
