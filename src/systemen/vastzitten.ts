// Vastzitten (sinds 0.24.1): komt iemand (zombie of overlevende) een tijdje nauwelijks vooruit terwijl hij probeert te
// lopen, dan loopt hij even schuin om het obstakel heen (de ene keer links, de volgende keer rechts, en steeds iets
// schuiner). Een eenvoudige oplossing voor nu: echt padzoeken komt later bij het landschap (K18/K19).
//
// Volgens WERKAFSPRAKEN punt 10: gewone TypeScript zonder Phaser, de stand is platte data (Voortgang), en het tekenen
// leest er niets van. Wie later padzoeken bouwt, vervangt alleen `stuurRichting` (de vraag "welke kant op?"); de rest
// van het spel blijft gelijk.

import { instellingen } from '../config/instellingen';

/** Hoe het gaat met vooruitkomen (per zombie of overlevende). */
export interface Voortgang {
  /** Zo lang loopt het huidige meetvenster al (seconden). */
  klok: number;
  /** Waar hij stond aan het begin van het venster. */
  vanX: number;
  vanY: number;
  /** Zo lang loopt hij nog een omweg (0 = gewoon rechtdoor). */
  omweg: number;
  /** Welke kant de omweg op gaat (1 of -1); wisselt bij elke nieuwe omweg. */
  kant: number;
  /** Zoveel keer achter elkaar vastgezeten (maakt de omweg schuiner). */
  keer: number;
}

export function nieuweVoortgang(x: number, y: number): Voortgang {
  return { klok: 0, vanX: x, vanY: y, omweg: 0, kant: 1, keer: 0 };
}

/** Een nieuwe tocht (sinds 0.55.0): schuin om iets heen lopen hoort bij de vorige, dus daarmee houdt hij op. */
export function herstart(v: Voortgang, x: number, y: number): void {
  Object.assign(v, nieuweVoortgang(x, y));
}

/**
 * Bijhouden, één keer per beeld. `wilLopen`: hij probeert nu te lopen (niet als hij staat te slaan of al is
 * aangekomen). Geeft true als hij nu een omweg loopt.
 */
export function volgVoortgang(v: Voortgang, x: number, y: number, wilLopen: boolean, snelheid: number, dt: number): boolean {
  const { seconden, minDeel, omwegSeconden } = instellingen.vastzitten;
  if (v.omweg > 0) v.omweg = Math.max(0, v.omweg - dt);
  if (!wilLopen) {
    // Stilstaan met een reden is geen vastzitten: opnieuw beginnen met meten.
    v.klok = 0;
    v.vanX = x;
    v.vanY = y;
    return v.omweg > 0;
  }
  v.klok += dt;
  if (v.klok < seconden) return v.omweg > 0;
  const verplaatst = Math.hypot(x - v.vanX, y - v.vanY);
  if (verplaatst < snelheid * seconden * minDeel) {
    // Vast: een omweg, de andere kant op dan de vorige keer, en schuiner naarmate het vaker gebeurt.
    v.kant = -v.kant;
    v.keer = Math.min(v.keer + 1, 4);
    v.omweg = omwegSeconden;
  } else if (v.omweg <= 0) {
    v.keer = 0;
  }
  v.klok = 0;
  v.vanX = x;
  v.vanY = y;
  return v.omweg > 0;
}

/**
 * Welke kant hij op loopt, gegeven de richting (rx, ry) waar hij heen wil (lengte 1). Zonder omweg is dat gewoon die
 * richting; met een omweg schuin opzij (tot ruim haaks erop als hij vaak vastzat). Dit is het stuk dat later door
 * padzoeken wordt vervangen.
 */
export function stuurRichting(v: Voortgang, rx: number, ry: number): { x: number; y: number } {
  if (v.omweg <= 0) return { x: rx, y: ry };
  const { omwegHoek, extraHoek } = instellingen.vastzitten;
  const hoek = v.kant * (omwegHoek + extraHoek * (v.keer - 1));
  const c = Math.cos(hoek);
  const s = Math.sin(hoek);
  return { x: rx * c - ry * s, y: rx * s + ry * c };
}
