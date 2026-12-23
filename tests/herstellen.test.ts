// Herstellen (stap K11, sinds 0.24.0; sinds 0.43.0 alleen met een hamer): de held herstelt met hout (of steen) een
// beschadigd bouwwerk, bouwers doen het met hout uit de opslag. Per stuk komt er zoveel leven bij als de hamer geeft.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { zeldzaamheden, type Zeldzaamheid } from '../src/config/wapens';
import { stukkenNodig, herstelMet, herstelPer, schadeTrap } from '../src/systemen/herstel';
import { startSpel, type TestSpel } from './spel';

/** Een stuk muur dat meteen af is, rechts van het vuur. */
function muurStuk(t: TestSpel) {
  const bouw = t.binnen.bouw;
  const v = t.binnen.vuur;
  bouw.directBouwen = true;
  const spoor = [];
  for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x + 220, y: v.y + y });
  const stukken = bouw.plaatsMuren(bouw.muurUitSpoor(spoor, 0));
  const b = stukken[0];
  bouw.directBouwen = false;
  expect(b.af).toBe(true);
  return b;
}

/** De held vlak naast het stuk muur, stil, met `stammen` hout op zijn rug en een hamer (of geen). */
function heldErnaast(t: TestSpel, b: { x: number; y: number }, stammen: number, hamer: Zeldzaamheid | null = 'gewoon') {
  const held = t.binnen.held;
  held.x = b.x - instellingen.muur.dikte / 2 - 10;
  held.y = b.y;
  held.draagt = stammen;
  held.uit.hamer = hamer;
  return held;
}

describe('herstellen: de regels', () => {
  test('per stuk hout of steen zoveel leven als de hamer geeft (wit 10 tot oranje 40); zonder hamer niets', () => {
    expect(zeldzaamheden.map((z) => herstelPer(z))).toEqual([10, 15, 20, 30, 40]);
    expect(herstelPer(null)).toBe(0);
  });

  test('nooit meer stukken dan nodig, en minder dan een half stuk schade telt als heel', () => {
    for (const per of [10, 15, 20, 30, 40]) {
      for (const max of [10, 40, 60, 100, 150, 250]) {
        for (let leven = 1; leven < max; leven += 1) {
          const h = { leven, max };
          let stukken = 0;
          while (stukkenNodig(h, per) > 0) {
            herstelMet(h, per);
            stukken++;
          }
          expect(stukken).toBeLessThanOrEqual(Math.ceil((max - leven) / per));
          expect(max - h.leven).toBeLessThan(per / 2 + 0.001);
        }
      }
    }
  });

  test('schade in drie stappen: licht beschadigd, zwaar beschadigd, bijna kapot', () => {
    expect(schadeTrap({ leven: 100, max: 100 })).toBe(0);
    expect(schadeTrap({ leven: 80, max: 100 })).toBe(1);
    expect(schadeTrap({ leven: 50, max: 100 })).toBe(2);
    expect(schadeTrap({ leven: 20, max: 100 })).toBe(3);
  });
});

describe('herstellen in het spel', () => {
  test('de held herstelt overdag een beschadigde muur met zijn hamer en het hout dat hij draagt', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 60);
    t.stap(10);
    expect(b.leven).toBe(instellingen.muur.leven - 60);
    // De schade is te zien: donkerder (en bij flinke schade scheuren).
    expect(b.schadeTint).toBeGreaterThan(0);
    const held = heldErnaast(t, b, 8);
    t.stap(60 * 4);
    expect(b.leven).toBe(instellingen.muur.leven);
    // 60 schade = 6 stukken hout met een witte hamer (10 per stuk).
    expect(held.draagt).toBe(2);
    expect(b.schadeTint).toBe(0);
  });

  test('zonder hamer herstelt de held niets', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 60);
    const held = heldErnaast(t, b, 6, null);
    t.stap(60 * 3);
    expect(b.leven).toBe(instellingen.muur.leven - 60);
    expect(held.draagt).toBe(6);
  });

  test("'s nachts herstelt de held ook, als hij stilstaat (sinds 0.40.0; eerst niet)", async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 60);
    t.spel.startNacht();
    t.binnen.zombieSchade = false;
    t.stap(5);
    const held = heldErnaast(t, b, 6);
    t.stap(60 * 4);
    expect(b.leven).toBeGreaterThan(instellingen.muur.leven - 60);
    expect(held.draagt).toBeLessThan(6);
  });

  test('een bouwer met een hamer herstelt met hout uit de opslag als er geen tekening is', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const ov = t.binnen.overlevenden;
    const o = ov.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const bouw = t.binnen.bouw;
    const v = t.binnen.vuur;
    const opslag = bouw.testGebouw('opslag', { x: v.x + 60, y: v.y + 260 });
    bouw.vulOpslag(opslag, 20);
    const wp = bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const b = muurStuk(t);
    bouw.raak(b, 90);
    t.stap(10);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.hamer = 'gewoon';
    // (Hooguit een minuut; stoppen zodra hij heel is, zodat de test ook onder belasting op tijd klaar is.)
    for (let i = 0; i < 60 * 60 && b.leven < instellingen.muur.leven; i += 30) t.stap(30);
    expect(b.leven).toBe(instellingen.muur.leven);
    // 90 schade = 9 stukken hout uit de opslag met een witte hamer (niet meer dan nodig).
    expect(opslag.inhoud).toBe(20 - 9);
  });

  test('"Alles beschadigen" zet alles op de helft, ook de eigen tent en de proviand', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    const s = t.binnen;
    s.herstellen.allesBeschadigen();
    expect(b.leven).toBe(instellingen.muur.leven / 2);
    expect(s.tenten.lijst[0].leven).toBe(instellingen.herstel.tentLeven / 2);
    expect(s.proviand.heel.leven).toBe(instellingen.herstel.proviandLeven / 2);
    // De held herstelt de tent (40 leven, nu 20) met 2 stukken hout en een witte hamer.
    const tent = s.tenten.lijst[0];
    const held = s.held;
    held.x = tent.x;
    held.y = tent.draai.cy + (tent.draai.lby + 12);
    held.draagt = 5;
    held.uit.hamer = 'gewoon';
    t.stap(60 * 3);
    expect(tent.leven).toBe(tent.max);
    expect(5 - held.draagt).toBe(2);
  });
});
