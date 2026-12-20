// Steen (0.26.0, deel D, stap K20): rotsen hakken met de hakbijl, blokken steen dragen en in de opslag leggen,
// stenen muren bouwen (de held en bouwers), "Geef 30 steen", en alles bewaard.
import { describe, expect, it } from 'vitest';
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';
import { ontleed, type Opgeslagen } from '../src/systemen/bewaren';

/** De rots die het dichtst bij het vuur ligt. */
function rotsBijVuur(t: TestSpel) {
  const s = t.binnen;
  return [...s.rotsen.lijst].sort((a: any, b: any) => Math.hypot(a.x - s.vuur.x, a.y - s.vuur.y) - Math.hypot(b.x - s.vuur.x, b.y - s.vuur.y))[0];
}

/** Een opslag die meteen af is, op (dx, dy) van het vuur. */
function opslag(t: TestSpel, dx: number, dy: number) {
  const b = t.binnen.bouw;
  const direct = b.directBouwen;
  b.directBouwen = true;
  const plek = b.beginPlekGebouw('opslag', { x: t.binnen.vuur.x + dx, y: t.binnen.vuur.y + dy });
  const o = b.plaatsOpslag(plek.gx, plek.gy, 0, 'opslag');
  b.directBouwen = direct;
  expect(o?.af).toBe(true);
  return o;
}

/** Een stenen muur (tekening), links van het vuur. */
function stenenMuur(t: TestSpel) {
  const b = t.binnen.bouw;
  const v = t.binnen.vuur;
  b.steenModus = true;
  const spoor = [];
  for (let y = -40; y <= 40; y += 8) spoor.push({ x: v.x - 220, y: v.y + y });
  const stukken = b.plaatsMuren(b.muurUitSpoor(spoor, 0));
  b.steenModus = false;
  expect(stukken.length).toBeGreaterThan(0);
  return stukken;
}

/** Wat door de lucht vliegt (een stam, een blok) is een Phaser-tween, en die lopen op de echte klok: even echt wachten. */
async function vliegKlaar(t: TestSpel) {
  for (let i = 0; i < 4; i++) {
    await new Promise((klaar) => setTimeout(klaar, 120));
    t.stap(2);
  }
}

