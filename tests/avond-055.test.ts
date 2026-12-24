// Deel B van versie 0.55.0, drie kleinere dingen:
// - Bewakers vullen tussen 18:00 en 22:00 de munitiekisten bij uit de wapenkamer, voordat ze naar hun post gaan.
// - Het bordje van de handelaar staat altijd in de taal die nu gekozen is.
// - De cirkel van een uitkijktoren is één plaatje (één keer getekend), en ruimt zichzelf op.
import Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed } from '../src/systemen/bewaren';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const mk = instellingen.munitiekist;
const vakje = instellingen.kaart.vakjeGrootte;

/** Alle teksten in een ding (ook in containers erin). */
function teksten(d: Ding): string {
  if (!d) return '';
  if (typeof d.text === 'string') return d.text;
  return (d.list ?? []).map(teksten).join(' | ');
}

/** Een lege munitiekist (af) op (dx, dy) van het vuur, met een los stuk muur erachter. */
function kistOp(s: Ding, dx: number, dy: number): Ding {
  const { x, y } = { x: s.vuur.x + dx, y: s.vuur.y + dy };
  s.bouw.directBouwen = true;
  const stukken = s.bouw.plaatsMuren(s.bouw.muurUitSpoor([{ x: x - 90, y: y + 45 }, { x: x + 90, y: y + 45 }], 0));
  const kist = s.bouw.plaatsMunitiekist(x / vakje, y / vakje, 0);
  s.bouw.directBouwen = false;
  expect(stukken.length).toBeGreaterThan(0);
  expect(kist?.af).toBe(true);
  expect(kist.inhoud).toBe(0);
  return kist;
}

/** Dag 4 met een wapenkamer vol kogels en een bewaker in een barak; de ander in de tent heeft geen taak. */
async function kamp(): Promise<{ t: TestSpel; s: Ding; o: Ding; wk: Ding; totaal: () => number }> {
  const t = await startSpel();
  t.dag(4);
  t.spel.overlevendenErbij();
  const s = t.binnen;
  s.zombies.ruimOp();
  const v = s.vuur;
  const wk = s.bouw.testGebouw('wapenkamer', { x: v.x - 300, y: v.y + 60 });
  s.bouw.legInWapenkamers('kogels', 80, undefined, wk, true);
  s.bouw.legInWapenkamers('pistolen', 1, undefined, wk, true);
  const barak = s.bouw.testGebouw('barak', { x: v.x + 300, y: v.y - 60 });
  const o = s.overlevenden.lijst.find((x: Ding) => x.stand !== 'wacht');
  expect(s.overlevenden.stelAan(o, barak, true)).toBe(true);
  expect(s.overlevenden.baan(o)).toBe('bewaker');
  t.stap(5);
  const mensen = () => s.overlevenden.lijst.reduce((n: number, x: Ding) => n + x.kistKogels, 0);
  const inKisten = () => s.bouw.kisten.reduce((n: number, k: Ding) => n + k.inhoud, 0);
  return { t, s, o, wk, totaal: () => wk.inhoud + mensen() + inKisten() };
}

