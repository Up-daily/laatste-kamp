// Je eigen woning (sinds 0.49.0, deel I): het niveau van het kamp, zichtbaar als je eigen huis naast het vuur.
// - Niveau 1 is alleen het vuur. Daarna een bankje (2), een tent (3), een houten hut (4) en een groot huis (5).
// - Elk niveau maakt de bouwgrens groter (instellingen.kamp.bouwgrens, zie Kamp).
// - Je zet de woning één keer neer, naast het vuur (instellingen.woning.maxAfstand). Een volgend niveau komt als
//   bouwtekening over de woning heen; de oude blijft staan tot alles erin zit.
// Los van Phaser (spelregels, zie docs/WERKAFSPRAKEN.md punt 10), zodat de tests het ook kunnen gebruiken.

import { instellingen } from '../config/instellingen';

/** Het hoogste niveau (het grote huis). */
export const HOOGSTE_NIVEAU = instellingen.woning.stappen.length + 1;

export interface WoningKosten {
  hout: number;
  lappen: number;
  steen: number;
}

/** Wat het niveau na `niveau` kost, of null als `niveau` al het hoogste is. */
export function kostenNaar(niveau: number): WoningKosten | null {
  if (!Number.isFinite(niveau) || niveau < 1 || niveau >= HOOGSTE_NIVEAU) return null;
  return instellingen.woning.stappen[Math.floor(niveau) - 1] ?? null;
}

/**
 * Het niveau van het kamp: het hoogste niveau van een woning die af is; zonder woning 1 (alleen het vuur). Een getekend
 * volgend niveau telt pas als het af is.
 */
export function kampNiveau(woningen: readonly { af: boolean; niveau: number }[]): number {
  let n = 1;
  for (const w of woningen) if (w.af && w.niveau > n) n = Math.min(HOOGSTE_NIVEAU, w.niveau);
  return n;
}

/** Mag het midden van je woning op deze afstand van het vuur liggen ("naast het vuur")? */
export function woningMag(afstandTotVuur: number): boolean {
  return afstandTotVuur <= instellingen.woning.maxAfstand;
}

/** Een niveau uit een opgeslagen spel: altijd een geldig getal (2 tot en met het hoogste), anders 2. */
export function geldigNiveau(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.max(2, Math.min(HOOGSTE_NIVEAU, Math.round(n))) : 2;
}
