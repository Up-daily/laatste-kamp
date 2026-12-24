// Extra deel C van versie 0.51.0: verdediging.
// - Munitiekist: een kleine kist kogels bij de verdediging (bij een stuk muur of een toren). Overdag vult een bouwer hem
//   aan uit de wapenkamer. Bewakers halen 's nachts hun kogels bij de dichtstbijzijnde kist in plaats van bij de
//   wapenkamer. Slaan zombies hem kapot, dan zijn die kogels weg.
// - Fakkels in bomen: een fakkel kun je ook in een boom hangen. Kleine domme zombies gaan eronder staan (hooguit 3 per
//   fakkel); de rest loopt door. Alleen een kolos slaat hem eruit. Het licht komt van onder de boom.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';
import { levenVan } from '../src/systemen/herstel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const mk = instellingen.munitiekist;
const fk = instellingen.fakkel;

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Alle teksten in een bord (ook in containers erin). */
function teksten(d: Ding): string {
  if (!d) return '';
  if (typeof d.text === 'string') return d.text;
  return (d.list ?? []).map(teksten).join(' | ');
}

/** Opslaan en in een nieuw spel weer laden; wat daarna bewaard wordt, is hetzelfde. Geeft het nieuwe spel. */
async function opnieuw(t: TestSpel): Promise<TestSpel> {
  const voor = t.binnen.maakOpslag() as Opgeslagen & Ding;
  const tekst = JSON.stringify(voor);
  const t2 = await startSpel(tekst);
  const gelezen = ontleed(tekst);
  expect(gelezen.soort).toBe('goed');
  if (gelezen.soort === 'goed') (t2.hud as Ding).verderSpelen(gelezen.data);
  const na = t2.binnen.maakOpslag() as Opgeslagen;
  const { tijd: _a, ...v } = voor;
  const { tijd: _b, ...n } = na;
  expect(n).toEqual(v);
  return t2;
}

/** De munitiekisten (af) in het spel. */
function kisten(s: Ding): Ding[] {
  return s.bouw.lijst.filter((b: Ding) => b.soort === 'munitiekist' && b.af);
}

/** Een boom die er staat, ver genoeg van het vuur (het vuur gaat voor fakkels in de buurt) en van de rand. */
function verreBoom(s: Ding, van = 800, tot = 1400): Ding {
  const v = s.vuur;
  const boom = s.bos.bomen.find((b: Ding) => {
    const d = Math.hypot(b.x - v.x, b.y - v.y);
    return b.staat === 'staat' && !b.fakkel && d > van && d < tot && !s.bouw.bezet(b.x, b.y, 200);
  });
  expect(boom).toBeTruthy();
  return boom;
}

/**
 * Eén recht stuk muur ten zuiden van het vuur (meteen af), en een munitiekist ertussen (meteen af, vol). In het open veld:
 * zo hoeft niemand om een ommuring heen te lopen.
 */
function muurMetKist(s: Ding): Ding {
  const bouw = s.bouw;
  const v = s.vuur;
  const vakje = instellingen.kaart.vakjeGrootte;
  bouw.directBouwen = true;
  const stukken = bouw.plaatsMuren(bouw.muurUitSpoor([{ x: v.x - 90, y: v.y + 430 }, { x: v.x + 90, y: v.y + 430 }], 0));
  expect(stukken.length).toBeGreaterThan(0);
  const kist = bouw.plaatsMunitiekist(v.x / vakje, (v.y + 385) / vakje, 0);
  bouw.directBouwen = false;
  expect(kist?.af).toBe(true);
  bouw.legInKist(kist, mk.max);
  return kist;
}

/** Een zombie van deze soort (nacht), op (x, y). */
function zombie(s: Ding, soort: string, x: number, y: number): Ding {
  expect(s.stuurSoort(soort)).toBe(true);
  const z = s.zombies.lijst.filter((x2: Ding) => x2.actief && x2.soort === soort).at(-1);
  z.x = x;
  z.y = y;
  z.zichtKlok = 0;
  return z;
}

