// The calculator itself: the thing you hold, and everything stuck to it.

import { signal, type Signal } from '@preact/signals';
import {
  FINISH, ITEMS, OPS, STICKERS, currentPlay, digitAt, isPerfect, nextBite, statsOf, type FinishId, type Key, type Outcome, type Run,
} from '../engine/index.ts';
import { answer, cancel, padOpen, pressBack, pressClear, pressEquals, pressKey, pressOp, tapItem, tapSticker } from './act.ts';
import { ItemArt, StickerArt } from './art.tsx';
import { Btn, Pips, Tap } from './bits.tsx';
import { Lcd, Led } from './lcd.tsx';
import { battery, cents, playing } from './play.ts';
import { ask, model, next, secret, shown } from './state.ts';
import { glow } from './tips.ts';
import { short } from './words.ts';

const fits = (query: string): Signal<boolean> => {
  const m = matchMedia(query);
  const s = signal(m.matches);
  m.addEventListener('change', () => { s.value = m.matches; });
  return s;
};
/** There is room for the calculator beside the page, so it never has to tuck away. */
const wide = fits('(min-width: 860px), (min-width: 680px) and (max-height: 640px), (min-width: 560px) and (max-height: 520px)');
/** A small phone on its side: the = key has to be brief. */
const tight = fits('(max-width: 760px) and (max-height: 520px)');

export function Calc() {
  const r = shown.value!;
  const fight = r.phase === 'fight' || r.phase === 'lost';
  const what = ask.value?.what;
  const open = fight || padOpen.value || what === 'slot' || what === 'key' || what === 'op';
  return (
    <section class={`calc skin model-${r.model} ${open ? 'open' : 'shut'} ${fight ? 'fighting' : ''} ${ask.value ? `asking ask-${what}` : ''}`} data-r="calc" aria-label={`Your calculator: ${model.value.name}`}>
      <div class="solar" aria-hidden="true"><i /><i /><i /><i /></div>
      <Head r={r} />
      {ask.value && <div class="asking-for" role="status"><p>{ask.value.text}</p><Btn kind="small" onPress={cancel}>Never mind</Btn></div>}
      <Rack r={r} />
      <div class="deck"><div inert={!open && !wide.value}>
        <div class="screen"><Lcd /><Led /></div>
        <Pad r={r} />
      </div></div>
      {!fight && <button type="button" class="tuck" onClick={() => { padOpen.value = !padOpen.value; }}>{open ? 'Put the keys away' : 'Look at the keys'}</button>}
    </section>
  );
}

// ───────────────────────── battery and change

export function Gauge({ n, of, bite = 0 }: { n: number; of: number; bite?: number }) {
  const cells = 10;
  const on = Math.ceil((n / of) * cells);
  const after = Math.ceil((Math.max(0, n - bite) / of) * cells);
  return (
    <svg class={`gauge ${n <= of * 0.25 ? 'low' : n <= of * 0.5 ? 'mid' : ''}`} viewBox="0 0 74 26" aria-hidden="true">
      <rect x="1.5" y="1.5" width="64" height="23" rx="5" class="shell" />
      <path d="M67 8.5h3a2.5 2.5 0 012.5 2.5v4a2.5 2.5 0 01-2.5 2.5h-3z" class="nub" />
      {Array.from({ length: cells }, (_, i) => <rect key={i} x={5 + i * 5.7} y="5" width="4.5" height="16" rx="1" class={i < after ? 'on' : i < on ? 'on going' : ''} />)}
    </svg>
  );
}

function Head({ r }: { r: Run }) {
  const st = statsOf(r);
  const bite = r.phase === 'fight' ? nextBite(r) : 0;
  return (
    <header class="head">
      <span class="battery" data-r="battery" role="img" aria-label={`Battery ${battery.value} of ${st.maxBattery}`} data-title="Battery" data-tip={`${battery.value} of ${st.maxBattery}. At 0 the book closes.`}>
        <Gauge n={battery.value} of={st.maxBattery} bite={bite} /><b>{battery.value}</b>
      </span>
      <span class="brand"><b>{model.value.name}</b></span>
      <span class="cents" data-r="cents" role="img" aria-label={`${cents.value} cents`} data-title="Change" data-tip="For the school store.">
        <b>{cents.value}</b><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" /><path d="M15.5 9a4.6 4.6 0 100 6M12 5.5v13" /></svg>
      </span>
    </header>
  );
}

// ───────────────────────── stickers and pockets

