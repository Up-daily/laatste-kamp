// Voorwerpen, zeldzaamheid en de lantaarn (0.30.0, K14 tot K16): vijf zeldzaamheden met sterkere wapens, de held
// neemt een beter voorwerp, de zekere witte lantaarn op dag 3, het verborgen lokken, het verzamelmenu (blijft na game
// over), het dagoverzicht van de overlevenden, dubbel tikken voor de kaart, en opslaan.
import { describe, test, expect, beforeEach } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { wapens, zeldzaamheden } from '../src/config/wapens';
import { ontleed } from '../src/systemen/bewaren';
import { landschap } from '../src/systemen/landschap';
import { beter, eigenschappen, kiesZeldzaamheid, lantaarnLicht, lantaarnLok, wapenVan } from '../src/systemen/voorwerpen';
import { verzameling } from '../src/systemen/verzameling';
import { heeftVondst, legeDagVondst } from '../src/systemen/Taken';
import { DAG_VONDST, KEUZE } from '../src/scenes/SpelScene';
import { startSpel, type TestSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Een lichaam vlak bij de held neerleggen (eerst vullen met `vul`) en meteen doorzoeken. */
function loot(t: TestSpel, vul: (l: Ding) => void = () => {}): Ding {
  const s = t.binnen;
  s.lichamen.leg(s.held.x + 10, s.held.y, 0, 'loper', 0, 0, 0);
  const l = s.lichamen.lijst.at(-1);
  vul(l);
  s.gelootDoor(l);
  return l;
}

function bouwMeteen(t: TestSpel, soort: string, dx: number, dy = 0): Ding {
  return t.binnen.bouw.testGebouw(soort, { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
}

/** Een nep-duim voor het vakje onderin. */
function duim(t: TestSpel): Ding {
  const v = (t.hud as Ding).vakje.beeld;
  return { id: 7, x: v.x, y: v.y };
}

beforeEach(() => verzameling.wisVoorTest());

describe('zeldzaamheid (K14)', () => {
  test('per trede sterker en sneller; het bereik blijft gelijk; de kaart toont kracht, snelheid (en bereik)', () => {
    expect(zeldzaamheden.length).toBe(5);
    for (const naam of ['pistool', 'mes', 'bijl'] as const) {
      expect(wapenVan(naam, 'gewoon').schade).toBe(wapens[naam].schade);
      let vorige = wapenVan(naam, 'gewoon');
      for (const z of zeldzaamheden.slice(1)) {
        const w = wapenVan(naam, z);
        expect(w.schade).toBeGreaterThan(vorige.schade);
        expect(w.aanvallenPerSeconde).toBeGreaterThan(vorige.aanvallenPerSeconde);
        expect(w.bereik).toBe(wapens[naam].bereik);
        vorige = w;
      }
    }
    expect(eigenschappen('pistool', 'episch').map((e) => e.soort)).toEqual(['kracht', 'snelheid', 'bereik']);
    expect(eigenschappen('bijl', 'gewoon').map((e) => e.soort)).toEqual(['kracht', 'snelheid']);
    expect(eigenschappen('lantaarn', 'zeldzaam')).toEqual([{ soort: 'licht', waarde: lantaarnLicht('zeldzaam') }]);
    expect(beter('ongewoon', 'gewoon')).toBe(true);
    expect(beter('gewoon', 'gewoon')).toBe(false);
    expect(beter('gewoon', null)).toBe(true);
  });

  test('een zeldzaamheid trekken volgt de kansen uit de instellingen (gewoon het vaakst, oranje het zeldzaamst)', () => {
    const n = 10000;
    const tel: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const z = kiesZeldzaamheid((i + 0.5) / n);
      tel[z] = (tel[z] ?? 0) + 1;
    }
    const gewichten = instellingen.voorwerpen.kansen;
    const totaal = gewichten.reduce((a, b) => a + b, 0);
    zeldzaamheden.forEach((z, i) => expect(Math.abs((tel[z] ?? 0) / n - gewichten[i] / totaal)).toBeLessThan(0.002));
    expect(kiesZeldzaamheid(0)).toBe('gewoon');
    expect(kiesZeldzaamheid(0.9999)).toBe('legendarisch');
  });

  test('iets beters gaat naar de kist met de keuze "Uitrusten"; uitrusten wisselt (het oude naar de kist); slechter: meteen naar de kist (sinds 0.41.0)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const keuzes: Ding[] = [];
    s.events.on(KEUZE, (v: Ding) => keuzes.push(v));
    t.dag(instellingen.held.bijlOpDag);
    loot(t);
    expect(s.held.heeft('bijl')).toBe(true);
    expect(s.held.zeld.bijl).toBe('gewoon');
    // Een zeldzame hakbijl: naar de kist, en de vraag.
    const l = loot(t, (x) => {
      x.bijl = true;
      x.bijlZeld = 'zeldzaam';
    });
    expect(s.held.zeld.bijl).toBe('gewoon');
    expect(s.kist.voorwerpen).toEqual([{ naam: 'bijl', zeld: 'zeldzaam' }]);
    expect(keuzes).toEqual([{ naam: 'bijl', zeld: 'zeldzaam' }]);
    expect(s.lichamen.lijst).not.toContain(l);
    // Uitrusten: de zeldzame aan, de gewone in de kist.
    expect(s.rustUit({ naam: 'bijl', zeld: 'zeldzaam' })).toBe(true);
    expect(s.held.zeld.bijl).toBe('zeldzaam');
    expect(s.held.wapenMet('bijl').schade).toBe(wapenVan('bijl', 'zeldzaam').schade);
    expect(s.kist.voorwerpen).toEqual([{ naam: 'bijl', zeld: 'gewoon' }]);
    // Een slechtere: meteen naar de kist, zonder vraag.
    loot(t, (x) => {
      x.bijl = true;
      x.bijlZeld = 'ongewoon';
    });
    expect(s.held.zeld.bijl).toBe('zeldzaam');
    expect(keuzes.length).toBe(1);
    expect(s.kist.voorwerpen.length).toBe(2);
    // Een episch pistool: ook de vraag; uitrusten.
    loot(t, (x) => {
      x.pistool = true;
      x.pistoolZeld = 'episch';
    });
    expect(keuzes.length).toBe(2);
    expect(s.rustUit({ naam: 'pistool', zeld: 'episch' })).toBe(true);
    expect(s.held.zeld.pistool).toBe('episch');
    expect(s.held.vuurwapen.schade).toBe(wapenVan('pistool', 'episch').schade);
    // Beide kaarten staan in het verzamelmenu.
    expect(verzameling.heeft('bijl', 'zeldzaam')).toBe(true);
    expect(verzameling.heeft('pistool', 'episch')).toBe(true);
  });

  test('met een wapenkamer gaat een vondst eerst daarin (de grote opslag); de kist is voor als die vol zit', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(instellingen.held.bijlOpDag);
    loot(t);
    const wk = bouwMeteen(t, 'wapenkamer', -260);
    const l = loot(t, (x) => {
      x.bijl = true;
      x.bijlZeld = 'episch';
    });
    expect(wk.voorwerpen).toEqual([{ naam: 'bijl', zeld: 'episch' }]);
    expect(s.rustUit({ naam: 'bijl', zeld: 'episch' })).toBe(true);
    expect(s.held.zeld.bijl).toBe('episch');
    expect(wk.bijlen).toBe(1);
    expect(s.held.bijlenMee).toBe(0);
    expect(s.lichamen.lijst).not.toContain(l);
  });
});

