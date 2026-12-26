// Deel E van versie 0.37.0: zombiesoorten en de bazenronde. De soorten staan als lijst in de instellingen (een nieuwe
// soort is één regel). Renners (snel, weinig leven) vanaf nacht 7, kolossen (langzaam, veel leven, hard voor muren)
// vanaf nacht 9 (sinds 0.38.0; eerst 5 en 7), langzaam meer. Elke 10e nacht komt er een baas die door muren heen walst, aangekondigd met een melding en een
// brul. In de verzameling een kaart per soort, vrij de eerste keer dat je er een verslaat.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ZOMBIE_NAMEN, isZombieNaam, zombieSoorten } from '../src/config/zombies';
import { baasVan, deelVan, golfVan, isBaasNacht, losDeel } from '../src/systemen/zombiesoorten';
import { BAAS_KOMT, NIEUWE_ZOMBIEKAART, nachtVan } from '../src/scenes/SpelScene';
import { verzameling } from '../src/systemen/verzameling';
import { ontleed } from '../src/systemen/bewaren';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const zs = instellingen.zombieSoorten;

/** Zoveel seconden spelen (stap speelt beelden van 1/60 seconde). */
function seconden(t: TestSpel, s: number): void {
  t.stap(Math.round(s * 60));
}

/** Eén zombie van soort `naam` (zo sterk als in deze nacht) op (x, y). */
function soortOp(s: Ding, naam: Ding, x: number, y: number): Ding {
  const z = s.zombies.laatVerschijnen(Infinity, undefined, false, -1, losDeel(nachtVan(s.nacht), naam));
  z.x = x;
  z.y = y;
  return z;
}

/** Hoeveel muur, poort en torens er af zijn (een kapot stuk wordt weer een tekening). */
function stukkenAf(s: Ding): number {
  return s.bouw.lijst.filter((b: Ding) => b.af && b.soort !== 'fakkel' && b.ax !== undefined && b.bx !== undefined).length;
}

describe('zombiesoorten als lijst (0.37.0)', () => {
  it('alle waarden staan op één plek, en elke soort heeft ze', () => {
    for (const naam of ZOMBIE_NAMEN) {
      const s = zs[naam];
      for (const veld of ['leven', 'snelheid', 'schade', 'muurSchade', 'klappenPerSeconde', 'munten', 'maat'] as const) expect(s[veld]).toBeGreaterThan(0);
      expect(zombieSoorten[naam].kleur).toBeDefined();
      expect(isZombieNaam(naam)).toBe(true);
    }
    expect(isZombieNaam('draak')).toBe(false);
    // Renner: snel en zwak. Kolos: langzaam, sterk, hard voor muren. Baas: nog sterker en nog langzamer.
    expect(zs.renner.snelheid).toBeGreaterThan(zs.loper.snelheid);
    expect(zs.renner.leven).toBeLessThan(zs.loper.leven);
    expect(zs.kolos.snelheid).toBeLessThan(zs.loper.snelheid);
    expect(zs.kolos.leven).toBeGreaterThan(zs.loper.leven);
    expect(zs.kolos.muurSchade).toBeGreaterThan(zs.loper.muurSchade * 3);
    expect(zs.baas.leven).toBeGreaterThan(zs.kolos.leven);
    expect(zs.baas.snelheid).toBeLessThan(zs.kolos.snelheid);
    expect(zs.baas.muurSchade).toBeGreaterThanOrEqual(instellingen.muur.leven); // één klap per stuk muur
  });

  it('eerst alleen lopers; renners vanaf nacht 7, kolossen vanaf nacht 9 (sinds 0.38.0), langzaam meer (nooit de baas in de golf)', () => {
    for (let n = 1; n <= 30; n++) {
      const golf = golfVan(nachtVan(n), n);
      expect(golf.reduce((som, g) => som + g.deel, 0)).toBeCloseTo(1, 6);
      const soorten = golf.map((g) => g.soort);
      expect(soorten.includes('renner')).toBe(n >= zs.renner.vanafNacht);
      expect(soorten.includes('kolos')).toBe(n >= zs.kolos.vanafNacht);
      expect(soorten.includes('baas')).toBe(false);
    }
    expect(zs.renner.vanafNacht).toBe(7);
    expect(zs.kolos.vanafNacht).toBe(9);
    expect(deelVan('renner', 6)).toBe(0);
    expect(deelVan('renner', 7)).toBeCloseTo(zs.renner.deel);
    expect(deelVan('renner', 8)).toBeGreaterThan(deelVan('renner', 7));
    expect(deelVan('renner', 50)).toBeCloseTo(zs.renner.maxDeel);
    expect(deelVan('kolos', 8)).toBe(0);
    expect(deelVan('kolos', 10)).toBeGreaterThan(deelVan('kolos', 9));
    expect(deelVan('kolos', 50)).toBeCloseTo(zs.kolos.maxDeel);
    expect(deelVan('baas', 10)).toBe(0);
  });

  it('een soort is zo sterk als de loper van die nacht keer zijn factor', () => {
    const nacht = nachtVan(10);
    const loper = nacht.golf[0];
    const golf = golfVan(nacht, 10);
    const renner = golf.find((g) => g.soort === 'renner')!;
    const kolos = golf.find((g) => g.soort === 'kolos')!;
    expect(renner.leven).toBe(Math.round(loper.leven * zs.renner.leven));
    expect(renner.snelheid).toBe(Math.round(loper.snelheid * zs.renner.snelheid));
    expect(kolos.leven).toBe(Math.round(loper.leven * zs.kolos.leven));
    expect(kolos.snelheid).toBe(Math.round(loper.snelheid * zs.kolos.snelheid));
    expect(kolos.munten).toBe(loper.munten * zs.kolos.munten);
    // De loper zelf blijft zoals in instellingen.nachten.
    const l = golf.find((g) => g.soort === 'loper')!;
    expect(l.leven).toBe(loper.leven);
    expect(l.snelheid).toBe(loper.snelheid);
  });

  it('elke 10e nacht een baas, en elke volgende baas is sterker', () => {
    expect(isBaasNacht(9)).toBe(false);
    expect(isBaasNacht(10)).toBe(true);
    expect(isBaasNacht(11)).toBe(false);
    expect(isBaasNacht(20)).toBe(true);
    expect(baasVan(nachtVan(9), 9)).toBeNull();
    const b10 = baasVan(nachtVan(10), 10)!;
    const b20 = baasVan(nachtVan(20), 20)!;
    expect(b10.soort).toBe('baas');
    expect(b10.leven).toBe(Math.round(nachtVan(10).golf[0].leven * zs.baas.leven));
    expect(b20.leven).toBe(Math.round(nachtVan(20).golf[0].leven * zs.baas.leven * (1 + instellingen.bazenronde.groeiPerBaas)));
  });
});

