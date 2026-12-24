// Deel H van versie 0.48.0: het radiostation (hout, schroot en een radio; één per kamp; in de groep "Opslag en werk").
// Staat het af, dan komen er vaker overlevenden naar het vuur (elke nacht in plaats van om de nacht) en is de kans op een
// commandeur groter. Om de zoveel dagen komt er overdag een handelaar langs: hij loopt naar het vuur, staat daar met een
// bordje "Handel volgt later" en vertrekt aan het eind van de dag weer.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';
import { commandeurBijGroep } from '../src/systemen/commandeur';
import { commandeurKans, groepVandaag, kanStationBouwen, overlevendenRitme } from '../src/systemen/radiostation';
import { handelaarHier, handelaarKomt } from '../src/systemen/handel';
import { teksten as nl } from '../src/teksten/nl';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const r = instellingen.radiostation;
const hd = instellingen.handelaar;
const ov = instellingen.overlevenden;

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

describe('Radiostation 0.48.0: de regels (zonder het spel)', () => {
  it('bouwen: met de hakbijl, een radio en genoeg schroot; één per kamp', () => {
    const basis = { bijl: true, stationStaat: false, radios: 1, schroot: r.schroot, direct: false };
    expect(kanStationBouwen(basis)).toBe(true);
    expect(kanStationBouwen({ ...basis, bijl: false })).toBe(false);
    expect(kanStationBouwen({ ...basis, stationStaat: true })).toBe(false);
    expect(kanStationBouwen({ ...basis, radios: 0 })).toBe(false);
    expect(kanStationBouwen({ ...basis, schroot: r.schroot - 1 })).toBe(false);
    // "Direct bouwen" (testmenu): geen radio of schroot nodig.
    expect(kanStationBouwen({ ...basis, radios: 0, schroot: 0, direct: true })).toBe(true);
  });

  it('met een radiostation elke nacht een groep (zonder: om de nacht)', () => {
    expect(overlevendenRitme(false)).toBe(ov.elkeNachten);
    expect(overlevendenRitme(true)).toBe(r.elkeNachten);
    expect(r.elkeNachten).toBeLessThan(ov.elkeNachten);
    const nachten = [3, 4, 5, 6, 7, 8];
    expect(nachten.filter((n) => groepVandaag(n, ov.vanafDag, overlevendenRitme(false)))).toEqual([4, 6, 8]);
    expect(nachten.filter((n) => groepVandaag(n, ov.vanafDag, overlevendenRitme(true)))).toEqual([4, 5, 6, 7, 8]);
  });

  it('met een radiostation meer kans op een commandeur (ongeveer zoveel procent), nog steeds pas vanaf nacht 5', () => {
    expect(commandeurKans(false)).toBe(instellingen.commandeur.kans);
    expect(commandeurKans(true)).toBe(r.commandeurKans);
    expect(r.commandeurKans).toBeGreaterThan(instellingen.commandeur.kans);
    let met = 0;
    const keer = 4000;
    for (let zaad = 1; zaad <= keer; zaad++) {
      if (commandeurBijGroep(zaad * 7919, 5 + (zaad % 9), commandeurKans(true), instellingen.commandeur.vanafNacht)) met++;
      expect(commandeurBijGroep(zaad * 7919, 4, commandeurKans(true), instellingen.commandeur.vanafNacht)).toBe(false);
    }
    expect(met / keer).toBeGreaterThan(r.commandeurKans - 0.03);
    expect(met / keer).toBeLessThan(r.commandeurKans + 0.03);
  });

  it('de handelaar: op dag 3, 7, 11 ..., overdag tussen zijn aankomst en zijn vertrek', () => {
    const dagen = Array.from({ length: 14 }, (_, i) => i + 1).filter((d) => handelaarKomt(d, hd.vanafDag, hd.elkeDagen));
    expect(dagen).toEqual([3, 7, 11]);
    const vertrek = instellingen.dagNacht.dagSeconden - hd.vertrekVoor;
    expect(handelaarHier(true, true, hd.komtSeconden - 1, hd.komtSeconden, vertrek)).toBe(false);
    expect(handelaarHier(true, true, hd.komtSeconden, hd.komtSeconden, vertrek)).toBe(true);
    expect(handelaarHier(true, true, vertrek, hd.komtSeconden, vertrek)).toBe(false);
    expect(handelaarHier(false, true, 100, hd.komtSeconden, vertrek)).toBe(false);
    expect(handelaarHier(true, false, 100, hd.komtSeconden, vertrek)).toBe(false);
  });
});

