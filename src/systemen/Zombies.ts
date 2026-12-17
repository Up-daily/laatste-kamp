// Alle zombies samen: de proefgolf, lopen naar het vuur, elkaar opzij duwen en op het vuur slaan.
// Zombies worden hergebruikt: er komen nooit meer dan instellingen.zombies.maxTegelijk.

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { Zombie } from '../figuren/Zombie';
import type { Kampvuur } from '../figuren/Kampvuur';

interface Punt {
  x: number;
  y: number;
}

export class Zombies {
  /** Alle zombies, ook de slapende (voor hergebruik). */
  readonly lijst: Zombie[] = [];
  /** Hoeveel zombies van de proefgolf nog moeten komen. */
  private nogTeGaan = 0;
  private golfKlok = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Begin (opnieuw) met de proefgolf. */
  startGolf(): void {
    this.nogTeGaan = instellingen.proefgolf.aantal;
    this.golfKlok = instellingen.proefgolf.eersteNaSeconden;
  }

  /** Alle zombies weg. */
  ruimOp(): void {
    for (const z of this.lijst) if (z.actief) z.slaap();
    this.nogTeGaan = 0;
  }

  get aantalActief(): number {
    let n = 0;
    for (const z of this.lijst) if (z.actief) n++;
    return n;
  }

  /** Laat een zombie verschijnen op een willekeurige plek aan de rand. Geeft false als het maximum bereikt is. */
  laatVerschijnen(): boolean {
    let zombie = this.lijst.find((z) => !z.actief);
    if (!zombie) {
      if (this.lijst.length >= instellingen.zombies.maxTegelijk) return false;
      zombie = new Zombie(this.scene);
      zombie.beeld.setDepth(15);
      this.lijst.push(zombie);
    }
    const { x, y } = plekAanDeRand();
    const { leven, snelheid } = instellingen.proefgolf;
    zombie.wekOp(x, y, leven, snelheid);
    return true;
  }

  /**
   * Eén stap. dt in seconden. Geeft true als het vuur in deze stap is gedoofd.
   */
  update(dt: number, held: Punt & { straal: number }, vuur: Kampvuur): boolean {
    this.golf(dt);

    const { straal, duwKracht, schade, klappenPerSeconde } = instellingen.zombies;
    const ring = instellingen.kampvuur.botsStraal + straal;
    const actief = this.lijst.filter((z) => z.actief);
    let gedoofd = false;

    // 1. Lopen: recht op het vuur af, tot ze er tegenaan staan.
    for (const z of actief) {
      const dx = vuur.x - z.x;
      const dy = vuur.y - z.y;
      const afstand = Math.hypot(dx, dy);
      z.slaat = vuur.brandt && afstand <= ring + 1.5;
      if (vuur.brandt && !z.slaat) {
        const stap = Math.min(z.snelheid * dt, afstand - ring);
        z.x += (dx / afstand) * stap;
        z.y += (dy / afstand) * stap;
      }
      if (afstand > 0.01) z.hoek = Math.atan2(dy, dx);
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

    // 3. De held staat in de weg: de zombie stapt opzij en loopt erlangs.
    const heldAfstand = held.straal + straal;
    for (const z of actief) {
      const dx = z.x - held.x;
      const dy = z.y - held.y;
      const afstand = Math.hypot(dx, dy);
      if (afstand >= heldAfstand) continue;
      const nx = afstand > 0.001 ? dx / afstand : 1;
      const ny = afstand > 0.001 ? dy / afstand : 0;
      // Een klein zijstapje (dwars op de looprichting), zodat ze niet vast blijven staan.
      const kant = Math.sign(Math.cos(z.hoek) * ny - Math.sin(z.hoek) * nx) || 1;
      z.x = held.x + nx * heldAfstand - Math.sin(z.hoek) * kant * 1.5;
      z.y = held.y + ny * heldAfstand + Math.cos(z.hoek) * kant * 1.5;
    }

    // 4. Niet in het vuur en niet van de kaart. Daarna tekenen en slaan.
    for (const z of actief) {
      const dx = z.x - vuur.x;
      const dy = z.y - vuur.y;
      const afstand = Math.hypot(dx, dy);
      if (afstand < ring) {
        const nx = afstand > 0.001 ? dx / afstand : 1;
        const ny = afstand > 0.001 ? dy / afstand : 0;
        z.x = vuur.x + nx * ring;
        z.y = vuur.y + ny * ring;
      }
      z.x = Phaser.Math.Clamp(z.x, straal, kaartMaat.breedte - straal);
      z.y = Phaser.Math.Clamp(z.y, straal, kaartMaat.hoogte - straal);

      z.teken(dt, vuur.brandt && !z.slaat);

      if (z.slaat && vuur.brandt) {
        z.klapKlok -= dt;
        if (z.klapKlok <= 0) {
          z.klapKlok += 1 / klappenPerSeconde;
          z.klap();
          if (vuur.raak(schade)) gedoofd = true;
        }
      }
    }

    return gedoofd;
  }

  /** De proefgolf: één voor één een nieuwe zombie. */
  private golf(dt: number): void {
    if (this.nogTeGaan <= 0) return;
    this.golfKlok -= dt;
    if (this.golfKlok > 0) return;
    if (this.laatVerschijnen()) {
      this.nogTeGaan--;
      this.golfKlok += instellingen.proefgolf.tussenSeconden;
    } else {
      this.golfKlok = 0.25; // maximum bereikt: straks nog eens proberen
    }
  }
}

/** Een willekeurige plek vlak binnen de rand van de kaart. */
function plekAanDeRand(): Punt {
  const binnen = instellingen.zombies.straal + 8;
  const { breedte, hoogte } = kaartMaat;
  const langs = Math.random();
  switch (Phaser.Math.Between(0, 3)) {
    case 0:
      return { x: binnen + langs * (breedte - 2 * binnen), y: binnen };
    case 1:
      return { x: breedte - binnen, y: binnen + langs * (hoogte - 2 * binnen) };
    case 2:
      return { x: binnen + langs * (breedte - 2 * binnen), y: hoogte - binnen };
    default:
      return { x: binnen, y: binnen + langs * (hoogte - 2 * binnen) };
  }
}
