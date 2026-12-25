// What each number looks like: a typeface, a colour, and whatever it is wearing.

import type { Face } from './fonts/faces.ts';

export type Eyes = 'pair' | 'one' | 'big' | 'sleepy' | 'cross' | 'shifty' | 'three' | 'twins' | 'shades' | 'glasses' | 'monocle' | 'mask' | 'mad' | 'lashes';
export type Hat =
  | 'fries' | 'antenna' | 'level' | 'paper' | 'cloth' | 'ears' | 'warden' | 'crest' | 'fedora' | 'cowboy' | 'mohawk' | 'bell' | 'steam' | 'propeller'
  | 'nurse' | 'beret' | 'pirate' | 'topper' | 'hair' | 'visor' | 'witch' | 'headband' | 'pencil' | 'fez' | 'general' | 'plaster' | 'helm' | 'bows' | 'spikes'
  | 'roof' | 'beacon' | 'mirror' | 'halo' | 'twigs';
export interface Look {
  font: Face;
  fill: string;
  /** outline, limbs and features */
  ink: string;
  /** a typeface made of lines, with no room for an outline */
  thin?: boolean;
  eyes: Eyes;
  brow?: 'angry' | 'flat' | 'posh';
  hat?: Hat;
  /** the hat's own colour */
  felt?: string;
  arms?: 'hips' | 'up' | 'wave' | 'down' | 'scales' | 'shield' | 'bag';
  legs?: 'shoes' | 'table' | 'wheels' | 'many' | 'boots';
  shoe?: string;
  lash?: boolean;
  tash?: boolean;
  bow?: string;
  beak?: string;
  skew?: number;
  jumble?: number;
  /** a crack down the middle */
  split?: boolean;
  /** smaller than its number deserves */
  size?: number;
  ghost?: boolean;
  ring?: boolean;
  motion: 'bob' | 'float' | 'sway' | 'jitter' | 'still' | 'hop';
}

const INK = '#1d1b1a';

