// The textbook page behind everything: one flat colour per chapter, and big simple shapes.

export interface Paper { bg: string; deep: string; a: string; b: string; light: string; on: string }
export const PAPER: Paper[] = [
  { bg: '#e8432e', deep: '#c9321f', a: '#ffc73a', b: '#1d1b1a', light: '#fff6e4', on: '#fffaf0' }, // Arithmetic
  { bg: '#2547c8', deep: '#1b379f', a: '#ff8fb8', b: '#ffc73a', light: '#e9eeff', on: '#ffffff' }, // Geometry
  { bg: '#f2b21b', deep: '#d99a08', a: '#5b3a8c', b: '#e8432e', light: '#fff6e4', on: '#241a05' }, // Algebra
  { bg: '#f58fb0', deep: '#e27399', a: '#7a1f3d', b: '#ffc73a', light: '#fff1f6', on: '#3b0d1f' }, // Statistics
  { bg: '#0e7c6b', deep: '#0a6456', a: '#ff9a3c', b: '#ffe08a', light: '#e9f7f2', on: '#ffffff' }, // Calculus
  { bg: '#1b1a1f', deep: '#111014', a: '#fff6e4', b: '#8f6bff', light: '#f4f1e8', on: '#f4f1e8' }, // Zero
];
export const paperOf = (chapter: number): Paper => PAPER[(chapter - 1) % 6]!;

function Beads({ y, n, gap, fill, p }: { y: number; n: number; gap: number; fill: string; p: Paper }) {
  return (
    <g>
      <path d={`M-20 ${y}h460`} stroke={p.deep} stroke-width="7" />
      {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx={i < n ? 28 + i * 37 : gap + i * 37} cy={y} rx="15" ry="25" fill={fill} />)}
    </g>
  );
}

function Shapes({ c, p }: { c: number; p: Paper }) {
  switch (c) {
    case 1: return (
      <g>
        <Beads y={64} n={4} gap={92} fill={p.deep} p={p} />
        <Beads y={138} n={7} gap={92} fill={p.deep} p={p} />
        <Beads y={212} n={2} gap={92} fill={p.a} p={p} />
        <Beads y={286} n={5} gap={92} fill={p.deep} p={p} />
        <Beads y={360} n={8} gap={92} fill={p.light} p={p} />
        <Beads y={434} n={3} gap={92} fill={p.b} p={p} />
        <Beads y={508} n={6} gap={92} fill={p.deep} p={p} />
      </g>);
    case 2: return (
      <g>
        <circle cx="322" cy="150" r="128" fill={p.a} />
        <path d="M-40 470L150 130l110 340z" fill={p.b} />
        <path d="M-10 60h150a75 75 0 01-150 0z" fill={p.deep} />
        <path d="M150 130v340" stroke={p.bg} stroke-width="4" stroke-dasharray="11 9" />
        <path d="M150 446h24v24" fill="none" stroke={p.bg} stroke-width="4" />
        <path d="M322 150l90-91" stroke={p.bg} stroke-width="4" /><circle cx="322" cy="150" r="7" fill={p.bg} />
        <path d="M300 380l70 40v81l-70 40-70-40v-81z" fill={p.deep} />
      </g>);
    case 3: return (
      <g>
        <text x="-26" y="420" font-family="Besley Italic" font-size="520" fill={p.deep}>x</text>
        <text x="214" y="300" font-family="Besley Italic" font-size="330" fill={p.a}>y</text>
        <path d="M30 96h176M118 96V70M52 96l-30 62h60zM184 96l-30 62h60z" fill="none" stroke={p.b} stroke-width="8" stroke-linejoin="round" stroke-linecap="round" />
        <path d="M14 158h76q-8 30-38 30t-38-30zM146 158h76q-8 30-38 30t-38-30z" fill={p.b} />
      </g>);
    case 4: return (
      <g>
        {[190, 300, 120, 390, 250, 330, 90].map((h, i) => <rect key={i} x={i * 62 - 14} y={560 - h} width="42" height={h} fill={i === 3 ? p.a : p.deep} />)}
        <circle cx="96" cy="126" r="86" fill={p.a} /><path d="M96 126V40a86 86 0 0181 115z" fill={p.b} transform="translate(9 -9)" />
        {[[232, 60], [262, 96], [290, 74], [318, 130], [350, 108], [382, 168], [250, 142], [330, 60], [394, 92]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill={p.light} />)}
      </g>);
    case 5: return (
      <g>
        {Array.from({ length: 9 }, (_, i) => { const x = i * 46 - 6; const y = 390 - 250 * Math.sin((x + 20) / 150) ** 2; return <rect key={i} x={x} y={y} width="43" height={600 - y} fill={i % 2 ? p.deep : '#0c6c5e'} />; })}
        <path d={`M-20 ${390 - 250 * Math.sin(0) ** 2}${Array.from({ length: 45 }, (_, i) => { const x = i * 10 - 20; return `L${x} ${(390 - 250 * Math.sin((x + 20) / 150) ** 2).toFixed(1)}`; }).join('')}`} fill="none" stroke={p.b} stroke-width="9" stroke-linecap="round" />
        <text x="262" y="190" font-family="Besley Italic" font-size="230" fill={p.a}>∫</text>
      </g>);
    default: return (
      <g>
        <circle cx="205" cy="230" r="205" fill="none" stroke={p.deep} stroke-width="90" />
        <circle cx="205" cy="230" r="205" fill="none" stroke="#26242c" stroke-width="3" stroke-dasharray="2 15" />
        {[[40, 40], [352, 58], [86, 470], [330, 452], [204, 226], [24, 262], [388, 262]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill={p.a} opacity=".5" />)}
      </g>);
  }
}

export function Backdrop({ chapter, quiet = false }: { chapter: number; quiet?: boolean }) {
  const p = paperOf(chapter);
  return (
    <svg class={`backdrop ${quiet ? 'quiet' : ''}`} viewBox="0 0 410 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="-1000" y="-1000" width="3000" height="3000" fill={p.bg} />
      <Shapes c={((chapter - 1) % 6) + 1} p={p} />
    </svg>
  );
}
