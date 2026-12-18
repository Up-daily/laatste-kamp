// Overlevenden (stap B7): rekruteren, meelopen naar het kamp, slapen in een tent en eten.
// - Is er een tent met vrije slaapplekken, dan staat er vanaf de ochtend van dag 4 per vrije plek één overlevende
//   aan de rand van het bos (besluit 15: één per vrije slaapplek; een tent heeft er 2). Ze verschijnen kort na het
//   begin van de dag (instellingen.overlevenden.verschijnSeconden) en wachten tot de nacht; wie dan nog niet
//   gerekruteerd is, gaat weg (de volgende ochtend komen er nieuwe als er nog plek is).
// - Rekruteren: de held staat bij een wachtende overlevende en er loopt een balkje vol (zoals looten). Daarna loopt
//   hij zelf naar zijn tent (om andere tenten heen).
// - In het kamp staat hij overdag (en voorlopig ook 's nachts) vóór de ingang van zijn tent. Werk en vechten komen later.
// - Eten (sinds 0.15.0): elke ochtend loopt hij naar de proviand, eet daar, en loopt terug naar zijn tent. Is de
//   proviand leeg, dan gaat hij terug en komt hij later die dag weer zodra er eten is. Zijn hongerbalk (honger.ts) zakt
//   in ongeveer een dag en een nacht leeg; leeg = honger: hij wordt bleker en na instellingen.honger.sterfSeconden is
//   hij dood. Eten (ook de ochtend erna) redt hem (besluit 15).
// - Het balkje boven zijn hoofd verschijnt pas als de balk onder de helft is.
// - Zuinig (zoals in de haalbaarheidstest): één vast plaatje per overlevende, beslissen een paar keer per seconde
//   (buiten beeld nog minder vaak); alleen lopen gebeurt elk beeld.
// - Samen de nacht door (B8, sinds 0.17.0):
//   - Bij het begin van de nacht krijgt iedereen een post. Zijn er trappen (muren die af zijn), dan gaan ze de muur op:
//     eerst de trap aan de kant waar de meeste zombies vandaan komen (een steekproef van verschijnplekken buiten die
//     muur), dan de volgende trap, enzovoort; meer mensen dan trappen: om en om een paar stukken naast de trap. Zonder
//     trappen blijven ze bij hun tent (bij het vuur en de tenten).
//   - Ze kiezen allemaal op dezelfde manier een doel (zoekZombie, ook gebruikt voor de muurregels: vanaf de grond
//     niet door een muur), een paar keer per seconde. Schieten kost een kogel uit hun eigen voorraadje; is dat op, dan
//     lopen ze naar het vuur en vullen aan uit de gezamenlijke voorraad (zolang er geen wapenkamer is).
//   - Op de muur raken zombies hen niet (ze slaan op de muur); op de grond wel. Leeg leven = dood, de slaapplek komt
//     vrij. Overdag komt het leven langzaam terug. Gaat het stuk onder hen kapot, dan komen ze binnen op de grond.
//   - 's Ochtends lopen ze via de trap terug naar hun tent en gaan ze eten bij de proviand (zoals in 0.15.0).

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import type { Bos } from './Bos';
import type { Tent, Tenten } from './Tenten';
import type { Proviand } from './Proviand';
import type { KleineBalk } from '../uiterlijk/uiterlijk';
import { type Hongerbalk, volleBalk, zakHonger, eet, heeftHonger } from './honger';
import type { Muurloop, TrapVorm } from './Muurloop';
import type { Bouwwerk } from './Bouwwerken';
import type { Zombie } from '../figuren/Zombie';

interface Punt {
  x: number;
  y: number;
}

export type OverlevendeStand = 'wacht' | 'loopt' | 'thuis';

/** Een punt op zijn route; `boven` = op de muur (of op de trap). */
interface RoutePunt {
  x: number;
  y: number;
  boven: boolean;
}

