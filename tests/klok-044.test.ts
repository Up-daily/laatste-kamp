// Deel E (0.44.0): de klok en het dagritme. Een dag loopt van 06:00 tot 22:00 (werken tot 18:00, dan de avond). Om
// 18:00 stoppen de dagwerkers, eet iedereen (niet meer 's ochtends) en gaat rond het vuur zitten: op een bankje, aan
// tafel in de keuken of in het gras. De nachtwerkers worden om 18:00 wakker en gaan om 22:00 naar hun post. De keuken
// is de uitgebouwde proviandhut.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { DAG_BEGIN, NACHT_BEGIN, WERK_EINDE, dagMinuut, isAvond, klokTekst, nachtMinuut } from '../src/systemen/klok';
import { aantalBanken, bankPlekken, kiesZit, plekkenOpBank, type Zit } from '../src/systemen/zitplekken';
import { ontleed } from '../src/systemen/bewaren';
import { AVOND_BEGONNEN } from '../src/scenes/SpelScene';
import { teksten as nl } from '../src/teksten/nl';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const k = instellingen.klok;

/** Dag 4 met overlevenden in het kamp (2 per tent) en eten in de proviand. */
async function kamp(tenten = 1, eten = 12) {
  const t = await startSpel();
  t.dag(4);
  const s = t.binnen;
  for (let i = 0; i < tenten; i++) s.overlevendenErbij();
  s.proviand.leg(eten);
  // De held eet uit zijn eigen blikjes (niet uit de proviand): zo tellen we alleen de overlevenden.
  s.held.eten = instellingen.eten.dragen;
  const mensen: Ding[] = s.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht');
  return { t, s, ov: s.overlevenden, mensen };
}

/** Zit hij 's avonds op zijn plek (gegeten, en aangekomen)? */
function zit(o: Ding): boolean {
  return o.taak === 'avond' && !o.wilEten && !!o.zit && o.stand === 'thuis';
}

/** Spelen tot iedereen zit (hooguit `seconden`, binnen de avond van 60 seconden). */
function totIedereenZit(t: TestSpel, mensen: Ding[], seconden = 55): void {
  for (let i = 0; i < seconden && !mensen.every(zit); i++) t.stap(60);
}

describe('de klok (los van het spel)', () => {
  test('werken en de avond samen zijn precies een dag', () => {
    expect(k.werkSeconden + k.avondSeconden).toBe(instellingen.dagNacht.dagSeconden);
    expect(k.werkSeconden).toBe(240);
    expect(k.avondSeconden).toBe(60);
  });

  test('overdag: 06:00 tot 18:00 in de werktijd, 18:00 tot 22:00 in de avond', () => {
    expect(dagMinuut(0)).toBe(DAG_BEGIN);
    expect(dagMinuut(k.werkSeconden / 2)).toBe(12 * 60);
    expect(dagMinuut(k.werkSeconden)).toBe(WERK_EINDE);
    expect(dagMinuut(k.werkSeconden + k.avondSeconden / 2)).toBe(20 * 60);
    expect(dagMinuut(k.werkSeconden + k.avondSeconden)).toBe(NACHT_BEGIN);
    // Nooit voorbij 22:00 (de nacht begint dan).
    expect(dagMinuut(k.werkSeconden + k.avondSeconden + 30)).toBe(NACHT_BEGIN);
    expect(isAvond(k.werkSeconden - 0.01)).toBe(false);
    expect(isAvond(k.werkSeconden)).toBe(true);
  });

  test("'s nachts: 22:00 tot 06:00, verdeeld over de duur van die nacht", () => {
    expect(nachtMinuut(0, 100)).toBe(NACHT_BEGIN);
    expect(nachtMinuut(25, 100)).toBe(0);
    expect(nachtMinuut(50, 100)).toBe(2 * 60);
    expect(nachtMinuut(100, 100)).toBe(DAG_BEGIN);
    expect(nachtMinuut(150, 100)).toBe(DAG_BEGIN);
  });

  test('de tekst: uren en minuten, naar beneden afgerond op het stapje', () => {
    expect(klokTekst(14 * 60 + 30)).toBe('14:30');
    expect(klokTekst(14 * 60 + 39)).toBe('14:30');
    expect(klokTekst(6 * 60)).toBe('06:00');
    expect(klokTekst(0)).toBe('00:00');
    expect(nl.klok(nl.dag(4), klokTekst(14 * 60 + 30))).toBe('DAG 4 · 14:30');
  });
});

