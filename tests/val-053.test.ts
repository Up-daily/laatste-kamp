// Deel J van versie 0.53.0: de val.
// - Een kuil met houten spiesen, gebouwd door een bouwer met een schep (4 hout voor de spiesen).
// - Domme zombies lopen erin en gaan dood (geen lichaam: niets te looten); slimme zombies (sluipers van een afleiding)
//   lopen eromheen.
// - Na ongeveer 5 zombies is de val vol en lopen de volgende eroverheen. Overdag maakt een bouwer hem leeg en zet nieuwe
//   spiesen (weer hout).
// - Een kolos valt erin, verliest een kwart van zijn leven (sinds 0.54.0) en klimt eruit; de baas loopt eroverheen. De held
//   en overlevenden lopen eromheen.
// - Sinds 0.54.0 staat hij op het bouwbord bij Verdediging (dat bord groeit mee met het aantal knoppen).
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { kolosSchade, leesValInhoud, moetLeeg, valErbij, valReactie, valWerkt } from '../src/systemen/vallen';
import { losDeel } from '../src/systemen/zombiesoorten';
import { nachtVan } from '../src/scenes/SpelScene';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const vl = instellingen.val;
const vakje = instellingen.kaart.vakjeGrootte;

/** Naar de dag (het spel begint met nacht 1). */
function naarDag(t: TestSpel): void {
  t.binnen.nachtKlaar();
  t.stap(2);
  t.binnen.naarDag();
}

/** Alle teksten in een bord (ook in containers erin). */
function teksten(d: Ding): string {
  if (!d) return '';
  if (typeof d.text === 'string') return d.text;
  return (d.list ?? []).map(teksten).join(' | ');
}

/** Opslaan en in een nieuw spel weer laden; wat daarna bewaard wordt, is hetzelfde. Geeft het nieuwe spel. */
async function opnieuw(t: TestSpel): Promise<TestSpel> {
  const voor = t.binnen.maakOpslag() as Opgeslagen & Ding;
  const tekst = JSON.stringify(voor);
  const t2 = await startSpel(tekst);
  const gelezen = ontleed(tekst);
  expect(gelezen.soort).toBe('goed');
  if (gelezen.soort === 'goed') (t2.hud as Ding).verderSpelen(gelezen.data);
  const na = t2.binnen.maakOpslag() as Opgeslagen;
  const { tijd: _a, ...v } = voor;
  const { tijd: _b, ...n } = na;
  expect(n).toEqual(v);
  return t2;
}

/** Een val die meteen af is, op (x, y). */
function valOp(s: Ding, x: number, y: number): Ding {
  const direct = s.bouw.directBouwen;
  s.bouw.directBouwen = true;
  const b = s.bouw.plaatsVal(x / vakje, y / vakje, 0);
  s.bouw.directBouwen = direct;
  expect(b).not.toBeNull();
  expect(b.af).toBe(true);
  return b;
}

/** Eén zombie van soort `naam` op (x, y). */
function zombieOp(s: Ding, naam: Ding, x: number, y: number, sluip = false): Ding {
  const z = s.zombies.laatVerschijnen(Infinity, undefined, sluip, -1, losDeel(nachtVan(s.nacht), naam));
  z.x = x;
  z.y = y;
  return z;
}

/** Een nacht zonder andere zombies, met een val rechts van het vuur. Geeft spel, val en de plek waar zombies beginnen. */
async function nachtMetVal(): Promise<{ t: TestSpel; s: Ding; val: Ding; start: { x: number; y: number } }> {
  const t = await startSpel();
  const s = t.binnen;
  s.zombies.ruimOp();
  s.zombieSchade = false;
  // De held schiet niet (geen kogels) en staat aan de andere kant van het vuur: alleen de val doet iets.
  s.held.kogels = 0;
  const v = s.vuur;
  s.held.x = v.x - 160;
  s.held.y = v.y + 60;
  const val = valOp(s, v.x + 220, v.y);
  return { t, s, val, start: { x: val.x + 200, y: val.y } };
}

