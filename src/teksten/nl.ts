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
  gedoofd: 'Het vuur is gedoofd.',
  opnieuw: 'Opnieuw',
  terugOver: (seconden: number) => `Terug over ${seconden}`,
  zonOp: {
    kop: 'De zon komt op',
    verslagen: (aantal: number) => `Zombies verslagen: ${aantal}`,
    munten: (aantal: number) => `Munten verdiend: ${aantal}`,
    bonus: (aantal: number) => `Bonus voor de nacht: ${aantal}`,
    volgende: 'Volgende nacht',
  },
  wapens: {
    pistool: 'Pistool',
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
    testmodusUit: 'Testmodus uit',
    sluiten: 'Sluiten',
  },
} as const;
