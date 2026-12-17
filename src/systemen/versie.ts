// Versiecontrole. Het versienummer (0.STAP.REPARATIE) komt uit package.json; elke bouw krijgt daarnaast
// een eigen kenmerk. Bij het bouwen komt dat kenmerk ook in versie.json naast het spel. Het spel kijkt af en toe
// of versie.json een ander kenmerk heeft: dan staat er online een nieuwere versie. De HUD toont dan een bordje
// "Nieuwe versie beschikbaar" (overdag of in de pauze); laden gebeurt alleen als de speler op "Nu laden" drukt.
//
// Waarom: een iPhone laadt een spel op het beginscherm niet opnieuw als je het opent. Zo blijft
// anders soms dagen een oude versie draaien.

/** Ingevuld bij het bouwen (vite.config.ts). */
declare const __VERSIE__: string;
declare const __DATUM__: string;
declare const __BOUW__: string;

/** Het versienummer van het spel dat nu draait, bijvoorbeeld "0.2.0". */
export const versie: string = __VERSIE__;
/** De datum van de bouw, bijvoorbeeld "17 dec". */
export const versieDatum: string = __DATUM__;
const bouw: string = __BOUW__;

let nieuwer = false;
let bezig = false;
/** Het kenmerk van de bouw die online staat (als het anders is dan het onze). */
let online = '';
/** Hier onthouden we (zolang de app open is) voor welke bouw we al opnieuw geladen hebben. */
const AL_GELADEN = 'laatste-kamp.herladenVoor';

/** Staat er online een nieuwere versie? Bij twijfel (geen internet, geen versie.json): nee. */
export async function isErEenNieuweVersie(): Promise<boolean> {
  if (nieuwer || bezig) return nieuwer;
  bezig = true;
  try {
    const antwoord = await fetch(`./versie.json?t=${Date.now()}`, { cache: 'no-store' });
    if (antwoord.ok) {
      const inhoud: unknown = await antwoord.json();
      const gevonden = typeof inhoud === 'object' && inhoud !== null ? (inhoud as { bouw?: unknown }).bouw : undefined;
      if (typeof gevonden === 'string' && gevonden !== bouw && !alGeladenVoor(gevonden)) {
        online = gevonden;
        nieuwer = true;
      }
    }
  } catch {
    // Geen verbinding: gewoon doorspelen.
  } finally {
    bezig = false;
  }
  return nieuwer;
}

/**
 * Hebben we voor deze online bouw al eens opnieuw geladen? Dan niet nog eens vragen: zo blijft het bordje
 * niet terugkomen als een oude kopie van de pagina ergens blijft hangen.
 */
function alGeladenVoor(gevonden: string): boolean {
  try {
    return sessionStorage.getItem(AL_GELADEN) === gevonden;
  } catch {
    return false;
  }
}

/** De nieuwe versie laden (alleen na "Nu laden"). */
export function laadNieuweVersie(): void {
  try {
    sessionStorage.setItem(AL_GELADEN, online);
  } catch {
    // Geen opslag: dan toch laden.
  }
  location.reload();
}
