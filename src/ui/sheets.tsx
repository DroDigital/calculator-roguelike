// Everything that slides up over the page: what a thing does, the formula sheet, the number log, the settings.

import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import {
  ENEMIES, ENEMY_IDS, FAMOUS, FINISH, GRADES, ITEMS, OPS, OP_LEVEL, PATTERN, PATTERNS, STICKERS, STICKER_IDS, WORDS, patternValue, sellPrice, statsOf,
  type PatternId, type Run,
} from '../engine/index.ts';
import { get, moveKey, type as typeKey, useItem } from './act.ts';
import { ItemArt, StickerArt } from './art.tsx';
import { Btn } from './bits.tsx';
import { Creature } from './creature.tsx';
import { Digits } from './digits.tsx';
import { GoodArt, KeyArt, OpArt, RARITY, about } from './goods.tsx';
import { hush, sound } from './sound.ts';
import { send, tape } from './play.ts';
import { abandon, meta, screen, set, settings, sheet, shown, type Sheet } from './state.ts';
import { Lines } from './stage.tsx';
import { full, short } from './words.ts';

const close = (): void => { sound.tap(); sheet.value = null; };

export function Sheets() {
  const s = sheet.value;
  return s && <Panel key={s.k} s={s} />;
}

const TITLES: Partial<Record<Sheet['k'], string>> = { crib: 'Formula sheet', log: 'Number log', settings: 'Settings', quit: 'Give up this run?', tape: 'Paper tape', blank: 'Which digit?' };

function Panel({ s }: { s: Sheet }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => was?.isConnected && was.focus({ preventScroll: true });
  }, []);
  const title = TITLES[s.k];
  return (
    <div class="veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <section class={`panel p-${s.k} ${title ? '' : 'thing'}`} role="dialog" aria-modal="true" aria-label={title ?? 'Details'} tabIndex={-1} ref={ref}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return;
          const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not([disabled]), input')];
          const edge = e.shiftKey ? all[0] : all.at(-1);
          if (document.activeElement === edge || document.activeElement === ref.current && e.shiftKey) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
        }}>
        <button type="button" class="shut-it" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        {title && <h2>{title}</h2>}
        <Body s={s} />
      </section>
    </div>
  );
}

function Body({ s }: { s: Sheet }) {
  const r = shown.value;
  switch (s.k) {
    case 'settings': return <SettingsSheet r={r} />;
    case 'log': return <LogSheet />;
    case 'crib': return <Crib r={r} />;
    case 'quit': return (
      <>
        <p>The book closes here. Words and numbers you’ve found stay found.</p>
        <div class="row"><Btn kind="pale" onPress={() => { sheet.value = null; }}>Keep playing</Btn><Btn kind="danger" onPress={() => { abandon(); sheet.value = null; screen.value = 'title'; }}>Give up</Btn></div>
      </>
    );
    case 'tape': return tape.value.length ? <div class="long-tape"><Lines last={30} /></div> : <p class="none">Nothing printed yet. Every hit you make gets written down here, with the working.</p>;
    default: return r && <ThingSheet s={s} r={r} />;
  }
}

// ───────────────────────── one thing, up close

function Thing({ art, name, kind, rare, children }: { art: ComponentChildren; name: string; kind: string; rare?: number; children: ComponentChildren }) {
  return (
    <div class="up-close">
      <span class="art-box">{art}</span>
      <div><h2>{name}</h2><p class={`kind-of r${rare ?? ''}`}>{kind}</p>{children}</div>
    </div>
  );
}

