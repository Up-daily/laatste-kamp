// Deel D van versie 0.36.0: de commandeur. Eén overlevende, gepromoveerd bij de barak. Hij vecht niet: 's nachts staat
// hij bij het vuur en verdeelt hij de bewakers over de kanten waar zombies gespot zijn (gemeld door een wachter met
// radio of een verkenner, of in zicht van een bewaker). Op zijn bord: instructies voor alle bewakers (op welke zombie
// eerst, hoe ver van hun post, wanneer kogels halen). Elke commandeur heeft één specialiteit. Sinds 0.47.0 kan niet
// iedereen het meer worden (zie commandeur-047): hier maakt alsCommandeur iemand eerst een commandeur, met een radio.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { kantVan } from '../src/systemen/nachtplan';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { volleBalk, zakHonger } from '../src/systemen/honger';
import {
  AFWIJKEN,
  DOEL_KEUZES,
  KOGEL_GRENZEN,
  SPECIALITEITEN,
  doelScore,
  isBevelen,
  kiesSpecialiteit,
  mengToeval,
  nieuwGespot,
  standaardBevelen,
  telGespot,
  verdeelBewakers,
  volgende,
} from '../src/systemen/commandeur';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const c = instellingen.commandeur;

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

/**
 * Sinds 0.47.0 (deel G) kan niet iedereen commandeur worden: maak van iemand een commandeur (zoals hij naar het vuur
 * kwam), met een radio (zonder radio werkt hij niet).
 */
function alsCommandeur(o: Ding): Ding {
  o.kanBevelen = true;
  o.radio = true;
  return o;
}

/** Een barak bij het kamp (meteen af). */
function barak(t: TestSpel): Ding {
  const s = t.binnen;
  const b = s.bouw.testGebouw('barak', { x: s.vuur.x + 300, y: s.vuur.y + 260 });
  expect(b?.af).toBe(true);
  return b;
}

/** Iemand bewaker maken (met een pistool uit de wapenkamer), meteen. */
function bewaker(t: TestSpel, o: Ding, b: Ding): void {
  t.binnen.geefPistool();
  expect(t.binnen.overlevenden.stelAan(o, b, true)).toBe(true);
  expect(t.binnen.overlevenden.baan(o)).toBe('bewaker');
}

/** Een zombie die stil blijft staan op (x, y). */
function zombieOp(s: Ding, x: number, y: number): Ding {
  s.extraZombies(1, true);
  const z = s.zombies.lijst.filter((x2: Ding) => x2.actief).at(-1);
  z.x = x;
  z.y = y;
  z.snelheid = 0;
  return z;
}

/** Alle zombies van de golf weg, ook die nog zouden komen (zodat alleen de zombies van de test tellen). */
function geenZombies(s: Ding): void {
  s.zombies.ruimOp();
}

