// Vaste gebouwen (sinds 0.15.0 los van de tenten, zodat de tent en de proviand dezelfde regels delen).
// Een vast gebouw is een gedraaide rechthoek met een vrije strook vóór de ingang (rechts, in zijn eigen assenstelsel).
// Alleen het gebouw zelf is vast: tot aan de ingang kun je lopen. Al het rekenwerk gebeurt in het eigen assenstelsel
// van het gebouw (zie draai.ts): daar is het een rechte rechthoek.

import type { Vorm } from './Bouwwerken';
import { type Gedraaid, lokaal, wereld } from './draai';

interface Punt {
  x: number;
  y: number;
}

/** Een vast gebouw: het omhulsel (snel weg als iemand ver weg is), de gedraaide rechthoek, en waar het vaste deel ophoudt. */
export interface VastDeel extends Vorm {
  draai: Gedraaid;
  /** De rechterkant van het vaste deel in het eigen assenstelsel (het gebouw zelf, zonder de strook vóór de ingang). */
  vastLbx: number;
}

/** Gaat het lijnstuk (x1, y1)-(x2, y2) door de rechthoek? (Zonder lijstjes, sinds 0.56.0: 's nachts duizenden keren per seconde.) */
export function lijnDoorVlak(x1: number, y1: number, x2: number, y2: number, links: number, boven: number, rechts: number, onder: number): boolean {
  // Liang-Barsky: het stuk van de lijn (van t0 tot t1) dat binnen de rechthoek valt.
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  if (dx === 0) {
    if (x1 < links || x1 > rechts) return false;
  } else {
    const a = (links - x1) / dx;
    const b = (rechts - x1) / dx;
    t0 = Math.max(t0, dx > 0 ? a : b);
    t1 = Math.min(t1, dx > 0 ? b : a);
    if (t0 > t1) return false;
  }
  const dy = y2 - y1;
  if (dy === 0) return y1 >= boven && y1 <= onder;
  const a = (boven - y1) / dy;
  const b = (onder - y1) / dy;
  t0 = Math.max(t0, dy > 0 ? a : b);
  t1 = Math.min(t1, dy > 0 ? b : a);
  return t0 <= t1;
}

/**
 * Gaat het lijnstuk (ax, ay)-(bx, by) door het vaste deel van een van deze gebouwen (sinds 0.23.0, voor kogels)? Eerst
 * een snelle test met het omhulsel, daarna precies in het eigen assenstelsel van het gebouw (zonder de strook).
 */
export function lijnDoorDelen(delen: readonly VastDeel[], ax: number, ay: number, bx: number, by: number): boolean {
  const links = Math.min(ax, bx);
  const rechts = Math.max(ax, bx);
  const boven = Math.min(ay, by);
  const onder = Math.max(ay, by);
  for (const d of delen) {
    if (rechts < Math.min(d.ax, d.bx) || links > Math.max(d.ax, d.bx) || onder < Math.min(d.ay, d.by) || boven > Math.max(d.ay, d.by)) continue;
    const a = lokaal(ax, ay, d.draai);
    const b = lokaal(bx, by, d.draai);
    if (lijnDoorVlak(a.x, a.y, b.x, b.y, d.draai.lax, d.draai.lay, d.vastLbx, d.draai.lby)) return true;
  }
  return false;
}

/** Staat p (met `straal` speling) buiten al deze vaste delen (sinds 0.24.1, voor een vrije plek om heen te vluchten)? */
export function vrijVan(delen: readonly VastDeel[], p: Punt, straal: number): boolean {
  for (const t of delen) {
    if (p.x < t.ax - straal || p.x > t.bx + straal || p.y < t.ay - straal || p.y > t.by + straal) continue;
    const d = t.draai;
    const q = lokaal(p.x, p.y, d);
    if (q.x > d.lax - straal && q.x < t.vastLbx + straal && q.y > d.lay - straal && q.y < d.lby + straal) return false;
  }
  return true;
}

/**
 * Niemand loopt door een vast gebouw: staat p (met straal `straal`) erin, dan schuift hij naar de dichtstbijzijnde
 * rand. Zo glijdt de held er langs als hij er schuin tegenaan loopt.
 */
