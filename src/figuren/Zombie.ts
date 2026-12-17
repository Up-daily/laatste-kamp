// Eén zombie. Wordt hergebruikt: na afloop gaat hij "slapen" en kan hij later weer opstaan.
// Het lopen en duwen regelt systemen/Zombies.ts, omdat zombies elkaar daarvoor moeten kennen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type Laagje } from '../uiterlijk/uiterlijk';
import { lichtOp } from '../stijl/gevoel';

export class Zombie {
  readonly beeld: Phaser.GameObjects.Container;
  private readonly oplicht: Laagje;
  actief = false;
  x = 0;
  y = 0;
  leven = 0;
  snelheid = 0;
  hoek = 0;
  /** Staat tegen zijn doel aan en slaat erop. */
  slaat = false;
  /** Waar hij heen gaat: het vuur, of de held als die dichtbij is. */
  doel: 'vuur' | 'held' = 'vuur';
  /** Tijd tot de volgende klap, in seconden. */
  klapKlok = 0;
  /** Eigen ritme voor het waggelen, zodat niet alle zombies gelijk lopen. */
  waggel = 0;
  /** Nog uit te voeren terugduw (na een treffer), in beeldpunten. */
  private duwX = 0;
  private duwY = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const delen = uiterlijk.zombie(scene);
    this.beeld = delen.beeld.setVisible(false).setActive(false);
    this.oplicht = delen.oplicht;
  }

  /** Opstaan op (x, y) met dit leven en deze snelheid. */
  wekOp(x: number, y: number, leven: number, snelheid: number): void {
    this.actief = true;
    this.x = x;
    this.y = y;
    this.leven = leven;
    this.snelheid = snelheid;
    this.slaat = false;
    this.doel = 'vuur';
    this.duwX = 0;
    this.duwY = 0;
    this.klapKlok = Math.random() / instellingen.zombies.klappenPerSeconde;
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

  /** Weg uit het spel, klaar voor hergebruik. */
  slaap(): void {
    this.actief = false;
    this.slaat = false;
    this.scene.tweens.killTweensOf(this.beeld);
    this.scene.tweens.killTweensOf(this.oplicht);
    this.beeld.setVisible(false).setActive(false);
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
