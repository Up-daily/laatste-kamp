// Alles wat over de speelwereld heen ligt: levensbalk van het vuur, nachtnummer, kogel- en muntenteller,
// het vakje onderin (wat de held vasthoudt; vegen kiest uit de rij spullen die erboven openklapt), wat je vond bij het looten,
// ervaringspunten ("+XP", het balkje en het bord "Held" om verbeterpunten te besteden),
// overdag de dagklok, het geheime gebaar voor de testmodus (tikken of vasthouden),
// het bordje "Nieuwe versie beschikbaar" (overdag of in de pauze),
// titel, joystick, pijltjes naar zombies buiten beeld, de aftelling als de held dood is,
// het bord "De zon komt op", overdag de knop "Start de nacht",
// de pauzeknop met het pauzebord, het game over-bord, het testmenu (met de TEST-knop) en de melding bij dwars houden.
// Deze camera beweegt niet mee; posities zijn in gewone beeldpunten vanaf linksboven.
// De camera tekent alles op hele schermpixels (roundPixels): anders worden teksten op een halve pixel wazig.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet, zeldzaamheidKleur } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten, taal, vasteParen, zetTaal } from '../teksten/taal';
import { nieuws } from '../teksten/nieuws';
import { bewaarOudeOpslag, leesOpslag, wisOpslag, type Opgeslagen } from '../systemen/bewaren';
import { bewaar, lees } from '../systemen/opslag';
import { uiterlijk, type KleineBalk, type Levensbalk, type MuntenTeller, type Teller, type Vakje } from '../uiterlijk/uiterlijk';
import { tekenPistool } from '../uiterlijk/vormen';
import { icoon, icoonTextuur, rondPlaatje, type IcoonNaam } from '../uiterlijk/iconen';
import { VERBRUIK, type Verbruik } from '../systemen/verbruik';
import { BOUW_MODI, LOOT_MODI } from '../systemen/werkModus';
import { klokTekst, klokStap } from '../systemen/klok';
import { isErEenNieuweVersie, laadNieuweVersie, versie, versieDatum } from '../systemen/versie';
import { zeldzaamheden, type WapenNaam, type Zeldzaamheid } from '../config/wapens';
import { OPSLAG_SOORTEN, type OpslagSoort } from '../systemen/opslagInhoud';
import { eigenschappen, trede, VERZAMELING, VOORWERP_NAMEN, type Eigenschap, type Voorwerp, type VoorwerpNaam } from '../systemen/voorwerpen';
import { gesorteerd, KLEDING, vakVan, VAKKEN, type Kleding } from '../systemen/uitrusting';
import { verzameling } from '../systemen/verzameling';
import type { DagVondst } from '../systemen/Taken';
import { verbeteringen, type Verbetering } from '../systemen/Ervaring';
import { totGedraaid } from '../systemen/draai';
import { meetgegevens } from '../systemen/meten';
import { Joystick } from '../menu/Joystick';
import { Knijpen } from '../menu/Knijpen';
import { Voorraden, VOORRADEN_SCHIK } from '../menu/Voorraden';
import { geluid } from '../systemen/Geluid';
import { meting, nieuweStand, zetRust } from '../systemen/zuinig';
import { meetGeheugen } from '../systemen/geheugen';
import type { Bouwwerk, GebouwSoort, GraafSoort, Vorm } from '../systemen/Bouwwerken';
import type { Tent } from '../systemen/Tenten';
import { isTaak, isWerkplek, TAAK_SOORTEN, type HuisSoort, type WerkSoort } from '../systemen/taaksoort';
import { HOOGSTE_NIVEAU, kostenNaar } from '../systemen/woning';
import { kanAlarm, kanMastBouwen } from '../systemen/omroep';
import { kanStationBouwen } from '../systemen/radiostation';
import { scherm, isDwars, nieuweScherpte, SCHERM_VERANDERD, zetToetsenbordOpen } from '../scherm';
import { spaartBatterij, zetBatterijSparen } from '../systemen/batterij';
import { Invoervelden, Naamveld } from '../menu/Invoervelden';
import type { Overlevende } from '../systemen/Overlevenden';
import { ditApparaat, verstuur } from '../systemen/feedback';
import { isTestmodus, kiesManifest, zetTestmodusAan, zetTestmodusUit } from '../systemen/proefomgeving';
import {
  ALARM,
  HAMER_NODIG,
  HOUWEEL_NODIG,
  OPSLAG_VOL,
  AVOND_BEGONNEN,
  KAMP_GEGROEID,
  GEBOUW_KAPOT,
  BUIT,
  ETEN_GELEGD,
  GEGETEN,
  NIET_GEGETEN,
  HONGER_OVER,
  OVERLEVENDEN_VERSCHENEN,
  HANDELAAR_KOMT,
  AANGESLOTEN,
  OVERLEVENDEN_HONGER,
  OVERLEVENDE_DOOD,
  OVERLEVENDEN_WEG,
  OVERLEVENDE_GEVLUCHT,
  GEREEDSCHAP,
  KEUZE,
  BIJL_BLIJFT,
  DAG_VONDST,
  XP,
  DAG_BEGONNEN,
  GAME_OVER,
  MUNT_GEPAKT,
  NACHT_BEGONNEN,
  OPNIEUW_BEGONNEN,
  ZON_OP,
  VERKENNER_MELDING,
  BAAS_KOMT,
  NIEUWE_ZOMBIEKAART,
  type NachtVerslag,
  type SpelScene,
} from './SpelScene';
import { KANTEN, type Kant } from '../systemen/nachtplan';
import { AFWIJKEN, DOEL_KEUZES, KOGEL_GRENZEN, SPECIALITEITEN, volgende } from '../systemen/commandeur';
import { ZOMBIE_NAMEN, type ZombieNaam } from '../config/zombies';
import { zombieTextuur } from '../uiterlijk/zombieVerf';

/** Het feedbackbordje (sinds 0.22.0): maat zonder schalen. */
/** Het pauzebord: zo hoog (sinds 0.57.0 met "Batterij sparen" erbij). */
const PAUZE_HOOG = 626;
const FEEDBACK_BREED = 300;
const FEEDBACK_HOOG = 470;

/**
 * De bouwstanden: muren trekken (sinds 0.49.0 ook wegen: dan staat bouw.straatModus aan), een gebouw slepen, weghalen,
 * of tikken op een stuk muur (poort, muurtoren) of (sinds 0.49.0) op een houten muurtoren (die wordt van steen).
 */
type BouwModus = 'muur' | GebouwSoort | 'weg' | 'poort' | 'muurtoren' | 'steentoren';

/** Het icoon van een werkplek (sinds 0.49.0: de steengroeve heeft het houweel; de andere hun eigen icoon). */
function werkIcoon(soort: WerkSoort): IcoonNaam {
  return soort === 'steengroeve' ? 'houweel' : soort;
}

/** Is deze bouwstand een gebouw (tent, opslag of proviandhut) dat je als geheel sleept en draait? */
function isGebouw(modus: BouwModus): modus is GebouwSoort {
  return (
    modus === 'opslag' ||
    modus === 'tent' ||
    modus === 'hut' ||
    modus === 'proviand' ||
    modus === 'keuken' ||
    modus === 'wapenkamer' ||
    modus === 'fakkel' ||
    modus === 'munitiekist' ||
    modus === 'val' ||
    modus === 'brug' ||
    modus === 'uitkijktoren' ||
    modus === 'omroepmast' ||
    modus === 'radiostation' ||
    modus === 'woning' ||
    isTaak(modus)
  );
}

/** De groepen van het bouwbord (sinds 0.38.0), met een tabblad per groep. */
const BOUW_GROEPEN = ['wonen', 'werk', 'verdediging', 'overig'] as const;
/** De hoogte van het bouwbord met vier rijen knoppen; elke rij meer is 78 erbij (sinds 0.54.0). */
const BOUWBORD_HOOG = 532;
type BouwGroep = (typeof BOUW_GROEPEN)[number];
/** De groepen van het testmenu (sinds 0.38.0). */
const TEST_GROEPEN = ['tijd', 'spullen', 'kamp', 'mensen', 'zombies', 'overig'] as const;
type TestGroep = (typeof TEST_GROEPEN)[number];
/** De onthouden groep, of de eerste als er niets (bruikbaars) onthouden is. */
function kiesGroep<T extends string>(waarde: string | null, groepen: readonly T[]): T {
  return groepen.find((g) => g === waarde) ?? groepen[0];
}

const BALK_BREEDTE = 250;
/** Hoogte van de bovenste regel (dag of nacht met de klok links, de pauzeknop rechts). */
const BOVEN_REGEL = 40;
/** Ruimte onder de voorraden voor de vuurbalk (die alleen verschijnt als het vuur schade heeft). */
const VUUR_REGEL = 26;
/** Breedte van de rij dagknoppen (Held, Bouwen, Start de nacht). */
const DAG_RIJ = 380;
/** De maat van het verzamelmenu (sinds 0.30.0). */
/** Het verzamelmenu: per voorwerp een rij (sinds 0.58.0 dertien voorwerpen, dus kleinere rijen), dan de zombies. */
const VERZAMEL_RIJ = 39;
const VERZAMEL_VAK = 34;
const VERZAMEL_BORD = { breedte: 330, hoogte: 116 + VERZAMELING.length * VERZAMEL_RIJ + 150 };
/** De kaart van een zombiesoort (sinds 0.37.0): maat zonder schalen. */
const ZOMBIE_KAART = { breedte: 290, hoogte: 384 };
/** Nooit meer munten tegelijk in de lucht naar de teller; de rest telt meteen. */
const MAX_VLIEGENDE_MUNTEN = 60;
/** De gewone breedte van het meldingbordje; een langere tekst maakt het breder. */
const MELDING_BREEDTE = 230;

export class HudScene extends Phaser.Scene {
  private spel!: SpelScene;
  private titel!: Phaser.GameObjects.Text;
  private ondertitel!: Phaser.GameObjects.Text;
  private joystick!: Joystick;
  /** Zoomen door met twee vingers te knijpen. */
  private knijpen!: Knijpen;
  private balk!: Levensbalk;
  private balkDeel = 1;
  private nachtTekst!: Phaser.GameObjects.Text;
  private teller!: MuntenTeller;
  private getoond = -1;
  /** Munten die nog onderweg zijn naar de teller. */
  private inVlucht = 0;
  /** Bonusmunten die de teller nog moet optellen. */
  private nogTeTellen = 0;
  private telVanaf = 0;
  private volgendeVertrek = 0;
  /** Zwevende tekstjes die klaar zijn, per inhoud, om opnieuw te gebruiken. */
  private readonly vrijeZweefTeksten = new Map<string, Phaser.GameObjects.Text[]>();
  private readonly vliegMunten: Phaser.GameObjects.Image[] = [];
  private rijOnder = 0;
  private readonly pijltjes: Phaser.GameObjects.Image[] = [];
  /** Sinds 0.31.0: groene pijlen en tekentjes naar zombies die een wachter met een radio meldde (hergebruikt). */
  private readonly meldPijlen: Phaser.GameObjects.Image[] = [];
  private readonly meldTekens: Phaser.GameObjects.Image[] = [];
  /** Grote rode pijl naar het vuur, als het buiten beeld wordt aangevallen. */
  private vuurPijl!: Phaser.GameObjects.Image;
  /** Pijl aan de schermrand naar een overlevende die aan de rand van het bos wacht (B7). */
  private mensenPijl!: Phaser.GameObjects.Image;
  /** Testmodus: de snelheidsmeter (beelden per seconde en rekentijd per beeld). */
  private meter: Phaser.GameObjects.Text | null = null;
  private meterKlok = 0;
  /** Testmodus: het geheugen van de plaatjes (MB, sinds 0.32.1), om de paar seconden opnieuw geteld. */
  private meterGeheugen = 0;
  private meterGeheugenKlok = -Infinity;
  /**
   * Pijltjes aan de schermrand (sinds 0.33.0 te wisselen in het testmenu): naar alle zombies buiten beeld, of alleen
   * naar zombies die gemeld zijn (een wachter met radio, of sinds 0.35.0 een verkenner). Begint zoals in de instellingen.
   */
  pijltjesAlleenGemeld: boolean = instellingen.pijltjes.alleenGemeld;
  /** Bewakers op de muur (elk beeld opnieuw gevuld, voor de pijltjes; sinds 0.38.0). */
  private readonly muurWachters: { x: number; y: number }[] = [];
  private overLaag!: Phaser.GameObjects.Rectangle;
  private overBord!: Phaser.GameObjects.Container;
  private zonLaag!: Phaser.GameObjects.Rectangle;
  private zonBord!: Phaser.GameObjects.Container;
  private zonRegels: Phaser.GameObjects.Text[] = [];
  private testAan = false;
  private testmenu: Phaser.GameObjects.Container | null = null;
  /** Het gevonden voorwerp dat nu groot in beeld staat (B2), en hoe het weggaat. */
  private vondst: { beeld: Phaser.GameObjects.Container; wacht: Phaser.Time.TimerEvent; echt: boolean; weg: (meteen: boolean, vervangen?: boolean) => void } | null = null;
  /** Vondsten die wachten tot de vorige weg is (sinds 0.30.0: bijvoorbeeld een hakbijl en een lantaarn in één lichaam). */
  private vondstRij: (() => void)[] = [];
  /** "Toon alle gloeden" (testmenu): de wachttijden voor de volgende zeldzaamheid. */
  private gloedRij: Phaser.Time.TimerEvent[] = [];
  private testmenuHoogte = 0;
  private testmenuBreedte = 0;
  /** Meetblok boven het pauzebord (alleen testmodus). */
  private meetBlok: Phaser.GameObjects.Container | null = null;
  /** Punten die in het bord "Held" deze keer gezet zijn (die mag je terugzetten tot "Klaar"). */
  private readonly dezeKeer: Record<Verbetering, number> = { leven: 0, snelheid: 0, dragen: 0 };
  private tikken: number[] = [];
  private testKnop: Phaser.GameObjects.Container | null = null;
  private aftelBord!: Phaser.GameObjects.Container;
  private aftelTekst!: Phaser.GameObjects.Text;
  private aftelGetal = 0;
  private dwars = false;
  private dwarsLaag!: Phaser.GameObjects.Rectangle;
  private dwarsBord!: Phaser.GameObjects.Container;
  private gebaarTikken: number[] = [];
  private melding!: Phaser.GameObjects.Container;
  /** Hoe breed het meldingbordje nu is (sinds 0.27.0 groeit het mee met een lange tekst). */
  private meldingBreedte = MELDING_BREEDTE;
  private meldingHoogte = 54;
  // De tutorial (sinds 0.45.0, K22): een vaste melding bovenin, een pijl naar het doel en een gloed om de knop.
  private tutBord!: Phaser.GameObjects.Container;
  private tutTekst!: Phaser.GameObjects.Text;
  private tutBreedte = 0;
  private tutHoogte = 0;
  private tutId: string | null = null;
  private tutPijl!: Phaser.GameObjects.Image;
  /** De gloed om een knop (sinds 0.52.0 een vast plaatje in een houder; een nieuw plaatje alleen bij een andere maat). */
  private tutRing!: Phaser.GameObjects.Container;
  private tutRingMaat = '';
  /** De duim: een kring en een stip die heen en weer schuift (vaste plaatjes, sinds 0.52.0). */
  private tutDuim!: Phaser.GameObjects.Container;
  private tutDuimStip!: Phaser.GameObjects.Image;
  private tutBouwKnop!: Phaser.GameObjects.Container;
  private tutBouwGloed: Phaser.GameObjects.Container | null = null;
  private tutKnopTekst!: Phaser.GameObjects.Text;
  private meldingTekst!: Phaser.GameObjects.Text;
  private dagKnoppen!: Phaser.GameObjects.Container;
  /** De knoppen onderin die 's nachts weg zijn ("Held" en "Start de nacht"; sinds 0.40.0). */
  private alleenOverdag: Phaser.GameObjects.Container[] = [];
  /** "Laat vallen" (sinds 0.40.0): zichtbaar als de held iets draagt. */
  private valKnop!: Phaser.GameObjects.Container;
  /** De snelheid, naast de pauzeknop (sinds 0.40.0): 1× of 2×. */
  private snelKnop!: Phaser.GameObjects.Container;
  private snelGetoond = 0;
  private pauzeKnop!: Phaser.GameObjects.Container;
  private pauzeLaag!: Phaser.GameObjects.Rectangle;
  private pauzeBord!: Phaser.GameObjects.Container;
  /** Het bord "Wat is er nieuw" (sinds 0.24.2), alleen zolang het open is. */
  private nieuwsBord: Phaser.GameObjects.Container | null = null;
  private nieuwsMasker: Phaser.GameObjects.Graphics | null = null;
  /** Het startbord "Verder spelen / Nieuw spel" (sinds 0.25.0), alleen zolang het open is. */
  private startBord: Phaser.GameObjects.Container | null = null;
  private startLaag: Phaser.GameObjects.Rectangle | null = null;
  private gepauzeerd = false;
  private kogelTeller!: Teller;
  private kogelsGetoond = -1;
  /**
   * De voorraden bovenin (sinds 0.12.1): één rij compacte vakjes (kogels, eten, hout, munten, lappen). Later komen er
   * meer bij (steen, leer): zet ze in de lijst in maakVoorraden; vanaf het zesde komt er een knopje voor een tweede rij.
   */
  private voorraden!: Voorraden;
  /** De vuurbalk is zichtbaar tot dit moment (sinds 0.12.1: alleen bij schade of een aanval, daarna nog even). */
  private vuurBalkTot = 0;
  /** Overdag onder het dagnummer: "De nacht valt over 2:13". */
  private klokTekst!: Phaser.GameObjects.Text;
  private klokGetoond = -1;
  /** Vinger op het nachtnummer: welke vinger, en sinds wanneer. */
  private vasthouden: { vinger: number; sinds: number } | null = null;
  private vasthoudRing!: KleineBalk;
  /** Er staat een nieuwe versie online. */
  private nieuweVersie = false;
  private versieBordje!: Phaser.GameObjects.Container;
  /** "Later" gedrukt: het bordje komt pas de volgende dag terug. */
  private versieUitgesteld = false;
  /** Het vakje onderin: wat de held vasthoudt. */
  private vakje!: Vakje;
  private vakjeKogels: Phaser.GameObjects.Text | null = null;
  /** Wat het vakje nu laat zien (om alleen bij een verandering bij te werken). */
  private vakjeGetoond: VoorwerpNaam | null = null;
  /** Het bord "Uitrusting" en de keuze bij een betere vondst (sinds 0.41.0). */
  private uitrustBord: Phaser.GameObjects.Container | null = null;
  private uitrustPagina = 0;
  private keuzeBord: Phaser.GameObjects.Container | null = null;
  /** De zeldzaamheid die het vakje nu laat zien (sinds 0.30.0: een streepje in die kleur). */
  private vakjeZeld: Zeldzaamheid | null = null;
  /** Het kleine vakje met de lantaarn, links van het grote (sinds 0.30.0; alleen als hij er een heeft). */
  private lantaarnVak!: Vakje;
  private lantaarnGetoond: Zeldzaamheid | null = null;
  /** Wanneer de vorige korte tik op het vakje was (dubbel tikken toont de voorwerpkaart, sinds 0.30.0). */
  private vorigeVakTik = -1e9;
  /** Het verzamelmenu (sinds 0.30.0), te openen vanaf het pauzebord. */
  private verzamelBord: Phaser.GameObjects.Container | null = null;
  /** De kaart van een zombiesoort, boven het verzamelmenu (sinds 0.37.0). */
  private zombieKaart: Phaser.GameObjects.Container | null = null;
  /** Het overzicht "Dit is er vandaag gevonden" (sinds 0.30.0), aan het eind van de dag. */
  private dagVondstBord: Phaser.GameObjects.Container | null = null;
  /** Een duim op het vakje: om een korte tik en vasthouden uit elkaar te houden. */
  private greep: { vinger: number; x: number; y: number; klok: Phaser.Time.TimerEvent } | null = null;
  /** De rij met spullen boven het vakje (alleen als die open is). */
  private rij: { beeld: Phaser.GameObjects.Container; strook: Phaser.GameObjects.Container; vakjes: { naam: WapenNaam; vakje: Vakje; x: number }[]; start: number; keuze: number; stap: number } | null = null;
  private heldKnopTekst!: Phaser.GameObjects.Text;
  private pauzeHeldTekst!: Phaser.GameObjects.Text;
  /** Het feedbackbordje (sinds 0.22.0), te openen vanaf het pauzebord. */
  private feedbackBord!: Phaser.GameObjects.Container;
  private feedbackVorm!: Phaser.GameObjects.Container;
  private feedbackStatus!: Phaser.GameObjects.Text;
  private feedbackVerstuur!: Phaser.GameObjects.Container;
  private feedbackVelden!: Invoervelden;
  private feedbackKlok: number | null = null;
  private feedbackOpen = false;
  private feedbackBezig = false;
  private heldPuntenGetoond = -1;
  private heldLaag!: Phaser.GameObjects.Rectangle;
  private heldBord: Phaser.GameObjects.Container | null = null;
  /** Het overzicht bij de proviand (sinds 0.15.0): iedereen met zijn hongerbalk, en het eten. Tot wanneer het blijft. */
  private proviandBord: Phaser.GameObjects.Container | null = null;
  private proviandTot = 0;
  /** Waar en wanneer een vinger neerkwam (voor een korte tik op de wereld, zoals op de proviand). */
  private tikNeer: { x: number; y: number; t: number } | null = null;
  /** Het bord "Bouwen" (K9) en het bordje "Afbreken?", met een donkere laag erachter. */
  private bouwLaag: Phaser.GameObjects.Rectangle | null = null;
  private bouwBord: Phaser.GameObjects.Container | null = null;
  /** De groep die het bouwbord laat zien (sinds 0.38.0, onthouden op dit toestel). */
  private bouwGroep: BouwGroep = kiesGroep(lees('bouwGroep'), BOUW_GROEPEN);
  /** Zo hoog is het bouwbord dat nu open staat (sinds 0.54.0 hoger als een groep meer dan vier rijen heeft). */
  private bouwBordHoog = BOUWBORD_HOOG;
  /** De groep die het testmenu laat zien (sinds 0.38.0, onthouden op dit toestel). */
  private testGroep: TestGroep = kiesGroep(lees('testGroep'), TEST_GROEPEN);
  private afbreekBord: Phaser.GameObjects.Container | null = null;
  /** Het aanstel-bord van een taakgebouw (sinds 0.21.0). */
  private aanstelBord: Phaser.GameObjects.Container | null = null;
  /** Het bordje van één overlevende (sinds 0.23.0): zijn naam (aan te passen) en waar hij werkt. */
  private mensBord: Phaser.GameObjects.Container | null = null;
  /** Het wapenkamerbord (sinds 0.23.0): kogels meenemen of erin leggen met een schuifbalk. */
  private wapenkamerBord: Phaser.GameObjects.Container | null = null;
  /** Het bord van een opslag (sinds 0.58.0): per soort hoeveel erin ligt, met een knop om het te pakken. */
  private opslagBord: Phaser.GameObjects.Container | null = null;
  private opslagVan: Bouwwerk | null = null;
  private opslagRijen: { soort: OpslagSoort; getal: Phaser.GameObjects.Text; knop: Phaser.GameObjects.Container; tekst: string }[] = [];
  /** Het bord van de omroepmast (sinds 0.32.0): de knop "Alarm". */
  private mastBord: Phaser.GameObjects.Container | null = null;
  private mensNaam: Naamveld | null = null;
  private mensVan: Overlevende | null = null;
  /** De bouwstand: tekenen met één duim op een vlak over het spel (zo start de joystick niet). */
  private bouwStand: {
    modus: BouwModus;
    vlak: Phaser.GameObjects.Rectangle;
    balk: Phaser.GameObjects.Container;
    label: Phaser.GameObjects.Text;
    vinger: number | null;
    /** Waar de duim neerkwam (op de kaart en op het scherm). */
    start: { x: number; y: number };
    startScherm: { x: number; y: number };
    /** Muur: het spoor van je duim (plekken op de kaart), en de stukken muur die daaruit komen. */
    spoor: { x: number; y: number }[];
    /** Muur: de duim is bewogen en de muur moet (één keer per beeld) opnieuw berekend worden; waar de duim nu is. */
    muurVuil: boolean;
    duim: { x: number; y: number };
    stukken: Vorm[];
    kan: boolean[];
    /** Opslag: het rasterpunt in het midden (nu, en toen de duim neerkwam). */
    opslag: { gx: number; gy: number };
    opslagStart: { gx: number; gy: number };
    /** Wat je in deze bouwstand neerzette (voor "Terug"). */
    gezet: Bouwwerk[][];
    /** Weghalen: waar de duim de vorige keer was (op het scherm), en of hij al sleept (dan schuift het beeld mee). */
    vorigScherm: { x: number; y: number };
    sleept: boolean;
    /** Gebouw: de hoek van de tekening (radialen, vrij te draaien met twee vingers; sinds 0.14.0). */
    hoek: number;
    /**
     * Gebouw: twee vingers op het scherm. Sinds 0.18.2 is dat altijd draaien (de tekening draait mee met je vingers);
     * zoomen kan in de bouwstand niet.
     */
    gebaar: { vingers: number[]; hoek: number; tekeningHoek: number } | null;
    /** Gebouw (sinds 0.18.2): sleep je de tekening zelf (je begon erop), of schuif je het beeld? */
    sleeptTekening: boolean;
  } | null = null;

  constructor() {
    super('hud');
  }

