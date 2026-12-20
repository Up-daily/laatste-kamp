// Deel A van versie 0.33.0: de pijltjes-schakelaar in het testmenu, een wachter ziet niets onder boomkruinen, een
// houten muur van steen maken ("Maak van steen") en een tent ombouwen tot houten hut (of direct een hut bouwen).
import { describe, expect, it } from 'vitest';
import { alsLoper, startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { gezien } from '../src/systemen/uitkijk';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Een houten muur (meteen af), links van het vuur. */
function houtenMuur(t: TestSpel): Ding[] {
  const b = t.binnen.bouw;
  const v = t.binnen.vuur;
  b.directBouwen = true;
  const spoor = [];
  for (let y = -100; y <= 100; y += 8) spoor.push({ x: v.x - 220, y: v.y + y });
  const stukken = b.plaatsMuren(b.muurUitSpoor(spoor, 0));
  b.directBouwen = false;
  expect(stukken.length).toBeGreaterThan(1);
  expect(stukken.every((x: Ding) => x.af && !x.stenen)).toBe(true);
  return stukken;
}

/** Een tent (meteen af) op ongeveer (vuur + dx, vuur + dy). */
function tent(t: TestSpel, dx: number, dy: number): Ding {
  const s = t.binnen;
  const voor = s.tenten.lijst.length;
  s.bouw.directBouwen = true;
  const plek = s.bouw.beginPlekGebouw('tent', { x: s.vuur.x + dx, y: s.vuur.y + dy });
  s.bouw.plaatsTent(plek.gx, plek.gy);
  s.bouw.directBouwen = false;
  expect(s.tenten.lijst.length).toBe(voor + 1);
  return s.tenten.lijst.at(-1);
}

/** Wat door de lucht vliegt, is een Phaser-tween op de echte klok: even echt wachten. */
async function vliegKlaar(t: TestSpel) {
  for (let i = 0; i < 4; i++) {
    await new Promise((klaar) => setTimeout(klaar, 120));
    t.stap(2);
  }
}

/** Opslaan en in een nieuw spel weer laden. Geeft het nieuwe spel. */
async function opnieuw(t: TestSpel): Promise<TestSpel> {
  const voor = t.binnen.maakOpslag() as Opgeslagen;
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

describe('Pijltjes: alle zombies of alleen gemeld (testmenu)', () => {
  it('begint zoals in de instellingen; "alleen gemeld" toont geen pijltje naar een zombie die niemand meldde', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const hud = t.hud as Ding;
    expect(hud.pijltjesAlleenGemeld).toBe(instellingen.pijltjes.alleenGemeld);
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    const z = s.zombies.lijst.filter((x: Ding) => x.actief).at(-1);
    // Ver buiten beeld, stil.
    z.x = s.held.x + 900;
    z.y = s.held.y;
    z.snelheid = 0;
    expect(z.gemeld).toBeFalsy();
    const zichtbaar = () => hud.pijltjes.filter((p: Ding) => p.visible).length;
    hud.pijltjesAlleenGemeld = false;
    t.stap(3);
    expect(zichtbaar()).toBe(1);
    hud.pijltjesAlleenGemeld = true;
    t.stap(3);
    expect(zichtbaar()).toBe(0);
    // Gemeld (een wachter met radio): dan wel een (groene) pijl.
    z.gemeld = true;
    t.stap(3);
    expect(hud.meldPijlen.filter((p: Ding) => p.visible).length).toBe(1);
  });
});

describe('Een wachter ziet niets in het bos', () => {
  it('onder een boomkruin is een zombie verstopt, ook in het licht en binnen zijn zicht', () => {
    const kijkers = [{ x: 0, y: 0, zicht: 400 }];
    const lichten = [{ x: 100, y: 0, straal: 200 }];
    expect(gezien(100, 0, kijkers, lichten)).toBe(true);
    expect(gezien(100, 0, kijkers, lichten, () => false)).toBe(true);
    expect(gezien(100, 0, kijkers, lichten, () => true)).toBe(false);
  });

  it('in het spel: de wachter vraagt het bos of een zombie onder een kruin staat', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    s.overlevendenErbij();
    const ov = s.overlevenden;
    const o = ov.lijst.find((x: Ding) => x.stand !== 'wacht');
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('uitkijktoren', { x: s.vuur.x, y: s.vuur.y - 190 });
    const toren = s.bouw.plaatsGebouw('uitkijktoren', plek.gx, plek.gy);
    s.bouw.directBouwen = false;
    ov.stelAan(o, toren);
    s.startNacht();
    for (let i = 0; i < 60 * 20 && !o.inToren; i++) t.stap(1);
    expect(o.inToren).toBe(true);
    o.radio = true;
    s.zombieSchade = false;
    s.zombies.ruimOp();
    s.extraZombies(1, true);
    // (Een loper: een renner zou de held al doodschieten voor de wachter hem ziet.)
    const z = alsLoper(s, s.zombies.lijst.filter((x: Ding) => x.actief).at(-1));
    z.x = s.vuur.x + s.vuurLichtStraal() * 0.5;
    z.y = s.vuur.y;
    z.snelheid = 0;
    // Alsof daar een boom staat: niet gemeld.
    const echt = s.bos.onderKruin;
    s.bos.onderKruin = () => true;
    t.stap(40);
    expect(z.gemeld).toBeFalsy();
    // Geen boom: wel gemeld.
    s.bos.onderKruin = echt;
    t.stap(40);
    expect(z.gemeld).toBe(true);
  });

  it('het bos zelf: midden onder een boom is "onder een kruin", ver ervandaan niet', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const boom = s.bos.bomen.find((b: Ding) => b.staat === 'staat');
    expect(s.bos.onderKruin(boom.x, boom.y)).toBe(true);
    expect(s.bos.onderKruin(s.vuur.x, s.vuur.y)).toBe(false);
  });
});

