// Spelgevoel: vaste effecten die overal hetzelfde werken.
// Flakkeren (vuur), oplichten (treffer), het scherm laten trillen en snippers strooien.
// Hoe iets eruitziet komt uit uiterlijk/; hier staat alleen hoe het beweegt.

import Phaser from 'phaser';
import type { Laagje } from '../uiterlijk/uiterlijk';

type Flakkerbaar = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle;

export interface FlakkerOpties {
  schaal: readonly [number, number];
  alpha: readonly [number, number];
  /** Kortste en langste duur van één flakkering, in milliseconden. */
  duur: readonly [number, number];
}

/** Laat iets onregelmatig flakkeren, zoals vuur. Blijft doorgaan tot het object verdwijnt. */
export function flakker(scene: Phaser.Scene, doel: Flakkerbaar, opties: FlakkerOpties): void {
  const volgende = (): void => {
    if (!doel.active) return;
    scene.tweens.add({
      targets: doel,
      scale: Phaser.Math.FloatBetween(opties.schaal[0], opties.schaal[1]),
      alpha: Phaser.Math.FloatBetween(opties.alpha[0], opties.alpha[1]),
      duration: Phaser.Math.Between(opties.duur[0], opties.duur[1]),
      ease: 'Sine.easeInOut',
      onComplete: volgende,
    });
  };
  volgende();
}

/** Laat een (onzichtbaar) laagje kort oplichten en weer wegzakken. */
export function lichtOp(scene: Phaser.Scene, laag: Laagje, seconden: number, sterkte = 1): void {
  scene.tweens.killTweensOf(laag);
  laag.setVisible(true).setAlpha(sterkte);
  scene.tweens.add({
    targets: laag,
    alpha: 0,
    duration: seconden * 1000,
    ease: 'Quad.easeOut',
    onComplete: () => laag.setVisible(false),
  });
}

/** Laat het scherm even trillen. Een lopende tril wordt niet onderbroken. */
export function tril(camera: Phaser.Cameras.Scene2D.Camera, seconden: number, sterkte: number): void {
  camera.shake(seconden * 1000, sterkte, false);
}

export interface SnipperOpties {
  aantal: number;
  /** Hoe lang ze blijven liggen voor ze vervagen (seconden). */
  blijven: number;
  /** Hoe lang het vervagen duurt (seconden). */
  vervagen: number;
}

/**
 * Snippers: kleine stukjes die wegspringen, even blijven liggen en dan vervagen.
 * Ze worden hergebruikt; zijn ze allemaal in gebruik, dan wordt de oudste opnieuw gebruikt.
 */
export class Snippers {
  private readonly lijst: Laagje[] = [];
  private volgende = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly maak: (nummer: number) => Laagje,
    private readonly max: number,
    private readonly diepte: number,
  ) {}

  /** Strooi snippers rond (x, y), vooral in richting `hoek` (de kant waar de kogel heen ging). */
  strooi(x: number, y: number, hoek: number, opties: SnipperOpties): void {
    for (let i = 0; i < opties.aantal; i++) {
      const snipper = this.pak();
      const richting = hoek + Phaser.Math.FloatBetween(-1.4, 1.4);
      const afstand = Phaser.Math.FloatBetween(10, 34);
      this.scene.tweens.killTweensOf(snipper);
      snipper
        .setPosition(x + Phaser.Math.FloatBetween(-4, 4), y + Phaser.Math.FloatBetween(-4, 4))
        .setRotation(Phaser.Math.FloatBetween(0, Math.PI))
        .setAlpha(1)
        .setVisible(true)
        .setActive(true);
      // Wegspringen en afremmen...
      this.scene.tweens.add({
        targets: snipper,
        x: snipper.x + Math.cos(richting) * afstand,
        y: snipper.y + Math.sin(richting) * afstand,
        rotation: snipper.rotation + Phaser.Math.FloatBetween(-3, 3),
        duration: Phaser.Math.Between(180, 320),
        ease: 'Cubic.easeOut',
      });
      // ...even blijven liggen en dan vervagen.
      this.scene.tweens.add({
        targets: snipper,
        alpha: 0,
        delay: opties.blijven * 1000,
        duration: opties.vervagen * 1000,
        onComplete: () => snipper.setVisible(false).setActive(false),
      });
    }
  }

  /** Alle snippers weg. */
  ruimOp(): void {
    for (const s of this.lijst) {
      this.scene.tweens.killTweensOf(s);
      s.setVisible(false).setActive(false);
    }
  }

  private pak(): Laagje {
    const vrij = this.lijst.find((s) => !s.active);
    if (vrij) return vrij;
    if (this.lijst.length < this.max) {
      const nieuw = this.maak(this.lijst.length);
      nieuw.setDepth(this.diepte);
      this.lijst.push(nieuw);
      return nieuw;
    }
    // Allemaal in gebruik: hergebruik de oudste.
    const oudste = this.lijst[this.volgende];
    this.volgende = (this.volgende + 1) % this.lijst.length;
    return oudste;
  }
}
