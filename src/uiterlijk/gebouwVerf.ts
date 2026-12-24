// Gebouwen, geschilderd (sinds 0.28.0): in de stijl van het landschap en de iconen van Mike. Gouache: mat, gedempte
// kleuren uit het palet, penseelstreken, een licht onregelmatige donkere omlijning en een zachte slagschaduw.
//
// Van boven gezien: je ziet vooral het dak. De ingang zit rechts (lokaal +x), met een duidelijke deur; vóór de deur ligt
// de vrije strook. Elk gebouw heeft een eigen dakvorm en kleur, en iets van zijn functie is te zien.
//
// Het licht komt in de wereld altijd van linksboven. Een gebouw kan in elke hoek staan, dus is er per kwart een eigen
// plaatje (zie lichtKant in gebouwMaat): het ontwerp blijft hetzelfde (zelfde toeval), alleen licht en schaduw draaien.
// Elk plaatje wordt pas geschilderd als het nodig is, en daarna hergebruikt (zuinig: per beeld kost het niets).

import Phaser from 'phaser';
import { palet, type Kleur } from '../stijl/palet';
import { instellingen } from '../config/instellingen';
import { maatVan, lichtKant, type MaatSoort } from '../systemen/gebouwMaat';

/** Zoveel keer zo fijn als in de wereld geschilderd (scherp genoeg op een telefoon, en zuinig met geheugen). */
export const VERF = 3;

export type GeschilderdSoort =
  | 'tent'
  | 'hut'
  | 'kist'
  | 'proviand'
  | 'keuken'
  | 'uitkijktoren'
  | 'opslag'
  | 'houthakkershut'
  | 'wapenkamer'
  | 'verzamelpost'
  | 'werkplaats'
  | 'barak'
  | 'muurtoren'
  | 'omroepmast'
  | 'radiostation'
  // Sinds 0.49.0 (deel I): de steengroeve, de stenen toren en je eigen woning (het erf met een bankje, een tent, een
  // houten hut of het grote huis).
  | 'steengroeve'
  | 'stenenToren'
  | 'woning'
  | 'woningTent'
  | 'woningHut'
  | 'woningHuis';

// ---------------------------------------------------------------- kleuren (alles afgeleid van het palet)

type Tint = number;
const T = (k: Kleur): Tint => k.getal;