describe('de lantaarn (K16)', () => {
  test('de eerste lantaarn: wit, in het eerste lichaam dat je op dag 3 loot; daarna niet zeker meer', async () => {
    const t = await startSpel();
    const s = t.binnen;
    expect(instellingen.lantaarn.zekerOpDag).toBe(3);
    t.dag(2);
    loot(t);
    expect(s.held.lantaarn).toBe(null);
    expect(s.held.licht).toBe(instellingen.dagNacht.heldLicht);
    t.dag(3);
    loot(t);
    expect(s.held.lantaarn).toBe('gewoon');
    expect(s.held.licht).toBe(lantaarnLicht('gewoon'));
    expect(verzameling.heeft('lantaarn', 'gewoon')).toBe(true);
    const tweede = loot(t);
    expect(tweede.lantaarn ?? null).toBe(null);
  });

  test('een betere lantaarn: uitrusten geeft meer licht; de oude en een slechtere gaan naar de kist (sinds 0.41.0)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    loot(t);
    const l = loot(t, (x) => (x.lantaarn = 'episch'));
    expect(s.held.lantaarn).toBe('gewoon');
    expect(s.rustUit({ naam: 'lantaarn', zeld: 'episch' })).toBe(true);
    expect(s.held.lantaarn).toBe('episch');
    expect(s.held.licht).toBe(lantaarnLicht('episch'));
    expect(lantaarnLicht('episch')).toBeGreaterThan(lantaarnLicht('gewoon'));
    expect(l.lantaarn).toBe(null);
    expect(s.lichamen.lijst).not.toContain(l);
    loot(t, (x) => (x.lantaarn = 'ongewoon'));
    expect(s.held.lantaarn).toBe('episch');
    expect(s.kist.voorwerpen.map((v: Ding) => v.zeld).sort()).toEqual(['gewoon', 'ongewoon']);
  });

  test('een looter neemt een lantaarn mee naar de opslag (sinds 0.41.0; eerst liet hij hem liggen voor de held)', async () => {
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    const post = bouwMeteen(t, 'verzamelpost', -300, 120);
    ov.stelAan(o, post, true);
    s.lichamen.leg(post.x - 60, post.y + 90, 0, 'loper', 0, 0, 1);
    const l = s.lichamen.lijst.at(-1);
    l.lantaarn = 'zeldzaam';
    t.stap(60 * 25);
    expect(l.doorzocht).toBe(true);
    expect(l.lantaarn).toBe(null);
    expect(s.kist.voorwerpen).toContainEqual({ naam: 'lantaarn', zeld: 'zeldzaam' });
  });

  test('verborgen: een felle lantaarn lokt zombies van verder en sneller; een witte nauwelijks', async () => {
    expect(lantaarnLok('gewoon').afstand).toBeLessThan(wapens.pistool.geluid);
    expect(lantaarnLok('legendarisch').afstand).toBeGreaterThan(wapens.pistool.geluid * 2);
    expect(lantaarnLok('legendarisch').snelheid).toBeGreaterThan(1);
    const t = await startSpel();
    const s = t.binnen;
    s.zombieSchade = false;
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    const z = s.zombies.lijst.find((x: Ding) => x.actief);
    expect(z).toBeTruthy();
    // Een open plek zonder berg ertussen, ver van het vuur.
    const afstand = 400;
    let plek: { hx: number; hy: number; zx: number; zy: number } | null = null;
    for (let i = 0; i < 16 && !plek; i++) {
      const hoek = (i / 16) * Math.PI * 2;
      const hx = s.vuur.x + Math.cos(hoek) * 500;
      const hy = s.vuur.y + Math.sin(hoek) * 500;
      const zx = hx + Math.cos(hoek) * afstand;
      const zy = hy + Math.sin(hoek) * afstand;
      if (!landschap.bergTussen(zx, zy, hx, hy)) plek = { hx, hy, zx, zy };
    }
    expect(plek).toBeTruthy();
    const zet = () => {
      s.held.x = plek!.hx;
      s.held.y = plek!.hy;
      z.x = plek!.zx;
      z.y = plek!.zy;
    };
    // Met het pistool (geluid 170) en zonder lantaarn: op 400 beeldpunten komt hij niet op de held af.
    s.held.kies('pistool');
    zet();
    t.stap(40);
    expect(z.doel).not.toBe('held');
    // Met een oranje lantaarn wel.
    s.held.zetLantaarn('legendarisch');
    zet();
    t.stap(40);
    expect(z.doel).toBe('held');
  });
});

