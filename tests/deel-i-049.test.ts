// Deel I van versie 0.49.0: extra gebouwen.
// - De stenen toren: een houten muurtoren die af is, wordt van steen (muurtoren.steen blokken). Sterker en plek voor 2.
// - Wegen: in het bouwplan te trekken zoals een muur, een stuk kost steen. Iedereen loopt er sneller over, zombies ook.
// - De steengroeve: een taakgebouw bij rotsen; de steenhouwer hakt er steen met een bijl en brengt het naar de opslag.
// - Je eigen woning: het niveau van het kamp, zichtbaar als je huis naast het vuur (bankje, tent, houten hut, groot huis).
//   Elk niveau maakt de bouwgrens groter.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { gebouwLeven, instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { geldigNiveau, HOOGSTE_NIVEAU, kampNiveau, kostenNaar, woningMag } from '../src/systemen/woning';
import { afstandTotStuk, WegRooster } from '../src/systemen/straat';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const st = instellingen.straat;
const mt = instellingen.muurtoren;

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Wacht tot de vliegende stukken (hout, steen) zijn aangekomen. */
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

/** Al het hout, de lappen en de steen bij een tekening leggen (zoals de held dat doet). */
async function maakAf(t: TestSpel, b: Ding): Promise<void> {
  const bouw = t.binnen.bouw;
  while (b.hout < b.nodig) bouw.legHout(b, t.binnen.held);
  while (b.lappen < b.lappenNodig) bouw.legLap(b, t.binnen.held);
  while ((b.steen ?? 0) < (b.steenNodig ?? 0) || (b.ombouw && b.ombouw.steen < b.ombouw.nodig)) bouw.legSteen(b, t.binnen.held);
  await vliegKlaar(t);
}

/** Een ommuring rond het vuur (meteen af) en een houten muurtoren (af) op het stuk dat het verst naar rechts ligt. */
function torenOpRing(t: TestSpel): Ding {
  t.spel.ommuringRondVuur();
  t.stap(2);
  const bouw = t.binnen.bouw;
  const stuk = bouw.lijst.filter((b: Ding) => b.soort === 'muur' && !b.trap && !b.poort).sort((a: Ding, b: Ding) => b.x - a.x)[0];
  bouw.directBouwen = true;
  const toren = bouw.plaatsMuurtoren(stuk);
  bouw.directBouwen = false;
  expect(toren?.af).toBe(true);
  t.stap(2);
  return toren;
}

