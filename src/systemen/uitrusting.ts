// Uitrusting (sinds 0.41.0, deel B van de nachtopdracht van 23 december 2026). Alleen spelregels, zonder beeld
// (WERKAFSPRAKEN punt 10, en deel 5b van docs/MULTIPLAYER.md): getallen en lijsten, geen Phaser.
// - De held heeft vaste vakjes: één vuurwapen (pistool of sniper, eventueel met een demper erop), een mes, een bijl,
//   een hamer, een houweel (sinds 0.58.0), een lantaarn, een rugtas, hardloopschoenen en bodyarmor.
// - Wat hij vindt, bewaart hij altijd ("vol" bestaat niet meer): beter dan wat hij heeft, dan kiest de speler
//   "Uitrusten" of "Naar de opslag"; slechter gaat meteen naar de opslag.
// - De voorraad voorwerpen is de gratis kist bij de tent plus de wapenkamers (de grote versie). Werkers nemen er de
//   slechtste uit, zodat de held de beste houdt.
// - Wat er in een lichaam zit: één tabel met kansen per voorwerp (instellingen.vondsten).
import { instellingen } from '../config/instellingen';
import { zeldzaamheden, type Zeldzaamheid } from '../config/wapens';
import type { ZombieNaam } from '../config/zombies';
import { altijdWit, isVuurwapen, kiesZeldzaamheid, trede, wapenVan, type Voorwerp, type VoorwerpNaam } from './voorwerpen';

/** De vaste vakjes van de held. */
export type Vak = 'vuurwapen' | 'demper' | 'mes' | 'bijl' | 'hamer' | 'houweel' | 'lantaarn' | 'rugtas' | 'schoenen' | 'pantser';
export const VAKKEN: readonly Vak[] = ['vuurwapen', 'demper', 'mes', 'bijl', 'hamer', 'houweel', 'lantaarn', 'rugtas', 'schoenen', 'pantser'];

/** Kleding die ook een overlevende kan dragen. */
export type Kleding = 'rugtas' | 'schoenen' | 'pantser';
export const KLEDING: readonly Kleding[] = ['rugtas', 'schoenen', 'pantser'];

/** In welk vakje van de held dit hoort (null: radio en schep, die zijn voor anderen: de radio voor een gebouw, de schep voor een bouwer). */
export function vakVan(naam: VoorwerpNaam): Vak | null {
  if (isVuurwapen(naam)) return 'vuurwapen';
  if (naam === 'radio' || naam === 'schep') return null;
  return naam;
}

/** Is `nieuw` beter dan `oud` (zelfde soort: zeldzamer)? Niets hebben is altijd slechter. */
export function beterDan(nieuw: Voorwerp, oud: Voorwerp | null): boolean {
  if (!oud) return true;
  return trede(nieuw.zeld) > trede(oud.zeld);
}

/**
 * Moet de speler kiezen? Een ander soort vuurwapen (pistool of sniper) is een keuze, ook in dezelfde kleur. Een demper
 * ook (iets minder schade). Verder: alleen als het beter is.
 */
export function vraagKeuze(nieuw: Voorwerp, oud: Voorwerp | null): boolean {
  if (oud && oud.naam !== nieuw.naam) return trede(nieuw.zeld) >= trede(oud.zeld);
  return beterDan(nieuw, oud);
}

// ---------------------------------------------------------------- wat voorwerpen doen

/** Hardloopschoenen: zoveel keer zo snel (zonder: 1). */
export function schoenenKeer(z: Zeldzaamheid | null): number {
  return z ? instellingen.uitrusting.schoenen[trede(z)] : 1;
}

/** Bodyarmor: zoveel extra leven (zonder: 0). */
export function pantserLeven(z: Zeldzaamheid | null): number {
  return z ? instellingen.uitrusting.pantser[trede(z)] : 0;
}

/** Rugtas: zoveel extra draagplekken (zonder: 0; deel C). */
export function rugtasPlekken(z: Zeldzaamheid | null): number {
  return z ? instellingen.uitrusting.rugtas[trede(z)] : 0;
}

