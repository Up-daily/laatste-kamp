// Extra deel B van versie 0.50.0: graven met de schep.
// - Grachten: trek je in het bouwplan zoals een weg. Een bouwer met een schep graaft ze uit (alleen tijd). Zombies lopen
//   er trager doorheen (ze klimmen erdoor); de held en overlevenden lopen eromheen of over een brug. Ze tellen mee in de
//   routekaart.
// - Kanalen: een gracht die water raakt, loopt vol: niemand kan erdoor (zoals de rivier), alleen over een brug.
// - Tunnels: een rechte gang door een smal stuk berg (hout voor de stutten, lang graven). Iedereen kan erdoor.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { duwUitStukken, kanalen, meetTunnel, raaktStukken, tunnelPast } from '../src/systemen/graven';
import { BERG, landschap } from '../src/systemen/landschap';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const gr = instellingen.gracht;
const tu = instellingen.tunnel;

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Wacht tot de vliegende stukken (hout) zijn aangekomen. */
async function vliegKlaar(t: TestSpel): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await new Promise((klaar) => setTimeout(klaar, 120));
    t.stap(2);
  }
}

/** Alle teksten in een bord (ook in containers erin). */
function teksten(d: Ding): string {
  if (!d) return '';
  if (typeof d.text === 'string') return d.text;
  return (d.list ?? []).map(teksten).join(' | ');
}

/** Opslaan en in een nieuw spel weer laden; wat daarna bewaard wordt, is hetzelfde. Geeft het nieuwe spel. */
async function opnieuw(t: TestSpel, pas?: (o: Opgeslagen & Ding) => void): Promise<TestSpel> {
  const voor = t.binnen.maakOpslag() as Opgeslagen & Ding;
  pas?.(voor);
  const tekst = JSON.stringify(voor);
  const t2 = await startSpel(tekst);
  const gelezen = ontleed(tekst);
  expect(gelezen.soort).toBe('goed');
  if (gelezen.soort === 'goed') (t2.hud as Ding).verderSpelen(gelezen.data);
  if (!pas) {
    const na = t2.binnen.maakOpslag() as Opgeslagen;
    const { tijd: _a, ...v } = voor;
    const { tijd: _b, ...n } = na;
    expect(n).toEqual(v);
  }
  return t2;
}

const midden = (b: Ding) => ({ x: (b.ax + b.bx) / 2, y: (b.ay + b.by) / 2 });

describe('Extra deel B 0.50.0: de regels (zonder spel)', () => {
  it('een gracht die water raakt, wordt een kanaal; het water loopt door naar de stukken die eraan vast zitten', () => {
    const stukken = [
      { ax: 0, ay: 0, bx: 64, by: 0 },
      { ax: 64, ay: 0, bx: 128, by: 0 },
      { ax: 128, ay: 0, bx: 192, by: 0 },
      { ax: 500, ay: 0, bx: 564, by: 0 },
    ];
    expect(kanalen(stukken, (s) => s.ax === 0, 36)).toEqual([true, true, true, false]);
    expect(kanalen(stukken, () => false, 36)).toEqual([false, false, false, false]);
    // Een gracht die er dwars overheen gaat, loopt ook vol.
    const kruis = [...stukken, { ax: 100, ay: -60, bx: 100, by: 60 }];
    expect(kanalen(kruis, (s) => s.ax === 0, 36)[4]).toBe(true);
  });

  it('een tunnel past alleen door een smal stuk berg, met droge uiteinden en zonder water onderweg', () => {
    const berg = (x: number) => x >= 100 && x < 300;
    const goed = meetTunnel({ x: 50, y: 0 }, { x: 350, y: 0 }, (x) => berg(x), () => false);
    expect(goed.eindenVrij).toBe(true);
    expect(goed.water).toBe(false);
    expect(goed.berg).toBeGreaterThan(180);
    expect(goed.berg).toBeLessThan(220);
    expect(tunnelPast(goed, tu.minBerg, tu.maxBerg)).toBe(true);
    // Te dik.
    const dik = meetTunnel({ x: 50, y: 0 }, { x: 750, y: 0 }, (x) => x >= 100 && x < 700, () => false);
    expect(tunnelPast(dik, tu.minBerg, tu.maxBerg)).toBe(false);
    // Eindigt in de berg.
    const half = meetTunnel({ x: 50, y: 0 }, { x: 200, y: 0 }, berg, () => false);
    expect(tunnelPast(half, tu.minBerg, tu.maxBerg)).toBe(false);
    // Water onderweg.
    const nat = meetTunnel({ x: 50, y: 0 }, { x: 350, y: 0 }, (x) => berg(x) && !(x > 150 && x < 170), (x) => x > 150 && x < 170);
    expect(tunnelPast(nat, tu.minBerg, tu.maxBerg)).toBe(false);
    // Geen berg: dan is het geen tunnel.
    const vlak = meetTunnel({ x: 50, y: 0 }, { x: 350, y: 0 }, () => false, () => false);
    expect(tunnelPast(vlak, tu.minBerg, tu.maxBerg)).toBe(false);
  });

  it('wie tegen een gracht loopt, wordt eruit geduwd (naar de rand)', () => {
    const stukken = [{ ax: 0, ay: 0, bx: 100, by: 0 }];
    const p = { x: 50, y: 5 };
    expect(raaktStukken(p.x, p.y, 10, stukken, 20)).toBe(true);
    expect(duwUitStukken(p, 10, stukken, 20)).toBe(true);
    expect(p.y).toBeGreaterThanOrEqual(29.9);
    expect(p.x).toBeCloseTo(50);
    expect(raaktStukken(p.x, p.y, 10, stukken, 20)).toBe(false);
    expect(duwUitStukken(p, 10, stukken, 20)).toBe(false);
  });

  it('de waarden staan in de instellingen, en gracht en tunnel hebben teksten in beide talen', () => {
    expect(gr.breedte).toBeGreaterThan(instellingen.muur.dikte);
    expect(gr.zombieTraag).toBeGreaterThan(0);
    expect(gr.zombieTraag).toBeLessThan(1);
    expect(tu.houtPerStuk).toBeGreaterThan(0);
    expect(tu.graafSeconden).toBeGreaterThan(gr.graafSeconden);
    for (const t of [nl, en]) {
      for (const k of ['gracht', 'tunnel', 'alleenTijd', 'grachtHier', 'tunnelHier'] as const) expect(t.bouwen[k].length).toBeGreaterThan(2);
      for (const k of ['geefSchep', 'bouwGracht', 'bouwKanaal', 'bouwTunnel', 'geenWater', 'geenTunnel'] as const) expect(t.testmenu[k].length).toBeGreaterThan(2);
    }
  });
});

