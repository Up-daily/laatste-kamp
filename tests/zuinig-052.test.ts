// Extra deel D van versie 0.52.0: zuiniger 's nachts (zelfde beeld, minder werk).
// - Zombies ver buiten beeld worden maar om het beeld bijgewerkt, met de tijd van twee beelden: ze komen even ver.
// - Een zombie is één plaatje (geen houder met delen); het oplichten bij een treffer is een los rondje dat meegaat.
// - Zombies liggen per soort in een eigen laagje, en rotsen per plaatje: dan worden ze per plaatje na elkaar getekend.
// - Geen Graphics met ronde hoeken of cirkels meer die elk beeld opnieuw worden uitgerekend (het knopje bij de voorraden,
//   de gloed en de duim van de tutorial, het verdeelbordje): het zijn vaste plaatjes.
import Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ZOMBIE_FIJN } from '../src/uiterlijk/zombieVerf';
import { VERTEL_SECONDEN } from '../src/systemen/tutorial';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

// Elke Graphics die een boog tekent (ronde hoeken, cirkels) krijgt een merkje; clear() haalt het weer weg.
const proto = Phaser.GameObjects.Graphics.prototype as Ding;
const oudArc = proto.arc;
const oudClear = proto.clear;
proto.arc = function (this: Ding, ...a: unknown[]) {
  this.__rond = true;
  return oudArc.apply(this, a);
};
proto.clear = function (this: Ding, ...a: unknown[]) {
  this.__rond = false;
  return oudClear.apply(this, a);
};

/** Alle zichtbare Graphics met een boog erin, in een scène (ook in houders); per stuk waar het staat (voor de melding). */
function rondeGraphics(lijst: Ding[], uit: string[] = [], pad = ''): string[] {
  for (const o of lijst) {
    if (!o.visible || o.alpha === 0) continue;
    const hier = `${pad}${o.type}@${Math.round(o.x)},${Math.round(o.y)}/d${o.depth}`;
    if (o.type === 'Graphics' && o.__rond) uit.push(hier);
    if (o.list) rondeGraphics(o.list, uit, hier + ' > ');
  }
  return uit;
}

/** Eén zombie van deze soort, op (x, y), met veel leven (hij gaat niet dood). */
function zombie(s: Ding, soort: string, x: number, y: number): Ding {
  const deel = { ...(s.zombies.golfDelen[0] ?? { leven: 1, snelheid: 40, munten: 1 }), soort, leven: 1e6 };
  const z = s.zombies.laatVerschijnen(1000, undefined, false, -1, deel);
  z.x = x;
  z.y = y;
  z.voortgang.x = x;
  z.voortgang.y = y;
  return z;
}

/** Alle zombies weg (slapen). */
function geenZombies(s: Ding): void {
  for (const z of s.zombies.lijst) if (z.actief) z.slaap();
}

/** Een plek ver buiten beeld, recht boven het vuur (daar is open land in de testkaart, anders iets opzij). */
function verWeg(s: Ding): { x: number; y: number } {
  const zicht = s.cameras.main.worldView;
  const ver = instellingen.zombies.verBuitenBeeld;
  return { x: s.vuur.x, y: Math.max(40, zicht.y - ver - 400) };
}

