// Het bos (stap K6, aangepast in 0.5.0): bomen op de vaste kaart (src/config/kaart.ts).
// - De held en zombies lopen onder de boomkruinen door. De kruinen worden boven hen getekend en zijn niet doorzichtig:
//   onder een kruin zie je ze dus niet, in de open plekken tussen de bomen wel. Dicht bos is 's nachts een risico.
// - Alleen de stam in het midden duwt je een klein stukje opzij; daarna loop je gewoon rechtdoor verder.
// - Zombies lopen rechtdoor door het bos (geen omweg meer). Zo kunnen ze onverwacht uit het bos komen.
// - Een zombie onder een kruin is verstopt: vanaf open terrein schiet de held er niet vanzelf op. Staat de held zelf
//   onder de bomen, dan wel (zie SpelScene). Dit wordt nergens uitgelegd: spelers ontdekken het zelf.
// Snel genoeg voor veel bomen en veel zombies: de bomen liggen per vakje in een bakje, en we kijken alleen
// naar de bakjes rond een figuur. De bomen staan stil; hun beelden worden één keer gemaakt.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { bosZaadje, kaartRaster } from '../config/kaart';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Boom {
  x: number;
  y: number;
  /** Straal van de kruin (wat je ziet, van bovenaf). */
  kruin: number;
  /** Het beeld (alleen zichtbaar als de boom in of vlak bij beeld staat). */
  beeld: Phaser.GameObjects.Image;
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
  /** De grootste kruin (om te weten hoe ver we om ons heen moeten kijken). */
  private readonly grootste = instellingen.bos.kruinStraal[1];

  constructor(scene: Phaser.Scene, diepte: number) {
    this.bakjes = Array.from({ length: this.breed * this.hoog }, () => []);
    const { bomenPerVakje, kruinStraal } = instellingen.bos;
    const toeval = vastToeval(bosZaadje);
    const tussen = (a: number, b: number) => a + toeval() * (b - a);
    for (let vy = 0; vy < this.hoog; vy++) {
      const regel = kaartRaster[vy] ?? '';
      for (let vx = 0; vx < this.breed; vx++) {
        if (regel[vx] !== 'B') continue;
        const aantal = Math.round(tussen(bomenPerVakje[0], bomenPerVakje[1]));
        for (let k = 0; k < aantal; k++) {
          const kruin = tussen(kruinStraal[0], kruinStraal[1]);
          // Binnen het vakje, met wat ruimte; bij twee bomen niet precies bovenop elkaar.
          let x = 0;
          let y = 0;
          for (let poging = 0; poging < 6; poging++) {
            x = (vx + tussen(0.2, 0.8)) * this.vakje;
            y = (vy + tussen(0.2, 0.8)) * this.vakje;
            if (!this.bomen.some((b) => Math.hypot(b.x - x, b.y - y) < (b.kruin + kruin) * 0.65)) break;
          }
          const beeld = uiterlijk.boom(scene, x, y, kruin, toeval()).setDepth(diepte).setVisible(false);
          const boom: Boom = { x, y, kruin, beeld };
          this.bomen.push(boom);
          this.bakje(x, y)?.push(boom);
        }
      }
    }
  }

  /** Welke vakjes nu getekend worden (x0, y0, x1, y1), zodat we alleen iets doen als dat verandert. */
  private getoond = [0, 0, -1, -1];

  /**
   * Alleen de bomen in (en vlak rond) het beeld tekenen. Scheelt veel werk op de grote kaart:
   * de telefoon tekent dan een paar honderd bomen in plaats van alle bomen.
   */
  toon(beeld: Phaser.Geom.Rectangle): void {
    const rand = this.grootste;
    const x0 = Math.max(0, Math.floor((beeld.x - rand) / this.vakje));
    const y0 = Math.max(0, Math.floor((beeld.y - rand) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((beeld.right + rand) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((beeld.bottom + rand) / this.vakje));
    const [ox0, oy0, ox1, oy1] = this.getoond;
    if (x0 === ox0 && y0 === oy0 && x1 === ox1 && y1 === oy1) return;
    this.zetZichtbaar(ox0, oy0, ox1, oy1, false);
    this.zetZichtbaar(x0, y0, x1, y1, true);
    this.getoond = [x0, y0, x1, y1];
  }

  private zetZichtbaar(x0: number, y0: number, x1: number, y1: number, zichtbaar: boolean): void {
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) boom.beeld.setVisible(zichtbaar);
      }
    }
  }

  private bakje(x: number, y: number): Boom[] | undefined {
    const vx = Math.floor(x / this.vakje);
    const vy = Math.floor(y / this.vakje);
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return undefined;
    return this.bakjes[vy * this.breed + vx];
  }

  /** Alle bomen die binnen `bereik` van (x, y) kunnen liggen. Roept `doe` aan per boom; stopt als `doe` true geeft. */
  private rondom(x: number, y: number, bereik: number, doe: (boom: Boom) => boolean | void): void {
    const ver = bereik + this.grootste;
    const x0 = Math.max(0, Math.floor((x - ver) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((x + ver) / this.vakje));
    const y0 = Math.max(0, Math.floor((y - ver) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((y + ver) / this.vakje));
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) if (doe(boom)) return;
      }
    }
  }

  /**
   * De stam: wie er vlak tegenaan loopt, wordt een klein stukje opzij geduwd (tot stamDuw van het midden).
   * Daarna loopt hij gewoon rechtdoor verder. Past `p` aan.
   */
  duwWeg(p: Punt): void {
    const stam = instellingen.bos.stamDuw;
    this.rondom(p.x, p.y, stam, (boom) => {
      const dx = p.x - boom.x;
      const dy = p.y - boom.y;
      if (Math.abs(dx) >= stam || Math.abs(dy) >= stam) return;
      const afstand = Math.hypot(dx, dy);
      if (afstand >= stam) return;
      const nx = afstand > 0.001 ? dx / afstand : 1;
      const ny = afstand > 0.001 ? dy / afstand : 0;
      p.x = boom.x + nx * stam;
      p.y = boom.y + ny * stam;
    });
  }

  /** Staat (x, y) onder een boomkruin (dan zie je het niet)? */
  onderKruin(x: number, y: number): boolean {
    const deel = instellingen.bos.verstoptDeel;
    let onder = false;
    this.rondom(x, y, 0, (boom) => {
      const r = boom.kruin * deel;
      if ((boom.x - x) ** 2 + (boom.y - y) ** 2 < r * r) onder = true;
      return onder;
    });
    return onder;
  }
}
