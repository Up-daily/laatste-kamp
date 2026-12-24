// Zuiniger, zonder dat je verschil ziet (sinds 0.56.0, deel C). Deze tests bewaken dat het echt hetzelfde blijft:
// - de snellere rekenregels voor "staat dit gebouw in de weg" geven precies hetzelfde antwoord als de oude (die staan hier);
// - alleen plaatjes die helemaal buiten beeld liggen worden niet getekend, en al het andere gewoon wel.
import { describe, expect, it } from 'vitest';
import Phaser from 'phaser';
import { lokaal, omhulsel, wereld, type Gedraaid } from '../src/systemen/draai';
import { duwUitDeel, duwWegVan, inDeWeg, lijnDoorVlak, omwegOm, type VastDeel } from '../src/systemen/vastVlak';
import { buitenBeeld } from '../src/uiterlijk/inBeeld';
import { startSpel } from './spel';

type Punt = { x: number; y: number };

// ---- De regels zoals ze tot en met 0.55.0 waren ----
function oudLijnDoorVlak(x1: number, y1: number, x2: number, y2: number, links: number, boven: number, rechts: number, onder: number): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - links], [dx, rechts - x1], [-dy, y1 - boven], [dy, onder - y1]]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

function oudOmwegOm(t: VastDeel, p: Punt, doel: Punt, straal: number): Punt | null {
  const marge = straal + 6;
  if (p.x < t.ax - marge - 80 || p.x > t.bx + marge + 80 || p.y < t.ay - marge - 80 || p.y > t.by + marge + 80) return null;
  const d = t.draai;
  const pl = lokaal(p.x, p.y, d);
  const dl = lokaal(doel.x, doel.y, d);
  const links = d.lax - marge;
  const rechts = t.vastLbx + marge;
  const boven = d.lay - marge;
  const onder = d.lby + marge;
  const door = (x1: number, y1: number, x2: number, y2: number) => oudLijnDoorVlak(x1, y1, x2, y2, links + 6, boven + 6, rechts - 6, onder - 6);
  if (!door(pl.x, pl.y, dl.x, dl.y)) return null;
  const hoeken: [number, number][] = [[links, boven], [rechts, boven], [rechts, onder], [links, onder]];
  let beste: Punt | null = null;
  let besteWeg = Infinity;
  hoeken.forEach(([hx, hy], i) => {
    if (Math.hypot(hx - pl.x, hy - pl.y) < 8 || door(pl.x, pl.y, hx, hy)) return;
    let weg = Infinity;
    if (!door(hx, hy, dl.x, dl.y)) weg = Math.hypot(hx - pl.x, hy - pl.y) + Math.hypot(dl.x - hx, dl.y - hy);
    else {
      for (const j of [(i + 1) % 4, (i + 3) % 4]) {
        const [jx, jy] = hoeken[j];
        if (door(jx, jy, dl.x, dl.y)) continue;
        weg = Math.min(weg, Math.hypot(hx - pl.x, hy - pl.y) + Math.hypot(jx - hx, jy - hy) + Math.hypot(dl.x - jx, dl.y - jy));
      }
    }
    if (weg < besteWeg) {
      besteWeg = weg;
      beste = { x: hx, y: hy };
    }
  });
  const b = beste as Punt | null;
  return b ? wereld(b.x, b.y, d) : doel;
}

// ---- Hulpjes ----
const tussen = (a: number, b: number) => a + Math.random() * (b - a);
/** Een gebouw ergens, in een willekeurige hoek (of recht), met een strook vóór de ingang. */
function gebouw(): VastDeel {
  const halfB = tussen(20, 70);
  const halfH = tussen(18, 60);
  const draai: Gedraaid = { cx: tussen(-200, 200), cy: tussen(-200, 200), hoek: Math.random() < 0.3 ? 0 : tussen(0, Math.PI * 2), lax: -halfB, lay: -halfH, lbx: halfB, lby: halfH };
  return { ...omhulsel(draai), draai, vastLbx: halfB - tussen(0, 24) } as VastDeel;
}

