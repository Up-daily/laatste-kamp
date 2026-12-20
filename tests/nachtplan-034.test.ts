// Deel B van versie 0.34.0: de nachtplanner (verborgen). Zombies komen van de kant waar de verdediging de vorige
// nacht zwak was, wisselen van kant, soms een willekeurige kant; vanaf nacht 6 soms een afleiding met sluipers die
// buiten het zicht van uitkijktorens blijven.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen, kaartMaat } from '../src/config/instellingen';
import {
  hoekVan,
  isNachtPlan,
  kantVan,
  KANTEN,
  maakNachtPlan,
  VerdedigingsMeter,
  type Kant,
  type NachtPlan,
  type PlanInvoer,
} from '../src/systemen/nachtplan';
import { Stroming } from '../src/systemen/stroming';
import { vastToeval } from '../src/systemen/ruis';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const p = instellingen.nachtplan;

/** Een toeval dat deze getallen na elkaar geeft (daarna steeds het laatste). */
function reeks(...getallen: number[]): () => number {
  let i = 0;
  return () => getallen[Math.min(i++, getallen.length - 1)];
}

function invoer(over: Partial<PlanInvoer> = {}): PlanInvoer {
  return { nacht: 3, aantal: 20, duur: 85, verdediging: null, vorigeHoofd: null, kanten: [true, true, true, true], ...over };
}

const som = (lijst: readonly number[]) => lijst.reduce((s, x) => s + x, 0);