function Rack({ r }: { r: Run }) {
  const st = statsOf(r);
  const what = ask.value?.what;
  return (
    <div class="rack">
      <div class="stickers">
        {Array.from({ length: Math.max(st.slots, r.stickers.length) }, (_, i) => {
          const s = r.stickers[i];
          if (!s) return <span key={`e${i}`} class="socket" />;
          const def = STICKERS[s.id]!;
          const off = !!r.fight?.mem[`off${s.uid}`];
          const now = def.now?.(s, r);
          return (
            <Tap key={s.uid} name={`sticker-${i}`} class={`socket has ${off ? 'off' : ''} ${what === 'sticker' ? 'pick' : ''}`} onPress={() => tapSticker(i)}
              aria-label={`${def.name}. ${def.text}${off ? ' Borrowed.' : ''}`} tipTitle={def.name} tip={`${def.text}${now ? ` ${now}` : ''}${off ? ' Borrowed until you win.' : ''}`}>
              <StickerArt id={s.id} />
              {def.now && <i class="count">{countOf(s.id, now!)}</i>}
            </Tap>
          );
        })}
      </div>
      <div class="pocket">
        {Array.from({ length: st.pocket }, (_, i) => {
          const id = r.items[i];
          if (!id) return <span key={i} class="slot" />;
          return (
            <Tap key={i} name={`item-${i}`} class={`slot has ${what === 'item' ? 'pick' : ''}`} onPress={() => tapItem(i)} aria-label={`${ITEMS[id]!.name}. ${ITEMS[id]!.text}`} tipTitle={ITEMS[id]!.name} tip={ITEMS[id]!.text}>
              <ItemArt id={id} />
            </Tap>
          );
        })}
      </div>
    </div>
  );
}
/** The number in "Now +12." or "4 left.", for the corner of the sticker. */
const countOf = (_id: string, now: string): string => (now === 'Next one!' ? '!' : /[+×]?[\d.]*\d/.exec(now)?.[0] ?? '');

// ───────────────────────── keys

export function Cap({ k, d = k.d }: { k: Pick<Key, 'd' | 'f'>; d?: number }) {
  if (k.f === 'blank') return <span class="face blank"><i>?</i></span>;
  if (k.f === 'twin') return <span class="face twin">{d}<i />{d}</span>;
  return <span class="face">{d}</span>;
}
const FINISH_NAME = (f: FinishId): string => (f === 'plain' ? '' : FINISH[f].name);

function KeyAt({ r, slot }: { r: Run; slot: number }) {
  const k = r.pad[slot];
  const what = ask.value?.what;
  const f = r.fight;
  const hint = glow.value === `key-${slot}` ? 'hint' : '';
  if (!k) {
    return what === 'slot'
      ? <Tap class="key gap pick" name={`key-${slot}`} onPress={() => answer(slot)} aria-label={`Empty slot ${slot + 1}`}><span class="face">+</span></Tap>
      : <span class="key gap" data-r={`key-${slot}`} />;
  }
  const d = f ? digitAt(r, slot) : k.d;
  const typed = !!f && [...(f.a?.slots ?? []), ...(f.b?.slots ?? [])].includes(slot);
  const lit = !f || f.lit.includes(slot);
  const jam = !!f?.jammed.includes(slot);
  const hex = !!f?.mem[`hex${slot}`];
  const bent = !!f && f.bent[slot] !== undefined && f.bent[slot] !== k.d;
  const state = jam ? 'jam' : typed && !lit ? 'typed' : lit ? 'lit' : f!.spent.includes(slot) ? 'spent' : 'wait';
  const tip = `${k.f === 'plain' ? (f ? 'A digit.' : 'Just a digit.') : FINISH[k.f].text}${jam ? ' Taken until the fight is over.' : hex ? ' Hexed: using it costs 6 battery.' : bent ? ` It was a ${k.d}.` : state === 'wait' ? ' Waiting for its turn.' : state === 'spent' ? ' Used. It comes back.' : ''}`;
  return (
    <Tap name={`key-${slot}`} onPress={() => pressKey(slot)} class={`key num ${k.f} ${state} ${hex ? 'hex' : ''} ${bent ? 'bent' : ''} ${hint} ${what === 'slot' || what === 'key' ? 'pick' : ''}`}
      aria-label={`${FINISH_NAME(k.f)} ${k.f === 'blank' ? 'key' : d}${state === 'lit' ? '' : state === 'typed' ? ', typed' : ', dark'}`} aria-disabled={!lit && !what} tipTitle={`${FINISH_NAME(k.f) || 'Plain'} ${k.f === 'blank' ? 'key' : d}`} tip={tip}>
      <Cap k={k} d={d} />
      {hex && <svg class="hexmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8.7 5v10L12 22l-8.7-5V7z" /></svg>}
      {jam && <span class="gone" aria-hidden="true" />}
    </Tap>
  );
}

