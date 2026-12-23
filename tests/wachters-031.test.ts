// Wachters in de uitkijktoren (0.31.0, deel F): een nachttaak bij de uitkijktoren. De wachter slaapt overdag in de
// toren, eet om 18:00 bij de proviand (sinds 0.44.0; eerst 's ochtends), staat 's nachts veilig boven (zombies lopen eronder door) en ziet zombies die in
// het licht lopen. Met een radio (zeldzame buit, in de wapenkamer; de wachter haalt hem) worden die gemeld: een groene
// pijl, ook als ze daarna het donker in lopen. Zonder radio meldt hij niets. Ook: opslaan en het testmenu.
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { ontleed } from '../src/systemen/bewaren';
import { gezien, inHetLicht } from '../src/systemen/uitkijk';
import { verzameling } from '../src/systemen/verzameling';
import { RADIO_ZELD, eigenschappen } from '../src/systemen/voorwerpen';
import { BIJL_BLIJFT, DAG_VONDST } from '../src/scenes/SpelScene';
import { alsLoper, startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0): Ding {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

/** Een uitkijktoren, meteen af, op ongeveer (vuur + dx, vuur + dy). */
function bouwToren(t: TestSpel, dx: number, dy: number): Ding {
  const s = t.binnen;
  s.bouw.directBouwen = true;
  const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x + dx, y: s.vuur.y + dy });
  const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
  s.bouw.directBouwen = false;
  expect(toren?.af).toBe(true);
  return toren;
}

/** Dag 4 met overlevenden in het kamp en een uitkijktoren vlak bij het vuur (binnen het licht van het vuur). */
async function kamp() {
  const t = await startSpel();
  t.dag(4);
  t.spel.overlevendenErbij();
  t.spel.overlevendenErbij();
  const s = t.binnen;
  const ov = s.overlevenden;
  const mensen = ov.lijst.filter((o: Ding) => o.stand !== 'wacht');
  const toren = bouwToren(t, 0, -190);
  return { t, s, ov, mensen, toren };
}

/** Een zombie die stil blijft staan op (x, y). */
function zombieOp(s: Ding, x: number, y: number): Ding {
  s.extraZombies(1, true);
  const z = alsLoper(s, s.zombies.lijst.filter((x2: Ding) => x2.actief).at(-1));
  z.x = x;
  z.y = y;
  z.snelheid = 0;
  return z;
}

/** De nacht in, tot de wachter boven in zijn toren staat. */
function naarNacht(t: TestSpel, o: Ding): void {
  t.binnen.startNacht();
  for (let i = 0; i < 60 * 20 && !o.inToren; i++) t.stap(1);
  expect(o.inToren).toBe(true);
}

beforeEach(() => verzameling.wisVoorTest());

describe('de regels van het uitkijken (los van het spel)', () => {
  test('alleen binnen het zicht van een toren én in het licht', () => {
    const lichten = [{ x: 0, y: 0, straal: 100 }];
    const kijkers = [{ x: 0, y: 400, zicht: 560 }];
    expect(inHetLicht(50, 50, lichten)).toBe(true);
    expect(inHetLicht(120, 0, lichten)).toBe(false);
    // In het licht en binnen zijn zicht: gezien.
    expect(gezien(0, 50, kijkers, lichten)).toBe(true);
    // Binnen zijn zicht maar in het donker: niet.
    expect(gezien(0, 300, kijkers, lichten)).toBe(false);
    // In het licht maar te ver van de toren: niet.
    expect(gezien(0, 50, [{ x: 0, y: 700, zicht: 560 }], lichten)).toBe(false);
    // Zonder wachters: niets.
    expect(gezien(0, 0, [], lichten)).toBe(false);
  });

  test('de radio: altijd wit (sinds 0.41.0; was blauw), zonder getallen op de kaart, en een kaart in het verzamelmenu', () => {
    expect(RADIO_ZELD).toBe('gewoon');
    expect(eigenschappen('radio', RADIO_ZELD)).toEqual([]);
    expect(verzameling.heeft('radio', RADIO_ZELD)).toBe(false);
    expect(instellingen.vondsten.kansen.radio[0]).toBeLessThan(instellingen.vondsten.kansen.pistool[0]);
    // Een oude blauwe radiokaart wordt de witte.
    verzameling.wisVoorTest();
    window.localStorage.setItem('laatste-kamp.verzameling', JSON.stringify(['radio:zeldzaam']));
    expect(verzameling.heeft('radio', 'gewoon')).toBe(true);
    verzameling.wisVoorTest();
  });
});

