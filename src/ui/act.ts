// What a tap means. Some things need a second tap to say where; this asks for it.

import { effect, signal } from '@preact/signals';
import {
  FINISH, ITEMS, OPS, STICKERS, digitAt, optionsOf, statsOf, type Good, type Refusal, type Run,
} from '../engine/index.ts';
import { move } from './fx.ts';
import { refuse, send } from './play.ts';
import { sound } from './sound.ts';
import { ask, settings, sheet, shown, truth, type Ask } from './state.ts';
import { tips } from './tips.ts';

/** On a phone the keypad tucks away between fights, until somebody wants to look at it. */
export const padOpen = signal(false);
let byHand = false;
let tuck: ReturnType<typeof setTimeout> | undefined;
export function openPad(on: boolean): void {
  clearTimeout(tuck);
  tuck = undefined;
  padOpen.value = byHand = on;
}
/** Something on it has changed: leave it out long enough to be seen. */
function glimpse(): void {
  clearTimeout(tuck);
  padOpen.value = true;
  tuck = setTimeout(() => { tuck = undefined; padOpen.value = byHand; }, 1400 / settings.value.speed);
}
let page = '';
effect(() => {
  const p = shown.value?.phase ?? '';
  if (p === page) return;
  page = p;
  byHand = false;
  if (!tuck) padOpen.value = false;
});

const run = (): Run => truth()!;
const please = (a: Ask): void => { sheet.value = null; ask.value = a; tips(); };
export function cancel(): void { ask.value = null; tips(); }
/** Something was tapped while we were asking for it. */
export function answer(at: number): void {
  const a = ask.value;
  if (!a) return;
  const why = a.then(at);
  if (why) { if (why !== 'none') refuse(why); return; }
  if (a.what === 'key' || a.what === 'slot' || a.what === 'op') glimpse();
  if (ask.value === a) ask.value = null;
}

// ───────────────────────── the calculator

export function pressKey(slot: number): void {
  if (ask.value) { if (ask.value.what === 'slot' || (ask.value.what === 'key' && run().pad[slot])) answer(slot); return; }
  const r = run();
  const key = r.pad[slot];
  if (!key) return;
  if (r.phase !== 'fight') { sound.open(); sheet.value = { k: 'key', slot }; return; }
  if (key.f === 'blank' && r.fight!.lit.includes(slot) && r.fight!.eq > 0) { sound.open(); sheet.value = { k: 'blank', slot }; return; }
  type(slot);
}
export function type(slot: number, as?: number): Refusal | null {
  const d = as ?? digitAt(run(), slot);
  const why = send({ t: 'digit', slot, as });
  if (why) return why;
  sound.key(d);
  move(`key-${slot}`, 'press');
  move('lcd-main', 'press', 0.6);
  return null;
}
export function pressOp(i: number): void {
  if (ask.value) { if (ask.value.what === 'op') answer(i); return; }
  const r = run();
  if (!r.ops[i]) return;
  if (r.phase !== 'fight') { sound.open(); sheet.value = { k: 'op', i }; return; }
  if (!send({ t: 'op', i })) { sound.op(); move(`op-${i}`, 'press'); }
}
export function pressEquals(): void { if (!ask.value && run().phase === 'fight') send({ t: 'equals' }); }
export function pressBack(): void { if (!ask.value && run().phase === 'fight' && !send({ t: 'back' }, true)) sound.dark(); }
export function pressClear(): void { if (!ask.value && run().phase === 'fight') send({ t: 'clear' }); }
export function endTurn(): void { if (!ask.value && run().phase === 'fight') send({ t: 'end' }); }

export function tapSticker(i: number): void {
  if (ask.value) { if (ask.value.what === 'sticker') answer(i); return; }
  sound.open();
  sheet.value = { k: 'sticker', i };
}
export function tapItem(i: number): void {
  if (ask.value) { if (ask.value.what === 'item') answer(i); return; }
  sound.open();
  sheet.value = { k: 'item', i };
}

export function useItem(i: number): void {
  const def = ITEMS[run().items[i]!]!;
  sheet.value = null;
  if (def.target) { please({ what: 'key', text: `${def.name}: which key?`, then: (at) => send({ t: 'item', i, at }) }); return; }
  if (!send({ t: 'item', i })) sound.tear();
}

// ───────────────────────── getting things

export const nameOf = (g: Good): string => {
  switch (g.k) {
    case 'sticker': return STICKERS[g.id]!.name;
    case 'item': return ITEMS[g.id]!.name;
    case 'op': return OPS[g.id].name;
    case 'key': return g.f === 'plain' ? `Plain ${g.d}` : g.f === 'blank' ? 'Blank key' : `${FINISH[g.f].name} ${g.d}`;
    case 'card': return 'Flash card';
  }
};

/** Take a reward or buy something, asking where it goes if that matters. */
export function get(from: 'store' | 'reward', i: number, g: Good): void {
  const go = (at?: number) => send(from === 'store' ? { t: 'buy', i, at } : { t: 'take', i, at });
  const r = run();
  if (from === 'store' && r.cents < r.store!.shelves[i]!.price) { sheet.value = null; refuse('poor'); return; }
  const n = nameOf(g);
  if (g.k === 'key') {
    please({ what: 'slot', text: r.pad.includes(null) ? `Where does the ${n} go? A gap, or on top of another key.` : `Which key does the ${n} replace?`, then: go });
    return;
  }
  if (g.k === 'op' && r.ops.length >= 4 && !r.ops.some((o) => o.id === g.id)) {
    please({ what: 'op', text: `Which operator does ${n} replace?`, then: go });
    return;
  }
  if (g.k === 'sticker' && r.stickers.length >= statsOf(r).slots) { please({ what: 'sticker', text: `No room. Which sticker comes off for ${n}? It gets sold.`, then: go }); return; }
  if (g.k === 'item' && r.items.length >= statsOf(r).pocket) { please({ what: 'item', text: `Your pockets are full. What do you leave behind for the ${n}?`, then: go }); return; }
  sheet.value = null;
  if (!go()) { if (g.k === 'sticker') sound.tear(); else sound.stamp(); }
}

export function choose(i: number): void {
  const o = optionsOf(run())[i];
  if (o?.target === 'key') { please({ what: 'key', text: `${o.label}: which key?`, then: (at) => send({ t: 'choose', i, at }) }); return; }
  if (o?.target === 'sticker') { please({ what: 'sticker', text: `${o.label}: which sticker?`, then: (at) => send({ t: 'choose', i, at }) }); return; }
  send({ t: 'choose', i });
}
export function popKey(): void {
  please({ what: 'key', text: 'Which key comes off? It won’t go back on.', then: (at) => send({ t: 'pop', at }) });
}
export function moveKey(from: number): void {
  please({ what: 'slot', text: 'Where to? They’ll swap places.', then: (at) => { const why = send({ t: 'move', from, to: at }); if (!why) sound.op(); return why; } });
}