describe('Extra deel B 0.50.0: grachten', () => {
  it('teken je zoals een weg; hij kost alleen tijd en is pas af als hij uitgegraven is', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    const stukken = bouw.grachtUitSpoor([{ x: v.x - 150, y: v.y + 250 }, { x: v.x + 150, y: v.y + 250 }], 0);
    expect(stukken.length).toBeGreaterThan(2);
    const gezet = bouw.plaatsGrachten(stukken);
    expect(gezet.length).toBeGreaterThan(0);
    for (const b of gezet) {
      expect(b.soort).toBe('gracht');
      expect(b.nodig).toBe(0);
      expect(b.af).toBe(false);
      expect(b.graafNodig).toBe(gr.graafSeconden);
      expect(bouw.moetGraven(b)).toBe(true);
    }
    // Een tekening houdt niemand tegen en maakt zombies niet trager.
    const m = midden(gezet[0]);
    expect(bouw.inGracht(m.x, m.y)).toBe(false);
    expect(bouw.zombieFactor(m.x, m.y)).toBe(1);
    // Graven: half is nog niet af, helemaal wel.
    bouw.graaf(gezet[0], gr.graafSeconden / 2);
    expect(gezet[0].af).toBe(false);
    bouw.graaf(gezet[0], gr.graafSeconden);
    expect(gezet[0].af).toBe(true);
    expect(bouw.moetGraven(gezet[0])).toBe(false);
  });

  it('een droge gracht: zombies worden trager, de held wordt eruit geduwd (niet op een brug), en de routekaart rekent hem duur', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const kenmerk = bouw.graafKenmerk;
    const n = s.bouwGracht();
    expect(n).toBeGreaterThan(0);
    const stukken = bouw.lijst.filter((b: Ding) => b.soort === 'gracht');
    expect(stukken.every((b: Ding) => b.af && !b.kanaal)).toBe(true);
    expect(bouw.graafKenmerk).toBeGreaterThan(kenmerk);
    const m = midden(stukken[0]);
    expect(bouw.inGracht(m.x, m.y)).toBe(true);
    expect(bouw.zombieFactor(m.x, m.y)).toBeCloseTo(gr.zombieTraag);
    expect(bouw.droogGrachten.length).toBe(n);
    // De held (en overlevenden) worden eruit geduwd.
    const p = { x: m.x, y: m.y + 3 };
    expect(bouw.duwUitGracht(p, 10)).toBe(true);
    expect(Math.hypot(p.x - m.x, p.y - m.y)).toBeGreaterThan(gr.breedte / 2 + 9);
    // In de routekaart: de vakjes in de gracht kosten extra.
    const vakken: number[][] = [];
    bouw.traagVakken(32, (vx: number, vy: number, kost: number) => vakken.push([vx, vy, kost]));
    expect(vakken.length).toBeGreaterThan(0);
    expect(vakken.every(([, , k]) => k === gr.routeKost)).toBe(true);
    // De held kan er niet doorheen lopen: hij komt aan de kant waar hij begon.
    const held = s.held;
    s.zombies.ruimOp();
    held.x = m.x;
    held.y = m.y - 60;
    for (let i = 0; i < 90; i++) {
      held.y += 2;
      (held as Ding).bots(held.straal);
    }
    expect(held.y).toBeLessThan(m.y);
  });

  it('een bouwer haalt een schep uit de voorraad en graaft de gracht uit', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.zombies.ruimOp();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    const bouw = s.bouw;
    const v = s.vuur;
    const wp = bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const gezet = bouw.plaatsGrachten(bouw.grachtUitSpoor([{ x: v.x - 60, y: v.y + 250 }, { x: v.x + 60, y: v.y + 250 }], 0));
    expect(gezet.length).toBeGreaterThan(0);
    s.geefSchep();
    expect(s.voorraadVoorwerpen.some((x: Ding) => x.naam === 'schep')).toBe(true);
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.bouwModus = 'bouwen';
    for (let i = 0; i < 120 && gezet.some((b: Ding) => !b.af); i++) t.stap(60);
    expect(o.schep).toBe('gewoon');
    expect(s.voorraadVoorwerpen.some((x: Ding) => x.naam === 'schep')).toBe(false);
    expect(gezet.every((b: Ding) => b.af)).toBe(true);
    // Een ander werk: de schep gaat terug naar de voorraad.
    const hut = bouw.testGebouw('houthakkershut', { x: v.x + 260, y: v.y - 160 });
    ov.stelAan(o, hut, true);
    expect(o.schep).toBe(null);
    expect(s.voorraadVoorwerpen.some((x: Ding) => x.naam === 'schep')).toBe(true);
  });

  it('zonder schep graaft een bouwer niet', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.zombies.ruimOp();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    const bouw = s.bouw;
    const v = s.vuur;
    const wp = bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const gezet = bouw.plaatsGrachten(bouw.grachtUitSpoor([{ x: v.x - 60, y: v.y + 250 }, { x: v.x + 60, y: v.y + 250 }], 0));
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    for (let i = 0; i < 20; i++) t.stap(60);
    expect(gezet.every((b: Ding) => !b.af && (b.graaf ?? 0) === 0)).toBe(true);
  });

  it('op het bouwbord: gracht (alleen tijd) bij Verdediging (sinds 0.54.0; was Overig), tunnel (hout per stuk) bij Overig', async () => {
    const t = await startSpel();
    naarDag(t);
    const hud = t.hud as Ding;
    t.binnen.geefBijl();
    hud.bouwGroep = 'verdediging';
    hud.openBouwBord();
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.gracht);
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.alleenTijd);
    hud.bouwGroep = 'overig';
    hud.openBouwBord();
    const tekst = teksten(hud.bouwBord);
    expect(tekst).toContain(nl.bouwen.tunnel);
    expect(tekst).toContain(nl.bouwen.perStuk(nl.bouwen.hout(tu.houtPerStuk)));
    hud.sluitBouwBord();
  });

  it('in het testmenu: "Geef schep" bij Spullen, en gracht, kanaal en tunnel bij Kamp', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    hud.testAan = true;
    hud.testGroep = 'spullen';
    hud.openTestmenu();
    expect(teksten(hud.testmenu)).toContain(nl.testmenu.geefSchep);
    hud.sluitTestmenu();
    hud.testGroep = 'kamp';
    hud.openTestmenu();
    const kamp = teksten(hud.testmenu);
    for (const k of ['bouwGracht', 'bouwKanaal', 'bouwTunnel'] as const) expect(kamp).toContain(nl.testmenu[k]);
    hud.sluitTestmenu();
  });
});

