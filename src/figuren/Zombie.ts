// Eén zombie. Wordt hergebruikt: na afloop gaat hij "slapen" en kan hij later weer opstaan.
// Het lopen en duwen regelt systemen/Zombies.ts, omdat zombies elkaar daarvoor moeten kennen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export class Zombie {
  readonly beeld: Phaser.GameObjects.Container;
  actief = false;
  x = 0;
  y = 0;
  leven = 0;
  snelheid = 0;
  hoek = 0;
  /** Staat bij het vuur en slaat erop. */
  slaat = false;
  /** Tijd tot de volgende klap, in seconden. */
  klapKlok = 0;
  /** Eigen ritme voor het waggelen, zodat niet alle zombies gelijk lopen. */
  waggel = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.beeld = uiterlijk.zombie(scene).setVisible(false).setActive(false);
  }

  /** Opstaan op (x, y) met dit leven en deze snelheid. */
  wekOp(x: number, y: number, leven: number, snelheid: number): void {
    this.actief = true;
    this.x = x;
    this.y = y;
    this.leven = leven;
    this.snelheid = snelheid;
    this.slaat = false;
    this.klapKlok = Math.random() / instellingen.zombies.klappenPerSeconde;
    this.waggel = Math.random() * Math.PI * 2;
    this.scene.tweens.killTweensOf(this.beeld);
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
    this.beeld.setVisible(false).setActive(false);
  }

  /** Een klap op het vuur: even naar voren buigen. */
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
