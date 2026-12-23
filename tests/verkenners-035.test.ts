// Deel C van versie 0.35.0: verkenners. Eén per kant (noord, oost, zuid, west), aan te stellen bij de verzamelpost.
// 's Nachts buiten de kaart; 's ochtends terug om te eten en daarna weer naar buiten (slapen). Overdag melden ze een
// grote groep die vannacht van hun kant komt; 's nachts krijgt die groep een groene pijl (gemeld).
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { kantVan, type NachtPlan } from '../src/systemen/nachtplan';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const v = instellingen.verkenner;

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Een paar overlevenden in het kamp (zonder taak). */
function mensen(t: TestSpel, aantal: number): Ding[] {
  const s = t.binnen;
  while (s.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht').length < aantal) s.overlevendenErbij();
  return s.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht').slice(0, aantal);
}

describe('Verkenners: aanstellen', () => {
  it('wie geen taak heeft, is meteen verkenner; één per kant', async () => {
    const t = await startSpel();
    naarDag(t);
    const ov = t.binnen.overlevenden;
    const [a, b] = mensen(t, 2);
    expect(ov.stelAanKant(a, 0)).toBe(true);
    expect(a.verkent).toBe(0);
    expect(ov.baan(a)).toBe('verkenner');
    expect(ov.verkennerVan(0)).toBe(a);
    // Een tweede voor noord kan niet; voor oost wel.
    expect(ov.stelAanKant(b, 0)).toBe(false);
    expect(ov.stelAanKant(b, 1)).toBe(true);
    expect(b.verkent).toBe(1);
    // Weg: pas na zijn slaap.
    ov.haalWegKant(b);
    expect(b.verkent).toBe(1);
    expect(ov.doelKant(b)).toBe(null);
    expect(ov.verkennerVoor(1)).toBe(null);
  });

  it('een looter die verkenner wordt, wisselt pas na zijn slaap (de volgende ochtend)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const post = s.bouw.testGebouw('verzamelpost', { x: s.vuur.x + 260, y: s.vuur.y + 180 });
    expect(post?.af).toBe(true);
    const [a] = mensen(t, 1);
    expect(ov.stelAan(a, post, true)).toBe(true);
    expect(ov.baan(a)).toBe('looter');
    expect(ov.stelAanKant(a, 2)).toBe(true);
    expect(ov.baan(a)).toBe('looter');
    expect(ov.doelKant(a)).toBe(2);
    expect(ov.doelGebouw(a)).toBe(null);
    s.startNacht();
    expect(ov.baan(a)).toBe('looter');
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    expect(ov.baan(a)).toBe('verkenner');
    expect(a.verkent).toBe(2);
    expect(a.werkGebouw).toBe(null);
  });

  it('een verkenner die looter wordt, wisselt pas na zijn slaap (het begin van de nacht)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const post = s.bouw.testGebouw('verzamelpost', { x: s.vuur.x + 260, y: s.vuur.y + 180 });
    const [a] = mensen(t, 1);
    ov.stelAanKant(a, 3);
    expect(ov.stelAan(a, post)).toBe(true);
    expect(ov.baan(a)).toBe('verkenner');
    expect(ov.doelKant(a)).toBe(null);
    expect(ov.doelGebouw(a)).toBe(post);
    s.startNacht();
    expect(ov.baan(a)).toBe('looter');
    expect(a.verkent).toBe(null);
  });

  it('is de laatste verzamelpost weg, dan is niemand nog verkenner', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const post = s.bouw.testGebouw('verzamelpost', { x: s.vuur.x + 260, y: s.vuur.y + 180 });
    const [a] = mensen(t, 1);
    ov.stelAanKant(a, 0);
    s.bouw.weg(post);
    expect(a.verkent).toBe(null);
    expect(ov.verkennerVoor(0)).toBe(null);
  });
});

