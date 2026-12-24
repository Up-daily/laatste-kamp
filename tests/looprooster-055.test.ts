// Het looprooster van mensen (0.55.0, deel B): los van het spel getest, met een klein verzonnen kaartje.
import { describe, expect, test } from 'vitest';
import { DICHT, KRAP, Looprooster, VRIJ, type LoopBron } from '../src/systemen/looprooster';
import type { VastDeel } from '../src/systemen/vastVlak';

const CEL = 16;
const STRAAL = 10;

interface Lijn {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/** Snijden twee lijnstukken elkaar? */
function snijden(a: Lijn, b: Lijn): boolean {
  const kant = (p: Lijn, x: number, y: number) => Math.sign((p.bx - p.ax) * (y - p.ay) - (p.by - p.ay) * (x - p.ax));
  return kant(a, b.ax, b.ay) !== kant(a, b.bx, b.by) && kant(b, a.ax, a.ay) !== kant(b, a.bx, a.by);
}

/** Een kaartje van `breed` x `hoog` vakjes met muren, gebouwen en water. */
function kaart(breed: number, hoog: number) {
  const muren: Lijn[] = [];
  const huizen: VastDeel[] = [];
  const rondjes: { x: number; y: number; r: number }[] = [];
  const water = new Set<number>();
  const land = {
    versie: 1,
    hard: (x: number, y: number) => water.has(Math.floor(y / CEL) * breed + Math.floor(x / CEL)),
    opBrug: () => false,
    inTunnel: () => false,
  };
  const bron: LoopBron = {
    land,
    lijnen: (zet) => muren.forEach((m) => zet(m.ax, m.ay, m.bx, m.by, 15, false)),
    muurTussen: (ax, ay, bx, by) => muren.some((m) => snijden({ ax, ay, bx, by }, m)),
  };
  const rooster = new Looprooster(bron, CEL, breed, hoog, STRAAL + 4, STRAAL);
  rooster.vast = { delen: () => [huizen], rondjes: () => rondjes, kenmerk: () => huizen.length };
  const huis = (ax: number, ay: number, bx: number, by: number): VastDeel => ({
    ax, ay, bx, by,
    vastLbx: (bx - ax) / 2,
    draai: { cx: (ax + bx) / 2, cy: (ay + by) / 2, hoek: 0, lax: -(bx - ax) / 2, lay: -(by - ay) / 2, lbx: (bx - ax) / 2, lby: (by - ay) / 2 },
  }) as unknown as VastDeel;
  return { rooster, muren, huizen, rondjes, water, land, huis };
}

/** De gebieden heel eenvoudig (vakje voor vakje aflopen), om het snelle nummeren mee te vergelijken. */
function gebiedenSimpel(vakken: Uint8Array, breed: number, hoog: number): Int32Array {
  const nr = new Int32Array(vakken.length).fill(-1);
  let n = 0;
  for (let s = 0; s < vakken.length; s++) {
    if (vakken[s] !== VRIJ || nr[s] >= 0) continue;
    const rij = [s];
    nr[s] = n;
    while (rij.length > 0) {
      const i = rij.pop()!;
      const x = i % breed;
      for (const j of [x > 0 ? i - 1 : -1, x < breed - 1 ? i + 1 : -1, i - breed, i + breed]) {
        if (j < 0 || j >= vakken.length || vakken[j] !== VRIJ || nr[j] >= 0) continue;
        nr[j] = n;
        rij.push(j);
      }
    }
    n++;
  }
  expect(hoog * breed).toBe(vakken.length);
  return nr;
}

describe('0.55.0 het looprooster', () => {
  test('om een muur heen: de route gaat nergens door de muur en eindigt precies op het doel', () => {
    const k = kaart(40, 40);
    k.muren.push({ ax: 320, ay: 0, bx: 320, by: 480 });
    const van = { x: 200, y: 200 };
    const naar = { x: 440, y: 200 };
    expect(k.rooster.vrijePad(van, naar)).toBe(false);
    const r = k.rooster.zoek(van, naar);
    expect(r?.krap).toBe(false);
    expect(r?.punten.at(-1)).toEqual(naar);
    let hier = van;
    for (const p of r!.punten) {
      expect(k.muren.some((m) => snijden({ ax: hier.x, ay: hier.y, bx: p.x, by: p.y }, m))).toBe(false);
      hier = p;
    }
    expect(k.rooster.routeVrij(van, r!.punten, false)).toBe(true);
    // Er komt een muur bij: de versie gaat omhoog en de oude route is niet meer vrij.
    const versie = k.rooster.versie;
    k.muren.push({ ax: 320, ay: 480, bx: 320, by: 640 });
    k.rooster.veranderd();
    expect(k.rooster.bij()).toBe(versie + 1);
    expect(k.rooster.routeVrij(van, r!.punten, false)).toBe(false);
    // Nu is er geen weg meer, en dat weet hij zonder te zoeken.
    expect(k.rooster.kanKomen(van, naar)).toBe(false);
    expect(k.rooster.zoek(van, naar)).toBeNull();
    // Een stuk eruit: er is weer een weg.
    k.muren.length = 1;
    k.rooster.veranderd();
    expect(k.rooster.kanKomen(van, naar)).toBe(true);
  });

  test('vlak tegen een muur: hij kiest nooit de verkeerde kant', () => {
    const k = kaart(40, 40);
    // Een dichte doos met iemand erin; het doel ligt er vlak buiten tegenaan.
    for (const [ax, ay, bx, by] of [[160, 160, 400, 160], [400, 160, 400, 400], [400, 400, 160, 400], [160, 400, 160, 160]]) k.muren.push({ ax, ay, bx, by });
    for (let y = 200; y <= 360; y += 8) {
      for (const uit of [18, 20, 24, 27, 30]) {
        expect(k.rooster.kanKomen({ x: 280, y: 280 }, { x: 400 + uit, y })).toBe(false);
        expect(k.rooster.kanKomen({ x: 280, y: 280 }, { x: 400 - uit, y })).toBe(true);
        expect(k.rooster.kanKomen({ x: 520, y: 280 }, { x: 400 + uit, y })).toBe(true);
      }
    }
  });

  test('een smal gat: alleen als er geen gewone weg is, en niet als hij er echt niet door past', () => {
    // Twee huizen naast elkaar over de hele hoogte, met een gat ertussen; links de een, rechts de ander.
    const gat = (breedte: number, extra = false) => {
      const k = kaart(40, 40);
      const midden = 328;
      k.huizen.push(k.huis(0, 300, midden - breedte / 2, 340), k.huis(midden + breedte / 2, 300, extra ? 560 : 640, 340));
      return k.rooster.zoek({ x: 320, y: 200 }, { x: 320, y: 440 });
    };
    // Ruim: gewoon erdoor.
    expect(gat(64)?.krap).toBe(false);
    // Net breed genoeg voor een mens (20): een krappe route.
    expect(gat(24)?.krap).toBe(true);
    // Te smal: geen weg.
    expect(gat(14)).toBeNull();
    // Is er ook een gewone weg eromheen, dan gaat hij daar langs.
    const om = gat(24, true);
    expect(om?.krap).toBe(false);
    expect(Math.max(...om!.punten.map((p) => p.x))).toBeGreaterThan(560);
  });

  test('staat hij zelf in een smalle hoek, dan loopt hij er netjes uit (niet dwars door het gebouw)', () => {
    const k = kaart(40, 40);
    k.huizen.push(k.huis(200, 200, 360, 296), k.huis(200, 324, 360, 420));
    // In het gangetje tussen twee huizen (28 breed), met het doel achter het bovenste huis.
    const van = { x: 280, y: 310 };
    const naar = { x: 280, y: 150 };
    const r = k.rooster.zoek(van, naar);
    expect(r).toBeTruthy();
    let hier = van;
    for (const p of r!.punten) {
      for (let i = 0; i <= 20; i++) {
        const x = hier.x + ((p.x - hier.x) * i) / 20;
        const y = hier.y + ((p.y - hier.y) * i) / 20;
        expect(k.huizen.some((h) => x > h.ax + 2 && x < h.bx - 2 && y > h.ay + 2 && y < h.by - 2)).toBe(false);
      }
      hier = p;
    }
  });

  test('water: dicht, met een krap randje; over een brug kan het wel', () => {
    const k = kaart(30, 30);
    for (let y = 0; y < 30; y++) for (const x of [14, 15, 16]) k.water.add(y * 30 + x);
    k.land.versie++;
    k.rooster.veranderd();
    expect(k.rooster.kanKomen({ x: 100, y: 200 }, { x: 400, y: 200 })).toBe(false);
    expect(k.rooster.vakken[12 * 30 + 13]).toBe(KRAP);
    expect(k.rooster.vakken[12 * 30 + 15]).toBe(DICHT);
    const brug = (_x: number, y: number) => y > 176 && y < 240;
    const hard = k.land.hard;
    k.land.opBrug = brug as () => boolean;
    k.land.hard = (x, y) => hard(x, y) && !brug(x, y);
    k.land.versie++;
    k.rooster.veranderd();
    const r = k.rooster.zoek({ x: 100, y: 60 }, { x: 400, y: 60 });
    expect(r?.krap).toBe(false);
    expect(r!.punten.some((p) => p.y > 176 && p.y < 240)).toBe(true);
  });

  test('het snelle nummeren van de gebieden klopt met vakje voor vakje aflopen (100 willekeurige kaarten)', () => {
    let zaad = 7;
    const toeval = () => {
      zaad = (zaad * 1103515245 + 12345) % 2147483648;
      return zaad / 2147483648;
    };
    for (let ronde = 0; ronde < 100; ronde++) {
      const breed = 12 + Math.floor(toeval() * 20);
      const hoog = 12 + Math.floor(toeval() * 20);
      const k = kaart(breed, hoog);
      const deel = 0.05 + toeval() * 0.25;
      for (let i = 0; i < breed * hoog; i++) if (toeval() < deel) k.water.add(i);
      k.rooster.bij();
      const nr = gebiedenSimpel(k.rooster.vakken, breed, hoog);
      const vrij: number[] = [];
      for (let i = 0; i < nr.length; i++) if (nr[i] >= 0) vrij.push(i);
      const punt = (i: number) => ({ x: ((i % breed) + 0.5) * CEL, y: (Math.floor(i / breed) + 0.5) * CEL });
      for (let n = 0; n < 40 && vrij.length > 1; n++) {
        const a = vrij[Math.floor(toeval() * vrij.length)];
        const b = vrij[Math.floor(toeval() * vrij.length)];
        const r = k.rooster.zoek(punt(a), punt(b));
        // Hetzelfde gebied: een gewone route. Een ander gebied: hooguit nog een krappe.
        if (nr[a] === nr[b]) expect(r?.krap).toBe(false);
        else expect(r === null || r.krap).toBe(true);
        expect(k.rooster.kanKomen(punt(a), punt(b))).toBe(r !== null);
      }
    }
  });
});
