// Tenten (stap B3): slaapplekken, en de plek waar eten bewaard wordt.
// Je begint met je eigen tentje naast het kampvuur; dat blijft altijd staan, ook bij game over (besluit 15).
// In elke tent passen een paar blikjes eten (instellingen.tent.eten). Draagt de held eten en loopt hij langs een tent
// met ruimte, dan legt hij het er vanzelf in. Iedereen eet één keer per dag uit een tent.
// Later (B6) maak je zelf tenten van lappen; die komen dan ook in deze lijst.
// Een tent is vast (sinds 0.11.0): de held en zombies lopen er omheen, niet doorheen. Zombies vallen hem (nog) niet aan.
// Alleen de tent zelf is vast (0.12.0): tot aan de ingang kun je lopen, en over de blikjes ervoor stap je heen.
// De strook vóór de ingang hoort wel bij de tent als het om bouwen gaat: daar kan niets anders staan (vrije ingang).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type TentBeeld } from '../uiterlijk/uiterlijk';
import type { Vorm } from './Bouwwerken';

/** Eén tent. */
export interface Tent extends Vorm {
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel eten ligt erin. */
  eten: number;
  /** Zoveel mensen kunnen erin slapen (de eigen tent: alleen de held). */
  slaapplekken: number;
  /** De eigen tent van de held (blijft altijd staan). */
  eigen: boolean;
  /** De rechterkant van het vaste deel (de tent zelf, zonder de strook vóór de ingang). */
  vastBx: number;
  beeld: TentBeeld;
}

