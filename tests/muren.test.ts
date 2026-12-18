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

  test('de poort staat overdag open en is \'s nachts dicht', async () => {
    const t = await startSpel();
    t.dag(3);
    t.spel.ommuringRondVuur();
    t.stap(2);
    const poorten = t.binnen.bouw.lijst.filter((b: { poort?: unknown }) => b.poort);
    expect(poorten.length).toBeGreaterThan(0);
    for (const p of poorten) expect(p.poort.open).toBe(true);
    t.spel.startNacht();
    t.stap(2);
    for (const p of poorten) expect(p.poort.open).toBe(false);
    t.spel.nachtKlaar();
    t.stap(3);
    t.spel.naarDag();
    t.stap(2);
    for (const p of poorten) expect(p.poort.open).toBe(true);
  });
});
