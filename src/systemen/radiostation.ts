// Het radiostation (sinds 0.48.0, deel H): de spelregels, los van het tekenen (WERKAFSPRAKEN punt 10).
//
// - Je bouwt het met hout, schroot en een radio (zoals de omroepmast). Eén per kamp, in de groep "Opslag en werk".
// - Staat het af, dan komen er vaker overlevenden naar je vuur (elke nacht in plaats van om de nacht), en is de kans op
//   een commandeur in zo'n groep groter.

import { instellingen } from '../config/instellingen';

/** Wat het spel weet als je het radiostation wilt bouwen. */
export interface StationStand {
  /** De hakbijl ooit gehad (zoals bij alles van hout). */
  bijl: boolean;
  /** Staat er al een (af of als tekening)? */
  stationStaat: boolean;
  /** Radio's: bij de held en in de wapenkamers samen. */
  radios: number;
  schroot: number;
  /** "Direct bouwen" (testmenu): dan zijn de radio en het schroot niet nodig. */
  direct: boolean;
}

/** Kan het radiostation gebouwd worden? (Op het bouwbord grijs als dit niet zo is.) */
export function kanStationBouwen(m: StationStand): boolean {
  if (!m.bijl || m.stationStaat) return false;
  return m.direct || (m.radios > 0 && m.schroot >= instellingen.radiostation.schroot);
}

/** Om de zoveel nachten komen er mensen naar het vuur: met een radiostation dat af is vaker. */
export function overlevendenRitme(stationAf: boolean): number {
  return Math.max(1, stationAf ? instellingen.radiostation.elkeNachten : instellingen.overlevenden.elkeNachten);
}

/** Komt er vandaag (op de dag na nacht `nacht`) een groep naar het vuur? */
export function groepVandaag(nacht: number, vanafDag: number, elkeNachten: number): boolean {
  return nacht >= vanafDag && (nacht - vanafDag) % Math.max(1, elkeNachten) === 0;
}

/** De kans op een commandeur in een groep die naar het vuur komt: met een radiostation dat af is groter. */
export function commandeurKans(stationAf: boolean): number {
  return stationAf ? instellingen.radiostation.commandeurKans : instellingen.commandeur.kans;
}
