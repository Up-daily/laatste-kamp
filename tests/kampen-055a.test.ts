// Het lopen van iedereen in een vol kamp (0.55.0, deel B): twee van de vier proefkampen (zie kampen.ts).
import { describe, expect, test } from 'vitest';
import { werkdag } from './kampen';

describe('0.55.0 niemand geeft werk op waar hij kan komen', () => {
  test.each([
    ['dicht', 14],
    ['achter', 20],
  ])('kamp "%s" met %i mensen', async (naam, aantal) => {
    const u = await werkdag(naam, aantal, 30);
    expect(u.mensen).toBe(aantal);
    expect(u.onterecht).toEqual([]);
    // Bijna niemand staat stil terwijl hij hoort te lopen, en nooit lang.
    expect(u.langstStil, u.wie).toBeLessThanOrEqual(4);
    expect(u.stil / u.loop).toBeLessThan(0.1);
    // En er wordt echt gewerkt: hout en lappen in de tekeningen, en lichamen doorzocht.
    expect(u.gebouwd).toBeGreaterThan(5);
    expect(u.doorzocht).toBeGreaterThan(5);
  });
});
