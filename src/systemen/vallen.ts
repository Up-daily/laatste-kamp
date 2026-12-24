// ============================================================================
//  DE VAL (sinds 0.53.0, deel J): de spelregels, los van het tekenen (afspraak punt 10).
//  Een kuil met houten spiesen, gegraven door een bouwer met een schep. Wat een zombie bij een val doet, hangt af van
//  zijn soort: een domme zombie loopt erin en gaat dood, een sluiper (slim, van een afleiding) loopt eromheen, een kolos
//  valt erin, verliest een deel van zijn leven (sinds 0.54.0) en klimt eruit, de baas loopt eroverheen. Is de val vol (of
//  nog niet af), dan lopen ze er allemaal overheen. Zonder Phaser, zodat het later ook op een server kan draaien (multiplayer, docs/MULTIPLAYER.md deel 5b).
// ============================================================================

import type { ZombieNaam } from '../config/zombies';

/** Wat een zombie doet als hij bij een val komt. */
export type ValReactie = 'dood' | 'klimt' | 'om' | 'over';

/** Wat de regels van een val moeten weten. */
export interface ValStaat {
  /** Is hij af (uitgegraven, met spiesen)? */
  af: boolean;
  /** Hoeveel zombies er al in liggen. */
  inhoud: number;
}

/** Werkt deze val nog (af en niet vol)? */
export function valWerkt(val: ValStaat, vol: number): boolean {
  return val.af && val.inhoud < vol;
}

/**
 * Wat doet een zombie van deze soort bij deze val? De baas loopt overal overheen, net als iedereen over een val die vol
 * of nog niet af is. Een sluiper loopt eromheen (ook om een volle: hij weet niet dat hij vol is). Een kolos valt erin en
 * klimt eruit. De rest valt erin en gaat dood.
 */
export function valReactie(soort: ZombieNaam, sluip: boolean, val: ValStaat, vol: number): ValReactie {
  if (soort === 'baas' || !val.af) return 'over';
  if (sluip) return 'om';
  if (val.inhoud >= vol) return 'over';
  return soort === 'kolos' ? 'klimt' : 'dood';
}

/** Zoveel leven kosten de spiesen een kolos (sinds 0.54.0): een vast deel van zijn volle leven, hoe gewond hij ook al is. */
export function kolosSchade(volLeven: number, deel: number): number {
  return volLeven * deel;
}

/** Een zombie viel erin en ging dood: de val heeft er één meer (hooguit vol). */
export function valErbij(val: ValStaat, vol: number): number {
  return Math.min(vol, val.inhoud + 1);
}

/** Moet deze val overdag leeggemaakt worden (en nieuwe spiesen krijgen)? Alleen een volle. */
export function moetLeeg(val: ValStaat, vol: number): boolean {
  return val.af && val.inhoud >= vol;
}

/** Hoeveel zombies er in een val liggen, uit een opgeslagen spel (iets vreemds wordt 0, hooguit vol). */
export function leesValInhoud(x: unknown, vol: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(vol, Math.floor(x))) : 0;
}
