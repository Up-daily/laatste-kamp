// Op de muur lopen (sinds 0.16.0): muren zijn breed genoeg om erop te staan en vanaf te vechten.
//
// Trappen
// - Het spel zet ze zelf (Bouwwerken.zetTrappen: om de instellingen.muur.trapAfstand beeldpunten één, minstens één
//   per getrokken muur). Een trap staat tegen de muur, steekt een stukje uit en loopt langs de muur omlaag.
// - Altijd aan de binnenkant:
//   a. Is de muur deel van een dichte ommuring, dan is de binnenkant de kant die zombies vanaf de rand van de kaart
//      niet kunnen bereiken. Dat rekenen we uit op een raster (vakjes van instellingen.muur.binnenRaster): alle muren
//      (ook tekeningen) zijn dicht, en vanaf de rand van de kaart lopen we alles af wat bereikbaar is. Werkt overal op
//      de kaart, ook bij een klein rondje ver van het vuur. Alleen opnieuw als er muren bij komen of weggaan.
//      Tekeningen tellen mee, zodat een trap niet omklapt als een stuk kapot wordt geslagen of nog gebouwd wordt.
//   b. Bij een open muur (beide kanten bereikbaar, of allebei niet, zoals een muurtje binnen een ommuring): de kant
//      van het dichtstbijzijnde eigen gebouw (vuur, tent, proviand, opslag, ook als tekening).
//   c. In de bouwstand op een trap tikken klapt hem naar de andere kant (\`hand\`).
//   d. Wordt een open muur later dicht, dan draaien de trappen vanzelf mee. Een trap die de speler zelf heeft
//      omgeklapt, blijft staan waar de speler hem zette (hij koos dat bewust); nog een tik zet hem weer om.
// - Een trap is er pas als zijn stuk muur af is; gaat het stuk kapot, dan is de trap weg tot het weer af is.
//
// Lopen
// - Op de grond houden muren je tegen. Loop je een trap op, dan sta je "boven": dan kun je overal lopen waar muur
//   is die af is (en op de trappen), en houden muren, tenten, bomen en het vuur je niet tegen. Je komt er alleen af
//   via de voet van een trap (de onderste helft); elders blijf je op de rand staan. Niet springen.
// - Boven sta je iets hoger: de held ziet er iets groter uit (instellingen.muur.opMuurSchaal).
// - Gaat het stuk onder de held kapot en staat hij nergens anders op, dan komt hij aan de binnenkant van dat stuk
//   op de grond (de kant van de trap: weg van de zombies die het kapot sloegen).
// - Een muurtoren (sinds 0.29.0) staat midden op een stuk muur en steekt aan beide kanten uit: boven kun je over het
//   hele vierkant lopen. Gaat de toren kapot, dan staat de held weer op de muur eronder; gaat ook dat stuk kapot, dan
//   komt hij aan de binnenkant op de grond.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import type { Bouwwerk, Bouwwerken } from './Bouwwerken';
import { landschap } from './landschap';
import { DICHT, Looprooster } from './looprooster';

interface Punt {
  x: number;
  y: number;
}

/** Iemand die op de muur kan staan (de held). */
export interface Klimmer extends Punt {
  readonly straal: number;
  readonly levend: boolean;
  zetHoogte(deel: number): void;
}

/** Waar een trap ligt: het midden, de richting naar boven (van de voet naar de muur toe) en de richting uit de muur. */
export interface TrapVorm {
  stuk: Bouwwerk;
  cx: number;
  cy: number;
  /** Van de voet naar boven (langs de muur). */
  ux: number;
  uy: number;
  /** Uit de muur (naar de kant van de trap). */
  nx: number;
  ny: number;
  lengte: number;
  breedte: number;
}

