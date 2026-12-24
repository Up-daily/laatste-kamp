// Eén zombie. Wordt hergebruikt: na afloop gaat hij "slapen" en kan hij later weer opstaan.
// Zijn eigenschappen komen van zijn soort (instellingen.zombieSoorten, sinds 0.37.0) en de golf van de nacht.
// Het lopen en duwen regelt systemen/Zombies.ts, omdat zombies elkaar daarvoor moeten kennen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type Laagje } from '../uiterlijk/uiterlijk';
import { lichtOp } from '../stijl/gevoel';
import { zombieSoorten, type ZombieNaam } from '../config/zombies';
import type { GolfDeel } from '../config/instellingen';
import type { Bouwwerk, FakkelLicht } from '../systemen/Bouwwerken';
import { nieuweVoortgang, type Voortgang } from '../systemen/vastzitten';
import type { SlaDeel } from '../systemen/gebouwAanval';

/** Een overlevende waar een zombie op af kan gaan (sinds 0.17.0). */
export interface Prooi {
  x: number;
  y: number;
  leven: number;
  opMuur: boolean;
}

/**
 * Per soort een eigen laagje binnen de zombies (sinds 0.52.0, zuinig): zo worden alle zombies van één soort na elkaar
 * getekend, met hetzelfde plaatje. Door elkaar kostte elke wissel van soort een extra tekenbeurt (tot 20 per beeld). De
 * grotere soorten liggen bovenop. Het oplichten ligt boven alle zombies.
 */
const SOORT_LAAG: Record<ZombieNaam, number> = { loper: 0, renner: 0.01, kolos: 0.02, baas: 0.03 };
const OPLICHT_LAAG = 0.05;

