// ============================================================================
//  HET LANDSCHAP (sinds 0.26.0, stap K18; vloeiende vormen sinds 0.27.0): rivier, bergen, heuvels en rotsen.
//  Gewone spelregels zonder Phaser (WERKAFSPRAKEN punt 10).
//  - Rivier en berg zijn hard: niemand loopt erdoor (een brug maakt de rivier daar begaanbaar).
//  - Kogels gaan over de rivier, niet door een berg. Zicht gaat niet door een berg.
//  - Heuvel: iedereen loopt eroverheen; van bovenaf schiet je verder (verborgen regel).
//  - Zombies verschijnen niet in, vlak naast of achter onbereikbare plekken.
//  - Sinds 0.50.0 (extra deel B): een kanaal (een gracht vol water) is hard zoals de rivier (een brug maakt het daar
//    begaanbaar), en een tunnel maakt de berg in zijn gang begaanbaar (ook voor kogels en zicht).
//
//  Hoe het werkt (sinds 0.27.0): de vormen uit src/config/kaart.ts (een lijn voor de rivier, veelhoeken voor de
//  bergen) worden één keer omgerekend naar "afstandsvelden": per knoop (elke 8 beeldpunten) hoe ver het is tot de
//  rand (negatief = erbinnen), met een vaste ruis zodat de randen grillig en natuurlijk zijn. Botsen, kogels, zicht,
//  routes en het tekenen gebruiken allemaal dezelfde velden: wat je ziet, is precies waar je tegenaan loopt.
// ============================================================================

import { instellingen } from '../config/instellingen';
import { kaartRaster, landschapVormen, type LandschapVormen, type LijnPunt } from '../config/kaart';
import { gelaagdeRuis } from './ruis';
import type { VerschijnVerbod } from './Kamp';
import { WegRooster } from './straat';
import { afstandTussenStukken, duwUitStukken, raaktStukken, totStuk, type GraafStuk } from './graven';
import { Gebieden } from './gebieden';
import { LandRaster, type Vlak } from './landraster';

export const GRAS = 0;
export const RIVIER = 1;
export const BERG = 2;
export const HEUVEL = 3;
export type GrondSoort = typeof GRAS | typeof RIVIER | typeof BERG | typeof HEUVEL;

interface Punt {
  x: number;
  y: number;
}

/** Een brug als gedraaide rechthoek: midden (cx, cy), draaihoek, en de helft van de lengte en de breedte. */
export interface BrugVlak {
  cx: number;
  cy: number;
  hoek: number;
  halfLang: number;
  halfBreed: number;
}

/** Een punt op een gladde lijn, in beeldpunten: plek en halve breedte. */
export interface LijnStuk {
  x: number;
  y: number;
  h: number;
}

/** De vormen van het landschap in beeldpunten (voor het tekenen). */
export interface LandschapLijnen {
  rivier: LijnStuk[];
  /** De beken (sinds 0.46.0): smallere stromen. */
  beken: LijnStuk[][];
  heuvels: LijnStuk[][];
  paden: LijnStuk[][];
  zand: { x: number; y: number; r: number }[];
}

/** Om de zoveel beeldpunten een knoop in een afstandsveld. */
const STAP = 8;
/** Verder dan dit (beeldpunten) van een rand rekenen de velden niet precies (het maakt dan niet uit). */
const GRENS = 128;
/** Hoe steil een veld hooguit is (de ruis maakt het iets steiler dan een echte afstand). */
const STEIL = 1.9;
/** De rand van een eilandje: zoveel ruis (golflengte, uitslag in beeldpunten). */
const EILAND_RUIS: readonly (readonly [number, number])[] = [
  [46, 9],
  [17, 3],
];
/** Het raster voor "is het bereikbaar" (beeldpunten per vakje) en hoeveel ruimte er minstens moet zijn. */
const BEREIK_CEL = 16;
const BEREIK_MARGE = 10;
/** Kanalen (sinds 0.50.0): het rooster om snel op te zoeken of iets in een kanaal staat, en hoe ver "vlakbij" reikt. */
const KANAAL_ROOSTER = 8;
const KANAAL_BIJ = 64;

/**
 * Een afstandsveld: per knoop (elke `stap` beeldpunten) ongeveer de afstand tot de rand, negatief erbinnen. Tussen de
 * knopen wordt zacht gemengd, zodat de rand een vloeiende lijn is (geen trapjes).
 */
export class Veld {
  /** De helling van de laatste vraag aan `helling` (zonder elke keer een nieuw voorwerp te maken). */
  hx = 0;
  hy = 0;
  private readonly max: number;

  constructor(
    readonly knopen: number,
    readonly stap: number,
    readonly w: Float32Array,
  ) {
    this.max = knopen - 1;
  }

