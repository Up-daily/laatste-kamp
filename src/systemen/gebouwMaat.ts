// De maten van gebouwen (sinds 0.28.0) op één plek: in vakjes in de instellingen (gebouwMaten), hier in beeldpunten.
// Een gebouw is in zijn eigen assenstelsel een rechthoek met het midden in (0, 0): x loopt van de achterkant naar de
// ingang (rechts), y dwars. Vóór de ingang komt nog de vrije strook (zie strookVan in Bouwwerken).
// Los van Phaser, zodat de spelregels en de tests het ook kunnen gebruiken.

import { instellingen } from '../config/instellingen';

export type MaatSoort = keyof typeof instellingen.gebouwMaten;

/** De maat in beeldpunten: `diep` (x, naar de ingang) en `breed` (y, langs de voorkant). */
export function maatVan(soort: MaatSoort): { diep: number; breed: number } {
  const m = instellingen.gebouwMaten[soort];
  const vak = instellingen.kaart.vakjeGrootte;
  return { diep: m.diep * vak, breed: m.breed * vak };
}

/**
 * Van welke kant valt het licht op een gebouw dat over \`hoek\` gedraaid staat (sinds 0.28.0)? Het licht komt in de
 * wereld altijd van linksboven, zoals bij het landschap. Een gebouw is twee keer geschilderd: met het licht van
 * achteren-links (\`voor\` false) of van voren-links (\`voor\` true). Komt het licht in zijn eigen assenstelsel van de
 * andere kant (rechts, +y), dan wordt het plaatje in y gespiegeld (\`spiegel\`).
 */
export function lichtKant(hoek: number): { voor: boolean; spiegel: boolean } {
  // De richting naar het licht in de wereld (linksboven), omgezet naar het eigen assenstelsel van het gebouw.
  const wx = -Math.SQRT1_2;
  const wy = -Math.SQRT1_2;
  const c = Math.cos(hoek);
  const s = Math.sin(hoek);
  const lx = wx * c + wy * s;
  const ly = -wx * s + wy * c;
  return { voor: lx > 1e-6, spiegel: ly > 1e-6 };
}
