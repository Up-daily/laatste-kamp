// Deel D (0.43.0): leven van gebouwen, schade per klap, herstellen met de hamer (hout of steen, uit de opslag),
// zichtbaar verbruik, de keuzes van bouwers en looters, en bessenstruiken.
import { describe, test, expect } from 'vitest';
import { instellingen, gebouwLeven } from '../src/config/instellingen';
import { zombieSoorten } from '../src/config/zombies';
import { VERBRUIK, type Verbruik } from '../src/systemen/verbruik';
import { groeiTerug, pluk, plaatsStruiken, vol } from '../src/systemen/struiken';
import { leesModus, BOUW_MODI, LOOT_MODI } from '../src/systemen/werkModus';
import { ontleed } from '../src/systemen/bewaren';
import { startSpel, type TestSpel } from './spel';

type Ding = { verderSpelen: (d: unknown) => void };

/** Een stuk muur (hout, of steen) dat meteen af is, rechts van het vuur. */
function muurStuk(t: TestSpel, steen = false, dx = 220) {
  const bouw = t.binnen.bouw;
  const v = t.binnen.vuur;
  bouw.directBouwen = true;
  bouw.steenModus = steen;
  const spoor = [];
  for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x + dx, y: v.y + y });
  const b = bouw.plaatsMuren(bouw.muurUitSpoor(spoor, 0))[0];
  bouw.directBouwen = false;
  bouw.steenModus = false;
  expect(b.af).toBe(true);
  return b;
}

/** De held stil naast een stuk muur. */
function ernaast(t: TestSpel, b: { x: number; y: number }) {
  const held = t.binnen.held;
  held.x = b.x - instellingen.muur.dikte / 2 - 10;
  held.y = b.y;
  return held;
}

/** Alle seintjes "verbruik" die het spel stuurt. */
function luister(t: TestSpel): Verbruik[] {
  const lijst: Verbruik[] = [];
  t.binnen.events.on(VERBRUIK, (_x: number, _y: number, v: Verbruik) => lijst.push(v));
  return lijst;
}

describe('deel D: leven en schade', () => {
  test('het leven van gebouwen staat op één plek, met de getallen uit de opdracht', () => {
    expect(gebouwLeven).toMatchObject({
      fakkel: 10, tent: 40, proviand: 40, opslag: 60, omroepmast: 80, hut: 80, muur: 100, brug: 100, uitkijktoren: 100,
      houthakkershut: 100, werkplaats: 100, verzamelpost: 100, poort: 120, barak: 120, muurtoren: 150, wapenkamer: 150,
      stenenMuur: 250, stenenToren: 300,
    });
    expect(instellingen.muur.leven).toBe(100);
    expect(instellingen.poort.leven).toBe(120);
    expect(instellingen.steen.muurLeven).toBe(250);
    expect(instellingen.herstel.tentLeven).toBe(40);
  });

  test('nieuwe gebouwen krijgen hun leven uit de tabel', async () => {
    const t = await startSpel();
    t.dag(3);
    const bouw = t.binnen.bouw;
    const v = t.binnen.vuur;
    expect(bouw.testGebouw('opslag', { x: v.x + 80, y: v.y + 240 }).max).toBe(60);
    expect(bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 }).max).toBe(100);
    expect(bouw.testGebouw('wapenkamer', { x: v.x - 260, y: v.y - 200 }).max).toBe(150);
    expect(bouw.testGebouw('barak', { x: v.x + 280, y: v.y - 220 }).max).toBe(120);
    expect(muurStuk(t).max).toBe(100);
    expect(muurStuk(t, true, 320).max).toBe(250);
    expect(t.binnen.tenten.lijst[0].max).toBe(40);
    expect(t.binnen.proviand.heel.max).toBe(40);
  });

  test('schade per klap: renner 3, loper 5, kolos 20, baas 100 (keer de balansknop)', async () => {
    const zs = zombieSoorten;
    expect([zs.renner.muurSchade, zs.loper.muurSchade, zs.kolos.muurSchade, zs.baas.muurSchade]).toEqual([3, 5, 20, 100]);
    const t = await startSpel();
    t.binnen.extraZombies(1, true);
    const z = t.binnen.zombies.lijst.find((x: { actief: boolean }) => x.actief) ?? t.binnen.zombies.lijst[0];
    expect(z.muurSchade).toBeCloseTo(zs[z.soort as 'loper'].muurSchade * instellingen.balans.gebouwSchade);
    // Ongeveer even makkelijk als 0.39: een houten muur houdt het tegen lopers ongeveer even veel klappen uit (12).
    const klappen = Math.ceil(instellingen.muur.leven / (zs.loper.muurSchade * instellingen.balans.gebouwSchade));
    expect(klappen).toBeGreaterThanOrEqual(11);
    expect(klappen).toBeLessThanOrEqual(14);
  });

  test('een ouder spel: het leven gaat naar verhouding mee (wat heel was, blijft heel)', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    const s = t.binnen;
    const d = s.maakOpslag();
    // Zoals in 0.42: een houten stuk muur met 120 leven, half kapot.
    const stuk = d.bouw.find((x: { soort: string }) => x.soort === 'muur');
    stuk.max = 120;
    stuk.leven = 60;
    const tekst = JSON.stringify(d);
    const t2 = await startSpel(tekst);
    (t2.hud as unknown as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const geladen = t2.binnen.bouw.lijst.find((x: { soort: string }) => x.soort === 'muur');
    expect(geladen.max).toBe(100);
    expect(geladen.leven).toBe(50);
    expect(b).toBeTruthy();
  });
});

