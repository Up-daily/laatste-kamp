// Deel G van versie 0.47.0: niet iedereen kan nog commandeur worden. Af en toe zit er een commandeur bij een groep die
// naar het vuur komt (5% per groep, vanaf nacht 5). Hij ziet er anders uit en komt met een gloed; zijn specialiteit hoort
// bij hem. Je rekruteert hem zoals iedereen; hij werkt alleen met een radio. Er mogen er meer zijn: elke commandeur leidt
// een vast aantal bewakers. Hij staat 's nachts bij het vuur en kan doodgaan. Een commandeur uit een ouder spel blijft.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { commandeurBijGroep, geleidAantal, komtCommandeur, SPECIALITEITEN } from '../src/systemen/commandeur';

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
  for (let i = 0; i < 20 && s.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht').length < aantal; i++) s.overlevendenErbij();
  return s.overlevenden.lijst.filter((o: Ding) => o.stand !== 'wacht').slice(0, aantal);
}

/** Een commandeur naar het vuur (testmenu) en meteen rekruteren. */
function rekruteerCommandeur(t: TestSpel): Ding {
  const s = t.binnen;
  const ov = s.overlevenden;
  expect(s.stuurCommandeur()).toBe(true);
  const o = ov.lijst.filter((x: Ding) => x.stand === 'wacht' && x.kanBevelen).at(-1);
  expect(o).toBeTruthy();
  expect(ov.rekruteer(o)).toBe(true);
  return o;
}

describe('Commandeur 0.47.0: de regels (zonder het spel)', () => {
  it('pas vanaf nacht 5, met de kans per groep', () => {
    expect(c.kans).toBe(0.05);
    expect(c.vanafNacht).toBe(5);
    expect(komtCommandeur(4, 0, c.kans, c.vanafNacht)).toBe(false);
    expect(komtCommandeur(5, 0.049, c.kans, c.vanafNacht)).toBe(true);
    expect(komtCommandeur(5, 0.05, c.kans, c.vanafNacht)).toBe(false);
    expect(komtCommandeur(12, 0.9, c.kans, c.vanafNacht)).toBe(false);
  });

  it('ongeveer 5% van de groepen (vast toeval per spel en nacht), nooit voor nacht 5', () => {
    let met = 0;
    const keer = 4000;
    for (let zaad = 1; zaad <= keer; zaad++) {
      const een = commandeurBijGroep(zaad * 7919, 6 + (zaad % 9) * 2, c.kans, c.vanafNacht);
      // Hetzelfde spel, dezelfde nacht: hetzelfde.
      expect(commandeurBijGroep(zaad * 7919, 6 + (zaad % 9) * 2, c.kans, c.vanafNacht)).toBe(een);
      if (een) met++;
      expect(commandeurBijGroep(zaad * 7919, 4, c.kans, c.vanafNacht)).toBe(false);
    }
    expect(met / keer).toBeGreaterThan(0.035);
    expect(met / keer).toBeLessThan(0.065);
  });

  it('elke commandeur leidt een vast aantal bewakers, nooit meer dan er zijn', () => {
    expect(geleidAantal(0, 9, 4)).toBe(0);
    expect(geleidAantal(1, 9, 4)).toBe(4);
    expect(geleidAantal(2, 9, 4)).toBe(8);
    expect(geleidAantal(3, 9, 4)).toBe(9);
    expect(geleidAantal(3, 2, 4)).toBe(2);
    expect(c.bewakersPer).toBe(4);
  });
});

