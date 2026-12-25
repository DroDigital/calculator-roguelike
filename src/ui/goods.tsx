// Things you can own: what they look like and what to say about them.

import { FINISH, ITEMS, OPS, OP_LEVEL, PATTERN, STICKERS, patternValue, type FinishId, type Good, type OpId, type PatternId, type Run } from '../engine/index.ts';
import { ItemArt, StickerArt } from './art.tsx';
import { Cap } from './calc.tsx';

export const KeyArt = ({ d, f }: { d: number; f: FinishId }) => <span class={`cap num ${f}`} aria-hidden="true"><Cap k={{ d, f }} /></span>;
export const OpArt = ({ id }: { id: OpId }) => <span class={`cap op ${OPS[id].sym.length > 2 ? 'long' : ''}`} aria-hidden="true"><span class="face">{OPS[id].sym}</span></span>;

const EXAMPLE: Record<PatternId, string> = {
  prime: '97', square: '144', cube: '125', mirror: '989', repeat: '333', stairs: '456', round: '700', pow2: '512', triangle: '55', fib: '89', word: '7738', famous: '404',
};
export const CardArt = ({ id }: { id: PatternId }) => (
  <span class="flashcard" aria-hidden="true"><b class={id === 'word' ? 'flipped' : ''}>{EXAMPLE[id]}</b><small>{PATTERN[id].name}</small></span>
);

export function GoodArt({ g }: { g: Good }) {
  switch (g.k) {
    case 'sticker': return <StickerArt id={g.id} />;
    case 'item': return <ItemArt id={g.id} />;
    case 'key': return <KeyArt d={g.d} f={g.f} />;
    case 'op': return <OpArt id={g.id} />;
    case 'card': return <CardArt id={g.id} />;
  }
}

export const RARITY = ['Common', 'Uncommon', 'Rare'] as const;
export function about(g: Good, r: Run): { name: string; kind: string; text: string; rare?: number } {
  switch (g.k) {
    case 'sticker': { const s = STICKERS[g.id]!; return { name: s.name, kind: `${RARITY[s.rarity]} sticker`, text: s.text, rare: s.rarity }; }
    case 'item': return { name: ITEMS[g.id]!.name, kind: 'Item, used once', text: ITEMS[g.id]!.text };
    case 'key': return { name: g.f === 'plain' ? `${g.d}` : g.f === 'blank' ? 'Blank' : `${FINISH[g.f].name} ${g.d}`, kind: 'Key', text: FINISH[g.f].text };
    case 'op': {
      const def = OPS[g.id];
      const own = r.ops.find((o) => o.id === g.id);
      return own
        ? { name: `${def.name} ${def.sym}`, kind: `Operator, level ${own.lv} → ${own.lv + 1}`, text: `${def.sym} hits get another +${OP_LEVEL} mult.` }
        : { name: `${def.name} ${def.sym}`, kind: 'Operator', text: def.text };
    }
    case 'card': {
      const p = PATTERN[g.id];
      const lv = r.levels[g.id];
      return { name: p.card, kind: 'Flash card', text: `${p.name.toUpperCase()} goes from +${patternValue(g.id, lv)} to +${patternValue(g.id, lv + 1)}. ${p.rule}` };
    }
  }
}

/** What a door is offering, in a word. */
export const KIND: Record<string, string> = { sticker: 'Sticker', key: 'Key', op: 'Operator', card: 'Flash card', item: 'Item' };
export function KindIcon({ kind }: { kind: string }) {
  const s = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linejoin': 'round' as const, 'stroke-linecap': 'round' as const };
  return (
    <svg class="kind" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'sticker' && <path d="M12 3a9 9 0 109 9c-6 1-10-3-9-9zM12 3c1 5 4 8 9 9" {...s} />}
      {kind === 'key' && <><rect x="4" y="4" width="16" height="13" rx="3" {...s} /><path d="M5 20.5h14" {...s} /></>}
      {kind === 'op' && <><path d="M4 12h16M12 4v16" {...s} stroke-width="3" /></>}
      {kind === 'card' && <><path d="M4 8l12-4 4 12-12 4z" {...s} /></>}
      {kind === 'item' && <><path d="M5 9h14l-1.5 11h-11zM9 9V7a3 3 0 016 0v2" {...s} /></>}
    </svg>
  );
}
