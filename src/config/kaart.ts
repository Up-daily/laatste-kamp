// ============================================================================
//  DE KAART (stap K6: gras en bos; groter gemaakt in 0.6.0; landschap in 0.26.0, stap K18; vloeiend sinds 0.27.0)
//  Eén vaste kaart, met de hand aan te passen.
//  1. Het raster: elke letter is één vakje van 64 × 64 beeldpunten:
//       .  gras
//       B  bos (één of twee bomen in dit vakje; de precieze plek kiest het zaadje hieronder)
//       L  één losse boom (een paar verdwaalde bomen op de open plek, zodat je vroeg dichtbij hout kunt halen)
//       R  rots: staat bij de bergen; met gereedschap hak je er steen uit.
//  2. Het landschap (sinds 0.27.0 vloeiende vormen in plaats van vakjes, zie landschapVormen onderaan):
//       rivier    een lijn van rand tot rand met een breedte: niemand loopt erdoor, kogels gaan erover (een brug
//                 bouw je zelf). Een eilandje erin is droog, maar niet te bereiken.
//       plateaus  rotsplateaus (bergen): niemand loopt erdoor, kogels en zicht gaan er niet door.
//       heuvels   zachte richels: iedereen loopt eroverheen; van bovenaf schiet je verder (niet uitleggen).
//       paden en zand: alleen uiterlijk.
//     Alle maten in vakjes. De grillige randen maakt het spel zelf (met een vast toeval): niets volgt het raster.
//  Het kampvuur staat in het midden; houd daar een open plek om te bouwen.
//  Het raster moet even groot zijn als instellingen.kaart (64 × 64 vakjes).
// ============================================================================

/** Vast "zaadje": zo staan de bomen elk spel op precies dezelfde plek. Een ander getal = andere plekjes. */
export const bosZaadje = 7;

export const kaartRaster: readonly string[] = [
  '...........................BBBBB....BB...........BBB.B..........',
  '..........................BBBBBB....B.......B....BBBBB..........',
  '..............B..........BBBBBB.............BBB..BBBBBBBBB......',
  '.............BBB.......BBBBBB..............BBBB..BBBBBBBBB......',
  '........R..BBBBBBB.....BBBB.................BB...BBBBBBBBBBBBBBB',
  '..............BBBBBBB..BBBB.......................BBBBBBBBBBBBB.',
  '................BBBBBB...BB.......B...B...........BBBBBB..BBBBB.',
  '...............BBBBBBBBB.B.........................BBBB.....BBBB',
  '...............BBBBBBBBBB..........................BBBB......BBB',
  '..............BBBBBBBBBB...........BBBB............BBBB.......BB',
  '..B...........BBBBBBBBB...........BBBBB............BBBBBBBBB..BB',
  '....B.........BBBBBBBBB...........BBBBB............BBBBBBBBB...B',
  '....BB........BBBBBBBBB............BBB............B...BBBBBB...B',
  '..............BBBBBBBB.............BBB............B...BBBBBB...B',
  '..............BBBB..B..............BB...B.............BBBBBB....',
  '..........B....BB....................................BBBBBB.....',
  '..........BB.........................................BBBB.......',
  '...R.....BBBB.......................................BBBBBBB.....',
  '......BB.BBBBB.....................................BBBBBBBBB....',
  '......BBBBBBBB.....................................BBBBBBBBB....',
  '.......BBBBBB.......................................BBBBBBBB....',
  '........BBBBB.......................................BBBBBBB.....',
  '..........B........................................BBBBBBB......',
  '............................................BBBBBB.BBBBBBB......',
  '...............................L............BBBBBBBBB.BBBB......',
  '............................................BBBBBBBBBBBBBB......',
  '......................................L....BBBBBBBBB.BBBBB.R....',
  'B..........................................BBBBBBBBBBBBBBB......',
  'B.........................L................BBBBBBBBBBBBBBB......',
  '.........................R.................BBBBBBBBBBBBBBB......',
  '............................................BBBBBBBBBBBBBB......',
  '........B...........R.........................BBBBBBBBBBB.......',
  '........BB.....................................BB....BBBB.......',
  '........BB...............R......................................',
  '........BB......................................................',
  '.......BBB......................................................',
  '.......BBB...............R......................................',
  '........B.......................................................',
  '................................................................',
  '...................................L.........................BBB',
  '...............BB.....B.......................BB..........BBBBBB',
  '...............BB....BBBB....................BBB.........BBBBBBB',
  '...............B....BBBBB...................BBBBBB....BB.BBBBBBB',
  '..........BBBB.......BBBBB..........BBB..B..BBBB.BBBBBBBBBBBBBBB',
  'BB........BBBB.......BBBBBB........BBBBBBB...B...BBBBBBBBBBBBBBB',
  'BB........BBB....BBBBBBBBB........BBBBBB.....B..BBBBBBBBBBBBBBBB',
  'BB....B..BBB......BBBBB...........BBBBB......B.BBBBBBBBBBBBB.BBB',
  'BB.......BBB...B..BBBBB...........BBBB........BBBBBBBBBBBBB..BBB',
  'BB........BBBBB...BBBBB.....B.....BBBB....BB..BBBB.....BB.....BB',
  'BBB.....BBBB......BBBBB....BBB....BBBB....BB..BBBBB..........BBB',
  'BBB.....BBB..............BBBBBBB..BB..BBBBBB...BBBBB........BBBB',
  'BBB......................BBBBBBBBBBBBBBBBBBBB..B.BBB.......BBBB.',
  'BBBB.....................BBBBBBBBB.BBBBBBBBBB..B.BBB....BBBBBBB.',
  'BBBBB....................BBBBBBBBB..BBBBBBBBB..BBBB.....BBBBBBB.',
  'BBBBB.....B...............BBBBBBB....BBBBBBBB...BB..B...BBBBBBBB',
  'BBBB....BBB...............BBBBBB......BBBBBBBB..BBBB...BBBBBBBBB',
  'BBB....BBB................BBBB.........BBBBBBB..BBBB...BBBB.BBBB',
  'BBB.........B..............BBB........R.BBBBBB..BB......BB...BBB',
  'BB..........B..............BBB............B..B...B............B.',
  'BB..........BB.............BBB.............BBBB.................',
  'BBB.........BB........B.....BBR.............BBB...........B.....',
  'BBB.........BBB......BBB..BBB...................................',
  'BB............BBBBBBBBBB.BBBB...................................',
  '..............BBBBBBBBBBBBBBB...........................B.......',
];

