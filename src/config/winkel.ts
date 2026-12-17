// ============================================================================
//  DE WINKEL, als kaartjes met eigenschappen.
//  Een nieuw artikel is later alleen een extra regel in deze lijst.
//  De naam die de speler ziet, staat in src/teksten/nl.ts (onder "winkel.artikelen").
// ============================================================================

import { instellingen } from './instellingen';

export interface Artikel {
  /** Prijs van de eerste. */
  prijs: number;
  /** Elke volgende is zoveel munten duurder (0 = altijd dezelfde prijs). */
  prijsStijging: number;
}

export const artikelen = {
  muur: { prijs: instellingen.muur.prijs, prijsStijging: 0 },
  toren: { prijs: instellingen.toren.prijs, prijsStijging: instellingen.toren.prijsStijgingPerToren },
} as const satisfies Record<string, Artikel>;

export type ArtikelNaam = keyof typeof artikelen;

/** Alle artikelen, in de volgorde van de winkel. */
export const artikelNamen = Object.keys(artikelen) as ArtikelNaam[];

/** Wat het volgende exemplaar kost, als je er al `gekocht` hebt gekocht. */
export function prijsVan(naam: ArtikelNaam, gekocht: number): number {
  const a = artikelen[naam];
  return a.prijs + a.prijsStijging * gekocht;
}