describe('0.56.0: dezelfde regels, sneller', () => {
  it('een lijn door een rechthoek: hetzelfde antwoord als vroeger', () => {
    let ja = 0;
    for (let i = 0; i < 20_000; i++) {
      // Hele getallen, zodat rechte lijnen, punten en lijnen precies langs de rand vaak voorkomen.
      const g = () => Math.round(tussen(-12, 12));
      const [x1, y1, x2, y2] = [g(), g(), g(), g()];
      const [links, boven] = [Math.round(tussen(-8, 2)), Math.round(tussen(-8, 2))];
      const [rechts, onder] = [links + Math.round(tussen(0, 9)), boven + Math.round(tussen(0, 9))];
      const oud = oudLijnDoorVlak(x1, y1, x2, y2, links, boven, rechts, onder);
      if (oud) ja++;
      if (lijnDoorVlak(x1, y1, x2, y2, links, boven, rechts, onder) !== oud) throw new Error(`anders: ${[x1, y1, x2, y2, links, boven, rechts, onder].join(', ')}`);
    }
    expect(ja).toBeGreaterThan(2000);
    expect(ja).toBeLessThan(18_000);
  });

  it('om een gebouw heen lopen: precies dezelfde hoek als vroeger', () => {
    let om = 0;
    for (let i = 0; i < 20_000; i++) {
      const t = gebouw();
      const straal = tussen(8, 40);
      // Dichtbij (soms erin, soms op een hoek), met het doel dichtbij of ver weg.
      const p = Math.random() < 0.15 ? wereld(t.draai.lax - straal - 6, t.draai.lay - straal - 6, t.draai) : { x: t.draai.cx + tussen(-190, 190), y: t.draai.cy + tussen(-190, 190) };
      const ver = Math.random() < 0.5 ? 120 : 900;
      const doel = { x: t.draai.cx + tussen(-ver, ver), y: t.draai.cy + tussen(-ver, ver) };
      const oud = oudOmwegOm(t, p, doel, straal);
      const nieuw = omwegOm(t, p, doel, straal);
      expect(inDeWeg(t, p, doel, straal)).toBe(oud !== null);
      if (oud === null || nieuw === null) expect(nieuw).toBe(oud);
      else {
        om++;
        expect(nieuw.x).toBe(oud.x);
        expect(nieuw.y).toBe(oud.y);
      }
    }
    expect(om).toBeGreaterThan(2000);
  });

  it('uit een rij gebouwen geduwd worden: hetzelfde als één voor één', () => {
    let geduwd = 0;
    for (let i = 0; i < 4000; i++) {
      const rij = [gebouw(), gebouw(), gebouw(), gebouw()];
      const p = { x: tussen(-260, 260), y: tussen(-260, 260) };
      const q = { ...p };
      const straal = tussen(8, 30);
      for (const t of rij) if (duwUitDeel(t, q, straal)) geduwd++;
      duwWegVan(rij, p, straal);
      expect(p).toEqual(q);
    }
    expect(geduwd).toBeGreaterThan(500);
  });
});

describe('0.56.0: alleen tekenen wat in beeld is', () => {
  it('een plaatje dat (deels) in beeld is telt altijd mee, ook gedraaid, geschaald of met een ander ankerpunt', async () => {
    const t = await startSpel();
    const beeld = t.spel.add.image(0, 0, 'vormen-boom');
    const { realWidth: b, realHeight: h } = beeld.frame;
    const vlak = new Phaser.Geom.Rectangle(-150, -260, 300, 520);
    let erin = 0;
    let weg = 0;
    for (let i = 0; i < 4000; i++) {
      beeld.setPosition(tussen(-900, 900), tussen(-1100, 1100)).setRotation(tussen(0, 7)).setScale(tussen(0.1, 1), tussen(0.1, 1)).setOrigin(Math.random(), Math.random());
      const uit = buitenBeeld(beeld, vlak);
      if (uit) weg++;
      // Een raster van punten op het plaatje: ligt er een in beeld, dan moet het getekend worden.
      const c = Math.cos(beeld.rotation);
      const s = Math.sin(beeld.rotation);
      for (let q = 0; q < 36; q++) {
        const lx = ((q % 6) / 5) * b * beeld.scaleX - beeld.displayOriginX * beeld.scaleX;
        const ly = (Math.floor(q / 6) / 5) * h * beeld.scaleY - beeld.displayOriginY * beeld.scaleY;
        if (vlak.contains(beeld.x + lx * c - ly * s, beeld.y + lx * s + ly * c)) {
          erin++;
          expect(uit).toBe(false);
          break;
        }
      }
    }
    // Het moet ook echt iets schelen: wat ver weg is, valt af.
    expect(erin).toBeGreaterThan(300);
    expect(weg).toBeGreaterThan(1000);
    // Een plaatje dat vaststaat op het scherm (schuift niet mee met de kaart) slaan we nooit over.
    beeld.setPosition(5000, 5000).setScale(1);
    expect(buitenBeeld(beeld, vlak)).toBe(true);
    expect(buitenBeeld(beeld.setScrollFactor(0), vlak)).toBe(false);
    t.game.destroy(true);
  });

  it('in het echte spel vallen alleen plaatjes ver buiten beeld af, in dezelfde volgorde', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    s.ommuringRondVuur();
    s.fakkelsErbij();
    t.stap(10);
    const camera = s.cameras.main;
    for (const [dx, dy] of [[0, 0], [700, 300], [-1200, 1500]]) {
      camera.stopFollow();
      camera.centerOn(s.vuur.x + dx, s.vuur.y + dy);
      camera.preRender();
      const alles = s.children.list.filter((d: Phaser.GameObjects.GameObject) => d.willRender(camera));
      const getekend = [...s.cameras.getVisibleChildren(s.children.list, camera)];
      const zien = new Set(getekend);
      const over = alles.filter((d: Phaser.GameObjects.GameObject) => !zien.has(d));
      expect(getekend).toEqual(alles.filter((d: Phaser.GameObjects.GameObject) => zien.has(d)));
      expect(over.length).toBeGreaterThan(20);
      const v = camera.worldView;
      for (const d of over) {
        expect(d.type).toBe('Image');
        const g = d.getBounds();
        expect(g.right < v.x || g.x > v.right || g.bottom < v.y || g.y > v.bottom).toBe(true);
      }
    }
    t.game.destroy(true);
  });
});
