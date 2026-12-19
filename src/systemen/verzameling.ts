// Het verzamelmenu (sinds 0.30.0, stap K15): welke voorwerpkaarten je ooit gevonden hebt (de spullen waarmee de held
// begint al vanaf het begin). Dit staat los van het
// opgeslagen kamp: het blijft na game over en na "Nieuw spel". Onthouden op dit toestel (lukt dat niet, dan geldt het
// alleen zolang het spel open is).
import type { Zeldzaamheid } from '../config/wapens';
import { instellingen } from '../config/instellingen';
import { kaartSleutel, VERZAMELING, type VoorwerpNaam } from './voorwerpen';
import { bewaar, lees, vergeet } from './opslag';

const SLEUTEL = 'verzameling';

/** Alle kaarten die bestaan (om oude of kapotte regels uit de opslag te negeren). */
const BESTAAT = new Set(VERZAMELING.flatMap((v) => v.zeldzaamheden.map((z) => kaartSleutel(v.naam, z))));

let gevonden: Set<string> | null = null;

function alle(): Set<string> {
  if (!gevonden) {
    gevonden = new Set();
    try {
      const lijst = JSON.parse(lees(SLEUTEL) ?? '[]') as unknown;
      if (Array.isArray(lijst)) for (const s of lijst) if (typeof s === 'string' && BESTAAT.has(s)) gevonden.add(s);
    } catch {
      // Kapotte opslag: opnieuw beginnen (er gaat niets mis in het spel).
    }
    // Wat de held vanaf het begin heeft (het mes en het pistool, gewoon), heb je al.
    for (const naam of instellingen.held.spullen) gevonden.add(kaartSleutel(naam, 'gewoon'));
  }
  return gevonden;
}

export const verzameling = {
  /** Heb je deze kaart al eens gevonden? */
  heeft(naam: VoorwerpNaam, z: Zeldzaamheid): boolean {
    return alle().has(kaartSleutel(naam, z));
  },

  /** Een kaart gevonden. Geeft true als hij nieuw is. */
  voegToe(naam: VoorwerpNaam, z: Zeldzaamheid): boolean {
    const sleutel = kaartSleutel(naam, z);
    const set = alle();
    if (set.has(sleutel) || !BESTAAT.has(sleutel)) return false;
    set.add(sleutel);
    bewaar(SLEUTEL, JSON.stringify([...set]));
    return true;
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