describe('Extra deel C 0.51.0: de waarden en teksten', () => {
  it('staan in de instellingen en in beide talen', () => {
    expect(mk.hout).toBeGreaterThan(0);
    expect(mk.max).toBeGreaterThan(0);
    expect(mk.vulVanaf).toBeLessThanOrEqual(mk.max);
    expect(levenVan({ soort: 'munitiekist' })).toBeGreaterThan(0);
    expect(fk.onderBoom).toBe(3);
    expect(fk.boomGrijp).toBeGreaterThan(0);
    for (const t of [nl, en]) {
      for (const k of ['munitiekist', 'munitiekistHier', 'fakkelHier'] as const) expect(t.bouwen[k].length).toBeGreaterThan(2);
      expect(t.bouwen.munitiekistInhoud(12, 30)).toContain('12');
      for (const k of ['munitiekisten', 'boomFakkels', 'geenBomen'] as const) expect(t.testmenu[k].length).toBeGreaterThan(2);
    }
  });
});

describe('Extra deel C 0.51.0: de munitiekist', () => {
  it('kan alleen bij de verdediging, kost hout en is een tekening tot hij gebouwd is', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    const vakje = instellingen.kaart.vakjeGrootte;
    // Zonder muur of toren: niet.
    expect(bouw.kanGebouw('munitiekist', (v.x + 200) / vakje, (v.y + 200) / vakje)).toBe(false);
    s.ommuringRondVuur();
    const stuk = bouw.lijst.find((b: Ding) => b.soort === 'muur' && b.af && !b.poort);
    // Vlak naast een stuk muur (naar het vuur toe): wel.
    const naar = Math.hypot(v.x - stuk.x, v.y - stuk.y);
    const x = stuk.x + ((v.x - stuk.x) / naar) * 50;
    const y = stuk.y + ((v.y - stuk.y) / naar) * 50;
    expect(bouw.kanGebouw('munitiekist', x / vakje, y / vakje)).toBe(true);
    const kist = bouw.plaatsGebouw('munitiekist', x / vakje, y / vakje, 0);
    expect(kist?.soort).toBe('munitiekist');
    expect(kist.af).toBe(false);
    expect(kist.nodig).toBe(mk.hout);
    expect(kist.lappenNodig).toBe(0);
    expect(kist.max).toBe(levenVan({ soort: 'munitiekist' }));
    expect(kisten(s).length).toBe(0);
    // Hout erin: af, en leeg.
    for (let i = 0; i < mk.hout; i++) bouw.legHout(kist, s.held);
    // (Het hout vliegt erheen: even laten lopen.)
    for (let i = 0; i < 4; i++) {
      await new Promise((klaar) => setTimeout(klaar, 120));
      t.stap(30);
    }
    expect(kist.af).toBe(true);
    expect(kist.inhoud).toBe(0);
    expect(kisten(s)).toEqual([kist]);
    // Er past hooguit max in.
    expect(bouw.legInKist(kist, 100)).toBe(mk.max);
    expect(kist.inhoud).toBe(mk.max);
    expect(bouw.neemUitKist(kist, 5)).toBe(5);
    expect(kist.inhoud).toBe(mk.max - 5);
  });

  it('zombies botsen ertegen en slaan hem kapot: dan zijn de kogels weg en blijft er een lege tekening', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const bouw = s.bouw;
    s.ommuringRondVuur();
    expect(s.munitiekisten()).toBe(instellingen.testmenu.munitiekisten);
    const kist = kisten(s)[0];
    expect(kist.inhoud).toBe(mk.max);
    // Botsen: een zombie die erop staat, wordt ervoor gezet.
    const p = { x: kist.x + 4, y: kist.y };
    expect(bouw.kistTegen(p, 10)).toBe(kist);
    expect(Math.hypot(p.x - kist.x, p.y - kist.y)).toBeGreaterThan(mk.maat / 2);
    expect(bouw.kistTegen(p, 10)).toBe(null);
    // Mensen lopen eroverheen: de muren duwen de held niet weg bij een kist.
    expect(bouw.duwWeg({ x: kist.x, y: kist.y }, 14)).toBe(null);
    // Een echte zombie die tegen de kist loopt, slaat erop. (Eerst de muren weg, de kist blijft staan.)
    for (const m of bouw.lijst.filter((b: Ding) => b.soort === 'muur')) bouw.weg(m);
    expect(kisten(s)).toContain(kist);
    s.startNacht();
    s.zombies.ruimOp();
    const v = s.vuur;
    const d = Math.hypot(kist.x - v.x, kist.y - v.y);
    const z = zombie(s, 'loper', kist.x + ((kist.x - v.x) / d) * 40, kist.y + ((kist.y - v.y) / d) * 40);
    z.snelheid = 40;
    s.held.x = v.x + 900;
    s.held.y = v.y + 900;
    const leven = kist.leven;
    for (let i = 0; i < 20 && kist.leven === leven; i++) t.stap(30);
    expect(kist.leven).toBeLessThan(leven);
    // Kapot: lege tekening, de kogels zijn weg.
    bouw.raak(kist, kist.leven);
    expect(bouw.lijst).toContain(kist);
    expect(kist.af).toBe(false);
    expect(kist.inhoud).toBe(0);
    expect(kisten(s)).not.toContain(kist);
  });

  it('weghalen: de kogels gaan terug naar de wapenkamer (er verdwijnt niets)', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    const wk = bouw.testGebouw('wapenkamer', { x: v.x - 160, y: v.y - 120 });
    expect(wk?.af).toBe(true);
    s.munitiekisten();
    const kist = kisten(s)[0];
    const voor = wk.inhoud;
    bouw.weg(kist);
    expect(wk.inhoud).toBe(voor + mk.max);
    expect(bouw.lijst).not.toContain(kist);
  });

  it('een bouwer vult overdag een kist aan met kogels uit de wapenkamer', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.zombies.ruimOp();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    const bouw = s.bouw;
    const v = s.vuur;
    const wk = bouw.testGebouw('wapenkamer', { x: v.x - 300, y: v.y + 60 });
    bouw.legInWapenkamers('kogels', 60, undefined, wk, true);
    const wkVoor = wk.inhoud;
    const kist = muurMetKist(s);
    expect(bouw.neemUitKist(kist, mk.max)).toBe(mk.max);
    const wp = bouw.testGebouw('werkplaats', { x: v.x + 300, y: v.y + 60 });
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.bouwModus = 'bouwen';
    for (let i = 0; i < 150 && kist.inhoud < mk.max; i++) t.stap(60);
    expect(kist.inhoud).toBe(mk.max);
    expect(wk.inhoud).toBe(wkVoor - mk.max);
    expect(o.kistKogels).toBe(0);
    // Een andere taak terwijl hij kogels draagt: ze gaan terug naar de wapenkamer.
    o.kistKogels = 7;
    const hut = bouw.testGebouw('houthakkershut', { x: v.x + 260, y: v.y - 200 });
    ov.stelAan(o, hut, true);
    expect(o.kistKogels).toBe(0);
    expect(wk.inhoud).toBe(wkVoor - mk.max + 7);
  });

  it("een bewaker haalt 's nachts zijn kogels bij de dichtstbijzijnde kist, niet bij de verre wapenkamer", async () => {
    const t = await startSpel();
    t.dag(2);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst[0];
    const bouw = s.bouw;
    const v = s.vuur;
    // De wapenkamer ver weg (buiten de muren), met een pistool en kogels.
    const wk = bouw.testGebouw('wapenkamer', { x: v.x + 1100, y: v.y + 900 });
    expect(wk?.af).toBe(true);
    bouw.legInWapenkamers('pistolen', 1, undefined, wk, true);
    bouw.legInWapenkamers('kogels', 100, undefined, wk, true);
    const barak = bouw.testGebouw('barak', { x: v.x + 160, y: v.y + 140 });
    expect(ov.stelAan(o, barak, true)).toBe(true);
    expect(ov.baan(o)).toBe('bewaker');
    s.ommuringRondVuur();
    expect(s.munitiekisten()).toBeGreaterThan(0);
    s.startNacht();
    s.zombies.ruimOp();
    t.stap(60 * 4);
    s.zombies.ruimOp();
    const wkVoor = wk.inhoud;
    const inKisten = () => kisten(s).reduce((n: number, k: Ding) => n + k.inhoud, 0);
    const kistVoor = inKisten();
    o.kogels = 0;
    for (let i = 0; i < 60 && o.kogels === 0; i++) {
      t.stap(30);
      s.zombies.ruimOp();
    }
    expect(o.kogels).toBeGreaterThan(0);
    expect(inKisten()).toBe(kistVoor - o.kogels);
    expect(wk.inhoud).toBe(wkVoor);
  });

  it('wordt opgeslagen en geladen (met de kogels erin, en wat een bouwer ervoor draagt)', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.munitiekisten();
    const kist = kisten(s)[1];
    s.bouw.neemUitKist(kist, 11);
    const o = s.overlevenden.lijst.find((x: Ding) => x.stand !== 'wacht');
    o.kistKogels = 5;
    const t2 = await opnieuw(t);
    const na = kisten(t2.binnen);
    expect(na.length).toBe(instellingen.testmenu.munitiekisten);
    expect(na.map((k: Ding) => k.inhoud).sort()).toEqual(kisten(s).map((k: Ding) => k.inhoud).sort());
    expect(na.some((k: Ding) => k.inhoud === mk.max - 11)).toBe(true);
    expect(t2.binnen.overlevenden.lijst.some((x: Ding) => x.kistKogels === 5)).toBe(true);
    // Een ouder spel (zonder kistKogels) laadt gewoon.
    const oud = JSON.parse(JSON.stringify(s.maakOpslag()));
    for (const x of oud.overlevenden ?? []) delete x.kistKogels;
    const t3 = await startSpel(JSON.stringify(oud));
    const gelezen = ontleed(JSON.stringify(oud));
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort === 'goed') (t3.hud as Ding).verderSpelen(gelezen.data);
    expect(t3.binnen.overlevenden.lijst.every((x: Ding) => x.kistKogels === 0)).toBe(true);
  });

  it('op het bouwbord bij Verdediging (4 hout), en in het testmenu bij Kamp', async () => {
    const t = await startSpel();
    naarDag(t);
    const hud = t.hud as Ding;
    t.binnen.geefBijl();
    t.binnen.ommuringRondVuur();
    hud.bouwGroep = 'verdediging';
    hud.openBouwBord();
    const tekst = teksten(hud.bouwBord);
    expect(tekst).toContain(nl.bouwen.munitiekist);
    expect(tekst).toContain(nl.bouwen.hout(mk.hout));
    hud.sluitBouwBord();
    hud.testAan = true;
    hud.testGroep = 'kamp';
    hud.openTestmenu();
    const menu = teksten(hud.testmenu);
    expect(menu).toContain(nl.testmenu.munitiekisten);
    expect(menu).toContain(nl.testmenu.boomFakkels);
    hud.sluitTestmenu();
  });
});

