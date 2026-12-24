// Het kamp rond het kampvuur: zijn niveau en de bouwgrens.
// - De bouwgrens is het gebied rond het vuur waarbinnen de speler later muren mag bouwen. Hoe hoger het niveau
//   van het kamp, hoe groter (instellingen.kamp.bouwgrens). Sinds 0.49.0 (deel I) is het niveau dat van je eigen woning
//   naast het vuur (zie woning.ts; Bouwwerken zet het via de scène).
// - Zombies verschijnen nooit binnen de bouwgrens plus een vaste extra afstand (instellingen.zombies.verschijnBuitenGrens).
// - De bouwgrens wordt niet getekend (ook niet in testmodus). Hij wordt pas zichtbaar als de speler een bouwtekening
//   gaat plaatsen (latere stap).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';

/**
 * Iets waar geen zombie mag verschijnen (de bouwgrens van het kamp, en later gebouwen en muren).
 * Alles wat deze regel heeft, zet zich in Zombies.verboden; de zombies houden er dan vanzelf rekening mee.
 */
export interface VerschijnVerbod {
  /** Mag er op (x, y) geen zombie verschijnen? */
  verbiedt(x: number, y: number): boolean;
}

export class Kamp implements VerschijnVerbod {
  /** Het niveau van het kamp (later hoger met bankjes, een tent, een huis). */
  niveau = 1;

  constructor(
    readonly x: number,
    readonly y: number,
  ) {}

  /** Straal van de bouwgrens (beeldpunten), bij het huidige niveau. */
  get bouwgrens(): number {
    const lijst = instellingen.kamp.bouwgrens;
    return lijst[Phaser.Math.Clamp(this.niveau, 1, lijst.length) - 1];
  }

  /** Dichter bij het vuur dan dit verschijnen geen zombies. */
  get verschijnVanaf(): number {
    return this.bouwgrens + instellingen.zombies.verschijnBuitenGrens;
  }

  /** Ligt (x, y) binnen de bouwgrens? */
  binnenBouwgrens(x: number, y: number): boolean {
    return (x - this.x) ** 2 + (y - this.y) ** 2 < this.bouwgrens ** 2;
  }

  verbiedt(x: number, y: number): boolean {
    return (x - this.x) ** 2 + (y - this.y) ** 2 < this.verschijnVanaf ** 2;
  }
}
