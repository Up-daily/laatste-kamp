// Het harde land op een raster (sinds 0.55.0, deel B): per vakje of daar rivier, meer of berg is. Gewone TypeScript zonder
// Phaser (WERKAFSPRAKEN punt 10).
//
// Het land zelf verandert nooit. Alleen waar een brug, kanaal of tunnel ligt, is het anders. Daarom komt het vaste land
// één keer van het landschap (uitgerekend bij het laden: dat is het zware werk), en kijken we daarna alleen nog naar de
// vakjes rond zo'n brug, kanaal of tunnel. Eerst ging bij elke brug en elk stukje kanaal de hele kaart opnieuw; op een
// telefoon was dat een hapering.

/** Een rechthoek: in beeldpunten, of in vakjes (dan horen de vakjes op de rand erbij). */
export interface Vlak {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Wat het raster van het land wil weten. */
export interface LandBron {
  /** Gaat omhoog als er een brug, kanaal of tunnel bij komt of weggaat. */
  readonly versie: number;
  /** Is het op (x, y) hard, zoals het nu is? */
  hard(x: number, y: number): boolean;
  /**
   * Het land zonder bruggen, kanalen en tunnels, op vakjes van `cel` (1 = hard). Dat verandert nooit. Ontbreekt dit of
   * `gemaakt`, dan gaat bij elke verandering het hele raster opnieuw.
   */
  vastHard?(cel: number, breed: number, hoog: number): Uint8Array;
  /** De rechthoeken (in beeldpunten) waar nu een brug, kanaal of tunnel ligt: alleen daar is het land anders. */
  readonly gemaakt?: readonly Vlak[];
}

const NIETS: readonly Vlak[] = [];

export class LandRaster {
  /** Per vakje: 1 als het midden ervan hard is. Bijgewerkt door bij(). */
  readonly hard: Uint8Array;
  private versie = NaN;
  /** De vakjes waar het raster nu anders kan zijn dan het vaste land. */
  private anders: Vlak[] = [];

  constructor(
    private readonly bron: LandBron,
    private readonly cel: number,
    private readonly breed: number,
    private readonly hoog: number,
  ) {
    this.hard = new Uint8Array(breed * hoog);
    if (bron.vastHard) this.hard.set(bron.vastHard(cel, breed, hoog));
  }

  /** Bijwerken na een brug, kanaal of tunnel. Geeft de stukken (in vakjes) die opnieuw bekeken zijn; leeg als er niets was. */
  bij(): readonly Vlak[] {
    const { bron, cel, breed, hoog, hard } = this;
    if (this.versie === bron.versie) return NIETS;
    this.versie = bron.versie;
    const vast = bron.gemaakt && bron.vastHard ? bron.vastHard(cel, breed, hoog) : null;
    if (!vast || !bron.gemaakt) {
      const alles = { x0: 0, y0: 0, x1: breed - 1, y1: hoog - 1 };
      this.vul(alles);
      return [alles];
    }
    const nu: Vlak[] = [];
    for (const v of bron.gemaakt) {
      const vak = {
        x0: Math.max(0, Math.floor(v.x0 / cel)),
        y0: Math.max(0, Math.floor(v.y0 / cel)),
        x1: Math.min(breed - 1, Math.floor(v.x1 / cel)),
        y1: Math.min(hoog - 1, Math.floor(v.y1 / cel)),
      };
      if (vak.x0 <= vak.x1 && vak.y0 <= vak.y1) nu.push(vak);
    }
    // Waar eerst iets lag: terug naar het vaste land. Daarna wat er nu ligt.
    for (const v of this.anders) for (let y = v.y0; y <= v.y1; y++) hard.set(vast.subarray(y * breed + v.x0, y * breed + v.x1 + 1), y * breed + v.x0);
    for (const v of nu) this.vul(v);
    const bekeken = [...this.anders, ...nu];
    this.anders = nu;
    return bekeken;
  }

  private vul(v: Vlak): void {
    const { bron, cel, breed, hard } = this;
    for (let y = v.y0; y <= v.y1; y++) {
      for (let x = v.x0; x <= v.x1; x++) hard[y * breed + x] = bron.hard((x + 0.5) * cel, (y + 0.5) * cel) ? 1 : 0;
    }
  }
}
