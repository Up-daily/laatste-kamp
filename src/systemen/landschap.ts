// ============================================================================
//  HET LANDSCHAP (sinds 0.26.0, stap K18): rivier, bergen, heuvels en rotsen.
//  Gewone spelregels zonder Phaser (WERKAFSPRAKEN punt 10): een raster van vakjes uit src/config/kaart.ts.
//  - Rivier en berg zijn hard: niemand loopt erdoor (een brug maakt de rivier daar begaanbaar).
//  - Kogels gaan over de rivier, niet door een berg. Zicht gaat niet door een berg.
//  - Heuvel: iedereen loopt eroverheen; van bovenaf schiet je verder (verborgen regel).
//  - Zombies verschijnen niet in, vlak naast of achter onbereikbare plekken.
// ============================================================================

import { instellingen } from '../config/instellingen';
import { kaartRaster } from '../config/kaart';
import type { VerschijnVerbod } from './Kamp';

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
  /** Per vakje: GRAS, RIVIER, BERG of HEUVEL. */
  readonly soort: Uint8Array;
  /** De vakjes met een rots (midden van het vakje), voor steen (K20). */
  readonly rotsVakjes: Punt[] = [];
  /** Verandert als de kaart verandert. */
  readonly sleutel: string;
  /** Vakjes rivier waar een brug overheen ligt (begaanbaar voor routes en het aflopen). */
  readonly brugVak: Uint8Array;
  /** Vanaf het vuur te bereiken over land (en bruggen), zonder te letten op muren. */
  private readonly bereikt: Uint8Array;
  private readonly rij: Int32Array;
  private bruggen: readonly BrugVlak[] = [];
  /** Waar het vuur staat (beginpunt voor "bereikbaar"). */
  private readonly midden: Punt;

  constructor(regels: readonly string[] = kaartRaster) {
    const { vakjesBreed, vakjesHoog, vakjeGrootte } = instellingen.kaart;
    this.breed = vakjesBreed;
    this.hoog = vakjesHoog;
    this.vak = vakjeGrootte;
    this.midden = { x: (vakjesBreed * vakjeGrootte) / 2, y: (vakjesHoog * vakjeGrootte) / 2 };
    const n = this.breed * this.hoog;
    this.soort = new Uint8Array(n);
    this.brugVak = new Uint8Array(n);
    this.bereikt = new Uint8Array(n);
    this.rij = new Int32Array(n);
    for (let y = 0; y < this.hoog; y++) {
      const regel = regels[y] ?? '';
      for (let x = 0; x < this.breed; x++) {
        const letter = regel[x];
        const i = y * this.breed + x;
        this.soort[i] = letter === '~' ? RIVIER : letter === '^' ? BERG : letter === 'h' ? HEUVEL : GRAS;
        if (letter === 'R') this.rotsVakjes.push({ x: (x + 0.5) * this.vak, y: (y + 0.5) * this.vak });
      }
    }
    this.sleutel = hashVan(regels);
    this.vulBereikbaar();
  }

  // ---------------------------------------------------------------- per vakje

  /** De soort van vakje (vx, vy); buiten de kaart: gras. */
  vakSoort(vx: number, vy: number): number {
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return GRAS;
    return this.soort[vy * this.breed + vx];
  }

  /** De soort grond op (x, y) in de wereld. */
  op(x: number, y: number): number {
    return this.vakSoort(Math.floor(x / this.vak), Math.floor(y / this.vak));
  }

  /** Is vakje (vx, vy) hard: berg, of rivier zonder brug? (Voor routes en het aflopen.) */
  vakHard(vx: number, vy: number): boolean {
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return false;
    const i = vy * this.breed + vx;
    const s = this.soort[i];
    return s === BERG || (s === RIVIER && this.brugVak[i] === 0);
  }

  /** Kan niemand op (x, y) staan? Berg, of water zonder brug op die plek. */
  hard(x: number, y: number): boolean {
    const s = this.op(x, y);
    if (s === BERG) return true;
    return s === RIVIER && !this.opBrug(x, y);
  }

  /** Gaat omhoog als er iets aan de bruggen verandert (dan moet wie het landschap onthoudt, opnieuw kijken). */
  versie = 0;

  heuvel(x: number, y: number): boolean {
    return this.op(x, y) === HEUVEL;
  }

  /** Verborgen regel: vanaf een heuvel reik je verder (de held, een bewaker, later een toren). */
  bereikFactor(x: number, y: number): number {
    return this.heuvel(x, y) ? instellingen.landschap.heuvelBereik : 1;
  }

  // ---------------------------------------------------------------- bruggen

  /** De bruggen die af zijn (Bouwwerken meldt ze na elke verandering). */
  zetBruggen(bruggen: readonly BrugVlak[]): void {
    this.versie++;
    this.bruggen = bruggen.slice();
    this.brugVak.fill(0);
    for (const b of this.bruggen) {
      const r = b.halfLang + b.halfBreed;
      const x0 = Math.max(0, Math.floor((b.cx - r) / this.vak));
      const x1 = Math.min(this.breed - 1, Math.floor((b.cx + r) / this.vak));
      const y0 = Math.max(0, Math.floor((b.cy - r) / this.vak));
      const y1 = Math.min(this.hoog - 1, Math.floor((b.cy + r) / this.vak));
      for (let vy = y0; vy <= y1; vy++) {
        for (let vx = x0; vx <= x1; vx++) {
          const i = vy * this.breed + vx;
          if (this.soort[i] !== RIVIER) continue;
          // Ligt het midden van het vakje op de brug (met een beetje speling)?
          if (this.inBrug(b, (vx + 0.5) * this.vak, (vy + 0.5) * this.vak, this.vak * 0.25)) this.brugVak[i] = 1;
        }
      }
    }
    this.vulBereikbaar();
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

  /** De brug waar p (bijna) op staat, of null. */
  private brugBij(p: Punt, speling: number): BrugVlak | null {
    for (const b of this.bruggen) if (this.inBrug(b, p.x, p.y, speling)) return b;
    return null;
  }

  // ---------------------------------------------------------------- botsen

  /**
   * Niemand door rivier of berg: staat de cirkel p (met `straal`) erin, dan schuift hij naar de rand (zo glijdt hij
   * erlangs). Op een brug blijft hij op de brug. Geeft true als hij geschoven is.
   */
  /** Zijn alle vier de buurvakjes van dit punt ook hard (dan helpt een gewone duw niet)? */
  private allesHardRond(x: number, y: number): boolean {
    const vx = Math.floor(x / this.vak);
    const vy = Math.floor(y / this.vak);
    return this.vakHard(vx - 1, vy) && this.vakHard(vx + 1, vy) && this.vakHard(vx, vy - 1) && this.vakHard(vx, vy + 1);
  }

  /** Het dichtstbijzijnde punt van een hard vakje (rivier zonder brug, of berg) binnen `max` beeldpunten, of null. */
  dichtstbijHard(x: number, y: number, max: number): Punt | null {
    const vak = this.vak;
    const x0 = Math.floor((x - max) / vak);
    const x1 = Math.floor((x + max) / vak);
    const y0 = Math.floor((y - max) / vak);
    const y1 = Math.floor((y + max) / vak);
    let beste: Punt | null = null;
    let besteD = max * max;
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        if (!this.vakHard(vx, vy)) continue;
        const kx = Math.max(vx * vak, Math.min((vx + 1) * vak, x));
        const ky = Math.max(vy * vak, Math.min((vy + 1) * vak, y));
        const d = (kx - x) ** 2 + (ky - y) ** 2;
        if (d <= besteD) {
          besteD = d;
          beste = { x: kx, y: ky };
        }
      }
    }
    return beste;
  }

  /** Het midden van het dichtstbijzijnde vakje dat niet hard is (in ringen om het punt heen), of null. */
  dichtstbijVrij(x: number, y: number): Punt | null {
    const vx = Math.floor(x / this.vak);
    const vy = Math.floor(y / this.vak);
    const max = Math.max(this.breed, this.hoog);
    for (let r = 1; r < max; r++) {
      let beste: Punt | null = null;
      let besteD = Infinity;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = vx + dx;
          const ny = vy + dy;
          if (nx < 0 || ny < 0 || nx >= this.breed || ny >= this.hoog || this.vakHard(nx, ny)) continue;
          const px = (nx + 0.5) * this.vak;
          const py = (ny + 0.5) * this.vak;
          const d = (px - x) ** 2 + (py - y) ** 2;
          if (d < besteD) {
            besteD = d;
            beste = { x: px, y: py };
          }
        }
      }
      if (beste) return beste;
    }
    return null;
  }

  /** Rotsen (sinds 0.26.0) zijn ook vast: de scène zet hier hoe je eruit geduwd wordt. */
  rotsDuw: ((p: Punt, straal: number) => void) | null = null;

  duwUit(p: Punt, straal: number): boolean {
    this.rotsDuw?.(p, straal);
    const vak = this.vak;
    // Op of vlak naast een brug, boven water: op de brug houden (van de zijkant stap je niet in het water).
    if (this.bruggen.length > 0 && this.op(p.x, p.y) === RIVIER) {
      const b = this.brugBij(p, straal + vak * 0.5);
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
    // Diep in een berg of rivier (bijvoorbeeld neergezet door het testmenu of een oude stand): naar het dichtstbijzijnde
    // vrije vakje dat bereikbaar is. Komt in het gewone spel niet voor (je loopt er nooit in), dus geen rekenwerk.
    if (this.hard(p.x, p.y) && this.allesHardRond(p.x, p.y)) {
      const vrij = this.dichtstbijVrij(p.x, p.y);
      if (vrij) {
        p.x = vrij.x;
        p.y = vrij.y;
        geschoven = true;
      }
    }
    for (let ronde = 0; ronde < 2; ronde++) {
      const x0 = Math.floor((p.x - straal) / vak);
      const x1 = Math.floor((p.x + straal) / vak);
      const y0 = Math.floor((p.y - straal) / vak);
      const y1 = Math.floor((p.y + straal) / vak);
      let raak = false;
      for (let vy = y0; vy <= y1; vy++) {
        for (let vx = x0; vx <= x1; vx++) {
          if (!this.vakHard(vx, vy)) continue;
          const lx = vx * vak;
          const ly = vy * vak;
          const kx = Math.max(lx, Math.min(lx + vak, p.x));
          const ky = Math.max(ly, Math.min(ly + vak, p.y));
          let dx = p.x - kx;
          let dy = p.y - ky;
          const d2 = dx * dx + dy * dy;
          if (d2 >= straal * straal) continue;
          if (d2 < 0.0001) {
            // Het midden staat in het vakje: naar de dichtstbijzijnde kant waar geen hard vakje naast ligt.
            const kanten: [number, number, number][] = [
              [p.x - lx, -1, 0],
              [lx + vak - p.x, 1, 0],
              [p.y - ly, 0, -1],
              [ly + vak - p.y, 0, 1],
            ];
            kanten.sort((a, b) => a[0] - b[0]);
            const vrij = kanten.find(([, kx2, ky2]) => !this.vakHard(vx + kx2, vy + ky2)) ?? kanten[0];
            p.x += vrij[1] * (vrij[0] + straal);
            p.y += vrij[2] * (vrij[0] + straal);
          } else {
            const d = Math.sqrt(d2);
            dx /= d;
            dy /= d;
            p.x += dx * (straal - d);
            p.y += dy * (straal - d);
          }
          raak = true;
          geschoven = true;
        }
      }
      if (!raak) break;
    }
    return geschoven;
  }

  /** Raakt een cirkel op (x, y) met `straal` rivier of berg (zonder brug)? */
  raaktHard(x: number, y: number, straal: number): boolean {
    const vak = this.vak;
    for (let vy = Math.floor((y - straal) / vak); vy <= Math.floor((y + straal) / vak); vy++) {
      for (let vx = Math.floor((x - straal) / vak); vx <= Math.floor((x + straal) / vak); vx++) {
        if (!this.vakHard(vx, vy)) continue;
        const kx = Math.max(vx * vak, Math.min(vx * vak + vak, x));
        const ky = Math.max(vy * vak, Math.min(vy * vak + vak, y));
        if ((x - kx) ** 2 + (y - ky) ** 2 < straal * straal) return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- lijnen (kogels en zicht)

  /**
   * Loopt de lijn van a naar b door een vakje van deze soort? Langs de vakjes die de lijn echt raakt (geen
   * stappen die iets kunnen overslaan). Het vakje waar a zelf in staat telt niet mee.
   */
  private lijnDoor(ax: number, ay: number, bx: number, by: number, zoek: number): boolean {
    const vak = this.vak;
    let vx = Math.floor(ax / vak);
    let vy = Math.floor(ay / vak);
    const ex = Math.floor(bx / vak);
    const ey = Math.floor(by / vak);
    const dx = bx - ax;
    const dy = by - ay;
    const sx = dx > 0 ? 1 : -1;
    const sy = dy > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(vak / dx) : Infinity;
    const tdy = dy !== 0 ? Math.abs(vak / dy) : Infinity;
    let tx = dx !== 0 ? ((sx > 0 ? (vx + 1) * vak - ax : ax - vx * vak) / Math.abs(dx)) : Infinity;
    let ty = dy !== 0 ? ((sy > 0 ? (vy + 1) * vak - ay : ay - vy * vak) / Math.abs(dy)) : Infinity;
    for (let stap = 0; stap < 400; stap++) {
      if (vx === ex && vy === ey) return false;
      if (tx < ty) {
        if (tx > 1) return false;
        vx += sx;
        tx += tdx;
      } else {
        if (ty > 1) return false;
        vy += sy;
        ty += tdy;
      }
      if (zoek < 0 ? this.vakHard(vx, vy) : this.vakSoort(vx, vy) === zoek) return true;
    }
    return false;
  }

  /** Ligt er iets hards (rivier zonder brug, of berg) op de rechte lijn van a naar b? (Lopen kan er dan niet recht.) */
  hardTussen(ax: number, ay: number, bx: number, by: number): boolean {
    return this.lijnDoor(ax, ay, bx, by, -1);
  }

  /** Staat er een berg tussen a en b? (Kogels en zicht gaan er niet doorheen.) */
  bergTussen(ax: number, ay: number, bx: number, by: number): boolean {
    return this.lijnDoor(ax, ay, bx, by, BERG);
  }

  // ---------------------------------------------------------------- bereikbaar en verschijnen

  /** Vanaf het vuur aflopen wat over land (en bruggen) te bereiken is. Alleen bij een andere brug. */
  private vulBereikbaar(): void {
    const { breed, hoog, bereikt, rij } = this;
    bereikt.fill(0);
    const start = Math.floor(this.midden.y / this.vak) * breed + Math.floor(this.midden.x / this.vak);
    let kop = 0;
    let staart = 0;
    const zet = (i: number) => {
      if (bereikt[i]) return;
      const x = i % breed;
      const y = Math.floor(i / breed);
      if (this.vakHard(x, y)) return;
      bereikt[i] = 1;
      rij[staart++] = i;
    };
    zet(start);
    while (kop < staart) {
      const i = rij[kop++];
      const x = i % breed;
      if (x > 0) zet(i - 1);
      if (x < breed - 1) zet(i + 1);
      if (i >= breed) zet(i - breed);
      if (i < (hoog - 1) * breed) zet(i + breed);
    }
  }

  /** Kun je vanaf het vuur over land (en bruggen) op (x, y) komen? */
  bereikbaar(x: number, y: number): boolean {
    const vx = Math.floor(x / this.vak);
    const vy = Math.floor(y / this.vak);
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return false;
    return this.bereikt[vy * this.breed + vx] === 1;
  }

  /** Verschijnverbod: niet in of vlak naast rivier of berg, en niet op een plek die je vanaf het vuur niet bereikt. */
  verbiedt(x: number, y: number): boolean {
    return !this.bereikbaar(x, y) || this.raaktHard(x, y, instellingen.landschap.verschijnRand);
  }
}

/** Het landschap van de kaart (vast; alleen de bruggen veranderen, en die zet het spel bij elk begin opnieuw). */
export const landschap = new Landschap();
