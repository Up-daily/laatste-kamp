// Versie 0.24.1 (testnotities van Mike): wie al ergens werkt is zichtbaar op het aanstel-bord, de wapenkamer werkt
// alleen dichtbij, overlevenden vluchten en zitten niet vast, zombies zoeken een andere route, en kogels gaan over de
// opslag heen.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { nieuweVoortgang, volgVoortgang, stuurRichting } from '../src/systemen/vastzitten';
import { alsLoper, startSpel, voorDeur, type TestSpel } from './spel';

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0) {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

async function kamp() {
  const t = await startSpel();
  t.dag(4);
  t.spel.overlevendenErbij();
  t.spel.overlevendenErbij();
  const ov = t.binnen.overlevenden;
  const mensen = ov.lijst.filter((o: { stand: string }) => o.stand !== 'wacht');
  return { t, ov, mensen };
}

/** Alle plaatjes (ook in containers) op een bord, als lijst van textuurnamen. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function texturen(c: any): string[] {
  const uit: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const loop = (o: any) => {
    if (o.texture?.key) uit.push(o.texture.key);
    if (o.list) o.list.forEach(loop);
  };
  loop(c);
  return uit;
}

describe('0.24.1: testnotities', () => {
  test('aanstel-bord: wie al ergens werkt, heeft het icoon van dat gebouw op zijn knop; kiezen kan nog', async () => {
    const { t, ov, mensen } = await kamp();
    const hut = bouwMeteen(t, 'houthakkershut', -300);
    const post = bouwMeteen(t, 'verzamelpost', 300);
    const bram = mensen[0];
    expect(ov.stelAan(bram, hut)).toBe(true);
    t.hud.toonAanstelBord(post);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bord = (t.hud as any).aanstelBord;
    expect(texturen(bord).some((k) => k.startsWith('icoon-houthakkershut'))).toBe(true);
    // Kies je hem toch, dan stapt hij over (na het slapen).
    expect(ov.stelAan(bram, post)).toBe(true);
    expect(ov.doelGebouw(bram)).toBe(post);
  });

  test('wapenkamer: van ver kijken, schuiven alleen bij de voorkant; de hut neemt de bijl alleen dichtbij aan', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const wk = bouwMeteen(t, 'wapenkamer', 300, 200);
    s.held.x = s.vuur.x;
    s.held.y = s.vuur.y;
    expect(s.heldBijGebouw(wk)).toBe(false);
    s.held.x = voorDeur(wk).x;
    s.held.y = voorDeur(wk).y;
    expect(s.heldBijGebouw(wk)).toBe(true);
  });

  test('vastzitten: komt hij niet vooruit, dan een omweg (afwisselend links en rechts); vooruit = geen omweg', () => {
    const { seconden } = instellingen.vastzitten;
    const v = nieuweVoortgang(0, 0);
    // Een tijd lopen zonder vooruit te komen.
    let omweg = false;
    for (let i = 0; i < Math.ceil(seconden * 60) + 1; i++) omweg = volgVoortgang(v, 0, 0, true, 100, 1 / 60);
    expect(omweg).toBe(true);
    const r = stuurRichting(v, 1, 0);
    expect(Math.abs(r.y)).toBeGreaterThan(0.5);
    const eersteKant = v.kant;
    // Opnieuw vast: de andere kant op.
    for (let i = 0; i < Math.ceil(seconden * 60) + 1; i++) volgVoortgang(v, 0, 0, true, 100, 1 / 60);
    expect(v.kant).toBe(-eersteKant);
    // Wie gewoon vooruitkomt, krijgt geen nieuwe omweg.
    const w = nieuweVoortgang(0, 0);
    let x = 0;
    for (let i = 0; i < 200; i++) {
      x += 100 / 60;
      expect(volgVoortgang(w, x, 0, true, 100, 1 / 60)).toBe(false);
    }
    // Stilstaan met een reden (slaan) is geen vastzitten.
    const s = nieuweVoortgang(0, 0);
    for (let i = 0; i < 200; i++) expect(volgVoortgang(s, 0, 0, false, 100, 1 / 60)).toBe(false);
  });

  // (Sinds 0.54.0 je woning: die gaat nooit kapot. Door andere gebouwen op zijn weg slaat hij zich heen, zie gebouwen-054.)
  test('een zombie die vastzit achter een gebouw dat niet kapot kan, komt er toch omheen', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.zombieSchade = false;
    s.held.kogels = 0;
    // (Geen overlevenden: liep er toevallig een langs, dan ging de zombie daarachteraan.)
    s.overlevenden.ruimOp();
    // Je woning tussen de zombie en het vuur, met de zombie er pal achter.
    const huis = s.bouw.testWoning({ x: s.vuur.x, y: s.vuur.y - 260 });
    expect(huis.af).toBe(true);
    s.startNacht();
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    const z = s.zombies.lijst.find((x: { actief: boolean }) => x.actief);
    expect(z).toBeTruthy();
    alsLoper(s, z);
    z.x = huis.draai.cx;
    z.y = huis.draai.cy - (huis.draai.lby - huis.draai.lay) / 2 - 14;
    const start = Math.hypot(z.x - s.vuur.x, z.y - s.vuur.y);
    t.stap(60 * 12);
    const eind = Math.hypot(z.x - s.vuur.x, z.y - s.vuur.y);
    expect(eind).toBeLessThan(start - 120);
    expect(huis.af).toBe(true);
  });

  test('een overlevende die geen bewaker is en wordt geslagen, rent weg naar een vrije plek en gaat later verder', async () => {
    const { t, ov, mensen } = await kamp();
    const s = t.binnen;
    const o = mensen[0];
    const van = { x: o.x + 15, y: o.y };
    ov.raak(o, 5, van);
    expect(o.vlucht).not.toBeNull();
    // De plek waar hij heen rent ligt van de zombie af, en niet in een gebouw of tent.
    expect(o.doel.x).toBeLessThan(van.x);
    expect(s.tenten.vrij(o.doel, 10)).toBe(true);
    t.stap(60 * 4);
    expect(Math.hypot(o.x - van.x, o.y - van.y)).toBeGreaterThan(60);
    // Na de rust (geen zombie in de buurt) is hij klaar met vluchten.
    t.stap(60 * (instellingen.overlevenden.vluchtRust + 4));
    expect(o.vlucht).toBeNull();
  });

  test('een bewaker vlucht \'s nachts niet (hij vecht)', async () => {
    const { t, ov, mensen } = await kamp();
    const barak = bouwMeteen(t, 'barak', 300);
    const o = mensen[0];
    o.pistool = true;
    ov.stelAan(o, barak, true);
    t.binnen.startNacht();
    t.stap(5);
    ov.raak(o, 5, { x: o.x + 10, y: o.y });
    expect(o.vlucht).toBeNull();
  });

  test('kogels gaan over de opslag heen (laag hekje), niet door een tent', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const opslag = bouwMeteen(t, 'opslag', 0, 300);
    const g = s.kogels.gebouwen;
    expect(g.gebouwTussen(opslag.draai.cx - 150, opslag.draai.cy, opslag.draai.cx + 150, opslag.draai.cy)).toBe(false);
    const tent = s.tenten.lijst[0];
    expect(g.gebouwTussen(tent.draai.cx - 200, tent.draai.cy, tent.draai.cx + 200, tent.draai.cy)).toBe(true);
  });
});
