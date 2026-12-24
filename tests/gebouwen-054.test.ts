// Deel A van versie 0.54.0: zombies slaan ook andere gebouwen kapot, maar alleen als die op hun weg naar het vuur staan.
// - Staat een gebouw midden op zijn weg, dan slaat een zombie zich erdoorheen; hoeft hij maar een stapje opzij, dan loopt
//   hij eromheen. Ze gaan er niet gericht op af.
// - Je eigen tent, je woning en de proviandkist gaan nooit kapot.
// - Kapot = weer een lege tekening op dezelfde plek. Wat erin lag, gaat niet verloren.
// - Wie in een kapotte tent sliep, verhuist als er plek is; anders staat hij op en vecht hij mee.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { wapens } from '../src/config/wapens';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { kijkNaar, kwetsbaarGebouw, SlaLijst, tegenGebouw, type Aanvaller } from '../src/systemen/gebouwAanval';
import { omhulsel, type Gedraaid } from '../src/systemen/draai';
import type { VastDeel } from '../src/systemen/vastVlak';
import { losDeel } from '../src/systemen/zombiesoorten';
import { GEBOUW_KAPOT, nachtVan } from '../src/scenes/SpelScene';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const vakje = instellingen.kaart.vakjeGrootte;
const OPZIJ = instellingen.zombies.gebouwOpzij;

/** Een gebouw van 80 × 80 met zijn midden op (x, y), eventueel gedraaid. */
function blok(x: number, y: number, hoek = 0, half = 40): VastDeel {
  const draai: Gedraaid = { cx: x, cy: y, hoek, lax: -half, lay: -half, lbx: half, lby: half };
  return { ...omhulsel(draai), draai, vastLbx: half };
}

function aanvaller(x: number, y: number): Aanvaller {
  return { x, y, straal: 12, gebouw: null, gebouwDoor: false };
}

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Een gebouw dat meteen af is, op de eerste vrije plek bij (x, y). */
function gebouwBij(s: Ding, soort: string, x: number, y: number): Ding {
  const direct = s.bouw.directBouwen;
  s.bouw.directBouwen = true;
  const plek = s.bouw.beginPlekGebouw(soort, { x, y });
  const b = s.bouw.plaatsGebouw(soort, plek.gx, plek.gy, 0);
  s.bouw.directBouwen = direct;
  expect(b, `geen plek voor ${soort}`).not.toBeNull();
  return b;
}

/** Een tekening meteen afmaken. */
function maakAf(s: Ding, b: Ding): void {
  s.bouw.directBouwen = true;
  s.bouw.misschienMeteenAf(b);
  s.bouw.directBouwen = false;
}

/** Een plek op de lijn van het vuur door het midden van `p`: `verder` erachter, en `opzij` ernaast. */
function achter(v: { x: number; y: number }, p: { x: number; y: number }, verder: number, opzij = 0): { x: number; y: number } {
  const a = Math.hypot(p.x - v.x, p.y - v.y);
  const nx = (p.x - v.x) / a;
  const ny = (p.y - v.y) / a;
  return { x: p.x + nx * verder - ny * opzij, y: p.y + ny * verder + nx * opzij };
}

/** Het vaste vlak van een gebouw (zonder de strook voor de deur): daar loopt een zombie tegenaan. */
function midden(s: Ding, b: Ding): { x: number; y: number } {
  const e = s.zombies.gebouwen.raakbaar.find((r: Ding) => r.doel === b);
  return { x: (e.deel.ax + e.deel.bx) / 2, y: (e.deel.ay + e.deel.by) / 2 };
}

/** Eén zombie van soort `naam` op (x, y), die niet doodgaat. */
function zombieOp(s: Ding, naam: Ding, x: number, y: number, sluip = false): Ding {
  const z = s.zombies.laatVerschijnen(Infinity, undefined, sluip, -1, losDeel(nachtVan(s.nacht), naam));
  z.x = x;
  z.y = y;
  return z;
}

