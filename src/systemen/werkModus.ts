// Werkkeuzes per overlevende (sinds 0.43.0, deel D), los van het tekenen (WERKAFSPRAKEN punt 10):
// - een bouwer (werkplaats): "Repareren", "Bouwen" of "Beide" (bij beide heeft repareren voorrang);
// - een looter (verzamelpost): "Zombies" (lichamen doorzoeken), "Bessen" (struiken plukken) of "Beide" (eerst lichamen).

export type BouwModus = 'repareren' | 'bouwen' | 'beide';
export type LootModus = 'zombies' | 'bessen' | 'beide';

export const BOUW_MODI: readonly BouwModus[] = ['repareren', 'bouwen', 'beide'];
export const LOOT_MODI: readonly LootModus[] = ['zombies', 'bessen', 'beide'];

/** Een keuze uit een opgeslagen spel lezen; iets onbekends (of een ouder spel zonder keuze) wordt de standaard. */
export function leesModus<T extends string>(x: unknown, lijst: readonly T[], standaard: T): T {
  return typeof x === 'string' && (lijst as readonly string[]).includes(x) ? (x as T) : standaard;
}

/** Mag een bouwer met deze keuze herstellen / bouwen? */
export const magHerstellen = (m: BouwModus): boolean => m !== 'bouwen';
export const magBouwen = (m: BouwModus): boolean => m !== 'repareren';

/** Zoekt een looter met deze keuze lichamen / bessen? */
export const zoektLichamen = (m: LootModus): boolean => m !== 'bessen';
export const zoektBessen = (m: LootModus): boolean => m !== 'zombies';
