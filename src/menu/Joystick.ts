// Zwevende joystick: verschijnt waar je je duim neerzet, verdwijnt als je loslaat.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { besturing } from '../systemen/invoer';

export class Joystick {
  private readonly basis: Phaser.GameObjects.Container;
  private readonly knop: Phaser.GameObjects.Container;
  private vinger: number | null = null;
  private readonly midden = new Phaser.Math.Vector2();
  /** Uit (bijvoorbeeld als de telefoon dwars is). */
  actief = true;
  /** Even uit omdat er met twee vingers geknepen (gezoomd) wordt. */
  geblokkeerd = false;

  constructor(private readonly scene: Phaser.Scene) {
    const delen = uiterlijk.joystick(scene, instellingen.joystick.straal);
    this.basis = delen.basis.setVisible(false).setDepth(50);
    this.knop = delen.knop.setVisible(false).setDepth(51);

    const invoer = scene.input;
    invoer.on(Phaser.Input.Events.POINTER_DOWN, this.neer, this);
    invoer.on(Phaser.Input.Events.POINTER_MOVE, this.beweeg, this);
    invoer.on(Phaser.Input.Events.POINTER_UP, this.los, this);
    invoer.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.los, this);
    // Naar een andere app of tabblad: loslaten, anders blijft de held doorlopen.
    scene.game.events.on(Phaser.Core.Events.BLUR, () => this.loslaten());
    scene.game.events.on(Phaser.Core.Events.HIDDEN, () => this.loslaten());
  }

  private punt(p: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.scene.cameras.main.getWorldPoint(p.x, p.y);
  }

  private neer(p: Phaser.Input.Pointer, onderVinger: Phaser.GameObjects.GameObject[]): void {
    // Tik je op een knop of bord, dan is dat geen joystick.
    if (!this.actief || this.geblokkeerd || this.vinger !== null || onderVinger.length > 0) return;
    this.vinger = p.id;
    const { x, y } = this.punt(p);
    this.midden.set(x, y);
    this.basis.setPosition(x, y).setVisible(true).setAlpha(1).setScale(0.85);
    this.knop.setPosition(x, y).setVisible(true);
    // Kort "opveren" bij verschijnen: duidelijke reactie op je duim.
    this.scene.tweens.add({ targets: this.basis, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.stuur(x, y);
  }

  private beweeg(p: Phaser.Input.Pointer): void {
    if (p.id !== this.vinger) return;
    const { x, y } = this.punt(p);
    this.stuur(x, y);
  }

  private los(p: Phaser.Input.Pointer): void {
    if (p.id !== this.vinger) return;
    this.loslaten();
  }

  /** Laat de joystick los: verbergen en stilstaan. */
  loslaten(): void {
    this.vinger = null;
    besturing.x = 0;
    besturing.y = 0;
    this.basis.setVisible(false);
    this.knop.setVisible(false);
  }

  private stuur(x: number, y: number): void {
    const { straal, dodeZone } = instellingen.joystick;
    const dx = x - this.midden.x;
    const dy = y - this.midden.y;
    const lengte = Math.sqrt(dx * dx + dy * dy);
    const begrensd = Math.min(lengte, straal);
    const nx = lengte > 0 ? dx / lengte : 0;
    const ny = lengte > 0 ? dy / lengte : 0;

    this.knop.setPosition(this.midden.x + nx * begrensd, this.midden.y + ny * begrensd);

    // Hoe verder van het midden, hoe sneller (na een klein stukje zonder effect).
    const kracht = Phaser.Math.Clamp((begrensd / straal - dodeZone) / (1 - dodeZone), 0, 1);
    besturing.x = nx * kracht;
    besturing.y = ny * kracht;
  }
}
