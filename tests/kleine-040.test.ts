// Deel A van de nachtopdracht van 23 december 2026 (0.40.0): kleine dingen. Looten duurt 2 seconden, laten vallen,
// 's nachts bouwen en herstellen (niet hakken; tijdens het bouwen valt de held niet aan), en de knop voor 2× snelheid
// (onthouden, ook in het opgeslagen spel). Het alarm met een pistool uit de wapenkamer staat in verbeter-038.
import { describe, test, expect } from 'vitest';
import { instellingen } from '../src/config/instellingen';
import { lees } from '../src/systemen/opslag';
import { besturing } from '../src/systemen/invoer';
import { startSpel } from './spel';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

describe('kleine dingen (0.40.0)', () => {
  test('looten duurt 2 seconden (held en looter)', () => {
    expect(instellingen.looten.seconden).toBe(2);
    expect(instellingen.taken.lootSeconden).toBe(2);
  });

  test('laten vallen: stammen en steen op de grond, niet meteen weer opgepakt', async () => {
    const t = await startSpel();
    t.dag(1);
    const s = t.binnen;
    const h = s.held;
    const voor = s.stammen.lijst.length;
    expect(s.laatVallen()).toBe(false);
    h.draagt = 2;
    h.steen = 1;
    expect(s.laatVallen()).toBe(true);
    expect(h.bezet).toBe(0);
    expect(s.stammen.lijst.length).toBe(voor + 3);
    expect(s.stammen.lijst.filter((x: Ding) => x.steen).length).toBeGreaterThanOrEqual(1);
    // Stil blijven staan: hij pakt ze niet meteen weer op.
    besturing.x = 0;
    besturing.y = 0;
    t.stap(60 * 3);
    expect(h.bezet).toBe(0);
    // Even weg en terug: dan wel. (Terug bij een gevallen stam: ze vallen op 10 tot 32 beeldpunten, en hij pakt op binnen
    // dragen.oppakBereik; zonder dit faalde de test af en toe door toeval.)
    const stam = s.stammen.lijst.slice(voor).find((x: Ding) => !x.steen);
    h.x += 120;
    t.stap(2);
    h.x = stam.x;
    h.y = stam.y;
    t.stap(60 * 3);
    expect(h.bezet).toBeGreaterThan(0);
  });

  test("'s nachts mag hij bouwen (niet hakken); stil bij een bouwtekening legt hij hout en valt hij niet aan", async () => {
    const t = await startSpel();
    t.dag(1);
    const s = t.binnen;
    const h = s.held;
    s.startNacht();
    s.zombieSchade = false;
    s.zombies.ruimOp();
    expect(s.magWerken).toBe(false);
    expect(s.magBouwen).toBe(true);
    expect(s.startBouwen(false)).toBe(true);
    s.stopBouwen();
    const plek = s.bouw.beginPlekGebouw('opslag', { x: s.vuur.x + 200, y: s.vuur.y });
    const plan = s.bouw.plaatsGebouw('opslag', plek.gx, plek.gy);
    expect(plan.af).toBe(false);
    h.x = plan.x;
    h.y = plan.y - 50;
    for (let i = 0; i < 20 && s.bouw.afstandTot(plan, h) > instellingen.bouwen.legBereik - 4; i++) h.y += 4;
    h.draagt = 2;
    besturing.x = 0;
    besturing.y = 0;
    let bezig = false;
    for (let i = 0; i < 60 * 5 && h.draagt > 0; i++) {
      t.stap(1);
      if (s.repareert) bezig = true;
    }
    expect(h.draagt).toBe(0);
    expect(plan.hout).toBeGreaterThan(0);
    expect(bezig).toBe(true);
  });

  test("'s nachts staat alleen de knop Bouwen onderin, en het bouwbord gaat open", async () => {
    const t = await startSpel();
    t.dag(1);
    const s = t.binnen;
    const hud = t.hud as Ding;
    s.startNacht();
    t.stap(5);
    expect(hud.dagKnoppen.visible).toBe(true);
    for (const k of hud.alleenOverdag) expect(k.visible).toBe(false);
    hud.openBouwBord();
    expect(hud.bouwBord).not.toBeNull();
  });

  test('2x snelheid: wisselt, wordt onthouden en zit in het opgeslagen spel', async () => {
    const t = await startSpel();
    const s = t.binnen;
    s.zetSnelheid(2);
    expect(s.tijdSchaal).toBe(2);
    expect(lees('snelheid')).toBe('2');
    expect(s.maakOpslag().snelheid).toBe(2);
    s.zetSnelheid(1);
    expect(s.tijdSchaal).toBe(1);
    expect(s.maakOpslag().snelheid).toBe(undefined);
    expect(lees('snelheid')).toBe('1');
  });
});