export function duwWegVan(delen: readonly VastDeel[], p: Punt, straal: number): void {
  let { x, y } = p;
  for (const t of delen) {
    // Meteen verder als hij er ver vandaan is (bijna altijd): dezelfde vraag als in duwUitDeel, maar zonder p steeds opnieuw
    // te lezen (sinds 0.56.0; elke zombie doet dit elk beeld voor elk gebouw).
    if (x < t.ax - straal || x > t.bx + straal || y < t.ay - straal || y > t.by + straal) continue;
    if (duwUitDeel(t, p, straal)) ({ x, y } = p);
  }
}

/** Eén vast deel (sinds 0.29.0 apart, voor de muurtoren): staat p erin, dan naar de dichtstbijzijnde rand. Geeft true als dat zo was. */
export function duwUitDeel(t: VastDeel, p: Punt, straal: number): boolean {
  // Snel weg als hij er ver vandaan is (het omhulsel van het gedraaide gebouw).
  if (p.x < t.ax - straal || p.x > t.bx + straal || p.y < t.ay - straal || p.y > t.by + straal) return false;
  const d = t.draai;
  const q = lokaal(p.x, p.y, d);
  const links = d.lax - straal;
  const rechts = t.vastLbx + straal;
  const boven = d.lay - straal;
  const onder = d.lby + straal;
  if (q.x <= links || q.x >= rechts || q.y <= boven || q.y >= onder) return false;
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
  return true;
}

/**
 * Iemand op weg naar `doel`: staat er een vast gebouw tussen (dichtbij), dan loopt hij eerst naar de hoek die het
 * minst omloopt. Geeft het punt om naartoe te lopen, of null als er niets in de weg staat.
 */
export function omwegVan(delen: readonly VastDeel[], p: Punt, doel: Punt, straal: number): Punt | null {
  for (const t of delen) {
    const om = omwegOm(t, p, doel, straal);
    if (om) return om;
  }
  return null;
}

/**
 * Staat dit gebouw tussen p en zijn doel (alleen als p er vlakbij is)? Sinds 0.56.0 apart en zonder nieuwe lijstjes: elke
 * zombie vraagt dit elk beeld voor elk gebouw, en bijna altijd is het antwoord nee.
 */
export function inDeWeg(t: VastDeel, p: Punt, doel: Punt, straal: number): boolean {
  // Alleen als hij er vlakbij is (het omhulsel van het gedraaide gebouw).
  const bij = straal + 6 + 80;
  if (p.x < t.ax - bij || p.x > t.bx + bij || p.y < t.ay - bij || p.y > t.by + bij) return false;
  // Loopt zijn weg helemaal aan één kant langs het omhulsel, dan zeker niet. (Ook een hoek van een gedraaid gebouw, met zijn
  // straal erbij, steekt nooit verder uit dan 1,42 keer die straal.)
  const uit = straal * 1.42;
  if (Math.max(p.x, doel.x) < t.ax - uit || Math.min(p.x, doel.x) > t.bx + uit || Math.max(p.y, doel.y) < t.ay - uit || Math.min(p.y, doel.y) > t.by + uit) return false;
  // Precies, in het eigen assenstelsel van het gebouw (zoals `lokaal` in draai.ts).
  const d = t.draai;
  const c = Math.cos(d.hoek);
  const s = Math.sin(d.hoek);
  const px = p.x - d.cx;
  const py = p.y - d.cy;
  const qx = doel.x - d.cx;
  const qy = doel.y - d.cy;
  const marge = straal + 6;
  // (Een paar beeldpunten speling: wie langs de rand of over een hoek gaat, telt niet als "door het gebouw".)
  return lijnDoorVlak(px * c + py * s, -px * s + py * c, qx * c + qy * s, -qx * s + qy * c, d.lax - marge + 6, d.lay - marge + 6, t.vastLbx + marge - 6, d.lby + marge - 6);
}

/** De hoeken om een gebouw heen (elke keer opnieuw gevuld: geen afval). */
const HOEK_X = [0, 0, 0, 0];
const HOEK_Y = [0, 0, 0, 0];