export const LOOKS: Record<string, Look> = {
  // 1 · tomato
  fry: { font: 'sniglet', fill: '#ffd23f', ink: INK, eyes: 'big', hat: 'fries', arms: 'wave', legs: 'shoes', shoe: '#ffffff', motion: 'hop' },
  oddball: { font: 'chango', fill: '#7fe0b5', ink: INK, eyes: 'one', hat: 'antenna', arms: 'down', legs: 'shoes', shoe: '#ffd23f', motion: 'sway' },
  even: { font: 'rubik-mono-one', fill: '#9ad7f5', ink: INK, eyes: 'sleepy', hat: 'level', arms: 'hips', legs: 'shoes', shoe: '#1d3b8b', motion: 'still' },
  plusone: { font: 'limelight', fill: '#ffc2d4', ink: INK, eyes: 'lashes', bow: '#1d1b1a', arms: 'wave', legs: 'shoes', shoe: '#7a1f3d', motion: 'sway' },
  takeaway: { font: 'lobster', fill: '#fff6e4', ink: INK, eyes: 'pair', hat: 'paper', arms: 'bag', legs: 'shoes', shoe: '#ffd23f', motion: 'bob' },
  table: { font: 'ultra', fill: '#d9a066', ink: '#3b1f0f', eyes: 'sleepy', hat: 'cloth', legs: 'table', motion: 'still' },
  // 2 · cobalt
  hippo: { font: 'modak', fill: '#c6b7f2', ink: '#2b1f45', eyes: 'pair', hat: 'ears', felt: '#c6b7f2', legs: 'many', shoe: '#8f7bd0', motion: 'bob' },
  perry: { font: 'righteous', fill: '#dde3ea', ink: INK, eyes: 'pair', brow: 'flat', hat: 'warden', felt: '#22304f', arms: 'hips', legs: 'boots', motion: 'still' },
  bus: { font: 'bungee', fill: '#f0402f', ink: INK, eyes: 'big', legs: 'wheels', motion: 'jitter' },
  acute: { font: 'shrikhand', fill: '#ff8fb8', ink: '#4a0f2a', eyes: 'lashes', bow: '#ffd23f', arms: 'up', legs: 'shoes', shoe: '#ffffff', motion: 'hop' },
  obtuse: { font: 'rammetto-one', fill: '#e07a4b', ink: '#3b1408', eyes: 'cross', arms: 'down', legs: 'shoes', shoe: '#ffd23f', motion: 'sway' },
  polly: { font: 'bagel-fat-one', fill: '#57d07c', ink: '#0c3320', eyes: 'pair', hat: 'crest', beak: '#ffb02e', legs: 'many', shoe: '#ffb02e', motion: 'hop' },
  // 3 · mustard
  variable: { font: 'playfair-display', fill: '#fffdf6', ink: INK, eyes: 'shifty', hat: 'fedora', felt: '#5b3a8c', arms: 'hips', legs: 'shoes', shoe: '#5b3a8c', skew: -8, motion: 'sway' },
  imaginary: { font: 'londrina-shadow', fill: '#5b3a8c', ink: '#5b3a8c', thin: true, eyes: 'pair', arms: 'wave', ghost: true, motion: 'float' },
  slope: { font: 'faster-one', fill: '#1c1446', ink: '#1c1446', thin: true, eyes: 'big', arms: 'up', skew: 0, legs: 'many', shoe: '#ffffff', motion: 'jitter' },
  like: { font: 'gravitas-one', fill: '#9b6be0', ink: '#26104a', eyes: 'twins', arms: 'hips', legs: 'shoes', shoe: '#ffffff', motion: 'sway' },
  // 4 · pink
  outlier: { font: 'rye', fill: '#f2b56b', ink: '#3b1408', eyes: 'mask', hat: 'cowboy', felt: '#8a4b2a', arms: 'hips', legs: 'boots', motion: 'still' },
  deviant: { font: 'permanent-marker', fill: '#1d1b1a', ink: '#fff6e4', eyes: 'pair', brow: 'angry', hat: 'mohawk', felt: '#3ad6a0', arms: 'up', legs: 'boots', motion: 'jitter' },
  bell: { font: 'alfa-slab-one', fill: '#ffc933', ink: '#5a3400', eyes: 'pair', hat: 'bell', felt: '#ffc933', arms: 'down', legs: 'shoes', shoe: '#5a3400', motion: 'sway' },
  pie: { font: 'bagel-fat-one', fill: '#e9a25b', ink: '#5a1f12', eyes: 'sleepy', hat: 'steam', legs: 'shoes', shoe: '#b3203a', arms: 'hips', motion: 'bob' },
  // 5 · teal
  tangent: { font: 'frijole', fill: '#ff9a3c', ink: '#3b1408', eyes: 'mad', hat: 'propeller', arms: 'wave', legs: 'shoes', shoe: '#ffffff', jumble: 9, motion: 'jitter' },
  hospital: { font: 'abril-fatface', fill: '#ffffff', ink: '#12324a', eyes: 'pair', hat: 'nurse', arms: 'hips', legs: 'shoes', shoe: '#ffffff', motion: 'bob' },
  integral: { font: 'gravitas-one', fill: '#ffe08a', ink: '#3a2a05', eyes: 'monocle', brow: 'posh', hat: 'beret', felt: '#c2283a', arms: 'down', legs: 'shoes', shoe: '#c2283a', motion: 'sway' },
  tiny: { font: 'press-start-2p', fill: '#ffffff', ink: INK, eyes: 'big', arms: 'wave', legs: 'shoes', shoe: '#ff7aa8', size: 0.55, motion: 'hop' },
  gap: { font: 'black-ops-one', fill: '#ffd400', ink: INK, eyes: 'pair', brow: 'flat', arms: 'down', legs: 'boots', split: true, motion: 'still' },
  // 6 · black
  suspect: { font: 'special-elite', fill: '#f4f1e8', ink: '#5e5a52', eyes: 'shifty', hat: 'fedora', felt: '#7a6a52', arms: 'up', legs: 'shoes', shoe: '#7a6a52', motion: 'still' },
  pirate: { font: 'pirata-one', fill: '#fff6e4', ink: '#7a1f24', eyes: 'pair', brow: 'angry', hat: 'pirate', arms: 'hips', legs: 'boots', motion: 'sway' },
  googol: { font: 'bowlby-one', fill: '#9a6bff', ink: '#efe6ff', eyes: 'pair', hat: 'topper', felt: '#efe6ff', legs: 'many', shoe: '#efe6ff', motion: 'bob' },
  irrational: { font: 'butcherman', fill: '#b8f23a', ink: '#1c3a05', eyes: 'mad', hat: 'hair', felt: '#ff7aa8', arms: 'up', legs: 'shoes', shoe: '#ff7aa8', jumble: 5, motion: 'jitter' },
  // the hard ones
  borrower: { font: 'fascinate', fill: '#8c2f5e', ink: '#fff1f6', eyes: 'mask', arms: 'bag', legs: 'shoes', shoe: '#fff1f6', motion: 'sway' },
  bean: { font: 'special-elite', fill: '#fff6e4', ink: '#33443a', eyes: 'glasses', hat: 'visor', arms: 'down', legs: 'shoes', shoe: '#33443a', motion: 'still' },
  hexagon: { font: 'creepster', fill: '#7fdc5a', ink: '#173507', eyes: 'pair', brow: 'angry', hat: 'witch', felt: '#46307a', arms: 'up', legs: 'shoes', shoe: '#46307a', motion: 'float' },
  lowest: { font: 'orbitron', fill: '#c3ccb0', ink: '#23291f', eyes: 'sleepy', brow: 'flat', hat: 'headband', arms: 'down', legs: 'boots', motion: 'still' },
  margin: { font: 'rubik-wet-paint', fill: '#d7263d', ink: '#fff6e4', eyes: 'pair', brow: 'posh', hat: 'pencil', arms: 'hips', legs: 'shoes', shoe: '#fff6e4', motion: 'jitter' },
  asymptote: { font: 'monoton', fill: '#fff6e4', ink: '#ff7a4d', thin: true, eyes: 'sleepy', hat: 'fez', arms: 'down', legs: 'shoes', shoe: '#ff7a4d', motion: 'float' },
  perfect: { font: 'limelight', fill: '#fff1c9', ink: '#4a3510', eyes: 'monocle', brow: 'posh', hat: 'topper', felt: '#1d1b1a', bow: '#c2283a', arms: 'hips', legs: 'shoes', shoe: '#1d1b1a', motion: 'still' },
  // chapter tests
  pemdas: { font: 'black-ops-one', fill: '#a9b665', ink: '#20260e', eyes: 'pair', brow: 'angry', hat: 'general', felt: '#4d5a2a', tash: true, arms: 'hips', legs: 'boots', motion: 'still' },
  remainder: { font: 'alfa-slab-one', fill: '#2c4a9a', ink: '#fff6e4', eyes: 'sleepy', hat: 'plaster', arms: 'down', legs: 'shoes', shoe: '#fff6e4', motion: 'sway' },
  cumference: { font: 'unifrakturcook', fill: '#e8ecf2', ink: '#1b2340', eyes: 'pair', brow: 'posh', hat: 'helm', arms: 'shield', legs: 'boots', motion: 'bob' },
  symmetry: { font: 'righteous', fill: '#ffd9e8', ink: '#5a1140', eyes: 'lashes', hat: 'bows', felt: '#ff4f8b', arms: 'up', legs: 'shoes', shoe: '#ff4f8b', motion: 'sway' },
  x: { font: 'playfair-display', fill: '#1d1b1a', ink: '#fff6e4', eyes: 'shades', arms: 'hips', legs: 'shoes', shoe: '#c2283a', motion: 'still' },
  balance: { font: 'ultra', fill: '#2447c6', ink: '#fff6e4', eyes: 'pair', brow: 'flat', arms: 'scales', legs: 'shoes', shoe: '#fff6e4', motion: 'sway' },
  mean: { font: 'climate-crisis', fill: '#e0322b', ink: '#3a0507', eyes: 'pair', brow: 'angry', hat: 'spikes', felt: '#3a0507', arms: 'hips', legs: 'boots', motion: 'still' },
  house: { font: 'ewert', fill: '#4a0f2f', ink: '#ffd23f', thin: true, eyes: 'pair', brow: 'posh', hat: 'roof', felt: '#4a0f2f', arms: 'hips', legs: 'shoes', shoe: '#4a0f2f', motion: 'still' },
  limit: { font: 'bungee', fill: '#ffffff', ink: '#c2181f', eyes: 'pair', brow: 'flat', hat: 'beacon', arms: 'up', legs: 'boots', motion: 'still' },
  derivative: { font: 'abril-fatface', fill: '#cfe8ff', ink: '#0d2a3d', eyes: 'glasses', hat: 'mirror', arms: 'hips', legs: 'shoes', shoe: '#ffffff', motion: 'sway' },
  nought: { font: 'rubik-mono-one', fill: '#ffffff', ink: '#17161a', eyes: 'big', ring: true, motion: 'float' },
};

/** The one you are carrying. */
export const ONE = { fill: '#fff6e4', ink: '#1d1b1a', shoe: '#ff5a1f' };