/** Een nacht zonder andere zombies. De held staat ver weg achter het vuur en schiet niet. */
async function stilleNacht(opslag?: string): Promise<{ t: TestSpel; s: Ding; v: { x: number; y: number }; kapot: string[] }> {
  const t = await startSpel(opslag);
  const s = t.binnen;
  s.zombies.ruimOp();
  s.held.kogels = 0;
  s.held.x = s.vuur.x - 420;
  s.held.y = s.vuur.y;
  const kapot: string[] = [];
  s.events.on(GEBOUW_KAPOT, (soort: string) => kapot.push(soort));
  return { t, s, v: s.vuur, kapot };
}

/** Speel tot `klaar`, hooguit zoveel seconden. Geeft of het gelukt is. */
function speelTot(t: TestSpel, seconden: number, klaar: () => boolean): boolean {
  for (let i = 0; i < seconden * 60; i += 5) {
    if (klaar()) return true;
    t.stap(5);
  }
  return klaar();
}

/** Opslaan en in een nieuw spel weer laden; wat daarna bewaard wordt, is hetzelfde. Geeft het nieuwe spel. */
async function opnieuw(t: TestSpel, pasAan?: (d: Ding) => void): Promise<TestSpel> {
  const voor = t.binnen.maakOpslag() as Opgeslagen & Ding;
  pasAan?.(voor);
  const tekst = JSON.stringify(voor);
  const t2 = await startSpel(tekst);
  const gelezen = ontleed(tekst);
  expect(gelezen.soort).toBe('goed');
  if (gelezen.soort === 'goed') (t2.hud as Ding).verderSpelen(gelezen.data);
  if (!pasAan) {
    const na = t2.binnen.maakOpslag() as Opgeslagen;
    const { tijd: _a, ...v } = JSON.parse(tekst);
    const { tijd: _b, ...n } = JSON.parse(JSON.stringify(na));
    expect(n).toEqual(v);
  }
  return t2;
}

