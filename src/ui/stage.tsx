// The page above the calculator during a fight.

import { CHAPTERS, ENEMIES, currentPlay, foe, isPerfect, nextBite, type Outcome, type Run } from '../engine/index.ts';
import { endTurn } from './act.ts';
import { Backdrop, paperOf } from './backdrop.tsx';
import { Btn, useSize } from './bits.tsx';
import { Creature, One } from './creature.tsx';
import { LOOKS } from './looks.ts';
import { hp, mood, playing, tape, trick } from './play.ts';
import { next, secret, sheet, shown } from './state.ts';
import { sound } from './sound.ts';
import { hushTip, tip } from './tips.ts';
import { full, short } from './words.ts';

/** Formula sheet and menu, on every page. */
export const Corner = () => (
  <nav class="corner">
    <button type="button" class="round" aria-label="Formula sheet" data-title="Formula sheet" data-tip="Patterns, operators and rules." onClick={() => { sound.open(); sheet.value = { k: 'crib' }; }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 9a3.5 3.5 0 117 0c0 2.5-3.5 2.7-3.5 5.5" /><circle cx="12" cy="18.5" r=".8" /></svg>
    </button>
    <button type="button" class="round" aria-label="Menu" onClick={() => { sound.open(); sheet.value = { k: 'settings' }; }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" /></svg>
    </button>
  </nav>
);

/** A bubble from One. It gets out of the way when you tap it. */
export function Helper() {
  const t = tip.value;
  if (!t) return null;
  return (
    <button type="button" class="helper" key={t.id} onClick={() => { sound.tap(); hushTip(); }} aria-label={`One says: ${t.text} Tap to dismiss.`}>
      <One h={62} pose="point" />
      <span class="bubble" role="status">{t.text}</span>
    </button>
  );
}

const live = (r: Run): string => {
  const f = r.fight!;
  if (f.mem.rubbed) return '';
  if (f.enemy === 'house' && f.mem.digit !== undefined) return ` Right now: ${f.mem.digit}.`;
  if (f.enemy === 'cumference' && f.trail.turnHits > 0) return ' His shield is down.';
  if (f.enemy === 'hospital' && f.mem.in) return ' It has been.';
  if (f.enemy === 'remainder' && f.mem.back) return ' It has.';
  if (f.enemy === 'asymptote' && f.mem.near) return ' That was it.';
  return '';
};

export function FightStage() {
  const r = shown.value!;
  const f = r.fight!;
  const def = foe(f);
  const [ref, box] = useSize<HTMLDivElement>();
  const out = playing.value || !currentPlay(r) ? null : next.value;
  const hide = secret(r);
  const total = out && !out.error && !hide ? out.damage * out.strikes : 0;
  const bite = nextBite(r);
  const p = paperOf(r.chapter);
  return (
    <main class={`stage fight tier-${f.tier}`} style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <Backdrop chapter={r.chapter} />
      <header class="caption">
        <div class="who">
          <h1>{ENEMIES[f.enemy]!.name}{f.tier === 'boss' && <small>Chapter test</small>}{f.tier === 'elite' && <small>Tricky</small>}</h1>
          <p key={trick.value} class={trick.value ? 'flash' : ''}>{def.quirk}{live(r)}</p>
        </div>
        <Corner />
      </header>
      <div class="arena" ref={ref} data-r="foe">
        {box.w > 0 && <Creature id={f.enemy} n={hp.value} max={f.max} w={box.w} h={box.h} mood={mood.value} worried={total >= f.hp && !out!.unsure} rubbed={!!f.mem.rubbed} hidden={hide} />}
      </div>
      <footer class="ground">
        <NumberLine n={hp.value} max={f.max} out={out} hide={f.enemy === 'x' && !f.mem.rubbed} fill={LOOKS[f.enemy]!.fill} perfect={!!out && total >= f.hp && isPerfect(f, f.hp, out.damage)} />
        <Btn kind="bite" silent onPress={endTurn} aria-label={bite ? `End the turn. It bites for ${bite}.` : 'End the turn. It won’t bite.'} data-title="End turn" data-tip={bite ? `It bites for ${bite} when your turn ends.` : 'It won’t bite this turn.'}>
          <span>{f.turn % 2 === 1 && !bite ? 'No bite' : bite ? 'Bites for' : 'No bite'} {bite > 0 && <b>{bite}</b>}</span><small>End turn</small>
        </Btn>
      </footer>
      <Tape />
      <Helper />
    </main>
  );
}

/** Its health on a number line, and the jump you are about to make. */
function NumberLine({ n, max, out, hide, fill, perfect }: { n: number; max: number; out: Outcome | null; hide: boolean; fill: string; perfect: boolean }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const pad = 14;
  const at = (v: number) => pad + (w - 2 * pad) * Math.max(-0.03, Math.min(1, v / max));
  const total = out && !out.error ? out.damage * out.strikes : 0;
  const here = at(n);
  const there = at(n - total);
  const lift = Math.min(17, 6 + Math.abs(here - there) * 0.14);
  return (
    <div class="line" ref={ref} role="img" aria-label={hide ? 'Its number is hidden' : `${full(n)} left of ${full(max)}`}>
      {w > 0 && (
        <svg width={w} height="46" aria-hidden="true">
          <path d={`M${pad - 8} 26H${w - pad + 8}`} class="axis" />
          {Array.from({ length: 21 }, (_, i) => <path key={i} d={`M${at((max * i) / 20)} ${i % 5 ? 23 : 19}v${i % 5 ? 6 : 14}`} class="tick" />)}
          {!hide && <path d={`M${at(0)} 26H${here}`} class="left" stroke={fill} />}
          {!hide && total !== 0 && (
            <g class={`jump ${perfect ? 'perfect' : total < 0 ? 'back' : ''}`}>
              <path d={`M${here} 24Q${(here + there) / 2} ${24 - lift * 2} ${there} 22`} />
              <path d={`M${there} 23l${total > 0 ? 7 : -7}-6M${there} 23l${total > 0 ? 8 : -8} 2`} />
            </g>
          )}
          {!hide && <circle cx={here} cy="26" r="6" class="dot" />}
          <text x={at(0)} y="44" text-anchor="middle">0</text>
          <text x={w - pad + 8} y="44" text-anchor="end">{hide ? '?' : short(max, 1e10)}</text>
        </svg>
      )}
    </div>
  );
}

/** What it printed: the last sums, and why they were worth what they were worth. */
export function Tape() {
  const lines = tape.value;
  if (!lines.length) return null;
  return (
    <button type="button" class={`tape ${playing.value ? 'out' : ''}`} aria-label="Paper tape: your last sums" onClick={() => { sound.print(); sheet.value = { k: 'tape' }; }}>
      <Lines last={5} />
    </button>
  );
}
export function Lines({ last }: { last: number }) {
  return (
    <span class="lines">
      {tape.value.slice(-last).map((l, i) => (
        <span class={`sum ${l.error ? 'err' : ''}`} key={tape.value.length - last + i}>
          <b>{l.sum} = {l.value}</b>
          {l.beats.map((b, j) => <span key={j}><i>{b.label}</i><i>{b.n}</i></span>)}
          {l.total && <u><i>× {l.mult}</i><i>{l.total}</i></u>}
        </span>
      ))}
    </span>
  );
}
export const chapterName = (c: number): string => CHAPTERS[(c - 1) % 6]!;
