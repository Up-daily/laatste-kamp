// Hoeveel steen er in een rots zit (sinds 0.58.0). Spelregels zonder Phaser (zie WERKAFSPRAKEN punt 10).
// Van een rots onthouden we alleen hoeveel slagen er in totaal op gedaan zijn: elke steen.slagenPerBlok slagen valt er een
// blok steen af, en na steen.perRots blokken is hij op. Hij groeit niet terug (een nieuw spel begint met alle rotsen).

import { instellingen } from '../config/instellingen';

/** Zoveel blokken steen zijn er al uitgehakt. */
export function steenUitRots(slagen: number): number {
  return Math.min(instellingen.steen.perRots, Math.floor(Math.max(0, slagen) / instellingen.steen.slagenPerBlok));
}

/** Zoveel blokken steen zitten er nog in. */
export function steenInRots(slagen: number): number {
  return instellingen.steen.perRots - steenUitRots(slagen);
}

/** Is de rots op? */
export function rotsIsOp(slagen: number): boolean {
  return steenInRots(slagen) <= 0;
}

/** Zo groot teken je hem nog (1: heel). Zo zie je dat hij opraakt; net voor hij weg is, is hij nog zeven tiende. */
export function rotsMaat(slagen: number): number {
  return 1 - 0.3 * (steenUitRots(slagen) / instellingen.steen.perRots);
}
