// Word problems. The numbers in the hints are what happens; the maths in the stories is true.

import { addSticker, heal, hurt, makeKey, pay, spend, statsOf } from '../core.ts';
import { ODDS, rollCards, rollCoat, rollItems, rollStickers } from '../loot.ts';
import { PATTERN, PATTERNS } from '../patterns.ts';
import { chance, int, pick, shuffle } from '../rng.ts';
import type { Ev, FinishId, Good, Run } from '../types.ts';
import { FINISH, OPS, OP_IDS } from './operators.ts';
import { STICKERS } from './stickers.ts';

export interface X { run: Run; data: Record<string, number>; ev: Ev[] }

export interface Opt {
  label: string;
  /** what it does, in plain words */
  hint?: string;
  need?: (x: X) => boolean;
  /** has to be pointed at something of yours */
  target?: 'key' | 'sticker';
  /** returns the page to turn to */
  go: (x: X, at: number) => string;
}
export interface Page { text: string | ((x: X) => string); opts?: (x: X) => Opt[] }
export interface EventDef {
  id: string;
  title: string;
  need?: (run: Run) => boolean;
  start?: (x: X) => void;
  /** begins at `start`; a page with no options ends the problem */
  pages: Record<string, Page>;
}

const E = 'event' as const;
const keysOf = (run: Run) => run.pad.flatMap((k, i) => (k ? [i] : []));
const digitsOn = (run: Run) => run.pad.filter((k) => k !== null).length;
const hasGap = (x: X) => x.run.pad.includes(null);
const can = (n: number) => (x: X) => x.run.cents >= n;
/** Events never kill: they leave you on your last volt. */
const tire = (x: X, n: number) => { hurt(x.run, Math.min(n, x.run.battery - 1), 'cost', x.ev); };
const offer = (x: X, picks: Good[]) => { x.run.reward = { lines: [], picks, digit: false, exact: false }; };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const LIST: EventDef[] = [
  {
    id: 'monty', title: 'Three doors',
    start: (x) => { x.data.car = int(x.run, E, 3); },
    pages: {
      start: {
        text: 'Behind one of these doors is a car. Behind the other two are goats. The host knows which is which, and is smiling.',
        opts: () => [0, 1, 2].map((i) => ({
          label: `Door ${i + 1}`,
          go: (x) => {
            x.data.mine = i;
            // The host always opens a goat you did not pick.
            x.data.open = pick(x.run, E, [0, 1, 2].filter((d) => d !== i && d !== x.data.car));
            return 'swap';
          },
        })),
      },
      swap: {
        text: ({ data }) => `You point at door ${data.mine! + 1}. The host opens door ${data.open! + 1}. It’s a goat. “Would you like to change your mind?”`,
        opts: ({ data }) => {
          const other = 3 - data.mine! - data.open!;
          const settle = (door: number) => (x: X) => {
            if (door === x.data.car) { offer(x, rollStickers(x.run, E, 3, ODDS.boss)); return 'car'; }
            pay(x.run, 3, x.ev);
            return 'goat';
          };
          return [
            { label: `Stick with door ${data.mine! + 1}`, go: settle(data.mine!) },
            { label: `Switch to door ${other + 1}`, go: settle(other) },
          ];
        },
      },
      car: { text: 'It’s the car! It is quite a small car. It is, in fact, a sticker.' },
      goat: { text: 'It’s a goat. You sell it for 3¢. Switching wins 2 times out of 3, and people have lost friends over it.' },
    },
  },
  {
    id: 'hilbert', title: 'No vacancies',
    pages: {
      start: {
        text: 'The hotel has infinitely many rooms, and every one is taken. “No problem,” says the manager. “Everybody just moves up one.”',
        opts: () => [
          { label: 'Take room 1', hint: 'Recharge 35. Every key goes up by 1, and 9 goes round to 0.',
            go: (x) => { heal(x.run, 35, x.ev); for (const k of x.run.pad) if (k) k.d = (k.d + 1) % 10; return 'room'; } },
          { label: 'Sleep in the lobby', hint: 'Recharge 12.', go: (x) => { heal(x.run, 12, x.ev); return 'lobby'; } },
        ],
      },
      room: { text: 'Infinitely many people pick up their bags. They all hate you. You sleep beautifully.' },
      lobby: { text: 'Around 3 a.m. a coach arrives with infinitely many tourists. You hear every one of them check in.' },
    },
  },
  {
    id: 'orange', title: 'Two for one',
    pages: {
      start: {
        text: 'A grocer cuts an orange into five pieces and puts them back together as two oranges, both the same size as the first. “Anything you’d like two of?”',
        opts: (x) => [
          { label: 'This key', hint: hasGap(x) ? 'Pick a key. Get another one just like it.' : 'You have no empty slot for it.', need: hasGap, target: 'key',
            go: ({ run }, at) => { const k = run.pad[at]!; run.pad[run.pad.indexOf(null)] = makeKey(run, k.d, k.f); return 'two'; } },
          { label: 'My change', hint: `Double your money, up to 12¢ more. You have ${x.run.cents}¢.`, need: can(1), go: (y) => { pay(y.run, Math.min(12, y.run.cents), y.ev); return 'two'; } },
          { label: 'Just an orange, thanks', hint: 'Recharge 15.', go: (y) => { heal(y.run, 15, y.ev); return 'orange'; } },
        ],
      },
      two: { text: 'Some of the pieces are so jagged that they have no volume at all. “Don’t think about it,” he says.' },
      orange: { text: 'He gives you two.' },
    },
  },
  {
    id: 'trolley', title: 'The lever',
    pages: {
      start: {
        text: 'A runaway trolley is heading for 5 of your cents. If you pull the lever it will go down the other track. One of your keys is on the other track.',
        opts: ({ run }) => [
          { label: 'Do nothing', hint: `Lose ${Math.min(5, run.cents)}¢.`, go: (x) => { spend(x.run, Math.min(5, x.run.cents), x.ev); return 'cents'; } },
          { label: 'Pull it', hint: 'Pick a key. It comes off, for good.', target: 'key', go: (x, at) => { x.run.pad[at] = null; return 'key'; } },
          { label: 'Pull it halfway', hint: `Lose ${Math.min(5, run.cents)}¢ and a random key. Pick a sticker.`,
            go: (x) => {
              spend(x.run, Math.min(5, x.run.cents), x.ev);
              x.run.pad[pick(x.run, E, keysOf(x.run))] = null;
              offer(x, rollStickers(x.run, E, 3, ODDS.uncommon));
              return 'both';
            } },
        ],
      },
      cents: { text: 'You did nothing. Technically it is not your fault. You think about this a lot.' },
      key: { text: 'It was a good key. It had a family.' },
      both: { text: 'The trolley goes down both tracks at once, sideways. Somebody is filming it. Somebody gives you a sticker.' },
    },
  },
  {
    id: 'petersburg', title: 'A fair coin',
    start: (x) => { x.data.pot = 4; },
    pages: {
      start: {
        text: ({ data }) => (data.pot === 4
          ? 'The casino will flip a coin. Heads, the pot doubles. Tails, it’s empty. Play long enough and the average win is infinite. There’s 4¢ in the pot.'
          : `Heads. There’s ${data.pot}¢ in the pot now. The coin has no memory of this.`),
        opts: ({ data }) => [
          { label: 'Flip', hint: `1 in 2: the pot goes to ${data.pot! * 2}¢. 1 in 2: nothing.`, go: (x) => { if (chance(x.run, E, 0.5)) { x.data.pot! *= 2; return 'start'; } return 'tails'; } },
          { label: `Take ${data.pot}¢`, go: (x) => { pay(x.run, x.data.pot!, x.ev); return 'took'; } },
        ],
      },
      tails: { text: 'Tails. On average you’re still doing extremely well.' },
      took: { text: 'You leave with less than infinity. The casino is delighted for you.' },
    },
  },
  {
    id: 'timmy', title: 'Timmy’s watermelons',
    pages: {
      start: {
        text: 'Timmy has 64 watermelons. He gives half to Sarah, then half of what’s left to Raj. Nobody has ever asked Timmy if he’s all right.',
        opts: () => [
          { label: 'Take some watermelon', hint: 'Recharge 20.', go: (x) => { heal(x.run, 20, x.ev); return 'eat'; } },
          { label: 'Ask if he’s all right', hint: 'Lose 10 battery. Pick something from his pencil case.', go: (x) => { tire(x, 10); offer(x, rollItems(x.run, E, 3)); return 'ask'; } },
          { label: 'Work out how many are left', hint: 'POWER OF TWO goes up 2 levels.', go: (x) => { x.run.levels.pow2 += 2; return 'count'; } },
        ],
      },
      eat: { text: 'It’s warm. All 64 of them were in the sun.' },
      ask: { text: 'He isn’t. You sit with him for an hour. He wants you to have something.' },
      count: { text: 'Sixteen. Two times two times two times two. Timmy looks at you for a long time.' },
    },
  },
  {
    id: 'trains', title: 'Two trains',
    pages: {
      start: {
        text: 'One train leaves at 60 km/h. Another leaves at 90 km/h from a station 300 km away, straight towards it. You’re on one of them.',
        opts: () => [
          { label: 'The slow one', hint: 'Recharge 24.', go: (x) => { heal(x.run, 24, x.ev); return 'slow'; } },
          { label: 'The fast one', hint: 'Get 8¢.', go: (x) => { pay(x.run, 8, x.ev); return 'fast'; } },
          { label: 'The fly', hint: 'Lose 15 battery. Pick a sticker.', go: (x) => { tire(x, 15); offer(x, rollStickers(x.run, E, 3)); return 'fly'; } },
        ],
      },
      slow: { text: 'They meet after exactly 2 hours, like the question says. You slept through it.' },
      fast: { text: 'They meet after exactly 2 hours, like the question says. There was 8¢ down the back of the seat.' },
      fly: { text: 'A fly goes back and forth between the two trains until they meet. That was you. You found a sticker on the way. On both ways.' },
    },
  },
  {
    id: 'zeno', title: 'Halfway there',
    need: (run) => run.battery < statsOf(run).maxBattery - 15,
    start: (x) => { x.data.cost = 1; },
    pages: {
      start: {
        text: ({ data }) => (data.cost === 1
          ? 'The charger is just over there. To reach it, first you have to get halfway. Then halfway again. The tortoise next to you has been here since the fifth century BC.'
          : 'You’re closer. You’re always closer.'),
        opts: (x) => {
          const missing = statsOf(x.run).maxBattery - x.run.battery;
          const { cost } = x.data;
          return [
            { label: 'Go halfway', hint: `Pay ${cost}¢. Recharge half of what’s missing: ${Math.ceil(missing / 2)}.`, need: (y) => y.run.cents >= cost! && missing > 0,
              go: (y) => { spend(y.run, cost!, y.ev); heal(y.run, Math.ceil(missing / 2), y.ev); y.data.cost! *= 2; return 'start'; } },
            { label: 'Stop here', go: () => 'stop' },
          ];
        },
      },
      stop: { text: 'You stop. The tortoise overtakes you.' },
    },
  },
  {
    id: 'theseus', title: 'Same calculator',
    pages: {
      start: {
        text: 'A repairman offers to replace your keys, one at a time, until every one of them is new. “Same calculator,” he says. “Or is it?”',
        opts: () => [
          { label: 'Do all of them', hint: 'Every key gets a random new digit. 4 of them get painted.',
            go: ({ run }) => {
              for (const i of keysOf(run)) run.pad[i] = makeKey(run, int(run, E, 10));
              for (const i of shuffle(run, E, keysOf(run)).slice(0, 4)) run.pad[i]!.f = rollCoat(run, E);
              return 'all';
            } },
          { label: 'Just this one', hint: 'Pick a key. It gets a random coat of paint.', target: 'key', go: ({ run }, at) => { run.pad[at]!.f = rollCoat(run, E); return 'one'; } },
          { label: 'Leave it alone', hint: 'Recharge 10.', go: (x) => { heal(x.run, 10, x.ev); return 'none'; } },
        ],
      },
      all: { text: 'He puts the old keys in a box. You hear him building something with them as you leave.' },
      one: { text: 'It’s 92% the same calculator.' },
      none: { text: 'You step into the same river twice, just to annoy him.' },
    },
  },
  {
    id: 'cat', title: 'A closed pencil case',
    pages: {
      start: {
        text: 'Somebody has left a pencil case. Until you open it there’s something in it, and there’s also nothing in it.',
        opts: () => [
          { label: 'Open it', hint: '1 in 2: 6¢, and pick an item. 1 in 2: nothing.', go: (x) => { if (chance(x.run, E, 0.5)) { pay(x.run, 6, x.ev); offer(x, rollItems(x.run, E, 3)); return 'full'; } return 'empty'; } },
          { label: 'Sell it shut', hint: 'Get 4¢.', go: (x) => { pay(x.run, 4, x.ev); return 'sold'; } },
        ],
      },
      full: { text: 'There’s something in it! There always was. There also wasn’t.' },
      empty: { text: 'Nothing. And now there’s definitely nothing.' },
      sold: { text: 'You describe it accurately. The buyer pays exactly half.' },
    },
  },
  {
    id: 'dollar', title: 'The missing dollar',
    pages: {
      start: {
        text: 'Three guests paid $30 for a $25 room. The bellboy gave them $1 back each and kept $2. So they paid 3 × 9, that’s 27, and he has 2, that’s 29. Everybody is crying.',
        opts: () => [
          { label: 'Explain what’s wrong with that', hint: 'Pick a flash card.', go: (x) => { offer(x, rollCards(x.run, E, 3)); return 'explain'; } },
          { label: 'Look for the dollar', hint: 'Lose 8 battery. Find 5 to 13¢.', go: (x) => { tire(x, 8); const n = 5 + int(x.run, E, 9); x.data.n = n; pay(x.run, n, x.ev); return 'look'; } },
          { label: 'Just give them one', hint: 'Pay 1¢. Pick something from lost property.', need: can(1), go: (x) => { spend(x.run, 1, x.ev); offer(x, rollItems(x.run, E, 3)); return 'give'; } },
        ],
      },
      explain: { text: 'The $2 is part of the 27. You take it away, you don’t add it on. Nobody thanks you, but it goes on a card.' },
      look: { text: ({ data }) => `You find ${data.n}¢ behind the reception desk. This makes the problem worse.` },
      give: { text: 'They stop crying at once. It was never about the maths.' },
    },
  },
  {
    id: 'prison', title: 'Separate rooms',
    pages: {
      start: {
        text: 'You and a 6 have been arrested. If you both keep quiet, you both go home. If one of you talks, the other one gets the blame. The 6 is quite a loyal number.',
        opts: () => [
          { label: 'Keep quiet', hint: '2 in 3: recharge 20, and 6¢. 1 in 3: lose 12 battery.',
            go: (x) => { if (chance(x.run, E, 2 / 3)) { heal(x.run, 20, x.ev); pay(x.run, 6, x.ev); return 'both'; } tire(x, 12); return 'fool'; } },
          { label: 'Talk', hint: '2 in 3: 11¢. 1 in 3: lose 6 battery.',
            go: (x) => { if (chance(x.run, E, 2 / 3)) { pay(x.run, 11, x.ev); return 'rat'; } tire(x, 6); return 'rats'; } },
        ],
      },
      both: { text: 'Nobody says a word. You share a taxi home and never speak of it.' },
      fool: { text: 'The 6 talked. It turned out to be a 9.' },
      rat: { text: 'You are free, and rich, and a 9 is what a 6 looks like from where it’s lying.' },
      rats: { text: 'You both talked. You talked over each other, in fact. It’s a very confusing recording.' },
    },
  },
  {
    id: 'ate', title: 'Why 6 was afraid',
    need: (run) => run.pad.some((k) => k?.d === 7) && run.pad.some((k) => k?.d === 9),
    pages: {
      start: {
        text: 'Why was 6 afraid of 7? The answer is standing in front of you, holding a fork, looking at your 9.',
        opts: () => [
          { label: 'Let it eat', hint: 'Lose a 9. Every 7 you have turns neon.',
            go: ({ run }) => { run.pad[run.pad.findIndex((k) => k?.d === 9)] = null; for (const k of run.pad) if (k?.d === 7) k.f = 'neon'; return 'ate'; } },
          { label: 'Stand in the way', hint: 'Lose 10 battery. Every 9 you have turns to gold.', go: (x) => { tire(x, 10); for (const k of x.run.pad) if (k?.d === 9) k.f = 'gold'; return 'safe'; } },
        ],
      },
      ate: { text: '7 8 9.' },
      safe: { text: 'The 9 is so grateful that it goes a funny colour.' },
    },
  },
  {
    id: 'nines', title: 'Nearly',
    pages: {
      start: {
        text: '0.999… sits down next to you. “I’m 1,” it says. “Not nearly 1. Exactly 1. Nobody ever believes me.”',
        opts: () => [
          { label: '“I believe you.”', hint: 'Get a neon 1.', go: (x) => { offer(x, [{ k: 'key', d: 1, f: 'neon' }]); return 'yes'; } },
          { label: '“Well. Nearly.”', hint: 'Lose 10 battery. 2 random patterns go up a level.',
            go: (x) => { tire(x, 10); const [a, b] = shuffle(x.run, E, PATTERNS); x.run.levels[a!]++; x.run.levels[b!]++; x.data.a = PATTERNS.indexOf(a!); x.data.b = PATTERNS.indexOf(b!); return 'no'; } },
        ],
      },
      yes: { text: 'It’s right, of course. It bursts into tears. It will never stop crying, but every tear is smaller than the last.' },
      no: { text: ({ data }) => `It gets out a pencil and proves it to you, four different ways, until morning. You learn a lot about ${PATTERN[PATTERNS[data.a!]!].name} and ${PATTERN[PATTERNS[data.b!]!].name}.` },
    },
  },
  {
    id: 'brackets', title: '6 ÷ 2(1 + 2)',
    pages: {
      start: {
        text: 'A class has been arguing about 6 ÷ 2(1 + 2) since nine o’clock this morning. A chair has been thrown. They would like you to settle it.',
        opts: () => [
          { label: '“It’s 9.”', hint: 'Get 9¢. Lose 9 battery.', go: (x) => { pay(x.run, 9, x.ev); tire(x, 9); return 'nine'; } },
          { label: '“It’s 1.”', hint: '1 random pattern goes up a level. Lose 1 battery.', go: (x) => { const p = pick(x.run, E, PATTERNS); x.run.levels[p]++; x.data.p = PATTERNS.indexOf(p); tire(x, 1); return 'one'; } },
          { label: '“Whoever wrote it should have used more brackets.”', hint: 'Recharge 12.', go: (x) => { heal(x.run, 12, x.ev); return 'more'; } },
        ],
      },
      nine: { text: 'Half the class cheers. The other half has more chairs.' },
      one: { text: ({ data }) => `Half the class cheers. One of them explains ${PATTERN[PATTERNS[data.p!]!].name} to you while you’re hiding under a desk.` },
      more: { text: 'There’s a long silence. Then, from the back, one person starts to clap.' },
    },
  },
  {
    id: 'barber', title: 'The barber',
    need: (run) => run.stickers.length > 0,
    pages: {
      start: {
        text: 'The barber shaves everyone in town who doesn’t shave themselves. He’d also like to swap stickers.',
        opts: () => [
          { label: 'Swap this one', hint: 'Pick a sticker. Get a random one that’s a step rarer.', target: 'sticker',
            go: (x, at) => {
              const old = x.run.stickers[at]!;
              const r = Math.min(2, STICKERS[old.id]!.rarity + 1);
              const [g] = rollStickers(x.run, E, 1, [0, r === 1 ? 1 : 0, r === 2 ? 1 : 0]);
              if (g?.k === 'sticker') { addSticker(x.run, g.id); x.run.stickers[at] = x.run.stickers.pop()!; x.data.at = at; }
              return 'swap';
            } },
          { label: '“So who shaves you?”', hint: 'Get 6¢.', go: (x) => { pay(x.run, 6, x.ev); return 'who'; } },
        ],
      },
      swap: { text: ({ run, data }) => `He gives you ${STICKERS[run.stickers[data.at ?? 0]?.id ?? '']?.name ?? 'nothing at all'}. You can’t tell if he has a beard.` },
      who: { text: 'He shuts the shop to think about it. The till is open. 6¢ of it is yours now.' },
    },
  },
  {
    id: 'newcomb', title: 'Two boxes',
    pages: {
      start: {
        text: 'Box A has 5¢ in it. You can see it. Box B has 15¢, or nothing: a machine that’s right 9 times in 10 has already guessed what you’ll do, and only filled B if it guessed you’d leave A alone.',
        opts: () => [
          { label: 'Take only box B', go: (x) => { if (chance(x.run, E, 0.9)) { pay(x.run, 15, x.ev); return 'one'; } return 'odd'; } },
          { label: 'Take both', go: (x) => { if (chance(x.run, E, 0.9)) { pay(x.run, 5, x.ev); return 'both'; } pay(x.run, 20, x.ev); return 'beat'; } },
        ],
      },
      one: { text: '15¢. The machine knew. It has always known. It would like you to feel spontaneous anyway.' },
      odd: { text: 'Empty. One time in ten the machine is wrong, and it was wrong about you. It’s very sorry.' },
      both: { text: '5¢ from A, and nothing at all from B. The machine doesn’t even look up.' },
      beat: { text: '20¢! You beat a machine that’s right 9 times in 10. You’ll be telling people about this for the rest of your life.' },
    },
  },
  {
    id: 'bridges', title: 'Seven bridges',
    pages: {
      start: {
        text: 'The city of Königsberg has seven bridges. Cross every one of them exactly once and you win a prize. People have been trying since before 1736.',
        opts: () => [
          { label: 'Have a go', hint: 'Lose 12 battery. Get 10¢.', go: (x) => { tire(x, 12); pay(x.run, 10, x.ev); return 'walk'; } },
          { label: 'Prove it can’t be done', hint: 'Pick a flash card.', go: (x) => { offer(x, rollCards(x.run, E, 3)); return 'euler'; } },
          { label: 'Build an eighth bridge', hint: 'Pay 5¢. Pick a sticker.', need: can(5), go: (x) => { spend(x.run, 5, x.ev); offer(x, rollStickers(x.run, E, 3, ODDS.elite)); return 'eight'; } },
        ],
      },
      walk: { text: 'You can’t do it. Nobody can. But people drop a lot of change on bridges.' },
      euler: { text: 'Every piece of land would need an even number of bridges, give or take the two ends. You have just invented graph theory.' },
      eight: { text: 'With eight it works. The judges look at the rules for a while and give you the prize.' },
    },
  },
  {
    id: 'birthday', title: 'The birthday party',
    pages: {
      start: {
        text: ({ run }) => `There are ${plural(digitsOn(run), 'key')} at this party. Get 23 people in a room and it’s more likely than not that two of them share a birthday.`,
        opts: (x) => {
          const n = pairs(x.run);
          return [
            { label: 'Count the matching keys', hint: `5¢ for every matching pair. You have ${plural(n, 'pair')}: ${5 * n}¢.`, need: () => n > 0, go: (y) => { pay(y.run, 5 * n, y.ev); return 'pairs'; } },
            { label: 'Invite a twin', hint: hasGap(x) ? 'Pay 3¢. Pick a key. Get another one just like it.' : 'You have no empty slot for it.', need: (y) => hasGap(y) && y.run.cents >= 3, target: 'key',
              go: (y, at) => { spend(y.run, 3, y.ev); const k = y.run.pad[at]!; y.run.pad[y.run.pad.indexOf(null)] = makeKey(y.run, k.d, k.f); return 'twin'; } },
            { label: 'Cut the cake', hint: 'Recharge 18.', go: (y) => { heal(y.run, 18, y.ev); return 'cake'; } },
          ];
        },
      },
      pairs: { text: 'They’re delighted. They have so much in common. Everybody chips in.' },
      twin: { text: 'They arrive in the same outfit and don’t speak to each other all night.' },
      cake: { text: 'You cut it into fractions. Three thirds of it are yours.' },
    },
  },
  {
    id: 'horn', title: 'The painted horn',
    start: (x) => { const [a, b] = shuffle(x.run, E, [0, 1, 2, 3, 4, 5, 6]); x.data.a = a!; x.data.b = b!; },
    pages: {
      start: {
        text: 'This horn holds exactly π litres of paint. The inside of it could never be painted, though: that goes on for ever. The shop has some paint left over.',
        opts: ({ data }) => [
          ...[data.a!, data.b!].map((i): Opt => {
            const f = COATS[i]!;
            return { label: `Paint a key ${FINISH[f].name.toLowerCase()}`, hint: FINISH[f].text, target: 'key', go: ({ run }, at) => { run.pad[at]!.f = f; return 'paint'; } };
          }),
          { label: 'Drink it', hint: 'Recharge 31.', go: (x) => { heal(x.run, 31, x.ev); return 'drink'; } },
        ],
      },
      paint: { text: 'It takes one coat. The horn is still going when you leave.' },
      drink: { text: 'All 3.1415926 litres of it. You feel transcendental.' },
    },
  },
  {
    id: 'monkeys', title: 'A typewriter',
    pages: {
      start: {
        text: 'A monkey has been hitting keys at random since the beginning of time. So far it has written all of Hamlet and a lot of rubbish. It holds out a hand for your calculator.',
        opts: (x) => [
          { label: 'Hand it over', hint: '1 of your operators, at random, becomes a random fancier one.',
            go: ({ run, data }) => {
              const at = int(run, E, run.ops.length);
              const pool = OP_IDS.filter((id) => OPS[id].rarity > 0 && !run.ops.some((o) => o.id === id));
              data.was = OP_IDS.indexOf(run.ops[at]!.id);
              run.ops[at] = { id: pick(run, E, pool), lv: run.ops[at]!.lv };
              data.is = OP_IDS.indexOf(run.ops[at]!.id);
              return 'hit';
            } },
          { label: 'Hand it a banana', hint: 'Pay 1¢. Get the Banana 4011 sticker.', need: (y) => y.run.cents >= 1 && !y.run.stickers.some((s) => s.id === 'banana'),
            go: (y) => { spend(y.run, 1, y.ev); offer(y, [{ k: 'sticker', id: 'banana' }]); return 'banana'; } },
          { label: 'Read Hamlet', hint: `Recharge ${x.run.battery < 40 ? 24 : 14}.`, go: (y) => { heal(y.run, y.run.battery < 40 ? 24 : 14, y.ev); return 'read'; } },
        ],
      },
      hit: { text: ({ data }) => `It hits ${OPS[OP_IDS[data.was!]!].sym} very hard with a rock. It’s ${OPS[OP_IDS[data.is!]!].sym} now. “To be,” says the monkey.` },
      banana: { text: 'It gives you the sticker off the banana. It’s been saving them.' },
      read: { text: 'It’s very good. There’s a typo on the last page.' },
    },
  },
  {
    id: 'margin', title: 'In the margin',
    need: (run) => statsOf(run).slots > 3,
    pages: {
      start: {
        text: '“I have found a truly wonderful proof of this,” says the note in the book, “but this margin is too small to write it in.”',
        opts: (x) => [
          { label: 'Make the margin wider', hint: `One sticker slot fewer, for good${x.run.stickers.length >= statsOf(x.run).slots ? ', and the last sticker comes off' : ''}. Every pattern goes up a level.`,
            go: ({ run }) => {
              run.perm.slots = (run.perm.slots ?? 0) - 1;
              while (run.stickers.length > statsOf(run).slots) run.stickers.pop();
              for (const p of PATTERNS) run.levels[p]++;
              return 'wide';
            } },
          { label: 'Wait', hint: 'CUBE goes up 3 levels.', go: ({ run }) => { run.levels.cube += 3; return 'wait'; } },
        ],
      },
      wide: { text: 'You take a pair of scissors to the page. The proof is truly wonderful. You are the only person who has ever read it.' },
      wait: { text: 'Somebody else works it out 358 years later. It takes well over a hundred pages.' },
    },
  },
  {
    id: 'gauss', title: 'Busy work',
    pages: {
      start: {
        text: 'The teacher wants an hour of peace, so the class has to add up every number from 1 to 100.',
        opts: (x) => [
          { label: 'Add them up', hint: 'Lose 14 battery. Get 12¢.', go: (y) => { tire(y, 14); pay(y.run, 12, y.ev); return 'slow'; } },
          { label: 'Do 50 × 101', hint: x.run.ops.some((o) => o.id === 'sum') ? 'Your Σ goes up a level.' : 'Get the Σ operator.', go: (y) => { offer(y, [{ k: 'op', id: 'sum', lv: 1 }]); return 'fast'; } },
          { label: 'Look out of the window', hint: 'Recharge 14.', go: (y) => { heal(y.run, 14, y.ev); return 'window'; } },
        ],
      },
      slow: { text: 'You lose count at 73 and start again. It comes to 5050. The teacher checks it, which takes another hour.' },
      fast: { text: '5050. It takes you eight seconds. The teacher stares at you, and at the clock, and at the 59 minutes that are left on it.' },
      window: { text: 'A bird goes past. Then another bird. You don’t add them up.' },
    },
  },
  {
    id: 'heap', title: 'Is this a heap?',
    start: (x) => { x.data.n = 3; },
    pages: {
      start: {
        text: ({ data }) => (data.n === 3
          ? 'One cent isn’t a heap. And if something isn’t a heap, adding a cent or two can’t suddenly make it one. There’s 3¢ on the table.'
          : `${data.n}¢. Not a heap. You’re almost sure.`),
        opts: ({ data }) => [
          { label: 'Add 2¢ more', hint: '1 in 7: it’s a heap, and it falls on you. Lose it, and 6 battery.', go: (x) => { if (chance(x.run, E, 1 / 7)) { tire(x, 6); return 'heap'; } x.data.n! += 2; return 'start'; } },
          { label: `Take the ${data.n}¢`, go: (x) => { pay(x.run, x.data.n!, x.ev); return 'took'; } },
        ],
      },
      heap: { text: ({ data }) => `${data.n! + 2}¢ is a heap. Now you know. You’re underneath it.` },
      took: { text: 'You put them in your pocket, where they’re just some coins.' },
    },
  },
  {
    id: 'recess', title: 'Recess',
    start: (x) => { x.data.coat = int(x.run, E, 7); },
    pages: {
      start: {
        text: 'Fifteen minutes. The sun is out and nobody’s adding anything.',
        opts: ({ data }) => {
          const f = COATS[data.coat!]!;
          return [
            { label: 'Lie in the sun', hint: 'Recharge 35.', go: (x) => { heal(x.run, 35, x.ev); return 'sun'; } },
            { label: 'Practise', hint: 'Pick a flash card.', go: (x) => { offer(x, rollCards(x.run, E, 3)); return 'cards'; } },
            { label: `Paint a key ${FINISH[f].name.toLowerCase()}`, hint: FINISH[f].text, target: 'key', go: ({ run }, at) => { run.pad[at]!.f = f; return 'paint'; } },
          ];
        },
      },
      sun: { text: 'You’re solar powered, it turns out. A bit.' },
      cards: { text: 'You test yourself behind the bike sheds.' },
      paint: { text: 'You get some on your shoes.' },
    },
  },
];

const COATS: FinishId[] = ['gold', 'neon', 'glass', 'rubber', 'steel', 'twin', 'solar'];

function pairs(run: Run): number {
  const n = new Array<number>(10).fill(0);
  for (const k of run.pad) if (k) n[k.d]!++;
  return n.reduce((sum, c) => sum + Math.floor(c / 2), 0);
}

export const EVENTS: Record<string, EventDef> = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const EVENT_IDS = LIST.map((e) => e.id).filter((id) => id !== 'recess');
