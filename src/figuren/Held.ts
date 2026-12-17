// De held: loopt met de joystick, kan niet van de kaart af en niet door het kampvuur.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { besturing } from '../systemen/invoer';

export class Held {
  readonly beeld: Phaser.GameObjects.Container;
  x: number;
  y: number;
  readonly straal = instellingen.held.straal;
  private hoek = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly vuur: { x: number; y: number },
  ) {
    this.x = x;
    this.y = y;
    this.beeld = uiterlijk.held(scene, x, y);
  }

  /** Terug naar het begin: naast het kampvuur, kijkend naar rechts. */
  zetTerug(): void {
    this.x = this.vuur.x + instellingen.held.startAfstand;
    this.y = this.vuur.y;
    this.hoek = 0;
    this.beeld.setPosition(this.x, this.y).setRotation(0);
  }

  /** dt = verstreken tijd in seconden. */
  update(dt: number): void {
    const { snelheid, straal, draaiSnelheid } = instellingen.held;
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

    // Draai soepel naar de looprichting.
    if (vx !== 0 || vy !== 0) {
      const doel = Math.atan2(vy, vx);
      this.hoek = Phaser.Math.Angle.RotateTo(this.hoek, doel, draaiSnelheid * dt);
    }

    this.beeld.setPosition(this.x, this.y).setRotation(this.hoek);
  }
}