describe('Nachtplanner: de regels (los van het spel)', () => {
  it('kanten: noord is boven, oost rechts, zuid onder, west links', () => {
    expect(kantVan(0, -1)).toBe(0);
    expect(kantVan(1, 0)).toBe(1);
    expect(kantVan(0, 1)).toBe(2);
    expect(kantVan(-1, 0)).toBe(3);
    for (const k of KANTEN) expect(kantVan(Math.cos(hoekVan(k)), Math.sin(hoekVan(k)))).toBe(k);
  });

  it('zonder vorige nacht: een kant, de verdeling telt op tot 1, een grote groep op 30% van de nacht, geen afleiding', () => {
    const plan = maakNachtPlan(invoer(), reeks(0.99, 0.5));
    expect(KANTEN).toContain(plan.hoofd);
    expect(som(plan.verdeling)).toBeCloseTo(1, 9);
    expect(plan.verdeling[plan.hoofd]).toBeCloseTo(p.hoofdDeel, 9);
    expect(plan.groepen).toEqual([{ kant: plan.hoofd, aantal: Math.round(20 * p.groepDeel), na: 85 * p.groepMoment, sluip: false }]);
    expect(plan.afleiding).toBe(false);
  });

  it('ze komen van de kant zonder muur', () => {
    const plan = maakNachtPlan(invoer({ verdediging: { muur: [1, 1, 0, 1], schutters: [0, 0, 0, 0] } }), reeks(0.99, 0));
    expect(plan.hoofd).toBe(2);
    // De losse zombies: de helft van die kant, de rest (gelijk, want even sterk) over de andere drie.
    expect(plan.verdeling[2]).toBeCloseTo(0.5, 9);
    for (const k of [0, 1, 3]) expect(plan.verdeling[k]).toBeCloseTo(0.5 / 3, 9);
  });

  it('ze komen van de kant met de minste schutters (bij muren rondom)', () => {
    const plan = maakNachtPlan(invoer({ verdediging: { muur: [1, 1, 1, 1], schutters: [2, 1.5, 3, 0.5] } }), reeks(0.99, 0));
    expect(plan.hoofd).toBe(3);
  });

  it('nooit van een kant waar geen zombie kan verschijnen (de overkant van de rivier)', () => {
    const plan = maakNachtPlan(
      invoer({ verdediging: { muur: [1, 0, 1, 1], schutters: [0, 0, 0, 0] }, kanten: [true, false, true, true] }),
      reeks(0.99, 0),
    );
    expect(plan.hoofd).not.toBe(1);
    expect(plan.verdeling[1]).toBe(0);
    for (const r of [0, 0.3, 0.6, 0.99]) expect(maakNachtPlan(invoer({ kanten: [true, false, true, true] }), reeks(0, r)).hoofd).not.toBe(1);
  });

  it('staat alle verdediging aan één kant, dan komen ze van een andere kant (ook bij een willekeurige keuze)', () => {
    const v = { muur: [0, 0, 0, 0], schutters: [4, 0, 0, 0] };
    expect(maakNachtPlan(invoer({ verdediging: v }), reeks(0.99, 0)).hoofd).not.toBe(0);
    for (const r of [0, 0.3, 0.6, 0.99]) expect(maakNachtPlan(invoer({ verdediging: v }), reeks(0, r)).hoofd).not.toBe(0);
  });

  it('ze wisselen graag van kant: bij gelijke kanten niet weer de kant van vorige nacht', () => {
    for (const r of [0, 0.5, 0.99]) expect(maakNachtPlan(invoer({ vorigeHoofd: 2 }), reeks(0.99, r)).hoofd).not.toBe(2);
    // Maar is die kant nog steeds veel zwakker, dan toch weer daar.
    const v = { muur: [1, 1, 0, 1], schutters: [2, 2, 0, 2] };
    expect(maakNachtPlan(invoer({ verdediging: v, vorigeHoofd: 2 }), reeks(0.99, 0)).hoofd).toBe(2);
  });

  it('soms een willekeurige kant', () => {
    const v = { muur: [1, 1, 0, 1], schutters: [0, 0, 0, 0] };
    // Het eerste getal onder de kans: willekeurig; het tweede kiest de kant (0 = noord).
    expect(maakNachtPlan(invoer({ verdediging: v }), reeks(p.willekeurigKans / 2, 0)).hoofd).toBe(0);
    // Over veel nachten komen ze meestal van de zwakke kant, maar niet altijd.
    let zwak = 0;
    for (let i = 0; i < 400; i++) if (maakNachtPlan(invoer({ verdediging: v }), vastToeval(i * 7919)).hoofd === 2) zwak++;
    expect(zwak).toBeGreaterThan(300);
    expect(zwak).toBeLessThan(400);
  });

  it('een afleiding pas vanaf nacht 6: een grote groep, en kort daarna 1 tot 5 sluipers van een andere kant', () => {
    expect(maakNachtPlan(invoer({ nacht: p.afleidingVanafNacht - 1, aantal: 38, duur: 100 }), reeks(0.99, 0, 0, 0, 0)).afleiding).toBe(false);
    const plan = maakNachtPlan(invoer({ nacht: p.afleidingVanafNacht, aantal: 38, duur: 100 }), reeks(0.99, 0, 0, 0.99, 0));
    expect(plan.afleiding).toBe(true);
    const [groot, sluip] = plan.groepen;
    expect(groot.sluip).toBe(false);
    expect(groot.aantal).toBeGreaterThanOrEqual(10);
    expect(sluip.sluip).toBe(true);
    expect(sluip.aantal).toBe(p.sluipers[1]);
    expect(sluip.kant).not.toBe(groot.kant);
    expect(sluip.na).toBeCloseTo(groot.na + p.sluipNaSeconden, 9);
    // Minstens 1 sluiper.
    expect(maakNachtPlan(invoer({ nacht: 6, aantal: 38, duur: 100 }), reeks(0.99, 0, 0, 0, 0)).groepen[1].aantal).toBe(p.sluipers[0]);
    // Geen afleiding als het toeval nee zegt.
    expect(maakNachtPlan(invoer({ nacht: 6, aantal: 38, duur: 100 }), reeks(0.99, 0, 0.99)).afleiding).toBe(false);
  });

  it('een bewaard plan wordt herkend; iets vreemds niet', () => {
    const plan = maakNachtPlan(invoer({ nacht: 7, aantal: 45, duur: 105 }), vastToeval(42));
    expect(isNachtPlan(JSON.parse(JSON.stringify(plan)))).toBe(true);
    expect(isNachtPlan(null)).toBe(false);
    expect(isNachtPlan({ nacht: 2, hoofd: 5, verdeling: [1, 0, 0, 0], groepen: [], afleiding: false })).toBe(false);
    expect(isNachtPlan({ nacht: 2, hoofd: 1, verdeling: [1, 0, 0], groepen: [], afleiding: false })).toBe(false);
  });

  it('de meter rekent het gemiddelde over de nacht uit', () => {
    const m = new VerdedigingsMeter();
    expect(m.uitslag()).toBe(null);
    m.meet({ muur: [1, 0, 0, 0], schutters: [2, 0, 0, 0] });
    m.meet({ muur: [0, 0, 0, 0], schutters: [0, 0, 1, 0] });
    expect(m.uitslag()).toEqual({ muur: [0.5, 0, 0, 0], schutters: [1, 0, 0.5, 0] });
    m.wis();
    expect(m.uitslag()).toBe(null);
  });
});

