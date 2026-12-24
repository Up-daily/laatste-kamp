// Onderweg (0.55.0, deel B): wanneer zoekt iemand een nieuwe route, wanneer geeft hij zijn werk op, en wanneer probeert
// hij het opnieuw? Los van het spel getest; de proef met hele kampen staat in kampen-055a en kampen-055b.
import { describe, expect, test } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { nieuweTocht, Overslaan, restWeg, tochtMax, volgTocht, type Tocht } from '../src/systemen/onderweg';

const { vastSeconden, vastPogingen, vastEcht, overslaanSeconden, overslaanMax } = instellingen.taken;
const DT = 1 / 60;
const doel = { x: 1000, y: 0 };

/** Iemand die `seconden` lang loopt; `rest` en `op` zeggen waar hij na zoveel seconden is. Geeft elk advies dat niet "verder" was. */
function loop(t: Tocht, seconden: number, rest: (s: number) => number | null, op: (s: number) => { x: number; y: number }, opzij = false, naar = doel): { s: number; advies: string }[] {
  const uit: { s: number; advies: string }[] = [];
  for (let i = 1; i <= Math.round(seconden * 60); i++) {
    const s = i * DT;
    const advies = volgTocht(t, op(s), naar, rest(s), opzij, DT);
    if (advies !== 'verder') uit.push({ s, advies });
    if (advies === 'opgeven') break;
  }
  return uit;
}

describe('0.55.0 onderweg naar zijn werk', () => {
  test('wie vooruitkomt, loopt gewoon door, ook als hij om iets heen even verder van zijn doel af gaat', () => {
    const t = nieuweTocht();
    // Hij loopt 95 per seconde over een route van 1500 om een huis heen: de weg die over is wordt steeds korter, al
    // staat hij onderweg verder van zijn doel af dan aan het begin.
    expect(loop(t, 15, (s) => 1500 - 95 * s, (s) => ({ x: -200 * Math.sin(s / 5), y: 95 * s }))).toEqual([]);
    expect(t.keer).toBe(0);
  });

  test('staat hij vast, dan zoekt hij eerst een paar keer een nieuwe route; pas daarna geeft hij op', () => {
    const t = nieuweTocht();
    const uit = loop(t, 30, () => 400, () => ({ x: 600, y: 0 }));
    expect(uit.map((u) => u.advies)).toEqual([...Array(vastPogingen).fill('opnieuw'), 'opgeven']);
    // Niet te snel: elke poging krijgt vastSeconden.
    expect(uit.at(-1)!.s).toBeGreaterThan(vastSeconden * (vastPogingen + 1));
  });

  test('komt hij na een nieuwe route echt weg van die plek, dan tellen zijn pogingen weer vanaf nul', () => {
    const t = nieuweTocht();
    const x = 600;
    expect(loop(t, vastSeconden + 0.1, () => 400, () => ({ x, y: 0 })).map((u) => u.advies)).toEqual(['opnieuw']);
    expect(t.keer).toBe(1);
    // Alleen maar wiebelen op dezelfde plek telt niet als wegkomen ...
    loop(t, 0.5, (s) => 420 - 30 * s, () => ({ x: x + vastEcht / 2, y: 0 }));
    expect(t.keer).toBe(1);
    // ... een stuk verder zijn wel.
    loop(t, 0.5, (s) => 400 - 95 * s, (s) => ({ x: x + vastEcht + 95 * s, y: 0 }));
    expect(t.keer).toBe(0);
  });

  test('loopt hij even schuin om een obstakel heen, dan staat de klok stil', () => {
    const t = nieuweTocht();
    loop(t, 1, () => 400, () => ({ x: 600, y: 0 }));
    const klok = t.klok;
    expect(loop(t, 1.4, () => 410, () => ({ x: 600, y: 30 }), true)).toEqual([]);
    expect(t.klok).toBe(klok);
  });

  test('geen weg: na vastSeconden geeft hij het op', () => {
    const uit = loop(nieuweTocht(), 10, () => null, () => ({ x: 0, y: 0 }));
    expect(uit.map((u) => u.advies)).toEqual(['opgeven']);
    expect(uit[0].s).toBeCloseTo(vastSeconden, 1);
  });

  test('een tocht duurt nooit eindeloos: wie rondjes draait, is na een ruime tijd ook klaar', () => {
    const t = nieuweTocht();
    // Hij komt steeds een beetje dichterbij en dan weer niet: de klok loopt nooit vol, maar hij komt er ook niet.
    const uit = loop(t, 600, (s) => 500 - s * 7, (s) => ({ x: 500 + Math.sin(s) * 100, y: 0 }));
    expect(uit.at(-1)!.advies).toBe('opgeven');
    expect(uit.at(-1)!.s).toBeCloseTo(tochtMax(500), 0);
    // Een gewone tocht haalt die tijd nooit: ruim drie keer zo lang als gewoon lopen.
    for (const lengte of [50, 500, 3000]) expect(tochtMax(lengte)).toBeGreaterThan((3 * lengte) / instellingen.overlevenden.snelheid);
  });

  test('een doel dat een beetje opschuift is nog dezelfde tocht; een heel ander doel begint opnieuw', () => {
    const t = nieuweTocht();
    loop(t, 1, () => 400, () => ({ x: 600, y: 0 }));
    const klok = t.klok;
    volgTocht(t, { x: 600, y: 0 }, { x: 1010, y: 0 }, 410, false, DT);
    expect(t.klok).toBeGreaterThanOrEqual(klok);
    volgTocht(t, { x: 600, y: 0 }, { x: 0, y: 700 }, 900, false, DT);
    expect(t.klok).toBeLessThan(0.1);
    expect(t.best).toBe(900);
  });

  test('de weg die over is, telt langs zijn route', () => {
    expect(restWeg({ x: 0, y: 0 }, null, { x: 30, y: 40 })).toBe(50);
    expect(restWeg({ x: 0, y: 0 }, [{ x: 100, y: 0 }, { x: 100, y: 50 }], { x: 100, y: 50 })).toBe(150);
  });

  test('wat hij opgeeft slaat hij een poosje over, en elke keer dat het weer niet lukt twee keer zo lang', () => {
    let nu = 100;
    const over = new Overslaan(() => nu);
    const boom = {};
    const muur = {};
    expect(over.has(boom)).toBe(false);
    let duur = overslaanSeconden;
    for (let keer = 0; keer < 6; keer++) {
      over.add(boom);
      nu += duur - 0.5;
      expect(over.has(boom)).toBe(true);
      expect(over.has(muur)).toBe(false);
      nu += 1;
      // Nu mag hij het weer proberen.
      expect(over.has(boom)).toBe(false);
      duur = Math.min(overslaanMax, duur * 2);
    }
    // Precies zo lang als gezegd (geen weg: kort; morgen pas weer: de hele dag).
    over.add(muur, 8);
    nu += 7.9;
    expect(over.has(muur)).toBe(true);
    nu += 0.2;
    expect(over.has(muur)).toBe(false);
    over.add(muur, Infinity);
    nu += 100000;
    expect(over.has(muur)).toBe(true);
    // Een nieuwe dag begint schoon, en dan ook weer met de kortste tijd.
    over.clear();
    expect(over.has(muur)).toBe(false);
    over.add(boom);
    nu += overslaanSeconden + 0.1;
    expect(over.has(boom)).toBe(false);
  });
});