describe('bankjes en zitplekken (los van het spel)', () => {
  test('4 tot 6 bankjes: één per 2 mensen', () => {
    expect(aantalBanken(0)).toBe(4);
    expect(aantalBanken(8)).toBe(4);
    expect(aantalBanken(9)).toBe(5);
    expect(aantalBanken(12)).toBe(6);
    expect(aantalBanken(40)).toBe(6);
  });

  test('in een kring rond het vuur; waar iets staat, schuift dat bankje op of valt het af (de andere houden hun nummer)', () => {
    const vuur = { x: 1000, y: 1000 };
    const straal = instellingen.kampvuur.botsStraal + instellingen.bankjes.afstand;
    const alle = bankPlekken(vuur, 5, () => true);
    expect(alle.length).toBe(5);
    for (const b of alle) expect(Math.hypot(b!.x - vuur.x, b!.y - vuur.y)).toBeCloseTo(straal, 5);
    // Rechts van het vuur staat iets: daar opgeschoven (nog steeds op de kring, links) of weg.
    const deels = bankPlekken(vuur, 5, (x) => x < vuur.x);
    expect(deels.length).toBe(5);
    deels.forEach((b, i) => {
      if (alle[i]!.x < vuur.x) expect(b).toEqual(alle[i]);
      else if (b) {
        expect(b.x).toBeLessThan(vuur.x);
        expect(Math.hypot(b.x - vuur.x, b.y - vuur.y)).toBeCloseTo(straal, 5);
      }
    });
    expect(deels.some((b) => b === null)).toBe(true);
    // Overal iets: geen bankjes.
    expect(bankPlekken(vuur, 4, () => false)).toEqual([null, null, null, null]);
    // Twee plekken per bankje, naast elkaar.
    const [p, q] = plekkenOpBank(alle[0]!);
    expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(instellingen.bankjes.lengte / 2, 5);
  });

  test('eerst de dichtstbijzijnde vrije plek op een bankje, dan de keuken, dan het gras', () => {
    const vuur = { x: 1000, y: 1000 };
    const banken = bankPlekken(vuur, 4, () => true);
    const bezet: Zit[] = [];
    const isBezet = (z: Zit) => bezet.some((b) => b.soort === z.soort && b.i === z.i);
    // De dichtstbijzijnde: bij het eerste bankje.
    const eerste = plekkenOpBank(banken[0]!)[0];
    expect(kiesZit(eerste, banken, 8, isBezet)).toEqual({ soort: 'bank', i: 0 });
    // Alle 8 plekken op de bankjes bezet: de keuken.
    for (let i = 0; i < 8; i++) bezet.push({ soort: 'bank', i });
    expect(kiesZit(vuur, banken, 8, isBezet)).toEqual({ soort: 'keuken', i: 0 });
    // De keuken ook vol (of geen keuken): het gras.
    for (let i = 0; i < 8; i++) bezet.push({ soort: 'keuken', i });
    expect(kiesZit(vuur, banken, 8, isBezet)).toEqual({ soort: 'gras', i: 0 });
    expect(kiesZit(vuur, banken, 0, (z) => z.soort === 'bank')).toEqual({ soort: 'gras', i: 0 });
  });
});

describe('de klok in beeld', () => {
  test('linksboven "DAG 4 · 14:30"; om 18:00 een melding; "Start de nacht" springt naar 22:00', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const hud = t.hud as Ding;
    t.stap(2);
    expect(hud.nachtTekst.text).toMatch(/^DAG 4 · \d\d:\d0$/);
    let avond = 0;
    s.events.on(AVOND_BEGONNEN, () => avond++);
    s.naarAvond();
    t.stap(2);
    expect(s.isAvond).toBe(true);
    expect(avond).toBe(1);
    expect(hud.nachtTekst.text).toBe('DAG 4 · 18:00');
    t.stap(60 * 5);
    expect(avond).toBe(1);
    s.startNacht();
    t.stap(2);
    expect(hud.nachtTekst.text).toBe(`${nl.nacht(s.nacht)} · 22:00`);
  });
});

