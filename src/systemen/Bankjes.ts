// Bankjes rond het vuur (sinds 0.44.0, deel E): vanzelf, om 's avonds op te zitten. Eén per 2 mensen in het kamp
// (4 tot 6). Ze staan niet op een gebouw, tent of muur; komt daar later iets te staan, dan valt dat bankje af.
// Ze zijn niet vast: je loopt er gewoon overheen. Het tekenen hier, de regels in zitplekken.ts.
// Zuinig: een paar vaste plaatjes, alleen opnieuw neergezet als het aantal of een gebouw verandert.

import Phaser from 'phaser';
import { aantalBanken, bankPlekken, type Bank, type Punt } from './zitplekken';
import { bankPlaatje } from '../uiterlijk/vormen';

export class Bankjes {
  /** De bankjes (null: die plek is bezet door een gebouw). */
  lijst: (Bank | null)[] = [];
  private readonly beelden: Phaser.GameObjects.Image[] = [];
  private mensen = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    private readonly vuur: Punt,
    private readonly vrij: (x: number, y: number) => boolean,
  ) {}

  /** Opnieuw neerzetten voor zoveel mensen in het kamp (`altijd`: ook als het aantal gelijk bleef, na een gebouw). */
  werkBij(mensen: number, altijd = false): void {
    if (!altijd && mensen === this.mensen) return;
    this.mensen = mensen;
    this.lijst = bankPlekken(this.vuur, aantalBanken(mensen), this.vrij);
    const sleutel = bankPlaatje(this.scene);
    this.lijst.forEach((b, i) => {
      let beeld = this.beelden[i];
      if (!beeld) {
        beeld = this.scene.add.image(0, 0, sleutel).setScale(0.25).setDepth(this.diepte);
        this.beelden.push(beeld);
      }
      beeld.setVisible(!!b);
      // Het bankje staat dwars op de richting naar het vuur.
      if (b) beeld.setPosition(b.x, b.y).setRotation(b.hoek + Math.PI / 2);
    });
    for (let i = this.lijst.length; i < this.beelden.length; i++) this.beelden[i].setVisible(false);
  }
}
