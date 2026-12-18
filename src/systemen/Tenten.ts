// Tenten (stap B3): slaapplekken, en de plek waar eten bewaard wordt.
// Je begint met je eigen tentje naast het kampvuur; dat blijft altijd staan, ook bij game over (besluit 15).
// In elke tent passen een paar blikjes eten (instellingen.tent.eten). Draagt de held eten en loopt hij langs een tent
// met ruimte, dan legt hij het er vanzelf in. Iedereen eet één keer per dag uit een tent.
// Later (B6) maak je zelf tenten van lappen; die komen dan ook in deze lijst.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type TentBeeld } from '../uiterlijk/uiterlijk';
import type { Vorm } from './Bouwwerken';

/** Eén tent. */
export interface Tent extends Vorm {
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel eten ligt erin. */
  eten: number;
  /** Zoveel mensen kunnen erin slapen (de eigen tent: alleen de held). */
  slaapplekken: number;
  /** De eigen tent van de held (blijft altijd staan). */
  eigen: boolean;
  beeld: TentBeeld;
}

/** Afstand van punt p tot een rechthoek (0 als p erin ligt). */
function totVlak(px: number, py: number, v: Vorm): number {
  const dx = Math.max(v.ax - px, 0, px - v.bx);
  const dy = Math.max(v.ay - py, 0, py - v.by);
  return Math.sqrt(dx * dx + dy * dy);
}

export class Tenten {
  readonly lijst: Tent[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    eigenX: number,
    eigenY: number,
  ) {
    this.lijst.push(this.maak(eigenX, eigenY, true));
  }

  /** Zoveel eten ligt er in alle tenten samen. */
  get eten(): number {
    let n = 0;
    for (const t of this.lijst) n += t.eten;
    return n;
  }

  /** De rechthoeken van alle tenten: daar kan niets anders gebouwd worden. */
  get vlakken(): readonly Vorm[] {
    return this.lijst;
  }

  /**
   * De held (op p) draagt `aantal` eten: ligt er een tent met ruimte binnen bereik, dan legt hij er zoveel in als
   * past. Geeft de tent en hoeveel er in ging, of null.
   */
  legNeer(p: { x: number; y: number }, aantal: number): { tent: Tent; aantal: number } | null {
    if (aantal <= 0) return null;
    const max = instellingen.tent.eten;
    for (const t of this.lijst) {
      if (t.eten >= max || totVlak(p.x, p.y, t) > instellingen.tent.legBereik) continue;
      const erin = Math.min(aantal, max - t.eten);
      this.zet(t, t.eten + erin);
      return { tent: t, aantal: erin };
    }
    return null;
  }

  /** Eén eten uit een tent halen om op te eten (eerst uit de eigen tent). Geeft de tent, of null als er niets is. */
  pakEen(): Tent | null {
    const t = this.lijst.find((x) => x.eten > 0);
    if (!t) return null;
    this.zet(t, t.eten - 1);
    return t;
  }

  /** Testmenu: eten in de tenten leggen. Geeft hoeveel er niet meer in paste. */
  vul(aantal: number): number {
    let over = aantal;
    for (const t of this.lijst) {
      const erin = Math.min(over, instellingen.tent.eten - t.eten);
      if (erin > 0) this.zet(t, t.eten + erin);
      over -= erin;
    }
    return over;
  }

  /** Game over: de eigen tent blijft staan (leeg), andere tenten verdwijnen. */
  ruimOp(): void {
    for (const t of [...this.lijst]) {
      if (t.eigen) {
        this.zet(t, 0);
        continue;
      }
      t.beeld.beeld.destroy();
      this.lijst.splice(this.lijst.indexOf(t), 1);
    }
  }

  private zet(t: Tent, eten: number): void {
    t.eten = eten;
    t.beeld.zetEten(eten, instellingen.tent.eten);
  }

  private maak(x: number, y: number, eigen: boolean): Tent {
    const { breedte, hoogte } = instellingen.tent;
    const beeld = uiterlijk.tent(this.scene, breedte, hoogte);
    beeld.beeld.setPosition(x, y).setDepth(this.diepte);
    const tent: Tent = {
      x,
      y,
      ax: x - breedte / 2,
      ay: y - hoogte / 2,
      // De blikjes staan rechts vóór de ingang: die strook hoort er ook bij.
      bx: x + breedte / 2 + 22,
      by: y + hoogte / 2,
      eten: 0,
      slaapplekken: eigen ? 1 : instellingen.tent.slaapplekken,
      eigen,
      beeld,
    };
    this.zet(tent, 0);
    return tent;
  }
}
