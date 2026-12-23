// Het landschap (0.26.0, stap K18): rivier, bergen en heuvels.
import { describe, expect, it } from 'vitest';
import { startSpel } from './spel';
import { landschap, RIVIER, BERG, HEUVEL } from '../src/systemen/landschap';
import { ontleed } from '../src/systemen/bewaren';
import { KAART_RAND } from '../src/config/kaart';

const vak = 64;
/**
 * Het midden van vakje (vx, vy) van de oude kaart (64 x 64). Sinds 0.46.0 ligt die in het midden van de grote kaart:
 * KAART_RAND vakjes verder naar rechts en naar onder.
 */
const m = (vx: number, vy: number) => ({ x: (vx + KAART_RAND + 0.5) * vak, y: (vy + KAART_RAND + 0.5) * vak });
// Vaste plekken op de kaart (src/config/kaart.ts): de rivier rechts van het vuur, de bergwand links, een heuvel.
const RIVIER_VAK = m(38, 32);
const BERG_VAK = m(23, 32);
const HEUVEL_VAK = m(28, 38);

/** Een zombie wakker maken op (x, y), met veel leven (zodat hij blijft staan als hij geraakt wordt). */
function zombieOp(s: any, x: number, y: number) {
  s.extraZombies(1);
  const z = s.zombies.lijst.find((z: any) => z.actief && !z.getest);
  z.getest = true;
  z.x = x;
  z.y = y;
  z.leven = 999;
  return z;
}