  /** De waarde op (x, y). */
  waarde(x: number, y: number): number {
    const m = this.max;
    let fx = x / this.stap;
    let fy = y / this.stap;
    if (fx < 0) fx = 0;
    else if (fx > m) fx = m;
    if (fy < 0) fy = 0;
    else if (fy > m) fy = m;
    let i = Math.floor(fx);
    let j = Math.floor(fy);
    if (i >= m) i = m - 1;
    if (j >= m) j = m - 1;
    const tx = fx - i;
    const ty = fy - j;
    const n = this.knopen;
    const k = j * n + i;
    const w = this.w;
    const a = w[k];
    const b = w[k + 1];
    const c = w[k + n];
    const d = w[k + n + 1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }

  /** De waarde op (x, y), en de helling in hx en hy (wijst naar buiten: daar wordt de waarde groter). */
  helling(x: number, y: number): number {
    const m = this.max;
    let fx = x / this.stap;
    let fy = y / this.stap;
    if (fx < 0) fx = 0;
    else if (fx > m) fx = m;
    if (fy < 0) fy = 0;
    else if (fy > m) fy = m;
    let i = Math.floor(fx);
    let j = Math.floor(fy);
    if (i >= m) i = m - 1;
    if (j >= m) j = m - 1;
    const tx = fx - i;
    const ty = fy - j;
    const n = this.knopen;
    const k = j * n + i;
    const w = this.w;
    const a = w[k];
    const b = w[k + 1];
    const c = w[k + n];
    const d = w[k + n + 1];
    const e = a - b - c + d;
    this.hx = (b - a + e * ty) / this.stap;
    this.hy = (c - a + e * tx) / this.stap;
    return a + (b - a) * tx + (c - a) * ty + e * tx * ty;
  }

  /** Ongeveer de afstand tot de rand (negatief = erbinnen): goed vlak bij de rand, grof verder weg. */
  afstand(x: number, y: number): number {
    const v = this.helling(x, y);
    const g = Math.hypot(this.hx, this.hy);
    return v / (g > 0.35 ? g : 0.35);
  }
}

// ---------------------------------------------------------------- de velden bouwen (één keer)

/** Een gladde lijn door de punten (Catmull-Rom), in stukjes van hooguit `stuk` beeldpunten. */
export function gladdeLijn(punten: readonly LijnPunt[], vak: number, stuk = 16): LijnStuk[] {
  const uit: LijnStuk[] = [];
  const n = punten.length;
  if (n === 0) return uit;
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  for (let i = 0; i < n - 1; i++) {
    const p0 = punten[Math.max(0, i - 1)];
    const p1 = punten[i];
    const p2 = punten[i + 1];
    const p3 = punten[Math.min(n - 1, i + 2)];
    const stukken = Math.max(1, Math.ceil((Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * vak) / stuk));
    for (let s = 0; s < stukken; s++) {
      const t = s / stukken;
      uit.push({
        x: cr(p0[0], p1[0], p2[0], p3[0], t) * vak,
        y: cr(p0[1], p1[1], p2[1], p3[1], t) * vak,
        h: (Math.max(0.1, cr(p0[2], p1[2], p2[2], p3[2], t)) * vak) / 2,
      });
    }
  }
  const laatste = punten[n - 1];
  uit.push({ x: laatste[0] * vak, y: laatste[1] * vak, h: (laatste[2] * vak) / 2 });
  return uit;
}

/** Het stuk knopen rond (x0..x1, y0..y1) plus `rand` (zonder buiten het veld te gaan). */
function knoopVak(x0: number, y0: number, x1: number, y1: number, rand: number, n: number): [number, number, number, number] {
  return [
    Math.max(0, Math.floor((x0 - rand) / STAP)),
    Math.max(0, Math.floor((y0 - rand) / STAP)),
    Math.min(n - 1, Math.ceil((x1 + rand) / STAP)),
    Math.min(n - 1, Math.ceil((y1 + rand) / STAP)),
  ];
}

/** De afstand tot een gladde lijn met een breedte: negatief erbinnen. Werkt het veld bij (het kleinste telt). */
function vulLijn(w: Float32Array, n: number, lijn: readonly LijnStuk[]): void {
  for (let s = 0; s < lijn.length - 1; s++) {
    const a = lijn[s];
    const b = lijn[s + 1];
    const [i0, j0, i1, j1] = knoopVak(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.h, b.h) + GRENS, n);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    for (let j = j0; j <= j1; j++) {
      const y = j * STAP;
      for (let i = i0; i <= i1; i++) {
        const x = i * STAP;
        let t = ((x - a.x) * dx + (y - a.y) * dy) / l2;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t) - (a.h + (b.h - a.h) * t);
        const k = j * n + i;
        if (d < w[k]) w[k] = d;
      }
    }
  }
}

/** De bergen: de afstand tot de randen van de veelhoeken, negatief erbinnen. `welk` onthoudt de dichtstbijzijnde. */
function vulVlakken(w: Float32Array, welk: Uint8Array, n: number, vlakken: readonly (readonly Punt[])[]): void {
  vlakken.forEach((vlak, nr) => {
    for (let s = 0; s < vlak.length; s++) {
      const a = vlak[s];
      const b = vlak[(s + 1) % vlak.length];
      const [i0, j0, i1, j1] = knoopVak(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), GRENS, n);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l2 = dx * dx + dy * dy || 1;
      for (let j = j0; j <= j1; j++) {
        const y = j * STAP;
        for (let i = i0; i <= i1; i++) {
          const x = i * STAP;
          let t = ((x - a.x) * dx + (y - a.y) * dy) / l2;
          if (t < 0) t = 0;
          else if (t > 1) t = 1;
          const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
          const k = j * n + i;
          if (d < w[k]) {
            w[k] = d;
            welk[k] = nr;
          }
        }
      }
    }
  });
  // Binnen of buiten: per rij knopen tellen hoe vaak je een rand oversteekt.
  const kruis: number[] = [];
  for (let j = 0; j < n; j++) {
    const y = j * STAP;
    kruis.length = 0;
    for (const vlak of vlakken) {
      for (let s = 0; s < vlak.length; s++) {
        const a = vlak[s];
        const b = vlak[(s + 1) % vlak.length];
        if (a.y <= y !== b.y <= y) kruis.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
      }
    }
    kruis.sort((p, q) => p - q);
    for (let k = 0; k + 1 < kruis.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(kruis[k] / STAP));
      const i1 = Math.min(n - 1, Math.floor(kruis[k + 1] / STAP));
      for (let i = i0; i <= i1; i++) w[j * n + i] = -Math.abs(w[j * n + i]);
    }
  }
}

