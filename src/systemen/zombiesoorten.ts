// De golf van een nacht met alle zombiesoorten, en de bazenronde (sinds 0.37.0, deel E). Gewone regels zonder Phaser
// (werkafspraak 10): het spel vraagt hier welke soorten er deze nacht komen en hoe sterk ze zijn.
//
// De lopers per nacht staan in instellingen.nachten. Vanaf latere nachten nemen renners en kolossen een deel van de golf
// over (instellingen.zombieSoorten: vanafNacht, deel, groei, maxDeel). Ze zijn zo sterk als de loper van die nacht keer
// hun eigen factor (leven, snelheid, munten). Elke zoveelste nacht komt er ook één baas (instellingen.bazenronde).

import { instellingen, type GolfDeel, type Nacht } from '../config/instellingen';
import { ZOMBIE_NAMEN, type ZombieNaam } from '../config/zombies';

/** Hoeveel van de golf van nacht `nummer` van soort `naam` is (0 = hij komt niet), naast de lopers. */
export function deelVan(naam: ZombieNaam, nummer: number): number {
  const s = instellingen.zombieSoorten[naam];
  if (s.vanafNacht <= 0 || nummer < s.vanafNacht) return 0;
  return Math.min(s.maxDeel, s.deel + s.groei * (nummer - s.vanafNacht));
}

/** Een deel van de golf voor soort `naam`: zo sterk als `basis` (de loper van die nacht) keer de factor van de soort. */
function deelVoor(naam: ZombieNaam, basis: GolfDeel, deel: number, extraLeven = 1): GolfDeel {
  const s = instellingen.zombieSoorten[naam];
  return {
    soort: naam,
    deel,
    leven: Math.max(1, Math.round(basis.leven * s.leven * extraLeven)),
    snelheid: Math.max(1, Math.round(basis.snelheid * s.snelheid)),
    munten: basis.munten * s.munten,
  };
}

/**
 * De golf van nacht `nummer`: de soorten uit instellingen.nachten (samen de rest), en de soorten die vanaf deze nacht
 * meedoen. De delen zijn samen 1.
 */
export function golfVan(nacht: Nacht, nummer: number): GolfDeel[] {
  const basis = nacht.golf[0];
  const extra: GolfDeel[] = [];
  let samen = 0;
  for (const naam of ZOMBIE_NAMEN) {
    if (nacht.golf.some((g) => g.soort === naam)) continue;
    const deel = deelVan(naam, nummer);
    if (deel <= 0) continue;
    extra.push(deelVoor(naam, basis, deel));
    samen += deel;
  }
  const rest = Math.max(0, 1 - samen);
  const totaal = nacht.golf.reduce((som, g) => som + g.deel, 0) || 1;
  const eigen = nacht.golf.map((g) => {
    const s = instellingen.zombieSoorten[g.soort];
    return { ...g, deel: (g.deel / totaal) * rest, leven: Math.max(1, Math.round(g.leven * s.leven)), snelheid: Math.max(1, Math.round(g.snelheid * s.snelheid)), munten: g.munten * s.munten };
  });
  return [...eigen, ...extra];
}

/** Komt er in nacht `nummer` een baas (nacht 10, 20, 30, ...)? */
export function isBaasNacht(nummer: number): boolean {
  const elke = instellingen.bazenronde.elkeNacht;
  return elke > 0 && nummer > 0 && nummer % elke === 0;
}

/**
 * De baas van nacht `nummer` (of null als er die nacht geen komt): zo sterk als de loper van die nacht keer de factor
 * van de baas, en elke volgende baas een stuk sterker (groeiPerBaas).
 */
export function baasVan(nacht: Nacht, nummer: number): GolfDeel | null {
  if (!isBaasNacht(nummer)) return null;
  const { elkeNacht, groeiPerBaas } = instellingen.bazenronde;
  const hoeveelste = Math.floor(nummer / elkeNacht);
  return deelVoor('baas', nacht.golf[0], 0, 1 + groeiPerBaas * (hoeveelste - 1));
}

/** Een deel voor één zombie van soort `naam`, zo sterk als in deze nacht (de testknoppen "Stuur een renner", ...). */
export function losDeel(nacht: Nacht, naam: ZombieNaam): GolfDeel {
  return deelVoor(naam, nacht.golf[0], naam === 'baas' ? 0 : 1);
}