describe('Deel I 0.49.0: de regels (zonder het spel)', () => {
  it('je woning: vijf niveaus (1 is alleen het vuur), elk met zijn prijs; het hoogste niveau kost niets meer', () => {
    expect(HOOGSTE_NIVEAU).toBe(5);
    expect(instellingen.kamp.bouwgrens.length).toBe(HOOGSTE_NIVEAU);
    for (let n = 1; n < HOOGSTE_NIVEAU; n++) expect(kostenNaar(n)).toEqual(instellingen.woning.stappen[n - 1]);
    expect(kostenNaar(HOOGSTE_NIVEAU)).toBeNull();
    expect(kostenNaar(0)).toBeNull();
    // Het groote huis kost ook steen.
    expect(kostenNaar(4)?.steen).toBeGreaterThan(0);
  });

  it('het niveau van het kamp: de hoogste woning die af is; een tekening telt nog niet', () => {
    expect(kampNiveau([])).toBe(1);
    expect(kampNiveau([{ af: false, niveau: 2 }])).toBe(1);
    expect(kampNiveau([{ af: true, niveau: 3 }, { af: false, niveau: 4 }])).toBe(3);
    expect(kampNiveau([{ af: true, niveau: 9 }])).toBe(HOOGSTE_NIVEAU);
    expect(woningMag(instellingen.woning.maxAfstand)).toBe(true);
    expect(woningMag(instellingen.woning.maxAfstand + 1)).toBe(false);
    expect(geldigNiveau(undefined)).toBe(2);
    expect(geldigNiveau(4)).toBe(4);
    expect(geldigNiveau(77)).toBe(HOOGSTE_NIVEAU);
    expect(geldigNiveau('3')).toBe(2);
  });

  it('wegen op een rooster: op de weg sneller, ernaast niet; zonder wegen nergens', () => {
    const r = new WegRooster(st.rooster);
    expect(r.leeg).toBe(true);
    expect(r.factor(100, 100, st.snelheid)).toBe(1);
    const stuk = { ax: 100, ay: 100, bx: 300, by: 100 };
    r.zet([stuk], st.breedte / 2);
    expect(r.leeg).toBe(false);
    expect(r.opWeg(200, 100)).toBe(true);
    expect(r.opWeg(200, 100 + st.breedte / 2 - 6)).toBe(true);
    expect(r.opWeg(200, 100 + st.breedte / 2 + st.rooster)).toBe(false);
    expect(r.opWeg(-500, 100)).toBe(false);
    expect(r.factor(150, 100, st.snelheid)).toBe(st.snelheid);
    expect(afstandTotStuk(200, 130, stuk)).toBe(30);
    expect(afstandTotStuk(0, 100, stuk)).toBe(100);
    r.zet([], st.breedte / 2);
    expect(r.opWeg(200, 100)).toBe(false);
  });

  it('teksten in het Nederlands en het Engels', () => {
    for (const t of [nl, en]) {
      for (const k of ['steengroeve', 'stenenToren', 'straat', 'woning', 'woningVerbeteren', 'woningVerbeter', 'woningHoogste', 'woningBezig', 'steengroeveHier', 'woningHier', 'woningNietWeg', 'stenenTorenTik'] as const) {
        expect(typeof t.bouwen[k]).toBe('string');
        expect((t.bouwen[k] as string).length).toBeGreaterThan(0);
      }
      expect(t.bouwen.woningNiveaus.length).toBe(HOOGSTE_NIVEAU);
      expect(t.kamp.gegroeid.length).toBeGreaterThan(0);
      expect(t.bouwen.prijs(8, 0, 0)).not.toContain(',');
      expect(t.bouwen.prijs(50, 4, 24).split(',').length).toBe(3);
    }
  });
});

