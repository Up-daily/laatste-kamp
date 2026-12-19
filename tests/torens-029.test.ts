// Torens (0.29.0, K17): de houten muurtoren op de muur (de held en een bewaker staan erop, zombies slaan de toren) en
// de losse uitkijktoren (ziet ver, verder op een heuvel).
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { landschap } from '../src/systemen/landschap';
import { ontleed } from '../src/systemen/bewaren';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Een ommuring rond het vuur (meteen af) en het stuk zonder trap of poort dat het verst naar rechts ligt. */
function ringMetStuk(t: TestSpel): Ding {
  t.spel.ommuringRondVuur();
  t.stap(2);
  const s = t.binnen;
  return s.bouw.lijst.filter((b: Ding) => b.soort === 'muur' && !b.trap && !b.poort).sort((a: Ding, b: Ding) => b.x - a.x)[0];
}

/** Een muurtoren op dat stuk, meteen af. */
function torenOp(t: TestSpel, stuk: Ding): Ding {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = true;
  const toren = bouw.plaatsMuurtoren(stuk);
  bouw.directBouwen = false;
  expect(toren).toBeTruthy();
  expect(toren.af).toBe(true);
  t.stap(2);
  return toren;
}

/** De held boven op de toren, `uit` beeldpunten van het midden naar buiten (weg van het vuur). */
function heldOpToren(t: TestSpel, toren: Ding, uit = 0): void {
  const s = t.binnen;
  const d = toren.draai;
  const l = Math.hypot(d.cx - s.vuur.x, d.cy - s.vuur.y) || 1;
  s.held.x = d.cx + ((d.cx - s.vuur.x) / l) * uit;
  s.held.y = d.cy + ((d.cy - s.vuur.y) / l) * uit;
  s.muurloop.boven = true;
  t.stap(2);
}

/** Afstand van p tot de middellijn van een stuk muur. */
function totStuk(p: { x: number; y: number }, b: Ding): number {
  const lx = b.bx - b.ax;
  const ly = b.by - b.ay;
  const k = Math.max(0, Math.min(1, ((p.x - b.ax) * lx + (p.y - b.ay) * ly) / (lx * lx + ly * ly)));
  return Math.hypot(p.x - (b.ax + lx * k), p.y - (b.ay + ly * k));
}