describe('Maak van steen: een houten muur wordt een stenen muur', () => {
  it('over de hele muur komt een tekening; het hout blijft staan tot de steen er ligt; de held brengt de steen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const stukken = houtenMuur(t);
    const st = stukken[0];
    expect(b.kanOmbouwen(st)).toBe(true);
    const leven = st.leven;
    expect(b.maakVanSteen(st)).toBe(stukken.length);
    for (const x of stukken) {
      // Nog steeds een houten stuk dat af is (het houdt iedereen tegen), met een tekening erover.
      expect(x.af).toBe(true);
      expect(x.stenen).toBeFalsy();
      expect(x.ombouw.nodig).toBe(instellingen.steen.ombouwSteen);
      expect(b.steenTekort(x)).toBe(instellingen.steen.ombouwSteen);
      expect(x.plan.visible).toBe(true);
      expect(b.kanOmbouwen(x)).toBe(false);
    }
    expect(b.steenNodig).toBe(true);
    // Geen hout of lap nodig: die zitten er al in.
    expect(b.nodigBij(st, 200, 'hout')).toBe(null);
    expect(b.nodigBij(st, 200, 'lappen')).toBe(null);
    expect(b.nodigBij(st, 200, 'steen')).not.toBe(null);
    // De held brengt steen die hij draagt.
    const h = s.held;
    h.steen = instellingen.steen.ombouwSteen;
    h.x = st.x + instellingen.muur.dikte / 2 + 10;
    h.y = st.y;
    for (let i = 0; i < 60 * 12 && h.steen > 0; i++) t.stap(1);
    await vliegKlaar(t);
    expect(h.steen).toBe(0);
    const klaar = stukken.find((x: Ding) => x.stenen);
    expect(klaar).toBeTruthy();
    expect(klaar.ombouw).toBeUndefined();
    expect(klaar.af).toBe(true);
    expect(klaar.max).toBe(instellingen.steen.muurLeven);
    expect(klaar.leven).toBe(Math.min(klaar.max, leven + (instellingen.steen.muurLeven - instellingen.muur.leven)));
    expect(klaar.echt.texture.key).toBe('vormen-steenmuur');
    expect(klaar.plan.visible).toBe(false);
  });

  it('een bouwer brengt de steen uit de opslag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(4);
    s.overlevendenErbij();
    const ov = s.overlevenden;
    const [o] = ov.lijst.filter((x: Ding) => x.stand !== 'wacht');
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('opslag', { x: s.vuur.x - 300, y: s.vuur.y + 220 });
    s.bouw.plaatsOpslag(plek.gx, plek.gy, 0, 'opslag');
    s.bouw.directBouwen = false;
    s.steenErbij(40);
    const wp = s.bouw.testGebouw('werkplaats', { x: s.vuur.x - 340, y: s.vuur.y - 220 });
    ov.stelAan(o, wp, true);
    const stukken = houtenMuur(t);
    s.bouw.maakVanSteen(stukken[0]);
    for (let i = 0; i < 60 * 240 && !stukken.every((x: Ding) => x.stenen); i++) t.stap(1);
    expect(stukken.every((x: Ding) => x.stenen && x.af && !x.ombouw)).toBe(true);
    expect(s.bouw.steenInOpslag).toBe(40 - stukken.length * instellingen.steen.ombouwSteen);
  });

  it('met "Direct bouwen" meteen van steen (gratis); weghalen haalt alleen de tekening weg (de steen komt terug)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const [eerste] = houtenMuur(t);
    b.directBouwen = true;
    b.maakVanSteen(eerste);
    b.directBouwen = false;
    expect(eerste.stenen).toBe(true);
    expect(eerste.gratis).toBe(true);
    expect(eerste.ombouw).toBeUndefined();
    // Een tweede muur, half van steen, en dan de tekening weer weg.
    const v = s.vuur;
    b.directBouwen = true;
    const spoor = [];
    for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x + 220, y: v.y + y });
    const [tweede] = b.plaatsMuren(b.muurUitSpoor(spoor, 0));
    b.directBouwen = false;
    b.maakVanSteen(tweede);
    b.legSteen(tweede, s.held);
    b.legSteen(tweede, s.held);
    await vliegKlaar(t);
    expect(tweede.ombouw.steen).toBe(2);
    const blokken = () => s.stammen.lijst.filter((x: Ding) => x.steen).length;
    const voor = blokken();
    b.stopOmbouw(tweede);
    expect(tweede.ombouw).toBeUndefined();
    expect(tweede.af).toBe(true);
    expect(tweede.stenen).toBeFalsy();
    expect(tweede.plan.visible).toBe(false);
    expect(blokken()).toBe(voor + 2);
  });

  it('kapot terwijl hij van steen wordt: een lege tekening van een stenen stuk, met de steen die er al lag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const [st] = houtenMuur(t);
    b.maakVanSteen(st);
    b.legSteen(st, s.held);
    b.legSteen(st, s.held);
    b.legSteen(st, s.held);
    await vliegKlaar(t);
    expect(b.raak(st, st.leven)).toBe(true);
    expect(st.af).toBe(false);
    expect(st.ombouw).toBeUndefined();
    expect(st.stenen).toBe(true);
    expect(st.steenNodig).toBe(instellingen.steen.muurSteen);
    expect(st.steen).toBe(3);
    expect(st.nodig).toBe(instellingen.steen.muurHout);
    expect(st.max).toBe(instellingen.steen.muurLeven);
  });

  it('een muur die van steen wordt, wordt bewaard en geladen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const stukken = houtenMuur(t);
    s.bouw.maakVanSteen(stukken[0]);
    s.bouw.legSteen(stukken[0], s.held);
    await vliegKlaar(t);
    const t2 = await opnieuw(t);
    const lijst = t2.binnen.bouw.lijst.filter((x: Ding) => x.soort === 'muur');
    expect(lijst.length).toBe(stukken.length);
    expect(lijst.every((x: Ding) => x.ombouw && x.af && !x.stenen)).toBe(true);
    expect(lijst.reduce((n: number, x: Ding) => n + x.ombouw.steen, 0)).toBe(1);
    expect(lijst[0].plan.visible).toBe(true);
  });
});

