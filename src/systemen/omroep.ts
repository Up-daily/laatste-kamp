// Schroot en de omroepmast (sinds 0.32.0, deel G): de spelregels, los van het tekenen (WERKAFSPRAKEN punt 10).
//
// - Schroot is buit, zoals munten: de eerste keer dat een lichaam doorzocht wordt, vanaf schroot.vanafNacht, met een
//   kans. Wat je hebt, staat in één teller (geen opslag, niet dragen).
// - De omroepmast bouw je met hout, een radio en schroot. Eén per kamp.
// - Het alarm: alleen 's nachts, één keer per nacht. Iedereen wordt wakker en vecht mee; wachters komen uit hun toren
//   naar het vuur. Verborgen: de sirene lokt extra zombies, en wie gewekt is, werkt de dag erna langzamer.

import { instellingen } from '../config/instellingen';

/** Zoveel schroot zit er in een lichaam dat voor het eerst doorzocht wordt (0 als er niets in zit). */
export function schrootBuit(nacht: number, toeval: () => number = Math.random): number {
  const s = instellingen.schroot;
  if (nacht < s.vanafNacht || toeval() >= s.kans) return 0;
  return s.aantal[0] + Math.floor(toeval() * (s.aantal[1] - s.aantal[0] + 1));
}

/** Wat het spel weet als je de omroepmast wilt bouwen. */
export interface MastStand {
  /** De hakbijl ooit gehad (zoals bij alles van hout). */
  bijl: boolean;
  /** Staat er al een (af of als tekening)? */
  mastStaat: boolean;
  /** Radio's: bij de held en in de wapenkamers samen. */
  radios: number;
  schroot: number;
  /** "Direct bouwen" (testmenu): dan zijn de radio en het schroot niet nodig. */
  direct: boolean;
}

/** Kan de omroepmast gebouwd worden? (Op het bouwbord grijs als dit niet zo is.) */
export function kanMastBouwen(m: MastStand): boolean {
  if (!m.bijl || m.mastStaat) return false;
  return m.direct || (m.radios > 0 && m.schroot >= instellingen.omroepmast.schroot);
}

/** Kan het alarm nu? Alleen 's nachts, met een mast die af is, en één keer per nacht. */
export function kanAlarm(isNacht: boolean, mastAf: boolean, nacht: number, alarmNacht: number): boolean {
  return isNacht && mastAf && alarmNacht !== nacht;
}

/** Hoe snel iemand loopt en werkt: wie door het alarm gewekt is, de dag erna langzamer (verborgen). */
export function werkTempo(moe: boolean): number {
  return moe ? instellingen.omroepmast.moeFactor : 1;
}