export interface Overlevende {
  x: number;
  y: number;
  stand: OverlevendeStand;
  /** Zijn tent en zijn plek erin (0 of 1). */
  tent: Tent | null;
  plek: number;
  /** De hongerbalk (sinds 0.15.0). */
  honger: Hongerbalk;
  /** Wil hij (nog) eten? Elke ochtend, en als hij honger heeft. */
  wilEten: boolean;
  /** Waar hij heen loopt: zijn tent of de proviand (om te eten). */
  naar: 'tent' | 'proviand';
  /** Tot de volgende beslissing (seconden). */
  denk: number;
  /** Waar hij heen loopt (alleen bij 'loopt'). */
  doel: Punt;
  beeld: Phaser.GameObjects.Image;
  /** Het lege blikje boven zijn hoofd (honger) en het hongerbalkje. */
  hongerTeken: Phaser.GameObjects.Container;
  balk: KleineBalk;
  /** Leven (sinds 0.17.0) en het balkje dat je ziet als hij gewond is. */
  leven: number;
  max: number;
  levenBalk: KleineBalk;
  /** Zijn eigen voorraadje kogels, en tot wanneer hij weer kan schieten. */
  kogels: number;
  schietKlok: number;
  /** Wat hij 's nachts doet: bij zijn tent, op zijn post (de muur), of kogels halen bij het vuur. */
  taak: 'thuis' | 'post' | 'kogels';
  /** Zijn post op de muur: via welke trap, en de weg van de trap naar zijn plek (boven). */
  post: { trap: TrapVorm; pad: Punt[]; stuk: Bouwwerk } | null;
  /** De punten waar hij nog langs moet (leeg = gewoon naar `doel`). */
  route: RoutePunt[];
  /** Staat hij op de muur (of op een trap)? */
  opMuur: boolean;
  /** De zombie waar hij op schiet. */
  doelZombie: Zombie | null;
}

/** Wat er gebeurde in één stap (voor meldingen en geluid in SpelScene). */
export interface OverlevendenUitkomst {
  gegeten: Overlevende[];
  /** Gestorven van de honger. */
  dood: Overlevende[];
  /** Door zombies gedood (sinds 0.17.0). */
  gedood: Overlevende[];
}

