// De commandeur (sinds 0.36.0, deel D van de nachtopdracht van 20 december 2026): de spelregels, zonder Phaser
// (werkafspraak 10). Overlevenden.ts gebruikt ze; de tests ook.
//
// - Sinds 0.47.0 (deel G) kan niet iedereen het meer worden: af en toe zit er een commandeur bij een groep die naar het
//   vuur komt (kans per groep, vanaf een bepaalde nacht). Je rekruteert hem zoals iedereen; hij is meteen commandeur.
// - Hij werkt alleen met een radio (die haalt hij overdag uit een wapenkamer). Hij vecht niet: 's nachts staat hij bij
//   het vuur en verdeelt hij de bewakers over de kanten waar zombies vandaan komen. Hij reageert ALLEEN op zombies die
//   gespot zijn: gemeld door een wachter met radio of een verkenner, of in zicht van een bewaker.
// - Er mogen er meer zijn: elke commandeur leidt een vast aantal bewakers (de rest doet wat hij altijd deed). Elke
//   specialiteit telt één keer (twee keer dezelfde is niet dubbel).
// - Op zijn bord stel je in hoe alle geleide bewakers werken: op welke zombie eerst, hoe ver van hun post, en wanneer ze
//   kogels halen.
// - Elke commandeur heeft één specialiteit: die hoort bij hem (vast toeval als hij komt).

import { KANTEN, kantVan, type Kant } from './nachtplan';

export type Specialiteit = 'leiding' | 'training' | 'zuinig';
export const SPECIALITEITEN: readonly Specialiteit[] = ['leiding', 'training', 'zuinig'];

/** Op welke zombie een bewaker eerst schiet. */
export type DoelKeuze = 'dichtst' | 'snelst' | 'sterkst' | 'zwakst';
export const DOEL_KEUZES: readonly DoelKeuze[] = ['dichtst', 'snelst', 'sterkst', 'zwakst'];

/** Hoe ver een bewaker van zijn post mag afwijken voor een zombie in de buurt. */
export type Afwijken = 'klein' | 'midden' | 'groot';
export const AFWIJKEN: readonly Afwijken[] = ['klein', 'midden', 'groot'];

/** Kogels halen als ze onder dit percentage zitten (en het even rustig is); 0 = alleen als ze op zijn. */
export const KOGEL_GRENZEN: readonly number[] = [0, 25, 50, 75];

/** De instructies voor alle bewakers (op het bord van de commandeur). */
export interface Bevelen {
  doel: DoelKeuze;
  afwijken: Afwijken;
  kogels: number;
}

/** Zoals bewakers werken zonder commandeur: de dichtstbijzijnde, gewoon meelopen, kogels halen als ze op zijn. */
export function standaardBevelen(): Bevelen {
  return { doel: 'dichtst', afwijken: 'midden', kogels: 0 };
}

/** Is dit een geldige set instructies (voor een opgeslagen spel)? */
export function isBevelen(x: unknown): x is Bevelen {
  if (!x || typeof x !== 'object') return false;
  const b = x as Record<string, unknown>;
  return DOEL_KEUZES.includes(b.doel as DoelKeuze) && AFWIJKEN.includes(b.afwijken as Afwijken) && KOGEL_GRENZEN.includes(b.kogels as number);
}

export function isSpecialiteit(x: unknown): x is Specialiteit {
  return SPECIALITEITEN.includes(x as Specialiteit);
}

/** De volgende keuze in een rijtje (na de laatste weer de eerste): voor de knoppen op zijn bord. */
export function volgende<T>(lijst: readonly T[], nu: T): T {
  return lijst[(lijst.indexOf(nu) + 1) % lijst.length];
}

/**
 * Zit er een commandeur bij deze groep (sinds 0.47.0)? `r`: een toevalsgetal (0 tot 1), `kans`: de kans per groep,
 * pas vanaf nacht `vanafNacht`.
 */
export function komtCommandeur(nacht: number, r: number, kans: number, vanafNacht: number): boolean {
  return nacht >= vanafNacht && r < kans;
}

/** Een vast getal om het toeval voor een commandeur bij een groep los te houden van ander toeval (sinds 0.47.0). */
const COMMANDEUR_TOEVAL = 4747;

/**
 * Zit er een commandeur bij de groep die vandaag naar het vuur komt (sinds 0.47.0)? Vast toeval per spel (`zaad`) en
 * nacht (werkafspraak 10); `kans` per groep, pas vanaf nacht `vanafNacht`.
 */
export function commandeurBijGroep(zaad: number, nacht: number, kans: number, vanafNacht: number): boolean {
  return komtCommandeur(nacht, mengToeval(zaad, nacht, COMMANDEUR_TOEVAL), kans, vanafNacht);
}

/** Zoveel bewakers worden geleid (sinds 0.47.0): elke commandeur (met radio) leidt er `per`, nooit meer dan er zijn. */
export function geleidAantal(commandeurs: number, bewakers: number, per: number): number {
  return Math.max(0, Math.min(bewakers, commandeurs * per));
}