describe('Landschap', () => {
  it('de kaart heeft een rivier van rand tot rand, bergen en heuvels op de verwachte plek', () => {
    expect(landschap.op(RIVIER_VAK.x, RIVIER_VAK.y)).toBe(RIVIER);
    expect(landschap.op(BERG_VAK.x, BERG_VAK.y)).toBe(BERG);
    expect(landschap.op(HEUVEL_VAK.x, HEUVEL_VAK.y)).toBe(HEUVEL);
    // Elke rij heeft water: de rivier loopt van boven naar onder.
    for (let vy = 0; vy < landschap.hoog; vy++) {
      let water = false;
      for (let vx = 0; vx < landschap.breed; vx++) if (landschap.vakSoort(vx, vy) === RIVIER) water = true;
      expect(water).toBe(true);
    }
    // Het vuur ligt op open grond en is bereikbaar; de overkant van de rivier niet (zonder brug).
    expect(landschap.bereikbaar(2048 + KAART_RAND * vak, 2048 + KAART_RAND * vak)).toBe(true);
    expect(landschap.bereikbaar(m(50, 32).x, m(50, 32).y)).toBe(false);
    // Er ligt bos binnen bereik van het vuur.
  });

  it('niemand loopt door rivier of berg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(2);
    // De held midden in de rivier: hij komt aan de kant.
    s.held.x = RIVIER_VAK.x;
    s.held.y = RIVIER_VAK.y;
    t.stap(2);
    expect(landschap.hard(s.held.x, s.held.y)).toBe(false);
    s.held.x = BERG_VAK.x;
    s.held.y = BERG_VAK.y;
    t.stap(2);
    expect(landschap.hard(s.held.x, s.held.y)).toBe(false);
    // Zombies 's nachts: ze lopen naar het vuur maar komen nooit in het water of op de berg.
    s.startNacht();
    s.zombieSchade = false;
    const z1 = zombieOp(s, RIVIER_VAK.x, RIVIER_VAK.y);
    const z2 = zombieOp(s, BERG_VAK.x, BERG_VAK.y);
    for (let i = 0; i < 600; i++) {
      t.stap(1);
      for (const z of [z1, z2]) expect(landschap.raaktHard(z.x, z.y, 4)).toBe(false);
    }
    // Een overlevende ook niet.
    s.overlevendenErbij();
    const o = s.overlevenden.lijst.at(-1);
    o.x = RIVIER_VAK.x;
    o.y = RIVIER_VAK.y + 10;
    t.stap(30);
    expect(landschap.hard(o.x, o.y)).toBe(false);
  });

  it('een kogel gaat over de rivier, niet door een berg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(2);
    // Over de rivier: van de linkeroever naar een zombie op de rechteroever.
    const z = zombieOp(s, m(41, 32).x, m(41, 32).y);
    s.kogels.vuur(m(36, 32).x, z.y, 0, false, 10, 400);
    t.stap(30);
    expect(z.leven).toBeLessThan(999);
    // Door de berg: van rechts van de bergwand naar een zombie links ervan.
    const z2 = zombieOp(s, m(18, 32).x, m(18, 32).y);
    s.kogels.vuur(m(27, 32).x, z2.y, Math.PI, false, 10, 600);
    t.stap(40);
    expect(z2.leven).toBe(999);
    expect(landschap.bergTussen(m(27, 32).x, z2.y, z2.x, z2.y)).toBe(true);
    expect(landschap.bergTussen(m(36, 32).x, z.y, z.x, z.y)).toBe(false);
  });

  it('vanaf een heuvel schiet de held verder', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(2);
    const bereik = s.held.wapen.bereik;
    expect(s.held.wapen.soort).toBe('schiet');
    // Een zombie net buiten het gewone bereik, maar binnen het bereik vanaf de heuvel.
    const afstand = bereik * 1.2;
    s.held.x = HEUVEL_VAK.x;
    s.held.y = HEUVEL_VAK.y;
    const z = zombieOp(s, HEUVEL_VAK.x + afstand, HEUVEL_VAK.y);
    expect(s.kiesDoel().doel).toBe(z);
    // Op gewoon gras (even ver weg): niet.
    s.held.x = HEUVEL_VAK.x + 3 * vak;
    s.held.y = HEUVEL_VAK.y - 4 * vak;
    z.x = s.held.x + afstand;
    z.y = s.held.y;
    expect(landschap.heuvel(s.held.x, s.held.y)).toBe(false);
    expect(s.kiesDoel().doel).toBe(null);
  });

  it('zombies verschijnen nooit in, vlak naast of achter rivier en bergen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    for (let i = 0; i < 300; i++) {
      const p = s.zombies.verschijnPlek();
      expect(landschap.raaktHard(p.x, p.y, 20)).toBe(false);
      expect(landschap.bereikbaar(p.x, p.y)).toBe(true);
    }
  });

  it('niets bouwen in de rivier of op een berg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    expect(s.bouw.kanGebouw('opslag', RIVIER_VAK.x / vak, RIVIER_VAK.y / vak)).toBe(false);
    expect(s.bouw.kanGebouw('tent', BERG_VAK.x / vak, BERG_VAK.y / vak)).toBe(false);
    expect(s.bouw.kanGebouw('fakkel', BERG_VAK.x / vak, BERG_VAK.y / vak)).toBe(false);
    // Een muur door de rivier ook niet (de bouwgrens even groot genoeg).
    s.kamp.niveau = 4;
    const stukken = s.bouw.muurUitSpoor([{ x: m(36, 30).x, y: m(36, 30).y }, { x: m(36, 30).x + 4 * vak, y: m(36, 30).y }], 0);
    expect(s.bouw.kanMuren(stukken).some((k: boolean) => !k)).toBe(true);
  });

  it('een opgeslagen spel van een andere kaart (of van vóór het landschap) laadt niet', async () => {
    const t = await startSpel();
    const goed = t.binnen.maakOpslag();
    expect(ontleed(JSON.stringify(goed)).soort).toBe('goed');
    // Sinds 0.27.0: een goed spel van een oudere kaart geeft een eigen melding ("Nieuwe kaart: een nieuw kamp").
    expect(ontleed(JSON.stringify({ ...goed, kaart: 'anders' })).soort).toBe('kaart');
    expect(ontleed(JSON.stringify({ ...goed, kaart: 'anders', nacht: 'twee' })).soort).toBe('kapot');
    expect(ontleed(JSON.stringify({ ...goed, versie: 1 })).soort).toBe('kapot');
  });
});
