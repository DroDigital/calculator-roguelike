// Small parts used all over.

import type { ComponentChildren, JSX, RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sound } from './sound.ts';

/** The size of an element, kept up to date. */
export function useSize<T extends HTMLElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, set] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => { const w = el.clientWidth; const h = el.clientHeight; set((s) => (s.w === w && s.h === h ? s : { w, h })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

type Press = Omit<JSX.IntrinsicElements['button'], 'onClick' | 'onPointerDown' | 'ref'> & { onPress: () => void; name?: string; tipTitle?: string; tip?: string; children?: ComponentChildren };

// A key acts the moment it is touched, so by the time the finger lifts something new may be lying under it: a sheet that
// has just opened, or the next page. That must not take the click for its own, so the click that ends a key press is
// dropped here, wherever it lands.
const spent = new Map<number, ReturnType<typeof setTimeout> | 0>(); // pointers that have acted, and once lifted, when to forget them
const forget = (id: number): void => { clearTimeout(spent.get(id)); spent.delete(id); };
const lifted = (e: PointerEvent): void => { if (spent.has(e.pointerId)) spent.set(e.pointerId, setTimeout(() => spent.delete(e.pointerId), 400)); };
addEventListener('pointerdown', (e) => { for (const [id, timer] of [...spent]) if (timer || id === e.pointerId) forget(id); }, true);
addEventListener('pointerup', lifted, true);
addEventListener('pointercancel', lifted, true);
addEventListener('click', (e) => {
  const [id] = spent.keys();
  if (id === undefined) return;
  forget(id);
  e.stopPropagation();
  e.preventDefault();
}, true);

/** A button that acts the moment it is touched, like a real key. Keyboards and screen readers still get their click. */
export function Tap({ onPress, name, tipTitle, tip, children, ...rest }: Press) {
  return (
    <button
      type="button"
      {...rest}
      data-r={name}
      data-title={tipTitle}
      data-tip={tip}
      onPointerDown={(e) => { if (e.button !== 0) return; spent.set(e.pointerId, 0); onPress(); }}
      onClick={() => onPress()}
    >
      {children}
    </button>
  );
}

/** An ordinary button: waits for the finger to come up, so you can scroll past it. */
export function Btn({ onPress, children, kind = '', silent = false, name, ...rest }: Omit<JSX.IntrinsicElements['button'], 'onClick' | 'ref'> & { onPress: () => void; kind?: string; silent?: boolean; name?: string }) {
  return <button type="button" {...rest} data-r={name} class={`btn ${kind} ${rest.class ?? ''}`} onClick={() => { if (!silent) sound.tap(); onPress(); }}>{children}</button>;
}

export const Pips = ({ n, of, cls = '' }: { n: number; of: number; cls?: string }) => (
  <span class={`pips ${cls}`} aria-hidden="true">{Array.from({ length: Math.max(n, of) }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
);
