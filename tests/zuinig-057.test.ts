// Warmte en batterij (0.57.0, deel A): op de iPhone werd de telefoon heet en liep de batterij snel leeg. Deze tests bewaken:
// - bomen liggen altijd in dezelfde volgorde over elkaar, waar de camera ook is (ze leken te schuiven);
// - de kaart ligt op hele beeldpunten;
// - "Batterij sparen": standaard aan op een telefoon, 30 beelden en minder scherp, en onthouden;
// - 30 beelden per seconde speelt precies hetzelfde spel, ook op 2x snelheid;
// - alles van de grond ligt op één vel, en het daglicht en het warmtebudget kloppen.
// (Hoeveel de grafische chip echt doet, meet `npm run telefoon`: in deze tests is er geen grafische chip.)
import Phaser from 'phaser';
import { afterEach, describe, expect, it } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { SCHERM_VERANDERD, scherm } from '../src/scherm';
import { beeldenNu, beginStand, scherpteNu, spaartBatterij, zetBatterijSparen } from '../src/systemen/batterij';
import { metDaglicht } from '../src/uiterlijk/daglicht';
import { grondvelVan, ligtBinnen, raaktVlak, zichtVan } from '../src/uiterlijk/grondvel';
import { matrixVan, naarHeel } from '../src/uiterlijk/heleBeeldpunten';
import { volgScherpte } from '../src/uiterlijk/scherpte';
import { teksten } from '../src/teksten/taal';
import { startSpel, type TestSpel } from './spel';

let t: TestSpel | null = null;
afterEach(() => {
  t?.game.destroy(true);
  t = null;
  zetBatterijSparen(false);
});

describe('bomen staan vast (0.57.0)', () => {
  it('twee kruinen over elkaar wisselen nooit, hoe de camera ook loopt', async () => {
    t = await startSpel();
    const s = t.binnen;
    const bomen = s.bos.bomen as { nr: number; x: number; y: number; beeld: Phaser.GameObjects.Image | null }[];
    // Midden in een bos: de boom met de meeste buren.
    const buren = (b: { x: number; y: number }) => bomen.filter((q) => Math.hypot(q.x - b.x, q.y - b.y) < 300).length;
    const midden = bomen.filter((_, i) => i % 40 === 0).reduce((a, b) => (buren(b) > buren(a) ? b : a));
    const camera = s.cameras.main;
    camera.stopFollow();
    /** De volgorde waarin de bomen getekend worden (als nummers), zoals de camera ze nu ziet. */
    const volgorde = (): number[] => {
      camera.preRender();
      s.bos.toon(camera.worldView);
      s.children.depthSort();
      const plek = new Map<unknown, number>(bomen.filter((b) => b.beeld).map((b) => [b.beeld, b.nr]));
      return s.children.list.filter((d: unknown) => plek.has(d)).map((d: unknown) => plek.get(d));
    };
    const boven = new Map<string, number>();
    let paren = 0;
    for (let stap = 0; stap < 60; stap++) {
      camera.centerOn(midden.x + Math.cos(stap / 7) * 260, midden.y + Math.sin(stap / 5) * 260);
      const nu = volgorde();
      expect(nu.length).toBeGreaterThan(20);
      // Wie boven wie ligt, is voor elk paar altijd hetzelfde.
      for (let i = 0; i + 1 < nu.length; i++) {
        const [a, b] = [Math.min(nu[i], nu[i + 1]), Math.max(nu[i], nu[i + 1])];
        const sleutel = `${a}-${b}`;
        const was = boven.get(sleutel);
        if (was === undefined) boven.set(sleutel, nu[i + 1]);
        else {
          paren++;
          expect(nu[i + 1]).toBe(was);
        }
      }
    }
    expect(paren).toBeGreaterThan(500);
  });

  it('een boom die in beeld blijft, houdt zijn eigen plaatje', async () => {
    t = await startSpel();
    const s = t.binnen;
    const bomen = s.bos.bomen as { beeld: Phaser.GameObjects.Image | null }[];
    const camera = s.cameras.main;
    camera.stopFollow();
    const kijk = (dx: number) => {
      camera.centerOn(s.vuur.x + 900 + dx, s.vuur.y);
      camera.preRender();
      s.bos.toon(camera.worldView);
      return new Map(bomen.map((b, i) => [i, b.beeld]));
    };
    const eerst = kijk(0);
    const daarna = kijk(80);
    let gebleven = 0;
    for (const [i, beeld] of eerst) {
      if (!beeld || !daarna.get(i)) continue;
      expect(daarna.get(i)).toBe(beeld);
      gebleven++;
    }
    expect(gebleven).toBeGreaterThan(10);
  });

  it('de kaart ligt op hele beeldpunten, waar de camera ook staat; de camera zelf verschuift niet', async () => {
    for (const plek of [0, 0.2, 0.5, 0.8, -3.7, 128.49]) {
      const af = naarHeel(plek);
      expect(Math.abs(af)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(plek + af - Math.round(plek + af))).toBeLessThan(1e-9);
    }
    t = await startSpel();
    const camera = t.binnen.cameras.main as Phaser.Cameras.Scene2D.Camera & { preRender(): void };
    camera.stopFollow();
    for (let i = 0; i < 40; i++) {
      const x = 2000 + i * 13.37;
      const y = 2500 - i * 7.77;
      camera.setZoom(0.75 + (i % 5) * 0.11).setScroll(x, y);
      camera.preRender();
      const m = matrixVan(camera);
      const oorsprong = [m.e - camera.scrollX * m.a, m.f - camera.scrollY * m.d];
      // (Phaser bewaart deze getallen minder precies: tot op een duizendste.)
      for (const p of oorsprong) expect(Math.abs(p - Math.round(p))).toBeLessThan(1e-3);
      expect(camera.scrollX).toBeCloseTo(x, 6);
      expect(camera.scrollY).toBeCloseTo(y, 6);
    }
  });
});

