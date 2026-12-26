// Wat er in een opslag past (sinds 0.58.0): hout, steen, lappen en schroot, elke soort met zijn eigen maximum
// (instellingen.opslag.max). Spelregels zonder Phaser (zie WERKAFSPRAKEN punt 10).
//
// Hout, steen en lappen liggen in één bepaalde opslag. Schroot is één getal voor het hele kamp (dat was altijd al zo: haal
// je een opslag weg, dan is het schroot niet kwijt); op het bord van een opslag zie je zijn deel ervan (schrootIn).

import { instellingen } from '../config/instellingen';

export type OpslagSoort = 'hout' | 'steen' | 'lappen' | 'schroot';
export const OPSLAG_SOORTEN: readonly OpslagSoort[] = ['hout', 'steen', 'lappen', 'schroot'];

/** Wat er echt in één opslag ligt (schroot hoort bij het hele kamp). */
export type BakSoort = Exclude<OpslagSoort, 'schroot'>;

/** Wat een opslag bewaart (een Bouwwerk past hierin). */
export interface OpslagBak {
  /** Hout. */
  inhoud: number;
  steenVoorraad?: number;
  lapVoorraad?: number;
}

/** Zoveel ligt er van deze soort in deze opslag. */
export function inBak(b: OpslagBak, soort: BakSoort): number {
  return soort === 'hout' ? b.inhoud : ((soort === 'steen' ? b.steenVoorraad : b.lapVoorraad) ?? 0);
}

function zetBak(b: OpslagBak, soort: BakSoort, n: number): void {
  if (soort === 'hout') b.inhoud = n;
  else if (soort === 'steen') b.steenVoorraad = n;
  else b.lapVoorraad = n;
}

/** Zoveel past er nog bij. (Ligt er meer in dan het maximum, zoals lappen in een ouder spel, dan blijft dat gewoon liggen.) */
export function plekInBak(b: OpslagBak, soort: BakSoort): number {
  return Math.max(0, instellingen.opslag.max[soort] - inBak(b, soort));
}

/** Zoveel mogelijk van `aantal` erin leggen. Geeft hoeveel erin ging. */
export function legInBak(b: OpslagBak, soort: BakSoort, aantal: number): number {
  const n = Math.max(0, Math.min(aantal, plekInBak(b, soort)));
  if (n > 0) zetBak(b, soort, inBak(b, soort) + n);
  return n;
}

/** Zoveel mogelijk van `aantal` eruit halen. Geeft hoeveel eruit kwam. */
export function neemUitBak(b: OpslagBak, soort: BakSoort, aantal: number): number {
  const n = Math.max(0, Math.min(aantal, inBak(b, soort)));
  if (n > 0) zetBak(b, soort, inBak(b, soort) - n);
  return n;
}

/** Zoveel schroot past er nog bij in een kamp met zoveel opslagen. */
export function schrootPlek(inKamp: number, opslagen: number): number {
  return Math.max(0, opslagen * instellingen.opslag.max.schroot - inKamp);
}

/**
 * Het schroot dat in opslag nummer `i` (vanaf 0) van de `n` ligt: de opslagen vullen zich op volgorde. Wat nergens past
 * (teruggekregen van een omroepmast bijvoorbeeld), ligt bij de laatste: er gaat niets verloren.
 */
export function schrootIn(inKamp: number, i: number, n: number): number {
  const max = instellingen.opslag.max.schroot;
  const rest = Math.max(0, inKamp - i * max);
  return i === n - 1 ? rest : Math.min(max, rest);
}
