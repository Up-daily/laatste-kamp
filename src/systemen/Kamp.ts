// Het kamp rond het kampvuur: zijn niveau en de bouwgrens.
// - De bouwgrens is het gebied rond het vuur waarbinnen de speler later muren mag bouwen. Hoe hoger het niveau
//   van het kamp, hoe groter (instellingen.kamp.bouwgrens). Nu is het altijd niveau 1.
// - Zombies verschijnen nooit binnen de bouwgrens plus een vaste extra afstand (instellingen.zombies.verschijnBuitenGrens).
// - De bouwgrens wordt niet getekend, behalve in testmodus (een dunne cirkel, met erbuiten de grens voor zombies).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import { isTestmodus } from './proefomgeving';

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
  /** De lijnen voor testmodus. */
  private readonly lijnen: Phaser.GameObjects.Graphics;
  private getekendVoor = 0;
  /** Grenzen tekenen? Alleen in testmodus ("Testmodus uit" zet dit uit). */
  toonGrens = isTestmodus();

  constructor(
    scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    diepte: number,
  ) {
    this.lijnen = scene.add.graphics().setDepth(diepte).setVisible(false);
  }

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

  /** Alleen in testmodus: de bouwgrens en de grens voor zombies tekenen. */
  update(): void {
    this.lijnen.setVisible(this.toonGrens);
    if (!this.toonGrens || this.getekendVoor === this.niveau) return;
    this.getekendVoor = this.niveau;
    this.lijnen
      .clear()
      .lineStyle(3, palet.gloed.getal, 0.45)
      .strokeCircle(this.x, this.y, this.bouwgrens)
      .lineStyle(2, palet.roest.getal, 0.4)
      .strokeCircle(this.x, this.y, this.verschijnVanaf);
  }
}
