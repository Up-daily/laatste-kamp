// De kist voor voorwerpen (sinds 0.41.0, deel B): gratis, vanaf het begin, achter je eigen tent. Hierin bewaar je
// wapens, gereedschap en kleding die je niet gebruikt. De wapenkamer is de grote versie met meer ruimte; kist en
// wapenkamers samen zijn je voorraad voorwerpen (de spelregels staan in uitrusting.ts).
// - Je loopt eroverheen (hij is klein, zoals de blikjes bij de proviand).
// - Tik erop (of op de held): het bord Uitrusting.
// - Bij game over blijft de kist staan, leeg (zoals de proviandkist).
import Phaser from 'phaser';
import { kistPlaatje } from '../uiterlijk/vormen';
import { maatVan } from './gebouwMaat';
import { wereld, type Gedraaid } from './draai';
import { leesVoorwerp, type Bak } from './uitrusting';
import { VOORWERP_NAMEN, type Voorwerp } from './voorwerpen';

export class Kist implements Bak {
  readonly voorwerpen: Voorwerp[] = [];
  x = 0;
  y = 0;
  private readonly beeld: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, diepte: number, tent: Gedraaid) {
    this.beeld = scene.add.image(0, 0, kistPlaatje(scene)).setScale(0.34).setDepth(diepte);
    this.zetBijTent(tent);
  }

  /** Achter de tent (de ingang is rechts in zijn eigen assenstelsel), een beetje schuin. */
  zetBijTent(tent: Gedraaid): void {
    const p = wereld(-maatVan('tent').diep / 2 - 14, 6, tent);
    this.x = p.x;
    this.y = p.y;
    this.beeld.setPosition(p.x, p.y).setRotation(tent.hoek + 0.12);
  }

  /** Game over: leeg (de kist blijft staan). */
  ruimOp(): void {
    this.voorwerpen.length = 0;
  }

  bewaar(): { naam: string; zeld: string }[] {
    return this.voorwerpen.map((v) => ({ naam: v.naam, zeld: v.zeld }));
  }

  laad(lijst: unknown): void {
    this.voorwerpen.length = 0;
    if (!Array.isArray(lijst)) return;
    for (const x of lijst) {
      const v = leesVoorwerp(x, VOORWERP_NAMEN);
      if (v) this.voorwerpen.push(v);
    }
  }
}
