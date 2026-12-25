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
/** A button that acts the moment it is touched, like a real key. Keyboards and screen readers still get their click. */
export function Tap({ onPress, name, tipTitle, tip, children, ...rest }: Press) {
  const down = useRef(0);
  return (
    <button
      type="button"
      {...rest}
      data-r={name}
      data-title={tipTitle}
      data-tip={tip}
      onPointerDown={(e) => { if (e.button !== 0) return; down.current = performance.now(); onPress(); }}
      onClick={() => { if (performance.now() - down.current > 900) onPress(); down.current = 0; }}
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