export class Zombie {
  /** Zijn plaatje (sinds 0.52.0 één plaatje, geen houder). */
  beeld: Phaser.GameObjects.Image;
  private oplicht: Laagje;
  /** De schaal van het plaatje bij grootte 1 (zie uiterlijk.zombie). */
  private schaal = 1;
  /** Welke soort (bepaalt de kleur en de klappen). */
  soort: ZombieNaam = 'loper';
  actief = false;
  x = 0;
  y = 0;
  leven = 0;
  /** Zijn leven bij het opstaan (hoeveel kogels hij kostte, bepaalt de kogels in zijn lichaam). */
  volLeven = 0;
  snelheid = 0;
  /** Schade per klap en klappen per seconde (van zijn soort). */
  schade = 0;
  klappenPerSeconde = 1;
  /** Schade per klap aan een muur, poort, toren of fakkel (sinds 0.37.0; een kolos en de baas slaan muren snel kapot). */
  muurSchade = 0;
  /** Hoe groot hij is bij botsen (sinds 0.37.0: per soort, een loper 12). */
  straal: number = instellingen.zombies.straal;
  /** Munten bij dood (gemiddeld, 1.25 = meestal 1, soms 2). */
  munten = 0;
  hoek = 0;
  /** Staat tegen zijn doel aan en slaat erop. */
  slaat = false;
  /** Bij zonsopgang: hij vlucht naar de rand van de kaart, valt niet meer aan en laat niets achter. */
  vluchtend = false;
  /**
   * Gemeld door een wachter met een radio (sinds 0.31.0, deel F): hij liep in het licht binnen het zicht van een
   * uitkijktoren. Je ziet een groene pijl naar hem (en een tekentje erboven), ook als hij daarna het donker in loopt.
   */
  gemeld = false;
  /**
   * Een sluiper (sinds 0.34.0, een afleiding; verborgen): hij neemt een route buiten het zicht van uitkijktorens en laat
   * zich niet door licht lokken.
   */
  sluip = false;
  /** Hoort hij bij een grote groep (sinds 0.34.0), en van welke kant kwam die (0 noord, 1 oost, 2 zuid, 3 west)? Anders -1. */
  groepKant = -1;
  /** Het stuk muur waar hij tegenaan staat (en op slaat), of null. */
  muur: Bouwwerk | null = null;
  /**
   * Een gebouw dat op zijn weg naar het vuur staat (sinds 0.54.0, deel A; zie gebouwAanval.ts), en zijn keuze: erdoorheen
   * slaan of eromheen lopen. `slaatGebouw`: hij staat er nu tegenaan en slaat erop (dan loopt hij niet).
   */
  gebouw: SlaDeel | null = null;
  gebouwDoor = false;
  slaatGebouw = false;
  /**
   * Een kolos in een val (sinds 0.53.0, deel J): de val, en hoe lang hij nog klimt voor hij eruit is. Daarna `uitVal`: in
   * die val valt hij niet nog eens (tot hij er een stuk vandaan is).
   */
  inVal: Bouwwerk | null = null;
  klimKlok = 0;
  uitVal: Bouwwerk | null = null;
  /** Waar hij heen gaat: het vuur, of de held als die dichtbij is. */
  doel: 'vuur' | 'held' | 'mens' | 'licht' = 'vuur';
  /** Het licht (een fakkel) waar hij heen loopt (doel 'licht', sinds 0.19.0); niet elk beeld opnieuw gezocht. */
  licht: FakkelLicht | null = null;
  /** Hij staat stil onder een fakkel in een boom (sinds 0.51.0, verborgen): hij slaat niet en loopt niet. */
  onderBoom = false;
  /** De overlevende op wie hij afgaat (alleen bij doel 'mens', sinds 0.17.0). */
  prooi: Prooi | null = null;
  /** Ziet (of ruikt) hij de held, of staat er een muur tussen (sinds 0.16.0)? Niet elk beeld opnieuw bekeken. */
  zietHeld = true;
  /** Kan hij recht naar het vuur lopen (geen muur, rivier of berg ertussen)? Zo niet, dan volgt hij de stromingskaart. */
  vrijeWeg = true;
  /** Het punt op de route waar hij nu heen loopt (hergebruikt, geen nieuw object per beeld). */
  readonly route = { x: 0, y: 0 };
  /** Voor welk vakje en welke routekaart (Stroming.keer) de route geldt; vakje -1 = geen route (zuinig: niet elk beeld zoeken). */
  routeVak = -1;
  routeKeer = -1;
  routeGoed = false;
  /** Hoe lang hij al over een brug loopt (elke seconde een klap op de brug, sinds 0.26.0). */
  brugKlok = 0;
  zichtKlok = 0;
  /** Komt hij vooruit (sinds 0.24.1)? Zo niet, dan loopt hij even om het obstakel heen. */
  readonly voortgang: Voortgang = nieuweVoortgang(0, 0);
  /** Tijd tot de volgende klap, in seconden. */
  klapKlok = 0;
  /**
   * Zuinig (sinds 0.52.0): ver buiten beeld wordt hij maar om het beeld bijgewerkt (Zombies.update). `nummer` verdeelt
   * de zombies over de even en oneven beelden; `wachtTijd` is de tijd die hij nog in te halen heeft; `overgeslagen`: dit
   * beeld niet bijgewerkt; `stapTijd`: de tijd waarmee hij dit beeld wel is bijgewerkt.
   */
  private static teller = 0;
  readonly nummer = Zombie.teller++;
  wachtTijd = 0;
  overgeslagen = false;
  stapTijd = 0;
  /** Eigen ritme voor het waggelen, zodat niet alle zombies gelijk lopen. */
  waggel = 0;
  /** Nog uit te voeren terugduw (na een treffer), in beeldpunten. */
  private duwX = 0;
  private duwY = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {
    const delen = uiterlijk.zombie(scene, this.soort);
    this.beeld = delen.beeld.setVisible(false).setActive(false).setDepth(diepte + SOORT_LAAG[this.soort]);
    this.oplicht = delen.oplicht.setDepth(diepte + OPLICHT_LAAG);
    this.schaal = delen.schaal;
  }