describe('Deel I 0.49.0: je eigen woning', () => {
  it('neerzetten naast het vuur (niet ver weg, maar één); af: het kamp is niveau 2 en de bouwgrens groter', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    expect(s.kamp.niveau).toBe(1);
    const grens1 = s.kamp.bouwgrens;
    // Ver van het vuur kan niet.
    const ver = bouw.beginPlekGebouw('opslag', { x: s.vuur.x + 900, y: s.vuur.y });
    expect(bouw.kanGebouw('woning', ver.gx, ver.gy, 0)).toBe(false);
    const plek = bouw.beginPlekGebouw('woning', s.vuur);
    const w = bouw.plaatsGebouw('woning', plek.gx, plek.gy, 0);
    expect(w?.soort).toBe('woning');
    expect(w.af).toBe(false);
    expect(w.woningNiveau).toBe(2);
    expect(w.nodig).toBe(instellingen.woning.stappen[0].hout);
    // Een tweede kan niet, ook niet als tekening.
    const plek2 = bouw.beginPlekGebouw('opslag', { x: s.vuur.x - 200, y: s.vuur.y - 200 });
    expect(bouw.kanGebouw('woning', plek2.gx, plek2.gy, 0)).toBe(false);
    await maakAf(t, w);
    expect(w.af).toBe(true);
    expect(s.kamp.niveau).toBe(2);
    expect(s.kamp.bouwgrens).toBeGreaterThan(grens1);
    expect(bouw.kampNiveau).toBe(2);
  });

  it('een niveau hoger: een tekening over de woning; pas als alles erin zit is er één woning van het nieuwe niveau', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    s.kampNiveauHoger();
    expect(s.kamp.niveau).toBe(2);
    const oud = bouw.woning;
    const plan = bouw.verbeterWoning();
    expect(plan?.woningNiveau).toBe(3);
    expect(plan.af).toBe(false);
    expect(plan.vervangt).toBe(oud);
    expect(plan.lappenNodig).toBe(instellingen.woning.stappen[1].lappen);
    // Nog een keer kan niet (er ligt al een tekening).
    expect(bouw.verbeterWoning()).toBeNull();
    // Het kamp blijft niveau 2 tot het af is; de oude woning blijft staan (en is vast).
    expect(s.kamp.niveau).toBe(2);
    expect(bouw.lijst.includes(oud)).toBe(true);
    await maakAf(t, plan);
    expect(plan.af).toBe(true);
    expect(bouw.lijst.includes(oud)).toBe(false);
    expect(bouw.lijst.filter((b: Ding) => b.soort === 'woning').length).toBe(1);
    expect(s.kamp.niveau).toBe(3);
    // Tot het grote huis; daarna kan het niet hoger.
    s.kampNiveauHoger();
    s.kampNiveauHoger();
    expect(s.kamp.niveau).toBe(HOOGSTE_NIVEAU);
    expect(s.kamp.bouwgrens).toBe(instellingen.kamp.bouwgrens[HOOGSTE_NIVEAU - 1]);
    expect(bouw.verbeterWoning()).toBeNull();
    expect(bouw.lijst.filter((b: Ding) => b.soort === 'woning').length).toBe(1);
  });

  it('opslaan en laden: het niveau en een tekening van het volgende niveau blijven; een oud spel is niveau 1', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    s.kampNiveauHoger();
    s.kampNiveauHoger();
    s.kampNiveauHoger();
    expect(s.kamp.niveau).toBe(4);
    const plan = s.bouw.verbeterWoning();
    s.bouw.legHout(plan, s.held);
    await vliegKlaar(t);
    const t2 = await opnieuw(t);
    const s2 = t2.binnen;
    expect(s2.kamp.niveau).toBe(4);
    const plan2 = s2.bouw.woningPlan;
    expect(plan2?.woningNiveau).toBe(5);
    expect(plan2.hout).toBe(1);
    expect(plan2.vervangt).toBe(s2.bouw.woning);
    await maakAf(t2, plan2);
    expect(s2.kamp.niveau).toBe(HOOGSTE_NIVEAU);
    // Een spel van vóór 0.49.0 (geen woning): niveau 1.
    const t3 = await opnieuw(t2, (d) => {
      d.bouw = d.bouw.filter((b: Ding) => b.soort !== 'woning');
    });
    expect(t3.binnen.kamp.niveau).toBe(1);
    expect(t3.binnen.bouw.woning).toBeNull();
  });

  it('game over: de woning is weg en het kamp weer niveau 1', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    s.kampNiveauHoger();
    s.kampNiveauHoger();
    expect(s.kamp.niveau).toBe(3);
    s.opnieuw();
    t.stap(2);
    expect(s.kamp.niveau).toBe(1);
    expect(s.bouw.woning).toBeNull();
  });

  it('het bordje van je woning: nu, volgende, prijs en "Verbeteren"; op het bouwbord bij Wonen', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const hud = t.hud as Ding;
    s.geefBijl();
    hud.bouwGroep = 'wonen';
    hud.openBouwBord();
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.woning);
    hud.sluitBouwBord();
    s.kampNiveauHoger();
    hud.openBouwBord();
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.woningVerbeteren);
    hud.sluitBouwBord();
    hud.toonWoningBord();
    const tekst = teksten(hud.afbreekBord);
    expect(tekst).toContain(nl.bouwen.woningNu(nl.bouwen.woningNiveaus[1]));
    expect(tekst).toContain(nl.bouwen.woningVolgende(nl.bouwen.woningNiveaus[2]));
    const k = instellingen.woning.stappen[1];
    expect(tekst).toContain(nl.bouwen.prijs(k.hout, k.lappen, k.steen));
    hud.sluitAfbreekBord();
  });
});

