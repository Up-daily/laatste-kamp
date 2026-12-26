// ============================================================================
//  DAGLICHT EN DONKER, ZUINIG (sinds 0.57.0, tegen warmte en voor de batterij)
//  - Overdag ligt er een warme gloed over de hele kaart: overal wordt dezelfde kleur bij opgeteld. Dat was een extra laag
//    over het hele scherm, elk beeld. Nu telt het tekenprogramma van de grafische chip die kleur er meteen bij op terwijl
//    het een plaatje tekent. De uitkomst is hetzelfde, maar er is geen laag meer nodig.
//  - 's Nachts ligt er een donker vel over de kaart met gaten van licht. Dat vel werd elk beeld in acht losse rondes
//    opgebouwd (Phaser tekent eerst op een tussenvel). Nu in één ronde.
//  Alleen tekenen: dit verandert niets aan het spel.
// ============================================================================

import Phaser from 'phaser';

type Chip = Phaser.Renderer.WebGL.WebGLRenderer;
type Pijplijn = Phaser.Renderer.WebGL.Pipelines.MultiPipeline;

/** Een plaatje zoals het is: geen kleur erover, niet doorzichtig (alle bits aan: dat is wit met dekking 1). */
export const GEEN_TINT = 2 ** 32 - 1;

const NAAM = 'uDaglicht';
const UIT = 'gl_FragColor = color;';
const BEGIN = 'varying vec2 outTexCoord;';

/** De grafische chip van dit spel, of null (zonder grafische chip, en in de tests). */
export function chipVan(scene: Phaser.Scene): Chip | null {
  const chip = scene.sys.game.renderer;
  return chip instanceof Phaser.Renderer.WebGL.WebGLRenderer ? chip : null;
}

/** Het tekenprogramma van Phaser, met de kleur van het daglicht erbij opgeteld; null als het er anders uitziet dan verwacht. */
export function metDaglicht(bron: string): string | null {
  // Al aangepast (een nieuw spel begint in dezelfde pagina)? Dan is het zo goed.
  if (bron.includes(NAAM)) return bron;
  if (!bron.includes(UIT) || !bron.includes(BEGIN)) return null;
  return bron.replace(BEGIN, `uniform vec3 ${NAAM};\n${BEGIN}`).replace(UIT, `gl_FragColor = vec4(color.rgb + ${NAAM} * color.a, color.a);`);
}

/** Eén vaste waarde van een tekenprogramma, met wat Phaser ervan onthoudt. */
interface Waarde {
  setter: unknown;
  value1: unknown;
  value2: unknown;
  value3: unknown;
  value4: unknown;
}

/** Een ander tekenprogramma, met dezelfde vaste waarden als het oude (de maat van het scherm, waar het plaatje zit). */
function vervangProgramma(chip: Chip, schaduw: Phaser.Renderer.WebGL.WebGLShader, bron: string): void {
  chip.flush();
  const oud = { ...(schaduw.uniforms as unknown as Record<string, Waarde>) };
  schaduw.createProgram(schaduw.vertSrc, bron);
  for (const [naam, waarde] of Object.entries(schaduw.uniforms as unknown as Record<string, Waarde>)) {
    const was = oud[naam];
    if (!was || was === waarde) continue;
    const { setter, value1, value2, value3, value4 } = was;
    Object.assign(waarde, { setter, value1, value2, value3, value4 });
  }
  schaduw.syncUniforms();
}

/**
 * Daglicht zonder extra laag, voor alles wat deze scène tekent. Geeft een functie die de kleur zet (elk 0 tot 1), of null
 * als het niet kan (dan blijft de gewone laag nodig).
 */
