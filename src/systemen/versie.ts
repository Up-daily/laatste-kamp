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

/** Staat er online een nieuwere versie? Bij twijfel (geen internet, geen versie.json): nee. */
export async function isErEenNieuweVersie(): Promise<boolean> {
  if (nieuwer || bezig) return nieuwer;
  bezig = true;
  try {
    const antwoord = await fetch(`./versie.json?t=${Date.now()}`, { cache: 'no-store' });
    if (antwoord.ok) {
      const inhoud: unknown = await antwoord.json();
      const online = typeof inhoud === 'object' && inhoud !== null ? (inhoud as { versie?: unknown }).versie : undefined;
      nieuwer = typeof online === 'string' && online !== versie;
    }
  } catch {
    // Geen verbinding: gewoon doorspelen.
  } finally {
    bezig = false;
  }
  return nieuwer;
}

/** De nieuwe versie laden. */
export function laadNieuweVersie(): void {
  location.reload();
}
