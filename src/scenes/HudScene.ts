// Alles wat over de speelwereld heen ligt: levensbalk van het vuur, nachtnummer en muntenteller,
// titel, joystick, pijltjes naar zombies buiten beeld, de aftelling als de held dood is,
// het bord "De zon komt op", het game over-bord, het testmenu (met de TEST-knop) en de melding bij dwars houden.
// Deze camera beweegt niet mee; posities zijn in gewone beeldpunten vanaf linksboven.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten } from '../teksten/nl';
import { uiterlijk, type Levensbalk, type MuntenTeller } from '../uiterlijk/uiterlijk';
import { Joystick } from '../menu/Joystick';
import { scherm, isDwars, SCHERM_VERANDERD } from '../scherm';
import { isTestmodus, kiesManifest, zetTestmodusUit } from '../systemen/proefomgeving';
import {
  GAME_OVER,
  MUNT_GEPAKT,
  NACHT_BEGONNEN,
  OPNIEUW_BEGONNEN,
  ZON_OP,
  type NachtVerslag,
  type SpelScene,
} from './SpelScene';

const BALK_BREEDTE = 250;
/** Hoogte van de rij onder de levensbalk (nachtnummer en muntenteller). */
const RIJ_HOOGTE = 30;
/** Nooit meer munten tegelijk in de lucht naar de teller; de rest telt meteen. */
const MAX_VLIEGENDE_MUNTEN = 60;

export class HudScene extends Phaser.Scene {
  private spel!: SpelScene;
  private titel!: Phaser.GameObjects.Text;
  private ondertitel!: Phaser.GameObjects.Text;
  private joystick!: Joystick;
  private balk!: Levensbalk;
  private balkDeel = 1;
  private nachtTekst!: Phaser.GameObjects.Text;
  private teller!: MuntenTeller;
  private getoond = -1;
  /** Munten die nog onderweg zijn naar de teller. */
  private inVlucht = 0;
  /** Bonusmunten die de teller nog moet optellen. */
  private nogTeTellen = 0;
  private telVanaf = 0;
  private volgendeVertrek = 0;
  private readonly vliegMunten: Phaser.GameObjects.Image[] = [];
  private rijOnder = 0;
  private readonly pijltjes: Phaser.GameObjects.Container[] = [];
  private overLaag!: Phaser.GameObjects.Rectangle;
  private overBord!: Phaser.GameObjects.Container;
  private zonLaag!: Phaser.GameObjects.Rectangle;
  private zonBord!: Phaser.GameObjects.Container;
  private zonRegels: Phaser.GameObjects.Text[] = [];
  private testAan = false;
  private testmenu: Phaser.GameObjects.Container | null = null;
  private testmenuHoogte = 0;
  private tikken: number[] = [];
  private testKnop: Phaser.GameObjects.Container | null = null;
  private aftelBord!: Phaser.GameObjects.Container;
  private aftelTekst!: Phaser.GameObjects.Text;
  private aftelGetal = 0;
  private dwars = false;
  private dwarsLaag!: Phaser.GameObjects.Rectangle;
  private dwarsBord!: Phaser.GameObjects.Container;

  constructor() {
    super('hud');
  }