  /** Opstaan op (x, y) als deze soort, zo sterk als de golf zegt. */
  wekOp(x: number, y: number, golf: GolfDeel): void {
    const soort = zombieSoorten[golf.soort];
    this.muur = null;
    this.gebouw = null;
    this.gebouwDoor = false;
    this.slaatGebouw = false;
    this.inVal = null;
    this.klimKlok = 0;
    this.uitVal = null;
    if (golf.soort !== this.soort) {
      // Andere soort: het uiterlijk van die soort.
      this.scene.tweens.killTweensOf(this.oplicht);
      this.beeld.destroy();
      this.oplicht.destroy();
      const delen = uiterlijk.zombie(this.scene, golf.soort);
      this.beeld = delen.beeld.setDepth(this.diepte + SOORT_LAAG[golf.soort]);
      this.oplicht = delen.oplicht.setDepth(this.diepte + OPLICHT_LAAG);
      this.schaal = delen.schaal;
      this.soort = golf.soort;
    }
    this.actief = true;
    this.x = x;
    this.y = y;
    this.leven = golf.leven;
    this.volLeven = golf.leven;
    this.snelheid = golf.snelheid;
    this.munten = golf.munten;
    this.schade = soort.schade;
    this.klappenPerSeconde = soort.klappenPerSeconde;
    // (Sinds 0.43.0 keer balans.gebouwSchade: zie instellingen.)
    this.muurSchade = soort.muurSchade * instellingen.balans.gebouwSchade;
    this.straal = instellingen.zombies.straal * soort.maat;
    this.slaat = false;
    this.vluchtend = false;
    this.gemeld = false;
    this.sluip = false;
    this.groepKant = -1;
    this.doel = 'vuur';
    this.licht = null;
    this.zietHeld = true;
    this.vrijeWeg = true;
    this.routeVak = -1;
    this.prooi = null;
    this.zichtKlok = Math.random() * instellingen.zombies.zichtSeconden;
    Object.assign(this.voortgang, nieuweVoortgang(x, y));
    this.duwX = 0;
    this.duwY = 0;
    this.klapKlok = Math.random() / this.klappenPerSeconde;
    this.wachtTijd = 0;
    this.overgeslagen = false;
    this.waggel = Math.random() * Math.PI * 2;
    this.scene.tweens.killTweensOf(this.beeld);
    this.oplicht.setVisible(false).setAlpha(0);
    this.hoog = 1;
    this.beeld.setPosition(x, y).setVisible(true).setActive(true).setAlpha(0).setScale(0.6 * this.schaal);
    this.scene.tweens.add({
      targets: this.beeld,
      alpha: 1,
      scale: this.schaal,
      duration: instellingen.zombies.verschijnSeconden * 1000,
      ease: 'Back.easeOut',
    });
  }

  /** Weg uit het spel, klaar voor hergebruik. */
  slaap(): void {
    this.actief = false;
    this.slaat = false;
    this.scene.tweens.killTweensOf(this.beeld);
    this.scene.tweens.killTweensOf(this.oplicht);
    this.beeld.setVisible(false).setActive(false);
    this.oplicht.setVisible(false).setAlpha(0);
  }

  /** Gevlucht (of de dag begint terwijl hij nog vlucht): rustig vervagen, dan slapen. Telt meteen niet meer mee. */
  verdwijn(): void {
    if (!this.actief) return;
    this.actief = false;
    this.slaat = false;
    this.scene.tweens.killTweensOf(this.beeld);
    this.scene.tweens.add({ targets: this.beeld, alpha: 0, duration: 300, onComplete: () => this.slaap() });
  }