export class Overlevenden {
  readonly lijst: Overlevende[] = [];
  bos: Bos | null = null;
  private readonly uitkomst: OverlevendenUitkomst = { gegeten: [], dood: [], gedood: [] };
  // Samen de nacht door (B8). SpelScene vult deze in.
  muurloop: Muurloop | null = null;
  vuur: Punt = { x: 0, y: 0 };
  /** Eén gedeelde manier van doel kiezen (ook de muurregels): de dichtstbijzijnde zombie die hij kan raken. */
  zoekZombie: (x: number, y: number, bereik: number, boven: boolean) => Zombie | null = () => null;
  /** Hij schiet op zombie z (SpelScene vuurt de kogel af en laat het schot horen). */
  schiet: (o: Overlevende, z: Zombie) => void = () => {};
  /** Kogels uit de gezamenlijke voorraad pakken (hooguit `aantal`); geeft hoeveel hij kreeg. */
  neemKogels: (aantal: number) => number = () => 0;
  /** Een plek waar een zombie kan verschijnen (om te kiezen welke trap eerst). */
  verschijnPlek: (() => Punt) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tenten: Tenten,
    private readonly proviand: Proviand,
    private readonly diepte: number,
  ) {}

  /** Overlevenden die bij het kamp horen (gerekruteerd, levend). */
  get inKamp(): number {
    let n = 0;
    for (const o of this.lijst) if (o.stand !== 'wacht') n++;
    return n;
  }

  /** Overlevenden die aan de rand van het bos wachten. */
  get wachtend(): Overlevende[] {
    return this.lijst.filter((o) => o.stand === 'wacht');
  }

  /** Vrije slaapplekken in alle tenten (die nog niet voor iemand gereserveerd zijn). */
  private vrijePlekken(): { tent: Tent; plek: number }[] {
    const vrij: { tent: Tent; plek: number }[] = [];
    for (const t of this.tenten.lijst) {
      if (t.eigen) continue;
      for (let plek = 0; plek < t.slaapplekken; plek++) {
        if (!this.lijst.some((o) => o.tent === t && o.plek === plek)) vrij.push({ tent: t, plek });
      }
    }
    return vrij;
  }

  /**
   * Per vrije slaapplek één overlevende aan de rand van het bos (een tent heeft er 2). Geeft hoeveel er kwamen.
   * Hun plek in de tent is al voor hen gereserveerd.
   */
  laatVerschijnen(midden: Punt): number {
    let n = 0;
    for (const { tent, plek } of this.vrijePlekken()) {
      const p = this.plekAanBosrand(midden);
      this.lijst.push(this.maak(p.x, p.y, tent, plek));
      n++;
    }
    return n;
  }

  /** Een plek aan de rand van het bos: tussen een boom (op flinke afstand van het vuur) en het vuur in. */
  private plekAanBosrand(midden: Punt): Punt {
    const [dichtst, verst] = instellingen.overlevenden.afstand;
    for (let poging = 0; poging < 10 && this.bos; poging++) {
      const boom = this.bos.willekeurigeBoom(midden.x, midden.y, dichtst, verst);
      if (!boom) break;
      const hoek = Math.atan2(midden.y - boom.y, midden.x - boom.x);
      const p = { x: boom.x + Math.cos(hoek) * boom.kruin * 0.9, y: boom.y + Math.sin(hoek) * boom.kruin * 0.9 };
      // Niet bovenop een andere wachtende.
      if (this.lijst.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 60)) continue;
      return p;
    }
    const hoek = Math.random() * Math.PI * 2;
    const afstand = Phaser.Math.Between(dichtst, verst);
    return { x: midden.x + Math.cos(hoek) * afstand, y: midden.y + Math.sin(hoek) * afstand };
  }

  private maak(x: number, y: number, tent: Tent, plek: number): Overlevende {
    const beeld = uiterlijk.overlevende(this.scene).setPosition(x, y).setDepth(this.diepte).setRotation(Math.random() * Math.PI * 2);
    const hongerTeken = uiterlijk.hongerTeken(this.scene).setDepth(this.diepte + 1).setVisible(false);
    const balk = uiterlijk.hongerBalk(this.scene);
    balk.beeld.setDepth(this.diepte + 1).setVisible(false);
    balk.zet(1);
    const levenBalk = uiterlijk.heldBalk(this.scene);
    levenBalk.beeld.setDepth(this.diepte + 1).setVisible(false).setScale(0.7);
    levenBalk.zet(1);
    const { leven, kogelsDragen } = instellingen.overlevenden;
    return {
      x, y, stand: 'wacht', tent, plek, honger: volleBalk(), wilEten: false, naar: 'tent', denk: Math.random() * 0.5, doel: { x, y }, beeld, hongerTeken, balk,
      leven, max: leven, levenBalk, kogels: kogelsDragen, schietKlok: 0, taak: 'thuis', post: null, route: [], opMuur: false, doelZombie: null,
    };
  }

  /** De dichtstbijzijnde wachtende overlevende binnen `bereik` van p, of null. */
  wachtendBij(p: Punt, bereik: number): Overlevende | null {
    let beste: Overlevende | null = null;
    let afstand = bereik;
    for (const o of this.lijst) {
      if (o.stand !== 'wacht') continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d <= afstand) {
        afstand = d;
        beste = o;
      }
    }
    return beste;
  }

  /** Gerekruteerd: hij loopt naar zijn tent. */
  rekruteer(o: Overlevende): void {
    o.stand = 'loopt';
    o.naar = 'tent';
    eet(o.honger); // Wie aansluit, heeft onderweg nog gegeten (hij eet morgen mee).
    o.denk = 0;
  }

  /** Begin van de dag: iedereen in het kamp gaat eten bij de proviand. */
  nieuweDag(): void {
    for (const o of this.lijst) if (o.stand !== 'wacht') o.wilEten = true;
  }

  /** Begin van de nacht: wie nog wacht, gaat weg; de rest gaat naar zijn post. Geeft hoeveel er honger hebben. */
  nieuweNacht(): number {
    for (const o of [...this.lijst]) if (o.stand === 'wacht') this.weg(o);
    let honger = 0;
    for (const o of this.lijst) if (heeftHonger(o.honger)) honger++;
    this.verdeelPosten();
    return honger;
  }

  /**
   * Iedereen een post voor de nacht. Met trappen: de muur op, eerst bij de trap waar de meeste zombies vandaan komen.
   * Zonder trappen: bij zijn tent.
   */
  private verdeelPosten(): void {
    const trappen = this.gesorteerdeTrappen();
    const mensen = this.lijst.filter((o) => o.stand !== 'wacht' && !o.opMuur);
    mensen.forEach((o, i) => {
      o.naar = 'tent';
      o.denk = 0;
      if (trappen.length === 0) {
        o.taak = 'thuis';
        o.post = null;
        return;
      }
      const trap = trappen[i % trappen.length];
      const ronde = Math.floor(i / trappen.length);
      // Om en om: 0, +2, -2, +4, -4 ... stukken naast de trap.
      const stap = ronde === 0 ? 0 : (ronde % 2 === 1 ? 1 : -1) * 2 * Math.ceil(ronde / 2);
      const { pad, stuk } = this.padLangsMuur(trap, stap);
      o.post = { trap, pad, stuk };
      o.taak = 'post';
      o.route = this.routeNaarPost(o);
      o.stand = 'loopt';
    });
  }

  /** De trappen, de beste eerst: hoeveel verschijnplekken van zombies liggen aan de buitenkant van die muur? */
  private gesorteerdeTrappen(): TrapVorm[] {
    const trappen = [...(this.muurloop?.alleTrappen ?? [])];
    if (trappen.length < 2 || !this.verschijnPlek) return trappen;
    const plekken = Array.from({ length: 24 }, () => this.verschijnPlek?.() ?? this.vuur);
    const score = new Map<TrapVorm, number>();
    for (const t of trappen) {
      let s = 0;
      for (const p of plekken) {
        const dx = p.x - t.cx;
        const dy = p.y - t.cy;
        const d = Math.hypot(dx, dy) || 1;
        // De trap staat aan de binnenkant: buiten is tegen n in.
        s += Math.max(0, -(dx * t.nx + dy * t.ny) / d);
      }
      score.set(t, s);
    }
    return trappen.sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0));
  }

  /** Van de bovenkant van de trap `stap` stukken langs de muur (alleen over stukken die af zijn). */
  private padLangsMuur(trap: TrapVorm, stap: number): { pad: Punt[]; stuk: Bouwwerk } {
    const top = this.muurloop ? this.muurloop.trapTop(trap) : { x: trap.cx, y: trap.cy };
    const pad: Punt[] = [top];
    const groep = trap.stuk.groep ?? [trap.stuk];
    let i = groep.indexOf(trap.stuk);
    let stuk = trap.stuk;
    const eerste = groep[0];
    const laatste = groep[groep.length - 1];
    const dicht = groep.length > 2 && Math.hypot(eerste.ax - laatste.bx, eerste.ay - laatste.by) < 2;
    for (let n = 0; n < Math.abs(stap); n++) {
      let j = i + Math.sign(stap);
      if (dicht) j = (j + groep.length) % groep.length;
      const volgende = groep[j];
      if (!volgende || !volgende.af) break;
      i = j;
      stuk = volgende;
      pad.push({ x: (volgende.ax + volgende.bx) / 2, y: (volgende.ay + volgende.by) / 2 });
    }
    return { pad, stuk };
  }

  /** Van de grond naar zijn post: naar de voet van de trap, de trap op, en over de muur naar zijn plek. */
  private routeNaarPost(o: Overlevende): RoutePunt[] {
    if (!o.post || !this.muurloop) return [];
    const voet = this.muurloop.trapVoet(o.post.trap);
    return [{ ...voet, boven: false }, ...o.post.pad.map((p) => ({ ...p, boven: true }))];
  }

  /** Van de muur naar beneden (terug over de muur naar de trap, de trap af) en dan naar `eind` op de grond. */
  private routeNaarBeneden(o: Overlevende, eind: Punt): RoutePunt[] {
    const post = o.post;
    if (!o.opMuur || !post || !this.muurloop) return [{ ...eind, boven: false }];
    // Staat de trap er niet meer (stuk kapot), dan stapt hij aan de binnenkant van de muur naar beneden.
    if (!this.muurloop.alleTrappen.includes(post.trap)) {
      const plek = this.muurloop.landPlek(post.stuk, o, instellingen.overlevenden.straal);
      o.x = plek.x;
      o.y = plek.y;
      this.zetOpMuur(o, false);
      return [{ ...eind, boven: false }];
    }
    const terug = [...post.pad].reverse().map((p) => ({ ...p, boven: true }));
    return [...terug, { ...this.muurloop.trapVoet(post.trap), boven: false }, { ...eind, boven: false }];
  }

  /** Een plek bij het vuur (om kogels te halen), per overlevende een andere kant. */
  private vuurPlek(o: Overlevende): Punt {
    const hoek = this.lijst.indexOf(o) * 2.4;
    const afstand = instellingen.kampvuur.botsStraal + instellingen.overlevenden.vuurRing;
    return { x: this.vuur.x + Math.cos(hoek) * afstand, y: this.vuur.y + Math.sin(hoek) * afstand };
  }

  private zetOpMuur(o: Overlevende, boven: boolean): void {
    if (o.opMuur === boven) return;
    o.opMuur = boven;
    o.beeld.setScale(boven ? instellingen.muur.opMuurSchaal : 1);
  }

  /** Een zombie slaat hem (alleen op de grond). */
  raak(o: Overlevende, schade: number): void {
    if (o.opMuur || o.leven <= 0) return;
    o.leven = Math.max(0, o.leven - schade);
    o.levenBalk.zet(o.leven / o.max);
    o.levenBalk.beeld.setVisible(true);
  }

  /** Een stuk muur is kapot: wie erop stond, komt aan de binnenkant op de grond (en verdedigt verder bij zijn tent). */
  stukKapot(b: Bouwwerk): void {
    const half = instellingen.muur.dikte / 2 + 2;
    for (const o of this.lijst) {
      if (!o.opMuur || !this.muurloop) continue;
      const lx = b.bx - b.ax;
      const ly = b.by - b.ay;
      const t = Phaser.Math.Clamp(((o.x - b.ax) * lx + (o.y - b.ay) * ly) / (lx * lx + ly * ly || 1), 0, 1);
      if (Math.hypot(o.x - (b.ax + lx * t), o.y - (b.ay + ly * t)) > half) continue;
      const plek = this.muurloop.landPlek(b, o, instellingen.overlevenden.straal);
      o.x = plek.x;
      o.y = plek.y;
      this.zetOpMuur(o, false);
      o.route = [];
      o.post = null;
      o.taak = 'thuis';
      o.stand = 'loopt';
      this.zetBeeld(o);
    }
  }

  /** Testmenu: twee overlevenden erbij, meteen in het kamp bij tent `t` (die er al moet staan). */
  testErbij(t: Tent): void {
    for (let plek = 0; plek < t.slaapplekken; plek++) {
      const p = this.tenten.standPlek(t, plek);
      const o = this.maak(p.x, p.y, t, plek);
      o.stand = 'loopt';
      this.lijst.push(o);
      this.zetBeeld(o);
    }
  }

  /** Testmenu: alle balken bijna leeg. */
  alleHonger(zet: (h: Hongerbalk) => void): void {
    for (const o of this.lijst) if (o.stand !== 'wacht') zet(o.honger);
  }

  /** Een tent is weggehaald: wie erin sliep, zoekt een andere vrije plek; is die er niet, dan gaat hij weg. */
  tentWeg(t: Tent): number {
    let weg = 0;
    for (const o of [...this.lijst]) {
      if (o.tent !== t) continue;
      const vrij = this.vrijePlekken().find((v) => v.tent !== t);
      if (vrij) {
        o.tent = vrij.tent;
        o.plek = vrij.plek;
        if (o.stand === 'thuis' && o.naar === 'tent') o.stand = 'loopt';
      } else {
        this.weg(o);
        weg++;
      }
    }
    return weg;
  }

  /** Game over: iedereen weg. */
  ruimOp(): void {
    for (const o of [...this.lijst]) this.weg(o);
  }

  private weg(o: Overlevende): void {
    o.leven = 0; // zombies die op hem afgingen, laten hem los
    o.beeld.destroy();
    o.hongerTeken.destroy();
    o.balk.beeld.destroy();
    o.levenBalk.beeld.destroy();
    this.lijst.splice(this.lijst.indexOf(o), 1);
  }

  /**
   * Eén stap. `fase`: overdag (en in de ochtend) gaan ze eten. `zicht`: wat in beeld is (daarbuiten minder vaak
   * beslissen).
   */
  update(dt: number, fase: 'nacht' | 'ochtend' | 'dag', zicht: Phaser.Geom.Rectangle): OverlevendenUitkomst {
    const u = this.uitkomst;
    u.gegeten.length = 0;
    u.dood.length = 0;
    u.gedood.length = 0;
    const { snelheid, beslisSeconden, verBeslisSeconden, nachtBeslisSeconden, herstelPerSeconde } = instellingen.overlevenden;
    const { sterfSeconden, toonOnder } = instellingen.honger;
    const nacht = fase === 'nacht';
    for (const o of this.lijst) {
      if (o.stand !== 'wacht') {
        // Door zombies gedood (B8)?
        if (o.leven <= 0) {
          u.gedood.push(o);
          continue;
        }
        // Honger: de balk zakt (ook als hij buiten beeld is). Leeg te lang = dood.
        if (zakHonger(o.honger, dt)) o.wilEten = true;
        if (o.honger.leeg >= sterfSeconden) {
          u.dood.push(o);
          continue;
        }
        // Overdag komt zijn leven langzaam terug.
        if (!nacht && o.leven < o.max) {
          o.leven = Math.min(o.max, o.leven + herstelPerSeconde * dt);
          o.levenBalk.zet(o.leven / o.max);
          if (o.leven >= o.max) o.levenBalk.beeld.setVisible(false);
        }
        // Schieten (alleen 's nachts, op het doel dat hij koos): elk beeld de klok, maar alleen een afstand per schot.
        o.schietKlok = Math.max(0, o.schietKlok - dt);
        if (nacht) this.werkSchietenBij(o);
      }
      // Lopen: elk beeld (alleen wie loopt). Komt hij aan bij de proviand, dan eet hij (als er eten is).
      const aan = o.stand === 'loopt' && this.loop(o, dt, snelheid);
      if (aan && o.taak === 'kogels') this.vulAan(o);
      if (aan && o.naar === 'proviand') {
        if (this.proviand.pak()) {
          eet(o.honger);
          o.wilEten = false;
          u.gegeten.push(o);
        }
        // Gegeten of niet: terug naar zijn tent (is er nog niets, dan komt hij later terug).
        o.naar = 'tent';
        o.stand = 'loopt';
        o.denk = 0;
      }
      // Beslissen: een paar keer per seconde, buiten beeld minder vaak.
      o.denk -= dt;
      if (o.denk > 0) continue;
      o.denk = zicht.contains(o.x, o.y) ? (nacht ? nachtBeslisSeconden : beslisSeconden) : verBeslisSeconden;
      this.beslis(o, !nacht);
      // Honger zichtbaar: het balkje onder de helft, het lege blikje als hij honger heeft, en hij wordt bleker
      // naarmate zijn leven zakt.
      const honger = heeftHonger(o.honger);
      o.balk.zet(o.honger.balk);
      o.balk.beeld.setVisible(o.stand !== 'wacht' && o.honger.balk < toonOnder);
      o.hongerTeken.setVisible(honger);
      o.beeld.setAlpha(honger ? 0.45 + 0.55 * (1 - o.honger.leeg / sterfSeconden) : 1);
    }
    for (const o of u.dood) this.weg(o);
    for (const o of u.gedood) this.weg(o);
    return u;
  }

  /** Schiet hij? Alleen als zijn wapen klaar is, hij kogels heeft en zijn doel nog leeft en binnen bereik is. */
  private werkSchietenBij(o: Overlevende): void {
    const z = o.doelZombie;
    if (!z || o.schietKlok > 0 || o.kogels <= 0) return;
    const { bereik, aanvallenPerSeconde } = instellingen.overlevenden.wapen;
    if (!z.actief || z.vluchtend || (z.x - o.x) ** 2 + (z.y - o.y) ** 2 > bereik * bereik) {
      o.doelZombie = null;
      return;
    }
    o.schietKlok = 1 / aanvallenPerSeconde;
    o.kogels--;
    o.beeld.setRotation(Math.atan2(z.y - o.y, z.x - o.x));
    this.schiet(o, z);
  }

  /** Bij het vuur: kogels uit de gezamenlijke voorraad. Heeft hij er weer, dan terug naar zijn post. */
  private vulAan(o: Overlevende): void {
    const nodig = instellingen.overlevenden.kogelsDragen - o.kogels;
    if (nodig > 0) o.kogels += this.neemKogels(nodig);
    if (o.kogels <= 0) return; // niets in de voorraad: hij wacht bij het vuur (en probeert het straks weer)
    o.taak = o.post ? 'post' : 'thuis';
    o.route = o.post ? this.routeNaarPost(o) : [];
    o.stand = 'loopt';
  }

  /** Hoeveel leven heeft hij nog (0 tot 1)? Voor de test. */
  levenDeel(o: Overlevende): number {
    return heeftHonger(o.honger) ? Math.max(0, 1 - o.honger.leeg / instellingen.honger.sterfSeconden) : 1;
  }

  private beslis(o: Overlevende, magEten: boolean): void {
    if (o.stand === 'wacht' || !o.tent) return;
    if (!magEten) {
      // 's Nachts: kogels op? Dan naar het vuur (eerst de muur af). Anders een doel kiezen (de gedeelde manier).
      if (o.kogels <= 0 && o.taak !== 'kogels') {
        o.taak = 'kogels';
        o.doelZombie = null;
        o.route = this.routeNaarBeneden(o, this.vuurPlek(o));
        o.stand = 'loopt';
      } else if (o.taak === 'kogels' && o.stand === 'thuis') {
        this.vulAan(o);
      }
      if (o.kogels > 0) o.doelZombie = this.zoekZombie(o.x, o.y, instellingen.overlevenden.wapen.bereik, o.opMuur);
      if (o.taak !== 'thuis') return;
    } else if (o.taak !== 'thuis' || o.opMuur) {
      // De dag begint: van zijn post (of van het vuur) terug naar zijn tent.
      o.taak = 'thuis';
      o.doelZombie = null;
      const thuis = this.tenten.standPlek(o.tent, o.plek);
      o.route = this.routeNaarBeneden(o, thuis);
      o.post = null;
      o.naar = 'tent';
      o.stand = 'loopt';
    }
    // Onderweg over een route (de muur op of af): niets anders.
    if (o.route.length > 0) return;
    // Eten: wil hij eten, is het dag en ligt er iets in de proviand? Dan loopt hij erheen.
    if (o.naar === 'tent' && o.wilEten && magEten && this.proviand.eten > 0) {
      o.naar = 'proviand';
      o.stand = 'loopt';
    }
    if (o.naar === 'proviand') {
      // (Wordt de proviand intussen een hut op een andere plek, dan loopt hij daarheen.)
      const plek = this.proviand.standPlek(this.lijst.indexOf(o));
      o.doel.x = plek.x;
      o.doel.y = plek.y;
      return;
    }
    const plek = this.tenten.standPlek(o.tent, o.plek);
    o.doel.x = plek.x;
    o.doel.y = plek.y;
    if (o.stand === 'thuis') {
      // Thuis: af en toe een andere kant op kijken (overdag naar buiten, 's nachts ook).
      if (Math.random() < 0.15) o.beeld.setRotation(plek.hoek + Phaser.Math.FloatBetween(-0.9, 0.9));
      // Staat hij niet meer op zijn plek (de tent is verplaatst of hij is weggeduwd)? Dan loopt hij terug.
      if (Math.hypot(o.x - plek.x, o.y - plek.y) > 12) o.stand = 'loopt';
    }
  }

  /** Een stap lopen naar zijn doel (om tenten en de proviand heen). Geeft true als hij is aangekomen. */
  private loop(o: Overlevende, dt: number, snelheid: number): boolean {
    // Over een route: het volgende punt is zijn doel.
    const punt = o.route[0];
    if (punt) {
      o.doel.x = punt.x;
      o.doel.y = punt.y;
    }
    // Op de muur (of op weg naar boven) loopt hij rechtdoor; op de grond om tenten heen.
    const via = o.opMuur ? o.doel : this.tenten.omweg(o, o.doel, 10);
    const dx = via.x - o.x;
    const dy = via.y - o.y;
    const afstand = Math.hypot(dx, dy);
    const stap = snelheid * dt;
    let aan = false;
    if (via === o.doel && afstand <= stap) {
      o.x = o.doel.x;
      o.y = o.doel.y;
      if (punt) {
        o.route.shift();
        // Op een trap (de voet met boven als volgende) of op de muur telt hij als "boven".
        this.zetOpMuur(o, punt.boven || (o.route[0]?.boven ?? false));
      }
      if (o.route.length === 0) {
        o.stand = 'thuis';
        aan = true;
        if (o.tent && o.naar === 'tent' && o.taak === 'thuis') o.beeld.setRotation(this.tenten.standPlek(o.tent, o.plek).hoek);
      }
    } else if (afstand > 0) {
      o.x += (dx / afstand) * Math.min(stap, afstand);
      o.y += (dy / afstand) * Math.min(stap, afstand);
      if (!o.doelZombie) o.beeld.setRotation(Math.atan2(dy, dx));
      if (!o.opMuur) this.tenten.duwWeg(o, 10);
    }
    this.zetBeeld(o);
    return aan;
  }

  private zetBeeld(o: Overlevende): void {
    o.beeld.setPosition(o.x, o.y);
    o.hongerTeken.setPosition(o.x, o.y - 30);
    o.balk.beeld.setPosition(o.x, o.y - 17);
    o.levenBalk.beeld.setPosition(o.x, o.y - 23);
  }

  /** Voor de beelden die niet lopen: de plek van het hongerteken klopt pas na het verschijnen. */
  zetBeelden(): void {
    for (const o of this.lijst) this.zetBeeld(o);
  }
}