describe("0.55.0: een bewaker vult 's avonds de munitiekisten", () => {
  it('overdag niet; vanaf 18:00 na het eten, de dichtstbijzijnde eerst; daarna gaat hij zitten, en om 22:00 naar zijn post', async () => {
    const { t, s, o, wk, totaal } = await kamp();
    const kisten = [kistOp(s, -260, 330), kistOp(s, 260, 330)];
    const alles = totaal();
    // Overdag slaapt hij: er gebeurt niets.
    t.stap(60 * 8);
    expect(o.slaapt).toBe(true);
    expect(kisten.map((k) => k.inhoud)).toEqual([0, 0]);
    s.proviand.leg(10);
    s.naarAvond();
    t.stap(2);
    expect(o.taak).toBe('avond');
    // Hij eet eerst, en gaat dan pas kogels halen: voor de kist die dan het dichtst bij hem is.
    for (let i = 0; i < 60 * 20 && !o.werk; i++) t.stap(1);
    expect(o.werk?.soort).toBe('kogelsHalen');
    expect(o.wilEten).toBe(false);
    const ver = (k: Ding) => Math.hypot(k.x - o.x, k.y - o.y);
    expect(ver(o.werk.kist)).toBe(Math.min(...kisten.map(ver)));
    const eerste = o.werk.kist;
    for (let i = 0; i < 60 * 30 && eerste.inhoud === 0; i++) t.stap(1);
    expect(eerste.inhoud).toBe(mk.max);
    expect(totaal()).toBe(alles);
    // Dan de andere, en als alles vol is gaat hij bij het vuur zitten.
    for (let i = 0; i < 60 * 40 && (o.werk || !o.zit || o.stand !== 'thuis'); i++) t.stap(1);
    expect(kisten.map((k) => k.inhoud)).toEqual([mk.max, mk.max]);
    expect(wk.inhoud).toBe(alles - 2 * mk.max);
    expect(s.isAvond).toBe(true);
    expect(o.zit).toBeTruthy();
    expect(o.kistKogels).toBe(0);
    // Om 22:00 naar zijn post.
    s.startNacht();
    t.stap(5);
    expect(['post', 'vuur', 'kogels']).toContain(o.taak);
    expect(o.werk).toBeNull();
  });

  it('is het 22:00 terwijl hij nog kogels draagt, dan gaan die terug naar de wapenkamer', async () => {
    const { t, s, o, wk, totaal } = await kamp();
    const kist = kistOp(s, 260, 330);
    const alles = totaal();
    s.naarAvond();
    for (let i = 0; i < 60 * 30 && o.kistKogels === 0; i++) t.stap(1);
    expect(o.kistKogels).toBe(mk.max);
    s.startNacht();
    expect(o.kistKogels).toBe(0);
    expect(o.kogelKist).toBeNull();
    expect(kist.inhoud).toBe(0);
    expect(wk.inhoud).toBe(alles);
  });

  it('kan hij niet bij de kist komen, of is de wapenkamer leeg, dan gaat hij gewoon zitten', async () => {
    const { t, s, o, wk } = await kamp();
    // Een dichte ring van muren (geen poort), op een plek waar hij helemaal past, met de kist erin.
    const ring = (dx: number, dy: number) =>
      s.bouw.muurUitSpoor(Array.from({ length: 41 }, (_, i) => ({ x: s.vuur.x + dx + Math.cos((i * Math.PI) / 20) * 170, y: s.vuur.y + dy + Math.sin((i * Math.PI) / 20) * 170 })), 0);
    const plekken = Array.from({ length: 48 }, (_, i) => [Math.cos(i / 2.5) * (380 + i * 6), Math.sin(i / 2.5) * (380 + i * 6)]);
    const [dx, dy] = plekken.find(([x, y]) => s.bouw.kanMuren(ring(x, y)).every(Boolean)) as number[];
    s.bouw.directBouwen = true;
    s.bouw.plaatsMuren(ring(dx, dy));
    s.bouw.directBouwen = false;
    const kist = kistOp(s, dx, dy);
    t.stap(5);
    expect(s.muurloop.rooster.kanKomen(o, kist)).toBe(false);
    const vol = wk.inhoud;
    s.naarAvond();
    for (let i = 0; i < 60 * 25; i++) {
      t.stap(1);
      expect(o.kistKogels).toBe(0);
    }
    expect(o.werk).toBeNull();
    expect(o.stand).toBe('thuis');
    expect(o.zit).toBeTruthy();
    expect(wk.inhoud).toBe(vol);
    // Een lege wapenkamer, met een kist waar hij wel bij kan.
    s.bouw.neemUitWapenkamers('kogels', 1000);
    kistOp(s, -260, 330);
    t.stap(60 * 3);
    expect(o.werk).toBeNull();
  });

  it("opslaan midden op de avond: na het laden maakt hij het af", async () => {
    const { t, s, o, totaal } = await kamp();
    kistOp(s, 260, 330);
    const alles = totaal();
    s.naarAvond();
    for (let i = 0; i < 60 * 30 && o.kistKogels === 0; i++) t.stap(1);
    expect(o.kistKogels).toBeGreaterThan(0);
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    expect(g.soort).toBe('goed');
    if (g.soort === 'goed') (t2.hud as Ding).verderSpelen(g.data);
    const s2 = t2.binnen;
    const o2 = s2.overlevenden.lijst.find((x: Ding) => x.naam === o.naam);
    expect(o2.kistKogels).toBe(o.kistKogels);
    const kist = s2.bouw.kisten[0];
    for (let i = 0; i < 60 * 30 && kist.inhoud === 0; i++) t2.stap(1);
    expect(kist.inhoud).toBe(mk.max);
    expect(o2.kistKogels).toBe(0);
    expect(s2.bouw.wapenkamers[0].inhoud + kist.inhoud).toBe(alles);
  });
});

