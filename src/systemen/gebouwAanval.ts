// ============================================================================
//  GEBOUWEN KAPOTSLAAN (sinds 0.54.0, deel A; besluit Mike): de spelregels, los van het tekenen (afspraak punt 10).
//  Zombies slaan ook tenten, hutten, de opslag, de werkplaats en de andere gebouwen kapot, maar alleen als die op hun weg
//  naar het vuur staan. Ze gaan er niet gericht op af.
//  - Hoeft een zombie maar een stapje opzij, dan loopt hij om het gebouw heen. Staat het midden op zijn weg, dan slaat hij
//    zich erdoorheen. Komt hij er niet langs (gebouwen naast elkaar), dan slaat hij ook.
//  - Hij beslist één keer per gebouw, en blijft daarbij zolang hij in de buurt is.
//  - Wie achter iemand aan zit, naar een fakkel loopt of een sluiper is, loopt er altijd omheen.
//  - Je eigen tent, je eigen woning en de proviandkist gaan nooit kapot: daar loopt iedereen omheen.
//  Zonder Phaser, zodat het later ook op een server kan draaien (multiplayer, docs/MULTIPLAYER.md deel 5b).
// ============================================================================

import { isHuis } from './taaksoort';
import { lokaal } from './draai';
import { afstandTotDeel, inDeWeg, omwegOm, type VastDeel } from './vastVlak';

interface Punt {
  x: number;
  y: number;
}

/** Iets wat zombies kapot kunnen slaan: waar het staat, en wat het is. */
export interface SlaDeel<T = unknown> {
  deel: VastDeel;
  readonly doel: T;
  /** Kapot of weggehaald: er valt niets meer te slaan. */
  weg: boolean;
}

/** Wat de regels van een zombie moeten weten (en onthouden). */
export interface Aanvaller extends Punt {
  straal: number;
  /** Het gebouw waar hij over besliste (zolang hij in de buurt is), of null. */
  gebouw: SlaDeel | null;
  /** Zijn keuze bij dat gebouw: erdoorheen slaan (true) of eromheen lopen (false). */
  gebouwDoor: boolean;
}

/**
 * Kunnen zombies dit soort bouwwerk kapotslaan als het op hun weg staat? (Muren, poorten, torens op een muur, bruggen,
 * munitiekisten en fakkels gaan op hun eigen manier kapot; onder een uitkijktoren lopen ze door.)
 */
export function kwetsbaarGebouw(soort: string): boolean {
  return soort === 'opslag' || (isHuis(soort) && soort !== 'woning');
}

/** Staat p tegen (of in) dit gebouw, met zoveel speling? */
export function tegenGebouw(d: VastDeel, p: Punt, speling: number): boolean {
  if (p.x < d.ax - speling || p.x > d.bx + speling || p.y < d.ay - speling || p.y > d.by + speling) return false;
  const q = lokaal(p.x, p.y, d.draai);
  return q.x >= d.draai.lax - speling && q.x <= d.vastLbx + speling && q.y >= d.draai.lay - speling && q.y <= d.draai.lby + speling;
}

/** Welke kant kijkt hij op als hij op dit gebouw slaat: naar het dichtstbijzijnde punt ervan (staat hij erin: het midden). */
export function kijkNaar(d: VastDeel, p: Punt): number {
  const g = d.draai;
  const q = lokaal(p.x, p.y, g);
  const x = Math.max(g.lax, Math.min(d.vastLbx, q.x));
  const y = Math.max(g.lay, Math.min(g.lby, q.y));
  const erin = x === q.x && y === q.y;
  return g.hoek + Math.atan2((erin ? (g.lay + g.lby) / 2 : y) - q.y, (erin ? (g.lax + d.vastLbx) / 2 : x) - q.x);
}

/** Hoe ver ligt het punt `hoek` naast de lijn van p in de richting van `naar`? */
export function naastDeLijn(p: Punt, naar: Punt, hoek: Punt): number {
  const dx = naar.x - p.x;
  const dy = naar.y - p.y;
  const lengte = Math.hypot(dx, dy) || 1;
  return Math.abs(((hoek.x - p.x) * dy - (hoek.y - p.y) * dx) / lengte);
}

