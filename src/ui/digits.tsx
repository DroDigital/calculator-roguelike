// Seven segments, drawn. Cells are 11 wide and 18 tall.

const SEG = {
  a: 'M1.7 .4h6.6L6.6 2.3H3.4z',
  b: 'M8.9.8v7L8 8.6 7 7.6V2.7z',
  c: 'M8.9 10.2v7L7 15.3v-4.9l1-1z',
  d: 'M3.4 15.7h3.2l1.7 1.9H1.7z',
  e: 'M1.1 10.2l.9-.8 1 1v4.9l-1.9 1.9z',
  f: 'M1.1.8L3 2.7v4.9l-1 1-.9-.8z',
  g: 'M2.3 9l1-.95h3.4l1 .95-1 .95H3.3z',
} as const;
type Seg = keyof typeof SEG;
const ON: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  '-': 'g', E: 'afged', r: 'eg', o: 'cdeg', h: 'fegc', L: 'fed', ' ': '',
};
const path = (segs: string): string => [...segs].map((s) => SEG[s as Seg]).join('');
const PATHS = Object.fromEntries(Object.entries(ON).map(([k, v]) => [k, path(v)]));
const GHOST = path('abcdefg');

/** `text` right-aligned in `cells`. A dot shares the cell of the digit before it. `flip` turns the number upside down where it stands. */
export function Digits({ text, cells, commas = false, flip = false, cls = '' }: { text: string; cells: number; commas?: boolean; flip?: boolean; cls?: string }) {
  const chars: { c: string; dot: boolean }[] = [];
  for (const c of text) {
    if (c === '.' && chars.length) chars.at(-1)!.dot = true;
    else chars.push({ c, dot: false });
  }
  const n = Math.max(cells, chars.length);
  const mid = (n - chars.length / 2) * 11;
  return (
    <svg class={`seg ${cls}`} viewBox={`-.6 0 ${n * 11 + 1.2} 18`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <path key={i} class="ghost" d={GHOST} transform={`translate(${i * 11} 0) skewX(-5)`} />)}
      <g class="turn" style={{ transformOrigin: `${mid}px 9px`, transform: flip ? 'rotate(180deg)' : 'none' }}>
        {chars.map((x, i) => {
          const left = chars.length - 1 - i;
          return (
            <g key={left} transform={`translate(${(n - 1 - left) * 11} 0) skewX(-5)`}>
              <path d={PATHS[x.c] ?? ''} />
              {x.dot && <circle cx="10.6" cy="16.6" r="1.05" />}
              {commas && !flip && /\d/.test(x.c) && left > 0 && left % 3 === 0 && <path d="M10.2 15.8h1.5l-1.2 3h-.7z" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
