// Herstellen (stap K11, sinds 0.24.0): de spelregels, los van het tekenen (zonder Phaser; zie WERKAFSPRAKEN punt 10).
// - Een beschadigd bouwwerk (muur, poort, gebouw, tent, proviand, losse fakkel) herstel je met hout, één stam per keer.
// - Elke stam geeft een vast stuk leven terug: het volle leven gedeeld door het aantal stammen dat het bouwwerk kost.
//   Helemaal herstellen (van bijna 0 naar vol) kost dus nooit meer dan opnieuw bouwen (een stuk muur van 8 hout:
//   hooguit 8 stammen). Lappen zijn niet nodig.
// - Ontbreekt er minder dan een halve stam aan leven, dan telt het als heel: dan gooit niemand er een stam in (geen hout
//   verspillen, zoals bij het kampvuur).
// - 's Nachts kan herstellen niet (net als bouwen); dat bepaalt wie deze regels gebruikt (de held, de bouwers).

/** Iets met leven dat je kunt herstellen. */
export interface Heelheid {
  leven: number;
  max: number;
}

/** Zoveel leven geeft één stam terug, voor een bouwwerk dat `stammenVoorVol` stammen kost om te bouwen. */
export function levenPerStam(max: number, stammenVoorVol: number): number {
  return max / Math.max(1, Math.round(stammenVoorVol));
}

/** Zoveel stammen zijn nodig om het weer (bijna) vol te maken. 0 = heel genoeg. */
export function stammenNodig(h: Heelheid, stammenVoorVol: number): number {
  const mist = h.max - h.leven;
  if (mist <= 0 || h.leven <= 0) return 0;
  const per = levenPerStam(h.max, stammenVoorVol);
  // Een halve stam of meer telt als een hele (dan maakt die stam hem vol); minder telt niet.
  return Math.floor(mist / per + 0.5);
}

/** Eén stam erin: er komt een stuk leven bij, tot vol. Geeft true als hij nu vol (heel genoeg) is. */
export function herstelMetStam(h: Heelheid, stammenVoorVol: number): boolean {
  h.leven = Math.min(h.max, h.leven + levenPerStam(h.max, stammenVoorVol));
  return stammenNodig(h, stammenVoorVol) === 0;
}

/** Hoe beschadigd het eruitziet: 0 = heel (of heel genoeg), 1 = licht, 2 = flink, 3 = bijna kapot. */
export function schadeTrap(h: Heelheid, stammenVoorVol: number): 0 | 1 | 2 | 3 {
  if (stammenNodig(h, stammenVoorVol) === 0) return 0;
  const deel = h.leven / h.max;
  if (deel > 0.66) return 1;
  if (deel > 0.33) return 2;
  return 3;
}