// ---------------------------------------------------------------------------- het landschap (sinds 0.27.0)

/** Een punt op een lijn, in vakjes: x, y en de breedte van de lijn op die plek. */
export type LijnPunt = readonly [x: number, y: number, breedte: number];
/** Een punt in vakjes. */
export type KaartPunt = readonly [x: number, y: number];
/** Lagen ruis voor een grillige rand: per laag de golflengte en hoe ver de rand opzij gaat (in beeldpunten). */
export type RuisLagen = readonly (readonly [golflengte: number, uitslag: number])[];

export interface Plateau {
  /** De rand (een veelhoek in vakjes, mag buiten de kaart doorlopen). */
  rand: readonly KaartPunt[];
  /** Hoe grillig de rand is (1 = gewoon; lager bij een smalle doorgang, zodat die altijd open blijft). */
  grillig: number;
}

export interface LandschapVormen {
  /** De rivier: een vloeiende lijn van rand tot rand. */
  rivier: readonly LijnPunt[];
  /** Eilandjes in de rivier: midden (x, y), halve lengte, halve breedte (vakjes) en draaihoek (graden). */
  eilandjes: readonly (readonly [x: number, y: number, halfLang: number, halfBreed: number, hoek: number])[];
  /** Rotsplateaus (bergen). Ze mogen elkaar niet raken. */
  plateaus: readonly Plateau[];
  /** Heuvels: zachte richels langs een korte lijn. */
  heuvels: readonly (readonly LijnPunt[])[];
  /** Paadjes van platgetrapt gras (alleen uiterlijk). */
  paden: readonly (readonly LijnPunt[])[];
  /** Zandplekken (alleen uiterlijk): midden (x, y) en straal, in vakjes. */
  zand: readonly (readonly [x: number, y: number, straal: number])[];
  /** Hoe grillig de randen zijn. */
  ruis: { berg: RuisLagen; rivier: RuisLagen; heuvel: RuisLagen };
}

/**
 * Het landschap. Vaste plekken waar de tests op rekenen: de rivier loopt door vakje (38, 32) en zijn linkeroever ligt
 * rond kolom 38 (van rij 29 tot 37); de bergwand ligt over vakje (23, 32); een heuvel over vakje (28, 38); de overkant
 * (vakje 50, 32) is zonder brug niet te bereiken. Tussen de twee delen van de bergwand loopt een smalle doorgang
 * (rond rij 38).
 */
