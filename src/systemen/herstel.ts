// Herstellen (stap K11, sinds 0.24.0; sinds 0.43.0 met de hamer, deel D): de spelregels, los van het tekenen (zonder
// Phaser; zie WERKAFSPRAKEN punt 10).
// - Een beschadigd bouwwerk (muur, poort, gebouw, tent, proviand, losse fakkel) herstel je met een hamer: per stuk hout
//   (of steen, bij een stenen muur) komt er zoveel leven bij als de hamer geeft (wit 10 tot oranje 40, zie
//   instellingen.uitrusting.hamer). Zonder hamer kan het niet.
// - Ontbreekt er minder dan een half stuk aan leven, dan telt het als heel: dan gaat er niets meer in (geen hout of steen
//   verspillen, zoals bij het kampvuur).
// - Schade zie je in drie stappen: licht beschadigd, zwaar beschadigd, bijna kapot.
// - Het leven van elk bouwwerk staat op één plek: gebouwLeven in de instellingen.
import { gebouwLeven, instellingen } from '../config/instellingen';
import type { Zeldzaamheid } from '../config/wapens';
import { hamerHerstel } from './uitrusting';

/** Iets met leven dat je kunt herstellen. */
export interface Heelheid {
  leven: number;
  max: number;
}

/** Waar je het mee herstelt. */
export type HerstelStof = 'hout' | 'steen';

/** Zoveel leven geeft één stuk hout of steen met deze hamer (geen hamer: 0, dan kan het niet). */
export function herstelPer(hamer: Zeldzaamheid | null): number {
  return hamer ? hamerHerstel(hamer) : 0;
}

/** Het minste dat een hamer geeft (een witte): hiermee kijken we of iets nog hersteld moet worden. */
export function minstePer(): number {
  return instellingen.uitrusting.hamer[0];
}

/** Zoveel stukken (hout of steen) zijn nodig om het weer (bijna) vol te maken, met `per` leven per stuk. 0 = heel genoeg. */
export function stukkenNodig(h: Heelheid, per: number): number {
  const mist = h.max - h.leven;
  if (per <= 0 || mist <= 0 || h.leven <= 0) return 0;
  // Een half stuk of meer telt als een heel stuk (dan maakt dat stuk hem vol); minder telt niet.
  return Math.floor(mist / per + 0.5);
}

/** Eén stuk erin: er komt `per` leven bij, tot vol. Geeft true als hij nu heel (genoeg) is. */
export function herstelMet(h: Heelheid, per: number): boolean {
  h.leven = Math.min(h.max, h.leven + per);
  return stukkenNodig(h, per) === 0;
}

/**
 * Hoe beschadigd het eruitziet: 0 = heel (genoeg: er gaat niets meer in), 1 = licht beschadigd, 2 = zwaar beschadigd,
 * 3 = bijna kapot.
 */
export function schadeTrap(h: Heelheid, per = minstePer()): 0 | 1 | 2 | 3 {
  if (stukkenNodig(h, per) === 0) return 0;
  const deel = h.leven / Math.max(1, h.max);
  if (deel > 0.66) return 1;
  if (deel > 0.33) return 2;
  return 3;
}

/** Het leven van een bouwwerk (gebouwLeven): een poort per deur, een stenen muur zijn eigen leven. */
export function levenVan(b: { soort: string; stenen?: boolean; poort?: unknown }): number {
  if (b.soort === 'muur' && b.poort) return gebouwLeven.poort;
  if (b.soort === 'muur' && b.stenen) return gebouwLeven.stenenMuur;
  // Sinds 0.49.0 (deel I): een stenen toren.
  if (b.soort === 'muurtoren' && b.stenen) return gebouwLeven.stenenToren;
  const l = (gebouwLeven as Record<string, number>)[b.soort];
  return typeof l === 'number' ? l : gebouwLeven.muur;
}