function OpAt({ r, i }: { r: Run; i: number }) {
  const o = r.ops[i];
  if (!o) return <span class="key gap" />;
  const def = OPS[o.id];
  const f = r.fight;
  const out = f?.mem.out === i + 1;
  const on = f?.op === i;
  const what = ask.value?.what;
  return (
    <Tap name={`op-${i}`} onPress={() => pressOp(i)} class={`key op ${on ? 'on' : ''} ${out ? 'out' : ''} ${def.sym.length > 2 ? 'long' : ''} ${glow.value === `op-${i}` ? 'hint' : ''} ${what === 'op' ? 'pick' : ''}`}
      aria-label={`${def.name}${o.lv > 1 ? `, level ${o.lv}` : ''}${out ? ', out of order' : ''}`} tipTitle={`${def.name}${o.lv > 1 ? ` · level ${o.lv}` : ''}`} tip={`${def.text}${o.lv > 1 ? ` Its level adds +${3 * (o.lv - 1)} mult.` : ''}${out ? ' Out of order this turn.' : ''}`}>
      <span class="face">{def.sym}</span>
      <small>{o.lv > 1 ? `+${(def.plus ?? 0) + 3 * (o.lv - 1)} mult` : def.sub}</small>
      {out && <span class="gone" aria-hidden="true">out of order</span>}
    </Tap>
  );
}

/** What it says on the = key: what pressing it is going to do. */
export function verdict(r: Run, out: Outcome | null): { text: string; cls: string } {
  const f = r.fight;
  if (!f || !out) return { text: '', cls: '' };
  if (secret(r)) return { text: '?', cls: '' };
  if (out.error === 'overflow') return { text: 'Overflow!', cls: 'bad' };
  if (out.error) return { text: 'Error!', cls: 'bad' };
  if (out.trick === 'none' || out.damage === 0) return { text: 'Nothing', cls: 'bad' };
  if (out.damage < 0) return { text: `Heals it ${short(-out.damage, tight.value ? 1e4 : 1e6)}`, cls: 'bad' };
  const total = out.damage * out.strikes;
  const text = `${out.unsure ? '~' : ''}${short(total, tight.value ? 1e5 : 1e7)}`;
  if (out.unsure || total < f.hp) return { text, cls: '' };
  let hp = f.hp;
  for (let i = 1; i < out.strikes && hp > out.damage; i++) hp -= out.damage;
  return isPerfect(f, hp, out.damage) ? { text: tight.value ? 'Perfect!' : 'Perfect zero!', cls: 'perfect' } : { text: `${text} ✓`, cls: 'kill' };
}

function Pad({ r }: { r: Run }) {
  const f = r.fight;
  const st = statsOf(r);
  const says = verdict(r, playing.value ? null : next.value);
  const fight = r.phase === 'fight';
  const dirty = !!f && (!!f.a || !!f.b || f.op !== null);
  const wait = !!f && fight && f.eq > 0 && !currentPlay(r);
  return (
    <div class="pad">
      {[0, 1, 2, 3].map((row) => [0, 1, 2].map((c) => <KeyAt key={row * 3 + c} r={r} slot={row * 3 + c} />).concat(<OpAt key={`o${row}`} r={r} i={row} />))}
      {fight && (
        <>
          <Tap class="key util back" onPress={pressBack} aria-disabled={!dirty} aria-label="Undo one key" tipTitle="Undo" tip="Takes back the last key you pressed.">
            <svg viewBox="0 0 32 24" aria-hidden="true"><path d="M11 3h17a2 2 0 012 2v14a2 2 0 01-2 2H11L2 12zM15 8l8 8M23 8l-8 8" /></svg>
          </Tap>
          <Tap class="key util clear" name="clear" onPress={pressClear} aria-disabled={!f!.clears} aria-label={`Clear. ${f!.clears} left`} tipTitle={`C · ${f!.clears} left`} tip="Swaps the digits you’ve typed for new keys. If you haven’t typed any, swaps everything that’s lit.">
            <span class="face">C</span><Pips n={f!.clears} of={st.clears} />
          </Tap>
          <Tap class={`key eq ${says.cls} ${glow.value === 'equals' ? 'hint' : ''} ${wait ? 'idle' : ''}`} name="equals" onPress={pressEquals} aria-label={`Equals. ${says.text}. ${f!.eq} left this turn`} tipTitle={`= · ${f!.eq} left this turn`} tip="Works it out and hits. On its own it does the last bit again.">
            <Pips n={f!.eq} of={st.equals} /><span class="face">=</span><em aria-hidden="true" class={says.text.length > 9 ? 'long' : ''}>{says.text}</em>
          </Tap>
        </>
      )}
    </div>
  );
}
