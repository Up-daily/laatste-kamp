// Stammen op de grond (stap K7): een omgehakte boom laat een paar stammen achter.
// Oppakken (K8): de held staat stil bij een stam en er loopt een balkje vol; dan draagt hij hem op zijn rug.

import Phaser from 'phaser';
import { landschap } from './landschap';
import { uiterlijk } from '../uiterlijk/uiterlijk';

export interface Stam {
  x: number;
  y: number;
  beeld: Phaser.GameObjects.Image;
  /** Een blok steen (sinds 0.26.0) in plaats van een stam: zelfde manier van oppakken, dragen en neerleggen. */
  steen?: boolean;
}

export class Stammen {
  readonly lijst: Stam[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  get aantal(): number {
    return this.lijst.length;
  }

  /**
   * De stam die het dichtst bij (x, y) ligt, binnen `bereik`; anders null. Met `steen` alleen een blok steen (true) of alleen
   * een stam hout (false); zonder allebei.
   */
  dichtstbij(x: number, y: number, bereik: number, steen?: boolean): Stam | null {
    let beste: Stam | null = null;
    let afstand = bereik * bereik;
    for (const s of this.lijst) {
      if (steen !== undefined && !!s.steen !== steen) continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d <= afstand) {
        afstand = d;
        beste = s;
      }
    }
    return beste;
  }

  /** Een stam oppakken: hij is weg van de grond. */
  pak(stam: Stam): void {
    const plek = this.lijst.indexOf(stam);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    this.scene.tweens.killTweensOf(stam.beeld);
    stam.beeld.destroy();
  }

  /** Hout dat terugkomt (een bouwwerk afgebroken): zoveel stammen kriskras rond (x, y). */
  strooi(x: number, y: number, aantal: number): void {
    for (let i = 0; i < aantal; i++) {
      const hoek = (i / Math.max(1, aantal)) * Math.PI * 2 + Math.random() * 0.6;
      const afstand = 10 + Math.random() * 22 + Math.floor(i / 8) * 12;
      const sx = x + Math.cos(hoek) * afstand;
      const sy = y + Math.sin(hoek) * afstand;
      const beeld = uiterlijk.stam(this.scene).setDepth(this.diepte).setPosition(sx, sy).setRotation(Math.random() * Math.PI).setAlpha(0);
      this.scene.tweens.add({ targets: beeld, alpha: 1, delay: i * 30, duration: 200 });
      this.lijst.push({ x: sx, y: sy, beeld });
    }
  }

  /** Opslaan (sinds 0.25.0): de stammen op de grond als [x, y, draaiing], een blok steen met een 1 erachter (0.26.0). */
  bewaar(): number[][] {
    return this.lijst.map((s) => {
      const r = [Math.round(s.x), Math.round(s.y), Math.round(s.beeld.rotation * 100) / 100];
      if (s.steen) r.push(1);
      return r;
    });
  }

  /** Blokken steen (sinds 0.26.0): een rots is gehakt of een stenen bouwwerk afgebroken. Kriskras rond (x, y). */
  legSteen(x: number, y: number, aantal: number): void {
    for (let i = 0; i < aantal; i++) {
      const hoek = Math.random() * Math.PI * 2;
      const afstand = 26 + Math.random() * 14 + Math.floor(i / 6) * 10;
      const plek = { x: x + Math.cos(hoek) * afstand, y: y + Math.sin(hoek) * afstand };
      landschap.duwUit(plek, 12);
      const beeld = uiterlijk.steenBlok(this.scene).setDepth(this.diepte).setPosition(plek.x, plek.y).setRotation(Math.random() * Math.PI).setAlpha(0);
      this.scene.tweens.add({ targets: beeld, alpha: 1, delay: i * 30, duration: 180 });
      this.lijst.push({ x: plek.x, y: plek.y, beeld, steen: true });
    }
  }

  /** Een opgeslagen spel: de stammen weer op hun plek. */
  laad(lijst: readonly (readonly number[])[]): void {
    this.ruimOp();
    for (const [x, y, draai, steen] of lijst) {
      const beeld = (steen ? uiterlijk.steenBlok(this.scene) : uiterlijk.stam(this.scene)).setDepth(this.diepte).setPosition(x, y).setRotation(draai);
      this.lijst.push(steen ? { x, y, beeld, steen: true } : { x, y, beeld });
    }
  }

  /** Alle stammen weg (na game over is de kaart weer zoals aan het begin). */
  ruimOp(): void {
    for (const stam of this.lijst) stam.beeld.destroy();
    this.lijst.length = 0;
  }

  /** Een boom is op (x, y) omgevallen in richting `hoek`: leg er zoveel stammen neer, op een rijtje die kant op. */
  leg(x: number, y: number, hoek: number, aantal: number): void {
    for (let i = 0; i < aantal; i++) {
      const afstand = 14 + i * 11;
      const zij = (i % 2 === 0 ? 1 : -1) * Phaser.Math.FloatBetween(2, 7);
      const plek = { x: x + Math.cos(hoek) * afstand - Math.sin(hoek) * zij, y: y + Math.sin(hoek) * afstand + Math.cos(hoek) * zij };
      // Niet in de rivier of op een berg (sinds 0.26.0): dan rolt hij naar de kant.
      landschap.duwUit(plek, 16);
      const sx = plek.x;
      const sy = plek.y;
      const beeld = uiterlijk
        .stam(this.scene)
        .setDepth(this.diepte)
        .setPosition(sx, sy)
        .setRotation(hoek + Math.PI / 2 + Phaser.Math.FloatBetween(-0.35, 0.35))
        .setAlpha(0);
      // Rollen even na en komen dan stil te liggen.
      this.scene.tweens.add({ targets: beeld, alpha: 1, delay: 450 + i * 60, duration: 200 });
      this.lijst.push({ x: sx, y: sy, beeld });
    }
  }
}