function ThingSheet({ s, r }: { s: Sheet; r: Run }) {
  const fight = r.phase === 'fight';
  switch (s.k) {
    case 'sticker': {
      const it = r.stickers[s.i];
      if (!it) return null;
      const def = STICKERS[it.id]!;
      const now = def.now?.(it, r);
      const next = r.stickers[s.i + 1];
      const go = (d: number) => { if (!send({ t: 'shift', from: s.i, to: s.i + d })) { sound.tap(); sheet.value = { k: 'sticker', i: s.i + d }; } };
      return (
        <>
          <Thing art={<StickerArt id={it.id} />} name={def.name} kind={`${RARITY[def.rarity]} sticker`} rare={def.rarity}>
            <p>{def.text}</p>
            {now && <p class="now">{now}</p>}
            {it.id === 'carbon' && <p class="now">{next ? `Copying ${STICKERS[next.id]!.name}.` : 'Nothing to its right to copy.'}</p>}
            {r.fight?.mem[`off${it.uid}`] && <p class="now">Borrowed until you win.</p>}
          </Thing>
          <p class="hint-line">Stickers work left to right. Adding before multiplying is usually better.</p>
          <div class="row">
            <Btn kind="pale small" disabled={s.i === 0} onPress={() => go(-1)} aria-label="Move left">← Left</Btn>
            <Btn kind="pale small" disabled={s.i >= r.stickers.length - 1} onPress={() => go(1)} aria-label="Move right">Right →</Btn>
            {!fight && <Btn kind="small" onPress={() => { if (!send({ t: 'sell', i: s.i })) { sheet.value = null; sound.tear(); } }}>Sell for {sellPrice(it.id)}¢</Btn>}
          </div>
        </>
      );
    }
    case 'item': {
      const id = r.items[s.i];
      if (!id) return null;
      const def = ITEMS[id]!;
      const no = def.fight && !fight;
      return (
        <>
          <Thing art={<ItemArt id={id} />} name={def.name} kind="Item, used once"><p>{def.text}</p></Thing>
          <div class="row">
            <Btn kind="pale small" onPress={() => { if (!send({ t: 'drop', i: s.i })) { sheet.value = null; sound.dark(); } }}>Throw away</Btn>
            <Btn kind="main small" disabled={no} onPress={() => useItem(s.i)}>{no ? 'Save it for a fight' : 'Use it'}</Btn>
          </div>
        </>
      );
    }
    case 'key': {
      const k = r.pad[s.slot];
      if (!k) return null;
      return (
        <>
          <Thing art={<KeyArt d={k.d} f={k.f} />} name={k.f === 'plain' ? `${k.d}` : k.f === 'blank' ? 'Blank' : `${FINISH[k.f].name} ${k.d}`} kind="Key"><p>{FINISH[k.f].text}</p></Thing>
          <div class="row"><Btn kind="pale small" onPress={() => moveKey(s.slot)}>Move it</Btn></div>
        </>
      );
    }
    case 'op': {
      const o = r.ops[s.i];
      if (!o) return null;
      const def = OPS[o.id];
      return <Thing art={<OpArt id={o.id} />} name={def.name} kind={`Operator, level ${o.lv}`}><p>{def.text}</p>{o.lv > 1 && <p class="now">Its level adds +{OP_LEVEL * (o.lv - 1)} mult.</p>}</Thing>;
    }
    case 'good': {
      const a = about(s.good, r);
      const price = s.from === 'store' ? r.store?.shelves[s.i]?.price ?? 0 : 0;
      const poor = price > r.cents;
      return (
        <>
          <Thing art={<GoodArt g={s.good} />} name={a.name} kind={a.kind} rare={a.rare}><p>{a.text}</p></Thing>
          <div class="row"><Btn kind="main small" disabled={poor} onPress={() => get(s.from, s.i, s.good)}>{poor ? `${price}¢. You have ${r.cents}¢` : `Buy for ${price}¢`}</Btn></div>
        </>
      );
    }
    case 'blank': return (
      <div class="digits-row">
        {[7, 8, 9, 4, 5, 6, 1, 2, 3, 0].map((d) => (
          <button type="button" key={d} class="cap num plain" onClick={() => { sheet.value = null; typeKey(s.slot, d); }}><span class="face">{d}</span></button>
        ))}
      </div>
    );
    default: return null;
  }
}

// ───────────────────────── the formula sheet

const plain = { prime: 0, square: 0, cube: 0, mirror: 0, repeat: 0, stairs: 0, round: 0, pow2: 0, triangle: 0, fib: 0, word: 0, famous: 0 } satisfies Record<PatternId, number>;

