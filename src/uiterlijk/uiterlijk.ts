// "Hoe ziet X eruit?" Eén ingang voor het uiterlijk van alles in het spel.
// Figuren tekenen zichzelf nooit rechtstreeks, maar vragen het hier op.
//
// Fase 1: simpele vormen (vormen.ts).
// Fase 4: vervang de regel onderaan door de versie met echte plaatjes (plaatjes.ts).
//         De spelregels veranderen daarbij niet.

import Phaser from 'phaser';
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

export interface Uiterlijk {
  /** De ondergrond van de kaart, met het raster. */
  grond(scene: Phaser.Scene, breedte: number, hoogte: number, vakje: number): void;
  /** Het kampvuur, met gloed en vonken. */
  kampvuur(scene: Phaser.Scene, x: number, y: number): VuurBeeld;
  /** De held, kijkend naar rechts (draaien doet het spel). */
  held(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container;
  /** Een zombie, kijkend naar rechts. */
  zombie(scene: Phaser.Scene): Phaser.GameObjects.Container;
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