describe('Commandeur: de regels (zonder het spel)', () => {
  it('verdeelt bewakers over de kanten waar iets gespot is', () => {
    expect(verdeelBewakers([0, 0, 0, 0], 4)).toEqual([0, 0, 0, 0]);
    expect(verdeelBewakers([5, 0, 0, 0], 3)).toEqual([3, 0, 0, 0]);
    // Elke kant met iets gespot krijgt er eerst één, de rest naar verhouding.
    expect(verdeelBewakers([10, 2, 0, 0], 3)).toEqual([2, 1, 0, 0]);
    expect(verdeelBewakers([0, 4, 0, 4], 4)).toEqual([0, 2, 0, 2]);
    // Te weinig bewakers: de drukste kant eerst.
    expect(verdeelBewakers([2, 0, 9, 0], 1)).toEqual([0, 0, 1, 0]);
    expect(verdeelBewakers([1, 3, 2, 0], 2)).toEqual([0, 1, 1, 0]);
    // Altijd precies n (als er iets gespot is).
    for (const g of [[1, 1, 1, 1], [7, 0, 3, 1], [0, 0, 0, 12]]) for (let n = 1; n <= 9; n++) expect(verdeelBewakers(g, n).reduce((a, b) => a + b, 0)).toBe(n);
  });

  it('kiest het doel: snelste, sterkste, minste leven', () => {
    expect(doelScore('snelst', 90, 10)).toBeGreaterThan(doelScore('snelst', 50, 10));
    expect(doelScore('sterkst', 50, 30)).toBeGreaterThan(doelScore('sterkst', 50, 10));
    expect(doelScore('zwakst', 50, 5)).toBeGreaterThan(doelScore('zwakst', 50, 20));
    expect(doelScore('dichtst', 90, 99)).toBe(doelScore('dichtst', 10, 1));
  });

  it('instructies: wisselen in een rondje, geldig of niet, specialiteit uit toeval', () => {
    expect(volgende(DOEL_KEUZES, 'dichtst')).toBe('snelst');
    expect(volgende(DOEL_KEUZES, 'zwakst')).toBe('dichtst');
    expect(volgende(AFWIJKEN, 'groot')).toBe('klein');
    expect(volgende(KOGEL_GRENZEN, 75)).toBe(0);
    expect(isBevelen(standaardBevelen())).toBe(true);
    expect(isBevelen({ doel: 'sterkst', afwijken: 'groot', kogels: 50 })).toBe(true);
    expect(isBevelen({ doel: 'raar', afwijken: 'groot', kogels: 50 })).toBe(false);
    expect(isBevelen({ doel: 'sterkst', afwijken: 'groot', kogels: 33 })).toBe(false);
    expect(isBevelen(null)).toBe(false);
    expect(kiesSpecialiteit(0)).toBe('leiding');
    expect(kiesSpecialiteit(0.5)).toBe('training');
    expect(kiesSpecialiteit(0.999)).toBe('zuinig');
    expect(mengToeval(1, 2, 3)).toBe(mengToeval(1, 2, 3));
    expect(mengToeval(1, 2, 3)).not.toBe(mengToeval(1, 2, 4));
    for (let i = 0; i < 50; i++) {
      const r = mengToeval(i, 99);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
    }
  });

  it('telt alleen wat gespot is: gemeld, of in zicht van een bewaker', () => {
    const vuur = { x: 1000, y: 1000 };
    const z = (x: number, y: number, gemeld = false, actief = true, vluchtend = false) => ({ x, y, gemeld, actief, vluchtend });
    const zombies = [
      z(1000, 400, true), // noord, gemeld
      z(1600, 1000), // oost, niet gemeld en ver van de bewaker: telt niet
      z(1000, 1500), // zuid, vlak bij de bewaker: telt
      z(400, 1000, true, false), // west, gemeld maar niet actief: telt niet
      z(400, 1010, true, true, true), // west, gemeld maar op de vlucht: telt niet
    ];
    const g = telGespot(zombies, [{ x: 1000, y: 1400 }], c.zicht, vuur, nieuwGespot());
    expect(g.aantal).toEqual([1, 0, 1, 0]);
    expect(g.totaal).toBe(2);
    expect(g.sy[2]).toBe(1500);
  });
});

