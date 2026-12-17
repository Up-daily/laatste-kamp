// Het bos (stap K6): bomen op de vaste kaart (src/config/kaart.ts).
// Bomen houden de held en zombies tegen. Zombies lopen voorlopig eenvoudig om een bosje of boom heen (geen echt padzoeken, K16):
// - is het vakje vóór ze bos, dan draaien ze een stukje opzij tot de weg vrij is (zo lopen ze langs de rand van een bosje);
// - ligt er een losse boom vlak voor ze, dan buigen ze opzij.
// Snel genoeg voor veel bomen en veel zombies: de bomen liggen per vakje in een bakje, en we kijken alleen
// naar de bakjes rond een figuur. De bomen staan stil; hun beelden worden één keer gemaakt.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { bosZaadje, kaartRaster } from '../config/kaart';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Boom {
  x: number;
  y: number;
  /** Botsstraal (de stam en het dichtste deel van de kruin). */
  straal: number;
}

interface Punt {
  x: number;
  y: number;
}

/** Een eenvoudig, vast toeval: met hetzelfde zaadje altijd dezelfde getallen. */
function vastToeval(zaadje: number): () => number {
  let s = zaadje % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class Bos {
  readonly bomen: Boom[] = [];
  /** Per vakje de bomen die daar staan. */
  private readonly bakjes: Boom[][];
  private readonly vakje = instellingen.kaart.vakjeGrootte;
  private readonly breed = instellingen.kaart.vakjesBreed;
  private readonly hoog = instellingen.kaart.vakjesHoog;
  /** De grootste botsstraal (om te weten hoe ver we om ons heen moeten kijken). */
  private readonly grootste = instellingen.bos.boomStraal[1];

  constructor(scene: Phaser.Scene, diepte: number) {
    this.bakjes = Array.from({ length: this.breed * this.hoog }, () => []);
    const { bomenPerVakje, boomStraal, kruin } = instellingen.bos;
    const toeval = vastToeval(bosZaadje);
    const tussen = (a: number, b: number) => a + toeval() * (b - a);
    for (let vy = 0; vy < this.hoog; vy++) {
      const regel = kaartRaster[vy] ?? '';
      for (let vx = 0; vx < this.breed; vx++) {
        if (regel[vx] !== 'B') continue;
        const aantal = Math.round(tussen(bomenPerVakje[0], bomenPerVakje[1]));
        for (let k = 0; k < aantal; k++) {
          const straal = tussen(boomStraal[0], boomStraal[1]);
          // Binnen het vakje, met wat ruimte; bij twee bomen niet bovenop elkaar.
          let x = 0;
          let y = 0;
          for (let poging = 0; poging < 6; poging++) {
            x = (vx + tussen(0.2, 0.8)) * this.vakje;
            y = (vy + tussen(0.2, 0.8)) * this.vakje;
            if (!this.bomen.some((b) => Math.hypot(b.x - x, b.y - y) < b.straal + straal)) break;
          }
          const boom: Boom = { x, y, straal };
          this.bomen.push(boom);
          this.bakje(x, y)?.push(boom);
          uiterlijk.boom(scene, x, y, straal * kruin, toeval()).setDepth(diepte);
        }
      }
    }
  }

  private bakje(x: number, y: number): Boom[] | undefined {
    const vx = Math.floor(x / this.vakje);
    const vy = Math.floor(y / this.vakje);
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return undefined;
    return this.bakjes[vy * this.breed + vx];
  }

  /** Is dit punt bos (een B in de kaart)? Buiten de kaart telt als geen bos. */
  isBos(x: number, y: number): boolean {
    const vx = Math.floor(x / this.vakje);
    const vy = Math.floor(y / this.vakje);
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return false;
    return kaartRaster[vy]?.[vx] === 'B';
  }

  /**
   * Langs de rand van een bosje: is het stuk vóór (ux, uy) bos, dan draaien we de richting steeds verder naar kant `kant`
   * (1 of -1) tot de weg vrij is. Staat de figuur al in het bos (bij een losse boom), dan helpt dit niet en laten we de richting.
   */
  langsDeRand(p: Punt, ux: number, uy: number, kant: number): Punt {
    const ver = instellingen.bos.vooruitKijken;
    const vrij = (dx: number, dy: number) => !this.isBos(p.x + dx * ver, p.y + dy * ver) && !this.isBos(p.x + dx * ver * 0.5, p.y + dy * ver * 0.5);
    if (this.isBos(p.x, p.y)) return this.uitHetBos(p, ux, uy);
    if (vrij(ux, uy)) return { x: ux, y: uy };
    for (const graden of instellingen.bos.randHoeken) {
      const hoek = Phaser.Math.DegToRad(graden) * kant;
      const dx = ux * Math.cos(hoek) - uy * Math.sin(hoek);
      const dy = ux * Math.sin(hoek) + uy * Math.cos(hoek);
      if (vrij(dx, dy)) return { x: dx, y: dy };
    }
    return { x: ux, y: uy };
  }

  /** In het bos beland (geduwd, of om een hoek): naar het vrije vakje ernaast dat het meest de goede kant op ligt. */
  private uitHetBos(p: Punt, ux: number, uy: number): Punt {
    const d = this.vakje;
    const mx = (Math.floor(p.x / d) + 0.5) * d;
    const my = (Math.floor(p.y / d) + 0.5) * d;
    let beste: Punt | null = null;
    let besteScore = -Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx === 0 && dy === 0) || this.isBos(mx + dx * d, my + dy * d)) continue;
        const rx = mx + dx * d - p.x;
        const ry = my + dy * d - p.y;
        const lengte = Math.hypot(rx, ry) || 1;
        // Liefst de goede kant op, en liefst dichtbij.
        const score = (rx * ux + ry * uy) / lengte - lengte / (d * 3);
        if (score > besteScore) {
          besteScore = score;
          beste = { x: rx / lengte, y: ry / lengte };
        }
      }
    }
    return beste ?? { x: ux, y: uy };
  }

  /** Een richting die om bosjes en bomen heen gaat (eerst langs de rand van een bosje, dan om een losse boom). */
  stuur(p: Punt, ux: number, uy: number, straal: number, kant: number): Punt {
    const rand = this.langsDeRand(p, ux, uy, kant);
    return this.omheen(p, rand.x, rand.y, straal, kant);
  }

  /** Alle bomen die binnen `bereik` van (x, y) kunnen liggen. Roept `doe` aan per boom. */
  private rondom(x: number, y: number, bereik: number, doe: (boom: Boom) => void): void {
    const ver = bereik + this.grootste;
    const x0 = Math.max(0, Math.floor((x - ver) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((x + ver) / this.vakje));
    const y0 = Math.max(0, Math.floor((y - ver) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((y + ver) / this.vakje));
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) doe(boom);
      }
    }
  }

  /** Duw een figuur met deze straal uit de bomen (zo glijdt hij er langs). Past `p` aan. */
  duwWeg(p: Punt, straal: number): void {
    this.rondom(p.x, p.y, straal, (boom) => {
      const dx = p.x - boom.x;
      const dy = p.y - boom.y;
      const minimaal = boom.straal + straal;
      if (Math.abs(dx) >= minimaal || Math.abs(dy) >= minimaal) return;
      const afstand = Math.hypot(dx, dy);
      if (afstand >= minimaal) return;
      const nx = afstand > 0.001 ? dx / afstand : 1;
      const ny = afstand > 0.001 ? dy / afstand : 0;
      p.x = boom.x + nx * minimaal;
      p.y = boom.y + ny * minimaal;
    });
  }

  /**
   * Om een boom heen lopen: wie richting (ux, uy) loopt en een boom vlak voor zich heeft, buigt opzij.
   * Geeft de nieuwe richting (lengte 1). `kant` (1 of -1) kiest de kant als de boom precies recht vooruit staat.
   */
  omheen(p: Punt, ux: number, uy: number, straal: number, kant: number): Punt {
    const { vooruitKijken, uitwijken } = instellingen.bos;
    let dichtst: Boom | null = null;
    let dichtstVooruit = Infinity;
    let zij = 0;
    this.rondom(p.x, p.y, vooruitKijken, (boom) => {
      const rx = boom.x - p.x;
      const ry = boom.y - p.y;
      const vooruit = rx * ux + ry * uy;
      if (vooruit <= 0 || vooruit > vooruitKijken + boom.straal) return;
      const opzij = rx * -uy + ry * ux; // links (negatief) of rechts (positief) van de looplijn
      if (Math.abs(opzij) >= boom.straal + straal + 2) return;
      if (vooruit < dichtstVooruit) {
        dichtstVooruit = vooruit;
        dichtst = boom;
        zij = opzij;
      }
    });
    if (!dichtst) return { x: ux, y: uy };
    // Weg van de boom buigen: hoe dichterbij, hoe sterker.
    const weg = Math.abs(zij) < 1 ? kant : -Math.sign(zij);
    const sterkte = uitwijken * (1 - dichtstVooruit / (vooruitKijken + (dichtst as Boom).straal + 1));
    const nx = ux + -uy * weg * sterkte;
    const ny = uy + ux * weg * sterkte;
    const lengte = Math.hypot(nx, ny) || 1;
    return { x: nx / lengte, y: ny / lengte };
  }
}