function Crib({ r }: { r: Run | null }) {
  const lv = r?.levels ?? plain;
  const st = r && statsOf(r);
  return (
    <div class="crib">
      <p class="formula"><span>answer</span><i>×</i><span class="red">red number</span><i>=</i><span>damage</span></p>
      <p>The red number starts at 1 for every digit in the chain. Operators, patterns, keys and stickers add to it.</p>
      <ul>
        <li><b>=</b> works it out and hits. You get {st?.equals ?? 3} a turn. On its own it does the last bit again.</li>
        <li><b>+ − × ÷</b> after a finished sum also works it out and hits, then carries on from the answer.</li>
        <li><b>12 × =</b> uses the 12 twice.</li>
        <li><b>C</b> swaps the digits you’ve typed for new keys. If you haven’t typed any, it swaps the lot.</li>
        <li><b>Too long</b> for the display, or <b>÷ 0</b>, is an error: no hit, the turn ends, and it costs {r && r.grade >= 9 ? 20 : 10} battery.</li>
        <li><b>Below zero</b> gives the number its health back.</li>
        <li><b>Perfect zero:</b> finish a number with 1% or less to spare for 10 battery and 4¢.</li>
      </ul>
      <h3>Patterns</h3>
      <p>If the answer is one of these, the red number goes up.</p>
      <table>
        <tbody>
          {PATTERNS.map((id) => {
            const p = PATTERN[id];
            return (
              <tr key={id}>
                <th scope="row"><span class="lcd-tag">{p.lcd}</span></th>
                <td>{p.rule} <span class="eg">{p.examples}</span></td>
                <td class="plus">+{patternValue(id, lv[id])}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {r && (
        <>
          <h3>Your operators</h3>
          <table><tbody>{r.ops.map((o) => <tr key={o.id}><th scope="row"><OpArt id={o.id} /></th><td><b>{OPS[o.id].name}.</b> {OPS[o.id].text}</td><td class="plus">{o.lv > 1 ? `+${OP_LEVEL * (o.lv - 1)}` : ''}</td></tr>)}</tbody></table>
        </>
      )}
      <p class="hint-line keys">On a keyboard: digits, + − × ÷ or Q W E R, Enter for =, C to clear, Backspace to undo, End to end the turn.</p>
    </div>
  );
}

// ───────────────────────── everything you have found

const tab = signal<'words' | 'famous' | 'stickers' | 'numbers'>('words');
const zoom = signal<string | null>(null);

function LogSheet() {
  const m = meta.value;
  const t = tab.value;
  const words = [...new Map([...WORDS].map(([n, w]) => [w, n]))].filter(([w]) => m.words.includes(w)).sort();
  const famous = [...FAMOUS].filter(([n]) => m.famous.includes(n)).sort((a, b) => a[0] - b[0]);
  const TABS = [['words', 'Words', words.length, new Set(WORDS.values()).size], ['famous', 'Famous', famous.length, FAMOUS.size], ['stickers', 'Stickers', m.stickers.length, STICKER_IDS.length], ['numbers', 'Numbers', m.enemies.length, ENEMY_IDS.length]] as const;
  const big = zoom.value;
  return (
    <div class="log">
      <p class="totals"><span><b>{m.runs}</b> {m.runs === 1 ? 'run' : 'runs'}</span><span><b>{m.wins}</b> finished</span><span><b>{m.exact}</b> perfect {m.exact === 1 ? 'zero' : 'zeros'}</span>{m.best > 0 && <span>best hit <b>{short(m.best, 1e12)}</b></span>}</p>
      <div class="tabs" role="tablist">
        {TABS.map(([id, name, n, of]) => <button type="button" role="tab" key={id} aria-selected={t === id} class={t === id ? 'on' : ''} onClick={() => { sound.tap(); tab.value = id; zoom.value = null; }}>{name}<small>{n}/{of}</small></button>)}
      </div>
      {t === 'words' && (words.length
        ? <ul class="found words">{words.map(([w, n]) => <li key={n}><span class="mini-lcd"><Digits text={String(n)} cells={String(n).length} flip /></span><b>{w}</b><small>{n}</small></li>)}</ul>
        : <p class="none">Nothing yet. Some answers are words if you turn the calculator upside down.</p>)}
      {t === 'famous' && (famous.length
        ? <ul class="found famous">{famous.map(([n, why]) => <li key={n}><b>{full(n)}</b><span>{why}</span></li>)}</ul>
        : <p class="none">Nothing yet. Some numbers are famous. You’ll know them when you hit them.</p>)}
      {t === 'stickers' && (
        <>
          <ul class="found grid">{STICKER_IDS.map((id) => { const have = m.stickers.includes(id); return <li key={id}><button type="button" class={have ? '' : 'unseen'} disabled={!have} aria-label={have ? STICKERS[id]!.name : 'Not found yet'} aria-pressed={big === id} onClick={() => { sound.tap(); zoom.value = big === id ? null : id; }}><StickerArt id={id} /></button></li>; })}</ul>
          {big && STICKERS[big] ? <p class="zoom"><b>{STICKERS[big].name}.</b> {STICKERS[big].text}</p> : <p class="zoom">Tap one to read it.</p>}
        </>
      )}
      {t === 'numbers' && (
        <>
          <ul class="found grid beasts">{ENEMY_IDS.map((id) => { const have = m.enemies.includes(id); return <li key={id}><button type="button" class={have ? '' : 'unseen'} disabled={!have} aria-label={have ? ENEMIES[id]!.name : 'Not met yet'} aria-pressed={big === id} onClick={() => { sound.tap(); zoom.value = big === id ? null : id; }}>{have ? <Creature id={id} n={id === 'x' ? 0 : 10} max={10} w={86} h={74} still /> : <span>?</span>}</button></li>; })}</ul>
          {big && ENEMIES[big] ? <p class="zoom"><b>{ENEMIES[big].name}.</b> {ENEMIES[big].line} {ENEMIES[big].quirk}</p> : <p class="zoom">Tap one to read about it.</p>}
        </>
      )}
    </div>
  );
}

// ───────────────────────── settings

function Slider({ label, value, onInput }: { label: string; value: number; onInput: (v: number) => void }) {
  return <label class="slider"><span>{label}</span><input type="range" min="0" max="1" step="0.05" value={value} style={{ '--v': `${value * 100}%` }} onInput={(e) => onInput(Number(e.currentTarget.value))} onChange={() => sound.coin()} /></label>;
}
function Switch({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return <button type="button" class="switch" role="switch" aria-checked={on} onClick={() => { sound.tap(); onPress(); }}><span>{label}</span><i class={on ? 'on' : ''} /></button>;
}

function SettingsSheet({ r }: { r: Run | null }) {
  const s = settings.value;
  const inside = screen.value === 'game' && r;
  return (
    <div class="settings">
      <Slider label="Sounds" value={s.sound} onInput={(v) => set({ sound: v })} />
      <Slider label="Music" value={s.music} onInput={(v) => { set({ music: v }); if (!v) hush(); }} />
      <Switch label="Faster hits" on={s.speed === 2} onPress={() => set({ speed: s.speed === 2 ? 1 : 2 })} />
      <Switch label="Less movement" on={s.calm} onPress={() => set({ calm: !s.calm })} />
      <Btn kind="pale" onPress={() => { sheet.value = { k: 'log' }; }}>Number log</Btn>
      {inside && (
        <>
          <p class="hint-line">{r.daily ? 'Homework' : `Seed ${r.seed}`} · {GRADES[r.grade - 1]!.name}. The game saves itself.</p>
          <div class="row">
            {r.phase !== 'lost' && r.phase !== 'won' && <Btn kind="plain" onPress={() => { sheet.value = { k: 'quit' }; }}>Give up this run</Btn>}
            <Btn onPress={() => { sheet.value = null; screen.value = 'title'; }}>Back to the cover</Btn>
          </div>
        </>
      )}
    </div>
  );
}
