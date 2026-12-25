import './fonts/fonts.css';
import './style.css';
import './pages.css';
import './sheets.css';
import './cover.css';
import { computed, effect, signal } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import { useErrorBoundary, useLayoutEffect, useRef } from 'preact/hooks';
import { ENEMIES, ENEMY_IDS, act, digitAt, solve, type Phase } from '../engine/index.ts';
import { cancel, endTurn, pressBack, pressClear, pressEquals, pressOp, type } from './act.ts';
import { paperOf } from './backdrop.tsx';
import { Btn } from './bits.tsx';
import { Calc } from './calc.tsx';
import { Digits } from './digits.tsx';
import { setCanvas, setLayer } from './fx.ts';
import { LOOKS } from './looks.ts';
import { banner, battery, cents, hp, playing, send, sync, toasts } from './play.ts';
import { Sheets } from './sheets.tsx';
import { music, sound, rest, wake } from './sound.ts';
import { FightStage } from './stage.tsx';
import { CoverPage, Intro, MOB, Setup } from './screens/cover.tsx';
import { DoorsPage } from './screens/doors.tsx';
import { Ending, Finale } from './screens/ending.tsx';
import { EventPage } from './screens/event.tsx';
import { RewardPage } from './screens/reward.tsx';
import { StorePage } from './screens/store.tsx';
import { abandon, ask, begin, calm, meta, news, saveMeta, screen, setRun, settings, sheet, shown, truth } from './state.ts';
import { tips } from './tips.ts';

function Page({ phase }: { phase: Phase }) {
  switch (phase) {
    case 'fight': return <FightStage />;
    case 'doors': return <DoorsPage />;
    case 'reward': return <RewardPage />;
    case 'store': return <StorePage />;
    case 'event': return <EventPage />;
    default: return null;
  }
}

function Game() {
  const r = shown.value!;
  const p = paperOf(r.chapter);
  if (r.phase === 'finale') return <Finale />;
  if (r.phase === 'lost' || r.phase === 'won') return <Ending />;
  return (
    <div class="game" style={{ '--bg': p.bg, '--deep': p.deep, '--on': p.on }}>
      <Page phase={r.phase} key={r.phase === 'fight' ? 'fight' : `${r.chapter}.${r.step}.${r.phase}`} />
      <Calc />
    </div>
  );
}

/** A page that falls over says so and offers a way out, rather than going blank. */
function Net({ children }: { children: ComponentChildren }) {
  const [error, reset] = useErrorBoundary((e) => console.error(e));
  if (!error) return <>{children}</>;
  const leave = () => { sheet.value = null; ask.value = null; screen.value = 'title'; reset(); };
  return (
    <main class="oops">
      <div class="lcd bad"><Digits text="E" cells={8} /></div>
      <h1>That doesn’t add up</h1>
      <p>Something broke on this page. It isn’t your sums. Your run is safe, as it was before this.</p>
      <Btn kind="main" onPress={leave}>Back to the cover</Btn>
      {truth() && <Btn kind="plain" onPress={() => { abandon(); leave(); }}>Give up on this run</Btn>}
    </main>
  );
}

function App() {
  const b = banner.value;
  return (
    <div class={`app at-${screen.value} ${calm.value ? 'calm' : ''}`} data-r="app">
      {screen.value === 'title' && <CoverPage />}
      {screen.value === 'intro' && <Intro />}
      {screen.value === 'setup' && <Setup />}
      {screen.value === 'game' && shown.value && <Game />}
      <Sheets />
      {b && <div class={`banner ${b.cls}`} key={b.key} role="status"><b>{b.text}</b>{b.sub && <span>{b.sub}</span>}</div>}
      <Toasts />
      <Hover />
      <div class="layer" ref={setLayer} aria-hidden="true" />
      <canvas class="fx" ref={setCanvas} aria-hidden="true" />
    </div>
  );
}

