// De tutorial (0.45.0, K22; extra nachtopdracht deel A): korte uitleg van de basis van de eerste dagen, stap voor stap,
// op het moment dat het nodig is. Een stap is klaar zodra de speler het gedaan heeft; wat al gedaan is, valt weg; een
// stap die niet kan, wacht. Aan het eind: "Je bent op jezelf aangewezen. Succes!". Aan en uit op het pauzebord,
// onthouden op het toestel en in het opgeslagen spel.
import { describe, test, expect } from 'vitest';
import {
  EINDE_NACHT,
  GEDULD_SECONDEN,
  LOOP_AFSTAND,
  TUTORIAL_STAPPEN,
  Tutorial,
  VERTEL_SECONDEN,
  type TutorialKijk,
  type TutorialStapId,
} from '../src/systemen/tutorial';
import { ontleed } from '../src/systemen/bewaren';
import { teksten as nl } from '../src/teksten/nl';
import { teksten as en } from '../src/teksten/en';
import { startSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Wat er in het spel is: zonder iets erbij de eerste nacht, met niets gedaan. */
function kijk(over: Partial<TutorialKijk> = {}): TutorialKijk {
  return {
    fase: 'nacht',
    nacht: 1,
    avond: false,
    gelopen: 0,
    gelooted: 0,
    lichamen: 0,
    bijl: false,
    bijlInHand: false,
    draagtHout: false,
    stammen: 0,
    opslag: 'geen',
    houtInVuur: 0,
    vuurVol: true,
    tent: false,
    wachtenden: 0,
    inKamp: 0,
    hut: 'geen',
    hutBijl: false,
    houthakkers: 0,
    etenGelegd: 0,
    uitrusting: false,
    muur: false,
    poort: false,
    fakkel: false,
    nachtGebouwd: false,
    ...over,
  };
}

/** `seconden` lang bijwerken, vier keer per seconde (zoals het spel). */
function speel(t: Tutorial, k: TutorialKijk, seconden: number, zichtbaar = true): void {
  for (let i = 0; i < Math.round(seconden * 4); i++) t.werkBij(k, 0.25, zichtbaar);
}

/**
 * De titel weg, zoals na het vervagen. (In de test lopen tweens op de echte klok, niet op de beelden van de test: de
 * titel zou blijven staan, en zolang de titel er staat, wacht de melding van de tutorial.)
 */
function zonderTitel(h: Ding): void {
  h.tweens.killTweensOf([h.titel, h.ondertitel]);
  h.titel.setAlpha(0);
  h.ondertitel.setAlpha(0);
}

const ALLES = TUTORIAL_STAPPEN.map((s) => s.id).filter((id) => id !== 'klaar');
const tot = (laatste: TutorialStapId): TutorialStapId[] => ALLES.slice(0, ALLES.indexOf(laatste) + 1);

describe('de stappen van de tutorial (spelregels)', () => {
  test('nacht 1: eerst het vuur, dan lopen (klaar na een stukje lopen); verder niets in het donker', () => {
    const t = new Tutorial();
    t.start();
    speel(t, kijk(), 1);
    expect(t.nu).toEqual({ id: 'vuur', doel: 'vuur' });
    speel(t, kijk(), VERTEL_SECONDEN);
    expect(t.nu).toEqual({ id: 'lopen', doel: 'duim' });
    speel(t, kijk({ gelopen: LOOP_AFSTAND - 20 }), 2);
    expect(t.nu?.id).toBe('lopen');
    speel(t, kijk({ gelopen: LOOP_AFSTAND + 1 }), 1);
    expect(t.isGedaan('lopen')).toBe(true);
    expect(t.nu).toBeNull();
  });

  test('de tijd van een uitlegstap loopt niet zolang de melding niet te zien is', () => {
    const t = new Tutorial();
    t.start();
    speel(t, kijk(), 30, false);
    expect(t.nu?.id).toBe('vuur');
    speel(t, kijk(), VERTEL_SECONDEN);
    expect(t.nu?.id).toBe('lopen');
  });

  test('dag 1: looten, de bijl vastpakken, hakken en hout oppakken, de opslag, hout erheen, hout in het vuur', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: ['vuur', 'lopen'] });
    const dag = (o: Partial<TutorialKijk>) => kijk({ fase: 'dag', nacht: 1, ...o });
    // Geen lichamen: dan wacht het looten (anders een melding die je niet kunt doen).
    speel(t, dag({}), 2);
    expect(t.nu).toBeNull();
    speel(t, dag({ lichamen: 3 }), 1);
    expect(t.nu).toEqual({ id: 'looten', doel: 'lichaam' });
    // De hakbijl gevonden, maar hij houdt het pistool vast: de pijl wijst naar het wapenvakje.
    const bijl = { lichamen: 2, gelooted: 1, bijl: true };
    speel(t, dag(bijl), 1);
    expect(t.nu).toEqual({ id: 'hakken', doel: 'vakje' });
    speel(t, dag({ ...bijl, bijlInHand: true }), 1);
    expect(t.nu).toEqual({ id: 'hakken', doel: 'boom' });
    speel(t, dag({ ...bijl, bijlInHand: true, stammen: 3 }), 1);
    expect(t.nu).toEqual({ id: 'hakken', doel: 'stam' });
    const hout = { ...bijl, bijlInHand: true, stammen: 2, draagtHout: true };
    speel(t, dag(hout), 1);
    expect(t.nu).toEqual({ id: 'opslag', doel: 'bouwknop' });
    speel(t, dag({ ...hout, opslag: 'plan' }), 1);
    expect(t.nu).toEqual({ id: 'opslagHout', doel: 'opslag' });
    // Het vuur is heel: dan komt het hout-in-het-vuur een andere keer.
    speel(t, dag({ ...hout, opslag: 'af' }), 1);
    expect(t.nu).toBeNull();
    speel(t, dag({ ...hout, opslag: 'af', vuurVol: false }), 1);
    expect(t.nu).toEqual({ id: 'vuurHout', doel: 'vuur' });
    speel(t, dag({ ...hout, opslag: 'af', vuurVol: false, houtInVuur: 1 }), 1);
    expect(t.isGedaan('vuurHout')).toBe(true);
    // Dag 2 komt pas op dag 2.
    expect(t.nu).toBeNull();
  });

  test('wat de speler al gedaan heeft, valt weg', () => {
    const t = new Tutorial();
    t.start();
    const k = { fase: 'dag' as const, nacht: 2, bijl: true, bijlInHand: true, opslag: 'af' as const, tent: true };
    // (Overdag kan "het vuur" niet: eerst lopen.)
    speel(t, kijk(k), 1);
    expect(t.nu?.id).toBe('lopen');
    speel(t, kijk({ ...k, gelopen: 500 }), 1);
    expect(t.nu).toEqual({ id: 'proviand', doel: 'proviand' });
    for (const id of ['looten', 'hakken', 'opslag', 'opslagHout'] as const) expect(t.isGedaan(id)).toBe(true);
    // Het vuur (alleen 's nachts) en hout in het vuur (het vuur is heel) zijn niet gedaan: die komen later nog.
    expect(t.isGedaan('vuur')).toBe(false);
    expect(t.isGedaan('vuurHout')).toBe(false);
  });

  test('dag 2: de proviand en de kist vertellen iets en gaan vanzelf door; de kist is meteen klaar als je het bord opende', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: tot('vuurHout') });
    const k = kijk({ fase: 'dag', nacht: 2, bijl: true, opslag: 'af' });
    speel(t, k, 1);
    expect(t.nu?.id).toBe('proviand');
    speel(t, { ...k, etenGelegd: 1 }, 1);
    expect(t.nu).toEqual({ id: 'kist', doel: 'kist' });
    speel(t, { ...k, etenGelegd: 1, uitrusting: true }, 1);
    expect(t.nu).toEqual({ id: 'tent', doel: 'bouwknop' });
  });

  test('een stap die nog niet kan, wacht: zonder overlevenden komt op dag 3 eerst de muur', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: tot('tent') });
    speel(t, kijk({ fase: 'dag', nacht: 3, bijl: true, tent: true }), 1);
    expect(t.nu).toEqual({ id: 'muur', doel: 'bouwknop' });
    speel(t, kijk({ fase: 'dag', nacht: 3, bijl: true, tent: true, muur: true }), 1);
    expect(t.nu?.id).toBe('poort');
  });

  test('een stap die lang blijft staan, schuift op; de volgende dag komt hij terug', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: tot('kist') });
    const k3 = kijk({ fase: 'dag', nacht: 3, bijl: true });
    speel(t, k3, 1);
    expect(t.nu?.id).toBe('tent');
    speel(t, k3, GEDULD_SECONDEN + 1);
    expect(t.nu?.id).toBe('muur');
    expect(t.isGedaan('tent')).toBe(false);
    speel(t, kijk({ fase: 'nacht', nacht: 3 }), 1);
    speel(t, kijk({ fase: 'dag', nacht: 4, bijl: true }), 1);
    expect(t.nu?.id).toBe('tent');
  });

  test('overlevenden: aannemen, dan de houthakkershut, dan een houthakker met een bijl in de hut', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: ALLES.filter((id) => !['aannemen', 'hut', 'houthakker'].includes(id)) });
    const k = { fase: 'dag' as const, nacht: 4, bijl: true, tent: true };
    speel(t, kijk({ ...k, wachtenden: 2 }), 1);
    expect(t.nu).toEqual({ id: 'aannemen', doel: 'wachtende' });
    speel(t, kijk({ ...k, wachtenden: 1, inKamp: 1 }), 1);
    expect(t.nu).toEqual({ id: 'hut', doel: 'bouwknop' });
    speel(t, kijk({ ...k, wachtenden: 1, inKamp: 1, hut: 'af' }), 1);
    expect(t.nu).toEqual({ id: 'houthakker', doel: 'hut' });
    // Iemand aangesteld, maar nog geen bijl in de hut: nog niet klaar.
    speel(t, kijk({ ...k, wachtenden: 1, inKamp: 1, hut: 'af', houthakkers: 1 }), 1);
    expect(t.nu?.id).toBe('houthakker');
    speel(t, kijk({ ...k, wachtenden: 1, inKamp: 1, hut: 'af', houthakkers: 1, hutBijl: true }), 1);
    expect(t.nu?.id).toBe('klaar');
  });

  test('het einde komt pas als alles gedaan is, of na nacht EINDE_NACHT; daarna staat de tutorial uit', () => {
    const t = new Tutorial();
    t.laad({ aan: true, gedaan: ALLES.filter((id) => id !== 'houthakker') });
    speel(t, kijk({ fase: 'dag', nacht: 5 }), 2);
    expect(t.nu).toBeNull();
    speel(t, kijk({ fase: 'dag', nacht: EINDE_NACHT }), 1);
    expect(t.nu?.id).toBe('klaar');
    speel(t, kijk({ fase: 'dag', nacht: EINDE_NACHT }), VERTEL_SECONDEN);
    expect(t.klaar).toBe(true);
    expect(t.aan).toBe(false);
    expect(t.nu).toBeNull();
  });

  test('bewaren en laden; een ouder spel (zonder tutorial) heeft hem uit; onbekende stappen tellen niet', () => {
    const t = new Tutorial();
    t.start();
    speel(t, kijk(), VERTEL_SECONDEN);
    const b = t.bewaar();
    expect(b).toEqual({ aan: true, gedaan: ['vuur'] });
    const t2 = new Tutorial();
    t2.laad(JSON.parse(JSON.stringify(b)));
    expect(t2.aan).toBe(true);
    expect(t2.isGedaan('vuur')).toBe(true);
    t2.laad(undefined);
    expect(t2.aan).toBe(false);
    expect(t2.bewaar().gedaan).toEqual([]);
    t2.laad({ aan: true, gedaan: ['iets-anders', 'lopen'] });
    expect(t2.bewaar().gedaan).toEqual(['lopen']);
    t2.laad({ aan: true, gedaan: [...ALLES, 'klaar'] });
    expect(t2.klaar).toBe(true);
    expect(t2.aan).toBe(false);
  });

  test('overslaan (testmenu): de stap die er staat is klaar', () => {
    const t = new Tutorial();
    t.start();
    speel(t, kijk(), 1);
    t.slaOver();
    expect(t.isGedaan('vuur')).toBe(true);
    speel(t, kijk(), 1);
    expect(t.nu?.id).toBe('lopen');
  });
});

