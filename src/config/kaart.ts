// ============================================================================
//  DE KAART (stap K6: gras en bos; groter gemaakt in 0.6.0; landschap in 0.26.0, stap K18; vloeiend sinds 0.27.0;
//  sinds 0.46.0 3,5 keer zo groot: 120 × 120 vakjes, met de oude kaart precies in het midden)
//  Eén vaste kaart, met de hand aan te passen.
//  1. Het raster: elke letter is één vakje van 64 × 64 beeldpunten:
//       .  gras
//       B  bos (één of twee bomen in dit vakje; de precieze plek kiest het zaadje hieronder)
//       L  één losse boom (een paar verdwaalde bomen op de open plek, zodat je vroeg dichtbij hout kunt halen)
//       R  rots: staat bij de bergen; met gereedschap hak je er steen uit.
//     Het oude raster (64 × 64) staat hieronder; het land eromheen maakt het spel zelf met een vast toeval
//     (maakRaster): elk spel precies hetzelfde.
//  2. Het landschap (sinds 0.27.0 vloeiende vormen in plaats van vakjes, zie landschapVormen onderaan):
//       rivier    een lijn van rand tot rand met een breedte: niemand loopt erdoor, kogels gaan erover (een brug
//                 bouw je zelf). Een eilandje erin is droog, maar niet te bereiken.
//       beken en meren (sinds 0.46.0): ook water.
//       plateaus  rotsplateaus (bergen): niemand loopt erdoor, kogels en zicht gaan er niet door.
//       heuvels   zachte richels: iedereen loopt eroverheen; van bovenaf schiet je verder (niet uitleggen).
//       paden en zand: alleen uiterlijk.
//     Alle maten in vakjes. De grillige randen maakt het spel zelf (met een vast toeval): niets volgt het raster.
//  Het kampvuur staat in het midden; houd daar een open plek om te bouwen.
//  De kaart moet even groot zijn als instellingen.kaart (120 × 120 vakjes).
// ============================================================================

import { roosterToeval, ruis } from '../systemen/ruis';

/** Vast "zaadje": zo staan de bomen elk spel op precies dezelfde plek. Een ander getal = andere plekjes. */
export const bosZaadje = 7;

/** Sinds 0.46.0: zoveel vakjes ligt de oude kaart (64 × 64) van de rand van de grote kaart (120 × 120). */
export const KAART_RAND = 28;