describe('Extra deel B 0.50.0: kanalen', () => {
  it('een gracht naar het water loopt vol: niemand kan erdoor, en de routekaart rekent opnieuw', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const versie = landschap.versie;
    const n = s.bouwKanaal();
    expect(n).toBeGreaterThan(0);
    const stukken = bouw.lijst.filter((b: Ding) => b.soort === 'gracht');
    expect(stukken.length).toBe(n);
    expect(stukken.every((b: Ding) => b.af && b.kanaal)).toBe(true);
    expect(landschap.aantalKanalen).toBe(n);
    expect(landschap.versie).toBeGreaterThan(versie);
    const m = midden(stukken[0]);
    expect(landschap.inKanaal(m.x, m.y)).toBe(true);
    expect(landschap.hard(m.x, m.y)).toBe(true);
    // Een kanaal is geen droge gracht meer: daar duwt het landschap (iedereen), niet de gracht.
    expect(bouw.droogGrachten.length).toBe(0);
    expect(bouw.inGracht(m.x, m.y)).toBe(false);
    // Weghalen: het water is weg.
    for (const b of stukken) bouw.weg(b);
    expect(landschap.aantalKanalen).toBe(0);
    expect(landschap.hard(m.x, m.y)).toBe(false);
  });

  it('een gracht die aan een kanaal vast zit, loopt mee vol zodra hij uitgegraven is', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    expect(s.bouwKanaal()).toBeGreaterThan(0);
    const kanaal = bouw.lijst.filter((b: Ding) => b.soort === 'gracht');
    // Het begin van het kanaal (het verst van het water): daar een gracht op aansluiten, opzij.
    const begin = kanaal.reduce((a: Ding, b: Ding) => (Math.hypot(a.ax - s.vuur.x, a.ay - s.vuur.y) < Math.hypot(b.ax - s.vuur.x, b.ay - s.vuur.y) ? a : b));
    const p = { x: begin.ax, y: begin.ay };
    const zij = bouw.plaatsGrachten(bouw.grachtUitSpoor([p, { x: p.x, y: p.y + 130 }], 30));
    expect(zij.length).toBeGreaterThan(0);
    expect(zij.every((b: Ding) => !b.kanaal)).toBe(true);
    for (const b of zij) bouw.graaf(b, gr.graafSeconden);
    expect(zij.every((b: Ding) => b.af && b.kanaal)).toBe(true);
    expect(landschap.aantalKanalen).toBe(kanaal.length + zij.length);
  });
});

