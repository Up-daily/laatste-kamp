// "Wat is er nieuw" (0.24.2): de lijst is compleet en het bord opent, scrolt en sluit.
import { describe, expect, it } from 'vitest';
import { nieuws } from '../src/teksten/nieuws';
import { version } from '../package.json';
import { startSpel } from './spel';

describe('Wat is er nieuw', () => {
  it('de huidige versie staat bovenaan, met 1 tot 3 regels in beide talen', () => {
    expect(nieuws[0].versie).toBe(version);
    for (const n of nieuws) {
      expect(n.nl.length).toBeGreaterThanOrEqual(1);
      expect(n.nl.length).toBeLessThanOrEqual(3);
      expect(n.en.length).toBe(n.nl.length);
      for (const r of [...n.nl, ...n.en]) expect(r.length).toBeGreaterThan(5);
    }
    // Elke versie maar één keer.
    expect(new Set(nieuws.map((n) => n.versie)).size).toBe(nieuws.length);
  });

  it('opent vanaf het pauzebord en sluit met Terug of Verder', async () => {
    const t = await startSpel();
    const hud = t.hud as any;
    hud.pauzeer();
    hud.openNieuws();
    expect(hud.nieuwsBord).not.toBeNull();
    expect(hud.pauzeBord.visible).toBe(false);
    hud.sluitNieuws();
    expect(hud.nieuwsBord).toBeNull();
    expect(hud.pauzeBord.visible).toBe(true);
    hud.openNieuws();
    hud.hervat();
    expect(hud.nieuwsBord).toBeNull();
    expect(hud.pauzeBord.visible).toBe(false);
  });
});
