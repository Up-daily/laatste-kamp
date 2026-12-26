// ============================================================================
//  ALLE SPELWAARDEN VAN LAATSTE KAMP
//  Pas hier gerust getallen aan. Verander alleen de getallen, niet de namen.
//  De nachten staan in een lijst: de eerste regel is nacht 1.
//  Wapens staan in src/config/wapens.ts. De zombiesoorten staan hieronder bij "zombieSoorten" (sinds 0.37.0).
//
//  Nog niet alles wordt al gebruikt (muren, torens en upgrades komen later).
//  Die waarden staan er al, zodat alles vanaf het begin op één plek staat.
// ============================================================================

import type { WapenNaam } from './wapens';
import type { ZombieNaam } from './zombies';
import type { GeluidNaam } from '../systemen/geluidMaker';

/** Eén soort in de golf van een nacht. */
export interface GolfDeel {
  soort: ZombieNaam;
  /** Verhouding tussen de soorten in deze golf (bijvoorbeeld 3 lopers op 1 renner: 3 en 1). */
  deel: number;
  leven: number;
  snelheid: number;
  munten: number;
}

/**
 * De eigenschappen van een zombiesoort (sinds 0.37.0, deel E): één regel per soort in instellingen.zombieSoorten.
 * Leven en snelheid zijn een factor op de loper van die nacht (zie "nachten"); de rest geldt in elke nacht.
 */
export interface ZombieWaarden {
  leven: number;
  snelheid: number;
  schade: number;
  muurSchade: number;
  klappenPerSeconde: number;
  munten: number;
  maat: number;
  lichtLokt: boolean;
  vanafNacht: number;
  deel: number;
  groei: number;
  maxDeel: number;
}

/** Eén nacht. */
export interface Nacht {
  duurSeconden: number;
  aantal: number;
  golf: readonly GolfDeel[];
}

/**
 * Balans voor testers (sinds 0.38.0): het spel is voor nu flink makkelijker, zodat testers plezier houden. De echte balans
 * komt later; zet deze getallen dan terug (de waarden van 0.37.0 staan erachter).
 */
const balans = {
  zombiesPerNacht: 0.6, //  zoveel keer het aantal zombies per nacht uit "nachten" (0.6 = 40% minder; was 1)
  alarmZombies: 4, //       verborgen: zoveel zombies lokt de sirene van de omroepmast extra (was 10)
  baasLeven: 10, //         de baas heeft zoveel keer het leven van een loper van die nacht (was 20)
  rennersVanafNacht: 7, //  renners komen vanaf deze nacht (was 5)
  kolossenVanafNacht: 9, // kolossen komen vanaf deze nacht (was 7)
  // Sinds 0.43.0 (deel D): zoveel keer de schade per klap aan bouwwerken (zombieSoorten.muurSchade: loper 5, renner 3,
  // kolos 20, baas 100). Met 1,6 houdt een houten muur (100 leven) het tegen lopers ongeveer even lang als in 0.39
  // (12 klappen); zet op 1 voor precies de getallen per soort.
  gebouwSchade: 1.6,
};

/**
 * Leven van bouwwerken (sinds 0.43.0, deel D): alles op één plek. Een poort: per deur (een poort heeft er twee). De
 * proviandhut telt als houten hut. Zombies slaan op muren, poorten, torens, bruggen, munitiekisten en losse fakkels, en
 * sinds 0.54.0 ook op de andere gebouwen, als die op hun weg naar het vuur staan (gebouwAanval.ts). Nooit op je eigen
 * tent, je woning en de proviandkist. De stenen toren komt in deel I.
 */
export const gebouwLeven = {
  fakkel: 10,
  tent: 40,
  proviand: 40,
  opslag: 60,
  omroepmast: 80,
  hut: 80,
  radiostation: 100, // sinds 0.48.0 (deel H): zoals de werkgebouwen
  muur: 100,
  brug: 100,
  uitkijktoren: 100,
  houthakkershut: 100,
  werkplaats: 100,
  verzamelpost: 100,
  poort: 120,
  barak: 120,
  muurtoren: 150,
  wapenkamer: 150,
  stenenMuur: 250,
  stenenToren: 300,
  // Sinds 0.44.0 (deel E): de keuken (de uitgebouwde proviandhut). Niet in de lijst van Mike: zoals de werkgebouwen.
  keuken: 100,
  // Sinds 0.49.0 (deel I): de steengroeve (zoals de werkgebouwen), je eigen woning en een stuk weg (zombies slaan geen
  // weg en geen woning; het leven is er voor de regels van bouwen en herstellen).
  steengroeve: 100,
  woning: 150,
  straat: 40,
  // Sinds 0.50.0 (extra deel B): een gracht en een tunnel (zombies slaan ze niet kapot; zoals een weg).
  gracht: 40,
  tunnel: 40,
  // Sinds 0.51.0 (extra deel C): de munitiekist (zombies slaan hem kapot, zoals een losse fakkel; dan zijn de kogels weg).
  munitiekist: 40,
  // Sinds 0.53.0 (deel J): de val (zombies slaan hem niet kapot; ze vallen erin).
  val: 40,
} as const;

