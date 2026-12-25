// The receipt: what that was worth, and something to take home.

import { statsOf } from '../../engine/index.ts';
import { get } from '../act.ts';
import { Backdrop, paperOf } from '../backdrop.tsx';
import { Btn } from '../bits.tsx';
import { GoodArt, about } from '../goods.tsx';
import { send } from '../play.ts';
import { Helper } from '../stage.tsx';
import { ask, shown } from '../state.ts';
import { Running } from './doors.tsx';

export function RewardPage() {
  const r = shown.value!;
  const w = r.reward!;
  const p = paperOf(r.chapter);
  const total = w.lines.reduce((n, l) => n + l.cents, 0);
  const one = w.picks.length === 1;
  return (
    <main class="stage page" style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <Backdrop chapter={r.chapter} />
      <div class="scroll">
        <Running r={r} />
        <section class={`receipt ${ask.value ? 'waiting' : ''}`}>
          {w.lines.length > 0 && (
            <div class="till">
              {w.lines.map((l, i) => <p key={i}><span>{l.label}</span><i /><b>{l.cents}¢</b></p>)}
              {w.lines.length > 1 && <p class="sum"><span>Total</span><i /><b>{total}¢</b></p>}
            </div>
          )}
          {w.digit && <p class="grew">{r.endless ? 'Your display grows with you.' : `Passed. Your display gets a digit longer: ${statsOf(r).digits + 1}.`}</p>}
          {w.picks.length > 0 && <h2>{one ? 'For you' : 'Take one'}</h2>}
          <div class="picks">
            {w.picks.map((g, i) => {
              const a = about(g, r);
              return (
                <article class="pick-row" key={i}>
                  <span class="art-box"><GoodArt g={g} /></span>
                  <div><h3>{a.name}</h3><p class={`kind-of r${a.rare ?? ''}`}>{a.kind}</p><p>{a.text}</p></div>
                  <Btn kind="small" onPress={() => get('reward', i, g)} aria-label={`Take ${a.name}`}>Take</Btn>
                </article>
              );
            })}
          </div>
          <Btn kind={w.picks.length ? 'plain' : 'main wide'} onPress={() => send({ t: 'skip' })}>{w.picks.length ? 'No thanks. Keep 2¢ instead.' : 'Carry on'}</Btn>
        </section>
      </div>
      <Helper />
    </main>
  );
}