  create(): void {
    this.spel = this.scene.get('spel') as SpelScene;
    this.pijltjes.length = 0;
    this.vliegMunten.length = 0;
    this.maakTitel();
    this.joystick = new Joystick(this);
    this.vuurPijl = uiterlijk.vuurPijl(this).setDepth(31).setVisible(false);
    this.mensenPijl = uiterlijk.mensenPijl(this).setDepth(31).setVisible(false);
    this.knijpen = new Knijpen(this, this.joystick, () => this.spel.zoom, (zoom) => this.spel.zetZoom(zoom));

    // Levensbalk van het kampvuur, altijd bovenin. Daaronder het nachtnummer en de muntenteller.
    this.balk = uiterlijk.levensbalk(this, BALK_BREEDTE, this.tekst(teksten.vuur, letters.stencil, 14, palet.oudPapier.hex));
    this.balk.beeld.setDepth(40);
    this.nachtTekst = this.tekst(teksten.nacht(this.spel.nacht), letters.stencil, 17, palet.oudPapier.hex)
      .setOrigin(0, 0.5)
      .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true)
      .setDepth(40);
    const getal = this.tekst('0', letters.stencil, 20, palet.gloed.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    this.teller = uiterlijk.muntenTeller(this, getal);
    this.teller.beeld.setDepth(40);
    const kogelGetal = this.tekst('0', letters.stencil, 20, palet.oudPapier.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    this.kogelTeller = uiterlijk.kogelTeller(this, kogelGetal);
    this.kogelTeller.beeld.setDepth(40);
    this.maakVoorraden();
    this.klokTekst = this.tekst('', letters.typemachine, 14, palet.oudPapier.hex)
      .setOrigin(0, 0.5)
      .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true)
      .setDepth(40)
      .setVisible(false);
    this.vasthoudRing = uiterlijk.voortgangsRing(this, 11);
    this.vasthoudRing.beeld.setDepth(41).setVisible(false);
    this.maakGeheimGebaar();
    this.maakBalkTikken();
    // Sinds 0.15.1 het plaatje van de eigenaar (een houten pauzeknop); de tikplek is ruimer dan het plaatje.
    this.pauzeKnop = this.plaatjeKnop('knop-pauze', 42, 52, () => this.pauzeer()).setDepth(40);
    // Sinds 0.40.0: 2× snelheid naast de pauzeknop, en "Laat vallen" onderin als de held iets draagt.
    this.snelKnop = this.knop('', 50, 38, 18, () => {
      this.spel.zetSnelheid(this.spel.snelheid === 2 ? 1 : 2);
      this.toonSnelheid();
    }).setDepth(40);
    this.toonSnelheid();
    this.valKnop = this.knop(teksten.laatVallen, 104, 44, 16, () => this.spel.laatVallen()).setDepth(40).setVisible(false);
    this.maakVakjes();

    this.maakAftelling();
    this.maakZonsopgang();
    this.maakDag();
    this.maakPauze();
    this.maakFeedback();
    this.maakMelding();
    this.maakTutorial();
    this.maakVersieBordje();
    this.maakGameOver();
    this.testAan = isTestmodus();
    if (this.testAan) {
      kiesManifest(true);
      this.maakTestmenuIngang();
    }
    this.maakDwarsMelding();
    // Een opgeslagen spel? Dan eerst kiezen: verder spelen of een nieuw spel (sinds 0.25.0).
    // (Gekeken bij het opstarten, vóór het nieuwe begin zelf bewaard werd.)
    if (this.spel.wachtOpKeuze) this.toonStartBord();

    const seintjes: [string, (...args: never[]) => void][] = [
      [GAME_OVER, this.toonGameOver],
      [OPNIEUW_BEGONNEN, this.opnieuwBegonnen],
      [NACHT_BEGONNEN, this.nachtBegonnen],
      [ZON_OP, this.toonZonsopgang],
      [MUNT_GEPAKT, this.muntNaarTeller],
      [DAG_BEGONNEN, this.dagBegonnen],
      [BUIT, this.toonBuit],
      [XP, this.toonXp],
      [GEREEDSCHAP, this.ietsGevonden],
      [KEUZE, this.keuzeGevonden],
      [BIJL_BLIJFT, this.bijlBlijft],
      [DAG_VONDST, this.toonDagVondst],
      [ALARM, this.alarmGegaan],
      [ETEN_GELEGD, this.etenGelegd],
      [GEGETEN, this.toonGegeten],
      [NIET_GEGETEN, this.toonNietGegeten],
      [HONGER_OVER, this.toonHongerOver],
      [OVERLEVENDEN_VERSCHENEN, this.overlevendenVerschenen],
      [HANDELAAR_KOMT, this.handelaarKomt],
      [AANGESLOTEN, this.toonAangesloten],
      [OVERLEVENDEN_HONGER, this.overlevendenHonger],
      [OVERLEVENDE_DOOD, this.overlevendeDood],
      [OVERLEVENDEN_WEG, this.overlevendenWeg],
      [OVERLEVENDE_GEVLUCHT, this.overlevendeGevlucht],
      [VERKENNER_MELDING, this.verkennerMeldt],
      [BAAS_KOMT, this.baasKomt],
      [NIEUWE_ZOMBIEKAART, this.nieuweZombieKaart],
      [VERBRUIK, this.toonVerbruik],
      [HAMER_NODIG, this.hamerNodig],
      [HOUWEEL_NODIG, this.houweelNodig],
      [OPSLAG_VOL, this.opslagVol],
      [AVOND_BEGONNEN, this.avondBegint],
      [KAMP_GEGROEID, this.kampGegroeid],
      [GEBOUW_KAPOT, this.gebouwKapot],
    ];
    for (const [naam, actie] of seintjes) this.spel.events.on(naam, actie, this);
    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    // Naar een andere app, ander tabblad of scherm uit: vanzelf pauze.
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pauzeer, this);
    this.game.events.on(Phaser.Core.Events.BLUR, this.pauzeer, this);
    // Versiecontrole: bij het starten, bij terugkomen in de app en af en toe tussendoor.
    this.game.events.on(Phaser.Core.Events.VISIBLE, this.kijkNaarVersie, this);
    this.time.addEvent({ delay: 1500, callback: this.kijkNaarVersie, callbackScope: this });
    this.time.addEvent({ delay: instellingen.versie.kijkElkeMinuten * 60_000, loop: true, callback: this.kijkNaarVersie, callbackScope: this });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(SCHERM_VERANDERD, this.schik, this);
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.pauzeer, this);
      this.game.events.off(Phaser.Core.Events.BLUR, this.pauzeer, this);
      this.game.events.off(Phaser.Core.Events.VISIBLE, this.kijkNaarVersie, this);
      for (const [naam, actie] of seintjes) this.spel.events.off(naam, actie, this);
      this.feedbackVelden.vernietig();
      zetToetsenbordOpen(false);
    });

    verbergLaadscherm();
  }

  update(_tijd: number, delta: number): void {
    const deel = this.spel.vuur.deel;
    if (deel !== this.balkDeel) {
      this.balkDeel = deel;
      this.balk.zet(deel);
    }
    this.balk.bijwerken(delta / 1000);
    this.werkVuurBalkBij();
    this.werkTellerBij(delta / 1000);
    this.werkKogelsBij();
    this.voorraden.bijwerken();
    this.werkVakjesBij();
    this.valKnop.setVisible(this.spel.held.bezet > 0 && !this.spel.isOver && !this.bouwStand && !this.gepauzeerd);
    if (this.snelGetoond !== this.spel.snelheid) this.toonSnelheid();
    this.schuifBijRand(delta / 1000);
    this.werkErvaringBij();
    this.werkKlokBij();
    this.werkVasthoudenBij();
    this.tekenPijltjes();
    this.tekenVuurPijl();
    this.tekenMensenPijl();
    this.werkTutorialBij();
    this.werkMeterBij();
    if (this.proviandBord && this.time.now > this.proviandTot) this.sluitProviandBord();
    // De opslag-tekening schuift mee met de camera: het hout erboven ook.
    if (this.bouwStand && isGebouw(this.bouwStand.modus)) this.toonOpslag();
    if (this.bouwStand?.muurVuil) this.werkMuurBij();
    if (this.opslagBord) this.werkOpslagBordBij();
    // Zuinig: staat het spel stil (pauze, een bord, game over), dan rustig aan (weinig beelden per seconde).
    zetRust(this.gepauzeerd || this.heldBord !== null || this.bouwBord !== null || this.afbreekBord !== null || this.aanstelBord !== null || this.mensBord !== null || this.uitrustBord !== null || this.wapenkamerBord !== null || this.opslagBord !== null || this.mastBord !== null || this.startBord !== null || this.spel.isOver);
    this.werkAftellingBij();

    // De joystick werkt niet als de telefoon dwars is, bij game over, bij pauze,
    // zolang de held neerligt en zolang het bord "De zon komt op" er staat.
    const mag =
      !this.dwars && !this.spel.isOver && !this.gepauzeerd && !this.heldBord && !this.bouwBord && !this.afbreekBord && !this.bouwStand && this.spel.held.levend && this.spel.fase !== 'ochtend';
    if (this.joystick.actief && !mag) this.joystick.loslaten();
    this.joystick.actief = mag;
    // Knijpen (zoomen) mag ook als de held neerligt, maar niet achter een bord, bij pauze of als de telefoon dwars is.
    const magKnijpen = !this.dwars && !this.gepauzeerd && !this.heldBord && !this.bouwBord && !this.bouwStand && this.spel.fase !== 'ochtend';
    if (this.knijpen.actief && !magKnijpen) this.knijpen.stop();
    this.knijpen.actief = magKnijpen;
  }

  // ---------------------------------------------------------------- munten

  /** Van een plek op de kaart naar een plek op het scherm (de spelcamera kan in- of uitgezoomd zijn). */
  private opScherm(x: number, y: number): { x: number; y: number } {
    const beeld = this.spel.cameras.main.worldView;
    return { x: (x - beeld.x) * this.spel.zoom, y: (y - beeld.y) * this.spel.zoom };
  }

  /** Een opgepakte munt vliegt van zijn plek op het scherm naar het blikje. */
  private muntNaarTeller(x: number, y: number): void {
    if (this.inVlucht >= MAX_VLIEGENDE_MUNTEN) return; // telt meteen mee
    const { breedte, hoogte } = scherm;
    const plek = this.opScherm(x, y);
    const sx = Phaser.Math.Clamp(plek.x, 0, breedte);
    const sy = Phaser.Math.Clamp(plek.y, 0, hoogte);
    let munt = this.vliegMunten.find((m) => !m.visible);
    if (!munt) {
      munt = uiterlijk.munt(this).setDepth(60);
      this.vliegMunten.push(munt);
    }
    // Komen er veel tegelijk (bij zonsopgang), dan vertrekken ze kort na elkaar.
    const nu = this.time.now;
    const wacht = Math.max(0, this.volgendeVertrek - nu);
    this.volgendeVertrek = nu + wacht + 30;
    this.inVlucht++;
    munt.setPosition(sx, sy).setScale(1.3).setAlpha(1).setVisible(true);
    this.tweens.add({
      targets: munt,
      x: this.teller.beeld.x,
      y: this.teller.beeld.y,
      scale: 0.8,
      delay: wacht,
      duration: instellingen.munten.naarTellerSeconden * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        munt.setVisible(false);
        this.inVlucht = Math.max(0, this.inVlucht - 1);
      },
    });
  }

  /** Het getal op de teller: alles wat er is, min wat nog onderweg is. Bij elke munt "tikt" het blikje. */
  private werkTellerBij(dt: number): void {
    if (this.nogTeTellen > 0 && this.time.now >= this.telVanaf) {
      this.nogTeTellen = Math.max(0, this.nogTeTellen - Math.max(12, this.nogTeTellen * 2.5) * dt);
    }
    const waarde = Math.max(0, this.spel.muntenTotaal - this.inVlucht - Math.ceil(this.nogTeTellen));
    if (waarde === this.getoond) return;
    const meer = this.getoond >= 0 && waarde > this.getoond;
    this.getoond = waarde;
    this.teller.getal.setText(String(waarde));
    if (!meer) return;
    // (Alleen het blikje tikt op; het getal houdt de maat die in zijn vakje past.)
    this.tweens.killTweensOf(this.teller.blikje);
    this.teller.blikje.setScale(1.3);
    this.tweens.add({ targets: this.teller.blikje, scale: 1, duration: 160, ease: 'Quad.easeOut' });
  }

  /**
   * De voorraden bovenin (sinds 0.12.1). Standaard: kogels en eten = wat de held bij zich heeft; hout = de voorraad in
   * het kamp (de opslag); munten en lappen = wat je hebt. Tik op kogels, eten of hout: kort "bij je" en "in het kamp".
   */
  private maakVoorraden(): void {
    const getal = () => this.tekst('0', letters.stencil, 20, palet.oudPapier.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    const etenTeller = uiterlijk.etenTeller(this, getal());
    const houtTeller = uiterlijk.houtTeller(this, getal());
    const lappenTeller = uiterlijk.lappenTeller(this, getal());
    const steenTeller = uiterlijk.steenTeller(this, getal());
    const schrootTeller = uiterlijk.schrootTeller(this, getal());
    const spel = () => this.spel;
    const houtBijJe = () => spel().held.draagt * instellingen.dragen.houtPerStam;
    this.voorraden = new Voorraden(
      this,
      [
        {
          teller: this.kogelTeller,
          getoond: () => Math.max(0, spel().held.kogels),
          // Sinds 0.18.0: bij je, en in de wapenkamer (met de kogels die hij erheen brengt).
          // (Sinds 0.23.0 alle wapenkamers samen.)
          verdeling: () => ({ bijJe: Math.max(0, spel().held.kogels) + spel().held.kogelsMee, inKamp: spel().bouw.inWapenkamers('kogels') }),
          kamp: 'wapenkamer',
          kleur: (n) => (n > 0 ? palet.oudPapier.hex : palet.roest.hex),
        },
        // Eten (0.15.0): bij je, en in de proviand (het bordje toont dan een kistje in plaats van een tentje).
        { teller: etenTeller, getoond: () => spel().held.etenBijJe, verdeling: () => ({ bijJe: spel().held.etenBijJe, inKamp: spel().proviand.eten }), kamp: 'proviand' },
        // (Sinds 0.58.0 met "+2" op de hoek: wat de held bij zich heeft. Ook bij lappen, steen en schroot.)
        { teller: houtTeller, getoond: () => spel().bouw.houtInOpslag, mee: houtBijJe, verdeling: () => ({ bijJe: houtBijJe(), inKamp: spel().bouw.houtInOpslag }) },
        { teller: { beeld: this.teller.beeld, icoon: this.teller.blikje, getal: this.teller.getal } },
        // Lappen (sinds 0.23.0): de voorraad in de opslag; een tik toont bij je en in de opslag.
        {
          teller: lappenTeller,
          getoond: () => spel().bouw.lappenInOpslag,
          mee: () => spel().held.lappen,
          verdeling: () => ({ bijJe: spel().held.lappen, inKamp: spel().bouw.lappenInOpslag }),
          kamp: 'opslag',
        },
        // Steen (sinds 0.26.0): de voorraad in het kamp, zoals hout; een tik toont bij je en in de opslag. Het zesde
        // vakje: in de tweede rij (het knopje vouwt die uit).
        { teller: steenTeller, getoond: () => spel().bouw.steenInOpslag, mee: () => spel().held.steen, verdeling: () => ({ bijJe: spel().held.steen, inKamp: spel().bouw.steenInOpslag }), kamp: 'opslag' },
        // Schroot (sinds 0.32.0; sinds 0.42.0 een voorraad in de opslag, zoals lappen); een tik toont bij je en in de
        // opslag. Ook in de tweede rij.
        { teller: schrootTeller, getoond: () => spel().schrootInOpslag, mee: () => spel().held.schroot, verdeling: () => ({ bijJe: spel().held.schroot, inKamp: spel().schrootInOpslag }), kamp: 'opslag' },
      ],
      40,
      (inhoud) => this.tekst(inhoud, letters.stencil, 18, palet.oudPapier.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true),
    );
    this.events.on(VOORRADEN_SCHIK, this.schik, this);
  }

  /** De vuurbalk: alleen als het vuur schade heeft of wordt aangevallen, en tot een paar seconden nadat hij weer vol is. */
  private werkVuurBalkBij(): void {
    const vuur = this.spel.vuur;
    const nu = performance.now();
    const aangevallen = nu - vuur.laatstGeraakt < instellingen.voorraden.vuurBalkSeconden * 1000;
    if (vuur.deel < 1 || aangevallen) this.vuurBalkTot = nu + instellingen.voorraden.vuurBalkSeconden * 1000;
    const zichtbaar = nu < this.vuurBalkTot;
    if (zichtbaar !== this.balk.beeld.visible) this.balk.beeld.setVisible(zichtbaar);
  }

  /** Eten in de proviand gelegd: een tekstje erboven. */
  private etenGelegd(x: number, y: number, aantal: number): void {
    this.zweefTekst(x, y - 40, teksten.etenGelegd(aantal), palet.gloed.hex, 16);
  }

  /** Er is gegeten (uit de proviand, of de held uit zijn eigen blikjes). */
  private toonGegeten(x: number, y: number): void {
    this.zweefTekst(x, y - 20, teksten.gegeten, palet.oudPapier.hex, 16);
  }

  /** Overlevenden (B7): er staan er een paar aan de rand van het bos (de pijl wijst ze aan). */
  private overlevendenVerschenen(aantal: number, commandeur = false): void {
    // (Sinds 0.47.0: zit er een commandeur bij, dan staat dat erbij.)
    this.toonMelding(commandeur ? teksten.overlevenden.verschenenCommandeur(aantal) : teksten.overlevenden.verschenen(aantal));
  }

  /** De handelaar komt uit het bos (sinds 0.48.0, deel H): een korte melding. */
  private handelaarKomt(): void {
    this.toonMelding(teksten.handelaar.komt);
  }

  /** Je kamp is gegroeid (sinds 0.49.0, deel I): je mag verder bouwen. */
  private kampGegroeid(): void {
    this.toonMelding(teksten.kamp.gegroeid);
  }

  /** Zombies sloegen een gebouw kapot (sinds 0.54.0, deel A). */
  private gebouwKapot(soort: 'tent' | 'hut' | 'proviand' | 'keuken' | 'opslag' | Exclude<HuisSoort, 'woning'>): void {
    const t = teksten.bouwen;
    this.toonMelding(t.kapotgeslagen(t[soort === 'proviand' ? 'proviandhut' : soort]), 2.4);
  }

  /**
   * Het bordje van je eigen woning (sinds 0.49.0, deel I): wat het nu is, wat het volgende niveau is en wat dat kost, met
   * "Verbeteren" (grijs zonder hakbijl of als je het niet hebt). Ligt er al een tekening, dan staat er dat hij wordt
   * verbeterd. Zonder uitleg.
   */
  private toonWoningBord(): void {
    this.sluitAfbreekBord();
    this.joystick.loslaten();
    this.toonBouwLaag();
    const bouw = this.spel.bouw;
    const t = teksten.bouwen;
    const niveau = bouw.kampNiveau;
    const k = kostenNaar(niveau);
    const bezig = !!bouw.woningPlan;
    const hoogte = k && !bezig ? 260 : 200;
    const titel = this.tekst(t.woning, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 320, hoogte, titel);
    let y = -hoogte / 2 + 34;
    titel.setY(y);
    y += 44;
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    const regel = (tekst: string, kleur: string) => {
      delen.push(this.pasIn(this.tekst(tekst, letters.marker, 20, kleur).setOrigin(0.5).setPosition(0, y), 280));
      y += 30;
    };
    regel(t.woningNu(t.woningNiveaus[niveau - 1] ?? ''), palet.oudPapier.hex);
    if (bezig) regel(t.woningBezig, palet.gloed.hex);
    else if (!k || niveau >= HOOGSTE_NIVEAU) regel(t.woningHoogste, palet.gloed.hex);
    else {
      regel(t.woningVolgende(t.woningNiveaus[niveau] ?? ''), palet.oudPapier.hex);
      regel(t.prijs(k.hout, k.lappen, k.steen), palet.gloed.hex);
      const bijl = this.spel.held.heeft('bijl') || this.spel.bijlGehad;
      const knop = this.knop(t.woningVerbeter, 200, 46, 18, () => {
        if (bouw.verbeterWoning()) geluid.speel('houtLeggen');
        this.sluitAfbreekBord();
      }).setPosition(0, y + 14);
      if (!bijl && !bouw.directBouwen) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      y += 56;
    }
    y += 16;
    delen.push(this.knop(t.terug, 140, 46, 18, () => this.sluitAfbreekBord()).setPosition(0, y));
    const { breedte, hoogte: h } = scherm;
    this.afbreekBord = this.add.container(breedte / 2, h / 2, delen).setDepth(99).setScale(this.bordSchaal());
  }

  private toonAangesloten(x: number, y: number): void {
    this.zweefTekst(x, y - 24, teksten.overlevenden.aangesloten, palet.gloed.hex, 18);
  }

  private overlevendenHonger(aantal: number): void {
    this.toonMelding(teksten.overlevenden.honger(aantal));
  }

  private overlevendeDood(x: number, y: number, gedood = false): void {
    const tekst = gedood ? teksten.overlevenden.gedood : teksten.overlevenden.dood;
    this.zweefTekst(x, y - 24, tekst, palet.roest.hex, 18);
    this.toonMelding(tekst);
  }

  private overlevendenWeg(): void {
    this.toonMelding(teksten.overlevenden.vertrokken);
  }

  private overlevendeGevlucht(x: number, y: number): void {
    this.zweefTekst(x, y - 24, teksten.overlevenden.gevlucht, palet.roest.hex, 18);
  }

  /** De dag is om en er is niet gegeten: de held heeft honger (B4). */
  private toonNietGegeten(): void {
    this.toonMelding(teksten.nietGegeten);
  }

  /** De held heeft gegeten en is niet meer zwak (B4). */
  private toonHongerOver(): void {
    this.toonMelding(teksten.hongerOver);
  }

  /** De kogelteller: het aantal kogels van de held. Op = rood, en het getal tikt bij elke verandering. */
  private werkKogelsBij(): void {
    const kogels = Math.max(0, this.spel.held.kogels);
    if (kogels === this.kogelsGetoond) return;
    const eerste = this.kogelsGetoond < 0;
    this.kogelsGetoond = kogels;
    // (De teller bovenin werkt de rij voorraden zelf bij; hier alleen het getal in het vakje onderin.)
    this.vakjeKogels?.setText(String(kogels)).setColor(kogels > 0 ? palet.oudPapier.hex : palet.roest.hex);
    if (eerste) return;
  }

  // ---------------------------------------------------------------- het vakje onderin

  /**
   * Eén vakje onderin: wat de held vasthoudt (bij het pistool met de kogels).
   * - Duim op het vakje en vegen: boven het vakje klapt de rij met al zijn spullen open. De RICHTING kiest,
   *   niet de plek van je duim: naar links = het voorwerp links, naar rechts = het voorwerp rechts. Hoe verder je veegt,
   *   hoe meer plekken je opschuift, maar nooit voorbij het eerste of laatste voorwerp. Loslaten = dat vasthouden.
   *   Snel vegen en meteen loslaten werkt ook. Terugvegen naar het begin = niets veranderen.
   * - Vasthouden zonder vegen: de rij klapt ook open (om te kijken); loslaten verandert dan niets.
   * - Korte tik: weer pakken wat hij hiervoor vasthad.
   * Het vakje is een knop: tikken, vasthouden of vegen erop start geen joystick (de joystick begint alleen bij het
   * neerzetten van een duim, en nooit op een knop).
   * (Later: dubbel tikken toont de voorwerpkaart.)
   */
  private maakVakjes(): void {
    const getal = this.tekst('', letters.stencil, 12, palet.oudPapier.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    this.vakjeKogels = getal;
    this.vakje = uiterlijk.vakje(this, instellingen.vakjes.maat, getal);
    this.vakje.zetGekozen(true);
    this.vakje.beeld.setDepth(45).setInteractive({ useHandCursor: true });
    this.vakje.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => this.pakVakje(p));
    // De lantaarn (sinds 0.30.0): een klein vakje links van het grote. Een tik toont de voorwerpkaart.
    this.lantaarnVak = uiterlijk.vakje(this, instellingen.vakjes.lantaarnMaat, null);
    this.lantaarnVak.zetInhoud('lantaarn', false);
    this.lantaarnVak.beeld.setDepth(45).setVisible(false).setInteractive({ useHandCursor: true });
    this.lantaarnVak.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      const z = this.spel.held.lantaarn;
      if (z) this.toonKaart('lantaarn', z);
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.schuifOpVakje, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.loslatenVakje, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.loslatenVakje, this);
    // Een korte tik op de wereld (niet op een knop): op de proviand opent het overzicht (sinds 0.15.0).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      this.tikNeer = this.input.hitTestPointer(p).length > 0 ? null : { x: p.x, y: p.y, t: this.time.now };
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, this.tikLos, this);
  }

  /** Een duim komt op het vakje. Blijft hij liggen, dan klapt de rij open. */
  private pakVakje(p: Phaser.Input.Pointer): void {
    if (this.spel.isOver || this.greep) return;
    const { x, y } = this.hudPunt(p);
    const klok = this.time.delayedCall(instellingen.vakjes.openNa, () => this.openRij());
    this.greep = { vinger: p.id, x, y, klok };
  }

  /** Hoeveel plekken je opschuift bij zoveel opzij vegen (negatief = naar links). */
  private plekkenBijVegen(dx: number): number {
    const { veegDrempel, veegPerPlek } = instellingen.vakjes;
    const ver = Math.abs(dx);
    if (ver < veegDrempel) return 0;
    return Math.sign(dx) * (1 + Math.floor((ver - veegDrempel) / veegPerPlek));
  }

  private schuifOpVakje(p: Phaser.Input.Pointer): void {
    const greep = this.greep;
    if (!greep || p.id !== greep.vinger) return;
    const { x, y } = this.hudPunt(p);
    if (!this.rij && Math.hypot(x - greep.x, y - greep.y) >= instellingen.vakjes.openBijSchuiven) this.openRij();
    const rij = this.rij;
    if (!rij) return;
    const keuze = Phaser.Math.Clamp(rij.start + this.plekkenBijVegen(x - greep.x), 0, rij.vakjes.length - 1);
    if (keuze !== rij.keuze) {
      rij.keuze = keuze;
      this.tekenRijKeuze();
    }
  }

  private loslatenVakje(p: Phaser.Input.Pointer): void {
    const greep = this.greep;
    if (!greep || p.id !== greep.vinger) return;
    // Ook bij snel vegen en meteen loslaten: de richting van de hele veeg telt (ook als er geen beweging tussendoor kwam).
    const { x, y } = this.hudPunt(p);
    const geveegd = Math.hypot(x - greep.x, y - greep.y) >= instellingen.vakjes.openBijSchuiven;
    const rij = this.rij;
    const spullen = this.spel.held.spullen;
    const start = Math.max(0, spullen.indexOf(this.spel.held.gekozen));
    const keuze = Phaser.Math.Clamp(start + this.plekkenBijVegen(x - greep.x), 0, spullen.length - 1);
    this.laatVakjeLos();
    if (this.spel.isOver) return;
    if (!rij && !geveegd) {
      // Korte tik: terug naar wat hij hiervoor vasthad.
      if (this.spel.held.wisselTerug()) this.spel.eersteKeer('terugwisselen');
      // Dubbel tikken (sinds 0.30.0): twee keer gewisseld (dus weer hetzelfde in zijn hand) en de voorwerpkaart.
      const nu = this.time.now;
      if (nu - this.vorigeVakTik <= instellingen.vakjes.dubbelTik) {
        this.vorigeVakTik = -1e9;
        const h = this.spel.held;
        this.toonKaart(this.wapenPlaatje(h.gekozen), h.zeld[h.gekozen]);
      } else this.vorigeVakTik = nu;
      return;
    }
    if (keuze !== start && this.spel.held.kies(spullen[keuze])) this.spel.eersteKeer('kiezen');
  }

  /** De duim is weg (of het spel pauzeert): de klok stoppen en de rij dichtklappen. */
  private laatVakjeLos(): void {
    this.greep?.klok.remove(false);
    this.greep = null;
    this.rij?.beeld.destroy();
    this.rij = null;
  }

  /** Een punt van de aanraking in HUD-beeldpunten (de HUD-camera kan ingezoomd zijn voor scherpte). */
  private hudPunt(p: Phaser.Input.Pointer): { x: number; y: number } {
    const punt = this.cameras.main.getWorldPoint(p.x, p.y);
    return { x: punt.x, y: punt.y };
  }

  /**
   * De rij met spullen boven het vakje: altijd één rij, zodat links en rechts kloppen met de veegrichting.
   * Passen ze niet, dan worden de vakjes kleiner (tot kleinsteMaat); zijn het er nog meer, dan schuift de rij mee
   * zodat de keuze altijd in beeld is.
   */
  private openRij(): void {
    if (this.rij || !this.greep || this.spel.isOver) return;
    this.greep.klok.remove(false);
    const { maat: groot, tussen, boven, kleinsteMaat } = instellingen.vakjes;
    const { breedte } = scherm;
    const spullen = this.spel.held.spullen;
    const n = spullen.length;
    const maat = Phaser.Math.Clamp(Math.floor((breedte - 16 + tussen) / n - tussen), kleinsteMaat, groot);
    const stap = maat + tussen;
    const rijBreedte = n * stap - tussen;
    const y = this.vakje.beeld.y - groot / 2 - boven - maat / 2;
    const plank = this.add.rectangle(0, 0, rijBreedte + 12, maat + 12, palet.nachtzwart.getal, 0.7).setOrigin(0, 0.5).setPosition(-maat / 2 - 6, 0);
    const delen: Phaser.GameObjects.GameObject[] = [plank];
    const vakjes = spullen.map((naam, k) => {
      const x = k * stap;
      const getal = naam === 'pistool' ? this.tekst(String(this.spel.held.kogels), letters.stencil, 12, this.spel.held.kogels > 0 ? palet.oudPapier.hex : palet.roest.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true) : null;
      const vakje = uiterlijk.vakje(this, maat, getal);
      vakje.zetInhoud(this.wapenPlaatje(naam), false);
      vakje.beeld.setPosition(x, 0);
      delen.push(vakje.beeld);
      return { naam, vakje, x };
    });
    const strook = this.add.container(0, 0, delen);
    const beeld = this.add.container(0, y, [strook]).setDepth(60).setAlpha(0);
    this.tweens.add({ targets: beeld, alpha: 1, duration: 120 });
    const start = Math.max(0, spullen.indexOf(this.spel.held.gekozen));
    this.rij = { beeld, strook, vakjes, start, keuze: start, stap };
    // Past de rij, dan midden boven het vakje (binnen het scherm). Anders volgt hij de keuze (zie tekenRijKeuze).
    if (rijBreedte <= breedte - 16) {
      const midden = Phaser.Math.Clamp(this.vakje.beeld.x, 8 + rijBreedte / 2, breedte - 8 - rijBreedte / 2);
      strook.x = midden - rijBreedte / 2 + maat / 2;
    }
    this.tekenRijKeuze(true);
  }

  /** Oranje rand en iets groter: wat je met deze veeg kiest. Een lange rij schuift mee, zodat de keuze in beeld blijft. */
  private tekenRijKeuze(meteen = false): void {
    const rij = this.rij;
    if (!rij) return;
    rij.vakjes.forEach(({ vakje }, k) => {
      const gekozen = k === rij.keuze;
      vakje.zetGekozen(gekozen);
      this.tweens.killTweensOf(vakje.beeld);
      this.tweens.add({ targets: vakje.beeld, scale: gekozen && k !== rij.start ? 1.18 : 1, duration: 90 });
    });
    const rijBreedte = rij.vakjes.length * rij.stap;
    const { breedte } = scherm;
    if (rijBreedte - instellingen.vakjes.tussen <= breedte - 16) return;
    // Te lang: schuif zo dat de keuze in beeld staat, liefst boven het vakje.
    const eerste = rij.vakjes[0].x;
    const laatste = rij.vakjes[rij.vakjes.length - 1].x;
    const halfVak = rij.stap / 2;
    const doel = Phaser.Math.Clamp(this.vakje.beeld.x - rij.vakjes[rij.keuze].x, breedte - 8 - halfVak - laatste, 8 + halfVak - eerste);
    this.tweens.killTweensOf(rij.strook);
    if (meteen) rij.strook.x = doel;
    else this.tweens.add({ targets: rij.strook, x: doel, duration: 120, ease: 'Quad.easeOut' });
  }

  /** Het vakje volgt de held (ook als hij vanzelf zijn mes pakt): het plaatje klapt om. */
  private werkVakjesBij(): void {
    const held = this.spel.held;
    const gekozen = held.gekozen;
    // De zeldzaamheid als streepje (sinds 0.30.0); bij gewoon geen streepje.
    const zeld = held.zeld[gekozen];
    if (zeld !== this.vakjeZeld) {
      this.vakjeZeld = zeld;
      this.vakje.zetZeldKleur(zeld === 'gewoon' ? null : zeldzaamheidKleur[zeld].getal);
    }
    // Het lantaarnvakje: alleen als hij een lantaarn heeft, met de kleur van zijn zeldzaamheid.
    const lantaarn = held.lantaarn;
    if (lantaarn !== this.lantaarnGetoond) {
      this.lantaarnGetoond = lantaarn;
      this.lantaarnVak.beeld.setVisible(lantaarn !== null);
      if (lantaarn) this.lantaarnVak.zetZeldKleur(zeldzaamheidKleur[lantaarn].getal);
    }
    // (Het pistoolvak toont sinds 0.41.0 een sniper als hij die heeft.)
    const plaatje = this.wapenPlaatje(gekozen);
    if (plaatje === this.vakjeGetoond) return;
    const eerste = this.vakjeGetoond === null;
    this.vakjeGetoond = plaatje;
    this.vakje.zetInhoud(plaatje, !eerste);
  }

  /**
   * Iets gevonden: het plaatje groot in beeld met een gloed (B2) en de voorwerpkaart (sinds 0.30.0). `inHanden` (sinds
   * 0.21.0): false = hij neemt het mee voor de wapenkamer of laat het liggen (het gaat niet naar een vakje). `nieuw`:
   * een kaart die nog niet in het verzamelmenu stond.
   */
  private ietsGevonden(naam: VoorwerpNaam, inHanden = true, zeld: Zeldzaamheid = 'gewoon', nieuw = false): void {
    const toon = () => {
      if (naam === 'bijl' && inHanden) this.toonMelding(teksten.bijlGevonden);
      // (Sinds 0.41.0 vliegen alleen wapens naar het wapenvakje en de lantaarn naar zijn vakje; de rest vervaagt.)
      const naarWapen = naam === 'pistool' || naam === 'sniper' || naam === 'mes' || naam === 'bijl';
      const doel = !inHanden ? null : naam === 'lantaarn' ? this.lantaarnVak : naarWapen ? this.vakje : null;
      this.toonVondst(naam, zeld, doel, { nieuw });
    };
    // Staat er al een vondst groot in beeld, dan wacht deze tot die weg is (sinds 0.30.0).
    if (this.vondst?.echt || this.keuzeBord) this.vondstRij.push(toon);
    else toon();
  }

  /** De volgende vondst uit de rij (als die er is). */
  private volgendeVondst(): void {
    if (this.vondst?.echt || this.keuzeBord) return;
    this.vondstRij.shift()?.();
  }

  /** De voorwerpkaart (dubbel tikken op het vakje, een tik in het verzamelmenu): zonder geluid; hij blijft even staan. */
  private toonKaart(naam: VoorwerpNaam, z: Zeldzaamheid, diepte = 60): void {
    // Boven een bord (het verzamelmenu): met een donkere laag erachter, zodat de kaart goed te lezen is.
    this.toonVondst(naam, z, null, { stil: true, diepte, seconden: instellingen.vondst.kaartSeconden, achtergrond: diepte > 60 });
  }

  /** De regels van een voorwerpkaart: per eigenschap een naam en een getal, op een donker plankje met een rand in de kleur van de zeldzaamheid. */
  private maakKaartRegels(naam: VoorwerpNaam, z: Zeldzaamheid): Phaser.GameObjects.Container {
    const regels = eigenschappen(naam, z);
    // (Zonder getallen, zoals de radio: geen kaartje.)
    if (regels.length === 0) return this.add.container(0, 0);
    const breedte = 176;
    const regel = 22;
    const hoog = regels.length * regel + 12;
    // (Sinds 0.52.0 een tijdelijk vast plaatje: als Graphics met ronde hoeken werd het elk beeld opnieuw uitgerekend.)
    const plank = rondPlaatje(this, null, [
      { x: -breedte / 2, y: 0, b: breedte, h: hoog, hoek: 6, vul: { kleur: palet.nachtzwart, alpha: 0.75 }, rand: { kleur: zeldzaamheidKleur[z], alpha: 0.9, dikte: 2 } },
    ], 2);
    const delen: Phaser.GameObjects.GameObject[] = [plank];
    regels.forEach((e, i) => {
      const y = 6 + regel / 2 + i * regel;
      delen.push(this.pasIn(this.tekst(teksten.kaart[e.soort], letters.typemachine, 15, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 12, y), 100));
      delen.push(this.tekst(this.kaartGetal(e), letters.stencil, 16, palet.gloed.hex).setOrigin(1, 0.5).setPosition(breedte / 2 - 12, y));
    });
    return this.add.container(0, 0, delen);
  }

  /** Een getal op de kaart (snelheid met een komma in het Nederlands). */
  private kaartGetal(e: Eigenschap): string {
    const tekst = String(e.waarde);
    return taal() === 'nl' ? tekst.replace('.', ',') : tekst;
  }

  private bijlBlijft(naam: WapenNaam | 'radio'): void {
    this.toonMelding(naam === 'pistool' ? teksten.pistoolBlijft : naam === 'radio' ? teksten.radioBlijft : teksten.bijlBlijft);
  }

  /**
   * B2: een gevonden voorwerp verschijnt groot midden in beeld, met een gloed in de kleur van de zeldzaamheid
   * (wit, groen, blauw, paars, oranje) en de naam eronder. Sinds 0.10.0 zonder het woord voor de zeldzaamheid: de kleur zegt genoeg. Na een paar seconden, of als je erop tikt, schuift het
   * naar het vakje onderin (`naarVakje`; anders vervaagt het, voor "Toon alle gloeden").
   */
  private toonVondst(voorwerp: VoorwerpNaam, zeldzaamheid: Zeldzaamheid, doelVak: Vakje | null, opties: { nieuw?: boolean; stil?: boolean; diepte?: number; seconden?: number; achtergrond?: boolean } = {}): void {
    this.vondst?.weg(true, true);
    const naarVakje = doelVak !== null;
    if (!opties.stil) geluid.speel(`vondst_${zeldzaamheid}`);
    const v = instellingen.vondst;
    const maat = instellingen.vakjes.maat;
    const kleur = zeldzaamheidKleur[zeldzaamheid];
    const gloed = uiterlijk.vondstGloed(this, kleur, v.gloedMaat);
    const vak = uiterlijk.vakje(this, maat, null, v.groot * this.bordSchaal() * 1.08);
    vak.zetInhoud(voorwerp, false);
    vak.zetGekozen(false);
    vak.beeld.setAlpha(1).setScale(v.groot);
    const onder = (maat * v.groot) / 2;
    const naam = this.tekst(teksten.wapens[voorwerp], letters.marker, 28, palet.oudPapier.hex)
      .setOrigin(0.5)
      .setY(onder + 26)
      .setStroke(palet.nachtzwart.hex, 6)
      .setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    // De voorwerpkaart (sinds 0.30.0): de eigenschappen onder de naam; een nieuwe kaart krijgt een stempel.
    const kaart = this.maakKaartRegels(voorwerp, zeldzaamheid).setY(onder + 50);
    const delen: Phaser.GameObjects.GameObject[] = [gloed, vak.beeld, naam, kaart];
    if (opties.achtergrond) {
      // Een donkere laag over het hele scherm; een tik erop sluit de kaart.
      const laag = this.add.rectangle(0, 0, 6000, 6000, palet.nachtzwart.getal, 0.6).setInteractive();
      laag.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => weg(false));
      delen.unshift(laag);
    }
    if (opties.nieuw) {
      delen.push(
        this.tekst(teksten.kaart.nieuw, letters.stencil, 20, palet.gloed.hex)
          .setOrigin(0.5)
          .setPosition(onder * 0.95, -onder * 0.95)
          .setAngle(-14)
          .setStroke(palet.nachtzwart.hex, 5),
      );
    }
    const { breedte, hoogte } = scherm;
    const schaal = this.bordSchaal();
    const beeld = this.add.container(breedte / 2, hoogte * 0.36, delen).setDepth(opties.diepte ?? 60);
    beeld.setScale(0.2 * schaal).setAlpha(0);
    this.tweens.add({ targets: beeld, scale: schaal, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    // Tikken op het plaatje laat het meteen wegschuiven. Alleen het plaatje zelf, zodat de joystick ernaast gewoon werkt.
    vak.beeld.setInteractive();
    vak.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => weg(false));

    let klaar = false;
    const weg = (meteen: boolean, vervangen = false) => {
      if (klaar) return;
      klaar = true;
      wacht.remove();
      if (this.vondst?.beeld === beeld) this.vondst = null;
      // De volgende vondst die wacht (niet als deze juist door een nieuwe vervangen wordt).
      if (!vervangen && this.vondstRij.length > 0) this.time.delayedCall(250, () => this.volgendeVondst());
      vak.beeld.disableInteractive();
      this.tweens.killTweensOf(beeld);
      if (meteen) {
        beeld.destroy();
        doelVak?.val();
        return;
      }
      // Naar het vakje onderin: het plaatje krimpt tot de maat van dat vakje; gloed, naam en kaart vervagen.
      this.tweens.add({ targets: delen.filter((d) => d !== vak.beeld), alpha: 0, duration: v.vliegSeconden * 700 });
      const doelMaat = doelVak === this.lantaarnVak ? instellingen.vakjes.lantaarnMaat : maat;
      const doel = doelVak
        ? { x: doelVak.beeld.x, y: doelVak.beeld.y, scale: doelMaat / maat / v.groot, alpha: 1 }
        : { x: beeld.x, y: beeld.y, scale: schaal * 0.6, alpha: 0 };
      this.tweens.add({
        targets: beeld,
        ...doel,
        duration: v.vliegSeconden * 1000,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          beeld.destroy();
          doelVak?.val();
        },
      });
    };
    const wacht = this.time.delayedCall((opties.seconden ?? (naarVakje ? v.seconden : instellingen.testmenu.alleGloedenSeconden)) * 1000, () => weg(false));
    this.vondst = { beeld, wacht, echt: !opties.stil, weg };
  }

  /**
   * Testmenu: de haalbaarheidstest (0.10.1), een losse testopstelling. Het spel en de HUD slapen zolang (ze gaan
   * daarna verder waar ze waren); de test zelf staat in HaalbaarheidScene.
   */
  private startHaalbaarheid(): void {
    this.joystick.loslaten();
    this.scene.sleep('spel');
    this.scene.sleep();
    this.scene.launch('haalbaarheid');
  }

  /** Testmenu: de vijf zeldzaamheden na elkaar, met de hakbijl als voorbeeld. */
  private toonAlleGloeden(): void {
    for (const t of this.gloedRij) t.remove();
    const stap = instellingen.testmenu.alleGloedenSeconden * 1000 + 250;
    this.gloedRij = zeldzaamheden.map((z, i) => this.time.delayedCall(i * stap, () => this.toonVondst('bijl', z, null)));
  }

  // ---------------------------------------------------------------- ervaring

  /** Het balkje (zo ver naar het volgende verbeterpunt) en de knoppen "Held (2)". */
  private werkErvaringBij(): void {
    // (Het ervaringsbalkje staat sinds 0.12.1 op het bord "Held", niet meer op het scherm.)
    const ervaring = this.spel.ervaring;
    if (ervaring.punten !== this.heldPuntenGetoond) {
      this.heldPuntenGetoond = ervaring.punten;
      const tekst = teksten.held.knop(ervaring.punten);
      this.pasIn(this.heldKnopTekst.setText(tekst));
      this.pasIn(this.pauzeHeldTekst.setText(tekst));
    }
  }

  /** Bij een nieuw verbeterpunt de korte melding "Level up!". (Sinds 0.9.0 geen zwevende "+10 XP" meer bij de zombie.) */
  private toonXp(_x: number, _y: number, _aantal: number, nieuwePunten: number): void {
    if (nieuwePunten <= 0) return;
    this.toonMelding(teksten.verbeterpunt);
    geluid.speel('levelUp');
  }

  /**
   * Het bord "Held": verbeterpunten besteden aan meer leven, sneller lopen en (later) meer dragen.
   * Alleen overdag of in de pauze. Elke verbetering heeft een paar niveaus.
   * Met "−" zet je een punt terug, maar alleen een punt dat je deze keer gezet hebt (tot je op "Klaar" drukt).
   */
  private openHeldBord(): void {
    if (this.spel.isOver || !(this.gepauzeerd || this.spel.fase === 'dag')) return;
    for (const soort of verbeteringen) this.dezeKeer[soort] = 0;
    this.tekenHeldBord();
  }

  private tekenHeldBord(): void {
    this.heldBord?.destroy();
    this.joystick.loslaten();
    if (!this.heldLaag) {
      this.heldLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.5).setOrigin(0).setDepth(98.5);
      this.heldLaag.setInteractive();
    }
    this.heldLaag.setVisible(true);
    const t = teksten.held;
    const ervaring = this.spel.ervaring;
    const kop = this.tekst(t.kop, letters.marker, 30, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 350, kop);
    kop.setY(-143);
    const punten = this.tekst(t.punten(ervaring.punten), letters.typemachine, 16, palet.oudPapier.hex).setOrigin(0.5).setY(-113);
    // Het ervaringsbalkje (sinds 0.12.1 hier, niet meer op het scherm): zo ver ben je naar het volgende punt.
    const xp = uiterlijk.ervaringsBalk(this, 200);
    xp.zet(ervaring.voortgang);
    xp.beeld.setPosition(5, -95);
    // De hongerbalk van de held (sinds 0.15.0, hier altijd zichtbaar): een blikje en de balk.
    const honger = this.spel.heldHonger.balk;
    const hongerBlik = icoon(this, 'eten');
    hongerBlik.setPosition(-112, -70);
    const hongerBalk = this.add.graphics();
    hongerBalk.fillStyle(palet.nachtzwart.getal, 1).fillRect(-96, -76, 202, 12);
    hongerBalk.lineStyle(1, palet.hout.getal, 1).strokeRect(-96, -76, 202, 12);
    hongerBalk.fillStyle((honger < 0.25 ? palet.roest : palet.gloed).getal, 1).fillRect(-94, -74, 198 * honger, 8);
    const delen: Phaser.GameObjects.GameObject[] = [bord, punten, xp.beeld, hongerBlik, hongerBalk];
    const waarde: Record<Verbetering, string> = {
      leven: t.leven(instellingen.held.leven + ervaring.extraLeven),
      snelheid: t.snelheid(Math.round((ervaring.snelheidKeer - 1) * 100)),
      dragen: t.dragen(ervaring.dragen),
    };
    // "Dragen" was verborgen tot de held de hakbijl had (besluit 15): daarvoor droeg hij geen stammen. Sinds 0.42.0
    // (deel C) telt het voor alles wat hij draagt, ook buit: altijd te zien.
    const zichtbaar = verbeteringen;
    zichtbaar.forEach((soort, i) => {
      const y = -38 + i * 52;
      const naam = this.pasIn(this.tekst(waarde[soort], letters.typemachine, 15, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-132, y).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true), 146);
      const niveau = this.tekst(t.niveau(ervaring.niveau[soort], ervaring.maxNiveau(soort)), letters.stencil, 15, palet.gloed.hex).setOrigin(0.5).setPosition(36, y);
      const kanEraf = this.dezeKeer[soort] > 0;
      const eraf = this.knop(t.eraf, 40, 40, 22, () => {
        if (this.dezeKeer[soort] > 0 && this.spel.zetTerug(soort)) {
          this.dezeKeer[soort]--;
          this.tekenHeldBord();
        }
      }).setPosition(80, y).setAlpha(kanEraf ? 1 : 0.35);
      if (!kanEraf) eraf.disableInteractive();
      const kan = ervaring.kanBesteden(soort);
      const erbij = this.knop(t.erbij, 40, 40, 22, () => {
        if (this.spel.verbeter(soort)) {
          this.dezeKeer[soort]++;
          this.tekenHeldBord();
        }
      }).setPosition(124, y).setAlpha(kan ? 1 : 0.35);
      if (!kan) erbij.disableInteractive();
      delen.push(naam, niveau, eraf, erbij);
    });
    const klaar = this.knop(t.klaar, 140, 46, 19, () => this.sluitHeldBord()).setY(133);
    delen.push(klaar);
    const { breedte, hoogte } = scherm;
    this.heldLaag.setSize(breedte, hoogte);
    this.heldLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.heldBord = this.add.container(breedte / 2, hoogte / 2, delen).setDepth(99).setScale(this.bordSchaal());
  }

  /** Een korte tik (niet slepen) op de proviand: het overzicht. Nog een tik sluit het. */
  private tikLos(p: Phaser.Input.Pointer): void {
    const neer = this.tikNeer;
    this.tikNeer = null;
    if (!neer || this.time.now - neer.t > 350 || Math.hypot(p.x - neer.x, p.y - neer.y) > 14 * scherm.scherpte) return;
    if (this.proviandBord) {
      this.sluitProviandBord();
      return;
    }
    if (this.wapenkamerBord) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      if (!this.wapenkamerBord.getBounds().contains(w.x, w.y)) this.sluitWapenkamerBord();
      return;
    }
    if (this.opslagBord) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      if (!this.opslagBord.getBounds().contains(w.x, w.y)) this.sluitOpslagBord();
      return;
    }
    if (this.mastBord) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      if (!this.mastBord.getBounds().contains(w.x, w.y)) this.sluitMastBord();
      return;
    }
    if (this.uitrustBord) {
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      if (!this.uitrustBord.getBounds().contains(w.x, w.y)) this.sluitUitrustBord();
      return;
    }
    if (this.mensBord) {
      // Tik naast het bordje: klaar met typen, of (als je niet typte) dicht.
      if (document.activeElement === this.mensNaam?.veld) this.mensNaam?.veld.blur();
      else if (!this.mensBord.getBounds().contains(this.cameras.main.getWorldPoint(p.x, p.y).x, this.cameras.main.getWorldPoint(p.x, p.y).y)) this.sluitMensBord();
      return;
    }
    if (this.gepauzeerd || this.heldBord || this.bouwBord || this.afbreekBord || this.aanstelBord || this.bouwStand || this.spel.isOver) return;
    const hier = this.cameras.main.getWorldPoint(p.x, p.y);
    const plek = this.opKaart(hier.x, hier.y);
    // Overdag (sinds 0.24.0): een tik op een bouwwerk laat even zijn leven zien (een bord opent daarna gewoon).
    if (this.spel.fase !== 'nacht') {
      const kijk = this.spel.herstellen.onder(plek, instellingen.taken.tikBereik / this.spel.zoom);
      if (kijk) this.spel.herstellen.toonLeven(kijk);
    }
    if (this.spel.proviand.bij(plek, instellingen.proviand.tikBereik / this.spel.zoom)) {
      this.toonProviandBord();
      return;
    }
    // Een munitiekist (sinds 0.51.0): hoeveel kogels erin liggen. (Hij is klein: alleen een tik er vlak op.)
    const kist = this.spel.bouw.kistBij(plek, (instellingen.taken.tikBereik * 0.6) / this.spel.zoom);
    if (kist) {
      this.toonMelding(teksten.bouwen.munitiekistInhoud(kist.inhoud, instellingen.munitiekist.max));
      return;
    }
    // Een val (sinds 0.53.0, deel J): hoeveel zombies erin liggen.
    const val = this.spel.bouw.valBij(plek, (instellingen.taken.tikBereik * 0.6) / this.spel.zoom);
    if (val) {
      this.toonMelding(teksten.bouwen.valInhoud(val.inhoud, instellingen.val.vol));
      return;
    }
    // Een uitkijktoren (sinds 0.29.0): even zien hoe ver hij kijkt, en (sinds 0.31.0) wie er wachter is.
    const uitkijk = this.spel.bouw.uitkijktorenBij(plek, instellingen.taken.tikBereik / this.spel.zoom);
    if (uitkijk) {
      this.spel.toonZicht(uitkijk);
      this.toonAanstelBord(uitkijk);
      return;
    }
    // De omroepmast (sinds 0.32.0): het bord met "Alarm".
    if (this.spel.bouw.omroepmastBij(plek, instellingen.taken.tikBereik / this.spel.zoom)) {
      this.toonMastBord();
      return;
    }
    // Sinds 0.48.0 (deel H): het radiostation en de handelaar zeggen kort wat ze doen.
    if (this.spel.handelaar.bij(plek, instellingen.handelaar.tikBereik / this.spel.zoom)) {
      this.toonMelding(teksten.handelaar.bordje);
      return;
    }
    if (this.spel.bouw.radiostationBij(plek, instellingen.taken.tikBereik / this.spel.zoom)) {
      this.toonMelding(teksten.radiostation.tik);
      return;
    }
    // Je eigen woning (sinds 0.49.0, deel I): het bordje met het niveau en "Verbeteren".
    if (this.spel.bouw.woningBij(plek, instellingen.taken.tikBereik / this.spel.zoom)) {
      this.toonWoningBord();
      return;
    }
    // Een wapenkamer (sinds 0.23.0): kogels meenemen of erin leggen.
    const wk = this.spel.bouw.wapenkamerBij(plek, instellingen.taken.tikBereik / this.spel.zoom);
    if (wk) {
      this.toonWapenkamerBord(wk);
      return;
    }
    // Een opslag (sinds 0.58.0): wat erin ligt, en iets pakken.
    const opslag = this.spel.bouw.opslagBij(plek, instellingen.taken.tikBereik / this.spel.zoom);
    if (opslag) {
      this.toonOpslagBord(opslag);
      return;
    }
    // Een taakgebouw (sinds 0.21.0): het aanstel-bord.
    const huis = this.spel.bouw.taakgebouwBij(plek, instellingen.taken.tikBereik / this.spel.zoom);
    if (huis) {
      this.toonAanstelBord(huis);
      return;
    }
    // Overdag (sinds 0.23.0): tik op een overlevende voor zijn bordje (naam en werk).
    // 's Nachts (sinds 0.18.0): tik op een overlevende om hem te kiezen, en daarna op de muur om hem erheen te sturen.
    const ov = this.spel.overlevenden;
    const dag = this.spel.fase !== 'nacht';
    // (Overdag op iedereen die wakker is, sinds 0.31.0; 's nachts alleen op een bewaker.)
    const wie = ov.bij(plek, instellingen.overlevenden.tikBereik / this.spel.zoom, !dag);
    if (dag) {
      if (wie && wie.stand !== 'wacht') {
        this.toonMensBord(wie);
        return;
      }
      // De held of de kist bij de tent (sinds 0.41.0): het bord "Uitrusting".
      if (this.bijHeldOfKist(plek)) {
        this.toonUitrustBord();
        return;
      }
      // Een tent of hut (sinds 0.38.0): wie erin slapen en hoeveel plek er nog is; bij een tent (niet je eigen tent)
      // ook ombouwen tot houten hut (sinds 0.33.0).
      const tent = this.spel.tenten.bij(plek, instellingen.taken.tikBereik / this.spel.zoom);
      if (tent) this.toonTentBord(tent);
      return;
    }
    if (wie) {
      ov.kies(ov.gekozen === wie ? null : wie);
      return;
    }
    if (!ov.gekozen && this.bijHeldOfKist(plek)) {
      this.toonUitrustBord();
      return;
    }
    // 's Nachts, als er niemand gekozen is: ook een tik op een tent of hut toont wie erin slapen (sinds 0.38.0).
    if (!ov.gekozen) {
      const tent = this.spel.tenten.bij(plek, instellingen.taken.tikBereik / this.spel.zoom);
      if (tent) {
        this.toonTentBord(tent);
        return;
      }
    }
    if (ov.gekozen) {
      this.spel.stuurMens(ov.gekozen, plek);
      ov.kies(null);
    }
  }

  /**
   * Het overzicht bij de proviand: bovenaan het eten (een blikje met "zoveel / zoveel past erin"), daaronder iedereen
   * met zijn hongerbalk: eerst de held, dan de overlevenden. Geen uitleg. Het blijft een paar seconden staan; het spel
   * gaat gewoon door.
   */
  toonProviandBord(): void {
    this.sluitProviandBord();
    const spel = this.spel;
    const mensen = spel.overlevenden.lijst.filter((o) => o.stand !== 'wacht');
    const rijen: { held: boolean; deel: number }[] = [{ held: true, deel: spel.heldHonger.balk }, ...mensen.map((o) => ({ held: false, deel: o.honger.balk }))];
    // Meer dan 6 mensen: twee kolommen.
    const kolommen = rijen.length > 6 ? 2 : 1;
    const perKolom = Math.ceil(rijen.length / kolommen);
    const kolomBreedte = 190;
    const rijHoogte = 26;
    const breedte = kolomBreedte * kolommen + 30;
    const hoogte = 70 + perKolom * rijHoogte;
    // (Sinds 0.52.0 een tijdelijk vast plaatje: als Graphics met ronde hoeken werd het elk beeld opnieuw uitgerekend.)
    const plank = rondPlaatje(this, null, [
      { x: -breedte / 2, y: -hoogte / 2, b: breedte, h: hoogte, hoek: 8, vul: { kleur: palet.nachtzwart, alpha: 0.85 }, rand: { kleur: palet.hout, alpha: 1, dikte: 2 } },
    ], 2);
    const delen: Phaser.GameObjects.GameObject[] = [plank];
    // Het eten: een blikje en het getal.
    const blik = icoon(this, 'eten');
    blik.setScale(blik.scale * 1.3);
    blik.setPosition(-30, -hoogte / 2 + 26);
    const max = spel.proviand.max;
    const getal = this.tekst(teksten.bouwen.opslagInhoud(spel.proviand.eten, max), letters.stencil, 22, spel.proviand.eten === 0 ? palet.roest.hex : palet.gloed.hex)
      .setOrigin(0, 0.5)
      .setPosition(-8, -hoogte / 2 + 26)
      .setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    delen.push(blik, getal);
    const lijn = this.add.graphics();
    lijn.lineStyle(1, palet.hout.getal, 0.7).lineBetween(-breedte / 2 + 12, -hoogte / 2 + 50, breedte / 2 - 12, -hoogte / 2 + 50);
    delen.push(lijn);
    const balken = this.add.graphics();
    delen.push(balken);
    rijen.forEach((r, i) => {
      const kolom = Math.floor(i / perKolom);
      const x = -breedte / 2 + 15 + kolom * kolomBreedte;
      const y = -hoogte / 2 + 64 + (i % perKolom) * rijHoogte;
      // Wie: de held als zijn vierkantje met een driehoekje (zoals in het spel), een overlevende als zijn poppetje.
      if (r.held) {
        balken.fillStyle(palet.bot.getal, 1).fillRect(x + 4, y - 7, 14, 14);
        balken.fillStyle(palet.nachtzwart.getal, 1).fillTriangle(x + 8, y - 4, x + 8, y + 4, x + 15, y);
        balken.lineStyle(1, palet.nachtzwart.getal, 0.8).strokeRect(x + 4, y - 7, 14, 14);
      } else {
        delen.push(uiterlijk.overlevende(this).setPosition(x + 11, y).setRotation(0).setScale(0.75));
      }
      // De hongerbalk: vol is gloed, bijna leeg roest.
      const bx = x + 28;
      const bb = kolomBreedte - 44;
      balken.fillStyle(palet.nachtzwart.getal, 1).fillRect(bx - 2, y - 6, bb + 4, 12);
      balken.lineStyle(1, palet.hout.getal, 1).strokeRect(bx - 2, y - 6, bb + 4, 12);
      balken.fillStyle((r.deel < 0.25 ? palet.roest : palet.gloed).getal, 1).fillRect(bx, y - 4, bb * Phaser.Math.Clamp(r.deel, 0, 1), 8);
    });
    const { breedte: sb, hoogte: sh } = scherm;
    this.proviandBord = this.add.container(sb / 2, sh * 0.4, delen).setDepth(60).setScale(this.bordSchaal()).setAlpha(0);
    this.tweens.add({ targets: this.proviandBord, alpha: 1, duration: 120 });
    this.proviandTot = this.time.now + instellingen.proviand.overzichtSeconden * 1000;
  }

  private sluitProviandBord(): void {
    this.proviandBord?.destroy();
    this.proviandBord = null;
  }

  private sluitHeldBord(): void {
    this.heldBord?.destroy();
    this.heldBord = null;
    this.heldLaag?.setVisible(false);
  }

  /**
   * Een tekstje op een plek in de wereld dat opstijgt en vervaagt ("+3 kogels", "+10 XP").
   * Zuinig (sinds 0.8.1): de tekstjes worden hergebruikt. Een nieuw tekstje maken (letters tekenen en naar de
   * grafische chip sturen) gaf bij elke dode zombie een piek. Een tekstje met dezelfde inhoud hoeft niet opnieuw
   * getekend te worden.
   */
  private zweefTekst(x: number, y: number, inhoud: string, kleur: string, grootte: number): void {
    const plek = this.opScherm(x, y);
    const sleutel = `${grootte}|${kleur}|${inhoud}`;
    const vrij = this.vrijeZweefTeksten.get(sleutel) ?? [];
    this.vrijeZweefTeksten.set(sleutel, vrij);
    const tekst =
      vrij.pop() ??
      this.tekst(inhoud, letters.stencil, grootte, kleur).setOrigin(0.5).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true).setDepth(55);
    tekst.setPosition(plek.x, plek.y).setScale(0.7).setAlpha(1).setVisible(true);
    this.tweens.add({ targets: tekst, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: tekst,
      y: tekst.y - 44,
      alpha: 0,
      delay: 700,
      duration: 900,
      ease: 'Quad.easeIn',
      onComplete: () => {
        tekst.setVisible(false);
        vrij.push(tekst);
      },
    });
  }

  /** Verbruik (sinds 0.43.0): wat er nu in beeld zweeft (oudste eerst), en wat klaarligt om opnieuw te gebruiken. */
  private readonly verbruikLijst: Phaser.GameObjects.Container[] = [];
  private readonly vrijVerbruik: Phaser.GameObjects.Container[] = [];

  /**
   * Verbruik zichtbaar (sinds 0.43.0, deel D): "-1" met het icoontje van wat er op ging (een rode "-0" als er niets
   * was), en bij herstellen erboven "+10" met een hartje in het groen. Legt de held iets in de opslag (sinds 0.58.0), dan
   * "+2" met het icoontje. Alleen als het in beeld is.
   */
  private toonVerbruik(x: number, y: number, v: Verbruik): void {
    if (!this.spel.cameras.main.worldView.contains(x, y)) return;
    const plaatje: IcoonNaam = v.stof;
    const plek = this.opScherm(x, y);
    // Komen er een paar vlak na elkaar op dezelfde plek (bouwers, eten bij de proviand): iets lager, niet over elkaar.
    const nu = this.time.now;
    let stapel = 0;
    for (const c of this.verbruikLijst) {
      if (nu - (c.getData('tijd') as number) < 350 && Math.abs(c.x - plek.x) < 36 && Math.abs((c.getData('y0') as number) - plek.y) < 40) stapel++;
    }
    const y0 = plek.y + Math.min(3, stapel) * 15;
    if (v.leven && v.leven > 0) this.verbruikTeken(plek.x, y0 - 20, `+${v.leven}`, palet.bladgroen.hex, null, nu);
    const leeg = v.aantal <= 0;
    if (v.erin) {
      this.verbruikTeken(plek.x, y0, `+${v.aantal}`, palet.oudPapier.hex, plaatje, nu);
      return;
    }
    this.verbruikTeken(plek.x, y0, leeg ? '-0' : `-${v.aantal}`, leeg ? palet.roest.hex : palet.oudPapier.hex, plaatje, nu, leeg);
  }

  /** Eén regel verbruik: tekst met een icoontje (null: het hartje). */
  private verbruikTeken(x: number, y: number, inhoud: string, kleur: string, plaatje: IcoonNaam | null, nu: number, rood = false): void {
    if (this.verbruikLijst.length >= instellingen.verbruik.max) {
      const oud = this.verbruikLijst.shift();
      if (oud) this.zetVerbruikWeg(oud);
    }
    const c = this.vrijVerbruik.pop() ?? this.maakVerbruik();
    const tekst = c.getAt(0) as Phaser.GameObjects.Text;
    const img = c.getAt(1) as Phaser.GameObjects.Image;
    if (tekst.text !== inhoud) tekst.setText(inhoud);
    tekst.setColor(kleur);
    // Rood op het donkere spel is slecht te lezen: dan een lichte rand eromheen.
    tekst.setStroke(palet.oudPapier.hex, rood ? 3 : 0);
    const maat = 20;
    img.setTexture(plaatje ? icoonTextuur(this, plaatje, maat * scherm.scherpte) : this.hartTextuur(maat)).setDisplaySize(maat, maat);
    const totaal = tekst.width + 2 + maat;
    tekst.setPosition(-totaal / 2, 0);
    img.setPosition(totaal / 2 - maat / 2, 0);
    c.setPosition(x, y).setAlpha(1).setScale(0.8).setVisible(true).setData('tijd', nu).setData('y0', y);
    this.verbruikLijst.push(c);
    const { seconden, hoogte } = instellingen.verbruik;
    this.tweens.add({ targets: c, scale: 1, duration: 160, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: y - hoogte, duration: seconden * 1000, ease: 'Quad.easeOut' });
    this.tweens.add({
      targets: c,
      alpha: 0,
      delay: seconden * 550,
      duration: seconden * 450,
      onComplete: () => {
        const i = this.verbruikLijst.indexOf(c);
        if (i >= 0) this.verbruikLijst.splice(i, 1);
        this.zetVerbruikWeg(c);
      },
    });
  }

  private maakVerbruik(): Phaser.GameObjects.Container {
    const tekst = this.tekst('-1', letters.stencil, 17, palet.oudPapier.hex).setOrigin(0, 0.5).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const img = this.add.image(0, 0, icoonTextuur(this, 'hout', 20 * scherm.scherpte)).setDisplaySize(20, 20);
    return this.add.container(0, 0, [tekst, img]).setDepth(55);
  }

  private zetVerbruikWeg(c: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(c);
    c.setVisible(false);
    if (!this.vrijVerbruik.includes(c)) this.vrijVerbruik.push(c);
  }

  /** Het groene hartje naast "+10" bij herstellen (geen emoji: zelf getekend, één keer). */
  private hartTextuur(maat: number): string {
    const px = Math.max(8, Math.round(maat * scherm.scherpte));
    const sleutel = `hartje-${px}`;
    if (this.textures.exists(sleutel)) return sleutel;
    const g = this.make.graphics({}, false);
    const s = px / 20;
    const hart = (cx: number, cy: number, r: number) => {
      g.fillCircle(cx - r / 2, cy - r / 4, r / 2 + 0.4 * s);
      g.fillCircle(cx + r / 2, cy - r / 4, r / 2 + 0.4 * s);
      g.fillTriangle(cx - r - 0.2 * s, cy - r / 8, cx + r + 0.2 * s, cy - r / 8, cx, cy + r);
    };
    g.fillStyle(palet.nachtzwart.getal, 0.75);
    hart(10 * s, 10.6 * s, 9.2 * s);
    g.fillStyle(palet.bladgroen.getal, 1);
    hart(10 * s, 10 * s, 7.6 * s);
    g.fillStyle(palet.wit.getal, 0.55).fillCircle(7 * s, 7.4 * s, 1.6 * s);
    g.generateTexture(sleutel, px, px);
    g.destroy();
    return sleutel;
  }

  /** De held wil herstellen maar heeft geen hamer (sinds 0.43.0). */
  private hamerNodig(x: number, y: number): void {
    this.zweefTekst(x, y - 34, teksten.hamerNodig, palet.oudPapier.hex, 16);
  }

  /** De held staat bij een rots zonder houweel (sinds 0.58.0). */
  private houweelNodig(x: number, y: number): void {
    this.zweefTekst(x, y - 34, teksten.houweelNodig, palet.oudPapier.hex, 16);
  }

  /** De held wil iets in de opslag leggen, maar daar past niets meer van bij (sinds 0.58.0). */
  private opslagVol(soort: OpslagSoort, x: number, y: number): void {
    this.zweefTekst(x, y - 34, teksten.opslagBord.vol(soort), palet.oudPapier.hex, 16);
  }

  /** Wat je vond bij het looten: een tekstje dat boven het lichaam opstijgt en vervaagt. */
  private toonBuit(x: number, y: number, kogels: number, munten: number, kogelsBlijven = false, eten = 0, etenBlijft = false, lappen = 0, schroot = 0): void {
    const iets = kogels + munten + eten + lappen + schroot > 0;
    this.zweefTekst(x, y - 34, teksten.buit(kogels, munten, eten, lappen, schroot), iets ? palet.gloed.hex : palet.oudPapier.hex, 18);
    // De held is vol: de rest blijft in het lichaam.
    if (kogelsBlijven) this.zweefTekst(x, y - 10, teksten.kogelsVol, palet.oudPapier.hex, 16);
    else if (etenBlijft) this.zweefTekst(x, y - 10, teksten.etenVol, palet.oudPapier.hex, 16);
  }

  /**
   * De klok (sinds 0.44.0, deel E): "DAG 4 · 14:30" linksboven (eerst alleen het nummer, met eronder hoe lang het nog
   * licht was). Alleen een nieuwe tekst als de klok een stapje verder is (instellingen.klok.stapMinuten).
   */
  private werkKlokBij(): void {
    this.klokTekst.setVisible(false);
    const s = this.spel;
    const m = s.klokMinuut;
    const dag = s.fase === 'dag';
    const stap = klokStap(m) + (dag ? 0 : 1000) + s.nacht * 10000;
    if (stap === this.klokGetoond) return;
    this.klokGetoond = stap;
    this.nachtTekst.setText(teksten.klok(dag ? teksten.dag(s.nacht) : teksten.nacht(s.nacht), klokTekst(m)));
  }

  /** 18:00 (sinds 0.44.0): de avond begint. */
  private avondBegint(): void {
    this.toonMelding(teksten.avond);
  }

  private stopVliegendeMunten(): void {
    for (const m of this.vliegMunten) {
      this.tweens.killTweensOf(m);
      m.setVisible(false);
    }
    this.inVlucht = 0;
    this.nogTeTellen = 0;
  }

  // ---------------------------------------------------------------- nachten

  private nachtBegonnen(nummer: number): void {
    this.zetDagNummer(teksten.nacht(nummer));
    this.tweens.killTweensOf([this.zonLaag, this.zonBord]);
    this.zonLaag.setVisible(false);
    this.zonBord.setVisible(false);
    // Was je nog een gebouw aan het tekenen (niet geplaatst)? Dan eerst kort vragen (sinds 0.18.2).
    const open = this.ongeplaatst();
    this.sluitBouwen();
    if (open) this.vraagOmTekening(open);
    // 's Nachts alleen de knop "Bouwen" (sinds 0.40.0: bouwen en herstellen mag ook 's nachts).
    this.zetNachtKnoppen(true);
    this.sluitHeldBord();
    // 's Nachts nooit het bordje van de nieuwe versie.
    this.versieBordje.setVisible(false);
  }

  /** Het nummer linksboven: "NACHT 2" of "DAG 1". Bij een nieuw nummer valt het even op. */
  private zetDagNummer(tekst: string): void {
    this.nachtTekst.setText(tekst);
    // (De klok komt er meteen weer achter, sinds 0.44.0.)
    this.klokGetoond = -1;
    // Nieuw nachtnummer: even opvallen.
    this.tweens.killTweensOf(this.nachtTekst);
    this.nachtTekst.setScale(1.35);
    this.tweens.add({ targets: this.nachtTekst, scale: 1, duration: 450, ease: 'Back.easeOut' });
  }

  /** Bord "De zon komt op" met het verslag van de nacht en de knop "Naar de dag". */
  private maakZonsopgang(): void {
    this.zonLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.45).setOrigin(0).setDepth(75).setVisible(false);
    this.zonLaag.setInteractive();

    const kop = this.tekst(teksten.zonOp.kop, letters.marker, 28, palet.gloed.hex);
    kop.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 260, kop);
    kop.setY(-92);
    this.zonRegels = [0, 1].map((i) =>
      this.tekst('', letters.typemachine, 18, palet.oudPapier.hex)
        .setOrigin(0.5)
        .setY(-30 + i * 32)
        .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true),
    );
    const knop = this.knop(teksten.zonOp.naarDag, 210, 50, 20, () => this.spel.naarDag());
    knop.setY(82);
    this.zonBord = this.add.container(0, 0, [bord, ...this.zonRegels, knop]).setDepth(76).setVisible(false);
  }

  private toonZonsopgang(verslag: NachtVerslag): void {
    this.sluitTestmenu();
    this.joystick.loslaten();
    const t = teksten.zonOp;
    this.zonRegels[0].setText(t.verslagen(verslag.verslagen));
    this.zonRegels[1].setText(t.gevlucht(verslag.gevlucht));

    this.zonLaag.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.zonLaag, alpha: 1, duration: 600 });
    this.zonBord.setVisible(true).setAlpha(0).setScale(0.7 * this.bordSchaal());
    this.tweens.add({ targets: this.zonBord, alpha: 1, scale: this.bordSchaal(), duration: 450, delay: 400, ease: 'Back.easeOut' });
  }

  // ---------------------------------------------------------------- geheim gebaar en melding

  /**
   * Het geheime gebaar voor de testmodus, op het nachtnummer ("NACHT 1" of "DAG 1"):
   * - je vinger 2 seconden vasthouden (een cirkeltje loopt vol): dit werkt ook in de app op het beginscherm van een iPhone;
   * - of 5 keer snel tikken.
   * Het tikvlak is ruim; vasthouden of tikken hier start geen joystick.
   */
  private maakGeheimGebaar(): void {
    this.nachtTekst.setInteractive(new Phaser.Geom.Rectangle(-24, -18, 170, 62), Phaser.Geom.Rectangle.Contains);
    this.nachtTekst.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (vinger: Phaser.Input.Pointer) => {
      this.vasthouden = { vinger: vinger.id, sinds: this.time.now };
      // Het cirkeltje links naast het nachtnummer (rechts staan de tellers), zodat je duim het niet bedekt.
      this.vasthoudRing.beeld.setPosition(this.nachtTekst.x - 22, this.nachtTekst.y);
      const { gebaarTikken, gebaarBinnenSeconden } = instellingen.testmenu;
      const nu = this.time.now;
      this.gebaarTikken = this.gebaarTikken.filter((t) => nu - t < gebaarBinnenSeconden * 1000);
      this.gebaarTikken.push(nu);
      if (this.gebaarTikken.length < gebaarTikken) return;
      this.gebaarTikken = [];
      this.vasthouden = null;
      this.testmodusAanDoorGebaar();
    });
  }

  /** Houdt de vinger nog vast? Dan loopt het cirkeltje vol; na 2 seconden gaat de testmodus aan. Loslaten = niets. */
  private werkVasthoudenBij(): void {
    if (!this.vasthouden) {
      this.vasthoudRing.beeld.setVisible(false);
      return;
    }
    const vinger = this.input.manager.pointers.find((p) => p.id === this.vasthouden?.vinger);
    if (!vinger || !vinger.isDown) {
      this.vasthouden = null;
      this.vasthoudRing.beeld.setVisible(false);
      return;
    }
    const verstreken = (this.time.now - this.vasthouden.sinds) / 1000;
    const deel = verstreken / instellingen.testmenu.gebaarVasthoudSeconden;
    // Even wachten met tonen, zodat gewoon tikken geen cirkeltje laat flitsen.
    this.vasthoudRing.beeld.setVisible(verstreken > 0.2);
    this.vasthoudRing.zet(deel);
    if (deel < 1) return;
    this.vasthouden = null;
    this.vasthoudRing.beeld.setVisible(false);
    this.testmodusAanDoorGebaar();
  }

  private testmodusAanDoorGebaar(): void {
    if (!this.testAan) {
      zetTestmodusAan();
      this.testAan = true;
      this.maakTestmenuIngang();
      Object.assign(window, { laatsteKamp: this.spel });
      this.schik();
    }
    this.toonMelding(teksten.testmodusAan);
  }

  // ---------------------------------------------------------------- versie

  /** Kijk of er een nieuwere versie online staat; zo ja, toon het bordje zodra het mag. */
  private kijkNaarVersie(): void {
    if (this.nieuweVersie) {
      this.toonVersieBordjeAlsHetKan();
      return;
    }
    void isErEenNieuweVersie().then((nieuwer) => {
      if (!nieuwer || !this.scene.isActive()) return;
      this.nieuweVersie = true;
      this.toonVersieBordjeAlsHetKan();
    });
  }

  /**
   * Een klein houten bordje "Nieuwe versie beschikbaar" met "Nu laden" en "Later".
   * Het spel laadt nooit vanzelf opnieuw: dat zou je terugzetten naar nacht 1.
   */
  private maakVersieBordje(): void {
    const t = teksten.nieuweVersie;
    const kop = this.tekst(t.kop, letters.stencil, 17, palet.gloed.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 290, 118, kop);
    kop.setY(-26);
    const laden = this.knop(t.nuLaden, 136, 44, 17, () => laadNieuweVersie()).setPosition(-62, 24);
    const later = this.knop(t.later, 100, 44, 17, () => this.versieLater()).setPosition(76, 24);
    this.versieBordje = this.add.container(0, 0, [bord, laden, later]).setDepth(98).setVisible(false);
  }

  /** Alleen overdag of in de pauze, nooit tijdens de nacht, en niet meer na "Later" (tot de volgende dag). */
  private toonVersieBordjeAlsHetKan(): void {
    if (!this.nieuweVersie || this.versieUitgesteld || this.versieBordje.visible || this.spel.isOver) return;
    const mag = this.gepauzeerd || this.spel.fase === 'dag';
    if (!mag) return;
    this.plaatsVersieBordje();
    this.versieBordje.setVisible(true).setAlpha(0).setScale(0.85 * this.bordSchaal());
    this.tweens.add({ targets: this.versieBordje, alpha: 1, scale: this.bordSchaal(), duration: 250, ease: 'Back.easeOut' });
  }

  private versieLater(): void {
    this.versieUitgesteld = true;
    this.versieBordje.setVisible(false);
  }

  /** In de pauze onder het pauzebord; overdag bovenin, onder de dagklok. */
  private plaatsVersieBordje(): void {
    const { breedte, hoogte } = scherm;
    const y = this.gepauzeerd ? hoogte / 2 + 185 : this.rijOnder + 110;
    this.versieBordje.setPosition(breedte / 2, y);
  }

  // ---------------------------------------------------------------- tutorial (sinds 0.45.0, K22)

  private maakTutorial(): void {
    this.tutTekst = this.tekst('', letters.stencil, 16, palet.gloed.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true).setAlign('center');
    this.tutBreedte = MELDING_BREEDTE;
    this.tutHoogte = 54;
    // Onder de borden en de gewone meldingen; niet aan te tikken (de joystick werkt er gewoon doorheen).
    this.tutBord = uiterlijk.bord(this, this.tutBreedte, this.tutHoogte, this.tutTekst).setDepth(47).setVisible(false);
    this.tutPijl = uiterlijk.tutorialPijl(this).setDepth(52).setVisible(false);
    // Gloed en duim als vaste plaatjes (sinds 0.52.0, zuinig): als Graphics met ronde hoeken en cirkels rekende Phaser
    // ze elk beeld opnieuw uit (honderden punten), juist in de eerste nacht van een nieuwe speler.
    this.tutRing = this.add.container(0, 0).setDepth(52).setVisible(false);
    const r = instellingen.joystick.straal;
    const stip = r * 0.42;
    const kring = rondPlaatje(this, `tut-duim-kring-${r}`, [{ x: -r, y: -r, b: 2 * r, h: 2 * r, hoek: r, rand: { kleur: palet.oudPapier, alpha: 0.55, dikte: 3 } }]);
    this.tutDuimStip = rondPlaatje(this, `tut-duim-stip-${r}`, [{ x: -stip, y: -stip, b: 2 * stip, h: 2 * stip, hoek: stip, vul: { kleur: palet.gloed, alpha: 0.65 } }]);
    this.tutDuim = this.add.container(0, 0, [kring.setOrigin(0.5).setPosition(0, 0), this.tutDuimStip.setOrigin(0.5).setPosition(0, 0)]).setDepth(52).setVisible(false);
  }

  /** De tekst van de tutorial: het bordje past zich aan (breder tot vlak bij de schermrand, hoger bij meer regels). */
  private zetTutorialTekst(tekst: string): void {
    // (Nooit smaller dan 200: zo kan de tekst altijd omlopen, ook als het scherm nog niet gemeten is.)
    const ruimte = Math.max(200, Math.min(360, scherm.breedte - 24));
    this.tutTekst.setScale(1).setWordWrapWidth(ruimte - 32, true).setText(tekst);
    const breedte = Math.min(ruimte, Math.max(MELDING_BREEDTE, Math.ceil(this.tutTekst.width) + 36));
    const hoogte = Math.max(54, Math.ceil(this.tutTekst.height) + 24);
    if (breedte !== this.tutBreedte || hoogte !== this.tutHoogte) {
      const zichtbaar = this.tutBord.visible;
      this.tweens.killTweensOf(this.tutBord);
      this.tutBord.remove(this.tutTekst);
      this.tutBord.destroy();
      this.tutBord = uiterlijk.bord(this, breedte, hoogte, this.tutTekst).setDepth(47).setVisible(zichtbaar);
      this.tutBreedte = breedte;
      this.tutHoogte = hoogte;
    }
    if (this.tutTekst.width > breedte - 28) this.tutTekst.setScale((breedte - 28) / this.tutTekst.width);
    this.plaatsTutorial();
    // Even opvallen: van klein naar gewoon (zoals een gewone melding).
    this.tweens.killTweensOf(this.tutBord);
    this.tutBord.setScale(0.8).setAlpha(0);
    this.tweens.add({ targets: this.tutBord, alpha: 1, scale: 1, duration: 250, ease: 'Back.easeOut' });
  }

  /** De tutorial staat net onder de rijen bovenin (klok, voorraden en vuurbalk). */
  private plaatsTutorial(): void {
    this.tutBord?.setPosition(scherm.breedte / 2, this.rijOnder + 8 + this.tutHoogte / 2);
  }

  /** Waar een gewone melding staat (het midden): onder de tutorial als die er staat. */
  private meldingY(hoogte: number): number {
    return this.tutBord?.visible ? this.rijOnder + 8 + this.tutHoogte + 8 + hoogte / 2 : this.rijOnder + 50;
  }

  /** De knop op het pauzebord zegt hoe het nu staat (zoals Geluid en Muziek). */
  private zetTutorialKnop(): void {
    this.pasIn(this.tutKnopTekst.setText(this.spel.tutorial.aan ? teksten.tutorial.knopAan : teksten.tutorial.knopUit));
  }

  /** Op het bouwbord: wat de tutorial nu wil laten bouwen (de groep en de naam van de knop), of null. */
  private tutorialBouw(): { groep: BouwGroep; naam: string } | null {
    const t = teksten.bouwen;
    switch (this.spel.tutorial.nu?.id) {
      case 'opslag':
        return { groep: 'werk', naam: t.opslag };
      case 'hut':
        return { groep: 'werk', naam: t.houthakkershut };
      case 'tent':
        return { groep: 'wonen', naam: t.tent };
      case 'muur':
        return { groep: 'verdediging', naam: t.muur };
      case 'poort':
        return { groep: 'verdediging', naam: t.poort };
      case 'fakkel':
        return { groep: 'verdediging', naam: t.fakkel };
      default:
        return null;
    }
  }

  /**
   * Een gloed (twee lijnen in het geel van de meldingen) om een knop van w bij h, met het midden op (x, y). Sinds 0.52.0
   * een (tijdelijk) vast plaatje: als Graphics met ronde hoeken werd hij elk beeld opnieuw uitgerekend.
   */
  private gloedPlaatje(x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
    return rondPlaatje(this, null, [
      { x: -w / 2 - 7, y: -h / 2 - 7, b: w + 14, h: h + 14, hoek: 12, rand: { kleur: palet.gloed, alpha: 0.35, dikte: 6 } },
      { x: -w / 2 - 5, y: -h / 2 - 5, b: w + 10, h: h + 10, hoek: 10, rand: { kleur: palet.gloed, alpha: 1, dikte: 3 } },
    ])
      .setOrigin(0.5)
      .setPosition(x, y);
  }

  /** Waar de knop Bouwen op het scherm staat (midden en maat), of null als hij niet te zien is. */
  private bouwKnopVak(): { x: number; y: number; w: number; h: number } | null {
    const k = this.tutBouwKnop;
    if (!this.dagKnoppen.visible || !k.visible) return null;
    const s = this.dagKnoppen.scaleX;
    return { x: this.dagKnoppen.x + k.x * s, y: this.dagKnoppen.y + k.y * s, w: 110 * s, h: 52 * s };
  }

  /**
   * Elk beeld: de melding, de pijl en de gloed van de tutorial (welke stap er staat, zeggen de spelregels in
   * systemen/tutorial.ts). Een pijl boven het doel als het in beeld is, anders aan de schermrand; bij een knop ook een
   * gloed eromheen; bij "lopen" een duim die over het scherm schuift.
   */
  private werkTutorialBij(): void {
    const nu = this.spel.tutorial.nu;
    const id = nu ? (nu.id === 'hakken' && nu.doel === 'vakje' ? 'hakkenVakje' : nu.id) : null;
    if (id !== this.tutId) {
      this.tutId = id;
      if (id) this.zetTutorialTekst(teksten.tutorial[id]);
    }
    const t = this.time.now / 1000;
    // Te zien? Niet bij pauze, game over, een dwarse telefoon, het startbord, de titel, de zonsopgang of het dagoverzicht.
    const zien =
      id !== null && !this.gepauzeerd && !this.spel.isOver && !this.dwars && !this.startBord && this.titel.alpha < 0.05 && this.spel.fase !== 'ochtend' && !this.dagVondstBord;
    if (this.tutBord.visible !== zien) {
      this.tutBord.setVisible(zien);
      // Een gewone melding die er al stond, schuift mee (eronder, of terug naar boven).
      if (this.melding.visible) this.melding.setY(this.meldingY(this.meldingHoogte));
    }
    this.spel.tutorialZichtbaar = zien;
    // De pijl, de gloed en de duim: niet achter een bord, in de bouwstand of met het testmenu open.
    const bord =
      this.heldBord || this.bouwBord || this.afbreekBord || this.aanstelBord || this.mensBord || this.uitrustBord || this.wapenkamerBord || this.opslagBord || this.mastBord || this.keuzeBord || this.bouwStand || this.testmenu;
    let pijl: { x: number; y: number; hoek: number } | null = null;
    let ring: { x: number; y: number; w: number; h: number } | null = null;
    let duim = false;
    if (zien && nu && !bord) {
      const wip = Math.sin(t * 6) * 6;
      if (nu.doel === 'duim') duim = true;
      else if (nu.doel === 'bouwknop' || nu.doel === 'vakje') {
        const maat = instellingen.vakjes.maat;
        const b = this.vakje.beeld;
        ring = nu.doel === 'vakje' ? { x: b.x, y: b.y, w: maat, h: maat } : this.bouwKnopVak();
        // Bij het vakje van links (erboven staat de rij knoppen), bij Bouwen van boven.
        if (ring && nu.doel === 'vakje') pijl = { x: ring.x - ring.w / 2 - 12 - wip, y: ring.y, hoek: 0 };
        else if (ring) pijl = { x: ring.x, y: ring.y - ring.h / 2 - 12 - wip, hoek: Math.PI / 2 };
      } else if (nu.doel !== 'geen' && this.spel.tutorialDoel) {
        const d = this.spel.tutorialDoel;
        const p = this.opScherm(d.x, d.y);
        const { breedte, hoogte } = scherm;
        const boven = this.rijOnder + 8 + this.tutHoogte + 36;
        const onder = hoogte - scherm.veiligOnder - 120;
        if (p.x > 34 && p.x < breedte - 34 && p.y > boven && p.y < onder) {
          // In beeld: erboven, wijzend naar beneden, licht op en neer.
          pijl = { x: p.x, y: p.y - 24 - wip, hoek: Math.PI / 2 };
        } else {
          // Buiten beeld: aan de schermrand, wijzend naar het doel.
          const marge = 34;
          const mx = breedte / 2;
          const my = (boven + onder) / 2;
          const dx = p.x - mx;
          const dy = p.y - my;
          const tx = dx > 0 ? (breedte - marge - mx) / dx : dx < 0 ? (marge - mx) / dx : Infinity;
          const ty = dy > 0 ? (onder - my) / dy : dy < 0 ? (boven - my) / dy : Infinity;
          const k = Math.min(tx, ty);
          pijl = { x: mx + dx * k, y: my + dy * k, hoek: Math.atan2(dy, dx) };
        }
      }
    }
    if (this.tutPijl.visible !== !!pijl) this.tutPijl.setVisible(!!pijl);
    if (pijl) this.tutPijl.setPosition(pijl.x, pijl.y).setRotation(pijl.hoek);
    if (this.tutRing.visible !== !!ring) this.tutRing.setVisible(!!ring);
    if (ring) {
      // Alleen een nieuw plaatje als de knop een andere maat heeft (het oude verdwijnt dan).
      const maat = `${Math.round(ring.w)}x${Math.round(ring.h)}`;
      if (maat !== this.tutRingMaat) {
        this.tutRingMaat = maat;
        this.tutRing.removeAll(true);
        this.tutRing.add(this.gloedPlaatje(0, 0, Math.round(ring.w), Math.round(ring.h)));
      }
      this.tutRing.setPosition(ring.x, ring.y).setAlpha(0.7 + 0.3 * Math.sin(t * 5));
    }
    if (this.tutDuim.visible !== duim) this.tutDuim.setVisible(duim);
    if (duim) {
      // Een duim die heen en weer schuift, zoals de joystick (die verschijnt waar je je duim neerzet).
      const r = instellingen.joystick.straal;
      this.tutDuim.setPosition(scherm.breedte / 2, scherm.hoogte * 0.7);
      this.tutDuimStip.setX(Math.sin(t * 2.2) * r * 0.6);
    }
    // De gloed op het bouwbord pulseert mee.
    if (this.tutBouwGloed?.active) this.tutBouwGloed.setAlpha(0.7 + 0.3 * Math.sin(t * 5));
  }

  private maakMelding(): void {
    this.meldingTekst = this.tekst('', letters.stencil, 18, palet.gloed.hex).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true).setAlign('center');
    // Sinds 0.24.1 boven de borden (diepte 99), zodat een melding als "Loop naar de wapenkamer" ook daar te zien is.
    this.melding = uiterlijk.bord(this, MELDING_BREEDTE, 54, this.meldingTekst).setDepth(100).setVisible(false);
  }

  /** Een verkenner meldt een grote groep die vannacht van zijn kant komt (sinds 0.35.0): wat langer te zien. */
  private verkennerMeldt(kant: Kant): void {
    this.toonMelding(teksten.verkenner.melding(teksten.kanten.kort[kant], teksten.kanten.uit[kant]), instellingen.verkenner.meldSeconden);
  }

  /** De bazenronde (sinds 0.37.0): de baas verschijnt. Het spel laat hem brullen en het beeld schudden; hier de melding. */
  private baasKomt(): void {
    this.toonMelding(teksten.baasKomt, 3);
  }

  /** De eerste keer dat je een zombiesoort verslaat (sinds 0.37.0): zijn kaart staat nu in de verzameling. */
  private nieuweZombieKaart(soort: ZombieNaam): void {
    this.toonMelding(teksten.nieuweZombieKaart(teksten.zombies[soort]));
  }

  /**
   * Kort een houten bordje met een tekst, dat vanzelf weer verdwijnt (sinds 0.18.0 zonder icoon, ook bij "Level up!").
   * Sinds 0.35.0 mag de tekst twee regels hebben (het bordje wordt dan hoger) en kan hij langer blijven staan.
   */
  private toonMelding(tekst: string, seconden = 1.6): void {
    this.meldingTekst.setScale(1).setText(tekst);
    // Past de tekst niet, dan wordt het bordje breder (tot vlak bij de schermrand) en zo nodig de tekst iets kleiner.
    const ruimte = scherm.breedte - 24;
    const nodig = Math.min(ruimte, Math.max(MELDING_BREEDTE, Math.ceil(this.meldingTekst.width) + 36));
    const hoog = Math.max(54, Math.ceil(this.meldingTekst.height) + 24);
    if (nodig !== this.meldingBreedte || hoog !== this.meldingHoogte) {
      const { x, y } = this.melding;
      this.tweens.killTweensOf(this.melding);
      this.melding.remove(this.meldingTekst);
      this.melding.destroy();
      this.melding = uiterlijk.bord(this, nodig, hoog, this.meldingTekst).setDepth(100).setPosition(x, y);
      this.meldingBreedte = nodig;
      this.meldingHoogte = hoog;
    }
    if (this.meldingTekst.width > nodig - 28) this.meldingTekst.setScale((nodig - 28) / this.meldingTekst.width);
    this.melding.setY(this.meldingY(this.meldingHoogte));
    this.tweens.killTweensOf(this.melding);
    this.melding.setVisible(true).setAlpha(0).setScale(0.8);
    this.tweens.add({ targets: this.melding, alpha: 1, scale: 1, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: this.melding,
      alpha: 0,
      delay: seconden * 1000,
      duration: 400,
      onComplete: () => this.melding.setVisible(false),
    });
  }

  // ---------------------------------------------------------------- dag

  /** Overdag onderin: "Held" (verbeterpunten besteden) en "Start de nacht". */
  private maakDag(): void {
    // Drie knoppen naast elkaar: Held, Bouwen en Start de nacht (samen DAG_RIJ breed).
    const held = this.knop(teksten.held.knop(0), 100, 52, 18, () => this.openHeldBord()).setX(-136);
    this.heldKnopTekst = held.list[1] as Phaser.GameObjects.Text;
    const bouwen = this.knop(teksten.bouwen.knop, 110, 52, 18, () => this.openBouwBord()).setX(-23);
    this.tutBouwKnop = bouwen;
    const start = this.knop(teksten.startNacht, 150, 52, 18, () => this.spel.startNacht()).setX(111);
    this.dagKnoppen = this.add.container(0, 0, [held, bouwen, start]).setDepth(50).setVisible(false);
    this.alleenOverdag = [held, start];
  }

  /** De snelheidsknop laat zien wat aan staat: "2x" fel, "1x" gedimd. */
  private toonSnelheid(): void {
    const twee = this.spel.snelheid === 2;
    this.snelGetoond = this.spel.snelheid;
    (this.snelKnop.list[1] as Phaser.GameObjects.Text).setText(twee ? '2x' : '1x');
    this.snelKnop.setAlpha(twee ? 1 : 0.6);
  }

  /** 's Nachts (sinds 0.40.0) staat alleen "Bouwen" onderin; overdag alle drie. */
  private zetNachtKnoppen(nacht: boolean): void {
    for (const k of this.alleenOverdag) k.setVisible(!nacht);
    if (!this.spel.isOver && !this.bouwStand) this.toon(this.dagKnoppen);
  }

  private dagBegonnen(nummer: number): void {
    this.zetDagNummer(teksten.dag(nummer));
    this.tweens.killTweensOf([this.zonLaag, this.zonBord]);
    this.tweens.add({ targets: [this.zonLaag, this.zonBord], alpha: 0, duration: 300, onComplete: () => {
      this.zonLaag.setVisible(false);
      this.zonBord.setVisible(false);
    } });
    for (const k of this.alleenOverdag) k.setVisible(true);
    this.toon(this.dagKnoppen, 600);
    // Een nieuwe dag: na "Later" mag het bordje nu weer.
    this.versieUitgesteld = false;
    this.kijkNaarVersie();
  }

  /** Rustig laten verschijnen of verdwijnen. */
  private toon(ding: Phaser.GameObjects.Container, vertraging = 0): void {
    this.tweens.killTweensOf(ding);
    ding.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: ding, alpha: 1, delay: vertraging, duration: 400 });
  }

  private verberg(ding: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(ding);
    ding.setVisible(false);
  }

  // ---------------------------------------------------------------- aanstellen (sinds 0.21.0)

  /**
   * Het aanstel-bord van een taakgebouw (tik op het gebouw): bovenaan de werkplekken (wie er werkt, met "Weg"; een
   * wissel die pas na het slapen ingaat, staat erbij), daaronder iedereen die je kunt kiezen. Wat niet kan, is grijs.
   * Bij de houthakkershut (sinds 0.23.0) per werkplek een hakbijl (vol of vaag: wel of geen bijl) en een knop om je
   * eigen hakbijl af te geven. Bij de barak (sinds 0.23.0) bovenaan een pistool met het aantal vrije wapens in de
   * wapenkamer ("0" in het rood): zonder wapen zijn de namen grijs.
   */
  toonAanstelBord(b: Bouwwerk): void {
    this.sluitAanstelBord();
    if (!isWerkplek(b.soort)) return;
    const spel = this.spel;
    const ov = spel.overlevenden;
    const t = teksten.taken;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const werkers = ov.bezetting(b);
    // (Een uitkijktoren heeft één plek: de wachter, sinds 0.31.0.)
    const plekken = ov.werkplekken(b);
    const toren = b.soort === 'uitkijktoren';
    const vol = werkers.length >= plekken;
    const kandidaten = ov.lijst.filter((o) => o.stand !== 'wacht' && !werkers.includes(o));
    // (De steengroeve, sinds 0.49.0; sinds 0.58.0 een houweel per werkplek in plaats van een hakbijl.)
    const hut = b.soort === 'houthakkershut' || b.soort === 'steengroeve';
    const houweel = spel.gereedschapVan(b) === 'houweel';
    const gereedschap: IcoonNaam = houweel ? 'houweel' : 'hakbijl';
    const barak = b.soort === 'barak';
    // De verzamelpost (sinds 0.35.0): bovenaan een knop naar het bord Verkenners. De barak (sinds 0.36.0): naar het bord
    // Commandeur.
    const post = b.soort === 'verzamelpost' && b.af;
    const bevel = barak && b.af;
    const bijlen = hut ? spel.hutBijlen(b) : [];
    const kolommen = 3;
    const kandidaatRijen = Math.ceil(kandidaten.length / kolommen);
    const breedte = 340;
    // Sinds 0.43.0 (deel D): per bouwer (werkplaats) en per looter (verzamelpost) een keuze, onder zijn naam.
    const keuze = b.soort === 'werkplaats' ? 'bouw' : b.soort === 'verzamelpost' ? 'loot' : null;
    const rijHoog = keuze ? 84 : 50;
    const hoogte = 70 + (hut || toren ? 58 : 0) + (barak ? 46 : 0) + (post || bevel ? 58 : 0) + plekken * rijHoog + 12 + kandidaatRijen * 46 + 10 + 46 + 22;
    const kop = this.tekst(teksten.bouwen[b.soort], letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    let y = boven + 70;
    if (hut) {
      const geef = this.knop(houweel ? t.geefHouweel : t.geefBijl, 240, 46, 18, () => {
        // Sinds 0.24.1: alleen als de held bij de hut staat (je geeft hem echt af).
        if (!spel.heldBijGebouw(b)) {
          this.toonMelding(houweel ? t.loopNaarGroeve : t.loopNaarHut);
          return;
        }
        if (spel.geefBijlAan(b)) this.toonAanstelBord(b);
      }).setPosition(0, y + 23);
      this.metIcoon(geef, gereedschap, 240, 40);
      const heeft = houweel ? spel.held.uit.houweel !== null : spel.held.heeft('bijl');
      if (!heeft || bijlen.every((x) => x)) geef.setAlpha(0.35).disableInteractive();
      delen.push(geef);
      y += 58;
    }
    // Uitkijktoren (sinds 0.38.0): de radio die de held bij zich heeft, direct aan de wachter geven.
    if (toren) {
      const geef = this.knop(t.geefRadio, 240, 46, 18, () => {
        if (!spel.heldBijGebouw(b)) {
          this.toonMelding(t.loopNaarToren);
          return;
        }
        if (spel.geefRadioAan(b)) this.toonAanstelBord(b);
      }).setPosition(0, y + 23);
      this.metIcoon(geef, 'radio', 240, 40);
      if (spel.held.radiosMee <= 0 || !werkers[0] || werkers[0].radio) geef.setAlpha(0.35).disableInteractive();
      delen.push(geef);
      y += 58;
    }
    if (post) {
      const verkenners = this.knop(t.verkenners, 240, 46, 18, () => this.toonVerkennerBord(b)).setPosition(0, y + 23);
      delen.push(this.metIcoon(verkenners, 'taak-verkennen', 240, 40));
      y += 58;
    }
    if (bevel) {
      const commandeur = this.knop(t.commandeur, 240, 46, 18, () => this.toonCommandeurBord(b)).setPosition(0, y + 23);
      delen.push(this.metIcoon(commandeur, 'taak-bewaken', 240, 40));
      y += 58;
    }
    if (barak) {
      // Hoeveel wapens er vrij zijn: een pistool met het getal (rood als het 0 is).
      const vrij = spel.bouw.inWapenkamers('pistolen');
      delen.push(tekenPistool(this.add.graphics()).setScale(1.3).setPosition(-22, y + 18));
      const getal = this.tekst(String(vrij), letters.stencil, 30, vrij > 0 ? palet.oudPapier.hex : palet.roest.hex).setOrigin(0, 0.5).setPosition(8, y + 18);
      // Rood op hout is donker: een lichte rand eromheen maakt de 0 goed leesbaar.
      if (vrij <= 0) getal.setStroke(palet.oudPapier.hex, 4);
      delen.push(getal);
      y += 46;
    }
    // De werkplekken.
    for (let i = 0; i < plekken; i++) {
      const o = werkers[i];
      const ry = y + 21;
      const vakHoog = rijHoog - 8;
      const vak = this.add.rectangle(0, y + vakHoog / 2, breedte - 60, vakHoog, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.nachtzwart.getal, 0.6);
      delen.push(vak);
      // Houthakkershut: een hakbijl per werkplek (vaag als er geen is). Uitkijktoren: heeft de wachter een radio?
      if (hut) delen.push(icoon(this, gereedschap, 30).setPosition(-breedte / 2 + 50, ry).setAlpha(bijlen[i] ? 1 : 0.22));
      if (toren) delen.push(icoon(this, 'radio', 30).setPosition(-breedte / 2 + 50, ry).setAlpha(o?.radio ? 1 : 0.22));
      const naamX = -breedte / 2 + (hut || toren ? 72 : 44);
      if (!o) {
        delen.push(this.tekst(t.vrij, letters.marker, 20, palet.oudPapier.hex).setAlpha(0.5).setOrigin(0.5).setPosition(0, y + vakHoog / 2));
      } else {
        const wissel = o.gepland !== undefined;
        delen.push(this.pasIn(this.tekst(o.naam, letters.stencil, 20, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(naamX, wissel ? ry - 8 : ry), breedte / 2 - 125 - naamX));
        if (wissel) delen.push(this.tekst(t.naSlapen, letters.marker, 15, palet.gloed.hex).setOrigin(0, 0.5).setPosition(naamX, ry + 11));
        delen.push(this.knop(t.weg, 86, 34, 16, () => {
          ov.haalWeg(o);
          this.toonAanstelBord(b);
        }).setPosition(breedte / 2 - 80, ry));
        // De keuze (sinds 0.43.0): drie knoppen naast elkaar; de gekozen is fel, de andere vaag (zoals de tabbladen).
        if (keuze === 'bouw') {
          BOUW_MODI.forEach((m, j) => {
            const knop = this.knop(t.bouwModi[m], 88, 30, 14, () => {
              o.bouwModus = m;
              this.toonAanstelBord(b);
            }).setPosition((j - 1) * 94, y + 58);
            if (o.bouwModus !== m) knop.setAlpha(0.45);
            delen.push(knop);
          });
        } else if (keuze === 'loot') {
          LOOT_MODI.forEach((m, j) => {
            const knop = this.knop(t.lootModi[m], 88, 30, 14, () => {
              o.lootModus = m;
              this.toonAanstelBord(b);
            }).setPosition((j - 1) * 94, y + 58);
            if (o.lootModus !== m) knop.setAlpha(0.45);
            delen.push(knop);
          });
        }
      }
      y += rijHoog;
    }
    y += 12;
    // Wie je kunt kiezen (ook wie al een andere taak heeft).
    const kanWapen = b.soort !== 'barak' || ov.wapenVrij();
    kandidaten.forEach((o, i) => {
      const kx = ((i % kolommen) - 1) * 104;
      const ky = y + 19 + Math.floor(i / kolommen) * 46;
      const knop = this.knop(o.naam, 98, 38, 16, () => {
        if (ov.stelAan(o, b)) this.toonAanstelBord(b);
      }).setPosition(kx, ky);
      if (vol || (!kanWapen && !o.pistool)) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      // Werkt hij al ergens (sinds 0.24.1)? Dan het icoon van dat gebouw op de hoek van zijn knop. Kies je hem toch,
      // dan stapt hij over (na het slapen, zoals altijd bij een wissel).
      this.hoekIcoon(delen, o, kx, ky);
    });
    y += kandidaatRijen * 46 + 10;
    delen.push(this.knop(t.sluiten, 160, 46, 18, () => this.sluitAanstelBord()).setY(y + 23));
    const { breedte: sb, hoogte: sh } = scherm;
    this.aanstelBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte));
  }

  /**
   * Werkt hij al ergens (sinds 0.24.1)? Dan het icoon van dat gebouw (of, sinds 0.35.0, het kompas van een verkenner; sinds
   * 0.36.0 de verrekijker van de commandeur) op de hoek van zijn knop. Kies je hem toch, dan stapt hij over (na het
   * slapen, zoals altijd bij een wissel).
   */
  private hoekIcoon(delen: Phaser.GameObjects.GameObject[], o: Overlevende, kx: number, ky: number): void {
    const ov = this.spel.overlevenden;
    const werk = ov.doelGebouw(o);
    const naam: IcoonNaam | null = ov.doelBevel(o) ? 'taak-bewaken' : ov.doelKant(o) !== null ? 'taak-verkennen' : werk && isWerkplek(werk.soort) ? werkIcoon(werk.soort) : null;
    if (!naam) return;
    const hoek = this.add.circle(kx + 42, ky - 15, 12, palet.nachtzwart.getal, 0.85).setStrokeStyle(2, palet.gloed.getal, 1);
    delen.push(hoek, icoon(this, naam, 20).setPosition(kx + 42, ky - 15));
  }

  /** Welke kant er gekozen is op het bord Verkenners (een vrije kant; null: de eerste vrije). */
  private verkenKeuze: Kant | null = null;

  /**
   * Het bord Verkenners (sinds 0.35.0, deel C), via de verzamelpost: vier rijen, één per kant (noord, oost, zuid, west),
   * met wie daar verkent ("Weg" haalt hem eraf; een wissel die pas na het slapen ingaat, staat erbij). Een vrije kant
   * kies je door erop te tikken (hij licht op; eerst is dat de eerste vrije kant); daaronder iedereen die je kunt
   * kiezen. Zonder uitleg.
   */
  toonVerkennerBord(post: Bouwwerk): void {
    this.sluitAanstelBord();
    const spel = this.spel;
    const ov = spel.overlevenden;
    const t = teksten.taken;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const wie = KANTEN.map((k) => ov.verkennerVoor(k));
    if (this.verkenKeuze !== null && wie[this.verkenKeuze]) this.verkenKeuze = null;
    const keuze = this.verkenKeuze ?? KANTEN.find((k) => !wie[k]) ?? null;
    const kandidaten = ov.lijst.filter((o) => o.stand !== 'wacht' && o.leven > 0 && ov.doelKant(o) === null);
    const kolommen = 3;
    const kandidaatRijen = Math.ceil(kandidaten.length / kolommen);
    const breedte = 340;
    const hoogte = 70 + 4 * 50 + 12 + kandidaatRijen * 46 + 10 + 46 + 22;
    const kop = this.tekst(t.verkenners, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    let y = boven + 70;
    for (const k of KANTEN) {
      const o = wie[k];
      const ry = y + 21;
      const gekozen = !o && k === keuze;
      const vak = this.add
        .rectangle(0, ry, breedte - 60, 42, palet.nachtzwart.getal, gekozen ? 0.55 : 0.35)
        .setStrokeStyle(gekozen ? 3 : 2, gekozen ? palet.gloed.getal : palet.nachtzwart.getal, gekozen ? 1 : 0.6);
      if (!o) {
        vak.setInteractive({ useHandCursor: true });
        vak.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
          this.verkenKeuze = k;
          this.toonVerkennerBord(post);
        });
      }
      delen.push(vak);
      delen.push(icoon(this, 'taak-verkennen', 30).setPosition(-breedte / 2 + 50, ry).setAlpha(o ? 1 : 0.3));
      const naamX = -breedte / 2 + 72;
      // Boven: de kant (en "na het slapen" als er een wissel klaarstaat); onder: wie er verkent (of "vrij").
      const wissel = !!o && (o.verkent !== k || o.geplandKant !== undefined);
      const kantTekst = wissel ? `${teksten.kanten.naam[k]} · ${t.naSlapen}` : teksten.kanten.naam[k];
      // (Niet onder de knop "Weg" door: dan iets kleiner.)
      delen.push(this.pasIn(this.tekst(kantTekst, letters.marker, 15, palet.gloed.hex).setOrigin(0, 0.5).setPosition(naamX, ry - 10), breedte / 2 - (o ? 128 : 30) - naamX));
      if (o) {
        delen.push(this.pasIn(this.tekst(o.naam, letters.stencil, 19, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(naamX, ry + 9), breedte / 2 - 125 - naamX));
        delen.push(this.knop(t.weg, 86, 34, 16, () => {
          ov.haalWegKant(o);
          this.toonVerkennerBord(post);
        }).setPosition(breedte / 2 - 80, ry));
      } else {
        delen.push(this.tekst(t.vrij, letters.marker, 18, palet.oudPapier.hex).setAlpha(0.5).setOrigin(0, 0.5).setPosition(naamX, ry + 9));
      }
      y += 50;
    }
    y += 12;
    kandidaten.forEach((o, i) => {
      const kx = ((i % kolommen) - 1) * 104;
      const ky = y + 19 + Math.floor(i / kolommen) * 46;
      const knop = this.knop(o.naam, 98, 38, 16, () => {
        if (keuze !== null && ov.stelAanKant(o, keuze)) {
          this.verkenKeuze = null;
          this.toonVerkennerBord(post);
        }
      }).setPosition(kx, ky);
      if (keuze === null) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      this.hoekIcoon(delen, o, kx, ky);
    });
    y += kandidaatRijen * 46 + 10;
    delen.push(this.knop(t.terug, 140, 46, 18, () => this.toonAanstelBord(post)).setPosition(-76, y + 23));
    delen.push(this.knop(t.sluiten, 140, 46, 18, () => this.sluitAanstelBord()).setPosition(76, y + 23));
    const { breedte: sb, hoogte: sh } = scherm;
    this.aanstelBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte));
  }

  /**
   * Het bord Commandeur (sinds 0.36.0, deel D), via de barak. Sinds 0.47.0 (deel G) kan niet iedereen het meer worden:
   * het bord toont de commandeurs in het kamp (er mogen er meer zijn), elk met zijn specialiteit en of hij een radio
   * heeft ("Weg" haalt hem eraf, "Aanstellen" zet hem er weer op; een wissel die pas na het slapen ingaat, staat erbij).
   * Daaronder wat de specialiteiten doen, hoeveel bewakers er geleid worden, en de drie instructies voor de geleide
   * bewakers (tik om te wisselen). Zonder uitleg.
   */
  toonCommandeurBord(barak: Bouwwerk): void {
    this.sluitAanstelBord();
    const ov = this.spel.overlevenden;
    const t = teksten.taken;
    const c = teksten.commandeur;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const wie = ov.commandeursInKamp();
    const actief = ov.commandeurs;
    const specialiteiten = SPECIALITEITEN.filter((s) => actief.some((o) => o.specialiteit === s));
    const bewakers = ov.lijst.filter((o) => o.stand !== 'wacht' && o.leven > 0 && ov.baan(o) === 'bewaker');
    const geleid = bewakers.filter((o) => ov.geleid(o)).length;
    const breedte = 340;
    const rijen = Math.max(1, wie.length);
    const hoogte = 70 + rijen * 50 + 6 + specialiteiten.length * 22 + (bewakers.length > 0 ? 24 : 0) + 6 + 3 * 46 + 6 + 46 + 22;
    const kop = this.tekst(t.commandeur, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    let y = boven + 70;
    const naamX = -breedte / 2 + 72;
    // Wie het zijn (of "nog geen commandeur").
    if (wie.length === 0) {
      const ry = y + 21;
      delen.push(this.add.rectangle(0, ry, breedte - 60, 42, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.nachtzwart.getal, 0.6));
      delen.push(icoon(this, 'taak-bewaken', 30).setPosition(-breedte / 2 + 50, ry).setAlpha(0.3));
      delen.push(this.pasIn(this.tekst(c.geen, letters.marker, 18, palet.oudPapier.hex).setAlpha(0.5).setOrigin(0.5).setPosition(14, ry), breedte - 140));
    }
    for (const o of wie) {
      const ry = y + 21;
      const inDienst = ov.doelBevel(o);
      delen.push(this.add.rectangle(0, ry, breedte - 60, 42, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.nachtzwart.getal, 0.6));
      delen.push(icoon(this, 'taak-bewaken', 30).setPosition(-breedte / 2 + 50, ry).setAlpha(inDienst ? 1 : 0.3));
      // (De knop rechts begint bij x = 38: de tekst links houdt 6 beeldpunten afstand.)
      const knopX = breedte / 2 - 84;
      const ruimte = knopX - 48 - 6 - naamX;
      delen.push(this.pasIn(this.tekst(o.naam, letters.stencil, 19, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(naamX, ry - 9), ruimte));
      // Onder zijn naam: zijn specialiteit, en wat er speelt (iets anders aan het doen, een wissel, of geen radio).
      const spec = o.specialiteit ? c.specialiteit[o.specialiteit] : '';
      const wissel = o.geplandBevel !== undefined;
      const zonderRadio = inDienst && !wissel && !o.radio;
      const stand = !inDienst ? this.taakNaam(o, true) : wissel ? t.naSlapen : zonderRadio ? c.geenRadio : '';
      const regel = stand ? `${spec} · ${stand}` : spec;
      const regelTekst = this.pasIn(this.tekst(regel, letters.marker, 15, zonderRadio ? palet.roest.hex : palet.gloed.hex).setOrigin(0, 0.5).setPosition(naamX, ry + 11), ruimte);
      // (Rood op hout is donker: een lichte rand eromheen maakt "geen radio" goed leesbaar.)
      if (zonderRadio) regelTekst.setStroke(palet.oudPapier.hex, 3);
      delen.push(regelTekst);
      delen.push(this.knop(inDienst ? t.weg : c.aanstellen, 96, 34, inDienst ? 16 : 14, () => {
        if (inDienst) ov.haalWegBevel(o);
        else ov.maakCommandeur(o);
        this.toonCommandeurBord(barak);
      }).setPosition(knopX, ry));
      y += 50;
    }
    if (wie.length === 0) y += 50;
    y += 6;
    // Wat de specialiteiten doen (elke specialiteit één keer).
    for (const s of specialiteiten) {
      delen.push(this.pasIn(this.tekst(`${c.specialiteit[s]}: ${c.effect[s]}`, letters.marker, 15, palet.oudPapier.hex).setOrigin(0.5).setPosition(0, y + 11), breedte - 60));
      y += 22;
    }
    // Hoeveel bewakers er geleid worden (elke commandeur leidt er een vast aantal).
    if (bewakers.length > 0) {
      delen.push(this.pasIn(this.tekst(c.geleid(geleid, bewakers.length), letters.marker, 15, palet.oudPapier.hex).setOrigin(0.5).setPosition(0, y + 12), breedte - 60));
      y += 24;
    }
    y += 6;
    // De instructies (voor de geleide bewakers): links wat, rechts een knop met hoe het staat. Tik: de volgende keuze.
    const b = ov.bevelen;
    const instructies: [string, string, () => void][] = [
      [c.doel, c.doelen[b.doel], () => (b.doel = volgende(DOEL_KEUZES, b.doel))],
      [c.afwijken, c.afstanden[b.afwijken], () => (b.afwijken = volgende(AFWIJKEN, b.afwijken))],
      [c.kogels, c.kogelGrens(b.kogels), () => (b.kogels = volgende(KOGEL_GRENZEN, b.kogels))],
    ];
    for (const [wat, stand, actie] of instructies) {
      const ky = y + 21;
      // (Links tot x = -26, de knop begint bij x = -10: nooit over elkaar, ook niet bij een lange tekst.)
      delen.push(this.pasIn(this.tekst(wat, letters.marker, 17, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 30, ky), 114));
      const knop = this.knop(stand, 150, 38, 16, () => {
        actie();
        this.toonCommandeurBord(barak);
      }).setPosition(breedte / 2 - 30 - 75, ky);
      if (actief.length === 0) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      y += 46;
    }
    y += 6;
    delen.push(this.knop(t.terug, 140, 46, 18, () => this.toonAanstelBord(barak)).setPosition(-76, y + 23));
    delen.push(this.knop(t.sluiten, 140, 46, 18, () => this.sluitAanstelBord()).setPosition(76, y + 23));
    const { breedte: sb, hoogte: sh } = scherm;
    this.aanstelBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte));
  }

  /**
   * Zijn taak (nu, of straks na een wissel): het gebouw, verkenner met zijn kant (sinds 0.35.0), commandeur (0.36.0), of
   * "geen taak".
   */
  private taakNaam(o: Overlevende, straks: boolean): string {
    const ov = this.spel.overlevenden;
    if (straks ? ov.doelBevel(o) : o.bevel) return teksten.taken.commandeur;
    const kant = straks ? ov.doelKant(o) : o.verkent;
    if (kant !== null) return teksten.taken.verkenner(teksten.kanten.kort[kant]);
    const g = straks ? ov.doelGebouw(o) : o.werkGebouw;
    return g && isWerkplek(g.soort) ? teksten.bouwen[g.soort] : teksten.taken.geenTaak;
  }

  /**
   * Het bordje van één overlevende: zijn naam in een tekstvak (aan te passen, zoals bij de feedback) en daaronder waar
   * hij werkt (het icoon en de naam van het gebouw, of "geen taak"; een wissel die nog komt staat erbij). Geen uitleg.
   */
  toonMensBord(o: Overlevende): void {
    this.sluitMensBord();
    const t = teksten.taken;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const breedte = 290;
    // (Sinds 0.41.0 een rij hoger: zijn kleding.)
    const hoogte = 284;
    const boven = -hoogte / 2;
    const leeg = this.tekst('', letters.marker, 10, palet.oudPapier.hex);
    const bord = uiterlijk.bord(this, breedte, hoogte, leeg);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    // Waar hij werkt (en waar hij na het slapen gaat werken).
    const werk = o.werkGebouw;
    const wy = boven + 104;
    // (Een verkenner, sinds 0.35.0: het kompas en "Verkenner noord".)
    const werkPlaatje: IcoonNaam | null = o.bevel ? 'taak-bewaken' : o.verkent !== null ? 'taak-verkennen' : werk && isWerkplek(werk.soort) ? werkIcoon(werk.soort) : null;
    if (werkPlaatje) {
      delen.push(icoon(this, werkPlaatje, 34).setPosition(-breedte / 2 + 44, wy));
      delen.push(this.pasIn(this.tekst(this.taakNaam(o, false), letters.marker, 22, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 70, wy), breedte - 100));
    } else {
      delen.push(this.tekst(t.geenTaak, letters.marker, 22, palet.oudPapier.hex).setAlpha(0.6).setOrigin(0.5).setPosition(0, wy));
    }
    const naar = this.taakNaam(o, true);
    if ((o.gepland !== undefined || o.geplandKant !== undefined || o.geplandBevel !== undefined) && naar !== this.taakNaam(o, false)) {
      delen.push(this.pasIn(this.tekst(`${t.naSlapen}: ${naar}`, letters.marker, 16, palet.gloed.hex).setOrigin(0.5).setPosition(0, wy + 28), breedte - 40));
    }
    delen.push(...this.kledingRij(o, boven + 176, breedte));
    delen.push(this.knop(t.sluiten, 140, 46, 18, () => this.sluitMensBord()).setY(boven + hoogte - 38));
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte);
    // Bovenin (onder de inkeping), zodat het toetsenbord van de telefoon het niet bedekt.
    const y = scherm.veiligBoven + 12 + (hoogte / 2) * schaal;
    this.mensBord = this.add.container(sb / 2, y, delen).setDepth(99).setScale(schaal);
    this.mensVan = o;
    if (!this.mensNaam) {
      this.mensNaam = new Naamveld(instellingen.taken.maxNaam);
      this.mensNaam.veld.addEventListener('focus', () => zetToetsenbordOpen(true));
      this.mensNaam.veld.addEventListener('blur', () => {
        zetToetsenbordOpen(false);
        this.bewaarNaam();
      });
    }
    const vb = (breedte - 50) * schaal;
    this.mensNaam.veld.placeholder = t.naam;
    this.mensNaam.toon({ x: sb / 2 - vb / 2, y: y + (boven + 26) * schaal, breedte: vb, hoogte: 44 * schaal }, o.naam);
  }

  /**
   * Zijn kleding (sinds 0.41.0): rugtas, hardloopschoenen en bodyarmor. Een tik op iets wat hij draagt: terug naar de
   * opslag. Een tik op een leeg vakje: hij krijgt het beste dat er in de opslag ligt (licht op als er iets ligt).
   */
  private kledingRij(o: Overlevende, y: number, breedte: number): Phaser.GameObjects.GameObject[] {
    const spel = this.spel;
    const delen: Phaser.GameObjects.GameObject[] = [];
    delen.push(this.pasIn(this.tekst(teksten.uitrusting.kleding, letters.marker, 18, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 18, y), 86));
    KLEDING.forEach((k: Kleding, i) => {
      const z = o.kleding[k];
      const beste = this.besteInOpslag(k);
      const vak = this.vakjeMet(z ? { naam: k, zeld: z } : null, k, 46);
      if (!z) vak.beeld.setAlpha(beste ? 0.55 : 0.2);
      vak.beeld.setPosition(-breedte / 2 + 140 + i * 58, y).setInteractive({ useHandCursor: true });
      vak.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const gelukt = z ? spel.neemKleding(o, k) : beste ? spel.geefKleding(o, beste) : false;
        if (gelukt) this.toonMensBord(o);
      });
      delen.push(vak.beeld);
    });
    return delen;
  }

  /** Het beste voorwerp van deze soort in de opslag (kist en wapenkamers), of null. */
  private besteInOpslag(naam: VoorwerpNaam): Voorwerp | null {
    let beste: Voorwerp | null = null;
    for (const v of this.spel.voorraadVoorwerpen) if (v.naam === naam && (!beste || trede(v.zeld) > trede(beste.zeld))) beste = v;
    return beste;
  }

  /** Het plaatje voor een wapenvak: het pistoolvak toont een sniper als hij die heeft (sinds 0.41.0). */
  private wapenPlaatje(naam: WapenNaam): VoorwerpNaam {
    return naam === 'pistool' ? this.spel.held.vuurwapenNaam : naam;
  }

  /** Een vakje met een voorwerp (met de kleur als streepje), of leeg: dan het plaatje van de soort, vaag. */
  private vakjeMet(v: Voorwerp | null, soort: VoorwerpNaam, maat: number): Vakje {
    const vak = uiterlijk.vakje(this, maat, null, this.bordSchaal());
    vak.zetInhoud(v ? v.naam : soort, false);
    vak.zetGekozen(false);
    if (v) vak.zetZeldKleur(zeldzaamheidKleur[v.zeld].getal);
    vak.beeld.setAlpha(v ? 1 : 0.28);
    return vak;
  }

  /** Is deze plek (in de wereld) bij de held of bij de kist bij de tent? */
  private bijHeldOfKist(plek: { x: number; y: number }): boolean {
    const r = instellingen.overlevenden.tikBereik / this.spel.zoom;
    const { held, kist } = this.spel;
    return Math.hypot(plek.x - held.x, plek.y - held.y) <= r || Math.hypot(plek.x - kist.x, plek.y - kist.y) <= r;
  }

  /**
   * Het bord "Uitrusting" (sinds 0.41.0, deel B): bovenaan de vaste vakjes van de held, daaronder alles in de kist en de
   * wapenkamers. Een tik op iets in de opslag: aandoen (wat hij had, gaat naar de opslag). Een tik op een vakje: uitdoen
   * (het vuurwapen en het mes houdt hij altijd; daar zie je de kaart). Een radio of schep: de kaart.
   */
  toonUitrustBord(): void {
    this.spel.tutorialUitrusting();
    this.uitrustBord?.destroy();
    this.uitrustBord = null;
    const spel = this.spel;
    const held = spel.held;
    const t = teksten.uitrusting;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const breedte = 334;
    const hoogte = 468;
    const boven = -hoogte / 2;
    const kop = this.tekst(t.kop, letters.marker, 28, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    const opnieuw = () => this.toonUitrustBord();
    const OP = Phaser.Input.Events.GAMEOBJECT_POINTER_UP;
    // (Sinds 0.58.0 tien vakjes, met het houweel erbij: twee rijen van vijf.)
    VAKKEN.forEach((vak, i) => {
      const x = ((i % 5) - 2) * 64;
      const y = boven + 92 + Math.floor(i / 5) * 74;
      const v = held.voorwerpIn(vak);
      const soort: VoorwerpNaam = vak === 'vuurwapen' ? 'pistool' : vak;
      const vk = this.vakjeMet(v, soort, 50);
      vk.beeld.setPosition(x, y).setInteractive({ useHandCursor: true });
      vk.beeld.on(OP, () => {
        if (!v) return;
        if (vak === 'vuurwapen' || vak === 'mes') this.toonKaart(v.naam, v.zeld, 99.5);
        else if (spel.legAf(vak)) opnieuw();
      });
      delen.push(vk.beeld);
      const naam = v ? v.naam : soort;
      delen.push(this.pasIn(this.tekst(naam === 'schoenen' ? t.schoenenKort : teksten.wapens[naam], letters.typemachine, 12, palet.oudPapier.hex).setOrigin(0.5).setPosition(x, y + 34).setAlpha(v ? 1 : 0.5), 61));
    });
    // De opslag: per pagina 18 (6 breed, 3 hoog).
    const lijst = gesorteerd(spel.voorraadVoorwerpen, VOORWERP_NAMEN);
    const perPagina = 18;
    const paginas = Math.max(1, Math.ceil(lijst.length / perPagina));
    this.uitrustPagina = Math.min(this.uitrustPagina, paginas - 1);
    const oy = boven + 92 + 2 * 74 + 6;
    delen.push(this.pasIn(this.tekst(`${t.opslag} (${lijst.length})`, letters.marker, 18, palet.gloed.hex).setOrigin(0.5).setPosition(0, oy), breedte - 40));
    if (lijst.length === 0) delen.push(this.tekst(t.leeg, letters.typemachine, 15, palet.oudPapier.hex).setOrigin(0.5).setPosition(0, oy + 60).setAlpha(0.6));
    lijst.slice(this.uitrustPagina * perPagina, (this.uitrustPagina + 1) * perPagina).forEach((v, i) => {
      const x = ((i % 6) - 2.5) * 48;
      const y = oy + 38 + Math.floor(i / 6) * 48;
      const vk = this.vakjeMet(v, v.naam, 40);
      vk.beeld.setPosition(x, y).setInteractive({ useHandCursor: true });
      vk.beeld.on(OP, () => {
        if (vakVan(v.naam) && spel.rustUit(v)) opnieuw();
        else this.toonKaart(v.naam, v.zeld, 99.5);
      });
      delen.push(vk.beeld);
    });
    const knopY = hoogte / 2 - 38;
    delen.push(this.knop(t.sluiten, 130, 46, 18, () => this.sluitUitrustBord()).setY(knopY));
    if (paginas > 1) {
      const vorige = this.knop('<', 48, 46, 20, () => {
        this.uitrustPagina = (this.uitrustPagina + paginas - 1) % paginas;
        opnieuw();
      }).setPosition(-118, knopY);
      const volgende = this.knop('>', 48, 46, 20, () => {
        this.uitrustPagina = (this.uitrustPagina + 1) % paginas;
        opnieuw();
      }).setPosition(118, knopY);
      delen.push(vorige, volgende);
    }
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - scherm.veiligBoven - scherm.veiligOnder - 24) / hoogte);
    this.uitrustBord = this.add.container(sb / 2, scherm.veiligBoven + 12 + (hoogte / 2) * schaal, delen).setDepth(99).setScale(schaal);
  }

  private sluitUitrustBord(): void {
    if (!this.uitrustBord) return;
    this.uitrustBord.destroy();
    this.uitrustBord = null;
    if (!this.bouwBord && !this.afbreekBord && !this.aanstelBord && !this.mensBord) this.bouwLaag?.setVisible(false);
  }

  /** Iets beters gevonden (sinds 0.41.0): de keuze "Uitrusten" of "Naar de opslag" (na de vondsten die al wachten). */
  private keuzeGevonden(v: Voorwerp, nieuw = false): void {
    const toon = () => this.toonKeuze(v, nieuw);
    if (this.vondst?.echt || this.keuzeBord) this.vondstRij.push(toon);
    else toon();
  }

  /**
   * Het keuzebordje: het voorwerp met zijn gloed en kaart, wat de held nu heeft, en twee knoppen. Het ligt al in de
   * opslag; "Uitrusten" doet het aan (het oude gaat naar de opslag), "Naar de opslag" laat het daar. Het spel loopt door.
   */
  private toonKeuze(v: Voorwerp, nieuw: boolean): void {
    const vak = vakVan(v.naam);
    if (!vak || this.spel.isOver) {
      this.time.delayedCall(100, () => this.volgendeVondst());
      return;
    }
    geluid.speel(`vondst_${v.zeld}`);
    const t = teksten.uitrusting;
    const breedte = 300;
    const hoogte = 360;
    const boven = -hoogte / 2;
    const kop = this.tekst(teksten.wapens[v.naam], letters.marker, 26, palet.oudPapier.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const kleur = zeldzaamheidKleur[v.zeld];
    const gloed = uiterlijk.vondstGloed(this, kleur, 120).setPosition(0, boven + 106);
    const groot = this.vakjeMet(v, v.naam, 70);
    groot.beeld.setPosition(0, boven + 106);
    const delen: Phaser.GameObjects.GameObject[] = [bord, gloed, groot.beeld];
    if (nieuw) delen.push(this.tekst(teksten.kaart.nieuw, letters.stencil, 18, palet.gloed.hex).setOrigin(0.5).setPosition(56, boven + 70).setAngle(-14).setStroke(palet.nachtzwart.hex, 5));
    delen.push(this.maakKaartRegels(v.naam, v.zeld).setY(boven + 150));
    const oud = this.spel.held.voorwerpIn(vak);
    if (oud) {
      const ny = hoogte / 2 - 104;
      delen.push(this.tekst(`${t.nu}:`, letters.marker, 18, palet.oudPapier.hex).setOrigin(1, 0.5).setPosition(-24, ny));
      delen.push(this.vakjeMet(oud, oud.naam, 40).beeld.setPosition(6, ny));
      delen.push(this.pasIn(this.tekst(teksten.wapens[oud.naam], letters.typemachine, 13, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(32, ny), 100));
    }
    const sluit = () => {
      if (this.keuzeBord !== c) return;
      c.destroy();
      this.keuzeBord = null;
      if (this.vondstRij.length > 0) this.time.delayedCall(250, () => this.volgendeVondst());
    };
    const knopY = hoogte / 2 - 40;
    delen.push(
      this.knop(t.uitrusten, 128, 46, 17, () => {
        this.spel.rustUit(v);
        sluit();
      }).setPosition(-68, knopY),
    );
    delen.push(this.knop(t.naarOpslag, 128, 46, 15, sluit).setPosition(68, knopY));
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte) * 0.92;
    const c = this.add.container(sb / 2, scherm.veiligBoven + 12 + (hoogte / 2) * schaal, delen).setDepth(61).setScale(schaal);
    this.keuzeBord = c;
  }

  /** De naam uit het tekstvak bewaren (leeg: hij houdt zijn oude naam). */
  private bewaarNaam(): void {
    const o = this.mensVan;
    if (!o || !this.mensNaam) return;
    const naam = this.mensNaam.veld.value.trim().slice(0, instellingen.taken.maxNaam);
    if (naam) o.naam = naam;
  }

  private sluitMensBord(): void {
    if (!this.mensBord) return;
    this.bewaarNaam();
    this.mensNaam?.verberg();
    this.mensBord.destroy();
    this.mensBord = null;
    this.mensVan = null;
    if (!this.bouwBord && !this.afbreekBord && !this.aanstelBord) this.bouwLaag?.setVisible(false);
  }

  /**
   * Het wapenkamerbord (sinds 0.23.0): bovenaan wat erin ligt (pistolen en hakbijlen), daaronder de kogels "bij je" en
   * "in de wapenkamer" (alle wapenkamers samen) met een schuifbalk: schuif naar rechts om kogels mee te nemen (hooguit
   * held.maxKogels), naar links om ze erin te leggen. Het werkt meteen, terwijl je schuift.
   */
  toonWapenkamerBord(wk: Bouwwerk): void {
    this.sluitWapenkamerBord();
    const spel = this.spel;
    // Sinds 0.24.1: kijken mag van ver, schuiven alleen als de held erbij staat (sinds 0.26.4 aan elke kant).
    const dichtbij = spel.heldBijGebouw(wk);
    const t = teksten.wapenkamerBord;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const breedte = 320;
    const hoogte = 300;
    const boven = -hoogte / 2;
    const kop = this.tekst(teksten.bouwen.wapenkamer, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    // Wat er verder in ligt: pistolen, hakbijlen en (sinds 0.31.0) radio's.
    const vy = boven + 74;
    delen.push(tekenPistool(this.add.graphics()).setScale(1.1).setPosition(-106, vy));
    delen.push(this.tekst(String(spel.bouw.inWapenkamers('pistolen')), letters.stencil, 22, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-84, vy));
    delen.push(icoon(this, 'hakbijl', 30).setPosition(-14, vy));
    delen.push(this.tekst(String(spel.bouw.inWapenkamers('bijlen')), letters.stencil, 22, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(6, vy));
    delen.push(icoon(this, 'radio', 30).setPosition(72, vy));
    delen.push(this.tekst(String(spel.bouw.inWapenkamers('radios')), letters.stencil, 22, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(92, vy));
    // De kogels: bij je en in de wapenkamer.
    const links = -breedte / 2 + 30;
    const bijJe = this.tekst('', letters.stencil, 22, palet.oudPapier.hex).setOrigin(1, 0.5).setPosition(breedte / 2 - 30, boven + 116);
    const inKamer = this.tekst('', letters.stencil, 22, palet.oudPapier.hex).setOrigin(1, 0.5).setPosition(breedte / 2 - 30, boven + 148);
    delen.push(this.tekst(t.bijJe, letters.marker, 20, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(links, boven + 116), bijJe);
    delen.push(this.tekst(t.inWapenkamer, letters.marker, 20, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(links, boven + 148), inKamer);
    // De schuifbalk: van 0 tot hooguit held.maxKogels (of minder als er niet zoveel zijn).
    const baan = breedte - 70;
    const sy = boven + 196;
    const rail = this.add.graphics();
    rail.fillStyle(palet.nachtzwart.getal, 0.55).fillRect(-baan / 2, sy - 5, baan, 10);
    rail.lineStyle(2, palet.nachtzwart.getal, 0.8).strokeRect(-baan / 2, sy - 5, baan, 10);
    const vol = this.add.rectangle(-baan / 2, sy, 0, 10, palet.kampvuur.getal, 0.9).setOrigin(0, 0.5);
    const knop = this.add.rectangle(0, sy, 26, 36, palet.hout.getal, 1).setStrokeStyle(3, palet.gloed.getal, 1);
    delen.push(rail, vol, knop);
    const maxKogels = instellingen.held.maxKogels;
    // Zuinig (sinds 0.24.1): een tekst opnieuw tekenen kost veel, dus alleen als het getal echt verandert.
    let vorigH = -1;
    let vorigK = -1;
    const toon = () => {
      const h = spel.held.kogels;
      const k = spel.bouw.inWapenkamers('kogels');
      if (h !== vorigH) bijJe.setText(String(h));
      if (k !== vorigK) inKamer.setText(String(k));
      vorigH = h;
      vorigK = k;
      const x = -baan / 2 + baan * (h / maxKogels);
      knop.setX(x);
      vol.width = x + baan / 2;
    };
    toon();
    if (!dichtbij) {
      rail.setAlpha(0.4);
      vol.setAlpha(0.4);
      knop.setAlpha(0.4);
    }
    delen.push(this.knop(teksten.taken.sluiten, 160, 46, 18, () => this.sluitWapenkamerBord()).setY(boven + hoogte - 40));
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte);
    const c = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(schaal);
    this.wapenkamerBord = c;
    // Slepen: een strook rond de balk vangt de vinger (ruim, zodat hij met een duim goed te raken is).
    const vang = this.add.rectangle(0, sy, baan + 40, 56, palet.nachtzwart.getal, 0.001).setInteractive();
    c.add(vang);
    let sleept = false;
    // Zuinig (sinds 0.24.1): een telefoon meldt een bewegende vinger vaak meerdere keren per beeld. We onthouden
    // alleen het laatste doel en schuiven hooguit één keer per beeld (en niets als het aantal kogels gelijk blijft).
    let doel = -1;
    let gepland = false;
    const pasToe = () => {
      gepland = false;
      if (!this.wapenkamerBord || doel < 0 || doel === spel.held.kogels) return;
      spel.verschuifKogels(wk, doel);
      toon();
    };
    const zet = (p: Phaser.Input.Pointer, meteen = false) => {
      // (De vinger in HUD-punten: het canvas heeft echte schermpixels, de camera zet dat om.)
      const lx = (this.cameras.main.getWorldPoint(p.x, p.y).x - c.x) / schaal;
      const deel = Phaser.Math.Clamp((lx + baan / 2) / baan, 0, 1);
      doel = Math.round(deel * maxKogels);
      if (meteen) pasToe();
      else if (!gepland) {
        gepland = true;
        this.events.once(Phaser.Scenes.Events.UPDATE, pasToe);
      }
    };
    vang.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (!dichtbij) {
        this.toonMelding(t.loopErheen);
        return;
      }
      sleept = true;
      zet(p);
    });
    const beweeg = (p: Phaser.Input.Pointer) => {
      if (sleept && p.isDown) zet(p);
    };
    // Loslaten: de plek waar de vinger losliet telt ook (anders mist een snelle veeg zijn laatste stukje).
    const los = (p: Phaser.Input.Pointer) => {
      if (sleept) zet(p, true);
      sleept = false;
    };
    this.input.on(Phaser.Input.Events.POINTER_MOVE, beweeg);
    this.input.on(Phaser.Input.Events.POINTER_UP, los);
    c.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.input.off(Phaser.Input.Events.POINTER_MOVE, beweeg);
      this.input.off(Phaser.Input.Events.POINTER_UP, los);
    });
  }

  /**
   * Het bord van een opslag (sinds 0.58.0): per soort hoeveel erin ligt en hoeveel erin past, met een knop "Pak hout"
   * (steen, lappen, schroot). Een tik pakt zoveel als de held kan dragen. Kijken mag van ver; pakken alleen als hij erbij
   * staat. Erin leggen gaat vanzelf als hij erlangs loopt.
   */
  toonOpslagBord(b: Bouwwerk): void {
    this.sluitOpslagBord();
    const spel = this.spel;
    const t = teksten.opslagBord;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const rijHoog = 56;
    const breedte = 320;
    const hoogte = 78 + OPSLAG_SOORTEN.length * rijHoog + 74;
    const boven = -hoogte / 2;
    const kop = this.tekst(teksten.bouwen.opslag, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    this.opslagVan = b;
    this.opslagRijen = [];
    OPSLAG_SOORTEN.forEach((soort, i) => {
      const y = boven + 78 + i * rijHoog + rijHoog / 2 - 4;
      delen.push(this.add.rectangle(0, y, breedte - 40, rijHoog - 8, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.nachtzwart.getal, 0.6));
      delen.push(icoon(this, soort, 32).setPosition(-breedte / 2 + 44, y));
      const getal = this.tekst('', letters.stencil, 22, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 68, y);
      const knop = this.knop(t.pak(soort), 116, 38, 16, () => {
        if (!spel.heldBijGebouw(b)) this.toonMelding(t.loopErheen);
        else if (spel.pakUitOpslag(b, soort) > 0) this.werkOpslagBordBij();
      }).setPosition(breedte / 2 - 84, y);
      delen.push(getal, knop);
      this.opslagRijen.push({ soort, getal, knop, tekst: '' });
    });
    delen.push(this.knop(teksten.taken.sluiten, 160, 46, 18, () => this.sluitOpslagBord()).setY(boven + hoogte - 40));
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte);
    this.opslagBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(schaal);
    this.werkOpslagBordBij();
  }

  /** De getallen op het bord van de opslag (alleen wat verandert), en welke knoppen iets doen. Is de opslag weg: dicht. */
  private werkOpslagBordBij(): void {
    const b = this.opslagVan;
    if (!b) return;
    if (!b.af || !this.spel.bouw.opslagen.includes(b)) {
      this.sluitOpslagBord();
      return;
    }
    for (const r of this.opslagRijen) {
      const tekst = teksten.bouwen.opslagInhoud(this.spel.inOpslag(b, r.soort), instellingen.opslag.max[r.soort]);
      if (tekst !== r.tekst) {
        r.tekst = tekst;
        r.getal.setText(tekst);
      }
      // Er ligt niets, of hij kan niets meer dragen: grijs.
      r.knop.setAlpha(this.spel.kanPakken(b, r.soort) > 0 ? 1 : 0.35);
    }
  }

  private sluitOpslagBord(): void {
    if (!this.opslagBord) return;
    this.opslagBord.destroy();
    this.opslagBord = null;
    this.opslagVan = null;
    this.opslagRijen = [];
    if (!this.bouwBord && !this.afbreekBord && !this.aanstelBord && !this.mensBord && !this.wapenkamerBord) this.bouwLaag?.setVisible(false);
  }

  /**
   * Het bord van de omroepmast (sinds 0.32.0, deel G): het icoon en één grote knop "Alarm" (alleen 's nachts en één keer
   * per nacht; anders grijs), en "Sluiten". Geen uitleg: wat het alarm doet, merk je.
   */
  private toonMastBord(): void {
    this.sluitMastBord();
    const spel = this.spel;
    const mast = spel.bouw.omroepmast;
    if (!mast) return;
    this.joystick.loslaten();
    this.toonBouwLaag();
    const breedte = 300;
    const hoogte = 290;
    const boven = -hoogte / 2;
    const kop = this.tekst(teksten.bouwen.omroepmast, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    this.pasIn(kop, breedte - 30);
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [bord, icoon(this, 'omroepmast', 64).setPosition(0, boven + 100)];
    const alarm = this.knop(teksten.omroep.alarm, 200, 56, 22, () => {
      this.sluitMastBord();
      spel.alarm();
    }).setY(boven + 172);
    if (!kanAlarm(spel.fase === 'nacht', mast.af, spel.nacht, spel.alarmNacht)) alarm.setAlpha(0.35).disableInteractive();
    delen.push(alarm);
    delen.push(this.knop(teksten.taken.sluiten, 160, 46, 18, () => this.sluitMastBord()).setY(boven + hoogte - 40));
    const { breedte: sb, hoogte: sh } = scherm;
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - 40) / hoogte);
    this.mastBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(schaal);
  }

  private sluitMastBord(): void {
    if (!this.mastBord) return;
    this.mastBord.destroy();
    this.mastBord = null;
    if (!this.bouwBord && !this.afbreekBord && !this.aanstelBord && !this.mensBord && !this.wapenkamerBord) this.bouwLaag?.setVisible(false);
  }

  /** De sirene gaat (sinds 0.32.0): een korte melding. */
  private alarmGegaan(): void {
    this.toonMelding(teksten.omroep.melding);
  }

  private sluitWapenkamerBord(): void {
    if (!this.wapenkamerBord) return;
    this.wapenkamerBord.destroy();
    this.wapenkamerBord = null;
    if (!this.bouwBord && !this.afbreekBord && !this.aanstelBord && !this.mensBord) this.bouwLaag?.setVisible(false);
  }

  private sluitAanstelBord(): void {
    if (!this.aanstelBord) return;
    this.aanstelBord.destroy();
    this.aanstelBord = null;
    if (!this.bouwBord && !this.afbreekBord) this.bouwLaag?.setVisible(false);
  }

  // ---------------------------------------------------------------- bouwen (K9 en K10)

  /** Een donkere laag achter een bord, die tikken opvangt (zo start de joystick er niet doorheen). */
  private toonBouwLaag(): void {
    if (!this.bouwLaag) {
      this.bouwLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.5).setOrigin(0).setDepth(98.5);
      this.bouwLaag.setInteractive();
    }
    const { breedte, hoogte } = scherm;
    this.bouwLaag.setSize(breedte, hoogte).setVisible(true);
    this.bouwLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
  }

  /**
   * Het houten bord "Bouwen": wat je kunt bouwen, met de prijs in hout (handgeschreven).
   * Alleen overdag. Een keuze sluit het bord en zet de bouwstand aan.
   */
  private openBouwBord(): void {
    // Sinds 0.40.0 ook 's nachts.
    if (this.spel.isOver || this.bouwStand) return;
    this.sluitBouwBord();
    this.joystick.loslaten();
    this.toonBouwLaag();
    // De tutorial (sinds 0.45.0): een gloed om het tabblad, en in de goede groep om de knop.
    const tut = this.tutorialBouw();
    const gloed = tut ? this.add.container(0, 0) : null;
    const t = teksten.bouwen;
    const bouw = this.spel.bouw;
    const kop = this.tekst(t.kop, letters.marker, 30, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    // Sinds 0.38.0 (deel B) in groepen met tabbladen bovenaan; het bord onthoudt de laatste groep. De knoppen staan in twee
    // kolommen, met de prijs eronder. Wat (nog) niet kan, is grijs (de prijs blijft leesbaar).
    const knopBreedte = 164;
    const knoppen: { naam: string; kan: boolean; actie: () => void; plaatje?: IcoonNaam; prijs?: string }[] = [];
    const rij = (naam: string, kan: boolean, actie: () => void, plaatje?: IcoonNaam, prijs?: string) => knoppen.push({ naam, kan, actie, plaatje, prijs });
    // B6: eerst de tent (van lappen). Wat van hout is: grijs tot je de hakbijl hebt (sinds 0.21.0: ooit had, want je
    // kunt hem afgeven aan een houthakkershut).
    const bijl = this.spel.held.heeft('bijl') || this.spel.bijlGehad;
    const metMuur = bouw.lijst.some((b) => b.soort === 'muur' && !b.poort);
    if (this.bouwGroep === 'wonen') {
      rij(t.tent, true, () => this.startBouwstand('tent'), 'tent', this.prijsVan('tent'));
      // De houten hut (0.33.0): een slaapplek van hout, sterker dan een tent.
      rij(t.hut, bijl, () => this.startBouwstand('hut'), 'hut', this.prijsVan('hut'));
      // De proviandhut (0.15.0): de kist uitbouwen. Eén keer: grijs als hij er al is of al getekend staat.
      rij(t.proviandhut, bijl && this.spel.proviand.soort === 'kist' && !bouw.proviandhutGepland, () => this.startBouwstand('proviand'), 'proviand', this.prijsVan('proviand'));
      // De keuken (0.44.0, deel E): de proviandhut uitbouwen, met tafels voor 8. Eén keer: pas als de hut er staat.
      rij(t.keuken, bijl && this.spel.proviand.soort === 'hut' && !bouw.keukenGepland, () => this.startBouwstand('keuken'), 'proviand', this.prijsVan('keuken'));
      // Je eigen woning (0.49.0, deel I): eerst neerzetten naast het vuur; daarna een niveau hoger via het bordje.
      if (!bouw.woning && !bouw.woningPlan) rij(t.woning, bijl, () => this.startBouwstand('woning'), 'hut', this.prijsVan('woning'));
      else {
        const k = kostenNaar(bouw.kampNiveau);
        rij(t.woningVerbeteren, bijl && !!bouw.woning && !bouw.woningPlan && !!k, () => {
          this.sluitBouwBord();
          this.toonWoningBord();
        }, 'hut', k ? t.prijs(k.hout, k.lappen, k.steen) : t.woningHoogste);
      }
    } else if (this.bouwGroep === 'werk') {
      rij(t.opslag, bijl, () => this.startBouwstand('opslag'), 'opslag', this.prijsVan('opslag'));
      // De wapenkamer (0.18.0), met de hakbijl. Sinds 0.23.0 mag je er meer bouwen.
      rij(t.wapenkamer, bijl, () => this.startBouwstand('wapenkamer'), 'wapenkamer', this.prijsVan('wapenkamer'));
      // De taakgebouwen (0.21.0), van hout.
      for (const soort of TAAK_SOORTEN) rij(t[soort], bijl, () => this.startBouwstand(soort), werkIcoon(soort), this.prijsVan(soort));
      // Het radiostation (0.48.0, deel H): hout, schroot en een radio. Eén per kamp. (Geen eigen icoon: de radio.)
      const stationKan = kanStationBouwen({
        bijl,
        stationStaat: !!bouw.radiostation,
        radios: this.spel.radiosBeschikbaar,
        schroot: this.spel.schroot,
        direct: bouw.directBouwen,
      });
      rij(t.radiostation, stationKan, () => this.startBouwstand('radiostation'), 'radio', this.prijsVan('radiostation'));
    } else if (this.bouwGroep === 'verdediging') {
      rij(t.muur, bijl, () => this.startBouwstand('muur'), 'muur', this.prijsVan('muur'));
      // De stenen muur (0.26.0, K20): trekken zoals een muur, maar van steen (met wat hout en een lap). Sterker.
      rij(t.steenMuur, bijl, () => this.startBouwstand('muur', true), 'muur', this.prijsVan('muur', true));
      // De poort (0.18.1): tik op een stuk muur (gepland of af) en het wordt een poort.
      rij(t.poort, bijl && metMuur, () => this.startBouwstand('poort'), 'poort', this.prijsVan('poort'));
      // De torens (0.29.0, K17): een muurtoren zet je met een tik op een stuk muur; een uitkijktoren sleep je los neer.
      rij(t.muurtoren, bijl && bouw.lijst.some((b) => b.soort === 'muur' && !b.poort && !b.trap), () => this.startBouwstand('muurtoren'), 'muurtoren', this.prijsVan('muurtoren'));
      // De stenen toren (0.49.0, deel I): tik op een houten muurtoren die af is; hij wordt van steen.
      rij(t.stenenToren, bijl && bouw.lijst.some((b) => b.soort === 'muurtoren' && bouw.kanOmbouwen(b)), () => this.startBouwstand('steentoren'), 'muurtoren', this.prijsVan('steentoren'));
      rij(t.uitkijktoren, bijl, () => this.startBouwstand('uitkijktoren'), 'uitkijktoren', this.prijsVan('uitkijktoren'));
      // De losse fakkel (0.19.0): 1 hout en 1 lap, dus pas met de hakbijl.
      rij(t.fakkel, bijl, () => this.startBouwstand('fakkel'), 'fakkel', this.prijsVan('fakkel'));
      // De munitiekist (0.51.0, extra deel C): bij een stuk muur of een toren, dus pas als die er is.
      const verdediging = bouw.lijst.some((b) => b.soort === 'muur' || b.soort === 'muurtoren' || b.soort === 'uitkijktoren');
      rij(t.munitiekist, bijl && verdediging, () => this.startBouwstand('munitiekist'), 'kogels', this.prijsVan('munitiekist'));
      // De val (0.53.0, deel J): een kuil met spiesen; een bouwer met een schep graaft hem uit (hout voor de spiesen, dus
      // pas met de hakbijl). En de gracht (0.50.0, extra deel B): trekken zoals een weg, hij kost alleen tijd. Sinds
      // 0.54.0 allebei hier (eerst bij Overig), want je houdt er zombies mee tegen.
      rij(t.val, bijl, () => this.startBouwstand('val'), 'schep', this.prijsVan('val'));
      rij(t.gracht, true, () => this.startBouwstand('muur', false, false, 'gracht'), 'schep', t.alleenTijd);
    } else {
      // De brug (0.26.0), van hout. (Nog geen eigen icoon.)
      rij(t.brug, bijl, () => this.startBouwstand('brug'), undefined, this.prijsVan('brug'));
      // De omroepmast (0.32.0, deel G): hout, een radio (bij je of in een wapenkamer) en schroot. Eén per kamp.
      const mastKan = kanMastBouwen({
        bijl,
        mastStaat: !!bouw.omroepmast,
        radios: this.spel.radiosBeschikbaar,
        schroot: this.spel.schroot,
        direct: bouw.directBouwen,
      });
      rij(t.omroepmast, mastKan, () => this.startBouwstand('omroepmast'), 'omroepmast', this.prijsVan('omroepmast'));
      // Wegen (0.49.0, deel I): trekken zoals een muur; een stuk kost steen.
      rij(t.straat, bijl, () => this.startBouwstand('muur', false, true), 'steen', t.perStuk(t.steen(instellingen.straat.steen)));
      // Tunnels (0.50.0, extra deel B): trekken zoals een weg; een bouwer met een schep graaft ze uit. Hout voor de stutten
      // (dus pas met de hakbijl).
      rij(t.tunnel, bijl, () => this.startBouwstand('muur', false, false, 'tunnel'), 'houweel', t.perStuk(t.hout(instellingen.tunnel.houtPerStuk)));
      rij(t.weghalen, bouw.lijst.length > 0 || this.spel.tenten.lijst.some((x) => !x.eigen), () => this.startBouwstand('weg'));
    }
    // Past een groep niet in vier rijen, dan is het bord een rij hoger (sinds 0.54.0): zo staat alles in de groep waar je
    // het zoekt. De tabbladen blijven daarbij op dezelfde plek (zie schikBouwBord).
    const hoog = BOUWBORD_HOOG + Math.max(0, Math.ceil(knoppen.length / 2) - 4) * 78;
    this.bouwBordHoog = hoog;
    const bord = uiterlijk.bord(this, 360, hoog, kop);
    const top = -hoog / 2;
    kop.setY(top + 40);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    // De tabbladen: even breed als hun naam (de namen zijn niet even lang), samen de breedte van het bord.
    const namen = t.groepen;
    const tabMaten = namen.map((n) => Math.max(58, n.length * 7.2 + 18));
    const schaal = Math.min(1, 336 / (tabMaten.reduce((a, b) => a + b, 0) + 4 * (namen.length - 1)));
    let x = -(tabMaten.reduce((a, b) => a + b * schaal, 0) + 4 * (namen.length - 1)) / 2;
    BOUW_GROEPEN.forEach((groep, i) => {
      const w = tabMaten[i] * schaal;
      const tab = this.knop(namen[i], w, 38, 14, () => {
        this.bouwGroep = groep;
        bewaar('bouwGroep', groep);
        this.openBouwBord();
      }).setPosition(x + w / 2, top + 92);
      if (groep !== this.bouwGroep) tab.setAlpha(0.5);
      delen.push(tab);
      if (gloed && tut && groep === tut.groep && groep !== this.bouwGroep) gloed.add(this.gloedPlaatje(x + w / 2, top + 92, w, 38));
      x += w + 4;
    });
    knoppen.forEach((k, i) => {
      const kx = (i % 2 === 0 ? -1 : 1) * 86;
      const ky = top + 150 + Math.floor(i / 2) * 78;
      const knop = this.knop(k.naam, knopBreedte, 46, 17, k.actie).setPosition(kx, ky);
      if (k.plaatje) this.metIcoon(knop, k.plaatje, knopBreedte, 34);
      if (!k.kan) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      if (gloed && tut && tut.groep === this.bouwGroep && k.naam === tut.naam && k.kan) gloed.add(this.gloedPlaatje(kx, ky, knopBreedte, 46));
      if (k.prijs) {
        const prijs = this.tekst(k.prijs, letters.marker, 12, palet.oudPapier.hex)
          .setOrigin(0.5, 0)
          .setPosition(kx, ky + 26)
          .setAlpha(k.kan ? 1 : 0.6)
          .setWordWrapWidth(knopBreedte, true)
          .setAlign('center');
        delen.push(prijs);
      }
    });
    delen.push(this.knop(t.sluiten, knopBreedte, 46, 17, () => this.sluitBouwBord()).setPosition(0, hoog / 2 - 46));
    if (gloed) delen.push(gloed);
    this.tutBouwGloed = gloed;
    this.bouwBord = this.add.container(0, 0, delen).setDepth(99);
    this.schikBouwBord();
  }

  /**
   * Het bouwbord op zijn plek (ook als het scherm draait). Een hoger bord (sinds 0.54.0) groeit naar beneden, zodat de
   * tabbladen op dezelfde plek blijven als je van groep wisselt; past dat niet op het scherm, dan schuift het omhoog.
   */
  private schikBouwBord(): void {
    if (!this.bouwBord) return;
    const { breedte, hoogte } = scherm;
    const hoog = this.bouwBordHoog;
    const schaal = Math.min(1, (breedte - 16) / 360, (hoogte - 16) / hoog);
    const y = Math.min(hoogte / 2 + ((hoog - BOUWBORD_HOOG) / 2) * schaal, hoogte - 8 - (hoog / 2) * schaal);
    this.bouwBord.setPosition(breedte / 2, y).setScale(schaal);
  }

  /** De prijs van iets op het bouwbord (sinds 0.38.0 ook op het bord zelf). Voor een muur: per stuk. */
  private prijsVan(modus: BouwModus, steen = false): string {
    const t = teksten.bouwen;
    const m = instellingen.muur;
    if (modus === 'muur') {
      return t.perStuk(steen ? t.steenKosten(instellingen.steen.muurSteen, instellingen.steen.muurHout, m.lappenPerStuk) : t.houtEnLappen(m.houtPerStuk, m.lappenPerStuk));
    }
    if (modus === 'tent') return t.lappen(instellingen.lappen.perTent);
    if (modus === 'fakkel') return t.houtEnLappen(instellingen.fakkel.hout, instellingen.fakkel.lappen);
    if (modus === 'munitiekist') return t.hout(instellingen.munitiekist.hout);
    if (modus === 'val') return t.hout(instellingen.val.hout);
    if (modus === 'brug') return t.hout(instellingen.brug.hout);
    if (modus === 'hut') return t.hout(instellingen.hut.hout);
    if (modus === 'omroepmast') return t.mastKosten(instellingen.omroepmast.hout, instellingen.omroepmast.schroot);
    if (modus === 'radiostation') return t.mastKosten(instellingen.radiostation.hout, instellingen.radiostation.schroot);
    if (modus === 'uitkijktoren') return t.hout(instellingen.uitkijktoren.hout);
    if (modus === 'muurtoren') return t.hout(instellingen.muurtoren.hout);
    // Sinds 0.49.0 (deel I): de stenen toren (alleen steen: het hout zit al in de houten toren) en je woning (het bankje).
    if (modus === 'steentoren') return t.steen(instellingen.muurtoren.steen);
    if (modus === 'woning') {
      const k = kostenNaar(1);
      return k ? t.prijs(k.hout, k.lappen, k.steen) : '';
    }
    // Een poort heeft twee deuren (poort.hout per deur).
    if (modus === 'poort') return t.hout(2 * instellingen.poort.hout);
    if (isTaak(modus)) {
      const k = instellingen.taken.kosten[modus];
      return k.lappen > 0 ? t.houtEnLappen(k.hout, k.lappen) : t.hout(k.hout);
    }
    if (modus === 'proviand') return t.hout(instellingen.proviand.hut.hout);
    if (modus === 'keuken') return t.hout(instellingen.proviand.keuken.hout);
    if (modus === 'wapenkamer') return t.hout(instellingen.wapenkamer.hout);
    return t.hout(instellingen.opslag.hout);
  }

  private sluitBouwBord(): void {
    this.bouwBord?.destroy();
    this.bouwBord = null;
    if (!this.afbreekBord) this.bouwLaag?.setVisible(false);
  }

  /** De bouwstand aan: uitzoomen naar het kamp, een balk met knoppen onderin, en tekenen met één duim. */
  private startBouwstand(modus: BouwModus, steen = false, straat = false, graaf: GraafSoort | null = null): void {
    this.sluitBouwBord();
    // Een stenen muur (sinds 0.26.0): de muren die nu getrokken worden, zijn van steen. Een weg (sinds 0.49.0): wat je
    // trekt is een weg. Een gracht of tunnel (sinds 0.50.0): wat je trekt is dat.
    this.spel.bouw.graafModus = modus === 'muur' ? graaf : null;
    this.spel.bouw.steenModus = steen && modus === 'muur' && !straat && !graaf;
    this.spel.bouw.straatModus = straat && modus === 'muur' && !graaf;
    // Een gebouw (de opslag) mag overal op de kaart; alleen bij muren (en wegen, en je woning) is de bouwgrens zichtbaar.
    if (!this.spel.startBouwen(modus === 'muur' || modus === 'woning')) return;
    // Sinds 0.49.0 (deel I): kort zeggen waar het moet.
    if (modus === 'steengroeve') this.toonMelding(teksten.bouwen.steengroeveHier);
    else if (modus === 'woning') this.toonMelding(teksten.bouwen.woningHier);
    else if (modus === 'steentoren') this.toonMelding(teksten.bouwen.stenenTorenTik);
    else if (graaf === 'gracht') this.toonMelding(teksten.bouwen.grachtHier, 3.2);
    else if (graaf === 'tunnel') this.toonMelding(teksten.bouwen.tunnelHier, 3.2);
    // Sinds 0.51.0 (extra deel C): de munitiekist bij de verdediging, een fakkel kan ook in een boom.
    else if (modus === 'munitiekist') this.toonMelding(teksten.bouwen.munitiekistHier);
    // Sinds 0.53.0 (deel J): de val graaft een bouwer met een schep uit.
    else if (modus === 'val') this.toonMelding(teksten.bouwen.valHier, 3.2);
    else if (modus === 'fakkel') this.toonMelding(teksten.bouwen.fakkelHier);
    this.joystick.loslaten();
    this.verberg(this.dagKnoppen);
    const t = teksten.bouwen;
    const vlak = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0).setOrigin(0).setDepth(39).setInteractive();
    vlak.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => this.bouwNeer(p));
    const knoppen: Phaser.GameObjects.Container[] = [];
    // Overal dezelfde namen (sinds 0.10.0): links "Terug" = annuleren (niets van deze keer blijft staan), rechts
    // "Plaats" = bevestigen en de bouwstand dicht. Bij muren zit daartussen "Ongedaan" (alleen de laatste muur weg).
    // Weghalen gebeurt meteen bij het tikken; daar is alleen "Klaar".
    if (modus === 'muur') {
      knoppen.push(this.knop(t.terug, 104, 52, 18, () => this.bouwAnnuleren()).setX(-112));
      knoppen.push(this.knop(t.ongedaan, 112, 52, 18, () => this.bouwOngedaan()).setX(0));
      knoppen.push(this.knop(t.plaats, 104, 52, 18, () => this.stopBouwstand()).setX(112));
    } else if (isGebouw(modus)) {
      knoppen.push(this.knop(t.terug, 130, 52, 19, () => this.stopBouwstand()).setX(-75));
      knoppen.push(this.knop(t.plaats, 130, 52, 19, () => this.plaatsOpslag()).setX(75));
    } else {
      knoppen.push(this.knop(t.klaar, 130, 52, 19, () => this.stopBouwstand()));
    }
    const balk = this.add.container(0, 0, knoppen).setDepth(50);
    const label = this.tekst('', letters.marker, 20, palet.gloed.hex).setOrigin(0.5, 1).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true).setDepth(52).setVisible(false);
    // (Je woning begint naast het vuur; de steengroeve bij de rots die het dichtst bij de held ligt; sinds 0.49.0.)
    const bij = modus === 'woning' ? this.spel.vuur : modus === 'steengroeve' ? (this.spel.bouw.rotsDichtbij(this.spel.held) ?? this.spel.held) : this.spel.held;
    const plek = this.spel.bouw.beginPlekGebouw(isGebouw(modus) ? modus : 'opslag', bij);
    this.bouwStand = { modus, vlak, balk, label, vinger: null, start: { x: 0, y: 0 }, startScherm: { x: 0, y: 0 }, spoor: [], muurVuil: false, duim: { x: 0, y: 0 }, stukken: [], kan: [], opslag: plek, opslagStart: plek, gezet: [], vorigScherm: { x: 0, y: 0 }, sleept: false, hoek: 0, gebaar: null, sleeptTekening: false };
    this.schikBouwen();
    if (isGebouw(modus)) this.toonOpslag();
  }

  /** De bouwstand uit (Klaar, de nacht begint, game over). */
  private stopBouwstand(): void {
    const s = this.bouwStand;
    if (!s) return;
    this.bouwStand = null;
    this.stopBouwLuisteren();
    s.vlak.destroy();
    s.balk.destroy();
    s.label.destroy();
    this.sluitAfbreekBord();
    this.spel.stopBouwen();
    this.spel.bouw.straatModus = false;
    this.spel.bouw.graafModus = null;
    if (!this.spel.isOver) this.toon(this.dagKnoppen);
  }

  /** De tekening van een gebouw in de bouwstand die nog niet geplaatst is (die is er altijd tot "Plaats"), of null. */
  private ongeplaatst(): { modus: GebouwSoort; gx: number; gy: number; hoek: number } | null {
    const s = this.bouwStand;
    if (!s || !isGebouw(s.modus)) return null;
    // Waar de tekening echt staat (ook als hij netjes tegen een buur aansloot, sinds 0.26.4).
    const p = this.spel.bouw.sluitAan(s.modus, s.opslag.gx, s.opslag.gy, s.hoek);
    return { modus: s.modus, gx: p.gx, gy: p.gy, hoek: s.hoek };
  }

  /**
   * De bouwstand ging dicht zonder "Plaats" of "Terug" (de nacht begon): kort vragen wat er met de tekening moet.
   * "Plaatsen" zet hem neer als bouwtekening (als dat daar kan), "Weggooien" laat hem verdwijnen.
   */
  private vraagOmTekening(t: { modus: GebouwSoort; gx: number; gy: number; hoek: number }): void {
    this.sluitAfbreekBord();
    this.toonBouwLaag();
    const b = teksten.bouwen;
    const kop = this.tekst(b.tekeningVraag, letters.marker, 24, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 140, kop);
    kop.setY(-34);
    const kan = this.spel.bouw.kanGebouw(t.modus, t.gx, t.gy, t.hoek);
    const ja = this.knop(b.tekeningPlaatsen, 124, 46, 18, () => {
      this.spel.bouw.plaatsGebouw(t.modus, t.gx, t.gy, t.hoek);
      this.sluitAfbreekBord();
    }).setPosition(-70, 28);
    if (!kan) ja.setAlpha(0.35).disableInteractive();
    const nee = this.knop(b.tekeningWeggooien, 132, 46, 18, () => this.sluitAfbreekBord()).setPosition(72, 28);
    const { breedte, hoogte } = scherm;
    this.afbreekBord = this.add.container(breedte / 2, hoogte / 2, [bord, ja, nee]).setDepth(99).setScale(this.bordSchaal());
  }

  /** Alles van het bouwen dicht. */
  private sluitBouwen(): void {
    this.sluitBouwBord();
    this.stopBouwstand();
    this.sluitAfbreekBord();
  }

  /** Van een plek op het scherm naar een plek op de kaart. */
  private opKaart(x: number, y: number): { x: number; y: number } {
    const beeld = this.spel.cameras.main.worldView;
    return { x: beeld.x + x / this.spel.zoom, y: beeld.y + y / this.spel.zoom };
  }

  private bouwNeer(p: Phaser.Input.Pointer): void {
    const s = this.bouwStand;
    if (!s || this.afbreekBord) return;
    // Een tweede vinger bij een gebouw: draaien (het slepen stopt; sinds 0.18.2 nooit zoomen).
    if (s.vinger !== null && !s.gebaar && p.id !== s.vinger && isGebouw(s.modus)) {
      const eerste = s.vinger;
      s.vinger = null;
      s.gebaar = { vingers: [eerste, p.id], hoek: 0, tekeningHoek: s.hoek };
      const meting = this.meetGebaar();
      if (meting) s.gebaar.hoek = meting.hoek;
      return;
    }
    if (s.vinger !== null || s.gebaar) return;
    s.vinger = p.id;
    const hier = this.cameras.main.getWorldPoint(p.x, p.y);
    s.startScherm = { x: hier.x, y: hier.y };
    s.vorigScherm = { x: hier.x, y: hier.y };
    s.sleept = false;
    s.start = this.opKaart(hier.x, hier.y);
    s.opslagStart = { ...s.opslag };
    s.spoor = [s.start];
    // Gebouw (sinds 0.18.2): begin je op de tekening (met wat ruimte voor je duim), dan sleep je hem; anders schuif je
    // alleen het beeld en blijft de tekening waar hij is.
    if (isGebouw(s.modus)) {
      const g = this.spel.bouw.gebouwDraai(s.modus, s.opslag.gx, s.opslag.gy, s.hoek);
      s.sleeptTekening = totGedraaid(s.start.x, s.start.y, g) <= instellingen.bouwen.pakMarge / this.spel.zoom;
    }
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.bouwBeweeg, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.bouwLos, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.bouwLos, this);
    this.bouwBeweeg(p);
  }

  private bouwBeweeg(p: Phaser.Input.Pointer): void {
    const s = this.bouwStand;
    if (s?.gebaar?.vingers.includes(p.id)) {
      this.werkGebaarBij();
      return;
    }
    if (!s || p.id !== s.vinger) return;
    const hier = this.cameras.main.getWorldPoint(p.x, p.y);
    const kaart = this.opKaart(hier.x, hier.y);
    if (s.modus === 'muur') {
      // Het spoor van je duim bijhouden (een punt per paar beeldpunten op het scherm is genoeg). De muur zelf wordt
      // hooguit één keer per beeld berekend (werkMuurBij): een telefoon meldt soms meer duimbewegingen per beeld.
      const vorige = s.spoor[s.spoor.length - 1];
      if (Math.hypot(kaart.x - vorige.x, kaart.y - vorige.y) * this.spel.zoom >= 3) s.spoor.push(kaart);
      s.duim = { x: hier.x, y: hier.y };
      s.muurVuil = true;
    } else if (isGebouw(s.modus) && s.sleeptTekening) {
      // De tekening slepen: hij schuift mee met je duim (soepel, sinds 0.18.0), maar blijft op de kaart.
      const v = instellingen.kaart.vakjeGrootte;
      const { vakjesBreed, vakjesHoog } = instellingen.kaart;
      s.opslag = {
        gx: Phaser.Math.Clamp(s.opslagStart.gx + (kaart.x - s.start.x) / v, 2, vakjesBreed - 2),
        gy: Phaser.Math.Clamp(s.opslagStart.gy + (kaart.y - s.start.y) / v, 2, vakjesHoog - 2),
      };
      this.toonOpslag();
    } else if (s.modus === 'weg' || s.modus === 'poort' || s.modus === 'muurtoren' || s.modus === 'steentoren' || isGebouw(s.modus)) {
      // Weghalen (sinds 0.11.0): slepen schuift het beeld (de kaart volgt je duim), zodat je ook gebouwen ver
      // buiten de bouwgrens kunt weghalen. Een korte tik zonder slepen kiest wat je wilt weghalen.
      if (!s.sleept && Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) > 16) s.sleept = true;
      if (s.sleept) {
        const camera = this.spel.cameras.main;
        camera.setScroll(camera.scrollX - (hier.x - s.vorigScherm.x) / this.spel.zoom, camera.scrollY - (hier.y - s.vorigScherm.y) / this.spel.zoom);
      }
      s.vorigScherm = { x: hier.x, y: hier.y };
    }
  }

  private bouwLos(p: Phaser.Input.Pointer): void {
    const s = this.bouwStand;
    if (s?.gebaar?.vingers.includes(p.id)) {
      // Een vinger van het gebaar los: het gebaar stopt (de andere vinger sleept niet). Pas als beide los zijn, kan
      // je weer slepen.
      s.gebaar.vingers = s.gebaar.vingers.filter((id) => id !== p.id);
      if (s.gebaar.vingers.length === 0) {
        s.gebaar = null;
        this.stopBouwLuisteren();
      }
      return;
    }
    if (!s || p.id !== s.vinger) return;
    s.vinger = null;
    this.stopBouwLuisteren();
    const bouw = this.spel.bouw;
    // Een korte tik op een trap (bij muren trekken of weghalen) klapt hem naar de andere kant van de muur (sinds 0.16.0).
    if (s.modus === 'muur' || s.modus === 'weg') {
      const hier = this.cameras.main.getWorldPoint(p.x, p.y);
      if (Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) <= 16) {
        const bereik = Math.max(instellingen.muur.trapLengte / 2, 22 / this.spel.zoom);
        if (this.spel.muurloop.klapTrapBij(this.opKaart(hier.x, hier.y), bereik)) {
          s.stukken = [];
          s.spoor = [];
          bouw.verbergVoorbeeld();
          s.label.setVisible(false);
          return;
        }
        // Een korte tik op een bouwwerk: even zijn leven zien (sinds 0.24.0).
        const kijk = this.spel.herstellen.onder(this.opKaart(hier.x, hier.y), 26 / this.spel.zoom);
        if (kijk) this.spel.herstellen.toonLeven(kijk);
        // Een korte tik op een stuk muur of een muurtoren: een bordje met de fakkel aan of uit (sinds 0.38.0) en, voor
        // een houten muur (sinds 0.33.0), "Maak van steen" (de hele muur die in één keer getrokken is; grijs zonder
        // hakbijl, want steen hak je met de bijl).
        // (Niet bij het trekken van een weg, sinds 0.49.0.)
        // (Ook niet bij een gracht of tunnel, sinds 0.50.0.)
        const stuk = s.modus === 'muur' && !bouw.straatModus && !bouw.graafModus ? bouw.bij(this.opKaart(hier.x, hier.y), 26 / this.spel.zoom) : null;
        if (stuk && (bouw.kanFakkel(stuk) || bouw.kanOmbouwen(stuk))) {
          s.stukken = [];
          s.spoor = [];
          bouw.verbergVoorbeeld();
          s.label.setVisible(false);
          this.openMuurBord(stuk);
          return;
        }
      }
    }
    if (s.modus === 'muur') {
      if (s.muurVuil) this.werkMuurBij();
      // Alleen neerzetten als het hele stuk kan; anders gebeurt er niets (de rode tekening verdwijnt).
      // (Een weg, sinds 0.49.0: dezelfde regel.)
      // (Een gracht of tunnel, sinds 0.50.0, ook.)
      if (s.stukken.length > 0 && s.kan.every(Boolean)) {
        const g = bouw.graafModus;
        s.gezet.push(g === 'gracht' ? bouw.plaatsGrachten(s.stukken) : g === 'tunnel' ? bouw.plaatsTunnels(s.stukken) : bouw.straatModus ? bouw.plaatsStraten(s.stukken) : bouw.plaatsMuren(s.stukken));
      }
      s.stukken = [];
      s.spoor = [];
      bouw.verbergVoorbeeld();
      s.label.setVisible(false);
    } else if (s.modus === 'poort') {
      // Een poort (sinds 0.18.1): een korte tik op een stuk muur maakt er een poort van.
      const hier = this.cameras.main.getWorldPoint(p.x, p.y);
      if (s.sleept || Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) > 16) return;
      const ding = bouw.bij(this.opKaart(hier.x, hier.y), 26 / this.spel.zoom);
      if (ding && bouw.maakPoort(ding)) geluid.speel('houtLeggen');
    } else if (s.modus === 'muurtoren') {
      // Een muurtoren (sinds 0.29.0): een korte tik op een stuk muur zet er een toren op (midden op het stuk). Een tik
      // op een toren die nog niet af is, haalt hem weer weg.
      const hier = this.cameras.main.getWorldPoint(p.x, p.y);
      if (s.sleept || Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) > 16) return;
      const ding = bouw.bij(this.opKaart(hier.x, hier.y), 26 / this.spel.zoom);
      if (ding?.soort === 'muurtoren' && !ding.af) bouw.weg(ding);
      // (Een tik op een toren die af is: zijn fakkel aan of uit; sinds 0.38.0.)
      else if (ding?.soort === 'muurtoren') this.openMuurBord(ding);
      else if (ding && bouw.plaatsMuurtoren(ding)) geluid.speel('houtLeggen');
    } else if (s.modus === 'steentoren') {
      // Een stenen toren (sinds 0.49.0): een korte tik op een houten muurtoren die af is. Een tik op een toren die al van
      // steen wordt, haalt die tekening weer weg (de houten toren blijft).
      const hier = this.cameras.main.getWorldPoint(p.x, p.y);
      if (s.sleept || Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) > 16) return;
      const ding = bouw.bij(this.opKaart(hier.x, hier.y), 26 / this.spel.zoom);
      if (ding?.soort === 'muurtoren' && ding.ombouw) bouw.stopOmbouw(ding);
      else if (ding?.soort === 'muurtoren' && bouw.kanOmbouwen(ding) && bouw.maakVanSteen(ding) > 0) geluid.speel('houtLeggen');
      else this.toonMelding(teksten.bouwen.stenenTorenTik);
    } else if (s.modus === 'weg') {
      const hier = this.cameras.main.getWorldPoint(p.x, p.y);
      if (s.sleept || Math.hypot(hier.x - s.startScherm.x, hier.y - s.startScherm.y) > 16) return;
      // Ruim om je duim heen zoeken: op een klein scherm is een muur maar een paar beeldpunten dik.
      const plek = this.opKaart(hier.x, hier.y);
      const ding = bouw.bij(plek, 26 / this.spel.zoom);
      if (!ding) {
        // Een tent die af is (sinds 0.12.1; niet je eigen starttent): afbreken geeft de helft van de lappen terug.
        const tent = this.spel.tenten.bij(plek, 26 / this.spel.zoom);
        if (tent) this.openAfbreekBord(() => this.spel.tentAfbreken(tent));
        return;
      }
      // Een houten stuk dat van steen wordt (sinds 0.33.0): eerst alleen die tekening weg (het hout blijft staan).
      if (ding.ombouw) bouw.stopOmbouw(ding);
      // Je eigen woning (sinds 0.49.0) blijft staan; een tekening van het volgende niveau mag wel weg.
      else if (ding.soort === 'woning' && ding.af) this.toonMelding(teksten.bouwen.woningNietWeg);
      else if (ding.af) this.openAfbreekBord(() => bouw.lijst.includes(ding) && bouw.weg(ding));
      else bouw.weg(ding);
    }
  }

  private stopBouwLuisteren(): void {
    this.input.off(Phaser.Input.Events.POINTER_MOVE, this.bouwBeweeg, this);
    this.input.off(Phaser.Input.Events.POINTER_UP, this.bouwLos, this);
    this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.bouwLos, this);
  }

  /** De twee vingers van het gebaar: de hoek van de lijn ertussen en hoe ver ze uit elkaar staan (op het scherm). */
  private meetGebaar(): { hoek: number; afstand: number } | null {
    const g = this.bouwStand?.gebaar;
    if (!g || g.vingers.length < 2) return null;
    const [a, b] = g.vingers.map((id) => this.input.manager.pointers.find((q) => q.id === id));
    if (!a || !b) return null;
    return { hoek: Math.atan2(b.y - a.y, b.x - a.x), afstand: Math.hypot(b.x - a.x, b.y - a.y) };
  }

  /** Twee vingers bewegen: de tekening draait mee, vrij in elke hoek (sinds 0.18.2 altijd draaien, nooit zoomen). */
  private werkGebaarBij(): void {
    const s = this.bouwStand;
    const g = s?.gebaar;
    const m = this.meetGebaar();
    if (!s || !g || !m || g.vingers.length < 2) return;
    s.hoek = Phaser.Math.Angle.Wrap(g.tekeningHoek + Phaser.Math.Angle.Wrap(m.hoek - g.hoek));
    this.toonOpslag();
  }

  /** De muur die je nu trekt opnieuw berekenen en laten zien, met het benodigde hout boven je duim. */
  private werkMuurBij(): void {
    const s = this.bouwStand;
    if (!s) return;
    s.muurVuil = false;
    const bouw = this.spel.bouw;
    const kaart = this.opKaart(s.duim.x, s.duim.y);
    // (Een weg, sinds 0.49.0: zijn eigen spoor en regels.)
    const straat = bouw.straatModus;
    const spoor = [...s.spoor, kaart];
    const aansluiten = instellingen.muur.aansluitBeeldpunten / this.spel.zoom;
    // (Een gracht of tunnel, sinds 0.50.0, ook.)
    const graaf = bouw.graafModus;
    s.stukken = graaf === 'gracht' ? bouw.grachtUitSpoor(spoor, aansluiten) : graaf === 'tunnel' ? bouw.tunnelUitSpoor(spoor) : straat ? bouw.straatUitSpoor(spoor, aansluiten) : bouw.muurUitSpoor(spoor, aansluiten);
    s.kan = graaf === 'gracht' ? bouw.kanGrachten(s.stukken) : graaf === 'tunnel' ? bouw.kanTunnels(s.stukken) : straat ? bouw.kanStraten(s.stukken) : bouw.kanMuren(s.stukken);
    bouw.toonMuurVoorbeeld(s.stukken, s.kan);
    // Het benodigde hout boven je duim (zo zie je het, ook met je duim op het scherm).
    const goed = s.kan.every(Boolean);
    s.label
      .setText(
        graaf === 'gracht'
          ? teksten.bouwen.alleenTijd
          : graaf === 'tunnel'
            ? teksten.bouwen.hout(s.stukken.length * instellingen.tunnel.houtPerStuk)
            : straat
          ? teksten.bouwen.steen(s.stukken.length * instellingen.straat.steen)
          : this.spel.bouw.steenModus
            ? teksten.bouwen.steenKosten(s.stukken.length * instellingen.steen.muurSteen, s.stukken.length * instellingen.steen.muurHout, s.stukken.length * instellingen.muur.lappenPerStuk)
            : teksten.bouwen.houtEnLappen(s.stukken.length * instellingen.muur.houtPerStuk, s.stukken.length * instellingen.muur.lappenPerStuk),
      )
      .setColor(goed ? palet.gloed.hex : palet.roest.hex)
      .setPosition(s.duim.x, s.duim.y - 48)
      .setVisible(s.stukken.length > 0);
  }

  /** De tekening van een gebouw (opslag of tent) op zijn plek, met het hout (of de lappen) erboven. */
  private toonOpslag(): void {
    const s = this.bouwStand;
    if (!s || !isGebouw(s.modus)) return;
    const bouw = this.spel.bouw;
    // Vlak naast een buur (even gedraaid) of een muur sluit hij netjes aan (sinds 0.26.4); je vinger blijft de baas.
    const p = bouw.sluitAan(s.modus, s.opslag.gx, s.opslag.gy, s.hoek);
    const kan = bouw.kanGebouw(s.modus, p.gx, p.gy, s.hoek);
    bouw.toonGebouwVoorbeeld(s.modus, p.gx, p.gy, kan, s.hoek);
    const v = bouw.gebouwVorm(s.modus, p.gx, p.gy, s.hoek);
    const boven = this.opScherm((v.ax + v.bx) / 2, v.ay);
    s.label
      .setText(this.prijsVan(s.modus))
      .setColor(kan ? palet.gloed.hex : palet.roest.hex)
      // Altijd helemaal in beeld (sinds 0.32.0; een lang label, zoals dat van de omroepmast, viel aan de rand weg).
      .setPosition(Phaser.Math.Clamp(boven.x, s.label.displayWidth / 2 + 6, Math.max(s.label.displayWidth / 2 + 6, scherm.breedte - s.label.displayWidth / 2 - 6)), boven.y - 6)
      .setVisible(true);
  }

  private plaatsOpslag(): void {
    const s = this.bouwStand;
    if (!s) return;
    if (!isGebouw(s.modus)) return;
    const p = this.spel.bouw.sluitAan(s.modus, s.opslag.gx, s.opslag.gy, s.hoek);
    if (this.spel.bouw.plaatsGebouw(s.modus, p.gx, p.gy, s.hoek)) this.stopBouwstand();
  }

  /** "Ongedaan": de laatste muur die je in deze bouwstand trok, weer weghalen (hout dat er al lag, komt terug). */
  private bouwOngedaan(): void {
    const laatste = this.bouwStand?.gezet.pop();
    if (!laatste) return;
    for (const b of laatste) if (this.spel.bouw.lijst.includes(b)) this.spel.bouw.weg(b);
  }

  /** "Terug" bij muren: alles wat je deze keer trok weer weg, en de bouwstand dicht. */
  private bouwAnnuleren(): void {
    while (this.bouwStand?.gezet.length) this.bouwOngedaan();
    this.stopBouwstand();
  }

  /**
   * Een gebouw slepen (of een muur trekken) tot aan de rand van het scherm: dan schuift het beeld mee, zodat je het
   * overal op de kaart kunt neerzetten (sinds 0.10.0 hoeft een gebouw niet binnen de bouwgrens). Sinds 0.11.0 ook
   * bij muren. Bij weghalen schuift het beeld al met je duim mee (zie bouwBeweeg).
   */
  private schuifBijRand(dt: number): void {
    const s = this.bouwStand;
    // Sinds 0.18.2 alleen als je de tekening van een gebouw sleept: bij muren blijft het beeld stil (de bouwgrens past
    // in beeld), en wie het beeld zelf schuift, heeft dit niet nodig.
    if (!s || !isGebouw(s.modus) || !s.sleeptTekening || s.vinger === null) return;
    const p = this.input.manager.pointers.find((q) => q.id === s.vinger);
    if (!p) return;
    const hier = this.cameras.main.getWorldPoint(p.x, p.y);
    const { schuifRand, schuifSnelheid } = instellingen.bouwen;
    const { breedte, hoogte } = scherm;
    const dx = hier.x < schuifRand ? -1 : hier.x > breedte - schuifRand ? 1 : 0;
    const dy = hier.y < schuifRand ? -1 : hier.y > hoogte - schuifRand ? 1 : 0;
    if (!dx && !dy) return;
    const camera = this.spel.cameras.main;
    const stap = (schuifSnelheid * dt) / this.spel.zoom;
    camera.setScroll(camera.scrollX + dx * stap, camera.scrollY + dy * stap);
    this.bouwBeweeg(p);
  }

  /**
   * Het bordje bij een tik op een stuk muur of een muurtoren (sinds 0.38.0): de fakkel erop of eraf (gratis), en voor een
   * houten muur "Maak van steen" (grijs zonder hakbijl).
   */
  private openMuurBord(stuk: Bouwwerk): void {
    this.sluitAfbreekBord();
    this.joystick.loslaten();
    this.toonBouwLaag();
    const bouw = this.spel.bouw;
    const t = teksten.bouwen;
    const steen = bouw.kanOmbouwen(stuk);
    const hoogte = steen ? 250 : 190;
    // (Een stenen toren, sinds 0.49.0: zijn eigen naam.)
    const titel = this.tekst(stuk.soort === 'muurtoren' ? (stuk.stenen ? t.stenenToren : t.muurtoren) : t.muur, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 320, hoogte, titel);
    let y = -hoogte / 2 + 34;
    titel.setY(y);
    y += 56;
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    const fakkel = this.knop(stuk.fakkel ? t.fakkelUit : t.fakkelAan, 240, 46, 18, () => {
      if (bouw.lijst.includes(stuk)) {
        bouw.wisselFakkel(stuk);
        geluid.speel('houtLeggen');
      }
      this.sluitAfbreekBord();
    }).setPosition(0, y);
    this.metIcoon(fakkel, 'fakkel', 240, 40);
    if (!bouw.kanFakkel(stuk)) fakkel.setAlpha(0.35).disableInteractive();
    delen.push(fakkel);
    y += 56;
    if (steen) {
      const bijl = this.spel.held.heeft('bijl') || this.spel.bijlGehad;
      const knop = this.knop(t.maakSteen, 240, 46, 18, () => {
        if (bouw.lijst.includes(stuk) && bouw.maakVanSteen(stuk) > 0) geluid.speel('houtLeggen');
        this.sluitAfbreekBord();
      }).setPosition(0, y);
      if (!bijl) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      y += 56;
    }
    delen.push(this.knop(t.terug, 140, 46, 18, () => this.sluitAfbreekBord()).setPosition(0, y));
    const { breedte, hoogte: h } = scherm;
    this.afbreekBord = this.add.container(breedte / 2, h / 2, delen).setDepth(99).setScale(this.bordSchaal());
  }

  /**
   * Het bordje van een tent of hut (sinds 0.38.0): per slaapplek wie er slaapt (of "vrij"). Bij een tent (niet je eigen
   * tent) overdag ook "Maak een houten hut" (grijs zonder hakbijl, of als er al een hut over getekend staat).
   */
  private toonTentBord(tent: Tent): void {
    this.sluitAfbreekBord();
    this.joystick.loslaten();
    this.toonBouwLaag();
    const t = teksten.bouwen;
    const slapers = this.spel.overlevenden.lijst.filter((o) => o.tent === tent && o.stand !== 'wacht').sort((a, b) => a.plek - b.plek);
    const plekken = Math.max(tent.slaapplekken, slapers.length);
    const ombouw = !tent.eigen && !tent.hut && this.spel.fase === 'dag';
    const breedte = 320;
    const hoogte = 70 + plekken * 50 + (ombouw ? 56 : 0) + 70;
    const titel = this.tekst(tent.hut ? t.hut : t.tent, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, titel);
    let y = -hoogte / 2 + 34;
    titel.setY(y);
    y += 36;
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    for (let i = 0; i < plekken; i++) {
      const ry = y + 21;
      delen.push(this.add.rectangle(0, ry, breedte - 60, 42, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.nachtzwart.getal, 0.6));
      // (In je eigen tent slaap jij: de held.)
      const naam = tent.eigen && i === 0 && slapers.length === 0 ? t.tentHeld : slapers[i]?.naam;
      if (naam) delen.push(this.pasIn(this.tekst(naam, letters.stencil, 20, palet.oudPapier.hex).setOrigin(0.5).setPosition(0, ry), breedte - 90));
      else delen.push(this.tekst(teksten.taken.vrij, letters.marker, 20, palet.oudPapier.hex).setAlpha(0.5).setOrigin(0.5).setPosition(0, ry));
      y += 50;
    }
    y += 10;
    if (ombouw) {
      const bijl = this.spel.held.heeft('bijl') || this.spel.bijlGehad;
      const knop = this.knop(t.maakHut, 240, 46, 18, () => {
        if (this.spel.tenten.lijst.includes(tent) && this.spel.bouw.ombouwTent(tent)) geluid.speel('houtLeggen');
        this.sluitAfbreekBord();
      }).setPosition(0, y + 23);
      if (!bijl || this.spel.bouw.hutOver(tent)) knop.setAlpha(0.35).disableInteractive();
      delen.push(knop);
      y += 56;
    }
    delen.push(this.knop(t.terug, 140, 46, 18, () => this.sluitAfbreekBord()).setPosition(0, y + 23));
    const { breedte: sb, hoogte: sh } = scherm;
    this.afbreekBord = this.add.container(sb / 2, sh / 2, delen).setDepth(99).setScale(this.bordSchaal());
  }

  /** Een af bouwwerk afbreken? Je krijgt een deel van het hout terug (als stammen op de grond). */
  private openAfbreekBord(afbreken: () => unknown): void {
    this.sluitAfbreekBord();
    this.toonBouwLaag();
    const t = teksten.bouwen;
    const kop = this.tekst(t.afbreken, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 290, 140, kop);
    kop.setY(-34);
    const ja = this.knop(t.afbrekenJa, 130, 46, 18, () => {
      afbreken();
      this.sluitAfbreekBord();
    }).setPosition(-68, 28);
    const nee = this.knop(t.afbrekenNee, 110, 46, 18, () => this.sluitAfbreekBord()).setPosition(76, 28);
    const { breedte, hoogte } = scherm;
    this.afbreekBord = this.add.container(breedte / 2, hoogte / 2, [bord, ja, nee]).setDepth(99).setScale(this.bordSchaal());
  }

  private sluitAfbreekBord(): void {
    this.afbreekBord?.destroy();
    this.afbreekBord = null;
    if (!this.bouwBord) this.bouwLaag?.setVisible(false);
  }

  /** Bij een andere schermmaat: het vlak, de balk en de borden van het bouwen. */
  private schikBouwen(): void {
    const { breedte, hoogte, veiligOnder } = scherm;
    const s = this.bouwStand;
    if (s) {
      s.vlak.setSize(breedte, hoogte);
      s.vlak.input?.hitArea.setTo(0, 0, breedte, hoogte);
      s.balk.setPosition(breedte / 2, hoogte - veiligOnder - 92).setScale(Math.min(1, (breedte - 20) / 300));
    }
    this.bouwLaag?.setSize(breedte, hoogte);
    this.bouwLaag?.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.schikBouwBord();
    this.afbreekBord?.setPosition(breedte / 2, hoogte / 2).setScale(this.bordSchaal());
  }

  // ---------------------------------------------------------------- pauze

  private maakPauze(): void {
    this.pauzeLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.55).setOrigin(0).setDepth(96).setVisible(false);
    this.pauzeLaag.setInteractive();
    const kop = this.tekst(teksten.pauze, letters.marker, 32, palet.oudPapier.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    // Sinds 0.19.1 iets hoger, voor de taalknop; sinds 0.22.0 nog iets hoger, voor de feedbackknop; sinds 0.26.4 voor
    // "Nieuw spel"; sinds 0.30.0 voor "Verzameling". Alles staat 25 hoger dan in 0.29.0 (het bord is 50 hoger).
    // Sinds 0.45.0 nog 25 hoger, voor de knop van de tutorial (het bord is 50 hoger).
    // Sinds 0.57.0 nog 25 hoger, voor "Batterij sparen" (het bord is 50 hoger).
    const bord = uiterlijk.bord(this, 260, PAUZE_HOOG, kop);
    kop.setY(-265);
    const verder = this.knop(teksten.verder, 150, 48, 20, () => this.hervat()).setY(-211);
    const versieTekst = this.tekst(teksten.versie(versie, versieDatum), letters.typemachine, 12, palet.oudPapier.hex).setOrigin(0.5).setY(291).setAlpha(0.7);
    const held = this.knop(teksten.held.knop(0), 150, 44, 18, () => this.openHeldBord()).setY(-157);
    this.pauzeHeldTekst = held.list[1] as Phaser.GameObjects.Text;
    // Geluid aan of uit (sinds 0.13.0), onthouden op dit toestel. Sinds 0.18.0 weer alleen tekst (zoals "Verder").
    const geluidKnop = this.knop(geluid.aan ? teksten.geluidAan : teksten.geluidUit, 170, 44, 18, () => {
      geluid.zetAan(!geluid.aan);
      this.pasIn((geluidKnop.list[1] as Phaser.GameObjects.Text).setText(geluid.aan ? teksten.geluidAan : teksten.geluidUit));
    }).setY(-107);
    // Muziek aan of uit (sinds 0.13.1), los van het geluid, ook onthouden.
    const muziekKnop = this.knop(geluid.muziekAan ? teksten.muziekAan : teksten.muziekUit, 170, 44, 18, () => {
      geluid.zetMuziekAan(!geluid.muziekAan);
      this.pasIn((muziekKnop.list[1] as Phaser.GameObjects.Text).setText(geluid.muziekAan ? teksten.muziekAan : teksten.muziekUit));
    }).setY(-57);
    // Batterij sparen (sinds 0.57.0): minder beelden per seconde en iets minder scherp, meteen, en ook onthouden.
    const batterijTekst = () => (spaartBatterij() ? teksten.batterijAan : teksten.batterijUit);
    const batterijKnop = this.knop(batterijTekst(), 210, 44, 18, () => {
      zetBatterijSparen(!spaartBatterij());
      this.pasIn((batterijKnop.list[1] as Phaser.GameObjects.Text).setText(batterijTekst()));
      nieuweStand();
      nieuweScherpte();
    }).setY(-7);
    // De taal (sinds 0.19.1): Nederlands of Engels, onthouden. De knop noemt de taal die nu aan staat.
    const taalKnop = this.knop(teksten.taal, 210, 44, 18, () => this.wisselTaal()).setY(43);
    // De tutorial (sinds 0.45.0): aan of uit. Aanzetten = opnieuw vanaf het begin (wat je al deed, valt weg).
    const tutorialKnop = this.knop(teksten.tutorial.knopAan, 190, 44, 18, () => {
      this.spel.zetTutorial(!this.spel.tutorial.aan);
      this.zetTutorialKnop();
    }).setY(93);
    this.tutKnopTekst = tutorialKnop.list[1] as Phaser.GameObjects.Text;
    // Feedback (sinds 0.22.0): een bordje om een idee of opmerking te sturen.
    const feedbackKnop = this.knop(teksten.feedback.knop, 170, 44, 18, () => this.openFeedback()).setY(143);
    // Het verzamelmenu (sinds 0.30.0): alle voorwerpkaarten die je ooit vond.
    const verzamelKnop = this.knop(teksten.verzameling.knop, 170, 44, 18, () => this.openVerzameling()).setY(193);
    // Nieuw spel (sinds 0.26.4): eerst de waarschuwing dat het huidige kamp verloren gaat.
    const nieuwKnop = this.knop(teksten.start.nieuw, 170, 44, 18, () => this.vraagNieuwSpelInPauze()).setY(243);
    // Het versienummer is aan te tikken (sinds 0.24.2): dan opent "Wat is er nieuw". Een streepje eronder laat zien
    // dat het een knop is; het vak om te tikken is ruimer dan de tekst (goed te raken met een duim).
    versieTekst.setAlpha(0.9);
    const streep = this.add.rectangle(0, 299, 120, 1.5, palet.oudPapier.getal, 0.6);
    const versieVak = this.add.rectangle(0, 291, 200, 30, palet.nachtzwart.getal, 0.001).setInteractive({ useHandCursor: true });
    versieVak.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openNieuws());
    this.pauzeBord = this.add
      .container(0, 0, [bord, verder, held, geluidKnop, muziekKnop, batterijKnop, taalKnop, tutorialKnop, feedbackKnop, verzamelKnop, nieuwKnop, versieTekst, streep, versieVak])
      .setDepth(97)
      .setVisible(false);
  }

  // ---------------------------------------------------------------- verzamelmenu (sinds 0.30.0)

  /**
   * Het verzamelmenu: alle voorwerpkaarten, per voorwerp een rij met de vijf zeldzaamheden (wit tot oranje; bovenaan
   * per kolom een streepje in die kleur). Een gevonden kaart toont het plaatje (een tik = de kaart); een niet gevonden
   * kaart is een lege plek. Gemaakt bij het openen en weggegooid bij het sluiten. Het spel staat ondertussen op pauze.
   */
  private openVerzameling(): void {
    if (!this.gepauzeerd || this.verzamelBord || this.nieuwsBord || this.feedbackOpen || this.pauzeVraag) return;
    this.pauzeBord.setVisible(false);
    this.meetBlok?.setVisible(false);
    const t = teksten.verzameling;
    const { breedte, hoogte } = VERZAMEL_BORD;
    const boven = -hoogte / 2;
    const kop = this.tekst(t.kop, letters.marker, 28, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const { gevonden, totaal } = verzameling.aantal;
    const teller = this.tekst(t.teller(gevonden, totaal), letters.stencil, 16, palet.oudPapier.hex).setOrigin(0.5).setY(boven + 64);
    const delen: Phaser.GameObjects.GameObject[] = [bord, teller];
    const maat = VERZAMEL_VAK;
    const stap = 46;
    const eersteX = -48;
    const kleuren = this.add.graphics();
    zeldzaamheden.forEach((z, k) => kleuren.fillStyle(zeldzaamheidKleur[z].getal, 0.95).fillRect(eersteX + k * stap - maat / 2 + 4, boven + 84, maat - 8, 4));
    delen.push(kleuren);
    VERZAMELING.forEach((rij, r) => {
      const y = boven + 112 + r * VERZAMEL_RIJ;
      const naam = this.tekst(rij.naam === 'schoenen' ? teksten.uitrusting.schoenenKort : teksten.wapens[rij.naam], letters.typemachine, 15, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(-breedte / 2 + 16, y);
      delen.push(this.pasIn(naam, 72));
      for (const z of rij.zeldzaamheden) {
        const x = eersteX + trede(z) * stap;
        if (!verzameling.heeft(rij.naam, z)) {
          delen.push(this.add.rectangle(x, y, maat, maat, palet.nachtzwart.getal, 0.45).setStrokeStyle(1.5, palet.beton.getal, 0.55));
          continue;
        }
        const kleur = zeldzaamheidKleur[z].getal;
        const gloed = this.add.rectangle(x, y, maat + 8, maat + 8, kleur, 0.28);
        const vak = uiterlijk.vakje(this, maat, null, this.verzamelSchaal());
        vak.zetInhoud(rij.naam, false);
        vak.zetGekozen(false);
        vak.zetZeldKleur(kleur);
        vak.beeld.setPosition(x, y).setAlpha(1).setInteractive({ useHandCursor: true });
        vak.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toonKaart(rij.naam, z, 99.5));
        delen.push(gloed, vak.beeld);
      }
    });
    // De zombiesoorten (sinds 0.37.0): een kaart per soort, vrij na de eerste keer dat je er een versloeg.
    const zy = boven + 116 + VERZAMELING.length * VERZAMEL_RIJ;
    delen.push(this.tekst(t.zombies, letters.marker, 18, palet.gloed.hex).setOrigin(0.5).setPosition(0, zy - 12));
    const slot = 52;
    ZOMBIE_NAMEN.forEach((soort, i) => {
      const x = (i - (ZOMBIE_NAMEN.length - 1) / 2) * 72;
      const y = zy + 30;
      if (!verzameling.heeftZombie(soort)) {
        delen.push(this.add.rectangle(x, y, slot, slot, palet.nachtzwart.getal, 0.45).setStrokeStyle(1.5, palet.beton.getal, 0.55));
        return;
      }
      const vak = this.add.rectangle(x, y, slot, slot, palet.nachtzwart.getal, 0.35).setStrokeStyle(2, palet.hout.getal, 0.9);
      const beeld = this.add.image(x, y, zombieTextuur(this, soort)).setRotation(-Math.PI / 2);
      beeld.setScale((slot + 2) / beeld.width);
      vak.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toonZombieKaart(soort));
      delen.push(vak, beeld);
    });
    const terug = this.knop(t.terug, 150, 46, 18, () => this.sluitVerzameling()).setY(hoogte / 2 - 40);
    delen.push(terug);
    this.verzamelBord = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, delen).setDepth(98).setScale(this.verzamelSchaal());
  }

  /**
   * De kaart van een zombiesoort (sinds 0.37.0): zijn naam en plaatje, hoe hij zich verhoudt tot een loper (leven,
   * snelheid, muurschade; uit de instellingen, dus altijd zoals het spel echt is), en zijn sterke en zwakke punt. Boven het
   * verzamelmenu, met een donkere laag erachter; een tik en hij is weg.
   */
  private toonZombieKaart(soort: ZombieNaam): void {
    this.zombieKaart?.destroy();
    const t = teksten.zombieKaart;
    const { breedte, hoogte } = ZOMBIE_KAART;
    const boven = -hoogte / 2;
    const links = -breedte / 2 + 24;
    const kop = this.tekst(teksten.zombies[soort], letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const laag = this.add.rectangle(0, 0, 6000, 6000, palet.nachtzwart.getal, 0.6).setInteractive();
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 34);
    const delen: Phaser.GameObjects.GameObject[] = [laag, bord];
    // Het plaatje in een donker vak (zoals de vakjes van de verzameling), los van de planken van het bord.
    const vak = this.add.rectangle(0, boven + 110, 116, 112, palet.nachtzwart.getal, 0.5).setStrokeStyle(2, palet.hout.getal, 0.9);
    const beeld = this.add.image(0, boven + 110, zombieTextuur(this, soort)).setRotation(-Math.PI / 2);
    beeld.setScale(104 / beeld.width);
    delen.push(vak, beeld);
    // Zoveel keer een loper (met een komma in het Nederlands).
    const s = instellingen.zombieSoorten[soort];
    const l = instellingen.zombieSoorten.loper;
    const keer = (getal: number) => {
      const tekst = `x${Math.round(getal * 10) / 10}`;
      return taal() === 'nl' ? tekst.replace('.', ',') : tekst;
    };
    (
      [
        [t.leven, s.leven / l.leven],
        [t.snelheid, s.snelheid / l.snelheid],
        [t.muren, s.muurSchade / l.muurSchade],
      ] as const
    ).forEach(([wat, getal], i) => {
      const y = boven + 178 + i * 24;
      delen.push(this.pasIn(this.tekst(wat, letters.typemachine, 15, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(links, y), 150));
      delen.push(this.tekst(keer(getal), letters.stencil, 16, palet.gloed.hex).setOrigin(1, 0.5).setPosition(breedte / 2 - 24, y));
    });
    const punten = t.punten[soort];
    (
      [
        [t.sterk, punten.sterk, boven + 254],
        [t.zwak, punten.zwak, boven + 316],
      ] as const
    ).forEach(([wat, tekst, y]) => {
      delen.push(this.tekst(wat, letters.marker, 17, palet.gloed.hex).setOrigin(0, 0.5).setPosition(links, y));
      delen.push(
        this.tekst(tekst, letters.typemachine, 15, palet.oudPapier.hex)
          .setOrigin(0, 0)
          .setAlign('left')
          .setWordWrapWidth(breedte - 48)
          .setPosition(links, y + 12),
      );
    });
    const kaart = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, delen).setDepth(99.5);
    kaart.setScale(Math.min(1, (scherm.breedte - 16) / breedte, (scherm.hoogte - scherm.veiligBoven - scherm.veiligOnder - 24) / hoogte));
    laag.setScale(1 / kaart.scale);
    laag.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.sluitZombieKaart());
    this.zombieKaart = kaart;
  }

  private sluitZombieKaart(): void {
    this.zombieKaart?.destroy();
    this.zombieKaart = null;
  }

  private verzamelSchaal(): number {
    const { breedte, hoogte } = VERZAMEL_BORD;
    return Math.min(1, (scherm.breedte - 16) / breedte, (scherm.hoogte - scherm.veiligBoven - scherm.veiligOnder - 24) / hoogte);
  }

  /** Terug naar het pauzebord. */
  private sluitVerzameling(): void {
    if (!this.verzamelBord) return;
    this.sluitZombieKaart();
    this.verzamelBord.destroy();
    this.verzamelBord = null;
    this.vondst?.weg(true);
    this.pauzeBord.setVisible(this.gepauzeerd);
    this.meetBlok?.setVisible(true);
  }

  // ---------------------------------------------------------------- dagoverzicht (sinds 0.30.0)

  /**
   * Aan het eind van de dag: wat de overlevenden vandaag vonden, in één klein bord bovenin (geen melding per vondst).
   * Het spel loopt door; een tik of een paar seconden en het is weg.
   */
  private toonDagVondst(v: DagVondst): void {
    this.dagVondstBord?.destroy();
    const kop = this.tekst(teksten.dagVondst, letters.marker, 20, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const voorraad = ([['eten', v.eten], ['kogels', v.kogels], ['lappen', v.lappen], ['munten', v.munten], ['schroot', v.schroot]] as [IcoonNaam, number][]).filter(([, n]) => n > 0);
    const voorwerpen = v.voorwerpen.slice(0, 6);
    const breedte = 300;
    const hoogte = 50 + (voorraad.length > 0 ? 40 : 0) + (voorwerpen.length > 0 ? 46 : 0) + 8;
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    this.pasIn(kop, breedte - 30);
    kop.setY(-hoogte / 2 + 26);
    const delen: Phaser.GameObjects.GameObject[] = [bord];
    let y = -hoogte / 2 + 66;
    if (voorraad.length > 0) {
      const stap = 70;
      voorraad.forEach(([naam, n], i) => {
        const x = (i - (voorraad.length - 1) / 2) * stap;
        delen.push(icoon(this, naam, 26).setPosition(x - 16, y));
        delen.push(this.tekst(String(n), letters.stencil, 18, palet.oudPapier.hex).setOrigin(0, 0.5).setPosition(x + 2, y).setShadow(1, 1, palet.nachtzwart.hex, 0, false, true));
      });
      y += 42;
    }
    if (voorwerpen.length > 0) {
      const stap = 42;
      voorwerpen.forEach((w, i) => {
        const vak = uiterlijk.vakje(this, 34, null, this.bordSchaal());
        vak.zetInhoud(w.naam, false);
        vak.zetGekozen(false);
        vak.zetZeldKleur(zeldzaamheidKleur[w.zeld].getal);
        vak.beeld.setPosition((i - (voorwerpen.length - 1) / 2) * stap, y).setAlpha(1);
        delen.push(vak.beeld);
      });
    }
    const c = this.add.container(0, 0, delen).setDepth(58).setData('hoogte', hoogte);
    c.setSize(breedte, hoogte).setInteractive({ useHandCursor: true });
    c.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => weg());
    this.dagVondstBord = c;
    this.plaatsDagVondst();
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
    const weg = () => {
      if (this.dagVondstBord !== c) return;
      this.dagVondstBord = null;
      c.disableInteractive();
      this.tweens.add({ targets: c, alpha: 0, duration: 400, onComplete: () => c.destroy() });
    };
    this.time.delayedCall(instellingen.vondst.dagOverzichtSeconden * 1000, weg);
  }

  /** Het dagoverzicht net onder de rij vakjes bovenin. */
  private plaatsDagVondst(): void {
    const c = this.dagVondstBord;
    if (!c) return;
    const schaal = this.bordSchaal();
    c.setScale(schaal).setPosition(scherm.breedte / 2, this.rijOnder + 14 + ((c.getData('hoogte') as number) / 2) * schaal);
  }

  /** Het vraagbord "Je huidige kamp gaat verloren" boven het pauzebord (sinds 0.26.4), alleen zolang het open is. */
  private pauzeVraag: Phaser.GameObjects.Container | null = null;

  /** "Nieuw spel" op het pauzebord: eerst kort vragen; "Terug" brengt je terug op het pauzebord. */
  private vraagNieuwSpelInPauze(): void {
    if (!this.gepauzeerd || this.pauzeVraag || this.nieuwsBord || this.verzamelBord || this.feedbackOpen) return;
    const t = teksten.start;
    const vraag = this.tekst(t.zeker, letters.marker, 22, palet.oudPapier.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true).setWordWrapWidth(250, true);
    const bord = uiterlijk.bord(this, 290, 170, vraag);
    vraag.setY(-34);
    const ja = this.knop(t.ja, 140, 46, 18, () => this.nieuwSpelUitPauze()).setPosition(-66, 40);
    const nee = this.knop(t.terug, 110, 46, 18, () => this.sluitPauzeVraag()).setPosition(78, 40);
    this.pauzeVraag = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, [bord, ja, nee]).setDepth(98).setScale(this.bordSchaal());
    this.pauzeBord.setVisible(false);
    this.meetBlok?.setVisible(false);
  }

  private sluitPauzeVraag(): void {
    this.pauzeVraag?.destroy();
    this.pauzeVraag = null;
    if (this.gepauzeerd) {
      this.pauzeBord.setVisible(true);
      this.meetBlok?.setVisible(true);
    }
  }

  /** Bevestigd: de pauze uit en een nieuw spel (zoals vanaf het startbord). */
  private nieuwSpelUitPauze(): void {
    this.pauzeVraag?.destroy();
    this.pauzeVraag = null;
    this.hervat();
    this.sluitHeldBord();
    this.nieuwSpel(null);
  }

  // ---------------------------------------------------------------- startbord (sinds 0.25.0)

  /**
   * Er is een opgeslagen spel: het spel staat stil en je kiest "Verder spelen" (met de dag of nacht waar je was) of
   * "Nieuw spel" (dat vraagt eerst of je zeker bent: je kamp gaat verloren). Is de opslag kapot of te oud, dan geen
   * bord: een korte melding en meteen een nieuw spel.
   */
  private toonStartBord(): void {
    const gelezen = leesOpslag();
    if (gelezen.soort !== 'goed') {
      // Sinds 0.46.0: het oude spel eerst apart bewaren (niet weggooien).
      if (gelezen.soort === 'kapot' || gelezen.soort === 'kaart') bewaarOudeOpslag(gelezen.soort);
      this.nieuwSpel(gelezen.soort === 'kapot' ? teksten.start.kapot : gelezen.soort === 'kaart' ? teksten.start.nieuweKaart : null);
      return;
    }
    const data = gelezen.data;
    this.scene.pause('spel');
    this.startLaag = this.add.rectangle(0, 0, scherm.breedte, scherm.hoogte, palet.nachtzwart.getal, 0.75).setOrigin(0).setDepth(110).setInteractive();
    const t = teksten.start;
    const kop = this.tekst(teksten.titel, letters.marker, 30, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 290, 250, kop);
    kop.setY(-88);
    const waar = data.fase === 'nacht' ? teksten.nacht(data.nacht) : teksten.dag(data.nacht);
    const verder = this.knop(t.verder, 200, 52, 20, () => this.verderSpelen(data)).setY(-20);
    const info = this.tekst(waar, letters.typemachine, 14, palet.oudPapier.hex).setOrigin(0.5).setY(18).setAlpha(0.85);
    const nieuw = this.knop(t.nieuw, 170, 46, 18, () => this.vraagNieuwSpel()).setY(72);
    this.startBord = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, [bord, verder, info, nieuw]).setDepth(111).setScale(this.bordSchaal());
  }

  /** "Nieuw spel" over een opgeslagen kamp: eerst kort vragen. */
  private vraagNieuwSpel(): void {
    if (!this.startBord) return;
    const t = teksten.start;
    const vraag = this.tekst(t.zeker, letters.marker, 22, palet.oudPapier.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true).setWordWrapWidth(250, true);
    const bord = uiterlijk.bord(this, 290, 170, vraag);
    vraag.setY(-34);
    const ja = this.knop(t.ja, 140, 46, 18, () => this.nieuwSpel(null)).setPosition(-66, 40);
    const nee = this.knop(t.terug, 110, 46, 18, () => {
      vraagBord.destroy();
      this.startBord?.setVisible(true);
    }).setPosition(78, 40);
    const vraagBord = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, [bord, ja, nee]).setDepth(112).setScale(this.bordSchaal());
    this.startBord.setVisible(false);
    this.startBord.setData('vraag', vraagBord);
  }

  private sluitStartBord(): void {
    (this.startBord?.getData('vraag') as Phaser.GameObjects.Container | undefined)?.destroy();
    this.startBord?.destroy();
    this.startBord = null;
    this.startLaag?.destroy();
    this.startLaag = null;
    if (this.scene.isPaused('spel')) this.scene.resume('spel');
  }

  /** Verder spelen. Lukt laden niet (een fout in de opslag), dan een melding en een nieuw spel: nooit vastlopen. */
  private verderSpelen(data: Opgeslagen): void {
    this.sluitStartBord();
    try {
      this.spel.laadOpslag(data);
    } catch (fout) {
      console.warn('Opgeslagen spel niet geladen:', fout);
      this.nieuwSpel(teksten.start.kapot);
    }
  }

  /**
   * Een nieuw spel: het oude kamp weg, vanaf nacht 1. `melding`: eerst kort melden waarom (het oude kamp was niet te
   * laden, of het hoorde bij een oudere kaart).
   */
  private nieuwSpel(melding: string | null): void {
    this.sluitStartBord();
    wisOpslag();
    this.spel.magBewaren = true;
    this.spel.opnieuw();
    if (melding) this.toonMelding(melding);
  }

  // ---------------------------------------------------------------- wat is er nieuw (sinds 0.24.2)

  /**
   * "Wat is er nieuw": per versie een kopje en 1 tot 3 korte regels (uit teksten/nieuws.ts, in de gekozen taal),
   * nieuwste bovenaan, te scrollen met je duim (of het muiswiel). Gemaakt bij het openen en weggegooid bij het sluiten:
   * zo kost het niets zolang het dicht is. Het spel staat ondertussen op pauze.
   */
  private openNieuws(): void {
    if (!this.gepauzeerd || this.nieuwsBord || this.verzamelBord || this.feedbackOpen) return;
    this.pauzeBord.setVisible(false);
    this.meetBlok?.setVisible(false);
    const { breedte: sb, hoogte: sh } = scherm;
    const breedte = 320;
    const hoogte = Math.max(380, Math.min(600, sh - scherm.veiligBoven - 40));
    const schaal = Math.min(1, (sb - 16) / breedte, (sh - scherm.veiligBoven - 24) / hoogte);
    const boven = -hoogte / 2;
    const kop = this.tekst(teksten.nieuws.kop, letters.marker, 26, palet.gloed.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, breedte, hoogte, kop);
    kop.setY(boven + 32);
    // De lijst.
    const ruimte = breedte - 48;
    const lijst = this.add.container(0, 0);
    let y = 0;
    const welke = taal();
    for (const n of nieuws) {
      lijst.add(this.tekst(`v${n.versie}`, letters.stencil, 18, palet.gloed.hex).setOrigin(0, 0).setPosition(-ruimte / 2, y));
      y += 24;
      for (const regel of n[welke]) {
        const t = this.tekst(`- ${regel}`, letters.typemachine, 13, palet.oudPapier.hex)
          .setOrigin(0, 0)
          .setPosition(-ruimte / 2, y)
          .setAlign('left')
          .setLineSpacing(2)
          .setWordWrapWidth(ruimte, true);
        lijst.add(t);
        y += t.height + 6;
      }
      y += 12;
    }
    const vakBoven = boven + 62;
    const vakHoogte = hoogte - 62 - 76;
    lijst.setY(vakBoven);
    const terug = this.knop(teksten.nieuws.terug, 150, 46, 18, () => this.sluitNieuws()).setY(hoogte / 2 - 40);
    // Een vak over de lijst vangt het slepen (scrollen).
    const vang = this.add.rectangle(0, vakBoven + vakHoogte / 2, breedte - 20, vakHoogte, palet.nachtzwart.getal, 0.001).setInteractive();
    const c = this.add.container(sb / 2, scherm.veiligBoven + 12 + (hoogte / 2) * schaal, [bord, lijst, vang, terug]).setDepth(98).setScale(schaal);
    // Alleen de lijst binnen het vak laten zien (een masker in schermpunten).
    const masker = this.make.graphics({}, false);
    masker.fillStyle(palet.oudPapier.getal).fillRect(c.x - (ruimte / 2 + 6) * schaal, c.y + vakBoven * schaal, (ruimte + 12) * schaal, vakHoogte * schaal);
    lijst.setMask(masker.createGeometryMask());
    this.nieuwsMasker = masker;
    this.nieuwsBord = c;
    const maxScroll = Math.max(0, y - vakHoogte);
    let scroll = 0;
    const zet = (s: number) => {
      scroll = Phaser.Math.Clamp(s, 0, maxScroll);
      lijst.setY(vakBoven - scroll);
    };
    let sleep: { y: number; scroll: number } | null = null;
    vang.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      sleep = { y: this.cameras.main.getWorldPoint(p.x, p.y).y, scroll };
    });
    const beweeg = (p: Phaser.Input.Pointer) => {
      if (!sleep || !p.isDown) return;
      zet(sleep.scroll - (this.cameras.main.getWorldPoint(p.x, p.y).y - sleep.y) / schaal);
    };
    const los = () => {
      sleep = null;
    };
    const wiel = (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => zet(scroll + dy * 0.5);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, beweeg);
    this.input.on(Phaser.Input.Events.POINTER_UP, los);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, wiel);
    c.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.input.off(Phaser.Input.Events.POINTER_MOVE, beweeg);
      this.input.off(Phaser.Input.Events.POINTER_UP, los);
      this.input.off(Phaser.Input.Events.POINTER_WHEEL, wiel);
    });
  }

  /** Terug naar het pauzebord (of helemaal dicht als het spel niet meer op pauze staat). */
  private sluitNieuws(): void {
    if (!this.nieuwsBord) return;
    this.nieuwsBord.destroy();
    this.nieuwsBord = null;
    this.nieuwsMasker?.destroy();
    this.nieuwsMasker = null;
    this.pauzeBord.setVisible(this.gepauzeerd);
    this.meetBlok?.setVisible(true);
  }

  // ---------------------------------------------------------------- feedback

  /**
   * Het feedbackbordje (sinds 0.22.0): een houten bord met uitleg, een tekstvak, een naamvak, een regel over wat er
   * bewaard wordt en de knoppen Versturen en Terug. De twee vakken zijn echte tekstvakken van de browser, precies
   * op het bord gelegd (src/menu/Invoervelden.ts), zodat het toetsenbord van de telefoon werkt.
   * Het bord staat bovenin het scherm, zodat het toetsenbord de vakken niet bedekt. Het spel staat ondertussen op
   * pauze (het bordje opent alleen vanaf het pauzebord, en "Verder" zit eronder).
   */
  private maakFeedback(): void {
    const { maxTekens, maxNaam } = instellingen.feedback;
    const boven = -FEEDBACK_HOOG / 2;
    const ruimte = FEEDBACK_BREED - 36;
    const kop = this.tekst(teksten.feedback.kop, letters.marker, 28, palet.oudPapier.hex).setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, FEEDBACK_BREED, FEEDBACK_HOOG, kop);
    kop.setY(boven + 30);
    const intro = this.tekst(teksten.feedback.intro, letters.typemachine, 14, palet.oudPapier.hex)
      .setOrigin(0.5, 0)
      .setY(boven + 56)
      .setLineSpacing(2)
      .setWordWrapWidth(ruimte, true);
    const bewaard = this.tekst(teksten.feedback.bewaard, letters.typemachine, 11, palet.oudPapier.hex)
      .setOrigin(0.5, 0)
      .setY(boven + 334)
      .setAlpha(0.85)
      .setLineSpacing(1)
      .setWordWrapWidth(ruimte, true);
    this.feedbackVerstuur = this.knop(teksten.feedback.versturen, 130, 46, 18, () => void this.verstuurFeedback()).setPosition(-70, boven + 422);
    const terug = this.knop(teksten.feedback.terug, 110, 46, 18, () => this.sluitFeedback()).setPosition(75, boven + 422);
    this.feedbackVorm = this.add.container(0, 0, [intro, bewaard, this.feedbackVerstuur, terug]);
    this.feedbackStatus = this.tekst('', letters.stencil, 20, palet.gloed.hex)
      .setOrigin(0.5)
      .setLineSpacing(6)
      .setShadow(1, 1, palet.nachtzwart.hex, 0, false, true)
      .setWordWrapWidth(ruimte, true)
      .setVisible(false);
    this.feedbackBord = this.add.container(0, 0, [bord, this.feedbackVorm, this.feedbackStatus]).setDepth(98).setVisible(false);

    this.feedbackVelden = new Invoervelden(maxTekens, maxNaam, () => this.werkVerstuurKnopBij());
    for (const veld of [this.feedbackVelden.tekst, this.feedbackVelden.naam]) {
      veld.addEventListener('focus', () => zetToetsenbordOpen(true));
      veld.addEventListener('blur', () => zetToetsenbordOpen(false));
    }
    // Tik ergens op het spel terwijl je typt: klaar met typen (het toetsenbord gaat dicht).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.feedbackOpen) this.feedbackVelden.typenKlaar();
    });
  }

  /** Waar het bordje staat: bovenin (onder de inkeping), en kleiner als het scherm smal of laag is. */
  private feedbackPlek(): { x: number; y: number; schaal: number } {
    const schaal = Math.min(1, (scherm.breedte - 20) / FEEDBACK_BREED, (scherm.hoogte - scherm.veiligBoven - 24) / FEEDBACK_HOOG);
    return { x: scherm.breedte / 2, y: scherm.veiligBoven + 12 + (FEEDBACK_HOOG / 2) * schaal, schaal };
  }

  /** Het bord en de twee tekstvakken op hun plek (ook na een andere schermmaat). */
  private schikFeedback(): void {
    if (!this.feedbackOpen) return;
    const { x, y, schaal } = this.feedbackPlek();
    this.feedbackBord.setPosition(x, y).setScale(schaal);
    if (this.feedbackStatus.visible) return;
    const boven = y - (FEEDBACK_HOOG / 2) * schaal;
    const breedte = (FEEDBACK_BREED - 36) * schaal;
    const links = x - breedte / 2;
    this.feedbackVelden.toon(
      { x: links, y: boven + 154 * schaal, breedte, hoogte: 120 * schaal },
      { x: links, y: boven + 284 * schaal, breedte, hoogte: 42 * schaal },
    );
  }

  private openFeedback(): void {
    if (!this.gepauzeerd || this.feedbackOpen) return;
    this.feedbackOpen = true;
    this.pauzeBord.setVisible(false);
    this.meetBlok?.setVisible(false);
    this.feedbackVelden.zetVoorbeeld(teksten.feedback.voorbeeld, teksten.feedback.naam);
    this.feedbackVorm.setVisible(true);
    this.feedbackStatus.setVisible(false);
    this.werkVerstuurKnopBij();
    this.feedbackBord.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.feedbackBord, alpha: 1, duration: 200 });
    this.schikFeedback();
  }

  /** Terug naar het pauzebord. Wat je typte blijft staan (tot het verstuurd is). */
  private sluitFeedback(): void {
    if (!this.feedbackOpen || this.feedbackBezig) return;
    this.feedbackOpen = false;
    this.feedbackVelden.verberg();
    this.feedbackBord.setVisible(false);
    if (this.feedbackKlok !== null) window.clearTimeout(this.feedbackKlok);
    this.feedbackKlok = null;
    this.pauzeBord.setVisible(this.gepauzeerd);
    this.meetBlok?.setVisible(true);
  }

  /** Versturen kan pas als er iets in het tekstvak staat (anders grijs). */
  private werkVerstuurKnopBij(): void {
    const kan = this.feedbackVelden.tekst.value.trim().length > 0 && !this.feedbackBezig;
    this.feedbackVerstuur.setAlpha(kan ? 1 : 0.45);
  }

  /** Een korte tekst midden op het bord (de vakken even weg); daarna verder met `daarna`. */
  private toonFeedbackStatus(tekst: string, seconden: number, daarna: () => void): void {
    this.feedbackVelden.verberg();
    this.feedbackVorm.setVisible(false);
    this.feedbackStatus.setText(tekst).setVisible(true).setScale(0.85);
    this.tweens.add({ targets: this.feedbackStatus, scale: 1, duration: 220, ease: 'Back.easeOut' });
    // Een gewone klok: in de pauze loopt de klok van het spel trager (weinig beelden per seconde).
    this.feedbackKlok = window.setTimeout(() => {
      this.feedbackKlok = null;
      if (this.feedbackOpen) daarna();
    }, seconden * 1000);
  }

  private async verstuurFeedback(): Promise<void> {
    const velden = this.feedbackVelden;
    if (this.feedbackBezig || velden.tekst.value.trim().length === 0) return;
    this.feedbackBezig = true;
    velden.typenKlaar();
    this.werkVerstuurKnopBij();
    const n = this.spel.nacht;
    const uitslag = await verstuur({
      bericht: velden.tekst.value,
      naam: velden.naam.value,
      versie,
      moment: this.spel.fase === 'nacht' ? `nacht ${n}` : `dag ${n}`,
      apparaat: ditApparaat(),
    });
    this.feedbackBezig = false;
    if (!this.feedbackOpen) return;
    const { bedanktSeconden } = instellingen.feedback;
    if (uitslag === 'verstuurd' || uitslag === 'later') {
      velden.leeg();
      const tekst = uitslag === 'verstuurd' ? teksten.feedback.bedankt : `${teksten.feedback.bedankt}\n${teksten.feedback.later}`;
      this.toonFeedbackStatus(tekst, uitslag === 'verstuurd' ? bedanktSeconden : bedanktSeconden * 2, () => this.sluitFeedback());
    } else if (uitslag === 'teVeel') {
      // De tekst blijft staan: later nog eens proberen.
      this.toonFeedbackStatus(teksten.feedback.teVeel, bedanktSeconden * 2, () => {
        this.feedbackStatus.setVisible(false);
        this.feedbackVorm.setVisible(true);
        this.werkVerstuurKnopBij();
        this.schikFeedback();
      });
    } else this.werkVerstuurKnopBij();
  }

  /**
   * Een andere taal (sinds 0.19.1). Midden in het spel: niets begint opnieuw. Alle vaste teksten die al op het scherm
   * staan (ook in verborgen borden) worden omgezet; teksten met een getal erin worden opnieuw gezet. Borden die bij
   * het openen gemaakt worden (Held, Bouwen, testmenu), krijgen vanzelf de nieuwe taal.
   */
  private wisselTaal(): void {
    const van = taal();
    const naar = van === 'nl' ? 'en' : 'nl';
    const paren = vasteParen(van, naar);
    zetTaal(naar);
    const zetOm = (lijst: readonly Phaser.GameObjects.GameObject[]): void => {
      for (const ding of lijst) {
        if (ding instanceof Phaser.GameObjects.Text) {
          const nieuw = paren.get(ding.text);
          if (nieuw !== undefined) this.pasIn(ding.setText(nieuw));
        } else if (ding instanceof Phaser.GameObjects.Container) zetOm(ding.list);
      }
    };
    zetOm(this.children.list);
    // Het bordje van de handelaar staat in de wereld (sinds 0.55.0 wisselt het mee).
    this.spel.handelaar.taalGewisseld();
    // Teksten met een getal: opnieuw.
    this.nachtTekst.setText(this.spel.fase === 'dag' ? teksten.dag(this.spel.nacht) : teksten.nacht(this.spel.nacht));
    this.heldPuntenGetoond = -1;
    this.klokGetoond = -1;
    this.werkKlokBij();
    this.werkErvaringBij();
    this.tutId = null;
  }

  /** Alles staat stil. Ook vanzelf als de speler naar een andere app gaat of het scherm uitzet. */
  private pauzeer(): void {
    if (this.gepauzeerd || this.spel.isOver || this.startBord) return;
    this.gepauzeerd = true;
    // Pauze (ook vanzelf, als de app naar de achtergrond gaat): een goed moment om te bewaren (sinds 0.25.0).
    this.spel.bewaarNu();
    geluid.zetPauze(true);
    this.laatVakjeLos();
    this.joystick.loslaten();
    this.sluitTestmenu();
    this.scene.pause('spel');
    this.pauzeLaag.setVisible(true);
    this.zetTutorialKnop();
    const schaal = this.pauzeSchaal();
    this.pauzeBord.setVisible(true).setScale(0.85 * schaal).setAlpha(0);
    this.tweens.add({ targets: this.pauzeBord, alpha: 1, scale: schaal, duration: 250, ease: 'Back.easeOut' });
    this.toonMeetBlok();
    // Terug uit een andere app? Dan staat hier de pauze: een goed moment om naar een nieuwe versie te kijken.
    this.kijkNaarVersie();
  }

  /**
   * Testmodus: boven het pauzebord een blok met meetgegevens van het scherm (scherpte, maten, app of Safari,
   * veilige randen, hoe de HUD tekent). Zo kunnen we een schermafbeelding uit Safari en uit de app vergelijken.
   */
  private toonMeetBlok(): void {
    this.meetBlok?.destroy();
    this.meetBlok = null;
    if (!this.testAan || !this.gepauzeerd) return;
    const regels = meetgegevens(this.game, this);
    const tekst = this.tekst(regels.join('\n'), letters.typemachine, 11, palet.oudPapier.hex).setOrigin(0.5, 1);
    tekst.setAlign('left').setLineSpacing(2);
    const { breedte } = scherm;
    this.pasIn(tekst, breedte - 24);
    const plank = this.add.rectangle(0, 4, tekst.width + 16, tekst.height + 12, palet.nachtzwart.getal, 0.85).setOrigin(0.5, 1);
    plank.setStrokeStyle(1, palet.beton.getal, 0.8);
    this.meetBlok = this.add.container(0, 0, [plank, tekst]).setDepth(97);
    this.plaatsMeetBlok();
  }

  /** Net boven het pauzebord, in het midden. */
  private plaatsMeetBlok(): void {
    this.meetBlok?.setPosition(scherm.breedte / 2, this.pauzeBord.y - (PAUZE_HOOG / 2) * this.pauzeSchaal() - 12);
  }

  /** Op een heel laag scherm wordt het pauzebord iets kleiner, zodat alles past. */
  private pauzeSchaal(): number {
    return Math.min(1, (scherm.hoogte - scherm.veiligBoven - scherm.veiligOnder - 12) / (PAUZE_HOOG + 4), (scherm.breedte - 16) / 270);
  }

  private hervat(): void {
    if (!this.gepauzeerd) return;
    this.gepauzeerd = false;
    this.sluitNieuws();
    this.sluitVerzameling();
    geluid.zetPauze(false);
    this.scene.resume('spel');
    this.pauzeLaag.setVisible(false);
    // Het bord "Held" mag alleen open blijven als het dag is.
    if (this.spel.fase !== 'dag') this.sluitHeldBord();
    this.pauzeBord.setVisible(false);
    this.meetBlok?.destroy();
    this.meetBlok = null;
    // Het bordje van de nieuwe versie mag alleen blijven staan als het dag is (dan bovenin).
    if (this.versieBordje.visible) {
      if (this.spel.fase === 'dag') this.plaatsVersieBordje();
      else this.versieBordje.setVisible(false);
    }
  }

  // ---------------------------------------------------------------- aftelling

  /** In het midden: "Terug over 5", zolang de held neerligt. */
  private maakAftelling(): void {
    this.aftelTekst = this.tekst(teksten.terugOver(5), letters.marker, 26, palet.oudPapier.hex);
    this.aftelTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.aftelBord = uiterlijk.bord(this, 240, 74, this.aftelTekst).setDepth(70).setVisible(false);
  }

  private werkAftellingBij(): void {
    const held = this.spel.held;
    const zichtbaar = !held.levend && !this.spel.isOver && this.spel.fase === 'nacht';
    if (!zichtbaar) {
      this.aftelBord.setVisible(false);
      this.aftelGetal = 0;
      return;
    }
    const getal = held.terugOver;
    if (getal === this.aftelGetal) return;
    const eerste = this.aftelGetal === 0;
    this.aftelGetal = getal;
    this.aftelTekst.setText(teksten.terugOver(getal));
    this.aftelBord.setVisible(true);
    // Bij elk nieuw getal even "tikken"; de eerste keer rustig verschijnen.
    this.tweens.killTweensOf(this.aftelBord);
    if (eerste) {
      this.aftelBord.setAlpha(0).setScale(0.8);
      this.tweens.add({ targets: this.aftelBord, alpha: 1, scale: 1, duration: 300, ease: 'Back.easeOut' });
    } else {
      this.aftelBord.setAlpha(1).setScale(1.08);
      this.tweens.add({ targets: this.aftelBord, scale: 1, duration: 200, ease: 'Quad.easeOut' });
    }
  }

  // ---------------------------------------------------------------- onderdelen maken

  /**
   * Tekst die binnen `ruimte` beeldpunten moet passen (in een knop of op een bord): te breed, dan wordt de letter
   * kleiner (niet geschaald, zodat hij scherp blijft). Zonder `ruimte`: dezelfde ruimte als de vorige keer.
   */
  private pasIn(tekst: Phaser.GameObjects.Text, ruimte?: number): Phaser.GameObjects.Text {
    if (ruimte !== undefined) tekst.setData('ruimte', ruimte).setData('grootte', parseFloat(String(tekst.style.fontSize)));
    const max = tekst.getData('ruimte') as number | undefined;
    let grootte = tekst.getData('grootte') as number | undefined;
    if (!max || !grootte) return tekst;
    tekst.setFontSize(grootte);
    while (tekst.width > max && grootte > 9) tekst.setFontSize(--grootte);
    return tekst;
  }

  private tekst(inhoud: string, familie: string, grootte: number, kleur: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, inhoud, {
      fontFamily: familie,
      fontSize: `${grootte}px`,
      color: kleur,
      align: 'center',
      resolution: scherm.scherpte,
    });
  }

  private maakTitel(): void {
    this.titel = this.tekst(teksten.titel, letters.stencil, 30, palet.oudPapier.hex)
      .setOrigin(0.5, 0)
      .setShadow(2, 2, palet.nachtzwart.hex, 0, false, true);
    this.ondertitel = this.tekst(teksten.ondertitel, letters.typemachine, 16, palet.gloed.hex).setOrigin(0.5, 0).setAlpha(0.85);

    // Titel even laten staan, dan rustig laten vervagen.
    const { zichtbaarSeconden, vervaagSeconden } = instellingen.titel;
    this.tweens.add({
      targets: [this.titel, this.ondertitel],
      alpha: 0,
      delay: zichtbaarSeconden * 1000,
      duration: vervaagSeconden * 1000,
      ease: 'Sine.easeInOut',
    });
  }

  /** Een knop die even inveert als je hem indrukt, en pas bij loslaten iets doet. */
  private knop(inhoud: string, breedte: number, hoogte: number, grootte: number, actie: () => void): Phaser.GameObjects.Container {
    const tekst = this.pasIn(this.tekst(inhoud, letters.stencil, grootte, palet.nachtzwart.hex), breedte - 14);
    return this.drukbaar(uiterlijk.knop(this, breedte, hoogte, tekst), actie);
  }

  /**
   * Een knop die alleen een plaatje is (sinds 0.15.1, de pauzeknop): `maat` groot, met een ruimere tikplek
   * (`tikMaat`), zodat hij met een duim goed te raken is.
   */
  private plaatjeKnop(naam: IcoonNaam, maat: number, tikMaat: number, actie: () => void): Phaser.GameObjects.Container {
    const knop = this.add.container(0, 0, [icoon(this, naam, maat)]);
    knop.setSize(tikMaat, tikMaat);
    return this.drukbaar(knop, actie);
  }

  /**
   * Een icoon links op een knop (sinds 0.15.1); de tekst schuift op en past zich aan de overgebleven ruimte aan.
   * Het icoon komt achteraan in de knop (list[1] blijft de tekst).
   */
  private metIcoon(knop: Phaser.GameObjects.Container, naam: IcoonNaam, breedte: number, maat: number): Phaser.GameObjects.Container {
    const tekst = knop.list[1] as Phaser.GameObjects.Text;
    const ruimte = breedte - 14 - maat - 4;
    this.pasIn(tekst.setX((maat + 4) / 2), ruimte);
    knop.add(icoon(this, naam, maat).setX(-breedte / 2 + 6 + maat / 2));
    return knop;
  }

  /** Indrukken: even kleiner; pas bij loslaten (nog op de knop) gebeurt er iets. */
  private drukbaar(knop: Phaser.GameObjects.Container, actie: () => void): Phaser.GameObjects.Container {
    knop.setInteractive({ useHandCursor: true });
    let ingedrukt = false;
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      ingedrukt = true;
      knop.setScale(0.93);
    });
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      ingedrukt = false;
      knop.setScale(1);
    });
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      knop.setScale(1);
      if (ingedrukt) actie();
      ingedrukt = false;
    });
    return knop;
  }

  private maakGameOver(): void {
    this.overLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.6).setOrigin(0).setDepth(80).setVisible(false);
    // Het bord vangt tikken op, zodat je er niet doorheen de joystick pakt.
    this.overLaag.setInteractive();

    const tekst = this.tekst(teksten.gedoofd, letters.marker, 26, palet.oudPapier.hex);
    tekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    const bord = uiterlijk.bord(this, 300, 170, tekst);
    tekst.setY(-32);
    const knop = this.knop(teksten.opnieuw, 170, 50, 22, () => this.spel.opnieuw());
    knop.setY(38);
    this.overBord = this.add.container(0, 0, [bord, knop]).setDepth(81).setVisible(false);
  }

  private toonGameOver(): void {
    this.laatVakjeLos();
    this.sluitTestmenu();
    this.sluitHeldBord();
    this.sluitUitrustBord();
    this.keuzeBord?.destroy();
    this.keuzeBord = null;
    this.sluitBouwen();
    this.verberg(this.dagKnoppen);
    this.joystick.loslaten();
    this.overLaag.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.overLaag, alpha: 1, duration: 500, delay: 300 });
    this.overBord.setVisible(true).setAlpha(0).setScale(0.7 * this.bordSchaal());
    this.tweens.add({
      targets: this.overBord,
      alpha: 1,
      scale: this.bordSchaal(),
      duration: 450,
      delay: 700,
      ease: 'Back.easeOut',
    });
  }

  /** Na "Opnieuw": borden weg, teller terug naar de startmunten. */
  private opnieuwBegonnen(): void {
    this.tweens.killTweensOf([this.overLaag, this.overBord]);
    this.overLaag.setVisible(false);
    this.overBord.setVisible(false);
    this.balkDeel = -1; // levensbalk meteen bijwerken
    this.stopVliegendeMunten();
    this.getoond = -1;
    this.kogelsGetoond = -1;
    this.heldPuntenGetoond = -1;
    this.sluitHeldBord();
    // Vondsten van het vorige spel niet meer tonen (sinds 0.30.0).
    this.vondstRij.length = 0;
    this.vondst?.weg(true, true);
    this.keuzeBord?.destroy();
    this.keuzeBord = null;
  }

  private bordSchaal(): number {
    return Math.min(1, (scherm.breedte - 32) / 310);
  }

  private maakDwarsMelding(): void {
    this.dwarsLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 1).setOrigin(0).setDepth(100);
    this.dwarsLaag.setInteractive();
    const bordTekst = this.tekst(teksten.draaiTelefoon, letters.marker, 24, palet.oudPapier.hex);
    bordTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.dwarsBord = uiterlijk.bord(this, 330, 110, bordTekst).setDepth(101);
  }

  // ---------------------------------------------------------------- testmenu

  /** De TEST-knop linksonder opent het testmenu met één tik. Snel een paar keer op de levensbalk tikken kan ook. */
  private maakTestmenuIngang(): void {
    this.testKnop = this.knop(teksten.testLabel, 76, 46, 17, () => this.wisselTestmenu()).setDepth(45);
    // Klein boven de TEST-knop: de snelheidsmeter.
    this.meter?.destroy();
    this.meter = this.tekst('', letters.typemachine, 12, palet.oudPapier.hex).setOrigin(0, 1).setDepth(45);
    this.meter.setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    this.zetMeterNeer();
  }

  /** De snelheidsmeter staat klein onderaan, rechts naast de TEST-knop (daar zit nooit een knop). */
  private zetMeterNeer(): void {
    this.meter?.setPosition(10 + 76 + 8, scherm.hoogte - scherm.veiligOnder - 10);
  }

  /** Testmodus: de snelheidsmeter twee keer per seconde bijwerken (tekst vernieuwen kost ook werk). */
  private werkMeterBij(): void {
    if (!this.meter) return;
    const nu = this.time.now;
    if (nu - this.meterKlok < 500) return;
    this.meterKlok = nu;
    // Het geheugen tellen kost iets meer werk: om de paar seconden is genoeg.
    if (nu - this.meterGeheugenKlok >= 3000) {
      this.meterGeheugenKlok = nu;
      this.meterGeheugen = meetGeheugen(this.game).werkMB;
    }
    const teVeel = meting.rekenMs > instellingen.zuinig.rekenBudgetMs || this.meterGeheugen > instellingen.geheugen.totaalMB;
    this.meter
      .setText(teksten.meter(Math.round(meting.beeldenPerSeconde), meting.rekenMs.toFixed(1), meting.hoogsteMs.toFixed(1), Math.round(this.meterGeheugen)))
      .setColor(teVeel ? palet.kampvuur.hex : palet.oudPapier.hex);
  }

  /**
   * Wordt het vuur aangevallen terwijl het niet in beeld is, dan staat er aan de schermrand een grote rode pijl naar
   * het vuur, die pulseert. Weg als het vuur weer in beeld is of niet meer wordt aangevallen.
   */
  private tekenVuurPijl(): void {
    const vuur = this.spel.vuur;
    const aangevallen = vuur.brandt && !this.spel.isOver && performance.now() - vuur.laatstGeraakt < instellingen.pijltjes.vuurAanvalSeconden * 1000;
    const { breedte, hoogte } = scherm;
    const plek = this.opScherm(vuur.x, vuur.y);
    const inBeeld = plek.x > 0 && plek.x < breedte && plek.y > this.rijOnder && plek.y < hoogte;
    if (!aangevallen || inBeeld) {
      if (this.vuurPijl.visible) {
        this.tweens.killTweensOf(this.vuurPijl);
        this.vuurPijl.setVisible(false);
      }
      return;
    }
    const marge = 42;
    const mx = breedte / 2;
    const my = hoogte / 2;
    const dx = plek.x - mx;
    const dy = plek.y - my;
    const tx = dx > 0 ? (breedte - marge - mx) / dx : dx < 0 ? (marge - mx) / dx : Infinity;
    const ty = dy > 0 ? (hoogte - marge - my) / dy : dy < 0 ? (this.rijOnder + marge - my) / dy : Infinity;
    const t = Math.min(tx, ty);
    this.vuurPijl.setPosition(mx + dx * t, my + dy * t).setRotation(Math.atan2(dy, dx));
    if (!this.vuurPijl.visible) {
      // Pulseren: groot, klein, groot, klein.
      this.vuurPijl.setVisible(true).setScale(1);
      this.tweens.add({ targets: this.vuurPijl, scale: 0.7, duration: 320, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /**
   * Overlevenden (B7): wacht er iemand aan de rand van het bos die niet in beeld is, dan wijst een pijl aan de
   * schermrand naar de dichtstbijzijnde. Geen pulseren (geen gevaar); hij verdwijnt als die in beeld is.
   */
  private tekenMensenPijl(): void {
    const { breedte, hoogte } = scherm;
    let beste: { x: number; y: number } | null = null;
    let afstand = Infinity;
    if (this.spel.fase === 'dag' && !this.spel.isOver) {
      for (const o of this.spel.overlevenden.lijst) {
        // Sinds 0.18.2 geen pijl naar wie naar het vuur komt of daar zit te wachten (het vuur vind je altijd); ook
        // niet naar wie vertrekt of vlucht. Alle nieuwe overlevenden komen nu naar het vuur, dus de pijl staat
        // voorlopig nooit aan.
        if (o.stand !== 'wacht' || o.buiten) continue;
        const plek = this.opScherm(o.x, o.y);
        // Is er een in beeld, dan is er geen pijl nodig.
        if (plek.x > 0 && plek.x < breedte && plek.y > this.rijOnder && plek.y < hoogte) {
          beste = null;
          afstand = -1;
          break;
        }
        const d = Math.hypot(o.x - this.spel.held.x, o.y - this.spel.held.y);
        if (d < afstand) {
          afstand = d;
          beste = plek;
        }
      }
    }
    // De vuurpijl gaat voor (gevaar).
    if (!beste || this.vuurPijl.visible) {
      this.mensenPijl.setVisible(false);
      return;
    }
    const marge = 34;
    const mx = breedte / 2;
    const my = hoogte / 2;
    const dx = beste.x - mx;
    const dy = beste.y - my;
    const tx = dx > 0 ? (breedte - marge - mx) / dx : dx < 0 ? (marge - mx) / dx : Infinity;
    const ty = dy > 0 ? (hoogte - marge - my) / dy : dy < 0 ? (this.rijOnder + marge - my) / dy : Infinity;
    const t = Math.min(tx, ty);
    this.mensenPijl.setPosition(mx + dx * t, my + dy * t).setRotation(Math.atan2(dy, dx)).setVisible(true);
  }

  /** Snel tikken op de levensbalk opent ook het testmenu (alleen als de testmodus aan staat). */
  private maakBalkTikken(): void {
    this.balk.beeld.setInteractive();
    this.balk.beeld.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (!this.testAan) return;
      const { tikken, binnenSeconden } = instellingen.testmenu;
      const nu = this.time.now;
      this.tikken = this.tikken.filter((t) => nu - t < binnenSeconden * 1000);
      this.tikken.push(nu);
      if (this.tikken.length >= tikken) {
        this.tikken = [];
        this.wisselTestmenu();
      }
    });
  }

  private wisselTestmenu(): void {
    if (this.testmenu) this.sluitTestmenu();
    else this.openTestmenu();
  }

  /**
   * Het testmenu. Sinds 0.38.0 in groepen met tabbladen bovenaan (Tijd, Spullen, Kamp, Mensen, Zombies, Overig); het
   * menu onthoudt de laatste groep. (Van 0.34.0 tot 0.38.0 was er een tweede bladzijde.)
   */
  private openTestmenu(): void {
    if (this.spel.isOver || !this.testAan) return;
    const { tijdVersnelling, extraZombies, vuurBijnaOpProcent, heldBijnaDoodProcent, springNacht, extraMunten, extraKogels, lichamen, extraXp } = instellingen.testmenu;
    const t = teksten.testmenu;
    // Twee kolommen, zodat het menu tussen de VUUR-balk en het vakje onderin past.
    const knopBreedte = 168;
    const kolomTussen = 10;
    const breedte = 2 * knopBreedte + 3 * kolomTussen;
    const knopHoogte = 38;
    const tussen = 46;
    const k = (tekst: string, actie: () => void) => this.knop(tekst, knopBreedte, knopHoogte, 15, actie);

    // Knoppen die iets aan- of uitzetten tonen steeds wat ze bij de volgende druk doen.
    const wissel = (tekst: () => string, actie: () => void): Phaser.GameObjects.Container => {
      const knop = k(tekst(), () => {
        actie();
        this.pasIn((knop.list[1] as Phaser.GameObjects.Text).setText(tekst()));
      });
      return knop;
    };
    // Knoppen die het spel een andere kant op sturen, sluiten meteen het menu.
    const enDicht = (tekst: string, actie: () => void) =>
      k(tekst, () => {
        actie();
        this.sluitTestmenu();
      });

    // Alleen de knoppen van de groep die open gaat maken (anders blijven de andere los in beeld staan).
    const groepen: Record<TestGroep, () => Phaser.GameObjects.Container[]> = {
      tijd: () => [
        wissel(
          () => (this.spel.tijdSchaal !== tijdVersnelling ? t.tijdSnel(tijdVersnelling) : t.tijdGewoon),
          // (Terug naar de snelheid van de knop naast de pauzeknop, sinds 0.40.0.)
          () => (this.spel.tijdSchaal = this.spel.tijdSchaal !== tijdVersnelling ? tijdVersnelling : this.spel.snelheid),
        ),
        enDicht(t.nachtKlaar, () => this.spel.nachtKlaar()),
        ...springNacht.map((nummer) => enDicht(t.springNaarNacht(nummer), () => this.spel.springNaarNacht(nummer))),
        enDicht(t.springNaarDag(instellingen.overlevenden.vanafDag), () => this.spel.springNaarDag(instellingen.overlevenden.vanafDag)),
        // Sinds 0.44.0 (deel E): meteen naar 18:00 (de avond: eten en rond het vuur zitten).
        enDicht(t.naarAvond, () => this.spel.naarAvond()),
        wissel(
          () => (this.spel.bos.groeiKeer === 1 ? t.bomenSnelGroeien : t.bomenGewoonGroeien),
          () => (this.spel.bos.groeiKeer = this.spel.bos.groeiKeer === 1 ? instellingen.testmenu.groeiKeer : 1),
        ),
      ],
      spullen: () => [
        k(t.muntenErbij(extraMunten), () => this.spel.muntenErbij(extraMunten)),
        k(t.kogelsErbij(extraKogels), () => this.spel.kogelsErbij(extraKogels)),
        k(t.houtErbij(instellingen.testmenu.extraHout), () => this.spel.houtErbij(instellingen.testmenu.extraHout)),
        k(t.steenErbij(instellingen.testmenu.extraSteen), () => this.spel.steenErbij(instellingen.testmenu.extraSteen)),
        k(t.lappenErbij(instellingen.testmenu.extraLappen), () => this.spel.lappenErbij(instellingen.testmenu.extraLappen)),
        k(t.etenErbij(instellingen.testmenu.extraEten), () => this.spel.etenErbij(instellingen.testmenu.extraEten)),
        k(t.etenWeg, () => this.spel.etenWeg()),
        k(t.schrootErbij(instellingen.testmenu.extraSchroot), () => this.spel.geefSchroot()),
        k(t.xpErbij(extraXp), () => this.spel.xpErbij(extraXp)),
        enDicht(t.geefBijl, () => this.spel.geefBijl()),
        enDicht(t.geefPistool, () => this.spel.geefPistool()),
        enDicht(t.geefLantaarn, () => this.spel.geefLantaarn()),
        enDicht(t.geefRadio, () => this.spel.geefRadio()),
        // Sinds 0.50.0 (extra deel B): een schep in de voorraad (een bouwer haalt hem om te graven).
        enDicht(t.geefSchep, () => this.spel.geefSchep()),
        // Sinds 0.41.0: van elk voorwerp één (willekeurige kleur) in kist of wapenkamer, en het bord "Uitrusting".
        enDicht(t.geefVoorwerpen, () => {
          this.spel.geefVoorwerpen();
          this.toonUitrustBord();
        }),
        // Sinds 0.42.0 (draagruimte): een lichaam vol buit naast de held, om te zien wat er past en wat blijft liggen.
        enDicht(t.rijkLichaam, () => this.spel.rijkLichaam()),
        // Sinds 0.43.0 (herstellen): de hamer van de held wisselen (geen, wit, groen, blauw, paars, oranje).
        wissel(
          () => t.hamer(this.spel.held.uit.hamer ? teksten.zeldzaamheid[this.spel.held.uit.hamer] : t.geenHamer),
          () => this.spel.wisselHamer(),
        ),
        // Sinds 0.58.0: het houweel ook.
        wissel(
          () => t.houweel(this.spel.held.uit.houweel ? teksten.zeldzaamheid[this.spel.held.uit.houweel] : t.geenHamer),
          () => this.spel.wisselHouweel(),
        ),
      ],
      kamp: () => [
        enDicht(t.ommuring, () => this.spel.ommuringRondVuur()),
        enDicht(t.fakkelsErbij(instellingen.testmenu.fakkelsAantal), () => this.spel.fakkelsErbij()),
        enDicht(t.bouwTaakgebouwen, () => this.spel.bouwTaakgebouwen()),
        // Twee muurtorens (op een ommuring als er nog geen muur is) en een uitkijktoren.
        enDicht(t.bouwTorens, () => this.spel.bouwTorens()),
        enDicht(t.bouwMast, () => this.spel.bouwOmroepmast()),
        // Sinds 0.48.0 (deel H): een radiostation, meteen af.
        enDicht(t.bouwRadiostation, () => this.spel.bouwRadiostation()),
        // Sinds 0.49.0 (deel I): stenen torens, de steengroeve, je woning een niveau hoger en een weg.
        enDicht(t.torensSteen, () => {
          if (this.spel.torensSteen() === 0) this.toonMelding(teksten.bouwen.stenenTorenTik);
        }),
        enDicht(t.bouwSteengroeve, () => this.spel.bouwSteengroeve()),
        enDicht(t.kampNiveau, () => this.spel.kampNiveauHoger()),
        enDicht(t.bouwWeg, () => this.spel.bouwWeg()),
        // Sinds 0.50.0 (extra deel B): een gracht, een kanaal (een gracht naar het water) en een tunnel, meteen af.
        enDicht(t.bouwGracht, () => this.spel.bouwGracht()),
        enDicht(t.bouwKanaal, () => {
          if (this.spel.bouwKanaal() === 0) this.toonMelding(t.geenWater);
        }),
        enDicht(t.bouwTunnel, () => {
          if (this.spel.bouwTunnel() === 0) this.toonMelding(t.geenTunnel);
        }),
        // Sinds 0.51.0 (extra deel C): volle munitiekisten bij de muur (eerst een ommuring als die er niet is), en fakkels
        // in de bomen het dichtst bij het vuur.
        enDicht(t.munitiekisten, () => this.spel.munitiekisten()),
        enDicht(t.boomFakkels, () => {
          if (this.spel.boomFakkels() === 0) this.toonMelding(t.geenBomen);
        }),
        // Sinds 0.53.0 (deel J): vallen in een kring rond het vuur (meteen af), en alle vallen vol (overdag: meteen leeg
        // te maken, zoals na een nacht).
        enDicht(t.bouwVallen, () => this.spel.bouwVallen()),
        enDicht(t.vallenVol, () => this.spel.vallenVol()),
        // Alle bouwwerken op de helft van hun leven, om herstellen te testen.
        enDicht(t.allesBeschadigen, () => this.spel.herstellen.allesBeschadigen()),
        // Sinds 0.43.0: de bessenstruiken (alle weer vol; de held naar de dichtstbijzijnde).
        enDicht(t.struikenVol, () => this.spel.bessen.allesVol()),
        enDicht(t.keukenErbij, () => this.spel.keukenErbij()),
        enDicht(t.naarStruik, () => this.spel.naarStruik()),
        k(t.vuurBijnaOp, () => this.spel.vuurBijnaOp(vuurBijnaOpProcent)),
        wissel(
          () => (this.spel.bouw.directBouwen ? t.gewoonBouwen : t.directBouwen),
          () => (this.spel.bouw.directBouwen = !this.spel.bouw.directBouwen),
        ),
        wissel(
          () => (this.spel.bos.directHakken ? t.gewoonHakken : t.directHakken),
          () => (this.spel.bos.directHakken = !this.spel.bos.directHakken),
        ),
      ],
      mensen: () => [
        k(t.overlevendenErbij, () => {
          if (!this.spel.overlevendenErbij()) this.toonMelding(t.geenPlek);
        }),
        enDicht(t.maakVerkenners, () => this.spel.maakVerkenners()),
        enDicht(t.meldVerkenners, () => {
          if (this.spel.meldVerkenners() === 0) this.toonMelding(t.geenGroep);
        }),
        // Sinds 0.47.0: een commandeur loopt naar het vuur (zo nodig met een lege tent erbij, om hem te rekruteren).
        enDicht(t.stuurCommandeur, () => {
          if (!this.spel.stuurCommandeur()) this.toonMelding(t.geenPlek);
        }),
        // Sinds 0.48.0 (deel H): de handelaar komt nu naar het vuur (alleen overdag).
        enDicht(t.stuurHandelaar, () => {
          if (!this.spel.stuurHandelaar()) this.toonMelding(t.alleenOverdag);
        }),
        k(t.heldBijnaDood, () => this.spel.heldBijnaDood(heldBijnaDoodProcent)),
        // De held naar de bocht van de rivier.
        enDicht(t.naarRivier, () => this.spel.naarRivier()),
        // Sinds 0.46.0: de held naar een verre plek op de grote kaart (elke keer de volgende, de laatste is weer het vuur).
        enDicht(t.naarVerPlek, () => this.spel.naarVerPlek()),
      ],
      zombies: () => [
        k(t.zombiesErbij(extraZombies), () => this.spel.extraZombies(extraZombies)),
        enDicht(t.zwareTest(instellingen.testmenu.zwareTest), () => this.spel.extraZombies(instellingen.testmenu.zwareTest, true)),
        ...(
          [
            ['renner', t.stuurRenner],
            ['kolos', t.stuurKolos],
            ['baas', t.stuurBaas],
          ] as const
        ).map(([soort, tekst]) => enDicht(tekst, () => this.spel.stuurSoort(soort))),
        enDicht(t.afleiding, () => this.spel.stuurAfleiding()),
        k(t.toonNachtplan, () => this.toonNachtplan()),
        enDicht(t.verschijnplekken, () => this.spel.toonVerschijnplekken()),
        wissel(
          () => (this.spel.zombieSchade ? t.zombieSchadeUit : t.zombieSchadeAan),
          () => (this.spel.zombieSchade = !this.spel.zombieSchade),
        ),
        // Toont hoe het nu staat (zoals "Taal" op het pauzebord).
        wissel(
          () => (this.pijltjesAlleenGemeld ? t.pijltjesGemeld : t.pijltjesAlle),
          () => (this.pijltjesAlleenGemeld = !this.pijltjesAlleenGemeld),
        ),
        enDicht(t.lichamen(lichamen), () => {
          if (!this.spel.lichamenNeerleggen(lichamen)) this.toonMelding(t.alleenOverdag);
        }),
      ],
      overig: () => [
        // De tutorial (sinds 0.45.0): vanaf het begin, of de stap die er staat overslaan (alle meldingen snel zien).
        enDicht(t.startTutorial, () => this.spel.startTutorial()),
        enDicht(t.tutorialVolgende, () => this.spel.tutorialVolgende()),
        enDicht(t.alleGloeden, () => this.toonAlleGloeden()),
        enDicht(t.haalbaarheid, () => this.startHaalbaarheid()),
        // Het opgeslagen spel weg (bij het volgende bewaren komt er weer een).
        enDicht(t.opslagWissen, () => {
          wisOpslag();
          this.toonMelding(teksten.start.gewist);
        }),
        k(t.testmodusUit, () => this.testmodusUit()),
      ],
    };
    const knoppen = [...groepen[this.testGroep](), k(t.sluiten, () => this.sluitTestmenu())];
    // De tabbladen bovenaan: zes even brede knopjes.
    const tabBreedte = (breedte - 16 - 5 * 3) / 6;
    const tabs = TEST_GROEPEN.map((groep, i) => {
      const tab = this.knop(t.groepen[i], tabBreedte, 30, 13, () => {
        this.testGroep = groep;
        bewaar('testGroep', groep);
        this.sluitTestmenu();
        this.openTestmenu();
      });
      if (groep !== this.testGroep) tab.setAlpha(0.5);
      return tab;
    });
    const rijen = Math.ceil(knoppen.length / 2);
    const TABS = 38;
    const hoogte = 52 + TABS + tussen * rijen;
    const kop = this.tekst(t.kop, letters.stencil, 15, palet.oudPapier.hex);
    const plank = uiterlijk.bord(this, breedte, hoogte, kop);
    const boven = -hoogte / 2;
    kop.setY(boven + 22);
    // Van boven naar beneden: eerst de linkerkolom vol, dan de rechter.
    knoppen.forEach((knop, i) => {
      const kolom = Math.floor(i / rijen);
      knop.setPosition((kolom === 0 ? -1 : 1) * (knopBreedte + kolomTussen) / 2, boven + 64 + TABS + (i % rijen) * tussen);
    });
    tabs.forEach((tab, i) => tab.setPosition(-breedte / 2 + 8 + tabBreedte / 2 + i * (tabBreedte + 3), boven + 58));

    this.testmenuHoogte = hoogte;
    this.testmenuBreedte = breedte;
    this.testmenu = this.add.container(0, 0, [plank, ...tabs, ...knoppen]).setDepth(90);
    this.schik();
  }

  private sluitTestmenu(): void {
    this.testmenu?.destroy();
    this.testmenu = null;
  }

  /** Testmenu (sinds 0.34.0): het plan van de nachtplanner voor (de komende) nacht, als korte melding. */
  private toonNachtplan(): void {
    const s = this.spel;
    const plan = s.zorgVoorPlan(s.fase === 'nacht' ? s.nacht : s.nacht + 1);
    const t = teksten.testmenu;
    const groot = plan.groepen.find((g) => !g.sluip);
    const sluip = plan.groepen.find((g) => g.sluip);
    let tekst = t.nachtplan(plan.nacht, teksten.kanten.uit[plan.hoofd], groot?.aantal ?? 0);
    if (sluip) tekst += '\n' + t.nachtplanAfleiding(sluip.aantal, teksten.kanten.uit[sluip.kant]);
    this.toonMelding(tekst);
  }

  /** "Testmodus uit": menu en TEST-knop weg, testinstellingen terug naar gewoon. */
  private testmodusUit(): void {
    zetTestmodusUit();
    this.testAan = false;
    this.sluitTestmenu();
    this.testKnop?.destroy();
    this.testKnop = null;
    this.meter?.destroy();
    this.meter = null;
    this.spel.tijdSchaal = this.spel.snelheid;
    this.spel.zombieSchade = true;
    this.spel.bos.groeiKeer = 1;
  }

  // ---------------------------------------------------------------- pijltjes

  /** Een pijltje aan de schermrand voor elke zombie buiten beeld. */
  private tekenPijltjes(): void {
    const { breedte, hoogte } = scherm;
    const { marge, maxAfstand } = instellingen.pijltjes;
    const beeld = this.spel.cameras.main.worldView;
    const links = marge;
    const rechts = breedte - marge;
    const boven = this.rijOnder + marge;
    const onder = hoogte - marge;
    const mx = breedte / 2;
    const my = hoogte / 2;
    // De TEST-knop linksonder: daar mogen geen pijltjes overheen vallen.
    const knop = this.testKnop ? this.testKnop.getBounds() : null;
    let n = 0;
    // Gemelde zombies (sinds 0.31.0): een grote groene pijl aan de rand, en in beeld een tekentje erboven.
    let gemeld = 0;
    let tekens = 0;
    const { maxTekens } = instellingen.wachter;
    const alleenGemeld = this.pijltjesAlleenGemeld;
    // Sinds 0.38.0: met "alleen gemeld" ook een pijltje naar een zombie bij een bewaker op de muur.
    const wachters = this.muurWachters;
    wachters.length = 0;
    if (alleenGemeld) for (const o of this.spel.overlevenden.lijst) if (o.opMuur && o.leven > 0 && !o.slaapt) wachters.push(o);
    const bij2 = instellingen.pijltjes.bijBewaker ** 2;

    for (const z of this.spel.zombies.lijst) {
      if (!z.actief || (alleenGemeld && !z.gemeld && !wachters.some((o) => (o.x - z.x) ** 2 + (o.y - z.y) ** 2 < bij2))) continue;
      // Op het scherm (rekening houdend met hoe ver de speler heeft gezoomd).
      const sx = (z.x - beeld.x) * this.spel.zoom;
      const sy = (z.y - beeld.y) * this.spel.zoom;
      // (Sinds 0.37.0 met zijn eigen maat: van de baas zie je al een stuk als zijn midden nog buiten beeld is.)
      const rand = z.straal * this.spel.zoom;
      if (sx > -rand && sx < breedte + rand && sy > -rand && sy < hoogte + rand) {
        if (z.gemeld && tekens < maxTekens && sy > this.rijOnder) {
          const teken = (this.meldTekens[tekens] ??= uiterlijk.meldTeken(this).setDepth(30));
          teken.setPosition(sx, sy - (z.straal + 6) * this.spel.zoom).setVisible(true);
          tekens++;
        }
        continue;
      }

      const dx = sx - mx;
      const dy = sy - my;
      const tx = dx > 0 ? (rechts - mx) / dx : dx < 0 ? (links - mx) / dx : Infinity;
      const ty = dy > 0 ? (onder - my) / dy : dy < 0 ? (boven - my) / dy : Infinity;
      const t = Math.min(tx, ty);
      let px = mx + dx * t;
      let py = my + dy * t;
      if (knop && px < knop.right + marge && py > knop.top - marge) {
        // Langs de onderrand: rechts naast de knop. Langs de linkerrand: boven de knop.
        if (ty <= tx) px = knop.right + marge + 4;
        else py = knop.top - marge - 4;
      }

      let pijl: Phaser.GameObjects.Image;
      if (z.gemeld) {
        pijl = this.meldPijlen[gemeld] ??= uiterlijk.meldPijl(this).setDepth(30.5);
        gemeld++;
      } else {
        pijl = this.pijltjes[n] ??= uiterlijk.pijltje(this).setDepth(30);
        n++;
      }

      // Hoe dichterbij, hoe duidelijker.
      const buiten = Math.max(-sx, sx - breedte, -sy, sy - hoogte, 0);
      const alpha = 1 - Phaser.Math.Clamp(buiten / maxAfstand, 0, 1) * 0.65;
      // (Een gemelde zombie altijd duidelijk.)
      pijl.setPosition(px, py).setRotation(Math.atan2(dy, dx)).setAlpha(z.gemeld ? 1 : alpha).setVisible(true);
    }
    for (let i = n; i < this.pijltjes.length; i++) this.pijltjes[i].setVisible(false);
    for (let i = gemeld; i < this.meldPijlen.length; i++) this.meldPijlen[i].setVisible(false);
    for (let i = tekens; i < this.meldTekens.length; i++) this.meldTekens[i].setVisible(false);
  }

  // ---------------------------------------------------------------- schikken

  /** Plaatst alles opnieuw voor de huidige schermmaat. */
  private schik(): void {
    const { breedte, hoogte, scherpte, veiligBoven, veiligOnder } = scherm;
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setOrigin(0, 0);
    camera.setZoom(scherpte);
    camera.setScroll(0, 0);
    // Teksten op hele schermpixels, anders zijn ze wazig (bij een even scherm staat het midden op een halve pixel).
    camera.roundPixels = true;

    // De bovenkant (sinds 0.12.1), zo rustig mogelijk:
    // - bovenste regel: links dag of nacht met de klok eronder, rechts de pauzeknop;
    // - daaronder één rij compacte vakjes met de voorraden (over de hele breedte);
    // - daaronder de vuurbalk, alleen als het vuur schade heeft of wordt aangevallen.
    const rand = 10;
    const boven = veiligBoven + 6;
    this.nachtTekst.setPosition(rand + 4, boven + 11);
    this.klokTekst.setPosition(rand + 4, boven + 29);
    this.pauzeKnop.setPosition(breedte - 12 - 21, boven + BOVEN_REGEL / 2);
    this.snelKnop.setPosition(breedte - 12 - 42 - 10 - 25, boven + BOVEN_REGEL / 2);
    this.voorraden.schik(boven + BOVEN_REGEL, breedte, rand);
    const balkSchaal = Math.min(1, (breedte - 2 * rand) / BALK_BREEDTE);
    this.balk.beeld.setPosition(breedte / 2, this.voorraden.onder + VUUR_REGEL / 2 + 2).setScale(balkSchaal);
    this.rijOnder = this.voorraden.onder + VUUR_REGEL;

    this.titel.setPosition(breedte / 2, Math.max(this.rijOnder + 16, hoogte * 0.12));
    this.ondertitel.setPosition(breedte / 2, this.titel.y + this.titel.height + 4);

    for (const laag of [this.overLaag, this.zonLaag]) {
      laag.setSize(breedte, hoogte);
      laag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    }
    this.overBord.setPosition(breedte / 2, hoogte / 2);
    if (this.overBord.visible) this.overBord.setScale(this.bordSchaal());
    this.zonBord.setPosition(breedte / 2, hoogte / 2);
    if (this.zonBord.visible) this.zonBord.setScale(this.bordSchaal());

    if (this.testmenu) {
      // Tussen de rij onder de VUUR-balk (met het xp-balkje en de dagklok) en het vakje onderin.
      const boven = this.rijOnder + 34;
      const onder = hoogte - veiligOnder - 10 - instellingen.vakjes.maat - 8;
      const ruimte = Math.max(100, onder - boven);
      const schaal = Math.min(1, (breedte - 12) / this.testmenuBreedte, ruimte / this.testmenuHoogte);
      this.testmenu.setScale(schaal).setPosition(breedte / 2, boven + ruimte / 2);
    }
    // TEST-knop linksonder, groot genoeg voor een duim.
    this.testKnop?.setPosition(10 + 38, hoogte - veiligOnder - 10 - 23);
    this.zetMeterNeer();
    // Overdag: de knoppen boven de rij van de TEST-knop.
    this.dagKnoppen.setPosition(breedte / 2, hoogte - veiligOnder - 92).setScale(Math.min(1, (breedte - 20) / DAG_RIJ));
    this.schikBouwen();
    // Het vakje rechtsonder (iets van de rand af, dicht bij je duim), op de rij van de TEST-knop (die staat links).
    const { maat, vanRechts } = instellingen.vakjes;
    this.laatVakjeLos();
    this.vakje.beeld.setPosition(breedte - vanRechts - maat / 2, hoogte - veiligOnder - 10 - maat / 2);
    // De lantaarn links ervan, onderaan gelijk (sinds 0.30.0).
    const lm = instellingen.vakjes.lantaarnMaat;
    this.lantaarnVak.beeld.setPosition(this.vakje.beeld.x - maat / 2 - instellingen.vakjes.tussen - lm / 2, hoogte - veiligOnder - 10 - lm / 2);
    // "Laat vallen": rechts, boven de rij knoppen onderin (daar zit niets anders).
    this.valKnop.setPosition(breedte - vanRechts - 52, hoogte - veiligOnder - 92 - 26 - 10 - 22);
    this.plaatsDagVondst();
    this.verzamelBord?.setPosition(breedte / 2, hoogte / 2).setScale(this.verzamelSchaal());
    this.heldLaag?.setSize(breedte, hoogte);
    this.heldLaag?.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.heldBord?.setPosition(breedte / 2, hoogte / 2).setScale(this.bordSchaal());
    if (this.versieBordje.visible) {
      this.plaatsVersieBordje();
      this.versieBordje.setScale(this.bordSchaal());
    }
    this.melding.setPosition(breedte / 2, this.meldingY(this.meldingHoogte));
    this.plaatsTutorial();
    this.pauzeLaag.setSize(breedte, hoogte);
    this.pauzeLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.pauzeBord.setPosition(breedte / 2, hoogte / 2);
    if (this.gepauzeerd) this.pauzeBord.setScale(this.pauzeSchaal());
    this.pauzeVraag?.setPosition(breedte / 2, hoogte / 2).setScale(this.bordSchaal());
    this.schikFeedback();
    // "Wat is er nieuw" opnieuw opbouwen in de nieuwe maat (sinds 0.24.2).
    if (this.nieuwsBord) {
      this.sluitNieuws();
      this.openNieuws();
    }
    // Na een maatverandering opnieuw meten.
    if (this.meetBlok) this.toonMeetBlok();
    // Net boven het midden, zodat je het vuur (midden in beeld) nog ziet.
    this.aftelBord.setPosition(breedte / 2, hoogte / 2 - 95);

    const dwars = isDwars(this.game);
    this.dwars = dwars;
    this.dwarsLaag.setSize(breedte, hoogte).setVisible(dwars);
    this.dwarsLaag.input?.hitArea.setTo(0, 0, breedte, hoogte);
    this.dwarsBord.setPosition(breedte / 2, hoogte / 2).setVisible(dwars);
    this.dwarsBord.setScale(Math.min(1, (breedte - 32) / 340, (hoogte - 32) / 120));
    if (dwars) this.joystick.loslaten();
  }
}

/** Laat het laadscherm uit index.html rustig verdwijnen. */
function verbergLaadscherm(): void {
  const laden = document.getElementById('laden');
  if (!laden) return;
  laden.classList.add('weg');
  window.setTimeout(() => laden.remove(), 700);
}