/** Zo ver kijkt hij door langs zijn weg om te zien hoe hij om een gebouw heen kan (beeldpunten). */
const DOORKIJK = 600;
/** Is hij verder dan dit van het gebouw, dan is zijn keuze van daarnet niet meer van belang (beeldpunten). */
const VERGEET = 110;

/** Alle gebouwen zoals zombies ze zien: wat ze kapot kunnen slaan, en wat nooit kapotgaat. */
export class SlaLijst<T = unknown> {
  readonly raakbaar: SlaDeel<T>[] = [];
  readonly hard: VastDeel[] = [];
  private perDoel = new Map<T, SlaDeel<T>>();
  // Het vak om alle gebouwen heen: wie daarbuiten is, hoeft niets te bekijken (zuinig).
  private links = Infinity;
  private boven = Infinity;
  private rechts = -Infinity;
  private onder = -Infinity;

  /** Er kwam een gebouw bij of er ging er een weg. Wat bleef staan, houdt hetzelfde SlaDeel (zombies onthouden dat). */
  zet(raakbaar: readonly { deel: VastDeel; doel: T }[], hard: readonly VastDeel[]): void {
    const oud = this.perDoel;
    const nieuw = new Map<T, SlaDeel<T>>();
    this.raakbaar.length = 0;
    this.links = this.boven = Infinity;
    this.rechts = this.onder = -Infinity;
    for (const { deel, doel } of raakbaar) {
      // (Was het kapot en staat het weer, dan is het een nieuw gebouw: niemand besliste er nog over.)
      const vorig = oud.get(doel);
      const e = vorig && !vorig.weg ? vorig : { deel, doel, weg: false };
      e.deel = deel;
      nieuw.set(doel, e);
      this.raakbaar.push(e);
      this.links = Math.min(this.links, deel.ax);
      this.boven = Math.min(this.boven, deel.ay);
      this.rechts = Math.max(this.rechts, deel.bx);
      this.onder = Math.max(this.onder, deel.by);
    }
    for (const [doel, e] of oud) if (nieuw.get(doel) !== e) e.weg = true;
    this.perDoel = nieuw;
    this.hard.length = 0;
    this.hard.push(...hard);
  }

  /**
   * Een zombie is op weg naar `naar`. Staat er een gebouw tussen dat hij kapot kan slaan, dan beslist hij: moet hij er meer
   * dan `opzij` beeldpunten voor uitwijken, dan slaat hij zich erdoorheen, anders loopt hij eromheen. `vast`: hij komt al
   * een tijdje niet vooruit; dan slaat hij ook. Geeft de hoek waar hij langs loopt, of null (rechtdoor).
   */
  kies(z: Aanvaller, naar: Punt, opzij: number, vast: boolean): Punt | null {
    const eigen = z.gebouw;
    if (eigen && (eigen.weg || afstandTotDeel(eigen.deel, z) > VERGEET)) {
      z.gebouw = null;
      z.gebouwDoor = false;
    }
    if (z.x < this.links - VERGEET || z.x > this.rechts + VERGEET || z.y < this.boven - VERGEET || z.y > this.onder + VERGEET) return null;
    // Het dichtstbijzijnde gebouw tussen hem en het punt waar hij heen loopt.
    let dichtst: SlaDeel<T> | null = null;
    let afstand = Infinity;
    for (const e of this.raakbaar) {
      if (!inDeWeg(e.deel, z, naar, z.straal)) continue;
      const a = afstandTotDeel(e.deel, z);
      if (a < afstand) {
        afstand = a;
        dichtst = e;
      }
    }
    if (!dichtst) return null;
    // Hoe hij eromheen kan: gezien naar een punt ver achter het gebouw (het punt van de route ligt er soms middenin).
    const dx = naar.x - z.x;
    const dy = naar.y - z.y;
    const lengte = Math.hypot(dx, dy) || 1;
    const ver = Math.max(lengte, DOORKIJK) / lengte;
    const achter = { x: z.x + dx * ver, y: z.y + dy * ver };
    const hoek = omwegOm(dichtst.deel, z, achter, z.straal) ?? achter;
    if (dichtst !== z.gebouw) {
      z.gebouw = dichtst;
      z.gebouwDoor = hoek === achter || naastDeLijn(z, achter, hoek) > opzij;
    } else if (vast) z.gebouwDoor = true;
    return z.gebouwDoor ? null : hoek;
  }
}