describe('Commandeur 0.47.0: naar het vuur en rekruteren', () => {
  it('een groep met een commandeur: hij ziet er anders uit, heeft een gloed en zijn eigen specialiteit', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const n = ov.laatVerschijnen(s.vuur, true);
    expect(n).toBeGreaterThanOrEqual(1);
    const nieuw = ov.lijst.filter((o: Ding) => o.stand === 'wacht');
    const cmd = nieuw.filter((o: Ding) => o.kanBevelen);
    // Precies één commandeur in de groep; de anderen zijn gewone overlevenden zonder gloed.
    expect(cmd.length).toBe(1);
    const o = cmd[0];
    expect(SPECIALITEITEN).toContain(o.specialiteit);
    expect(o.gloed).not.toBe(null);
    expect(o.beeld.texture.key).toBe('vormen-commandeur');
    for (const x of nieuw) if (x !== o) {
      expect(x.gloed).toBe(null);
      expect(x.beeld.texture.key).toBe('vormen-overlevende');
    }
    // De gloed loopt met hem mee.
    t.stap(30);
    expect(o.gloed.x).toBeCloseTo(o.x, 0);
    expect(o.gloed.y).toBeCloseTo(o.y, 0);
    // Rekruteren zoals iedereen: zijn gloed gaat uit, hij is meteen commandeur, zijn specialiteit blijft.
    const spec = o.specialiteit;
    if (!ov.vrijePlek) s.testTent();
    expect(ov.rekruteer(o)).toBe(true);
    expect(o.gloed).toBe(null);
    expect(o.bevel).toBe(true);
    expect(o.specialiteit).toBe(spec);
    expect(o.beeld.texture.key).toBe('vormen-commandeur');
    // Zonder radio werkt hij (nog) niet.
    expect(o.radio).toBe(false);
    expect(ov.commandeur).toBe(null);
  });

  it('een gewone groep heeft geen commandeur', async () => {
    const t = await startSpel();
    naarDag(t);
    const ov = t.binnen.overlevenden;
    expect(ov.laatVerschijnen(t.binnen.vuur)).toBeGreaterThan(0);
    expect(ov.lijst.some((o: Ding) => o.kanBevelen)).toBe(false);
  });

  it('vanaf nacht 5 komt er bij de dagelijkse groep een commandeur als het toeval dat zegt', async () => {
    const o = instellingen.overlevenden;
    // Een nacht waarop er een groep komt, vanaf nacht 5.
    let nacht = o.vanafDag;
    while (nacht < c.vanafNacht || (nacht - o.vanafDag) % o.elkeNachten !== 0) nacht++;
    // Een spel (zaadje) waarin er die dag een commandeur bij zit, en een waarin niet.
    let met = 0;
    let zonder = 0;
    for (let zaad = 1; met === 0 || zonder === 0; zaad++) {
      if (commandeurBijGroep(zaad, nacht, c.kans, c.vanafNacht)) met = met || zaad;
      else zonder = zonder || zaad;
    }
    for (const [zaad, verwacht] of [
      [met, true],
      [zonder, false],
    ] as const) {
      const t = await startSpel();
      const s = t.binnen;
      s.springNaarDag(nacht);
      s.planZaad = zaad;
      t.stap(5);
      const wachtend = s.overlevenden.lijst.filter((x: Ding) => x.stand === 'wacht');
      expect(wachtend.length).toBeGreaterThan(0);
      expect(wachtend.some((x: Ding) => x.kanBevelen)).toBe(verwacht);
    }
  });

  it('testmenu "Stuur een commandeur": zo nodig een lege tent erbij, dan loopt hij naar het vuur', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    expect(ov.vrijePlek).toBe(false);
    expect(s.stuurCommandeur()).toBe(true);
    expect(ov.vrijePlek).toBe(true);
    const o = ov.lijst.find((x: Ding) => x.kanBevelen);
    expect(o.stand).toBe('wacht');
    expect(o.buiten).toBe('komt');
    // Vol bij het vuur: dan lukt het niet.
    for (let i = 0; i < 4; i++) s.stuurCommandeur();
    expect(ov.wachtend.length).toBe(instellingen.overlevenden.maxWachtend);
    expect(s.stuurCommandeur()).toBe(false);
  });
});

