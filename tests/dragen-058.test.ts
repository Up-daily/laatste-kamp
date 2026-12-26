// Dragen, opslag en steen (0.58.0): de held pakt 2 stammen in één keer (ook met buit bij zich, en meer met "Meer dragen"),
// loopt hij langs de opslag dan gaat alles erin (ook steen, ook als er verderop een tekening ligt), eruit alleen met een tik,
// elke soort zijn eigen maximum, steen met een houweel, rotsen die opraken, en een spel van voor 0.58.0 dat gewoon laadt.
import Phaser from 'phaser';
import { afterEach, describe, expect, it } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { OPSLAG_VOL, HOUWEEL_NODIG } from '../src/scenes/SpelScene';
import { besturing } from '../src/systemen/invoer';
import { ontleed } from '../src/systemen/bewaren';
import { OPSLAG_SOORTEN, legInBak, neemUitBak, plekInBak, schrootIn, schrootPlek } from '../src/systemen/opslagInhoud';
import { rotsIsOp, rotsMaat, steenInRots, steenUitRots } from '../src/systemen/steenregels';
import { VERBRUIK, type Verbruik } from '../src/systemen/verbruik';
import { teksten as nl } from '../src/teksten/nl';
import { startSpel, type TestSpel, vliegKlaar } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

const max = instellingen.opslag.max;

/** Alle teksten in een bord. */
function teksten(d: Ding): string {
  if (!d) return '';
  if (typeof d.text === 'string') return d.text;
  return (d.list ?? []).map(teksten).join(' | ');
}

/** De knop met deze tekst. */
function knopMet(bord: Ding, tekst: string): Ding {
  return bord.list.find((d: Ding) => d.list && teksten(d).includes(tekst));
}

/** Geen zekere vondsten, honger of zombies tussendoor. */
function rustig(t: TestSpel, dag = 2): Ding {
  const s = t.binnen;
  s.bijlGehad = true;
  s.tweedeBijl = true;
  s.lantaarnGehad = true;
  s.hamerGehad = true;
  s.houweelGehad = true;
  t.dag(dag);
  s.lichamen.ruimOp();
  s.stammen.ruimOp();
  return s;
}

/** Een gebouw dat meteen af is, in de buurt van (dx, dy) vanaf het vuur. */
function zet(s: Ding, soort: string, dx: number, dy: number): Ding {
  const b = s.bouw.testGebouw(soort, { x: s.vuur.x + dx, y: s.vuur.y + dy });
  expect(b?.af).toBe(true);
  return b;
}

/** De held op deze plek, stil. */
function naar(s: Ding, x: number, y: number): void {
  besturing.x = 0;
  besturing.y = 0;
  s.held.x = x;
  s.held.y = y;
}

afterEach(() => {
  besturing.x = 0;
  besturing.y = 0;
});

describe('de regels (los van het spel)', () => {
  it('een opslag heeft per soort een eigen maximum; wat niet past, blijft bij je', () => {
    expect(OPSLAG_SOORTEN).toEqual(['hout', 'steen', 'lappen', 'schroot']);
    const b = { inhoud: max.hout - 1 };
    expect(legInBak(b, 'hout', 3)).toBe(1);
    expect(plekInBak(b, 'hout')).toBe(0);
    // Hout zit steen en lappen niet in de weg.
    expect(plekInBak(b, 'steen')).toBe(max.steen);
    expect(legInBak(b, 'lappen', max.lappen + 9)).toBe(max.lappen);
    expect(neemUitBak(b, 'hout', 5)).toBe(5);
    expect(neemUitBak(b, 'steen', 5)).toBe(0);
    // Een vollere opslag dan mag (een oud spel): er past niets bij, maar er verdwijnt ook niets.
    const vol = { inhoud: 0, steenVoorraad: max.steen + 20 };
    expect(plekInBak(vol, 'steen')).toBe(0);
    expect(legInBak(vol, 'steen', 1)).toBe(0);
    expect(vol.steenVoorraad).toBe(max.steen + 20);
  });

  it('schroot hoort bij het hele kamp: het staat verdeeld over de opslagen, tot het maximum per opslag', () => {
    const m = max.schroot;
    expect(schrootPlek(0, 0)).toBe(0);
    expect(schrootPlek(10, 1)).toBe(m - 10);
    expect(schrootPlek(m, 2)).toBe(m);
    expect(schrootIn(m + 5, 0, 2)).toBe(m);
    expect(schrootIn(m + 5, 1, 2)).toBe(5);
    // Alles bij elkaar is er altijd: wat te veel is (een oud spel), staat bij de laatste.
    expect(schrootIn(2 * m + 7, 0, 2) + schrootIn(2 * m + 7, 1, 2)).toBe(2 * m + 7);
  });

  it('een rots geeft perRots blokken steen en is dan op; hij wordt steeds kleiner', () => {
    const { slagenPerBlok, perRots } = instellingen.steen;
    expect(perRots).toBe(20);
    expect(steenInRots(0)).toBe(perRots);
    expect(steenUitRots(slagenPerBlok - 1)).toBe(0);
    expect(steenUitRots(slagenPerBlok)).toBe(1);
    expect(rotsIsOp(slagenPerBlok * perRots - 1)).toBe(false);
    expect(rotsIsOp(slagenPerBlok * perRots)).toBe(true);
    expect(rotsMaat(0)).toBe(1);
    expect(rotsMaat(slagenPerBlok * 10)).toBeLessThan(1);
    expect(rotsMaat(slagenPerBlok * 19)).toBeGreaterThan(0.6);
  });
});

