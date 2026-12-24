// Tenten (stap B3): slaapplekken.
// Je begint met je eigen tentje naast het kampvuur; dat blijft altijd staan, ook bij game over (besluit 15).
// Later (B6) maak je zelf tenten van lappen; die komen dan ook in deze lijst.
// Sinds 0.15.0 zijn tenten alleen om te slapen: eten gaat in de proviand (Proviand.ts).
// Een tent is vast (sinds 0.11.0): de held en zombies lopen er omheen, niet doorheen. Sinds 0.54.0 slaan zombies een tent
// (of hut) kapot als hij op hun weg naar het vuur staat (gebouwAanval.ts); je eigen tent niet. Een kapotte tent staat in
// `kapot`: er ligt een tekening, wie erin sliep houdt zijn plek, en is de tekening af, dan staat de tent er weer.
// Alleen de tent zelf is vast (0.12.0): tot aan de ingang kun je lopen.
// De strook vóór de ingang hoort wel bij de tent als het om bouwen gaat: daar kan niets anders staan (vrije ingang).
// Een tent kan in elke hoek staan (sinds 0.14.0). Wegduwen en omlopen staan in vastVlak.ts (gedeeld met de proviand);
// daar gaan ook de andere vaste gebouwen in mee (`ook`), zodat iedereen maar op één plek hoeft te vragen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type TentBeeld } from '../uiterlijk/uiterlijk';
import { type Gedraaid, wereld, omhulsel, totGedraaid } from './draai';
import { type VastDeel, duwUitDeel, duwWegVan, omwegVan, vrijVan } from './vastVlak';
import type { BewaardeTent } from './bewaren';
import { maatVan } from './gebouwMaat';

/** Eén tent. */
export interface Tent extends VastDeel {
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel mensen kunnen erin slapen (de eigen tent: alleen de held). */
  slaapplekken: number;
  /** De eigen tent van de held (blijft altijd staan). */
  eigen: boolean;
  beeld: TentBeeld;
  /** Leven (sinds 0.24.0, voor herstellen; sinds 0.54.0 slaan zombies erop als hij in de weg staat). */
  leven: number;
  max: number;
  /** Een houten hut (sinds 0.33.0): sterker, ander plaatje, evenveel slaapplekken. */
  hut?: boolean;
}

export class Tenten {
  readonly lijst: Tent[] = [];
  /** Kapotgeslagen tenten en hutten (sinds 0.54.0), tot hun tekening weer af is. Niet vast, en niemand kan erin slapen. */
  readonly kapot: Tent[] = [];
  /** De andere vaste gebouwen (de proviand), voor wegduwen en omlopen. */
  ook: () => readonly VastDeel[] = () => [];
  /** Nog meer vaste gebouwen (sinds 0.18.1 de wapenkamer). */
  ookMeer: () => readonly VastDeel[] = () => [];
  /** Wat alleen mensen tegenhoudt (sinds 0.53.0, deel J: de vallen; zombies vallen erin). */
  alleenMensen: () => readonly VastDeel[] = () => [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    eigenX: number,
    eigenY: number,
  ) {
    this.lijst.push(this.maak(eigenX, eigenY, true));
  }

  /** De (gedraaide) rechthoeken van alle tenten, met de strook: daar kan niets anders gebouwd worden. */
  get vlakken(): readonly Gedraaid[] {
    return this.lijst.map((t) => t.draai);
  }

  /** Waar een overlevende (plek `nummer`) bij de tent staat: vlak vóór de ingang. */
  standPlek(t: Tent, nummer: number): { x: number; y: number; hoek: number } {
    const { ingangStrook } = instellingen.tent;
    const p = wereld(maatVan('tent').diep / 2 + ingangStrook + 16, (nummer % 2 === 0 ? -1 : 1) * 16, t.draai);
    return { ...p, hoek: t.draai.hoek };
  }

  /**
   * Staat p binnen `straal` van een tent of een ander vast gebouw (sinds 0.48.0, voor de plek van de handelaar)? Er
   * schuift niets.
   */
  raakt(p: { x: number; y: number }, straal: number): boolean {
    for (const delen of [this.lijst, this.ook(), this.ookMeer(), this.alleenMensen()]) {
      for (const t of delen) if (duwUitDeel(t, { x: p.x, y: p.y }, straal)) return true;
    }
    return false;
  }