describe('het dagritme', () => {
  test("om 18:00 eet iedereen bij de proviand en gaat rond het vuur zitten; 's ochtends eet niemand", async () => {
    const { t, s, mensen } = await kamp(1);
    // Wie nog niet at: "Start de nacht" eerder op de dag geeft meteen het avondeten.
    const voor = s.proviand.eten;
    s.startNacht();
    expect(s.proviand.eten).toBe(voor - mensen.length);
    for (const o of mensen) expect(o.wilEten).toBe(false);
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    // De ochtend: niemand gaat eten.
    const ochtend = s.proviand.eten;
    t.stap(60 * 20);
    expect(s.proviand.eten).toBe(ochtend);
    for (const o of mensen) expect(o.wilEten).toBe(false);
    // 18:00: iedereen wil eten, loopt naar de proviand en gaat daarna zitten.
    s.naarAvond();
    t.stap(2);
    for (const o of mensen) {
      expect(o.wilEten).toBe(true);
      expect(o.taak).toBe('avond');
    }
    totIedereenZit(t, mensen);
    for (const o of mensen) expect(zit(o)).toBe(true);
    expect(s.proviand.eten).toBe(ochtend - mensen.length);
    // Ze zitten rond het vuur (op een bankje: dichtbij), elk op een eigen plek.
    for (const o of mensen) expect(Math.hypot(o.x - s.vuur.x, o.y - s.vuur.y)).toBeLessThan(instellingen.kampvuur.botsStraal + instellingen.bankjes.grasAfstand + 40);
    const plekken = new Set(mensen.map((o: Ding) => `${o.zit.soort}${o.zit.i}`));
    expect(plekken.size).toBe(mensen.length);
    // Wie al at, eet bij "Start de nacht" niet nog eens.
    const avond = s.proviand.eten;
    s.startNacht();
    expect(s.proviand.eten).toBe(avond);
    t.stap(2);
    for (const o of mensen) {
      expect(o.zit).toBeNull();
      expect(o.taak).not.toBe('avond');
    }
  });

  test('om 18:00 stoppen de dagwerkers; die avond werken ze niet meer', async () => {
    const { t, s, ov, mensen } = await kamp(1);
    const o = mensen[0];
    const wp = s.bouw.testGebouw('werkplaats', { x: s.vuur.x - 260, y: s.vuur.y + 160 });
    expect(ov.stelAan(o, wp, true)).toBe(true);
    t.stap(60 * 3);
    expect(o.werk).not.toBeNull();
    s.naarAvond();
    t.stap(2);
    expect(o.werk).toBeNull();
    expect(o.taak).toBe('avond');
    totIedereenZit(t, [o]);
    expect(zit(o)).toBe(true);
    t.stap(60 * 3);
    expect(o.werk).toBeNull();
    expect(zit(o)).toBe(true);
  });

  test('een bewaker slaapt overdag, wordt om 18:00 wakker, eet mee en gaat om 22:00 naar zijn post', async () => {
    const { t, s, ov, mensen } = await kamp(1);
    const o = mensen[0];
    const barak = s.bouw.testGebouw('barak', { x: s.vuur.x + 300, y: s.vuur.y + 260 });
    s.geefPistool();
    expect(ov.stelAan(o, barak, true)).toBe(true);
    for (let i = 0; i < 40 && !o.slaapt; i++) t.stap(60);
    expect(o.slaapt).toBe(true);
    s.naarAvond();
    t.stap(2);
    expect(o.slaapt).toBe(false);
    expect(o.wilEten).toBe(true);
    totIedereenZit(t, [o]);
    expect(zit(o)).toBe(true);
    s.startNacht();
    t.stap(60 * 2);
    expect(o.slaapt).toBe(false);
    expect(['vuur', 'post']).toContain(o.taak);
  });

  test('bankjes: 4 tot 6, één per 2 mensen in het kamp, niet op een tent of gebouw', async () => {
    const { t, s } = await kamp(1);
    t.stap(120);
    expect(s.bankjes.lijst.length).toBe(4);
    // Bij het begin staat er niets in de weg dat niet te ontwijken is (de kist schuift een bankje op): alle 4 staan er.
    expect(s.bankjes.lijst.every((b: Ding) => b !== null)).toBe(true);
    // 2 per tent: 10 mensen geeft 5 bankjes, 12 geeft er 6 (meer niet).
    for (let i = 0; i < 4; i++) s.overlevendenErbij();
    t.stap(120);
    expect(s.overlevenden.inKamp).toBe(10);
    expect(s.bankjes.lijst.length).toBe(5);
    for (let i = 0; i < 3; i++) s.overlevendenErbij();
    t.stap(120);
    expect(s.bankjes.lijst.length).toBe(6);
    const r = instellingen.bankjes.vrij;
    for (const b of s.bankjes.lijst) {
      if (!b) continue;
      expect(s.tenten.vrij({ x: b.x, y: b.y }, r)).toBe(true);
      expect(s.bouw.bezet(b.x, b.y, r)).toBe(false);
    }
  });
});