describe('stammen oppakken', () => {
  it('van het begin af 2 tegelijk, na één keer wachten; een verbetering van "Meer dragen" geeft er meteen een bij', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    naar(s, s.vuur.x + 260, s.vuur.y + 40);
    s.stammen.leg(h.x, h.y, 0, 5); // de eerste ligt 14 van hem af, de laatste 58 (die is te ver)
    const gezien = new Set<number>();
    for (let i = 0; i < 90; i++) {
      t.stap(1);
      gezien.add(h.draagt);
    }
    // Nooit even 1: beide in dezelfde stap.
    expect([...gezien]).toEqual([0, 2]);
    expect(s.stammen.lijst.length).toBe(3);
    // Meer dragen, met zijn hele buit vol: precies waar het eerst mis ging (één lap nam al een van de 2 plekken in).
    s.laatVallen();
    s.stammen.ruimOp();
    s.netGevallen = null;
    s.ervaring.niveau.dragen = 2;
    h.lappen = 10;
    h.schroot = 6;
    h.draagt = 0;
    s.stammen.leg(h.x, h.y, 0, 5);
    t.stap(90);
    expect(s.ervaring.dragen).toBe(4);
    expect(h.draagt).toBe(4);
    expect(h.lappen).toBe(10);
  });

  it('ook blokken steen gaan samen, maar hout en steen niet door elkaar', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    naar(s, s.vuur.x + 260, s.vuur.y + 40);
    s.stammen.legSteen(h.x + 6, h.y, 2);
    for (const x of s.stammen.lijst) {
      x.x = h.x + 8;
      x.y = h.y;
    }
    t.stap(90);
    expect(h.steen).toBe(2);
    expect(h.draagt).toBe(0);
  });
});

