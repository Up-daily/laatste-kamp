// Geheugen (0.32.1): het spel crashte op de iPhone vlak na het laadbalkje. Twee herhaalde vlakken over de hele kaart
// (het gras en de plukjes) maakten elk een plaatje van 4096 x 4096 (64 MB, en nog eens zoveel in de grafische chip), en
// daarbovenop kwam het geschilderde landschap. Safari op de iPhone kan één plaatje van hooguit 16,7 miljoen beeldpunten
// maken, en stopt de pagina als alles samen te veel geheugen kost. Deze tests bewaken die grenzen.
// Sinds 0.46.0 (de grote kaart) wordt het landschap in stukken rond de camera geschilderd, met hooguit
// instellingen.landschap.vakken plaatjes tegelijk: ook dat bewaken deze tests.
import Phaser from 'phaser';
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { landschap } from '../src/systemen/landschap';
import { meetGeheugen, pastOpIphone } from '../src/systemen/geheugen';
import { bakLandschap, gebakkenLandschap, LandschapSchilder, maakKleuren, type Vlak } from '../src/uiterlijk/landschapVerf';
import { grondvelVan } from '../src/uiterlijk/grondvel';
import { startSpel } from './spel';

const { geheugen } = instellingen;

/** Schilder alles wat in `zicht` nodig is (met ruim de tijd), en geef hoe vaak het nodig was. */
function schilderTotKlaar(s: LandschapSchilder, houd: Vlak, zicht: Vlak): number {
  for (let keer = 1; keer < 400; keer++) if (!s.werkBij(houd, zicht, 1000, 1000)) return keer;
  return 400;
}

/** Alle stukken die `vlak` raakt. */
function stukkenIn(s: LandschapSchilder, vlak: Vlak): [number, number][] {
  const uit: [number, number][] = [];
  for (let j = Math.floor(vlak.y0 / s.brokMaat); j <= Math.floor(vlak.y1 / s.brokMaat); j++) {
    for (let i = Math.floor(vlak.x0 / s.brokMaat); i <= Math.floor(vlak.x1 / s.brokMaat); i++) uit.push([i, j]);
  }
  return uit;
}

