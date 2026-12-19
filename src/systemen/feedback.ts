// Feedback versturen vanuit het spel (sinds 0.22.0).
// - Het bericht gaat naar het eindpunt van de Worker (instellingen.feedback.adres).
// - Geen internet of geen antwoord? Dan bewaren we het op dit toestel (wachtrij) en proberen het later opnieuw:
//   bij het starten van het spel, als de verbinding terugkomt en na elk gelukt bericht.
// - Per toestel een willekeurige code, alleen voor de spamgrens van de server.
import { instellingen } from '../config/instellingen';
import { controleer, type FeedbackBericht, type FeedbackVerzending } from './feedbackRegels';
import { lees, bewaar } from './opslag';

const WACHTRIJ = 'feedbackWachtrij';
const TOESTEL = 'toestelCode';

/** Hoe het versturen afliep. */
export type Uitslag = 'verstuurd' | 'later' | 'teVeel' | 'afgekeurd';

type Verstuurder = (adres: string, init: RequestInit) => Promise<Response>;

/** Een willekeurige code voor dit toestel (één keer gemaakt en onthouden). */
export function toestelCode(): string {
  const oud = lees(TOESTEL);
  if (oud) return oud;
  const getallen = new Uint8Array(12);
  crypto.getRandomValues(getallen);
  const code = [...getallen].map((g) => g.toString(16).padStart(2, '0')).join('');
  bewaar(TOESTEL, code);
  return code;
}

/** Grof soort apparaat: geen model, geen versie. Met "(app)" als het spel vanaf het beginscherm draait. */
export function apparaatSoort(ua: string, alsApp: boolean, aanraakPunten: number): string {
  let soort = 'Onbekend';
  if (/iPhone|iPod/.test(ua)) soort = 'iPhone';
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && aanraakPunten > 1)) soort = 'iPad';
  else if (/Android/.test(ua)) soort = /Mobile/.test(ua) ? 'Android-telefoon' : 'Android-tablet';
  else if (/Windows/.test(ua)) soort = 'Windows';
  else if (/Macintosh/.test(ua)) soort = 'Mac';
  else if (/Linux|CrOS/.test(ua)) soort = 'Linux';
  return alsApp ? `${soort} (app)` : soort;
}

/** Het soort apparaat van deze browser. */
export function ditApparaat(): string {
  const alsApp =
    (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
  return apparaatSoort(navigator.userAgent, alsApp, navigator.maxTouchPoints ?? 0);
}

export function wachtrij(): FeedbackVerzending[] {
  try {
    const lijst: unknown = JSON.parse(lees(WACHTRIJ) ?? '[]');
    return Array.isArray(lijst) ? (lijst as FeedbackVerzending[]) : [];
  } catch {
    return [];
  }
}

function zetWachtrij(lijst: FeedbackVerzending[]): void {
  bewaar(WACHTRIJ, JSON.stringify(lijst.slice(-instellingen.feedback.wachtrijMax)));
}

/** Eén bericht naar de server. Gooit niets: geeft altijd een uitslag. */
async function stuur(bericht: FeedbackVerzending, verstuurder: Verstuurder): Promise<Uitslag> {
  const stop = new AbortController();
  const klok = setTimeout(() => stop.abort(), instellingen.feedback.wachtSeconden * 1000);
  try {
    const antwoord = await verstuurder(instellingen.feedback.adres, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bericht),
      signal: stop.signal,
    });
    if (antwoord.ok) return 'verstuurd';
    if (antwoord.status === 429) return 'teVeel';
    if (antwoord.status === 400 || antwoord.status === 413) return 'afgekeurd';
    // Iets anders (de server is er even niet, of het eindpunt bestaat hier niet): later opnieuw.
    return 'later';
  } catch {
    return 'later';
  } finally {
    clearTimeout(klok);
  }
}

/**
 * Een nieuw bericht van de speler versturen. Lukt het niet door de verbinding, dan komt het in de wachtrij
 * (uitslag "later"). Bij "teVeel" (spamgrens) bewaren we het niet: de speler ziet dat hij even moet wachten.
 */
export async function verstuur(inhoud: FeedbackBericht, verstuurder: Verstuurder = (a, i) => fetch(a, i)): Promise<Uitslag> {
  const controle = controleer({ ...inhoud, toestel: toestelCode() });
  if (!controle.ok) return 'afgekeurd';
  const uitslag = await stuur(controle.bericht, verstuurder);
  if (uitslag === 'later') zetWachtrij([...wachtrij(), controle.bericht]);
  if (uitslag === 'verstuurd') void verstuurWachtrij(verstuurder);
  return uitslag;
}

let bezig = false;

/** Wat nog in de wachtrij staat opnieuw proberen, in volgorde. Stopt bij de eerste die (nog) niet lukt. */
export async function verstuurWachtrij(verstuurder: Verstuurder = (a, i) => fetch(a, i)): Promise<number> {
  if (bezig) return 0;
  bezig = true;
  let gelukt = 0;
  try {
    let lijst = wachtrij();
    while (lijst.length > 0) {
      const uitslag = await stuur(lijst[0], verstuurder);
      // Afgekeurd: dat wordt nooit beter, dus weg ermee. Later of te veel: blijven staan voor een volgende keer.
      if (uitslag === 'later' || uitslag === 'teVeel') break;
      if (uitslag === 'verstuurd') gelukt++;
      lijst = lijst.slice(1);
      zetWachtrij(lijst);
    }
  } finally {
    bezig = false;
  }
  return gelukt;
}

/** Bij het starten van het spel: de wachtrij proberen, en opnieuw zodra de verbinding terugkomt. */
export function begin(): void {
  if (wachtrij().length > 0) void verstuurWachtrij();
  window.addEventListener('online', () => void verstuurWachtrij());
}
