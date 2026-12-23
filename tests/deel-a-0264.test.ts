// Deel A van 0.26.4 (testnotities): nieuw spel vanuit de pauze, vlot slepen, de poort, spullen geven naast een gebouw,
// zombies en fakkels, overlevenden die echt een route zoeken, en geen smal gat tussen gebouwen.
import { describe, test, expect, vi } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { begin as beginZuinig, inRust, zetRust } from '../src/systemen/zuinig';
import { vastDeelVan, lijnTotRechthoek, afstandTussen } from '../src/systemen/draai';
import { startSpel, type TestSpel } from './spel';
import { maatVan } from '../src/systemen/gebouwMaat';
import { KAART_RAND } from '../src/config/kaart';

const vak = 64;

function fakkelBij(t: TestSpel, x: number, y: number) {
  const bouw = t.binnen.bouw;
  bouw.directBouwen = true;
  const f = bouw.plaatsFakkel(Math.round(x / vak), Math.round(y / vak));
  bouw.directBouwen = false;
  expect(f).toBeTruthy();
  return f;
}

describe('deel A van 0.26.4', () => {
  test('nieuw spel vanuit het pauzebord, pas na de waarschuwing', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    s.bouw.testGebouw('wapenkamer', { x: s.vuur.x + 300, y: s.vuur.y + 100 });
    const voor = s.bouw.lijst.length;
    expect(voor).toBeGreaterThan(0);
    const hud = t.hud as any;
    hud.pauzeer();
    hud.vraagNieuwSpelInPauze();
    expect(hud.pauzeVraag).not.toBeNull();
    // "Terug": er gebeurt niets.
    hud.sluitPauzeVraag();
    expect(hud.pauzeVraag).toBeNull();
    expect(s.bouw.lijst.length).toBe(voor);
    // "Ja": het oude kamp is weg, je begint opnieuw bij nacht 1 en de pauze is voorbij.
    hud.vraagNieuwSpelInPauze();
    hud.nieuwSpelUitPauze();
    t.stap(2);
    expect(hud.gepauzeerd).toBe(false);
    expect(s.bouw.lijst.length).toBe(0);
    expect(s.nacht).toBe(1);
  });

  test('slepen houdt het spel vlot, ook als een bord het spel rustig zet', async () => {
    const t = await startSpel();
    let nu = 1_000_000;
    const klok = vi.spyOn(performance, 'now').mockImplementation(() => nu);
    try {
      beginZuinig(t.game);
      zetRust(true);
      nu += 5000;
      expect(inRust()).toBe(true);
      // Een vinger die schuift (zoals over de schuifbalk van de wapenkamer), steeds weer.
      for (let i = 0; i < 4; i++) {
        t.game.canvas.dispatchEvent(new MouseEvent('pointermove', { buttons: 1 }));
        expect(inRust()).toBe(false);
        nu += 1000;
      }
      expect(inRust()).toBe(false);
      // Een muis die alleen beweegt (geen knop ingedrukt) maakt niets wakker.
      nu += 5000;
      t.game.canvas.dispatchEvent(new MouseEvent('pointermove', { buttons: 0 }));
      expect(inRust()).toBe(true);
    } finally {
      zetRust(false);
      klok.mockRestore();
    }
  });

  test('de poort gaat ook open voor een overlevende, en niet voor een zombie', async () => {
    const t = await startSpel();
    t.spel.springNaarDag(4);
    t.spel.ommuringRondVuur();
    const s = t.binnen;
    s.held.x = s.vuur.x + 60;
    s.held.y = s.vuur.y + 60;
    t.stap(2);
    const p = s.bouw.lijst.find((b: any) => b.poort);
    const mx = (p.ax + p.bx) / 2;
    const my = (p.ay + p.by) / 2;
    const groep = [{ x: mx, y: my }];
    // Een overlevende bij de poort.
    s.bouw.werkPoortenBij([[], groep], 0.1);
    expect(p.poort.open).toBe(true);
    s.bouw.werkPoortenBij([[], []], instellingen.poort.sluitNa + 0.1);
    expect(p.poort.open).toBe(false);
    // Iemand bóven op de muur telt niet (die hoeft er niet door).
    s.bouw.werkPoortenBij([[{ x: mx, y: my, opMuur: true }]], 0.1);
    expect(p.poort.open).toBe(false);
  });

  test('je bijl afgeven kan ook naast of achter de houthakkershut', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const hut = s.bouw.testGebouw('houthakkershut', { x: s.vuur.x + 320, y: s.vuur.y + 160 });
    expect(hut).toBeTruthy();
    const d = hut.draai;
    // Achter de hut (de ingang is aan de andere kant).
    s.held.x = d.cx + Math.cos(d.hoek) * (d.lax - 14);
    s.held.y = d.cy + Math.sin(d.hoek) * (d.lax - 14);
    expect(s.heldBijGebouw(hut)).toBe(true);
    // Ver weg niet.
    s.held.x = d.cx + 400;
    s.held.y = d.cy + 400;
    expect(s.heldBijGebouw(hut)).toBe(false);
  });

  test('vlak bij het vuur lokt een fakkel alleen als de zombie er vlak langs loopt', async () => {
    const t = await startSpel();
    t.spel.springNaarNacht(2);
    const s = t.binnen;
    s.zombies.ruimOp();
    s.zombieSchade = false;
    s.held.x = s.vuur.x + 3000;
    s.held.y = s.vuur.y;
    // Een fakkel 250 van het vuur.
    const v = s.vuur;
    let f = null;
    for (let i = 0; i < 16 && !f; i++) {
      const hoek = (i / 16) * Math.PI * 2;
      const gx = Math.round((v.x + Math.cos(hoek) * 250) / vak);
      const gy = Math.round((v.y + Math.sin(hoek) * 250) / vak);
      if (s.bouw.kanGebouw('fakkel', gx, gy)) f = fakkelBij(t, gx * vak, gy * vak);
    }
    expect(f?.af).toBe(true);
    const fx = f.ax !== undefined ? (f.ax + f.bx) / 2 : f.x;
    const fy = f.ay !== undefined ? (f.ay + f.by) / 2 : f.y;
    s.extraZombies(1);
    const z = s.zombies.lijst.find((x: { actief: boolean }) => x.actief);
    z.leven = 9999;
    z.snelheid = 0;
    // Dicht bij het vuur en 200 van de fakkel: hij gaat voor het vuur, niet voor de fakkel.
    const r = Math.hypot(fx - v.x, fy - v.y);
    const ux = (fx - v.x) / r;
    const uy = (fy - v.y) / r;
    z.x = v.x - uy * 200 + ux * 80;
    z.y = v.y + ux * 200 + uy * 80;
    z.zichtKlok = 0;
    t.stap(2);
    expect(Math.hypot(z.x - v.x, z.y - v.y)).toBeLessThan(instellingen.fakkel.vuurVoorrang);
    expect(z.doel).not.toBe('licht');
    // Ver van het vuur (en de fakkel binnen zijn lokafstand): hij gaat wél op het licht af.
    z.x = fx + ux * 300;
    z.y = fy + uy * 300;
    z.zichtKlok = 0;
    t.stap(2);
    expect(Math.hypot(z.x - v.x, z.y - v.y)).toBeGreaterThan(instellingen.fakkel.vuurVoorrang);
    expect(z.doel).toBe('licht');
  });

  test('een overlevende zoekt een route om een gebouw heen', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const wk = s.bouw.testGebouw('wapenkamer', { x: s.vuur.x + 320, y: s.vuur.y + 220 });
    expect(wk).toBeTruthy();
    const d = wk.draai;
    const vast = vastDeelVan(d, s.bouw.vastRechts('wapenkamer'));
    // Van vlak achter naar vlak voor het gebouw: recht kan niet.
    const midden = { x: d.cx, y: d.cy };
    const van = { x: midden.x - Math.cos(d.hoek) * 140, y: midden.y - Math.sin(d.hoek) * 140 };
    const naar = { x: midden.x + Math.cos(d.hoek) * 170, y: midden.y + Math.sin(d.hoek) * 170 };
    expect(s.muurloop.vrijePad(van, naar)).toBe(false);
    const route = s.muurloop.grondRoute(van, naar);
    expect(route).toBeTruthy();
    expect(route.at(-1)).toEqual(naar);
    // Geen stuk van de route gaat door het gebouw.
    let hier = van;
    for (const p of route) {
      expect(lijnTotRechthoek({ ax: hier.x, ay: hier.y, bx: p.x, by: p.y }, vast)).toBeGreaterThan(0);
      hier = p;
    }
  });

  test('een overlevende die er niet kan komen, blijft staan (en probeert het niet eindeloos)', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.overlevendenErbij();
    const o = s.overlevenden.lijst.at(-1);
    expect(o).toBeTruthy();
    // De overkant van de rivier (zonder brug): er is geen weg. (Sinds 0.46.0 ligt de oude kaart in het midden.)
    const overkant = { x: (50.5 + KAART_RAND) * vak, y: (32.5 + KAART_RAND) * vak };
    o.muurDoel = { x: 0, y: 0 };
    const stap = s.overlevenden.langsMuren(o, overkant, 1 / 60);
    expect(stap).toBe(o);
    expect(o.geenWeg).toBe(true);
    // Hij kijkt pas na een paar seconden opnieuw.
    expect(o.muurKlok).toBeGreaterThan(1);
    expect(s.overlevenden.langsMuren(o, overkant, 1 / 60)).toBe(o);
  });

  test('geen smal gat tussen gebouwen: dicht tegen elkaar of breed genoeg, ook gedraaid', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const bouw = s.bouw;
    // De eigen tent staat naast het vuur; een nieuwe tent eronder.
    const eigen = s.tenten.lijst[0];
    const e = eigen.draai;
    const h = maatVan('tent').breed;
    const plek = (gat: number) => {
      const y = e.cy + Math.cos(e.hoek) * (h + gat);
      const x = e.cx - Math.sin(e.hoek) * (h + gat);
      return { gx: x / vak, gy: y / vak };
    };
    // Een gat van 20: daar kun je wel in, maar moeilijk uit: rood.
    const smal = plek(20);
    expect(bouw.kanGebouw('tent', smal.gx, smal.gy, e.hoek)).toBe(false);
    // Netjes aansluiten: de tekening schuift tegen de eigen tent aan, en dan mag het.
    const aan = bouw.sluitAan('tent', smal.gx, smal.gy, e.hoek);
    expect(bouw.kanGebouw('tent', aan.gx, aan.gy, e.hoek)).toBe(true);
    const g = vastDeelVan(bouw.gebouwDraai('tent', aan.gx, aan.gy, e.hoek), maatVan('tent').diep / 2);
    expect(afstandTussen(g, vastDeelVan(e, eigen.vastLbx))).toBeLessThanOrEqual(instellingen.bouwen.dicht);
    // Breed genoeg om door te lopen: mag.
    const breed = plek(instellingen.bouwen.doorgang + 6);
    expect(bouw.kanGebouw('tent', breed.gx, breed.gy, e.hoek)).toBe(true);
    // Schuin (30 graden gedraaid) met een smal gat: rood, en hij schuift niet (de randen lopen niet gelijk).
    const schuin = e.hoek + Math.PI / 6;
    let rood = false;
    for (let gat = 4; gat <= 40 && !rood; gat += 4) {
      const p = plek(gat + 14);
      const n = vastDeelVan(bouw.gebouwDraai('tent', p.gx, p.gy, schuin), maatVan('tent').diep / 2);
      const tussen = afstandTussen(n, vastDeelVan(e, eigen.vastLbx));
      if (tussen > instellingen.bouwen.dicht && tussen < instellingen.bouwen.doorgang) {
        expect(bouw.kanGebouw('tent', p.gx, p.gy, schuin)).toBe(false);
        expect(bouw.sluitAan('tent', p.gx, p.gy, schuin)).toEqual(p);
        rood = true;
      }
    }
    expect(rood).toBe(true);
  });
});
