// "Hoe ziet X eruit?" Eén ingang voor het uiterlijk van alles in het spel.
// Figuren tekenen zichzelf nooit rechtstreeks, maar vragen het hier op.
//
// Fase 1: simpele vormen (vormen.ts).
// Fase 4: vervang de regel onderaan door de versie met echte plaatjes (plaatjes.ts).
//         De spelregels veranderen daarbij niet.

import Phaser from 'phaser';
import type { VoorwerpNaam } from '../systemen/voorwerpen';
import type { Kleur } from '../stijl/palet';
import type { ZombieNaam } from '../config/zombies';
import type { HuisSoort } from '../systemen/taaksoort';
import type { Landschap } from '../systemen/landschap';
import { type PoortStijl, vormen } from './vormen';
import type { GeschilderdSoort } from './gebouwVerf';

/** Het kampvuur, met knoppen voor hoe het erbij staat. */
export interface VuurBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Hoe groot de vlam is: 1 = vol, kleiner = zwakker. */
  grootte(deel: number): void;
  /** Kort oplichten omdat het geraakt wordt. */
  geraakt(seconden: number): void;
  /** Hoe sterk de gloed (lichtcirkel) rond het vuur is: 1 = 's nachts, 0 = overdag (geen gloed). */
  gloed(sterkte: number): void;
  /** Uitgaan: alleen nog smeulende kolen. */
  doof(): void;
  /** Weer aansteken. */
  ontsteek(): void;
}

/** De levensbalk van het kampvuur, bovenin beeld. */
export interface Levensbalk {
  beeld: Phaser.GameObjects.Container;
  /** Nieuw leven (0 tot 1). Het "nagloeien" zakt daarna rustig mee. */
  zet(deel: number): void;
  /** Elke beeldstap aanroepen, dt in seconden. */
  bijwerken(dt: number): void;
}

/** Iets dat kan oplichten of vervagen (de effecten in stijl/gevoel.ts werken hiermee). */
export type Laagje = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle &
  Phaser.GameObjects.Components.Visible &
  Phaser.GameObjects.Components.Depth;

/** De held. Het beeld draait mee; de onderdelen kunnen oplichten. */
export interface HeldBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Laagje over de held dat oplicht als hij geslagen wordt (begint onzichtbaar). */
  oplicht: Laagje;
  /** Vuurflits aan de loop (begint onzichtbaar). */
  vuurflits: Laagje;
  /** Waar de loop eindigt, vanaf het midden, kijkend naar rechts. */
  loopLengte: number;
  /** Neervallen of weer opstaan. */
  neer(ligt: boolean): void;
  /** Wat hij in zijn hand heeft: pistool, mes, bijl of (bij een rots, sinds 0.58.0) het houweel. */
  inHand(voorwerp: Voorwerp): void;
  /** Eén duidelijke zwaai met wat hij vasthoudt (mes, bijl of houweel), in zoveel seconden. */
  zwaai(seconden: number): void;
  /** Bukken en rommelen (looten), of weer rechtop staan. */
  buk(aan: boolean): void;
  /** Een lantaarn aan zijn riem (sinds 0.30.0), of niet. */
  lantaarn(aan: boolean): void;
}

/** Wat de held kan vasthouden (en wat er in een vakje kan staan). Sinds 0.30.0 ook zijn lantaarn. */
export type Voorwerp = VoorwerpNaam;

/** Een vakje met een voorwerp: het vakje onderin (wat de held vasthoudt) en de vakjes in de rij erboven. */
export interface Vakje {
  beeld: Phaser.GameObjects.Container;
  /** Oranje rand (vastgehouden, of je duim staat erop). */
  zetGekozen(aan: boolean): void;
  /** Wat erin staat (null = leeg, het vakje is dicht). Met `wissel` klapt het oude plaatje zichtbaar om. */
  zetInhoud(voorwerp: Voorwerp | null, wissel: boolean): void;
  /** Even opvallen (bijvoorbeeld als er iets nieuws bij komt). */
  val(): void;
  /** Een streepje onderin in de kleur van de zeldzaamheid (sinds 0.30.0), of geen (null). */
  zetZeldKleur(kleur: number | null): void;
}