describe('Commandeur 0.47.0: radio, meer commandeurs en doodgaan', () => {
  it('hij haalt overdag een radio uit de wapenkamer en staat dan \'s nachts bij het vuur; zonder radio slaapt hij', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = rekruteerCommandeur(t);
    // Zonder radio: 's nachts slaapt hij (hij werkt niet).
    s.startNacht();
    t.stap(60 * 20);
    expect(o.taak).not.toBe('vuur');
    expect(ov.commandeur).toBe(null);
    // Overdag ligt er een radio in de wapenkamer: hij haalt hem.
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    s.geefRadio();
    expect(s.bouw.inWapenkamers('radios')).toBe(1);
    for (let i = 0; i < 60 * 90 && !o.radio; i++) t.stap(1);
    expect(o.radio).toBe(true);
    expect(s.bouw.inWapenkamers('radios')).toBe(0);
    expect(ov.commandeur).toBe(o);
    // 's Nachts staat hij bij het vuur.
    s.startNacht();
    t.stap(60 * 10);
    expect(o.slaapt).toBe(false);
    expect(o.taak).toBe('vuur');
    expect(Math.hypot(o.x - s.vuur.x, o.y - s.vuur.y)).toBeLessThan(160);
  });

  it('meer commandeurs: elk leidt een vast aantal bewakers, elk een eigen plek bij het vuur, specialiteit telt één keer', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    // Genoeg barakken voor iedereen (elk taakgebouw heeft instellingen.taken.werkplekken werkplekken).
    const aantal = c.bewakersPer + 2;
    const per = instellingen.taken.werkplekken;
    const barakken: Ding[] = [];
    for (let i = 0; i < Math.ceil(aantal / per); i++) {
      const hoek = 0.4 + i * 1.3;
      const b = s.bouw.testGebouw('barak', { x: s.vuur.x + Math.cos(hoek) * 420, y: s.vuur.y + Math.sin(hoek) * 420 });
      expect(b?.af).toBe(true);
      barakken.push(b);
    }
    const groep = mensen(t, aantal);
    expect(groep.length).toBe(aantal);
    groep.forEach((o: Ding, i: number) => {
      s.geefPistool();
      expect(ov.stelAan(o, barakken[Math.floor(i / per)], true)).toBe(true);
    });
    const bewakers = ov.lijst.filter((o: Ding) => ov.baan(o) === 'bewaker');
    expect(bewakers.length).toBe(c.bewakersPer + 2);
    const een = rekruteerCommandeur(t);
    een.radio = true;
    een.specialiteit = 'zuinig';
    expect(bewakers.filter((o: Ding) => ov.geleid(o)).length).toBe(c.bewakersPer);
    const twee = rekruteerCommandeur(t);
    twee.radio = true;
    twee.specialiteit = 'zuinig';
    expect(ov.commandeurs.length).toBe(2);
    expect(bewakers.filter((o: Ding) => ov.geleid(o)).length).toBe(c.bewakersPer + 2);
    // Twee keer Zuinig is niet dubbel.
    expect(ov.hongerTempo).toBe(c.zuinigHonger);
    // Training werkt alleen voor geleide bewakers.
    twee.specialiteit = 'training';
    expect(ov.schadeFactor(bewakers[0])).toBe(c.trainingSchade);
    twee.radio = false;
    expect(ov.specialiteitActief('training')).toBe(false);
    expect(bewakers.filter((o: Ding) => ov.geleid(o)).length).toBe(c.bewakersPer);
    expect(ov.schadeFactor(bewakers.at(-1))).toBe(1);
    twee.radio = true;
    // 's Nachts: elk een eigen plek bij het vuur.
    s.zombieSchade = false;
    s.startNacht();
    s.zombies.ruimOp();
    t.stap(60 * 10);
    expect(een.taak).toBe('vuur');
    expect(twee.taak).toBe('vuur');
    expect(Math.hypot(een.doel.x - twee.doel.x, een.doel.y - twee.doel.y)).toBeGreaterThan(30);
  });

  it('hij kan doodgaan: dan ben je hem kwijt', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = rekruteerCommandeur(t);
    o.radio = true;
    s.startNacht();
    t.stap(60 * 5);
    ov.raak(o, o.leven + 10);
    t.stap(2);
    expect(ov.lijst.includes(o)).toBe(false);
    expect(ov.commandeursInKamp().length).toBe(0);
    expect(ov.commandeur).toBe(null);
  });

  it('een commandeur die iets anders gaat doen, houdt zijn specialiteit; via zijn bord weer aanstellen kan', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = rekruteerCommandeur(t);
    o.radio = true;
    const spec = o.specialiteit;
    const werkplaats = s.bouw.testGebouw('werkplaats', { x: s.vuur.x - 300, y: s.vuur.y + 260 });
    expect(ov.stelAan(o, werkplaats, true)).toBe(true);
    expect(ov.baan(o)).toBe('bouwer');
    expect(o.specialiteit).toBe(spec);
    expect(o.radio).toBe(false);
    expect(ov.commandeursInKamp()).toContain(o);
    expect(ov.maakCommandeur(o, true)).toBe(true);
    expect(ov.baan(o)).toBe('commandeur');
    expect(o.specialiteit).toBe(spec);
  });
});

