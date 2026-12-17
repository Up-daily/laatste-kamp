// "Hoe ziet X eruit?" Eén ingang voor het uiterlijk van alles in het spel.
// Figuren tekenen zichzelf nooit rechtstreeks, maar vragen het hier op.
//
// Fase 1: simpele vormen (vormen.ts).
// Fase 4: vervang de regel hieronder door de versie met echte plaatjes (plaatjes.ts).
//         De spelregels veranderen daarbij niet.

import Phaser from 'phaser';
import { vormen } from './vormen';

export interface Uiterlijk {
  /** De ondergrond van de kaart, met het raster. */
  grond(scene: Phaser.Scene, breedte: number, hoogte: number, vakje: number): void;
  /** Het kampvuur, met gloed en vonken. */
  kampvuur(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container;
}

export const uiterlijk: Uiterlijk = vormen;
