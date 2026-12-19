// De Worker van Laatste Kamp (sinds 0.22.0). Cloudflare stuurt nog steeds alle spelbestanden zelf uit de map dist;
// alleen adressen die met /api/ beginnen komen hier (zie run_worker_first in wrangler.jsonc). Zo kost het spelen niets
// extra.
//
// Eindpunten:
// - POST /api/feedback  een bericht van een speler bewaren (met spamgrens per toestel en een noodrem per dag);
// - GET  /api/feedback  alle berichten uitlezen (na=<nummer> voor alleen nieuwe). Alleen met de leessleutel die in de
//   instellingen van Cloudflare staat (geheim FEEDBACK_LEESSLEUTEL). Zonder die sleutel bestaat dit adres niet.
//
// Opslag: een kleine D1-database (binding DB). De tabellen maakt de Worker zelf bij het eerste bericht.
import { instellingen } from '../src/config/instellingen';
import { controleer, type FeedbackBericht } from '../src/systemen/feedbackRegels';

/** Een bewaard bericht, zoals het uitlezen het teruggeeft. */
export interface BewaardBericht extends FeedbackBericht {
  id: number;
  /** Tijd in UTC, bijvoorbeeld "2026-12-19T20:15:03.000Z". */
  datum: string;
}

/** Waar de berichten staan. In het echt D1; in de tests een lijst in het geheugen. */
export interface FeedbackOpslag {
  /** Hoeveel berichten dit toestel sinds `sinds` (ms) stuurde. */
  telToestel(toestel: string, sinds: number): Promise<number>;
  /** Hoeveel berichten er sinds `sinds` (ms) in totaal binnenkwamen. */
  telAlles(sinds: number): Promise<number>;
  voegToe(bericht: FeedbackBericht, toestel: string, nu: number): Promise<void>;
  lijst(na: number): Promise<BewaardBericht[]>;
}

// ---------------------------------------------------------------- D1

