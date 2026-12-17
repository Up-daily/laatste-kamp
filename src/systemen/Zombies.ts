// Alle zombies samen: de golf van de nacht, een doel kiezen (held of vuur), rechtdoor (ook door het bos), elkaar opzij duwen en slaan.
// Bij zonsopgang vluchten de overgebleven zombies naar de rand van de kaart en verdwijnen (zonder lichaam of buit).
// Zombies worden hergebruikt: er komen nooit meer dan instellingen.zombies.maxTegelijk.

import Phaser from 'phaser';
import { instellingen, kaartMaat, type GolfDeel, type Nacht } from '../config/instellingen';
import { Zombie } from '../figuren/Zombie';
import type { Kampvuur } from '../figuren/Kampvuur';
import type { Held } from '../figuren/Held';
import type { Bos } from './Bos';

interface Punt {
  x: number;
  y: number;
}

/** Wat er in één stap gebeurd is. */
export interface ZombieUitkomst {
  vuurGedoofd: boolean;
  heldDood: boolean;
}

export class Zombies {
  /** Alle zombies, ook de slapende (voor hergebruik). */
  readonly lijst: Zombie[] = [];
  /** Hoeveel zombies van de golf nog moeten komen. */
  private nogTeGaan = 0;
  private golfKlok = 0;
  /** Tijd tussen twee nieuwe zombies in deze nacht. */
  private tussen = 1;
  /** De soorten in de golf van deze nacht. */
  private golfDelen: readonly GolfDeel[] = [];
  /** De bomen (zombies lopen eronder door; alleen de stam geeft een klein duwtje). */
  bos: Bos | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  /** Begin met de golf van deze nacht: de zombies komen verspreid over het eerste deel van de nacht. */
  startNacht(nacht: Nacht): void {
    const { eersteZombieNaSeconden, verspreidOver } = instellingen.nacht;
    this.golfDelen = nacht.golf;
    this.nogTeGaan = nacht.aantal;
    this.golfKlok = eersteZombieNaSeconden;
    const ruimte = Math.max(0, nacht.duurSeconden * verspreidOver - eersteZombieNaSeconden);
    this.tussen = nacht.aantal > 1 ? ruimte / (nacht.aantal - 1) : 0;
  }

  /**
   * Zonsopgang: er komen geen zombies meer bij, en wie er nog is, vlucht naar de rand.
   * Geeft hoeveel zombies er vluchten.
   */
  vlucht(): number {
    this.nogTeGaan = 0;
    let aantal = 0;
    for (const z of this.lijst) {
      if (!z.actief) continue;
      z.vluchtend = true;
      z.slaat = false;
      aantal++;
    }
    return aantal;
  }

  /** De dag begint: wie nog aan het vluchten is, vervaagt. */
  laatVluchtersGaan(): void {
    for (const z of this.lijst) if (z.actief && z.vluchtend) z.verdwijn();
  }

  /** Alle zombies weg (ook de zombies die nog zouden komen). */
  ruimOp(): void {
    for (const z of this.lijst) if (z.actief) z.slaap();
    this.nogTeGaan = 0;
  }

  get aantalActief(): number {
    let n = 0;
    for (const z of this.lijst) if (z.actief) n++;
    return n;
  }

  /** De dichtstbijzijnde zombie binnen `bereik` van (x, y), of null. */
  dichtstbij(x: number, y: number, bereik: number, mag?: (z: Zombie) => boolean): Zombie | null {
    let beste: Zombie | null = null;
    let besteAfstand = bereik * bereik;
    for (const z of this.lijst) {
      if (!z.actief || z.vluchtend || (mag && !mag(z))) continue;
      const afstand = (z.x - x) ** 2 + (z.y - y) ** 2;
      if (afstand <= besteAfstand) {
        besteAfstand = afstand;
        beste = z;
      }
    }
    return beste;
  }

  /** Laat een zombie uit de golf verschijnen op een willekeurige plek rond het kamp. Geeft false als het maximum bereikt is. */
  laatVerschijnen(): boolean {
    if (this.golfDelen.length === 0) return false;
    const golf = kiesSoort(this.golfDelen);
    // Liefst een slapende zombie van dezelfde soort hergebruiken.
    let zombie = this.lijst.find((z) => !z.actief && z.soort === golf.soort) ?? this.lijst.find((z) => !z.actief);
    if (!zombie) {
      if (this.lijst.length >= instellingen.zombies.maxTegelijk) return false;
      zombie = new Zombie(this.scene, this.diepte);
      this.lijst.push(zombie);
    }
    const { x, y } = plekRondHetKamp();
    zombie.wekOp(x, y, golf);
    return true;
  }

