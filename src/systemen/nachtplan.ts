// De nachtplanner (sinds 0.34.0, deel B; verborgen: nergens uitgelegd). Eén keer per nacht beslist het spel hoe de
// zombies aanvallen.
//
// - Tijdens de nacht meet het spel een paar keer per minuut hoe sterk de verdediging aan elke kant van het kamp is
//   (noord, oost, zuid en west, gezien vanaf het vuur): welk deel van die kant achter een muur ligt, en hoeveel
//   schutters (bewakers en de held) er op de muur of op een toren staan.
// - Als de zon opkomt, maakt het spel het plan voor de volgende nacht. De zombies komen vooral van de kant waar de
//   verdediging die nacht zwak was. Kwamen ze vorige nacht al van die kant, dan liever van een andere (ze wisselen).
//   Staat bijna alle verdediging aan één kant, dan komen ze daar zeker niet vandaan. En soms kiezen ze een
//   willekeurige, minder logische kant.
// - Een deel van de zombies komt in één grote groep van die kant (een verkenner ziet zo'n groep aankomen); de rest
//   komt los, verspreid over de nacht: vooral van die kant, en verder naar zwakte over de andere kanten.
// - Vanaf een latere nacht soms een afleiding: de grote groep trekt de aandacht, en kort daarna sluipen er 1 tot 5
//   binnen vanaf een andere kant. Die sluipers kiezen een route buiten het zicht van uitkijktorens (daar is lopen
//   "duurder"); de anderen nemen de kortste weg.
// - Aan een kant waar geen zombie kan verschijnen (de overkant van de rivier zonder brug, de bergen) komen ze niet.
// - Puur rekenwerk, zonder Phaser (WERKAFSPRAKEN punt 10). Het toeval geeft het spel mee (een vast toeval), zodat
//   hetzelfde spel hetzelfde plan geeft.

import { instellingen } from '../config/instellingen';

/** Een kant van het kamp, gezien vanaf het vuur: 0 noord (boven), 1 oost (rechts), 2 zuid (onder), 3 west (links). */
export type Kant = 0 | 1 | 2 | 3;
export const KANTEN: readonly Kant[] = [0, 1, 2, 3];

/** De kant waar (dx, dy) ligt, gezien vanaf het vuur (boven is noord). */
export function kantVan(dx: number, dy: number): Kant {
  // atan2: rechts 0, onder +90 graden, boven -90 graden, links 180 graden.
  const kwart = Math.round(Math.atan2(dy, dx) / (Math.PI / 2)); // -2 tot 2: links, boven, rechts, onder, links
  return ((kwart + 5) % 4) as Kant;
}

/** Het midden van een kant als hoek (radialen; rechts 0, onder een kwart slag). */
/** Is dit een kant (0 tot en met 3)? Voor opgeslagen spellen. */
export function isKant(x: unknown): x is Kant {
  return x === 0 || x === 1 || x === 2 || x === 3;
}

export function hoekVan(kant: Kant): number {
  return (kant - 1) * (Math.PI / 2);
}

/** Hoe sterk de verdediging aan elke kant was (gemiddeld over een nacht). */
export interface Verdediging {
  /** Per kant: welk deel ervan achter een muur ligt (0 tot 1). */
  muur: number[];
  /** Per kant: hoeveel schutters er gemiddeld op de muur of een toren stonden. */
  schutters: number[];
}

/** Houdt tijdens de nacht de metingen bij. */
export class VerdedigingsMeter {
  private readonly muur = [0, 0, 0, 0];
  private readonly schutters = [0, 0, 0, 0];
  /** Zo vaak is er gemeten. */
  keer = 0;

  meet(m: Verdediging): void {
    for (const k of KANTEN) {
      this.muur[k] += m.muur[k];
      this.schutters[k] += m.schutters[k];
    }
    this.keer++;
  }

  /** Het gemiddelde over de nacht, of null als er (nog) niet gemeten is. */
  uitslag(): Verdediging | null {
    if (this.keer === 0) return null;
    return { muur: this.muur.map((m) => m / this.keer), schutters: this.schutters.map((s) => s / this.keer) };
  }

