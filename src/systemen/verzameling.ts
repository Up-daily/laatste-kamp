// Het verzamelmenu (sinds 0.30.0, stap K15): welke voorwerpkaarten je ooit gevonden hebt (de spullen waarmee de held
// begint al vanaf het begin). Sinds 0.37.0 ook een kaart per zombiesoort: vrijgespeeld de eerste keer dat je er een
// verslaat (de held of een overlevende). Dit staat los van het
// opgeslagen kamp: het blijft na game over en na "Nieuw spel". Onthouden op dit toestel (lukt dat niet, dan geldt het
// alleen zolang het spel open is).
import type { Zeldzaamheid } from '../config/wapens';
import { instellingen } from '../config/instellingen';
import { kaartSleutel, VERZAMELING, type VoorwerpNaam } from './voorwerpen';
import { bewaar, lees, vergeet } from './opslag';
import { ZOMBIE_NAMEN, type ZombieNaam } from '../config/zombies';

const SLEUTEL = 'verzameling';

/** De sleutel van de kaart van een zombiesoort (sinds 0.37.0). */
function zombieSleutel(naam: ZombieNaam): string {
  return `zombie:${naam}`;
}

/** Alle kaarten die bestaan (om oude of kapotte regels uit de opslag te negeren): voorwerpen en zombiesoorten. */
const BESTAAT = new Set([...VERZAMELING.flatMap((v) => v.zeldzaamheden.map((z) => kaartSleutel(v.naam, z))), ...ZOMBIE_NAMEN.map(zombieSleutel)]);

let gevonden: Set<string> | null = null;

function alle(): Set<string> {
  if (!gevonden) {
    gevonden = new Set();
    try {
      const lijst = JSON.parse(lees(SLEUTEL) ?? '[]') as unknown;
      // (De radio was tot 0.41.0 blauw; nu altijd wit: een oude blauwe radiokaart wordt de witte.)
      if (Array.isArray(lijst)) for (const s0 of lijst) {
        const s = s0 === 'radio:zeldzaam' ? 'radio:gewoon' : s0;
        if (typeof s === 'string' && BESTAAT.has(s)) gevonden.add(s);
      }
    } catch {
      // Kapotte opslag: opnieuw beginnen (er gaat niets mis in het spel).
    }
    // Wat de held vanaf het begin heeft (het mes en het pistool, gewoon), heb je al.
    for (const naam of instellingen.held.spullen) gevonden.add(kaartSleutel(naam, 'gewoon'));
  }
  return gevonden;
}

/** Een kaart erbij (en bewaren). Geeft true als hij nieuw is. */
function nieuw(sleutel: string): boolean {
  const set = alle();
  if (set.has(sleutel) || !BESTAAT.has(sleutel)) return false;
  set.add(sleutel);
  bewaar(SLEUTEL, JSON.stringify([...set]));
  return true;
}

export const verzameling = {
  /** Heb je deze kaart al eens gevonden? */
  heeft(naam: VoorwerpNaam, z: Zeldzaamheid): boolean {
    return alle().has(kaartSleutel(naam, z));
  },

  /** Een kaart gevonden. Geeft true als hij nieuw is. */
  voegToe(naam: VoorwerpNaam, z: Zeldzaamheid): boolean {
    return nieuw(kaartSleutel(naam, z));
  },

  /** Heb je deze zombiesoort al eens verslagen (sinds 0.37.0)? */
  heeftZombie(naam: ZombieNaam): boolean {
    return alle().has(zombieSleutel(naam));
  },

  /** Een zombie van deze soort verslagen. Geeft true als zijn kaart nieuw is (de eerste keer). */
  voegZombieToe(naam: ZombieNaam): boolean {
    return nieuw(zombieSleutel(naam));
  },

  /** Zoveel kaarten heb je, van zoveel. */
  get aantal(): { gevonden: number; totaal: number } {
    return { gevonden: alle().size, totaal: BESTAAT.size };
  },

  /** Alleen voor de tests: alles vergeten. */
  wisVoorTest(): void {
    vergeet(SLEUTEL);
    gevonden = null;
  },
};