describe('langs de opslag lopen', () => {
  it('alles gaat erin, in één keer, ook steen en ook als hij naar een tekening verderop loopt', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    const opslag = zet(s, 'opslag', -260, 60);
    // Een tekening die hout en steen nodig heeft, in de richting waarin hij loopt. Tot 0.57.0 ging er dan niets in de opslag:
    // ook geen steen (dat was "steen in de opslag lukte niet").
    s.bouw.steenModus = true;
    const spoor = [];
    for (let y = -40; y <= 40; y += 8) spoor.push({ x: s.vuur.x + 220, y: s.vuur.y + y });
    const muur = s.bouw.plaatsMuren(s.bouw.muurUitSpoor(spoor, 0));
    s.bouw.steenModus = false;
    expect(muur.length).toBeGreaterThan(0);
    const erin: Verbruik[] = [];
    s.events.on(VERBRUIK, (_x: number, _y: number, v: Verbruik) => v.erin && erin.push(v));
    s.held.uit.rugtas = 'gewoon';
    h.draagt = 1;
    h.steen = 2;
    h.lappen = 7;
    h.schroot = 4;
    naar(s, opslag.x - 90, opslag.y - 20);
    besturing.x = 1; // hij loopt door, zonder te stoppen
    for (let i = 0; i < 60 && h.draagt + h.steen + h.lappen + h.schroot > 0; i++) t.stap(1);
    besturing.x = 0;
    expect([h.draagt, h.steen, h.lappen, h.schroot]).toEqual([0, 0, 0, 0]);
    expect(opslag.inhoud).toBe(1);
    expect(opslag.steenVoorraad).toBe(2);
    expect(opslag.lapVoorraad).toBe(7);
    expect(s.schrootInOpslag).toBe(4);
    // Je ziet het: "+2" met het icoontje, per soort één keer.
    expect(erin.map((v) => [v.stof, v.aantal])).toEqual([['hout', 1], ['steen', 2], ['lappen', 7], ['schroot', 4]]);
    vliegKlaar(t);
  });

  it("ook 's nachts, en hij pakt er nooit vanzelf iets uit", async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    const opslag = zet(s, 'opslag', -200, 60);
    opslag.inhoud = 20;
    opslag.steenVoorraad = 9;
    opslag.lapVoorraad = 9;
    // Een tekening die van alles nodig heeft: ook dan pakt hij niets vanzelf.
    s.bouw.plaatsOpslag(...(Object.values(s.bouw.beginPlekGebouw('tent', { x: s.vuur.x + 200, y: s.vuur.y + 200 })) as [number, number]), 0, 'tent');
    naar(s, opslag.x, opslag.y + 40);
    t.stap(60 * 5);
    expect([h.draagt, h.steen, h.lappen]).toEqual([0, 0, 0]);
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    h.draagt = 2;
    naar(s, opslag.x, opslag.y + 40);
    t.stap(3);
    expect(h.draagt).toBe(0);
    expect(opslag.inhoud).toBe(22);
  });

  it('wat een tekening vlak bij hem nodig heeft, en hout voor het vuur, houdt hij bij zich', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    const opslag = zet(s, 'opslag', -260, 60);
    // Een tekening van een tent (lappen) tegen de opslag aan.
    const plek = s.bouw.beginPlekGebouw('tent', { x: opslag.x, y: opslag.y + 100 });
    const tent = s.bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'tent');
    expect(tent?.af).toBe(false);
    h.lappen = 3;
    h.draagt = 1;
    // Tussen de twee in, dicht genoeg bij allebei.
    const legBereik = instellingen.bouwen.legBereik;
    let gevonden = false;
    for (let dy = 0; dy < 160 && !gevonden; dy += 4) {
      const p = { x: opslag.x, y: opslag.y + dy };
      if (s.bouw.afstandTot(opslag, p) <= legBereik && s.bouw.nodigBij(p, legBereik, 'lappen') === tent) {
        naar(s, p.x, p.y);
        gevonden = true;
      }
    }
    expect(gevonden).toBe(true);
    s.werkOpslagBij(1 / 60);
    expect(h.lappen).toBe(3); // voor de tent
    expect(h.draagt).toBe(0); // het hout wel
    // Bij het vuur dat hout nodig heeft, houdt hij zijn hout (hij gooit het erin).
    s.vuur.leven = s.vuur.max * 0.3;
    h.draagt = 1;
    opslag.x = s.vuur.x;
    const echt = s.bouw.opslagBij;
    s.bouw.opslagBij = () => opslag;
    naar(s, s.vuur.x, s.vuur.y + 40);
    s.werkOpslagBij(1 / 60);
    expect(h.draagt).toBe(1);
    s.bouw.opslagBij = echt;
  });

  it('is een soort vol, dan houdt hij de rest en hoort hij dat één keer; staat er nog een opslag, dan gaat het daarin', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const h = s.held;
    const vol: string[] = [];
    s.events.on(OPSLAG_VOL, (soort: string) => vol.push(soort));
    const a = zet(s, 'opslag', -260, 60);
    a.inhoud = max.hout - 1;
    h.draagt = 2;
    h.steen = 0;
    naar(s, a.x, a.y + 40);
    t.stap(30);
    expect(a.inhoud).toBe(max.hout);
    expect(h.draagt).toBe(1);
    expect(vol).toEqual(['hout']);
    // Weg en terug: dan weer één keer.
    naar(s, a.x - 300, a.y + 40);
    t.stap(2);
    naar(s, a.x, a.y + 40);
    t.stap(30);
    expect(vol).toEqual(['hout', 'hout']);
    // Steen past er gewoon nog bij.
    h.steen = 1;
    t.stap(2);
    expect(h.steen).toBe(0);
  });
});

