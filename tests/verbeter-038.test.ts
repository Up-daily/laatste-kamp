// Verbeterpunten na de test van 0.37 (0.38.0, deel A): het spel makkelijker voor testers (alles in instellingen.balans),
// het alarm (pistool, bijl of mes; geen gratis kogels), pijltjes standaard alleen naar gemelde zombies (en bij een
// bewaker op de muur), de radio direct aan de wachter geven, de looter draagt de buit van twee lichamen, groter op een
// heuvel en op een muurtoren, de poort zwaait open, fakkels op de muur aan en uit, het bordje van een tent, minder
// bloemetjes en twee paadjes.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { landschapVormen } from '../src/config/kaart';
import { nachtVan } from '../src/scenes/SpelScene';
import { landschap } from '../src/systemen/landschap';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0): Ding {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

/** Dag 4 met overlevenden (zonder taak) in het kamp. */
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

describe('balans voor testers (op één plek)', () => {
  test('40% minder zombies, alarm 4, baas half zo sterk, renners vanaf 7, kolossen vanaf 9', () => {
    const b = instellingen.balans;
    expect(b.zombiesPerNacht).toBe(0.6);
    expect(nachtVan(1).aantal).toBe(Math.round(instellingen.nachten[0].aantal * 0.6));
    expect(nachtVan(10).aantal).toBe(Math.round(instellingen.nachten[9].aantal * 0.6));
    expect(instellingen.omroepmast.extraZombies).toBe(4);
    expect(instellingen.zombieSoorten.baas.leven).toBe(10);
    expect(instellingen.zombieSoorten.renner.vanafNacht).toBe(7);
    expect(instellingen.zombieSoorten.kolos.vanafNacht).toBe(9);
  });
});

describe('het alarm', () => {
  test('geen gratis kogels; zonder pistool vecht hij met een mes, een houthakker met zijn bijl; wachtenden niet', async () => {
    const { t, s, ov, mensen } = await kamp();
    const hut = bouwMeteen(t, 'houthakkershut', -320);
    expect(ov.stelAan(mensen[0], hut)).toBe(true);
    mensen[0].bijl = true;
    s.bouwOmroepmast();
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    for (const o of mensen) o.kogels = 0;
    const klappen: { o: Ding; bijl: boolean }[] = [];
    const echt = ov.slaan;
    ov.slaan = (o: Ding, z: Ding, schade: number, bijl: boolean) => {
      klappen.push({ o, bijl });
      echt(o, z, schade, bijl);
    };
    expect(s.alarm()).toBe(true);
    for (const o of mensen) {
      expect(o.alarm).toBe(true);
      expect(o.kogels).toBe(0);
    }
    // Wachtenden bij het vuur (nog niet aangenomen) vechten niet mee.
    for (const o of ov.lijst.filter((m: Ding) => m.stand === 'wacht')) expect(o.alarm).toBe(false);
    t.stap(60 * 6);
    // Een zombie vlak bij hun plek bij het vuur: ze gaan erop af en slaan.
    const z = s.extraZombies(1, true) ?? s.zombies.lijst.filter((x: Ding) => x.actief).at(-1);
    const doel = s.zombies.lijst.filter((x: Ding) => x.actief).at(-1);
    doel.leven = 10000;
    doel.snelheid = 0;
    doel.x = mensen[0].alarmPlek.x + 40;
    doel.y = mensen[0].alarmPlek.y;
    void z;
    for (let i = 0; i < 60 * 8 && !klappen.some((k) => k.o === mensen[0]); i++) t.stap(1);
    const vanHakker = klappen.find((k) => k.o === mensen[0]);
    expect(vanHakker?.bijl).toBe(true);
    for (const k of klappen.filter((x) => x.o !== mensen[0])) expect(k.bijl).toBe(false);
    expect(doel.leven).toBeLessThan(10000);
  });
});

describe('het alarm met een wapenkamer (0.39.1)', () => {
  test('zonder wapen pakt hij een pistool als er pistolen en kogels liggen; anders mes; \'s ochtends gaat het terug', async () => {
    const { t, s, ov, mensen } = await kamp();
    const wk = bouwMeteen(t, 'wapenkamer', 0, -320);
    wk.pistolen = 1;
    wk.inhoud = 0;
    s.bouwOmroepmast();
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    // Wel een pistool maar geen kogels: niemand pakt het.
    expect(s.alarm()).toBe(true);
    for (const o of mensen) expect(o.pistool).toBe(false);
    expect(wk.pistolen).toBe(1);
    // De volgende nacht, met kogels: één pistool, dus één pakt het; de ander vecht met een mes.
    t.spel.nachtKlaar();
    t.stap(5);
    t.spel.naarDag();
    t.stap(5);
    wk.inhoud = 50;
    s.startNacht();
    s.zombies.ruimOp();
    expect(s.alarm()).toBe(true);
    const metPistool = mensen.filter((o: Ding) => o.pistool);
    expect(metPistool.length).toBe(1);
    expect(metPistool[0].alarmPistool).toBe(true);
    expect(wk.pistolen).toBe(0);
    // Zonder kogels haalt hij ze bij de wapenkamer (zoals een bewaker).
    metPistool[0].kogels = 0;
    for (let i = 0; i < 60 * 30 && metPistool[0].kogels === 0; i++) t.stap(1);
    expect(metPistool[0].kogels).toBeGreaterThan(0);
    expect(wk.inhoud).toBeLessThan(50);
    // 's Ochtends gaat het pistool terug.
    t.spel.nachtKlaar();
    t.stap(5);
    t.spel.naarDag();
    t.stap(5);
    expect(metPistool[0].pistool).toBe(false);
    expect(wk.pistolen).toBe(1);
    void ov;
  });
});

describe('pijltjes', () => {
  test('standaard alleen gemeld; een zombie bij een bewaker op de muur krijgt er wel een', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const hud = t.hud as Ding;
    expect(hud.pijltjesAlleenGemeld).toBe(true);
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    const z = s.zombies.lijst.filter((x: Ding) => x.actief).at(-1);
    z.x = s.held.x + 900;
    z.y = s.held.y;
    z.snelheid = 0;
    const zichtbaar = () => hud.pijltjes.filter((p: Ding) => p.visible).length;
    t.stap(3);
    expect(zichtbaar()).toBe(0);
    // Een bewaker op de muur vlak bij die zombie.
    s.overlevenden.lijst.push({ x: z.x - 100, y: z.y, opMuur: true, leven: 50, slaapt: false, stand: 'post' });
    hud.tekenPijltjes();
    expect(zichtbaar()).toBe(1);
    s.overlevenden.lijst.pop();
  });
});

