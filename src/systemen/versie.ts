// Versiecontrole. Bij het bouwen krijgt het spel een versienummer (datum en tijd), en komt hetzelfde
// nummer in versie.json naast het spel te staan. Het spel kijkt af en toe of versie.json een ander
// nummer heeft: dan staat er online een nieuwere versie. Opnieuw laden doet de HUD, op een veilig moment.
//
// Waarom: een iPhone laadt een spel op het beginscherm niet opnieuw als je het opent. Zo blijft
// anders soms dagen een oude versie draaien.

/** Ingevuld bij het bouwen (vite.config.ts). */
declare const __VERSIE__: string;

/** De versie van het spel dat nu draait. */
export const versie: string = __VERSIE__;

let nieuwer = false;
let bezig = false;
/** Het versienummer dat online staat (als het anders is dan het onze). */
let online = '';
/** Hier onthouden we (zolang de app open is) voor welke versie we al opnieuw geladen hebben. */
const AL_GELADEN = 'laatste-kamp.herladenVoor';

/** Staat er online een nieuwere versie? Bij twijfel (geen internet, geen versie.json): nee. */
export async function isErEenNieuweVersie(): Promise<boolean> {
  if (nieuwer || bezig) return nieuwer;
  bezig = true;
  try {
    const antwoord = await fetch(`./versie.json?t=${Date.now()}`, { cache: 'no-store' });
    if (antwoord.ok) {
      const inhoud: unknown = await antwoord.json();
      const gevonden = typeof inhoud === 'object' && inhoud !== null ? (inhoud as { versie?: unknown }).versie : undefined;
      if (typeof gevonden === 'string' && gevonden !== versie && !alGeladenVoor(gevonden)) {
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
 * Hebben we voor deze online versie al eens opnieuw geladen? Dan niet nog eens: zo kan het spel
 * nooit blijven herladen, ook niet als een oude kopie van de pagina ergens blijft hangen.
 */
function alGeladenVoor(gevonden: string): boolean {
  try {
    return sessionStorage.getItem(AL_GELADEN) === gevonden;
  } catch {
    return false;
  }
}

/** De nieuwe versie laden. */
export function laadNieuweVersie(): void {
  try {
    sessionStorage.setItem(AL_GELADEN, online);
  } catch {
    // Geen opslag: dan toch laden (hooguit één keer extra).
  }
  location.reload();
}
