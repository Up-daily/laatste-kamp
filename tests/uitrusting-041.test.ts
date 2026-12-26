// Uitrusting en voorwerpen (0.41.0, deel B): vaste vakjes voor de held, "vol" bestaat niet meer (alles gaat naar de
// opslag: de wapenkamers, anders de kist bij de tent), de keuze bij iets beters, werkers die het slechtste gereedschap
// pakken, kleding voor overlevenden, één tabel met kansen, en opslaan.
import { describe, test, expect, beforeEach } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { trede, wapenVan, type Voorwerp } from '../src/systemen/voorwerpen';
import { verzameling } from '../src/systemen/verzameling';
import { ontleed } from '../src/systemen/bewaren';
import { kleurGewichten, legInVoorraad, overlevendeWapen, pantserLeven, rolVondsten, schoenenKeer, vakVan, vraagKeuze, type Bak } from '../src/systemen/uitrusting';
import { KEUZE } from '../src/scenes/SpelScene';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Een vast toeval (zodat de tests altijd hetzelfde doen). */
function toeval(zaad: number): () => number {
  let x = zaad;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0): Ding {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

function loot(t: TestSpel, vul: (l: Ding) => void = () => {}): Ding {
  const s = t.binnen;
  s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
  const l = s.lichamen.lijst.at(-1);
  vul(l);
  s.gelootDoor(l);
  return l;
}

beforeEach(() => verzameling.wisVoorTest());

describe('de regels (los van het spel)', () => {
  test('vakjes, en wanneer de held kiest', () => {
    expect(vakVan('sniper')).toBe('vuurwapen');
    expect(vakVan('pistool')).toBe('vuurwapen');
    expect(vakVan('radio')).toBe(null);
    expect(vakVan('schep')).toBe(null);
    expect(vakVan('schoenen')).toBe('schoenen');
    // Beter: kiezen. Slechter of even goed: niet. Een ander soort vuurwapen (even goed of beter): wel.
    expect(vraagKeuze({ naam: 'bijl', zeld: 'zeldzaam' }, { naam: 'bijl', zeld: 'gewoon' })).toBe(true);
    expect(vraagKeuze({ naam: 'bijl', zeld: 'gewoon' }, { naam: 'bijl', zeld: 'gewoon' })).toBe(false);
    expect(vraagKeuze({ naam: 'sniper', zeld: 'gewoon' }, { naam: 'pistool', zeld: 'gewoon' })).toBe(true);
    expect(vraagKeuze({ naam: 'sniper', zeld: 'gewoon' }, { naam: 'pistool', zeld: 'zeldzaam' })).toBe(false);
    // Kleding: schoenen sneller, bodyarmor meer leven, per kleur meer.
    expect(schoenenKeer(null)).toBe(1);
    expect(schoenenKeer('legendarisch')).toBeGreaterThan(schoenenKeer('gewoon'));
    expect(pantserLeven('zeldzaam')).toBe(instellingen.uitrusting.pantser[2]);
  });

  test('kleuren: elke 10 nachten schuift er wat van wit naar de hogere kleuren', () => {
    const begin = kleurGewichten(1);
    expect(begin).toEqual(instellingen.vondsten.kleur);
    const later = kleurGewichten(25);
    expect(later[0]).toBeLessThan(begin[0]);
    expect(later.reduce((a, b) => a + b, 0)).toBeCloseTo(begin.reduce((a, b) => a + b, 0));
    expect(later[4]).toBeGreaterThan(begin[4]);
  });

  test('één tabel met kansen: niets voor zijn nacht, een kolos vaker, een baas altijd iets van minstens blauw', () => {
    const r = toeval(7);
    // Nacht 1: geen sniper, demper, radio, bodyarmor.
    for (let i = 0; i < 4000; i++) for (const v of rolVondsten(1, 'loper', r)) expect(['pistool', 'bijl', 'mes', 'lantaarn', 'hamer', 'houweel']).toContain(v.naam);
    let loper = 0;
    let kolos = 0;
    for (let i = 0; i < 20000; i++) {
      loper += rolVondsten(6, 'loper', r).length;
      kolos += rolVondsten(6, 'kolos', r).length;
    }
    expect(kolos / loper).toBeGreaterThan(1.7);
    expect(kolos / loper).toBeLessThan(2.3);
    for (let i = 0; i < 300; i++) {
      const baas = rolVondsten(6, 'baas', r);
      expect(baas.length).toBeGreaterThanOrEqual(1);
      const extra = baas[baas.length - 1];
      expect(trede(extra.zeld)).toBeGreaterThanOrEqual(instellingen.vondsten.baasMinstens);
      expect(['radio', 'schep']).not.toContain(extra.naam);
    }
  });

  test('de voorraad: eerst de wapenkamer, dan de kist; zit alles vol, dan toch in de kist (er gaat niets verloren)', () => {
    const wk: Bak = { voorwerpen: [] };
    const kist: Bak = { voorwerpen: [] };
    const bakken = [
      { bak: wk, max: 2 },
      { bak: kist, max: 1 },
    ];
    const v: Voorwerp = { naam: 'mes', zeld: 'gewoon' };
    expect(legInVoorraad(bakken, v)).toBe(wk);
    expect(legInVoorraad(bakken, v)).toBe(wk);
    expect(legInVoorraad(bakken, v)).toBe(kist);
    expect(legInVoorraad(bakken, v)).toBe(kist);
    expect(wk.voorwerpen.length + kist.voorwerpen.length).toBe(4);
  });

  test('een overlevende met een sniper reikt verder en doet meer schade; met een wit pistool zoals altijd', () => {
    const basis = instellingen.overlevenden.wapen;
    expect(overlevendeWapen(null)).toBe(basis);
    expect(overlevendeWapen({ naam: 'pistool', zeld: 'gewoon' })).toBe(basis);
    const sniper = overlevendeWapen({ naam: 'sniper', zeld: 'gewoon' });
    expect(sniper.bereik).toBeGreaterThan(basis.bereik);
    expect(sniper.schade).toBeGreaterThan(basis.schade);
    expect(sniper.aanvallenPerSeconde).toBeLessThan(basis.aanvallenPerSeconde);
  });
});

describe('de held en de kist', () => {
  test('een kist bij je tent vanaf het begin; bij game over blijft hij staan, leeg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const tent = s.tenten.lijst[0];
    expect(Math.hypot(s.kist.x - tent.x, s.kist.y - tent.y)).toBeLessThan(80);
    s.legInVoorraad({ naam: 'hamer', zeld: 'episch' });
    expect(s.kist.voorwerpen.length).toBe(1);
    s.opnieuw();
    t.stap(3);
    expect(s.kist.voorwerpen.length).toBe(0);
    expect(Math.hypot(s.kist.x - s.tenten.lijst[0].x, s.kist.y - s.tenten.lijst[0].y)).toBeLessThan(80);
  });

  test('een leeg vakje: meteen aan; een demper niet (die kies je zelf); uitdoen gaat naar de kist', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(1);
    const keuzes: Ding[] = [];
    s.events.on(KEUZE, (v: Ding) => keuzes.push(v));
    loot(t, (l) => l.extra.push({ naam: 'schoenen', zeld: 'ongewoon' }));
    expect(s.held.uit.schoenen).toBe('ongewoon');
    loot(t, (l) => l.extra.push({ naam: 'demper', zeld: 'gewoon' }));
    expect(s.held.uit.demper).toBe(null);
    expect(keuzes).toEqual([{ naam: 'demper', zeld: 'gewoon' }]);
    expect(s.rustUit({ naam: 'demper', zeld: 'gewoon' })).toBe(true);
    // Met een demper: minder geluid, iets minder schade.
    expect(s.held.wapenMet('pistool').geluid).toBeLessThan(wapenVan('pistool', 'gewoon').geluid);
    expect(s.held.wapenMet('pistool').schade).toBeLessThan(wapenVan('pistool', 'gewoon').schade);
    expect(s.legAf('schoenen')).toBe(true);
    expect(s.held.uit.schoenen).toBe(null);
    expect(s.kist.voorwerpen).toContainEqual({ naam: 'schoenen', zeld: 'ongewoon' });
    // Het vuurwapen en het mes houdt hij altijd.
    expect(s.legAf('vuurwapen')).toBe(false);
    expect(s.legAf('mes')).toBe(false);
  });

  test('bodyarmor geeft meteen extra leven; een sniper komt in het vuurwapenvak', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const voor = s.held.volMax;
    s.legInVoorraad({ naam: 'pantser', zeld: 'zeldzaam' });
    expect(s.rustUit({ naam: 'pantser', zeld: 'zeldzaam' })).toBe(true);
    expect(s.held.volMax).toBe(voor + instellingen.uitrusting.pantser[2]);
    s.legInVoorraad({ naam: 'sniper', zeld: 'gewoon' });
    expect(s.rustUit({ naam: 'sniper', zeld: 'gewoon' })).toBe(true);
    expect(s.held.vuurwapenNaam).toBe('sniper');
    expect(s.held.wapenMet('pistool').bereik).toBeGreaterThan(instellingen.overlevenden.wapen.bereik);
    // Het oude pistool ligt in de kist.
    expect(s.kist.voorwerpen).toContainEqual({ naam: 'pistool', zeld: 'gewoon' });
  });

  test('de zekere witte hamer rond dag 2', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(1);
    loot(t);
    expect(s.held.uit.hamer).toBe(null);
    t.dag(instellingen.vondsten.hamerOpDag);
    loot(t);
    expect(s.held.uit.hamer).toBe('gewoon');
    loot(t);
    expect(s.kist.voorwerpen.filter((v: Voorwerp) => v.naam === 'hamer').length).toBe(0);
  });

  test('een wapenkamer weghalen: wat erin lag gaat naar de kist (er verdwijnt niets)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(2);
    const wk = bouwMeteen(t, 'wapenkamer', 220);
    s.legInVoorraad({ naam: 'rugtas', zeld: 'episch' });
    s.legInVoorraad({ naam: 'mes', zeld: 'zeldzaam' });
    expect(wk.voorwerpen.length).toBe(2);
    s.bouw.weg(wk);
    expect(s.kist.voorwerpen).toEqual([
      { naam: 'rugtas', zeld: 'episch' },
      { naam: 'mes', zeld: 'zeldzaam' },
    ]);
  });

  test('het bord "Uitrusting" en de keuze; het testmenu geeft van elk voorwerp één', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const hud = t.hud as Ding;
    s.geefVoorwerpen();
    expect(s.voorraadVoorwerpen.length).toBe(13); // (sinds 0.58.0 met het houweel)
    hud.toonUitrustBord();
    expect(hud.uitrustBord).toBeTruthy();
    hud.sluitUitrustBord();
    expect(hud.uitrustBord).toBe(null);
    hud.vondst?.weg(true, true);
    hud.vondstRij.length = 0;
    hud.keuzeGevonden({ naam: 'bijl', zeld: 'episch' }, true);
    expect(hud.keuzeBord).toBeTruthy();
    // Een vondst wacht tot de keuze weg is.
    hud.ietsGevonden('lantaarn', false, 'gewoon');
    expect(hud.vondstRij.length).toBe(1);
  });
});

