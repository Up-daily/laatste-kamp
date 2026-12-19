// Welke taal het spel spreekt (sinds 0.19.1): Nederlands (standaard) of Engels, gekozen op het pauzebord en
// onthouden op dit toestel. Alle code haalt zijn teksten hier vandaan (niet rechtstreeks uit nl.ts of en.ts).
// `teksten` is steeds hetzelfde object; bij een andere taal worden de teksten erin vervangen, zodat wie ze al
// gebruikt vanzelf de nieuwe taal krijgt.
import { teksten as nl } from './nl';
import { teksten as en } from './en';
import type { Teksten } from './soort';
import { lees, bewaar } from '../systemen/opslag';

export type Taal = 'nl' | 'en';
const talen: Record<Taal, Teksten> = { nl, en };
const SLEUTEL = 'taal';

let huidig: Taal = lees(SLEUTEL) === 'en' ? 'en' : 'nl';

/** Een diepe kopie die we later kunnen overschrijven (functies worden gewoon meegenomen). */
function kopie<T>(bron: T): T {
  if (typeof bron !== 'object' || bron === null) return bron;
  // (Een lijst blijft een lijst, sinds 0.21.0: de namen van overlevenden.)
  if (Array.isArray(bron)) return bron.map((x) => kopie(x)) as T;
  const uit: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(bron)) uit[k] = kopie(v);
  return uit as T;
}

function vul(doel: Record<string, unknown>, bron: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(bron)) {
    if (typeof v === 'object' && v !== null) vul(doel[k] as Record<string, unknown>, v as Record<string, unknown>);
    else doel[k] = v;
  }
}

export const teksten: Teksten = kopie(talen[huidig]);

export function taal(): Taal {
  return huidig;
}

/**
 * Alle vaste teksten (geen functies) van de ene taal naast die van de andere: om teksten die al op het scherm staan
 * om te zetten. Geeft een lijst van [oud, nieuw].
 */
export function vasteParen(van: Taal, naar: Taal): Map<string, string> {
  const paren = new Map<string, string>();
  const loop = (a: unknown, b: unknown): void => {
    if (typeof a === 'string' && typeof b === 'string') {
      if (!paren.has(a)) paren.set(a, b);
      return;
    }
    if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return;
    for (const k of Object.keys(a)) loop((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]);
  };
  loop(talen[van], talen[naar]);
  return paren;
}

/** Een andere taal kiezen: de teksten worden vervangen en de keuze wordt onthouden. */
export function zetTaal(nieuw: Taal): void {
  if (nieuw === huidig) return;
  huidig = nieuw;
  vul(teksten as unknown as Record<string, unknown>, talen[nieuw] as unknown as Record<string, unknown>);
  bewaar(SLEUTEL, nieuw);
  document.documentElement.lang = nieuw;
}

document.documentElement.lang = huidig;