describe('Deel J 0.53.0: de regels van de val (zonder spel)', () => {
  it('een domme zombie gaat dood, een kolos klimt eruit, een sluiper loopt eromheen, de baas loopt eroverheen', () => {
    const val = { af: true, inhoud: 0 };
    expect(valReactie('loper', false, val, vl.vol)).toBe('dood');
    expect(valReactie('renner', false, val, vl.vol)).toBe('dood');
    expect(valReactie('kolos', false, val, vl.vol)).toBe('klimt');
    expect(valReactie('baas', false, val, vl.vol)).toBe('over');
    expect(valReactie('loper', true, val, vl.vol)).toBe('om');
    expect(valReactie('kolos', true, val, vl.vol)).toBe('om');
  });

  it('een volle val of een tekening: iedereen loopt eroverheen (een sluiper blijft eromheen lopen)', () => {
    const vol = { af: true, inhoud: vl.vol };
    expect(valReactie('loper', false, vol, vl.vol)).toBe('over');
    expect(valReactie('kolos', false, vol, vl.vol)).toBe('over');
    expect(valReactie('loper', true, vol, vl.vol)).toBe('om');
    const plan = { af: false, inhoud: 0 };
    for (const soort of ['loper', 'renner', 'kolos', 'baas'] as const) {
      expect(valReactie(soort, false, plan, vl.vol)).toBe('over');
      expect(valReactie(soort, true, plan, vl.vol)).toBe('over');
    }
    expect(valWerkt({ af: true, inhoud: vl.vol - 1 }, vl.vol)).toBe(true);
    expect(valWerkt(vol, vl.vol)).toBe(false);
    expect(valWerkt(plan, vl.vol)).toBe(false);
  });

  it('vol na ongeveer 5; alleen een volle val moet leeg; een opgeslagen getal wordt netjes gelezen', () => {
    expect(vl.vol).toBe(5);
    expect(vl.hout).toBe(4);
    expect(valErbij({ af: true, inhoud: 0 }, vl.vol)).toBe(1);
    expect(valErbij({ af: true, inhoud: vl.vol }, vl.vol)).toBe(vl.vol);
    expect(moetLeeg({ af: true, inhoud: vl.vol }, vl.vol)).toBe(true);
    expect(moetLeeg({ af: true, inhoud: vl.vol - 1 }, vl.vol)).toBe(false);
    expect(moetLeeg({ af: false, inhoud: vl.vol }, vl.vol)).toBe(false);
    // Een kolos verliest een kwart van zijn volle leven (sinds 0.54.0, op één plek in de instellingen).
    expect(vl.kolosSchade).toBe(0.25);
    expect(kolosSchade(400, vl.kolosSchade)).toBe(100);
    expect(leesValInhoud(3, vl.vol)).toBe(3);
    expect(leesValInhoud(99, vl.vol)).toBe(vl.vol);
    expect(leesValInhoud(-2, vl.vol)).toBe(0);
    expect(leesValInhoud('drie', vl.vol)).toBe(0);
    expect(leesValInhoud(undefined, vl.vol)).toBe(0);
  });
});

