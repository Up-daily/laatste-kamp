// ============================================================================
//  WAPENS, als kaartjes met eigenschappen.
//  Een nieuw wapen is later alleen een extra regel in deze lijst.
//  De naam die de speler ziet, staat in src/teksten/nl.ts (onder "wapens").
// ============================================================================

/** De vijf zeldzaamheden, van gewoon tot legendarisch (besluit 15). De kleuren staan in het palet. */
export const zeldzaamheden = ['gewoon', 'ongewoon', 'zeldzaam', 'episch', 'legendarisch'] as const;
export type Zeldzaamheid = (typeof zeldzaamheden)[number];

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
  /** Hoe zeldzaam dit voorwerp is (de kleur van de gloed als je het vindt). */
  zeldzaamheid: Zeldzaamheid;
}

export const wapens = {
  pistool: { soort: 'schiet', schade: 10, aanvallenPerSeconde: 2, bereik: 220, geluid: 170, zeldzaamheid: 'gewoon' },
  // Reserve als de kogels op zijn. Een loper in nacht 1 (20 leven) gaat in één slag dood,
  // en de held slaat sneller dan een zombie (1 klap per seconde).
  mes: { soort: 'slag', schade: 20, aanvallenPerSeconde: 2.5, bereik: 40, geluid: 60, zeldzaamheid: 'gewoon' },
  // De hakbijl (gereedschap, stap K5): harder dan het mes, trager, iets verder door de steel. Hakken komt in K7.
  bijl: { soort: 'slag', schade: 30, aanvallenPerSeconde: 1.5, bereik: 46, geluid: 70, zeldzaamheid: 'gewoon' },
  // Sinds 0.41.0 (deel B): de sniper. Veel schade, groot bereik, lang herladen (een schot per twee seconden). Hij
  // neemt de plek van het pistool in (één vuurwapen); bewakers op de muur of een toren kunnen hem ook gebruiken.
  sniper: { soort: 'schiet', schade: 45, aanvallenPerSeconde: 0.5, bereik: 380, geluid: 260, zeldzaamheid: 'gewoon' },
} as const satisfies Record<string, Wapen>;

export type WapenNaam = keyof typeof wapens;
