// Opslaan en verder spelen (sinds 0.25.0, stap M1 tot en met M3 uit docs/MULTIPLAYER.md, voor één speler).
// De hele spelstand als gewone gegevens (geen plaatjes, geen Phaser), bewaard op dit toestel (localStorage).
// Wat erin staat, staat hieronder in `Opgeslagen`. Elk onderdeel van het spel maakt zijn eigen stukje
// (bijvoorbeeld Bouwwerken.bewaar) en zet het ook zelf weer terug (Bouwwerken.laad); SpelScene voegt ze samen.
//
// Versie: verandert de vorm van de opslag, dan gaat OPSLAG_VERSIE omhoog. Een oudere opslag wordt dan omgezet
// (zet hieronder een stap in `zetOm`), of, als dat niet kan, netjes geweigerd: dan begint een nieuw spel.

import { lees, bewaar, vergeet } from './opslag';
import { landschap } from './landschap';
import type { NachtPlan } from './nachtplan';
import type { Bevelen } from './commandeur';
import type { BewaardeTutorial } from './tutorial';

/**
 * Versie 2 (sinds 0.26.0): met de sleutel van de kaart. Een opslag van vóór het landschap (versie 1) past niet op de
 * nieuwe kaart en wordt geweigerd: melding en een nieuw spel.
 */
export const OPSLAG_VERSIE = 2;
/** De oudste versie die nog geladen kan worden. */
const OUDSTE_VERSIE = 2;
const SLEUTEL = 'opslag';
/** Hier blijft een opgeslagen spel van een oudere kaart (of een kapot spel) apart bewaard (sinds 0.46.0). */
const RESERVE_KAART = 'opslag-oude-kaart';
const RESERVE_KAPOT = 'opslag-kapot';

/** Een punt met een draaiing (een gebouw). */
export interface BewaardDraai {
  cx: number;
  cy: number;
  hoek: number;
  lax: number;
  lay: number;
  lbx: number;
  lby: number;
}

/** Eén bouwwerk (stuk muur, gebouw of fakkel), ook als het nog een bouwtekening is. */
export interface BewaardStuk {
  soort: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  draai?: BewaardDraai;
  nodig: number;
  hout: number;
  lappenNodig: number;
  lappen: number;
  af: boolean;
  leven: number;
  max: number;
  inhoud: number;
  /** Stukken van één getrokken muur hebben hetzelfde getal. */
  groep?: number;
  vanB?: boolean;
  trap?: { kant: 1 | -1; hand: 1 | -1 | null };
  poort?: { scharnierB: boolean; heel: boolean };
  fakkel?: boolean;
  /** Een losse fakkel die in een boom hangt (sinds 0.51.0). */
  inBoom?: boolean;
  gratis?: boolean;
  bijlen?: number;
  pistolen?: number;
  /** Radio's in een wapenkamer (sinds 0.31.0); in de omroepmast de radio die erin zit (sinds 0.32.0). */
  radios?: number;
  /** Sinds 0.41.0: de voorwerpen met hun kleur (dan zijn de tellers hierboven er niet). */
  voorwerpen?: { naam: string; zeld: string }[];
  /** Het schroot in de omroepmast (sinds 0.32.0). */
  schroot?: number;
  lapVoorraad?: number;
  /** Stenen muur (sinds 0.26.0): steen nodig en al gelegd. Opslag: de blokken steen erin. */
  stenen?: boolean;
  steenNodig?: number;
  steen?: number;
  steenVoorraad?: number;
  /** Een houten stuk muur dat van steen wordt (sinds 0.33.0): zoveel steen nodig, zoveel ligt er al. */
  ombouw?: { nodig: number; steen: number };
  /** De tekening van een hut over een bestaande tent (sinds 0.33.0): als hij af is, wordt die tent een hut. */
  tentOmbouw?: boolean;
  /** Je eigen woning (sinds 0.49.0, deel I): het niveau van het kamp dat hij geeft (2 tot en met 5). */
  woningNiveau?: number;
  /** Gracht en tunnel (sinds 0.50.0): zoveel seconden graven is nodig, en zoveel is er al gegraven. */
  graafNodig?: number;
  graaf?: number;
}

export interface BewaardeTent {
  x: number;
  y: number;
  hoek: number;
  eigen: boolean;
  leven: number;
  /** Een houten hut (sinds 0.33.0). */
  hut?: boolean;
  /** Kapotgeslagen door zombies (sinds 0.54.0): er ligt een tekening op zijn plek (bij de bouwwerken). */
  kapot?: boolean;
}

