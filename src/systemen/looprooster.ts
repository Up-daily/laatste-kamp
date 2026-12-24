// Het looprooster van de mensen (sinds 0.26.4; sinds 0.55.0 in een eigen bestand, zuiniger en met krappe vakjes).
// Hierop zoeken overlevenden (en de handelaar) hun weg: om muren, gebouwen, het vuur, rotsen, water en bergen heen, en
// door een poort (die gaat voor hen open).
//
// Volgens WERKAFSPRAKEN punt 10: gewone TypeScript zonder Phaser. Wat er op de kaart staat komt binnen via `LoopBron` en
// `LoopVast`; de uitkomst is een lijst punten.
//
// Zo werkt het:
// - De kaart is verdeeld in vakjes. Een vakje is vrij, dicht of krap. Krap = vlak langs iets (tussen een tent en een muur,
//   een randje langs het water): iemand past er net langs. Een gewone route gaat alleen door vrije vakjes. Is er zo geen
//   weg, dan mag hij ook door krappe vakjes: liever even wurmen dan blijven staan. (Een gat tussen twee gebouwen waar
//   iemand echt niet door past, is dicht.)
// - Vrije vakjes die aan elkaar vastzitten, vormen een gebied (gebieden.ts). Liggen twee plekken niet in hetzelfde gebied,
//   dan is er geen weg; dat weten we meteen, zonder te zoeken.
// - Alles wordt alleen opnieuw gevuld als er iets verandert (een muur af of kapot, een gebouw erbij, een brug). `versie`
//   telt dat: wie nog een route heeft van een oudere versie, kijkt of die nog vrij is (routeVrij).

import { Gebieden } from './gebieden';
import { LandRaster, type LandBron, type Vlak } from './landraster';
import type { VastDeel } from './vastVlak';

interface Punt {
  x: number;
  y: number;
}

/** Vaste dingen waar mensen omheen lopen: gebouwen, het vuur en de rotsen (sinds 0.26.4). */
export interface LoopVast {
  /** De vaste delen (tenten, proviand, wapenkamers en taakgebouwen die af zijn). */
  delen(): readonly (readonly VastDeel[])[];
  /** Ronde vaste dingen (het vuur, de rotsen). */
  rondjes(): readonly { x: number; y: number; r: number }[];
  /** Verandert als er een gebouw bij komt, weggaat of verschuift (goedkoop). */
  kenmerk(): number;
}

/** Wat het rooster verder van de kaart moet weten. */
export interface LoopBron {
  /** Rivier, meer en berg. `versie` verandert als er een brug, kanaal of tunnel bij komt of weggaat. */
  land: LandBron & { opBrug(x: number, y: number): boolean; inTunnel(x: number, y: number): boolean };
  /**
   * Alles in een lijn waar mensen niet doorheen lopen: stukken muur die af zijn (een poort niet) en droge grachten. `half`
   * is de halve breedte; `brug`: waar een brug ligt, is hij wel begaanbaar.
   */
  lijnen(zet: (ax: number, ay: number, bx: number, by: number, half: number, brug: boolean) => void): void;
  /** Staat er een muur tussen deze twee punten (een poort telt als doorgang)? */
  muurTussen(ax: number, ay: number, bx: number, by: number): boolean;
}

/** Een gevonden route: de punten (zonder het begin, met het doel als laatste), en of hij door krappe vakjes gaat. */
export interface LoopRoute {
  punten: Punt[];
  krap: boolean;
}

export const VRIJ = 0;
export const DICHT = 1;
export const KRAP = 2;

/** Zo dicht (beeldpunten) bij een muur, gebouw of rots is een vakje echt dicht; daarbuiten (tot `ruimte`) is het krap. */
const DICHT_RAND = 2;
/** Een krap vakje telt bij het zoeken als zoveel gewone vakjes (alleen als er geen gewone weg is). */
const KRAP_KOST = 4;
/** Zoveel vakjes ver zoeken we naar een plek om te beginnen (of te eindigen) als iemand in iets dichts staat. */
const ZOEK_RING = 4;

