// De klok (sinds 0.44.0, deel E): hoe laat het is in het spel. Los van Phaser (spelregels, zie WERKAFSPRAKEN punt 10).
// - Een dag loopt van 06:00 tot 22:00 en duurt 5 minuten: 06:00-18:00 is werktijd (4 minuten), 18:00-22:00 de avond
//   (1 minuut). Om 18:00 stoppen de dagwerkers, eet iedereen en gaat rond het vuur zitten.
// - De nacht loopt van 22:00 tot 06:00 en duurt zo lang als die nacht duurt (zie instellingen.nachten).
// - "Start de nacht" springt naar 22:00. Het bord "De zon komt op" staat op 06:00.
// - In beeld springt de klok per instellingen.klok.stapMinuten (zuinig: niet elke seconde een nieuwe tekst).

import { instellingen } from '../config/instellingen';

/** Minuten na middernacht. */
export const DAG_BEGIN = 6 * 60;
export const WERK_EINDE = 18 * 60;
export const NACHT_BEGIN = 22 * 60;
const ETMAAL = 24 * 60;

export interface KlokMaten {
  werkSeconden: number;
  avondSeconden: number;
}

/** Hoe laat het overdag is (minuten na middernacht), na `dagKlok` seconden dag. */
export function dagMinuut(dagKlok: number, k: KlokMaten = instellingen.klok): number {
  const t = Math.max(0, dagKlok);
  if (t < k.werkSeconden) return DAG_BEGIN + (t / k.werkSeconden) * (WERK_EINDE - DAG_BEGIN);
  const avond = Math.min(1, (t - k.werkSeconden) / k.avondSeconden);
  return WERK_EINDE + avond * (NACHT_BEGIN - WERK_EINDE);
}

/** Hoe laat het 's nachts is, na `nachtKlok` seconden van een nacht die `duur` seconden duurt. */
export function nachtMinuut(nachtKlok: number, duur: number): number {
  const deel = duur > 0 ? Math.min(1, Math.max(0, nachtKlok / duur)) : 1;
  return (NACHT_BEGIN + deel * (ETMAAL - NACHT_BEGIN + DAG_BEGIN)) % ETMAAL;
}

/** Is het avond (18:00 of later, overdag)? */
export function isAvond(dagKlok: number, k: KlokMaten = instellingen.klok): boolean {
  return dagKlok >= k.werkSeconden;
}

/** De klok als tekst ("14:30"), afgerond naar beneden op `stap` minuten. */
export function klokTekst(minuut: number, stap: number = instellingen.klok.stapMinuten): string {
  const m = Math.floor((((minuut % ETMAAL) + ETMAAL) % ETMAAL) / stap) * stap;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Het stapje van de klok (voor de HUD: alleen een nieuwe tekst als dit verandert). */
export function klokStap(minuut: number, stap: number = instellingen.klok.stapMinuten): number {
  return Math.floor(minuut / stap);
}
