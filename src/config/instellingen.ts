// ============================================================================
//  ALLE SPELWAARDEN VAN LAATSTE KAMP
//  Pas hier gerust getallen aan. Verander alleen de getallen, niet de namen.
//  Lijsten met 10 getallen gaan over nacht 1 tot en met 10 (van links naar rechts).
//
//  Nog niet alles wordt al gebruikt (schieten, munten en nachten komen later).
//  Die waarden staan er al, zodat alles vanaf het begin op één plek staat.
// ============================================================================

export const instellingen = {
  /** De speelkaart. Afstanden zijn in beeldpunten. */
  kaart: {
    vakjeGrootte: 64, //  grootte van één vakje in het raster (voor muren en torens)
    vakjesBreed: 40, //   aantal vakjes in de breedte
    vakjesHoog: 40, //    aantal vakjes in de hoogte
  },

  /** Waar je mee begint. */
  start: {
    munten: 20,
  },

  /** Het scherm. */
  scherm: {
    /** Hoe scherp het beeld maximaal is (x schermpixels). Lager = sneller op oude telefoons. */
    maxScherpte: 3,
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

  /** De camera. */
  camera: {
    /** Hoe snel de camera de held bijhoudt: 1 = meteen, kleiner = meer na-ijlen. */
    naIjlen: 0.12,
  },

  /** De held. */
  held: {
    leven: 100,
    snelheid: 160, //             maximale loopsnelheid, beeldpunten per seconde
    straal: 14, //                hoe groot de held is bij botsen
    draaiSnelheid: 12, //         hoe snel hij omdraait naar zijn looprichting (hoger = sneller)
    startAfstand: 80, //          hoe ver naast het kampvuur hij begint
    schade: 10, //                per kogel
    schotenPerSeconde: 2,
    bereik: 220, //               hoe ver de held kan schieten
    terugkomenNaSeconden: 5, //   wachttijd na doodgaan
    muntBereik: 90, //            munten binnen deze afstand vliegen naar de held
    richtHoek: 0.35, //           hij schiet pas als hij zo goed als naar zijn doel kijkt (hoek, 0.35 = 20 graden)
    oplichtSeconden: 0.15, //     zo lang licht de held op (roest) als een zombie hem slaat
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

  /** Het kampvuur in het midden. Gaat het uit, dan is het game over. */
  kampvuur: {
    leven: 500,
    botsStraal: 26, //        hoe dicht de held en zombies bij het vuur kunnen komen
    kleinsteVlam: 0.35, //    zo klein is de vlam vlak voor hij dooft (1 = volle vlam)
    oplichtSeconden: 0.15, // zo lang licht het vuur op als het geraakt wordt
  },

  /**
   * Proefgolf: alleen tot stap 7, daarna komen de echte nachten.
   * Begonnen met de waarden van nacht 1.
   */
  proefgolf: {
    aantal: 12, //            zoveel zombies komen er
    tussenSeconden: 2.5, //   tijd tussen twee zombies
    eersteNaSeconden: 2, //   wachttijd voor de eerste zombie
    leven: 20,
    snelheid: 55, //          beeldpunten per seconde
  },

  /** De nachten. */
  nacht: {
    duurSeconden: [75, 80, 85, 90, 95, 100, 105, 110, 115, 120],
    /** Extra munten na een overleefde nacht: basis + perNacht x nachtnummer. */
    bonusBasis: 10,
    bonusPerNacht: 5,
  },

  /** Gewone zombies, per nacht. */
  zombies: {
    aantal: [12, 16, 20, 26, 32, 38, 45, 52, 60, 70],
    leven: [20, 22, 25, 28, 32, 36, 40, 45, 50, 56],
    snelheid: [55, 56, 58, 60, 62, 64, 66, 68, 70, 72], // beeldpunten per seconde
    /** Munten per dode zombie, gemiddeld. 1.25 betekent: meestal 1, één op de vier keer 2. */
    munten: [1, 1, 1, 1, 1.25, 2, 2, 2, 2, 2],
    schade: 10, //          per klap
    klappenPerSeconde: 1,
    straal: 12, //              hoe groot een zombie is bij botsen
    maxTegelijk: 80, //         nooit meer zombies tegelijk op de kaart (voor oude telefoons)
    duwKracht: 0.5, //          hoe hard zombies elkaar opzij duwen (0 = niet, 1 = meteen helemaal)
    verschijnSeconden: 0.4, //  zo lang duurt het verschijnen van een nieuwe zombie
    jaagAfstand: 170, //        is de held dichterbij dan dit, dan gaat een zombie achter hem aan
  },

  /** Pijltjes aan de schermrand voor zombies buiten beeld. */
  pijltjes: {
    marge: 14, //        afstand tot de schermrand
    maxAfstand: 900, //  zombies verder dan dit buiten beeld krijgen een vaag pijltje
  },

  /**
   * Verborgen testmenu: altijd op proeflinks en op je eigen computer,
   * op het vaste adres alleen met ?test erachter.
   */
  testmenu: {
    heldBijnaDoodProcent: 10,
    tikken: 3, //            zo vaak snel tikken op de levensbalk om het te openen
    binnenSeconden: 1.2, //  binnen deze tijd
    tijdVersnelling: 3,
    extraZombies: 10,
    vuurBijnaOpProcent: 5,
  },

  /** Muur (één vakje). */
  muur: {
    prijs: 8,
    leven: 150,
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
    groterVuur: { extraLeven: 100 }, //       en het vuur is weer helemaal heel
    sterkeMuren: { levenProcent: 30 },
    betereTorens: { schadeProcent: 20 },
    taaieHeld: { sneller: 1, extraLeven: 20 }, // 1 seconde sneller terug
    muntmagneet: { bereikProcent: 50 },
  },
} as const;

/** Handige afgeleide maten van de kaart. */
export const kaartMaat = {
  breedte: instellingen.kaart.vakjeGrootte * instellingen.kaart.vakjesBreed,
  hoogte: instellingen.kaart.vakjeGrootte * instellingen.kaart.vakjesHoog,
};
