// Muren tegen het landschap (0.26.0, deel C): een muur tegen de rivier of een berg sluit zonder gat aan.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { landschap } from '../src/systemen/landschap';
import { KAART_RAND } from '../src/config/kaart';

/** Sinds 0.46.0 ligt de oude kaart in het midden van de grote: alle plekken van de oude kaart zoveel verder. */
const D = KAART_RAND * 64;

/** Een muur van de rivier (boven het vuur) om het vuur heen terug naar de rivier (onder het vuur). */
function muurTegenRivier(t: TestSpel) {
  const s = t.binnen;
  s.kamp.niveau = 2;
  const b = s.bouw;
  b.directBouwen = true;
  const hoeken = [
    { x: 2420 + D, y: 1900 + D },
    { x: 1850 + D, y: 1900 + D },
    { x: 1850 + D, y: 2350 + D },
    { x: 2420 + D, y: 2350 + D },
  ];
  const spoor = [];
  for (let i = 0; i < hoeken.length - 1; i++) {
    const a = hoeken[i];
    const c = hoeken[i + 1];
    const n = Math.ceil(Math.hypot(c.x - a.x, c.y - a.y) / 8);
    for (let j = 0; j < n; j++) spoor.push({ x: a.x + ((c.x - a.x) * j) / n, y: a.y + ((c.y - a.y) * j) / n });
  }
  spoor.push(hoeken[hoeken.length - 1]);
  const stukken = b.muurUitSpoor(spoor, 40);
  expect(b.kanMuren(stukken).every(Boolean)).toBe(true);
  const geplaatst = b.plaatsMuren(stukken);
  expect(geplaatst.length).toBe(stukken.length);
  return geplaatst;
}

describe('Muren tegen het landschap', () => {
  it('een muur tegen de rivier loopt er een stukje in door (geen gat)', async () => {
    const t = await startSpel();
    t.dag(3);
    const stukken = muurTegenRivier(t);
    const half = instellingen.muur.dikte / 2;
    const eerste = stukken[0];
    const laatste = stukken[stukken.length - 1];
    expect(landschap.hard(eerste.ax, eerste.ay)).toBe(true);
    expect(landschap.hard(laatste.bx, laatste.by)).toBe(true);
    // Niet te diep: net buiten het stukje in het water is het droog.
    expect(landschap.raaktHard(eerste.ax - (instellingen.landschap.muurDiepte + half + 4), eerste.ay, half)).toBe(false);
  });

  it('muur plus rivier is een dichte ommuring: de trappen staan aan de kant van het vuur', async () => {
    const t = await startSpel();
    t.dag(3);
    muurTegenRivier(t);
    t.stap(3);
    const v = t.binnen.vuur;
    const trappen = t.binnen.muurloop.alleTrappen;
    expect(trappen.length).toBeGreaterThan(0);
    for (const tr of trappen) expect((v.x - tr.cx) * tr.nx + (v.y - tr.cy) * tr.ny).toBeGreaterThan(0);
  });

  it('een zombie komt niet langs het uiteinde bij de rivier naar binnen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    muurTegenRivier(t);
    s.bouw.lichtBij = () => null;
    t.stap(2);
    s.startNacht();
    s.zombieSchade = false;
    t.stap(2);
    for (const z of s.zombies.lijst) z.actief = false;
    s.extraZombies(1);
    const z = s.zombies.lijst.find((z: any) => z.actief);
    z.leven = 9999;
    z.snelheid = 120;
    // Buiten de muur, vlak bij het uiteinde aan de rivier.
    z.x = 2380 + D;
    z.y = 1800 + D;
    s.held.x = s.vuur.x - 100;
    s.held.y = s.vuur.y;
    let raak = false;
    let dichtst = Infinity;
    for (let i = 0; i < 60 * 30; i++) {
      t.stap(1);
      if (z.muur) raak = true;
      dichtst = Math.min(dichtst, Math.hypot(z.x - s.vuur.x, z.y - s.vuur.y));
    }
    expect(raak).toBe(true);
    expect(dichtst).toBeGreaterThan(150);
  });
});
