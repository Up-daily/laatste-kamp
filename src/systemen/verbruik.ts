// Verbruik zichtbaar (sinds 0.43.0, deel D): waar iets verbruikt wordt (bouwen, herstellen, eten, fakkels; niet bij
// schieten) zie je "-1" met het icoontje van wat er op ging, en bij herstellen "+10" met een hartje in het groen. Was er
// niets (geen hout of steen in de opslag), dan een rode "-0" en er gebeurt niets.
// Sinds 0.58.0 ook andersom: legt de held iets in de opslag, dan "+2" met het icoontje erboven (`erin`).
// Het spel stuurt dit seintje; het scherm (HudScene) tekent het, alleen als het in beeld is.

export const VERBRUIK = 'verbruik';

export type VerbruikStof = 'hout' | 'steen' | 'lappen' | 'eten' | 'schroot';

export interface Verbruik {
  stof: VerbruikStof;
  /** Zoveel ging er op (0: er was niets, een rode "-0"). */
  aantal: number;
  /** Bij herstellen: zoveel leven kwam erbij (het groene "+10" met een hartje). */
  leven?: number;
  /** Het ging er niet af maar erbij (in de opslag; sinds 0.58.0). */
  erin?: boolean;
}