export class Looprooster {
  /** Per vakje: VRIJ, DICHT of KRAP. */
  readonly vakken: Uint8Array;
  /** Hoe vaak het rooster gevuld is (gaat omhoog als er iets veranderde), en hoe vaak er een route is gezocht. */
  versie = 0;
  routeKeer = 0;
  /** Hoe lang het laatste vullen duurde (ms, voor het meten). */
  vulMs = 0;
  vast: LoopVast | null = null;
  /** Een kladlijst van alle vakjes (bij het zoeken). */
  private readonly rij: Int32Array;
  private vuil = true;
  private kenmerk = NaN;
  /** Rivier, meer en berg: per vakje of het hard is, en hetzelfde met de randjes ernaast (DICHT, KRAP of VRIJ). */
  private readonly landRaster: LandRaster;
  private readonly land: Uint8Array;
  /** Bij het vullen: hoe ver het dichtstbijzijnde gebouw van dit vakje staat en aan welke kant (zie zetNaast); 0: geen vlakbij. */
  private readonly naast: Uint16Array;
  /** Welke vrije vakjes aan elkaar vastzitten; en hetzelfde met de krappe vakjes erbij (alleen gemaakt als het nodig is). */
  private readonly gebieden: Gebieden;
  private krapGebieden: Gebieden | null = null;
  private krapVersie = -1;
  /** Bij het zoeken: vanaf welk vakje je hier kwam (-1: nog niet geweest). Na elke zoektocht weer leeg. */
  private readonly vorige: Int32Array;
  private kost: Int32Array | null = null;

  constructor(
    private readonly bron: LoopBron,
    /** Zo groot is een vakje, en zoveel vakjes breed en hoog is de kaart. */
    readonly cel: number,
    readonly breed: number,
    readonly hoog: number,
    /** Zoveel ruimte houdt een gewone route van een gebouw (de halve breedte van een mens en een beetje). */
    private readonly ruimte: number,
    /** De halve breedte van een mens: tussen twee gebouwen past hij alleen als er twee keer zoveel ruimte is. */
    private readonly straal: number,
  ) {
    const n = breed * hoog;
    this.vakken = new Uint8Array(n);
    this.land = new Uint8Array(n);
    this.naast = new Uint16Array(n);
    this.rij = new Int32Array(n);
    this.gebieden = new Gebieden(breed, hoog);
    this.vorige = new Int32Array(n).fill(-1);
    // (Het hele land één keer, bij het laden; daarna alleen nog waar een brug, kanaal of tunnel komt of weggaat.)
    this.landRaster = new LandRaster(bron.land, cel, breed, hoog);
    this.landRaster.bij();
    this.zetLand({ x0: 0, y0: 0, x1: breed - 1, y1: hoog - 1 });
  }

  /** Er is iets veranderd (een muur af of kapot, een poort, een brug): bij het volgende gebruik opnieuw vullen. */
  veranderd(): void {
    this.vuil = true;
  }

  /** Bijwerken als er iets veranderd is (ook als er een gebouw bij kwam of wegging). Geeft de versie. */
  bij(): number {
    const k = this.vast ? this.vast.kenmerk() : 0;
    if (k !== this.kenmerk) {
      this.kenmerk = k;
      this.vuil = true;
    }
    if (this.vuil) this.vul();
    return this.versie;
  }

  /** Kan iemand recht van a naar b lopen, zonder ergens tegenaan te komen (een poort telt als doorgang)? */
  vrijePad(a: Punt, b: Punt): boolean {
    this.bij();
    return this.lijnVrij(a, b, false);
  }

  /** Is elk recht stuk van deze route nog vrij (er kan intussen iets gebouwd zijn)? */
  routeVrij(van: Punt, punten: readonly Punt[], krap: boolean): boolean {
    let hier = van;
    for (const p of punten) {
      if (!this.lijnVrij(hier, p, krap)) return false;
      hier = p;
    }
    return true;
  }