describe('de keuken', () => {
  test('alleen als uitbouw van de proviandhut; het eten verhuist mee en er past meer in', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    bouw.directBouwen = true;
    // Nog een kist: geen keuken.
    const plekK = bouw.beginPlekGebouw('keuken', { x: v.x - 250, y: v.y - 220 });
    expect(bouw.plaatsGebouw('keuken', plekK.gx, plekK.gy)).toBeNull();
    // Eerst de proviandhut.
    const plekH = bouw.beginPlekGebouw('proviand', { x: v.x + 230, y: v.y - 160 });
    bouw.plaatsGebouw('proviand', plekH.gx, plekH.gy);
    expect(s.proviand.soort).toBe('hut');
    s.proviand.leg(instellingen.proviand.hut.eten);
    const eten = s.proviand.eten;
    // Dan de keuken.
    const plek = bouw.beginPlekGebouw('keuken', { x: v.x - 250, y: v.y - 220 });
    expect(bouw.plaatsGebouw('keuken', plek.gx, plek.gy)).not.toBeNull();
    bouw.directBouwen = false;
    expect(s.proviand.soort).toBe('keuken');
    expect(s.proviand.eten).toBe(eten);
    expect(s.proviand.max).toBe(instellingen.proviand.keuken.eten);
    expect(s.proviand.max).toBeGreaterThan(instellingen.proviand.hut.eten);
    expect(s.proviand.heel.max).toBe(instellingen.herstel.keukenLeven);
    // Geen tweede keuken.
    expect(bouw.keukenGepland).toBe(false);
    expect((t.hud as Ding).prijsVan('keuken')).toContain(String(instellingen.proviand.keuken.hout));
    // Opslaan en laden: de keuken blijft, met zijn eten.
    const tekst = JSON.stringify(s.maakOpslag());
    expect(ontleed(tekst).data.proviand.soort).toBe('keuken');
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    expect(t2.binnen.proviand.soort).toBe('keuken');
    expect(t2.binnen.proviand.eten).toBe(eten);
  });

  test('zonder plek op een bankje: aan tafel in de keuken (via de ingang naar binnen); om 22:00 weer naar buiten', async () => {
    const { t, s, ov, mensen } = await kamp(1);
    s.keukenErbij();
    expect(s.proviand.soort).toBe('keuken');
    s.proviand.leg(10);
    // In deze test zijn alle bankjes bezet (er zijn er geen).
    ov.banken = () => [];
    s.naarAvond();
    for (let i = 0; i < 55 && !mensen.every((o: Ding) => o.inKeuken); i++) t.stap(60);
    for (const o of mensen) {
      expect(o.zit.soort).toBe('keuken');
      expect(o.inKeuken).toBe(true);
    }
    // Elk een eigen stoel, binnen de keuken.
    expect(new Set(mensen.map((o: Ding) => o.zit.i)).size).toBe(mensen.length);
    const d = s.proviand.draai;
    for (const o of mensen) expect(Math.hypot(o.x - d.cx, o.y - d.cy)).toBeLessThan(100);
    s.startNacht();
    t.stap(2);
    for (const o of mensen) expect(o.inKeuken).toBe(false);
  });

  test('een opgeslagen avond: wie al at, eet na het laden niet nog eens', async () => {
    const { t, s, mensen } = await kamp(1);
    s.naarAvond();
    totIedereenZit(t, mensen);
    for (const o of mensen) expect(zit(o)).toBe(true);
    const eten = s.proviand.eten;
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const s2 = t2.binnen;
    expect(s2.isAvond).toBe(true);
    const mensen2 = s2.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht');
    for (const o of mensen2) {
      expect(o.wilEten).toBe(false);
      expect(o.taak).toBe('avond');
    }
    s2.held.eten = instellingen.eten.dragen;
    t2.stap(60 * 10);
    expect(s2.proviand.eten).toBe(eten);
  });
});
