// Feedback (sinds 0.22.0): de regels voor het bordje, de wachtrij op de telefoon en het eindpunt van de Worker.
// Er wordt niets echt verstuurd: de verzending en de opslag zijn hier nagebootst.
import { beforeEach, describe, expect, it } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { controleer } from '../src/systemen/feedbackRegels';
import { apparaatSoort, verstuur, verstuurWachtrij, wachtrij } from '../src/systemen/feedback';
import { verwerk, type BewaardBericht, type FeedbackOpslag } from '../worker/index';

const basis = { versie: '0.22.0', moment: 'dag 3', apparaat: 'iPhone (app)' };

/** Een opslag in het geheugen, zoals D1 hem zou bijhouden. */
function geheugen(): FeedbackOpslag & { rijen: BewaardBericht[] } {
  const rijen: BewaardBericht[] = [];
  const verzonden: { toestel: string; tijd: number }[] = [];
  return {
    rijen,
    async telToestel(toestel, sinds) {
      return verzonden.filter((v) => v.toestel === toestel && v.tijd >= sinds).length;
    },
    async telAlles(sinds) {
      return verzonden.filter((v) => v.tijd >= sinds).length;
    },
    async voegToe(b, toestel, nu) {
      rijen.push({ ...b, id: rijen.length + 1, datum: new Date(nu).toISOString() });
      verzonden.push({ toestel, tijd: nu });
    },
    async lijst(na) {
      return rijen.filter((r) => r.id > na).reverse();
    },
  };
}

function post(inhoud: unknown): Request {
  return new Request('https://spel.test/api/feedback', { method: 'POST', body: JSON.stringify(inhoud), headers: { 'Content-Type': 'application/json' } });
}

describe('het bordje: regels voor een bericht', () => {
  it('een lege naam mag, een leeg bericht niet', () => {
    expect(controleer({ ...basis, bericht: 'Meer zombies!', naam: '', toestel: 'abc' }).ok).toBe(true);
    expect(controleer({ ...basis, bericht: 'Meer zombies!', toestel: 'abc' }).ok).toBe(true);
    expect(controleer({ ...basis, bericht: '   \n ', naam: 'Kees', toestel: 'abc' })).toEqual({ ok: false, reden: 'leeg' });
  });

  it('hooguit 1000 tekens (accenten en leestekens tellen als één)', () => {
    const max = instellingen.feedback.maxTekens;
    expect(max).toBe(1000);
    expect(controleer({ ...basis, bericht: 'é'.repeat(max), toestel: 'abc' }).ok).toBe(true);
    expect(controleer({ ...basis, bericht: 'a'.repeat(max + 1), toestel: 'abc' })).toEqual({ ok: false, reden: 'teLang' });
    expect(controleer({ ...basis, bericht: 'Hoi', naam: 'n'.repeat(instellingen.feedback.maxNaam + 1), toestel: 'abc' })).toEqual({ ok: false, reden: 'teLang' });
  });

  it('regels in het bericht blijven, onzichtbare stuurtekens gaan eruit', () => {
    const c = controleer({ ...basis, bericht: 'Regel 1\nRegel 2\u0007', naam: ' Mike\n', toestel: 'abc' });
    expect(c.ok && c.bericht.bericht).toBe('Regel 1\nRegel 2');
    expect(c.ok && c.bericht.naam).toBe('Mike');
  });

  it('soort apparaat is grof (geen model of versie)', () => {
    expect(apparaatSoort('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)', true, 5)).toBe('iPhone (app)');
    expect(apparaatSoort('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', false, 5)).toBe('iPad');
    expect(apparaatSoort('Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari', false, 5)).toBe('Android-telefoon');
    expect(apparaatSoort('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', false, 0)).toBe('Windows');
  });
});

describe('versturen en de wachtrij op de telefoon', () => {
  beforeEach(() => localStorage.clear());

  it('geen internet: het bericht blijft bewaard en gaat later alsnog', async () => {
    const geenNet = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await verstuur({ ...basis, bericht: 'Eerste', naam: '' }, geenNet)).toBe('later');
    expect(await verstuur({ ...basis, bericht: 'Tweede', naam: 'Kees' }, geenNet)).toBe('later');
    expect(wachtrij().map((b) => b.bericht)).toEqual(['Eerste', 'Tweede']);

    const ontvangen: string[] = [];
    const welNet = async (_adres: string, init: RequestInit): Promise<Response> => {
      ontvangen.push(JSON.parse(String(init.body)).bericht);
      return new Response('{}', { status: 201 });
    };
    expect(await verstuurWachtrij(welNet)).toBe(2);
    expect(ontvangen).toEqual(['Eerste', 'Tweede']);
    expect(wachtrij()).toEqual([]);
  });

  it('spamgrens bereikt: niet bewaren voor later (de speler moet even wachten)', async () => {
    const vol = async (): Promise<Response> => new Response('{}', { status: 429 });
    expect(await verstuur({ ...basis, bericht: 'Nog een', naam: '' }, vol)).toBe('teVeel');
    expect(wachtrij()).toEqual([]);
  });

  it('een leeg bericht wordt niet verstuurd', async () => {
    let gebeld = false;
    const net = async (): Promise<Response> => {
      gebeld = true;
      return new Response('{}', { status: 201 });
    };
    expect(await verstuur({ ...basis, bericht: '  ', naam: '' }, net)).toBe('afgekeurd');
    expect(gebeld).toBe(false);
  });

  it('de wachtrij houdt hooguit een paar berichten', async () => {
    const geenNet = async (): Promise<Response> => new Response('', { status: 503 });
    for (let i = 0; i < instellingen.feedback.wachtrijMax + 3; i++) await verstuur({ ...basis, bericht: `b${i}`, naam: '' }, geenNet);
    expect(wachtrij().length).toBe(instellingen.feedback.wachtrijMax);
  });
});

