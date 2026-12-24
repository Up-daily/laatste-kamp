// De stromingskaart (sinds 0.26.0, stap K19): één gezamenlijke routekaart voor alle zombies.
//
// - Een raster over de hele kaart (vakjes van instellingen.stroming.cel). Vanaf het kampvuur rekenen we voor elk
//   vakje uit hoe ver het lopen is (Dijkstra). Een zombie die niet recht naar het vuur kan, stapt steeds naar het
//   buurvakje dat dichter bij het vuur ligt: zo loopt hij om rivier en bergen heen, naar een opening of een poort.
// - Rivier (zonder brug), berg en wat nooit kapotgaat (je eigen tent en woning, de proviandkist, rotsen): daar loopt hij
//   omheen. De andere gebouwen staan sinds 0.54.0 niet meer op deze kaart: over een gebouw dat op zijn weg staat, beslist
//   een zombie zelf (gebouwAanval.ts). Op de kaart van de sluipers staan alle gebouwen: zij lopen eromheen.
//   Muren en dichte poorten kunnen wel, maar zijn duur: hoe meer leven het stuk nog heeft, hoe duurder. Is de weg om de muur heen niet veel verder, dan loopt hij
//   eromheen; anders slaat hij zich door het zwakste of dichtstbijzijnde stuk. Bomen houden niemand tegen.
// - Alleen opnieuw uitrekenen als er iets verandert: een stuk muur af, kapot of weg, een poort erbij of weg, een brug.
//   (Een poort telt altijd als dicht; open gaat hij alleen even voor mensen, en dan glipt een zombie er soms mee door.)
// - Sinds 0.50.0 (extra deel B): een droge gracht is begaanbaar maar duur (zombies klimmen er langzaam doorheen), een
//   kanaal is hard (zoals de rivier: dat zegt het landschap), en een tunnel maakt de berg begaanbaar.
//   Niet elk beeld. Zuinig: één raster voor alle zombies, en per zombie alleen een paar buurvakjes lezen.
// - Verdeeld over een paar beelden (sinds 0.55.0, deel B): er zijn twee bladen. De zombies lezen het ene; verandert er iets,
//   dan rekenen we op het andere de nieuwe kaart uit, elk beeld een vast aantal vakjes. Pas als die af is, wisselen we de
//   bladen om. In die korte tijd lopen de zombies gewoon door op hun oude route. Eerst gebeurde alles in één beeld: dat was
//   op een telefoon een hapering als er een muur kapotging. (Een vast aantal vakjes en geen tijd: zo gaat het op elk
//   toestel gelijk op.)
// - Puur rekenwerk, zonder Phaser (WERKAFSPRAKEN punt 10): later kan dit op een server draaien.

import { instellingen, kaartMaat } from '../config/instellingen';
import { LandRaster, type LandBron } from './landraster';

interface Punt {
  x: number;
  y: number;
}

/** Een stuk muur zoals de stromingskaart het ziet. */
export interface StroomMuur {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Is het stuk af (een tekening houdt niemand tegen)? */
  af: boolean;
  leven: number;
  /** Een poort (sinds 0.26.4 voor zombies altijd dicht: open staat hij alleen even, voor mensen). */
  poort?: { open: boolean };
}

/** De gebouwen waar zombies op deze kaart omheen lopen (voor gewone zombies sinds 0.54.0 alleen wat nooit kapotgaat). */
export interface StroomGebouwen {
  /**
   * Alle vakjes onder een vast gebouw: roep `markeer(vx, vy)` aan voor elk vakje (van `cel` groot) waarvan het
   * midden in een vast gebouw ligt. Per gebouw alleen de vakjes rond dat gebouw (zuinig).
   */
  vakken(cel: number, markeer: (vx: number, vy: number) => void): void;
  /** Een getal dat verandert als er een gebouw bij komt, weggaat of verschuift (goedkoop, elk beeld gevraagd). */
  kenmerk(): number;
}

/**
 * Extra kosten op sommige vakjes (sinds 0.34.0): voor de route van sluipers kost een vakje in het zicht van een
 * uitkijktoren meer. Zo'n vakje blijft gewoon begaanbaar; alleen de route gaat er liever omheen.
 */
