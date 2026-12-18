// Bouwwerken (K9 en K10): de opslag en muren van hout.
// - Je plaatst eerst een bouwtekening (doorschijnend blauw) op het raster, binnen de bouwgrens van het kamp.
//   Niet op bomen, niet op of vlak naast het vuur, niet op andere bouwwerken. Waar het niet kan, is de tekening rood.
// - Een muur bestaat uit stukken: elk stuk loopt van een rasterpunt naar het volgende (recht of schuin).
// - De held brengt hout (stammen). Het bouwwerk wordt stap voor stap echt (van blauw naar hout): het houten plaatje
//   groeit mee met het hout dat er al ligt. Pas als een stuk muur af is, houdt het iemand tegen.
// - Muren houden zombies en de held tegen. Zombies slaan een muur kapot; een kapot stuk wordt weer een lege tekening.
// - Een gesloten ring van muren kan niet zolang er geen poort is (K13): zo sluit de speler zichzelf nooit op.
//   Muren die elkaar kruisen kunnen ook niet (dan zou een ring zonder gedeeld rasterpunt toch dicht kunnen zijn).
// - De opslag is een laag hekje: je loopt eroverheen. Is hij af, dan kun je er hout in leggen en weer uit halen.
// - Bouwwerken tellen mee voor de regel dat zombies niet vlak naast bouwwerken verschijnen (VerschijnVerbod).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { letters } from '../stijl/letters';
import { palet } from '../stijl/palet';
import { teksten } from '../teksten/nl';
import { scherm } from '../scherm';
import type { Bos } from './Bos';
import type { Kamp, VerschijnVerbod } from './Kamp';

export type BouwSoort = 'muur' | 'opslag';

interface Punt {
  x: number;
  y: number;
}

/** Een stuk muur (van rasterpunt a naar rasterpunt b), of de opslag (a = linksboven, b = rechtsonder). */
export interface Vorm {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface Bouwwerk extends Vorm {
  soort: BouwSoort;
  /** Het midden. */
  x: number;
  y: number;
  /** Zoveel hout is nodig, en zoveel ligt er al. */
  nodig: number;
  hout: number;
  /** Af: alle hout ligt er. Een stuk muur houdt dan iedereen tegen. */
  af: boolean;
  leven: number;
  max: number;
  /** Opslag: zoveel hout ligt erin. */
  inhoud: number;
  plan: Phaser.GameObjects.Image;
  echt: Phaser.GameObjects.Image;
  /** Opslag: het getal "12/30" en de stammen die erin liggen. */
  bordje?: Phaser.GameObjects.Text;
  stapel?: Phaser.GameObjects.Image[];
}

/** Afstand van p tot het lijnstuk a-b, en het dichtstbijzijnde punt erop. */
function totLijn(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; x: number; y: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lengte = dx * dx + dy * dy;
  const t = lengte > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / lengte, 0, 1) : 0;
  const x = ax + dx * t;
  const y = ay + dy * t;
  return { d: Math.hypot(px - x, py - y), x, y };
}

/** Afstand van p tot een rechthoek (0 als p erin ligt). */
function totVlak(px: number, py: number, v: Vorm): number {
  const dx = Math.max(v.ax - px, 0, px - v.bx);
  const dy = Math.max(v.ay - py, 0, py - v.by);
  return Math.hypot(dx, dy);
}

/** Hooguit zoveel stammen te zien in de opslag (twee rijtjes). */
const STAPEL = 8;