describe('Steen', () => {
  it('met de hakbijl hak je blokken steen uit een rots; de held pakt ze op en legt ze in de opslag', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.geefBijl();
    t.dag(3);
    const h = s.held;
    h.kies('bijl');
    const r = rotsBijVuur(t);
    h.x = r.x + instellingen.steen.rotsStraal + 14;
    h.y = r.y;
    t.stap(60 * 25);
    // Een blok valt op een willekeurige plek rond de rots (sinds 0.26.0). Ligt er geen binnen zijn bereik, dan loopt hij
    // naar een blok toe, zoals een speler doet (sinds 0.36.0; zonder dit was de test soms rood door toeval).
    if (h.steen < 1) {
      const blok = s.stammen.lijst.find((x: any) => x.steen);
      expect(blok).toBeTruthy();
      const d = Math.hypot(blok.x - r.x, blok.y - r.y) || 1;
      h.x = blok.x + ((blok.x - r.x) / d) * 10;
      h.y = blok.y + ((blok.y - r.y) / d) * 10;
      t.stap(60 * 3);
    }
    expect(h.steen).toBeGreaterThanOrEqual(1);
    expect(h.draagt).toBe(0);
    const o = opslag(t, -250, 150);
    h.x = o.x + 60;
    h.y = o.y;
    t.stap(30);
    h.x = o.x;
    h.y = o.y + 46;
    t.stap(60 * 4);
    expect(s.bouw.steenInOpslag).toBeGreaterThanOrEqual(1);
  });

  it('niemand loopt door een rots', async () => {
    const t = await startSpel();
    const s = t.binnen;
    const r = rotsBijVuur(t);
    s.held.x = r.x + 2;
    s.held.y = r.y + 1;
    t.stap(2);
    expect(Math.hypot(s.held.x - r.x, s.held.y - r.y)).toBeGreaterThanOrEqual(instellingen.steen.rotsStraal);
  });

  it('een stenen muur kost steen, wat hout en een lap, blijft blauw tot alles er is, en is sterker', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const [b] = stenenMuur(t);
    const st = instellingen.steen;
    expect(b.stenen).toBe(true);
    expect(b.steenNodig).toBe(st.muurSteen);
    expect(b.nodig).toBe(st.muurHout);
    expect(b.max).toBe(st.muurLeven);
    expect(b.max).toBeGreaterThan(instellingen.muur.leven);
    const h = s.held;
    for (let i = 0; i < st.muurHout; i++) s.bouw.legHout(b, h);
    for (let i = 0; i < b.lappenNodig; i++) s.bouw.legLap(b, h);
    for (let i = 0; i < st.muurSteen - 1; i++) s.bouw.legSteen(b, h);
    await vliegKlaar(t);
    expect(b.af).toBe(false);
    expect(b.plan.visible).toBe(true);
    s.bouw.legSteen(b, h);
    await vliegKlaar(t);
    expect(b.af).toBe(true);
    expect(b.echt.texture.key).toBe('vormen-steenmuur');
  });

  it('de held brengt steen die hij draagt vanzelf naar een stenen muur', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    const [b] = stenenMuur(t);
    const h = s.held;
    h.steen = 2;
    h.x = b.x + instellingen.muur.dikte / 2 + 10;
    h.y = b.y;
    t.stap(60 * 4);
    expect(b.steen).toBe(2);
    expect(h.steen).toBe(0);
  });

  it('een bouwer maakt een stenen muur af met steen en hout uit de opslag; houthakkers laten steen liggen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(4);
    s.overlevendenErbij();
    const ov = s.overlevenden;
    const [o] = ov.lijst.filter((x: any) => x.stand !== 'wacht');
    opslag(t, -300, 220);
    s.steenErbij(30);
    s.houtErbij(20);
    expect(s.bouw.steenInOpslag).toBe(30);
    const wp = s.bouw.testGebouw('werkplaats', { x: s.vuur.x - 340, y: s.vuur.y - 220 });
    ov.stelAan(o, wp, true);
    const stukken = stenenMuur(t);
    for (const b of stukken) b.lappen = b.lappenNodig;
    for (let i = 0; i < 60 * 180 && !stukken.every((b: any) => b.af); i++) t.stap(1);
    expect(stukken.every((b: any) => b.af)).toBe(true);
    expect(s.bouw.steenInOpslag).toBe(30 - stukken.length * instellingen.steen.muurSteen);
    // Een blok steen op de grond: een houthakker pakt het niet op.
    s.stammen.legSteen(s.vuur.x - 200, s.vuur.y + 300, 1);
    const blok = s.stammen.lijst.at(-1);
    expect(blok.steen).toBe(true);
    expect((s.overlevenden.taken as any).losseStam?.({ x: blok.x, y: blok.y }, false, o) ?? null).not.toBe(blok);
  });

  it('"Geef 30 steen": in de opslag, of zonder opslag zoveel als de held kan dragen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.steenErbij(instellingen.testmenu.extraSteen);
    expect(s.held.steen).toBe(s.ervaring.dragen);
    s.held.steen = 0;
    opslag(t, -250, 150);
    s.steenErbij(instellingen.testmenu.extraSteen);
    expect(s.bouw.steenInOpslag).toBe(instellingen.testmenu.extraSteen);
  });

  it('steen, stenen muren, rotsen en blokken op de grond worden bewaard en geladen', async () => {
    const t = await startSpel();
    const s = t.binnen;
    t.dag(3);
    opslag(t, -250, 150);
    s.steenErbij(12);
    const [b] = stenenMuur(t);
    s.bouw.legSteen(b, s.held);
    s.held.steen = 1;
    s.rotsen.lijst[0].slagen = 3;
    s.stammen.legSteen(s.vuur.x + 100, s.vuur.y + 300, 2);
    t.stap(30);
    const voor = s.maakOpslag() as Opgeslagen;
    const tekst = JSON.stringify(voor);
    const t2 = await startSpel(tekst);
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort !== 'goed') return;
    (t2.hud as any).verderSpelen(gelezen.data);
    const na = t2.binnen.maakOpslag() as Opgeslagen;
    const { tijd: _a, ...v } = voor;
    const { tijd: _b, ...n } = na;
    expect(n).toEqual(v);
    const s2 = t2.binnen;
    expect(s2.bouw.steenInOpslag).toBe(12);
    expect(s2.held.steen).toBe(1);
    expect(s2.rotsen.lijst[0].slagen).toBe(3);
    const muur = s2.bouw.lijst.find((x: any) => x.stenen);
    expect(muur?.steen).toBe(1);
    expect(muur?.echt.texture.key).toBe('vormen-steenmuur');
    expect(s2.stammen.lijst.filter((x: any) => x.steen).length).toBe(2);
  });
});