  wis(): void {
    this.muur.fill(0);
    this.schutters.fill(0);
    this.keer = 0;
  }
}

/** Een groep zombies die samen komt. */
export interface Groep {
  kant: Kant;
  aantal: number;
  /** Zoveel seconden na het begin van de nacht komt de eerste. */
  na: number;
  /** Sluipers (bij een afleiding): ze nemen een route buiten het zicht van uitkijktorens. */
  sluip: boolean;
}

/** Het plan voor één nacht (gewone gegevens: het wordt bewaard). */
export interface NachtPlan {
  nacht: number;
  /** De kant waar de grote groep en de meeste losse zombies vandaan komen. */
  hoofd: Kant;
  /** Hoe de losse zombies (niet in een groep) over de kanten verdeeld zijn (samen 1). */
  verdeling: number[];
  groepen: Groep[];
  /** Een afleiding: na de grote groep sluipen er een paar binnen vanaf een andere kant. */
  afleiding: boolean;
}

export interface PlanInvoer {
  nacht: number;
  /** Zoveel zombies komen er deze nacht, en zo lang duurt hij (seconden). */
  aantal: number;
  duur: number;
  /** De verdediging van de vorige nacht (null: er was geen vorige nacht, of er is niet gemeten). */
  verdediging: Verdediging | null;
  /** De hoofdkant van de vorige nacht (null: geen). */
  vorigeHoofd: Kant | null;
  /** Kan er aan deze kant een zombie verschijnen? (Niet aan de overkant van de rivier zonder brug, of in de bergen.) */
  kanten: readonly boolean[];
}

/** De sterkte van de verdediging aan één kant (0 = niets). */
export function sterkte(v: Verdediging, kant: Kant): number {
  const p = instellingen.nachtplan;
  return v.muur[kant] * p.muurGewicht + v.schutters[kant] * p.schutterGewicht;
}

/**
 * Het plan voor een nacht. `kans` geeft getallen van 0 tot 1, in deze volgorde: een willekeurige kant of niet; welke
 * kant (bij gelijke kanten: wie wint); en vanaf de nacht van de afleidingen: een afleiding of niet, hoeveel sluipers en
 * van welke kant.
 */