export interface BewaardeOverlevende {
  naam: string;
  x: number;
  y: number;
  /** Gerekruteerd (in het kamp) of nog wachtend bij het vuur. */
  wacht: boolean;
  /** In het kamp: de plek van zijn tent in de lijst met tenten, en zijn slaapplek. Wachtend: zijn plek bij het vuur. */
  tent: number;
  plek: number;
  wachtDagen: number;
  honger: { balk: number; leeg: number };
  wilEten: boolean;
  leven: number;
  kogels: number;
  /** De plek van zijn taakgebouw in de lijst met bouwwerken (-1: geen taak). */
  werk: number;
  /** Een geplande wissel: -2 geen wissel, -1 geen taak meer, anders het taakgebouw. */
  gepland: number;
  bijl: boolean;
  pistool: boolean;
  stammen: number;
  lappen: number;
  /** Blokken steen die hij draagt (sinds 0.26.0; een bouwer). */
  steen?: number;
  /** Een wachter met een radio (sinds 0.31.0). */
  radio?: boolean;
  /** Sinds 0.41.0: de kleur van zijn hakbijl, zijn vuurwapen, zijn hamer en zijn kleding. Sinds 0.50.0 ook zijn schep, sinds 0.58.0 zijn houweel. */
  uit?: { bijl?: string; wapen?: { naam: string; zeld: string }; hamer?: string; schep?: string; houweel?: string; rugtas?: string; schoenen?: string; pantser?: string };
  /** Kogels die een bouwer naar een munitiekist brengt (sinds 0.51.0). */
  kistKogels?: number;
  /** Gewekt door het alarm van de omroepmast (sinds 0.32.0): de dag erna werkt hij langzamer. */
  gewekt?: boolean;
  /** Sinds 0.43.0: bouwer repareren / bouwen / beide, looter zombies / bessen / beide. */
  bouwModus?: string;
  lootModus?: string;
  moe?: boolean;
  /**
   * Verkenner (sinds 0.35.0; ontbreekt in oudere spellen): de kant die hij verkent (0 noord, 1 oost, 2 zuid, 3 west), een
   * geplande wissel (null: geen verkenner meer), en of hij buiten de kaart is.
   */
  verkent?: number;
  geplandKant?: number | null;
  buitenKaart?: boolean;
  /** Commandeur (sinds 0.36.0; ontbreekt in oudere spellen): is hij het, een geplande wissel, en zijn specialiteit. */
  bevel?: boolean;
  geplandBevel?: boolean;
  specialiteit?: string;
  /** Sinds 0.47.0 (ontbreekt in oudere spellen): hij IS een commandeur (ook als hij nog wacht of iets anders doet). */
  kanBevelen?: boolean;
}

export interface BewaardLichaam {
  x: number;
  y: number;
  soort: string;
  kogels: number;
  eten: number;
  lappen: number;
  bijl: boolean;
  pistool: boolean;
  doorzocht: boolean;
  /** Sinds 0.30.0: de zeldzaamheid van de hakbijl en het pistool erin, en een lantaarn (ontbreekt in oudere spellen). */
  bijlZeld?: string;
  pistoolZeld?: string;
  lantaarn?: string | null;
  /** Sinds 0.31.0: een radio erin (ontbreekt in oudere spellen en als er geen in zit). */
  radio?: boolean;
  /** Sinds 0.41.0: andere voorwerpen erin. */
  extra?: { naam: string; zeld: string }[];
  /** Sinds 0.42.0: schroot dat er nog in zit, en of het een neergelegd bundeltje is. */
  schroot?: number;
  bundel?: boolean;
}