describe('deel D: herstellen met de hamer', () => {
  test('een betere hamer herstelt meer per stuk (oranje: 40)', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 80);
    const held = ernaast(t, b);
    held.draagt = 6;
    held.uit.hamer = 'legendarisch';
    t.stap(60 * 3);
    expect(b.leven).toBe(100);
    expect(held.draagt).toBe(4);
  });

  test('een stenen muur herstel je met steen, niet met hout', async () => {
    const t = await startSpel();
    t.dag(2);
    const b = muurStuk(t, true);
    expect(b.stenen).toBe(true);
    t.binnen.bouw.raak(b, 100);
    const held = ernaast(t, b);
    held.draagt = 4;
    held.steen = 0;
    held.uit.hamer = 'gewoon';
    t.stap(60 * 2);
    // Alleen hout bij zich (en geen steen in de opslag): er gebeurt niets.
    expect(b.leven).toBe(150);
    expect(held.draagt).toBe(4);
    held.steen = 12;
    t.stap(60 * 3);
    expect(b.leven).toBe(250);
    expect(held.steen).toBe(2);
    expect(held.draagt).toBe(4);
  });

  test('draagt hij niets en staat hij stil, dan komt het hout uit de opslag ("-1" met het icoon, "+10" met een hartje)', async () => {
    const t = await startSpel();
    t.dag(3);
    const bouw = t.binnen.bouw;
    const v = t.binnen.vuur;
    const opslag = bouw.testGebouw('opslag', { x: v.x - 200, y: v.y + 240 });
    bouw.vulOpslag(opslag, 10);
    const b = muurStuk(t);
    bouw.raak(b, 30);
    const lijst = luister(t);
    const held = ernaast(t, b);
    held.draagt = 0;
    held.uit.hamer = 'gewoon';
    t.stap(60 * 2);
    expect(b.leven).toBe(100);
    expect(opslag.inhoud).toBe(7);
    const herstel = lijst.filter((x) => x.leven);
    expect(herstel.length).toBe(3);
    expect(herstel.every((x) => x.stof === 'hout' && x.aantal === 1 && x.leven === 10)).toBe(true);
  });

  test('geen hout in de opslag: een rode "-0" en er herstelt niets', async () => {
    const t = await startSpel();
    t.dag(3);
    const b = muurStuk(t);
    t.binnen.bouw.raak(b, 30);
    const lijst = luister(t);
    const held = ernaast(t, b);
    held.draagt = 0;
    held.uit.hamer = 'gewoon';
    t.stap(60 * 4);
    expect(b.leven).toBe(70);
    expect(lijst.some((x) => x.aantal === 0 && x.stof === 'hout')).toBe(true);
  });

  test('verbruik zichtbaar bij bouwen (hout, lap) en eten', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const lijst = luister(t);
    const v = s.vuur;
    const spoor = [];
    for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x + 220, y: v.y + y });
    const plan = s.bouw.plaatsMuren(s.bouw.muurUitSpoor(spoor, 0))[0];
    s.bouw.legHout(plan, s.held);
    s.bouw.legLap(plan, s.held);
    expect(lijst.filter((x) => x.stof === 'hout' && x.aantal === 1).length).toBe(1);
    expect(lijst.filter((x) => x.stof === 'lappen' && x.aantal === 1).length).toBe(1);
    // Eten: de held heeft honger en eet een blikje.
    s.held.eten = 1;
    s.heldHonger.balk = 0;
    t.stap(5);
    expect(lijst.some((x) => x.stof === 'eten' && x.aantal === 1)).toBe(true);
  });
});