describe('het bord van de opslag', () => {
  it('per soort hoeveel erin ligt en het maximum; "Pak hout" pakt zoveel als hij kan dragen, en dat gaat er niet meteen weer in', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const hud = t.hud as Ding;
    const h = s.held;
    const opslag = zet(s, 'opslag', -260, 60);
    opslag.inhoud = 12;
    opslag.steenVoorraad = 5;
    s.schrootInOpslag = 3;
    // Van ver: kijken mag, pakken niet.
    naar(s, opslag.x + 400, opslag.y);
    t.stap(2);
    const gezegd: string[] = [];
    hud.toonMelding = (wat: string) => gezegd.push(wat);
    hud.toonOpslagBord(opslag);
    const alles = teksten(hud.opslagBord);
    for (const wat of [`12/${max.hout}`, `5/${max.steen}`, `0/${max.lappen}`, `3/${max.schroot}`, 'Pak hout', 'Pak steen', 'Pak lappen', 'Pak schroot']) expect(alles).toContain(wat);
    const druk = (tekst: string) => {
      const knop = knopMet(hud.opslagBord, tekst);
      knop.emit(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN);
      knop.emit(Phaser.Input.Events.GAMEOBJECT_POINTER_UP);
    };
    druk('Pak hout');
    expect(h.draagt).toBe(0);
    expect(gezegd).toEqual([nl.opslagBord.loopErheen]);
    // Erbij: 2 stammen, dan zijn zijn handen vol (de knop wordt grijs, ook die van steen).
    naar(s, opslag.x, opslag.y + 40);
    druk('Pak hout');
    expect(h.draagt).toBe(2);
    expect(teksten(hud.opslagBord)).toContain(`10/${max.hout}`);
    expect(knopMet(hud.opslagBord, 'Pak hout').alpha).toBeLessThan(1);
    expect(knopMet(hud.opslagBord, 'Pak steen').alpha).toBeLessThan(1);
    // Schroot is buit: dat kan er nog bij.
    druk('Pak schroot');
    expect(h.schroot).toBe(3);
    // Hij blijft staan: het gaat er niet weer in. Een vol bord sluit met de knop.
    t.stap(60 * 4);
    expect(h.draagt).toBe(2);
    expect(h.schroot).toBe(3);
    // Wat een ander brengt, zie je meteen.
    opslag.steenVoorraad = 8;
    t.stap(1);
    expect(teksten(hud.opslagBord)).toContain(`8/${max.steen}`);
    druk(nl.taken.sluiten);
    expect(hud.opslagBord).toBeNull();
    // Even weg en weer terug: dan legt hij het er wel in.
    naar(s, opslag.x + 300, opslag.y);
    t.stap(60 * (instellingen.opslag.houdSeconden + 0.5));
    naar(s, opslag.x, opslag.y + 40);
    t.stap(3);
    expect(h.draagt).toBe(0);
    expect(h.schroot).toBe(0);
    expect(opslag.inhoud).toBe(12);
  });

  it('een tik op de opslag opent het bord; een tik ernaast sluit het; wordt hij afgebroken, dan gaat het dicht', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const hud = t.hud as Ding;
    const opslag = zet(s, 'opslag', -120, 160);
    naar(s, opslag.x, opslag.y + 60);
    t.stap(30);
    const tik = (x: number, y: number) => {
      hud.tikNeer = { x, y, t: hud.time.now };
      hud.tikLos({ x, y });
    };
    const c = s.cameras.main;
    const scherm = { x: (opslag.x - c.worldView.x) * c.zoom, y: (opslag.y - c.worldView.y) * c.zoom };
    tik(scherm.x, scherm.y);
    expect(hud.opslagBord).toBeTruthy();
    tik(9000, 9000); // (in de test is het scherm maar 1 bij 1)
    expect(hud.opslagBord).toBeNull();
    hud.toonOpslagBord(opslag);
    s.bouw.lijst.splice(s.bouw.lijst.indexOf(opslag), 1);
    t.stap(1);
    expect(hud.opslagBord).toBeNull();
  });

  it('de tellers bovenin: groot wat er in het kamp ligt, klein wat hij bij zich heeft; steen en schroot komen er dan vanzelf bij', async () => {
    const t = await startSpel();
    const s = rustig(t);
    const v = (t.hud as Ding).voorraden;
    const h = s.held;
    const opslag = zet(s, 'opslag', -260, 60);
    opslag.lapVoorraad = 11;
    naar(s, s.vuur.x + 300, s.vuur.y);
    t.stap(2);
    // Op volgorde: kogels, eten, hout, munten, lappen, steen, schroot.
    const [, , hout, , lappen, steen] = v.vakjes;
    expect(lappen.voorraad.teller.getal.text).toBe('11');
    expect(lappen.hoek.visible).toBe(false);
    expect(steen.achter.visible).toBe(false);
    h.lappen = 4;
    h.draagt = 2;
    h.steen = 1;
    t.stap(2);
    expect(lappen.voorraad.teller.getal.text).toBe('11');
    expect(lappen.hoek.text).toBe('+4');
    expect(lappen.hoek.visible).toBe(true);
    expect(hout.hoek.text).toBe('+2');
    expect(steen.achter.visible).toBe(true);
    expect(steen.hoek.text).toBe('+1');
    h.steen = 0;
    h.lappen = 0;
    t.stap(2);
    expect(steen.achter.visible).toBe(false);
    expect(lappen.hoek.visible).toBe(false);
  });
});

