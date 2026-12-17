// ============================================================================
//  WAPENS, als kaartjes met eigenschappen.
//  Een nieuw wapen is later alleen een extra regel in deze lijst.
//  De naam die de speler ziet, staat in src/teksten/nl.ts (onder "wapens").
// ============================================================================

export interface Wapen {
  /** 'schiet' = kogels (kost een kogel per schot), 'slag' = van dichtbij slaan. */
  soort: 'schiet' | 'slag';
  /** Schade per kogel of per slag. */
  schade: number;
  /** Schoten of slagen per seconde. */
  aanvallenPerSeconde: number;
  /** Hoe ver het wapen reikt (beeldpunten, van het midden van de held tot het midden van de zombie). */
  bereik: number;
  /**
   * Geluid: op deze afstand komen zombies op de schutter af (beeldpunten).
   * Later maakt een geluiddemper dit kleiner.
   */
  geluid: number;
}

export const wapens = {
  pistool: { soort: 'schiet', schade: 10, aanvallenPerSeconde: 2, bereik: 220, geluid: 170 },
  // Reserve als de kogels op zijn. Een loper in nacht 1 (20 leven) gaat in één slag dood,
  // en de held slaat sneller dan een zombie (1 klap per seconde).
  mes: { soort: 'slag', schade: 20, aanvallenPerSeconde: 2.5, bereik: 40, geluid: 60 },
} as const satisfies Record<string, Wapen>;

export type WapenNaam = keyof typeof wapens;
