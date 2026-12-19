// Buit van zombies (0.20.0): elke verslagen zombie heeft 1 lap bij zich, vanaf nacht 1; meer kogels (kogelsPerSchot 1.3).
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { wapens } from '../src/config/wapens';
import { startSpel } from './spel';

describe('buit', () => {
  test('elke verslagen zombie geeft 1 lap, al in nacht 1', async () => {
    const t = await startSpel();
    expect(t.binnen.fase).toBe('nacht');
    expect(t.binnen.nacht).toBe(1);
    for (let i = 0; i < 20; i++) expect(t.binnen.lappenInLichaam()).toBe(1);
  });

  test('een zombie die sterft laat een lichaam met 1 lap achter, en looten geeft die lap', async () => {
    const t = await startSpel();
    t.binnen.zombieSchade = false;
    for (let i = 0; i < 60 * 30 && t.binnen.zombies.lijst.length === 0; i++) t.stap(1);
    const zombie = t.binnen.zombies.lijst[0];
    expect(zombie).toBeTruthy();
    t.binnen.raakZombie(zombie, 9999, 0);
    const lichaam = t.binnen.lichamen.lijst.at(-1);
    expect(lichaam.lappen).toBe(1);
    const held = t.binnen.held;
    const voor = held.lappen;
    t.binnen.gelootDoor(lichaam);
    expect(held.lappen).toBe(voor + 1);
  });

  test('kogels in een lichaam: gemiddeld kogelsPerSchot (1.3) keer de schoten die nodig waren', async () => {
    const t = await startSpel();
    expect(instellingen.looten.kogelsPerSchot).toBe(1.3);
    const leven = 28;
    const verwacht = Math.ceil(leven / wapens.pistool.schade) * 1.3;
    let som = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) som += t.binnen.kogelsInLichaam(leven);
    expect(som / n).toBeGreaterThan(verwacht * 0.95);
    expect(som / n).toBeLessThan(verwacht * 1.05);
  });
});
