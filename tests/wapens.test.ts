// Wapens als buit (sinds 0.21.0): pistolen gaan naar de wapenkamer; zonder wapenkamer blijven ze liggen. Een bewaker
// (barak) kan alleen met een wapen uit de wapenkamer; haal je hem weg, dan gaat het wapen terug.
import { describe, test, expect } from 'vitest';
import { startSpel, type TestSpel, voorDeur } from './spel';

function bouwMeteen(t: TestSpel, soort: string, dx: number) {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = true;
  const plek = bouw.beginPlekGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y });
  const b = bouw.plaatsOpslag(plek.gx, plek.gy, 0, soort);
  bouw.directBouwen = false;
  return b;
}

function lichaamMetPistool(t: TestSpel) {
  const s = t.binnen;
  s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
  const l = s.lichamen.lijst.at(-1);
  l.pistool = true;
  return l;
}

describe('wapens', () => {
  test('zonder wapenkamer gaat een pistool naar de kist bij de tent (sinds 0.41.0; eerst bleef het liggen)', async () => {
    const t = await startSpel();
    t.dag(2);
    const l = lichaamMetPistool(t);
    t.binnen.gelootDoor(l);
    expect(l.pistool).toBe(false);
    expect(t.binnen.lichamen.lijst).not.toContain(l);
    expect(t.binnen.kist.voorwerpen).toContainEqual({ naam: 'pistool', zeld: 'gewoon' });
    expect(t.binnen.held.pistolenMee).toBe(0);
  });

  test('met een wapenkamer gaat een pistool meteen in de wapenkamer', async () => {
    const t = await startSpel();
    t.dag(2);
    const wk = bouwMeteen(t, 'wapenkamer', 220);
    const l = lichaamMetPistool(t);
    t.binnen.gelootDoor(l);
    expect(t.binnen.held.pistolenMee).toBe(0);
    expect(wk.pistolen).toBe(1);
    expect(voorDeur).toBeTruthy();
  });

  test('een bewaker kan alleen met een wapen uit de wapenkamer; weghalen geeft het wapen terug', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const ov = t.binnen.overlevenden;
    const [a, b] = ov.lijst.filter((o: { stand: string }) => o.stand !== 'wacht');
    const barak = bouwMeteen(t, 'barak', -260);
    // Geen wapenkamer: niet.
    expect(ov.stelAan(a, barak)).toBe(false);
    const wk = bouwMeteen(t, 'wapenkamer', 220);
    // Wapenkamer zonder wapen: niet.
    expect(ov.stelAan(a, barak)).toBe(false);
    wk.pistolen = 1;
    expect(ov.stelAan(a, barak)).toBe(true);
    expect(a.pistool).toBe(true);
    expect(wk.pistolen).toBe(0);
    // Het enige wapen is weg: de tweede kan niet.
    expect(ov.stelAan(b, barak)).toBe(false);
    // Hij had nog geen taak: hij is meteen bewaker (sinds 0.23.0). Weghalen gaat in na zijn slaap; hier meteen.
    expect(ov.baan(a)).toBe('bewaker');
    ov.haalWeg(a, true);
    expect(a.pistool).toBe(false);
    expect(wk.pistolen).toBe(1);
  });

  test('een looter neemt een pistool en een bijl mee naar de kist (sinds 0.41.0); kogels laat hij zonder wapenkamer liggen', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const ov = t.binnen.overlevenden;
    const o = ov.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const post = bouwMeteen(t, 'verzamelpost', 260);
    expect(ov.stelAan(o, post, true)).toBe(true);
    const s = t.binnen;
    s.lichamen.leg(post.x - 60, post.y + 90, 0, 'loper', 5, 0, 1);
    const l = s.lichamen.lijst.at(-1);
    l.pistool = true;
    l.bijl = true;
    // Zonder wapenkamer: lappen mee, pistool en bijl naar de kist, de kogels blijven liggen.
    const lappen = s.held.lappen;
    t.stap(60 * 20);
    expect(l.pistool).toBe(false);
    expect(l.bijl).toBe(false);
    expect(s.kist.voorwerpen.map((v: { naam: string }) => v.naam).sort()).toEqual(['bijl', 'pistool']);
    expect(l.kogels).toBe(5);
    expect(s.held.lappen).toBe(lappen + 1);
  });
});