/** De hele spelstand. */
export interface Opgeslagen {
  versie: number;
  /** Met welke versie van het spel bewaard (alleen ter info). */
  spelVersie: string;
  /** De sleutel van de kaart (sinds 0.26.0): is de kaart veranderd, dan past het spel er niet meer op. */
  kaart: string;
  /** Wanneer (milliseconden sinds 1970). */
  tijd: number;
  nacht: number;
  fase: 'nacht' | 'ochtend' | 'dag';
  dagKlok: number;
  verschenenVandaag: boolean;
  munten: number;
  /** Sinds 0.32.0: schroot (buit, voor de omroepmast) en de nacht waarin het alarm al ging (ontbreken in oudere spellen). */
  schroot?: number;
  alarmNacht?: number;
  /** Sinds 0.48.0 (deel H): de dag waarop het testmenu de handelaar stuurde (ontbreekt meestal). */
  handelaarDag?: number;
  /** Sinds 0.40.0: de snelheid (2 = twee keer zo snel; ontbreekt bij 1×). */
  snelheid?: number;
  /** Sinds 0.34.0: het plan van de nachtplanner voor de komende (of deze) nacht, en het zaadje van zijn toeval. */
  nachtplan?: NachtPlan;
  planZaad?: number;
  /** Sinds 0.35.0: de dag waarop de verkenners al gemeld hebben (het nummer van de nacht ervoor). */
  verkenDag?: number;
  /** Sinds 0.36.0: de instructies van de commandeur voor alle bewakers. */
  bevelen?: Bevelen;
  bijlGehad: boolean;
  eersteBijlNacht: number;
  tweedeBijl: boolean;
  /** Sinds 0.30.0: heeft de held de zekere eerste lantaarn al gevonden? */
  lantaarnGehad?: boolean;
  /** Sinds 0.41.0: de voorwerpen in de kist bij de tent, en of de zekere eerste hamer al gevonden is. */
  kist?: { naam: string; zeld: string }[];
  hamerGehad?: boolean;
  /** Sinds 0.58.0: of het zekere eerste houweel al gevonden is. */
  houweelGehad?: boolean;
  /** Eenmalige meldingen die al getoond zijn. */
  gedaan: string[];
  /** Sinds 0.45.0: de tutorial (aan of uit, en welke stappen al gedaan zijn). Een ouder spel heeft hem niet: uit. */
  tutorial?: BewaardeTutorial;
  vuur: number;
  held: {
    x: number;
    y: number;
    leven: number;
    kogels: number;
    spullen: string[];
    gekozen: string;
    draagt: number;
    eten: number;
    etenMee: number;
    kogelsMee: number;
    bijlenMee: number;
    pistolenMee: number;
    /** Radio's die hij meeneemt voor de wapenkamer (sinds 0.31.0). */
    radiosMee?: number;
    lappen: number;
    /** (Alleen in een spel van voor 0.58.0: lappen die hij meenam voor de opslag.) */
    lappenMee?: number;
    /** Sinds 0.42.0: schroot dat hij bij zich heeft. */
    schroot?: number;
    /** Blokken steen op zijn rug (sinds 0.26.0). */
    steen?: number;
    /** Sinds 0.30.0: de zeldzaamheid van zijn spullen, en zijn lantaarn (ontbreekt in oudere spellen). */
    zeld?: Record<string, string>;
    lantaarn?: string | null;
    /** Sinds 0.41.0: pistool of sniper, en de andere vakjes (demper, hamer, rugtas, schoenen, pantser). */
    vuurwapen?: string;
    uit?: Record<string, string | null>;
  };
  honger: { balk: number; leeg: number };
  ervaring: { xp: number; punten: number; niveau: Record<string, number> };
  /** Alleen de bomen die niet gewoon staan: [nummer, staat (0 staat, 1 weg, 2 groeit), grootte, slagen, wachten]. */
  bomen: [number, number, number, number, number][];
  /** Hoeveel bomen de kaart had (anders klopt de lijst hierboven niet). */
  aantalBomen: number;
  /** Stammen op de grond: [x, y, draaiing], een blok steen met een 1 erachter (sinds 0.26.0). */
  stammen: number[][];
  /** Per rots hoeveel slagen er al op zitten (sinds 0.26.0). */
  rotsen?: number[];
  /** Per bessenstruik de dag waarop hij geplukt is, -1 als hij vol zit (sinds 0.43.0). */
  bessen?: number[];
  lichamen: BewaardLichaam[];
  tenten: BewaardeTent[];
  /** (De keuken sinds 0.44.0.) */
  /** `verplaatst` (sinds 0.54.0): de kist staat op de plek van een kapotte hut of keuken. */
  proviand: { soort: 'kist' | 'hut' | 'keuken'; cx: number; cy: number; hoek: number; eten: number; leven: number; verplaatst?: boolean };
  bouw: BewaardStuk[];
  overlevenden: BewaardeOverlevende[];
  naamTeller: number;
}

/** Wat er bij het lezen uitkwam. */
/** 'kaart': een goed opgeslagen spel, maar van een oudere kaart (sinds 0.27.0): dan een nieuw kamp met die melding. */
export type Gelezen = { soort: 'geen' } | { soort: 'goed'; data: Opgeslagen } | { soort: 'kapot' } | { soort: 'kaart' };

