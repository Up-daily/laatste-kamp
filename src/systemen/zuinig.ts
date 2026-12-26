// Zuinig met batterij en warmte (harde eis, sinds 0.7.1).
// - Het spel tekent hooguit instellingen.zuinig.beeldenPerSeconde beelden per seconde, ook op telefoons met een
//   scherm van 90 of 120 Hz. Meer is voor dit spel niet nodig en kost alleen batterij.
// - Gelijkmatig (sinds 0.8.1): de grens van Phaser telt tijd op en tekent pas als die "vol" is. Op een scherm van
//   60 of 120 Hz komt de opgetelde tijd door kleine afrondingen net te kort, en dan valt er steeds een extra beeld
//   weg (30 werd zo 20 tot 24, met haperingen). Daarom een eigen stap: we schatten hoe vaak het scherm ververst en
//   tekenen precies elk n-de beeld van het scherm (60 op 120 Hz: elk tweede beeld; op 60 Hz: elk beeld; op 90 Hz:
//   elk tweede beeld, dus 45). Zo is de tijd tussen twee beelden altijd gelijk.
// - Met "Batterij sparen" aan (sinds 0.57.0, batterij.ts) zijn het er 30 in plaats van 60.
// - Staat het spel stil (pauze, een bord open, game over), dan zakt het naar rustBeelden per seconde. Raak je het
//   scherm aan, dan is het even weer vlot (zodat knoppen meteen reageren), en daarna weer rustig. Schuift de vinger
//   (slepen), dan blijft het vlot zolang hij schuift (sinds 0.26.4).
// - Op de achtergrond (andere app, scherm uit) stopt Phaser zelf helemaal met tekenen.
// - Meten: rekentijd per beeld = de tijd van het begin van een stap tot na het tekenen (alleen het werk in JavaScript).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { beeldenNu } from './batterij';

/** De laatste metingen, voor de snelheidsmeter in testmodus. */
export const meting = { beeldenPerSeconde: 0, rekenMs: 0, hoogsteMs: 0 };

let spel: Phaser.Game | null = null;
let rust = false;
/** Tot wanneer het na een aanraking even vlot blijft (ms, performance.now). */
let wakkerTot = 0;

type Klok = Phaser.Core.TimeStep & { _limitRate: number };

/** Hoe vaak het scherm ververst (ms tussen twee beelden van het scherm): het midden van de laatste metingen. */
let verversing = 1000 / 60;
const laatste: number[] = [];
const gesorteerd: number[] = [];
let vorigeSchermBeeld = 0;
let opgespaard = 0;

function meetVerversing(ruw: number): void {
  // Heel lange pauzes (achtergrond, een haperend beeld van de browser) tellen niet mee.
  if (ruw <= 2 || ruw > 50) return;
  laatste.push(ruw);
  if (laatste.length > 21) laatste.shift();
  gesorteerd.length = 0;
  for (const d of laatste) gesorteerd.push(d);
  gesorteerd.sort((a, b) => a - b);
  verversing = gesorteerd[gesorteerd.length >> 1];
}

// Vervangt de grens van Phaser. Moet gebeuren voordat het spel start (Phaser koppelt de stap bij het starten).
Phaser.Core.TimeStep.prototype.stepLimitFPS = function (this: Klok, tijd: number): void {
  const ruw = vorigeSchermBeeld ? Math.max(0, tijd - vorigeSchermBeeld) : verversing;
  vorigeSchermBeeld = tijd;
  meetVerversing(ruw);
  opgespaard += ruw;
  // Elk n-de beeld van het scherm, zodat het nooit sneller gaat dan de grens. De marge van 0,15 vangt kleine
  // meetfouten op (een 60 Hz-scherm dat net iets sneller lijkt, telt nog als 60).
  const n = Math.max(1, Math.ceil(this._limitRate / verversing - 0.15));
  if (opgespaard + verversing * 0.5 < n * verversing) return;
  opgespaard = 0;
  this.step(tijd);
};

/** Zet het aantal beelden per seconde van de spelklok (werkt omdat het spel met een grens is gestart). */
function zetGrens(beelden: number): void {
  if (!spel) return;
  const klok = spel.loop as Klok;
  if (klok.fpsLimit === beelden) return;
  klok.fpsLimit = beelden;
  klok._limitRate = 1000 / beelden;
}

function pasToe(): void {
  zetGrens(rust && performance.now() > wakkerTot ? instellingen.zuinig.rustBeelden : beeldenNu());
}

/** "Batterij sparen" ging aan of uit: de beeldklok meteen aanpassen. */
export function nieuweStand(): void {
  pasToe();
}

/** De grens voor de spelklok, bij het starten van het spel. */
export function klokInstelling(): Phaser.Types.Core.FPSConfig {
  return { limit: beeldenNu() };
}

/** Eén keer na het starten: meten en de rustmodus mogelijk maken. */
export function begin(game: Phaser.Game): void {
  spel = game;
  let beginStap = -1;
  let beelden = 0;
  let somMs = 0;
  let hoogste = 0;
  let sinds = performance.now();
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    beginStap = performance.now();
  });
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    const nu = performance.now();
    // Zonder begin van deze stap (het kan niet anders, maar zeker is zeker) niet meten: een oude begintijd zou
    // de hele tijd sindsdien als rekentijd tellen (zo ging het mis in de haalbaarheidstest van 0.10.1).
    if (beginStap < 0) return;
    const ms = nu - beginStap;
    beginStap = -1;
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
  // Slepen (sinds 0.26.4): zolang een vinger over het scherm schuift, blijft het vlot. Zo loopt een schuifbalk (de
  // wapenkamer) of een lijst ("Wat is er nieuw") vloeiend mee, ook op een bord dat het spel verder rustig zet.
  // Eerst bleef het maar 1,5 seconde na het neerzetten van de vinger vlot, en zakte het tijdens het slepen naar 5.
  const sleep = (e: PointerEvent) => {
    if (e.buttons !== 0 || e.pointerType === 'touch') wek();
  };
  game.canvas.addEventListener('pointermove', sleep, { passive: true });
  game.canvas.addEventListener('touchmove', wek, { passive: true });
}

/** Testen: is het spel nu in rust (zo traag als rustBeelden)? */
export function inRust(): boolean {
  return rust && performance.now() > wakkerTot;
}

/** Staat het spel stil (pauze, bord open, game over)? Dan rustig aan. */
export function zetRust(aan: boolean): void {
  if (rust === aan) return;
  rust = aan;
  if (aan) wakkerTot = performance.now() + instellingen.zuinig.wakkerNaAanraken * 1000;
  pasToe();
}