describe('Deel A 0.54.0: de regels (zonder spel)', () => {
  it('welke gebouwen ze kapotslaan', () => {
    for (const s of ['opslag', 'wapenkamer', 'omroepmast', 'radiostation', 'houthakkershut', 'werkplaats', 'barak', 'verzamelpost', 'steengroeve']) {
      expect(kwetsbaarGebouw(s), s).toBe(true);
    }
    // Je woning nooit; muren, torens, bruggen, vallen en fakkels hebben hun eigen regels.
    for (const s of ['woning', 'muur', 'poort', 'muurtoren', 'uitkijktoren', 'brug', 'val', 'fakkel', 'munitiekist', 'gracht', 'tunnel']) {
      expect(kwetsbaarGebouw(s), s).toBe(false);
    }
  });

  it('midden op zijn weg: erdoorheen; aan de rand: eromheen; ernaast: niets', () => {
    const lijst = new SlaLijst<string>();
    lijst.zet([{ deel: blok(0, 0), doel: 'werkplaats' }], []);
    const vuur = { x: -400, y: 0 };
    // Recht op het midden af.
    const midden = aanvaller(70, 0);
    expect(lijst.kies(midden, vuur, OPZIJ, false)).toBeNull();
    expect(midden.gebouwDoor).toBe(true);
    expect(midden.gebouw?.doel).toBe('werkplaats');
    // Hij schampt de rand: een hoek erlangs, geen klap.
    const rand = aanvaller(70, 40);
    const hoek = lijst.kies(rand, { x: -400, y: 40 }, OPZIJ, false);
    expect(hoek).not.toBeNull();
    expect(rand.gebouwDoor).toBe(false);
    expect(hoek!.y).toBeGreaterThan(40 + 12);
    // Hij loopt er ruim langs: geen gebouw, geen omweg.
    const naast = aanvaller(70, 90);
    expect(lijst.kies(naast, { x: -400, y: 90 }, OPZIJ, false)).toBeNull();
    expect(naast.gebouw).toBeNull();
  });

  it('hij beslist één keer, maar komt hij er niet langs, dan slaat hij toch', () => {
    const lijst = new SlaLijst<string>();
    lijst.zet([{ deel: blok(0, 0), doel: 'barak' }], []);
    const z = aanvaller(70, 40);
    const vuur = { x: -400, y: 40 };
    expect(lijst.kies(z, vuur, OPZIJ, false)).not.toBeNull();
    // Een duw van een andere zombie naar het midden: hij blijft bij zijn keuze.
    z.y = 10;
    expect(lijst.kies(z, vuur, OPZIJ, false)).not.toBeNull();
    expect(z.gebouwDoor).toBe(false);
    // Hij komt al een tijdje niet vooruit.
    expect(lijst.kies(z, vuur, OPZIJ, true)).toBeNull();
    expect(z.gebouwDoor).toBe(true);
    // Ver weg is hij het vergeten.
    z.x = 400;
    lijst.kies(z, { x: 800, y: 0 }, OPZIJ, false);
    expect(z.gebouw).toBeNull();
    expect(z.gebouwDoor).toBe(false);
  });

  it('een kapot gebouw telt niet meer; staat het weer, dan is het een nieuw gebouw', () => {
    const lijst = new SlaLijst<string>();
    const deel = blok(0, 0);
    lijst.zet([{ deel, doel: 'a' }, { deel: blok(300, 0), doel: 'b' }], []);
    const [a, b] = lijst.raakbaar;
    lijst.zet([{ deel, doel: 'a' }, { deel: blok(300, 0), doel: 'b' }], []);
    expect(lijst.raakbaar[0]).toBe(a);
    expect(a.weg).toBe(false);
    lijst.zet([{ deel: blok(300, 0), doel: 'b' }], []);
    expect(a.weg).toBe(true);
    expect(lijst.raakbaar[0]).toBe(b);
    lijst.zet([{ deel, doel: 'a' }, { deel: blok(300, 0), doel: 'b' }], []);
    expect(lijst.raakbaar[0]).not.toBe(a);
    expect(lijst.raakbaar[0].weg).toBe(false);
  });

  it('tegen een gebouw staan en ernaartoe kijken, ook als het gedraaid is', () => {
    const recht = blok(0, 0);
    expect(tegenGebouw(recht, { x: 54, y: 0 }, 15)).toBe(true);
    expect(tegenGebouw(recht, { x: 60, y: 0 }, 15)).toBe(false);
    expect(kijkNaar(recht, { x: 60, y: 30 })).toBeCloseTo(Math.PI, 5);
    const schuin = blok(0, 0, Math.PI / 4);
    // De punt van het gedraaide blok steekt verder uit, de zijkant juist minder.
    expect(tegenGebouw(schuin, { x: 60, y: 0 }, 5)).toBe(true);
    expect(tegenGebouw(schuin, { x: 45, y: 45 }, 15)).toBe(false);
    const naar = kijkNaar(schuin, { x: 60, y: 60 });
    expect(Math.cos(naar)).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(Math.sin(naar)).toBeCloseTo(-Math.SQRT1_2, 5);
  });
});