export interface StroomExtra {
  /** Roep `markeer(vx, vy, kost)` aan voor elk vakje met extra kosten (in tienden van een vakje, zoals de afstand). */
  vakken(cel: number, markeer: (vx: number, vy: number, kost: number) => void): void;
  /** Een getal dat verandert als de extra kosten veranderen (goedkoop, elk beeld gevraagd). */
  kenmerk(): number;
}

/**
 * Trage vakjes (sinds 0.50.0): een droge gracht. Begaanbaar, maar duur (zoals een muur kost het extra; er wordt niet op
 * geslagen). Ook een zombie die recht naar het vuur zou kunnen, volgt dan de routekaart (eromheen als dat korter is).
 */
export interface StroomTraag {
  /** Roep `markeer(vx, vy, kost)` aan voor elk trage vakje (de extra kosten in tienden van een vakje). */
  vakken(cel: number, markeer: (vx: number, vy: number, kost: number) => void): void;
  /** Een getal dat verandert als de trage vakjes veranderen (goedkoop, elk beeld gevraagd). */
  kenmerk(): number;
}

const ONBEREIKBAAR = 0xffffffff;
/** Buren: rechts, links, onder, boven, en schuin. */
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];
/** Zoveel is er hooguit te kiezen in de hoop bij het aflopen (de rand van het stuk dat al bekeken is; ruim genomen). */
const HOOP_KEER = 2;

/** Eén uitgerekende kaart. */
class Blad {
  /** Per vakje: de afstand tot het vuur (in tienden van een vakje), of ONBEREIKBAAR. */
  readonly afstand: Uint32Array;
  /** Per vakje: 0 = vrij, 1 = hard (rivier, berg), anders 2 + de extra kosten van een muur. */
  readonly kost: Uint16Array;
  /** Per vakje: 1 als het vlak naast een muur, rivier of berg ligt (een beetje duurder: zo houden ze wat afstand en schuren ze er niet langs). */
  readonly naast: Uint8Array;
  /** Heeft minstens één vakje extra kosten? */
  extraKosten = false;

  constructor(vakjes: number) {
    this.afstand = new Uint32Array(vakjes).fill(ONBEREIKBAAR);
    this.kost = new Uint16Array(vakjes);
    this.naast = new Uint8Array(vakjes);
  }
}

export class Stroming {
  readonly cel = instellingen.stroming.cel;
  readonly breed = Math.ceil(kaartMaat.breedte / this.cel);
  readonly hoog = Math.ceil(kaartMaat.hoogte / this.cel);
  /** De kaart die de zombies nu lezen, en het blad waar de volgende op wordt uitgerekend. */
  private blad = new Blad(this.breed * this.hoog);
  private nieuw = new Blad(this.breed * this.hoog);
  /** Het landschap op het raster (1 = hard), en de vrije vakjes vlak naast iets hards. Alleen anders na een brug, kanaal of tunnel. */
  private readonly land: LandRaster;
  private readonly naastLand = new Uint8Array(this.breed * this.hoog);
  private landBekend = false;
  // Een eenvoudige hoop (binary heap) voor Dijkstra, één keer gemaakt.
  private readonly hoop = new Int32Array(this.breed * this.hoog * HOOP_KEER);
  private readonly hoopKost = new Uint32Array(this.breed * this.hoog * HOOP_KEER);
  /** Zoveel vakjes staan er nu in de hoop, en het vierkant rond het vuur waarbinnen we rekenen (in vakjes). */
  private grootte = 0;
  private readonly rand = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Er veranderde iets sinds de laatste keer dat we begonnen te rekenen; iemand gebruikt de kaart; en we zijn aan het rekenen. */
  private vuil = true;
  private gevraagd = false;
  private bezig = false;
  /** Hoe lang het laatste uitrekenen duurde, alle stukjes samen, en het langste stukje (voor het verslag). */
  rekenMs = 0;
  langsteMs = 0;
  private tijd = 0;
  private langste = 0;
  /** Hoe vaak er een nieuwe kaart kwam. */
  keer = 0;
  /** De vakjes die bij dit uitrekenen iets anders zijn dan het land (een gebouw, muur of gracht). */
  private readonly gezet: number[] = [];

  /** Per vakje de extra kosten (sinds 0.34.0; zonder `extra` overal 0, zodat het uitrekenen niets hoeft te vragen). */
  private readonly extraKost: Uint16Array;

