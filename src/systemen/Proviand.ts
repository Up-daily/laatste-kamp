// De proviand (sinds 0.15.0): hier wordt het eten van het kamp bewaard.
// - Je begint met een kleine, gratis proviandkist bij het vuur. Later bouw je (met hout) een proviandhut met meer
//   ruimte: je plaatst hem als bouwtekening (zoals een tent), en als hij af is verhuist het eten erheen en verdwijnt de
//   kist. Er is altijd precies één proviand.
// - De held houdt een eigen voorraad blikjes op zak (sinds 0.15.1, hooguit 2): daar eet hij uit als hij honger heeft.
//   Buit-eten dat daar niet meer in past, neemt hij mee en legt hij vanzelf in de proviand als hij erlangs komt. Heeft
//   hij daar minder dan 2 eigen blikjes, dan pakt hij er vanzelf bij. Heeft hij niets, honger, en staat hij erbij, dan
//   eet hij eruit.
// - Overlevenden lopen elke ochtend naar de proviand, eten daar, en gaan terug naar hun tent (Overlevenden.ts).
// - De proviand is vast (je loopt eromheen), met een vrije strook vóór de ingang (rechts in zijn eigen assenstelsel),
//   en kan in elke hoek staan (zoals de andere gebouwen). Wegduwen en omlopen gaan via de tenten (vastVlak.ts).
// - Bij game over blijft de kist (leeg) op zijn plek bij het vuur; een hut verdwijnt, net als alle bouwwerken.
// - Sinds 0.54.0 slaan zombies een proviandhut of keuken kapot als hij op hun weg naar het vuur staat. Dan staat op die plek
//   weer de kist, met zoveel eten als erin past (de rest ligt ernaast op de grond), en een tekening om hem weer op te
//   bouwen. De kist zelf gaat nooit kapot.
// - De keuken (sinds 0.44.0, deel E): de proviandhut uitbouwen (weer als bouwtekening, van hout). Groter (3 x 2), met
//   meer eten en 's avonds 8 plekken aan tafel (zie zitPlek en Overlevenden). Het eten verhuist mee, de hut verdwijnt.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type ProviandBeeld } from '../uiterlijk/uiterlijk';
import { type Gedraaid, wereld, omhulsel, totGedraaid, totIngang } from './draai';
import type { VastDeel } from './vastVlak';
import { maatVan } from './gebouwMaat';

interface Punt {
  x: number;
  y: number;
}

export type ProviandSoort = 'kist' | 'hut' | 'keuken';

/** De maat (gebouwMaten) van een soort proviand. */
function maatSoort(soort: ProviandSoort): 'kist' | 'proviand' | 'keuken' {
  return soort === 'kist' ? 'kist' : soort === 'keuken' ? 'keuken' : 'proviand';
}

/**
 * De plekken aan tafel in de keuken (sinds 0.44.0), in het eigen assenstelsel van het gebouw: twee tafels (y = -46 en
 * 46), elk met vier krukjes (zie keuken in gebouwVerf). `hoek`: waar hij naar kijkt (naar de tafel).
 */
const KEUKEN_ZIT: readonly { x: number; y: number; hoek: number }[] = [-46, 46].flatMap((c) => [
  { x: 14, y: c - 19, hoek: Math.PI / 2 },
  { x: 42, y: c - 19, hoek: Math.PI / 2 },
  { x: 14, y: c + 19, hoek: -Math.PI / 2 },
  { x: 42, y: c + 19, hoek: -Math.PI / 2 },
]);

