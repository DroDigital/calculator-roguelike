// Pictures, lettering and animations are data too. These keep them in step with the rules.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMIES, ENEMY_IDS, EVENTS, EVENT_IDS, ITEM_IDS, newRun, STICKER_IDS, type Run } from '../src/engine/index.ts';
import { ItemArt, StickerArt } from '../src/ui/art.tsx';
import { paperOf } from '../src/ui/backdrop.tsx';
import { LOOKS } from '../src/ui/looks.ts';
import { Scene } from '../src/ui/scenes.tsx';
import { full, report, stack } from '../src/ui/words.ts';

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
  it('paints every number so that it can be seen on its own pages', () => {
    const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);
    const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
    for (const id of ENEMY_IDS) {
      const { fill, ink, thin } = LOOKS[id]!;
      for (const c of ENEMIES[id]!.chapters) {
        const page = contrast(fill, paperOf(c).bg);
        // An outline will do instead, for those that have one.
        expect(thin ? page : Math.max(page, contrast(fill, ink)), `${id} in chapter ${c}`).toBeGreaterThan(3);
      }
    }
  });
  it('breaks a long number at its commas, widest at the bottom', () => {
    expect(stack(full(120405837273), 2)).toEqual(['120,405,', '837,273']);
    expect(stack(full(9723623), 2)).toEqual(['9,', '723,623']);
    expect(stack(full(1e18), 3)).toEqual(['1,000,', '000,000,', '000,000,000']);
    expect(stack(full(72), 3)).toEqual(['72']);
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

describe('a result to send to a friend', () => {
  const over = (o: Partial<Run>, log: Partial<Run['log']> = {}, seed = 'homework 2026-12-05', daily = true): string[] => {
    const r = Object.assign(newRun({ seed, daily }), { phase: 'lost' }, o);
    Object.assign(r.log, log);
    return report(r, 'C').split('\n');
  };

  it('says which homework it was, how far it went and what stopped it', () => {
    expect(over({ chapter: 4 }, { killer: 'pirate', fights: 14, best: 48_221_000 })).toEqual([
      'Carry the One, homework for 5 December', 'Summa 3, grade 1', '🟩🟩🟩🟥⬜⬜',
      'Mark: C. Stopped by Pi Rate in chapter 4.', '14 numbers beaten, biggest hit 48,221,000.',
    ]);
  });
  it('gives the seed of an ordinary run, so that a friend can try the same one', () => {
    expect(over({}, {}, '48213377', false)[0]).toBe('Carry the One, seed 48213377');
  });
  it('has six squares however it ended', () => {
    const squares = (o: Partial<Run>) => over(o)[2];
    expect(squares({ chapter: 1 })).toBe('🟥⬜⬜⬜⬜⬜');
    expect(squares({ chapter: 6 })).toBe('🟩🟩🟩🟩🟩🟥');
    expect(squares({ chapter: 6, phase: 'won' })).toBe('🟩🟩🟩🟩🟩🟩');
    expect(squares({ chapter: 9, endless: true })).toBe('🟩🟩🟩🟩🟩🟩');
  });
  it('copes with nothing beaten, one beaten, giving up and going on past the end', () => {
    expect(over({ chapter: 1 }).slice(3)).toEqual(['Mark: C. Reached chapter 1.', '0 numbers beaten.']);
    expect(over({ chapter: 1 }, { fights: 1, best: 99 })[4]).toBe('1 number beaten, biggest hit 99.');
    expect(over({ chapter: 9, endless: true }, { killer: 'pirate' })[3]).toBe('Mark: C. Stopped by Pi Rate in chapter 9 of 6.');
    expect(over({ chapter: 6, phase: 'won' })[3]).toBe('Mark: C. Finished the book!');
  });
});
