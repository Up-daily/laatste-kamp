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

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import type { Bos } from './Bos';
import type { Tent, Tenten } from './Tenten';
import type { Proviand } from './Proviand';
import type { KleineBalk } from '../uiterlijk/uiterlijk';
import { type Hongerbalk, volleBalk, zakHonger, eet, heeftHonger } from './honger';

interface Punt {
  x: number;
  y: number;
}

export type OverlevendeStand = 'wacht' | 'loopt' | 'thuis';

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
}

/** Wat er gebeurde in één stap (voor meldingen en geluid in SpelScene). */
export interface OverlevendenUitkomst {
  gegeten: Overlevende[];
  dood: Overlevende[];
}

export class Overlevenden {
  readonly lijst: Overlevende[] = [];
  bos: Bos | null = null;
  private readonly uitkomst: OverlevendenUitkomst = { gegeten: [], dood: [] };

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
    return { x, y, stand: 'wacht', tent, plek, honger: volleBalk(), wilEten: false, naar: 'tent', denk: Math.random() * 0.5, doel: { x, y }, beeld, hongerTeken, balk };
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

  /** Begin van de nacht: wie nog wacht, gaat weg. Geeft hoeveel er honger hebben. */
  nieuweNacht(): number {
    for (const o of [...this.lijst]) if (o.stand === 'wacht') this.weg(o);
    let honger = 0;
    for (const o of this.lijst) if (heeftHonger(o.honger)) honger++;
    return honger;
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
    o.beeld.destroy();
    o.hongerTeken.destroy();
    o.balk.beeld.destroy();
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
    const { snelheid, beslisSeconden, verBeslisSeconden } = instellingen.overlevenden;
    const { sterfSeconden, toonOnder } = instellingen.honger;
    for (const o of this.lijst) {
      if (o.stand !== 'wacht') {
        // Honger: de balk zakt (ook als hij buiten beeld is). Leeg te lang = dood.
        if (zakHonger(o.honger, dt)) o.wilEten = true;
        if (o.honger.leeg >= sterfSeconden) {
          u.dood.push(o);
          continue;
        }
      }
      // Lopen: elk beeld (alleen wie loopt). Komt hij aan bij de proviand, dan eet hij (als er eten is).
      if (o.stand === 'loopt' && this.loop(o, dt, snelheid) && o.naar === 'proviand') {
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
      o.denk = zicht.contains(o.x, o.y) ? beslisSeconden : verBeslisSeconden;
      this.beslis(o, fase !== 'nacht');
      // Honger zichtbaar: het balkje onder de helft, het lege blikje als hij honger heeft, en hij wordt bleker
      // naarmate zijn leven zakt.
      const honger = heeftHonger(o.honger);
      o.balk.zet(o.honger.balk);
      o.balk.beeld.setVisible(o.stand !== 'wacht' && o.honger.balk < toonOnder);
      o.hongerTeken.setVisible(honger);
      o.beeld.setAlpha(honger ? 0.45 + 0.55 * (1 - o.honger.leeg / sterfSeconden) : 1);
    }
    for (const o of u.dood) this.weg(o);
    return u;
  }

  /** Hoeveel leven heeft hij nog (0 tot 1)? Voor de test. */
  levenDeel(o: Overlevende): number {
    return heeftHonger(o.honger) ? Math.max(0, 1 - o.honger.leeg / instellingen.honger.sterfSeconden) : 1;
  }

  private beslis(o: Overlevende, magEten: boolean): void {
    if (o.stand === 'wacht' || !o.tent) return;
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
    const via = this.tenten.omweg(o, o.doel, 10);
    const dx = via.x - o.x;
    const dy = via.y - o.y;
    const afstand = Math.hypot(dx, dy);
    const stap = snelheid * dt;
    let aan = false;
    if (via === o.doel && afstand <= stap) {
      o.x = o.doel.x;
      o.y = o.doel.y;
      o.stand = 'thuis';
      aan = true;
      if (o.tent && o.naar === 'tent') o.beeld.setRotation(this.tenten.standPlek(o.tent, o.plek).hoek);
    } else if (afstand > 0) {
      o.x += (dx / afstand) * Math.min(stap, afstand);
      o.y += (dy / afstand) * Math.min(stap, afstand);
      o.beeld.setRotation(Math.atan2(dy, dx));
      this.tenten.duwWeg(o, 10);
    }
    this.zetBeeld(o);
    return aan;
  }

  private zetBeeld(o: Overlevende): void {
    o.beeld.setPosition(o.x, o.y);
    o.hongerTeken.setPosition(o.x, o.y - 30);
    o.balk.beeld.setPosition(o.x, o.y - 17);
  }

  /** Voor de beelden die niet lopen: de plek van het hongerteken klopt pas na het verschijnen. */
  zetBeelden(): void {
    for (const o of this.lijst) this.zetBeeld(o);
  }
}
