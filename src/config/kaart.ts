// ============================================================================
//  DE KAART (stap K6: gras en bos; groter gemaakt in 0.6.0)
//  Eén vaste kaart, met de hand aan te passen. Elke letter is één vakje van 64 × 64 beeldpunten:
//    .  gras
//    B  bos (één of twee bomen in dit vakje; de precieze plek kiest het zaadje hieronder)
//    L  één losse boom (een paar verdwaalde bomen op de open plek, zodat je vroeg dichtbij hout kunt halen)
//  Later komen er letters bij: ~ rivier, ^ berg, = brug (zie het plan, 3.3).
//  Het kampvuur staat in het midden; houd daar een open plek om te bouwen.
//  Het raster moet even groot zijn als instellingen.kaart (64 × 64 vakjes).
// ============================================================================

/** Vast "zaadje": zo staan de bomen elk spel op precies dezelfde plek. Een ander getal = andere plekjes. */
export const bosZaadje = 7;

export const kaartRaster: readonly string[] = [
  '..BB....B..................BBBBB....BB...........BBB.BBBBBBB.BBB',
  '.BBB......................BBBBBB....B.......B...BBBBBBBBBBBB.BBB',
  'BBB...........B..........BBBBBB.............BBBBBBBBBBBBBBBB....',
  'BBB..........BBB.......BBBBBB..............BBBBBBBBBBBBBBBBBB...',
  '.BB........BBBBBBB.....BBBB.................BBBBBBBBBBBBBBBBBBBB',
  '..............BBBBBBB..BBBB.......................BBBBBBBBBBBBB.',
  '................BBBBBB...BB.......B...B...........BBBBBB..BBBBB.',
  '...............BBBBBBBBB.B.........................BBBB.....BBBB',
  '...............BBBBBBBBBB..........................BBBB......BBB',
  '..............BBBBBBBBBB...........BBBB............BBBB.......BB',
  '..B...........BBBBBBBBB...........BBBBB............BBBBBBBBB..BB',
  '....B.........BBBBBBBBB...........BBBBB............BBBBBBBBB...B',
  '....BB........BBBBBBBBB............BBB............B..BBBBBBB...B',
  '..............BBBBBBBB.............BBB............B..BBBBBBB...B',
  '..............BBBB..B..............BB...B............BBBBBBB....',
  '..........B....BB....................................BBBBBB.....',
  '..........BB.........................................BBBB.......',
  '.........BBBB.......................................BBBBBBB.....',
  '......BB.BBBBB.....................................BBBBBBBBB....',
  '......BBBBBBBB.....................................BBBBBBBBB....',
  '.......BBBBBB.......................................BBBBBBBB....',
  '........BBBBB.......................................BBBBBBB.....',
  '..........B.................................B......BBBBBBB......',
  '...........................................BBBBBBB.BBBBBBB......',
  '...............................L...........BBBBBBBBBB.BBBB......',
  '...........................................BBBBBBBBBBBBBBB......',
  '......................................L....BBBBBBBBB.BBBBB......',
  'B..........................................BBBBBBBBBBBBBBB......',
  'B.........................L................BBBBBBBBBBBBBBB......',
  '...........................................BBBBBBBBBBBBBBB......',
  '............................................BBBBBBBBBBBBBB......',
  '........B.....................................BBBBBBBBBBB.......',
  '........BB.....................................BB....BBBB.......',
  '........BB......................................................',
  '........BB..............L..............L........................',
  '.......BBB......................................................',
  '.......BBB......................................................',
  '........B.......................................................',
  '....................B........L..................................',
  '...................................L.........................BBB',
  '...............BB.....B.......................BB..........BBBBBB',
  '...............BBBBBBBBBB....................BBB.........BBBBBBB',
  '...............BBBBBBBBBB.................BBBBBBBB....BB.BBBBBBB',
  '..........BBBB.BBBB..BBBBB..........BBB..BBBBBBB.BBBBBBBBBBBBBBB',
  'BB........BBBBBBBB...BBBBBB........BBBBBBBBBBB...BBBBBBBBBBBBBBB',
  'BB........BBBBBBBBBBBBBBBB........BBBBBB...BBB..BBBBBBBBBBBBBBBB',
  'BB....B..BBBBBBB..BBBBB...........BBBBB....BBB.BBBBBBBBBBBBB.BBB',
  'BB.......BBBBBBB..BBBBB...........BBBB.....BBBBBBBBBBBBBBBB..BBB',
  'BB........BBBBB...BBBBB.....B.....BBBB....BBBBBBBB.....BB.....BB',
  'BBB.....BBBB......BBBBB....BBB....BBBB....BBBBBBBBB..........BBB',
  'BBB.....BBB..............BBBBBBB..BB..BBBBBBBBBBBBBB........BBBB',
  'BBB......................BBBBBBBBBBBBBBBBBBBBBBB.BBB.......BBBB.',
  'BBBB.....................BBBBBBBBB.BBBBBBBBBBBBB.BBB....BBBBBBB.',
  'BBBBB....................BBBBBBBBB..BBBBBBBBBBBBBBB.....BBBBBBB.',
  'BBBBB.....B...............BBBBBBB....BBBBBBBBBBBBB..B...BBBBBBBB',
  'BBBB....BBB...............BBBBBB......BBBBBBBBBBBBBB...BBBBBBBBB',
  'BBB....BBB................BBBB.........BBBBBBBBBBBBB...BBBB.BBBB',
  'BBB.........B..............BBB..........BBBBBBBBBB......BB...BBB',
  'BB..........B..............BBB............B..BBBBB............B.',
  'BB..........BB.............BBB.............BBBBBB...............',
  'BBB.........BB........B.....BBB.............BBBB..........B.....',
  'BBB.........BBB......BBB..BBBB..................................',
  'BB............BBBBBBBBBB.BBBBB..................................',
  '..............BBBBBBBBBBBBBBB...........................B.......',
];
