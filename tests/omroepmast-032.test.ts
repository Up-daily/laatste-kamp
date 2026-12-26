// De omroepmast (0.32.0, deel G): schroot als buit, de mast bouwen met hout, een radio en schroot, en het alarm. Het alarm
// gaat alleen 's nachts en één keer per nacht: iedereen wordt wakker en vecht mee, wachters komen uit de torens naar het
// vuur. Verborgen: de sirene lokt extra zombies, en wie gewekt is, werkt de dag erna langzamer. Ook: opslaan.
import { describe, test, expect, vi, afterEach } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { ontleed } from '../src/systemen/bewaren';
import { kanAlarm, kanMastBouwen, schrootBuit, werkTempo } from '../src/systemen/omroep';
import { heeftVondst, legeBuit, legeDagVondst } from '../src/systemen/Taken';
import { ALARM, BUIT } from '../src/scenes/SpelScene';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const { omroepmast: mast, schroot } = instellingen;

afterEach(() => vi.restoreAllMocks());

/** De mast neerzetten zoals de speler (bouwtekening), op ongeveer (vuur + dx, vuur + dy). */
function zetMast(t: TestSpel, dx = -230, dy = -230): Ding {
  const s = t.binnen;
  const plek = s.bouw.beginPlekGebouw('omroepmast', { x: s.vuur.x + dx, y: s.vuur.y + dy });
  return s.bouw.plaatsGebouw('omroepmast', plek.gx, plek.gy);
}

/** Dag 4 met twee overlevenden (zonder taak) in het kamp. */
async function kamp() {
  const t = await startSpel();
  t.dag(4);
  t.spel.overlevendenErbij();
  const s = t.binnen;
  const ov = s.overlevenden;
  const mensen = ov.lijst.filter((o: Ding) => o.stand !== 'wacht');
  expect(mensen.length).toBeGreaterThanOrEqual(2);
  return { t, s, ov, mensen };
}

describe('de regels (los van het spel)', () => {
  test('schroot: pas vanaf schroot.vanafNacht, met een kans, 1 tot 2 stuks', () => {
    expect(schrootBuit(schroot.vanafNacht - 1, () => 0)).toBe(0);
    expect(schrootBuit(schroot.vanafNacht, () => 0)).toBe(schroot.aantal[0]);
    expect(schrootBuit(schroot.vanafNacht, () => 0.999)).toBe(0);
    const reeks = [0, 0.99];
    expect(schrootBuit(5, () => reeks.shift() ?? 0)).toBe(schroot.aantal[1]);
  });

  test('de mast bouwen: hakbijl, een radio en genoeg schroot; één per kamp; "Direct bouwen" zonder radio en schroot', () => {
    const goed = { bijl: true, mastStaat: false, radios: 1, schroot: mast.schroot, direct: false };
    expect(kanMastBouwen(goed)).toBe(true);
    expect(kanMastBouwen({ ...goed, bijl: false })).toBe(false);
    expect(kanMastBouwen({ ...goed, radios: 0 })).toBe(false);
    expect(kanMastBouwen({ ...goed, schroot: mast.schroot - 1 })).toBe(false);
    expect(kanMastBouwen({ ...goed, mastStaat: true })).toBe(false);
    expect(kanMastBouwen({ ...goed, radios: 0, schroot: 0, direct: true })).toBe(true);
  });

  test('het alarm: alleen \'s nachts, met een mast die af is, één keer per nacht', () => {
    expect(kanAlarm(true, true, 4, 0)).toBe(true);
    expect(kanAlarm(false, true, 4, 0)).toBe(false);
    expect(kanAlarm(true, false, 4, 0)).toBe(false);
    expect(kanAlarm(true, true, 4, 4)).toBe(false);
    expect(kanAlarm(true, true, 5, 4)).toBe(true);
  });

  test('wie gewekt is, werkt langzamer; looters nemen schroot mee (het telt als vondst)', () => {
    expect(werkTempo(true)).toBe(mast.moeFactor);
    expect(werkTempo(false)).toBe(1);
    expect(mast.moeFactor).toBeLessThan(1);
    expect(legeBuit().schroot).toBe(0);
    expect(heeftVondst({ ...legeDagVondst(), schroot: 1 })).toBe(true);
  });
});