  /**
   * Niemand loopt door een tent (of een ander vast gebouw): staat p erin, dan schuift hij naar de rand. Een mens (`mens`,
   * sinds 0.53.0) ook niet door een val; een zombie wel (die valt erin).
   */
  duwWeg(p: { x: number; y: number }, straal: number, mens = true): void {
    duwWegVan(this.lijst, p, straal);
    duwWegVan(this.ook(), p, straal);
    duwWegVan(this.ookMeer(), p, straal);
    if (mens) duwWegVan(this.alleenMensen(), p, straal);
  }

  /** Staat p (met `straal` speling) vrij van alle tenten en vaste gebouwen (sinds 0.24.1; sinds 0.53.0 ook van vallen)? */
  vrij(p: { x: number; y: number }, straal: number): boolean {
    return vrijVan(this.lijst, p, straal) && vrijVan(this.ook(), p, straal) && vrijVan(this.ookMeer(), p, straal) && vrijVan(this.alleenMensen(), p, straal);
  }

  /**
   * Op weg naar `doel`: staat er een tent (of ander vast gebouw) tussen, dan eerst naar de beste hoek ervan. Een mens
   * (`mens`, sinds 0.53.0) loopt ook om een val heen.
   */
  omweg(p: { x: number; y: number }, doel: { x: number; y: number }, straal: number, mens = true): { x: number; y: number } {
    return (
      omwegVan(this.lijst, p, doel, straal) ??
      omwegVan(this.ook(), p, doel, straal) ??
      omwegVan(this.ookMeer(), p, doel, straal) ??
      (mens ? omwegVan(this.alleenMensen(), p, doel, straal) : null) ??
      doel
    );
  }

  /** Een nieuwe tent (B6, gemaakt van lappen), met het midden van de tent zelf op (x, y). Sinds 0.33.0 ook een hut. */
  nieuw(x: number, y: number, hoek = 0, hut = false): Tent {
    const tent = this.maak(x, y, false, hoek, hut);
    this.lijst.push(tent);
    return tent;
  }

  /** De tent met zijn midden op (x, y) (sinds 0.33.0, voor een hut die over een tent gebouwd wordt), of null. */
  op(x: number, y: number): Tent | null {
    return this.lijst.find((t) => Math.abs(t.x - x) < 1 && Math.abs(t.y - y) < 1) ?? null;
  }

  /**
   * Een tent wordt een houten hut (sinds 0.33.0): een ander plaatje en meer leven (de schade blijft: evenveel minder
   * leven), evenveel slaapplekken. Wie erin slaapt, blijft erin slapen. Niet de eigen tent.
   */
  wordHut(t: Tent): void {
    if (t.hut || t.eigen || !this.lijst.includes(t)) return;
    const oud = t.beeld.beeld;
    const nieuw = uiterlijk.tent(this.scene, t.draai.hoek, true);
    nieuw.beeld.setPosition(oud.x, oud.y).setRotation(oud.rotation).setDepth(oud.depth);
    oud.destroy();
    t.beeld = nieuw;
    t.hut = true;
    t.slaapplekken = instellingen.hut.slaapplekken;
    const max = instellingen.herstel.hutLeven;
    t.leven = Math.min(max, Math.max(1, t.leven + (max - t.max)));
    t.max = max;
  }

  /** Zombies sloegen hem kapot (sinds 0.54.0): het plaatje is weg, de tent staat in `kapot`. Niet de eigen tent. */
  slaKapot(t: Tent): void {
    if (t.eigen || !this.lijst.includes(t)) return;
    t.beeld.beeld.destroy();
    this.lijst.splice(this.lijst.indexOf(t), 1);
    t.leven = 0;
    this.kapot.push(t);
  }

  /** De kapotte tent met zijn midden op (x, y) (sinds 0.54.0), of null. */
  kapotOp(x: number, y: number): Tent | null {
    return this.kapot.find((t) => Math.abs(t.x - x) < 1 && Math.abs(t.y - y) < 1) ?? null;
  }

  /** Een kapotte tent is opnieuw gebouwd (sinds 0.54.0): dezelfde tent staat er weer, heel (of als hut). */
  maakHeel(t: Tent, hut: boolean): void {
    const plek = this.kapot.indexOf(t);
    if (plek < 0) return;
    this.kapot.splice(plek, 1);
    const nieuw = this.maak(t.x, t.y, false, t.draai.hoek, hut);
    t.beeld = nieuw.beeld;
    t.slaapplekken = nieuw.slaapplekken;
    t.leven = t.max = nieuw.max;
    t.hut = hut || undefined;
    this.lijst.push(t);
  }

