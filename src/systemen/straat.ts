// Wegen (sinds 0.49.0, deel I): snel opzoeken of iemand op een weg staat. Iedereen loopt er sneller over (de held,
// overlevenden en zombies; instellingen.straat.snelheid).
// - Zuinig: de wegen worden één keer op een rooster gezet (alleen als er een stuk weg af komt of weggaat); daarna is
//   "staat hij op een weg?" één keer opzoeken in een rij getallen. Het rooster beslaat alleen het stuk kaart met wegen.
// Los van Phaser (spelregels, zie docs/WERKAFSPRAKEN.md punt 10).

export interface WegStuk {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export class WegRooster {
  private vak = new Uint8Array(0);
  private x0 = 0;
  private y0 = 0;
  private kolommen = 0;
  private rijen = 0;

  /** `maat`: de grootte van een vakje van het rooster (beeldpunten). */
  constructor(private readonly maat: number) {}

  /** Zijn er wegen? */
  get leeg(): boolean {
    return this.kolommen === 0;
  }

  /** De wegen opnieuw op het rooster zetten: elk vakje waarvan het midden binnen `half` van een stuk weg ligt. */
  zet(stukken: readonly WegStuk[], half: number): void {
    if (stukken.length === 0) {
      this.vak = new Uint8Array(0);
      this.kolommen = this.rijen = 0;
      return;
    }
    let links = Infinity;
    let boven = Infinity;
    let rechts = -Infinity;
    let onder = -Infinity;
    for (const s of stukken) {
      links = Math.min(links, s.ax, s.bx);
      rechts = Math.max(rechts, s.ax, s.bx);
      boven = Math.min(boven, s.ay, s.by);
      onder = Math.max(onder, s.ay, s.by);
    }
    const m = this.maat;
    this.x0 = Math.floor((links - half) / m) * m;
    this.y0 = Math.floor((boven - half) / m) * m;
    this.kolommen = Math.max(1, Math.ceil((rechts + half - this.x0) / m) + 1);
    this.rijen = Math.max(1, Math.ceil((onder + half - this.y0) / m) + 1);
    this.vak = new Uint8Array(this.kolommen * this.rijen);
    for (const s of stukken) {
      const k0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - half - this.x0) / m));
      const k1 = Math.min(this.kolommen - 1, Math.floor((Math.max(s.ax, s.bx) + half - this.x0) / m));
      const r0 = Math.max(0, Math.floor((Math.min(s.ay, s.by) - half - this.y0) / m));
      const r1 = Math.min(this.rijen - 1, Math.floor((Math.max(s.ay, s.by) + half - this.y0) / m));
      for (let r = r0; r <= r1; r++) {
        for (let k = k0; k <= k1; k++) {
          const px = this.x0 + (k + 0.5) * m;
          const py = this.y0 + (r + 0.5) * m;
          if (afstandTotStuk(px, py, s) <= half) this.vak[r * this.kolommen + k] = 1;
        }
      }
    }
  }

  /** Staat (x, y) op een weg? */
  opWeg(x: number, y: number): boolean {
    if (this.kolommen === 0) return false;
    const k = Math.floor((x - this.x0) / this.maat);
    const r = Math.floor((y - this.y0) / this.maat);
    if (k < 0 || r < 0 || k >= this.kolommen || r >= this.rijen) return false;
    return this.vak[r * this.kolommen + k] === 1;
  }

  /** Zoveel keer sneller loopt iemand op (x, y): `snel` op een weg, anders 1. */
  factor(x: number, y: number, snel: number): number {
    return this.opWeg(x, y) ? snel : 1;
  }
}

/** Afstand van (px, py) tot een stuk weg (de middellijn). */
export function afstandTotStuk(px: number, py: number, s: WegStuk): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / l2)) : 0;
  return Math.hypot(px - (s.ax + dx * t), py - (s.ay + dy * t));
}
