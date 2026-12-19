// Opslaan en verder spelen (0.25.0): heen en terug, kapotte of oude opslag, game over.
import { describe, expect, it } from 'vitest';
import { startSpel } from './spel';
import { ontleed, OPSLAG_VERSIE, type Opgeslagen } from '../src/systemen/bewaren';

/** Wat er bewaard is, zonder het tijdstip (dat is bij elke keer bewaren anders). */
function zonderTijd(d: Opgeslagen): Omit<Opgeslagen, 'tijd'> {
  const { tijd: _tijd, ...rest } = d;
  return rest;
}

/** Een kamp op dag 5: overlevenden met taken, muren met schade, omgehakte bomen, stammen, lichamen, voorraden. */
async function grootKamp() {
  const t = await startSpel();
  const s = t.binnen;
  s.geefBijl();
  t.dag(5);
  s.overlevendenErbij();
  s.overlevendenErbij();
  s.bouwTaakgebouwen();
  s.geefPistool();
  s.ommuringRondVuur();
  t.stap(5);
  const mensen = s.overlevenden.lijst.filter((o: any) => o.stand !== 'wacht');
  for (const o of mensen) s.overlevenden.rekruteer?.(o);
  const hut = s.bouw.lijst.find((b: any) => b.soort === 'houthakkershut');
  const post = s.bouw.lijst.find((b: any) => b.soort === 'verzamelpost');
  const ov = s.overlevenden.lijst.filter((o: any) => o.stand !== 'wacht');
  ov[0].naam = 'Mike';
  s.overlevenden.stelAan(ov[0], hut, true);
  if (ov[1]) s.overlevenden.stelAan(ov[1], post, true);
  s.herstellen.allesBeschadigen();
  // Een paar bomen om, stammen op de grond, een bouwtekening, lichamen om te looten.
  const bomen = s.bos.bomen.filter((b: any) => b.staat === 'staat').slice(0, 3);
  for (const b of bomen) {
    for (let i = 0; i < 20 && b.staat === 'staat'; i++) s.bos.hak(b, 0);
  }
  s.stammen.leg(s.vuur.x + 300, s.vuur.y + 300, 0, 3);
  s.bouw.directBouwen = false;
  const plek = s.bouw.beginPlekGebouw('opslag', { x: s.vuur.x - 500, y: s.vuur.y - 400 });
  expect(s.bouw.plaatsOpslag(plek.gx, plek.gy, 0.5)).not.toBeNull();
  s.lichamen.leg(s.vuur.x + 200, s.vuur.y - 200, 0, 'loper', 7, 1, 1);
  s.held.kogels = 77;
  s.held.eten = 1;
  s.held.draagt = 2;
  s.muntenTotaal = 123;
  s.vuur.zetLeven(321);
  s.ervaring.xp = 40;
  s.heldHonger.balk = 0.4;
  return t;
}

