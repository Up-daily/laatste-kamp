// Overlevenden (stap B7): rekruteren, meelopen naar het kamp, slapen in een tent en eten.
// - Naar het vuur (sinds 0.18.0, vervangt "één per vrije slaapplek aan de bosrand"): om de paar nachten
//   (instellingen.overlevenden.elkeNachten, de eerste keer op dag 4) komen er 's ochtends 2 nieuwe overlevenden vanuit
//   het bos naar het kampvuur lopen. Daar gaan ze zitten wachten (hooguit maxWachtend). Ze eten niet mee en vechten
//   niet mee. Na wachtDagen dagen vertrekken ze weer het bos in. Worden ze aangevallen, dan rennen ze weg en komen
//   niet terug.
// - Rekruteren: is er een vrije slaapplek, dan staat de held bij een wachtende bij het vuur en loopt er een balkje vol
//   (zoals looten). Pas dan krijgt hij een slaapplek, en loopt hij zelf naar zijn tent (om andere tenten heen).
// - In het kamp staat hij overdag (en voorlopig ook 's nachts) vóór de ingang van zijn tent. Werk en vechten komen later.
// - Eten (sinds 0.15.0): elke ochtend loopt hij naar de proviand, eet daar, en loopt terug naar zijn tent. Is de
//   proviand leeg, dan gaat hij terug en komt hij later die dag weer zodra er eten is. Sinds 0.44.0 (deel E) eet
//   iedereen om 18:00 (niet meer 's ochtends): zie "De avond" hieronder. Zijn hongerbalk (honger.ts) zakt
//   in ongeveer een dag en een nacht leeg; leeg = honger: hij wordt bleker en na instellingen.honger.sterfSeconden is
//   hij dood. Eten (ook de ochtend erna) redt hem (besluit 15).
// - Het balkje boven zijn hoofd verschijnt pas als de balk onder de helft is.
// - Zuinig (zoals in de haalbaarheidstest): één vast plaatje per overlevende, beslissen een paar keer per seconde
//   (buiten beeld nog minder vaak); alleen lopen gebeurt elk beeld.
// - Samen de nacht door (B8, sinds 0.17.0):
//   - Bij het begin van de nacht krijgt iedereen een post. Zijn er trappen (muren die af zijn), dan gaan ze de muur op:
//     eerst de trap aan de kant waar de meeste zombies vandaan komen (een steekproef van verschijnplekken buiten die
//     muur), dan de volgende trap, enzovoort; meer mensen dan trappen: om en om een paar stukken naast de trap. Zonder
//     trappen blijven ze bij hun tent (bij het vuur en de tenten).
//   - Ze kiezen allemaal op dezelfde manier een doel (zoekZombie, ook gebruikt voor de muurregels: vanaf de grond
//     niet door een muur), een paar keer per seconde. Schieten kost een kogel uit hun eigen voorraadje; is dat op, dan
//     lopen ze naar de wapenkamer en vullen daar aan (sinds 0.18.0; zonder wapenkamer krijgen ze elke nacht 12 en
//     kunnen ze niet aanvullen).
//   - Op de muur raken zombies hen niet (ze slaan op de muur); op de grond wel. Leeg leven = dood, de slaapplek komt
//     vrij. Overdag komt het leven langzaam terug. Gaat het stuk onder hen kapot, dan komen ze binnen op de grond.
//   - 's Ochtends lopen ze via de trap terug naar hun tent en gaan ze eten bij de proviand (zoals in 0.15.0).
// - Op de muur (sinds 0.18.0):
//   - Vanzelf: komen zombies dichtbij of slaan ze op de muur, dan lopen ze over de muur erheen, maar niet verder dan
//     muurMeeloop beeldpunten van hun eigen post. Is het rustig, dan lopen ze terug. Alleen over de muur die ze ook
//     op kwamen (één getrokken muur) en alleen over stukken die af zijn.
//   - Zelf sturen: tik 's nachts op een overlevende (een ring om hem heen) en daarna op een plek op de muur. Hij loopt
//     erheen (over de muur, of via een trap van die muur) en blijft daar tot de ochtend.
// - Taken (sinds 0.21.0, takensysteem deel 1): tik op een taakgebouw om iemand aan te stellen. Een nieuwe taak gaat pas
//   in na zijn volgende slaap (`gepland`). Dag- en nachtritme (vervangt "iedereen vecht 's nachts mee"):
//   - Dagwerkers (houthakker, bouwer, looter) werken overdag (Taken.ts) en slapen 's nachts in hun tent.
//   - Bewakers (barak) slapen overdag in hun tent en verdedigen 's nachts: op de muur als die er is (zoals in B8),
//     anders bij het vuur. Alleen zij schieten.
//   - Wie geen taak heeft, zit overdag vóór zijn tent en slaapt 's nachts. Hij vecht niet.
//   - Iedereen eet om 18:00 bij de proviand (sinds 0.44.0, eerst 's ochtends; zie "De avond" hieronder).
//   - Wie slaapt, is niet te zien (hij ligt in zijn tent) en zombies laten hem met rust.
// - De avond (sinds 0.44.0, deel E): om 18:00 stoppen de dagwerkers. Iedereen in het kamp eet (ook de nachtwerkers, die
//   dan wakker worden: een wachter komt uit zijn toren, een verkenner komt terug van buiten) en gaat daarna rond het vuur
//   zitten: op een bankje (Bankjes.ts), anders aan tafel in de keuken (de uitgebouwde proviand), anders in het gras. Om
//   22:00 gaan de nachtwerkers naar hun post (een verkenner gaat de kaart af) en de rest gaat slapen. Om 06:00 gaan de
//   nachtwerkers slapen. "Start de nacht" eerder: wie nog niet at, eet meteen (avondMaalMeteen).
// - Verkenners (sinds 0.35.0, deel C): één per kant van het kamp (noord, oost, zuid, west), aan te stellen bij de
//   verzamelpost. Een nachttaak: 's nachts is hij buiten de kaart (niet te zien, veilig) en overdag slaapt hij daar
//   (bij zijn uitgang, het verste punt aan zijn kant waar hij kan komen). Om 18:00 komt hij terug om te eten en bij het
//   vuur te zitten (sinds 0.44.0; eerst 's ochtends); om 22:00 gaat hij weer de kaart af. Overdag meldt hij een grote groep die vannacht van zijn kant komt (SpelScene), en
//   's nachts krijgt zo'n groep een groene pijl.

import { wereld } from './draai';
import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { herstart, nieuweVoortgang, volgVoortgang, stuurRichting, type Voortgang } from './vastzitten';
import { nieuweTocht, Overslaan, restWeg, volgTocht, type Tocht } from './onderweg';
import { palet } from '../stijl/palet';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { icoonTextuur } from '../uiterlijk/iconen';
import { bundelPlaatje } from '../uiterlijk/vormen';
import { scherm } from '../scherm';
import type { Bos } from './Bos';
import type { Tent, Tenten } from './Tenten';
import type { Proviand } from './Proviand';
import type { KleineBalk } from '../uiterlijk/uiterlijk';
import { type Hongerbalk, volleBalk, zakHonger, eet, heeftHonger } from './honger';
import type { Muurloop, TrapVorm } from './Muurloop';
import type { Bouwwerk } from './Bouwwerken';
import type { HerstelDoel } from './Herstellen';
import type { Zombie } from '../figuren/Zombie';
import type { Buit, Taken, WerkStap } from './Taken';
import { baanIn, isNachtBaan, isWerkplek, type Baan } from './taaksoort';
import { kiesZit, plekkenOpBank, grasPlek, zitBestaat, zelfdeZit, type Bank, type Zit } from './zitplekken';
import { landschap } from './landschap';
import { werkTempo } from './omroep';
import { maatVan } from './gebouwMaat';
import { teksten } from '../teksten/taal';
import type { BewaardeOverlevende } from './bewaren';
import type { Zeldzaamheid } from '../config/wapens';
import { VOORWERP_NAMEN, type Voorwerp } from './voorwerpen';
import { KLEDING, leesVoorwerp, overlevendeWapen, pantserLeven, schoenenKeer, type Kleding, type VoorraadPlek } from './uitrusting';
import { hoekVan, isKant, KANTEN, kantVan, type Kant } from './nachtplan';
import { BOUW_MODI, LOOT_MODI, leesModus, type BouwModus, type LootModus } from './werkModus';
import { isSpecialiteit, nieuwGespot, standaardBevelen, verdeelBewakers, type Bevelen, type DoelKeuze, type Gespot, type Specialiteit } from './commandeur';

interface Punt {
  x: number;
  y: number;
}

export type OverlevendeStand = 'wacht' | 'loopt' | 'thuis';

/** Wat een wachtende (nog niet gerekruteerde) overlevende doet (sinds 0.18.0). */
export type Buiten = 'komt' | 'zit' | 'vertrekt' | 'vlucht';

/** Een punt op zijn route; `boven` = op de muur (of op de trap). */
interface RoutePunt {
  x: number;
  y: number;
  boven: boolean;
}

/** Springt zijn doel verder dan dit (beeldpunten), dan is het een heel nieuwe tocht (sinds 0.55.0). */
const DOEL_SPRONG = 40;
/** Zo dicht bij een punt van zijn route mag hij al door naar het volgende, als hij daar recht heen kan. */
const PUNT_BIJ = 20;

export interface Overlevende {
  x: number;
  y: number;
  stand: OverlevendeStand;
  /** Zijn tent en zijn plek erin (0 of 1). */
  tent: Tent | null;
  plek: number;
  /** De hongerbalk (sinds 0.15.0). */
  honger: Hongerbalk;
  /** Wil hij (nog) eten? Om 18:00 (sinds 0.44.0; eerst elke ochtend), en als hij honger heeft. */
  wilEten: boolean;
  /**
   * Waar hij heen loopt: zijn slaapplek (zijn tent, of de uitkijktoren van een wachter), de proviand (om te eten), of
   * (een wachter, sinds 0.31.0) een wapenkamer om een radio te halen.
   */
  naar: 'tent' | 'proviand' | 'radio';
  /** Tot de volgende beslissing (seconden). */
  denk: number;
  /** Waar hij heen loopt (alleen bij 'loopt'). */
  doel: Punt;
  beeld: Phaser.GameObjects.Image;
  /** Het lege blikje boven zijn hoofd (honger) en het hongerbalkje. */
  hongerTeken: Phaser.GameObjects.Container;
  /** Leven (sinds 0.17.0) en het balkje dat je ziet als hij gewond is. */
  leven: number;
  max: number;
  levenBalk: KleineBalk;
  /** Zijn eigen voorraadje kogels, en tot wanneer hij weer kan schieten. */
  kogels: number;
  schietKlok: number;
  /**
   * Wat hij 's nachts doet: bij zijn tent, op zijn post (de muur), kogels halen, of (sinds 0.21.0, een bewaker zonder
   * muur) bij het vuur.
   */
  taak: 'thuis' | 'post' | 'kogels' | 'vuur' | 'avond';
  /** 's Avonds (sinds 0.44.0): zijn plek rond het vuur (bankje, keuken of gras), en of hij binnen aan tafel zit. */
  zit: Zit | null;
  inKeuken: boolean;
  /** Zijn post op de muur: via welke trap, en de weg van de trap naar zijn plek (boven). */
  post: { trap: TrapVorm; pad: Punt[]; stuk: Bouwwerk } | null;
  /** De punten waar hij nog langs moet (leeg = gewoon naar `doel`). */
  route: RoutePunt[];
  /** Staat hij op de muur (of op een trap)? */
  opMuur: boolean;
  /** De zombie waar hij op schiet. */
  doelZombie: Zombie | null;
  /** Nog niet gerekruteerd (stand 'wacht'): onderweg naar het vuur, zittend, vertrekkend of vluchtend. */
  buiten: Buiten;
  /** Zoveel dagen wacht hij al bij het vuur. */
  wachtDagen: number;
  /** Door de speler naar een plek op de muur gestuurd (sinds 0.18.0): hij blijft daar tot de ochtend. */
  handmatig: boolean;
  /** Bewaakt deze nacht een muurtoren (sinds 0.29.0): hij blijft op de toren staan (niet meelopen). */
  toren: Bouwwerk | null;
  /** Op de grond om een muur heen, door een open poort (sinds 0.18.1): de punten die hij nog langs moet. */
  omMuur: Punt[] | null;
  /** Gaat die route door een smal gat (sinds 0.55.0), en bij welke stand van het looprooster is hij gemaakt? */
  routeKrap: boolean;
  loopVersie: number;
  /** Wanneer hij weer kijkt of er een muur tussen hem en zijn doel staat, en voor welk doel hij keek. */
  muurKlok: number;
  muurDoel: Punt;
  /** Hij kan niet bij zijn doel komen (sinds 0.26.4): dan blijft hij staan en kijkt af en toe opnieuw. */
  geenWeg: boolean;
  // Taken (sinds 0.21.0).
  /** Zijn naam (op het aanstel-bord). */
  naam: string;
  /** Het taakgebouw waar hij nu werkt (null: geen taak). */
  werkGebouw: Bouwwerk | null;
  /** Een nieuwe taak die pas na zijn volgende slaap ingaat (undefined: geen wissel; null: geen taak meer). */
  gepland: Bouwwerk | null | undefined;
  /**
   * Verkenner (sinds 0.35.0): de kant die hij verkent (null: geen verkenner; dan kan hij een werkGebouw hebben, anders
   * nooit), en een wissel die na zijn slaap ingaat (undefined: geen wissel; null: geen verkenner meer).
   */
  verkent: Kant | null;
  geplandKant: Kant | null | undefined;
  /**
   * Commandeur (sinds 0.36.0): is hij het (dan werkt hij in geen gebouw en verkent hij niet), een wissel na zijn slaap
   * (undefined: geen wissel; true: hij wordt het; false: hij gaat iets anders doen), en zijn specialiteit.
   */
  bevel: boolean;
  geplandBevel: boolean | undefined;
  specialiteit: Specialiteit | null;
  /**
   * Sinds 0.47.0 (deel G): hij IS een commandeur (zo kwam hij naar het vuur; niet iedereen kan het meer worden). Zijn
   * specialiteit hoort bij hem. En de gloed om hem heen zolang hij nog niet gerekruteerd is (anders null).
   */
  kanBevelen: boolean;
  gloed: Phaser.GameObjects.Container | null;
  /** Sinds wanneer er geen zombie in zijn buurt was (spelklok van de overlevenden; voor kogels halen, 0.36.0). */
  rustVanaf: number;
  /** Slaapt hij (in zijn tent)? */
  slaapt: boolean;
  /** Heeft hij een hakbijl (houthakker) of een pistool (bewaker)? */
  bijl: boolean;
  pistool: boolean;
  /** Een wachter met een radio (sinds 0.31.0): hij meldt de zombies die hij ziet. */
  radio: boolean;
  /**
   * Sinds 0.41.0 (deel B): de kleur van zijn hakbijl (als hij er een heeft), zijn vuurwapen (pistool of sniper, als hij
   * er een heeft), zijn hamer (bouwer; null: geen), en de kleding die hij draagt (null: niets).
   */
  bijlZeld: Zeldzaamheid;
  wapen: Voorwerp | null;
  hamer: Zeldzaamheid | null;
  /** De schep van een bouwer (sinds 0.50.0, extra deel B): daarmee graaft hij grachten en tunnels (null: geen). */
  schep: Zeldzaamheid | null;
  /** Kogels die een bouwer (of 's avonds een bewaker, sinds 0.55.0) uit de wapenkamer naar een munitiekist brengt. */
  kistKogels: number;
  /**
   * De munitiekist waar hij heen gaat (sinds 0.51.0): een bouwer die hem overdag aanvult, of een bewaker die hem 's avonds
   * aanvult (sinds 0.55.0) of er 's nachts kogels haalt. Anders null.
   */
  kogelKist: Bouwwerk | null;
  kleding: Record<Kleding, Zeldzaamheid | null>;
  /** Een wachter die 's nachts boven in zijn uitkijktoren staat (sinds 0.31.0): veilig, zombies lopen eronder door. */
  inToren: boolean;
  /**
   * Het alarm van de omroepmast ging (sinds 0.32.0): hij is wakker en vecht mee tot de ochtend, zoals een bewaker (bij
   * het vuur, tenzij de speler hem ergens anders heen stuurt).
   */
  alarm: boolean;
  /** Zijn plek bij het vuur tijdens het alarm (sinds 0.38.0: wie zonder pistool vecht, gaat vanaf hier op zombies af). */
  alarmPlek?: Punt;
  /** Het pistool kreeg hij voor het alarm uit de wapenkamer (sinds 0.39.1); 's ochtends gaat het terug. */
  alarmPistool?: boolean;
  /** Door het alarm gewekt (hij sliep): de dag erna is hij moe en loopt en werkt hij langzamer (verborgen). */
  gewekt: boolean;
  moe: boolean;
  /** Dagwerk: wat hij nu doet, en voor welke bouwtekening (bouwer). */
  werk: WerkStap | null;
  voor: Bouwwerk | null;
  /** Bouwer (sinds 0.24.0): het beschadigde bouwwerk dat hij gaat herstellen. */
  herstel: HerstelDoel | null;
  /**
   * Sinds 0.43.0 (deel D): wat hij doet als bouwer (werkplaats: repareren, bouwen of beide; bij beide repareren eerst) en
   * als looter (verzamelpost: lichamen van zombies, bessen of beide; bij beide de lichamen eerst). Onthouden, ook als
   * hij een andere taak krijgt.
   */
  bouwModus: BouwModus;
  lootModus: LootModus;
  /** Wat hij draagt: stammen, lappen, en de buit van een lichaam (looter). */
  stammen: number;
  /** Blokken steen die een bouwer draagt (sinds 0.26.0). */
  steen: number;
  lappen: number;
  buit: Buit | null;
  /**
   * Wat je op hem ziet (sinds 0.23.0): de stammen op zijn rug en de hakbijl die hij zwaait. Pas gemaakt als hij voor
   * het eerst iets draagt; daarna alleen opnieuw opgebouwd als het aantal stammen of de bijl verandert.
   */
  drager: Phaser.GameObjects.Container | null;
  dragerStammen: number;
  dragerBijl: Phaser.GameObjects.Image | null;
  /** Sinds 0.42.0: het bundeltje op zijn rug (buit van een looter, lappen van een bouwer). */
  dragerBundel: Phaser.GameObjects.Image | null;
  /**
   * Onderweg (sinds 0.23.0; sinds 0.55.0 in onderweg.ts, gemeten over zijn route): wordt de weg die hij nog moet lopen
   * korter, en wat slaat hij een poosje over omdat hij er niet kon komen (bomen, stammen, lichamen en gebouwen)?
   */
  tocht: Tocht;
  overslaan: Overslaan;
  /** Komt hij vooruit (sinds 0.24.1)? Zo niet, dan loopt hij even om het obstakel heen. */
  voortgang: Voortgang;
  /**
   * Vluchten (sinds 0.24.1): wie niet vecht en wordt aangevallen, rent naar een open plek en blijft daar even staan
   * (`klok`). Daarna gaat hij verder met zijn werk, als er geen zombie dichtbij is. null: hij vlucht niet.
   */
  vlucht: { klok: number } | null;
}

/** Wat er gebeurde in één stap (voor meldingen en geluid in SpelScene). */
export interface OverlevendenUitkomst {
  gegeten: Overlevende[];
  /** Gestorven van de honger. */
  dood: Overlevende[];
  /** Door zombies gedood (sinds 0.17.0). */
  gedood: Overlevende[];
  /** Wachtenden die na een paar dagen zonder plek het bos in zijn gegaan, of die zijn gevlucht (sinds 0.18.0). */
  vertrokken: Overlevende[];
  gevlucht: Overlevende[];
}

