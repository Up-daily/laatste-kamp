// ============================================================================
//  DE KAART (stap K6: gras en bos)
//  Eén vaste kaart, met de hand aan te passen. Elke letter is één vakje van 64 × 64 beeldpunten:
//    .  gras
//    B  bos (één of twee bomen in dit vakje; de precieze plek kiest het zaadje hieronder)
//  Later komen er letters bij: ~ rivier, ^ berg, = brug (zie het plan, 3.3).
//  Het kampvuur staat in het midden; houd daar een open plek om te bouwen.
//  Het raster moet even groot zijn als instellingen.kaart (40 × 40 vakjes).
// ============================================================================

/** Vast "zaadje": zo staan de bomen elk spel op precies dezelfde plek. Een ander getal = andere plekjes. */
export const bosZaadje = 7;

export const kaartRaster: readonly string[] = [
  '........................................',
  '....B...........................BBB.....',
  '..BBBBB..........BB.............BBBB....',
  '..BBBBB.........BBBBB............BB.....',
  '..BBBBB.........BBBBB...................',
  '..BBBBB.........BBBBB.......BBB.........',
  '...BB.............BB......BBBBBBB.......',
  '........BBBBB.............BBBBBBB.......',
  '........BBBBB.............BBBBBBBB......',
  '.......BBBBBB.............BBBBBBB.......',
  '.......BBBBBB...........BBBBBBBB........',
  '........BBBBB...........BBB.BBBB........',
  '..........B.............BBB........BB...',
  '...................................BBBB.',
  '.B...........BBB..................BBBB..',
  '.BBB.........BB............BB.....BBBB..',
  '.BBB.........BB..........BBBB......BBB..',
  '.BBB......................BBBB..........',
  '.B........................BBB...........',
  '...........................B............',
  '........................................',
  '.......B................................',
  '......BBBBB.............................',
  '.....BBBBBB.............................',
  '.....BBBBBBB.................B.BB.......',
  '.....BBBBBB............B....BBBBBBB.....',
  '.......BBB............BBB....BBBBB......',
  '.......................BB...BBBBBBB.....',
  '............................BBBBBB......',
  '............BB...............BBBBB......',
  '............BBBB.....B........B.B.......',
  '.............BB...BBBBB.................',
  '.....BB..........BBBBBB.................',
  '...BBBBB.........BBBBBB..........BBBBB..',
  '...BBBBB..........BBBBBB........BBBBBBB.',
  '...BBBB...........BBBBB..........BBBBBB.',
  '....BBBB............B............BBBBB..',
  '.................................BBBBB..',
  '..................................B.....',
  '........................................',
];