describe('Deel A 0.54.0: in het spel', () => {
  it('een tent midden op zijn weg gaat kapot; er ligt weer een tekening en hij loopt door naar het vuur', async () => {
    const { t, s, v, kapot } = await stilleNacht();
    s.tenten.nieuw(v.x + 230, v.y, 0);
    const tent = s.tenten.lijst.at(-1);
    const leven = tent.leven;
    const z = zombieOp(s, 'loper', v.x + 420, v.y);
    expect(speelTot(t, 20, () => tent.leven < leven)).toBe(true);
    expect(z.slaatGebouw).toBe(true);
    expect(z.doel).toBe('vuur');
    expect(speelTot(t, 20, () => kapot.length > 0)).toBe(true);
    expect(kapot).toEqual(['tent']);
    expect(s.tenten.lijst).not.toContain(tent);
    expect(s.tenten.kapot).toEqual([tent]);
    const tekening = s.bouw.tentTekeningOp(tent.x, tent.y);
    expect(tekening).not.toBeNull();
    expect(tekening.af).toBe(false);
    expect(tekening.lappen).toBe(0);
    expect(speelTot(t, 20, () => Math.hypot(z.x - v.x, z.y - v.y) < 60)).toBe(true);
  });

  it('elk gebouw: midden op zijn weg gaat het kapot, schampt hij het maar, dan loopt hij eromheen en blijft het heel', async () => {
    for (const soort of ['opslag', 'wapenkamer', 'werkplaats']) {
      const { t, s, v, kapot } = await stilleNacht();
      const b = gebouwBij(s, soort, v.x + 260, v.y);
      t.stap(1);
      const m = midden(s, b);
      const { deel } = s.zombies.gebouwen.raakbaar.find((r: Ding) => r.doel === b);
      const leven = b.leven;
      // Zijn lijn naar het vuur gaat vlak langs een hoek van het gebouw (een paar beeldpunten eroverheen).
      const a = Math.hypot(m.x - v.x, m.y - v.y);
      const nx = (m.x - v.x) / a;
      const ny = (m.y - v.y) / a;
      let buiten = 0;
      let bij = { x: 0, y: 0 };
      for (const h of [{ x: deel.ax, y: deel.ay }, { x: deel.bx, y: deel.ay }, { x: deel.ax, y: deel.by }, { x: deel.bx, y: deel.by }]) {
        // (Hoek van de lijn vuur-hoekpunt ten opzichte van de lijn door het midden.)
        const langs = (h.x - v.x) * nx + (h.y - v.y) * ny;
        const naast = -(h.x - v.x) * ny + (h.y - v.y) * nx;
        const schuin = Math.atan2(naast, langs);
        if (schuin > buiten) {
          buiten = schuin;
          bij = h;
        }
      }
      const rand = achter(v, bij, 150);
      const z = zombieOp(s, 'loper', rand.x, rand.y);
      expect(speelTot(t, 25, () => Math.hypot(z.x - v.x, z.y - v.y) < 60), `${soort}: komt niet bij het vuur`).toBe(true);
      expect(b.leven, `${soort}: geschampt en toch geslagen`).toBe(leven);
      s.zombies.ruimOp();
      const recht = achter(v, m, 170);
      const z2 = zombieOp(s, 'loper', recht.x, recht.y);
      expect(speelTot(t, 40, () => kapot.length > 0), `${soort}: midden op zijn weg en niet kapot`).toBe(true);
      expect(kapot).toEqual([soort]);
      expect(speelTot(t, 20, () => Math.hypot(z2.x - v.x, z2.y - v.y) < 60)).toBe(true);
      t.game.destroy(true);
    }
  });

  it('een sluiper loopt om elk gebouw heen, en wie achter de held aan zit ook', async () => {
    const { t, s, v, kapot } = await stilleNacht();
    const b = gebouwBij(s, 'wapenkamer', v.x + 230, v.y);
    t.stap(1);
    const m = midden(s, b);
    const leven = b.leven;
    const begin = achter(v, m, 170);
    const sluiper = zombieOp(s, 'loper', begin.x, begin.y, true);
    expect(speelTot(t, 30, () => Math.hypot(sluiper.x - v.x, sluiper.y - v.y) < 60)).toBe(true);
    expect(b.leven).toBe(leven);
    s.zombies.ruimOp();
    // De held staat achter het gebouw: de zombie wil hem, niet het gebouw.
    const heldPlek = achter(v, m, -75);
    s.held.x = heldPlek.x;
    s.held.y = heldPlek.y;
    // (Een wapen dat ze van ver horen, zodat hij meteen op de held afkomt.)
    Object.defineProperty(s.held, 'wapen', { configurable: true, get: () => ({ ...wapens.sniper, geluid: 400 }) });
    const jager = zombieOp(s, 'loper', begin.x, begin.y);
    jager.leven = 1e6;
    let achterHeld = 0;
    for (let i = 0; i < 400; i++) {
      t.stap(1);
      if (jager.doel !== 'held') continue;
      achterHeld++;
      expect(jager.slaatGebouw).toBe(false);
    }
    expect(achterHeld).toBeGreaterThan(30);
    expect(kapot).toEqual([]);
  });

  it('je eigen tent, je woning en de proviandkist gaan nooit kapot', async () => {
    const { t, s, v, kapot } = await stilleNacht();
    const eigen = s.tenten.lijst[0];
    const levens = () => [eigen.leven, s.proviand.heel.leven, ...s.bouw.lijst.filter((b: Ding) => b.soort === 'woning').map((b: Ding) => b.leven)];
    const voor = levens();
    // Van elke kant een paar, recht op zo'n gebouw af (gezien vanaf het vuur).
    for (const p of [eigen, s.proviand.midden]) {
      const hoek = Math.atan2(p.y - v.y, p.x - v.x);
      for (const af of [260, 300, 340]) zombieOp(s, 'kolos', v.x + Math.cos(hoek) * af, v.y + Math.sin(hoek) * af);
    }
    const allen = s.zombies.lijst.filter((z: Ding) => z.actief);
    s.vuur.leven = s.vuur.max = 1e6;
    expect(speelTot(t, 40, () => allen.every((z: Ding) => Math.hypot(z.x - v.x, z.y - v.y) < 110))).toBe(true);
    expect(levens()).toEqual(voor);
    expect(kapot).toEqual([]);
  });
});