describe('Radiostation 0.48.0: in het spel', () => {
  it('plaatsen kost meteen een radio en schroot (het hout breng je); één per kamp; weghalen geeft ze terug', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    s.geefBijl();
    s.geefRadio();
    s.geefSchroot();
    const schroot = s.schroot;
    const radios = s.radiosBeschikbaar;
    expect(schroot).toBeGreaterThanOrEqual(r.schroot);
    expect(radios).toBeGreaterThan(0);
    const plek = s.bouw.beginPlekGebouw('radiostation', { x: s.vuur.x + 260, y: s.vuur.y - 260 });
    const b = s.bouw.plaatsGebouw('radiostation', plek.gx, plek.gy, 0);
    expect(b).toBeTruthy();
    expect(b.af).toBe(false);
    expect(b.nodig).toBe(r.hout);
    expect(s.schroot).toBe(schroot - r.schroot);
    expect(s.radiosBeschikbaar).toBe(radios - 1);
    expect(s.bouw.radiostation).toBe(b);
    expect(s.bouw.radiostationAf).toBe(false);
    // Een tweede kan niet (er staat er al een, ook als tekening).
    const plek2 = s.bouw.beginPlekGebouw('radiostation', { x: s.vuur.x - 320, y: s.vuur.y + 320 });
    expect(s.bouw.plaatsGebouw('radiostation', plek2.gx, plek2.gy, 0)).toBeNull();
    // Weghalen: de radio en het schroot komen terug.
    s.bouw.weg(b);
    expect(s.bouw.radiostation).toBeNull();
    expect(s.schroot).toBe(schroot);
    expect(s.radiosBeschikbaar).toBe(radios);
  });

  it('zonder radio of schroot kan het niet (geen tekening, niets betaald)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    s.geefBijl();
    s.geefSchroot();
    const schroot = s.schroot;
    expect(s.radiosBeschikbaar).toBe(0);
    const plek = s.bouw.beginPlekGebouw('radiostation', { x: s.vuur.x + 260, y: s.vuur.y - 260 });
    expect(s.bouw.plaatsGebouw('radiostation', plek.gx, plek.gy, 0)).toBeNull();
    expect(s.schroot).toBe(schroot);
  });

  it('op het bouwbord bij "Opslag en werk", met de prijs; grijs als het (nog) niet kan', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    const hud = t.hud as Ding;
    s.geefBijl();
    hud.bouwGroep = 'werk';
    hud.openBouwBord();
    const knop = () => hud.bouwBord.list.find((d: Ding) => d.list && teksten(d).includes(nl.bouwen.radiostation));
    expect(teksten(hud.bouwBord)).toContain(nl.bouwen.mastKosten(r.hout, r.schroot));
    expect(knop().alpha).toBeLessThan(1);
    hud.sluitBouwBord();
    s.geefRadio();
    s.geefSchroot();
    hud.openBouwBord();
    expect(knop().alpha).toBe(1);
    hud.sluitBouwBord();
  });

  it('met een radiostation dat af is komen er ook op een oneven dag mensen, zonder niet', async () => {
    for (const metStation of [false, true]) {
      const t = await startSpel();
      const s = t.binnen;
      // Dag 5: zonder radiostation komt er niemand (4, 6, 8, ...), met wel.
      s.springNaarDag(5);
      if (metStation) s.bouwRadiostation();
      expect(s.bouw.radiostationAf).toBe(metStation);
      t.stap(5);
      const wachtend = s.overlevenden.lijst.filter((x: Ding) => x.stand === 'wacht');
      expect(wachtend.length > 0).toBe(metStation);
    }
  });

  it('met een radiostation meer kans op een commandeur in de groep', async () => {
    // Een spel (zaad) waarin de groep van dag 8 zonder radiostation geen commandeur heeft, maar met wel. (Dag 8: dan komt
    // er ook zonder radiostation een groep.)
    const c = instellingen.commandeur;
    let zaad = 0;
    for (let z = 1; z < 100000 && !zaad; z++) {
      if (!commandeurBijGroep(z, 8, c.kans, c.vanafNacht) && commandeurBijGroep(z, 8, r.commandeurKans, c.vanafNacht)) zaad = z;
    }
    expect(zaad).toBeGreaterThan(0);
    for (const metStation of [false, true]) {
      const t = await startSpel();
      const s = t.binnen;
      s.springNaarDag(8);
      s.planZaad = zaad;
      if (metStation) s.bouwRadiostation();
      t.stap(5);
      const wachtend = s.overlevenden.lijst.filter((x: Ding) => x.stand === 'wacht');
      expect(wachtend.length).toBeGreaterThan(0);
      expect(wachtend.some((x: Ding) => x.kanBevelen)).toBe(metStation);
    }
  });

  it('opslaan: het radiostation blijft (met zijn radio en schroot erin)', async () => {
    const t = await startSpel();
    naarDag(t);
    const s = t.binnen;
    s.geefBijl();
    s.geefRadio();
    s.geefSchroot();
    const plek = s.bouw.beginPlekGebouw('radiostation', { x: s.vuur.x + 260, y: s.vuur.y - 260 });
    const b = s.bouw.plaatsGebouw('radiostation', plek.gx, plek.gy, 0);
    // (Het hout brengen hoeft hier niet: meteen af.)
    b.hout = b.nodig;
    b.af = true;
    const t2 = await herlaad(t);
    const b2 = t2.binnen.bouw.radiostation;
    expect(b2).toBeTruthy();
    expect(b2.af).toBe(true);
    expect(b2.radios).toBe(1);
    expect(b2.schroot).toBe(r.schroot);
    expect(t2.binnen.bouw.radiostationAf).toBe(true);
  });
});

