// Voorwerpen en hun zeldzaamheid (sinds 0.30.0, stappen K14 tot K16). Alleen spelregels, zonder beeld (WERKAFSPRAKEN
// punt 10): wat een voorwerp van een zeldzaamheid kan, welke kaarten er zijn, en hoe vaak welke zeldzaamheid valt.
// - Wapens en de hakbijl worden per trede sterker (kracht en snelheid, instellingen.voorwerpen).
// - Een lantaarn geeft licht: hoe zeldzamer, hoe verder (instellingen.lantaarn.licht).
// - Elke combinatie van voorwerp en zeldzaamheid is een kaart voor het verzamelmenu.
import { instellingen } from '../config/instellingen';
import { wapens, zeldzaamheden, type Wapen, type WapenNaam, type Zeldzaamheid } from '../config/wapens';

/**
 * Alles wat de held kan vinden en op een kaart staat. Sinds 0.41.0 (deel B) ook de sniper, de demper, de hamer, de
 * rugtas, hardloopschoenen, bodyarmor (pantser) en de schep. Sinds 0.58.0 het houweel (steen hakken).
 */
export type VoorwerpNaam = WapenNaam | 'lantaarn' | 'radio' | 'demper' | 'hamer' | 'houweel' | 'rugtas' | 'schoenen' | 'pantser' | 'schep';

/** Alle voorwerpen, in de volgorde van het verzamelmenu en het bord Uitrusting. */
export const VOORWERP_NAMEN: readonly VoorwerpNaam[] = ['pistool', 'sniper', 'demper', 'mes', 'bijl', 'hamer', 'houweel', 'lantaarn', 'rugtas', 'schoenen', 'pantser', 'radio', 'schep'];

/** Eén voorwerp: wat het is en hoe zeldzaam (de kleur). */
export interface Voorwerp {
  naam: VoorwerpNaam;
  zeld: Zeldzaamheid;
}

/** Een radio is altijd wit (sinds 0.41.0; van 0.31.0 tot 0.40.0 was hij blauw): er is maar één soort. */
export const RADIO_ZELD: Zeldzaamheid = 'gewoon';

/** Voorwerpen die er maar in één kleur zijn (wit): de radio en de schep. */
export function altijdWit(naam: VoorwerpNaam): boolean {
  return naam === 'radio' || naam === 'schep';
}

/** Is dit een vuurwapen (pistool of sniper)? */
export function isVuurwapen(naam: VoorwerpNaam): naam is 'pistool' | 'sniper' {
  return naam === 'pistool' || naam === 'sniper';
}

/** De trede van een zeldzaamheid: 0 (gewoon) tot 4 (legendarisch). */
export function trede(z: Zeldzaamheid): number {
  return zeldzaamheden.indexOf(z);
}

/** Is `nieuw` beter (zeldzamer) dan `oud`? Niets hebben is altijd slechter. */
export function beter(nieuw: Zeldzaamheid, oud: Zeldzaamheid | null): boolean {
  return oud === null || trede(nieuw) > trede(oud);
}

/** Een zeldzaamheid trekken, met de kansen uit de instellingen (`kans` is een getal van 0 tot 1). */
export function kiesZeldzaamheid(kans: number, gewichten: readonly number[] = instellingen.voorwerpen.kansen): Zeldzaamheid {
  const totaal = gewichten.reduce((a, b) => a + b, 0);
  let rest = kans * totaal;
  for (let i = 0; i < gewichten.length; i++) {
    rest -= gewichten[i];
    if (rest < 0) return zeldzaamheden[i];
  }
  return zeldzaamheden[0];
}

/** Elk wapen per zeldzaamheid één keer uitgerekend (geen nieuw voorwerp per beeld). */
const KLAAR = new Map<string, Wapen>();

/**
 * Wat dit wapen van deze zeldzaamheid kan: sterker en sneller per trede. Het bereik blijft gelijk. Met een demper (sinds
 * 0.41.0, alleen op een vuurwapen): iets minder schade, en zombies horen het schot pas heel dichtbij (verborgen).
 */
