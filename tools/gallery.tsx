// Every drawing in the game on one page, for checking them by eye: `npm run dev`, then /tools/gallery.html?creatures
import '../src/ui/fonts/fonts.css';
import '../src/ui/style.css';
import { render } from 'preact';
import { ENEMIES, ENEMY_IDS } from '../src/engine/index.ts';
import { PAPER } from '../src/ui/backdrop.tsx';
import { Creature, One } from '../src/ui/creature.tsx';
import type { Mood } from '../src/ui/play.ts';

const q = new URLSearchParams(location.search);
const mood = (q.get('mood') ?? 'idle') as Mood;
const only = q.get('only')?.split(',');
const N = [4012, 384_750, 6_207_318, 93_418_560, 1_394_207_865, 27_360_418_592];

function Creatures() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 300px)', gap: '6px' }}>
      {(only ?? ENEMY_IDS).map((id, i) => {
        const c = ENEMIES[id]!.chapters[0] ?? 1;
        return (
          <div key={id + i} style={{ background: PAPER[c - 1]!.bg, height: '210px', position: 'relative', overflow: 'hidden' }}>
            <b style={{ position: 'absolute', left: 6, top: 2, color: '#fff', fontSize: 13 }}>{id}</b>
            <Creature id={id} n={N[c - 1]!} max={N[c - 1]!} w={300} h={206} mood={(q.get('moods')?.split(',')[i] ?? mood) as Mood} worried={q.has('worried')} />
          </div>
        );
      })}
      <div style={{ background: '#eee', height: '210px', display: 'flex' }}><One h={190} /><One h={100} pose="point" /></div>
      <div style={{ background: '#eee', height: '210px', display: 'flex', alignItems: 'end' }}><One h={150} pose="cheer" /><One h={62} pose="sit" /></div>
    </div>
  );
}
document.body.style.background = '#fff';
render(<Creatures />, document.getElementById('app')!);
