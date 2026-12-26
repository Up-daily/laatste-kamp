// Voorraad (sinds 0.23.0): kogels naar de wapenkamer als de held vol zit, meerdere wapenkamers met een maximum,
// lappen in de opslag, en kogels die in tenten en gebouwen blijven steken.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel, voorDeur } from './spel';

const max = instellingen.held.maxKogels;

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0) {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

describe('voorraad', () => {
  test('kogels die de held loot terwijl hij vol zit, gaan naar de wapenkamer; zonder wapenkamer blijven ze liggen', async () => {
    const t = await startSpel();
    t.dag(3);
    const held = t.binnen.held;
    held.kogels = max;
    // Zonder wapenkamer: alles blijft in het lichaam.
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 30, 0, 0);
    const eerste = t.binnen.lichamen.lijst.at(-1);
    t.binnen.gelootDoor(eerste);
    expect(held.kogels).toBe(max);
    expect(held.kogelsMee).toBe(0);
    expect(eerste.kogels).toBe(30);
    // Met wapenkamer: hij neemt ze mee en legt ze erin.
    const wk = bouwMeteen(t, 'wapenkamer', 220);
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 30, 0, 0);
    const tweede = t.binnen.lichamen.lijst.at(-1);
    t.binnen.gelootDoor(tweede);
    expect(held.kogels).toBe(max);
    expect(held.kogelsMee).toBe(30);
    expect(tweede.kogels).toBe(0);
    held.x = voorDeur(wk).x;
    held.y = voorDeur(wk).y;
    t.binnen.werkWapenkamerBij();
    expect(held.kogelsMee).toBe(0);
    expect(wk.inhoud).toBe(30);
    // En hij vult niet vanzelf bij (held.kogels blijft wat het was).
    held.kogels = 50;
    t.binnen.werkWapenkamerBij();
    expect(held.kogels).toBe(50);
  });

  test('meerdere wapenkamers: elk heeft een maximum, wat niet past gaat naar de volgende', async () => {
    const t = await startSpel();
    t.dag(3);
    const bouw = t.binnen.bouw;
    const a = bouwMeteen(t, 'wapenkamer', 220);
    const b = bouwMeteen(t, 'wapenkamer', -220, 200);
    const m = instellingen.wapenkamer.max;
    expect(bouw.wapenkamers.length).toBe(2);
    // Kogels: eerst a vol, de rest in b.
    expect(bouw.legInWapenkamers('kogels', m.kogels + 40, undefined, a)).toBe(m.kogels + 40);
    expect(a.inhoud).toBe(m.kogels);
    expect(b.inhoud).toBe(40);
    // Alles vol: wat niet past, houdt de gever.
    expect(bouw.legInWapenkamers('kogels', m.kogels, undefined, a)).toBe(m.kogels - 40);
    expect(bouw.inWapenkamers('kogels')).toBe(2 * m.kogels);
    // Halen: van beide samen.
    expect(bouw.neemUitWapenkamers('kogels', m.kogels + 10, undefined, b)).toBe(m.kogels + 10);
    expect(bouw.inWapenkamers('kogels')).toBe(m.kogels - 10);
    // Wapens en gereedschap tellen apart, met hun eigen maximum.
    expect(bouw.legInWapenkamers('pistolen', m.wapens + 1, undefined, a)).toBe(m.wapens + 1);
    expect(a.pistolen).toBe(m.wapens);
    expect(b.pistolen).toBe(1);
    // De held legt zijn kogels in de wapenkamer waar hij staat; is die vol, dan in de andere.
    bouw.neemUitWapenkamers('kogels', 10000);
    a.inhoud = m.kogels;
    const held = t.binnen.held;
    held.kogelsMee = 25;
    held.x = voorDeur(a).x;
    held.y = voorDeur(a).y;
    t.binnen.werkWapenkamerBij();
    expect(held.kogelsMee).toBe(0);
    expect(a.inhoud).toBe(m.kogels);
    expect(b.inhoud).toBe(25);
  });

  test('lappen (sinds 0.42.0 in de draagruimte): wat past neemt hij mee, bij de opslag gaat het erin; eruit alleen als je erom vraagt', async () => {
    const t = await startSpel();
    t.dag(3);
    const held = t.binnen.held;
    t.stap(1);
    // 4 plekken van 5 lappen: 20 mee, 5 blijven in het lichaam. (Een zeker voorwerp of schroot doet niet mee.)
    t.binnen.lichamen.leg(held.x + 10, held.y, 0, 'loper', 0, 0, 25);
    const lichaam = t.binnen.lichamen.lijst.at(-1);
    lichaam.doorzocht = true;
    t.binnen.gelootDoor(lichaam);
    expect(held.lappen).toBe(20);
    expect(lichaam.lappen).toBe(5);
    expect(t.binnen.lichamen.lijst).toContain(lichaam);
    // Bij de opslag zonder tekeningen: alles erin.
    const opslag = bouwMeteen(t, 'opslag', 220);
    expect(opslag.af).toBe(true);
    held.x = opslag.x;
    held.y = opslag.y;
    t.binnen.werkOpslagBij(1 / 60);
    expect(held.lappen).toBe(0);
    expect(opslag.lapVoorraad).toBe(20);
    expect(t.binnen.bouw.lappenInOpslag).toBe(20);
    // Een tent-tekening heeft lappen nodig: sinds 0.58.0 pakt hij ze niet meer vanzelf, maar met "Pak lappen".
    const bouw = t.binnen.bouw;
    const plek = bouw.beginPlekGebouw('tent', { x: t.binnen.vuur.x + 60, y: t.binnen.vuur.y + 260 });
    const tent = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'tent');
    expect(tent?.af).toBe(false);
    t.binnen.werkOpslagBij(1 / 60);
    expect(held.lappen).toBe(0);
    opslag.lapVoorraad = 12;
    expect(t.binnen.pakUitOpslag(opslag, 'lappen')).toBe(12);
    expect(held.lappen).toBe(12);
    expect(opslag.lapVoorraad).toBe(0);
    // Wat hij er zelf uit haalde, gaat er niet meteen weer in.
    t.binnen.werkOpslagBij(1 / 60);
    expect(held.lappen).toBe(12);
    // Lappen voor het kamp (een looter, of een weggehaalde tent) gaan naar de opslag; is die vol, dan verdwijnt er niets.
    t.binnen.geefLappenAanKamp(4, opslag);
    expect(opslag.lapVoorraad).toBe(4);
    t.binnen.geefLappenAanKamp(instellingen.opslag.max.lappen, opslag);
    expect(opslag.lapVoorraad).toBe(instellingen.opslag.max.lappen + 4);
  });

  test('een bouwer haalt lappen uit de opslag voor een tekening', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const ov = t.binnen.overlevenden;
    const o = ov.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const bouw = t.binnen.bouw;
    const opslag = bouwMeteen(t, 'opslag', 220);
    opslag.lapVoorraad = 20;
    const wp = bouwMeteen(t, 'werkplaats', -260, 160);
    ov.stelAan(o, wp, true);
    // Een tent-tekening (lappen).
    const plek = bouw.beginPlekGebouw('tent', { x: t.binnen.vuur.x + 60, y: t.binnen.vuur.y + 260 });
    const tent = bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'tent');
    expect(tent?.af).toBe(false);
    t.stap(60 * 40);
    expect(opslag.lapVoorraad).toBeLessThan(20);
    expect(tent.hout + o.lappen).toBeGreaterThan(0);
  });

  test('kogels blijven steken in een tent; door het kampvuur gaan ze wel', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const tent = s.tenten.lijst[0];
    const midden = { x: tent.draai.cx, y: tent.draai.cy };
    const gebouwen = s.kogels.gebouwen;
    // Een lijn dwars door de eigen tent: geblokkeerd.
    expect(gebouwen.gebouwTussen(midden.x - 200, midden.y, midden.x + 200, midden.y)).toBe(true);
    // Een lijn door het kampvuur (ver van de tent): vrij.
    const v = s.vuur;
    const omhoog = Math.abs(midden.y - v.y) > 60 ? 0 : 200;
    expect(gebouwen.gebouwTussen(v.x - 40, v.y + omhoog, v.x + 40, v.y + omhoog)).toBe(false);
    // Een echte kogel op de tent af: hij komt er niet voorbij.
    const van = { x: midden.x - 160, y: midden.y };
    s.kogels.vuur(van.x, van.y, 0, false, 10, 400);
    const kogel = s.kogels.lijst.find((k: { actief: boolean }) => k.actief);
    let verst = van.x;
    for (let i = 0; i < 60 && kogel.actief; i++) {
      t.stap(1);
      if (kogel.actief) verst = Math.max(verst, kogel.x);
    }
    expect(kogel.actief).toBe(false);
    expect(verst).toBeLessThan(midden.x);
    // Vanaf de muur gaat hij er wel overheen.
    s.kogels.vuur(van.x, van.y, 0, true, 10, 400);
    const boven = s.kogels.lijst.find((k: { actief: boolean }) => k.actief);
    let bovenVerst = van.x;
    for (let i = 0; i < 60 && boven.actief; i++) {
      t.stap(1);
      if (boven.actief) bovenVerst = Math.max(bovenVerst, boven.x);
    }
    expect(bovenVerst).toBeGreaterThan(midden.x);
  });
});