describe('Commandeur 0.47.0: opslaan', () => {
  /** Opslaan en weer laden. */
  async function herlaad(t: TestSpel, pas?: (o: Opgeslagen & Ding) => void): Promise<TestSpel> {
    const data = t.binnen.maakOpslag() as Opgeslagen & Ding;
    pas?.(data);
    const tekst = JSON.stringify(data);
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    if (g.soort === 'goed') t2.hud.verderSpelen(g.data);
    return t2;
  }

  it('een wachtende en een gerekruteerde commandeur blijven bewaard (gloed, specialiteit, radio)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const a = rekruteerCommandeur(t);
    a.radio = true;
    expect(s.stuurCommandeur()).toBe(true);
    const w = ov.lijst.find((x: Ding) => x.stand === 'wacht' && x.kanBevelen);
    t.stap(60 * 20);
    const t2 = await herlaad(t);
    const ov2 = t2.binnen.overlevenden;
    const a2 = ov2.lijst.find((x: Ding) => x.naam === a.naam);
    const w2 = ov2.lijst.find((x: Ding) => x.naam === w.naam);
    expect(a2.kanBevelen).toBe(true);
    expect(a2.bevel).toBe(true);
    expect(a2.radio).toBe(true);
    expect(a2.specialiteit).toBe(a.specialiteit);
    expect(a2.gloed).toBe(null);
    expect(w2.kanBevelen).toBe(true);
    expect(w2.stand).toBe('wacht');
    expect(w2.specialiteit).toBe(w.specialiteit);
    expect(w2.gloed).not.toBe(null);
    expect(w2.beeld.texture.key).toBe('vormen-commandeur');
    // Gewone overlevenden blijven gewoon.
    expect(ov2.lijst.filter((x: Ding) => x.kanBevelen).length).toBe(2);
  });

  it('een commandeur uit een ouder spel (0.46.0) blijft commandeur, met een radio', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const ov = s.overlevenden;
    const [gewoon] = mensen(t, 1);
    const a = rekruteerCommandeur(t);
    a.specialiteit = 'training';
    const t2 = await herlaad(t, (data) => {
      // Zoals een spel uit 0.46.0: geen veld kanBevelen, en de commandeur had (toen) geen radio nodig.
      for (const o of data.overlevenden ?? []) {
        delete o.kanBevelen;
        delete o.radio;
      }
    });
    const ov2 = t2.binnen.overlevenden;
    const a2 = ov2.lijst.find((x: Ding) => x.naam === a.naam);
    const g2 = ov2.lijst.find((x: Ding) => x.naam === gewoon.naam);
    expect(a2.kanBevelen).toBe(true);
    expect(a2.bevel).toBe(true);
    expect(a2.radio).toBe(true);
    expect(a2.specialiteit).toBe('training');
    expect(ov2.commandeur).toBe(a2);
    expect(g2.kanBevelen).toBe(false);
    expect(ov.lijst.length).toBe(ov2.lijst.length);
  });
});
