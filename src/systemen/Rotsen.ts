// Rotsen (sinds 0.26.0, stap K20): bij de bergen liggen rotsen. Met een houweel (sinds 0.58.0; eerst de hakbijl) hak je er
// blokken steen uit: elke instellingen.steen.slagenPerBlok slagen valt er een blok naast. Een rots raakt op (sinds 0.58.0):
// hij wordt langzaam kleiner, en na instellingen.steen.perRots blokken is hij weg (zie steenregels.ts). Hij groeit niet
// terug; een nieuw spel begint weer met alle rotsen.
// Een rots is vast: niemand loopt erdoorheen (de held, overlevenden en zombies schuiven eromheen).
// Zuinig: de rotsen liggen stil (één plaatje elk, één keer neergezet); alleen bij een slag schudt er één even.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { landschap } from './landschap';
import { rotsIsOp, rotsMaat, steenInRots, steenUitRots } from './steenregels';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Rots {
  x: number;
  y: number;
  /** Zoveel slagen zijn er in totaal al op gedaan (zie steenregels.ts). */
  slagen: number;
  beeld: Phaser.GameObjects.Image;
}

export class Rotsen {
  /** De rotsen die er nog zijn (wat op is, staat er niet meer in). */
  readonly lijst: Rots[] = [];
  /** Alle rotsen van de kaart, altijd in dezelfde volgorde (voor het opslaan). */
  private readonly alle: Rots[] = [];
  /** De gewone maat van elk plaatje. */
  private readonly maat = new Map<Rots, number>();
  /** Er is een rots verdwenen (op), of ze zijn er weer allemaal (een nieuw spel): SpelScene laat de routes opnieuw uitrekenen. */
  veranderd: () => void = () => {};

  constructor(scene: Phaser.Scene, diepte: number) {
    landschap.rotsVakjes.forEach((p, i) => {
      // Een vaste, kleine verschuiving per rots (zodat ze niet precies op het raster liggen).
      const dx = ((i * 37) % 17) - 8;
      const dy = ((i * 53) % 15) - 7;
      // Per soort rots (4 plaatjes) een eigen laagje (sinds 0.52.0, zuinig): dan worden de rotsen per plaatje na elkaar
      // getekend. Door elkaar kostte elke wissel een extra tekenbeurt (23 in plaats van 4).
      const beeld = uiterlijk.rots(scene, i).setDepth(diepte + (i % 4) * 0.001).setPosition(p.x + dx, p.y + dy).setRotation(((i * 71) % 628) / 100);
      const r: Rots = { x: p.x + dx, y: p.y + dy, slagen: 0, beeld };
      this.alle.push(r);
      this.lijst.push(r);
      this.maat.set(r, beeld.scaleX);
    });
  }

  /** Zoveel steen zit er nog in alle rotsen samen. */
  get steenOver(): number {
    let n = 0;
    for (const r of this.lijst) n += steenInRots(r.slagen);
    return n;
  }

  /** Het plaatje zo groot als er nog steen in zit. */
  private toon(r: Rots): void {
    r.beeld.setScale((this.maat.get(r) ?? 1) * rotsMaat(r.slagen));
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

  /** Eén slag op een rots: hij schudt even. Geeft true als er nu een blok steen af valt. Was dat het laatste, dan is hij weg. */
  hak(r: Rots, scene: Phaser.Scene): boolean {
    const plek = this.lijst.indexOf(r);
    if (plek < 0) return false;
    scene.tweens.killTweensOf(r.beeld);
    r.beeld.setPosition(r.x, r.y);
    const voor = steenUitRots(r.slagen);
    r.slagen++;
    const blok = steenUitRots(r.slagen) > voor;
    if (blok) this.toon(r);
    if (rotsIsOp(r.slagen)) {
      this.lijst.splice(plek, 1);
      // Het laatste brok valt uit elkaar.
      scene.tweens.add({ targets: r.beeld, alpha: 0, scale: r.beeld.scaleX * 0.4, duration: 260, ease: 'Quad.easeIn', onComplete: () => r.beeld.setVisible(false) });
      this.veranderd();
    } else {
      scene.tweens.add({ targets: r.beeld, x: r.x + 1.5, duration: 40, yoyo: true, repeat: 1 });
    }
    return blok;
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

  /**
   * Opslaan: hoeveel slagen er per rots al op zitten (de rotsen zelf liggen vast op de kaart). Een spel van voor 0.58.0 heeft
   * hier alleen de slagen sinds het laatste blok (0 tot 4): dan zijn alle rotsen nog zo goed als heel.
   */
  bewaar(): number[] {
    return this.alle.map((r) => r.slagen);
  }

  laad(slagen: readonly number[] | undefined): void {
    this.zet((i) => {
      const n = slagen?.[i];
      return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    });
  }

  /** Game over: alle rotsen weer heel. */
  ruimOp(): void {
    this.zet(() => 0);
  }

  /** Elke rots zijn aantal slagen geven, en daaruit opnieuw bepalen welke er nog zijn. */
  private zet(slagenVan: (i: number) => number): void {
    this.lijst.length = 0;
    this.alle.forEach((r, i) => {
      r.slagen = slagenVan(i);
      r.beeld.scene?.tweens.killTweensOf(r.beeld);
      const op = rotsIsOp(r.slagen);
      r.beeld.setPosition(r.x, r.y).setAlpha(1).setVisible(!op);
      this.toon(r);
      if (!op) this.lijst.push(r);
    });
    this.veranderd();
  }
}
