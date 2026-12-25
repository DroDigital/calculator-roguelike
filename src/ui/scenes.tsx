// The picture above each word problem, 320 × 150.

import type { JSX } from 'preact';

const INK = '#1d1b1a';
const CREAM = '#fffaf0';
const RED = '#e8432e';
const GOLD = '#ffc73a';
const BLUE = '#2547c8';
type Data = Record<string, number>;
type Draw = (page: string, data: Data) => JSX.Element;

const Bg = ({ c }: { c: string }) => <rect width="320" height="150" fill={c} />;
const F = ({ d, c, line = false }: { d: string; c: string; line?: boolean }) => <path d={d} fill={c} {...(line ? { stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' as const } : {})} />;
const L = ({ d, c = INK, w = 3, dash }: { d: string; c?: string; w?: number; dash?: string }) => <path d={d} fill="none" stroke={c} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" stroke-dasharray={dash} />;
const T = ({ x, y, s, c = INK, f = 'Jost', w = 700, children, r = 0 }: { x: number; y: number; s: number; c?: string; f?: string; w?: number; children: string; r?: number }) =>
  <text x={x} y={y} text-anchor="middle" font-family={f} font-weight={w} font-size={s} fill={c} transform={r ? `rotate(${r} ${x} ${y})` : undefined}>{children}</text>;
const Eyes = ({ x, y, r = 5, look = 0, shut = false }: { x: number; y: number; r?: number; look?: number; shut?: boolean }) => (
  <g>{[-1, 1].map((s) => <g key={s}><circle cx={x + s * r * 1.05} cy={y} r={r} fill={shut ? '#e9dcc4' : '#fff'} stroke={INK} stroke-width={r * 0.34} />{shut ? <path d={`M${x + s * r * 1.05 - r * 0.6} ${y}h${r * 1.2}`} stroke={INK} stroke-width={r * 0.3} /> : <circle cx={x + s * r * 1.05 + look * r * 0.4} cy={y + r * 0.1} r={r * 0.46} fill={INK} />}</g>)}</g>
);
/** A number with a face, standing on y. */
const Num = ({ x, y, s, n, c, look = 0, r = 0, shut }: { x: number; y: number; s: number; n: string; c: string; look?: number; r?: number; shut?: boolean }) => (
  <g transform={`rotate(${r} ${x} ${y})`}>
    <L d={`M${x - s * 0.13} ${y - s * 0.16}V${y}h${-s * 0.09}M${x + s * 0.13} ${y - s * 0.16}V${y}h${s * 0.09}`} w={s * 0.07} />
    <text x={x} y={y - s * 0.12} text-anchor="middle" font-family="alfa-slab-one" font-size={s} fill={c} stroke={INK} stroke-width={s * 0.12} stroke-linejoin="round" paint-order="stroke">{n}</text>
    <Eyes x={x} y={y - s * 0.86} r={s * 0.12} look={look} shut={shut} />
  </g>
);
const Coin = ({ x, y, r = 10, t = '¢' }: { x: number; y: number; r?: number; t?: string }) => <g><circle cx={x} cy={y} r={r} fill={GOLD} stroke="#7a5200" stroke-width={r * 0.18} /><T x={x} y={y + r * 0.42} s={r * 1.2} c="#7a5200">{t}</T></g>;
const Goat = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><F d="M-11-8q-9-13-3-19 1 9 8 14zM11-8q9-13 3-19-1 9-8 14z" c="#c9a46a" line /><F d="M-14-6q14-9 28 0l-5 24q-9 8-18 0z" c="#f4efe4" line /><F d="M-14-5l-10-1 6 8zM14-5l10-1-6 8z" c="#f4efe4" line /><Eyes x={0} y={1} r={3.6} /><L d="M-3 14h6M0 20v9" w={2} /></g>;
const Car = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><F d="M-22 0q0-8 9-9l5-9H8l6 9q8 1 8 9z" c={RED} line /><F d="M-6-15h5v6h-9zM2-15h5l4 6H2z" c="#bfe8f7" /><circle cx="-11" cy="1" r="5.5" fill={INK} /><circle cx="11" cy="1" r="5.5" fill={INK} /></g>;
const Calculator = ({ x, y, k = 1, keys = '#fffaf0' }: { x: number; y: number; k?: number; keys?: string }) => <g transform={`translate(${x} ${y}) scale(${k})`}><rect x="-22" y="-32" width="44" height="64" rx="6" fill="#cfc8b4" stroke={INK} stroke-width="2.5" /><rect x="-16" y="-26" width="32" height="13" rx="2" fill="#aeb99a" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x={-16 + (i % 4) * 8.5} y={-8 + Math.floor(i / 4) * 12} width="6.5" height="9" rx="1.5" fill={i % 4 === 3 ? '#3a3d45' : keys} />)}</g>;

const SCENES: Record<string, Draw> = {
  monty: (page, { mine = -1, open = -1, car = -1 }) => (
    <><Bg c="#7a1f3d" /><F d="M0 122h320v28H0z" c="#c98a5b" />
      {[0, 1, 2].map((i) => {
        const x = 28 + i * 70;
        const gone = page !== 'start' && (i === open || (page !== 'swap' && i === (page === 'car' ? car : mine)));
        return (
          <g key={i}><rect x={x - 5} y="19" width="62" height="105" fill={GOLD} stroke={INK} stroke-width="2.5" />
            {gone ? <><rect x={x} y="25" width="52" height="99" fill="#26121c" />{page === 'car' && i === car ? <Car x={x + 26} y={112} /> : <Goat x={x + 26} y={86} />}</>
              : <><rect x={x} y="25" width="52" height="99" fill={i === mine ? '#2f9fe8' : '#1f7a5c'} /><T x={x + 26} y={78} s={35} c="#fff" f="Besley">{String(i + 1)}</T><circle cx={x + 45} cy="84" r="3.5" fill={GOLD} /></>}
          </g>
        );
      })}
      <Num x={273} y={136} s={72} n="8" c="#ff8fb8" look={-1} /><F d="M263 88l10 6 10-6v13l-10-6-10 6z" c={INK} /><L d="M262 76q11 7 22 0" w={3} /></>
  ),
  hilbert: () => (
    <><Bg c="#22305c" /><F d="M0 150L320 60v90z" c="#7a1f3d" /><F d="M0 0h320v26z" c="#1a2547" />
      {Array.from({ length: 9 }, (_, i) => { const k = 0.735 ** i; const x = 12 + (66 / (1 - 0.735)) * (1 - k); const w = 50 * k; const h = 112 * k; const base = 146 - (x + w / 2) * 0.281; return <g key={i}><rect x={x} y={base - h} width={w} height={h} fill={i % 2 ? '#d98a2b' : '#e8a23c'} stroke={INK} stroke-width={2.5 * k} />{i < 6 && <T x={x + w / 2} y={base - h * 0.6} s={27 * k} c={CREAM} f="Besley">{String(i + 1)}</T>}<circle cx={x + w * 0.84} cy={base - h * 0.42} r={3 * k} fill={INK} /></g>; })}
      <g transform="rotate(4 232 26)"><rect x="166" y="10" width="138" height="31" rx="5" fill={INK} /><T x={235} y={32} s={18} c="#ff7a9c">NO VACANCIES</T></g></>
  ),
  orange: () => (
    <><Bg c="#1f7a5c" /><F d="M0 112h320v38H0z" c="#c98a5b" /><F d="M0 112h320v6H0z" c="#a86c40" />
      <circle cx="62" cy="86" r="30" fill="#ff9a1f" stroke={INK} stroke-width="3" /><F d="M60 56q7-13 19-10-5 11-19 10z" c="#53b96a" line /><L d="M37 72l50 30M62 116V56M88 74L42 108" c="#fff6e4" w={2} dash="5 4" />
      <L d="M112 86h34M136 75l11 11-11 11" c={CREAM} w={6} />
      {[196, 263].map((x) => <g key={x}><circle cx={x} cy="86" r="30" fill="#ff9a1f" stroke={INK} stroke-width="3" /><F d={`M${x - 2} 56q7-13 19-10-5 11-19 10z`} c="#53b96a" line /><Eyes x={x} y={80} r={7} look={x > 230 ? -1 : 1} /><L d={`M${x - 8} 97q8 7 16 0`} /></g>)}</>
  ),
  trolley: () => (
    <><Bg c="#bfe3c9" /><F d="M0 60h320v90H0z" c="#8fc79c" />
      {[['M0 124H320', 0], ['M96 124Q150 122 184 98T320 76', 1]].map(([d, k]) => <g key={k}><path d={d as string} fill="none" stroke="#7a5a3a" stroke-width="15" stroke-dasharray="4 8" /><path d={d as string} fill="none" stroke={INK} stroke-width="11" /><path d={d as string} fill="none" stroke="#8fc79c" stroke-width="6" /></g>)}
      <g><rect x="12" y="62" width="80" height="52" rx="7" fill={RED} stroke={INK} stroke-width="3" /><F d="M12 86h80v8H12z" c={GOLD} /><rect x="20" y="70" width="17" height="14" fill="#d5f1fb" /><rect x="43" y="70" width="17" height="14" fill="#d5f1fb" /><rect x="66" y="70" width="17" height="14" fill="#d5f1fb" /><circle cx="30" cy="117" r="8" fill={INK} /><circle cx="75" cy="117" r="8" fill={INK} /><L d="M52 62V48h16" /></g>
      {[0, 1, 2, 3, 4].map((i) => <Coin key={i} x={214 + i * 21} y={121 - (i % 2) * 4} r={10} />)}
      <g transform="translate(268 64) rotate(-6)"><rect x="-17" y="-17" width="34" height="31" rx="6" fill={CREAM} stroke={INK} stroke-width="2.5" /><T x={0} y={8} s={24}>4</T></g>
      <L d="M130 146l11-32" w={5} /><circle cx="141" cy="112" r="6" fill={RED} stroke={INK} stroke-width="2.5" /></>
  ),
  petersburg: (_, { pot = 3 }) => (
    <><Bg c="#35205e" />{[[30, 30], [70, 118], [282, 32], [250, 126], [120, 18], [206, 24], [20, 90]].map(([x, y]) => <F key={x} d={`M${x} ${y! - 6}l2 4 4 2-4 2-2 4-2-4-4-2 4-2z`} c={GOLD} />)}
      <L d="M112 134q-8-50 26-88M208 134q8-50-26-88" c="#8f6bff" w={4} dash="2 9" /><g transform="translate(160 66) rotate(-16)"><ellipse rx="43" ry="45" cx="6" fill="#a87400" /><circle r="45" fill={GOLD} stroke="#7a5200" stroke-width="4" /><circle r="36" fill="none" stroke="#c98a00" stroke-width="3" /><Eyes x={0} y={-6} r={8} /><L d="M-12 13q12 9 24 0" /></g><T x={160} y={142} s={20} c={GOLD}>{`${pot}¢`}</T></>
  ),
  timmy: () => {
    const melon = (x: number, y: number, k = 1) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${k})`}><ellipse rx="25" ry="20" fill="#2f8f4a" stroke={INK} stroke-width="2.5" /><path d="M-15-15q-6 15 0 30M0-20v40M15-15q6 15 0 30" fill="none" stroke="#1c5f30" stroke-width="4" /></g>;
    return <><Bg c="#ffd0b5" /><F d="M0 126h320v24H0z" c="#e39a73" />{[[128, 118], [176, 118], [224, 118], [272, 118], [152, 86], [200, 86], [248, 86], [176, 54], [224, 54], [200, 24]].map(([x, y]) => melon(x!, y!))}<Num x={62} y={138} s={70} n="6" c="#2f9fe8" look={1} /><F d="M92 104a22 22 0 0042 8z" c={RED} line /><L d="M93 107q14 15 40 8" c="#2f8f4a" w={5} /></>;
  },
  trains: (page) => {
    const near = page === 'start' ? 0 : 26;
    const train = (c: string, n: string) => <g><F d="M0 0h62l22 22v22H0z" c={c} line /><rect x="9" y="8" width="15" height="14" fill="#d5f1fb" /><rect x="31" y="8" width="15" height="14" fill="#d5f1fb" /><F d="M56 7h5l13 13H56z" c="#d5f1fb" /><F d="M0 30h84v5H0z" c={CREAM} />{[16, 40, 66].map((x) => <circle key={x} cx={x} cy="46" r="7" fill={INK} />)}<title>{n}</title></g>;
    return <><Bg c="#bfe3f5" /><circle cx="160" cy="44" r="21" fill={GOLD} /><F d="M0 104Q60 52 120 96T240 92t80-8v66H0z" c="#7cc08a" /><F d="M0 126h320v24H0z" c="#c9a878" /><path d="M0 131h320" stroke="#7a5a3a" stroke-width="9" stroke-dasharray="5 9" /><path d="M0 127h320" stroke={INK} stroke-width="3" /><g transform={`translate(${14 + near} 75)`}>{train(RED, '60 km/h')}</g><g transform={`translate(${306 - near} 75) scale(-1 1)`}>{train(BLUE, '90 km/h')}</g><T x={52 + near} y={66} s={22}>60</T><T x={268 - near} y={66} s={22}>90</T></>;
  },
  zeno: (_, { steps = 0 }) => {
    const p = 36 + 236 * (1 - 0.5 ** (steps + 1));
    return <><Bg c="#f7dc9a" /><circle cx="42" cy="34" r="17" fill={RED} /><F d="M0 116h320v34H0z" c="#d9a860" /><path d="M36 124H272" stroke={INK} stroke-width="3" />{[0, 1, 2, 3, 4, 5, 6].map((i) => { const x = 36 + 236 * (1 - 0.5 ** i); return <g key={i}><path d={`M${x} 117v14`} stroke={INK} stroke-width="3" />{i > 0 && i < 4 && <T x={x} y={146} s={14} f="Besley">{['½', '¾', '⅞'][i - 1]!}</T>}</g>; })}
      <L d="M272 124V54" w={4} /><F d="M272 54h33l-9 11 9 11h-33z" c="#1f8a4c" line /><g transform={`translate(${Math.min(p, 262) - 28} 118)`}><F d="M-24 0q-2-30 25-31 27 1 27 31z" c="#3f9d57" line /><path d="M-12-22l12 9 14-9M0-13V0M-16-6l16-7 18 7" fill="none" stroke="#1f5f33" stroke-width="2.5" /><F d="M27-6q3-15 14-13 9 3 5 11-4 7-19 5z" c="#a9d18a" line /><circle cx="40" cy="-14" r="2" fill={INK} /><F d="M-18 0h11v7h-11zM8 0h11v7H8z" c="#a9d18a" line /></g></>;
  },
  theseus: () => (
    <><Bg c="#8fc4d8" /><F d="M0 108q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v42H0z" c="#2f6f9e" />
      <F d="M66 100h188l-22 30H88z" c="#7a4a26" line /><L d="M160 100V18" w={5} /><Calculator x={160} y={58} k={1.05} /><F d="M160 18h30l-8 7 8 7h-30z" c={RED} line /><T x={104} y={121} s={14} c={GOLD} f="Besley">same ship</T>
      {[[42, 62, -14], [268, 60, 12], [288, 92, -8]].map(([x, y, r], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-13" y="-12" width="26" height="23" rx="5" fill={CREAM} stroke={INK} stroke-width="2.5" /><T x={0} y={6} s={17}>{'572'[i]!}</T></g>)}</>
  ),
  cat: (page) => (
    <><Bg c="#ff8fb8" /><F d="M0 116h320v34H0z" c="#c2456f" />
      {page === 'empty' ? null : <><F d="M104 62L96 34l22 14q12-5 24 0l22-14-8 28z" c="#2b2730" line /><Eyes x={130} y={61} r={7} /></>}
      <path d="M252 92q32 0 30-26-2-14-14-11" fill="none" stroke={INK} stroke-width="13" stroke-linecap="round" /><path d="M252 92q32 0 30-26-2-14-14-11" fill="none" stroke="#2b2730" stroke-width="8" stroke-linecap="round" />
      <rect x="62" y="66" width="196" height="62" rx="14" fill={BLUE} stroke={INK} stroke-width="3.5" /><path d="M74 78h172" stroke={GOLD} stroke-width="6" stroke-dasharray="3 3" /><F d="M236 74h12l5 17h-12z" c={GOLD} line /><T x={150} y={118} s={34} c="#fff" f="Besley">?</T><L d="M96 118l-20-3M96 110l-20 2" c="#6f8ff0" w={3} /></>
  ),
  dollar: () => (
    <><Bg c="#e2b04a" /><F d="M0 120h320v30H0z" c="#7a1f3d" /><F d="M12 12h296v18H12z" c="#7a1f3d" /><T x={160} y={26} s={14} c={GOLD}>HOTEL</T>
      <Num x={46} y={136} s={62} n="9" c="#ff7a5a" r={-5} /><Num x={96} y={136} s={62} n="9" c="#ff7a5a" /><Num x={146} y={136} s={62} n="9" c="#ff7a5a" r={5} />{[34, 84, 156].map((x) => <F key={x} d={`M${x} 92q5 8 0 11-5-3 0-11z`} c="#8fdcff" line />)}
      <Num x={218} y={136} s={56} n="2" c="#2f9fe8" look={-1} /><F d="M204 80h28v9h-28zM201 88h34v4h-34z" c={RED} line /><g transform="translate(280 80)"><rect x="-26" y="-18" width="52" height="28" rx="3" fill="#a9d18a" stroke={INK} stroke-width="2.5" stroke-dasharray="5 4" /><T x={0} y={4} s={21} c="#1f5f33">$1?</T></g></>
  ),
  prison: (page) => (
    <><Bg c="#4a5060" /><F d="M156 0h8v150h-8z" c="#2f343f" /><F d="M0 128h320v22H0z" c="#2f343f" /><Num x={78} y={136} s={82} n="1" c={CREAM} look={1} /><Num x={240} y={136} s={82} n="6" c="#7ce0c3" look={-1} shut={page === 'rat'} />
      {[10, 34, 58, 82, 106, 130, 178, 202, 226, 250, 274, 298].map((x) => <path key={x} d={`M${x + 6} 0v132`} stroke="#8d96a8" stroke-width="6" />)}<path d="M0 26h150M170 26h150" stroke="#8d96a8" stroke-width="8" /></>
  ),
  ate: (page) => (
    <><Bg c="#c9321f" /><F d="M0 114h320v36H0z" c="#fff" />{Array.from({ length: 11 }, (_, i) => <F key={i} d={`M${i * 32 - 16} 114h16v36h-16z`} c="#f3b7ae" />)}
      <Num x={92} y={128} s={106} n="7" c={GOLD} look={1} /><L d="M118 84q16 6 26-8M144 76V44M137 44v11q0 5 7 5t7-5V44" w={4} />
      <ellipse cx="206" cy="124" rx="44" ry="13" fill={CREAM} stroke={INK} stroke-width="3" />{page === 'ate' ? <T x={206} y={129} s={13}>burp</T> : <Num x={206} y={128} s={48} n="9" c="#8f5bd6" look={-1} />}<Num x={292} y={148} s={60} n="6" c="#2f9fe8" look={-1} r={9} /></>
  ),
  nines: () => (
    <><Bg c={BLUE} /><F d="M0 120h320v30H0z" c="#1b379f" /><Num x={272} y={136} s={96} n="1" c={CREAM} look={-1} />
      <g stroke={INK} stroke-linejoin="round" paint-order="stroke" fill="#ff8fb8" font-family="alfa-slab-one" text-anchor="middle">{Array.from({ length: 11 }, (_, i) => { const s = 72 * 0.8 ** i; let x = 98; for (let j = 0; j < i; j++) x += 72 * 0.8 ** j * 0.6; return <text key={i} x={x} y="126" font-size={s} stroke-width={s * 0.12}>9</text>; })}<text x="38" y="126" font-size="72" stroke-width="8.6">0</text></g><circle cx="68" cy="120" r="5" fill="#ff8fb8" stroke={INK} stroke-width="3.5" /><Eyes x={38} y={70} r={8} look={1} /></>
  ),
  brackets: () => (
    <><Bg c="#e9d3a6" /><rect x="58" y="12" width="204" height="74" rx="4" fill="#28594a" stroke="#8a5a30" stroke-width="7" /><T x={160} y={60} s={33} c="#fff" f="Pen" w={400}>6 ÷ 2(1 + 2)</T><F d="M0 128h320v22H0z" c="#c49a5e" />
      <Num x={34} y={142} s={60} n="9" c={RED} look={1} /><Num x={78} y={144} s={42} n="9" c={RED} look={1} /><Num x={288} y={142} s={60} n="1" c="#2f9fe8" look={-1} /><Num x={246} y={144} s={42} n="1" c="#2f9fe8" look={-1} />
      <g transform="translate(160 112) rotate(-34)"><L d="M-12-18v36M-12 2h22v16M-12-18h4M-12-9h4" w={5} c="#7a4a26" /></g><L d="M130 126q-9-6-13-15M190 98q6 6 9 14" c="#fff" w={3} /></>
  ),
  barber: () => (
    <><Bg c="#a9dcd6" /><F d="M0 122h320v28H0z" c="#3f7f78" />{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <F key={i} d={`M${i * 40} 122h20v28h-20z`} c="#fff" />)}
      <g><rect x="24" y="24" width="28" height="92" fill="#fff" stroke={INK} stroke-width="3" />{[0, 1, 2, 3].map((i) => <F key={i} d={`M25.5 ${46 + i * 22}l25-16v9l-25 16z`} c={i % 2 ? BLUE : RED} />)}<F d="M20 14h36v11H20zM20 115h36v11H20z" c={GOLD} line /></g>
      <Num x={132} y={136} s={86} n="8" c="#ff8fb8" shut /><F d="M106 82q5 25 26 26 21-1 26-26-9 8-26 8t-26-8z" c="#fff" line /><Num x={232} y={136} s={82} n="4" c={GOLD} look={-1} /><L d="M210 96l-28 2" w={5} /><F d="M184 92l-22-4 1 9 21 7z" c="#d5dae0" line /><circle cx="284" cy="54" r="24" fill="#d5f1fb" stroke="#7a4a26" stroke-width="6" /></>
  ),
  newcomb: () => (
    <><Bg c="#2f2148" /><F d="M0 116h320v34H0z" c="#4d3a70" /><g><rect x="34" y="60" width="78" height="66" fill="#bfe8f7" opacity=".5" stroke={CREAM} stroke-width="3" />{[0, 1, 2, 3, 4].map((i) => <Coin key={i} x={53 + (i % 3) * 20} y={114 - Math.floor(i / 3) * 17} r={9} />)}<T x={73} y={52} s={22} c={CREAM}>A</T></g>
      <g><rect x="130" y="60" width="78" height="66" fill="#1a1229" stroke={CREAM} stroke-width="3" /><T x={169} y={106} s={36} c={GOLD} f="Besley">?</T><T x={169} y={52} s={22} c={CREAM}>B</T></g>
      <g><rect x="232" y="34" width="68" height="94" rx="8" fill="#8d96a8" stroke={INK} stroke-width="3" /><rect x="241" y="43" width="50" height="28" rx="3" fill="#12301f" /><Eyes x={266} y={56} r={7} look={-1} /><T x={266} y={92} s={16}>90%</T>{[248, 260, 272, 284].map((x, i) => <circle key={x} cx={x} cy="110" r="4.5" fill={[RED, GOLD, '#31c85c', '#fff'][i]} stroke={INK} stroke-width="1.5" />)}<L d="M266 34V20" /><circle cx="266" cy="17" r="6" fill={RED} stroke={INK} stroke-width="2.5" /></g></>
  ),
  bridges: () => (
    <><Bg c="#8fc07a" /><path d="M-10 78Q40 74 78 54T170 40t60 34 100 14M-10 78Q40 82 78 102t92 14 60-28" fill="none" stroke="#4aa3d9" stroke-width="29" /><ellipse cx="126" cy="78" rx="44" ry="21" fill="#a9d18a" /><F d="M226 88q40-12 104-6v68H262q-30-20-36-62z" c="#8fc07a" /><path d="M212 72q24 40 34 90" stroke="#4aa3d9" stroke-width="27" fill="none" /><F d="M244 92q40-14 90-10v80h-60q-24-30-30-70z" c="#a9d18a" />
      {[[98, 34, 100, 66], [142, 22, 142, 64], [98, 126, 100, 92], [142, 138, 142, 94], [166, 80, 252, 104], [214, 40, 254, 92], [212, 140, 262, 120]].map(([a, b, c, d], i) => <g key={i}><path d={`M${a} ${b}L${c} ${d}`} stroke={INK} stroke-width="15" /><path d={`M${a} ${b}L${c} ${d}`} stroke="#d9a860" stroke-width="11" /><path d={`M${a} ${b}L${c} ${d}`} stroke="#a8743c" stroke-width="11" stroke-dasharray="1.5 5" /></g>)}
      <g><F d="M112 80V66l13-9 13 9v14z" c={RED} line /><F d="M284 126v-15l12-8 12 8v15z" c={GOLD} line /><F d="M28 40V26l12-8 12 8v14z" c={CREAM} line /></g></>
  ),
  birthday: () => (
    <><Bg c="#ffc4da" /><path d="M0 12q80 34 160 8t160-6" fill="none" stroke={INK} stroke-width="2" />{Array.from({ length: 11 }, (_, i) => <F key={i} d={`M${8 + i * 29} ${[17, 24, 28, 29, 27, 21, 16, 12, 10, 10, 11][i]}h20l-10 19z`} c={[RED, GOLD, BLUE, '#1f8a4c'][i % 4]!} />)}
      <F d="M0 124h320v26H0z" c="#e27399" /><Num x={56} y={138} s={66} n="2" c="#2f9fe8" look={1} /><Num x={268} y={138} s={66} n="3" c="#53b96a" look={-1} />{[56, 268].map((x) => <g key={x}><F d={`M${x - 12} 77l12-29 12 29z`} c={GOLD} line /><circle cx={x} cy="47" r="4.5" fill={RED} /></g>)}
      <F d="M108 94h108v38H108z" c="#fff6e4" line /><F d="M108 94h108v11q-9 11-18 0-9 13-18 0-9 11-18 0-9 13-18 0-9 11-18 0-9 9-18 0z" c={RED} line />{[126, 144, 162, 180, 198].map((x, i) => <g key={x}><path d={`M${x} 94V74`} stroke={i % 2 ? BLUE : '#1f8a4c'} stroke-width="5" /><F d={`M${x} 60q6 9 0 13-6-4 0-13z`} c={GOLD} line /></g>)}</>
  ),
  horn: () => (
    <><Bg c="#ffe2a0" /><F d="M0 122h320v28H0z" c="#d9a860" /><F d="M30 28Q48 66 320 71v6Q48 82 30 122z" c={GOLD} line /><ellipse cx="30" cy="75" rx="15" ry="47" fill="#7a4a00" stroke={INK} stroke-width="3" /><ellipse cx="29" cy="93" rx="10" ry="27" fill="#d3213a" /><path d="M58 48q30 15 96 20" stroke="#fff3c4" stroke-width="5" fill="none" stroke-linecap="round" />
      <T x={300} y={62} s={24}>∞</T><g transform="translate(186 124)"><F d="M-24-30h48l-5 38h-38z" c="#8d96a8" line /><ellipse cy="-30" rx="24" ry="7" fill="#d3213a" stroke={INK} stroke-width="2.5" /><path d="M-24-30q24-30 48 0" fill="none" stroke={INK} stroke-width="2.5" /><F d="M12-26h8v17q-4 5-8 0z" c="#d3213a" /><T x={-4} y={-3} s={17} c="#fff">π l</T></g></>
  ),
  monkeys: () => (
    <><Bg c="#9fcf86" /><F d="M0 116h320v34H0z" c="#a86c40" /><g transform="translate(92 74)"><circle cx="-33" cy="2" r="13" fill="#f0c98a" stroke={INK} stroke-width="3" /><circle cx="33" cy="2" r="13" fill="#f0c98a" stroke={INK} stroke-width="3" /><F d="M-30 60q0-34 30-34t30 34z" c="#7a4a26" line /><circle r="32" fill="#7a4a26" stroke={INK} stroke-width="3" /><F d="M0-15q10-9 19-2 7 9 0 17 3 20-19 20t-19-20q-7-8 0-17 9-7 19 2z" c="#f0c98a" /><Eyes x={0} y={-5} r={7} look={1} /><path d="M-9 13q9 7 18 0" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" /></g>
      <g transform="translate(214 92)"><F d="M-34-58h68v40h-68z" c="#fff" line /><T x={0} y={-43} s={9.5} f="Dots" w={400}>to be or not to</T><T x={0} y={-32} s={9.5} f="Dots" w={400}>be, that is the</T><T x={0} y={-21} s={9.5} f="Dots" w={400}>gazornonplatz</T><F d="M-46-17h92l10 45h-112z" c="#2b2d36" line />{Array.from({ length: 18 }, (_, i) => <circle key={i} cx={-36 + (i % 6) * 14.5} cy={-3 + Math.floor(i / 6) * 11} r="4.2" fill={CREAM} />)}</g><L d="M122 106q24 14 44 4" c="#7a4a26" w={11} /></>
  ),
  margin: () => (
    <><Bg c="#8a5a30" /><F d="M22 22q70-14 138 4 68-18 138-4v112q-70-13-138 5-68-18-138-5z" c={INK} /><F d="M26 24q68-12 134 6v102q-66-16-134-4zM294 24q-68-12-134 6v102q66-16 134-4z" c={CREAM} /><path d="M160 30v102" stroke="#cbbfa4" stroke-width="3" />
      <T x={94} y={46} s={14} f="Besley" w={700}>aⁿ + bⁿ ≠ cⁿ</T>{[60, 70, 80, 90, 100, 110].map((y) => <path key={y} d={`M40 ${y}q52-6 106 6`} stroke="#b9ad93" stroke-width="3" fill="none" />)}{[42, 52, 62, 72, 82, 92].map((y) => <path key={y} d={`M174 ${y}q34-8 66-9`} stroke="#b9ad93" stroke-width="3" fill="none" />)}
      <g transform="translate(268 62) rotate(-4)"><T x={0} y={-10} s={13} f="Pen" w={400} c="#1d4fc4">truly</T><T x={0} y={4} s={13} f="Pen" w={400} c="#1d4fc4">wonder-</T><T x={0} y={18} s={13} f="Pen" w={400} c="#1d4fc4">ful pro</T></g><g transform="translate(206 118) rotate(-24)"><F d="M-26-5h46v10h-46z" c={GOLD} line /><F d="M20-5l15 5-15 5z" c="#f3dcb5" line /></g></>
  ),
  gauss: () => (
    <><Bg c="#8a5a30" /><rect x="10" y="9" width="300" height="121" fill="#28594a" />{[[36, 284, 46], [66, 252, 33], [97, 221, 20]].map(([a, b, h], i) => <L key={i} d={`M${a} 90Q160 ${90 - h! * 2.4} ${b} 90`} c={[GOLD, '#ff9ecb', '#9fe0f2'][i]} w={3.5} />)}
      {[[36, '1'], [66, '2'], [97, '3'], [160, '…'], [221, '98'], [252, '99'], [284, '100']].map(([x, t]) => <T key={x} x={x as number} y={110} s={22} c="#fff" f="Pen" w={400}>{t as string}</T>)}<T x={160} y={30} s={17} c={GOLD} f="Pen" w={400}>101, 101, 101…</T><F d="M10 130h300v8H10z" c="#c98a5b" /><F d="M230 126h24v5h-24z" c="#fff" /></>
  ),
  heap: (_, { pot = 3 }) => {
    const spots: [number, number][] = [];
    for (let row = 0; row < 6; row++) for (let i = 0; i < 9 - row * 1.5; i++) spots.push([160 + (i - (8 - row * 1.5) / 2) * 23 + (row % 2) * 3, 122 - row * 15]);
    return <><Bg c="#1f7a5c" /><F d="M0 122h320v28H0z" c="#c98a5b" />{spots.slice(0, Math.max(3, Math.min(pot, spots.length))).map(([x, y], i) => <Coin key={i} x={x} y={y} r={12} />)}<g transform="translate(236 34) rotate(18)"><Coin x={-24} y={14} r={12} /><F d="M-18 2q22-12 44-5l40-6v28l-44 6q-22 4-38-8-6-5 2-7l14 1-16-3q-5-4-2-6z" c="#f0c98a" line /></g><T x={52} y={62} s={44} c={GOLD} f="Besley">?</T></>;
  },
  recess: () => (
    <><Bg c="#8fd3f0" /><circle cx="272" cy="34" r="19" fill={GOLD} />{Array.from({ length: 10 }, (_, i) => <path key={i} d="M272 6v-7" transform={`rotate(${i * 36} 272 34)`} stroke={GOLD} stroke-width="5" stroke-linecap="round" />)}<F d="M0 92q80-22 170-8t150-8v74H0z" c="#6cbf6a" /><F d="M60 150l34-46h150l54 46z" c="#b9b3a4" />
      <g stroke="#fff" stroke-width="3" fill="none">{([[106, 1], [129, 2]] as const).map(([x]) => <path key={x} d={`M${x - 9} 134l9-22h20l-6 22z`} />)}</g>{[['1', 112, 128], ['2', 136, 128], ['3', 163, 118], ['4', 163, 138], ['5', 190, 128], ['6', 216, 118], ['7', 220, 138], ['8', 246, 128]].map(([n, x, y]) => <g key={n}><path d={`M${(x as number) - 12} ${(y as number) + 8}l3-17h20l2 17z`} fill={Number(n) % 2 ? '#fff' : '#ffe08a'} stroke={INK} stroke-width="1.5" /><T x={x as number} y={(y as number) + 5} s={14}>{n as string}</T></g>)}
      <g><L d="M18 104V34h62v70M18 34l-9 70M80 34l9 70" c="#7a1f3d" w={5} /><L d="M36 36l-9 45M52 36l-9 45" c={INK} w={2} /><F d="M23 80h24v6H23z" c={RED} line /></g><Num x={300} y={112} s={46} n="9" c="#ff7a5a" look={-1} /><circle cx="272" cy="106" r="8" fill={RED} stroke={INK} stroke-width="2.5" /></>
  ),
};

export function Scene({ id, page, data }: { id: string; page: string; data: Data }) {
  return <svg class="scene" viewBox="0 0 320 150" aria-hidden="true">{SCENES[id]?.(page, data)}</svg>;
}
