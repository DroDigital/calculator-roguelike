# Carry the One: design

> Somebody divided by zero. The numbers went bad. All but One.
> Carry the One to the end of the book.

A calculator roguelike. You already know how to play: type a sum, press `=`.

**Digits are ammo. Operators are weapons. `=` is the trigger.**

## Why this and not something else

Other maths roguelikes mostly ask you to *hit a target number*. That makes the calculator a puzzle and
the choices obvious (+1 or +2?). Here the calculator is a weapon, and the fun comes from three things a real
pocket calculator already does:

1. **Pressing `=` again repeats the last operation.** Every child finds this out, mashes `=`, and watches the
   number explode. That is the combo system.
2. **The display is only so wide.** Go past it and you get `E`. That is the push-your-luck.
3. **Numbers have personalities.** 729 is a square and a cube. 7 + 30 stays prime five times in a row.
   37 × 9 is 333, and `+` `=` `=` after it goes 666, 999. 7738 turned upside down says BELL. That is the critical-hit
   system, and none of it had to be invented.

So the content is not just the list of stickers; it is arithmetic itself, and players bring home real facts.

### Goals

- Understood in ten seconds by anyone who has held a calculator; still revealing things after ten hours.
- Every key press gives something back: the number moves, the multiplier ticks, a sound plays.
- The calculator does the maths, the player does the damage. Nobody should need mental arithmetic to do well.
- One coherent world: a school maths textbook in which the numbers have gone feral.

### Anti-goals

- Not edutainment, not a quiz, no timers.
- No turn where one play is plainly the best and also the same as last turn.
- No hidden sums: if the game knows what `=` will do, it shows you.

## The core rules

| Rule | Detail |
|---|---|
| Lit keys | The keypad is your deck. Each turn six of its keys light up; those are the digits you may use. Unused ones stay lit. |
| Numbers | Up to two digits each. |
| Calculations | Three `=` a turn. Every one hits. |
| Damage | **result × multiplier**. The multiplier starts at the number of digits used in this chain. |
| Chains | Carry on from a result with another operator. The digits keep counting, so the multiplier climbs. |
| Repeat | `=` on its own repeats the last operation. An operator with no second number uses the display itself: `9 × =` is 81. |
| Overflow | A result wider than the display is an error: no damage, the turn ends, 10 battery gone. Dividing by zero is the same. |
| Patterns | PRIME, SQUARE, CUBE, MIRROR, REPEAT, STAIRS, ROUND, 2ⁿ, TRIANGLE, FIBONACCI, WORD and FAMOUS add to the multiplier. They stack. |
| C | Throws away the digits you have typed (or the whole hand) and lights new ones. Three per fight. |
| Battery | Your health. A number that survives your turn takes a bite. |
| Perfect zero | Finish a number with no more than 1% of its full size to spare: 10 battery and 4¢. |

The four starting operators each have a job: `×` grows, `+` adds multiplier, `−` recharges the battery and
`÷` halves the next bite.

The immediate-execution calculator model is deliberate: pressing an operator when a sum is already complete works
that sum out first, which counts as an `=`, exactly like the real thing.

## The run

Six chapters: Arithmetic, Geometry, Algebra, Statistics, Calculus, Zero. Each one is

`problem → choice → choice → school store → chapter test`

Choices are doors that show what is behind them: which number, its trick, and what kind of reward you get. The test at
the end is on the page from the start, so there is something to build towards. Beating it recharges you and mends one
more digit of the display (3 → 8), which multiplies everything by ten and retires last chapter's favourite sum.

**What you build**

- **Keypad**: twelve slots, ten of them filled. Swap, add, coat or pop off keys. Duplicates and gaps are both strategies.
- **Operators**: four slots. New ones change what mashing `=` does, and each one breeds a pattern: `〃` writes a
  number twice (REPEAT), `⇋` mirrors it (MIRROR), `Σ` piles it up (TRIANGLE), `P→` finds the next prime.
- **Stickers**: the relics. Five slots, scored left to right, so order matters.
- **Flash cards** raise a pattern's level.
- **Pockets**: two, for one-shot items.

**Word problems** are the events: Monty Hall, Hilbert's Hotel, the trolley, Banach–Tarski, Newcomb's box. The effects follow the maths
(everyone in the Hotel moves up one, so every key goes up by 1).

## The enemy is the number

Each enemy *is* its remaining health, set in its own typeface, with eyes. Hit it and the digits fall. Quirks are
one sentence long and change which sums are good: *even results do half*, *a hit must beat the last one*,
*results are read backwards*. Bosses are the same idea with sharper teeth.

The last one is Zero. It counts up instead of down, and turns your keys into noughts. When it overflows there is only one
sum left on the keypad, and nobody is supposed to do it.

## Look and sound

- 1960s maths textbook covers: flat colour, big shapes, one palette per chapter.
- One believable pocket calculator, with an LCD whose unlit segments show, and masking tape over the broken digits.
- Relics are actual stickers: fruit labels, QC stamps, warning triangles, gold stars.
- A paper tape shows your work. Rewards are receipts. Losing gets you a graded paper.
- Dry, short, deadpan writing. The jokes never hide a rule.
- All sound is synthesised in the browser. Digits are a pentatonic scale, so typing makes little tunes.

## Technical shape

- `src/engine`: pure, deterministic, no DOM. A run is plain JSON. `act(run, action)` changes it and returns
  events for the interface to play. Every random draw comes from a named, seeded stream, so a seed is a run.
- `src/ui`: Preact. Shows the engine's state and animates its events; holds no rules. The run is always a step ahead of
  the screen, so an animation can be hurried, skipped or even fail without changing what happened.
- `tools/sim.ts`: players of different skill play thousands of runs through the same `act()`. Balance numbers
  come from there.
- One self-contained HTML file. No server, no network, no tracking. Progress lives in `localStorage`.