describe('0.29.0: torens', () => {
  test('een muurtoren kan alleen op een stuk muur: niet op een poort, een trap of vlak naast een andere toren', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const stuk = ringMetStuk(t);
    const poort = s.bouw.lijst.find((b: Ding) => b.poort);
    const trap = s.bouw.lijst.find((b: Ding) => b.trap);
    expect(s.bouw.kanMuurtoren(poort)).toBe(false);
    expect(s.bouw.kanMuurtoren(trap)).toBe(false);
    expect(s.bouw.kanMuurtoren(stuk)).toBe(true);
    const toren = s.bouw.plaatsMuurtoren(stuk);
    expect(toren.soort).toBe('muurtoren');
    expect(toren.nodig).toBe(instellingen.muurtoren.hout);
    expect(toren.max).toBe(instellingen.muurtoren.leven);
    expect(toren.drager).toBe(stuk);
    // Midden op het stuk, in de hoek van de muur.
    expect(Math.hypot(toren.draai.cx - (stuk.ax + stuk.bx) / 2, toren.draai.cy - (stuk.ay + stuk.by) / 2)).toBeLessThan(0.01);
    // Niet twee keer op hetzelfde stuk, en niet op het stuk ernaast.
    expect(s.bouw.plaatsMuurtoren(stuk)).toBeNull();
    const buur = (stuk.groep as Ding[]).find((b) => b !== stuk && Math.hypot(b.x - stuk.x, b.y - stuk.y) < instellingen.muurtoren.afstand);
    expect(s.bouw.kanMuurtoren(buur)).toBe(false);
    // Op een stuk met een toren kan geen poort.
    expect(s.bouw.maakPoort(stuk)).toBe(false);
  });

  test('een muurtoren wacht op het stuk muur eronder; is dat af, dan gaat hij verder', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const v = s.vuur;
    const spoor = [];
    for (let x = -160; x <= 160; x += 8) spoor.push({ x: v.x + x, y: v.y - 260 });
    const muur = s.bouw.plaatsMuren(s.bouw.muurUitSpoor(spoor, 0));
    const stuk = muur.find((b: Ding) => !b.trap);
    const toren = s.bouw.plaatsMuurtoren(stuk);
    expect(toren).toBeTruthy();
    // Het stuk is nog een tekening: de toren krijgt nog geen hout, ook niet van een bouwer.
    expect(s.bouw.bouwbaar(toren)).toBe(false);
    expect(s.bouw.nodigBij({ x: toren.x, y: toren.y }, 5, 'hout')).not.toBe(toren);
    // Al het hout ligt er al (bijvoorbeeld gebracht voordat het stuk kapot ging): nog niet af.
    toren.hout = toren.nodig;
    s.bouw.misschienAf(toren, toren);
    expect(toren.af).toBe(false);
    // Het stuk wordt af: de toren gaat vanzelf mee.
    stuk.hout = stuk.nodig;
    stuk.lappen = stuk.lappenNodig;
    s.bouw.misschienAf(stuk, stuk);
    expect(stuk.af).toBe(true);
    expect(toren.af).toBe(true);
  });

  test('op de muurtoren schiet de held verder, en zombies slaan de toren (niet de held)', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const stuk = ringMetStuk(t);
    const toren = torenOp(t, stuk);
    heldOpToren(t, toren);
    expect(s.held.opMuur).toBe(true);
    expect(s.muurloop.opToren).toBe(toren);
    expect(s.muurloop.stukOnderHeld).toBe(toren);
    const { x, y } = s.held;
    expect(s.bouw.reikFactor(x, y, true)).toBeCloseTo(landschap.bereikFactor(x, y) * instellingen.muurtoren.bereik, 5);
    // Op de grond (naast de toren) telt de toren niet.
    expect(s.bouw.reikFactor(x, y, false)).toBeCloseTo(landschap.bereikFactor(x, y), 5);
    // Een zombie buiten de muur, vlak bij de toren (taai, zodat de held hem niet meteen neerschiet).
    s.startNacht();
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    const z = s.zombies.lijst.find((q: Ding) => q.actief);
    const d = toren.draai;
    const l = Math.hypot(d.cx - s.vuur.x, d.cy - s.vuur.y);
    z.x = d.cx + ((d.cx - s.vuur.x) / l) * 70;
    z.y = d.cy + ((d.cy - s.vuur.y) / l) * 70;
    z.leven = 1e6;
    s.held.kogels = 0;
    const heldLeven = s.held.leven;
    const stukLeven = stuk.leven;
    t.stap(60 * 6);
    expect(toren.leven).toBeLessThan(toren.max);
    expect(stuk.leven).toBe(stukLeven);
    expect(s.held.leven).toBe(heldLeven);
  });

  test('een kapotte muurtoren: de held staat weer op de muur; is ook het stuk eronder kapot, dan op de grond', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const stuk = ringMetStuk(t);
    const toren = torenOp(t, stuk);
    // Op het deel van de toren dat buiten de muur uitsteekt.
    heldOpToren(t, toren, 20);
    expect(s.muurloop.opToren).toBe(toren);
    expect(totStuk(s.held, stuk)).toBeGreaterThan(instellingen.muur.dikte / 2);
    s.bouw.raak(toren, toren.leven);
    t.stap(2);
    expect(toren.af).toBe(false); // weer een tekening
    expect(s.held.opMuur).toBe(true);
    expect(s.muurloop.opToren).toBeNull();
    expect(totStuk(s.held, stuk)).toBeLessThanOrEqual(instellingen.muur.dikte / 2);
    // De toren weer af, de held erop; nu gaat het stuk muur eronder kapot: de toren valt mee.
    toren.hout = toren.nodig;
    s.bouw.misschienAf(toren, toren);
    expect(toren.af).toBe(true);
    heldOpToren(t, toren);
    expect(s.muurloop.opToren).toBe(toren);
    s.bouw.raak(stuk, stuk.leven);
    t.stap(2);
    expect(stuk.af).toBe(false);
    expect(toren.af).toBe(false);
    expect(s.held.opMuur).toBe(false);
  });

  test('een beschadigde muurtoren kun je herstellen; weghalen van het stuk muur haalt de toren ook weg', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const stuk = ringMetStuk(t);
    const toren = torenOp(t, stuk);
    s.bouw.raak(toren, 100);
    t.stap(10);
    expect(toren.af).toBe(true);
    expect(s.herstellen.doelen()).toContain(toren);
    expect(s.herstellen.nodig(toren)).toBeGreaterThan(0);
    s.bouw.weg(stuk);
    expect(s.bouw.lijst).not.toContain(toren);
    expect(s.bouw.torens).not.toContain(toren);
  });

  test('een bewaker gaat bij het begin van de nacht op de muurtoren staan en schiet daar verder', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    const barak = s.bouw.testGebouw('barak', { x: s.vuur.x - 420, y: s.vuur.y });
    o.pistool = true;
    expect(ov.stelAan(o, barak, true)).toBe(true);
    const stuk = ringMetStuk(t);
    const toren = torenOp(t, stuk);
    s.startNacht();
    t.stap(2);
    expect(o.toren).toBe(toren);
    expect(o.post.stuk).toBe(stuk);
    t.stap(60 * 25);
    expect(o.opMuur).toBe(true);
    expect(Math.hypot(o.x - toren.draai.cx, o.y - toren.draai.cy)).toBeLessThan(12);
    expect(s.bouw.reikFactor(o.x, o.y, o.opMuur)).toBeGreaterThan(landschap.bereikFactor(o.x, o.y));
  });

  test('de uitkijktoren: los te bouwen, je loopt eronder door, en vanaf een heuvel ziet hij verder', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x + 260, y: s.vuur.y - 260 });
    const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    expect(toren).toBeTruthy();
    expect(toren.af).toBe(true);
    expect(toren.nodig).toBe(instellingen.uitkijktoren.hout);
    // Niet vast: zombies (en de held) lopen eronder door.
    const p = { x: toren.draai.cx, y: toren.draai.cy };
    expect(s.bouw.duwWeg(p, 12)).toBeNull();
    expect(p).toEqual({ x: toren.draai.cx, y: toren.draai.cy });
    expect(s.bouw.vast.some((d: Ding) => d.draai === toren.draai)).toBe(false);
    // Een tik laat zien hoe ver hij kijkt.
    expect(s.bouw.uitkijktorenBij(p, 10)).toBe(toren);
    // Vanaf een heuvel verder dan op vlak land.
    let heuvel: { x: number; y: number } | null = null;
    for (let y = 64; y < 64 * 63 && !heuvel; y += 32) {
      for (let x = 64; x < 64 * 63 && !heuvel; x += 32) if (landschap.bereikFactor(x, y) > 1.01) heuvel = { x, y };
    }
    expect(heuvel).not.toBeNull();
    if (!heuvel) return;
    expect(s.bouw.zichtVan(heuvel)).toBeGreaterThan(s.bouw.zichtVan(s.vuur));
    expect(s.bouw.zichtVan(s.vuur)).toBeCloseTo(instellingen.uitkijktoren.zicht * landschap.bereikFactor(s.vuur.x, s.vuur.y), 5);
  });

  test('torens worden bewaard en geladen (met schade, en de muurtoren weer op zijn stuk muur)', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    // Het testmenu "Bouw torens": twee muurtorens op een ommuring en een uitkijktoren.
    expect(s.bouwTorens()).toBe(3);
    const torens = s.bouw.lijst.filter((b: Ding) => b.soort === 'muurtoren');
    expect(torens.length).toBe(2);
    expect(torens.every((b: Ding) => b.af)).toBe(true);
    expect(s.bouw.lijst.filter((b: Ding) => b.soort === 'uitkijktoren' && b.af).length).toBe(1);
    s.bouw.raak(torens[0], 50);
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort !== 'goed') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (t2.hud as any).verderSpelen(gelezen.data);
    t2.stap(5);
    const s2 = t2.binnen;
    const nieuw = s2.bouw.lijst.filter((b: Ding) => b.soort === 'muurtoren');
    expect(nieuw.length).toBe(2);
    expect(s2.bouw.torens.length).toBe(2);
    expect(nieuw.map((b: Ding) => b.leven).sort()).toEqual(torens.map((b: Ding) => b.leven).sort());
    for (const b of nieuw) {
      expect(b.drager?.soort).toBe('muur');
      expect(Math.hypot(b.draai.cx - (b.drager.ax + b.drager.bx) / 2, b.draai.cy - (b.drager.ay + b.drager.by) / 2)).toBeLessThan(2);
    }
    expect(s2.bouw.lijst.filter((b: Ding) => b.soort === 'uitkijktoren' && b.af).length).toBe(1);
  });
});
