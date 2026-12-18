// Overlevenden (stap B7): rekruteren, meelopen naar het kamp, slapen in een tent en eten.
// - Is er een tent met vrije slaapplekken, dan staat er vanaf de ochtend van dag 4 per vrije plek één overlevende
//   aan de rand van het bos (besluit 15: één per vrije slaapplek; een tent heeft er 2). Ze verschijnen kort na het
//   begin van de dag (instellingen.overlevenden.verschijnSeconden) en wachten tot de nacht; wie dan nog niet
//   gerekruteerd is, gaat weg (de volgende ochtend komen er nieuwe als er nog plek is).
// - Rekruteren: de held staat bij een wachtende overlevende en er loopt een balkje vol (zoals looten). Daarna loopt
//   hij zelf naar zijn tent (om andere tenten heen).
// - In het kamp staat hij overdag (en voorlopig ook 's nachts) vóór de ingang van zijn tent. Werk en vechten komen later.
// - Eten: één keer per dag, uit zijn eigen tent, anders uit een andere tent. Niet gegeten? Dan heeft hij vanaf het
//   begin van de nacht honger: zijn leven zakt langzaam, en rond de middag van de volgende dag is hij dood. Eet hij
//   voor die tijd (eten in een tent), dan is hij gered (besluit 15).
// - Zuinig (zoals in de haalbaarheidstest): één vast plaatje per overlevende, beslissen een paar keer per seconde
//   (buiten beeld nog minder vaak); alleen lopen gebeurt elk beeld.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import type { Bos } from './Bos';
import type { Tent, Tenten } from './Tenten';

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
  /** Vandaag gegeten? En honger: hoe lang al (seconden sinds het begin van de nacht), of -1 als hij geen honger heeft. */
  gegeten: boolean;
  hongerKlok: number;
  /** Tot de volgende beslissing (seconden). */
  denk: number;
  /** Waar hij heen loopt (alleen bij 'loopt'). */
  doel: Punt;
  beeld: Phaser.GameObjects.Image;
  honger: Phaser.GameObjects.Container;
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
    const honger = uiterlijk.hongerTeken(this.scene).setDepth(this.diepte + 1).setVisible(false);
    return { x, y, stand: 'wacht', tent, plek, gegeten: false, hongerKlok: -1, denk: Math.random() * 0.5, doel: { x, y }, beeld, honger };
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
    o.gegeten = true; // Wie vandaag aansluit, heeft onderweg nog gegeten (hij eet morgen mee).
    o.denk = 0;
  }

  /** Begin van de dag: iedereen mag weer eten. */
  nieuweDag(): void {
    for (const o of this.lijst) o.gegeten = false;
  }

  /**
   * Begin van de nacht: wie nog wacht, gaat weg. Wie vandaag niet gegeten heeft, heeft vanaf nu honger.
   * Geeft hoeveel er honger hebben.
   */
  nieuweNacht(): number {
    for (const o of [...this.lijst]) if (o.stand === 'wacht') this.weg(o);
    let honger = 0;
    for (const o of this.lijst) {
      if (o.gegeten || o.hongerKlok >= 0) {
        if (o.hongerKlok >= 0) honger++;
        continue;
      }
      o.hongerKlok = 0;
      honger++;
    }
    return honger;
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
        if (o.stand === 'thuis') o.stand = 'loopt';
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
    o.honger.destroy();
    this.lijst.splice(this.lijst.indexOf(o), 1);
  }

  /**
   * Eén stap. `dag`: overdag (dan eten ze). `nachtDuur`: hoe lang honger duurt tot hij doodgaat (seconden, vanaf het
   * begin van de nacht tot de middag van de volgende dag). `zicht`: wat in beeld is (daarbuiten minder vaak beslissen).
   */
  update(dt: number, fase: 'nacht' | 'ochtend' | 'dag', hongerDuur: number, zicht: Phaser.Geom.Rectangle): OverlevendenUitkomst {
    const u = this.uitkomst;
    u.gegeten.length = 0;
    u.dood.length = 0;
    const { snelheid, beslisSeconden, verBeslisSeconden } = instellingen.overlevenden;
    for (const o of this.lijst) {
      // Honger: de klok loopt (ook als hij buiten beeld is).
      if (o.hongerKlok >= 0) {
        o.hongerKlok += dt;
        if (o.hongerKlok >= hongerDuur) {
          u.dood.push(o);
          continue;
        }
      }
      // Lopen: elk beeld (alleen wie loopt).
      if (o.stand === 'loopt') this.loop(o, dt, snelheid);
      // Beslissen: een paar keer per seconde, buiten beeld minder vaak.
      o.denk -= dt;
      if (o.denk > 0) continue;
      o.denk = zicht.contains(o.x, o.y) ? beslisSeconden : verBeslisSeconden;
      this.beslis(o);
      if (o.stand !== 'wacht' && (fase === 'dag' ? !o.gegeten : o.hongerKlok >= 0) && this.eet(o)) u.gegeten.push(o);
      // Honger zichtbaar: het lege blikje boven zijn hoofd, en hij wordt bleker naarmate het leven zakt.
      const deel = o.hongerKlok >= 0 ? 1 - o.hongerKlok / hongerDuur : 1;
      o.honger.setVisible(o.hongerKlok >= 0);
      o.beeld.setAlpha(0.45 + 0.55 * deel);
    }
    for (const o of u.dood) this.weg(o);
    return u;
  }

  /** Hoeveel leven heeft hij nog (0 tot 1)? Voor de test en later de levensbalk. */
  levenDeel(o: Overlevende, hongerDuur: number): number {
    return o.hongerKlok >= 0 ? Math.max(0, 1 - o.hongerKlok / hongerDuur) : 1;
  }

  private beslis(o: Overlevende): void {
    if (o.stand === 'wacht' || !o.tent) return;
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

  private loop(o: Overlevende, dt: number, snelheid: number): void {
    // Om tenten heen (zelfde regels als zombies), anders recht op zijn plek af.
    const via = this.tenten.omweg(o, o.doel, 10);
    const dx = via.x - o.x;
    const dy = via.y - o.y;
    const afstand = Math.hypot(dx, dy);
    const stap = snelheid * dt;
    if (via === o.doel && afstand <= stap) {
      o.x = o.doel.x;
      o.y = o.doel.y;
      o.stand = 'thuis';
      if (o.tent) o.beeld.setRotation(this.tenten.standPlek(o.tent, o.plek).hoek);
    } else if (afstand > 0) {
      o.x += (dx / afstand) * Math.min(stap, afstand);
      o.y += (dy / afstand) * Math.min(stap, afstand);
      o.beeld.setRotation(Math.atan2(dy, dx));
      this.tenten.duwWeg(o, 10);
    }
    o.beeld.setPosition(o.x, o.y);
    o.honger.setPosition(o.x, o.y - 26);
  }

  /** Eten uit een tent (zijn eigen tent eerst). Geeft true als hij gegeten heeft. */
  private eet(o: Overlevende): boolean {
    const tent = this.tenten.pakVoor(o.tent);
    if (!tent) return false;
    o.gegeten = true;
    o.hongerKlok = -1;
    o.honger.setVisible(false);
    o.beeld.setAlpha(1);
    return true;
  }

  /** Voor de beelden die niet lopen: de plek van het hongerteken klopt pas na het verschijnen. */
  zetBeelden(): void {
    for (const o of this.lijst) {
      o.beeld.setPosition(o.x, o.y);
      o.honger.setPosition(o.x, o.y - 26);
    }
  }
}
