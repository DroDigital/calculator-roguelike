// Pictures, lettering and animations are data too. These keep them in step with the rules.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_IDS, EVENTS, EVENT_IDS, ITEM_IDS, STICKER_IDS } from '../src/engine/index.ts';
import { ItemArt, StickerArt } from '../src/ui/art.tsx';
import { LOOKS } from '../src/ui/looks.ts';
import { Scene } from '../src/ui/scenes.tsx';

const read = (f: string) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
const css = ['style.css', 'pages.css', 'sheets.css', 'cover.css'].map(read).join('\n');
const drawn = (art: { props: object }) => (art.props as { children?: unknown }).children;

describe('pictures', () => {
  it.each(STICKER_IDS)('sticker: %s', (id) => { expect(drawn(StickerArt({ id }))).toBeTruthy(); });
  it.each(ITEM_IDS)('item: %s', (id) => { expect(drawn(ItemArt({ id }))).toBeTruthy(); });
  it.each(EVENT_IDS)('word problem: %s', (id) => {
    for (const page of Object.keys(EVENTS[id]!.pages)) expect(drawn(Scene({ id, page, data: {} })), page).toBeTruthy();
  });
  it('gives every number a body, in lettering we ship', () => {
    const fonts = read('fonts/fonts.css');
    for (const id of ENEMY_IDS) {
      expect(LOOKS[id], id).toBeTruthy();
      expect(fonts, id).toContain(LOOKS[id]!.font);
    }
  });
});

describe('animations', () => {
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!);
  it('never share a name: the later one would quietly win', () => {
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it('all exist', () => {
    const word = /^(?:none|both|forwards|backwards|infinite|alternate|reverse|alternate-reverse|normal|linear|ease|ease-in|ease-out|ease-in-out|paused|running|inherit|!important)$/;
    const used = [...css.matchAll(/animation(?:-name)?:\s*([^;}]+)/g)]
      .flatMap((m) => m[1]!.replace(/\([^)]*\)/g, '').split(','))
      .flatMap((one) => one.trim().split(/\s+/).filter((t) => /^[a-z!][\w-]*$/i.test(t) && !word.test(t) && !/^(?:cubic-bezier|steps|var|calc)$/.test(t)));
    expect(used.length).toBeGreaterThan(20);
    expect([...new Set(used)].filter((n) => !names.includes(n))).toEqual([]);
  });
});
