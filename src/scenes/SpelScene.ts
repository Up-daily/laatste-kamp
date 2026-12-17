// De speelwereld: kaart, kampvuur, held en zombies. De camera volgt de held.
// Alles wat over het spel heen ligt (titel, joystick, levensbalk, borden) staat in HudScene.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { Held } from '../figuren/Held';
import { Kampvuur } from '../figuren/Kampvuur';
import { Zombies } from '../systemen/Zombies';
import { scherm, SCHERM_VERANDERD } from '../scherm';

/** Seintjes van de speelwereld naar de HUD. */
export const GAME_OVER = 'game-over';
export const OPNIEUW_BEGONNEN = 'opnieuw-begonnen';

export class SpelScene extends Phaser.Scene {
  held!: Held;
  vuur!: Kampvuur;
  zombies!: Zombies;
  /** Hoe snel de tijd gaat (testmenu). */
  tijdSchaal = 1;
  private over = false;

  constructor() {
    super('spel');
  }

  create(): void {
    const { breedte, hoogte } = kaartMaat;

    uiterlijk.grond(this, breedte, hoogte, instellingen.kaart.vakjeGrootte);
    this.vuur = new Kampvuur(this, breedte / 2, hoogte / 2);
    this.vuur.beeld.setDepth(10);
    this.held = new Held(this, this.vuur.x + instellingen.held.startAfstand, this.vuur.y, this.vuur);
    this.held.beeld.setDepth(20);
    this.zombies = new Zombies(this);

    const camera = this.cameras.main;
    const naIjlen = instellingen.camera.naIjlen;
    camera.setBounds(0, 0, breedte, hoogte);
    camera.startFollow(this.held.beeld, false, naIjlen, naIjlen);
    camera.centerOn(this.held.beeld.x, this.held.beeld.y);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    this.zombies.startGolf();
    this.scene.launch('hud');
  }

  update(_tijd: number, delta: number): void {
    // Maximaal 1/20 seconde per stap, zodat niets na een hapering ver springt.
    const dt = (Math.min(delta, 50) / 1000) * this.tijdSchaal;
    this.held.update(dt);
    const gedoofd = this.zombies.update(dt, this.held, this.vuur);
    if (gedoofd && !this.over) {
      this.over = true;
      this.cameras.main.shake(350, 0.006);
      this.events.emit(GAME_OVER);
    }
  }

  get isOver(): boolean {
    return this.over;
  }

  /** Alles terug naar het begin: held naast het vuur, vuur vol, geen zombies, nieuwe proefgolf. */
  opnieuw(): void {
    this.over = false;
    this.zombies.ruimOp();
    this.vuur.herstel();
    this.held.zetTerug();
    this.cameras.main.centerOn(this.held.x, this.held.y);
    this.zombies.startGolf();
    this.events.emit(OPNIEUW_BEGONNEN);
  }

  /** Testmenu: er komen er een paar extra bij. */
  extraZombies(aantal: number): void {
    for (let i = 0; i < aantal; i++) if (!this.zombies.laatVerschijnen()) break;
  }

  /** Testmenu: het vuur heeft nog maar een klein beetje leven. */
  vuurBijnaOp(procent: number): void {
    if (this.vuur.brandt) this.vuur.zetLeven(Math.max(1, (this.vuur.max * procent) / 100));
  }

  /** De camera beslaat het hele canvas en zoomt mee met de scherpte. */
  private schik(): void {
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setZoom(scherm.scherpte);
  }
}
