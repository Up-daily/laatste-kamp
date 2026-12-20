// Geheugen (0.32.1): het spel crashte op de iPhone vlak na het laadbalkje. Twee herhaalde vlakken over de hele kaart
// (het gras en de plukjes) maakten elk een plaatje van 4096 x 4096 (64 MB, en nog eens zoveel in de grafische chip), en
// daarbovenop kwam het geschilderde landschap. Safari op de iPhone kan één plaatje van hooguit 16,7 miljoen beeldpunten
// maken, en stopt de pagina als alles samen te veel geheugen kost. Deze tests bewaken die grenzen.
import Phaser from 'phaser';
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { landschap } from '../src/systemen/landschap';
import { meetGeheugen, pastOpIphone } from '../src/systemen/geheugen';
import { bakLandschap, bundelIndeling, gebakkenLandschap, welkeStukken } from '../src/uiterlijk/landschapVerf';
import { startSpel } from './spel';

const { geheugen } = instellingen;
const RAND = 1;

describe('geheugen: de grenzen van een iPhone', () => {
  test('pastOpIphone: hooguit 4096 breed en hoog, en hooguit 16,7 miljoen beeldpunten', () => {
    expect(pastOpIphone(4096, 4096)).toBe(true);
    expect(pastOpIphone(4097, 100)).toBe(false);
    expect(pastOpIphone(100, 4097)).toBe(false);
    expect(geheugen.maxBeeldpunten).toBeLessThanOrEqual(4096 * 4096);
  });

  test('het geschilderde landschap van de echte kaart: zo scherp als ingesteld, onder zijn grens, elke bundel past', () => {
    const { totaal } = welkeStukken(landschap);
    expect(totaal).toBeGreaterThan(0);
    const indeling = bundelIndeling(totaal, instellingen.landschap.brok, RAND, instellingen.landschap.scherpte);
    expect(indeling.scherpte).toBe(instellingen.landschap.scherpte);
    expect(indeling.mb).toBeLessThanOrEqual(geheugen.landschapMB);
    for (const b of indeling.bundels) expect(pastOpIphone(b.breed, b.hoog)).toBe(true);
    // Alle stukken hebben een plek (sinds 0.38.0 kan er één plek over zijn: bij een priemgetal past geen rechthoek).
    const plekken = indeling.bundels.reduce((som, b) => som + (b.breed / indeling.cel) * (b.hoog / indeling.cel), 0);
    expect(plekken).toBeGreaterThanOrEqual(totaal);
    expect(plekken).toBeLessThanOrEqual(totaal + 2);
  });

  test('scherper of meer stukken: geen bundel te groot, en te veel geheugen maakt het landschap iets minder scherp', () => {
    for (const scherpte of [0.5, 1, 1.5, 2, 3]) {
      for (const stukken of [1, 40, 152, 256, 1000]) {
        const indeling = bundelIndeling(stukken, instellingen.landschap.brok, RAND, scherpte);
        for (const b of indeling.bundels) expect(pastOpIphone(b.breed, b.hoog)).toBe(true);
        expect(indeling.scherpte).toBeLessThanOrEqual(scherpte);
        expect(indeling.scherpte).toBeGreaterThanOrEqual(Math.min(scherpte, geheugen.minLandschapScherpte));
        // Onder de grens, tenzij het al zo zacht is als het mag worden.
        if (indeling.scherpte > geheugen.minLandschapScherpte) expect(indeling.mb).toBeLessThanOrEqual(geheugen.landschapMB);
      }
    }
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
    const vlakken = t.spel.children.list.filter((o): o is Phaser.GameObjects.TileSprite => o.type === 'TileSprite');
    expect(vlakken.length).toBe(2);
    for (const v of vlakken) {
      expect(v.canvas.width * v.canvas.height).toBeLessThan(4096 * 4096);
      // Maar ze bedekken nog steeds de hele kaart.
      expect(Math.round(v.displayWidth)).toBe(landschap.breed * landschap.vak);
      expect(Math.round(v.displayHeight)).toBe(landschap.breed * landschap.vak);
    }
    t.game.destroy(true);
  }, 60_000);
});
