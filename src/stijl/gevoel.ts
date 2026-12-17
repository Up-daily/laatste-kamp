// Spelgevoel: vaste effecten die overal hetzelfde werken.
// In stap 1 alleen flakkeren. Oplichten, terugslag en trillen komen in latere stappen.

import Phaser from 'phaser';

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