describe('Deel A 0.54.0: wat er in een kapot gebouw lag', () => {
  it('een opslag: hout en steen op de grond, lappen in een bundeltje; daarna een lege tekening', async () => {
    const { s, v, kapot } = await stilleNacht();
    const b = gebouwBij(s, 'opslag', v.x + 230, v.y);
    b.inhoud = 7;
    b.steenVoorraad = 5;
    b.lapVoorraad = 9;
    const stammen = s.stammen.lijst.length;
    const bundels = s.lichamen.lijst.length;
    expect(s.raakGebouw(b, 1e6)).toBe(true);
    expect(kapot).toEqual(['opslag']);
    expect(b.af).toBe(false);
    expect([b.hout, b.inhoud, b.steenVoorraad ?? 0, b.lapVoorraad ?? 0]).toEqual([0, 0, 0, 0]);
    expect(b.leven).toBeGreaterThan(0);
    expect(s.stammen.lijst.length).toBeGreaterThan(stammen);
    const nieuw = s.lichamen.lijst.slice(bundels);
    expect(nieuw.reduce((n: number, l: Ding) => n + (l.lappen ?? 0), 0)).toBe(9);
  });

  it('een wapenkamer: kogels in een bundeltje, wapens in de kist', async () => {
    const { s, v } = await stilleNacht();
    const b = gebouwBij(s, 'wapenkamer', v.x + 230, v.y);
    b.inhoud = 40;
    b.voorwerpen.push({ naam: 'pistool', zeld: 'wit' });
    const inKist = s.kist.voorwerpen.length;
    const bundels = s.lichamen.lijst.length;
    s.raakGebouw(b, 1e6);
    expect(b.voorwerpen).toEqual([]);
    expect(s.kist.voorwerpen.length).toBe(inKist + 1);
    expect(s.lichamen.lijst.slice(bundels).reduce((n: number, l: Ding) => n + (l.kogels ?? 0), 0)).toBe(40);
  });

  it('een omroepmast houdt zijn radio en schroot: opnieuw opbouwen kost alleen hout', async () => {
    const { s, v, kapot } = await stilleNacht();
    s.legInVoorraad({ naam: 'radio', zeld: 'wit' });
    s.schroot = 200;
    const plek = s.bouw.beginPlekGebouw('omroepmast', { x: v.x + 230, y: v.y });
    const b = s.bouw.plaatsGebouw('omroepmast', plek.gx, plek.gy, 0);
    maakAf(s, b);
    expect(b.af).toBe(true);
    const radios = b.voorwerpen.length;
    const schroot = b.schroot;
    expect(radios).toBe(1);
    s.raakGebouw(b, 1e6);
    expect(kapot).toEqual(['omroepmast']);
    expect(b.af).toBe(false);
    expect(b.voorwerpen.length).toBe(radios);
    expect(b.schroot).toBe(schroot);
    maakAf(s, b);
    expect(b.af).toBe(true);
    expect(b.leven).toBe(b.max);
    // Haal je de kapotte mast weg, dan krijg je radio en schroot terug.
    s.raakGebouw(b, 1e6);
    const had = s.schroot;
    s.bouw.weg(b);
    expect(s.schroot).toBe(had + schroot);
    expect(s.voorraadVoorwerpen.filter((x: Ding) => x.naam === 'radio').length).toBe(1);
  });

  it('een keuken: weer een kist op die plek, het eten dat niet past ligt ernaast; opnieuw opbouwen wordt weer een keuken', async () => {
    const { t, s, v, kapot } = await stilleNacht();
    const p = s.proviand;
    gebouwBij(s, 'proviand', v.x + 230, v.y);
    expect(p.soort).toBe('hut');
    gebouwBij(s, 'keuken', v.x + 230, v.y + 160);
    expect(p.soort).toBe('keuken');
    const { cx, cy } = p.draai;
    p.zet(25);
    t.stap(1);
    const bundels = s.lichamen.lijst.length;
    expect(s.raakGebouw(p, 1e6)).toBe(true);
    expect(kapot).toEqual(['keuken']);
    expect(p.soort).toBe('kist');
    expect([p.draai.cx, p.draai.cy]).toEqual([cx, cy]);
    const past = instellingen.proviand.kist?.eten ?? p.max;
    expect(p.eten).toBe(past);
    expect(s.lichamen.lijst.slice(bundels).reduce((n: number, l: Ding) => n + (l.eten ?? 0), 0)).toBe(25 - past);
    // Alleen de keuken kun je weer opbouwen, geen losse proviandhut ernaast.
    const tekeningen = s.bouw.lijst.filter((b: Ding) => b.soort === 'keuken' || b.soort === 'proviand');
    expect(tekeningen.length).toBe(1);
    expect(s.bouw.magProviandhut()).toBe(false);
    // Een klap op de kist doet niets.
    expect(s.raakGebouw(p, 1e6)).toBe(true);
    expect(p.soort).toBe('kist');
    expect(kapot.length).toBe(1);
    maakAf(s, tekeningen[0]);
    expect(p.soort).toBe('keuken');
    expect([p.draai.cx, p.draai.cy]).toEqual([cx, cy]);
    expect(p.eten).toBe(past);
    expect(s.bouw.lijst.some((b: Ding) => b.soort === 'keuken')).toBe(false);
  });
});