describe('Sluipers: een route buiten het zicht van uitkijktorens', () => {
  it('op een open kaart loopt de route om een duur gebied heen', () => {
    const midden = { x: kaartMaat.breedte / 2, y: kaartMaat.hoogte / 2 };
    const vrij = { hard: () => false, versie: 1 };
    // Een "toren" tussen het begin en het vuur: een rondje van 300 dat duur is.
    const toren = { x: midden.x, y: midden.y - 500, r: 300 };
    const extra = {
      vakken: (cel: number, markeer: (vx: number, vy: number, kost: number) => void) => {
        for (let vy = 0; vy * cel < kaartMaat.hoogte; vy++) {
          for (let vx = 0; vx * cel < kaartMaat.breedte; vx++) {
            if (Math.hypot((vx + 0.5) * cel - toren.x, (vy + 0.5) * cel - toren.y) <= toren.r) markeer(vx, vy, p.zichtKost);
          }
        }
      },
      kenmerk: () => 1,
    };
    const gewoon = new Stroming(midden, vrij, () => []);
    const sluip = new Stroming(midden, vrij, () => [], undefined, extra);
    sluip.kijkGebouwen();
    const binnen = (route: Stroming) => {
      let x = midden.x;
      let y = midden.y - 1100;
      const uit = { x: 0, y: 0 };
      let n = 0;
      for (let stap = 0; stap < 400 && route.volgende(x, y, uit); stap++) {
        x = uit.x;
        y = uit.y;
        if (Math.hypot(x - toren.x, y - toren.y) <= toren.r) n++;
      }
      expect(Math.hypot(x - midden.x, y - midden.y)).toBeLessThan(64);
      return n;
    };
    expect(sluip.extraKosten).toBe(false);
    const gewoonBinnen = binnen(gewoon);
    const sluipBinnen = binnen(sluip);
    expect(sluip.extraKosten).toBe(true);
    expect(gewoonBinnen).toBeGreaterThan(5);
    expect(sluipBinnen).toBe(0);
  });

  it('in het spel: een uitkijktoren maakt de route van sluipers duurder in zijn zicht (de gewone route niet)', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x, y: s.vuur.y - 260 });
    const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    expect(toren?.af).toBe(true);
    t.stap(2);
    s.sluipStroming.kijkGebouwen();
    const x = toren.x + 120;
    const y = toren.y - 120;
    expect(s.sluipStroming.afstandBij(x, y)).toBeGreaterThan(s.stroming.afstandBij(x, y));
    expect(s.sluipStroming.extraKosten).toBe(true);
  });

  it('een sluiper laat zich niet door een fakkel lokken', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.spel.springNaarNacht(2);
    s.zombies.ruimOp();
    s.zombieSchade = false;
    const z = s.zombies.laatVerschijnen(undefined, 2, true);
    expect(z?.sluip).toBe(true);
    t.stap(5);
    s.held.x = z.x > s.vuur.x ? 80 : 4000;
    const bouw = s.bouw;
    const v = instellingen.kaart.vakjeGrootte;
    let f = null;
    bouw.directBouwen = true;
    for (let i = 0; i < 16 && !f; i++) {
      const hoek = (i / 16) * Math.PI * 2;
      const gx = Math.round((z.x + Math.cos(hoek) * 130) / v);
      const gy = Math.round((z.y + Math.sin(hoek) * 130) / v);
      if (bouw.kanGebouw('fakkel', gx, gy)) f = bouw.plaatsFakkel(gx, gy);
    }
    bouw.directBouwen = false;
    expect(f?.af).toBe(true);
    t.stap(40);
    expect(z.licht).toBe(null);
    expect(z.doel).not.toBe('licht');
  });
});

