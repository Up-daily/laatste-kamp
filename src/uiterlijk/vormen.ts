// Fase 1: alles als simpele vormen, in de kleuren van het palet.

import Phaser from 'phaser';
import { palet, doorzichtig } from '../stijl/palet';
import { flakker } from '../stijl/gevoel';
import type { Uiterlijk } from './uiterlijk';

const GLOED = 'vormen-gloed';
const VONK = 'vormen-vonk';

/** Maakt eenmalig de zachte gloed (een rond kleurverloop) en een vonkje. */
function maakTexturen(scene: Phaser.Scene): void {
  if (!scene.textures.exists(GLOED)) {
    const maat = 512;
    const doek = scene.textures.createCanvas(GLOED, maat, maat);
    if (doek) {
      const ctx = doek.getContext();
      const verloop = ctx.createRadialGradient(maat / 2, maat / 2, 0, maat / 2, maat / 2, maat / 2);
      verloop.addColorStop(0, doorzichtig(palet.gloed, 0.55));
      verloop.addColorStop(0.18, doorzichtig(palet.kampvuur, 0.4));
      verloop.addColorStop(0.5, doorzichtig(palet.kampvuur, 0.12));
      verloop.addColorStop(1, doorzichtig(palet.kampvuur, 0));
      ctx.fillStyle = verloop;
      ctx.fillRect(0, 0, maat, maat);
      doek.refresh();
    }
  }
  if (!scene.textures.exists(VONK)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(palet.gloed.getal, 1).fillRect(0, 0, 3, 3);
    g.generateTexture(VONK, 3, 3);
    g.destroy();
  }
}

export const vormen: Uiterlijk = {
  grond(scene, breedte, hoogte, vakje) {
    const g = scene.add.graphics();
    g.fillStyle(palet.asfalt.getal, 1).fillRect(0, 0, breedte, hoogte);

    // Kampgrond rond het midden: een vlek aarde.
    g.fillStyle(palet.aarde.getal, 0.55).fillCircle(breedte / 2, hoogte / 2, vakje * 3.2);
    g.fillStyle(palet.aarde.getal, 0.35).fillCircle(breedte / 2, hoogte / 2, vakje * 4.5);

    // Raster: dunne lijnen, elke vierde lijn iets duidelijker.
    for (let i = 0, x = 0; x <= breedte; i++, x += vakje) {
      g.lineStyle(i % 4 === 0 ? 2 : 1, palet.beton.getal, i % 4 === 0 ? 0.35 : 0.18);
      g.lineBetween(x, 0, x, hoogte);
    }
    for (let i = 0, y = 0; y <= hoogte; i++, y += vakje) {
      g.lineStyle(i % 4 === 0 ? 2 : 1, palet.beton.getal, i % 4 === 0 ? 0.35 : 0.18);
      g.lineBetween(0, y, breedte, y);
    }

    // Rand van de kaart.
    g.lineStyle(6, palet.roest.getal, 0.6).strokeRect(0, 0, breedte, hoogte);
  },

  kampvuur(scene, x, y) {
    maakTexturen(scene);

    const gloed = scene.add.image(0, 0, GLOED).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1);
    const hout1 = scene.add.rectangle(0, 6, 44, 9, palet.hout.getal).setAngle(25);
    const hout2 = scene.add.rectangle(0, 6, 44, 9, palet.hout.getal).setAngle(-25);
    const vlam = scene.add.circle(0, 0, 17, palet.kampvuur.getal);
    const kern = scene.add.circle(0, -2, 8, palet.gloed.getal);

    const vonken = scene.add.particles(0, -6, VONK, {
      speedX: { min: -14, max: 14 },
      speedY: { min: -70, max: -25 },
      lifespan: { min: 500, max: 1300 },
      alpha: { start: 1, end: 0 },
      scale: { start: 1.2, end: 0.4 },
      frequency: 140,
      quantity: 1,
      blendMode: Phaser.BlendModes.ADD,
    });

    flakker(scene, gloed, { schaal: [0.95, 1.2], alpha: [0.75, 1], duur: [90, 260] });
    flakker(scene, vlam, { schaal: [0.85, 1.15], alpha: [0.85, 1], duur: [60, 180] });
    flakker(scene, kern, { schaal: [0.7, 1.25], alpha: [0.8, 1], duur: [50, 140] });

    return scene.add.container(x, y, [gloed, hout1, hout2, vlam, kern, vonken]);
  },
};
