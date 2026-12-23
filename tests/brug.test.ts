// Bruggen (0.26.0, deel C): over de rivier, iedereen kan erover, kapot te slaan en te herstellen, bewaard.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { landschap } from '../src/systemen/landschap';
import { ontleed } from '../src/systemen/bewaren';
import { KAART_RAND } from '../src/config/kaart';

// De bocht van de rivier rechts van het vuur (kolommen 38 en 39 van de oude kaart, sinds 0.46.0 KAART_RAND vakjes
// verder: de oude kaart ligt in het midden van de grote): een brug van links naar rechts eroverheen.
const GX = 39 + KAART_RAND;
const GY = 33 + KAART_RAND;
const OVERKANT = { x: 2800 + KAART_RAND * 64, y: 2112 + KAART_RAND * 64 };

function bouwBrug(t: TestSpel) {
  const b = t.binnen.bouw;
  b.directBouwen = true;
  const brug = b.plaatsBrug(GX, GY, 0);
  expect(brug).toBeTruthy();
  expect(brug.af).toBe(true);
  return brug;
}

describe('Bruggen', () => {
  it('een brug past alleen over water, met beide uiteinden op het droge', async () => {
    const t = await startSpel();
    const b = t.binnen.bouw;
    expect(b.kanGebouw('brug', GX, GY, 0)).toBe(true);
    // Op het droge (geen water eronder) niet, en niet in de lengte van de rivier (uiteinden in het water).
    expect(b.kanGebouw('brug', 30, 33, 0)).toBe(false);
    expect(b.kanGebouw('brug', GX, GY, Math.PI / 2)).toBe(false);
    // Op de berg niet.
    expect(b.kanGebouw('brug', 23, 32, 0)).toBe(false);
  });

  it('over een brug kan iedereen naar de overkant; zonder brug niet', async () => {
    const t = await startSpel();
    t.dag(3);
    expect(landschap.bereikbaar(OVERKANT.x, OVERKANT.y)).toBe(false);
    expect(landschap.hard(GX * 64, GY * 64)).toBe(true);
    bouwBrug(t);
    t.stap(1);
    expect(landschap.hard(GX * 64, GY * 64)).toBe(false);
    expect(landschap.bereikbaar(OVERKANT.x, OVERKANT.y)).toBe(true);
    // Een zombie aan de overkant vindt de weg over de brug naar het vuur.
    const s = t.binnen;
    s.bouw.lichtBij = () => null;
    s.startNacht();
    s.zombieSchade = false;
    t.stap(2);
    for (const z of s.zombies.lijst) z.actief = false;
    s.extraZombies(1);
    const z = s.zombies.lijst.find((z: any) => z.actief);
    z.leven = 9999;
    z.snelheid = 120;
    z.x = OVERKANT.x;
    z.y = OVERKANT.y;
    let dichtst = Infinity;
    for (let i = 0; i < 60 * 30 && dichtst > 120; i++) {
      t.stap(1);
      dichtst = Math.min(dichtst, Math.hypot(z.x - s.vuur.x, z.y - s.vuur.y));
    }
    expect(dichtst).toBeLessThan(120);
  });

  it('zombies op de brug slaan hem kapot; dan is het weer water, en herstellen kan', async () => {
    const t = await startSpel();
    t.dag(3);
    const brug = bouwBrug(t);
    const s = t.binnen;
    s.startNacht();
    s.zombieSchade = true;
    t.stap(2);
    for (const z of s.zombies.lijst) z.actief = false;
    s.extraZombies(1);
    const z = s.zombies.lijst.find((z: any) => z.actief);
    z.leven = 9999;
    // Hij blijft midden op de brug staan.
    z.snelheid = 0;
    z.x = GX * 64;
    z.y = GY * 64;
    t.stap(60 * 3);
    expect(brug.leven).toBeLessThan(instellingen.brug.leven);
    s.bouw.raak(brug, 9999);
    t.stap(1);
    expect(brug.af).toBe(false);
    expect(landschap.hard(GX * 64, GY * 64)).toBe(true);
    // De zombie stond erop: hij is aan de kant gezet.
    expect(landschap.hard(z.x, z.y)).toBe(false);
  });

  it('een brug wordt bewaard en geladen', async () => {
    const t = await startSpel();
    t.dag(3);
    bouwBrug(t);
    t.stap(2);
    const tekst = JSON.stringify(t.binnen.maakOpslag());
    const t2 = await startSpel(tekst);
    expect(landschap.bereikbaar(OVERKANT.x, OVERKANT.y)).toBe(false);
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort !== 'goed') return;
    (t2.hud as any).verderSpelen(gelezen.data);
    t2.stap(2);
    const brug = t2.binnen.bouw.lijst.find((b: any) => b.soort === 'brug');
    expect(brug?.af).toBe(true);
    expect(landschap.bereikbaar(OVERKANT.x, OVERKANT.y)).toBe(true);
  });
});
