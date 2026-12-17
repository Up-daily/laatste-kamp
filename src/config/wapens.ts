// ============================================================================
//  WAPENS, als kaartjes met eigenschappen.
//  Een nieuw wapen is later alleen een extra regel in deze lijst.
//  De naam die de speler ziet, staat in src/teksten/nl.ts (onder "wapens").
// ============================================================================

export interface Wapen {
  /** Schade per kogel. */
  schade: number;
  schotenPerSeconde: number;
  /** Hoe ver het wapen schiet (beeldpunten). */
  bereik: number;
  /**
   * Geluid: op deze afstand komen zombies op de schutter af (beeldpunten).
   * Later maakt een geluiddemper dit kleiner.
   */
  geluid: number;
}

export const wapens = {
  pistool: { schade: 10, schotenPerSeconde: 2, bereik: 220, geluid: 170 },
} as const satisfies Record<string, Wapen>;

export type WapenNaam = keyof typeof wapens;
