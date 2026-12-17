// Alles wat over de speelwereld heen ligt: levensbalk van het vuur, titel, joystick,
// pijltjes naar zombies buiten beeld, de aftelling als de held dood is, het game over-bord,
// het testmenu (met het woordje TEST) en de melding bij dwars houden.
// Deze camera beweegt niet mee; posities zijn in gewone beeldpunten vanaf linksboven.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten } from '../teksten/nl';
import { uiterlijk, type Levensbalk } from '../uiterlijk/uiterlijk';
import { Joystick } from '../menu/Joystick';
import { scherm, isDwars, SCHERM_VERANDERD } from '../scherm';
import { isTestmodus } from '../systemen/proefomgeving';
import { GAME_OVER, OPNIEUW_BEGONNEN, type SpelScene } from './SpelScene';

const BALK_BREEDTE = 250;

export class HudScene extends Phaser.Scene {
  private spel!: SpelScene;
  private titel!: Phaser.GameObjects.Text;
  private ondertitel!: Phaser.GameObjects.Text;
  private joystick!: Joystick;
  private balk!: Levensbalk;
  private balkDeel = 1;
  private readonly pijltjes: Phaser.GameObjects.Container[] = [];
  private overLaag!: Phaser.GameObjects.Rectangle;
  private overBord!: Phaser.GameObjects.Container;
  private testmenu: Phaser.GameObjects.Container | null = null;
  private tikken: number[] = [];
  private testLabel: Phaser.GameObjects.Text | null = null;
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
    this.maakTitel();
    this.joystick = new Joystick(this);

    // Levensbalk van het kampvuur, altijd bovenin.
    this.balk = uiterlijk.levensbalk(this, BALK_BREEDTE, this.tekst(teksten.vuur, letters.stencil, 14, palet.oudPapier.hex));
    this.balk.beeld.setDepth(40);

    this.maakAftelling();
    this.maakGameOver();
    if (isTestmodus()) this.maakTestmenuIngang();
    this.maakDwarsMelding();

    this.spel.events.on(GAME_OVER, this.toonGameOver, this);
    this.spel.events.on(OPNIEUW_BEGONNEN, this.verbergGameOver, this);
    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(SCHERM_VERANDERD, this.schik, this);
      this.spel.events.off(GAME_OVER, this.toonGameOver, this);
      this.spel.events.off(OPNIEUW_BEGONNEN, this.verbergGameOver, this);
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
    this.tekenPijltjes();
    this.werkAftellingBij();

