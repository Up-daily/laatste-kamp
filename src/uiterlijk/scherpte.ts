// Teksten en icoontjes zijn plaatjes, gemaakt met de scherpte die het scherm toen had. Verandert die scherpte terwijl het
// spel loopt (sinds 0.57.0: "Batterij sparen" aan of uit), dan maken we ze opnieuw, zodat alles meteen scherp is.

import Phaser from 'phaser';
import { SCHERM_VERANDERD } from '../scherm';
import { icoonTextuur, type IcoonNaam } from './iconen';

/** De naam van een icoontje-plaatje: icoon-<naam>-<beeldpunten> (zie icoonTextuur). */
const ICOON = /^icoon-(.+)-(\d+)$/;

function scherpMaken(scene: Phaser.Scene, lijst: readonly Phaser.GameObjects.GameObject[], keer: number): void {
  for (const ding of lijst) {
    if (ding instanceof Phaser.GameObjects.Text) ding.setResolution(ding.style.resolution * keer);
    else if (ding instanceof Phaser.GameObjects.Container) scherpMaken(scene, ding.list, keer);
    else if (ding instanceof Phaser.GameObjects.Image) {
      const icoon = ICOON.exec(ding.texture.key);
      if (!icoon) continue;
      const { displayWidth, displayHeight } = ding;
      ding.setTexture(icoonTextuur(scene, icoon[1] as IcoonNaam, Number(icoon[2]) * keer)).setDisplaySize(displayWidth, displayHeight);
    }
  }
}

/** Eén keer na het starten: teksten en icoontjes mee laten veranderen met de scherpte. */
export function volgScherpte(spel: Phaser.Game): void {
  spel.events.on(SCHERM_VERANDERD, (keer = 1) => {
    if (keer === 1) return;
    for (const scene of spel.scene.getScenes(false)) if (scene.children) scherpMaken(scene, scene.children.list, keer);
  });
}
