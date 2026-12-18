// Tenten (stap B3): slaapplekken, en de plek waar eten bewaard wordt.
// Je begint met je eigen tentje naast het kampvuur; dat blijft altijd staan, ook bij game over (besluit 15).
// In elke tent passen een paar blikjes eten (instellingen.tent.eten). Draagt de held eten en loopt hij langs een tent
// met ruimte, dan legt hij het er vanzelf in. Iedereen eet één keer per dag uit een tent.
// Later (B6) maak je zelf tenten van lappen; die komen dan ook in deze lijst.
// Een tent is vast (sinds 0.11.0): de held en zombies lopen er omheen, niet doorheen. Zombies vallen hem (nog) niet aan.
// Alleen de tent zelf is vast (0.12.0): tot aan de ingang kun je lopen, en over de blikjes ervoor stap je heen.
// De strook vóór de ingang hoort wel bij de tent als het om bouwen gaat: daar kan niets anders staan (vrije ingang).
// Een tent kan in elke hoek staan (sinds 0.14.0). Al het rekenwerk (wegduwen, omlopen, afstand) gebeurt in het eigen
// assenstelsel van de tent (zie draai.ts): daar is hij een rechte rechthoek met de ingang rechts.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type TentBeeld } from '../uiterlijk/uiterlijk';
import type { Vorm } from './Bouwwerken';
import { type Gedraaid, lokaal, wereld, omhulsel, totGedraaid } from './draai';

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
  /** De tent gedraaid: draaipunt (het midden van de tent zelf), hoek, en de rechthoek met de strook (sinds 0.14.0). */
  draai: Gedraaid;
  /** De rechterkant van het vaste deel in het eigen assenstelsel (de tent zelf, zonder de strook vóór de ingang). */
  vastLbx: number;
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

  /** De (gedraaide) rechthoeken van alle tenten, met de strook: daar kan niets anders gebouwd worden. */
  get vlakken(): readonly Gedraaid[] {
    return this.lijst.map((t) => t.draai);
  }

  /**
   * De held (op p) draagt `aantal` eten: ligt er een tent met ruimte binnen bereik, dan legt hij er zoveel in als
   * past. Geeft de tent en hoeveel er in ging, of null.
   */
  legNeer(p: { x: number; y: number }, aantal: number): { tent: Tent; aantal: number } | null {
    if (aantal <= 0) return null;
    const max = instellingen.tent.eten;
    for (const t of this.lijst) {
      if (t.eten >= max || totGedraaid(p.x, p.y, t.draai) > instellingen.tent.legBereik) continue;
      const erin = Math.min(aantal, max - t.eten);
      this.zet(t, t.eten + erin);
      return { tent: t, aantal: erin };
    }
    return null;
  }

  /** Eén eten uit een tent vlak bij p halen om op te eten (sinds 0.12.1). Geeft de tent, of null. */
  pakBij(p: { x: number; y: number }): Tent | null {
    const t = this.lijst.find((x) => x.eten > 0 && totGedraaid(p.x, p.y, x.draai) <= instellingen.tent.legBereik);
    if (!t) return null;
    this.zet(t, t.eten - 1);
    return t;
  }

  /** Overlevenden (B7): één eten om op te eten, eerst uit hun eigen tent `voorkeur`, anders uit een andere. */
  pakVoor(voorkeur: Tent | null): Tent | null {
    const t = voorkeur && voorkeur.eten > 0 && this.lijst.includes(voorkeur) ? voorkeur : this.lijst.find((x) => x.eten > 0);
    if (!t) return null;
    this.zet(t, t.eten - 1);
    return t;
  }

  /** Waar een overlevende (plek `nummer`) bij de tent staat: vlak vóór de ingang, naast de blikjes. */
  standPlek(t: Tent, nummer: number): { x: number; y: number; hoek: number } {
    const { breedte, ingangStrook } = instellingen.tent;
    const p = wereld(breedte / 2 + ingangStrook + 16, (nummer % 2 === 0 ? -1 : 1) * 16, t.draai);
    return { ...p, hoek: t.draai.hoek };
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
      // Snel weg als hij er ver vandaan is (het omhulsel van de gedraaide tent).
      if (p.x < t.ax - straal || p.x > t.bx + straal || p.y < t.ay - straal || p.y > t.by + straal) continue;
      const d = t.draai;
      const q = lokaal(p.x, p.y, d);
      const links = d.lax - straal;
      const rechts = t.vastLbx + straal;
      const boven = d.lay - straal;
      const onder = d.lby + straal;
      if (q.x <= links || q.x >= rechts || q.y <= boven || q.y >= onder) continue;
      const naarLinks = q.x - links;
      const naarRechts = rechts - q.x;
      const naarBoven = q.y - boven;
      const naarOnder = onder - q.y;
      const kleinste = Math.min(naarLinks, naarRechts, naarBoven, naarOnder);
      if (kleinste === naarLinks) q.x = links;
      else if (kleinste === naarRechts) q.x = rechts;
      else if (kleinste === naarBoven) q.y = boven;
      else q.y = onder;
      const terug = wereld(q.x, q.y, d);
      p.x = terug.x;
      p.y = terug.y;
    }
  }

  /**
   * Een zombie op weg naar `doel`: staat er een tent tussen (dichtbij), dan loopt hij eerst naar de hoek van de tent
   * die het minst omloopt. Geeft het punt om naartoe te lopen (het doel zelf als er niets in de weg staat).
   */
  omweg(p: { x: number; y: number }, doel: { x: number; y: number }, straal: number): { x: number; y: number } {
    const marge = straal + 6;
    for (const t of this.lijst) {
      // Alleen als hij er vlakbij is (het omhulsel van de gedraaide tent).
      if (p.x < t.ax - marge - 80 || p.x > t.bx + marge + 80 || p.y < t.ay - marge - 80 || p.y > t.by + marge + 80) continue;
      // Verder rekenen in het eigen assenstelsel van de tent; het antwoord draaien we terug.
      const d = t.draai;
      const pl = lokaal(p.x, p.y, d);
      const dl = lokaal(doel.x, doel.y, d);
      const links = d.lax - marge;
      const rechts = t.vastLbx + marge;
      const boven = d.lay - marge;
      const onder = d.lby + marge;
      // (Een paar beeldpunten speling: wie langs de rand of over een hoek gaat, telt niet als "door de tent".)
      if (!lijnDoorVlak(pl.x, pl.y, dl.x, dl.y, links + 6, boven + 6, rechts - 6, onder - 6)) continue;
      // De hoeken rondom (in volgorde, zodat buren naast elkaar liggen). Via één hoek, of via twee naast elkaar.
      const hoeken: [number, number][] = [[links, boven], [rechts, boven], [rechts, onder], [links, onder]];
      const door = (x1: number, y1: number, x2: number, y2: number) => lijnDoorVlak(x1, y1, x2, y2, links + 6, boven + 6, rechts - 6, onder - 6);
      const beste: { punt: { x: number; y: number } | null } = { punt: null };
      let besteWeg = Infinity;
      hoeken.forEach(([hx, hy], i) => {
        // De hoek waar hij nu al staat telt niet (dan gaat hij door naar de volgende), en een hoek waar je vanaf
        // hier niet bij kunt zonder door de tent te gaan ook niet.
        if (Math.hypot(hx - pl.x, hy - pl.y) < 8 || door(pl.x, pl.y, hx, hy)) return;
        let weg = Infinity;
        if (!door(hx, hy, dl.x, dl.y)) weg = Math.hypot(hx - pl.x, hy - pl.y) + Math.hypot(dl.x - hx, dl.y - hy);
        else {
          for (const j of [(i + 1) % 4, (i + 3) % 4]) {
            const [jx, jy] = hoeken[j];
            if (door(jx, jy, dl.x, dl.y)) continue;
            weg = Math.min(weg, Math.hypot(hx - pl.x, hy - pl.y) + Math.hypot(jx - hx, jy - hy) + Math.hypot(dl.x - jx, dl.y - jy));
          }
        }
        if (weg < besteWeg) {
          besteWeg = weg;
          beste.punt = { x: hx, y: hy };
        }
      });
      return beste.punt ? wereld(beste.punt.x, beste.punt.y, d) : doel;
    }
    return doel;
  }

  /** Een nieuwe tent (B6, gemaakt van lappen), met het midden van de tent zelf op (x, y). */
  nieuw(x: number, y: number, hoek = 0): Tent {
    const tent = this.maak(x, y, false, hoek);
    this.lijst.push(tent);
    return tent;
  }

  /** Een tent die je kunt weghalen (niet de eigen tent) binnen `bereik` van p, of null. */
  bij(p: { x: number; y: number }, bereik: number): Tent | null {
    return this.lijst.find((t) => !t.eigen && totGedraaid(p.x, p.y, t.draai) <= bereik) ?? null;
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

  private maak(x: number, y: number, eigen: boolean, hoek = 0): Tent {
    const { breedte, hoogte, ingangStrook } = instellingen.tent;
    const beeld = uiterlijk.tent(this.scene, breedte, hoogte);
    // De blikjes staan vóór de ingang (in het plaatje rechts): ze draaien mee.
    beeld.beeld.setPosition(x, y).setRotation(hoek).setDepth(this.diepte);
    const draai: Gedraaid = { cx: x, cy: y, hoek, lax: -breedte / 2, lay: -hoogte / 2, lbx: breedte / 2 + ingangStrook, lby: hoogte / 2 };
    const omtrek = omhulsel(draai);
    const tent: Tent = {
      x,
      y,
      ...omtrek,
      draai,
      vastLbx: breedte / 2,
      eten: 0,
      slaapplekken: eigen ? 1 : instellingen.tent.slaapplekken,
      eigen,
      beeld,
    };
    this.zet(tent, 0);
    return tent;
  }
}