    // De joystick werkt niet als de telefoon dwars is, bij game over en zolang de held neerligt.
    const mag = !this.dwars && !this.spel.isOver && this.spel.held.levend;
    if (this.joystick.actief && !mag) this.joystick.loslaten();
    this.joystick.actief = mag;
  }

  /** In het midden: "Terug over 5", zolang de held neerligt. */
  private maakAftelling(): void {
    this.aftelTekst = this.tekst(teksten.terugOver(5), letters.marker, 26, palet.oudPapier.hex);
    this.aftelTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.aftelBord = uiterlijk.bord(this, 240, 74, this.aftelTekst).setDepth(70).setVisible(false);
  }

  private werkAftellingBij(): void {
    const held = this.spel.held;
    const zichtbaar = !held.levend && !this.spel.isOver;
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

  private verbergGameOver(): void {
    this.tweens.killTweensOf([this.overLaag, this.overBord]);
    this.overLaag.setVisible(false);
    this.overBord.setVisible(false);
    this.balkDeel = -1; // levensbalk meteen bijwerken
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

  /** Snel een paar keer op de levensbalk tikken opent het testmenu. */
  private maakTestmenuIngang(): void {
    // Klein linksonder: zo zie je dat de testmodus aan staat.
    this.testLabel = this.tekst(teksten.testLabel, letters.stencil, 12, palet.roest.hex).setOrigin(0, 1).setAlpha(0.85).setDepth(45);
    this.balk.beeld.setInteractive();
    this.balk.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      const { tikken, binnenSeconden } = instellingen.testmenu;
      const nu = this.time.now;
      this.tikken = this.tikken.filter((t) => nu - t < binnenSeconden * 1000);
      this.tikken.push(nu);
      if (this.tikken.length >= tikken) {
        this.tikken = [];
        if (this.testmenu) this.sluitTestmenu();
        else this.openTestmenu();
      }
    });
  }

  private openTestmenu(): void {
    if (this.spel.isOver) return;
    const { tijdVersnelling, extraZombies, vuurBijnaOpProcent, heldBijnaDoodProcent } = instellingen.testmenu;
    const t = teksten.testmenu;
    const breedte = 220;
    const knopHoogte = 38;
    const tussen = 46;
    const aantalKnoppen = 6;
    const hoogte = 52 + tussen * aantalKnoppen;

    const kop = this.tekst(t.kop, letters.stencil, 15, palet.oudPapier.hex);
    const plank = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 22);

    // Knoppen die iets aan- of uitzetten tonen steeds wat ze bij de volgende druk doen.
    const wissel = (tekst: () => string, actie: () => void): Phaser.GameObjects.Container => {
      const knop = this.knop(tekst(), breedte - 40, knopHoogte, 15, () => {
        actie();
        (knop.list[1] as Phaser.GameObjects.Text).setText(tekst());
      });
      return knop;
    };

    const knoppen = [
      wissel(
        () => (this.spel.tijdSchaal === 1 ? t.tijdSnel(tijdVersnelling) : t.tijdGewoon),
        () => (this.spel.tijdSchaal = this.spel.tijdSchaal === 1 ? tijdVersnelling : 1),
      ),
      this.knop(t.zombiesErbij(extraZombies), breedte - 40, knopHoogte, 15, () => this.spel.extraZombies(extraZombies)),
      this.knop(t.vuurBijnaOp, breedte - 40, knopHoogte, 15, () => this.spel.vuurBijnaOp(vuurBijnaOpProcent)),
      this.knop(t.heldBijnaDood, breedte - 40, knopHoogte, 15, () => this.spel.heldBijnaDood(heldBijnaDoodProcent)),
      wissel(
        () => (this.spel.zombieSchade ? t.zombieSchadeUit : t.zombieSchadeAan),
        () => (this.spel.zombieSchade = !this.spel.zombieSchade),
      ),
      this.knop(t.sluiten, breedte - 40, knopHoogte, 15, () => this.sluitTestmenu()),
    ];
    knoppen.forEach((k, i) => k.setY(boven + 64 + i * tussen));

    this.testmenu = this.add.container(0, 0, [plank, ...knoppen]).setDepth(90);
    this.schik();
  }

  private sluitTestmenu(): void {
    this.testmenu?.destroy();
    this.testmenu = null;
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
    const boven = this.balk.beeld.y + 20 + marge;
    const onder = hoogte - marge;
    const mx = breedte / 2;
    const my = hoogte / 2;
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

      let pijl = this.pijltjes[n];
      if (!pijl) {
        pijl = uiterlijk.pijltje(this).setDepth(30);
        this.pijltjes.push(pijl);
      }
      n++;

      // Hoe dichterbij, hoe duidelijker.
      const buiten = Math.max(-sx, sx - breedte, -sy, sy - hoogte, 0);
      const alpha = 1 - Phaser.Math.Clamp(buiten / maxAfstand, 0, 1) * 0.65;
      pijl
        .setPosition(mx + dx * t, my + dy * t)
        .setRotation(Math.atan2(dy, dx))
        .setAlpha(alpha)
        .setVisible(true);
    }
    for (let i = n; i < this.pijltjes.length; i++) this.pijltjes[i].setVisible(false);
  }

  // ---------------------------------------------------------------- schikken

  /** Plaatst alles opnieuw voor de huidige schermmaat. */
  private schik(): void {
    const { breedte, hoogte, scherpte, veiligBoven } = scherm;
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setOrigin(0, 0);
    camera.setZoom(scherpte);
    camera.setScroll(0, 0);

    const balkSchaal = Math.min(1, (breedte - 24) / BALK_BREEDTE);
    this.balk.beeld.setPosition(breedte / 2, veiligBoven + 10 + 12).setScale(balkSchaal);

    this.titel.setPosition(breedte / 2, Math.max(this.balk.beeld.y + 30, hoogte * 0.08));
    this.ondertitel.setPosition(breedte / 2, this.titel.y + this.titel.height + 4);

    this.overLaag.setSize(breedte, hoogte);
    this.overLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.overBord.setPosition(breedte / 2, hoogte / 2);
    if (this.overBord.visible) this.overBord.setScale(this.bordSchaal());

    if (this.testmenu) {
      const schaal = Math.min(1, (breedte - 24) / 230, (hoogte - this.balk.beeld.y - 40) / 340);
      this.testmenu.setScale(schaal).setPosition(breedte / 2, this.balk.beeld.y + 24 + 164 * schaal);
    }
    this.testLabel?.setPosition(10, hoogte - scherm.veiligOnder - 8);
    // Net boven het midden, zodat je de neergevallen held (midden in beeld) nog ziet liggen.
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