describe('verzamelmenu en kaarten (K15)', () => {
  test('gevonden kaarten blijven, ook na game over en een nieuw spel; het gewone mes en pistool heb je altijd', async () => {
    expect(verzameling.heeft('mes', 'gewoon')).toBe(true);
    expect(verzameling.heeft('pistool', 'gewoon')).toBe(true);
    expect(verzameling.aantal.gevonden).toBe(2);
    // (Sinds 0.31.0 met de radio, sinds 0.37.0 ook de 4 zombiesoorten; sinds 0.41.0 twaalf voorwerpen: tien in vijf
    // kleuren, de radio en de schep alleen wit; sinds 0.58.0 ook het houweel in vijf kleuren.)
    expect(verzameling.aantal.totaal).toBe(61);
    const t = await startSpel();
    const s = t.binnen;
    s.geefLantaarn();
    expect(s.held.lantaarn).toBe('gewoon');
    expect(verzameling.voegToe('lantaarn', 'gewoon')).toBe(false);
    s.opnieuw();
    t.stap(5);
    // Na game over: geen lantaarn meer aan zijn riem, maar de kaart blijft.
    expect(s.held.lantaarn).toBe(null);
    expect(verzameling.heeft('lantaarn', 'gewoon')).toBe(true);
    // Ook in de opslag van het toestel (los van het kamp).
    const lijst = JSON.parse(window.localStorage.getItem('laatste-kamp.verzameling') ?? '[]');
    expect(lijst).toContain('lantaarn:gewoon');
  });

  test('het pauzebord heeft de knop Verzameling; het menu toont gevonden kaarten en een tik toont de kaart', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    t.binnen.geefLantaarn();
    t.binnen.geefLantaarn();
    t.stap(5);
    hud.pauzeer();
    t.stap(2);
    hud.openVerzameling();
    t.stap(2);
    expect(hud.verzamelBord).toBeTruthy();
    expect(hud.pauzeBord.visible).toBe(false);
    hud.sluitVerzameling();
    expect(hud.verzamelBord).toBe(null);
    expect(hud.pauzeBord.visible).toBe(true);
    hud.hervat();
  });

  test('dubbel tikken op het vakje onderin toont de voorwerpkaart (zonder iets anders in zijn hand)', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    const s = t.binnen;
    t.stap(60 * 4);
    hud.vondst?.weg(true, true);
    const voor = s.held.gekozen;
    const p = duim(t);
    hud.pakVakje(p);
    t.stap(2);
    hud.loslatenVakje(p);
    t.stap(3);
    expect(hud.vondst).toBe(null);
    hud.pakVakje(p);
    t.stap(2);
    hud.loslatenVakje(p);
    t.stap(2);
    expect(hud.vondst).toBeTruthy();
    expect(hud.vondst.echt).toBe(false);
    expect(s.held.gekozen).toBe(voor);
  });

  test('vondsten na elkaar: een tweede vondst wacht tot de eerste weg is', async () => {
    const t = await startSpel();
    const hud = t.hud as Ding;
    t.stap(60 * 4);
    hud.ietsGevonden('lantaarn', true, 'gewoon', true);
    hud.ietsGevonden('bijl', true, 'gewoon', true);
    expect(hud.vondstRij.length).toBe(1);
    t.stap(60 * 4);
    expect(hud.vondstRij.length).toBe(0);
    expect(hud.vondst).toBeTruthy();
  });
});