/** Hamer: zoveel leven per stuk hout of steen (zonder hamer: 0, dan kan hij niet herstellen; deel D). */
export function hamerHerstel(z: Zeldzaamheid | null): number {
  return z ? instellingen.uitrusting.hamer[trede(z)] : 0;
}

/** Houweel (sinds 0.58.0): zoveel keer zo snel als een wit houweel (zonder: 0, dan kan hij geen steen hakken). */
export function houweelKeer(z: Zeldzaamheid | null): number {
  return z ? instellingen.uitrusting.houweel[trede(z)] : 0;
}

// ---------------------------------------------------------------- wat er in een lichaam zit

/**
 * De gewichten voor de kleur in deze nacht: elke schuifNachten nachten gaat er `schuif` van wit naar de hogere kleuren
 * (naar verhouding), maar wit blijft minstens minWit.
 */
export function kleurGewichten(nacht: number): number[] {
  const v = instellingen.vondsten;
  const [wit, ...rest] = v.kleur;
  const weg = Math.min(wit - v.minWit, Math.floor(Math.max(0, nacht) / v.schuifNachten) * v.schuif);
  if (weg <= 0) return [...v.kleur];
  const som = rest.reduce((a, b) => a + b, 0);
  return [wit - weg, ...rest.map((g) => g + (weg * g) / som)];
}

/** Een kleur trekken voor een vondst in deze nacht (`kans` van 0 tot 1). Radio en schep zijn altijd wit. */
export function kiesKleur(naam: VoorwerpNaam, nacht: number, kans: number, minstens = 0): Zeldzaamheid {
  if (altijdWit(naam)) return 'gewoon';
  const z = kiesZeldzaamheid(kans, kleurGewichten(nacht));
  return trede(z) >= minstens ? z : zeldzaamheden[minstens];
}

/** Alle voorwerpen uit de tabel (vaste volgorde, zodat dezelfde worp hetzelfde geeft). */
const TABEL = Object.keys(instellingen.vondsten.kansen) as VoorwerpNaam[];

/**
 * Wat er in het lichaam van deze zombie zit (de voorwerpen; lappen, munten en de rest staan elders). `toeval` geeft
 * getallen van 0 tot 1 (Math.random, of vast toeval in de tests). Een kolos heeft kolosKeer zoveel kans; een baas heeft
 * altijd één voorwerp, minstens blauw.
 */
export function rolVondsten(nacht: number, soort: ZombieNaam, toeval: () => number): Voorwerp[] {
  const v = instellingen.vondsten;
  const uit: Voorwerp[] = [];
  const keer = soort === 'kolos' ? v.kolosKeer : 1;
  for (const naam of TABEL) {
    const [kans, vanaf] = v.kansen[naam as keyof typeof v.kansen];
    if (nacht < vanaf) continue;
    if (toeval() < kans * keer) uit.push({ naam, zeld: kiesKleur(naam, nacht, toeval()) });
  }
  if (soort === 'baas') {
    // Eén voorwerp (alleen wat in deze nacht al kan vallen, geen radio of schep), minstens blauw.
    const kan = TABEL.filter((naam) => !altijdWit(naam) && nacht >= v.kansen[naam as keyof typeof v.kansen][1]);
    const naam = kan[Math.min(kan.length - 1, Math.floor(toeval() * kan.length))] ?? 'pistool';
    uit.push({ naam, zeld: kiesKleur(naam, nacht, toeval(), v.baasMinstens) });
  }
  return uit;
}

// ---------------------------------------------------------------- de voorraad (kist en wapenkamers)

/** Een plek waar voorwerpen in liggen: de kist of een wapenkamer. */
export interface Bak {
  voorwerpen: Voorwerp[];
}

/** Hoeveel er van dit voorwerp (of deze soorten) in een lijst ligt. */
export function tel(lijst: readonly Voorwerp[], namen: readonly VoorwerpNaam[]): number {
  let n = 0;
  for (const v of lijst) if (namen.includes(v.naam)) n++;
  return n;
}

