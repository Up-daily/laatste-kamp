// Testmenu "Direct bouwen" (0.18.0, 0.18.2): alles is meteen af, en weghalen geeft nooit hout terug.
import { describe, test, expect } from 'vitest';
import { startSpel } from './spel';

describe('direct bouwen', () => {
  test('een muur is meteen af, en weghalen geeft geen hout terug', async () => {
    const t = await startSpel();
    t.dag(3);
    const bouw = t.binnen.bouw;
    bouw.directBouwen = true;
    const v = t.binnen.vuur;
    const spoor = [];
    for (let x = -160; x <= 160; x += 8) spoor.push({ x: v.x + x, y: v.y - 260 });
    const stukken = bouw.plaatsMuren(bouw.muurUitSpoor(spoor, 0));
    expect(stukken.length).toBeGreaterThan(0);
    for (const b of stukken) expect(b.af).toBe(true);
    const lappenVoor = t.binnen.held.lappen;
    const stammenVoor = t.binnen.stammen.lijst.length;
    for (const b of stukken) bouw.weg(b);
    t.stap(5);
    expect(t.binnen.stammen.lijst.length).toBe(stammenVoor);
    expect(t.binnen.held.lappen).toBe(lappenVoor);
  });

  test('ook als Direct bouwen daarna uit staat, geeft het geen hout terug', async () => {
    const t = await startSpel();
    t.dag(3);
    const bouw = t.binnen.bouw;
    bouw.directBouwen = true;
    const plek = bouw.beginPlekGebouw('opslag', { x: t.binnen.vuur.x + 220, y: t.binnen.vuur.y + 60 });
    const opslag = bouw.plaatsOpslag(plek.gx, plek.gy);
    expect(opslag.af).toBe(true);
    bouw.directBouwen = false;
    const stammenVoor = t.binnen.stammen.lijst.length;
    bouw.weg(opslag);
    t.stap(5);
    expect(t.binnen.stammen.lijst.length).toBe(stammenVoor);
  });
});