  constructor(
    private readonly doel: Punt,
    land: LandBron,
    private readonly muren: () => Iterable<StroomMuur>,
    private readonly gebouwen?: StroomGebouwen,
    private readonly extra?: StroomExtra,
    private readonly traag?: StroomTraag,
  ) {
    this.extraKost = new Uint16Array(this.breed * this.hoog);
    this.land = new LandRaster(land, this.cel, this.breed, this.hoog);
  }

  /** Heeft (na het laatste uitrekenen) minstens één vakje extra kosten? */
  get extraKosten(): boolean {
    return this.blad.extraKosten;
  }

  private gebouwKenmerk = NaN;
  private extraKenmerk = NaN;
  private traagKenmerk = NaN;

  /** Elk beeld: is er een gebouw bij gekomen of weggegaan (of veranderden de extra kosten)? Dan moet de kaart opnieuw. */
  kijkGebouwen(): void {
    if (this.traag) {
      const k = this.traag.kenmerk();
      if (k !== this.traagKenmerk) {
        this.traagKenmerk = k;
        this.vuil = true;
      }
    }
    if (this.extra) {
      const e = this.extra.kenmerk();
      if (e !== this.extraKenmerk) {
        this.extraKenmerk = e;
        this.vuil = true;
      }
    }
    if (!this.gebouwen) return;
    const k = this.gebouwen.kenmerk();
    if (k !== this.gebouwKenmerk) {
      this.gebouwKenmerk = k;
      this.vuil = true;
    }
  }

  /** Er veranderde iets (muur, poort, brug): zodra iemand de kaart gebruikt, opnieuw uitrekenen. */
  veranderd(): void {
    this.vuil = true;
  }

  /** Iemand gebruikt deze kaart: is hij verouderd, dan rekenen we een nieuwe uit (zie reken). */
  nodig(): void {
    this.gevraagd = true;
  }

  /**
   * Elk beeld: een stukje verder rekenen aan de nieuwe kaart, hooguit `werk` vakjes. Alleen als er iets veranderde en
   * iemand de kaart gebruikt (overdag, zonder zombies, kost het dus niets). Geeft terug hoeveel werk er over is.
   */
  reken(werk: number): number {
    if (werk <= 0) return 0;
    if (!this.bezig) {
      if (!this.vuil || !this.gevraagd) return werk;
      // Het raster klaarzetten is genoeg voor één beeld.
      this.begin();
      return 0;
    }
    return this.loopAf(werk);
  }

  /** Meteen helemaal bijwerken, als er iets veranderde (de eerste keer, en in tests). */
  werkBij(): void {
    while (this.bezig || this.vuil) {
      if (!this.bezig) this.begin();
      this.loopAf(Infinity);
    }
  }

  /** Is de kaart die de zombies nu lezen helemaal bij? */
  get isBij(): boolean {
    return !this.vuil && !this.bezig;
  }

  /** De kaart om te lezen. De allereerste keer is er nog niets: dan meteen alles (tenzij we er al mee bezig zijn). */
  private lees(): Blad {
    this.gevraagd = true;
    if (this.keer === 0 && !this.bezig) this.werkBij();
    return this.blad;
  }

  /** De afstand (in beeldpunten, ongeveer) van (x, y) tot het vuur over de kaart, of Infinity als hij er niet kan komen. */
  afstandBij(x: number, y: number): number {
    if (this.keer === 0) this.werkBij();
    const a = this.lees().afstand[this.vak(x, y)];
    return a === ONBEREIKBAAR ? Infinity : (a / 10) * this.cel;
  }