describe('dagoverzicht van de overlevenden', () => {
  test('wat een looter vindt komt in het overzicht "Dit is er vandaag gevonden" aan het eind van de dag, zonder melding per vondst', async () => {
    expect(heeftVondst(legeDagVondst())).toBe(false);
    const t = await startSpel();
    t.dag(4);
    t.spel.overlevendenErbij();
    const s = t.binnen;
    const ov = s.overlevenden;
    const o = ov.lijst.find((m: Ding) => m.stand !== 'wacht');
    bouwMeteen(t, 'wapenkamer', 0, -320);
    const post = bouwMeteen(t, 'verzamelpost', -300, 120);
    ov.stelAan(o, post, true);
    s.proviand.leeg();
    s.lichamen.leg(post.x - 60, post.y + 90, 0, 'loper', 7, 1, 1);
    const l = s.lichamen.lijst.at(-1);
    l.pistool = true;
    l.pistoolZeld = 'zeldzaam';
    const vondsten: Ding[] = [];
    let meldingen = 0;
    s.events.on(DAG_VONDST, (v: Ding) => vondsten.push(v));
    s.events.on('gereedschap', () => meldingen++);
    t.stap(60 * 25);
    expect(s.lichamen.lijst).not.toContain(l);
    // Geen melding per vondst.
    expect(meldingen).toBe(0);
    expect(vondsten.length).toBe(0);
    // De kaart van dat pistool staat wel in het verzamelmenu.
    expect(verzameling.heeft('pistool', 'zeldzaam')).toBe(true);
    s.startNacht();
    t.stap(2);
    expect(vondsten.length).toBe(1);
    expect(vondsten[0].eten).toBe(1);
    expect(vondsten[0].kogels).toBe(7);
    expect(vondsten[0].lappen).toBe(1);
    expect(vondsten[0].voorwerpen).toEqual([{ naam: 'pistool', zeld: 'zeldzaam' }]);
    // Het bord bovenin staat er (het spel loopt door).
    expect((t.hud as Ding).dagVondstBord).toBeTruthy();
    // De volgende nacht zonder vondsten: geen overzicht.
    t.dag(5);
    s.startNacht();
    t.stap(2);
    expect(vondsten.length).toBe(1);
  });
});

