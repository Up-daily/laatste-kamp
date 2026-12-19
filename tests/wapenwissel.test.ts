// Wapen wisselen (0.23.1): een korte tik op het vakje werkt meteen vanaf het begin, ook als de held nog niets anders
// vasthad. Daarna pakt een tik weer wat hij hiervoor vasthad.
import { describe, test, expect } from 'vitest';
import { startSpel } from './spel';

describe('wapen wisselen', () => {
  test('een tik bij de start pakt het volgende wapen', async () => {
    const t = await startSpel();
    const held = t.binnen.held;
    const eerst = held.gekozen;
    expect(held.spullen.length).toBeGreaterThan(1);
    expect(held.wisselTerug()).toBe(true);
    expect(held.gekozen).not.toBe(eerst);
    expect(held.wisselTerug()).toBe(true);
    expect(held.gekozen).toBe(eerst);
  });

  test('zonder kogels pakt een tik geen leeg pistool', async () => {
    const t = await startSpel();
    const held = t.binnen.held;
    held.kogels = 0;
    held.kies(held.spullen.find((n) => n !== 'pistool') ?? held.gekozen);
    const voor = held.gekozen;
    held.wisselTerug();
    expect(held.gekozen).not.toBe('pistool');
    expect(voor).not.toBe('pistool');
  });
});
