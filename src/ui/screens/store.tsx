// The school store. 99 is behind the counter.

import { signal } from '@preact/signals';
import { HEAL_FOR_SALE, cut, statsOf, type Good, type Run } from '../../engine/index.ts';
import { popKey } from '../act.ts';
import { paperOf } from '../backdrop.tsx';
import { Btn } from '../bits.tsx';
import { Shopkeeper } from '../creature.tsx';
import { GoodArt, about } from '../goods.tsx';
import { refuse, send } from '../play.ts';
import { sound } from '../sound.ts';
import { Helper } from '../stage.tsx';
import { sheet, shown } from '../state.ts';
import { Running } from './doors.tsx';

const CHAT = [
  'Take your time. We close at 3:59.', 'Everything’s 1¢ less than you’d think.', 'I’m basically a hundred.', 'No refunds. Nine out of nine dentists agree.',
  'You break it, you buy it. You divide it, you buy it twice.', 'Pencils are out the back.', 'I round up.', 'That one’s nearly new.',
];
const said = signal(0);
const next = (): void => { said.value = (said.value + 1) % CHAT.length; };

const Price = ({ n, poor }: { n: number; poor: boolean }) => <span class={`price ${poor ? 'poor' : ''}`}>{n}¢</span>;

export function StorePage() {
  const r = shown.value!;
  const s = r.store!;
  const p = paperOf(r.chapter);
  const act = (a: Parameters<typeof send>[0]) => { if (!send(a)) next(); };
  const heal = cut(r, s.battery);
  const pop = cut(r, s.pop);
  const again = cut(r, s.restock);
  const full = r.battery >= statsOf(r).maxBattery;
  return (
    <main class="stage page store" style={{ '--on': p.on, '--bg': p.bg, '--deep': p.deep }}>
      <div class="scroll">
        <Running r={r} />
        <div class="counter">
          <button type="button" class="keeper" onClick={() => { sound.tap(); next(); }} aria-label="99, the shopkeeper"><Shopkeeper h={92} /></button>
          <p class="bubble" key={said.value}>{CHAT[(said.value + r.chapter * 3) % CHAT.length]}</p>
        </div>
        <div class="shelves">
          {s.shelves.map((x, i) => {
            const a = about(x.good, r);
            return x.sold
              ? <span class="peg sold" key={i}><span>Sold</span></span>
              : (
                <button type="button" class="peg" key={i} onClick={() => { sound.open(); sheet.value = { k: 'good', good: x.good as Good, i, from: 'store' }; }} aria-label={`${a.name}, ${a.kind}, ${x.price} cents`}>
                  <span class="art-box"><GoodArt g={x.good} /></span><Price n={x.price} poor={r.cents < x.price} />
                </button>
              );
          })}
        </div>
        <div class="services">
          <Service label={`Recharge ${HEAL_FOR_SALE}`} n={heal} r={r} off={full} onPress={() => (full ? refuse('cant') : act({ t: 'recharge' }))} />
          <Service label="Pop a key off" n={pop} r={r} onPress={() => (r.cents < pop ? refuse('poor') : popKey())} />
          <Service label="New stock" n={again} r={r} onPress={() => { act({ t: 'restock' }); }} />
        </div>
        <Btn kind="main wide" onPress={() => send({ t: 'leave' })}>Back to class</Btn>
      </div>
      <Helper />
    </main>
  );
}

const Service = ({ label, n, r, off = false, onPress }: { label: string; n: number; r: Run; off?: boolean; onPress: () => void }) => (
  <button type="button" class={`service ${off ? 'off' : ''}`} onClick={onPress}><span>{label}</span><Price n={n} poor={r.cents < n} /></button>
);