describe('Batterij sparen (0.57.0)', () => {
  it('op een telefoon standaard aan, op een computer uit; de keuze van de speler gaat voor', () => {
    expect(beginStand(null, true)).toBe(true);
    expect(beginStand(null, false)).toBe(false);
    expect(beginStand('uit', true)).toBe(false);
    expect(beginStand('aan', false)).toBe(true);
  });

  it('aan: 30 beelden en minder scherp; uit: 60 en scherper; en het wordt onthouden', () => {
    zetBatterijSparen(true);
    expect(spaartBatterij()).toBe(true);
    expect(beeldenNu()).toBe(30);
    expect(scherpteNu()).toBe(2);
    expect(localStorage.getItem('laatste-kamp.batterij')).toBe('aan');
    zetBatterijSparen(false);
    expect(beeldenNu()).toBe(60);
    expect(scherpteNu()).toBeGreaterThan(2);
    expect(localStorage.getItem('laatste-kamp.batterij')).toBe('uit');
  });

  it('de knop op het pauzebord zet hem om, en alle knoppen passen op het bord', async () => {
    t = await startSpel();
    const hud = t.hud as any;
    hud.pauzeer();
    const bord = hud.pauzeBord as Phaser.GameObjects.Container;
    const knoppen = bord.list.filter((d): d is Phaser.GameObjects.Container => d instanceof Phaser.GameObjects.Container);
    const tekstVan = (k: Phaser.GameObjects.Container) => (k.list[1] as Phaser.GameObjects.Text)?.text;
    const knop = knoppen.find((k) => tekstVan(k) === teksten.batterijUit)!;
    expect(knop).toBeDefined();
    const tik = () => {
      knop.emit(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN);
      knop.emit(Phaser.Input.Events.GAMEOBJECT_POINTER_UP);
    };
    tik();
    expect(spaartBatterij()).toBe(true);
    expect(tekstVan(knop)).toBe(teksten.batterijAan);
    tik();
    expect(spaartBatterij()).toBe(false);
    expect(tekstVan(knop)).toBe(teksten.batterijUit);
    // Geen twee knoppen over elkaar, en allemaal op het bord.
    // (Alleen wat je kunt aantikken: het bord zelf telt niet mee.)
    const rij = knoppen.filter((k) => k.visible && k.input && typeof tekstVan(k) === 'string').sort((a, b) => a.y - b.y);
    expect(rij.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < rij.length; i++) expect(rij[i].y - rij[i - 1].y).toBeGreaterThanOrEqual(44);
    expect(rij[0].y - 24).toBeGreaterThan(-313);
    expect(rij[rij.length - 1].y + 22).toBeLessThan(280);
  });

  it('gaat de scherpte omhoog, dan worden teksten en icoontjes ook scherper', async () => {
    t = await startSpel();
    volgScherpte(t.game);
    const hud = t.hud as any;
    const tekst = hud.pauzeBord.list.find((d: any) => d instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text;
    const icoontje = hud.add.image(0, 0, 'icoon-hout-40') as Phaser.GameObjects.Image;
    hud.textures.createCanvas('icoon-hout-20', 20, 20);
    icoontje.setTexture('icoon-hout-20').setDisplaySize(20, 20);
    const was = tekst.style.resolution;
    t.game.events.emit(SCHERM_VERANDERD, 1.5);
    expect(tekst.style.resolution).toBeCloseTo(was * 1.5, 5);
    expect(icoontje.texture.key).toBe('icoon-hout-30');
    expect(icoontje.displayWidth).toBeCloseTo(20, 5);
    t.game.events.emit(SCHERM_VERANDERD, 1 / 1.5);
    expect(tekst.style.resolution).toBeCloseTo(was, 5);
    // Alleen een andere maat (de telefoon draait): dan verandert er niets aan de teksten.
    t.game.events.emit(SCHERM_VERANDERD);
    expect(tekst.style.resolution).toBeCloseTo(was, 5);
    expect(scherm.scherpte).toBeGreaterThan(0);
  });
});

describe('30 beelden per seconde speelt hetzelfde spel (0.57.0)', () => {
  it('geen stap van de spelregels is ooit te lang, en samen duren ze precies zo lang als het beeld', async () => {
    t = await startSpel();
    const s = t.binnen;
    const stappen: number[] = [];
    const echt = s.speelStap;
    s.speelStap = function (dt: number, klok: number) {
      stappen.push(dt);
      return echt.call(this, dt, klok);
    };
    const { stapSeconden, maxStappen } = instellingen.zuinig;
    for (const [beeldMs, schaal, hoeveel] of [[1000 / 60, 1, 1], [1000 / 60, 2, 1], [1000 / 30, 1, 1], [1000 / 30, 2, 2], [50, 2, 2]]) {
      stappen.length = 0;
      s.tijdSchaal = schaal;
      s.update(0, beeldMs);
      expect(stappen.length).toBe(hoeveel);
      expect(stappen.length).toBeLessThanOrEqual(maxStappen);
      for (const dt of stappen) expect(dt).toBeLessThanOrEqual(stapSeconden * 1.01);
      expect(stappen.reduce((a, b) => a + b, 0)).toBeCloseTo((beeldMs / 1000) * schaal, 6);
    }
    // Een lange hapering telt hooguit als 1/20 seconde.
    stappen.length = 0;
    s.tijdSchaal = 1;
    s.update(0, 900);
    expect(stappen.reduce((a, b) => a + b, 0)).toBeCloseTo(0.05, 6);
  });

  it('de camera loopt bij 30 beelden even snel mee als bij 60', async () => {
    t = await startSpel();
    const s = t.binnen;
    const na = (beelden: number): number => {
      const camera = s.cameras.main as Phaser.Cameras.Scene2D.Camera & { lerp: Phaser.Math.Vector2 };
      s.stuurCamera(1 / beelden);
      // Wat er na een halve seconde van de achterstand over is.
      return Math.pow(1 - camera.lerp.x, beelden / 2);
    };
    expect(na(30)).toBeCloseTo(na(60), 6);
    s.stuurCamera(1 / 60);
    expect(s.cameras.main.lerp.x).toBeCloseTo(instellingen.camera.naIjlen, 6);
  });
});

describe('zuinig tekenen (0.57.0)', () => {
  it('gras, waas, plukjes, geschilderde stukken en struiken liggen op het grondvel, onderste eerst', async () => {
    t = await startSpel();
    const s = t.binnen;
    const vel = grondvelVan(s) as any;
    expect(s.children.list.includes(vel)).toBe(true);
    expect(vel.depth).toBe(0);
    const dingen = vel.dingen as Phaser.GameObjects.Image[];
    expect(dingen.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < dingen.length; i++) expect(dingen[i].depth).toBeGreaterThanOrEqual(dingen[i - 1].depth);
    // Niets ervan staat ook nog los in de scène: dan zou het twee keer getekend worden.
    const los = new Set(s.children.list);
    for (const ding of dingen) expect(los.has(ding)).toBe(false);
    // Er ligt verder niets over het hele scherm dat elk beeld opnieuw getekend moet worden.
    expect(s.children.list.filter((d: any) => d.type === 'TileSprite')).toEqual([]);
  });

  it('wanneer er een nieuw grondvel nodig is', async () => {
    const vel = { x: 0, y: 0, right: 100, bottom: 100 };
    expect(ligtBinnen({ x: 10, y: 10, right: 90, bottom: 90 }, vel)).toBe(true);
    expect(ligtBinnen({ x: 10, y: 10, right: 101, bottom: 90 }, vel)).toBe(false);
    expect(raaktVlak({ x: 90, y: 90, right: 200, bottom: 200 }, vel)).toBe(true);
    expect(raaktVlak({ x: 100, y: 0, right: 200, bottom: 100 }, vel)).toBe(false);
    // Wat de camera ziet, ook vlak nadat de zoom veranderd is.
    t = await startSpel();
    const camera = t.binnen.cameras.main as Phaser.Cameras.Scene2D.Camera & { preRender(): void };
    camera.stopFollow();
    camera.setZoom(0.8).setScroll(1800, 2100);
    camera.preRender();
    const zicht = zichtVan(camera);
    // (Phaser rondt zijn eigen vlak af op hele punten.)
    expect(Math.abs(zicht.x - camera.worldView.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(zicht.y - camera.worldView.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(zicht.right - camera.worldView.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(zicht.bottom - camera.worldView.bottom)).toBeLessThanOrEqual(1);
  });

  it('het daglicht past in het tekenprogramma van deze Phaser', () => {
    const bronnen = Phaser.Renderer.WebGL.Shaders as unknown as Record<string, string> | undefined;
    const bron = bronnen?.MobileFrag ?? 'varying vec2 outTexCoord;\nvoid main ()\n{\n    vec4 color = vec4(1.0);\n    gl_FragColor = color;\n}';
    const nieuw = metDaglicht(bron);
    expect(nieuw).not.toBeNull();
    expect(nieuw).toContain('uniform vec3 uDaglicht;');
    expect(nieuw).toContain('color.rgb + uDaglicht * color.a');
    // Twee keer geeft hetzelfde, en een onbekend programma laten we met rust.
    expect(metDaglicht(nieuw!)).toBe(nieuw);
    expect(metDaglicht('void main() {}')).toBeNull();
  });

  it('het warmtebudget: beeldpunten x lagen x beelden per seconde, en ver onder wat het was', () => {
    const { warmte, zuinig, scherm: s } = instellingen;
    const punten = 390 * s.spaarScherpte * (844 * s.spaarScherpte);
    for (const deel of [warmte.dag, warmte.nacht]) {
      const uitLagen = (deel.lagen * punten * zuinig.spaarBeelden) / 1e6;
      expect(Math.abs(uitLagen - deel.miljoenPunten)).toBeLessThan(3);
      // (0.56.0: ruim 1000 miljoen beeldpunten per seconde.)
      expect(deel.miljoenPunten).toBeLessThan(200);
      expect(deel.rekenMs).toBeLessThan(400);
    }
    expect(warmte.nacht.lagen).toBeGreaterThan(warmte.dag.lagen);
  });
});