describe('0.55.0: het bordje van de handelaar wisselt mee van taal', () => {
  it('staat hij er met zijn bordje, dan komt de tekst meteen in de nieuwe taal; zonder bordje gebeurt er niets', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const hud = t.hud as Ding;
    const h = s.handelaar;
    s.springNaarDag(3);
    hud.wisselTaal();
    hud.wisselTaal();
    expect(h['bordje']).toBeNull();
    s.dagKlok = instellingen.handelaar.komtSeconden + 1;
    for (let i = 0; i < 60 * 30 && h.fase !== 'staat'; i++) t.stap(1);
    expect(h.fase).toBe('staat');
    const plek = { x: h['bordje'].x, y: h['bordje'].y };
    expect(teksten(h['bordje'])).toContain(nl.handelaar.bordje);
    const oud = h['bordje'];
    hud.wisselTaal();
    expect(teksten(h['bordje'])).toContain(en.handelaar.bordje);
    expect({ x: h['bordje'].x, y: h['bordje'].y }).toEqual(plek);
    // Het oude bordje is weg (er staat er één).
    expect(oud.scene).toBeUndefined();
    hud.wisselTaal();
    expect(teksten(h['bordje'])).toContain(nl.handelaar.bordje);
  });
});

describe('0.55.0: de cirkel van de uitkijktoren', () => {
  it('is één plaatje (een kwart, vier keer gespiegeld); een nieuwe tik vervangt het, en daarna ruimt het zichzelf op', async () => {
    const u = instellingen.uitkijktoren;
    const tonen = u.zichtTonen;
    const t = await startSpel();
    const s = t.binnen;
    const plekken = [{ x: s.vuur.x + 200, y: s.vuur.y }, { x: s.vuur.x - 300, y: s.vuur.y + 100 }];
    s.toonZicht(plekken[0]);
    const een = s.zichtCirkel;
    const kwarten = [...een.list] as Phaser.GameObjects.Image[];
    expect(kwarten.length).toBe(4);
    expect(kwarten.every((k) => k instanceof Phaser.GameObjects.Image)).toBe(true);
    expect(new Set(kwarten.map((k) => k.texture.key)).size).toBe(1);
    const naam = kwarten[0].texture.key;
    expect(kwarten[0].texture.getSourceImage().width).toBe(u.zichtPlaatje);
    // Zo groot als het zicht, met de toren in het midden.
    const straal = s.bouw.zichtVan(plekken[0]);
    expect({ x: een.x, y: een.y }).toEqual(plekken[0]);
    expect(Math.min(...kwarten.map((k) => k.x))).toBeLessThanOrEqual(-straal);
    expect(Math.max(...kwarten.map((k) => k.x + k.displayWidth))).toBeGreaterThanOrEqual(straal);
    expect(kwarten[0].displayWidth - straal).toBeLessThan(12);
    // Een tweede tik: het eerste plaatje is helemaal weg.
    u.zichtTonen = 0.1;
    try {
      s.toonZicht(plekken[1]);
    } finally {
      u.zichtTonen = tonen;
    }
    const twee = s.zichtCirkel;
    expect(twee).not.toBe(een);
    expect(een.scene).toBeUndefined();
    expect(s.textures.exists(naam)).toBe(false);
    // Vervagen gaat op de echte klok: wachten tot het weg is.
    const naam2 = twee.list[0].texture.key;
    for (let i = 0; i < 400 && s.zichtCirkel; i++) {
      await new Promise((klaar) => setTimeout(klaar, 20));
      t.stap(1);
    }
    expect(s.zichtCirkel).toBeNull();
    expect(s.textures.exists(naam2)).toBe(false);
  });
});
