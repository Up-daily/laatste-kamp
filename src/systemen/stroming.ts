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
// - Puur rekenwerk, zonder Phaser (WERKAFSPRAKEN punt 10): later kan dit op een server draaien.

import { instellingen, kaartMaat } from '../config/instellingen';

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

/** Wat de stromingskaart van het landschap wil weten. */
export interface StroomLand {
  hard(x: number, y: number): boolean;
  /** Gaat omhoog als het landschap verandert (een brug). */
  readonly versie: number;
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

export class Stroming {
  readonly cel = instellingen.stroming.cel;
  readonly breed = Math.ceil(kaartMaat.breedte / this.cel);
  readonly hoog = Math.ceil(kaartMaat.hoogte / this.cel);
  /** Per vakje: de afstand tot het vuur (in tienden van een vakje), of ONBEREIKBAAR. */
  private readonly afstand = new Uint32Array(this.breed * this.hoog);
  /** Per vakje: 0 = vrij, 1 = hard (rivier, berg), anders 2 + de extra kosten van een muur. */
  private readonly kost = new Uint32Array(this.breed * this.hoog);
  /** Per vakje: 1 als het vlak naast een muur, rivier of berg ligt (een beetje duurder: zo houden ze wat afstand en schuren ze er niet langs). */
  private readonly naast = new Uint8Array(this.breed * this.hoog);
  /** Het landschap op het raster (1 = hard), alleen opnieuw als het landschap verandert (een brug). */
  private readonly landRaster = new Uint8Array(this.breed * this.hoog);
  private landVersie = -1;
  // Een eenvoudige hoop (binary heap) voor Dijkstra, één keer gemaakt.
  private readonly hoop = new Int32Array(this.breed * this.hoog * 4);
  private readonly hoopKost = new Uint32Array(this.breed * this.hoog * 4);
  private vuil = true;
  /** Hoe lang het laatste uitrekenen duurde (voor het verslag en de meter). */
  rekenMs = 0;
  /** Hoe vaak er is uitgerekend (voor de tests). */
  keer = 0;

  /** Per vakje de extra kosten (sinds 0.34.0; zonder `extra` overal 0, zodat het uitrekenen niets hoeft te vragen). */
  private readonly extraKost: Uint16Array;
  /** Heeft (na het laatste uitrekenen) minstens één vakje extra kosten? */
  extraKosten = false;

  constructor(
    private readonly doel: Punt,
    private readonly land: StroomLand,
    private readonly muren: () => Iterable<StroomMuur>,
    private readonly gebouwen?: StroomGebouwen,
    private readonly extra?: StroomExtra,
    private readonly traag?: StroomTraag,
  ) {
    this.extraKost = new Uint16Array(this.breed * this.hoog);
  }

  private gebouwKenmerk = NaN;
  private extraKenmerk = NaN;
  private traagKenmerk = NaN;

  /** Elk beeld: is er een gebouw bij gekomen of weggegaan (of veranderden de extra kosten)? Dan bij de volgende vraag opnieuw uitrekenen. */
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

  /** Er veranderde iets (muur, poort, brug): bij de volgende vraag opnieuw uitrekenen. */
  veranderd(): void {
    this.vuil = true;
  }

  /** Alleen als er iets veranderde: opnieuw uitrekenen. */
  werkBij(): void {
    if (this.vuil) this.bereken();
  }

  /** De afstand (in beeldpunten, ongeveer) van (x, y) tot het vuur over de kaart, of Infinity als hij er niet kan komen. */
  afstandBij(x: number, y: number): number {
    this.werkBij();
    const a = this.afstand[this.vak(x, y)];
    return a === ONBEREIKBAAR ? Infinity : (a / 10) * this.cel;
  }

  /**
   * Waar moet een zombie op (x, y) heen om bij het vuur te komen? Een punt een paar vakjes verder langs de route
   * (zo loopt hij vloeiend en niet van vakje naar vakje), in `uit`. Geeft false als hij al bij het vuur is of er
   * niet kan komen (dan loopt hij gewoon recht).
   */
  volgende(x: number, y: number, uit: Punt): boolean {
    this.werkBij();
    let i = this.vak(x, y);
    if (this.afstand[i] === ONBEREIKBAAR || this.afstand[i] === 0) return false;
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
      if (this.kost[i] >= 2) break;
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
    this.werkBij();
    const eigen = this.vak(ax, ay);
    const lengte = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(lengte / (this.cel / 2));
    for (let s = 1; s <= n; s++) {
      const v = this.vak(ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n);
      if (v === eigen) continue;
      if (this.kost[v] !== 0 || this.naast[v] !== 0) return false;
    }
    return true;
  }

  /** De vakjes van de route die volgende() net afliep (hergebruikt). */
  private readonly pad: number[] = [];

  /** Loopt de lijn van (x, y) naar het midden van vakje i alleen over vakjes van de route of vrije vakjes die niet langs een muur liggen? */
  private vrijeLijn(x: number, y: number, i: number): boolean {
    const { cel, breed } = this;
    const ex = ((i % breed) + 0.5) * cel;
    const ey = (Math.floor(i / breed) + 0.5) * cel;
    const lengte = Math.hypot(ex - x, ey - y);
    const n = Math.ceil(lengte / (cel / 3));
    for (let s = 1; s < n; s++) {
      const v = this.vak(x + ((ex - x) * s) / n, y + ((ey - y) * s) / n);
      if (this.pad.includes(v)) continue;
      if (this.kost[v] !== 0 || this.naast[v] !== 0) return false;
    }
    return true;
  }

