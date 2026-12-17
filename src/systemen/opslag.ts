// Iets onthouden op dit toestel (in de browser).
// Opslaan kan mislukken (privé-venster, volle opslag, uitgezet). Dan gaat het spel gewoon door:
// lezen geeft dan niets terug en schrijven doet dan niets.

const VOORVOEGSEL = 'laatste-kamp.';

export function lees(sleutel: string): string | null {
  try {
    return window.localStorage.getItem(VOORVOEGSEL + sleutel);
  } catch {
    return null;
  }
}

/** Geeft true als het opslaan gelukt is. */
export function bewaar(sleutel: string, waarde: string): boolean {
  try {
    window.localStorage.setItem(VOORVOEGSEL + sleutel, waarde);
    return true;
  } catch {
    return false;
  }
}

export function vergeet(sleutel: string): void {
  try {
    window.localStorage.removeItem(VOORVOEGSEL + sleutel);
  } catch {
    // Niet erg: dan was er ook niets te vergeten.
  }
}
