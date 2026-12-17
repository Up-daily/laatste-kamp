// De speelwereld: kaart, kampvuur en de held. De camera volgt de held.
// Alles wat over het spel heen ligt (titel, joystick, meldingen) staat in HudScene.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { Held } from '../figuren/Held';
import { scherm, SCHERM_VERANDERD } from '../scherm';

export class SpelScene extends Phaser.Scene {
  private held!: Held;

  constructor() {
    super('spel');
  }

  create(): void {
    const { breedte, hoogte } = kaartMaat;
    const vuur = { x: breedte / 2, y: hoogte / 2 };

    uiterlijk.grond(this, breedte, hoogte, instellingen.kaart.vakjeGrootte);
    uiterlijk.kampvuur(this, vuur.x, vuur.y).setDepth(10);
    this.held = new Held(this, vuur.x + instellingen.held.startAfstand, vuur.y, vuur);
    this.held.beeld.setDepth(20);

    const camera = this.cameras.main;
    const naIjlen = instellingen.camera.naIjlen;
    camera.setBounds(0, 0, breedte, hoogte);
    camera.startFollow(this.held.beeld, false, naIjlen, naIjlen);
    camera.centerOn(this.held.beeld.x, this.held.beeld.y);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    this.scene.launch('hud');
  }

  update(_tijd: number, delta: number): void {
    // Maximaal 1/20 seconde per stap, zodat de held na een hapering niet ver springt.
    this.held.update(Math.min(delta, 50) / 1000);
  }

  /** De camera beslaat het hele canvas en zoomt mee met de scherpte. */
  private schik(): void {
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setZoom(scherm.scherpte);
  }
}
