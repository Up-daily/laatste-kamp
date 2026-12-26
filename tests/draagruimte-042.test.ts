// Draagruimte (0.42.0, deel C): ruimte in plekken (1 stam, 1 steen, 2 blikjes, 5 lappen of 3 schroot op een plek). Sinds
// 0.58.0 heeft de held twee ruimtes: 2 plekken op zijn rug (stammen en steen) en 4 voor buit (eten, lappen, schroot); een
// looter heeft er 4 (een rugtas geeft er overal meer). Verder: afgeven bij de opslag en de proviand, wat niet past blijft
// liggen, een bundeltje op de grond, en opslaan.
import { describe, test, expect, beforeEach } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { verzameling } from '../src/systemen/verzameling';
import { ontleed } from '../src/systemen/bewaren';
import { isVol, pastErbij, plekken } from '../src/systemen/draagruimte';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

beforeEach(() => verzameling.wisVoorTest());

/** Geen meldingen van zekere vondsten tussendoor (die maken tekstjes). */
function rustig(s: Ding): void {
  s.bijlGehad = true;
  s.tweedeBijl = true;
  s.lantaarnGehad = true;
  s.hamerGehad = true;
  s.houweelGehad = true;
}

function lichaamBijHeld(t: TestSpel, eten: number, lappen: number, schroot = 0): Ding {
  const s = t.binnen;
  const l = s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, eten, lappen);
  l.schroot = schroot;
  l.doorzocht = true; // (geen munten of nieuw schroot erbij)
  return l;
}

describe('de regels (los van het spel)', () => {
  test('plekken tellen per soort; een half volle plek telt als een hele', () => {
    expect(instellingen.draagruimte.perPlek).toEqual({ stam: 1, steen: 1, eten: 2, lappen: 5, schroot: 3 });
    expect(plekken({})).toBe(0);
    expect(plekken({ stam: 1, eten: 1 })).toBe(2);
    expect(plekken({ lappen: 5 })).toBe(1);
    expect(plekken({ lappen: 6, schroot: 3 })).toBe(3);
    expect(isVol({ stam: 2 }, 2)).toBe(true);
    // Wat er nog bij past: eerst de half volle plek, dan de vrije plekken.
    expect(pastErbij({ lappen: 3 }, 'lappen', 20, 2)).toBe(7);
    expect(pastErbij({ stam: 2 }, 'lappen', 20, 2)).toBe(0);
    expect(pastErbij({ eten: 1, stam: 1 }, 'eten', 9, 2)).toBe(1);
    expect(pastErbij({}, 'schroot', 2, 2)).toBe(2);
  });
});

