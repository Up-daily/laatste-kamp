// Lopen naar het werk in het echte spel (0.55.0, deel B): lastige gevallen. (Hele kampen: kampen-055a en kampen-055b.)
import { describe, expect, test } from 'vitest';
import { KAART_RAND } from '../src/config/kaart';
import { zetGebouw } from './kampen';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

// De rivier rechts van het vuur (zie brug.test.ts): hier past een brug, en daarachter is de overkant.
const BRUG = { gx: 39 + KAART_RAND, gy: 33 + KAART_RAND };
const OVERKANT = { x: 2800 + KAART_RAND * 64, y: 2112 + KAART_RAND * 64 };

/** Dag 4 zonder zombies en zonder wachtenden, met één overlevende die in dit gebouw werkt. */
async function werker(soort: string, dx: number, dy: number): Promise<{ t: TestSpel; s: Ding; o: Ding; gebouw: Ding }> {
  const t = await startSpel();
  const s = t.binnen as Ding;
  t.dag(4);
  s.zombies.ruimOp();
  s.overlevenden.ruimOp();
  s.lichamen.ruimOp();
  s.overlevendenErbij();
  const o = s.overlevenden.lijst[0];
  for (const ander of s.overlevenden.lijst.slice(1)) s.overlevenden.haalWeg(ander);
  const gebouw = zetGebouw(s, soort, dx, dy);
  expect(s.overlevenden.stelAan(o, gebouw, true)).toBe(true);
  return { t, s, o, gebouw };
}

/** Speel tot het waar is; geeft hoeveel seconden dat duurde (Infinity: het werd nooit waar). */
function tot(t: TestSpel, seconden: number, waar: () => boolean, elke?: () => void): number {
  for (let i = 0; i < seconden * 10; i++) {
    if (waar()) return i / 10;
    t.binnen.zombies.ruimOp();
    t.stap(6);
    elke?.();
  }
  return waar() ? seconden : Infinity;
}

describe('0.55.0 lopen naar het werk', () => {
  test('werk aan de overkant van de rivier slaat hij over; ligt er een brug, dan gaat hij erheen', async () => {
    const { t, s, o } = await werker('werkplaats', -200, -150);
    zetGebouw(s, 'opslag', -120, 110);
    s.houtErbij(40);
    const ver = zetGebouw(s, 'fakkel', OVERKANT.x - s.vuur.x, OVERKANT.y - s.vuur.y, false);
    const dichtbij = zetGebouw(s, 'fakkel', -260, 0, false);
    s.geefLappenAanKamp(10, s.vuur);
    expect(ver && dichtbij).toBeTruthy();
    expect(s.muurloop.rooster.kanKomen(o, ver)).toBe(false);
    let erheen = 0;
    // Het werk dat wel kan, maakt hij gewoon af; aan de overkant begint hij niet eens.
    const kijk = () => (erheen += o.werk?.plan === ver ? 1 : 0);
    expect(tot(t, 40, () => dichtbij.af, kijk)).toBeLessThan(40);
    tot(t, 5, () => false, kijk);
    expect(erheen).toBe(0);
    expect(ver.af).toBe(false);
    // Er komt een brug: vanzelf (zonder nieuwe dag) gaat hij het nu wel doen.
    s.bouw.directBouwen = true;
    expect(s.bouw.plaatsBrug(BRUG.gx, BRUG.gy, 0)?.af).toBe(true);
    s.bouw.directBouwen = false;
    expect(tot(t, 60, () => ver.af)).toBeLessThan(60);
  });

  test('komt er een gebouw midden op zijn route, dan loopt hij eromheen', async () => {
    const { t, s, o, gebouw } = await werker('verzamelpost', -300, 0);
    const v = s.vuur;
    // Een lichaam recht onder hem, en halverwege komt er een gebouw bij.
    o.x = gebouw.x;
    o.y = gebouw.y + 110;
    s.lichamen.leg(gebouw.x, gebouw.y + 480, 0, 'loper', 1, 0, 1);
    const l = s.lichamen.lijst.at(-1);
    expect(tot(t, 5, () => o.werk?.lichaam === l && o.stand === 'loopt')).toBeLessThan(5);
    t.stap(30);
    const muur = zetGebouw(s, 'werkplaats', gebouw.x - v.x, gebouw.y + 300 - v.y);
    expect(muur.af).toBe(true);
    let opgegeven = 0;
    const geefOp = s.overlevenden.taken.geefOp.bind(s.overlevenden.taken);
    s.overlevenden.taken.geefOp = (m: Ding) => {
      opgegeven++;
      geefOp(m);
    };
    expect(tot(t, 15, () => l.doorzocht || !s.lichamen.lijst.includes(l))).toBeLessThan(15);
    expect(opgegeven).toBe(0);
  });

  test('ook wie nog bij je kamp moet komen, loopt om een nieuw gebouw heen', async () => {
    const t = await startSpel();
    const s = t.binnen as Ding;
    t.dag(4);
    s.zombies.ruimOp();
    const komt = () => s.overlevenden.lijst.filter((o: Ding) => o.stand === 'wacht');
    expect(tot(t, 20, () => komt().length > 0)).toBeLessThan(20);
    t.stap(60);
    // Een gebouw vlak voor ieder van hen, recht op hun weg naar het vuur.
    for (const o of komt()) {
      if (o.buiten !== 'komt') continue;
      const d = Math.hypot(o.doel.x - o.x, o.doel.y - o.y);
      const f = Math.min(0.5, 130 / d);
      zetGebouw(s, 'werkplaats', o.x + (o.doel.x - o.x) * f - s.vuur.x, o.y + (o.doel.y - o.y) * f - s.vuur.y);
    }
    // Hooguit 900 ver lopen met 95 per seconde: ruim binnen 25 seconden zit iedereen bij het vuur.
    expect(tot(t, 25, () => komt().every((o: Ding) => o.buiten === 'zit'))).toBeLessThan(25);
  });

  test('eten dat een looter nergens kwijt kan, ligt in een bundeltje op de grond (niets verdwijnt)', async () => {
    const { t, s, o } = await werker('verzamelpost', -300, 0);
    const taken = s.overlevenden.taken;
    o.buit = { ...(o.buit ?? { eten: 0, lappen: 0, kogels: 0, bijlen: 0, pistolen: 0, radios: 0, munten: 0, schroot: 0, lichamen: 0 }), eten: 2 };
    o.overslaan.add(s.proviand, 60);
    taken.kies(o);
    const bundel = s.lichamen.lijst.find((l: Ding) => l.bundel);
    expect(bundel?.eten).toBe(2);
    expect(o.buit === null || o.buit.eten === 0).toBe(true);
    // Hij pakt het niet meteen weer op.
    t.stap(60 * 5);
    expect(s.lichamen.lijst.includes(bundel)).toBe(true);
    expect(bundel.eten).toBe(2);
  });
});
