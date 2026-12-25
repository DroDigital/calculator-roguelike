// A word problem. Read it, then pick (a), (b) or (c).

import { EVENTS, optionsOf, pageText } from '../../engine/index.ts';
import { choose } from '../act.ts';
import { paperOf } from '../backdrop.tsx';
import { Btn } from '../bits.tsx';
import { Scene } from '../scenes.tsx';
import { Helper } from '../stage.tsx';
import { ask, shown, truth } from '../state.ts';
import { Running } from './doors.tsx';

export function EventPage() {
  const r = shown.value!;
  const e = r.event!;
  const p = paperOf(r.chapter);
  const opts = optionsOf(r);
  const x = { run: r, data: e.data, ev: [] };
  return (
    <main class="stage page problem" style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <div class="scroll">
        <Running r={r} />
        <article class="question">
          <h1>{EVENTS[e.id]!.title}</h1>
          <Scene id={e.id} page={e.page} data={e.data} />
          <p class="text" key={e.page + pageText(r)}>{pageText(r)}</p>
          {opts.length === 0
            ? <Btn kind="main wide" onPress={() => choose(0)}>{truth()?.reward ? 'Let’s see' : 'Turn the page'}</Btn>
            : (
              <ol class={ask.value ? 'waiting' : ''}>
                {opts.map((o, i) => {
                  const no = o.need && !o.need(x);
                  return (
                    <li key={o.label}>
                      <button type="button" disabled={no} onClick={() => choose(i)}>
                        <i class="letter">{'abcd'[i]}</i><span><b>{o.label}</b>{o.hint && <small>{o.hint}</small>}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
        </article>
      </div>
      <Helper />
    </main>
  );
}