describe('zuiniger in de nacht (0.52.0)', () => {
  it('een zombie ver buiten beeld wordt om het beeld bijgewerkt, een zombie in beeld elk beeld', async () => {
    const t = await startSpel();
    const s = t.binnen as Ding;
    t.stap(5);
    geenZombies(s);
    const p = verWeg(s);
    const ver = zombie(s, 'loper', p.x, p.y);
    const dichtbij = zombie(s, 'loper', s.held.x + 60, s.held.y);
    const verOver: boolean[] = [];
    const dichtbijOver: boolean[] = [];
    for (let i = 0; i < 20; i++) {
      t.stap(1);
      verOver.push(ver.overgeslagen);
      dichtbijOver.push(dichtbij.overgeslagen);
    }
    // Ver weg: precies om het beeld overgeslagen. Dichtbij: nooit.
    expect(verOver.filter(Boolean).length).toBe(10);
    for (let i = 1; i < verOver.length; i++) expect(verOver[i]).not.toBe(verOver[i - 1]);
    expect(dichtbijOver.some(Boolean)).toBe(false);
  });

  it('een zombie ver buiten beeld komt even ver als wanneer hij elk beeld wordt bijgewerkt', async () => {
    const t = await startSpel();
    const s = t.binnen as Ding;
    t.stap(5);
    geenZombies(s);
    const p = verWeg(s);
    const z = zombie(s, 'loper', p.x, p.y);
    // Eerst klaar met verschijnen (dan loopt hij op volle snelheid).
    const loop = (n: number): number => {
      const x0 = z.x;
      const y0 = z.y;
      t.stap(n);
      return Math.hypot(z.x - x0, z.y - y0);
    };
    const zetTerug = () => {
      z.x = p.x;
      z.y = p.y;
      z.wachtTijd = 0;
      z.routeVak = -1;
      Object.assign(z.voortgang, { x: p.x, y: p.y });
    };
    zetTerug();
    const metOverslaan = loop(60);
    expect(metOverslaan).toBeGreaterThan(10);
    const zombiesInstellingen = instellingen.zombies as Ding;
    const oud = zombiesInstellingen.verBuitenBeeld;
    try {
      zombiesInstellingen.verBuitenBeeld = 1e9;
      zetTerug();
      const elkBeeld = loop(60);
      // Hooguit één beeld verschil (de laatste stap kan nog op inhalen wachten).
      expect(Math.abs(metOverslaan - elkBeeld)).toBeLessThan(z.snelheid / 60 + 0.5);
    } finally {
      zombiesInstellingen.verBuitenBeeld = oud;
    }
  });

  it('een zombie is één plaatje, zo groot als zijn soort; het oplichten gaat met hem mee', async () => {
    const t = await startSpel();
    const s = t.binnen as Ding;
    t.stap(5);
    geenZombies(s);
    const x = s.held.x + 80;
    const y = s.held.y;
    const renner = zombie(s, 'renner', x, y);
    const kolos = zombie(s, 'kolos', x + 60, y);
    t.stap(60);
    for (const z of [renner, kolos]) {
      expect(z.beeld.type).toBe('Image');
      // (Het opduiken is een tween; tweens lopen in de test op de echte klok. Klaar maken.)
      s.tweens.killTweensOf(z.beeld);
      const hoog = z.hoog;
      z.hoog = -1;
      z.zetHoog(hoog);
      // Op vlak land schaal 1 (het plaatje is ZOMBIE_FIJN keer zo fijn geschilderd), op een heuvel iets groter.
      expect([1, instellingen.landschap.heuvelSchaal]).toContain(hoog);
      expect(z.beeld.scaleX * ZOMBIE_FIJN).toBeCloseTo(hoog, 5);
    }
    const maat = instellingen.zombieSoorten;
    expect(kolos.beeld.displayWidth / kolos.hoog / (renner.beeld.displayWidth / renner.hoog)).toBeCloseTo(maat.kolos.maat / maat.renner.maat, 1);
    // Een treffer: het oplichten staat op de zombie en gaat met hem mee.
    renner.raak(0, 0);
    const licht = (renner as Ding).oplicht;
    expect(licht.visible).toBe(true);
    expect(licht.x).toBeCloseTo(renner.x, 0);
    renner.x += 30;
    renner.teken(1 / 60, true, true);
    expect(licht.x).toBeCloseTo(renner.x, 0);
    // Slapen: het oplichten is ook weg.
    renner.slaap();
    expect(licht.visible).toBe(false);
  });

  it('zombies liggen per soort in een eigen laagje (lopers onder, de baas boven), rotsen per plaatje', async () => {
    const t = await startSpel();
    const s = t.binnen as Ding;
    t.stap(5);
    geenZombies(s);
    const soorten = ['loper', 'renner', 'kolos', 'baas'];
    const diepte = soorten.map((soort, i) => zombie(s, soort, s.held.x + 60 * i, s.held.y + 300).beeld.depth);
    for (let i = 1; i < diepte.length; i++) expect(diepte[i]).toBeGreaterThan(diepte[i - 1]);
    // Allemaal tussen de zombies en de kogels; het oplichten boven alle zombies.
    const kogels = s.kogels.lijst?.[0]?.beeld?.depth ?? 18;
    for (const d of diepte) {
      expect(d).toBeGreaterThanOrEqual(15);
      expect(d).toBeLessThan(kogels);
    }
    const z = s.zombies.lijst.find((z: Ding) => z.actief);
    expect(z.oplicht.depth).toBeGreaterThan(Math.max(...diepte));
    // Rotsen: hooguit vier laagjes, één per plaatje.
    const rotsen = s.rotsen.lijst as Ding[];
    expect(rotsen.length).toBeGreaterThan(4);
    expect(new Set(rotsen.map((r) => r.beeld.depth)).size).toBeLessThanOrEqual(4);
    const perPlaatje = new Map<string, Set<number>>();
    for (const r of rotsen) {
      const k = r.beeld.texture.key as string;
      if (!perPlaatje.has(k)) perPlaatje.set(k, new Set());
      perPlaatje.get(k)!.add(r.beeld.depth);
    }
    for (const d of perPlaatje.values()) expect(d.size).toBe(1);
  });

  it('geen Graphics met ronde hoeken of cirkels in beeld, ook niet met de duim en de gloed van de tutorial', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t: TestSpel = await startSpel();
    const s = t.binnen as Ding;
    const h = t.hud as Ding;
    // De titel weg (zoals in de test van de tutorial: tweens lopen in de test op de echte klok).
    h.tweens.killTweensOf([h.titel, h.ondertitel]);
    h.titel.setAlpha(0);
    h.ondertitel.setAlpha(0);
    t.stap(60 * VERTEL_SECONDEN + 30);
    s.extraZombies(40, true);
    t.stap(60);
    // De duim van de tutorial (de stap waarin je moet lopen) staat in beeld.
    expect(s.tutorial.nu?.id).toBe('lopen');
    expect(h.tutDuim.visible).toBe(true);
    expect(rondeGraphics(h.children.list)).toEqual([]);
    expect(rondeGraphics(s.children.list)).toEqual([]);
    // Het knopje bij de voorraden en het verdeelbordje: vaste plaatjes.
    const v = h.voorraden;
    if (v.knopje) expect(v.knopje.list[0].type).toBe('Image');
    expect(v.verdeelBord.list[0].type).toBe('Image');
    // De gloed om een knop: een plaatje in een houder (één, ook als de gloed vaak opnieuw wordt neergezet).
    for (let i = 0; i < 60; i++) {
      s.held.x += 5;
      t.stap(1);
    }
    t.dag(1);
    s.geefBijl();
    t.stap(30);
    expect(s.tutorial.nu?.id).toBe('hakken');
    expect(h.tutRing.visible).toBe(true);
    for (let i = 0; i < 5; i++) t.stap(10);
    expect(h.tutRing.list.length).toBe(1);
    expect(h.tutRing.list[0].type).toBe('Image');
    expect(rondeGraphics(h.children.list)).toEqual([]);
  });
});