/** De plek van het slechtste voorwerp van deze soorten in een lijst (-1: geen). Bij gelijke kleur het eerste. */
export function slechtste(lijst: readonly Voorwerp[], namen: readonly VoorwerpNaam[]): number {
  let beste = -1;
  for (let i = 0; i < lijst.length; i++) {
    if (!namen.includes(lijst[i].naam)) continue;
    if (beste < 0 || trede(lijst[i].zeld) < trede(lijst[beste].zeld)) beste = i;
  }
  return beste;
}

/**
 * Het aantal van een soort in een lijst op `aantal` zetten (voor de oude tellers van de wapenkamer: pistolen, bijlen,
 * radio's). Minder: de slechtste gaan eruit. Meer: er komen witte bij (van `naam`).
 */
export function zetAantal(lijst: Voorwerp[], namen: readonly VoorwerpNaam[], naam: VoorwerpNaam, aantal: number): void {
  let nu = tel(lijst, namen);
  while (nu > aantal) {
    lijst.splice(slechtste(lijst, namen), 1);
    nu--;
  }
  for (; nu < aantal; nu++) lijst.push({ naam, zeld: 'gewoon' });
}

/** De slechtste van deze soorten uit de bakken nemen (de eerste bak eerst bij gelijke kleur). Null: er is er geen. */
export function neemSlechtste(bakken: readonly Bak[], namen: readonly VoorwerpNaam[]): Voorwerp | null {
  let bak: Bak | null = null;
  let plek = -1;
  for (const b of bakken) {
    const i = slechtste(b.voorwerpen, namen);
    if (i < 0) continue;
    if (!bak || trede(b.voorwerpen[i].zeld) < trede(bak.voorwerpen[plek].zeld)) {
      bak = b;
      plek = i;
    }
  }
  return bak ? bak.voorwerpen.splice(plek, 1)[0] : null;
}

/** Precies dit voorwerp (soort en kleur) uit de bakken nemen. Geeft false als het er niet is. */
export function neemPrecies(bakken: readonly Bak[], v: Voorwerp): boolean {
  for (const b of bakken) {
    const i = b.voorwerpen.findIndex((x) => x.naam === v.naam && x.zeld === v.zeld);
    if (i >= 0) {
      b.voorwerpen.splice(i, 1);
      return true;
    }
  }
  return false;
}

/**
 * Een voorwerp in de voorraad leggen: in de eerste bak met plek (`max` per bak). Past het nergens, dan toch in de
 * laatste (de kist): er gaat niets verloren. Geeft de bak waar het in kwam (null zonder bakken).
 */
export function legInVoorraad(bakken: readonly { bak: Bak; max: number }[], v: Voorwerp): Bak | null {
  for (const { bak, max } of bakken) {
    if (bak.voorwerpen.length < max) {
      bak.voorwerpen.push(v);
      return bak;
    }
  }
  const laatste = bakken[bakken.length - 1]?.bak ?? null;
  laatste?.voorwerpen.push(v);
  return laatste;
}

/** De voorwerpen gesorteerd voor een bord: per soort (vaste volgorde), en daarbinnen de beste eerst. */
export function gesorteerd(lijst: readonly Voorwerp[], volgorde: readonly VoorwerpNaam[]): Voorwerp[] {
  return [...lijst].sort((a, b) => volgorde.indexOf(a.naam) - volgorde.indexOf(b.naam) || trede(b.zeld) - trede(a.zeld));
}

/** Een bewaard voorwerp lezen (oude of kapotte opslag: null). */
export function leesVoorwerp(x: unknown, namen: readonly VoorwerpNaam[]): Voorwerp | null {
  if (!x || typeof x !== 'object') return null;
  const { naam, zeld } = x as { naam?: unknown; zeld?: unknown };
  if (typeof naam !== 'string' || !namen.includes(naam as VoorwerpNaam)) return null;
  const z = (zeldzaamheden as readonly string[]).includes(zeld as string) ? (zeld as Zeldzaamheid) : 'gewoon';
  return { naam: naam as VoorwerpNaam, zeld: altijdWit(naam as VoorwerpNaam) ? 'gewoon' : z };
}