describe('de wachter (nachttaak in de uitkijktoren)', () => {
  test('aanstellen: één wachter per toren, en het is een nachttaak', async () => {
    const { ov, mensen, toren } = await kamp();
    expect(ov.werkplekken(toren)).toBe(instellingen.wachter.plekken);
    expect(instellingen.wachter.plekken).toBe(1);
    expect(ov.stelAan(mensen[0], toren)).toBe(true);
    expect(ov.baan(mensen[0])).toBe('wachter');
    expect(ov.stelAan(mensen[1], toren)).toBe(false);
    ov.haalWeg(mensen[0], true);
    expect(ov.stelAan(mensen[1], toren)).toBe(true);
  });

  test('overdag slaapt hij in zijn toren (zijn eigen slaapplek); \'s nachts staat hij boven op wacht', async () => {
    const { t, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    expect(ov.stelAan(o, toren)).toBe(true);
    t.stap(60 * 30);
    expect(o.slaapt).toBe(true);
    expect(Math.hypot(o.x - toren.x, o.y - toren.y)).toBeLessThan(13);
    // Hij blijft van zijn tent (daar komt geen ander in).
    expect(o.tent).toBeTruthy();
    naarNacht(t, o);
    expect(o.slaapt).toBe(false);
    expect(o.beeld.visible).toBe(true);
    expect(o.x).toBe(toren.x);
    expect(o.y).toBe(toren.y);
    // Boven de toren getekend.
    expect(o.beeld.depth).toBeGreaterThan(t.binnen.bouw.hoogDiepte);
  });

  // Sinds 0.44.0 (deel E) eet iedereen om 18:00, niet meer 's ochtends.
  test('\'s ochtends slaapt hij bij zijn toren; om 18:00 komt hij eten en zit bij het vuur; om 22:00 klimt hij er weer in', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    s.proviand.leg(10);
    // De held heeft zijn eigen blikjes (dan pakt hij niets uit de proviand): zo telt alleen wat de overlevenden eten.
    s.held.eten = instellingen.eten.dragen;
    naarNacht(t, o);
    t.stap(60 * 5);
    s.nachtKlaar();
    t.stap(5);
    s.naarDag();
    // (Er past maar weinig in de kist: weer vol voor het avondeten van iedereen.)
    s.proviand.leg(10);
    const eten = s.proviand.eten;
    for (let i = 0; i < 60 * 30 && !o.slaapt; i++) t.stap(1);
    expect(o.slaapt).toBe(true);
    expect(o.wilEten).toBe(false);
    expect(s.proviand.eten).toBe(eten);
    expect(Math.hypot(o.x - toren.x, o.y - toren.y)).toBeLessThan(13);
    s.naarAvond();
    t.stap(2);
    expect(o.slaapt).toBe(false);
    expect(o.inToren).toBe(false);
    expect(o.wilEten).toBe(true);
    let gegeten = false;
    for (let i = 0; i < 60 * 55 && !(gegeten && o.zit && o.stand === 'thuis'); i++) {
      t.stap(1);
      if (!o.wilEten) gegeten = true;
    }
    expect(gegeten).toBe(true);
    expect(s.proviand.eten).toBeLessThan(eten);
    expect(o.taak).toBe('avond');
    s.startNacht();
    for (let i = 0; i < 60 * 20 && !o.inToren; i++) t.stap(1);
    expect(o.inToren).toBe(true);
  });

  test('in zijn toren is hij veilig: zombies vallen hem niet aan (ze lopen eronder door)', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    naarNacht(t, o);
    s.zombieSchade = true;
    s.zombies.ruimOp();
    const z = zombieOp(s, toren.x + 8, toren.y + 8);
    z.snelheid = 30;
    t.stap(60 * 6);
    expect(o.leven).toBe(o.max);
    expect(ov.wakker).not.toContain(o);
    expect(z.prooi).not.toBe(o);
  });
});

