// Onderweg (sinds 0.55.0): komt een overlevende vooruit, en wat doet hij als dat niet lukt?
//
// Volgens WERKAFSPRAKEN punt 10: gewone TypeScript zonder Phaser; de stand is platte data (Tocht) en de tijd komt van de
// spelklok. De getallen staan in instellingen.taken.
//
// - Vooruitkomen betekent: de weg die hij nog moet lopen wordt korter. Dat meten we over zijn route, niet recht op zijn
//   doel af: wie om een huis heen loopt, komt soms even verder van zijn doel af (tot 0.54.0 gaf hij dan zijn werk op).
// - Komt hij een tijdje niet vooruit, dan zoekt hij een nieuwe route vanaf de plek waar hij staat. Helpt dat een paar keer
//   achter elkaar niet, dan pas geeft hij op.
// - Wat hij opgeeft, slaat hij een poosje over (Overslaan). Daarna probeert hij het opnieuw; lukt het dan weer niet, dan
//   wacht hij steeds twee keer zo lang. Een nieuwe dag begint met een schone lijst.

import { instellingen } from '../config/instellingen';

interface Punt {
  x: number;
  y: number;
}

/** Hoe het gaat met de tocht naar één doel (per overlevende). */
export interface Tocht {
  doelX: number;
  doelY: number;
  /** De kortste weg die nog over was tot nu toe, en hoe lang (seconden) het al niet korter wordt. */
  best: number;
  klok: number;
  /** Zoveel keer achter elkaar zocht hij al een nieuwe route, en waar hij stond bij de eerste keer. */
  keer: number;
  vanX: number;
  vanY: number;
  /** Zo lang is hij al onderweg naar dit doel, en de langste weg die er nog over was. */
  duur: number;
  lengte: number;
}

export function nieuweTocht(): Tocht {
  return { doelX: NaN, doelY: NaN, best: Infinity, klok: 0, keer: 0, vanX: 0, vanY: 0, duur: 0, lengte: 0 };
}

/** Doorlopen, een nieuwe route zoeken vanaf hier, of dit doel opgeven. */
export type TochtAdvies = 'verder' | 'opnieuw' | 'opgeven';

/** Schuift zijn doel minder dan dit op (iets wat beweegt), dan is het nog dezelfde tocht. */
const ZELFDE_DOEL = 30;

/**
 * Bijhouden, één keer per beeld zolang hij loopt. `op`: waar hij is. `rest`: zoveel weg moet hij nog (over zijn route),
 * of null als er geen weg is. `opzij`: hij loopt even schuin om een obstakel heen (dan telt de klok niet door).
 */
export function volgTocht(t: Tocht, op: Punt, doel: Punt, rest: number | null, opzij: boolean, dt: number): TochtAdvies {
  const { vastSeconden, vastVooruit, vastEcht, vastPogingen } = instellingen.taken;
  const verschoven = Math.hypot(doel.x - t.doelX, doel.y - t.doelY);
  // (Bij een nieuwe tocht is verschoven geen getal: ook dan opnieuw beginnen.)
  if (!(verschoven <= ZELFDE_DOEL)) {
    Object.assign(t, nieuweTocht());
    t.doelX = doel.x;
    t.doelY = doel.y;
  } else if (verschoven > 0) {
    t.doelX = doel.x;
    t.doelY = doel.y;
    t.best += verschoven;
  }
  t.duur += dt;
  if (rest === null) {
    t.klok += dt;
    return t.klok > vastSeconden ? 'opgeven' : 'verder';
  }
  t.lengte = Math.max(t.lengte, rest);
  if (rest < t.best - vastVooruit) {
    t.best = rest;
    t.klok = 0;
    // Echt weg van de plek waar hij vastzat: dan tellen de pogingen weer vanaf nul.
    if (t.keer > 0 && !opzij && Math.hypot(op.x - t.vanX, op.y - t.vanY) > vastEcht) t.keer = 0;
  } else if (!opzij) t.klok += dt;
  // Duurt het veel te lang voor zo'n stuk (hij draait ergens rondjes), dan is het ook klaar.
  if (t.duur > tochtMax(t.lengte)) return 'opgeven';
  if (t.klok <= vastSeconden) return 'verder';
  t.klok = 0;
  if (t.keer >= vastPogingen) return 'opgeven';
  if (t.keer === 0) {
    t.vanX = op.x;
    t.vanY = op.y;
  }
  t.keer++;
  // De nieuwe route kan langer zijn dan wat er nog over was: opnieuw meten.
  t.best = Infinity;
  return 'opnieuw';
}

/** Zo lang (seconden) mag een tocht van `lengte` beeldpunten duren. */
export function tochtMax(lengte: number): number {
  const { tochtRuimte, tochtKeer } = instellingen.taken;
  return tochtRuimte + (tochtKeer * lengte) / instellingen.overlevenden.snelheid;
}

/** Zoveel weg is het nog van `van` langs deze punten (het laatste punt is het doel). */
export function restWeg(van: Punt, punten: readonly Punt[] | null, doel: Punt): number {
  if (!punten || punten.length === 0) return Math.hypot(doel.x - van.x, doel.y - van.y);
  let weg = 0;
  let hier = van;
  for (const p of punten) {
    weg += Math.hypot(p.x - hier.x, p.y - hier.y);
    hier = p;
  }
  return weg;
}

/** Wat iemand een poosje overslaat omdat hij er niet kon komen. */
export class Overslaan {
  private readonly dingen = new Map<object, { tot: number; keer: number }>();

  /** `nu`: de spelklok (seconden). */
  constructor(private readonly nu: () => number) {}

  /** Overslaan: eerst overslaanSeconden, en elke keer dat het weer niet lukt twee keer zo lang. Met `seconden`: precies zo lang. */
  add(ding: object, seconden?: number): void {
    const { overslaanSeconden, overslaanMax } = instellingen.taken;
    let keer = this.dingen.get(ding)?.keer ?? 0;
    if (seconden === undefined) {
      seconden = Math.min(overslaanMax, overslaanSeconden * 2 ** keer);
      keer++;
    }
    this.dingen.set(ding, { tot: this.nu() + seconden, keer });
  }

  /** Slaat hij dit nu nog over? */
  has(ding: object): boolean {
    const d = this.dingen.get(ding);
    return d !== undefined && this.nu() < d.tot;
  }

  /** Een nieuwe dag: alles mag weer. */
  clear(): void {
    this.dingen.clear();
  }
}