describe('het eindpunt van de Worker', () => {
  const nu = Date.UTC(2026, 11, 19, 20, 0, 0);

  it('bewaart een bericht zonder de toestelcode erbij', async () => {
    const opslag = geheugen();
    const a = await verwerk(post({ ...basis, bericht: 'Leuk spel', naam: '', toestel: 'abc' }), opslag, 'sleutel', nu);
    expect(a.status).toBe(201);
    expect(opslag.rijen).toHaveLength(1);
    expect(opslag.rijen[0]).toMatchObject({ bericht: 'Leuk spel', naam: '', versie: '0.22.0', moment: 'dag 3', apparaat: 'iPhone (app)' });
    expect(Object.keys(opslag.rijen[0])).not.toContain('toestel');
  });

  it('spamgrens: hooguit een paar berichten per toestel per uur', async () => {
    const opslag = geheugen();
    const { perUur } = instellingen.feedback;
    for (let i = 0; i < perUur; i++) {
      expect((await verwerk(post({ ...basis, bericht: `b${i}`, toestel: 'abc' }), opslag, undefined, nu + i)).status).toBe(201);
    }
    expect((await verwerk(post({ ...basis, bericht: 'te veel', toestel: 'abc' }), opslag, undefined, nu + 10)).status).toBe(429);
    // Een ander toestel mag wel, en na een uur mag dit toestel weer.
    expect((await verwerk(post({ ...basis, bericht: 'ander', toestel: 'xyz' }), opslag, undefined, nu + 20)).status).toBe(201);
    expect((await verwerk(post({ ...basis, bericht: 'later', toestel: 'abc' }), opslag, undefined, nu + 3600 * 1000 + 1)).status).toBe(201);
  });

  it('noodrem: hooguit zoveel berichten per dag van iedereen samen', async () => {
    const opslag = geheugen();
    const { perDag } = instellingen.feedback;
    for (let i = 0; i < perDag; i++) await opslag.voegToe({ ...basis, bericht: 'x', naam: '' }, `t${i}`, nu - 1000);
    expect((await verwerk(post({ ...basis, bericht: 'nog een', toestel: 'nieuw' }), opslag, undefined, nu)).status).toBe(429);
  });

  it('keurt te lange of kapotte berichten af', async () => {
    const opslag = geheugen();
    expect((await verwerk(post({ ...basis, bericht: 'a'.repeat(1001), toestel: 'abc' }), opslag, undefined, nu)).status).toBe(400);
    const kapot = new Request('https://spel.test/api/feedback', { method: 'POST', body: '{kapot' });
    expect((await verwerk(kapot, opslag, undefined, nu)).status).toBe(400);
    expect(opslag.rijen).toHaveLength(0);
  });

  it('uitlezen alleen met de juiste sleutel', async () => {
    const opslag = geheugen();
    await verwerk(post({ ...basis, bericht: 'een', toestel: 'abc' }), opslag, 'geheim', nu);
    await verwerk(post({ ...basis, bericht: 'twee', toestel: 'abc' }), opslag, 'geheim', nu + 1);
    const lees = (kop?: string, na = 0): Request =>
      new Request(`https://spel.test/api/feedback?na=${na}`, { headers: kop ? { Authorization: kop } : {} });
    expect((await verwerk(lees(), opslag, 'geheim', nu)).status).toBe(404);
    expect((await verwerk(lees('Bearer fout'), opslag, 'geheim', nu)).status).toBe(404);
    // Geen sleutel ingesteld in Cloudflare: uitlezen kan helemaal niet.
    expect((await verwerk(lees('Bearer '), opslag, undefined, nu)).status).toBe(404);
    const goed = await verwerk(lees('Bearer geheim'), opslag, 'geheim', nu);
    expect(goed.status).toBe(200);
    const { berichten } = (await goed.json()) as { berichten: BewaardBericht[] };
    expect(berichten.map((b) => b.bericht)).toEqual(['twee', 'een']);
    const nieuw = (await (await verwerk(lees('Bearer geheim', 1), opslag, 'geheim', nu)).json()) as { berichten: BewaardBericht[] };
    expect(nieuw.berichten.map((b) => b.bericht)).toEqual(['twee']);
  });
});