describe('Commandeur: promoveren', () => {
  it('wie geen taak heeft, is meteen commandeur; een gewone overlevende kan het niet worden (sinds 0.47.0)', async () => {
    const t = await startSpel();
    naarDag(t);
    const ov = t.binnen.overlevenden;
    barak(t);
    const [a, b] = mensen(t, 2);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    expect(a.bevel).toBe(true);
    expect(ov.baan(a)).toBe('commandeur');
    expect(ov.commandeur).toBe(a);
    expect(SPECIALITEITEN).toContain(a.specialiteit);
    // Een gewone overlevende kan het niet.
    expect(ov.maakCommandeur(b)).toBe(false);
    expect(b.bevel).toBe(false);
    // Weg: meteen (hij hoeft niets af te ronden). Zijn specialiteit hoort bij hem; zijn radio gaat terug.
    const spec = a.specialiteit;
    ov.haalWegBevel(a);
    expect(a.bevel).toBe(false);
    expect(a.specialiteit).toBe(spec);
    expect(a.radio).toBe(false);
    expect(ov.commandeur).toBe(null);
    // Een tweede commandeur mag er wel bij (sinds 0.47.0).
    a.radio = true;
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    expect(ov.maakCommandeur(alsCommandeur(b))).toBe(true);
    expect(ov.commandeurs.length).toBe(2);
  });

  it('een bewaker die commandeur wordt, wisselt pas na zijn slaap; zijn pistool gaat dan terug', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a] = mensen(t, 1);
    bewaker(t, a, b);
    const vrij = s.bouw.inWapenkamers('pistolen');
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    expect(ov.baan(a)).toBe('bewaker');
    expect(ov.doelBevel(a)).toBe(true);
    expect(ov.commandeursInKamp()).toContain(a);
    // (Zijn specialiteit staat al vast.)
    const spec = a.specialiteit;
    expect(SPECIALITEITEN).toContain(spec);
    // Overdag slaapt de bewaker; bij het begin van de nacht is zijn slaap om.
    s.startNacht();
    expect(ov.baan(a)).toBe('commandeur');
    expect(a.specialiteit).toBe(spec);
    expect(a.pistool).toBe(false);
    expect(s.bouw.inWapenkamers('pistolen')).toBe(vrij + 1);
  });

  it('de specialiteit is vast toeval: hetzelfde spel geeft hetzelfde, en alle drie komen voor', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const mens = mensen(t, 1)[0];
    const namen = ['Ada', 'Bram', 'Cor', 'Dina', 'Eef', 'Frits', 'Gijs', 'Hanna', 'Ivo', 'Joke', 'Kees', 'Lot', 'Mats', 'Noor', 'Otto', 'Pien', 'Rik', 'Sem', 'Tess', 'Wim'];
    const telling = new Map<string, number>();
    for (const zaad of [11, 4242, 987654]) {
      s.planZaad = zaad;
      for (const naam of namen) {
        mens.naam = naam;
        const een = ov.kiesSpecialiteit(mens);
        expect(ov.kiesSpecialiteit(mens)).toBe(een);
        telling.set(een, (telling.get(een) ?? 0) + 1);
      }
    }
    // Alle drie komen voor, en niet één veel vaker dan de rest (60 keer gekozen).
    expect(telling.size).toBe(3);
    for (const n of telling.values()) expect(n).toBeGreaterThan(8);
    // Ander spel (ander zaadje), zelfde naam: niet altijd hetzelfde.
    mens.naam = 'Ada';
    const perZaad = new Set<string>();
    for (let zaad = 1; zaad <= 12; zaad++) {
      s.planZaad = zaad * 7777;
      perZaad.add(ov.kiesSpecialiteit(mens));
    }
    expect(perZaad.size).toBeGreaterThan(1);
  });

  it('de laatste barak weg: hij blijft commandeur (sinds 0.47.0 een persoon, geen taak in de barak)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a] = mensen(t, 1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.bouw.weg(b);
    expect(a.bevel).toBe(true);
    expect(ov.commandeur).toBe(a);
  });

  it('een commandeur die bouwer wordt, wisselt pas na zijn slaap', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    barak(t);
    const werkplaats = s.bouw.testGebouw('werkplaats', { x: s.vuur.x - 300, y: s.vuur.y + 260 });
    const [a] = mensen(t, 1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    expect(ov.stelAan(a, werkplaats)).toBe(true);
    expect(ov.baan(a)).toBe('commandeur');
    expect(ov.doelBevel(a)).toBe(false);
    expect(ov.doelGebouw(a)).toBe(werkplaats);
    // Een commandeur werkt 's nachts: na zijn slaap (overdag) is het begin van de nacht.
    s.startNacht();
    expect(ov.baan(a)).toBe('bouwer');
    expect(a.bevel).toBe(false);
  });
});