describe('het houweel', () => {
  it('zonder houweel hakt hij geen steen (ook niet met de hakbijl) en hoort hij wat hij nodig heeft; met een beter houweel gaat het sneller', async () => {
    const t = await startSpel();
    const s = rustig(t, 3);
    const h = s.held;
    const hint: number[] = [];
    s.events.on(HOUWEEL_NODIG, () => hint.push(1));
    s.geefBijl();
    h.kies('bijl');
    const rots = s.rotsen.lijst[0];
    const erbij = () => naar(s, rots.x + instellingen.steen.rotsStraal + 14, rots.y);
    erbij();
    t.stap(60 * 6);
    expect(rots.slagen).toBe(0);
    expect(hint.length).toBe(1);
    const slagenIn = (z: string) => {
      h.uit.houweel = z;
      const voor = rots.slagen;
      erbij();
      t.stap(60 * 6);
      return rots.slagen - voor;
    };
    const wit = slagenIn('gewoon');
    expect(wit).toBeGreaterThan(3);
    // Met het mes of pistool in zijn hand pakt hij ook gewoon zijn houweel.
    h.kies('mes');
    s.stammen.ruimOp();
    const oranje = slagenIn('legendarisch');
    expect(oranje).toBeGreaterThan(wit);
  });

  it('op dag 3 zit er zeker een wit houweel in het eerste lichaam (niet eerder, en niet nog een)', async () => {
    const t = await startSpel();
    const s = rustig(t, 2);
    s.houweelGehad = false;
    const h = s.held;
    const loot = () => {
      const l = s.lichamen.leg(h.x + 10, h.y, 0, 'loper', 0, 0, 0);
      s.gelootDoor(l);
    };
    loot();
    expect(h.uit.houweel).toBeNull();
    t.dag(instellingen.vondsten.houweelOpDag);
    loot();
    expect(h.uit.houweel).toBe('gewoon');
    expect(s.houweelGehad).toBe(true);
    // Hij krijgt er niet nog een.
    h.uit.houweel = null;
    loot();
    expect(h.uit.houweel).toBeNull();
  });
});