describe('de teksten', () => {
  test('elke stap heeft een korte tekst in beide talen: hooguit 3 regels van 40 tekens', () => {
    for (const s of TUTORIAL_STAPPEN) {
      expect(nl.tutorial[s.id]).toBeTruthy();
      expect(en.tutorial[s.id]).toBeTruthy();
    }
    for (const taal of [nl, en]) {
      for (const [sleutel, tekst] of Object.entries(taal.tutorial)) {
        const regels = tekst.split('\n');
        expect(regels.length, sleutel).toBeLessThanOrEqual(3);
        for (const r of regels) expect(r.length, `${sleutel}: ${r}`).toBeLessThanOrEqual(40);
      }
    }
    // De eerste en de laatste melding zoals gevraagd.
    expect(nl.tutorial.vuur).toBe('Zombies komen op je vuur af.\nHoud het vuur brandend.');
    expect(nl.tutorial.klaar).toBe('Je bent op jezelf aangewezen.\nSucces!');
  });

  test('de verborgen regels (heuvels, bos, licht als lokaas, slimme zombies) worden niet uitgelegd', () => {
    const alles = Object.values(nl.tutorial).join(' ').toLowerCase();
    for (const woord of ['heuvel', 'lokaas', 'lokt', 'slim', 'sluip', 'verstop']) expect(alles).not.toContain(woord);
  });
});