/**
 * Een zombie. Sinds 0.52.0 één plaatje (geen houder met delen): met 200 zombies scheelt dat veel tekenwerk. Het
 * oplichten is een los laagje dat de zombie zelf meeneemt (Zombie.teken).
 */
export interface ZombieBeeld {
  beeld: Phaser.GameObjects.Image;
  /** Laagje dat kort licht opflitst bij een treffer (begint onzichtbaar). */
  oplicht: Laagje;
  /** De schaal van het plaatje bij grootte 1 (het is fijner geschilderd dan het getoond wordt). */
  schaal: number;
}

/** De muntenteller bovenin: een blikje met munten en het getal ernaast. */
export interface MuntenTeller {
  beeld: Phaser.GameObjects.Container;
  /** Het blikje (hier vliegen munten naartoe; het tikt op bij elke munt). */
  blikje: Phaser.GameObjects.Container;
  getal: Phaser.GameObjects.Text;
}

/** Een teller met een plaatje ervoor (bijvoorbeeld de kogels). */
export interface Teller {
  beeld: Phaser.GameObjects.Container;
  /** Het plaatje (tikt op als het getal verandert). */
  icoon: Phaser.GameObjects.Container;
  getal: Phaser.GameObjects.Text;
}

/** Een tent (B3). Sinds 0.15.0 alleen om te slapen (het eten gaat in de proviand). */
export interface TentBeeld {
  beeld: Phaser.GameObjects.Container;
}

/** De proviand (sinds 0.15.0): een kist of een hut, met de blikjes eten die erin liggen (zichtbaar). */
export interface ProviandBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Zoveel eten ligt erin (van de `max` plekken). */
  zetEten(aantal: number, max: number): void;
}

/** Een lichtplek in de nacht (wereldpunten). */
export interface Lichtje {
  x: number;
  y: number;
  straal: number;
  /** Licht van onder een boom (sinds 0.51.0): in het midden houdt de kruin het tegen. */
  ring?: boolean;
}

/** Dag en nacht over de hele wereld: donker met gaten van licht, of warm daglicht. */
export interface Sfeer {
  /**
   * Elke beeldstap tekenen. `beeld` = wat de camera ziet (wereldpunten),
   * `nacht` = 0 (dag) tot 1 (nacht), `lichten` = de lichtplekken.
   */
  teken(beeld: Phaser.Geom.Rectangle, nacht: number, lichten: readonly Lichtje[]): void;
}

/** Een klein balkje (bijvoorbeeld het leven van de held, boven zijn hoofd). */
export interface KleineBalk {
  beeld: Phaser.GameObjects.Container;
  zet(deel: number): void;
}

/** Het landschap in de scène (sinds 0.27.0). */
export interface LandschapBeeld {
  werkBij(beeld: Phaser.Geom.Rectangle, tijd: number): void;
  /**
   * Om te meten (sinds 0.46.0): zoveel geschilderde stukken in het geheugen (en hooguit), zoveel MB, zoveel ms
   * schilderen in het laatste beeld, en zoveel stukken in totaal geschilderd.
   */
  meting(): { stukken: number; maxStukken: number; mb: number; ms: number; geschilderd: number };
}