describe('werkers en overlevenden', () => {
  test('een bewaker pakt het slechtste vuurwapen; weghalen geeft het terug met zijn kleur', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const [a] = ov.lijst.filter((o: Ding) => o.stand !== 'wacht');
    const barak = bouwMeteen(t, 'barak', -260);
    const wk = bouwMeteen(t, 'wapenkamer', 220);
    wk.voorwerpen.push({ naam: 'pistool', zeld: 'episch' }, { naam: 'pistool', zeld: 'ongewoon' });
    expect(ov.stelAan(a, barak)).toBe(true);
    expect(a.wapen).toEqual({ naam: 'pistool', zeld: 'ongewoon' });
    expect(wk.voorwerpen).toEqual([{ naam: 'pistool', zeld: 'episch' }]);
    ov.haalWeg(a, true);
    expect(a.wapen).toBe(null);
    expect(s.voorraadVoorwerpen).toContainEqual({ naam: 'pistool', zeld: 'ongewoon' });
  });

  test('een houthakker pakt de slechtste hakbijl uit de kist (de held houdt de beste)', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    const hut = bouwMeteen(t, 'houthakkershut', -260, 80);
    s.legInVoorraad({ naam: 'bijl', zeld: 'episch' });
    s.legInVoorraad({ naam: 'bijl', zeld: 'gewoon' });
    expect(ov.stelAan(o, hut, true)).toBe(true);
    t.stap(60 * 20);
    expect(o.bijl).toBe(true);
    expect(o.bijlZeld).toBe('gewoon');
    expect(s.kist.voorwerpen).toEqual([{ naam: 'bijl', zeld: 'episch' }]);
  });

  test('een bouwer haalt een hamer', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    const wp = bouwMeteen(t, 'werkplaats', -260, 80);
    s.legInVoorraad({ naam: 'hamer', zeld: 'zeldzaam' });
    s.legInVoorraad({ naam: 'hamer', zeld: 'ongewoon' });
    expect(ov.stelAan(o, wp, true)).toBe(true);
    t.stap(60 * 20);
    expect(o.hamer).toBe('ongewoon');
  });

  test('kleding geven en terugnemen; bodyarmor geeft extra leven; het blijft bewaard', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const o = s.overlevenden.lijst.find((m: Ding) => m.stand !== 'wacht');
    const voor = o.max;
    s.legInVoorraad({ naam: 'pantser', zeld: 'zeldzaam' });
    s.legInVoorraad({ naam: 'schoenen', zeld: 'gewoon' });
    expect(s.geefKleding(o, { naam: 'pantser', zeld: 'zeldzaam' })).toBe(true);
    expect(s.geefKleding(o, { naam: 'schoenen', zeld: 'gewoon' })).toBe(true);
    expect(o.max).toBe(voor + instellingen.uitrusting.pantser[2]);
    expect(s.kist.voorwerpen.length).toBe(0);
    // Op zijn bord staat zijn kleding.
    (t.hud as Ding).toonMensBord(o);
    expect((t.hud as Ding).mensBord).toBeTruthy();
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const o2 = t2.binnen.overlevenden.lijst.find((m: Ding) => m.naam === o.naam);
    expect(o2.kleding.pantser).toBe('zeldzaam');
    expect(o2.kleding.schoenen).toBe('gewoon');
    expect(o2.max).toBe(voor + instellingen.uitrusting.pantser[2]);
    // Terugnemen: naar de kist.
    expect(s.neemKleding(o, 'pantser')).toBe(true);
    expect(o.max).toBe(voor);
    expect(s.kist.voorwerpen).toEqual([{ naam: 'pantser', zeld: 'zeldzaam' }]);
  });
});
