// Stammen op de grond (stap K7): een omgehakte boom laat een paar stammen achter.
// Oppakken en dragen komt in stap K8. Tot die tijd blijven ze gewoon liggen.

import Phaser from 'phaser';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Stam {
  x: number;
  y: number;
  beeld: Phaser.GameObjects.Image;
}

export class Stammen {
  readonly lijst: Stam[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  get aantal(): number {
    return this.lijst.length;
  }

  /** Alle stammen weg (na game over is de kaart weer zoals aan het begin). */
  ruimOp(): void {
    for (const stam of this.lijst) stam.beeld.destroy();
    this.lijst.length = 0;
  }

  /** Een boom is op (x, y) omgevallen in richting `hoek`: leg er zoveel stammen neer, op een rijtje die kant op. */
  leg(x: number, y: number, hoek: number, aantal: number): void {
    for (let i = 0; i < aantal; i++) {
      const afstand = 14 + i * 11;
      const zij = (i % 2 === 0 ? 1 : -1) * Phaser.Math.FloatBetween(2, 7);
      const sx = x + Math.cos(hoek) * afstand - Math.sin(hoek) * zij;
      const sy = y + Math.sin(hoek) * afstand + Math.cos(hoek) * zij;
      const beeld = uiterlijk
        .stam(this.scene)
        .setDepth(this.diepte)
        .setPosition(sx, sy)
        .setRotation(hoek + Math.PI / 2 + Phaser.Math.FloatBetween(-0.35, 0.35))
        .setAlpha(0);
      // Rollen even na en komen dan stil te liggen.
      this.scene.tweens.add({ targets: beeld, alpha: 1, delay: 450 + i * 60, duration: 200 });
      this.lijst.push({ x: sx, y: sy, beeld });
    }
  }
}