describe('deel D: keuzes van bouwers en looters', () => {
  test('een keuze lezen: iets onbekends wordt de standaard', () => {
    expect(leesModus('repareren', BOUW_MODI, 'beide')).toBe('repareren');
    expect(leesModus('raar', BOUW_MODI, 'beide')).toBe('beide');
    expect(leesModus(undefined, LOOT_MODI, 'zombies')).toBe('zombies');
  });

  async function werkplaatsMet(modus: 'repareren' | 'bouwen' | 'beide') {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const bouw = s.bouw;
    const v = s.vuur;
    const opslag = bouw.testGebouw('opslag', { x: v.x + 60, y: v.y + 260 });
    bouw.vulOpslag(opslag, 30);
    const wp = bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const kapot = muurStuk(t);
    bouw.raak(kapot, 50);
    // Een tekening van een stuk muur (links van het vuur).
    const spoor = [];
    for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x - 200, y: v.y - 160 + y });
    const plan = bouw.plaatsMuren(bouw.muurUitSpoor(spoor, 0))[0];
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.hamer = 'gewoon';
    o.bouwModus = modus;
    for (let i = 0; i < 90; i++) t.stap(60);
    return { t, kapot, plan, o };
  }

  test('"Bouwen": hij bouwt, maar herstelt niet', async () => {
    const { kapot, plan } = await werkplaatsMet('bouwen');
    expect(plan.hout).toBeGreaterThan(0);
    expect(kapot.leven).toBe(50);
  });

  test('"Repareren": hij herstelt, maar bouwt niet', async () => {
    const { kapot, plan } = await werkplaatsMet('repareren');
    expect(kapot.leven).toBeGreaterThan(50);
    expect(plan.hout).toBe(0);
  });

  test('"Beide": eerst herstellen', async () => {
    const { kapot } = await werkplaatsMet('beide');
    expect(kapot.leven).toBeGreaterThan(50);
  });

  test('een looter met "Bessen" plukt een struik en brengt de bessen als eten naar de proviand', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.lichamen.ruimOp();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const v = s.vuur;
    const post = s.bouw.testGebouw('verzamelpost', { x: v.x + 250, y: v.y - 160 });
    const etenVoor = s.proviand.eten;
    expect(ov.stelAan(o, post, true)).toBe(true);
    o.lootModus = 'bessen';
    const volVoor = s.bessen.aantalVol;
    for (let i = 0; i < 240 && s.proviand.eten <= etenVoor; i++) t.stap(60);
    expect(s.bessen.aantalVol).toBeLessThan(volVoor);
    expect(s.proviand.eten).toBeGreaterThan(etenVoor);
  });
});

describe('deel D: bessenstruiken', () => {
  test('de regels: plukken maakt hem leeg, na drie dagen zit hij weer vol', () => {
    const s = { x: 0, y: 0, geplukt: -1 };
    expect(pluk(s, 2, 2)).toBe(2);
    expect(vol(s)).toBe(false);
    expect(pluk(s, 2, 2)).toBe(0);
    expect(groeiTerug(s, 4, 3)).toBe(false);
    expect(groeiTerug(s, 5, 3)).toBe(true);
    expect(vol(s)).toBe(true);
  });

  test('vaste plekken (vast toeval), niet te dicht bij het kamp', () => {
    const k = { aantal: 20, zaadje: 9, breed: 4096, hoog: 4096, kanHier: () => true, kamp: { x: 2048, y: 2048 }, afstandKamp: 400, tussen: 100 };
    const a = plaatsStruiken(k);
    expect(a).toEqual(plaatsStruiken(k));
    expect(a.length).toBe(20);
    expect(a.every((p) => Math.hypot(p.x - 2048, p.y - 2048) >= 400)).toBe(true);
  });

  test('er staan struiken op de kaart; ze groeien terug bij een nieuwe dag en worden onthouden', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    expect(s.bessen.lijst.length).toBeGreaterThan(20);
    const struik = s.bessen.lijst[0];
    expect(s.bessen.pluk(struik, s.nacht)).toBe(instellingen.bessen.eten);
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as unknown as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    expect(t2.binnen.bessen.lijst[0].geplukt).toBe(struik.geplukt);
    t2.binnen.bessen.nieuweDag(struik.geplukt + instellingen.bessen.terugNaDagen);
    expect(vol(t2.binnen.bessen.lijst[0])).toBe(true);
    // Een spel met een ander aantal struiken (andere kaart): alles vol, niet vastlopen.
    t2.binnen.bessen.laad([1, 2, 3]);
    expect(t2.binnen.bessen.aantalVol).toBe(t2.binnen.bessen.lijst.length);
  });

  test('opslaan en laden: de keuzes van een overlevende', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const o = s.overlevenden.lijst.find((x: { stand: string }) => x.stand !== 'wacht');
    const v = s.vuur;
    const wp = s.bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    s.overlevenden.stelAan(o, wp, true);
    o.bouwModus = 'repareren';
    o.lootModus = 'beide';
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as unknown as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const o2 = t2.binnen.overlevenden.lijst.find((x: { naam: string }) => x.naam === o.naam);
    expect(o2.bouwModus).toBe('repareren');
    expect(o2.lootModus).toBe('beide');
  });
});