describe('rotsen raken op', () => {
  it('na perRots blokken is hij weg: je kunt er lopen, de routes weten het, en na laden blijft hij weg', async () => {
    const t = await startSpel();
    const s = rustig(t, 3);
    const aantal = s.rotsen.lijst.length;
    const rots = s.rotsen.lijst[2];
    const { x, y } = rots;
    const versie = s.muurloop.rooster.bij();
    const daar = { x, y };
    const ernaast = { x: x + instellingen.steen.rotsStraal + 40, y };
    expect(s.muurloop.rooster.vrijePad(ernaast, { x: x - instellingen.steen.rotsStraal - 40, y })).toBe(false);
    const rondjes = s.bouw.extraRondjes().length;
    const { slagenPerBlok, perRots } = instellingen.steen;
    for (let i = 0; i < slagenPerBlok * perRots; i++) s.hakRots(rots);
    expect(s.stammen.lijst.filter((b: Ding) => b.steen).length).toBe(perRots);
    expect(s.rotsen.lijst.length).toBe(aantal - 1);
    expect(s.rotsen.lijst).not.toContain(rots);
    expect(s.hakRots(rots)).toBe(false);
    expect(s.bouw.extraRondjes().length).toBe(rondjes - 1);
    expect(s.muurloop.rooster.bij()).toBeGreaterThan(versie);
    expect(s.muurloop.rooster.vrijePad(ernaast, daar)).toBe(true);
    t.stap(30);
    expect(rots.beeld.visible).toBe(false);
    naar(s, x, y);
    t.stap(2);
    expect(Math.hypot(s.held.x - x, s.held.y - y)).toBeLessThan(2);
    // Opslaan en laden.
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    const g = ontleed(tekst);
    expect(g.soort).toBe('goed');
    if (g.soort === 'goed') (t2.hud as Ding).verderSpelen(g.data);
    const s2 = t2.binnen;
    expect(s2.rotsen.lijst.length).toBe(aantal - 1);
    expect(s2.bouw.extraRondjes().length).toBe(rondjes - 1);
    // Een nieuw spel: alle rotsen zijn er weer.
    s2.opnieuw();
    expect(s2.rotsen.lijst.length).toBe(aantal);
  });
});

describe('overlevenden', () => {
  it('een steenhouwer met een hakbijl uit een spel van voor 0.58.0 heeft een houweel van dezelfde kleur; de lappen van de held kloppen', async () => {
    const t = await startSpel();
    const s = rustig(t, 4);
    t.spel.overlevendenErbij();
    t.stap(2);
    const groeve = s.bouwSteengroeve();
    const o = s.overlevenden.lijst.find((m: Ding) => m.stand !== 'wacht');
    s.overlevenden.stelAan(o, groeve, true);
    const d = s.maakOpslag();
    // Zoals 0.57.0 het opsloeg.
    const p = d.overlevenden.find((m: Ding) => m.naam === o.naam);
    p.bijl = true;
    p.uit = { ...p.uit, bijl: 'zeldzaam', houweel: undefined };
    const g = d.bouw.find((b: Ding) => b.soort === 'steengroeve');
    g.voorwerpen = [{ naam: 'bijl', zeld: 'ongewoon' }];
    d.held.lappen = 6;
    d.held.lappenMee = 9;
    delete d.houweelGehad;
    if (d.held.uit) delete d.held.uit.houweel;
    const tekst = JSON.stringify(d);
    const t2 = await startSpel(tekst);
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort === 'goed') (t2.hud as Ding).verderSpelen(gelezen.data);
    const s2 = t2.binnen;
    const o2 = s2.overlevenden.lijst.find((m: Ding) => m.naam === o.naam);
    expect(o2.houweel).toBe('zeldzaam');
    expect(o2.bijl).toBe(false);
    const g2 = s2.bouw.lijst.find((b: Ding) => b.soort === 'steengroeve');
    expect(g2.voorwerpen).toEqual([{ naam: 'houweel', zeld: 'ongewoon' }]);
    expect(s2.held.lappen).toBe(15);
    expect(s2.houweelGehad).toBe(false);
    t2.stap(60);
  });

  it('een looter neemt niet meer lappen en schroot mee dan er in de opslagen past', async () => {
    const t = await startSpel();
    const s = rustig(t, 4);
    t.spel.overlevendenErbij();
    t.stap(2);
    const opslag = zet(s, 'opslag', -200, 40);
    opslag.lapVoorraad = max.lappen - 3;
    s.schrootInOpslag = max.schroot;
    const post = zet(s, 'verzamelpost', 300, 0);
    const o = s.overlevenden.lijst.find((m: Ding) => m.stand !== 'wacht');
    expect(s.overlevenden.stelAan(o, post, true)).toBe(true);
    const l = s.lichamen.leg(s.vuur.x + 150, s.vuur.y + 90, 0, 'loper', 0, 0, 10);
    l.doorzocht = true;
    l.schroot = 4;
    for (let i = 0; i < 60 * 40 && opslag.lapVoorraad < max.lappen; i++) t.stap(1);
    expect(opslag.lapVoorraad).toBe(max.lappen);
    // De rest blijft liggen, en hij blijft er niet naartoe lopen.
    expect(l.lappen).toBe(7);
    expect(l.schroot).toBe(4);
    t.stap(60 * 5);
    expect(o.werk?.soort === 'looten').toBe(false);
  });
});