describe('Extra deel B 0.50.0: tunnels', () => {
  it('door een smal stuk berg: iedereen kan erdoor (ook zombies), maar niet door de berg ernaast', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const plek = bouw.tunnelPlek();
    expect(plek).not.toBe(null);
    const n = s.bouwTunnel();
    expect(n).toBeGreaterThan(1);
    const stukken = bouw.lijst.filter((b: Ding) => b.soort === 'tunnel');
    expect(stukken.every((b: Ding) => b.af)).toBe(true);
    expect(landschap.aantalTunnels).toBe(n);
    // Een stuk midden in de berg: in de gang is het niet hard, ernaast wel.
    const inBerg = stukken.find((b: Ding) => landschap.op(midden(b).x, midden(b).y) === BERG);
    expect(inBerg).toBeTruthy();
    const m = midden(inBerg);
    expect(landschap.hard(m.x, m.y)).toBe(false);
    expect(landschap.inTunnel(m.x, m.y)).toBe(true);
    const hoek = Math.atan2(inBerg.by - inBerg.ay, inBerg.bx - inBerg.ax);
    const opzij = { x: m.x - Math.sin(hoek) * (tu.breedte / 2 + 24), y: m.y + Math.cos(hoek) * (tu.breedte / 2 + 24) };
    expect(landschap.hard(opzij.x, opzij.y)).toBe(true);
    // Iemand in de gang blijft in de gang (de wand houdt hem tegen).
    const p = { x: m.x - Math.sin(hoek) * (tu.breedte / 2 - 4), y: m.y + Math.cos(hoek) * (tu.breedte / 2 - 4) };
    landschap.duwUit(p, 10);
    expect(landschap.inTunnel(p.x, p.y)).toBe(true);
    expect(Math.abs(-(p.x - m.x) * Math.sin(hoek) + (p.y - m.y) * Math.cos(hoek))).toBeLessThanOrEqual(tu.breedte / 2 - 10 + 0.5);
    // De overkant is nu bereikbaar.
    expect(landschap.bereikbaar(plek!.b.x, plek!.b.y)).toBe(true);
    // Kogels en zicht gaan door de gang.
    expect(landschap.bergTussen(plek!.a.x, plek!.a.y, plek!.b.x, plek!.b.y)).toBe(false);
    expect(landschap.hardTussen(plek!.a.x, plek!.a.y, plek!.b.x, plek!.b.y)).toBe(false);
  });

  it('een tunnel kost hout per stuk en wordt vanaf de ingang uitgegraven: een stuk diep in de berg kan pas later', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const plek = bouw.tunnelPlek();
    expect(plek).not.toBe(null);
    const stukken = bouw.tunnelUitSpoor([plek!.a, plek!.b]);
    expect(bouw.kanTunnels(stukken).every(Boolean)).toBe(true);
    const gezet = bouw.plaatsTunnels(stukken);
    expect(gezet.length).toBe(stukken.length);
    for (const b of gezet) {
      expect(b.nodig).toBe(tu.houtPerStuk);
      expect(b.graafNodig).toBe(tu.graafSeconden);
      expect(b.af).toBe(false);
    }
    // Het eerste stuk (aan de kant van het kamp) kan meteen; een stuk in het midden nog niet.
    expect(bouw.graafPlek(gezet[0])).not.toBe(null);
    const diep = gezet[Math.floor(gezet.length / 2)];
    expect(bouw.graafPlek(diep)).toBe(null);
    // Alleen graven is niet genoeg: ook het hout moet er liggen.
    bouw.graaf(gezet[0], tu.graafSeconden);
    expect(gezet[0].af).toBe(false);
    for (let i = 0; i < tu.houtPerStuk; i++) bouw.legHout(gezet[0], s.held);
    await vliegKlaar(t);
    expect(gezet[0].hout).toBe(tu.houtPerStuk);
    expect(gezet[0].af).toBe(true);
    // Nu kan het volgende stuk.
    expect(bouw.graafPlek(gezet[1])).not.toBe(null);
  });

  it('niet door een dikke berg, niet zonder berg, en niet met beide uiteinden buiten de bouwgrens', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    // Zonder berg (naar het zuiden ligt geen berg).
    expect(bouw.kanTunnels(bouw.tunnelUitSpoor([{ x: v.x - 100, y: v.y + 150 }, { x: v.x + 100, y: v.y + 150 }])).some(Boolean)).toBe(false);
    // Ver buiten de bouwgrens.
    const ver = s.kamp.bouwgrens + 600;
    expect(bouw.kanTunnels(bouw.tunnelUitSpoor([{ x: v.x - ver, y: v.y - ver }, { x: v.x - ver - 200, y: v.y - ver }])).some(Boolean)).toBe(false);
  });
});