/** Het oude raster (64 × 64, tot en met 0.45.0 de hele kaart): nu het midden van de grote kaart. */
const oudRaster: readonly string[] = [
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

// ---------------------------------------------------------------------------- het raster van de grote kaart

/**
 * Het raster van de hele kaart (sinds 0.46.0, 120 × 120 vakjes): in het midden precies het oude raster, daaromheen
 * nieuw land met een vast toeval. Grote bossen en open vlaktes uit gladde ruis; aan de rand van het oude raster loopt
 * het bos een stukje door (geen rechte rand waar het oude raster ophoudt). Rotsen bij de nieuwe plateaus.
 */
function maakRaster(oud: readonly string[]): string[] {
  const breed = 120;
  const R = KAART_RAND;
  const oudMaat = oud.length;
  const rotsen = new Set(NIEUWE_ROTSEN.map(([x, y]) => `${Math.floor(x + R)},${Math.floor(y + R)}`));
  const regels: string[] = [];
  for (let y = 0; y < breed; y++) {
    let regel = '';
    for (let x = 0; x < breed; x++) {
      const ox = x - R;
      const oy = y - R;
      if (ox >= 0 && oy >= 0 && ox < oudMaat && oy < oudMaat) {
        regel += oud[oy][ox] ?? '.';
        continue;
      }
      if (rotsen.has(`${x},${y}`)) {
        regel += 'R';
        continue;
      }
      // Grote bossen en open vlaktes: een grove laag (waar het bos is) en een fijnere (de rand rafelig).
      let bos = 0.9 * ruis(x / 26, y / 26, 1301) + 0.4 * ruis(x / 8, y / 8, 1302) + 0.18 * ruis(x / 3, y / 3, 1303);
      // Vlak naast het oude raster: loopt daar het bos, dan loopt het hier een stukje door.
      const nx = Math.min(oudMaat - 1, Math.max(0, ox));
      const ny = Math.min(oudMaat - 1, Math.max(0, oy));
      const afstand = Math.max(Math.abs(ox - nx), Math.abs(oy - ny));
      if (afstand <= 4 && oud[ny][nx] === 'B') bos += 0.9 * (1 - (afstand - 1) / 4);
      const lot = roosterToeval(x, y, 1304);
      if (bos > 0.12) regel += 'B';
      else if (bos < -0.1 && lot < 0.006) regel += 'L';
      else regel += '.';
    }
    regels.push(regel);
  }
  return regels;
}

/** Rotsen bij de nieuwe plateaus (in de maten van het oude raster, zie landschapVormen); ze schuiven vanzelf net buiten de berg. */
const NIEUWE_ROTSEN: readonly KaartPunt[] = [
  [-8.6, 4.0],
  [6.0, -7.8],
  [-9.4, 18.0],
  [72.2, 0.0],
  [73.8, 27.0],
  [36.0, 73.4],
  [-13.6, 33.0],
  [-12.6, 50.0],
  [27.0, -13.0],
  [7.8, 86.0],
  [65.0, 51.6],
  [62.0, 87.4],
  [-6.2, -16.0],
  [76.0, 12.0],
];

export const kaartRaster: readonly string[] = maakRaster(oudRaster);

// ---------------------------------------------------------------------------- het landschap (sinds 0.27.0)

/** Een punt op een lijn, in vakjes: x, y en de breedte van de lijn op die plek. */
export type LijnPunt = readonly [x: number, y: number, breedte: number];
/** Een punt in vakjes. */
export type KaartPunt = readonly [x: number, y: number];
/** Lagen ruis voor een grillige rand: per laag de golflengte en hoe ver de rand opzij gaat (in beeldpunten). */
export type RuisLagen = readonly (readonly [golflengte: number, uitslag: number])[];
/** Een ovaal (een meer, een eilandje): midden (x, y), halve lengte, halve breedte (vakjes) en draaihoek (graden). */
export type Ovaal = readonly [x: number, y: number, halfLang: number, halfBreed: number, hoek: number];

export interface Plateau {
  /** De rand (een veelhoek in vakjes, mag buiten de kaart doorlopen). */
  rand: readonly KaartPunt[];
  /** Hoe grillig de rand is (1 = gewoon; lager bij een smalle doorgang, zodat die altijd open blijft). */
  grillig: number;
}

export interface LandschapVormen {
  /** De rivier: een vloeiende lijn van rand tot rand. */
  rivier: readonly LijnPunt[];
  /** Beken (sinds 0.46.0): smallere stromen, ook water (niemand loopt erdoor). */
  beken: readonly (readonly LijnPunt[])[];
  /** Meren en vijvers (sinds 0.46.0): water in de vorm van een ovaal (met een grillige oever). */
  meren: readonly Ovaal[];
  /** Eilandjes in het water (rivier of meer). */
  eilandjes: readonly Ovaal[];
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
 * Het landschap, in de maten van het OUDE raster (de oude kaart van 64 × 64): (0, 0) is de linkerbovenhoek van de oude
 * kaart, die sinds 0.46.0 in het midden ligt. De hele kaart loopt dus van -28 tot 92; onderaan wordt alles KAART_RAND
 * vakjes opgeschoven. Zo bleef het oude landschap precies hetzelfde. Vaste plekken waar de tests op rekenen (in deze
 * oude maten): de rivier loopt door vakje (38, 32) en zijn linkeroever ligt rond kolom 38 (van rij 29 tot 37); de
 * bergwand ligt over vakje (23, 32); een heuvel over vakje (28, 38); de overkant (vakje 50, 32) is zonder brug niet te
 * bereiken. Tussen de twee delen van de bergwand loopt een smalle doorgang (rond rij 38).
 */
const vormenOud: LandschapVormen = {
  rivier: [
    // Sinds 0.46.0 verder naar het noorden...
    [51.6, -31, 2.2],
    [52.4, -26.0, 2.3],
    [51.0, -20.5, 2.4],
    [49.5, -15.0, 2.3],
    [50.2, -9.0, 2.4],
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
    // ...en naar het zuiden.
    [46.2, 72.5, 2.4],
    [47.8, 78.0, 2.5],
    [49.6, 83.5, 2.4],
    [48.9, 89.0, 2.3],
    [49.4, 95, 2.3],
  ],
  // Een beek van het meer naar de westrand.
  beken: [[[-15.6, 73.6, 0.9], [-19.4, 75.2, 1.0], [-23.2, 74.4, 1.0], [-26.6, 75.8, 0.95], [-31, 76.6, 0.95]]],
  // Een meer in het zuidwesten (achter de bergwand) en een vijver in het noorden.
  meren: [
    [-9.6, 72.0, 6.4, 3.9, -14],
    [5.2, -16.4, 3.0, 2.0, 28],
  ],
  eilandjes: [
    [45.0, 48.5, 1.9, 0.85, 70],
    [-10.4, 72.4, 1.2, 0.7, 16],
  ],
  plateaus: [
    // Linksboven (vroeger in de hoek van de kaart, sinds 0.46.0 een groot rond plateau).
    {
      rand: [
        [12.6, -5.5], [11.9, 0.6], [10.6, 1.8], [8.9, 2.5], [7.7, 3.7], [5.8, 4.3], [4.8, 5.7], [3.7, 7.2], [2.7, 8.8], [1.3, 9.7],
        [-1.2, 10.1], [-4.0, 9.7], [-6.3, 8.3], [-7.6, 6.0], [-7.8, 3.2], [-6.9, 0.2], [-5.0, -2.6], [-2.4, -4.8], [0.9, -6.3],
        [4.6, -7.0], [8.3, -7.1], [11.0, -6.6],
      ],
      grillig: 1,
    },
    // Links (vroeger aan de rand).
    {
      rand: [
        [1.2, 13.6], [2.3, 14.9], [3.2, 16.4], [3.0, 18.6], [2.2, 20.3], [1.0, 21.8], [-1.4, 22.9], [-4.2, 23.0], [-6.8, 21.7],
        [-8.4, 19.3], [-8.6, 16.6], [-7.3, 14.6], [-4.8, 13.7], [-1.8, 13.5],
      ],
      grillig: 1,
    },
    // Rechtsboven (vroeger in de hoek, aan de overkant van de rivier).
    {
      rand: [
        [62.7, 4.4], [60.4, 3.9], [58.3, 3.1], [56.4, 2.2], [54.3, 1.7], [53.3, 0.5], [53.7, -2.4], [55.0, -5.2], [57.4, -7.4],
        [60.6, -8.6], [64.2, -8.8], [67.6, -7.6], [70.2, -5.2], [71.4, -2.0], [71.1, 1.4], [69.4, 3.9], [66.4, 5.0],
      ],
      grillig: 1,
    },
    // Rechts (vroeger aan de rand, aan de overkant van de rivier).
    {
      rand: [
        [62.9, 19.5], [61.1, 20.7], [60.6, 22.7], [59.9, 24.6], [60.3, 27.0], [60.0, 29.0], [60.7, 30.7], [62.3, 32.4],
        [65.0, 33.3], [68.2, 33.2], [71.0, 31.6], [72.6, 28.8], [73.0, 25.6], [72.0, 22.4], [69.8, 20.0], [66.6, 18.9],
      ],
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
    // Onder het kamp (vroeger onderaan in het midden).
    {
      rand: [
        [28.3, 62.5], [29.8, 61.2], [30.7, 59.9], [32.2, 58.9], [33.4, 57.8], [35.6, 57.6], [37.8, 58.1], [39.6, 59.0],
        [41.2, 60.3], [42.4, 61.7], [43.2, 63.3], [43.6, 65.8], [43.0, 68.6], [41.2, 70.9], [38.4, 72.3], [35.0, 72.6],
        [31.8, 71.6], [29.4, 69.6], [28.1, 66.6],
      ],
      grillig: 1,
    },
    // Sinds 0.46.0: een lange bergrug ver in het westen, met een smalle doorgang (noordelijk en zuidelijk deel).
    {
      rand: [
        [-18.5, 27.5], [-15.8, 28.6], [-14.6, 31.4], [-14.9, 35.0], [-15.6, 38.4], [-15.4, 40.6], [-17.4, 41.2], [-19.6, 40.5],
        [-21.2, 37.8], [-21.8, 34.2], [-21.4, 30.6], [-20.2, 28.4],
      ],
      grillig: 0.6,
    },
    {
      rand: [
        [-16.2, 44.8], [-14.0, 45.8], [-13.4, 49.0], [-14.2, 52.6], [-15.6, 55.8], [-18.0, 57.6], [-20.6, 57.2], [-22.0, 54.6],
        [-22.2, 51.0], [-21.0, 47.6], [-18.8, 45.4],
      ],
      grillig: 0.6,
    },
    // In het noorden.
    {
      rand: [
        [20.0, -23.6], [24.6, -24.8], [29.8, -24.6], [34.0, -23.0], [36.2, -20.2], [35.6, -17.0], [32.8, -14.8], [28.6, -13.8],
        [24.0, -14.2], [20.4, -15.8], [18.4, -18.6], [18.6, -21.6],
      ],
      grillig: 1,
    },
    // In het zuidwesten (onder het meer).
    {
      rand: [[-6.0, 82.0], [-1.5, 80.6], [3.2, 81.2], [6.4, 83.6], [7.0, 87.0], [4.6, 89.6], [0.4, 90.4], [-4.2, 89.6], [-7.4, 87.2], [-8.0, 84.2]],
      grillig: 1,
    },
    // Aan de overkant van de rivier: in het oosten en in het zuidoosten.
    {
      rand: [[67.0, 47.0], [71.5, 45.6], [76.2, 46.4], [79.4, 49.2], [80.0, 53.2], [78.0, 56.8], [74.2, 58.6], [69.8, 58.2], [66.6, 55.6], [65.6, 51.4]],
      grillig: 1,
    },
    {
      rand: [[56.0, 76.0], [60.8, 74.8], [65.6, 75.6], [68.8, 78.4], [69.2, 82.2], [66.8, 85.4], [62.4, 86.6], [57.8, 85.6], [54.8, 82.8], [54.4, 79.0]],
      grillig: 1,
    },
    // Ver in het noordwesten, en ver in het noordoosten.
    {
      rand: [[-20.0, -20.0], [-15.4, -21.8], [-10.6, -21.4], [-7.4, -18.6], [-7.0, -14.8], [-9.4, -11.6], [-13.8, -10.4], [-18.2, -11.4], [-21.2, -14.0], [-21.8, -17.4]],
      grillig: 1,
    },
    {
      rand: [[78.0, 8.0], [82.6, 6.8], [87.0, 8.0], [89.6, 11.2], [89.4, 15.2], [86.6, 18.0], [82.2, 18.6], [78.6, 16.6], [76.8, 13.0]],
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
    // Sinds 0.46.0, in het nieuwe land.
    [[-20.0, 10.0, 1.8], [-18.4, 9.2, 2.1], [-16.8, 9.6, 1.8]],
    [[8.0, -21.0, 1.8], [9.6, -21.8, 2.1], [11.2, -21.4, 1.8]],
    [[39.6, -12.0, 1.8], [41.2, -12.8, 2.2], [42.8, -12.4, 1.8]],
    [[-4.0, 60.0, 1.9], [-2.4, 59.2, 2.3], [-0.8, 59.6, 1.9]],
    [[20.0, 80.0, 1.8], [21.6, 79.2, 2.1], [23.2, 79.6, 1.8]],
    [[78.0, 36.0, 1.8], [79.6, 35.2, 2.1], [81.2, 35.6, 1.8]],
    [[74.0, 70.0, 1.8], [75.6, 69.2, 2.1], [77.2, 69.6, 1.8]],
  ],
  // Sinds 0.38.0 twee paadjes naar het kamp (waren er vier: ook een kort pad naar het oosten en een naar het zuiden).
  paden: [
    [[30.6, 30.7, 0.42], [28.6, 28.9, 0.4], [27.0, 26.6, 0.38], [25.9, 23.6, 0.36], [25.2, 20.6, 0.34]],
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
    // Sinds 0.46.0: langs het meer en de vijver.
    [-3.4, 70.6, 0.9],
    [-12.8, 77.4, 0.8],
    [8.2, -14.6, 0.6],
  ],
  ruis: {
    berg: [[200, 40], [80, 14], [30, 5]],
    rivier: [[260, 12], [100, 5], [34, 2]],
    heuvel: [[160, 16], [60, 6]],
  },
};

/** Alle vormen `d` vakjes opgeschoven (naar rechts en naar onder). */
function schuif(v: LandschapVormen, d: number): LandschapVormen {
  const punt = ([x, y]: KaartPunt): KaartPunt => [x + d, y + d];
  const lijn = (l: readonly LijnPunt[]): LijnPunt[] => l.map(([x, y, b]) => [x + d, y + d, b]);
  const ovaal = ([x, y, a, b, h]: Ovaal): Ovaal => [x + d, y + d, a, b, h];
  return {
    rivier: lijn(v.rivier),
    beken: v.beken.map(lijn),
    meren: v.meren.map(ovaal),
    eilandjes: v.eilandjes.map(ovaal),
    plateaus: v.plateaus.map((p) => ({ rand: p.rand.map(punt), grillig: p.grillig })),
    heuvels: v.heuvels.map(lijn),
    paden: v.paden.map(lijn),
    zand: v.zand.map(([x, y, r]) => [x + d, y + d, r] as const),
    ruis: v.ruis,
  };
}

/** Het landschap op de kaart (in vakjes van de hele kaart). */
export const landschapVormen: LandschapVormen = schuif(vormenOud, KAART_RAND);