describe('zombiesoorten in het spel (0.37.0)', () => {
  it('een kolos is groter en een renner kleiner; elke soort krijgt zijn eigen schade (ook bij hergebruik)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    const k = soortOp(s, 'kolos', v.x + 500, v.y);
    const r = soortOp(s, 'renner', v.x - 500, v.y);
    expect(k.soort).toBe('kolos');
    expect(k.straal).toBeCloseTo(instellingen.zombies.straal * zs.kolos.maat);
    // (Sinds 0.43.0 keer balans.gebouwSchade.)
    expect(k.muurSchade).toBe(zs.kolos.muurSchade * instellingen.balans.gebouwSchade);
    expect(k.schade).toBe(zs.kolos.schade);
    expect(k.klappenPerSeconde).toBe(zs.kolos.klappenPerSeconde);
    expect(r.straal).toBeLessThan(instellingen.zombies.straal);
    expect(r.snelheid).toBeGreaterThan(nachtVan(1).golf[0].snelheid);
    // Dezelfde zombie later als loper: weer de waarden van een loper.
    k.wekOp(k.x, k.y, losDeel(nachtVan(1), 'loper'));
    expect(k.soort).toBe('loper');
    expect(k.straal).toBe(instellingen.zombies.straal);
    expect(k.muurSchade).toBe(zs.loper.muurSchade * instellingen.balans.gebouwSchade);
  });

  it('in nacht 6 alleen lopers; in nacht 10 komen er echt renners en kolossen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.springNaarNacht(6);
    expect(s.zombies.golfDelen.map((g: Ding) => g.soort)).toEqual(['loper']);
    s.springNaarNacht(10);
    s.zombies.ruimOp();
    s.zombies.golfDelen = golfVan(nachtVan(10), 10);
    const tel: Record<string, number> = {};
    for (let i = 0; i < 300; i++) {
      const z = s.zombies.laatVerschijnen(Infinity);
      tel[z.soort] = (tel[z.soort] ?? 0) + 1;
      z.slaap();
    }
    expect(tel.renner).toBeGreaterThan(0);
    expect(tel.kolos).toBeGreaterThan(0);
    expect(tel.loper).toBeGreaterThan(tel.renner);
    expect(tel.baas).toBeUndefined();
  });

  it('een kolos slaat een muur veel sneller kapot dan een loper', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    s.ommuringRondVuur();
    t.stap(3);
    s.startNacht();
    s.zombies.ruimOp();
    const v = s.vuur;
    const r = instellingen.testmenu.ringStraal;
    // Hoeveel leven de hele ring nog heeft (een zombie schuift soms langs de muur naar het volgende stuk).
    const ringLeven = () => s.bouw.lijst.reduce((som: number, b: Ding) => som + (b.af && b.ax !== undefined ? Math.max(0, b.leven) : 0), 0);
    /**
     * De schade die één zombie van deze soort in 12 seconden tegen de muur doet (sinds 0.55.0; in 3 was het 2 of 3 klappen).
     * De muren krijgen zoveel leven dat ze blijven staan: anders is hij er halverwege doorheen.
     */
    const schadeVan = (naam: string): number => {
      for (const b of s.bouw.lijst) if (b.af && b.ax !== undefined) b.leven = b.max = 10000;
      s.zombies.ruimOp();
      const z = soortOp(s, naam, v.x + 7, v.y - r - 40);
      for (let i = 0; i < 600 && !z.muur; i++) t.stap(1);
      expect(z.muur).toBeTruthy();
      const voor = ringLeven();
      seconden(t, 12);
      return voor - ringLeven();
    };
    const loper = schadeVan('loper');
    const kolos = schadeVan('kolos');
    expect(loper).toBeGreaterThan(0);
    // Sinds 0.43.0 (deel D): per klap 4 keer zo hard, maar een kolos slaat minder vaak. In 12 seconden scheelt dat ongeveer
    // zoveel als in de instellingen staat (een klap meer of minder door het moment waarop hij begint).
    const w = instellingen.zombieSoorten;
    const verwacht = (w.kolos.muurSchade * w.kolos.klappenPerSeconde) / (w.loper.muurSchade * w.loper.klappenPerSeconde);
    expect(verwacht).toBeGreaterThan(1.5);
    expect(kolos / loper).toBeGreaterThan(verwacht * 0.75);
    expect(kolos / loper).toBeLessThan(verwacht * 1.35);
  });

  it('de baas walst door de muur heen en loopt door naar het vuur; hij is gemeld en aangekondigd', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    s.ommuringRondVuur();
    t.stap(3);
    s.startNacht();
    s.zombies.ruimOp();
    const v = s.vuur;
    const r = instellingen.testmenu.ringStraal;
    // De held aan de andere kant van het vuur (de baas gaat op het vuur af).
    s.held.x = v.x - 120;
    s.held.y = v.y;
    let aangekondigd = 0;
    s.events.on(BAAS_KOMT, () => aangekondigd++);
    const baas = s.zombies.laatBaasVerschijnen(losDeel(nachtVan(s.nacht), 'baas'));
    expect(aangekondigd).toBe(1);
    expect(baas.soort).toBe('baas');
    expect(baas.gemeld).toBe(true);
    baas.x = v.x + r + 60;
    baas.y = v.y + 10;
    const voor = stukkenAf(s);
    let binnen = false;
    for (let i = 0; i < 25 * 60 && !binnen; i++) {
      t.stap(1);
      binnen = Math.hypot(baas.x - v.x, baas.y - v.y) < r - 30;
    }
    expect(binnen).toBe(true);
    expect(stukkenAf(s)).toBeLessThan(voor);
    expect(baas.actief).toBe(true);
  });

  it('in nacht 10 komt de baas vanzelf op zijn moment (maar één); in nacht 9 en 11 niet', async () => {
    const t = await startSpel();
    const s = t.binnen;
    let aangekondigd = 0;
    s.events.on(BAAS_KOMT, () => aangekondigd++);
    for (const n of [9, 11]) {
      s.springNaarNacht(n);
      expect(s.zombies.baas).toBeNull();
    }
    s.springNaarNacht(10);
    expect(s.zombies.baas?.soort).toBe('baas');
    const moment = s.zombies.baasMoment;
    expect(moment).toBeCloseTo(nachtVan(10).duurSeconden * instellingen.bazenronde.moment);
    // Vlak voor het moment: nog niet. Daarna wel, en hij is gemeld.
    s.zombies.nachtKlok = moment - 1;
    t.stap(30);
    expect(aangekondigd).toBe(0);
    t.stap(60);
    expect(aangekondigd).toBe(1);
    const baas = s.zombies.lijst.find((z: Ding) => z.actief && z.soort === 'baas');
    expect(baas).toBeTruthy();
    expect(baas.gemeld).toBe(true);
    expect(baas.volLeven).toBe(baasVan(nachtVan(10), 10)!.leven);
    seconden(t, 3);
    expect(aangekondigd).toBe(1);
  });

  it('een grote zombie raak je van even ver als een loper (zijn rand telt)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    const bereik = 40;
    const extra = instellingen.zombies.straal * (zs.baas.maat - 1);
    const baas = s.zombies.laatBaasVerschijnen(losDeel(nachtVan(1), 'baas'));
    baas.x = v.x + 600 + bereik + extra - 2;
    baas.y = v.y;
    expect(s.zombies.dichtstbij(v.x + 600, v.y, bereik)).toBe(baas);
    // Een loper op dezelfde afstand is buiten bereik.
    baas.x = v.x + 2000;
    const loper = soortOp(s, 'loper', v.x + 600 + bereik + extra - 2, v.y);
    expect(s.zombies.dichtstbij(v.x + 600, v.y, bereik, (z: Ding) => z === loper)).toBeNull();
  });

  it('de kaart van een soort is vrij de eerste keer dat je er een verslaat (en blijft bewaard)', async () => {
    verzameling.wisVoorTest();
    const t = await startSpel();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    const nieuw: string[] = [];
    s.events.on(NIEUWE_ZOMBIEKAART, (soort: string) => nieuw.push(soort));
    expect(verzameling.heeftZombie('renner')).toBe(false);
    const voor = verzameling.aantal.gevonden;
    s.zombieDood(soortOp(s, 'renner', v.x + 300, v.y), 0);
    expect(verzameling.heeftZombie('renner')).toBe(true);
    expect(verzameling.aantal.gevonden).toBe(voor + 1);
    s.zombieDood(soortOp(s, 'renner', v.x + 300, v.y), 0);
    expect(nieuw).toEqual(['renner']);
    expect(verzameling.heeftZombie('kolos')).toBe(false);
    // Bewaard op het toestel (ook na game over en een nieuw spel).
    const opgeslagen = window.localStorage.getItem('laatste-kamp.verzameling') ?? '';
    expect(opgeslagen).toContain('zombie:renner');
    expect(verzameling.aantal.totaal).toBe(61); // (sinds 0.41.0 twaalf voorwerpen, sinds 0.58.0 dertien)
  });

  it('testknop: overdag begint eerst de nacht, en de zombie is gemeld', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(2);
    expect(s.fase).toBe('dag');
    expect(s.stuurSoort('kolos')).toBe(true);
    expect(s.fase).toBe('nacht');
    const kolos = s.zombies.lijst.find((z: Ding) => z.actief && z.soort === 'kolos');
    expect(kolos?.gemeld).toBe(true);
    let aangekondigd = 0;
    s.events.on(BAAS_KOMT, () => aangekondigd++);
    expect(s.stuurSoort('baas')).toBe(true);
    expect(aangekondigd).toBe(1);
  });

  it('opslaan en laden: het lichaam van een kolos blijft een kolos (zo groot als zijn soort)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.zombies.ruimOp();
    const v = s.vuur;
    s.zombieDood(soortOp(s, 'kolos', v.x + 200, v.y + 200), 0);
    s.zombieDood(soortOp(s, 'renner', v.x - 200, v.y + 200), 0);
    t.binnen.nachtKlaar();
    t.stap(2);
    t.binnen.naarDag();
    t.stap(30);
    const soorten = s.lichamen.lijst.map((l: Ding) => l.soort).sort();
    expect(soorten).toContain('kolos');
    expect(soorten).toContain('renner');
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    expect(g.soort).toBe('goed');
    if (g.soort === 'goed') t2.hud.verderSpelen(g.data);
    const zonderTijd = (x: Ding) => {
      const k = { ...x };
      delete k.tijd;
      return k;
    };
    expect(zonderTijd(t2.binnen.maakOpslag())).toEqual(zonderTijd(s.maakOpslag()));
    const kolos = t2.binnen.lichamen.lijst.find((l: Ding) => l.soort === 'kolos');
    const renner = t2.binnen.lichamen.lijst.find((l: Ding) => l.soort === 'renner');
    expect(kolos).toBeTruthy();
    // Zo groot als zijn soort (ze vallen tegelijk neer, dus ook halverwege het neervallen in dezelfde verhouding).
    expect(kolos.beeld.scaleX / renner.beeld.scaleX).toBeCloseTo(zs.kolos.maat / zs.renner.maat, 2);
    expect(t2.binnen.lichamen.lijst.map((l: Ding) => l.soort).sort()).toEqual(soorten);
  });
});
