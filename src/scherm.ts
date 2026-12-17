// Houdt het spel altijd even groot als het scherm, en scherp.
//
// Hoe het werkt:
// - We meten het vak #spel (vast over het hele scherm). Het canvas staat daar los in
//   (position: absolute), zodat het canvas zelf nooit de pagina groter kan maken.
// - Het canvas krijgt echte schermpixels (breedte x scherpte). Phaser toont het daarna
//   weer op de gewone maat (zoom = 1 / scherpte). Zo is alles scherp op telefoons.
// - Bij elke maatverandering (draaien, adresbalk, venster) meten we opnieuw.

import Phaser from 'phaser';
import { instellingen } from './config/instellingen';

/** De huidige schermmaat in gewone beeldpunten, en de scherpte. */
export const scherm = { breedte: 1, hoogte: 1, scherpte: 1 };

export const SCHERM_VERANDERD = 'scherm-veranderd';

function houder(): HTMLElement {
  const el = document.getElementById('spel');
  if (!el) throw new Error('Het vak #spel ontbreekt in index.html');
  return el;
}

/** Meet de schermmaat opnieuw. Geeft true als er iets veranderd is. */
function meet(): boolean {
  const vak = houder().getBoundingClientRect();
  const breedte = Math.max(1, Math.round(vak.width));
  const hoogte = Math.max(1, Math.round(vak.height));
  const scherpte = Math.min(window.devicePixelRatio || 1, instellingen.scherm.maxScherpte);
  const anders = breedte !== scherm.breedte || hoogte !== scherm.hoogte || scherpte !== scherm.scherpte;
  Object.assign(scherm, { breedte, hoogte, scherpte });
  return anders;
}

/** Instellingen voor Phaser bij het starten. */
export function beginMaat(): Phaser.Types.Core.ScaleConfig {
  meet();
  return {
    mode: Phaser.Scale.NONE,
    width: Math.round(scherm.breedte * scherm.scherpte),
    height: Math.round(scherm.hoogte * scherm.scherpte),
    zoom: 1 / scherm.scherpte,
  };
}

/** Past het spel aan zodra het scherm van maat verandert. */
export function volgScherm(spel: Phaser.Game): void {
  const pasAan = (): void => {
    if (!meet()) return;
    spel.scale.setZoom(1 / scherm.scherpte);
    spel.scale.resize(Math.round(scherm.breedte * scherm.scherpte), Math.round(scherm.hoogte * scherm.scherpte));
    spel.events.emit(SCHERM_VERANDERD);
  };

  // Het vak zelf verandert van maat (draaien, adresbalk): het betrouwbaarste signaal.
  new ResizeObserver(pasAan).observe(houder());
  window.addEventListener('resize', pasAan);
  window.visualViewport?.addEventListener('resize', pasAan);
  // Na het draaien is de nieuwe maat soms pas later bekend: nog twee keer nameten.
  window.addEventListener('orientationchange', () => {
    pasAan();
    window.setTimeout(pasAan, 250);
    window.setTimeout(pasAan, 800);
  });
}

/** Is dit een telefoon of tablet die dwars wordt gehouden? */
export function isDwars(spel: Phaser.Game): boolean {
  return spel.device.input.touch && scherm.breedte > scherm.hoogte;
}
