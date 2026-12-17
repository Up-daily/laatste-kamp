// De speelwereld. Stap 1: kaart met raster en het kampvuur in het midden.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { palet } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten } from '../teksten/nl';

export class SpelScene extends Phaser.Scene {
  private titel!: Phaser.GameObjects.Text;
  private ondertitel!: Phaser.GameObjects.Text;
  private draaiScherm!: Phaser.GameObjects.Container;

  constructor() {
    super('spel');
  }

  create(): void {
    const { breedte, hoogte } = kaartMaat;
    uiterlijk.grond(this, breedte, hoogte, instellingen.kaart.vakjeGrootte);
    uiterlijk.kampvuur(this, breedte / 2, hoogte / 2);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, breedte, hoogte);
    camera.centerOn(breedte / 2, hoogte / 2);

    this.titel = this.add
      .text(0, 0, teksten.titel, {
        fontFamily: letters.stencil,
        fontSize: '30px',
        color: palet.oudPapier.hex,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setShadow(2, 2, palet.nachtzwart.hex, 0, false, true);

    this.ondertitel = this.add
      .text(0, 0, teksten.ondertitel, {
        fontFamily: letters.typemachine,
        fontSize: '16px',
        color: palet.gloed.hex,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setAlpha(0.85);

    this.draaiScherm = this.maakDraaiScherm();

    this.scale.on(Phaser.Scale.Events.RESIZE, this.schik, this);
    this.schik();
  }

  /** Een melding als een telefoon dwars wordt gehouden. */
  private maakDraaiScherm(): Phaser.GameObjects.Container {
    const achtergrond = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.94).setOrigin(0);
    const tekst = this.add
      .text(0, 0, teksten.draaiTelefoon, {
        fontFamily: letters.typemachine,
        fontSize: '22px',
        color: palet.oudPapier.hex,
      })
      .setOrigin(0.5);
    return this.add.container(0, 0, [achtergrond, tekst]).setScrollFactor(0).setDepth(100).setVisible(false);
  }

  /** Plaatst alles opnieuw als het scherm van maat verandert. */
  private schik(): void {
    const { width, height } = this.scale.gameSize;
    const { breedte, hoogte } = kaartMaat;
    this.cameras.main.setSize(width, height);
    this.cameras.main.centerOn(breedte / 2, hoogte / 2);

    this.titel.setPosition(width / 2, Math.max(18, height * 0.05));
    this.ondertitel.setPosition(width / 2, this.titel.y + this.titel.height + 4);

    const [achtergrond, tekst] = this.draaiScherm.list as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Text];
    achtergrond.setSize(width, height);
    tekst.setPosition(width / 2, height / 2);
    const isTelefoon = this.sys.game.device.input.touch;
    this.draaiScherm.setVisible(isTelefoon && width > height);
  }
}