describe('Verkenners: dag en nacht', () => {
  it('de uitgang: ver weg aan zijn kant en over land; om een plateau heen wel, over de rivier niet', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const r: number[] = [];
    for (const k of [0, 1, 2, 3] as const) {
      const u = s.uitgangVan(k);
      expect(kantVan(u.x - s.vuur.x, u.y - s.vuur.y)).toBe(k);
      expect(Number.isFinite(s.stroming.afstandBij(u.x, u.y))).toBe(true);
      r.push(Math.hypot(u.x - s.vuur.x, u.y - s.vuur.y));
    }
    // Noord, zuid en west: ver weg (in het westen ligt een plateau tussen het vuur en de uitgang).
    expect(r[0]).toBeGreaterThan(700);
    expect(r[2]).toBeGreaterThan(700);
    expect(r[3]).toBeGreaterThan(700);
    // Oost: de rivier (zonder brug) houdt hem tegen.
    expect(r[1]).toBeLessThan(r[0] - 300);
  });

  it("'s nachts is een verkenner buiten de kaart: niet te zien, en het alarm haalt hem niet terug", async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const [a] = mensen(t, 1);
    ov.stelAanKant(a, 0);
    s.startNacht();
    expect(a.slaapt).toBe(true);
    expect(a.beeld.visible).toBe(false);
    expect(ov.isBuiten(a)).toBe(true);
    const u = s.uitgangVan(0);
    expect(Math.hypot(a.x - u.x, a.y - u.y)).toBeLessThan(2);
    ov.alarm();
    expect(a.alarm).toBe(false);
    expect(a.slaapt).toBe(true);
    t.stap(60 * 3);
    expect(a.slaapt).toBe(true);
  });

  // Sinds 0.44.0 (deel E) eet iedereen om 18:00, niet meer 's ochtends.
  it('om 18:00 komt hij terug om te eten en zit hij bij het vuur; om 22:00 gaat hij weer naar buiten', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const [a] = mensen(t, 1);
    ov.stelAanKant(a, 3);
    s.proviand.leg(10);
    // "Start de nacht" voor 18:00: hij eet meteen.
    s.startNacht();
    expect(a.wilEten).toBe(false);
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    // 's Ochtends blijft hij buiten slapen (hij eet niet).
    t.stap(60 * 3);
    expect(a.wilEten).toBe(false);
    expect(a.slaapt).toBe(true);
    const u = s.uitgangVan(3);
    expect(Math.hypot(a.x - u.x, a.y - u.y)).toBeLessThan(40);
    // 18:00: wakker, eten, en daarna bij het vuur zitten.
    s.naarAvond();
    t.stap(2);
    expect(a.slaapt).toBe(false);
    expect(a.wilEten).toBe(true);
    let gegeten = false;
    for (let i = 0; i < 55 && !(gegeten && a.zit && a.stand === 'thuis'); i++) {
      t.stap(60);
      if (!a.wilEten) gegeten = true;
    }
    expect(gegeten).toBe(true);
    expect(a.taak).toBe('avond');
    expect(a.zit).not.toBeNull();
    expect(Math.hypot(a.x - s.vuur.x, a.y - s.vuur.y)).toBeLessThan(250);
    // 22:00: weer naar buiten.
    s.startNacht();
    t.stap(2);
    expect(a.slaapt).toBe(true);
    const u2 = s.uitgangVan(3);
    expect(Math.hypot(a.x - u2.x, a.y - u2.y)).toBeLessThan(40);
  });
});

/** Een plan voor de komende nacht met een groep van `aantal` uit `kant`. */
function planMet(nacht: number, kant: 0 | 1 | 2 | 3, aantal: number, sluip = false): NachtPlan {
  return { nacht, hoofd: kant, verdeling: [0.25, 0.25, 0.25, 0.25], groepen: [{ kant, aantal, na: 1, sluip }], afleiding: sluip };
}