/** Gaat het lijnstuk (x1, y1)-(x2, y2) door de rechthoek? */
function lijnDoorVlak(x1: number, y1: number, x2: number, y2: number, links: number, boven: number, rechts: number, onder: number): boolean {
  // Liang-Barsky: het stuk van de lijn dat binnen de rechthoek valt.
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const randen: [number, number][] = [
    [-dx, x1 - links],
    [dx, rechts - x1],
    [-dy, y1 - boven],
    [dy, onder - y1],
  ];
  for (const [p, q] of randen) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

/** Afstand van punt p tot een rechthoek (0 als p erin ligt). */
function totVlak(px: number, py: number, v: Vorm): number {
  const dx = Math.max(v.ax - px, 0, px - v.bx);
  const dy = Math.max(v.ay - py, 0, py - v.by);
  return Math.sqrt(dx * dx + dy * dy);
}

export class Tenten {
  readonly lijst: Tent[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    eigenX: number,
    eigenY: number,
  ) {
    this.lijst.push(this.maak(eigenX, eigenY, true));
  }

  /** Zoveel eten ligt er in alle tenten samen. */
  get eten(): number {
    let n = 0;
    for (const t of this.lijst) n += t.eten;
    return n;
  }

  /** De rechthoeken van alle tenten: daar kan niets anders gebouwd worden. */
  get vlakken(): readonly Vorm[] {
    return this.lijst;
  }

  /**
   * De held (op p) draagt `aantal` eten: ligt er een tent met ruimte binnen bereik, dan legt hij er zoveel in als
   * past. Geeft de tent en hoeveel er in ging, of null.
   */
  legNeer(p: { x: number; y: number }, aantal: number): { tent: Tent; aantal: number } | null {
    if (aantal <= 0) return null;
    const max = instellingen.tent.eten;
    for (const t of this.lijst) {
      if (t.eten >= max || totVlak(p.x, p.y, t) > instellingen.tent.legBereik) continue;
      const erin = Math.min(aantal, max - t.eten);
      this.zet(t, t.eten + erin);
      return { tent: t, aantal: erin };
    }
    return null;
  }

  /** Eén eten uit een tent vlak bij p halen om op te eten (sinds 0.12.1). Geeft de tent, of null. */
  pakBij(p: { x: number; y: number }): Tent | null {
    const t = this.lijst.find((x) => x.eten > 0 && totVlak(p.x, p.y, x) <= instellingen.tent.legBereik);
    if (!t) return null;
    this.zet(t, t.eten - 1);
    return t;
  }

  /** Eén eten uit een tent halen om op te eten (eerst uit de eigen tent). Geeft de tent, of null als er niets is. */
  pakEen(): Tent | null {
    const t = this.lijst.find((x) => x.eten > 0);
    if (!t) return null;
    this.zet(t, t.eten - 1);
    return t;
  }

  /**
   * Niemand loopt door een tent: staat p (met straal `straal`) erin, dan schuift hij naar de dichtstbijzijnde rand.
   * Zo glijdt de held er langs als hij er schuin tegenaan loopt.
   */
  duwWeg(p: { x: number; y: number }, straal: number): void {
    for (const t of this.lijst) {
      const links = t.ax - straal;
      const rechts = t.vastBx + straal;
      const boven = t.ay - straal;
      const onder = t.by + straal;
      if (p.x <= links || p.x >= rechts || p.y <= boven || p.y >= onder) continue;
      const naarLinks = p.x - links;
      const naarRechts = rechts - p.x;
      const naarBoven = p.y - boven;
      const naarOnder = onder - p.y;
      const kleinste = Math.min(naarLinks, naarRechts, naarBoven, naarOnder);
      if (kleinste === naarLinks) p.x = links;
      else if (kleinste === naarRechts) p.x = rechts;
      else if (kleinste === naarBoven) p.y = boven;
      else p.y = onder;
    }
  }

  /**
   * Een zombie op weg naar `doel`: staat er een tent tussen (dichtbij), dan loopt hij eerst naar de hoek van de tent
   * die het minst omloopt. Geeft het punt om naartoe te lopen (het doel zelf als er niets in de weg staat).
   */
  omweg(p: { x: number; y: number }, doel: { x: number; y: number }, straal: number): { x: number; y: number } {
    const marge = straal + 6;
    for (const t of this.lijst) {
      const links = t.ax - marge;
      const rechts = t.vastBx + marge;
      const boven = t.ay - marge;
      const onder = t.by + marge;
      // Alleen als hij er vlakbij is en de rechte weg door de tent gaat.
      if (p.x < links - 80 || p.x > rechts + 80 || p.y < boven - 80 || p.y > onder + 80) continue;
      // (Een paar beeldpunten speling: wie langs de rand of over een hoek gaat, telt niet als "door de tent".)
      if (!lijnDoorVlak(p.x, p.y, doel.x, doel.y, links + 6, boven + 6, rechts - 6, onder - 6)) continue;
      // De hoeken rondom (in volgorde, zodat buren naast elkaar liggen). Via één hoek, of via twee naast elkaar.
      const hoeken: [number, number][] = [[links, boven], [rechts, boven], [rechts, onder], [links, onder]];
      const door = (x1: number, y1: number, x2: number, y2: number) => lijnDoorVlak(x1, y1, x2, y2, links + 6, boven + 6, rechts - 6, onder - 6);
      let beste = doel;
      let besteWeg = Infinity;
      hoeken.forEach(([hx, hy], i) => {
        // De hoek waar hij nu al staat telt niet (dan gaat hij door naar de volgende), en een hoek waar je vanaf
        // hier niet bij kunt zonder door de tent te gaan ook niet.
        if (Math.hypot(hx - p.x, hy - p.y) < 8 || door(p.x, p.y, hx, hy)) return;
        let weg = Infinity;
        if (!door(hx, hy, doel.x, doel.y)) weg = Math.hypot(hx - p.x, hy - p.y) + Math.hypot(doel.x - hx, doel.y - hy);
        else {
          for (const j of [(i + 1) % 4, (i + 3) % 4]) {
            const [jx, jy] = hoeken[j];
            if (door(jx, jy, doel.x, doel.y)) continue;
            weg = Math.min(weg, Math.hypot(hx - p.x, hy - p.y) + Math.hypot(jx - hx, jy - hy) + Math.hypot(doel.x - jx, doel.y - jy));
          }
        }
        if (weg < besteWeg) {
          besteWeg = weg;
          beste = { x: hx, y: hy };
        }
      });
      return beste;
    }
    return doel;
  }

  /** Een nieuwe tent (B6, gemaakt van lappen), met het midden van de tent zelf op (x, y). */
  nieuw(x: number, y: number): Tent {
    const tent = this.maak(x, y, false);
    this.lijst.push(tent);
    return tent;
  }

  /** Een tent die je kunt weghalen (niet de eigen tent) binnen `bereik` van p, of null. */
  bij(p: { x: number; y: number }, bereik: number): Tent | null {
    return this.lijst.find((t) => !t.eigen && totVlak(p.x, p.y, t) <= bereik) ?? null;
  }

  /** Een tent weghalen (niet de eigen tent). Geeft het eten dat erin lag. */
  weg(t: Tent): number {
    if (t.eigen || !this.lijst.includes(t)) return 0;
    t.beeld.beeld.destroy();
    this.lijst.splice(this.lijst.indexOf(t), 1);
    return t.eten;
  }

  /** Testmenu: eten in de tenten leggen. Geeft hoeveel er niet meer in paste. */
  vul(aantal: number): number {
    let over = aantal;
    for (const t of this.lijst) {
      const erin = Math.min(over, instellingen.tent.eten - t.eten);
      if (erin > 0) this.zet(t, t.eten + erin);
      over -= erin;
    }
    return over;
  }

  /** Testmenu (B4): alle tenten leeg. */
  leeg(): void {
    for (const t of this.lijst) this.zet(t, 0);
  }

  /** Game over: de eigen tent blijft staan (leeg), andere tenten verdwijnen. */
  ruimOp(): void {
    for (const t of [...this.lijst]) {
      if (t.eigen) {
        this.zet(t, 0);
        continue;
      }
      t.beeld.beeld.destroy();
      this.lijst.splice(this.lijst.indexOf(t), 1);
    }
  }

  private zet(t: Tent, eten: number): void {
    t.eten = eten;
    t.beeld.zetEten(eten, instellingen.tent.eten);
  }

  private maak(x: number, y: number, eigen: boolean): Tent {
    const { breedte, hoogte } = instellingen.tent;
    const beeld = uiterlijk.tent(this.scene, breedte, hoogte);
    beeld.beeld.setPosition(x, y).setDepth(this.diepte);
    const tent: Tent = {
      x,
      y,
      ax: x - breedte / 2,
      ay: y - hoogte / 2,
      // De blikjes staan rechts vóór de ingang: die strook hoort er ook bij.
      bx: x + breedte / 2 + instellingen.tent.ingangStrook,
      by: y + hoogte / 2,
      vastBx: x + breedte / 2,
      eten: 0,
      slaapplekken: eigen ? 1 : instellingen.tent.slaapplekken,
      eigen,
      beeld,
    };
    this.zet(tent, 0);
    return tent;
  }
}
