// Kogels (0.18.0): de held draagt er hooguit 100, de rest gaat naar de wapenkamer; overlevenden halen kogels
// alleen uit de wapenkamer, en zonder wapenkamer krijgen ze 12 per nacht.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel, voorDeur } from './spel';

const max = instellingen.held.maxKogels;

function wapenkamer(t: TestSpel) {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = true;
  const plek = bouw.beginPlekGebouw('wapenkamer', { x: t.binnen.vuur.x + 220, y: t.binnen.vuur.y });
  const wk = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'wapenkamer');
  bouw.directBouwen = false;
  expect(wk?.af).toBe(true);
  return wk;
}

describe('kogels', () => {
  test('de held draagt hooguit 100 kogels', async () => {
    const t = await startSpel();
    t.spel.kogelsErbij(1000);
    expect(t.binnen.held.kogels).toBe(max);
  });

  test('zonder wapenkamer blijft wat hij niet kan dragen in het lichaam', async () => {
    const t = await startSpel();
    t.dag(2);
    const held = t.binnen.held;
    held.kogels = max - 10;
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 30, 0, 0);
    const lichaam = t.binnen.lichamen.lijst.at(-1);
    t.binnen.gelootDoor(lichaam);
    expect(held.kogels).toBe(max);
    expect(held.kogelsMee).toBe(0);
    expect(lichaam.kogels).toBe(20);
  });

  test('met wapenkamer neemt hij de rest mee en legt die in de wapenkamer', async () => {
    const t = await startSpel();
    t.dag(3);
    const wk = wapenkamer(t);
    const held = t.binnen.held;
    held.kogels = max - 10;
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 30, 0, 0);
    t.binnen.gelootDoor(t.binnen.lichamen.lijst.at(-1));
    expect(held.kogels).toBe(max);
    expect(held.kogelsMee).toBe(20);
    held.x = voorDeur(wk).x;
    held.y = voorDeur(wk).y;
    t.binnen.werkWapenkamerBij();
    expect(held.kogelsMee).toBe(0);
    expect(wk.inhoud).toBe(20);
  });

  test('bij de wapenkamer vult de held niet meer vanzelf aan; de schuifbalk verschuift kogels (sinds 0.23.0)', async () => {
    const t = await startSpel();
    t.dag(3);
    const wk = wapenkamer(t);
    wk.inhoud = 50;
    const held = t.binnen.held;
    held.kogels = 70;
    held.x = voorDeur(wk).x;
    held.y = voorDeur(wk).y;
    t.binnen.werkWapenkamerBij();
    expect(held.kogels).toBe(70);
    expect(wk.inhoud).toBe(50);
    // Schuif naar 100: er komen 30 uit de wapenkamer.
    expect(t.spel.verschuifKogels(wk, 100)).toBe(max);
    expect(wk.inhoud).toBe(20);
    // Schuif naar 40: er gaan 60 terug.
    expect(t.spel.verschuifKogels(wk, 40)).toBe(40);
    expect(wk.inhoud).toBe(80);
    // Meer dan er is: hij krijgt wat er ligt.
    held.kogels = 0;
    wk.inhoud = 25;
    expect(t.spel.verschuifKogels(wk, 100)).toBe(25);
  });

  test('overlevenden halen kogels uit de wapenkamer, nooit van de held', async () => {
    const t = await startSpel();
    t.dag(3);
    const wk = wapenkamer(t);
    wk.inhoud = 30;
    t.binnen.held.kogels = 77;
    const ov = t.binnen.overlevenden;
    const kreeg = ov.neemKogels(12);
    expect(kreeg).toBe(12);
    expect(wk.inhoud).toBe(18);
    expect(t.binnen.held.kogels).toBe(77);
    // Is de wapenkamer leeg, dan krijgt hij niets (ook niet van de held).
    wk.inhoud = 0;
    expect(ov.neemKogels(12)).toBe(0);
    expect(t.binnen.held.kogels).toBe(77);
  });

  test('zonder wapenkamer krijgt een bewaker elke nacht 12 kogels en kan hij niet aanvullen', async () => {
    const t = await startSpel();
    t.dag(2);
    t.spel.overlevendenErbij();
    const ov = t.binnen.overlevenden;
    const o = ov.lijst[0];
    // Sinds 0.21.0 vechten alleen bewakers (barak, met een wapen uit de wapenkamer). Daarna gaat de wapenkamer weg.
    const bouw = t.binnen.bouw;
    const wk = wapenkamer(t);
    wk.pistolen = 1;
    bouw.directBouwen = true;
    const plek = bouw.beginPlekGebouw('barak', { x: t.binnen.vuur.x - 260, y: t.binnen.vuur.y });
    const barak = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'barak');
    bouw.directBouwen = false;
    expect(ov.stelAan(o, barak, true)).toBe(true);
    bouw.weg(wk);
    expect(o.pistool).toBe(true);
    o.kogels = 0;
    t.binnen.held.kogels = 77;
    t.spel.startNacht();
    t.stap(2);
    expect(o.kogels).toBe(instellingen.overlevenden.kogelsDragen);
    expect(ov.neemKogels(12)).toBe(0);
    expect(t.binnen.held.kogels).toBeLessThanOrEqual(77);
  });
});