/**
 * Hetzelfde voor één gebouw (sinds 0.54.0 apart, zodat zombies per gebouw kunnen beslissen): null als het niet in de weg
 * staat; is er geen weg omheen (het doel ligt in het gebouw), dan het doel zelf.
 */
export function omwegOm(t: VastDeel, p: Punt, doel: Punt, straal: number): Punt | null {
  if (!inDeWeg(t, p, doel, straal)) return null;
  const marge = straal + 6;
  // Verder rekenen in het eigen assenstelsel; het antwoord draaien we terug.
  const d = t.draai;
  const pl = lokaal(p.x, p.y, d);
  const dl = lokaal(doel.x, doel.y, d);
  const links = d.lax - marge;
  const rechts = t.vastLbx + marge;
  const boven = d.lay - marge;
  const onder = d.lby + marge;
  const door = (x1: number, y1: number, x2: number, y2: number) => lijnDoorVlak(x1, y1, x2, y2, links + 6, boven + 6, rechts - 6, onder - 6);
  // De hoeken rondom (in volgorde, zodat buren naast elkaar liggen). Via één hoek, of via twee naast elkaar.
  HOEK_X[0] = HOEK_X[3] = links;
  HOEK_X[1] = HOEK_X[2] = rechts;
  HOEK_Y[0] = HOEK_Y[1] = boven;
  HOEK_Y[2] = HOEK_Y[3] = onder;
  let beste = -1;
  let besteWeg = Infinity;
  for (let i = 0; i < 4; i++) {
    const hx = HOEK_X[i];
    const hy = HOEK_Y[i];
    // De hoek waar hij nu al staat telt niet (dan gaat hij door naar de volgende), en een hoek waar je vanaf
    // hier niet bij kunt zonder door het gebouw te gaan ook niet.
    const heen = Math.hypot(hx - pl.x, hy - pl.y);
    if (heen < 8 || door(pl.x, pl.y, hx, hy)) continue;
    let weg = Infinity;
    if (!door(hx, hy, dl.x, dl.y)) weg = heen + Math.hypot(dl.x - hx, dl.y - hy);
    else {
      // Via de buurhoek aan de ene of de andere kant.
      for (let k = 1; k <= 3; k += 2) {
        const jx = HOEK_X[(i + k) % 4];
        const jy = HOEK_Y[(i + k) % 4];
        if (door(jx, jy, dl.x, dl.y)) continue;
        weg = Math.min(weg, heen + Math.hypot(jx - hx, jy - hy) + Math.hypot(dl.x - jx, dl.y - jy));
      }
    }
    if (weg < besteWeg) {
      besteWeg = weg;
      beste = i;
    }
  }
  return beste >= 0 ? wereld(HOEK_X[beste], HOEK_Y[beste], d) : doel;
}

/** Hoe ver staat p van het vaste deel van dit gebouw (0 als hij erin staat; sinds 0.54.0)? */
export function afstandTotDeel(t: VastDeel, p: Punt): number {
  const q = lokaal(p.x, p.y, t.draai);
  const dx = Math.max(t.draai.lax - q.x, 0, q.x - t.vastLbx);
  const dy = Math.max(t.draai.lay - q.y, 0, q.y - t.draai.lby);
  return Math.hypot(dx, dy);
}

/** Ligt het punt (x, y) in het vaste deel van een van deze gebouwen (sinds 0.26.0, voor de stromingskaart)? */
export function puntInDelen(delen: readonly VastDeel[], x: number, y: number): boolean {
  for (const d of delen) if (puntInDeel(d, x, y)) return true;
  return false;
}

/** Ligt het punt (x, y) in het vaste deel van dit gebouw? */
export function puntInDeel(d: VastDeel, x: number, y: number): boolean {
  if (x < Math.min(d.ax, d.bx) || x > Math.max(d.ax, d.bx) || y < Math.min(d.ay, d.by) || y > Math.max(d.ay, d.by)) return false;
  const p = lokaal(x, y, d.draai);
  return p.x >= d.draai.lax && p.x <= d.vastLbx && p.y >= d.draai.lay && p.y <= d.draai.lby;
}