describe('Deel A 0.54.0: wie er woont of werkt', () => {
  it('een kapotte tent: wie erin sliep verhuist als er plek is, anders staat hij op en vecht hij mee; heel = weer slapen', async () => {
    const { t, s, v } = await stilleNacht();
    naarDag(t);
    s.tenten.nieuw(v.x + 200, v.y + 120, 0);
    const a = s.tenten.lijst.at(-1);
    const ov = s.overlevenden;
    ov.nieuweDag();
    for (let i = 0; i < 2; i++) ov.laatVerschijnen(v);
    for (const o of [...ov.wachtend]) ov.rekruteer(o);
    const mensen = ov.lijst.filter((o: Ding) => o.tent === a);
    expect(mensen.length).toBe(2);
    s.startNacht();
    s.zombies.ruimOp();
    s.vuur.leven = s.vuur.max = 1e6;
    expect(speelTot(t, 30, () => { s.zombies.ruimOp(); return mensen.every((o: Ding) => o.slaapt); })).toBe(true);
    s.raakGebouw(a, 1e6);
    // Geen andere plek: ze houden hun plek in deze tent, zijn wakker en lopen naar het vuur.
    for (const o of mensen) {
      expect(o.tent).toBe(a);
      expect(o.slaapt).toBe(false);
      expect(o.alarm).toBe(true);
    }
    for (let i = 0; i < 300; i++) t.stap(1);
    expect(mensen.some((o: Ding) => o.slaapt)).toBe(false);
    // Er komt een tent bij: ze verhuizen meteen.
    s.bouw.tentAf(v.x - 200, v.y + 120, 0);
    const b = s.tenten.lijst.at(-1);
    expect(b).not.toBe(a);
    for (const o of mensen) expect(o.tent).toBe(b);
    // Ook die kapot: weer geen plek. Dan staat hun eigen tekening af, en is het dezelfde tent.
    s.raakGebouw(b, 1e6);
    for (const o of mensen) expect(o.tent).toBe(b);
    expect(s.tenten.kapot.length).toBe(2);
    const tekening = s.bouw.tentTekeningOp(b.x, b.y);
    maakAf(s, tekening);
    expect(s.tenten.lijst).toContain(b);
    expect(b.leven).toBe(b.max);
    expect(s.tenten.kapot).toEqual([a]);
    for (const o of mensen) expect(o.tent).toBe(b);
  });

  it('de tekening van een kapotte tent weghalen: wie nergens anders kan slapen, vertrekt', async () => {
    const { t, s, v } = await stilleNacht();
    naarDag(t);
    s.tenten.nieuw(v.x + 200, v.y + 120, 0);
    const a = s.tenten.lijst.at(-1);
    const ov = s.overlevenden;
    ov.nieuweDag();
    for (let i = 0; i < 2; i++) ov.laatVerschijnen(v);
    for (const o of [...ov.wachtend]) ov.rekruteer(o);
    const wonen = () => ov.lijst.filter((o: Ding) => o.stand !== 'wacht' && o.stand !== 'weg' && o.tent === a).length;
    expect(wonen()).toBe(2);
    s.raakGebouw(a, 1e6);
    expect(wonen()).toBe(2);
    s.bouw.weg(s.bouw.tentTekeningOp(a.x, a.y));
    expect(s.tenten.kapot).toEqual([]);
    expect(wonen()).toBe(0);
    t.stap(30);
  });

  it('een hut over een tent getekend: gaat de tent kapot, dan bouw je een hele hut, en daar slapen ze weer', async () => {
    const { t, s, v } = await stilleNacht();
    naarDag(t);
    s.tenten.nieuw(v.x + 200, v.y + 120, 0);
    const a = s.tenten.lijst.at(-1);
    s.bouw.ombouwTent(a);
    const hut = s.bouw.hutOver(a);
    expect(hut).not.toBeNull();
    expect(hut.nodig).toBe(instellingen.hut.ombouwHout ?? hut.nodig);
    s.raakGebouw(a, 1e6);
    const tekeningen = s.bouw.lijst.filter((b: Ding) => b.soort === 'tent' || b.soort === 'hut');
    expect(tekeningen).toEqual([hut]);
    expect(hut.nodig).toBe(instellingen.hut.hout);
    maakAf(s, hut);
    expect(s.tenten.lijst).toContain(a);
    expect(a.hut).toBe(true);
    expect(s.tenten.kapot).toEqual([]);
    t.stap(10);
  });

  it('wie in een kapot gebouw werkt, wacht ervoor tot het er weer staat', async () => {
    const { t, s, v } = await stilleNacht();
    naarDag(t);
    s.tenten.nieuw(v.x - 160, v.y + 140, 0);
    const b = gebouwBij(s, 'houthakkershut', v.x + 230, v.y);
    const ov = s.overlevenden;
    ov.nieuweDag();
    ov.laatVerschijnen(v);
    const o = ov.wachtend[0];
    ov.rekruteer(o);
    ov.stelAan(o, b);
    ov.nieuweDag();
    o.werkGebouw = b;
    b.voorwerpen.push({ naam: 'bijl', zeld: 'wit' });
    t.stap(60);
    s.raakGebouw(b, 1e6);
    expect(b.af).toBe(false);
    // (Waar hij mee bezig was, maakt hij nog af.)
    expect(speelTot(t, 30, () => o.werk?.soort === 'wachten' && o.stand === 'thuis')).toBe(true);
    expect(o.werkGebouw).toBe(b);
    t.stap(300);
    expect(o.werk?.soort).toBe('wachten');
    maakAf(s, b);
    expect(speelTot(t, 30, () => !!o.werk && o.werk.soort !== 'wachten')).toBe(true);
    expect(o.werkGebouw).toBe(b);
  });
});

