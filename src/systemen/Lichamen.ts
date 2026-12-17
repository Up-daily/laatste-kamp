// Dode zombies blijven liggen tot de dag. Overdag kun je ze later doorzoeken (looten, stap K3).
// Lichamen worden hergebruikt: er liggen er nooit meer dan instellingen.zombies.maxLichamen (de oudste verdwijnt dan).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { zombieSoorten, type ZombieNaam } from '../config/zombies';

/** Eén lichaam op de grond. */
export interface Lichaam {
  x: number;
  y: number;
  soort: ZombieNaam;
  beeld: Phaser.GameObjects.Container;
}

export class Lichamen {
  /** De lichamen die er nu liggen, de oudste eerst. */
  readonly lijst: Lichaam[] = [];
  /** Opgeruimde lichamen, klaar voor hergebruik. */
  private readonly vrij: Lichaam[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  get aantal(): number {
    return this.lijst.length;
  }

  /** Een zombie valt dood neer op (x, y); hij viel in richting `hoek`. */
  leg(x: number, y: number, hoek: number, soort: ZombieNaam): void {
    if (this.lijst.length >= instellingen.zombies.maxLichamen) this.weg(this.lijst[0]);
    const hergebruik = this.vrij.findIndex((l) => l.soort === soort);
    let lichaam = hergebruik >= 0 ? this.vrij.splice(hergebruik, 1)[0] : undefined;
    if (!lichaam) {
      lichaam = { x, y, soort, beeld: uiterlijk.lichaam(this.scene, zombieSoorten[soort].kleur).setDepth(this.diepte) };
    }
    lichaam.x = x;
    lichaam.y = y;
    // Neervallen: even doorschuiven in de richting van de klap, en dan stil liggen.
    lichaam.beeld.setPosition(x, y).setRotation(hoek).setVisible(true).setAlpha(0).setScale(1.15);
    this.scene.tweens.add({
      targets: lichaam.beeld,
      x: x + Math.cos(hoek) * 6,
      y: y + Math.sin(hoek) * 6,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Quad.easeOut',
    });
    this.lijst.push(lichaam);
  }

  /** Eén lichaam weghalen (later: na het looten). */
  weg(lichaam: Lichaam): void {
    const plek = this.lijst.indexOf(lichaam);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    this.scene.tweens.killTweensOf(lichaam.beeld);
    lichaam.beeld.setVisible(false);
    this.vrij.push(lichaam);
  }

  /** Alle lichamen weg. */
  ruimOp(): void {
    while (this.lijst.length > 0) this.weg(this.lijst[this.lijst.length - 1]);
  }
}