export const landschapVormen: LandschapVormen = {
  rivier: [
    [49.2, -3, 2.2],
    [48.4, 2.5, 2.4],
    [46.6, 7.5, 2.2],
    [46.3, 12.0, 2.6],
    [45.0, 16.5, 2.4],
    [43.8, 20.5, 2.3],
    [42.7, 24.0, 2.5],
    [40.7, 27.0, 2.4],
    [39.3, 29.6, 2.4],
    [39.15, 32.5, 2.3],
    [39.2, 35.4, 2.4],
    [39.7, 38.0, 2.5],
    [41.2, 40.8, 2.7],
    [42.8, 43.6, 3.4],
    [44.4, 46.8, 5.0],
    [45.6, 50.2, 4.7],
    [46.1, 53.8, 2.7],
    [46.9, 57.8, 2.4],
    [47.1, 61.8, 2.3],
    [46.7, 67.0, 2.3],
  ],
  eilandjes: [[45.0, 48.5, 1.9, 0.85, 70]],
  plateaus: [
    // Linksboven in de hoek.
    {
      rand: [[-3, -3], [12.2, -3], [11.9, 0.6], [10.6, 1.8], [8.9, 2.5], [7.7, 3.7], [5.8, 4.3], [4.8, 5.7], [3.7, 7.2], [2.7, 8.8], [1.3, 9.7], [-3, 10.0]],
      grillig: 1,
    },
    // Links aan de rand.
    { rand: [[-3, 13.4], [1.2, 13.6], [2.3, 14.9], [3.2, 16.4], [3.0, 18.6], [2.2, 20.3], [1.0, 21.8], [-3, 22.2]], grillig: 1 },
    // Rechtsboven in de hoek.
    {
      rand: [[53.4, -3], [67, -3], [67, 4.6], [62.7, 4.4], [60.4, 3.9], [58.3, 3.1], [56.4, 2.2], [54.3, 1.7], [53.3, 0.5]],
      grillig: 1,
    },
    // Rechts aan de rand (aan de overkant van de rivier).
    {
      rand: [[67, 19.2], [62.9, 19.5], [61.1, 20.7], [60.6, 22.7], [59.9, 24.6], [60.3, 27.0], [60.0, 29.0], [60.7, 30.7], [62.3, 32.4], [67, 32.7]],
      grillig: 1,
    },
    // De bergwand links van het kamp, noordelijk deel.
    {
      rand: [
        [23.2, 25.4], [24.6, 25.9], [25.3, 27.4], [25.1, 29.6], [25.5, 31.4], [25.3, 33.8], [24.9, 35.6], [24.1, 36.5],
        [22.6, 36.8], [21.2, 36.2], [20.6, 34.6], [20.9, 32.2], [20.7, 30.0], [21.4, 28.2], [22.2, 26.4],
      ],
      grillig: 0.6,
    },
    // De bergwand, zuidelijk deel (schuin naar linksonder). Ertussen de smalle doorgang.
    {
      rand: [
        [21.0, 39.0], [22.6, 39.1], [23.95, 40.05], [23.65, 41.05], [22.35, 42.05], [21.15, 43.15], [19.75, 44.45],
        [18.55, 45.75], [17.15, 47.15], [15.95, 48.25], [14.35, 48.85], [12.4, 48.3], [11.6, 47.4], [12.2, 46.1], [13.6, 44.9], [15.0, 43.7],
        [16.4, 42.3], [17.8, 40.9], [19.3, 39.6],
      ],
      grillig: 0.6,
    },
    // Onderaan in het midden.
    {
      rand: [
        [28.0, 67], [28.3, 62.5], [29.8, 61.2], [30.7, 59.9], [32.2, 58.9], [33.4, 57.8], [35.6, 57.6], [37.8, 58.1],
        [39.6, 59.0], [41.2, 60.3], [42.4, 61.7], [43.2, 63.3], [43.5, 67],
      ],
      grillig: 1,
    },
  ],
  heuvels: [
    [[25.4, 9.3, 1.8], [27.0, 8.5, 2.1], [28.8, 8.9, 1.8]],
    [[50.8, 13.9, 1.8], [52.2, 12.7, 2.1], [53.6, 13.0, 1.8]],
    [[33.6, 23.7, 1.8], [35.1, 22.9, 2.1], [36.7, 23.4, 1.8]],
    [[9.6, 30.9, 1.8], [11.1, 30.0, 2.1], [12.6, 29.6, 1.8]],
    [[26.8, 39.0, 1.9], [28.4, 38.3, 2.3], [30.0, 38.7, 1.9]],
    [[16.6, 53.7, 1.8], [18.2, 52.8, 2.1], [19.8, 53.3, 1.8]],
  ],
  paden: [
    [[30.6, 30.7, 0.42], [28.6, 28.9, 0.4], [27.0, 26.6, 0.38], [25.9, 23.6, 0.36], [25.2, 20.6, 0.34]],
    [[33.6, 32.4, 0.42], [35.4, 32.7, 0.42], [37.2, 32.9, 0.4]],
    [[32.6, 34.0, 0.42], [33.0, 37.0, 0.4], [34.2, 40.2, 0.38], [35.3, 43.4, 0.36]],
    [[30.4, 33.4, 0.42], [28.2, 35.2, 0.4], [25.9, 37.0, 0.38], [23.4, 37.9, 0.36], [20.4, 37.9, 0.36], [18.4, 37.4, 0.34]],
  ],
  zand: [
    [37.3, 30.6, 0.9],
    [41.6, 41.6, 1.0],
    [47.8, 9.8, 0.8],
    [44.6, 18.4, 0.8],
    [42.2, 45.8, 0.9],
    [26.2, 31.0, 0.7],
    [29.6, 41.8, 0.6],
    [18.4, 36.0, 0.7],
  ],
  ruis: {
    berg: [[200, 40], [80, 14], [30, 5]],
    rivier: [[260, 12], [100, 5], [34, 2]],
    heuvel: [[160, 16], [60, 6]],
  },
};
