// ============================================================================
//  ZOMBIESOORTEN, als kaartjes met eigenschappen.
//  Sinds 0.37.0 (deel E) staan alle getallen per soort (leven, snelheid, schade, ...) op één plek: in
//  src/config/instellingen.ts onder "zombieSoorten", één regel per soort. Hier staan alleen de namen en wat bij het
//  uiterlijk hoort (de kleur van het lichaam op de grond). Het geschilderde uiterlijk staat in src/uiterlijk/zombieVerf.ts,
//  de naam die de speler ziet in src/teksten/nl.ts en en.ts (onder "zombies").
// ============================================================================

import { palet, type Kleur } from '../stijl/palet';
import { instellingen, type ZombieWaarden } from './instellingen';

/** Alle soorten, in de volgorde van de verzameling. */
export const ZOMBIE_NAMEN = ['loper', 'renner', 'kolos', 'baas'] as const;

export type ZombieNaam = (typeof ZOMBIE_NAMEN)[number];

export interface ZombieSoort extends ZombieWaarden {
  /** De kleur van zijn huid (ook van zijn lichaam op de grond). */
  kleur: Kleur;
}

const kleuren: Record<ZombieNaam, Kleur> = {
  loper: palet.zombiegroen,
  renner: palet.bot,
  kolos: palet.aarde,
  baas: palet.beton,
};

/** Per soort de waarden uit de instellingen, met zijn kleur erbij. */
export const zombieSoorten = Object.fromEntries(ZOMBIE_NAMEN.map((naam) => [naam, { ...instellingen.zombieSoorten[naam], kleur: kleuren[naam] }])) as Record<ZombieNaam, ZombieSoort>;

/** Is dit de naam van een soort (bijvoorbeeld uit een opgeslagen spel)? */
export function isZombieNaam(x: unknown): x is ZombieNaam {
  return typeof x === 'string' && (ZOMBIE_NAMEN as readonly string[]).includes(x);
}
