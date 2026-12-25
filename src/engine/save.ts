// Runs and records as text. Anything that does not look right is thrown away rather than half-loaded.

import { EVENTS } from './content/events.ts';
import { ENEMIES } from './content/enemies.ts';
import { ITEMS } from './content/items.ts';
import { MODELS } from './content/models.ts';
import { OPS } from './content/operators.ts';
import { STICKERS } from './content/stickers.ts';
import { newMeta, type Meta } from './meta.ts';
import type { Run } from './types.ts';

export const packRun = (run: Run): string => JSON.stringify(run);

export function unpackRun(text: string | null): Run | null {
  if (!text) return null;
  try {
    const r = JSON.parse(text) as Run;
    const ok = r.v === 1 && MODELS[r.model] && r.pad.length === 12 && r.battery >= 0
      && r.ops.every((o) => OPS[o.id]) && r.stickers.every((s) => STICKERS[s.id]) && r.items.every((i) => ITEMS[i])
      && (!r.fight || ENEMIES[r.fight.enemy]) && (!r.event || EVENTS[r.event.id]?.pages[r.event.page])
      && [...r.doors, r.boss].every((d) => !d.enemy || ENEMIES[d.enemy]);
    return ok ? r : null;
  } catch {
    return null;
  }
}

export const packMeta = (m: Meta): string => JSON.stringify(m);

export function unpackMeta(text: string | null): Meta {
  if (!text) return newMeta();
  try {
    const m = JSON.parse(text) as Meta;
    return m.v === 1 ? { ...newMeta(), ...m } : newMeta();
  } catch {
    return newMeta();
  }
}