describe('Extra deel C 0.51.0: fakkels in bomen', () => {
  it('een fakkel vlak bij een boom springt erin; zo een boom hak je niet om', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const vakje = instellingen.kaart.vakjeGrootte;
    const boom = verreBoom(s);
    const p = bouw.sluitAan('fakkel', (boom.x + 12) / vakje, (boom.y - 9) / vakje);
    expect(p.gx * vakje).toBeCloseTo(boom.x);
    expect(p.gy * vakje).toBeCloseTo(boom.y);
    expect(bouw.kanGebouw('fakkel', p.gx, p.gy)).toBe(true);
    const f = bouw.plaatsFakkel(p.gx, p.gy);
    expect(f?.boom).toBe(boom);
    expect(boom.fakkel).toBe(true);
    // Er kan er maar één in een boom.
    expect(bouw.kanGebouw('fakkel', p.gx, p.gy)).toBe(false);
    expect(bouw.plaatsFakkel(p.gx, p.gy)).toBe(null);
    // Niet om te hakken (ook niet als iemand het toch probeert).
    expect(s.bos.boomBij(boom.x, boom.y, 5, (b: Ding) => !b.fakkel)).toBe(null);
    expect(s.bos.hak(boom, 0)).toBe(false);
    expect(boom.staat).toBe('staat');
    // Weghalen: de boom is weer een gewone boom.
    bouw.weg(f);
    expect(boom.fakkel).toBe(false);
  });

  it('het licht komt van onder de boom', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const bouw = s.bouw;
    const boom = verreBoom(s);
    expect(bouw.testBoomFakkels(boom.x, boom.y, 1, 10)).toBe(1);
    const f = bouw.lijst.find((b: Ding) => b.soort === 'fakkel' && b.boom === boom);
    expect(f?.af).toBe(true);
    expect(bouw.boomFakkels).toBe(1);
    expect(bouw.lichten.find((l: Ding) => l.los === f)?.boom).toBe(boom);
    // 's Nachts, met de held erbij: het lichtje is een ring (de kruin houdt het midden tegen).
    s.startNacht();
    s.zombies.ruimOp();
    s.held.x = boom.x + 60;
    s.held.y = boom.y + 60;
    t.stap(60 * 6);
    expect(s.lichten.some((l: Ding) => l.ring && Math.hypot(l.x - boom.x, l.y - boom.y) < 1)).toBe(true);
  });

  it('hooguit 3 kleine zombies gaan eronder staan (ze slaan niet), de rest loopt door; alleen een kolos slaat hem eruit', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    const boom = verreBoom(s, 850, 1300);
    expect(bouw.testBoomFakkels(boom.x, boom.y, 1, 10)).toBe(1);
    const f = bouw.lijst.find((b: Ding) => b.soort === 'fakkel' && b.boom === boom);
    s.held.x = v.x;
    s.held.y = v.y;
    s.startNacht();
    s.zombies.ruimOp();
    const lopers: Ding[] = [];
    for (let i = 0; i < 6; i++) {
      const h = (i / 6) * Math.PI * 2;
      lopers.push(zombie(s, 'loper', boom.x + Math.cos(h) * 180, boom.y + Math.sin(h) * 180));
    }
    t.stap(60 * 14);
    const onder = lopers.filter((z) => Math.hypot(z.x - boom.x, z.y - boom.y) < fk.onderAfstand + 14);
    expect(onder.length).toBeGreaterThan(0);
    expect(onder.length).toBeLessThanOrEqual(fk.onderBoom);
    expect(lopers.filter((z) => z.licht?.los === f).length).toBeLessThanOrEqual(fk.onderBoom);
    expect(onder.some((z) => z.onderBoom)).toBe(true);
    // De rest liep door (niet bij de boom).
    expect(lopers.filter((z) => Math.hypot(z.x - boom.x, z.y - boom.y) > 120).length).toBeGreaterThanOrEqual(lopers.length - fk.onderBoom);
    // Kleine zombies slaan hem er niet uit.
    expect(f.af).toBe(true);
    expect(f.leven).toBe(f.max);
    // Een kolos wel.
    zombie(s, 'kolos', boom.x + 160, boom.y);
    for (let i = 0; i < 60 && bouw.lijst.includes(f); i++) t.stap(60);
    expect(bouw.lijst).not.toContain(f);
    expect(boom.fakkel).toBe(false);
  });

  it('wordt opgeslagen en geladen (weer in dezelfde boom), en is weg na game over', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const boom = verreBoom(s);
    expect(s.bouw.testBoomFakkels(boom.x, boom.y, 1, 10)).toBe(1);
    expect(s.maakOpslag().bouw.some((b: Ding) => b.soort === 'fakkel' && b.inBoom)).toBe(true);
    const t2 = await opnieuw(t);
    const f2 = t2.binnen.bouw.lijst.find((b: Ding) => b.soort === 'fakkel');
    expect(f2?.boom).toBeTruthy();
    expect(Math.hypot(f2.boom.x - boom.x, f2.boom.y - boom.y)).toBeLessThan(1);
    expect(f2.boom.fakkel).toBe(true);
    // Game over: alle bouwwerken weg, de boom is weer gewoon.
    const boom2 = f2.boom;
    t2.binnen.bouw.ruimOp();
    expect(boom2.fakkel).toBe(false);
  });

  it('testmenu: "Fakkels in bomen" hangt er een paar in de bomen bij het kamp', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const n = s.boomFakkels();
    expect(n).toBe(instellingen.testmenu.boomFakkels);
    expect(s.bouw.lijst.filter((b: Ding) => b.soort === 'fakkel' && b.boom && b.af).length).toBe(n);
  });
});
