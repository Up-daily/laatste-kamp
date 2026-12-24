// ============================================================================
//  ALLEEN TEKENEN WAT IN BEELD IS (sinds 0.56.0)
//  Phaser loopt elk beeld alle dingen van de scène langs, ook de ruim duizend bomen en struiken die uit staan, en stuurt
//  elk zichtbaar plaatje naar de grafische chip, ook als het ver buiten beeld ligt (de andere kant van het kamp, zombies
//  in de verte). Hier slaan we die over. Je ziet precies hetzelfde, maar het scheelt elk beeld rekenwerk en dus batterij.
//  Alleen losse plaatjes (Image); al het andere (figuren in een Container, de lagen over het hele beeld) tekent Phaser
//  zoals altijd.
// ============================================================================

import Phaser from 'phaser';

/** Zo ver buiten beeld (beeldpunten kaart) tekenen we nog mee: ruim genoeg voor een schuddend beeld. */
const RUIM = 60;

type Vlak = Pick<Phaser.Geom.Rectangle, 'x' | 'y' | 'right' | 'bottom'>;

/** Ligt dit plaatje helemaal buiten `vlak`? Liever een keer te vaak nee: gedraaid of niet, het past altijd in dit vierkant. */
export function buitenBeeld(plaatje: Phaser.GameObjects.Image, vlak: Vlak): boolean {
  if (plaatje.scrollFactorX !== 1 || plaatje.scrollFactorY !== 1) return false;
  const { frame, displayOriginX: ox, displayOriginY: oy } = plaatje;
  const breed = Math.max(Math.abs(ox), Math.abs(frame.realWidth - ox)) * Math.abs(plaatje.scaleX);
  const hoog = Math.max(Math.abs(oy), Math.abs(frame.realHeight - oy)) * Math.abs(plaatje.scaleY);
  const r = breed + hoog + RUIM;
  return plaatje.x + r < vlak.x || plaatje.x - r > vlak.right || plaatje.y + r < vlak.y || plaatje.y - r > vlak.bottom;
}

/** Laat deze scène alleen tekenen wat in beeld is. */
export function alleenInBeeld(scene: Phaser.Scene): void {
  // Steeds dezelfde lijst (geen afval): Phaser gebruikt hem meteen, voordat hij om de volgende vraagt.
  const zichtbaar: Phaser.GameObjects.GameObject[] = [];
  scene.cameras.getVisibleChildren = (dingen, camera) => {
    const vlak = camera.worldView;
    const { left, right, top, bottom } = vlak;
    let n = 0;
    for (const ding of dingen) {
      // Eerst het goedkoopste: ruim duizend bomen en struiken staan gewoon uit (Phaser kijkt daar zelf ook naar, maar via
      // twee functies per ding).
      if (ding.renderFlags !== Phaser.GameObjects.GameObject.RENDER_MASK || !ding.willRender(camera)) continue;
      if (ding.type === 'Image') {
        // Staat zijn midden in beeld, dan hoeven we niet uit te rekenen hoe groot hij is.
        const plaatje = ding as Phaser.GameObjects.Image;
        const { x, y } = plaatje;
        if ((x < left || x > right || y < top || y > bottom) && buitenBeeld(plaatje, vlak)) continue;
      }
      zichtbaar[n++] = ding;
    }
    zichtbaar.length = n;
    return zichtbaar;
  };
}
