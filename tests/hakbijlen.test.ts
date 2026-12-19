// Hakbijlen (sinds 0.21.0): de eerste op dag 1 (sinds 0.24.0; was dag 3), de dag erna gegarandeerd nog een. De held draagt er maar één: zonder
// wapenkamer blijft een tweede in het lichaam, met wapenkamer neemt hij hem mee daarheen.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel, voorDeur } from './spel';

const bijlDag = instellingen.held.bijlOpDag;

/** Een lichaam bij de held neerleggen en meteen doorzoeken. Geeft het lichaam terug. */
function loot(t: TestSpel) {
  const s = t.binnen;
  s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
  const l = s.lichamen.lijst[s.lichamen.lijst.length - 1];
  s.gelootDoor(l);
  return l;
}

function wapenkamer(t: TestSpel) {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = true;
  const plek = bouw.beginPlekGebouw('wapenkamer', { x: t.binnen.vuur.x + 220, y: t.binnen.vuur.y });
  const wk = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'wapenkamer');
  bouw.directBouwen = false;
  return wk;
}

describe('hakbijlen', () => {
  test('de eerste hakbijl zit in het eerste lichaam dat je op dag 1 loot, niet eerder', async () => {
    expect(bijlDag).toBe(1);
    const t = await startSpel();
    // Het spel begint met nacht 1: een lichaam van die nacht heeft nog geen bijl.
    expect(t.binnen.fase).toBe('nacht');
    loot(t);
    expect(t.binnen.held.heeft('bijl')).toBe(false);
    t.dag(1);
    const l = loot(t);
    expect(t.binnen.held.heeft('bijl')).toBe(true);
    // Alleen het eerste lichaam: het volgende heeft (op dag 1) geen gegarandeerde bijl.
    expect(l.bijl).toBe(false);
    const tweede = loot(t);
    expect(tweede.bijl).toBe(false);
  });

  test('de held draagt maar 1 hakbijl: zonder wapenkamer blijft de tweede in het lichaam', async () => {
    const t = await startSpel();
    t.dag(bijlDag);
    loot(t);
    t.dag(bijlDag + 1);
    const l = loot(t); // de gegarandeerde tweede bijl
    expect(t.binnen.held.spullen.filter((n: string) => n === 'bijl').length).toBe(1);
    expect(l.bijl).toBe(true);
    expect(t.binnen.lichamen.lijst).toContain(l);
    expect(t.binnen.held.bijlenMee).toBe(0);
  });

  test('met een wapenkamer neemt hij een tweede bijl mee en legt hij hem daar neer', async () => {
    const t = await startSpel();
    t.dag(bijlDag);
    loot(t);
    const wk = wapenkamer(t);
    t.dag(bijlDag + 1);
    const l = loot(t);
    expect(l.bijl).toBe(false);
    expect(t.binnen.held.bijlenMee).toBe(1);
    // Langs de wapenkamer: de bijl gaat erin.
    t.binnen.held.x = voorDeur(wk).x;
    t.binnen.held.y = voorDeur(wk).y;
    t.binnen.werkWapenkamerBij();
    expect(t.binnen.held.bijlenMee).toBe(0);
    expect(wk.bijlen).toBe(1);
  });

  test('de tweede bijl is gegarandeerd, maar maar één keer', async () => {
    const t = await startSpel();
    t.dag(bijlDag);
    loot(t);
    wapenkamer(t);
    t.dag(bijlDag + 1);
    loot(t);
    expect(t.binnen.held.bijlenMee).toBe(1);
    // Het volgende lichaam heeft geen gegarandeerde bijl meer (de kans op een losse bijl zetten we op 0).
    const kans = instellingen.looten.bijlKans;
    (instellingen.looten as { bijlKans: number }).bijlKans = 0;
    loot(t);
    expect(t.binnen.held.bijlenMee).toBe(1);
    (instellingen.looten as { bijlKans: number }).bijlKans = kans;
  });

  test('heeft hij zijn bijl afgegeven aan een houthakkershut, dan pakt hij een nieuwe gewoon op', async () => {
    const t = await startSpel();
    t.dag(bijlDag);
    loot(t);
    const bouw = t.binnen.bouw;
    bouw.directBouwen = true;
    const plek = bouw.beginPlekGebouw('houthakkershut', { x: t.binnen.vuur.x - 260, y: t.binnen.vuur.y });
    const hut = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'houthakkershut');
    bouw.directBouwen = false;
    expect(t.spel.geefBijlAan(hut)).toBe(true);
    expect(t.binnen.held.heeft('bijl')).toBe(false);
    expect(hut.bijlen).toBe(1);
    // De eerste bijl komt niet opnieuw; de gegarandeerde tweede wel (de dag erna).
    loot(t);
    expect(t.binnen.held.heeft('bijl')).toBe(false);
    t.dag(bijlDag + 1);
    loot(t);
    expect(t.binnen.held.heeft('bijl')).toBe(true);
  });
});