export function maakDaglicht(scene: Phaser.Scene): ((rood: number, groen: number, blauw: number) => void) | null {
  const chip = chipVan(scene);
  if (!chip) return null;
  const pijplijn = chip.pipelines.default as unknown as Pijplijn;
  const schaduw = pijplijn?.shaders?.[0];
  if (!schaduw || pijplijn.shaders.length !== 1) return null;
  const bron = metDaglicht(schaduw.fragSrc);
  if (!bron) return null;
  if (bron !== schaduw.fragSrc) {
    const oud = schaduw.fragSrc;
    let gelukt = true;
    try {
      vervangProgramma(chip, schaduw, bron);
    } catch (fout) {
      console.warn('Daglicht in het tekenprogramma lukt niet:', fout);
      vervangProgramma(chip, schaduw, oud);
      gelukt = false;
    }
    if (!gelukt) return null;
  }
  const waarde = (schaduw.uniforms as unknown as Record<string, Waarde>)[NAAM];
  if (!waarde) return null;
  const kleur = [0, 0, 0];
  // Alleen de kaart krijgt daglicht, de knoppen en borden (een andere scène) niet.
  const bijTekenen = (wie: Phaser.Scene) => {
    const [r, g, b] = wie === scene ? kleur : [0, 0, 0];
    if (waarde.value1 === r && waarde.value2 === g && waarde.value3 === b) return;
    chip.flush();
    pijplijn.set3f(NAAM, r, g, b, schaduw);
  };
  // Na het laatste beeld ook weer uit: plaatjes en vellen die tussendoor gemaakt worden, krijgen geen daglicht.
  const klaar = () => bijTekenen(null as unknown as Phaser.Scene);
  chip.on(Phaser.Renderer.Events.RENDER, bijTekenen);
  chip.on(Phaser.Renderer.Events.POST_RENDER, klaar);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    chip.off(Phaser.Renderer.Events.RENDER, bijTekenen);
    chip.off(Phaser.Renderer.Events.POST_RENDER, klaar);
  });
  return (r, g, b) => {
    kleur[0] = r;
    kleur[1] = g;
    kleur[2] = b;
  };
}

/** Een lichtvlek op het donkere vel (beeldpunten vel). */
export interface Vlek {
  x: number;
  y: number;
  /** Zo breed en hoog. */
  maat: number;
  plaatje: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;
}

/**
 * Het donkere vel in één ronde: vullen met `kleur` (dekking `dekking`) en daar de lichtvlekken uit wissen.
 * (Op zijn kop getekend, want zo bewaart Phaser een vel; de vlekken zijn rond, dus dat zie je niet.)
 */
export function tekenDonkervel(chip: Chip, vel: Phaser.Renderer.WebGL.RenderTarget, kleur: number, dekking: number, vlekken: readonly Vlek[], aantal: number): void {
  const { gl } = chip;
  vel.bind(true);
  chip.setProjectionMatrix(vel.width, vel.height);
  gl.clearColor((((kleur >> 16) & 255) / 255) * dekking, (((kleur >> 8) & 255) / 255) * dekking, ((kleur & 255) / 255) * dekking, dekking);
  gl.clear(gl.COLOR_BUFFER_BIT);
  chip.setBlendMode(Phaser.BlendModes.ERASE);
  const pijplijn = chip.pipelines.set(chip.pipelines.default) as unknown as Pijplijn;
  for (let i = 0; i < aantal; i++) {
    const { x, maat, plaatje } = vlekken[i];
    const y = vel.height - vlekken[i].y;
    const r = maat / 2;
    const eenheid = pijplijn.setTexture2D(plaatje);
    pijplijn.batchQuad(null as unknown as Phaser.GameObjects.GameObject, x - r, y - r, x - r, y + r, x + r, y + r, x + r, y - r, 0, 0, 1, 1, GEEN_TINT, GEEN_TINT, GEEN_TINT, GEEN_TINT, 0, plaatje, eenheid);
  }
  chip.flush();
  chip.setBlendMode(Phaser.BlendModes.NORMAL);
  vel.unbind(true);
  chip.resetProjectionMatrix();
}
