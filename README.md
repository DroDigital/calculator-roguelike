# Carry the One

A calculator roguelike. Somebody divided by zero and the numbers went bad. All but One.

**Digits are ammo. Operators are weapons. `=` is the trigger.**

![The cover, a fight, a word problem and the school store](docs/phones.webp)

You already know how to play: type a sum, press `=`. The number you're fighting *is* its own health, so a hit takes
it down in front of you. The calculator does the maths. You decide which sum is worth doing.

- Pressing `=` again repeats the last bit, like any pocket calculator. That's the combo system.
- The display is only so wide. Go past the end and you get an error. That's the push-your-luck.
- 729 is a square and a cube. 37 × 9 is 333. 7738 upside down says BELL. Special numbers hit harder, and all of them
  are real.

## Play

```sh
npm install
npm run dev
```

`npm run build` makes `dist/index.html`: the whole game in one file. Open it, email it, put it on any web host. It
never touches the network, and your progress stays in your browser.

It's made for a phone held upright, and works sideways, on tablets and on a desktop, by touch, mouse or keyboard.

## The rules

| | |
|---|---|
| **Your hand** | Six keys light up each turn. Those are the digits you can use. |
| **A turn** | Three presses of `=`, and each one hits. |
| **A hit** | The answer × the red number. The red number goes up with every digit in the chain, with operators, stickers and special keys, and with patterns such as PRIME, SQUARE, MIRROR and WORD. |
| **Chains** | Carry on from an answer with another operator and the red number keeps climbing. |
| **Errors** | An answer too long for the display does nothing, ends your turn and costs 10 battery. So does dividing by zero. |
| **Battery** | Your health. Whatever survives your turn takes a bite. |
| **Perfect zero** | Finish a number with next to nothing to spare for 10 battery and 4¢. |
| **C** | Swaps the digits you've typed, or your whole hand. Three a fight. |

`×` grows, `+` adds to the red number, `−` recharges you, `÷` halves the next bite. There are twelve more to find.

On a keyboard: digits, `+ - * /`, Enter for `=`, Backspace to undo, C to clear, End to end the turn, `?` for the
formula sheet.

## What's in the book

Six chapters, each with a test at the end, and a last sum nobody's supposed to do.

7 calculators, 10 grades of difficulty, 68 stickers, 16 operators, 8 kinds of special key, 16 items, 47 numbers to
fight, 24 word problems, 229 upside-down words, 133 famous numbers, a new homework run every day (the same one for
everybody, with a result to copy for a friend), and an endless mode
for when you've finished.

![Pi Rate, near the end of the book, on a desktop](docs/desktop.webp)

## Working on it

```sh
npm test         # rules, content, saves, and thousands of random moves
npm run build    # type-checks, then builds the single file
npm run sim      # simulated players, for balance: npm run sim -- skill=casual runs=200 grade=3
```

- `src/engine` is the game: plain data in, plain data out, no browser. The same seed always gives the same run.
- `src/ui` draws it and holds no rules. Every picture is drawn in code and every sound is made in the browser.
- `docs/DESIGN.md` says what the game is trying to be, and why.

TypeScript, [Preact](https://preactjs.com) and [Vite](https://vite.dev). The typefaces are all free ones; who made them
is in [LICENSES.md](src/ui/fonts/LICENSES.md).
