// Aaneengesloten gebieden op een raster (sinds 0.55.0, deel B): welke vakjes zijn met elkaar verbonden (naar boven, onder,
// links en rechts)? Gewone TypeScript zonder Phaser (WERKAFSPRAKEN punt 10).
//
// Vakje voor vakje aflopen vanaf één punt kost op een kaart van 480 x 480 vakjes wel 8 ms. Hier gaan we één keer rij voor
// rij over het raster: elk aaneengesloten stukje van een rij krijgt een nummer, en raakt het een stukje in de rij erboven,
// dan horen die twee bij elkaar. Dat kost ongeveer 1 ms. Daarna is "zijn deze twee verbonden?" alleen nog opzoeken.

export class Gebieden {
  /** Per vakje het nummer van zijn stukje rij, of -1 als het dicht is. */
  private readonly nummer: Int32Array;
  /** Per stukje: het stukje waar het aan vastzit. Wijst het naar zichzelf, dan is het het eerste van zijn gebied. */
  private readonly ouder: Int32Array;

  constructor(
    private readonly breed: number,
    private readonly hoog: number,
  ) {
    this.nummer = new Int32Array(breed * hoog).fill(-1);
    this.ouder = new Int32Array(Math.ceil(breed / 2) * hoog + 1);
  }

  /** Opnieuw nummeren. Een vakje met waarde w (0, 1, 2, ...) is begaanbaar als bit w in `open` aan staat. */
  vul(vakken: Uint8Array, open: number): void {
    const { breed, hoog, nummer, ouder } = this;
    let n = 0;
    for (let y = 0; y < hoog; y++) {
      const eind = (y + 1) * breed;
      let nr = -1;
      let boven = -1;
      for (let i = y * breed; i < eind; i++) {
        if (((open >> vakken[i]) & 1) === 0) {
          nummer[i] = -1;
          nr = -1;
          continue;
        }
        if (nr < 0) {
          nr = n++;
          ouder[nr] = nr;
          boven = -1;
        }
        nummer[i] = nr;
        if (y === 0) continue;
        const b = nummer[i - breed];
        if (b < 0 || b === boven) continue;
        boven = b;
        const p = eerste(ouder, nr);
        const q = eerste(ouder, b);
        if (p < q) ouder[q] = p;
        else ouder[p] = q;
      }
    }
  }

  /** Het gebied van vakje i: twee vakjes met hetzelfde getal zijn verbonden. -1 als het vakje dicht is. */
  van(i: number): number {
    const n = this.nummer[i];
    return n < 0 ? -1 : eerste(this.ouder, n);
  }

  /** Zijn deze twee vakjes met elkaar verbonden? (Een dicht vakje is met niets verbonden.) */
  verbonden(a: number, b: number): boolean {
    const g = this.van(a);
    return g >= 0 && g === this.van(b);
  }
}

/** Het eerste stukje van het gebied waar stukje i bij hoort (en de weg erheen meteen korter maken). */
function eerste(ouder: Int32Array, i: number): number {
  while (ouder[i] !== i) {
    ouder[i] = ouder[ouder[i]];
    i = ouder[i];
  }
  return i;
}