  /**
   * In een val gevallen en dood (sinds 0.53.0, deel J): hij zakt de kuil in (kleiner en weg), dan slaapt hij. Telt meteen
   * niet meer mee; er blijft geen lichaam liggen.
   */
  valIn(x: number, y: number): void {
    if (!this.actief) return;
    this.actief = false;
    this.slaat = false;
    this.inVal = null;
    this.x = x;
    this.y = y;
    this.scene.tweens.killTweensOf(this.beeld);
    this.oplicht.setVisible(false).setAlpha(0);
    this.beeld.setVisible(true).setPosition(x, y);
    this.scene.tweens.add({ targets: this.beeld, alpha: 0, scale: this.beeld.scaleX * 0.55, duration: 280, ease: 'Quad.easeIn', onComplete: () => this.slaap() });
  }

  /** Gewond zonder duw (sinds 0.54.0: de spiesen in een val): hij licht op en verliest leven. Geeft true als hij hierdoor dood is. */
  prik(schade: number): boolean {
    this.leven -= schade;
    this.oplicht.setPosition(this.x, this.y).setScale(this.beeld.scaleX / this.schaal);
    lichtOp(this.scene, this.oplicht, instellingen.raakgevoel.oplichtSeconden);
    return this.leven <= 0;
  }

  /** Geraakt door een kogel die in richting `hoek` vloog. Geeft true als hij hierdoor dood is. */
  raak(schade: number, hoek: number): boolean {
    const { terugduw } = instellingen.raakgevoel;
    this.prik(schade);
    this.duwX += Math.cos(hoek) * terugduw;
    this.duwY += Math.sin(hoek) * terugduw;
    return this.leven <= 0;
  }

  /** Hoeveel munten hij laat vallen: 1.25 is meestal 1, één op de vier keer 2. */
  muntenBijDood(): number {
    const heel = Math.floor(this.munten);
    return heel + (Math.random() < this.munten - heel ? 1 : 0);
  }

  /** Een stukje van de terugduw uitvoeren (snel, maar niet in één keer). */
  duw(dt: number): void {
    if (this.duwX === 0 && this.duwY === 0) return;
    const deel = Math.min(1, dt * 18);
    this.x += this.duwX * deel;
    this.y += this.duwY * deel;
    this.duwX *= 1 - deel;
    this.duwY *= 1 - deel;
    if (Math.abs(this.duwX) < 0.1 && Math.abs(this.duwY) < 0.1) {
      this.duwX = 0;
      this.duwY = 0;
    }
  }

  /** Een klap op zijn doel: even naar voren buigen. */
  klap(): void {
    this.scene.tweens.add({ targets: this.beeld, scale: { from: 1.15 * this.hoog * this.schaal, to: this.hoog * this.schaal }, duration: 160, ease: 'Quad.easeOut' });
  }

  /** Zijn grootte door hoe hoog hij staat: op een heuvel iets groter (sinds 0.38.0). */
  hoog = 1;

  /** Staat hij (niet) op een heuvel? Alleen een nieuwe maat als die verandert en er geen klap- of verschijnbeweging loopt. */
  zetHoog(hoog: number): void {
    if (hoog === this.hoog) return;
    this.hoog = hoog;
    if (!this.scene.tweens.isTweening(this.beeld)) this.beeld.setScale(hoog * this.schaal);
  }

  /**
   * Beeld bijwerken na het bewegen. Buiten beeld (`inBeeld` false) tekenen we hem niet: dat scheelt veel werk
   * met veel zombies op de grote kaart.
   */
  teken(dt: number, loopt: boolean, inBeeld: boolean): void {
    if (loopt) this.waggel += dt * 7;
    this.beeld.setVisible(inBeeld);
    if (!inBeeld) return;
    const zwaai = loopt ? Math.sin(this.waggel) * 0.18 : 0;
    this.beeld.setPosition(this.x, this.y).setRotation(this.hoek + zwaai);
    // Licht hij op (een treffer), dan gaat het oplichten met hem mee (het is een los laagje, sinds 0.52.0).
    if (this.oplicht.visible) this.oplicht.setPosition(this.x, this.y).setScale(this.beeld.scaleX / this.schaal);
  }
}