export const instellingen = {
  /** Balans voor testers: zie hierboven. Alles wat het spel makkelijker maakt, staat op deze ene plek. */
  balans,

  /** De speelkaart. Afstanden zijn in beeldpunten. */
  kaart: {
    vakjeGrootte: 64, //  grootte van één vakje in het raster (voor muren en torens)
    vakjesBreed: 120, //  aantal vakjes in de breedte (sinds 0.46.0 120 x 120 = 7680 x 7680 beeldpunten; was 64 x 64)
    vakjesHoog: 120, //   aantal vakjes in de hoogte
  },

  /** Het bos op de kaart (stap K6). Waar het bos staat, staat in src/config/kaart.ts. */
  bos: {
    bomenPerVakje: [1, 2] as const, // zoveel bomen per bosvakje (kleinste, grootste)
    kruinStraal: [20, 29] as const, // hoe groot een boomkruin is (kleinste, grootste); held en zombies lopen eronder door
    stamDuw: 9, //                     wie vlakbij de stam komt, wordt tot zo ver van het midden opzij geduwd (een klein duwtje)
    verstoptDeel: 0.8,
    /** Hakken (stap K7): met de bijl in de hand, overdag, vlak bij een boom. Een slag duurt zo lang als een slag van de bijl. */
    hakBereik: 30, //                  zo dicht moet de held bij de stam staan (midden tot midden)
    hakSlagen: 8, //                   na zoveel slagen valt de boom om (sinds 0.9.0, eerst 4: anders te veel hout)
    stammen: [3, 4] as const, //       zoveel stammen blijven er liggen (kleinste, grootste)
    zombieVoorrang: 120, //            staat er een zombie zo dichtbij, dan hakt de held niet (de zombie gaat voor)
    /** Teruggroeien: alleen op plekken waar in de begin-kaart een boom stond, en alleen als er nog bomen in de buurt staan. */
    buurAfstand: 150, //               "in de buurt": binnen zoveel beeldpunten (een helemaal gekapt groepje groeit nooit terug)
    teruggroeiSeconden: 300, //        zo lang duurt het voor er een jonge boom verschijnt (speeltijd, dag en nacht)
    opgroeiSeconden: 240, //           en zo lang groeit die jonge boom tot hij volgroeid is (pas dan kun je hem hakken)
    jongeBoom: 0.2, //                 zo groot begint een jonge boom (1 = volgroeid) //              een zombie is verstopt als hij binnen dit deel van een kruin staat (0.8 = 80% van de straal)
  },

  /** Waar je mee begint. */
  start: {
    munten: 20,
    kogels: 60, // genoeg voor nacht 1 met wat missers (12 zombies x 2 kogels)
  },

  /** Het scherm. */
  scherm: {
    /**
     * Hoe scherp het beeld maximaal is (x schermpixels). Sinds 0.57.0 is dat 2,5 in plaats van 3: op een telefoon zie je
     * dat niet, en de grafische chip heeft bijna een derde minder te schilderen.
     */
    maxScherpte: 2.5,
    /** Zo scherp met "Batterij sparen" aan (sinds 0.57.0): ruim de helft minder beeldpunten dan met 3, amper te zien. */
    spaarScherpte: 2,
    /** Bij draaien: zo lang moet de nieuwe maat stil blijven staan voor we opnieuw tekenen. */
    draaiWachtSeconden: 0.25,
    /** Bij draaien: langer dan dit wachten we nooit op de nieuwe maat. */
    draaiMaxWachtSeconden: 1,
    /** Bij draaien: zo lang duurt het vervagen van het donkere scherm. */
    draaiVervaagSeconden: 0.25,
  },

  /** De titel bij het starten. */
  titel: {
    zichtbaarSeconden: 3, // zo lang staat de titel er helemaal
    vervaagSeconden: 1.5, // zo lang duurt het vervagen
  },

  /** De zwevende joystick. Maten in beeldpunten op het scherm. */
  joystick: {
    straal: 56, //           hoe ver je duim mag bewegen voor volle snelheid
    dodeZone: 0.12, //       zo'n klein stukje (deel van de straal) telt nog niet als lopen
  },

  /**
   * Zuinig met batterij en warmte (harde eis). Zie src/systemen/zuinig.ts.
   * - 60 beelden per seconde (sinds 0.8.1; daarvoor 30): de camera schuift mee met de held, en bij 30 beelden zag je
   *   dat schokken. 60 is wat de meeste schermen doen; telefoons met 90 of 120 Hz zouden anders 1,5 à 2 keer zoveel
   *   werk doen. De beelden worden gelijkmatig verdeeld (zie zuinig.ts).
   * - In rust (pauze, borden, game over): 5 beelden per seconde. Na een aanraking even vlot, zodat knoppen meteen reageren.
   * - Rekenbudget: zoveel ms rekenwerk per beeld, gemiddeld, gemeten op de testcomputer. Een telefoon is ongeveer
   *   3 à 4 keer trager, dus 2,5 ms hier is daar 8 à 10 ms: dat laat in een beeld van 16,7 ms (60 per seconde) ruimte
   *   over voor de browser en de grafische chip. Pieken mogen op de testcomputer niet boven het dubbele komen.
   *   De snelheidsmeter (testmodus) kleurt rood als het daarboven komt.
   */
  zuinig: {
    beeldenPerSeconde: 60,
    spaarBeelden: 30, //      zoveel met "Batterij sparen" aan (sinds 0.57.0, op een telefoon standaard)
    stapSeconden: 0.05, //    langer dan dit duurt één stap van de spelregels nooit (2x snelheid bij 30 beelden: 2 stappen)
    maxStappen: 4, //         ...en hooguit zoveel stappen per beeld (het versnellen in het testmenu)
    rustBeelden: 5,
    wakkerNaAanraken: 1.5, // seconden
    rekenBudgetMs: 2.5,
    // De grond op één vel (sinds 0.57.0, zie src/uiterlijk/grondvel.ts). In gewone schermpunten.
    grondRand: 64, //         zoveel is het vel aan elke kant groter dan het scherm (groter: minder vaak opnieuw, meer geheugen)
    grondSpeling: 12, //      komt het beeld zo dicht bij de rand van het vel, dan komt er een nieuw vel
    lichtVerversingen: 30, // zoveel keer per seconde wordt het donkere vel met de lichten 's nachts opnieuw getekend
  },

  /**
   * Het warmtebudget (sinds 0.57.0): zoveel mag het spel hooguit doen, anders wordt een telefoon heet en loopt de batterij
   * snel leeg. Gemeten met `npm run telefoon` in een vol kamp, op een iPhone-scherm (390 x 844) met "Batterij sparen" aan
   * (30 beelden per seconde, scherpte 2) en een processor die 4 keer trager is. Zie docs/WERKAFSPRAKEN.md, punt 8.
   * - lagen: hoe vaak de grafische chip het hele scherm per beeld beschildert (gemiddeld);
   * - miljoenPunten: beeldpunten x lagen x beelden per seconde, in miljoenen;
   * - rekenMs: zoveel milliseconden per seconde is de processor hooguit aan het rekenen (op 2x snelheid twee keer zoveel).
   * De grenzen liggen net boven wat 0.57.0 doet: overdag 1,8 tot 2,2 lagen en 70 tot 90 miljoen beeldpunten (in het
   * dichtste bos 2,7 en 108), 's nachts met 200 zombies 3,6 lagen en 140 miljoen. (In 0.56.0 was het ruim 1000 miljoen: 6
   * tot 7 lagen, scherpte 3, 60 beelden.)
   */
  warmte: {
    dag: { lagen: 3, miljoenPunten: 120, rekenMs: 180 },
    nacht: { lagen: 3.9, miljoenPunten: 155, rekenMs: 280 },
  },

  /**
   * Geheugen (sinds 0.32.1, na de crash op de iPhone). Safari op de iPhone heeft harde grenzen:
   * - één plaatje (canvas) mag hooguit 4096 x 4096 beeldpunten zijn (16,7 miljoen), anders blijft het leeg;
   * - gebruikt de pagina te veel geheugen, dan stopt Safari hem ("Er heeft zich herhaaldelijk een probleem
   *   voorgedaan"). Plaatjes kosten het meest: breedte x hoogte x 4 bytes, en met de grafische chip vaak nog eens
   *   zoveel als kopie daar.
   * Daarom blijft elk plaatje binnen maxZijde en maxBeeldpunten, het geschilderde landschap binnen landschapMB (anders
   * wordt het iets minder scherp, nooit minder dan minLandschapScherpte), en alles samen binnen totaalMB. De
   * snelheidsmeter in testmodus toont het geheugen (rood daarboven) en een test bewaakt het
   * (tests/geheugen-0321.test.ts). Zie src/systemen/geheugen.ts.
   */
  geheugen: {
    maxZijde: 4096, //              beeldpunten: zo breed of hoog mag één plaatje hooguit zijn
    maxBeeldpunten: 16_777_216, //  zoveel beeldpunten mag één plaatje hooguit hebben (Safari op de iPhone)
    landschapMB: 48, //             het geschilderde landschap samen hooguit zoveel MB (anders iets minder scherp)
    minLandschapScherpte: 0.5, //   minder scherp dan dit wordt het landschap nooit
    totaalMB: 120, //               alle plaatjes samen (werkgeheugen) hooguit zoveel MB; daarboven kleurt de meter rood
  },

  /** De camera. */
  camera: {
    /** Hoe snel de camera de held bijhoudt: 1 = meteen, kleiner = meer na-ijlen. */
    naIjlen: 0.12,
    /** Is de held dood, dan schuift de camera in zoveel seconden rustig naar het kampvuur. */
    naarVuurSeconden: 1.2,
    /**
     * Zoomen door met twee vingers te knijpen (geen knoppen). 1 = gewone maat, kleiner = verder weg (meer overzicht).
     * De HUD zoomt niet mee.
     */
    zoom: { start: 0.75, kleinste: 0.5, grootste: 1.3 },
  },

  /** De held. Zijn wapen staat in src/config/wapens.ts. */
  held: {
    wapen: 'pistool' as WapenNaam, // waar hij mee begint
    leven: 100,
    snelheid: 160, //             maximale loopsnelheid, beeldpunten per seconde
    straal: 14, //                hoe groot de held is bij botsen
    draaiSnelheid: 12, //         hoe snel hij omdraait naar zijn looprichting (hoger = sneller)
    startAfstand: 80, //          hoe ver naast het kampvuur hij begint
    terugkomenNaSeconden: 5, //   wachttijd na doodgaan
    richtHoek: 0.35, //           hij schiet pas als hij zo goed als naar zijn doel kijkt (hoek, 0.35 = 20 graden)
    oplichtSeconden: 0.15, //     zo lang licht de held op (roest) als een zombie hem slaat
    herstelNaSeconden: 3, //      zo lang niet geslagen, dan vult zijn leven vanzelf langzaam aan
    herstelPerSeconde: 2, //      zoveel leven per seconde (van bijna dood tot vol: ongeveer 50 seconden)
    reserve: 'mes' as WapenNaam, // zijn kogels op? dan pakt hij vanzelf dit wapen
    maxKogels: 100, //           zoveel kogels draagt hij hooguit (later meer met een kogelriem of verbetering); de rest blijft in het lichaam
    /**
     * Zijn spullen aan het begin (de rij boven het vakje onderin). Wat hij vindt, komt erachter:
     * de hakbijl zit gegarandeerd in het eerste lichaam dat je loot op dag `bijlOpDag` (sinds 0.9.0; eerst meteen).
     */
    spullen: ['pistool', 'mes'] as readonly WapenNaam[],
    bijlOpDag: 1, //             de hakbijl zit in het eerste lichaam dat je op deze dag (of later) loot (sinds 0.24.0 dag 1; was 3)
    tweedeBijlNaDagen: 1, //     sinds 0.21.0: zoveel dagen later zit er gegarandeerd nog een hakbijl in een lichaam
  },

  /**
   * Ervaringspunten (XP, stap K4). Elke verslagen zombie geeft punten; bij genoeg punten krijg je een verbeterpunt.
   * Punten en verbeteringen blijven als de held doodgaat; bij game over gaan ze (voorlopig) terug naar nul.
   */
  ervaring: {
    perZombie: 10, //              XP per verslagen zombie
    eersteVerbeterpunt: 50, //     zoveel XP voor het eerste verbeterpunt
    erbijPerVerbeterpunt: 25, //   elk volgend verbeterpunt kost zoveel XP meer (50, 75, 100, ...)
    /** Wat je met een verbeterpunt kunt verbeteren. Elk niveau kost 1 verbeterpunt. */
    leven: { niveaus: 5, perNiveau: 20 }, //      +20 leven per niveau
    snelheid: { niveaus: 5, perNiveau: 0.08 }, // +8% loopsnelheid per niveau
    dragen: { basis: 2, niveaus: 3, perNiveau: 1 }, // 2 stammen (of blokken steen) tegelijk, +1 per niveau
  },

  /**
   * Dragen (K8): stammen oppakken. Niet vanzelf tijdens het hakken: de held staat stil bij een stam en er loopt
   * een balkje vol (iets sneller dan looten). Hoeveel hij tegelijk draagt: ervaring.dragen.
   */
  dragen: {
    oppakSeconden: 0.6, //  zo lang duurt één stam oppakken (looten: 3; sinds 0.21.0, daarvoor 1,2 en eerst 2)
    oppakBereik: 28, //   zo dicht moet hij bij de stam staan (midden tot midden)
    samenBereik: 48, //   (sinds 0.58.0) is het balkje vol, dan pakt hij in één keer ook de stammen die hier zo dicht bij liggen, zoveel als hij kan dragen
    houtPerStam: 1, //    één stam is zoveel hout (balans in het plan: 1 stam = 1 hout)
  },

  /**
   * Bouwen (K9 en K10): bouwtekeningen op het raster (vakjes van kaart.vakjeGrootte), binnen de bouwgrens.
   * De held brengt hout; het bouwwerk wordt stap voor stap echt.
   */
  bouwen: {
    zoom: 0.45, //            in de bouwstand zo ver uitgezoomd (de hele bouwgrens in beeld), rond het vuur...
    kleinsteZoom: 0.3, //     ...sinds 0.46.0 verder als de bouwgrens anders niet in beeld past, maar nooit verder dan dit
    zoomRand: 96, //          (met zoveel ruimte rond de bouwgrens)
    legBereik: 40, //         zo dicht bij een bouwtekening (of de opslag) legt de held vanzelf hout neer
    legSeconden: 0.3, //      zo lang duurt één stam neerleggen
    boomAfstand: 14, //       zo dicht mag een bouwwerk niet bij een stam van een boom komen
    vuurAfstand: 30, //       zoveel ruimte blijft er tussen een bouwwerk en de rand van het vuur (de held past erdoor)
    // Geen smal gat (sinds 0.26.4): tussen een vast gebouw (tent, proviand, wapenkamer, taakgebouw) en iets anders vasts
    // (een ander gebouw, een muur, het vuur, een rots) is de opening dicht of breed genoeg om door te lopen. Staat een
    // gebouw recht naast een ander (bijna even gedraaid) of langs een muur, dan schuift hij er netjes tegenaan.
    doorgang: 48, //          zo breed is een opening minstens (een overlevende met wat ruimte past erdoor)
    dicht: 6, //              een opening tot zo breed telt als dicht (er past niemand door)
    aansluitHoek: 4, //       scheelt de draaiing hooguit zoveel graden, dan sluit het gebouw netjes aan (anders rood als het te smal is)
    verschijnAfstand: 300, // zo dicht bij een bouwwerk verschijnen geen zombies
    afbreekTerug: 0.5, //     een af bouwwerk afbreken: dit deel van het hout komt terug (als stammen op de grond)
    schuifRand: 56, //        sleep je een gebouw tot zo dicht bij de rand van het scherm, dan schuift het beeld mee
    schuifSnelheid: 520, //   zo snel (beeldpunten op het scherm per seconde)
    // Twee vingers bij een gebouw (sinds 0.14.0): wat het eerst over zijn drempel gaat, bepaalt het gebaar tot je loslaat.
    // Sinds 0.18.2: twee vingers in de bouwstand is altijd draaien (geen drempels meer voor draaien of zoomen).
    pakMarge: 24, //          begin je zo dicht (schermpunten) bij de tekening van een gebouw, dan sleep je hem; anders schuift het beeld
  },

  /** Opslag (K9 en K10): een vierkant hekje. Pas als hij af is, kun je er hout in leggen en weer uit halen. */
  /**
   * De wapenkamer (sinds 0.18.0): te bouwen zodra je de hakbijl hebt, één per kamp. De held draagt hooguit
   * held.maxKogels; wat hij meer vindt, neemt hij mee en legt hij vanzelf in de wapenkamer. Heeft hij minder, dan vult
   * hij vanzelf aan als hij erlangs loopt. Overlevenden vullen hun kogels alleen hier aan.
   */
  wapenkamer: {
    hout: 20, //       zoveel hout kost hij
    ingangStrook: 26, // sinds 0.18.1 vast, met deze vrije strook vóór de ingang (rechts in zijn eigen assenstelsel)
    meeDragen: 200, // zoveel kogels neemt de held hooguit mee voor de wapenkamer (bovenop zijn eigen voorraad)
    /**
     * Zoveel past er in één wapenkamer (sinds 0.23.0; je mag er meer bouwen). Is er een vol, dan gaat de rest naar de
     * volgende. Kogels, wapens (pistolen) en gereedschap (hakbijlen) tellen apart.
     */
    max: { kogels: 300, wapens: 6, gereedschap: 6 }, // (radio's tellen apart, met hetzelfde maximum als gereedschap)
    bereik: 40, //     zo dicht erbij legt hij kogels erin en vult hij aan (sinds 0.26.4 aan elke kant van het gebouw, niet alleen de voorkant)
  },
  /**
   * Taakgebouwen (sinds 0.21.0, takensysteem deel 1). Elk gebouw is een klein huisje zoals de wapenkamer (vast, met een
   * vrije strook vóór de ingang, draaibaar) met een paar werkplekken. Een overlevende aanstellen: tik op het gebouw.
   * Een nieuwe taak gaat pas in na de volgende slaap.
   * - Houthakkershut (dag): hakt bomen in de buurt van de hut en brengt de stammen naar de opslag. Heeft een hakbijl nodig.
   * - Werkplaats (dag): brengt hout uit de opslag en lappen naar bouwtekeningen en maakt ze zo af.
   * - Barak (nacht): bewakers slapen overdag en verdedigen 's nachts. Heeft een wapen uit de wapenkamer nodig.
   * - Verzamelpost (dag): doorzoekt de lichamen van de vorige nacht en brengt de buit naar de juiste plek.
   */
  /**
   * De houten muurtoren (sinds 0.29.0, K17): een vierkant platform midden op een stuk muur (maat in gebouwMaten). Wie
   * erop staat (de held, een bewaker) schiet verder; zombies raken hem daar niet en slaan de toren. Plek voor 1 bewaker.
   */
  muurtoren: {
    hout: 16, //       zoveel hout kost hij (een stuk muur: 8)
    leven: gebouwLeven.muurtoren, // zoveel schade kan hij hebben (sinds 0.43.0 uit gebouwLeven)
    bereik: 1.35, //   wie erop staat, schiet zoveel verder (op een heuvel nog eens heuvelBereik erbij)
    opTorenSchaal: 1.25, // sinds 0.38.0: wie erop staat, ziet er zoveel groter uit (op de muur: muur.opMuurSchaal)
    afstand: 100, //   zo ver (midden tot midden) moeten twee muurtorens uit elkaar staan
    // Sinds 0.49.0 (deel I): een houten muurtoren ombouwen tot stenen toren (tik erop: "Maak van steen"). Het hout zit er
    // al in, dus alleen de steen. Een stenen toren is sterker (gebouwLeven.stenenToren) en heeft plek voor 2 (de held of
    // bewakers); een houten voor 1.
    steen: 12, //      zoveel steen
    plekken: 1, //     zoveel mensen passen op een houten muurtoren
    steenPlekken: 2, // en zoveel op een stenen toren
  },
  /**
   * De uitkijktoren (sinds 0.29.0): los te bouwen, hoog op palen; zombies lopen eronder door. Hij ziet ver (vanaf een
   * heuvel nog verder, heuvelBereik). Wachters komen later (deel F).
   */
  uitkijktoren: {
    hout: 20, //       zoveel hout kost hij
    zicht: 560, //     zo ver ziet hij (beeldpunten)
    zichtTonen: 3, //  een tik op de toren laat zijn zicht zoveel seconden zien
    zichtPlaatje: 768, // zo groot (pixels) is het plaatje van een kwart van die cirkel (sinds 0.55.0; ruim 2 MB, alleen zolang je hem ziet)
  },
  /**
   * De wachter (sinds 0.31.0, deel F): een nachttaak in de uitkijktoren. Hij slaapt overdag in de toren (zijn eigen
   * slaapplek), eet 's ochtends bij de proviand en kijkt 's nachts uit, veilig boven de zombies. Een zombie die in het
   * licht loopt (kampvuur, fakkels, de lantaarn van de held) en binnen het zicht van zijn toren komt, ziet hij. Met een
   * radio meldt hij die: een groene pijl aan de schermrand (en een groen tekentje erboven als hij in beeld is), ook als
   * de zombie daarna het donker in loopt. Zonder radio meldt hij niets.
   */
  wachter: {
    plekken: 1, //          zoveel wachters per uitkijktoren
    kijkSeconden: 0.3, //   zo vaak kijken de wachters rond (niet elk beeld)
    maxTekens: 12, //       zoveel groene tekentjes boven gemelde zombies in beeld tegelijk
    klimAfstand: 16, //     zo dicht bij zijn toren klimt hij erin
    pakAfstand: 140, //     zo dicht bij (het midden van) de wapenkamer kan hij een radio pakken
  },
  /** De radio (sinds 0.31.0): zeldzame buit. Hij gaat naar de wapenkamer; daar pakt een wachter hem. */
  radio: {
    heldDraagt: 1, // sinds 0.38.0: zoveel radio's neemt de held ook mee zonder plek in een wapenkamer (om aan een wachter te geven)
  },
  /**
   * Schroot (sinds 0.32.0, deel G): buit, zoals munten. Wat je hebt, staat in één teller (geen opslag, niet dragen).
   * Nodig voor de omroepmast.
   */
  schroot: {
    kans: 0.12, //          kans op schroot per lichaam (de eerste keer dat het doorzocht wordt)
    aantal: [1, 2] as const, // zoveel schroot (kleinste, grootste)
    vanafNacht: 2, //       schroot zit pas vanaf deze nacht in lichamen
  },
  /**
   * De omroepmast (sinds 0.32.0, deel G): een houten mast met luidsprekers, vast, 1 x 1 vakje, één per kamp. Kost hout, een
   * radio (uit een wapenkamer, of een die de held bij zich heeft) en schroot; radio en schroot gaan eraf bij het plaatsen
   * en komen terug als je hem weghaalt. Tik erop en kies "Alarm" ('s nachts, één keer per nacht): iedereen wordt wakker en
   * vecht mee, wachters komen uit de torens naar het vuur. Verborgen: de sirene lokt extra zombies, en wie gewekt is,
   * werkt de dag erna langzamer.
   */
  omroepmast: {
    hout: 12, //          zoveel hout kost hij
    schroot: 5, //        en zoveel schroot (plus 1 radio)
    extraZombies: balans.alarmZombies, // verborgen: zoveel zombies lokt de sirene extra (van de rand van de kaart; zie "balans")
    moeFactor: 0.6, //    verborgen: wie gewekt is, loopt en werkt de dag erna zoveel keer zo snel
    // Sinds 0.38.0: wie bij het alarm geen pistool heeft, vecht van dichtbij: een houthakker met zijn bijl, de rest met een mes.
    slaan: {
      mesSchade: 12, //   schade per klap met een mes (het mes van de held: 20)
      bijlSchade: 22, //  schade per klap met een bijl (de hakbijl van de held: 30)
      perSeconde: 1.2, // zoveel klappen per seconde
      bereik: 26, //      zo ver reikt hij (plus de rand van de zombie)
      zoekAfstand: 170, // op zombies binnen deze afstand van zijn plek bij het vuur gaat hij af
    },
  },
  /**
   * Het radiostation (sinds 0.48.0, deel H): een houten hut met een hoge antenne, 2 x 2 vakjes, één per kamp (groep
   * "Opslag en werk"). Kost hout, schroot en een radio (zoals de omroepmast: radio en schroot gaan eraf bij het plaatsen
   * en komen terug als je hem weghaalt). Staat hij af, dan roept hij mensen op: er komen vaker overlevenden naar je vuur,
   * en de kans op een commandeur is groter.
   */
  radiostation: {
    hout: 24, //             zoveel hout kost hij (de omroepmast: 12)
    schroot: 6, //           en zoveel schroot (plus 1 radio; de omroepmast: 5)
    elkeNachten: 1, //       met een radiostation komen er om de zoveel nachten mensen (zonder: overlevenden.elkeNachten, 2)
    commandeurKans: 0.15, // en zoveel kans op een commandeur per groep (zonder: commandeur.kans, 5%)
  },
  /**
   * De handelaar (sinds 0.48.0, deel H): om de zoveel dagen komt er overdag een handelaar langs. Hij loopt uit het bos
   * naar het vuur, staat daar met een bordje "Handel volgt later" en vertrekt aan het eind van de dag weer. Waarmee je
   * handelt, komt later. Zombies laten hem met rust.
   */
  /**
   * De steengroeve (sinds 0.49.0, deel I): een taakgebouw bij de rotsen. De steenhouwer haalt een houweel (sinds 0.58.0;
   * eerst een hakbijl; uit de groeve, waar de held er een afgaf, of uit de kist of een wapenkamer), hakt steen uit de
   * rotsen bij de groeve en brengt de blokken naar een opslag met plek. Zonder opslag (of als alle opslagen vol zijn) legt hij ze bij de groeve neer.
   */
  steengroeve: {
    rotsAfstand: 230, // zo dicht bij een rots (midden tot midden) moet je hem neerzetten
    hakAfstand: 320, //  de steenhouwer hakt rotsen binnen deze afstand van de groeve
    draagSteen: 2, //    zoveel blokken steen draagt hij tegelijk
  },
  /**
   * Je eigen woning (sinds 0.49.0, deel I): het niveau van het kamp, zichtbaar naast het vuur. Niveau 1 is alleen het vuur;
   * daarna een bankje, een tent, een houten hut en een groot huis. Elk niveau maakt de bouwgrens groter (kamp.bouwgrens).
   * Je zet hem één keer neer (op het erf komen de volgende stappen); verbeteren gaat met een tik op je woning of op het
   * bouwbord. De held en bouwers brengen wat nodig is, zoals bij elke bouwtekening.
   */
  woning: {
    maxAfstand: 360, // het midden van je woning ligt zo dicht bij het vuur ("naast het vuur")
    // Wat elk volgend niveau kost (niveau 2 tot en met 5).
    stappen: [
      { hout: 8, lappen: 0, steen: 0 }, //   2: een bankje
      { hout: 12, lappen: 4, steen: 0 }, //  3: een tent
      { hout: 30, lappen: 2, steen: 0 }, //  4: een houten hut
      { hout: 50, lappen: 4, steen: 24 }, // 5: een groot huis
    ],
  },
  /**
   * Wegen (sinds 0.49.0, deel I): trek je in het bouwplan zoals een muur (stukken van ongeveer één vakje). Een stuk weg
   * kost alleen steen. Iedereen loopt er sneller over (de held, overlevenden en zombies). Niemand botst ertegen en
   * zombies slaan hem niet kapot.
   */
  straat: {
    steen: 1, //       zoveel steen per stuk (goedkoop)
    breedte: 44, //    zo breed
    snelheid: 1.3, //  zoveel keer sneller loopt iemand op een weg
    rooster: 16, //    voor het snel opzoeken "staat hij op een weg?": de kaart in vakjes van deze maat
  },
  /**
   * Grachten (sinds 0.50.0, extra deel B): trek je in het bouwplan zoals een muur. Een bouwer met een schep (werkplaats)
   * graaft ze uit; dat kost alleen tijd. Zombies klimmen er langzaam doorheen; de held en overlevenden lopen eromheen of
   * over een brug. Raakt een uitgegraven gracht een rivier of meer (of een kanaal), dan loopt hij vol: een kanaal. Daar
   * kan niemand door (zoals de rivier), alleen over een brug.
   */
  gracht: {
    breedte: 40, //        zo breed
    graafSeconden: 6, //   zoveel seconden graaft een bouwer aan één stuk (ongeveer één vakje lang)
    zombieTraag: 0.45, //  zo snel klimt een zombie door een droge gracht (keer zijn gewone snelheid)
    routeKost: 14, //      een vakje droge gracht kost in de routekaart zoveel extra (10 = één vakje verder lopen)
    rooster: 8, //         voor het snel opzoeken "staat hij in een gracht?": de kaart in vakjes van deze maat
  },
  /**
   * Tunnels (sinds 0.50.0, extra deel B): een rechte gang door een smal stuk berg. Een bouwer met een schep graaft hem
   * (het duurt lang) en er is hout nodig voor de stutten. Iedereen kan erdoor, zombies ook. Eén uiteinde ligt binnen de
   * bouwgrens; het andere mag erbuiten (aan de overkant van de berg).
   */
  tunnel: {
    breedte: 56, //        zo breed (de gang)
    maxBerg: 448, //       hooguit zoveel beeldpunten berg onderweg (7 vakjes): alleen door een smal stuk
    minBerg: 48, //        minstens zoveel berg (anders is het geen tunnel)
    houtPerStuk: 4, //     zoveel hout voor de stutten per stuk (ongeveer één vakje)
    graafSeconden: 20, //  zoveel seconden graaft een bouwer aan één stuk
  },
  /**
   * De munitiekist (sinds 0.51.0, extra deel C): een kleine kist kogels bij de verdediging (bij een stuk muur, een poort of
   * een toren). Overdag vult een bouwer hem aan uit de wapenkamer; 's nachts halen bewakers hun kogels bij de
   * dichtstbijzijnde kist met kogels in plaats van bij de wapenkamer. Je loopt eroverheen; zombies botsen ertegen en slaan
   * hem kapot: dan zijn de kogels weg en blijft er een lege tekening (zoals bij een stuk muur).
   */
  /**
   * De val (sinds 0.53.0, deel J): een kuil met houten spiesen. Een bouwer met een schep graaft hem uit en zet er spiesen
   * in (hout). Domme zombies lopen erin en gaan dood (geen lichaam: niets te looten); slimme zombies (sluipers van een
   * afleiding) lopen eromheen. Een kolos valt erin, raakt gewond en klimt er weer uit; de baas loopt eroverheen. De held en
   * overlevenden lopen eromheen. Na `vol` zombies is hij vol en lopen de volgende eroverheen; overdag maakt een bouwer
   * met een schep hem leeg en zet nieuwe spiesen (weer hout).
   */
  val: {
    hout: 4, //            zoveel hout voor de spiesen (ook bij opnieuw zetten)
    graafSeconden: 8, //   zoveel seconden graaft een bouwer de kuil uit
    leegSeconden: 5, //    zoveel seconden graaft een bouwer een volle val leeg
    maat: 34, //           zo groot is hij (vierkant, beeldpunten)
    valStraal: 15, //      staat het midden van een zombie zo dicht bij het midden, dan valt hij erin
    vol: 5, //             na zoveel zombies is hij vol
    kolosKlimSeconden: 4, // zo lang zit een kolos erin voor hij eruit geklommen is
    kolosSchade: 0.25, //  zoveel van zijn volle leven kosten de spiesen een kolos, elke keer dat hij erin valt (0.25 = een kwart)
  },
  munitiekist: {
    hout: 4, //      zoveel hout kost hij
    max: 30, //      zoveel kogels passen erin
    maat: 26, //     zo groot is hij (vierkant, beeldpunten)
    bijMuur: 110, // zo dicht (rand tot rand) bij een stuk muur, een poort of een toren moet hij staan
    vulVanaf: 6, //  een bouwer (overdag) of een bewaker (18:00 tot 22:00) vult hem aan als er minstens zoveel kogels bij kunnen
    reik: 70, //     een bewaker op de muur pakt kogels uit een kist binnen deze afstand (hij hoeft niet naar beneden)
  },
  handelaar: {
    vanafDag: 3, //       de eerste keer op deze dag
    elkeDagen: 4, //      daarna om de zoveel dagen (3, 7, 11, ...)
    komtSeconden: 20, //  zoveel seconden na het begin van de dag komt hij uit het bos (de dag duurt 300 seconden)
    vertrekVoor: 30, //   zoveel seconden voor het eind van de dag vertrekt hij weer
    snelheid: 70, //      zo snel loopt hij (een overlevende: 95)
    afstand: 650, //      zo ver van het vuur komt hij uit het bos (en daar gaat hij weer heen)
    plekAfstand: 70, //   zo ver van de rand van het vuur staat hij (rechtsonder, naast de mensen die wachten)
    tikBereik: 34, //     zo dicht bij hem moet je tikken (schermpunten)
  },
  taken: {
    werkplekken: 2, //      zoveel werkplekken heeft elk taakgebouw (later uit te bouwen)
    ingangStrook: 26, //    de vrije strook vóór de ingang
    kosten: {
      houthakkershut: { hout: 12, lappen: 0 },
      werkplaats: { hout: 12, lappen: 2 },
      barak: { hout: 16, lappen: 4 },
      verzamelpost: { hout: 10, lappen: 2 },
      steengroeve: { hout: 14, lappen: 2 }, // sinds 0.49.0 (deel I)
    },
    tikBereik: 40, //       zo dicht bij een taakgebouw moet je tikken om het aanstel-bord te openen (schermpunten)
    hakAfstand: 520, //     een houthakker hakt bomen binnen deze afstand van zijn hut
    hakSlagSeconden: 0.9, // zo vaak slaat een houthakker met zijn bijl (de held: 1,5 slag per seconde)
    maxNaam: 14, //        zo lang mag de naam van een overlevende zijn (sinds 0.23.0)
    draagStammen: 2, //     zoveel stammen draagt een houthakker of bouwer tegelijk (zoals de held aan het begin)
    legSeconden: 0.4, //    zo lang duurt één stam (of lap) neerleggen
    lootSeconden: 2, //     zo lang doorzoekt een looter een lichaam (zoals de held; sinds 0.40.0 2, was 3)
    zoekAfstand: 1400, //   een looter zoekt lichamen binnen deze afstand van de verzamelpost
    bereik: 34, //          zo dicht moet een werker bij iets staan om het te pakken of neer te leggen
    // Onderweg (sinds 0.55.0, systemen/onderweg.ts): komt hij vooruit? Gemeten over zijn route.
    vastSeconden: 1.5, //   komt een werker zo lang niet verder, dan is hij er (binnen bijnaAfstand) of zoekt hij een nieuwe route
    bijnaAfstand: 90,
    vastVooruit: 6, //      zoveel korter moet zijn weg in vastSeconden worden, anders loopt hij vast (sinds 0.23.0)
    vastPogingen: 3, //     zoveel keer zoekt hij een nieuwe route; helpt dat niet, dan geeft hij dit doel op
    vastEcht: 40, //        is hij zo ver weg van waar hij vastzat, dan tellen zijn pogingen weer vanaf nul
    tochtRuimte: 10, //     een tocht duurt hooguit zoveel seconden ...
    tochtKeer: 4, //        ... plus zoveel keer de tijd die hij er gewoon over zou doen
    raakSeconden: 0.4, //   komt hij niet dichterbij en kan hij er al bij (binnen bereik), dan begint hij na zoveel seconden
    overslaanSeconden: 20, // wat hij opgaf, probeert hij na zoveel seconden opnieuw (en lukt het weer niet: 40, 80, ...)
    overslaanMax: 80, //    hooguit zo lang
    geenWegOverslaan: 8, // is er geen weg naartoe, dan kijkt hij na zoveel seconden weer (er kan een poort of brug bij komen)
    routesPerBeeld: 3, //   hooguit zoveel mensen zoeken in één beeld een nieuwe route (de rest een beeld later)
  },

  /**
   * De maten van gebouwen in vakjes (sinds 0.28.0): een vakje is kaart.vakjeGrootte (64 beeldpunten), een tent is
   * 1 x 1. `breed`: langs de voorkant (de kant met de ingang), `diep`: van de achterkant naar de ingang. De strook
   * vóór de ingang komt er nog bij (ingangStrook van het gebouw).
   */
  gebouwMaten: {
    tent: { breed: 1, diep: 1 },
    hut: { breed: 1, diep: 1 }, //           sinds 0.33.0: een houten slaaphut, zo groot als een tent
    kist: { breed: 1, diep: 1 }, //          de proviandkist
    proviand: { breed: 2, diep: 1 }, //      de proviandhut
    keuken: { breed: 3, diep: 2 }, //        sinds 0.44.0: de keuken (de uitgebouwde proviandhut), met tafels
    uitkijktoren: { breed: 1, diep: 1 },
    omroepmast: { breed: 1, diep: 1 }, //    sinds 0.32.0
    radiostation: { breed: 2, diep: 2 }, //  sinds 0.48.0 (deel H): een hut met een antenne
    steengroeve: { breed: 2, diep: 2 }, //   sinds 0.49.0 (deel I): een werkplaats bij de rotsen
    woning: { breed: 3, diep: 2 }, //        sinds 0.49.0 (deel I): je eigen woning (een erf met een hek; zo groot als het grote huis)
    opslag: { breed: 2, diep: 2 },
    houthakkershut: { breed: 2, diep: 2 },
    wapenkamer: { breed: 2, diep: 2 },
    verzamelpost: { breed: 2, diep: 2 },
    werkplaats: { breed: 3, diep: 2 },
    barak: { breed: 3, diep: 2 },
    muurtoren: { breed: 0.875, diep: 0.875 }, // sinds 0.29.0: midden op een stuk muur, steekt aan beide kanten uit
  },

  /**
   * De opslag. Loopt de held erlangs, dan gaat alles wat hij draagt er vanzelf in (zoals kogels bij de wapenkamer); eruit
   * halen gaat met een tik op de opslag ("Pak hout", "Pak steen", ...; sinds 0.58.0).
   */
  opslag: {
    hout: 6, //      zoveel hout kost hij
    /** Zoveel past er in één opslag: elke soort heeft een eigen maximum (sinds 0.58.0 alles op één plek). */
    max: { hout: 50, steen: 60, lappen: 100, schroot: 50 },
    /** Wat de held er zelf uit haalde, gaat er niet meteen weer in: pas als hij zo lang bij elke opslag weg is geweest. */
    houdSeconden: 2,
  },

  // (Looten: een lichaam doorzoeken kan overdag en, sinds 0.15.0, ook 's nachts.)
  /**
   * Tenten (B3): slaapplekken. Je begint met je eigen tentje naast het vuur. Later (B6) maak je tenten van lappen.
   * Sinds 0.15.0 zijn tenten alleen om te slapen: eten gaat in de proviand.
   */
  tent: {
    eigenPlek: { dx: -130, dy: -20 }, // waar je eigen tent staat, gezien vanaf het kampvuur
    slaapplekken: 2, //    zoveel overlevenden slapen in een nieuwe tent (de eigen tent: alleen de held)
    ingangStrook: 22, //   zo breed is de strook vóór de ingang (rechts): vrij om te lopen, niet om te bouwen
  },

  /**
   * Een houten hut (sinds 0.33.0): een slaapplek zoals een tent, maar van hout en sterker. Je bouwt er een via het
   * bouwbord, of je maakt een tent om tot hut (tik op de tent). Je eigen tent blijft een tent. Leven: herstel.hutLeven.
   */
  hut: {
    hout: 14, //         een nieuwe hut (via het bouwbord) kost zoveel hout
    ombouwHout: 10, //   een tent ombouwen tot hut kost zoveel hout (het doek van de tent gaat over het dak)
    slaapplekken: 2, //  zoveel overlevenden slapen erin (net als in een tent)
  },

  /**
   * De proviand (sinds 0.15.0): hier wordt het eten bewaard. Je begint met een kleine, gratis kist bij het vuur. Later
   * bouw je (met hout, als je de hakbijl hebt) een proviandhut met meer ruimte; als die af is, verhuist het eten erheen
   * en verdwijnt de kist. Beide zijn vast (je loopt eromheen) en hebben een vrije strook vóór de ingang (rechts).
   */
  proviand: {
    plek: { dx: 100, dy: -84 }, // waar de kist staat, gezien vanaf het kampvuur (sinds 0.28.0 iets dichterbij: hij is groter)
    kist: { eten: 6 }, //  zoveel eten past erin (de maat staat bij gebouwMaten)
    hut: { eten: 20, hout: 15 }, // de proviandhut: zoveel eten past erin, en wat hij kost (hout)
    // Sinds 0.44.0 (deel E): de proviandhut uitbouwen tot keuken, met tafels en stoelen. Zoveel eten past erin, wat hij
    // kost (hout), en hoeveel mensen er 's avonds aan tafel kunnen zitten.
    keuken: { eten: 30, hout: 25, plekken: 8, opening: 36 }, // (opening: zo breed is de ingang in het voorste muurtje)
    ingangStrook: 18, //  zo breed is de vrije strook vóór de ingang (rechts)
    legBereik: 34, //     zo dicht bij de proviand legt de held vanzelf eten erin (en eet hij eruit)
    tikBereik: 30, //     zo dicht bij de proviand moet je tikken voor het overzicht (schermpunten)
    overzichtSeconden: 4, // zo lang blijft het overzicht staan (nog een tik sluit het eerder)
  },

  /**
   * Honger (B4; sinds 0.15.0 een balk). Iedereen heeft een hongerbalk: na het eten is hij vol, daarna zakt hij
   * langzaam leeg, in ongeveer een dag en een nacht. Leeg = honger:
   * - De held sterft er niet aan (besluit 15), maar wordt zwak tot hij eet: minder leven, langzamer, en zijn leven
   *   herstelt niet vanzelf. Dat zakt geleidelijk, over heldZwakSeconden.
   * - Een overlevende wordt steeds zwakker en is na sterfSeconden dood (tenzij hij eerder eet).
   * Wie elke avond eet (sinds 0.44.0 om 18:00, eerst 's ochtends), haalt de volgende avond net (de balk is dan bijna
   * leeg). Wie een keer overslaat, heeft honger; eten geven de keer erna kan hem nog redden (besluit 15).
   */
  honger: {
    // Sinds 0.44.0 eet iedereen om 18:00: van 18:00 tot 18:00 is de avond (60) + de nacht (75 tot 120) + de ochtend (8)
    // + de werktijd (240) = 383 tot 428 seconden. Iets meer, zodat de balk pas na 18:00 leeg is (eerst 420).
    balkSeconden: 440, //    zo lang duurt het van een volle balk tot honger
    toonOnder: 0.5, //       het balkje boven het hoofd verschijnt onder dit deel
    heldZwakSeconden: 110, // zo lang na het begin van de honger is de held op zijn zwakst
    sterfSeconden: 450, //   zo lang na het begin van de honger is een overlevende dood (rond de volgende ochtend)
    heldLeven: 0.6, //       zo'n deel van zijn gewone leven heeft de held met honger op zijn zwakst
    heldSnelheid: 0.75, //   zo snel loopt hij dan (deel van zijn gewone snelheid; zakt net zo geleidelijk mee)
  },

  /** Eten (B3): loot je van zombies (blikjes). Sinds 0.15.0 gaat het in de proviand (zie proviand en honger). */
  /** De voorraden bovenin (sinds 0.12.1). */
  voorraden: {
    verdelingSeconden: 3, //    tik op een vakje: zo lang staat de verdeling "bij je / in het kamp" er
    vuurBalkSeconden: 3, //     de vuurbalk verdwijnt zoveel seconden nadat het vuur weer vol is (of niet meer wordt aangevallen)
  },

  /**
   * Overlevenden (B7): vanaf de ochtend van dag 4 staat er per vrije slaapplek één aan de rand van het bos. Rekruteren
   * gaat met stilstaan en een balkje (zoals looten). Ze eten één keer per dag uit de tenten; niet gegeten = honger vanaf
   * het begin van de nacht, en rond de middag van de volgende dag zijn ze dood (besluit 15).
   */
  overlevenden: {
    vanafDag: 4, //            de eerste keer dat er mensen naar het vuur komen
    elkeNachten: 2, //         daarna om de zoveel nachten (sinds 0.18.0)
    perKeer: 2, //             zoveel komen er per keer vanuit het bos naar het vuur
    maxWachtend: 4, //         zoveel kunnen er hooguit bij het vuur wachten
    wachtDagen: 3, //          na zoveel dagen zonder dat je ze rekruteert, vertrekken ze weer
    zitRing: 30, //            zo ver van de rand van het vuur zitten ze te wachten
    vluchtSnelheid: 1.8, //    worden ze aangevallen, dan rennen ze zoveel keer zo snel weg (wachtenden, en sinds 0.24.1 ook wie niet vecht)
    verschijnSeconden: 8, //   zoveel seconden na het begin van de dag komen ze uit het bos (de dag duurt 300 seconden)
    afstand: [450, 900] as const, // zo ver van het vuur komen ze uit het bos
    rekruteerSeconden: 2.5, // zo lang loopt het balkje (looten: 3)
    rekruteerBereik: 40, //    zo dicht moet de held bij hem staan
    snelheid: 95, //           zo snel loopt hij naar zijn tent (de held: 160)
    beslisSeconden: 0.5, //    zo vaak beslist hij iets als hij in beeld is (zuinig: niet elk beeld)
    verBeslisSeconden: 2, //   en zo vaak buiten beeld
    // Samen de nacht door (B8, sinds 0.17.0).
    straal: 10, //             hoe groot een overlevende is (voor zombies die hem slaan)
    geenWegSeconden: 3, //     kan hij niet bij zijn doel komen (sinds 0.26.4), dan blijft hij staan en kijkt hij zo vaak opnieuw
    leven: 60, //              zijn leven (de held: 100)
    herstelPerSeconde: 1, //   overdag komt er zoveel leven per seconde bij
    wapen: { schade: 8, aanvallenPerSeconde: 1.2, bereik: 220 }, // zijn wapen (iets zwakker en trager dan het pistool van de held)
    kogelsDragen: 12, //       zijn eigen voorraadje kogels; is het op, dan haalt hij nieuwe bij het vuur uit de gezamenlijke voorraad
    lokAfstand: 160, //        binnen deze afstand gaat een zombie op een overlevende op de grond af (als hij hem ziet)
    nachtBeslisSeconden: 0.3, // 's nachts kiest hij zo vaak een doel (in beeld; buiten beeld verBeslisSeconden)
    muurMeeloop: 160, //       sinds 0.18.0: zo ver (beeldpunten) loopt hij vanzelf over de muur van zijn post naar onrust toe
    tikBereik: 30, //          zo dicht bij een overlevende moet je tikken om hem te kiezen (schermpunten)
    schotVolume: 0.45, //      zijn schoten klinken zachter dan die van de held (deel van het volume)
    // Vluchten (sinds 0.24.1): wie niet vecht en wordt aangevallen, rent weg naar een open plek.
    vluchtAfstand: 170, //     zo ver weg van de zombie zoekt hij een plek
    vluchtRust: 4, //          zo lang blijft hij daarna staan (seconden), daarna verder met zijn werk als het veilig is
    vluchtVeilig: 120, //      veilig = geen zombie binnen deze afstand
  },

  eten: {
    // Verborgen (sinds 0.12.1, nergens uitgelegd): hoeveel blikjes er in een nacht te vinden zijn, groeit mee met het
    // aantal mensen in het kamp. Per nacht: mensen × perPersoon, plus een willekeurig deel tot `spreiding`, naar
    // beneden afgerond. Alleen: 2 of 3. Met z'n drieën: 6 of 7. Het eten is verdeeld over de zombies van die nacht;
    // wie niet alle zombies verslaat, vindt minder. Zo blijft het altijd een beetje krap.
    perPersoon: 2.25,
    spreiding: 1,
    testKans: 0.3, //      testmenu "lichamen neerleggen": kans op een blikje per lichaam
    dragen: 2, //          zijn eigen voorraad: zoveel blikjes houdt de held op zak om zelf van te eten (sinds 0.15.1)
  },

  /**
   * Lappen (B5): loot je van zombies. Daar maak je tenten van (B6), en sinds 0.19.0 ook muren en fakkels. De held
   * draagt alle lappen mee (ze zijn licht). Sinds 0.20.0 heeft elke verslagen zombie 1 lap bij zich (elke zombie draagt
   * kleding), vanaf nacht 1.
   */
  lappen: {
    vanafNacht: 1, //      vanaf deze nacht laten zombies lappen achter (was 2 tot 0.20.0)
    kans: 1, //            kans op 1 lap per lichaam (was 0.5 tot 0.20.0)
    perTent: 12, //        zoveel lappen kost een tent
    legSeconden: 0.12, //  zo snel legt de held één lap bij een tent-tekening
  },

  looten: {
    seconden: 2, //                 zo lang duurt doorzoeken (het balkje loopt vol); sinds 0.40.0 2 (was 3)
    bereik: 34, //                  zo dicht moet de held bij het lichaam staan (midden tot midden)
    /**
     * Kogels in een lichaam: gemiddeld evenveel als je nodig had om zo'n zombie neer te schieten
     * (leven / schade van het pistool, naar boven afgerond), keer kogelsPerSchot. 1.3 = wat meer, voor missers
     * (was 1.1 tot 0.20.0; de balans-simulatie liet zien dat kogels vanaf nacht 3 opraakten).
     * Per lichaam wisselt het: van (1 - spreiding) tot (1 + spreiding) keer dat gemiddelde.
     */
    kogelsPerSchot: 1.3,
    kogelSpreiding: 0.5,
    muntKans: 0.5, //               kans op munten per lichaam (munten vind je alleen nog door te looten)
    // Gereedschap en wapens als buit (sinds 0.21.0): af en toe zit er een hakbijl of een pistool in een lichaam.
    munten: [1, 2] as const, //     zoveel munten (kleinste, grootste)
  },

  /**
   * Voorwerpen met een zeldzaamheid (sinds 0.30.0, K14). Per trede (gewoon, ongewoon, zeldzaam, episch, legendarisch)
   * worden wapens en de hakbijl sterker en sneller; een legendarische hakbijl doet ongeveer 2,4 keer zoveel per seconde.
   * Het bereik blijft gelijk. Sneller geldt ook voor hakken.
   */
  voorwerpen: {
    kracht: [1, 1.15, 1.3, 1.5, 1.75] as const, //   schade per slag of schot
    snelheid: [1, 1.08, 1.16, 1.25, 1.35] as const, // slagen of schoten per seconde (en hakken)
    // Hoe vaak elke zeldzaamheid valt (gewichten: van 100 voorwerpen ongeveer 55 gewoon, 25 ongewoon, 13 zeldzaam,
    // 6 episch en 1 legendarisch). De eerste en de tweede hakbijl en de eerste lantaarn zijn altijd gewoon (wit).
    kansen: [55, 25, 13, 6, 1] as const,
  },

  /**
   * Uitrusting (sinds 0.41.0, deel B): wat de voorwerpen doen, per kleur (wit, groen, blauw, paars, oranje), en hoeveel
   * er in de kist en een wapenkamer past. Vol bestaat niet meer: past het nergens, dan gaat het toch in de kist.
   */
  /**
   * Draagruimte (sinds 0.42.0, deel C): ruimte in plekken. Zoveel van iets past op één plek. Munten en kogels tellen
   * niet mee, en ook niet de eigen blikjes van de held (zijn noodvoorraad op zak, eten.dragen).
   * Sinds 0.58.0 heeft de held twee aparte ruimtes: op zijn rug stammen en steen (ervaring.dragen: 2, plus een per
   * niveau), en voor buit (eten, lappen en schroot) `held` plekken. Eerst deelden ze twee plekken: met één lap bij zich
   * paste er nog maar één stam bij. Een looter heeft `looter` plekken. Een rugtas geeft er meer (uitrusting.rugtas; bij
   * de held voor allebei).
   */
  draagruimte: {
    perPlek: { stam: 1, steen: 1, eten: 2, lappen: 5, schroot: 3 },
    held: 4,
    looter: 4,
    bundelOppakSeconden: 1, // een neergelegd bundeltje (eten, lappen, schroot) is sneller opgepakt dan een lichaam
  },
  uitrusting: {
    schoenen: [1.05, 1.08, 1.11, 1.15, 1.2] as const, // hardloopschoenen: zoveel keer zo snel lopen
    pantser: [10, 15, 20, 30, 40] as const, //         bodyarmor: zoveel extra leven
    rugtas: [1, 2, 3, 4, 6] as const, //              rugtas: zoveel extra draagplekken (deel C)
    hamer: [10, 15, 20, 30, 40] as const, //          hamer: zoveel leven herstelt hij per stuk hout of steen (deel D)
    houweel: [1, 1.15, 1.3, 1.5, 1.8] as const, //    houweel (sinds 0.58.0): zoveel keer zo snel steen hakken
    demperGeluid: 0.2, //  verborgen: met een demper horen zombies het schot pas op dit deel van de afstand (heel dichtbij)
    demperSchade: 0.9, //  en doet het schot iets minder schade
    kistMax: 8, //         zoveel voorwerpen passen in de gratis kist bij je tent
    wapenkamerMax: 24, //  en zoveel in een wapenkamer (de grote versie)
    kistAfstand: 40, //    zo dicht bij de kist (of de held) tik je om het bord Uitrusting te openen (schermpunten)
  },

  /**
   * Wat er in een lichaam zit (sinds 0.41.0, deel B; alles op één plek). Per voorwerp: de kans per lichaam (0.015 =
   * 1,5%) en vanaf welke nacht. Lappen, munten, kogels, blikjes en schroot staan bij hun eigen onderdeel.
   */
  vondsten: {
    kansen: {
      pistool: [0.015, 1], bijl: [0.012, 1], mes: [0.01, 1], lantaarn: [0.01, 1], hamer: [0.012, 1],
      rugtas: [0.01, 2], schoenen: [0.01, 2], pantser: [0.008, 3], radio: [0.012, 3],
      sniper: [0.005, 5], demper: [0.005, 5],
      schep: [0.008, 4], // (sinds 0.50.0: een bouwer graaft er grachten en tunnels mee)
      houweel: [0.012, 1], // (sinds 0.58.0: om steen uit een rots te hakken; zoals de hamer)
    },
    // De kleur bij een vondst (gewichten: wit 55, groen 25, blauw 13, paars 6, oranje 1). Elke schuifNachten nachten
    // schuift er schuif van wit naar de hogere kleuren (naar verhouding), maar wit blijft minstens minWit.
    kleur: [55, 25, 13, 6, 1] as const,
    schuifNachten: 10,
    schuif: 5,
    minWit: 15,
    kolosKeer: 2, //       een kolos heeft zoveel keer zo veel kans op elk voorwerp
    baasMinstens: 2, //    een baas heeft altijd één voorwerp, minstens deze kleur (2 = blauw)
    hamerOpDag: 2, //      het eerste lichaam dat je op deze dag (of later) loot, heeft zeker een witte hamer
    houweelOpDag: 3, //    en op deze dag (of later) een wit houweel (niet in hetzelfde lichaam als de zekere lantaarn; sinds 0.58.0)
  },

  /**
   * De lantaarn (sinds 0.30.0, K16): buit, van wit tot oranje. De held draagt de beste die hij vond aan zijn riem; die
   * geeft 's nachts licht om hem heen. Een slechtere laat hij liggen.
   */
  lantaarn: {
    licht: [90, 110, 130, 180, 250] as const, // straal van het licht per zeldzaamheid (beeldpunten; het kampvuur is 300)
    zekerOpDag: 3, //    het eerste lichaam dat je op deze dag (of later) loot, heeft zeker een witte lantaarn
    // Verborgen (besluit 15): zombies komen op een held met een lantaarn af van licht x lokFactor beeldpunten (als dat
    // verder is dan het geluid van zijn wapen), en lopen dan zoveel keer sneller (beide per zeldzaamheid). Een witte
    // lantaarn lokt nauwelijks (108, minder dan het pistool hoort: 170); een oranje van heel ver (550).
    lokFactor: [1.2, 1.4, 1.6, 1.9, 2.2] as const,
    lokSnelheid: [1, 1, 1.05, 1.12, 1.2] as const,
  },

  /** Het vakje onderin (wat de held vasthoudt) en de rij met spullen die erboven openklapt. */
  vakjes: {
    maat: 48, //          het vakje (en elk vakje in de rij) is zo groot (beeldpunten)
    tussen: 8, //         ruimte tussen de vakjes in de rij
    vanRechts: 60, //     zo ver staat het vakje van de rechterrand (dichter bij je duim)
    openNa: 220, //       zo lang vasthouden (milliseconden) en de rij klapt open; eerder loslaten = een korte tik
    openBijSchuiven: 12, // of eerder: zodra je duim zo ver schuift (beeldpunten)
    boven: 14, //         ruimte tussen het vakje en de rij erboven
    /**
     * Kiezen gaat op de RICHTING van het vegen, niet op de plek van je duim: naar links = één voorwerp naar links.
     * Zo ver opzij vegen = één plek opschuiven; elke veegPerPlek verder = nog een plek (nooit voorbij het eerste of laatste).
     */
    veegDrempel: 12,
    veegPerPlek: 40,
    kleinsteMaat: 32, //  passen de spullen niet in één rij, dan worden de vakjes in de rij kleiner, maar niet kleiner dan dit
    lantaarnMaat: 34, //  het kleine vakje met de lantaarn, links van het grote (sinds 0.30.0)
    dubbelTik: 320, //    twee korte tikken binnen zoveel milliseconden = dubbel tikken: de voorwerpkaart (sinds 0.30.0)
  },

  /** Kogels van de held. */
  kogels: {
    snelheid: 900, //   beeldpunten per seconde
    maxTegelijk: 40, // nooit meer kogels tegelijk (ze worden hergebruikt)
  },

  /** Raakgevoel: hoe een treffer aanvoelt. */
  raakgevoel: {
    oplichtSeconden: 0.08, //       zo lang licht een geraakte zombie op
    terugduw: 14, //                zo ver wordt een geraakte zombie teruggeduwd (beeldpunten)
    vuurflitsSeconden: 0.05, //     zo lang is de vuurflits bij de held te zien
    snippersPerZombie: 7, //        zoveel snippers bij een dode zombie
    snippersBlijvenSeconden: 2.5, // zo lang blijven ze liggen
    snippersVervaagSeconden: 0.8, // en zo lang duurt het vervagen
    maxSnippers: 160, //            nooit meer snippers tegelijk (ze worden hergebruikt)
    schermTrilSeconden: 0.12, //    het scherm trilt even als de held geslagen wordt
    schermTrilSterkte: 0.004, //    heel licht
  },

  /**
   * Het kamp rond het vuur. De bouwgrens is het gebied waarbinnen je later muren mag bouwen (straal in beeldpunten,
   * per niveau van het kamp: niveau 1, 2, 3, ...). Elk niveau maakt hem groter. Nu is het kamp altijd niveau 1.
   * Sinds 0.46.0 (de grote kaart) elk niveau 128 ruimer (was 448, 576, 704, 832, 960): bij niveau 1 passen alle
   * basisgebouwen met looppaden ertussen (tests/kaart-046.test.ts rekent het na).
   */
  kamp: {
    bouwgrens: [576, 704, 832, 960, 1088] as const,
  },

  /** Het landschap (sinds 0.26.0, stap K18): rivier, bergen en heuvels staan in src/config/kaart.ts. */
  landschap: {
    bloemGroepjes: 20, //   sinds 0.38.0: zoveel groepjes bloemetjes op het herhaalde stuk gras (was 60)
    heuvelSchaal: 1.08, //  sinds 0.38.0: op een heuvel ziet iedereen (held, overlevenden, zombies) er zoveel groter uit (hij staat hoger)
    heuvelBereik: 1.35, //  vanaf een heuvel schiet de held (en een bewaker) zoveel keer zo ver (verborgen regel)
    verschijnRand: 28, //   zo ver van rivier en berg verschijnen zombies minstens
    muurDiepte: 14, //      een muur die tegen een berg of rivier aan komt, loopt zo ver erin door (geen gat, sinds 0.26.0)
    // Het geschilderde landschap (sinds 0.27.0). Sinds 0.46.0 (de grote kaart) in stukken rond de camera: bij het
    // opstarten alleen het stuk rond het kampvuur, de rest tijdens het spelen, elk beeld een klein beetje.
    scherpte: 1, //         zoveel beeldpunten plaatje per beeldpunt kaart (hoger = scherper, maar meer geheugen)
    brok: 256, //           in stukken van zoveel beeldpunten (alleen waar iets te zien is)
    vakken: 96, //          hooguit zoveel geschilderde stukken tegelijk in het geheugen (elk 258 x 258: samen 25,6 MB)
    beginBreed: 704, //     bij het opstarten meteen geschilderd: zo ver links en rechts van het vuur...
    beginHoog: 1408, //     ...en zo ver erboven en eronder (het beeld in de bouwstand)
    vooruit: 192, //        ook zo ver rond het beeld wordt al geschilderd terwijl je loopt (waar je naartoe loopt)
    vooruitStil: 640, //    ...en zo ver als je stilstaat (sinds 0.57.0): dan hoeft het tijdens het lopen amper meer
    stilSeconden: 0.4, //   zo lang moet het beeld stilstaan om verder vooruit te schilderen
    // (Sinds 0.56.0 minder tijd, was 2 en 7: het schilderen gaat bijna drie keer zo snel, dus het is nog steeds eerder af.)
    verfMs: 1.2, //         zoveel ms per beeld mag het bijschilderen kosten...
    verfHaastMs: 4, //      ...of zoveel, als er in beeld nog iets ontbreekt (dan eerst dat)
    waterBeweging: 14, //   zoveel lichte schittering die over de rivier drijft (in en rond het beeld)
  },

  /**
   * Steen (sinds 0.26.0, stap K20). Rotsen liggen bij de bergen; je hakt er blokken steen uit. Sinds 0.58.0 met een
   * houweel (buit; eerst met de hakbijl): wie er een heeft en stilstaat bij een rots, hakt vanzelf. Een blok is 1 steen.
   * Dragen en in de opslag leggen gaat zoals met stammen (een blok telt als een stam voor wat de held kan dragen).
   * Een rots raakt op (sinds 0.58.0): na perRots steen is hij weg, en hij groeit niet terug.
   */
  steen: {
    slagenPerBlok: 5, //     zoveel slagen met het houweel voor één blok steen
    slagenPerSeconde: 1.5, // zo snel slaat de held met een wit houweel (een betere: uitrusting.houweel keer zo snel)
    perRots: 20, //          zoveel steen zit er in één rots; daarna is hij op
    rotsBereik: 18, //       zo dichtbij (vanaf de rand) moet de held bij een rots staan om te hakken
    rotsStraal: 22, //       zo groot is een rots (niemand loopt erdoorheen)
    houweelHintSeconden: 25, // staat de held zonder houweel stil bij een rots: hooguit om de zoveel seconden "Houweel nodig"
    muurSteen: 6, //         een stuk stenen muur kost zoveel steen
    muurHout: 2, //          en zoveel hout (balken), en net als elk stuk muur 1 lap
    muurLeven: gebouwLeven.stenenMuur, // zoveel leven heeft een stuk stenen muur (sinds 0.43.0 uit gebouwLeven)
    // Een houten muur ombouwen tot steen (sinds 0.33.0): het hout en de lap zitten er al in, dus alleen het verschil
    // met een nieuw stenen stuk (de steen). Het houten stuk blijft staan tot de steen er ligt.
    ombouwSteen: 6, //       zoveel steen per stuk
  },

  /**
   * Een brug (sinds 0.26.0) over de rivier: van hout, iedereen kan erover (zombies ook). Het midden ligt boven het
   * water, beide uiteinden op het droge. Zombies die erover lopen, slaan hem langzaam kapot; herstellen kan zoals een muur.
   */
  brug: {
    lengte: 256, //       zo lang (van oever tot oever; de rivier is 2 tot 3 vakjes breed)
    breedte: 64, //       zo breed
    hout: 24, //          zoveel hout (drie stukken muur)
    leven: gebouwLeven.brug, // zoveel leven (sinds 0.43.0 uit gebouwLeven; was 240)
    trapSchade: 1, //     zoveel schade per seconde per zombie die erover loopt (sinds 0.43.0 1, was 2: de brug heeft minder leven)
  },

  /**
   * De stromingskaart (sinds 0.26.0, stap K19): één routekaart voor alle zombies, vanaf het vuur uitgerekend. Alleen
   * opnieuw als er een muur, poort of brug verandert. Kosten in tienden van een vakje (10 = één vakje verder lopen).
   */
  stroming: {
    cel: 32, //            vakjes van zoveel beeldpunten (240 x 240 over de hele kaart, sinds 0.46.0)
    venster: 2560, //      sinds 0.46.0: routes alleen tot zo ver van het vuur (links, rechts, boven, onder); verder weg loopt
    //                     een zombie recht op het vuur af (zombies verschijnen hooguit ruim 2100 ver weg)
    vooruit: 3, //         een zombie mikt zoveel vakjes vooruit langs de route (vloeiender lopen)
    muurKost: 120, //      een vakje muur kost zoveel extra (12 vakjes omlopen) ...
    muurPerLeven: 1.5, //  ... plus dit per punt leven van het stuk (een vol stuk muur: 120 + 180 = 30 vakjes omlopen)
    randKost: 8, //        een vakje vlak naast een muur, rivier of berg kost zoveel extra (ze houden wat afstand)
    /**
     * Verandert er iets (een muur kapot, een brug), dan wordt de nieuwe kaart verdeeld over een paar beelden uitgerekend
     * (sinds 0.55.0): zo is er op een telefoon geen hapering. Intussen lopen de zombies door op hun oude route.
     */
    perBeeld: 3000, //           zoveel vakjes per beeld (de hele kaart is er ongeveer 26000: klaar in een tiende tot een vijfde seconde)
    nieuweKaartBeelden: 8, //    na een nieuwe kaart zoekt elke zombie binnen zoveel beelden zijn weg opnieuw (een macht van 2)
  },

  /** Het kampvuur in het midden. Gaat het uit, dan is het game over. */
  kampvuur: {
    leven: 500,
    botsStraal: 26, //        hoe dicht de held en zombies bij het vuur kunnen komen
    kleinsteVlam: 0.35, //    zo klein is de vlam vlak voor hij dooft (1 = volle vlam)
    oplichtSeconden: 0.15, // zo lang licht het vuur op als het geraakt wordt
    /**
     * Herstellen (sinds 0.20.0). Overdag groeit het vuur langzaam vanzelf terug, maar niet verder dan de helft.
     * Met hout maak je het weer vol: loopt de held met een stam bij het vuur, dan gaat die erin (ook 's nachts).
     * Hij gooit er pas een stam in als er minstens een halve stam aan leven ontbreekt (zo verspil je geen hout).
     */
    vanzelfPerSeconde: 1, //  overdag zoveel leven per seconde erbij (van 0 tot de helft: ruim 4 minuten van de dag van 5)
    vanzelfTot: 0.5, //       vanzelf herstellen stopt bij dit deel van het leven
    houtHerstel: 50, //       één stam in het vuur: zoveel leven erbij (van de helft tot vol: 5 stammen)
    legBereik: 64, //         zo dicht bij het midden van het vuur gooit de held er vanzelf een stam in
  },

  /**
   * De nachten 1 tot en met 10 (hoofdstuk 5 van het plan). Na nacht 10 blijft nacht 10 terugkomen.
   * Per nacht: de duur, het aantal zombies, en de golf: welke soorten, in welke verhouding ("deel"), en hoe sterk ze die
   * nacht zijn. Sinds 0.37.0 komen daar vanaf latere nachten renners en kolossen bij (zie "zombieSoorten"): die nemen
   * een deel van de golf over, en zijn zo sterk als de loper van die nacht keer hun eigen factor.
   * munten 1.25 betekent: meestal 1, één op de vier keer 2.
   */
  nachten: [
    { duurSeconden: 75, aantal: 12, golf: [{ soort: 'loper', deel: 1, leven: 20, snelheid: 55, munten: 1 }] },
    { duurSeconden: 80, aantal: 16, golf: [{ soort: 'loper', deel: 1, leven: 22, snelheid: 56, munten: 1 }] },
    { duurSeconden: 85, aantal: 20, golf: [{ soort: 'loper', deel: 1, leven: 25, snelheid: 58, munten: 1 }] },
    { duurSeconden: 90, aantal: 26, golf: [{ soort: 'loper', deel: 1, leven: 28, snelheid: 60, munten: 1 }] },
    { duurSeconden: 95, aantal: 32, golf: [{ soort: 'loper', deel: 1, leven: 32, snelheid: 62, munten: 1.25 }] },
    { duurSeconden: 100, aantal: 38, golf: [{ soort: 'loper', deel: 1, leven: 36, snelheid: 64, munten: 2 }] },
    { duurSeconden: 105, aantal: 45, golf: [{ soort: 'loper', deel: 1, leven: 40, snelheid: 66, munten: 2 }] },
    { duurSeconden: 110, aantal: 52, golf: [{ soort: 'loper', deel: 1, leven: 45, snelheid: 68, munten: 2 }] },
    { duurSeconden: 115, aantal: 60, golf: [{ soort: 'loper', deel: 1, leven: 50, snelheid: 70, munten: 2 }] },
    { duurSeconden: 120, aantal: 70, golf: [{ soort: 'loper', deel: 1, leven: 56, snelheid: 72, munten: 2 }] },
  ] as readonly Nacht[],

  /** Regels die voor elke nacht gelden. */
  nacht: {
    eersteZombieNaSeconden: 2, // wachttijd voor de eerste zombie
    /** De zombies komen verspreid over dit deel van de nacht (0.85 = de eerste 85%). */
    verspreidOver: 0.85,
  },

  /**
   * De nachtplanner (sinds 0.34.0, deel B; verborgen). Tijdens de nacht meet het spel hoe sterk de verdediging aan elke
   * kant van het kamp is (noord, oost, zuid, west): muren en schutters op de muur of een toren. Bij zonsopgang kiest het
   * zo de kant voor de volgende nacht: vooral waar de verdediging zwak was. Zie src/systemen/nachtplan.ts.
   */
  nachtplan: {
    meetSeconden: 5, //          zo vaak meet het spel 's nachts de verdediging aan elke kant
    muurStralen: 6, //           per kant zoveel lijnen vanaf het vuur naar buiten: het deel dat een muur raakt, telt als "achter een muur"
    muurGewicht: 1, //           een kant helemaal achter een muur telt zo zwaar ...
    schutterGewicht: 0.5, //     ... en elke schutter op de muur of een toren (gemiddeld over de nacht) zo zwaar
    eenKantDeel: 0.6, //         staat minstens dit deel van alle verdediging aan één kant, dan komen ze daar niet vandaan
    herhaalStraf: 0.6, //        de kant van vorige nacht telt zoveel keer minder zwak (ze wisselen graag)
    willekeurigKans: 0.15, //    zo vaak een willekeurige (minder logische) kant
    groepVanafNacht: 3, //       pas vanaf deze nacht een grote groep (de eerste nachten zijn om te leren)
    groepDeel: 0.4, //           zoveel van de zombies komt samen in één grote groep van de hoofdkant ...
    groepMoment: 0.3, //         ... op dit deel van de nacht (0.3 = na 30% van de nacht) ...
    groepSeconden: 6, //         ... kort na elkaar, binnen zoveel seconden
    hoofdDeel: 0.5, //           van de losse zombies komt dit deel van de hoofdkant; de rest naar zwakte van de andere kanten
    afleidingVanafNacht: 6, //   vanaf deze nacht soms een afleiding ...
    afleidingKans: 0.4, //       ... zo vaak (per nacht)
    sluipers: [1, 5] as const, // na de grote groep sluipen er zoveel binnen vanaf een andere kant (kleinste, grootste) ...
    sluipNaSeconden: 20, //      ... zoveel seconden na de eerste van de grote groep ...
    sluipSeconden: 2, //         ... kort na elkaar, binnen zoveel seconden
    zichtKost: 30, //            voor een sluiper kost een vakje in het zicht van een uitkijktoren zoveel extra (een gewoon vakje kost 10)
  },

  /**
   * Verkenners (sinds 0.35.0, deel C): één per kant van het kamp, aan te stellen bij de verzamelpost. 's Nachts buiten
   * de kaart; overdag melden ze een grote groep die vannacht van hun kant komt, en 's nachts krijgt die groep een
   * groene pijl. Ze hebben altijd gelijk, maar zien alleen grote groepen.
   */
  verkenner: {
    zietVanaf: 10, //            een verkenner ziet alleen een groep van minstens zoveel zombies
    meldMoment: 0.55, //         in de tweede helft van de dag: na dit deel van de dag (0.55 = iets over de helft)
    meldSeconden: 4, //          zo lang blijft zijn melding staan
    meldTussen: 4.5, //          zoveel seconden tussen de meldingen van twee verkenners
    uitgangAfstand: 1100, //     zijn uitgang: zo ver van het vuur aan zijn kant (of minder, als er water of een berg is)
  },

  /**
   * De commandeur (sinds 0.36.0, deel D): één overlevende, gepromoveerd bij de barak. Hij vecht niet; 's nachts staat
   * hij bij het vuur en verdeelt hij de bewakers over de kanten waar zombies gespot zijn (gemeld door een wachter met
   * radio of een verkenner, of in zicht van een bewaker). Zie src/systemen/commandeur.ts.
   */
  commandeur: {
    beslisSeconden: 2, //        zo vaak kijkt hij opnieuw waar de bewakers moeten staan
    zicht: 260, //               een bewaker ziet (spot) een zombie binnen zoveel beeldpunten
    afwijken: { klein: 0.5, midden: 1, groot: 2 }, // hoe ver van zijn post: keer overlevenden.muurMeeloop
    rustSeconden: 6, //          "er even geen zombies": zo lang geen zombie in de buurt voordat een bewaker kogels haalt
    rustBereik: 1.5, //          "in de buurt": binnen zoveel keer het bereik van zijn wapen
    vuurAfstand: 34, //          zijn plek bij het vuur: zoveel voorbij de kring waar wachtenden zitten
    leidingSnelheid: 1.3, //     specialiteit Leiding: bewakers lopen 's nachts zoveel keer zo snel
    trainingSchade: 1.25, //     specialiteit Training: bewakers doen zoveel keer zoveel schade
    zuinigHonger: 0.8, //        specialiteit Zuinig: de hongerbalk van iedereen zakt zoveel keer zo snel (langzamer)
    // Sinds 0.47.0 (deel G): niet iedereen kan het meer. Af en toe zit er een commandeur bij een groep die naar het vuur
    // komt; hij werkt alleen met een radio, en er mogen er meer zijn.
    kans: 0.05, //               zoveel kans per groep die naar het vuur komt (0.05 = 5%)
    vanafNacht: 5, //            pas vanaf deze nacht
    bewakersPer: 4, //           elke commandeur (met radio) leidt zoveel bewakers (twee barakken); met twee twee keer zoveel
    postHoek: 0.45, //           met meer commandeurs: zoveel (radialen) uit elkaar bij het vuur
    gloedMaat: 110, //           de gloed om een commandeur die naar het vuur komt (tot je hem rekruteert)
  },

  /** Wat voor alle zombies geldt. Per soort staan de eigenschappen hieronder bij "zombieSoorten". */
  zombies: {
    // Sinds 0.54.0 (deel A): een gebouw op zijn weg naar het vuur. Moet hij er meer dan zoveel beeldpunten voor uitwijken,
    // dan slaat hij zich erdoorheen; anders loopt hij eromheen. (Hij loopt met zijn eigen straal plus 6 langs de hoek; dat
    // telt mee.) Hoger = zombies slaan minder gebouwen kapot.
    gebouwOpzij: 30,
    straal: 12, //              hoe groot een loper is bij botsen (een andere soort: keer zijn maat)
    maxTegelijk: 80, //         nooit meer zombies tegelijk op de kaart (voor oude telefoons)
    duwKracht: 0.5, //          hoe hard zombies elkaar opzij duwen (0 = niet, 1 = meteen helemaal)
    zichtSeconden: 0.25, //     zo vaak kijkt een zombie of er een muur tussen hem en de held staat (sinds 0.16.0)
    verBuitenBeeld: 300, //     zuinig (sinds 0.52.0): zo ver buiten beeld (beeldpunten) wordt een zombie maar om het beeld bijgewerkt
    verschijnSeconden: 0.4, //  zo lang duurt het verschijnen van een nieuwe zombie
    maxLichamen: 200, //        nooit meer lichamen tegelijk op de grond (de oudste verdwijnt dan)
    /**
     * Waar zombies verschijnen: nooit binnen de bouwgrens van het kamp plus verschijnBuitenGrens. Bij voorkeur uit het bos
     * (onder een boom), en dan niet verder dan verschijnBosDiepte voorbij die grens, zodat ze snel genoeg bij het kamp zijn.
     * Is daar geen bos, dan ergens in die ring rond het kamp (sinds 0.46.0; vroeger vanaf de rand van de kaart, maar de
     * kaart is nu veel groter). Sinds 0.46.0 is de bouwgrens 128 groter: verschijnBuitenGrens 420 (was 500), zodat ze
     * ongeveer even ver van het vuur verschijnen als vroeger (996 in plaats van 948).
     */
    verschijnBuitenGrens: 420,
    verschijnBosDiepte: 600,
    vluchtSnelheid: 1.8, //     bij zonsopgang vluchten ze zoveel keer zo snel als ze lopen naar de rand, en verdwijnen
  },

  /**
   * De zombiesoorten (sinds 0.37.0, deel E): één regel per soort, alle waarden op één plek. Per soort:
   * - leven, snelheid: zoveel keer die van een loper in dezelfde nacht (de lopers per nacht staan bij "nachten");
   * - schade: per klap aan de held, een overlevende of het vuur; muurSchade: per klap aan een muur, poort, toren of fakkel
   *   (sinds 0.43.0: loper 5, renner 3, kolos 20, baas 100, keer balans.gebouwSchade; een stuk houten muur heeft 100 leven);
   * - klappenPerSeconde; munten: zoveel keer de munten van een loper (die vind je bij het looten);
   * - maat: zoveel keer zo groot als een loper, ook bij botsen;
   * - lichtLokt: dom, loopt naar een fakkel in de buurt (verborgen);
   * - vanafNacht, deel, groei, maxDeel: vanaf die nacht is "deel" van de golf van deze soort, elke nacht "groei" meer, tot
   *   hooguit "maxDeel". De lopers vullen de rest. vanafNacht 0 = niet in de golf (de loper zit er altijd in; de baas komt
   *   apart, zie "bazenronde").
   * Een nieuwe soort: een regel hier, de naam in src/config/zombies.ts, teksten in nl.ts en en.ts, en een uiterlijk in
   * src/uiterlijk/zombieVerf.ts.
   */
  zombieSoorten: {
    loper: { leven: 1, snelheid: 1, schade: 10, muurSchade: 5, klappenPerSeconde: 1, munten: 1, maat: 1, lichtLokt: true, vanafNacht: 0, deel: 0, groei: 0, maxDeel: 0 },
    renner: { leven: 0.5, snelheid: 1.6, schade: 6, muurSchade: 3, klappenPerSeconde: 1.6, munten: 1, maat: 0.9, lichtLokt: true, vanafNacht: balans.rennersVanafNacht, deel: 0.1, groei: 0.03, maxDeel: 0.3 },
    kolos: { leven: 4, snelheid: 0.6, schade: 25, muurSchade: 20, klappenPerSeconde: 0.7, munten: 3, maat: 1.4, lichtLokt: true, vanafNacht: balans.kolossenVanafNacht, deel: 0.05, groei: 0.02, maxDeel: 0.15 },
    baas: { leven: balans.baasLeven, snelheid: 0.45, schade: 40, muurSchade: 100, klappenPerSeconde: 0.8, munten: 15, maat: 2.4, lichtLokt: false, vanafNacht: 0, deel: 0, groei: 0, maxDeel: 0 },
  } satisfies Record<ZombieNaam, ZombieWaarden>,

  /**
   * De bazenronde (sinds 0.37.0, deel E): elke zoveelste nacht komt er één enorme zombie, de baas (zijn eigenschappen
   * staan bij "zombieSoorten"). Hij walst door muren heen: hij loopt recht op het vuur af (alleen om rivier en bergen heen)
   * en slaat elke muur op zijn weg snel kapot. Bij het verschijnen: een melding, een brul en een groene pijl naar hem.
   */
  bazenronde: {
    elkeNacht: 10, //        nacht 10, 20, 30, ...
    moment: 0.3, //          hij verschijnt na dit deel van de nacht (0.3 = na 30%)
    groeiPerBaas: 0.25, //   elke volgende baas heeft zoveel meer leven (0.25 = een kwart meer dan de vorige)
    schudSeconden: 0.7, //   het beeld schudt even als hij verschijnt ...
    schudKracht: 0.006, //   ... zo hard
  },

  /** Munten. Sinds K1 laten zombies 's nachts geen munten meer vallen; munten vind je door te looten (K3). */
  munten: {
    pakBereik: 50, //          's nachts vliegen munten binnen deze afstand naar de held (de upgrade Muntmagneet maakt dit later groter)
    vliegSnelheid: 520, //     zo snel vliegt een munt naar de held (beeldpunten per seconde)
    wegspringen: [10, 30] as const, // zo ver springt een munt weg bij het vallen (kleinste, grootste)
    naarTellerSeconden: 0.45, // zo lang vliegt een munt van de held naar de teller
    maxTegelijk: 200, //       nooit meer munten tegelijk op de grond
  },

  /** Dag en nacht. */
  dagNacht: {
    overgangSeconden: 1.6, //  zo lang duurt het donker of licht worden
    nachtDonker: 0.93, //      hoe donker de nacht is (0 = niet, 1 = helemaal zwart). Sinds 0.9.0 (eerst 0.8): buiten het vuurlicht zie je zombies en bomen nog maar net
    dagGloed: 0.16, //         hoe warm en licht de dag is (een vleugje gloed over alles)
    vuurLicht: 300, //         straal van het licht rond het kampvuur (bij een vol vuur)
    heldLicht: 0, //           de held geeft zelf geen licht (K2); later geeft een lantaarn licht (K16)
    dagSeconden: 300, //       zo lang duurt een dag (5 minuten, sinds 0.12.1; was 150); daarna begint de nacht vanzelf ("Start de nacht" kan eerder)
    ochtendSeconden: 8, //     zo lang staat het bord "De zon komt op" er, als je niet zelf op "Naar de dag" drukt
  },

  /**
   * De klok (sinds 0.44.0, deel E). Een dag loopt van 06:00 tot 22:00 (dagNacht.dagSeconden, 5 minuten): eerst de
   * werktijd tot 18:00, dan de avond. Om 18:00 stoppen de dagwerkers, eet iedereen en gaat rond het vuur zitten; om
   * 22:00 begint de nacht (die loopt tot 06:00 en duurt zo lang als die nacht). Werk en avond samen = dagSeconden.
   */
  klok: {
    werkSeconden: 240, //  06:00 tot 18:00 (4 minuten)
    avondSeconden: 60, //  18:00 tot 22:00 (1 minuut)
    stapMinuten: 10, //    de klok in beeld springt per zoveel minuten (zuinig: niet elke seconde een nieuwe tekst)
  },

  /**
   * Bankjes rond het vuur (sinds 0.44.0, deel E): vanzelf, één per 2 mensen in het kamp (min tot max), om 's avonds op
   * te zitten. Niet op een gebouw of muur. Wie geen plek heeft, gaat naar de keuken, anders in het gras bij het vuur.
   */
  bankjes: {
    min: 4,
    max: 6,
    plekken: 2, //      zoveel mensen passen op een bankje
    afstand: 62, //     zo ver van de rand van het vuur (iets verder dan de kring waar wachtenden zitten)
    lengte: 30, //      zo lang is een bankje
    vrij: 16, //        zoveel ruimte moet er rond een bankje vrij zijn (geen gebouw, tent of muur)
    grasAfstand: 98, // in het gras: zo ver van de rand van het vuur (en tot 24 verder)
    schuif: 0.3, //     staat er iets op de plek van een bankje: zo ver schuift het op (deel van de afstand tot het volgende)
  },

  /** Een gevonden voorwerp groot in beeld, met een gloed in de kleur van de zeldzaamheid (B2). */
  vondst: {
    seconden: 2.6, //   zo lang blijft het plaatje groot staan (een tik kan eerder); daarna schuift het naar het vakje onderin
    groot: 2.4, //      zoveel keer zo groot als het vakje onderin
    gloedMaat: 300, //  zo groot is de gloed (beeldpunten, bij schaal 1)
    vliegSeconden: 0.45, // zo lang duurt het wegschuiven naar het vakje
    kaartSeconden: 4.5, // de voorwerpkaart (dubbel tikken, verzamelmenu) blijft zo lang staan; een tik kan eerder (sinds 0.30.0)
    dagOverzichtSeconden: 8, // het overzicht "Dit is er vandaag gevonden" blijft zo lang staan; een tik kan eerder
  },

  /**
   * Haalbaarheidstest (0.10.1): een losse testopstelling (alleen via het testmenu) met veel zombies, overlevenden
   * en muren, om te meten of grote kampen op een telefoon soepel kunnen. Geen spelonderdeel.
   */
  haalbaarheid: {
    standen: {
      licht: { zombies: 100, overlevenden: 30, muren: 80 },
      middel: { zombies: 200, overlevenden: 60, muren: 150 },
      zwaar: { zombies: 300, overlevenden: 100, muren: 200 },
    },
    duurSeconden: 60, //          na zoveel seconden verschijnt de samenvatting
    kaartMaat: 3200, //           de testkaart is zo groot (vierkant, beeldpunten)
    vakje: 32, //                 de routekaart rekent met vakjes van deze maat (100 x 100 = 10.000 vakjes)
    zombieSnelheid: 55,
    zombieLeven: 120, //         zo komen zombies langs de schutters tot bij de muren
    zombieSchade: 10, //          per klap op een muur, 1 klap per seconde
    zombieBijVuurSeconden: 2, //  wie zo lang bij het vuur staat, begint opnieuw aan de rand (zo blijft de drukte gelijk)
    muurLeven: 150,
    muurStuk: 64, //              lengte van één stuk muur
    overlevendeSnelheid: 70,
    denkSeconden: 0.5, //         zo vaak beslist een overlevende in beeld (twee keer per seconde)
    denkVerSeconden: 2, //        en buiten beeld
    schietBereik: 260,
    schietSeconden: 1.5,
    schietSchade: 15,
    verWegElke: 4, //             zombies buiten beeld: elk zoveelste beeld bijwerken (met een grotere tijdstap)
    routeHooguitPerSeconde: 2, // de routekaart opnieuw berekenen (na een kapotte muur) hooguit zo vaak
    zooms: [1, 0.6, 0.35] as const, // de knop "Zoom" wisselt tussen deze standen
  },

  /** Versiecontrole: staat er een nieuwere versie online, dan verschijnt overdag of in de pauze een bordje "Nu laden" / "Later". */
  versie: {
    kijkElkeMinuten: 5, //     zo vaak kijken of er een nieuwe versie is
  },

  /** Pijltjes aan de schermrand voor zombies buiten beeld. */
  pijltjes: {
    marge: 14, //        afstand tot de schermrand
    maxAfstand: 900, //  zombies verder dan dit buiten beeld krijgen een vaag pijltje
    vuurAanvalSeconden: 1.2, // de rode pijl naar het vuur blijft zo lang na de laatste klap op het vuur
    // Sinds 0.38.0 standaard aan: alleen pijlen naar zombies die gemeld zijn (door een wachter met radio of een verkenner),
    // en een klein pijltje naar een zombie die in de buurt komt van een stuk muur waar een bewaker staat. Op false zie je
    // weer een pijltje naar elke zombie buiten beeld. (In het testmenu is er een schakelaar.)
    alleenGemeld: true,
    bijBewaker: 220, // zo dicht bij een bewaker op de muur krijgt een zombie een pijltje (alleen met alleenGemeld)
  },

  /**
   * Verborgen testmenu: altijd op proeflinks en op je eigen computer.
   * Op het vaste adres na één keer openen met ?test (dat onthoudt het toestel, tot "Testmodus uit").
   */
  testmenu: {
    springNacht: [5, 10] as const, // knoppen "Spring naar nacht ..."
    extraMunten: 100, //            knop "+100 munten"
    extraKogels: 50, //             knop "+50 kogels"
    lichamen: 10, //                knop "10 lichamen neerleggen" (alleen overdag)
    extraXp: 100, //                knop "+100 XP"
    gebaarTikken: 5, //             zo vaak snel tikken op het nachtnummer zet de testmodus aan
    gebaarBinnenSeconden: 2, //     binnen deze tijd
    gebaarVasthoudSeconden: 2, //   of zo lang je vinger op het nachtnummer houden (werkt ook in de iPhone-app)
    heldBijnaDoodProcent: 10,
    tikken: 3, //            zo vaak snel tikken op de levensbalk om het te openen
    binnenSeconden: 1.2, //  binnen deze tijd
    tijdVersnelling: 3,
    zwareTest: 200, //              knop "Zware test": zoveel zombies tegelijk (boven het gewone maximum)
    verschijnplekken: 40, //        knop "Toon verschijnplekken": zoveel plekken laten zien
    fakkelsAantal: 10, //           knop "+10 fakkels" (sinds 0.19.0): zoveel losse fakkels in een kring rond het kamp
    fakkelsStraal: 420, //          zo ver van het vuur staat die kring
    taakgebouwenAfstand: 330, //    "Bouw taakgebouwen" (sinds 0.21.0): zo ver van het vuur (schuin, in vier richtingen)
    uitkijkAfstand: 260, //        "Bouw torens" (sinds 0.29.0): de uitkijktoren zo ver rechtsboven het vuur
    ringStraal: 230, //             knop "Ommuring rond het vuur" (sinds 0.16.0): zo ver van het vuur staat de ring
    verschijnplekkenSeconden: 5, // en zo lang
    verschijnplekkenZoom: 0.15, //  zo ver uitgezoomd (verder dan normaal), zodat je ze ziet
    alleGloedenSeconden: 1.6, //    knop "Toon alle gloeden": zo lang staat elke zeldzaamheid in beeld
    extraLappen: 10, //            knop "+10 lappen" (in de handen van de held)
    extraEten: 3, //               knop "+3 eten" (in de handen van de held, wat niet past in de proviand)
    extraHout: 20, //               knop "+20 hout" (in de opslag, of in de handen als er nog geen opslag is)
    extraSteen: 30, //              knop "Geef 30 steen" (sinds 0.26.0; in de opslag, of in de handen)
    /** Sinds 0.50.0 (extra deel B): de gracht van het testmenu (zo ver onder het vuur, zo lang) en het kanaal (begint zo ver van het vuur). */
    grachtAfstand: 250,
    grachtLengte: 300,
    kanaalBegin: 150,
    /** Sinds 0.51.0 (extra deel C): zoveel volle munitiekisten bij de ommuring, en zoveel fakkels in bomen rond het kamp. */
    munitiekisten: 4,
    boomFakkels: 5,
    /** Sinds 0.53.0 (deel J): zoveel vallen in een kring rond het vuur, zo ver ervan (op de weg van de zombies). */
    vallen: 6,
    vallenStraal: 330,
    extraSchroot: 10, //            knop "Geef schroot" (sinds 0.32.0)
    mastAfstand: 230, //            knop "Bouw omroepmast" (sinds 0.32.0): de mast zo ver linksboven het vuur
    groeiKeer: 30, //               knop "Bomen sneller laten groeien": zoveel keer zo snel
    extraZombies: 10,
    vuurBijnaOpProcent: 5,
  },

  /**
   * Muur van hout (K9 en K10). Sinds 0.8.1 trek je een vloeiende muur: hij volgt je duim, licht gladgestreken, en
   * wordt verdeeld in gelijke stukken van ongeveer één vakje lang (elk stuk kost evenveel hout).
   * Balans in het plan: 10 hout en 150 leven per 2 vakjes, dus per stuk van 1 vakje de helft.
   */
  /**
   * De poort (sinds 0.18.1): twee stukken muur worden samen een poort (twee deuren). Overdag open (iedereen
   * loopt erdoor), 's nachts dicht (zombies slaan hem kapot zoals een muur). Je loopt er niet overheen en er komt
   * geen trap bij.
   */
  poort: {
    hout: 10, //   zoveel hout kost één deur (een poort heeft er twee, samen 20 hout; een stuk muur kost 8)
    leven: gebouwLeven.poort, // zoveel leven heeft één deur (sinds 0.43.0 uit gebouwLeven)
    // Sinds 0.26.4 altijd dicht; hij gaat open als de held of een overlevende erdoor wil.
    openAfstand: 30, // staat iemand (op de grond) zo dicht voor de poort (vanaf de muurrand), dan gaat de deur open
    sluitNa: 0.8, //    seconden nadat er niemand meer voor staat, gaat hij weer dicht
    zwaaiSeconden: 0.28, // sinds 0.38.0: zo lang duurt het open- of dichtslaan van een deur (hij zwaait naar buiten)
  },

  /**
   * Fakkels (sinds 0.19.0). Een losse fakkel zet je zelf neer (bord "Bouwen"); hij brandt altijd tot een zombie hem
   * kapotslaat. Muurfakkels zet het spel zelf op de muur (zoals de trappen). 's Nachts geven ze licht.
   * Verborgen (nergens uitgelegd): licht trekt zombies aan (zie zombies.ts: lichtLokt).
   */
  fakkel: {
    hout: 1, //              een losse fakkel kost zoveel hout
    lappen: 1, //            en zoveel lappen
    leven: gebouwLeven.fakkel, // zoveel leven heeft een losse fakkel (sinds 0.43.0 uit gebouwLeven)
    maat: 22, //             zo groot is een losse fakkel (bij botsen en plaatsen)
    licht: 260, //           straal van het licht van een fakkel 's nachts (het kampvuur: 300). Sinds 0.23.0 dubbel (was 130)
    lokAfstand: 380, //      een zombie die licht ziet binnen deze afstand, loopt erheen (losse fakkel: hij slaat hem kapot)
    // Volgorde (sinds 0.26.4): de held dichtbij gaat voor alles, daarna het kampvuur als dat dichtbij is, pas daarna een
    // fakkel. Een zombie binnen vuurVoorrang van het vuur laat fakkels links liggen, behalve als hij er vlak langs loopt.
    vuurVoorrang: 520, //    binnen deze afstand van het kampvuur gaat een zombie naar het vuur, niet naar een fakkel
    langsAfstand: 110, //    behalve een fakkel binnen deze afstand (hij loopt er vlak langs): die slaat hij toch
    muurAfstand: 230, //     om de zoveel beeldpunten zet het spel een fakkel op een muur (minstens één per getrokken muur). Sinds 0.19.1 in beeldpunten (was 3,5 trapafstanden, ongeveer 900): de testring van 23 stukken krijgt er nu 6
    // Een fakkel in een boom (sinds 0.51.0, extra deel C): zet je hem neer vlak bij het midden van een boom, dan hangt hij
    // in de boom. Verborgen: kleine domme zombies gaan eronder staan (hooguit onderBoom per fakkel), de rest loopt door.
    // Alleen een kolos slaat hem eruit. Een boom met een fakkel wordt niet omgehakt.
    boomGrijp: 30, //        zo dicht bij het midden van een boom hangt de fakkel in de boom (niet op de grond)
    onderBoom: 3, //         hooguit zoveel kleine domme zombies onder één fakkel in een boom
    onderAfstand: 24, //     zo ver van het midden van de boom blijven ze staan (onder de kruin)
  },

  /**
   * Herstellen (stap K11, sinds 0.24.0). Overdag herstelt de held met hout een beschadigd bouwwerk als hij ertegenaan
   * staat; bouwers doen het met hout uit de opslag als er geen bouwtekening meer af te maken is. Eén stam geeft het
   * volle leven gedeeld door wat het bouwwerk aan hout kost: helemaal herstellen kost nooit meer dan opnieuw bouwen.
   * Geen lappen nodig. 's Nachts niet (net als bouwen). De regels staan in systemen/herstel.ts.
   */
  /** Vastzitten (sinds 0.24.1, zie systemen/vastzitten.ts): eenvoudig om iets heen lopen, tot er echt padzoeken is. */
  vastzitten: {
    seconden: 1.2, //      zo lang meten we of hij vooruitkomt
    minDeel: 0.3, //       komt hij in die tijd minder ver dan dit deel van wat hij kan lopen, dan zit hij vast
    omwegSeconden: 1.4, // zo lang loopt hij dan schuin opzij
    omwegHoek: 1.2, //     zo schuin (radialen, ongeveer 70 graden) de eerste keer
    extraHoek: 0.35, //    en zoveel schuiner bij elke volgende keer achter elkaar (tot ruim haaks)
  },
  /**
   * Herstellen (sinds 0.43.0, deel D): alleen met een hamer. Per stuk hout (of steen, bij steen) komt er zoveel leven bij
   * als de hamer geeft (uitrusting.hamer: wit 10 tot oranje 40). De held en bouwers. De held gebruikt eerst wat hij
   * draagt; heeft hij niets bij zich en staat hij stil bij het beschadigde bouwwerk, dan komt het uit de opslag. Zit er
   * niets in de opslag, dan zie je een rode "-0" en herstelt er niets. De regels staan in systemen/herstel.ts.
   */
  herstel: {
    tentLeven: gebouwLeven.tent, //         zoveel leven heeft een tent
    hutLeven: gebouwLeven.hut, //           zoveel leven heeft een houten hut (sinds 0.33.0)
    proviandLeven: gebouwLeven.proviand, // de proviandkist
    proviandHutLeven: gebouwLeven.hut, //   de proviandhut (een houten hut)
    keukenLeven: gebouwLeven.keuken, //     de keuken (sinds 0.44.0)
    levenSeconden: 3, //   een tik op een bouwwerk overdag of in de bouwstand: zo lang blijft zijn leven zichtbaar
    flitsSeconden: 0.15, // zo lang licht een bouwwerk op als er hout of steen in gaat
    leegSeconden: 1.5, //  staat de held te herstellen zonder hout of steen: om de zoveel seconden een rode "-0"
    hamerHintSeconden: 25, // staat de held zonder hamer bij iets beschadigds: hooguit om de zoveel seconden "Hamer nodig"
  },

  /**
   * Verbruik zichtbaar (sinds 0.43.0, deel D): "-1" met een icoontje waar iets verbruikt wordt (bouwen, herstellen, eten,
   * fakkels; niet bij schieten), en "+10" met een hartje bij herstellen. Alleen als het in beeld is.
   */
  verbruik: {
    seconden: 1.1, // zo lang zweeft het omhoog en vervaagt het
    hoogte: 26, //   zo ver omhoog
    max: 14, //      hooguit zoveel tegelijk in beeld (de oudste verdwijnt)
  },

  /**
   * Bessen (sinds 0.43.0, deel D): struiken in het bos en op open plekken (een vast toeval). Een looter met "Bessen" of
   * "Beide" plukt ze en brengt ze als eten naar de proviand. Een geplukte struik draagt na een paar dagen weer vrucht.
   */
  bessen: {
    aantal: 40, //          zoveel struiken op de kaart
    eten: 2, //             zoveel eten (blikjes) geeft één volle struik
    plukSeconden: 2, //     zo lang plukt een looter een struik leeg
    terugNaDagen: 3, //     zoveel dagen na het plukken zitten er weer bessen aan
    afstandKamp: 420, //    niet dichter bij het kampvuur dan dit
    tussen: 110, //         zo ver staan twee struiken minstens uit elkaar
    zoekAfstand: 1600, //   een looter zoekt struiken binnen deze afstand van de verzamelpost
    maat: 16, //            zo groot is een struik (straal, om te plaatsen)
  },

  muur: {
    // Sinds 0.16.0 zijn muren breed genoeg om erop te lopen (eerst 12 dik, 5 hout, 75 leven). Dikker kost meer hout
    // en is ook sterker (leven in dezelfde verhouding als het hout).
    houtPerStuk: 8,
    lappenPerStuk: 1, //      sinds 0.19.0 kost elk stuk muur ook een lap (voor de muurfakkels), ook stukken zonder fakkel
    leven: gebouwLeven.muur, // sinds 0.43.0 uit gebouwLeven (was 120)
    dikte: 30, //             zo dik (voor botsen en om op te lopen)
    opMuurMarge: 3, //        op de muur blijft het midden van de held zoveel binnen de rand
    trapAfstand: 256, //      om de zoveel beeldpunten langs een muur maakt het spel een trap (minstens één per getrokken muur)
    trapLengte: 46, //        zo lang is een trap langs de muur (van de grond tot boven op de muur)
    trapBreedte: 18, //       zo ver steekt een trap uit de muur
    binnenRaster: 16, //      de binnenkant van een ommuring wordt uitgerekend op vakjes van deze maat (alleen als er iets aan de muren verandert)
    paalVanafGraden: 40, //  sinds 0.18.0: draait de muur op een knik meer dan dit, dan staat er een paal (anders een naad)
    opMuurSchaal: 1.15, //    zo veel groter ziet de held eruit als hij op de muur staat (hoger, dichter bij de camera)
    gladStraal: 40, //        zo ver (beeldpunten op de kaart) wordt je duimspoor uitgemiddeld: geen bibberlijn, geen scherpe hoekjes
    aansluitBeeldpunten: 28, // begin of eind je zo dicht (op het scherm) bij het uiteinde van een muur, dan sluit hij daar aan
    maxKnik: 40, //           tussen twee stukken van één muur knikt hij hooguit zoveel graden (scherper wordt rond gemaakt)
    minHoek: 25, //           twee muren die op elkaar aansluiten (ook een T-splitsing) mogen niet scherper dan zoveel graden op elkaar staan: dan liggen ze bijna op elkaar (sinds 0.12.0; op het knooppunt staat een paal)
  },

  /** Toren. */
  toren: {
    prijs: 35,
    prijsStijgingPerToren: 10, // elke volgende toren is zoveel munten duurder
    schade: 8,
    schotenPerSeconde: 1.5,
    bereik: 200,
  },

  /** Upgrades in de ochtend. Je krijgt er steeds twee willekeurige te zien. */
  upgrades: {
    scherpereKogels: { schadeProcent: 25 },
    snelleTrekker: { schotenProcent: 20 },
    extraSchutter: { extraKogels: 1 },
    lichteSchoenen: { snelheidProcent: 15 },
    // Niet meer in gebruik (sinds K-koerswijziging, besluit 1): de ochtend-upgradekeuze is vervangen door ervaringspunten.
    // groterVuur was een van de kaarten waaruit je 's ochtends koos: het vuur kreeg 100 leven extra en was weer helemaal heel.
    groterVuur: { extraLeven: 100 }, //       en het vuur is weer helemaal heel
    sterkeMuren: { levenProcent: 30 },
    betereTorens: { schadeProcent: 20 },
    taaieHeld: { sneller: 1, extraLeven: 20 }, // 1 seconde sneller terug
    muntmagneet: { bereikProcent: 50 },
  },
  /**
   * Feedback van spelers (sinds 0.22.0): het bordje op het pauzebord en het eindpunt in de Worker (worker/index.ts).
   * De Worker gebruikt dezelfde getallen, zodat spel en server altijd gelijk controleren.
   */
  feedback: {
    adres: '/api/feedback', // waar het spel het bericht heen stuurt (dezelfde site)
    maxTekens: 1000, //       langste bericht
    maxNaam: 40, //           langste naam
    perUur: 3, //             hooguit zoveel berichten per toestel per uur (spamgrens)
    perDag: 300, //           hooguit zoveel berichten per dag van alle spelers samen (noodrem tegen een vloed)
    wachtrijMax: 10, //       hooguit zoveel berichten bewaard op de telefoon als er geen internet is
    wachtSeconden: 8, //      zo lang wachten op de server; daarna "later versturen"
    bedanktSeconden: 1.6, //  zo lang staat "Bedankt!" in beeld
  },

  /**
   * Geluid (sinds 0.13.0). De meeste geluiden zijn met code gemaakt (src/systemen/geluidMaker.ts); sinds 0.13.1
   * komen kreunen, vuur en mes uit opnames (CC0, public/geluid/, herkomst in docs/GELUID-HERKOMST.md).
   * Per soort: volume (0 tot 1), hooguit zoveel tegelijk, een beetje verschil in toonhoogte (variatie), en de
   * luidheid: hoe ver het geluid in de wereld reikt (beeldpunten). De luidheid doet nu nog niets; later kan een schot
   * zombies in de buurt lokken (en een geluiddemper de luidheid kleiner maken). 0 = geen geluid in de wereld (borden).
   */
  geluid: {
    volume: 0.8, //          alles samen
    maxTegelijk: 12, //       hooguit zoveel geluiden tegelijk (bij veel zombies vallen de rest weg)
    hoorBereik: 900, //       verder weg dan dit (beeldpunten van de held) hoor je niets meer
    panBreedte: 600, //       zo ver opzij klinkt een geluid helemaal links of rechts (tot panMax)
    panMax: 0.6,
    vuurZacht: 0.04, //       het rustig brandende vuur, ver weg (op de achtergrond)
    vuurDichtbij: 0.25, //    en vlak bij het vuur (niet hard)
    vuurBereik: 700, //       vanaf deze afstand is het vuur op zijn zachtst
    kreunElke: [3, 7], //     's nachts kreunt er zo vaak (seconden, willekeurig) een zombie in de buurt
    /** Opnames per geluid (bestandsnamen zonder .kgl in public/geluid/); bij meer dan één kiest het spel er willekeurig een. */
    opnames: {
      kreun: ['kreun-16', 'kreun-17', 'kreun-18', 'kreun-21'],
      dood: ['dood-5', 'dood-11', 'dood-24'], // sinds 0.13.2 (het gemaakte stervensgeluid klonk als een scheet)
      looten: ['looten-1', 'looten-2', 'looten-3'], // sinds 0.14.0: zacht geritsel van stof (het gemaakte was te lomp)
      vuur: ['vuur'],
      mes: ['mes-1', 'mes-2'],
      brul: ['kreun-16', 'kreun-21'], // sinds 0.37.0: de baas (dezelfde opnames als het gekreun, veel lager; zie "toon")
    } as Partial<Record<GeluidNaam, readonly string[]>>,
    vuurOverloop: 0.5, //     het eind van de vuuropname loopt in zoveel seconden zacht over in het begin (naadloze lus)
    /** Muziek: overdag een rustig stuk, 's nachts geen muziek (alleen vuur en zombies). Pas geladen als de muziek aan staat. */
    muziek: {
      bestand: 'muziek-dag.mp3',
      volume: 0.15, //        heel zacht, op de achtergrond (0.13.1: 0,35, te hard)
      faadSeconden: 4, //     zo lang duurt het zacht in- en uitgaan bij dag en nacht
    },
    soorten: {
      schot: { volume: 0.7, maxTegelijk: 4, variatie: 0.05, luidheid: 700 },
      mes: { volume: 0.55, maxTegelijk: 2, variatie: 0.08, luidheid: 60 },
      bijl: { volume: 0.6, maxTegelijk: 2, variatie: 0.06, luidheid: 120 },
      hakken: { volume: 0.6, maxTegelijk: 2, variatie: 0.06, luidheid: 250 },
      boomValt: { volume: 0.7, maxTegelijk: 2, variatie: 0.04, luidheid: 400 },
      kreun: { volume: 0.5, maxTegelijk: 1, variatie: 0.08, luidheid: 0 },
      // De brul van de baas (sinds 0.37.0): overal te horen, een kreun op 0,55 keer de toonhoogte (diep en langzaam).
      brul: { volume: 1, maxTegelijk: 1, variatie: 0, luidheid: 0, toon: 0.55 },
      geraakt: { volume: 0.45, maxTegelijk: 4, variatie: 0.12, luidheid: 0 },
      dood: { volume: 0.45, maxTegelijk: 2, variatie: 0.08, luidheid: 0 },
      vuur: { volume: 1, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      looten: { volume: 0.35, maxTegelijk: 1, variatie: 0.06, luidheid: 0 },
      vondst_gewoon: { volume: 0.6, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      vondst_ongewoon: { volume: 0.6, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      vondst_zeldzaam: { volume: 0.6, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      vondst_episch: { volume: 0.65, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      vondst_legendarisch: { volume: 0.7, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      houtLeggen: { volume: 0.5, maxTegelijk: 2, variatie: 0.1, luidheid: 0 },
      // Graven met een schep (sinds 0.50.0): zacht, en hooguit twee tegelijk (er kunnen meer bouwers graven).
      graven: { volume: 0.4, maxTegelijk: 2, variatie: 0.12, luidheid: 0 },
      stukAf: { volume: 0.55, maxTegelijk: 2, variatie: 0.05, luidheid: 0 },
      lap: { volume: 0.4, maxTegelijk: 2, variatie: 0.1, luidheid: 0 },
      eten: { volume: 0.5, maxTegelijk: 1, variatie: 0.05, luidheid: 0 },
      levelUp: { volume: 0.55, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      aansluiten: { volume: 0.6, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      // De sirene van de omroepmast (sinds 0.32.0): overal te horen (zonder plek gespeeld).
      sirene: { volume: 0.45, maxTegelijk: 1, variatie: 0, luidheid: 2000 },
      nacht: { volume: 0.6, maxTegelijk: 1, variatie: 0, luidheid: 0 },
      dag: { volume: 0.55, maxTegelijk: 1, variatie: 0, luidheid: 0 },
    } satisfies Record<GeluidNaam, { volume: number; maxTegelijk: number; variatie: number; luidheid: number; toon?: number }>,
  },
} as const;

/** Handige afgeleide maten van de kaart. */
export const kaartMaat = {
  breedte: instellingen.kaart.vakjeGrootte * instellingen.kaart.vakjesBreed,
  hoogte: instellingen.kaart.vakjeGrootte * instellingen.kaart.vakjesHoog,
};