  /**
   * Waar moet een zombie op (x, y) heen om bij het vuur te komen? Een punt een paar vakjes verder langs de route
   * (zo loopt hij vloeiend en niet van vakje naar vakje), in `uit`. Geeft false als hij al bij het vuur is of er
   * niet kan komen (dan loopt hij gewoon recht).
   */
  volgende(x: number, y: number, uit: Punt): boolean {
    const { afstand, kost } = this.lees();
    let i = this.vak(x, y);
    if (afstand[i] === ONBEREIKBAAR || afstand[i] === 0) return false;
    const vooruit = instellingen.stroming.vooruit;
    const pad = this.pad;
    pad.length = 0;
    pad.push(i);
    let mik = -1;
    for (let stap = 0; stap < vooruit; stap++) {
      const j = this.besteBuur(i);
      if (j < 0) break;
      i = j;
      pad.push(i);
      // Verder vooruit mikken mag alleen als de rechte lijn erheen niet langs een muur of berg schuurt (anders
      // snijdt hij de hoek af en blijft hij aan het uiteinde van een muur haken). Het eerste vakje mag altijd.
      if (mik >= 0 && !this.vrijeLijn(x, y, i)) break;
      mik = i;
      // Bij een muur niet verder kijken: daar moet hij eerst doorheen (dan slaat hij erop).
      if (kost[i] >= 2) break;
    }
    if (mik < 0) return false;
    uit.x = ((mik % this.breed) + 0.5) * this.cel;
    uit.y = (Math.floor(mik / this.breed) + 0.5) * this.cel;
    return true;
  }

  /**
   * Kan iemand recht van a naar b lopen zonder tegen een muur, rivier of berg aan te komen (of erlangs te schuren)?
   * Op het raster: de lijn mag niet door een vakje dat niet vrij is of vlak naast iets ligt. Het vakje van a telt niet.
   */
  rechtVrij(ax: number, ay: number, bx: number, by: number): boolean {
    const { kost, naast } = this.lees();
    const eigen = this.vak(ax, ay);
    const lengte = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(lengte / (this.cel / 2));
    for (let s = 1; s <= n; s++) {
      const v = this.vak(ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n);
      if (v === eigen) continue;
      if (kost[v] !== 0 || naast[v] !== 0) return false;
    }
    return true;
  }

  /** De vakjes van de route die volgende() net afliep (hergebruikt). */
  private readonly pad: number[] = [];

  /** Loopt de lijn van (x, y) naar het midden van vakje i alleen over vakjes van de route of vrije vakjes die niet langs een muur liggen? */
  private vrijeLijn(x: number, y: number, i: number): boolean {
    const { cel, breed } = this;
    const { kost, naast } = this.blad;
    const ex = ((i % breed) + 0.5) * cel;
    const ey = (Math.floor(i / breed) + 0.5) * cel;
    const lengte = Math.hypot(ex - x, ey - y);
    const n = Math.ceil(lengte / (cel / 3));
    for (let s = 1; s < n; s++) {
      const v = this.vak(x + ((ex - x) * s) / n, y + ((ey - y) * s) / n);
      if (this.pad.includes(v)) continue;
      if (kost[v] !== 0 || naast[v] !== 0) return false;
    }
    return true;
  }

  /** Het nummer van het vakje op (x, y): samen met `keer` bepaalt dat de route. */
  vakVan(x: number, y: number): number {
    return this.vak(x, y);
  }

  private vak(x: number, y: number): number {
    const vx = Math.min(this.breed - 1, Math.max(0, Math.floor(x / this.cel)));
    const vy = Math.min(this.hoog - 1, Math.max(0, Math.floor(y / this.cel)));
    return vy * this.breed + vx;
  }

  /** Het buurvakje met de kleinste afstand tot het vuur (kleiner dan dit vakje), of -1. */
  private besteBuur(i: number): number {
    const { breed, hoog } = this;
    const { afstand, kost } = this.blad;
    const x = i % breed;
    const y = (i - x) / breed;
    let beste = -1;
    let besteA = afstand[i];
    for (let r = 0; r < 8; r++) {
      const nx = x + DX[r];
      const ny = y + DY[r];
      if (nx < 0 || ny < 0 || nx >= breed || ny >= hoog) continue;
      if (r >= 4 && !schuinMag(kost, breed, x, y, nx, ny)) continue;
      const j = ny * breed + nx;
      if (afstand[j] < besteA) {
        besteA = afstand[j];
        beste = j;
      }
    }
    return beste;
  }

