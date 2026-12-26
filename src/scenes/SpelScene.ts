// De speelwereld: kaart, kampvuur, held, zombies, kogels, snippers, lichamen en munten. De camera volgt de held.
// Hier lopen ook de nachten en dagen: een nacht eindigt pas als de tijd om is én alle zombies dood zijn.
// Daarna komt de zon op en wordt het dag: geen zombies, en na de dagklok begint vanzelf de nacht
// (de speler kan de nacht ook eerder starten). Dode zombies blijven liggen tot de dag.
// Overdag werk je: hakken, stammen dragen en bouwen. 's Nachts kan dat niet (zie magWerken). Lichamen doorzoeken
// (looten) kan alleen overdag (0.15.0 tot 0.23.0 ook 's nachts; zie magLooten).
// Alles wat over het spel heen ligt (titel, joystick, levensbalk, borden) staat in HudScene.

import Phaser from 'phaser';
import { instellingen, kaartMaat, type Nacht } from '../config/instellingen';
import { uiterlijk, type KleineBalk, type LandschapBeeld, type Lichtje, type Sfeer } from '../uiterlijk/uiterlijk';
import { Held } from '../figuren/Held';
import { Kampvuur } from '../figuren/Kampvuur';
import { Zombies } from '../systemen/Zombies';
import { Kogels } from '../systemen/Kogels';
import { Munten } from '../systemen/Munten';
import { Lichamen, type Lichaam } from '../systemen/Lichamen';
import { Ervaring, type Verbetering } from '../systemen/Ervaring';
import type { Zombie } from '../figuren/Zombie';
import { Snippers, tril } from '../stijl/gevoel';
import { palet } from '../stijl/palet';
import { scherm, SCHERM_VERANDERD } from '../scherm';
import { isTestmodus } from '../systemen/proefomgeving';
import { Bos, type Boom } from '../systemen/Bos';
import { Kamp } from '../systemen/Kamp';
import { Stammen } from '../systemen/Stammen';
import { Rotsen, type Rots } from '../systemen/Rotsen';
import { Bessen } from '../systemen/Bessen';
import { Bankjes } from '../systemen/Bankjes';
import { VERBRUIK, type Verbruik } from '../systemen/verbruik';
import { herstelPer } from '../systemen/herstel';
import { dagMinuut, nachtMinuut, isAvond as isAvondTijd, DAG_BEGIN } from '../systemen/klok';
import { bewaar, lees, vergeet } from '../systemen/opslag';
import { Tutorial, type TutorialDoel, type TutorialKijk } from '../systemen/tutorial';
import { wapens, zeldzaamheden, type WapenNaam, type Zeldzaamheid } from '../config/wapens';
import { RADIO_ZELD, trede, VOORWERP_NAMEN, type Voorwerp } from '../systemen/voorwerpen';
import { Kist } from '../systemen/Kist';
import { OPSLAG_SOORTEN, schrootIn, schrootPlek, inBak, type OpslagSoort } from '../systemen/opslagInhoud';
import { haalVoorwerpen, heeftVoorwerp, legInVoorraad, neemPrecies, neemSlechtste, rolVondsten, rugtasPlekken, stopInLichaam, tel, vakVan, vraagKeuze, type Bak, type Kleding, type Vak, type VoorraadPlek } from '../systemen/uitrusting';
import { gezien, type Kijker, type Licht } from '../systemen/uitkijk';
import { verzameling } from '../systemen/verzameling';
import { leesZeld } from '../systemen/Lichamen';
import { Bouwwerken, type Bouwwerk } from '../systemen/Bouwwerken';
import { Tenten, type Tent } from '../systemen/Tenten';
import { Overlevenden, type Overlevende } from '../systemen/Overlevenden';
import { Handelaar } from '../systemen/Handelaar';
import { commandeurKans, groepVandaag, overlevendenRitme } from '../systemen/radiostation';
import { Herstellen } from '../systemen/Herstellen';
import { Proviand } from '../systemen/Proviand';
import { Muurloop } from '../systemen/Muurloop';
import { Taken, heeftVondst } from '../systemen/Taken';
import { kanAlarm, schrootBuit } from '../systemen/omroep';
import { TAAK_SOORTEN } from '../systemen/taaksoort';
import { type Hongerbalk, volleBalk, zakHonger, eet, heeftHonger, bijnaLeeg } from '../systemen/honger';
import { cirkelPlaatje, icoonTextuur, laadIconen, type IcoonNaam } from '../uiterlijk/iconen';
import { geluid } from '../systemen/Geluid';
import type { Stam } from '../systemen/Stammen';
import { besturing } from '../systemen/invoer';
import { lijnDoorDelen, puntInDeel, type VastDeel } from '../systemen/vastVlak';
import { wereld } from '../systemen/draai';
import { kwetsbaarGebouw, SlaLijst } from '../systemen/gebouwAanval';
import { OPSLAG_VERSIE, heeftOpslag, schrijfOpslag, wisOpslag, type Opgeslagen } from '../systemen/bewaren';
import { gewogen, isNachtPlan } from '../systemen/nachtplan';
import { versie } from '../systemen/versie';
import { BERG, landschap, RIVIER } from '../systemen/landschap';
import { Stroming, type StroomGebouwen } from '../systemen/stroming';
import { hoekVan, kantVan, KANTEN, maakNachtPlan, VerdedigingsMeter, type Kant, type NachtPlan, type Verdediging } from '../systemen/nachtplan';
import { vastToeval } from '../systemen/ruis';
import { commandeurBijGroep, isBevelen, kiesSpecialiteit, mengToeval, naamGetal, standaardBevelen, telGespot, type DoelKeuze } from '../systemen/commandeur';
import { baasVan, golfVan, losDeel } from '../systemen/zombiesoorten';
import { ZOMBIE_NAMEN, type ZombieNaam } from '../config/zombies';
import { zombieTextuur } from '../uiterlijk/zombieVerf';
import { alleenInBeeld } from '../uiterlijk/inBeeld';
import { grondvelVan, type Grondvel } from '../uiterlijk/grondvel';
import { opHeleBeeldpunten } from '../uiterlijk/heleBeeldpunten';

/** Een punt op de kaart. */
interface Punt {
  x: number;
  y: number;
}

/** Seintjes van de speelwereld naar de HUD. */
export const GAME_OVER = 'game-over';
export const OPNIEUW_BEGONNEN = 'opnieuw-begonnen';
export const NACHT_BEGONNEN = 'nacht-begonnen';
export const ZON_OP = 'zon-op';
export const DAG_BEGONNEN = 'dag-begonnen';
/** Een munt is opgepakt op (x, y) in de wereld: de HUD laat hem naar de teller vliegen. */
export const MUNT_GEPAKT = 'munt-gepakt';
/** Een lichaam is doorzocht op (x, y): zoveel kogels en munten gevonden (de HUD laat zien wat). */
export const BUIT = 'buit';
/** De speler doet iets voor het eerst (bijvoorbeeld 'looten'). Hier kan later de tutorial op aanhaken (stap K22). */
export const EERSTE_KEER = 'eerste-keer';
/** Ervaringspunten verdiend op (x, y): aantal, en hoeveel nieuwe verbeterpunten dat opleverde. */
export const XP = 'xp';
/** Eten: de held legde `aantal` eten in de proviand op (x, y). */
export const ETEN_GELEGD = 'eten-gelegd';
/** Eten (B3): er is gegeten op (x, y) (uit de proviand, of de held uit zijn eigen blikjes). */
export const GEGETEN = 'gegeten';
/** Honger (B4; sinds 0.15.0 als de hongerbalk leeg raakt): de held heeft nu honger. */
export const NIET_GEGETEN = 'niet-gegeten';
/** Honger (B4): de held heeft gegeten en is niet meer zwak. */
export const HONGER_OVER = 'honger-over';
/** Overlevenden (B7): er staan er `aantal` aan de rand van het bos. */
export const OVERLEVENDEN_VERSCHENEN = 'overlevenden-verschenen';
/** De handelaar komt uit het bos (sinds 0.48.0, deel H). */
export const HANDELAAR_KOMT = 'handelaar-komt';
/** Overlevenden (B7): een overlevende sluit zich aan op (x, y). */
export const AANGESLOTEN = 'aangesloten';
/** Overlevenden (B7): bij het begin van de nacht hebben er `aantal` honger. */
export const OVERLEVENDEN_HONGER = 'overlevenden-honger';
/** Overlevenden (B7): een overlevende is gestorven van de honger op (x, y). */
export const OVERLEVENDE_DOOD = 'overlevende-dood';
/** Overlevenden (B7): `aantal` overlevenden hebben geen slaapplek meer en zijn vertrokken. */
export const OVERLEVENDEN_WEG = 'overlevenden-weg';
/** Een wachtende overlevende is aangevallen en weggerend (sinds 0.18.0). */
export const OVERLEVENDE_GEVLUCHT = 'overlevende-gevlucht';
/**
 * Iets nieuws gevonden (bijvoorbeeld 'bijl'). Tweede waarde (sinds 0.21.0): komt het in zijn handen (true) of neemt
 * hij het mee voor de wapenkamer (false).
 */
export const GEREEDSCHAP = 'gereedschap';
/** Een hakbijl of pistool die hij niet kan dragen, blijft in het lichaam liggen (sinds 0.21.0; met de naam erbij). */
export const BIJL_BLIJFT = 'bijl-blijft';
/**
 * Sinds 0.41.0 (deel B): iets beters gevonden (het Voorwerp, en of de kaart nieuw is). Het ligt al in de opslag; de
 * HUD vraagt "Uitrusten" of "Naar de opslag".
 */
export const KEUZE = 'keuze';
/** Aan het eind van de dag (sinds 0.30.0): wat de overlevenden vandaag vonden (DagVondst), als het iets is. */
export const DAG_VONDST = 'dag-vondst';
/** Het alarm van de omroepmast ging (sinds 0.32.0): hoeveel overlevenden opstonden. */
export const ALARM = 'alarm';
/** Een verkenner meldt een grote groep die vannacht van zijn kant komt (sinds 0.35.0): de kant. */
export const VERKENNER_MELDING = 'verkenner-melding';
/** De bazenronde (sinds 0.37.0): de baas verschijnt (de zombie). */
export const BAAS_KOMT = 'baas-komt';
/** De eerste keer dat een zombiesoort verslagen is (sinds 0.37.0): zijn kaart in de verzameling is vrij (de soort). */
export const NIEUWE_ZOMBIEKAART = 'nieuwe-zombiekaart';
/** Sinds 0.43.0: de held wil herstellen, maar heeft geen hamer (x, y). */
export const HAMER_NODIG = 'hamer-nodig';
/** Sinds 0.58.0: de held staat stil bij een rots, maar heeft geen houweel (x, y). */
export const HOUWEEL_NODIG = 'houweel-nodig';
/** Sinds 0.58.0: de held wil iets in de opslag leggen, maar daar past niets meer van bij (de soort, x, y). */
export const OPSLAG_VOL = 'opslag-vol';
/** Het is 18:00 (sinds 0.44.0, deel E): de dagwerkers stoppen, iedereen eet en gaat rond het vuur zitten. */
export const AVOND_BEGONNEN = 'avond-begonnen';
/** Zombies sloegen een gebouw kapot (sinds 0.54.0, deel A): de soort (zoals op het bouwbord). */
export const GEBOUW_KAPOT = 'gebouw-kapot';
/** Je kamp is gegroeid (sinds 0.49.0, deel I: je woning is een niveau hoger): de bouwgrens is groter. */
export const KAMP_GEGROEID = 'kamp-gegroeid';

/** Een lege groep mensen (voor de poort, als de held dood is). */
const GEEN_MENSEN: readonly { x: number; y: number }[] = [];

/** Wat het bord "De zon komt op" laat zien. */
export interface NachtVerslag {
  nacht: number;
  verslagen: number;
  /** Zombies die bij zonsopgang nog leefden en zijn weggevlucht. */
  gevlucht: number;
}

/** Diepte (wat ligt boven wat). */
// De boomkruinen liggen boven de held, zombies en kogels: eronder zie je ze niet. Het balkje van de held ligt erboven.
/** Een boom zonder fakkel erin (sinds 0.51.0): alleen die kun je omhakken. */
const zonderFakkel = (b: Boom): boolean => !b.fakkel;

const DIEPTE = { snippers: 5, lichamen: 6, stammen: 6, munten: 7, bouw: 8, vuur: 10, zombies: 15, kogels: 18, held: 20, bomen: 21, lootBalk: 22, houtsnippers: 22, heldBalk: 23, sfeer: 30 } as const;

/** Onder deze naam onthoudt het toestel de zoomstand. */
const ZOOM_SLEUTEL = 'zoom';
/** De tutorial op dit toestel (sinds 0.45.0): 'klaar' (helemaal doorlopen) of 'uit' (uitgezet); anders begint hij bij een nieuw spel. */
const TUTORIAL_SLEUTEL = 'tutorial';
/** Zo vaak kijkt de tutorial wat er is (seconden, echte tijd): zuinig, niet elk beeld. */
const TUTORIAL_TIK = 0.25;

/** De tellers van de tutorial (wat de speler in dit spel deed). Niet bewaard: een stap telt vanaf zijn begin. */
function nieuweTutTel(): { gelopen: number; gelooted: number; houtInVuur: number; etenGelegd: number; nachtGebouwd: boolean; uitrusting: boolean } {
  return { gelopen: 0, gelooted: 0, houtInVuur: 0, etenGelegd: 0, nachtGebouwd: false, uitrusting: false };
}

/** De onthouden zoomstand, of de beginstand als er niets (geldigs) onthouden is. */
/**
 * De dichtstbijzijnde plek bij (x, y) waar iemand met straal `straal` kan staan: op land, niet tegen rivier of berg, en
 * bereikbaar vanaf het kamp (sinds 0.46.0, voor het testmenu). Zoekt in ringen tot 640 ver; null als er niets is.
 */
function vrijePlekBij(x: number, y: number, straal: number): { x: number; y: number } | null {
  const rand = 64;
  const goed = (px: number, py: number) =>
    px > rand && py > rand && px < kaartMaat.breedte - rand && py < kaartMaat.hoogte - rand && landschap.bereikbaar(px, py) && !landschap.raaktHard(px, py, straal);
  if (goed(x, y)) return { x, y };
  for (let r = 32; r <= 640; r += 32) {
    for (let i = 0; i < 16; i++) {
      const hoek = (i / 16) * Math.PI * 2;
      const px = Math.round(x + Math.cos(hoek) * r);
      const py = Math.round(y + Math.sin(hoek) * r);
      if (goed(px, py)) return { x: px, y: py };
    }
  }
  return null;
}

function onthoudenZoom(): number {
  const { start, kleinste, grootste } = instellingen.camera.zoom;
  const getal = Number.parseFloat(lees(ZOOM_SLEUTEL) ?? '');
  return Number.isFinite(getal) ? Phaser.Math.Clamp(getal, kleinste, grootste) : start;
}

/** De instellingen van nacht `nummer`. Na de laatste nacht in de lijst blijft die terugkomen. */
export function nachtVan(nummer: number): Nacht {
  const lijst = instellingen.nachten;
  const deel = instellingen.balans.zombiesPerNacht;
  // Sinds 0.38.0: het aantal zombies maal de balans voor testers (één keer per nacht uitgerekend en bewaard).
  if (bijgewerkt.length !== lijst.length || bijgewerktDeel !== deel) {
    bijgewerktDeel = deel;
    bijgewerkt = lijst.map((n) => ({ ...n, aantal: Math.max(1, Math.round(n.aantal * deel)) }));
  }
  return bijgewerkt[Math.min(nummer, lijst.length) - 1];
}
let bijgewerkt: Nacht[] = [];
let bijgewerktDeel = 1;

export class SpelScene extends Phaser.Scene {
  held!: Held;
  vuur!: Kampvuur;
  zombies!: Zombies;
  private kogels!: Kogels;
  private snippers!: Snippers;
  private munten!: Munten;
  lichamen!: Lichamen;
  /** Op de muur lopen, trappen en de binnenkant van ommuringen (sinds 0.16.0). */
  muurloop!: Muurloop;
  /** De stromingskaart (sinds 0.26.0): één routekaart voor alle zombies. */
  stroming!: Stroming;
  /** De route van sluipers (sinds 0.34.0): buiten het zicht van uitkijktorens. */
  sluipStroming!: Stroming;
  /**
   * De nachtplanner (sinds 0.34.0, deel B; verborgen): het plan voor de komende nacht (overdag) of deze nacht. Gemaakt
   * bij zonsopgang, met de verdediging van de nacht ervoor.
   */
  nachtplan: NachtPlan | null = null;
  /** Het zaadje voor het toeval van de planner (per spel; bewaard). */
  planZaad = Math.floor(Math.random() * 1e9);
  /** Meet 's nachts de verdediging aan elke kant. */
  readonly verdedigingsMeter = new VerdedigingsMeter();
  private meetKlok = 0;
  /** Hoe ver een uitkijktoren kijkt (sinds 0.29.0; even zichtbaar na een tik). */
  private zichtCirkel: Phaser.GameObjects.Container | null = null;
  bos!: Bos;
  /** Het geschilderde landschap (sinds 0.27.0): alleen wat in beeld is, wordt getekend. */
  private landBeeld!: LandschapBeeld;
  /** De grond als één laag (sinds 0.57.0, zuinig). */
  private grond!: Grondvel;
  kamp!: Kamp;
  stammen!: Stammen;
  /** Rotsen om steen uit te hakken (sinds 0.26.0). */
  rotsen!: Rotsen;
  /** De bessenstruiken (sinds 0.43.0, deel D). */
  bessen!: Bessen;
  /** De bankjes rond het vuur (sinds 0.44.0, deel E). */
  bankjes!: Bankjes;
  private bankKlok = 0;
  private bankVorig = Number.NaN;
  private houtsnippers!: Snippers;
  private steensplinters!: Snippers;
  /** Bouwwerken en bouwtekeningen (K9 en K10). */
  bouw!: Bouwwerken;
  /** De overlevenden (B7). */
  overlevenden!: Overlevenden;
  /** De handelaar (sinds 0.48.0, deel H): komt om de zoveel dagen overdag bij het vuur staan. */
  handelaar!: Handelaar;
  /** Rekruteren (B7): bij wie de held nu staat, en hoe ver het balkje is. */
  private rekruteerDoel: Overlevende | null = null;
  private rekruteerDeel = 0;
  private rekruteerBalk!: KleineBalk;
  /** Zijn de overlevenden van vandaag al verschenen? */
  private verschenenVandaag = false;
  /** De tenten (B3): slaapplekken. */
  tenten!: Tenten;
  /** De proviand (sinds 0.15.0): hier wordt het eten bewaard. */
  proviand!: Proviand;
  /** De kist voor voorwerpen bij je tent (sinds 0.41.0, deel B). */
  kist!: Kist;
  /** Herstellen (stap K11, sinds 0.24.0): wat er beschadigd is en het herstellen zelf. */
  herstellen!: Herstellen;
  /** De hongerbalk van de held (sinds 0.15.0). */
  readonly heldHonger: Hongerbalk = volleBalk();
  /** In de bouwstand: de camera kijkt uitgezoomd naar het kamp, de held staat stil. */
  bouwt = false;
  private zoomVoorBouwen = 1;
  /** Oppakken (een stam, of uit de opslag): waar, en hoe ver het balkje is (0 tot 1). */
  private oppak: { doel: Stam | Bouwwerk; deel: number } | null = null;
  private houtBalk!: KleineBalk;
  /** De stam die hij deze stap kan oppakken (zie stamOmOpTePakken). */
  private teOppakken: Stam | null = null;
  /** Tijd sinds de vorige stam die hij neerlegde. */
  private legKlok = 0;
  /** Stam in het kampvuur gooien (sinds 0.20.0): eigen klokje, los van het neerleggen bij bouwwerken. */
  private vuurLegKlok = 0;
  /**
   * De opslag (sinds 0.58.0): wat de held er zelf uit haalde (dat gaat er niet meteen weer in), hoe lang hij al bij elke
   * opslag weg is, en van welke soorten hij deze keer al hoorde dat er niets meer bij past.
   */
  private readonly zelfGepakt = new Set<OpslagSoort>();
  private wegBijOpslag = 0;
  private readonly volGemeld = new Set<OpslagSoort>();
  /** Wanneer de held voor het laatst hoorde dat hij een houweel nodig heeft. */
  private houweelHint = -Infinity;
  /** Wie een poort kan laten opengaan (sinds 0.26.4): de held en de overlevenden. Eén keer gemaakt, elk beeld gevuld. */
  private readonly poortMensen: (readonly { x: number; y: number; opMuur?: boolean }[])[] = [GEEN_MENSEN, GEEN_MENSEN];
  private heldLijst: readonly { x: number; y: number; opMuur?: boolean }[] = GEEN_MENSEN;
  /** Over zoveel seconden kreunt er weer een zombie (geluid, 's nachts). */
  private kreunKlok = 2;
  /** Bukt hij voor looten of voor oppakken? */
  private lootBukt = false;
  private houtBukt = false;
  /** Hoe snel de tijd gaat (testmenu). */
  tijdSchaal: number = lees('snelheid') === '2' ? 2 : 1;
  /** De snelheid die de speler koos met de knop naast de pauzeknop (sinds 0.40.0): 1 of 2; onthouden. */
  snelheid: 1 | 2 = lees('snelheid') === '2' ? 2 : 1;
  /** Net iets laten vallen (sinds 0.40.0): niet meteen weer oppakken, eerst even weglopen. */
  private netGevallen: Punt | null = null;
  /** Hij bouwt of herstelt nu en staat stil (sinds 0.40.0): dan valt hij niet aan. */
  private repareert = false;
  /** Doen zombies schade (testmenu)? */
  zombieSchade = true;
  private over = false;

  /** Welke nacht het is (vanaf 1). */
  nacht = 1;
  /** Munten op de teller (de HUD laat ze rustig optellen). */
  muntenTotaal: number = instellingen.start.munten;
  /**
   * Schroot in de opslag (sinds 0.42.0, deel C; daarvoor een losse teller). De held brengt het erheen, een looter ook.
   * Het hoort bij het kamp: weghalen van een opslag laat het niet verdwijnen.
   */
  schrootInOpslag = 0;

  /** Al het schroot (sinds 0.32.0, deel G, voor de omroepmast): in de opslag en wat de held bij zich heeft. */
  get schroot(): number {
    return this.schrootInOpslag + this.held.schroot;
  }

  /** Het totaal zetten: erbij gaat naar de opslag; eraf eerst uit de opslag, dan van wat de held draagt. */
  set schroot(n: number) {
    const verschil = Math.max(0, n) - this.schroot;
    if (verschil >= 0) {
      this.schrootInOpslag += verschil;
      return;
    }
    const uitOpslag = Math.min(this.schrootInOpslag, -verschil);
    this.schrootInOpslag -= uitOpslag;
    this.held.schroot = Math.max(0, this.held.schroot - (-verschil - uitOpslag));
  }
  /** In welke nacht het alarm van de omroepmast al ging (0: nog nooit); één keer per nacht. */
  alarmNacht = 0;
  /** Verkenners (sinds 0.35.0): de dag (het nummer van de nacht ervoor) waarop ze al gemeld hebben (bewaard). */
  verkenDag = 0;
  /** Meldingen van verkenners die nog moeten komen (één voor één), en de tijd tot de volgende. */
  private readonly verkenRij: Kant[] = [];
  private verkenKlok = 0;
  /** De uitgangen van verkenners per kant (opnieuw als de routekaart verandert). */
  private readonly uitgangen: (Punt | null)[] = [null, null, null, null];
  private uitgangKeer = -1;
  /** 'nacht': zombies komen; 'ochtend': het bord "De zon komt op" staat er; 'dag': licht, geen zombies. */
  fase: 'nacht' | 'ochtend' | 'dag' = 'nacht';
  /** 0 = dag, 1 = nacht. Schuift rustig tussen de twee. */
  private donker = 1;
  private sfeer!: Sfeer;
  private readonly lichten: Lichtje[] = [
    { x: 0, y: 0, straal: 0 },
    { x: 0, y: 0, straal: 0 },
  ];
  /** Lichtjes voor de fakkels (sinds 0.19.0), hergebruikt; alleen die in beeld komen in `lichten`. */
  private readonly fakkelLichtjes: Lichtje[] = [];
  private nachtKlok = 0;
  /** Hoe lang het al dag is (seconden). */
  private dagKlok = 0;
  /** Is het vandaag al 18:00 geweest (sinds 0.44.0)? */
  private avondBegonnen = false;
  /** Hoe lang het bord "De zon komt op" er al staat (seconden). */
  private ochtendKlok = 0;
  private verslagen = 0;
  /** Het eten van deze nacht dat nog in zombies zit, en hoeveel zombies er nog komen (verborgen, sinds 0.12.1). */
  private etenOver = 0;
  private zombiesOver = 0;
  /** Het lichaam dat de held nu doorzoekt, en hoe ver hij is (0 tot 1). */
  private lootDoel: Lichaam | null = null;
  private lootDeel = 0;
  private lootBalk!: KleineBalk;
  /** Ervaringspunten en verbeteringen van de held (stap K4). */
  readonly ervaring = new Ervaring();
  /** Wat de speler al eens gedaan heeft (voor het seintje EERSTE_KEER). */
  private readonly gedaan = new Set<string>();
  /** Volgt de camera nu de held (of kijkt hij naar het vuur omdat de held neerligt)? */
  private volgtHeld = true;
  /**
   * Mag het spel nu vanzelf bewaard worden (sinds 0.25.0)? Niet zolang de speler op het startbord nog kiest tussen
   * "Verder spelen" en "Nieuw spel" (anders zou het nieuwe begin het opgeslagen kamp overschrijven), en niet na game over.
   */
  magBewaren = false;
  /** Was er bij het opstarten al een opgeslagen spel? Dan toont de HUD het startbord. */
  wachtOpKeuze = false;
  /** De tutorial (sinds 0.45.0, K22): welke uitleg er nu staat. De HUD tekent de melding en de pijl. */
  readonly tutorial = new Tutorial();
  /** Waar de pijl van de tutorial naar wijst (iets in de wereld), of null. */
  tutorialDoel: { x: number; y: number } | null = null;
  /** Staat de melding van de tutorial in beeld (zegt de HUD)? Zo niet, dan loopt de tijd van een stap niet door. */
  tutorialZichtbaar = true;
  private tutKlok = 0;
  private tutTel = nieuweTutTel();
  private readonly tutVorige = { x: 0, y: 0 };
  /** Hoe lang het laatste bewaren duurde (ms), voor de metingen. */
  bewaarTijd = 0;

  constructor() {
    super('spel');
  }

  /** De icoontjes (sinds 0.15.1 plaatjes in public/iconen/) één keer laden, voordat het spel en de HUD beginnen. */
  preload(): void {
    laadIconen(this);
  }

