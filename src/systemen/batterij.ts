// ============================================================================
//  BATTERIJ SPAREN (sinds 0.57.0)
//  De stand op het pauzebord: 30 beelden per seconde in plaats van 60, en op een telefoon iets minder scherp getekend
//  (2 beeldpunten per schermpunt in plaats van 2,5). Samen is dat ongeveer drie keer minder werk voor de grafische chip.
//  Op een telefoon of tablet staat hij vanzelf aan; de keuze van de speler wordt onthouden op dit toestel.
//  Alleen tekenen: de spelregels merken er niets van (de getallen staan in instellingen.zuinig en instellingen.scherm).
// ============================================================================

import { instellingen } from '../config/instellingen';
import { bewaar, lees } from './opslag';

const SLEUTEL = 'batterij';

/** Bedien je dit toestel met je vinger (een telefoon of tablet)? */
export function isTelefoon(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/** Wat er bij het opstarten geldt: de bewaarde keuze, en anders aan op een telefoon. */
export function beginStand(bewaard: string | null, telefoon: boolean): boolean {
  return bewaard === 'aan' || (bewaard !== 'uit' && telefoon);
}

let aan: boolean | null = null;

/** Staat "Batterij sparen" aan? */
export function spaartBatterij(): boolean {
  aan ??= beginStand(lees(SLEUTEL), isTelefoon());
  return aan;
}

/** Aan- of uitzetten, en onthouden. (Het scherm en de beeldklok moeten daarna opnieuw kijken, zie HudScene.) */
export function zetBatterijSparen(nieuw: boolean): void {
  aan = nieuw;
  bewaar(SLEUTEL, nieuw ? 'aan' : 'uit');
}

/** Zoveel beelden per seconde tekenen we nu hooguit. */
export function beeldenNu(): number {
  const { spaarBeelden, beeldenPerSeconde } = instellingen.zuinig;
  return spaartBatterij() ? spaarBeelden : beeldenPerSeconde;
}

/** Zo scherp tekenen we nu hooguit (beeldpunten per schermpunt). */
export function scherpteNu(): number {
  const { spaarScherpte, maxScherpte } = instellingen.scherm;
  return spaartBatterij() ? spaarScherpte : maxScherpte;
}
