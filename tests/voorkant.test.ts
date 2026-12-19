// De voorkant van gebouwen (sinds 0.24.0): de tekening toont wat het gebouw is en waar de ingang zit, en draait mee;
// de held gaat aan de voorkant naar binnen (wapenkamer, proviand), niet aan de achterkant.
import Phaser from 'phaser';
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { startSpel, voorDeur } from './spel';

describe('voorkant van gebouwen', () => {
  test('de ingangspijl ligt in de strook vóór de ingang en draait mee met het gebouw', async () => {
    const t = await startSpel();
    t.dag(4);
    const bouw = t.binnen.bouw;
    const v = t.binnen.vuur;
    for (const hoek of [0, Math.PI / 2, 2.2]) {
      const plek = bouw.beginPlekGebouw('wapenkamer', { x: v.x + 300, y: v.y + 200 });
      const wk = bouw.plaatsOpslag(plek.gx, plek.gy, hoek, 'wapenkamer');
      expect(wk.af).toBe(false);
      const pijl = wk.voorkant.pijl;
      const teken = wk.voorkant.teken;
      expect(pijl.visible).toBe(true);
      expect(teken.visible).toBe(true);
      // De pijl wijst naar binnen (tegen de ingang in) en ligt in de strook.
      expect(pijl.rotation).toBeCloseTo(Phaser.Math.Angle.Wrap(hoek + Math.PI), 5);
      const d = wk.draai;
      const strook = instellingen.wapenkamer.ingangStrook;
      const lx = d.lbx - strook / 2;
      expect(pijl.x).toBeCloseTo(d.cx + Math.cos(hoek) * lx, 3);
      expect(pijl.y).toBeCloseTo(d.cy + Math.sin(hoek) * lx, 3);
      bouw.weg(wk);
    }
  });

  test('een gebouw dat af is, heeft een drempel vóór de deur en geen tekening meer', async () => {
    const t = await startSpel();
    t.dag(4);
    const wk = t.binnen.bouw.testGebouw('wapenkamer', { x: t.binnen.vuur.x + 300, y: t.binnen.vuur.y });
    expect(wk.af).toBe(true);
    expect(wk.drempel.visible).toBe(true);
    expect(wk.voorkant.teken.visible).toBe(false);
    expect(wk.voorkant.pijl.visible).toBe(false);
  });

  test('de held legt kogels in de wapenkamer als hij ernaast staat, ook aan de achterkant (sinds 0.26.4)', async () => {
    const t = await startSpel();
    t.dag(4);
    const s = t.binnen;
    const wk = s.bouw.testGebouw('wapenkamer', { x: s.vuur.x + 300, y: s.vuur.y + 100 });
    const held = s.held;
    held.kogelsMee = 20;
    // Ver weg: niets.
    held.x = wk.draai.cx - 300;
    held.y = wk.draai.cy;
    s.werkWapenkamerBij();
    expect(held.kogelsMee).toBe(20);
    // Tegen de achterkant: in de buurt is genoeg (sinds 0.26.4 hoeft hij niet precies voor de ingang te staan).
    const d = wk.draai;
    held.x = d.cx + Math.cos(d.hoek) * (d.lax - 12);
    held.y = d.cy + Math.sin(d.hoek) * (d.lax - 12);
    s.werkWapenkamerBij();
    expect(held.kogelsMee).toBe(0);
  });
});