/** Een ovaal (midden, halve lengte a, halve breedte b, draaihoek). */
interface OvaalVorm {
  x: number;
  y: number;
  a: number;
  b: number;
  hoek: number;
}

/** Ongeveer de afstand tot de rand van een ovaal (negatief erbinnen), voor elke knoop rond de ovaal. */
function langsOvaal(n: number, e: OvaalVorm, doe: (k: number, d: number, i: number, j: number) => void): void {
  const c = Math.cos(e.hoek);
  const s = Math.sin(e.hoek);
  const r = Math.max(e.a, e.b);
  const [i0, j0, i1, j1] = knoopVak(e.x - r, e.y - r, e.x + r, e.y + r, GRENS, n);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const dx = i * STAP - e.x;
      const dy = j * STAP - e.y;
      const u = dx * c + dy * s;
      const v = -dx * s + dy * c;
      const kk = Math.hypot(u / e.a, v / e.b);
      let d: number;
      if (kk < 1e-6) d = -Math.min(e.a, e.b);
      else {
        const g = Math.hypot(u / (e.a * e.a * kk), v / (e.b * e.b * kk));
        d = (kk - 1) / Math.max(g, 1e-6);
      }
      doe(j * n + i, d, i, j);
    }
  }
}

/** Een eilandje (ellips) uit het water halen: daar is het droog. */
function haalEilandUit(w: Float32Array, n: number, e: OvaalVorm): void {
  langsOvaal(n, e, (k, d, i, j) => {
    // Een grillige rand (geen gladde ovaal).
    const dd = d + gelaagdeRuis(i * STAP, j * STAP, EILAND_RUIS, 131);
    if (-dd > w[k]) w[k] = -dd;
  });
}

/** Een meer (sinds 0.46.0): water in een ovaal. De grillige oever komt van de ruis over al het water (voegRuisToe). */
function vulMeer(w: Float32Array, n: number, e: OvaalVorm): void {
  langsOvaal(n, e, (k, d) => {
    if (d < w[k]) w[k] = d;
  });
}

/** Ruis erbij (een grillige rand) en dan begrenzen. `factor` per knoop (bijvoorbeeld een rustige doorgang). */
function voegRuisToe(w: Float32Array, n: number, lagen: readonly (readonly [number, number])[], zaad: number, factor?: (k: number) => number): void {
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      let v = w[k] + gelaagdeRuis(i * STAP, j * STAP, lagen, zaad) * (factor ? factor(k) : 1);
      if (v > GRENS) v = GRENS;
      else if (v < -GRENS) v = -GRENS;
      w[k] = v;
    }
  }
}