  /** Beginnen aan een nieuwe kaart: het raster vullen met hoe het nu is, en klaarstaan bij het vuur. */
  private begin(): void {
    const begin = performance.now();
    this.vuil = false;
    this.gevraagd = false;
    this.bezig = true;
    this.vulKosten();
    const { breed, hoog, rand } = this;
    const { afstand } = this.nieuw;
    afstand.fill(ONBEREIKBAAR);
    const start = this.vak(this.doel.x, this.doel.y);
    afstand[start] = 0;
    // Alleen in een vierkant rond het vuur (sinds 0.46.0: de kaart is veel groter, en zombies verschijnen niet zo ver
    // weg). Wie daarbuiten staat, loopt recht op het vuur af tot hij erin komt.
    const v = Math.ceil(instellingen.stroming.venster / this.cel);
    const sx = start % breed;
    const sy = (start - sx) / breed;
    rand.x0 = Math.max(0, sx - v);
    rand.y0 = Math.max(0, sy - v);
    rand.x1 = Math.min(breed - 1, sx + v);
    rand.y1 = Math.min(hoog - 1, sy + v);
    this.hoop[0] = start;
    this.hoopKost[0] = 0;
    this.grootte = 1;
    this.tijd = this.langste = performance.now() - begin;
  }

  /**
   * Vanaf het vuur verder aflopen (Dijkstra), hooguit `werk` vakjes. Is alles bekeken, dan lezen de zombies voortaan de
   * nieuwe kaart. Geeft terug hoeveel werk er over is.
   */
  private loopAf(werk: number): number {
    const begin = performance.now();
    const { breed, hoop, hoopKost, extraKost } = this;
    const { afstand, kost, naast } = this.nieuw;
    const { x0, y0, x1, y1 } = this.rand;
    const { randKost } = instellingen.stroming;
    let grootte = this.grootte;
    const duw = (i: number, k: number) => {
      let p = grootte++;
      while (p > 0) {
        const ouder = (p - 1) >> 1;
        if (hoopKost[ouder] <= k) break;
        hoop[p] = hoop[ouder];
        hoopKost[p] = hoopKost[ouder];
        p = ouder;
      }
      hoop[p] = i;
      hoopKost[p] = k;
    };
    while (grootte > 0 && werk > 0) {
      werk--;
      const i = hoop[0];
      const k = hoopKost[0];
      // De kleinste eraf halen.
      grootte--;
      if (grootte > 0) {
        const li = hoop[grootte];
        const lk = hoopKost[grootte];
        let p = 0;
        for (;;) {
          let c = p * 2 + 1;
          if (c >= grootte) break;
          if (c + 1 < grootte && hoopKost[c + 1] < hoopKost[c]) c++;
          if (hoopKost[c] >= lk) break;
          hoop[p] = hoop[c];
          hoopKost[p] = hoopKost[c];
          p = c;
        }
        hoop[p] = li;
        hoopKost[p] = lk;
      }
      if (k > afstand[i]) continue;
      const x = i % breed;
      const y = (i - x) / breed;
      for (let r = 0; r < 8; r++) {
        const nx = x + DX[r];
        const ny = y + DY[r];
        if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
        const j = ny * breed + nx;
        const kj = kost[j];
        if (kj === 1) continue;
        if (r >= 4 && !schuinMag(kost, breed, x, y, nx, ny)) continue;
        const nieuw = k + (r >= 4 ? 14 : 10) + (kj >= 2 ? kj - 2 : 0) + naast[j] * randKost + extraKost[j];
        if (nieuw < afstand[j] && grootte < hoop.length) {
          afstand[j] = nieuw;
          duw(j, nieuw);
        }
      }
    }
    this.grootte = grootte;
    const duur = performance.now() - begin;
    this.tijd += duur;
    this.langste = Math.max(this.langste, duur);
    if (grootte === 0) {
      // Klaar: de bladen omwisselen.
      const oud = this.blad;
      this.blad = this.nieuw;
      this.nieuw = oud;
      this.bezig = false;
      this.keer++;
      this.rekenMs = this.tijd;
      this.langsteMs = this.langste;
    }
    return werk;
  }

  /** De acht vakjes rond vakje i (binnen de kaart) die nog vrij zijn, liggen vlak naast iets. */
  private markeerNaast(kost: Uint8Array | Uint16Array, naast: Uint8Array, i: number): void {
    const { breed, hoog } = this;
    const x = i % breed;
    const y = (i - x) / breed;
    for (let r = 0; r < 8; r++) {
      const nx = x + DX[r];
      const ny = y + DY[r];
      if (nx < 0 || ny < 0 || nx >= breed || ny >= hoog) continue;
      const j = ny * breed + nx;
      if (kost[j] === 0) naast[j] = 1;
    }
  }