/** Een specialiteit uit een toevalsgetal (0 tot 1). */
export function kiesSpecialiteit(r: number): Specialiteit {
  return SPECIALITEITEN[Math.min(SPECIALITEITEN.length - 1, Math.max(0, Math.floor(r * SPECIALITEITEN.length)))];
}

/**
 * Een goed gemengd toevalsgetal (0 tot 1) uit een paar gehele getallen: dezelfde getallen geven altijd hetzelfde
 * (werkafspraak 10), en getallen die maar een beetje verschillen, geven heel verschillende uitkomsten.
 */
export function mengToeval(...delen: number[]): number {
  let h = 0x9e3779b9;
  for (const d of delen) {
    h = Math.imul(h ^ (d >>> 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return (h >>> 0) / 4294967296;
}

/** Een vast getal bij een naam (om het toeval van de specialiteit aan een persoon te koppelen). */
export function naamGetal(naam: string): number {
  let h = 7;
  for (let i = 0; i < naam.length; i++) h = (h * 31 + naam.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Hoe graag een bewaker op een zombie schiet (hoger is liever). Bij een gelijke score gaat de dichtstbijzijnde voor.
 * "Sterkste" en "minste leven" kijken naar het leven dat hij nog heeft.
 */
export function doelScore(keuze: DoelKeuze, snelheid: number, leven: number): number {
  switch (keuze) {
    case 'snelst':
      return snelheid;
    case 'sterkst':
      return leven;
    case 'zwakst':
      return -leven;
    default:
      return 0;
  }
}

/** Wat er per kant gespot is: hoeveel zombies, en hun plekken opgeteld (voor het midden). */
export interface Gespot {
  aantal: number[];
  sx: number[];
  sy: number[];
  totaal: number;
}

export function nieuwGespot(): Gespot {
  return { aantal: [0, 0, 0, 0], sx: [0, 0, 0, 0], sy: [0, 0, 0, 0], totaal: 0 };
}

export interface Spotbaar {
  x: number;
  y: number;
  actief: boolean;
  vluchtend: boolean;
  /** Gemeld door een wachter met radio of een verkenner. */
  gemeld: boolean;
}

/**
 * Tel de gespotte zombies per kant van het vuur: gemeld (wachter met radio, verkenner) of binnen `zicht` van een van
 * de `ogen` (de bewakers). Wat niemand ziet, telt niet: zo kan een afleiding de commandeur toch verrassen.
 */
export function telGespot(zombies: Iterable<Spotbaar>, ogen: readonly { x: number; y: number }[], zicht: number, vuur: { x: number; y: number }, uit: Gespot): Gespot {
  for (let k = 0; k < 4; k++) {
    uit.aantal[k] = 0;
    uit.sx[k] = 0;
    uit.sy[k] = 0;
  }
  uit.totaal = 0;
  const z2 = zicht * zicht;
  for (const z of zombies) {
    if (!z.actief || z.vluchtend) continue;
    let gezien = z.gemeld;
    for (let i = 0; !gezien && i < ogen.length; i++) gezien = (z.x - ogen[i].x) ** 2 + (z.y - ogen[i].y) ** 2 <= z2;
    if (!gezien) continue;
    const k = kantVan(z.x - vuur.x, z.y - vuur.y);
    uit.aantal[k]++;
    uit.sx[k] += z.x;
    uit.sy[k] += z.y;
    uit.totaal++;
  }
  return uit;
}

/**
 * Hoeveel bewakers naar elke kant (van n): elke kant waar iets gespot is krijgt er eerst één (de drukste eerst, als
 * er te weinig zijn), de rest naar verhouding van wat er gespot is. Niets gespot: niemand hoeft ergens heen.
 */
export function verdeelBewakers(gespot: readonly number[], n: number): number[] {
  const uit = [0, 0, 0, 0];
  const actief = KANTEN.filter((k) => gespot[k] > 0).sort((a, b) => gespot[b] - gespot[a] || a - b);
  if (actief.length === 0 || n <= 0) return uit;
  let over = n;
  for (const k of actief) {
    if (over <= 0) break;
    uit[k] = 1;
    over--;
  }
  if (over <= 0) return uit;
  const totaal = actief.reduce<number>((s, k) => s + gespot[k], 0);
  const delen = actief.map((k) => ({ k, w: (gespot[k] / totaal) * over }));
  let gegeven = 0;
  for (const d of delen) {
    const heel = Math.floor(d.w);
    uit[d.k] += heel;
    gegeven += heel;
  }
  // De rest naar de grootste resten (bij gelijk: de drukste kant).
  delen.sort((a, b) => b.w - Math.floor(b.w) - (a.w - Math.floor(a.w)) || gespot[b.k] - gespot[a.k] || a.k - b.k);
  for (let i = 0; gegeven < over; i++, gegeven++) uit[delen[i % delen.length].k]++;
  return uit;
}

export type { Kant };
