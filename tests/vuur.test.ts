// Het kampvuur herstellen (0.20.0): overdag vanzelf tot de helft, en met hout (een stam erin) tot vol, ook 's nachts.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel } from './spel';

const { leven: max, vanzelfTot, houtHerstel } = instellingen.kampvuur;
const helft = max * vanzelfTot;

/** De held met `stammen` hout naast het vuur zetten. */
function heldBijVuur(t: TestSpel, stammen: number) {
  const held = t.binnen.held;
  held.draagt = stammen;
  held.x = t.binnen.vuur.x + 45;
  held.y = t.binnen.vuur.y;
  return held;
}

describe('kampvuur herstellen', () => {
  test('overdag herstelt het vuur vanzelf, maar niet verder dan de helft', async () => {
    const t = await startSpel();
    t.dag(2);
    const vuur = t.binnen.vuur;
    vuur.zetLeven(helft - 10);
    t.stap(60 * 5);
    expect(vuur.leven).toBeGreaterThan(helft - 10);
    t.stap(60 * 20);
    expect(vuur.leven).toBe(helft);
  });

  test('boven de helft herstelt het vuur niet vanzelf', async () => {
    const t = await startSpel();
    t.dag(2);
    const vuur = t.binnen.vuur;
    vuur.zetLeven(helft + 50);
    t.stap(60 * 10);
    expect(vuur.leven).toBe(helft + 50);
  });

  test("'s nachts herstelt het vuur niet vanzelf", async () => {
    const t = await startSpel();
    t.binnen.zombieSchade = false;
    const vuur = t.binnen.vuur;
    expect(t.binnen.fase).toBe('nacht');
    vuur.zetLeven(100);
    t.stap(60 * 10);
    expect(vuur.leven).toBe(100);
  });

  test('een stam in het vuur herstelt het een stuk', async () => {
    const t = await startSpel();
    t.dag(2);
    const vuur = t.binnen.vuur;
    vuur.zetLeven(helft);
    const held = heldBijVuur(t, 2);
    t.stap(25); // één stam (0,3 seconde)
    expect(held.draagt).toBe(1);
    expect(vuur.leven).toBe(helft + houtHerstel);
  });

  test('met hout wordt het vuur vol, en de held houdt hout over als het vuur geen hout meer nodig heeft', async () => {
    const t = await startSpel();
    t.dag(2);
    const vuur = t.binnen.vuur;
    vuur.zetLeven(max - houtHerstel * 2);
    const held = heldBijVuur(t, 5);
    t.stap(60 * 3);
    expect(vuur.leven).toBe(max);
    expect(held.draagt).toBe(3);
  });

  test("'s nachts kan er wel hout in", async () => {
    const t = await startSpel();
    t.binnen.zombieSchade = false;
    expect(t.binnen.fase).toBe('nacht');
    const vuur = t.binnen.vuur;
    vuur.zetLeven(200);
    const held = heldBijVuur(t, 1);
    t.stap(25);
    expect(held.draagt).toBe(0);
    expect(vuur.leven).toBe(200 + houtHerstel);
  });
});