describe('radio aan de wachter', () => {
  test('de held geeft een radio die hij bij zich heeft direct aan de wachter van de toren', async () => {
    const { t, s, ov, mensen } = await kamp();
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x, y: s.vuur.y - 190 });
    const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    expect(ov.stelAan(mensen[0], toren)).toBe(true);
    expect(s.geefRadioAan(toren)).toBe(false); // de held heeft er geen
    // Zonder wapenkamer neemt de held er toch één mee (om te geven).
    expect(s.heldRadioPlek()).toBe(true);
    s.held.radiosMee = 1;
    expect(s.heldRadioPlek()).toBe(false);
    expect(s.geefRadioAan(toren)).toBe(true);
    expect(mensen[0].radio).toBe(true);
    expect(s.held.radiosMee).toBe(0);
    expect(s.geefRadioAan(toren)).toBe(false); // hij heeft er al een
    void t;
  });
});

describe('looter', () => {
  test('neemt alles uit een lichaam mee en doorzoekt eerst een tweede lichaam voor hij afgeeft', async () => {
    const { t, s, ov, mensen } = await kamp();
    const post = bouwMeteen(t, 'verzamelpost', 300);
    expect(instellingen.taken.looterLichamen).toBe(2);
    const o = mensen[0];
    expect(ov.stelAan(o, post)).toBe(true);
    // (Op open grond tussen het vuur en de post.)
    s.lichamen.leg(s.vuur.x + 150, s.vuur.y + 90, 0, 'loper', 3, 1, 1);
    s.lichamen.leg(s.vuur.x + 190, s.vuur.y + 130, 0, 'loper', 2, 0, 1);
    let tweede = false;
    for (let i = 0; i < 60 * 40 && !tweede; i++) {
      t.stap(1);
      if (o.buit && o.buit.lichamen === 1 && o.werk?.soort === 'looten') tweede = true;
    }
    expect(tweede).toBe(true);
    for (let i = 0; i < 60 * 20 && (o.buit?.lichamen ?? 0) < 2; i++) t.stap(1);
    expect(o.buit.lappen).toBe(2);
    expect(o.buit.eten).toBe(1);
  });
});