describe('Extra deel B 0.50.0: opslaan', () => {
  it('grachten (half uitgegraven), kanalen, tunnels en de schep van een bouwer blijven bewaard', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    expect(s.bouwKanaal()).toBeGreaterThan(0);
    expect(s.bouwTunnel()).toBeGreaterThan(0);
    const half = bouw.plaatsGrachten(bouw.grachtUitSpoor([{ x: v.x - 60, y: v.y + 250 }, { x: v.x + 60, y: v.y + 250 }], 0));
    expect(half.length).toBeGreaterThan(0);
    bouw.graaf(half[0], 2.5);
    const o = s.overlevenden.lijst.find((x: Ding) => x.stand !== 'wacht');
    const wp = bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    s.overlevenden.stelAan(o, wp, true);
    o.schep = 'gewoon';
    const kanalenVoor = landschap.aantalKanalen;
    const tunnelsVoor = landschap.aantalTunnels;
    const t2 = await opnieuw(t);
    const s2 = t2.binnen;
    expect(landschap.aantalKanalen).toBe(kanalenVoor);
    expect(landschap.aantalTunnels).toBe(tunnelsVoor);
    const grachten = s2.bouw.lijst.filter((b: Ding) => b.soort === 'gracht');
    expect(grachten.filter((b: Ding) => b.kanaal).length).toBe(kanalenVoor);
    const terug = grachten.find((b: Ding) => !b.af && b.graaf > 0);
    expect(terug.graaf).toBeCloseTo(2.5);
    expect(s2.overlevenden.lijst.some((x: Ding) => x.schep === 'gewoon')).toBe(true);
  });

  it('een oud opgeslagen spel (zonder graven) en een gracht zonder graafgegevens laden gewoon', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    expect(s.bouwGracht()).toBeGreaterThan(0);
    const t2 = await opnieuw(t, (o) => {
      for (const b of o.bouw ?? []) {
        delete b.graaf;
        delete b.graafNodig;
      }
    });
    const grachten = t2.binnen.bouw.lijst.filter((b: Ding) => b.soort === 'gracht');
    expect(grachten.length).toBeGreaterThan(0);
    for (const b of grachten) {
      expect(b.af).toBe(true);
      expect(b.graaf).toBe(gr.graafSeconden);
    }
    expect(t2.binnen.bouw.droogGrachten.length).toBe(grachten.length);
  });
});
