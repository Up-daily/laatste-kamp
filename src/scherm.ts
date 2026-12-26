// Houdt het spel altijd even groot als het scherm, en scherp.
//
// Hoe het werkt:
// - We meten het vak #spel (vast over het hele scherm). Het canvas staat daar los in
//   (position: absolute), zodat het canvas zelf nooit de pagina groter kan maken.
// - Het canvas krijgt echte schermpixels (breedte x scherpte). Phaser toont het daarna
//   weer op de gewone maat (zoom = 1 / scherpte). Zo is alles scherp op telefoons.
// - Begint een draai of maatverandering, dan leggen we meteen een effen donker scherm
//   (#dekking) over alles heen. Pas als de maat even stil blijft staan, passen we het spel
//   aan, laten het één keer tekenen en laten het donkere scherm kort vervagen.
//   Zo zie je nooit een half beeld of een bord op de verkeerde plek.

import Phaser from 'phaser';
import { instellingen } from './config/instellingen';
import { scherpteNu } from './systemen/batterij';

/** De huidige schermmaat in gewone beeldpunten, de scherpte en de vrije ruimte boven en onder. */
export const scherm = { breedte: 1, hoogte: 1, scherpte: 1, veiligBoven: 0, veiligOnder: 0 };

export const SCHERM_VERANDERD = 'scherm-veranderd';

type Maat = typeof scherm;