describe('de held', () => {
  test('4 plekken voor buit: wat niet past blijft in het lichaam; munten en kogels tellen niet; zijn eigen blikjes ook niet', async () => {
    const t = await startSpel();
    const s = t.binnen;
    rustig(s);
    t.stap(1);
    expect(s.held.plekken).toBe(2);
    expect(s.held.buitPlekken).toBe(4);
    s.held.eten = 0;
    const l = lichaamBijHeld(t, 6, 15, 9);
    l.kogels = 30;
    s.gelootDoor(l);
    // Eerst zijn eigen 2 blikjes (op zak), dan 4 mee (2 plekken) en 10 lappen (2 plekken): vol. De rest blijft liggen.
    expect(s.held.eten).toBe(instellingen.eten.dragen);
    expect(s.held.etenMee).toBe(4);
    expect(s.held.lappen).toBe(10);
    expect(s.held.schroot).toBe(0);
    expect(s.held.kogels).toBeGreaterThan(0);
    expect(s.lichamen.lijst).toContain(l);
    expect(l.lappen).toBe(5);
    expect(l.schroot).toBe(9);
  });

  test('een oranje rugtas geeft 6 plekken meer; dan past veel meer', async () => {
    const t = await startSpel();
    const s = t.binnen;
    rustig(s);
    s.held.uit.rugtas = 'legendarisch';
    t.stap(1);
    expect(s.held.plekken).toBe(2 + instellingen.uitrusting.rugtas[4]);
    expect(s.held.buitPlekken).toBe(4 + instellingen.uitrusting.rugtas[4]);
    s.held.eten = instellingen.eten.dragen;
    const l = lichaamBijHeld(t, 4, 15, 6);
    s.gelootDoor(l);
    // 4 blikjes (2 plekken) + 15 lappen (3) + 6 schroot (2) = 7 van de 10 plekken: alles mee, het lichaam is weg.
    expect(s.held.etenMee).toBe(4);
    expect(s.held.lappen).toBe(15);
    expect(s.held.schroot).toBe(6);
    expect(plekken(s.held.buitLast)).toBe(7);
    expect(s.held.bezet).toBe(0);
    expect(s.lichamen.lijst).not.toContain(l);
  });

  test('rug en buit zijn apart (sinds 0.58.0): met 2 stammen neemt hij gewoon buit mee, en andersom', async () => {
    const t = await startSpel();
    const s = t.binnen;
    rustig(s);
    t.stap(1);
    s.held.draagt = 2;
    s.held.eten = instellingen.eten.dragen;
    const l = lichaamBijHeld(t, 2, 5, 3);
    s.gelootDoor(l);
    expect(s.held.etenMee).toBe(2);
    expect(s.held.lappen).toBe(5);
    expect(s.held.schroot).toBe(3);
    expect(s.held.draagt).toBe(2);
    expect(s.lichamen.lijst).not.toContain(l);
    // Vol buit: hij kan nog steeds 2 stammen dragen.
    s.held.draagt = 0;
    s.held.lappen = 20;
    expect(s.held.kanErbij('stam', 9)).toBe(2);
    expect(s.held.kanErbij('steen', 9)).toBe(2);
    s.held.draagt = 1;
    expect(s.held.kanErbij('steen', 9)).toBe(1);
  });

  test('laten vallen: de stammen op de grond, zijn buit houdt hij; valt hij zelf neer, dan ligt die er als bundeltje', async () => {
    const t = await startSpel();
    const s = t.binnen;
    rustig(s);
    s.held.uit.rugtas = 'legendarisch';
    t.stap(1);
    s.held.draagt = 1;
    s.held.eten = instellingen.eten.dragen; // (zijn eigen blikjes op zak: die blijven bij hem)
    s.held.etenMee = 2;
    s.held.lappen = 5;
    s.held.schroot = 3;
    const stammen = s.stammen.lijst.length;
    expect(s.laatVallen()).toBe(true);
    expect(s.held.bezet).toBe(0);
    expect(s.stammen.lijst.length).toBe(stammen + 1);
    // De knop laat zijn buit met rust (sinds 0.58.0), en zonder stammen doet hij niets.
    expect(s.lichamen.lijst.some((l: Ding) => l.bundel)).toBe(false);
    expect(s.held.lappen).toBe(5);
    expect(s.laatVallen()).toBe(false);
    // Valt hij neer, dan laat hij alles vallen.
    expect(s.laatVallen(true)).toBe(true);
    expect(s.held.etenMee + s.held.lappen + s.held.schroot).toBe(0);
    const bundel = s.lichamen.lijst.find((l: Ding) => l.bundel);
    expect(bundel).toBeTruthy();
    expect(bundel.eten).toBe(2);
    expect(bundel.lappen).toBe(5);
    expect(bundel.schroot).toBe(3);
    // Oppakken gaat zoals looten (sneller): alles terug, het bundeltje is weg.
    s.gelootDoor(bundel);
    expect(s.held.etenMee).toBe(2);
    expect(s.held.lappen).toBe(5);
    expect(s.held.schroot).toBe(3);
    expect(s.lichamen.lijst).not.toContain(bundel);
  });

  test('bij de opslag legt hij lappen en schroot neer; het spel telt schroot bij hem en in de opslag samen', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    rustig(s);
    const opslag = s.bouw.testGebouw('opslag', { x: s.vuur.x + 200, y: s.vuur.y });
    s.held.lappen = 5;
    s.held.schroot = 3;
    expect(s.schroot).toBe(3);
    const lappenVoor = s.bouw.lappenInOpslag;
    s.held.x = opslag.x;
    s.held.y = opslag.y + 30;
    s.werkOpslagBij(1 / 60);
    expect(s.held.schroot).toBe(0);
    expect(s.schrootInOpslag).toBe(3);
    expect(s.schroot).toBe(3);
    expect(s.held.lappen).toBe(0);
    expect(s.bouw.lappenInOpslag).toBe(lappenVoor + 5);
    // Uitgeven gaat eerst uit de opslag.
    s.schroot = 1;
    expect(s.schrootInOpslag).toBe(1);
  });

  test('opslaan: schroot bij je en in de opslag, en een bundeltje op de grond; een oud spel met een schroot-teller laadt', async () => {
    const t = await startSpel();
    const s = t.binnen;
    rustig(s);
    t.dag(2);
    s.held.schroot = 2;
    s.schrootInOpslag = 7;
    s.lichamen.legBundel(s.held.x + 40, s.held.y, { lappen: 4, schroot: 1 });
    const opgeslagen = s.maakOpslag();
    const tekst = JSON.stringify(opgeslagen);
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const s2 = t2.binnen;
    expect(s2.held.schroot).toBe(2);
    expect(s2.schrootInOpslag).toBe(7);
    const b = s2.lichamen.lijst.find((l: Ding) => l.bundel);
    expect(b).toBeTruthy();
    expect(b.lappen).toBe(4);
    expect(b.schroot).toBe(1);
    // Een spel van vóór 0.42.0: de held had geen schroot, de teller wordt de opslag.
    delete opgeslagen.held.schroot;
    opgeslagen.schroot = 5;
    const oud = JSON.stringify(opgeslagen);
    const t3 = await startSpel(oud);
    (t3.hud as Ding).verderSpelen(ontleed(oud).data);
    t3.stap(3);
    expect(t3.binnen.held.schroot).toBe(0);
    expect(t3.binnen.schroot).toBe(5);
  });
});