describe('schroot in het spel', () => {
  test('looten: schroot naar de teller (de eerste keer), en het staat in het buit-tekstje', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.lantaarnGehad = true;
    s.bijlGehad = true;
    s.tweedeBijl = true;
    s.hamerGehad = true;
    s.houweelGehad = true;
    const buit: Ding[] = [];
    s.events.on(BUIT, (...a: Ding[]) => buit.push(a));
    s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 3, 0, 0);
    const l = s.lichamen.lijst.at(-1);
    const toeval = vi.spyOn(Math, 'random').mockReturnValue(0.01);
    s.gelootDoor(l);
    toeval.mockRestore();
    expect(s.schroot).toBe(schroot.aantal[0]);
    expect(buit[0][8]).toBe(schroot.aantal[0]);
    expect(t.hud).toBeTruthy();
  });

  test('"Geef schroot" en game over (dan weer 0)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.geefSchroot();
    expect(s.schroot).toBe(instellingen.testmenu.extraSchroot);
    s.opnieuw();
    expect(s.schroot).toBe(0);
  });
});

describe('de omroepmast bouwen', () => {
  test('met de radio van de held en schroot: die gaan er bij het plaatsen af; er kan er maar één staan', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.bijlGehad = true;
    s.held.radiosMee = 1;
    s.schroot = mast.schroot + 2;
    const b = zetMast(t);
    expect(b).toBeTruthy();
    expect(b.soort).toBe('omroepmast');
    expect(b.af).toBe(false);
    expect(b.nodig).toBe(mast.hout);
    expect(s.held.radiosMee).toBe(0);
    expect(s.schroot).toBe(2);
    expect(b.radios).toBe(1);
    expect(b.schroot).toBe(mast.schroot);
    // Een tweede kan niet.
    s.held.radiosMee = 1;
    s.schroot = mast.schroot;
    expect(zetMast(t, 230, 230)).toBeNull();
    expect(s.held.radiosMee).toBe(1);
    // Een tekening (nog niet af): geen alarm.
    s.startNacht();
    t.stap(2);
    expect(s.alarm()).toBe(false);
  });

  test('zonder radio of zonder genoeg schroot: niets', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.schroot = mast.schroot;
    expect(zetMast(t)).toBeNull();
    expect(s.schroot).toBe(mast.schroot);
    s.held.radiosMee = 1;
    s.schroot = mast.schroot - 1;
    expect(zetMast(t)).toBeNull();
    expect(s.held.radiosMee).toBe(1);
  });

  test('de radio mag ook uit een wapenkamer komen; weghalen geeft de radio en het schroot terug', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const wk = s.bouw.testGebouw('wapenkamer', { x: s.vuur.x, y: s.vuur.y + 320 });
    s.bouw.legInWapenkamers('radios', 1, undefined, wk, true);
    s.schroot = mast.schroot;
    const b = zetMast(t);
    expect(b).toBeTruthy();
    expect(s.bouw.inWapenkamers('radios')).toBe(0);
    expect(s.schroot).toBe(0);
    s.bouw.weg(b);
    expect(s.bouw.omroepmast).toBeNull();
    expect(s.schroot).toBe(mast.schroot);
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
  });

  test('weghalen zonder wapenkamer: de radio gaat naar de kist bij de tent (sinds 0.41.0; eerst naar de held)', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.held.radiosMee = 1;
    s.schroot = mast.schroot;
    const b = zetMast(t);
    s.bouw.weg(b);
    expect(s.held.radiosMee).toBe(0);
    expect(s.kist.voorwerpen).toEqual([{ naam: 'radio', zeld: 'gewoon' }]);
    expect(s.radiosBeschikbaar).toBe(1);
    expect(s.schroot).toBe(mast.schroot);
  });

  test('"Direct bouwen" (en "Bouw omroepmast"): meteen af, zonder radio of schroot, en weghalen geeft niets', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.bouwOmroepmast();
    const b = s.bouw.omroepmast;
    expect(b?.af).toBe(true);
    expect(b.radios ?? 0).toBe(0);
    expect(s.schroot).toBe(0);
    s.bouw.weg(b);
    expect(s.schroot).toBe(0);
    expect(s.held.radiosMee).toBe(0);
  });

  test('de mast is vast: hij staat in de weg zoals de andere gebouwen', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.bouwOmroepmast();
    const b = s.bouw.omroepmast;
    expect(s.bouw.werkVastBij).toBeTypeOf('function');
    // Een tik op de mast vindt hem (om het bord te openen).
    expect(s.bouw.omroepmastBij({ x: b.x, y: b.y }, 40)).toBe(b);
    expect(s.bouw.vastRechts('omroepmast')).toBeGreaterThan(0);
  });
});

