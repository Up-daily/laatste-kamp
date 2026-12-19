// ============================================================================
//  RUIS (sinds 0.27.0): een vast, glad toeval voor natuurlijke, grillige vormen (randen van bergen, de rivier).
//  Gewone rekenregels zonder Phaser (WERKAFSPRAKEN punt 10): met hetzelfde zaadje altijd dezelfde getallen,
//  op elk toestel, zodat de spelregels (botsen) en het uiterlijk (tekenen) precies dezelfde rand gebruiken.
// ============================================================================

/** Een vast getal tussen 0 en 1 voor roosterpunt (i, j) en zaadje `zaad`. */
export function roosterToeval(i: number, j: number, zaad: number): number {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(zaad, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Gladde ruis tussen -1 en 1 (waarden op een rooster, zacht ertussen gemengd). */
export function ruis(x: number, y: number, zaad: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = roosterToeval(i, j, zaad);
  const b = roosterToeval(i + 1, j, zaad);
  const c = roosterToeval(i, j + 1, zaad);
  const d = roosterToeval(i + 1, j + 1, zaad);
  return (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * 2 - 1;
}

/** Lagen ruis opgeteld: per laag een golflengte en een uitslag (in beeldpunten). */
export function gelaagdeRuis(x: number, y: number, lagen: readonly (readonly [number, number])[], zaad: number): number {
  let som = 0;
  for (let k = 0; k < lagen.length; k++) som += ruis(x / lagen[k][0], y / lagen[k][0], zaad + k * 101) * lagen[k][1];
  return som;
}

/** Een vast toeval (getallen tussen 0 en 1) vanaf een zaadje: met hetzelfde zaadje altijd dezelfde reeks. */
export function vastToeval(zaad: number): () => number {
  let s = (zaad % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
