// ============================================================================
//  HET GEHEUGEN VAN DE PLAATJES (sinds 0.32.1, na de crash op de iPhone)
//  Safari op de iPhone stopt de pagina als die te veel geheugen gebruikt ("Er heeft zich herhaaldelijk een probleem
//  voorgedaan"). Het meeste geheugen van het spel zit in plaatjes (canvassen): elk plaatje kost breedte x hoogte x 4
//  bytes in het werkgeheugen, en met de grafische chip (WebGL) nog eens zoveel als kopie daar.
//  Dit bestand telt dat op: voor de snelheidsmeter in testmodus en voor de tests (tests/geheugen-0321.test.ts). Het
//  verandert niets aan het spel. De grenzen staan in instellingen.geheugen.
// ============================================================================

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';

export interface Geheugen {
  /** Alle plaatjes samen in het werkgeheugen (MB). */
  werkMB: number;
  /** De kopieën in de grafische chip (MB; 0 zonder grafische chip). */
  chipMB: number;
  /** Het grootste plaatje. */
  grootste: { naam: string; breed: number; hoog: number };
  /** Plaatjes die te groot zijn voor een iPhone (te breed, te hoog of te veel beeldpunten). */
  teGroot: string[];
}

const MB = 1024 * 1024;

/** Kan Safari op de iPhone een plaatje van deze maat maken? (niet te breed, niet te hoog, niet te veel beeldpunten) */
export function pastOpIphone(breed: number, hoog: number): boolean {
  const { maxZijde, maxBeeldpunten } = instellingen.geheugen;
  return breed <= maxZijde && hoog <= maxZijde && breed * hoog <= maxBeeldpunten;
}

/** De doeken die Phaser zelf bewaart (ook de patronen van herhaalde vlakken); staat niet in de typen van Phaser. */
type Pool = { pool?: { parent: unknown; canvas: HTMLCanvasElement }[] };

/**
 * Alle plaatjes van het spel optellen: de plaatjes van Phaser (ook de doeken van teksten en herhaalde vlakken), de
 * doeken die Phaser verder in gebruik heeft, en het spelvlak zelf. Elk doek telt één keer.
 */
export function meetGeheugen(game: Phaser.Game): Geheugen {
  const gezien = new Set<unknown>();
  const chip = game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer;
  let werk = 0;
  let kopie = 0;
  let grootste = { naam: '', breed: 0, hoog: 0 };
  const teGroot: string[] = [];
  const tel = (naam: string, breed: number, hoog: number, inWerk: boolean, opChip: boolean) => {
    const bytes = breed * hoog * 4;
    if (inWerk) werk += bytes;
    if (opChip) kopie += bytes;
    if (breed * hoog > grootste.breed * grootste.hoog) grootste = { naam, breed, hoog };
    if (!pastOpIphone(breed, hoog)) teGroot.push(`${naam} (${breed} x ${hoog})`);
  };
  for (const [sleutel, textuur] of Object.entries(game.textures.list)) {
    for (const bron of textuur.source) {
      if (bron.image) {
        if (gezien.has(bron.image)) continue;
        gezien.add(bron.image);
      }
      // Een tekenvel van de grafische chip (zoals de nacht) bestaat alleen daar.
      tel(sleutel, bron.width, bron.height, !bron.isRenderTexture, chip && (bron.isRenderTexture || bron.glTexture !== null));
    }
  }
  for (const vak of (Phaser.Display.Canvas.CanvasPool as unknown as Pool).pool ?? []) {
    if (vak.parent === null || gezien.has(vak.canvas)) continue;
    gezien.add(vak.canvas);
    tel('doek', vak.canvas.width, vak.canvas.height, true, chip);
  }
  // Het spelvlak zelf (met de grafische chip staat het daar; anders in het werkgeheugen).
  tel('spelvlak', game.canvas.width, game.canvas.height, !chip, chip);
  return { werkMB: werk / MB, chipMB: kopie / MB, grootste, teGroot };
}
