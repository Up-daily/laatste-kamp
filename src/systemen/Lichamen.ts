// Dode zombies blijven liggen tot de dag. Overdag kun je ze doorzoeken (looten); daarna verdwijnen ze.
// Wat bij het begin van de nacht nog ligt, verdwijnt ook.
// Lichamen worden hergebruikt: er liggen er nooit meer dan instellingen.zombies.maxLichamen (de oudste verdwijnt dan).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { zombieSoorten, type ZombieNaam } from '../config/zombies';
import type { BewaardLichaam } from './bewaren';
import { zeldzaamheden, type Zeldzaamheid } from '../config/wapens';
import { VOORWERP_NAMEN, type Voorwerp } from './voorwerpen';
import { leesVoorwerp } from './uitrusting';
import { bundelPlaatje } from '../uiterlijk/vormen';

/** Een zeldzaamheid uit een opgeslagen spel (onbekend of ontbrekend: gewoon). */
export function leesZeld(s: unknown): Zeldzaamheid {
  return zeldzaamheden.includes(s as Zeldzaamheid) ? (s as Zeldzaamheid) : 'gewoon';
}

/** Eén lichaam op de grond. */
export interface Lichaam {
  x: number;
  y: number;
  soort: ZombieNaam;
  /** Zoveel kogels zitten er nog in. */
  kogels: number;
  /** Zoveel eten (blikjes) zit er nog in (B3). */
  eten: number;
  /** Zoveel lappen zitten erin (B5). De held neemt ze altijd allemaal mee. */
  lappen: number;
  /** Sinds 0.21.0: een hakbijl of een pistool zit erin (zeldzame buit). */
  bijl: boolean;
  pistool: boolean;
  /** Sinds 0.30.0: hoe zeldzaam die hakbijl en dat pistool zijn. */
  bijlZeld: Zeldzaamheid;
  pistoolZeld: Zeldzaamheid;
  /** Sinds 0.30.0: een lantaarn zit erin (de zeldzaamheid), of null. */
  lantaarn: Zeldzaamheid | null;
  /** Sinds 0.31.0: een radio zit erin (zeldzame buit, voor een wachter). */
  radio: boolean;
  /** Sinds 0.41.0 (deel B): andere voorwerpen die erin zitten (sniper, demper, mes, hamer, kleding, schep, en meer). */
  extra: Voorwerp[];
  /** Al doorzocht (munten en voorwerpen zijn eruit; er zitten alleen nog kogels in, want de held was vol). */
  doorzocht: boolean;
  /**
   * Sinds 0.42.0 (deel C): schroot dat er nog in zit (de eerste keer doorzoeken bepaalt hoeveel; wat niet in de
   * draagruimte past, blijft liggen).
   */
  schroot: number;
  /**
   * Sinds 0.42.0: een bundeltje dat iemand heeft neergelegd (laten vallen, of de held viel neer), geen lichaam. Het
   * blijft liggen tot iemand het oppakt (het telt niet mee voor het hoogste aantal lichamen).
   */
  bundel: boolean;
  beeld: Phaser.GameObjects.Container | Phaser.GameObjects.Image;
}

