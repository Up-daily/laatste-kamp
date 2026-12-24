// ============================================================================
//  HET GESCHILDERDE LANDSCHAP (sinds 0.27.0, deel B)
//  Rotsplateaus, de rivier, heuvels, paadjes, zand, struiken en plukjes gras, geschilderd in de stijl van de
//  icoontjes: mat, gedempte kleuren uit het palet, licht van linksboven, een licht onregelmatige donkere omlijning.
//
//  Zuinig: geschilderd naar plaatjes: "brokken" van instellingen.landschap.brok beeldpunten, alleen waar iets te zien
//  is. Sinds 0.46.0 (de grote kaart) niet meer alles bij het opstarten: alleen het stuk rond het kampvuur, de rest rond
//  de camera, elk beeld een klein beetje (LandschapSchilder), met hooguit instellingen.landschap.vakken plaatjes.
//  Het gras zelf blijft een herhaald, scherp plaatje; daaroverheen een zachte "waas" (lichte en donkere plekken,
//  bosgrond) en een herhaalde laag plukjes en bloemetjes.
//  De vormen komen uit dezelfde afstandsvelden als de spelregels (src/systemen/landschap.ts): wat je ziet, is precies
//  waar je tegenaan loopt. Dit bestand tekent alleen; het verandert niets aan het spel.
// ============================================================================

import { instellingen } from '../config/instellingen';
import { kaartRaster } from '../config/kaart';
import { landschap as hetLandschap, Veld, type Landschap, type LijnStuk } from '../systemen/landschap';
import { roosterToeval, ruis, vastToeval } from '../systemen/ruis';
import { palet, type Kleur } from '../stijl/palet';

type Kl = [number, number, number];

/** Een losse struik in het gras (een eigen plaatje, alleen getekend als hij in beeld is). */
export interface Struik {
  x: number;
  y: number;
  /** Welke van de geschilderde struiken. */
  soort: number;
  /** Zo groot ten opzichte van het plaatje. */
  schaal: number;
}

export interface GebakkenLandschap {
  /** Schildert de stukken met rivier, rotsen, heuvels en paadjes rond de camera (sinds 0.46.0). */
  schilder: LandschapSchilder;
  /** Losse struiken in het gras, en hun plaatjes naast elkaar (elk STRUIK_VAK beeldpunten kaart breed). */
  struiken: Struik[];
  struikPlaatje: HTMLCanvasElement;
  struikVak: number;
  struikScherpte: number;
  /** Lichte en donkere plekken over de hele kaart (zacht, laag van resolutie). */
  waas: HTMLCanvasElement;
  /** Zoveel beeldpunten kaart per beeldpunt waas. */
  waasSchaal: number;
  /** Een herhaald plaatje met plukjes gras, bloemetjes en steentjes. */
  plukjes: HTMLCanvasElement;
  /** Zo groot (beeldpunten kaart) is één herhaling van de plukjes. */
  plukjesMaat: number;
  /** Plekken midden in de rivier, voor de schittering die erover drijft: plek en richting van de stroom. */
  stroom: { x: number; y: number; rx: number; ry: number; h: number }[];
}

let gebakken: GebakkenLandschap | null = null;
/**
 * Vervaagde kopieën van de berg en de heuvels, alleen voor de richting van het licht: zo loopt het licht op een scherpe
 * hoek van een rotswand vloeiend om de hoek, in plaats van een harde donkere wig. Sinds 0.46.0 blijven ze (er wordt
 * tijdens het spelen bijgeschilderd).
 */
let lichtBerg: Veld | null = null;
let lichtHeuvel: Veld | null = null;

/** Een vervaagde kopie van een veld: twee keer een vak-vervaging over (2 * straal + 1) knopen, in beide richtingen. */
function vervaagd(veld: Veld, straal: number): Veld {
  const n = veld.knopen;
  const a = Float32Array.from(veld.w);
  const b = new Float32Array(a.length);
  const breed = 2 * straal + 1;
  for (let keer = 0; keer < 2; keer++) {
    for (let j = 0; j < n; j++) {
      const rij = j * n;
      for (let i = 0; i < n; i++) {
        let som = 0;
        for (let d = -straal; d <= straal; d++) som += a[rij + Math.min(n - 1, Math.max(0, i + d))];
        b[rij + i] = som / breed;
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        let som = 0;
        for (let d = -straal; d <= straal; d++) som += b[Math.min(n - 1, Math.max(0, j + d)) * n + i];
        a[j * n + i] = som / breed;
      }
    }
  }
  return new Veld(n, veld.stap, a);
}

/** Het geschilderde landschap, of null als het (nog) niet geschilderd is (bijvoorbeeld in de tests). */
export function gebakkenLandschap(): GebakkenLandschap | null {
  return gebakken;
}

// ---------------------------------------------------------------- kleuren (alleen uit het palet)

const kl = (k: Kleur): Kl => [(k.getal >> 16) & 255, (k.getal >> 8) & 255, k.getal & 255];
const mix = (a: Kl, b: Kl, t: number): Kl => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Kl, a = 1): string => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

export function maakKleuren() {
  const p = palet;
  return {
    lijn: mix(kl(p.nachtzwart), kl(p.asfalt), 0.3),
    rotsLicht: mix(mix(kl(p.oudPapier), kl(p.bot), 0.55), kl(p.beton), 0.12),
    rots: mix(kl(p.bot), kl(p.beton), 0.45),
    rotsDonker: mix(kl(p.beton), kl(p.asfalt), 0.35),
    grasLicht: mix(kl(p.mosgrauw), kl(p.zombiegroen), 0.6),
    grasTop: mix(kl(p.zombiegroen), kl(p.bladgroen), 0.25),
    grasGeel: mix(kl(p.zombiegroen), kl(p.gloed), 0.22),
    waterDiep: mix(mix(kl(p.helderblauw), kl(p.bladgroen), 0.35), kl(p.nachtzwart), 0.68),
    waterOndiep: mix(mix(kl(p.helderblauw), kl(p.bladgroen), 0.45), kl(p.mosgrauw), 0.45),
    schuim: mix(kl(p.wit), kl(p.oudPapier), 0.45),
    zand: mix(kl(p.aarde), kl(p.oudPapier), 0.42),
    natZand: mix(kl(p.aarde), kl(p.beton), 0.4),
    pad: mix(kl(p.aarde), kl(p.oudPapier), 0.16),
    aardeLicht: mix(kl(p.aarde), kl(p.oudPapier), 0.3),
    aardeDonker: mix(kl(p.aarde), kl(p.nachtzwart), 0.45),
    schaduw: kl(p.nachtzwart),
    blad: mix(kl(p.mosgrauw), kl(p.zombiegroen), 0.3),
    bladLicht: mix(kl(p.mosgrauw), kl(p.zombiegroen), 0.7),
    bladDonker: mix(kl(p.mosgrauw), kl(p.nachtzwart), 0.45),
    bloemWit: mix(kl(p.oudPapier), kl(p.mosgrauw), 0.15),
    bloemGeel: mix(kl(p.gloed), kl(p.mosgrauw), 0.35),
    bloemPaars: mix(kl(p.paars), kl(p.mosgrauw), 0.35),
  };
}
export type Kleuren = ReturnType<typeof maakKleuren>;

// ---------------------------------------------------------------- vaste maten

/** Richting naar het licht (linksboven). */
const LX = -Math.SQRT1_2;
const LY = -Math.SQRT1_2;
/** De slagschaduw van een plateau valt zo ver naar rechtsonder. */
const SCHADUW_X = 18;
const SCHADUW_Y = 22;
const WAAS_SCHAAL = 8;
const PLUK_MAAT = 512;
const PLUK_SCHERP = 2;
/** De losse struiken: zoveel soorten, elk in een vak van zoveel beeldpunten kaart, zo scherp geschilderd. */
const STRUIK_SOORTEN = 8;
const STRUIK_VAK = 52;
const STRUIK_SCHERP = 2;
const STRUIK_R = 12;
/** De rand rond elk stuk in zijn plaatje (tegen naden: het mengen tussen beeldpunten loopt dan niet over de rand). */
const RAND = 1;

const helder = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
const glad = (t: number) => {
  const u = helder(t);
  return u * u * (3 - 2 * u);
};

/** Hoe breed de rotswand van een plateau is op deze plek (van de voet tot de bovenrand). */
const wandBreedte = (x: number, y: number) => 38 + 18 * (0.5 + 0.5 * ruis(x / 130, y / 130, 41));
/** Hoe breed de zandoever langs de rivier is op deze plek. */
const oeverBreedte = (x: number, y: number) => 8 + 15 * (0.5 + 0.5 * ruis(x / 110, y / 110, 5));

// ---------------------------------------------------------------- versiering (één keer, voor de hele kaart)

interface Versiering {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  teken: (ctx: CanvasRenderingContext2D) => void;
}

