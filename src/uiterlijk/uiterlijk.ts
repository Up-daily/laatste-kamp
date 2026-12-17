// "Hoe ziet X eruit?" Eén ingang voor het uiterlijk van alles in het spel.
// Figuren tekenen zichzelf nooit rechtstreeks, maar vragen het hier op.
//
// Fase 1: simpele vormen (vormen.ts).
// Fase 4: vervang de regel onderaan door de versie met echte plaatjes (plaatjes.ts).
//         De spelregels veranderen daarbij niet.

import Phaser from 'phaser';
import type { Kleur } from '../stijl/palet';
import { vormen } from './vormen';

/** Het kampvuur, met knoppen voor hoe het erbij staat. */
export interface VuurBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Hoe groot de vlam is: 1 = vol, kleiner = zwakker. */
  grootte(deel: number): void;
  /** Kort oplichten omdat het geraakt wordt. */
  geraakt(seconden: number): void;
  /** Uitgaan: alleen nog smeulende kolen. */
  doof(): void;
  /** Weer aansteken. */
  ontsteek(): void;
}

/** De levensbalk van het kampvuur, bovenin beeld. */
export interface Levensbalk {
  beeld: Phaser.GameObjects.Container;
  /** Nieuw leven (0 tot 1). Het "nagloeien" zakt daarna rustig mee. */
  zet(deel: number): void;
  /** Elke beeldstap aanroepen, dt in seconden. */
  bijwerken(dt: number): void;
}

/** Iets dat kan oplichten of vervagen (de effecten in stijl/gevoel.ts werken hiermee). */
export type Laagje = Phaser.GameObjects.GameObject &
  Phaser.GameObjects.Components.Transform &
  Phaser.GameObjects.Components.AlphaSingle &
  Phaser.GameObjects.Components.Visible &
  Phaser.GameObjects.Components.Depth;

/** De held. Het beeld draait mee; de onderdelen kunnen oplichten. */
export interface HeldBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Laagje over de held dat oplicht als hij geslagen wordt (begint onzichtbaar). */
  oplicht: Laagje;
  /** Vuurflits aan de loop (begint onzichtbaar). */
  vuurflits: Laagje;
  /** Waar de loop eindigt, vanaf het midden, kijkend naar rechts. */
  loopLengte: number;
  /** Neervallen of weer opstaan. */
  neer(ligt: boolean): void;
  /** Wat hij in zijn hand heeft: een vuurwapen ('schiet') of een mes ('slag'). */
  inHand(soort: 'schiet' | 'slag'): void;
  /** Eén duidelijke zwaai met het mes, in zoveel seconden. */
  zwaai(seconden: number): void;
  /** Bukken en rommelen (looten), of weer rechtop staan. */
  buk(aan: boolean): void;
}

/** Eén vakje onderin (wat de held vasthoudt). */
export interface Vakje {
  beeld: Phaser.GameObjects.Container;
  /** Is dit wat de held nu vasthoudt? Dan een oranje rand. */
  zetGekozen(aan: boolean): void;
}

/** Plaatjes die in een vakje kunnen staan. */
export type VakjeIcoon = 'pistool' | 'mes';

/** Een zombie. */
export interface ZombieBeeld {
  beeld: Phaser.GameObjects.Container;
  /** Laagje dat kort licht opflitst bij een treffer (begint onzichtbaar). */
  oplicht: Laagje;
}

/** De muntenteller bovenin: een blikje met munten en het getal ernaast. */
export interface MuntenTeller {
  beeld: Phaser.GameObjects.Container;
  /** Het blikje (hier vliegen munten naartoe; het tikt op bij elke munt). */
  blikje: Phaser.GameObjects.Container;
  getal: Phaser.GameObjects.Text;
}

/** Een teller met een plaatje ervoor (bijvoorbeeld de kogels). */
export interface Teller {
  beeld: Phaser.GameObjects.Container;
  /** Het plaatje (tikt op als het getal verandert). */
  icoon: Phaser.GameObjects.Container;
  getal: Phaser.GameObjects.Text;
}

/** Een lichtplek in de nacht (wereldpunten). */
export interface Lichtje {
  x: number;
  y: number;
  straal: number;
}

