// ============================================================================
//  DE KAART OP HELE BEELDPUNTEN (sinds 0.57.0)
//  Schuift de camera mee, dan viel de kaart steeds tussen twee beeldpunten van het scherm in, elk beeld ergens anders.
//  Bomen, muren en gebouwen werden daardoor elk beeld net iets anders afgerond: ze leken te trillen of te zweven.
//  Nu ligt de kaart altijd op een heel beeldpunt. Alles wat stilstaat, blijft zo ook echt stil ten opzichte van elkaar.
//  De verschuiving is hooguit een half beeldpunt van het scherm (een zesde van een gewoon punt op een iPhone).
//  Alleen tekenen: de plek van de camera zelf (scrollX, scrollY) verandert niet.
// ============================================================================

import type Phaser from 'phaser';

type Camera = Phaser.Cameras.Scene2D.Camera;

/** Hoe de camera de kaart op het scherm legt (staat niet in de typen van Phaser): a en d = de zoom, e en f = de plek. */
export function matrixVan(camera: Camera): { a: number; d: number; e: number; f: number } {
  return (camera as unknown as { matrix: { a: number; d: number; e: number; f: number } }).matrix;
}

/** Zo ver moet een plek (beeldpunten scherm) verschoven worden om op een heel beeldpunt te liggen: -0,5 tot 0,5. */
export function naarHeel(plek: number): number {
  return Math.round(plek) - plek;
}

/** Zorg dat deze camera de kaart altijd op hele beeldpunten legt. */
export function opHeleBeeldpunten(camera: Camera): void {
  const cam = camera as unknown as { preRender: () => void };
  const gewoon = cam.preRender;
  cam.preRender = function (this: unknown) {
    gewoon.call(camera);
    const m = matrixVan(camera);
    // Hier komt het punt (0, 0) van de kaart op het scherm.
    m.e += naarHeel(m.e - camera.scrollX * m.a);
    m.f += naarHeel(m.f - camera.scrollY * m.d);
  };
}