  /** Is er een weg van a naar b (zonder hem te zoeken: alleen kijken of ze in hetzelfde gebied liggen)? */
  kanKomen(van: Punt, naar: Punt): boolean {
    this.bij();
    const eind = this.vakBij(van, naar);
    const begin = this.vakBij(naar, van);
    if (eind < 0 || begin < 0) return false;
    return this.zelfdeGebied(this.uitKrap(eind).at(-1), this.uitKrap(begin).at(-1)) || this.zelfdeKrap(eind, begin);
  }

  /**
   * Een route van `van` naar `naar`: eerst door vrije vakjes; is er zo geen weg, dan ook door krappe. Daarna worden het
   * rechte stukken waar dat kan. Null als er geen weg is.
   */
  zoek(van: Punt, naar: Punt): LoopRoute | null {
    this.routeKeer++;
    this.bij();
    // Staat hij zelf in iets dichts (een gebouw kwam om hem heen), of ligt het doel in iets dichts (vlak tegen een muur,
    // midden in een gebouw)? Dan het beste vakje ernaast; het laatste stukje loopt hij recht.
    const eind = this.vakBij(van, naar);
    const begin = this.vakBij(naar, van);
    if (eind < 0 || begin < 0) return null;
    const heen = this.uitKrap(eind);
    const terug = this.uitKrap(begin);
    const e = heen.at(-1);
    const b = terug.at(-1);
    const punten: Punt[] = [];
    // (Zijn eigen vakje hoeft er niet bij: daar staat hij al.)
    const midden = (i: number) => this.midden(i);
    const eigen = (i: number) => i !== this.vakVan(van);
    const doel = { x: naar.x, y: naar.y };
    if (e !== undefined && b !== undefined && this.zelfdeGebied(e, b)) {
      // Eerst uit het smalle stuk waar hij staat, dan door het vrije, en het laatste stukje weer door het smalle.
      let hier = this.recht(punten, van, heen.filter(eigen).map(midden), true);
      const pad = this.zoekVrij(b, e).map(midden);
      terug.reverse();
      const slot = terug.length > 1 || begin !== this.vakVan(naar);
      if (slot && b !== e) pad.push(this.midden(b));
      hier = this.recht(punten, hier, slot ? pad : [...pad, doel], false);
      if (slot) this.recht(punten, hier, [...terug.slice(1).map(midden), doel], true);
      return { punten, krap: false };
    }
    if (!this.zelfdeKrap(eind, begin)) return null;
    const pad = [eind, ...this.zoekKrap(begin, eind)].filter(eigen);
    if (begin !== eind && begin !== this.vakVan(naar)) pad.push(begin);
    this.recht(punten, van, [...pad.map(midden), doel], true);
    return { punten, krap: true };
  }

  /** Per vakje: 1 waar rivier, meer of berg is (een brug en een tunnel niet), 0 waar niet. */
  hardLand(): Uint8Array {
    this.landVakken();
    return this.landRaster.hard;
  }

  /**
   * Rivier, meer en berg op dit rooster: dicht, en de vakjes ernaast krap (daar duwt het water iemand een stukje terug).
   * Een brug en een tunnel zijn over hun hele breedte vrij. Na een brug, kanaal of tunnel alleen de vakjes daar opnieuw.
   */
  private landVakken(): Uint8Array {
    for (const v of this.landRaster.bij()) this.zetLand(v);
    return this.land;
  }

  /** De vakjes in dit stuk (en eromheen) opnieuw: dicht, krap of vrij. */
  private zetLand(v: Vlak): void {
    const { land, cel, breed, hoog } = this;
    const { hard } = this.landRaster;
    const bron = this.bron.land;
    for (let y = Math.max(0, v.y0 - 1); y <= Math.min(hoog - 1, v.y1 + 1); y++) {
      for (let x = Math.max(0, v.x0 - 1); x <= Math.min(breed - 1, v.x1 + 1); x++) {
        const i = y * breed + x;
        if (hard[i]) land[i] = DICHT;
        else if (!this.naastHard(x, y)) land[i] = VRIJ;
        else land[i] = bron.opBrug((x + 0.5) * cel, (y + 0.5) * cel) || bron.inTunnel((x + 0.5) * cel, (y + 0.5) * cel) ? VRIJ : KRAP;
      }
    }
  }

