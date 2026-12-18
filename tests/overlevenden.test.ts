// Overlevenden (B7, 0.18.0): om de 2 nachten komen er 2 naar het vuur, rekruteren alleen met een vrije slaapplek,
// hooguit 4 wachtenden, na 3 dagen vertrekken ze.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel } from './spel';

const o = instellingen.overlevenden;

describe('overlevenden', () => {
  test('ze komen op dag 4 met z\'n tweeën, en daarna om de 2 nachten', async () => {
    const t = await startSpel();
    const ov = t.binnen.overlevenden;
    const tel = () => ov.lijst.filter((x: { stand: string }) => x.stand === 'wacht').length;
    t.dag(o.vanafDag - 1);
    t.stap(5);
    expect(tel()).toBe(0);
    t.dag(o.vanafDag);
    t.stap(5);
    expect(tel()).toBe(o.perKeer);
    t.dag(o.vanafDag + 1);
    t.stap(5);
    expect(tel()).toBe(o.perKeer);
    t.dag(o.vanafDag + o.elkeNachten);
    t.stap(5);
    expect(tel()).toBe(2 * o.perKeer);
  });

  test('rekruteren kan alleen met een vrije slaapplek', async () => {
    const t = await startSpel();
    t.dag(o.vanafDag); // er staat een tent met 2 plekken
    t.stap(5);
    const ov = t.binnen.overlevenden;
    ov.laatVerschijnen(t.binnen.vuur);
    const wachtend = [...ov.wachtend];
    expect(wachtend.length).toBeGreaterThanOrEqual(3);
    expect(ov.rekruteer(wachtend[0])).toBe(true);
    expect(ov.rekruteer(wachtend[1])).toBe(true);
    expect(ov.vrijePlek).toBe(false);
    expect(ov.rekruteer(wachtend[2])).toBe(false);
  });

  test('er wachten er hooguit 4', async () => {
    const t = await startSpel();
    t.dag(o.vanafDag);
    t.stap(5);
    const ov = t.binnen.overlevenden;
    for (let i = 0; i < 5; i++) ov.laatVerschijnen(t.binnen.vuur);
    expect(ov.wachtend.length).toBe(o.maxWachtend);
  });

  test('na 3 dagen zonder plek vertrekken ze', async () => {
    const t = await startSpel();
    t.dag(o.vanafDag);
    t.stap(5);
    const ov = t.binnen.overlevenden;
    const wie = ov.wachtend[0];
    for (let d = 1; d < o.wachtDagen; d++) ov.nieuweDag();
    expect(wie.buiten === 'zit' || wie.buiten === 'komt').toBe(true);
    ov.nieuweDag();
    expect(wie.buiten).toBe('vertrekt');
  });
});
