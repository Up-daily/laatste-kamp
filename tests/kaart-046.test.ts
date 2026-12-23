// De grote kaart (0.46.0, deel F): ongeveer 3,5 keer zo groot (120 x 120 vakjes in plaats van 64 x 64), met meer
// landschap (een meer met een eilandje, een beek, een vijver, meer plateaus en heuvels, grote bossen en open vlaktes).
// De oude kaart ligt ongeschonden in het midden. Zombies verschijnen in een ring rond het kamp (niet meer aan de rand
// van de kaart, die is nu te ver weg), de bouwgrens is ruimer, en een opgeslagen spel van de oude kaart blijft apart
// bewaard.
import { describe, test, expect } from 'vitest';
import { instellingen, kaartMaat } from '../src/config/instellingen';
import { kaartRaster, landschapVormen, KAART_RAND } from '../src/config/kaart';
import { landschap } from '../src/systemen/landschap';
import { leesOudeOpslag, ontleed } from '../src/systemen/bewaren';
import type { Kant } from '../src/systemen/nachtplan';
import { startSpel } from './spel';

const vak = instellingen.kaart.vakjeGrootte;

/** Ligt (x, y) (in vakjes) in de ovaal? */
function inOvaal([cx, cy, a, b, hoek]: readonly number[], x: number, y: number): boolean {
  const h = (hoek * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  const u = dx * Math.cos(h) + dy * Math.sin(h);
  const v = -dx * Math.sin(h) + dy * Math.cos(h);
  return (u / a) ** 2 + (v / b) ** 2 < 1;
}

describe('de grote kaart (0.46.0)', () => {
  test('3 tot 4 keer zo groot als de oude kaart (64 x 64 vakjes), en het raster klopt', () => {
    const { vakjesBreed, vakjesHoog } = instellingen.kaart;
    const keer = (vakjesBreed * vakjesHoog) / (64 * 64);
    expect(keer).toBeGreaterThanOrEqual(3);
    expect(keer).toBeLessThanOrEqual(4);
    expect(kaartRaster.length).toBe(vakjesHoog);
    for (const rij of kaartRaster) expect(rij.length).toBe(vakjesBreed);
    expect(kaartMaat.breedte).toBe(vakjesBreed * vak);
    expect(landschap.breed * landschap.vak).toBe(kaartMaat.breedte);
    // De oude kaart (64 x 64) ligt in het midden: KAART_RAND vakjes van elke kant.
    expect(KAART_RAND * 2 + 64).toBe(vakjesBreed);
  });

  test('meer landschap: een meer met een eilandje, een beek, een vijver, meer plateaus en heuvels', () => {
    expect(landschapVormen.meren.length).toBeGreaterThanOrEqual(2);
    expect(landschapVormen.beken.length).toBeGreaterThanOrEqual(1);
    expect(landschapVormen.plateaus.length).toBeGreaterThanOrEqual(12);
    expect(landschapVormen.heuvels.length).toBeGreaterThanOrEqual(10);
    for (const meer of landschapVormen.meren) {
      const [mx, my, a] = meer;
      // Een eilandje in dit meer?
      const eiland = landschapVormen.eilandjes.find((e) => inOvaal(meer, e[0], e[1]));
      // Een punt in het meer, niet op het eilandje: water (niemand kan erdoor).
      let water = 0;
      let punten = 0;
      for (let i = 0; i < 24; i++) {
        const hoek = (i / 24) * Math.PI * 2;
        for (const r of [0.3, 0.55]) {
          const x = mx + Math.cos(hoek) * a * r;
          const y = my + Math.sin(hoek) * a * r * 0.5;
          if (!inOvaal(meer, x, y) || (eiland && inOvaal([eiland[0], eiland[1], eiland[2] + 0.6, eiland[3] + 0.6, eiland[4]], x, y))) continue;
          punten++;
          if (landschap.hard(x * vak, y * vak)) water++;
        }
      }
      expect(punten).toBeGreaterThan(10);
      expect(water).toBe(punten);
      // Het eilandje zelf is land.
      if (eiland) expect(landschap.hard(eiland[0] * vak, eiland[1] * vak)).toBe(false);
    }
    // De beek is water (halverwege tussen twee punten).
    const beek = landschapVormen.beken[0];
    const [ax, ay] = beek[1];
    const [bx, by] = beek[2];
    expect(landschap.hard(((ax + bx) / 2) * vak, ((ay + by) / 2) * vak)).toBe(true);
  });

  test('grote bossen en open vlaktes; de oude kaart ligt ongeschonden in het midden', () => {
    let bos = 0;
    for (const rij of kaartRaster) for (const c of rij) if (c === 'B') bos++;
    const deel = bos / (kaartRaster.length * kaartRaster[0].length);
    expect(deel).toBeGreaterThan(0.2);
    expect(deel).toBeLessThan(0.6);
    // Een open vlakte: ergens buiten de oude kaart een blok van 8 x 8 vakjes zonder bos en zonder landschap.
    let open = false;
    for (let y = 2; y < 110 && !open; y += 2) {
      for (let x = 2; x < 110 && !open; x += 2) {
        if (x >= KAART_RAND - 8 && x < KAART_RAND + 64 && y >= KAART_RAND - 8 && y < KAART_RAND + 64) continue;
        let vrij = true;
        for (let j = 0; j < 8 && vrij; j++) {
          for (let i = 0; i < 8 && vrij; i++) {
            if (kaartRaster[y + j][x + i] !== '.' || landschap.hard((x + i + 0.5) * vak, (y + j + 0.5) * vak)) vrij = false;
          }
        }
        open = vrij;
      }
    }
    expect(open).toBe(true);
  });

  test('het kamp start nog steeds open, met bos dichtbij', () => {
    const mx = kaartMaat.breedte / 2;
    const my = kaartMaat.hoogte / 2;
    // Rond het vuur (5 vakjes) geen bos.
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        if (x * x + y * y > 25) continue;
        expect(kaartRaster[Math.floor(my / vak) + y][Math.floor(mx / vak) + x]).not.toBe('B');
      }
    }
    // Maar wel bos binnen 14 vakjes.
    let bosDichtbij = false;
    for (let y = -14; y <= 14; y++) {
      for (let x = -14; x <= 14; x++) if (kaartRaster[Math.floor(my / vak) + y][Math.floor(mx / vak) + x] === 'B') bosDichtbij = true;
    }
    expect(bosDichtbij).toBe(true);
  });

  test('zombies verschijnen op redelijke afstand: buiten de bouwgrens plus de marge, nooit ver weg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const kamp = s.kamp;
    const vanaf = kamp.verschijnVanaf;
    const ring = instellingen.zombies.verschijnBosDiepte;
    let dichtbij = 0;
    const kanten: (Kant | undefined)[] = [undefined, 0, 1, 2, 3];
    for (let i = 0; i < 250; i++) {
      const kant = kanten[i % kanten.length];
      const p = s.zombies.verschijnPlek(kant);
      const d = Math.hypot(p.x - kamp.x, p.y - kamp.y);
      expect(d).toBeGreaterThanOrEqual(vanaf - 1);
      // Hooguit de brede ring (als er in de gewone ring niets is); bijna altijd de gewone ring.
      expect(d).toBeLessThanOrEqual(vanaf + ring * 3 + 1);
      if (d <= vanaf + ring + 1) dichtbij++;
      expect(landschap.verbiedt(p.x, p.y)).toBe(false);
    }
    expect(dichtbij / 250).toBeGreaterThan(0.9);
    // Een loper is er dan binnen een redelijke tijd (hooguit een minuut lopen, ook van het verste punt).
    const loperSnelheid = instellingen.nachten[0].golf[0].snelheid;
    expect((vanaf + ring) / loperSnelheid).toBeLessThan(60);
    t.game.destroy(true);
  }, 60_000);

  test('een opgeslagen spel van de oude kaart: een nieuw kamp, en het oude spel blijft apart bewaard', async () => {
    const t = await startSpel();
    t.stap(3);
    const oud = JSON.stringify({ ...t.binnen.maakOpslag(), kaart: 'oude-kaart' });
    t.game.destroy(true);
    expect(ontleed(oud).soort).toBe('kaart');
    window.localStorage.removeItem('laatste-kamp.opslag-oude-kaart');
    const t2 = await startSpel(oud);
    t2.stap(3);
    // Geen startbord: meteen een nieuw spel (met een melding), dat al goed bewaard is.
    expect((t2.hud as unknown as { startBord: unknown }).startBord).toBeNull();
    expect(t2.binnen.nacht).toBe(1);
    expect(ontleed(window.localStorage.getItem('laatste-kamp.opslag') ?? '').soort).toBe('goed');
    // Het oude spel is niet weg.
    expect(leesOudeOpslag('kaart')).toBe(oud);
    t2.game.destroy(true);
  }, 60_000);

  test('bouwruimte: bij kampniveau 1 passen alle basisgebouwen met looppaden ertussen binnen de bouwgrens', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const kamp = s.kamp;
    const bouw = s.bouw;
    expect(kamp.niveau).toBe(1);
    const grens: number = kamp.bouwgrens;
    expect(grens).toBe(instellingen.kamp.bouwgrens[0]);
    // Bomen binnen de bouwgrens mag je omhakken: voor deze test zijn ze al weg.
    for (const boom of s.bos.bomen) if (Math.hypot(boom.x - kamp.x, boom.y - kamp.y) < grens + 80) boom.staat = 'weg';
    bouw.directBouwen = false;
    // De keuken is de uitgebouwde proviandhut: hier mag hij meteen (het gaat om de ruimte).
    bouw.magKeuken = () => true;
    // De basisgebouwen (de keuken is de uitgebouwde proviandhut; de eigen tent staat er al).
    const basis = ['werkplaats', 'barak', 'keuken', 'opslag', 'wapenkamer', 'houthakkershut', 'verzamelpost', 'uitkijktoren', 'tent', 'tent', 'tent', 'tent'] as const;
    // Binnen de bouwgrens, met ruimte voor de muur eromheen, en een looppad tussen twee gebouwen.
    const muurRuimte = instellingen.muur.dikte / 2 + 12;
    const pad = instellingen.held.straal * 2 + 6;
    const geplaatst: { ax: number; ay: number; bx: number; by: number }[] = [];
    // Kandidaten op een rooster, de dichtste bij het vuur eerst.
    const kandidaten: { x: number; y: number }[] = [];
    for (let y = -grens; y <= grens; y += 16) for (let x = -grens; x <= grens; x += 16) if (x * x + y * y < grens * grens) kandidaten.push({ x, y });
    kandidaten.sort((a, b) => a.x * a.x + a.y * a.y - (b.x * b.x + b.y * b.y));
    for (const soort of basis) {
      let gelukt = false;
      for (const c of kandidaten) {
        for (const hoek of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          const gx = (kamp.x + c.x) / vak;
          const gy = (kamp.y + c.y) / vak;
          const g = bouw.gebouwDraai(soort, gx, gy, hoek);
          // De hoeken (met de strook voor de ingang), gedraaid.
          const cos = Math.cos(hoek);
          const sin = Math.sin(hoek);
          const hoeken = [
            [g.lax, g.lay],
            [g.lbx, g.lay],
            [g.lbx, g.lby],
            [g.lax, g.lby],
          ].map(([lx, ly]) => ({ x: g.cx + lx * cos - ly * sin, y: g.cy + lx * sin + ly * cos }));
          if (hoeken.some((p) => Math.hypot(p.x - kamp.x, p.y - kamp.y) > grens - muurRuimte)) continue;
          const v = { ax: Math.min(...hoeken.map((p) => p.x)), ay: Math.min(...hoeken.map((p) => p.y)), bx: Math.max(...hoeken.map((p) => p.x)), by: Math.max(...hoeken.map((p) => p.y)) };
          if (geplaatst.some((o) => v.ax < o.bx + pad && o.ax < v.bx + pad && v.ay < o.by + pad && o.ay < v.by + pad)) continue;
          if (!landschap.bereikbaar(g.cx, g.cy) || !bouw.kanGebouw(soort, gx, gy, hoek)) continue;
          expect(bouw.plaatsGebouw(soort, gx, gy, hoek), `${soort} kan toch niet`).not.toBeNull();
          geplaatst.push(v);
          gelukt = true;
          break;
        }
        if (gelukt) break;
      }
      expect(gelukt, `${soort} past niet meer`).toBe(true);
    }
    expect(geplaatst.length).toBe(basis.length);
    t.game.destroy(true);
  }, 120_000);
});