describe('Deel I 0.49.0: wegen', () => {
  it('trekken: een stuk kost steen; binnen de bouwgrens, niet door het vuur; daarna sneller voor iedereen', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const v = s.vuur;
    const begin = { x: v.x + 100, y: v.y - 60 };
    const eind = { x: v.x + 300, y: v.y - 60 };
    const stukken = bouw.straatUitSpoor([begin, eind], 0);
    expect(stukken.length).toBeGreaterThan(1);
    expect(bouw.kanStraten(stukken).every(Boolean)).toBe(true);
    // Door het vuur of buiten de bouwgrens kan niet.
    expect(bouw.kanStraten(bouw.straatUitSpoor([{ x: v.x - 80, y: v.y }, { x: v.x + 80, y: v.y }], 0)).every(Boolean)).toBe(false);
    const g = s.kamp.bouwgrens;
    expect(bouw.kanStraten(bouw.straatUitSpoor([{ x: v.x, y: v.y - g + 20 }, { x: v.x, y: v.y - g - 120 }], 0)).every(Boolean)).toBe(false);
    const nieuw = bouw.plaatsStraten(stukken);
    expect(nieuw.length).toBe(stukken.length);
    expect(nieuw.every((b: Ding) => !b.af && b.steenNodig === st.steen && b.nodig === 0)).toBe(true);
    // Nog niet af: nog niet sneller.
    const midden = { x: (begin.x + eind.x) / 2, y: begin.y };
    expect(bouw.wegFactor(midden.x, midden.y)).toBe(1);
    for (const b of nieuw) await maakAf(t, b);
    expect(nieuw.every((b: Ding) => b.af)).toBe(true);
    expect(bouw.wegFactor(midden.x, midden.y)).toBe(st.snelheid);
    expect(bouw.wegFactor(midden.x, midden.y + st.breedte)).toBe(1);
    // De held, overlevenden en zombies gebruiken hetzelfde.
    expect(s.held.wegFactor(midden.x, midden.y)).toBe(st.snelheid);
    expect(s.overlevenden.muren.wegFactor(midden.x, midden.y)).toBe(st.snelheid);
    expect(s.zombies.muren.wegFactor(midden.x, midden.y)).toBe(st.snelheid);
    // Over een weg mag je bouwen.
    const plek = bouw.beginPlekGebouw('opslag', midden);
    expect(bouw.kanGebouw('opslag', Math.round(midden.x / instellingen.kaart.vakjeGrootte), plek.gy, 0) || bouw.kanGebouw('opslag', plek.gx, plek.gy, 0)).toBe(true);
    // Weghalen: niet meer sneller.
    for (const b of nieuw) bouw.weg(b);
    expect(bouw.wegFactor(midden.x, midden.y)).toBe(1);
  });

  it('een zombie loopt op een weg sneller dan ernaast', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const v = s.vuur;
    s.zombies.ruimOp();
    // De held ver weg (hij schiet niet), en steeds dezelfde zombie (elke zombie heeft zijn eigen snelheid).
    s.held.x = v.x - 600;
    s.held.y = v.y - 300;
    const z = s.zombies.laatVerschijnen(10);
    expect(z).toBeTruthy();
    t.stap(30);
    const meet = () => {
      z.x = v.x + 300;
      z.y = v.y + 40;
      t.stap(1);
      const x0 = z.x;
      const y0 = z.y;
      t.stap(30);
      return Math.hypot(z.x - x0, z.y - y0);
    };
    const zonder = meet();
    s.bouw.testStraat({ x: v.x + 90, y: v.y + 40 }, { x: v.x + 330, y: v.y + 40 });
    expect(s.bouw.wegFactor(v.x + 290, v.y + 40)).toBe(st.snelheid);
    const met = meet();
    expect(zonder).toBeGreaterThan(0);
    expect(met / zonder).toBeGreaterThan(st.snelheid - 0.12);
    expect(met / zonder).toBeLessThan(st.snelheid + 0.12);
  });

  it('opslaan en laden: de wegen blijven, en je loopt er nog steeds sneller over', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const v = s.vuur;
    const n = s.bouwWeg();
    expect(n).toBeGreaterThan(0);
    const t2 = await opnieuw(t);
    const s2 = t2.binnen;
    const wegen = s2.bouw.lijst.filter((b: Ding) => b.soort === 'straat');
    expect(wegen.length).toBe(n);
    expect(wegen.every((b: Ding) => b.af && b.steenNodig === st.steen)).toBe(true);
    const w = wegen[0];
    expect(s2.bouw.wegFactor((w.ax + w.bx) / 2, (w.ay + w.by) / 2)).toBe(st.snelheid);
    expect(s2.bouw.wegFactor(v.x - 300, v.y - 300)).toBe(1);
  });

  it('op het bouwbord bij Overig, met de prijs per stuk', async () => {
    const t = await startSpel();
    naarDag(t);
    const hud = t.hud as Ding;
    t.binnen.geefBijl();
    hud.bouwGroep = 'overig';
    hud.openBouwBord();
    const tekst = teksten(hud.bouwBord);
    expect(tekst).toContain(nl.bouwen.straat);
    expect(tekst).toContain(nl.bouwen.perStuk(nl.bouwen.steen(st.steen)));
    hud.sluitBouwBord();
  });
});

