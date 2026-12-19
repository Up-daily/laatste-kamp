// ============================================================================
//  DE KAART (stap K6: gras en bos; groter gemaakt in 0.6.0; landschap in 0.26.0, stap K18)
//  Eén vaste kaart, met de hand aan te passen. Elke letter is één vakje van 64 × 64 beeldpunten:
//    .  gras
//    B  bos (één of twee bomen in dit vakje; de precieze plek kiest het zaadje hieronder)
//    L  één losse boom (een paar verdwaalde bomen op de open plek, zodat je vroeg dichtbij hout kunt halen)
//    ~  rivier (sinds 0.26.0): niemand loopt erdoor, kogels gaan erover. Een brug bouw je zelf.
//    ^  berg (sinds 0.26.0): niemand loopt erdoor, kogels en zicht gaan er niet door.
//    h  heuvel (sinds 0.26.0): iedereen loopt eroverheen; van bovenaf schiet je verder (niet uitleggen).
//    R  rots (sinds 0.26.0): staat bij de bergen; met gereedschap hak je er steen uit.
//  Het kampvuur staat in het midden; houd daar een open plek om te bouwen.
//  Het raster moet even groot zijn als instellingen.kaart (64 × 64 vakjes).
// ============================================================================

/** Vast "zaadje": zo staan de bomen elk spel op precies dezelfde plek. Een ander getal = andere plekjes. */
export const bosZaadje = 7;

export const kaartRaster: readonly string[] = [
  '^^^^^^^^^^^................BBBBB....BB.........~~BBB.B^^^^^^^^^^',
  '^^^^^^^^^^^...............BBBBBB....B.......B..~~BBBBB^^^^^^^^^^',
  '^^^^^^^^......B..........BBBBBB.............BBB~~BBBBBBBBB^^^^^^',
  '^^^^^^^^.....BBB.......BBBBBB..............BBBB~~BBBBBBBBB^^^^^^',
  '^^^^^...R..BBBBBBB.....BBBB.................BB~~~BBBBBBBBBBBBBBB',
  '^^^^^.........BBBBBBB..BBBB...................~~..BBBBBBBBBBBBB.',
  '^^^^^...........BBBBBB...BB.......B...B.......~~..BBBBBB..BBBBB.',
  '^^^............BBBBBBBBB.B....................~~...BBBB.....BBBB',
  '^^^............BBBBBBBBBB.hhh.................~~...BBBB......BBB',
  '..............BBBBBBBBBB..hhh......BBBB......~~~...BBBB.......BB',
  '..B...........BBBBBBBBB...........BBBBB......~~....BBBBBBBBB..BB',
  '....B.........BBBBBBBBB...........BBBBB......~~....BBBBBBBBB...B',
  '....BB........BBBBBBBBB............BBB.......~~...BhhhBBBBBB...B',
  '..............BBBBBBBB.............BBB.......~~...BhhhBBBBBB...B',
  '^^............BBBB..B..............BB...B...~~~....hhhBBBBBB....',
  '^^........B....BB...........................~~.......BBBBBB.....',
  '^^^.......BB................................~~.......BBBB.......',
  '^^^R.....BBBB...............................~~......BBBBBBB.....',
  '^^^...BB.BBBBB..............................~~.....BBBBBBBBB....',
  '^^^...BBBBBBBB.............................~~~.....BBBBBBBBB....',
  '^^.....BBBBBB..............................~~.......BBBBBBBB.^^^',
  '^^......BBBBB..............................~~.......BBBBBBB..^^^',
  '..........B.......................hhh.....~~~......BBBBBBB...^^^',
  '..................................hhh.....~~BBBBBB.BBBBBBB..^^^^',
  '...............................L..hhh.....~~BBBBBBBBB.BBBB..^^^^',
  '.........................................~~~BBBBBBBBBBBBBB..^^^^',
  '.......................^^.............L..~~BBBBBBBBB.BBBBB.R^^^^',
  'B.....................^^^...............~~~BBBBBBBBBBBBBBB..^^^^',
  'B.....................^^^.L............~~~.BBBBBBBBBBBBBBB..^^^^',
  '..........hhh........^^^^R............~~~..BBBBBBBBBBBBBBB..^^^^',
  '..........hhh........^^^^.............~~....BBBBBBBBBBBBBB..^^^^',
  '........B.hhh.......R^^^^.............~~......BBBBBBBBBBB....^^^',
  '........BB...........^^^^.............~~.......BB....BBBB....^^^',
  '........BB...........^^^^R............~~.....................^^^',
  '........BB...........^^^^.............~~........................',
  '.......BBB...........^^^^.............~~........................',
  '.......BBB...........^^^^R............~~~.......................',
  '........B.............^^^..hhh.........~~~......................',
  '....................^^^^^..hhh..........~~......................',
  '...................^^^^....hhh.....L....~~~..................BBB',
  '...............BB.^^^^B..................~~...BB..........BBBBBB',
  '...............BB^^^^BBBB................~~~.BBB.........BBBBBBB',
  '...............B^^^^BBBBB.................~~BBBBBB....BB.BBBBBBB',
  '..........BBBB.^^^^..BBBBB..........BBB..B~~BBBB.BBBBBBBBBBBBBBB',
  'BB........BBBB^^^^...BBBBBB........BBBBBBB~~~B...BBBBBBBBBBBBBBB',
  'BB........BBB^^^^BBBBBBBBB........BBBBBB...~~B..BBBBBBBBBBBBBBBB',
  'BB....B..BBB^^^^..BBBBB...........BBBBB....~~B.BBBBBBBBBBBBB.BBB',
  'BB.......BBB^^^B..BBBBB...........BBBB.....~~~BBBBBBBBBBBBB..BBB',
  'BB........BBBBB...BBBBB.....B.....BBBB....BB~~BBBB.....BB.....BB',
  'BBB.....BBBB......BBBBB....BBB....BBBB....BB~~BBBBB..........BBB',
  'BBB.....BBB..............BBBBBBB..BB..BBBBBB~~~BBBBB........BBBB',
  'BBB......................BBBBBBBBBBBBBBBBBBBB~~B.BBB.......BBBB.',
  'BBBB.............hhh.....BBBBBBBBB.BBBBBBBBBB~~B.BBB....BBBBBBB.',
  'BBBBB............hhh.....BBBBBBBBB..BBBBBBBBB~~BBBB.....BBBBBBB.',
  'BBBBB.....B......hhh......BBBBBBB....BBBBBBBB~~~BB..B...BBBBBBBB',
  'BBBB....BBB...............BBBBBB......BBBBBBBB~~BBBB...BBBBBBBBB',
  'BBB....BBB................BBBB.........BBBBBBB~~BBBB...BBBB.BBBB',
  'BBB.........B..............BBB........R.BBBBBB~~BB......BB...BBB',
  'BB..........B..............BBB...^^^^^....B..B~~~B............B.',
  'BB..........BB.............BBB.^^^^^^^^^^..BBBB~~...............',
  'BBB.........BB........B.....BBR^^^^^^^^^^...BBB~~.........B.....',
  'BBB.........BBB......BBB..BBB^^^^^^^^^^^^^^....~~...............',
  'BB............BBBBBBBBBB.BBBB^^^^^^^^^^^^^^....~~...............',
  '..............BBBBBBBBBBBBBBB^^^^^^^^^^^^^^....~~.......B.......',
];
