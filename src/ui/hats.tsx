// Hats and props. Each is drawn with its bottom edge at y = 0 and its middle at x = 0, for a head about 60 wide.

import type { JSX } from 'preact';
import type { Hat } from './looks.ts';

type Draw = (felt: string, ink: string, w: number) => JSX.Element;
const s = (ink: string, w = 3.5) => ({ stroke: ink, 'stroke-width': w, 'stroke-linejoin': 'round' as const, 'stroke-linecap': 'round' as const });
const line = (ink: string, w = 3.5) => ({ ...s(ink, w), fill: 'none' });

/** Hats that go on the end of the number, not over the eyes. */
export const ASIDE: Partial<Record<Hat, number>> = { plaster: 0.86, pencil: 0.9, steam: 0.5, level: 0.5, cloth: 0.5, roof: 0.5 };

export const HATS: Record<Hat, Draw> = {
  fries: (_, ink) => <g {...s(ink, 3)} fill="#ffe27a">
    <path d="M-20 2l-7-32 9-2 5 33zM-8 2l-2-42h9l1 42zM3 2l3-37 9 1-4 36zM13 2l10-29 8 3-10 28z" />
    <path d="M-27-4h56l-6 17h-44z" fill="#fff" /><path d="M-15-4l2 17h8v-17zM5-4v17h8l2-17z" fill="#e8432e" stroke="none" /></g>,
  antenna: (_, ink) => <g><path d="M0 4C2-14-6-20-1-34" {...line(ink, 4)} /><circle cx="-1" cy="-38" r="8" fill="#ff7aa8" {...s(ink)} /></g>,
  level: (_, ink) => <g transform="translate(0 -24)"><rect x="-44" y="-9" width="88" height="17" rx="4" fill="#ffd23f" {...s(ink)} /><rect x="-15" y="-6" width="30" height="11" rx="5.5" fill="#dff7c0" {...s(ink, 2.5)} /><circle class="bubble" r="4" cy="-.5" fill="#fff" {...s(ink, 1.6)} /></g>,
  paper: (_, ink) => <g {...s(ink)}><path d="M-34 0l7-22 27-6 27 6 7 22z" fill="#fff" /><path d="M-32-7h64l2 7h-68z" fill="#e8432e" /></g>,
  cloth: (_, ink, w) => <g {...s(ink, 3)} transform="translate(0 6)"><path d={`M${-w / 2 - 8} -8h${w + 16}v18l-9 9-9-9-9 9-9-9H${-w / 2 + 28}l-9 9-9-9-9 9-9-9z`} fill="#fff6e4" /><path d={`M${-w / 2 - 6} 1h${w + 12}`} stroke="#e8432e" stroke-width="4" /></g>,
  ears: (f, ink) => <g {...s(ink)} fill={f}><ellipse cx="-34" cy="-4" rx="10" ry="12" transform="rotate(-24 -34 -4)" /><ellipse cx="34" cy="-4" rx="10" ry="12" transform="rotate(24 34 -4)" /><circle cx="-34" cy="-3" r="4" fill="#f59ac0" stroke="none" /><circle cx="34" cy="-3" r="4" fill="#f59ac0" stroke="none" /></g>,
  warden: (f, ink) => <g {...s(ink)}><path d="M-31-6c-10-20 4-27 31-27s41 7 31 27z" fill={f} /><path d="M-30-6h60v8h-60z" fill="#ffd23f" /><path d="M-22 2h44l-5 8h-34z" fill={ink} /><circle cy="-18" r="5" fill="#ffd23f" /></g>,
  crest: (_, ink) => <g {...s(ink, 3)}><path d="M-3 3c-22-6-24-26-17-38 2 12 9 14 12 18-3-10 1-20 9-25-2 10 3 16 6 22 1-8 7-13 14-14-4 10-2 26-13 37z" fill="#ffd23f" /></g>,
  fedora: (f, ink) => <g {...s(ink)}><path d="M-23-5c-2-22 2-31 12-31 5 0 7 4 11 4s7-4 12-4c9 0 12 10 11 31z" fill={f} /><path d="M-23-12h46v8h-46z" fill={ink} /><path d="M-43-3c20 7 66 7 86 0 0 7-20 11-43 11S-43 4-43-3z" fill={f} /></g>,
  cowboy: (f, ink) => <g {...s(ink)}><path d="M-22-4c0-20 3-34 12-34 5 0 6 5 10 5s5-5 10-5c9 0 12 14 12 34z" fill={f} /><path d="M-22-11h44v7h-44z" fill="#ffd23f" /><path d="M-52-13c4 9 14 12 30 9h44c16 3 26 0 30-9 4 15-14 22-52 22s-56-7-52-22z" fill={f} /></g>,
  mohawk: (f, ink) => <path d="M-22 4l-9-24 13 8-2-25 12 15 5-27 9 26 11-19-1 24 12-9-8 27z" fill={f} {...s(ink, 3)} />,
  bell: (f, ink) => <g {...s(ink)}><path d="M-9-28a9 9 0 0118 0" fill="none" stroke-width="5" /><path d="M-36 4c9-7 8-32 36-32S27-3 36 4z" fill={f} /><path d="M-22-6c3-8 6-14 14-16" stroke="#fff3c4" {...{ fill: 'none' }} stroke-width="4" /></g>,
  steam: (_, ink) => <g {...line(ink, 4)} opacity=".75" class="steam"><path d="M-26-6c-8-9 8-14 0-24" /><path d="M0-9c-8-9 8-14 0-24" /><path d="M26-6c-8-9 8-14 0-24" /></g>,
  propeller: (_, ink) => <g {...s(ink)}><path d="M-27 0c0-18 10-26 27-26S27-18 27 0z" fill="#e8432e" /><path d="M-9 0c-1-14 3-24 9-26 6 2 10 12 9 26z" fill="#ffd23f" /><path d="M0-26v-7" /><g class="spin" transform="translate(0 -34)"><ellipse cx="-14" rx="14" ry="4.5" fill="#4fc3f7" /><ellipse cx="14" rx="14" ry="4.5" fill="#4fc3f7" /></g></g>,
  nurse: (_, ink) => <g {...s(ink)}><path d="M-32 0l-6-25q38-13 76 0l-6 25z" fill="#fff" /><path d="M-6-24v18M6-24v18M-6-15h12" {...line('#2f9e5f', 5)} /></g>,
  beret: (f, ink) => <g {...s(ink)}><path d="M-25 1c-20-6-17-26 10-28 30-2 49 12 38 24-4 5-10 5-17 4z" fill={f} /><path d="M3-27l4-8" stroke-width="5" /></g>,
  pirate: (_, ink) => <g {...s(ink)}><path d="M-49-1c4-22 24-22 27-35 14-7 30-7 44 0 3 13 23 13 27 35-28-9-70-9-98 0z" fill="#26222b" /><path d="M-11-22h22M-6-22c1 9-1 12-4 15M6-22c-1 9-1 14 4 14" {...line('#fff6e4', 4.5)} /></g>,
  topper: (f, ink) => <g {...s(ink)}><path d="M-20-3l-3-40h46l-3 40z" fill={f} /><path d="M-20.5-12h41v9h-41z" fill="#c2283a" /><path d="M-35-3h70v7h-70z" fill={f} /></g>,
  hair: (f, ink) => <path d="M-30 6l-16-11 14-2-15-17 19 6-5-23 16 15 5-26 11 22 15-18 0 22 20-9-11 18 17 1-18 13z" fill={f} {...s(ink, 3)} />,
  visor: (_, ink) => <g {...s(ink)}><path d="M-30-7c4-12 56-12 60 0z" fill="#fff6e4" /><path d="M-31-7h62c12 5 15 11 14 15-18-7-72-7-90 0-1-4 2-10 14-15z" fill="#3fae6b" opacity=".92" /></g>,
  witch: (f, ink) => <g {...s(ink)}><path d="M-23-3C-16-30-8-48 12-60c-3 12 2 12 9 17-10 1-7 24 2 40z" fill={f} /><path d="M-21-10c14 4 30 4 43 0l2 8c-15 4-33 4-47 0z" fill="#ff9a3c" /><path d="M-46 1c22-8 70-8 92 0-22 9-70 9-92 0z" fill={f} /></g>,
  headband: (_, ink) => <g {...s(ink, 3)}><path d="M-37-8h74v11h-74z" fill="#e8432e" /><path d="M37-6l17-7-2 10 7 6-20-2z" fill="#e8432e" /></g>,
  pencil: (_, ink) => <g {...s(ink, 3)} transform="rotate(28)"><path d="M-6-42H6V4H-6z" fill="#ffd23f" /><path d="M-6 4H6L0 17z" fill="#f3d9b5" /><path d="M-6-51H6v9H-6z" fill="#ff9db8" /></g>,
  fez: (_, ink) => <g {...s(ink)}><path d="M-20 0l5-28h30l5 28z" fill="#c2283a" /><path d="M0-28c12-3 20 0 24 10v7" {...line('#ffd23f', 3.5)} /></g>,
  general: (f, ink) => <g {...s(ink)}><path d="M-37-9c-10-16-2-31 37-31s47 15 37 31z" fill={f} /><path d="M-32-11h64v9h-64z" fill="#c2283a" /><path d="M-27-2h54c1 8-7 11-27 11S-28 6-27-2z" fill={ink} /><path d="M0-35l3.5 7 7.5 1-5.5 5 1.3 7.500L0-18l-6.8 3.5 1.3-7.5-5.5-5 7.5-1z" fill="#ffd23f" stroke-width="2" /></g>,
  plaster: (_, ink) => <g transform="translate(0 30) rotate(-32)" {...s(ink, 3)}><rect x="-26" y="-9" width="52" height="18" rx="9" fill="#f7cfa5" /><rect x="-9" y="-9" width="18" height="18" fill="#fde9d2" /><path d="M-4-3h0M4-3h0M-4 3h0M4 3h0" stroke-width="3" /></g>,
  helm: (_, ink) => <g {...s(ink)}><path d="M-28 2c-3-28 8-41 28-41S31-26 28 2z" fill="#aab4c4" /><path d="M-3-39H4V2H-3z" fill="#dfe5ee" /><path d="M2-39C2-55 16-60 32-54 24-50 24-44 14-40z" fill="#e8432e" /><path d="M-31-4h62v8h-62z" fill="#dfe5ee" /></g>,
  bows: (f, ink, w) => <g {...s(ink, 3)} fill={f}>{[-1, 1].map((k) => <g key={k} transform={`translate(${k * Math.min(w * 0.36, 90)} 0) rotate(${k * 12})`}><path d="M0-3L-19-14v22zM0-3L19-14v22z" /><circle cy="-3" r="5.5" /></g>)}</g>,
  spikes: (f, ink) => <g {...s(ink, 3)} fill={f}><path d="M-34 2l3-21 11 13 4-24 11 19L0-39l5 28 11-19 4 24 11-13 3 21z" /></g>,
  roof: (f, _ink, w) => <g transform="translate(0 -8)"><path d={`M${w * 0.24} -36v-24h18v34z`} fill="#e8432e" {...s('#ffd23f', 3)} /><path d={`M${-w / 2 - 16} 0L0 -54 ${w / 2 + 16} 0z`} fill={f} {...s('#ffd23f', 4)} /><circle cy="-21" r="10" fill="#ffd23f" /><path d="M0-27l5 6-5 6-5-6z" fill={f} /></g>,
  beacon: (_, ink) => <g {...s(ink)}><path d="M-13-4c-1-18 3-26 13-26S14-22 13-4z" fill="#ffb02e" class="flash" /><path d="M-20-4h40v8h-40z" fill="#33363d" /></g>,
  mirror: (_, ink) => <g {...s(ink, 3)}><path d="M-34-4h68v8h-68z" fill="#33363d" /><circle cy="-8" r="14" fill="#f4f8fb" /><circle cy="-8" r="4.5" fill="#33363d" /><path d="M-8-13c2-4 5-5 8-5" stroke="#9fc4d8" fill="none" /></g>,
  halo: (_, ink) => <ellipse cy="-16" rx="26" ry="7" fill="none" stroke="#ffd23f" stroke-width="6" style={{ filter: `drop-shadow(0 0 0 ${ink})` }} />,
  twigs: (_, ink) => <g {...line(ink, 4)}><path d="M-12 3l-9-28M-17-12l-10-6M12 3l9-28M17-12l10-6" /></g>,
};
