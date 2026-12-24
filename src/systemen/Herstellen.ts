// Herstellen (stap K11, sinds 0.24.0; sinds 0.43.0 met de hamer): wat er beschadigd is, het herstellen zelf (een vliegend
// stuk hout of steen, geluid) en hoe je de schade ziet. De spelregels (hoeveel leven per stuk met welke hamer, wanneer is
// iets heel genoeg) staan in herstel.ts.
// - Bouwwerken die af zijn (muur, poort, gebouwen, losse fakkels), tenten en de proviand kunnen beschadigd zijn.
// - Zuinig: alleen wat beschadigd is, staat in een lijstje. Is niets beschadigd, dan kost herstellen per beeld niets.
//   Dingen die intussen weg of heel zijn, vallen er vanzelf uit als iemand het lijstje bekijkt.
// - Schade zie je zonder levensbalk: het hout wordt donkerder en er komen scheuren in (vaste plaatjes, niets per beeld).
//   Tik je overdag (of in de bouwstand) op een bouwwerk, dan zie je een paar seconden zijn leven.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { palet, mengGetal } from '../stijl/palet';
import { geluid } from './Geluid';
import { type Heelheid, type HerstelStof, herstelMet, minstePer, schadeTrap, stukkenNodig } from './herstel';
import { VERBRUIK } from './verbruik';
import { totGedraaid } from './draai';
import { strookVan, type Bouwwerk, type Bouwwerken } from './Bouwwerken';
import type { Tent, Tenten } from './Tenten';
import type { Proviand } from './Proviand';

interface Punt {
  x: number;
  y: number;
}

/** Iets wat je kunt herstellen. */
export type HerstelDoel = Bouwwerk | Tent | Proviand;

/** De tint per schadetrap (vermenigvuldigd met het plaatje: hoe hoger, hoe donkerder). */
const TINT = [0, mengGetal(palet.wit, palet.beton, 0.22), mengGetal(palet.wit, palet.beton, 0.42), mengGetal(palet.wit, palet.beton, 0.6)];