/** Een onregelmatige veelhoek rond (x, y) (voor rotsblokken en steentjes). */
function brokPad(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, punten: number, t: () => number): void {
  ctx.beginPath();
  const begin = t() * Math.PI * 2;
  for (let i = 0; i < punten; i++) {
    const a = begin + (i / punten) * Math.PI * 2;
    const rr = r * (0.72 + 0.42 * t());
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.86;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * De versiering (scheuren, rotsblokken, steentjes, riet, struiken) met haar plek in het vlak (x0, y0)-(x1, y1). Elk
 * punt van een vast rooster heeft zijn eigen vaste toeval: dezelfde versiering, of je nu de hele kaart of een stukje
 * bekijkt (sinds 0.46.0 per stuk, rond de camera).
 */
function maakVersiering(land: Landschap, k: Kleuren, toegestaan: (x: number, y: number) => boolean, x0: number, y0: number, x1: number, y1: number): Versiering[] {
  const uit: Versiering[] = [];
  const { berg, water, heuvelVeld } = land;
  const maat = land.breed * land.vak;
  const kamp = { x: maat / 2, y: maat / 2 };
  const stap = 6;
  const eerste = (v: number) => stap / 2 + Math.max(0, Math.ceil((v - stap / 2) / stap)) * stap;
  const yEind = Math.min(maat, y1);
  const xEind = Math.min(maat, x1);
  for (let gy = eerste(y0); gy < yEind; gy += stap) {
    for (let gx = eerste(x0); gx < xEind; gx += stap) {
      const h = roosterToeval(gx, gy, 3);
      const fb = berg.waarde(gx, gy);
      const fw = water.waarde(gx, gy);
      if (fb > 60 && fw > 60 && h > 0.012) continue;
      const t = vastToeval(Math.floor(h * 2147483646));
      const jx = gx + (t() - 0.5) * stap;
      const jy = gy + (t() - 0.5) * stap;
      const W = wandBreedte(jx, jy);
      const S = oeverBreedte(jx, jy);

      // Scheuren in de rotswand: van de voet omhoog, een beetje grillig, soms met een zijtakje.
      if (fb < -3 && fb > -W + 3 && h < 0.16) {
        berg.helling(jx, jy);
        const g = Math.hypot(berg.hx, berg.hy) || 1;
        const nx = -berg.hx / g;
        const ny = -berg.hy / g;
        const draai = (t() - 0.5) * 0.9;
        const dx = nx * Math.cos(draai) - ny * Math.sin(draai);
        const dy = nx * Math.sin(draai) + ny * Math.cos(draai);
        const lengte = W * (0.25 + 0.5 * t());
        const pts: [number, number][] = [[jx, jy]];
        const delen = 3 + Math.floor(t() * 2);
        for (let i = 1; i <= delen; i++) {
          const f = (i / delen) * lengte;
          const zij = (t() - 0.5) * 4;
          const px = jx + dx * f - dy * zij;
          const py = jy + dy * f + dx * zij;
          const v = berg.waarde(px, py);
          if (v > -1.5 || v < -W + 1) break;
          pts.push([px, py]);
        }
        if (pts.length < 2) continue;
        const tak = t() < 0.35 && pts.length > 2 ? pts[1] : null;
        const takRichting = t() < 0.5 ? 1 : -1;
        const breed = 0.9 + t() * 0.6;
        const sterk = 0.45 + t() * 0.3;
        let x0 = Infinity;
        let y0 = Infinity;
        let x1 = -Infinity;
        let y1 = -Infinity;
        for (const [px, py] of pts) {
          x0 = Math.min(x0, px);
          y0 = Math.min(y0, py);
          x1 = Math.max(x1, px);
          y1 = Math.max(y1, py);
        }
        uit.push({
          x0: x0 - 8,
          y0: y0 - 8,
          x1: x1 + 8,
          y1: y1 + 8,
          teken: (ctx) => {
            ctx.strokeStyle = css(k.lijn, sterk);
            ctx.lineWidth = breed;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
            if (tak) {
              ctx.moveTo(tak[0], tak[1]);
              ctx.lineTo(tak[0] + (dx * 0.5 - dy * takRichting) * 5, tak[1] + (dy * 0.5 + dx * takRichting) * 5);
            }
            ctx.stroke();
            // Een dun licht randje ernaast (de rand van de scheur vangt licht).
            ctx.strokeStyle = css(k.rotsLicht, sterk * 0.35);
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(pts[0][0] - 1, pts[0][1] - 1);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - 1, pts[i][1] - 1);
            ctx.stroke();
          },
        });
        continue;
      }

      // Losse rotsblokken aan de voet van een plateau.
      if ((fb > -7 && fb < 8 && h < 0.045) || (fb >= 8 && fb < 22 && h < 0.02)) {
        const r = fb < 8 ? 3.5 + t() * 6 : 2.5 + t() * 3.5;
        const zaad = Math.floor(t() * 1e9);
        const licht = 0.35 + t() * 0.4;
        uit.push({
          x0: jx - r - 4,
          y0: jy - r - 4,
          x1: jx + r + 5,
          y1: jy + r + 5,
          teken: (ctx) => {
            const tt = vastToeval(zaad);
            ctx.fillStyle = css(k.schaduw, 0.32);
            brokPad(ctx, jx + r * 0.3, jy + r * 0.4, r, 7, vastToeval(zaad));
            ctx.fill();
            brokPad(ctx, jx, jy, r, 7, tt);
            ctx.fillStyle = css(mix(k.rots, k.rotsLicht, licht));
            ctx.fill();
            ctx.save();
            ctx.clip();
            ctx.fillStyle = css(k.rotsLicht, 0.55);
            ctx.beginPath();
            ctx.ellipse(jx - r * 0.35, jy - r * 0.4, r * 0.75, r * 0.55, -0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = css(k.rotsDonker, 0.45);
            ctx.beginPath();
            ctx.ellipse(jx + r * 0.55, jy + r * 0.6, r * 0.8, r * 0.5, -0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            brokPad(ctx, jx, jy, r, 7, vastToeval(zaad));
            ctx.strokeStyle = css(k.lijn, 0.85);
            ctx.lineWidth = 1.3;
            ctx.stroke();
          },
        });
        continue;
      }

      // Steentjes op de zandoever en net in het ondiepe water.
      if (((fw > 2 && fw < S) || (fw > -5 && fw < 0)) && h < 0.07) {
        const r = 1.2 + t() * 1.8;
        const kleur = mix(k.rots, k.rotsDonker, t());
        uit.push({
          x0: jx - 4,
          y0: jy - 4,
          x1: jx + 4,
          y1: jy + 4,
          teken: (ctx) => {
            ctx.fillStyle = css(kleur);
            ctx.beginPath();
            ctx.ellipse(jx, jy, r, r * 0.8, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = css(k.lijn, 0.6);
            ctx.lineWidth = 0.7;
            ctx.stroke();
          },
        });
        continue;
      }

      // Riet langs de oever.
      if (fw > S - 3 && fw < S + 7 && h < 0.05 && toegestaan(jx, jy)) {
        const sprieten = 4 + Math.floor(t() * 3);
        const lengtes: number[] = [];
        const hoeken: number[] = [];
        for (let i = 0; i < sprieten; i++) {
          lengtes.push(5 + t() * 5);
          hoeken.push(-Math.PI / 2 + (t() - 0.5) * 1.3);
        }
        const kleur = t() < 0.5 ? k.bladDonker : k.blad;
        uit.push({
          x0: jx - 10,
          y0: jy - 12,
          x1: jx + 10,
          y1: jy + 4,
          teken: (ctx) => {
            ctx.strokeStyle = css(kleur, 0.9);
            ctx.lineWidth = 1.1;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i < sprieten; i++) {
              const ex = jx + Math.cos(hoeken[i]) * lengtes[i];
              const ey = jy + Math.sin(hoeken[i]) * lengtes[i];
              ctx.moveTo(jx + (i - sprieten / 2) * 0.8, jy);
              ctx.quadraticCurveTo(jx + (ex - jx) * 0.4, jy + (ey - jy) * 0.6, ex, ey);
            }
            ctx.stroke();
          },
        });
        continue;
      }

      // Struiken: op de plateaus, aan hun voet, langs de oever en op heuvels (niet op de open plek rond het vuur).
      const fh = heuvelVeld.waarde(jx, jy);
      const struik =
        (fb < -W - 14 && h < 0.0035) ||
        (fb > 14 && fb < 52 && h < 0.006) ||
        (fw > S + 6 && fw < S + 40 && h < 0.006) ||
        (fh < -4 && fb > 0 && fw > 0 && h < 0.008);
      if (struik && Math.hypot(jx - kamp.x, jy - kamp.y) > 330 && toegestaan(jx, jy)) {
        const r = 7 + t() * 8;
        const bollen: [number, number, number][] = [];
        const aantal = 5 + Math.floor(t() * 4);
        for (let i = 0; i < aantal; i++) {
          const a = (i / aantal) * Math.PI * 2 + t();
          const afstand = r * (0.3 + 0.3 * t());
          bollen.push([jx + Math.cos(a) * afstand, jy + Math.sin(a) * afstand, r * (0.42 + 0.2 * t())]);
        }
        bollen.push([jx, jy, r * 0.55]);
        uit.push({
          x0: jx - r * 1.4,
          y0: jy - r * 1.4,
          x1: jx + r * 1.4 + 5,
          y1: jy + r * 1.4 + 6,
          teken: (ctx) => tekenStruik(ctx, k, bollen, r),
        });
      }
    }
  }
  return uit;
}

/** Een struik: een bol van bladeren met een donkere rand, licht van linksboven en een schaduw rechtsonder. */
function tekenStruik(ctx: CanvasRenderingContext2D, k: Kleuren, bollen: readonly [number, number, number][], r: number): void {
  const rond = (x: number, y: number, s: number) => {
    ctx.moveTo(x + s, y);
    ctx.arc(x, y, s, 0, Math.PI * 2);
  };
  ctx.fillStyle = css(k.schaduw, 0.34);
  ctx.beginPath();
  for (const [x, y, s] of bollen) rond(x + r * 0.3, y + r * 0.38, s);
  ctx.fill();
  ctx.fillStyle = css(k.lijn, 0.9);
  ctx.beginPath();
  for (const [x, y, s] of bollen) rond(x, y, s + 1.4);
  ctx.fill();
  ctx.fillStyle = css(k.bladDonker);
  ctx.beginPath();
  for (const [x, y, s] of bollen) rond(x, y, s);
  ctx.fill();
  ctx.fillStyle = css(k.blad);
  ctx.beginPath();
  for (const [x, y, s] of bollen) rond(x - s * 0.22, y - s * 0.25, s * 0.72);
  ctx.fill();
  ctx.fillStyle = css(k.bladLicht, 0.7);
  ctx.beginPath();
  for (const [x, y, s] of bollen) rond(x - s * 0.38, y - s * 0.42, s * 0.32);
  ctx.fill();
}

// ---------------------------------------------------------------- de brokken schilderen (per beeldpunt)

interface PadStuk {
  ax: number;
  ay: number;
  ha: number;
  hb: number;
  /** Van begin naar eind, en de lengte in het kwadraat. */
  dx: number;
  dy: number;
  l2: number;
  /** Buiten dit vlak is er niets van dit stukje te zien. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Een zandplek: het midden en de straal. */
type ZandPlek = Landschap['lijnen']['zand'][number];

/** De stukjes van de paadjes die in (of vlak bij) dit vak liggen. */
function padStukken(lijnen: readonly LijnStuk[][], x0: number, y0: number, x1: number, y1: number): PadStuk[] {
  const uit: PadStuk[] = [];
  for (const lijn of lijnen) {
    for (let i = 0; i < lijn.length - 1; i++) {
      const a = lijn[i];
      const b = lijn[i + 1];
      const r = Math.max(a.h, b.h) + 10;
      if (Math.max(a.x, b.x) + r < x0 || Math.min(a.x, b.x) - r > x1 || Math.max(a.y, b.y) + r < y0 || Math.min(a.y, b.y) - r > y1) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const m = Math.max(a.h, b.h) + PAD_BEREIK;
      uit.push({
        ax: a.x,
        ay: a.y,
        ha: a.h,
        hb: b.h,
        dx,
        dy,
        l2: dx * dx + dy * dy || 1,
        x0: Math.min(a.x, b.x) - m,
        y0: Math.min(a.y, b.y) - m,
        x1: Math.max(a.x, b.x) + m,
        y1: Math.max(a.y, b.y) + m,
      });
    }
  }
  return uit;
}

/** Hoe ver (x, y) van een paadje ligt (negatief: op het pad). */
function padAfstand(stukken: readonly PadStuk[], x: number, y: number): number {
  let beste = Infinity;
  for (const s of stukken) {
    let t = ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.l2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - s.ax - s.dx * t;
    const ey = y - s.ay - s.dy * t;
    const d = Math.sqrt(ex * ex + ey * ey) - (s.ha + (s.hb - s.ha) * t);
    if (d < beste) beste = d;
  }
  return beste;
}

/** Eén beeldpunt verven: R, G, B (voorvermenigvuldigd) en A worden "eroverheen" gemengd. */
class Verf {
  r = 0;
  g = 0;
  b = 0;
  a = 0;
  leeg(): void {
    this.r = 0;
    this.g = 0;
    this.b = 0;
    this.a = 0;
  }
  over(c: Kl, alfa: number, licht = 1): void {
    if (alfa <= 0) return;
    if (alfa > 1) alfa = 1;
    const m = 1 - alfa;
    this.r = this.r * m + c[0] * licht * alfa;
    this.g = this.g * m + c[1] * licht * alfa;
    this.b = this.b * m + c[2] * licht * alfa;
    this.a = this.a * m + alfa;
  }
  /** Een andere laag (ook voorvermenigvuldigd) eroverheen, met extra dekking `dekking` (voor zachte randen). */
  samen(laag: Verf, dekking: number): void {
    if (dekking <= 0 || laag.a <= 0) return;
    const a = laag.a * dekking;
    const m = 1 - a;
    this.r = this.r * m + laag.r * dekking;
    this.g = this.g * m + laag.g * dekking;
    this.b = this.b * m + laag.b * dekking;
    this.a = this.a * m + a;
  }
  /** Mengt een kleur erdoor zonder de dekking te veranderen (voor tinten binnen een vlak). */
  tint(c: Kl, t: number): void {
    if (t <= 0 || this.a <= 0) return;
    const m = 1 - t;
    this.r = this.r * m + c[0] * this.a * t;
    this.g = this.g * m + c[1] * this.a * t;
    this.b = this.b * m + c[2] * this.a * t;
  }
}

// ---------------------------------------------------------------- snel rekenen (sinds 0.56.0)
//
// Een stuk schilderen vraagt per beeldpunt veel waarden aan de velden (rivier, berg, heuvel) en aan de ruis. Beeldpunten
// naast elkaar liggen bijna altijd in hetzelfde vakje van zo'n veld of rooster: de hoeken daarvan onthouden we. En is er
// in een heel vakje niets te schilderen (gewoon gras), dan slaan we het over. Het beeld blijft precies hetzelfde.

/** Een veld op één rij beeldpunten: de waarden op de knopen van die rij. Tussen twee knopen loopt het in een rechte lijn. */
class VeldRij {
  /** Per knoop: de waarde op deze rij. */
  readonly w: Float64Array;
  /** Per knoop: hoeveel de waarde verandert tot de knoop eronder. */
  readonly s: Float64Array;

  constructor(readonly veld: Veld) {
    this.w = new Float64Array(veld.knopen);
    this.s = new Float64Array(veld.knopen);
  }

  /** Naar de rij op hoogte `y` (alleen de knopen i0 tot en met i1). */
  zet(y: number, i0: number, i1: number): void {
    const { knopen, stap, w } = this.veld;
    const m = knopen - 1;
    const fy = Math.min(m, Math.max(0, y / stap));
    const j = Math.min(m - 1, Math.floor(fy));
    const ty = fy - j;
    const rij = j * knopen;
    for (let i = i0; i <= i1; i++) {
      const a = w[rij + i];
      const verschil = w[rij + knopen + i] - a;
      this.s[i] = verschil;
      this.w[i] = a + verschil * ty;
    }
  }
}

/** Per beeldpunt van een rij: in welk vakje van de velden het ligt, en hoe ver daarin (0 tot 1). */
class Kolommen {
  readonly cel: Int32Array;
  readonly deel: Float64Array;

  constructor(
    n: number,
    private readonly schuif: number,
  ) {
    this.cel = new Int32Array(n);
    this.deel = new Float64Array(n);
  }

  zet(bx: number, scherp: number, veld: Veld): void {
    const m = veld.knopen - 1;
    for (let px = 0; px < this.cel.length; px++) {
      const f = Math.min(m, Math.max(0, (bx + (px + 0.5) / scherp - this.schuif) / veld.stap));
      const i = Math.min(m - 1, Math.floor(f));
      this.cel[px] = i;
      this.deel[px] = f - i;
    }
  }
}

/** Ruis die de hoeken van het laatste vakje onthoudt (dezelfde uitkomst als `ruis` met dit zaadje). */
class RuisPlek {
  private i = NaN;
  private j = NaN;
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;

  constructor(private readonly zaad: number) {}

  op(x: number, y: number): number {
    const i = Math.floor(x);
    const j = Math.floor(y);
    if (i !== this.i || j !== this.j) {
      const volgende = j === this.j && i === this.i + 1;
      this.a = volgende ? this.b : roosterToeval(i, j, this.zaad);
      this.c = volgende ? this.d : roosterToeval(i, j + 1, this.zaad);
      this.b = roosterToeval(i + 1, j, this.zaad);
      this.d = roosterToeval(i + 1, j + 1, this.zaad);
      this.i = i;
      this.j = j;
    }
    const fx = x - i;
    const fy = y - j;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const { a, b, c, d } = this;
    return (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * 2 - 1;
  }
}
const ruisPlekken = (zaad: number, aantal: number) => Array.from({ length: aantal }, (_, i) => new RuisPlek(zaad + i));

/** Zoals `mix`, maar in een kleur die er al is (geen afval bij elk beeldpunt). */
function mixIn(uit: Kl, a: Kl, b: Kl, t: number): Kl {
  uit[0] = a[0] + (b[0] - a[0]) * t;
  uit[1] = a[1] + (b[1] - a[1]) * t;
  uit[2] = a[2] + (b[2] - a[2]) * t;
  return uit;
}

/** Verder dan dit van een paadje is er niets van te zien. */
const PAD_BEREIK = 7;
/** Verder dan dit van het water begint gewoon gras (de oever is hooguit 27 breed). */
const OEVER_BEREIK = 30;
/** Zo ver van een plateau valt zijn schaduw hooguit. */
const BERG_BEREIK = 70;
/** De schaduw van een heuvel valt zo ver naar rechtsonder. */
const HEUVEL_SCHADUW_X = 11;
const HEUVEL_SCHADUW_Y = 13;

/** Schildert de beeldpunten van een stuk landschap (eerst zonder versiering). */
class Penseel {
  private readonly v = new Verf();
  private readonly laag = new Verf();
  private readonly kleur: Kl = [0, 0, 0];
  private readonly rotsMidden: Kl;
  private readonly waterRand: Kl;
  // De velden op de rij die nu geschilderd wordt; die voor de schaduwen een stukje naar linksboven.
  private readonly water: VeldRij;
  private readonly berg: VeldRij;
  private readonly heuvel: VeldRij;
  private readonly bergSchaduw: VeldRij;
  private readonly heuvelSchaduw: VeldRij;
  private zachtBerg: VeldRij;
  private zachtHeuvel: VeldRij;
  // De beeldpunten van een rij: hun plek, en hun vakje in de velden.
  private readonly x: Float64Array;
  private readonly hier: Kolommen;
  private readonly bijBerg: Kolommen;
  private readonly bijHeuvel: Kolommen;
  private kolomX = NaN;
  // Wat er bij dit vakje in de buurt ligt.
  private readonly paden: PadStuk[] = [];
  private readonly rijPaden: PadStuk[] = [];
  private readonly zand: ZandPlek[] = [];
  private readonly ruis = {
    wand: new RuisPlek(41),
    oever: new RuisPlek(5),
    pad: ruisPlekken(51, 2),
    zandRand: new RuisPlek(53),
    zandKorrel: new RuisPlek(54),
    zandRafel: new RuisPlek(56),
    zandGras: new RuisPlek(57),
    oeverKorrel: new RuisPlek(55),
    waterVlek: new RuisPlek(76),
    streep: new RuisPlek(77),
    golf: new RuisPlek(78),
    streepFijn: new RuisPlek(79),
    schuim: ruisPlekken(91, 2),
    laagGrof: new RuisPlek(43),
    laagFijn: new RuisPlek(48),
    laagLicht: ruisPlekken(44, 16),
    korrel: new RuisPlek(47),
    naad: ruisPlekken(49, 16),
    voet: new RuisPlek(45),
    trede: new RuisPlek(61),
    richel: ruisPlekken(63, 2),
    richelFijn: ruisPlekken(65, 2),
    richelLaag: new RuisPlek(67),
  };

  constructor(
    land: Landschap,
    private readonly k: Kleuren,
    /** Zoveel beeldpunten breed is een stuk, en zoveel beeldpunten plaatje per beeldpunt kaart. */
    private readonly breed: number,
    private readonly scherp: number,
  ) {
    this.rotsMidden = mix(k.rotsDonker, k.rots, 0.5);
    this.waterRand = mix(k.waterOndiep, k.schuim, 0.22);
    this.water = new VeldRij(land.water);
    this.berg = new VeldRij(land.berg);
    this.heuvel = new VeldRij(land.heuvelVeld);
    this.bergSchaduw = new VeldRij(land.berg);
    this.heuvelSchaduw = new VeldRij(land.heuvelVeld);
    this.zachtBerg = this.berg;
    this.zachtHeuvel = this.heuvel;
    this.x = new Float64Array(breed);
    this.hier = new Kolommen(breed, 0);
    this.bijBerg = new Kolommen(breed, SCHADUW_X);
    this.bijHeuvel = new Kolommen(breed, HEUVEL_SCHADUW_X);
  }

  /** Een ander stuk (met de linkerkant op `bx`): waar liggen zijn beeldpunten in de velden? */
  private kolommen(bx: number): void {
    if (this.kolomX === bx) return;
    this.kolomX = bx;
    for (let px = 0; px < this.breed; px++) this.x[px] = bx + (px + 0.5) / this.scherp;
    for (const k of [this.hier, this.bijBerg, this.bijHeuvel]) k.zet(bx, this.scherp, this.water.veld);
    // (De vervaagde kopieën voor het licht zijn er pas als het landschap klaargezet wordt.)
    if (lichtBerg && this.zachtBerg.veld !== lichtBerg) this.zachtBerg = new VeldRij(lichtBerg);
    if (lichtHeuvel && this.zachtHeuvel.veld !== lichtHeuvel) this.zachtHeuvel = new VeldRij(lichtHeuvel);
  }

  /**
   * Rij `r0` tot `r1` (beeldpunten plaatje) van een stuk schilderen in `beeld`: linksboven (bx, by) in de wereld. In
   * rijen, zodat een stuk over een paar beelden verdeeld geschilderd kan worden.
   */
  rijen(bx: number, by: number, paden: readonly PadStuk[], zand: readonly ZandPlek[], beeld: ImageData, r0: number, r1: number): void {
    this.kolommen(bx);
    const { v, laag, hier, x, water, berg, heuvel, heuvelSchaduw } = this;
    const n = this.breed;
    const d = beeld.data;
    const { cel, deel } = hier;
    const eersteKnoop = Math.min(this.bijBerg.cel[0], this.bijHeuvel.cel[0]);
    const laatsteKnoop = cel[n - 1] + 1;
    const schaduwCel = this.bijHeuvel.cel;
    // Zo breed (beeldpunten kaart) is de zachte overgang op een rand: één beeldpunt van het plaatje.
    const zacht = 1 / this.scherp;
    for (let py = r0; py < r1; py++) {
      const y = by + (py + 0.5) / this.scherp;
      water.zet(y, eersteKnoop, laatsteKnoop);
      berg.zet(y, eersteKnoop, laatsteKnoop);
      heuvel.zet(y, eersteKnoop, laatsteKnoop);
      heuvelSchaduw.zet(y - HEUVEL_SCHADUW_Y, eersteKnoop, laatsteKnoop);
      let schaduwen = false;
      this.rijPaden.length = 0;
      for (const s of paden) if (y > s.y0 && y < s.y1) this.rijPaden.push(s);
      for (let px = 0; px < n; ) {
        // Een vakje van de velden: daarbinnen ligt elke waarde tussen die op zijn twee knopen.
        const c = cel[px];
        let eind = px + 1;
        while (eind < n && cel[eind] === c) eind++;
        const minWater = Math.min(water.w[c], water.w[c + 1]);
        const minBerg = Math.min(berg.w[c], berg.w[c + 1]);
        const minHeuvel = Math.min(heuvel.w[c], heuvel.w[c + 1]);
        let minSchaduw = Infinity;
        for (let i = schaduwCel[px]; i <= schaduwCel[eind - 1] + 1; i++) if (heuvelSchaduw.w[i] < minSchaduw) minSchaduw = heuvelSchaduw.w[i];
        this.zoekBij(x[px], x[eind - 1], y, zand);
        // Alleen gras: niets te schilderen.
        if (minWater > OEVER_BEREIK && minBerg > BERG_BEREIK && minHeuvel > 4 && minSchaduw > 8 && this.paden.length === 0 && this.zand.length === 0) {
          px = eind;
          continue;
        }
        if (!schaduwen) {
          schaduwen = true;
          this.bergSchaduw.zet(y - SCHADUW_Y, eersteKnoop, laatsteKnoop);
          if (this.zachtBerg !== berg) this.zachtBerg.zet(y, eersteKnoop, laatsteKnoop);
          if (this.zachtHeuvel !== heuvel) this.zachtHeuvel.zet(y, eersteKnoop, laatsteKnoop);
        }
        for (; px < eind; px++) {
          const t = deel[px];
          v.leeg();
          const fw = water.w[c] + (water.w[c + 1] - water.w[c]) * t;
          const fb = berg.w[c] + (berg.w[c + 1] - berg.w[c]) * t;
          // Hoeveel van dit beeldpunt is rots, en hoeveel water (de rots gaat voor)?
          const rots = fb > 4 ? 0 : fb < -4 ? 1 : helder(0.5 - this.afstand(berg, c, t, fb) / zacht);
          const nat = fw > 4 ? 0 : fw < -4 ? 1 - rots : helder(0.5 - this.afstand(water, c, t, fw) / zacht) * (1 - rots);
          if (rots + nat < 1) this.grond(px, y, c, t, fb, fw);
          if (nat > 0) {
            laag.leeg();
            this.schilderWater(x[px], y, c, t, fw);
            v.samen(laag, nat / Math.max(1e-6, 1 - rots));
          }
          if (rots > 0) {
            laag.leeg();
            this.schilderRots(x[px], y, c, t, fb);
            v.samen(laag, rots);
          }
          if (v.a <= 0.002) continue;
          const i = (py * n + px) * 4;
          d[i] = v.r / v.a;
          d[i + 1] = v.g / v.a;
          d[i + 2] = v.b / v.a;
          d[i + 3] = v.a * 255;
        }
      }
    }
  }

  /** De paadjes en het zand vlak bij de beeldpunten van `xa` tot `xb` op hoogte `y`. */
  private zoekBij(xa: number, xb: number, y: number, zand: readonly ZandPlek[]): void {
    this.paden.length = 0;
    this.zand.length = 0;
    for (const s of this.rijPaden) if (xb > s.x0 && xa < s.x1) this.paden.push(s);
    for (const z of zand) {
      const r = z.r * 1.5;
      if (Math.abs(y - z.y) <= r && xb >= z.x - r && xa <= z.x + r) this.zand.push(z);
    }
  }

  /** Ongeveer de afstand tot de rand van een veld (zoals Veld.afstand). */
  private afstand(rij: VeldRij, c: number, t: number, waarde: number): number {
    const { stap } = rij.veld;
    const hx = (rij.w[c + 1] - rij.w[c]) / stap;
    const hy = (rij.s[c] + (rij.s[c + 1] - rij.s[c]) * t) / stap;
    const g = Math.sqrt(hx * hx + hy * hy);
    return waarde / (g > 0.35 ? g : 0.35);
  }

  /** Water, in `laag`. */
  private schilderWater(x: number, y: number, c: number, t: number, fw: number): void {
    const { k, water, ruis: r } = this;
    const v = this.laag;
    const { stap } = water.veld;
    const hx = (water.w[c + 1] - water.w[c]) / stap;
    const hy = (water.s[c] + (water.s[c + 1] - water.s[c]) * t) / stap;
    const g = Math.sqrt(hx * hx + hy * hy) || 1;
    const nx = hx / g;
    const ny = hy / g;
    const diep = Math.max(0, -fw / g);
    // Diep water is donker groenblauw, ondiep water lichter en groener (met wat grote, zachte vlekken).
    const vlek = r.waterVlek.op(x / 110, y / 110);
    const kleur = mixIn(this.kleur, k.waterOndiep, k.waterDiep, glad(diep / 46 + vlek * 0.12));
    // Lange, zachte strepen met de stroom mee (de stroom loopt dwars op de helling).
    const u = x * -ny + y * nx;
    const w = x * nx + y * ny;
    const streep = r.streep.op(u / 90, w / 7) + 0.5 * r.streepFijn.op(u / 40, w / 3.5);
    v.over(kleur, 1, 1 + streep * 0.045);
    if (diep > 6) {
      const golf = r.golf.op(u / 75, w / 2.6);
      if (golf > 0.58) v.over(k.waterOndiep, helder((golf - 0.58) * 4) * 0.35 * glad((diep - 6) / 14));
    }
    // De ondiepe rand: lichter, met schuim langs de oever.
    if (diep < 14) v.tint(this.waterRand, (1 - diep / 14) * (1 - diep / 14) * 0.6);
    if (diep < 8) {
      const s = r.schuim[0].op(u / 9, w / 4) + 0.5 * r.schuim[1].op(x / 3, y / 3);
      const drempel = -0.35 + (diep / 8) * 1.15;
      if (s > drempel) v.over(k.schuim, helder((s - drempel) * 2.5) * 0.62 * (1 - diep / 9));
    }
    // De rand van het water: een donkere natte lijn.
    if (diep < 1.6) v.over(k.lijn, helder(1.6 - diep) * 0.5);
  }

  /** Een plateau (de rotswand en de bovenkant), in `laag`. */
  private schilderRots(x: number, y: number, c: number, t: number, fb: number): void {
    const { k, berg, zachtBerg, ruis: r } = this;
    const v = this.laag;
    const { stap } = berg.veld;
    const hx = (berg.w[c + 1] - berg.w[c]) / stap;
    const hy = (berg.s[c] + (berg.s[c + 1] - berg.s[c]) * t) / stap;
    const diep = -fb / (Math.sqrt(hx * hx + hy * hy) || 1);
    const W = 38 + 18 * (0.5 + 0.5 * r.wand.op(x / 130, y / 130)); // (zoals wandBreedte)
    // Licht en bovenrand uit de vervaagde kopie: op een scherpe hoek loopt het licht vloeiend om de hoek en blijft de
    // bovenrand (waar het gras begint) rond, in plaats van een harde wig en een puntig sterretje. Aan een rechte wand is
    // `boven` gelijk aan `diep`.
    const zx = (zachtBerg.w[c + 1] - zachtBerg.w[c]) / stap;
    const zy = (zachtBerg.s[c] + (zachtBerg.s[c + 1] - zachtBerg.s[c]) * t) / stap;
    const fz = zachtBerg.w[c] + (zachtBerg.w[c + 1] - zachtBerg.w[c]) * t;
    const licht = (zx * LX + zy * LY) / (Math.sqrt(zx * zx + zy * zy) || 1); // -1 (van het licht af) tot 1 (naar het licht)
    // (Niet delen door de helling: op de hoek is die in de vervaagde kopie kleiner, en dan zou de rand juist scherp blijven.)
    const top = Math.min(diep, -fz);
    if (top < W) {
      // De rotswand: licht aan de kant van linksboven, donker rechtsonder; lagen langs de rand.
      const f = Math.min(1, diep / W);
      const toon = helder(0.5 + 0.6 * licht);
      const kleur = mixIn(this.kleur, this.rotsMidden, k.rotsLicht, toon * toon * (3 - 2 * toon));
      // Lagen steen langs de wand (op ongelijke afstand, een beetje golvend), zodat je de hoogte ziet.
      const hoogte = (diep + 5 * r.laagGrof.op(x / 34, y / 34) + 2 * r.laagFijn.op(x / 11, y / 11)) / (W / 4.6);
      const nr = Math.floor(hoogte);
      const deel = hoogte - nr;
      const helderheid = (0.84 + 0.22 * f) * (1 + 0.08 * (r.laagLicht[nr]?.op(x / 55, y / 55) ?? ruis(x / 55, y / 55, 44 + nr)));
      v.over(kleur, 1, helderheid);
      // Korrel in de steen.
      const korrel = r.korrel.op(x / 3.5, y / 3.5);
      if (korrel > 0.35) v.tint(k.rotsLicht, (korrel - 0.35) * 0.25);
      else if (korrel < -0.45) v.tint(k.rotsDonker, (-0.45 - korrel) * 0.3);
      // De naad tussen twee lagen (soms onderbroken), met een licht randje erboven aan de kant van het licht.
      if (nr > 0 && deel < 0.24) {
        if (deel < 0.11 && (r.naad[nr]?.op(x / 24, y / 24) ?? ruis(x / 24, y / 24, 49 + nr)) > -0.45) v.tint(k.lijn, (0.11 - deel) * 5.8);
        else if (licht > 0) v.tint(k.rotsLicht, licht * 0.35);
      }
      // Onderaan (aan de voet) wat donkerder.
      if (diep < 7) v.tint(k.rotsDonker, (1 - diep / 7) * 0.3);
      // De voet: een licht onregelmatige donkere omlijning (hooguit 3 breed).
      if (diep < 3.6) {
        const voet = 1.5 + 1.5 * (0.5 + 0.5 * r.voet.op(x / 46, y / 46));
        if (diep < voet + 0.6) v.over(k.lijn, helder(voet + 0.5 - diep) * 0.92);
      }
      // De bovenrand.
      const boven = Math.abs(top - W);
      if (boven < 1.6) v.over(k.lijn, helder(1.6 - boven) * 0.72);
      return;
    }
    // De bovenkant: gras (doorzichtig, het gras eronder komt erdoor), met een licht randje aan de kant van het licht.
    const e = top - W;
    v.over(k.grasTop, 0.36 * (glad(e / 70) - glad((e - 2) / 70)) + 0.1 * (1 - glad(e / 40)));
    if (e < 1.6) v.over(k.lijn, helder(1.6 - e) * 0.72);
    if (e < 14) {
      if (licht > 0) v.over(k.grasLicht, licht * 0.42 * (1 - e / 14));
      else v.over(k.schaduw, -licht * 0.2 * (1 - e / 14));
    }
  }

  /** Wat er op het gras ligt (paadjes, zand, de oever, heuvels en schaduwen), in `v`. */
  private grond(px: number, y: number, c: number, t: number, fb: number, fw: number): void {
    const { v, k, ruis: r, heuvel } = this;
    const x = this.x[px];
    // Paadjes van platgetrapt gras.
    if (this.paden.length > 0) {
      const dp = padAfstand(this.paden, x, y);
      if (dp < PAD_BEREIK) {
        const breuk = 0.72 + 0.28 * r.pad[0].op(x / 9, y / 9);
        v.over(k.pad, helder((5 - dp) / 7) * 0.62 * breuk, 0.95 + 0.1 * r.pad[1].op(x / 4, y / 4));
      }
    }
    // Zandplekken.
    for (const z of this.zand) {
      const dx = x - z.x;
      const dy = y - z.y;
      if (Math.abs(dx) > z.r * 1.5 || Math.abs(dy) > z.r * 1.5) continue;
      const dz = Math.sqrt(dx * dx + dy * dy) - z.r * (0.9 + 0.32 * r.zandRand.op(x / 46, y / 46) + 0.16 * r.zandRafel.op(x / 17, y / 17));
      if (dz < 8) {
        // Binnen wat plukjes gras (niet één egale vlek), aan de rand zacht en rafelig.
        const plek = 0.75 + 0.25 * r.zandGras.op(x / 11, y / 11);
        v.over(k.zand, helder((4 - dz) / 12) * 0.6 * plek, 0.93 + 0.14 * r.zandKorrel.op(x / 3, y / 3));
      }
    }
    // De zandoever langs de rivier (nat bij het water).
    if (fw < OEVER_BEREIK) {
      const S = 8 + 15 * (0.5 + 0.5 * r.oever.op(x / 110, y / 110)); // (zoals oeverBreedte)
      if (fw < S + 4) {
        const kleur = fw < 5 ? mixIn(this.kleur, k.natZand, k.zand, fw / 5) : k.zand;
        v.over(kleur, helder((S + 3 - fw) / 6) * 0.94, 0.94 + 0.12 * r.oeverKorrel.op(x / 2.6, y / 2.6));
      }
      // De rand van het water.
      if (fw < 1.8) v.over(k.lijn, helder(1.8 - fw) * 0.55);
    }
    // Heuvels: zachte richels met gelaagde bruine randjes.
    const fh = heuvel.w[c] + (heuvel.w[c + 1] - heuvel.w[c]) * t;
    if (fh < 4) this.schilderHeuvel(x, y, c, t, fh);
    // Zachte schaduw rechtsonder van een heuvel.
    if (fh > -2) {
      const sh = this.waarde(this.heuvelSchaduw, this.bijHeuvel, px);
      if (sh < 8) v.over(k.schaduw, helder((8 - sh) / 22) * 0.32 * helder((fh + 2) / 6));
    }
    // De slagschaduw van een plateau, en donker aan zijn voet.
    if (fb < BERG_BEREIK) {
      const sb = this.waarde(this.bergSchaduw, this.bijBerg, px);
      if (sb < 14) v.over(k.schaduw, helder((14 - sb) / 26) * 0.44);
      if (fb < 16) v.over(k.schaduw, (1 - fb / 16) * (1 - fb / 16) * 0.3);
    }
  }

  private waarde(rij: VeldRij, kolommen: Kolommen, px: number): number {
    const c = kolommen.cel[px];
    return rij.w[c] + (rij.w[c + 1] - rij.w[c]) * kolommen.deel[px];
  }

  private schilderHeuvel(x: number, y: number, c: number, t: number, fh: number): void {
    const { v, k, heuvel, zachtHeuvel, ruis: r } = this;
    const { stap } = heuvel.veld;
    const hx = (heuvel.w[c + 1] - heuvel.w[c]) / stap;
    const hy = (heuvel.s[c] + (heuvel.s[c + 1] - heuvel.s[c]) * t) / stap;
    const diep = -fh / (Math.sqrt(hx * hx + hy * hy) || 1);
    if (diep < 0) return;
    const zx = (zachtHeuvel.w[c + 1] - zachtHeuvel.w[c]) / stap;
    const zy = (zachtHeuvel.s[c] + (zachtHeuvel.s[c + 1] - zachtHeuvel.s[c]) * t) / stap;
    const licht = (zx * LX + zy * LY) / (Math.sqrt(zx * zx + zy * zy) || 1);
    // Een zachte bult: de helling licht aan de kant van linksboven, donkerder aan de kant van rechtsonder.
    const helling = 1 - glad(diep / 48);
    if (licht > 0) v.over(k.grasTop, licht * 0.24 * helling);
    else v.over(k.schaduw, -licht * 0.22 * helling);
    // Twee richels van blote aarde in laagjes (de voet en een trede hoger op), hier en daar onder het gras verdwenen;
    // breder en donkerder aan de schaduwkant. (Verder dan 41 naar binnen is er geen richel meer.)
    for (let nr = 0; nr < 2 && diep < 41; nr++) {
      const trede = nr === 0 ? 0 : 21 + 6 * r.trede.op(x / 70, y / 70);
      const binnen = diep - trede; // 0 aan de voet van de richel, `breed` aan de bovenkant
      if (binnen < -0.8 || binnen > 13.8) continue;
      const breuk = r.richel[nr].op(x / 36, y / 36) + 0.35 * r.richelFijn[nr].op(x / 13, y / 13);
      const breed = (nr === 0 ? 13 : 9) * (0.45 + 0.55 * (0.5 - 0.5 * licht)) * helder(0.55 + breuk);
      if (breed < 1.2 || binnen > breed + 0.8) continue;
      const f = helder(binnen / breed);
      const laagje = Math.floor(f * 3 + 0.25 * r.richelLaag.op(x / 9, y / 9));
      const kleur = mixIn(this.kleur, k.aardeDonker, k.aardeLicht, helder(0.3 + 0.45 * licht + 0.3 * f));
      v.over(kleur, helder(binnen + 0.8) * helder(breed + 0.8 - binnen) * 0.92, 0.86 + 0.07 * laagje);
      // Een dun lijntje tussen de laagjes, en een donkere voet.
      const tussen = f * 3 - Math.floor(f * 3);
      if (laagje > 0 && tussen < 0.18) v.tint(k.lijn, 0.35);
      if (binnen < 1.2) v.over(k.lijn, (1.2 - Math.abs(binnen)) * 0.5);
      // Bovenaan hangt het gras er een beetje overheen (een lichte, rafelige rand).
      if (binnen > breed - 1.5) v.over(k.grasTop, 0.3 * helder(binnen - breed + 1.5));
      return;
    }
    v.over(k.grasTop, glad((diep - 28) / 18) * 0.14);
  }
}

// ---------------------------------------------------------------- waas en plukjes

function schilderWaas(land: Landschap, k: Kleuren): HTMLCanvasElement {
  const maat = land.breed * land.vak;
  const n = Math.ceil(maat / WAAS_SCHAAL);
  const doek = document.createElement('canvas');
  doek.width = n;
  doek.height = n;
  const ctx = doek.getContext('2d');
  if (!ctx) return doek;
  const beeld = ctx.createImageData(n, n);
  const d = beeld.data;
  const v = new Verf();
  // Hoeveel bomen rond elk vakje staan (bosgrond is donkerder).
  const bos = (vx: number, vy: number) => {
    let som = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((kaartRaster[vy + dy] ?? '')[vx + dx] === 'B') som++;
    return som / 9;
  };
  const vak = land.vak;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * WAAS_SCHAAL;
      const y = (j + 0.5) * WAAS_SCHAAL;
      v.leeg();
      const fb = land.berg.waarde(x, y);
      // Lichte en donkere plekken in het gras.
      const p = ruis(x / 340, y / 340, 61) + 0.5 * ruis(x / 130, y / 130, 62);
      if (p > 0.3) v.over(k.grasGeel, (p - 0.3) * 0.3);
      else if (p < -0.35) v.over(k.schaduw, (-0.35 - p) * 0.28);
      // Bosgrond: zacht gemengd tussen de vakjes.
      const fx = x / vak - 0.5;
      const fy = y / vak - 0.5;
      const vx = Math.floor(fx);
      const vy = Math.floor(fy);
      const tx = fx - vx;
      const ty = fy - vy;
      const b = bos(vx, vy) * (1 - tx) * (1 - ty) + bos(vx + 1, vy) * tx * (1 - ty) + bos(vx, vy + 1) * (1 - tx) * ty + bos(vx + 1, vy + 1) * tx * ty;
      if (b > 0) v.over(k.schaduw, b * 0.22);
      // De bovenkant van een plateau en van een heuvel is lichter.
      const W = wandBreedte(x, y);
      if (fb < -W) v.over(k.grasTop, glad((-fb - W) / 70) * 0.36);
      if (v.a <= 0.002) continue;
      const q = (j * n + i) * 4;
      d[q] = v.r / v.a;
      d[q + 1] = v.g / v.a;
      d[q + 2] = v.b / v.a;
      d[q + 3] = v.a * 255;
    }
  }
  ctx.putImageData(beeld, 0, 0);
  return doek;
}

function schilderPlukjes(k: Kleuren): HTMLCanvasElement {
  const doek = document.createElement('canvas');
  doek.width = PLUK_MAAT * PLUK_SCHERP;
  doek.height = PLUK_MAAT * PLUK_SCHERP;
  const ctx = doek.getContext('2d');
  if (!ctx) return doek;
  ctx.scale(PLUK_SCHERP, PLUK_SCHERP);
  const t = vastToeval(4242);
  const M = PLUK_MAAT;
  /** Teken iets ook aan de andere kant als het over de rand loopt (naadloos herhalen). */
  const rond = (x: number, y: number, rand: number, teken: (x: number, y: number) => void) => {
    for (const ox of [-M, 0, M]) {
      for (const oy of [-M, 0, M]) {
        if (x + ox < -rand || x + ox > M + rand || y + oy < -rand || y + oy > M + rand) continue;
        teken(x + ox, y + oy);
      }
    }
  };
  ctx.lineCap = 'round';
  // Zachte vegen (een geschilderde ondergrond).
  for (let i = 0; i < 82; i++) {
    const x = t() * M;
    const y = t() * M;
    const r = 6 + t() * 14;
    const a = t() * Math.PI;
    const kleur = t() < 0.5 ? css(k.schaduw, 0.06) : css(k.grasLicht, 0.06);
    rond(x, y, r * 1.5, (px, py) => {
      ctx.fillStyle = kleur;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.5, r * 0.6, a, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Plukjes gras.
  for (let i = 0; i < 270; i++) {
    const x = t() * M;
    const y = t() * M;
    const sprieten = 3 + Math.floor(t() * 3);
    const licht = t() < 0.45;
    const kleur = licht ? css(k.grasLicht, 0.55 + t() * 0.25) : css(k.bladDonker, 0.5 + t() * 0.25);
    const lengte = 3 + t() * 4;
    const hoeken = Array.from({ length: sprieten }, () => -Math.PI / 2 + (t() - 0.5) * 1.4);
    rond(x, y, 10, (px, py) => {
      ctx.strokeStyle = kleur;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      hoeken.forEach((h, s) => {
        ctx.moveTo(px + (s - sprieten / 2) * 0.7, py);
        ctx.quadraticCurveTo(px + Math.cos(h) * lengte * 0.3, py + Math.sin(h) * lengte * 0.6, px + Math.cos(h) * lengte, py + Math.sin(h) * lengte);
      });
      ctx.stroke();
    });
  }
  // Bloemetjes in kleine groepjes (gedempt). Sinds 0.38.0 een derde van eerst (instellingen.landschap.bloemGroepjes).
  const bloemKleuren = [k.bloemWit, k.bloemGeel, k.bloemPaars];
  for (let i = 0; i < instellingen.landschap.bloemGroepjes; i++) {
    const x = t() * M;
    const y = t() * M;
    const kleur = bloemKleuren[Math.floor(t() * bloemKleuren.length)];
    const aantal = 2 + Math.floor(t() * 4);
    const stippen = Array.from({ length: aantal }, () => [(t() - 0.5) * 9, (t() - 0.5) * 7, 0.8 + t() * 0.7] as const);
    rond(x, y, 8, (px, py) => {
      for (const [dx, dy, r] of stippen) {
        ctx.fillStyle = css(k.schaduw, 0.4);
        ctx.beginPath();
        ctx.arc(px + dx + 0.5, py + dy + 0.6, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = css(kleur, 0.85);
        ctx.beginPath();
        ctx.arc(px + dx, py + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
  // Steentjes.
  for (let i = 0; i < 36; i++) {
    const x = t() * M;
    const y = t() * M;
    const r = 0.9 + t() * 1.4;
    const kleur = mix(k.rots, k.rotsDonker, 0.3 + t() * 0.5);
    rond(x, y, 4, (px, py) => {
      ctx.fillStyle = css(kleur, 0.9);
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * 0.75, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = css(k.lijn, 0.55);
      ctx.lineWidth = 0.6;
      ctx.stroke();
    });
  }
  return doek;
}

// ---------------------------------------------------------------- alles samen

/** Even ruimte geven aan de browser (het laadbalkje bijwerken). */
function adem(): Promise<void> {
  return new Promise((klaar) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => klaar());
    else setTimeout(klaar, 0);
  });
}

/** Een paar struiken (verschillende vormen) naast elkaar in één plaatje, voor de losse struiken in het gras. */
function schilderStruiken(k: Kleuren): HTMLCanvasElement {
  const doek = document.createElement('canvas');
  doek.width = STRUIK_SOORTEN * STRUIK_VAK * STRUIK_SCHERP;
  doek.height = STRUIK_VAK * STRUIK_SCHERP;
  const ctx = doek.getContext('2d');
  if (!ctx) return doek;
  ctx.scale(STRUIK_SCHERP, STRUIK_SCHERP);
  const t = vastToeval(777);
  for (let s = 0; s < STRUIK_SOORTEN; s++) {
    const cx = (s + 0.5) * STRUIK_VAK - 3;
    const cy = STRUIK_VAK / 2 - 3;
    const r = STRUIK_R * (0.85 + 0.3 * t());
    const bollen: [number, number, number][] = [];
    const aantal = 5 + Math.floor(t() * 4);
    for (let i = 0; i < aantal; i++) {
      const a = (i / aantal) * Math.PI * 2 + t();
      const afstand = r * (0.3 + 0.3 * t());
      bollen.push([cx + Math.cos(a) * afstand, cy + Math.sin(a) * afstand, r * (0.42 + 0.2 * t())]);
    }
    bollen.push([cx, cy, r * 0.55]);
    tekenStruik(ctx, k, bollen, r);
  }
  return doek;
}

/** De losse struiken in het open gras: niet in het bos, niet op paden of zand, niet bij het kamp. */
function kiesStruiken(land: Landschap): Struik[] {
  const uit: Struik[] = [];
  const maat = land.breed * land.vak;
  const kamp = maat / 2;
  const stap = 24;
  const paden = padStukken(land.lijnen.paden, 0, 0, maat, maat);
  for (let gy = stap / 2; gy < maat; gy += stap) {
    for (let gx = stap / 2; gx < maat; gx += stap) {
      const h = roosterToeval(gx, gy, 9);
      if (h > 0.012) continue;
      const t = vastToeval(Math.floor(h * 2147483646) + 1);
      const x = gx + (t() - 0.5) * stap;
      const y = gy + (t() - 0.5) * stap;
      if (Math.hypot(x - kamp, y - kamp) < 360) continue;
      if (land.berg.waarde(x, y) < 60 || land.water.waarde(x, y) < 60 || land.heuvelVeld.waarde(x, y) < 6) continue;
      const letter = (kaartRaster[Math.floor(y / land.vak)] ?? '')[Math.floor(x / land.vak)];
      if (letter === 'B' || letter === 'L' || letter === 'R') continue;
      if (padAfstand(paden, x, y) < 10) continue;
      if (land.lijnen.zand.some((z) => Math.hypot(x - z.x, y - z.y) < z.r * 1.4)) continue;
      uit.push({ x, y, soort: Math.floor(t() * STRUIK_SOORTEN), schaal: 0.6 + 0.65 * t() });
    }
  }
  return uit;
}

// ---------------------------------------------------------------- in stukken, rond de camera (sinds 0.46.0)

/**
 * Een stuk dat nu geschilderd wordt: over een paar beelden verdeeld. Eerst de versiering opzoeken, dan de beeldpunten
 * (een paar rijen per keer), dan het plaatje vullen en de versiering erop tekenen (een handvol per keer).
 */
interface Klus {
  stuk: number;
  vak: number;
  beeld: ImageData;
  /** De volgende rij beeldpunten die geschilderd moet worden. */
  rij: number;
  /** Linksboven van het plaatje in de wereld (met de rand). */
  ox: number;
  oy: number;
  paden: PadStuk[];
  zand: ZandPlek[];
  /** De versiering (null: nog niet opgezocht) en hoeveel daarvan al op het plaatje staat (-1: plaatje nog niet gevuld). */
  versiering: Versiering[] | null;
  getekend: number;
}

/** Een rechthoek in de wereld. */
export interface Vlak {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Hoe ver versiering (scheuren, rotsblokken, struiken) van zijn plek kan uitsteken (beeldpunten kaart): zo ver rond een
 * stuk wordt naar versiering gekeken.
 */
const VERSIERING_MARGE = 64;
/** Zoveel rijen beeldpunten per keer, daarna wordt de tijd bekeken. */
const RIJEN_PER_KEER = 4;
/** Zoveel stukjes versiering per keer, daarna wordt de tijd bekeken. */
const VERSIERING_PER_KEER = 24;

/**
 * Schildert het landschap in stukken (instellingen.landschap.brok beeldpunten) rond de camera, sinds 0.46.0: de kaart
 * is zo groot dat alles in één keer schilderen te lang zou duren en te veel geheugen zou kosten (te veel voor een
 * iPhone). Er zijn hooguit instellingen.landschap.vakken plaatjes ("vakken"); een stuk ver uit beeld maakt plaats voor
 * een nieuw. Schilderen gebeurt elk beeld een klein beetje (een paar rijen beeldpunten), binnen een vaste tijd, zodat
 * het spel niet hapert; eerst wat in beeld is, dan wat er vlak omheen ligt (waar je naartoe loopt). Waar alleen gras
 * is, wordt niets geschilderd (daar is het toch doorzichtig).
 * Alleen tekenen: dit verandert niets aan het spel (de regels staan in src/systemen/landschap.ts).
 */
export class LandschapSchilder {
  readonly brokMaat = instellingen.landschap.brok;
  readonly rand = RAND;
  readonly scherpte = instellingen.landschap.scherpte;
  /** Zoveel stukken naast elkaar (en onder elkaar) op de kaart. */
  readonly per: number;
  /** Zo breed en hoog is één plaatje (beeldpunten plaatje): een stuk met de rand eromheen. */
  readonly cel: number;
  /** Hooguit zoveel plaatjes. */
  readonly maxVakken: number;
  /** De plaatjes (elk cel × cel), alleen gemaakt als ze nodig zijn. */
  readonly doeken: HTMLCanvasElement[] = [];
  /** Per plaatje: welk stuk erop staat (-1: geen). */
  readonly stukVan: number[] = [];
  /** Wordt aangeroepen als een plaatje klaar is (dan moet het naar de grafische chip). */
  klaar: ((vak: number) => void) | null = null;
  /** De klok (ms) waarmee hij binnen zijn tijd blijft (een test zet er een eigen klok in). */
  klok: () => number = () => performance.now();
  /** Zoveel stukken zijn er in totaal geschilderd (om te meten). */
  geschilderd = 0;
  /** Zoveel tijd (ms) ging het laatste beeld naar schilderen. */
  laatsteMs = 0;
  /** Per stuk: op welk plaatje het staat (-1: geen). */
  private readonly vakVan: Int16Array;
  /** Per stuk: 0 = nog niet bekeken, 1 = niets te schilderen (alleen gras), 2 = wel iets. */
  private readonly staat: Uint8Array;
  private klus: Klus | null = null;
  /** Eén werkplaatje voor de beeldpunten, steeds opnieuw gebruikt (er is maar één klus tegelijk): geen afval. */
  private werkBeeld: ImageData | null = null;
  private readonly boomVak: (x: number, y: number) => boolean;
  private readonly penseel: Penseel;

  constructor(
    private readonly land: Landschap,
    private readonly k: Kleuren,
    vakken: number = instellingen.landschap.vakken,
  ) {
    const maat = land.breed * land.vak;
    this.per = Math.ceil(maat / this.brokMaat);
    this.cel = Math.round((this.brokMaat + RAND * 2) * this.scherpte);
    this.maxVakken = vakken;
    this.vakVan = new Int16Array(this.per * this.per).fill(-1);
    this.staat = new Uint8Array(this.per * this.per);
    this.penseel = new Penseel(land, k, this.cel, this.scherpte);
    // Waar staan bomen? Daar geen riet of struiken (die zouden onder een boom verdwijnen of er raar doorheen steken).
    this.boomVak = (x, y) => (kaartRaster[Math.floor(y / land.vak)] ?? '')[Math.floor(x / land.vak)] === 'B';
  }

  /** Alle plaatjes samen in het werkgeheugen (MB), nu en hooguit. */
  get mb(): number {
    return (this.doeken.length * this.cel * this.cel * 4) / (1024 * 1024);
  }
  get maxMb(): number {
    return (this.maxVakken * this.cel * this.cel * 4) / (1024 * 1024);
  }

  /** Op welk plaatje stuk (i, j) staat, of -1. */
  vakVanStuk(i: number, j: number): number {
    if (i < 0 || j < 0 || i >= this.per || j >= this.per) return -1;
    return this.vakVan[j * this.per + i];
  }

  /** Is er in stuk (i, j) iets te schilderen (rivier, rots, heuvel, pad, zand of versiering)? */
  heeftIets(i: number, j: number): boolean {
    const s = j * this.per + i;
    if (this.staat[s] === 0) this.staat[s] = this.bekijk(i, j) ? 2 : 1;
    return this.staat[s] === 2;
  }

  /**
   * Eén beeld: zorg dat de stukken in `houd` geschilderd worden (eerst die in `zicht`), binnen `budget` ms, of
   * `haast` ms als er in beeld nog iets ontbreekt. Geeft true als er in beeld nog iets ontbreekt.
   */
  werkBij(houd: Vlak, zicht: Vlak, budget: number, haast: number): boolean {
    const begin = this.klok();
    // Een stuk dat nu geschilderd wordt maar al ver uit beeld is: niet afmaken (het plaatje komt weer vrij).
    if (this.klus && !this.binnen(this.klus.stuk, houd)) {
      this.stukVan[this.klus.vak] = -1;
      this.klus = null;
    }
    const haastig = this.ontbreekt(zicht);
    const eind = begin + (haastig ? haast : budget);
    while (this.klok() < eind) {
      if (!this.klus && !this.begin(houd, zicht, eind)) break;
      this.schilderVerder(eind);
    }
    this.laatsteMs = this.klok() - begin;
    return haastig && this.ontbreekt(zicht);
  }

  /** Alles in `vlak` meteen schilderen (bij het opstarten, met het laadbalkje): `voortgang` van 0 tot 1. */
  async schilderMeteen(vlak: Vlak, voortgang: (deel: number) => void): Promise<void> {
    const [i0, j0, i1, j1] = this.stukken(vlak);
    const totaal = (i1 - i0 + 1) * (j1 - j0 + 1);
    let gedaan = 0;
    let begin = performance.now();
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        gedaan++;
        if (!this.heeftIets(i, j) || this.vakVan[j * this.per + i] >= 0) continue;
        const vak = this.vrijVak(vlak);
        if (vak < 0) return;
        this.klus = this.nieuweKlus(j * this.per + i, vak);
        this.schilderVerder(Infinity);
        if (performance.now() - begin > 28) {
          voortgang(gedaan / totaal);
          await adem();
          begin = performance.now();
        }
      }
    }
    voortgang(1);
  }

  // ---------------------------------------------------------------- binnenkant

  /** De stukken (i0, j0, i1, j1) die `vlak` raakt, binnen de kaart. */
  private stukken(vlak: Vlak): [number, number, number, number] {
    const b = this.brokMaat;
    return [
      Math.max(0, Math.floor(vlak.x0 / b)),
      Math.max(0, Math.floor(vlak.y0 / b)),
      Math.min(this.per - 1, Math.floor(vlak.x1 / b)),
      Math.min(this.per - 1, Math.floor(vlak.y1 / b)),
    ];
  }

  private binnen(s: number, vlak: Vlak): boolean {
    const b = this.brokMaat;
    const x = (s % this.per) * b;
    const y = Math.floor(s / this.per) * b;
    return x < vlak.x1 && x + b > vlak.x0 && y < vlak.y1 && y + b > vlak.y0;
  }

  /** Ontbreekt er in `zicht` nog een stuk (iets te schilderen, maar nog geen plaatje)? */
  private ontbreekt(zicht: Vlak): boolean {
    const [i0, j0, i1, j1] = this.stukken(zicht);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const s = j * this.per + i;
        if (this.staat[s] !== 1 && this.vakVan[s] < 0) return true;
      }
    }
    return false;
  }

  /**
   * Kies het volgende stuk om te schilderen (in beeld eerst, dan het dichtst bij het midden van het beeld) en begin
   * eraan. Geeft false als er niets meer te doen is, geen plaatje vrij is, of de tijd (tot `eind`) op is.
   */
  private begin(houd: Vlak, zicht: Vlak, eind: number): boolean {
    const [i0, j0, i1, j1] = this.stukken(houd);
    const mx = (zicht.x0 + zicht.x1) / 2;
    const my = (zicht.y0 + zicht.y1) / 2;
    const b = this.brokMaat;
    for (;;) {
      let beste = -1;
      let besteScore = Infinity;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const s = j * this.per + i;
          if (this.staat[s] === 1 || this.vakVan[s] >= 0) continue;
          const d = Math.hypot((i + 0.5) * b - mx, (j + 0.5) * b - my);
          const score = this.binnen(s, zicht) ? d : d + 1e6;
          if (score < besteScore) {
            besteScore = score;
            beste = s;
          }
        }
      }
      if (beste < 0) return false;
      // Nog niet bekeken: eerst kijken of er iets te schilderen is (snel); alleen gras: het volgende stuk (als er nog
      // tijd is; anders het volgende beeld, wat al bekeken is, wordt onthouden).
      if (!this.heeftIets(beste % this.per, Math.floor(beste / this.per))) {
        if (this.klok() >= eind) return false;
        continue;
      }
      const vak = this.vrijVak(houd);
      if (vak < 0) return false;
      this.klus = this.nieuweKlus(beste, vak);
      return true;
    }
  }

  /** Een vrij plaatje: een nieuw (als het er nog geen maxVakken zijn) of het plaatje van het verste stuk buiten `houd`. */
  private vrijVak(houd: Vlak): number {
    for (let v = 0; v < this.stukVan.length; v++) if (this.stukVan[v] < 0) return v;
    if (this.doeken.length < this.maxVakken) {
      const doek = document.createElement('canvas');
      doek.width = this.cel;
      doek.height = this.cel;
      this.doeken.push(doek);
      this.stukVan.push(-1);
      return this.doeken.length - 1;
    }
    const mx = (houd.x0 + houd.x1) / 2;
    const my = (houd.y0 + houd.y1) / 2;
    const b = this.brokMaat;
    let beste = -1;
    let verst = -1;
    for (let v = 0; v < this.stukVan.length; v++) {
      const s = this.stukVan[v];
      if (s < 0 || this.binnen(s, houd)) continue;
      const d = Math.hypot(((s % this.per) + 0.5) * b - mx, (Math.floor(s / this.per) + 0.5) * b - my);
      if (d > verst) {
        verst = d;
        beste = v;
      }
    }
    if (beste >= 0) {
      this.vakVan[this.stukVan[beste]] = -1;
      this.stukVan[beste] = -1;
    }
    return beste;
  }

  private nieuweKlus(stuk: number, vak: number): Klus {
    const i = stuk % this.per;
    const j = Math.floor(stuk / this.per);
    const b = this.brokMaat;
    const ox = i * b - RAND;
    const oy = j * b - RAND;
    const eind = b + RAND * 2;
    // Het plaatje is nu bezet (nog niet zichtbaar: dat komt als het klaar is).
    this.stukVan[vak] = -1;
    return {
      stuk,
      vak,
      beeld: this.leegWerkBeeld(),
      rij: 0,
      ox,
      oy,
      paden: padStukken(this.land.lijnen.paden, ox, oy, ox + eind, oy + eind),
      zand: this.land.lijnen.zand.filter((z) => z.x + z.r * 1.5 >= ox && z.x - z.r * 1.5 <= ox + eind && z.y + z.r * 1.5 >= oy && z.y - z.r * 1.5 <= oy + eind),
      versiering: null,
      getekend: -1,
    };
  }

  /** Het werkplaatje, helemaal doorzichtig (het wordt maar één keer gemaakt). */
  private leegWerkBeeld(): ImageData {
    if (!this.werkBeeld) this.werkBeeld = new ImageData(this.cel, this.cel);
    else this.werkBeeld.data.fill(0);
    return this.werkBeeld;
  }

  /** De klus verder schilderen tot de tijd op is (tot `eind`); is hij af, dan het plaatje laten zien. */
  private schilderVerder(eind: number): void {
    const klus = this.klus;
    if (!klus) return;
    const n = this.cel;
    if (!klus.versiering) {
      const e = this.brokMaat + RAND * 2;
      klus.versiering = this.versieringIn(klus.ox, klus.oy, klus.ox + e, klus.oy + e);
      if (this.klok() >= eind) return;
    }
    while (klus.rij < n) {
      const tot = Math.min(n, klus.rij + RIJEN_PER_KEER);
      this.penseel.rijen(klus.ox, klus.oy, klus.paden, klus.zand, klus.beeld, klus.rij, tot);
      klus.rij = tot;
      if (this.klok() >= eind) return;
    }
    // In het plaatje zetten, en de versiering erop (een handvol per keer).
    const ctx = this.doeken[klus.vak].getContext('2d');
    if (ctx) {
      if (klus.getekend < 0) {
        ctx.clearRect(0, 0, n, n);
        ctx.putImageData(klus.beeld, 0, 0);
        klus.getekend = 0;
        if (this.klok() >= eind) return;
      }
      const lijst = klus.versiering;
      while (klus.getekend < lijst.length) {
        const tot = Math.min(lijst.length, klus.getekend + VERSIERING_PER_KEER);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, n, n);
        ctx.clip();
        ctx.scale(this.scherpte, this.scherpte);
        ctx.translate(-klus.ox, -klus.oy);
        for (let i = klus.getekend; i < tot; i++) lijst[i].teken(ctx);
        ctx.restore();
        klus.getekend = tot;
        if (klus.getekend < lijst.length && this.klok() >= eind) return;
      }
    }
    // Af: laten zien.
    this.stukVan[klus.vak] = klus.stuk;
    this.vakVan[klus.stuk] = klus.vak;
    this.geschilderd++;
    this.klus = null;
    this.klaar?.(klus.vak);
  }

  /** De versiering die het vlak (x0, y0)-(x1, y1) raakt (en in de goede volgorde: dezelfde als over de hele kaart). */
  private versieringIn(x0: number, y0: number, x1: number, y1: number): Versiering[] {
    const m = VERSIERING_MARGE;
    return maakVersiering(this.land, this.k, (x, y) => !this.boomVak(x, y), x0 - m, y0 - m, x1 + m, y1 + m).filter(
      (s) => s.x1 >= x0 && s.x0 <= x1 && s.y1 >= y0 && s.y0 <= y1,
    );
  }

  /**
   * Is er in stuk (i, j) iets te schilderen: (vlak bij) een rand van een berg, water of een heuvel, een pad, zand of
   * versiering? Midden op een plateau (alleen gras) en in het open gras niet: daar is het toch doorzichtig.
   */
  private bekijk(i: number, j: number): boolean {
    const b = this.brokMaat;
    const marge = 64;
    const land = this.land;
    for (let y = j * b - marge; y <= (j + 1) * b + marge; y += 8) {
      for (let x = i * b - marge; x <= (i + 1) * b + marge; x += 8) {
        const f = land.berg.waarde(x, y);
        if ((f < 50 && f > -64) || land.water.waarde(x, y) < 50 || land.heuvelVeld.waarde(x, y) < 40) return true;
      }
    }
    const x0 = i * b - RAND;
    const y0 = j * b - RAND;
    const x1 = (i + 1) * b + RAND;
    const y1 = (j + 1) * b + RAND;
    for (const lijn of land.lijnen.paden) {
      for (const p of lijn) if (p.x + p.h + 16 >= x0 && p.x - p.h - 16 <= x1 && p.y + p.h + 16 >= y0 && p.y - p.h - 16 <= y1) return true;
    }
    for (const z of land.lijnen.zand) if (z.x + z.r * 1.5 >= x0 && z.x - z.r * 1.5 <= x1 && z.y + z.r * 1.5 >= y0 && z.y - z.r * 1.5 <= y1) return true;
    return this.versieringIn(x0, y0, x1, y1).length > 0;
  }
}

/**
 * Het landschap klaarzetten (bij het opstarten, met het laadbalkje): kleuren, de waas, de plukjes en struiken, en de
 * schilder die de stukken rond de camera schildert. Het stuk rond het kampvuur (zo groot als het beeld in de
 * bouwstand) wordt meteen geschilderd, zodat het spel begint met een af landschap. `voortgang` krijgt een getal van 0
 * tot 1. Werkt in stukjes, zodat de browser tussendoor het balkje kan tekenen.
 */
export async function bakLandschap(voortgang: (deel: number) => void, land: Landschap = hetLandschap): Promise<void> {
  performance.mark?.('landschap-begin');
  const k = maakKleuren();
  const maat = land.breed * land.vak;
  // De vervaagde velden blijven (sinds 0.46.0): er wordt tijdens het spelen bijgeschilderd.
  lichtBerg = vervaagd(land.berg, 3);
  lichtHeuvel = vervaagd(land.heuvelVeld, 3);
  voortgang(0.05);
  await adem();

  const schilder = new LandschapSchilder(land, k);
  const { beginBreed, beginHoog } = instellingen.landschap;
  const m = maat / 2;
  await schilder.schilderMeteen({ x0: m - beginBreed, y0: m - beginHoog, x1: m + beginBreed, y1: m + beginHoog }, (deel) => voortgang(0.05 + 0.75 * deel));

  const waas = schilderWaas(land, k);
  voortgang(0.9);
  await adem();
  const plukjes = schilderPlukjes(k);
  const struikPlaatje = schilderStruiken(k);
  const struiken = kiesStruiken(land);

  // Plekken midden in de rivier en de beken (voor de schittering die erover drijft).
  const stroom: GebakkenLandschap['stroom'] = [];
  for (const lijn of [land.lijnen.rivier, ...land.lijnen.beken]) {
    for (let i = 0; i < lijn.length - 1; i++) {
      const a = lijn[i];
      const b = lijn[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (a.x < -50 || a.y < -50 || a.x > maat + 50 || a.y > maat + 50) continue;
      stroom.push({ x: a.x, y: a.y, rx: (b.x - a.x) / l, ry: (b.y - a.y) / l, h: a.h });
    }
  }

  gebakken = {
    schilder,
    struiken,
    struikPlaatje,
    struikVak: STRUIK_VAK,
    struikScherpte: STRUIK_SCHERP,
    waas,
    waasSchaal: WAAS_SCHAAL,
    plukjes,
    plukjesMaat: PLUK_MAAT,
    stroom,
  };
  // Hoe lang het klaarzetten duurde (om te meten; zichtbaar in de ontwikkelhulp van de browser).
  performance.measure?.('landschap', 'landschap-begin');
  voortgang(1);
}