  /** Per vakje: vrij, hard (rivier, berg) of muur (met kosten naar het leven van het stuk). */
  private vulKosten(): void {
    const { cel, breed, hoog, naastLand, gezet } = this;
    const { kost, naast } = this.nieuw;
    const { hard } = this.land;
    if (this.land.bij().length > 0 || !this.landBekend) {
      // De vrije vakjes langs rivier en berg.
      this.landBekend = true;
      naastLand.fill(0);
      for (let i = 0; i < hard.length; i++) if (hard[i] !== 0) this.markeerNaast(hard, naastLand, i);
    }
    kost.set(hard);
    gezet.length = 0;
    this.gebouwen?.vakken(cel, (vx, vy) => {
      if (vx < 0 || vy < 0 || vx >= breed || vy >= hoog) return;
      const i = vy * breed + vx;
      if (kost[i] === 0) gezet.push(i);
      kost[i] = 1;
    });
    const { muurKost, muurPerLeven } = instellingen.stroming;
    const r = instellingen.muur.dikte / 2 + cel * 0.5;
    for (const b of this.muren()) {
      // Een poort telt altijd als dicht (sinds 0.26.4: hij gaat alleen even open voor de held en overlevenden).
      if (!b.af) continue;
      const extra = Math.min(65535, 2 + Math.round(muurKost + Math.max(0, b.leven) * muurPerLeven));
      const x0 = Math.max(0, Math.floor((Math.min(b.ax, b.bx) - r) / cel));
      const x1 = Math.min(breed - 1, Math.floor((Math.max(b.ax, b.bx) + r) / cel));
      const y0 = Math.max(0, Math.floor((Math.min(b.ay, b.by) - r) / cel));
      const y1 = Math.min(hoog - 1, Math.floor((Math.max(b.ay, b.by) + r) / cel));
      const lx = b.bx - b.ax;
      const ly = b.by - b.ay;
      const l2 = lx * lx + ly * ly || 1;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * breed + x;
          if (kost[i] === 1) continue;
          const px = (x + 0.5) * cel;
          const py = (y + 0.5) * cel;
          const t = Math.min(1, Math.max(0, ((px - b.ax) * lx + (py - b.ay) * ly) / l2));
          const ex = px - (b.ax + lx * t);
          const ey = py - (b.ay + ly * t);
          if (ex * ex + ey * ey > r * r) continue;
          // Liggen twee stukken over elkaar (een knooppunt), dan telt het zwakste: daar slaat een zombie ook op.
          if (kost[i] === 0) gezet.push(i);
          if (kost[i] === 0 || extra < kost[i]) kost[i] = extra;
        }
      }
    }
    // Trage vakjes (sinds 0.50.0): een droge gracht. Waar ook een muur ligt, telt de muur.
    this.traag?.vakken(cel, (vx, vy, k) => {
      if (vx < 0 || vy < 0 || vx >= breed || vy >= hoog || k <= 0) return;
      const i = vy * breed + vx;
      if (kost[i] !== 0) return;
      gezet.push(i);
      kost[i] = Math.min(65535, 2 + Math.round(k));
    });
    // Extra kosten (sinds 0.34.0): alleen voor de route van sluipers.
    const extraKost = this.extraKost;
    if (this.extra) {
      extraKost.fill(0);
      let erZijn = false;
      this.extra.vakken(cel, (vx, vy, k) => {
        if (vx < 0 || vy < 0 || vx >= breed || vy >= hoog || k <= 0) return;
        const i = vy * breed + vx;
        if (k > extraKost[i]) extraKost[i] = Math.min(65535, k);
        erZijn = true;
      });
      this.nieuw.extraKosten = erZijn;
    }
    // De rand: vrije vakjes naast iets dat niet vrij is. Langs het land wisten we al; erbij komt alleen wat we net zetten.
    naast.set(naastLand);
    for (const i of gezet) {
      naast[i] = 0;
      this.markeerNaast(kost, naast, i);
    }
  }
}

/** Schuin mag alleen als beide vakjes ernaast vrij zijn (niet langs de hoek van een berg of tussen twee muurvakjes door). */
function schuinMag(kost: Uint16Array, breed: number, x: number, y: number, nx: number, ny: number): boolean {
  return kost[y * breed + nx] === 0 && kost[ny * breed + x] === 0;
}
