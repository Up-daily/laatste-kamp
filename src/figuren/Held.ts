// De held: loopt met de joystick, vecht vanzelf met wat hij vasthoudt, kan geslagen worden en komt na doodgaan terug.
// Wat hij vasthoudt kies je met de twee wielen onderin: het wapenwiel (pistool, mes) en het gereedschapswiel
// (de hakbijl, zodra hij die heeft). Met het pistool schiet hij, met het mes of de bijl slaat hij naar zombies dichtbij.
// Zijn kogels op terwijl hij het pistool vasthoudt? Dan draait het wapenwiel vanzelf naar het mes, en dat blijft
// zo tot de speler zelf weer draait (ook als er intussen kogels bijkomen).
// Ervaringspunten maken hem sterker: meer leven en sneller lopen (zie Ervaring.ts).
// Overdag kan hij bukken om een lichaam te doorzoeken (looten).
// Wordt hij een tijdje niet geslagen, dan vult zijn leven vanzelf langzaam aan.
// Hij kan niet van de kaart af en niet door het kampvuur.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { wapens, type Wapen, type WapenNaam } from '../config/wapens';
import { uiterlijk, type HeldBeeld, type KleineBalk } from '../uiterlijk/uiterlijk';
import { besturing } from '../systemen/invoer';
import { lichtOp } from '../stijl/gevoel';

/** De twee wielen onderin: wapens (rechts) en gereedschap (links). */
export type Wiel = 'wapen' | 'gereedschap';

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
  /** Wat er in elk wiel zit, in volgorde. Gereedschap komt erbij als hij het vindt. */
  readonly wielen: Record<Wiel, WapenNaam[]> = { wapen: [...instellingen.held.wapenwiel], gereedschap: [] };
  /** Welke stand van elk wiel bovenaan staat. */
  private readonly stand: Record<Wiel, number> = { wapen: 0, gereedschap: 0 };
  /** Welk wiel hij vasthoudt. */
  hand: Wiel = 'wapen';
  /** Extra leven en snelheid door ervaringspunten. */
  private extraLeven = 0;
  private snelheidKeer = 1;
  /** Kogels die hij nog heeft. Blijven als hij doodgaat; "Opnieuw" zet ze terug. */
  kogels: number = instellingen.start.kogels;
  leven: number = instellingen.held.leven;
  /** Kijkrichting (en schietrichting). */
  hoek = 0;
  private schietKlok = 0;
  /** Seconden sinds hij voor het laatst geslagen is (voor het herstellen). */
  private rustKlok = 0;
  /** Wat hij nu in zijn hand heeft (voor het beeld). */
  private inHand: WapenNaam | null = null;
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

  /** Zijn hoogste leven (meer door ervaringspunten). */
  get max(): number {
    return instellingen.held.leven + this.extraLeven;
  }

  /** Wat bovenaan in dit wiel staat (null als het wiel leeg is). */
  bovenaan(wiel: Wiel): WapenNaam | null {
    const lijst = this.wielen[wiel];
    return lijst.length > 0 ? lijst[this.stand[wiel] % lijst.length] : null;
  }

  /** Wat hij nu vasthoudt. */
  get gekozen(): WapenNaam {
    return (this.hand === 'gereedschap' && this.bovenaan('gereedschap')) || (this.bovenaan('wapen') as WapenNaam);
  }

  /** Het wapen waar hij nu mee vecht: wat hij vasthoudt. */
  get wapen(): Wapen {
    return wapens[this.gekozen];
  }

  /** Tik op een vakje: dit wiel vasthouden. Geeft false als het wiel leeg is. */
  kiesWiel(wiel: Wiel): boolean {
    if (!this.bovenaan(wiel)) return false;
    this.hand = wiel;
    return true;
  }

  /** Vegen op een vakje: het wiel één stand verder (1) of terug (-1). Geeft false als er niets te draaien valt. */
  draai(wiel: Wiel, richting: 1 | -1): boolean {
    const n = this.wielen[wiel].length;
    if (n < 2) return false;
    this.stand[wiel] = (this.stand[wiel] + richting + n) % n;
    return true;
  }

  /** Het wiel zo draaien dat `naam` bovenaan staat. */
  private draaiNaar(wiel: Wiel, naam: WapenNaam): void {
    const plek = this.wielen[wiel].indexOf(naam);
    if (plek >= 0) this.stand[wiel] = plek;
  }

  /** Heeft hij dit (gereedschap)? */
  heeft(naam: WapenNaam): boolean {
    return this.wielen.gereedschap.includes(naam) || this.wielen.wapen.includes(naam);
  }

  /** Gereedschap gevonden (bijvoorbeeld de hakbijl): het komt in het gereedschapswiel. Geeft true als het nieuw is. */
  krijg(naam: WapenNaam): boolean {
    if (this.heeft(naam)) return false;
    this.wielen.gereedschap.push(naam);
    return true;
  }

  /** Game over en opnieuw: alleen de wapens uit het begin, geen gereedschap, het pistool in de hand. */
  beginOpnieuw(): void {
    this.wielen.gereedschap.length = 0;
    this.stand.wapen = 0;
    this.stand.gereedschap = 0;
    this.hand = 'wapen';
    this.zetVerbeteringen(0, 1);
  }

  /** Verbeteringen door ervaringspunten. Komt er leven bij, dan krijgt hij dat er meteen bij. */
  zetVerbeteringen(extraLeven: number, snelheidKeer: number): void {
    const erbij = extraLeven - this.extraLeven;
    this.extraLeven = extraLeven;
    this.snelheidKeer = snelheidKeer;
    if (this.levend) this.zetLeven(this.leven + Math.max(0, erbij));
    else this.balk.zet(this.leven / this.max);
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

    // Kogels op terwijl hij schiet? Dan draait het wapenwiel vanzelf naar zijn reservewapen (het mes).
    if (this.hand === 'wapen' && this.wapen.soort === 'schiet' && this.kogels <= 0) this.draaiNaar('wapen', instellingen.held.reserve);

    // Het juiste wapen in zijn hand laten zien.
    const wapen = this.wapen;
    if (this.gekozen !== this.inHand) {
      this.inHand = this.gekozen;
      this.delen.inHand(this.gekozen);
    }

    const { straal, draaiSnelheid, richtHoek } = instellingen.held;
    const snelheid = instellingen.held.snelheid * this.snelheidKeer;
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