/** Een eenvoudig getal dat verandert als de kaart verandert (voor opgeslagen spellen). */
function hashVan(regels: readonly string[]): string {
  let h = 2166136261;
  for (const regel of regels) {
    for (let i = 0; i < regel.length; i++) {
      h ^= regel.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h.toString(36);
}

export class Landschap implements VerschijnVerbod {
  readonly breed: number;
  readonly hoog: number;
  readonly vak: number;
  /** De afstandsvelden (zie boven): bergen, de rivier (zonder bruggen) en heuvels. */
  readonly berg: Veld;
  readonly water: Veld;
  readonly heuvelVeld: Veld;
  /** De vormen in beeldpunten (voor het tekenen). */
  readonly lijnen: LandschapLijnen;
  /** De plekken met een rots (net buiten de berg), voor steen (K20). */
  readonly rotsVakjes: Punt[] = [];
  /** Verandert als de kaart verandert. */
  readonly sleutel: string;
  /**
   * Voor "is het bereikbaar" (over land en bruggen, zonder te letten op muren), op vakjes van BEREIK_CEL: waar geen ruimte is
   * om te staan, welke vakjes met elkaar verbonden zijn, en in welk gebied het vuur ligt (-1: nergens).
   */
  private readonly geenPlek: LandRaster;
  private readonly gebieden: Gebieden;
  private vuurGebied = -1;
  private readonly bn: number;
  /** Het vaste land op vakjes van zoveel beeldpunten (zie vastHard). */
  private readonly vasteRasters = new Map<number, Uint8Array>();
  private bruggen: readonly BrugVlak[] = [];
  /** Kanalen (sinds 0.50.0): stukken gracht vol water, elk `kanaalHalf` breed aan weerskanten van hun lijn. */
  private kanalen: readonly GraafStuk[] = [];
  private kanaalHalf = 0;
  /** Snel opzoeken: in het water van een kanaal, en vlak bij een kanaal (alleen dan precies rekenen). */
  private readonly kanaalRooster = new WegRooster(KANAAL_ROOSTER);
  private readonly kanaalBij = new WegRooster(KANAAL_ROOSTER * 2);
  /** Tunnels (sinds 0.50.0): een rechthoek per stuk tunnel (zoals een brug). Daarbinnen is de berg begaanbaar. */
  private tunnels: readonly BrugVlak[] = [];
  /** Waar het vuur staat (beginpunt voor "bereikbaar"). */
  private readonly midden: Punt;

  constructor(regels: readonly string[] = kaartRaster, vormen: LandschapVormen = landschapVormen) {
    const { vakjesBreed, vakjesHoog, vakjeGrootte } = instellingen.kaart;
    this.breed = vakjesBreed;
    this.hoog = vakjesHoog;
    this.vak = vakjeGrootte;
    const vak = vakjeGrootte;
    this.midden = { x: (vakjesBreed * vak) / 2, y: (vakjesHoog * vak) / 2 };
    const n = Math.ceil((Math.max(vakjesBreed, vakjesHoog) * vak) / STAP) + 1;

    // De bergen: veelhoeken, met een grillige rand (rustiger bij een smalle doorgang).
    const bw = new Float32Array(n * n).fill(GRENS);
    const welk = new Uint8Array(n * n);
    vulVlakken(
      bw,
      welk,
      n,
      vormen.plateaus.map((p) => p.rand.map(([x, y]) => ({ x: x * vak, y: y * vak }))),
    );
    voegRuisToe(bw, n, vormen.ruis.berg, 11, (k) => vormen.plateaus[welk[k]]?.grillig ?? 1);
    this.berg = new Veld(n, STAP, bw);

    // Het water: de rivier en de beken (gladde lijnen met een breedte) en de meren (sinds 0.46.0), zonder de eilandjes.
    const rivier = gladdeLijn(vormen.rivier, vak);
    const beken = vormen.beken.map((b) => gladdeLijn(b, vak));
    const ww = new Float32Array(n * n).fill(GRENS);
    vulLijn(ww, n, rivier);
    for (const beek of beken) vulLijn(ww, n, beek);
    for (const [x, y, a, b, hoek] of vormen.meren) vulMeer(ww, n, { x: x * vak, y: y * vak, a: a * vak, b: b * vak, hoek: (hoek * Math.PI) / 180 });
    for (const [x, y, a, b, hoek] of vormen.eilandjes) haalEilandUit(ww, n, { x: x * vak, y: y * vak, a: a * vak, b: b * vak, hoek: (hoek * Math.PI) / 180 });
    voegRuisToe(ww, n, vormen.ruis.rivier, 23);
    this.water = new Veld(n, STAP, ww);

    // De heuvels: zachte richels.
    const heuvels = vormen.heuvels.map((h) => gladdeLijn(h, vak));
    const hw = new Float32Array(n * n).fill(GRENS);
    for (const h of heuvels) vulLijn(hw, n, h);
    voegRuisToe(hw, n, vormen.ruis.heuvel, 37);
    this.heuvelVeld = new Veld(n, STAP, hw);

    this.lijnen = {
      rivier,
      beken,
      heuvels,
      paden: vormen.paden.map((p) => gladdeLijn(p, vak, 12)),
      zand: vormen.zand.map(([x, y, r]) => ({ x: x * vak, y: y * vak, r: r * vak })),
    };

    // Rotsen: uit het raster, en net buiten de berg en het water geschoven (de rand is grillig).
    const nodig = instellingen.steen.rotsStraal + 12;
    for (let vy = 0; vy < vakjesHoog; vy++) {
      const regel = regels[vy] ?? '';
      for (let vx = 0; vx < vakjesBreed; vx++) {
        if (regel[vx] !== 'R') continue;
        const p = { x: (vx + 0.5) * vak, y: (vy + 0.5) * vak };
        for (let ronde = 0; ronde < 6; ronde++) {
          let raak = false;
          for (const veld of [this.berg, this.water]) {
            const v = veld.helling(p.x, p.y);
            const g = Math.hypot(veld.hx, veld.hy);
            if (g < 1e-6) continue;
            const d = v / Math.max(g, 0.35);
            if (d >= nodig) continue;
            p.x += (veld.hx / g) * (nodig - d + 1);
            p.y += (veld.hy / g) * (nodig - d + 1);
            raak = true;
          }
          if (!raak) break;
        }
        this.rotsVakjes.push(p);
      }
    }

    const bn = Math.ceil((Math.max(vakjesBreed, vakjesHoog) * vak) / BEREIK_CEL);
    this.bn = bn;
    // (Hier zijn er nog geen bruggen, kanalen en tunnels: dit is het vaste land.)
    const vast = new Uint8Array(bn * bn);
    for (let i = 0; i < vast.length; i++) vast[i] = this.raaktHard(((i % bn) + 0.5) * BEREIK_CEL, (Math.floor(i / bn) + 0.5) * BEREIK_CEL, BEREIK_MARGE) ? 1 : 0;
    const land = () => this;
    this.geenPlek = new LandRaster(
      {
        get versie() {
          return land().versie;
        },
        get gemaakt() {
          return land().gemaakt;
        },
        hard: (x, y) => !this.opBrug(x, y) && this.raaktHard(x, y, BEREIK_MARGE),
        vastHard: () => vast,
      },
      BEREIK_CEL,
      bn,
      bn,
    );
    this.gebieden = new Gebieden(bn, bn);
    this.sleutel = hashVan([...regels, JSON.stringify(vormen), `veld${STAP}`]);
    this.vulBereikbaar();
  }

  // ---------------------------------------------------------------- op een plek

  /** De soort grond op (x, y) in de wereld. Op een brug: nog steeds rivier (de brug ligt eroverheen). */
  op(x: number, y: number): number {
    if (this.berg.waarde(x, y) < 0) return BERG;
    if (this.water.waarde(x, y) < 0) return RIVIER;
    // Een kanaal (sinds 0.50.0) is water, zoals de rivier (er past een brug overheen).
    if (this.kanalen.length > 0 && this.kanaalRooster.opWeg(x, y)) return RIVIER;
    if (this.heuvelVeld.waarde(x, y) < 0) return HEUVEL;
    return GRAS;
  }

  /** De soort grond in het midden van vakje (vx, vy); buiten de kaart: gras. */
  vakSoort(vx: number, vy: number): number {
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return GRAS;
    return this.op((vx + 0.5) * this.vak, (vy + 0.5) * this.vak);
  }

  /** Kan niemand op (x, y) staan? Berg (niet in een tunnel), of water (ook een kanaal) zonder brug op die plek. */
  hard(x: number, y: number): boolean {
    if (this.berg.waarde(x, y) < 0) return !(this.tunnels.length > 0 && this.inTunnel(x, y));
    if (this.water.waarde(x, y) < 0) return !this.opBrug(x, y);
    return this.kanalen.length > 0 && this.kanaalRooster.opWeg(x, y) && !this.opBrug(x, y);
  }

  /** Gaat omhoog als er iets aan de bruggen, kanalen of tunnels verandert (dan moet wie het landschap onthoudt, opnieuw kijken). */
  versie = 0;
  /**
   * De rechthoeken waar nu een brug, kanaal of tunnel ligt, met wat ruimte eromheen (sinds 0.55.0): alleen daar kan het
   * land anders zijn dan het vaste land. Zo hoeft na een brug niet de hele kaart opnieuw.
   */
  gemaakt: readonly Vlak[] = [];

  /** Rivier, meren en bergen zonder bruggen, kanalen en tunnels, op vakjes van `cel` (1 = hard). Eén keer uitgerekend per maat. */
  vastHard(cel: number, breed: number, hoog: number): Uint8Array {
    const bewaard = this.vasteRasters.get(cel);
    if (bewaard && bewaard.length === breed * hoog) return bewaard;
    const raster = new Uint8Array(breed * hoog);
    for (let vy = 0; vy < hoog; vy++) {
      const y = (vy + 0.5) * cel;
      for (let vx = 0; vx < breed; vx++) {
        const x = (vx + 0.5) * cel;
        raster[vy * breed + vx] = this.berg.waarde(x, y) < 0 || this.water.waarde(x, y) < 0 ? 1 : 0;
      }
    }
    this.vasteRasters.set(cel, raster);
    return raster;
  }

  /** Er kwam een brug, kanaal of tunnel bij, of er ging er een weg: onthouden waar ze liggen, en uitzoeken wat bereikbaar is. */
  private landVeranderd(): void {
    const marge = BEREIK_MARGE + KANAAL_ROOSTER;
    const om = (b: BrugVlak): Vlak => {
      const c = Math.abs(Math.cos(b.hoek));
      const s = Math.abs(Math.sin(b.hoek));
      const ex = b.halfLang * c + b.halfBreed * s + marge;
      const ey = b.halfLang * s + b.halfBreed * c + marge;
      return { x0: b.cx - ex, y0: b.cy - ey, x1: b.cx + ex, y1: b.cy + ey };
    };
    const half = this.kanaalHalf + marge;
    this.gemaakt = [
      ...this.bruggen.map(om),
      ...this.tunnels.map(om),
      ...this.kanalen.map((s) => ({
        x0: Math.min(s.ax, s.bx) - half,
        y0: Math.min(s.ay, s.by) - half,
        x1: Math.max(s.ax, s.bx) + half,
        y1: Math.max(s.ay, s.by) + half,
      })),
    ];
    this.versie++;
    this.vulBereikbaar();
  }

  heuvel(x: number, y: number): boolean {
    return this.heuvelVeld.waarde(x, y) < 0 && this.op(x, y) === HEUVEL;
  }

  /** Verborgen regel: vanaf een heuvel reik je verder (de held, een bewaker, later een toren). */
  bereikFactor(x: number, y: number): number {
    return this.heuvel(x, y) ? instellingen.landschap.heuvelBereik : 1;
  }

  // ---------------------------------------------------------------- bruggen

  /** De bruggen die af zijn (Bouwwerken meldt ze na elke verandering). */
  zetBruggen(bruggen: readonly BrugVlak[]): void {
    this.bruggen = bruggen.slice();
    this.landVeranderd();
  }

  get aantalBruggen(): number {
    return this.bruggen.length;
  }

  private inBrug(b: BrugVlak, x: number, y: number, speling = 0): boolean {
    const c = Math.cos(b.hoek);
    const s = Math.sin(b.hoek);
    const dx = x - b.cx;
    const dy = y - b.cy;
    const langs = dx * c + dy * s;
    const dwars = -dx * s + dy * c;
    return Math.abs(langs) <= b.halfLang + speling && Math.abs(dwars) <= b.halfBreed + speling;
  }

  /** Staat (x, y) op een brug? */
  opBrug(x: number, y: number): boolean {
    for (const b of this.bruggen) if (this.inBrug(b, x, y)) return true;
    return false;
  }

  /** De brug waar (x, y) (bijna) op staat, of null. */
  private brugBij(x: number, y: number, speling: number): BrugVlak | null {
    for (const b of this.bruggen) if (this.inBrug(b, x, y, speling)) return b;
    return null;
  }

  // ---------------------------------------------------------------- kanalen en tunnels (sinds 0.50.0)

  /** De kanalen (stukken gracht vol water, elk `half` breed aan weerskanten). Bouwwerken meldt ze na elke verandering. */
  zetKanalen(stukken: readonly GraafStuk[], half: number): void {
    // (Geen kanalen en er waren er ook geen: niets te doen. Zo kost een nieuw spel zonder kanalen niets.)
    if (stukken.length === 0 && this.kanalen.length === 0) return;
    this.kanalen = stukken.map((s) => ({ ax: s.ax, ay: s.ay, bx: s.bx, by: s.by }));
    this.kanaalHalf = half;
    this.kanaalRooster.zet(this.kanalen, half);
    this.kanaalBij.zet(this.kanalen, half + KANAAL_BIJ);
    this.landVeranderd();
  }

  get aantalKanalen(): number {
    return this.kanalen.length;
  }

  /** Staat (x, y) in het water van een kanaal (ook onder een brug)? */
  inKanaal(x: number, y: number): boolean {
    return this.kanalen.length > 0 && this.kanaalRooster.opWeg(x, y);
  }

  /** De tunnels die af zijn: een rechthoek per stuk (Bouwwerken meldt ze na elke verandering). */
  zetTunnels(tunnels: readonly BrugVlak[]): void {
    if (tunnels.length === 0 && this.tunnels.length === 0) return;
    this.tunnels = tunnels.slice();
    this.landVeranderd();
  }

  get aantalTunnels(): number {
    return this.tunnels.length;
  }

  /** Staat (x, y) in (de gang van) een tunnel? */
  inTunnel(x: number, y: number): boolean {
    for (const t of this.tunnels) if (this.inBrug(t, x, y)) return true;
    return false;
  }

  /** Raakt de cirkel op (x, y) met `straal` het water van een rivier, meer of beek (geen kanaal; bruggen tellen niet)? */
  raaktWater(x: number, y: number, straal: number): boolean {
    const ver = straal * STEIL + 2;
    return this.water.waarde(x, y) < ver && this.water.afstand(x, y) < straal;
  }

  /** Het dichtstbijzijnde punt van een rivier, meer of beek binnen `max` van (x, y), of null. */
  dichtstbijWater(x: number, y: number, max: number): Punt | null {
    const v = this.water.waarde(x, y);
    if (v <= 0) return { x, y };
    if (v > max * STEIL + 2) return null;
    const rand = this.naarRand(this.water, x, y);
    return Math.hypot(rand.x - x, rand.y - y) <= max ? rand : null;
  }

  /**
   * In een tunnel: houd p in de gang. Alleen aan de kanten waar berg is (aan het eind loopt de gang de berg uit, of gaat
   * het volgende stuk tunnel verder). Geeft null als p in geen tunnel staat, anders of hij geschoven is.
   */
  private inTunnelHouden(p: Punt, straal: number): boolean | null {
    for (const t of this.tunnels) {
      if (!this.inBrug(t, p.x, p.y)) continue;
      const c = Math.cos(t.hoek);
      const s = Math.sin(t.hoek);
      const dx = p.x - t.cx;
      const dy = p.y - t.cy;
      let langs = dx * c + dy * s;
      let dwars = -dx * s + dy * c;
      let geschoven = false;
      const randDwars = Math.max(1, t.halfBreed - straal);
      if (Math.abs(dwars) > randDwars) {
        const w = Math.sign(dwars) * (t.halfBreed + 4);
        if (this.hard(t.cx + langs * c - w * s, t.cy + langs * s + w * c)) {
          dwars = Math.sign(dwars) * randDwars;
          geschoven = true;
        }
      }
      const randLangs = Math.max(1, t.halfLang - straal);
      if (Math.abs(langs) > randLangs) {
        const l = Math.sign(langs) * (t.halfLang + 4);
        if (this.hard(t.cx + l * c - dwars * s, t.cy + l * s + dwars * c)) {
          langs = Math.sign(langs) * randLangs;
          geschoven = true;
        }
      }
      if (geschoven) {
        p.x = t.cx + langs * c - dwars * s;
        p.y = t.cy + langs * s + dwars * c;
      }
      return geschoven;
    }
    return null;
  }

  /** Ligt er een kanaal (zonder brug op die plek) op de rechte lijn van a naar b? */
  private kanaalTussen(ax: number, ay: number, bx: number, by: number): boolean {
    const lengte = Math.hypot(bx - ax, by - ay);
    if (lengte < 1) return false;
    const lijn = { ax, ay, bx, by };
    for (const s of this.kanalen) {
      if (afstandTussenStukken(lijn, s) >= this.kanaalHalf) continue;
      // Om de 6 beeldpunten kijken waar de lijn in dit stuk komt (een brug erover telt niet).
      const n = Math.ceil(lengte / 6);
      for (let i = 1; i < n; i++) {
        const x = ax + ((bx - ax) * i) / n;
        const y = ay + ((by - ay) * i) / n;
        if (totStuk(x, y, s) < this.kanaalHalf && !this.opBrug(x, y)) return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- botsen

  /** Duw p (met `straal`) uit één veld: langs de helling naar buiten tot hij de rand net raakt. */
  private duwVan(veld: Veld, p: Punt, straal: number): boolean {
    let geschoven = false;
    for (let ronde = 0; ronde < 2; ronde++) {
      const v = veld.waarde(p.x, p.y);
      // Ver weg (de waarde is nooit meer dan STEIL keer de echte afstand): niets te doen.
      if (v > straal * STEIL + 2) break;
      // Diep erin: de helling zegt dan niets (dat lost duwUit anders op).
      if (v < -Math.max(28, straal)) break;
      veld.helling(p.x, p.y);
      const g = Math.hypot(veld.hx, veld.hy);
      if (g < 1e-6) break;
      const d = v / Math.max(g, 0.35);
      if (d >= straal) break;
      p.x += (veld.hx / g) * (straal - d);
      p.y += (veld.hy / g) * (straal - d);
      geschoven = true;
    }
    return geschoven;
  }

  /** Rotsen (sinds 0.26.0) zijn ook vast: de scène zet hier hoe je eruit geduwd wordt. */
  rotsDuw: ((p: Punt, straal: number) => void) | null = null;

  /**
   * Niemand door rivier of berg: staat de cirkel p (met `straal`) erin, dan schuift hij naar de rand (zo glijdt hij
   * erlangs). Op een brug blijft hij op de brug. Geeft true als hij geschoven is.
   */
  duwUit(p: Punt, straal: number): boolean {
    this.rotsDuw?.(p, straal);
    // In een tunnel (sinds 0.50.0): in de gang houden; de berg duwt daar niet.
    if (this.tunnels.length > 0) {
      const tunnel = this.inTunnelHouden(p, straal);
      if (tunnel !== null) return tunnel;
    }
    // Op of vlak naast een brug, boven water: op de brug houden (van de zijkant stap je niet in het water).
    // (Sinds 0.50.0 ook boven een kanaal.)
    if (this.bruggen.length > 0 && (this.water.waarde(p.x, p.y) < 0 || this.inKanaal(p.x, p.y))) {
      const b = this.brugBij(p.x, p.y, straal + this.vak * 0.5);
      if (b) {
        if (this.inBrug(b, p.x, p.y)) return false;
        const c = Math.cos(b.hoek);
        const s = Math.sin(b.hoek);
        const dx = p.x - b.cx;
        const dy = p.y - b.cy;
        const langs = Math.max(-b.halfLang, Math.min(b.halfLang, dx * c + dy * s));
        const rand = Math.max(1, b.halfBreed - straal * 0.5);
        const dwars = Math.max(-rand, Math.min(rand, -dx * s + dy * c));
        p.x = b.cx + langs * c - dwars * s;
        p.y = b.cy + langs * s + dwars * c;
        return true;
      }
    }
    let geschoven = false;
    // Diep in een berg of de rivier (neergezet door het testmenu of een oude stand): naar de dichtstbijzijnde vrije
    // plek die bereikbaar is. Komt in het gewone spel niet voor (je loopt er nooit in), dus geen rekenwerk.
    const diep = -Math.max(28, straal);
    if (this.berg.waarde(p.x, p.y) < diep || (this.water.waarde(p.x, p.y) < diep && !this.opBrug(p.x, p.y))) {
      const vrij = this.dichtstbijVrij(p.x, p.y);
      if (vrij) {
        p.x = vrij.x;
        p.y = vrij.y;
        geschoven = true;
      }
    }
    if (this.duwVan(this.berg, p, straal)) geschoven = true;
    // Bij een brug (ook op het droge stukje ervan) duwt het water niet: zo loop je de brug op.
    if (!(this.bruggen.length > 0 && this.brugBij(p.x, p.y, 0)) && this.duwVan(this.water, p, straal)) {
      geschoven = true;
      // Tussen water en berg in: nog één keer van de berg af, zodat niemand de berg in geduwd wordt.
      this.duwVan(this.berg, p, straal);
    }
    // Uit het water van een kanaal (sinds 0.50.0), behalve op een brug. Wie erin stond toen het vol liep, gaat naar de rand.
    if (this.kanalen.length > 0 && this.kanaalBij.opWeg(p.x, p.y) && !(this.bruggen.length > 0 && this.brugBij(p.x, p.y, 0))) {
      if (duwUitStukken(p, straal, this.kanalen, this.kanaalHalf)) {
        geschoven = true;
        this.duwVan(this.berg, p, straal);
      }
    }
    return geschoven;
  }

  /**
   * Raakt een cirkel op (x, y) met `straal` rivier of berg (zonder brug)? Sinds 0.50.0 ook een kanaal (zonder brug), en
   * de berg niet als het midden in een tunnel ligt.
   */
  raaktHard(x: number, y: number, straal: number): boolean {
    const ver = straal * STEIL + 2;
    if (this.berg.waarde(x, y) < ver && this.berg.afstand(x, y) < straal && !(this.tunnels.length > 0 && this.inTunnel(x, y))) return true;
    const kanaal = this.kanalen.length > 0 && (straal > KANAAL_BIJ || this.kanaalBij.opWeg(x, y)) && raaktStukken(x, y, straal, this.kanalen, this.kanaalHalf);
    if (!kanaal && !(this.water.waarde(x, y) < ver && this.water.afstand(x, y) < straal)) return false;
    return !(this.bruggen.length > 0 && this.brugBij(x, y, straal));
  }

  /** Het punt op de rand van dit veld dat het dichtst bij (x, y) ligt (een paar stappen langs de helling). */
  private naarRand(veld: Veld, x: number, y: number): Punt {
    let px = x;
    let py = y;
    for (let i = 0; i < 4; i++) {
      const v = veld.helling(px, py);
      const g2 = veld.hx * veld.hx + veld.hy * veld.hy;
      if (g2 < 1e-9) break;
      px -= (veld.hx * v) / g2;
      py -= (veld.hy * v) / g2;
      if (Math.abs(v) < 0.05) break;
    }
    return { x: px, y: py };
  }

  /** Het dichtstbijzijnde punt van iets hards (rivier zonder brug, of berg) binnen `max` beeldpunten, of null. */
  dichtstbijHard(x: number, y: number, max: number): Punt | null {
    let beste: Punt | null = null;
    let besteD = max;
    for (const [veld, water] of [
      [this.berg, false],
      [this.water, true],
    ] as const) {
      const v = veld.waarde(x, y);
      if (v > max * STEIL + 2) continue;
      if (v <= 0) {
        if (water && this.opBrug(x, y)) continue;
        return { x, y };
      }
      const rand = this.naarRand(veld, x, y);
      const d = Math.hypot(rand.x - x, rand.y - y);
      if (d > besteD) continue;
      if (water && this.opBrug(rand.x, rand.y)) continue;
      besteD = d;
      beste = rand;
    }
    return beste;
  }

  /** Het midden van het dichtstbijzijnde vakje dat vrij en bereikbaar is (anders alleen vrij), of null. */
  dichtstbijVrij(x: number, y: number): Punt | null {
    const n = this.bn;
    const c = BEREIK_CEL;
    const vx = Math.floor(x / c);
    const vy = Math.floor(y / c);
    for (const alleenBereikbaar of [true, false]) {
      for (let r = 1; r < 80; r++) {
        let beste: Punt | null = null;
        let besteD = Infinity;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const nx = vx + dx;
            const ny = vy + dy;
            if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
            if (alleenBereikbaar ? !this.vakBereikbaar(ny * n + nx) : this.raaktHard((nx + 0.5) * c, (ny + 0.5) * c, BEREIK_MARGE)) continue;
            const px = (nx + 0.5) * c;
            const py = (ny + 0.5) * c;
            const d = (px - x) ** 2 + (py - y) ** 2;
            if (d < besteD) {
              besteD = d;
              beste = { x: px, y: py };
            }
          }
        }
        if (beste) return beste;
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- lijnen (kogels en zicht)

  /**
   * Loopt de lijn van a naar b door dit veld? In sprongen zo groot als de afstand tot de rand (snel ver van de rand,
   * precies vlakbij). Het stukje waar a zelf in staat telt niet mee, en het laatste stukje bij het doel ook niet.
   */
  private lijnDoor(veld: Veld, ax: number, ay: number, bx: number, by: number, water: boolean): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const lengte = Math.hypot(dx, dy);
    if (lengte < 1) return false;
    const ux = dx / lengte;
    const uy = dy / lengte;
    const eind = lengte - 6;
    let t = 0;
    let stappen = 0;
    let v = veld.waarde(ax, ay);
    while (v < 0 && t < eind && stappen++ < 64) {
      t += 4;
      v = veld.waarde(ax + ux * t, ay + uy * t);
    }
    while (t < eind && stappen++ < 500) {
      const x = ax + ux * t;
      const y = ay + uy * t;
      v = veld.waarde(x, y);
      if (v < 0) {
        // (Door een tunnel, sinds 0.50.0, gaat de lijn door de berg heen.)
        if (!(water && this.bruggen.length > 0 && this.opBrug(x, y)) && !(!water && this.tunnels.length > 0 && this.inTunnel(x, y))) return true;
        t += 4;
        continue;
      }
      t += v / STEIL > 3 ? v / STEIL : 3;
    }
    return false;
  }

  /**
   * Ligt er iets hards (rivier zonder brug, of berg) op de rechte lijn van a naar b? (Lopen kan er dan niet recht.) Sinds
   * 0.50.0 ook een kanaal zonder brug; door een tunnel kan het wel.
   */
  hardTussen(ax: number, ay: number, bx: number, by: number): boolean {
    return this.lijnDoor(this.berg, ax, ay, bx, by, false) || this.lijnDoor(this.water, ax, ay, bx, by, true) || (this.kanalen.length > 0 && this.kanaalTussen(ax, ay, bx, by));
  }

  /** Staat er een berg tussen a en b? (Kogels en zicht gaan er niet doorheen.) */
  bergTussen(ax: number, ay: number, bx: number, by: number): boolean {
    return this.lijnDoor(this.berg, ax, ay, bx, by, false);
  }

  // ---------------------------------------------------------------- bereikbaar en verschijnen

  /** Uitzoeken wat vanaf het vuur over land (en bruggen) te bereiken is. Alleen na een andere brug, kanaal of tunnel. */
  private vulBereikbaar(): void {
    this.geenPlek.bij();
    this.gebieden.vul(this.geenPlek.hard, 1);
    this.vuurGebied = this.gebieden.van(Math.floor(this.midden.y / BEREIK_CEL) * this.bn + Math.floor(this.midden.x / BEREIK_CEL));
  }

  private vakBereikbaar(i: number): boolean {
    return this.vuurGebied >= 0 && this.gebieden.van(i) === this.vuurGebied;
  }

  /** Kun je vanaf het vuur over land (en bruggen) op (x, y) komen? */
  bereikbaar(x: number, y: number): boolean {
    const n = this.bn;
    const vx = Math.floor(x / BEREIK_CEL);
    const vy = Math.floor(y / BEREIK_CEL);
    if (vx < 0 || vy < 0 || vx >= n || vy >= n) return false;
    return this.vakBereikbaar(vy * n + vx);
  }

  /** Verschijnverbod: niet in of vlak naast rivier of berg, en niet op een plek die je vanaf het vuur niet bereikt. */
  verbiedt(x: number, y: number): boolean {
    return !this.bereikbaar(x, y) || this.raaktHard(x, y, instellingen.landschap.verschijnRand);
  }
}

/**
 * Het landschap van de kaart (vast; alleen de bruggen, kanalen en tunnels veranderen, en die zet het spel bij elk begin
 * opnieuw).
 */
export const landschap = new Landschap();
