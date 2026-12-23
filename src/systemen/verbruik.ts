// Verbruik zichtbaar (sinds 0.43.0, deel D): waar iets verbruikt wordt (bouwen, herstellen, eten, fakkels; niet bij
// schieten) zie je "-1" met het icoontje van wat er op ging, en bij herstellen "+10" met een hartje in het groen. Was er
// niets (geen hout of steen in de opslag), dan een rode "-0" en er gebeurt niets.
// Het spel stuurt dit seintje; het scherm (HudScene) tekent het, alleen als het in beeld is.

export const VERBRUIK = 'verbruik';

export type VerbruikStof = 'hout' | 'steen' | 'lappen' | 'eten';

export interface Verbruik {
  stof: VerbruikStof;
  /** Zoveel ging er op (0: er was niets, een rode "-0"). */
  aantal: number;
  /** Bij herstellen: zoveel leven kwam erbij (het groene "+10" met een hartje). */
  leven?: number;
}
