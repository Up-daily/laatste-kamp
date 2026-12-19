// Deel C van 0.28.0: gebouwen met maten in vakjes en een nieuw, geschilderd uiterlijk.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { maatVan, lichtKant } from '../src/systemen/gebouwMaat';
import { strookVan } from '../src/systemen/Bouwwerken';
import { gebouwPlaatje, VERF, type GeschilderdSoort } from '../src/uiterlijk/gebouwVerf';
import { ontleed } from '../src/systemen/bewaren';
import { startSpel } from './spel';

const vak = instellingen.kaart.vakjeGrootte;

describe('gebouwen in vakjes (0.28.0)', () => {
  test('de maten uit de opdracht: tent 1x1, opslag 2x2, werkplaats en barak 3 breed en 2 diep', () => {
    expect(maatVan('tent')).toEqual({ diep: vak, breed: vak });
    expect(maatVan('kist')).toEqual({ diep: vak, breed: vak });
    expect(maatVan('uitkijktoren')).toEqual({ diep: vak, breed: vak });
    for (const s of ['opslag', 'houthakkershut', 'wapenkamer', 'verzamelpost'] as const) expect(maatVan(s)).toEqual({ diep: 2 * vak, breed: 2 * vak });
    for (const s of ['werkplaats', 'barak'] as const) expect(maatVan(s)).toEqual({ diep: 2 * vak, breed: 3 * vak });
  });

  test('de bouwtekening en het vaste deel hebben de nieuwe maat, ook gedraaid', async () => {
    const t = await startSpel();
    const bouw = t.binnen.bouw;
    for (const soort of ['tent', 'opslag', 'houthakkershut', 'wapenkamer', 'verzamelpost', 'werkplaats', 'barak', 'proviand'] as const) {
      for (const hoek of [0, 0.7, Math.PI]) {
        const d = bouw.gebouwDraai(soort, 30, 30, hoek);
        const m = maatVan(soort);
        expect(d.lbx - strookVan(soort) - d.lax).toBeCloseTo(m.diep);
        expect(d.lby - d.lay).toBeCloseTo(m.breed);
        expect(d.hoek).toBe(hoek);
      }
    }
    // De proviandkist bij het vuur: 1 x 1 vakje.
    const kist = t.binnen.proviand.vast[0];
    expect(kist.vastLbx - kist.draai.lax).toBe(vak);
    expect(kist.draai.lby - kist.draai.lay).toBe(vak);
    // De eigen tent: 1 x 1 vakje.
    const tent = t.binnen.tenten.lijst[0];
    expect(tent.vastLbx - tent.draai.lax).toBe(vak);
    expect(tent.draai.lby - tent.draai.lay).toBe(vak);
  });

  test('een gebouw dat af is, is vast over zijn hele maat (je loopt er niet doorheen)', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const b = s.bouw.testGebouw('barak', { x: s.vuur.x - 300, y: s.vuur.y - 300 });
    expect(b?.af).toBe(true);
    const vast = s.bouw.vast.find((v: { draai: unknown }) => v.draai === b.draai);
    expect(vast.vastLbx - b.draai.lax).toBe(2 * vak);
    expect(b.draai.lby - b.draai.lay).toBe(3 * vak);
  });

  test('licht van linksboven: bij elke hoek het goede kwart (lichtkant)', () => {
    expect(lichtKant(0)).toEqual({ voor: false, spiegel: false });
    expect(lichtKant(Math.PI)).toEqual({ voor: true, spiegel: true });
    expect(lichtKant(Math.PI / 2)).toEqual({ voor: false, spiegel: true });
    expect(lichtKant(-Math.PI / 2)).toEqual({ voor: true, spiegel: false });
  });

  test('elk gebouw wordt geschilderd, voor elke lichtkant, één keer (daarna hergebruikt)', async () => {
    const t = await startSpel();
    const scene = t.binnen;
    const soorten: GeschilderdSoort[] = ['tent', 'kist', 'proviand', 'uitkijktoren', 'opslag', 'houthakkershut', 'wapenkamer', 'verzamelpost', 'werkplaats', 'barak'];
    for (const soort of soorten) {
      const sleutels = new Set<string>();
      for (const hoek of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const p = gebouwPlaatje(scene, soort, hoek);
        sleutels.add(p.sleutel);
        expect(scene.textures.exists(p.sleutel)).toBe(true);
        const bron = scene.textures.get(p.sleutel).getSourceImage() as HTMLCanvasElement;
        const m = maatVan(soort);
        // Het plaatje omvat het hele gebouw (en een rand voor de schaduw), in VERF keer zo fijn.
        expect(bron.width).toBeGreaterThanOrEqual(m.diep * VERF);
        expect(bron.height).toBeGreaterThanOrEqual(m.breed * VERF);
        // Het draaipunt ligt op het midden van het gebouw zelf.
        expect(p.ox * bron.width).toBeGreaterThan(0);
        expect(p.oy).toBe(0.5);
        // Nog een keer vragen schildert niet opnieuw: hetzelfde plaatje.
        expect(gebouwPlaatje(scene, soort, hoek).sleutel).toBe(p.sleutel);
      }
      expect(sleutels.size).toBe(4);
    }
  });

  test('een oud opgeslagen spel: de gebouwen krijgen de nieuwe maat en er verdwijnt niets', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    s.bouw.testGebouw('barak', { x: s.vuur.x - 300, y: s.vuur.y - 300 });
    s.bouw.testGebouw('werkplaats', { x: s.vuur.x + 300, y: s.vuur.y - 300 });
    const data = JSON.parse(JSON.stringify(s.maakOpslag()));
    // Zoals een spel uit 0.27.0: daar waren de barak en de werkplaats 2 x 2 vakjes.
    let oud = 0;
    for (const b of data.bouw as { soort: string; draai?: { lay: number; lby: number } }[]) {
      if ((b.soort === 'barak' || b.soort === 'werkplaats') && b.draai) {
        b.draai.lay = -vak;
        b.draai.lby = vak;
        oud++;
      }
    }
    expect(oud).toBe(2);
    const aantal = data.bouw.length;
    const tekst = JSON.stringify(data);
    const t2 = await startSpel(tekst);
    const gelezen = ontleed(tekst);
    expect(gelezen.soort).toBe('goed');
    if (gelezen.soort !== 'goed') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (t2.hud as any).verderSpelen(gelezen.data);
    t2.stap(5);
    const lijst = t2.binnen.bouw.lijst;
    expect(lijst.length).toBe(aantal);
    for (const b of lijst.filter((x: { soort: string }) => x.soort === 'barak' || x.soort === 'werkplaats')) {
      expect(b.draai.lby - b.draai.lay).toBe(3 * vak);
    }
  });

  test('in de opslag liggen stapels hout, steen en lappen: meer als er meer in ligt', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    s.bouw.directBouwen = true;
    const plek = s.bouw.beginPlekGebouw('opslag', { x: s.vuur.x, y: s.vuur.y + 220 });
    const b = s.bouw.plaatsOpslag(plek.gx, plek.gy, 0.4);
    expect(b?.af).toBe(true);
    const zichtbaar = (lijst?: { visible: boolean }[]) => (lijst ?? []).filter((x) => x.visible).length;
    b.inhoud = 12;
    b.steenVoorraad = 10;
    b.lapVoorraad = 4;
    s.bouw.toonInhoud(b);
    expect(zichtbaar(b.stapel)).toBe(12);
    expect(zichtbaar(b.steenStapel)).toBe(3);
    expect(zichtbaar(b.lapStapel)).toBe(2);
    b.steenVoorraad = 60;
    b.lapVoorraad = 30;
    s.bouw.toonInhoud(b);
    expect(zichtbaar(b.steenStapel)).toBe(15);
    expect(zichtbaar(b.lapStapel)).toBe(8);
    // Lappen uit de opslag halen: de stapel wordt kleiner.
    s.bouw.neemLappenUitOpslag(27, b, b);
    expect(zichtbaar(b.lapStapel)).toBe(1);
  });

  test('schade: de scheuren zijn zo groot als het gebouw, ook op een barak', async () => {
    const t = await startSpel();
    t.dag(2);
    const s = t.binnen;
    const b = s.bouw.testGebouw('barak', { x: s.vuur.x - 300, y: s.vuur.y - 300 });
    b.leven = b.max * 0.25;
    s.herstellen.toon(b);
    expect(b.scheur).toBeTruthy();
    expect(b.scheur.displayWidth).toBeCloseTo(2 * vak, 0);
    expect(b.scheur.displayHeight).toBeCloseTo(3 * vak, 0);
    // Midden op het gebouw zelf (niet op het midden met de strook erbij).
    expect(b.scheur.x).toBeCloseTo(b.draai.cx, 0);
    expect(b.scheur.y).toBeCloseTo(b.draai.cy, 0);
  });
});