describe('opslaan', () => {
  test('de zeldzaamheid van zijn spullen, zijn lantaarn en de lichamen blijven bewaard; een ouder spel laadt gewoon', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(instellingen.held.bijlOpDag);
    loot(t);
    loot(t, (x) => {
      x.bijl = true;
      x.bijlZeld = 'episch';
    });
    expect(s.rustUit({ naam: 'bijl', zeld: 'episch' })).toBe(true);
    s.held.zeld.pistool = 'zeldzaam';
    s.held.zetLantaarn('ongewoon');
    // Sinds 0.41.0: een sniper, hardloopschoenen, en de kist (met de oude bijl).
    s.held.zetVak('vuurwapen', { naam: 'sniper', zeld: 'zeldzaam' });
    s.held.zetVak('schoenen', { naam: 'schoenen', zeld: 'episch' });
    s.lichamen.leg(s.vuur.x + 200, s.vuur.y - 200, 0, 'loper', 3, 0, 0);
    const lb = s.lichamen.lijst.at(-1);
    lb.doorzocht = true;
    lb.lantaarn = 'legendarisch';
    lb.pistool = true;
    lb.pistoolZeld = 'ongewoon';
    const tekst = JSON.stringify(s.maakOpslag());
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    const s2 = t2.binnen;
    expect(s2.held.zeld.bijl).toBe('episch');
    expect(s2.held.zeld.pistool).toBe('zeldzaam');
    expect(s2.held.lantaarn).toBe('ongewoon');
    expect(s2.lantaarnGehad).toBe(s.lantaarnGehad);
    expect(s2.held.vuurwapenNaam).toBe('sniper');
    expect(s2.held.uit.schoenen).toBe('episch');
    expect(s2.kist.voorwerpen).toEqual([{ naam: 'bijl', zeld: 'gewoon' }]);
    const terug = s2.lichamen.lijst.find((x: Ding) => x.actief !== false && x.lantaarn === 'legendarisch');
    expect(terug).toBeTruthy();
    expect(terug.pistoolZeld).toBe('ongewoon');
    // Een spel van vóór 0.30.0 (zonder deze velden): alles gewoon, geen lantaarn.
    const oud = JSON.parse(tekst);
    delete oud.held.zeld;
    delete oud.held.lantaarn;
    delete oud.lantaarnGehad;
    delete oud.held.vuurwapen;
    delete oud.held.uit;
    delete oud.kist;
    for (const x of oud.lichamen) {
      delete x.bijlZeld;
      delete x.pistoolZeld;
      delete x.lantaarn;
    }
    const oudTekst = JSON.stringify(oud);
    const t3 = await startSpel(oudTekst);
    (t3.hud as Ding).verderSpelen(ontleed(oudTekst).data);
    t3.stap(3);
    const s3 = t3.binnen;
    expect(s3.held.zeld.bijl).toBe('gewoon');
    expect(s3.held.lantaarn).toBe(null);
    expect(s3.lantaarnGehad).toBe(false);
    expect(s3.held.vuurwapenNaam).toBe('pistool');
    expect(s3.held.uit.schoenen).toBe(null);
    expect(s3.kist.voorwerpen).toEqual([]);
    expect(s3.lichamen.lijst.every((x: Ding) => x.lantaarn === null)).toBe(true);
  });
});