function element(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function houder(): HTMLElement {
  const el = element('spel');
  if (!el) throw new Error('Het vak #spel ontbreekt in index.html');
  return el;
}

/**
 * Hoeveel echte pixels per beeldpunt. Browsers geven soms 2,0000000298 in plaats van 2: dan ronden we af,
 * zodat de HUD op hele pixels kan tekenen (anders worden teksten wazig).
 */
function scherpteVanScherm(): number {
  const ruw = window.devicePixelRatio || 1;
  const heel = Math.round(ruw);
  return Math.abs(ruw - heel) < 0.01 ? heel : ruw;
}

/** Meet het scherm, zonder iets aan te passen. */
function lees(): Maat {
  const vak = houder().getBoundingClientRect();
  const veilig = element('veilig');
  const stijl = veilig ? getComputedStyle(veilig) : null;
  return {
    breedte: Math.max(1, Math.round(vak.width)),
    hoogte: Math.max(1, Math.round(vak.height)),
    scherpte: Math.min(scherpteVanScherm(), scherpteNu()),
    veiligBoven: stijl ? Math.round(parseFloat(stijl.paddingTop) || 0) : 0,
    veiligOnder: stijl ? Math.round(parseFloat(stijl.paddingBottom) || 0) : 0,
  };
}

function gelijk(a: Maat, b: Maat): boolean {
  return a.breedte === b.breedte && a.hoogte === b.hoogte && a.scherpte === b.scherpte && a.veiligBoven === b.veiligBoven && a.veiligOnder === b.veiligOnder;
}

/** Instellingen voor Phaser bij het starten. */
export function beginMaat(): Phaser.Types.Core.ScaleConfig {
  Object.assign(scherm, lees());
  return {
    mode: Phaser.Scale.NONE,
    width: Math.round(scherm.breedte * scherm.scherpte),
    height: Math.round(scherm.hoogte * scherm.scherpte),
    zoom: 1 / scherm.scherpte,
  };
}

/** Het donkere scherm meteen tonen (zonder overgang). */
function dek(): void {
  const el = element('dekking');
  if (!el) return;
  el.style.transition = 'none';
  el.style.visibility = 'visible';
  el.style.opacity = '1';
}

/** Het donkere scherm rustig laten vervagen (en daarna echt weg, sinds 0.57.0: dan hoeft de telefoon het niet te mengen). */
function onthul(): void {
  const el = element('dekking');
  if (!el) return;
  const duur = instellingen.scherm.draaiVervaagSeconden;
  el.style.transition = `opacity ${duur}s ease-out, visibility 0s ${duur}s`;
  el.style.opacity = '0';
  el.style.visibility = 'hidden';
}

let kijkOpnieuw: (() => void) | null = null;

/** "Batterij sparen" ging aan of uit: het scherm meteen in de nieuwe scherpte. */
export function nieuweScherpte(): void {
  kijkOpnieuw?.();
}

/**
 * Staat er een toetsenbord open (sinds 0.22.0, het feedbackbordje)? Dan verandert op sommige telefoons de maat van
 * het scherm. Dat negeren we: anders gaat het donkere scherm eroverheen en springt het bord weg. Gaat het toetsenbord
 * dicht, dan kijken we één keer of de maat echt anders is.
 */
let toetsenbordOpen = false;
let naToetsenbord: (() => void) | null = null;

export function zetToetsenbordOpen(open: boolean): void {
  if (toetsenbordOpen === open) return;
  toetsenbordOpen = open;
  if (!open) naToetsenbord?.();
}

/**
 * Tekenen we minder scherp dan het scherm is ("Batterij sparen"), dan vergroot de telefoon het beeld vloeiend. Precies
 * even scherp: dan punt voor punt. (Phaser zet het altijd op punt voor punt: met 2 op een scherm van 3 geeft dat
 * hoekige letters.)
 */
function zetVergroten(doek: HTMLCanvasElement): void {
  doek.style.imageRendering = scherm.scherpte < scherpteVanScherm() ? 'auto' : 'pixelated';
}

/** Past het spel aan zodra het scherm van maat verandert. */
export function volgScherm(spel: Phaser.Game): void {
  const { draaiWachtSeconden, draaiMaxWachtSeconden } = instellingen.scherm;
  let kandidaat: Maat | null = null; // de laatst gemeten maat tijdens het wachten
  let stilSinds = 0; //                 sinds wanneer die maat niet meer verandert
  let begonnen = 0; //                  wanneer het wachten begon
  let wachtOpDraai = false; //          na een draai: wacht tot de maat echt anders is
  let klok: number | undefined;

  const pasToe = (maat: Maat): void => {
    const keer = maat.scherpte / scherm.scherpte;
    Object.assign(scherm, maat);
    spel.scale.setZoom(1 / scherm.scherpte);
    spel.scale.resize(Math.round(scherm.breedte * scherm.scherpte), Math.round(scherm.hoogte * scherm.scherpte));
    zetVergroten(spel.canvas);
    // (Met hoeveel keer scherper dan eerst: zie uiterlijk/scherpte.ts.)
    spel.events.emit(SCHERM_VERANDERD, keer);
    // Eerst twee keer laten tekenen in de nieuwe maat, dan pas het donkere scherm weghalen.
    requestAnimationFrame(() => requestAnimationFrame(onthul));
  };

  spel.events.once(Phaser.Core.Events.READY, () => zetVergroten(spel.canvas));

  kijkOpnieuw = () => {
    const maat = lees();
    // Draait de telefoon net? Dan komt de nieuwe maat vanzelf (controleer).
    if (klok !== undefined || gelijk(maat, scherm)) return;
    dek();
    pasToe(maat);
  };

  const controleer = (): void => {
    const nu = performance.now();
    const maat = lees();
    if (!kandidaat || !gelijk(maat, kandidaat)) {
      kandidaat = maat;
      stilSinds = nu;
    }
    const anders = !gelijk(maat, scherm);
    if (wachtOpDraai && anders) wachtOpDraai = false;
    // Na een draai geeft de iPhone de nieuwe maat soms laat door: wacht daarop (maar niet eindeloos).
    const draaiKlaar = !wachtOpDraai || nu - begonnen > draaiMaxWachtSeconden * 1000;
    const stil = nu - stilSinds >= draaiWachtSeconden * 1000;
    if (!draaiKlaar || !stil) return;

    window.clearInterval(klok);
    klok = undefined;
    kandidaat = null;
    wachtOpDraai = false;
    if (anders) pasToe(maat);
    else onthul();
  };

  const begin = (draai: boolean): void => {
    if (draai) wachtOpDraai = true;
    if (klok === undefined) {
      // Niets veranderd en geen draai? Dan hoeft er niets te gebeuren.
      if (!draai && gelijk(lees(), scherm)) return;
      dek();
      begonnen = performance.now();
      kandidaat = null;
      klok = window.setInterval(controleer, 40);
    }
    controleer();
  };

  const maatSignaal = (): void => {
    if (!toetsenbordOpen) begin(false);
  };
  naToetsenbord = maatSignaal;
  const draaiSignaal = (): void => begin(true);

  // Het vak zelf verandert van maat (draaien, adresbalk): het betrouwbaarste signaal.
  new ResizeObserver(maatSignaal).observe(houder());
  window.addEventListener('resize', maatSignaal);
  window.visualViewport?.addEventListener('resize', maatSignaal);
  // De draai zelf: meteen donker maken, ook als de nieuwe maat nog niet bekend is.
  window.addEventListener('orientationchange', draaiSignaal);
  screen.orientation?.addEventListener('change', draaiSignaal);
}

/** Is dit een telefoon of tablet die dwars wordt gehouden? */
export function isDwars(spel: Phaser.Game): boolean {
  return spel.device.input.touch && scherm.breedte > scherm.hoogte;
}
