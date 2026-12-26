// Draagruimte (sinds 0.42.0, deel C): wat iemand bij zich heeft, telt in plekken. Eén stam of één blok steen is een
// plek, 2 blikjes, 5 lappen of 3 schroot ook. Munten en kogels tellen niet mee.
// Sinds 0.58.0 heeft de held twee aparte ruimtes: RUG (stammen en steen) en BUIT (eten, lappen, schroot). Eerst deelden ze
// dezelfde plekken, en dan paste er met één lap bij zich nog maar één stam bij.
// Spelregels zonder Phaser (zie WERKAFSPRAKEN punt 10).
import { instellingen } from '../config/instellingen';

/** Wat telt voor de draagruimte. */
export type Draagsoort = 'stam' | 'steen' | 'eten' | 'lappen' | 'schroot';
export const DRAAGSOORTEN: readonly Draagsoort[] = ['stam', 'steen', 'eten', 'lappen', 'schroot'];

/** Draagt de held dit op zijn rug (stammen en steen)? Anders is het buit (eten, lappen, schroot). */
export function opRug(soort: Draagsoort): boolean {
  return soort === 'stam' || soort === 'steen';
}

/** Wat iemand draagt (alles wat ontbreekt, telt als 0). */
export type Last = Partial<Record<Draagsoort, number>>;

/** Zoveel plekken neemt dit aantal van deze soort in (een half volle plek telt als een hele). */
export function plekkenVan(soort: Draagsoort, aantal: number): number {
  return aantal > 0 ? Math.ceil(aantal / instellingen.draagruimte.perPlek[soort]) : 0;
}

/** Zoveel plekken neemt alles samen in. */
export function plekken(last: Last): number {
  let n = 0;
  for (const s of DRAAGSOORTEN) n += plekkenVan(s, last[s] ?? 0);
  return n;
}

/**
 * Zoveel van deze soort kan er nog bij (hooguit `aantal`), met `max` plekken in totaal: wat er nog past op de plek die
 * al half vol is, en daarna op de vrije plekken.
 */
export function pastErbij(last: Last, soort: Draagsoort, aantal: number, max: number): number {
  if (aantal <= 0) return 0;
  const per = instellingen.draagruimte.perPlek[soort];
  const nu = last[soort] ?? 0;
  const halfVol = plekkenVan(soort, nu) * per - nu;
  const vrij = Math.max(0, max - plekken(last));
  return Math.max(0, Math.min(aantal, halfVol + vrij * per));
}

/** Zit er geen plek meer vrij? */
export function isVol(last: Last, max: number): boolean {
  return plekken(last) >= max;
}