export class Lichamen {
  /** De lichamen die er nu liggen, de oudste eerst. */
  readonly lijst: Lichaam[] = [];
  /** Opgeruimde lichamen, klaar voor hergebruik. */
  private readonly vrij: Lichaam[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  get aantal(): number {
    return this.lijst.length;
  }

  /** Het lichaam dat het dichtst bij (x, y) ligt, binnen `bereik`; anders null. */
  dichtstbij(x: number, y: number, bereik: number, mag?: (l: Lichaam) => boolean): Lichaam | null {
    let beste: Lichaam | null = null;
    let afstand = bereik * bereik;
    for (const l of this.lijst) {
      const d = (l.x - x) ** 2 + (l.y - y) ** 2;
      // (Eerst de afstand: `mag` kost meer.)
      if (d > afstand || (mag && !mag(l))) continue;
      afstand = d;
      beste = l;
    }
    return beste;
  }

  /** Een zombie valt dood neer op (x, y); hij viel in richting `hoek`. */
  leg(x: number, y: number, hoek: number, soort: ZombieNaam, kogels: number, eten = 0, lappen = 0): Lichaam {
    // (Een neergelegd bundeltje telt niet mee en verdwijnt zo nooit.)
    if (this.lijst.length >= instellingen.zombies.maxLichamen) {
      const oudste = this.lijst.find((l) => !l.bundel);
      if (oudste) this.weg(oudste);
    }
    const hergebruik = this.vrij.findIndex((l) => l.soort === soort);
    let lichaam = hergebruik >= 0 ? this.vrij.splice(hergebruik, 1)[0] : undefined;
    if (!lichaam) {
      lichaam = { x, y, soort, kogels, eten, lappen, bijl: false, pistool: false, bijlZeld: 'gewoon', pistoolZeld: 'gewoon', lantaarn: null, radio: false, extra: [], doorzocht: false, schroot: 0, bundel: false, beeld: uiterlijk.lichaam(this.scene, zombieSoorten[soort].kleur).setDepth(this.diepte) };
    }
    lichaam.schroot = 0;
    lichaam.bundel = false;
    lichaam.x = x;
    lichaam.y = y;
    lichaam.kogels = kogels;
    lichaam.eten = eten;
    lichaam.lappen = lappen;
    lichaam.bijl = false;
    lichaam.pistool = false;
    lichaam.bijlZeld = 'gewoon';
    lichaam.pistoolZeld = 'gewoon';
    lichaam.lantaarn = null;
    lichaam.radio = false;
    lichaam.extra = [];
    lichaam.doorzocht = false;
    // Neervallen: even doorschuiven in de richting van de klap, en dan stil liggen. Zo groot als zijn soort (sinds 0.37.0).
    const maat = zombieSoorten[soort].maat;
    lichaam.beeld.setPosition(x, y).setRotation(hoek).setVisible(true).setAlpha(0).setScale(1.15 * maat);
    this.scene.tweens.add({
      targets: lichaam.beeld,
      x: x + Math.cos(hoek) * 6,
      y: y + Math.sin(hoek) * 6,
      alpha: 1,
      scale: maat,
      duration: 220,
      ease: 'Quad.easeOut',
    });
    this.lijst.push(lichaam);
    return lichaam;
  }

  /**
   * Een bundeltje neerleggen (sinds 0.42.0): eten, lappen, schroot (en eventueel kogels) waar iemand het liet vallen.
   * Het is al "doorzocht" (er komen geen munten of voorwerpen bij). Oppakken gaat zoals looten, maar sneller.
   */
  legBundel(x: number, y: number, inhoud: { eten?: number; lappen?: number; schroot?: number; kogels?: number }): Lichaam {
    const beeld = this.scene.add.image(x, y, bundelPlaatje(this.scene)).setScale(0.34).setDepth(this.diepte).setRotation(Math.random() * 0.6 - 0.3);
    const l: Lichaam = { x, y, soort: 'loper', kogels: inhoud.kogels ?? 0, eten: inhoud.eten ?? 0, lappen: inhoud.lappen ?? 0, bijl: false, pistool: false, bijlZeld: 'gewoon', pistoolZeld: 'gewoon', lantaarn: null, radio: false, extra: [], doorzocht: true, schroot: inhoud.schroot ?? 0, bundel: true, beeld };
    this.lijst.push(l);
    return l;
  }

  /** Is er niets meer in te vinden (dan verdwijnt het)? */
  static leeg(l: Lichaam): boolean {
    return l.doorzocht && l.kogels <= 0 && l.eten <= 0 && l.lappen <= 0 && l.schroot <= 0;
  }

  /** Eén lichaam weghalen (na het looten). */
  weg(lichaam: Lichaam): void {
    const plek = this.lijst.indexOf(lichaam);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    this.scene.tweens.killTweensOf(lichaam.beeld);
    // (Een bundeltje wordt niet hergebruikt: weg ermee.)
    if (lichaam.bundel) {
      lichaam.beeld.destroy();
      return;
    }
    lichaam.beeld.setVisible(false);
    this.vrij.push(lichaam);
  }

  /** Opslaan (sinds 0.25.0): de lichamen die er nog liggen (overdag, om te looten); 's nachts alleen de bundeltjes. */
  bewaar(alleenBundels = false): BewaardLichaam[] {
    return this.lijst.filter((l) => !alleenBundels || l.bundel).map((l) => ({ x: Math.round(l.x), y: Math.round(l.y), soort: l.soort, kogels: l.kogels, eten: l.eten, lappen: l.lappen, bijl: l.bijl, pistool: l.pistool, doorzocht: l.doorzocht, bijlZeld: l.bijlZeld, pistoolZeld: l.pistoolZeld, lantaarn: l.lantaarn, radio: l.radio || undefined, schroot: l.schroot || undefined, bundel: l.bundel || undefined, extra: l.extra.length > 0 ? l.extra.map((v) => ({ naam: v.naam, zeld: v.zeld })) : undefined }));
  }

  /** Een opgeslagen spel: de lichamen weer neerleggen, met wat erin zat (met `alleenBundels`: 's nachts). */
  laad(lijst: readonly BewaardLichaam[], alleenBundels = false): void {
    this.ruimOp();
    for (const s of lijst) {
      if (!(s.soort in zombieSoorten)) continue;
      if (alleenBundels && s.bundel !== true) continue;
      // Een bundeltje (sinds 0.42.0).
      if (s.bundel === true) {
        this.legBundel(s.x, s.y, { eten: s.eten, lappen: s.lappen, schroot: typeof s.schroot === 'number' ? s.schroot : 0, kogels: s.kogels });
        continue;
      }
      const l = this.leg(s.x, s.y, Math.random() * Math.PI * 2, s.soort as ZombieNaam, s.kogels, s.eten, s.lappen);
      l.bijl = s.bijl;
      l.pistool = s.pistool;
      l.bijlZeld = leesZeld(s.bijlZeld);
      l.pistoolZeld = leesZeld(s.pistoolZeld);
      l.lantaarn = s.lantaarn ? leesZeld(s.lantaarn) : null;
      l.radio = s.radio === true;
      // (Sinds 0.41.0; ontbreekt in oudere spellen.)
      if (Array.isArray(s.extra)) for (const x of s.extra) {
        const v = leesVoorwerp(x, VOORWERP_NAMEN);
        if (v) l.extra.push(v);
      }
      l.doorzocht = s.doorzocht;
      l.schroot = typeof s.schroot === 'number' ? Math.max(0, s.schroot) : 0;
    }
  }

  /** Alle lichamen weg; met `bundelsBlijven` (het begin van de nacht, sinds 0.42.0) blijven neergelegde bundeltjes. */
  ruimOp(bundelsBlijven = false): void {
    for (let i = this.lijst.length - 1; i >= 0; i--) if (!bundelsBlijven || !this.lijst[i].bundel) this.weg(this.lijst[i]);
  }
}
