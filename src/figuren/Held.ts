// De held: loopt met de joystick, vecht vanzelf met wat hij vasthoudt, kan geslagen worden en komt na doodgaan terug.
// Wat hij vasthoudt kies je met de vakjes onderin (pistool of mes). Met het pistool schiet hij, met het mes slaat hij
// naar zombies dichtbij. Zijn kogels op terwijl hij het pistool vasthoudt? Dan pakt hij vanzelf zijn mes, en houdt
// dat vast tot de speler zelf weer wisselt (ook als er intussen kogels bijkomen).
// Overdag kan hij bukken om een lichaam te doorzoeken (looten).
// Wordt hij een tijdje niet geslagen, dan vult zijn leven vanzelf langzaam aan.
// Hij kan niet van de kaart af en niet door het kampvuur.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { wapens, type Wapen, type WapenNaam } from '../config/wapens';
import { uiterlijk, type HeldBeeld, type KleineBalk } from '../uiterlijk/uiterlijk';
import { besturing } from '../systemen/invoer';
import { lichtOp } from '../stijl/gevoel';

interface Punt {
  x: number;
  y: number;
}

export class Held {
  readonly beeld: Phaser.GameObjects.Container;
  private readonly delen: HeldBeeld;
  private readonly balk: KleineBalk;
  x: number;
  y: number;
  readonly straal = instellingen.held.straal;
  /** Zijn vuurwapen (schade, vuursnelheid, bereik, geluid): vliegende kogels doen deze schade. */
  readonly vuurwapen: Wapen = wapens[instellingen.held.wapen];
  /** Wat hij nu vasthoudt (gekozen met de vakjes). */
  gekozen: WapenNaam = instellingen.held.wapen;
  /** Kogels die hij nog heeft. Blijven als hij doodgaat; "Opnieuw" zet ze terug. */
  kogels: number = instellingen.start.kogels;
  readonly max: number = instellingen.held.leven;
  leven: number = instellingen.held.leven;
  /** Kijkrichting (en schietrichting). */
  hoek = 0;
  private schietKlok = 0;
  /** Seconden sinds hij voor het laatst geslagen is (voor het herstellen). */
  private rustKlok = 0;
  /** Welk wapen hij nu in zijn hand heeft (voor het beeld). */
  private inHand: Wapen | null = null;
  /** Seconden tot hij terugkomt (alleen als hij dood is). */
  private terugKlok = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly vuur: Punt,
  ) {
    this.x = vuur.x + instellingen.held.startAfstand;
    this.y = vuur.y;
    this.delen = uiterlijk.held(scene, this.x, this.y);
    this.beeld = this.delen.beeld;
    this.balk = uiterlijk.heldBalk(scene);
    this.balk.zet(1);
  }

  get levend(): boolean {
    return this.leven > 0;
  }

  /** Het wapen waar hij nu mee vecht: wat hij vasthoudt. */
  get wapen(): Wapen {
    return wapens[this.gekozen];
  }

  /** Iets anders vastpakken (tik op een vakje). */
  kies(naam: WapenNaam): void {
    this.gekozen = naam;
  }

  /** Bukken om een lichaam te doorzoeken, of weer rechtop. */
  buk(aan: boolean): void {
    if (this.levend) this.delen.buk(aan);
  }

  /** Hele seconden tot hij terugkomt (voor de aftelling). */
  get terugOver(): number {
    return Math.max(1, Math.ceil(this.terugKlok));
  }

  private diepte = { staand: 0, liggend: 0 };

  /** Diepte van het beeld en het balkje erboven: staand, en neergevallen (lager, op de grond). */
  zetDiepte(staand: number, liggend: number): void {
    this.diepte = { staand, liggend };
    this.beeld.setDepth(this.levend ? staand : liggend);
    this.balk.beeld.setDepth(staand + 1);
  }

  /** Terug naar het begin: naast het kampvuur, vol leven, kijkend naar rechts. */
  zetTerug(): void {
    this.x = this.vuur.x + instellingen.held.startAfstand;
    this.y = this.vuur.y;
    this.hoek = 0;
    this.schietKlok = 0;
    this.terugKlok = 0;
    this.rustKlok = 0;
    this.zetLeven(this.max);
    this.delen.buk(false);
    this.delen.neer(false);
    this.beeld.setDepth(this.diepte.staand);
    this.balk.beeld.setVisible(true);
    this.teken();
  }

  /** Leven direct op een waarde zetten (testmenu). */
  zetLeven(leven: number): void {
    this.leven = Phaser.Math.Clamp(leven, 0, this.max);
    this.balk.zet(this.leven / this.max);
  }

  /** Een zombie slaat hem. Geeft true als hij hierdoor doodgaat. */
  raak(schade: number): boolean {
    if (!this.levend) return false;
    this.rustKlok = 0;
    this.zetLeven(this.leven - schade);
    lichtOp(this.scene, this.delen.oplicht, instellingen.held.oplichtSeconden, 0.85);
    if (this.levend) return false;
    // Neervallen: hij blijft liggen tot de wachttijd om is.
    this.delen.buk(false);
    this.terugKlok = instellingen.held.terugkomenNaSeconden;
    this.delen.neer(true);
    this.beeld.setDepth(this.diepte.liggend);
    this.balk.beeld.setVisible(false);
    return true;
  }

  /** Waar de kogel begint: het eind van de loop. */
  loopPunt(): Punt {
    const lengte = this.delen.loopLengte;
    return { x: this.x + Math.cos(this.hoek) * lengte, y: this.y + Math.sin(this.hoek) * lengte };
  }

  /**
   * Eén stap. dt = verstreken tijd in seconden, doel = de zombie waar hij op richt (of niets).
   * Geeft 'schiet' als hij nu een kogel afvuurt, 'slag' als hij nu slaat, anders null.
   */
  update(dt: number, doel: Punt | null): 'schiet' | 'slag' | null {
    if (!this.levend) {
      this.terugKlok -= dt;
      if (this.terugKlok <= 0) this.zetTerug();
      return null;
    }

    // Een tijdje niet geslagen: het leven vult langzaam aan.
    this.rustKlok += dt;
    const { herstelNaSeconden, herstelPerSeconde } = instellingen.held;
    if (this.leven < this.max && this.rustKlok >= herstelNaSeconden) this.zetLeven(this.leven + herstelPerSeconde * dt);

    // Kogels op terwijl hij schiet? Dan pakt hij vanzelf zijn reservewapen (het mes).
    if (this.wapen.soort === 'schiet' && this.kogels <= 0) this.gekozen = instellingen.held.reserve;

    // Het juiste wapen in zijn hand laten zien.
    const wapen = this.wapen;
    if (wapen !== this.inHand) {
      this.inHand = wapen;
      this.delen.inHand(wapen.soort);
    }

    const { snelheid, straal, draaiSnelheid, richtHoek } = instellingen.held;
    const vx = besturing.x * snelheid;
    const vy = besturing.y * snelheid;
    this.x += vx * dt;
    this.y += vy * dt;

    // Niet van de kaart af.
    this.x = Phaser.Math.Clamp(this.x, straal, kaartMaat.breedte - straal);
    this.y = Phaser.Math.Clamp(this.y, straal, kaartMaat.hoogte - straal);

    // Niet door het kampvuur: duw hem terug naar de rand ervan (zo glijdt hij er langs).
    const dx = this.x - this.vuur.x;
    const dy = this.y - this.vuur.y;
    const afstand = Math.hypot(dx, dy);
    const minimaal = instellingen.kampvuur.botsStraal + straal;
    if (afstand < minimaal) {
      const nx = afstand > 0 ? dx / afstand : 1;
      const ny = afstand > 0 ? dy / afstand : 0;
      this.x = this.vuur.x + nx * minimaal;
      this.y = this.vuur.y + ny * minimaal;
    }

    // Draai soepel naar zijn doel; zonder doel naar de looprichting.
    let gewenst: number | null = null;
    if (doel) gewenst = Math.atan2(doel.y - this.y, doel.x - this.x);
    else if (vx !== 0 || vy !== 0) gewenst = Math.atan2(vy, vx);
    if (gewenst !== null) this.hoek = Phaser.Math.Angle.RotateTo(this.hoek, gewenst, draaiSnelheid * dt);

    // Schieten of slaan zodra hij ongeveer goed kijkt en zijn wapen klaar is.
    this.schietKlok = Math.max(0, this.schietKlok - dt);
    let actie: 'schiet' | 'slag' | null = null;
    if (doel && gewenst !== null && this.schietKlok === 0 && Math.abs(Phaser.Math.Angle.Wrap(gewenst - this.hoek)) < richtHoek) {
      this.schietKlok = 1 / wapen.aanvallenPerSeconde;
      if (wapen.soort === 'schiet') {
        this.kogels--;
        lichtOp(this.scene, this.delen.vuurflits, instellingen.raakgevoel.vuurflitsSeconden);
      } else {
        this.delen.zwaai(1 / wapen.aanvallenPerSeconde);
      }
      actie = wapen.soort;
    }

    this.teken();
    return actie;
  }

  private teken(): void {
    this.beeld.setPosition(this.x, this.y).setRotation(this.hoek);
    this.balk.beeld.setPosition(this.x, this.y - this.straal - 14);
  }
}