describe('Deel A 0.54.0: opslaan', () => {
  it('een kapotte tent en keuken worden bewaard, met wie er sliep; de tekening staat er na het laden weer', async () => {
    const { t, s, v } = await stilleNacht();
    naarDag(t);
    s.tenten.nieuw(v.x + 200, v.y + 120, 0);
    s.tenten.nieuw(v.x - 200, v.y + 120, 0.4);
    const [, a, b] = s.tenten.lijst;
    const ov = s.overlevenden;
    ov.nieuweDag();
    for (let i = 0; i < 4; i++) ov.laatVerschijnen(v);
    for (const o of [...ov.wachtend]) ov.rekruteer(o);
    gebouwBij(s, 'proviand', v.x + 230, v.y - 60);
    s.proviand.zet(12);
    s.raakGebouw(s.proviand, 1e6);
    s.raakGebouw(a, 1e6);
    expect(s.tenten.kapot).toEqual([a]);
    const wieInA = ov.lijst.filter((o: Ding) => o.tent === a).map((o: Ding) => o.naam);
    const wieInB = ov.lijst.filter((o: Ding) => o.tent === b).map((o: Ding) => o.naam);
    expect(wieInA.length).toBe(2);
    expect(wieInB.length).toBe(2);
    const t2 = await opnieuw(t);
    const s2 = t2.binnen;
    expect(s2.tenten.kapot.length).toBe(1);
    expect(s2.tenten.kapot[0].x).toBe(a.x);
    expect(s2.overlevenden.lijst.filter((o: Ding) => o.tent === s2.tenten.kapot[0]).map((o: Ding) => o.naam)).toEqual(wieInA);
    expect(s2.overlevenden.lijst.filter((o: Ding) => o.tent === s2.tenten.lijst[1]).map((o: Ding) => o.naam)).toEqual(wieInB);
    expect(s2.bouw.tentTekeningOp(a.x, a.y)).not.toBeNull();
    expect(s2.proviand.soort).toBe('kist');
    expect(s2.proviand.draai.cx).toBe(s.proviand.draai.cx);
    // Ontbreekt de tekening in het bestand, dan komt hij er weer.
    const t3 = await opnieuw(t, (d) => { d.bouw = d.bouw.filter((x: Ding) => x.soort !== 'tent'); });
    expect(t3.binnen.bouw.tentTekeningOp(a.x, a.y)).not.toBeNull();
    // Opnieuw beginnen: alles weg, de kist staat weer bij het vuur.
    s2.opnieuw?.();
    s2.tenten.ruimOp();
    s2.proviand.ruimOp();
    expect(s2.tenten.kapot).toEqual([]);
    expect(s2.proviand.verplaatst).toBe(false);
  });
});
