// Which problem next?

import { CHAPTERS, ENEMIES, STEPS, statsOf, type Door, type Run } from '../../engine/index.ts';
import { Backdrop, paperOf } from '../backdrop.tsx';
import { Btn, useSize } from '../bits.tsx';
import { Creature } from '../creature.tsx';
import { KIND, KindIcon } from '../goods.tsx';
import { send } from '../play.ts';
import { sound } from '../sound.ts';
import { Corner, Helper } from '../stage.tsx';
import { shown } from '../state.ts';
import { full, short } from '../words.ts';

export function Steps({ r }: { r: Run }) {
  return (
    <span class="steps" role="img" aria-label={`Part ${r.step + 1} of ${STEPS}`}>
      {Array.from({ length: STEPS }, (_, i) => <i key={i} class={`${i < r.step ? 'done' : i === r.step ? 'now' : ''} ${i === 3 ? 'shop' : i === 4 ? 'exam' : ''}`} />)}
    </span>
  );
}

/** The top of every page that isn't a fight. */
export function Running({ r }: { r: Run }) {
  return (
    <header class="running">
      <div><p>Chapter {r.chapter}</p><Steps r={r} /></div>
      <Corner />
    </header>
  );
}

const go = (i: number) => { sound.whoosh(); send({ t: 'door', i }); };

function Tile({ d }: { d: Door }) {
  const [ref, { w, h }] = useSize<HTMLSpanElement>();
  return <span class="tile" ref={ref}>{w > 0 && <Creature id={d.enemy!} n={d.hp!} max={d.hp!} w={w} h={h} still mid hidden={d.enemy === 'x'} />}</span>;
}

function DoorCard({ d, i }: { d: Door; i: number }) {
  const letter = <i class="letter">{'abc'[i]}</i>;
  if (d.kind === 'event' || d.kind === 'recess') {
    const rest = d.kind === 'recess';
    return (
      <button type="button" class={`door ${d.kind}`} onClick={() => go(i)}>
        <span class="tile">{rest ? <Sun /> : <Trains />}</span>
        <span class="words"><h2>{letter}{rest ? 'Recess' : 'Word problem'}</h2><p>{rest ? 'Recharge, practise, or paint a key.' : 'No fighting. You’ll have to read, though.'}</p></span>
      </button>
    );
  }
  const e = ENEMIES[d.enemy!]!;
  const hard = d.kind === 'elite';
  return (
    <button type="button" class={`door ${d.kind}`} onClick={() => go(i)}>
      <Tile d={d} />
      <span class="words">
        <h2>{letter}{e.name}</h2>
        <p>{e.quirk}</p>
        <span class="facts">
          <span><b>{short(d.hp!, 1e6)}</b> to beat</span>
          <span>bites for <b>{Math.round(d.atk!)}</b></span>
        </span>
        <span class={`prize ${hard ? 'good' : ''}`}><KindIcon kind={d.reward!} />{hard ? 'Better sticker' : KIND[d.reward!]}</span>
      </span>
    </button>
  );
}

export function DoorsPage() {
  const r = shown.value!;
  const [d] = r.doors;
  if (r.doors.length === 1 && d!.kind === 'boss') return <TestPage r={r} d={d!} />;
  const b = r.boss;
  const p = paperOf(r.chapter);
  return (
    <main class="stage page" style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <Backdrop chapter={r.chapter} />
      <div class="scroll">
        <Running r={r} />
        <h1 class="big">{CHAPTERS[(r.chapter - 1) % 6]}</h1>
        {r.step === 0 && <p class="lead">Your display has {statsOf(r).digits} working digits.{r.endless ? ' The book ended a while ago.' : ''}</p>}
        <div class="doors">{r.doors.map((x, i) => <DoorCard key={i} d={x} i={i} />)}</div>
        <div class="coming"><span class="stamp">Test at the end</span><b>{ENEMIES[b.enemy!]!.name}</b><p>{ENEMIES[b.enemy!]!.quirk}</p></div>
      </div>
      <Helper />
    </main>
  );
}

function TestPage({ r, d }: { r: Run; d: Door }) {
  const e = ENEMIES[d.enemy!]!;
  const p = paperOf(r.chapter);
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  return (
    <main class="stage page test" style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <Backdrop chapter={r.chapter} />
      <div class="scroll">
        <Running r={r} />
        <div class="sheet-paper">
          <p class="kicker">{r.chapter === 6 ? 'Final test' : `Chapter ${r.chapter} test`}</p>
          <h1>{e.name}</h1>
          <p class="line-of">{e.line}</p>
          <p class="quirk">{e.quirk}</p>
          <p class="facts"><span><b>{d.enemy === 'x' ? '?' : full(d.hp!)}</b> to beat</span><span>bites for <b>{Math.round(d.atk!)}</b></span></p>
        </div>
        <div class="podium" ref={ref}>{w > 0 && <Creature id={d.enemy!} n={d.hp!} max={d.hp!} w={w} h={h} />}</div>
        <Btn kind="main wide" silent onPress={() => go(0)}>Turn over your paper</Btn>
      </div>
      <Helper />
    </main>
  );
}

const Sun = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="#8fd3f0" /><circle cx="84" cy="32" r="17" fill="#ffd23f" />{Array.from({ length: 10 }, (_, i) => <path key={i} d="M84 9V2" transform={`rotate(${i * 36} 84 32)`} stroke="#ffd23f" stroke-width="5" stroke-linecap="round" />)}<path d="M-5 90V66q30-16 64-4t66-4v32z" fill="#3fae6b" /><path d="M14 72V44h32v28M14 52h32M22 44V34M38 44V34" fill="none" stroke="#7a1f3d" stroke-width="4" /><circle cx="60" cy="60" r="7" fill="#e8432e" /></svg>
);
const Trains = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="#fbe3b5" /><path d="M0 72h120" stroke="#5a4e33" stroke-width="4" /><path d="M6 78h108" stroke="#5a4e33" stroke-width="3" stroke-dasharray="4 8" />
    <g fill="#e8432e"><path d="M4 46h34l12 12v10H4z" /><rect x="10" y="50" width="9" height="8" fill="#fff" /><rect x="23" y="50" width="9" height="8" fill="#fff" /></g><g fill="#2547c8"><path d="M116 46H82L70 58v10h46z" /><rect x="101" y="50" width="9" height="8" fill="#fff" /><rect x="88" y="50" width="9" height="8" fill="#fff" /></g>
    {[14, 36, 84, 106].map((x) => <circle key={x} cx={x} cy="70" r="5" fill="#1d1b1a" />)}<text x="60" y="32" text-anchor="middle" font-family="Besley" font-weight="700" font-size="25" fill="#5a4e33">60 + 90</text></svg>
);