/** Twee tinten gemengd (f = 0: alleen a). */
function mix(a: Tint, b: Tint, f: number): Tint {
  const m = (s: number) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

function css(c: Tint, alpha = 1): string {
  return `rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${alpha})`;
}

const ZWART = T(palet.nachtzwart);
const PAPIER = T(palet.oudPapier);

// ---------------------------------------------------------------- het doek en de penselen

type P = [number, number];

interface Doek {
  ctx: CanvasRenderingContext2D;
  /** Richting naar het licht, in het eigen assenstelsel van het gebouw (x, y) met de hoogte (z). */
  L: [number, number, number];
  r: () => number;
}

interface Vak {
  /** Het vaste deel: x0 achter, x1 voor (de ingang), y0 en y1 de zijkanten. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** De vrije strook vóór de ingang (vanaf x1). */
  strook: number;
}

function toeval(zaad: number): () => number {
  let s = (zaad % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function rechthoek(x0: number, y0: number, x1: number, y1: number): P[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

function ovaal(cx: number, cy: number, rx: number, ry: number, n = 18): P[] {
  const uit: P[] = [];
  for (let i = 0; i < n; i++) uit.push([cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);
  return uit;
}

function omvang(pts: P[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

/** Een met de hand getrokken rand: elke zijde in stukjes van ongeveer 6 beeldpunten, een klein beetje verschoven. */
function bibber(d: Doek, pts: P[], sterkte = 0.6, dicht = true): P[] {
  const uit: P[] = [];
  const n = dicht ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const lang = Math.hypot(bx - ax, by - ay) || 1;
    const stukken = Math.max(1, Math.round(lang / 6));
    const nx = -(by - ay) / lang;
    const ny = (bx - ax) / lang;
    for (let k = 0; k < stukken; k++) {
      const f = k / stukken;
      const w = k === 0 ? 0 : (d.r() - 0.5) * 2 * sterkte;
      uit.push([ax + (bx - ax) * f + nx * w, ay + (by - ay) * f + ny * w]);
    }
  }
  if (!dicht) uit.push(pts[pts.length - 1]);
  return uit;
}

function pad(d: Doek, pts: P[], dicht = true): void {
  const c = d.ctx;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (dicht) c.closePath();
}

function vul(d: Doek, pts: P[], kleur: string): void {
  pad(d, pts);
  d.ctx.fillStyle = kleur;
  d.ctx.fill();
}

/** Iets tekenen, alleen binnen de vorm. */
function binnen(d: Doek, pts: P[], teken: () => void): void {
  d.ctx.save();
  pad(d, pts);
  d.ctx.clip();
  teken();
  d.ctx.restore();
}

/** Een lijn (open), bibberig, in een kleur. */
function lijn(d: Doek, pts: P[], dikte: number, kleur: string): void {
  const c = d.ctx;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  pad(d, bibber(d, pts, 0.35, false), false);
  c.strokeStyle = kleur;
  c.lineWidth = dikte;
  c.stroke();
}

/** De donkere omlijning: twee keer een iets andere bibberlijn, zoals een penseel dat niet helemaal gelijk gaat. */
function omlijn(d: Doek, pts: P[], dikte = 1.7): void {
  const c = d.ctx;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const [w, a] of [
    [dikte, 0.85],
    [dikte * 0.55, 0.4],
  ] as const) {
    pad(d, bibber(d, pts, 0.5));
    c.strokeStyle = css(ZWART, a);
    c.lineWidth = w * (0.85 + d.r() * 0.3);
    c.stroke();
  }
}

/** Korte, halfdoorzichtige penseelstreken in een iets lichtere en donkerdere tint: het gouache-gevoel. */
function streken(d: Doek, pts: P[], basis: Tint, aantal: number, lengte: number, hoek: number | null = null): void {
  const v = omvang(pts);
  binnen(d, pts, () => {
    const c = d.ctx;
    c.lineCap = 'round';
    for (let i = 0; i < aantal; i++) {
      const x = v.x0 + d.r() * (v.x1 - v.x0);
      const y = v.y0 + d.r() * (v.y1 - v.y0);
      const h = (hoek ?? d.r() * Math.PI) + (d.r() - 0.5) * 0.5;
      const l = lengte * (0.5 + d.r() * 0.7);
      const licht = d.r() < 0.5;
      c.strokeStyle = css(mix(basis, licht ? PAPIER : ZWART, 0.15 + d.r() * 0.2), 0.2 + d.r() * 0.2);
      c.lineWidth = 0.9 + d.r() * 1.3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
      c.stroke();
    }
  });
}

/** Fijne korrel, zoals de structuur van het papier onder de verf. */
function korrel(d: Doek, pts: P[], aantal: number): void {
  const v = omvang(pts);
  binnen(d, pts, () => {
    const c = d.ctx;
    for (let i = 0; i < aantal; i++) {
      c.fillStyle = css(d.r() < 0.5 ? ZWART : PAPIER, 0.08 + d.r() * 0.06);
      c.fillRect(v.x0 + d.r() * (v.x1 - v.x0), v.y0 + d.r() * (v.y1 - v.y0), 0.8, 0.8);
    }
  });
}

/**
 * Planken over een vorm: `richting` 'x' = de planken lopen langs x (ze liggen naast elkaar in y), 'y' andersom. Elke
 * plank een eigen tint uit `tinten`, met donkere naden, nerf en hier en daar een stootvoeg.
 */
function planken(d: Doek, pts: P[], richting: 'x' | 'y', breedte: number, tinten: Tint[]): void {
  const v = omvang(pts);
  binnen(d, pts, () => {
    const c = d.ctx;
    const van = richting === 'x' ? v.y0 : v.x0;
    const tot = richting === 'x' ? v.y1 : v.x1;
    const lang0 = richting === 'x' ? v.x0 : v.y0;
    const lang1 = richting === 'x' ? v.x1 : v.y1;
    const rect = (p: number, b: number, a0: number, a1: number) =>
      richting === 'x' ? c.fillRect(a0, p, a1 - a0, b) : c.fillRect(p, a0, b, a1 - a0);
    const streep = (p: number, a0: number, a1: number) => {
      c.beginPath();
      if (richting === 'x') c.moveTo(a0, p), c.lineTo(a1, p + (d.r() - 0.5) * 0.6);
      else c.moveTo(p, a0), c.lineTo(p + (d.r() - 0.5) * 0.6, a1);
      c.stroke();
    };
    let p = van - d.r() * breedte * 0.5;
    while (p < tot) {
      const b = breedte * (0.8 + d.r() * 0.45);
      const tint = mix(tinten[Math.floor(d.r() * tinten.length)], d.r() < 0.5 ? PAPIER : ZWART, d.r() * 0.12);
      c.fillStyle = css(tint);
      rect(p, b + 0.4, lang0 - 1, lang1 + 1);
      // Nerf: een paar dunne streepjes langs de plank.
      c.strokeStyle = css(mix(tint, ZWART, 0.4), 0.35);
      c.lineWidth = 0.5;
      for (let k = 0; k < 2; k++) streep(p + b * (0.25 + d.r() * 0.5), lang0 + d.r() * 6, lang1 - d.r() * 6);
      // Soms een stootvoeg: de plank is daar in twee stukken.
      if (d.r() < 0.45) {
        const q = lang0 + (0.25 + d.r() * 0.5) * (lang1 - lang0);
        c.strokeStyle = css(ZWART, 0.5);
        c.lineWidth = 0.7;
        c.beginPath();
        if (richting === 'x') c.moveTo(q, p), c.lineTo(q, p + b);
        else c.moveTo(p, q), c.lineTo(p + b, q);
        c.stroke();
      }
      // De naad met de volgende plank.
      c.strokeStyle = css(ZWART, 0.55);
      c.lineWidth = 0.8;
      streep(p, lang0 - 1, lang1 + 1);
      p += b;
    }
  });
}

/** Lapjes stof over een vorm, met een stippellijntje als stiksel (de tent en het doek van de verzamelpost). */
function lapjes(d: Doek, pts: P[], tinten: Tint[], aantal: number): void {
  const v = omvang(pts);
  binnen(d, pts, () => {
    const c = d.ctx;
    for (let i = 0; i < aantal; i++) {
      const w = 10 + d.r() * 14;
      const h = 8 + d.r() * 12;
      const x = v.x0 + d.r() * Math.max(1, v.x1 - v.x0 - w);
      const y = v.y0 + d.r() * Math.max(1, v.y1 - v.y0 - h);
      const lap = bibber(d, rechthoek(x, y, x + w, y + h), 0.8);
      vul(d, lap, css(tinten[Math.floor(d.r() * tinten.length)]));
      c.setLineDash([1.6, 1.6]);
      pad(d, lap);
      c.strokeStyle = css(ZWART, 0.45);
      c.lineWidth = 0.6;
      c.stroke();
      c.setLineDash([]);
    }
  });
}

type Kant = 'x-' | 'x+' | 'y-' | 'y+' | 'plat';

/** De normaal van een dakvlak dat naar `kant` afloopt (helling: hoe steil, 0 = plat). */
function normaal(kant: Kant, helling = 0.62): [number, number, number] {
  if (kant === 'plat') return [0, 0, 1];
  const z = Math.sqrt(1 - helling * helling);
  const s = kant.endsWith('-') ? -helling : helling;
  return kant.startsWith('x') ? [s, 0, z] : [0, s, z];
}

/** Licht en schaduw op een vlak: lichter als het naar het licht kijkt, donkerder als het ervan wegkijkt. */
function belicht(d: Doek, pts: P[], n: [number, number, number], sterkte = 1): void {
  const [lx, ly, lz] = d.L;
  const v = n[0] * lx + n[1] * ly + n[2] * lz - lz;
  if (Math.abs(v) < 0.01) return;
  vul(d, pts, v > 0 ? css(PAPIER, Math.min(0.3, v * 1.7 * sterkte)) : css(ZWART, Math.min(0.42, -v * 0.85 * sterkte)));
}

/** Tegen het licht in (lokaal): daar valt de schaduw. */
function schaduwKant(d: Doek): P {
  const l = Math.hypot(d.L[0], d.L[1]) || 1;
  return [-d.L[0] / l, -d.L[1] / l];
}

/** Een zachte slagschaduw op de grond, `lengte` beeldpunten tegen het licht in. */
function slagschaduw(d: Doek, pts: P[], lengte: number): void {
  const [sx, sy] = schaduwKant(d);
  for (const [f, a] of [
    [0.45, 0.2],
    [0.8, 0.17],
    [1.1, 0.12],
  ] as const) {
    vul(
      d,
      pts.map(([x, y]) => [x + sx * lengte * f, y + sy * lengte * f] as P),
      css(ZWART, a),
    );
  }
}

/** Een dakvlak van planken: vullen, planken, streken, licht en schaduw. */
function dakvlak(d: Doek, pts: P[], kant: Kant, richting: 'x' | 'y', breedte: number, tinten: Tint[], helling = 0.62): void {
  vul(d, pts, css(tinten[0]));
  planken(d, pts, richting, breedte, tinten);
  streken(d, pts, tinten[0], Math.round(omvangOpp(pts) / 40), 7, richting === 'x' ? 0 : Math.PI / 2);
  belicht(d, pts, normaal(kant, helling));
}

function omvangOpp(pts: P[]): number {
  const v = omvang(pts);
  return (v.x1 - v.x0) * (v.y1 - v.y0);
}

/**
 * De ingang: een donkere deuropening aan de voorkant (x1) met een lichte houten lijst, en een uitgesleten plekje
 * ervoor. `deur`: een dichte deur in die tint (anders een donkere opening).
 */
function ingang(d: Doek, x1: number, yc: number, b: number, deur: Tint | null = null): void {
  vul(d, ovaal(x1 + 9, yc, 9, b * 0.62), css(T(palet.aarde), 0.3));
  const lijst = rechthoek(x1 - 7, yc - b / 2 - 2, x1 + 1.5, yc + b / 2 + 2);
  vul(d, lijst, css(mix(T(palet.hout), PAPIER, 0.25)));
  const gat = rechthoek(x1 - 5.5, yc - b / 2, x1 + 0.5, yc + b / 2);
  if (deur === null) vul(d, gat, css(ZWART, 0.92));
  else {
    vul(d, gat, css(deur));
    planken(d, gat, 'x', 4, [deur, mix(deur, ZWART, 0.2)]);
  }
  omlijn(d, lijst, 1.1);
}

/** Een stam van boven gezien: rond (licht bovenop, donker eronder) met een lichte zaagkant aan het eind. */
function stam(d: Doek, x0: number, x1: number, y: number, dik: number): void {
  const r = dik / 2;
  const lijf = rechthoek(x0, y - r, x1, y + r);
  vul(d, lijf, css(mix(T(palet.hout), T(palet.aarde), 0.35)));
  streken(d, lijf, T(palet.hout), 6, 6, 0);
  const [, ly] = d.L;
  vul(d, rechthoek(x0, ly < 0 ? y - r : y + r * 0.2, x1, ly < 0 ? y - r * 0.2 : y + r), css(PAPIER, 0.16));
  vul(d, rechthoek(x0, ly < 0 ? y + r * 0.35 : y - r, x1, ly < 0 ? y + r : y - r * 0.35), css(ZWART, 0.28));
  const kop = ovaal(x1, y, r * 0.55, r, 12);
  vul(d, kop, css(mix(T(palet.bot), T(palet.hout), 0.35)));
  lijn(d, ovaal(x1, y, r * 0.25, r * 0.5, 8).concat([[x1 + r * 0.25, y]]), 0.5, css(T(palet.hout), 0.8));
  omlijn(d, lijf, 0.9);
  omlijn(d, kop, 0.8);
}

/** Een kratje van boven: planken met een kruisschoor. */
function krat(d: Doek, x: number, y: number, w: number, h: number): void {
  const k = rechthoek(x, y, x + w, y + h);
  slagschaduw(d, k, 3);
  vul(d, k, css(mix(T(palet.hout), PAPIER, 0.2)));
  planken(d, k, 'x', 4, [mix(T(palet.hout), PAPIER, 0.2), T(palet.hout), mix(T(palet.hout), T(palet.aarde), 0.3)]);
  lijn(d, [[x + 1.5, y + 1.5], [x + w - 1.5, y + h - 1.5]], 1.4, css(mix(T(palet.hout), ZWART, 0.4)));
  belicht(d, k, normaal('plat'));
  omlijn(d, k, 1);
}

// ---------------------------------------------------------------- de gebouwen

function tent(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const lijf: P[] = [
    [x0 + 5, y0 + 7],
    [x1 - 1, y0 + 4],
    [x1 - 1, y1 - 4],
    [x0 + 5, y1 - 7],
  ];
  const haringen: P[] = [
    [x0 - 3, y0 - 1],
    [x1 + 5, y0 - 3],
    [x1 + 5, y1 + 3],
    [x0 - 3, y1 + 1],
  ];
  slagschaduw(d, lijf, 6);
  lijf.forEach((p, i) => {
    lijn(d, [p, haringen[i]], 0.7, css(T(palet.bot), 0.75));
    vul(d, ovaal(haringen[i][0], haringen[i][1], 1.3, 1.3, 6), css(T(palet.hout)));
  });
  const doek = [mix(PAPIER, T(palet.aarde), 0.35), mix(T(palet.zombiegroen), T(palet.aarde), 0.45), mix(T(palet.roest), PAPIER, 0.25), mix(PAPIER, T(palet.aarde), 0.15)];
  const boven: P[] = [lijf[0], lijf[1], [x1 - 1, 0], [x0 + 5, 0]];
  const onder: P[] = [[x0 + 5, 0], [x1 - 1, 0], lijf[2], lijf[3]];
  for (const [helft, kant] of [
    [boven, 'y-'],
    [onder, 'y+'],
  ] as const) {
    vul(d, helft, css(doek[0]));
    lapjes(d, helft, doek.slice(1), 3);
    streken(d, helft, doek[0], 26, 7);
    belicht(d, helft, normaal(kant, 0.72));
  }
  // De nok: een paal die er voor en achter iets uitsteekt.
  lijn(d, [[x0 + 1, 0], [x1 + 3, 0]], 2.8, css(mix(T(palet.hout), ZWART, 0.2)));
  lijn(d, [[x0 + 2, -0.6], [x1 + 2, -0.6]], 0.8, css(PAPIER, 0.3));
  // De ingang: een donkere driehoek aan de voorkant, met de flap opengeslagen.
  vul(d, [[x1 - 1, -12], [x1 - 16, 0], [x1 - 1, 12]], css(ZWART, 0.88));
  const flap: P[] = [
    [x1 - 1, -12],
    [x1 - 16, 0],
    [x1 - 8, -19],
  ];
  vul(d, flap, css(mix(doek[0], PAPIER, 0.25)));
  streken(d, flap, doek[0], 5, 5);
  omlijn(d, flap, 1);
  omlijn(d, lijf, 1.6);
  korrel(d, lijf, 90);
}

/**
 * Een houten slaaphut (sinds 0.33.0), 1 x 1 vakje zoals de tent: een blokhut met een plankendak (de nok van achter naar
 * voor), op de hoeken de koppen van de stammen, een lap van de oude tent over het dak en de deur aan de voorkant.
 */
function hut(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const yA = y0 + 3;
  const yB = y1 - 3;
  const dak = rechthoek(x0 + 1, yA, x1 - 1, yB);
  slagschaduw(d, dak, 8);
  const tinten = [mix(T(palet.hout), PAPIER, 0.1), mix(T(palet.hout), T(palet.aarde), 0.25), T(palet.hout), mix(T(palet.roest), T(palet.hout), 0.6)];
  dakvlak(d, rechthoek(x0 + 1, yA, x1 - 1, 0), 'y-', 'y', 6, tinten, 0.66);
  dakvlak(d, rechthoek(x0 + 1, 0, x1 - 1, yB), 'y+', 'y', 6, tinten, 0.66);
  // Een lap van de oude tent over het dak (tegen de regen).
  const doek = mix(PAPIER, T(palet.aarde), 0.35);
  const lap: P[] = [
    [x0 + 7, yA + 4],
    [x0 + 25, yA + 2],
    [x0 + 26, -2],
    [x0 + 8, -1],
  ];
  vul(d, lap, css(doek));
  streken(d, lap, doek, 6, 4);
  belicht(d, lap, normaal('y-', 0.66));
  omlijn(d, lap, 0.9);
  // De nok: een zware balk die er voor en achter iets uitsteekt.
  lijn(d, [[x0 - 1, 0], [x1 + 1, 0]], 3.2, css(mix(T(palet.hout), ZWART, 0.3)));
  lijn(d, [[x0, -0.7], [x1, -0.7]], 0.8, css(PAPIER, 0.25));
  // De koppen van de stammen op de hoeken.
  for (const [x, y] of [
    [x0 + 1, yA],
    [x1 - 1, yA],
    [x0 + 1, yB],
    [x1 - 1, yB],
  ] as P[]) {
    const kop = ovaal(x, y, 2.6, 2.6, 8);
    vul(d, kop, css(mix(T(palet.bot), T(palet.hout), 0.4)));
    omlijn(d, kop, 0.7);
  }
  ingang(d, x1 - 1, 0, 16);
  omlijn(d, dak, 1.6);
  korrel(d, dak, 100);
}

function kist(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const buiten = rechthoek(x0 + 5, y0 + 6, x1 - 4, y1 - 6);
  const binnenVak = rechthoek(x0 + 12, y0 + 13, x1 - 11, y1 - 13);
  slagschaduw(d, buiten, 5);
  const hout = [T(palet.hout), mix(T(palet.hout), T(palet.aarde), 0.4), mix(T(palet.hout), PAPIER, 0.2)];
  vul(d, buiten, css(mix(T(palet.aarde), ZWART, 0.3)));
  planken(d, binnenVak, 'y', 7, [mix(T(palet.aarde), ZWART, 0.25), T(palet.aarde)]);
  // De binnenkant aan de lichte kant ligt in de schaduw van de rand.
  const [sx, sy] = schaduwKant(d);
  vul(
    d,
    sy > 0 ? rechthoek(x0 + 12, y0 + 13, x1 - 11, y0 + 19) : rechthoek(x0 + 12, y1 - 19, x1 - 11, y1 - 13),
    css(ZWART, 0.22),
  );
  vul(d, sx > 0 ? rechthoek(x0 + 12, y0 + 13, x0 + 17, y1 - 13) : rechthoek(x1 - 16, y0 + 13, x1 - 11, y1 - 13), css(ZWART, 0.18));
  const randen = [
    rechthoek(x0 + 5, y0 + 6, x1 - 4, y0 + 13),
    rechthoek(x0 + 5, y1 - 13, x1 - 4, y1 - 6),
    rechthoek(x0 + 5, y0 + 13, x0 + 12, y1 - 13),
    rechthoek(x1 - 11, y0 + 13, x1 - 4, y1 - 13),
  ];
  randen.forEach((r, i) => {
    vul(d, r, css(hout[i % hout.length]));
    planken(d, r, i < 2 ? 'x' : 'y', 3.5, hout);
    belicht(d, r, normaal('plat'));
    omlijn(d, r, 0.9);
  });
  // IJzeren hoeken en een touwhendel aan de voorkant.
  for (const [hx, hy] of [
    [x0 + 5, y0 + 6],
    [x1 - 9, y0 + 6],
    [x0 + 5, y1 - 11],
    [x1 - 9, y1 - 11],
  ] as const) {
    vul(d, rechthoek(hx, hy, hx + 5, hy + 5), css(mix(T(palet.beton), ZWART, 0.3)));
  }
  lijn(d, [[x1 - 3, -6], [x1 + 2, -3], [x1 + 2, 3], [x1 - 3, 6]], 1.4, css(T(palet.bot)));
  omlijn(d, buiten, 1.6);
}

function proviandhut(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const voorX = x1 - 16;
  // De open voorkant: een vloer van planken waar het eten staat.
  const vloer = rechthoek(voorX - 2, y0 + 2, x1 - 1, y1 - 2);
  vul(d, vloer, css(T(palet.aarde)));
  planken(d, vloer, 'y', 6, [T(palet.aarde), mix(T(palet.aarde), T(palet.hout), 0.4)]);
  omlijn(d, vloer, 1);
  // Het dak: één vlak dat naar achteren afloopt (een lessenaarsdak), roestig hout.
  const dak = rechthoek(x0 + 1, y0 + 1, voorX, y1 - 1);
  slagschaduw(d, dak, 8);
  const tinten = [mix(T(palet.roest), T(palet.hout), 0.35), mix(T(palet.roest), T(palet.aarde), 0.3), mix(T(palet.hout), T(palet.roest), 0.3), mix(PAPIER, T(palet.roest), 0.5)];
  dakvlak(d, dak, 'x-', 'x', 9, tinten, 0.4);
  // De dakrand aan de voorkant: een dikke balk.
  lijn(d, [[voorX, y0 + 2], [voorX, y1 - 2]], 3, css(mix(T(palet.hout), ZWART, 0.35)));
  omlijn(d, dak, 1.7);
  korrel(d, dak, 120);
}

/**
 * De keuken (sinds 0.44.0, deel E): de uitgebouwde proviandhut. Een open eetplek met lage muurtjes van stammen, achterin
 * een afdak over de kookhoek (met de schoorsteen van het fornuis) en een toonbank waar het eten staat, vooraan twee
 * tafels met elk vier krukjes (de plekken van keukenZit in Proviand.ts). De ingang is een opening in het voorste muurtje.
 */
function keuken(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const dakX = x0 + 44;
  // De vloer: aangestampte aarde, met planken onder de tafels.
  const vloer = rechthoek(x0 + 2, y0 + 2, x1 - 2, y1 - 2);
  slagschaduw(d, vloer, 3);
  vul(d, vloer, css(mix(T(palet.aarde), T(palet.mosgrauw), 0.3)));
  korrel(d, vloer, 220);
  const plankvloer = rechthoek(dakX + 14, y0 + 8, x1 - 8, y1 - 8);
  vul(d, plankvloer, css(T(palet.aarde)));
  planken(d, plankvloer, 'y', 7, [T(palet.aarde), mix(T(palet.aarde), T(palet.hout), 0.35)]);
  omlijn(d, plankvloer, 0.8);
  // Twee tafels, elk met vier krukjes.
  const licht = [mix(T(palet.hout), PAPIER, 0.25), mix(T(palet.hout), PAPIER, 0.1), T(palet.hout)];
  for (const c of [-46, 46]) {
    for (const [sx, sy] of [
      [14, c - 19],
      [42, c - 19],
      [14, c + 19],
      [42, c + 19],
    ] as const) {
      const kruk = ovaal(sx, sy, 5, 5, 12);
      slagschaduw(d, kruk, 2);
      vul(d, kruk, css(mix(T(palet.hout), PAPIER, 0.2)));
      omlijn(d, kruk, 0.8);
    }
    const tafel = rechthoek(5, c - 10, 51, c + 10);
    slagschaduw(d, tafel, 3);
    vul(d, tafel, css(licht[0]));
    planken(d, tafel, 'y', 5, licht);
    belicht(d, tafel, normaal('plat'));
    omlijn(d, tafel, 1.1);
    // Kommen en een kan op tafel.
    for (const [kx, ky, r] of [
      [16, c - 4, 3],
      [40, c + 4, 3],
      [28, c - 1, 3.6],
    ] as const) {
      const kom = ovaal(kx, ky, r, r, 10);
      vul(d, kom, css(mix(T(palet.beton), PAPIER, 0.35)));
      vul(d, ovaal(kx, ky, r * 0.55, r * 0.55, 8), css(mix(T(palet.roest), T(palet.aarde), 0.4)));
      omlijn(d, kom, 0.6);
    }
  }
  // De lage muurtjes van stammen rondom, met vóór een opening (de ingang).
  const muurtje = (a: P, b: P) => {
    lijn(d, [a, b], 5.2, css(mix(T(palet.hout), ZWART, 0.5)));
    lijn(d, [a, b], 3.4, css(mix(T(palet.hout), T(palet.aarde), 0.25)));
    lijn(d, [a, b], 1, css(PAPIER, 0.22));
  };
  const open = instellingen.proviand.keuken.opening / 2;
  muurtje([x0 + 2, y0 + 2], [x1 - 2, y0 + 2]);
  muurtje([x0 + 2, y1 - 2], [x1 - 2, y1 - 2]);
  muurtje([x0 + 2, y0 + 2], [x0 + 2, y1 - 2]);
  muurtje([x1 - 2, y0 + 2], [x1 - 2, -open]);
  muurtje([x1 - 2, open], [x1 - 2, y1 - 2]);
  // Een uitgesleten plekje vóór de opening.
  vul(d, ovaal(x1 + 8, 0, 8, open * 0.9), css(T(palet.aarde), 0.3));
  // Het afdak over de kookhoek (achter): een lessenaarsdak van roestig plaatijzer.
  const dak = rechthoek(x0 + 1, y0 + 1, dakX, y1 - 1);
  slagschaduw(d, dak, 8);
  const tinten = [mix(T(palet.roest), T(palet.hout), 0.35), mix(T(palet.roest), T(palet.aarde), 0.3), mix(T(palet.hout), T(palet.roest), 0.3), mix(PAPIER, T(palet.roest), 0.5)];
  dakvlak(d, dak, 'x-', 'x', 9, tinten, 0.4);
  lijn(d, [[dakX, y0 + 2], [dakX, y1 - 2]], 3, css(mix(T(palet.hout), ZWART, 0.35)));
  // De schoorsteen van het fornuis, door het dak (met een beetje roet eromheen).
  vul(d, ovaal(x0 + 18, y0 + 28, 10, 10, 16), css(ZWART, 0.12));
  vul(d, ovaal(x0 + 18, y0 + 28, 6, 6, 14), css(mix(T(palet.beton), ZWART, 0.25)));
  vul(d, ovaal(x0 + 18, y0 + 28, 3, 3, 10), css(ZWART, 0.9));
  omlijn(d, ovaal(x0 + 18, y0 + 28, 6, 6, 14), 1);
  omlijn(d, dak, 1.7);
  korrel(d, dak, 160);
  // De toonbank langs de dakrand: daar staat het eten (de blikjes komen erbij, zie proviandPlekken).
  const toonbank = rechthoek(dakX + 1, y0 + 12, dakX + 13, y1 - 12);
  slagschaduw(d, toonbank, 2);
  vul(d, toonbank, css(mix(T(palet.hout), PAPIER, 0.15)));
  planken(d, toonbank, 'x', 6, [mix(T(palet.hout), PAPIER, 0.15), T(palet.hout)]);
  omlijn(d, toonbank, 0.9);
}

function uitkijktoren(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const cx = (x0 + x1) / 2;
  const voet: P[] = [
    [x0 + 4, y0 + 4],
    [x1 - 4, y0 + 4],
    [x1 - 4, y1 - 4],
    [x0 + 4, y1 - 4],
  ];
  const top = rechthoek(cx - 21, -21, cx + 21, 21);
  // Een lange schaduw: hij is hoog. De poten als dunne strepen, het dak als een vlak ver weg.
  const [sx, sy] = schaduwKant(d);
  const ver = 42;
  for (const p of voet) lijn(d, [p, [p[0] + sx * ver, p[1] + sy * ver]], 2.4, css(ZWART, 0.16));
  for (const [f, a] of [
    [0.9, 0.14],
    [1, 0.14],
    [1.08, 0.1],
  ] as const) {
    vul(
      d,
      top.map(([x, y]) => [x + sx * ver * f, y + sy * ver * f] as P),
      css(ZWART, a),
    );
  }
  // Poten en schoren.
  const poot = css(mix(T(palet.hout), ZWART, 0.25));
  voet.forEach((p, i) => {
    lijn(d, [p, top[i]], 4, poot);
    lijn(d, [p, top[(i + 1) % 4]], 1.6, poot);
  });
  // Het platform en de ladder aan de voorkant.
  const vloer = rechthoek(cx - 24, -24, cx + 24, 24);
  const hout = [T(palet.hout), mix(T(palet.hout), PAPIER, 0.2), mix(T(palet.hout), T(palet.aarde), 0.3)];
  vul(d, vloer, css(hout[0]));
  planken(d, vloer, 'y', 6, hout);
  omlijn(d, vloer, 1.3);
  for (const ly of [-5, 5]) lijn(d, [[cx + 24, ly], [x1 + 1, ly]], 1.4, css(T(palet.hout)));
  for (let x = cx + 27; x < x1; x += 3.5) lijn(d, [[x, -5], [x, 5]], 0.9, css(mix(T(palet.hout), PAPIER, 0.25)));
  // Het dak: een piramide van vier vlakken, elk met zijn eigen licht.
  const nok: P = [cx, 0];
  const dak = [mix(T(palet.roest), T(palet.hout), 0.45), mix(T(palet.hout), T(palet.aarde), 0.25), mix(T(palet.roest), PAPIER, 0.25)];
  const vlakken: [P[], Kant][] = [
    [[top[0], top[1], nok], 'y-'],
    [[top[1], top[2], nok], 'x+'],
    [[top[2], top[3], nok], 'y+'],
    [[top[3], top[0], nok], 'x-'],
  ];
  for (const [vlak, kant] of vlakken) {
    vul(d, vlak, css(dak[0]));
    planken(d, vlak, kant.startsWith('x') ? 'x' : 'y', 6, dak);
    belicht(d, vlak, normaal(kant, 0.75));
  }
  for (const p of top) lijn(d, [p, nok], 1, css(ZWART, 0.55));
  omlijn(d, top, 1.6);
}

/**
 * De omroepmast (sinds 0.32.0): een hoge mast van vastgesjorde palen (zoals het icoon), van boven gezien. Vier poten lopen
 * schuin naar een kleine top met drie luidsprekers (hoorns) die naar buiten wijzen. Onderaan een kastje en een lap aan een
 * poot. Een lange schaduw: hij is hoog. Geen ingang.
 */
function omroepmast(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const cx = (x0 + x1) / 2;
  const voet: P[] = [
    [x0 + 6, y0 + 6],
    [x1 - 6, y0 + 6],
    [x1 - 6, y1 - 6],
    [x0 + 6, y1 - 6],
  ];
  const top = rechthoek(cx - 7, -7, cx + 7, 7);
  // De lange schaduw: de poten als strepen naar de verre top, de top met de hoorns als een vlek.
  const [sx, sy] = schaduwKant(d);
  const ver = 52;
  const verTop = top.map(([x, y]) => [x + sx * ver, y + sy * ver] as P);
  voet.forEach((p, i) => lijn(d, [p, verTop[i]], 2.8, css(ZWART, 0.2)));
  for (const [f, a] of [
    [0.92, 0.15],
    [1, 0.15],
    [1.07, 0.1],
  ] as const) {
    vul(d, ovaal(cx + sx * ver * f, sy * ver * f, 15, 15, 14), css(ZWART, a));
  }
  // Kruisschoren, dan de poten (palen met een lichte kant).
  const poot = css(mix(T(palet.hout), ZWART, 0.3));
  voet.forEach((p, i) => {
    lijn(d, [p, top[(i + 1) % 4]], 1.4, poot);
    lijn(d, [voet[(i + 1) % 4], top[i]], 1.4, poot);
  });
  voet.forEach((p, i) => {
    lijn(d, [p, top[i]], 3.6, poot);
    lijn(d, [p, top[i]], 1.1, css(mix(T(palet.hout), PAPIER, 0.18)));
  });
  // Touw om de palen: een paar donkere slagen dwars over elke paal (geen bolletjes).
  const touw = css(mix(T(palet.aarde), ZWART, 0.25));
  voet.forEach((p, i) => {
    const dx = top[i][0] - p[0];
    const dy = top[i][1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    for (const t of [0.42, 0.5]) {
      const m: P = [p[0] + dx * t, p[1] + dy * t];
      lijn(d, [[m[0] - nx * 2.6, m[1] - ny * 2.6], [m[0] + nx * 2.6, m[1] + ny * 2.6]], 1.3, touw);
    }
  });
  // Onderaan: het kastje (de versterker) en een lap aan een poot.
  const kast = rechthoek(x1 - 21, y1 - 18, x1 - 9, y1 - 8);
  vul(d, kast, css(mix(T(palet.roest), T(palet.aarde), 0.4)));
  belicht(d, kast, normaal('plat'));
  omlijn(d, kast, 1);
  const lap = bibber(d, rechthoek(x0 + 4, y1 - 17, x0 + 10, y1 - 7), 0.4);
  vul(d, lap, css(mix(PAPIER, T(palet.aarde), 0.3)));
  omlijn(d, lap, 0.8);
  // De top: een plankje met drie hoorns naar buiten (opzij en naar voren).
  vul(d, top, css(mix(T(palet.hout), T(palet.aarde), 0.2)));
  omlijn(d, top, 1.1);
  const metaal = mix(T(palet.beton), T(palet.roest), 0.35);
  const hoorns: [number, Kant][] = [
    [-Math.PI / 2, 'y-'],
    [Math.PI / 2, 'y+'],
    [0, 'x+'],
  ];
  for (const [hoek, kant] of hoorns) {
    const c = Math.cos(hoek);
    const s = Math.sin(hoek);
    const w = (a: number, b: number): P => [cx + c * a - s * b, s * a + c * b];
    const hoorn: P[] = [w(5, -2.5), w(19, -7), w(19, 7), w(5, 2.5)];
    vul(d, hoorn, css(metaal));
    belicht(d, hoorn, normaal(kant, 0.5));
    omlijn(d, hoorn, 1);
    const mond = w(19, 0);
    const opzij = kant === 'x+';
    vul(d, ovaal(mond[0], mond[1], opzij ? 2 : 6.5, opzij ? 6.5 : 2, 12), css(ZWART, 0.85));
  }
  korrel(d, top, 30);
}

/**
 * Het radiostation (sinds 0.48.0, deel H): een houten hut met een dak van golfplaat (roestig staal) en een schotel erop,
 * en achteraan een hoge antenne van stalen buizen met tuidraden naar drie haringen. Een lange schaduw: de antenne is
 * hoog. Een deur vooraan, geen strook (er hoeft niemand naar binnen).
 */
function radiostation(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const ax = x0 + 17;
  const ay = y0 + 17;
  // De lange schaduw van de antenne: de poten als strepen naar de verre top, met een vlekje voor het topje.
  const [sx, sy] = schaduwKant(d);
  const ver = 42;
  const verTop: P = [ax + sx * ver, ay + sy * ver];
  const poten: P[] = [
    [ax - 13, ay - 11],
    [ax + 13, ay - 11],
    [ax, ay + 14],
  ];
  for (const p of poten) lijn(d, [p, verTop], 3, css(ZWART, 0.26));
  vul(d, ovaal(verTop[0], verTop[1], 5, 5, 10), css(ZWART, 0.22));
  // De hut: één dakvlak van golfplaat dat naar voren afloopt, met roestplekken.
  const yA = y0 + 34;
  const dak = rechthoek(x0 + 3, yA, x1 - 2, y1 - 2);
  slagschaduw(d, dak, 9);
  const plaat = [mix(T(palet.beton), T(palet.roest), 0.22), mix(T(palet.beton), ZWART, 0.22), mix(T(palet.beton), T(palet.roest), 0.4), mix(T(palet.beton), PAPIER, 0.12)];
  dakvlak(d, dak, 'x+', 'y', 4.5, plaat, 0.35);
  binnen(d, dak, () => {
    for (let i = 0; i < 7; i++) vul(d, bibber(d, ovaal(x0 + 12 + d.r() * 100, yA + 8 + d.r() * (y1 - yA - 16), 3 + d.r() * 7, 2 + d.r() * 4, 10), 0.5), css(T(palet.roest), 0.28));
  });
  // Een zware balk over de bovenkant, waar de golfplaat op ligt.
  lijn(d, [[x0 + 3, yA + 2], [x1 - 2, yA + 2]], 3, css(mix(T(palet.hout), ZWART, 0.35)));
  omlijn(d, dak, 1.8);
  korrel(d, dak, 150);
  // De schotel op het dak (naar de lucht gericht), met zijn kastje.
  const sxc = x0 + 34;
  const syc = yA + 30;
  const schotel = ovaal(sxc, syc, 11, 9, 18);
  vul(d, ovaal(sxc + 3, syc + 3, 11, 9, 18), css(ZWART, 0.3));
  vul(d, schotel, css(mix(T(palet.beton), PAPIER, 0.38)));
  belicht(d, schotel, normaal('x-', 0.45));
  omlijn(d, schotel, 1);
  lijn(d, [[sxc, syc], [sxc + 7, syc - 3]], 1.2, css(ZWART, 0.7));
  vul(d, ovaal(sxc + 7, syc - 3, 1.8, 1.8, 8), css(ZWART, 0.85));
  // Een kist met accu's naast de deur (zodat de radio ook zonder vuur werkt).
  krat(d, x1 - 26, y1 - 22, 14, 11);
  // De kabels van de antenne over het dak naar binnen.
  lijn(d, [[ax + 3, ay + 7], [x0 + 22, yA - 2], [x0 + 30, yA + 10], [sxc - 4, syc - 6]], 1, css(ZWART, 0.75));
  // De antenne zelf: drie stalen poten naar een klein topje, met schoren, en tuidraden naar drie haringen.
  const top: P[] = poten.map(([x, y]) => [ax + (x - ax) * 0.25, ay + (y - ay) * 0.25] as P);
  const staal = css(mix(T(palet.beton), PAPIER, 0.25));
  const donker = css(mix(T(palet.beton), ZWART, 0.35));
  poten.forEach((p, i) => {
    lijn(d, [p, top[(i + 1) % 3]], 1, donker);
    lijn(d, [poten[(i + 1) % 3], top[i]], 1, donker);
  });
  for (const t of [0.35, 0.7]) {
    const ring = poten.map(([x, y], i) => [x + (top[i][0] - x) * t, y + (top[i][1] - y) * t] as P);
    lijn(d, ring.concat([ring[0]]), 0.9, donker);
  }
  poten.forEach((p, i) => {
    lijn(d, [p, top[i]], 3.2, donker);
    lijn(d, [p, top[i]], 1.2, staal);
    vul(d, ovaal(p[0], p[1], 2.4, 2.4, 8), css(mix(T(palet.beton), ZWART, 0.5)));
  });
  const haringen: P[] = [
    [x0 + 2, ay + 4],
    [ax + 5, y0 + 2],
    [ax + 22, ay + 16],
  ];
  for (const h of haringen) {
    lijn(d, [[ax, ay], h], 0.7, css(PAPIER, 0.55));
    vul(d, ovaal(h[0], h[1], 1.6, 1.6, 8), css(ZWART, 0.8));
  }
  // Bovenop een rood lampje (zoals op elke hoge mast).
  vul(d, ovaal(ax, ay, 2.6, 2.6, 10), css(ZWART, 0.7));
  vul(d, ovaal(ax, ay, 1.7, 1.7, 10), css(T(palet.roest)));
  vul(d, ovaal(ax - 0.5, ay - 0.5, 0.6, 0.6, 6), css(PAPIER, 0.7));
  // De deur vooraan.
  ingang(d, x1 - 2, (yA + y1) / 2, 20, mix(T(palet.hout), ZWART, 0.35));
}

/**
 * De muurtoren (sinds 0.29.0): een houten platform op vier zware palen, midden op de muur. x loopt langs de muur: daar
 * komt de loopbrug in en uit (open). Aan de twee buitenkanten (y) een borstwering. Een korte slagschaduw: hij is hoger
 * dan de muur. Geen dak: wie erop staat, zie je.
 */
function muurtoren(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const vloer = rechthoek(x0 + 2, y0 + 2, x1 - 2, y1 - 2);
  slagschaduw(d, rechthoek(x0, y0, x1, y1), 12);
  // De palen op de hoeken steken iets buiten de vloer uit.
  const paalKleur = css(mix(T(palet.hout), ZWART, 0.4));
  const hoeken: P[] = [
    [x0 + 3, y0 + 3],
    [x1 - 3, y0 + 3],
    [x1 - 3, y1 - 3],
    [x0 + 3, y1 - 3],
  ];
  // De vloer: planken dwars op de muur, zoals de loopbrug.
  const hout = [T(palet.hout), mix(T(palet.hout), PAPIER, 0.2), mix(T(palet.hout), T(palet.aarde), 0.3)];
  vul(d, vloer, css(hout[0]));
  planken(d, vloer, 'y', 6, hout);
  belicht(d, vloer, normaal('plat'));
  // Een luik in het midden (daar klim je op), donker met een ijzeren ring.
  const luik = rechthoek(-7, -7, 7, 7);
  vul(d, luik, css(mix(T(palet.hout), ZWART, 0.45)));
  omlijn(d, luik, 1);
  omlijn(d, ovaal(3, 0, 2.2, 2.2, 10), 0.9);
  omlijn(d, vloer, 1.4);
  // De borstwering aan de buitenkanten: een rand van donkerder hout, met licht en schaduw naar zijn kant.
  const rand = [mix(T(palet.hout), T(palet.aarde), 0.5), mix(T(palet.hout), T(palet.aarde), 0.25), mix(T(palet.aarde), ZWART, 0.1)];
  const wering: [P[], Kant][] = [
    [rechthoek(x0 + 2, y0 + 2, x1 - 2, y0 + 9), 'y-'],
    [rechthoek(x0 + 2, y1 - 9, x1 - 2, y1 - 2), 'y+'],
  ];
  for (const [w, kant] of wering) {
    vul(d, w, css(rand[0]));
    planken(d, w, 'x', 4, rand);
    belicht(d, w, normaal(kant, 0.85));
    vul(d, rechthoek(w[0][0], w[0][1], w[1][0], w[0][1] + 1.4), css(PAPIER, 0.16));
    omlijn(d, w, 1.2);
  }
  for (const [px, py] of hoeken) {
    const paal = rechthoek(px - 5, py - 5, px + 5, py + 5);
    vul(d, paal, paalKleur);
    vul(d, rechthoek(px - 5, py - 5, px + 5, py - 2.5), css(PAPIER, 0.16));
    omlijn(d, paal, 1.1);
  }
  korrel(d, vloer, 90);
}

function opslag(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const r = 6;
  // De grond binnen: aangestampte aarde.
  const grond = rechthoek(x0 + 2, y0 + 2, x1 - 2, y1 - 2);
  vul(d, grond, css(mix(T(palet.aarde), T(palet.mosgrauw), 0.25), 0.85));
  streken(d, grond, T(palet.aarde), 90, 10);
  korrel(d, grond, 200);
  // Een laag hek van planken met palen.
  const zijden: [P[], 'x' | 'y'][] = [
    [rechthoek(x0, y0, x1, y0 + r), 'x'],
    [rechthoek(x0, y1 - r, x1, y1), 'x'],
    [rechthoek(x0, y0 + r, x0 + r, y1 - r), 'y'],
    [rechthoek(x1 - r, y0 + r, x1, y1 - r), 'y'],
  ];
  for (const [z] of zijden) slagschaduw(d, z, 4);
  const hout = [T(palet.hout), mix(T(palet.hout), T(palet.aarde), 0.35), mix(T(palet.hout), PAPIER, 0.15)];
  for (const [z, richting] of zijden) {
    vul(d, z, css(hout[0]));
    planken(d, z, richting, 3, hout);
    belicht(d, z, normaal('plat'));
    omlijn(d, z, 1);
  }
  const xm = (x0 + x1) / 2;
  const ym = (y0 + y1) / 2;
  for (const px of [x0 + r / 2, xm, x1 - r / 2]) {
    for (const py of [y0 + r / 2, ym, y1 - r / 2]) {
      if (px === xm && py === ym) continue;
      const paal = rechthoek(px - 4.5, py - 4.5, px + 4.5, py + 4.5);
      slagschaduw(d, paal, 4);
      vul(d, paal, css(mix(T(palet.aarde), ZWART, 0.15)));
      vul(d, rechthoek(px - 4.5, py - 4.5, px + 4.5, py - 2), css(PAPIER, 0.18));
      omlijn(d, paal, 1);
    }
  }
}

function houthakkershut(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const stapelB = 30;
  // De houtstapel langs de zijkant, met vooraan het hakblok.
  const stapelVak = rechthoek(x0 + 2, y0 + 2, x1 - 28, y0 + stapelB);
  slagschaduw(d, stapelVak, 5);
  vul(d, stapelVak, css(mix(T(palet.aarde), ZWART, 0.25)));
  for (let i = 0; i < 4; i++) stam(d, x0 + 4 + (i % 2) * 3, x1 - 31 - ((i * 7) % 5), y0 + 6 + i * 6.6, 7);
  const blok = ovaal(x1 - 14, y0 + 15, 9, 9, 16);
  slagschaduw(d, blok, 4);
  vul(d, blok, css(mix(T(palet.bot), T(palet.hout), 0.45)));
  for (const s of [6, 3.5]) lijn(d, ovaal(x1 - 14, y0 + 15, s, s, 12).concat([[x1 - 14 + s, y0 + 15]]), 0.5, css(T(palet.hout), 0.8));
  omlijn(d, blok, 1.2);
  // De bijl in het blok: een steel en een ijzeren kop.
  lijn(d, [[x1 - 14, y0 + 15], [x1 - 1, y0 + 25]], 2, css(mix(T(palet.hout), PAPIER, 0.2)));
  vul(d, [[x1 - 17, y0 + 11], [x1 - 11, y0 + 11], [x1 - 12, y0 + 19], [x1 - 16, y0 + 19]], css(T(palet.beton)));
  omlijn(d, [[x1 - 17, y0 + 11], [x1 - 11, y0 + 11], [x1 - 12, y0 + 19], [x1 - 16, y0 + 19]], 0.8);
  // Het hutje: een zadeldak met de nok van achter naar voor, bemost hout.
  const yA = y0 + stapelB + 2;
  const yB = y1 - 2;
  const ym = (yA + yB) / 2;
  const dak = rechthoek(x0 + 2, yA, x1 - 1, yB);
  slagschaduw(d, dak, 9);
  const tinten = [mix(T(palet.mosgrauw), T(palet.hout), 0.45), mix(T(palet.zombiegroen), T(palet.aarde), 0.5), mix(T(palet.hout), T(palet.aarde), 0.3), mix(T(palet.roest), T(palet.hout), 0.5)];
  dakvlak(d, rechthoek(x0 + 2, yA, x1 - 1, ym), 'y-', 'y', 9, tinten, 0.66);
  dakvlak(d, rechthoek(x0 + 2, ym, x1 - 1, yB), 'y+', 'y', 9, tinten, 0.66);
  for (let i = 0; i < 5; i++) vul(d, ovaal(x0 + 12 + d.r() * 90, yA + 6 + d.r() * (yB - yA - 12), 4 + d.r() * 5, 3 + d.r() * 4, 10), css(T(palet.zombiegroen), 0.22));
  lijn(d, [[x0 + 2, ym], [x1 - 1, ym]], 3, css(mix(T(palet.hout), ZWART, 0.3)));
  ingang(d, x1 - 1, ym, 22);
  omlijn(d, dak, 1.8);
  korrel(d, dak, 160);
}

function wapenkamer(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const xm = (x0 + x1) / 2;
  const buiten = rechthoek(x0 + 1, y0 + 1, x1 - 1, y1 - 1);
  slagschaduw(d, buiten, 9);
  // Een schilddak (vier vlakken) van donker, stevig hout.
  const n1: P = [xm, y0 + 38];
  const n2: P = [xm, y1 - 38];
  const tinten = [mix(T(palet.hout), ZWART, 0.4), mix(T(palet.hout), ZWART, 0.55), mix(T(palet.aarde), ZWART, 0.3), mix(T(palet.hout), ZWART, 0.3)];
  const vlakken: [P[], Kant][] = [
    [[[x0 + 1, y0 + 1], n1, n2, [x0 + 1, y1 - 1]], 'x-'],
    [[[x1 - 1, y0 + 1], [x1 - 1, y1 - 1], n2, n1], 'x+'],
    [[[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], n1], 'y-'],
    [[[x0 + 1, y1 - 1], n2, [x1 - 1, y1 - 1]], 'y+'],
  ];
  for (const [vlak, kant] of vlakken) dakvlak(d, vlak, kant, kant.startsWith('x') ? 'x' : 'y', 8, tinten, 0.7);
  // IJzeren banden over het dak, met klinknagels.
  const ijzer = mix(T(palet.beton), ZWART, 0.25);
  for (const yb of [y0 + 26, y1 - 26]) {
    const band = rechthoek(x0 + 1, yb - 2.5, x1 - 1, yb + 2.5);
    vul(d, band, css(ijzer));
    vul(d, rechthoek(x0 + 1, yb - 2.5, x1 - 1, yb - 1.2), css(PAPIER, 0.18));
    for (let x = x0 + 6; x < x1 - 3; x += 10) vul(d, ovaal(x, yb, 0.9, 0.9, 6), css(PAPIER, 0.55));
    omlijn(d, band, 0.8);
  }
  lijn(d, [[x0 + 1, y0 + 1], n1, [x1 - 1, y0 + 1]], 1, css(ZWART, 0.6));
  lijn(d, [[x0 + 1, y1 - 1], n2, [x1 - 1, y1 - 1]], 1, css(ZWART, 0.6));
  lijn(d, [n1, n2], 2.4, css(mix(T(palet.hout), ZWART, 0.6)));
  // De zware deur, met ijzeren beslag en een ring.
  const deur = mix(T(palet.hout), ZWART, 0.5);
  ingang(d, x1 - 1, 0, 28, deur);
  for (const yb of [-8, 8]) vul(d, rechthoek(x1 - 5.5, yb - 1.2, x1 + 0.5, yb + 1.2), css(ijzer));
  lijn(d, ovaal(x1 - 1.5, 3, 1.6, 1.6, 8).concat([[x1 + 0.1, 3]]), 0.7, css(T(palet.bot)));
  omlijn(d, buiten, 1.9);
  korrel(d, buiten, 160);
}

function verzamelpost(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const voorX = x1 - 34;
  // De grond onder het afdak.
  const grond = rechthoek(x0 + 2, y0 + 2, x1 - 2, y1 - 2);
  vul(d, grond, css(mix(T(palet.aarde), T(palet.mosgrauw), 0.3), 0.6));
  korrel(d, grond, 120);
  // Vooraan: een tafel met spullen erop, en kratten aan beide kanten.
  const tafel = rechthoek(voorX + 7, y0 + 26, voorX + 21, y1 - 26);
  slagschaduw(d, tafel, 3);
  const licht = [mix(T(palet.hout), PAPIER, 0.25), T(palet.hout), mix(T(palet.hout), PAPIER, 0.1)];
  vul(d, tafel, css(licht[0]));
  planken(d, tafel, 'y', 4.5, licht);
  belicht(d, tafel, normaal('plat'));
  omlijn(d, tafel, 1.1);
  for (const [bx, by] of [
    [voorX + 11, -14],
    [voorX + 16, -4],
    [voorX + 12, 9],
  ] as const) {
    vul(d, ovaal(bx, by, 2.6, 2.6, 8), css(T(palet.beton)));
    omlijn(d, ovaal(bx, by, 2.6, 2.6, 8), 0.7);
  }
  const zak = ovaal(voorX + 14, 22, 5, 6.5, 12);
  vul(d, zak, css(mix(T(palet.bot), T(palet.aarde), 0.3)));
  omlijn(d, zak, 0.9);
  krat(d, x1 - 16, y0 + 4, 13, 13);
  krat(d, x1 - 19, y0 + 18, 11, 11);
  krat(d, x1 - 16, y1 - 17, 13, 13);
  // Het doek: banen stof over de achterkant, met een rafelige voorrand.
  const doek: P[] = [
    [x0 + 3, y0 + 4],
    [voorX + 2, y0 + 2],
    [voorX + 6, y1 - 2],
    [x0 + 3, y1 - 4],
  ];
  slagschaduw(d, doek, 8);
  // Gedempte kleuren (oud zeildoek): vaal geel, steenrood en grijsgroen.
  const stof = [mix(PAPIER, T(palet.aarde), 0.42), mix(T(palet.roest), T(palet.aarde), 0.3), mix(T(palet.bot), T(palet.mosgrauw), 0.3)];
  vul(d, doek, css(stof[0]));
  planken(d, doek, 'x', 18, stof);
  streken(d, doek, stof[0], 50, 8);
  // Het doek hangt door in het midden: daar is het iets donkerder, naar de palen toe lichter.
  const mx = (x0 + voorX) / 2;
  binnen(d, doek, () => {
    for (let i = 1; i <= 4; i++) vul(d, ovaal(mx, 0, ((voorX - x0) / 2) * (i / 4.4), ((y1 - y0) / 2) * (i / 4.4), 20), css(ZWART, 0.035));
  });
  belicht(d, doek, normaal('x-', 0.3));
  // Palen op de hoeken en touwen naar haringen achter.
  for (const [px, py] of doek) vul(d, ovaal(px, py, 2.4, 2.4, 8), css(mix(T(palet.hout), ZWART, 0.35)));
  lijn(d, [[x0 + 3, y0 + 4], [x0 - 4, y0 - 2]], 0.7, css(T(palet.bot), 0.8));
  lijn(d, [[x0 + 3, y1 - 4], [x0 - 4, y1 + 2]], 0.7, css(T(palet.bot), 0.8));
  // De rafelige voorrand: kleine driehoekjes stof.
  for (let y = y0 + 5; y < y1 - 6; y += 7) {
    const x = voorX + 2 + ((y - y0) / (y1 - y0)) * 4;
    vul(d, [[x, y], [x + 4, y + 3.5], [x, y + 7]], css(stof[Math.floor(d.r() * stof.length)]));
  }
  omlijn(d, doek, 1.7);
  vul(d, ovaal(x1 + 8, 0, 8, 14), css(T(palet.aarde), 0.25));
}

function werkplaats(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const voorX = x1 - 36;
  // De open voorkant: een plankenvloer met een werkbank, een zaagbok en losse planken.
  const vloer = rechthoek(voorX - 2, y0 + 2, x1 - 1, y1 - 2);
  vul(d, vloer, css(T(palet.aarde)));
  planken(d, vloer, 'x', 7, [T(palet.aarde), mix(T(palet.aarde), T(palet.hout), 0.35)]);
  omlijn(d, vloer, 1);
  const bank = rechthoek(voorX + 8, y0 + 28, voorX + 23, y1 - 48);
  slagschaduw(d, bank, 3);
  const licht = [mix(T(palet.hout), PAPIER, 0.3), mix(T(palet.hout), PAPIER, 0.15), T(palet.hout)];
  vul(d, bank, css(licht[0]));
  planken(d, bank, 'y', 5, licht);
  belicht(d, bank, normaal('plat'));
  omlijn(d, bank, 1.1);
  // Een zaag op de bank: een ijzeren blad met tanden en een houten handvat.
  const blad: P[] = [
    [voorX + 11, -30],
    [voorX + 17, -30],
    [voorX + 19, 4],
    [voorX + 12, 4],
  ];
  vul(d, blad, css(mix(T(palet.beton), PAPIER, 0.15)));
  for (let y = -28; y < 3; y += 2.5) lijn(d, [[voorX + 11.5 + ((y + 30) / 34) * 1, y], [voorX + 10, y + 1.2]], 0.6, css(ZWART, 0.6));
  omlijn(d, blad, 0.9);
  vul(d, rechthoek(voorX + 11, 4, voorX + 20, 11), css(mix(T(palet.hout), ZWART, 0.15)));
  omlijn(d, rechthoek(voorX + 11, 4, voorX + 20, 11), 0.8);
  for (const y of [y0 + 36, y0 + 44]) {
    const plank = rechthoek(voorX + 9, y, voorX + 22, y + 5);
    vul(d, plank, css(mix(T(palet.bot), T(palet.hout), 0.4)));
    omlijn(d, plank, 0.7);
  }
  // Losse planken vooraan in de hoek.
  for (let i = 0; i < 3; i++) {
    const plank = rechthoek(voorX + 6 + i * 2, y1 - 40 + i * 9, x1 - 4, y1 - 34 + i * 9);
    slagschaduw(d, plank, 2);
    vul(d, plank, css(mix(T(palet.bot), T(palet.hout), 0.3 + i * 0.1)));
    omlijn(d, plank, 0.8);
  }
  // Het dak: een zadeldak met de nok in de lengte, licht hout.
  const xm = (x0 + voorX) / 2;
  const dak = rechthoek(x0 + 1, y0 + 1, voorX, y1 - 1);
  slagschaduw(d, dak, 9);
  const tinten = [mix(T(palet.bot), T(palet.hout), 0.45), mix(T(palet.hout), PAPIER, 0.3), mix(T(palet.hout), T(palet.aarde), 0.2), mix(T(palet.roest), T(palet.bot), 0.5)];
  dakvlak(d, rechthoek(x0 + 1, y0 + 1, xm, y1 - 1), 'x-', 'x', 10, tinten, 0.62);
  dakvlak(d, rechthoek(xm, y0 + 1, voorX, y1 - 1), 'x+', 'x', 10, tinten, 0.62);
  lijn(d, [[xm, y0 + 1], [xm, y1 - 1]], 3, css(mix(T(palet.hout), ZWART, 0.3)));
  omlijn(d, dak, 1.8);
  korrel(d, dak, 200);
  // Gereedschap aan de muur onder de dakrand: een hamer, een bijl, een tang en een zaag.
  const ijzer = css(T(palet.beton));
  const steel = css(mix(T(palet.hout), PAPIER, 0.2));
  const plekken = [y0 + 14, y0 + 24, y1 - 30, y1 - 18];
  plekken.forEach((y, i) => {
    lijn(d, [[voorX, y], [voorX + 9, y]], 1.6, steel);
    if (i === 0) vul(d, rechthoek(voorX + 8, y - 3, voorX + 11, y + 3), ijzer);
    else if (i === 1) vul(d, [[voorX + 7, y - 4], [voorX + 11, y - 2], [voorX + 11, y + 2], [voorX + 7, y + 1]], ijzer);
    else if (i === 2) lijn(d, [[voorX + 2, y - 2], [voorX + 9, y + 2]], 1.2, ijzer);
    else vul(d, [[voorX + 3, y - 3], [voorX + 11, y - 2], [voorX + 11, y + 1], [voorX + 3, y + 3]], ijzer);
  });
  vul(d, ovaal(x1 + 8, 0, 8, 16), css(T(palet.aarde), 0.25));
}

function barak(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const xm = (x0 + x1) / 2;
  const buiten = rechthoek(x0 + 1, y0 + 1, x1 - 1, y1 - 1);
  slagschaduw(d, buiten, 10);
  // Een lang zadeldak met de nok in de lengte, bedekt met banen grijs dakleer.
  const tinten = [mix(T(palet.beton), T(palet.mosgrauw), 0.3), mix(T(palet.beton), T(palet.asfalt), 0.45), mix(T(palet.beton), ZWART, 0.2), mix(T(palet.mosgrauw), T(palet.beton), 0.4)];
  dakvlak(d, rechthoek(x0 + 1, y0 + 1, xm, y1 - 1), 'x-', 'y', 11, tinten, 0.62);
  dakvlak(d, rechthoek(xm, y0 + 1, x1 - 1, y1 - 1), 'x+', 'y', 11, tinten, 0.62);
  // Ramen in het dak: twee voor, twee achter.
  const raam = (cx: number, cy: number) => {
    const lijst = rechthoek(cx - 9, cy - 7, cx + 9, cy + 7);
    vul(d, lijst, css(mix(T(palet.hout), PAPIER, 0.15)));
    const glas = rechthoek(cx - 6.5, cy - 4.5, cx + 6.5, cy + 4.5);
    vul(d, glas, css(mix(ZWART, T(palet.beton), 0.35)));
    lijn(d, [[cx, cy - 4.5], [cx, cy + 4.5]], 1, css(T(palet.hout)));
    lijn(d, [[cx - 5, cy + 3], [cx - 1, cy - 3]], 0.9, css(PAPIER, 0.45));
    omlijn(d, lijst, 1);
  };
  for (const cy of [y0 + 40, y1 - 40]) {
    raam(xm + 26, cy);
    raam(xm - 28, cy);
  }
  // Een kachelpijp achterop.
  vul(d, ovaal(x0 + 20, 6, 5, 5, 12), css(mix(T(palet.beton), ZWART, 0.2)));
  vul(d, ovaal(x0 + 20, 6, 2.6, 2.6, 10), css(ZWART, 0.9));
  omlijn(d, ovaal(x0 + 20, 6, 5, 5, 12), 1);
  lijn(d, [[xm, y0 + 1], [xm, y1 - 1]], 3.2, css(mix(T(palet.beton), ZWART, 0.45)));
  ingang(d, x1 - 1, 0, 24);
  omlijn(d, buiten, 1.9);
  korrel(d, buiten, 240);
}

// ---------------------------------------------------------------- sinds 0.49.0 (deel I)

/** De tinten van steen: grauw, wat lichter, wat aardiger en wat botkleuriger. */
const STEEN: Tint[] = [mix(T(palet.beton), PAPIER, 0.18), T(palet.beton), mix(T(palet.beton), T(palet.aarde), 0.3), mix(T(palet.bot), T(palet.beton), 0.45)];

/**
 * Metselwerk: rijen stenen blokken met verspringende voegen. Eerst de voeg (donker), dan elk blok met een licht randje
 * bovenop en een donker randje eronder.
 */
function metselwerk(d: Doek, pts: P[], tinten: Tint[], rijHoog: number, blokLang: number): void {
  const v = omvang(pts);
  vul(d, pts, css(mix(T(palet.beton), ZWART, 0.55)));
  binnen(d, pts, () => {
    const c = d.ctx;
    let rij = 0;
    for (let y = v.y0; y < v.y1; y += rijHoog, rij++) {
      let x = v.x0 - (rij % 2) * blokLang * 0.5 - d.r() * 3;
      while (x < v.x1) {
        const l = blokLang * (0.7 + d.r() * 0.6);
        const tint = mix(tinten[Math.floor(d.r() * tinten.length)], d.r() < 0.5 ? PAPIER : ZWART, d.r() * 0.15);
        c.fillStyle = css(tint);
        c.fillRect(x + 0.5, y + 0.5, l - 1, rijHoog - 1);
        c.fillStyle = css(PAPIER, 0.13);
        c.fillRect(x + 0.5, y + 0.5, l - 1, 0.9);
        c.fillStyle = css(ZWART, 0.2);
        c.fillRect(x + 0.5, y + rijHoog - 1.4, l - 1, 0.9);
        x += l;
      }
    }
  });
}

/** Een blok gehakte steen van boven: grauw, belicht, met een licht randje (de steengroeve). */
function steenBlok(d: Doek, x: number, y: number, w: number, h: number): void {
  const b = rechthoek(x, y, x + w, y + h);
  slagschaduw(d, b, 3);
  vul(d, b, css(mix(STEEN[Math.floor(d.r() * STEEN.length)], PAPIER, d.r() * 0.1)));
  streken(d, b, T(palet.beton), 3, 3);
  vul(d, rechthoek(x, y, x + w, y + 1.4), css(PAPIER, 0.18));
  belicht(d, b, normaal('plat'), 0.7);
  omlijn(d, b, 0.9);
}

/** Een ruwe brok steen (rond, een beetje scheef). */
function brok(d: Doek, x: number, y: number, r: number): void {
  const b = bibber(d, ovaal(x, y, r, r * 0.8, 10), 1.1);
  slagschaduw(d, b, 4);
  vul(d, b, css(mix(STEEN[2], STEEN[0], d.r() * 0.5)));
  const [lx, ly] = d.L;
  vul(d, ovaal(x + lx * r * 0.35, y + ly * r * 0.35, r * 0.55, r * 0.4, 8), css(PAPIER, 0.16));
  omlijn(d, b, 1);
}

/**
 * De stenen toren (sinds 0.49.0, deel I): zo groot als de houten muurtoren, maar van steen. Een vloer van plavuizen met
 * het luik in het midden, aan de buitenkanten (y) een borstwering met kantelen, op de hoeken zware blokken. Hoger dan
 * de houten toren: een langere slagschaduw.
 */
function stenenToren(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const buiten = rechthoek(x0, y0, x1, y1);
  slagschaduw(d, buiten, 18);
  const vloer = rechthoek(x0 + 1, y0 + 1, x1 - 1, y1 - 1);
  metselwerk(d, vloer, STEEN.map((t) => mix(t, ZWART, 0.12)), 9, 13);
  belicht(d, vloer, normaal('plat'));
  // Het luik (daar klim je op): donker hout met een ijzeren ring.
  const luik = rechthoek(-7, -7, 7, 7);
  vul(d, luik, css(mix(T(palet.hout), ZWART, 0.4)));
  planken(d, luik, 'y', 4.5, [mix(T(palet.hout), ZWART, 0.35), mix(T(palet.hout), ZWART, 0.5)]);
  omlijn(d, luik, 1);
  omlijn(d, ovaal(3, 0, 2.2, 2.2, 10), 0.9);
  // De borstwering met kantelen aan de twee buitenkanten.
  for (const [y, kant] of [
    [y0, 'y-'],
    [y1 - 10, 'y+'],
  ] as const) {
    const w = rechthoek(x0 + 1, y, x1 - 1, y + 10);
    slagschaduw(d, w, 5);
    metselwerk(d, w, STEEN, 5, 9);
    belicht(d, w, normaal(kant, 0.8));
    for (let x = x0 + 4; x < x1 - 8; x += 13) {
      const k = rechthoek(x, kant === 'y-' ? y : y + 3, x + 8, kant === 'y-' ? y + 7 : y + 10);
      vul(d, k, css(mix(STEEN[0], PAPIER, 0.12)));
      belicht(d, k, normaal('plat'), 0.6);
      omlijn(d, k, 0.8);
    }
    omlijn(d, w, 1.2);
  }
  // Zware hoekblokken.
  for (const [px, py] of [
    [x0 + 5, y0 + 5],
    [x1 - 5, y0 + 5],
    [x1 - 5, y1 - 5],
    [x0 + 5, y1 - 5],
  ] as P[]) {
    const blok = rechthoek(px - 6, py - 6, px + 6, py + 6);
    vul(d, blok, css(mix(STEEN[1], ZWART, 0.1)));
    vul(d, rechthoek(px - 6, py - 6, px + 6, py - 3.5), css(PAPIER, 0.16));
    omlijn(d, blok, 1.1);
  }
  korrel(d, vloer, 110);
  omlijn(d, buiten, 1.6);
}

/**
 * De steengroeve (sinds 0.49.0, deel I): een werkplaats in de open lucht. Aangestampt gruis met steensplinters, een
 * laag muurtje van losse stenen rondom (vooraan open: daar is de ingang), achterin een afdakje van planken, stapels
 * gehakte blokken, een paar ruwe brokken en een houweel.
 */
function steengroeve(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const grond = rechthoek(x0 + 2, y0 + 2, x1 - 2, y1 - 2);
  vul(d, grond, css(mix(T(palet.beton), T(palet.aarde), 0.45), 0.92));
  streken(d, grond, mix(T(palet.beton), T(palet.aarde), 0.3), 70, 8);
  korrel(d, grond, 260);
  for (let i = 0; i < 46; i++) {
    vul(d, ovaal(x0 + 6 + d.r() * (x1 - x0 - 12), y0 + 6 + d.r() * (y1 - y0 - 12), 0.8 + d.r() * 1.2, 0.6 + d.r(), 6), css(mix(T(palet.bot), T(palet.beton), 0.4), 0.75));
  }
  // Het muurtje van losse stenen: langs de achterkant en de zijkanten, en vooraan aan weerszijden van de ingang.
  const randSteen = (x: number, y: number) => {
    const s = bibber(d, ovaal(x, y, 3.6 + d.r() * 1.4, 3 + d.r(), 8), 0.6);
    vul(d, s, css(mix(STEEN[Math.floor(d.r() * STEEN.length)], ZWART, 0.08)));
    vul(d, ovaal(x - 1, y - 1, 1.6, 1.2, 6), css(PAPIER, 0.15));
    omlijn(d, s, 0.7);
  };
  for (let y = y0 + 4; y <= y1 - 4; y += 7) randSteen(x0 + 4, y);
  for (let x = x0 + 11; x <= x1 - 4; x += 7) {
    randSteen(x, y0 + 4);
    randSteen(x, y1 - 4);
  }
  for (let y = y0 + 11; y <= y1 - 11; y += 7) if (Math.abs(y) > 18) randSteen(x1 - 4, y);
  // Het afdakje achterin.
  const dak = rechthoek(x0 + 9, y0 + 12, x0 + 50, y1 - 12);
  slagschaduw(d, dak, 8);
  dakvlak(d, dak, 'x-', 'y', 7, [mix(T(palet.hout), T(palet.aarde), 0.3), T(palet.hout), mix(T(palet.hout), PAPIER, 0.15)], 0.45);
  lijn(d, [[x0 + 50, y0 + 12], [x0 + 50, y1 - 12]], 2.4, css(mix(T(palet.hout), ZWART, 0.35)));
  omlijn(d, dak, 1.5);
  // Stapels gehakte blokken.
  for (let rij = 0; rij < 2; rij++) for (let k = 0; k < 3; k++) steenBlok(d, x0 + 58 + k * 11, y0 + 14 + rij * 9, 10, 8);
  for (let rij = 0; rij < 2; rij++) for (let k = 0; k < 2; k++) steenBlok(d, x0 + 62 + k * 12, y1 - 32 + rij * 9, 11, 8);
  // Ruwe brokken.
  brok(d, x1 - 26, y0 + 26, 9);
  brok(d, x1 - 16, y1 - 24, 7);
  brok(d, x0 + 70, 4, 6);
  // Een houweel op de grond: een steel en een gebogen ijzeren kop.
  lijn(d, [[x1 - 46, 10], [x1 - 28, 28]], 2.2, css(mix(T(palet.hout), PAPIER, 0.2)));
  lijn(d, [[x1 - 53, 13], [x1 - 46, 9], [x1 - 39, 4]], 2.6, css(mix(T(palet.beton), ZWART, 0.25)));
  korrel(d, grond, 60);
}

/** Het erf van je woning (sinds 0.49.0, deel I): aangestampte aarde met een laag hek eromheen, vooraan een hekje. */
function erf(d: Doek, g: Vak): void {
  const { x0, x1, y0, y1 } = g;
  const grond = rechthoek(x0 + 3, y0 + 3, x1 - 3, y1 - 3);
  vul(d, grond, css(mix(T(palet.aarde), T(palet.mosgrauw), 0.35), 0.9));
  streken(d, grond, T(palet.aarde), 110, 10);
  for (let i = 0; i < 14; i++) vul(d, ovaal(x0 + 10 + d.r() * (x1 - x0 - 20), y0 + 10 + d.r() * (y1 - y0 - 20), 3 + d.r() * 4, 2 + d.r() * 3, 8), css(T(palet.zombiegroen), 0.18));
  korrel(d, grond, 240);
  const r = 5;
  const hout = [T(palet.hout), mix(T(palet.hout), T(palet.aarde), 0.35), mix(T(palet.hout), PAPIER, 0.15)];
  const opening = 14;
  const zijden: [P[], 'x' | 'y'][] = [
    [rechthoek(x0, y0, x1, y0 + r), 'x'],
    [rechthoek(x0, y1 - r, x1, y1), 'x'],
    [rechthoek(x0, y0 + r, x0 + r, y1 - r), 'y'],
    [rechthoek(x1 - r, y0 + r, x1, -opening), 'y'],
    [rechthoek(x1 - r, opening, x1, y1 - r), 'y'],
  ];
  for (const [z] of zijden) slagschaduw(d, z, 4);
  for (const [z, richting] of zijden) {
    vul(d, z, css(hout[0]));
    planken(d, z, richting, 3, hout);
    belicht(d, z, normaal('plat'));
    omlijn(d, z, 1);
  }
  // Het hekje staat half open.
  lijn(d, [[x1 - r / 2, -opening], [x1 + 8, -opening + 9]], 3, css(mix(T(palet.hout), PAPIER, 0.15)));
  for (const [px, py] of [
    [x0 + r / 2, y0 + r / 2],
    [x1 - r / 2, y0 + r / 2],
    [x1 - r / 2, y1 - r / 2],
    [x0 + r / 2, y1 - r / 2],
    [x1 - r / 2, -opening],
    [x1 - r / 2, opening],
    [x0 + r / 2, 0],
  ] as P[]) {
    const paal = rechthoek(px - 4, py - 4, px + 4, py + 4);
    vul(d, paal, css(mix(T(palet.aarde), ZWART, 0.15)));
    vul(d, rechthoek(px - 4, py - 4, px + 4, py - 1.8), css(PAPIER, 0.18));
    omlijn(d, paal, 1);
  }
}

/** Een bankje van boven: een dikke plank op twee stronkjes. */
function bankje(d: Doek, x: number, y: number, lang: number): void {
  const zit = rechthoek(x - 5, y - lang / 2, x + 5, y + lang / 2);
  slagschaduw(d, zit, 4);
  for (const ey of [y - lang / 2 + 5, y + lang / 2 - 5]) {
    const stronk = ovaal(x, ey, 6, 5, 10);
    vul(d, stronk, css(mix(T(palet.hout), T(palet.aarde), 0.4)));
    omlijn(d, stronk, 0.8);
  }
  vul(d, zit, css(mix(T(palet.hout), PAPIER, 0.18)));
  planken(d, zit, 'y', 5, [mix(T(palet.hout), PAPIER, 0.18), mix(T(palet.hout), PAPIER, 0.05)]);
  belicht(d, zit, normaal('plat'));
  omlijn(d, zit, 1);
}

/** Een ander gebouw schilderen, kleiner en verschoven, op het erf (de tent en de hut van je woning). */
function opErf(d: Doek, schilder: (d: Doek, g: Vak) => void, cx: number, cy: number, diep: number, breed: number): void {
  d.ctx.save();
  d.ctx.translate(cx, cy);
  schilder(d, { x0: -diep / 2, x1: diep / 2, y0: -breed / 2, y1: breed / 2, strook: 0 });
  d.ctx.restore();
}

/** Je woning, niveau 2: het erf met een bankje, een stapeltje brandhout en een emmer. */
function woning(d: Doek, g: Vak): void {
  erf(d, g);
  const { x0, x1, y0, y1 } = g;
  bankje(d, x1 - 26, 18, 44);
  for (let i = 0; i < 3; i++) stam(d, x0 + 14 + (i % 2) * 3, x0 + 44 - i * 2, y0 + 18 + i * 7, 7);
  const emmer = ovaal(x0 + 24, y1 - 24, 6, 6, 12);
  slagschaduw(d, emmer, 3);
  vul(d, emmer, css(mix(T(palet.beton), T(palet.roest), 0.35)));
  vul(d, ovaal(x0 + 24, y1 - 24, 4, 4, 12), css(mix(T(palet.asfalt), T(palet.beton), 0.4)));
  omlijn(d, emmer, 0.9);
}

/** Je woning, niveau 3: het erf met een tent, en het bankje ervoor. */
function woningTent(d: Doek, g: Vak): void {
  erf(d, g);
  const { x1, y1 } = g;
  opErf(d, tent, -12, -34, 70, 62);
  bankje(d, x1 - 24, y1 - 46, 40);
}

/** Je woning, niveau 4: het erf met een houten hut, en het bankje ervoor. */
function woningHut(d: Doek, g: Vak): void {
  erf(d, g);
  const { x1, y1 } = g;
  opErf(d, hut, -10, -18, 88, 108);
  bankje(d, x1 - 20, y1 - 30, 36);
}

/**
 * Je woning, niveau 5: een groot huis dat bijna het hele erf vult. Een stenen voet, een dak van pannen met de nok in de
 * lengte, een stenen schoorsteen, en vooraan een veranda van planken met de deur en het bankje.
 */
function woningHuis(d: Doek, g: Vak): void {
  erf(d, g);
  const x0 = g.x0 + 10;
  const x1 = g.x1 - 8;
  const y0 = g.y0 + 12;
  const y1 = g.y1 - 12;
  const veranda = x1 - 18;
  const voet = rechthoek(x0, y0, veranda, y1);
  slagschaduw(d, voet, 16);
  metselwerk(d, voet, STEEN, 5, 10);
  // De veranda: planken, met de deur in het midden en het bankje ernaast.
  const vloer = rechthoek(veranda, y0 + 20, x1, y1 - 20);
  slagschaduw(d, vloer, 3);
  vul(d, vloer, css(T(palet.hout)));
  planken(d, vloer, 'x', 5, [T(palet.hout), mix(T(palet.hout), PAPIER, 0.15), mix(T(palet.hout), T(palet.aarde), 0.3)]);
  belicht(d, vloer, normaal('plat'));
  omlijn(d, vloer, 1);
  bankje(d, x1 - 8, 42, 34);
  // Het dak: twee vlakken van pannen, de nok in de lengte (langs y).
  const xm = (x0 + veranda) / 2;
  const pannen = [mix(T(palet.roest), T(palet.aarde), 0.35), mix(T(palet.roest), T(palet.hout), 0.5), mix(T(palet.roest), PAPIER, 0.12), mix(T(palet.aarde), T(palet.roest), 0.4)];
  dakvlak(d, rechthoek(x0 + 3, y0 + 3, xm, y1 - 3), 'x-', 'y', 6, pannen, 0.62);
  dakvlak(d, rechthoek(xm, y0 + 3, veranda + 4, y1 - 3), 'x+', 'y', 6, pannen, 0.62);
  lijn(d, [[xm, y0 + 2], [xm, y1 - 2]], 3.4, css(mix(T(palet.roest), ZWART, 0.4)));
  lijn(d, [[xm - 0.8, y0 + 3], [xm - 0.8, y1 - 3]], 0.9, css(PAPIER, 0.22));
  // De schoorsteen.
  const pijp = rechthoek(xm - 22, y0 + 30, xm - 8, y0 + 44);
  slagschaduw(d, pijp, 10);
  metselwerk(d, pijp, STEEN, 3.5, 5);
  vul(d, rechthoek(xm - 19, y0 + 33, xm - 11, y0 + 41), css(ZWART, 0.85));
  omlijn(d, pijp, 1.1);
  // De deur onder het afdak van de veranda.
  ingang(d, veranda + 4, 0, 20, mix(T(palet.hout), ZWART, 0.3));
  omlijn(d, rechthoek(x0 + 3, y0 + 3, veranda + 4, y1 - 3), 1.8);
  korrel(d, rechthoek(x0, y0, x1, y1), 260);
}

const SCHILDERS: Record<GeschilderdSoort, (d: Doek, g: Vak) => void> = {
  tent,
  hut,
  kist,
  proviand: proviandhut,
  keuken,
  uitkijktoren,
  opslag,
  houthakkershut,
  wapenkamer,
  verzamelpost,
  werkplaats,
  barak,
  muurtoren,
  omroepmast,
  radiostation,
  steengroeve,
  stenenToren,
  woning,
  woningTent,
  woningHut,
  woningHuis,
};

const ZAAD: Record<GeschilderdSoort, number> = {
  tent: 11,
  hut: 127,
  kist: 23,
  proviand: 37,
  keuken: 131,
  uitkijktoren: 41,
  opslag: 53,
  houthakkershut: 67,
  wapenkamer: 71,
  verzamelpost: 83,
  werkplaats: 97,
  barak: 101,
  muurtoren: 107,
  omroepmast: 113,
  radiostation: 139,
  steengroeve: 149,
  stenenToren: 151,
  woning: 157,
  woningTent: 163,
  woningHut: 167,
  woningHuis: 173,
};

/** De vrije strook vóór de ingang van een soort (de uitkijktoren en de opslag hebben er geen). */
function strookVan(soort: GeschilderdSoort): number {
  if (soort === 'tent' || soort === 'hut') return instellingen.tent.ingangStrook;
  if (soort === 'kist' || soort === 'proviand' || soort === 'keuken') return instellingen.proviand.ingangStrook;
  if (soort === 'wapenkamer') return instellingen.wapenkamer.ingangStrook;
  if (soort === 'opslag' || soort === 'uitkijktoren' || soort === 'muurtoren' || soort === 'omroepmast' || soort === 'radiostation') return 0;
  // (Sinds 0.49.0: de stenen toren en je woning hebben geen strook; de steengroeve wel, zoals de taakgebouwen.)
  if (soort === 'stenenToren' || soort.startsWith('woning')) return 0;
  return instellingen.taken.ingangStrook;
}

/** De maat van een geschilderd gebouw: de stenen toren is zo groot als de muurtoren, elk niveau van je woning even groot. */
function maatSoortVan(soort: GeschilderdSoort): MaatSoort {
  if (soort === 'stenenToren') return 'muurtoren';
  if (soort.startsWith('woning')) return 'woning';
  return soort as MaatSoort;
}

export interface GebouwPlaatje {
  sleutel: string;
  /** Het draaipunt (het midden van het vaste deel) in het plaatje, van 0 tot 1. */
  ox: number;
  oy: number;
}

/**
 * Het plaatje van een gebouw dat over `hoek` gedraaid staat (één keer geschilderd per soort en lichtkant). Het
 * draaipunt van het plaatje is het midden van het vaste deel (zoals het draaipunt van het gebouw zelf).
 */
export function gebouwPlaatje(scene: Phaser.Scene, soort: GeschilderdSoort, hoek: number): GebouwPlaatje {
  const { voor, spiegel } = lichtKant(hoek);
  const sleutel = `gebouw-${soort}-${(voor ? 1 : 0) + (spiegel ? 2 : 0)}`;
  const { diep, breed } = maatVan(maatSoortVan(soort));
  const strook = strookVan(soort);
  // (Het radiostation, sinds 0.48.0: ruimte voor de schaduw van de antenne en de tuidraden.)
  const marge = soort === 'uitkijktoren' ? 46 : soort === 'omroepmast' ? 56 : soort === 'radiostation' ? 44 : 12;
  const rechts = Math.max(marge, strook + 4);
  const w = marge + diep + rechts;
  const h = marge * 2 + breed;
  const plaatje = { sleutel, ox: (marge + diep / 2) / w, oy: 0.5 };
  if (scene.textures.exists(sleutel)) return plaatje;
  const doek = scene.textures.createCanvas(sleutel, Math.ceil(w * VERF), Math.ceil(h * VERF));
  const ctx = doek?.getContext();
  if (!doek || !ctx) return plaatje;
  ctx.scale(VERF, VERF);
  ctx.translate(marge + diep / 2, h / 2);
  const lx = voor ? Math.SQRT1_2 : -Math.SQRT1_2;
  const ly = spiegel ? Math.SQRT1_2 : -Math.SQRT1_2;
  const d: Doek = { ctx, L: [lx * 0.6, ly * 0.6, 0.8], r: toeval(ZAAD[soort]) };
  SCHILDERS[soort](d, { x0: -diep / 2, x1: diep / 2, y0: -breed / 2, y1: breed / 2, strook });
  doek.refresh();
  doek.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return plaatje;
}

/** Het gebouw als plaatje in de wereld (het draaipunt in het midden van het vaste deel). */
export function gebouwBeeld(scene: Phaser.Scene, soort: GeschilderdSoort, hoek: number): Phaser.GameObjects.Image {
  const p = gebouwPlaatje(scene, soort, hoek);
  return scene.add.image(0, 0, p.sleutel).setOrigin(p.ox, p.oy).setScale(1 / VERF);
}

/** De penselen, ook voor de geschilderde zombies (sinds 0.37.0, src/uiterlijk/zombieVerf.ts). */
export { toeval, ovaal, bibber, vul, binnen, lijn, omlijn, streken, korrel, mix, css };
export type { Doek, P, Tint };

/** Een bundel opgevouwen lappen (in de opslag), één keer geschilderd. */
export function lapBundelTextuur(scene: Phaser.Scene): string {
  const sleutel = 'gebouw-lapbundel';
  if (scene.textures.exists(sleutel)) return sleutel;
  const w = 22;
  const h = 18;
  const doek = scene.textures.createCanvas(sleutel, w * VERF, h * VERF);
  const ctx = doek?.getContext();
  if (!doek || !ctx) return sleutel;
  ctx.scale(VERF, VERF);
  ctx.translate(w / 2, h / 2);
  const d: Doek = { ctx, L: [-0.42, -0.42, 0.8], r: toeval(7) };
  // Van onder naar boven: vaal geel, grijsgroen, steenrood (het bovenste lapje zie je het best).
  const stof = [mix(PAPIER, T(palet.aarde), 0.45), mix(T(palet.zombiegroen), T(palet.aarde), 0.35), mix(T(palet.roest), T(palet.aarde), 0.2)];
  stof.forEach((k, i) => {
    const laag = bibber(d, rechthoek(-8 + i * 0.7, -6 + i * 2.2 - 2.2, 8 - i * 0.5, 2 + i * 2.2 - 2.2), 0.4);
    vul(d, laag, css(k));
    streken(d, laag, k, 4, 4, 0);
    omlijn(d, laag, 0.8);
  });
  doek.refresh();
  doek.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return sleutel;
}
