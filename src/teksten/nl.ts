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
  /** Wat je vond bij het looten, bijvoorbeeld "+3 kogels, +1 munt". */
  buit: (kogels: number, munten: number) => {
    const delen: string[] = [];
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
    kogelsOver: (aantal: number) => `Kogels over: ${aantal}`,
    naarDag: 'Naar de dag',
  },
  wapens: {
    pistool: 'Pistool',
    mes: 'Mes',
    bijl: 'Hakbijl',
  },
  /** Bij zonsopgang na nacht 1. */
  bijlGevonden: 'Hakbijl gevonden!',
  xp: (aantal: number) => `+${aantal} XP`,
  verbeterpunt: 'Verbeterpunt!',
  /** Het bord "Held": verbeterpunten besteden. */
  held: {
    knop: (punten: number) => (punten > 0 ? `Held (${punten})` : 'Held'),
    kop: 'Held',
    punten: (aantal: number) => `Verbeterpunten: ${aantal}`,
    leven: (leven: number) => `Leven ${leven}`,
    snelheid: (procent: number) => `Snelheid +${procent}%`,
    dragen: (stammen: number) => `Dragen ${stammen} (later)`,
    niveau: (niveau: number, max: number) => `${niveau}/${max}`,
    erbij: '+',
    klaar: 'Klaar',
  },
  zombies: {
    loper: 'Loper',
  },
  testLabel: 'TEST',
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
    alleenOverdag: 'Alleen overdag',
    testmodusUit: 'Testmodus uit',
    sluiten: 'Sluiten',
  },
} as const;