describe('geheugen: de grenzen van een iPhone', () => {
  test('pastOpIphone: hooguit 4096 breed en hoog, en hooguit 16,7 miljoen beeldpunten', () => {
    expect(pastOpIphone(4096, 4096)).toBe(true);
    expect(pastOpIphone(4097, 100)).toBe(false);
    expect(pastOpIphone(100, 4097)).toBe(false);
    expect(geheugen.maxBeeldpunten).toBeLessThanOrEqual(4096 * 4096);
  });

  test('het geschilderde landschap (in stukken, sinds 0.46.0): hooguit zoveel plaatjes, samen onder de grens, elk past', () => {
    const s = new LandschapSchilder(landschap, maakKleuren());
    expect(s.maxVakken).toBe(instellingen.landschap.vakken);
    expect(pastOpIphone(s.cel, s.cel)).toBe(true);
    // Ook als alle plaatjes gemaakt zijn, onder de grens voor het landschap.
    expect(s.maxMb).toBeLessThanOrEqual(geheugen.landschapMB);
    // Genoeg plaatjes voor alles wat er in de bouwstand (zo ver uitgezoomd als het kan) op een groot scherm te zien is.
    const breed = 1024 / instellingen.bouwen.kleinsteZoom;
    const hoog = 1366 / instellingen.bouwen.kleinsteZoom;
    const nodig = (Math.ceil(breed / s.brokMaat) + 1) * (Math.ceil(hoog / s.brokMaat) + 1);
    expect(s.maxVakken).toBeGreaterThanOrEqual(Math.min(nodig, 96));
  });

  test('rond de camera: wat in beeld is wordt geschilderd, nooit meer plaatjes dan mag, ver weg komt weer vrij', () => {
    const s = new LandschapSchilder(landschap, maakKleuren(), 6);
    // Bij de rivier rechts van het vuur (daar is zeker iets te schilderen): een klein beeld (hooguit 2 x 2 stukken).
    const b = s.brokMaat;
    const midden = landschap.breed * landschap.vak * 0.5;
    const rivierX = (Math.floor((midden + 6 * 64) / b) + 0.25) * b;
    const zicht: Vlak = { x0: rivierX, y0: midden, x1: rivierX + b * 0.5, y1: midden + b * 0.5 };
    expect(schilderTotKlaar(s, zicht, zicht)).toBeLessThan(400);
    let geschilderd = 0;
    for (const [i, j] of stukkenIn(s, zicht)) {
      if (!s.heeftIets(i, j)) continue;
      expect(s.vakVanStuk(i, j)).toBeGreaterThanOrEqual(0);
      geschilderd++;
    }
    expect(geschilderd).toBeGreaterThan(0);
    // Nu ver weg (bij het meer): daar ook alles, en nog steeds hooguit 6 plaatjes.
    const [mx, my] = [18.4 * 64, 100 * 64];
    const ver: Vlak = { x0: mx, y0: my, x1: mx + b * 0.5, y1: my + b * 0.5 };
    for (let rondje = 0; rondje < 3; rondje++) {
      expect(schilderTotKlaar(s, ver, ver)).toBeLessThan(400);
      expect(schilderTotKlaar(s, zicht, zicht)).toBeLessThan(400);
    }
    expect(schilderTotKlaar(s, ver, ver)).toBeLessThan(400);
    expect(s.doeken.length).toBeLessThanOrEqual(6);
    for (const [i, j] of stukkenIn(s, ver)) if (s.heeftIets(i, j)) expect(s.vakVanStuk(i, j)).toBeGreaterThanOrEqual(0);
    // Elk plaatje heeft hooguit één stuk, en elk stuk hooguit één plaatje.
    const stukken = s.stukVan.filter((x) => x >= 0);
    expect(new Set(stukken).size).toBe(stukken.length);
  });

  test('bijschilderen stopt als zijn tijd om is, en doet nooit veel tussen twee blikken op de klok', () => {
    const s = new LandschapSchilder(landschap, maakKleuren(), 20);
    const midden = landschap.breed * landschap.vak * 0.5;
    const zicht: Vlak = { x0: midden, y0: midden - 600, x1: midden + 700, y1: midden + 600 };
    // Een eigen klok (sinds 0.55.0; de echte hangt af van hoe druk de computer is): elke blik erop is een halve ms later.
    // Bij elke blik onthouden we hoeveel rijen er sinds de vorige blik geschilderd zijn.
    let nu = 0;
    let blikken = 0;
    let stuk = -1;
    let rij = 0;
    let meesteRijen = 0;
    s.klok = () => {
      const klus = (s as unknown as { klus: { stuk: number; rij: number } | null }).klus;
      if (klus && klus.stuk === stuk) meesteRijen = Math.max(meesteRijen, klus.rij - rij);
      stuk = klus?.stuk ?? -1;
      rij = klus?.rij ?? 0;
      blikken++;
      return (nu += 0.5);
    };
    let meesteBlikken = 0;
    for (let keer = 0; keer < 120; keer++) {
      blikken = 0;
      s.werkBij(zicht, zicht, 2, 7);
      meesteBlikken = Math.max(meesteBlikken, blikken);
    }
    // 7 ms is 14 blikken, en dan nog een paar om af te sluiten.
    expect(meesteBlikken).toBeGreaterThan(10);
    expect(meesteBlikken).toBeLessThanOrEqual(18);
    // Een heel stuk (alle rijen) in één keer mag niet.
    expect(meesteRijen).toBeGreaterThan(0);
    expect(meesteRijen).toBeLessThanOrEqual(8);
    expect(s.cel).toBeGreaterThan(100);
    expect(s.geschilderd).toBeGreaterThan(0);
  });

  test('het hele spel met het geschilderde landschap: geen plaatje te groot, alles samen onder de grens', async () => {
    await bakLandschap(() => undefined);
    expect(gebakkenLandschap()).not.toBeNull();
    const t = await startSpel();
    t.stap(5);
    const meting = meetGeheugen(t.game);
    expect(meting.teGroot).toEqual([]);
    expect(meting.werkMB).toBeLessThan(geheugen.totaalMB);
    // De herhaalde vlakken (gras, plukjes) zijn niet meer zo groot als de kaart.
    // (Sinds 0.57.0 liggen ze op het grondvel, samen met de rest van de grond.)
    const { dingen } = grondvelVan(t.spel) as unknown as { dingen: Phaser.GameObjects.GameObject[] };
    const vlakken = dingen.filter((o): o is Phaser.GameObjects.TileSprite => o.type === 'TileSprite');
    expect(vlakken.length).toBe(2);
    for (const v of vlakken) {
      expect(v.canvas.width * v.canvas.height).toBeLessThan(4096 * 4096);
      // Maar ze bedekken nog steeds de hele kaart.
      expect(Math.round(v.displayWidth)).toBe(landschap.breed * landschap.vak);
      expect(Math.round(v.displayHeight)).toBe(landschap.breed * landschap.vak);
    }
    t.game.destroy(true);
  });
});