describe("Commandeur: 's nachts", () => {
  it('hij staat bij het vuur, vecht niet en doet niet mee met het alarm', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    barak(t);
    const [a] = mensen(t, 1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.startNacht();
    t.stap(60 * 8);
    expect(a.slaapt).toBe(false);
    expect(a.taak).toBe('vuur');
    expect(Math.hypot(a.x - s.vuur.x, a.y - s.vuur.y)).toBeLessThan(140);
    // Een zombie vlakbij: hij schiet niet.
    zombieOp(s, a.x + 60, a.y);
    t.stap(60 * 2);
    expect(a.doelZombie).toBe(null);
    // (Het alarm wekt wie slaapt, maar niet hem.)
    ov.alarm();
    expect(a.alarm).toBe(false);
    t.stap(60);
    expect(a.taak).toBe('vuur');
  });

  it('stuurt bewakers (zonder muur) naar de kant waar zombies gemeld zijn', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1, b2] = mensen(t, 3);
    bewaker(t, b1, b);
    bewaker(t, b2, b);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 4);
    // Gemeld in het oosten (ver weg, buiten zicht van de bewakers).
    for (let i = 0; i < 4; i++) zombieOp(s, s.vuur.x + 700, s.vuur.y - 40 + i * 30).gemeld = true;
    t.stap(Math.ceil(c.beslisSeconden * 60) + 30);
    for (const o of [b1, b2]) {
      expect(o.taak).toBe('vuur');
      expect(kantVan(o.doel.x - s.vuur.x, o.doel.y - s.vuur.y)).toBe(1);
    }
  });

  it('zonder commandeur, of als niets gespot is, verplaatst niemand', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1, b2] = mensen(t, 3);
    bewaker(t, b1, b);
    bewaker(t, b2, b);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 4);
    const voor = [b1, b2].map((o) => ({ x: o.doel.x, y: o.doel.y }));
    // Niet gemeld en ver van de bewakers: de commandeur weet het niet (een afleiding die niemand ziet).
    for (let i = 0; i < 4; i++) zombieOp(s, s.vuur.x + 700, s.vuur.y + i * 30);
    t.stap(Math.ceil(c.beslisSeconden * 60) * 2);
    expect([b1, b2].map((o) => ({ x: o.doel.x, y: o.doel.y }))).toEqual(voor);
    // Gemeld, maar zonder commandeur: ook niets.
    ov.haalWegBevel(a);
    for (const z of s.zombies.lijst) if (z.actief) z.gemeld = true;
    t.stap(Math.ceil(c.beslisSeconden * 60) * 2);
    expect([b1, b2].map((o) => ({ x: o.doel.x, y: o.doel.y }))).toEqual(voor);
  });

  it('een zombie in zicht van een bewaker telt ook (zonder melding)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1, b2] = mensen(t, 3);
    bewaker(t, b1, b);
    bewaker(t, b2, b);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 6);
    // Vlak bij bewaker b1 (binnen zijn zicht), aan de westkant van het vuur.
    const z = zombieOp(s, s.vuur.x - 200, s.vuur.y);
    b1.x = s.vuur.x - 90;
    b1.y = s.vuur.y;
    expect(Math.hypot(z.x - b1.x, z.y - b1.y)).toBeLessThan(c.zicht);
    t.stap(Math.ceil(c.beslisSeconden * 60) + 30);
    // Alle bewakers naar het westen (alleen daar is iets gespot).
    for (const o of [b1, b2]) expect(kantVan(o.doel.x - s.vuur.x, o.doel.y - s.vuur.y)).toBe(3);
  });

  it('met een ommuring: bewakers naar de muur aan de kant waar zombies gemeld zijn', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    s.ommuringRondVuur();
    const b = barak(t);
    const [a, b1, b2] = mensen(t, 3);
    bewaker(t, b1, b);
    bewaker(t, b2, b);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 4);
    expect(b1.post).not.toBe(null);
    // Gemeld in het zuiden.
    for (let i = 0; i < 5; i++) zombieOp(s, s.vuur.x - 60 + i * 30, s.vuur.y + 750).gemeld = true;
    t.stap(Math.ceil(c.beslisSeconden * 60) + 30);
    for (const o of [b1, b2]) {
      expect(o.post).not.toBe(null);
      expect(o.handmatig).toBe(false);
      expect(kantVan(o.post.stuk.x - s.vuur.x, o.post.stuk.y - s.vuur.y)).toBe(2);
    }
    // Niet op hetzelfde stuk.
    expect(b1.post.stuk).not.toBe(b2.post.stuk);
    // Ze komen er ook echt (op de muur).
    t.stap(60 * 25);
    for (const o of [b1, b2]) {
      expect(o.opMuur).toBe(true);
      expect(Math.hypot(o.x - o.post.stuk.x, o.y - o.post.stuk.y)).toBeLessThan(instellingen.overlevenden.muurMeeloop + 40);
    }
  });

  it('wie de speler zelf stuurt, laat de commandeur met rust', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    s.ommuringRondVuur();
    const b = barak(t);
    const [a, b1] = mensen(t, 2);
    bewaker(t, b1, b);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 4);
    // Zelf naar een stuk in het noorden.
    const noord = s.bouw.lijst.filter((x: Ding) => x.groep && !x.poort && kantVan(x.x - s.vuur.x, x.y - s.vuur.y) === 0)[0];
    expect(ov.stuurNaar(b1, noord)).toBe(true);
    for (let i = 0; i < 5; i++) zombieOp(s, s.vuur.x, s.vuur.y + 750).gemeld = true;
    t.stap(Math.ceil(c.beslisSeconden * 60) + 30);
    expect(b1.post.stuk).toBe(noord);
    expect(b1.handmatig).toBe(true);
  });
});

