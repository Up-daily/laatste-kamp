// Gedraaide gebouwen (sinds 0.14.0): een gebouw (tent, opslag) mag in elke hoek staan.
// Zo werkt het: elk gebouw heeft een draaipunt (cx, cy), een hoek, en een rechthoek in zijn eigen assenstelsel
// (lax..lbx, lay..lby, ten opzichte van het draaipunt, alsof het niet gedraaid is). Een punt uit de wereld zetten we om
// naar dat eigen assenstelsel; daar is het gebouw gewoon een rechte rechthoek en werkt alle bestaande rekenwerk
// (afstand, wegduwen, omlopen) zoals vroeger. Het antwoord draaien we daarna terug.
// Twee gedraaide rechthoeken vergelijken (overlappen ze?) gaat met de scheidende-as-regel: ze overlappen niet als er
// een richting is waarin hun schaduwen niet overlappen. Bij twee rechthoeken hoef je maar vier richtingen te proberen.

import type { Vorm } from './Bouwwerken';

interface Punt {
  x: number;
  y: number;
}

export interface Gedraaid {
  /** Het draaipunt in de wereld. */
  cx: number;
  cy: number;
  /** De hoek (radialen, met de klok mee). */
  hoek: number;
  /** De rechthoek in het eigen assenstelsel (ten opzichte van het draaipunt). */
  lax: number;
  lay: number;
  lbx: number;
  lby: number;
}

/** Een punt uit de wereld in het eigen assenstelsel van het gebouw. */
export function lokaal(px: number, py: number, g: Gedraaid): Punt {
  const dx = px - g.cx;
  const dy = py - g.cy;
  const c = Math.cos(g.hoek);
  const s = Math.sin(g.hoek);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

/** Een punt uit het eigen assenstelsel van het gebouw terug in de wereld. */
export function wereld(lx: number, ly: number, g: Gedraaid): Punt {
  const c = Math.cos(g.hoek);
  const s = Math.sin(g.hoek);
  return { x: g.cx + lx * c - ly * s, y: g.cy + lx * s + ly * c };
}

/** De rechthoek in het eigen assenstelsel, als Vorm. */
export function eigenVlak(g: Gedraaid): Vorm {
  return { ax: g.lax, ay: g.lay, bx: g.lbx, by: g.lby };
}

/** De vier hoeken in de wereld. */
export function hoeken(g: Gedraaid): Punt[] {
  return [wereld(g.lax, g.lay, g), wereld(g.lbx, g.lay, g), wereld(g.lbx, g.lby, g), wereld(g.lax, g.lby, g)];
}

/** De kleinste rechte rechthoek waar het gedraaide gebouw helemaal in past. */
export function omhulsel(g: Gedraaid): Vorm {
  const h = hoeken(g);
  return {
    ax: Math.min(...h.map((p) => p.x)),
    ay: Math.min(...h.map((p) => p.y)),
    bx: Math.max(...h.map((p) => p.x)),
    by: Math.max(...h.map((p) => p.y)),
  };
}

/** Het midden van de rechthoek, in de wereld. */
export function midden(g: Gedraaid): Punt {
  return wereld((g.lax + g.lbx) / 2, (g.lay + g.lby) / 2, g);
}

/** Afstand van punt p tot het gebouw (0 als p erin ligt). */
export function totGedraaid(px: number, py: number, g: Gedraaid): number {
  const p = lokaal(px, py, g);
  const dx = Math.max(g.lax - p.x, 0, p.x - g.lbx);
  const dy = Math.max(g.lay - p.y, 0, p.y - g.lby);
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Afstand van (px, py) tot de strook vóór de ingang (sinds 0.24.0): de rechterkant van het gebouw, `strook` breed.
 * Zo gaat iemand aan de voorkant naar binnen, niet aan de achterkant.
 */
export function totIngang(px: number, py: number, g: Gedraaid, strook: number): number {
  const p = lokaal(px, py, g);
  const dx = Math.max(g.lbx - strook - p.x, 0, p.x - g.lbx);
  const dy = Math.max(g.lay - p.y, 0, p.y - g.lby);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Een lijnstuk (muur) in het eigen assenstelsel van het gebouw. */
export function lijnLokaal(s: Vorm, g: Gedraaid): Vorm {
  const a = lokaal(s.ax, s.ay, g);
  const b = lokaal(s.bx, s.by, g);
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
}

/** Overlappen twee gedraaide rechthoeken (met `marge` beeldpunten ruimte ertussen)? */
export function raken(a: Gedraaid, b: Gedraaid, marge = 0): boolean {
  const ha = hoeken(a);
  const hb = hoeken(b);
  for (const hoek of [a.hoek, b.hoek]) {
    for (const as of [hoek, hoek + Math.PI / 2]) {
      const ux = Math.cos(as);
      const uy = Math.sin(as);
      let aMin = Infinity;
      let aMax = -Infinity;
      let bMin = Infinity;
      let bMax = -Infinity;
      for (const p of ha) {
        const d = p.x * ux + p.y * uy;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
      }
      for (const p of hb) {
        const d = p.x * ux + p.y * uy;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
      }
      if (aMax + marge <= bMin || bMax + marge <= aMin) return false;
    }
  }
  return true;
}

/** Het vaste deel van een gebouw: dezelfde rechthoek, maar rechts tot `rechts` (zonder de strook vóór de ingang). */
export function vastDeelVan(g: Gedraaid, rechts: number): Gedraaid {
  return { cx: g.cx, cy: g.cy, hoek: g.hoek, lax: g.lax, lay: g.lay, lbx: rechts, lby: g.lby };
}

/** Afstand van punt p tot het lijnstuk a-b. */
function totStuk(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const lx = bx - ax;
  const ly = by - ay;
  const l2 = lx * lx + ly * ly;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * lx + (py - ay) * ly) / l2)) : 0;
  return Math.hypot(px - (ax + lx * t), py - (ay + ly * t));
}

