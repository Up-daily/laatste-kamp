// Munten op de grond. Een dode zombie laat ze vallen: ze springen weg en blijven liggen.
// 's Nachts vliegen munten binnen bereik van de held naar hem toe; bij de held tellen ze mee.
// Bij zonsopgang gaan alle liggende munten vanzelf naar de teller.
// Munten worden hergebruikt; er liggen er nooit meer dan instellingen.munten.maxTegelijk.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';

interface Punt {
  x: number;
  y: number;
}

interface Munt {
  beeld: Phaser.GameObjects.Image;
  staat: 'weg' | 'springt' | 'ligt' | 'vliegt';
  x: number;
  y: number;
  snelheid: number;
}

/** Wordt aangeroepen voor elke munt die bij de held (of bij zonsopgang bij de teller) aankomt. */
export type Opgepakt = (x: number, y: number) => void;

export class Munten {
  private readonly lijst: Munt[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  /** Een dode zombie op (x, y) laat `aantal` munten vallen. */
  laatVallen(x: number, y: number, aantal: number, opgepakt: Opgepakt): void {
    const [kort, ver] = instellingen.munten.wegspringen;
    for (let i = 0; i < aantal; i++) {
      const munt = this.vrijeMunt();
      if (!munt) {
        // Te veel munten op de grond: deze telt meteen mee, zodat er niets verloren gaat.
        opgepakt(x, y);
        continue;
      }
      const hoek = Math.random() * Math.PI * 2;
      const afstand = Phaser.Math.FloatBetween(kort, ver);
      munt.staat = 'springt';
      munt.x = x + Math.cos(hoek) * afstand;
      munt.y = y + Math.sin(hoek) * afstand;
      munt.snelheid = 0;
      munt.beeld.setPosition(x, y).setVisible(true).setActive(true).setScale(1).setAlpha(1);
      // Wegspringen: een boogje (groter worden = hoger in de lucht) en dan stil liggen.
      this.scene.tweens.add({ targets: munt.beeld, x: munt.x, y: munt.y, duration: 380, ease: 'Quad.easeOut' });
      this.scene.tweens.add({
        targets: munt.beeld,
        scale: 1.6,
        duration: 190,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (munt.staat === 'springt') munt.staat = 'ligt';
        },
      });
    }
  }

  /** Eén stap (alleen 's nachts). Munten binnen bereik van de levende held vliegen naar hem toe. */
  update(dt: number, held: Punt & { levend: boolean }, opgepakt: Opgepakt): void {
    const { pakBereik, vliegSnelheid } = instellingen.munten;
    for (const m of this.lijst) {
      if (m.staat === 'ligt' && held.levend && (m.x - held.x) ** 2 + (m.y - held.y) ** 2 < pakBereik * pakBereik) {
        m.staat = 'vliegt';
        m.snelheid = vliegSnelheid * 0.35;
      }
      if (m.staat !== 'vliegt') continue;
      // Steeds sneller naar de held toe.
      m.snelheid = Math.min(vliegSnelheid, m.snelheid + vliegSnelheid * 3 * dt);
      const dx = held.x - m.x;
      const dy = held.y - m.y;
      const afstand = Math.sqrt(dx * dx + dy * dy);
      const stap = m.snelheid * dt;
      if (afstand <= stap + 6) {
        this.weg(m);
        opgepakt(held.x, held.y);
        continue;
      }
      m.x += (dx / afstand) * stap;
      m.y += (dy / afstand) * stap;
      m.beeld.setPosition(m.x, m.y);
    }
  }

  /** Zonsopgang: alle munten die nog liggen (of onderweg zijn) gaan naar de teller. */
  allesNaarTeller(opgepakt: Opgepakt): number {
    let aantal = 0;
    for (const m of this.lijst) {
      if (m.staat === 'weg') continue;
      opgepakt(m.x, m.y);
      this.weg(m);
      aantal++;
    }
    return aantal;
  }

  /** Alle munten weg, zonder te tellen (opnieuw beginnen). */
  ruimOp(): void {
    for (const m of this.lijst) this.weg(m);
  }

  private vrijeMunt(): Munt | null {
    const vrij = this.lijst.find((m) => m.staat === 'weg');
    if (vrij) return vrij;
    if (this.lijst.length >= instellingen.munten.maxTegelijk) return null;
    const munt: Munt = { beeld: uiterlijk.munt(this.scene).setDepth(this.diepte), staat: 'weg', x: 0, y: 0, snelheid: 0 };
    this.lijst.push(munt);
    return munt;
  }

  private weg(m: Munt): void {
    m.staat = 'weg';
    this.scene.tweens.killTweensOf(m.beeld);
    m.beeld.setVisible(false).setActive(false);
  }
}