describe('Commandeur: instructies', () => {
  it('op welke zombie eerst: met een commandeur zoals ingesteld, anders de dichtstbijzijnde', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1] = mensen(t, 2);
    bewaker(t, b1, b);
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 6);
    const x = b1.x;
    const y = b1.y;
    const dichtbij = zombieOp(s, x + 80, y);
    const sterk = zombieOp(s, x + 150, y);
    sterk.leven = dichtbij.leven * 3;
    const snel = zombieOp(s, x + 120, y + 20);
    snel.snelheid = 999;
    const zoek = (keuze?: Ding) => (ov as Ding).zoekZombie(x, y, instellingen.overlevenden.wapen.bereik, false, keuze);
    expect(zoek()).toBe(dichtbij);
    expect(zoek('sterkst')).toBe(sterk);
    expect(zoek('snelst')).toBe(snel);
    dichtbij.leven = 1;
    expect(zoek('zwakst')).toBe(dichtbij);
    // Wat de bewaker kiest: zonder commandeur de dichtstbijzijnde, met commandeur zoals ingesteld.
    ov.bevelen.doel = 'sterkst';
    expect((ov as Ding).doelKeuze(b1)).toBe('dichtst');
    expect(ov.maakCommandeur(alsCommandeur(a), true)).toBe(true);
    expect((ov as Ding).doelKeuze(b1)).toBe('sterkst');
    // (De commandeur zelf schiet niet; een ander dan een bewaker kiest altijd de dichtstbijzijnde.)
    expect((ov as Ding).doelKeuze(a)).toBe('dichtst');
  });

  it('hoe ver van zijn post: klein, midden, groot (alleen met een commandeur)', async () => {
    const t = await startSpel();
    naarDag(t);
    const ov = t.binnen.overlevenden;
    const b = barak(t);
    const [a, b1] = mensen(t, 2);
    // (Sinds 0.47.0 per bewaker: alleen wie geleid wordt.)
    bewaker(t, b1, b);
    ov.bevelen.afwijken = 'groot';
    expect((ov as Ding).afwijkFactor(b1)).toBe(1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    expect((ov as Ding).afwijkFactor(b1)).toBe(c.afwijken.groot);
    ov.bevelen.afwijken = 'klein';
    expect((ov as Ding).afwijkFactor(b1)).toBe(c.afwijken.klein);
  });

  it('kogels halen onder de grens als het even rustig is (en er een wapenkamer met kogels is)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1] = mensen(t, 2);
    bewaker(t, b1, b);
    s.bouw.legInWapenkamers('kogels', 50, undefined, s.bouw.wapenkamer, true);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    ov.bevelen.kogels = 50;
    s.zombieSchade = false;
    s.startNacht();
    geenZombies(s);
    t.stap(60 * 3);
    // Boven de grens: niet.
    b1.kogels = instellingen.overlevenden.kogelsDragen;
    expect((ov as Ding).moetKogels(b1)).toBe(false);
    // Onder de grens, maar net onrust gehad: nog niet.
    b1.kogels = 2;
    b1.rustVanaf = (ov as Ding).spelTijd;
    expect((ov as Ding).moetKogels(b1)).toBe(false);
    // Lang genoeg rustig: wel.
    b1.rustVanaf = (ov as Ding).spelTijd - c.rustSeconden - 1;
    expect((ov as Ding).moetKogels(b1)).toBe(true);
    t.stap(60);
    expect(b1.taak).toBe('kogels');
    // Bijgevuld en terug.
    t.stap(60 * 30);
    expect(b1.kogels).toBe(instellingen.overlevenden.kogelsDragen);
    expect(b1.taak).not.toBe('kogels');
    // Zonder commandeur: alleen als ze op zijn.
    ov.haalWegBevel(a);
    b1.kogels = 2;
    b1.rustVanaf = -999;
    expect((ov as Ding).moetKogels(b1)).toBe(false);
  });
});

