// Taken (sinds 0.21.0): aanstellen in een taakgebouw (hooguit 2 werkplekken, de wissel gaat in na het slapen),
// houthakkers met en zonder hakbijl, en het dag- en nachtritme.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, type TestSpel } from './spel';

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0) {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

/** Dag 4 met zes overlevenden in het kamp. */
async function kamp() {
  const t = await startSpel();
  t.dag(4);
  t.spel.overlevendenErbij();
  t.spel.overlevendenErbij();
  t.spel.overlevendenErbij();
  const ov = t.binnen.overlevenden;
  const mensen = ov.lijst.filter((o: { stand: string }) => o.stand !== 'wacht');
  return { t, ov, mensen };
}

describe('taken', () => {
  test('een taakgebouw heeft 2 werkplekken: de derde kan er niet bij', async () => {
    const { t, ov, mensen } = await kamp();
    const hut = bouwMeteen(t, 'houthakkershut', -300);
    expect(instellingen.taken.werkplekken).toBe(2);
    expect(ov.stelAan(mensen[0], hut)).toBe(true);
    expect(ov.stelAan(mensen[1], hut)).toBe(true);
    expect(ov.stelAan(mensen[2], hut)).toBe(false);
    // Haal je er een weg, dan is er weer plek.
    ov.haalWeg(mensen[1]);
    expect(ov.stelAan(mensen[2], hut)).toBe(true);
  });

  test('een wissel van taak gaat pas in na het slapen (dagwerk: na de nacht)', async () => {
    const { t, ov, mensen } = await kamp();
    const post = bouwMeteen(t, 'verzamelpost', 300);
    const hut = bouwMeteen(t, 'houthakkershut', -300);
    const o = mensen[0];
    // Nog geen taak: hij begint meteen (sinds 0.23.0).
    expect(ov.stelAan(o, hut)).toBe(true);
    expect(ov.baan(o)).toBe('houthakker');
    // Een wissel: nog dezelfde dag blijft hij houthakker.
    expect(ov.stelAan(o, post)).toBe(true);
    t.stap(30);
    expect(ov.baan(o)).toBe('houthakker');
    expect(o.gepland).toBe(post);
    // De nacht: hij slaapt. De ochtend erna is hij looter.
    t.spel.startNacht();
    t.stap(60 * 8);
    expect(ov.baan(o)).toBe('houthakker');
    t.spel.nachtKlaar();
    t.stap(5);
    t.spel.naarDag();
    t.stap(5);
    expect(ov.baan(o)).toBe('looter');
    expect(o.gepland).toBe(undefined);
  });

  test('een bewaker slaapt overdag: van bewaker naar houthakker gaat in bij het begin van de nacht', async () => {
    const { t, ov, mensen } = await kamp();
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    wk.pistolen = 1;
    const barak = bouwMeteen(t, 'barak', -300, 200);
    const hut = bouwMeteen(t, 'houthakkershut', -300, -200);
    const o = mensen[0];
    expect(ov.stelAan(o, barak, true)).toBe(true);
    expect(ov.baan(o)).toBe('bewaker');
    // 's Ochtends op hout gezet: hij slaapt eerst die dag (blijft bewaker), de wissel komt als zijn slaap om is.
    expect(ov.stelAan(o, hut)).toBe(true);
    t.stap(60 * 5);
    expect(ov.baan(o)).toBe('bewaker');
    t.spel.startNacht();
    t.stap(5);
    expect(ov.baan(o)).toBe('houthakker');
    // Zijn wapen ging terug naar de wapenkamer.
    expect(o.pistool).toBe(false);
    expect(wk.pistolen).toBe(1);
  });

  test("'s nachts slapen dagwerkers en wie geen taak heeft; alleen bewakers zijn wakker", async () => {
    const { t, ov, mensen } = await kamp();
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    wk.pistolen = 1;
    const barak = bouwMeteen(t, 'barak', -300, 200);
    const hut = bouwMeteen(t, 'houthakkershut', -300, -200);
    ov.stelAan(mensen[0], barak, true);
    ov.stelAan(mensen[1], hut, true);
    t.spel.startNacht();
    t.stap(60 * 15);
    expect(mensen[0].slaapt).toBe(false);
    for (const o of mensen.slice(1)) expect(o.slaapt).toBe(true);
    // Zombies zien alleen wie wakker is.
    expect(ov.wakker).toContain(mensen[0]);
    expect(ov.wakker).not.toContain(mensen[1]);
  });

  test('een houthakker zonder hakbijl hakt niet; met de bijl uit de hut wel', async () => {
    const { t, ov, mensen } = await kamp();
    const hut = bouwMeteen(t, 'houthakkershut', -300, -200);
    const o = mensen[0];
    ov.stelAan(o, hut, true);
    const stammen = () => t.binnen.stammen.lijst.length + (o.stammen ?? 0);
    const voor = stammen();
    t.stap(60 * 20);
    expect(o.bijl).toBe(false);
    expect(stammen()).toBe(voor);
    hut.bijlen = 1;
    t.stap(60 * 40);
    expect(o.bijl).toBe(true);
    expect(hut.bijlen).toBe(0);
    expect(stammen()).toBeGreaterThan(voor);
  });

  test('met een wapenkamer haalt een houthakker zijn bijl daar zelf', async () => {
    const { t, ov, mensen } = await kamp();
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    wk.bijlen = 1;
    const hut = bouwMeteen(t, 'houthakkershut', -300, -200);
    const o = mensen[0];
    ov.stelAan(o, hut, true);
    t.stap(60 * 15);
    expect(o.bijl).toBe(true);
    expect(wk.bijlen).toBe(0);
  });

  test('een looter brengt eten naar de proviand en kogels naar de wapenkamer', async () => {
    const { t, ov, mensen } = await kamp();
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    // (Sinds 0.26.0 links van het vuur: rechts ligt de rivier.)
    const post = bouwMeteen(t, 'verzamelpost', -300, 120);
    const o = mensen[0];
    ov.stelAan(o, post, true);
    const s = t.binnen;
    s.proviand.leeg();
    s.lichamen.leg(post.x - 60, post.y + 90, 0, 'loper', 7, 1, 0);
    const l = s.lichamen.lijst.at(-1);
    l.pistool = true;
    t.stap(60 * 25);
    expect(s.lichamen.lijst).not.toContain(l);
    expect(s.proviand.eten).toBe(1);
    expect(wk.inhoud).toBe(7);
    expect(wk.pistolen).toBe(1);
  });
  test('een overlevende zonder taak begint meteen (sinds 0.23.0)', async () => {
    const { t, ov, mensen } = await kamp();
    const post = bouwMeteen(t, 'verzamelpost', 300);
    const o = mensen[0];
    expect(ov.baan(o)).toBe(null);
    expect(ov.stelAan(o, post)).toBe(true);
    expect(ov.baan(o)).toBe('looter');
    expect(o.gepland).toBe(undefined);
  });

  test('hakbijl per werkplek: elke houthakker heeft zijn eigen bijl nodig', async () => {
    const { t, ov, mensen } = await kamp();
    const s = t.binnen;
    const hut = bouwMeteen(t, 'houthakkershut', -300, -200);
    const [a, b] = mensen;
    ov.stelAan(a, hut, true);
    ov.stelAan(b, hut, true);
    expect(s.hutBijlen(hut)).toEqual([false, false]);
    // De held geeft één bijl af: één werkplek heeft er een.
    s.geefBijl();
    expect(s.geefBijlAan(hut)).toBe(true);
    expect(s.hutBijlen(hut)).toEqual([true, false]);
    t.stap(60 * 30);
    // Eén van de twee hakt (met de bijl), de ander niet.
    expect([a.bijl, b.bijl].filter(Boolean).length).toBe(1);
    const zonder = a.bijl ? b : a;
    expect(zonder.werk?.soort).not.toBe('hakken');
    // Een tweede bijl: nu hebben beide werkplekken er een.
    s.geefBijl();
    expect(s.geefBijlAan(hut)).toBe(true);
    expect(s.hutBijlen(hut)).toEqual([true, true]);
    t.stap(60 * 30);
    expect(a.bijl && b.bijl).toBe(true);
    // Alle werkplekken hebben een bijl: de held houdt de zijne.
    s.geefBijl();
    expect(s.geefBijlAan(hut)).toBe(false);
    expect(s.held.heeft('bijl')).toBe(true);
  });

  test('een looter loopt nooit vast: wat hij niet kwijt kan laat hij liggen, en een lichaam dat hij niet kan bereiken slaat hij over', async () => {
    const { t, ov, mensen } = await kamp();
    const s = t.binnen;
    // (Sinds 0.26.0 links van het vuur: rechts ligt de rivier.)
    const post = bouwMeteen(t, 'verzamelpost', -300, 120);
    // Een werkplaats waar een lichaam middenin ligt (onbereikbaar).
    const wp = bouwMeteen(t, 'werkplaats', -340, -220);
    const o = mensen[0];
    ov.stelAan(o, post, true);
    // De proviand is vol en er is geen wapenkamer: eten en kogels kan hij nergens kwijt.
    s.proviand.eten = s.proviand.max;
    // (Midden in het vaste deel, niet in de vrije strook voor de ingang: sinds 0.24.1 komt hij daar om het gebouw heen wel bij.)
    s.lichamen.leg(wp.draai.cx, wp.draai.cy, 0, 'loper', 5, 1, 1);
    const binnen = s.lichamen.lijst.at(-1);
    const bereikbaar = [];
    for (let i = 0; i < 4; i++) {
      s.lichamen.leg(post.x - 80 + i * 40, post.y + 110, 0, 'loper', 5, 1, 1);
      bereikbaar.push(s.lichamen.lijst.at(-1));
    }
    const lappenVoor = s.held.lappenBijJe + s.bouw.lappenInOpslag;
    t.stap(60 * 60);
    // Alle bereikbare lichamen zijn doorzocht (hun lappen zijn in het kamp), en hij loopt niet meer met buit rond.
    for (const l of bereikbaar) expect(l.doorzocht).toBe(true);
    expect(s.held.lappenBijJe + s.bouw.lappenInOpslag).toBeGreaterThanOrEqual(lappenVoor + bereikbaar.length);
    expect(o.buit === null || (o.buit.eten === 0 && o.buit.kogels === 0)).toBe(true);
    // Het lichaam in de werkplaats: hij slaat het (voor vandaag) over, of (sinds 0.24.1, nu hij om gebouwen heen
    // loopt) hij komt dicht genoeg bij om het van buitenaf te doorzoeken. Vastlopen doet hij in elk geval niet.
    expect(binnen.doorzocht || o.overslaan.has(binnen)).toBe(true);
    // Hij staat niet vast: hij wacht bij zijn post (niets meer te doen) of loopt nog ergens heen.
    expect(['wachten', undefined]).toContain(o.werk?.soort);
  });
});