export class Muurloop {
  /** Staat de held boven (op een muur of een trap)? */
  boven = false;
  /**
   * Het stuk muur onder de held (ook als hij op de trap van dat stuk staat), of null. Staat hij op een muurtoren
   * (sinds 0.29.0), dan is dat de toren: zombies slaan dan de toren.
   */
  stukOnderHeld: Bouwwerk | null = null;
  /** De muurtoren waar de held op staat (sinds 0.29.0), of null. Daar schiet hij verder. */
  opToren: Bouwwerk | null = null;
  /** Hoe lang het laatste uitrekenen van de binnenkant duurde (voor het verslag). */
  rekenMs = 0;
  held: Klimmer | null = null;
  private vormVuil = true;
  private readonly trappen: TrapVorm[] = [];
  private opTrap: TrapVorm | null = null;
  // Het raster voor de binnenkant (één keer gemaakt, daarna hergebruikt).
  private readonly cel = instellingen.muur.binnenRaster;
  private readonly breed = Math.ceil(kaartMaat.breedte / this.cel);
  private readonly hoog = Math.ceil(kaartMaat.hoogte / this.cel);
  private readonly dicht = new Uint8Array(this.breed * this.hoog);
  private readonly bereikt = new Uint8Array(this.breed * this.hoog);
  /**
   * Het looprooster van mensen op de grond (sinds 0.18.1; sinds 0.55.0 in een eigen bestand: looprooster.ts). Om muren,
   * gebouwen, het vuur, rotsen, water en bergen heen, en door een poort (die gaat voor hen open).
   */
  readonly rooster: Looprooster;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bouw: Bouwwerken,
    /** De eigen gebouwen (vuur, tenten, proviand, opslag): voor de kant van een trap bij een open muur. */
    private readonly eigen: () => Punt[],
    private readonly diepte: number,
  ) {
    this.rooster = new Looprooster(
      {
        land: landschap,
        lijnen: (zet) => {
          const muur = instellingen.muur.dikte / 2;
          // Een poort gaat voor mensen open (sinds 0.26.4): voor hen altijd een doorgang.
          for (const b of this.bouw.lijst) if (b.soort === 'muur' && b.af && !b.poort) zet(b.ax, b.ay, b.bx, b.by, muur, false);
          // Droge grachten (sinds 0.50.0): daar lopen mensen omheen, of over een brug.
          for (const b of this.bouw.droogGrachten) zet(b.ax, b.ay, b.bx, b.by, instellingen.gracht.breedte / 2, true);
        },
        muurTussen: (ax, ay, bx, by) => this.bouw.muurTussen(ax, ay, bx, by, true),
      },
      this.cel,
      this.breed,
      this.hoog,
      instellingen.overlevenden.straal + 4,
      instellingen.overlevenden.straal,
    );
  }

  /** Er kwamen muren bij of gingen er weg: bij de volgende stap de binnenkant opnieuw uitrekenen. */
  vormVeranderd(): void {
    this.vormVuil = true;
    this.rooster.veranderd();
  }

  /** Een poort ging open of dicht: het looprooster opnieuw (de binnenkant blijft gelijk). */
  grondVeranderd(): void {
    this.rooster.veranderd();
  }

  /** Kan iemand op de grond recht van a naar b lopen (sinds 0.26.4)? Een poort telt als doorgang. */
  vrijePad(a: Punt, b: Punt): boolean {
    return this.rooster.vrijePad(a, b);
  }

  /**
   * Een route op de grond van `van` naar `naar` (zonder `van`, met `naar` als laatste punt), of null als er geen weg is.
   * Zie looprooster.ts.
   */
  grondRoute(van: Punt, naar: Punt): Punt[] | null {
    return this.rooster.zoek(van, naar)?.punten ?? null;
  }

  /** Elke stap: alleen als er iets aan de muren veranderde, de kanten van de trappen opnieuw uitrekenen. */
  werkBij(): void {
    if (!this.vormVuil) return;
    this.vormVuil = false;
    this.rekenKanten();
  }

  /** Een stuk muur is af (trap tonen) of kapot/weg (trap weg; staat de held erop, dan komt hij eraf). */
  stukStaat(b: Bouwwerk, kapot: boolean): void {
    this.rooster.veranderd();
    this.toonTrap(b);
    if (kapot) this.misschienEraf(b);
  }

  /** Game over: niemand op de muur. */
  ruimOp(): void {
    this.boven = false;
    this.opTrap = null;
    this.stukOnderHeld = null;
    this.opToren = null;
    this.held?.zetHoogte(0);
    this.trappen.length = 0;
  }

  /** Alle trappen die er nu staan (stuk af), voor de overlevenden (sinds 0.17.0). */
  get alleTrappen(): readonly TrapVorm[] {
    return this.trappen;
  }

  /** Waar je op de grond bij de voet van een trap staat (een stapje ervoor). */
  trapVoet(t: TrapVorm): Punt {
    const terug = 6;
    return { x: t.cx - t.ux * (t.lengte / 2 + terug), y: t.cy - t.uy * (t.lengte / 2 + terug) };
  }

  /** Waar de trap bovenaan op de muur uitkomt (op de middellijn van het stuk, ter hoogte van de bovenkant van de trap). */
  trapTop(t: TrapVorm): Punt {
    // Op de middellijn van de muur, ter hoogte van het bovenste stuk van de trap.
    const x = t.cx + t.ux * (t.lengte / 2 - 8) - t.nx * (t.breedte / 2 + instellingen.muur.dikte / 2);
    const y = t.cy + t.uy * (t.lengte / 2 - 8) - t.ny * (t.breedte / 2 + instellingen.muur.dikte / 2);
    return { x, y };
  }

  /**
   * Gaat stuk b kapot onder iemand op p (met straal): waar komt hij op de grond? Aan de binnenkant: de kant van de
   * trap van dat stuk, of bij een stuk zonder trap de kant die zombies niet kunnen bereiken (sinds 0.16.0).
   */
  landPlek(b: Bouwwerk, p: Punt, straal: number): Punt {
    const half = instellingen.muur.dikte / 2;
    const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const dx = (b.bx - b.ax) / lengte;
    const dy = (b.by - b.ay) / lengte;
    const kant = b.trap ? (b.trap.hand ?? b.trap.kant) : this.binnenKant(b);
    const t = Phaser.Math.Clamp((p.x - b.ax) * dx + (p.y - b.ay) * dy, 0, lengte);
    const afstand = half + straal + 2;
    return { x: b.ax + dx * t - dy * kant * afstand, y: b.ay + dy * t + dx * kant * afstand };
  }

  /** Bouwstand: ligt er een trap bij p (binnen \`bereik\`)? Dan klapt hij om. Geeft true als er een trap omklapte. */
  klapTrapBij(p: Punt, bereik: number): boolean {
    let beste: TrapVorm | null = null;
    let afstand = bereik;
    for (const t of this.trappen) {
      const d = Math.hypot(p.x - t.cx, p.y - t.cy);
      if (d <= afstand) {
        afstand = d;
        beste = t;
      }
    }
    const trap = beste?.stuk.trap;
    if (!beste || !trap) return false;
    trap.hand = (-(trap.hand ?? trap.kant)) as 1 | -1;
    this.toonTrap(beste.stuk);
    return true;
  }

  // ---------------------------------------------------------------- de held

  /**
   * Na het lopen van de held (vóór botsen): op een trap stappen, boven blijven, of via de voet van een trap eraf.
   * Geeft true als hij boven staat: dan houden muren, tenten, bomen en het vuur hem niet tegen.
   */
  houdBij(h: Klimmer): boolean {
    // Dood (hij ligt waar hij viel) of net teruggezet: op de grond.
    if (!h.levend) return this.boven ? this.naarGrond(h) : false;
    const half = instellingen.muur.dikte / 2;
    const opMuur = half - instellingen.muur.opMuurMarge;
    if (!this.boven) {
      // Op de grond: loopt hij een trap in (het deel naast de muur), dan gaat hij omhoog.
      const t = this.trapOnder(h, 0);
      if (!t) return false;
      this.boven = true;
      this.opTrap = t;
    }
    // Op een muurtoren (sinds 0.29.0): het hele vierkant, tot vlak bij de rand.
    const toren = this.bouw.torenOnder(h, instellingen.muur.opMuurMarge);
    this.opToren = toren;
    if (toren) {
      this.opTrap = null;
      this.stukOnderHeld = toren;
      // (Op de toren nog iets groter dan op de muur; sinds 0.38.0.)
      h.zetHoogte((instellingen.muurtoren.opTorenSchaal - 1) / (instellingen.muur.opMuurSchaal - 1));
      return true;
    }
    const stuk = this.bouw.stukOnder(h, opMuur);
    if (stuk) {
      this.opTrap = null;
      this.stukOnderHeld = stuk;
      h.zetHoogte(1);
      return true;
    }
    const t = this.trapOnder(h, -half);
    if (t) {
      this.opTrap = t;
      this.stukOnderHeld = t.stuk;
      h.zetHoogte(0.25 + 0.75 * Phaser.Math.Clamp(this.langs(h, t) / t.lengte, 0, 1));
      return true;
    }
    // Buiten de muur en de trappen. Kwam hij van het onderste deel van een trap? Dan stapt hij er gewoon af.
    if (this.opTrap && this.langs(h, this.opTrap) < this.opTrap.lengte * 0.5) return this.naarGrond(h);
    // Anders blijft hij op de rand staan: terug naar het dichtstbijzijnde punt van de muur of een trap.
    const plek = this.dichtsteBovenPlek(h, opMuur);
    if (!plek) return this.naarGrond(h); // niets meer om op te staan (bijvoorbeeld na "Opnieuw")
    h.x = plek.x;
    h.y = plek.y;
    return true;
  }

  private naarGrond(h: Klimmer): false {
    this.boven = false;
    this.opTrap = null;
    this.stukOnderHeld = null;
    this.opToren = null;
    h.zetHoogte(0);
    return false;
  }

  /** Het stuk onder de held ging kapot: staat hij nergens anders meer op, dan komt hij aan de binnenkant op de grond. */
  private misschienEraf(b: Bouwwerk): void {
    const h = this.held;
    if (!h || !this.boven || (this.stukOnderHeld !== b && this.opTrap?.stuk !== b)) return;
    const half = instellingen.muur.dikte / 2;
    if (b.soort === 'muurtoren') {
      // De muurtoren is kapot of weg (sinds 0.29.0). Staat het stuk muur eronder nog, dan staat hij weer op de muur;
      // anders komt hij aan de binnenkant van dat stuk op de grond.
      this.opToren = null;
      const drager = b.drager;
      const plek = !drager || drager.af ? this.dichtsteBovenPlek(h, half - instellingen.muur.opMuurMarge) : null;
      if (plek) {
        h.x = plek.x;
        h.y = plek.y;
        this.stukOnderHeld = this.bouw.stukOnder(h, half) ?? drager ?? null;
        return;
      }
      const land = drager ? this.landPlek(drager, h, h.straal) : { x: h.x, y: h.y };
      h.x = land.x;
      h.y = land.y;
      this.naarGrond(h);
      return;
    }
    const ander = this.bouw.stukOnder(h, half - instellingen.muur.opMuurMarge) ?? this.trapOnder(h, -half)?.stuk ?? null;
    if (ander) {
      this.stukOnderHeld = ander;
      return;
    }
    const plek = this.landPlek(b, h, h.straal);
    h.x = plek.x;
    h.y = plek.y;
    this.naarGrond(h);
  }

  /** De trap waar p in staat (\`binnen\`: zo ver telt de muur zelf mee; 0 = alleen naast de muur), of null. */
  private trapOnder(p: Punt, binnen: number): TrapVorm | null {
    for (const t of this.trappen) {
      const langs = this.langs(p, t);
      if (langs < 0 || langs > t.lengte) continue;
      const uit = this.uit(p, t);
      if (uit >= binnen && uit <= t.breedte) return t;
    }
    return null;
  }

  /** Hoe ver langs de trap (0 = de voet, lengte = boven). */
  private langs(p: Punt, t: TrapVorm): number {
    return (p.x - t.cx) * t.ux + (p.y - t.cy) * t.uy + t.lengte / 2;
  }

  /** Hoe ver uit de muur (0 = tegen de muur, breedte = de buitenrand van de trap; negatief = op de muur). */
  private uit(p: Punt, t: TrapVorm): number {
    return (p.x - t.cx) * t.nx + (p.y - t.cy) * t.ny + t.breedte / 2;
  }

  /** Het dichtstbijzijnde punt boven (op een stuk muur dat af is, of op een trap), als dat er vlakbij is. */
  private dichtsteBovenPlek(h: Klimmer, opMuur: number): Punt | null {
    let beste: Punt | null = null;
    let afstand = 40;
    // Een muurtoren (sinds 0.29.0) telt ook als plek om op te staan.
    const toren = this.bouw.torenPlek(h, instellingen.muur.opMuurMarge, afstand);
    if (toren) {
      beste = toren;
      afstand = Math.hypot(h.x - toren.x, h.y - toren.y);
    }
    const stuk = this.bouw.stukOnder(h, opMuur + 40);
    if (stuk) {
      const lengte2 = (stuk.bx - stuk.ax) ** 2 + (stuk.by - stuk.ay) ** 2 || 1;
      const t = Phaser.Math.Clamp(((h.x - stuk.ax) * (stuk.bx - stuk.ax) + (h.y - stuk.ay) * (stuk.by - stuk.ay)) / lengte2, 0, 1);
      const px = stuk.ax + (stuk.bx - stuk.ax) * t;
      const py = stuk.ay + (stuk.by - stuk.ay) * t;
      const d = Math.hypot(h.x - px, h.y - py) || 1;
      const plek = { x: px + ((h.x - px) / d) * opMuur, y: py + ((h.y - py) / d) * opMuur };
      const a = Math.hypot(h.x - plek.x, h.y - plek.y);
      if (!toren || a < afstand) {
        afstand = a;
        beste = plek;
      }
    }
    const half = instellingen.muur.dikte / 2;
    for (const t of this.trappen) {
      const langs = Phaser.Math.Clamp(this.langs(h, t), 0, t.lengte);
      const uit = Phaser.Math.Clamp(this.uit(h, t), -half, t.breedte);
      const x = t.cx + t.ux * (langs - t.lengte / 2) + t.nx * (uit - t.breedte / 2);
      const y = t.cy + t.uy * (langs - t.lengte / 2) + t.ny * (uit - t.breedte / 2);
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < afstand) {
        afstand = d;
        beste = { x, y };
      }
    }
    return beste;
  }

  // ---------------------------------------------------------------- trappen en de binnenkant

  /** Het plaatje van de trap van stuk b: alleen als het stuk af is, aan de goede kant. */
  private toonTrap(b: Bouwwerk): void {
    const trap = b.trap;
    if (!trap) return;
    const plek = this.trappen.findIndex((t) => t.stuk === b);
    if (plek >= 0) this.trappen.splice(plek, 1);
    if (!b.af || !this.bouw.lijst.includes(b)) {
      trap.beeld?.setVisible(false);
      trap.overloop?.setVisible(false);
      return;
    }
    const vorm = this.trapVorm(b, trap.hand ?? trap.kant);
    this.trappen.push(vorm);
    trap.beeld ??= uiterlijk.trap(this.scene, vorm.lengte, vorm.breedte).setDepth(this.diepte - 0.05);
    // In het plaatje loopt x van de voet naar boven en y uit de muur: draai x naar "omhoog", en spiegel als y dan
    // de verkeerde kant op wijst.
    const hoek = Math.atan2(vorm.uy, vorm.ux);
    const spiegel = -vorm.uy * vorm.nx + vorm.ux * vorm.ny < 0;
    trap.beeld.setPosition(vorm.cx, vorm.cy).setRotation(hoek).setFlipY(spiegel).setVisible(true);
    // De overloop (sinds 0.23.0): een vierkant blokje bovenaan, op de muur, waar de trap op de loopbrug uitkomt. Zo zie
    // je welke kant omhoog gaat (het blokje) en welke kant op de grond staat (de voet).
    const maat = Math.min(vorm.breedte, instellingen.muur.dikte - 6);
    trap.overloop ??= uiterlijk.overloop(this.scene, maat).setDepth(this.diepte + 0.05);
    const top = vorm.lengte / 2 - maat / 2;
    const naarMuur = vorm.breedte / 2 + maat / 2 - 2;
    trap.overloop.setPosition(vorm.cx + vorm.ux * top - vorm.nx * naarMuur, vorm.cy + vorm.uy * top - vorm.ny * naarMuur).setRotation(hoek).setVisible(true);
  }

  private trapVorm(b: Bouwwerk, kant: 1 | -1): TrapVorm {
    const { dikte, trapLengte, trapBreedte } = instellingen.muur;
    const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const dx = (b.bx - b.ax) / lengte;
    const dy = (b.by - b.ay) / lengte;
    const nx = -dy * kant;
    const ny = dx * kant;
    const uit = dikte / 2 + trapBreedte / 2;
    return {
      stuk: b,
      cx: (b.ax + b.bx) / 2 + nx * uit,
      cy: (b.ay + b.by) / 2 + ny * uit,
      // De voet ligt aan de kant van b, boven is aan de kant van a.
      ux: -dx,
      uy: -dy,
      nx,
      ny,
      lengte: Math.min(trapLengte, Math.round(lengte - 8)),
      breedte: trapBreedte,
    };
  }

  /** De kant (+1 of -1) van het stuk waar het dichtstbijzijnde eigen gebouw ligt. */
  private kantNaarGebouw(b: Bouwwerk): 1 | -1 {
    const mx = (b.ax + b.bx) / 2;
    const my = (b.ay + b.by) / 2;
    let beste: Punt | null = null;
    let afstand = Infinity;
    for (const g of this.eigen()) {
      const d = (g.x - mx) ** 2 + (g.y - my) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = g;
      }
    }
    if (!beste) return 1;
    // Links van a naar b is (-dy, dx).
    const links = -(b.by - b.ay) * (beste.x - mx) + (b.bx - b.ax) * (beste.y - my);
    return links >= 0 ? 1 : -1;
  }

  /**
   * De binnenkant van elke trap uitrekenen (alleen als er muren bij kwamen of weggingen):
   * 1. alle muren (ook tekeningen) dicht op het raster, met wat marge zodat er nergens een kier tussen zit;
   * 2. vanaf de rand van de kaart aflopen wat bereikbaar is (naar boven, onder, links en rechts);
   * 3. per trap: aan welke kant van zijn stuk is het niet bereikbaar?
   */
  private rekenKanten(): void {
    const begin = performance.now();
    const muren = this.bouw.lijst.filter((b) => b.soort === 'muur');
    const metTrap = muren.filter((b) => b.trap);
    // De lijst opnieuw opbouwen (toonTrap hieronder zet elke trap van een stuk dat af is er weer in): zo blijven er
    // geen trappen achter van muren die weg zijn.
    this.trappen.length = 0;
    if (metTrap.length > 0) {
      const { cel, breed, hoog, dicht, bereikt } = this;
      const rij = this.rooster.rij;
      // Rivier en berg zijn dicht (sinds 0.26.0): een ring van muur plus berg of rivier is ook een dichte ommuring.
      const land = this.rooster.landVakken();
      for (let i = 0; i < land.length; i++) dicht[i] = land[i] === DICHT ? 1 : 0;
      bereikt.fill(0);
      const half = instellingen.muur.dikte / 2;
      const r = half + cel * 0.75;
      for (const b of muren) {
        const x0 = Math.max(0, Math.floor((Math.min(b.ax, b.bx) - r) / cel));
        const x1 = Math.min(breed - 1, Math.floor((Math.max(b.ax, b.bx) + r) / cel));
        const y0 = Math.max(0, Math.floor((Math.min(b.ay, b.by) - r) / cel));
        const y1 = Math.min(hoog - 1, Math.floor((Math.max(b.ay, b.by) + r) / cel));
        const lx = b.bx - b.ax;
        const ly = b.by - b.ay;
        const l2 = lx * lx + ly * ly || 1;
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const px = (x + 0.5) * cel;
            const py = (y + 0.5) * cel;
            const t = Phaser.Math.Clamp(((px - b.ax) * lx + (py - b.ay) * ly) / l2, 0, 1);
            const ex = px - (b.ax + lx * t);
            const ey = py - (b.ay + ly * t);
            if (ex * ex + ey * ey <= r * r) dicht[y * breed + x] = 1;
          }
        }
      }
      // Aflopen vanaf de rand.
      let kop = 0;
      let staart = 0;
      const zet = (i: number) => {
        if (dicht[i] || bereikt[i]) return;
        bereikt[i] = 1;
        rij[staart++] = i;
      };
      for (let x = 0; x < breed; x++) {
        zet(x);
        zet((hoog - 1) * breed + x);
      }
      for (let y = 0; y < hoog; y++) {
        zet(y * breed);
        zet(y * breed + breed - 1);
      }
      while (kop < staart) {
        const i = rij[kop++];
        const x = i % breed;
        if (x > 0) zet(i - 1);
        if (x < breed - 1) zet(i + 1);
        if (i >= breed) zet(i - breed);
        if (i < (hoog - 1) * breed) zet(i + breed);
      }
      for (const b of metTrap) {
        const trap = b.trap;
        if (!trap) continue;
        trap.kant = this.binnenKant(b);
      }
    }
    for (const b of metTrap) this.toonTrap(b);
    this.rekenMs = performance.now() - begin;
  }

  /** De binnenkant van een stuk zonder trap: de kant die zombies niet kunnen bereiken, anders die van een eigen gebouw. */
  private binnenKant(b: Bouwwerk): 1 | -1 {
    const links = this.bereikbaar(b, 1);
    const rechts = this.bereikbaar(b, -1);
    return links !== rechts ? (links ? -1 : 1) : this.kantNaarGebouw(b);
  }

  /** Kunnen zombies vanaf de rand van de kaart bij deze kant (+1 links, -1 rechts) van het stuk komen? */
  private bereikbaar(b: Bouwwerk, kant: 1 | -1): boolean {
    const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
    const nx = (-(b.by - b.ay) / lengte) * kant;
    const ny = ((b.bx - b.ax) / lengte) * kant;
    const mx = (b.ax + b.bx) / 2;
    const my = (b.ay + b.by) / 2;
    const half = instellingen.muur.dikte / 2;
    // Een stukje van de muur af kijken; ligt dat vakje nog in de (verbrede) muur, dan iets verder.
    for (let stap = 0; stap < 8; stap++) {
      const afstand = half + this.cel + stap * (this.cel / 2);
      const x = Math.floor((mx + nx * afstand) / this.cel);
      const y = Math.floor((my + ny * afstand) / this.cel);
      if (x < 0 || y < 0 || x >= this.breed || y >= this.hoog) return true;
      const i = y * this.breed + x;
      if (!this.dicht[i]) return this.bereikt[i] === 1;
    }
    return true;
  }
}
