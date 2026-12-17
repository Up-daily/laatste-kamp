// Zoomen door met twee vingers te knijpen (geen knoppen).
// - Alleen vingers op een lege plek tellen (niet op een knop, het vakje of een bord).
// - Komt er een tweede vinger bij, dan stopt de joystick meteen en wordt het knijpen: de held loopt dan niet.
//   Pas als alle knijpvingers los zijn, kan de joystick weer starten.
// - Eén vinger zoomt nooit: de joystick kan dus niet per ongeluk zoomen.

import Phaser from 'phaser';
import type { Joystick } from './Joystick';

export class Knijpen {
  /** De vingers op een lege plek, met waar ze nu zijn. */
  private readonly vingers = new Map<number, Phaser.Math.Vector2>();
  /** Bezig met knijpen: de afstand tussen de vingers en de zoom bij het begin. */
  private begin: { afstand: number; zoom: number } | null = null;
  /** Uit (bijvoorbeeld als er een bord open staat). */
  actief = true;

  constructor(
    scene: Phaser.Scene,
    private readonly joystick: Joystick,
    private readonly huidig: () => number,
    private readonly zet: (zoom: number) => void,
  ) {
    const invoer = scene.input;
    invoer.on(Phaser.Input.Events.POINTER_DOWN, this.neer, this);
    invoer.on(Phaser.Input.Events.POINTER_MOVE, this.beweeg, this);
    invoer.on(Phaser.Input.Events.POINTER_UP, this.los, this);
    invoer.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.los, this);
    scene.game.events.on(Phaser.Core.Events.BLUR, () => this.stop());
    scene.game.events.on(Phaser.Core.Events.HIDDEN, () => this.stop());
  }

  private neer(p: Phaser.Input.Pointer, onderVinger: Phaser.GameObjects.GameObject[]): void {
    if (!this.actief || onderVinger.length > 0) return;
    this.vingers.set(p.id, new Phaser.Math.Vector2(p.x, p.y));
    if (this.vingers.size === 2) {
      // Twee vingers: knijpen. De joystick stopt en blijft uit tot alle vingers los zijn.
      this.joystick.loslaten();
      this.joystick.geblokkeerd = true;
      this.begin = { afstand: Math.max(1, this.afstand()), zoom: this.huidig() };
    }
  }

  private beweeg(p: Phaser.Input.Pointer): void {
    const punt = this.vingers.get(p.id);
    if (!punt) return;
    punt.set(p.x, p.y);
    if (this.begin && this.vingers.size >= 2) this.zet(this.begin.zoom * (this.afstand() / this.begin.afstand));
  }

  private los(p: Phaser.Input.Pointer): void {
    if (!this.vingers.delete(p.id)) return;
    // Eén vinger van het knijpen los: stoppen met zoomen (de andere vinger wordt geen joystick).
    if (this.vingers.size < 2) this.begin = null;
    if (this.vingers.size === 0) this.joystick.geblokkeerd = false;
  }

  /** Alles los (andere app, bord open). */
  stop(): void {
    this.vingers.clear();
    this.begin = null;
    this.joystick.geblokkeerd = false;
  }

  /** Afstand tussen de eerste twee vingers. */
  private afstand(): number {
    const [a, b] = [...this.vingers.values()];
    return a && b ? Phaser.Math.Distance.BetweenPoints(a, b) : 0;
  }
}