/** Het stukje van D1 dat we gebruiken (zo hoeven we geen extra pakket met Cloudflare-typen). */
interface D1Stap {
  bind(...waarden: unknown[]): D1Stap;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface D1 {
  prepare(sql: string): D1Stap;
  batch(stappen: D1Stap[]): Promise<unknown>;
}

const TABELLEN = [
  `CREATE TABLE IF NOT EXISTS feedback (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     tijd INTEGER NOT NULL,
     bericht TEXT NOT NULL,
     naam TEXT NOT NULL,
     versie TEXT NOT NULL,
     moment TEXT NOT NULL,
     apparaat TEXT NOT NULL
   )`,
  // Alleen voor de spamgrens: een willekeurige toestelcode en de tijd. Ouder dan een dag wordt weggegooid.
  `CREATE TABLE IF NOT EXISTS verzonden (toestel TEXT NOT NULL, tijd INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS verzonden_toestel ON verzonden (toestel, tijd)`,
];

const DAG = 24 * 3600 * 1000;

export function d1Opslag(db: D1): FeedbackOpslag {
  let klaar: Promise<unknown> | null = null;
  // Eén keer per Worker de tabellen maken (bestaan ze al, dan doet dit niets).
  const maak = (): Promise<unknown> => (klaar ??= db.batch(TABELLEN.map((sql) => db.prepare(sql))).catch((fout: unknown) => {
    klaar = null;
    throw fout;
  }));
  return {
    async telToestel(toestel, sinds) {
      await maak();
      const rij = await db.prepare('SELECT COUNT(*) AS n FROM verzonden WHERE toestel = ? AND tijd >= ?').bind(toestel, sinds).first<{ n: number }>();
      return rij?.n ?? 0;
    },
    async telAlles(sinds) {
      await maak();
      const rij = await db.prepare('SELECT COUNT(*) AS n FROM verzonden WHERE tijd >= ?').bind(sinds).first<{ n: number }>();
      return rij?.n ?? 0;
    },
    async voegToe(b, toestel, nu) {
      await maak();
      await db.batch([
        db.prepare('INSERT INTO feedback (tijd, bericht, naam, versie, moment, apparaat) VALUES (?, ?, ?, ?, ?, ?)').bind(nu, b.bericht, b.naam, b.versie, b.moment, b.apparaat),
        db.prepare('INSERT INTO verzonden (toestel, tijd) VALUES (?, ?)').bind(toestel, nu),
        db.prepare('DELETE FROM verzonden WHERE tijd < ?').bind(nu - DAG),
      ]);
    },
    async lijst(na) {
      await maak();
      const { results } = await db
        .prepare('SELECT id, tijd, bericht, naam, versie, moment, apparaat FROM feedback WHERE id > ? ORDER BY id DESC LIMIT 1000')
        .bind(na)
        .all<{ id: number; tijd: number } & FeedbackBericht>();
      return results.map(({ tijd, ...rest }) => ({ ...rest, datum: new Date(tijd).toISOString() }));
    },
  };
}

// ---------------------------------------------------------------- verzoeken

export interface Omgeving {
  DB: D1;
  ASSETS?: { fetch(verzoek: Request): Promise<Response> };
  /** Geheim in de instellingen van Cloudflare. Niet gezet: uitlezen kan niet. */
  FEEDBACK_LEESSLEUTEL?: string;
}

const KOP = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function antwoord(status: number, inhoud: unknown): Response {
  return new Response(JSON.stringify(inhoud), { status, headers: KOP });
}

/** Twee teksten vergelijken zonder dat de tijd verraadt hoeveel tekens kloppen. */
function gelijk(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let verschil = 0;
  for (let i = 0; i < a.length; i++) verschil |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return verschil === 0;
}

/** Het hart van de Worker, los van Cloudflare, zodat de tests het zonder echte opslag kunnen proberen. */
export async function verwerk(verzoek: Request, opslag: FeedbackOpslag, leesSleutel: string | undefined, nu: number): Promise<Response> {
  const adres = new URL(verzoek.url);
  if (adres.pathname !== instellingen.feedback.adres) return antwoord(404, { fout: 'onbekend' });

  if (verzoek.method === 'POST') {
    // Niet te groot (een bericht van 1000 letters met emoji is nooit meer dan een paar kilobyte).
    const tekst = await verzoek.text();
    if (tekst.length > 16_000) return antwoord(413, { fout: 'teGroot' });
    let invoer: unknown;
    try {
      invoer = JSON.parse(tekst);
    } catch {
      return antwoord(400, { fout: 'fout' });
    }
    const controle = controleer(invoer);
    if (!controle.ok) return antwoord(400, { fout: controle.reden });
    const { toestel, ...bericht } = controle.bericht;
    const { perUur, perDag } = instellingen.feedback;
    if ((await opslag.telToestel(toestel, nu - 3600 * 1000)) >= perUur) return antwoord(429, { fout: 'teVeel' });
    if ((await opslag.telAlles(nu - DAG)) >= perDag) return antwoord(429, { fout: 'teVeel' });
    await opslag.voegToe(bericht, toestel, nu);
    return antwoord(201, { ok: true });
  }

  if (verzoek.method === 'GET') {
    const kop = verzoek.headers.get('Authorization') ?? '';
    // Geen sleutel ingesteld, of de verkeerde: dit adres bestaat dan niet.
    if (!leesSleutel || !gelijk(kop, `Bearer ${leesSleutel}`)) return antwoord(404, { fout: 'onbekend' });
    const na = Math.max(0, Math.floor(Number(adres.searchParams.get('na')) || 0));
    return antwoord(200, { berichten: await opslag.lijst(na) });
  }

  return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
}

export default {
  async fetch(verzoek: Request, omgeving: Omgeving): Promise<Response> {
    try {
      return await verwerk(verzoek, d1Opslag(omgeving.DB), omgeving.FEEDBACK_LEESSLEUTEL, Date.now());
    } catch {
      // Opslag even niet bereikbaar: het spel bewaart het bericht dan en probeert het later opnieuw.
      return antwoord(503, { fout: 'later' });
    }
  },
};
