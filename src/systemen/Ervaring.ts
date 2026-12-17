// Ervaringspunten (XP) en verbeteringen van de held (stap K4).
// Elke verslagen zombie geeft XP. Bij genoeg XP krijg je een verbeterpunt; dat besteed je overdag of in de pauze
// in het bord "Held" aan meer leven, sneller lopen of meer dragen. Elke verbetering heeft een paar niveaus.
// Blijft als de held doodgaat; bij game over (vuur uit) gaat alles voorlopig terug naar nul.

import { instellingen } from '../config/instellingen';

export type Verbetering = 'leven' | 'snelheid' | 'dragen';
export const verbeteringen: readonly Verbetering[] = ['leven', 'snelheid', 'dragen'];

export class Ervaring {
  /** Alle XP samen. */
  xp = 0;
  /** Hoeveel verbeterpunten je in totaal verdiend hebt. */
  private verdiend = 0;
  /** Verbeterpunten die je nog kunt besteden. */
  punten = 0;
  /** Het niveau van elke verbetering (0 = niet verbeterd). */
  readonly niveau: Record<Verbetering, number> = { leven: 0, snelheid: 0, dragen: 0 };

  /** Zoveel XP heb je nodig voor verbeterpunt nummer `n` (vanaf 1), opgeteld vanaf nul. */
  private grens(n: number): number {
    const { eersteVerbeterpunt, erbijPerVerbeterpunt } = instellingen.ervaring;
    // 50, 50+75, 50+75+100, ...
    return n * eersteVerbeterpunt + ((n * (n - 1)) / 2) * erbijPerVerbeterpunt;
  }

  /** XP erbij. Geeft het aantal nieuwe verbeterpunten. */
  erbij(aantal: number): number {
    this.xp += aantal;
    let nieuw = 0;
    while (this.xp >= this.grens(this.verdiend + 1)) {
      this.verdiend++;
      this.punten++;
      nieuw++;
    }
    return nieuw;
  }

  /** Hoe ver je bent naar het volgende verbeterpunt (0 tot 1), voor het balkje. */
  get voortgang(): number {
    const vorige = this.grens(this.verdiend);
    const volgende = this.grens(this.verdiend + 1);
    return (this.xp - vorige) / (volgende - vorige);
  }

  maxNiveau(soort: Verbetering): number {
    return instellingen.ervaring[soort].niveaus;
  }

  kanBesteden(soort: Verbetering): boolean {
    return this.punten > 0 && this.niveau[soort] < this.maxNiveau(soort);
  }

  /** Eén verbeterpunt terugzetten (het bord "Held" laat dat alleen toe voor punten van deze keer). */
  zetTerug(soort: Verbetering): boolean {
    if (this.niveau[soort] <= 0) return false;
    this.niveau[soort]--;
    this.punten++;
    return true;
  }

  /** Eén verbeterpunt besteden. Geeft false als het niet kan. */
  besteed(soort: Verbetering): boolean {
    if (!this.kanBesteden(soort)) return false;
    this.punten--;
    this.niveau[soort]++;
    return true;
  }

  /** Extra leven bovenop het gewone leven van de held. */
  get extraLeven(): number {
    return this.niveau.leven * instellingen.ervaring.leven.perNiveau;
  }

  /** Loopsnelheid keer dit getal (1 = gewoon). */
  get snelheidKeer(): number {
    return 1 + this.niveau.snelheid * instellingen.ervaring.snelheid.perNiveau;
  }

  /** Hoeveel stammen de held tegelijk kan dragen (werkt vanaf stap K8). */
  get dragen(): number {
    const d = instellingen.ervaring.dragen;
    return d.basis + this.niveau.dragen * d.perNiveau;
  }

  /** Game over: alles terug naar nul. */
  nulZetten(): void {
    this.xp = 0;
    this.verdiend = 0;
    this.punten = 0;
    for (const s of verbeteringen) this.niveau[s] = 0;
  }
}
