// Rotsen (sinds 0.26.0, stap K20): bij de bergen liggen rotsen. Met de hakbijl hak je er blokken steen uit (er is nog
// geen houweel). Een rots raakt niet op; elke instellingen.steen.slagenPerBlok slagen valt er een blok steen naast.
// Een rots is vast: niemand loopt erdoorheen (de held, overlevenden en zombies schuiven eromheen).
// Zuinig: de rotsen liggen stil (één plaatje elk, één keer neergezet); alleen bij een slag schudt er één even.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { landschap } from './landschap';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Rots {
  x: number;
  y: number;
  /** Zoveel slagen zijn er al op gedaan sinds het laatste blok. */
  slagen: number;
  beeld: Phaser.GameObjects.Image;
}

export class Rotsen {
  readonly lijst: Rots[] = [];

  constructor(scene: Phaser.Scene, diepte: number) {
    landschap.rotsVakjes.forEach((p, i) => {
      // Een vaste, kleine verschuiving per rots (zodat ze niet precies op het raster liggen).
      const dx = ((i * 37) % 17) - 8;
      const dy = ((i * 53) % 15) - 7;
      // Per soort rots (4 plaatjes) een eigen laagje (sinds 0.52.0, zuinig): dan worden de rotsen per plaatje na elkaar
      // getekend. Door elkaar kostte elke wissel een extra tekenbeurt (23 in plaats van 4).
      const beeld = uiterlijk.rots(scene, i).setDepth(diepte + (i % 4) * 0.001).setPosition(p.x + dx, p.y + dy).setRotation(((i * 71) % 628) / 100);
      this.lijst.push({ x: p.x + dx, y: p.y + dy, slagen: 0, beeld });
    });
  }

  /** De rots die het dichtst bij (x, y) ligt, binnen `bereik` (van de rand gemeten); anders null. */
  bij(x: number, y: number, bereik: number): Rots | null {
    let beste: Rots | null = null;
    let afstand = bereik + instellingen.steen.rotsStraal;
    for (const r of this.lijst) {
      const d = Math.hypot(r.x - x, r.y - y);
      if (d <= afstand) {
        afstand = d;
        beste = r;
      }
    }
    return beste;
  }

  /** Eén slag op een rots: hij schudt even. Geeft true als er nu een blok steen af valt. */
  hak(r: Rots, scene: Phaser.Scene): boolean {
    scene.tweens.killTweensOf(r.beeld);
    r.beeld.setPosition(r.x, r.y);
    scene.tweens.add({ targets: r.beeld, x: r.x + 1.5, duration: 40, yoyo: true, repeat: 1 });
    r.slagen++;
    if (r.slagen < instellingen.steen.slagenPerBlok) return false;
    r.slagen = 0;
    return true;
  }

  /**
   * Niemand loopt door een rots: schuif p (met deze straal) naar buiten. Snel: alleen rotsen vlakbij tellen, en p één keer
   * lezen (sinds 0.56.0: elke zombie doet dit elk beeld).
   */
  duwUit(p: { x: number; y: number }, straal: number): void {
    const rand = instellingen.steen.rotsStraal + straal;
    let { x, y } = p;
    for (const r of this.lijst) {
      const dx = x - r.x;
      if (dx > rand || dx < -rand) continue;
      const dy = y - r.y;
      if (dy > rand || dy < -rand) continue;
      const d = Math.hypot(dx, dy);
      if (d >= rand) continue;
      const nx = d > 0.01 ? dx / d : 1;
      const ny = d > 0.01 ? dy / d : 0;
      p.x = x = r.x + nx * rand;
      p.y = y = r.y + ny * rand;
    }
  }

  /** Opslaan: hoeveel slagen er per rots al op zitten (de rotsen zelf liggen vast op de kaart). */
  bewaar(): number[] {
    return this.lijst.map((r) => r.slagen);
  }

  laad(slagen: readonly number[] | undefined): void {
    this.lijst.forEach((r, i) => (r.slagen = slagen?.[i] ?? 0));
  }

  /** Game over: alles weer zoals aan het begin. */
  ruimOp(): void {
    for (const r of this.lijst) r.slagen = 0;
  }
}