  /** Eén stap. dt in seconden. Met `schadeAan` uit (testmenu) slaan zombies zonder schade te doen. */
  update(dt: number, held: Held, vuur: Kampvuur, schadeAan: boolean, zicht: Phaser.Geom.Rectangle): ZombieUitkomst {
    this.golf(dt);

    const { straal, duwKracht } = instellingen.zombies;
    // Zombies horen het wapen van de held: binnen die afstand komen ze op hem af.
    const jaagAfstand = held.wapen.geluid;
    const vuurRing = instellingen.kampvuur.botsStraal + straal;
    const heldRing = held.straal + straal;
    const actief = this.lijst.filter((z) => z.actief);
    const uitkomst: ZombieUitkomst = { vuurGedoofd: false, heldDood: false };

    const bos = this.bos;
    // 1. Doel kiezen en er rechtdoor heen lopen (ook door het bos). Is het vuur uit, dan staat alles stil.
    for (const z of actief) {
      if (!vuur.brandt) {
        z.slaat = false;
        continue;
      }
      if (z.vluchtend) {
        // Weg van het kamp, recht naar de rand.
        const wx = z.x - vuur.x;
        const wy = z.y - vuur.y;
        const lengte = Math.hypot(wx, wy) || 1;
        const richting = { x: wx / lengte, y: wy / lengte };
        const stap = z.snelheid * instellingen.zombies.vluchtSnelheid * dt;
        z.x += richting.x * stap;
        z.y += richting.y * stap;
        z.hoek = Math.atan2(richting.y, richting.x);
        z.slaat = false;
        continue;
      }
      const naarHeld = held.levend && (held.x - z.x) ** 2 + (held.y - z.y) ** 2 < jaagAfstand * jaagAfstand;
      z.doel = naarHeld ? 'held' : 'vuur';
      const doel: Punt = naarHeld ? held : vuur;
      const ring = naarHeld ? heldRing : vuurRing;
      const dx = doel.x - z.x;
      const dy = doel.y - z.y;
      const afstand = Math.hypot(dx, dy);
      z.slaat = afstand <= ring + 1.5;
      if (!z.slaat && afstand > 0.01) {
        const stap = Math.min(z.snelheid * dt, afstand - ring);
        z.x += (dx / afstand) * stap;
        z.y += (dy / afstand) * stap;
      }
      if (afstand > 0.01) z.hoek = Math.atan2(dy, dx);
      z.duw(dt);
    }

    // 2. Elkaar licht opzij duwen, zodat ze niet door elkaar heen lopen.
    const minimaal = straal * 2;
    for (let i = 0; i < actief.length; i++) {
      const a = actief[i];
      for (let j = i + 1; j < actief.length; j++) {
        const b = actief[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) >= minimaal || Math.abs(dy) >= minimaal) continue;
        const afstand = Math.hypot(dx, dy);
        if (afstand >= minimaal) continue;
        const nx = afstand > 0.001 ? dx / afstand : Math.cos(i);
        const ny = afstand > 0.001 ? dy / afstand : Math.sin(i);
        const duw = ((minimaal - afstand) / 2) * duwKracht;
        a.x -= nx * duw;
        a.y -= ny * duw;
        b.x += nx * duw;
        b.y += ny * duw;
      }
    }

    // 3. Niet door de held heen (een neergevallen held ligt op de grond: daar lopen ze overheen).
    if (held.levend) {
      for (const z of actief) {
        const dx = z.x - held.x;
        const dy = z.y - held.y;
        const afstand = Math.hypot(dx, dy);
        if (afstand >= heldRing) continue;
        const nx = afstand > 0.001 ? dx / afstand : 1;
        const ny = afstand > 0.001 ? dy / afstand : 0;
        if (z.doel === 'held') {
          z.x = held.x + nx * heldRing;
          z.y = held.y + ny * heldRing;
        } else {
          // Op weg naar het vuur: een klein zijstapje, zodat hij erlangs loopt.
          const kant = Math.sign(Math.cos(z.hoek) * ny - Math.sin(z.hoek) * nx) || 1;
          z.x = held.x + nx * heldRing - Math.sin(z.hoek) * kant * 1.5;
          z.y = held.y + ny * heldRing + Math.cos(z.hoek) * kant * 1.5;
        }
      }
    }

