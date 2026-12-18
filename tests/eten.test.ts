// Eten en honger (B3, B4, 0.15.0, 0.15.1).
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel } from './spel';

const dragen = instellingen.eten.dragen;

describe('eten', () => {
  test('buit vult eerst de eigen 2 blikjes, de rest gaat mee voor de proviand', async () => {
    const t = await startSpel();
    t.dag(2);
    const { held } = t.binnen;
    held.eten = 0;
    held.etenMee = 0;
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 0, 3, 0);
    const lichaam = t.binnen.lichamen.lijst.at(-1);
    t.binnen.gelootDoor(lichaam);
    expect(held.eten).toBe(dragen);
    expect(held.etenMee).toBe(3 - dragen);
  });

  test('bij de proviand legt hij het mee-eten erin en vult hij zijn eigen voorraad aan', async () => {
    const t = await startSpel();
    t.dag(2);
    const { held, proviand } = t.binnen;
    proviand.leeg();
    held.eten = 0;
    held.etenMee = 3;
    const m = proviand.midden;
    held.x = m.x;
    held.y = m.y + 20;
    t.binnen.werkEtenBij(0.01);
    // 3 erin, daarna pakt hij er 2 uit voor zichzelf.
    expect(held.etenMee).toBe(0);
    expect(held.eten).toBe(dragen);
    expect(proviand.eten).toBe(3 - dragen);
  });

  test('de hongerbalk loopt leeg in honger.balkSeconden', async () => {
    const t = await startSpel();
    t.dag(2);
    const hb = t.binnen.heldHonger;
    t.binnen.held.eten = 0;
    t.binnen.held.etenMee = 0;
    t.binnen.proviand.leeg();
    hb.balk = 1;
    hb.leeg = -1;
    t.binnen.werkEtenBij(instellingen.honger.balkSeconden / 2);
    expect(hb.balk).toBeCloseTo(0.5, 2);
    expect(t.binnen.held.honger).toBe(false);
    t.binnen.werkEtenBij(instellingen.honger.balkSeconden / 2 + 1);
    expect(t.binnen.held.honger).toBe(true);
  });

  test('met honger eet de held meteen uit zijn eigen blikjes', async () => {
    const t = await startSpel();
    t.dag(2);
    const { held } = t.binnen;
    held.x += 600; // ver van de proviand
    held.eten = 2;
    t.binnen.heldHonger.balk = 0.001;
    t.binnen.werkEtenBij(1);
    expect(held.eten).toBe(1);
    expect(held.honger).toBe(false);
    expect(t.binnen.heldHonger.balk).toBe(1);
  });

  test('held met honger wordt zwakker en langzamer, maar sterft niet', async () => {
    const t = await startSpel();
    t.dag(2);
    const { held } = t.binnen;
    held.x += 600;
    held.eten = 0;
    held.etenMee = 0;
    t.binnen.proviand.leeg();
    const maxVoor = held.max;
    t.binnen.heldHonger.balk = 0.001;
    t.binnen.werkEtenBij(1);
    t.binnen.werkEtenBij(instellingen.honger.heldZwakSeconden + 1);
    expect(held.honger).toBe(true);
    expect(held.max).toBeCloseTo(maxVoor * instellingen.honger.heldLeven, 0);
    expect(held.levend).toBe(true);
    t.binnen.werkEtenBij(1000);
    expect(held.levend).toBe(true);
  });

  test('een overlevende met te lang honger sterft', async () => {
    const t = await startSpel();
    t.dag(2);
    t.spel.overlevendenErbij();
    t.stap(2);
    const ov = t.binnen.overlevenden;
    const o = ov.lijst[0];
    expect(o).toBeDefined();
    o.honger.balk = 0;
    o.honger.leeg = instellingen.honger.sterfSeconden - 0.5;
    ov.update(1, 'dag', t.spel.cameras.main.worldView);
    expect(ov.lijst.includes(o)).toBe(false);
  });
});