export function maakNachtPlan(invoer: PlanInvoer, kans: () => number): NachtPlan {
  const p = instellingen.nachtplan;
  const bruikbaar = KANTEN.filter((k) => invoer.kanten[k]);
  const kanten = bruikbaar.length > 0 ? bruikbaar : [...KANTEN];
  const v = invoer.verdediging;
  // Hoe zwak is elke kant? 1 = geen muur en geen schutters; hoe sterker de verdediging, hoe kleiner.
  const zwakte = KANTEN.map((k) => (v ? 1 / (1 + sterkte(v, k)) : 1));
  // Staat (bijna) alle verdediging aan één kant, dan komen ze daar zeker niet vandaan (ook niet "willekeurig").
  let opEenKant = -1;
  if (v) {
    const totaal = KANTEN.reduce<number>((s, k) => s + sterkte(v, k), 0);
    const sterkst = KANTEN.reduce((a, k) => (sterkte(v, k) > sterkte(v, a) ? k : a), 0 as Kant);
    if (totaal > 0 && sterkte(v, sterkst) / totaal >= p.eenKantDeel) opEenKant = sterkst;
  }
  const mogelijk = kanten.length > 1 ? kanten.filter((k) => k !== opEenKant) : kanten;
  let hoofd: Kant;
  if (kans() < p.willekeurigKans) {
    hoofd = mogelijk[Math.min(mogelijk.length - 1, Math.floor(kans() * mogelijk.length))];
  } else {
    // De zwakste kant; de kant van vorige nacht telt minder (ze wisselen graag). Gelijke kanten: het toeval beslist.
    const score = (k: Kant) => zwakte[k] * (k === invoer.vorigeHoofd ? p.herhaalStraf : 1);
    const beste = Math.max(...mogelijk.map(score));
    const gelijk = mogelijk.filter((k) => score(k) >= beste - 1e-9);
    hoofd = gelijk[Math.min(gelijk.length - 1, Math.floor(kans() * gelijk.length))];
  }
  // De losse zombies: een vast deel van de hoofdkant, de rest naar zwakte over de andere kanten.
  const verdeling = [0, 0, 0, 0];
  const anderen = kanten.filter((k) => k !== hoofd);
  const somAnderen = anderen.reduce<number>((s, k) => s + zwakte[k], 0);
  if (anderen.length === 0 || somAnderen <= 0) verdeling[hoofd] = 1;
  else {
    verdeling[hoofd] = p.hoofdDeel;
    for (const k of anderen) verdeling[k] = ((1 - p.hoofdDeel) * zwakte[k]) / somAnderen;
  }
  // De grote groep van de hoofdkant.
  const groepen: Groep[] = [];
  // De eerste nachten (om te leren) nog geen grote groep.
  const groot = invoer.nacht >= p.groepVanafNacht ? Math.min(invoer.aantal, Math.round(invoer.aantal * p.groepDeel)) : 0;
  const moment = invoer.duur * p.groepMoment;
  if (groot > 0) groepen.push({ kant: hoofd, aantal: groot, na: moment, sluip: false });
  // Een afleiding: vanaf een latere nacht, soms.
  let afleiding = false;
  if (invoer.nacht >= p.afleidingVanafNacht && kans() < p.afleidingKans) {
    const [min, max] = p.sluipers;
    const sluipers = Math.min(max, min + Math.floor(kans() * (max - min + 1)), invoer.aantal - groot);
    const kant = gewogen(anderen, zwakte, kans());
    if (groot > 0 && sluipers > 0 && anderen.length > 0) {
      groepen.push({ kant, aantal: sluipers, na: moment + p.sluipNaSeconden, sluip: true });
      afleiding = true;
    }
  }
  return { nacht: invoer.nacht, hoofd, verdeling, groepen, afleiding };
}

/** Kies uit `uit` naar gewicht (per kant), met een getal `r` van 0 tot 1. Zonder gewicht: gelijk verdeeld. */
export function gewogen(uit: readonly Kant[], gewicht: readonly number[], r: number): Kant {
  const som = uit.reduce<number>((s, k) => s + Math.max(0, gewicht[k]), 0);
  if (uit.length === 0) return 0;
  if (som <= 0) return uit[Math.min(uit.length - 1, Math.floor(r * uit.length))];
  let over = r * som;
  for (const k of uit) {
    over -= Math.max(0, gewicht[k]);
    if (over < 0) return k;
  }
  return uit[uit.length - 1];
}

/** Hoeveel zombies komen er deze nacht los (niet in een groep)? */
export function losAantal(plan: NachtPlan, aantal: number): number {
  return Math.max(0, aantal - plan.groepen.reduce((s, g) => s + g.aantal, 0));
}

/** Is dit een plan (uit een bewaard spel)? Een kapot of vreemd plan wordt niet gebruikt (dan komt er een nieuw). */
export function isNachtPlan(x: unknown): x is NachtPlan {
  if (typeof x !== 'object' || x === null) return false;
  const p = x as Partial<NachtPlan>;
  const isKant = (k: unknown) => k === 0 || k === 1 || k === 2 || k === 3;
  return (
    typeof p.nacht === 'number' &&
    isKant(p.hoofd) &&
    typeof p.afleiding === 'boolean' &&
    Array.isArray(p.verdeling) &&
    p.verdeling.length === 4 &&
    p.verdeling.every((d) => typeof d === 'number' && d >= 0) &&
    Array.isArray(p.groepen) &&
    p.groepen.every((g) => typeof g === 'object' && g !== null && isKant(g.kant) && typeof g.aantal === 'number' && g.aantal >= 0 && typeof g.na === 'number' && typeof g.sluip === 'boolean')
  );
}