/** Is er een opgeslagen spel (ook als het misschien kapot is)? */
export function heeftOpslag(): boolean {
  return lees(SLEUTEL) !== null;
}

/** Bewaar de spelstand. Geeft false als het niet lukte (volle opslag, privé-venster). */
export function schrijfOpslag(data: Opgeslagen): boolean {
  return bewaar(SLEUTEL, JSON.stringify(data));
}

export function wisOpslag(): void {
  vergeet(SLEUTEL);
}

/**
 * Een opgeslagen spel dat niet meer geladen kan worden (van een oudere kaart, of kapot) apart bewaren voordat er een
 * nieuw spel begint (sinds 0.46.0): zo gaat het niet verloren en kan het later misschien nog omgezet worden. Een
 * eerder apart bewaard spel van dezelfde soort wordt daarbij vervangen. Geeft false als het niet lukte (dan gaat het
 * spel gewoon verder).
 */
export function bewaarOudeOpslag(soort: 'kaart' | 'kapot'): boolean {
  const tekst = lees(SLEUTEL);
  if (tekst === null) return false;
  return bewaar(soort === 'kaart' ? RESERVE_KAART : RESERVE_KAPOT, tekst);
}

/** Het apart bewaarde spel van die soort (sinds 0.46.0), of null. */
export function leesOudeOpslag(soort: 'kaart' | 'kapot'): string | null {
  return lees(soort === 'kaart' ? RESERVE_KAART : RESERVE_KAPOT);
}

/** Lees de opslag, zet een oudere versie om, en kijk of de vorm klopt. Nooit een fout naar buiten: dan 'kapot'. */
export function leesOpslag(): Gelezen {
  const tekst = lees(SLEUTEL);
  if (tekst === null) return { soort: 'geen' };
  return ontleed(tekst);
}

/** Los van de opslag te testen. */
export function ontleed(tekst: string): Gelezen {
  try {
    const ruw: unknown = JSON.parse(tekst);
    const data = zetOm(ruw);
    if (data && data.kaart !== landschap.sleutel && klopt({ ...data, kaart: landschap.sleutel })) return { soort: 'kaart' };
    return data && klopt(data) ? { soort: 'goed', data } : { soort: 'kapot' };
  } catch {
    return { soort: 'kapot' };
  }
}

/** Een oudere opslag omzetten naar de huidige vorm (nu nog niets om te zetten), of null als dat niet kan. */
function zetOm(ruw: unknown): Opgeslagen | null {
  if (typeof ruw !== 'object' || ruw === null) return null;
  const versie = (ruw as { versie?: unknown }).versie;
  if (typeof versie !== 'number' || versie < OUDSTE_VERSIE || versie > OPSLAG_VERSIE) return null;
  // Hier komen later stappen als: if (versie === 1) { ...; versie = 2; }
  return ruw as Opgeslagen;
}

const getal = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Grove controle van de vorm: alles wat het laden nodig heeft, is er en heeft de goede soort. */
function klopt(d: Opgeslagen): boolean {
  if (d.kaart !== landschap.sleutel) return false;
  if (!getal(d.nacht) || d.nacht < 1 || !['nacht', 'ochtend', 'dag'].includes(d.fase)) return false;
  if (!getal(d.dagKlok) || !getal(d.munten) || !getal(d.vuur) || !getal(d.aantalBomen)) return false;
  const h = d.held;
  if (!h || !getal(h.x) || !getal(h.y) || !getal(h.leven) || !getal(h.kogels) || !Array.isArray(h.spullen)) return false;
  if (!d.honger || !getal(d.honger.balk) || !getal(d.honger.leeg)) return false;
  if (!d.ervaring || !getal(d.ervaring.xp) || typeof d.ervaring.niveau !== 'object') return false;
  for (const lijst of [d.bomen, d.stammen, d.lichamen, d.tenten, d.bouw, d.overlevenden, d.gedaan]) if (!Array.isArray(lijst)) return false;
  if (!d.proviand || !getal(d.proviand.cx) || !getal(d.proviand.eten)) return false;
  for (const b of d.bouw) if (!b || typeof b.soort !== 'string' || !getal(b.ax) || !getal(b.nodig) || !getal(b.max)) return false;
  for (const t of d.tenten) if (!t || !getal(t.x) || !getal(t.y)) return false;
  for (const o of d.overlevenden) if (!o || typeof o.naam !== 'string' || !getal(o.x) || !getal(o.tent) || !o.honger) return false;
  return true;
}