describe('het alarm', () => {
  test('overdag kan het niet; \'s nachts: iedereen wakker, vecht mee bij het vuur, extra zombies, één keer per nacht', async () => {
    const { t, s, ov, mensen } = await kamp();
    s.bouwOmroepmast();
    expect(s.alarm()).toBe(false);
    s.startNacht();
    t.stap(60 * 3);
    // Zonder taak slapen ze 's nachts.
    for (let i = 0; i < 60 * 20 && !mensen.every((o: Ding) => o.slaapt); i++) t.stap(1);
    expect(mensen.every((o: Ding) => o.slaapt)).toBe(true);
    const gemeld: number[] = [];
    s.events.on(ALARM, (n: number) => gemeld.push(n));
    const voor = s.zombies.lijst.filter((z: Ding) => z.actief).length;
    expect(s.alarm()).toBe(true);
    expect(gemeld).toEqual([mensen.length]);
    const na = s.zombies.lijst.filter((z: Ding) => z.actief).length;
    expect(na - voor).toBe(mast.extraZombies);
    for (const o of mensen) {
      expect(o.alarm).toBe(true);
      expect(o.slaapt).toBe(false);
      expect(o.gewekt).toBe(true);
      expect(o.taak).toBe('vuur');
      expect(o.pistool).toBe(false); // (sinds 0.38.0 geen gratis kogels: zonder pistool vecht hij met een mes)
    }
    expect(ov.wakker.filter((o: Ding) => o.stand !== 'wacht').length).toBe(mensen.length);
    // Ze lopen naar het vuur en blijven daar (niet terug naar hun tent).
    t.stap(60 * 8);
    for (const o of mensen) {
      expect(Math.hypot(o.x - s.vuur.x, o.y - s.vuur.y)).toBeLessThan(160);
      expect(o.slaapt).toBe(false);
    }
    // Nog een keer deze nacht: nee.
    expect(s.alarm()).toBe(false);
  });

  test('een wachter komt uit zijn toren naar het vuur', async () => {
    const { t, s, ov, mensen } = await kamp();
    s.bouwOmroepmast();
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x, y: s.vuur.y - 190 });
    const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    const o = mensen[0];
    expect(ov.stelAan(o, toren)).toBe(true);
    s.startNacht();
    for (let i = 0; i < 60 * 20 && !o.inToren; i++) t.stap(1);
    expect(o.inToren).toBe(true);
    s.alarm();
    expect(o.inToren).toBe(false);
    expect(o.gewekt).toBe(false); // hij was al wakker (op wacht)
    t.stap(60 * 8);
    expect(o.inToren).toBe(false);
    expect(Math.hypot(o.x - s.vuur.x, o.y - s.vuur.y)).toBeLessThan(160);
    expect(ov.melders.length).toBe(0);
  });

  test('de dag erna is wie gewekt werd moe (langzamer); de nacht daarna niet meer', async () => {
    const { t, s, mensen } = await kamp();
    s.bouwOmroepmast();
    s.startNacht();
    t.stap(30);
    s.alarm();
    s.nachtKlaar();
    t.stap(5);
    s.naarDag();
    t.stap(5);
    for (const o of mensen) {
      expect(o.alarm).toBe(false);
      expect(o.moe).toBe(true);
      expect(o.gewekt).toBe(false);
    }
    // Moe: hij loopt langzamer (het lopen krijgt een lagere snelheid mee).
    const o = mensen[0];
    const ov = s.overlevenden;
    const loop = vi.spyOn(ov as Ding, 'loop');
    o.stand = 'loopt';
    o.route = [];
    o.denk = 99;
    o.doel.x = o.x + 300;
    o.doel.y = o.y;
    t.stap(2);
    const snelheid = () => (loop.mock.calls.filter((c: Ding) => c[0] === o).at(-1) as Ding)[2];
    expect(snelheid()).toBeCloseTo(instellingen.overlevenden.snelheid * mast.moeFactor);
    o.moe = false;
    o.stand = 'loopt';
    o.denk = 99;
    t.stap(2);
    expect(snelheid()).toBeCloseTo(instellingen.overlevenden.snelheid);
    o.moe = true;
    s.startNacht();
    t.stap(2);
    expect(mensen.every((m: Ding) => !m.moe)).toBe(true);
  });
});