export interface Uiterlijk {
  /** De ondergrond van de kaart: gras, met kampgrond rond het midden. */
  grond(scene: Phaser.Scene, breedte: number, hoogte: number, vakje: number): void;
  /**
   * Rivier, bergen en heuvels (sinds 0.26.0; geschilderd sinds 0.27.0): één keer neergezet. Elk beeld `werkBij` met
   * wat er in beeld is (alleen dat wordt getekend) en de tijd (voor de schittering op het water).
   */
  landschap(scene: Phaser.Scene, land: Landschap): LandschapBeeld;
  /** Eén boom, van bovenaf: een kruin met straal `kruin`. `variant` (0 tot 1) kiest een van de vormen en de draaiing. */
  boom(scene: Phaser.Scene, x: number, y: number, kruin: number, variant: number): Phaser.GameObjects.Image;
  /** Een bestaand boomplaatje opnieuw neerzetten als een andere boom (sinds 0.46.0: plaatjes uit een voorraad). */
  zetBoom(beeld: Phaser.GameObjects.Image, x: number, y: number, kruin: number, variant: number): Phaser.GameObjects.Image;
  /** Een stam op de grond (van een omgehakte boom), liggend van links naar rechts. */
  stam(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een blok steen (sinds 0.26.0): op de grond, op de rug, in de lucht. */
  steenBlok(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een rots om steen uit te hakken (sinds 0.26.0), in een van vier varianten. */
  rots(scene: Phaser.Scene, variant: number): Phaser.GameObjects.Image;
  /** Het plaatje (de textuursleutel) van een stuk stenen muur (sinds 0.26.0), even groot als een houten stuk. */
  steenMuurTextuur(scene: Phaser.Scene): string;
  /**
   * Een bouwwerk (K9 en K10), met het midden in (0, 0). Een muur ligt horizontaal en is één vakje lang (plus een halve
   * paal aan elke kant): draai en rek hem langs het stuk muur. 'plan' = doorschijnende blauwe tekening, 'fout' = rood.
   */
  bouwStuk(scene: Phaser.Scene, soort: 'muur' | 'opslag' | 'tent' | 'hut' | 'proviand' | 'keuken' | HuisSoort | 'fakkel' | 'brug' | 'muurtoren' | 'uitkijktoren' | 'straat' | 'gracht' | 'tunnel' | 'munitiekist' | 'val', stijl: 'hout' | 'plan' | 'fout'): Phaser.GameObjects.Image;
  /** Het plaatje (de textuursleutel) van een val die af is (sinds 0.53.0), met `inhoud` zombies erin (0 = alleen spiesen). */
  valTextuur(scene: Phaser.Scene, inhoud: number): string;
  /** Het plaatje (de textuursleutel) van een droge gracht die af is (sinds 0.50.0). */
  grachtTextuur(scene: Phaser.Scene): string;
  /** Het plaatje (de textuursleutel) van een kanaal: een gracht die vol water liep (sinds 0.50.0). */
  kanaalTextuur(scene: Phaser.Scene): string;
  /**
   * De ingang van een tunnel (sinds 0.50.0): een donker gat met een houten lijst. Het draaipunt ligt midden op de
   * buitenkant; draai hem zo dat x de berg in wijst.
   */
  tunnelMond(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een paal op een knooppunt van muren (sinds 0.12.0), van boven gezien, `maat` beeldpunten breed. Midden in (0, 0). */
  muurPaal(scene: Phaser.Scene, maat: number): Phaser.GameObjects.Image;
  muurNaad(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** De poort (sinds 0.18.1): een deur is even groot als een stuk muur. */
  poortTextuur(scene: Phaser.Scene, stijl: PoortStijl): string;
  /**
   * Een trap tegen een muur (sinds 0.16.0), van boven gezien: `lengte` langs de muur, `breedte` uit de muur.
   * In het plaatje loopt x van de voet (0, op de grond) naar boven (lengte, bij de bovenkant van de muur); y = 0 ligt
   * tegen de muur.
   */
  trap(scene: Phaser.Scene, lengte: number, breedte: number): Phaser.GameObjects.Image;
  /** De overloop bovenaan een trap (sinds 0.23.0): een klein vierkant blokje op de muur, `maat` breed. */
  overloop(scene: Phaser.Scene, maat: number): Phaser.GameObjects.Image;
  /**
   * Scheuren in hout (sinds 0.24.0): over een beschadigd bouwwerk, `breed` x `hoog` beeldpunten (sinds 0.28.0 zo groot
   * als het gebouw, met meer scheuren op een groter gebouw). `zwaar`: meer en grotere scheuren.
   */
  scheuren(scene: Phaser.Scene, breed: number, hoog: number, zwaar: boolean): Phaser.GameObjects.Image;
  /**
   * Een gebouw zoals het af is (sinds 0.28.0), geschilderd: het draaipunt is het midden van het vaste deel, de ingang
   * rechts. `hoek`: hoe het gedraaid staat (licht en schaduw komen dan van de goede kant).
   */
  gebouw(scene: Phaser.Scene, soort: GeschilderdSoort, hoek: number): Phaser.GameObjects.Image;
  /**
   * Alleen het plaatje (de sleutel) van een geschilderd gebouw in deze hoek (sinds 0.49.0, deel I): om een gebouw een
   * ander plaatje van dezelfde maat te geven (een stenen toren, het volgende niveau van je woning).
   */
  gebouwTextuur(scene: Phaser.Scene, soort: GeschilderdSoort, hoek: number): string;
  /** Een bundel opgevouwen lappen (sinds 0.28.0), voor in de opslag. Midden in (0, 0). */
  lapBundel(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een pijl (sinds 0.24.0) die naar rechts wijst: in een bouwtekening de ingang (gedraaid zodat hij naar binnen wijst). */
  ingangPijl(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een drempel (sinds 0.24.0): een plank vóór de ingang van een gebouw dat af is, `lengte` lang (staand). */
  drempel(scene: Phaser.Scene, lengte: number): Phaser.GameObjects.Image;
  /** De bouwgrens: een cirkel (midden in (0, 0)), alleen te zien tijdens het bouwen. */
  bouwGrens(scene: Phaser.Scene, straal: number): Phaser.GameObjects.Image;
  /** Een houtsnipper bij het hakken (nummer = welke soort). */
  houtsnipper(scene: Phaser.Scene, nummer: number): Laagje;
  /** Een steensplinter bij het hakken in een rots (sinds 0.58.0). */
  steensplinter(scene: Phaser.Scene, nummer: number): Laagje;
  /** Het kampvuur, met gloed en vonken. */
  kampvuur(scene: Phaser.Scene, x: number, y: number): VuurBeeld;
  /** De held, kijkend naar rechts (draaien doet het spel). */
  held(scene: Phaser.Scene, x: number, y: number): HeldBeeld;
  /** Het levensbalkje boven de held. */
  heldBalk(scene: Phaser.Scene): KleineBalk;
  /** Het teken boven het hoofd bij honger (B4): een leeg blikje op een donker rondje met een roestrode rand. */
  hongerTeken(scene: Phaser.Scene): Phaser.GameObjects.Container;
  /** Een zombie in de kleur van zijn soort, kijkend naar rechts. */
  /** Een zombie van deze soort (sinds 0.37.0 per soort geschilderd). */
  zombie(scene: Phaser.Scene, soort: ZombieNaam): ZombieBeeld;
  /** Eén munt (op de grond, of vliegend naar de teller). */
  munt(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** De muntenteller; `getal` is de tekst met het aantal. */
  muntenTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): MuntenTeller;
  /** De kogelteller; `getal` is de tekst met het aantal. */
  kogelTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** De eten-teller (B3): een blikje met een etiket. */
  etenTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** De houtteller (0.11.0): drie gestapelde stammen, van de zaagkant gezien. */
  houtTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** De teller voor steen (sinds 0.26.0). */
  steenTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** De teller voor schroot (sinds 0.32.0). */
  schrootTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** De lappen-teller (B5): een stapeltje opgevouwen lappen stof. */
  lappenTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** Eén lap stof (B5), klein, bijvoorbeeld als hij naar een tent vliegt. Midden in (0, 0). */
  lap(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Een tent van boven gezien (B3; sinds 0.28.0 geschilderd, 1 x 1 vakje), gedraaid over `hoek`. Midden in (0, 0). */
  tent(scene: Phaser.Scene, hoek: number, hut?: boolean): TentBeeld;
  /** De proviand (sinds 0.15.0): de kist of de hut, midden in (0, 0), ingang rechts, met de blikjes erin. */
  proviand(scene: Phaser.Scene, soort: 'kist' | 'hut' | 'keuken', hoek: number): ProviandBeeld;
  /**
   * Een klein hongerbalkje (sinds 0.15.0), even breed als het levensbalkje van de held. Zuinig: twee vaste plaatjes
   * (rand en vulling); `zet` rekt alleen de vulling uit, er wordt niets opnieuw getekend.
   */
  hongerBalk(scene: Phaser.Scene): KleineBalk;
  /** Een dode zombie die op de grond ligt, in de kleur van zijn soort, met het hoofd naar rechts. */
  lichaam(scene: Phaser.Scene, kleur: Kleur): Phaser.GameObjects.Container;
  /** Een klein balkje boven een lichaam dat volloopt tijdens het looten. */
  lootBalk(scene: Phaser.Scene): KleineBalk;
  /** Een vakje met een voorwerp; `getal` staat in de hoek als er een pistool in staat (de kogels). */
  /** Een vakje met een voorwerp. `vergroting`: hoeveel groter het nog getoond wordt (dan blijft het icoon scherp). */
  vakje(scene: Phaser.Scene, maat: number, getal: Phaser.GameObjects.Text | null, vergroting?: number): Vakje;
  /**
   * De gloed achter een gevonden voorwerp (B2): een zachte gloed met langzaam draaiende stralen, in de kleur van de
   * zeldzaamheid. Twee vaste plaatjes (eenmalig getekend) die alleen een tint krijgen: zuinig.
   */
  vondstGloed(scene: Phaser.Scene, kleur: Kleur, maat: number): Phaser.GameObjects.Container;
  /** Het dunne ervaringsbalkje in de HUD (zo ver ben je naar het volgende verbeterpunt). */
  ervaringsBalk(scene: Phaser.Scene, breedte: number): KleineBalk;
  /** Een rond balkje dat volloopt (bijvoorbeeld bij vinger vasthouden). */
  voortgangsRing(scene: Phaser.Scene, straal: number): KleineBalk;
  /** De sfeerlaag voor dag en nacht, op deze diepte. */
  sfeer(scene: Phaser.Scene, diepte: number): Sfeer;
  /** Een kogel: een kort, fel streepje, vliegend naar rechts. */
  kogel(scene: Phaser.Scene): Laagje;
  /** Eén snipper van een uiteengevallen zombie (kleur kiest het uiterlijk zelf, nummer = welke soort). */
  snipper(scene: Phaser.Scene, nummer: number): Laagje;
  /** Pijltje aan de schermrand naar een zombie buiten beeld, wijzend naar rechts. */
  pijltje(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /**
   * Sinds 0.31.0: de pijl naar een zombie die een wachter met een radio meldde (groter en feller groen, met een lichte
   * rand), wijzend naar rechts; en het tekentje boven zo'n zombie als hij in beeld is (een punt naar beneden).
   */
  meldPijl(scene: Phaser.Scene): Phaser.GameObjects.Image;
  meldTeken(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /**
   * Een overlevende (B7), van boven gezien: één vast plaatje (zuinig). Kijkt naar rechts bij hoek 0. Sinds 0.47.0:
   * `commandeur` geeft een commandeur (een grijze jas en een pet).
   */
  overlevende(scene: Phaser.Scene, commandeur?: boolean): Phaser.GameObjects.Image;
  /**
   * Sinds 0.48.0 (deel H): de handelaar, van boven gezien (een brede hoed en een grote rugzak): één vast plaatje. Kijkt
   * naar rechts bij hoek 0.
   */
  handelaar(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Sinds 0.48.0: het bordje naast de handelaar (een plankje aan een paaltje met handgeschreven tekst). */
  handelBordje(scene: Phaser.Scene, tekst: string): Phaser.GameObjects.Container;
  /** Pijl aan de schermrand naar een overlevende die wacht (B7). */
  mensenPijl(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Grote rode pijl aan de schermrand naar het kampvuur (als het buiten beeld wordt aangevallen), wijzend naar rechts. */
  vuurPijl(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** De pijl van de tutorial (sinds 0.45.0): warm geel met een donkere rand, wijzend naar rechts; de oorsprong is de punt. */
  tutorialPijl(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Testmenu: een merkteken op een plek waar een zombie kan verschijnen. */
  verschijnplek(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** Levensbalk van het kampvuur, met het woordje ervoor. */
  levensbalk(scene: Phaser.Scene, breedte: number, label: Phaser.GameObjects.Text): Levensbalk;
  /** Een knop om op te drukken (van boven bekeken: een stuk hout met verf). */
  knop(scene: Phaser.Scene, breedte: number, hoogte: number, tekst: Phaser.GameObjects.Text): Phaser.GameObjects.Container;
  /** De zwevende joystick: de ring (basis) en de duimknop. */
  joystick(scene: Phaser.Scene, straal: number): { basis: Phaser.GameObjects.Container; knop: Phaser.GameObjects.Container };
  /** Een houten bord met tekst erop (meldingen en menu's). */
  bord(scene: Phaser.Scene, breedte: number, hoogte: number, tekst: Phaser.GameObjects.Text): Phaser.GameObjects.Container;
}

export const uiterlijk: Uiterlijk = vormen;
