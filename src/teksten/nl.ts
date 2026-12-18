// ALLE teksten die de speler ziet, in het Nederlands.
// Wil je later vertalen, dan maak je een kopie (bijvoorbeeld en.ts) met dezelfde namen.

export const teksten = {
  naam: 'Laatste Kamp',
  titel: 'LAATSTE KAMP',
  ondertitel: 'Het vuur brandt nog.',
  laden: 'Het vuur wordt aangestoken…',
  draaiTelefoon: 'Houd je telefoon rechtop.',
  vuur: 'VUUR',
  nacht: (nummer: number) => `NACHT ${nummer}`,
  dag: (nummer: number) => `DAG ${nummer}`,
  startNacht: 'Start de nacht',
  pauze: 'Pauze',
  verder: 'Verder',
  pauzeKnop: 'II',
  testmodusAan: 'Testmodus aan',
  /** Op het pauzebord, bijvoorbeeld "v0.2.0 · 17 dec". */
  versie: (nummer: string, datum: string) => `v${nummer} · ${datum}`,
  nieuweVersie: {
    kop: 'Nieuwe versie beschikbaar',
    nuLaden: 'Nu laden',
    later: 'Later',
  },
  /** De held kan niet meer kogels dragen: de rest blijft in het lichaam. */
  kogelsVol: 'Vol: de rest blijft liggen',
  /** Eten (B3). */
  etenVol: 'Handen vol eten: de rest blijft liggen',
  etenGelegd: (aantal: number) => `+${aantal} eten in de tent`,
  gegeten: 'Gegeten',
  nietGegeten: 'Vandaag niets gegeten',
  /** Wat je vond bij het looten, bijvoorbeeld "+3 kogels, +1 munt". */
  buit: (kogels: number, munten: number, eten = 0) => {
    const delen: string[] = [];
    if (eten > 0) delen.push(`+${eten} eten`);
    if (kogels > 0) delen.push(`+${kogels} ${kogels === 1 ? 'kogel' : 'kogels'}`);
    if (munten > 0) delen.push(`+${munten} ${munten === 1 ? 'munt' : 'munten'}`);
    return delen.length > 0 ? delen.join(', ') : 'Niets gevonden';
  },
  /** Overdag onder het dagnummer: hoe lang het nog licht is. */
  nachtValt: (seconden: number) => `De nacht valt over ${Math.floor(seconden / 60)}:${String(seconden % 60).padStart(2, '0')}`,
  gedoofd: 'Het vuur is gedoofd.',
  opnieuw: 'Opnieuw',
  terugOver: (seconden: number) => `Terug over ${seconden}`,
  zonOp: {
    kop: 'De zon komt op',
    verslagen: (aantal: number) => `Zombies verslagen: ${aantal}`,
    gevlucht: (aantal: number) => `Zombies gevlucht: ${aantal}`,
    naarDag: 'Naar de dag',
  },
  wapens: {
    pistool: 'Pistool',
    mes: 'Mes',
    bijl: 'Hakbijl',
  },
  /** Bij zonsopgang na nacht 1. */
  bijlGevonden: 'Hakbijl gevonden!',
  /** De zeldzaamheid onder een gevonden voorwerp. */
  zeldzaamheid: {
    gewoon: 'Gewoon',
    ongewoon: 'Ongewoon',
    zeldzaam: 'Zeldzaam',
    episch: 'Episch',
    legendarisch: 'Legendarisch',
  },
  xp: (aantal: number) => `+${aantal} XP`,
  verbeterpunt: 'Level up!',
  /** Het bord "Held": verbeterpunten besteden. */
  held: {
    knop: (punten: number) => (punten > 0 ? `Held (${punten})` : 'Held'),
    kop: 'Held',
    punten: (aantal: number) => `Verbeterpunten: ${aantal}`,
    leven: (leven: number) => `Leven ${leven}`,
    snelheid: (procent: number) => `Snelheid +${procent}%`,
    dragen: (stammen: number) => `Dragen ${stammen}`,
    niveau: (niveau: number, max: number) => `${niveau}/${max}`,
    erbij: '+',
    eraf: '−',
    klaar: 'Klaar',
  },
  zombies: {
    loper: 'Loper',
  },
  testLabel: 'TEST',
  /** Bouwen (K9 en K10). Prijzen handgeschreven op het bord. */
  bouwen: {
    knop: 'Bouwen',
    kop: 'Bouwen',
    opslag: 'Opslag',
    muur: 'Muur',
    weghalen: 'Weghalen',
    sluiten: 'Sluiten',
    opslagPrijs: (hout: number) => `${hout} hout`,
    muurPrijs: (hout: number) => `${hout} hout per stuk`,
    alGepland: 'staat er al',
    weghalenUitleg: 'tik op iets',
    plaats: 'Plaats',
    terug: 'Terug',
    ongedaan: 'Ongedaan',
    klaar: 'Klaar',
    hout: (hout: number) => `${hout} hout`,
    afbreken: 'Afbreken?',
    afbrekenJa: 'Afbreken',
    afbrekenNee: 'Nee',
    opslagInhoud: (hout: number, max: number) => `${hout}/${max}`,
  },
  /** Testmodus: de snelheidsmeter. ms = rekentijd per beeld (gemiddeld, hoogste). */
  meter: (beelden: number, ms: string, hoogste: string) => `${beelden} b/s  ${ms} ms (max ${hoogste})`,
  /** Meetblok op het pauzebord (alleen testmodus), voor het onderzoek naar de wazige bovenkant. */
  meten: {
    kop: 'METINGEN (testmodus)',
    scherpte: (ruw: string, spel: string) => `devicePixelRatio ${ruw} · spel gebruikt ${spel}`,
    venster: (venster: string, scherm: string) => `venster ${venster} · scherm ${scherm}`,
    zichtbaar: (maat: string, zoom: string, boven: string) => `zichtbaar ${maat} · zoom ${zoom} · boven ${boven}`,
    vak: (maat: string, boven: string) => `vak #spel ${maat} · boven ${boven}`,
    canvas: (echt: string, getoond: string, boven: string) => `canvas ${echt} px · getoond ${getoond} · boven ${boven}`,
    app: (iphone: boolean, modus: string) => `als app: ${iphone ? 'ja' : 'nee'} · weergave ${modus}`,
    veilig: (boven: string, onder: string, b: number, o: number) => `veilig boven ${boven} · onder ${onder} (spel ${b}/${o})`,
    hud: (zoom: string, rond: boolean, tekst: string, renderer: string) => `HUD zoom ${zoom} · hele pixels ${rond ? 'ja' : 'nee'} · tekst ${tekst}x · ${renderer}`,
  },
  testmenu: {
    kop: 'TESTMENU',
    tijdSnel: (keer: number) => `Tijd x${keer}`,
    tijdGewoon: 'Tijd x1',
    zombiesErbij: (aantal: number) => `${aantal} zombies erbij`,
    vuurBijnaOp: 'Vuur bijna op',
    heldBijnaDood: 'Held bijna dood',
    zombieSchadeUit: 'Zombie-schade uit',
    zombieSchadeAan: 'Zombie-schade aan',
    nachtKlaar: 'Nacht klaar',
    springNaarNacht: (nummer: number) => `Spring naar nacht ${nummer}`,
    muntenErbij: (aantal: number) => `+${aantal} munten`,
    kogelsErbij: (aantal: number) => `+${aantal} kogels`,
    lichamen: (aantal: number) => `${aantal} lichamen neerleggen`,
    xpErbij: (aantal: number) => `+${aantal} XP`,
    bomenSnelGroeien: 'Bomen sneller laten groeien',
    bomenGewoonGroeien: 'Bomen gewoon laten groeien',
    zwareTest: (aantal: number) => `Zware test (${aantal})`,
    houtErbij: (aantal: number) => `+${aantal} hout`,
    geefBijl: 'Geef de hakbijl',
    etenErbij: (aantal: number) => `+${aantal} eten`,
    alleGloeden: 'Toon alle gloeden',
    directHakken: 'Direct hakken',
    gewoonHakken: 'Gewoon hakken',
    verschijnplekken: 'Toon verschijnplekken',
    alleenOverdag: 'Alleen overdag',
    testmodusUit: 'Testmodus uit',
    sluiten: 'Sluiten',
  },
} as const;
