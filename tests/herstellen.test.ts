// Herstellen (stap K11, sinds 0.24.0): de held herstelt met hout een beschadigd bouwwerk, bouwers doen het met hout uit
// de opslag. Helemaal herstellen kost nooit meer dan opnieuw bouwen, en 's nachts kan het niet.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { stammenNodig, herstelMetStam, levenPerStam } from '../src/systemen/herstel';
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

/** De held vlak naast het stuk muur, stil, met `stammen` hout op zijn rug. */
function heldErnaast(t: TestSpel, b: { x: number; y: number }, stammen: number) {
  const held = t.binnen.held;
  held.x = b.x - instellingen.muur.dikte / 2 - 10;
  held.y = b.y;
  held.draagt = stammen;
  return held;
}

describe('herstellen: de regels', () => {
  test('helemaal herstellen kost nooit meer stammen dan opnieuw bouwen', () => {
    for (const kost of [1, 2, 8, 10, 15, 20]) {
      for (const max of [30, 100, 120, 160]) {
        for (let leven = 1; leven < max; leven += 1) {
          const h = { leven, max };
          let stammen = 0;
          while (stammenNodig(h, kost) > 0) {
            herstelMetStam(h, kost);
            stammen++;
          }
          expect(stammen).toBeLessThanOrEqual(kost);
        }
      }
    }
  });

  test('een stuk muur van 8 hout: elke stam geeft een achtste van zijn leven', () => {
    expect(instellingen.muur.houtPerStuk).toBe(8);
    expect(levenPerStam(instellingen.muur.leven, 8)).toBe(instellingen.muur.leven / 8);
    // Bijna kapot: hooguit 8 stammen tot vol.
    expect(stammenNodig({ leven: 1, max: instellingen.muur.leven }, 8)).toBe(8);
    // Minder dan een halve stam schade: heel genoeg (geen hout verspillen).
    expect(stammenNodig({ leven: instellingen.muur.leven - 5, max: instellingen.muur.leven }, 8)).toBe(0);
  });
});

describe('herstellen in het spel', () => {
  test('de held herstelt overdag een beschadigde muur met het hout dat hij draagt', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 60);
    t.stap(10);
    expect(b.leven).toBe(instellingen.muur.leven - 60);
    // De schade is te zien: donkerder (en bij flinke schade scheuren).
    expect(b.schadeTint).toBeGreaterThan(0);
    const held = heldErnaast(t, b, 6);
    t.stap(60 * 4);
    expect(b.leven).toBe(instellingen.muur.leven);
    // 60 schade = 4 stammen van 15 leven.
    expect(held.draagt).toBe(2);
    expect(b.schadeTint).toBe(0);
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

  test('een bouwer herstelt met hout uit de opslag als er geen tekening is', async () => {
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
    // (Hooguit een minuut; stoppen zodra hij heel is, zodat de test ook onder belasting op tijd klaar is.)
    for (let i = 0; i < 60 * 60 && b.leven < instellingen.muur.leven; i += 30) t.stap(30);
    expect(b.leven).toBe(instellingen.muur.leven);
    // 90 schade = 6 stammen uit de opslag (niet meer dan nodig).
    expect(opslag.inhoud).toBe(20 - 6);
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
    // De held herstelt de tent met hooguit tentStammen stammen.
    const tent = s.tenten.lijst[0];
    const held = s.held;
    held.x = tent.x;
    held.y = tent.draai.cy + (tent.draai.lby + 12);
    held.draagt = 5;
    t.stap(60 * 3);
    expect(tent.leven).toBe(tent.max);
    expect(5 - held.draagt).toBeLessThanOrEqual(instellingen.herstel.tentStammen);
  });
});
