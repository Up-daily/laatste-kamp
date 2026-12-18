// Meetgegevens van het scherm, voor het onderzoek naar de wazige bovenkant in de app op het beginscherm.
// Alleen in testmodus, op het pauzebord. We meten alleen; er verandert niets aan het spel.

import type Phaser from 'phaser';
import { scherm } from '../scherm';
import { teksten } from '../teksten/taal';

/** Een getal kort: hele getallen zonder komma, anders twee cijfers achter de komma. */
function kort(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function maat(b: number, h: number): string {
  return `${kort(b)}×${kort(h)}`;
}

/** Draait het spel als app op het beginscherm? Zowel de oude iPhone-manier als de nieuwe weergavemodus. */
function alsApp(): { iphone: boolean; modus: string } {
  const iphone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const modi = ['fullscreen', 'standalone', 'minimal-ui', 'browser'];
  const modus = modi.find((m) => window.matchMedia(`(display-mode: ${m})`).matches) ?? '?';
  return { iphone, modus };
}

/** De regels voor het meetblok. */
export function meetgegevens(spel: Phaser.Game, hud: Phaser.Scene): string[] {
  const m = teksten.meten;
  const canvas = spel.canvas;
  const getoond = canvas.getBoundingClientRect();
  const vak = document.getElementById('spel')?.getBoundingClientRect();
  const veilig = document.getElementById('veilig');
  const stijl = veilig ? getComputedStyle(veilig) : null;
  const vv = window.visualViewport;
  const app = alsApp();
  const camera = hud.cameras.main;
  const renderer = spel.renderer.type === 2 ? 'WebGL' : 'Canvas';
  return [
    m.kop,
    // Volledig: een scherpte van 2,0000000298 is precies het soort verschil dat we zoeken.
    m.scherpte(String(window.devicePixelRatio), kort(scherm.scherpte)),
    m.venster(maat(window.innerWidth, window.innerHeight), maat(screen.width, screen.height)),
    m.zichtbaar(vv ? maat(vv.width, vv.height) : '?', vv ? kort(vv.scale) : '?', vv ? kort(vv.offsetTop) : '?'),
    m.vak(vak ? maat(vak.width, vak.height) : '?', vak ? kort(vak.top) : '?'),
    m.canvas(maat(canvas.width, canvas.height), maat(getoond.width, getoond.height), kort(getoond.top)),
    m.app(app.iphone, app.modus),
    m.veilig(stijl?.paddingTop ?? '?', stijl?.paddingBottom ?? '?', scherm.veiligBoven, scherm.veiligOnder),
    m.hud(kort(camera.zoom), camera.renderRoundPixels, kort(scherm.scherpte), renderer),
  ];
}
