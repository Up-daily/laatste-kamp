// Muren (K9, K10, 0.16.0, 0.18.1, 0.19.0): kosten, blauw tot af, trappen aan de binnenkant, poort open en dicht.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel } from './spel';

/** Een rechte muur boven het vuur (binnen de bouwgrens, open: geen ring). */
function rechteMuur(t: TestSpel) {
  const v = t.binnen.vuur;
  const spoor = [];
  for (let x = -160; x <= 160; x += 8) spoor.push({ x: v.x + x, y: v.y - 260 });
  const stukken = t.binnen.bouw.muurUitSpoor(spoor, 0);
  const geplaatst = t.binnen.bouw.plaatsMuren(stukken);
  expect(geplaatst.length).toBeGreaterThan(2);
  return geplaatst;
}

describe('muren', () => {
  test('een stuk muur kost hout en een lap', async () => {
    const t = await startSpel();
    t.dag(3);
    for (const b of rechteMuur(t)) {
      expect(b.nodig).toBe(instellingen.muur.houtPerStuk);
      expect(b.lappenNodig).toBe(instellingen.muur.lappenPerStuk);
      expect(b.af).toBe(false);
    }
  });

  test('een stuk blijft een tekening tot hout én lap er zijn', async () => {
    const t = await startSpel();
    t.dag(3);
    const b = rechteMuur(t)[0];
    b.hout = b.nodig;
    t.binnen.bouw.misschienAf(b, b);
    expect(b.af).toBe(false);
    b.lappen = b.lappenNodig;
    t.binnen.bouw.misschienAf(b, b);
    expect(b.af).toBe(true);
  });

  test('trappen van een dichte ring staan aan de binnenkant', async () => {
    const t = await startSpel();
    t.dag(3);
    t.spel.ommuringRondVuur();
    t.stap(3);
    const v = t.binnen.vuur;
    const trappen = t.binnen.muurloop.alleTrappen;
    expect(trappen.length).toBeGreaterThan(0);
    for (const tr of trappen) {
      // De trap steekt uit naar de kant van het vuur.
      expect((v.x - tr.cx) * tr.nx + (v.y - tr.cy) * tr.ny).toBeGreaterThan(0);
    }
  });

  test('trappen van een open muur staan aan de kant van het kamp', async () => {
    const t = await startSpel();
    t.dag(3);
    t.binnen.bouw.directBouwen = true;
    rechteMuur(t);
    t.stap(3);
    const trappen = t.binnen.muurloop.alleTrappen;
    expect(trappen.length).toBeGreaterThan(0);
    // De muur ligt boven het vuur: de trap wijst naar beneden (naar het vuur).
    for (const tr of trappen) expect(tr.ny).toBeGreaterThan(0);
  });

  test('de poort is altijd dicht en gaat open als de held erdoor wil (sinds 0.26.4)', async () => {
    const t = await startSpel();
    t.dag(3);
    t.spel.ommuringRondVuur();
    const s = t.binnen;
    s.held.x = s.vuur.x + 60;
    s.held.y = s.vuur.y + 60;
    t.stap(2);
    const poorten = s.bouw.lijst.filter((b: { poort?: unknown }) => b.poort);
    expect(poorten.length).toBeGreaterThan(0);
    // Overdag dicht als er niemand bij is.
    for (const p of poorten) expect(p.poort.open).toBe(false);
    // De held vlak bij de poort: open.
    const p = poorten[0];
    s.held.x = (p.ax + p.bx) / 2 + (s.vuur.x - (p.ax + p.bx) / 2) * 0.1;
    s.held.y = (p.ay + p.by) / 2 + (s.vuur.y - (p.ay + p.by) / 2) * 0.1;
    t.stap(2);
    expect(p.poort.open).toBe(true);
    // Weer weg: na een korte tijd vanzelf dicht.
    s.held.x = s.vuur.x + 60;
    s.held.y = s.vuur.y + 60;
    t.stap(90);
    expect(p.poort.open).toBe(false);
    // 's Nachts ook dicht.
    t.spel.startNacht();
    t.stap(2);
    for (const q of poorten) expect(q.poort.open).toBe(false);
  });
});
