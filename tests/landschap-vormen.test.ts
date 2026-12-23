// Het landschap met vloeiende vormen (0.27.0, deel B): grillige randen die het raster niet volgen, een smalle
// doorgang door de bergwand, een eilandje, rotsen en bomen op het droge.
import { describe, expect, it } from 'vitest';
import { startSpel } from './spel';
import { landschap, RIVIER } from '../src/systemen/landschap';
import { landschapVormen, KAART_RAND } from '../src/config/kaart';
import { instellingen } from '../src/config/instellingen';

const vak = 64;
/** Sinds 0.46.0 ligt de oude kaart in het midden van de grote: alle plekken van de oude kaart zoveel verder. */
const D = KAART_RAND * vak;
/** Het vuur (het midden van de kaart). */
const VUUR = 2048 + D;

/** De linkeroever van de rivier op hoogte y: het eerste water vanaf het vuur naar rechts. */
function linkerOever(y: number): number {
  for (let x = VUUR; x < 4000 + D; x += 0.5) if (landschap.op(x, y) === RIVIER) return x;
  return Number.NaN;
}

describe('Landschap met vloeiende vormen', () => {
  it('de randen volgen het raster niet: de oever ligt overal anders, niet op de lijnen tussen de vakjes', () => {
    const oevers: number[] = [];
    for (let y = 600 + D; y < 3500 + D; y += 23) oevers.push(linkerOever(y));
    expect(oevers.every((x) => Number.isFinite(x))).toBe(true);
    // Veel verschillende plekken (geen rechte stukken van een vakje lang)...
    const verschillend = new Set(oevers.map((x) => Math.round(x / 2)));
    expect(verschillend.size).toBeGreaterThan(oevers.length * 0.7);
    // ...en niet opvallend vaak precies op een lijn tussen twee vakjes.
    const opLijn = oevers.filter((x) => Math.min(x % vak, vak - (x % vak)) < 2).length;
    expect(opLijn).toBeLessThan(oevers.length * 0.2);
    // Ook een bergrand: langs een rij is de overgang van gras naar berg niet op een vakjesgrens.
    let bergRanden = 0;
    let opGrens = 0;
    for (let y = 1700 + D; y < 2300 + D; y += 17) {
      for (let x = 1100 + D; x < 1700 + D; x += 1) {
        if (landschap.berg.waarde(x, y) < 0 && landschap.berg.waarde(x - 1, y) >= 0) {
          bergRanden++;
          if (Math.min(x % vak, vak - (x % vak)) < 2) opGrens++;
        }
      }
    }
    expect(bergRanden).toBeGreaterThan(10);
    expect(opGrens).toBeLessThan(bergRanden * 0.25);
  });

  it('door de smalle doorgang in de bergwand kun je lopen (ook een zombie)', () => {
    // Het pad naar het westen loopt door de doorgang: overal langs dat pad is ruimte voor een zombie.
    const pad = landschapVormen.paden[landschapVormen.paden.length - 1];
    for (let i = 0; i < pad.length - 1; i++) {
      const [ax, ay] = pad[i];
      const [bx, by] = pad[i + 1];
      const stappen = Math.ceil((Math.hypot(bx - ax, by - ay) * vak) / 8);
      for (let s = 0; s <= stappen; s++) {
        const x = (ax + ((bx - ax) * s) / stappen) * vak;
        const y = (ay + ((by - ay) * s) / stappen) * vak;
        expect(landschap.raaktHard(x, y, instellingen.zombies.straal)).toBe(false);
        expect(landschap.bereikbaar(x, y)).toBe(true);
      }
    }
    // Aan beide kanten van de doorgang is het berg (het is echt een doorgang, geen open vlakte).
    expect(landschap.hard((22 + KAART_RAND) * vak, (36.2 + KAART_RAND) * vak)).toBe(true);
    expect(landschap.hard((22 + KAART_RAND) * vak, (39.8 + KAART_RAND) * vak)).toBe(true);
  });

  it('het eilandje in de rivier is droog, maar zonder brug niet te bereiken', () => {
    const [x, y] = landschapVormen.eilandjes[0];
    expect(landschap.hard(x * vak, y * vak)).toBe(false);
    expect(landschap.bereikbaar(x * vak, y * vak)).toBe(false);
    // Eromheen is water.
    expect(landschap.op(x * vak - 120, y * vak)).toBe(RIVIER);
  });

  it('rotsen liggen op het droge, naast de berg en niet in de rivier', () => {
    expect(landschap.rotsVakjes.length).toBeGreaterThan(5);
    for (const p of landschap.rotsVakjes) expect(landschap.raaktHard(p.x, p.y, instellingen.steen.rotsStraal)).toBe(false);
  });

  it('het kamp ligt open, met bos dichtbij; geen boom staat in het water of in de rots', async () => {
    const t = await startSpel();
    const s: any = t.binnen;
    // Een open plek rond het vuur zonder berg of rivier (de rivier komt pas aan de rand van de bouwgrens, zodat je
    // een muur tegen het water kunt zetten).
    for (let y = VUUR - 360; y <= VUUR + 360; y += 16) {
      for (let x = VUUR - 360; x <= VUUR + 360; x += 16) {
        if (Math.hypot(x - VUUR, y - VUUR) <= 360) expect(landschap.hard(x, y)).toBe(false);
      }
    }
    // Bos binnen een kleine 10 vakjes van het vuur.
    const dichtst = Math.min(...s.bos.bomen.map((b: any) => Math.hypot(b.x - VUUR, b.y - VUUR)));
    expect(dichtst).toBeLessThan(10 * vak);
    for (const b of s.bos.bomen) expect(landschap.raaktHard(b.x, b.y, b.kruin * 0.45)).toBe(false);
  });
});