  private naastHard(x: number, y: number): boolean {
    const { breed, hoog } = this;
    const { hard } = this.landRaster;
    for (let vy = Math.max(0, y - 1); vy <= Math.min(hoog - 1, y + 1); vy++) {
      for (let vx = Math.max(0, x - 1); vx <= Math.min(breed - 1, x + 1); vx++) if (hard[vy * breed + vx]) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- vullen

  private vul(): void {
    const begin = performance.now();
    this.vuil = false;
    this.versie++;
    this.vakken.set(this.landVakken());
    this.bron.lijnen((ax, ay, bx, by, half, brug) => this.zetLijn(ax, ay, bx, by, half, brug));
    if (this.vast) {
      this.naast.fill(0);
      for (const delen of this.vast.delen()) for (const d of delen) this.zetDeel(d);
      for (const c of this.vast.rondjes()) this.zetRond(c.x, c.y, c.r);
    }
    this.gebieden.vul(this.vakken, 1 << VRIJ);
    this.vulMs = performance.now() - begin;
  }

  private zet(i: number, dicht: boolean): void {
    if (dicht) this.vakken[i] = DICHT;
    else if (this.vakken[i] === VRIJ) this.vakken[i] = KRAP;
  }

  /**
   * Een vakje op `uit` beeldpunten van een gebouw, rots of het vuur; (nx, ny) wijst van dat ding naar het vakje. Staat er
   * aan de overkant ook iets, dan is het vakje dicht als een mens er niet tussen past. (Bewaard als afstand x 16 + richting.)
   */
  private zetNaast(i: number, uit: number, nx: number, ny: number): void {
    const kant = Math.round((Math.atan2(ny, nx) / Math.PI) * 8) & 15;
    const ander = this.naast[i];
    const draai = Math.abs((ander & 15) - kant);
    const past = ander === 0 || Math.min(draai, 16 - draai) < 6 || (ander >> 4) - 1 + uit >= this.straal * 2;
    this.zet(i, uit < DICHT_RAND || !past);
    const d = Math.max(0, Math.floor(uit)) + 1;
    if (ander === 0 || d < ander >> 4) this.naast[i] = d * 16 + kant;
  }

  /** Een stuk muur of gracht: dicht binnen de halve breedte, krap tot iets meer dan een half vakje daarbuiten. */
  private zetLijn(ax: number, ay: number, bx: number, by: number, half: number, brug: boolean): void {
    const { cel, breed, hoog } = this;
    const r = half + cel * 0.6;
    const dicht = (half + DICHT_RAND) ** 2;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r) / cel));
    const x1 = Math.min(breed - 1, Math.floor((Math.max(ax, bx) + r) / cel));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - r) / cel));
    const y1 = Math.min(hoog - 1, Math.floor((Math.max(ay, by) + r) / cel));
    const lx = bx - ax;
    const ly = by - ay;
    const l2 = lx * lx + ly * ly || 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = (x + 0.5) * cel;
        const py = (y + 0.5) * cel;
        const t = Math.max(0, Math.min(1, ((px - ax) * lx + (py - ay) * ly) / l2));
        const ex = px - (ax + lx * t);
        const ey = py - (ay + ly * t);
        const d = ex * ex + ey * ey;
        if (d > r * r || (brug && this.bron.land.opBrug(px, py))) continue;
        this.zet(y * breed + x, d <= dicht);
      }
    }
  }

  /** Een vast gebouw (gedraaid): dicht waar het staat, krap in de ruimte die een mens nodig heeft. */
  private zetDeel(d: VastDeel): void {
    const { cel, breed, hoog, ruimte: m } = this;
    const x0 = Math.max(0, Math.floor((Math.min(d.ax, d.bx) - m) / cel));
    const x1 = Math.min(breed - 1, Math.floor((Math.max(d.ax, d.bx) + m) / cel));
    const y0 = Math.max(0, Math.floor((Math.min(d.ay, d.by) - m) / cel));
    const y1 = Math.min(hoog - 1, Math.floor((Math.max(d.ay, d.by) + m) / cel));
    const g = d.draai;
    const c = Math.cos(g.hoek);
    const s = Math.sin(g.hoek);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) * cel - g.cx;
        const dy = (y + 0.5) * cel - g.cy;
        const qx = dx * c + dy * s;
        const qy = -dx * s + dy * c;
        // Zo ver steekt dit punt buiten het gebouw (negatief: erin), en aan welke kant.
        const links = g.lax - qx;
        const rechts = qx - d.vastLbx;
        const boven = g.lay - qy;
        const onder = qy - g.lby;
        const uit = Math.max(links, rechts, boven, onder);
        if (uit >= m) continue;
        const ux = uit === links ? -1 : uit === rechts ? 1 : 0;
        const uy = ux !== 0 ? 0 : uit === boven ? -1 : 1;
        this.zetNaast(y * breed + x, uit, ux * c - uy * s, ux * s + uy * c);
      }
    }
  }

  /** Iets ronds: het vuur of een rots. */
  private zetRond(cx: number, cy: number, straal: number): void {
    const { cel, breed, hoog } = this;
    const r = straal + this.ruimte;
    const x0 = Math.max(0, Math.floor((cx - r) / cel));
    const x1 = Math.min(breed - 1, Math.floor((cx + r) / cel));
    const y0 = Math.max(0, Math.floor((cy - r) / cel));
    const y1 = Math.min(hoog - 1, Math.floor((cy + r) / cel));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) * cel - cx;
        const dy = (y + 0.5) * cel - cy;
        const uit = Math.hypot(dx, dy) - straal;
        if (uit < this.ruimte) this.zetNaast(y * breed + x, uit, dx, dy);
      }
    }
  }

  // ---------------------------------------------------------------- gebieden

  private zelfdeGebied(a: number | undefined, b: number | undefined): boolean {
    return a !== undefined && b !== undefined && this.gebieden.verbonden(a, b);
  }

  /** Hetzelfde met de krappe vakjes erbij. */
  private zelfdeKrap(a: number, b: number): boolean {
    this.krapGebieden ??= new Gebieden(this.breed, this.hoog);
    if (this.krapVersie !== this.versie) {
      this.krapVersie = this.versie;
      this.krapGebieden.vul(this.vakken, (1 << VRIJ) | (1 << KRAP));
    }
    return this.krapGebieden.verbonden(a, b);
  }

  private vakVan(p: Punt): number {
    const { cel, breed, hoog } = this;
    return Math.max(0, Math.min(hoog - 1, Math.floor(p.y / cel))) * breed + Math.max(0, Math.min(breed - 1, Math.floor(p.x / cel)));
  }

  private midden(i: number): Punt {
    return { x: ((i % this.breed) + 0.5) * this.cel, y: (Math.floor(i / this.breed) + 0.5) * this.cel };
  }

  /**
   * Het vakje van p. Is dat dicht, dan het vakje ernaast dat het dichtst bij p zelf ligt (zo blijft het aan dezelfde kant
   * van een muur), en bij ongeveer gelijke afstand aan de kant van `ander`; -1 als er vlakbij niets is.
   */
  private vakBij(p: Punt, ander: Punt): number {
    const i = this.vakVan(p);
    if (this.vakken[i] !== DICHT) return i;
    const { cel, breed, hoog, vakken } = this;
    const x = i % breed;
    const y = Math.floor(i / breed);
    let beste = -1;
    let besteD = Infinity;
    for (let vy = Math.max(0, y - ZOEK_RING); vy <= Math.min(hoog - 1, y + ZOEK_RING); vy++) {
      for (let vx = Math.max(0, x - ZOEK_RING); vx <= Math.min(breed - 1, x + ZOEK_RING); vx++) {
        const j = vy * breed + vx;
        if (vakken[j] === DICHT) continue;
        const mx = (vx + 0.5) * cel;
        const my = (vy + 0.5) * cel;
        const d = Math.hypot(mx - p.x, my - p.y) + 0.1 * Math.hypot(mx - ander.x, my - ander.y);
        if (d < besteD) {
          besteD = d;
          beste = j;
        }
      }
    }
    return beste;
  }

  /**
   * Van vakje i naar het dichtstbijzijnde vrije vakje: het pad erheen (met i en dat vrije vakje erbij), alleen via vakjes
   * die niet dicht zijn, dus altijd aan dezelfde kant van een muur. Is i zelf vrij: alleen i. Leeg als het er vlakbij niet is.
   */
  private uitKrap(i: number): number[] {
    const { vakken, breed, hoog } = this;
    if (vakken[i] === VRIJ) return [i];
    const geweest = [i];
    const via = [-1];
    for (let kop = 0; kop < geweest.length && geweest.length < 90; kop++) {
      const j = geweest[kop];
      const x = j % breed;
      for (let k = 0; k < 4; k++) {
        const b = k === 0 ? (x > 0 ? j - 1 : -1) : k === 1 ? (x < breed - 1 ? j + 1 : -1) : k === 2 ? (j >= breed ? j - breed : -1) : j < (hoog - 1) * breed ? j + breed : -1;
        if (b < 0 || vakken[b] === DICHT || geweest.includes(b)) continue;
        geweest.push(b);
        via.push(kop);
        if (vakken[b] !== VRIJ) continue;
        const pad: number[] = [];
        for (let n = geweest.length - 1; n >= 0; n = via[n]) pad.push(geweest[n]);
        return pad.reverse();
      }
    }
    return [];
  }

  // ---------------------------------------------------------------- zoeken

  /** Van het doel (`begin`) af lopen tot hij bij `eind` is, door vrije vakjes. Geeft de vakjes van `eind` naar `begin` (zonder die twee). */
  private zoekVrij(begin: number, eind: number): number[] {
    const { breed, hoog, vakken, vorige, rij } = this;
    let kop = 0;
    let staart = 0;
    rij[staart++] = begin;
    vorige[begin] = begin;
    while (kop < staart && vorige[eind] < 0) {
      const i = rij[kop++];
      const x = i % breed;
      if (x > 0 && vorige[i - 1] < 0 && vakken[i - 1] === VRIJ) {
        vorige[i - 1] = i;
        rij[staart++] = i - 1;
      }
      if (x < breed - 1 && vorige[i + 1] < 0 && vakken[i + 1] === VRIJ) {
        vorige[i + 1] = i;
        rij[staart++] = i + 1;
      }
      if (i >= breed && vorige[i - breed] < 0 && vakken[i - breed] === VRIJ) {
        vorige[i - breed] = i;
        rij[staart++] = i - breed;
      }
      if (i < (hoog - 1) * breed && vorige[i + breed] < 0 && vakken[i + breed] === VRIJ) {
        vorige[i + breed] = i;
        rij[staart++] = i + breed;
      }
    }
    const pad = this.terug(begin, eind);
    for (let k = 0; k < staart; k++) vorige[rij[k]] = -1;
    return pad;
  }

  /** Zoals zoekVrij, maar ook door krappe vakjes (die tellen zwaarder, dus alleen waar het moet). */
  private zoekKrap(begin: number, eind: number): number[] {
    const { breed, hoog, vakken, vorige } = this;
    const kost = (this.kost ??= new Int32Array(vakken.length));
    const geraakt = [begin];
    // Vakjes op volgorde van afstand, in een paar bakken die steeds opnieuw gebruikt worden.
    const bakken: number[][] = Array.from({ length: KRAP_KOST + 1 }, () => []);
    kost[begin] = 0;
    vorige[begin] = begin;
    bakken[0].push(begin);
    let klaar = begin === eind;
    for (let k = 0, leeg = 0; !klaar && leeg <= KRAP_KOST; k++) {
      const bak = bakken[k % bakken.length];
      leeg = bak.length > 0 ? 0 : leeg + 1;
      for (const i of bak) {
        if (kost[i] !== k) continue;
        if (i === eind) {
          klaar = true;
          break;
        }
        const x = i % breed;
        for (let r = 0; r < 4; r++) {
          const j = r === 0 ? (x > 0 ? i - 1 : -1) : r === 1 ? (x < breed - 1 ? i + 1 : -1) : r === 2 ? (i >= breed ? i - breed : -1) : i < (hoog - 1) * breed ? i + breed : -1;
          if (j < 0 || vakken[j] === DICHT) continue;
          const c = k + (vakken[j] === KRAP ? KRAP_KOST : 1);
          if (vorige[j] >= 0 && kost[j] <= c) continue;
          if (vorige[j] < 0) geraakt.push(j);
          kost[j] = c;
          vorige[j] = i;
          bakken[c % bakken.length].push(j);
        }
      }
      bak.length = 0;
    }
    const pad = this.terug(begin, eind);
    for (const i of geraakt) vorige[i] = -1;
    return pad;
  }

  private terug(begin: number, eind: number): number[] {
    const pad: number[] = [];
    if (eind === begin || this.vorige[eind] < 0) return pad;
    for (let i = this.vorige[eind]; i !== begin; i = this.vorige[i]) pad.push(i);
    return pad;
  }

  /** Rechte stukken maken van deze punten (steeds zo ver vooruit als hij recht kan lopen) en achter `route` zetten. Geeft waar hij dan is. */
  private recht(route: Punt[], van: Punt, punten: readonly Punt[], krap: boolean): Punt {
    const laatste = punten.length - 1;
    let hier = van;
    let k = 0;
    while (k <= laatste) {
      let goed = k;
      if (k < laatste && this.lijnVrij(hier, punten[laatste], krap)) goed = laatste;
      else {
        // Steeds twee keer zo ver kijken tot het niet meer recht kan, en dan halveren.
        let fout = laatste;
        for (let stap = 1; goed + stap < fout; stap *= 2) {
          if (this.lijnVrij(hier, punten[goed + stap], krap)) goed += stap;
          else fout = goed + stap;
        }
        while (fout - goed > 1) {
          const m = (goed + fout) >> 1;
          if (this.lijnVrij(hier, punten[m], krap)) goed = m;
          else fout = m;
        }
      }
      route.push(punten[goed]);
      hier = punten[goed];
      k = goed + 1;
    }
    return hier;
  }

  /** Loopt de lijn van a naar b nergens door een vakje waar hij niet mag komen (het begin en het eind tellen niet mee)? */
  lijnVrij(a: Punt, b: Punt, krap: boolean): boolean {
    const { cel, breed, hoog, vakken } = this;
    const lengte = Math.hypot(b.x - a.x, b.y - a.y);
    const stappen = Math.ceil(lengte / (cel / 3));
    for (let i = 1; i < stappen; i++) {
      const d = (lengte * i) / stappen;
      if (d < cel || lengte - d < cel) continue;
      const x = Math.floor((a.x + ((b.x - a.x) * i) / stappen) / cel);
      const y = Math.floor((a.y + ((b.y - a.y) * i) / stappen) / cel);
      if (x < 0 || y < 0 || x >= breed || y >= hoog) return false;
      const v = vakken[y * breed + x];
      if (v === DICHT || (v === KRAP && !krap)) return false;
    }
    return !this.bron.muurTussen(a.x, a.y, b.x, b.y);
  }
}