describe('de tutorial in het spel', () => {
  test('een nieuw spel: de tutorial begint bij het vuur, met een melding bovenin en een pijl', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    const h = t.hud as Ding;
    expect(s.tutorial.aan).toBe(true);
    // Zolang de titel er staat, wacht de melding.
    t.stap(60);
    expect(h.tutBord.visible).toBe(false);
    zonderTitel(h);
    t.stap(30);
    expect(s.tutorial.nu).toEqual({ id: 'vuur', doel: 'vuur' });
    expect(h.tutBord.visible).toBe(true);
    expect(h.tutTekst.text).toBe(nl.tutorial.vuur);
    expect(h.tutPijl.visible).toBe(true);
    // Een gewone melding staat eronder, niet erover.
    h.toonMelding('iets');
    expect(h.melding.y).toBeGreaterThan(h.tutBord.y + h.tutHoogte / 2);
    // Het spel staat nooit stil voor de tutorial.
    expect(t.game.scene.isPaused('spel')).toBe(false);
  });

  test('lopen telt; dag 1 met de hakbijl: eerst het wapenvakje (een tik pakt de bijl), dan hakken; dan de opslag', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    const h = t.hud as Ding;
    zonderTitel(h);
    t.stap(60 * VERTEL_SECONDEN + 30);
    expect(s.tutorial.nu?.id).toBe('lopen');
    expect(h.tutDuim.visible).toBe(true);
    for (let i = 0; i < 60; i++) {
      s.held.x += 5;
      t.stap(1);
    }
    t.stap(30);
    expect(s.tutorial.isGedaan('lopen')).toBe(true);
    t.dag(1);
    s.geefBijl();
    t.stap(30);
    expect(s.tutorial.nu).toEqual({ id: 'hakken', doel: 'vakje' });
    expect(h.tutTekst.text).toBe(nl.tutorial.hakkenVakje);
    expect(h.tutRing.visible).toBe(true);
    // Een korte tik op het vakje pakt nu de nieuwe hakbijl (eerst het mes).
    expect(s.held.wisselTerug()).toBe(true);
    expect(s.held.gekozen).toBe('bijl');
    t.stap(30);
    expect(s.tutorial.nu?.id).toBe('hakken');
    expect(['boom', 'stam']).toContain(s.tutorial.nu?.doel);
    expect(h.tutTekst.text).toBe(nl.tutorial.hakken);
    expect(s.tutorialDoel).not.toBeNull();
    // Hout in zijn handen: de opslag, met een gloed om Bouwen en op het bouwbord om het tabblad en de knop.
    s.held.draagt = 1;
    t.stap(30);
    expect(s.tutorial.nu).toEqual({ id: 'opslag', doel: 'bouwknop' });
    expect(h.tutRing.visible).toBe(true);
    h.bouwGroep = 'wonen';
    h.openBouwBord();
    expect(h.tutBouwGloed).not.toBeNull();
    h.bouwGroep = 'werk';
    h.openBouwBord();
    expect(h.tutBouwGloed).not.toBeNull();
    // Achter een bord geen pijl.
    t.stap(2);
    expect(h.tutPijl.visible).toBe(false);
    h.sluitBouwBord();
  });

  test('opslaan en laden: de tutorial gaat mee; een ouder spel zonder tutorial laadt gewoon, met de tutorial uit', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    t.stap(60 * 6);
    s.tutorialVolgende();
    t.stap(10);
    const opslag = s.maakOpslag();
    expect(opslag.tutorial).toEqual({ aan: true, gedaan: ['vuur'] });
    const tekst = JSON.stringify(opslag);
    const t2 = await startSpel(tekst);
    (t2.hud as Ding).verderSpelen(ontleed(tekst).data);
    t2.stap(3);
    expect(t2.binnen.tutorial.aan).toBe(true);
    expect(t2.binnen.tutorial.isGedaan('vuur')).toBe(true);
    // Een ouder spel.
    const oud = s.maakOpslag();
    delete oud.tutorial;
    const oudeTekst = JSON.stringify(oud);
    const t3 = await startSpel(oudeTekst);
    (t3.hud as Ding).verderSpelen(ontleed(oudeTekst).data);
    t3.stap(60);
    expect(t3.binnen.tutorial.aan).toBe(false);
    expect(t3.binnen.nacht).toBe(1);
    expect((t3.hud as Ding).tutBord.visible).toBe(false);
  });

  test('het toestel onthoudt het: uitgezet (of helemaal klaar) = ook bij een nieuw spel geen tutorial', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    s.zetTutorial(false);
    expect(window.localStorage.getItem('laatste-kamp.tutorial')).toBe('uit');
    expect(s.tutorial.aan).toBe(false);
    s.opnieuw();
    expect(s.tutorial.aan).toBe(false);
    // Weer aan: vanaf het begin.
    s.zetTutorial(true);
    expect(window.localStorage.getItem('laatste-kamp.tutorial')).toBeNull();
    expect(s.tutorial.aan).toBe(true);
    // Helemaal klaar: ook onthouden.
    for (let i = 0; i < TUTORIAL_STAPPEN.length + 2 && s.tutorial.aan; i++) s.tutorialVolgende();
    expect(s.tutorial.klaar).toBe(true);
    expect(window.localStorage.getItem('laatste-kamp.tutorial')).toBe('klaar');
    const t2 = await startSpel();
    expect(t2.binnen.tutorial.aan).toBe(false);
    window.localStorage.removeItem('laatste-kamp.tutorial');
  });

  test('een nieuw spel na game over: de tutorial gaat verder waar hij was (wat je al deed, komt niet terug)', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    s.tutorialVolgende();
    s.tutorialVolgende();
    expect(s.tutorial.isGedaan('vuur')).toBe(true);
    expect(s.tutorial.isGedaan('lopen')).toBe(true);
    s.opnieuw();
    t.stap(30);
    expect(s.tutorial.aan).toBe(true);
    expect(s.tutorial.isGedaan('vuur')).toBe(true);
    expect(s.tutorial.isGedaan('lopen')).toBe(true);
    expect(s.tutorial.nu).toBeNull();
    // De volgende dag gaat hij gewoon verder (looten).
    t.dag(1);
    s.lichamenNeerleggen(3);
    t.stap(30);
    expect(s.tutorial.nu?.id).toBe('looten');
  });

  test('pauzebord: de knop zegt of de tutorial aan of uit staat, en zet hem om', async () => {
    window.localStorage.removeItem('laatste-kamp.tutorial');
    const t = await startSpel();
    const s = t.binnen;
    const h = t.hud as Ding;
    h.pauzeer();
    expect(h.tutKnopTekst.text).toBe(nl.tutorial.knopAan);
    const knop = h.tutKnopTekst.parentContainer;
    knop.emit('pointerdown');
    knop.emit('pointerup');
    expect(s.tutorial.aan).toBe(false);
    expect(h.tutKnopTekst.text).toBe(nl.tutorial.knopUit);
    knop.emit('pointerdown');
    knop.emit('pointerup');
    expect(s.tutorial.aan).toBe(true);
    expect(h.tutKnopTekst.text).toBe(nl.tutorial.knopAan);
    h.hervat();
    window.localStorage.removeItem('laatste-kamp.tutorial');
  });
});