describe('uitkijken en melden', () => {
  test('met een radio: een zombie in het licht binnen zijn zicht wordt gemeld, en blijft gemeld in het donker', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    naarNacht(t, o);
    o.radio = true;
    s.zombieSchade = false;
    s.zombies.ruimOp();
    const licht = s.vuurLichtStraal();
    const zicht = s.bouw.zichtVan(toren);
    // In het licht van het vuur (en binnen het zicht van de toren).
    const inLicht = zombieOp(s, s.vuur.x + licht * 0.5, s.vuur.y);
    // In het donker, wel binnen zijn zicht (aan de andere kant van de toren, ver van het vuur).
    const donkerY = toren.y - zicht * 0.8;
    const inDonker = zombieOp(s, toren.x, donkerY);
    expect(Math.hypot(inDonker.x - s.vuur.x, inDonker.y - s.vuur.y)).toBeGreaterThan(licht);
    t.stap(40);
    expect(inLicht.gemeld).toBe(true);
    expect(inDonker.gemeld).toBe(false);
    // Hij loopt het donker in: hij blijft gemeld.
    inLicht.x = toren.x + 30;
    inLicht.y = donkerY;
    t.stap(40);
    expect(inLicht.gemeld).toBe(true);
    // De HUD tekent een groene pijl (buiten beeld) of een tekentje (in beeld).
    const hud = t.hud as Ding;
    const zichtbaar = (lijst: Ding[]) => lijst.filter((p) => p.visible).length;
    t.stap(2);
    expect(zichtbaar(hud.meldPijlen) + zichtbaar(hud.meldTekens)).toBeGreaterThan(0);
    // Een fakkel geeft ook licht: een zombie erbij wordt gemeld.
    s.bouw.directBouwen = true;
    const fx = toren.x - 160;
    const fy = toren.y - 160;
    const plek = s.bouw.beginPlekGebouw('fakkel', { x: fx, y: fy });
    const fakkel = s.bouw.plaatsGebouw('fakkel', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    expect(fakkel?.af).toBe(true);
    const bijFakkel = zombieOp(s, fakkel.x + 20, fakkel.y);
    t.stap(40);
    expect(bijFakkel.gemeld).toBe(true);
    // De lantaarn van de held ook.
    s.held.zetLantaarn('legendarisch');
    s.held.x = toren.x + 200;
    s.held.y = toren.y - 200;
    const bijHeld = zombieOp(s, s.held.x + 30, s.held.y);
    t.stap(40);
    expect(bijHeld.gemeld).toBe(true);
  });

  test('zonder radio meldt hij niets', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    naarNacht(t, o);
    expect(o.radio).toBe(false);
    s.zombieSchade = false;
    s.zombies.ruimOp();
    const z = zombieOp(s, s.vuur.x + 100, s.vuur.y);
    t.stap(60);
    expect(z.gemeld).toBe(false);
    const hud = t.hud as Ding;
    expect(hud.meldPijlen.filter((p: Ding) => p.visible).length + hud.meldTekens.filter((p: Ding) => p.visible).length).toBe(0);
  });
});

describe('de radio', () => {
  test('buit vanaf nacht 3; gevonden gaat hij meteen in de wapenkamer (sinds 0.41.0)', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    s.extraZombies(1, true);
    const z = s.zombies.lijst.find((x: Ding) => x.actief);
    const kans = vi.spyOn(Math, 'random').mockReturnValue(instellingen.vondsten.kansen.radio[0] / 2);
    s.zombieDood(z, 0);
    kans.mockRestore();
    expect(s.lichamen.lijst.at(-1).radio).toBe(true);
    // Met een wapenkamer neemt hij hem mee en legt hem erin als hij erlangs loopt. (De zekere witte lantaarn van dag 3
    // had hij al, anders komt die eerst.)
    s.lantaarnGehad = true;
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
    const l = s.lichamen.lijst.at(-1);
    l.radio = true;
    const vondsten: Ding[] = [];
    s.events.on('gereedschap', (...a: Ding[]) => vondsten.push(a));
    s.gelootDoor(l);
    expect(l.radio).toBe(false);
    expect(s.lichamen.lijst).not.toContain(l);
    expect(s.held.radiosMee).toBe(0);
    expect(vondsten[0]).toEqual(['radio', false, RADIO_ZELD, true]);
    expect(verzameling.heeft('radio', RADIO_ZELD)).toBe(true);
    expect(wk.radios).toBe(1);
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
  });

  test('zonder wapenkamer gaan radio\'s naar de kist bij de tent (sinds 0.41.0); er blijft niets liggen', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    const blijft: string[] = [];
    s.events.on(BIJL_BLIJFT, (naam: string) => blijft.push(naam));
    s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
    const een = s.lichamen.lijst.at(-1);
    een.radio = true;
    s.gelootDoor(een);
    expect(een.radio).toBe(false);
    s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
    const l = s.lichamen.lijst.at(-1);
    l.radio = true;
    s.gelootDoor(l);
    expect(l.radio).toBe(false);
    expect(s.lichamen.lijst).not.toContain(l);
    expect(s.kist.voorwerpen).toEqual([
      { naam: 'radio', zeld: 'gewoon' },
      { naam: 'radio', zeld: 'gewoon' },
    ]);
    expect(s.radiosBeschikbaar).toBe(2);
    expect(blijft).toEqual([]);
  });

  test('een looter brengt een radio naar de wapenkamer, en hij staat in het dagoverzicht', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    bouwMeteen(t, 'wapenkamer', 0, -320);
    const post = bouwMeteen(t, 'verzamelpost', -300, 120);
    ov.stelAan(o, post, true);
    s.lichamen.leg(post.x - 60, post.y + 90, 0, 'loper', 0, 0, 0);
    const l = s.lichamen.lijst.at(-1);
    l.radio = true;
    const vondsten: Ding[] = [];
    s.events.on(DAG_VONDST, (v: Ding) => vondsten.push(v));
    t.stap(60 * 25);
    expect(s.lichamen.lijst).not.toContain(l);
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
    s.startNacht();
    t.stap(2);
    expect(vondsten[0].voorwerpen).toEqual([{ naam: 'radio', zeld: RADIO_ZELD }]);
  });

  test('de wachter haalt overdag een radio uit de wapenkamer; geen wachter meer: de radio gaat terug', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    t.stap(60 * 30);
    expect(o.slaapt).toBe(true);
    // Testmenu "Geef radio": een wapenkamer met een radio. Hij wordt wakker en haalt hem.
    s.geefRadio();
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
    for (let i = 0; i < 60 * 60 && !o.radio; i++) t.stap(1);
    expect(o.radio).toBe(true);
    expect(s.bouw.inWapenkamers('radios')).toBe(0);
    // Daarna weer slapen in zijn toren.
    for (let i = 0; i < 60 * 60 && !o.slaapt; i++) t.stap(1);
    expect(o.slaapt).toBe(true);
    expect(Math.hypot(o.x - toren.x, o.y - toren.y)).toBeLessThan(13);
    // Geen wachter meer (meteen): de radio terug in de wapenkamer.
    ov.haalWeg(o, true);
    expect(o.radio).toBe(false);
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
  });

  test('de toren weg: de wachter heeft geen taak meer en zijn radio gaat terug', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    bouwMeteen(t, 'wapenkamer', 0, -320);
    naarNacht(t, o);
    o.radio = true;
    s.bouw.weg(toren);
    expect(ov.baan(o)).toBe(null);
    expect(o.inToren).toBe(false);
    expect(o.radio).toBe(false);
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
  });

  test('testmenu "Geef radio" \'s nachts: de wachter in zijn toren krijgt hem meteen', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    naarNacht(t, o);
    s.geefRadio();
    expect(o.radio).toBe(true);
    expect(s.bouw.inWapenkamers('radios')).toBe(0);
  });
});