/** Little notes. In a fight they stand on the number line, clear of the number's face and One's advice; anywhere else, along the top. */
function Toasts() {
  const list = toasts.value;
  const ref = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const phase = shown.value?.phase;
  useLayoutEffect(() => {
    const el = ref.current!;
    const app = el.parentElement!.getBoundingClientRect();
    const page = el.parentElement!.querySelector('main')?.getBoundingClientRect() ?? app;
    const line = el.parentElement!.querySelector('.stage .ground')?.getBoundingClientRect();
    el.style.transition = busy.current ? '' : 'none';
    el.style.left = `${page.left - app.left}px`;
    el.style.width = `${page.width}px`;
    el.style.top = `${line ? Math.max(12, line.top - app.top - el.offsetHeight - 4) : 12}px`;
    busy.current = list.length > 0;
  }, [list, phase]);
  return (
    <div class="toasts" role="status" ref={ref}>
      {list.map((t) => (
        <div class={`toast ${t.kind}`} key={t.key}>
          {t.kind === 'word' ? <b><Digits text={t.title} cells={t.title.length} /></b> : t.title && <b>{t.title}</b>}<span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

// ───────────────────────── what a thing is, when a mouse rests on it

const over = signal<{ x: number; y: number; title: string; text: string } | null>(null);
function Hover() {
  const o = over.value;
  if (!o) return null;
  const left = Math.max(8, Math.min(innerWidth - 258, o.x - 125));
  const below = o.y < 150;
  return <div class="hover" style={{ left: `${left}px`, ...(below ? { top: `${o.y + 40}px` } : { bottom: `${innerHeight - o.y + 14}px` }) }}><b>{o.title}</b>{o.text}</div>;
}
let resting: ReturnType<typeof setTimeout> | undefined;
/** They have just pressed it, so they know what it is. Say nothing until the mouse has been somewhere else. */
let known: HTMLElement | null = null;
const titled = (e: Event): HTMLElement | null => (e.target as Element).closest?.<HTMLElement>('[data-title]') ?? null;
document.addEventListener('pointerover', (e) => {
  clearTimeout(resting);
  over.value = null;
  if (e.pointerType !== 'mouse') return;
  const el = titled(e);
  if (el !== known) known = null;
  if (!el || known) return;
  resting = setTimeout(() => {
    const b = el.getBoundingClientRect();
    over.value = { x: b.left + b.width / 2, y: b.top < 150 ? b.bottom - 34 : b.top, title: el.dataset.title!, text: el.dataset.tip ?? '' };
  }, 550);
});
document.addEventListener('pointerdown', (e) => { clearTimeout(resting); over.value = null; tabbing = false; known = titled(e); }, true);
// A mouse may start the sound by going down, a finger only by coming up.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const) document.addEventListener(type, wake, true);
document.addEventListener('visibilitychange', () => rest(document.hidden));

// Eyes follow you around the room.
document.addEventListener('pointermove', (e) => {
  const s = document.documentElement.style;
  s.setProperty('--lx', String(((e.clientX / innerWidth) * 2 - 1).toFixed(2)));
  s.setProperty('--ly', String(((e.clientY / innerHeight) * 2 - 1).toFixed(2)));
}, { passive: true });

// ───────────────────────── a real keyboard works too

/** Somebody is getting around with Tab, so Enter should press what they have got to. */
let tabbing = false;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') tabbing = true;
  if (tabbing && (e.key === 'Enter' || e.key === ' ') && document.activeElement instanceof HTMLButtonElement) return;
  if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
  if (e.key === 'Escape') { if (ask.value) cancel(); else if (sheet.value) sheet.value = null; return; }
  const r = truth();
  if (screen.value !== 'game' || !r?.fight || r.phase !== 'fight' || ask.value) return;
  const f = r.fight;
  if (sheet.value?.k === 'blank' && /^\d$/.test(e.key)) { const { slot } = sheet.value; sheet.value = null; type(slot, Number(e.key)); return; }
  if (sheet.value) return;
  const done = () => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); };
  if (/^\d$/.test(e.key)) {
    const d = Number(e.key);
    const real = f.lit.find((s) => r.pad[s]!.f !== 'blank' && digitAt(r, s) === d);
    const slot = real ?? f.lit.find((s) => r.pad[s]!.f === 'blank') ?? r.pad.findIndex((k, s) => k && digitAt(r, s) === d);
    if (slot >= 0) type(slot, r.pad[slot]!.f === 'blank' ? d : undefined);
    done();
    return;
  }
  const sym: Record<string, string> = { '+': 'add', '-': 'sub', '*': 'mul', x: 'mul', '/': 'div', '%': 'pct', '&': 'glue', '!': 'fact', '^': 'pow' };
  const named = r.ops.findIndex((o) => o.id === sym[e.key]);
  const i = named >= 0 ? named : 'qwer'.indexOf(e.key);
  if (i >= 0 && r.ops[i]) { pressOp(i); done(); return; }
  switch (e.key) {
    case '=': case 'Enter': case ' ': pressEquals(); done(); break;
    case 'Backspace': pressBack(); done(); break;
    case 'c': case 'Delete': pressClear(); done(); break;
    case 'End': endTurn(); done(); break;
    case '?': sheet.value = { k: 'crib' }; done(); break;
  }
});

// ───────────────────────── the tune, and the faces, for wherever the book is open

const chapter = computed(() => (screen.value === 'game' ? ((shown.value?.chapter ?? 1) - 1) % 6 + 1 : 1));
const heat = computed(() => {
  const r = screen.value === 'game' ? shown.value : null;
  return r?.phase === 'won' ? 1 : r?.phase !== 'fight' ? 0 : r.fight!.tier === 'boss' ? 2 : 1;
});
effect(() => music(shown.value?.phase === 'won' ? 1 : chapter.value, heat.value));
const load = (id: string) => void document.fonts.load(`40px "${LOOKS[id]!.font}"`, '0123456789,');
effect(() => { for (const id of ENEMY_IDS) if (ENEMIES[id]!.chapters.includes(chapter.value)) load(id); });
for (const [id] of MOB) load(id);

if (import.meta.env.DEV) Object.assign(window, { game: { truth, send, act, begin, abandon, setRun, sync, tips, screen, shown, saveMeta, sheet, meta, news, ask, settings, playing, battery, cents, hp, solve, sound, music } });
render(<Net><App /></Net>, document.getElementById('app')!);
