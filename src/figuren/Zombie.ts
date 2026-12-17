// Eén zombie. Wordt hergebruikt: na afloop gaat hij "slapen" en kan hij later weer opstaan.
// Zijn eigenschappen komen van zijn soort (src/config/zombies.ts) en de golf van de nacht.
// Het lopen en duwen regelt systemen/Zombies.ts, omdat zombies elkaar daarvoor moeten kennen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type Laagje } from '../uiterlijk/uiterlijk';
import { lichtOp } from '../stijl/gevoel';
import { zombieSoorten, type ZombieNaam } from '../config/zombies';
import type { GolfDeel } from '../config/instellingen';

export class Zombie {
  beeld: Phaser.GameObjects.Container;
  private oplicht: Laagje;
  /** Welke soort (bepaalt de kleur en de klappen). */
  soort: ZombieNaam = 'loper';
  actief = false;
  x = 0;
  y = 0;
  leven = 0;
  snelheid = 0;
  /** Schade per klap en klappen per seconde (van zijn soort). */
  schade = 0;
  klappenPerSeconde = 1;
  /** Munten bij dood (gemiddeld, 1.25 = meestal 1, soms 2). */
  munten = 0;
  hoek = 0;
  /** Staat tegen zijn doel aan en slaat erop. */
  slaat = false;
  /** Bij zonsopgang: hij vlucht naar de rand van de kaart, valt niet meer aan en laat niets achter. */
  vluchtend = false;
  /** Welke kant hij opzij stapt als er een bosje of boom voor hem staat (1 of -1). Komt hij niet verder, dan wisselt hij. */
  kant = 1;
  /** Om te merken dat hij vastzit: waar hij was, en hoe lang geleden. */
  private vastX = 0;
  private vastY = 0;
  private vastKlok = 0;
  /** Waar hij heen gaat: het vuur, of de held als die dichtbij is. */
  doel: 'vuur' | 'held' = 'vuur';
  /** Tijd tot de volgende klap, in seconden. */
  klapKlok = 0;
  /** Eigen ritme voor het waggelen, zodat niet alle zombies gelijk lopen. */
  waggel = 0;
  /** Nog uit te voeren terugduw (na een treffer), in beeldpunten. */
  private duwX = 0;
  private duwY = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {
    const delen = uiterlijk.zombie(scene, zombieSoorten[this.soort].kleur);
    this.beeld = delen.beeld.setVisible(false).setActive(false).setDepth(diepte);
    this.oplicht = delen.oplicht;
  }

  /** Opstaan op (x, y) als deze soort, zo sterk als de golf zegt. */
  wekOp(x: number, y: number, golf: GolfDeel): void {
    const soort = zombieSoorten[golf.soort];
    if (golf.soort !== this.soort) {
      // Andere soort: nieuw uiterlijk in de kleur van die soort.
      this.beeld.destroy();
      const delen = uiterlijk.zombie(this.scene, soort.kleur);
      this.beeld = delen.beeld.setDepth(this.diepte);
      this.oplicht = delen.oplicht;
      this.soort = golf.soort;
    }
    this.actief = true;
    this.x = x;
    this.y = y;
    this.leven = golf.leven;
    this.snelheid = golf.snelheid;
    this.munten = golf.munten;
    this.schade = soort.schade;
    this.klappenPerSeconde = soort.klappenPerSeconde;
    this.slaat = false;
    this.vluchtend = false;
    this.kant = Math.random() < 0.5 ? 1 : -1;
    this.vastX = x;
    this.vastY = y;
    this.vastKlok = 0;
    this.doel = 'vuur';
    this.duwX = 0;
    this.duwY = 0;
    this.klapKlok = Math.random() / this.klappenPerSeconde;
    this.waggel = Math.random() * Math.PI * 2;
    this.scene.tweens.killTweensOf(this.beeld);
    this.oplicht.setVisible(false).setAlpha(0);
    this.beeld.setPosition(x, y).setVisible(true).setActive(true).setAlpha(0).setScale(0.6);
    this.scene.tweens.add({
      targets: this.beeld,
      alpha: 1,
      scale: 1,
      duration: instellingen.zombies.verschijnSeconden * 1000,
      ease: 'Back.easeOut',
    });
  }

  /**
   * Vastzitten merken: komt hij in vastSeconden bijna niet van zijn plek (klem in een hoek van een bosje),
   * dan probeert hij voortaan de andere kant. Langs een bosje lopen is geen vastzitten: dan blijft hij die kant op gaan.
   */
  kijkOfVast(dt: number): void {
    this.vastKlok += dt;
    if (this.vastKlok < instellingen.bos.vastSeconden) return;
    const verplaatst = Math.hypot(this.x - this.vastX, this.y - this.vastY);
    if (verplaatst < this.snelheid * this.vastKlok * 0.25) this.kant = -this.kant;
    this.vastX = this.x;
    this.vastY = this.y;
    this.vastKlok = 0;
  }

  /** Weg uit het spel, klaar voor hergebruik. */
  slaap(): void {
    this.actief = false;
    this.slaat = false;
    this.scene.tweens.killTweensOf(this.beeld);
    this.scene.tweens.killTweensOf(this.oplicht);
    this.beeld.setVisible(false).setActive(false);
  }

  /** Gevlucht (of de dag begint terwijl hij nog vlucht): rustig vervagen, dan slapen. Telt meteen niet meer mee. */
  verdwijn(): void {
    if (!this.actief) return;
    this.actief = false;
    this.slaat = false;
    this.scene.tweens.killTweensOf(this.beeld);
    this.scene.tweens.add({ targets: this.beeld, alpha: 0, duration: 300, onComplete: () => this.slaap() });
  }

  /** Geraakt door een kogel die in richting `hoek` vloog. Geeft true als hij hierdoor dood is. */
  raak(schade: number, hoek: number): boolean {
    const { oplichtSeconden, terugduw } = instellingen.raakgevoel;
    this.leven -= schade;
    lichtOp(this.scene, this.oplicht, oplichtSeconden);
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
    this.scene.tweens.add({ targets: this.beeld, scale: { from: 1.15, to: 1 }, duration: 160, ease: 'Quad.easeOut' });
  }

  /** Beeld bijwerken na het bewegen. */
  teken(dt: number, loopt: boolean): void {
    if (loopt) this.waggel += dt * 7;
    const zwaai = loopt ? Math.sin(this.waggel) * 0.18 : 0;
    this.beeld.setPosition(this.x, this.y).setRotation(this.hoek + zwaai);
  }
}