/** Een plek in de voorraad waar je heen loopt (een wapenkamer heeft een draai en een ingang; de kist niet). */
export interface VoorraadPlek extends Bak {
  x: number;
  y: number;
}

/** Wat er in een lichaam zit aan voorwerpen (de velden van Lichaam die ertoe doen). */
interface MetVoorwerpen {
  bijl: boolean;
  bijlZeld: Zeldzaamheid;
  pistool: boolean;
  pistoolZeld: Zeldzaamheid;
  lantaarn: Zeldzaamheid | null;
  radio: boolean;
  extra: Voorwerp[];
}

/** Alle voorwerpen uit een lichaam halen (het lichaam is daarna leeg aan voorwerpen). */
export function haalVoorwerpen(l: MetVoorwerpen): Voorwerp[] {
  const uit: Voorwerp[] = [];
  if (l.bijl) uit.push({ naam: 'bijl', zeld: l.bijlZeld });
  if (l.pistool) uit.push({ naam: 'pistool', zeld: l.pistoolZeld });
  if (l.lantaarn) uit.push({ naam: 'lantaarn', zeld: l.lantaarn });
  if (l.radio) uit.push({ naam: 'radio', zeld: 'gewoon' });
  uit.push(...l.extra);
  l.bijl = false;
  l.pistool = false;
  l.lantaarn = null;
  l.radio = false;
  l.extra = [];
  return uit;
}

/** Zit er een voorwerp in dit lichaam? */
export function heeftVoorwerp(l: MetVoorwerpen): boolean {
  return l.bijl || l.pistool || l.lantaarn !== null || l.radio || l.extra.length > 0;
}

/** Een voorwerp in een lichaam stoppen (in de oude velden als die nog vrij zijn, anders bij de rest). */
export function stopInLichaam(l: MetVoorwerpen, v: Voorwerp): void {
  if (v.naam === 'bijl' && !l.bijl) {
    l.bijl = true;
    l.bijlZeld = v.zeld;
  } else if (v.naam === 'pistool' && !l.pistool) {
    l.pistool = true;
    l.pistoolZeld = v.zeld;
  } else if (v.naam === 'lantaarn' && !l.lantaarn) l.lantaarn = v.zeld;
  else if (v.naam === 'radio' && !l.radio) l.radio = true;
  else l.extra.push(v);
}

/** Wat een overlevende met dit vuurwapen kan: zijn eigen wapen, maal hoeveel beter dit wapen is dan een wit pistool. */
export interface OverlevendeWapen {
  schade: number;
  aanvallenPerSeconde: number;
  bereik: number;
}
const OV_WAPENS = new Map<string, OverlevendeWapen>();

export function overlevendeWapen(v: Voorwerp | null): OverlevendeWapen {
  const basis = instellingen.overlevenden.wapen;
  if (!v || !isVuurwapen(v.naam) || (v.naam === 'pistool' && v.zeld === 'gewoon')) return basis;
  const sleutel = `${v.naam}:${v.zeld}`;
  let w = OV_WAPENS.get(sleutel);
  if (!w) {
    const wit = wapenVan('pistool', 'gewoon');
    const dit = wapenVan(v.naam, v.zeld);
    w = {
      schade: Math.round(basis.schade * (dit.schade / wit.schade)),
      aanvallenPerSeconde: Math.round(basis.aanvallenPerSeconde * (dit.aanvallenPerSeconde / wit.aanvallenPerSeconde) * 100) / 100,
      // (Het bereik van zijn eigen wapen is dat van het pistool; een sniper reikt net zo veel verder.)
      bereik: Math.round(basis.bereik * (dit.bereik / wit.bereik)),
    };
    OV_WAPENS.set(sleutel, w);
  }
  return w;
}
