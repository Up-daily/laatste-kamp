// De speelwereld: kaart, kampvuur, held, zombies, kogels, snippers en munten. De camera volgt de held.
// Hier lopen ook de nachten: een nacht eindigt pas als de tijd om is én alle zombies dood zijn.
// Alles wat over het spel heen ligt (titel, joystick, levensbalk, borden) staat in HudScene.

import Phaser from 'phaser';
import { instellingen, kaartMaat, type Nacht } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { Held } from '../figuren/Held';
import { Kampvuur } from '../figuren/Kampvuur';
import { Zombies } from '../systemen/Zombies';
import { Kogels } from '../systemen/Kogels';
import { Munten } from '../systemen/Munten';
import { Snippers, tril } from '../stijl/gevoel';
import { scherm, SCHERM_VERANDERD } from '../scherm';
import { isTestmodus } from '../systemen/proefomgeving';

/** Seintjes van de speelwereld naar de HUD. */
export const GAME_OVER = 'game-over';
export const OPNIEUW_BEGONNEN = 'opnieuw-begonnen';
export const NACHT_BEGONNEN = 'nacht-begonnen';
export const ZON_OP = 'zon-op';
/** Een munt is opgepakt op (x, y) in de wereld: de HUD laat hem naar de teller vliegen. */
export const MUNT_GEPAKT = 'munt-gepakt';

/** Wat het bord "De zon komt op" laat zien. */
export interface NachtVerslag {
  nacht: number;
  verslagen: number;
  munten: number;
  bonus: number;
}

/** Diepte (wat ligt boven wat). */
const DIEPTE = { snippers: 5, munten: 7, vuur: 10, zombies: 15, kogels: 18, held: 20 } as const;

/** De instellingen van nacht `nummer`. Na de laatste nacht in de lijst blijft die terugkomen. */
export function nachtVan(nummer: number): Nacht {
  const lijst = instellingen.nachten;
  return lijst[Math.min(nummer, lijst.length) - 1];
}

export class SpelScene extends Phaser.Scene {
  held!: Held;
  vuur!: Kampvuur;
  zombies!: Zombies;
  private kogels!: Kogels;
  private snippers!: Snippers;
  private munten!: Munten;
  /** Hoe snel de tijd gaat (testmenu). */
  tijdSchaal = 1;
  /** Doen zombies schade (testmenu)? */
  zombieSchade = true;
  private over = false;