describe('Commandeur: specialiteiten', () => {
  it('Training: bewakers doen meer schade; Zuinig: de honger zakt langzamer; Leiding: alleen met hem', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const b = barak(t);
    const [a, b1, d] = mensen(t, 3);
    bewaker(t, b1, b);
    expect(ov.schadeFactor(b1)).toBe(1);
    expect(ov.hongerTempo).toBe(1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    a.specialiteit = 'training';
    expect(ov.schadeFactor(b1)).toBe(c.trainingSchade);
    // (Geen bewaker: gewone schade.)
    expect(ov.schadeFactor(d)).toBe(1);
    expect(ov.hongerTempo).toBe(1);
    a.specialiteit = 'zuinig';
    expect(ov.schadeFactor(b1)).toBe(1);
    expect(ov.hongerTempo).toBe(c.zuinigHonger);
    a.specialiteit = 'leiding';
    expect(ov.specialiteitActief('leiding')).toBe(true);
    // Dood of weg: geen specialiteit meer.
    ov.haalWegBevel(a);
    expect(ov.specialiteitActief('leiding')).toBe(false);
    expect(ov.hongerTempo).toBe(1);
  });

  it('Zuinig: de hongerbalk zakt langzamer, de tijd tot de dood bij honger niet', () => {
    const gewoon = volleBalk();
    const zuinig = volleBalk();
    zakHonger(gewoon, 100);
    zakHonger(zuinig, 100, c.zuinigHonger);
    expect(1 - zuinig.balk).toBeCloseTo((1 - gewoon.balk) * c.zuinigHonger, 6);
  });

  it('Zuinig werkt ook voor de held', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    barak(t);
    const [a] = mensen(t, 1);
    const hb = (s as Ding).heldHonger;
    hb.balk = 1;
    t.stap(600);
    const gewoon = 1 - hb.balk;
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    a.specialiteit = 'zuinig';
    hb.balk = 1;
    t.stap(600);
    expect(1 - hb.balk).toBeCloseTo(gewoon * c.zuinigHonger, 3);
  });

  it('Leiding: bewakers lopen sneller (zelfde stuk, minder tijd)', async () => {
    const meet = async (leiding: boolean): Promise<number> => {
      const t = await startSpel();
      naarDag(t);
      const s = t.binnen;
      const ov = s.overlevenden;
      const b = barak(t);
      const [a, b1] = mensen(t, 2);
      bewaker(t, b1, b);
      expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
      a.specialiteit = leiding ? 'leiding' : 'training';
      s.zombieSchade = false;
      // Bij het begin van de nacht loopt hij van zijn tent naar zijn plek bij het vuur: hoe ver komt hij in 20 beelden?
      s.startNacht();
      geenZombies(s);
      const x0 = b1.x;
      const y0 = b1.y;
      t.stap(20);
      return Math.hypot(b1.x - x0, b1.y - y0);
    };
    const zonder = await meet(false);
    const met = await meet(true);
    expect(zonder).toBeGreaterThan(10);
    expect(met / zonder).toBeGreaterThan(c.leidingSnelheid * 0.85);
  });
});

describe('Commandeur: opslaan en testmenu', () => {
  it('commandeur, specialiteit en instructies blijven bewaard; een oud spel laadt zonder commandeur', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    barak(t);
    const [a] = mensen(t, 1);
    expect(ov.maakCommandeur(alsCommandeur(a))).toBe(true);
    a.specialiteit = 'zuinig';
    ov.bevelen.doel = 'zwakst';
    ov.bevelen.afwijken = 'groot';
    ov.bevelen.kogels = 75;
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    if (g.soort === 'goed') t2.hud.verderSpelen(g.data);
    const ov2 = t2.binnen.overlevenden;
    const c2 = ov2.commandeur;
    expect(c2?.naam).toBe(a.naam);
    expect(c2?.specialiteit).toBe('zuinig');
    expect(ov2.bevelen).toEqual({ doel: 'zwakst', afwijken: 'groot', kogels: 75 });
    const zonderTijd = (x: Ding) => {
      const k = { ...x };
      delete k.tijd;
      return k;
    };
    expect(zonderTijd(t2.binnen.maakOpslag())).toEqual(zonderTijd(s.maakOpslag()));
    // Een oud spel (zonder de nieuwe velden).
    const oud = JSON.parse(tekst) as Opgeslagen & Ding;
    delete oud.bevelen;
    for (const o of oud.overlevenden ?? []) {
      delete o.bevel;
      delete o.geplandBevel;
      delete o.specialiteit;
    }
    const tekst3 = JSON.stringify(oud);
    const t3 = await startSpel(tekst3);
    const g3 = ontleed(tekst3);
    if (g3.soort === 'goed') t3.hud.verderSpelen(g3.data);
    expect(t3.binnen.overlevenden.commandeur).toBe(null);
    expect(t3.binnen.overlevenden.bevelen).toEqual(standaardBevelen());
  });

});
