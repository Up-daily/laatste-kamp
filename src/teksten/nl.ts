// ALLE teksten die de speler ziet, in het Nederlands.
// Wil je later vertalen, dan maak je een kopie (bijvoorbeeld en.ts) met dezelfde namen.

export const teksten = {
  naam: 'Laatste Kamp',
  titel: 'LAATSTE KAMP',
  ondertitel: 'Het vuur brandt nog.',
  laden: 'Het vuur wordt aangestoken…',
  draaiTelefoon: 'Houd je telefoon rechtop.',
  vuur: 'VUUR',
  gedoofd: 'Het vuur is gedoofd.',
  opnieuw: 'Opnieuw',
  terugOver: (seconden: number) => `Terug over ${seconden}`,
  testLabel: 'TEST',
  testmenu: {
    kop: 'TESTMENU',
    heldBijnaDood: 'Held bijna dood',
    zombieSchadeUit: 'Zombie-schade uit',
    zombieSchadeAan: 'Zombie-schade aan',
    tijdSnel: (keer: number) => `Tijd x${keer}`,
    tijdGewoon: 'Tijd x1',
    zombiesErbij: (aantal: number) => `${aantal} zombies erbij`,
    vuurBijnaOp: 'Vuur bijna op',
    sluiten: 'Sluiten',
  },
} as const;