describe('Opslaan en verder spelen', () => {
  it('na dag 5 met overlevenden, taken en schade komt alles precies terug', async () => {
    const t = await grootKamp();
    const voor = t.binnen.maakOpslag() as Opgeslagen;
    // Een fatsoenlijk kamp.
    expect(voor.overlevenden.filter((o) => !o.wacht).length).toBeGreaterThanOrEqual(2);
    expect(voor.overlevenden.some((o) => o.werk >= 0)).toBe(true);
    expect(voor.bouw.some((b) => b.af && b.leven < b.max)).toBe(true);
    expect(voor.bouw.some((b) => !b.af)).toBe(true);
    expect(voor.bomen.length).toBeGreaterThanOrEqual(3);
    expect(voor.lichamen.length).toBeGreaterThanOrEqual(1);
    expect(voor.fase).toBe('dag');
    const tekst = JSON.stringify(voor);

    const t2 = await startSpel(tekst);
    const hud = t2.hud as any;
    expect(hud.startBord).not.toBeNull();
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort !== 'goed') return;
    hud.verderSpelen(gelezen.data);
    expect(hud.startBord).toBeNull();
    const na = t2.binnen.maakOpslag() as Opgeslagen;
    expect(zonderTijd(na)).toEqual(zonderTijd(voor));
    // En het spel draait gewoon door (hervatten gaat bij het volgende beeld in).
    t2.stap(1);
    expect(t2.spel.sys.isActive()).toBe(true);
    t2.stap(120);
    expect(t2.binnen.fase).toBe('dag');
    expect(t2.binnen.overlevenden.lijst.find((o: any) => o.naam === 'Mike')?.werkGebouw?.soort).toBe('houthakkershut');
  }, 30000);

  it('een opslag uit de nacht begint die nacht opnieuw, met de voorraden van toen', async () => {
    const t = await grootKamp();
    t.binnen.startNacht();
    t.stap(5);
    t.binnen.held.kogels = 55;
    const tekst = JSON.stringify(t.binnen.maakOpslag());
    const t2 = await startSpel(tekst);
    const gelezen = ontleed(tekst);
    if (gelezen.soort !== 'goed') throw new Error('kapot');
    (t2.hud as any).verderSpelen(gelezen.data);
    expect(t2.binnen.fase).toBe('nacht');
    expect(t2.binnen.nacht).toBe(6);
    expect(t2.binnen.held.kogels).toBe(55);
    expect(t2.binnen.bouw.lijst.length).toBe(t.binnen.bouw.lijst.length);
  }, 30000);

  it('een kapotte of te nieuwe opslag laat het spel niet hangen: een melding en een nieuw spel', async () => {
    expect(ontleed('{kapot').soort).toBe('kapot');
    expect(ontleed('null').soort).toBe('kapot');
    expect(ontleed(JSON.stringify({ versie: OPSLAG_VERSIE + 1 })).soort).toBe('kapot');
    expect(ontleed(JSON.stringify({ versie: OPSLAG_VERSIE, nacht: 'twee' })).soort).toBe('kapot');
    for (const tekst of ['{kapot', JSON.stringify({ versie: 99 })]) {
      const t = await startSpel(tekst);
      const hud = t.hud as any;
      expect(hud.startBord).toBeNull();
      expect(t.spel.sys.isActive()).toBe(true);
      expect(t.binnen.nacht).toBe(1);
      // Het nieuwe spel is al bewaard (en is goed te lezen).
      expect(ontleed(window.localStorage.getItem('laatste-kamp.opslag') ?? '').soort).toBe('goed');
    }
  }, 30000);

  it('een opslag die bij het laden toch misgaat: een nieuw spel, niet vastlopen', async () => {
    const t = await startSpel();
    const goed = t.binnen.maakOpslag() as Opgeslagen;
    // De vorm klopt, maar een stuk muur heeft onzin als soort.
    const fout = { ...goed, bouw: [{ ...goed.bouw[0], soort: 'muur', draai: 5 } as never], tenten: [{ x: 1, y: 1, hoek: 0, eigen: false, leven: 1 }, null as never] };
    const t2 = await startSpel(JSON.stringify(goed));
    expect(() => (t2.hud as any).verderSpelen(fout)).not.toThrow();
    t2.stap(2);
    expect(t2.spel.sys.isActive()).toBe(true);
  }, 30000);

  it('game over wist het opgeslagen spel', async () => {
    const t = await startSpel();
    const s = t.binnen;
    expect(s.bewaarNu()).toBe(true);
    expect(window.localStorage.getItem('laatste-kamp.opslag')).not.toBeNull();
    s.held.x = s.vuur.x + 1500;
    s.vuur.zetLeven(1);
    s.extraZombies(10);
    for (const z of s.zombies.lijst) {
      z.x = s.vuur.x + 30;
      z.y = s.vuur.y;
    }
    for (let i = 0; i < 600 && !s.isOver; i++) t.stap(1);
    expect(s.isOver).toBe(true);
    expect(window.localStorage.getItem('laatste-kamp.opslag')).toBeNull();
    // Pauze na game over bewaart niets.
    expect(s.bewaarNu()).toBe(false);
  }, 30000);
});