describe('Deel I 0.49.0: de stenen toren', () => {
  it('een houten muurtoren wordt van steen: sterker, en hij blijft staan tot alle steen er ligt', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const toren = torenOpRing(t);
    const hout = toren.max;
    expect(bouw.kanOmbouwen(toren)).toBe(true);
    expect(bouw.torenPlekken(toren)).toBe(mt.plekken);
    expect(bouw.maakVanSteen(toren)).toBe(1);
    expect(toren.ombouw?.nodig).toBe(mt.steen);
    expect(toren.af).toBe(true);
    expect(bouw.torens.includes(toren)).toBe(true);
    await maakAf(t, toren);
    expect(toren.ombouw).toBeUndefined();
    expect(toren.stenen).toBe(true);
    expect(toren.max).toBe(gebouwLeven.stenenToren);
    expect(toren.max).toBeGreaterThan(hout);
    expect(toren.echt.texture.key).toContain('stenenToren');
    expect(bouw.torenPlekken(toren)).toBe(mt.steenPlekken);
    expect(bouw.kanOmbouwen(toren)).toBe(false);
  });

  it('kapot: een lege tekening van een stenen toren (het hout en de steen zijn weer nodig)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    const toren = torenOpRing(t);
    bouw.directBouwen = true;
    bouw.maakVanSteen(toren);
    bouw.directBouwen = false;
    expect(toren.stenen).toBe(true);
    expect(bouw.raak(toren, toren.leven)).toBe(true);
    expect(toren.af).toBe(false);
    expect(toren.stenen).toBe(true);
    expect(toren.steen).toBe(0);
    expect(toren.steenNodig).toBe(mt.steen);
    expect(toren.nodig).toBe(mt.hout);
    expect(toren.max).toBe(gebouwLeven.stenenToren);
  });

  it('twee bewakers op een stenen toren (op een houten toren één)', async () => {
    for (const steen of [false, true]) {
      const t = await startSpel();
      t.dag(4);
      t.spel.overlevendenErbij();
      t.spel.overlevendenErbij();
      const s = t.binnen;
      const ov = s.overlevenden;
      const barak = s.bouw.testGebouw('barak', { x: s.vuur.x - 420, y: s.vuur.y });
      const bewakers = ov.lijst.filter((m: Ding) => m.stand !== 'wacht').slice(0, 2);
      expect(bewakers.length).toBe(2);
      for (const o of bewakers) {
        o.pistool = true;
        expect(ov.stelAan(o, barak, true)).toBe(true);
      }
      const toren = torenOpRing(t);
      if (steen) {
        s.bouw.directBouwen = true;
        s.bouw.maakVanSteen(toren);
        s.bouw.directBouwen = false;
      }
      // De held staat ver weg (niet op de toren).
      s.held.x = s.vuur.x - 100;
      s.held.y = s.vuur.y;
      s.startNacht();
      t.stap(2);
      expect(bewakers.filter((o: Ding) => o.toren === toren).length).toBe(steen ? 2 : 1);
    }
  });

  it('opslaan en laden: een stenen toren blijft van steen, een toren die van steen wordt ook', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const toren = torenOpRing(t);
    s.bouw.maakVanSteen(toren);
    s.bouw.legSteen(toren, s.held);
    await vliegKlaar(t);
    const t2 = await opnieuw(t);
    const t2toren = t2.binnen.bouw.lijst.find((b: Ding) => b.soort === 'muurtoren');
    expect(t2toren.ombouw?.steen).toBe(1);
    expect(t2toren.ombouw?.nodig).toBe(mt.steen);
    await maakAf(t2, t2toren);
    expect(t2toren.stenen).toBe(true);
    const t3 = await opnieuw(t2);
    const t3toren = t3.binnen.bouw.lijst.find((b: Ding) => b.soort === 'muurtoren');
    expect(t3toren.stenen).toBe(true);
    expect(t3toren.max).toBe(gebouwLeven.stenenToren);
    expect(t3toren.echt.texture.key).toContain('stenenToren');
  });

  it('op het bouwbord bij Verdediging, grijs zonder houten muurtoren', async () => {
    const t = await startSpel();
    naarDag(t);
    const hud = t.hud as Ding;
    t.binnen.geefBijl();
    hud.bouwGroep = 'verdediging';
    hud.openBouwBord();
    const knop = () => hud.bouwBord.list.find((d: Ding) => d.list && teksten(d).includes(nl.bouwen.stenenToren));
    expect(knop()).toBeTruthy();
    expect(knop().alpha).toBeLessThan(1);
    hud.sluitBouwBord();
    torenOpRing(t);
    hud.openBouwBord();
    expect(knop().alpha).toBe(1);
    hud.sluitBouwBord();
  });
});