  /** De tekening van een kapotte tent is weggehaald (sinds 0.54.0): de tent komt niet meer terug. */
  vergeet(t: Tent): void {
    const plek = this.kapot.indexOf(t);
    if (plek >= 0) this.kapot.splice(plek, 1);
  }

  /** Alle tenten waar iemand bij hoort (sinds 0.54.0): wat er staat, en daarna wat kapot is. In deze volgorde bewaard. */
  get alle(): Tent[] {
    return [...this.lijst, ...this.kapot];
  }

  /** Een tent die je kunt weghalen (niet de eigen tent) binnen `bereik` van p, of null. */
  bij(p: { x: number; y: number }, bereik: number): Tent | null {
    return this.lijst.find((t) => !t.eigen && totGedraaid(p.x, p.y, t.draai) <= bereik) ?? null;
  }

  /** Een tent weghalen (niet de eigen tent). */
  weg(t: Tent): void {
    if (t.eigen || !this.lijst.includes(t)) return;
    t.beeld.beeld.destroy();
    this.lijst.splice(this.lijst.indexOf(t), 1);
  }

  /** Opslaan (sinds 0.25.0): alle tenten (ook de eigen tent, voor zijn leven; sinds 0.54.0 ook de kapotte), in volgorde. */
  bewaar(): BewaardeTent[] {
    const een = (t: Tent, kapot: boolean): BewaardeTent => ({
      x: t.x, y: t.y, hoek: t.draai.hoek, eigen: t.eigen, leven: t.leven, ...(t.hut ? { hut: true } : {}), ...(kapot ? { kapot: true } : {}),
    });
    return [...this.lijst.map((t) => een(t, false)), ...this.kapot.map((t) => een(t, true))];
  }

  /**
   * Een opgeslagen spel: de tenten terug. Geeft per opgeslagen tent de tent die er nu staat (dezelfde volgorde), zodat
   * de overlevenden hun eigen tent terugkrijgen.
   */
  laad(lijst: readonly BewaardeTent[]): Tent[] {
    this.ruimOp();
    const eigen = this.lijst.find((t) => t.eigen);
    return lijst.map((s) => {
      const t = s.eigen && eigen ? eigen : this.nieuw(s.x, s.y, s.hoek, !!s.hut);
      t.leven = Math.min(t.max, Math.max(1, s.leven));
      if (s.kapot === true) this.slaKapot(t);
      return t;
    });
  }

  /** Game over: de eigen tent blijft staan, andere tenten verdwijnen. */
  ruimOp(): void {
    for (const t of [...this.lijst]) {
      if (t.eigen) continue;
      t.beeld.beeld.destroy();
      this.lijst.splice(this.lijst.indexOf(t), 1);
    }
    this.kapot.length = 0;
  }

  private maak(x: number, y: number, eigen: boolean, hoek = 0, hut = false): Tent {
    const { ingangStrook } = instellingen.tent;
    // Sinds 0.28.0: de maat uit gebouwMaten (1 x 1 vakje); diep naar de ingang, breed langs de voorkant.
    const { diep: breedte, breed: hoogte } = maatVan('tent');
    const beeld = uiterlijk.tent(this.scene, hoek, hut);
    beeld.beeld.setPosition(x, y).setRotation(hoek).setDepth(this.diepte);
    const draai: Gedraaid = { cx: x, cy: y, hoek, lax: -breedte / 2, lay: -hoogte / 2, lbx: breedte / 2 + ingangStrook, lby: hoogte / 2 };
    const omtrek = omhulsel(draai);
    const tent: Tent = {
      x,
      y,
      ...omtrek,
      draai,
      vastLbx: breedte / 2,
      slaapplekken: eigen ? 1 : hut ? instellingen.hut.slaapplekken : instellingen.tent.slaapplekken,
      eigen,
      beeld,
      leven: hut ? instellingen.herstel.hutLeven : instellingen.herstel.tentLeven,
      max: hut ? instellingen.herstel.hutLeven : instellingen.herstel.tentLeven,
      ...(hut ? { hut: true } : {}),
    };
    return tent;
  }
}