  create(): void {
    this.spel = this.scene.get('spel') as SpelScene;
    this.pijltjes.length = 0;
    this.vliegMunten.length = 0;
    this.maakTitel();
    this.joystick = new Joystick(this);

    // Levensbalk van het kampvuur, altijd bovenin. Daaronder het nachtnummer en de muntenteller.
    this.balk = uiterlijk.levensbalk(this, BALK_BREEDTE, this.tekst(teksten.vuur, letters.stencil, 14, palet.oudPapier.hex));
    this.balk.beeld.setDepth(40);
    this.nachtTekst = this.tekst(teksten.nacht(this.spel.nacht), letters.stencil, 17, palet.oudPapier.hex)
      .setOrigin(0, 0.5)
      .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true)
      .setDepth(40);
    const getal = this.tekst('0', letters.stencil, 20, palet.gloed.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    this.teller = uiterlijk.muntenTeller(this, getal);
    this.teller.beeld.setDepth(40);

    this.maakAftelling();
    this.maakZonsopgang();
    this.maakGameOver();
    this.testAan = isTestmodus();
    if (this.testAan) {
      kiesManifest(true);
      this.maakTestmenuIngang();
    }
    this.maakDwarsMelding();

    const seintjes: [string, (...args: never[]) => void][] = [
      [GAME_OVER, this.toonGameOver],
      [OPNIEUW_BEGONNEN, this.opnieuwBegonnen],
      [NACHT_BEGONNEN, this.nachtBegonnen],
      [ZON_OP, this.toonZonsopgang],
      [MUNT_GEPAKT, this.muntNaarTeller],
    ];
    for (const [naam, actie] of seintjes) this.spel.events.on(naam, actie, this);
    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(SCHERM_VERANDERD, this.schik, this);
      for (const [naam, actie] of seintjes) this.spel.events.off(naam, actie, this);
    });

    verbergLaadscherm();
  }

  update(_tijd: number, delta: number): void {
    const deel = this.spel.vuur.deel;
    if (deel !== this.balkDeel) {
      this.balkDeel = deel;
      this.balk.zet(deel);
    }
    this.balk.bijwerken(delta / 1000);
    this.werkTellerBij(delta / 1000);
    this.tekenPijltjes();
    this.werkAftellingBij();

    // De joystick werkt niet als de telefoon dwars is, bij game over, zolang de held neerligt en 's ochtends.
    const mag = !this.dwars && !this.spel.isOver && this.spel.held.levend && this.spel.fase === 'nacht';
    if (this.joystick.actief && !mag) this.joystick.loslaten();
    this.joystick.actief = mag;
  }

  // ---------------------------------------------------------------- munten

  /** Een opgepakte munt vliegt van zijn plek op het scherm naar het blikje. */
  private muntNaarTeller(x: number, y: number): void {
    if (this.inVlucht >= MAX_VLIEGENDE_MUNTEN) return; // telt meteen mee
    const beeld = this.spel.cameras.main.worldView;
    const { breedte, hoogte } = scherm;
    const sx = Phaser.Math.Clamp(x - beeld.x, 0, breedte);
    const sy = Phaser.Math.Clamp(y - beeld.y, 0, hoogte);
    let munt = this.vliegMunten.find((m) => !m.visible);
    if (!munt) {
      munt = uiterlijk.munt(this).setDepth(60);
      this.vliegMunten.push(munt);
    }
    // Komen er veel tegelijk (bij zonsopgang), dan vertrekken ze kort na elkaar.
    const nu = this.time.now;
    const wacht = Math.max(0, this.volgendeVertrek - nu);
    this.volgendeVertrek = nu + wacht + 30;
    this.inVlucht++;
    munt.setPosition(sx, sy).setScale(1.3).setAlpha(1).setVisible(true);
    this.tweens.add({
      targets: munt,
      x: this.teller.beeld.x,
      y: this.teller.beeld.y,
      scale: 0.8,
      delay: wacht,
      duration: instellingen.munten.naarTellerSeconden * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        munt.setVisible(false);
        this.inVlucht = Math.max(0, this.inVlucht - 1);
      },
    });
  }

  /** Het getal op de teller: alles wat er is, min wat nog onderweg is. Bij elke munt "tikt" het blikje. */
  private werkTellerBij(dt: number): void {
    if (this.nogTeTellen > 0 && this.time.now >= this.telVanaf) {
      this.nogTeTellen = Math.max(0, this.nogTeTellen - Math.max(12, this.nogTeTellen * 2.5) * dt);
    }
    const waarde = Math.max(0, this.spel.muntenTotaal - this.inVlucht - Math.ceil(this.nogTeTellen));
    if (waarde === this.getoond) return;
    const meer = this.getoond >= 0 && waarde > this.getoond;
    this.getoond = waarde;
    this.teller.getal.setText(String(waarde));
    if (!meer) return;
    this.tweens.killTweensOf([this.teller.blikje, this.teller.getal]);
    this.teller.blikje.setScale(1.3);
    this.teller.getal.setScale(1.15);
    this.tweens.add({ targets: [this.teller.blikje, this.teller.getal], scale: 1, duration: 160, ease: 'Quad.easeOut' });
  }

  private stopVliegendeMunten(): void {
    for (const m of this.vliegMunten) {
      this.tweens.killTweensOf(m);
      m.setVisible(false);
    }
    this.inVlucht = 0;
    this.nogTeTellen = 0;
  }

  // ---------------------------------------------------------------- nachten

  private nachtBegonnen(nummer: number): void {
    this.nachtTekst.setText(teksten.nacht(nummer));
    this.tweens.killTweensOf([this.zonLaag, this.zonBord]);
    this.zonLaag.setVisible(false);
    this.zonBord.setVisible(false);
    // Nieuw nachtnummer: even opvallen.
    this.tweens.killTweensOf(this.nachtTekst);
    this.nachtTekst.setScale(1.35);
    this.tweens.add({ targets: this.nachtTekst, scale: 1, duration: 450, ease: 'Back.easeOut' });
  }

  /** Bord "De zon komt op" met het verslag van de nacht en de knop "Volgende nacht". */
  private maakZonsopgang(): void {
    this.zonLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.45).setOrigin(0).setDepth(75).setVisible(false);
    this.zonLaag.setInteractive();

    const kop = this.tekst(teksten.zonOp.kop, letters.marker, 28, palet.gloed.hex);
    kop.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 260, kop);
    kop.setY(-92);
    this.zonRegels = [0, 1, 2].map((i) =>
      this.tekst('', letters.typemachine, 18, palet.oudPapier.hex)
        .setOrigin(0.5)
        .setY(-44 + i * 28)
        .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true),
    );
    const knop = this.knop(teksten.zonOp.volgende, 210, 50, 20, () => this.spel.volgendeNacht());
    knop.setY(82);
    this.zonBord = this.add.container(0, 0, [bord, ...this.zonRegels, knop]).setDepth(76).setVisible(false);
  }

  private toonZonsopgang(verslag: NachtVerslag): void {
    this.sluitTestmenu();
    this.joystick.loslaten();
    const t = teksten.zonOp;
    this.zonRegels[0].setText(t.verslagen(verslag.verslagen));
    this.zonRegels[1].setText(t.munten(verslag.munten));
    this.zonRegels[2].setText(t.bonus(verslag.bonus));
    // De bonus telt op zodra de laatste munten binnen zijn.
    this.nogTeTellen += verslag.bonus;
    this.telVanaf = Math.max(this.time.now, this.volgendeVertrek) + instellingen.munten.naarTellerSeconden * 1000 + 300;

    this.zonLaag.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.zonLaag, alpha: 1, duration: 600 });
    this.zonBord.setVisible(true).setAlpha(0).setScale(0.7 * this.bordSchaal());
    this.tweens.add({ targets: this.zonBord, alpha: 1, scale: this.bordSchaal(), duration: 450, delay: 400, ease: 'Back.easeOut' });
  }

  // ---------------------------------------------------------------- aftelling

  /** In het midden: "Terug over 5", zolang de held neerligt. */
  private maakAftelling(): void {
    this.aftelTekst = this.tekst(teksten.terugOver(5), letters.marker, 26, palet.oudPapier.hex);
    this.aftelTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.aftelBord = uiterlijk.bord(this, 240, 74, this.aftelTekst).setDepth(70).setVisible(false);
  }

  private werkAftellingBij(): void {
    const held = this.spel.held;
    const zichtbaar = !held.levend && !this.spel.isOver && this.spel.fase === 'nacht';
    if (!zichtbaar) {
      this.aftelBord.setVisible(false);
      this.aftelGetal = 0;
      return;
    }
    const getal = held.terugOver;
    if (getal === this.aftelGetal) return;
    const eerste = this.aftelGetal === 0;
    this.aftelGetal = getal;
    this.aftelTekst.setText(teksten.terugOver(getal));
    this.aftelBord.setVisible(true);
    // Bij elk nieuw getal even "tikken"; de eerste keer rustig verschijnen.
    this.tweens.killTweensOf(this.aftelBord);
    if (eerste) {
      this.aftelBord.setAlpha(0).setScale(0.8);
      this.tweens.add({ targets: this.aftelBord, alpha: 1, scale: 1, duration: 300, ease: 'Back.easeOut' });
    } else {
      this.aftelBord.setAlpha(1).setScale(1.08);
      this.tweens.add({ targets: this.aftelBord, scale: 1, duration: 200, ease: 'Quad.easeOut' });
    }
  }

  // ---------------------------------------------------------------- onderdelen maken

  private tekst(inhoud: string, familie: string, grootte: number, kleur: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, inhoud, {
      fontFamily: familie,
      fontSize: `${grootte}px`,
      color: kleur,
      align: 'center',
      resolution: scherm.scherpte,
    });
  }

  private maakTitel(): void {
    this.titel = this.tekst(teksten.titel, letters.stencil, 30, palet.oudPapier.hex)
      .setOrigin(0.5, 0)
      .setShadow(2, 2, palet.nachtzwart.hex, 0, false, true);
    this.ondertitel = this.tekst(teksten.ondertitel, letters.typemachine, 16, palet.gloed.hex).setOrigin(0.5, 0).setAlpha(0.85);

    // Titel even laten staan, dan rustig laten vervagen.
    const { zichtbaarSeconden, vervaagSeconden } = instellingen.titel;
    this.tweens.add({
      targets: [this.titel, this.ondertitel],
      alpha: 0,
      delay: zichtbaarSeconden * 1000,
      duration: vervaagSeconden * 1000,
      ease: 'Sine.easeInOut',
    });
  }

  /** Een knop die even inveert als je hem indrukt, en pas bij loslaten iets doet. */
  private knop(inhoud: string, breedte: number, hoogte: number, grootte: number, actie: () => void): Phaser.GameObjects.Container {
    const tekst = this.tekst(inhoud, letters.stencil, grootte, palet.nachtzwart.hex);
    const knop = uiterlijk.knop(this, breedte, hoogte, tekst);
    knop.setInteractive({ useHandCursor: true });
    let ingedrukt = false;
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      ingedrukt = true;
      knop.setScale(0.93);
    });
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      ingedrukt = false;
      knop.setScale(1);
    });
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      knop.setScale(1);
      if (ingedrukt) actie();
      ingedrukt = false;
    });
    return knop;
  }

  private maakGameOver(): void {
    this.overLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.6).setOrigin(0).setDepth(80).setVisible(false);
    // Het bord vangt tikken op, zodat je er niet doorheen de joystick pakt.
    this.overLaag.setInteractive();

    const tekst = this.tekst(teksten.gedoofd, letters.marker, 26, palet.oudPapier.hex);
    tekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 170, tekst);
    tekst.setY(-32);
    const knop = this.knop(teksten.opnieuw, 170, 50, 22, () => this.spel.opnieuw());
    knop.setY(38);
    this.overBord = this.add.container(0, 0, [bord, knop]).setDepth(81).setVisible(false);
  }

  private toonGameOver(): void {
    this.sluitTestmenu();
    this.joystick.loslaten();
    this.overLaag.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.overLaag, alpha: 1, duration: 500, delay: 300 });
    this.overBord.setVisible(true).setAlpha(0).setScale(0.7 * this.bordSchaal());
    this.tweens.add({
      targets: this.overBord,
      alpha: 1,
      scale: this.bordSchaal(),
      duration: 450,
      delay: 700,
      ease: 'Back.easeOut',
    });
  }

  /** Na "Opnieuw": borden weg, teller terug naar de startmunten. */
  private opnieuwBegonnen(): void {
    this.tweens.killTweensOf([this.overLaag, this.overBord]);
    this.overLaag.setVisible(false);
    this.overBord.setVisible(false);
    this.balkDeel = -1; // levensbalk meteen bijwerken
    this.stopVliegendeMunten();
    this.getoond = -1;
  }

  private bordSchaal(): number {
    return Math.min(1, (scherm.breedte - 32) / 310);
  }

  private maakDwarsMelding(): void {
    this.dwarsLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 1).setOrigin(0).setDepth(100);
    this.dwarsLaag.setInteractive();
    const bordTekst = this.tekst(teksten.draaiTelefoon, letters.marker, 24, palet.oudPapier.hex);
    bordTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.dwarsBord = uiterlijk.bord(this, 330, 110, bordTekst).setDepth(101);
  }

  // ---------------------------------------------------------------- testmenu

  /** De TEST-knop linksonder opent het testmenu met één tik. Snel een paar keer op de levensbalk tikken kan ook. */
  private maakTestmenuIngang(): void {
    this.testKnop = this.knop(teksten.testLabel, 76, 46, 17, () => this.wisselTestmenu()).setDepth(45);
    this.balk.beeld.setInteractive();
    this.balk.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (!this.testAan) return;
      const { tikken, binnenSeconden } = instellingen.testmenu;
      const nu = this.time.now;
      this.tikken = this.tikken.filter((t) => nu - t < binnenSeconden * 1000);
      this.tikken.push(nu);
      if (this.tikken.length >= tikken) {
        this.tikken = [];
        this.wisselTestmenu();
      }
    });
  }

  private wisselTestmenu(): void {
    if (this.testmenu) this.sluitTestmenu();
    else this.openTestmenu();
  }

  private openTestmenu(): void {
    if (this.spel.isOver || !this.testAan) return;
    const { tijdVersnelling, extraZombies, vuurBijnaOpProcent, heldBijnaDoodProcent, springNacht } = instellingen.testmenu;
    const t = teksten.testmenu;
    const breedte = 220;
    const knopHoogte = 38;
    const tussen = 46;
    const k = (tekst: string, actie: () => void) => this.knop(tekst, breedte - 40, knopHoogte, 15, actie);

    // Knoppen die iets aan- of uitzetten tonen steeds wat ze bij de volgende druk doen.
    const wissel = (tekst: () => string, actie: () => void): Phaser.GameObjects.Container => {
      const knop = k(tekst(), () => {
        actie();
        (knop.list[1] as Phaser.GameObjects.Text).setText(tekst());
      });
      return knop;
    };
    // Knoppen die het spel een andere kant op sturen, sluiten meteen het menu.
    const enDicht = (tekst: string, actie: () => void) =>
      k(tekst, () => {
        actie();
        this.sluitTestmenu();
      });

    const knoppen = [
      wissel(
        () => (this.spel.tijdSchaal === 1 ? t.tijdSnel(tijdVersnelling) : t.tijdGewoon),
        () => (this.spel.tijdSchaal = this.spel.tijdSchaal === 1 ? tijdVersnelling : 1),
      ),
      k(t.zombiesErbij(extraZombies), () => this.spel.extraZombies(extraZombies)),
      k(t.vuurBijnaOp, () => this.spel.vuurBijnaOp(vuurBijnaOpProcent)),
      k(t.heldBijnaDood, () => this.spel.heldBijnaDood(heldBijnaDoodProcent)),
      wissel(
        () => (this.spel.zombieSchade ? t.zombieSchadeUit : t.zombieSchadeAan),
        () => (this.spel.zombieSchade = !this.spel.zombieSchade),
      ),
      enDicht(t.nachtKlaar, () => this.spel.nachtKlaar()),
      ...springNacht.map((nummer) => enDicht(t.springNaarNacht(nummer), () => this.spel.springNaarNacht(nummer))),
      k(t.testmodusUit, () => this.testmodusUit()),
      k(t.sluiten, () => this.sluitTestmenu()),
    ];
    const hoogte = 52 + tussen * knoppen.length;
    const kop = this.tekst(t.kop, letters.stencil, 15, palet.oudPapier.hex);
    const plank = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 22);
    knoppen.forEach((knop, i) => knop.setY(boven + 64 + i * tussen));

    this.testmenuHoogte = hoogte;
    this.testmenu = this.add.container(0, 0, [plank, ...knoppen]).setDepth(90);
    this.schik();
  }

  private sluitTestmenu(): void {
    this.testmenu?.destroy();
    this.testmenu = null;
  }

  /** "Testmodus uit": menu en TEST-knop weg, testinstellingen terug naar gewoon. */
  private testmodusUit(): void {
    zetTestmodusUit();
    this.testAan = false;
    this.sluitTestmenu();
    this.testKnop?.destroy();
    this.testKnop = null;
    this.balk.beeld.disableInteractive();
    this.spel.tijdSchaal = 1;
    this.spel.zombieSchade = true;
  }

  // ---------------------------------------------------------------- pijltjes

  /** Een pijltje aan de schermrand voor elke zombie buiten beeld. */
  private tekenPijltjes(): void {
    const { breedte, hoogte } = scherm;
    const { marge, maxAfstand } = instellingen.pijltjes;
    const beeld = this.spel.cameras.main.worldView;
    const rand = instellingen.zombies.straal;
    const links = marge;
    const rechts = breedte - marge;
    const boven = this.rijOnder + marge;
    const onder = hoogte - marge;
    const mx = breedte / 2;
    const my = hoogte / 2;
    // De TEST-knop linksonder: daar mogen geen pijltjes overheen vallen.
    const knop = this.testKnop ? this.testKnop.getBounds() : null;
    let n = 0;

    for (const z of this.spel.zombies.lijst) {
      if (!z.actief) continue;
      // Op het scherm (de camera zoomt mee met de scherpte, dus 1 wereldpunt = 1 beeldpunt).
      const sx = z.x - beeld.x;
      const sy = z.y - beeld.y;
      if (sx > -rand && sx < breedte + rand && sy > -rand && sy < hoogte + rand) continue;

      const dx = sx - mx;
      const dy = sy - my;
      const tx = dx > 0 ? (rechts - mx) / dx : dx < 0 ? (links - mx) / dx : Infinity;
      const ty = dy > 0 ? (onder - my) / dy : dy < 0 ? (boven - my) / dy : Infinity;
      const t = Math.min(tx, ty);
      let px = mx + dx * t;
      let py = my + dy * t;
      if (knop && px < knop.right + marge && py > knop.top - marge) {
        // Langs de onderrand: rechts naast de knop. Langs de linkerrand: boven de knop.
        if (ty <= tx) px = knop.right + marge + 4;
        else py = knop.top - marge - 4;
      }

      let pijl = this.pijltjes[n];
      if (!pijl) {
        pijl = uiterlijk.pijltje(this).setDepth(30);
        this.pijltjes.push(pijl);
      }
      n++;

      // Hoe dichterbij, hoe duidelijker.
      const buiten = Math.max(-sx, sx - breedte, -sy, sy - hoogte, 0);
      const alpha = 1 - Phaser.Math.Clamp(buiten / maxAfstand, 0, 1) * 0.65;
      pijl.setPosition(px, py).setRotation(Math.atan2(dy, dx)).setAlpha(alpha).setVisible(true);
    }
    for (let i = n; i < this.pijltjes.length; i++) this.pijltjes[i].setVisible(false);
  }

  // ---------------------------------------------------------------- schikken

  /** Plaatst alles opnieuw voor de huidige schermmaat. */
  private schik(): void {
    const { breedte, hoogte, scherpte, veiligBoven, veiligOnder } = scherm;
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setOrigin(0, 0);
    camera.setZoom(scherpte);
    camera.setScroll(0, 0);

    const balkSchaal = Math.min(1, (breedte - 24) / BALK_BREEDTE);
    this.balk.beeld.setPosition(breedte / 2, veiligBoven + 10 + 12).setScale(balkSchaal);

    // Onder de balk: links het nachtnummer, rechts de muntenteller (samen even breed als de balk).
    const half = (BALK_BREEDTE / 2) * balkSchaal;
    const rijMidden = this.balk.beeld.y + 12 * balkSchaal + 6 + RIJ_HOOGTE / 2;
    this.nachtTekst.setPosition(breedte / 2 - half, rijMidden);
    this.teller.beeld.setPosition(breedte / 2 + half - 64, rijMidden);
    this.rijOnder = rijMidden + RIJ_HOOGTE / 2;

    this.titel.setPosition(breedte / 2, Math.max(this.rijOnder + 16, hoogte * 0.12));
    this.ondertitel.setPosition(breedte / 2, this.titel.y + this.titel.height + 4);

    for (const laag of [this.overLaag, this.zonLaag]) {
      laag.setSize(breedte, hoogte);
      laag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    }
    this.overBord.setPosition(breedte / 2, hoogte / 2);
    if (this.overBord.visible) this.overBord.setScale(this.bordSchaal());
    this.zonBord.setPosition(breedte / 2, hoogte / 2);
    if (this.zonBord.visible) this.zonBord.setScale(this.bordSchaal());

    if (this.testmenu) {
      const ruimte = hoogte - veiligBoven - veiligOnder - 24;
      const schaal = Math.min(1, (breedte - 24) / (220 + 10), ruimte / (this.testmenuHoogte + 10));
      this.testmenu.setScale(schaal).setPosition(breedte / 2, veiligBoven + 12 + ruimte / 2);
    }
    // TEST-knop linksonder, groot genoeg voor een duim.
    this.testKnop?.setPosition(10 + 38, hoogte - veiligOnder - 10 - 23);
    // Net boven het midden, zodat je het vuur (midden in beeld) nog ziet.
    this.aftelBord.setPosition(breedte / 2, hoogte / 2 - 95);

    const dwars = isDwars(this.game);
    this.dwars = dwars;
    this.dwarsLaag.setSize(breedte, hoogte).setVisible(dwars);
    this.dwarsLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.dwarsBord.setPosition(breedte / 2, hoogte / 2).setVisible(dwars);
    this.dwarsBord.setScale(Math.min(1, (breedte - 32) / 340, (hoogte - 32) / 120));
    if (dwars) this.joystick.loslaten();
  }
}

/** Laat het laadscherm uit index.html rustig verdwijnen. */
function verbergLaadscherm(): void {
  const laden = document.getElementById('laden');
  if (!laden) return;
  laden.classList.add('weg');
  window.setTimeout(() => laden.remove(), 700);
}