describe('Deel I 0.49.0: de steengroeve', () => {
  it('alleen bij rotsen; op het bouwbord bij Opslag en werk', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const bouw = s.bouw;
    // Vlak bij het vuur liggen geen rotsen.
    const plek = bouw.beginPlekGebouw('opslag', { x: s.vuur.x + 150, y: s.vuur.y + 150 });
    expect(bouw.rotsBij(plek.gx * instellingen.kaart.vakjeGrootte, plek.gy * instellingen.kaart.vakjeGrootte, instellingen.steengroeve.rotsAfstand)).toBe(false);
    expect(bouw.kanGebouw('steengroeve', plek.gx, plek.gy, 0)).toBe(false);
    const groeve = s.bouwSteengroeve();
    expect(groeve?.soort).toBe('steengroeve');
    expect(groeve.af).toBe(true);
    expect(bouw.rotsBij(groeve.x, groeve.y, instellingen.steengroeve.rotsAfstand)).toBe(true);
    const hud = t.hud as Ding;
    s.geefBijl();
    hud.bouwGroep = 'werk';
    hud.openBouwBord();
    const k = instellingen.taken.kosten.steengroeve;
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.steengroeve);
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.houtEnLappen(k.hout, k.lappen));
    hud.sluitBouwBord();
  });

  it('de steenhouwer haalt een bijl, hakt steen uit de rotsen en brengt het naar de opslag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.springNaarDag(3);
    t.stap(2);
    t.spel.overlevendenErbij();
    t.stap(2);
    const ov = s.overlevenden;
    const groeve = s.bouwSteengroeve();
    // Een bijl in de groeve en een opslag vlak bij het vuur.
    groeve.voorwerpen.push({ naam: 'bijl', zeld: 'gewoon' });
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('opslag', { x: s.vuur.x + 160, y: s.vuur.y - 160 });
    const opslag = s.bouw.plaatsGebouw('opslag', plek.gx, plek.gy, 0);
    s.bouw.directBouwen = false;
    expect(opslag?.af).toBe(true);
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    expect(ov.stelAan(o, groeve, true)).toBe(true);
    expect(ov.baan(o)).toBe('steenhouwer');
    let hakt = false;
    for (let i = 0; i < 160 && (opslag.steenVoorraad ?? 0) === 0; i++) {
      t.stap(60);
      if (o.werk?.soort === 'rotsHakken') hakt = true;
    }
    expect(o.bijl).toBe(true);
    expect(hakt).toBe(true);
    expect(opslag.steenVoorraad ?? 0).toBeGreaterThan(0);
    // 's Nachts houdt hij zijn bijl (een steenhouwer hakt met een bijl), en hij vecht ermee.
    s.startNacht();
    t.stap(2);
    expect(o.bijl).toBe(true);
  });

  it('opslaan en laden: de steengroeve blijft, met wie er werkt', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.springNaarDag(3);
    t.stap(2);
    t.spel.overlevendenErbij();
    t.stap(2);
    const groeve = s.bouwSteengroeve();
    const o = s.overlevenden.lijst.find((m: Ding) => m.stand !== 'wacht');
    s.overlevenden.stelAan(o, groeve, true);
    const t2 = await opnieuw(t, () => {});
    const g2 = t2.binnen.bouw.lijst.find((b: Ding) => b.soort === 'steengroeve');
    expect(g2?.af).toBe(true);
    const o2 = t2.binnen.overlevenden.lijst.find((m: Ding) => m.naam === o.naam);
    expect(t2.binnen.overlevenden.baan(o2)).toBe('steenhouwer');
  });
});