export class Bouwwerken implements VerschijnVerbod {
  readonly lijst: Bouwwerk[] = [];
  /** Plaatjes voor de tekening die je nu trekt (worden hergebruikt). */
  private readonly voorbeeld: Phaser.GameObjects.Image[] = [];
  private opslagVoorbeeld: { plan: Phaser.GameObjects.Image; fout: Phaser.GameObjects.Image } | null = null;
  private grens: Phaser.GameObjects.Graphics | null = null;
  private grensStraal = 0;
  /** Omtrek van alle stukken muur die af zijn (om snel te weten of iemand er ver vandaan is). */
  private muurVak = new Phaser.Geom.Rectangle();
  private readonly vakje = instellingen.kaart.vakjeGrootte;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
    private readonly bos: Bos,
    private readonly kamp: Kamp,
    private readonly vuur: Punt,
    /** Hout dat terugkomt (afbreken, weghalen): als stammen op de grond. */
    private readonly legStammen: (x: number, y: number, aantal: number) => void,
  ) {}

  /** De opslag (gepland of af), als die er is. */
  get opslag(): Bouwwerk | undefined {
    return this.lijst.find((b) => b.soort === 'opslag');
  }

  /** De opslag, maar alleen als hij af is. */
  get opslagAf(): Bouwwerk | undefined {
    const o = this.opslag;
    return o?.af ? o : undefined;
  }

  // ---------------------------------------------------------------- tekenen (plannen)

  /**
   * Een muur trekken van `van` naar `naar` (plekken op de kaart): vastgeklikt aan het raster, recht of schuin
   * onder 45 graden, hooguit instellingen.muur.maxStukken stukken. Geeft de stukken (misschien geen).
   */
  muurStukken(van: Punt, naar: Punt): Vorm[] {
    const v = this.vakje;
    const ax = Math.round(van.x / v);
    const ay = Math.round(van.y / v);
    let dx = Math.round(naar.x / v) - ax;
    let dy = Math.round(naar.y / v) - ay;
    // Recht of schuin: kies de richting die het dichtst bij je duim ligt.
    if (Math.abs(dx) > 2 * Math.abs(dy)) dy = 0;
    else if (Math.abs(dy) > 2 * Math.abs(dx)) dx = 0;
    else {
      const n = Math.round((Math.abs(dx) + Math.abs(dy)) / 2);
      dx = Math.sign(dx) * n;
      dy = Math.sign(dy) * n;
    }
    const stukken = Math.min(Math.max(Math.abs(dx), Math.abs(dy)), instellingen.muur.maxStukken);
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const lijst: Vorm[] = [];
    for (let i = 0; i < stukken; i++) {
      lijst.push({ ax: (ax + sx * i) * v, ay: (ay + sy * i) * v, bx: (ax + sx * (i + 1)) * v, by: (ay + sy * (i + 1)) * v });
    }
    return lijst;
  }

  /** Kan elk van deze stukken muur hier? (In volgorde: een stuk dat een ring zou sluiten, kan niet.) */
  kanMuren(stukken: readonly Vorm[]): boolean[] {
    // Welke rasterpunten al met elkaar verbonden zijn (door muren en tekeningen van muren).
    const ouder = new Map<string, string>();
    const zoek = (k: string): string => {
      let p = ouder.get(k) ?? k;
      while (p !== (ouder.get(p) ?? p)) p = ouder.get(p) ?? p;
      ouder.set(k, p);
      return p;
    };
    const sleutel = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;
    const verbind = (a: string, b: string) => ouder.set(zoek(a), zoek(b));
    for (const b of this.lijst) if (b.soort === 'muur') verbind(sleutel(b.ax, b.ay), sleutel(b.bx, b.by));
    const nieuw: Vorm[] = [];
    return stukken.map((s) => {
      const a = sleutel(s.ax, s.ay);
      const b = sleutel(s.bx, s.by);
      const kan = this.muurPast(s, nieuw) && zoek(a) !== zoek(b);
      if (kan) {
        verbind(a, b);
        nieuw.push(s);
      }
      return kan;
    });
  }

  /** Past dit stuk muur hier (binnen de bouwgrens, niet op een boom, het vuur of een ander bouwwerk)? */
  private muurPast(s: Vorm, ookNieuw: readonly Vorm[]): boolean {
    const { vuurAfstand } = instellingen.bouwen;
    const half = instellingen.muur.dikte / 2;
    if (!this.kamp.binnenBouwgrens(s.ax, s.ay) || !this.kamp.binnenBouwgrens(s.bx, s.by)) return false;
    if (totLijn(this.vuur.x, this.vuur.y, s.ax, s.ay, s.bx, s.by).d < instellingen.kampvuur.botsStraal + vuurAfstand + half) return false;
    if (this.opBoom((x, y) => totLijn(x, y, s.ax, s.ay, s.bx, s.by).d, half, s)) return false;
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2;
    const zelfde = (o: Vorm) =>
      (o.ax === s.ax && o.ay === s.ay && o.bx === s.bx && o.by === s.by) || (o.ax === s.bx && o.ay === s.by && o.bx === s.ax && o.by === s.ay);
    // Twee schuine stukken in hetzelfde vakje kruisen elkaar (hun middens vallen samen).
    const kruist = (o: Vorm) => (o.ax + o.bx) / 2 === mx && (o.ay + o.by) / 2 === my;
    for (const o of [...this.lijst, ...ookNieuw]) {
      if ('soort' in o && o.soort === 'opslag') {
        // Niet door of tegen de opslag aan.
        const binnen = (x: number, y: number) => totVlak(x, y, o) < 1;
        if (binnen(s.ax, s.ay) || binnen(s.bx, s.by) || binnen(mx, my)) return false;
        continue;
      }
      if (zelfde(o) || kruist(o)) return false;
    }
    return true;
  }

  /** Staat er een boom (die niet omgehakt is) binnen `marge` van de vorm? `afstand` meet tot de vorm. */
  private opBoom(afstand: (x: number, y: number) => number, marge: number, vak: Vorm): boolean {
    const grens = instellingen.bouwen.boomAfstand + marge;
    const links = Math.min(vak.ax, vak.bx) - grens;
    const rechts = Math.max(vak.ax, vak.bx) + grens;
    const boven = Math.min(vak.ay, vak.by) - grens;
    const onder = Math.max(vak.ay, vak.by) + grens;
    for (const boom of this.bos.bomen) {
      if (boom.staat === 'weg' || boom.x < links || boom.x > rechts || boom.y < boven || boom.y > onder) continue;
      if (afstand(boom.x, boom.y) < grens) return true;
    }
    return false;
  }

  /** De opslag als vlak, met rasterpunt (gx, gy) in het midden. */
  opslagVorm(gx: number, gy: number): Vorm {
    const half = (instellingen.opslag.vakjes / 2) * this.vakje;
    const x = gx * this.vakje;
    const y = gy * this.vakje;
    return { ax: x - half, ay: y - half, bx: x + half, by: y + half };
  }

  /** Kan de opslag hier (midden op rasterpunt gx, gy)? Er is maar één opslag. */
  kanOpslag(gx: number, gy: number): boolean {
    if (this.opslag) return false;
    const v = this.opslagVorm(gx, gy);
    for (const [x, y] of [[v.ax, v.ay], [v.bx, v.ay], [v.ax, v.by], [v.bx, v.by]]) if (!this.kamp.binnenBouwgrens(x, y)) return false;
    if (totVlak(this.vuur.x, this.vuur.y, v) < instellingen.kampvuur.botsStraal + instellingen.bouwen.vuurAfstand) return false;
    if (this.opBoom((x, y) => totVlak(x, y, v), 0, v)) return false;
    for (const o of this.lijst) {
      const binnen = (x: number, y: number) => totVlak(x, y, v) < 1;
      if (binnen(o.ax, o.ay) || binnen(o.bx, o.by) || binnen((o.ax + o.bx) / 2, (o.ay + o.by) / 2)) return false;
    }
    return true;
  }

  /** Een plek voor de opslag dicht bij `bij` (en niet te ver van het vuur), om mee te beginnen. */
  beginPlekOpslag(bij: Punt): { gx: number; gy: number } {
    const v = this.vakje;
    const gx = Math.round(bij.x / v);
    const gy = Math.round(bij.y / v);
    for (let ring = 0; ring < 8; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dy = -ring; dy <= ring; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          if (this.kanOpslag(gx + dx, gy + dy)) return { gx: gx + dx, gy: gy + dy };
        }
      }
    }
    return { gx, gy };
  }

  /** Stukken muur als bouwtekening neerzetten (alleen de stukken die kunnen). Geeft de nieuwe bouwwerken. */
  plaatsMuren(stukken: readonly Vorm[]): Bouwwerk[] {
    const kan = this.kanMuren(stukken);
    const nieuw: Bouwwerk[] = [];
    stukken.forEach((s, i) => {
      if (!kan[i]) return;
      const { houtPerStuk, leven } = instellingen.muur;
      const b = this.maak('muur', s, houtPerStuk, leven);
      nieuw.push(b);
    });
    return nieuw;
  }

  /** De opslag als bouwtekening neerzetten. Geeft hem, of null als het hier niet kan. */
  plaatsOpslag(gx: number, gy: number): Bouwwerk | null {
    if (!this.kanOpslag(gx, gy)) return null;
    const b = this.maak('opslag', this.opslagVorm(gx, gy), instellingen.opslag.hout, 1);
    const bordje = this.scene.add
      .text(b.x, b.ay - 2, '', { fontFamily: letters.marker, fontSize: '22px', color: palet.gloed.hex, resolution: scherm.scherpte * 2 })
      .setOrigin(0.5, 1)
      .setShadow(1, 2, palet.nachtzwart.hex, 0, false, true)
      .setDepth(this.diepte + 1)
      .setVisible(false);
    b.bordje = bordje;
    b.stapel = [];
    return b;
  }

  private maak(soort: BouwSoort, v: Vorm, nodig: number, leven: number): Bouwwerk {
    const plan = uiterlijk.bouwStuk(this.scene, soort, 'plan').setDepth(this.diepte);
    const echt = uiterlijk.bouwStuk(this.scene, soort, 'hout').setDepth(this.diepte);
    const b: Bouwwerk = { soort, ...v, x: (v.ax + v.bx) / 2, y: (v.ay + v.by) / 2, nodig, hout: 0, af: false, leven, max: leven, inhoud: 0, plan, echt };
    for (const beeld of [plan, echt]) this.zetNeer(beeld, b);
    this.toonVoortgang(b);
    this.lijst.push(b);
    return b;
  }

  /** Een plaatje op de plek van de vorm leggen (een muur gedraaid en uitgerekt langs het stuk). */
  private zetNeer(beeld: Phaser.GameObjects.Image, v: Vorm, soort: BouwSoort = 'muur'): void {
    const x = (v.ax + v.bx) / 2;
    const y = (v.ay + v.by) / 2;
    beeld.setPosition(x, y);
    if (soort === 'muur' && beeld.texture.key.includes('-muur-')) {
      const dikte = instellingen.muur.dikte;
      const lengte = Math.hypot(v.bx - v.ax, v.by - v.ay);
      const basis = 1 / (beeld.width / (this.vakje + dikte + 6));
      beeld.setRotation(Math.atan2(v.by - v.ay, v.bx - v.ax)).setScale((basis * (lengte + dikte + 6)) / (this.vakje + dikte + 6), basis);
    }
  }

  /** Het houten plaatje groeit mee met het hout dat er al ligt; is het af, dan verdwijnt de tekening. */
  private toonVoortgang(b: Bouwwerk): void {
    const deel = b.af ? 1 : b.hout / b.nodig;
    b.echt.setVisible(deel > 0).setCrop(0, 0, b.echt.width * deel, b.echt.height);
    b.plan.setVisible(!b.af);
    b.echt.clearTint();
    if (b.soort === 'opslag' && b.bordje) {
      b.bordje.setVisible(b.af).setText(teksten.bouwen.opslagInhoud(b.inhoud, instellingen.opslag.inhoud));
      this.toonStapel(b);
    }
  }

  /** In de opslag: een paar stammen naast elkaar, meer als er meer hout in ligt. */
  private toonStapel(b: Bouwwerk): void {
    const stapel = b.stapel ?? [];
    const zichtbaar = b.af ? Math.min(STAPEL, Math.ceil((b.inhoud / instellingen.opslag.inhoud) * STAPEL)) : 0;
    while (stapel.length < zichtbaar) {
      const i = stapel.length;
      const stam = uiterlijk
        .stam(this.scene)
        .setDepth(this.diepte + 0.5)
        .setPosition(b.x + (i % 2 === 0 ? -20 : 20), b.y - 33 + Math.floor(i / 2) * 20)
        .setRotation((((i * 37) % 9) - 4) / 60);
      stapel.push(stam);
    }
    stapel.forEach((s, i) => s.setVisible(i < zichtbaar));
    b.stapel = stapel;
  }

  // ---------------------------------------------------------------- tekening tijdens het slepen

  /** Laat de muur zien die je nu trekt: blauw waar het kan, rood waar niet. */
  toonMuurVoorbeeld(stukken: readonly Vorm[], kan: readonly boolean[]): void {
    while (this.voorbeeld.length < stukken.length * 2) {
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, 'muur', 'plan').setDepth(this.diepte + 2));
      this.voorbeeld.push(uiterlijk.bouwStuk(this.scene, 'muur', 'fout').setDepth(this.diepte + 2));
    }
    this.voorbeeld.forEach((beeld, i) => {
      const stuk = stukken[Math.floor(i / 2)];
      const isFout = i % 2 === 1;
      if (!stuk) return void beeld.setVisible(false);
      const toon = isFout ? !kan[Math.floor(i / 2)] : kan[Math.floor(i / 2)];
      beeld.setVisible(toon);
      if (toon) this.zetNeer(beeld, stuk);
    });
  }

  /** Laat de opslag zien die je nu neerzet: blauw waar het kan, rood waar niet. */
  toonOpslagVoorbeeld(gx: number, gy: number, kan: boolean): void {
    if (!this.opslagVoorbeeld) {
      this.opslagVoorbeeld = {
        plan: uiterlijk.bouwStuk(this.scene, 'opslag', 'plan').setDepth(this.diepte + 2),
        fout: uiterlijk.bouwStuk(this.scene, 'opslag', 'fout').setDepth(this.diepte + 2),
      };
    }
    const v = this.opslagVorm(gx, gy);
    const { plan, fout } = this.opslagVoorbeeld;
    plan.setPosition((v.ax + v.bx) / 2, (v.ay + v.by) / 2).setVisible(kan);
    fout.setPosition(plan.x, plan.y).setVisible(!kan);
  }

  verbergVoorbeeld(): void {
    for (const beeld of this.voorbeeld) beeld.setVisible(false);
    this.opslagVoorbeeld?.plan.setVisible(false);
    this.opslagVoorbeeld?.fout.setVisible(false);
  }

  /** De bouwgrens: alleen te zien tijdens het bouwen. */
  toonGrens(aan: boolean): void {
    const straal = this.kamp.bouwgrens;
    if (aan && (!this.grens || this.grensStraal !== straal)) {
      this.grens?.destroy();
      this.grens = uiterlijk.bouwGrens(this.scene, straal).setPosition(this.kamp.x, this.kamp.y).setDepth(this.diepte - 0.5);
      this.grensStraal = straal;
    }
    this.grens?.setVisible(aan);
  }

  // ---------------------------------------------------------------- hout brengen

  /** Afstand van p tot het bouwwerk (tot het stuk muur, of tot het vlak van de opslag). */
  afstandTot(b: Bouwwerk, p: Punt): number {
    return b.soort === 'muur' ? totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by).d : totVlak(p.x, p.y, b);
  }

  /** De dichtstbijzijnde bouwtekening die nog hout nodig heeft, binnen `bereik` van p; anders null. */
  nodigBij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      if (b.af || b.hout >= b.nodig) continue;
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Het bouwwerk onder p (voor weghalen), binnen `bereik`; anders null. */
  bij(p: Punt, bereik: number): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = bereik;
    for (const b of this.lijst) {
      const d = this.afstandTot(b, p);
      if (d <= afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Eén stam hout naar een bouwtekening: hij vliegt van de held erheen, en het bouwwerk groeit. */
  legHout(b: Bouwwerk, van: Punt): void {
    b.hout = Math.min(b.nodig, b.hout + instellingen.dragen.houtPerStam);
    const doel = b.soort === 'muur' ? totLijn(van.x, van.y, b.ax, b.ay, b.bx, b.by) : { x: b.x, y: b.y };
    this.vlieg(van, doel, () => {
      if (!this.lijst.includes(b)) return;
      if (b.hout >= b.nodig && !b.af) {
        b.af = true;
        b.leven = b.max;
        this.werkMuurVakBij();
      }
      this.toonVoortgang(b);
    });
  }

  /** Eén stam in de opslag leggen. */
  legInOpslag(b: Bouwwerk, van: Punt): void {
    b.inhoud = Math.min(instellingen.opslag.inhoud, b.inhoud + instellingen.dragen.houtPerStam);
    this.vlieg(van, { x: b.x, y: b.y }, () => this.toonVoortgang(b));
  }

  /** Eén stam uit de opslag halen. Geeft false als er niet genoeg in ligt. */
  haalUitOpslag(b: Bouwwerk, naar: Punt): boolean {
    const stam = instellingen.dragen.houtPerStam;
    if (b.inhoud < stam) return false;
    b.inhoud -= stam;
    this.toonVoortgang(b);
    this.vlieg({ x: b.x, y: b.y }, naar, () => {});
    return true;
  }

  /** Hout in de opslag (testmenu), tot hij vol is. */
  vulOpslag(b: Bouwwerk, hout: number): void {
    b.inhoud = Math.min(instellingen.opslag.inhoud, b.inhoud + hout);
    this.toonVoortgang(b);
  }

  /** Is de opslag vol (past er geen stam meer bij)? */
  opslagVol(b: Bouwwerk): boolean {
    return b.inhoud + instellingen.dragen.houtPerStam > instellingen.opslag.inhoud;
  }

  /** Een stam die door de lucht gaat (neerleggen of oppakken). */
  vlieg(van: Punt, naar: Punt, klaar: () => void): void {
    const stam = uiterlijk.stam(this.scene).setDepth(22).setPosition(van.x, van.y - 6);
    const hoek = Math.atan2(naar.y - van.y, naar.x - van.x) + Math.PI / 2;
    stam.setRotation(hoek);
    this.scene.tweens.add({
      targets: stam,
      x: naar.x,
      y: naar.y,
      rotation: hoek + 0.6,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        stam.destroy();
        klaar();
      },
    });
  }

  // ---------------------------------------------------------------- weghalen

  /**
   * Een bouwwerk weghalen. Een tekening: het hout dat er al lag, komt terug. Een af bouwwerk afbreken: een deel van
   * het hout komt terug (instellingen.bouwen.afbreekTerug), en wat in de opslag lag ook. Het hout ligt als stammen
   * op de grond.
   */
  weg(b: Bouwwerk): void {
    const plek = this.lijst.indexOf(b);
    if (plek < 0) return;
    this.lijst.splice(plek, 1);
    const terug = (b.af ? Math.floor(b.nodig * instellingen.bouwen.afbreekTerug) : b.hout) + b.inhoud;
    this.verwijderBeeld(b);
    if (b.af) this.werkMuurVakBij();
    const stammen = Math.floor(terug / instellingen.dragen.houtPerStam);
    if (stammen > 0) this.legStammen(b.x, b.y, stammen);
  }

  private verwijderBeeld(b: Bouwwerk): void {
    this.scene.tweens.killTweensOf(b.echt);
    b.plan.destroy();
    b.echt.destroy();
    b.bordje?.destroy();
    for (const s of b.stapel ?? []) s.destroy();
  }

  /** Alles weg (game over). Er komt geen hout terug. */
  ruimOp(): void {
    for (const b of this.lijst) this.verwijderBeeld(b);
    this.lijst.length = 0;
    this.werkMuurVakBij();
    this.verbergVoorbeeld();
    this.toonGrens(false);
  }

  // ---------------------------------------------------------------- botsen en kapotslaan

  private werkMuurVakBij(): void {
    const half = instellingen.muur.dikte / 2 + 40;
    let links = Infinity;
    let boven = Infinity;
    let rechts = -Infinity;
    let onder = -Infinity;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      links = Math.min(links, b.ax, b.bx);
      rechts = Math.max(rechts, b.ax, b.bx);
      boven = Math.min(boven, b.ay, b.by);
      onder = Math.max(onder, b.ay, b.by);
    }
    if (links === Infinity) this.muurVak.setTo(0, 0, 0, 0);
    else this.muurVak.setTo(links - half, boven - half, rechts - links + 2 * half, onder - boven + 2 * half);
  }

  /**
   * Iemand (held of zombie, met straal `straal`) mag niet door een stuk muur dat af is: duw hem terug naar de kant
   * waar hij vandaan kwam. Geeft het stuk muur waar hij tegenaan staat, of null.
   */
  duwWeg(p: Punt, straal: number): Bouwwerk | null {
    if (!this.muurVak.contains(p.x, p.y)) return null;
    const half = instellingen.muur.dikte / 2;
    let geraakt: Bouwwerk | null = null;
    for (const b of this.lijst) {
      if (b.soort !== 'muur' || !b.af) continue;
      const minimaal = straal + half;
      if (p.x < Math.min(b.ax, b.bx) - minimaal || p.x > Math.max(b.ax, b.bx) + minimaal) continue;
      if (p.y < Math.min(b.ay, b.by) - minimaal || p.y > Math.max(b.ay, b.by) + minimaal) continue;
      const { d, x, y } = totLijn(p.x, p.y, b.ax, b.ay, b.bx, b.by);
      if (d >= minimaal) continue;
      let nx: number;
      let ny: number;
      if (d > 0.001) {
        nx = (p.x - x) / d;
        ny = (p.y - y) / d;
      } else {
        // Precies op de lijn: loodrecht erop duwen.
        const lengte = Math.hypot(b.bx - b.ax, b.by - b.ay) || 1;
        nx = -(b.by - b.ay) / lengte;
        ny = (b.bx - b.ax) / lengte;
      }
      p.x = x + nx * minimaal;
      p.y = y + ny * minimaal;
      geraakt = b;
    }
    return geraakt;
  }

  /** Een zombie slaat op een stuk muur. Is het kapot, dan wordt het weer een lege tekening. Geeft true als het kapot is. */
  raak(b: Bouwwerk, schade: number): boolean {
    if (!b.af) return false;
    b.leven -= schade;
    // Even oplichten in roest; hoe kapotter, hoe roder hij blijft.
    this.scene.tweens.killTweensOf(b.echt);
    b.echt.setTint(palet.roest.getal);
    const deel = Math.max(0, b.leven / b.max);
    this.scene.time.delayedCall(120, () => {
      if (b.af) {
        if (deel < 0.5) b.echt.setTint(palet.oudPapier.getal);
        else b.echt.clearTint();
      }
    });
    if (b.leven > 0) return false;
    b.af = false;
    b.hout = 0;
    b.leven = b.max;
    this.toonVoortgang(b);
    this.werkMuurVakBij();
    return true;
  }

  // ---------------------------------------------------------------- regels

  /** Zombies verschijnen niet vlak naast een bouwwerk (instellingen.bouwen.verschijnAfstand). */
  verbiedt(x: number, y: number): boolean {
    const afstand = instellingen.bouwen.verschijnAfstand;
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < afstand);
  }

  /** Staat hier (binnen `marge`) een bouwwerk? Daar groeit geen boom terug. */
  bezet(x: number, y: number, marge: number): boolean {
    return this.lijst.some((b) => this.afstandTot(b, { x, y }) < marge);
  }

  /** Hoeveel stukken muur (af) er zijn: voor de meting. */
  get murenAf(): number {
    return this.lijst.filter((b) => b.soort === 'muur' && b.af).length;
  }
}