export class Proviand {
  soort: ProviandSoort = 'kist';
  /** Zoveel eten ligt erin. */
  eten = 0;
  /** Het leven van het gebouw zelf (sinds 0.24.0, voor herstellen; sinds 0.43.0: de kist 40, de hut 80; zie gebouwLeven). */
  readonly heel: { leven: number; max: number } = { leven: instellingen.herstel.proviandLeven, max: instellingen.herstel.proviandLeven };
  /** Het gebouw als vast deel (voor botsen en bouwen). Altijd precies één. */
  readonly vast: VastDeel[] = [];
  /** De kist staat op de plek van een kapotte hut of keuken (sinds 0.54.0), niet bij het vuur. */
  private verplaatst = false;
  private beeld: ProviandBeeld;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    private readonly kistX: number,
    private readonly kistY: number,
  ) {
    this.vast.push(this.deel('kist', kistX, kistY, 0));
    this.beeld = this.maakBeeld('kist', kistX, kistY, 0);
  }

  /** Zoveel eten past erin. */
  get max(): number {
    return instellingen.proviand[this.soort].eten;
  }

  /** De gedraaide rechthoek (met de strook): daar kan niets anders gebouwd worden. */
  get draai(): Gedraaid {
    return this.vast[0].draai;
  }

  /** Het plaatje (voor schade: donkerder en scheuren, sinds 0.24.0). */
  get plaatje(): Phaser.GameObjects.Container {
    return this.beeld.beeld;
  }


  /** Het midden van het gebouw zelf (voor meldingen en het vliegende blikje). */
  get midden(): Punt {
    return { x: this.draai.cx, y: this.draai.cy };
  }

  /** Is p (met `bereik` speling) bij de proviand? */
  bij(p: Punt, bereik: number = instellingen.proviand.legBereik): boolean {
    return totGedraaid(p.x, p.y, this.draai) <= bereik;
  }

  /** Staat p (met `bereik` speling) bij de ingang, aan de voorkant (sinds 0.24.0)? */
  bijIngang(p: Punt, bereik: number = instellingen.proviand.legBereik): boolean {
    return totIngang(p.x, p.y, this.draai, instellingen.proviand.ingangStrook) <= bereik;
  }

  /** Eten erin leggen, zoveel als past. Geeft hoeveel erin ging. */
  leg(aantal: number): number {
    const erin = Math.max(0, Math.min(aantal, this.max - this.eten));
    if (erin > 0) this.zet(this.eten + erin);
    return erin;
  }

  /** Eén eten eruit halen om op te eten. Geeft false als hij leeg is. */
  pak(): boolean {
    if (this.eten <= 0) return false;
    this.zet(this.eten - 1);
    return true;
  }

  /** Waar een overlevende (nummer `n`) staat als hij komt eten: vóór de ingang, naast elkaar in een rijtje. */
  standPlek(n: number): Punt {
    const d = this.draai;
    const rij = n % 4;
    const breedte = d.lby - d.lay;
    return wereld(d.lbx + 14 + Math.floor(n / 4) * 18, d.lay + ((rij + 0.5) / 4) * breedte, d);
  }

  /** De ingang: midden in de vrije strook vóór de deur (sinds 0.44.0, om de keuken in en uit te gaan). */
  ingangPlek(): Punt {
    const d = this.draai;
    return wereld((this.vast[0].vastLbx + d.lbx) / 2, 0, d);
  }

  /** Plek `i` aan tafel in de keuken (sinds 0.44.0), met de richting waarin hij kijkt. */
  zitPlek(i: number): { x: number; y: number; hoek: number } {
    const d = this.draai;
    const z = KEUKEN_ZIT[i % KEUKEN_ZIT.length];
    const p = wereld(z.x, z.y, d);
    return { x: p.x, y: p.y, hoek: z.hoek + d.hoek };
  }

  /**
   * De keuken is af (sinds 0.44.0, deel E: de proviandhut uitgebouwd, van hout): het eten verhuist erheen en de hut
   * verdwijnt (zoals de kist toen de hut af was).
   */
  wordtKeuken(x: number, y: number, hoek: number): void {
    this.beeld.beeld.destroy();
    this.verplaatst = false;
    this.soort = 'keuken';
    this.vast[0] = this.deel('keuken', x, y, hoek);
    this.beeld = this.maakBeeld('keuken', x, y, hoek);
    this.heel.max = instellingen.herstel.keukenLeven;
    this.heel.leven = this.heel.max;
    this.zet(Math.min(this.eten, this.max));
  }

  /** De hut is af (gebouwd van hout): het eten verhuist erheen en de kist verdwijnt. */
  wordtHut(x: number, y: number, hoek: number): void {
    this.beeld.beeld.destroy();
    this.verplaatst = false;
    this.soort = 'hut';
    this.vast[0] = this.deel('hut', x, y, hoek);
    this.beeld = this.maakBeeld('hut', x, y, hoek);
    this.heel.max = instellingen.herstel.proviandHutLeven;
    this.heel.leven = this.heel.max;
    this.zet(Math.min(this.eten, this.max));
  }

  /**
   * Zombies sloegen de hut of de keuken kapot (sinds 0.54.0, deel A): op die plek staat weer de kist, met zoveel eten als
   * erin past. Geeft hoeveel eten er niet in past.
   */
  slaKapot(): number {
    if (this.soort === 'kist') return 0;
    const d = this.draai;
    const eten = this.eten;
    this.zetKist(d.cx, d.cy, d.hoek);
    this.verplaatst = true;
    this.zet(Math.min(eten, this.max));
    return eten - this.eten;
  }

  /** De kist (heel) op deze plek, in plaats van wat er stond. */
  private zetKist(x: number, y: number, hoek: number): void {
    this.beeld.beeld.destroy();
    this.soort = 'kist';
    this.vast[0] = this.deel('kist', x, y, hoek);
    this.beeld = this.maakBeeld('kist', x, y, hoek);
    this.heel.max = instellingen.herstel.proviandLeven;
    this.heel.leven = this.heel.max;
  }

  /** Opslaan (sinds 0.25.0). */
  bewaar(): { soort: ProviandSoort; cx: number; cy: number; hoek: number; eten: number; leven: number; verplaatst?: boolean } {
    const d = this.draai;
    return { soort: this.soort, cx: d.cx, cy: d.cy, hoek: d.hoek, eten: this.eten, leven: this.heel.leven, ...(this.verplaatst ? { verplaatst: true } : {}) };
  }

  /** Een opgeslagen spel: kist of hut (op zijn plek), met het eten en de schade van toen. */
  laad(s: { soort: ProviandSoort; cx: number; cy: number; hoek: number; eten: number; leven: number; verplaatst?: boolean }): void {
    this.ruimOp();
    if (s.soort === 'hut') this.wordtHut(s.cx, s.cy, s.hoek);
    else if (s.soort === 'keuken') this.wordtKeuken(s.cx, s.cy, s.hoek);
    else if (s.verplaatst === true) {
      this.zetKist(s.cx, s.cy, s.hoek);
      this.verplaatst = true;
    }
    this.zet(Math.max(0, Math.min(this.max, Math.round(s.eten))));
    this.heel.leven = Math.min(this.heel.max, Math.max(1, s.leven));
  }

  /** Testmenu: alles eruit. */
  leeg(): void {
    this.zet(0);
  }

  /** Game over: weer de kist bij het vuur, leeg (besluit 15, zoals je eigen tent). */
  ruimOp(): void {
    if (this.soort !== 'kist' || this.verplaatst) this.zetKist(this.kistX, this.kistY, 0);
    this.verplaatst = false;
    this.heel.max = instellingen.herstel.proviandLeven;
    this.heel.leven = this.heel.max;
    this.zet(0);
  }

  private zet(eten: number): void {
    this.eten = eten;
    this.beeld.zetEten(eten, this.max);
  }

  /** Het gebouw als gedraaide rechthoek: het draaipunt is het midden van het gebouw zelf, de strook ligt rechts. */
  private deel(soort: ProviandSoort, x: number, y: number, hoek: number): VastDeel {
    const { diep: breedte, breed: hoogte } = maatVan(maatSoort(soort));
    const draai: Gedraaid = { cx: x, cy: y, hoek, lax: -breedte / 2, lay: -hoogte / 2, lbx: breedte / 2 + instellingen.proviand.ingangStrook, lby: hoogte / 2 };
    return { ...omhulsel(draai), draai, vastLbx: breedte / 2 };
  }

  private maakBeeld(soort: ProviandSoort, x: number, y: number, hoek: number): ProviandBeeld {
    const beeld = uiterlijk.proviand(this.scene, soort, hoek);
    beeld.beeld.setPosition(x, y).setRotation(hoek).setDepth(this.diepte);
    // Een drempel vóór de ingang (sinds 0.24.0): zo zie je waar de voorkant is.
    const { diep: breedte, breed: hoogte } = maatVan(maatSoort(soort));
    const drempel = uiterlijk.drempel(this.scene, Math.min(34, hoogte * 0.5)).setPosition(breedte / 2 + 3.5, 0);
    beeld.beeld.add(drempel);
    return beeld;
  }
}