/** Dag en nacht over de hele wereld: donker met gaten van licht, of warm daglicht. */
export interface Sfeer {
  /**
   * Elke beeldstap tekenen. `beeld` = wat de camera ziet (wereldpunten),
   * `nacht` = 0 (dag) tot 1 (nacht), `lichten` = de lichtplekken.
   */
  teken(beeld: Phaser.Geom.Rectangle, nacht: number, lichten: readonly Lichtje[]): void;
}

/** Een klein balkje (bijvoorbeeld het leven van de held, boven zijn hoofd). */
export interface KleineBalk {
  beeld: Phaser.GameObjects.Container;
  zet(deel: number): void;
}

export interface Uiterlijk {
  /** De ondergrond van de kaart, met het raster. */
  grond(scene: Phaser.Scene, breedte: number, hoogte: number, vakje: number): void;
  /** Het kampvuur, met gloed en vonken. */
  kampvuur(scene: Phaser.Scene, x: number, y: number): VuurBeeld;
  /** De held, kijkend naar rechts (draaien doet het spel). */
  held(scene: Phaser.Scene, x: number, y: number): HeldBeeld;
  /** Het levensbalkje boven de held. */
  heldBalk(scene: Phaser.Scene): KleineBalk;
  /** Een zombie in de kleur van zijn soort, kijkend naar rechts. */
  zombie(scene: Phaser.Scene, kleur: Kleur): ZombieBeeld;
  /** Eén munt (op de grond, of vliegend naar de teller). */
  munt(scene: Phaser.Scene): Phaser.GameObjects.Image;
  /** De muntenteller; `getal` is de tekst met het aantal. */
  muntenTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): MuntenTeller;
  /** De kogelteller; `getal` is de tekst met het aantal. */
  kogelTeller(scene: Phaser.Scene, getal: Phaser.GameObjects.Text): Teller;
  /** Een dode zombie die op de grond ligt, in de kleur van zijn soort, met het hoofd naar rechts. */
  lichaam(scene: Phaser.Scene, kleur: Kleur): Phaser.GameObjects.Container;
  /** Een klein balkje boven een lichaam dat volloopt tijdens het looten. */
  lootBalk(scene: Phaser.Scene): KleineBalk;
  /** Een vakje onderin, met een plaatje en eventueel een getal in de hoek (bijvoorbeeld de kogels). */
  vakje(scene: Phaser.Scene, maat: number, icoon: VakjeIcoon, getal: Phaser.GameObjects.Text | null): Vakje;
  /** Een rond balkje dat volloopt (bijvoorbeeld bij vinger vasthouden). */
  voortgangsRing(scene: Phaser.Scene, straal: number): KleineBalk;
  /** De sfeerlaag voor dag en nacht, op deze diepte. */
  sfeer(scene: Phaser.Scene, diepte: number): Sfeer;
  /** Een kogel: een kort, fel streepje, vliegend naar rechts. */
  kogel(scene: Phaser.Scene): Laagje;
  /** Eén snipper van een uiteengevallen zombie (kleur kiest het uiterlijk zelf, nummer = welke soort). */
  snipper(scene: Phaser.Scene, nummer: number): Laagje;
  /** Pijltje aan de schermrand naar een zombie buiten beeld, wijzend naar rechts. */
  pijltje(scene: Phaser.Scene): Phaser.GameObjects.Container;
  /** Levensbalk van het kampvuur, met het woordje ervoor. */
  levensbalk(scene: Phaser.Scene, breedte: number, label: Phaser.GameObjects.Text): Levensbalk;
  /** Een knop om op te drukken (van boven bekeken: een stuk hout met verf). */
  knop(scene: Phaser.Scene, breedte: number, hoogte: number, tekst: Phaser.GameObjects.Text): Phaser.GameObjects.Container;
  /** De zwevende joystick: de ring (basis) en de duimknop. */
  joystick(scene: Phaser.Scene, straal: number): { basis: Phaser.GameObjects.Container; knop: Phaser.GameObjects.Container };
  /** Een houten bord met tekst erop (meldingen en menu's). */
  bord(scene: Phaser.Scene, breedte: number, hoogte: number, tekst: Phaser.GameObjects.Text): Phaser.GameObjects.Container;
}

export const uiterlijk: Uiterlijk = vormen;
