// Bouwwerken (K9 en K10): de opslag en muren van hout.
// - Je plaatst eerst een bouwtekening (doorschijnend blauw) op het raster, binnen de bouwgrens van het kamp.
//   Niet op bomen, niet op of vlak naast het vuur, niet op andere bouwwerken. Waar het niet kan, is de tekening rood.
// - Een muur volgt de lijn die je met je duim trekt (sinds 0.8.1), licht gladgestreken, en bestaat uit gelijke
//   stukken van ongeveer één vakje lang. Begin of eindig je vlak bij het uiteinde van een muur, dan sluit hij daar aan.
// - De held brengt hout (stammen). Het bouwwerk wordt stap voor stap echt (van blauw naar hout): het houten plaatje
//   groeit mee met het hout dat er al ligt. Pas als een stuk muur af is, houdt het iemand tegen.
// - Muren houden zombies en de held tegen. Zombies slaan een muur kapot; een kapot stuk wordt weer een lege tekening.
// - Een dichte ommuring mag (sinds 0.12.0; daarvoor niet zolang er geen poort was). Wie zichzelf opsluit, haalt
//   overdag een stuk weg met "Weghalen".
//   Muren die elkaar kruisen of raken kunnen niet (ook niet met zichzelf): alleen aansluiten op een uiteinde,
//   of met een T-splitsing tegen het midden van een muur (sinds 0.11.0). Sinds 0.12.0 in elke hoek, ook schuin;
//   alleen als twee muren bijna op elkaar liggen (instellingen.muur.minHoek) kan het niet. Op elk knooppunt van
//   twee muren staat een paal, zodat het er netjes uitziet. Trek je over een muur heen, dan stopt de nieuwe muur
//   precies op die muur (een T-splitsing).
// - Een muur heeft geen lengtegrens (sinds 0.11.0): het is een tekening, hout gaat er pas af bij het bouwen.
// - Hout voor een muur gaat naar het stuk het dichtst bij de held (sinds 0.12.1; van 0.11.0 tot 0.12.0 werd om en
//   om van de uiteinden naar het midden gebouwd). Een stuk dat nog niet af is, blijft blauw: de tekening ligt boven
//   het hout, zodat je altijd ziet wat nog niet klaar is.
// - Een tent (B6) is een gebouw van lappen: je plaatst een tekening zoals de opslag, de held legt er vanzelf lappen
//   in (hij draagt ze bij zich), en de tent wordt stap voor stap echt. Is hij af, dan verhuist hij naar Tenten
//   (een echte tent: vast, met slaapplekken en plek voor eten). Vóór de ingang blijft een strook vrij.
// - De opslag is een laag hekje: je loopt eroverheen. Is hij af, dan kun je er hout in leggen en weer uit halen.
// - Bouwwerken tellen mee voor de regel dat zombies niet vlak naast bouwwerken verschijnen (VerschijnVerbod).
// - Sinds 0.16.0 zijn muren breed genoeg om erop te lopen. Bij elke getrokken muur zet het spel om de zoveel
//   beeldpunten een trap (instellingen.muur.trapAfstand, minstens één). Welke kant de trap op staat en het lopen op
//   de muur staan in Muurloop.ts; hier staan alleen de trap-gegevens per stuk en de meldingen als er iets verandert.
// - Sinds 0.50.0 (extra deel B): grachten (trekken zoals een weg) en tunnels (een rechte lijn door een smal stuk berg).
//   Een bouwer met een schep graaft ze uit (graafNodig en graaf); een tunnel heeft ook hout nodig voor de stutten. Een
//   uitgegraven gracht die water raakt, wordt een kanaal (het landschap: hard zoals de rivier). Een droge gracht houdt
//   de held en overlevenden tegen (niet op een brug) en maakt zombies trager. De regels staan in graven.ts.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { MUUR_OVERLAP, NAAD_LENGTE, TUNNEL_OVERLAP } from '../uiterlijk/vormen';
import { letters } from '../stijl/letters';
import { palet } from '../stijl/palet';
import { teksten } from '../teksten/taal';
import { scherm } from '../scherm';
import { geluid } from './Geluid';
import { icoon, type IcoonNaam } from '../uiterlijk/iconen';
import type { Bos, Boom } from './Bos';
import type { Kamp, VerschijnVerbod } from './Kamp';
import { VOORWERP_NAMEN, type Voorwerp, type VoorwerpNaam } from './voorwerpen';
import { leesVoorwerp, tel, zetAantal } from './uitrusting';
import { levenVan } from './herstel';
import { VERBRUIK, type Verbruik } from './verbruik';
import { type VastDeel, duwUitDeel } from './vastVlak';
import { type Gedraaid, wereld, lokaal, omhulsel, midden, totGedraaid, totIngang, lijnLokaal, eigenVlak, raken, hoeken, vastDeelVan, afstandTussen, lijnTotRechthoek } from './draai';
import { isHuis, isTaak, type HuisSoort, type TaakSoort } from './taaksoort';
import type { BewaardStuk } from './bewaren';
import { landschap, BERG, RIVIER } from './landschap';
import { maatVan } from './gebouwMaat';
import type { GeschilderdSoort } from '../uiterlijk/gebouwVerf';
import { WegRooster } from './straat';
import { duwUitStukken, kanalen as kanaalStukken, meetTunnel, tunnelPast } from './graven';
import { geldigNiveau, HOOGSTE_NIVEAU, kampNiveau, kostenNaar, woningMag } from './woning';
import { leesValInhoud, moetLeeg, valErbij, valWerkt } from './vallen';
import { kwetsbaarGebouw } from './gebouwAanval';
import { legInBak, neemUitBak, plekInBak, type BakSoort } from './opslagInhoud';

/** Het geschilderde plaatje van je eigen woning bij dit niveau (sinds 0.49.0, deel I). */
function woningVerf(niveau: number): GeschilderdSoort {
  return niveau >= 5 ? 'woningHuis' : niveau === 4 ? 'woningHut' : niveau === 3 ? 'woningTent' : 'woning';
}

/** De oude tellers (bijlen, pistolen, radios) kijken in de lijst voorwerpen (sinds 0.41.0). */
const TELLERS: readonly [veld: 'bijlen' | 'pistolen' | 'radios', namen: readonly VoorwerpNaam[], wit: VoorwerpNaam][] = [
  ['bijlen', ['bijl'], 'bijl'],
  ['pistolen', ['pistool', 'sniper'], 'pistool'],
  ['radios', ['radio'], 'radio'],
];

function koppelTellers(b: Bouwwerk): void {
  for (const [veld, namen, wit] of TELLERS) {
    Object.defineProperty(b, veld, {
      get: () => tel(b.voorwerpen, namen),
      set: (n: number | undefined) => zetAantal(b.voorwerpen, namen, wit, Math.max(0, Math.floor(n ?? 0))),
      enumerable: true,
      configurable: true,
    });
  }
}

/** Een gebouw als vlak, met het bouwwerk erbij (sinds 0.54.0). */
export interface GebouwDeel extends VastDeel {
  van: Bouwwerk;
}

export type BouwSoort = 'muur' | 'opslag' | 'tent' | 'hut' | 'proviand' | 'keuken' | HuisSoort | 'fakkel' | 'brug' | 'muurtoren' | 'uitkijktoren' | 'straat' | 'gracht' | 'tunnel' | 'munitiekist' | 'val';

/** Iets wat je graaft (sinds 0.50.0, extra deel B): een gracht of een tunnel. */
export type GraafSoort = 'gracht' | 'tunnel';

/** Is dit iets wat je graaft (gracht of tunnel)? */
export function isGraaf(soort: string): soort is GraafSoort {
  return soort === 'gracht' || soort === 'tunnel';
}

/** Moet hier een bouwer met een schep aan graven (een gracht, een tunnel, of sinds 0.53.0 een val)? */
export function heeftGraafwerk(soort: string): boolean {
  return isGraaf(soort) || soort === 'val';
}
/**
 * Een gebouw dat je als geheel neerzet (geen muur). 'proviand' is de proviandhut (sinds 0.15.0), 'wapenkamer' sinds
 * 0.18.0, 'fakkel' (een losse fakkel, klein) sinds 0.19.0, de taakgebouwen sinds 0.21.0, de uitkijktoren sinds 0.29.0.
 * (De muurtoren is geen gebouw dat je sleept: die zet je met een tik op een stuk muur, zie plaatsMuurtoren.)
 * De munitiekist (sinds 0.51.0, extra deel C) is klein, zoals een fakkel. De val (sinds 0.53.0, deel J) ook.
 */
export type GebouwSoort = 'opslag' | 'tent' | 'hut' | 'proviand' | 'keuken' | HuisSoort | 'fakkel' | 'brug' | 'uitkijktoren' | 'munitiekist' | 'val';

/**
 * Licht van een fakkel (sinds 0.19.0): een losse fakkel (`los`, die zombies kapotslaan) of een fakkel op een stuk
 * muur (`los` is null; `stuk` is het stuk muur).
 */
export interface FakkelLicht {
  x: number;
  y: number;
  los: Bouwwerk | null;
  stuk: Bouwwerk | null;
  /** Een losse fakkel die in een boom hangt (sinds 0.51.0): de boom; anders null. */
  boom: Boom | null;
}
/** Waar een bouwwerk van gemaakt wordt. */
export type Stof = 'hout' | 'lappen' | 'steen';
/** Wat er in een wapenkamer ligt (sinds 0.23.0): kogels, wapens (pistolen) en gereedschap (hakbijlen). */
export type Wapenvoorraad = 'kogels' | 'pistolen' | 'bijlen' | 'radios';

/** Van welke stof een bouwwerk gemaakt wordt. */
/**
 * Zo breed is de vrije strook vóór de ingang van dit gebouw (sinds 0.24.0 op één plek; 0 = geen ingang, zoals de
 * opslag, een hekje waar je doorheen loopt). De ingang is de rechterkant van het gebouw in zijn eigen assenstelsel.
 */
export function strookVan(soort: BouwSoort): number {
  // (Een houten hut, sinds 0.33.0, heeft dezelfde ingang als een tent.)
  if (soort === 'tent' || soort === 'hut') return instellingen.tent.ingangStrook;
  if (soort === 'proviand' || soort === 'keuken') return instellingen.proviand.ingangStrook;
  if (soort === 'wapenkamer') return instellingen.wapenkamer.ingangStrook;
  if (isTaak(soort)) return instellingen.taken.ingangStrook;
  return 0;
}

/** De plaatjes die laten zien wat een gebouw is en waar zijn voorkant zit (sinds 0.24.0). */
interface Voorkant {
  /** Het icoon van het gebouw, doorschijnend in de tekening. */
  teken: Phaser.GameObjects.Image | null;
  /** Een pijl in de strook vóór de ingang, die naar binnen wijst. */
  pijl: Phaser.GameObjects.Image | null;
}

export function stofVan(soort: BouwSoort): Stof {
  return soort === 'tent' ? 'lappen' : 'hout';
}

interface Punt {
  x: number;
  y: number;
}

/** Een stuk muur (van punt a naar punt b), of de opslag (a = linksboven, b = rechtsonder). */
export interface Vorm {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface Bouwwerk extends Vorm {
  soort: BouwSoort;
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel hout (of lappen, bij een tent) is nodig, en zoveel ligt er al. */
  nodig: number;
  hout: number;
  /**
   * Muur en losse fakkel (sinds 0.19.0): naast het hout ook zoveel lappen nodig, en zoveel liggen er al. Bij andere
   * bouwwerken 0 (een tent rekent zijn lappen als `hout`, zie stofVan).
   */
  lappenNodig: number;
  lappen: number;
  /** Af: alle hout (en lappen) ligt er. Een stuk muur houdt dan iedereen tegen. */
  af: boolean;
  leven: number;
  max: number;
  /** Opslag: zoveel hout ligt erin. Wapenkamer (sinds 0.18.0): zoveel kogels. */
  inhoud: number;
  /** Stenen muur (sinds 0.26.0): naast hout en een lap ook zoveel steen nodig, en zoveel ligt er al. */
  stenen?: boolean;
  steenNodig?: number;
  steen?: number;
  /** Opslag (sinds 0.26.0): de blokken steen die erin liggen (naast het hout, met een eigen maximum). */
  steenVoorraad?: number;
  plan: Phaser.GameObjects.Image;
  echt: Phaser.GameObjects.Image;
  /** Muur: alle stukken van de muur die in één keer getrokken is, in volgorde (om te zien waar twee verschillende muren op elkaar aansluiten: daar komt een paal). */
  groep?: Bouwwerk[];
  /** Muur: het hout groeit vanaf punt b (in plaats van a), omdat het stuk vanaf die kant gebouwd wordt. */
  vanB?: boolean;
  /** Gebouw (tent, opslag): het draaipunt, de hoek en de rechthoek in zijn eigen assenstelsel (sinds 0.14.0). */
  draai?: Gedraaid;
  /**
   * Muur (sinds 0.16.0): dit stuk heeft een trap. `kant` is de kant (+1 of -1, links of rechts van a naar b) die
   * het spel uitrekende; `hand` de kant die de speler koos door erop te tikken (of null); `beeld` het plaatje.
   */
  trap?: { kant: 1 | -1; hand: 1 | -1 | null; beeld: Phaser.GameObjects.Image | null; overloop?: Phaser.GameObjects.Image | null };
  /**
   * Muur (sinds 0.18.1): dit stuk is een deur van een poort; overdag open, 's nachts dicht. Een poort is twee stukken
   * breed (twee deuren); `scharnierB`: de deur hangt aan de b-kant van het stuk. `heel`: een poort van één stuk
   * (een muur van maar één stuk), met twee kleine deuren.
   */
  poort?: { open: boolean; scharnierB: boolean; heel: boolean; klok?: number };
  /** Muur (sinds 0.19.0): op dit stuk staat een fakkel (het spel zet ze zelf, zoals de trappen); `beeld` het plaatje. */
  fakkel?: { beeld: Phaser.GameObjects.Image | null };
  /** Met `Direct bouwen` of de testommuring gebouwd, zonder hout (sinds 0.18.2): weghalen geeft dan niets terug. */
  gratis?: boolean;
  /** Scheuren over een beschadigd bouwwerk (sinds 0.24.0; alleen zolang het beschadigd is, zie Herstellen). */
  scheur?: Phaser.GameObjects.Image | null;
  /** De tint van de schade (donkerder; sinds 0.24.0), of 0 als hij heel is. */
  schadeTint?: number;
  /** Gebouw (sinds 0.24.0): wat het is en waar de ingang zit, in de tekening (zolang hij niet af is). */
  voorkant?: Voorkant;
  /** Gebouw met een ingang dat af is (sinds 0.24.0): een drempel vóór de deur. */
  drempel?: Phaser.GameObjects.Image | null;
  /**
   * Gereedschap en wapens die erin liggen (sinds 0.21.0): in de wapenkamer hakbijlen en pistolen, in een
   * houthakkershut de hakbijlen die de held daar afgaf (en die nog geen houthakker heeft).
   */
  bijlen?: number;
  pistolen?: number;
  /** Radio's in een wapenkamer (sinds 0.31.0, voor wachters); in de omroepmast de radio die erin zit (sinds 0.32.0). */
  radios?: number;
  /**
   * Sinds 0.41.0 (deel B): alle voorwerpen die erin liggen, met hun kleur. De tellers hierboven (bijlen, pistolen,
   * radios) kijken in deze lijst: pistolen telt de vuurwapens (pistool en sniper). Wordt een teller lager gezet, dan
   * gaan de slechtste eruit; hoger: er komen witte bij.
   */
  voorwerpen: Voorwerp[];
  /** Het schroot dat in de omroepmast zit (sinds 0.32.0): het komt terug als je hem weghaalt. */
  schroot?: number;
  /** Opslag: de lappen die erin liggen (sinds 0.23.0; lappen zijn licht, er past altijd meer bij). */
  lapVoorraad?: number;
  /** Opslag: het getal "12/30" en de stammen die erin liggen. */
  bordje?: Phaser.GameObjects.Text;
  stapel?: Phaser.GameObjects.Image[];
  /** De blokken steen en de bundels lappen die je in een opslag ziet liggen (sinds 0.28.0). */
  steenStapel?: Phaser.GameObjects.Image[];
  lapStapel?: Phaser.GameObjects.Image[];
  /** Muurtoren (sinds 0.29.0): het stuk muur waar hij op staat (midden op het stuk, in dezelfde hoek). */
  drager?: Bouwwerk;
  /**
   * Een houten stuk muur dat van steen wordt (sinds 0.33.0): zoveel steen is nodig, zoveel ligt er al, en het stenen
   * plaatje dat over het hout groeit. Het houten stuk blijft af (en houdt iedereen tegen) tot alle steen er ligt.
   */
  ombouw?: { nodig: number; steen: number; beeld: Phaser.GameObjects.Image | null };
  /** Een hut-tekening precies over een bestaande tent (sinds 0.33.0): als hij af is, wordt die tent een hut. */
  tentOmbouw?: boolean;
  /** Je eigen woning (sinds 0.49.0, deel I): het niveau van het kamp dat deze woning geeft (2 tot en met 5). */
  woningNiveau?: number;
  /** Een volgend niveau van je woning (een tekening over de woning heen): de woning die het vervangt als het af is. */
  vervangt?: Bouwwerk;
  /**
   * Gracht en tunnel (sinds 0.50.0, extra deel B): zoveel seconden graven is nodig, en zoveel is er al gegraven (door een
   * bouwer met een schep). Een tunnel heeft daarnaast hout nodig (de stutten).
   */
  graafNodig?: number;
  graaf?: number;
  /** Een uitgegraven gracht die vol water liep (sinds 0.50.0): een kanaal. */
  kanaal?: boolean;
  /** Een losse fakkel die in een boom hangt (sinds 0.51.0, extra deel C): die boom. Zo'n boom wordt niet omgehakt. */
  boom?: Boom;
}

/** Afstand van p tot het lijnstuk a-b, en het dichtstbijzijnde punt erop. */
function totLijn(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; x: number; y: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lengte = dx * dx + dy * dy;
  const t = lengte > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / lengte, 0, 1) : 0;
  const x = ax + dx * t;
  const y = ay + dy * t;
  const ex = px - x;
  const ey = py - y;
  return { d: Math.sqrt(ex * ex + ey * ey), x, y };
}

/** Snijden de lijnstukken a-b en c-d elkaar? */
function snijden(a: Vorm, c: Vorm): boolean {
  const kant = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = kant(c.ax, c.ay, c.bx, c.by, a.ax, a.ay);
  const d2 = kant(c.ax, c.ay, c.bx, c.by, a.bx, a.by);
  const d3 = kant(a.ax, a.ay, a.bx, a.by, c.ax, c.ay);
  const d4 = kant(a.ax, a.ay, a.bx, a.by, c.bx, c.by);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Waar snijdt het lijnstuk p-q de lijn o? Geeft het punt en hoe ver langs p-q (0 tot 1), of null. */
function snijpunt(p: Punt, q: Punt, o: Vorm): { x: number; y: number; t: number } | null {
  const rx = q.x - p.x;
  const ry = q.y - p.y;
  const sx = o.bx - o.ax;
  const sy = o.by - o.ay;
  const noemer = rx * sy - ry * sx;
  if (Math.abs(noemer) < 1e-9) return null;
  const t = ((o.ax - p.x) * sy - (o.ay - p.y) * sx) / noemer;
  const u = ((o.ax - p.x) * ry - (o.ay - p.y) * rx) / noemer;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: p.x + rx * t, y: p.y + ry * t, t };
}

/** Kleinste afstand tussen de lijnstukken a en c (0 als ze elkaar snijden). */
function lijnTotLijn(a: Vorm, c: Vorm): number {
  if (snijden(a, c)) return 0;
  return Math.min(
    totLijn(a.ax, a.ay, c.ax, c.ay, c.bx, c.by).d,
    totLijn(a.bx, a.by, c.ax, c.ay, c.bx, c.by).d,
    totLijn(c.ax, c.ay, a.ax, a.ay, a.bx, a.by).d,
    totLijn(c.bx, c.by, a.ax, a.ay, a.bx, a.by).d,
  );
}

/** Kleinste afstand tussen het lijnstuk s en de rechthoek v (0 als het erdoor gaat). */
function lijnTotVlak(s: Vorm, v: Vorm): number {
  if (totVlak(s.ax, s.ay, v) === 0 || totVlak(s.bx, s.by, v) === 0) return 0;
  const zijden: Vorm[] = [
    { ax: v.ax, ay: v.ay, bx: v.bx, by: v.ay },
    { ax: v.bx, ay: v.ay, bx: v.bx, by: v.by },
    { ax: v.bx, ay: v.by, bx: v.ax, by: v.by },
    { ax: v.ax, ay: v.by, bx: v.ax, by: v.ay },
  ];
  return Math.min(...zijden.map((z) => lijnTotLijn(s, z)));
}

/** Ligt punt (x, y) op het lijnstuk o, maar niet op een van zijn uiteinden? (Een T-splitsing.) */
function opMidden(x: number, y: number, o: Vorm): boolean {
  const k = puntSleutel(x, y);
  if (k === puntSleutel(o.ax, o.ay) || k === puntSleutel(o.bx, o.by)) return false;
  return totLijn(x, y, o.ax, o.ay, o.bx, o.by).d < 0.5;
}

/** Een sleutel voor een punt: twee punten met dezelfde sleutel zijn hetzelfde punt (een aansluiting). */
function puntSleutel(x: number, y: number): string {
  return `${Math.round(x * 10)},${Math.round(y * 10)}`;
}

/** Lengte van een lijn door punten. */
function lengteVan(punten: readonly Punt[]): number {
  let lengte = 0;
  for (let i = 1; i < punten.length; i++) lengte += Math.sqrt((punten[i].x - punten[i - 1].x) ** 2 + (punten[i].y - punten[i - 1].y) ** 2);
  return lengte;
}

/** Punten om de `stap` beeldpunten langs de lijn (begin en eind blijven precies op hun plek). */
function opGelijkeAfstand(punten: readonly Punt[], stap: number, totLengte = Infinity): Punt[] {
  const uit: Punt[] = [{ ...punten[0] }];
  let gelopen = 0;
  let volgende = stap;
  for (let i = 1; i < punten.length; i++) {
    const a = punten[i - 1];
    const b = punten[i];
    const stuk = Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
    while (stuk > 0 && volgende <= gelopen + stuk && volgende <= totLengte) {
      const t = (volgende - gelopen) / stuk;
      uit.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      volgende += stap;
    }
    gelopen += stuk;
    if (gelopen >= totLengte) break;
  }
  const laatste = punten[punten.length - 1];
  const eind = uit[uit.length - 1];
  if (totLengte === Infinity && (eind.x !== laatste.x || eind.y !== laatste.y)) uit.push({ ...laatste });
  return uit;
}

/** Kleinste afstand tussen het lijnstuk s (een muur) en een gedraaid gebouw (sinds 0.14.0). */
function lijnTotGedraaid(s: Vorm, g: Gedraaid): number {
  return lijnTotVlak(lijnLokaal(s, g), eigenVlak(g));
}