  /** Welke nacht het is (vanaf 1). */
  nacht = 1;
  /** Munten op de teller (de HUD laat ze rustig optellen). */
  muntenTotaal: number = instellingen.start.munten;
  /** 'nacht': zombies komen; 'ochtend': de zon is op en het bord staat er. */
  fase: 'nacht' | 'ochtend' = 'nacht';
  private nachtKlok = 0;
  private verslagen = 0;
  private verdiend = 0;
  /** Volgt de camera nu de held (of kijkt hij naar het vuur omdat de held neerligt)? */
  private volgtHeld = true;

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
    this.zombies = new Zombies(this, DIEPTE.zombies);
    this.kogels = new Kogels(this, DIEPTE.kogels);
    this.snippers = new Snippers(this, (n) => uiterlijk.snipper(this, n), instellingen.raakgevoel.maxSnippers, DIEPTE.snippers);
    this.munten = new Munten(this, DIEPTE.munten);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, breedte, hoogte);
    this.volgHeld();
    camera.centerOn(this.held.x, this.held.y);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    this.beginNacht(1);
    this.scene.launch('hud');
    // Alleen in testmodus: het spel bereikbaar maken voor testen in de browser (window.laatsteKamp).
    if (isTestmodus()) Object.assign(window, { laatsteKamp: this });
  }

  update(_tijd: number, delta: number): void {
    // Maximaal 1/20 seconde per stap, zodat niets na een hapering ver springt.
    const echt = Math.min(delta, 50) / 1000;
    const dt = echt * this.tijdSchaal;
    const wapen = this.held.wapen;

    // De held richt op de dichtstbijzijnde zombie binnen bereik, en schiet als hij klaar is.
    const doel = this.held.levend && !this.over ? this.zombies.dichtstbij(this.held.x, this.held.y, wapen.bereik) : null;
    if (this.held.update(dt, doel)) {
      const loop = this.held.loopPunt();
      this.kogels.vuur(loop.x, loop.y, this.held.hoek);
    }

    this.kogels.update(dt, this.zombies.lijst, wapen.bereik, (zombie, hoek) => {
      if (!zombie.raak(wapen.schade, hoek)) return;
      // Dood: uiteenvallen in snippers en munten laten vallen.
      const { snippersPerZombie, snippersBlijvenSeconden, snippersVervaagSeconden } = instellingen.raakgevoel;
      this.snippers.strooi(zombie.x, zombie.y, hoek, {
        aantal: snippersPerZombie,
        blijven: snippersBlijvenSeconden,
        vervagen: snippersVervaagSeconden,
      });
      this.munten.laatVallen(zombie.x, zombie.y, zombie.muntenBijDood(), this.muntGepakt);
      this.verslagen++;
      zombie.slaap();
    });

    if (this.fase === 'nacht') this.munten.update(dt, this.held, this.muntGepakt);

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

    // De nacht is pas klaar als de tijd om is én alle zombies dood zijn.
    if (this.fase === 'nacht' && !this.over) {
      this.nachtKlok += dt;
      if (this.nachtKlok >= nachtVan(this.nacht).duurSeconden && this.zombies.allesVerslagen) this.zonOp();
    }

    this.stuurCamera(echt);
  }

  get isOver(): boolean {
    return this.over;
  }

  /** Seconden tot de tijd van deze nacht om is (0 als hij om is). */
  get nachtOver(): number {
    return Math.max(0, nachtVan(this.nacht).duurSeconden - this.nachtKlok);
  }

  /** "Volgende nacht" op het bord: held naast het vuur, het vuur houdt zijn leven. */
  volgendeNacht(): void {
    if (this.fase !== 'ochtend' || this.over) return;
    this.beginNacht(this.nacht + 1);
  }

  /** Game over en "Opnieuw": alles terug naar nacht 1 met de startmunten. */
  opnieuw(): void {
    this.over = false;
    this.munten.ruimOp();
    this.muntenTotaal = instellingen.start.munten;
    this.vuur.herstel();
    this.beginNacht(1);
    this.events.emit(OPNIEUW_BEGONNEN);
  }

  /** Testmenu: alle zombies weg en de tijd om, dus meteen zonsopgang. */
  nachtKlaar(): void {
    if (this.fase !== 'nacht' || this.over) return;
    this.zombies.ruimOp();
    this.nachtKlok = nachtVan(this.nacht).duurSeconden;
  }

  /** Testmenu: meteen naar nacht `nummer` (vuur weer vol, munten blijven). */
  springNaarNacht(nummer: number): void {
    if (this.over) return;
    this.munten.allesNaarTeller(this.muntGepakt);
    this.vuur.herstel();
    this.beginNacht(nummer);
  }

  /** Testmenu: er komen er een paar extra bij (uit de golf van deze nacht). */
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

  /** Een nacht beginnen: held naast het vuur, geen zombies, de golf van deze nacht. */
  private beginNacht(nummer: number): void {
    this.nacht = nummer;
    this.fase = 'nacht';
    this.nachtKlok = 0;
    this.verslagen = 0;
    this.verdiend = 0;
    this.zombies.ruimOp();
    this.kogels.ruimOp();
    this.snippers.ruimOp();
    this.held.zetTerug();
    this.volgHeld();
    this.cameras.main.centerOn(this.held.x, this.held.y);
    this.zombies.startNacht(nachtVan(nummer));
    this.events.emit(NACHT_BEGONNEN, nummer);
  }

  /** De zon komt op: liggende munten naar de teller, bonus erbij, het bord tonen. */
  private zonOp(): void {
    this.fase = 'ochtend';
    this.kogels.ruimOp();
    this.munten.allesNaarTeller(this.muntGepakt);
    const { bonusBasis, bonusPerNacht } = instellingen.nacht;
    const bonus = bonusBasis + bonusPerNacht * this.nacht;
    this.muntenTotaal += bonus;
    const verslag: NachtVerslag = { nacht: this.nacht, verslagen: this.verslagen, munten: this.verdiend, bonus };
    this.events.emit(ZON_OP, verslag);
  }

  /** Een munt is bij de held (of bij zonsopgang bij de teller). */
  private readonly muntGepakt = (x: number, y: number): void => {
    this.muntenTotaal++;
    this.verdiend++;
    this.events.emit(MUNT_GEPAKT, x, y);
  };

  private volgHeld(): void {
    const naIjlen = instellingen.camera.naIjlen;
    this.cameras.main.startFollow(this.held.beeld, false, naIjlen, naIjlen);
    this.volgtHeld = true;
  }

  /** Ligt de held neer, dan schuift de camera rustig naar het kampvuur. Staat hij op, dan volgt hij de held weer. */
  private stuurCamera(dt: number): void {
    const camera = this.cameras.main;
    if (this.held.levend) {
      if (!this.volgtHeld) this.volgHeld();
      return;
    }
    if (this.volgtHeld) {
      camera.stopFollow();
      this.volgtHeld = false;
    }
    // Waar de camera heen moet: even centreren om het doel te weten, dan een stukje die kant op.
    const nuX = camera.scrollX;
    const nuY = camera.scrollY;
    camera.centerOn(this.vuur.x, this.vuur.y);
    const deel = 1 - Math.pow(0.02, dt / instellingen.camera.naarVuurSeconden);
    camera.setScroll(nuX + (camera.scrollX - nuX) * deel, nuY + (camera.scrollY - nuY) * deel);
  }

  /** De camera beslaat het hele canvas en zoomt mee met de scherpte. */
  private schik(): void {
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setZoom(scherm.scherpte);
  }
}
