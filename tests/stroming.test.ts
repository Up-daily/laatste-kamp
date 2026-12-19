// De stromingskaart (0.26.0, stap K19): zombies zoeken hun weg om rivier, bergen en muren heen.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';

const vak = 64;

/** Een nacht zonder zombie-schade, met één eigen zombie op (x, y) die niet doodgaat. */
async function nachtMetZombie(maak?: (t: TestSpel) => void) {
  const t = await startSpel();
  const s = t.binnen;
  t.dag(3);
  maak?.(t);
  // Geen lokkend licht (muurfakkels trekken domme zombies naar de muur: dat testen we in fakkels.test.ts).
  s.bouw.lichtBij = () => null;
  t.stap(2);
  s.startNacht();
  s.zombieSchade = false;
  t.stap(2);
  // De gewone golf weg: alleen onze zombie telt.
  for (const z of s.zombies.lijst) z.actief = false;
  s.extraZombies(1);
  const z = s.zombies.lijst.find((z: any) => z.actief);
  z.leven = 9999;
  z.snelheid = 120;
  return { t, s, z };
}

/** Speel tot de zombie bij het vuur is (of de tijd op is). Geeft de muren die hij onderweg raakte. */
function loopNaarVuur(t: TestSpel, z: any, seconden: number) {
  const s = t.binnen;
  const geraakt = new Set<any>();
  let dichtst = Infinity;
  for (let i = 0; i < seconden * 60; i++) {
    t.stap(1);
    if (z.muur) geraakt.add(z.muur);
    dichtst = Math.min(dichtst, Math.hypot(z.x - s.vuur.x, z.y - s.vuur.y));
    if (dichtst < 120) break;
  }
  return { geraakt, dichtst };
}

describe('Stromingskaart', () => {
  it('een zombie achter de bergwand loopt eromheen naar het vuur', async () => {
    const { t, s, z } = await nachtMetZombie();
    // Links van de bergwand (kolommen 21 tot 24), op dezelfde hoogte als het vuur.
    z.x = 15.5 * vak;
    z.y = s.vuur.y;
    s.held.x = s.vuur.x + 150;
    s.held.y = s.vuur.y + 150;
    const { dichtst } = loopNaarVuur(t, z, 60);
    expect(dichtst).toBeLessThan(120);
  });

  it('een zombie loopt om een muur heen als de opening dichtbij is (en slaat er niet op)', async () => {
    const { t, s, z } = await nachtMetZombie((t) => {
      const b = t.binnen.bouw;
      b.directBouwen = true;
      const v = t.binnen.vuur;
      const spoor = [];
      for (let y = -300; y <= 300; y += 8) spoor.push({ x: v.x - 300, y: v.y + y });
      b.plaatsMuren(b.muurUitSpoor(spoor, 0));
    });
    z.x = s.vuur.x - 390;
    z.y = s.vuur.y;
    const { geraakt, dichtst } = loopNaarVuur(t, z, 60);
    expect(dichtst).toBeLessThan(120);
    expect(geraakt.size).toBe(0);
  });

  it('zombies vinden een open poort in een ommuring', async () => {
    const { t, s, z } = await nachtMetZombie((t) => t.spel.ommuringRondVuur());
    // De poort 's nachts toch open (alsof de speler hem open liet).
    s.bouw.zetPoorten(true);
    t.stap(1);
    z.x = s.vuur.x - 330;
    z.y = s.vuur.y;
    const { geraakt, dichtst } = loopNaarVuur(t, z, 60);
    expect(dichtst).toBeLessThan(120);
    expect(geraakt.size).toBe(0);
  });

  it('is er geen weg, dan slaat hij zich door het zwakste stuk in de buurt', async () => {
    const { t, s, z } = await nachtMetZombie((t) => t.spel.ommuringRondVuur());
    const v = s.vuur;
    const stukken = s.bouw.lijst.filter((b: any) => b.soort === 'muur' && !b.poort);
    // Het stuk precies links van het vuur: maak het zwak.
    const zwak = stukken.reduce((a: any, b: any) =>
      Math.abs(Math.atan2(b.y - v.y, b.x - v.x)) > Math.abs(Math.atan2(a.y - v.y, a.x - v.x)) ? b : a,
    );
    zwak.leven = 10;
    s.stroming.veranderd();
    // De zombie staat schuin linksboven: het dichtstbijzijnde stuk is een ander, vol stuk.
    z.x = v.x - 330;
    z.y = v.y - 150;
    const { geraakt } = loopNaarVuur(t, z, 20);
    expect(geraakt.size).toBeGreaterThan(0);
    expect([...geraakt][0]).toBe(zwak);
  });

  it('de kaart wordt alleen opnieuw uitgerekend als er iets aan de muren verandert', async () => {
    const { t, s } = await nachtMetZombie((t) => t.spel.ommuringRondVuur());
    s.extraZombies(50);
    t.stap(10);
    const keer = s.stroming.keer;
    t.stap(120);
    expect(s.stroming.keer).toBe(keer);
    s.bouw.zetPoorten(true);
    t.stap(2);
    expect(s.stroming.keer).toBe(keer + 1);
    // Zuinig: één keer uitrekenen blijft ruim onder een beeld.
    expect(s.stroming.rekenMs).toBeLessThan(50);
    expect(instellingen.stroming.cel).toBeGreaterThan(0);
  });
});
