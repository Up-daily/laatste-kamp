// Bouwwerken (K9 en K10): de opslag en muren van hout.
// - Je plaatst eerst een bouwtekening (doorschijnend blauw) op het raster, binnen de bouwgrens van het kamp.
//   Niet op bomen, niet op of vlak naast het vuur, niet op andere bouwwerken. Waar het niet kan, is de tekening rood.
// - Een muur volgt de lijn die je met je duim trekt (sinds 0.8.1), licht gladgestreken, en bestaat uit gelijke
//   stukken van ongeveer één vakje lang. Begin of eindig je vlak bij het uiteinde van een muur, dan sluit hij daar aan.
// - De held brengt hout (stammen). Het bouwwerk wordt stap voor stap echt (van blauw naar hout): het houten plaatje
//   groeit mee met het hout dat er al ligt. Pas als een stuk muur af is, houdt het iemand tegen.
// - Muren houden zombies en de held tegen. Zombies slaan een muur kapot; een kapot stuk wordt weer een lege tekening.
// - Een gesloten ring van muren kan niet zolang er geen poort is (K13): zo sluit de speler zichzelf nooit op.
//   Muren die elkaar kruisen of raken kunnen ook niet (ook niet met zichzelf): alleen aansluiten op een uiteinde,
//   of (sinds 0.11.0) met een T-splitsing tegen het midden van een muur.
// - Een muur heeft geen lengtegrens (sinds 0.11.0): het is een tekening, hout gaat er pas af bij het bouwen.
// - Een muur wordt gebouwd van beide uiteinden naar het midden toe (sinds 0.11.0): het laatste gat zit altijd
//   in het midden, en een stuk dat nog niet af is, ligt boven het hout (altijd zichtbaar).
// - De opslag is een laag hekje: je loopt eroverheen. Is hij af, dan kun je er hout in leggen en weer uit halen.
// - Bouwwerken tellen mee voor de regel dat zombies niet vlak naast bouwwerken verschijnen (VerschijnVerbod).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { letters } from '../stijl/letters';
import { palet } from '../stijl/palet';
import { teksten } from '../teksten/nl';
import { scherm } from '../scherm';
import type { Bos } from './Bos';
import type { Kamp, VerschijnVerbod } from './Kamp';

export type BouwSoort = 'muur' | 'opslag';

interface Punt {
  x: number;
  y: number;
}

/** Een stuk muur (van punt a naar punt b), of de opslag (a = linksboven, b = rechtsonder). */
export interface Vorm {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface Bouwwerk extends Vorm {
  soort: BouwSoort;
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel hout is nodig, en zoveel ligt er al. */
  nodig: number;
  hout: number;
  /** Af: alle hout ligt er. Een stuk muur houdt dan iedereen tegen. */
  af: boolean;
  leven: number;
  max: number;
  /** Opslag: zoveel hout ligt erin. */
  inhoud: number;
  plan: Phaser.GameObjects.Image;
  echt: Phaser.GameObjects.Image;
  /** Muur: alle stukken van de muur die in één keer getrokken is, in volgorde (om van de uiteinden naar het midden te bouwen). */
  groep?: Bouwwerk[];
  /** Muur: het hout groeit vanaf punt b (in plaats van a), omdat het stuk vanaf die kant gebouwd wordt. */
  vanB?: boolean;
  /** Opslag: het getal "12/30" en de stammen die erin liggen. */
  bordje?: Phaser.GameObjects.Text;
  stapel?: Phaser.GameObjects.Image[];
}

/** Afstand van p tot het lijnstuk a-b, en het dichtstbijzijnde punt erop. */
function totLijn(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; x: number; y: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lengte = dx * dx + dy * dy;
  const t = lengte > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / lengte, 0, 1) : 0;
  const x = ax + dx * t;
  const y = ay + dy * t;
  const ex = px - x;
  const ey = py - y;
  return { d: Math.sqrt(ex * ex + ey * ey), x, y };
}