describe('hoogte, poort en fakkels', () => {
  test('op een heuvel is de held iets groter; een muurtoren heeft een fakkel die je weg kunt halen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    // Een punt op een heuvel zoeken.
    let heuvel: { x: number; y: number } | null = null;
    for (let x = 200; x < 4000 && !heuvel; x += 40) for (let y = 200; y < 4000 && !heuvel; y += 40) if (landschap.heuvel(x, y)) heuvel = { x, y };
    expect(heuvel).not.toBeNull();
    s.held.x = heuvel!.x;
    s.held.y = heuvel!.y;
    t.stap(30);
    expect(s.held.beeld.scale).toBeCloseTo(instellingen.landschap.heuvelSchaal, 2);

    s.ommuringRondVuur();
    const stuk = s.bouw.lijst.find((b: Ding) => b.soort === 'muur' && b.af && !b.poort && !b.trap);
    s.bouw.directBouwen = true;
    const toren = s.bouw.plaatsMuurtoren(stuk);
    s.bouw.directBouwen = false;
    expect(toren.fakkel).toBeTruthy();
    const voor = s.bouw.lichten.length;
    expect(s.bouw.wisselFakkel(toren)).toBe(false);
    expect(s.bouw.lichten.length).toBe(voor - 1);
    // Een stuk muur: aan en weer uit (gratis).
    const aan = !!stuk.fakkel;
    expect(s.bouw.wisselFakkel(stuk)).toBe(!aan);
    expect(s.bouw.wisselFakkel(stuk)).toBe(aan);
    // Een poort: geen fakkel.
    const poort = s.bouw.lijst.find((b: Ding) => b.poort);
    expect(s.bouw.kanFakkel(poort)).toBe(false);
  });

  test('de poort zwaait open als iemand erdoor wil, en weer dicht', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.ommuringRondVuur();
    const deur = s.bouw.lijst.find((b: Ding) => b.poort && b.af);
    const dicht = deur.echt.rotation;
    const mx = (deur.ax + deur.bx) / 2;
    const my = (deur.ay + deur.by) / 2;
    s.bouw.werkPoortenBij([[{ x: mx, y: my }]], 1 / 60);
    expect(deur.poort.open).toBe(true);
    const verschil = () => Math.abs(Math.atan2(Math.sin(deur.echt.rotation - dicht), Math.cos(deur.echt.rotation - dicht)));
    // (Iemand blijft voor de poort staan, anders gaat hij vanzelf weer dicht.)
    for (let i = 0; i < 300 && s.tweens.isTweening(deur.echt); i++) {
      s.bouw.werkPoortenBij([[{ x: mx, y: my }]], 1 / 60);
      t.stap(1);
    }
    expect(verschil()).toBeGreaterThan(1.4);
    for (let i = 0; i < 90; i++) s.bouw.werkPoortenBij([[]], 1 / 60);
    expect(deur.poort.open).toBe(false);
    for (let i = 0; i < 300 && s.tweens.isTweening(deur.echt); i++) t.stap(1);
    expect(verschil()).toBeLessThan(0.01);
  });
});

describe('tent en landschap', () => {
  test('tik op een tent: wie erin slapen en hoeveel plek er is', async () => {
    const { t, s, mensen } = await kamp();
    const hud = t.hud as Ding;
    const tent = mensen[0].tent;
    hud.toonTentBord(tent);
    const teksten = hud.afbreekBord.list.filter((d: Ding) => d.type === 'Text').map((d: Ding) => d.text);
    for (const o of mensen.filter((m: Ding) => m.tent === tent)) expect(teksten).toContain(o.naam);
    void s;
  });

  test('een derde van de bloemetjes en twee paadjes', () => {
    expect(instellingen.landschap.bloemGroepjes).toBe(20);
    expect(landschapVormen.paden.length).toBe(2);
  });
});