  /** Het nummer van het vakje op (x, y), en hoe vaak de kaart al is uitgerekend: samen bepalen ze de route. */
  vakVan(x: number, y: number): number {
    return this.vak(x, y) + this.keer * this.breed * this.hoog;
  }

  private vak(x: number, y: number): number {
    const vx = Math.min(this.breed - 1, Math.max(0, Math.floor(x / this.cel)));
    const vy = Math.min(this.hoog - 1, Math.max(0, Math.floor(y / this.cel)));
    return vy * this.breed + vx;
  }

  /** Het buurvakje met de kleinste afstand tot het vuur (kleiner dan dit vakje), of -1. */
  private besteBuur(i: number): number {
    const { breed, hoog, afstand } = this;
    const x = i % breed;
    const y = (i - x) / breed;
    let beste = -1;
    let besteA = afstand[i];
    for (let r = 0; r < 8; r++) {
      const nx = x + DX[r];
      const ny = y + DY[r];
      if (nx < 0 || ny < 0 || nx >= breed || ny >= hoog) continue;
      if (r >= 4 && !this.schuinMag(x, y, nx, ny)) continue;
      const j = ny * breed + nx;
      if (afstand[j] < besteA) {
        besteA = afstand[j];
        beste = j;
      }
    }
    return beste;
  }

  /** Schuin mag alleen als beide vakjes ernaast vrij zijn (niet langs de hoek van een berg of tussen twee muurvakjes door). */
  private schuinMag(x: number, y: number, nx: number, ny: number): boolean {
    return this.kost[y * this.breed + nx] === 0 && this.kost[ny * this.breed + x] === 0;
  }

  /** Het raster vullen en vanaf het vuur alles aflopen (Dijkstra). */
  private bereken(): void {
    const begin = performance.now();
    this.vuil = false;
    this.keer++;
    this.vulKosten();
    const { breed, hoog, afstand, kost, hoop, hoopKost, extraKost } = this;
    afstand.fill(ONBEREIKBAAR);
    const start = this.vak(this.doel.x, this.doel.y);
    afstand[start] = 0;
    // Alleen in een vierkant rond het vuur (sinds 0.46.0: de kaart is veel groter, en zombies verschijnen niet zo ver
    // weg). Wie daarbuiten staat, loopt recht op het vuur af tot hij erin komt.
    const v = Math.ceil(instellingen.stroming.venster / this.cel);
    const sx = start % breed;
    const sy = (start - sx) / breed;
    const x0 = Math.max(0, sx - v);
    const y0 = Math.max(0, sy - v);
    const x1 = Math.min(breed - 1, sx + v);
    const y1 = Math.min(hoog - 1, sy + v);
    let grootte = 0;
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
    duw(start, 0);
    while (grootte > 0) {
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
        if (r >= 4 && !this.schuinMag(x, y, nx, ny)) continue;
        const nieuw = k + (r >= 4 ? 14 : 10) + (kj >= 2 ? kj - 2 : 0) + this.naast[j] * instellingen.stroming.randKost + extraKost[j];
        if (nieuw < afstand[j] && grootte < hoop.length) {
          afstand[j] = nieuw;
          duw(j, nieuw);
        }
      }
    }
    this.rekenMs = performance.now() - begin;
  }

  /** Per vakje: vrij, hard (rivier, berg) of muur (met kosten naar het leven van het stuk). */
  private vulKosten(): void {
    const { cel, breed, hoog, kost, landRaster } = this;
    if (this.landVersie !== this.land.versie) {
      this.landVersie = this.land.versie;
      for (let vy = 0; vy < hoog; vy++) {
        for (let vx = 0; vx < breed; vx++) landRaster[vy * breed + vx] = this.land.hard((vx + 0.5) * cel, (vy + 0.5) * cel) ? 1 : 0;
      }
    }
    kost.set(landRaster);
    this.gebouwen?.vakken(cel, (vx, vy) => {
      if (vx >= 0 && vy >= 0 && vx < breed && vy < hoog) kost[vy * breed + vx] = 1;
    });
    const { muurKost, muurPerLeven } = instellingen.stroming;
    const r = instellingen.muur.dikte / 2 + cel * 0.5;
    for (const b of this.muren()) {
      // Een poort telt altijd als dicht (sinds 0.26.4: hij gaat alleen even open voor de held en overlevenden).
      if (!b.af) continue;
      const extra = 2 + Math.round(muurKost + Math.max(0, b.leven) * muurPerLeven);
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
          if (kost[i] === 0 || extra < kost[i]) kost[i] = extra;
        }
      }
    }
    // Trage vakjes (sinds 0.50.0): een droge gracht. Waar ook een muur ligt, telt de muur.
    this.traag?.vakken(cel, (vx, vy, k) => {
      if (vx < 0 || vy < 0 || vx >= breed || vy >= hoog || k <= 0) return;
      const i = vy * breed + vx;
      if (kost[i] === 0) kost[i] = 2 + Math.round(k);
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
      this.extraKosten = erZijn;
    }
    // De rand: vrije vakjes naast iets dat niet vrij is.
    const { naast } = this;
    naast.fill(0);
    for (let y = 0; y < hoog; y++) {
      for (let x = 0; x < breed; x++) {
        const i = y * breed + x;
        if (kost[i] !== 0) continue;
        for (let r = 0; r < 8; r++) {
          const nx = x + DX[r];
          const ny = y + DY[r];
          if (nx < 0 || ny < 0 || nx >= breed || ny >= hoog || kost[ny * breed + nx] === 0) continue;
          naast[i] = 1;
          break;
        }
      }
    }
  }
}