export class Overlevenden {
  readonly lijst: Overlevende[] = [];
  bos: Bos | null = null;
  private readonly uitkomst: OverlevendenUitkomst = { gegeten: [], dood: [], gedood: [], vertrokken: [], gevlucht: [] };
  // Samen de nacht door (B8). SpelScene vult deze in.
  muurloop: Muurloop | null = null;
  vuur: Punt = { x: 0, y: 0 };
  /**
   * Eén gedeelde manier van doel kiezen (ook de muurregels): de dichtstbijzijnde zombie die hij kan raken (of, met een
   * commandeur, sinds 0.36.0: de snelste, sterkste of die met het minste leven).
   */
  zoekZombie: (x: number, y: number, bereik: number, boven: boolean, keuze?: DoelKeuze) => Zombie | null = () => null;
  /** Hij schiet op zombie z (SpelScene vuurt de kogel af en laat het schot horen). */
  schiet: (o: Overlevende, z: Zombie) => void = () => {};
  /** Hij slaat zombie z met zijn bijl of mes (sinds 0.38.0, het alarm; SpelScene doet de schade en het geluid). */
  slaan: (o: Overlevende, z: Zombie, schade: number, bijl: boolean) => void = () => {};
  /** De wapenkamer (als hij af is), om kogels te halen (sinds 0.18.0). */
  wapenkamer: (bij?: Punt) => Bouwwerk | null = () => null;
  /** Kogels uit de wapenkamer pakken (hooguit `aantal`); geeft hoeveel hij kreeg. */
  neemKogels: (aantal: number, bij?: Punt) => number = () => 0;
  /** Een plek waar een zombie kan verschijnen (om te kiezen welke trap eerst). */
  verschijnPlek: (() => Punt) | null = null;
  /** De muren (sinds 0.18.1): staat er een muur tussen? */
  muren: {
    erZijnMuren: boolean;
    muurTussen(ax: number, ay: number, bx: number, by: number): boolean;
    /** Zoveel verder schiet wie hier staat (heuvel, muurtoren; sinds 0.29.0). */
    reikFactor(x: number, y: number, boven: boolean): number;
    /** De muurtorens die staan (sinds 0.29.0): daar gaat eerst een bewaker op. */
    readonly torens: readonly Bouwwerk[];
    /** Zoveel bewakers passen er op deze muurtoren (sinds 0.49.0: op een stenen toren 2, op een houten 1). */
    torenPlekken(t: Bouwwerk): number;
    /** Zoveel keer sneller loopt iemand hier (sinds 0.49.0: op een weg sneller). */
    wegFactor(x: number, y: number): number;
    /** Niet door een droge gracht (sinds 0.50.0; wel over een brug). */
    duwUitGracht(p: Punt, straal: number): boolean;
  } | null = null;
  /** Onrust bij de muur (sinds 0.18.0): eerst een zombie die op de muur slaat, anders de dichtstbijzijnde. */
  zoekOnrust: (x: number, y: number, bereik: number) => Zombie | null = () => null;
  /** Wie de speler gekozen heeft (om naar de muur te sturen), en de ring om hem heen. */
  gekozen: Overlevende | null = null;
  private ring: Phaser.GameObjects.Arc | null = null;
  /** Is het nu nacht (tussen nieuweNacht en nieuweDag)? */
  private isNacht = false;
  /** Is het avond (18:00 tot 22:00, sinds 0.44.0)? */
  private isAvond = false;
  /** De bankjes rond het vuur (SpelScene, Bankjes.ts); null: die plek is bezet. */
  banken: () => readonly (Bank | null)[] = () => [];
  /** Staat er op (x, y) geen gebouw, tent of muur? Voor een plek in het gras. */
  zitVrij: (x: number, y: number) => boolean = () => true;
  /** Het dagwerk (sinds 0.21.0); SpelScene maakt het. */
  taken: Taken | null = null;
  /**
   * De uitgang van een verkenner aan zijn kant (sinds 0.35.0): daar gaat hij de kaart af en komt hij 's ochtends terug.
   * SpelScene vult het in.
   */
  uitgang: (kant: Kant) => Punt = () => this.vuur;
  /**
   * De commandeur (sinds 0.36.0): SpelScene telt wat er gespot is (gemeld, of binnen zicht van de `ogen`: de bewakers),
   * geeft een specialiteit bij het promoveren (vast toeval), en zegt welke wapenkamer kogels heeft.
   */
  gespot: (ogen: readonly Punt[], uit: Gespot) => Gespot = (_ogen, uit) => uit;
  kiesSpecialiteit: (o: Overlevende) => Specialiteit = () => 'leiding';
  wapenkamerMetKogels: (bij?: Punt) => Bouwwerk | null = () => null;
  /** De dichtstbijzijnde munitiekist met kogels (sinds 0.51.0), of null. */
  kistMetKogels: (bij: Punt) => Bouwwerk | null = () => null;
  /** Kogels uit een munitiekist nemen (sinds 0.51.0). Geeft hoeveel er echt waren. */
  neemUitKist: (kist: Bouwwerk, aantal: number) => number = () => 0;
  /** Kogels die een bouwer nog voor een munitiekist droeg: terug naar de wapenkamer (sinds 0.51.0; wissel van taak, dood). */
  kistKogelsTerug: (aantal: number, bij: Punt) => void = () => {};
  /** De instructies voor alle bewakers (op het bord van de commandeur; bewaard). */
  bevelen: Bevelen = standaardBevelen();
  private bevelKlok = 0;
  private readonly gespotUit: Gespot = nieuwGespot();
  /** De spelklok van de overlevenden (seconden). */
  private spelTijd = 0;
  /** Zoveel mensen mogen er dit beeld nog een route zoeken, en de stand van het looprooster (-1: dit beeld nog niet gevraagd). */
  private zoekOver: number = instellingen.taken.routesPerBeeld;
  private loopVersie = -1;
  /** Een gereedschap of wapen komt terug als iemand zijn taak verliest (SpelScene legt het in de wapenkamer of de hut). */
  bijlTerug: (o: Overlevende) => void = () => {};
  wapenTerug: (o: Overlevende) => void = () => {};
  /**
   * Kan iemand bewaker worden: ligt er een wapen in de voorraad? En hem dat wapen geven (sinds 0.21.0, deel D; sinds
   * 0.41.0 het slechtste vuurwapen uit de kist of een wapenkamer, met zijn kleur in o.wapen).
   */
  wapenVrij: () => boolean = () => true;
  neemWapen: (o?: Overlevende) => boolean = () => true;
  /** Sinds 0.41.0: een voorwerp dat hij niet meer gebruikt (hamer, kleding) terug naar de voorraad. */
  geefTerug: (v: Voorwerp, o: Overlevende) => void = () => {};
  /**
   * Radio's voor wachters (sinds 0.31.0): de dichtstbijzijnde wapenkamer met een radio, er daar een pakken (true als het
   * lukte), en een radio terugleggen als hij geen wachter meer is (SpelScene vult ze in).
   */
  wapenkamerMetRadio: (bij?: Punt) => VoorraadPlek | null = () => null;
  /** Een radio pakken uit de wapenkamer waar hij bij staat (null: uit welke dan ook, voor het testmenu). */
  neemRadio: (bij: Punt | null) => boolean = () => false;
  radioTerug: (o: Overlevende) => void = () => {};
  /** Zo hoog wordt de uitkijktoren getekend (sinds 0.31.0): een wachter staat er bovenop. SpelScene vult dit in. */
  torenDiepte = 0;
  /** Wie zombies kunnen zien en aanvallen: iedereen die niet slaapt (sinds 0.21.0). */
  private wakkerLijst: Overlevende[] = [];
  get wakker(): readonly Overlevende[] {
    this.wakkerLijst.length = 0;
    // (Een wachter boven in zijn toren telt niet mee: zombies lopen eronder door; sinds 0.31.0.)
    for (const o of this.lijst) if (!o.slaapt && !o.inToren) this.wakkerLijst.push(o);
    return this.wakkerLijst;
  }
  /** Welke naam de volgende overlevende krijgt. */
  private naamTeller = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tenten: Tenten,
    private readonly proviand: Proviand,
    private readonly diepte: number,
  ) {}

  /** Overlevenden die bij het kamp horen (gerekruteerd, levend). */
  get inKamp(): number {
    let n = 0;
    for (const o of this.lijst) if (o.stand !== 'wacht') n++;
    return n;
  }

  /** Overlevenden die (nog) niet bij het kamp horen: onderweg naar het vuur of wachtend bij het vuur. */
  get wachtend(): Overlevende[] {
    return this.lijst.filter((o) => o.stand === 'wacht' && (o.buiten === 'komt' || o.buiten === 'zit'));
  }

  /** Is er een vrije slaapplek (om iemand te rekruteren)? */
  get vrijePlek(): boolean {
    return this.vrijePlekken().length > 0;
  }

  /** Vrije slaapplekken in alle tenten (die nog niet voor iemand gereserveerd zijn). */
  private vrijePlekken(): { tent: Tent; plek: number }[] {
    const vrij: { tent: Tent; plek: number }[] = [];
    for (const t of this.tenten.lijst) {
      if (t.eigen) continue;
      for (let plek = 0; plek < t.slaapplekken; plek++) {
        if (!this.lijst.some((o) => o.tent === t && o.plek === plek)) vrij.push({ tent: t, plek });
      }
    }
    return vrij;
  }

  /**
   * Er komen er een paar (instellingen.overlevenden.perKeer) vanuit het bos naar het vuur lopen, tot er hooguit
   * maxWachtend wachten. Geeft hoeveel er kwamen. Een slaapplek krijgen ze pas als je ze rekruteert. Sinds 0.47.0:
   * `commandeur`: de eerste van de groep is een commandeur (met zijn eigen specialiteit en een gloed).
   */
  laatVerschijnen(midden: Punt, commandeur = false): number {
    const { perKeer, maxWachtend } = instellingen.overlevenden;
    let n = 0;
    while (n < perKeer && this.wachtend.length < maxWachtend) {
      const stoel = this.vrijeStoel();
      if (stoel < 0) break;
      const p = this.plekAanBosrand(midden);
      const cmd = commandeur && n === 0;
      const o = this.maak(p.x, p.y, null, stoel, cmd);
      o.buiten = 'komt';
      if (cmd) {
        o.specialiteit = this.kiesSpecialiteit(o);
        this.zetGloed(o);
      }
      const zit = this.zitPlek(stoel);
      o.doel.x = zit.x;
      o.doel.y = zit.y;
      this.lijst.push(o);
      n++;
    }
    return n;
  }

  /** Een vrije plek om bij het vuur te zitten (0 tot maxWachtend), of -1. */
  private vrijeStoel(): number {
    for (let s = 0; s < instellingen.overlevenden.maxWachtend; s++) {
      if (!this.wachtend.some((o) => o.plek === s)) return s;
    }
    return -1;
  }

  /** Waar een wachtende bij het vuur zit: om het vuur verdeeld, net buiten de rand. */
  private zitPlek(stoel: number): Punt {
    const hoek = stoel * (Math.PI / 2) + Math.PI / 2;
    const afstand = instellingen.kampvuur.botsStraal + instellingen.overlevenden.zitRing;
    return { x: this.vuur.x + Math.cos(hoek) * afstand, y: this.vuur.y + Math.sin(hoek) * afstand };
  }

  /** Een plek ver weg, de kant van het bos op (om te vertrekken of te vluchten). */
  private plekWeg(o: Overlevende): Punt {
    const dx = o.x - this.vuur.x;
    const dy = o.y - this.vuur.y;
    const d = Math.hypot(dx, dy) || 1;
    const ver = instellingen.overlevenden.afstand[1] + 200;
    return { x: this.vuur.x + (dx / d) * ver, y: this.vuur.y + (dy / d) * ver };
  }

  /** Een plek aan de rand van het bos: tussen een boom (op flinke afstand van het vuur) en het vuur in. */
  private plekAanBosrand(midden: Punt): Punt {
    const [dichtst, verst] = instellingen.overlevenden.afstand;
    for (let poging = 0; poging < 10 && this.bos; poging++) {
      const boom = this.bos.willekeurigeBoom(midden.x, midden.y, dichtst, verst);
      if (!boom) break;
      const hoek = Math.atan2(midden.y - boom.y, midden.x - boom.x);
      const p = { x: boom.x + Math.cos(hoek) * boom.kruin * 0.9, y: boom.y + Math.sin(hoek) * boom.kruin * 0.9 };
      // Niet bovenop een andere wachtende, en niet aan de overkant van de rivier of tegen een berg (sinds 0.26.0).
      if (this.lijst.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 60)) continue;
      if (!landschap.bereikbaar(p.x, p.y) || landschap.raaktHard(p.x, p.y, 20)) continue;
      return p;
    }
    let p = midden;
    for (let poging = 0; poging < 30; poging++) {
      const hoek = Math.random() * Math.PI * 2;
      const afstand = Phaser.Math.Between(dichtst, verst);
      p = { x: midden.x + Math.cos(hoek) * afstand, y: midden.y + Math.sin(hoek) * afstand };
      if (landschap.bereikbaar(p.x, p.y) && !landschap.raaktHard(p.x, p.y, 20)) break;
    }
    return p;
  }

  private maak(x: number, y: number, tent: Tent | null, plek: number, commandeur = false): Overlevende {
    const beeld = uiterlijk.overlevende(this.scene, commandeur).setPosition(x, y).setDepth(this.diepte).setRotation(Math.random() * Math.PI * 2);
    const hongerTeken = uiterlijk.hongerTeken(this.scene).setDepth(this.diepte + 1).setVisible(false);
    const levenBalk = uiterlijk.heldBalk(this.scene);
    levenBalk.beeld.setDepth(this.diepte + 1).setVisible(false).setScale(0.7);
    levenBalk.zet(1);
    const { leven, kogelsDragen } = instellingen.overlevenden;
    return {
      x, y, stand: 'wacht', tent, plek, honger: volleBalk(), wilEten: false, naar: 'tent', denk: Math.random() * 0.5, doel: { x, y }, beeld, hongerTeken,
      leven, max: leven, levenBalk, kogels: kogelsDragen, schietKlok: 0, taak: 'thuis', post: null, route: [], opMuur: false, doelZombie: null,
      buiten: 'zit', wachtDagen: 0, handmatig: false, toren: null, omMuur: null, routeKrap: false, loopVersie: -1, muurKlok: 0, muurDoel: { x: 0, y: 0 }, geenWeg: false,
      naam: teksten.namen[this.naamTeller++ % teksten.namen.length], werkGebouw: null, gepland: undefined, verkent: null, geplandKant: undefined, bevel: false, geplandBevel: undefined, specialiteit: null, kanBevelen: commandeur, gloed: null, rustVanaf: 0, slaapt: false, bijl: false, pistool: false, radio: false, bijlZeld: 'gewoon', wapen: null, hamer: null, schep: null, kistKogels: 0, kogelKist: null, kleding: { rugtas: null, schoenen: null, pantser: null }, inToren: false, alarm: false, gewekt: false, moe: false,
      werk: null, voor: null, herstel: null, bouwModus: 'beide', lootModus: 'zombies', stammen: 0, steen: 0, lappen: 0, buit: null, drager: null, dragerStammen: 0, dragerBijl: null, dragerBundel: null, tocht: nieuweTocht(), overslaan: new Overslaan(() => this.spelTijd),
      voortgang: nieuweVoortgang(x, y), vlucht: null, zit: null, inKeuken: false,
    };
  }

  /** De gloed om een commandeur die naar het vuur komt (sinds 0.47.0): tot je hem rekruteert. */
  private zetGloed(o: Overlevende): void {
    if (o.gloed) return;
    o.gloed = uiterlijk.vondstGloed(this.scene, palet.gloed, instellingen.commandeur.gloedMaat).setPosition(o.x, o.y).setDepth(this.diepte - 0.5);
  }

  private haalGloedWeg(o: Overlevende): void {
    o.gloed?.destroy();
    o.gloed = null;
  }

  /** Zijn hoogste leven (sinds 0.41.0 met het extra leven van zijn bodyarmor). */
  private maxVan(o: Overlevende): number {
    return instellingen.overlevenden.leven + pantserLeven(o.kleding.pantser);
  }

  /**
   * Kleding geven (sinds 0.41.0): rugtas, hardloopschoenen of bodyarmor. Wat hij al droeg, komt terug (de oude kleur),
   * of null. Bodyarmor geeft meteen extra leven.
   */
  trekAan(o: Overlevende, k: Kleding, z: Zeldzaamheid | null): Zeldzaamheid | null {
    const oud = o.kleding[k];
    o.kleding[k] = z;
    if (k === 'pantser') {
      const voor = o.max;
      o.max = this.maxVan(o);
      o.leven = Math.max(1, Math.min(o.max, o.leven + (o.max - voor)));
      o.levenBalk.zet(o.leven / o.max);
    }
    return oud;
  }

  /** De dichtstbijzijnde wachtende overlevende binnen `bereik` van p, of null. */
  wachtendBij(p: Punt, bereik: number): Overlevende | null {
    let beste: Overlevende | null = null;
    let afstand = bereik;
    for (const o of this.lijst) {
      if (o.stand !== 'wacht' || o.buiten !== 'zit') continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d <= afstand) {
        afstand = d;
        beste = o;
      }
    }
    return beste;
  }

  /** Gerekruteerd: hij krijgt een vrije slaapplek en loopt naar zijn tent. Geeft false als er geen plek is. */
  rekruteer(o: Overlevende): boolean {
    const vrij = this.vrijePlekken()[0];
    if (!vrij) return false;
    o.tent = vrij.tent;
    o.plek = vrij.plek;
    o.leven = o.max;
    o.stand = 'loopt';
    o.naar = 'tent';
    eet(o.honger); // Wie aansluit, heeft onderweg nog gegeten (hij eet morgen mee).
    o.denk = 0;
    // Een commandeur (sinds 0.47.0): zijn gloed gaat uit en hij is meteen commandeur.
    this.haalGloedWeg(o);
    if (o.kanBevelen) this.maakCommandeur(o, true);
    return true;
  }

  /**
   * Begin van de dag: de dagwerkers worden wakker (eten doen ze sinds 0.44.0 om 18:00). Wie al wachtDagen dagen bij het
   * vuur wacht (zonder dat hij gerekruteerd is), vertrekt het bos in.
   */
  nieuweDag(): void {
    this.isNacht = false;
    this.isAvond = false;
    for (const o of this.lijst) {
      if (o.stand !== 'wacht') {
        // (Sinds 0.44.0 eet iedereen om 18:00, niet meer 's ochtends. Wie gisteravond niets kreeg, wil nog steeds eten.)
        // Het alarm is voorbij (sinds 0.32.0); wie erdoor gewekt werd, is vandaag moe (verborgen).
        o.alarm = false;
        // Een pistool dat hij voor het alarm pakte, gaat terug naar de wapenkamer (sinds 0.39.1).
        if (o.alarmPistool) {
          o.alarmPistool = false;
          if (o.pistool && this.baan(o) !== 'bewaker') this.geefWapenTerug(o);
        }
        o.moe = o.gewekt;
        o.gewekt = false;
        // Een nieuwe dag: wat gisteren onbereikbaar was, probeert hij meteen weer (sinds 0.23.0).
        o.overslaan.clear();
        // Wie 's nachts sliep (iedereen behalve de bewakers en de wachters), wordt wakker: een geplande taak gaat nu in
        // (sinds 0.21.0).
        if (!isNachtBaan(this.baan(o))) {
          this.pasToe(o);
          this.zetSlaap(o, false);
        }
      } else if (o.buiten === 'zit' || o.buiten === 'komt') {
        o.wachtDagen++;
        if (o.wachtDagen >= instellingen.overlevenden.wachtDagen) this.laatGaan(o, 'vertrekt');
      }
    }
  }

  /**
   * 18:00 (sinds 0.44.0, deel E): de dagwerkers stoppen; iedereen in het kamp gaat eten en daarna rond het vuur zitten.
   * Wie overdag sliep (bewakers, wachters, de commandeur, verkenners buiten de kaart) wordt wakker. `nieuw`: false bij
   * een geladen spel (wie al at, eet niet nog eens).
   */
  nieuweAvond(nieuw: boolean): void {
    this.isAvond = true;
    for (const o of this.lijst) {
      if (o.stand === 'wacht' || o.vlucht || o.leven <= 0) continue;
      if (nieuw) o.wilEten = true;
      o.werk = null;
      o.voor = null;
      o.doelZombie = null;
      o.handmatig = false;
      if (o.inToren) this.uitToren(o);
      o.route = o.opMuur ? this.routeNaarBeneden(o, this.vuur) : [];
      o.post = null;
      o.toren = null;
      this.zetSlaap(o, false);
      o.taak = 'avond';
      o.zit = null;
      o.naar = 'tent';
      o.stand = 'loopt';
      o.denk = 0;
    }
  }

  /**
   * "Start de nacht" (sinds 0.44.0): de klok springt naar 22:00. Wie het avondeten nog niet had (ook als het nog geen
   * 18:00 was), eet meteen uit de proviand, zolang er iets is. Geeft hoeveel er aten.
   */
  avondMaalMeteen(): number {
    let n = 0;
    for (const o of this.lijst) {
      if (o.stand === 'wacht' || o.vlucht || o.leven <= 0) continue;
      if (this.isAvond && !o.wilEten) continue;
      if (this.proviand.pak()) {
        eet(o.honger);
        o.wilEten = false;
        if (o.naar === 'proviand') o.naar = 'tent';
        n++;
      } else o.wilEten = true;
    }
    return n;
  }

  /** 's Avonds (na het eten): naar zijn plek rond het vuur, en daar zitten. */
  private beslisAvond(o: Overlevende): void {
    const plek = this.avondPlek(o);
    if (o.zit?.soort === 'keuken') {
      if (o.inKeuken) {
        o.stand = 'thuis';
        return;
      }
      // Eerst naar de ingang van de keuken, dan naar binnen, aan tafel.
      const ingang = this.proviand.ingangPlek();
      o.doel.x = ingang.x;
      o.doel.y = ingang.y;
      if (o.stand !== 'thuis') return;
      if (Math.hypot(o.x - ingang.x, o.y - ingang.y) > 14) {
        o.stand = 'loopt';
        return;
      }
      o.inKeuken = true;
      o.x = o.doel.x = plek.x;
      o.y = o.doel.y = plek.y;
      o.beeld.setRotation(plek.hoek);
      this.zetBeeld(o);
      return;
    }
    o.doel.x = plek.x;
    o.doel.y = plek.y;
    if (o.stand !== 'thuis') return;
    if (Math.hypot(o.x - plek.x, o.y - plek.y) > 12) o.stand = 'loopt';
    else o.beeld.setRotation(plek.hoek);
  }

  /** Zijn plek voor vanavond: gekozen als hij er nog geen heeft, of als zijn plek weg is (een gebouw op het bankje). */
  private avondPlek(o: Overlevende): { x: number; y: number; hoek: number } {
    const banken = this.banken();
    const keuken = this.proviand.soort === 'keuken' ? instellingen.proviand.keuken.plekken : 0;
    if (o.zit && !zitBestaat(o.zit, banken, keuken)) {
      this.uitKeuken(o);
      o.zit = null;
    }
    o.zit ??= kiesZit(o, banken, keuken, (z) => this.lijst.some((p) => p !== o && zelfdeZit(p.zit, z)));
    const z = o.zit;
    if (z.soort === 'bank') {
      const per = instellingen.bankjes.plekken;
      const bank = banken[Math.floor(z.i / per)] as Bank;
      // Met zijn gezicht naar het vuur.
      return { ...plekkenOpBank(bank)[z.i % per], hoek: bank.hoek + Math.PI };
    }
    if (z.soort === 'keuken') return this.proviand.zitPlek(z.i);
    const p = grasPlek(this.vuur, z.i, this.zitVrij);
    return { x: p.x, y: p.y, hoek: Math.atan2(this.vuur.y - p.y, this.vuur.x - p.x) };
  }

  /** Uit de keuken (sinds 0.44.0): hij staat weer bij de ingang. */
  private uitKeuken(o: Overlevende): void {
    if (!o.inKeuken) return;
    o.inKeuken = false;
    const p = this.proviand.ingangPlek();
    o.x = o.doel.x = p.x;
    o.y = o.doel.y = p.y;
    this.zetBeeld(o);
  }

  /** Een wachtende gaat weg (vertrekt of vlucht): hij loopt (of rent) het bos in en komt niet terug. */
  private laatGaan(o: Overlevende, hoe: 'vertrekt' | 'vlucht'): void {
    o.buiten = hoe;
    o.leven = 0; // zombies laten hem los
    const weg = this.plekWeg(o);
    o.doel.x = weg.x;
    o.doel.y = weg.y;
  }

  /**
   * Begin van de nacht: iedereen in het kamp gaat naar zijn post (wachtenden blijven bij het vuur zitten). Zonder
   * wapenkamer krijgt iedereen zijn voorraadje kogels voor deze nacht (aanvullen kan dan niet). Geeft hoeveel er
   * honger hebben.
   */
  nieuweNacht(): number {
    this.isNacht = true;
    // De avond is voorbij (sinds 0.44.0): niemand zit meer; wie in de keuken zat, komt naar buiten.
    this.isAvond = false;
    for (const o of this.lijst) {
      if (o.inKeuken) this.uitKeuken(o);
      o.zit = null;
      if (o.taak === 'avond') o.taak = 'thuis';
    }
    // Bewakers sliepen overdag: hun slaap is om, een geplande taak gaat nu in (sinds 0.21.0). Dagwerkers stoppen en gaan
    // naar hun tent om te slapen.
    for (const o of this.lijst) {
      if (o.stand === 'wacht') continue;
      // Wie gisteren gewekt werd, heeft nu geslapen (sinds 0.32.0).
      o.moe = false;
      // Nog geen rust gehad deze nacht (kogels halen met een commandeur, sinds 0.36.0).
      o.rustVanaf = this.spelTijd;
      if (isNachtBaan(this.baan(o))) this.pasToe(o);
      o.werk = null;
      o.voor = null;
      const baan = this.baan(o);
      if (baan === 'bewaker') {
        this.zetSlaap(o, false);
        // Was hij nog met kogels onderweg naar een munitiekist (sinds 0.55.0)? Die gaan terug naar de wapenkamer.
        this.geefKistKogelsTerug(o);
      } else if (baan === 'wachter') {
        // Sinds 0.31.0: hij sliep in zijn uitkijktoren; nu staat hij boven op wacht (was hij ergens anders, dan loopt
        // hij erheen).
        this.naarUitkijk(o);
      } else if (baan === 'verkenner') {
        // Sinds 0.35.0: hij is de hele nacht buiten de kaart.
        this.naarBuiten(o);
      } else if (baan === 'commandeur' && o.radio) {
        // Sinds 0.36.0: hij staat de hele nacht bij het vuur en geeft opdrachten. (Zonder radio werkt hij niet: dan
        // slaapt hij, sinds 0.47.0.)
        this.naarBevelPost(o);
      } else if (!o.slaapt) {
        o.naar = 'tent';
        o.taak = 'thuis';
        o.stand = 'loopt';
        o.denk = 0;
      }
    }
    if (!this.wapenkamer()) for (const o of this.lijst) if (o.stand !== 'wacht' && this.baan(o) === 'bewaker') o.kogels = instellingen.overlevenden.kogelsDragen;
    // Wiens tent kapot is (sinds 0.54.0), kan nergens slapen: hij blijft op en vecht mee.
    this.nieuwePlek();
    if (this.tenten.kapot.length > 0) this.staOp(this.lijst.filter((o) => this.zonderBed(o) && this.kanOpstaan(o)));
    let honger = 0;
    for (const o of this.lijst) if (heeftHonger(o.honger)) honger++;
    this.verdeelPosten();
    // (De commandeur kijkt pas als iedereen een post heeft.)
    this.bevelKlok = 1;
    return honger;
  }

  /**
   * Het alarm van de omroepmast (sinds 0.32.0, deel G): iedereen in het kamp wordt wakker en vecht mee tot de ochtend,
   * bij het vuur. Wie sliep (dagwerkers en wie geen taak heeft), is gewekt: de dag erna werkt hij langzamer. Wachters
   * komen uit hun toren naar het vuur. Bewakers blijven op hun post. Sinds 0.38.0: wie een pistool heeft, schiet (met
   * kogels uit de wapenkamer, zoals een bewaker); een houthakker vecht met zijn bijl, ieder ander met een mes. Er zijn
   * geen gratis kogels meer. Wachtenden (nog niet aangenomen) vechten niet mee. Sinds 0.39.1 (besluit Mike): wie geen
   * pistool heeft, pakt er een uit de wapenkamer als daar pistolen én kogels liggen (ook een houthakker: een pistool
   * gaat voor de bijl); zijn kogels haalt hij daar zoals een bewaker. 's Ochtends gaat het pistool terug. Geeft hoeveel
   * er opstonden.
   */
  alarm(): number {
    // (Verkenners zijn buiten de kaart: die horen het niet; sinds 0.35.0.)
    // (De commandeur vecht niet; sinds 0.36.0.)
    const vechters = this.lijst.filter((o) => this.kanOpstaan(o));
    this.staOp(vechters);
    return vechters.length;
  }

  /** Kan hij 's nachts opstaan om mee te vechten (hij slaapt, of staat op wacht in zijn toren)? */
  private kanOpstaan(o: Overlevende): boolean {
    const baan = this.baan(o);
    return o.stand !== 'wacht' && o.leven > 0 && !o.alarm && baan !== 'bewaker' && baan !== 'verkenner' && baan !== 'commandeur';
  }

  /** Deze mensen staan op en vechten mee bij het vuur, tot de ochtend. */
  private staOp(vechters: readonly Overlevende[]): void {
    vechters.forEach((o, i) => {
      o.alarm = true;
      if (!o.pistool && this.wapenVrij() && this.wapenkamerMetKogels(o) && this.neemWapen(o)) {
        o.pistool = true;
        o.alarmPistool = true;
      }
      if (!isNachtBaan(this.baan(o))) o.gewekt = true;
      this.zetSlaap(o, false);
      this.uitToren(o);
      o.werk = null;
      o.voor = null;
      o.naar = 'tent';
      o.handmatig = false;
      o.taak = 'vuur';
      o.post = null;
      o.route = [];
      o.doelZombie = null;
      o.stand = 'loopt';
      o.denk = 0;
      const p = this.vuurPost(i + 0.5, vechters.length);
      o.doel.x = p.x;
      o.doel.y = p.y;
      o.alarmPlek = { x: p.x, y: p.y };
    });
  }

  // ---------------------------------------------------------------- een kapotte tent (sinds 0.54.0, deel A)

  /** Is zijn eigen tent kapot, zodat hij nergens kan slapen? (Een wachter slaapt in zijn toren, een verkenner buiten.) */
  private zonderBed(o: Overlevende): boolean {
    if (!o.tent || this.tenten.kapot.length === 0 || !this.tenten.kapot.includes(o.tent)) return false;
    return o.verkent === null && !(o.werkGebouw?.soort === 'uitkijktoren' && o.werkGebouw.af);
  }

  /** Verhuizen naar een vrije slaapplek. Geeft false als die er niet is. */
  private verhuis(o: Overlevende): boolean {
    const vrij = this.vrijePlekken()[0];
    if (!vrij) return false;
    const sliep = o.slaapt && this.zonderBed(o);
    o.tent = vrij.tent;
    o.plek = vrij.plek;
    // Sliep hij in de kapotte tent, dan loopt hij nu naar zijn nieuwe plek.
    if (sliep) this.zetSlaap(o, false);
    if (o.stand === 'thuis' && o.naar === 'tent' && o.taak === 'thuis') {
      o.stand = 'loopt';
      o.denk = 0;
    }
    return true;
  }

  /** Wiens tent kapot is, verhuist als er een vrije slaapplek is (er kwam een tent bij, of iemand ging weg). */
  nieuwePlek(): void {
    if (this.tenten.kapot.length === 0) return;
    for (const o of this.lijst) if (o.tent && this.tenten.kapot.includes(o.tent) && !this.verhuis(o)) return;
  }

  /**
   * Zombies sloegen tent `t` kapot. Is er ergens anders een vrije slaapplek, dan verhuist wie erin sliep. Anders houdt hij
   * deze tent (een bouwer maakt hem weer), staat hij op en vecht hij mee, zoals bij het alarm: morgen werkt hij langzamer.
   */
  tentKapot(t: Tent): void {
    for (const o of this.lijst) if (o.tent === t && !this.verhuis(o)) break;
    const wakker = this.lijst.filter((o) => o.tent === t && this.zonderBed(o));
    if (this.isNacht) this.staOp(wakker.filter((o) => this.kanOpstaan(o)));
    // (Wie niet meevecht, zoals een commandeur zonder radio, wordt ook wakker.)
    for (const o of wakker) this.zetSlaap(o, false);
  }

  /** Vecht hij vannacht (een bewaker, of iemand die door het alarm opstond)? */
  private vecht(o: Overlevende): boolean {
    return this.isNacht && (o.alarm || this.baan(o) === 'bewaker');
  }

  /**
   * Iedereen een post voor de nacht. Met trappen: de muur op, eerst bij de trap waar de meeste zombies vandaan komen.
   * Zonder trappen: bij zijn tent.
   */
  private verdeelPosten(): void {
    const trappen = this.gesorteerdeTrappen();
    // Sinds 0.21.0 alleen de bewakers. Zonder trappen staan ze bij het vuur.
    const alle = this.lijst.filter((o) => o.stand !== 'wacht' && !o.opMuur && this.baan(o) === 'bewaker');
    // Sinds 0.29.0: eerst op elke muurtoren één bewaker (daar schiet hij verder); de rest zoals altijd.
    const mensen = alle.filter((o) => !this.naarToren(o));
    mensen.forEach((o, i) => {
      o.naar = 'tent';
      o.denk = 0;
      if (trappen.length === 0) {
        o.taak = 'vuur';
        o.post = null;
        o.stand = 'loopt';
        const p = this.vuurPost(i, mensen.length);
        o.doel.x = p.x;
        o.doel.y = p.y;
        return;
      }
      const trap = trappen[i % trappen.length];
      const ronde = Math.floor(i / trappen.length);
      // Om en om: 0, +2, -2, +4, -4 ... stukken naast de trap.
      const stap = ronde === 0 ? 0 : (ronde % 2 === 1 ? 1 : -1) * 2 * Math.ceil(ronde / 2);
      const { pad, stuk } = this.padLangsMuur(trap, stap);
      o.post = { trap, pad, stuk };
      o.taak = 'post';
      o.route = this.routeNaarPost(o);
      o.stand = 'loopt';
    });
  }

  /**
   * Een muurtoren die nog geen bewaker heeft (sinds 0.29.0): stuur o erheen, via de trap van die muur die het dichtst
   * bij de toren staat. Geeft false als er geen toren vrij is (of geen trap aan die muur).
   */
  private naarToren(o: Overlevende): boolean {
    if (!this.muren || !this.muurloop) return false;
    for (const toren of this.muren.torens) {
      const stuk = toren.drager;
      // (Op een stenen toren passen er 2, sinds 0.49.0.)
      const al = this.lijst.filter((m) => m.toren === toren && m !== o).length;
      if (!stuk || al >= this.muren.torenPlekken(toren)) continue;
      const groep = stuk.groep ?? [stuk];
      const doel = groep.indexOf(stuk);
      let trap: TrapVorm | null = null;
      let kortst = Infinity;
      for (const t of this.muurloop.alleTrappen) {
        if (!groep.includes(t.stuk)) continue;
        const s = Math.abs(this.stappen(groep, groep.indexOf(t.stuk), doel));
        if (s < kortst) {
          kortst = s;
          trap = t;
        }
      }
      if (!trap) continue;
      o.post = { trap, pad: [], stuk };
      o.toren = toren;
      o.taak = 'post';
      o.naar = 'tent';
      o.denk = 0;
      o.route = this.routeNaarPost(o);
      // Een tweede bewaker op een stenen toren (sinds 0.49.0) staat een stukje naast de eerste.
      const laatste = o.route[o.route.length - 1];
      if (al > 0 && laatste) {
        const r = Math.atan2(stuk.by - stuk.ay, stuk.bx - stuk.ax);
        laatste.x += Math.cos(r) * 16 * al;
        laatste.y += Math.sin(r) * 16 * al;
      }
      o.stand = 'loopt';
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- taken (sinds 0.21.0)

  /** Zijn taak nu (door het gebouw waar hij werkt, of verkenner), of null. */
  baan(o: Overlevende): Baan | null {
    if (o.bevel) return 'commandeur';
    if (o.verkent !== null) return 'verkenner';
    const g = o.werkGebouw;
    return g && isWerkplek(g.soort) ? baanIn(g.soort) : null;
  }

  /** Zoveel werkplekken heeft dit gebouw: een taakgebouw instellingen.taken.werkplekken, een uitkijktoren één wachter. */
  werkplekken(b: Bouwwerk): number {
    return b.soort === 'uitkijktoren' ? instellingen.wachter.plekken : instellingen.taken.werkplekken;
  }

  /** Het gebouw waar hij straks werkt (de geplande taak, anders de huidige). */
  doelGebouw(o: Overlevende): Bouwwerk | null {
    return o.gepland !== undefined ? o.gepland : o.werkGebouw;
  }

  /** Wie er (nu of straks) in dit taakgebouw (of deze uitkijktoren) werken. */
  bezetting(b: Bouwwerk): Overlevende[] {
    return this.lijst.filter((o) => o.stand !== 'wacht' && this.doelGebouw(o) === b);
  }

  // ---------------------------------------------------------------- verkenners (sinds 0.35.0, deel C)

  /** De kant die hij straks verkent (de geplande wissel, anders de huidige), of null. */
  doelKant(o: Overlevende): Kant | null {
    return o.geplandKant !== undefined ? o.geplandKant : o.verkent;
  }

  /** Wie (nu of straks) deze kant verkent, of null. */
  verkennerVoor(kant: Kant): Overlevende | null {
    return this.lijst.find((o) => o.stand !== 'wacht' && o.leven > 0 && this.doelKant(o) === kant) ?? null;
  }

  /** Wie deze kant nu verkent (levend), of null: hij meldt grote groepen van zijn kant. */
  verkennerVan(kant: Kant): Overlevende | null {
    return this.lijst.find((o) => o.stand !== 'wacht' && o.leven > 0 && o.verkent === kant) ?? null;
  }

  /**
   * Iemand verkenner maken voor een kant (één per kant). Had hij nog geen taak, dan begint hij meteen; een wissel gaat
   * pas in na zijn volgende slaap (`meteen`: toch nu, voor het testmenu en de tests). Geeft false als het niet kan.
   */
  stelAanKant(o: Overlevende, kant: Kant, meteen = false): boolean {
    if (o.stand === 'wacht') return false;
    const ander = this.verkennerVoor(kant);
    if (ander && ander !== o) return false;
    // Een wapen dat hij voor een (geplande) barak kreeg, gaat meteen terug (hij wordt geen bewaker).
    if (o.pistool && this.baan(o) !== 'bewaker') this.geefWapenTerug(o);
    o.geplandKant = o.verkent === kant ? undefined : kant;
    // Zijn werk in een gebouw stopt (na het slapen), en een commandeur stopt daarmee (sinds 0.36.0).
    o.gepland = o.werkGebouw ? null : undefined;
    o.geplandBevel = o.bevel ? false : undefined;
    if (meteen || !this.heeftTaak(o)) this.begin(o);
    return true;
  }

  /** Iemand is geen verkenner meer (na zijn volgende slaap; een geplande wissel naar verkenner gaat niet door). */
  haalWegKant(o: Overlevende, meteen = false): void {
    if (o.geplandKant !== undefined && o.geplandKant !== null && o.geplandKant !== o.verkent) {
      o.geplandKant = undefined;
      // Hij houdt zijn werk in een gebouw (of blijft commandeur).
      if (o.gepland === null && o.werkGebouw) o.gepland = undefined;
      if (o.geplandBevel === false && o.bevel) o.geplandBevel = undefined;
    } else if (o.verkent !== null) o.geplandKant = null;
    if (meteen) this.pasToe(o);
  }

  /**
   * Een verkenner gaat de kaart af (bij het begin van de nacht, of overdag als hij bij zijn uitgang is): hij staat dan
   * bij zijn uitgang, slaapt (niet te zien) en zombies laten hem met rust.
   */
  private naarBuiten(o: Overlevende): void {
    if (o.verkent === null) return;
    this.uitToren(o);
    this.zetOpMuur(o, false);
    const p = this.uitgang(o.verkent);
    o.x = p.x;
    o.y = p.y;
    o.doel.x = p.x;
    o.doel.y = p.y;
    o.route = [];
    o.omMuur = null;
    o.post = null;
    o.toren = null;
    o.handmatig = false;
    o.taak = 'thuis';
    o.naar = 'tent';
    o.werk = null;
    o.voor = null;
    o.doelZombie = null;
    o.vlucht = null;
    o.geenWeg = false;
    o.stand = 'thuis';
    this.zetSlaap(o, true);
    this.zetBeeld(o);
  }

  /** Is hij (een verkenner) nu buiten de kaart? */
  isBuiten(o: Overlevende): boolean {
    return o.verkent !== null && o.slaapt;
  }

  /** Er is geen verzamelpost meer (sinds 0.35.0): niemand is nog verkenner; wie buiten was, komt terug naar zijn tent. */
  verkennersWeg(): void {
    for (const o of this.lijst) {
      if (o.stand === 'wacht') continue;
      if (o.geplandKant !== undefined && o.geplandKant !== null) {
        o.geplandKant = undefined;
        if (o.gepland === null && o.werkGebouw) o.gepland = undefined;
        if (o.geplandBevel === false && o.bevel) o.geplandBevel = undefined;
      }
      if (o.verkent === null) continue;
      o.verkent = null;
      o.geplandKant = undefined;
      this.zetSlaap(o, false);
      o.naar = 'tent';
      o.stand = 'loopt';
      o.denk = 0;
    }
  }

  // ---------------------------------------------------------------- de commandeur (sinds 0.36.0, deel D)

  /** Is hij straks commandeur (de geplande wissel, anders nu)? */
  doelBevel(o: Overlevende): boolean {
    return o.geplandBevel !== undefined ? o.geplandBevel : o.bevel;
  }

  /** Werkt hij nu als commandeur: levend, in functie en (sinds 0.47.0) met een radio? */
  private actiefBevel(o: Overlevende): boolean {
    return o.bevel && o.radio && o.stand !== 'wacht' && o.leven > 0;
  }

  /** De eerste commandeur die nu werkt (levend, in functie, met een radio), of null. */
  get commandeur(): Overlevende | null {
    return this.lijst.find((o) => this.actiefBevel(o)) ?? null;
  }

  /** Alle commandeurs die nu werken (sinds 0.47.0 mogen er meer zijn). */
  get commandeurs(): readonly Overlevende[] {
    const uit = this.bevelLijst;
    uit.length = 0;
    for (const o of this.lijst) if (this.actiefBevel(o)) uit.push(o);
    return uit;
  }

  private readonly bevelLijst: Overlevende[] = [];

  /** Alle commandeurs in het kamp (sinds 0.47.0): ook wie (nog) geen radio heeft of iets anders doet. */
  commandeursInKamp(): Overlevende[] {
    return this.lijst.filter((o) => o.kanBevelen && o.stand !== 'wacht' && o.leven > 0);
  }

  /**
   * De bewakers die nu geleid worden (sinds 0.47.0): elke commandeur die werkt, leidt er instellingen.commandeur
   * .bewakersPer, op volgorde. De rest doet wat bewakers zonder commandeur doen. (Eén lijst die steeds hergebruikt wordt.)
   */
  private geleideBewakers(): ReadonlySet<Overlevende> {
    const uit = this.geleidUit;
    uit.clear();
    let plaatsen = this.commandeurs.length * instellingen.commandeur.bewakersPer;
    for (const m of this.lijst) {
      if (plaatsen <= 0) break;
      if (m.stand === 'wacht' || m.leven <= 0 || this.baan(m) !== 'bewaker') continue;
      uit.add(m);
      plaatsen--;
    }
    return uit;
  }

  private readonly geleidUit = new Set<Overlevende>();

  /** Wordt deze bewaker geleid door een commandeur (sinds 0.47.0)? */
  geleid(o: Overlevende): boolean {
    return this.baan(o) === 'bewaker' && this.geleideBewakers().has(o);
  }

  /** Heeft hij nu een taak (een gebouw, verkennen of commandeur)? */
  private heeftTaak(o: Overlevende): boolean {
    return !!o.werkGebouw || o.verkent !== null || o.bevel;
  }

  /**
   * Een commandeur (weer) in functie zetten. Had hij nog geen taak, dan begint hij meteen; anders na zijn slaap
   * (`meteen`: toch nu). Sinds 0.47.0 (deel G) kan alleen wie een commandeur IS het worden (`kanBevelen`), en mogen er
   * meer zijn; zijn specialiteit hoort bij hem. Geeft false als hij het niet kan worden.
   */
  maakCommandeur(o: Overlevende, meteen = false): boolean {
    if (o.stand === 'wacht' || o.leven <= 0 || !o.kanBevelen) return false;
    if (o.bevel) {
      // Hij is het al: een geplande wissel gaat niet door.
      o.gepland = undefined;
      o.geplandKant = undefined;
      o.geplandBevel = undefined;
      return true;
    }
    // Een wapen dat hij voor een (geplande) barak kreeg, gaat meteen terug (hij vecht niet).
    if (o.pistool && this.baan(o) !== 'bewaker') this.geefWapenTerug(o);
    if (!o.specialiteit) o.specialiteit = this.kiesSpecialiteit(o);
    o.geplandBevel = true;
    o.gepland = o.werkGebouw ? null : undefined;
    o.geplandKant = o.verkent !== null ? null : undefined;
    if (meteen || !this.heeftTaak(o)) this.begin(o);
    return true;
  }

  /**
   * Geen commandeur meer. Een geplande promotie gaat niet door (hij houdt zijn taak); een commandeur stapt meteen af (hij
   * doet geen werk, dus hij hoeft niet eerst te slapen). Stond er al een wissel klaar, dan gaat die meteen in. Sinds
   * 0.47.0 houdt hij zijn specialiteit (die hoort bij hem) en gaat zijn radio terug naar de wapenkamer.
   */
  haalWegBevel(o: Overlevende): void {
    if (!o.bevel) {
      if (o.geplandBevel === true) {
        o.geplandBevel = undefined;
        if (!o.kanBevelen) o.specialiteit = null;
        if (o.gepland === null && o.werkGebouw) o.gepland = undefined;
        if (o.geplandKant === null && o.verkent !== null) o.geplandKant = undefined;
      }
      return;
    }
    o.bevel = false;
    o.geplandBevel = undefined;
    if (!o.kanBevelen) o.specialiteit = null;
    if (o.radio) this.geefRadioTerug(o);
    if (o.gepland !== undefined || o.geplandKant !== undefined) this.begin(o);
    else if (this.isNacht) this.naarTentNacht(o);
  }

  /** Een (nieuwe) taak gaat nu in; midden in de nacht meteen aan het werk. */
  private begin(o: Overlevende): void {
    this.pasToe(o);
    if (!this.isNacht) return;
    const baan = this.baan(o);
    if (baan === 'bewaker') {
      // Wakker worden, kogels mee en een post kiezen.
      this.zetSlaap(o, false);
      if (!this.wapenkamer()) o.kogels = Math.max(o.kogels, instellingen.overlevenden.kogelsDragen);
      this.verdeelPosten();
    } else if (baan === 'wachter') this.naarUitkijk(o);
    else if (baan === 'verkenner') this.naarBuiten(o);
    else if (baan === 'commandeur' && o.radio) this.naarBevelPost(o);
  }

  /** 's Nachts naar zijn tent (om te slapen), van de muur af als hij erop staat. */
  private naarTentNacht(o: Overlevende): void {
    o.taak = 'thuis';
    o.naar = 'tent';
    o.doelZombie = null;
    o.handmatig = false;
    o.route = o.opMuur && o.tent ? this.routeNaarBeneden(o, this.tenten.standPlek(o.tent, o.plek)) : [];
    o.post = null;
    o.stand = 'loopt';
    o.denk = 0;
  }

  /**
   * De plek van een commandeur bij het vuur (aan de noordkant, iets verder dan de kring waar wachtenden zitten). Sinds
   * 0.47.0 met meer commandeurs: om en om naast elkaar.
   */
  private bevelPost(o: Overlevende): Punt {
    const afstand = instellingen.kampvuur.botsStraal + instellingen.overlevenden.zitRing + instellingen.commandeur.vuurAfstand;
    let i = 0;
    for (const m of this.lijst) {
      if (m === o) break;
      if (m.bevel && m.stand !== 'wacht' && m.leven > 0) i++;
    }
    const hoek = -Math.PI / 2 + 0.3 + (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2) * instellingen.commandeur.postHoek;
    return { x: this.vuur.x + Math.cos(hoek) * afstand, y: this.vuur.y + Math.sin(hoek) * afstand };
  }

  /** 's Nachts: de commandeur gaat bij het vuur staan (hij vecht niet). */
  private naarBevelPost(o: Overlevende): void {
    this.zetSlaap(o, false);
    const p = this.bevelPost(o);
    o.route = o.opMuur ? this.routeNaarBeneden(o, p) : [];
    o.taak = 'vuur';
    o.post = null;
    o.toren = null;
    o.handmatig = false;
    o.doelZombie = null;
    o.naar = 'tent';
    o.doel.x = p.x;
    o.doel.y = p.y;
    o.stand = 'loopt';
    o.denk = 0;
  }

  /** Werkt er een commandeur met deze specialiteit (levend, in functie, met radio)? Elke specialiteit telt één keer. */
  specialiteitActief(s: Specialiteit): boolean {
    return this.commandeurs.some((c) => c.specialiteit === s);
  }

  /** Hoeveel schade deze overlevende doet (keer): een geleide bewaker met een commandeur met Training doet meer. */
  schadeFactor(o: Overlevende): number {
    return this.specialiteitActief('training') && this.geleid(o) ? instellingen.commandeur.trainingSchade : 1;
  }

  /** Hoe snel de hongerbalk van iedereen zakt (keer): een commandeur met Zuinig maakt het langzamer. */
  get hongerTempo(): number {
    return this.specialiteitActief('zuinig') ? instellingen.commandeur.zuinigHonger : 1;
  }

  /** Hoe ver een bewaker van zijn post mag meelopen (keer muurMeeloop): een instructie van de commandeur (geleid). */
  private afwijkFactor(o: Overlevende): number {
    return this.geleid(o) ? instellingen.commandeur.afwijken[this.bevelen.afwijken] : 1;
  }

  /** Op welke zombie deze overlevende eerst schiet: met een commandeur zoals ingesteld (alleen geleide bewakers). */
  private doelKeuze(o: Overlevende): DoelKeuze {
    return this.geleid(o) ? this.bevelen.doel : 'dichtst';
  }

  /** Onder hoeveel kogels een bewaker ze gaat halen als het even rustig is (0: pas als ze op zijn). */
  private kogelGrens(o: Overlevende): number {
    if (this.bevelen.kogels <= 0 || !this.geleid(o)) return 0;
    return Math.ceil((instellingen.overlevenden.kogelsDragen * this.bevelen.kogels) / 100);
  }

  /**
   * Moet hij kogels halen? Als ze op zijn (altijd), of (met een commandeur) onder de grens terwijl er even geen zombies
   * in de buurt waren en er een wapenkamer met kogels is.
   */
  private moetKogels(o: Overlevende): boolean {
    if (o.kogels <= 0) return true;
    const grens = this.kogelGrens(o);
    if (grens <= 0 || o.kogels >= grens) return false;
    // (Sinds 0.51.0 ook een munitiekist met kogels.)
    return this.spelTijd - o.rustVanaf >= instellingen.commandeur.rustSeconden && (!!this.wapenkamerMetKogels(o) || !!this.kistMetKogels(o));
  }

  /**
   * De commandeur verdeelt de bewakers (een paar keer per minuut). Hij kijkt ALLEEN naar wat gespot is: gemelde zombies
   * (wachter met radio, verkenner) en zombies in zicht van een bewaker. Elke kant waar iets gespot is krijgt bewakers
   * (naar verhouding); wie er al staat, blijft. Wie zelf gestuurd is (door de speler), op een muurtoren staat of kogels
   * haalt, doet niet mee. Niets gespot: niemand verplaatst. Sinds 0.47.0 alleen de bewakers die geleid worden (elke
   * commandeur leidt er een vast aantal); iedere wakkere bewaker kijkt wel mee.
   */
  private werkBevelBij(): void {
    const wakker = this.lijst.filter((o) => o.stand !== 'wacht' && o.leven > 0 && !o.slaapt && !o.vlucht && this.baan(o) === 'bewaker');
    const geleid = this.geleideBewakers();
    const bewakers = wakker.filter((o) => !o.handmatig && !o.toren && o.taak !== 'kogels' && geleid.has(o));
    if (bewakers.length === 0) return;
    const g = this.gespot(wakker, this.gespotUit);
    if (g.totaal === 0) return;
    const nodig = verdeelBewakers(g.aantal, bewakers.length);
    const v = this.vuur;
    // Waar staat iedereen (zijn post, of waar hij heen loopt)? Wie op een kant staat die genoeg heeft, is over.
    const blijft = [0, 0, 0, 0];
    const over: Overlevende[] = [];
    for (const o of bewakers) {
      const p = o.post ? o.post.stuk : o.taak === 'vuur' ? o.doel : o;
      const k = kantVan(p.x - v.x, p.y - v.y);
      if (blijft[k] < nodig[k]) blijft[k]++;
      else over.push(o);
    }
    for (const k of KANTEN) {
      if (nodig[k] <= blijft[k]) continue;
      const midden = { x: g.sx[k] / g.aantal[k], y: g.sy[k] / g.aantal[k] };
      for (let n = blijft[k]; n < nodig[k] && over.length > 0; n++) {
        // De dichtstbijzijnde van wie over is.
        let beste = 0;
        let afstand = Infinity;
        over.forEach((o, i) => {
          const d = (o.x - midden.x) ** 2 + (o.y - midden.y) ** 2;
          if (d < afstand) {
            afstand = d;
            beste = i;
          }
        });
        this.stuurNaarKant(over.splice(beste, 1)[0], k, midden);
      }
    }
  }

  /**
   * Een bewaker naar een kant sturen (de commandeur): op de muur aan die kant (het stuk het dichtst bij de gespotte
   * zombies dat nog vrij is), en zonder muur daar bij het vuur.
   */
  private stuurNaarKant(o: Overlevende, kant: Kant, midden: Punt): void {
    const stuk = this.muurStukAan(kant, midden, o);
    if (stuk && this.stuurOp(o, stuk, false)) return;
    const p = this.vuurPostAan(kant, o);
    o.route = o.opMuur ? this.routeNaarBeneden(o, p) : [];
    o.taak = 'vuur';
    o.post = null;
    o.toren = null;
    o.doel.x = p.x;
    o.doel.y = p.y;
    o.stand = 'loopt';
  }

  /** Een stuk muur aan die kant (af, geen poort, geen toren, bereikbaar via een trap), zo dicht mogelijk bij `midden`. */
  private muurStukAan(kant: Kant, midden: Punt, o: Overlevende): Bouwwerk | null {
    const trappen = this.muurloop?.alleTrappen ?? [];
    if (trappen.length === 0) return null;
    const groepen = new Set<readonly Bouwwerk[]>();
    for (const t of trappen) groepen.add(t.stuk.groep ?? [t.stuk]);
    const torens = this.muren?.torens ?? [];
    const vak = instellingen.kaart.vakjeGrootte * 2.5;
    let beste: Bouwwerk | null = null;
    let score = Infinity;
    for (const groep of groepen) {
      for (const b of groep) {
        if (!b.af || b.poort || torens.some((t) => t.drager === b)) continue;
        if (kantVan(b.x - this.vuur.x, b.y - this.vuur.y) !== kant) continue;
        let s = (b.x - midden.x) ** 2 + (b.y - midden.y) ** 2;
        // Staat er al een bewaker (vlakbij), dan liever een ander stuk.
        for (const m of this.lijst) if (m !== o && m.post && (m.post.stuk.x - b.x) ** 2 + (m.post.stuk.y - b.y) ** 2 < vak * vak) s += 1e8;
        if (s < score) {
          score = s;
          beste = b;
        }
      }
    }
    return beste;
  }

  /** Een plek bij het vuur aan die kant (zonder muur), naast wie er al staat. */
  private vuurPostAan(kant: Kant, o: Overlevende): Punt {
    const v = this.vuur;
    let n = 0;
    for (const m of this.lijst) if (m !== o && m.taak === 'vuur' && this.baan(m) === 'bewaker' && kantVan(m.doel.x - v.x, m.doel.y - v.y) === kant) n++;
    const hoek = hoekVan(kant) + (n % 2 === 1 ? 1 : -1) * Math.ceil(n / 2) * 0.35;
    const afstand = instellingen.kampvuur.botsStraal + instellingen.overlevenden.zitRing + 26;
    return { x: v.x + Math.cos(hoek) * afstand, y: v.y + Math.sin(hoek) * afstand };
  }

  /**
   * Iemand aanstellen in een taakgebouw. Had hij nog geen taak, dan begint hij meteen (sinds 0.23.0); een wissel van
   * taak gaat pas in na zijn volgende slaap (`meteen`: toch nu, voor het testmenu en de tests). Geeft false als het niet
   * kan: alle werkplekken bezet, of (barak) geen wapen in de wapenkamer.
   */
  stelAan(o: Overlevende, b: Bouwwerk, meteen = false): boolean {
    if (o.stand === 'wacht' || !isWerkplek(b.soort)) return false;
    if (this.doelGebouw(o) !== b && this.bezetting(b).length >= this.werkplekken(b)) return false;
    if (b.soort === 'barak' && !o.pistool) {
      if (!this.wapenVrij() || !this.neemWapen(o)) return false;
      o.pistool = true;
    }
    // Een wapen dat hij voor een andere (geplande) barak kreeg, gaat meteen terug.
    if (o.pistool && b.soort !== 'barak' && this.baan(o) !== 'bewaker') this.geefWapenTerug(o);
    o.gepland = b === o.werkGebouw ? undefined : b;
    // Een verkenner stopt met verkennen (na het slapen); een geplande wissel naar verkenner gaat niet door (0.35.0).
    o.geplandKant = o.verkent !== null ? null : undefined;
    // Een commandeur stopt daarmee (na het slapen; sinds 0.36.0).
    o.geplandBevel = o.bevel ? false : undefined;
    // Zonder taak meteen (midden in de nacht meteen aan het werk: zie begin).
    if (meteen || !this.heeftTaak(o)) this.begin(o);
    return true;
  }

  /** Iemand van zijn taak halen (gaat ook pas na zijn volgende slaap in). */
  haalWeg(o: Overlevende, meteen = false): void {
    // Stond er een wissel naar een ander gebouw klaar, dan gaat die niet door (hij houdt zijn taak); anders stopt hij.
    if (o.gepland && o.gepland !== o.werkGebouw) {
      o.gepland = undefined;
      // (Een verkenner die naar dit gebouw zou gaan, blijft verkenner; sinds 0.35.0. Een commandeur blijft het; 0.36.0.)
      if (o.geplandKant === null && o.verkent !== null) o.geplandKant = undefined;
      if (o.geplandBevel === false && o.bevel) o.geplandBevel = undefined;
    } else o.gepland = o.werkGebouw ? null : undefined;
    // Had hij voor de barak al een wapen gekregen maar was hij nog geen bewaker, dan gaat het meteen terug.
    if (o.pistool && this.baan(o) !== 'bewaker') this.geefWapenTerug(o);
    if (meteen) this.pasToe(o);
  }

  /** Na zijn slaap: de geplande taak gaat in. Gereedschap of een wapen dat hij niet meer nodig heeft, gaat terug. */
  private pasToe(o: Overlevende): void {
    if (o.gepland === undefined && o.geplandKant === undefined && o.geplandBevel === undefined) return;
    if (o.gepland !== undefined) o.werkGebouw = o.gepland;
    o.gepland = undefined;
    // Verkenner (sinds 0.35.0): hij verkent een kant en werkt dan in geen gebouw.
    if (o.geplandKant !== undefined) o.verkent = o.geplandKant;
    o.geplandKant = undefined;
    // Commandeur (sinds 0.36.0) gaat voor alles: dan verkent hij niet en werkt hij in geen gebouw.
    if (o.geplandBevel !== undefined) o.bevel = o.geplandBevel;
    o.geplandBevel = undefined;
    if (o.bevel) o.verkent = null;
    else if (!o.kanBevelen) o.specialiteit = null;
    if (o.verkent !== null || o.bevel) o.werkGebouw = null;
    o.werk = null;
    o.voor = null;
    const baan = this.baan(o);
    // (Een steenhouwer, sinds 0.49.0, hakt ook met een bijl.)
    if (o.bijl && baan !== 'houthakker' && baan !== 'steenhouwer') {
      o.bijl = false;
      this.bijlTerug(o);
    }
    if (o.pistool && baan !== 'bewaker') this.geefWapenTerug(o);
    // Sinds 0.41.0: de hamer van een bouwer.
    if (o.hamer && baan !== 'bouwer') {
      this.geefTerug({ naam: 'hamer', zeld: o.hamer }, o);
      o.hamer = null;
    }
    // Sinds 0.50.0: zijn schep ook.
    if (o.schep && baan !== 'bouwer') {
      this.geefTerug({ naam: 'schep', zeld: o.schep }, o);
      o.schep = null;
    }
    // Sinds 0.51.0: kogels die hij naar een munitiekist bracht, terug naar de wapenkamer.
    if (baan !== 'bouwer') this.geefKistKogelsTerug(o);
    if (baan !== 'wachter') this.uitToren(o);
    // (Een commandeur houdt zijn radio: zonder radio werkt hij niet; sinds 0.47.0.)
    if (o.radio && baan !== 'wachter' && baan !== 'commandeur') this.geefRadioTerug(o);
  }

  /** Kogels die hij naar een munitiekist bracht, terug naar de wapenkamer (er verdwijnt niets). */
  private geefKistKogelsTerug(o: Overlevende): void {
    if (o.kistKogels > 0) this.kistKogelsTerug(o.kistKogels, o);
    o.kistKogels = 0;
    o.kogelKist = null;
  }

  private geefRadioTerug(o: Overlevende): void {
    o.radio = false;
    this.radioTerug(o);
  }

  private geefWapenTerug(o: Overlevende): void {
    o.pistool = false;
    this.wapenTerug(o);
  }

  /** Een taakgebouw (of de wapenkamer) is weg: wie daar werkte of zou gaan werken, heeft geen taak meer. */
  gebouwWeg(b: Bouwwerk): void {
    for (const o of this.lijst) {
      if (o.gepland === b) o.gepland = o.werkGebouw === b ? null : undefined;
      if (o.werkGebouw === b) {
        o.werkGebouw = null;
        o.werk = null;
        o.voor = null;
        if (o.gepland === null) o.gepland = undefined;
        // Zijn uitkijktoren is weg (sinds 0.31.0): naar beneden, en zijn radio gaat terug naar de wapenkamer.
        if (b.soort === 'uitkijktoren') {
          this.uitToren(o);
          if (o.radio) this.geefRadioTerug(o);
          o.naar = 'tent';
          o.stand = 'loopt';
          o.denk = 0;
        }
      }
    }
  }

  /** Slapen (in zijn tent: niet te zien) of wakker worden. */
  private zetSlaap(o: Overlevende, slaapt: boolean): void {
    if (o.slaapt === slaapt) return;
    o.slaapt = slaapt;
    o.beeld.setVisible(!slaapt);
    o.drager?.setVisible(!slaapt);
    if (slaapt) {
      o.hongerTeken.setVisible(false);
      o.levenBalk.beeld.setVisible(false);
      if (this.gekozen === o) this.kies(null);
    }
  }

  /** Een plek bij het vuur voor bewaker nummer i (van n), als er geen muur met trappen is. */
  private vuurPost(i: number, n: number): Punt {
    const hoek = (i / Math.max(1, n)) * Math.PI * 2 + Math.PI / 4;
    const afstand = instellingen.kampvuur.botsStraal + instellingen.overlevenden.zitRing + 26;
    return { x: this.vuur.x + Math.cos(hoek) * afstand, y: this.vuur.y + Math.sin(hoek) * afstand };
  }

  /** De trappen, de beste eerst: hoeveel verschijnplekken van zombies liggen aan de buitenkant van die muur? */
  private gesorteerdeTrappen(): TrapVorm[] {
    const trappen = [...(this.muurloop?.alleTrappen ?? [])];
    if (trappen.length < 2 || !this.verschijnPlek) return trappen;
    const plekken = Array.from({ length: 24 }, () => this.verschijnPlek?.() ?? this.vuur);
    const score = new Map<TrapVorm, number>();
    for (const t of trappen) {
      let s = 0;
      for (const p of plekken) {
        const dx = p.x - t.cx;
        const dy = p.y - t.cy;
        const d = Math.hypot(dx, dy) || 1;
        // De trap staat aan de binnenkant: buiten is tegen n in.
        s += Math.max(0, -(dx * t.nx + dy * t.ny) / d);
      }
      score.set(t, s);
    }
    return trappen.sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
  }

  /** Van de bovenkant van de trap `stap` stukken langs de muur (alleen over stukken die af zijn). */
  private padLangsMuur(trap: TrapVorm, stap: number): { pad: Punt[]; stuk: Bouwwerk } {
    const top = this.muurloop ? this.muurloop.trapTop(trap) : { x: trap.cx, y: trap.cy };
    const pad: Punt[] = [top];
    const groep = trap.stuk.groep ?? [trap.stuk];
    let i = groep.indexOf(trap.stuk);
    let stuk = trap.stuk;
    const eerste = groep[0];
    const laatste = groep[groep.length - 1];
    const dicht = groep.length > 2 && Math.hypot(eerste.ax - laatste.bx, eerste.ay - laatste.by) < 2;
    for (let n = 0; n < Math.abs(stap); n++) {
      let j = i + Math.sign(stap);
      if (dicht) j = (j + groep.length) % groep.length;
      const volgende = groep[j];
      if (!volgende || !volgende.af) break;
      i = j;
      stuk = volgende;
      pad.push({ x: (volgende.ax + volgende.bx) / 2, y: (volgende.ay + volgende.by) / 2 });
    }
    return { pad, stuk };
  }

  /** Van de grond naar zijn post: naar de voet van de trap, de trap op, en over de muur naar zijn plek. */
  private routeNaarPost(o: Overlevende): RoutePunt[] {
    if (!o.post || !this.muurloop) return [];
    // Sinds 0.18.0 altijd: de trap op en over de muur naar het stuk van zijn post (ook als hij erheen gestuurd is).
    const { trap, stuk } = o.post;
    const groep = trap.stuk.groep ?? [trap.stuk];
    const pad = this.padVan(groep, groep.indexOf(trap.stuk), groep.indexOf(stuk));
    return [{ ...this.muurloop.trapVoet(trap), boven: false }, { ...this.muurloop.trapTop(trap), boven: true }, ...pad.map((p) => ({ ...p, boven: true }))];
  }

  /** Is deze muur (één keer getrokken) een dichte ring? */
  private isDicht(groep: readonly Bouwwerk[]): boolean {
    const eerste = groep[0];
    const laatste = groep[groep.length - 1];
    return groep.length > 2 && Math.hypot(eerste.ax - laatste.bx, eerste.ay - laatste.by) < 2;
  }

  /** Het stuk van de muur waar p het dichtst bij is (de index in de groep). */
  private dichtsteIndex(groep: readonly Bouwwerk[], p: Punt): number {
    let beste = 0;
    let afstand = Infinity;
    groep.forEach((b, i) => {
      const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = i;
      }
    });
    return beste;
  }

  /** Hoeveel stukken van i naar j (met teken; bij een dichte ring de korte kant op). */
  private stappen(groep: readonly Bouwwerk[], i: number, j: number): number {
    let stap = j - i;
    if (this.isDicht(groep)) {
      const n = groep.length;
      if (stap > n / 2) stap -= n;
      if (stap < -n / 2) stap += n;
    }
    return stap;
  }

  /** Over de muur van stuk i naar stuk j: het midden van elk stuk ertussen (alleen over stukken die af zijn). */
  private padVan(groep: readonly Bouwwerk[], i: number, j: number): Punt[] {
    const stap = this.stappen(groep, i, j);
    const n = groep.length;
    const pad: Punt[] = [];
    let k = i;
    for (let s = 0; s < Math.abs(stap); s++) {
      k = (k + Math.sign(stap) + n) % n;
      const b = groep[k];
      if (!b || !b.af || b.poort) break; // niet over een gat of een poort
      pad.push({ x: b.x, y: b.y });
    }
    return pad;
  }

  /** Van de muur naar beneden (over de muur naar de trap, de trap af) en dan naar `eind` op de grond. */
  private routeNaarBeneden(o: Overlevende, eind: Punt): RoutePunt[] {
    const post = o.post;
    if (!o.opMuur || !post || !this.muurloop) return [{ ...eind, boven: false }];
    // Staat de trap er niet meer (stuk kapot), dan stapt hij aan de binnenkant van de muur naar beneden.
    if (!this.muurloop.alleTrappen.includes(post.trap)) {
      const plek = this.muurloop.landPlek(post.stuk, o, instellingen.overlevenden.straal);
      o.x = plek.x;
      o.y = plek.y;
      this.zetOpMuur(o, false);
      return [{ ...eind, boven: false }];
    }
    // Sinds 0.18.0 vanaf waar hij nu staat (hij kan zijn meegelopen of ergens heen gestuurd).
    const groep = post.trap.stuk.groep ?? [post.trap.stuk];
    const terug = this.padVan(groep, this.dichtsteIndex(groep, o), groep.indexOf(post.trap.stuk)).map((p) => ({ ...p, boven: true }));
    const top = this.muurloop.trapTop(post.trap);
    return [...terug, { ...top, boven: true }, { ...this.muurloop.trapVoet(post.trap), boven: false }, { ...eind, boven: false }];
  }

  /**
   * Kogels halen (een bewaker 's nachts): bij de dichtstbijzijnde munitiekist met kogels (sinds 0.51.0, extra deel C) als
   * die dichterbij is dan een wapenkamer met kogels, anders bij de wapenkamer. Staat hij op de muur vlak bij zo'n kist,
   * dan pakt hij ze meteen (hij hoeft niet naar beneden). Zonder kist en wapenkamer blijft hij waar hij is.
   */
  private gaKogelsHalen(o: Overlevende): void {
    const kist = this.kistMetKogels(o);
    if (kist && o.opMuur && Math.hypot(kist.x - o.x, kist.y - o.y) <= instellingen.munitiekist.reik) {
      o.kogels += this.neemUitKist(kist, instellingen.overlevenden.kogelsDragen - o.kogels);
      o.kogelKist = null;
      return;
    }
    const wk = this.wapenkamerMetKogels(o);
    const wkPlek = wk ? this.voorWapenkamer(wk, o) : null;
    let plek: Punt | null = null;
    o.kogelKist = null;
    // (Je loopt over een munitiekist heen: hij gaat erop staan.)
    if (kist && (!wkPlek || Math.hypot(kist.x - o.x, kist.y - o.y) <= Math.hypot(wkPlek.x - o.x, wkPlek.y - o.y))) {
      plek = { x: kist.x, y: kist.y };
      o.kogelKist = kist;
    }
    // (Ook een lege wapenkamer: daar wacht hij, zoals vroeger.)
    plek ??= wkPlek ?? this.wapenkamerPlek(o);
    if (!plek) return;
    o.taak = 'kogels';
    o.doelZombie = null;
    o.route = this.routeNaarBeneden(o, plek);
    o.stand = 'loopt';
  }

  /** Een plek bij de wapenkamer (om kogels te halen), per overlevende een andere kant; null zonder wapenkamer. */
  private wapenkamerPlek(o: Overlevende): Punt | null {
    const wk = this.wapenkamer(o);
    return wk ? this.voorWapenkamer(wk, o) : null;
  }

  /** Zijn plek vóór de ingang van een wapenkamer. */
  private voorWapenkamer(wk: VoorraadPlek & { draai?: Bouwwerk['draai'] }, o: Overlevende): Punt {
    // Sinds 0.18.1 is de wapenkamer vast: ze staan in de strook vóór de ingang, naast elkaar. (De kist, sinds 0.41.0,
    // heeft geen ingang: ernaast.)
    if (!wk.draai) return { x: wk.x + 16, y: wk.y + 10 };
    const half = maatVan('wapenkamer').diep / 2;
    const rij = (this.lijst.indexOf(o) % 5) - 2;
    // Aan de buitenkant van de strook: zo blijven ze vrij van het gebouw (en lopen ze er niet tegenaan).
    return wereld(half + instellingen.wapenkamer.ingangStrook - 4, rij * 22, wk.draai);
  }

  // ---------------------------------------------------------------- wachters (sinds 0.31.0, deel F)

  /** Waar hij slaapt (en overdag zit): bij zijn tent, of (een wachter) in zijn uitkijktoren, zijn eigen slaapplek. */
  private slaapPlek(o: Overlevende): { x: number; y: number; hoek: number } {
    // Een verkenner (sinds 0.35.0) slaapt buiten de kaart: hij loopt naar zijn uitgang.
    if (o.verkent !== null) {
      const p = this.uitgang(o.verkent);
      return { x: p.x, y: p.y, hoek: hoekVan(o.verkent) };
    }
    const b = o.werkGebouw;
    if (b && b.soort === 'uitkijktoren' && b.af) return { x: b.x, y: b.y, hoek: b.draai?.hoek ?? 0 };
    return this.tenten.standPlek(o.tent as Tent, o.plek);
  }

  /** 's Nachts: staat hij bij zijn uitkijktoren, dan klimt hij erin; anders loopt hij erheen. */
  private naarUitkijk(o: Overlevende): void {
    if (o.inToren) return;
    const b = o.werkGebouw;
    if (!b || b.soort !== 'uitkijktoren' || !b.af) return;
    this.zetSlaap(o, false);
    o.naar = 'tent';
    o.taak = 'thuis';
    o.werk = null;
    o.doelZombie = null;
    if (Math.hypot(o.x - b.x, o.y - b.y) <= instellingen.wachter.klimAfstand) {
      this.klimOp(o, b);
      return;
    }
    o.doel.x = b.x;
    o.doel.y = b.y;
    o.stand = 'loopt';
  }

  /** Boven in de toren: veilig (zombies lopen eronder door), boven alles getekend en iets groter (hoog). */
  private klimOp(o: Overlevende, b: Bouwwerk): void {
    o.inToren = true;
    o.x = b.x;
    o.y = b.y;
    o.route = [];
    o.stand = 'thuis';
    o.vlucht = null;
    o.beeld.setDepth(this.torenDiepte + 0.5).setScale(instellingen.muur.opMuurSchaal);
    o.drager?.setDepth(this.torenDiepte + 0.55);
    o.hongerTeken.setDepth(this.torenDiepte + 0.6);
    o.levenBalk.beeld.setDepth(this.torenDiepte + 0.6);
    this.zetBeeld(o);
  }

  /** Uit de toren (ochtend, geen wachter meer, of de toren is weg): weer gewoon op de grond. */
  private uitToren(o: Overlevende): void {
    if (!o.inToren) return;
    o.inToren = false;
    o.beeld.setDepth(this.diepte).setScale(1);
    o.drager?.setDepth(this.diepte + 0.5);
    o.hongerTeken.setDepth(this.diepte + 1);
    o.levenBalk.beeld.setDepth(this.diepte + 1);
  }

  /** Bij de wapenkamer: een radio pakken (als die er nog ligt), dan terug naar zijn toren (of tent) om te slapen. */
  private pakRadio(o: Overlevende): void {
    const baan = this.baan(o);
    if (!o.radio && (baan === 'wachter' || baan === 'commandeur')) {
      if (this.neemRadio(o)) o.radio = true;
      else {
        // (Ligt er nog een radio maar kon hij hem niet pakken, dan niet steeds opnieuw: morgen weer.)
        const wk = this.wapenkamerMetRadio(o);
        if (wk) o.overslaan.add(wk, Infinity);
      }
    }
    o.naar = 'tent';
    o.stand = 'loopt';
    o.denk = 0;
  }

  /** De wachters die nu boven in hun toren staan en een radio hebben: zij melden wat ze zien. */
  get melders(): readonly Overlevende[] {
    this.melderLijst.length = 0;
    for (const o of this.lijst) if (o.inToren && o.radio && o.werkGebouw) this.melderLijst.push(o);
    return this.melderLijst;
  }

  private readonly melderLijst: Overlevende[] = [];

  /**
   * Testmenu: 's nachts krijgt een wachter in zijn toren zonder radio er meteen een (uit een wapenkamer); anders (sinds
   * 0.47.0) een commandeur zonder radio.
   */
  radioNaarWachter(): void {
    const o = this.lijst.find((m) => m.inToren && !m.radio) ?? this.lijst.find((m) => m.bevel && !m.radio && m.stand !== 'wacht' && m.leven > 0);
    if (o && this.neemRadio(null)) o.radio = true;
  }

  private hoogTeller = 0;

  /**
   * Zijn grootte (sinds 0.38.0): boven in een uitkijktoren en op de muur groter, op een muurtoren nog iets groter, en op
   * een heuvel ook iets groter (hij staat hoger).
   */
  private werkSchaalBij(o: Overlevende): void {
    let schaal = 1;
    if (o.inToren || (o.opMuur && !o.toren)) schaal = instellingen.muur.opMuurSchaal;
    else if (o.opMuur && o.toren) schaal = Math.hypot(o.x - o.toren.x, o.y - o.toren.y) < 24 ? instellingen.muurtoren.opTorenSchaal : instellingen.muur.opMuurSchaal;
    else if (landschap.heuvel(o.x, o.y)) schaal = instellingen.landschap.heuvelSchaal;
    if (o.beeld.scale !== schaal) o.beeld.setScale(schaal);
  }

  private zetOpMuur(o: Overlevende, boven: boolean): void {
    if (o.opMuur === boven) return;
    o.opMuur = boven;
    o.beeld.setScale(boven ? instellingen.muur.opMuurSchaal : 1);
  }

  /**
   * Vanzelf meelopen over de muur (sinds 0.18.0): naar het stuk waar het onrustig is (een zombie op of bij de muur),
   * hooguit muurMeeloop beeldpunten van zijn eigen post; is het rustig, dan terug naar zijn post.
   */
  private loopMee(o: Overlevende): void {
    const post = o.post;
    if (!post) return;
    const groep = post.stuk.groep ?? [post.stuk];
    const thuis = groep.indexOf(post.stuk);
    if (thuis < 0) return;
    const { wapen } = instellingen.overlevenden;
    // (Hoe ver: een instructie van de commandeur, sinds 0.36.0; zonder commandeur zoals altijd.)
    const muurMeeloop = instellingen.overlevenden.muurMeeloop * this.afwijkFactor(o);
    const max = Math.round(muurMeeloop / instellingen.kaart.vakjeGrootte);
    const z = this.zoekOnrust(post.stuk.x, post.stuk.y, muurMeeloop + wapen.bereik);
    let doel = thuis;
    if (z) {
      let afstand = Infinity;
      const n = groep.length;
      const dicht = this.isDicht(groep);
      for (let s = -max; s <= max; s++) {
        const k = dicht ? (thuis + s + n) % n : thuis + s;
        const b = groep[k];
        if (!b || !b.af || b.poort) continue;
        const d = (b.x - z.x) ** 2 + (b.y - z.y) ** 2;
        if (d < afstand) {
          afstand = d;
          doel = k;
        }
      }
    }
    const hier = this.dichtsteIndex(groep, o);
    if (doel === hier) return;
    o.route = this.padVan(groep, hier, doel).map((p) => ({ ...p, boven: true }));
    if (o.route.length > 0) o.stand = 'loopt';
  }

  /**
   * De overlevende bij p (binnen `bereik`) die bij het kamp hoort en wakker is, of null. `alleenBewakers`: 's nachts
   * kies je alleen een bewaker om te sturen (sinds 0.21.0); overdag (sinds 0.31.0) kun je op iedereen tikken voor zijn
   * bordje (eerder alleen op bewakers, en die slapen overdag).
   */
  bij(p: Punt, bereik: number, alleenBewakers = true): Overlevende | null {
    let beste: Overlevende | null = null;
    let afstand = bereik;
    for (const o of this.lijst) {
      if (o.stand === 'wacht' || o.slaapt || (alleenBewakers && this.baan(o) !== 'bewaker' && !o.alarm)) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d <= afstand) {
        afstand = d;
        beste = o;
      }
    }
    return beste;
  }

  /** De speler kiest een overlevende (of niemand): er komt een ring om hem heen. */
  kies(o: Overlevende | null): void {
    this.gekozen = o;
    if (!o) {
      this.ring?.setVisible(false);
      return;
    }
    if (!this.ring) {
      this.ring = this.scene.add.circle(0, 0, 17).setStrokeStyle(2.5, palet.gloed.getal, 1).setDepth(this.diepte - 0.1);
      this.scene.tweens.add({ targets: this.ring, scale: 1.2, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.ring.setPosition(o.x, o.y).setVisible(true);
  }

  /**
   * Zelf sturen (sinds 0.18.0): naar stuk `stuk` van een muur. Over de muur als hij al op die muur staat, anders via
   * een trap van die muur. Hij blijft daar tot de ochtend. Geeft false als het niet kan (geen trap aan die muur).
   */
  stuurNaar(o: Overlevende, stuk: Bouwwerk): boolean {
    return this.stuurOp(o, stuk, true);
  }

  /**
   * Naar stuk `stuk` van een muur, door de speler (`handmatig`: hij blijft daar tot de ochtend) of door de commandeur
   * (sinds 0.36.0: dan is het zijn nieuwe post en loopt hij vanaf daar mee met onrust).
   */
  private stuurOp(o: Overlevende, stuk: Bouwwerk, handmatig: boolean): boolean {
    if (!this.muurloop || o.stand === 'wacht') return false;
    const groep = stuk.groep ?? [stuk];
    const doel = groep.indexOf(stuk);
    const trappen = this.muurloop.alleTrappen.filter((t) => groep.includes(t.stuk));
    if (doel < 0 || trappen.length === 0) return false;
    const opDezeMuur = o.opMuur && o.post && (o.post.trap.stuk.groep ?? [o.post.trap.stuk]) === groep;
    let trap = trappen[0];
    if (opDezeMuur && o.post) {
      trap = o.post.trap;
      o.route = this.padVan(groep, this.dichtsteIndex(groep, o), doel).map((p) => ({ ...p, boven: true }));
    } else {
      // De trap van die muur die het dichtst bij het doel is.
      let kortst = Infinity;
      for (const t of trappen) {
        const s = Math.abs(this.stappen(groep, groep.indexOf(t.stuk), doel));
        if (s < kortst) {
          kortst = s;
          trap = t;
        }
      }
      const voet = this.muurloop.trapVoet(trap);
      const naar = this.routeNaarBeneden(o, voet);
      // (routeNaarBeneden eindigt bij de voet; daarna de trap op en over de muur naar het doel.)
      const top = this.muurloop.trapTop(trap);
      const pad = this.padVan(groep, groep.indexOf(trap.stuk), doel);
      o.route = [...naar, { ...top, boven: true }, ...pad.map((p) => ({ ...p, boven: true }))];
    }
    o.post = { trap, pad: [], stuk };
    o.taak = 'post';
    o.handmatig = handmatig;
    // Op een muurtoren gestuurd (sinds 0.29.0; de toren staat midden op het stuk): dan bewaakt hij die toren.
    o.toren = this.muren?.torens.find((t) => t.drager === stuk) ?? null;
    o.stand = o.route.length > 0 ? 'loopt' : 'thuis';
    return true;
  }

  /** Een zombie slaat hem (alleen op de grond). Een wachtende rent weg (en komt niet terug). */
  raak(o: Overlevende, schade: number, van?: Punt): void {
    if (o.opMuur || o.inToren || o.leven <= 0) return;
    if (o.stand === 'wacht') {
      this.laatGaan(o, 'vlucht');
      return;
    }
    o.leven = Math.max(0, o.leven - schade);
    o.levenBalk.zet(o.leven / o.max);
    o.levenBalk.beeld.setVisible(true);
    // Wie niet vecht (alles behalve een bewaker 's nachts, en sinds 0.32.0 wie door het alarm opstond), rent weg
    // (sinds 0.24.1).
    if (van && o.leven > 0 && !this.vecht(o)) this.vlucht(o, van);
  }

  /**
   * Weg van de zombie bij `van`, naar een open plek: hij bekijkt plekken van de zombie af (recht, schuin en opzij,
   * ver en dichterbij), op de kaart, niet in of tegen een gebouw of tent, zonder muur ertussen. Van die plekken kiest
   * hij de plek die het verst van alle zombies ligt (zo rent hij niet de volgende in de armen). Vindt hij niets, dan
   * rent hij gewoon van de zombie af (vastzitten helpt hem dan om gebouwen heen). Alleen bij een klap, dus zuinig.
   */
  private vlucht(o: Overlevende, van: Punt): void {
    const { vluchtAfstand, vluchtRust } = instellingen.overlevenden;
    const weg = Math.atan2(o.y - van.y, o.x - van.x) || Math.random() * Math.PI * 2;
    const rand = 40;
    const kijk = vluchtAfstand * 1.5;
    let plek: Punt | null = null;
    let beste = -1;
    for (const afstand of [vluchtAfstand, vluchtAfstand * 0.6, vluchtAfstand * 0.35]) {
      for (const d of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2]) {
        const p = { x: o.x + Math.cos(weg + d) * afstand, y: o.y + Math.sin(weg + d) * afstand };
        if (p.x < rand || p.y < rand || p.x > kaartMaat.breedte - rand || p.y > kaartMaat.hoogte - rand) continue;
        if (!this.tenten.vrij(p, 28)) continue;
        if (this.muren?.erZijnMuren && this.muren.muurTussen(o.x, o.y, p.x, p.y)) continue;
        // Hoe ver is de dichtstbijzijnde zombie van deze plek (hooguit `kijk`)? Recht weg telt iets zwaarder.
        const z = this.zoekZombie(p.x, p.y, kijk, false);
        const score = (z ? Math.hypot(z.x - p.x, z.y - p.y) : kijk) - Math.abs(d) * 8;
        if (score > beste) {
          beste = score;
          plek = p;
        }
      }
    }
    plek ??= { x: o.x + Math.cos(weg) * vluchtAfstand * 0.5, y: o.y + Math.sin(weg) * vluchtAfstand * 0.5 };
    this.zetSlaap(o, false);
    o.route.length = 0;
    o.omMuur = null;
    o.doel.x = plek.x;
    o.doel.y = plek.y;
    o.stand = 'loopt';
    o.vlucht = { klok: vluchtRust };
    o.tocht = nieuweTocht();
  }

  /** Vluchtend (sinds 0.24.1): rennen tot de plek, dan even staan; daarna verder als er geen zombie dichtbij is. */
  private werkVluchtBij(o: Overlevende, dt: number, snelheid: number): void {
    const v = o.vlucht;
    if (!v) return;
    if (o.stand === 'loopt') {
      this.loop(o, dt, snelheid * instellingen.overlevenden.vluchtSnelheid);
      return;
    }
    v.klok -= dt;
    if (v.klok > 0) return;
    // Nog een zombie dichtbij? Dan blijft hij staan (wordt hij weer geslagen, dan rent hij opnieuw).
    if (this.zoekZombie(o.x, o.y, instellingen.overlevenden.vluchtVeilig, false)) {
      v.klok = 1;
      return;
    }
    o.vlucht = null;
    o.denk = 0;
    o.stand = 'loopt';
    if (!this.isNacht && o.werk && this.taken) this.taken.hervat(o);
  }

  /** Een stuk muur is kapot: wie erop stond, komt aan de binnenkant op de grond (en verdedigt verder bij zijn tent). */
  stukKapot(b: Bouwwerk): void {
    // Een muurtoren kapot (sinds 0.29.0): zijn bewaker staat midden op het stuk muur eronder en blijft daar.
    if (b.soort === 'muurtoren') {
      for (const o of this.lijst) if (o.toren === b) o.toren = null;
      return;
    }
    const half = instellingen.muur.dikte / 2 + 2;
    for (const o of this.lijst) {
      if (!o.opMuur || !this.muurloop) continue;
      const lx = b.bx - b.ax;
      const ly = b.by - b.ay;
      const t = Phaser.Math.Clamp(((o.x - b.ax) * lx + (o.y - b.ay) * ly) / (lx * lx + ly * ly || 1), 0, 1);
      if (Math.hypot(o.x - (b.ax + lx * t), o.y - (b.ay + ly * t)) > half) continue;
      const plek = this.muurloop.landPlek(b, o, instellingen.overlevenden.straal);
      o.x = plek.x;
      o.y = plek.y;
      this.zetOpMuur(o, false);
      o.route = [];
      o.post = null;
      o.toren = null;
      o.taak = 'thuis';
      o.stand = 'loopt';
      this.zetBeeld(o);
    }
  }

  /** Testmenu: twee overlevenden erbij, meteen in het kamp bij tent `t` (die er al moet staan). */
  testErbij(t: Tent): void {
    for (let plek = 0; plek < t.slaapplekken; plek++) {
      const p = this.tenten.standPlek(t, plek);
      const o = this.maak(p.x, p.y, t, plek);
      o.stand = 'loopt';
      this.lijst.push(o);
      this.zetBeeld(o);
    }
  }

  /** Testmenu: alle balken bijna leeg. */
  alleHonger(zet: (h: Hongerbalk) => void): void {
    for (const o of this.lijst) if (o.stand !== 'wacht') zet(o.honger);
  }

  /** Een tent is weggehaald: wie erin sliep, zoekt een andere vrije plek; is die er niet, dan gaat hij weg. */
  tentWeg(t: Tent): number {
    let weg = 0;
    for (const o of [...this.lijst]) {
      if (o.tent !== t) continue;
      const vrij = this.vrijePlekken().find((v) => v.tent !== t);
      if (vrij) {
        o.tent = vrij.tent;
        o.plek = vrij.plek;
        if (o.stand === 'thuis' && o.naar === 'tent') o.stand = 'loopt';
      } else {
        this.weg(o);
        weg++;
      }
    }
    return weg;
  }

  /** Game over: iedereen weg. */
  ruimOp(): void {
    this.kies(null);
    for (const o of [...this.lijst]) this.weg(o, false);
  }

  // ---------------------------------------------------------------- opslaan (sinds 0.25.0)

  /** Welke naam de volgende overlevende krijgt (om na laden niet opnieuw bij de eerste naam te beginnen). */
  get volgendeNaam(): number {
    return this.naamTeller;
  }

  /**
   * Opslaan: wie in het kamp hoort (met tent, taak, honger, leven, kogels, gereedschap en wat hij draagt) en wie bij
   * het vuur wacht. Wie al aan het vertrekken of vluchten is, telt niet meer mee. `tenten` en `bouw` zijn de lijsten
   * waarin we de plek van zijn tent en zijn taakgebouw opzoeken.
   */
  bewaar(tenten: readonly Tent[], bouw: readonly Bouwwerk[]): BewaardeOverlevende[] {
    const uit: BewaardeOverlevende[] = [];
    for (const o of this.lijst) {
      const wacht = o.stand === 'wacht';
      if (wacht && o.buiten !== 'zit' && o.buiten !== 'komt') continue;
      if (!wacht && o.leven <= 0) continue;
      const plekVan = (b: Bouwwerk | null | undefined) => (b ? bouw.indexOf(b) : -1);
      uit.push({
        naam: o.naam, x: Math.round(o.x), y: Math.round(o.y), wacht, tent: o.tent ? tenten.indexOf(o.tent) : -1, plek: o.plek,
        wachtDagen: o.wachtDagen, honger: { balk: o.honger.balk, leeg: o.honger.leeg }, wilEten: o.wilEten, leven: o.leven,
        kogels: o.kogels, werk: plekVan(o.werkGebouw), gepland: o.gepland === undefined ? -2 : plekVan(o.gepland),
        bijl: o.bijl, pistool: o.pistool, stammen: o.stammen, lappen: o.lappen, steen: o.steen, radio: o.radio || undefined,
        // Sinds 0.41.0: de kleur van zijn gereedschap en wapen, zijn hamer en zijn kleding.
        uit: { bijl: o.bijlZeld, wapen: o.wapen ? { naam: o.wapen.naam, zeld: o.wapen.zeld } : undefined, hamer: o.hamer ?? undefined, schep: o.schep ?? undefined, rugtas: o.kleding.rugtas ?? undefined, schoenen: o.kleding.schoenen ?? undefined, pantser: o.kleding.pantser ?? undefined },
        gewekt: o.gewekt || undefined, moe: o.moe || undefined, kistKogels: o.kistKogels > 0 ? o.kistKogels : undefined,
        // Sinds 0.43.0: zijn keuzes als bouwer en als looter.
        bouwModus: o.bouwModus, lootModus: o.lootModus,
        // Verkenner (sinds 0.35.0): zijn kant, een geplande wissel, en of hij buiten de kaart is.
        verkent: o.verkent ?? undefined, geplandKant: o.geplandKant, buitenKaart: this.isBuiten(o) || undefined,
        // Commandeur (sinds 0.36.0); sinds 0.47.0 ook of hij er een IS (ook als hij nog wacht of iets anders doet).
        bevel: o.bevel || undefined, geplandBevel: o.geplandBevel, specialiteit: o.specialiteit ?? undefined,
        kanBevelen: o.kanBevelen || undefined,
      });
    }
    return uit;
  }

  /**
   * Een opgeslagen spel: iedereen terug. In het kamp: op de plek waar hij was, op weg naar zijn tent (de gewone
   * beslissingen nemen het daarna over: werk, eten, slapen). Wachtenden zitten weer bij het vuur.
   * `nacht`: het spel gaat verder in de nacht (dan verdeelt de nacht zelf de posten).
   */
  laad(lijst: readonly BewaardeOverlevende[], tenten: readonly (Tent | undefined)[], bouw: readonly Bouwwerk[], naamTeller: number, nacht: boolean): void {
    this.ruimOp();
    this.isNacht = nacht;
    const gebouw = (i: number): Bouwwerk | null => {
      const b = bouw[i];
      return b && isWerkplek(b.soort) ? b : null;
    };
    const buiten: Overlevende[] = [];
    for (const s of lijst) {
      const tent = s.wacht ? null : tenten[s.tent] ?? null;
      // Zonder tent (die er niet meer is) kan hij niet in het kamp horen.
      if (!s.wacht && !tent) continue;
      // Is hij een commandeur (sinds 0.47.0)? In een ouder spel: wie toen commandeur was of zou worden, blijft het. (Een
      // nieuw spel bewaart alleen "true"; wie zonder het veld toch commandeur is of wordt, komt dus uit een ouder spel.)
      const oud = s.kanBevelen === undefined;
      const cmd = s.kanBevelen === true || (oud && (s.bevel === true || s.geplandBevel === true));
      const o = this.maak(s.x, s.y, tent, s.plek, cmd);
      o.naam = s.naam;
      o.honger.balk = s.honger.balk;
      o.honger.leeg = s.honger.leeg;
      o.wachtDagen = s.wachtDagen;
      if (s.wacht) {
        o.buiten = 'zit';
        const zit = this.zitPlek(s.plek);
        o.doel.x = zit.x;
        o.doel.y = zit.y;
        // Een commandeur die nog wacht (sinds 0.47.0): zijn specialiteit en zijn gloed.
        if (cmd) {
          o.specialiteit = isSpecialiteit(s.specialiteit) ? s.specialiteit : this.kiesSpecialiteit(o);
          this.zetGloed(o);
        }
      } else {
        o.stand = 'loopt';
        o.naar = 'tent';
        o.denk = 0;
        o.wilEten = s.wilEten;
        o.leven = Math.max(1, Math.min(o.max, s.leven));
        o.kogels = s.kogels;
        o.werkGebouw = gebouw(s.werk);
        o.gepland = s.gepland === -2 ? undefined : s.gepland === -1 ? null : gebouw(s.gepland) ?? undefined;
        o.bijl = s.bijl;
        o.pistool = s.pistool;
        o.radio = s.radio === true;
        // Sinds 0.41.0 (ontbreekt in oudere spellen: alles wit, geen hamer of kleding).
        const u = s.uit;
        const kleur = (x: unknown) => leesVoorwerp({ naam: 'mes', zeld: x }, VOORWERP_NAMEN)?.zeld ?? 'gewoon';
        if (u) {
          o.bijlZeld = kleur(u.bijl);
          const w = u.wapen ? leesVoorwerp(u.wapen, VOORWERP_NAMEN) : null;
          o.wapen = o.pistool ? (w && (w.naam === 'pistool' || w.naam === 'sniper') ? w : { naam: 'pistool', zeld: 'gewoon' }) : null;
          o.hamer = u.hamer ? kleur(u.hamer) : null;
          o.schep = u.schep ? kleur(u.schep) : null;
          for (const k of KLEDING) o.kleding[k] = u[k] ? kleur(u[k]) : null;
          o.max = this.maxVan(o);
        } else if (o.pistool) o.wapen = { naam: 'pistool', zeld: 'gewoon' };
        o.gewekt = s.gewekt === true;
        o.moe = s.moe === true;
        // Sinds 0.51.0 (ontbreekt in oudere spellen: niets).
        o.kistKogels = typeof s.kistKogels === 'number' && s.kistKogels > 0 ? Math.floor(s.kistKogels) : 0;
        // Sinds 0.43.0 (ontbreekt in oudere spellen: bouwer beide, looter zombies, zoals het altijd ging).
        o.bouwModus = leesModus(s.bouwModus, BOUW_MODI, 'beide');
        o.lootModus = leesModus(s.lootModus, LOOT_MODI, 'zombies');
        o.stammen = s.stammen;
        o.steen = s.steen ?? 0;
        o.lappen = s.lappen;
        // Verkenner (sinds 0.35.0; ontbreekt in oudere spellen).
        o.verkent = isKant(s.verkent) ? s.verkent : null;
        o.geplandKant = s.geplandKant === null ? null : isKant(s.geplandKant) ? s.geplandKant : undefined;
        // Commandeur (sinds 0.36.0; ontbreekt in oudere spellen).
        o.bevel = s.bevel === true;
        o.geplandBevel = typeof s.geplandBevel === 'boolean' ? s.geplandBevel : undefined;
        o.specialiteit = isSpecialiteit(s.specialiteit) ? s.specialiteit : cmd ? this.kiesSpecialiteit(o) : null;
        // Een commandeur uit een ouder spel krijgt een radio (sinds 0.47.0 werkt een commandeur alleen met een radio; zo
        // blijft hij werken zoals hij deed).
        if (oud && cmd) o.radio = true;
        if (o.bevel) {
          o.verkent = null;
          o.werkGebouw = null;
          if (o.gepland !== null) o.gepland = undefined;
        }
        if (o.verkent !== null) {
          o.werkGebouw = null;
          if (o.gepland !== null) o.gepland = undefined;
          if (nacht || s.buitenKaart) buiten.push(o);
        }
      }
      this.lijst.push(o);
    }
    this.naamTeller = naamTeller;
    this.zetBeelden();
    // Verkenners die buiten de kaart waren, zijn dat nog (en 's nachts is iedere verkenner buiten).
    for (const o of buiten) this.naarBuiten(o);
  }

  /** Iemand is weg (dood, vertrokken). Zijn hakbijl of wapen gaat terug (sinds 0.21.0; niet bij game over). */
  private weg(o: Overlevende, spullenTerug = true): void {
    if (this.gekozen === o) this.kies(null);
    if (spullenTerug && o.bijl) this.bijlTerug(o);
    if (spullenTerug && o.pistool) this.wapenTerug(o);
    if (spullenTerug && o.radio) this.radioTerug(o);
    // Sinds 0.41.0: zijn hamer en kleding ook (niet bij game over).
    if (spullenTerug && o.hamer) this.geefTerug({ naam: 'hamer', zeld: o.hamer }, o);
    if (spullenTerug && o.schep) this.geefTerug({ naam: 'schep', zeld: o.schep }, o);
    // (Sinds 0.51.0: kogels die hij naar een munitiekist bracht.)
    if (spullenTerug && o.kistKogels > 0) this.kistKogelsTerug(o.kistKogels, o);
    o.kistKogels = 0;
    o.kogelKist = null;
    for (const k of KLEDING) {
      const z = o.kleding[k];
      if (spullenTerug && z) this.geefTerug({ naam: k, zeld: z }, o);
      o.kleding[k] = null;
    }
    o.bijl = false;
    o.pistool = false;
    o.radio = false;
    o.hamer = null;
    o.schep = null;
    o.wapen = null;
    o.leven = 0; // zombies die op hem afgingen, laten hem los
    this.haalGloedWeg(o);
    o.beeld.destroy();
    o.hongerTeken.destroy();
    o.drager?.destroy();
    o.levenBalk.beeld.destroy();
    this.lijst.splice(this.lijst.indexOf(o), 1);
  }

  /**
   * Eén stap. `fase`: overdag (en in de ochtend) gaan ze eten. `zicht`: wat in beeld is (daarbuiten minder vaak
   * beslissen).
   */
  update(dt: number, fase: 'nacht' | 'ochtend' | 'dag', zicht: Phaser.Geom.Rectangle): OverlevendenUitkomst {
    const u = this.uitkomst;
    u.gegeten.length = 0;
    u.dood.length = 0;
    u.gedood.length = 0;
    u.vertrokken.length = 0;
    u.gevlucht.length = 0;
    const { snelheid, beslisSeconden, verBeslisSeconden, nachtBeslisSeconden, herstelPerSeconde } = instellingen.overlevenden;
    const { sterfSeconden } = instellingen.honger;
    const nacht = fase === 'nacht';
    this.spelTijd += dt;
    // Routes (sinds 0.55.0): hooguit een paar per beeld, en één keer per beeld kijken of het looprooster veranderde.
    this.zoekOver = instellingen.taken.routesPerBeeld;
    this.loopVersie = -1;
    // De commandeur (sinds 0.36.0): met Leiding lopen bewakers 's nachts sneller, met Zuinig zakt de honger langzamer.
    const leiding = nacht && this.specialiteitActief('leiding') ? instellingen.commandeur.leidingSnelheid : 1;
    // (Alleen de bewakers die geleid worden; sinds 0.47.0.)
    const geleid = leiding !== 1 ? this.geleideBewakers() : null;
    const hongerTempo = this.hongerTempo;
    // Hoe hoog iemand staat (sinds 0.38.0): om de 8 beelden één op de 8 mensen bekijken (zuinig).
    this.hoogTeller = (this.hoogTeller + 1) % 8;
    let nr = 0;
    for (const o of this.lijst) {
      if ((nr++ & 7) === this.hoogTeller) this.werkSchaalBij(o);
      if (o.stand !== 'wacht') {
        // Door zombies gedood (B8)?
        if (o.leven <= 0) {
          u.gedood.push(o);
          continue;
        }
        // Honger: de balk zakt (ook als hij buiten beeld is). Leeg te lang = dood.
        if (zakHonger(o.honger, dt, hongerTempo)) o.wilEten = true;
        if (o.honger.leeg >= sterfSeconden) {
          u.dood.push(o);
          continue;
        }
        // Overdag komt zijn leven langzaam terug.
        if (!nacht && o.leven < o.max) {
          o.leven = Math.min(o.max, o.leven + herstelPerSeconde * dt);
          o.levenBalk.zet(o.leven / o.max);
          if (o.leven >= o.max) o.levenBalk.beeld.setVisible(false);
        }
        // Schieten (alleen 's nachts, op het doel dat hij koos): elk beeld de klok, maar alleen een afstand per schot.
        o.schietKlok = Math.max(0, o.schietKlok - dt);
        // (Sinds 0.21.0 alleen de bewakers; sinds 0.32.0 ook wie door het alarm opstond.)
        if (nacht && this.vecht(o)) {
          if (o.alarm && !o.pistool && this.baan(o) !== 'bewaker') this.werkSlaanBij(o);
          else this.werkSchietenBij(o);
        }
      }
      // Wachtenden (nog niet gerekruteerd): naar het vuur lopen, zitten, of weggaan.
      if (o.stand === 'wacht') {
        this.werkWachtendeBij(o, dt, snelheid);
        continue;
      }
      // Vluchten (sinds 0.24.1): dan niets anders (geen werk, niet beslissen).
      if (o.vlucht) {
        this.werkVluchtBij(o, dt, snelheid);
        continue;
      }
      // Lopen: elk beeld (alleen wie loopt). Komt hij aan bij de proviand, dan eet hij (als er eten is).
      // (Wie door het alarm gewekt werd, loopt en werkt de dag erna langzamer; sinds 0.32.0, verborgen.)
      const tempo = werkTempo(o.moe);
      const vlug = geleid?.has(o) ? leiding : 1;
      // (Sinds 0.41.0 sneller met hardloopschoenen.)
      const aan = o.stand === 'loopt' && this.loop(o, dt, snelheid * tempo * vlug * schoenenKeer(o.kleding.schoenen));
      if (aan && o.taak === 'kogels') this.vulAan(o);
      if (aan && o.naar === 'radio') this.pakRadio(o);
      // Een wachter die 's nachts bij zijn toren aankomt, klimt er meteen in (sinds 0.31.0).
      if (aan && nacht && this.baan(o) === 'wachter' && !o.alarm) this.naarUitkijk(o);
      if (aan && o.naar === 'proviand') {
        if (this.proviand.pak()) {
          eet(o.honger);
          o.wilEten = false;
          u.gegeten.push(o);
        }
        // Gegeten of niet: terug naar zijn tent (is er nog niets, dan komt hij later terug).
        o.naar = 'tent';
        o.stand = 'loopt';
        o.denk = 0;
      }
      // Komt hij niet verder, dan zoekt hij een nieuwe route (sinds 0.55.0). Dagwerk (sinds 0.21.0): is hij er bijna, dan
      // is het goed zo; kan hij er echt niet komen, dan slaat hij dit doel een poosje over en kiest hij iets anders.
      if (o.stand === 'loopt' && o.route.length === 0 && !o.opMuur) {
        const hoe = this.kijkOnderweg(o, dt);
        if (!nacht && o.werk && this.taken) {
          if (hoe === 'er') o.stand = 'thuis';
          else if (hoe === 'opgeven') this.taken.geefOp(o);
        }
      }
      // Dagwerk (sinds 0.21.0): op de plek van zijn stap loopt het klokje (hakken, oppakken, looten, ...).
      if (!nacht && o.werk && this.taken) {
        if (aan) this.taken.stap(o, 0);
        else if (o.stand === 'thuis') this.taken.stap(o, dt * tempo);
      }
      if (o.stammen !== o.dragerStammen) this.zetRug(o);
      // Het bundeltje (sinds 0.42.0): alleen als het verandert.
      const bundel = o.lappen > 0 || (!!o.buit && o.buit.eten + o.buit.lappen + o.buit.schroot > 0);
      if (bundel !== (o.dragerBundel?.visible ?? false)) this.zetBundel(o, bundel);
      if (o.drager) o.drager.setRotation(o.beeld.rotation);
      // Beslissen: een paar keer per seconde, buiten beeld minder vaak.
      o.denk -= dt;
      if (o.denk > 0) continue;
      o.denk = zicht.contains(o.x, o.y) ? (nacht ? nachtBeslisSeconden : beslisSeconden) : verBeslisSeconden;
      this.beslis(o, !nacht);
      // Honger zichtbaar: alleen het lege blikje als hij honger heeft (sinds 0.23.0 geen balkje meer, dat leek op een
      // levensbalk), en hij wordt bleker naarmate zijn leven zakt.
      const honger = heeftHonger(o.honger);
      o.hongerTeken.setVisible(!o.slaapt && honger);
      o.beeld.setAlpha(honger ? 0.45 + 0.55 * (1 - o.honger.leeg / sterfSeconden) : 1);
    }
    for (const o of u.dood) this.weg(o);
    for (const o of u.gedood) this.weg(o);
    for (const o of u.vertrokken) this.weg(o);
    for (const o of u.gevlucht) this.weg(o);
    // De commandeur verdeelt 's nachts de bewakers (een paar keer per minuut; sinds 0.36.0).
    const cmd = nacht ? this.commandeur : null;
    if (cmd && !cmd.slaapt) {
      this.bevelKlok -= dt;
      if (this.bevelKlok <= 0) {
        this.bevelKlok = instellingen.commandeur.beslisSeconden;
        this.werkBevelBij();
      }
    }
    // De ring loopt mee met wie gekozen is; 's ochtends is niemand meer gekozen.
    if (this.gekozen) {
      if (!nacht) this.kies(null);
      else this.ring?.setPosition(this.gekozen.x, this.gekozen.y);
    }
    return u;
  }

  /** Een poort kwam erbij, ging kapot of weg: iedereen kijkt opnieuw hoe hij loopt. */
  poortVeranderd(): void {
    for (const o of this.lijst) this.zoekOpnieuw(o);
  }

  /** Bij de volgende stap een nieuwe route zoeken, vanaf de plek waar hij dan staat (sinds 0.55.0). */
  private zoekOpnieuw(o: Overlevende): void {
    o.omMuur = null;
    o.muurKlok = 0;
    o.geenWeg = false;
  }

  /**
   * Komt hij vooruit (sinds 0.55.0, zie onderweg.ts)? Zo niet, dan zoekt hij een nieuwe route. Geeft 'er' als hij niet
   * verder komt maar er bijna is, en 'opgeven' als hij er echt niet kan komen.
   */
  private kijkOnderweg(o: Overlevende, dt: number): 'verder' | 'er' | 'opgeven' {
    const rest = o.geenWeg ? null : restWeg(o, o.omMuur, o.doel);
    const advies = volgTocht(o.tocht, o, o.doel, rest, o.voortgang.omweg > 0, dt);
    const { bijnaAfstand, bereik, raakSeconden } = instellingen.taken;
    // Zijn plek is net niet te bereiken (tegen een gebouw aan), maar hij kan er al bij: goed zo.
    if (rest !== null && rest < bereik && o.tocht.klok > raakSeconden) return 'er';
    if (advies === 'verder') return 'verder';
    const bijna = rest !== null ? rest < bijnaAfstand : Math.hypot(o.doel.x - o.x, o.doel.y - o.y) < bijnaAfstand && !this.muren?.muurTussen(o.x, o.y, o.doel.x, o.doel.y);
    if (advies === 'opgeven') o.tocht = nieuweTocht();
    if (bijna) return 'er';
    if (rest !== null) this.zoekOpnieuw(o);
    return advies === 'opgeven' ? 'opgeven' : 'verder';
  }

  /**
   * Een route op de grond (sinds 0.26.4 met echt padzoeken): kan hij recht naar zijn doel, dan loopt hij recht. Staat
   * er iets tussen (een muur, een gebouw, het vuur, een rots, rivier of berg), dan zoekt hij een route over het
   * looprooster: om gebouwen heen, via openingen en door een poort (die gaat voor hem open). Hij kijkt alleen opnieuw
   * als zijn doel verandert, en daarna twee keer per seconde (zuinig). Kan hij er niet komen, dan blijft hij staan
   * (in plaats van eindeloos te proberen) en kijkt hij af en toe opnieuw. Trappen gebruikt hij voor de muur op en af.
   * Geeft het punt waar hij nu heen loopt (zijn eigen plek als hij blijft staan).
   * Sinds 0.55.0: wordt er iets gebouwd of gaat er iets kapot, dan kijkt hij of zijn route nog vrij is; en in één beeld
   * zoeken hooguit een paar mensen een nieuwe route (de rest loopt nog een beeld door op de oude, of wacht even).
   */
  private langsMuren(o: Overlevende, doel: Punt, dt: number): Punt {
    const rooster = this.muurloop?.rooster;
    if (!rooster) {
      o.omMuur = null;
      return doel;
    }
    if (this.loopVersie < 0) this.loopVersie = rooster.bij();
    if (o.loopVersie !== this.loopVersie) {
      o.loopVersie = this.loopVersie;
      if (!o.omMuur || !rooster.routeVrij(o, o.omMuur, o.routeKrap)) this.zoekOpnieuw(o);
    }
    const verschoven = Math.abs(doel.x - o.muurDoel.x) + Math.abs(doel.y - o.muurDoel.y);
    const nieuwDoel = verschoven > 4;
    // Een heel ander doel: schuin om iets heen lopen hoorde bij het vorige.
    if (verschoven > DOEL_SPRONG) herstart(o.voortgang, o.x, o.y);
    const oud = o.omMuur;
    if (oud && !nieuwDoel) {
      // Een punt voorbij? Als hij er is, of er vlakbij is en al recht naar het volgende kan.
      while (oud.length > 1) {
        const d = Math.hypot(oud[0].x - o.x, oud[0].y - o.y);
        if (d > 6 && (d > PUNT_BIJ || !rooster.lijnVrij(o, oud[1], true))) break;
        oud.shift();
      }
      if (oud.length > 1) return oud[0];
      o.omMuur = null;
      return doel;
    }
    o.muurKlok -= dt;
    if (!nieuwDoel && o.muurKlok > 0) return o.geenWeg ? o : doel;
    const vrij = rooster.vrijePad(o, doel);
    if (!vrij && this.zoekOver <= 0) return oud ? oud[0] : o;
    o.omMuur = null;
    o.muurKlok = 0.5;
    o.muurDoel = { x: doel.x, y: doel.y };
    o.geenWeg = false;
    if (vrij) return doel;
    this.zoekOver--;
    const route = rooster.zoek(o, doel);
    if (!route) {
      // Geen weg: blijven staan en over een paar seconden opnieuw kijken (er kan een poort of opening bij komen).
      o.geenWeg = true;
      o.muurKlok = instellingen.overlevenden.geenWegSeconden;
      return o;
    }
    if (route.punten.length < 2) return doel;
    o.omMuur = route.punten;
    o.routeKrap = route.krap;
    return route.punten[0];
  }

  /** Een wachtende: rechtstreeks naar zijn doel lopen (rennen als hij vlucht). Zittend kijkt hij naar het vuur. */
  private werkWachtendeBij(o: Overlevende, dt: number, snelheid: number): void {
    if (o.buiten === 'zit') return;
    // Om gebouwen heen en door een poort in plaats van door een muur (sinds 0.26.4 met echt padzoeken).
    const naar = this.langsMuren(o, o.doel, dt);
    const via = this.muurloop ? naar : this.tenten.omweg(o, naar, 10);
    const dx = via.x - o.x;
    const dy = via.y - o.y;
    const afstand = Math.hypot(dx, dy);
    const stap = snelheid * dt * (o.buiten === 'vlucht' ? instellingen.overlevenden.vluchtSnelheid : 1);
    if (via === o.doel && afstand <= stap) {
      o.x = o.doel.x;
      o.y = o.doel.y;
      if (o.buiten === 'komt') {
        o.buiten = 'zit';
        o.beeld.setRotation(Math.atan2(this.vuur.y - o.y, this.vuur.x - o.x));
      } else {
        (o.buiten === 'vlucht' ? this.uitkomst.gevlucht : this.uitkomst.vertrokken).push(o);
      }
    } else if (afstand > 0) {
      this.zetStap(o, dx / afstand, dy / afstand, Math.min(stap, afstand), snelheid, dt);
      // (Sinds 0.55.0 zoekt ook een wachtende een nieuwe route als hij niet verder komt. Staat er net een gebouw op zijn
      // plekje bij het vuur, dan gaat hij ernaast zitten.)
      if (this.kijkOnderweg(o, dt) === 'er' && o.buiten === 'komt') {
        o.doel.x = o.x;
        o.doel.y = o.y;
      }
    } else if (naar === o) {
      // Geen weg naar buiten (een dichte ommuring zonder poort, sinds 0.26.4): wie vertrekt of vlucht, is dan weg
      // (hij klimt eroverheen); zo blijft niemand eeuwig staan. Anders: blijven staan, wel uit gebouwen en water.
      if (o.buiten === 'vertrekt' || o.buiten === 'vlucht') (o.buiten === 'vlucht' ? this.uitkomst.gevlucht : this.uitkomst.vertrokken).push(o);
      else this.duwStilstaand(o);
    }
    this.zetBeeld(o);
  }

  /** Staat hij stil (geen weg, sinds 0.26.4): toch uit een gebouw, het water en het vuur houden. */
  private duwStilstaand(o: Overlevende): void {
    this.tenten.duwWeg(o, 10);
    landschap.duwUit(o, 10);
    this.muren?.duwUitGracht(o, 10);
    this.nietDoorHetVuur(o, 1, 0);
  }

  /**
   * Het alarm zonder pistool (sinds 0.38.0): komt er een zombie binnen `slaan.zoekAfstand` van zijn plek bij het vuur,
   * dan gaat hij erop af; anders terug naar zijn plek.
   */
  private beslisSlaan(o: Overlevende): void {
    const plek = o.alarmPlek ?? { x: o.doel.x, y: o.doel.y };
    const z = this.zoekZombie(plek.x, plek.y, instellingen.omroepmast.slaan.zoekAfstand, false);
    o.doelZombie = z;
    o.route = [];
    o.doel.x = z ? z.x : plek.x;
    o.doel.y = z ? z.y : plek.y;
    if (Math.hypot(o.x - o.doel.x, o.y - o.doel.y) > 12) o.stand = 'loopt';
  }

  /** Slaat hij (het alarm zonder pistool)? Alleen als zijn doel binnen armlengte is en zijn klap klaar is. */
  private werkSlaanBij(o: Overlevende): void {
    const z = o.doelZombie;
    if (!z) return;
    if (!z.actief || z.vluchtend) {
      o.doelZombie = null;
      return;
    }
    const s = instellingen.omroepmast.slaan;
    const bereik = s.bereik + z.straal;
    if ((z.x - o.x) ** 2 + (z.y - o.y) ** 2 > bereik * bereik) return;
    // Dichtbij genoeg: blijven staan en slaan.
    o.doel.x = o.x;
    o.doel.y = o.y;
    if (o.schietKlok > 0) return;
    o.schietKlok = 1 / s.perSeconde;
    o.beeld.setRotation(Math.atan2(z.y - o.y, z.x - o.x));
    const baan = this.baan(o);
    const bijl = o.bijl && (baan === 'houthakker' || baan === 'steenhouwer');
    this.slaan(o, z, (bijl ? s.bijlSchade : s.mesSchade) * this.schadeFactor(o), bijl);
  }

  /** Schiet hij? Alleen als zijn wapen klaar is, hij kogels heeft en zijn doel nog leeft en binnen bereik is. */
  private werkSchietenBij(o: Overlevende): void {
    const z = o.doelZombie;
    if (!z || o.schietKlok > 0 || o.kogels <= 0) return;
    // (Sinds 0.41.0 met zijn eigen vuurwapen: een groen pistool of een sniper is beter.)
    const wapen = overlevendeWapen(o.wapen);
    const { aanvallenPerSeconde } = wapen;
    // Vanaf een heuvel verder (verborgen, sinds 0.26.0), en op een muurtoren (0.29.0).
    const bereik = wapen.bereik * (this.muren ? this.muren.reikFactor(o.x, o.y, o.opMuur) : landschap.bereikFactor(o.x, o.y));
    if (!z.actief || z.vluchtend || (z.x - o.x) ** 2 + (z.y - o.y) ** 2 > bereik * bereik) {
      o.doelZombie = null;
      return;
    }
    o.schietKlok = 1 / aanvallenPerSeconde;
    o.kogels--;
    o.beeld.setRotation(Math.atan2(z.y - o.y, z.x - o.x));
    this.schiet(o, z);
  }

  /**
   * Bij de wapenkamer: kogels aanvullen. Heeft hij er weer, dan terug naar zijn post. Is de wapenkamer leeg, dan wacht
   * hij erbij (en probeert het straks weer); is hij er niet meer, dan gaat hij zonder kogels terug.
   */
  private vulAan(o: Overlevende): void {
    const nodig = instellingen.overlevenden.kogelsDragen - o.kogels;
    // Bij een munitiekist (sinds 0.51.0): daaruit. Was een ander hem voor (leeg), dan opnieuw kiezen waar hij heen gaat.
    const kist = o.kogelKist;
    o.kogelKist = null;
    if (kist) {
      if (nodig > 0) o.kogels += this.neemUitKist(kist, nodig);
      if (o.kogels <= 0 && (this.kistMetKogels(o) || this.wapenkamer())) {
        this.gaKogelsHalen(o);
        return;
      }
    } else if (nodig > 0) o.kogels += this.neemKogels(nodig, o);
    if (o.kogels <= 0 && this.wapenkamer()) return;
    // Terug naar zijn post op de muur; zonder post (sinds 0.32.0) terug naar het vuur (eerder ging hij dan slapen).
    if (o.post) {
      o.taak = 'post';
      o.route = this.routeNaarPost(o);
    } else {
      o.taak = this.isNacht ? 'vuur' : 'thuis';
      o.route = [];
      if (this.isNacht) {
        const p = this.vuurPost(this.lijst.indexOf(o), this.lijst.length);
        o.doel.x = p.x;
        o.doel.y = p.y;
      }
    }
    o.stand = 'loopt';
  }

  /** Hoeveel leven heeft hij nog (0 tot 1)? Voor de test. */
  levenDeel(o: Overlevende): number {
    return heeftHonger(o.honger) ? Math.max(0, 1 - o.honger.leeg / instellingen.honger.sterfSeconden) : 1;
  }

  private beslis(o: Overlevende, magEten: boolean): void {
    if (o.stand === 'wacht' || !o.tent) return;
    // Sinds 0.21.0: alleen bewakers verdedigen 's nachts; de rest slaapt in zijn tent.
    const baan = this.baan(o);
    // Een wachter (sinds 0.31.0) staat 's nachts boven in zijn uitkijktoren (of loopt erheen).
    if (!magEten && baan === 'wachter' && !o.alarm) {
      this.naarUitkijk(o);
      return;
    }
    // Een verkenner (sinds 0.35.0) is 's nachts buiten de kaart.
    if (!magEten && baan === 'verkenner') {
      if (!o.slaapt) this.naarBuiten(o);
      return;
    }
    // De commandeur (sinds 0.36.0) vecht niet: hij staat 's nachts bij het vuur (weggeduwd? terug naar zijn plek). Sinds
    // 0.47.0 alleen met een radio (zonder radio slaapt hij, zoals wie geen taak heeft).
    if (!magEten && baan === 'commandeur' && o.radio) {
      if (o.taak !== 'vuur' || o.slaapt) this.naarBevelPost(o);
      else if (o.stand === 'thuis' && Math.hypot(o.x - o.doel.x, o.y - o.doel.y) > 12) o.stand = 'loopt';
      return;
    }
    // (Sinds 0.32.0 ook wie door het alarm van de omroepmast opstond: die vecht mee zoals een bewaker.)
    if (!magEten && o.alarm && !o.pistool && baan !== 'bewaker') {
      this.beslisSlaan(o);
      return;
    }
    if (!magEten && (baan === 'bewaker' || o.alarm)) {
      // 's Nachts: kogels op (of, met een commandeur, onder zijn grens terwijl het even rustig is)? Dan naar de
      // wapenkamer (eerst de muur af); zonder wapenkamer kan hij niet aanvullen en blijft hij op zijn plek. Anders een
      // doel kiezen (de gedeelde manier).
      // (Sinds 0.51.0 bij de dichtstbijzijnde munitiekist met kogels als die dichterbij is, zie gaKogelsHalen.)
      if (o.taak !== 'kogels' && this.moetKogels(o)) this.gaKogelsHalen(o);
      else if (o.taak === 'kogels' && o.stand === 'thuis') this.vulAan(o);
      if (o.kogels > 0) o.doelZombie = this.zoekZombie(o.x, o.y, overlevendeWapen(o.wapen).bereik, o.opMuur, this.doelKeuze(o));
      // Rust bijhouden (sinds 0.36.0): een zombie op schootsafstand, of (alleen nodig onder zijn kogelgrens) in de buurt.
      if (o.doelZombie) o.rustVanaf = this.spelTijd;
      else if (o.kogels < this.kogelGrens(o) && this.zoekOnrust(o.x, o.y, instellingen.overlevenden.wapen.bereik * instellingen.commandeur.rustBereik)) o.rustVanaf = this.spelTijd;
      // Op zijn post op de muur (niet door de speler gestuurd): meelopen naar waar het onrustig is.
      if (o.taak === 'post' && o.opMuur && !o.handmatig && !o.toren && o.route.length === 0) this.loopMee(o);
      // Zonder muur bij het vuur (sinds 0.21.0): weggeduwd? Dan terug naar zijn plek.
      if (o.taak === 'vuur' && o.stand === 'thuis' && Math.hypot(o.x - o.doel.x, o.y - o.doel.y) > 12) o.stand = 'loopt';
      if (o.taak !== 'thuis') return;
    } else if (magEten && ((o.taak !== 'thuis' && o.taak !== 'avond') || o.opMuur || o.inToren)) {
      // De dag begint: van zijn post (of van de wapenkamer, of het vuur) terug naar zijn tent. Een wachter (sinds 0.31.0)
      // komt uit zijn toren (eerst eten, dan gaat hij er weer slapen).
      o.taak = 'thuis';
      o.handmatig = false;
      o.toren = null;
      o.doelZombie = null;
      if (o.inToren) {
        this.uitToren(o);
        o.route = [];
      } else o.route = this.routeNaarBeneden(o, this.tenten.standPlek(o.tent, o.plek));
      o.post = null;
      o.naar = 'tent';
      o.stand = 'loopt';
    }
    // Onderweg over een route (de muur op of af): niets anders.
    if (o.route.length > 0) return;
    // Eten: wil hij eten, is het dag en ligt er iets in de proviand? Dan loopt hij erheen (ook wie sliep of werkte).
    if (o.naar === 'tent' && o.wilEten && magEten && this.proviand.eten > 0) {
      this.zetSlaap(o, false);
      this.uitKeuken(o);
      o.werk = null;
      o.naar = 'proviand';
      o.stand = 'loopt';
    }
    if (o.naar === 'proviand') {
      // (Wordt de proviand intussen een hut op een andere plek, dan loopt hij daarheen.)
      const plek = this.proviand.standPlek(this.lijst.indexOf(o));
      o.doel.x = plek.x;
      o.doel.y = plek.y;
      return;
    }
    // De avond (sinds 0.44.0): na het eten rond het vuur zitten (niet werken). Een bewaker vult eerst nog de munitiekisten
    // bij (sinds 0.55.0); daarna gaat hij zitten, en om 22:00 naar zijn post.
    if (magEten && o.taak === 'avond') {
      if (baan === 'bewaker' && this.taken?.avondWerk(o)) {
        if (o.inKeuken) {
          this.uitKeuken(o);
          this.taken.hervat(o);
        }
        return;
      }
      this.beslisAvond(o);
      return;
    }
    // Een wachter zonder radio (sinds 0.31.0): ligt er een in een wapenkamer, dan haalt hij die overdag op (ook als hij
    // al sliep). Kan hij er niet komen, dan probeert hij het morgen weer. Sinds 0.47.0 een commandeur ook.
    const wilRadio = magEten && (baan === 'wachter' || baan === 'commandeur') && !o.radio;
    if (wilRadio && o.naar === 'tent') {
      const wk = this.wapenkamerMetRadio(o);
      if (wk && !o.overslaan.has(wk)) {
        this.zetSlaap(o, false);
        o.naar = 'radio';
        o.stand = 'loopt';
      }
    }
    if (o.naar === 'radio') {
      const wk = wilRadio ? this.wapenkamerMetRadio(o) : null;
      if (wk && o.geenWeg) o.overslaan.add(wk, Infinity); // (morgen weer: hij slaapt nu)
      if (wk && !o.geenWeg) {
        const plek = this.voorWapenkamer(wk, o);
        o.doel.x = plek.x;
        o.doel.y = plek.y;
        return;
      }
      o.naar = 'tent';
    }
    // Overdag werken (sinds 0.21.0): houthakker, bouwer of looter (de bewaker en de wachter slapen overdag).
    if (magEten && baan && !isNachtBaan(baan) && this.taken) {
      this.zetSlaap(o, false);
      this.taken.kies(o);
      return;
    }
    const plek = this.slaapPlek(o);
    o.doel.x = plek.x;
    o.doel.y = plek.y;
    // Een verkenner die niet bij zijn uitgang kan komen (een dichte muur zonder poort), klimt er toch uit (sinds 0.35.0).
    if (baan === 'verkenner' && o.geenWeg && !o.slaapt) {
      this.naarBuiten(o);
      return;
    }
    if (o.stand === 'thuis') {
      // Bij zijn tent (of een wachter in zijn toren): slapen ('s nachts, of overdag met een nachttaak), anders zit hij
      // ervoor.
      const thuis = Math.hypot(o.x - plek.x, o.y - plek.y) <= 12;
      // (Sinds 0.54.0 niet als zijn tent kapot is: dan staat hij ervoor.)
      const slapen = (magEten ? isNachtBaan(baan) : !isNachtBaan(baan)) && !this.zonderBed(o);
      this.zetSlaap(o, thuis && slapen);
      // Thuis: af en toe een andere kant op kijken.
      if (!o.slaapt && Math.random() < 0.15) o.beeld.setRotation(plek.hoek + Phaser.Math.FloatBetween(-0.9, 0.9));
      // Staat hij niet meer op zijn plek (de tent is verplaatst of hij is weggeduwd)? Dan loopt hij terug.
      if (!thuis) o.stand = 'loopt';
    }
  }

  /** Een stap lopen naar zijn doel (om tenten en de proviand heen). Geeft true als hij is aangekomen. */
  private loop(o: Overlevende, dt: number, snelheid: number): boolean {
    // Over een route: het volgende punt is zijn doel.
    const punt = o.route[0];
    if (punt) {
      o.doel.x = punt.x;
      o.doel.y = punt.y;
    }
    // Op de muur (of op weg naar boven) loopt hij rechtdoor; op de grond langs zijn route (sinds 0.26.4 echt
    // padzoeken om gebouwen, het vuur en muren heen; zonder looprooster nog het oude omlopen van tenten).
    const via = o.opMuur ? o.doel : this.muurloop ? this.langsMuren(o, o.doel, dt) : this.tenten.omweg(o, o.doel, 10);
    const dx = via.x - o.x;
    const dy = via.y - o.y;
    const afstand = Math.hypot(dx, dy);
    // (Op een weg sneller, sinds 0.49.0; niet op de muur.)
    const stap = snelheid * dt * (o.opMuur || !this.muren ? 1 : this.muren.wegFactor(o.x, o.y));
    let aan = false;
    if (via === o.doel && afstand <= stap) {
      o.x = o.doel.x;
      o.y = o.doel.y;
      // Aangekomen: het meten van vooruitkomen begint opnieuw bij de volgende tocht.
      volgVoortgang(o.voortgang, o.x, o.y, false, snelheid, dt);
      if (punt) {
        o.route.shift();
        // Op een trap (de voet met boven als volgende) of op de muur telt hij als "boven".
        this.zetOpMuur(o, punt.boven || (o.route[0]?.boven ?? false));
      }
      if (o.route.length === 0) {
        o.stand = 'thuis';
        aan = true;
        if (o.tent && o.naar === 'tent' && o.taak === 'thuis') o.beeld.setRotation(this.tenten.standPlek(o.tent, o.plek).hoek);
      }
    } else if (afstand > 0) this.zetStap(o, dx / afstand, dy / afstand, Math.min(stap, afstand), snelheid, dt);
    else if (via === o && !o.opMuur) this.duwStilstaand(o);
    this.zetBeeld(o);
    return aan;
  }

  /** Een stap van `stap` lang in de richting (rx, ry), en niet door gebouwen, water, een gracht of het vuur (sinds 0.55.0 apart). */
  private zetStap(o: Overlevende, rx: number, ry: number, stap: number, snelheid: number, dt: number): void {
    // Vastzitten (sinds 0.24.1): komt hij een tijdje nauwelijks vooruit, dan even schuin om het obstakel heen. Daarna
    // (sinds 0.55.0) een nieuwe route, want hij staat nu ergens anders.
    const liepOm = o.voortgang.omweg > 0;
    const omweg = !o.opMuur && volgVoortgang(o.voortgang, o.x, o.y, true, snelheid, dt);
    if (liepOm && !omweg) this.zoekOpnieuw(o);
    const r = omweg ? stuurRichting(o.voortgang, rx, ry) : { x: rx, y: ry };
    o.x += r.x * stap;
    o.y += r.y * stap;
    if (!o.doelZombie) o.beeld.setRotation(Math.atan2(r.y, r.x));
    if (o.opMuur) return;
    this.tenten.duwWeg(o, 10);
    landschap.duwUit(o, 10);
    this.muren?.duwUitGracht(o, 10);
    this.nietDoorHetVuur(o, rx, ry);
  }

  /**
   * Het kampvuur is vast (sinds 0.18.0): staat hij erin, dan naar de rand, met een stapje opzij in zijn looprichting
   * (zo loopt hij eromheen in plaats van ertegenaan te blijven staan).
   */
  private nietDoorHetVuur(o: Overlevende, rx: number, ry: number): void {
    const ring = instellingen.kampvuur.botsStraal + instellingen.overlevenden.straal;
    const dx = o.x - this.vuur.x;
    const dy = o.y - this.vuur.y;
    const d = Math.hypot(dx, dy);
    if (d >= ring) return;
    const nx = d > 0.001 ? dx / d : 1;
    const ny = d > 0.001 ? dy / d : 0;
    // Opzij: de kant waar hij al heen wilde (loodrecht op de lijn naar het vuur).
    const kant = Math.sign(rx * -ny + ry * nx) || 1;
    o.x = this.vuur.x + nx * ring - ny * kant * 2;
    o.y = this.vuur.y + ny * ring + nx * kant * 2;
  }

  /** De stammen op zijn rug (dwars over zijn schouders, zoals bij de held), alleen als het aantal verandert. */
  private zetRug(o: Overlevende): void {
    o.dragerStammen = o.stammen;
    const d = this.drager(o);
    const zichtbaar = Math.min(3, o.stammen);
    // (De bijl blijft het laatste kind; de stammen staan ervoor.)
    const isStam = (x: Phaser.GameObjects.GameObject) => x !== o.dragerBijl && x !== o.dragerBundel;
    let stammen = d.list.filter(isStam) as Phaser.GameObjects.Image[];
    while (stammen.length < zichtbaar) {
      const i = stammen.length;
      const stam = uiterlijk.stam(this.scene).setPosition(-8 - i * 4, (i % 2) * 2 - 1).setRotation(Math.PI / 2 + (i % 2 ? 0.08 : -0.08));
      d.addAt(stam.setScale(stam.scaleX * 0.85), 0);
      stammen = d.list.filter(isStam) as Phaser.GameObjects.Image[];
    }
    stammen.forEach((s, i) => s.setVisible(i < zichtbaar));
    d.setVisible(o.beeld.visible);
  }

  /** Het bundeltje op zijn rug tonen of verbergen (sinds 0.42.0). */
  private zetBundel(o: Overlevende, zien: boolean): void {
    const d = this.drager(o);
    if (!o.dragerBundel) {
      o.dragerBundel = this.scene.add.image(-3, 8, bundelPlaatje(this.scene)).setScale(0.27);
      d.add(o.dragerBundel);
    }
    o.dragerBundel.setVisible(zien);
    d.setVisible(o.beeld.visible);
  }

  private drager(o: Overlevende): Phaser.GameObjects.Container {
    if (!o.drager) o.drager = this.scene.add.container(o.x, o.y).setDepth(this.diepte + 0.5);
    return o.drager;
  }

  /** Een houthakker slaat met zijn bijl (sinds 0.23.0): een korte zwaai langs zijn voorkant, zoals de held. */
  zwaai(o: Overlevende): void {
    if (!o.beeld.visible) return;
    const d = this.drager(o);
    if (!o.dragerBijl) {
      o.dragerBijl = this.scene.add.image(0, 0, icoonTextuur(this.scene, 'hakbijl', 40 * scherm.scherpte)).setDisplaySize(20, 20).setOrigin(0.2, 0.8);
      d.add(o.dragerBijl);
    }
    const bijl = o.dragerBijl;
    this.scene.tweens.killTweensOf(bijl);
    bijl.setVisible(true).setPosition(8, 0).setRotation(-1.2);
    this.scene.tweens.add({ targets: bijl, rotation: 1.1, duration: 260, ease: 'Cubic.easeIn', onComplete: () => bijl.setVisible(false) });
  }

  private zetBeeld(o: Overlevende): void {
    o.beeld.setPosition(o.x, o.y);
    o.drager?.setPosition(o.x, o.y).setRotation(o.beeld.rotation).setVisible(o.beeld.visible);
    o.gloed?.setPosition(o.x, o.y).setVisible(o.beeld.visible);
    o.hongerTeken.setPosition(o.x, o.y - 30);
    o.levenBalk.beeld.setPosition(o.x, o.y - 23);
  }

  /** Voor de beelden die niet lopen: de plek van het hongerteken klopt pas na het verschijnen. */
  zetBeelden(): void {
    for (const o of this.lijst) this.zetBeeld(o);
  }
}
