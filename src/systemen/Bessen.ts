// Bessen (sinds 0.43.0, deel D): de bessenstruiken op de kaart, hun plaatjes en hun toestand (vol of geplukt). Een looter
// met "Bessen" of "Beide" plukt ze (Taken) en brengt ze als eten naar de proviand. De spelregels staan in struiken.ts.
// Zuinig: elke struik is één plaatje dat stil ligt; alleen bij plukken of teruggroeien wisselt het van plaatje.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { kaartRaster } from '../config/kaart';
import { landschap } from './landschap';
import type { Bos } from './Bos';
import { plaatsStruiken, pluk, groeiTerug, vol, type StruikStaat, type Punt } from './struiken';
import { struikPlaatje } from '../uiterlijk/vormen';

export interface Struik extends StruikStaat {
  beeld: Phaser.GameObjects.Image;
}

/** Het vaste toeval voor de plekken (elk spel dezelfde kaart). */
const ZAADJE = 4307;

export class Bessen {
  readonly lijst: Struik[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    diepte: number,
    bos: Bos,
    kamp: Punt,
  ) {
    const k = instellingen.kaart;
    const b = instellingen.bessen;
    const plekken = plaatsStruiken({
      aantal: b.aantal,
      zaadje: ZAADJE,
      breed: k.vakjesBreed * k.vakjeGrootte,
      hoog: k.vakjesHoog * k.vakjeGrootte,
      kamp,
      afstandKamp: b.afstandKamp,
      tussen: b.tussen,
      // In het bos (aan de rand: niet onder een kruin, dan zie je hem niet) of op een open plek; niet in het water of de
      // rots, niet tegen een stam, en te bereiken.
      kanHier: (x, y) => {
        const letter = kaartRaster[Math.floor(y / k.vakjeGrootte)]?.[Math.floor(x / k.vakjeGrootte)];
        if (letter !== 'B' && letter !== '.' && letter !== 'L') return false;
        if (landschap.raaktHard(x, y, b.maat + 8) || !landschap.bereikbaar(x, y)) return false;
        if (bos.onderKruin(x, y) || bos.boomBij(x, y, b.maat + 18)) return false;
        return true;
      },
    });
    const schaal = (b.maat * 2.4) / 152;
    for (const p of plekken) {
      const beeld = scene.add.image(p.x, p.y, struikPlaatje(scene, true)).setScale(schaal).setDepth(diepte);
      // Elke struik net anders gedraaid en gespiegeld (vast), zodat ze niet allemaal gelijk zijn.
      beeld.setFlipX(Math.round(p.x + p.y) % 2 === 0).setAngle(((p.x * 7 + p.y * 3) % 40) - 20);
      this.lijst.push({ x: p.x, y: p.y, geplukt: -1, beeld });
    }
  }

  /** De dichtstbijzijnde volle struik binnen `bereik` van (x, y), of null. Met `mag` alleen struiken die daaraan voldoen. */
  bij(x: number, y: number, bereik: number, mag?: (s: Struik) => boolean): Struik | null {
    let beste: Struik | null = null;
    let afstand = bereik * bereik;
    for (const s of this.lijst) {
      if (!vol(s)) continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      // (Eerst de afstand: `mag` kost meer.)
      if (d > afstand || (mag && !mag(s))) continue;
      afstand = d;
      beste = s;
    }
    return beste;
  }

  /** Zoveel struiken zitten er nu vol. */
  get aantalVol(): number {
    let n = 0;
    for (const s of this.lijst) if (vol(s)) n++;
    return n;
  }

  /** Plukken (op deze dag): hij is nu leeg. Geeft hoeveel eten het oplevert. */
  pluk(s: Struik, dag: number): number {
    const n = pluk(s, dag, instellingen.bessen.eten);
    if (n > 0) {
      this.toon(s);
      this.scene.tweens.add({ targets: s.beeld, scaleX: s.beeld.scaleX * 1.08, scaleY: s.beeld.scaleY * 0.94, duration: 90, yoyo: true });
    }
    return n;
  }

  /** Een nieuwe dag: wat lang genoeg geleden geplukt is, zit weer vol. */
  nieuweDag(dag: number): void {
    for (const s of this.lijst) {
      if (vol(s)) continue;
      if (groeiTerug(s, dag, instellingen.bessen.terugNaDagen)) this.toon(s);
    }
  }

  /** Testmenu en game over: alle struiken weer vol. */
  allesVol(): void {
    for (const s of this.lijst) {
      s.geplukt = -1;
      this.toon(s);
    }
  }

  private toon(s: Struik): void {
    s.beeld.setTexture(struikPlaatje(this.scene, vol(s)));
  }

  /** Opslaan: per struik de dag waarop hij geplukt is (-1: vol). De plekken liggen vast. */
  bewaar(): number[] {
    return this.lijst.map((s) => s.geplukt);
  }

  /** Laden. Klopt het aantal niet (een andere kaart), dan zitten ze allemaal vol: nooit vastlopen. */
  laad(lijst: unknown): void {
    const ok = Array.isArray(lijst) && lijst.length === this.lijst.length && lijst.every((x) => typeof x === 'number' && Number.isFinite(x));
    this.lijst.forEach((s, i) => {
      s.geplukt = ok ? Math.max(-1, Math.round((lijst as number[])[i])) : -1;
      this.toon(s);
    });
  }
}
