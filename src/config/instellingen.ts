// ============================================================================
//  ALLE SPELWAARDEN VAN LAATSTE KAMP
//  Pas hier gerust getallen aan. Verander alleen de getallen, niet de namen.
//  Lijsten met 10 getallen gaan over nacht 1 tot en met 10 (van links naar rechts).
//
//  Let op: in stap 1 worden alleen de kaart en het kampvuur gebruikt.
//  De rest staat er al, zodat alle waarden vanaf het begin op één plek staan.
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
  },

  /** Het kampvuur in het midden. Gaat het uit, dan is het game over. */
  kampvuur: {
    leven: 500,
    botsStraal: 26, // hoe dicht de held bij het vuur kan komen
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