/** Een wal van 600 breed, 250 boven het vuur (de noordkant). */
function muurNoord(t: TestSpel): void {
  const b = t.binnen.bouw;
  const v = t.binnen.vuur;
  b.directBouwen = true;
  const spoor = [];
  for (let x = -300; x <= 300; x += 8) spoor.push({ x: v.x + x, y: v.y - 250 });
  b.plaatsMuren(b.muurUitSpoor(spoor, 0));
  b.directBouwen = false;
}

/** Een zaadje waarbij de planner voor die nacht niet "willekeurig" kiest. */
function logischZaad(nacht: number): number {
  for (let z = 0; ; z++) if (vastToeval(z + nacht * 1009)() >= p.willekeurigKans) return z;
}

describe('Nachtplanner in het spel', () => {
  it('meet muren en schutters per kant', async () => {
    const t = await startSpel();
    t.dag(3);
    const s = t.binnen;
    expect(s.meetVerdediging()).toEqual({ muur: [0, 0, 0, 0], schutters: [0, 0, 0, 0] });
    muurNoord(t);
    const m = s.meetVerdediging();
    expect(m.muur[0]).toBe(1);
    expect(m.muur[1]).toBe(0);
    expect(m.muur[2]).toBe(0);
    expect(m.muur[3]).toBe(0);
    // Een overlevende boven op de muur aan de noordkant telt als schutter daar.
    s.overlevendenErbij();
    const o = s.overlevenden.lijst.find((x: Ding) => x.stand !== 'wacht');
    o.x = s.vuur.x + 20;
    o.y = s.vuur.y - 250;
    o.opMuur = true;
    expect(s.meetVerdediging().schutters).toEqual([1, 0, 0, 0]);
    o.opMuur = false;
  });

  it('bij zonsopgang komt het plan voor de volgende nacht: niet van de kant met de muur', async () => {
    const t = await startSpel();
    const s = t.binnen;
    // (Het spel begint met nacht 1.)
    expect(s.fase).toBe('nacht');
    muurNoord(t);
    s.planZaad = logischZaad(2);
    s.zombieSchade = false;
    expect(s.nachtplan.nacht).toBe(1);
    t.stap(60 * 12);
    expect(s.verdedigingsMeter.keer).toBeGreaterThanOrEqual(2);
    s.nachtKlaar();
    t.stap(2);
    expect(s.fase).toBe('ochtend');
    expect(s.nachtplan.nacht).toBe(2);
    expect(s.nachtplan.hoofd).not.toBe(0);
    expect(s.verdedigingsMeter.keer).toBe(0);
  });

  it('de losse zombies en de groepen komen van de kant uit het plan', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const zs = s.zombies;
    const plekken: { x: number; y: number; kant: Kant | undefined }[] = [];
    const echt = zs.laatVerschijnen.bind(zs);
    zs.laatVerschijnen = (max?: number, kant?: Kant, sluip?: boolean, groepKant?: number) => {
      const z = echt(max, kant, sluip, groepKant);
      if (z) plekken.push({ x: z.x, y: z.y, kant });
      return z;
    };
    // (Het spel begint met nacht 1.) Het plan voor nacht 2, en dan meteen naar nacht 2.
    const plan: NachtPlan = { nacht: 2, hoofd: 2, verdeling: [0, 0, 1, 0], groepen: [{ kant: 3, aantal: 5, na: 1, sluip: false }], afleiding: false };
    s.nachtplan = plan;
    t.spel.springNaarNacht(2);
    expect(s.nachtplan).toBe(plan);
    s.zombieSchade = false;
    t.stap(60 * 10);
    const groep = zs.lijst.filter((z: Ding) => z.actief && z.groepKant === 3);
    expect(groep.length).toBe(5);
    expect(plekken.filter((x) => x.kant === 3).length).toBe(5);
    expect(plekken.some((x) => x.kant === 2)).toBe(true);
    for (const x of plekken) expect(kantVan(x.x - s.vuur.x, x.y - s.vuur.y)).toBe(x.kant);
  });

  it('testknop "Stuur een afleiding": overdag begint de nacht, een grote groep en daarna een paar sluipers', async () => {
    const t = await startSpel();
    const s = t.binnen;
    // (Het spel begint met nacht 1: eerst naar de dag.)
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    expect(s.fase).toBe('dag');
    const zs = s.zombies;
    const echt = zs.laatVerschijnen.bind(zs);
    const komen: Ding[] = [];
    zs.laatVerschijnen = (max?: number, kant?: Kant, sluip?: boolean, groepKant?: number) => {
      const z = echt(max, kant, sluip, groepKant);
      if (z) komen.push({ sluip: z.sluip, groepKant: z.groepKant, klok: zs.klok });
      return z;
    };
    expect(s.stuurAfleiding()).toBe(true);
    expect(s.fase).toBe('nacht');
    s.zombieSchade = false;
    expect(zs.groepenOver).toBeGreaterThanOrEqual(10 + p.sluipers[0]);
    t.stap(60 * (p.sluipNaSeconden + p.sluipSeconden + 3));
    const sluipers = komen.filter((z) => z.sluip);
    expect(sluipers.length).toBeGreaterThanOrEqual(p.sluipers[0]);
    expect(sluipers.length).toBeLessThanOrEqual(p.sluipers[1]);
    // De sluipers komen pas na de grote groep.
    expect(Math.min(...sluipers.map((z) => z.klok))).toBeGreaterThanOrEqual(p.sluipNaSeconden - 0.1);
    expect(komen.filter((z) => !z.sluip && z.groepKant >= 0).length).toBeGreaterThanOrEqual(10);
  });

  it('het plan wordt bewaard en geladen; een spel zonder plan (0.33) laadt gewoon en krijgt bij de nacht een plan', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.nachtKlaar();
    t.stap(2);
    s.naarDag();
    const voor = s.maakOpslag() as Opgeslagen;
    expect(voor.nachtplan?.nacht).toBe(2);
    const tekst = JSON.stringify(voor);
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    if (g.soort === 'goed') (t2.hud as Ding).verderSpelen(g.data);
    const { tijd: _a, ...v } = voor;
    const { tijd: _b, ...n } = t2.binnen.maakOpslag() as Opgeslagen;
    expect(n).toEqual(v);
    // Zonder plan (een spel uit 0.33.x).
    const oud = JSON.parse(tekst);
    delete oud.nachtplan;
    delete oud.planZaad;
    const oudTekst = JSON.stringify(oud);
    const t3 = await startSpel(oudTekst);
    const g3 = ontleed(oudTekst);
    expect(g3.soort).toBe('goed');
    if (g3.soort === 'goed') (t3.hud as Ding).verderSpelen(g3.data);
    expect(t3.binnen.nachtplan).toBe(null);
    t3.binnen.startNacht();
    expect(t3.binnen.nachtplan.nacht).toBe(2);
  });
});

describe('Nachtplanner: de eerste nachten', () => {
  it('de eerste nachten (om te leren) nog geen grote groep, wel een hoofdkant', () => {
    for (let n = 1; n < p.groepVanafNacht; n++) {
      const plan = maakNachtPlan(invoer({ nacht: n, aantal: 12, duur: 75 }), reeks(0.99, 0));
      expect(plan.groepen).toEqual([]);
      expect(plan.verdeling[plan.hoofd]).toBeCloseTo(p.hoofdDeel, 9);
    }
    expect(maakNachtPlan(invoer({ nacht: p.groepVanafNacht }), reeks(0.99, 0)).groepen.length).toBe(1);
  });
});