  create(): void {
    const { breedte, hoogte } = kaartMaat;
    geluid.zetKlaar();
    alleenInBeeld(this);

    uiterlijk.grond(this, breedte, hoogte, instellingen.kaart.vakjeGrootte);
    this.landBeeld = uiterlijk.landschap(this, landschap);
    this.grond = grondvelVan(this);
    // Het bos (K6): bomen op de vaste kaart. In het donker zwak te zien, net als zombies (het nachtvel ligt erover).
    this.bos = new Bos(this, DIEPTE.bomen);
    this.vuur = new Kampvuur(this, breedte / 2, hoogte / 2);
    this.kamp = new Kamp(this.vuur.x, this.vuur.y);
    this.stammen = new Stammen(this, DIEPTE.stammen);
    // Rotsen bij de bergen (sinds 0.26.0, K20): hier hak je steen. Vast voor iedereen.
    this.rotsen = new Rotsen(this, DIEPTE.stammen - 0.1);
    landschap.rotsDuw = (p, straal) => this.rotsen.duwUit(p, straal);
    this.bessen = new Bessen(this, DIEPTE.stammen - 0.3, this.bos, this.vuur);
    this.vuur.beeld.setDepth(DIEPTE.vuur);
    this.held = new Held(this, this.vuur);
    this.heldLijst = [this.held];
    // Neergevallen ligt hij op de grond: zombies lopen eroverheen.
    this.held.zetDiepte(DIEPTE.held, DIEPTE.snippers + 1, DIEPTE.heldBalk);
    this.held.bos = this.bos;
    this.zombies = new Zombies(this, DIEPTE.zombies);
    // De plaatjes van alle zombiesoorten meteen schilderen (sinds 0.37.0; samen minder dan 1 MB). Anders gebeurt dat pas
    // bij de eerste renner, kolos of baas, midden in de nacht: op de testcomputer 2 tot 7 ms, op een telefoon een hapering.
    for (const naam of ZOMBIE_NAMEN) zombieTextuur(this, naam);
    this.zombies.bos = this.bos;
    this.zombies.kamp = this.kamp;
    this.zombies.verboden.push(this.kamp);
    // Niet in, vlak naast of achter rivier en bergen (sinds 0.26.0).
    this.zombies.verboden.push(landschap);
    this.kogels = new Kogels(this, DIEPTE.kogels);
    this.snippers = new Snippers(this, (n) => uiterlijk.snipper(this, n), instellingen.raakgevoel.maxSnippers, DIEPTE.snippers);
    this.houtsnippers = new Snippers(this, (n) => uiterlijk.houtsnipper(this, n), instellingen.raakgevoel.maxSnippers / 4, DIEPTE.houtsnippers);
    this.steensplinters = new Snippers(this, (n) => uiterlijk.steensplinter(this, n), instellingen.raakgevoel.maxSnippers / 8, DIEPTE.houtsnippers);
    this.munten = new Munten(this, DIEPTE.munten);
    this.lichamen = new Lichamen(this, DIEPTE.lichamen);
    this.bouw = new Bouwwerken(this, DIEPTE.bouw, this.bos, this.kamp, this.vuur, (x, y, n) => this.stammen.strooi(x, y, n));
    // De uitkijktoren (sinds 0.29.0) is hoog: zombies en de held lopen eronder door, zoals onder een boomkruin.
    this.bouw.hoogDiepte = DIEPTE.bomen;
    this.zombies.muren = this.bouw;
    this.bouw.legSteenBlokken = (x, y, n) => this.stammen.legSteen(x, y, n);
    // Sinds 0.49.0 (deel I): wegen liggen op de grond (onder de snippers en de stammen); op een weg loopt de held
    // sneller; je woning zet het niveau van het kamp (de bouwgrens).
    this.bouw.grondDiepte = DIEPTE.snippers - 1;
    this.held.wegFactor = (x, y) => this.bouw.wegFactor(x, y);
    this.bouw.heldPlek = () => (this.held.levend ? this.held : null);
    this.bouw.kampNiveauVeranderd = (niveau, gegroeid) => {
      this.kamp.niveau = niveau;
      if (gegroeid) this.events.emit(KAMP_GEGROEID, niveau);
    };
    // Een nieuw spel begint zonder bruggen (het landschap is gedeeld; sinds 0.26.0).
    landschap.zetBruggen([]);
    this.zombies.verboden.push(this.bouw);
    this.held.muren = this.bouw;
    this.bos.bezet = (x, y) => this.bouw.bezet(x, y, instellingen.bouwen.boomAfstand + 10);
    this.tenten = new Tenten(this, DIEPTE.bouw, this.vuur.x + instellingen.tent.eigenPlek.dx, this.vuur.y + instellingen.tent.eigenPlek.dy);
    // De proviand (0.15.0): een kist bij het vuur. Hij is vast (zoals een tent) en je kunt er niet op bouwen.
    const pp = instellingen.proviand.plek;
    this.proviand = new Proviand(this, DIEPTE.bouw, this.vuur.x + pp.dx, this.vuur.y + pp.dy);
    this.kist = new Kist(this, DIEPTE.bouw, this.tenten.lijst[0].draai);
    this.tenten.ook = () => this.proviand.vast;
    this.tenten.ookMeer = () => this.bouw.vast;
    // Sinds 0.53.0 (deel J): de vallen houden alleen mensen tegen (zombies vallen erin).
    this.tenten.alleenMensen = () => this.bouw.vallenVast;
    // De stromingskaart (sinds 0.26.0): alleen de stukken muur tellen (af; een poort telt altijd als dicht).
    const bouw = this.bouw;
    // (Vaste lijsten: één keer gemaakt, niet per beeld.)
    const delenLijst = [this.tenten.lijst, this.proviand.vast, this.bouw.vast];
    const kenmerkVan = (lijsten: readonly (readonly VastDeel[])[]) => {
      let k = 0;
      for (const delen of lijsten) for (const d of delen) k += d.ax * 3 + d.ay * 7 + d.bx * 11 + d.by * 13 + 1;
      return k;
    };
    // Wat zombies nooit kapotslaan (sinds 0.54.0, deel A): je eigen tent, je woning en de proviandkist.
    const harde: VastDeel[] = [];
    const hardeLijst = [harde];
    const hardeDelen = () => {
      harde.length = 0;
      for (const t of this.tenten.lijst) if (t.eigen) harde.push(t);
      if (this.proviand.soort === 'kist') harde.push(this.proviand.vast[0]);
      for (const d of bouw.vast) if (!kwetsbaarGebouw(d.van.soort)) harde.push(d);
      return hardeLijst;
    };
    // Al het andere wel, als het op hun weg naar het vuur staat (de regels staan in gebouwAanval.ts). De lijst wordt alleen
    // opnieuw gemaakt als er een gebouw bij komt, kapotgaat of weggaat.
    const slaLijst = new SlaLijst<Bouwwerk | Tent | Proviand>();
    const slaBron = [this.tenten.lijst, this.proviand.vast, bouw.vast, bouw.kogelVast];
    let slaKenmerk = NaN;
    this.zombies.gebouwen = slaLijst;
    this.zombies.kijkGebouwen = () => {
      const k = kenmerkVan(slaBron) + (this.proviand.soort === 'kist' ? 0.5 : 0);
      if (k === slaKenmerk) return;
      slaKenmerk = k;
      const raakbaar: { deel: VastDeel; doel: Bouwwerk | Tent | Proviand }[] = [];
      for (const t of this.tenten.lijst) if (!t.eigen) raakbaar.push({ deel: t, doel: t });
      if (this.proviand.soort !== 'kist') raakbaar.push({ deel: this.proviand.vast[0], doel: this.proviand });
      for (const d of [...bouw.vast, ...bouw.kogelVast]) if (kwetsbaarGebouw(d.van.soort)) raakbaar.push({ deel: d, doel: d.van });
      slaLijst.zet(raakbaar, hardeDelen()[0]);
    };
    this.zombies.raakGebouw = (g, schade) => {
      if (g.weg || !this.raakGebouw(g.doel as Bouwwerk | Tent | Proviand, schade)) return;
      g.weg = true;
      slaKenmerk = NaN;
    };
    const murenVoorRoute = function* () {
      for (const b of bouw.lijst) if (b.soort === 'muur') yield b;
    };
    // Twee kaarten: sluipers lopen om elk gebouw heen; voor de andere zombies telt alleen wat nooit kapotgaat (over de rest
    // beslissen ze zelf, van dichtbij; sinds 0.54.0).
    const routeGebouwen = (lijsten: () => readonly (readonly VastDeel[])[]): StroomGebouwen => ({
      vakken: (cel, markeer) => {
        for (const delen of lijsten()) {
          for (const d of delen) {
            const x0 = Math.floor(Math.min(d.ax, d.bx) / cel);
            const x1 = Math.floor(Math.max(d.ax, d.bx) / cel);
            const y0 = Math.floor(Math.min(d.ay, d.by) / cel);
            const y1 = Math.floor(Math.max(d.ay, d.by) / cel);
            for (let vy = y0; vy <= y1; vy++) {
              for (let vx = x0; vx <= x1; vx++) if (puntInDeel(d, (vx + 0.5) * cel, (vy + 0.5) * cel)) markeer(vx, vy);
            }
          }
        }
        // De rotsen (sinds 0.28.0): ook daar lopen zombies omheen. Eerst liepen ze er recht op af; de rots duwde ze
        // opzij, soms tegen een muur aan, en dan gingen ze die muur slaan. (Sinds 0.58.0 kan een rots op raken: zie het
        // kenmerk hieronder en rotsen.veranderd.)
        const rs = instellingen.steen.rotsStraal;
        for (const r of this.rotsen.lijst) {
          markeer(Math.floor(r.x / cel), Math.floor(r.y / cel)); // altijd het vakje onder het midden
          for (let vy = Math.floor((r.y - rs) / cel); vy <= Math.floor((r.y + rs) / cel); vy++) {
            for (let vx = Math.floor((r.x - rs) / cel); vx <= Math.floor((r.x + rs) / cel); vx++) {
              if (Math.hypot((vx + 0.5) * cel - r.x, (vy + 0.5) * cel - r.y) <= rs) markeer(vx, vy);
            }
          }
        }
        // De muurtorens (sinds 0.29.0): ze steken aan beide kanten uit de muur; daar lopen zombies omheen.
        for (const d of bouw.torenDelen) {
          for (let vy = Math.floor(d.ay / cel); vy <= Math.floor(d.by / cel); vy++) {
            for (let vx = Math.floor(d.ax / cel); vx <= Math.floor(d.bx / cel); vx++) if (puntInDeel(d, (vx + 0.5) * cel, (vy + 0.5) * cel)) markeer(vx, vy);
          }
        }
      },
      kenmerk: () => kenmerkVan(lijsten()) + this.rotsen.lijst.length * 13.7,
    });
    // Droge grachten (sinds 0.50.0, extra deel B): begaanbaar, maar duur (zombies klimmen er langzaam doorheen).
    const traagVoorRoute = { vakken: (cel: number, markeer: (vx: number, vy: number, kost: number) => void) => bouw.traagVakken(cel, markeer), kenmerk: () => bouw.graafKenmerk };
    this.stroming = new Stroming(this.vuur, landschap, murenVoorRoute, routeGebouwen(hardeDelen), undefined, traagVoorRoute);
    this.zombies.stroming = this.stroming;
    // De route van sluipers (sinds 0.34.0, verborgen): dezelfde kaart, maar in het zicht van een uitkijktoren is lopen
    // duurder. Alleen uitgerekend als er een sluiper om vraagt.
    const zichtKenmerk = () => {
      let k = 0;
      for (const d of bouw.lijst) if (d.soort === 'uitkijktoren' && d.af) k += 1 + d.x * 3 + d.y * 7;
      return k;
    };
    this.sluipStroming = new Stroming(this.vuur, landschap, murenVoorRoute, routeGebouwen(() => delenLijst), {
      vakken: (cel, markeer) => {
        const kost = instellingen.nachtplan.zichtKost;
        for (const d of bouw.lijst) {
          if (d.soort !== 'uitkijktoren' || !d.af) continue;
          const r = bouw.zichtVan(d);
          for (let vy = Math.floor((d.y - r) / cel); vy <= Math.floor((d.y + r) / cel); vy++) {
            for (let vx = Math.floor((d.x - r) / cel); vx <= Math.floor((d.x + r) / cel); vx++) {
              if (Math.hypot((vx + 0.5) * cel - d.x, (vy + 0.5) * cel - d.y) <= r) markeer(vx, vy, kost);
            }
          }
        }
      },
      kenmerk: zichtKenmerk,
    }, traagVoorRoute);
    this.zombies.sluipStroming = this.sluipStroming;
    this.bouw.poortVeranderd = () => {
      this.muurloop.grondVeranderd();
      this.routesVeranderd();
      this.overlevenden?.poortVeranderd();
    };
    this.bouw.extraBezet = () => [...this.tenten.vlakken, this.proviand.draai];
    // Geen smal gat tussen gebouwen (sinds 0.26.4): de tenten, de proviand en de rotsen tellen ook mee.
    this.bouw.extraVast = () => [...this.tenten.lijst, ...this.proviand.vast];
    const rotsRondjesNu = () => this.rotsen.lijst.map((r) => ({ x: r.x, y: r.y, r: instellingen.steen.rotsStraal }));
    let rotsRondjes = rotsRondjesNu();
    this.bouw.extraRondjes = () => rotsRondjes;
    // Op de muur lopen (sinds 0.16.0). Eigen gebouwen bepalen de kant van een trap bij een open muur.
    this.muurloop = new Muurloop(this, this.bouw, () => [
      this.vuur,
      ...this.tenten.lijst,
      this.proviand.midden,
      // Losse fakkels tellen niet: die staan vaak buiten, als lokaas (sinds 0.19.0). Torens ook niet (sinds 0.29.0): een
      // muurtoren staat op de muur zelf, een uitkijktoren vaak buiten.
      // (Grachten en tunnels, sinds 0.50.0, ook niet: dat zijn lijnen in de grond. Vallen, sinds 0.53.0, ook niet: die
      // staan buiten, op de weg van de zombies.)
      ...this.bouw.lijst.filter((b) => b.soort !== 'muur' && b.soort !== 'fakkel' && b.soort !== 'muurtoren' && b.soort !== 'uitkijktoren' && b.soort !== 'gracht' && b.soort !== 'tunnel' && b.soort !== 'val'),
    ], DIEPTE.bouw);
    this.muurloop.held = this.held;
    // Het looprooster van mensen (sinds 0.26.4): ook gebouwen, het vuur en de rotsen, zodat overlevenden er echt omheen lopen.
    const vuurRondje = { x: this.vuur.x, y: this.vuur.y, r: instellingen.kampvuur.botsStraal };
    let loopRondjes = [vuurRondje, ...rotsRondjes];
    // (Sinds 0.53.0 ook de vallen: mensen lopen eromheen. Niet in de routekaart van zombies: die lopen erin.)
    const mensDelenLijst = [...delenLijst, this.bouw.vallenVast];
    this.muurloop.rooster.vast = { delen: () => mensDelenLijst, rondjes: () => loopRondjes, kenmerk: () => kenmerkVan(mensDelenLijst) };
    // Een rots is op (sinds 0.58.0): je kunt er lopen en bouwen, en de routes worden opnieuw uitgerekend.
    this.rotsen.veranderd = () => {
      rotsRondjes = rotsRondjesNu();
      loopRondjes = [vuurRondje, ...rotsRondjes];
      this.routesVeranderd();
      this.muurloop.vormVeranderd();
    };
    this.held.klim = this.muurloop;
    // Een brug af, kapot of weg (sinds 0.26.0): routes, binnenkant van een ommuring en het looprooster opnieuw.
    this.bouw.bruggenVeranderd = () => {
      this.routesVeranderd();
      this.muurloop.vormVeranderd();
    };
    // Een gracht, kanaal of tunnel erbij of weg (sinds 0.50.0): ook.
    this.bouw.graafVeranderd = () => {
      this.routesVeranderd();
      this.muurloop.vormVeranderd();
    };
    this.bouw.muurVorm = () => {
      this.muurloop.vormVeranderd();
      this.routesVeranderd();
    };
    this.bouw.muurStaat = (b, kapot) => {
      this.muurloop.stukStaat(b, kapot);
      this.routesVeranderd();
      if (kapot) this.overlevenden.stukKapot(b);
    };
    this.zombies.stukOnderHeld = () => this.muurloop.stukOnderHeld;
    this.kogels.muren = this.bouw;
    // Kogels gaan niet door tenten en gebouwen (sinds 0.23.0); wel door het kampvuur en fakkels.
    this.kogels.gebouwen = {
      gebouwTussen: (ax, ay, bx, by) =>
        lijnDoorDelen(this.tenten.lijst, ax, ay, bx, by) ||
        lijnDoorDelen(this.proviand.vast, ax, ay, bx, by) ||
        lijnDoorDelen(this.bouw.vast, ax, ay, bx, by),
      // (Sinds 0.24.1 niet meer de opslag: dat is een laag hekje, kogels gaan erover heen.)
    };
    // Herstellen (sinds 0.24.0): een klap op een bouwwerk wordt onthouden en is te zien (donkerder, scheuren).
    this.herstellen = new Herstellen(this, this.bouw, this.tenten, this.proviand);
    this.bouw.naSchade = (b) => this.herstellen.markeer(b);
    this.bouw.proviandAf = (x, y, hoek) => this.proviand.wordtHut(x, y, hoek);
    // (Sinds 0.54.0 ook niet als er een keuken getekend ligt: een kapotte keuken bouw je weer op als keuken.)
    this.bouw.magProviandhut = () => this.proviand.soort === 'kist' && !this.bouw.keukenGepland;
    // De keuken (sinds 0.44.0, deel E): de proviandhut uitgebouwd.
    this.bouw.keukenAf = (x, y, hoek) => this.proviand.wordtKeuken(x, y, hoek);
    this.bouw.magKeuken = () => this.proviand.soort === 'hut';
    // B6: een tent van lappen die af is, wordt een echte tent; een weggehaalde tent-tekening geeft de lappen terug.
    this.bouw.tentAf = (x, y, hoek) => this.slaapplekAf(x, y, hoek, false);
    // Een houten hut (sinds 0.33.0): nieuw, of een tent die een hut wordt (wie erin sliep, blijft erin slapen).
    this.bouw.hutAf = (x, y, hoek, overTent) => {
      const tent = overTent ? this.tenten.op(x, y) : null;
      if (tent && !tent.eigen) {
        this.tenten.wordHut(tent);
        this.herstellen.toon(tent);
      } else this.slaapplekAf(x, y, hoek, true);
    };
    // Sinds 0.54.0 (deel A): een gebouw kapotgeslagen, en de tekening van een kapotte tent weggehaald (dan is die tent echt
    // weg: wie erin sliep, zoekt een andere plek of vertrekt).
    this.bouw.gebouwKapot = (b) => this.gebouwKapot(b);
    this.bouw.tentTekeningWeg = (x, y) => {
      const t = this.tenten.kapotOp(x, y);
      if (!t) return;
      this.tenten.vergeet(t);
      const vertrokken = this.overlevenden.tentWeg(t);
      if (vertrokken > 0) this.events.emit(OVERLEVENDEN_WEG, vertrokken);
    };
    this.bouw.lappenTerug = (aantal) => this.geefLappenAanKamp(aantal, this.held);
    // Kogels uit een munitiekist die je weghaalt zonder wapenkamer (sinds 0.51.0): de held neemt ze mee.
    this.bouw.kogelsTerug = (aantal) => (this.held.kogelsMee += aantal);
    // De tenten zijn vast: de held en zombies lopen er omheen (sinds 0.11.0).
    this.held.tenten = this.tenten;
    this.zombies.tenten = this.tenten;
    // Sinds 0.53.0 (deel J): een zombie die in een val viel, telt mee (zonder lichaam: niets te looten).
    this.zombies.valDood = (z) => this.zombieInVal(z);
    this.zombies.valGewond = (z) => geluid.speel('geraakt', z);
    // Overlevenden (B7): onder de held, boven de zombies.
    this.overlevenden = new Overlevenden(this, this.tenten, this.proviand, DIEPTE.zombies + 1);
    this.overlevenden.bos = this.bos;
    // Samen de nacht door (B8): de muur op, schieten met kogels uit de gezamenlijke voorraad, en zombies vallen hen aan.
    const ov = this.overlevenden;
    ov.muurloop = this.muurloop;
    ov.muren = this.bouw;
    // De handelaar (sinds 0.48.0): zoals de overlevenden, onder de held en boven de zombies.
    this.handelaar = new Handelaar(this, this.vuur, this.tenten, DIEPTE.zombies + 1);
    this.handelaar.muurloop = this.muurloop;
    ov.vuur = this.vuur;
    ov.zoekZombie = (x, y, bereik, boven, keuze) => this.zombieInZicht(x, y, bereik, boven, keuze);
    // Bankjes rond het vuur (sinds 0.44.0, deel E): om 's avonds op te zitten. Niet op een gebouw, tent of muur.
    const r = instellingen.bankjes.vrij;
    const zitVrij = (x: number, y: number) => this.tenten.vrij({ x, y }, r) && !this.bouw.bezet(x, y, r) && !landschap.raaktHard(x, y, r);
    this.bankjes = new Bankjes(this, DIEPTE.stammen - 0.4, this.vuur, zitVrij);
    ov.banken = () => this.bankjes.lijst;
    ov.zitVrij = zitVrij;
    this.bankjes.werkBij(0);
    // Sinds 0.18.0 alleen uit de wapenkamer (nooit meer uit de voorraad van de held).
    // (Sinds 0.23.0 kunnen er meer wapenkamers zijn: ze halen het bij de dichtstbijzijnde met kogels.)
    ov.neemKogels = (aantal, bij) => this.bouw.neemUitWapenkamers('kogels', aantal, bij);
    ov.wapenkamer = (bij) => this.bouw.wapenkamerMet('kogels', bij) ?? this.bouw.wapenkamer;
    // Sinds 0.51.0 (extra deel C): munitiekisten. Bewakers halen 's nachts hun kogels bij de dichtstbijzijnde kist met
    // kogels; wat een bouwer nog voor een kist droeg, gaat bij een wissel terug naar de wapenkamer (of naar de held).
    ov.kistMetKogels = (bij) => this.bouw.kistMetKogels(bij);
    ov.neemUitKist = (kist, aantal) => this.bouw.neemUitKist(kist, aantal);
    ov.kistKogelsTerug = (aantal, bij) => {
      const over = aantal - this.bouw.legInWapenkamers('kogels', aantal, bij, undefined, true);
      if (over > 0) this.held.kogelsMee += over;
    };
    // (Eerst waar ze op een muur slaan; sinds 0.54.0 ook op een gebouw.)
    ov.zoekOnrust = (x, y, bereik) => this.zombies.dichtstbij(x, y, bereik, (z) => !!z.muur || z.slaatGebouw) ?? this.zombies.dichtstbij(x, y, bereik);
    ov.verschijnPlek = () => this.zombies.verschijnPlek();
    // Verkenners (sinds 0.35.0): hun uitgang aan hun kant, en een grote groep van hun kant is gemeld.
    ov.uitgang = (kant) => this.uitgangVan(kant);
    this.zombies.verkend = (kant) => ov.verkennerVan(kant) !== null;
    // De bazenronde (sinds 0.37.0): de baas verschijnt met een brul, het beeld schudt even, en de HUD meldt het.
    this.zombies.baasKomt = (z) => {
      geluid.speel('brul');
      const { schudSeconden, schudKracht } = instellingen.bazenronde;
      this.cameras.main.shake(schudSeconden * 1000, schudKracht);
      this.events.emit(BAAS_KOMT, z);
    };
    // De commandeur (sinds 0.36.0): wat er gespot is (gemeld, of in zicht van een bewaker), zijn specialiteit (vast toeval
    // per spel, nacht en naam: hetzelfde spel geeft hetzelfde), en een wapenkamer met kogels.
    ov.gespot = (ogen, uit) => telGespot(this.zombies.lijst, ogen, instellingen.commandeur.zicht, this.vuur, uit);
    ov.kiesSpecialiteit = (o) => kiesSpecialiteit(mengToeval(this.planZaad, this.nacht, naamGetal(o.naam)));
    ov.wapenkamerMetKogels = (bij) => this.bouw.wapenkamerMet('kogels', bij);
    ov.schiet = (o, z) => {
      const hoek = Math.atan2(z.y - o.y, z.x - o.x);
      const w = instellingen.overlevenden.wapen;
      // (Een bewaker met een commandeur met Training doet meer schade; sinds 0.36.0.)
      this.kogels.vuur(o.x + Math.cos(hoek) * 12, o.y + Math.sin(hoek) * 12, hoek, o.opMuur, w.schade * ov.schadeFactor(o), w.bereik * this.bouw.reikFactor(o.x, o.y, o.opMuur));
      geluid.speel('schot', o, instellingen.overlevenden.schotVolume);
    };
    // Het alarm zonder pistool (sinds 0.38.0): een klap met bijl of mes.
    ov.slaan = (o, z, schade, bijl) => {
      this.raakZombie(z, schade, Math.atan2(z.y - o.y, z.x - o.x));
      geluid.speel(bijl ? 'bijl' : 'mes', o, instellingen.overlevenden.schotVolume);
    };
    // Taken (sinds 0.21.0): dagwerk, gereedschap en wapens. Wie slaapt (in zijn tent), laten zombies met rust.
    const taken = new Taken({
      bos: this.bos,
      stammen: this.stammen,
      bouw: this.bouw,
      lichamen: this.lichamen,
      proviand: this.proviand,
      herstellen: this.herstellen,
      vuur: this.vuur,
      bessen: this.bessen,
      // Sinds 0.55.0: werkers kiezen alleen werk waar een weg naartoe is.
      kanKomen: (van, naar) => this.muurloop.rooster.kanKomen(van, naar),
      hak: (boom, van) => this.hak(boom, van),
      zwaai: (o) => this.overlevenden.zwaai(o),
      // Lappen (sinds 0.23.0): bouwers halen ze uit de opslag, looters brengen ze daarheen.
      lappen: () => this.bouw.lappenInOpslag,
      neemLappen: (aantal, bij, opslag) => this.bouw.neemLappenUitOpslag(aantal, bij, opslag),
      geefLappen: (aantal, bij) => this.geefLappenAanKamp(aantal, bij),
      geefMunten: (aantal) => (this.muntenTotaal += aantal),
      geefSchroot: (aantal) => (this.schroot += aantal),
      // Sinds 0.58.0 past er van elke soort maar zoveel in een opslag: looters laten de rest liggen.
      plekInOpslag: (soort) => this.plekInOpslagen(soort),
      nacht: () => this.nacht,
      // Sinds 0.41.0 (deel B): de voorraad voorwerpen (kist en wapenkamers); looters leggen hun vondsten erin.
      bakken: () => this.voorraadPlekken,
      bewaarVoorwerp: (v) => this.legInVoorraad(v),
      // Sinds 0.49.0 (deel I): de steenhouwer hakt steen uit de rotsen.
      rotsen: () => this.rotsen.lijst,
      hakRots: (rots, van) => this.hakRots(rots, van),
    });
    taken.mensen = () => ov.lijst;
    ov.taken = taken;
    // Wapens (sinds 0.41.0 uit de kist of een wapenkamer: het slechtste vuurwapen, met zijn kleur; terug ook met zijn kleur).
    const vuurwapens = ['pistool', 'sniper'] as const;
    ov.wapenVrij = () => this.voorraadPlekken.some((b) => tel(b.voorwerpen, vuurwapens) > 0);
    ov.neemWapen = (o) => {
      const v = neemSlechtste(this.voorraadPlekken, vuurwapens);
      if (!v) return false;
      if (o) o.wapen = v;
      return true;
    };
    ov.wapenTerug = (o) => {
      this.legInVoorraad(o.wapen ?? { naam: 'pistool', zeld: 'gewoon' });
      o.wapen = null;
    };
    ov.geefTerug = (v) => this.legInVoorraad(v);
    // Radio's voor wachters (sinds 0.31.0): uit de wapenkamer (sinds 0.41.0 ook de kist) waar hij staat, en terug als
    // hij geen wachter meer is.
    const metRadio = (bij?: { x: number; y: number }) => {
      let beste: VoorraadPlek | null = null;
      let afstand = Infinity;
      for (const b of this.voorraadPlekken) {
        if (tel(b.voorwerpen, ['radio']) <= 0) continue;
        const d = bij ? Math.hypot(bij.x - b.x, bij.y - b.y) : 0;
        if (d < afstand) {
          afstand = d;
          beste = b;
        }
      }
      return beste;
    };
    ov.wapenkamerMetRadio = (bij) => metRadio(bij);
    ov.neemRadio = (bij) => {
      const plek = metRadio(bij ?? undefined);
      if (!plek || (bij && Math.hypot(bij.x - plek.x, bij.y - plek.y) > instellingen.wachter.pakAfstand)) return false;
      return neemSlechtste([plek], ['radio']) !== null;
    };
    ov.radioTerug = () => this.legInVoorraad({ naam: 'radio', zeld: RADIO_ZELD });
    ov.torenDiepte = DIEPTE.bomen;
    // Een hakbijl die een houthakker niet meer nodig heeft: naar de voorraad (sinds 0.41.0 met zijn kleur).
    ov.bijlTerug = (o) => this.legInVoorraad({ naam: 'bijl', zeld: o.bijlZeld });
    this.bouw.gebouwWeg = (b) => {
      ov.gebouwWeg(b);
      // De laatste verzamelpost is weg (sinds 0.35.0): niemand is nog verkenner.
      if (b.soort === 'verzamelpost' && !this.bouw.lijst.some((x) => x !== b && x.soort === 'verzamelpost' && x.af)) ov.verkennersWeg();
      // (Sinds 0.47.0 blijft een commandeur ook zonder barak commandeur: hij is een persoon, geen taak in de barak.)
      // Bijlen en wapens die erin lagen, gaan naar een andere wapenkamer (als die er nog is). (De wapenkamer zelf is
      // dan al uit de lijst; past het nergens meer, dan toch in de eerste: niets verdwijnt.)
      if (this.bouw.wapenkamers.some((w) => w !== b) && b.soort === 'wapenkamer' && b.inhoud > 0) this.bouw.legInWapenkamers('kogels', b.inhoud, b, undefined, true);
      // Voorwerpen die erin lagen (een wapenkamer, de bijlen in een hut, de radio in de omroepmast) gaan naar de rest
      // van de voorraad (sinds 0.41.0; de kist is er altijd, dus er verdwijnt niets).
      for (const v of b.voorwerpen.splice(0)) this.legInVoorraad(v);
      // De omroepmast (sinds 0.32.0) en het radiostation (0.48.0): het schroot komt terug.
      if ((b.soort === 'omroepmast' || b.soort === 'radiostation') && b.schroot) this.schroot += b.schroot;
    };
    // De omroepmast betalen (sinds 0.32.0): eerst de radio die de held bij zich heeft, anders een uit een wapenkamer.
    // (Sinds 0.48.0 ook het radiostation, met zijn eigen schroot.)
    this.bouw.betaalMast = (nodig) => {
      if (this.schroot < nodig) return false;
      if (this.held.radiosMee > 0) this.held.radiosMee--;
      else if (!neemSlechtste(this.voorraadPlekken, ['radio'])) return false;
      this.schroot -= nodig;
      return true;
    };
    this.zombies.mensen = () => ov.wakker;
    this.zombies.raakMens = (wie, schade, van) => ov.raak(wie as Overlevende, schade, van);
    this.rekruteerBalk = uiterlijk.lootBalk(this);
    this.rekruteerBalk.beeld.setDepth(DIEPTE.lootBalk).setVisible(false);
    this.houtBalk = uiterlijk.lootBalk(this);
    this.houtBalk.beeld.setDepth(DIEPTE.lootBalk).setVisible(false);
    this.lootBalk = uiterlijk.lootBalk(this);
    this.lootBalk.beeld.setDepth(DIEPTE.lootBalk).setVisible(false);
    this.sfeer = uiterlijk.sfeer(this, DIEPTE.sfeer);

    const camera = this.cameras.main;
    camera.setBounds(0, 0, breedte, hoogte);
    opHeleBeeldpunten(camera);
    this.volgHeld();
    camera.centerOn(this.held.x, this.held.y);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    // Is er een opgeslagen spel, dan kiest de speler eerst op het startbord (HudScene); tot dan niets bewaren.
    this.wachtOpKeuze = heeftOpslag();
    this.magBewaren = !this.wachtOpKeuze;
    this.beginNacht(1, true);
    this.beginTutorial();
    // Bewaren als de app naar de achtergrond gaat of de pagina dicht gaat (sinds 0.25.0).
    const opDeAchtergrond = () => {
      if (document.visibilityState === 'hidden') this.bewaarNu();
    };
    const dicht = () => this.bewaarNu();
    document.addEventListener('visibilitychange', opDeAchtergrond);
    window.addEventListener('pagehide', dicht);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', opDeAchtergrond);
      window.removeEventListener('pagehide', dicht);
    });
    this.scene.launch('hud');
    // Alleen in testmodus: het spel bereikbaar maken voor testen in de browser (window.laatsteKamp).
    if (isTestmodus()) Object.assign(window, { laatsteKamp: this, laatsteKampGeluid: geluid, laatsteKampIcoon: (naam: IcoonNaam, px = 96) => icoonTextuur(this, naam, px) });
  }

  update(_tijd: number, delta: number): void {
    // Maximaal 1/20 seconde per beeld, zodat niets na een hapering ver springt.
    const echt = Math.min(delta, 50) / 1000;
    // Sinds 0.57.0 in korte stappen: met 2x snelheid en "Batterij sparen" (30 beelden) duurt één beeld 1/15 seconde in
    // het spel. In twee stappen speelt dat precies zo als bij 60 beelden.
    const { stapSeconden, maxStappen } = instellingen.zuinig;
    const stappen = Phaser.Math.Clamp(Math.ceil((echt * this.tijdSchaal) / stapSeconden - 0.01), 1, maxStappen);
    for (let i = 0; i < stappen; i++) this.speelStap((echt * this.tijdSchaal) / stappen, echt / stappen);

    this.stuurCamera(echt);
    this.bos.toon(this.cameras.main.worldView);
    this.landBeeld.werkBij(this.cameras.main.worldView, this.time.now);
    this.tekenSfeer();
    this.grond.werkBij(this.cameras.main);
  }

  /** Eén stap van het spel: `dt` seconden in het spel, `echt` seconden op de klok (dat scheelt bij 2x snelheid). */
  private speelStap(dt: number, echt: number): void {
    const wapen = this.held.wapen;
    const vuurwapen = this.held.vuurwapen;
    // Zijn draagruimte (sinds 0.42.0; sinds 0.58.0 zijn rug en zijn buit apart), allebei plus zijn rugtas.
    const tas = rugtasPlekken(this.held.uit.rugtas);
    this.held.plekken = this.ervaring.dragen + tas;
    this.held.buitPlekken = instellingen.draagruimte.held + tas;

    // De held richt op de dichtstbijzijnde zombie binnen bereik, en schiet of slaat als hij klaar is.
    // Tijdens het looten schiet en slaat hij niet (sinds 0.18.0); looten stopt alleen als hij wegloopt.
    // Ook niet als hij stilstaat en bouwt of herstelt (sinds 0.40.0); loopt hij weg, dan vecht hij weer.
    const { doel, nood } = this.held.levend && !this.over && !this.lootDoel && !this.repareert ? this.kiesDoel() : { doel: null, nood: null };
    // Staat hij stil bij een stam (dichterbij dan een boom)? Dan pakt hij die op in plaats van te hakken.
    this.teOppakken = this.stamOmOpTePakken();
    // Geen zombie om op te slaan? Dan hakt hij misschien een boom om (K7).
    const boom = doel ? null : this.kiesBoom();
    // Geen boom? Dan misschien een rots (steen, sinds 0.26.0).
    const rots = doel || boom ? null : this.kiesRots();
    const actie = this.held.update(dt, doel ?? boom ?? rots, nood, rots !== null);
    // (Met de zeldzaamheid van zijn wapen, sinds 0.30.0.)
    const slag = nood ? this.held.wapenMet(nood) : wapen;
    if (actie === 'schiet') {
      const loop = this.held.loopPunt();
      this.kogels.vuur(loop.x, loop.y, this.held.hoek, this.held.opMuur, vuurwapen.schade, vuurwapen.bereik * this.bouw.reikFactor(this.held.x, this.held.y, this.held.opMuur));
      geluid.speel('schot', this.held);
    } else if (actie === 'slag' && doel) {
      geluid.speel((nood ?? this.held.gekozen) === 'bijl' ? 'bijl' : 'mes', this.held);
      this.raakZombie(doel, slag.schade, this.held.hoek);
    } else if (actie === 'slag' && boom) {
      this.hak(boom);
    } else if (actie === 'slag' && rots) {
      this.hakRots(rots);
    }
    this.bos.update(dt);
    this.muurloop.werkBij();

    // Kogels die al vliegen, doen de schade van het wapen waarmee ze zijn afgevuurd (ook als de held intussen zijn mes
    // heeft, of als een overlevende schoot).
    this.kogels.update(dt, this.zombies.lijst, (zombie, hoek, schade) => this.raakZombie(zombie, schade, hoek));
    this.werkGeluidBij(dt);

    if (this.fase === 'nacht') this.munten.update(dt, this.held, this.muntGepakt);
    this.werkLootenBij(dt);
    // Het kampvuur herstellen (sinds 0.20.0). Gooit de held er een stam in, dan doet hij verder even niets met hout.
    if (!this.werkVuurBij(dt)) this.werkHoutBij(dt);
    this.werkEtenBij(dt);
    this.werkWapenkamerBij();
    this.werkOpslagBij(dt);
    this.werkUitkijkBij(dt);
    this.werkRekruterenBij(dt);
    this.werkOverlevendenBij(dt);
    this.werkTutorialBij(echt);
    // De poort gaat open voor de held en overlevenden die erdoor willen (sinds 0.26.4; zonder held als hij dood is).
    this.poortMensen[0] = this.held.levend ? this.heldLijst : GEEN_MENSEN;
    this.poortMensen[1] = this.overlevenden.lijst;
    this.bouw.werkPoortenBij(this.poortMensen, dt);
    this.held.buk(this.lootBukt || this.houtBukt);

    const levenVoor = this.held.leven;
    const uitkomst = this.zombies.update(dt, this.held, this.vuur, this.zombieSchade, this.cameras.main.worldView);
    if (this.held.leven < levenVoor) {
      // De held is geslagen: het scherm trilt heel licht (bij doodgaan iets harder).
      const { schermTrilSeconden, schermTrilSterkte } = instellingen.raakgevoel;
      const extra = uitkomst.heldDood ? 2 : 1;
      tril(this.cameras.main, schermTrilSeconden * extra, schermTrilSterkte * extra);
    }
    // Valt de held neer (sinds 0.42.0), dan laat hij vallen wat hij droeg; het ligt er als hij weer opstaat.
    if (uitkomst.heldDood && !this.over) this.laatVallen(true);

    if (uitkomst.vuurGedoofd && !this.over) {
      this.over = true;
      // Game over: het opgeslagen kamp is weg (sinds 0.25.0). "Opnieuw" begint een nieuw spel, dat weer bewaard wordt.
      wisOpslag();
      this.cameras.main.shake(350, 0.006);
      this.events.emit(GAME_OVER);
    }

    // De nacht eindigt als de tijd om is, ook als er nog zombies leven (die vluchten dan weg).
    if (this.fase === 'nacht' && !this.over) {
      this.nachtKlok += dt;
      // De verdediging meten (de nachtplanner, sinds 0.34.0): een paar keer per minuut, niet elk beeld.
      this.meetKlok -= dt;
      if (this.meetKlok <= 0) {
        this.meetKlok += instellingen.nachtplan.meetSeconden;
        this.verdedigingsMeter.meet(this.meetVerdediging());
      }
      if (this.nachtKlok >= nachtVan(this.nacht).duurSeconden) this.zonOp();
    }
    // Het bord "De zon komt op" blijft even staan; daarna wordt het vanzelf dag.
    if (this.fase === 'ochtend' && !this.over) {
      this.ochtendKlok += dt;
      if (this.ochtendKlok >= instellingen.dagNacht.ochtendSeconden) this.naarDag();
    }
    // Overdag loopt de dagklok; is de dag om, dan begint vanzelf de nacht.
    if (this.fase === 'dag' && !this.over) {
      this.dagKlok += dt;
      // Om 18:00 begint de avond (sinds 0.44.0, deel E).
      if (!this.avondBegonnen && isAvondTijd(this.dagKlok)) this.begintAvond();
      this.werkVerkennersBij(dt);
      if (this.dagKlok >= instellingen.dagNacht.dagSeconden) this.startNacht();
    }
  }

  /**
   * Waar richt de held op? Staat hij zelf onder de bomen, dan schiet hij gewoon op alles (in het bos en erbuiten).
   * Vanaf open terrein zijn zombies onder een boomkruin verstopt: daar richt hij niet vanzelf op.
   * Behalve als er een heel dichtbij staat (binnen het bereik van mes of bijl): dan pakt hij vanzelf zijn
   * slagwapen (`nood`), ook als hij zelf in het bos staat of het pistool vasthoudt.
   */
  private kiesDoel(): { doel: Zombie | null; nood: WapenNaam | null } {
    const { x, y } = this.held;
    // Vanaf een heuvel schiet hij verder (verborgen, sinds 0.26.0), en op een muurtoren ook (0.29.0). Het slagwapen
    // reikt niet verder.
    const bereik = this.held.wapen.soort === 'schiet' ? this.held.wapen.bereik * this.bouw.reikFactor(x, y, this.held.opMuur) : this.held.wapen.bereik;
    // Op de grond schiet of slaat hij niet over of door een muur; op de muur wel (sinds 0.16.0).
    // Sinds 0.23.0 ook niet door een tent of gebouw (daar blijft de kogel in steken). Nooit door een berg (0.26.0).
    const vrij =
      !this.held.opMuur && (this.bouw.erZijnMuren || this.erZijnGebouwen)
        ? (z: Zombie) => this.vrijeLijn(x, y, z.x, z.y)
        : (z: Zombie) => !landschap.bergTussen(x, y, z.x, z.y);
    if (this.bos.onderKruin(x, y)) return { doel: this.zombies.dichtstbij(x, y, bereik, vrij), nood: null };
    const slagwapen = this.held.slagwapen;
    const vlakbij = this.zombies.dichtstbij(x, y, this.held.wapenMet(slagwapen).bereik, vrij);
    if (vlakbij && this.bos.onderKruin(vlakbij.x, vlakbij.y)) {
      return { doel: vlakbij, nood: this.held.wapen.soort === 'slag' ? null : slagwapen };
    }
    return { doel: this.zombies.dichtstbij(x, y, bereik, (z) => !this.bos.onderKruin(z.x, z.y) && vrij(z)), nood: null };
  }

  /**
   * Hakken (K7): met de bijl in de hand, overdag, vlak bij een volgroeide boom. Niet als hij aan het looten is,
   * en niet als er een zombie dichtbij is (de zombie gaat voor). Geeft de boom, of null.
   */
  private kiesBoom(): Boom | null {
    const h = this.held;
    if (!this.magWerken || h.gekozen !== 'bijl' || this.lootDoel || this.oppak || this.teOppakken) return null;
    if (this.zombies.dichtstbij(h.x, h.y, instellingen.bos.zombieVoorrang)) return null;
    // (Een boom met een fakkel erin, sinds 0.51.0, niet.)
    return this.bos.boomBij(h.x, h.y, instellingen.bos.hakBereik, zonderFakkel);
  }

  /**
   * Steen hakken (K20): overdag, stil naast een rots. Sinds 0.58.0 met een houweel, wat hij ook in zijn hand heeft: heeft hij
   * er een, dan pakt hij het vanzelf. Zonder houweel zegt het spel af en toe dat hij er een nodig heeft.
   */
  private kiesRots(): Rots | null {
    const h = this.held;
    if (!this.magWerken || this.bouwt || this.lootDoel || this.oppak || this.teOppakken || besturing.x !== 0 || besturing.y !== 0) return null;
    const rots = this.rotsen.bij(h.x, h.y, instellingen.steen.rotsBereik);
    if (!rots || this.zombies.dichtstbij(h.x, h.y, instellingen.bos.zombieVoorrang)) return null;
    if (h.uit.houweel) return rots;
    const nu = this.time.now;
    if (nu - this.houweelHint > instellingen.steen.houweelHintSeconden * 1000) {
      this.houweelHint = nu;
      this.events.emit(HOUWEEL_NODIG, h.x, h.y);
    }
    return null;
  }

  /** Eén slag op een rots: steensplinters, en na een paar slagen valt er een blok steen naast. */
  private hakRots(rots: Rots, van: { x: number; y: number } = this.held): boolean {
    const hoek = Math.atan2(rots.y - van.y, rots.x - van.x);
    const { snippersBlijvenSeconden, snippersVervaagSeconden } = instellingen.raakgevoel;
    this.steensplinters.strooi(rots.x - Math.cos(hoek) * 18, rots.y - Math.sin(hoek) * 18, hoek + Math.PI, {
      aantal: 3,
      blijven: snippersBlijvenSeconden,
      vervagen: snippersVervaagSeconden,
    });
    geluid.speel('bijl', rots);
    if (!this.rotsen.hak(rots, this)) return false;
    geluid.speel('houtLeggen', rots);
    this.stammen.legSteen(rots.x - Math.cos(hoek) * 6, rots.y - Math.sin(hoek) * 6, 1);
    // (Alleen de held krijgt de eerste-keer-melding; sinds 0.49.0 hakt ook een steenhouwer.)
    if (van === this.held) this.eersteKeer('steen');
    return true;
  }

  /** Eén slag met de bijl op een boom: houtsnippers, de boom schudt, en na een paar slagen valt hij om (stammen erbij). */
  private hak(boom: Boom, van: { x: number; y: number } = this.held): void {
    const hoek = Math.atan2(boom.y - van.y, boom.x - van.x);
    const { snippersBlijvenSeconden, snippersVervaagSeconden } = instellingen.raakgevoel;
    this.houtsnippers.strooi(boom.x - Math.cos(hoek) * 6, boom.y - Math.sin(hoek) * 6, hoek + Math.PI, {
      aantal: 4,
      blijven: snippersBlijvenSeconden,
      vervagen: snippersVervaagSeconden,
    });
    geluid.speel('hakken', boom);
    if (!this.bos.hak(boom, hoek)) return;
    geluid.speel('boomValt', boom);
    const [minst, meest] = instellingen.bos.stammen;
    this.stammen.leg(boom.x, boom.y, hoek, Phaser.Math.Between(minst, meest));
  }

  // ---------------------------------------------------------------- kampvuur herstellen (0.20.0)

  /**
   * Overdag groeit het vuur vanzelf terug tot de helft. Loopt de held met hout bij het vuur en heeft het genoeg schade,
   * dan gooit hij er vanzelf een stam in (ook 's nachts, ook als hij doorloopt). Geeft true zolang hij dat doet.
   */
  private werkVuurBij(dt: number): boolean {
    const v = this.vuur;
    if (this.over) return false;
    if (this.fase === 'dag') v.herstelVanzelf(dt);
    const h = this.held;
    const { legBereik, houtHerstel } = instellingen.kampvuur;
    const dichtbij = Phaser.Math.Distance.Between(h.x, h.y, v.x, v.y) <= legBereik;
    if (!h.levend || this.bouwt || h.draagt <= 0 || !v.wilHout || !dichtbij) {
      this.vuurLegKlok = 0;
      return false;
    }
    this.stopOppakken();
    this.vuurLegKlok += dt;
    if (this.vuurLegKlok >= instellingen.bouwen.legSeconden) {
      this.vuurLegKlok = 0;
      h.draagt--;
      const voor = v.leven;
      v.voed(houtHerstel);
      this.tutTel.houtInVuur++;
      this.bouw.vlieg(h, v, () => geluid.speel('houtLeggen', v));
      this.verbruikt(v.x, v.y - 20, { stof: 'hout', aantal: 1, leven: Math.round(v.leven - voor) });
    }
    return true;
  }

  /** Zo lang staat de held al te herstellen zonder hout of steen (voor de rode "-0"). */
  private leegKlok = 0;
  /** Wanneer de held voor het laatst hoorde dat hij een hamer nodig heeft. */
  private hamerHint = -Infinity;

  /**
   * Herstellen door de held (sinds 0.43.0, deel D; zie 1b in werkHoutBij). Geeft true als hij aan het herstellen is
   * (dan doet hij verder niets met hout).
   */
  private werkHerstellenBij(dt: number, magLeggen: boolean, stil: boolean): boolean {
    const h = this.held;
    const hs = this.herstellen;
    const { legBereik, legSeconden } = instellingen.bouwen;
    if (!magLeggen || !hs.erIsSchade) {
      this.leegKlok = 0;
      return false;
    }
    const per = herstelPer(h.uit.hamer);
    if (per <= 0) {
      // Zonder hamer kan het niet: staat hij stil bij iets beschadigds, dan zegt het spel het af en toe (niet steeds).
      const nu = this.time.now;
      if (stil && nu - this.hamerHint > instellingen.herstel.hamerHintSeconden * 1000 && hs.bij(h, legBereik)) {
        this.hamerHint = nu;
        this.events.emit(HAMER_NODIG, h.x, h.y);
      }
      return false;
    }
    // Wat hij draagt: hout voor hout, steen voor steen.
    const metHout = h.draagt > 0 ? hs.bij(h, legBereik, 'hout', per) : null;
    const metSteen = !metHout && h.steen > 0 ? hs.bij(h, legBereik, 'steen', per) : null;
    const kapot = metHout ?? metSteen;
    if (kapot) {
      this.leegKlok = 0;
      this.repareert = stil;
      this.stopOppakken();
      if (this.leg(dt, legSeconden)) {
        if (metHout) h.draagt--;
        else h.steen--;
        hs.herstel(kapot, h, per);
      }
      return true;
    }
    // Uit de opslag (alleen als hij stilstaat).
    const doel = stil ? hs.bij(h, legBereik, undefined, per) : null;
    if (!doel) {
      this.leegKlok = 0;
      return false;
    }
    const stof = hs.stof(doel);
    this.repareert = true;
    this.stopOppakken();
    if (!this.bouw.heeftInOpslag(stof)) {
      this.leegKlok += dt;
      if (this.leegKlok >= instellingen.herstel.leegSeconden) {
        this.leegKlok = 0;
        const m = hs.midden(doel, h);
        this.verbruikt(m.x, m.y, { stof, aantal: 0 });
      }
      return true;
    }
    this.leegKlok = 0;
    if (this.leg(dt, legSeconden) && this.bouw.neemUitOpslag(stof, h)) hs.herstel(doel, h, per);
    return true;
  }

  /** Testmenu (sinds 0.43.0): de hamer van de held wisselen: geen, wit, groen, blauw, paars, oranje, en weer geen. */
  wisselHamer(): void {
    const nu = this.held.uit.hamer;
    const i = nu ? zeldzaamheden.indexOf(nu) : -1;
    this.held.uit.hamer = i + 1 < zeldzaamheden.length ? zeldzaamheden[i + 1] : null;
    this.hamerGehad = true;
    this.bewaarNu();
  }

  /** Testmenu (sinds 0.58.0): het houweel van de held wisselen, zoals de hamer. */
  wisselHouweel(): void {
    const nu = this.held.uit.houweel;
    const i = nu ? zeldzaamheden.indexOf(nu) : -1;
    this.held.uit.houweel = i + 1 < zeldzaamheden.length ? zeldzaamheden[i + 1] : null;
    this.houweelGehad = true;
    this.bewaarNu();
  }

  /** Testmenu (sinds 0.43.0): de held naar de dichtstbijzijnde bessenstruik (vol of leeg). */
  naarStruik(): void {
    let beste: Punt | null = null;
    let afstand = Infinity;
    for (const s of this.bessen.lijst) {
      const d = Math.hypot(s.x - this.held.x, s.y - this.held.y);
      if (d < afstand) {
        afstand = d;
        beste = s;
      }
    }
    if (!beste) return;
    const plek = landschap.dichtstbijVrij(beste.x + 30, beste.y) ?? { x: beste.x + 30, y: beste.y };
    this.held.x = plek.x;
    this.held.y = plek.y;
    this.cameras.main.centerOn(plek.x, plek.y);
  }

  /** Verbruik zichtbaar maken (sinds 0.43.0): "-1" met een icoontje, bij herstellen ook "+10" met een hartje. */
  verbruikt(x: number, y: number, v: Verbruik): void {
    this.events.emit(VERBRUIK, x, y, v);
  }

  // ---------------------------------------------------------------- hout (K8 en K10)

  /**
   * Hout dragen en neerleggen, overdag:
   * 1. Draagt de held hout en staat hij bij een bouwtekening die nog hout nodig heeft: hij legt het er vanzelf neer.
   * 2. Staat hij stil bij een stam en kan hij nog dragen, dan pakt hij die op (balkje), en meteen ook de stammen die er
   *    vlak bij liggen, zoveel als hij kan dragen (sinds 0.58.0). Is hij een boom aan het omhakken, dan hakt hij die
   *    eerst om; looten gaat ook voor.
   * (De opslag staat sinds 0.58.0 apart: zie werkOpslagBij.)
   */
  private werkHoutBij(dt: number): void {
    const h = this.held;
    this.repareert = false;
    if (!this.magBouwen || this.bouwt) {
      this.stopOppakken();
      this.legKlok = 0;
      return;
    }
    const { legBereik, legSeconden } = instellingen.bouwen;
    // Looten gaat voor (sinds 0.23.0): staat hij bij een lichaam dat hij doorzoekt, dan pakt hij geen hout op en legt
    // hij niets neer (anders gingen de twee balkjes door elkaar).
    if (this.lootDoel) {
      this.stopOppakken();
      this.legKlok = 0;
      return;
    }
    const stil = besturing.x === 0 && besturing.y === 0;
    // 's Nachts bouwt en herstelt hij alleen als hij stilstaat (sinds 0.40.0): dan valt hij niet aan, en loopt hij
    // weg, dan stopt het meteen. Overdag legt hij het neer als hij langsloopt (zoals eerst).
    const magLeggen = this.fase === 'dag' || stil;

    // 0. Lappen naar een tent-tekening (B6): de held legt ze er vanzelf bij, één voor één.
    const tent = magLeggen && h.lappen > 0 ? this.bouw.nodigBij(h, legBereik, 'lappen') : null;
    if (tent) {
      this.repareert = stil;
      this.stopOppakken();
      if (this.leg(dt, instellingen.lappen.legSeconden)) {
        h.gebruikLap();
        this.bouw.legLap(tent, h);
        this.eersteKeer('bouwen');
      }
      return;
    }

    // 0b. Steen naar een stenen muur (sinds 0.26.0), zoals hout.
    const steenPlan = magLeggen && h.steen > 0 ? this.bouw.nodigBij(h, legBereik, 'steen') : null;
    if (steenPlan) {
      this.repareert = stil;
      this.stopOppakken();
      if (this.leg(dt, legSeconden)) {
        h.steen--;
        this.bouw.legSteen(steenPlan, h);
        this.eersteKeer('bouwen');
      }
      return;
    }

    // 1. Naar een bouwtekening.
    const plan = magLeggen && h.draagt > 0 ? this.bouw.nodigBij(h, legBereik) : null;
    if (plan) {
      this.repareert = stil;
      this.stopOppakken();
      if (this.leg(dt, legSeconden)) {
        h.draagt--;
        this.bouw.legHout(plan, h);
        this.eersteKeer('bouwen');
      }
      return;
    }

    // 1b. Herstellen (stap K11, sinds 0.24.0; sinds 0.43.0 alleen met een hamer, deel D): staat hij tegen een
    // beschadigd bouwwerk, dan gaat er een stuk hout in (steen bij een stenen muur) en komt er zoveel leven bij als zijn
    // hamer geeft. Eerst wat hij draagt (overdag ook als hij doorloopt); draagt hij niets dat past en staat hij stil, dan
    // uit de opslag. Is daar niets, dan een rode "-0" en er herstelt niets. Sinds 0.40.0 ook 's nachts (stilstaand).
    if (this.werkHerstellenBij(dt, magLeggen, stil)) return;
    this.legKlok = 0;

    // 2. Een stam van de grond.
    const stam = this.teOppakken;
    if (!stam) {
      this.stopOppakken();
      return;
    }
    if (this.pakOp(dt, stam, stam.x, stam.y)) this.neemStammen(stam);
  }

  /**
   * Deze stam (of dit blok steen) oppakken, en meteen ook wat er van dezelfde soort vlak bij ligt, tot hij niet meer kan
   * dragen (sinds 0.58.0: van het begin af 2 tegelijk; eerst moest hij voor elke stam opnieuw wachten).
   */
  private neemStammen(eerste: Stam): void {
    const h = this.held;
    const steen = !!eerste.steen;
    const { samenBereik } = instellingen.dragen;
    for (let stam: Stam | null = eerste; stam && h.bezet < h.plekken; stam = this.stammen.dichtstbij(eerste.x, eerste.y, samenBereik, steen)) {
      this.bouw.vlieg(stam, h, () => {}, steen);
      this.stammen.pak(stam);
      if (steen) h.steen++;
      else h.draagt++;
    }
    this.eersteKeer('dragen');
  }

  // ---------------------------------------------------------------- de opslag (sinds 0.58.0)

  /** Zoveel heeft de held van deze soort bij zich. */
  heeftBij(soort: OpslagSoort): number {
    const h = this.held;
    return soort === 'hout' ? h.draagt * instellingen.dragen.houtPerStam : soort === 'steen' ? h.steen : soort === 'lappen' ? h.lappen : h.schroot;
  }

  /** Zoveel ligt er van deze soort in deze opslag (schroot hoort bij het hele kamp: zijn deel ervan). */
  inOpslag(b: Bouwwerk, soort: OpslagSoort): number {
    if (soort !== 'schroot') return inBak(b, soort);
    const opslagen = this.bouw.opslagen;
    return schrootIn(this.schrootInOpslag, Math.max(0, opslagen.indexOf(b)), opslagen.length);
  }

  /** Zoveel past er nog van deze soort in alle opslagen samen (voor looters). Zonder opslag: geen grens. */
  private plekInOpslagen(soort: 'lappen' | 'schroot'): number {
    const n = this.bouw.opslagen.length;
    if (n === 0) return Infinity;
    if (soort === 'schroot') return schrootPlek(this.schrootInOpslag, n);
    return Math.max(0, n * instellingen.opslag.max.lappen - this.bouw.lappenInOpslag);
  }

  /**
   * Loopt de held langs een opslag, dan gaat alles wat hij draagt er in één keer in: hout, steen, lappen en schroot, elk tot
   * zijn eigen maximum (de rest houdt hij). Dag en nacht, ook als hij doorloopt, zoals kogels bij de wapenkamer. Eruit
   * halen doet de speler zelf (een tik op de opslag, zie pakUitOpslag). Drie dingen houdt hij bij zich: wat een tekening
   * vlak bij hem nog nodig heeft, hout voor het vuur als hij daar staat, en wat hij er net zelf uit haalde.
   */
  private werkOpslagBij(dt: number): void {
    const h = this.held;
    if (this.over || !h.levend) return;
    if (!this.bouw.opslagBij(h, instellingen.wapenkamer.bereik * 1.5 + 20)) {
      this.volGemeld.clear();
      this.wegBijOpslag += dt;
      if (this.wegBijOpslag >= instellingen.opslag.houdSeconden) this.zelfGepakt.clear();
      return;
    }
    this.wegBijOpslag = 0;
    for (const soort of OPSLAG_SOORTEN) this.brengNaarOpslag(soort);
  }

  private brengNaarOpslag(soort: OpslagSoort): void {
    const h = this.held;
    const aantal = this.heeftBij(soort);
    if (aantal <= 0 || this.zelfGepakt.has(soort)) return;
    const { legBereik } = instellingen.bouwen;
    const bij = this.bouw.opslagBij(h, legBereik);
    if (!bij) return;
    if (soort !== 'schroot' && this.bouw.nodigBij(h, legBereik, soort)) return;
    if (soort === 'hout' && this.vuur.wilHout && Phaser.Math.Distance.Between(h.x, h.y, this.vuur.x, this.vuur.y) <= instellingen.kampvuur.legBereik) return;
    let erin = 0;
    let naar = bij;
    if (soort === 'schroot') {
      erin = Math.min(aantal, schrootPlek(this.schrootInOpslag, this.bouw.opslagen.length));
      this.schrootInOpslag += erin;
      h.schroot -= erin;
      if (erin > 0) geluid.speel('houtLeggen', bij);
    } else {
      naar = this.bouw.opslagMetPlek(h, soort, legBereik) ?? bij;
      erin = this.bouw.legSoort(naar, soort, aantal, h);
      if (soort === 'hout') h.draagt -= erin / instellingen.dragen.houtPerStam;
      else if (soort === 'steen') h.steen -= erin;
      else h.lappen -= erin;
    }
    if (erin > 0) {
      this.stopOppakken();
      this.verbruikt(naar.x, naar.y, { stof: soort, aantal: erin, erin: true });
    } else if (!this.volGemeld.has(soort)) {
      this.volGemeld.add(soort);
      this.events.emit(OPSLAG_VOL, soort, h.x, h.y);
    }
  }

  /** Zoveel van deze soort zou de held nu uit deze opslag kunnen pakken (0: er ligt niets, of zijn handen zijn vol). */
  kanPakken(b: Bouwwerk, soort: OpslagSoort): number {
    return this.held.kanErbij(soort === 'hout' ? 'stam' : soort, this.inOpslag(b, soort));
  }

  /**
   * De speler koos "Pak hout" (steen, lappen, schroot) op het bord van de opslag: zoveel als hij kan dragen. Alleen als de
   * held erbij staat. Geeft hoeveel hij pakte. Het gaat er pas weer in als hij even weg is geweest.
   */
  pakUitOpslag(b: Bouwwerk, soort: OpslagSoort): number {
    const h = this.held;
    if (this.over || b.soort !== 'opslag' || !b.af || !this.heldBijGebouw(b)) return 0;
    const n = this.kanPakken(b, soort);
    if (n <= 0) return 0;
    if (soort === 'schroot') {
      this.schrootInOpslag -= n;
      h.schroot += n;
      geluid.speel('houtLeggen', b);
    } else {
      const eruit = this.bouw.pakSoort(b, soort, n, h);
      if (soort === 'hout') h.draagt += eruit / instellingen.dragen.houtPerStam;
      else if (soort === 'steen') h.steen += eruit;
      else h.lappen += eruit;
    }
    this.zelfGepakt.add(soort);
    this.wegBijOpslag = 0;
    return n;
  }

  /**
   * Welke stam kan hij nu oppakken? Alleen als hij stilstaat, nog kan dragen en niet loot. Is hij een boom aan het
   * omhakken, dan hakt hij die eerst om. Staat er met de bijl in zijn hand een boom dichterbij dan de stam, dan hakt
   * hij (zo kun je eerst een paar bomen omhakken en daarna het hout oppakken).
   */
  private stamOmOpTePakken(): Stam | null {
    const h = this.held;
    if (!this.magBouwen || this.bouwt || besturing.x !== 0 || besturing.y !== 0) return null;
    if (h.bezet >= h.plekken || this.lootDoel) return null;
    // Net laten vallen: pas weer oppakken als hij even weg is geweest (sinds 0.40.0).
    if (this.netGevallen) {
      if ((h.x - this.netGevallen.x) ** 2 + (h.y - this.netGevallen.y) ** 2 < 60 * 60) return null;
      this.netGevallen = null;
    }
    const { hakBereik } = instellingen.bos;
    if (this.bos.halfGehakt(h.x, h.y, hakBereik + 4)) return null;
    const stam = this.stammen.dichtstbij(h.x, h.y, instellingen.dragen.oppakBereik);
    if (!stam) return null;
    if (h.gekozen === 'bijl') {
      const boom = this.bos.boomBij(h.x, h.y, hakBereik, zonderFakkel);
      if (boom && Math.hypot(boom.x - h.x, boom.y - h.y) < Math.hypot(stam.x - h.x, stam.y - h.y)) return null;
    }
    return stam;
  }

  /** De klok voor neerleggen: geeft true als er nu een stam neergelegd wordt. */
  private leg(dt: number, seconden: number): boolean {
    this.legKlok += dt;
    if (this.legKlok < seconden) return false;
    this.legKlok -= seconden;
    return true;
  }

  /** Het balkje voor oppakken (bij `doel`, op x, y) loopt vol. Geeft true als het nu vol is. */
  private pakOp(dt: number, doel: Stam | Bouwwerk, x: number, y: number): boolean {
    if (this.oppak?.doel !== doel) this.oppak = { doel, deel: 0 };
    this.oppak.deel += dt / instellingen.dragen.oppakSeconden;
    this.houtBukt = true;
    this.houtBalk.zet(this.oppak.deel);
    this.houtBalk.beeld.setPosition(x, y + 20).setVisible(true);
    if (this.oppak.deel < 1) return false;
    this.oppak.deel = 0;
    return true;
  }

  private stopOppakken(): void {
    this.oppak = null;
    this.houtBukt = false;
    this.houtBalk.beeld.setVisible(false);
  }

  /**
   * De bouwstand aan: de camera zoomt uit en kijkt naar het kamp, de bouwgrens is te zien.
   * Sinds 0.40.0 ook 's nachts. Geeft false als het niet kan. De klok loopt gewoon door.
   */
  startBouwen(metGrens = true): boolean {
    if (!this.magBouwen || this.bouwt) return false;
    this.bouwt = true;
    this.zoomVoorBouwen = this.zoom;
    this.zoom = this.bouwZoom();
    this.schik();
    const camera = this.cameras.main;
    camera.stopFollow();
    this.volgtHeld = false;
    // Muren: rond het vuur (de bouwgrens in beeld). Een gebouw of weghalen: waar de held is (sinds 0.11.0; vroeger
    // sprong het beeld altijd naar het vuur). Het beeld kun je daarna verschuiven (zie HudScene).
    if (metGrens) camera.centerOn(this.vuur.x, this.vuur.y);
    else camera.centerOn(this.held.x, this.held.y);
    this.bouw.toonGrens(metGrens);
    this.eersteKeer('bouwstand');
    return true;
  }

  /**
   * Zo ver uitgezoomd in de bouwstand: de hele bouwgrens in beeld (op de smalste kant van het scherm), maar niet verder
   * dan bouwen.kleinsteZoom (sinds 0.46.0: de bouwgrens is groter; past hij dan niet, dan schuif je het beeld).
   */
  private bouwZoom(): number {
    const { zoom, kleinsteZoom, zoomRand } = instellingen.bouwen;
    const smal = Math.min(scherm.breedte, scherm.hoogte);
    if (smal < 50) return zoom;
    return Phaser.Math.Clamp(smal / (this.kamp.bouwgrens * 2 + zoomRand), kleinsteZoom, zoom);
  }

  /** De bouwstand uit: weer je eigen zoom, en de camera volgt de held. */
  stopBouwen(): void {
    if (!this.bouwt) return;
    this.bouwt = false;
    this.zoom = this.zoomVoorBouwen;
    this.schik();
    this.bouw.toonGrens(false);
    this.bouw.verbergVoorbeeld();
    this.volgHeld();
  }

  /** Testmenu: hout erbij, in de opslag (als die af is) of anders in de handen van de held. */
  houtErbij(aantal: number): void {
    // Verdeeld over de opslagplaatsen die af zijn, tot ze vol zijn; is er geen, dan in de handen.
    let over = aantal;
    for (const opslag of this.bouw.opslagen) {
      const erin = Math.min(over, Math.max(0, instellingen.opslag.max.hout - opslag.inhoud));
      if (erin > 0) this.bouw.vulOpslag(opslag, erin);
      over -= erin;
    }
    if (this.bouw.opslagen.length === 0) this.held.draagt += Math.floor(over / instellingen.dragen.houtPerStam);
  }

  /** Testmenu (sinds 0.26.0): steen erbij, in de opslag (als die af is), anders in de handen van de held (wat hij kan dragen). */
  steenErbij(aantal: number): void {
    const over = this.bouw.vulSteen(aantal);
    if (over > 0 && this.bouw.opslagen.length === 0) this.held.steen += this.held.kanErbij('steen', over);
  }

  /** Hoeveel kogels zitten er in het lichaam van deze zombie? Gemiddeld zoveel als je nodig had om hem neer te schieten. */
  private kogelsInLichaam(volLeven: number): number {
    const { kogelsPerSchot, kogelSpreiding } = instellingen.looten;
    const nodig = Math.ceil(volLeven / wapens.pistool.schade);
    const gemiddeld = nodig * kogelsPerSchot;
    return Math.max(0, Math.round(gemiddeld * (1 - kogelSpreiding + Math.random() * 2 * kogelSpreiding)));
  }

  /** Een zombie raken (kogel of slag): geraakt of dood, met het geluid erbij. */
  private raakZombie(zombie: Zombie, schade: number, hoek: number): void {
    if (zombie.raak(schade, hoek)) {
      // Een natte klap (zoals bij raken) en de doodskreet (opname).
      geluid.speel('geraakt', zombie);
      geluid.speel('dood', zombie);
      this.zombieDood(zombie, hoek);
    } else {
      geluid.speel('geraakt', zombie);
    }
  }

  /**
   * Geluid dat steeds doorloopt (sinds 0.13.0): de held is het oor, het vuur knispert (harder dichtbij), en 's nachts
   * kreunt af en toe een zombie in de buurt (niet constant).
   */
  private werkGeluidBij(dt: number): void {
    geluid.zetOor(this.held);
    geluid.zetVuur(this.vuur.brandt && !this.over ? this.vuur : null);
    // Muziek (sinds 0.13.1): alleen overdag (en niet na game over).
    geluid.zetDag(this.fase === 'dag' && !this.over);
    if (this.fase !== 'nacht') return;
    this.kreunKlok -= dt;
    if (this.kreunKlok > 0) return;
    const [minst, meest] = instellingen.geluid.kreunElke;
    this.kreunKlok = minst + Math.random() * (meest - minst);
    const z = this.zombies.dichtstbij(this.held.x, this.held.y, instellingen.geluid.hoorBereik);
    if (!z) return;
    geluid.speel('kreun', z);
  }

  /** Een zombie is dood: uiteenvallen in snippers, en zijn lichaam blijft liggen tot de dag. Geen munten meer. */
  private zombieDood(zombie: Zombie, hoek: number): void {
    const { snippersPerZombie, snippersBlijvenSeconden, snippersVervaagSeconden } = instellingen.raakgevoel;
    this.snippers.strooi(zombie.x, zombie.y, hoek, {
      aantal: snippersPerZombie,
      blijven: snippersBlijvenSeconden,
      vervagen: snippersVervaagSeconden,
    });
    const lichaam = this.lichamen.leg(zombie.x, zombie.y, hoek, zombie.soort, this.kogelsInLichaam(zombie.volLeven), this.etenVanNacht(), this.lappenInLichaam());
    // Voorwerpen (sinds 0.41.0, deel B): één tabel met kansen per voorwerp en een kleur per vondst
    // (instellingen.vondsten). Een kolos heeft meer kans, een baas heeft altijd iets (minstens blauw).
    for (const v of rolVondsten(this.nacht, zombie.soort, Math.random)) stopInLichaam(lichaam, v);
    this.verslagen++;
    this.geefXp(instellingen.ervaring.perZombie, zombie.x, zombie.y);
    // De eerste keer dat deze soort verslagen is (sinds 0.37.0): zijn kaart in de verzameling.
    if (verzameling.voegZombieToe(zombie.soort)) this.events.emit(NIEUWE_ZOMBIEKAART, zombie.soort);
    zombie.slaap();
  }

  /**
   * Een zombie viel in een val en is dood (sinds 0.53.0, deel J): hij telt mee (verslagen, ervaring, de verzameling), maar
   * er blijft geen lichaam liggen: zombies in een val kun je niet looten.
   */
  private zombieInVal(zombie: Zombie): void {
    geluid.speel('geraakt', zombie);
    geluid.speel('dood', zombie);
    this.verslagen++;
    this.geefXp(instellingen.ervaring.perZombie, zombie.x, zombie.y);
    if (verzameling.voegZombieToe(zombie.soort)) this.events.emit(NIEUWE_ZOMBIEKAART, zombie.soort);
  }

  /**
   * Looten: staat de held overdag bij een lichaam, dan bukt hij en loopt het balkje vol.
   * Loopt hij weg, dan stopt het (en begint het bij terugkomen opnieuw). Vol = buit, en het lichaam verdwijnt.
   */
  private werkLootenBij(dt: number): void {
    const { bereik, seconden } = instellingen.looten;
    // Een al doorzocht lichaam (met alleen nog kogels) doet pas weer mee als de held kogels kwijt is.
    // Net zo met eten: een lichaam met alleen nog eten doet weer mee als de held eten kwijt is.
    const kanKogels = !this.held.kogelsVol || (!!this.bouw.wapenkamer && this.held.kogelsMee < this.meeVoorWapenkamer);
    // (Voorwerpen neemt hij sinds 0.41.0 altijd mee: alles wat je vindt, bewaar je.)
    // (Sinds 0.42.0 ook lappen en schroot die nog in een lichaam liggen, als ze in zijn draagruimte passen. Een
    // bundeltje dat hij net liet vallen, pakt hij pas weer op als hij even weg is geweest.)
    const h = this.held;
    const ng = this.netGevallen;
    if (ng && (h.x - ng.x) ** 2 + (h.y - ng.y) ** 2 >= 60 * 60) this.netGevallen = null;
    const nogIets = (l: Lichaam) =>
      !(l.bundel && this.netGevallen) &&
      (!l.doorzocht || (l.kogels > 0 && kanKogels) || (l.eten > 0 && !h.etenVol) || heeftVoorwerp(l) || (l.lappen > 0 && h.kanErbij('lappen', 1) > 0) || (l.schroot > 0 && h.kanErbij('schroot', 1) > 0));
    const lichaam = this.magLooten ? this.lichamen.dichtstbij(this.held.x, this.held.y, bereik, nogIets) : null;
    if (lichaam !== this.lootDoel) {
      this.lootDoel = lichaam;
      this.lootDeel = 0;
    }
    if (!lichaam) {
      this.lootBalk.beeld.setVisible(false);
      this.lootBukt = false;
      return;
    }
    // (Een bundeltje oppakken gaat sneller, sinds 0.42.0.)
    this.lootDeel += dt / (lichaam.bundel ? instellingen.draagruimte.bundelOppakSeconden : seconden);
    this.lootBukt = true;
    this.lootBalk.zet(this.lootDeel);
    this.lootBalk.beeld.setPosition(lichaam.x, lichaam.y + 24).setVisible(true);
    if (this.lootDeel < 1) return;
    this.gelootDoor(lichaam);
  }

  /**
   * Het lichaam is doorzocht: kogels en munten erbij, en het lichaam verdwijnt.
   * Kan de held niet alle kogels dragen (instellingen.held.maxKogels), dan blijft de rest in het lichaam zitten
   * en blijft het liggen; hij kan ze later nog ophalen.
   */
  private gelootDoor(lichaam: Lichaam): void {
    const l = instellingen.looten;
    const eersteKeer = !lichaam.doorzocht;
    const munten = eersteKeer && Math.random() < l.muntKans ? Phaser.Math.Between(l.munten[0], l.munten[1]) : 0;
    // Schroot (sinds 0.32.0): zoals munten, de eerste keer, vanaf schroot.vanafNacht. Sinds 0.42.0 komt het in het
    // lichaam en neemt hij mee wat in zijn draagruimte past (de rest blijft liggen).
    // (Eerst eten en lappen, dan schroot: zie hieronder.)
    if (eersteKeer) lichaam.schroot += schrootBuit(this.nacht);
    const { x, y } = lichaam;
    let kogels = this.held.pakKogels(lichaam.kogels);
    lichaam.kogels -= kogels;
    // Is er een wapenkamer (sinds 0.18.0), dan neemt hij de rest mee voor de wapenkamer (hooguit wapenkamer.meeDragen,
    // en sinds 0.23.0 niet meer dan er nog in de wapenkamers past). Zonder wapenkamer blijft de rest in het lichaam.
    if (this.bouw.wapenkamer) {
      const mee = Math.max(0, Math.min(lichaam.kogels, this.meeVoorWapenkamer - this.held.kogelsMee));
      this.held.kogelsMee += mee;
      lichaam.kogels -= mee;
      kogels += mee;
    }
    // Eten (sinds 0.15.1): eerst zijn eigen voorraad aanvullen (hooguit eten.dragen, zijn noodvoorraad op zak), daarna
    // mee voor de proviand, zoveel als in zijn draagruimte past (sinds 0.42.0). De rest blijft in het lichaam.
    const eigen = Math.max(0, Math.min(lichaam.eten, instellingen.eten.dragen - this.held.eten));
    this.held.eten += eigen;
    const mee = this.held.kanErbij('eten', lichaam.eten - eigen);
    this.held.etenMee += mee;
    const eten = eigen + mee;
    lichaam.eten -= eten;
    // Lappen (B5): sinds 0.42.0 zoveel als in zijn draagruimte past (5 op een plek).
    const lappen = this.held.kanErbij('lappen', lichaam.lappen);
    this.held.lappen += lappen;
    lichaam.lappen -= lappen;
    const schroot = this.held.kanErbij('schroot', lichaam.schroot);
    this.held.schroot += schroot;
    lichaam.schroot -= schroot;
    const eersteDoorzoeking = !lichaam.doorzocht;
    lichaam.doorzocht = true;
    for (let i = 0; i < munten; i++) this.muntGepakt(x, y);
    // De gegarandeerde tweede hakbijl (sinds 0.21.0): in het eerste lichaam dat hij loot op de dag na de eerste bijl.
    if (eersteDoorzoeking && this.fase !== 'nacht' && this.bijlGehad && !this.tweedeBijl && this.nacht >= this.eersteBijlNacht + instellingen.held.tweedeBijlNaDagen) {
      lichaam.bijl = true;
      lichaam.bijlZeld = 'gewoon';
    }
    // De zekere eerste lantaarn (sinds 0.30.0, K16): wit, in het eerste lichaam dat hij op dag lantaarn.zekerOpDag loot
    // (zat er al een lantaarn in, dan is dat zijn eerste).
    const zekereLantaarn = eersteDoorzoeking && this.fase !== 'nacht' && !this.lantaarnGehad && this.nacht >= instellingen.lantaarn.zekerOpDag;
    if (zekereLantaarn && !lichaam.lantaarn) lichaam.lantaarn = 'gewoon';
    // De zekere eerste hamer (sinds 0.41.0): wit, in het eerste lichaam dat hij op dag vondsten.hamerOpDag loot.
    if (eersteDoorzoeking && this.fase !== 'nacht' && !this.hamerGehad && this.nacht >= instellingen.vondsten.hamerOpDag) lichaam.extra.push({ naam: 'hamer', zeld: 'gewoon' });
    // Het zekere eerste houweel (sinds 0.58.0): wit, op dag vondsten.houweelOpDag. Niet in hetzelfde lichaam als de zekere
    // lantaarn (twee kaarten na elkaar), en niet als er al een houweel in zit.
    if (eersteDoorzoeking && !zekereLantaarn && this.fase !== 'nacht' && !this.houweelGehad && this.nacht >= instellingen.vondsten.houweelOpDag && !lichaam.extra.some((v) => v.naam === 'houweel')) {
      lichaam.extra.push({ naam: 'houweel', zeld: 'gewoon' });
    }
    // Alles wat erin zit, bewaart hij (sinds 0.41.0): aan, of naar de opslag (zie vondVoorwerp).
    for (const v of haalVoorwerpen(lichaam)) this.vondVoorwerp(v);
    if (Lichamen.leeg(lichaam)) this.lichamen.weg(lichaam);
    this.lootDoel = null;
    this.lootDeel = 0;
    this.lootBalk.beeld.setVisible(false);
    this.lootBukt = false;
    // (Bleef er eten, lappen of schroot liggen omdat zijn draagruimte vol is, dan zegt het tekstje "Handen vol".)
    this.events.emit(BUIT, x, y, kogels, munten, lichaam.kogels > 0, eten, lichaam.eten > 0 || lichaam.lappen > 0 || lichaam.schroot > 0, lappen, schroot);
    geluid.speel('looten', this.held);
    // Het eerste lichaam dat je op dag 5 (of later) loot, heeft gegarandeerd een hakbijl (besluit 15).
    // (Sinds 0.21.0 maar één keer: geeft hij hem af aan een houthakkershut, dan vindt hij hem niet opnieuw.)
    if (this.fase !== 'nacht' && this.nacht >= instellingen.held.bijlOpDag && !this.bijlGehad) this.geefBijl();
    this.eersteKeer('looten');
    this.tutTel.gelooted++;
  }

  /** Zitten er lappen in het lichaam van een zombie die nu doodgaat (B5)? Sinds 0.20.0 altijd 1, vanaf nacht 1. */
  private lappenInLichaam(): number {
    const { vanafNacht, kans } = instellingen.lappen;
    return this.nacht >= vanafNacht && Math.random() < kans ? 1 : 0;
  }

  /**
   * Zit er eten in het lichaam van een zombie die nu doodgaat? Het eten van de nacht (etenOver) wordt eerlijk over
   * de zombies verdeeld die nog komen: wie ze allemaal verslaat, vindt alles.
   */
  private etenVanNacht(): number {
    const kans = this.etenOver / Math.max(1, this.zombiesOver);
    this.zombiesOver = Math.max(0, this.zombiesOver - 1);
    if (this.etenOver <= 0 || Math.random() >= kans) return 0;
    this.etenOver--;
    return 1;
  }

  /** Zoveel mensen zijn er in het kamp (eten per nacht groeit mee): de held en de overlevenden die zich aansloten (B7). */
  get mensen(): number {
    return 1 + this.overlevenden.inKamp;
  }

  /**
   * Overlevenden (B7): vanaf de ochtend van dag 4 verschijnen ze kort na het begin van de dag (per vrije slaapplek één).
   * Ze eten, hebben honger, en wie te lang honger heeft, sterft.
   */
  /** Iets dat verandert als er een gebouw, tent of muur bij komt, weggaat of verschuift (voor de bankjes). */
  private bankKenmerk(): number {
    let k = this.tenten.lijst.length * 7919 + this.proviand.draai.cx * 3 + this.proviand.draai.cy * 5;
    for (const t of this.tenten.lijst) k += t.x * 11 + t.y * 13;
    for (const b of this.bouw.lijst) k += b.x * 3 + b.y * 7 + 1;
    return k;
  }

  /** De bankjes (sinds 0.44.0): af en toe kijken of er iets veranderd is (mensen erbij, een gebouw op een bankje). */
  private werkBankjesBij(dt: number, meteen = false): void {
    this.bankKlok -= dt;
    if (this.bankKlok > 0 && !meteen) return;
    this.bankKlok = 1.5;
    const k = this.bankKenmerk();
    this.bankjes.werkBij(this.overlevenden.inKamp, k !== this.bankVorig);
    this.bankVorig = k;
  }

  private werkOverlevendenBij(dt: number): void {
    this.werkBankjesBij(dt);
    const o = instellingen.overlevenden;
    if (this.fase === 'dag' && !this.over && !this.verschenenVandaag && this.dagKlok >= o.verschijnSeconden) {
      this.verschenenVandaag = true;
      // Sinds 0.48.0 (deel H): met een radiostation dat af is, komen ze vaker (elke nacht in plaats van om de nacht).
      const station = this.bouw.radiostationAf;
      if (groepVandaag(this.nacht, o.vanafDag, overlevendenRitme(station))) {
        // Sinds 0.47.0 (deel G): af en toe zit er een commandeur bij (vast toeval per spel en nacht); met een radiostation
        // is die kans groter (0.48.0).
        const c = instellingen.commandeur;
        const metCommandeur = commandeurBijGroep(this.planZaad, this.nacht, commandeurKans(station), c.vanafNacht);
        const n = this.overlevenden.laatVerschijnen(this.vuur, metCommandeur);
        this.overlevenden.zetBeelden();
        if (n > 0) this.events.emit(OVERLEVENDEN_VERSCHENEN, n, metCommandeur);
      }
    }
    // De handelaar (sinds 0.48.0): komt, staat bij het vuur en vertrekt weer (alleen overdag).
    if (this.handelaar.update(dt, this.fase === 'dag' && !this.over, this.nacht, this.dagKlok)) this.events.emit(HANDELAAR_KOMT);
    if (this.over) return;
    const uit = this.overlevenden.update(dt, this.fase, this.cameras.main.worldView);
    for (const x of uit.gegeten) {
      this.events.emit(GEGETEN, x.x, x.y);
      this.verbruikt(x.x, x.y + 8, { stof: 'eten', aantal: 1 });
      geluid.speel('eten', x);
    }
    for (const x of uit.dood) this.events.emit(OVERLEVENDE_DOOD, x.x, x.y, false);
    for (const x of uit.gedood) this.events.emit(OVERLEVENDE_DOOD, x.x, x.y, true);
    if (uit.vertrokken.length > 0) this.events.emit(OVERLEVENDEN_WEG, uit.vertrokken.length);
    for (const x of uit.gevlucht) this.events.emit(OVERLEVENDE_GEVLUCHT, x.x, x.y);
  }

  /** Rekruteren (B7): staat de held overdag bij een wachtende overlevende, dan loopt het balkje vol. */
  private werkRekruterenBij(dt: number): void {
    const { rekruteerBereik, rekruteerSeconden } = instellingen.overlevenden;
    // Alleen als er een vrije slaapplek is (sinds 0.18.0 wachten ze ook zonder plek bij het vuur).
    const ov = this.overlevenden;
    const wie = this.magWerken && !this.lootDoel && ov.vrijePlek ? ov.wachtendBij(this.held, rekruteerBereik) : null;
    if (wie !== this.rekruteerDoel) {
      this.rekruteerDoel = wie;
      this.rekruteerDeel = 0;
    }
    if (!wie) {
      this.rekruteerBalk.beeld.setVisible(false);
      return;
    }
    this.rekruteerDeel += dt / rekruteerSeconden;
    this.rekruteerBalk.zet(this.rekruteerDeel);
    this.rekruteerBalk.beeld.setPosition(wie.x, wie.y + 26).setVisible(true);
    if (this.rekruteerDeel < 1) return;
    if (!this.overlevenden.rekruteer(wie)) return;
    this.rekruteerDoel = null;
    this.rekruteerDeel = 0;
    this.rekruteerBalk.beeld.setVisible(false);
    this.events.emit(AANGESLOTEN, wie.x, wie.y);
    geluid.speel('aansluiten', wie);
    this.eersteKeer('rekruteren');
  }

  /**
   * Eten (sinds 0.15.0 met de proviand en de hongerbalk; de eigen voorraad sinds 0.15.1):
   * - De hongerbalk van de held zakt. Is hij leeg en heeft de held eigen blikjes, dan eet hij er meteen een op.
   *   Heeft hij niets, dan heeft hij honger (zwak, steeds iets zwakker, tot hij eet).
   * - Bij de proviand legt hij het buit-eten dat hij meeneemt (etenMee) erin.
   * - Heeft hij niets bij zich, honger, en staat hij bij de proviand, dan eet hij daaruit.
   * - Heeft hij bij de proviand minder dan eten.dragen eigen blikjes, dan pakt hij er vanzelf bij (als er genoeg ligt).
   * - Krijgt hij eten terwijl hij honger heeft (buit), dan eet hij meteen.
   */
  /** Zoveel kogels kan de held in totaal meenemen voor de wapenkamers (sinds 0.23.0: niet meer dan erin past). */
  private get meeVoorWapenkamer(): number {
    return Math.min(instellingen.wapenkamer.meeDragen, this.bouw.plekInWapenkamers('kogels'));
  }

  /** De wapenkamer waar de held nu bij staat (binnen wapenkamer.bereik), of null. */
  wapenkamerBijHeld(): Bouwwerk | null {
    const h = this.held;
    let beste: Bouwwerk | null = null;
    let afstand: number = instellingen.wapenkamer.bereik;
    for (const wk of this.bouw.wapenkamers) {
      // In de buurt is genoeg (sinds 0.26.4, eerst alleen aan de voorkant).
      const d = this.bouw.afstandTot(wk, h);
      if (d <= afstand) {
        afstand = d;
        beste = wk;
      }
    }
    return beste;
  }

  /**
   * De wapenkamer (sinds 0.18.0): loopt de held erlangs, dan legt hij de kogels, wapens en het gereedschap die hij
   * meeneemt erin (is die vol, dan gaat de rest naar de volgende wapenkamer; wat nergens past, houdt hij). Sinds 0.23.0
   * vult hij zijn eigen kogels niet meer vanzelf aan: tik op de wapenkamer en kies zelf hoeveel (zie verschuifKogels).
   */
  private werkWapenkamerBij(): void {
    const h = this.held;
    if (this.over || !h.levend) return;
    if (h.kogelsMee <= 0 && h.bijlenMee <= 0 && h.pistolenMee <= 0 && h.radiosMee <= 0) return;
    const wk = this.wapenkamerBijHeld();
    if (!wk) return;
    h.kogelsMee -= this.bouw.legInWapenkamers('kogels', h.kogelsMee, undefined, wk);
    h.bijlenMee -= this.bouw.legInWapenkamers('bijlen', h.bijlenMee, undefined, wk);
    h.pistolenMee -= this.bouw.legInWapenkamers('pistolen', h.pistolenMee, undefined, wk);
    h.radiosMee -= this.bouw.legInWapenkamers('radios', h.radiosMee, undefined, wk);
  }

  /**
   * Kogels tussen de held en de wapenkamers schuiven (sinds 0.23.0, met de schuifbalk op het wapenkamerbord).
   * `bijJe`: zoveel kogels wil hij zelf dragen (hooguit held.maxKogels). Geeft hoeveel hij er nu draagt.
   */
  verschuifKogels(wk: Bouwwerk, bijJe: number): number {
    const h = this.held;
    const doel = Math.max(0, Math.min(instellingen.held.maxKogels, Math.round(bijJe)));
    if (doel > h.kogels) h.kogels += this.bouw.neemUitWapenkamers('kogels', doel - h.kogels, undefined, wk);
    else if (doel < h.kogels) h.kogels -= this.bouw.legInWapenkamers('kogels', h.kogels - doel, undefined, wk);
    return h.kogels;
  }

  private werkEtenBij(dt: number): void {
    const h = this.held;
    if (this.over) return;
    const hb = this.heldHonger;
    // (Een zuinige commandeur laat de balk langzamer zakken; sinds 0.36.0.)
    const netLeeg = zakHonger(hb, dt, this.overlevenden.hongerTempo);
    // Nog geen honger gehad maar de balk is net leeg en hij heeft eigen blikjes: dan eet hij er stil een op (hieronder).
    if (netLeeg && !(h.levend && h.eten > 0)) {
      h.zetHonger(true);
      this.events.emit(NIET_GEGETEN);
    }
    if (heeftHonger(hb) && !netLeeg) h.zetHongerDeel(hb.leeg / instellingen.honger.heldZwakSeconden);
    h.zetHongerBalk(hb.balk);
    if (!h.levend) return;
    // In de buurt van de proviand is genoeg (sinds 0.26.4, eerst alleen aan de voorkant).
    const bijProviand = this.proviand.bij(h);
    let plek: { x: number; y: number } | null = null;
    if (bijProviand) {
      const m = this.proviand.midden;
      if (h.etenMee > 0) {
        const erin = this.proviand.leg(h.etenMee);
        if (erin > 0) {
          h.etenMee -= erin;
          this.tutTel.etenGelegd++;
          this.events.emit(ETEN_GELEGD, m.x, m.y, erin);
        }
      }
      if (heeftHonger(hb) && h.eten === 0 && this.proviand.pak()) plek = m;
      while (h.eten < instellingen.eten.dragen && this.proviand.pak()) h.eten++;
    }
    if (!plek && heeftHonger(hb) && h.eten > 0) {
      h.eten--;
      plek = h;
    }
    if (!plek) return;
    const hadHonger = h.honger;
    eet(hb);
    h.zetHongerBalk(1);
    this.events.emit(GEGETEN, plek.x, plek.y);
    this.verbruikt(plek.x, plek.y + 8, { stof: 'eten', aantal: 1 });
    geluid.speel('eten');
    if (hadHonger) {
      h.zetHonger(false);
      this.events.emit(HONGER_OVER);
    }
  }

  /** Testmenu: eten erbij, eerst in de eigen voorraad van de held, wat daar niet past in de proviand. */
  etenErbij(aantal: number): void {
    const inHanden = Math.min(aantal, instellingen.eten.dragen - this.held.eten);
    this.held.eten += inHanden;
    this.proviand.leg(aantal - inHanden);
  }

  // ---------------------------------------------------------------- gebouwen kapotslaan (sinds 0.54.0, deel A)

  /** Een tent of hut is af: een nieuwe, of een kapotte die weer opgebouwd is (wie erin sliep, slaapt er weer). */
  private slaapplekAf(x: number, y: number, hoek: number, hut: boolean): void {
    const kapot = this.tenten.kapotOp(x, y);
    if (kapot) this.tenten.maakHeel(kapot, hut);
    else this.tenten.nieuw(x, y, hoek, hut);
    this.overlevenden.nieuwePlek();
  }

  /** Een zombie slaat op een gebouw dat op zijn weg staat. Geeft true als het kapot is. */
  private raakGebouw(doel: Bouwwerk | Tent | Proviand, schade: number): boolean {
    if (doel instanceof Proviand) {
      if (doel.soort === 'kist') return true;
      doel.heel.leven -= schade;
      if (doel.heel.leven > 0) {
        this.herstellen.klap(doel);
        return false;
      }
      this.proviandKapot();
      return true;
    }
    if ('slaapplekken' in doel) {
      if (doel.eigen || !this.tenten.lijst.includes(doel)) return true;
      doel.leven -= schade;
      if (doel.leven > 0) {
        this.herstellen.klap(doel);
        return false;
      }
      this.tentKapot(doel);
      return true;
    }
    return this.bouw.raak(doel, schade);
  }

  /** Een tent of hut is kapot: er ligt weer een tekening, en wie erin sliep, zoekt een andere plek of staat op. */
  private tentKapot(t: Tent): void {
    this.tenten.slaKapot(t);
    this.bouw.tekenOpnieuw(t.hut ? 'hut' : 'tent', t.draai);
    this.overlevenden.tentKapot(t);
    geluid.speel('houtLeggen', t);
    this.events.emit(GEBOUW_KAPOT, t.hut ? 'hut' : 'tent');
  }

  /** De proviandhut of keuken is kapot: weer een kist op die plek, met een tekening. Wat niet in de kist past, ligt ernaast. */
  private proviandKapot(): void {
    const p = this.proviand;
    const soort = p.soort === 'keuken' ? 'keuken' : 'proviand';
    const { draai } = p;
    const over = p.slaKapot();
    if (over > 0) {
      const naast = p.standPlek(0);
      this.lichamen.legBundel(naast.x, naast.y, { eten: over });
    }
    // (Ligt er ergens al een keuken getekend, dan bouw je die: er is maar één proviand.)
    if (!this.bouw.keukenGepland && !this.bouw.proviandhutGepland) this.bouw.tekenOpnieuw(soort, draai);
    geluid.speel('houtLeggen', p.midden);
    this.events.emit(GEBOUW_KAPOT, soort);
  }

  /**
   * Een ander gebouw is kapot (het is weer een tekening). Kogels en lappen liggen als bundeltje voor de deur, gereedschap
   * en wapens gaan naar de rest van de voorraad. Een omroepmast en een radiostation houden hun radio en schroot: opnieuw
   * opbouwen kost alleen hout.
   */
  private gebouwKapot(b: Bouwwerk): void {
    const kogels = b.soort === 'wapenkamer' ? b.inhoud : 0;
    const lappen = b.lapVoorraad ?? 0;
    if (kogels + lappen > 0) {
      const p = b.draai ? wereld(b.draai.lbx + 6, 0, b.draai) : b;
      this.lichamen.legBundel(p.x, p.y, { kogels, lappen });
    }
    if (b.soort !== 'omroepmast' && b.soort !== 'radiostation') for (const v of b.voorwerpen.splice(0)) this.legInVoorraad(v);
    this.events.emit(GEBOUW_KAPOT, b.soort);
  }

  /** Een tent die af is afbreken (sinds 0.12.1): de helft van de lappen komt terug (naar beneden afgerond). */
  tentAfbreken(t: Tent): void {
    if (t.eigen) return;
    // Stond er een hut over deze tent getekend (sinds 0.33.0)? Die gaat mee (het hout dat er lag, komt terug).
    const hut = this.bouw.hutOver(t);
    if (hut) this.bouw.weg(hut);
    this.tenten.weg(t);
    // Wie erin sliep, zoekt een andere vrije plek; anders vertrekt hij (B7).
    const vertrokken = this.overlevenden.tentWeg(t);
    if (vertrokken > 0) this.events.emit(OVERLEVENDEN_WEG, vertrokken);
    // Een houten hut (sinds 0.33.0) geeft de helft van het hout terug (stammen op de grond), een tent de helft van de lappen.
    if (t.hut) {
      const stammen = Math.floor((instellingen.hut.hout * instellingen.bouwen.afbreekTerug) / instellingen.dragen.houtPerStam);
      if (stammen > 0) this.stammen.strooi(t.x, t.y, stammen);
    } else this.geefLappenAanKamp(Math.floor(instellingen.lappen.perTent / 2), t);
  }

  /** Testmenu (B5): lappen erbij, in de handen van de held. */
  lappenErbij(aantal: number): void {
    this.held.lappen += aantal;
  }

  /**
   * Lappen voor het kamp (sinds 0.23.0; van een looter, of terug van iets wat weg is): in de opslagen met plek, de
   * dichtstbijzijnde eerst (sinds 0.58.0 past er hooguit opslag.max.lappen in een opslag). Zijn ze allemaal vol, dan toch
   * in de dichtstbijzijnde: er gaat niets verloren. Is er geen opslag, dan bij de held.
   */
  geefLappenAanKamp(aantal: number, bij: { x: number; y: number }): void {
    let over = aantal;
    while (over > 0) {
      const b = this.bouw.opslagMetPlek(bij, 'lappen');
      if (!b) break;
      over -= this.bouw.legSoort(b, 'lappen', over, bij);
    }
    if (over <= 0) return;
    const opslag = this.bouw.dichtsteOpslag(bij);
    if (!opslag) {
      this.held.lappen += over;
      return;
    }
    opslag.lapVoorraad = (opslag.lapVoorraad ?? 0) + over;
    this.bouw.toonInhoud(opslag);
  }

  /** Al het hout dat je hebt (0.11.0, voor de teller): in de opslag en op de rug van de held. */
  get houtTotaal(): number {
    return this.bouw.houtInOpslag + this.held.draagt * instellingen.dragen.houtPerStam;
  }

  /**
   * Testmenu (B4): al het eten weg (proviand en handen), en iedereens hongerbalk bijna leeg: over een paar seconden
   * heeft iedereen honger (sinds 0.15.0).
   */
  etenWeg(): void {
    this.proviand.leeg();
    this.held.eten = 0;
    this.held.etenMee = 0;
    bijnaLeeg(this.heldHonger);
    this.overlevenden.alleHonger((x) => bijnaLeeg(x));
  }

  /** Alles eten dat er is: in de proviand en bij de held. */
  get etenTotaal(): number {
    return this.proviand.eten + this.held.etenBijJe;
  }

  /** Ervaringspunten erbij (de HUD toont "+XP" op die plek, en een melding bij een nieuw verbeterpunt). */
  private geefXp(aantal: number, x: number, y: number): void {
    const nieuw = this.ervaring.erbij(aantal);
    this.events.emit(XP, x, y, aantal, nieuw);
  }

  /** Eén verbeterpunt besteden (bord "Held"). Geeft false als het niet kan. */
  verbeter(soort: Verbetering): boolean {
    if (!this.ervaring.besteed(soort)) return false;
    this.pasVerbeteringenToe();
    return true;
  }

  /** Eén verbeterpunt terugzetten (bord "Held", vóór "Klaar"). Geeft false als het niet kan. */
  zetTerug(soort: Verbetering): boolean {
    if (!this.ervaring.zetTerug(soort)) return false;
    this.pasVerbeteringenToe();
    return true;
  }

  private pasVerbeteringenToe(): void {
    this.held.zetVerbeteringen(this.ervaring.extraLeven, this.ervaring.snelheidKeer);
  }

  /** Testmenu: ervaringspunten erbij. */
  xpErbij(aantal: number): void {
    this.geefXp(aantal, this.held.x, this.held.y);
  }

  /**
   * De hakbijl krijgen (bij het eerste lichaam dat je op dag 5 loot, of via het testmenu), als hij hem nog niet heeft.
   * Sinds 0.30.0 met een zeldzaamheid (de eerste is gewoon: wit).
   */
  geefBijl(z: Zeldzaamheid = 'gewoon'): void {
    if (!this.held.krijg('bijl')) return;
    this.held.zeld.bijl = z;
    if (!this.bijlGehad) this.eersteBijlNacht = this.nacht;
    this.bijlGehad = true;
    this.events.emit(GEREEDSCHAP, 'bijl', true, z, verzameling.voegToe('bijl', z));
  }

  /** Heeft de held de zekere eerste hamer al gevonden (sinds 0.41.0)? */
  hamerGehad = false;
  /** Heeft de held het zekere eerste houweel al gevonden (sinds 0.58.0)? */
  houweelGehad = false;

  /** De voorraad voorwerpen (sinds 0.41.0, deel B): eerst de wapenkamers (de grote versie), dan de kist bij de tent. */
  get voorraad(): { bak: Bak; max: number }[] {
    const u = instellingen.uitrusting;
    const lijst: { bak: Bak; max: number }[] = this.bouw.wapenkamers.map((b) => ({ bak: b, max: u.wapenkamerMax }));
    lijst.push({ bak: this.kist, max: u.kistMax });
    return lijst;
  }

  /** De plekken van de voorraad: de kist en de wapenkamers. */
  get voorraadPlekken(): VoorraadPlek[] {
    return [this.kist, ...this.bouw.wapenkamers];
  }

  /** Alles wat er in de voorraad ligt (kist en wapenkamers samen). */
  get voorraadVoorwerpen(): Voorwerp[] {
    return this.voorraadPlekken.flatMap((b) => b.voorwerpen);
  }

  /** Een voorwerp in de voorraad leggen (past het nergens, dan toch in de kist: er gaat niets verloren). */
  legInVoorraad(v: Voorwerp): void {
    legInVoorraad(this.voorraad, { naam: v.naam, zeld: v.zeld });
  }

  /**
   * Iets gevonden (sinds 0.41.0, deel B): alles wat je vindt, bewaar je. Een leeg vakje: meteen aan (behalve een
   * demper: die doet iets minder schade, dus dat kies je zelf). Beter dan wat hij heeft: het gaat naar de opslag en de
   * HUD vraagt "Uitrusten" of "Naar de opslag". Slechter (en een radio of schep): meteen naar de opslag.
   */
  vondVoorwerp(v: Voorwerp): void {
    const nieuw = verzameling.voegToe(v.naam, v.zeld);
    if (v.naam === 'hamer') this.hamerGehad = true;
    if (v.naam === 'houweel') this.houweelGehad = true;
    if (v.naam === 'lantaarn') this.lantaarnGehad = true;
    if (v.naam === 'bijl') this.tweedeBijl ||= this.bijlGehad;
    const vak = vakVan(v.naam);
    const oud = vak ? this.held.voorwerpIn(vak) : null;
    if (vak && !oud && v.naam !== 'demper') {
      this.zetInVak(vak, v);
      this.events.emit(GEREEDSCHAP, v.naam, true, v.zeld, nieuw);
      return;
    }
    this.legInVoorraad(v);
    if (vak && vraagKeuze(v, oud)) this.events.emit(KEUZE, v, nieuw);
    else this.events.emit(GEREEDSCHAP, v.naam, false, v.zeld, nieuw);
  }

  /** Iets in een vakje van de held doen (een eerste hakbijl telt als "bijl gehad"). */
  private zetInVak(vak: Vak, v: Voorwerp): void {
    if (v.naam === 'bijl' && !this.held.heeft('bijl')) {
      if (!this.bijlGehad) this.eersteBijlNacht = this.nacht;
      this.bijlGehad = true;
    }
    this.held.zetVak(vak, v);
  }

  /**
   * Uitrusten (sinds 0.41.0): dit voorwerp uit de voorraad pakken en aandoen; wat de held in dat vakje had, gaat naar de
   * voorraad. Geeft false als het niet kan (het ligt er niet, of het hoort in geen vakje van de held).
   */
  rustUit(v: Voorwerp): boolean {
    const vak = vakVan(v.naam);
    if (!vak || this.over || !neemPrecies(this.voorraadPlekken, v)) return false;
    const oud = this.held.voorwerpIn(vak);
    this.zetInVak(vak, v);
    if (oud) this.legInVoorraad(oud);
    geluid.speel('looten', this.held);
    return true;
  }

  /** Een vakje van de held leegmaken: het gaat naar de voorraad (het vuurwapen en het mes houdt hij altijd). */
  legAf(vak: Vak): boolean {
    if (vak === 'vuurwapen' || vak === 'mes' || this.over) return false;
    const oud = this.held.voorwerpIn(vak);
    if (!oud || !this.held.zetVak(vak, null)) return false;
    this.legInVoorraad(oud);
    geluid.speel('looten', this.held);
    return true;
  }

  /**
   * Kleding geven aan een overlevende (sinds 0.41.0): uit de voorraad; wat hij al droeg, gaat terug naar de voorraad.
   * Geeft false als het niet kan.
   */
  geefKleding(o: Overlevende, v: Voorwerp): boolean {
    const k = v.naam as Kleding;
    if ((k !== 'rugtas' && k !== 'schoenen' && k !== 'pantser') || o.stand === 'wacht' || !neemPrecies(this.voorraadPlekken, v)) return false;
    const oud = this.overlevenden.trekAan(o, k, v.zeld);
    if (oud) this.legInVoorraad({ naam: k, zeld: oud });
    return true;
  }

  /** Kleding terugnemen van een overlevende (naar de voorraad). */
  neemKleding(o: Overlevende, k: Kleding): boolean {
    const oud = this.overlevenden.trekAan(o, k, null);
    if (!oud) return false;
    this.legInVoorraad({ naam: k, zeld: oud });
    return true;
  }

  /** Radio's die er zijn (sinds 0.41.0): die de held nog bij zich heeft, en die in de voorraad. */
  get radiosBeschikbaar(): number {
    return this.held.radiosMee + tel(this.voorraadVoorwerpen, ['radio']);
  }

  /** Testmenu (sinds 0.41.0): van elk voorwerp één in een willekeurige kleur in de voorraad (kist of wapenkamer). */
  geefVoorwerpen(): void {
    for (const naam of VOORWERP_NAMEN) {
      const z = naam === 'radio' || naam === 'schep' ? 'gewoon' : zeldzaamheden[Math.floor(Math.random() * zeldzaamheden.length)];
      verzameling.voegToe(naam, z);
      this.legInVoorraad({ naam, zeld: z });
    }
  }

  /** Heeft de held de zekere eerste lantaarn al gevonden (sinds 0.30.0)? */
  private lantaarnGehad = false;


  /** Wachters met een radio (sinds 0.31.0, deel F): af en toe rondkijken (niet elk beeld). */
  private kijkKlok = 0;
  private readonly kijkers: Kijker[] = [];
  /** Staat (x, y) onder een boomkruin? (vast, zodat er niet elke keer een nieuwe functie gemaakt wordt) */
  private readonly onderKruin = (x: number, y: number): boolean => this.bos.onderKruin(x, y);
  private readonly uitkijkLichten: Licht[] = [];
  private readonly uitkijkPool: Licht[] = [];

  /**
   * 's Nachts kijken de wachters met een radio rond (elke wachter.kijkSeconden): een zombie die in het licht loopt
   * (kampvuur, fakkels, de lantaarn van de held) en binnen het zicht van hun toren komt, melden ze. Die blijft gemeld
   * (de HUD tekent er een groene pijl bij), ook als hij daarna het donker in loopt.
   */
  private werkUitkijkBij(dt: number): void {
    if (this.fase !== 'nacht' || this.over) return;
    this.kijkKlok -= dt;
    if (this.kijkKlok > 0) return;
    this.kijkKlok = instellingen.wachter.kijkSeconden;
    const melders = this.overlevenden.melders;
    if (melders.length === 0) return;
    const kijkers = this.kijkers;
    kijkers.length = melders.length;
    melders.forEach((o, i) => {
      const toren = o.werkGebouw as Bouwwerk;
      const k = (kijkers[i] ??= { x: 0, y: 0, zicht: 0 });
      k.x = toren.x;
      k.y = toren.y;
      k.zicht = this.bouw.zichtVan(toren);
    });
    // De lichtjes (hergebruikt): het kampvuur, de fakkels en de lantaarn van de held.
    const lichten = this.uitkijkLichten;
    lichten.length = 0;
    const zet = (x: number, y: number, straal: number) => {
      const l = (this.uitkijkPool[lichten.length] ??= { x: 0, y: 0, straal: 0 });
      l.x = x;
      l.y = y;
      l.straal = straal;
      lichten.push(l);
    };
    zet(this.vuur.x, this.vuur.y, this.vuurLichtStraal());
    for (const f of this.bouw.lichten) zet(f.x, f.y, instellingen.fakkel.licht);
    if (this.held.lantaarn) zet(this.held.x, this.held.y, this.held.levend ? this.held.licht : this.held.licht * 0.6);
    // Niet in het bos (sinds 0.33.0): onder een boomkruin ziet een wachter niets, ook niet in het licht.
    const verstopt = this.onderKruin;
    for (const z of this.zombies.lijst) {
      if (!z.actief || z.gemeld || z.vluchtend) continue;
      if (gezien(z.x, z.y, kijkers, lichten, verstopt)) z.gemeld = true;
    }
  }


  /**
   * Testmenu (sinds 0.31.0): een radio in de wapenkamer (eerst een wapenkamer als die er niet is). Om snel te testen
   * krijgt 's nachts een wachter in zijn toren zonder radio hem meteen (anders haalt hij hem morgen).
   */
  geefRadio(): void {
    const v = this.vuur;
    const wk = this.bouw.wapenkamer ?? (this.bouw.wapenkamerGepland ? null : this.bouw.testGebouw('wapenkamer', { x: v.x, y: v.y - 300 }));
    if (!wk) return;
    this.bouw.legInWapenkamers('radios', 1, undefined, wk, true);
    if (this.fase === 'nacht') this.overlevenden.radioNaarWachter();
    this.events.emit(GEREEDSCHAP, 'radio', false, RADIO_ZELD, verzameling.voegToe('radio', RADIO_ZELD));
  }

  /**
   * Testmenu (sinds 0.42.0): een lichaam vol buit naast de held (6 blikjes, 15 lappen, 9 schroot, 10 kogels), om de
   * draagruimte te proberen. Overdag te looten.
   */
  rijkLichaam(): void {
    const h = this.held;
    const l = this.lichamen.leg(h.x + 34, h.y, Math.random() * Math.PI * 2, 'loper', 10, 6, 15);
    l.schroot = 9;
  }

  /** Testmenu (sinds 0.32.0): schroot erbij. */
  geefSchroot(): void {
    this.schroot += instellingen.testmenu.extraSchroot;
  }

  /** Testmenu (sinds 0.32.0): een omroepmast linksboven het vuur, meteen af (zonder radio of schroot). */
  bouwOmroepmast(): void {
    const a = instellingen.testmenu.mastAfstand;
    this.bouw.testMast({ x: this.vuur.x - a, y: this.vuur.y - a });
  }

  /** Testmenu (sinds 0.48.0, deel H): een radiostation rechtsboven het vuur, meteen af (zonder radio of schroot). */
  bouwRadiostation(): void {
    const a = instellingen.testmenu.mastAfstand;
    this.bouw.testRadiostation({ x: this.vuur.x + a, y: this.vuur.y - a });
  }

  /** Testmenu (sinds 0.48.0, deel H): de handelaar komt nu naar het vuur. Alleen overdag (geeft anders false). */
  stuurHandelaar(): boolean {
    const isDag = this.fase === 'dag' && !this.over;
    const al = this.handelaar.hier;
    if (!this.handelaar.stuur(isDag, this.nacht)) return false;
    if (!al) this.events.emit(HANDELAAR_KOMT);
    return true;
  }

  /**
   * Het alarm van de omroepmast (sinds 0.32.0, deel G): de sirene gaat, iedereen in het kamp wordt wakker en vecht mee
   * (wachters komen uit hun toren naar het vuur). Verborgen: de sirene lokt extra zombies van de rand van de kaart, en
   * wie gewekt is, werkt de dag erna langzamer. Eén keer per nacht. Geeft false als het nu niet kan.
   */
  alarm(): boolean {
    const mast = this.bouw.omroepmast;
    if (!mast || this.over || !kanAlarm(this.fase === 'nacht', mast.af, this.nacht, this.alarmNacht)) return false;
    this.alarmNacht = this.nacht;
    geluid.speel('sirene');
    const opgestaan = this.overlevenden.alarm();
    for (let i = 0; i < instellingen.omroepmast.extraZombies; i++) if (!this.zombies.laatVerschijnen()) break;
    this.events.emit(ALARM, opgestaan);
    return true;
  }

  /** Testmenu (sinds 0.30.0): een lantaarn, of een betere als hij er al een heeft (tot oranje). */
  geefLantaarn(): void {
    const nu = this.held.lantaarn;
    const z = nu ? zeldzaamheden[Math.min(zeldzaamheden.length - 1, trede(nu) + 1)] : 'gewoon';
    this.lantaarnGehad = true;
    this.held.zetLantaarn(z);
    this.events.emit(GEREEDSCHAP, 'lantaarn', true, z, verzameling.voegToe('lantaarn', z));
  }

  /** Op welke dag de eerste hakbijl kwam, en of de tweede (gegarandeerde) er al is (sinds 0.21.0). */
  private eersteBijlNacht = 0;
  private tweedeBijl = false;



  /**
   * Heeft de held ooit een hakbijl gehad (sinds 0.21.0)? Dan blijft het bouwen van hout open, ook als hij zijn bijl
   * aan een houthakkershut gaf.
   */
  bijlGehad = false;

  /** De held geeft zijn hakbijl af aan een houthakkershut (sinds 0.21.0). Geeft false als hij er geen heeft. */
  /** Het gereedschap van dit werk: een houweel in de steengroeve (sinds 0.58.0), anders een hakbijl. */
  gereedschapVan(hut: Bouwwerk): 'bijl' | 'houweel' {
    return hut.soort === 'steengroeve' ? 'houweel' : 'bijl';
  }

  /**
   * Welke werkplekken van een houthakkershut (of steengroeve) een hakbijl (of houweel) hebben (sinds 0.23.0: elke
   * houthakker heeft zijn eigen bijl nodig). Eerst de werkers die er een dragen, daarna wat er in de hut ligt (voor wie er
   * nog geen heeft, en anders voor een lege werkplek).
   */
  hutBijlen(hut: Bouwwerk): boolean[] {
    const wat = this.gereedschapVan(hut);
    const werkers = this.overlevenden.bezetting(hut);
    const plekken: boolean[] = [];
    for (let i = 0; i < instellingen.taken.werkplekken; i++) {
      const o = werkers[i];
      plekken.push(!!o && (wat === 'bijl' ? o.bijl : o.houweel !== null) && o.werkGebouw === hut);
    }
    let los = tel(hut.voorwerpen, [wat]);
    for (let i = 0; i < plekken.length && los > 0; i++) {
      if (plekken[i]) continue;
      plekken[i] = true;
      los--;
    }
    return plekken;
  }

  /**
   * Kan de held nog een radio meenemen? Voor een wapenkamer met plek, of (sinds 0.38.0) hooguit `radio.heldDraagt` om
   * direct aan een wachter te geven.
   */
  heldRadioPlek(): boolean {
    return this.bouw.plekInWapenkamers('radios') > this.held.radiosMee || this.held.radiosMee < instellingen.radio.heldDraagt;
  }

  /** De held geeft een radio die hij bij zich heeft direct aan de wachter van deze uitkijktoren (sinds 0.38.0). */
  geefRadioAan(toren: Bouwwerk): boolean {
    const o = this.overlevenden.bezetting(toren)[0];
    if (toren.soort !== 'uitkijktoren' || !o || o.radio || this.held.radiosMee <= 0) return false;
    this.held.radiosMee--;
    o.radio = true;
    geluid.speel('houtLeggen', toren);
    return true;
  }

  geefBijlAan(hut: Bouwwerk): boolean {
    // Alle werkplekken hebben al een bijl: hij houdt de zijne. (De steengroeve krijgt sinds 0.58.0 zijn houweel.)
    if ((hut.soort !== 'houthakkershut' && hut.soort !== 'steengroeve') || this.hutBijlen(hut).every((b) => b)) return false;
    if (this.gereedschapVan(hut) === 'houweel') {
      const houweel = this.held.uit.houweel;
      if (!houweel) return false;
      this.held.uit.houweel = null;
      hut.voorwerpen.push({ naam: 'houweel', zeld: houweel });
      geluid.speel('houtLeggen', hut);
      return true;
    }
    const z = this.held.zeld.bijl;
    if (!this.held.verlies('bijl')) return false;
    // (Sinds 0.41.0 met zijn kleur.)
    hut.voorwerpen.push({ naam: 'bijl', zeld: z });
    geluid.speel('houtLeggen', hut);
    return true;
  }

  /**
   * Staat de held bij dit gebouw (sinds 0.24.1)? Alleen dan kan hij er spullen uitwisselen (kogels verschuiven in de
   * wapenkamer, zijn hakbijl afgeven aan de hut). Van ver mag je het bord wel bekijken. Sinds 0.26.4 telt elke kant
   * van het gebouw (in de buurt staan is genoeg); overlevenden lopen nog wel via de ingang naar binnen.
   */
  heldBijGebouw(b: Bouwwerk): boolean {
    return this.held.levend && this.bouw.afstandTot(b, this.held) <= instellingen.wapenkamer.bereik * 1.5;
  }

  // ---------------------------------------------------------------- tutorial (sinds 0.45.0, K22)

  /** Het spel start: de tutorial begint, tenzij hij op dit toestel al eens helemaal doorlopen of uitgezet is. */
  private beginTutorial(): void {
    this.tutTel = nieuweTutTel();
    this.tutKlok = 0;
    this.tutorialDoel = null;
    this.tutorial.start();
    const keuze = lees(TUTORIAL_SLEUTEL);
    if (keuze === 'klaar' || keuze === 'uit') this.tutorial.stop();
  }

  /**
   * Opnieuw beginnen (game over, of "Nieuw spel"): de tutorial gaat verder waar hij was. Wat je al leerde, komt niet
   * terug (de tutorial is voor het eerste spel); stond hij uit of is hij klaar, dan blijft hij uit.
   */
  private vervolgTutorial(): void {
    this.tutTel = nieuweTutTel();
    this.tutKlok = 0;
    this.tutorialDoel = null;
    const keuze = lees(TUTORIAL_SLEUTEL);
    if (keuze === 'klaar' || keuze === 'uit') this.tutorial.stop();
    else this.tutorial.laad(this.tutorial.bewaar());
  }

  /**
   * Pauzebord: de tutorial opnieuw (vanaf het begin; wat je al gedaan hebt, valt vanzelf weg) of uit. Onthouden op dit
   * toestel (uit = ook bij een nieuw spel uit) en in het opgeslagen spel.
   */
  zetTutorial(aan: boolean): void {
    if (aan) {
      vergeet(TUTORIAL_SLEUTEL);
      this.tutorial.start();
      this.tutKlok = TUTORIAL_TIK;
    } else {
      bewaar(TUTORIAL_SLEUTEL, 'uit');
      this.tutorial.stop();
    }
    this.tutorialDoel = null;
    this.bewaarNu();
  }

  /** Testmenu: de tutorial vanaf het begin (zoals het pauzebord). */
  startTutorial(): void {
    this.zetTutorial(true);
  }

  /** Testmenu: de stap die er nu staat overslaan (zo zie je alle meldingen snel achter elkaar). */
  tutorialVolgende(): void {
    if (!this.tutorial.aan) this.zetTutorial(true);
    this.tutorial.slaOver();
    if (this.tutorial.klaar) bewaar(TUTORIAL_SLEUTEL, 'klaar');
    this.tutKlok = TUTORIAL_TIK;
  }

  /** De HUD meldt dat het bord "Uitrusting" open is geweest. */
  tutorialUitrusting(): void {
    this.tutTel.uitrusting = true;
  }

  /** Elk beeld: hoe ver de held liep. Een paar keer per seconde: wat er nu is, naar de tutorial, en waar de pijl heen wijst. */
  private werkTutorialBij(echt: number): void {
    const h = this.held;
    // (Een sprong, zoals opstaan bij het vuur, telt niet als lopen.)
    const stap = Math.hypot(h.x - this.tutVorige.x, h.y - this.tutVorige.y);
    if (stap < 40) this.tutTel.gelopen += stap;
    this.tutVorige.x = h.x;
    this.tutVorige.y = h.y;
    if (!this.tutorial.aan) {
      this.tutorialDoel = null;
      return;
    }
    this.tutKlok += echt;
    if (this.tutKlok < TUTORIAL_TIK) return;
    const dt = this.tutKlok;
    this.tutKlok = 0;
    this.tutorial.werkBij(this.tutorialKijk(), dt, this.tutorialZichtbaar);
    if (this.tutorial.klaar) bewaar(TUTORIAL_SLEUTEL, 'klaar');
    this.tutorialDoel = this.zoekTutorialDoel(this.tutorial.nu?.doel ?? 'geen');
  }

  /** Wat er nu in het spel is, voor de tutorial. */
  private tutorialKijk(): TutorialKijk {
    const h = this.held;
    const ov = this.overlevenden;
    const t = this.tutTel;
    let opslag = 'geen' as 'geen' | 'plan' | 'af';
    let hut = 'geen' as 'geen' | 'plan' | 'af';
    let hutBijl = false;
    let tent = this.tenten.lijst.some((x) => !x.eigen);
    let muur = false;
    let poort = false;
    let fakkel = false;
    for (const b of this.bouw.lijst) {
      if (b.soort === 'opslag') opslag = b.af || opslag === 'af' ? 'af' : 'plan';
      else if (b.soort === 'houthakkershut') {
        hut = b.af || hut === 'af' ? 'af' : 'plan';
        if (b.af && this.hutBijlen(b).some((x) => x)) hutBijl = true;
      } else if (b.soort === 'tent') tent = true;
      else if (b.soort === 'fakkel') fakkel = true;
      else if (b.soort === 'muur') {
        if (b.poort) poort = true;
        else muur = true;
        if (b.fakkel) fakkel = true;
      }
    }
    let houthakkers = 0;
    for (const o of ov.lijst) if (o.stand !== 'wacht' && ov.doelGebouw(o)?.soort === 'houthakkershut') houthakkers++;
    let stammen = 0;
    for (const x of this.stammen.lijst) if (!x.steen) stammen++;
    return {
      fase: this.fase,
      nacht: this.nacht,
      avond: this.isAvond,
      gelopen: t.gelopen,
      gelooted: t.gelooted,
      lichamen: this.lichamen.aantal,
      bijl: h.heeft('bijl'),
      bijlInHand: h.gekozen === 'bijl',
      draagtHout: h.draagt > 0,
      stammen,
      opslag,
      houtInVuur: t.houtInVuur,
      vuurVol: !this.vuur.wilHout,
      tent,
      wachtenden: ov.wachtend.length,
      inKamp: ov.inKamp,
      hut,
      hutBijl,
      houthakkers,
      etenGelegd: t.etenGelegd,
      uitrusting: t.uitrusting,
      muur,
      poort,
      fakkel,
      nachtGebouwd: t.nachtGebouwd,
    };
  }

  /** Waar de pijl van de tutorial naar wijst (iets in de wereld; de knoppen zoekt de HUD zelf). */
  private zoekTutorialDoel(doel: TutorialDoel): { x: number; y: number } | null {
    const h = this.held;
    switch (doel) {
      case 'vuur':
        return this.vuur;
      case 'lichaam':
        return this.lichamen.dichtstbij(h.x, h.y, 4000, (l) => !l.doorzocht) ?? this.lichamen.dichtstbij(h.x, h.y, 4000);
      case 'boom':
        return this.bos.boomBij(h.x, h.y, 1400, zonderFakkel);
      case 'stam':
        return this.stammen.dichtstbij(h.x, h.y, 1600, false) ?? this.bos.boomBij(h.x, h.y, 1400, zonderFakkel);
      case 'opslag':
        return this.bouw.lijst.find((b) => b.soort === 'opslag' && !b.af) ?? this.bouw.lijst.find((b) => b.soort === 'opslag') ?? null;
      case 'hut':
        return this.bouw.lijst.find((b) => b.soort === 'houthakkershut') ?? null;
      case 'wachtende': {
        let beste: { x: number; y: number } | null = null;
        let afstand = Infinity;
        for (const o of this.overlevenden.wachtend) {
          const d = (o.x - h.x) ** 2 + (o.y - h.y) ** 2;
          if (d < afstand) {
            afstand = d;
            beste = o;
          }
        }
        return beste;
      }
      case 'proviand':
        return this.proviand.midden;
      case 'kist':
        return this.kist;
      default:
        return null;
    }
  }

  /** Seintje EERSTE_KEER, één keer per soort actie (bijvoorbeeld 'looten' of 'wisselen'). */
  eersteKeer(wat: string): void {
    // (Bouwen in het donker, voor de tutorial: elke keer, niet alleen de eerste.)
    if (wat === 'bouwen' && this.fase === 'nacht') this.tutTel.nachtGebouwd = true;
    if (this.gedaan.has(wat)) return;
    this.gedaan.add(wat);
    this.events.emit(EERSTE_KEER, wat);
  }

  /** Hoe ver het licht van het kampvuur reikt: kleiner als het vuur zwakker wordt (zonder het flakkeren). */
  private vuurLichtStraal(): number {
    const { vuurLicht } = instellingen.dagNacht;
    return this.vuur.brandt ? vuurLicht * (0.45 + 0.55 * this.vuur.deel) : vuurLicht * 0.2;
  }

  /** Donker met licht rond het vuur (en de held, als hij later een lantaarn heeft), of warm daglicht. */
  private tekenSfeer(): void {
    const [vuur, held] = this.lichten;
    // Het vuurlicht wordt kleiner als het vuur zwakker wordt, en flakkert een beetje.
    const flakker = 1 + Math.sin(this.time.now / 90) * 0.015 + Math.sin(this.time.now / 37) * 0.01;
    vuur.x = this.vuur.x;
    vuur.y = this.vuur.y;
    vuur.straal = this.vuurLichtStraal() * (this.vuur.brandt ? flakker : 1);
    held.x = this.held.x;
    held.y = this.held.y;
    // Sinds 0.30.0 de lantaarn aan zijn riem (zonder lantaarn heldLicht, 0).
    const eigen = this.held.licht;
    held.straal = this.held.levend ? eigen : eigen * 0.6;
    // De gloed rond het vuur is er alleen 's nachts (en vervaagt mee met het licht worden).
    // Fakkels (sinds 0.19.0): alleen die in (of vlak bij) beeld, en alleen 's nachts. Ze gaan mee in dezelfde
    // donker-laag als het vuur, en worden daar in één keer uit gewist (niet elk lichtje apart getekend).
    this.lichten.length = 2;
    if (this.donker > 0) {
      const beeld = this.cameras.main.worldView;
      const { licht } = instellingen.fakkel;
      let i = 0;
      for (const f of this.bouw.lichten) {
        if (f.x < beeld.x - licht || f.x > beeld.right + licht || f.y < beeld.y - licht || f.y > beeld.bottom + licht) continue;
        const l = (this.fakkelLichtjes[i] ??= { x: 0, y: 0, straal: 0 });
        i++;
        l.x = f.x;
        l.y = f.y;
        // Een fakkel in een boom (sinds 0.51.0): het licht komt van onder de kruin.
        l.ring = f.boom !== null;
        // Elke fakkel flakkert op zijn eigen manier (zijn plek bepaalt het ritme).
        l.straal = licht * (1 + Math.sin(this.time.now / 70 + f.x) * 0.04 + Math.sin(this.time.now / 23 + f.y) * 0.02);
        this.lichten.push(l);
      }
    }
    this.vuur.zetGloed(this.donker);
    this.sfeer.teken(this.cameras.main.worldView, this.donker, this.lichten);
  }

  /** Rustig donker (1) of licht (0) worden. */
  private schuifSfeer(naar: number): void {
    this.tweens.killTweensOf(this);
    this.tweens.add({ targets: this, donker: naar, duration: instellingen.dagNacht.overgangSeconden * 1000, ease: 'Sine.easeInOut' });
  }

  get isOver(): boolean {
    return this.over;
  }

  /** Overdag: hele seconden tot de nacht vanzelf begint. */
  get dagOver(): number {
    return Math.max(0, Math.ceil(instellingen.dagNacht.dagSeconden - this.dagKlok));
  }

  /** Mag de held lichamen doorzoeken? Alleen overdag (0.15.0 tot 0.23.0 ook 's nachts), als hij leeft. */
  get magLooten(): boolean {
    return this.fase === 'dag' && this.held.levend && !this.over;
  }

  /**
   * Mag de held werken (hakken, dragen, bouwen)? Alleen overdag en als hij leeft.
   */
  get magWerken(): boolean {
    return this.fase === 'dag' && this.held.levend && !this.over;
  }

  /** Bouwen, herstellen en hout dragen mag ook 's nachts (sinds 0.40.0); hakken niet (zie magWerken). */
  get magBouwen(): boolean {
    return this.held.levend && !this.over;
  }

  /** De knop naast de pauzeknop (sinds 0.40.0): 1× of 2×. Onthouden op dit toestel en in het opgeslagen spel. */
  zetSnelheid(keer: 1 | 2): void {
    this.snelheid = keer;
    this.tijdSchaal = keer;
    bewaar('snelheid', String(keer));
  }

  /**
   * Laten vallen (sinds 0.40.0): wat de held op zijn rug draagt (stammen en steen) legt hij neer waar hij staat. Later weer
   * op te pakken zoals elke stam. Met `alles` (hij valt neer) ook zijn buit, als een bundeltje; met de knop niet (sinds
   * 0.58.0: buit zit zijn stammen niet meer in de weg). Geeft false als hij niets draagt.
   */
  laatVallen(alles = false): boolean {
    const h = this.held;
    const buit = alles ? h.etenMee + h.lappen + h.schroot : 0;
    if ((h.bezet <= 0 && buit <= 0) || this.over) return false;
    if (h.draagt > 0) this.stammen.strooi(h.x, h.y, h.draagt);
    if (h.steen > 0) this.stammen.legSteen(h.x, h.y, h.steen);
    h.draagt = 0;
    h.steen = 0;
    // Sinds 0.42.0 (deel C): ook eten (wat hij meeneemt, niet zijn noodvoorraad), lappen en schroot, als een bundeltje.
    if (buit > 0) {
      this.lichamen.legBundel(h.x + 8, h.y + 6, { eten: h.etenMee, lappen: h.lappen, schroot: h.schroot });
      h.etenMee = 0;
      h.lappen = 0;
      h.schroot = 0;
    }
    this.netGevallen = { x: h.x, y: h.y };
    this.stopOppakken();
    geluid.speel('houtLeggen', h);
    return true;
  }

  /** Hoe laat het is op de klok (minuten na middernacht, sinds 0.44.0). Het bord "De zon komt op" staat op 06:00. */
  get klokMinuut(): number {
    if (this.fase === 'nacht') return nachtMinuut(this.nachtKlok, nachtVan(this.nacht).duurSeconden);
    if (this.fase === 'ochtend') return DAG_BEGIN;
    return dagMinuut(this.dagKlok);
  }

  /** Is het avond (18:00 tot 22:00)? Dan werken de dagwerkers niet meer. */
  get isAvond(): boolean {
    return this.fase === 'dag' && isAvondTijd(this.dagKlok);
  }

  /** Het is 18:00: de dagwerkers stoppen, iedereen eet en gaat daarna rond het vuur zitten (de held kan nog bouwen). */
  private begintAvond(): void {
    this.avondBegonnen = true;
    this.werkBankjesBij(0, true);
    this.overlevenden.nieuweAvond(true);
    this.events.emit(AVOND_BEGONNEN);
  }

  /** Testmenu (sinds 0.44.0): meteen een keuken (de proviand verhuist erheen), op een vrije plek bij het vuur. */
  keukenErbij(): void {
    if (this.proviand.soort === 'keuken' || this.over) return;
    const plek = this.bouw.beginPlekGebouw('keuken', { x: this.vuur.x + 230, y: this.vuur.y - 170 });
    const d = this.bouw.gebouwDraai('keuken', plek.gx, plek.gy, 0);
    this.proviand.wordtKeuken(d.cx, d.cy, d.hoek);
    this.bewaarNu();
  }

  /** Testmenu (sinds 0.44.0): meteen naar 18:00. */
  naarAvond(): void {
    if (this.fase !== 'dag' || this.over) return;
    this.dagKlok = Math.max(this.dagKlok, instellingen.klok.werkSeconden);
  }

  /** Seconden tot de tijd van deze nacht om is (0 als hij om is). */
  get nachtOver(): number {
    return Math.max(0, nachtVan(this.nacht).duurSeconden - this.nachtKlok);
  }

  /** "Naar de dag" op het bord (of vanzelf): het wordt licht. Een neergevallen held staat meteen weer op. */
  naarDag(): void {
    if (this.fase !== 'ochtend' || this.over) return;
    this.fase = 'dag';
    this.dagKlok = 0;
    this.avondBegonnen = false;
    this.verschenenVandaag = false;
    this.overlevenden.nieuweDag();
    // Sinds 0.43.0: wat lang genoeg geleden geplukt is, draagt weer bessen.
    this.bessen.nieuweDag(this.nacht);
    this.bouw.sluitPoorten();
    // Sinds 0.53.0 (deel J): een volle val moet leeggemaakt worden en nieuwe spiesen krijgen (een bouwer met een schep).
    this.bouw.vallenNaDeNacht();
    if (!this.held.levend) this.held.zetTerug();
    // Wie nog aan het vluchten is, vervaagt.
    this.zombies.laatVluchtersGaan();
    this.snippers.ruimOp();
    this.schuifSfeer(0);
    this.events.emit(DAG_BEGONNEN, this.nacht);
    this.bewaarNu();
  }

  // ---------------------------------------------------------------- verkenners (sinds 0.35.0, deel C)

  /**
   * De uitgang van een verkenner aan zijn kant: het verste punt in die richting (tot verkenner.uitgangAfstand van het
   * vuur) waar hij over land kan komen. Een berg of plateau ertussen telt niet (hij loopt eromheen); de overkant van
   * de rivier zonder brug wel (dan is zijn uitgang aan de oever). Opnieuw uitgerekend als de routekaart verandert
   * (een brug, muren).
   */
  uitgangVan(kant: Kant): Punt {
    if (this.stroming.keer !== this.uitgangKeer) {
      this.uitgangen.fill(null);
      this.uitgangKeer = this.stroming.keer;
    }
    const bewaard = this.uitgangen[kant];
    if (bewaard) return bewaard;
    const v = this.vuur;
    const hoek = hoekVan(kant);
    const rand = 64;
    let beste: Punt = { x: Math.round(v.x + Math.cos(hoek) * 140), y: Math.round(v.y + Math.sin(hoek) * 140) };
    for (let r = 160; r <= instellingen.verkenner.uitgangAfstand; r += 32) {
      const x = Math.round(v.x + Math.cos(hoek) * r);
      const y = Math.round(v.y + Math.sin(hoek) * r);
      if (x < rand || y < rand || x > kaartMaat.breedte - rand || y > kaartMaat.hoogte - rand) break;
      if (!landschap.bereikbaar(x, y) || landschap.raaktHard(x, y, 24) || !Number.isFinite(this.stroming.afstandBij(x, y))) continue;
      beste = { x, y };
    }
    this.uitgangen[kant] = beste;
    return beste;
  }

  /** Overdag (in de tweede helft van de dag, één keer): de verkenners melden wat ze vannacht zien aankomen. */
  private werkVerkennersBij(dt: number): void {
    if (this.fase !== 'dag' || this.over) return;
    const v = instellingen.verkenner;
    if (this.verkenDag !== this.nacht && this.dagKlok >= instellingen.dagNacht.dagSeconden * v.meldMoment) {
      this.verkenDag = this.nacht;
      this.verkenRij.push(...this.verkennerMeldingen());
    }
    if (this.verkenRij.length === 0) return;
    this.verkenKlok -= dt;
    if (this.verkenKlok > 0) return;
    this.verkenKlok = v.meldTussen;
    this.events.emit(VERKENNER_MELDING, this.verkenRij.shift());
  }

  /**
   * De kanten waarvan een verkenner vannacht een grote groep ziet komen (uit het plan van de komende nacht). Hij heeft
   * altijd gelijk, maar ziet alleen groepen van minstens verkenner.zietVanaf (geen sluipers).
   */
  verkennerMeldingen(): Kant[] {
    const plan = this.zorgVoorPlan(this.fase === 'nacht' ? this.nacht : this.nacht + 1);
    const uit: Kant[] = [];
    for (const g of plan.groepen) {
      if (g.sluip || g.aantal < instellingen.verkenner.zietVanaf || uit.includes(g.kant)) continue;
      if (this.overlevenden.verkennerVan(g.kant)) uit.push(g.kant);
    }
    return uit;
  }

  /**
   * Testmenu (deel C): vier verkenners, één per kant, meteen aan het werk. Is er nog geen verzamelpost, dan komt die er
   * eerst (meteen af, op dezelfde plek als bij "Bouw taakgebouwen"); zijn er te weinig mensen zonder verkennerstaak,
   * dan komen er overlevenden (met een tent) bij. Geeft hoeveel kanten een verkenner hebben.
   */
  maakVerkenners(): number {
    const ov = this.overlevenden;
    if (!this.bouw.lijst.some((b) => b.soort === 'verzamelpost' && b.af)) {
      const v = this.vuur;
      const r = instellingen.testmenu.taakgebouwenAfstand;
      const hoek = Math.PI / 4 + (TAAK_SOORTEN.indexOf('verzamelpost') * Math.PI) / 2;
      this.bouw.testGebouw('verzamelpost', { x: v.x + Math.cos(hoek) * r, y: v.y + Math.sin(hoek) * r });
    }
    const vrij = () => ov.lijst.filter((o) => o.stand !== 'wacht' && o.leven > 0 && ov.doelKant(o) === null);
    const nodig = () => KANTEN.filter((k) => !ov.verkennerVoor(k)).length;
    for (let i = 0; i < 6 && vrij().length < nodig(); i++) if (!this.overlevendenErbij()) break;
    for (const k of KANTEN) {
      if (ov.verkennerVoor(k)) continue;
      const o = vrij()[0];
      if (o) ov.stelAanKant(o, k, true);
    }
    return KANTEN.filter((k) => ov.verkennerVoor(k)).length;
  }

  /** Testmenu (deel C): de verkenners melden nu wat ze zien (geeft hoeveel meldingen er komen). */
  meldVerkenners(): number {
    const kanten = this.verkennerMeldingen();
    this.verkenRij.length = 0;
    this.verkenRij.push(...kanten);
    this.verkenKlok = 0;
    if (this.fase !== 'dag') {
      // ('s Nachts loopt de klok van de meldingen niet: dan meteen allemaal achter elkaar.)
      for (const k of this.verkenRij.splice(0)) this.events.emit(VERKENNER_MELDING, k);
    }
    return kanten.length;
  }

  /** Muren, poorten of bruggen veranderden: de routes van de zombies (ook die van sluipers) opnieuw uitrekenen. */
  private routesVeranderd(): void {
    this.stroming.veranderd();
    this.sluipStroming.veranderd();
  }

  // ---------------------------------------------------------------- de nachtplanner (sinds 0.34.0, deel B; verborgen)

  /**
   * De verdediging aan elke kant van het kamp, nu: welk deel van die kant achter een muur ligt (lijnen vanaf het vuur
   * naar buiten), en hoeveel schutters (de held en overlevenden) er boven op de muur of een toren staan.
   */
  meetVerdediging(): Verdediging {
    const v = this.vuur;
    const { muurStralen } = instellingen.nachtplan;
    const lengte = this.kamp.bouwgrens + instellingen.muur.dikte;
    const muur = [0, 0, 0, 0];
    if (this.bouw.erZijnMuren) {
      for (const k of KANTEN) {
        let raak = 0;
        for (let i = 0; i < muurStralen; i++) {
          const hoek = hoekVan(k) - Math.PI / 4 + ((i + 0.5) / muurStralen) * (Math.PI / 2);
          if (this.bouw.muurTussen(v.x, v.y, v.x + Math.cos(hoek) * lengte, v.y + Math.sin(hoek) * lengte)) raak++;
        }
        muur[k] = raak / muurStralen;
      }
    }
    const schutters = [0, 0, 0, 0];
    if (this.held.levend && this.held.opMuur) schutters[kantVan(this.held.x - v.x, this.held.y - v.y)]++;
    for (const o of this.overlevenden.lijst) if (o.leven > 0 && o.stand !== 'wacht' && o.opMuur) schutters[kantVan(o.x - v.x, o.y - v.y)]++;
    return { muur, schutters };
  }

  /** Kan er aan deze kant van het kamp een zombie verschijnen (niet aan de overkant van de rivier zonder brug)? */
  private bruikbareKanten(): boolean[] {
    return KANTEN.map((k) => this.zombies.plekAan(k) !== null);
  }

  /** Het plan voor nacht `nacht`, met de verdediging `verdediging` (van de nacht ervoor) en de hoofdkant van toen. */
  private maakPlan(nacht: number, verdediging: Verdediging | null, vorigeHoofd: Kant | null): NachtPlan {
    const n = nachtVan(nacht);
    return maakNachtPlan(
      { nacht, aantal: n.aantal, duur: n.duurSeconden, verdediging, vorigeHoofd, kanten: this.bruikbareKanten() },
      vastToeval(this.planZaad + nacht * 1009),
    );
  }

  /** Er is een plan voor nacht `nacht` (anders komt er nu een, zonder vorige nacht om van te leren). */
  zorgVoorPlan(nacht: number): NachtPlan {
    if (this.nachtplan?.nacht !== nacht) this.nachtplan = this.maakPlan(nacht, null, null);
    return this.nachtplan;
  }

  /** De zon komt op: het plan voor de volgende nacht, met wat deze nacht gemeten is. */
  private planVolgendeNacht(): void {
    const nu = this.nachtplan;
    const vorigeHoofd = nu && nu.nacht === this.nacht ? nu.hoofd : null;
    this.nachtplan = this.maakPlan(this.nacht + 1, this.verdedigingsMeter.uitslag(), vorigeHoofd);
    this.verdedigingsMeter.wis();
  }

  /**
   * Testmenu (deel B): een afleiding. Nu een grote groep van de hoofdkant van het plan, en kort daarna een paar sluipers
   * van een andere kant. Overdag begint eerst de nacht. Geeft false als het niet kan.
   */
  stuurAfleiding(): boolean {
    if (this.fase === 'dag') this.startNacht();
    if (this.fase !== 'nacht' || this.over) return false;
    const p = instellingen.nachtplan;
    const plan = this.zorgVoorPlan(this.nacht);
    const kanten = this.bruikbareKanten();
    const anderen = KANTEN.filter((k) => k !== plan.hoofd && kanten[k]);
    const nu = this.zombies.klok;
    const groot = Math.max(10, Math.round(nachtVan(this.nacht).aantal * p.groepDeel));
    this.zombies.voegGroepToe({ kant: plan.hoofd, aantal: groot, na: nu, sluip: false });
    const [min, max] = p.sluipers;
    const sluipers = min + Math.floor(Math.random() * (max - min + 1));
    const kant = anderen.length > 0 ? anderen[Math.floor(Math.random() * anderen.length)] : plan.hoofd;
    this.zombies.voegGroepToe({ kant, aantal: sluipers, na: nu + p.sluipNaSeconden, sluip: true });
    this.zombiesOver += groot + sluipers;
    return true;
  }

  /**
   * Testmenu (sinds 0.37.0, deel E): één renner, kolos of de baas erbij, zo sterk als in deze nacht. Overdag begint eerst
   * de nacht (zoals bij "Stuur een afleiding"). Hij is gemeld (een groene pijl), zodat je hem snel vindt.
   */
  stuurSoort(naam: ZombieNaam): boolean {
    if (this.fase === 'dag') this.startNacht();
    if (this.fase !== 'nacht' || this.over) return false;
    const deel = losDeel(nachtVan(this.nacht), naam);
    if (naam === 'baas') {
      this.zombies.laatBaasVerschijnen(deel);
    } else {
      const z = this.zombies.laatVerschijnen(Infinity, undefined, false, -1, deel);
      if (!z) return false;
      z.gemeld = true;
    }
    this.zombiesOver++;
    return true;
  }

  /** "Start de nacht" (of de dag is om): het wordt donker en de volgende golf komt. De held blijft waar hij is. */
  startNacht(): void {
    if (this.fase !== 'dag' || this.over) return;
    // Sinds 0.44.0 springt de klok naar 22:00. Het avondeten slaat niemand over: wie nog niet at (ook als de avond nog
    // niet begonnen was), eet meteen uit de proviand.
    const p = this.proviand.midden;
    const gegeten = this.overlevenden.avondMaalMeteen();
    for (let i = 0; i < gegeten; i++) this.verbruikt(p.x, p.y + 8, { stof: 'eten', aantal: 1 });
    this.beginNacht(this.nacht + 1, false);
  }

  /** Testmenu: munten erbij. */
  muntenErbij(aantal: number): void {
    this.muntenTotaal += aantal;
  }

  /** Testmenu: lichamen rond de held neerleggen, om looten te testen. Alleen overdag; geeft false als het niet kan. */
  lichamenNeerleggen(aantal: number): boolean {
    if (this.fase !== 'dag' || this.over) return false;
    const { breedte, hoogte } = kaartMaat;
    for (let i = 0; i < aantal; i++) {
      const hoek = Math.random() * Math.PI * 2;
      const afstand = Phaser.Math.Between(70, 220);
      const x = Phaser.Math.Clamp(this.held.x + Math.cos(hoek) * afstand, 40, breedte - 40);
      const y = Phaser.Math.Clamp(this.held.y + Math.sin(hoek) * afstand, 40, hoogte - 40);
      this.lichamen.leg(x, y, Math.random() * Math.PI * 2, 'loper', this.kogelsInLichaam(instellingen.nachten[0].golf[0].leven), Math.random() < instellingen.eten.testKans ? 1 : 0, this.lappenInLichaam());
    }
    return true;
  }

  /** Testmenu: kogels erbij. */
  kogelsErbij(aantal: number): void {
    this.held.pakKogels(aantal);
  }

  /**
   * De gedeelde manier van doel kiezen voor overlevenden (B8): de dichtstbijzijnde zombie binnen bereik. Op de grond
   * niet over of door een muur (dezelfde regel als de held); op de muur wel.
   */
  zombieInZicht(x: number, y: number, bereik: number, boven: boolean, keuze: DoelKeuze = 'dichtst'): Zombie | null {
    // Vanaf een heuvel verder (verborgen, sinds 0.26.0), op een muurtoren ook (0.29.0); nooit door een berg.
    bereik *= this.bouw.reikFactor(x, y, boven);
    const mag = boven || (!this.bouw.erZijnMuren && !this.erZijnGebouwen) ? (z: Zombie) => !landschap.bergTussen(x, y, z.x, z.y) : (z: Zombie) => this.vrijeLijn(x, y, z.x, z.y);
    // (Welke eerst: een instructie van de commandeur, sinds 0.36.0; anders de dichtstbijzijnde.)
    return this.zombies.besteDoel(x, y, bereik, keuze, mag);
  }

  /** Zijn er tenten of gebouwen waar kogels in blijven steken (sinds 0.23.0)? (De eigen tent en proviand zijn er altijd.) */
  private get erZijnGebouwen(): boolean {
    return this.tenten.lijst.length > 0 || this.proviand.vast.length > 0 || this.bouw.vast.length > 0;
  }

  /** Kan een kogel van (ax, ay) naar (bx, by): geen muur, tent of gebouw ertussen? */
  vrijeLijn(ax: number, ay: number, bx: number, by: number): boolean {
    return !this.bouw.muurTussen(ax, ay, bx, by) && !this.kogels.gebouwen?.gebouwTussen(ax, ay, bx, by) && !landschap.bergTussen(ax, ay, bx, by);
  }

  /**
   * Zelf sturen (sinds 0.18.0): de gekozen overlevende naar de plek op de muur waar de speler tikte. Geeft false als
   * daar geen muur is (of hij er niet kan komen).
   */
  stuurMens(o: Overlevende, plek: { x: number; y: number }): boolean {
    const stuk = this.bouw.stukOnder(plek, instellingen.muur.dikte / 2 + 10);
    return !!stuk && stuk.af && this.overlevenden.stuurNaar(o, stuk);
  }

  /**
   * Testmenu (sinds 0.17.0): een tent met twee overlevenden erbij, op een vrije plek rond het vuur (niet op een
   * boom, een bouwwerk of een andere tent). Geeft false als er geen plek meer is.
   */
  overlevendenErbij(): boolean {
    const tent = this.testTent();
    if (!tent) return false;
    this.overlevenden.testErbij(tent);
    return true;
  }

  /** Testmenu: een nieuwe (lege) tent op een vrije plek rond het vuur, of null als er geen plek meer is. */
  private testTent(): Tent | null {
    const v = this.vuur;
    for (let straal = 130; straal < 700; straal += 45) {
      const stappen = Math.round((Math.PI * 2 * straal) / 90);
      for (let i = 0; i < stappen; i++) {
        const hoek = (i / stappen) * Math.PI * 2 + straal;
        const x = v.x + Math.cos(hoek) * straal;
        const y = v.y + Math.sin(hoek) * straal;
        if (this.bos.boomBij(x, y, 70) || this.bouw.bezet(x, y, 70)) continue;
        if (!landschap.bereikbaar(x, y) || landschap.raaktHard(x, y, 80)) continue;
        if (this.tenten.lijst.some((t) => Math.hypot(t.x - x, t.y - y) < 110)) continue;
        const p = this.proviand.midden;
        if (Math.hypot(p.x - x, p.y - y) < 90) continue;
        return this.tenten.nieuw(x, y, hoek + Math.PI);
      }
    }
    return null;
  }

  /**
   * Testmenu (sinds 0.47.0, deel G): een commandeur loopt (met een gloed) uit het bos naar het vuur, ook 's nachts. Is er
   * geen vrije slaapplek, dan komt er eerst een lege tent bij, zodat je hem meteen kunt rekruteren. Geeft false als er
   * bij het vuur geen plek meer is om te wachten.
   */
  stuurCommandeur(): boolean {
    if (!this.overlevenden.vrijePlek && !this.testTent()) return false;
    const n = this.overlevenden.laatVerschijnen(this.vuur, true);
    this.overlevenden.zetBeelden();
    if (n > 0) this.events.emit(OVERLEVENDEN_VERSCHENEN, 1, true);
    return n > 0;
  }

  /** Testmenu (sinds 0.16.0): een kleine, dichte ommuring rond het vuur, meteen af, met trappen aan de binnenkant. */
  ommuringRondVuur(): void {
    this.bouw.testRing(this.vuur.x, this.vuur.y, instellingen.testmenu.ringStraal);
  }

  /**
   * Testmenu (sinds 0.51.0, extra deel C): volle munitiekisten aan de binnenkant van de muren (eerst een ommuring als er
   * nog geen muur is). Geeft hoeveel er staan.
   */
  munitiekisten(): number {
    if (!this.bouw.erZijnMuren) this.ommuringRondVuur();
    return this.bouw.testMunitiekisten(instellingen.testmenu.munitiekisten);
  }

  /** Testmenu (sinds 0.53.0, deel J): vallen in een kring rond het vuur, meteen af. Geeft hoeveel er staan. */
  bouwVallen(): number {
    const n = this.bouw.testVallen(instellingen.testmenu.vallen, instellingen.testmenu.vallenStraal);
    this.bewaarNu();
    return n;
  }

  /**
   * Testmenu (sinds 0.53.0): alle vallen vol. Overdag moeten ze dan meteen leeggemaakt worden (zoals na een nacht).
   * Geeft hoeveel vallen er vol zijn.
   */
  vallenVol(): number {
    const n = this.bouw.vulVallen();
    if (this.fase === 'dag') this.bouw.vallenNaDeNacht();
    this.bewaarNu();
    return n;
  }

  /** Testmenu (sinds 0.51.0): fakkels in de bomen het dichtst bij het vuur, meteen af. Geeft hoeveel er hangen. */
  boomFakkels(): number {
    return this.bouw.testBoomFakkels(this.vuur.x, this.vuur.y, instellingen.testmenu.boomFakkels);
  }

  /** Testmenu (sinds 0.19.0): losse fakkels in een kring rond het kamp, meteen af. */
  fakkelsErbij(): void {
    const { fakkelsAantal, fakkelsStraal } = instellingen.testmenu;
    this.bouw.testFakkels(this.vuur.x, this.vuur.y, fakkelsStraal, fakkelsAantal);
  }

  /** Testmenu (sinds 0.21.0): een pistool in de wapenkamer; is er nog geen, dan eerst een wapenkamer (meteen af). */
  geefPistool(): void {
    const v = this.vuur;
    const wk = this.bouw.wapenkamer ?? (this.bouw.wapenkamerGepland ? null : this.bouw.testGebouw('wapenkamer', { x: v.x, y: v.y - 300 }));
    if (!wk) return;
    this.bouw.legInWapenkamers('pistolen', 1, undefined, wk, true);
    this.events.emit(GEREEDSCHAP, 'pistool', false);
  }

  /** Welke verre plek het testmenu de volgende keer kiest (sinds 0.46.0). */
  private verPlek = 0;

  /**
   * Testmenu (sinds 0.46.0): de held naar een verre plek op de grote kaart (bij het meer, de vijver, de verre bossen),
   * elke keer de volgende; de laatste is weer het vuur. Hij komt op de dichtstbijzijnde plek waar hij kan staan.
   */
  naarVerPlek(): void {
    if (this.held.opMuur) return;
    const vak = instellingen.kaart.vakjeGrootte;
    const plekken: readonly (readonly [number, number])[] = [
      [27, 100], // naast het meer (linksonder)
      [37, 12], //  bij de vijver (boven)
      [10, 12], //  het verre bos linksboven
      [12, 108], // het verre bos linksonder
      [60, 60], //  weer bij het vuur
    ];
    const [vx, vy] = plekken[this.verPlek % plekken.length];
    this.verPlek++;
    const doel = vrijePlekBij(vx * vak, vy * vak, this.held.straal + 8) ?? { x: this.vuur.x + 60, y: this.vuur.y };
    this.held.x = doel.x;
    this.held.y = doel.y;
    this.cameras.main.centerOn(doel.x, doel.y);
  }

  /** Testmenu (sinds 0.26.0): de held naar de oever van de rivier, het dichtst bij het vuur. */
  naarRivier(): void {
    if (this.held.opMuur) return;
    const v = this.vuur;
    // Naar rechts lopen tot het water begint, en daar een stap terug.
    let x = v.x;
    while (x < kaartMaat.breedte && !landschap.hard(x + this.held.straal + 6, v.y)) x += 8;
    this.held.x = x;
    this.held.y = v.y;
    this.cameras.main.centerOn(x, v.y);
  }

  /** Testmenu (sinds 0.29.0): twee muurtorens op de muur (eerst een ommuring als er geen muur is) en een uitkijktoren. */
  bouwTorens(): number {
    return this.bouw.testTorens(this.vuur.x, this.vuur.y);
  }

  /**
   * Een tik op een uitkijktoren (sinds 0.29.0): even zien hoe ver hij kijkt (vanaf een heuvel verder). Een cirkel die
   * na een paar seconden vervaagt. Wachters die er 's nachts zombies mee spotten, komen later (deel F).
   * Sinds 0.55.0 een plaatje dat één keer getekend wordt (en weer weggaat als het vervaagd is); eerst rekende Phaser de
   * cirkel elk beeld opnieuw uit.
   */
  toonZicht(b: { x: number; y: number }): void {
    const straal = this.bouw.zichtVan(b);
    if (this.zichtCirkel) {
      this.tweens.killTweensOf(this.zichtCirkel);
      this.zichtCirkel.destroy();
    }
    const kleur = palet.gloed;
    // Een even dikke rand op het scherm, ook als je ver uitzoomt.
    const dikte = 2.5 / Math.max(0.2, this.cameras.main.zoom);
    const beeld = cirkelPlaatje(this, b.x, b.y, straal, { kleur, alpha: 0.07 }, { kleur, alpha: 0.85, dikte }, instellingen.uitkijktoren.zichtPlaatje).setDepth(DIEPTE.sfeer + 1);
    this.zichtCirkel = beeld;
    this.tweens.add({
      targets: beeld,
      alpha: 0,
      delay: instellingen.uitkijktoren.zichtTonen * 1000,
      duration: 600,
      onComplete: () => {
        beeld.destroy();
        if (this.zichtCirkel === beeld) this.zichtCirkel = null;
      },
    });
  }

  /** Testmenu (sinds 0.21.0): een houthakkershut, werkplaats, barak en verzamelpost bij het kamp, meteen af. */
  bouwTaakgebouwen(): void {
    const v = this.vuur;
    const r = instellingen.testmenu.taakgebouwenAfstand;
    // (De steengroeve, sinds 0.49.0, staat bij de rotsen: die heeft een eigen knop.)
    TAAK_SOORTEN.filter((s) => s !== 'steengroeve').forEach((soort, i) => {
      const hoek = Math.PI / 4 + (i * Math.PI) / 2;
      this.bouw.testGebouw(soort, { x: v.x + Math.cos(hoek) * r, y: v.y + Math.sin(hoek) * r });
    });
  }

  // ---------------------------------------------------------------- testmenu deel I (sinds 0.49.0)

  /** Testmenu: een steengroeve bij de rots die het dichtst bij het vuur ligt, meteen af. */
  bouwSteengroeve(): Bouwwerk | null {
    let rots: Rots | null = null;
    for (const r of this.rotsen.lijst) if (!rots || Math.hypot(r.x - this.vuur.x, r.y - this.vuur.y) < Math.hypot(rots.x - this.vuur.x, rots.y - this.vuur.y)) rots = r;
    if (!rots) return null;
    // Een stukje van de rots af, naar het vuur toe.
    const d = Math.hypot(this.vuur.x - rots.x, this.vuur.y - rots.y) || 1;
    const a = Math.min(d / 2, 130);
    return this.bouw.testGebouw('steengroeve', { x: rots.x + ((this.vuur.x - rots.x) / d) * a, y: rots.y + ((this.vuur.y - rots.y) / d) * a });
  }

  /** Testmenu: het kamp een niveau hoger (je woning naast het vuur, of een niveau hoger), meteen af. */
  kampNiveauHoger(): Bouwwerk | null {
    return this.bouw.testWoning({ x: this.vuur.x, y: this.vuur.y + 150 });
  }

  /** Testmenu: een rechte weg vanaf het vuur naar rechts (tot vlak bij de bouwgrens), meteen af. Geeft het aantal stukken. */
  bouwWeg(): number {
    const v = this.vuur;
    const begin = instellingen.kampvuur.botsStraal + instellingen.straat.breedte;
    const eind = this.kamp.bouwgrens - instellingen.straat.breedte;
    return this.bouw.testStraat({ x: v.x + begin, y: v.y + 40 }, { x: v.x + eind, y: v.y + 40 });
  }

  // ---------------------------------------------------------------- testmenu extra deel B (sinds 0.50.0)

  /** Testmenu: een schep in de voorraad (de kist of een wapenkamer): een bouwer haalt hem om te graven. */
  geefSchep(): void {
    verzameling.voegToe('schep', 'gewoon');
    this.legInVoorraad({ naam: 'schep', zeld: 'gewoon' });
  }

  /** Testmenu: een rechte gracht onder het vuur langs, meteen uitgegraven. Geeft het aantal stukken. */
  bouwGracht(): number {
    const v = this.vuur;
    const { grachtAfstand, grachtLengte } = instellingen.testmenu;
    return this.bouw.testGracht({ x: v.x - grachtLengte / 2, y: v.y + grachtAfstand }, { x: v.x + grachtLengte / 2, y: v.y + grachtAfstand });
  }

  /**
   * Testmenu: een gracht van vlak bij het vuur naar het dichtstbijzijnde water (binnen de bouwgrens), meteen af: hij
   * loopt vol en wordt een kanaal. Geeft het aantal stukken (0 als er geen water in de buurt is).
   */
  bouwKanaal(): number {
    const v = this.vuur;
    const begin = instellingen.testmenu.kanaalBegin;
    let beste: { ux: number; uy: number; r: number } | null = null;
    for (let i = 0; i < 32; i++) {
      const ux = Math.cos((i / 32) * Math.PI * 2);
      const uy = Math.sin((i / 32) * Math.PI * 2);
      for (let r = begin; r < this.kamp.bouwgrens; r += 8) {
        const soort = landschap.op(v.x + ux * r, v.y + uy * r);
        if (soort === BERG) break;
        if (soort === RIVIER) {
          if (!beste || r < beste.r) beste = { ux, uy, r };
          break;
        }
      }
    }
    if (!beste) return 0;
    const { ux, uy, r } = beste;
    return this.bouw.testGracht({ x: v.x + ux * begin, y: v.y + uy * begin }, { x: v.x + ux * (r + 6), y: v.y + uy * (r + 6) });
  }

  /** Testmenu: een tunnel door het dichtstbijzijnde smalle stuk berg, meteen af. Geeft het aantal stukken (0: geen plek). */
  bouwTunnel(): number {
    const plek = this.bouw.tunnelPlek();
    return plek ? this.bouw.testTunnel(plek.a, plek.b) : 0;
  }

  /** Testmenu: alle houten muurtorens meteen van steen. Geeft hoeveel. */
  torensSteen(): number {
    return this.bouw.testTorensSteen();
  }

  /** Game over en "Opnieuw": alles terug naar nacht 1 met de startmunten en startkogels. */
  opnieuw(): void {
    this.over = false;
    this.munten.ruimOp();
    this.lichamen.ruimOp();
    this.muntenTotaal = instellingen.start.munten;
    this.schrootInOpslag = 0;
    this.held.schroot = 0;
    this.alarmNacht = 0;
    // De nachtplanner (sinds 0.34.0): opnieuw beginnen, met een nieuw toeval.
    this.nachtplan = null;
    this.verkenDag = 0;
    this.verkenRij.length = 0;
    this.overlevenden.bevelen = standaardBevelen();
    this.planZaad = Math.floor(Math.random() * 1e9);
    this.verdedigingsMeter.wis();
    this.bijlGehad = false;
    this.eersteBijlNacht = 0;
    this.tweedeBijl = false;
    this.lantaarnGehad = false;
    this.hamerGehad = false;
    this.houweelGehad = false;
    this.zelfGepakt.clear();
    this.held.kogels = instellingen.start.kogels;
    this.held.beginOpnieuw();
    // Game over: ervaringspunten en verbeteringen voorlopig terug naar nul (besluit 10: alleen kaarten blijven).
    this.ervaring.nulZetten();
    this.vuur.herstel();
    // De kaart weer zoals aan het begin: alle bomen terug, geen stammen op de grond.
    this.bos.herstel();
    this.stammen.ruimOp();
    this.rotsen.ruimOp();
    this.bessen.allesVol();
    // Alle bouwwerken en bouwtekeningen weg.
    this.stopBouwen();
    this.bouw.ruimOp();
    this.muurloop.ruimOp();
    // De eigen tent blijft staan, en de proviandkist ook, leeg (besluit 15). Overlevenden zijn weg.
    this.overlevenden.ruimOp();
    this.tenten.ruimOp();
    this.proviand.ruimOp();
    // De kist bij de tent blijft staan, leeg (sinds 0.41.0, zoals de proviandkist).
    this.kist.ruimOp();
    this.kist.zetBijTent(this.tenten.lijst[0].draai);
    this.herstellen.ruimOp();
    // De handelaar (sinds 0.48.0) is weg.
    this.handelaar.weg();
    eet(this.heldHonger);
    this.held.zetHongerBalk(1);
    this.stopOppakken();
    this.beginNacht(1, true);
    this.vervolgTutorial();
    this.events.emit(OPNIEUW_BEGONNEN);
  }

  /** Testmenu: de tijd is om, dus meteen zonsopgang (de zombies die er nog zijn, vluchten). */
  nachtKlaar(): void {
    if (this.fase !== 'nacht' || this.over) return;
    this.nachtKlok = nachtVan(this.nacht).duurSeconden;
  }

  /** Testmenu: meteen naar nacht `nummer` (vuur weer vol, munten blijven). */
  springNaarNacht(nummer: number): void {
    if (this.over) return;
    this.munten.allesNaarTeller(this.muntGepakt);
    this.vuur.herstel();
    this.beginNacht(nummer, true);
  }

  /**
   * Testmenu (B7): meteen naar de ochtend van dag `nummer`. Is er nog geen tent met slaapplekken, dan staat er een
   * (af) naast het kamp. De overlevenden verschijnen meteen.
   */
  springNaarDag(nummer: number): void {
    if (this.over) return;
    if (!this.tenten.lijst.some((t) => !t.eigen)) {
      const plek = this.bouw.beginPlekGebouw('tent', { x: this.vuur.x + 150, y: this.vuur.y + 90 });
      const v = instellingen.kaart.vakjeGrootte;
      this.tenten.nieuw(plek.gx * v, plek.gy * v, 0);
    }
    this.springNaarNacht(nummer);
    this.zombies.ruimOp();
    this.zonOp();
    this.naarDag();
    this.dagKlok = instellingen.overlevenden.verschijnSeconden;
  }

  /** Testmenu: er komen er een paar extra bij (uit de golf van deze nacht). */
  extraZombies(aantal: number, zwaar = false): void {
    // De zware test mag boven het gewone maximum uit (om de snelheid te controleren).
    const max = zwaar ? Math.max(instellingen.zombies.maxTegelijk, instellingen.testmenu.zwareTest) : undefined;
    for (let i = 0; i < aantal; i++) if (!this.zombies.laatVerschijnen(max)) break;
  }

  /** Testmenu: een paar seconden laten zien waar zombies (deze nacht) kunnen verschijnen. */
  toonVerschijnplekken(): void {
    const { verschijnplekken, verschijnplekkenSeconden, verschijnplekkenZoom } = instellingen.testmenu;
    // Ver uitzoomen (verder dan normaal mag), zodat je ze ziet; daarna terug naar je eigen zoom (niet onthouden).
    const eigenZoom = this.zoom;
    this.zoom = verschijnplekkenZoom;
    this.schik();
    // Volgens het plan van (de komende) nacht (sinds 0.34.0): vooral aan de hoofdkant.
    const plan = this.zorgVoorPlan(this.fase === 'nacht' ? this.nacht : this.nacht + 1);
    for (let i = 0; i < verschijnplekken; i++) {
      const { x, y } = this.zombies.verschijnPlek(gewogen(KANTEN, plan.verdeling, Math.random()));
      const teken = uiterlijk.verschijnplek(this).setPosition(x, y).setDepth(DIEPTE.heldBalk).setScale(0.5 / verschijnplekkenZoom);
      this.tweens.add({ targets: teken, alpha: 0, delay: verschijnplekkenSeconden * 1000, duration: 600, onComplete: () => teken.destroy() });
    }
    this.time.delayedCall(verschijnplekkenSeconden * 1000 + 600, () => {
      this.zoom = eigenZoom;
      this.schik();
    });
  }

  /** Testmenu: het vuur heeft nog maar een klein beetje leven. */
  vuurBijnaOp(procent: number): void {
    if (this.vuur.brandt) this.vuur.zetLeven(Math.max(1, (this.vuur.max * procent) / 100));
  }

  /** Testmenu: de held heeft nog maar een klein beetje leven. */
  heldBijnaDood(procent: number): void {
    if (this.held.levend) {
      this.held.zetLeven(Math.max(1, (this.held.max * procent) / 100));
    }
  }

  /** Een nacht beginnen: geen zombies, het wordt donker, de golf van deze nacht. Met `heldTerug` staat de held weer naast het vuur. */
  private beginNacht(nummer: number, heldTerug: boolean): void {
    // 's Nachts kun je niet bouwen (de tekeningen blijven staan).
    this.stopBouwen();
    this.nacht = nummer;
    this.fase = 'nacht';
    this.nachtKlok = 0;
    this.avondBegonnen = false;
    this.ochtendKlok = 0;
    this.verslagen = 0;
    this.zombies.ruimOp();
    // Lichamen die overdag niet doorzocht zijn, verdwijnen als de nieuwe nacht begint (een neergelegd bundeltje niet).
    this.lichamen.ruimOp(true);
    this.kogels.ruimOp();
    this.snippers.ruimOp();
    if (heldTerug || !this.held.levend) {
      this.held.zetTerug();
      this.volgHeld();
      this.cameras.main.centerOn(this.held.x, this.held.y);
    }
    this.schuifSfeer(1);
    // Alle poorten dicht (sinds 0.26.4 altijd; ze gaan even open voor wie erdoor wil).
    this.bouw.sluitPoorten();
    // Het plan van deze nacht (de nachtplanner, sinds 0.34.0): gemaakt bij zonsopgang. Opnieuw meten vanaf nu.
    const plan = this.zorgVoorPlan(nummer);
    this.verdedigingsMeter.wis();
    this.meetKlok = 1;
    // De golf met alle soorten (sinds 0.37.0: vanaf latere nachten ook renners en kolossen), en elke 10e nacht de baas.
    const nacht = nachtVan(nummer);
    const baas = baasVan(nacht, nummer);
    this.zombies.startNacht({ ...nacht, golf: golfVan(nacht, nummer) }, plan, baas);
    // Het eten van deze nacht (verborgen, sinds 0.12.1): verdeeld over de zombies die komen.
    const { perPersoon, spreiding } = instellingen.eten;
    this.etenOver = Math.floor(this.mensen * perPersoon + Math.random() * spreiding);
    this.zombiesOver = nacht.aantal + (baas ? 1 : 0);
    // Overlevenden (B7): wie nog wacht, gaat weg; wie vandaag niet at, heeft honger.
    const honger = this.overlevenden.nieuweNacht();
    this.events.emit(NACHT_BEGONNEN, nummer);
    if (honger > 0 && !heldTerug) this.events.emit(OVERLEVENDEN_HONGER, honger);
    // Wat de overlevenden vandaag vonden (sinds 0.30.0): één overzicht, geen melding per vondst.
    const vondst = this.overlevenden.taken?.neemVandaag();
    if (vondst && heeftVondst(vondst) && !heldTerug) this.events.emit(DAG_VONDST, vondst);
    geluid.speel('nacht');
    this.bewaarNu();
  }

  // ---------------------------------------------------------------- opslaan en verder spelen (sinds 0.25.0)

  /**
   * Het spel nu bewaren (op dit toestel), als dat mag. Bij het begin van elke dag en nacht, bij pauze, als de app naar
   * de achtergrond gaat en als de pagina dicht gaat. Geeft false als er niet bewaard is.
   */
  bewaarNu(): boolean {
    if (!this.magBewaren || this.over || !this.held) return false;
    const begin = performance.now();
    const gelukt = schrijfOpslag(this.maakOpslag());
    this.bewaarTijd = performance.now() - begin;
    return gelukt;
  }

  /** De hele spelstand als gewone gegevens. */
  maakOpslag(): Opgeslagen {
    const h = this.held;
    return {
      versie: OPSLAG_VERSIE,
      spelVersie: versie,
      kaart: landschap.sleutel,
      tijd: Date.now(),
      nacht: this.nacht,
      fase: this.fase,
      dagKlok: Math.round(this.dagKlok * 10) / 10,
      verschenenVandaag: this.verschenenVandaag,
      // Sinds 0.48.0: de dag waarop het testmenu de handelaar stuurde (de gewone dagen volgen uit de regels).
      handelaarDag: this.handelaar.extraDag || undefined,
      munten: this.muntenTotaal,
      schroot: this.schrootInOpslag || undefined,
      alarmNacht: this.alarmNacht || undefined,
      snelheid: this.snelheid === 2 ? 2 : undefined,
      nachtplan: this.nachtplan ?? undefined,
      planZaad: this.planZaad,
      verkenDag: this.verkenDag || undefined,
      bevelen: this.overlevenden.bevelen,
      bijlGehad: this.bijlGehad,
      eersteBijlNacht: this.eersteBijlNacht,
      tweedeBijl: this.tweedeBijl,
      lantaarnGehad: this.lantaarnGehad,
      gedaan: [...this.gedaan],
      tutorial: this.tutorial.bewaar(),
      vuur: this.vuur.leven,
      held: {
        x: Math.round(h.x), y: Math.round(h.y), leven: h.leven, kogels: h.kogels, spullen: [...h.spullen], gekozen: h.gekozen,
        draagt: h.draagt, eten: h.eten, etenMee: h.etenMee, kogelsMee: h.kogelsMee, bijlenMee: h.bijlenMee, pistolenMee: h.pistolenMee, radiosMee: h.radiosMee,
        lappen: h.lappen, steen: h.steen, schroot: h.schroot || undefined,
        zeld: { ...h.zeld }, lantaarn: h.lantaarn,
        // Sinds 0.41.0: zijn vuurwapen (pistool of sniper) en de andere vakjes.
        vuurwapen: h.vuurwapenNaam, uit: { ...h.uit },
      },
      kist: this.kist.bewaar(),
      hamerGehad: this.hamerGehad || undefined,
      houweelGehad: this.houweelGehad || undefined,
      honger: { balk: this.heldHonger.balk, leeg: this.heldHonger.leeg },
      ervaring: { xp: this.ervaring.xp, punten: this.ervaring.punten, niveau: { ...this.ervaring.niveau } },
      bomen: this.bos.bewaar(),
      aantalBomen: this.bos.bomen.length,
      stammen: this.stammen.bewaar(),
      rotsen: this.rotsen.bewaar(),
      bessen: this.bessen.bewaar(),
      lichamen: this.lichamen.bewaar(this.fase === 'nacht'),
      tenten: this.tenten.bewaar(),
      proviand: this.proviand.bewaar(),
      bouw: this.bouw.bewaar(),
      overlevenden: this.overlevenden.bewaar(this.tenten.alle, this.bouw.lijst),
      naamTeller: this.overlevenden.volgendeNaam,
    };
  }

  /**
   * Verder spelen: alles terug zoals het bewaard is. 's Nachts begint de nacht opnieuw (de zombies komen weer vanaf
   * het begin, met de voorraden van het moment van bewaren). Gaat er iets mis, dan gooit dit een fout: de HUD begint
   * dan een nieuw spel (het spel blijft nooit hangen).
   */
  laadOpslag(d: Opgeslagen): void {
    // Eerst alles leeg, zoals bij "Opnieuw" (maar zonder een nieuwe nacht te beginnen).
    this.over = false;
    this.stopBouwen();
    this.stopOppakken();
    this.lootDoel = null;
    this.rekruteerDoel = null;
    this.zombies.ruimOp();
    this.kogels.ruimOp();
    this.snippers.ruimOp();
    this.munten.ruimOp();
    this.lichamen.ruimOp();
    this.herstellen.ruimOp();
    this.overlevenden.ruimOp();
    this.bouw.ruimOp();
    this.muurloop.ruimOp();
    // Kaart, kamp en voorraden.
    this.nacht = Math.max(1, Math.floor(d.nacht));
    this.bouw.sluitPoorten();
    if (d.aantalBomen === this.bos.bomen.length) this.bos.laad(d.bomen);
    else this.bos.herstel();
    this.stammen.laad(d.stammen);
    this.rotsen.laad(d.rotsen);
    this.bessen.laad(d.bessen);
    this.vuur.zetLeven(Math.max(1, d.vuur));
    const tenten = this.tenten.laad(d.tenten);
    this.proviand.laad(d.proviand);
    this.bouw.laad(d.bouw);
    // (Sinds 0.54.0: een kapotte tent heeft altijd een tekening op zijn plek; ontbreekt die, dan komt hij er weer.)
    for (const t of this.tenten.kapot) if (!this.bouw.tentTekeningOp(t.x, t.y)) this.bouw.tekenOpnieuw(t.hut ? 'hut' : 'tent', t.draai);
    for (const t of this.tenten.lijst) if (t.leven < t.max) this.herstellen.markeer(t);
    if (this.proviand.heel.leven < this.proviand.heel.max) this.herstellen.markeer(this.proviand);
    this.muntenTotaal = d.munten;
    // (Sinds 0.42.0 is dit het schroot in de opslag; in een ouder spel was het de teller: dat komt ook in de opslag.)
    this.schrootInOpslag = typeof d.schroot === 'number' ? Math.max(0, d.schroot) : 0;
    this.alarmNacht = typeof d.alarmNacht === 'number' ? d.alarmNacht : 0;
    // De snelheid (sinds 0.40.0): uit het opgeslagen spel; een ouder spel houdt wat op dit toestel gekozen is.
    if (d.snelheid === 2 || d.snelheid === 1) this.zetSnelheid(d.snelheid);
    // De nachtplanner (sinds 0.34.0): een spel uit 0.33.x heeft nog geen plan (dan komt er vanzelf een bij de nacht).
    this.nachtplan = isNachtPlan(d.nachtplan) ? d.nachtplan : null;
    if (typeof d.planZaad === 'number' && Number.isFinite(d.planZaad)) this.planZaad = d.planZaad;
    this.verdedigingsMeter.wis();
    // Verkenners (sinds 0.35.0): op welke dag ze al gemeld hebben.
    this.verkenDag = typeof d.verkenDag === 'number' ? d.verkenDag : 0;
    // De instructies van de commandeur (sinds 0.36.0).
    this.overlevenden.bevelen = isBevelen(d.bevelen) ? { ...d.bevelen } : standaardBevelen();
    this.verkenRij.length = 0;
    this.bijlGehad = d.bijlGehad;
    this.eersteBijlNacht = d.eersteBijlNacht;
    this.tweedeBijl = d.tweedeBijl;
    this.lantaarnGehad = d.lantaarnGehad ?? false;
    this.gedaan.clear();
    for (const g of d.gedaan) this.gedaan.add(g);
    // De tutorial (sinds 0.45.0): waar hij was. Een ouder spel heeft er geen: dan staat hij uit.
    this.tutorial.laad(d.tutorial);
    this.tutTel = nieuweTutTel();
    this.tutKlok = 0;
    this.tutorialDoel = null;
    // De held: spullen, voorraad, ervaring, honger en leven.
    const h = this.held;
    h.beginOpnieuw();
    const bekend = d.held.spullen.filter((n): n is WapenNaam => n in wapens);
    if (bekend.length > 0) h.spullen.splice(0, h.spullen.length, ...bekend);
    h.gekozen = h.heeft(d.held.gekozen as WapenNaam) ? (d.held.gekozen as WapenNaam) : h.spullen[0];
    h.kogels = d.held.kogels;
    h.draagt = d.held.draagt;
    h.eten = d.held.eten;
    h.etenMee = d.held.etenMee;
    h.kogelsMee = d.held.kogelsMee;
    h.bijlenMee = d.held.bijlenMee;
    h.pistolenMee = d.held.pistolenMee;
    h.radiosMee = d.held.radiosMee ?? 0;
    // (Een spel van voor 0.58.0 had de lappen voor de opslag apart; nu is het één getal.)
    h.lappen = d.held.lappen + (d.held.lappenMee ?? 0);
    h.schroot = typeof d.held.schroot === 'number' ? Math.max(0, d.held.schroot) : 0;
    h.steen = d.held.steen ?? 0;
    // Sinds 0.30.0: de zeldzaamheid van zijn spullen en zijn lantaarn (een ouder spel: alles gewoon, geen lantaarn).
    for (const naam of Object.keys(h.zeld) as WapenNaam[]) h.zeld[naam] = leesZeld(d.held.zeld?.[naam]);
    // (Sinds 0.41.0 is het mes er ook in kleuren; ouder spel: wit.)
    h.zetLantaarn(d.held.lantaarn ? leesZeld(d.held.lantaarn) : null);
    // Sinds 0.41.0: zijn vuurwapen en de andere vakjes, en de kist (ontbreken in oudere spellen).
    h.vuurwapenNaam = d.held.vuurwapen === 'sniper' ? 'sniper' : 'pistool';
    for (const k of Object.keys(h.uit) as (keyof typeof h.uit)[]) h.uit[k] = d.held.uit?.[k] ? leesZeld(d.held.uit[k]) : null;
    this.kist.laad(d.kist);
    this.kist.zetBijTent(this.tenten.lijst[0].draai);
    this.hamerGehad = d.hamerGehad === true;
    this.houweelGehad = d.houweelGehad === true;
    this.zelfGepakt.clear();
    this.ervaring.xp = d.ervaring.xp;
    this.ervaring.punten = d.ervaring.punten;
    for (const soort of Object.keys(this.ervaring.niveau) as Verbetering[]) this.ervaring.niveau[soort] = Math.max(0, Math.floor(d.ervaring.niveau[soort] ?? 0));
    this.pasVerbeteringenToe();
    this.heldHonger.balk = d.honger.balk;
    this.heldHonger.leeg = d.honger.leeg;
    h.zetHonger(heeftHonger(this.heldHonger));
    if (heeftHonger(this.heldHonger)) h.zetHongerDeel(this.heldHonger.leeg / instellingen.honger.heldZwakSeconden);
    h.zetHongerBalk(this.heldHonger.balk);
    h.zetTerug();
    h.x = d.held.x;
    h.y = d.held.y;
    if (d.held.leven > 0) h.zetLeven(d.held.leven);
    this.cameras.main.centerOn(h.x, h.y);
    // De overlevenden (met hun tent en taakgebouw).
    this.overlevenden.laad(d.overlevenden, tenten, this.bouw.lijst, d.naamTeller, d.fase === 'nacht');
    // Dag of nacht.
    if (d.fase === 'nacht') {
      this.beginNacht(this.nacht, false);
      // (Sinds 0.42.0: 's nachts staan alleen neergelegde bundeltjes in het opgeslagen spel.)
      this.lichamen.laad(d.lichamen, true);
      // Ging het alarm al deze nacht (sinds 0.32.0)? Dan is iedereen nog wakker en vecht mee (zonder nieuwe sirene).
      if (this.alarmNacht === this.nacht) this.overlevenden.alarm();
    } else if (d.fase === 'ochtend') {
      // Bewaard tijdens het bord "De zon komt op": meteen de dag in (iedereen gaat eten, zoals elke ochtend).
      this.lichamen.laad(d.lichamen);
      this.fase = 'ochtend';
      this.naarDag();
    } else {
      // Midden op de dag: de dag gaat verder waar hij was (wie al at, eet niet nog eens).
      this.lichamen.laad(d.lichamen);
      this.fase = 'dag';
      this.dagKlok = Math.max(0, d.dagKlok);
      this.verschenenVandaag = d.verschenenVandaag;
      // Al avond (sinds 0.44.0)? Dan zit iedereen weer bij het vuur; wie al at, eet niet nog eens.
      this.avondBegonnen = isAvondTijd(this.dagKlok);
      if (this.avondBegonnen) this.overlevenden.nieuweAvond(false);
      this.tweens.killTweensOf(this);
      this.donker = 0;
      this.events.emit(DAG_BEGONNEN, this.nacht);
    }
    // De handelaar (sinds 0.48.0): hoort hij nu bij het vuur, dan staat hij er meteen.
    this.handelaar.laad(this.fase === 'dag', this.nacht, this.dagKlok, typeof d.handelaarDag === 'number' ? d.handelaarDag : 0);
    this.events.emit(OPNIEUW_BEGONNEN);
    this.magBewaren = true;
  }

  /**
   * De zon komt op: wie nog leeft, vlucht naar de rand (zonder lichaam of buit), en het bord met het verslag
   * van de nacht verschijnt. De lichamen van verslagen zombies blijven liggen.
   */
  private zonOp(): void {
    this.fase = 'ochtend';
    const gevlucht = this.zombies.vlucht();
    // De nachtplanner (sinds 0.34.0): het plan voor de volgende nacht, met wat er deze nacht gemeten is.
    this.planVolgendeNacht();
    this.ochtendKlok = 0;
    this.kogels.ruimOp();
    // Munten die nog liggen (van vroeger, of later van buit) gaan naar de teller.
    this.munten.allesNaarTeller(this.muntGepakt);
    const verslag: NachtVerslag = { nacht: this.nacht, verslagen: this.verslagen, gevlucht };
    this.events.emit(ZON_OP, verslag);
    geluid.speel('dag');
  }

  /** Een munt is bij de held (of bij zonsopgang bij de teller). */
  private readonly muntGepakt = (x: number, y: number): void => {
    this.muntenTotaal++;
    this.events.emit(MUNT_GEPAKT, x, y);
  };

  private volgHeld(): void {
    const naIjlen = instellingen.camera.naIjlen;
    this.cameras.main.startFollow(this.held.beeld, false, naIjlen, naIjlen);
    this.volgtHeld = true;
  }

  /** Ligt de held neer, dan schuift de camera rustig naar het kampvuur. Staat hij op, dan volgt hij de held weer. */
  private stuurCamera(dt: number): void {
    const camera = this.cameras.main;
    if (this.bouwt) return;
    if (this.held.levend) {
      if (!this.volgtHeld) this.volgHeld();
      // Even snel meelopen bij elk aantal beelden per seconde (naIjlen geldt voor 60).
      const mee = 1 - Math.pow(1 - instellingen.camera.naIjlen, dt * 60);
      camera.setLerp(mee, mee);
      return;
    }
    if (this.volgtHeld) {
      camera.stopFollow();
      this.volgtHeld = false;
    }
    // Waar de camera heen moet: even centreren om het doel te weten, dan een stukje die kant op.
    const nuX = camera.scrollX;
    const nuY = camera.scrollY;
    camera.centerOn(this.vuur.x, this.vuur.y);
    const deel = 1 - Math.pow(0.02, dt / instellingen.camera.naarVuurSeconden);
    camera.setScroll(nuX + (camera.scrollX - nuX) * deel, nuY + (camera.scrollY - nuY) * deel);
  }

  /** De camera beslaat het hele canvas en zoomt mee met de scherpte (en met hoe ver de speler heeft gezoomd). */
  private schik(): void {
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setZoom(scherm.scherpte * this.zoom);
  }

  /** Hoe ver ingezoomd (1 = gewone maat, kleiner = verder weg). Knijpen met twee vingers verandert dit. */
  zoom: number = onthoudenZoom();

  /**
   * Zoomen (knijpen): binnen de kleinste en grootste stand uit de instellingen. De stand wordt onthouden op dit toestel
   * (ook in de app op het beginscherm). Lukt onthouden niet (privé-venster, opslag vol), dan gaat het spel gewoon door.
   */
  zetZoom(zoom: number): void {
    const { kleinste, grootste } = instellingen.camera.zoom;
    this.zoom = Phaser.Math.Clamp(zoom, kleinste, grootste);
    this.schik();
    bewaar(ZOOM_SLEUTEL, this.zoom.toFixed(3));
  }
}