describe('Deel J 0.53.0: de val in het spel', () => {
  it('een loper loopt erin en is dood: geen lichaam (niets te looten), de val telt hem, hij telt als verslagen', async () => {
    const { t, s, val, start } = await nachtMetVal();
    const verslagen = s.verslagen;
    const lichamen = s.lichamen.lijst.length;
    const z = zombieOp(s, 'loper', start.x, start.y);
    for (let i = 0; i < 40 && z.actief; i++) t.stap(15);
    expect(z.actief).toBe(false);
    expect(val.inhoud).toBe(1);
    expect(s.verslagen).toBe(verslagen + 1);
    expect(s.lichamen.lijst.length).toBe(lichamen);
  });

  it('na vol zombies is de val vol en loopt de volgende eroverheen', async () => {
    const { t, s, val, start } = await nachtMetVal();
    val.inhoud = vl.vol - 1;
    s.bouw.valtErin(val);
    expect(val.inhoud).toBe(vl.vol);
    expect(s.bouw.vallen.includes(val)).toBe(false);
    const z = zombieOp(s, 'loper', start.x, start.y);
    for (let i = 0; i < 40 && z.x > val.x - 60; i++) t.stap(15);
    expect(z.actief).toBe(true);
    expect(z.x).toBeLessThan(val.x - 40);
    expect(val.inhoud).toBe(vl.vol);
  });

  it('een kolos valt erin, verliest een kwart van zijn leven, zit even vast en klimt eruit; de val blijft zoals hij was', async () => {
    const { t, s, val, start } = await nachtMetVal();
    const z = zombieOp(s, 'kolos', start.x, start.y);
    const vol = z.leven;
    expect(z.volLeven).toBe(vol);
    for (let i = 0; i < 400 && !z.inVal; i++) t.stap(5);
    expect(z.inVal).toBe(val);
    // Eén keer, niet elk beeld (sinds 0.54.0).
    expect(z.leven).toBeCloseTo(vol * 0.75, 5);
    expect(Math.hypot(z.x - val.x, z.y - val.y)).toBeLessThan(1);
    // Een seconde later zit hij er nog.
    t.stap(60);
    expect(z.inVal).toBe(val);
    expect(Math.hypot(z.x - val.x, z.y - val.y)).toBeLessThan(1);
    // Na de klimtijd loopt hij verder naar het vuur (en valt niet meteen weer in dezelfde val).
    t.stap(Math.round(vl.kolosKlimSeconden * 60));
    for (let i = 0; i < 40 && z.x > val.x - 50; i++) t.stap(15);
    expect(z.actief).toBe(true);
    expect(z.inVal).toBe(null);
    expect(z.x).toBeLessThan(val.x - 40);
    expect(val.inhoud).toBe(0);
    expect(z.leven).toBeCloseTo(vol * 0.75, 5);
  });

  it('een kolos die al bijna dood is, haalt de spiesen niet: hij blijft in de val liggen en telt mee', async () => {
    const { t, s, val, start } = await nachtMetVal();
    const z = zombieOp(s, 'kolos', start.x, start.y);
    z.leven = z.volLeven * vl.kolosSchade - 1;
    const verslagen = s.verslagen;
    const lichamen = s.lichamen.lijst.length;
    for (let i = 0; i < 400 && z.actief; i++) t.stap(5);
    expect(z.actief).toBe(false);
    expect(val.inhoud).toBe(1);
    expect(s.verslagen).toBe(verslagen + 1);
    expect(s.lichamen.lijst.length).toBe(lichamen);
  });

  it('de baas loopt eroverheen', async () => {
    const { t, s, val, start } = await nachtMetVal();
    const z = zombieOp(s, 'baas', start.x, start.y);
    for (let i = 0; i < 160 && z.x > val.x - 60; i++) t.stap(15);
    expect(z.actief).toBe(true);
    expect(z.inVal).toBe(null);
    expect(z.x).toBeLessThan(val.x - 40);
    expect(val.inhoud).toBe(0);
  });

  it('een sluiper loopt eromheen (en komt niet in de kuil)', async () => {
    const { t, s, val, start } = await nachtMetVal();
    const z = zombieOp(s, 'loper', start.x, start.y, true);
    expect(z.sluip).toBe(true);
    let dichtst = Infinity;
    for (let i = 0; i < 120 && z.x > val.x - 60; i++) {
      t.stap(5);
      dichtst = Math.min(dichtst, Math.hypot(z.x - val.x, z.y - val.y));
    }
    expect(z.actief).toBe(true);
    expect(z.x).toBeLessThan(val.x - 40);
    expect(dichtst).toBeGreaterThan(vl.valStraal);
    expect(val.inhoud).toBe(0);
  });

  it('de held loopt er niet doorheen; een overlevende ook niet (hij gaat eromheen)', async () => {
    const { t, s, val } = await nachtMetVal();
    const held = s.held;
    held.x = val.x - 60;
    held.y = val.y;
    for (let i = 0; i < 60; i++) {
      held.x += 2;
      (held as Ding).bots(held.straal);
    }
    expect(held.x).toBeLessThan(val.x - vl.maat / 2);
    // De vallen houden mensen tegen, maar staan niet in de routekaart van de zombies.
    expect(s.bouw.vallenVast.length).toBe(1);
    expect(s.tenten.vrij({ x: val.x, y: val.y }, 4)).toBe(false);
    const p = { x: val.x + 2, y: val.y };
    s.tenten.duwWeg(p, 10, false);
    expect(p.x).toBe(val.x + 2);
    s.tenten.duwWeg(p, 10);
    expect(Math.hypot(p.x - val.x, p.y - val.y)).toBeGreaterThan(vl.maat / 2);
    // Op weg erdoorheen: een omweg langs een hoek.
    const via = s.tenten.omweg({ x: val.x - 80, y: val.y }, { x: val.x + 80, y: val.y }, 10);
    expect(via.x === val.x + 80 && via.y === val.y).toBe(false);
    t.stap(1);
  });

  it('een volle val wordt overdag een tekening: een bouwer met een schep maakt hem leeg en zet nieuwe spiesen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    // (Op een vrije plek onder het vuur, zoals de gracht in de graaftest: hier gaat het om de val, niet om de omweg.)
    const val = valOp(s, v.x, v.y + 250);
    const half = valOp(s, v.x - 220, v.y + 40);
    s.bouw.vulVallen();
    half.inhoud = 2;
    naarDag(t);
    expect(val.af).toBe(false);
    expect(val.hout).toBe(0);
    expect(val.inhoud).toBe(0);
    expect(val.graafNodig).toBe(vl.leegSeconden);
    expect(val.graaf).toBe(0);
    expect(s.bouw.moetGraven(val)).toBe(true);
    // Een val die niet vol is, blijft gewoon staan.
    expect(half.af).toBe(true);
    expect(half.inhoud).toBe(2);
    // De bouwer: met een schep, en hout in de opslag.
    t.dag(4);
    t.spel.overlevendenErbij();
    s.zombies.ruimOp();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    const wp = s.bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const plek = s.bouw.beginPlekGebouw('opslag', { x: v.x + 120, y: v.y - 200 });
    s.bouw.directBouwen = true;
    s.bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'opslag');
    s.bouw.directBouwen = false;
    s.houtErbij(20);
    s.geefSchep();
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.bouwModus = 'bouwen';
    for (let i = 0; i < 120 && !val.af; i++) t.stap(60);
    expect(o.schep).toBe('gewoon');
    expect(val.af).toBe(true);
    expect(val.hout).toBe(vl.hout);
    expect(val.inhoud).toBe(0);
    expect(s.bouw.vallen.includes(val)).toBe(true);
  });

  it('een nieuwe val: een tekening die uitgegraven moet worden en 4 hout nodig heeft; zonder schep komt hij niet af', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    const val = s.bouw.plaatsVal(v.x / vakje, (v.y + 250) / vakje, 0);
    expect(val).not.toBeNull();
    expect(val.af).toBe(false);
    expect(val.nodig).toBe(vl.hout);
    expect(val.graafNodig).toBe(vl.graafSeconden);
    expect(s.bouw.moetGraven(val)).toBe(true);
    // Een tekening houdt niemand tegen.
    expect(s.bouw.vallenVast.length).toBe(0);
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    const wp = s.bouw.testGebouw('werkplaats', { x: v.x - 260, y: v.y + 160 });
    const plek = s.bouw.beginPlekGebouw('opslag', { x: v.x + 120, y: v.y - 200 });
    s.bouw.directBouwen = true;
    s.bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'opslag');
    s.bouw.directBouwen = false;
    s.houtErbij(20);
    t.stap(5);
    expect(ov.stelAan(o, wp, true)).toBe(true);
    o.bouwModus = 'bouwen';
    for (let i = 0; i < 25; i++) t.stap(60);
    // Het hout is er, maar zonder schep is hij niet uitgegraven.
    expect(val.hout).toBe(vl.hout);
    expect(val.graaf ?? 0).toBe(0);
    expect(val.af).toBe(false);
    // Met een schep wel.
    s.geefSchep();
    for (let i = 0; i < 120 && !val.af; i++) t.stap(60);
    expect(val.af).toBe(true);
    expect(s.bouw.vallenVast.length).toBe(1);
  });

  it('op het bouwbord bij Verdediging: de val (4 hout), met een melding wie hem uitgraaft; het bord groeit mee', async () => {
    const t = await startSpel();
    naarDag(t);
    const hud = t.hud as Ding;
    t.binnen.geefBijl();
    // (Sinds 0.54.0 bij Verdediging, net als de gracht; was bij Overig.)
    const knoppen = (): Ding[] => hud.bouwBord.list.filter((d: Ding) => Array.isArray(d.list));
    const onderste = () => Math.max(...knoppen().map((d: Ding) => d.y));
    /** De tabbladen: de rij bovenaan, zoals ze op het scherm staan. */
    const tabY = () => hud.bouwBord.y + Math.min(...knoppen().filter((d: Ding) => d.y !== 0).map((d: Ding) => d.y)) * hud.bouwBord.scaleY;
    const tabs: number[] = [];
    for (const [groep, namen] of [
      ['overig', [nl.bouwen.brug, nl.bouwen.omroepmast, nl.bouwen.straat, nl.bouwen.tunnel, nl.bouwen.weghalen]],
      ['verdediging', [nl.bouwen.val, nl.bouwen.hout(vl.hout), nl.bouwen.gracht, nl.bouwen.munitiekist, nl.bouwen.fakkel, nl.bouwen.muur, nl.bouwen.poort]],
      ['wonen', [nl.bouwen.tent, nl.bouwen.keuken]],
      ['werk', [nl.bouwen.opslag, nl.bouwen.radiostation]],
    ] as [string, string[]][]) {
      hud.bouwGroep = groep;
      hud.openBouwBord();
      const tekst = teksten(hud.bouwBord);
      for (const naam of namen) expect(tekst, groep).toContain(naam);
      if (groep === 'overig') expect(tekst).not.toContain(nl.bouwen.gracht);
      // Alles past op het bord, en het bord past op het scherm.
      expect(onderste(), groep).toBeLessThan(hud.bouwBordHoog / 2 - 20);
      expect(hud.bouwBord.y + (hud.bouwBordHoog / 2) * hud.bouwBord.scaleY).toBeLessThanOrEqual(844 - 8 + 0.01);
      expect(hud.bouwBord.y - (hud.bouwBordHoog / 2) * hud.bouwBord.scaleY).toBeGreaterThanOrEqual(8 - 0.01);
      tabs.push(tabY());
      hud.sluitBouwBord();
    }
    // De tabbladen staan bij elke groep op dezelfde plek.
    for (const y of tabs) expect(y).toBeCloseTo(tabs[0], 3);
    hud.startBouwstand('val');
    expect(teksten(hud.melding)).toContain(nl.bouwen.valHier.split('\n')[0]);
  });

  it('in het testmenu bij Kamp: "Bouw vallen" en "Vallen vol"', async () => {
    const t = await startSpel();
    const s = t.binnen;
    naarDag(t);
    const hud = t.hud as Ding;
    hud.testGroep = 'kamp';
    hud.openTestmenu();
    const tekst = teksten(hud.testmenu);
    expect(tekst).toContain(nl.testmenu.bouwVallen);
    expect(tekst).toContain(nl.testmenu.vallenVol);
    hud.sluitTestmenu();
    const n = s.bouwVallen();
    expect(n).toBe(instellingen.testmenu.vallen);
    const vallen = s.bouw.lijst.filter((b: Ding) => b.soort === 'val');
    expect(vallen.length).toBe(n);
    expect(vallen.every((b: Ding) => b.af && b.inhoud === 0)).toBe(true);
    // Overdag: vol, en meteen leeg te maken (zoals na een nacht).
    expect(s.vallenVol()).toBe(n);
    expect(vallen.every((b: Ding) => !b.af && b.graafNodig === vl.leegSeconden)).toBe(true);
  });

  it('een tik op een val laat zien hoeveel zombies erin liggen', async () => {
    const { s, val } = await nachtMetVal();
    val.inhoud = 3;
    expect(s.bouw.valBij({ x: val.x + 3, y: val.y }, 20)).toBe(val);
    expect(nl.bouwen.valInhoud(3, vl.vol)).toBe('Val: 3 van 5 zombies');
    expect(en.bouwen.valInhoud(3, vl.vol)).toBe('Trap: 3 of 5 zombies');
  });

  it('opslaan en laden: een val met zombies erin en een half uitgegraven val blijven zoals ze waren', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const v = s.vuur;
    const val = valOp(s, v.x + 220, v.y + 40);
    val.inhoud = 3;
    s.bouw.valtErin(val);
    const plan = s.bouw.plaatsVal((v.x - 240) / vakje, (v.y + 120) / vakje, 0.4);
    plan.graaf = 3;
    plan.hout = 2;
    const t2 = await opnieuw(t);
    const vallen = t2.binnen.bouw.lijst.filter((b: Ding) => b.soort === 'val');
    expect(vallen.length).toBe(2);
    const a = vallen.find((b: Ding) => b.af);
    const b = vallen.find((x: Ding) => !x.af);
    expect(a.inhoud).toBe(4);
    expect(b.graaf).toBe(3);
    expect(b.hout).toBe(2);
    expect(b.graafNodig).toBe(vl.graafSeconden);
    expect(t2.binnen.bouw.vallenVast.length).toBe(1);
  });

  it('teksten in het Nederlands en het Engels', () => {
    for (const t of [nl, en]) {
      expect(t.bouwen.val.length).toBeGreaterThan(0);
      expect(t.bouwen.valHier.length).toBeGreaterThan(0);
      expect(t.testmenu.bouwVallen.length).toBeGreaterThan(0);
      expect(t.testmenu.vallenVol.length).toBeGreaterThan(0);
    }
  });
});
