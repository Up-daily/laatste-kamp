// ============================================================================
//  ZOMBIESOORTEN, als kaartjes met eigenschappen.
//  Een nieuwe soort is later alleen een extra regel in deze lijst.
//  Hoeveel er per nacht komen en hoe sterk ze dan zijn, staat in instellingen.ts (onder "nachten").
//  De naam die de speler ziet, staat in src/teksten/nl.ts (onder "zombies").
// ============================================================================

import { palet, type Kleur } from '../stijl/palet';

export interface ZombieSoort {
  /** Leven en snelheid in nacht 1. Per nacht kan de golf andere waarden geven. */
  leven: number;
  snelheid: number;
  /** Schade per klap, aan de held en het vuur. */
  schade: number;
  klappenPerSeconde: number;
  /** Munten bij dood (gemiddeld; per nacht kan de golf een andere waarde geven). */
  munten: number;
  kleur: Kleur;
  /** Dom (sinds 0.19.0, verborgen): loopt naar licht in de buurt (een fakkel) in plaats van naar het vuur. */
  lichtLokt: boolean;
}

export const zombieSoorten = {
  loper: { leven: 20, snelheid: 55, schade: 10, klappenPerSeconde: 1, munten: 1, kleur: palet.zombiegroen, lichtLokt: true },
} as const satisfies Record<string, ZombieSoort>;

export type ZombieNaam = keyof typeof zombieSoorten;