/** Snijden de lijnstukken a-b en c-d elkaar? */
function snijden(a: Vorm, c: Vorm): boolean {
  const kant = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = kant(c.ax, c.ay, c.bx, c.by, a.ax, a.ay);
  const d2 = kant(c.ax, c.ay, c.bx, c.by, a.bx, a.by);
  const d3 = kant(a.ax, a.ay, a.bx, a.by, c.ax, c.ay);
  const d4 = kant(a.ax, a.ay, a.bx, a.by, c.bx, c.by);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Kleinste afstand tussen de lijnstukken a en c (0 als ze elkaar snijden). */
function lijnTotLijn(a: Vorm, c: Vorm): number {
  if (snijden(a, c)) return 0;
  return Math.min(
    totLijn(a.ax, a.ay, c.ax, c.ay, c.bx, c.by).d,
    totLijn(a.bx, a.by, c.ax, c.ay, c.bx, c.by).d,
    totLijn(c.ax, c.ay, a.ax, a.ay, a.bx, a.by).d,
    totLijn(c.bx, c.by, a.ax, a.ay, a.bx, a.by).d,
  );
}

/** Kleinste afstand tussen het lijnstuk s en de rechthoek v (0 als het erdoor gaat). */
function lijnTotVlak(s: Vorm, v: Vorm): number {
  if (totVlak(s.ax, s.ay, v) === 0 || totVlak(s.bx, s.by, v) === 0) return 0;
  const zijden: Vorm[] = [
    { ax: v.ax, ay: v.ay, bx: v.bx, by: v.ay },
    { ax: v.bx, ay: v.ay, bx: v.bx, by: v.by },
    { ax: v.bx, ay: v.by, bx: v.ax, by: v.by },
    { ax: v.ax, ay: v.by, bx: v.ax, by: v.ay },
  ];
  return Math.min(...zijden.map((z) => lijnTotLijn(s, z)));
}

/** Ligt punt (x, y) op het lijnstuk o, maar niet op een van zijn uiteinden? (Een T-splitsing.) */
function opMidden(x: number, y: number, o: Vorm): boolean {
  const k = puntSleutel(x, y);
  if (k === puntSleutel(o.ax, o.ay) || k === puntSleutel(o.bx, o.by)) return false;
  return totLijn(x, y, o.ax, o.ay, o.bx, o.by).d < 0.5;
}

/** Een sleutel voor een punt: twee punten met dezelfde sleutel zijn hetzelfde punt (een aansluiting). */
function puntSleutel(x: number, y: number): string {
  return `${Math.round(x * 10)},${Math.round(y * 10)}`;
}

/** Lengte van een lijn door punten. */
function lengteVan(punten: readonly Punt[]): number {
  let lengte = 0;
  for (let i = 1; i < punten.length; i++) lengte += Math.sqrt((punten[i].x - punten[i - 1].x) ** 2 + (punten[i].y - punten[i - 1].y) ** 2);
  return lengte;
}

/** Punten om de `stap` beeldpunten langs de lijn (begin en eind blijven precies op hun plek). */
function opGelijkeAfstand(punten: readonly Punt[], stap: number, totLengte = Infinity): Punt[] {
  const uit: Punt[] = [{ ...punten[0] }];
  let gelopen = 0;
  let volgende = stap;
  for (let i = 1; i < punten.length; i++) {
    const a = punten[i - 1];
    const b = punten[i];
    const stuk = Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
    while (stuk > 0 && volgende <= gelopen + stuk && volgende <= totLengte) {
      const t = (volgende - gelopen) / stuk;
      uit.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      volgende += stap;
    }
    gelopen += stuk;
    if (gelopen >= totLengte) break;
  }
  const laatste = punten[punten.length - 1];
  const eind = uit[uit.length - 1];
  if (totLengte === Infinity && (eind.x !== laatste.x || eind.y !== laatste.y)) uit.push({ ...laatste });
  return uit;
}

/** Afstand van p tot een rechthoek (0 als p erin ligt). */
function totVlak(px: number, py: number, v: Vorm): number {
  const dx = Math.max(v.ax - px, 0, px - v.bx);
  const dy = Math.max(v.ay - py, 0, py - v.by);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Hooguit zoveel stammen te zien in de opslag (twee rijtjes). */
/** De stapels in de opslag: waar ze staan (vanaf het midden), hoeveel stammen per laag en hoeveel lagen. */
const STAPEL_PLEKKEN = [
  { x: -38, y: -25 },
  { x: 0, y: -25 },
  { x: 38, y: -25 },
  { x: -19, y: 28 },
  { x: 19, y: 28 },
];
const STAPEL_RIJ = 5;
const STAPEL_LAGEN = 2;
/** Zo ver liggen twee stammen naast elkaar uit elkaar (de dikte van een stam). */
const STAPEL_DIKTE = 9;

export class Bouwwerken implements VerschijnVerbod {
  readonly lijst: Bouwwerk[] = [];
  /** Plaatjes voor de tekening die je nu trekt (worden hergebruikt). */
  private readonly voorbeeld: Phaser.GameObjects.Image[] = [];
  private opslagVoorbeeld: { plan: Phaser.GameObjects.Image; fout: Phaser.GameObjects.Image } | null = null;
  private grens: Phaser.GameObjects.Image | null = null;
  private grensStraal = 0;
  /** Andere dingen waar niets op gebouwd mag worden (de tenten, B3). */
  extraBezet: () => readonly Vorm[] = () => [];
  /** Omtrek van alle stukken muur die af zijn (om snel te weten of iemand er ver vandaan is). */
  private muurVak = new Phaser.Geom.Rectangle();
  /**
   * De stukken muur die af zijn, per vakje van de kaart (een stuk staat in elk vakje dat het raakt, met wat marge).
   * Zo bekijkt iemand die botst alleen de stukken bij hem in de buurt, niet alle stukken (sinds 0.8.1).
   */
  private readonly muurBakjes = new Map<number, Bouwwerk[]>();
  private static readonly GEEN: readonly Bouwwerk[] = [];
  private readonly vakje = instellingen.kaart.vakjeGrootte;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    private readonly bos: Bos,
    private readonly kamp: Kamp,
    private readonly vuur: Punt,
    /** Hout dat terugkomt (afbreken, weghalen): als stammen op de grond. */
    private readonly legStammen: (x: number, y: number, aantal: number) => void,
  ) {}

  /** De opslag (gepland of af), als die er is. */
  get opslag(): Bouwwerk | undefined {
    return this.lijst.find((b) => b.soort === 'opslag');
  }

  /** De opslag, maar alleen als hij af is. */
  get opslagAf(): Bouwwerk | undefined {
    const o = this.opslag;
    return o?.af ? o : undefined;
  }

  // ---------------------------------------------------------------- tekenen (plannen)

  /** De uiteinden van alle muren (gepland of af): punten waar maar één stuk muur aan vastzit. */
  uiteinden(): Punt[] {
    const tel = new Map<string, { x: number; y: number; n: number }>();
    for (const b of this.lijst) {
      if (b.soort !== 'muur') continue;
      for (const [x, y] of [[b.ax, b.ay], [b.bx, b.by]]) {
        const k = puntSleutel(x, y);
        const p = tel.get(k) ?? { x, y, n: 0 };
        p.n++;
        tel.set(k, p);
      }
    }
    return [...tel.values()].filter((p) => p.n === 1).map(({ x, y }) => ({ x, y }));
  }

  /** Het uiteinde van een muur binnen `bereik` van p (het dichtstbijzijnde), of null. */
  private uiteindeBij(uiteinden: readonly Punt[], p: Punt, bereik: number, behalve?: Punt): Punt | null {
    let beste: Punt | null = null;
    let afstand = bereik;
    for (const u of uiteinden) {
      if (behalve && u.x === behalve.x && u.y === behalve.y) continue;
      const d = Math.sqrt((u.x - p.x) ** 2 + (u.y - p.y) ** 2);
      if (d <= afstand) {
        afstand = d;
        beste = u;
      }
    }
    return beste;
  }

  /**
   * T-splitsing (sinds 0.11.0): het punt op een bestaande muur (gepland of af) het dichtst bij p, binnen `bereik`.
   * Ligt dat punt vlak bij de knik tussen twee stukken, dan precies op die knik (zo sluit hij daar netjes aan).
   */
  private opMuurBij(p: Punt, bereik: number): Punt | null {
    let beste: Punt | null = null;
    let afstand = bereik;
    let stuk: Bouwwerk | null = null;
    for (const b of this.lijst) {
      if (b.soort !== 'muur') continue;
      const t = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by);
      if (t.d <= afstand) {
        afstand = t.d;
        beste = { x: t.x, y: t.y };
        stuk = b;
      }
    }
    if (!beste || !stuk) return null;
    const dikte = instellingen.muur.dikte;
    if (Math.hypot(beste.x - stuk.ax, beste.y - stuk.ay) < dikte) return { x: stuk.ax, y: stuk.ay };
    if (Math.hypot(beste.x - stuk.bx, beste.y - stuk.by) < dikte) return { x: stuk.bx, y: stuk.by };
    return beste;
  }

  /**
   * Een vloeiende muur uit het spoor van je duim (plekken op de kaart):
   * 1. Begint of eindigt het spoor vlak bij (`aansluiten` beeldpunten op de kaart) het uiteinde van een muur, dan
   *    begint of eindigt de muur precies daar.
   * 2. Het spoor wordt uitgemiddeld over instellingen.muur.gladStraal: geen bibberlijn en geen scherpe hoekjes.
   * 3. Daarna in gelijke stukken verdeeld van ongeveer één vakje (zonder lengtegrens).
   * Begint of eindigt het spoor niet bij een uiteinde maar wel vlak bij een muur, dan sluit hij met een T-splitsing
   * tegen die muur aan.
   * Geeft de stukken (misschien geen, als het spoor te kort is).
   */
  muurUitSpoor(spoor: readonly Punt[], aansluiten: number): Vorm[] {
    if (spoor.length < 2) return [];
    const { gladStraal } = instellingen.muur;
    const punten = spoor.map((p) => ({ ...p }));
    const uiteinden = this.uiteinden();
    const begin = this.uiteindeBij(uiteinden, punten[0], aansluiten) ?? this.opMuurBij(punten[0], aansluiten);
    if (begin) punten[0] = { ...begin };
    const eind = this.uiteindeBij(uiteinden, punten[punten.length - 1], aansluiten, begin ?? undefined) ?? this.opMuurBij(punten[punten.length - 1], aansluiten);
    if (eind) punten[punten.length - 1] = { ...eind };
    // Gladstrijken: eerst punten op gelijke afstand, dan elk punt het gemiddelde van zijn buren. Bij het begin en
    // eind wordt het venster kleiner, zodat de uiteinden op hun plek blijven.
    const STAP = 8;
    let lijn = opGelijkeAfstand(punten, STAP);
    const venster = Math.max(1, Math.round(gladStraal / STAP));
    for (let ronde = 0; ronde < 2; ronde++) {
      const glad = lijn.map((p) => ({ ...p }));
      for (let i = 1; i < lijn.length - 1; i++) {
        const w = Math.min(venster, i, lijn.length - 1 - i);
        let sx = 0;
        let sy = 0;
        for (let j = i - w; j <= i + w; j++) {
          sx += lijn[j].x;
          sy += lijn[j].y;
        }
        glad[i] = { x: sx / (2 * w + 1), y: sy / (2 * w + 1) };
      }
      lijn = glad;
    }
    // In gelijke stukken van ongeveer één vakje verdelen. Geen lengtegrens (sinds 0.11.0): het is nog maar een
    // tekening; hout gaat er pas af bij het bouwen.
    const lengte = lengteVan(lijn);
    let stukken = Math.round(lengte / this.vakje);
    if (stukken === 0 && lengte >= this.vakje * 0.5) stukken = 1;
    if (stukken === 0) return [];
    const hoeken = opGelijkeAfstand(lijn, lengte / stukken).slice(0, stukken + 1);
    hoeken[stukken] = { ...lijn[lijn.length - 1] };
    // Geen scherpe hoekjes: knikt de muur ergens meer dan instellingen.muur.maxKnik, schuif dat hoekpunt dan een
    // stukje naar het midden van zijn buren (een paar rondes). Begin en eind blijven op hun plek.
    const maxKnik = Phaser.Math.DegToRad(instellingen.muur.maxKnik);
    for (let ronde = 0; ronde < 40; ronde++) {
      let scherp = false;
      for (let i = 1; i < stukken; i++) {
        const a = hoeken[i - 1];
        const p = hoeken[i];
        const c = hoeken[i + 1];
        const knik = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(c.y - p.y, c.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x)));
        if (knik <= maxKnik) continue;
        scherp = true;
        p.x += ((a.x + c.x) / 2 - p.x) * 0.3;
        p.y += ((a.y + c.y) / 2 - p.y) * 0.3;
      }
      if (!scherp) break;
    }
    const lijst: Vorm[] = [];
    for (let i = 0; i < stukken; i++) lijst.push({ ax: hoeken[i].x, ay: hoeken[i].y, bx: hoeken[i + 1].x, by: hoeken[i + 1].y });
    return lijst;
  }

  /** Kan elk van deze stukken muur hier? (In volgorde: een stuk dat een ring zou sluiten, kan niet.) */
  kanMuren(stukken: readonly Vorm[]): boolean[] {
    // Welke punten al met elkaar verbonden zijn (door muren en tekeningen van muren).
    const ouder = new Map<string, string>();
    const zoek = (k: string): string => {
      let p = ouder.get(k) ?? k;
      while (p !== (ouder.get(p) ?? p)) p = ouder.get(p) ?? p;
      ouder.set(k, p);
      return p;
    };
    const sleutel = puntSleutel;
    const verbind = (a: string, b: string) => ouder.set(zoek(a), zoek(b));
    const nieuw: Vorm[] = [];
    // Een uiteinde tegen het midden van een muur (T-splitsing) is ook met die muur verbonden.
    const muren = this.lijst.filter((b) => b.soort === 'muur') as Vorm[];
    const verbindT = (x: number, y: number, k: string) => {
      for (const o of muren) if (opMidden(x, y, o)) verbind(k, sleutel(o.ax, o.ay));
      for (const o of nieuw) if (opMidden(x, y, o)) verbind(k, sleutel(o.ax, o.ay));
    };
    for (const b of muren) {
      verbind(sleutel(b.ax, b.ay), sleutel(b.bx, b.by));
      verbindT(b.ax, b.ay, sleutel(b.ax, b.ay));
      verbindT(b.bx, b.by, sleutel(b.bx, b.by));
    }
    return stukken.map((s) => {
      const a = sleutel(s.ax, s.ay);
      const b = sleutel(s.bx, s.by);
      verbindT(s.ax, s.ay, a);
      verbindT(s.bx, s.by, b);
      const kan = this.muurPast(s, nieuw) && zoek(a) !== zoek(b);
      if (kan) {
        verbind(a, b);
        nieuw.push(s);
      }
      return kan;
    });
  }

  /**
   * Past dit stuk muur hier? Binnen de bouwgrens, niet op een boom, het vuur of de opslag, en niet door of tegen een
   * andere muur (ook niet een eerder stuk van dezelfde muur). Alleen precies aansluiten op een uiteinde mag, als de
   * twee stukken daar niet scherp op elkaar terugvouwen.
   */
  private muurPast(s: Vorm, ookNieuw: readonly Vorm[]): boolean {
    const { vuurAfstand } = instellingen.bouwen;
    const { dikte, minHoek } = instellingen.muur;
    const half = dikte / 2;
    if (!this.kamp.binnenBouwgrens(s.ax, s.ay) || !this.kamp.binnenBouwgrens(s.bx, s.by)) return false;
    if (totLijn(this.vuur.x, this.vuur.y, s.ax, s.ay, s.bx, s.by).d < instellingen.kampvuur.botsStraal + vuurAfstand + half) return false;
    if (this.opBoom((x, y) => totLijn(x, y, s.ax, s.ay, s.bx, s.by).d, half, s)) return false;
    const sa = puntSleutel(s.ax, s.ay);
    const sb = puntSleutel(s.bx, s.by);
    const ruimte = (s2: Vorm) => Math.min(s2.ax, s2.bx) - dikte;
    const passen = (o: Vorm): boolean => {
      // Snel overslaan als ze ver uit elkaar liggen.
      if (Math.max(o.ax, o.bx) < ruimte(s) || Math.max(s.ax, s.bx) < ruimte(o)) return true;
      if (Math.max(o.ay, o.by) < Math.min(s.ay, s.by) - dikte || Math.max(s.ay, s.by) < Math.min(o.ay, o.by) - dikte) return true;
      const oa = puntSleutel(o.ax, o.ay);
      const ob = puntSleutel(o.bx, o.by);
      const gedeeld = sa === oa || sa === ob ? sa : sb === oa || sb === ob ? sb : null;
      if (gedeeld === null) {
        // T-splitsing: een uiteinde van s ligt precies op het midden van o. Dat mag, als s er niet te schuin
        // tegenaan komt (dan zouden ze half over elkaar liggen).
        const t = opMidden(s.ax, s.ay, o) ? 'a' : opMidden(s.bx, s.by, o) ? 'b' : null;
        if (t === null) return lijnTotLijn(s, o) >= dikte;
        const [px, py, qx, qy] = t === 'a' ? [s.ax, s.ay, s.bx, s.by] : [s.bx, s.by, s.ax, s.ay];
        const hoekS = Math.atan2(qy - py, qx - px);
        const hoekO = Math.atan2(o.by - o.ay, o.bx - o.ax);
        const verschil = Math.abs(Phaser.Math.Angle.Wrap(hoekS - hoekO));
        const scherp = Math.min(verschil, Math.PI - verschil);
        return scherp >= Phaser.Math.DegToRad(minHoek);
      }
      if ((sa === oa && sb === ob) || (sa === ob && sb === oa)) return false;
      // Aangesloten: de hoek tussen de twee stukken, gemeten vanaf het gedeelde punt.
      const [px, py] = gedeeld === sa ? [s.ax, s.ay] : [s.bx, s.by];
      const [sx, sy] = gedeeld === sa ? [s.bx, s.by] : [s.ax, s.ay];
      const [ox, oy] = gedeeld === oa ? [o.bx, o.by] : [o.ax, o.ay];
      const hoek = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sy - py, sx - px) - Math.atan2(oy - py, ox - px)));
      return hoek >= Phaser.Math.DegToRad(minHoek);
    };
    for (const o of this.lijst) {
      if (o.soort === 'opslag') {
        // Niet door of tegen de opslag aan.
        if (lijnTotVlak(s, o) < half + 2) return false;
        continue;
      }
      if (!passen(o)) return false;
    }
    for (const o of ookNieuw) if (!passen(o)) return false;
    for (const v of this.extraBezet()) if (lijnTotVlak(s, v) < half + 2) return false;
    return true;
  }

  /** Staat er een boom (die niet omgehakt is) binnen `marge` van de vorm? `afstand` meet tot de vorm. */
  private opBoom(afstand: (x: number, y: number) => number, marge: number, vak: Vorm): boolean {
    const grens = instellingen.bouwen.boomAfstand + marge;
    const links = Math.min(vak.ax, vak.bx) - grens;
    const rechts = Math.max(vak.ax, vak.bx) + grens;
    const boven = Math.min(vak.ay, vak.by) - grens;
    const onder = Math.max(vak.ay, vak.by) + grens;
    // Alleen de bomen in de buurt bekijken (de bakjes van het bos), niet alle bomen van de kaart.
    let raak = false;
    const mx = (links + rechts) / 2;
    const my = (boven + onder) / 2;
    this.bos.rondom(mx, my, Math.max(rechts - links, onder - boven) / 2, (boom) => {
      if (boom.staat === 'weg' || boom.x < links || boom.x > rechts || boom.y < boven || boom.y > onder) return;
      if (afstand(boom.x, boom.y) < grens) raak = true;
      return raak;
    });
    return raak;
  }

  /** De opslag als vlak, met rasterpunt (gx, gy) in het midden. */
  opslagVorm(gx: number, gy: number): Vorm {
    const half = (instellingen.opslag.vakjes / 2) * this.vakje;
    const x = gx * this.vakje;
    const y = gy * this.vakje;
    return { ax: x - half, ay: y - half, bx: x + half, by: y + half };
  }

  /** Kan de opslag hier (midden op rasterpunt gx, gy)? Er is maar één opslag. */
  kanOpslag(gx: number, gy: number): boolean {
    if (this.opslag) return false;
    const v = this.opslagVorm(gx, gy);
    // Sinds 0.10.0 mag een gebouw overal op de kaart (niet alleen binnen de bouwgrens), maar wel helemaal op de kaart.
    const kaartRand = instellingen.kaart.vakjeGrootte;
    const kaartB = instellingen.kaart.vakjesBreed * this.vakje;
    const kaartH = instellingen.kaart.vakjesHoog * this.vakje;
    if (v.ax < kaartRand || v.ay < kaartRand || v.bx > kaartB - kaartRand || v.by > kaartH - kaartRand) return false;
    if (totVlak(this.vuur.x, this.vuur.y, v) < instellingen.kampvuur.botsStraal + instellingen.bouwen.vuurAfstand) return false;
    if (this.opBoom((x, y) => totVlak(x, y, v), 0, v)) return false;
    for (const o of this.lijst) if (lijnTotVlak(o, v) < instellingen.muur.dikte / 2 + 2) return false;
    // Niet over een tent heen (met een klein beetje ruimte ertussen).
    for (const t of this.extraBezet()) if (v.ax < t.bx + 4 && t.ax < v.bx + 4 && v.ay < t.by + 4 && t.ay < v.by + 4) return false;
    return true;
  }

  /** Een plek voor de opslag dicht bij `bij` (en niet te ver van het vuur), om mee te beginnen. */
  beginPlekOpslag(bij: Punt): { gx: number; gy: number } {
    const v = this.vakje;
    const gx = Math.round(bij.x / v);
    const gy = Math.round(bij.y / v);
    for (let ring = 0; ring < 8; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dy = -ring; dy <= ring; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          if (this.kanOpslag(gx + dx, gy + dy)) return { gx: gx + dx, gy: gy + dy };
        }
      }
    }
    return { gx, gy };
  }

  /** Stukken muur als bouwtekening neerzetten (alleen de stukken die kunnen). Geeft de nieuwe bouwwerken. */
  plaatsMuren(stukken: readonly Vorm[]): Bouwwerk[] {
    const kan = this.kanMuren(stukken);
    const nieuw: Bouwwerk[] = [];
    stukken.forEach((s, i) => {
      if (!kan[i]) return;
      const { houtPerStuk, leven } = instellingen.muur;
      const b = this.maak('muur', s, houtPerStuk, leven);
      b.groep = nieuw;
      nieuw.push(b);
    });
    return nieuw;
  }

  /** De opslag als bouwtekening neerzetten. Geeft hem, of null als het hier niet kan. */
  plaatsOpslag(gx: number, gy: number): Bouwwerk | null {
    if (!this.kanOpslag(gx, gy)) return null;
    const b = this.maak('opslag', this.opslagVorm(gx, gy), instellingen.opslag.hout, 1);
    const bordje = this.scene.add
      .text(b.x, b.ay - 2, '', { fontFamily: letters.marker, fontSize: '22px', color: palet.gloed.hex, resolution: scherm.scherpte * 2 })
      .setOrigin(0.5, 1)
      .setShadow(1, 2, palet.nachtzwart.hex, 0, false, true)
      .setDepth(this.diepte + 1)
      .setVisible(false);
    b.bordje = bordje;
    b.stapel = [];
    return b;
  }

  private maak(soort: BouwSoort, v: Vorm, nodig: number, leven: number): Bouwwerk {
    // De tekening ligt boven al het hout (sinds 0.11.0): een stuk dat nog niet af is, zie je altijd, ook als het
    // tussen twee stukken zit die al af zijn.
    const plan = uiterlijk.bouwStuk(this.scene, soort, 'plan').setDepth(this.diepte + 0.2);
    const echt = uiterlijk.bouwStuk(this.scene, soort, 'hout').setDepth(this.diepte);
    const b: Bouwwerk = { soort, ...v, x: (v.ax + v.bx) / 2, y: (v.ay + v.by) / 2, nodig, hout: 0, af: false, leven, max: leven, inhoud: 0, plan, echt };
    for (const beeld of [plan, echt]) this.zetNeer(beeld, b);
    this.toonVoortgang(b);
    this.lijst.push(b);
    return b;
  }

  /** Een plaatje op de plek van de vorm leggen (een muur gedraaid en uitgerekt langs het stuk). */
  private zetNeer(beeld: Phaser.GameObjects.Image, v: Vorm, soort: BouwSoort = 'muur'): void {
    const x = (v.ax + v.bx) / 2;
    const y = (v.ay + v.by) / 2;
    beeld.setPosition(x, y);
    if (soort === 'muur' && beeld.texture.key.includes('-muur-')) {
      const dikte = instellingen.muur.dikte;
      const lengte = Math.hypot(v.bx - v.ax, v.by - v.ay);
      const basis = 1 / (beeld.width / (this.vakje + dikte + 6));
      beeld.setRotation(Math.atan2(v.by - v.ay, v.bx - v.ax)).setScale((basis * (lengte + dikte + 6)) / (this.vakje + dikte + 6), basis);
    }
  }

  /** Het houten plaatje groeit mee met het hout dat er al ligt; is het af, dan verdwijnt de tekening. */
  private toonVoortgang(b: Bouwwerk): void {
    const deel = b.af ? 1 : b.hout / b.nodig;
    const w = b.echt.width;
    b.echt.setVisible(deel > 0).setCrop(b.vanB ? w * (1 - deel) : 0, 0, w * deel, b.echt.height);
    b.plan.setVisible(!b.af);
    b.echt.clearTint();
    if (b.soort === 'opslag' && b.bordje) {
      b.bordje.setVisible(b.af).setText(teksten.bouwen.opslagInhoud(b.inhoud, instellingen.opslag.inhoud));
      this.toonStapel(b);
    }
  }

  /**
   * In de opslag ligt elke stam apart, netjes gestapeld (sinds 0.8.1): 5 stapels, elk 2 lagen van 5 stammen strak
   * naast elkaar. Eerst de onderste laag van een stapel, dan de laag erop, dan de volgende stapel. Zo zie je aan de
   * stapels precies hoeveel erin ligt, tot en met 50.
   */
  private toonStapel(b: Bouwwerk): void {
    const stapel = b.stapel ?? [];
    const zichtbaar = b.af ? Math.min(STAPEL_PLEKKEN.length * STAPEL_LAGEN * STAPEL_RIJ, b.inhoud) : 0;
    while (stapel.length < zichtbaar) {
      const i = stapel.length;
      const plek = STAPEL_PLEKKEN[Math.floor(i / (STAPEL_LAGEN * STAPEL_RIJ))];
      const laag = Math.floor(i / STAPEL_RIJ) % STAPEL_LAGEN;
      const rij = i % STAPEL_RIJ;
      const stam = uiterlijk
        .stam(this.scene)
        .setDepth(this.diepte + 0.5 + laag * 0.1)
        .setPosition(b.x + plek.x + laag, b.y + plek.y + (rij - (STAPEL_RIJ - 1) / 2) * STAPEL_DIKTE - laag * 4);
      stapel.push(stam);
    }
    stapel.forEach((s, i) => s.setVisible(i < zichtbaar));
    b.stapel = stapel;
  }

  // ---------------------------------------------------------------- tekening tijdens het slepen

  /** Laat de muur zien die je nu trekt: blauw waar het kan, rood waar niet. */
  toonMuurVoorbeeld(stukken: readonly Vorm[], kan: readonly boolean[]): void {
    while (this.voorbeeld.length < stukken.length * 2) {
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, 'muur', 'plan').setDepth(this.diepte + 2));
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, 'muur', 'fout').setDepth(this.diepte + 2));
    }
    this.voorbeeld.forEach((beeld, i) => {
      const stuk = stukken[Math.floor(i / 2)];
      const isFout = i % 2 === 1;
      if (!stuk) return void beeld.setVisible(false);
      const toon = isFout ? !kan[Math.floor(i / 2)] : kan[Math.floor(i / 2)];
      beeld.setVisible(toon);
      if (toon) this.zetNeer(beeld, stuk);
    });
  }

  /** Laat de opslag zien die je nu neerzet: blauw waar het kan, rood waar niet. */
  toonOpslagVoorbeeld(gx: number, gy: number, kan: boolean): void {
    if (!this.opslagVoorbeeld) {
      this.opslagVoorbeeld = {
        plan: uiterlijk.bouwStuk(this.scene, 'opslag', 'plan').setDepth(this.diepte + 2),
        fout: uiterlijk.bouwStuk(this.scene, 'opslag', 'fout').setDepth(this.diepte + 2),
      };
    }
    const v = this.opslagVorm(gx, gy);
    const { plan, fout } = this.opslagVoorbeeld;
    plan.setPosition((v.ax + v.bx) / 2, (v.ay + v.by) / 2).setVisible(kan);
    fout.setPosition(plan.x, plan.y).setVisible(!kan);
  }

  verbergVoorbeeld(): void {
    for (const beeld of this.voorbeeld) beeld.setVisible(false);
    this.opslagVoorbeeld?.plan.setVisible(false);
    this.opslagVoorbeeld?.fout.setVisible(false);
  }

  /** De bouwgrens: alleen te zien tijdens het bouwen. */
  toonGrens(aan: boolean): void {
    const straal = this.kamp.bouwgrens;
    if (aan && (!this.grens || this.grensStraal !== straal)) {
      this.grens?.destroy();
      this.grens = uiterlijk.bouwGrens(this.scene, straal).setPosition(this.kamp.x, this.kamp.y).setDepth(this.diepte - 0.5);
      this.grensStraal = straal;
    }
    this.grens?.setVisible(aan);
  }

  // ---------------------------------------------------------------- hout brengen

  /** Afstand van p tot het bouwwerk (tot het stuk muur, of tot het vlak van de opslag). */
  afstandTot(b: Bouwwerk, p: Punt): number {
    return b.soort === 'muur' ? totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by).d : totVlak(p.x, p.y, b);
  }

  /** De dichtstbijzijnde bouwtekening die nog hout nodig heeft, binnen `bereik` van p; anders null. */
  nodigBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      if (b.af || b.hout >= b.nodig) continue;
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Het bouwwerk onder p (voor weghalen), binnen `bereik`; anders null. */
  bij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /**
   * Een muur wordt van beide uiteinden naar het midden gebouwd (sinds 0.11.0): hout voor een stuk muur gaat naar het
   * eerste stuk vanaf het begin of het eerste stuk vanaf het eind dat nog niet af is: om en om (de kant waar het
   * minst af is), en bij gelijk het stuk dat al half is, anders het dichtst bij de held. Zo zit het laatste gat altijd
   * in het midden.
   */
  private volgendeInGroep(b: Bouwwerk, van: Punt): Bouwwerk {
    const groep = b.groep?.filter((s) => this.lijst.includes(s));
    if (!groep || groep.length < 2) return b;
    const open = (s: Bouwwerk) => !s.af && s.hout < s.nodig;
    const vooraan = groep.find(open);
    const achteraan = [...groep].reverse().find(open);
    if (!vooraan || !achteraan) return b;
    if (vooraan === achteraan) return vooraan;
    // Om en om: de kant waar het minst af is, eerst (zo blijft het laatste gat in het midden).
    const voorAf = groep.indexOf(vooraan);
    const achterAf = groep.length - 1 - groep.indexOf(achteraan);
    if (voorAf !== achterAf) return voorAf < achterAf ? vooraan : achteraan;
    if (vooraan.hout > 0 && achteraan.hout === 0) return vooraan;
    if (achteraan.hout > 0 && vooraan.hout === 0) return achteraan;
    const d1 = totLijn(van.x, van.y, vooraan.ax, vooraan.ay, vooraan.bx, vooraan.by).d;
    const d2 = totLijn(van.x, van.y, achteraan.ax, achteraan.ay, achteraan.bx, achteraan.by).d;
    return d1 <= d2 ? vooraan : achteraan;
  }

  /** Eén stam hout naar een bouwtekening: hij vliegt van de held erheen, en het bouwwerk groeit. */
  legHout(gekozen: Bouwwerk, van: Punt): void {
    const b = gekozen.soort === 'muur' ? this.volgendeInGroep(gekozen, van) : gekozen;
    if (b.soort === 'muur' && b.hout === 0 && b.groep) {
      // Groeit vanaf de kant van het stuk ervoor dat al af is (of vanaf het eind van de muur).
      const groep = b.groep;
      const i = groep.indexOf(b);
      const ervoor = groep[i - 1];
      b.vanB = !(ervoor ? ervoor.af : true) && (groep[i + 1]?.af ?? true);
    }
    b.hout = Math.min(b.nodig, b.hout + instellingen.dragen.houtPerStam);
    const doel = b.soort === 'muur' ? totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by) : { x: b.x, y: b.y };
    this.vlieg(van, doel, () => {
      if (!this.lijst.includes(b)) return;
      if (b.hout >= b.nodig && !b.af) {
        b.af = true;
        b.leven = b.max;
        this.werkMuurVakBij();
      }
      this.toonVoortgang(b);
    });
  }

  /** Eén stam in de opslag leggen. */
  legInOpslag(b: Bouwwerk, van: Punt): void {
    b.inhoud = Math.min(instellingen.opslag.inhoud, b.inhoud + instellingen.dragen.houtPerStam);
    this.vlieg(van, { x: b.x, y: b.y }, () => this.toonVoortgang(b));
  }

  /** Eén stam uit de opslag halen. Geeft false als er niet genoeg in ligt. */
  haalUitOpslag(b: Bouwwerk, naar: Punt): boolean {
    const stam = instellingen.dragen.houtPerStam;
    if (b.inhoud < stam) return false;
    b.inhoud -= stam;
    this.toonVoortgang(b);
    this.vlieg({ x: b.x, y: b.y }, naar, () => {});
    return true;
  }

  /** Hout in de opslag (testmenu), tot hij vol is. */
  vulOpslag(b: Bouwwerk, hout: number): void {
    b.inhoud = Math.min(instellingen.opslag.inhoud, b.inhoud + hout);
    this.toonVoortgang(b);
  }

  /** Is de opslag vol (past er geen stam meer bij)? */
  opslagVol(b: Bouwwerk): boolean {
    return b.inhoud + instellingen.dragen.houtPerStam > instellingen.opslag.inhoud;
  }

  /** Een stam die door de lucht gaat (neerleggen of oppakken). */
  vlieg(van: Punt, naar: Punt, klaar: () => void): void {
    const stam = uiterlijk.stam(this.scene).setDepth(22).setPosition(van.x, van.y - 6);
    const hoek = Math.atan2(naar.y - van.y, naar.x - van.x) + Math.PI / 2;
    stam.setRotation(hoek);
    this.scene.tweens.add({
      targets: stam,
      x: naar.x,
      y: naar.y,
      rotation: hoek + 0.6,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        stam.destroy();
        klaar();
      },
    });
  }

  // ---------------------------------------------------------------- weghalen

  /**
   * Een bouwwerk weghalen. Een tekening: het hout dat er al lag, komt terug. Een af bouwwerk afbreken: een deel van
   * het hout komt terug (instellingen.bouwen.afbreekTerug), en wat in de opslag lag ook. Het hout ligt als stammen
   * op de grond.
   */
  weg(b: Bouwwerk): void {
    const plek = this.lijst.indexOf(b);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    const terug = (b.af ? Math.floor(b.nodig * instellingen.bouwen.afbreekTerug) : b.hout) + b.inhoud;
    this.verwijderBeeld(b);
    if (b.af) this.werkMuurVakBij();
    const stammen = Math.floor(terug / instellingen.dragen.houtPerStam);
    if (stammen > 0) this.legStammen(b.x, b.y, stammen);
  }

  private verwijderBeeld(b: Bouwwerk): void {
    this.scene.tweens.killTweensOf(b.echt);
    b.plan.destroy();
    b.echt.destroy();
    b.bordje?.destroy();
    for (const s of b.stapel ?? []) s.destroy();
  }

  /** Alles weg (game over). Er komt geen hout terug. */
  ruimOp(): void {
    for (const b of this.lijst) this.verwijderBeeld(b);
    this.lijst.length = 0;
    this.werkMuurVakBij();
    this.verbergVoorbeeld();
    this.toonGrens(false);
  }

  // ---------------------------------------------------------------- botsen en kapotslaan

  private werkMuurVakBij(): void {
    const half = instellingen.muur.dikte / 2 + 40;
    let links = Infinity;
    let boven = Infinity;
    let rechts = -Infinity;
    let onder = -Infinity;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      links = Math.min(links, b.ax, b.bx);
      rechts = Math.max(rechts, b.ax, b.bx);
      boven = Math.min(boven, b.ay, b.by);
      onder = Math.max(onder, b.ay, b.by);
    }
    if (links === Infinity) this.muurVak.setTo(0, 0, 0, 0);
    else this.muurVak.setTo(links - half, boven - half, rechts - links + 2 * half, onder - boven + 2 * half);
    // De bakjes opnieuw vullen (alleen als er iets af of kapot gaat, niet elk beeld).
    this.muurBakjes.clear();
    const v = this.vakje;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      for (let vy = Math.floor((Math.min(b.ay, b.by) - half) / v); vy <= Math.floor((Math.max(b.ay, b.by) + half) / v); vy++) {
        for (let vx = Math.floor((Math.min(b.ax, b.bx) - half) / v); vx <= Math.floor((Math.max(b.ax, b.bx) + half) / v); vx++) {
          const sleutel = vy * 4096 + vx;
          const bakje = this.muurBakjes.get(sleutel);
          if (bakje) bakje.push(b);
          else this.muurBakjes.set(sleutel, [b]);
        }
      }
    }
  }

  /**
   * Iemand (held of zombie, met straal `straal`) mag niet door een stuk muur dat af is: duw hem terug naar de kant
   * waar hij vandaan kwam. Geeft het stuk muur waar hij tegenaan staat, of null.
   */
  duwWeg(p: Punt, straal: number): Bouwwerk | null {
    if (!this.muurVak.contains(p.x, p.y)) return null;
    const half = instellingen.muur.dikte / 2;
    let geraakt: Bouwwerk | null = null;
    const v = this.vakje;
    const bakje = this.muurBakjes.get(Math.floor(p.y / v) * 4096 + Math.floor(p.x / v)) ?? Bouwwerken.GEEN;
    for (const b of bakje) {
      const minimaal = straal + half;
      if (p.x < Math.min(b.ax, b.bx) - minimaal || p.x > Math.max(b.ax, b.bx) + minimaal) continue;
      if (p.y < Math.min(b.ay, b.by) - minimaal || p.y > Math.max(b.ay, b.by) + minimaal) continue;
      const { d, x, y } = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by);
      if (d >= minimaal) continue;
      let nx: number;
      let ny: number;
      if (d > 0.001) {
        nx = (p.x - x) / d;
        ny = (p.y - y) / d;
      } else {
        // Precies op de lijn: loodrecht erop duwen.
        const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
        nx = -(b.by - b.ay) / lengte;
        ny = (b.bx - b.ax) / lengte;
      }
      p.x = x + nx * minimaal;
      p.y = y + ny * minimaal;
      geraakt = b;
    }
    return geraakt;
  }

  /** Een zombie slaat op een stuk muur. Is het kapot, dan wordt het weer een lege tekening. Geeft true als het kapot is. */
  raak(b: Bouwwerk, schade: number): boolean {
    if (!b.af) return false;
    b.leven -= schade;
    // Even oplichten in roest; hoe kapotter, hoe roder hij blijft.
    this.scene.tweens.killTweensOf(b.echt);
    b.echt.setTint(palet.roest.getal);
    const deel = Math.max(0, b.leven / b.max);
    this.scene.time.delayedCall(120, () => {
      if (b.af) {
        if (deel < 0.5) b.echt.setTint(palet.oudPapier.getal);
        else b.echt.clearTint();
      }
    });
    if (b.leven > 0) return false;
    b.af = false;
    b.hout = 0;
    b.leven = b.max;
    this.toonVoortgang(b);
    this.werkMuurVakBij();
    return true;
  }

  // ---------------------------------------------------------------- regels

  /** Zombies verschijnen niet vlak naast een bouwwerk (instellingen.bouwen.verschijnAfstand). */
  verbiedt(x: number, y: number): boolean {
    const afstand = instellingen.bouwen.verschijnAfstand;
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < afstand);
  }

  /** Staat hier (binnen `marge`) een bouwwerk? Daar groeit geen boom terug. */
  bezet(x: number, y: number, marge: number): boolean {
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < marge);
  }

  /** Hoeveel stukken muur (af) er zijn: voor de meting. */
  get murenAf(): number {
    return this.lijst.filter((b) => b.soort === 'muur' && b.af).length;
  }
}