describe('tikken en opslaan', () => {
  test('een tik op de uitkijktoren opent het aanstelbord; overdag kun je op elke overlevende tikken', async () => {
    const { t, ov, mensen, toren } = await kamp();
    const hud = t.hud as Ding;
    hud.toonAanstelBord(toren);
    expect(hud.aanstelBord).toBeTruthy();
    hud.sluitAanstelBord();
    // Overdag (sinds 0.31.0): ook op iemand zonder taak of met dagwerk (eerder alleen op bewakers).
    const o = mensen[1];
    expect(ov.baan(o)).toBe(null);
    expect(ov.bij(o, 20, false)).toBe(o);
    expect(ov.bij(o, 20)).toBe(null);
  });

  test('opslaan en laden: de wachter, zijn radio, radio\'s in de wapenkamer, bij de held en in een lichaam', async () => {
    const { t, s, ov, mensen, toren } = await kamp();
    const o = mensen[0];
    ov.stelAan(o, toren);
    o.radio = true;
    bouwMeteen(t, 'wapenkamer', 0, -320);
    s.bouw.legInWapenkamers('radios', 2);
    s.held.radiosMee = 1;
    s.lichamen.leg(s.vuur.x + 200, s.vuur.y + 200, 0, 'loper', 0, 0, 0);
    s.lichamen.lijst.at(-1).radio = true;
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    const s2 = t2.binnen;
    const o2 = s2.overlevenden.lijst.find((m: Ding) => m.naam === o.naam);
    expect(s2.overlevenden.baan(o2)).toBe('wachter');
    expect(o2.werkGebouw.soort).toBe('uitkijktoren');
    expect(o2.radio).toBe(true);
    expect(s2.bouw.inWapenkamers('radios')).toBe(2);
    expect(s2.held.radiosMee).toBe(1);
    expect(s2.lichamen.lijst.some((l: Ding) => l.radio)).toBe(true);
  });

  test('een ouder opgeslagen spel (zonder radio\'s) laadt gewoon', async () => {
    const { s, ov, mensen } = await kamp();
    const hut = s.bouw.testGebouw('houthakkershut', { x: s.vuur.x - 300, y: s.vuur.y });
    ov.stelAan(mensen[0], hut, true);
    const data = s.maakOpslag();
    // Zoals in 0.30.0: geen radio-velden.
    delete data.held.radiosMee;
    for (const o of data.overlevenden ?? []) delete o.radio;
    for (const l of data.lichamen ?? []) delete l.radio;
    const tekst = JSON.stringify(data);
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(10);
    const s2 = t2.binnen;
    expect(s2.held.radiosMee).toBe(0);
    expect(s2.overlevenden.lijst.every((m: Ding) => m.radio === false)).toBe(true);
    expect(s2.overlevenden.lijst.some((m: Ding) => s2.overlevenden.baan(m) === 'houthakker')).toBe(true);
  });
});
