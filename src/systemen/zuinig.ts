// Zuinig met batterij en warmte (harde eis, sinds 0.7.1).
// - Het spel tekent hooguit instellingen.zuinig.beeldenPerSeconde beelden per seconde, ook op telefoons met een
//   scherm van 90 of 120 Hz. Meer is voor dit rustige spel niet nodig en kost alleen batterij.
// - Staat het spel stil (pauze, een bord open, game over), dan zakt het naar rustBeelden per seconde. Raak je het
//   scherm aan, dan is het even weer vlot (zodat knoppen meteen reageren), en daarna weer rustig.
// - Op de achtergrond (andere app, scherm uit) stopt Phaser zelf helemaal met tekenen.
// - Meten: rekentijd per beeld = de tijd van het begin van een stap tot na het tekenen (alleen het werk in JavaScript).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';

/** De laatste metingen, voor de snelheidsmeter in testmodus. */
export const meting = { beeldenPerSeconde: 0, rekenMs: 0, hoogsteMs: 0 };

let spel: Phaser.Game | null = null;
let rust = false;
/** Tot wanneer het na een aanraking even vlot blijft (ms, performance.now). */
let wakkerTot = 0;

/** Zet het aantal beelden per seconde van de spelklok (werkt omdat het spel met een grens is gestart). */
function zetGrens(beelden: number): void {
  if (!spel) return;
  const klok = spel.loop as Phaser.Core.TimeStep & { _limitRate: number };
  if (klok.fpsLimit === beelden) return;
  klok.fpsLimit = beelden;
  klok._limitRate = 1000 / beelden;
}

function pasToe(): void {
  const { beeldenPerSeconde, rustBeelden } = instellingen.zuinig;
  zetGrens(rust && performance.now() > wakkerTot ? rustBeelden : beeldenPerSeconde);
}

/** De grens voor de spelklok, bij het starten van het spel. */
export function klokInstelling(): Phaser.Types.Core.FPSConfig {
  return { limit: instellingen.zuinig.beeldenPerSeconde };
}

/** Eén keer na het starten: meten en de rustmodus mogelijk maken. */
export function begin(game: Phaser.Game): void {
  spel = game;
  let beginStap = 0;
  let beelden = 0;
  let somMs = 0;
  let hoogste = 0;
  let sinds = performance.now();
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    beginStap = performance.now();
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    const nu = performance.now();
    const ms = nu - beginStap;
    beelden++;
    somMs += ms;
    hoogste = Math.max(hoogste, ms);
    // Elke halve seconde de meting bijwerken.
    if (nu - sinds >= 500) {
      meting.beeldenPerSeconde = (beelden * 1000) / (nu - sinds);
      meting.rekenMs = somMs / beelden;
      meting.hoogsteMs = hoogste;
      beelden = 0;
      somMs = 0;
      hoogste = 0;
      sinds = nu;
    }
    if (rust && nu > wakkerTot) pasToe();
  });
  // Aanraken maakt het spel even vlot (ook als het in rust is).
  const wek = () => {
    wakkerTot = performance.now() + instellingen.zuinig.wakkerNaAanraken * 1000;
    pasToe();
  };
  game.canvas.addEventListener('pointerdown', wek, { passive: true });
  game.canvas.addEventListener('touchstart', wek, { passive: true });
}

/** Staat het spel stil (pauze, bord open, game over)? Dan rustig aan. */
export function zetRust(aan: boolean): void {
  if (rust === aan) return;
  rust = aan;
  if (aan) wakkerTot = performance.now() + instellingen.zuinig.wakkerNaAanraken * 1000;
  pasToe();
}
