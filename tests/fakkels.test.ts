// Fakkels (0.19.0): kosten, lokken, kapot na genoeg klappen.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel } from './spel';

function fakkelBij(t: TestSpel, x: number, y: number, direct: boolean) {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = direct;
  const v = instellingen.kaart.vakjeGrootte;
  const f = bouw.plaatsFakkel(Math.round(x / v), Math.round(y / v));
  bouw.directBouwen = false;
  expect(f).toBeTruthy();
  return f;
}

describe('fakkels', () => {
  test('een losse fakkel kost 1 hout en 1 lap', async () => {
    const t = await startSpel();
    t.dag(3);
    const v = t.binnen.vuur;
    const f = fakkelBij(t, v.x + 250, v.y + 250, false);
    expect(f.nodig).toBe(instellingen.fakkel.hout);
    expect(f.lappenNodig).toBe(instellingen.fakkel.lappen);
    expect(f.af).toBe(false);
  });

  test('een fakkel lokt een zombie in de buurt', async () => {
    const t = await startSpel();
    t.spel.springNaarNacht(2);
    t.binnen.zombies.ruimOp();
    t.binnen.zombieSchade = false;
    t.spel.extraZombies(1);
    t.stap(30);
    const z = t.binnen.zombies.lijst.find((x: { actief: boolean }) => x.actief);
    expect(z).toBeTruthy();
    // De held ver weg, de fakkel vlak bij de zombie.
    t.binnen.held.x = z.x > t.binnen.vuur.x ? 80 : 4000;
    // Een vrije plek vlakbij (niet op een boom).
    const bouw = t.binnen.bouw;
    const v = instellingen.kaart.vakjeGrootte;
    let f = null;
    for (let i = 0; i < 16 && !f; i++) {
      const hoek = (i / 16) * Math.PI * 2;
      const gx = Math.round((z.x + Math.cos(hoek) * 130) / v);
      const gy = Math.round((z.y + Math.sin(hoek) * 130) / v);
      if (bouw.kanGebouw('fakkel', gx, gy)) f = fakkelBij(t, gx * v, gy * v, true);
    }
    expect(f?.af).toBe(true);
    t.stap(40);
    expect(z.doel).toBe('licht');
  });

  test('een fakkel is na genoeg klappen kapot en weg', async () => {
    const t = await startSpel();
    t.dag(3);
    const v = t.binnen.vuur;
    const bouw = t.binnen.bouw;
    const f = fakkelBij(t, v.x + 250, v.y - 250, true);
    const klap = 10;
    const nodig = Math.ceil(instellingen.fakkel.leven / klap);
    for (let i = 0; i < nodig - 1; i++) expect(bouw.raak(f, klap)).toBe(false);
    expect(bouw.lijst.includes(f)).toBe(true);
    expect(bouw.raak(f, klap)).toBe(true);
    expect(bouw.lijst.includes(f)).toBe(false);
  });
});