export function wapenVan(naam: WapenNaam, z: Zeldzaamheid, demper = false): Wapen {
  const sleutel = `${naam}:${z}:${demper ? 1 : 0}`;
  let w = KLAAR.get(sleutel);
  if (!w) {
    const basis: Wapen = wapens[naam];
    const t = trede(z);
    const { kracht, snelheid } = instellingen.voorwerpen;
    w = {
      ...basis,
      schade: Math.round(basis.schade * kracht[t]),
      aanvallenPerSeconde: Math.round(basis.aanvallenPerSeconde * snelheid[t] * 100) / 100,
      zeldzaamheid: z,
    };
    if (demper && basis.soort === 'schiet') {
      const u = instellingen.uitrusting;
      w = { ...w, schade: Math.max(1, Math.round(w.schade * u.demperSchade)), geluid: Math.round(w.geluid * u.demperGeluid) };
    }
    KLAAR.set(sleutel, w);
  }
  return w;
}

/** Hoe ver het licht van een lantaarn van deze zeldzaamheid reikt (beeldpunten). */
export function lantaarnLicht(z: Zeldzaamheid): number {
  return instellingen.lantaarn.licht[trede(z)];
}

/**
 * Verborgen (besluit 15, nergens uitgelegd): hoe ver zombies op een held met deze lantaarn afkomen, en hoeveel sneller
 * ze dan lopen. Een felle lantaarn trekt ze van verder en sneller aan.
 */
export function lantaarnLok(z: Zeldzaamheid): { afstand: number; snelheid: number } {
  const l = instellingen.lantaarn;
  const t = trede(z);
  return { afstand: lantaarnLicht(z) * l.lokFactor[t], snelheid: l.lokSnelheid[t] };
}

/** Eén regel op een voorwerpkaart. */
export interface Eigenschap {
  soort: 'kracht' | 'snelheid' | 'bereik' | 'licht' | 'leven' | 'plekken' | 'herstel';
  waarde: number;
}

/** Wat er op de kaart staat (de verborgen regels niet). */
export function eigenschappen(naam: VoorwerpNaam, z: Zeldzaamheid): Eigenschap[] {
  if (naam === 'lantaarn') return [{ soort: 'licht', waarde: lantaarnLicht(z) }];
  // Sinds 0.41.0: wat kleding en de hamer doen (de demper is verborgen; radio en schep hebben geen getallen).
  const u = instellingen.uitrusting;
  const t = trede(z);
  if (naam === 'schoenen') return [{ soort: 'snelheid', waarde: u.schoenen[t] }];
  if (naam === 'pantser') return [{ soort: 'leven', waarde: u.pantser[t] }];
  if (naam === 'rugtas') return [{ soort: 'plekken', waarde: u.rugtas[t] }];
  if (naam === 'hamer') return [{ soort: 'herstel', waarde: u.hamer[t] }];
  // (Zoals bij de hakbijl: slagen per seconde.)
  if (naam === 'houweel') return [{ soort: 'snelheid', waarde: Math.round(instellingen.steen.slagenPerSeconde * u.houweel[t] * 100) / 100 }];
  if (naam === 'radio' || naam === 'schep' || naam === 'demper') return [];
  const w = wapenVan(naam, z);
  const lijst: Eigenschap[] = [
    { soort: 'kracht', waarde: w.schade },
    { soort: 'snelheid', waarde: w.aanvallenPerSeconde },
  ];
  if (w.soort === 'schiet') lijst.push({ soort: 'bereik', waarde: w.bereik });
  return lijst;
}

/**
 * Alle kaarten van het verzamelmenu, per voorwerp de zeldzaamheden die er zijn. Het mes is er alleen gewoon; pistolen,
 * hakbijlen en lantaarns vind je in alle vijf (het gewone mes en pistool heb je vanaf het begin). De radio (sinds 0.31.0)
 * is er alleen zeldzaam.
 */
export const VERZAMELING: readonly { naam: VoorwerpNaam; zeldzaamheden: readonly Zeldzaamheid[] }[] = VOORWERP_NAMEN.map((naam) => ({
  naam,
  // (Sinds 0.41.0 is het mes er ook in alle kleuren; radio en schep alleen wit.)
  zeldzaamheden: altijdWit(naam) ? [RADIO_ZELD] : zeldzaamheden,
}));

/** De sleutel van een kaart (voor het verzamelmenu). */
export function kaartSleutel(naam: VoorwerpNaam, z: Zeldzaamheid): string {
  return `${naam}:${z}`;
}
