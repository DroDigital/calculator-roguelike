import { heal, makeKey, pay } from '../core.ts';
import { drag, draw, type Refusal } from '../fight.ts';
import { solve, writeOut } from '../solver.ts';
import type { Ev, Fight, Run } from '../types.ts';
import { foe } from './enemies.ts';

export interface ItemDef {
  id: string;
  name: string;
  text: string;
  price: number;
  /** only any use in a fight */
  fight?: boolean;
  /** has to be pointed at a key */
  target?: boolean;
  use: (x: Use) => Refusal | null;
}
interface Use { run: Run; f: Fight; ev: Ev[]; slot: number }

const LIST: ItemDef[] = [
  { id: 'eraser', name: 'Eraser', price: 4, fight: true, text: 'Rubs out the number’s trick, and everything it has done to your keys.',
    use: ({ f, ev }) => {
      if (f.mem.rubbed) return 'cant';
      for (const k of Object.keys(f.mem)) if (/^(out|digit|hex|off)/.test(k)) delete f.mem[k];
      f.mem.rubbed = 1;
      f.bent = {};
      f.spent.push(...f.jammed);
      f.jammed = [];
      f.atk = Math.round(f.mem.atk! * drag(f.turn));
      ev.push({ t: 'quirk', text: 'Rubbed out.' });
      return null;
    } },
  { id: 'coffee', name: 'Coffee', price: 3, fight: true, text: '2 more calculations this turn.', use: ({ f }) => { f.eq += 2; return null; } },
  { id: 'pen', name: 'Red Pen', price: 4, fight: true, text: 'Your next hit: ×3 mult.', use: ({ f }) => { if (f.mem.pen) return 'cant'; f.mem.pen = 1; return null; } },
  { id: 'cheat', name: 'Cheat Sheet', price: 3, fight: true, text: 'Writes out the best thing you can do this turn.',
    use: ({ run, f }) => {
      const line = solve(run, { beam: 40, care: 0 });
      if (!line) return 'cant';
      f.note = writeOut(run, line);
      return null;
    } },
  { id: 'stapler', name: 'Stapler', price: 4, fight: true, text: 'The number can’t bite this turn.', use: ({ f }) => { if (f.stunned) return 'cant'; f.stunned = true; return null; } },
  { id: 'clip', name: 'Paper Clip', price: 3, fight: true, text: 'Your chain carries over to the next turn. Once.', use: ({ f }) => { if (f.mem.clip) return 'cant'; f.mem.clip = 1; return null; } },
  { id: 'band', name: 'Rubber Band', price: 3, fight: true, text: 'Lights up every key you have used this turn again.',
    use: ({ run, f, ev }) => {
      const back = [...new Set(f.trail.turnKeys)].filter((s) => run.pad[s] && !f.lit.includes(s) && !f.jammed.includes(s));
      if (!back.length) return 'cant';
      f.spent = f.spent.filter((s) => !back.includes(s));
      f.bag = f.bag.filter((s) => !back.includes(s));
      f.lit.push(...back);
      ev.push({ t: 'draw', slots: back });
      return null;
    } },
  { id: 'torch', name: 'Night Light', price: 3, fight: true, text: 'Lights up 3 more keys.',
    use: ({ run, f, ev }) => { if (!f.bag.length && !f.spent.length) return 'cant'; draw(run, 3, ev); return null; } },
  { id: 'pass', name: 'Hall Pass', price: 3, fight: true, text: 'Leave this fight. No reward. Not valid during tests.',
    use: ({ f, ev }) => { if (f.tier === 'boss') return 'boss'; f.over = true; f.mem.left = 1; ev.push({ t: 'say', text: `${foe(f).name} didn’t even notice.` }); return null; } },
  { id: 'aaa', name: 'AAA Battery', price: 4, text: 'Recharge 25.', use: ({ run, ev }) => { const n = run.battery; heal(run, 25, ev); return run.battery > n ? null : 'cant'; } },
  { id: 'lunch', name: 'Lunch Money', price: 3, text: 'Pays 7¢.', use: ({ run, ev }) => { pay(run, 7, ev); return null; } },
  { id: 'marker', name: 'Highlighter', price: 3, target: true, text: 'Paints a key neon.', use: ({ run, slot }) => paint(run, slot, 'neon') },
  { id: 'white', name: 'Correction Fluid', price: 5, target: true, text: 'Makes a key blank. A blank key can be any digit.', use: ({ run, slot }) => paint(run, slot, 'blank') },
  { id: 'pencil', name: 'Pencil', price: 2, target: true, text: 'Adds 1 to a key, for good. 9 goes round to 0.',
    use: ({ run, slot }) => { const k = run.pad[slot]; if (!k) return 'none'; k.d = (k.d + 1) % 10; if (run.fight) delete run.fight.bent[slot]; return null; } },
  { id: 'scissors', name: 'Scissors', price: 2, target: true, text: 'Cuts a key off your calculator.',
    use: ({ run, slot }) => {
      if (!run.pad[slot]) return 'none';
      if (run.pad.filter(Boolean).length <= 4) return 'cant';
      run.pad[slot] = null;
      if (!run.fight?.over && run.fight) for (const list of ['lit', 'bag', 'spent', 'jammed'] as const) run.fight[list] = run.fight[list].filter((s) => s !== slot);
      return null;
    } },
  { id: 'copy', name: 'Photocopy', price: 4, target: true, text: 'Copies a key into an empty slot.',
    use: ({ run, slot, ev }) => {
      const k = run.pad[slot];
      const gap = run.pad.indexOf(null);
      if (!k) return 'none';
      if (gap < 0) return 'full';
      run.pad[gap] = makeKey(run, k.d, k.f);
      if (run.phase === 'fight') { run.fight!.lit.push(gap); ev.push({ t: 'draw', slots: [gap] }); }
      return null;
    } },
];

function paint(run: Run, slot: number, f: 'neon' | 'blank'): Refusal | null {
  const k = run.pad[slot];
  if (!k) return 'none';
  if (k.f === f) return 'cant';
  k.f = f;
  return null;
}

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(LIST.map((i) => [i.id, i]));
export const ITEM_IDS = LIST.map((i) => i.id);