describe('Handelaar 0.48.0: in het spel', () => {
  it('op dag 3 komt hij uit het bos, staat bij het vuur met het bordje, en vertrekt aan het eind van de dag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const h = s.handelaar;
    s.springNaarDag(3);
    expect(h.hier).toBe(false);
    s.dagKlok = hd.komtSeconden - 0.5;
    t.stap(60);
    expect(h.fase).toBe('komt');
    // Hij loopt naar zijn plek bij het vuur.
    const plek = h.plek;
    const ver = Math.hypot(h.x - plek.x, h.y - plek.y);
    expect(ver).toBeGreaterThan(200);
    for (let i = 0; i < 40 && h.fase === 'komt'; i++) t.stap(60);
    expect(h.fase).toBe('staat');
    expect(Math.hypot(h.x - plek.x, h.y - plek.y)).toBeLessThan(2);
    // Bij het vuur, en niet in een tent of gebouw.
    const vanVuur = Math.hypot(h.x - s.vuur.x, h.y - s.vuur.y);
    expect(vanVuur).toBeLessThan(instellingen.kampvuur.botsStraal + hd.plekAfstand + 160);
    expect(s.tenten.raakt(h, 20)).toBe(false);
    // Het bordje, met de tekst.
    const bordje = h['bordje'];
    expect(bordje).toBeTruthy();
    expect(teksten(bordje)).toContain(nl.handelaar.bordje);
    // Aan het eind van de dag gaat hij weer (zonder bordje) en is hij weg voor de nacht.
    s.dagKlok = h.vertrekKlok - 0.2;
    t.stap(30);
    expect(h.fase).toBe('gaat');
    expect(h['bordje']).toBeNull();
    for (let i = 0; i < 40 && h.fase === 'gaat'; i++) t.stap(60);
    expect(h.fase).toBe('weg');
    expect(h['beeld']).toBeNull();
  });

  it('op dag 4 komt hij niet; op dag 7 weer; de nacht maakt hem meteen weg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const h = s.handelaar;
    s.springNaarDag(4);
    s.dagKlok = hd.komtSeconden + 5;
    t.stap(30);
    expect(h.hier).toBe(false);
    s.springNaarDag(7);
    s.dagKlok = hd.komtSeconden + 5;
    t.stap(30);
    expect(h.hier).toBe(true);
    s.startNacht();
    t.stap(5);
    expect(h.hier).toBe(false);
  });

  it('testmenu "Stuur een handelaar": alleen overdag; hij komt meteen (ook op een andere dag), met een melding', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const h = s.handelaar;
    // 's Nachts (het spel begint met nacht 1): niet.
    expect(s.stuurHandelaar()).toBe(false);
    expect(h.hier).toBe(false);
    naarDag(t);
    let melding = 0;
    s.events.on('handelaar-komt', () => melding++);
    expect(s.stuurHandelaar()).toBe(true);
    expect(h.fase).toBe('komt');
    expect(melding).toBe(1);
    // Nog een keer: hij is er al (geen tweede).
    expect(s.stuurHandelaar()).toBe(true);
    expect(melding).toBe(1);
  });

  it('opslaan: midden op zijn dag staat hij na het laden meteen bij het vuur; zonder handelaar is er niets', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.springNaarDag(3);
    s.dagKlok = 120;
    t.stap(30);
    expect(s.handelaar.hier).toBe(true);
    const t2 = await herlaad(t);
    const h2 = t2.binnen.handelaar;
    expect(h2.fase).toBe('staat');
    expect(Math.hypot(h2.x - h2.plek.x, h2.y - h2.plek.y)).toBeLessThan(2);
    // Op een dag zonder handelaar (dag 5), en een ouder spel zonder het veld: niets.
    const t3 = await startSpel();
    t3.binnen.springNaarDag(5);
    t3.binnen.dagKlok = 120;
    t3.stap(5);
    const t4 = await herlaad(t3, (o) => delete o.handelaarDag);
    expect(t4.binnen.handelaar.hier).toBe(false);
  });

  it('opslaan: een handelaar van het testmenu blijft die dag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.springNaarDag(5);
    s.dagKlok = 100;
    expect(s.stuurHandelaar()).toBe(true);
    const t2 = await herlaad(t);
    expect(t2.binnen.handelaar.fase).toBe('staat');
  });

  it('bij game over (nieuw spel) is hij weg', async () => {
    const t = await startSpel();
    const s = t.binnen;
    naarDag(t);
    s.stuurHandelaar();
    expect(s.handelaar.hier).toBe(true);
    s.opnieuw();
    expect(s.handelaar.hier).toBe(false);
    expect(s.handelaar.extraDag).toBe(0);
  });
});