describe('Verkenners: melden', () => {
  it('in de tweede helft van de dag meldt een verkenner een grote groep van zijn kant (één keer)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const [a] = mensen(t, 1);
    ov.stelAanKant(a, 0);
    s.nachtplan = planMet(s.nacht + 1, 0, v.zietVanaf + 2);
    const meldingen: number[] = [];
    s.events.on('verkenner-melding', (k: number) => meldingen.push(k));
    s.dagKlok = instellingen.dagNacht.dagSeconden * v.meldMoment - 1;
    t.stap(30);
    expect(meldingen).toEqual([]);
    t.stap(60 * 2);
    expect(meldingen).toEqual([0]);
    t.stap(60 * 10);
    expect(meldingen).toEqual([0]);
  });

  it('geen melding zonder verkenner aan die kant, of voor een kleine groep, of voor sluipers', async () => {
    for (const [kant, aantal, sluip] of [
      [1, v.zietVanaf + 5, false],
      [0, v.zietVanaf - 1, false],
      [0, 5, true],
    ] as const) {
      const t = await startSpel();
      naarDag(t);
      const s = t.binnen;
      const [a] = mensen(t, 1);
      s.overlevenden.stelAanKant(a, 0);
      s.nachtplan = planMet(s.nacht + 1, kant, aantal, sluip);
      expect(s.verkennerMeldingen()).toEqual([]);
    }
  });

  it("'s nachts is een grote groep van zijn kant gemeld (groene pijl); een groep van een andere kant niet", async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const [a] = mensen(t, 1);
    s.overlevenden.stelAanKant(a, 0);
    const plan: NachtPlan = {
      nacht: s.nacht + 1,
      hoofd: 0,
      verdeling: [0, 0, 1, 0],
      groepen: [
        { kant: 0, aantal: v.zietVanaf, na: 1, sluip: false },
        { kant: 2, aantal: v.zietVanaf, na: 1, sluip: false },
      ],
      afleiding: false,
    };
    s.nachtplan = plan;
    s.startNacht();
    s.zombieSchade = false;
    s.held.x = 200;
    s.held.y = 200;
    t.stap(60 * 12);
    const noord = s.zombies.lijst.filter((z: Ding) => z.actief && z.groepKant === 0);
    const zuid = s.zombies.lijst.filter((z: Ding) => z.actief && z.groepKant === 2);
    expect(noord.length).toBeGreaterThan(0);
    expect(zuid.length).toBeGreaterThan(0);
    expect(noord.every((z: Ding) => z.gemeld)).toBe(true);
    expect(zuid.some((z: Ding) => z.gemeld)).toBe(false);
    // De losse zombies (geen groep) ook niet.
    expect(s.zombies.lijst.filter((z: Ding) => z.actief && z.groepKant < 0).some((z: Ding) => z.gemeld)).toBe(false);
  });
});

describe('Verkenners: opslaan', () => {
  it('verkenners (ook buiten de kaart en een geplande wissel) worden bewaard en geladen; een oud spel laadt gewoon', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const post = s.bouw.testGebouw('verzamelpost', { x: s.vuur.x + 260, y: s.vuur.y + 180 });
    const [a, b, c] = mensen(t, 3);
    ov.stelAanKant(a, 0);
    ov.stelAan(b, post, true);
    ov.stelAanKant(b, 2);
    ov.stelAanKant(c, 3);
    // a gaat buiten slapen (zoals na het eten); c blijft in het kamp.
    s.startNacht();
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    t.stap(5);
    s.verkenDag = s.nacht;
    const voor = s.maakOpslag() as Opgeslagen;
    expect(voor.verkenDag).toBe(s.nacht);
    const tekst = JSON.stringify(voor);
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    if (g.soort === 'goed') (t2.hud as Ding).verderSpelen(g.data);
    const { tijd: _a, ...vo } = voor;
    const { tijd: _b, ...na } = t2.binnen.maakOpslag() as Opgeslagen;
    expect(na).toEqual(vo);
    const ov2 = t2.binnen.overlevenden;
    expect(ov2.verkennerVan(0)?.naam).toBe(a.naam);
    expect(ov2.verkennerVan(3)?.naam).toBe(c.naam);
    // Een spel uit 0.34 (zonder verkenners) laadt gewoon.
    const oud = JSON.parse(tekst);
    delete oud.verkenDag;
    for (const o of oud.overlevenden) {
      delete o.verkent;
      delete o.geplandKant;
      delete o.buitenKaart;
    }
    const oudTekst = JSON.stringify(oud);
    const t3 = await startSpel(oudTekst);
    const g3 = ontleed(oudTekst);
    expect(g3.soort).toBe('goed');
    if (g3.soort === 'goed') (t3.hud as Ding).verderSpelen(g3.data);
    expect(t3.binnen.overlevenden.lijst.every((o: Ding) => o.verkent === null)).toBe(true);
    expect(t3.binnen.verkenDag).toBe(0);
  });

  it('testknop "Maak verkenners": vier verkenners, één per kant', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    expect(s.maakVerkenners()).toBe(4);
    for (const k of [0, 1, 2, 3] as const) expect(s.overlevenden.verkennerVan(k)).toBeTruthy();
  });
});

describe('Verkenners: testknop zonder verzamelpost', () => {
  it('"Maak verkenners" zet eerst een verzamelpost neer als die er nog niet is', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    expect(s.bouw.lijst.some((b: Ding) => b.soort === 'verzamelpost')).toBe(false);
    s.maakVerkenners();
    expect(s.bouw.lijst.some((b: Ding) => b.soort === 'verzamelpost' && b.af)).toBe(true);
  });
});
