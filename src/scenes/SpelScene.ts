// De speelwereld: kaart, kampvuur, held, zombies, kogels en snippers. De camera volgt de held.
// Alles wat over het spel heen ligt (titel, joystick, levensbalk, borden) staat in HudScene.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { Held } from '../figuren/Held';
import { Kampvuur } from '../figuren/Kampvuur';
import { Zombies } from '../systemen/Zombies';
import { Kogels } from '../systemen/Kogels';
import { Snippers, tril } from '../stijl/gevoel';
import { scherm, SCHERM_VERANDERD } from '../scherm';

/** Seintjes van de speelwereld naar de HUD. */
export const GAME_OVER = 'game-over';
export const OPNIEUW_BEGONNEN = 'opnieuw-begonnen';

/** Diepte (wat ligt boven wat). */
const DIEPTE = { snippers: 5, vuur: 10, zombies: 15, kogels: 18, held: 20 } as const;

export class SpelScene extends Phaser.Scene {
  held!: Held;
  vuur!: Kampvuur;
  zombies!: Zombies;
  private kogels!: Kogels;
  private snippers!: Snippers;
  /** Hoe snel de tijd gaat (testmenu). */
  tijdSchaal = 1;
  /** Doen zombies schade (testmenu)? */
  zombieSchade = true;
  private over = false;

  constructor() {
    super('spel');
  }

  create(): void {
    const { breedte, hoogte } = kaartMaat;

    uiterlijk.grond(this, breedte, hoogte, instellingen.kaart.vakjeGrootte);
    this.vuur = new Kampvuur(this, breedte / 2, hoogte / 2);
    this.vuur.beeld.setDepth(DIEPTE.vuur);
    this.held = new Held(this, this.vuur);
    // Neergevallen ligt hij op de grond: zombies lopen eroverheen.
    this.held.zetDiepte(DIEPTE.held, DIEPTE.snippers + 1);
    this.zombies = new Zombies(this);
    this.kogels = new Kogels(this, DIEPTE.kogels);
    this.snippers = new Snippers(this, (n) => uiterlijk.snipper(this, n), instellingen.raakgevoel.maxSnippers, DIEPTE.snippers);

    const camera = this.cameras.main;
    const naIjlen = instellingen.camera.naIjlen;
    camera.setBounds(0, 0, breedte, hoogte);
    camera.startFollow(this.held.beeld, false, naIjlen, naIjlen);
    camera.centerOn(this.held.x, this.held.y);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    this.zombies.startGolf();
    this.scene.launch('hud');
  }

  update(_tijd: number, delta: number): void {
    // Maximaal 1/20 seconde per stap, zodat niets na een hapering ver springt.
    const dt = (Math.min(delta, 50) / 1000) * this.tijdSchaal;

    // De held richt op de dichtstbijzijnde zombie binnen bereik, en schiet als hij klaar is.
    const doel = this.held.levend && !this.over ? this.zombies.dichtstbij(this.held.x, this.held.y, instellingen.held.bereik) : null;
    if (this.held.update(dt, doel)) {
      const loop = this.held.loopPunt();
      this.kogels.vuur(loop.x, loop.y, this.held.hoek);
    }

    this.kogels.update(dt, this.zombies.lijst, (zombie, hoek) => {
      if (!zombie.raak(instellingen.held.schade, hoek)) return;
      // Dood: uiteenvallen in snippers.
      const { snippersPerZombie, snippersBlijvenSeconden, snippersVervaagSeconden } = instellingen.raakgevoel;
      this.snippers.strooi(zombie.x, zombie.y, hoek, {
        aantal: snippersPerZombie,
        blijven: snippersBlijvenSeconden,
        vervagen: snippersVervaagSeconden,
      });
      zombie.slaap();
    });

    const levenVoor = this.held.leven;
    const uitkomst = this.zombies.update(dt, this.held, this.vuur, this.zombieSchade);
    if (this.held.leven < levenVoor) {
      // De held is geslagen: het scherm trilt heel licht (bij doodgaan iets harder).
      const { schermTrilSeconden, schermTrilSterkte } = instellingen.raakgevoel;
      const extra = uitkomst.heldDood ? 2 : 1;
      tril(this.cameras.main, schermTrilSeconden * extra, schermTrilSterkte * extra);
    }

    if (uitkomst.vuurGedoofd && !this.over) {
      this.over = true;
      this.cameras.main.shake(350, 0.006);
      this.events.emit(GAME_OVER);
    }
  }

  get isOver(): boolean {
    return this.over;
  }

  /** Alles terug naar het begin: held naast het vuur met vol leven, vuur vol, geen zombies, nieuwe proefgolf. */
  opnieuw(): void {
    this.over = false;
    this.zombies.ruimOp();
    this.kogels.ruimOp();
    this.snippers.ruimOp();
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

  /** Testmenu: de held heeft nog maar een klein beetje leven. */
  heldBijnaDood(procent: number): void {
    if (this.held.levend) {
      this.held.zetLeven(Math.max(1, (this.held.max * procent) / 100));
    }
  }

  /** De camera beslaat het hele canvas en zoomt mee met de scherpte. */
  private schik(): void {
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setZoom(scherm.scherpte);
  }
}