/**
 * De kleinste afstand tussen twee gedraaide rechthoeken (sinds 0.26.4, voor de regel "geen smal gat"): 0 als ze
 * overlappen. Twee bolle vormen die niet overlappen: de kleinste afstand ligt tussen een hoek van de ene en een rand
 * van de andere.
 */
export function afstandTussen(a: Gedraaid, b: Gedraaid): number {
  if (raken(a, b)) return 0;
  const ha = hoeken(a);
  const hb = hoeken(b);
  let kleinste = Infinity;
  for (const [hoek, rand] of [
    [ha, hb],
    [hb, ha],
  ] as const) {
    for (const p of hoek) {
      for (let i = 0; i < 4; i++) {
        const q = rand[i];
        const r = rand[(i + 1) % 4];
        kleinste = Math.min(kleinste, totStuk(p.x, p.y, q.x, q.y, r.x, r.y));
      }
    }
  }
  return kleinste;
}

/** De kleinste afstand tussen een lijnstuk (de middellijn van een muur) en een gedraaide rechthoek: 0 als hij erdoor gaat. */
export function lijnTotRechthoek(s: Vorm, g: Gedraaid): number {
  const l = lijnLokaal(s, g);
  // Gaat het stuk door de rechthoek? (Liang-Barsky, in het eigen assenstelsel.)
  let t0 = 0;
  let t1 = 1;
  const dx = l.bx - l.ax;
  const dy = l.by - l.ay;
  let door = true;
  for (const [p, q] of [
    [-dx, l.ax - g.lax],
    [dx, g.lbx - l.ax],
    [-dy, l.ay - g.lay],
    [dy, g.lby - l.ay],
  ] as const) {
    if (p === 0) {
      if (q < 0) door = false;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) door = false;
  }
  if (door) return 0;
  let kleinste = Math.min(totGedraaid(s.ax, s.ay, g), totGedraaid(s.bx, s.by, g));
  for (const h of hoeken(g)) kleinste = Math.min(kleinste, totStuk(h.x, h.y, s.ax, s.ay, s.bx, s.by));
  return kleinste;
}