export class Herstellen {
  private readonly beschadigd = new Set<HerstelDoel>();
  private levenBalk: Phaser.GameObjects.Graphics | null = null;
  private levenKlok: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bouw: Bouwwerken,
    private readonly tenten: Tenten,
    private readonly proviand: Proviand,
  ) {}

  // ---------------------------------------------------------------- regels

  private isProviand(d: HerstelDoel): d is Proviand {
    return d === this.proviand;
  }

  private isTent(d: HerstelDoel): d is Tent {
    return 'slaapplekken' in d;
  }

  /** Het leven van dit doel. */
  heelheid(d: HerstelDoel): Heelheid {
    return this.isProviand(d) ? d.heel : d;
  }

  /** Waarmee je het herstelt (sinds 0.43.0): steen voor een stenen muur, anders hout. */
  stof(d: HerstelDoel): HerstelStof {
    return !this.isProviand(d) && !this.isTent(d) && d.stenen ? 'steen' : 'hout';
  }

  /** Bestaat het nog (en is het af)? */
  private geldig(d: HerstelDoel): boolean {
    if (this.isProviand(d)) return true;
    if (this.isTent(d)) return this.tenten.lijst.includes(d);
    return d.af && this.bouw.lijst.includes(d);
  }

  /**
   * Zoveel stukken hout of steen heeft het nog nodig met `per` leven per stuk (0 = heel genoeg, of weg). Zonder `per`:
   * met een witte hamer (zo kijken we of er iets te herstellen is).
   */
  nodig(d: HerstelDoel, per = minstePer()): number {
    return this.geldig(d) ? stukkenNodig(this.heelheid(d), per) : 0;
  }

  /** Is er iets beschadigd? (Zo niet, dan hoeft niemand te zoeken.) */
  get erIsSchade(): boolean {
    return this.beschadigd.size > 0;
  }

  /** Alles wat nu hout of steen nodig heeft om heel te worden. Ruimt meteen op wat weg of heel is. */
  doelen(): HerstelDoel[] {
    const lijst: HerstelDoel[] = [];
    for (const d of this.beschadigd) {
      if (this.nodig(d) > 0) lijst.push(d);
      else if (!this.geldig(d) || this.heelheid(d).leven >= this.heelheid(d).max) this.beschadigd.delete(d);
    }
    return lijst;
  }

  /** Afstand van p tot het doel (tot de muur, of tot de rand van het gebouw). */
  afstandTot(d: HerstelDoel, p: Punt): number {
    if (this.isProviand(d)) return totGedraaid(p.x, p.y, d.draai);
    if (this.isTent(d)) return totGedraaid(p.x, p.y, d.draai);
    return this.bouw.afstandTot(d, p);
  }

  /** Het midden (voor geluid en de vliegende stam). */
  midden(d: HerstelDoel, van?: Punt): Punt {
    if (this.isProviand(d)) return d.midden;
    if (this.isTent(d)) return { x: d.x, y: d.y };
    if (d.soort === 'muur' && van) {
      // Op een lange muur: het punt van de muur het dichtst bij wie het hout brengt.
      const lx = d.bx - d.ax;
      const ly = d.by - d.ay;
      const t = Math.max(0, Math.min(1, ((van.x - d.ax) * lx + (van.y - d.ay) * ly) / (lx * lx + ly * ly || 1)));
      return { x: d.ax + lx * t, y: d.ay + ly * t };
    }
    return { x: d.x, y: d.y };
  }

  /**
   * Het dichtstbijzijnde doel dat nog iets nodig heeft, binnen `bereik` van p; anders null. Met `stof` alleen wat met
   * hout (of steen) hersteld wordt; `per`: zoveel leven per stuk (de hamer; standaard een witte).
   */
  bij(p: Punt, bereik: number, stof?: HerstelStof, per = minstePer()): HerstelDoel | null {
    if (!this.erIsSchade) return null;
    let beste: HerstelDoel | null = null;
    let afstand = bereik;
    for (const d of this.doelen()) {
      // (Sinds 0.43.0: alleen wat met deze stof hersteld wordt, en wat met deze hamer nog iets nodig heeft.)
      if ((stof && this.stof(d) !== stof) || this.nodig(d, per) <= 0) continue;
      const a = this.afstandTot(d, p);
      if (a <= afstand) {
        afstand = a;
        beste = d;
      }
    }
    return beste;
  }

  /** Een zombie sloeg op een tent of de proviand (sinds 0.54.0): even oplichten in roest, daarna zie je de schade. */
  klap(d: Tent | Proviand): void {
    this.tintContainer(this.isProviand(d) ? d.plaatje : d.beeld.beeld, palet.roest.getal);
    this.scene.time.delayedCall(120, () => {
      if (this.geldig(d)) this.markeer(d);
    });
  }

  /** Een klap of schade gehad (of een tik in het testmenu): onthouden en tonen. */
  markeer(d: HerstelDoel): void {
    if (this.geldig(d) && this.heelheid(d).leven < this.heelheid(d).max) this.beschadigd.add(d);
    this.toon(d);
  }

  /**
   * Eén stuk hout of steen erin, met de hamer van `van` (de held of een bouwer): `per` leven erbij. Het stuk vliegt erheen;
   * het leven komt er meteen bij (zodat een tweede stuk niet voor niets komt), het geluid en de flits bij aankomst.
   * Geeft hoeveel leven erbij kwam.
   */
  herstel(d: HerstelDoel, van: Punt, per: number): number {
    const h = this.heelheid(d);
    const voor = h.leven;
    const heel = herstelMet(h, per);
    if (heel) this.beschadigd.delete(d);
    this.toon(d);
    const doel = this.midden(d, van);
    // Zichtbaar (sinds 0.43.0): "+10" met een hartje en "-1" met het icoon van hout of steen.
    this.scene.events.emit(VERBRUIK, doel.x, doel.y, { stof: this.stof(d), aantal: 1, leven: Math.round(h.leven - voor) });
    this.bouw.vlieg(
      van,
      doel,
      () => {
        if (!this.geldig(d)) return;
        geluid.speel('houtLeggen', doel);
        if (heel) geluid.speel('stukAf', doel);
        this.flits(d);
      },
      this.stof(d) === 'steen',
    );
    return Math.round(h.leven - voor);
  }

  /** Testmenu "Alles beschadigen": alles wat af is, op de helft van zijn leven. Geeft hoeveel. */
  allesBeschadigen(): number {
    // (Een weg, sinds 0.49.0, gaat niet kapot: die telt niet mee.)
    // (Een weg, gracht of tunnel herstel je niet: zombies slaan ze niet kapot.)
    const alles: HerstelDoel[] = [...this.bouw.lijst.filter((b) => b.af && b.soort !== 'straat' && b.soort !== 'gracht' && b.soort !== 'tunnel'), ...this.tenten.lijst, this.proviand];
    for (const d of alles) {
      const h = this.heelheid(d);
      h.leven = Math.min(h.leven, Math.ceil(h.max / 2));
      this.markeer(d);
    }
    return alles.length;
  }

  /** Game over: niets meer beschadigd (de bouwwerken zijn weg; de eigen tent en de kist worden weer heel). */
  ruimOp(): void {
    for (const d of this.beschadigd) {
      if (this.geldig(d)) {
        const h = this.heelheid(d);
        h.leven = h.max;
        this.toon(d);
      }
    }
    this.beschadigd.clear();
    this.verbergLeven();
  }

  // ---------------------------------------------------------------- uiterlijk

  /** Donkerder en scheuren, naar hoe beschadigd het is. Heel (genoeg): weer gewoon. */
  toon(d: HerstelDoel): void {
    const trap = this.geldig(d) ? schadeTrap(this.heelheid(d)) : 0;
    const tint = TINT[trap];
    if (this.isProviand(d) || this.isTent(d)) {
      const beeld = this.isProviand(d) ? d.plaatje : d.beeld.beeld;
      this.tintContainer(beeld, tint);
      const m = this.vastMaat(d);
      this.zetScheur(beeld, trap, m.diep, m.breed);
      return;
    }
    d.schadeTint = tint;
    if (tint) d.echt.setTint(tint);
    else d.echt.clearTint();
    if (trap < 2) {
      d.scheur?.destroy();
      d.scheur = null;
      return;
    }
    const muur = d.soort === 'muur';
    const m = muur ? { diep: instellingen.muur.dikte * 1.4, breed: instellingen.muur.dikte * 1.4 } : this.vastMaat(d);
    const zwaar = trap === 3;
    if (d.scheur && d.scheur.texture.key.endsWith(zwaar ? '-2' : '-1')) return;
    d.scheur?.destroy();
    const hoek = muur ? Math.atan2(d.by - d.ay, d.bx - d.ax) : (d.draai?.hoek ?? 0);
    // Sinds 0.28.0 over het hele gebouw zelf (zonder de strook): het draaipunt is het midden daarvan.
    const p = !muur && d.draai ? { x: d.draai.cx, y: d.draai.cy } : { x: d.x, y: d.y };
    d.scheur = uiterlijk.scheuren(this.scene, m.diep, m.breed, zwaar).setPosition(p.x, p.y).setRotation(hoek).setDepth(d.echt.depth + 0.05);
  }

  /** De maat van het gebouw zelf, zonder de strook (voor de scheuren): diep (naar de ingang) en breed. */
  private vastMaat(d: HerstelDoel): { diep: number; breed: number } {
    const draai = d.draai;
    if (!draai) return { diep: 30, breed: 30 };
    const vast = this.isProviand(d) ? d.vast[0].vastLbx : this.isTent(d) ? d.vastLbx : draai.lbx - strookVan(d.soort);
    return { diep: Math.max(8, vast - draai.lax), breed: Math.max(8, draai.lby - draai.lay) };
  }

  private tintContainer(c: Phaser.GameObjects.Container, tint: number): void {
    for (const kind of c.list) {
      if (kind.getData('scheur')) continue;
      const k = kind as Phaser.GameObjects.Image;
      if (typeof k.setTint !== 'function') continue;
      if (tint) k.setTint(tint);
      else k.clearTint();
    }
  }

  /** Scheuren als kind van het plaatje (ze draaien mee en verdwijnen er vanzelf mee), midden op het gebouw. */
  private zetScheur(c: Phaser.GameObjects.Container, trap: number, diep: number, breed: number): void {
    const oud = c.list.find((k) => k.getData('scheur')) as Phaser.GameObjects.Image | undefined;
    if (trap < 2) {
      oud?.destroy();
      return;
    }
    const zwaar = trap === 3;
    if (oud && oud.texture.key.endsWith(zwaar ? '-2' : '-1')) return;
    oud?.destroy();
    const s = uiterlijk.scheuren(this.scene, diep, breed, zwaar);
    s.setData('scheur', true);
    c.add(s);
  }

  /** Even oplichten als er hout of steen in gaat. */
  private flits(d: HerstelDoel): void {
    if (this.isProviand(d) || this.isTent(d)) {
      const beeld = this.isProviand(d) ? d.plaatje : d.beeld.beeld;
      this.tintContainer(beeld, palet.gloed.getal);
      this.scene.time.delayedCall(instellingen.herstel.flitsSeconden * 1000, () => this.toon(d));
      return;
    }
    d.echt.setTint(palet.gloed.getal);
    this.scene.time.delayedCall(instellingen.herstel.flitsSeconden * 1000, () => {
      if (this.geldig(d)) this.toon(d);
    });
  }

  // ---------------------------------------------------------------- leven tonen (tik)

  /** Het doel (af) onder p binnen `bereik`, of null: een bouwwerk, een tent of de proviand. */
  onder(p: Punt, bereik: number): HerstelDoel | null {
    let beste: HerstelDoel | null = null;
    let afstand = bereik;
    const kijk = (d: HerstelDoel) => {
      const a = this.afstandTot(d, p);
      if (a <= afstand) {
        afstand = a;
        beste = d;
      }
    };
    for (const b of this.bouw.lijst) if (b.af && b.soort !== 'straat' && b.soort !== 'gracht' && b.soort !== 'tunnel') kijk(b);
    for (const t of this.tenten.lijst) kijk(t);
    kijk(this.proviand);
    return beste;
  }

  /** Een paar seconden een levensbalkje boven het doel (na een tik). */
  toonLeven(d: HerstelDoel): void {
    this.verbergLeven();
    const h = this.heelheid(d);
    const m = this.midden(d);
    const breedte = 56;
    const g = this.scene.add.graphics().setDepth(60);
    const y = m.y - 34;
    g.fillStyle(palet.nachtzwart.getal, 0.85).fillRect(m.x - breedte / 2 - 3, y - 6, breedte + 6, 12);
    g.fillStyle(palet.beton.getal, 1).fillRect(m.x - breedte / 2, y - 3, breedte, 6);
    const deel = Math.max(0, Math.min(1, h.leven / h.max));
    g.fillStyle(deel < 0.34 ? palet.roest.getal : palet.oudPapier.getal, 1).fillRect(m.x - breedte / 2, y - 3, breedte * deel, 6);
    this.levenBalk = g;
    this.levenKlok = this.scene.time.delayedCall(instellingen.herstel.levenSeconden * 1000, () => this.verbergLeven());
  }

  private verbergLeven(): void {
    this.levenKlok?.remove(false);
    this.levenKlok = null;
    this.levenBalk?.destroy();
    this.levenBalk = null;
  }
}