/** Afstand van p tot een rechthoek (0 als p erin ligt). */
function totVlak(px: number, py: number, v: Vorm): number {
  const dx = Math.max(v.ax - px, 0, px - v.bx);
  const dy = Math.max(v.ay - py, 0, py - v.by);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Hooguit zoveel stammen te zien in de opslag (twee rijtjes). */
/** De stapels in de opslag: waar ze staan (vanaf het midden), hoeveel stammen per laag en hoeveel lagen. */
const STAPEL_PLEKKEN = [
  { x: -38, y: -32 },
  { x: 0, y: -32 },
  { x: 38, y: -32 },
  { x: -38, y: 16 },
  { x: 0, y: 16 },
];
/**
 * Sinds 0.28.0 liggen er ook steen en lappen in de opslag, naast het hout: de steen rechtsvoor (2 rijen van 4, twee
 * lagen), de lappen vooraan (4 bundels, twee lagen). Eén blok steen staat voor STEEN_PER_BLOK steen, één bundel voor
 * LAPPEN_PER_BUNDEL lappen: zo zie je aan de stapels ongeveer hoeveel erin ligt.
 */
const STEEN_PLEKKEN: { x: number; y: number }[] = [];
for (let laag = 0; laag < 2; laag++) for (let i = 0; i < 8; i++) STEEN_PLEKKEN.push({ x: 30 + (i % 2) * 17 - laag * 2, y: Math.floor(i / 2) * 13 - laag * 3 });
const LAP_PLEKKEN: { x: number; y: number }[] = [];
for (let laag = 0; laag < 2; laag++) for (let i = 0; i < 4; i++) LAP_PLEKKEN.push({ x: -46 + i * 16 + laag, y: 47 - laag * 3 });
const STEEN_PER_BLOK = 4;
const LAPPEN_PER_BUNDEL = 3;
const STAPEL_RIJ = 5;
const STAPEL_LAGEN = 2;
/** Zo ver liggen twee stammen naast elkaar uit elkaar (de dikte van een stam). */
const STAPEL_DIKTE = 9;

export class Bouwwerken implements VerschijnVerbod {
  readonly lijst: Bouwwerk[] = [];
  /** Plaatjes voor de tekening die je nu trekt (worden hergebruikt). */
  private readonly voorbeeld: Phaser.GameObjects.Image[] = [];
  /** Van welke soort de plaatjes in `voorbeeld` zijn (een muur of, sinds 0.49.0, een weg; sinds 0.50.0 gracht of tunnel). */
  private voorbeeldSoort: 'muur' | 'straat' | GraafSoort = 'muur';
  private readonly gebouwVoorbeeld = new Map<GebouwSoort, { plan: Phaser.GameObjects.Image; fout: Phaser.GameObjects.Image } & Voorkant>();
  private grens: Phaser.GameObjects.Image | null = null;
  private grensStraal = 0;
  /** Andere dingen waar niets op gebouwd mag worden (de tenten, B3). */
  extraBezet: () => readonly Gedraaid[] = () => [];
  /** De vaste delen buiten deze lijst (tenten en de proviand, sinds 0.26.4): voor de regel "geen smal gat". */
  extraVast: () => readonly VastDeel[] = () => [];
  /** Ronde vaste dingen (de rotsen, sinds 0.26.4): ook voor "geen smal gat". */
  extraRondjes: () => readonly { x: number; y: number; r: number }[] = () => [];
  /** Een tent is af (B6): maak hier (midden van de tent zelf, in deze hoek) een echte tent. */
  tentAf: (x: number, y: number, hoek: number) => void = () => {};
  /** Een proviandhut is af (sinds 0.15.0): SpelScene laat de proviand verhuizen. */
  proviandAf: (x: number, y: number, hoek: number) => void = () => {};
  /**
   * Een houten hut is af (sinds 0.33.0): maak hier een hut (midden van de hut zelf, in deze hoek). `overTent`: hij is
   * over een bestaande tent gebouwd; die tent wordt dan een hut.
   */
  hutAf: (x: number, y: number, hoek: number, overTent: boolean) => void = () => {};
  /** Mag er een proviandhut komen (is de proviand nog een kist)? SpelScene vult dit in. */
  magProviandhut: () => boolean = () => true;
  /** Een keuken is af (sinds 0.44.0): SpelScene laat de proviand verhuizen (de hut wordt de keuken). */
  keukenAf: (x: number, y: number, hoek: number) => void = () => {};
  /** Mag er een keuken komen (is de proviand een hut)? SpelScene vult dit in. */
  magKeuken: () => boolean = () => false;
  /** Lappen die terugkomen (een tent-tekening weghalen): terug in de handen van de held. */
  lappenTerug: (aantal: number) => void = () => {};
  /** Kogels uit een munitiekist die je weghaalt, als er geen wapenkamer is (sinds 0.51.0): naar de held. */
  kogelsTerug: (aantal: number) => void = () => {};
  /** Een bouwwerk dat af is, kreeg een klap (sinds 0.24.0): Herstellen toont de schade en onthoudt het. */
  naSchade: (b: Bouwwerk) => void = () => {};
  /** Er kwamen muren bij of gingen er weg (sinds 0.16.0): de binnenkant en de trappen opnieuw uitrekenen. */
  muurVorm: () => void = () => {};
  /** Een stuk muur is af, of kapot (sinds 0.16.0): trappen tonen of weghalen, en wie erop staat. */
  muurStaat: (b: Bouwwerk, kapot: boolean) => void = () => {};
  /** Omtrek van alle stukken muur die af zijn (om snel te weten of iemand er ver vandaan is). */
  private muurVak = new Phaser.Geom.Rectangle();
  /**
   * De stukken muur die af zijn, per vakje van de kaart (een stuk staat in elk vakje dat het raakt, met wat marge).
   * Zo bekijkt iemand die botst alleen de stukken bij hem in de buurt, niet alle stukken (sinds 0.8.1).
   */
  private readonly muurBakjes = new Map<number, Bouwwerk[]>();
  private static readonly GEEN: readonly Bouwwerk[] = [];
  /**
   * De muurtorens die staan (sinds 0.29.0): af, op een stuk muur dat af is. Met hun vaste vierkant (`torenDelen`, in
   * dezelfde volgorde). Alleen opnieuw opgebouwd als er iets af of kapot gaat, niet elk beeld.
   */
  readonly torens: Bouwwerk[] = [];
  readonly torenDelen: VastDeel[] = [];
  /** Zo hoog wordt de uitkijktoren getekend (boven zombies en de held: ze lopen eronder door). SpelScene vult dit in. */
  hoogDiepte = 21;
  /** Palen op de knooppunten waar muren op elkaar aansluiten (sinds 0.12.0), met de stukken die er samenkomen. */
  private knopen: { beeld: Phaser.GameObjects.Image; stukken: Bouwwerk[] }[] = [];
  private readonly vakje = instellingen.kaart.vakjeGrootte;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    private readonly bos: Bos,
    private readonly kamp: Kamp,
    private readonly vuur: Punt,
    /** Hout dat terugkomt (afbreken, weghalen): als stammen op de grond. */
    private readonly legStammen: (x: number, y: number, aantal: number) => void,
  ) {
    // Een nieuw kamp (sinds 0.50.0): nog geen kanalen of tunnels in het landschap (ook niet van een vorig spel).
    landschap.zetKanalen([], instellingen.gracht.breedte / 2);
    landschap.zetTunnels([]);
  }

  /** Alle opslagplaatsen die af zijn (sinds 0.12.1 mag je er zoveel bouwen als je wilt). */
  get opslagen(): Bouwwerk[] {
    return this.lijst.filter((b) => b.soort === 'opslag' && b.af);
  }

  /** Al het hout in alle opslagplaatsen samen. */
  get houtInOpslag(): number {
    let n = 0;
    for (const b of this.lijst) if (b.soort === 'opslag' && b.af) n += b.inhoud;
    return n;
  }

  /** Alle steen in alle opslagplaatsen samen (sinds 0.26.0). */
  get steenInOpslag(): number {
    let n = 0;
    for (const b of this.lijst) if (b.soort === 'opslag' && b.af) n += b.steenVoorraad ?? 0;
    return n;
  }

  /** De dichtstbijzijnde opslag (af) met steen, of null. */
  opslagMetSteen(p: Punt): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.opslagen) {
      if (!(b.steenVoorraad ?? 0)) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Past er geen blok steen meer bij in deze opslag? */
  steenVol(b: Bouwwerk): boolean {
    return plekInBak(b, 'steen') <= 0;
  }

  /** Is er een stenen muur getekend die nog steen nodig heeft (sinds 0.33.0 ook een houten muur die van steen wordt)? */
  get steenNodig(): boolean {
    return this.lijst.some((b) => this.steenTekort(b) > 0);
  }

  /** Zoveel steen heeft dit bouwwerk nog nodig: een stenen tekening, of (sinds 0.33.0) een houten stuk dat van steen wordt. */
  steenTekort(b: Bouwwerk): number {
    if (b.ombouw) return b.ombouw.nodig - b.ombouw.steen;
    if (b.af || !this.bouwbaar(b)) return 0;
    return (b.steenNodig ?? 0) - (b.steen ?? 0);
  }

  /** Eén blok steen in de opslag leggen (sinds 0.26.0). */
  legSteenInOpslag(b: Bouwwerk, van: Punt): void {
    legInBak(b, 'steen', 1);
    this.vlieg(van, { x: b.x, y: b.y }, () => {
      this.toonVoortgang(b);
      geluid.speel('houtLeggen', b);
    }, true);
  }

  /** Steen uit de opslag halen: hooguit `aantal` blokken. Geeft hoeveel. */
  haalSteen(b: Bouwwerk, naar: Punt, aantal: number): number {
    const n = neemUitBak(b, 'steen', aantal);
    if (n <= 0) return 0;
    this.toonVoortgang(b);
    this.vlieg({ x: b.x, y: b.y }, naar, () => {}, true);
    return n;
  }

  /** Steen in de opslag (testmenu), verdeeld tot ze vol zijn. Geeft wat er niet meer in paste. */
  vulSteen(aantal: number): number {
    let over = aantal;
    for (const b of this.opslagen) {
      const erin = legInBak(b, 'steen', over);
      if (erin <= 0) continue;
      over -= erin;
      this.toonVoortgang(b);
    }
    return over;
  }

  /** Eén blok steen naar een stenen muur (sinds 0.26.0): het vliegt erheen en het stuk groeit. */
  legSteen(b: Bouwwerk, van: Punt): void {
    // Een houten stuk dat van steen wordt (sinds 0.33.0): het stenen plaatje groeit over het hout heen.
    const o = b.ombouw;
    if (o) {
      if (o.steen === 0) b.vanB = Math.hypot(van.x - b.bx, van.y - b.by) < Math.hypot(van.x - b.ax, van.y - b.ay);
      o.steen = Math.min(o.nodig, o.steen + 1);
      const doel = totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by);
      this.verbruikt(doel, { stof: 'steen', aantal: 1 });
      this.vlieg(van, doel, () => {
        if (!this.lijst.includes(b) || b.ombouw !== o) return;
        geluid.speel('houtLeggen', doel);
        if (o.steen >= o.nodig) this.ombouwAf(b);
        else this.toonVoortgang(b);
      }, true);
      return;
    }
    if (b.soort === 'muur' && b.hout === 0 && !(b.steen ?? 0)) b.vanB = Math.hypot(van.x - b.bx, van.y - b.by) < Math.hypot(van.x - b.ax, van.y - b.ay);
    b.steen = Math.min(b.steenNodig ?? 0, (b.steen ?? 0) + 1);
    const doel = totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by);
    this.verbruikt(doel, { stof: 'steen', aantal: 1 });
    this.vlieg(van, doel, () => {
      if (!this.lijst.includes(b)) return;
      geluid.speel('houtLeggen', doel);
      this.misschienAf(b, doel);
      this.toonVoortgang(b);
    }, true);
  }

  /** Blokken steen die terugkomen (afbreken, weghalen): op de grond. De scène vult dit in. */
  legSteenBlokken: (x: number, y: number, aantal: number) => void = () => {};

  /** De volgende muur die getrokken wordt, is van steen (het bouwbord zet dit; sinds 0.26.0). */
  steenModus = false;
  /** Wat je nu trekt, is een weg (sinds 0.49.0, deel I; het bouwbord zet dit). */
  straatModus = false;
  /** Zo diep liggen wegen: op de grond, onder alles wat loopt of ligt (de scène vult dit in). */
  grondDiepte = 4;
  /** De wegen op een rooster (sinds 0.49.0, deel I): wie erop loopt, gaat sneller. */
  private readonly wegen = new WegRooster(instellingen.straat.rooster);
  /** Wat je nu trekt, is een gracht of een tunnel (sinds 0.50.0, extra deel B; het bouwbord zet dit), anders null. */
  graafModus: GraafSoort | null = null;
  /** De droge grachten die af zijn (sinds 0.50.0), op een rooster: zombies worden er trager, mensen lopen eromheen. */
  private droog: Bouwwerk[] = [];
  private readonly grachten = new WegRooster(instellingen.gracht.rooster);
  private readonly grachtBij = new WegRooster(instellingen.gracht.rooster * 2);
  /** (Begint met iets wat nooit een echte sleutel is: zo zet het eerste bijwerken het landschap altijd goed.) */
  private kanaalSleutel = '-';
  private tunnelSleutel = '-';
  /** De ingangen van de tunnels die af zijn (sinds 0.50.0): een plaatje waar een tunnel de berg in gaat. */
  private tunnelMonden: Phaser.GameObjects.Image[] = [];
  /** Even niet bijwerken (sinds 0.50.0): bij het neerzetten van veel stukken tegelijk één keer aan het eind. */
  private stilGraven = false;
  /** Gaat omhoog als er aan de grachten of tunnels iets verandert (voor de routekaart van zombies). */
  graafKenmerk = 0;
  /** Er kwam een gracht, kanaal of tunnel bij of ging er weg (de scène rekent routes en het looprooster opnieuw uit). */
  graafVeranderd: () => void = () => {};
  /**
   * Het niveau van het kamp veranderde (sinds 0.49.0, deel I: je woning). `gegroeid`: er kwam een niveau bij (dan een
   * melding). De scène zet het niveau van het kamp (de bouwgrens).
   */
  kampNiveauVeranderd: (niveau: number, gegroeid: boolean) => void = () => {};

  /** Zoveel keer sneller loopt iemand op (x, y): op een weg sneller (sinds 0.49.0, deel I), anders 1. */
  wegFactor(x: number, y: number): number {
    return this.wegen.factor(x, y, instellingen.straat.snelheid);
  }

  /**
   * Zoveel keer sneller loopt een zombie op (x, y): op een weg sneller, en in een droge gracht trager (sinds 0.50.0: hij
   * klimt erdoor; niet op een brug).
   */
  zombieFactor(x: number, y: number): number {
    const f = this.wegen.factor(x, y, instellingen.straat.snelheid);
    return this.grachten.opWeg(x, y) && !landschap.opBrug(x, y) ? f * instellingen.gracht.zombieTraag : f;
  }

  /** Staat (x, y) in een droge gracht die af is (sinds 0.50.0)? */
  inGracht(x: number, y: number): boolean {
    return this.grachten.opWeg(x, y);
  }

  /** De droge grachten die af zijn (sinds 0.50.0; voor het looprooster van overlevenden). */
  get droogGrachten(): readonly Bouwwerk[] {
    return this.droog;
  }

  /**
   * De held en overlevenden lopen niet door een droge gracht (sinds 0.50.0), behalve over een brug. Zombies wel (die
   * klimmen erdoor). Geeft true als p geschoven is.
   */
  duwUitGracht(p: Punt, straal: number): boolean {
    if (this.droog.length === 0 || !this.grachtBij.opWeg(p.x, p.y) || landschap.opBrug(p.x, p.y)) return false;
    return duwUitStukken(p, straal, this.droog, instellingen.gracht.breedte / 2);
  }

  /**
   * De routekaart van zombies (sinds 0.50.0): elk vakje in een droge gracht kost extra (begaanbaar, maar traag). Niet
   * onder een brug.
   */
  traagVakken(cel: number, markeer: (vx: number, vy: number, kost: number) => void): void {
    const r = instellingen.gracht.breedte / 2 + cel * 0.25;
    const kost = instellingen.gracht.routeKost;
    for (const b of this.droog) {
      const x0 = Math.floor((Math.min(b.ax, b.bx) - r) / cel);
      const x1 = Math.floor((Math.max(b.ax, b.bx) + r) / cel);
      const y0 = Math.floor((Math.min(b.ay, b.by) - r) / cel);
      const y1 = Math.floor((Math.max(b.ay, b.by) + r) / cel);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const px = (x + 0.5) * cel;
          const py = (y + 0.5) * cel;
          if (totLijn(px, py, b.ax, b.ay, b.bx, b.by).d <= r && !landschap.opBrug(px, py)) markeer(x, y, kost);
        }
      }
    }
  }

  /**
   * Moet hier nog gegraven worden (een gracht of tunnel die nog niet helemaal uitgegraven is; sinds 0.50.0)? Sinds 0.53.0
   * ook een val die nog uitgegraven (of leeggemaakt) moet worden.
   */
  moetGraven(b: Bouwwerk): boolean {
    return heeftGraafwerk(b.soort) && !b.af && (b.graaf ?? 0) < (b.graafNodig ?? 0) && this.lijst.includes(b);
  }

  /**
   * Waar een bouwer bij een stuk tunnel kan staan (sinds 0.50.0): het uiteinde dat al begaanbaar is (het gras bij de
   * ingang, of een stuk tunnel dat al af is), een stukje ervoor. Null als hij er nog niet bij kan (de stukken ervoor
   * zijn nog niet uitgegraven). Een ander bouwwerk: zijn midden.
   */
  graafPlek(b: Bouwwerk, bij?: Punt): Punt | null {
    if (b.soort !== 'tunnel') return { x: b.x, y: b.y };
    const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const ux = (b.bx - b.ax) / lengte;
    const uy = (b.by - b.ay) / lengte;
    const plekken: Punt[] = [];
    // (Alleen een plek die je vanaf het kamp kunt bereiken: de overkant pas als er een weg naartoe is.)
    for (const [ex, ey, r] of [[b.ax, b.ay, -1], [b.bx, b.by, 1]]) {
      if (landschap.hard(ex + r * ux * 6, ey + r * uy * 6)) continue;
      const p = { x: ex + r * ux * 14, y: ey + r * uy * 14 };
      if (landschap.bereikbaar(p.x, p.y)) plekken.push(p);
    }
    if (plekken.length === 0) return null;
    if (!bij || plekken.length === 1) return plekken[0];
    const d = (p: Punt) => (p.x - bij.x) ** 2 + (p.y - bij.y) ** 2;
    return d(plekken[0]) <= d(plekken[1]) ? plekken[0] : plekken[1];
  }

  /**
   * Een bouwer graaft `seconden` aan deze gracht of tunnel (sinds 0.50.0). Is alles gegraven (en ligt bij een tunnel ook
   * al het hout er), dan is het stuk af.
   */
  graaf(b: Bouwwerk, seconden: number, van?: Punt): void {
    if (!this.moetGraven(b)) return;
    b.graaf = Math.min(b.graafNodig ?? 0, (b.graaf ?? 0) + seconden);
    geluid.speel('graven', van ?? { x: b.x, y: b.y });
    this.toonVoortgang(b);
    if ((b.graaf ?? 0) >= (b.graafNodig ?? 0)) this.misschienAf(b, { x: b.x, y: b.y });
  }

  /**
   * De ingangen van de tunnels (sinds 0.50.0): waar een stuk tunnel dat af is van het land de berg in gaat (of eruit
   * komt), een donker gat met een houten lijst. Alleen opnieuw als er aan de tunnels iets verandert.
   */
  private zetTunnelMonden(tunnels: readonly Bouwwerk[]): void {
    for (const m of this.tunnelMonden) m.destroy();
    this.tunnelMonden = [];
    for (const b of tunnels) {
      const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay);
      if (lengte < 1) continue;
      const ux = (b.bx - b.ax) / lengte;
      const uy = (b.by - b.ay) / lengte;
      let vorig = landschap.op(b.ax, b.ay) === BERG;
      for (let d = 4; d < lengte; d += 4) {
        const nu = landschap.op(b.ax + ux * d, b.ay + uy * d) === BERG;
        if (nu !== vorig) {
          // De berg in: de lijst kijkt naar buiten (tegen de richting van de tunnel in), en andersom.
          const hoek = nu ? Math.atan2(uy, ux) : Math.atan2(-uy, -ux);
          const x = b.ax + ux * (d - (nu ? 6 : 2));
          const y = b.ay + uy * (d - (nu ? 6 : 2));
          this.tunnelMonden.push(uiterlijk.tunnelMond(this.scene).setPosition(x, y).setRotation(hoek).setDepth(this.grondDiepte + 0.05));
        }
        vorig = nu;
      }
    }
  }

  /** Raakt dit stuk gracht een rivier, meer of beek (dan loopt het vol)? */
  private raaktWater(s: Vorm, half: number): boolean {
    return landschap.raaktWater(s.ax, s.ay, half) || landschap.raaktWater(s.bx, s.by, half) || landschap.raaktWater((s.ax + s.bx) / 2, (s.ay + s.by) / 2, half);
  }

  /**
   * Na een verandering aan grachten of tunnels (sinds 0.50.0): welke grachten een kanaal zijn (en hun plaatje), de droge
   * grachten op het rooster, en de kanalen en tunnels voor het landschap (alleen als die echt veranderden: dan rekent het
   * landschap uit wat bereikbaar is).
   */
  private werkGravenBij(): void {
    const half = instellingen.gracht.breedte / 2;
    const af = this.lijst.filter((b) => b.soort === 'gracht' && b.af);
    // (Twee grachten die elkaar raken, delen hun water: hun middenlijnen liggen dichter bij elkaar dan twee keer de halve breedte.)
    const nat = kanaalStukken(af, (s) => this.raaktWater(s, half), half * 2 - 4);
    af.forEach((b, i) => {
      if (!!b.kanaal === nat[i]) return;
      b.kanaal = nat[i];
      b.echt.setTexture(nat[i] ? uiterlijk.kanaalTextuur(this.scene) : uiterlijk.grachtTextuur(this.scene));
      this.zetNeer(b.echt, b);
      this.toonVoortgang(b);
    });
    this.droog = af.filter((b) => !b.kanaal);
    this.grachten.zet(this.droog, half);
    this.grachtBij.zet(this.droog, half + 40);
    const kanalen = af.filter((b) => b.kanaal);
    const ks = kanalen.map((b) => `${b.ax},${b.ay},${b.bx},${b.by}`).join('|');
    if (ks !== this.kanaalSleutel) {
      this.kanaalSleutel = ks;
      landschap.zetKanalen(kanalen, half);
    }
    const tunnels = this.lijst.filter((b) => b.soort === 'tunnel' && b.af);
    const ts = tunnels.map((b) => `${b.ax},${b.ay},${b.bx},${b.by}`).join('|');
    if (ts !== this.tunnelSleutel) {
      this.tunnelSleutel = ts;
      this.zetTunnelMonden(tunnels);
      landschap.zetTunnels(
        tunnels.map((b) => ({
          cx: (b.ax + b.bx) / 2,
          cy: (b.ay + b.by) / 2,
          hoek: Math.atan2(b.by - b.ay, b.bx - b.ax),
          halfLang: Math.hypot(b.bx - b.ax, b.by - b.ay) / 2,
          halfBreed: instellingen.tunnel.breedte / 2,
        })),
      );
    }
    this.graafKenmerk++;
    this.graafVeranderd();
  }

  /** Staat (x, y) op een weg die af is? */
  opWeg(x: number, y: number): boolean {
    return this.wegen.opWeg(x, y);
  }

  /** De wegen opnieuw op het rooster zetten (alleen als er een stuk weg af komt of weggaat). */
  private werkWegenBij(): void {
    this.wegen.zet(
      this.lijst.filter((b) => b.soort === 'straat' && b.af),
      instellingen.straat.breedte / 2,
    );
  }

  /** Alle lappen in alle opslagplaatsen samen (sinds 0.23.0). */
  get lappenInOpslag(): number {
    let n = 0;
    for (const b of this.lijst) if (b.soort === 'opslag' && b.af) n += b.lapVoorraad ?? 0;
    return n;
  }

  /** De opslag (af) die het dichtst bij p ligt, of null. */
  dichtsteOpslag(p: Punt, metLappen = false): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.lijst) {
      if (b.soort !== 'opslag' || !b.af || (metLappen && !(b.lapVoorraad ?? 0))) continue;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Lappen uit de opslag halen (eerst `eerst`, dan de dichtstbijzijnde). Geeft hoeveel er waren. */
  neemLappenUitOpslag(aantal: number, p: Punt, eerst?: Bouwwerk): number {
    let nog = aantal;
    while (nog > 0) {
      const b = eerst && (eerst.lapVoorraad ?? 0) > 0 ? eerst : this.dichtsteOpslag(p, true);
      if (!b) break;
      const eruit = Math.min(nog, b.lapVoorraad ?? 0);
      b.lapVoorraad = (b.lapVoorraad ?? 0) - eruit;
      nog -= eruit;
      this.toonInhoud(b);
    }
    return aantal - nog;
  }

  /** De dichtstbijzijnde opslag die af is, binnen `bereik` van p; anders null. */
  /**
   * Een wapenkamer die af is (de eerste), of null. Sinds 0.23.0 mag je er meer bouwen: gebruik dit alleen om te kijken
   * óf er een is; voor wat erin ligt de functies hieronder (die tellen alle wapenkamers samen).
   */
  get wapenkamer(): Bouwwerk | null {
    return this.lijst.find((b) => b.soort === 'wapenkamer' && b.af) ?? null;
  }

  /** Alle wapenkamers die af zijn (sinds 0.23.0). */
  get wapenkamers(): Bouwwerk[] {
    return this.lijst.filter((b) => b.soort === 'wapenkamer' && b.af);
  }

  /** Zoveel ligt er van deze soort in één wapenkamer. */
  static inWapenkamer(b: Bouwwerk, wat: Wapenvoorraad): number {
    return wat === 'kogels' ? b.inhoud : wat === 'pistolen' ? (b.pistolen ?? 0) : wat === 'radios' ? (b.radios ?? 0) : (b.bijlen ?? 0);
  }

  /** Zoveel past er van deze soort in één wapenkamer (instellingen.wapenkamer.max). */
  static wapenkamerMax(wat: Wapenvoorraad): number {
    const m = instellingen.wapenkamer.max;
    // (Radio's tellen apart, met hetzelfde maximum als het gereedschap.)
    return wat === 'kogels' ? m.kogels : wat === 'pistolen' ? m.wapens : m.gereedschap;
  }

  private static zetInWapenkamer(b: Bouwwerk, wat: Wapenvoorraad, n: number): void {
    if (wat === 'kogels') b.inhoud = n;
    else if (wat === 'pistolen') b.pistolen = n;
    else if (wat === 'radios') b.radios = n;
    else b.bijlen = n;
  }

  /** Alles van deze soort in alle wapenkamers samen. */
  inWapenkamers(wat: Wapenvoorraad): number {
    let n = 0;
    for (const b of this.wapenkamers) n += Bouwwerken.inWapenkamer(b, wat);
    return n;
  }

  /** De wapenkamers, de dichtstbijzijnde (bij p) eerst. */
  private wapenkamersBij(p?: Punt): Bouwwerk[] {
    const lijst = this.wapenkamers;
    if (p) lijst.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    return lijst;
  }

  /** De dichtstbijzijnde wapenkamer waar iets van deze soort in ligt (of null). */
  wapenkamerMet(wat: Wapenvoorraad, p?: Punt): Bouwwerk | null {
    return this.wapenkamersBij(p).find((b) => Bouwwerken.inWapenkamer(b, wat) > 0) ?? null;
  }

  /**
   * Iets in de wapenkamers leggen (sinds 0.23.0): eerst in `eerst` (de wapenkamer waar je bent) of de dichtstbijzijnde,
   * en is die vol, dan in de volgende. Geeft hoeveel er paste (wat niet past, houdt de gever). `altijd`: wat nergens
   * meer past, toch in de eerste (voor een wapen dat een bewaker terugbrengt: dat mag nooit verdwijnen).
   */
  legInWapenkamers(wat: Wapenvoorraad, aantal: number, p?: Punt, eerst?: Bouwwerk, altijd = false): number {
    const lijst = this.wapenkamersBij(p ?? eerst);
    if (eerst && lijst.includes(eerst)) lijst.splice(lijst.indexOf(eerst), 1), lijst.unshift(eerst);
    const max = Bouwwerken.wapenkamerMax(wat);
    let over = aantal;
    for (const b of lijst) {
      if (over <= 0) break;
      const nu = Bouwwerken.inWapenkamer(b, wat);
      const erin = Math.min(over, Math.max(0, max - nu));
      if (erin <= 0) continue;
      Bouwwerken.zetInWapenkamer(b, wat, nu + erin);
      over -= erin;
      this.toonInhoud(b);
    }
    if (altijd && over > 0 && lijst[0]) {
      Bouwwerken.zetInWapenkamer(lijst[0], wat, Bouwwerken.inWapenkamer(lijst[0], wat) + over);
      this.toonInhoud(lijst[0]);
      over = 0;
    }
    return aantal - over;
  }

  /** Iets uit de wapenkamers halen (de dichtstbijzijnde eerst). Geeft hoeveel er echt was. */
  neemUitWapenkamers(wat: Wapenvoorraad, aantal: number, p?: Punt, eerst?: Bouwwerk): number {
    const lijst = this.wapenkamersBij(p ?? eerst);
    if (eerst && lijst.includes(eerst)) lijst.splice(lijst.indexOf(eerst), 1), lijst.unshift(eerst);
    let nog = aantal;
    for (const b of lijst) {
      if (nog <= 0) break;
      const nu = Bouwwerken.inWapenkamer(b, wat);
      const eruit = Math.min(nog, nu);
      if (eruit <= 0) continue;
      Bouwwerken.zetInWapenkamer(b, wat, nu - eruit);
      nog -= eruit;
      this.toonInhoud(b);
    }
    return aantal - nog;
  }

  /** Hoeveel past er nog van deze soort in alle wapenkamers samen? */
  plekInWapenkamers(wat: Wapenvoorraad): number {
    const max = Bouwwerken.wapenkamerMax(wat);
    let n = 0;
    for (const b of this.wapenkamers) n += Math.max(0, max - Bouwwerken.inWapenkamer(b, wat));
    return n;
  }

  /** De taakgebouwen van deze soort die af zijn (sinds 0.21.0). */
  taakgebouwen(soort?: TaakSoort): Bouwwerk[] {
    return this.lijst.filter((b) => b.af && (soort ? b.soort === soort : isTaak(b.soort)));
  }

  /** Het taakgebouw (af) bij p, binnen bereik; anders null (om erop te tikken). */
  taakgebouwBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      if (!b.af || !isTaak(b.soort)) continue;
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** De wapenkamer (af) bij p, binnen bereik; anders null (om erop te tikken; sinds 0.23.0). */
  wapenkamerBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.wapenkamers) {
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Een taakgebouw (of de wapenkamer) is weggehaald (sinds 0.21.0): SpelScene laat de werkers los. */
  gebouwWeg: (b: Bouwwerk) => void = () => {};
  /**
   * Zombies sloegen een gebouw kapot (sinds 0.54.0, deel A). SpelScene haalt eruit wat erin lag (het hout en de steen van
   * een opslag liggen dan al op de grond) en meldt het. Er blijft een lege tekening staan.
   */
  gebouwKapot: (b: Bouwwerk) => void = () => {};
  /** Een tekening van een tent of hut is weggehaald (sinds 0.54.0): hoorde er een kapotte tent bij, dan is die nu ook weg. */
  tentTekeningWeg: (x: number, y: number) => void = () => {};

  /**
   * De omroepmast betalen (sinds 0.32.0): een radio (bij de held of uit een wapenkamer) en `schroot` schroot. Geeft false
   * als dat er niet is. SpelScene vult dit in (die kent het schroot). Sinds 0.48.0 ook voor het radiostation.
   */
  betaalMast: (schroot: number) => boolean = () => false;

  /** Het radiostation (af of als tekening), of null (sinds 0.48.0, deel H). Er is er hooguit één. */
  get radiostation(): Bouwwerk | null {
    return this.lijst.find((b) => b.soort === 'radiostation') ?? null;
  }

  /** Staat er een radiostation dat af is? Dan komen er vaker mensen naar het vuur. */
  get radiostationAf(): boolean {
    return !!this.radiostation?.af;
  }

  /** Het radiostation als het af is en bij p staat (binnen bereik), om erop te tikken. */
  /** De munitiekist (af) het dichtst bij p, binnen `bereik` (sinds 0.51.0; om erop te tikken), of null. */
  kistBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.kisten) {
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  radiostationBij(p: Punt, bereik: number): Bouwwerk | null {
    const b = this.radiostation;
    return b && b.af && this.afstandTot(b, p) <= bereik ? b : null;
  }

  /** De omroepmast (af of als tekening), of null. Er is er hooguit één. */
  get omroepmast(): Bouwwerk | null {
    return this.lijst.find((b) => b.soort === 'omroepmast') ?? null;
  }

  /** De omroepmast als hij af is en bij p staat (binnen bereik), om erop te tikken. */
  omroepmastBij(p: Punt, bereik: number): Bouwwerk | null {
    const b = this.omroepmast;
    return b && b.af && this.afstandTot(b, p) <= bereik ? b : null;
  }

  /** Staat er al een wapenkamer (af of als tekening)? (Sinds 0.23.0 mag je er meer bouwen; nog voor het testmenu.) */
  get wapenkamerGepland(): boolean {
    return this.lijst.some((b) => b.soort === 'wapenkamer');
  }

  /** Kogels in de wapenkamer, of lappen in de opslag (sinds 0.28.0), erbij of eraf: bordje en stapels bijwerken. */
  toonInhoud(b: Bouwwerk): void {
    this.toonVoortgang(b);
  }

  opslagBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.opslagen) {
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  // ---------------------------------------------------------------- tekenen (plannen)

  /** De uiteinden van alle muren (gepland of af): punten waar maar één stuk muur aan vastzit. */
  uiteinden(): Punt[] {
    const tel = new Map<string, { x: number; y: number; n: number }>();
    for (const b of this.lijst) {
      if (b.soort !== 'muur') continue;
      for (const [x, y] of [[b.ax, b.ay], [b.bx, b.by]]) {
        const k = puntSleutel(x, y);
        const p = tel.get(k) ?? { x, y, n: 0 };
        p.n++;
        tel.set(k, p);
      }
    }
    return [...tel.values()].filter((p) => p.n === 1).map(({ x, y }) => ({ x, y }));
  }

  /** Het uiteinde van een muur binnen `bereik` van p (het dichtstbijzijnde), of null. */
  private uiteindeBij(uiteinden: readonly Punt[], p: Punt, bereik: number, behalve?: Punt): Punt | null {
    let beste: Punt | null = null;
    let afstand = bereik;
    for (const u of uiteinden) {
      if (behalve && u.x === behalve.x && u.y === behalve.y) continue;
      const d = Math.sqrt((u.x - p.x) ** 2 + (u.y - p.y) ** 2);
      if (d <= afstand) {
        afstand = d;
        beste = u;
      }
    }
    return beste;
  }

  /**
   * T-splitsing (sinds 0.11.0): het punt op een bestaande muur (gepland of af) het dichtst bij p, binnen `bereik`.
   * Ligt dat punt vlak bij de knik tussen twee stukken, dan precies op die knik (zo sluit hij daar netjes aan).
   */
  private opMuurBij(p: Punt, bereik: number): Punt | null {
    let beste: Punt | null = null;
    let afstand = bereik;
    let stuk: Bouwwerk | null = null;
    for (const b of this.lijst) {
      if (b.soort !== 'muur') continue;
      const t = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by);
      if (t.d <= afstand) {
        afstand = t.d;
        beste = { x: t.x, y: t.y };
        stuk = b;
      }
    }
    if (!beste || !stuk) return null;
    const dikte = instellingen.muur.dikte;
    if (Math.hypot(beste.x - stuk.ax, beste.y - stuk.ay) < dikte * 1.5) return { x: stuk.ax, y: stuk.ay };
    if (Math.hypot(beste.x - stuk.bx, beste.y - stuk.by) < dikte * 1.5) return { x: stuk.bx, y: stuk.by };
    return beste;
  }

  /**
   * Een vloeiende muur uit het spoor van je duim (plekken op de kaart):
   * 1. Begint of eindigt het spoor vlak bij (`aansluiten` beeldpunten op de kaart) het uiteinde van een muur, dan
   *    begint of eindigt de muur precies daar.
   * 2. Het spoor wordt uitgemiddeld over instellingen.muur.gladStraal: geen bibberlijn en geen scherpe hoekjes.
   * 3. Daarna in gelijke stukken verdeeld van ongeveer één vakje (zonder lengtegrens).
   * Begint of eindigt het spoor niet bij een uiteinde maar wel vlak bij een muur, dan sluit hij met een T-splitsing
   * tegen die muur aan.
   * Geeft de stukken (misschien geen, als het spoor te kort is).
   */
  muurUitSpoor(spoor: readonly Punt[], aansluiten: number): Vorm[] {
    if (spoor.length < 2) return [];
    let punten = spoor.map((p) => ({ ...p }));
    const uiteinden = this.uiteinden();
    const begin = this.uiteindeBij(uiteinden, punten[0], aansluiten) ?? this.opMuurBij(punten[0], aansluiten);
    if (begin) punten[0] = { ...begin };
    // Trek je over een muur heen, dan stopt de nieuwe muur daar (een T-splitsing, sinds 0.12.0). Het eerste
    // stukje bij het begin telt niet (daar mag hij al op een muur beginnen).
    const muren = this.lijst.filter((b) => b.soort === 'muur');
    let gelopen = 0;
    zoek: for (let i = 1; i < punten.length; i++) {
      const p = punten[i - 1];
      const q = punten[i];
      const stap = Math.hypot(q.x - p.x, q.y - p.y);
      for (const o of muren) {
        const raak = snijpunt(p, q, o);
        if (!raak || gelopen + raak.t * stap < instellingen.muur.dikte) continue;
        punten = [...punten.slice(0, i), { x: raak.x, y: raak.y }];
        break zoek;
      }
      gelopen += stap;
    }
    const eind = this.uiteindeBij(uiteinden, punten[punten.length - 1], aansluiten, begin ?? undefined) ?? this.opMuurBij(punten[punten.length - 1], aansluiten);
    if (eind) punten[punten.length - 1] = { ...eind };
    // Begint of eindigt hij vlak bij een berg of de rivier (en niet op een muur), dan loopt hij er een stukje in
    // door: zo zit er geen gat tussen muur en berg (sinds 0.26.0).
    if (!begin) {
      const p = this.inLandschapGraven(punten[0], punten[Math.min(1, punten.length - 1)], aansluiten);
      if (p) punten[0] = p;
    }
    if (!eind) {
      const n = punten.length - 1;
      const p = this.inLandschapGraven(punten[n], punten[Math.max(0, n - 1)], aansluiten);
      if (p) punten[n] = p;
    }
    return this.stukkenLangs(punten);
  }

  /**
   * Een weg uit het spoor van je vinger (sinds 0.49.0, deel I): zoals een muur, in stukken van ongeveer één vakje en glad
   * gestreken. Begint of eindigt hij vlak bij het losse uiteinde van een andere weg, dan sluit hij daar aan. (Geen
   * T-splitsing en niet een stukje de berg in, zoals bij een muur: een weg houdt niemand tegen.)
   */
  straatUitSpoor(spoor: readonly Punt[], aansluiten: number): Vorm[] {
    if (spoor.length < 2) return [];
    const punten = spoor.map((p) => ({ ...p }));
    const uiteinden = this.losseUiteinden('straat');
    const begin = this.uiteindeBij(uiteinden, punten[0], aansluiten);
    if (begin) punten[0] = { ...begin };
    const n = punten.length - 1;
    const eind = this.uiteindeBij(uiteinden, punten[n], aansluiten, begin ?? undefined);
    if (eind) punten[n] = { ...eind };
    return this.stukkenLangs(punten);
  }

  /** De losse uiteinden van alle stukken van deze soort (waar maar één stuk ophoudt): daar sluit een nieuw stuk op aan. */
  private losseUiteinden(soort: 'straat' | 'gracht'): Punt[] {
    const tel = new Map<string, { x: number; y: number; n: number }>();
    for (const b of this.lijst) {
      if (b.soort !== soort) continue;
      for (const [x, y] of [[b.ax, b.ay], [b.bx, b.by]]) {
        const k = puntSleutel(x, y);
        const p = tel.get(k) ?? { x, y, n: 0 };
        p.n++;
        tel.set(k, p);
      }
    }
    return [...tel.values()].filter((p) => p.n === 1).map(({ x, y }) => ({ x, y }));
  }

  // ---------------------------------------------------------------- grachten en tunnels (sinds 0.50.0, extra deel B)

  /**
   * Een gracht uit het spoor van je vinger: zoals een weg (stukken van ongeveer één vakje, glad gestreken; aansluiten op
   * het losse uiteinde van een andere gracht). Begint of eindigt hij vlak bij het water, dan loopt hij er een stukje in
   * door: zo raakt hij het water en loopt hij vol (een kanaal).
   */
  grachtUitSpoor(spoor: readonly Punt[], aansluiten: number): Vorm[] {
    if (spoor.length < 2) return [];
    const punten = spoor.map((p) => ({ ...p }));
    const uiteinden = this.losseUiteinden('gracht');
    const begin = this.uiteindeBij(uiteinden, punten[0], aansluiten);
    if (begin) punten[0] = { ...begin };
    const n = punten.length - 1;
    const eind = this.uiteindeBij(uiteinden, punten[n], aansluiten, begin ?? undefined);
    if (eind) punten[n] = { ...eind };
    if (!begin) punten[0] = this.naarWater(punten[0], punten[Math.min(1, n)], aansluiten);
    if (!eind) punten[n] = this.naarWater(punten[n], punten[Math.max(0, n - 1)], aansluiten);
    return this.stukkenLangs(punten);
  }

  /** Een uiteinde vlak bij het water (binnen `max`): net in het water (zodat de gracht het raakt). Anders gewoon p. */
  private naarWater(p: Punt, binnen: Punt, max: number): Punt {
    const w = landschap.dichtstbijWater(p.x, p.y, max);
    if (!w || (w.x === p.x && w.y === p.y)) return p;
    const dx = w.x - binnen.x;
    const dy = w.y - binnen.y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: w.x + (dx / l) * 6, y: w.y + (dy / l) * 6 };
  }

  /** Kan elk van deze stukken gracht hier? */
  kanGrachten(stukken: readonly Vorm[]): boolean[] {
    return stukken.map((s) => this.grachtPast(s));
  }

  /** Zo breed (de helft) is dit lijnvormige bouwwerk: een muur, weg, gracht of tunnel. */
  private halfVan(b: Bouwwerk): number {
    if (b.soort === 'straat') return instellingen.straat.breedte / 2;
    if (b.soort === 'gracht') return instellingen.gracht.breedte / 2;
    if (b.soort === 'tunnel') return instellingen.tunnel.breedte / 2;
    return instellingen.muur.dikte / 2;
  }

  /**
   * Past dit stuk gracht hier? Binnen de bouwgrens, niet door een berg, het water alleen met een uiteinde (daar loopt hij
   * vol), niet bij het vuur of op een boom, niet over een gebouw, muur, weg of tunnel, en niet bovenop een gracht die er
   * al ligt (aansluiten en kruisen mag). Onder een brug door mag wel.
   */
  private grachtPast(s: Vorm): boolean {
    const half = instellingen.gracht.breedte / 2;
    if (!this.kamp.binnenBouwgrens(s.ax, s.ay) || !this.kamp.binnenBouwgrens(s.bx, s.by)) return false;
    for (let i = 0; i <= 8; i++) {
      const x = s.ax + ((s.bx - s.ax) * i) / 8;
      const y = s.ay + ((s.by - s.ay) * i) / 8;
      if (landschap.op(x, y) === BERG) return false;
      if (i >= 3 && i <= 5 && landschap.raaktWater(x, y, half * 0.5)) return false;
    }
    if (totLijn(this.vuur.x, this.vuur.y, s.ax, s.ay, s.bx, s.by).d < instellingen.kampvuur.botsStraal + instellingen.bouwen.vuurAfstand + half) return false;
    if (this.opBoom((x, y) => totLijn(x, y, s.ax, s.ay, s.bx, s.by).d, half, s)) return false;
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2;
    for (const o of this.lijst) {
      if (o.soort === 'gracht') {
        if (totLijn(mx, my, o.ax, o.ay, o.bx, o.by).d < half) return false;
        continue;
      }
      if (o.soort === 'brug') continue;
      if (o.soort === 'muur' || o.soort === 'straat' || o.soort === 'tunnel') {
        if (lijnTotLijn(s, o) < half + this.halfVan(o) + 2) return false;
        continue;
      }
      if ((o.draai ? lijnTotGedraaid(s, o.draai) : lijnTotVlak(s, o)) < half + 2) return false;
    }
    for (const g of this.extraBezet()) if (lijnTotGedraaid(s, g) < half + 2) return false;
    return true;
  }

  /** Stukken gracht als tekening neerzetten (alleen de stukken die kunnen). Een gracht kost alleen tijd (graven). */
  plaatsGrachten(stukken: readonly Vorm[]): Bouwwerk[] {
    const kan = this.kanGrachten(stukken);
    const nieuw: Bouwwerk[] = [];
    this.stilGraven = true;
    stukken.forEach((s, i) => {
      if (!kan[i]) return;
      const b = this.maak('gracht', s, 0, levenVan({ soort: 'gracht' }));
      b.graafNodig = instellingen.gracht.graafSeconden;
      b.graaf = 0;
      nieuw.push(b);
      this.toonVoortgang(b);
      this.misschienMeteenAf(b);
    });
    this.stilGraven = false;
    if (nieuw.some((b) => b.af)) this.werkGravenBij();
    return nieuw;
  }

  /** Een tunnel uit het spoor van je vinger: een rechte lijn van het begin naar het eind, in stukken van ongeveer één vakje. */
  tunnelUitSpoor(spoor: readonly Punt[]): Vorm[] {
    if (spoor.length < 2) return [];
    const a = spoor[0];
    const b = spoor[spoor.length - 1];
    const n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / this.vakje);
    const lijst: Vorm[] = [];
    for (let i = 0; i < n; i++) {
      lijst.push({ ax: a.x + ((b.x - a.x) * i) / n, ay: a.y + ((b.y - a.y) * i) / n, bx: a.x + ((b.x - a.x) * (i + 1)) / n, by: a.y + ((b.y - a.y) * (i + 1)) / n });
    }
    return lijst;
  }

  /** Kan deze tunnel hier? Alle stukken samen zijn één rechte lijn: allemaal ja of allemaal nee. */
  kanTunnels(stukken: readonly Vorm[]): boolean[] {
    const kan = stukken.length > 0 && this.tunnelKan({ ax: stukken[0].ax, ay: stukken[0].ay, bx: stukken[stukken.length - 1].bx, by: stukken[stukken.length - 1].by });
    return stukken.map(() => kan);
  }

  /**
   * Past een tunnel van a naar b? Door een smal stuk berg (graven.ts), met één uiteinde binnen de bouwgrens (de kant van
   * het kamp; het andere mag aan de overkant liggen), binnen de kaart, en niet over een gebouw, muur, gracht of andere
   * tunnel. Een weg erdoor mag.
   */
  private tunnelKan(lijn: Vorm): boolean {
    const t = instellingen.tunnel;
    const half = t.breedte / 2;
    if (!this.kamp.binnenBouwgrens(lijn.ax, lijn.ay) && !this.kamp.binnenBouwgrens(lijn.bx, lijn.by)) return false;
    const rand = this.vakje;
    const kaartB = instellingen.kaart.vakjesBreed * this.vakje;
    const kaartH = instellingen.kaart.vakjesHoog * this.vakje;
    for (const [x, y] of [[lijn.ax, lijn.ay], [lijn.bx, lijn.by]]) if (x < rand || y < rand || x > kaartB - rand || y > kaartH - rand) return false;
    const m = meetTunnel({ x: lijn.ax, y: lijn.ay }, { x: lijn.bx, y: lijn.by }, (x, y) => landschap.op(x, y) === BERG, (x, y) => landschap.op(x, y) === RIVIER);
    if (!tunnelPast(m, t.minBerg, t.maxBerg)) return false;
    for (const o of this.lijst) {
      if (o.soort === 'straat') continue;
      if (o.soort === 'muur' || o.soort === 'gracht' || o.soort === 'tunnel') {
        if (lijnTotLijn(lijn, o) < half + this.halfVan(o) + 2) return false;
        continue;
      }
      if ((o.draai ? lijnTotGedraaid(lijn, o.draai) : lijnTotVlak(lijn, o)) < half + 2) return false;
    }
    for (const g of this.extraBezet()) if (lijnTotGedraaid(lijn, g) < half + 2) return false;
    return true;
  }

  /** Een tunnel als tekening neerzetten (alle stukken, of niets als hij hier niet kan). Elk stuk kost hout en graven. */
  plaatsTunnels(stukken: readonly Vorm[]): Bouwwerk[] {
    if (stukken.length === 0 || !this.kanTunnels(stukken)[0]) return [];
    const t = instellingen.tunnel;
    const nieuw: Bouwwerk[] = [];
    this.stilGraven = true;
    for (const s of stukken) {
      const b = this.maak('tunnel', s, t.houtPerStuk, levenVan({ soort: 'tunnel' }));
      b.graafNodig = t.graafSeconden;
      b.graaf = 0;
      nieuw.push(b);
      this.toonVoortgang(b);
      this.misschienMeteenAf(b);
    }
    this.stilGraven = false;
    if (nieuw.some((b) => b.af)) this.werkGravenBij();
    return nieuw;
  }

  /** Testmenu (sinds 0.50.0): een gracht van p naar q, meteen af. Geeft het aantal stukken. */
  testGracht(p: Punt, q: Punt): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    const n = this.plaatsGrachten(this.stukkenLangs([p, q])).length;
    this.directBouwen = direct;
    return n;
  }

  /** Testmenu (sinds 0.50.0): een tunnel van p naar q, meteen af. Geeft het aantal stukken (0 als hij daar niet kan). */
  testTunnel(p: Punt, q: Punt): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    const n = this.plaatsTunnels(this.tunnelUitSpoor([p, q])).length;
    this.directBouwen = direct;
    return n;
  }

  /**
   * Testmenu (sinds 0.50.0): een plek voor een tunnel vanaf het kamp: in elke richting vanaf het vuur de eerste berg; de
   * kortste die past (van net voor de berg tot net erachter). Null als er geen is.
   */
  tunnelPlek(): { a: Punt; b: Punt } | null {
    const v = this.vuur;
    let beste: { a: Punt; b: Punt } | null = null;
    let besteD = Infinity;
    for (let hoek = 0; hoek < 360; hoek += 5) {
      const ux = Math.cos((hoek * Math.PI) / 180);
      const uy = Math.sin((hoek * Math.PI) / 180);
      let begin = -1;
      let eind = -1;
      for (let r = 0; r < 1400; r += 8) {
        const s = landschap.op(v.x + ux * r, v.y + uy * r);
        if (s === RIVIER && begin < 0) break;
        if (s === BERG && begin < 0) begin = r;
        if (begin >= 0 && s !== BERG) {
          eind = r;
          break;
        }
      }
      if (begin < 0 || eind < 0) continue;
      const a = { x: v.x + ux * (begin - 40), y: v.y + uy * (begin - 40) };
      const b = { x: v.x + ux * (eind + 40), y: v.y + uy * (eind + 40) };
      const stukken = this.tunnelUitSpoor([a, b]);
      if (begin < besteD && stukken.length > 0 && this.kanTunnels(stukken)[0]) {
        besteD = begin;
        beste = { a, b };
      }
    }
    return beste;
  }

  /** Kan elk van deze stukken weg hier (sinds 0.49.0, deel I)? */
  kanStraten(stukken: readonly Vorm[]): boolean[] {
    return stukken.map((s) => this.straatPast(s));
  }

  /**
   * Past dit stuk weg hier? Binnen de bouwgrens (zoals een muur), op het land (niet door de rivier of een berg), niet
   * over het vuur, en niet bovenop een weg die er al ligt (kruisen mag). Over gebouwen en muren mag hij wel.
   */
  private straatPast(s: Vorm): boolean {
    const half = instellingen.straat.breedte / 2;
    if (!this.kamp.binnenBouwgrens(s.ax, s.ay) || !this.kamp.binnenBouwgrens(s.bx, s.by)) return false;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      if (landschap.raaktHard(s.ax + (s.bx - s.ax) * t, s.ay + (s.by - s.ay) * t, half * 0.5)) return false;
    }
    if (totLijn(this.vuur.x, this.vuur.y, s.ax, s.ay, s.bx, s.by).d < instellingen.kampvuur.botsStraal + half) return false;
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2;
    for (const o of this.lijst) if (o.soort === 'straat' && totLijn(mx, my, o.ax, o.ay, o.bx, o.by).d < half) return false;
    // Niet over een gracht (sinds 0.50.0: daar moet een brug overheen). Door een tunnel mag wel.
    for (const o of this.lijst) if (o.soort === 'gracht' && lijnTotLijn(s, o) < half + this.halfVan(o)) return false;
    return true;
  }

  /** Stukken weg als bouwtekening neerzetten (alleen de stukken die kunnen). Een stuk weg kost alleen steen. */
  plaatsStraten(stukken: readonly Vorm[]): Bouwwerk[] {
    const kan = this.kanStraten(stukken);
    const nieuw: Bouwwerk[] = [];
    stukken.forEach((s, i) => {
      if (!kan[i]) return;
      const b = this.maak('straat', s, 0, levenVan({ soort: 'straat' }));
      b.steenNodig = instellingen.straat.steen;
      b.steen = 0;
      nieuw.push(b);
      this.toonVoortgang(b);
      this.misschienMeteenAf(b);
    });
    return nieuw;
  }

  /** Testmenu (sinds 0.49.0, deel I): een rechte weg van p naar q, meteen af en gratis. Geeft het aantal stukken. */
  testStraat(p: Punt, q: Punt): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    const n = this.plaatsStraten(this.stukkenLangs([p, q])).length;
    this.directBouwen = direct;
    return n;
  }

  /** Een lijn (punten) glad gestreken, in gelijke stukken van ongeveer één vakje (voor een muur en een weg). */
  private stukkenLangs(punten: readonly Punt[]): Vorm[] {
    const { gladStraal } = instellingen.muur;
    // Gladstrijken: eerst punten op gelijke afstand, dan elk punt het gemiddelde van zijn buren. Bij het begin en
    // eind wordt het venster kleiner, zodat de uiteinden op hun plek blijven.
    const STAP = 8;
    let lijn = opGelijkeAfstand(punten, STAP);
    const venster = Math.max(1, Math.round(gladStraal / STAP));
    for (let ronde = 0; ronde < 2; ronde++) {
      const glad = lijn.map((p) => ({ ...p }));
      for (let i = 1; i < lijn.length - 1; i++) {
        const w = Math.min(venster, i, lijn.length - 1 - i);
        let sx = 0;
        let sy = 0;
        for (let j = i - w; j <= i + w; j++) {
          sx += lijn[j].x;
          sy += lijn[j].y;
        }
        glad[i] = { x: sx / (2 * w + 1), y: sy / (2 * w + 1) };
      }
      lijn = glad;
    }
    // In gelijke stukken van ongeveer één vakje verdelen. Geen lengtegrens (sinds 0.11.0): het is nog maar een
    // tekening; hout gaat er pas af bij het bouwen.
    const lengte = lengteVan(lijn);
    let stukken = Math.round(lengte / this.vakje);
    if (stukken === 0 && lengte >= this.vakje * 0.5) stukken = 1;
    if (stukken === 0) return [];
    const hoeken = opGelijkeAfstand(lijn, lengte / stukken).slice(0, stukken + 1);
    hoeken[stukken] = { ...lijn[lijn.length - 1] };
    // Geen scherpe hoekjes: knikt de muur ergens meer dan instellingen.muur.maxKnik, schuif dat hoekpunt dan een
    // stukje naar het midden van zijn buren (een paar rondes). Begin en eind blijven op hun plek.
    const maxKnik = Phaser.Math.DegToRad(instellingen.muur.maxKnik);
    for (let ronde = 0; ronde < 40; ronde++) {
      let scherp = false;
      for (let i = 1; i < stukken; i++) {
        const a = hoeken[i - 1];
        const p = hoeken[i];
        const c = hoeken[i + 1];
        const knik = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(c.y - p.y, c.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x)));
        if (knik <= maxKnik) continue;
        scherp = true;
        p.x += ((a.x + c.x) / 2 - p.x) * 0.3;
        p.y += ((a.y + c.y) / 2 - p.y) * 0.3;
      }
      if (!scherp) break;
    }
    const lijst: Vorm[] = [];
    for (let i = 0; i < stukken; i++) lijst.push({ ax: hoeken[i].x, ay: hoeken[i].y, bx: hoeken[i + 1].x, by: hoeken[i + 1].y });
    return lijst;
  }

  /** Kan elk van deze stukken muur hier? (In volgorde. Een dichte ring mag sinds 0.12.0.) */
  kanMuren(stukken: readonly Vorm[]): boolean[] {
    const nieuw: Vorm[] = [];
    return stukken.map((s) => {
      const kan = this.muurPast(s, nieuw);
      if (kan) nieuw.push(s);
      return kan;
    });
  }

  /**
   * Past dit stuk muur hier? Binnen de bouwgrens, niet op een boom, het vuur of de opslag, en niet door of tegen een
   * andere muur (ook niet een eerder stuk van dezelfde muur). Aansluiten mag: op een uiteinde of tegen het midden
   * van een muur (T-splitsing), in elke hoek, zolang de twee muren daar niet bijna op elkaar liggen (minHoek).
   * Stukken vlak bij zo'n knooppunt mogen dichterbij komen dan normaal (de paal op het knooppunt dekt dat af).
   */
  private muurPast(s: Vorm, ookNieuw: readonly Vorm[]): boolean {
    const { vuurAfstand } = instellingen.bouwen;
    const { dikte, minHoek } = instellingen.muur;
    const half = dikte / 2;
    if (!this.kamp.binnenBouwgrens(s.ax, s.ay) || !this.kamp.binnenBouwgrens(s.bx, s.by)) return false;
    if (this.muurInLandschap(s)) return false;
    if (totLijn(this.vuur.x, this.vuur.y, s.ax, s.ay, s.bx, s.by).d < instellingen.kampvuur.botsStraal + vuurAfstand + half) return false;
    if (this.opBoom((x, y) => totLijn(x, y, s.ax, s.ay, s.bx, s.by).d, half, s)) return false;
    const sa = puntSleutel(s.ax, s.ay);
    const sb = puntSleutel(s.bx, s.by);
    const kleinsteHoek = Phaser.Math.DegToRad(minHoek);
    const ruimte = (s2: Vorm) => Math.min(s2.ax, s2.bx) - dikte * 2;
    // De uiteinden van s die op een muur aansluiten (knooppunten).
    const alleMuren = [...this.lijst.filter((b) => b.soort === 'muur'), ...ookNieuw];
    const raakt = (x: number, y: number, o: Vorm) => {
      const k = puntSleutel(x, y);
      return k === puntSleutel(o.ax, o.ay) || k === puntSleutel(o.bx, o.by) || opMidden(x, y, o);
    };
    const knopen: [number, number, number, number][] = [];
    if (alleMuren.some((o) => raakt(s.ax, s.ay, o))) knopen.push([s.ax, s.ay, s.bx, s.by]);
    if (alleMuren.some((o) => raakt(s.bx, s.by, o))) knopen.push([s.bx, s.by, s.ax, s.ay]);
    const passen = (o: Vorm): boolean => {
      // Snel overslaan als ze ver uit elkaar liggen.
      if (Math.max(o.ax, o.bx) < ruimte(s) || Math.max(s.ax, s.bx) < ruimte(o)) return true;
      if (Math.max(o.ay, o.by) < Math.min(s.ay, s.by) - dikte * 2 || Math.max(s.ay, s.by) < Math.min(o.ay, o.by) - dikte * 2) return true;
      const oa = puntSleutel(o.ax, o.ay);
      const ob = puntSleutel(o.bx, o.by);
      if ((sa === oa && sb === ob) || (sa === ob && sb === oa)) return false;
      if (snijden(s, o)) return false;
      // Sluit s hier aan op o? Dan alleen de hoek: niet bijna op elkaar.
      for (const [px, py, qx, qy] of knopen) {
        if (!raakt(px, py, o)) continue;
        const k = puntSleutel(px, py);
        const richtingen: [number, number][] = k === oa ? [[o.bx, o.by]] : k === ob ? [[o.ax, o.ay]] : [[o.ax, o.ay], [o.bx, o.by]];
        const hoekS = Math.atan2(qy - py, qx - px);
        for (const [rx, ry] of richtingen) {
          if (Math.abs(Phaser.Math.Angle.Wrap(hoekS - Math.atan2(ry - py, rx - px))) < kleinsteHoek) return false;
        }
        return true;
      }
      // Een muur die ook bij dat knooppunt ligt (zonder het te raken): niet over elkaar heen, maar wel dichtbij.
      const afstand = lijnTotLijn(s, o);
      if (afstand >= dikte) return true;
      const bijKnoop = knopen.some(([px, py]) => totLijn(px, py, o.ax, o.ay, o.bx, o.by).d < dikte * 2.5);
      return bijKnoop && afstand >= half + 1;
    };
    for (const o of this.lijst) {
      // Niet over een gracht of tunnel (sinds 0.50.0; die zijn een lijn met een breedte).
      if (isGraaf(o.soort)) {
        if (lijnTotLijn(s, o) < half + this.halfVan(o) + 2) return false;
        continue;
      }
      if (o.soort !== 'muur') {
        // Niet door of tegen de opslag (of een tent-tekening) aan.
        if ((o.draai ? lijnTotGedraaid(s, o.draai) : lijnTotVlak(s, o)) < half + 2) return false;
        continue;
      }
      if (!passen(o)) return false;
    }
    for (const o of ookNieuw) if (!passen(o)) return false;
    for (const g of this.extraBezet()) if (lijnTotGedraaid(s, g) < half + 2) return false;
    return true;
  }

  /**
   * Een uiteinde van een muur vlak bij een berg of de rivier: het punt net in de berg of het water (instellingen.
   * landschap.muurDiepte voorbij de rand), of null als er geen berg of water binnen `max` is. `binnen` is het
   * volgende punt van de muur (de kant waar de muur vandaan komt).
   */
  private inLandschapGraven(p: Punt, binnen: Punt, max: number): Punt | null {
    const diepte = instellingen.landschap.muurDiepte;
    let ux = p.x - binnen.x;
    let uy = p.y - binnen.y;
    const l = Math.hypot(ux, uy) || 1;
    ux /= l;
    uy /= l;
    if (landschap.hard(p.x, p.y)) {
      // Al in de berg: terug naar de rand, en dan precies `diepte` erin.
      let x = p.x;
      let y = p.y;
      for (let i = 0; i < 100 && landschap.hard(x, y); i++) {
        x -= ux * 2;
        y -= uy * 2;
      }
      return { x: x + ux * diepte, y: y + uy * diepte };
    }
    const h = landschap.dichtstbijHard(p.x, p.y, max);
    if (!h) return null;
    const hx = h.x - p.x;
    const hy = h.y - p.y;
    const hl = Math.hypot(hx, hy);
    if (hl < 0.001) return { x: p.x + ux * diepte, y: p.y + uy * diepte };
    return { x: h.x + (hx / hl) * diepte, y: h.y + (hy / hl) * diepte };
  }

  /**
   * Ligt dit stuk muur (met zijn dikte) in de rivier of op een berg (sinds 0.26.0)? Een uiteinde mag een klein stukje
   * in een berg of het water lopen (zo sluit de muur er zonder gat op aan), maar niet dieper.
   */
  private muurInLandschap(s: Vorm): boolean {
    const half = instellingen.muur.dikte / 2;
    const lengte = Math.hypot(s.bx - s.ax, s.by - s.ay);
    if (lengte < 0.001) return landschap.raaktHard(s.ax, s.ay, half);
    const ux = (s.bx - s.ax) / lengte;
    const uy = (s.by - s.ay) / lengte;
    // Hoe ver vanaf een uiteinde dat in de berg ligt, niet gekeken wordt.
    const vrij = instellingen.landschap.muurDiepte + half + 2;
    let vrijA = 0;
    let vrijB = 0;
    if (landschap.raaktHard(s.ax, s.ay, half)) {
      // Net buiten het stukje dat in de berg mag: daar moet het vrij zijn (anders ligt hij er te diep in).
      if (lengte <= vrij || landschap.raaktHard(s.ax + ux * vrij, s.ay + uy * vrij, half)) return true;
      vrijA = vrij;
    }
    if (landschap.raaktHard(s.bx, s.by, half)) {
      if (lengte <= vrij || landschap.raaktHard(s.bx - ux * vrij, s.by - uy * vrij, half)) return true;
      vrijB = vrij;
    }
    const stappen = Math.max(1, Math.ceil(lengte / 8));
    for (let i = 0; i <= stappen; i++) {
      const d = (i / stappen) * lengte;
      if (d < vrijA || d > lengte - vrijB) continue;
      if (landschap.raaktHard(s.ax + ux * d, s.ay + uy * d, half)) return true;
    }
    return false;
  }

  /**
   * Past een brug hier (sinds 0.26.0)? Beide uiteinden op het droge, ergens ertussen water, en nergens een berg. Om de
   * 12 beeldpunten gekeken.
   */
  private brugPast(g: Gedraaid): boolean {
    const stap = 12;
    const nx = Math.max(1, Math.ceil((g.lbx - g.lax) / stap));
    const ny = Math.max(1, Math.ceil((g.lby - g.lay) / stap));
    let water = false;
    for (let i = 0; i <= nx; i++) {
      const lx = g.lax + ((g.lbx - g.lax) * i) / nx;
      // De uiteinden (het eerste en laatste stukje van de brug): droog.
      const eind = lx - g.lax < 20 || g.lbx - lx < 20;
      for (let j = 0; j <= ny; j++) {
        const p = wereld(lx, g.lay + ((g.lby - g.lay) * j) / ny, g);
        const s = landschap.op(p.x, p.y);
        if (s === BERG) return false;
        // (Sinds 0.50.0 ook over een gracht: een kanaal is water, een droge gracht of een tekening telt ook.)
        if (s === RIVIER || this.grachtOnder(p.x, p.y)) {
          if (eind) return false;
          water = true;
        }
      }
    }
    return water;
  }

  /** Ligt (x, y) in een gracht (ook een tekening of een kanaal; sinds 0.50.0)? */
  private grachtOnder(x: number, y: number): boolean {
    const half = instellingen.gracht.breedte / 2;
    for (const o of this.lijst) if (o.soort === 'gracht' && totLijn(x, y, o.ax, o.ay, o.bx, o.by).d < half) return true;
    return false;
  }

  /** De bruggen die af zijn, voor het landschap (wie er overheen kan). */
  private brugSleutel = '';
  private werkBruggenBij(): void {
    const bruggen = this.lijst.filter((b) => b.soort === 'brug' && b.af && b.draai);
    const sleutel = bruggen.map((b) => `${b.draai?.cx},${b.draai?.cy},${b.draai?.hoek}`).join('|');
    if (sleutel === this.brugSleutel) return;
    this.brugSleutel = sleutel;
    landschap.zetBruggen(
      bruggen.map((b) => {
        const d = b.draai as Gedraaid;
        return { cx: d.cx, cy: d.cy, hoek: d.hoek, halfLang: (d.lbx - d.lax) / 2, halfBreed: (d.lby - d.lay) / 2 };
      }),
    );
    this.bruggenVeranderd();
  }

  /** Er is een brug bij gekomen, kapot gegaan of weggehaald (de scène rekent routes en binnenkant opnieuw uit). */
  bruggenVeranderd: () => void = () => {};

  /** De brug die af is waar (x, y) op ligt, of null. */
  brugOp(x: number, y: number): Bouwwerk | null {
    for (const b of this.lijst) if (b.soort === 'brug' && b.af && b.draai && totGedraaid(x, y, b.draai) <= 0) return b;
    return null;
  }

  /** Ligt dit gebouw (gedraaid) ergens in de rivier of op een berg (sinds 0.26.0)? Om de 12 beeldpunten gekeken. */
  private gebouwInLandschap(g: Gedraaid): boolean {
    const stap = 12;
    const nx = Math.max(1, Math.ceil((g.lbx - g.lax) / stap));
    const ny = Math.max(1, Math.ceil((g.lby - g.lay) / stap));
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= ny; j++) {
        const p = wereld(g.lax + ((g.lbx - g.lax) * i) / nx, g.lay + ((g.lby - g.lay) * j) / ny, g);
        if (landschap.hard(p.x, p.y)) return true;
      }
    }
    return false;
  }

  /** Staat er een boom (die niet omgehakt is) binnen `marge` van de vorm? `afstand` meet tot de vorm. */
  private opBoom(afstand: (x: number, y: number) => number, marge: number, vak: Vorm): boolean {
    const grens = instellingen.bouwen.boomAfstand + marge;
    const links = Math.min(vak.ax, vak.bx) - grens;
    const rechts = Math.max(vak.ax, vak.bx) + grens;
    const boven = Math.min(vak.ay, vak.by) - grens;
    const onder = Math.max(vak.ay, vak.by) + grens;
    // Alleen de bomen in de buurt bekijken (de bakjes van het bos), niet alle bomen van de kaart.
    let raak = false;
    const mx = (links + rechts) / 2;
    const my = (boven + onder) / 2;
    this.bos.rondom(mx, my, Math.max(rechts - links, onder - boven) / 2, (boom) => {
      if (boom.staat === 'weg' || boom.x < links || boom.x > rechts || boom.y < boven || boom.y > onder) return;
      if (afstand(boom.x, boom.y) < grens) raak = true;
      return raak;
    });
    return raak;
  }

  /** De opslag als vlak, met rasterpunt (gx, gy) in het midden. */
  opslagVorm(gx: number, gy: number): Vorm {
    return this.gebouwVorm('opslag', gx, gy);
  }

  /**
   * De rechthoek van een gebouw op rasterpunt (gx, gy). De opslag: een vierkant met het midden daar. Een tent: de
   * tent zelf met het midden daar, plus rechts de strook vóór de ingang (daar komt niets anders te staan).
   */
  gebouwVorm(soort: GebouwSoort, gx: number, gy: number, hoek = 0): Vorm {
    return omhulsel(this.gebouwDraai(soort, gx, gy, hoek));
  }

  /**
   * Het gebouw op rasterpunt (gx, gy), gedraaid over `hoek` (sinds 0.14.0, in elke hoek). Het draaipunt is het midden
   * van het gebouw zelf; bij een tent draait de strook vóór de ingang mee (de ingang is de rechterkant als hoek 0).
   */
  gebouwDraai(soort: GebouwSoort, gx: number, gy: number, hoek = 0): Gedraaid {
    const cx = gx * this.vakje;
    const cy = gy * this.vakje;
    if (soort === 'fakkel' || soort === 'munitiekist' || soort === 'val') {
      const h = (soort === 'fakkel' ? instellingen.fakkel.maat : soort === 'val' ? instellingen.val.maat : instellingen.munitiekist.maat) / 2;
      return { cx, cy, hoek, lax: -h, lay: -h, lbx: h, lby: h };
    }
    if (soort === 'brug') {
      const { lengte, breedte } = instellingen.brug;
      return { cx, cy, hoek, lax: -lengte / 2, lay: -breedte / 2, lbx: lengte / 2, lby: breedte / 2 };
    }
    // Sinds 0.28.0 staan de maten op één plek (gebouwMaten): diep naar de ingang (x), breed langs de voorkant (y). Rechts
    // de vrije strook vóór de ingang (de opslag heeft er geen: daar loop je doorheen).
    const { diep, breed } = maatVan(soort);
    return { cx, cy, hoek, lax: -diep / 2, lay: -breed / 2, lbx: diep / 2 + strookVan(soort), lby: breed / 2 };
  }

  /** De rots die het dichtst bij p ligt (het midden), of null. Voor de steengroeve (sinds 0.49.0, deel I). */
  rotsDichtbij(p: Punt): Punt | null {
    let beste: Punt | null = null;
    let afstand = Infinity;
    for (const c of this.extraRondjes()) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < afstand) {
        afstand = d;
        beste = { x: c.x, y: c.y };
      }
    }
    return beste;
  }

  /** Ligt er een rots binnen `afstand` van (x, y) (midden tot midden)? Voor de steengroeve (sinds 0.49.0, deel I). */
  rotsBij(x: number, y: number, afstand: number): boolean {
    return this.extraRondjes().some((c) => Math.hypot(c.x - x, c.y - y) <= afstand);
  }

  /** Kan een opslag hier (midden op rasterpunt gx, gy)? */
  kanOpslag(gx: number, gy: number): boolean {
    return this.kanGebouw('opslag', gx, gy);
  }

  /** Kan dit gebouw hier (rasterpunt gx, gy)? Opslagplaatsen en tenten zoveel je wilt (sinds 0.12.1). */
  kanGebouw(soort: GebouwSoort, gx: number, gy: number, hoek = 0): boolean {
    const g = this.gebouwDraai(soort, gx, gy, hoek);
    const v = omhulsel(g);
    // Sinds 0.10.0 mag een gebouw overal op de kaart (niet alleen binnen de bouwgrens), maar wel helemaal op de kaart.
    const kaartRand = instellingen.kaart.vakjeGrootte;
    const kaartB = instellingen.kaart.vakjesBreed * this.vakje;
    const kaartH = instellingen.kaart.vakjesHoog * this.vakje;
    if (v.ax < kaartRand || v.ay < kaartRand || v.bx > kaartB - kaartRand || v.by > kaartH - kaartRand) return false;
    // Een fakkel precies in een boom (sinds 0.51.0, extra deel C): hij hangt hoog in de kruin, dus wat eronder staat telt
    // niet; alleen mag er nog geen fakkel in die boom hangen.
    if (soort === 'fakkel') {
      const boom = this.boomOp(g.cx, g.cy);
      if (boom) return !boom.fakkel;
    }
    // De munitiekist (sinds 0.51.0): bij de verdediging (een stuk muur, een poort of een toren).
    if (soort === 'munitiekist' && !this.bijVerdediging(g.cx, g.cy)) return false;
    // Alles gemeten tegen het gedraaide gebouw zelf (niet tegen het omhulsel), zodat het ook schuin precies klopt.
    if (totGedraaid(this.vuur.x, this.vuur.y, g) < instellingen.kampvuur.botsStraal + instellingen.bouwen.vuurAfstand) return false;
    // Je eigen woning (sinds 0.49.0, deel I): één per kamp, naast het vuur.
    if (soort === 'woning' && (this.lijst.some((o) => o.soort === 'woning') || !woningMag(Math.hypot(g.cx - this.vuur.x, g.cy - this.vuur.y)))) return false;
    // De steengroeve (sinds 0.49.0, deel I): bij een rots.
    if (soort === 'steengroeve' && !this.rotsBij(g.cx, g.cy, instellingen.steengroeve.rotsAfstand)) return false;
    if (soort === 'brug' ? !this.brugPast(g) : this.gebouwInLandschap(g)) return false;
    if (this.opBoom((x, y) => totGedraaid(x, y, g), 0, v)) return false;
    for (const o of this.lijst) {
      // Over een weg mag je bouwen (sinds 0.49.0, deel I).
      if (o.soort === 'straat') continue;
      // Een gracht of tunnel (sinds 0.50.0): niet erop, behalve een brug over een gracht.
      if (isGraaf(o.soort)) {
        if (!(soort === 'brug' && o.soort === 'gracht') && lijnTotGedraaid(o, g) < this.halfVan(o) + 2) return false;
        continue;
      }
      if (o.soort === 'muur') {
        if (lijnTotGedraaid(o, g) < instellingen.muur.dikte / 2 + 2) return false;
      } else if (o.draai ? raken(g, o.draai, 4) : v.ax < o.bx + 4 && o.ax < v.bx + 4 && v.ay < o.by + 4 && o.ay < v.by + 4) return false;
    }
    // Niet over een tent heen (met een klein beetje ruimte ertussen).
    for (const t of this.extraBezet()) if (raken(g, t, 4)) return false;
    // Geen smal gat waar je wel in maar niet uit kunt (sinds 0.26.4).
    const rechts = this.vastRechts(soort);
    if (rechts !== null && this.smalGat(vastDeelVan(g, rechts))) return false;
    return true;
  }

  /**
   * Tot waar loopt het vaste deel van dit soort gebouw (rechts in zijn eigen assenstelsel, zonder de strook vóór de
   * ingang)? Null als je er gewoon doorheen loopt (opslag, fakkel, brug): dan kan er geen smal gat ontstaan.
   */
  vastRechts(soort: GebouwSoort | BouwSoort): number | null {
    if (soort === 'tent' || soort === 'hut' || soort === 'proviand' || soort === 'keuken' || isHuis(soort)) return maatVan(soort).diep / 2;
    return null;
  }

  /** Alle vaste delen die er staan of getekend zijn (tenten, proviand, wapenkamers, taakgebouwen), behalve `niet`. */
  private alleVasteDelen(niet?: Bouwwerk): { draai: Gedraaid; vast: Gedraaid }[] {
    const uit: { draai: Gedraaid; vast: Gedraaid }[] = [];
    for (const o of this.lijst) {
      if (o === niet || !o.draai) continue;
      const r = this.vastRechts(o.soort);
      if (r !== null) uit.push({ draai: o.draai, vast: vastDeelVan(o.draai, r) });
    }
    for (const d of this.extraVast()) uit.push({ draai: d.draai, vast: vastDeelVan(d.draai, d.vastLbx) });
    return uit;
  }

  /**
   * Geen smal gat (sinds 0.26.4): ligt er tussen het vaste deel `vast` en iets anders vasts een opening die niet dicht
   * is en ook niet breed genoeg om door te lopen? Dan kan iemand erin lopen maar er moeilijk uit (zo liep een
   * overlevende vast tussen twee schuine tenten). Een rots en het vuur zijn rond: daar moet het altijd breed genoeg zijn.
   */
  private smalGat(vast: Gedraaid): boolean {
    const { doorgang, dicht } = instellingen.bouwen;
    const smal = (d: number) => d > dicht && d < doorgang;
    if (totGedraaid(this.vuur.x, this.vuur.y, vast) - instellingen.kampvuur.botsStraal < doorgang) return true;
    for (const c of this.extraRondjes()) if (totGedraaid(c.x, c.y, vast) - c.r < doorgang) return true;
    for (const o of this.alleVasteDelen()) if (smal(afstandTussen(vast, o.vast))) return true;
    const half = instellingen.muur.dikte / 2;
    for (const o of this.lijst) if (o.soort === 'muur' && smal(lijnTotRechthoek(o, vast) - half)) return true;
    return false;
  }

  /**
   * Netjes aansluiten (sinds 0.26.4): staat een vast gebouw bijna even gedraaid als een ander vast gebouw (of langs een
   * stuk muur) en is de opening ertussen te smal, dan schuift hij er tegenaan (de opening is dan dicht). De tekening
   * volgt je vinger verder soepel; alleen vlak bij een buur springt hij het laatste stukje. Geeft de plek (gx, gy).
   */
  sluitAan(soort: GebouwSoort, gx: number, gy: number, hoek = 0): { gx: number; gy: number } {
    // Een fakkel vlak bij het midden van een boom (sinds 0.51.0): hij springt in die boom.
    if (soort === 'fakkel') {
      const boom = this.boomVoorFakkel(gx * this.vakje, gy * this.vakje);
      return boom ? { gx: boom.x / this.vakje, gy: boom.y / this.vakje } : { gx, gy };
    }
    const rechts = this.vastRechts(soort);
    if (rechts === null) return { gx, gy };
    const g = vastDeelVan(this.gebouwDraai(soort, gx, gy, hoek), rechts);
    const { doorgang, aansluitHoek } = instellingen.bouwen;
    const marge = Phaser.Math.DegToRad(aansluitHoek);
    const recht = (a: number) => Math.abs(Phaser.Math.Angle.Wrap(a * 4) / 4) <= marge; // even gedraaid op een kwart slag na
    // Het tussenruimte die overblijft als hij aansluit: net te smal om door te lopen, net breed genoeg om niet te raken.
    const tussen = 5;
    let beste: { dx: number; dy: number; d: number } | null = null;
    const neem = (dx: number, dy: number, d: number) => {
      if (!beste || d < beste.d) beste = { dx, dy, d };
    };
    // Andere vaste gebouwen: in het eigen assenstelsel van de buur zijn beide (bijna) rechte rechthoeken.
    for (const o of this.alleVasteDelen()) {
      const b = o.vast;
      if (!recht(g.hoek - b.hoek)) continue;
      const h = hoeken(g).map((p) => lokaal(p.x, p.y, b));
      const x0 = Math.min(...h.map((p) => p.x));
      const x1 = Math.max(...h.map((p) => p.x));
      const y0 = Math.min(...h.map((p) => p.y));
      const y1 = Math.max(...h.map((p) => p.y));
      // Positief = zoveel ruimte ertussen in die richting (links/rechts, boven/onder).
      const sx = Math.max(b.lax - x1, x0 - b.lbx);
      const sy = Math.max(b.lay - y1, y0 - b.lby);
      const d = sx > 0 && sy > 0 ? Math.hypot(sx, sy) : Math.max(sx, sy);
      if (d <= instellingen.bouwen.dicht || d >= doorgang) continue;
      let lx = 0;
      let ly = 0;
      if (sx > 0) lx = (x0 > b.lbx ? -1 : 1) * (sx - tussen);
      if (sy > 0) ly = (y0 > b.lby ? -1 : 1) * (sy - tussen);
      const c = Math.cos(b.hoek);
      const s = Math.sin(b.hoek);
      neem(lx * c - ly * s, lx * s + ly * c, d);
    }
    // Stukken muur: langs de muur (bijna evenwijdig) tot net tegen de muurrand.
    const half = instellingen.muur.dikte / 2;
    for (const o of this.lijst) {
      if (o.soort !== 'muur') continue;
      const lengte = Math.hypot(o.bx - o.ax, o.by - o.ay);
      if (lengte < 1 || !recht(g.hoek - Math.atan2(o.by - o.ay, o.bx - o.ax))) continue;
      const d = lijnTotRechthoek(o, g) - half;
      if (d <= instellingen.bouwen.dicht || d >= doorgang) continue;
      // Loodrecht op de muur, naar de muur toe.
      const nx = -(o.by - o.ay) / lengte;
      const ny = (o.bx - o.ax) / lengte;
      const kant = (g.cx - o.ax) * nx + (g.cy - o.ay) * ny >= 0 ? 1 : -1;
      neem(-nx * kant * (d - tussen), -ny * kant * (d - tussen), d);
    }
    const b = beste as { dx: number; dy: number; d: number } | null;
    if (!b) return { gx, gy };
    return { gx: gx + b.dx / this.vakje, gy: gy + b.dy / this.vakje };
  }

  /** Een plek voor de opslag dicht bij `bij` (en niet te ver van het vuur), om mee te beginnen. */
  beginPlekOpslag(bij: Punt): { gx: number; gy: number } {
    return this.beginPlekGebouw('opslag', bij);
  }

  /** Een plek voor een gebouw dicht bij `bij`, om mee te beginnen. */
  beginPlekGebouw(soort: GebouwSoort, bij: Punt): { gx: number; gy: number } {
    const v = this.vakje;
    const gx = Math.round(bij.x / v);
    const gy = Math.round(bij.y / v);
    for (let ring = 0; ring < 8; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dy = -ring; dy <= ring; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          if (this.kanGebouw(soort, gx + dx, gy + dy)) return { gx: gx + dx, gy: gy + dy };
        }
      }
    }
    return { gx, gy };
  }

  /** Stukken muur als bouwtekening neerzetten (alleen de stukken die kunnen). Geeft de nieuwe bouwwerken. */
  plaatsMuren(stukken: readonly Vorm[]): Bouwwerk[] {
    const kan = this.kanMuren(stukken);
    const nieuw: Bouwwerk[] = [];
    stukken.forEach((s, i) => {
      if (!kan[i]) return;
      const { houtPerStuk, leven } = instellingen.muur;
      const st = instellingen.steen;
      const b = this.steenModus ? this.maak('muur', s, st.muurHout, st.muurLeven) : this.maak('muur', s, houtPerStuk, leven);
      if (this.steenModus) this.maakSteen(b, st.muurSteen);
      b.groep = nieuw;
      nieuw.push(b);
    });
    this.zetTrappen(nieuw);
    this.zetFakkels(nieuw);
    if (this.directBouwen) {
      for (const b of nieuw) this.misschienMeteenAf(b);
      this.werkMuurVakBij();
    }
    this.werkKnopenBij();
    this.muurVorm();
    if (this.directBouwen) for (const b of nieuw) this.muurStaat(b, false);
    return nieuw;
  }

  /**
   * Trappen voor een net getrokken muur (sinds 0.16.0): om de instellingen.muur.trapAfstand beeldpunten een trap,
   * gelijk verdeeld, en minstens één. Een trap hoort bij één stuk (in het midden ervan); de kant rekent Muurloop uit.
   */
  private zetTrappen(stukken: readonly Bouwwerk[]): void {
    const m = stukken.length;
    if (m === 0) return;
    const lengte = stukken.reduce((som, b) => som + Math.hypot(b.bx - b.ax, b.by - b.ay), 0);
    const aantal = Math.max(1, Math.round(lengte / instellingen.muur.trapAfstand));
    for (let j = 0; j < aantal; j++) {
      const i = Phaser.Math.Clamp(Math.floor(((j + 0.5) * m) / aantal), 0, m - 1);
      stukken[i].trap ??= { kant: 1, hand: null, beeld: null };
    }
  }

  /**
   * Fakkels op een net getrokken muur (sinds 0.19.0), zoals de trappen: om de instellingen.fakkel.muurAfstand
   * beeldpunten (sinds 0.19.1; eerst in trapafstanden) een fakkel, gelijk verdeeld, en minstens één. Liefst op een stuk zonder trap.
   */
  private zetFakkels(stukken: readonly Bouwwerk[]): void {
    const m = stukken.length;
    if (m === 0) return;
    const lengte = stukken.reduce((som, b) => som + Math.hypot(b.bx - b.ax, b.by - b.ay), 0);
    const aantal = Math.max(1, Math.round(lengte / instellingen.fakkel.muurAfstand));
    for (let j = 0; j < aantal; j++) {
      // Halverwege tussen twee trappen-plekken, zodat ze niet op elkaar staan.
      let i = Phaser.Math.Clamp(Math.floor((j * m) / aantal), 0, m - 1);
      if (stukken[i].trap) i = (i + 1) % m;
      stukken[i].fakkel ??= { beeld: null };
      this.toonVoortgang(stukken[i]);
    }
    this.lichtVuil = true;
  }

  /**
   * Testmenu (sinds 0.16.0): een kleine, dichte ommuring rond (cx, cy), meteen af, met trappen. Zonder de gewone
   * regels (bomen, tenten), zodat hij altijd dicht is.
   */
  testRing(cx: number, cy: number, straal: number): void {
    const n = Math.max(8, Math.round((Math.PI * 2 * straal) / this.vakje));
    const punten = Array.from({ length: n }, (_, i) => {
      const h = (i / n) * Math.PI * 2;
      return { x: Math.round(cx + Math.cos(h) * straal), y: Math.round(cy + Math.sin(h) * straal) };
    });
    const nieuw: Bouwwerk[] = [];
    punten.forEach((p, i) => {
      const q = punten[(i + 1) % n];
      const b = this.maak('muur', { ax: p.x, ay: p.y, bx: q.x, by: q.y }, instellingen.muur.houtPerStuk, instellingen.muur.leven);
      b.groep = nieuw;
      b.hout = b.nodig;
      b.lappen = b.lappenNodig;
      b.gratis = true;
      b.af = true;
      this.toonVoortgang(b);
      nieuw.push(b);
    });
    this.zetTrappen(nieuw);
    this.zetFakkels(nieuw);
    this.werkMuurVakBij();
    this.werkKnopenBij();
    this.muurVorm();
    for (const b of nieuw) this.muurStaat(b, false);
    // Sinds 0.18.1 met een poort: het stuk aan de onderkant (zonder trap), meteen af.
    const poort = [...nieuw].filter((b) => !b.trap).sort((a, b) => b.y - a.y)[0];
    if (poort) {
      const direct = this.directBouwen;
      this.directBouwen = true;
      this.maakPoort(poort);
      this.directBouwen = direct;
    }
  }

  /** De opslag als bouwtekening neerzetten. Geeft hem, of null als het hier niet kan. */
  plaatsOpslag(gx: number, gy: number, hoek = 0, soort: 'opslag' | HuisSoort = 'opslag'): Bouwwerk | null {
    if (!this.kanGebouw(soort, gx, gy, hoek)) return null;
    const hout = soort === 'wapenkamer' ? instellingen.wapenkamer.hout : isTaak(soort) ? instellingen.taken.kosten[soort].hout : instellingen.opslag.hout;
    // (Leven sinds 0.43.0 uit gebouwLeven; was 1.)
    const b = this.maak(soort, this.gebouwDraai(soort, gx, gy, hoek), hout, levenVan({ soort }));
    this.maakBordje(b);
    this.misschienMeteenAf(b);
    return b;
  }

  /** Het getal boven een wapenkamer of munitiekist (en de stapel stammen in een opslag; die heeft sinds 0.58.0 geen getal). */
  private maakBordje(b: Bouwwerk): void {
    b.stapel = [];
    if (b.soort === 'opslag') return;
    b.bordje = this.scene.add
      .text(b.x, b.ay - 2, '', { fontFamily: letters.marker, fontSize: '22px', color: palet.gloed.hex, resolution: scherm.scherpte * 2 })
      .setOrigin(0.5, 1)
      .setShadow(1, 2, palet.nachtzwart.hex, 0, false, true)
      .setDepth(this.diepte + 1)
      .setVisible(false);
  }

  // ---------------------------------------------------------------- opslaan (sinds 0.25.0)

  /** Alle bouwwerken en bouwtekeningen als gewone gegevens (voor het opgeslagen spel). */
  bewaar(): BewaardStuk[] {
    const groepen = new Map<Bouwwerk[], number>();
    const rond = (x: number) => Math.round(x * 100) / 100;
    return this.lijst.map((b) => {
      const s: BewaardStuk = {
        soort: b.soort, ax: rond(b.ax), ay: rond(b.ay), bx: rond(b.bx), by: rond(b.by),
        nodig: b.nodig, hout: b.hout, lappenNodig: b.lappenNodig, lappen: b.lappen, af: b.af, leven: b.leven, max: b.max, inhoud: b.inhoud,
      };
      if (b.draai) {
        const d = b.draai;
        s.draai = { cx: d.cx, cy: d.cy, hoek: d.hoek, lax: d.lax, lay: d.lay, lbx: d.lbx, lby: d.lby };
      }
      if (b.groep) {
        if (!groepen.has(b.groep)) groepen.set(b.groep, groepen.size);
        s.groep = groepen.get(b.groep);
      }
      if (b.vanB) s.vanB = true;
      if (b.trap) s.trap = { kant: b.trap.kant, hand: b.trap.hand };
      if (b.poort) s.poort = { scharnierB: b.poort.scharnierB, heel: b.poort.heel };
      if (b.fakkel) s.fakkel = true;
      // Een fakkel in een boom (sinds 0.51.0).
      if (b.boom) s.inBoom = true;
      if (b.gratis) s.gratis = true;
      // (Sinds 0.41.0 de voorwerpen met hun kleur, in plaats van de tellers.)
      if (b.voorwerpen.length > 0) s.voorwerpen = b.voorwerpen.map((x) => ({ naam: x.naam, zeld: x.zeld }));
      if (b.schroot) s.schroot = b.schroot;
      if (b.lapVoorraad) s.lapVoorraad = b.lapVoorraad;
      if (b.stenen) {
        s.stenen = true;
        s.steenNodig = b.steenNodig;
        s.steen = b.steen;
      }
      if (b.steenVoorraad) s.steenVoorraad = b.steenVoorraad;
      if (b.ombouw) s.ombouw = { nodig: b.ombouw.nodig, steen: b.ombouw.steen };
      if (b.tentOmbouw) s.tentOmbouw = true;
      // Sinds 0.49.0 (deel I): de steen van een weg of een woning (die zijn niet "van steen" zoals een stenen muur), en
      // het niveau van je woning.
      if (!b.stenen && b.steenNodig) {
        s.steenNodig = b.steenNodig;
        s.steen = b.steen ?? 0;
      }
      if (b.woningNiveau) s.woningNiveau = b.woningNiveau;
      // Sinds 0.50.0: hoe ver een gracht of tunnel uitgegraven is (een kanaal rekent het spel bij het laden zelf uit).
      if (b.graafNodig) {
        s.graafNodig = b.graafNodig;
        s.graaf = b.graaf ?? 0;
      }
      return s;
    });
  }

  /**
   * Een opgeslagen spel: alle bouwwerken terug, precies zoals ze waren (ook schade, trappen die de speler omklapte,
   * poorten en fakkels). Zonder de regels voor plaatsen: wat er stond, mocht er staan. Daarna één keer de muren,
   * trappen, palen en het licht uitrekenen (zoals na een wijziging aan de muren).
   */
  /**
   * Een bewaard gebouw met de maten van nu (sinds 0.28.0 hebben de gebouwen andere maten): het midden en de hoek
   * blijven, de maat komt uit gebouwMaten. Een gebouw dat daardoor over een ander heen komt, blijft gewoon staan (er
   * verdwijnt niets); je kunt het zelf weghalen.
   */
  private metMaatVanNu(soort: BouwSoort, d: Gedraaid): Gedraaid {
    if (soort === 'tent' || soort === 'hut' || soort === 'proviand' || soort === 'keuken' || soort === 'opslag' || soort === 'uitkijktoren' || isHuis(soort)) return this.gebouwDraai(soort, d.cx / this.vakje, d.cy / this.vakje, d.hoek);
    return { ...d };
  }

  laad(stukken: readonly BewaardStuk[]): void {
    const groepen = new Map<number, Bouwwerk[]>();
    for (const s of stukken) {
      const soort = s.soort as BouwSoort;
      const vorm: Vorm | Gedraaid = s.draai ? this.metMaatVanNu(soort, s.draai) : { ax: s.ax, ay: s.ay, bx: s.bx, by: s.by };
      const b = this.maak(soort, vorm, s.nodig, s.max);
      b.hout = s.hout;
      b.lappenNodig = s.lappenNodig;
      b.lappen = s.lappen;
      b.af = s.af;
      b.leven = s.leven;
      b.inhoud = s.inhoud;
      if (s.vanB) b.vanB = true;
      if (s.gratis) b.gratis = true;
      if (Array.isArray(s.voorwerpen)) {
        for (const x of s.voorwerpen) {
          const v = leesVoorwerp(x, VOORWERP_NAMEN);
          if (v) b.voorwerpen.push(v);
        }
      } else {
        // Een ouder spel (tot 0.40.0): alleen tellers, alles wit.
        if (s.bijlen) b.bijlen = s.bijlen;
        if (s.pistolen) b.pistolen = s.pistolen;
        if (s.radios) b.radios = s.radios;
      }
      // Een spel van voor 0.58.0: de hakbijlen in een steengroeve worden houwelen van dezelfde kleur.
      if (soort === 'steengroeve') for (const v of b.voorwerpen) if (v.naam === 'bijl') v.naam = 'houweel';
      if (s.schroot) b.schroot = s.schroot;
      if (s.lapVoorraad) b.lapVoorraad = s.lapVoorraad;
      if (s.stenen) {
        this.maakSteen(b, s.steenNodig ?? instellingen.steen.muurSteen);
        b.steen = s.steen ?? 0;
      }
      if (s.steenVoorraad) b.steenVoorraad = s.steenVoorraad;
      // Sinds 0.49.0 (deel I): een weg kost altijd steen (ook als het veld ontbreekt), een woning heeft zijn niveau.
      if (soort === 'straat') {
        b.steenNodig = instellingen.straat.steen;
        b.steen = Math.min(b.steenNodig, typeof s.steen === 'number' ? s.steen : b.af ? b.steenNodig : 0);
      } else if (!s.stenen && typeof s.steenNodig === 'number' && s.steenNodig > 0) {
        b.steenNodig = s.steenNodig;
        b.steen = Math.min(s.steenNodig, s.steen ?? 0);
      }
      if (soort === 'woning') {
        b.woningNiveau = geldigNiveau(s.woningNiveau);
        this.zetWoningBeeld(b);
      }
      // Sinds 0.50.0: een gracht of tunnel (ontbreekt het graven, dan is wat af was helemaal uitgegraven).
      if (isGraaf(soort)) {
        const nodig = typeof s.graafNodig === 'number' && s.graafNodig > 0 ? s.graafNodig : soort === 'tunnel' ? instellingen.tunnel.graafSeconden : instellingen.gracht.graafSeconden;
        b.graafNodig = nodig;
        b.graaf = Math.max(0, Math.min(nodig, typeof s.graaf === 'number' ? s.graaf : b.af ? nodig : 0));
      }
      // Sinds 0.33.0: een houten stuk dat van steen wordt, en een hut-tekening over een tent.
      // (Sinds 0.49.0 ook een houten muurtoren die een stenen toren wordt.)
      if (s.ombouw && b.af && (b.soort === 'muur' || b.soort === 'muurtoren') && !b.stenen) this.zetOmbouw(b, s.ombouw.nodig, s.ombouw.steen);
      if (s.tentOmbouw) this.overTent(b);
      if (s.groep !== undefined) {
        const groep = groepen.get(s.groep) ?? [];
        groepen.set(s.groep, groep);
        groep.push(b);
        b.groep = groep;
      }
      if (s.trap) b.trap = { kant: s.trap.kant, hand: s.trap.hand, beeld: null };
      if (s.fakkel) b.fakkel = { beeld: null };
      if (s.poort) {
        b.poort = { open: false, scharnierB: s.poort.scharnierB, heel: s.poort.heel };
        b.plan.setTexture(uiterlijk.poortTextuur(this.scene, 'plan'));
        this.zetNeer(b.plan, b);
        this.toonPoort(b);
      }
      if (soort === 'opslag' || soort === 'wapenkamer' || isTaak(soort)) this.maakBordje(b);
      // Sinds 0.51.0 (extra deel C): de munitiekist met zijn bordje (hooguit vol), en een fakkel in een boom. Staat die
      // boom er niet (meer), dan staat de fakkel gewoon op de grond (er verdwijnt niets).
      if (soort === 'munitiekist') {
        this.maakKistBordje(b);
        b.inhoud = Math.max(0, Math.min(instellingen.munitiekist.max, Math.floor(b.inhoud || 0)));
      }
      // Sinds 0.53.0 (deel J): een val (ontbreekt het graven, dan is wat af was helemaal uitgegraven), met de zombies erin.
      if (soort === 'val') {
        const nodig = typeof s.graafNodig === 'number' && s.graafNodig > 0 ? s.graafNodig : instellingen.val.graafSeconden;
        b.graafNodig = nodig;
        b.graaf = Math.max(0, Math.min(nodig, typeof s.graaf === 'number' ? s.graaf : b.af ? nodig : 0));
        b.inhoud = b.af ? leesValInhoud(s.inhoud, instellingen.val.vol) : 0;
      }
      if (soort === 'fakkel' && s.inBoom) {
        const boom = this.boomOp(b.x, b.y);
        if (boom && !boom.fakkel) this.zetInBoom(b, boom);
      }
      // Sinds 0.43.0 (deel D) heeft elk bouwwerk het leven uit gebouwLeven: in een ouder spel naar verhouding (wat heel
      // was, blijft heel).
      const max = levenVan(b);
      if (b.max !== max) {
        b.leven = b.af ? Math.max(1, Math.min(max, Math.round((b.leven / Math.max(1, b.max)) * max))) : max;
        b.max = max;
      }
      this.toonVoortgang(b);
    }
    // Een getekend volgend niveau van je woning (sinds 0.49.0) ligt over de woning die af is.
    for (const p of this.lijst) {
      if (p.soort !== 'woning' || p.af) continue;
      const oud = this.lijst.find((o) => o !== p && o.soort === 'woning' && o.af);
      if (oud) this.overWoning(p, oud);
    }
    this.werkWegenBij();
    this.werkGravenBij();
    this.kampNiveauVeranderd(this.kampNiveau, false);
    // Een muurtoren (sinds 0.29.0) staat midden op zijn stuk muur: zo vinden we dat stuk terug.
    for (const t of this.lijst) {
      if (t.soort !== 'muurtoren' || !t.draai) continue;
      const d = t.draai;
      t.drager = this.lijst.find((m) => m.soort === 'muur' && Math.hypot((m.ax + m.bx) / 2 - d.cx, (m.ay + m.by) / 2 - d.cy) < 2);
    }
    this.lichtVuil = true;
    this.werkVastBij();
    this.werkMuurVakBij();
    this.werkKnopenBij();
    this.muurVorm();
    for (const b of this.lijst) {
      if ((b.soort === 'muur' || b.soort === 'muurtoren') && b.af) this.muurStaat(b, false);
      // Schade weer zichtbaar (donkerder, scheuren).
      if (b.af && b.leven < b.max) this.naSchade(b);
    }
    if (this.lijst.some((b) => b.poort)) this.poortVeranderd();
  }

  /** Een poort kwam erbij, ging kapot of weg (voor de routes van zombies en overlevenden). Niet bij open en dicht. */
  poortVeranderd: () => void = () => {};

  /**
   * Een stuk muur wordt een poort (sinds 0.18.1). Een poort is twee stukken breed: het stuk waar je op tikte en het
   * stuk ernaast (bij voorkeur aan de b-kant), elk met één deur; samen een dubbele deur. Heeft het stuk geen buur
   * (een muur van één stuk), dan wordt alleen dat stuk een poort. Elk stuk wordt een tekening van een deur
   * (poort.hout per deur); was het af, dan is daar even een gat tot de poort er staat. Een trap op die stukken
   * schuift naar een ander stuk van de muur. Geeft false als het geen stuk muur is (of al een poort).
   */
  maakPoort(b: Bouwwerk): boolean {
    // Niet op een stuk met een muurtoren (sinds 0.29.0): haal eerst de toren weg.
    if (b.soort !== 'muur' || b.poort || !this.lijst.includes(b) || this.torenOp(b)) return false;
    const zelfde = (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x1 - x2, y1 - y2) < 2;
    // Een buur die precies op één uiteinde aansluit (geen T-splitsing) en nog geen poort is.
    const buurBij = (x: number, y: number): Bouwwerk | null => {
      const daar = this.lijst.filter((o) => o !== b && o.soort === 'muur' && (zelfde(o.ax, o.ay, x, y) || zelfde(o.bx, o.by, x, y)));
      return daar.length === 1 && !daar[0].poort ? daar[0] : null;
    };
    const buurB = buurBij(b.bx, b.by);
    const buur = buurB ?? buurBij(b.ax, b.ay);
    if (buur && this.torenOp(buur)) return false;
    const deuren: { stuk: Bouwwerk; scharnierB: boolean }[] = [];
    if (buur) {
      // De deuren hangen aan de buitenkant (aan de palen), en sluiten in het midden op elkaar aan.
      const midden = buurB ? { x: b.bx, y: b.by } : { x: b.ax, y: b.ay };
      deuren.push({ stuk: b, scharnierB: !buurB });
      deuren.push({ stuk: buur, scharnierB: zelfde(buur.ax, buur.ay, midden.x, midden.y) });
    } else {
      deuren.push({ stuk: b, scharnierB: false });
    }
    for (const { stuk, scharnierB } of deuren) {
      const wasAf = stuk.af;
      stuk.poort = { open: false, scharnierB, heel: !buur };
      stuk.nodig = instellingen.poort.hout;
      stuk.hout = 0;
      stuk.lappen = 0;
      stuk.gratis = false;
      stuk.af = false;
      stuk.max = instellingen.poort.leven;
      stuk.leven = stuk.max;
      stuk.plan.setTexture(uiterlijk.poortTextuur(this.scene, 'plan'));
      this.zetNeer(stuk.plan, stuk);
      this.toonPoort(stuk);
      if (stuk.trap) {
        const groep = stuk.groep ?? [stuk];
        const i = groep.indexOf(stuk);
        const nieuw = [2, -2, 3, -3, 4, -4].map((d) => groep[(i + d + groep.length) % groep.length]).find((x) => x && !x.poort && !x.trap && !this.torenOp(x) && !deuren.some((d) => d.stuk === x));
        if (nieuw) nieuw.trap = { kant: 1, hand: null, beeld: null };
        stuk.trap.beeld?.destroy();
        stuk.trap.overloop?.destroy();
        stuk.trap = undefined;
      }
      if (this.directBouwen) {
        stuk.hout = stuk.nodig;
        stuk.lappen = stuk.lappenNodig;
        stuk.af = true;
        stuk.gratis = true;
      }
      this.toonVoortgang(stuk);
      if (wasAf && !stuk.af) this.muurStaat(stuk, true);
      if (stuk.af) this.muurStaat(stuk, false);
    }
    this.werkMuurVakBij();
    this.werkKnopenBij();
    this.muurVorm();
    this.poortVeranderd();
    return true;
  }

  /** Het plaatje van een deur van de poort: open of dicht, en aan welke kant hij hangt. */
  private toonPoort(b: Bouwwerk, zwaai = false): void {
    if (!b.poort) return;
    const { open, heel, scharnierB } = b.poort;
    // Sinds 0.38.0: een deur die af is, zwaait zichtbaar naar buiten open (om zijn scharnier) en weer dicht.
    if (!heel && b.af) {
      this.zwaaiDeur(b, open, zwaai);
      return;
    }
    const stijl = heel ? (open ? 'open' : 'hout') : open ? 'vleugelOpen' : 'vleugel';
    b.echt.setTexture(uiterlijk.poortTextuur(this.scene, stijl));
    this.zetNeer(b.echt, b);
    b.echt.setFlipX(scharnierB);
    if (b.af || b.hout > 0) this.toonVoortgang(b);
  }

  /**
   * Een deur van een poort open of dicht (sinds 0.38.0): het dichte plaatje draait om zijn scharnier naar buiten (de
   * kant van de muur weg van het vuur). Met `zwaai` als korte beweging, anders meteen.
   */
  private zwaaiDeur(b: Bouwwerk, open: boolean, zwaai: boolean): void {
    const deur = b.echt;
    const scharnierB = b.poort?.scharnierB ?? false;
    this.scene.tweens.killTweensOf(deur);
    deur.setTexture(uiterlijk.poortTextuur(this.scene, 'vleugel')).setOrigin(0.5);
    this.zetNeer(deur, b);
    deur.setFlipX(scharnierB);
    this.toonVoortgang(b);
    const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const ux = (b.bx - b.ax) / lengte;
    const uy = (b.by - b.ay) / lengte;
    // Het plaatje is iets langer dan het stuk (de overlap): het scharnier zit aan het uiteinde van het plaatje.
    const extra = Math.max(0, (deur.displayWidth - lengte) / 2);
    const hx = scharnierB ? b.bx + ux * extra : b.ax - ux * extra;
    const hy = scharnierB ? b.by + uy * extra : b.ay - uy * extra;
    // Naar buiten: de normaal van het stuk die van het vuur af wijst.
    const mx = (b.ax + b.bx) / 2 - this.vuur.x;
    const my = (b.ay + b.by) / 2 - this.vuur.y;
    const buiten = -uy * mx + ux * my >= 0 ? 1 : -1;
    const dicht = deur.rotation;
    const wijd = dicht + (scharnierB ? -1 : 1) * buiten * (Math.PI / 2);
    const naarDicht = () => {
      deur.setOrigin(0.5);
      this.zetNeer(deur, b);
    };
    deur.setOrigin(scharnierB ? 1 : 0, 0.5).setPosition(hx, hy);
    if (!zwaai) {
      if (open) deur.setRotation(wijd);
      else naarDicht();
      return;
    }
    deur.setRotation(open ? dicht : wijd);
    this.scene.tweens.add({
      targets: deur,
      rotation: open ? wijd : dicht,
      duration: instellingen.poort.zwaaiSeconden * 1000,
      ease: open ? 'Back.easeOut' : 'Quad.easeIn',
      onComplete: open ? undefined : naarDicht,
    });
  }

  /** Alle poorten dicht (bij het begin van de dag en de nacht, en na laden). Sinds 0.26.4 zijn ze altijd dicht. */
  sluitPoorten(): void {
    for (const b of this.lijst) {
      if (!b.poort?.open) continue;
      b.poort.open = false;
      b.poort.klok = 0;
      this.toonPoort(b);
    }
  }

  /**
   * De poort (sinds 0.26.4): altijd dicht, dag en nacht. Wil de held of een overlevende erdoor (hij staat op de grond
   * vlak voor of in de poort), dan gaat die deur open, en een tel nadat er niemand meer staat weer dicht. Een zombie die
   * op dat moment vlakbij is, kan meeglippen. Open en dicht verandert de routes niet: zombies zien een poort altijd als
   * dicht (en slaan erop), mensen altijd als doorgang (hij gaat voor ze open). Elk beeld, maar alleen langs de poorten.
   */
  werkPoortenBij(groepen: readonly (readonly { x: number; y: number; opMuur?: boolean }[])[], dt: number): void {
    const { openAfstand, sluitNa } = instellingen.poort;
    const half = instellingen.muur.dikte / 2;
    for (const b of this.lijst) {
      const p = b.poort;
      if (!p || !b.af) continue;
      const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
      const ux = (b.bx - b.ax) / lengte;
      const uy = (b.by - b.ay) / lengte;
      let wil = false;
      for (const groep of groepen) {
        for (const m of groep) {
          if (m.opMuur) continue;
          const rx = m.x - b.ax;
          const ry = m.y - b.ay;
          const langs = rx * ux + ry * uy;
          if (langs < -half || langs > lengte + half) continue;
          if (Math.abs(rx * -uy + ry * ux) <= half + openAfstand) {
            wil = true;
            break;
          }
        }
        if (wil) break;
      }
      if (wil) {
        p.klok = sluitNa;
        if (!p.open) {
          p.open = true;
          this.toonPoort(b, true);
        }
      } else if (p.open) {
        p.klok = (p.klok ?? 0) - dt;
        if (p.klok <= 0) {
          p.open = false;
          this.toonPoort(b, true);
        }
      }
    }
  }

  /** Testmenu "Direct bouwen" (sinds 0.18.0): alles wat je plaatst is meteen af, zonder hout of lappen. */
  directBouwen = false;

  /** Staat "Direct bouwen" aan, dan is b meteen af (zoals wanneer het laatste hout of de laatste lap er ligt). */
  private misschienMeteenAf(b: Bouwwerk): void {
    // Een muurtoren pas als het stuk muur eronder af is (sinds 0.29.0); daarna gaat hij vanzelf mee (zie hieronder).
    if (!this.directBouwen || !this.bouwbaar(b)) return;
    b.hout = b.nodig;
    b.lappen = b.lappenNodig;
    // (Sinds 0.49.0 ook de steen van een weg of een woning; sinds 0.50.0 het graven.)
    if (b.stenen || b.steenNodig) b.steen = b.steenNodig;
    if (b.graafNodig) b.graaf = b.graafNodig;
    b.gratis = true;
    if (b.soort === 'tent' || b.soort === 'proviand' || b.soort === 'hut' || b.soort === 'keuken') {
      this.lijst.splice(this.lijst.indexOf(b), 1);
      this.verwijderBeeld(b);
      const d = b.draai;
      if (!d) return;
      if (b.soort === 'tent') this.tentAf(d.cx, d.cy, d.hoek);
      else if (b.soort === 'hut') this.hutAf(d.cx, d.cy, d.hoek, !!b.tentOmbouw);
      else if (b.soort === 'keuken') this.keukenAf(d.cx, d.cy, d.hoek);
      else this.proviandAf(d.cx, d.cy, d.hoek);
      return;
    }
    b.af = true;
    b.leven = b.max;
    this.toonVoortgang(b);
    this.werkVastBij();
    if (b.soort === 'woning') this.woningAf(b);
    if (b.soort === 'straat') this.werkWegenBij();
    if (isGraaf(b.soort) && !this.stilGraven) this.werkGravenBij();
    if (b.soort === 'muurtoren') {
      this.werkMuurVakBij();
      this.muurStaat(b, false);
    }
    // Een stuk muur met een getekende toren erop: die gaat mee.
    const toren = b.soort === 'muur' ? this.torenOp(b) : null;
    if (toren && !toren.af) this.misschienMeteenAf(toren);
  }

  /** Een tent als bouwtekening neerzetten (B6). Geeft hem, of null als het hier niet kan. */
  plaatsTent(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('tent', gx, gy, hoek)) return null;
    const b = this.maak('tent', this.gebouwDraai('tent', gx, gy, hoek), instellingen.lappen.perTent, levenVan({ soort: 'tent' }));
    this.misschienMeteenAf(b);
    return b;
  }

  /** Een gebouw als bouwtekening neerzetten. */
  plaatsGebouw(soort: GebouwSoort, gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (soort === 'fakkel') return this.plaatsFakkel(gx, gy);
    if (soort === 'munitiekist') return this.plaatsMunitiekist(gx, gy, hoek);
    if (soort === 'val') return this.plaatsVal(gx, gy, hoek);
    if (soort === 'brug') return this.plaatsBrug(gx, gy, hoek);
    if (soort === 'uitkijktoren') return this.plaatsUitkijktoren(gx, gy, hoek);
    if (soort === 'proviand') return this.plaatsProviandhut(gx, gy, hoek);
    if (soort === 'keuken') return this.plaatsKeuken(gx, gy, hoek);
    if (soort === 'wapenkamer') return this.wapenkamerGepland ? null : this.plaatsOpslag(gx, gy, hoek, 'wapenkamer');
    if (soort === 'omroepmast') return this.plaatsOmroepmast(gx, gy, hoek);
    if (soort === 'radiostation') return this.plaatsRadiostation(gx, gy, hoek);
    if (soort === 'woning') return this.plaatsWoning(gx, gy, hoek);
    if (soort === 'hut') return this.plaatsHut(gx, gy, hoek);
    if (isTaak(soort)) return this.plaatsOpslag(gx, gy, hoek, soort);
    return soort === 'tent' ? this.plaatsTent(gx, gy, hoek) : this.plaatsOpslag(gx, gy, hoek);
  }

  /**
   * De omroepmast als bouwtekening neerzetten (sinds 0.32.0): één per kamp, vast, zonder ingang. De radio en het schroot
   * gaan er meteen af (betaalMast) en blijven in de mast tot je hem weghaalt; het hout breng je zoals bij elk gebouw.
   * Met "Direct bouwen" is hij gratis (geen radio of schroot nodig).
   */
  plaatsOmroepmast(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (this.omroepmast || !this.kanGebouw('omroepmast', gx, gy, hoek)) return null;
    const gratis = this.directBouwen;
    if (!gratis && !this.betaalMast(instellingen.omroepmast.schroot)) return null;
    const b = this.maak('omroepmast', this.gebouwDraai('omroepmast', gx, gy, hoek), instellingen.omroepmast.hout, levenVan({ soort: 'omroepmast' }));
    if (!gratis) {
      b.radios = 1;
      b.schroot = instellingen.omroepmast.schroot;
    }
    this.misschienMeteenAf(b);
    return b;
  }

  /**
   * Het radiostation als bouwtekening neerzetten (sinds 0.48.0, deel H): één per kamp, vast, zonder strook. Zoals de
   * omroepmast: de radio en het schroot gaan er meteen af en blijven erin tot je hem weghaalt; het hout breng je zoals bij
   * elk gebouw. Met "Direct bouwen" is hij gratis.
   */
  plaatsRadiostation(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (this.radiostation || !this.kanGebouw('radiostation', gx, gy, hoek)) return null;
    const gratis = this.directBouwen;
    const r = instellingen.radiostation;
    if (!gratis && !this.betaalMast(r.schroot)) return null;
    const b = this.maak('radiostation', this.gebouwDraai('radiostation', gx, gy, hoek), r.hout, levenVan({ soort: 'radiostation' }));
    if (!gratis) {
      b.radios = 1;
      b.schroot = r.schroot;
    }
    this.misschienMeteenAf(b);
    return b;
  }

  /** Testmenu (sinds 0.48.0): een radiostation bij p, meteen af en gratis. Staat er al een, dan wordt het die (af). */
  testRadiostation(bij: Punt): Bouwwerk | null {
    const direct = this.directBouwen;
    this.directBouwen = true;
    let b = this.radiostation;
    if (b) {
      if (!b.af) this.misschienMeteenAf(b);
    } else {
      const plek = this.beginPlekGebouw('radiostation', bij);
      b = this.plaatsRadiostation(plek.gx, plek.gy, 0);
    }
    this.directBouwen = direct;
    return b;
  }

  /** Een losse fakkel als bouwtekening neerzetten (sinds 0.19.0): 1 hout en 1 lap. Geeft hem, of null als het hier niet kan. */
  plaatsFakkel(gx: number, gy: number): Bouwwerk | null {
    if (!this.kanGebouw('fakkel', gx, gy)) return null;
    const { hout, leven } = instellingen.fakkel;
    // Precies in een boom (sinds 0.51.0): dan hangt hij in de boom (sluitAan zet hem daar als je in de buurt bent).
    const boom = this.boomOp(gx * this.vakje, gy * this.vakje);
    const b = this.maak('fakkel', this.gebouwDraai('fakkel', gx, gy), hout, leven);
    if (boom) this.zetInBoom(b, boom);
    this.misschienMeteenAf(b);
    return b;
  }

  // ---------------------------------------------------------------- fakkels in bomen (sinds 0.51.0, extra deel C)

  /** De boom (die er staat) met zijn midden precies op (x, y), of null. Voor een fakkel die in een boom hangt. */
  private boomOp(x: number, y: number): Boom | null {
    return this.bos.boomBij(x, y, 1.5);
  }

  /** De boom (die er staat, zonder fakkel) het dichtst bij (x, y), binnen fakkel.boomGrijp van zijn midden; of null. */
  boomVoorFakkel(x: number, y: number): Boom | null {
    return this.bos.boomBij(x, y, instellingen.fakkel.boomGrijp, (b) => !b.fakkel);
  }

  /**
   * Een losse fakkel hangt in deze boom: hij hangt onder de kruin (hij is er half onder te zien) en de boom wordt niet
   * meer omgehakt. Het licht komt van onder de boom (zie lichten).
   */
  private zetInBoom(b: Bouwwerk, boom: Boom): void {
    b.boom = boom;
    boom.fakkel = true;
    // Aan een tak aan de rand van de kruin (half eronder uit), net onder de kruin zelf.
    const tak = boom.kruin * 0.88;
    b.echt.setPosition(boom.x + tak * 0.8, boom.y + tak * 0.6).setDepth(this.hoogDiepte - 0.05);
    // De tekening ligt boven de bomen: die moet je kunnen zien zolang hij niet af is.
    b.plan.setDepth(this.hoogDiepte + 0.2);
  }

  /**
   * Testmenu (sinds 0.51.0): `aantal` fakkels in bomen rond (cx, cy), de dichtstbijzijnde bomen eerst (binnen `bereik`),
   * meteen af. Geeft hoeveel er hangen.
   */
  testBoomFakkels(cx: number, cy: number, aantal: number, bereik = 900): number {
    const bomen: Boom[] = [];
    this.bos.rondom(cx, cy, bereik, (boom) => {
      if (boom.staat === 'staat' && !boom.fakkel && (boom.x - cx) ** 2 + (boom.y - cy) ** 2 <= bereik * bereik) bomen.push(boom);
    });
    bomen.sort((a, b) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
    const direct = this.directBouwen;
    this.directBouwen = true;
    let gezet = 0;
    for (const boom of bomen) {
      if (gezet >= aantal) break;
      if (this.plaatsFakkel(boom.x / this.vakje, boom.y / this.vakje)) gezet++;
    }
    this.directBouwen = direct;
    return gezet;
  }

  // ---------------------------------------------------------------- de munitiekist (sinds 0.51.0, extra deel C)

  /** Staat (x, y) dicht genoeg bij de verdediging: een stuk muur of poort, een muurtoren of een uitkijktoren? */
  bijVerdediging(x: number, y: number): boolean {
    const p = { x, y };
    const grens = instellingen.munitiekist.bijMuur;
    for (const o of this.lijst) {
      if (o.soort !== 'muur' && o.soort !== 'muurtoren' && o.soort !== 'uitkijktoren') continue;
      // Een stuk muur: tot zijn rand (de muur is dik).
      const rand = o.soort === 'muur' ? instellingen.muur.dikte / 2 : 0;
      if (this.afstandTot(o, p) - rand <= grens) return true;
    }
    return false;
  }

  /** Een munitiekist als bouwtekening neerzetten (4 hout). Geeft hem, of null als het hier niet kan. */
  plaatsMunitiekist(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('munitiekist', gx, gy, hoek)) return null;
    const b = this.maak('munitiekist', this.gebouwDraai('munitiekist', gx, gy, hoek), instellingen.munitiekist.hout, levenVan({ soort: 'munitiekist' }));
    this.maakKistBordje(b);
    this.misschienMeteenAf(b);
    return b;
  }

  /** Het kleine bordje boven een munitiekist: hoeveel kogels erin liggen. */
  private maakKistBordje(b: Bouwwerk): void {
    this.maakBordje(b);
    b.bordje?.setFontSize(16);
  }

  /** Moet de lijst met munitiekisten opnieuw? (Als er een bijkomt, af is, kapot gaat of weg is.) */
  private kistVuil = true;
  private readonly kistLijst: Bouwwerk[] = [];
  /** Het vlak rond alle munitiekisten die af zijn: een zombie daarbuiten hoeft niets te bekijken. */
  private readonly kistVak = new Phaser.Geom.Rectangle();

  /** De munitiekisten die af zijn. Niet elk beeld opnieuw uitgerekend. */
  get kisten(): readonly Bouwwerk[] {
    if (this.kistVuil) {
      this.kistVuil = false;
      this.kistLijst.length = 0;
      let ax = Infinity;
      let ay = Infinity;
      let bx = -Infinity;
      let by = -Infinity;
      for (const b of this.lijst) {
        if (b.soort !== 'munitiekist' || !b.af) continue;
        this.kistLijst.push(b);
        ax = Math.min(ax, b.ax);
        ay = Math.min(ay, b.ay);
        bx = Math.max(bx, b.bx);
        by = Math.max(by, b.by);
      }
      const marge = 40;
      if (this.kistLijst.length > 0) this.kistVak.setTo(ax - marge, ay - marge, bx - ax + marge * 2, by - ay + marge * 2);
      else this.kistVak.setEmpty();
    }
    return this.kistLijst;
  }

  /**
   * Een zombie tegen een munitiekist: hij blijft ervoor staan (geduwd zoals bij een muur) en slaat erop. Geeft de kist,
   * of null. Mensen lopen er gewoon overheen (de held en overlevenden roepen dit niet aan).
   */
  kistTegen(p: Punt, straal: number): Bouwwerk | null {
    const lijst = this.kisten;
    if (lijst.length === 0 || !this.kistVak.contains(p.x, p.y)) return null;
    const r = instellingen.munitiekist.maat * 0.55;
    for (const b of lijst) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const minimaal = r + straal;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minimaal * minimaal) continue;
      const d = Math.sqrt(d2);
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      p.x = b.x + nx * minimaal;
      p.y = b.y + ny * minimaal;
      return b;
    }
    return null;
  }

  /** De dichtstbijzijnde munitiekist (af) met kogels erin, of null. Voor een bewaker 's nachts. */
  kistMetKogels(p: Punt): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.kisten) {
      if (b.inhoud <= 0) continue;
      const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /**
   * De dichtstbijzijnde munitiekist (af) waar minstens `vanaf` kogels bij kunnen (en die `mag`), of null. Voor een bouwer
   * die overdag kogels uit de wapenkamer brengt.
   */
  kistDieKogelsNodig(p: Punt, vanaf: number, mag?: (b: Bouwwerk) => boolean): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    const max = instellingen.munitiekist.max;
    for (const b of this.kisten) {
      if (max - b.inhoud < vanaf || (mag && !mag(b))) continue;
      const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Kogels uit een munitiekist nemen. Geeft hoeveel er echt waren. */
  neemUitKist(b: Bouwwerk, aantal: number): number {
    if (b.soort !== 'munitiekist' || !b.af) return 0;
    const eruit = Math.max(0, Math.min(aantal, b.inhoud));
    if (eruit <= 0) return 0;
    b.inhoud -= eruit;
    this.toonVoortgang(b);
    return eruit;
  }

  /** Kogels in een munitiekist leggen. Geeft hoeveel er pasten (wat niet past, houdt de gever). */
  legInKist(b: Bouwwerk, aantal: number): number {
    if (b.soort !== 'munitiekist' || !b.af) return 0;
    const erin = Math.max(0, Math.min(aantal, instellingen.munitiekist.max - b.inhoud));
    if (erin <= 0) return 0;
    b.inhoud += erin;
    this.toonVoortgang(b);
    return erin;
  }

  /**
   * Testmenu (sinds 0.51.0): `aantal` volle munitiekisten aan de binnenkant van de muren (verdeeld over de stukken die af
   * zijn), meteen af. Zonder muren: geen. Geeft hoeveel er staan.
   */
  testMunitiekisten(aantal: number): number {
    const stukken = this.lijst.filter((b) => b.soort === 'muur' && b.af && !b.poort);
    if (stukken.length === 0) return 0;
    const direct = this.directBouwen;
    this.directBouwen = true;
    const gezet: Bouwwerk[] = [];
    const stap = stukken.length / aantal;
    for (let i = 0; i < aantal; i++) {
      // Vanaf een stuk verderop langs de muur; kan het daar niet (een gebouw, een boom), dan bij het volgende stuk.
      for (let j = 0; j < stukken.length && gezet.length <= i; j++) {
        const s = stukken[(Math.floor(i * stap) + j) % stukken.length];
        // Een stukje naar binnen (naar het vuur), loodrecht op het stuk.
        const lengte = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1;
        let nx = -(s.by - s.ay) / lengte;
        let ny = (s.bx - s.ax) / lengte;
        if ((this.vuur.x - s.x) * nx + (this.vuur.y - s.y) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        for (const d of [44, 60, 80]) {
          const x = s.x + nx * d;
          const y = s.y + ny * d;
          // (Niet vlak naast een andere kist.)
          if (gezet.some((k) => Math.hypot(k.x - x, k.y - y) < 90)) continue;
          const b = this.plaatsMunitiekist(x / this.vakje, y / this.vakje, Math.atan2(ny, nx));
          if (!b) continue;
          b.inhoud = instellingen.munitiekist.max;
          this.toonVoortgang(b);
          gezet.push(b);
          break;
        }
      }
    }
    this.directBouwen = direct;
    return gezet.length;
  }

  // ---------------------------------------------------------------- de val (sinds 0.53.0, deel J)

  /**
   * Een val als bouwtekening neerzetten: een bouwer met een schep graaft de kuil uit en er komt hout voor de spiesen.
   * Geeft hem, of null als het hier niet kan.
   */
  plaatsVal(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('val', gx, gy, hoek)) return null;
    const b = this.maak('val', this.gebouwDraai('val', gx, gy, hoek), instellingen.val.hout, levenVan({ soort: 'val' }));
    b.graafNodig = instellingen.val.graafSeconden;
    b.graaf = 0;
    this.misschienMeteenAf(b);
    this.toonVoortgang(b);
    return b;
  }

  /** Moet de lijst met vallen opnieuw? (Als er een af is, vol raakt, weg is of leeggemaakt moet worden.) */
  private valVuil = true;
  private readonly valLijst: Bouwwerk[] = [];
  /** Het vlak rond alle vallen die werken: een zombie daarbuiten hoeft niets te bekijken. */
  private readonly valVak = new Phaser.Geom.Rectangle();

  /** De vallen die werken (af en niet vol). Niet elk beeld opnieuw uitgerekend. */
  get vallen(): readonly Bouwwerk[] {
    if (this.valVuil) {
      this.valVuil = false;
      this.valLijst.length = 0;
      const vol = instellingen.val.vol;
      for (const b of this.lijst) if (b.soort === 'val' && valWerkt(b, vol)) this.valLijst.push(b);
      const r = instellingen.val.maat;
      if (this.valLijst.length === 0) this.valVak.setEmpty();
      else {
        const xs = this.valLijst.map((b) => b.x);
        const ys = this.valLijst.map((b) => b.y);
        const ax = Math.min(...xs) - r;
        const ay = Math.min(...ys) - r;
        this.valVak.setTo(ax, ay, Math.max(...xs) + r - ax, Math.max(...ys) + r - ay);
      }
    }
    return this.valLijst;
  }

  /** De val (die werkt) waar een zombie op (x, y) in valt, of null. `niet`: een val waar hij net uit klom. */
  valOnder(x: number, y: number, niet: Bouwwerk | null = null): Bouwwerk | null {
    const lijst = this.vallen;
    if (lijst.length === 0 || !this.valVak.contains(x, y)) return null;
    const r = instellingen.val.valStraal;
    for (const b of lijst) {
      if (b === niet) continue;
      if ((b.x - x) ** 2 + (b.y - y) ** 2 < r * r) return b;
    }
    return null;
  }

  /** De val (af, ook als hij vol is) het dichtst bij p, binnen `bereik` (om erop te tikken), of null. */
  valBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const v of this.lijst) {
      if (v.soort !== 'val' || !v.af) continue;
      const d = this.afstandTot(v, p);
      if (d <= afstand) {
        afstand = d;
        beste = v;
      }
    }
    return beste;
  }

  /** Een zombie viel in deze val en ging dood: er ligt er één meer in (vol: de volgende lopen eroverheen). */
  valtErin(b: Bouwwerk): void {
    if (b.soort !== 'val' || !b.af) return;
    b.inhoud = valErbij(b, instellingen.val.vol);
    if (b.inhoud >= instellingen.val.vol) this.valVuil = true;
    this.toonVoortgang(b);
  }

  /**
   * Een nieuwe dag (sinds 0.53.0): een volle val moet leeggemaakt worden en nieuwe spiesen krijgen. Hij wordt weer een
   * tekening: een bouwer met een schep graaft hem leeg en er komt weer hout voor de spiesen. Geeft hoeveel vallen dat zijn.
   */
  vallenNaDeNacht(): number {
    let n = 0;
    for (const b of this.lijst) {
      if (b.soort !== 'val' || !moetLeeg(b, instellingen.val.vol)) continue;
      b.af = false;
      b.hout = 0;
      b.inhoud = 0;
      b.gratis = false;
      b.graaf = 0;
      b.graafNodig = instellingen.val.leegSeconden;
      this.toonVoortgang(b);
      n++;
    }
    if (n > 0) this.werkMuurVakBij();
    return n;
  }

  /**
   * Testmenu (sinds 0.53.0): `aantal` vallen in een kring rond het vuur (op de weg van de zombies), meteen af. Kan een plek
   * niet (een boom, een gebouw), dan iets verder naar buiten of binnen. Geeft hoeveel er staan.
   */
  testVallen(aantal: number, straal: number): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    let gezet = 0;
    for (let i = 0; i < aantal; i++) {
      const hoek = (i / aantal) * Math.PI * 2 + Math.PI / aantal;
      for (const d of [0, 30, -30, 60, -60, 90]) {
        const x = this.vuur.x + Math.cos(hoek) * (straal + d);
        const y = this.vuur.y + Math.sin(hoek) * (straal + d);
        if (this.plaatsVal(x / this.vakje, y / this.vakje, hoek)) {
          gezet++;
          break;
        }
      }
    }
    this.directBouwen = direct;
    return gezet;
  }

  /** Testmenu (sinds 0.53.0): alle vallen die af zijn helemaal vol (om het leegmaken te testen). Geeft hoeveel. */
  vulVallen(): number {
    let n = 0;
    for (const b of this.lijst) {
      if (b.soort !== 'val' || !b.af) continue;
      b.inhoud = instellingen.val.vol;
      this.toonVoortgang(b);
      n++;
    }
    this.valVuil = true;
    return n;
  }

  /**
   * Testmenu (sinds 0.19.0): `aantal` losse fakkels in een kring rond (cx, cy), meteen af (zonder hout of lappen).
   * Kan een plek niet (een boom, een gebouw), dan iets verder naar buiten of binnen.
   */
  testFakkels(cx: number, cy: number, straal: number, aantal: number): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    let gezet = 0;
    for (let i = 0; i < aantal; i++) {
      const h = (i / aantal) * Math.PI * 2 + Math.random() * 0.2;
      for (const d of [0, 40, -40, 80, -80, 120]) {
        const r = straal + d;
        if (this.plaatsFakkel((cx + Math.cos(h) * r) / this.vakje, (cy + Math.sin(h) * r) / this.vakje)) {
          gezet++;
          break;
        }
      }
    }
    this.directBouwen = direct;
    return gezet;
  }

  // ---------------------------------------------------------------- je eigen woning (sinds 0.49.0, deel I)

  /** Je woning die af is (het hoogste niveau), of null. */
  get woning(): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    for (const b of this.lijst) if (b.soort === 'woning' && b.af && (!beste || (b.woningNiveau ?? 2) > (beste.woningNiveau ?? 2))) beste = b;
    return beste;
  }

  /** Een getekend (volgend) niveau van je woning, of null. */
  get woningPlan(): Bouwwerk | null {
    return this.lijst.find((b) => b.soort === 'woning' && !b.af) ?? null;
  }

  /** Je woning (af, of een tekening) binnen `bereik` van p, of null (voor een tik). */
  woningBij(p: Punt, bereik: number): Bouwwerk | null {
    const b = this.woning ?? this.woningPlan;
    return b && this.afstandTot(b, p) <= bereik ? b : null;
  }

  /** Het niveau van het kamp (1: alleen het vuur; zie woning.ts). */
  get kampNiveau(): number {
    return kampNiveau(this.lijst.filter((b) => b.soort === 'woning').map((b) => ({ af: b.af, niveau: b.woningNiveau ?? 2 })));
  }

  /** Je woning als bouwtekening neerzetten (een bankje: niveau 2). Eén per kamp, naast het vuur. Geeft hem, of null. */
  plaatsWoning(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('woning', gx, gy, hoek)) return null;
    const b = this.maakWoning(this.gebouwDraai('woning', gx, gy, hoek), 2);
    this.misschienMeteenAf(b);
    return b;
  }

  /** Een woning-tekening van dit niveau, met wat dat niveau kost. */
  private maakWoning(draai: Gedraaid, niveau: number): Bouwwerk {
    const k = kostenNaar(niveau - 1) ?? { hout: 0, lappen: 0, steen: 0 };
    const b = this.maak('woning', draai, k.hout, levenVan({ soort: 'woning' }));
    b.woningNiveau = niveau;
    b.lappenNodig = k.lappen;
    if (k.steen > 0) {
      b.steenNodig = k.steen;
      b.steen = 0;
    }
    this.zetWoningBeeld(b);
    this.toonVoortgang(b);
    return b;
  }

  /** Het geschilderde plaatje bij het niveau van deze woning. */
  private zetWoningBeeld(b: Bouwwerk): void {
    if (b.draai) b.echt.setTexture(uiterlijk.gebouwTextuur(this.scene, woningVerf(b.woningNiveau ?? 2), b.draai.hoek));
  }

  /**
   * Je woning een niveau hoger: een tekening van het volgende niveau precies over de woning heen. De oude woning blijft
   * staan tot alles erin zit. Geeft de tekening, of null (geen woning, al het hoogste niveau, of er ligt al een tekening).
   */
  verbeterWoning(): Bouwwerk | null {
    const oud = this.woning;
    if (!oud?.draai || this.woningPlan) return null;
    const niveau = (oud.woningNiveau ?? 2) + 1;
    if (niveau > HOOGSTE_NIVEAU) return null;
    const b = this.maakWoning({ ...oud.draai }, niveau);
    this.overWoning(b, oud);
    this.misschienMeteenAf(b);
    return b;
  }

  /** De tekening ligt over de oude woning: de tekening (doorschijnend) en het groeiende plaatje erboven. */
  private overWoning(b: Bouwwerk, oud: Bouwwerk): void {
    b.vervangt = oud;
    b.plan.setDepth(this.diepte + 0.2);
    b.echt.setDepth(this.diepte + 0.05);
    this.toonVoortgang(b);
  }

  /** Een woning is af: de woning die hij vervangt gaat weg (er komt niets terug: hij is opgegaan in de nieuwe), en het kamp groeit. */
  private woningAf(b: Bouwwerk): void {
    for (const o of [...this.lijst]) {
      if (o === b || o.soort !== 'woning' || (o !== b.vervangt && !o.af)) continue;
      this.lijst.splice(this.lijst.indexOf(o), 1);
      this.verwijderBeeld(o);
    }
    b.vervangt = undefined;
    b.echt.setDepth(this.diepte);
    b.plan.setDepth(this.diepte - 0.1);
    this.werkVastBij();
    this.kampNiveauVeranderd(this.kampNiveau, true);
  }

  /** Testmenu: het kamp een niveau hoger, meteen af en gratis (zet de woning naast het vuur als die er nog niet is). */
  testWoning(bij: Punt): Bouwwerk | null {
    const direct = this.directBouwen;
    this.directBouwen = true;
    let b: Bouwwerk | null = this.woningPlan;
    if (b) this.misschienMeteenAf(b);
    else if (this.woning) b = this.verbeterWoning();
    else {
      const plek = this.beginPlekGebouw('woning', bij);
      b = this.plaatsWoning(plek.gx, plek.gy, 0);
    }
    this.directBouwen = direct;
    return b;
  }

  /** Testmenu (sinds 0.21.0): een gebouw meteen af neerzetten, op de eerste vrije plek bij `bij`. */
  testGebouw(soort: 'wapenkamer' | TaakSoort, bij: Punt): Bouwwerk | null {
    const direct = this.directBouwen;
    this.directBouwen = true;
    const plek = this.beginPlekGebouw(soort, bij);
    const b = this.plaatsOpslag(plek.gx, plek.gy, 0, soort);
    this.directBouwen = direct;
    return b;
  }

  /** Testmenu (sinds 0.32.0): een omroepmast bij p, meteen af en gratis. Staat er al een, dan blijft het die. */
  testMast(bij: Punt): Bouwwerk | null {
    if (this.omroepmast) return this.omroepmast;
    const direct = this.directBouwen;
    this.directBouwen = true;
    const plek = this.beginPlekGebouw('omroepmast', bij);
    const b = this.plaatsOmroepmast(plek.gx, plek.gy, 0);
    this.directBouwen = direct;
    return b;
  }

  /** Een brug als bouwtekening neerzetten (sinds 0.26.0). Geeft hem, of null als het hier niet kan. */
  plaatsBrug(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('brug', gx, gy, hoek)) return null;
    const b = this.maak('brug', this.gebouwDraai('brug', gx, gy, hoek), instellingen.brug.hout, instellingen.brug.leven);
    this.misschienMeteenAf(b);
    return b;
  }

  // ---------------------------------------------------------------- torens (sinds 0.29.0, K17)

  /** Een uitkijktoren als bouwtekening neerzetten: los, overal waar een gebouw mag. Zombies lopen eronder door. */
  plaatsUitkijktoren(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('uitkijktoren', gx, gy, hoek)) return null;
    const b = this.maak('uitkijktoren', this.gebouwDraai('uitkijktoren', gx, gy, hoek), instellingen.uitkijktoren.hout, levenVan({ soort: 'uitkijktoren' }));
    this.misschienMeteenAf(b);
    return b;
  }

  /** Zo ver ziet een uitkijktoren op p: vanaf een heuvel verder (zoals schieten). */
  zichtVan(p: Punt): number {
    return instellingen.uitkijktoren.zicht * landschap.bereikFactor(p.x, p.y);
  }

  /** De uitkijktoren die af is bij p (binnen `bereik`), of null. */
  uitkijktorenBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      if (b.soort !== 'uitkijktoren' || !b.af) continue;
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** De muurtoren op dit stuk muur (getekend of af), of null. */
  torenOp(stuk: Bouwwerk): Bouwwerk | null {
    for (const b of this.lijst) if (b.soort === 'muurtoren' && b.drager === stuk) return b;
    return null;
  }

  /** Het vierkant van een muurtoren op dit stuk muur: midden op het stuk, in dezelfde hoek als de muur. */
  private torenDraai(stuk: Bouwwerk): Gedraaid {
    const h = maatVan('muurtoren').diep / 2;
    const hoek = Math.atan2(stuk.by - stuk.ay, stuk.bx - stuk.ax);
    return { cx: (stuk.ax + stuk.bx) / 2, cy: (stuk.ay + stuk.by) / 2, hoek, lax: -h, lay: -h, lbx: h, lby: h };
  }

  /**
   * Kan er een muurtoren op dit stuk muur? Op een stuk muur (getekend of af), niet op een poort of een stuk met een trap
   * (de toren zou de trap afsluiten), niet vlak naast een andere toren, en niet over een gebouw, het vuur of een boom.
   */
  kanMuurtoren(stuk: Bouwwerk): boolean {
    if (stuk.soort !== 'muur' || stuk.poort || stuk.trap || !this.lijst.includes(stuk) || this.torenOp(stuk)) return false;
    const g = this.torenDraai(stuk);
    for (const o of this.lijst) {
      if (o.soort === 'muurtoren' && o.draai && Math.hypot(o.draai.cx - g.cx, o.draai.cy - g.cy) < instellingen.muurtoren.afstand) return false;
      if (o.soort !== 'muur' && o.soort !== 'muurtoren' && o.draai && raken(g, o.draai, 2)) return false;
    }
    for (const t of this.extraBezet()) if (raken(g, t, 2)) return false;
    if (totGedraaid(this.vuur.x, this.vuur.y, g) < instellingen.kampvuur.botsStraal + 4) return false;
    return !this.opBoom((x, y) => totGedraaid(x, y, g), 0, omhulsel(g));
  }

  /** Een muurtoren als bouwtekening op dit stuk muur. Geeft hem, of null als het hier niet kan. */
  plaatsMuurtoren(stuk: Bouwwerk): Bouwwerk | null {
    if (!this.kanMuurtoren(stuk)) return null;
    const { hout, leven } = instellingen.muurtoren;
    const b = this.maak('muurtoren', this.torenDraai(stuk), hout, leven);
    b.drager = stuk;
    // Een muurtoren heeft altijd een fakkel (sinds 0.38.0); de speler kan hem weghalen.
    b.fakkel = { beeld: null };
    this.misschienMeteenAf(b);
    return b;
  }

  /** Kan op dit bouwwerk een fakkel (sinds 0.38.0): een stuk muur (geen poort) of een muurtoren. */
  kanFakkel(b: Bouwwerk): boolean {
    return (b.soort === 'muur' && !b.poort) || b.soort === 'muurtoren';
  }

  /** De fakkel op een stuk muur of een muurtoren aan of uit (sinds 0.38.0, gratis). Geeft true als er nu een staat. */
  wisselFakkel(b: Bouwwerk): boolean {
    if (!this.kanFakkel(b)) return false;
    if (b.fakkel) {
      b.fakkel.beeld?.destroy();
      b.fakkel = undefined;
    } else b.fakkel = { beeld: null };
    this.toonVoortgang(b);
    this.lichtVuil = true;
    return !!b.fakkel;
  }

  /** Kan er nu hout naartoe? Een muurtoren pas als het stuk muur eronder af is (anders staat hij nergens op). */
  bouwbaar(b: Bouwwerk): boolean {
    return b.soort !== 'muurtoren' || !b.drager || b.drager.af;
  }

  /** De muurtoren die staat en waar p op staat (binnen zijn vierkant, `marge` van de rand), of null. */
  torenOnder(p: Punt, marge: number): Bouwwerk | null {
    for (const t of this.torens) {
      const d = t.draai;
      if (!d) continue;
      const q = lokaal(p.x, p.y, d);
      if (q.x >= d.lax + marge && q.x <= d.lbx - marge && q.y >= d.lay + marge && q.y <= d.lby - marge) return t;
    }
    return null;
  }

  /**
   * Zoveel verder schiet wie op p staat (sinds 0.29.0 op één plek): vanaf een heuvel verder (verborgen, sinds 0.26.0),
   * en boven op een muurtoren ook (muurtoren.bereik). Op de grond telt een toren niet (dan sta je ernaast).
   */
  reikFactor(x: number, y: number, boven: boolean): number {
    const toren = boven && this.torens.length > 0 && this.torenOnder({ x, y }, 0) ? instellingen.muurtoren.bereik : 1;
    return landschap.bereikFactor(x, y) * toren;
  }

  /** Het dichtstbijzijnde punt op een muurtoren die staat (`marge` binnen de rand), als dat binnen `bereik` van p ligt. */
  torenPlek(p: Punt, marge: number, bereik: number): Punt | null {
    let beste: Punt | null = null;
    let afstand = bereik;
    for (const t of this.torens) {
      const d = t.draai;
      if (!d) continue;
      const q = lokaal(p.x, p.y, d);
      const w = wereld(Phaser.Math.Clamp(q.x, d.lax + marge, d.lbx - marge), Phaser.Math.Clamp(q.y, d.lay + marge, d.lby - marge), d);
      const a = Math.hypot(w.x - p.x, w.y - p.y);
      if (a < afstand) {
        afstand = a;
        beste = w;
      }
    }
    return beste;
  }

  /**
   * Testmenu "Bouw torens": een muurtoren op twee stukken van de muur (eerst een ommuring rond het vuur als er nog geen
   * muur is) en een uitkijktoren bij het kamp, meteen af. Geeft hoeveel torens erbij kwamen.
   */
  testTorens(cx: number, cy: number): number {
    if (!this.lijst.some((b) => b.soort === 'muur' && b.af)) this.testRing(cx, cy, instellingen.testmenu.ringStraal);
    const direct = this.directBouwen;
    this.directBouwen = true;
    let gezet = 0;
    // Eerst de stukken het verst van elkaar (links en rechts van het vuur), dan de rest.
    const stukken = this.lijst.filter((b) => b.soort === 'muur' && b.af).sort((a, b) => Math.abs(b.x - cx) - Math.abs(a.x - cx));
    for (const s of stukken) {
      if (gezet >= 2) break;
      if (this.plaatsMuurtoren(s)) gezet++;
    }
    const plek = this.beginPlekGebouw('uitkijktoren', { x: cx + instellingen.testmenu.uitkijkAfstand, y: cy - instellingen.testmenu.uitkijkAfstand });
    if (this.plaatsUitkijktoren(plek.gx, plek.gy)) gezet++;
    this.directBouwen = direct;
    return gezet;
  }

  /** Een proviandhut als bouwtekening neerzetten (sinds 0.15.0, van hout). Geeft hem, of null als het hier niet kan. */
  plaatsProviandhut(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    // Er is maar één proviand: geen tweede tekening, en niet als de hut er al staat.
    if (this.proviandhutGepland || !this.magProviandhut() || !this.kanGebouw('proviand', gx, gy, hoek)) return null;
    const b = this.maak('proviand', this.gebouwDraai('proviand', gx, gy, hoek), instellingen.proviand.hut.hout, levenVan({ soort: 'proviand' }));
    this.misschienMeteenAf(b);
    return b;
  }

  /**
   * De keuken als bouwtekening neerzetten (sinds 0.44.0, deel E: de proviandhut uitbouwen, van hout). Alleen als de
   * proviand een hut is, en er kan er maar één zijn. Geeft hem, of null als het hier niet kan.
   */
  plaatsKeuken(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (this.keukenGepland || !this.magKeuken() || !this.kanGebouw('keuken', gx, gy, hoek)) return null;
    const b = this.maak('keuken', this.gebouwDraai('keuken', gx, gy, hoek), instellingen.proviand.keuken.hout, levenVan({ soort: 'keuken' }));
    this.misschienMeteenAf(b);
    return b;
  }

  /** Staat er een tekening van een keuken? (Er kan er maar één zijn.) */
  get keukenGepland(): boolean {
    return this.lijst.some((b) => b.soort === 'keuken');
  }

  /** Staat er een tekening van een proviandhut? (Er kan er maar één zijn.) */
  get proviandhutGepland(): boolean {
    return this.lijst.some((b) => b.soort === 'proviand');
  }

  /** Een bouwwerk maken: een muur (een lijnstuk) of een gebouw (gedraaid, sinds 0.14.0). */
  /** Een stuk muur wordt van steen (sinds 0.26.0): ander plaatje, en ook steen nodig. */
  private maakSteen(b: Bouwwerk, steenNodig: number): void {
    b.stenen = true;
    b.steenNodig = steenNodig;
    b.steen = 0;
    // (Een stenen toren, sinds 0.49.0, deel I: zijn eigen geschilderde plaatje.)
    if (b.soort === 'muurtoren' && b.draai) b.echt.setTexture(uiterlijk.gebouwTextuur(this.scene, 'stenenToren', b.draai.hoek));
    else b.echt.setTexture(uiterlijk.steenMuurTextuur(this.scene));
    this.toonVoortgang(b);
  }

  /**
   * Kan dit van steen worden? Een houten stuk muur dat af is (sinds 0.33.0; geen poort), of (sinds 0.49.0, deel I) een
   * houten muurtoren die af is: die wordt een stenen toren. Niet als het al bezig is.
   */
  kanOmbouwen(b: Bouwwerk): boolean {
    if (b.soort === 'muurtoren') return b.af && !b.stenen && !b.ombouw;
    return b.soort === 'muur' && b.af && !b.stenen && !b.poort && !b.ombouw;
  }

  /** Waar de held is (de scène vult dit in; null als hij dood is). */
  heldPlek: () => Punt | null = () => null;

  /**
   * Zoveel bewakers passen er op deze muurtoren (sinds 0.49.0, deel I): op een houten toren 1, op een stenen toren 2,
   * maar staat de held op de stenen toren, dan neemt hij er een plek in.
   */
  torenPlekken(t: Bouwwerk): number {
    if (!t.stenen) return instellingen.muurtoren.plekken;
    const h = this.heldPlek();
    return instellingen.muurtoren.steenPlekken - (h && this.torenOnder(h, 0) === t ? 1 : 0);
  }

  /** Testmenu (sinds 0.49.0, deel I): alle houten muurtorens die af zijn meteen van steen (gratis). Geeft hoeveel. */
  testTorensSteen(): number {
    const direct = this.directBouwen;
    this.directBouwen = true;
    let n = 0;
    for (const t of this.lijst.filter((b) => b.soort === 'muurtoren' && this.kanOmbouwen(b))) n += this.maakVanSteen(t);
    this.directBouwen = direct;
    return n;
  }

  /** De stukken die van steen worden als je op dit stuk tikt: de hele muur die in één keer getrokken is (sinds 0.33.0). */
  ombouwStukken(b: Bouwwerk): Bouwwerk[] {
    return (b.groep ?? [b]).filter((s) => this.lijst.includes(s) && this.kanOmbouwen(s));
  }

  /**
   * Een houten muur wordt van steen (sinds 0.33.0): over elk houten stuk van die muur (af, geen poort) komt een
   * tekening. Het houten stuk blijft staan en houdt iedereen tegen tot al zijn steen er ligt (steen.ombouwSteen per
   * stuk; het hout en de lap zitten er al in); dan is het een stenen stuk. Met "Direct bouwen" meteen af (gratis: geen
   * steen terug bij afbreken). Geeft hoeveel stukken.
   */
  maakVanSteen(b: Bouwwerk): number {
    const stukken = this.ombouwStukken(b);
    for (const s of stukken) {
      this.zetOmbouw(s, s.soort === 'muurtoren' ? instellingen.muurtoren.steen : instellingen.steen.ombouwSteen, 0);
      if (this.directBouwen && s.ombouw) {
        s.gratis = true;
        s.ombouw.steen = s.ombouw.nodig;
        this.ombouwAf(s);
      }
    }
    return stukken.length;
  }

  /** De tekening voor steen over een houten stuk leggen (ook bij laden), met het stenen plaatje dat meegroeit. */
  private zetOmbouw(b: Bouwwerk, nodig: number, steen: number): void {
    b.ombouw?.beeld?.destroy();
    // Even groot als het houten plaatje (beide plaatjes zijn even groot): dezelfde plek, hoek en schaal. (Een stenen
    // toren, sinds 0.49.0: het geschilderde plaatje van de stenen toren, boven de houten toren.)
    const beeld = (
      b.soort === 'muurtoren' && b.draai
        ? uiterlijk.gebouw(this.scene, 'stenenToren', b.draai.hoek).setPosition(b.echt.x, b.echt.y)
        : this.scene.add.image(b.echt.x, b.echt.y, uiterlijk.steenMuurTextuur(this.scene)).setScale(b.echt.scaleX, b.echt.scaleY)
    )
      .setRotation(b.echt.rotation)
      .setDepth(b.echt.depth + 0.05);
    b.ombouw = { nodig, steen: Math.min(nodig, steen), beeld };
    this.toonVoortgang(b);
  }

  /** Alle steen ligt er (sinds 0.33.0): het houten stuk wordt een stenen stuk. De schade blijft (evenveel minder leven). */
  private ombouwAf(b: Bouwwerk): void {
    const o = b.ombouw;
    if (!o) return;
    o.beeld?.destroy();
    b.ombouw = undefined;
    const oudMax = b.max;
    this.maakSteen(b, o.nodig);
    b.steen = o.nodig;
    // (Een stenen muur of, sinds 0.49.0, een stenen toren.)
    b.max = levenVan(b);
    b.leven = Math.min(b.max, Math.max(1, b.leven + (b.max - oudMax)));
    geluid.speel('stukAf', b);
    this.toonVoortgang(b);
    if (b.leven < b.max) this.naSchade(b);
  }

  /**
   * De tekening voor steen weer weghalen (sinds 0.33.0, bij weghalen): het houten stuk blijft gewoon staan, de steen die
   * er al lag komt terug (op de grond).
   */
  stopOmbouw(b: Bouwwerk): void {
    const o = b.ombouw;
    if (!o) return;
    o.beeld?.destroy();
    b.ombouw = undefined;
    if (o.steen > 0) this.legSteenBlokken(b.x, b.y, o.steen);
    this.toonVoortgang(b);
  }

  /**
   * Een tent ombouwen tot houten hut (sinds 0.33.0): een tekening van de hut precies over de tent. De tent blijft
   * staan (er wordt gewoon in geslapen) tot al het hout er ligt; dan wordt de tent een hut. Geeft de tekening, of null
   * als er voor deze tent al een hut getekend staat.
   */
  ombouwTent(t: { x: number; y: number; draai: Gedraaid; eigen: boolean; hut?: boolean }): Bouwwerk | null {
    // (Niet de eigen tent: die blijft een tent, ook bij game over. En een hut is al een hut.)
    if (t.eigen || t.hut || this.hutOver(t)) return null;
    const b = this.maak('hut', this.gebouwDraai('hut', t.x / this.vakje, t.y / this.vakje, t.draai.hoek), instellingen.hut.ombouwHout, levenVan({ soort: 'hut' }));
    this.overTent(b);
    this.misschienMeteenAf(b);
    return b;
  }

  /** De tekening van een hut over deze tent (sinds 0.33.0), of null. */
  hutOver(t: { x: number; y: number }): Bouwwerk | null {
    return this.lijst.find((b) => b.tentOmbouw && b.draai && Math.abs(b.draai.cx - t.x) < 1 && Math.abs(b.draai.cy - t.y) < 1) ?? null;
  }

  /**
   * Een tent, hut, proviandhut of keuken is kapotgeslagen (sinds 0.54.0, deel A): er ligt weer een lege tekening op dezelfde
   * plek, voor de volle prijs. Zonder de regels voor plaatsen: wat er stond, mocht er staan. Lag er al een hut-tekening over
   * de tent, dan wordt dat de tekening (nu van een hele nieuwe hut).
   */
  tekenOpnieuw(soort: 'tent' | 'hut' | 'proviand' | 'keuken', plek: { cx: number; cy: number; hoek: number }): Bouwwerk {
    const over = soort === 'tent' ? this.hutOver({ x: plek.cx, y: plek.cy }) : null;
    if (over) {
      over.tentOmbouw = false;
      over.nodig = instellingen.hut.hout;
      over.plan.setDepth(this.diepte - 0.1);
      over.echt.setDepth(this.diepte);
      this.toonVoortgang(over);
      return over;
    }
    const nodig =
      soort === 'tent' ? instellingen.lappen.perTent : soort === 'hut' ? instellingen.hut.hout : soort === 'keuken' ? instellingen.proviand.keuken.hout : instellingen.proviand.hut.hout;
    return this.maak(soort, this.gebouwDraai(soort, plek.cx / this.vakje, plek.cy / this.vakje, plek.hoek), nodig, levenVan({ soort }));
  }

  /** De tekening van een tent of hut met zijn midden op (x, y) (sinds 0.54.0), of null. */
  tentTekeningOp(x: number, y: number): Bouwwerk | null {
    return this.lijst.find((b) => (b.soort === 'tent' || b.soort === 'hut') && !!b.draai && Math.abs(b.draai.cx - x) < 1 && Math.abs(b.draai.cy - y) < 1) ?? null;
  }

  /** Een hut-tekening ligt over een tent (die even diep ligt): de tekening en de groeiende hut erboven. */
  private overTent(b: Bouwwerk): void {
    b.tentOmbouw = true;
    b.plan.setDepth(this.diepte + 0.05);
    b.echt.setDepth(this.diepte + 0.06);
  }

  /** Een houten hut als bouwtekening neerzetten (sinds 0.33.0), zoals een tent maar van hout. */
  plaatsHut(gx: number, gy: number, hoek = 0): Bouwwerk | null {
    if (!this.kanGebouw('hut', gx, gy, hoek)) return null;
    const b = this.maak('hut', this.gebouwDraai('hut', gx, gy, hoek), instellingen.hut.hout, levenVan({ soort: 'hut' }));
    this.misschienMeteenAf(b);
    return b;
  }

  private maak(soort: BouwSoort, vorm: Vorm | Gedraaid, nodig: number, leven: number): Bouwwerk {
    const draai = 'cx' in vorm ? vorm : undefined;
    const v: Vorm = draai ? omhulsel(draai) : (vorm as Vorm);
    // De tekening ligt boven al het hout (sinds 0.11.0): een stuk dat nog niet af is, zie je altijd, ook als het
    // tussen twee stukken zit die al af zijn.
    const plan = uiterlijk.bouwStuk(this.scene, soort, 'plan').setDepth(this.diepte + 0.2);
    // Sinds 0.28.0 zijn de gebouwen geschilderd (gebouwVerf.ts): het echte plaatje groeit mee met het hout (of de
    // lappen) en ligt met zijn draaipunt op het midden van het gebouw zelf (zonder de strook).
    const geschilderd = draai && (soort === 'tent' || soort === 'hut' || soort === 'proviand' || soort === 'keuken' || soort === 'opslag' || soort === 'muurtoren' || soort === 'uitkijktoren' || isHuis(soort));
    const echt = (
      geschilderd && draai
        ? uiterlijk.gebouw(this.scene, soort as GeschilderdSoort, draai.hoek)
        : uiterlijk.bouwStuk(this.scene, soort === 'fakkel' ? 'fakkel' : soort, 'hout')
      // Een muurtoren boven de muur; een uitkijktoren hoog boven alles (zombies en de held lopen eronder door).
    ).setDepth(soort === 'uitkijktoren' ? this.hoogDiepte : soort === 'muurtoren' ? this.diepte + 0.3 : this.diepte);
    const opDraaipunt = !!geschilderd;
    const m = draai ? midden(draai) : { x: (v.ax + v.bx) / 2, y: (v.ay + v.by) / 2 };
    // Sinds 0.19.0 kosten een stuk muur en een losse fakkel ook lappen.
    // Een taakgebouw (sinds 0.21.0) kan ook lappen kosten.
    const lappenNodig = soort === 'muur' ? instellingen.muur.lappenPerStuk : soort === 'fakkel' ? instellingen.fakkel.lappen : isTaak(soort) ? instellingen.taken.kosten[soort].lappen : 0;
    const b = { soort, ax: v.ax, ay: v.ay, bx: v.bx, by: v.by, x: m.x, y: m.y, nodig, hout: 0, lappenNodig, lappen: 0, af: false, leven, max: leven, inhoud: 0, plan, echt, draai, voorwerpen: [] } as Bouwwerk;
    koppelTellers(b);
    if (draai) {
      // Een gebouw: de plaatjes draaien mee. De tekening ligt op het midden van het hele vlak (bij een tent met de
      // strook), het doek van een tent op het midden van de tent zelf (het draaipunt).
      plan.setPosition(m.x, m.y).setRotation(draai.hoek);
      echt.setPosition(opDraaipunt ? draai.cx : m.x, opDraaipunt ? draai.cy : m.y).setRotation(draai.hoek);
    } else {
      for (const beeld of [plan, echt]) this.zetNeer(beeld, b);
    }
    // Een weg (sinds 0.49.0, deel I) ligt op de grond: onder alles wat loopt of ligt.
    // (Een gracht en een tunnel, sinds 0.50.0, ook; een weg door een tunnel ligt erbovenop.)
    if (soort === 'straat' || isGraaf(soort)) {
      plan.setDepth(this.grondDiepte + 0.1);
      echt.setDepth(this.grondDiepte - (soort === 'tunnel' ? 0.05 : soort === 'gracht' ? 0.02 : 0));
    }
    // Een val (sinds 0.53.0, deel J) is een kuil: op de grond, onder alles wat loopt of ligt.
    if (soort === 'val') {
      plan.setDepth(this.grondDiepte + 0.1);
      echt.setDepth(this.grondDiepte);
    }
    // Een stuk tunnel onder de berg (sinds 0.50.0): doorschijnend, zodat je ziet dat hij eronder door loopt.
    if (soort === 'tunnel' && landschap.op(m.x, m.y) === BERG) echt.setAlpha(0.5);
    // Bij een tent (en een proviandhut) ligt de tekening onder het plaatje: het stuk dat al af is, ziet er echt uit.
    // Een muurtoren (sinds 0.29.0) staat op de muur: zijn tekening ligt boven de muur, onder de toren zelf.
    if (opDraaipunt) plan.setDepth(soort === 'muurtoren' ? this.diepte + 0.2 : this.diepte - 0.1);
    // Wat het is en waar de ingang zit (sinds 0.24.0); een drempel vóór de deur als hij af is.
    if (draai) {
      b.voorkant = this.maakVoorkant(soort, this.diepte + 0.25);
      this.zetVoorkant(b.voorkant, soort, draai);
      // (Alleen met een ingang: de omroepmast heeft er geen.)
      if (isHuis(soort) && strookVan(soort) > 0) {
        const strook = strookVan(soort);
        // Zo breed als de deur (sinds 0.28.0 hooguit 34: een barak is breed, maar de deur niet).
        const drempel = uiterlijk.drempel(this.scene, Math.min(34, (draai.lby - draai.lay) * 0.45)).setDepth(this.diepte + 0.1);
        const p = wereld(draai.lbx - strook + 3.5, 0, draai);
        b.drempel = drempel.setPosition(p.x, p.y).setRotation(draai.hoek);
      }
    }
    this.toonVoortgang(b);
    this.lijst.push(b);
    return b;
  }

  /** Het icoon en de ingangspijl van een gebouw (de pijl alleen als het een ingang heeft). Niet voor een losse fakkel. */
  private maakVoorkant(soort: GebouwSoort | BouwSoort, diepte: number): Voorkant {
    // Een brug heeft (nog) geen eigen icoon.
    // (Een weg, sinds 0.49.0, ook niet: die is een lijn.)
    // (Een gracht en een tunnel, sinds 0.50.0, ook niet.)
    // (De munitiekist, sinds 0.51.0, ook niet: hij is klein, zoals een fakkel.)
    // (De val, sinds 0.53.0, ook niet.)
    if (soort === 'fakkel' || soort === 'munitiekist' || soort === 'val' || soort === 'muur' || soort === 'brug' || soort === 'straat' || isGraaf(soort)) return { teken: null, pijl: null };
    // (De keuken, sinds 0.44.0, heeft geen eigen icoon: die van de proviand. Sinds 0.49.0: de steengroeve het houweel,
    // je woning de hut.)
    const naam = soort === 'keuken' ? 'proviand' : soort === 'steengroeve' ? 'houweel' : soort === 'woning' ? 'hut' : soort;
    const teken = icoon(this.scene, naam as IcoonNaam, 48).setAlpha(0.55).setDepth(diepte);
    const pijl = strookVan(soort) > 0 ? uiterlijk.ingangPijl(this.scene).setDepth(diepte + 0.01) : null;
    return { teken, pijl };
  }

  /**
   * Icoon midden op het gebouw zelf (rechtop, zodat je het altijd kunt lezen), zo groot als past; de pijl midden in de
   * strook vóór de ingang, naar binnen gericht: hij draait mee met het gebouw.
   */
  private zetVoorkant(v: Voorkant, soort: GebouwSoort | BouwSoort, draai: Gedraaid): void {
    const strook = strookVan(soort);
    const rechts = draai.lbx - strook;
    if (v.teken) {
      const maat = Math.min(rechts - draai.lax, draai.lby - draai.lay) * 0.62;
      const p = wereld((draai.lax + rechts) / 2, 0, draai);
      v.teken.setPosition(p.x, p.y).setDisplaySize(maat, maat);
    }
    if (v.pijl) {
      const p = wereld(rechts + strook / 2, 0, draai);
      // Iets breder dan de strook (28 tot 36 beeldpunten): goed te zien, ook uitgezoomd in de bouwstand.
      const breed = Math.min(36, Math.max(28, strook * 1.6));
      v.pijl.setPosition(p.x, p.y).setRotation(draai.hoek + Math.PI).setScale(breed / 22 / 6);
    }
  }

  /** Een plaatje op de plek van de vorm leggen (een muur gedraaid en uitgerekt langs het stuk). */
  private zetNeer(beeld: Phaser.GameObjects.Image, v: Vorm, soort: BouwSoort = 'muur'): void {
    const x = (v.ax + v.bx) / 2;
    const y = (v.ay + v.by) / 2;
    beeld.setPosition(x, y);
    if (soort === 'muur' && (beeld.texture.key.includes('-muur-') || beeld.texture.key.includes('-poort-'))) {
      const lengte = Math.hypot(v.bx - v.ax, v.by - v.ay);
      // Het plaatje is zo lang als één vakje plus MUUR_OVERLAP (en 2 x 3 rand): rekken tot de lengte van dit stuk.
      const plaatje = this.vakje + MUUR_OVERLAP + 6;
      const basis = 1 / (beeld.width / plaatje);
      beeld.setRotation(Math.atan2(v.by - v.ay, v.bx - v.ax)).setScale((basis * (lengte + MUUR_OVERLAP + 6)) / plaatje, basis);
    } else if (beeld.texture.key.includes('-tunnel-')) {
      // Een stuk tunnel (sinds 0.50.0): het plaatje is één vakje lang plus TUNNEL_OVERLAP (en 2 x 3 rand).
      const lengte = Math.hypot(v.bx - v.ax, v.by - v.ay);
      const plaatje = this.vakje + TUNNEL_OVERLAP + 6;
      const basis = 1 / (beeld.width / plaatje);
      beeld.setRotation(Math.atan2(v.by - v.ay, v.bx - v.ax)).setScale((basis * (lengte + TUNNEL_OVERLAP + 6)) / plaatje, basis);
    } else if (beeld.texture.key.includes('-straat-') || beeld.texture.key.includes('-gracht-') || beeld.texture.key.includes('-kanaal-')) {
      // Een stuk weg (sinds 0.49.0): het plaatje is één vakje lang plus aan elke kant een ronde kop (en 2 x 3 rand).
      // (Een stuk gracht of kanaal, sinds 0.50.0, net zo.)
      const lengte = Math.hypot(v.bx - v.ax, v.by - v.ay);
      const breed = beeld.texture.key.includes('-straat-') ? instellingen.straat.breedte : instellingen.gracht.breedte;
      const plaatje = this.vakje + breed + 6;
      const basis = 1 / (beeld.width / plaatje);
      beeld.setRotation(Math.atan2(v.by - v.ay, v.bx - v.ax)).setScale((basis * (lengte + breed + 6)) / plaatje, basis);
    }
  }

  /** Het houten plaatje groeit mee met het hout dat er al ligt; is het af, dan verdwijnt de tekening. */
  private toonVoortgang(b: Bouwwerk): void {
    this.lichtVuil = true;
    if (b.soort === 'munitiekist') this.kistVuil = true;
    if (b.soort === 'val') this.valVuil = true;
    // Een stenen muur (sinds 0.26.0) groeit met hout en steen samen.
    // (Een gracht groeit met het graven, een tunnel met graven en hout samen; sinds 0.50.0.)
    const graaf = b.graafNodig ? Math.min(1, (b.graaf ?? 0) / b.graafNodig) : 0;
    const deel = b.af ? 1 : b.graafNodig ? (b.soort === 'tunnel' ? (graaf + b.hout / Math.max(1, b.nodig)) / 2 : graaf) : (b.hout + (b.steen ?? 0)) / (b.nodig + (b.steenNodig ?? 0));
    const w = b.echt.width;
    // Een losse fakkel is klein: hij staat er pas als hij af is (geen groeiend plaatje).
    // (De munitiekist, sinds 0.51.0, ook.)
    if (b.soort === 'fakkel' || b.soort === 'munitiekist') b.echt.setVisible(b.af);
    // (De val, sinds 0.53.0, ook; met de zombies die erin liggen.)
    else if (b.soort === 'val') b.echt.setTexture(uiterlijk.valTextuur(this.scene, b.inhoud)).setVisible(b.af);
    else b.echt.setVisible(deel > 0).setCrop(b.vanB ? w * (1 - deel) : 0, 0, w * deel, b.echt.height);
    // Een houten stuk dat van steen wordt (sinds 0.33.0): de tekening erover, en het stenen plaatje groeit mee.
    const o = b.ombouw;
    // (Lichter dan een gewone tekening: het houten stuk staat er nog, en dat moet je blijven zien.)
    // (Een volgend niveau van je woning, sinds 0.49.0, ook: de oude woning staat er nog.)
    b.plan.setVisible(!b.af || !!o).setAlpha(o || b.vervangt ? 0.5 : 1);
    if (o?.beeld) {
      const ow = o.beeld.width;
      const od = o.nodig > 0 ? o.steen / o.nodig : 1;
      o.beeld.setVisible(od > 0).setCrop(b.vanB ? ow * (1 - od) : 0, 0, ow * od, o.beeld.height);
    }
    b.voorkant?.teken?.setVisible(!b.af);
    b.voorkant?.pijl?.setVisible(!b.af);
    b.drempel?.setVisible(b.af);
    if (b.af && b.schadeTint) b.echt.setTint(b.schadeTint);
    else b.echt.clearTint();
    // Een muurfakkel brandt alleen op een stuk dat af is (en niet op een poort).
    if (b.fakkel) {
      const aan = b.af && !b.poort;
      if (aan && !b.fakkel.beeld) {
        const beeld = uiterlijk.bouwStuk(this.scene, 'fakkel', 'hout').setDepth(this.diepte + 0.6).setPosition(b.x, b.y);
        b.fakkel.beeld = beeld.setScale(beeld.scaleX * 0.85);
      }
      b.fakkel.beeld?.setVisible(aan);
    }
    if (b.soort === 'muur') this.toonKnopen();
    // (Sinds 0.58.0 zonder "12/50" erboven: tik op de opslag en je ziet elke soort met zijn maximum. Je ziet het aan de
    // stapels, en in de tellers bovenin.)
    if (b.soort === 'opslag' && b.stapel) this.toonStapel(b);
    // De wapenkamer (sinds 0.18.0): het getal kogels dat erin ligt.
    if (b.soort === 'wapenkamer' && b.bordje) b.bordje.setVisible(b.af).setText(teksten.bouwen.wapenkamerInhoud(b.inhoud));
    // De munitiekist (sinds 0.51.0): hoeveel kogels erin liggen, van het maximum.
    if (b.soort === 'munitiekist' && b.bordje) b.bordje.setVisible(b.af).setText(teksten.bouwen.opslagInhoud(b.inhoud, instellingen.munitiekist.max));
  }

  /**
   * In de opslag ligt elke stam apart, netjes gestapeld (sinds 0.8.1): 5 stapels, elk 2 lagen van 5 stammen strak
   * naast elkaar. Eerst de onderste laag van een stapel, dan de laag erop, dan de volgende stapel. Zo zie je aan de
   * stapels precies hoeveel erin ligt, tot en met 50.
   */
  private toonStapel(b: Bouwwerk): void {
    const stapel = b.stapel ?? [];
    const zichtbaar = b.af ? Math.min(STAPEL_PLEKKEN.length * STAPEL_LAGEN * STAPEL_RIJ, b.inhoud) : 0;
    while (stapel.length < zichtbaar) {
      const i = stapel.length;
      const plek = STAPEL_PLEKKEN[Math.floor(i / (STAPEL_LAGEN * STAPEL_RIJ))];
      const laag = Math.floor(i / STAPEL_RIJ) % STAPEL_LAGEN;
      const rij = i % STAPEL_RIJ;
      // De stapels draaien mee met de opslag (sinds 0.14.0).
      const lx = plek.x + laag;
      const ly = plek.y + (rij - (STAPEL_RIJ - 1) / 2) * STAPEL_DIKTE - laag * 4;
      const p = b.draai ? wereld(lx, ly, b.draai) : { x: b.x + lx, y: b.y + ly };
      const stam = uiterlijk
        .stam(this.scene)
        .setDepth(this.diepte + 0.5 + laag * 0.1)
        .setRotation(b.draai?.hoek ?? 0)
        .setPosition(p.x, p.y);
      stapel.push(stam);
    }
    stapel.forEach((s, i) => s.setVisible(i < zichtbaar));
    b.stapel = stapel;
    // Steen en lappen (sinds 0.28.0): een blok per STEEN_PER_BLOK, een bundel per LAPPEN_PER_BUNDEL.
    const steen = b.af ? Math.min(STEEN_PLEKKEN.length, Math.ceil((b.steenVoorraad ?? 0) / STEEN_PER_BLOK)) : 0;
    b.steenStapel = this.toonStukken(b, b.steenStapel ?? [], STEEN_PLEKKEN, steen, () => uiterlijk.steenBlok(this.scene));
    const lappen = b.af ? Math.min(LAP_PLEKKEN.length, Math.ceil((b.lapVoorraad ?? 0) / LAPPEN_PER_BUNDEL)) : 0;
    b.lapStapel = this.toonStukken(b, b.lapStapel ?? [], LAP_PLEKKEN, lappen, () => uiterlijk.lapBundel(this.scene));
  }

  /** Losse stukken in de opslag (steen, lappen): pas gemaakt als ze nodig zijn, daarna alleen aan of uit. */
  private toonStukken(
    b: Bouwwerk,
    stukken: Phaser.GameObjects.Image[],
    plekken: readonly { x: number; y: number }[],
    zichtbaar: number,
    maak: () => Phaser.GameObjects.Image,
  ): Phaser.GameObjects.Image[] {
    while (stukken.length < zichtbaar) {
      const plek = plekken[stukken.length];
      const laag = stukken.length >= plekken.length / 2 ? 1 : 0;
      const p = b.draai ? wereld(plek.x, plek.y, b.draai) : { x: b.x + plek.x, y: b.y + plek.y };
      stukken.push(maak().setDepth(this.diepte + 0.5 + laag * 0.1).setRotation(b.draai?.hoek ?? 0).setPosition(p.x, p.y));
    }
    stukken.forEach((s, i) => s.setVisible(i < zichtbaar));
    return stukken;
  }

  // ---------------------------------------------------------------- tekening tijdens het slepen

  /** Laat de muur zien die je nu trekt: blauw waar het kan, rood waar niet. */
  toonMuurVoorbeeld(stukken: readonly Vorm[], kan: readonly boolean[]): void {
    // Een weg (sinds 0.49.0) heeft zijn eigen tekening: wissel je van muur naar weg, dan nieuwe plaatjes.
    // (Een gracht of tunnel, sinds 0.50.0, ook.)
    const soort = this.graafModus ?? (this.straatModus ? 'straat' : 'muur');
    if (this.voorbeeldSoort !== soort) {
      for (const v of this.voorbeeld) v.destroy();
      this.voorbeeld.length = 0;
      this.voorbeeldSoort = soort;
    }
    while (this.voorbeeld.length < stukken.length * 2) {
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, soort, 'plan').setDepth(this.diepte + 2));
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, soort, 'fout').setDepth(this.diepte + 2));
    }
    this.voorbeeld.forEach((beeld, i) => {
      const stuk = stukken[Math.floor(i / 2)];
      const isFout = i % 2 === 1;
      if (!stuk) return void beeld.setVisible(false);
      const toon = isFout ? !kan[Math.floor(i / 2)] : kan[Math.floor(i / 2)];
      beeld.setVisible(toon);
      if (toon) this.zetNeer(beeld, stuk);
    });
  }

  /** Laat het gebouw zien dat je nu neerzet (opslag of tent): blauw waar het kan, rood waar niet. */
  toonGebouwVoorbeeld(soort: GebouwSoort, gx: number, gy: number, kan: boolean, hoek = 0): void {
    let vb = this.gebouwVoorbeeld.get(soort);
    if (!vb) {
      // (Een fakkel boven de bomen, sinds 0.51.0: hij kan in een boom komen, en dan moet je hem zien.)
      const diepte = soort === 'fakkel' ? this.hoogDiepte + 0.3 : this.diepte + 2;
      vb = {
        plan: uiterlijk.bouwStuk(this.scene, soort, 'plan').setDepth(diepte),
        fout: uiterlijk.bouwStuk(this.scene, soort, 'fout').setDepth(diepte),
        ...this.maakVoorkant(soort, this.diepte + 2.1),
      };
      this.gebouwVoorbeeld.set(soort, vb);
    }
    const draai = this.gebouwDraai(soort, gx, gy, hoek);
    const m = midden(draai);
    vb.plan.setPosition(m.x, m.y).setRotation(hoek).setVisible(kan);
    vb.fout.setPosition(m.x, m.y).setRotation(hoek).setVisible(!kan);
    // Wat het is en waar de ingang zit (sinds 0.24.0): ook tijdens het slepen en draaien.
    this.zetVoorkant(vb, soort, draai);
    vb.teken?.setVisible(true);
    vb.pijl?.setVisible(true);
  }

  verbergVoorbeeld(): void {
    for (const beeld of this.voorbeeld) beeld.setVisible(false);
    for (const vb of this.gebouwVoorbeeld.values()) {
      vb.plan.setVisible(false);
      vb.fout.setVisible(false);
      vb.teken?.setVisible(false);
      vb.pijl?.setVisible(false);
    }
  }

  /** De bouwgrens: alleen te zien tijdens het bouwen. */
  toonGrens(aan: boolean): void {
    const straal = this.kamp.bouwgrens;
    if (aan && (!this.grens || this.grensStraal !== straal)) {
      this.grens?.destroy();
      this.grens = uiterlijk.bouwGrens(this.scene, straal).setPosition(this.kamp.x, this.kamp.y).setDepth(this.diepte - 0.5);
      this.grensStraal = straal;
    }
    this.grens?.setVisible(aan);
  }

  // ---------------------------------------------------------------- hout brengen

  /** Afstand van p tot het bouwwerk (tot het stuk muur, of tot het vlak van de opslag). */
  afstandTot(b: Bouwwerk, p: Punt): number {
    // (Een stuk weg, sinds 0.49.0, is ook een lijnstuk.)
    // (Een gracht en een tunnel, sinds 0.50.0, ook.)
    if (b.soort === 'muur' || b.soort === 'straat' || isGraaf(b.soort)) return totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by).d;
    return b.draai ? totGedraaid(p.x, p.y, b.draai) : totVlak(p.x, p.y, b);
  }

  /** Afstand van p tot de ingang (de strook vóór de deur; sinds 0.24.0). Zonder ingang: tot het hele bouwwerk. */
  afstandTotIngang(b: Bouwwerk, p: Punt): number {
    const strook = strookVan(b.soort);
    return b.draai && strook > 0 ? totIngang(p.x, p.y, b.draai, strook) : this.afstandTot(b, p);
  }

  /** De dichtstbijzijnde bouwtekening die nog hout (of lappen) nodig heeft, binnen `bereik` van p; anders null. */
  nodigBij(p: Punt, bereik: number, stof: Stof = 'hout'): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      // Steen (sinds 0.33.0 ook voor een houten stuk dat van steen wordt, en dat is al af).
      if (stof === 'steen') {
        if (this.steenTekort(b) <= 0) continue;
      } else {
        if (b.af || !this.bouwbaar(b)) continue;
        // Sinds 0.19.0 kan een bouwwerk van hout ook lappen nodig hebben (muur, losse fakkel).
        const nodig = stof === stofVan(b.soort) ? b.hout < b.nodig : stof === 'lappen' && b.lappen < b.lappenNodig;
        if (!nodig) continue;
      }
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Het bouwwerk onder p (voor weghalen), binnen `bereik`; anders null. */
  bij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      // (Een weg ligt onder alles: tik je ook vlak bij iets anders, dan is het dat andere; sinds 0.49.0.)
      const d = this.afstandTot(b, p) + (b.soort === 'straat' ? 10 : isGraaf(b.soort) ? 6 : 0);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Eén stam hout naar een bouwtekening: hij vliegt van de held erheen, en het bouwwerk groeit. */
  legHout(gekozen: Bouwwerk, van: Punt): void {
    const b = gekozen;
    // Een stuk muur groeit vanaf de kant waar de held staat.
    if (b.soort === 'muur' && b.hout === 0) b.vanB = Math.hypot(van.x - b.bx, van.y - b.by) < Math.hypot(van.x - b.ax, van.y - b.ay);
    b.hout = Math.min(b.nodig, b.hout + instellingen.dragen.houtPerStam);
    const doel = b.soort === 'muur' ? totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by) : { x: b.x, y: b.y };
    this.verbruikt(doel, { stof: 'hout', aantal: 1 });
    this.vlieg(van, doel, () => {
      if (!this.lijst.includes(b)) return;
      geluid.speel('houtLeggen', doel);
      if (b.hout >= b.nodig && !b.af && (b.soort === 'proviand' || b.soort === 'hut' || b.soort === 'keuken')) {
        // Een proviandhut is af: de echte proviand verhuist erheen (de tekening verdwijnt). Een houten hut (sinds
        // 0.33.0) wordt een slaapplek, net als een tent.
        geluid.speel('stukAf', doel);
        this.lijst.splice(this.lijst.indexOf(b), 1);
        this.verwijderBeeld(b);
        const d = b.draai;
        if (d && b.soort === 'hut') this.hutAf(d.cx, d.cy, d.hoek, !!b.tentOmbouw);
        else if (d && b.soort === 'keuken') this.keukenAf(d.cx, d.cy, d.hoek);
        else if (d) this.proviandAf(d.cx, d.cy, d.hoek);
        return;
      }
      this.misschienAf(b, doel);
      this.toonVoortgang(b);
    });
  }

  /** Ligt al het hout én alle lappen er (sinds 0.19.0), dan is het bouwwerk af. */
  private misschienAf(b: Bouwwerk, doel: Punt): void {
    // (Een gracht of tunnel, sinds 0.50.0, pas als hij helemaal uitgegraven is.)
    if (b.af || b.hout < b.nodig || b.lappen < b.lappenNodig || (b.steen ?? 0) < (b.steenNodig ?? 0) || (b.graaf ?? 0) < (b.graafNodig ?? 0)) return;
    // Een muurtoren pas als het stuk muur eronder af is (al het hout mag er al liggen; sinds 0.29.0).
    if (!this.bouwbaar(b)) return;
    b.af = true;
    b.leven = b.max;
    this.werkMuurVakBij();
    geluid.speel('stukAf', doel);
    // Sinds 0.49.0 (deel I): je woning (het kamp groeit) en een stuk weg.
    if (b.soort === 'woning') this.woningAf(b);
    if (b.soort === 'straat') this.werkWegenBij();
    if (isGraaf(b.soort)) this.werkGravenBij();
    // Een val (sinds 0.53.0): leeg, met nieuwe spiesen.
    if (b.soort === 'val') {
      b.inhoud = 0;
      this.valVuil = true;
    }
    if (b.soort === 'muur' || b.soort === 'muurtoren') this.muurStaat(b, false);
    if (b.poort) this.poortVeranderd();
    // Een toren die al al zijn hout had, maar wachtte op dit stuk muur.
    const toren = b.soort === 'muur' ? this.torenOp(b) : null;
    if (toren) {
      this.misschienAf(toren, toren);
      this.toonVoortgang(toren);
    }
  }

  /**
   * Eén lap bij een tent-tekening leggen (B6): hij vliegt van de held erheen en de tent groeit. Zijn alle lappen er,
   * dan is de tent af: de tekening verdwijnt en er staat een echte tent (Tenten).
   */
  legLap(b: Bouwwerk, van: Punt): void {
    // Een lap voor een stuk muur of een losse fakkel (sinds 0.19.0): naast het hout.
    if (stofVan(b.soort) !== 'lappen') {
      b.lappen = Math.min(b.lappenNodig, b.lappen + 1);
      const doel = b.soort === 'muur' ? totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by) : { x: b.x, y: b.y };
      this.verbruikt(doel, { stof: 'lappen', aantal: 1 });
      const lap = uiterlijk.lap(this.scene).setDepth(22).setPosition(van.x, van.y - 6);
      this.scene.tweens.add({
        targets: lap,
        x: doel.x,
        y: doel.y,
        angle: 200,
        duration: 260,
        ease: 'Quad.easeIn',
        onComplete: () => {
          lap.destroy();
          if (!this.lijst.includes(b)) return;
          geluid.speel('lap', doel);
          this.misschienAf(b, doel);
          this.toonVoortgang(b);
        },
      });
      return;
    }
    b.hout = Math.min(b.nodig, b.hout + 1);
    this.verbruikt(b, { stof: 'lappen', aantal: 1 });
    const lap = uiterlijk.lap(this.scene).setDepth(22).setPosition(van.x, van.y - 6);
    this.scene.tweens.add({
      targets: lap,
      x: b.x,
      y: b.y,
      angle: 200,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        lap.destroy();
        if (!this.lijst.includes(b)) return;
        this.toonVoortgang(b);
        geluid.speel('lap', b);
        if (b.hout < b.nodig) return;
        geluid.speel('stukAf', b);
        // Af: de echte tent komt ervoor in de plaats.
        this.lijst.splice(this.lijst.indexOf(b), 1);
        this.verwijderBeeld(b);
        const d = b.draai;
        if (d) this.tentAf(d.cx, d.cy, d.hoek);
        else this.tentAf(b.ax + maatVan('tent').diep / 2, b.y, 0);
      },
    });
  }

  /** Verbruik zichtbaar (sinds 0.43.0, deel D): het scherm toont "-1" met het icoontje. */
  verbruikt(p: Punt, v: Verbruik): void {
    this.scene.events.emit(VERBRUIK, p.x, p.y, v);
  }

  /** Ligt er hout (of steen) in een opslag (sinds 0.43.0)? */
  heeftInOpslag(stof: 'hout' | 'steen'): boolean {
    return stof === 'steen' ? this.steenInOpslag > 0 : this.houtInOpslag >= instellingen.dragen.houtPerStam;
  }

  /**
   * Eén stuk hout of steen uit de dichtstbijzijnde opslag halen, zonder dat het vliegt (sinds 0.43.0: de held herstelt
   * zo als hij zelf niets bij zich heeft). Geeft true als het lukte.
   */
  neemUitOpslag(stof: 'hout' | 'steen', bij: Punt): boolean {
    if (stof === 'steen') {
      const b = this.opslagMetSteen(bij);
      if (!b) return false;
      b.steenVoorraad = (b.steenVoorraad ?? 0) - 1;
      this.toonVoortgang(b);
      return true;
    }
    const stam = instellingen.dragen.houtPerStam;
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.opslagen) {
      if (b.inhoud < stam) continue;
      const d = (b.x - bij.x) ** 2 + (b.y - bij.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    if (!beste) return false;
    beste.inhoud -= stam;
    this.toonVoortgang(beste);
    return true;
  }

  /**
   * De dichtstbijzijnde opslag (af) waar nog iets van deze soort bij past, hooguit `bereik` van p (gemeten vanaf de rand;
   * sinds 0.58.0), of null.
   */
  opslagMetPlek(p: Punt, soort: BakSoort, bereik = Infinity): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      if (b.soort !== 'opslag' || !b.af || plekInBak(b, soort) <= 0) continue;
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /**
   * Zoveel mogelijk van `aantal` in één keer in de opslag leggen (sinds 0.58.0: de held loopt erlangs). Geeft hoeveel erin
   * ging. Een paar stammen of blokken zie je erheen vliegen.
   */
  legSoort(b: Bouwwerk, soort: BakSoort, aantal: number, van: Punt): number {
    const n = legInBak(b, soort, aantal);
    if (n <= 0) return 0;
    const klaar = () => {
      this.toonVoortgang(b);
      geluid.speel(soort === 'lappen' ? 'lap' : 'houtLeggen', b);
    };
    if (soort === 'lappen') klaar();
    else for (let i = 0; i < Math.min(n, 4); i++) this.vlieg({ x: van.x + (i % 2) * 8 - 4, y: van.y - i * 5 }, { x: b.x, y: b.y }, i === 0 ? klaar : () => {}, soort === 'steen');
    return n;
  }

  /** Zoveel mogelijk van `aantal` uit deze opslag halen (sinds 0.58.0: de speler koos "Pak hout"). Geeft hoeveel. */
  pakSoort(b: Bouwwerk, soort: BakSoort, aantal: number, naar: Punt): number {
    const n = neemUitBak(b, soort, aantal);
    if (n <= 0) return 0;
    this.toonVoortgang(b);
    geluid.speel(soort === 'lappen' ? 'lap' : 'houtLeggen', b);
    if (soort !== 'lappen') for (let i = 0; i < Math.min(n, 4); i++) this.vlieg({ x: b.x + (i % 2) * 8 - 4, y: b.y - i * 5 }, naar, () => {}, soort === 'steen');
    return n;
  }

  /** Eén stam in de opslag leggen. */
  legInOpslag(b: Bouwwerk, van: Punt): void {
    legInBak(b, 'hout', instellingen.dragen.houtPerStam);
    this.vlieg(van, { x: b.x, y: b.y }, () => {
      this.toonVoortgang(b);
      geluid.speel('houtLeggen', b);
    });
  }

  /** Eén stam uit de opslag halen. Geeft false als er niet genoeg in ligt. */
  haalUitOpslag(b: Bouwwerk, naar: Punt): boolean {
    const stam = instellingen.dragen.houtPerStam;
    if (b.inhoud < stam) return false;
    b.inhoud -= stam;
    this.toonVoortgang(b);
    this.vlieg({ x: b.x, y: b.y }, naar, () => {});
    return true;
  }

  /** Hout in de opslag (testmenu), tot hij vol is. */
  vulOpslag(b: Bouwwerk, hout: number): void {
    legInBak(b, 'hout', hout);
    this.toonVoortgang(b);
  }

  /** Is de opslag vol (past er geen stam meer bij)? */
  opslagVol(b: Bouwwerk): boolean {
    return plekInBak(b, 'hout') < instellingen.dragen.houtPerStam;
  }

  /** Een stam die door de lucht gaat (neerleggen of oppakken). */
  vlieg(van: Punt, naar: Punt, klaar: () => void, steen = false): void {
    const stam = (steen ? uiterlijk.steenBlok(this.scene) : uiterlijk.stam(this.scene)).setDepth(22).setPosition(van.x, van.y - 6);
    const hoek = Math.atan2(naar.y - van.y, naar.x - van.x) + Math.PI / 2;
    stam.setRotation(hoek);
    this.scene.tweens.add({
      targets: stam,
      x: naar.x,
      y: naar.y,
      rotation: hoek + 0.6,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        stam.destroy();
        klaar();
      },
    });
  }

  // ---------------------------------------------------------------- weghalen

  /**
   * Een bouwwerk weghalen. Een tekening: het hout dat er al lag, komt terug. Een af bouwwerk afbreken: een deel van
   * het hout komt terug (instellingen.bouwen.afbreekTerug), en wat in de opslag lag ook. Het hout ligt als stammen
   * op de grond.
   */
  weg(b: Bouwwerk): void {
    if (!this.lijst.includes(b)) return;
    // Een stuk muur weghalen: de muurtoren erop gaat eerst (sinds 0.29.0; met zijn eigen hout terug).
    const toren = b.soort === 'muur' ? this.torenOp(b) : null;
    if (toren) this.weg(toren);
    const plek = this.lijst.indexOf(b);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    if ((b.soort === 'tent' || b.soort === 'hut') && b.draai) this.tentTekeningWeg(b.draai.cx, b.draai.cy);
    if (b.soort === 'tent') {
      // Een tent-tekening: de lappen die er al lagen, gaan terug naar de held.
      this.verwijderBeeld(b);
      if (b.hout > 0) this.lappenTerug(b.hout);
      return;
    }
    // Lappen die al bij een tekening lagen (muur, losse fakkel; sinds 0.19.0), gaan terug naar de held.
    if (!b.af && !b.gratis && b.lappen > 0) this.lappenTerug(b.lappen);
    // Gratis gebouwd (Direct bouwen, testommuring): er komt geen hout terug, dus ook geen stammen op de grond.
    // (Alleen de opslag heeft hout als inhoud; de kogels in de wapenkamer worden geen stammen, sinds 0.21.0.)
    const inhoud = b.soort === 'opslag' ? b.inhoud : 0;
    // Lappen in de opslag (sinds 0.23.0) gaan terug naar de held (of een andere opslag).
    if (b.soort === 'opslag' && (b.lapVoorraad ?? 0) > 0) {
      this.lappenTerug(b.lapVoorraad ?? 0);
      b.lapVoorraad = 0;
    }
    // De kogels in een munitiekist (sinds 0.51.0) gaan terug naar de wapenkamer; zonder wapenkamer naar de held.
    if (b.soort === 'munitiekist' && b.inhoud > 0) {
      const over = b.inhoud - this.legInWapenkamers('kogels', b.inhoud, b, undefined, true);
      if (over > 0) this.kogelsTerug(over);
      b.inhoud = 0;
      this.kistVuil = true;
    }
    const terug = b.gratis ? inhoud : (b.af ? Math.floor(b.nodig * instellingen.bouwen.afbreekTerug) : b.hout) + inhoud;
    // (Sinds 0.31.0 ook de uitkijktoren: daar kan een wachter wonen.)
    if (isHuis(b.soort) || b.soort === 'uitkijktoren') this.gebouwWeg(b);
    this.verwijderBeeld(b);
    if (b.af) this.werkMuurVakBij();
    if (b.soort === 'muur') {
      if (b.af) this.muurStaat(b, true);
      this.werkKnopenBij();
      this.muurVorm();
    }
    // Een muurtoren die af was: wie erop stond, staat weer op de muur (sinds 0.29.0).
    if (b.soort === 'muurtoren' && b.af) this.muurStaat(b, true);
    const stammen = Math.floor(terug / instellingen.dragen.houtPerStam);
    if (stammen > 0) this.legStammen(b.x, b.y, stammen);
    // Steen (sinds 0.26.0) komt terug zoals hout: uit de opslag alles, van een stenen muur een deel (of wat er al lag).
    const steenInhoud = b.soort === 'opslag' ? (b.steenVoorraad ?? 0) : 0;
    // (Een houten stuk dat van steen werd, sinds 0.33.0: de steen die er al lag, komt helemaal terug.)
    const steenTerug = (b.gratis ? steenInhoud : (b.af ? Math.floor((b.steenNodig ?? 0) * instellingen.bouwen.afbreekTerug) : (b.steen ?? 0)) + steenInhoud) + (b.ombouw?.steen ?? 0);
    if (steenTerug > 0) this.legSteenBlokken(b.x, b.y, steenTerug);
    this.lichtVuil = true;
    this.kistVuil = true;
    // Sinds 0.49.0 (deel I): een stuk weg weg (het rooster opnieuw), of je woning weg (het kamp wordt kleiner).
    if (b.soort === 'straat' && b.af) this.werkWegenBij();
    if (b.soort === 'woning' && b.af) this.kampNiveauVeranderd(this.kampNiveau, false);
    // Sinds 0.50.0: een gracht of tunnel weg (een kanaal kan weer droog worden, een tunnel dicht).
    if (isGraaf(b.soort) && b.af) this.werkGravenBij();
  }

  private verwijderBeeld(b: Bouwwerk): void {
    // Een fakkel uit een boom (sinds 0.51.0; kapot, weggehaald of game over): de boom is weer een gewone boom.
    if (b.boom) {
      b.boom.fakkel = false;
      b.boom = undefined;
    }
    this.scene.tweens.killTweensOf(b.echt);
    b.plan.destroy();
    b.echt.destroy();
    if (b.trap) {
      b.trap.beeld?.destroy();
      b.trap.beeld = null;
      b.trap.overloop?.destroy();
      b.trap.overloop = null;
    }
    b.bordje?.destroy();
    for (const s of [...(b.stapel ?? []), ...(b.steenStapel ?? []), ...(b.lapStapel ?? [])]) s.destroy();
    b.fakkel?.beeld?.destroy();
    if (b.fakkel) b.fakkel.beeld = null;
    b.scheur?.destroy();
    b.scheur = null;
    b.voorkant?.teken?.destroy();
    b.voorkant?.pijl?.destroy();
    b.voorkant = undefined;
    b.drempel?.destroy();
    b.drempel = null;
    b.ombouw?.beeld?.destroy();
    if (b.ombouw) b.ombouw.beeld = null;
  }

  /** Alles weg (game over). Er komt geen hout terug. */
  ruimOp(): void {
    for (const b of this.lijst) this.verwijderBeeld(b);
    this.lijst.length = 0;
    this.lichtVuil = true;
    this.kistVuil = true;
    // (Sinds 0.49.0, deel I: geen wegen meer, en het kamp is weer niveau 1. Sinds 0.50.0 geen grachten en tunnels.)
    this.werkWegenBij();
    this.werkGravenBij();
    this.kampNiveauVeranderd(1, false);
    this.werkMuurVakBij();
    this.werkKnopenBij();
    this.muurVorm();
    this.verbergVoorbeeld();
    this.toonGrens(false);
  }

  /**
   * Waar muren op elkaar aansluiten (een T-splitsing, drie of meer stukken op één punt, of twee verschillende muren
   * die op elkaar aansluiten) staat een paal. Die dekt het knooppunt af: geen gat en geen rommelige overlap, ook
   * bij een schuine hoek. Alleen opnieuw uitgerekend als er muren bij komen of weggaan.
   */
  private werkKnopenBij(): void {
    for (const k of this.knopen) k.beeld.destroy();
    this.knopen = [];
    const muren = this.lijst.filter((b) => b.soort === 'muur');
    const punten = new Map<string, { x: number; y: number; stukken: Bouwwerk[]; t: boolean }>();
    for (const b of muren) {
      for (const [x, y] of [[b.ax, b.ay], [b.bx, b.by]]) {
        const k = puntSleutel(x, y);
        const p = punten.get(k) ?? { x, y, stukken: [], t: false };
        p.stukken.push(b);
        punten.set(k, p);
      }
    }
    for (const p of punten.values()) {
      for (const o of muren) {
        if (opMidden(p.x, p.y, o)) {
          p.stukken.push(o);
          p.t = true;
        }
      }
      // De richtingen van de stukken, gezien vanaf dit punt.
      let scherpst = Math.PI;
      const hoeken = p.stukken.flatMap((b) => {
        const lijst: number[] = [];
        if (puntSleutel(b.ax, b.ay) !== puntSleutel(p.x, p.y)) lijst.push(Math.atan2(b.ay - p.y, b.ax - p.x));
        if (puntSleutel(b.bx, b.by) !== puntSleutel(p.x, p.y)) lijst.push(Math.atan2(b.by - p.y, b.bx - p.x));
        return lijst;
      });
      for (let i = 0; i < hoeken.length; i++) for (let j = i + 1; j < hoeken.length; j++) scherpst = Math.min(scherpst, Math.abs(Phaser.Math.Angle.Wrap(hoeken[i] - hoeken[j])));
      const dikte = instellingen.muur.dikte;
      // Sinds 0.18.0: midden in een muur (ook in een bocht) geen paal, maar een naad: de planken lopen door, met een
      // smal dwarsbalkje. Alleen op een echte hoek (de muur draait meer dan muur.paalVanafGraden), een uiteinde of een
      // T-splitsing (of waar drie of meer stukken samenkomen) staat een vierkante paal, gedraaid met de muur mee.
      const draai = Math.PI - scherpst;
      // Naast een poort staat altijd een paal (hij hangt ertussen).
      // Tussen de twee deuren van een poort: niets (ze sluiten op elkaar aan).
      if (hoeken.length === 2 && !p.t && p.stukken.every((b) => b.poort)) continue;
      const naad = hoeken.length === 2 && !p.t && !p.stukken.some((b) => b.poort) && draai <= Phaser.Math.DegToRad(instellingen.muur.paalVanafGraden);
      if (naad) {
        // Langs de muur: van de ene richting naar de andere (de middellijn van de bocht).
        const rx = Math.cos(hoeken[0]) - Math.cos(hoeken[1]);
        const ry = Math.sin(hoeken[0]) - Math.sin(hoeken[1]);
        const lengte = dikte * Math.tan(draai / 2) + 6;
        const beeld = uiterlijk.muurNaad(this.scene).setPosition(p.x, p.y).setRotation(Math.atan2(ry, rx)).setDepth(this.diepte + 0.1);
        beeld.setScale(beeld.scaleX * Math.max(0.5, lengte / NAAD_LENGTE), beeld.scaleY);
        this.knopen.push({ beeld, stukken: p.stukken });
        continue;
      }
      // Hoe scherper de hoek, hoe groter de paal (anders zie je de planken over elkaar).
      const maat = scherpst < Phaser.Math.DegToRad(50) ? dikte + 6 : dikte - 2;
      const beeld = uiterlijk.muurPaal(this.scene, maat).setPosition(p.x, p.y).setRotation(hoeken[0] ?? 0).setDepth(this.diepte + 0.15);
      this.knopen.push({ beeld, stukken: p.stukken });
    }
    this.toonKnopen();
  }

  /** Een paal staat er pas als er bij dat knooppunt al hout ligt. */
  private toonKnopen(): void {
    for (const k of this.knopen) k.beeld.setVisible(k.stukken.some((b) => b.af || b.hout > 0));
  }

  // ---------------------------------------------------------------- botsen en kapotslaan

  /**
   * De vaste gebouwen hiervan (sinds 0.18.1 de wapenkamer, sinds 0.21.0 ook de taakgebouwen, als ze af zijn): je loopt
   * eromheen. Sinds 0.54.0 met het bouwwerk erbij (zombies kunnen het kapotslaan).
   */
  readonly vast: GebouwDeel[] = [];
  /** De vallen die af zijn (sinds 0.53.0, deel J), als vlak: mensen en sluipers lopen eromheen. */
  readonly vallenVast: VastDeel[] = [];

  /**
   * De opslagplaatsen die af zijn, als vlak (sinds 0.23.0). Tot 0.24.0 hielden ze kogels tegen; sinds 0.24.1 niet meer
   * (een laag hekje: kogels gaan erover). Sinds 0.54.0 weten zombies hiermee waar een opslag staat die op hun weg ligt.
   */
  readonly kogelVast: GebouwDeel[] = [];

  private werkVastBij(): void {
    this.werkBruggenBij();
    this.vast.length = 0;
    this.kogelVast.length = 0;
    for (const b of this.lijst) {
      if (b.soort !== 'opslag' || !b.af || !b.draai) continue;
      this.kogelVast.push({ ...omhulsel(b.draai), draai: b.draai, vastLbx: b.draai.lbx, van: b });
    }
    for (const b of this.lijst) {
      if (!isHuis(b.soort) || !b.af || !b.draai) continue;
      this.vast.push({ ...omhulsel(b.draai), draai: b.draai, vastLbx: maatVan(b.soort).diep / 2, van: b });
    }
    // De vallen die af zijn (sinds 0.53.0, deel J): de held en overlevenden lopen eromheen (zombies niet: die vallen erin).
    this.vallenVast.length = 0;
    for (const b of this.lijst) {
      if (b.soort !== 'val' || !b.af || !b.draai) continue;
      this.vallenVast.push({ ...omhulsel(b.draai), draai: b.draai, vastLbx: b.draai.lbx });
    }
    this.valVuil = true;
  }

  private werkMuurVakBij(): void {
    this.werkVastBij();
    // De muurtorens die staan (sinds 0.29.0): af, op een stuk muur dat af is.
    this.torens.length = 0;
    this.torenDelen.length = 0;
    for (const b of this.lijst) {
      if (b.soort !== 'muurtoren' || !b.af || !b.draai || (b.drager && !b.drager.af)) continue;
      this.torens.push(b);
      this.torenDelen.push({ ...omhulsel(b.draai), draai: b.draai, vastLbx: b.draai.lbx });
    }
    const half = instellingen.muur.dikte / 2 + 40;
    let links = Infinity;
    let boven = Infinity;
    let rechts = -Infinity;
    let onder = -Infinity;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      links = Math.min(links, b.ax, b.bx);
      rechts = Math.max(rechts, b.ax, b.bx);
      boven = Math.min(boven, b.ay, b.by);
      onder = Math.max(onder, b.ay, b.by);
    }
    if (links === Infinity) this.muurVak.setTo(0, 0, 0, 0);
    else this.muurVak.setTo(links - half, boven - half, rechts - links + 2 * half, onder - boven + 2 * half);
    // De bakjes opnieuw vullen (alleen als er iets af of kapot gaat, niet elk beeld).
    this.muurBakjes.clear();
    const v = this.vakje;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      for (let vy = Math.floor((Math.min(b.ay, b.by) - half) / v); vy <= Math.floor((Math.max(b.ay, b.by) + half) / v); vy++) {
        for (let vx = Math.floor((Math.min(b.ax, b.bx) - half) / v); vx <= Math.floor((Math.max(b.ax, b.bx) + half) / v); vx++) {
          const sleutel = vy * 4096 + vx;
          const bakje = this.muurBakjes.get(sleutel);
          if (bakje) bakje.push(b);
          else this.muurBakjes.set(sleutel, [b]);
        }
      }
    }
  }

  /**
   * Iemand (held of zombie, met straal `straal`) mag niet door een stuk muur dat af is: duw hem terug naar de kant
   * waar hij vandaan kwam. Geeft het stuk muur waar hij tegenaan staat (bij meer stukken het zwakste), of null.
   */
  duwWeg(p: Punt, straal: number): Bouwwerk | null {
    if (!this.muurVak.contains(p.x, p.y)) return null;
    const half = instellingen.muur.dikte / 2;
    let geraakt: Bouwwerk | null = null;
    let tegen = false;
    // Een stuk binnen deze extra afstand telt ook als "waar hij tegenaan staat" (bij een knooppunt: het zwakste).
    const speling = 10;
    const v = this.vakje;
    const bakje = this.muurBakjes.get(Math.floor(p.y / v) * 4096 + Math.floor(p.x / v)) ?? Bouwwerken.GEEN;
    for (const b of bakje) {
      if (b.poort?.open) continue; // een open poort: je loopt erdoor (sinds 0.18.1)
      const minimaal = straal + half;
      const ruim = minimaal + speling;
      if (p.x < Math.min(b.ax, b.bx) - ruim || p.x > Math.max(b.ax, b.bx) + ruim) continue;
      if (p.y < Math.min(b.ay, b.by) - ruim || p.y > Math.max(b.ay, b.by) + ruim) continue;
      const { d, x, y } = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by);
      if (d >= ruim) continue;
      // Staat hij tegen twee stukken (bij een knooppunt), dan telt het zwakste: daar slaat een zombie op (sinds 0.26.0).
      if (!geraakt || b.leven < geraakt.leven) geraakt = b;
      if (d >= minimaal) continue;
      tegen = true;
      let nx: number;
      let ny: number;
      if (d > 0.001) {
        nx = (p.x - x) / d;
        ny = (p.y - y) / d;
      } else {
        // Precies op de lijn: loodrecht erop duwen.
        const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
        nx = -(b.by - b.ay) / lengte;
        ny = (b.bx - b.ax) / lengte;
      }
      p.x = x + nx * minimaal;
      p.y = y + ny * minimaal;
    }
    // Een muurtoren (sinds 0.29.0): een vierkant op de muur dat aan beide kanten uitsteekt. Wie ertegenaan staat,
    // slaat de toren (die staat vóór het stuk muur eronder). Torens staan ver uit elkaar: hooguit één raakt hem.
    for (let i = 0; i < this.torenDelen.length; i++) {
      if (duwUitDeel(this.torenDelen[i], p, straal)) return this.torens[i];
    }
    return tegen ? geraakt : null;
  }

  /** Een zombie slaat op een stuk muur. Is het kapot, dan wordt het weer een lege tekening. Geeft true als het kapot is. */
  raak(b: Bouwwerk, schade: number): boolean {
    if (!b.af) return false;
    b.leven -= schade;
    // Een losse fakkel (sinds 0.19.0): kapot is weg (geen tekening, geen hout terug).
    if (b.soort === 'fakkel') {
      if (b.leven > 0) return false;
      b.af = false;
      const plek = this.lijst.indexOf(b);
      if (plek >= 0) this.lijst.splice(plek, 1);
      this.verwijderBeeld(b);
      this.lichtVuil = true;
      geluid.speel('houtLeggen', b);
      return true;
    }
    // Even oplichten in roest; daarna toont Herstellen hoe beschadigd hij is (donkerder, scheuren; sinds 0.24.0).
    this.scene.tweens.killTweensOf(b.echt);
    b.echt.setTint(palet.roest.getal);
    this.scene.time.delayedCall(120, () => {
      if (this.lijst.includes(b)) this.naSchade(b);
    });
    if (b.leven > 0) return false;
    b.scheur?.destroy();
    b.scheur = null;
    b.schadeTint = 0;
    // Kapot terwijl hij van steen gemaakt werd (sinds 0.33.0): het wordt een lege tekening van een stenen stuk (zoals
    // een nieuw stenen stuk: wat hout, een lap en de steen); de steen die er al lag, blijft erbij.
    const o = b.ombouw;
    if (o) {
      o.beeld?.destroy();
      b.ombouw = undefined;
      // (Een toren, sinds 0.49.0: een lege tekening van een stenen toren; het hout van de toren is weer nodig.)
      const toren = b.soort === 'muurtoren';
      this.maakSteen(b, toren ? instellingen.muurtoren.steen : instellingen.steen.muurSteen);
      if (!toren) b.nodig = instellingen.steen.muurHout;
      b.max = levenVan(b);
    }
    // Een gebouw (sinds 0.54.0, deel A): wat erin lag, komt eruit.
    const gebouw = kwetsbaarGebouw(b.soort);
    if (gebouw) {
      if (b.soort === 'opslag') {
        const stammen = Math.floor(b.inhoud / instellingen.dragen.houtPerStam);
        if (stammen > 0) this.legStammen(b.x, b.y, stammen);
        if (b.steenVoorraad) this.legSteenBlokken(b.x, b.y, b.steenVoorraad);
        b.inhoud = 0;
        b.steenVoorraad = 0;
      }
      // (Eerst niet meer af: anders ging gereedschap terug in deze kapotte wapenkamer.)
      b.af = false;
      this.gebouwKapot(b);
      b.inhoud = 0;
      b.lapVoorraad = 0;
    }
    b.af = false;
    b.hout = 0;
    b.lappen = 0;
    if (b.stenen) b.steen = o ? Math.min(b.steenNodig ?? 0, o.steen) : 0;
    b.gratis = false;
    b.leven = b.max;
    // Een munitiekist kapot (sinds 0.51.0): de kogels erin zijn weg; er blijft een lege tekening (geen muur of trap).
    if (b.soort === 'munitiekist') {
      b.inhoud = 0;
      this.toonVoortgang(b);
      geluid.speel('houtLeggen', b);
      return true;
    }
    this.toonVoortgang(b);
    this.werkMuurVakBij();
    // Een brug kapot: weer water (werkMuurVakBij werkt de bruggen bij); geen muur, geen trap.
    if (b.soort === 'brug') return true;
    // (Een gebouw ook niet: er valt niemand van een muur, en de routes kijken zelf wat er nog staat.)
    if (gebouw) {
      geluid.speel('houtLeggen', b);
      return true;
    }
    this.muurStaat(b, true);
    if (b.poort) this.poortVeranderd();
    // Een stuk muur kapot: de muurtoren erop valt mee (sinds 0.29.0; ook weer een tekening).
    const toren = b.soort === 'muur' ? this.torenOp(b) : null;
    if (toren?.af) this.raak(toren, toren.leven);
    return true;
  }

  /** Het dichtstbijzijnde stuk muur dat af is, met zijn middellijn binnen `marge` van p (sinds 0.16.0); anders null. */
  stukOnder(p: Punt, marge: number): Bouwwerk | null {
    if (!this.muurVak.contains(p.x, p.y)) return null;
    const v = this.vakje;
    const bakje = this.muurBakjes.get(Math.floor(p.y / v) * 4096 + Math.floor(p.x / v)) ?? Bouwwerken.GEEN;
    let beste: Bouwwerk | null = null;
    let afstand = marge;
    for (const b of bakje) {
      if (b.poort) continue; // op een poort loop je niet (sinds 0.18.1)
      const d = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by).d;
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /**
   * Staat er een stuk muur (af) tussen a en b (sinds 0.16.0)? Voor kogels en zicht: kogels gaan niet door muren,
   * en zombies zien en ruiken niet door muren heen. Kijkt alleen in de vakjes langs de lijn.
   */
  muurTussen(ax: number, ay: number, bx: number, by: number, doorPoort = false): boolean {
    const r = this.muurVak;
    if (r.width === 0 || Math.max(ax, bx) < r.x || Math.min(ax, bx) > r.right || Math.max(ay, by) < r.y || Math.min(ay, by) > r.bottom) return false;
    const v = this.vakje;
    const lijn: Vorm = { ax, ay, bx, by };
    const lengte = Math.hypot(bx - ax, by - ay);
    const stappen = Math.max(1, Math.ceil(lengte / (v / 2)));
    let vorige = -1;
    for (let i = 0; i <= stappen; i++) {
      const x = ax + ((bx - ax) * i) / stappen;
      const y = ay + ((by - ay) * i) / stappen;
      const sleutel = Math.floor(y / v) * 4096 + Math.floor(x / v);
      if (sleutel === vorige) continue;
      vorige = sleutel;
      const bakje = this.muurBakjes.get(sleutel);
      if (!bakje) continue;
      // `doorPoort` (sinds 0.26.4): voor de route van mensen telt een poort als doorgang (hij gaat voor ze open).
      for (const b of bakje) if (!(doorPoort ? b.poort : b.poort?.open) && snijden(lijn, b)) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- regels

  /** Zombies verschijnen niet vlak naast een bouwwerk (instellingen.bouwen.verschijnAfstand). */
  verbiedt(x: number, y: number): boolean {
    const afstand = instellingen.bouwen.verschijnAfstand;
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < afstand) || this.extraBezet().some((g) => totGedraaid(x, y, g) < afstand);
  }

  /** Staat hier (binnen `marge`) een bouwwerk? Daar groeit geen boom terug. */
  bezet(x: number, y: number, marge: number): boolean {
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < marge);
  }

  /** Hoeveel stukken muur (af) er zijn: voor de meting. */
  /** Staat er minstens één stuk muur dat af is? (Snel: zonder de lijst door te lopen.) */
  // ---------------------------------------------------------------- licht van fakkels (sinds 0.19.0)

  /** Moet de lijst met fakkellicht opnieuw? (Alleen als er iets af, kapot, geplaatst of weggehaald is.) */
  private lichtVuil = true;
  private readonly fakkelLichten: FakkelLicht[] = [];
  /** Hoeveel fakkels in bomen er branden (sinds 0.51.0; bijgehouden met de lijst hieronder). */
  private boomLichten = 0;

  /** Hoeveel fakkels in bomen er branden (sinds 0.51.0). Zonder zulke fakkels hoeven zombies niets te tellen. */
  get boomFakkels(): number {
    if (this.lichtVuil) void this.lichten;
    return this.boomLichten;
  }

  /** Al het fakkellicht: losse fakkels en fakkels op muren die af zijn. Niet elk beeld opnieuw uitgerekend. */
  get lichten(): readonly FakkelLicht[] {
    if (this.lichtVuil) {
      this.lichtVuil = false;
      this.fakkelLichten.length = 0;
      this.boomLichten = 0;
      for (const b of this.lijst) {
        if (!b.af) continue;
        if (b.boom) this.boomLichten++;
        if (b.soort === 'fakkel') this.fakkelLichten.push({ x: b.x, y: b.y, los: b, stuk: null, boom: b.boom ?? null });
        else if (b.fakkel && !b.poort) this.fakkelLichten.push({ x: b.x, y: b.y, los: null, stuk: b, boom: null });
      }
    }
    return this.fakkelLichten;
  }

  /**
   * Het dichtstbijzijnde fakkellicht binnen `bereik` van (x, y), of null. `mag` (sinds 0.51.0): alleen licht dat mag
   * (een fakkel in een boom waar al genoeg zombies onder staan, telt niet).
   */
  lichtBij(x: number, y: number, bereik: number, mag?: (l: FakkelLicht) => boolean): FakkelLicht | null {
    let beste: FakkelLicht | null = null;
    let afstand = bereik * bereik;
    for (const l of this.lichten) {
      const d = (l.x - x) ** 2 + (l.y - y) ** 2;
      if (d < afstand && (!mag || mag(l))) {
        afstand = d;
        beste = l;
      }
    }
    return beste;
  }

  get erZijnMuren(): boolean {
    return this.muurVak.width > 0;
  }

  get murenAf(): number {
    return this.lijst.filter((b) => b.soort === 'muur' && b.af).length;
  }
}