describe('opslaan', () => {
  test('schroot, de mast, het alarm van deze nacht en wie gewekt is', async () => {
    const { t, s, mensen } = await kamp();
    s.schroot = mast.schroot + 3;
    s.bouwOmroepmast();
    s.startNacht();
    t.stap(5);
    expect(s.alarm()).toBe(true);
    const tekst = JSON.stringify(s.maakOpslag());
    const data = ontleed(tekst).data as Ding;
    expect(data.schroot).toBe(mast.schroot + 3);
    expect(data.alarmNacht).toBe(s.nacht);
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    const s2 = t2.binnen;
    expect(s2.schroot).toBe(mast.schroot + 3);
    expect(s2.alarmNacht).toBe(s.nacht);
    expect(s2.bouw.omroepmast?.af).toBe(true);
    // De nacht gaat verder: het alarm ging al, iedereen is nog wakker en vecht mee.
    const namen = mensen.map((o: Ding) => o.naam);
    const terug = s2.overlevenden.lijst.filter((o: Ding) => namen.includes(o.naam));
    expect(terug.length).toBe(mensen.length);
    for (const o of terug) {
      expect(o.alarm).toBe(true);
      expect(o.gewekt).toBe(true);
    }
    expect(s2.alarm()).toBe(false);
  });

  test('een mast als tekening bewaart zijn radio en schroot (weghalen na laden geeft ze terug)', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.held.radiosMee = 1;
    s.schroot = mast.schroot;
    expect(zetMast(t)).toBeTruthy();
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    const s2 = t2.binnen;
    const b2 = s2.bouw.omroepmast;
    expect(b2.radios).toBe(1);
    expect(b2.schroot).toBe(mast.schroot);
    s2.bouw.weg(b2);
    expect(s2.schroot).toBe(mast.schroot);
    expect(s2.radiosBeschikbaar).toBe(1);
  });

  test('een oud spel (zonder schroot en alarm) laadt gewoon', async () => {
    const t = await startSpel();
    t.dag(3);
    const data = t.binnen.maakOpslag() as Ding;
    delete data.schroot;
    delete data.alarmNacht;
    const tekst = JSON.stringify(data);
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    expect(t2.binnen.schroot).toBe(0);
    expect(t2.binnen.alarmNacht).toBe(0);
  });
});
