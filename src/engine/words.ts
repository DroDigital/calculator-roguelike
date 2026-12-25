// Calculator spelling: turn the display upside down and some numbers are words.
//   0→O  1→I  2→Z  3→E  4→h  5→S  6→g  7→L  8→B  9→G
// A word that ends in O would need a leading zero, so hELLO has to stay on the title screen.

const LIST = `
she see his big lie ooh bob leg shh beg lee gee oil egg ill heh log gig gob bee sis sol hog biz gel sob eel
zee bog hoe lei lib sos bib zig ebb lob obi hob
hell else goes high lose boss bill less sell hole legs size bell eggs hill sees lies shoe gosh loss geez hose
soil heel boil bees sole logs slob sigh sobs boob lobe gill gigs hogs begs oils isle eels blob glee hiss egos
glib bile zoos blog ooze hoes ills sill ogle oboe bibs bobs bogs boos slog ebbs glob ibis bios libs loll loos
sloe hobs gels oohs lobs gobs ghee zigs
shoes loose bless bills hills bible sighs holes shell bells goose booze heels loses belle boobs sells globe
seize bliss sizes siege boils geese gloss beige gills liege bilge libel hoses bozos soles slobs highs lobes
bogie solos logos silos blobs globs hobos isles oozes belie sills soils blogs slosh oboes shies bezel sigil
slogs ogles
shells boogie losses bosses sleigh gobble oblige lilies giggle bibles helios hisses sizzle obsess goggle
boggle globes hobble hellos seizes bogies holies bobble beiges igloos sieges belies sheesh libels googol
giggles goggles hobbies bellies boobies hellish blesses gigolos besiege lobbies boggles legible sizzles
obliges legless boogies gobbles hobbles eggless sleighs sillies lollies
eligible hellhole shoeless eggshell besieges obsesses glossies lossless
`.trim().split(/\s+/);

const DIGITS: Record<string, string[]> = {
  o: ['0'], i: ['1'], z: ['2'], e: ['3'], h: ['4'], s: ['5'], l: ['7'], b: ['8'], g: ['6', '9'],
};

/** number → the word it spells upside down */
export const WORDS: ReadonlyMap<number, string> = (() => {
  const map = new Map<number, string>();
  for (const word of LIST) {
    let forms = [''];
    for (const letter of word) forms = forms.flatMap((f) => DIGITS[letter]!.map((d) => d + f));
    for (const f of forms) if (f[0] !== '0') map.set(Number(f), word);
  }
  return map;
})();

const SORTED = [...WORDS.keys()].sort((a, b) => a - b);

/** The closest number that is a word, if there is one within `reach`. */
export function nearestWord(n: number, reach: number): number | null {
  let lo = 0;
  let hi = SORTED.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (SORTED[mid]! < n) lo = mid + 1;
    else hi = mid;
  }
  let best: number | null = null;
  for (const w of [SORTED[lo - 1], SORTED[lo]]) {
    if (w !== undefined && Math.abs(w - n) <= reach && (best === null || Math.abs(w - n) < Math.abs(best - n))) best = w;
  }
  return best;
}