describe('de looter', () => {
  test('4 plekken: hij doorzoekt lichamen tot hij vol is en brengt lappen dan naar de opslag', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    rustig(s);
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    const post = s.bouw.testGebouw('verzamelpost', { x: s.vuur.x + 300, y: s.vuur.y });
    const opslag = s.bouw.testGebouw('opslag', { x: s.vuur.x - 200, y: s.vuur.y + 40 });
    expect(ov.stelAan(o, post)).toBe(true);
    expect(ov.taken.looterPlekken(o)).toBe(4);
    // Drie lichamen met elk 10 lappen (2 plekken): na twee is hij vol, het derde blijft liggen.
    const lichamen = [0, 1, 2].map((i) => {
      const l = s.lichamen.leg(s.vuur.x + 150 + i * 30, s.vuur.y + 90, 0, 'loper', 0, 0, 10);
      l.doorzocht = true;
      return l;
    });
    let vol = false;
    for (let i = 0; i < 60 * 60 && !vol; i++) {
      t.stap(1);
      if (o.werk?.soort === 'afgeven') vol = true;
    }
    expect(vol).toBe(true);
    expect(o.buit.lappen).toBe(20);
    expect(o.werk.naar).toBe('opslag');
    expect(lichamen.filter((l) => s.lichamen.lijst.includes(l)).length).toBe(1);
    const voor = s.bouw.lappenInOpslag;
    for (let i = 0; i < 60 * 60 && (o.buit?.lappen ?? 0) > 0; i++) t.stap(1);
    expect(s.bouw.lappenInOpslag).toBeGreaterThanOrEqual(voor + 20);
    void opslag;
  });
});

describe('bundeltjes', () => {
  test('een neergelegd bundeltje blijft liggen als de nacht begint; lichamen niet', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const b = s.lichamen.legBundel(s.held.x + 40, s.held.y, { lappen: 3 });
    const l = s.lichamen.leg(s.held.x + 80, s.held.y, 0, 'loper', 2, 0, 0);
    s.startNacht();
    expect(s.lichamen.lijst).toContain(b);
    expect(s.lichamen.lijst).not.toContain(l);
  });
});