describe('Houten hut', () => {
  it('een tent ombouwen: de tent blijft staan tot het hout er ligt, dan wordt hij een hut (wie erin slaapt, blijft)', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const tt = tent(t, 160, 120);
    expect(tt.hut).toBeFalsy();
    const tekening = b.ombouwTent(tt);
    expect(tekening?.soort).toBe('hut');
    expect(tekening.tentOmbouw).toBe(true);
    expect(tekening.nodig).toBe(instellingen.hut.ombouwHout);
    // Nog een keer kan niet; de eigen tent ook niet.
    expect(b.ombouwTent(tt)).toBe(null);
    expect(b.ombouwTent(s.tenten.lijst.find((x: Ding) => x.eigen))).toBe(null);
    expect(s.tenten.lijst.includes(tt)).toBe(true);
    // Het hout erbij.
    while (tekening.hout < tekening.nodig) b.legHout(tekening, s.held);
    await vliegKlaar(t);
    expect(b.lijst.includes(tekening)).toBe(false);
    expect(s.tenten.lijst.includes(tt)).toBe(true);
    expect(tt.hut).toBe(true);
    expect(tt.max).toBe(instellingen.herstel.hutLeven);
    expect(tt.leven).toBe(instellingen.herstel.hutLeven);
    expect(tt.slaapplekken).toBe(instellingen.hut.slaapplekken);
    expect(s.tenten.lijst.filter((x: Ding) => x.hut).length).toBe(1);
  });

  it('direct een hut bouwen via het bouwbord; afbreken geeft de helft van het hout terug', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const voor = s.tenten.lijst.length;
    const plek = b.beginPlekGebouw('hut', { x: s.vuur.x + 180, y: s.vuur.y + 140 });
    const tekening = b.plaatsGebouw('hut', plek.gx, plek.gy);
    expect(tekening?.soort).toBe('hut');
    expect(tekening.nodig).toBe(instellingen.hut.hout);
    while (tekening.hout < tekening.nodig) b.legHout(tekening, s.held);
    await vliegKlaar(t);
    expect(s.tenten.lijst.length).toBe(voor + 1);
    const hut = s.tenten.lijst.at(-1);
    expect(hut.hut).toBe(true);
    expect(hut.slaapplekken).toBe(instellingen.hut.slaapplekken);
    expect(hut.max).toBe(instellingen.herstel.hutLeven);
    // Afbreken: de helft van het hout, als stammen op de grond.
    const stammen = () => s.stammen.lijst.filter((x: Ding) => !x.steen).length;
    const was = stammen();
    s.tentAfbreken(hut);
    expect(s.tenten.lijst.includes(hut)).toBe(false);
    expect(stammen()).toBe(was + Math.floor((instellingen.hut.hout * instellingen.bouwen.afbreekTerug) / instellingen.dragen.houtPerStam));
  });

  it('een tent afbreken waar een hut over getekend staat: de tekening gaat mee', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const tt = tent(t, 160, 120);
    const tekening = s.bouw.ombouwTent(tt);
    s.tentAfbreken(tt);
    expect(s.bouw.lijst.includes(tekening)).toBe(false);
  });

  it('hutten en een hut-tekening over een tent worden bewaard en geladen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const b = s.bouw;
    const eerste = tent(t, 160, 120);
    b.directBouwen = true;
    b.ombouwTent(eerste);
    b.directBouwen = false;
    expect(eerste.hut).toBe(true);
    const tweede = tent(t, -160, 160);
    const tekening = b.ombouwTent(tweede);
    b.legHout(tekening, s.held);
    await vliegKlaar(t);
    const t2 = await opnieuw(t);
    const s2 = t2.binnen;
    expect(s2.tenten.lijst.filter((x: Ding) => x.hut).length).toBe(1);
    const t2tekening = s2.bouw.lijst.find((x: Ding) => x.tentOmbouw);
    expect(t2tekening?.hout).toBe(instellingen.dragen.houtPerStam);
    // Afmaken na het laden: de tweede tent wordt ook een hut.
    while (t2tekening.hout < t2tekening.nodig) s2.bouw.legHout(t2tekening, s2.held);
    await vliegKlaar(t2);
    expect(s2.tenten.lijst.filter((x: Ding) => x.hut).length).toBe(2);
    expect(s2.tenten.lijst.length).toBe(s.tenten.lijst.length);
  });
});