    // 4. Een duwtje bij een stam, niet in het vuur en niet van de kaart. Daarna tekenen en slaan.
    const rand = straal + 2;
    for (const z of actief) {
      bos?.duwWeg(z);
      const dx = z.x - vuur.x;
      const dy = z.y - vuur.y;
      const afstand = Math.hypot(dx, dy);
      if (afstand < vuurRing) {
        const nx = afstand > 0.001 ? dx / afstand : 1;
        const ny = afstand > 0.001 ? dy / afstand : 0;
        z.x = vuur.x + nx * vuurRing;
        z.y = vuur.y + ny * vuurRing;
      }
      z.x = Phaser.Math.Clamp(z.x, straal, kaartMaat.breedte - straal);
      z.y = Phaser.Math.Clamp(z.y, straal, kaartMaat.hoogte - straal);

      const marge = 40;
      const inBeeld = z.x > zicht.x - marge && z.x < zicht.right + marge && z.y > zicht.y - marge && z.y < zicht.bottom + marge;
      z.teken(dt, vuur.brandt && !z.slaat, inBeeld);
      if (z.vluchtend) {
        // Aan de rand, of uit beeld: weg (geen lichaam, geen buit). Wat je niet ziet, hoeft niet helemaal tot de rand te lopen.
        const aanRand = z.x <= rand || z.y <= rand || z.x >= kaartMaat.breedte - rand || z.y >= kaartMaat.hoogte - rand;
        const uitBeeld = !Phaser.Geom.Rectangle.Overlaps(zicht, new Phaser.Geom.Rectangle(z.x - 30, z.y - 30, 60, 60));
        if (aanRand || uitBeeld) z.verdwijn();
        continue;
      }

      if (!z.slaat) continue;
      z.klapKlok -= dt;
      if (z.klapKlok > 0) continue;
      z.klapKlok += 1 / z.klappenPerSeconde;
      z.klap();
      if (!schadeAan) continue;
      if (z.doel === 'held') {
        if (held.raak(z.schade)) uitkomst.heldDood = true;
      } else if (vuur.raak(z.schade)) {
        uitkomst.vuurGedoofd = true;
      }
    }

    return uitkomst;
  }

  /** De golf: één voor één een nieuwe zombie. */
  private golf(dt: number): void {
    if (this.nogTeGaan <= 0) return;
    this.golfKlok -= dt;
    if (this.golfKlok > 0) return;
    if (this.laatVerschijnen()) {
      this.nogTeGaan--;
      this.golfKlok += this.tussen;
    } else {
      this.golfKlok = 0.25; // maximum bereikt: straks nog eens proberen
    }
  }
}

/** Kies een soort uit de golf, naar verhouding van hun "deel". */
function kiesSoort(delen: readonly GolfDeel[]): GolfDeel {
  const totaal = delen.reduce((som, d) => som + d.deel, 0);
  let lot = Math.random() * totaal;
  for (const d of delen) {
    lot -= d.deel;
    if (lot < 0) return d;
  }
  return delen[delen.length - 1];
}

/**
 * Een willekeurige plek in een ring rond het kamp (het vuur staat in het midden van de kaart),
 * op instellingen.zombies.verschijnAfstand. Zo duurt het niet lang voor ze er zijn, ook op de grote kaart.
 */
function plekRondHetKamp(): Punt {
  const binnen = instellingen.zombies.straal + 8;
  const { breedte, hoogte } = kaartMaat;
  const [dichtst, verst] = instellingen.zombies.verschijnAfstand;
  const hoek = Math.random() * Math.PI * 2;
  const afstand = Phaser.Math.FloatBetween(dichtst, verst);
  return {
    x: Phaser.Math.Clamp(breedte / 2 + Math.cos(hoek) * afstand, binnen, breedte - binnen),
    y: Phaser.Math.Clamp(hoogte / 2 + Math.sin(hoek) * afstand, binnen, hoogte - binnen),
  };
}
