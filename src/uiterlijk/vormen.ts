// Fase 1: alles als simpele vormen, in de kleuren van het palet.

import Phaser from 'phaser';
import { palet, doorzichtig, meng, mengGetal } from '../stijl/palet';
import { icoon as maakIcoon, icoonTextuur, type IcoonNaam } from './iconen';
import { flakker } from '../stijl/gevoel';
import { instellingen } from '../config/instellingen';
import { scherm } from '../scherm';
import type { LandschapBeeld, ProviandBeeld, TentBeeld, Uiterlijk, Voorwerp } from './uiterlijk';
import type { Landschap } from '../systemen/landschap';
import { isHuis, isTaak, type HuisSoort } from '../systemen/taaksoort';
import { gebakkenLandschap, maakKleuren } from './landschapVerf';
import { chipVan, maakDaglicht, tekenDonkervel, type Vlek } from './daglicht';
import { grondvelVan } from './grondvel';
import { gebouwBeeld, gebouwPlaatje, lapBundelTextuur, VERF } from './gebouwVerf';
import { zombieTextuur, ZOMBIE_FIJN, ZOMBIE_MAAT, ZOMBIE_MIDDEN } from './zombieVerf';
import type { ZombieNaam } from '../config/zombies';
import { maatVan } from '../systemen/gebouwMaat';
import { letters } from '../stijl/letters';

const GLOED = 'vormen-gloed';
const VONK = 'vormen-vonk';
const MUNT = 'vormen-munt';
const GRAS = 'vormen-gras';
const BOOM = 'vormen-boom';
/** Hoeveel boomvormen er zijn, en hoe groot het plaatje van een boom is (de kruin vult het bijna). */
const BOOM_VORMEN = 6;
const BOOM_MAAT = 72;
const KAMPGROND = 'vormen-kampgrond';
const STAM = 'vormen-stam';
const PIJLTJE = 'vormen-pijltje';
const MELDPIJL = 'vormen-meldpijl';
const MELDTEKEN = 'vormen-meldteken';
/**
 * Een spijker van een bord (straal 3,5) als twaalfhoek (sinds 0.52.0). Een cirkel in een Graphics wordt elk beeld opnieuw
 * in honderd stukjes gerekend; een twaalfhoek zo klein ziet er hetzelfde uit en kost bijna niets.
 */
const SPIJKER: readonly (readonly [number, number])[] = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6) * 3.5, Math.sin((i * Math.PI) / 6) * 3.5] as const);
const VUURPIJL = 'vormen-vuurpijl';
const OVERLEVENDE = 'vormen-overlevende';
const COMMANDEUR = 'vormen-commandeur';
const HANDELAAR = 'vormen-handelaar';
const MENSENPIJL = 'vormen-mensenpijl';
const TUTORIALPIJL = 'vormen-tutorialpijl';
const VERSCHIJNPLEK = 'vormen-verschijnplek';
/** Bouwwerken: per soort (muur, opslag) en stijl (hout, tekening, fout) één plaatje. */
const BOUW = 'vormen-bouw';
/** Een stuk muur in het plaatje: één vakje lang, met aan beide kanten een halve paal erbij. */
const MUUR_LENGTE = instellingen.kaart.vakjeGrootte;
const MUUR_DIKTE = instellingen.muur.dikte;
/** Zoveel langer dan het stuk zelf is het plaatje van een stuk muur (de palen op de knikken dekken de rest). */
export const MUUR_OVERLAP = 4;
/** Zo lang is het plaatje van een naad in een bocht (sinds 0.18.0); het wordt uitgerekt tot de lengte die nodig is. */
export const NAAD_LENGTE = 16;
/** Zoveel langer dan het stuk zelf is het plaatje van een stuk tunnel (sinds 0.50.0): de stukken lopen in elkaar over. */
export const TUNNEL_OVERLAP = 8;
/** Een stam is zo lang en zo dik (in de wereld). */
const STAM_LENGTE = 30;
const STAM_DIKTE = 9;
/**
 * Plaatjes van de kaart (gras, bomen, kampgrond) tekenen we zoveel keer zo fijn als hun maat in de wereld.
 * Zo blijven ze scherp, ook ingezoomd op een telefoon met een scherp scherm (scherpte 3 x zoom 1,3 = 3,9).
 */
const FIJN = 4;

/**
 * Een vast plaatje (sinds 0.19.1, zuinig): wat `teken` met een Graphics tekent, wordt één keer een plaatje (scherp:
 * FIJN keer zo groot getekend en daarna verkleind) en daarna steeds hergebruikt. Een Graphics in beeld wordt elk beeld
 * opnieuw opgebouwd; een plaatje niet. Het vak (x, y, breedte, hoogte) moet alles omvatten wat getekend wordt, en ook
 * het punt (0, 0): dat is het draaipunt, net als bij de Graphics.
 */
function vastPlaatje(
  scene: Phaser.Scene,
  sleutel: string,
  vak: { x: number; y: number; b: number; h: number },
  teken: (g: Phaser.GameObjects.Graphics) => void,
): Phaser.GameObjects.Image {
  if (!scene.textures.exists(sleutel)) {
    const g = scene.make.graphics({}, false);
    g.setScale(FIJN);
    g.translateCanvas(-vak.x, -vak.y);
    teken(g);
    g.generateTexture(sleutel, Math.ceil(vak.b * FIJN), Math.ceil(vak.h * FIJN));
    g.destroy();
  }
  return scene.add.image(0, 0, sleutel).setOrigin(-vak.x / vak.b, -vak.y / vak.h).setScale(1 / FIJN);
}

/** Een klein wit vlakje (één keer gemaakt), om te tinten en uit te rekken: vullingen van balkjes. */
function witVlak(scene: Phaser.Scene): string {
  const sleutel = 'vormen-wit-vlak';
  if (!scene.textures.exists(sleutel)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(palet.wit.getal, 1).fillRect(0, 0, 4, 4);
    g.generateTexture(sleutel, 4, 4);
    g.destroy();
  }
  return sleutel;
}

/** Eenmalig een stukje gras (128 × 128) dat over de hele kaart herhaald wordt: één vlak, dus snel. */
function grasTextuur(scene: Phaser.Scene): string {
  if (scene.textures.exists(GRAS)) return GRAS;
  const maat = 128;
  const doek = scene.textures.createCanvas(GRAS, maat * FIJN, maat * FIJN);
  if (!doek) return GRAS;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.fillStyle = palet.mosgrauw.hex;
  ctx.fillRect(0, 0, maat, maat);
  // Vaste plukjes gras: lichte en donkere streepjes (altijd hetzelfde, zodat de naden niet opvallen).
  let s = 11;
  const toeval = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x = toeval() * maat;
    const y = toeval() * maat;
    const licht = toeval() < 0.6;
    ctx.strokeStyle = licht ? doorzichtig(palet.zombiegroen, 0.16) : doorzichtig(palet.nachtzwart, 0.22);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (toeval() - 0.5) * 4, y - 3 - toeval() * 4);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.06);
    ctx.beginPath();
    ctx.arc(toeval() * maat, toeval() * maat, 8 + toeval() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  doek.refresh();
  return GRAS;
}

/**
 * Een herhaald plaatje over een groot vlak (het gras, de plukjes), zuinig met geheugen (sinds 0.32.1).
 * Een herhaald vlak van Phaser (TileSprite) maakt een eigen doek zo groot als het vlak, en zet dat ook nog in de
 * grafische chip. Over de hele kaart (4096 x 4096) is dat 64 MB per laag, en dat twee keer: samen met het geschilderde
 * landschap te veel voor een iPhone (Safari stopte de pagina na het laadbalkje).
 * Daarom een klein vlak dat we groot schalen; de herhaling schalen we evenveel terug, zodat het er precies hetzelfde
 * uitziet. Met de grafische chip tekent die zelf de herhaling en is het eigen doek alleen nodig voor de maat
 * (HERHAAL_DOEK.chip). Zonder grafische chip (reserve; de tests) wordt de herhaling wél in dat doek getekend: dan een
 * groter doek (HERHAAL_DOEK.zonder), iets minder scherp maar binnen de grenzen van een iPhone.
 * `texelMaat`: zoveel beeldpunten kaart beslaat één beeldpunt van het herhaalde plaatje.
 */
const HERHAAL_DOEK = { chip: 64, zonder: 2048 };

function herhaald(scene: Phaser.Scene, breedte: number, hoogte: number, sleutel: string, texelMaat: number): Phaser.GameObjects.TileSprite {
  const chip = scene.sys.game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer;
  const deel = Math.max(1, Math.max(breedte, hoogte) / (chip ? HERHAAL_DOEK.chip : HERHAAL_DOEK.zonder));
  // Hele beeldpunten: anders maakt Phaser het doek elk beeld opnieuw (de breedte van een doek is altijd heel).
  const b = Math.max(1, Math.round(breedte / deel));
  const h = Math.max(1, Math.round(hoogte / deel));
  return scene.add
    .tileSprite(0, 0, b, h, sleutel)
    .setOrigin(0)
    .setScale(breedte / b, hoogte / h)
    .setTileScale((texelMaat * b) / breedte, (texelMaat * h) / hoogte);
}


/**
 * Eenmalig een plaatje van een bouwwerk. 'hout' is het echte bouwwerk; 'plan' de doorschijnende blauwe tekening;
 * 'fout' dezelfde tekening in rood (hier kan het niet).
 */
/** De plaatjes van een poort: dicht of open, een hele poort van één stuk of één deur (vleugel) van een dubbele. */
export type PoortStijl = 'hout' | 'plan' | 'fout' | 'open' | 'vleugel' | 'vleugelOpen';

/**
 * Een brug (sinds 0.26.0), van boven gezien: dwarse planken (iets ongelijk, in twee houtkleuren), aan beide kanten een
 * leuning op palen, en een schaduw op het water. Als tekening: een blauw (of rood) vlak met stippellijn en een paar
 * plankstrepen. Eén keer per stijl getekend.
 */
function brugTextuur(scene: Phaser.Scene, stijl: PoortStijl): string {
  const sleutel = `${BOUW}-brug-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const { lengte, breedte } = instellingen.brug;
  const doek = scene.textures.createCanvas(sleutel, (lengte + marge * 2) * FIJN, (breedte + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  const plank = 10;
  if (stijl === 'plan' || stijl === 'fout') {
    const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
    ctx.fillStyle = doorzichtig(kleur, 0.42);
    ctx.fillRect(0, 0, lengte, breedte);
    ctx.strokeStyle = doorzichtig(kleur, 0.7);
    ctx.lineWidth = 1;
    for (let x = plank; x < lengte; x += plank * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x, breedte - 4);
      ctx.stroke();
    }
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(1, 1, lengte - 2, breedte - 2);
    ctx.setLineDash([]);
  } else {
    // Schaduw op het water (licht van linksboven).
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
    ctx.fillRect(3, 4, lengte, breedte);
    // Dwarse planken.
    let zaad = 7;
    const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
    for (let x = 0; x < lengte; x += plank) {
      const scheef = (toeval() - 0.5) * 2;
      ctx.fillStyle = toeval() < 0.5 ? palet.hout.hex : meng(palet.hout, palet.aarde, 0.35);
      ctx.fillRect(x, 5 + scheef, plank - 1, breedte - 10);
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
      ctx.fillRect(x + plank - 2, 5 + scheef, 1, breedte - 10);
      ctx.fillStyle = doorzichtig(palet.oudPapier, 0.1);
      ctx.fillRect(x, 5 + scheef, plank - 1, 1.5);
    }
    // Leuningen op palen aan beide kanten.
    for (const y of [2, breedte - 6]) {
      ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.35);
      ctx.fillRect(0, y, lengte, 4);
      ctx.fillStyle = doorzichtig(palet.oudPapier, 0.12);
      ctx.fillRect(0, y, lengte, 1);
      for (let x = 4; x < lengte; x += 42) {
        ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.55);
        ctx.fillRect(x, y - 1.5, 6, 7);
      }
    }
  }
  doek.refresh();
  return sleutel;
}

/**
 * Een stuk weg (sinds 0.49.0, deel I): gelegde keien van boven. Het plaatje is één vakje lang plus aan elke kant een
 * ronde kop van losse keien (zonder ondergrond). Zo vallen de koppen van twee stukken over elkaar zonder naad: op de
 * plek waar ze samenkomen liggen gewoon wat meer keien. Een tekening (plan, fout) is alleen het middenstuk, met een
 * stippellijn langs de randen (anders worden de koppen dubbel zo donker).
 */
/**
 * De munitiekist (sinds 0.51.0, extra deel C), van boven gezien: een legergroene houten kist met touwhandvatten aan de
 * zijkanten. Het deksel ligt half open: je ziet twee rijen koperen patronen. Als tekening: een stippelvierkant met drie
 * patroontjes.
 */
function munitiekistTextuur(scene: Phaser.Scene, stijl: PoortStijl): string {
  const sleutel = `${BOUW}-munitiekist-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const maat = instellingen.munitiekist.maat;
  const doek = scene.textures.createCanvas(sleutel, (maat + marge * 2) * FIJN, (maat + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  const rondje = (x: number, y: number, r: number) => (ctx.beginPath(), ctx.arc(x, y, r, 0, Math.PI * 2), ctx.fill());
  if (stijl === 'plan' || stijl === 'fout') {
    const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
    ctx.fillStyle = doorzichtig(kleur, 0.4);
    ctx.fillRect(1, 1, maat - 2, maat - 2);
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(1, 1, maat - 2, maat - 2);
    ctx.setLineDash([]);
    ctx.fillStyle = doorzichtig(kleur, 1);
    for (const dx of [-5, 0, 5]) rondje(maat / 2 + dx, maat / 2, 1.8);
    doek.refresh();
    return sleutel;
  }
  // Schaduw rechtsonder (licht van linksboven), dan de kist: legergroen hout.
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
  ctx.fillRect(2, 2, maat, maat);
  ctx.fillStyle = meng(palet.mosgrauw, palet.zombiegroen, 0.45);
  ctx.fillRect(0, 0, maat, maat);
  // Binnenin (het bovenste deel, het deksel is half open): donker, met twee rijen koperen patronen.
  const rand = 3;
  const binnenB = maat - rand * 2;
  const binnenH = Math.round(binnenB * 0.55);
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.85);
  ctx.fillRect(rand, rand, binnenB, binnenH);
  for (let rij = 0; rij < 2; rij++) {
    for (let i = 0; i < 5; i++) {
      const x = rand + 2.3 + i * ((binnenB - 4.6) / 4);
      const y = rand + 2.5 + rij * (binnenH - 5);
      ctx.fillStyle = palet.kampvuur.hex;
      rondje(x, y, 1.6);
      ctx.fillStyle = palet.gloed.hex;
      rondje(x - 0.4, y - 0.4, 0.7);
    }
  }
  // Het deksel (onder), met naden tussen de planken en een gestencilde streep.
  const dekselY = rand + binnenH;
  ctx.fillStyle = meng(palet.mosgrauw, palet.zombiegroen, 0.6);
  ctx.fillRect(1, dekselY, maat - 2, maat - dekselY - 1);
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.55);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(1, dekselY);
  ctx.lineTo(maat - 1, dekselY);
  ctx.moveTo(1, dekselY + (maat - dekselY) / 2);
  ctx.lineTo(maat - 1, dekselY + (maat - dekselY) / 2);
  ctx.stroke();
  ctx.fillStyle = doorzichtig(palet.oudPapier, 0.6);
  ctx.fillRect(maat / 2 - 4.5, dekselY + 2, 9, 1.3);
  // Touwhandvatten links en rechts.
  ctx.strokeStyle = palet.aarde.hex;
  ctx.lineWidth = 1.4;
  for (const [x, kant] of [[0, -1], [maat, 1]] as const) {
    ctx.beginPath();
    ctx.arc(x, maat / 2, 3, kant < 0 ? Math.PI / 2 : -Math.PI / 2, kant < 0 ? Math.PI * 1.5 : Math.PI / 2);
    ctx.stroke();
  }
  // Rand en een licht randje linksboven.
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.75);
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, maat - 1, maat - 1);
  ctx.fillStyle = doorzichtig(palet.oudPapier, 0.18);
  ctx.fillRect(0, 0, maat, 1.2);
  ctx.fillRect(0, 0, 1.2, maat);
  doek.refresh();
  return sleutel;
}

function straatTextuur(scene: Phaser.Scene, stijl: PoortStijl): string {
  const sleutel = `${BOUW}-straat-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const breed = instellingen.straat.breedte;
  const r = breed / 2;
  const lang = MUUR_LENGTE + breed;
  const doek = scene.textures.createCanvas(sleutel, (lang + marge * 2) * FIJN, (breed + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  if (stijl === 'plan' || stijl === 'fout') {
    const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
    ctx.fillStyle = doorzichtig(kleur, 0.32);
    ctx.fillRect(r, 2, lang - breed, breed - 4);
    ctx.strokeStyle = doorzichtig(kleur, 0.95);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    for (const y of [2, breed - 2]) {
      ctx.beginPath();
      ctx.moveTo(r, y);
      ctx.lineTo(lang - r, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else {
    let zaad = 11;
    const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
    // De ondergrond (alleen het middenstuk): aangestampt gruis, met donkere randen langs de lange kanten.
    ctx.fillStyle = meng(palet.aarde, palet.beton, 0.45);
    ctx.fillRect(r, 1, lang - breed, breed - 2);
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.28);
    ctx.fillRect(r, 1, lang - breed, 2);
    ctx.fillRect(r, breed - 3, lang - breed, 2);
    // De keien: rijen dwars over de weg, verspringend, met een rafelige rand (de koppen zijn rond).
    const tinten = [meng(palet.beton, palet.oudPapier, 0.2), palet.beton.hex, meng(palet.beton, palet.aarde, 0.35), meng(palet.bot, palet.beton, 0.5), meng(palet.mosgrauw, palet.beton, 0.5)];
    const kei = 7;
    for (let y = 1.5, rij = 0; y < breed - 2; y += kei, rij++) {
      for (let x = -kei + (rij % 2) * (kei / 2); x < lang; x += kei) {
        const w = kei - 1.2 + (toeval() - 0.5) * 1.6;
        const h = kei - 1.4 + (toeval() - 0.5) * 1.2;
        const sx = x + (toeval() - 0.5) * 1.4;
        const sy = y + (toeval() - 0.5) * 1.0;
        const cx = sx + w / 2;
        const cy = sy + h / 2;
        const dx = cx < r ? cx - r : cx > lang - r ? cx - (lang - r) : 0;
        if (Math.hypot(dx, cy - r) > r - 2 - toeval() * 3) continue;
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
        ctx.fillRect(sx + 0.6, sy + 0.9, w, h);
        ctx.fillStyle = tinten[Math.floor(toeval() * tinten.length)];
        ctx.beginPath();
        ctx.roundRect(sx, sy, w, h, 1.8);
        ctx.fill();
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.16);
        ctx.fillRect(sx + 1, sy + 0.5, w - 2, 1.1);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.18);
        ctx.fillRect(sx + 1, sy + h - 1.4, w - 2, 1);
      }
    }
    // Een paar plukjes gras tussen de keien.
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = doorzichtig(palet.zombiegroen, 0.35);
      ctx.fillRect(r + toeval() * (lang - breed), 4 + toeval() * (breed - 8), 1.6, 1.6);
    }
  }
  doek.refresh();
  return sleutel;
}

/** Een kleur uit het landschap (rood, groen, blauw) als css-kleur. */
function landKleur(c: readonly number[], a = 1): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
}

/** De tekening (plan of fout) van een lijnvormig stuk: een vlak met een stippellijn langs de lange kanten. */
function lijnTekening(ctx: CanvasRenderingContext2D, x0: number, x1: number, breed: number, stijl: 'plan' | 'fout'): void {
  const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
  ctx.fillStyle = doorzichtig(kleur, 0.32);
  ctx.fillRect(x0, 2, x1 - x0, breed - 4);
  ctx.strokeStyle = doorzichtig(kleur, 0.95);
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  for (const y of [2, breed - 2]) {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/**
 * Een stuk gracht (sinds 0.50.0, extra deel B): een uitgegraven sleuf van boven, met hopen losse aarde langs de lange
 * kanten. Even groot als een stuk weg (één vakje plus aan elke kant een ronde kop). De kop is alleen de bodem (zonder
 * de hopen aarde): op een aansluiting valt hij precies over de bodem van het volgende stuk, zonder naad. `water`: een
 * kanaal (de gracht liep vol). Een tekening (plan, fout) is het middenstuk met een stippellijn langs de randen.
 */
function grachtTextuur(scene: Phaser.Scene, stijl: PoortStijl | 'water'): string {
  const sleutel = stijl === 'water' ? `${BOUW}-kanaal-echt` : `${BOUW}-gracht-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const breed = instellingen.gracht.breedte;
  const r = breed / 2;
  const lang = MUUR_LENGTE + breed;
  const doek = scene.textures.createCanvas(sleutel, (lang + marge * 2) * FIJN, (breed + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  if (stijl === 'plan' || stijl === 'fout') {
    lijnTekening(ctx, r, lang - r, breed, stijl);
    doek.refresh();
    return sleutel;
  }
  const k = maakKleuren();
  const nat = stijl === 'water';
  let zaad = nat ? 29 : 17;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  const rand = 7;
  const w = r - rand;
  // De bodem: een lange capsule (de koppen zijn rond). Van boven gezien licht aan de kanten en donker in het midden.
  const bodem = ctx.createLinearGradient(0, r - w, 0, r + w);
  if (nat) {
    bodem.addColorStop(0, landKleur(k.waterOndiep));
    bodem.addColorStop(0.5, landKleur(k.waterDiep));
    bodem.addColorStop(1, landKleur(k.waterOndiep));
  } else {
    bodem.addColorStop(0, landKleur(k.aardeLicht));
    bodem.addColorStop(0.5, landKleur(k.aardeDonker));
    bodem.addColorStop(1, landKleur(k.aardeLicht));
  }
  ctx.fillStyle = bodem;
  ctx.beginPath();
  ctx.arc(r, r, w, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.lineTo(lang - r, r - w);
  ctx.arc(lang - r, r, w, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
  if (nat) {
    // Rimpels op het water.
    for (let i = 0; i < 6; i++) {
      const x = r + toeval() * (lang - breed);
      const y = r - w * 0.6 + toeval() * w * 1.2;
      ctx.fillStyle = landKleur(k.schuim, 0.16 + toeval() * 0.1);
      ctx.fillRect(x, y, 4 + toeval() * 6, 1);
    }
  } else {
    // Wat kluiten en stenen op de bodem.
    for (let i = 0; i < 7; i++) {
      const x = r + toeval() * (lang - breed);
      const y = r - w * 0.7 + toeval() * w * 1.4;
      ctx.fillStyle = landKleur(toeval() < 0.5 ? k.aardeLicht : k.rotsDonker, 0.7);
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + toeval() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // De hopen aarde langs de lange kanten (alleen het middenstuk, en een klein stukje verder: geen gat in een bocht).
  const tinten = [landKleur(k.aardeLicht), landKleur(k.pad), landKleur(k.natZand), meng(palet.aarde, palet.mosgrauw, 0.3)];
  for (const kant of [0, 1]) {
    const yRand = kant === 0 ? 0 : breed - rand;
    // Schaduw van de hoop op de bodem (aan de binnenkant).
    ctx.fillStyle = doorzichtig(palet.nachtzwart, nat ? 0.22 : 0.3);
    ctx.fillRect(r - 4, kant === 0 ? rand - 0.5 : breed - rand - 1.5, lang - breed + 8, 2);
    for (let x = r - 4; x < lang - r + 4; x += 3.2) {
      const kr = 2 + toeval() * 1.8;
      const ky = yRand + rand / 2 + (toeval() - 0.5) * 3;
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
      ctx.beginPath();
      ctx.arc(x + 0.6, ky + 0.8, kr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tinten[Math.floor(toeval() * tinten.length)];
      ctx.beginPath();
      ctx.arc(x, ky, kr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Een paar plukjes gras op de hoop.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = landKleur(k.grasLicht, 0.7);
      ctx.fillRect(r + toeval() * (lang - breed), yRand + 1 + toeval() * (rand - 3), 1.6, 1.6);
    }
  }
  doek.refresh();
  return sleutel;
}

/**
 * De val (sinds 0.53.0, deel J), van boven gezien: een vierkante kuil met een rand van losse aarde, donker in het midden,
 * met negen aangepunte houten spiesen. `inhoud` zombies liggen erin (0 tot vol): bij een volle val zie je de spiesen bijna
 * niet meer. Als tekening: een stippelvierkant met drie spiesjes.
 */
function valTextuur(scene: Phaser.Scene, stijl: PoortStijl | number): string {
  const sleutel = `${BOUW}-val-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const maat = instellingen.val.maat;
  const doek = scene.textures.createCanvas(sleutel, (maat + marge * 2) * FIJN, (maat + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  const spies = (x: number, y: number, s: number, kleur: string, punt: string) => {
    // Van boven, een beetje schuin (naar rechtsboven gericht): een smalle driehoek met een lichte punt.
    ctx.fillStyle = kleur;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.5, y + s * 0.5);
    ctx.lineTo(x + s * 0.55, y - s * 0.55);
    ctx.lineTo(x + s * 0.5, y + s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = punt;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.2, y - s * 0.1);
    ctx.lineTo(x + s * 0.55, y - s * 0.55);
    ctx.lineTo(x + s * 0.35, y);
    ctx.closePath();
    ctx.fill();
  };
  if (stijl === 'plan' || stijl === 'fout') {
    const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
    ctx.fillStyle = doorzichtig(kleur, 0.4);
    ctx.fillRect(1, 1, maat - 2, maat - 2);
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(1, 1, maat - 2, maat - 2);
    ctx.setLineDash([]);
    for (const dx of [-7, 0, 7]) spies(maat / 2 + dx, maat / 2, 6, doorzichtig(kleur, 1), doorzichtig(palet.oudPapier, 0.9));
    doek.refresh();
    return sleutel;
  }
  const inhoud = Math.max(0, Math.min(instellingen.val.vol, typeof stijl === 'number' ? Math.floor(stijl) : 0));
  const k = maakKleuren();
  let zaad = 41;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  const rand = 6;
  const binnen = maat - rand * 2;
  // De kuil: donker in het midden, iets lichter aan de randen.
  const bodem = ctx.createRadialGradient(maat / 2, maat / 2, 1, maat / 2, maat / 2, binnen * 0.75);
  bodem.addColorStop(0, doorzichtig(palet.nachtzwart, 0.95));
  bodem.addColorStop(1, landKleur(k.aardeDonker));
  ctx.fillStyle = bodem;
  ctx.fillRect(rand - 1, rand - 1, binnen + 2, binnen + 2);
  // Negen spiesen (drie rijen van drie), met een schaduw op de bodem.
  const stap = binnen / 3;
  for (let rij = 0; rij < 3; rij++) {
    for (let i = 0; i < 3; i++) {
      const x = rand + stap * (i + 0.5) + (toeval() - 0.5) * 1.2;
      const y = rand + stap * (rij + 0.5) + (toeval() - 0.5) * 1.2;
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.5);
      ctx.beginPath();
      ctx.ellipse(x + 1, y + 1.2, 2.2, 1.3, -0.6, 0, Math.PI * 2);
      ctx.fill();
      spies(x, y, 5.2, meng(palet.hout, palet.aarde, 0.25), meng(palet.oudPapier, palet.hout, 0.35));
    }
  }
  // De zombies die erin liggen: een lijf met een hoofd, elk in een andere richting, en wat donker bloed.
  const plekken: readonly [number, number, number][] = [
    [0.36, 0.38, 0.5],
    [0.64, 0.62, 2.4],
    [0.62, 0.34, -0.9],
    [0.36, 0.66, 1.3],
    [0.5, 0.5, 3.6],
  ];
  for (let n = 0; n < inhoud; n++) {
    const [px, py, hoek] = plekken[n % plekken.length];
    const x = rand + binnen * px;
    const y = rand + binnen * py;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hoek);
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
    ctx.beginPath();
    ctx.ellipse(0.8, 1, 3.4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = doorzichtig(palet.roest, 0.55);
    ctx.beginPath();
    ctx.ellipse(1.5, 2.5, 3.2, 2.4, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meng(palet.zombiegroen, palet.mosgrauw, 0.35 + (n % 2) * 0.2);
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 3, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meng(palet.zombiegroen, palet.bot, 0.25);
    ctx.beginPath();
    ctx.arc(0, -5.6, 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Armen opzij.
    ctx.strokeStyle = meng(palet.zombiegroen, palet.mosgrauw, 0.5);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2.4, -1.5);
    ctx.lineTo(-4.8, 1.8);
    ctx.moveTo(2.4, -1.5);
    ctx.lineTo(4.6, -3.4);
    ctx.stroke();
    ctx.restore();
  }
  // De rand: hopen losse aarde rondom (de schaduw valt naar binnen), met hier en daar een plukje gras.
  const tinten = [landKleur(k.aardeLicht), landKleur(k.pad), landKleur(k.natZand), meng(palet.aarde, palet.mosgrauw, 0.3)];
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.3);
  ctx.fillRect(rand - 1, rand - 1, binnen + 2, 1.6);
  ctx.fillRect(rand - 1, rand - 1, 1.6, binnen + 2);
  const kluit = (x: number, y: number) => {
    const r = 1.8 + toeval() * 1.6;
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
    ctx.beginPath();
    ctx.arc(x + 0.6, y + 0.8, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tinten[Math.floor(toeval() * tinten.length)];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let d = 2; d <= maat - 2; d += 3) {
    kluit(d, rand / 2 + (toeval() - 0.5) * 2);
    kluit(d, maat - rand / 2 + (toeval() - 0.5) * 2);
    kluit(rand / 2 + (toeval() - 0.5) * 2, d);
    kluit(maat - rand / 2 + (toeval() - 0.5) * 2, d);
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = landKleur(k.grasLicht, 0.7);
    const opRand = toeval() < 0.5;
    ctx.fillRect(opRand ? toeval() * maat : toeval() * rand, opRand ? toeval() * rand : toeval() * maat, 1.6, 1.6);
  }
  doek.refresh();
  return sleutel;
}

/**
 * Een stuk tunnel (sinds 0.50.0, extra deel B): een gang door de berg, van boven gezien. Aangestampte aarde, donker
 * langs de wanden, en midden in het stuk een stut van hout (twee palen tegen de wanden en een balk eroverheen). Het
 * plaatje is één vakje lang plus TUNNEL_OVERLAP: de stukken lopen in elkaar over.
 */
function tunnelTextuur(scene: Phaser.Scene, stijl: PoortStijl): string {
  const sleutel = `${BOUW}-tunnel-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const breed = instellingen.tunnel.breedte;
  const lang = MUUR_LENGTE + TUNNEL_OVERLAP;
  const doek = scene.textures.createCanvas(sleutel, (lang + marge * 2) * FIJN, (breed + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  if (stijl === 'plan' || stijl === 'fout') {
    lijnTekening(ctx, 0, lang, breed, stijl);
    doek.refresh();
    return sleutel;
  }
  const k = maakKleuren();
  let zaad = 23;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  // De bodem, met de wanden in de schaduw.
  ctx.fillStyle = landKleur(k.natZand);
  ctx.fillRect(0, 0, lang, breed);
  const wand = ctx.createLinearGradient(0, 0, 0, breed);
  wand.addColorStop(0, doorzichtig(palet.nachtzwart, 0.7));
  wand.addColorStop(0.22, doorzichtig(palet.nachtzwart, 0.18));
  wand.addColorStop(0.5, doorzichtig(palet.nachtzwart, 0.08));
  wand.addColorStop(0.78, doorzichtig(palet.nachtzwart, 0.18));
  wand.addColorStop(1, doorzichtig(palet.nachtzwart, 0.7));
  ctx.fillStyle = wand;
  ctx.fillRect(0, 0, lang, breed);
  // Gruis op de bodem.
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = landKleur(toeval() < 0.5 ? k.rots : k.rotsDonker, 0.55);
    ctx.beginPath();
    ctx.arc(toeval() * lang, 8 + toeval() * (breed - 16), 0.7 + toeval() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // De stut: een balk dwars over de gang, met een paal tegen elke wand.
  const mx = lang / 2;
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
  ctx.fillRect(mx - 2, 1, 6, breed - 2);
  ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.2);
  ctx.fillRect(mx - 3, 0, 6, breed);
  ctx.fillStyle = doorzichtig(palet.oudPapier, 0.18);
  ctx.fillRect(mx - 2.5, 0, 1.5, breed);
  ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.45);
  for (const y of [0, breed - 8]) ctx.fillRect(mx - 4.5, y, 9, 8);
  doek.refresh();
  return sleutel;
}

/**
 * De ingang van een tunnel (sinds 0.50.0): een donker gat in de rotswand met een houten lijst (twee palen en een balk
 * erover) en wat losse stenen. In het plaatje loopt x van buiten (0) de berg in; y gaat dwars over de gang.
 */
function tunnelMondTextuur(scene: Phaser.Scene): string {
  const sleutel = `${BOUW}-tunnelmond`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const breed = instellingen.tunnel.breedte + 16;
  const diep = 28;
  const doek = scene.textures.createCanvas(sleutel, diep * FIJN, breed * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  const k = maakKleuren();
  let zaad = 37;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  // Het gat: hoe verder de berg in, hoe donkerder.
  const gat = ctx.createLinearGradient(6, 0, diep, 0);
  gat.addColorStop(0, doorzichtig(palet.nachtzwart, 0.55));
  gat.addColorStop(1, doorzichtig(palet.nachtzwart, 0.92));
  ctx.fillStyle = gat;
  ctx.beginPath();
  ctx.roundRect(6, 8, diep - 6, breed - 16, [0, 10, 10, 0]);
  ctx.fill();
  // Losse stenen langs de rotswand.
  for (let i = 0; i < 9; i++) {
    const y = toeval() < 0.5 ? 1 + toeval() * 7 : breed - 8 + toeval() * 7;
    ctx.fillStyle = landKleur(toeval() < 0.5 ? k.rots : k.rotsDonker, 0.95);
    ctx.beginPath();
    ctx.arc(3 + toeval() * (diep - 8), y, 1.6 + toeval() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // De houten lijst: twee palen tegen de wanden en een balk erover.
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
  ctx.fillRect(5, 4, 7, breed - 6);
  ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.15);
  ctx.fillRect(4, 3, 6, breed - 6);
  ctx.fillStyle = doorzichtig(palet.oudPapier, 0.2);
  ctx.fillRect(4.5, 3, 1.5, breed - 6);
  ctx.fillStyle = meng(palet.hout, palet.nachtzwart, 0.4);
  for (const y of [3, breed - 12]) ctx.fillRect(3, y, 9, 9);
  doek.refresh();
  return sleutel;
}

function bouwTextuur(scene: Phaser.Scene, soort: 'muur' | 'opslag' | 'tent' | 'hut' | 'proviand' | 'keuken' | HuisSoort | 'poort' | 'fakkel' | 'brug' | 'muurtoren' | 'uitkijktoren' | 'straat' | 'gracht' | 'tunnel' | 'munitiekist' | 'val', stijl: PoortStijl): string {
  if (soort === 'brug') return brugTextuur(scene, stijl);
  // Sinds 0.51.0 (extra deel C): de munitiekist.
  if (soort === 'munitiekist') return munitiekistTextuur(scene, stijl);
  // Sinds 0.53.0 (deel J): de val (leeg, met spiesen).
  if (soort === 'val') return valTextuur(scene, stijl === 'hout' ? 0 : stijl);
  if (soort === 'straat') return straatTextuur(scene, stijl);
  // Sinds 0.50.0 (extra deel B): gracht en tunnel.
  if (soort === 'gracht') return grachtTextuur(scene, stijl);
  if (soort === 'tunnel') return tunnelTextuur(scene, stijl);
  // Een hut (sinds 0.33.0) is zo groot als een tent, met dezelfde strook: dezelfde tekening.
  if (soort === 'hut') return bouwTextuur(scene, 'tent', stijl);
  const sleutel = `${BOUW}-${soort}-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  // Een tent en een proviandhut: het gebouw met rechts de strook vóór de ingang.
  // (Sinds 0.44.0 ook de keuken, de uitgebouwde proviandhut.)
  const metStrook = soort === 'tent' || soort === 'proviand' || soort === 'keuken';
  // Sinds 0.28.0 komen alle maten uit gebouwMaten (in vakjes): diep naar de ingang (x), breed langs de voorkant (y).
  const maatSoort = soort === 'proviand' ? 'proviand' : soort === 'keuken' ? 'keuken' : 'tent';
  const tentB = maatVan(maatSoort).diep;
  const tentH = maatVan(maatSoort).breed;
  const ingangStrook = soort === 'proviand' || soort === 'keuken' ? instellingen.proviand.ingangStrook : instellingen.tent.ingangStrook;
  // Een stuk muur is sinds 0.16.0 precies zo lang als het stuk (plus een klein beetje): op elke knik staat een paal.
  // (De omroepmast als tekening ook zo, sinds 0.32.0: een vierkant met schoren, zonder ingang.)
  const toren = soort === 'muurtoren' || soort === 'uitkijktoren' || soort === 'omroepmast';
  const huis = isHuis(soort) || soort === 'opslag' || toren ? maatVan(soort) : { diep: 0, breed: 0 };
  const alsMuur = soort === 'muur' || soort === 'poort';
  const wkStrook = soort === 'wapenkamer' ? instellingen.wapenkamer.ingangStrook : isTaak(soort) ? instellingen.taken.ingangStrook : 0;
  // Een fakkel (sinds 0.19.0): klein, met wat ruimte rond de vlam.
  const fakkel = instellingen.fakkel.maat + 8;
  const lang = alsMuur ? MUUR_LENGTE + MUUR_OVERLAP : metStrook ? tentB + ingangStrook : soort === 'fakkel' ? fakkel : soort === 'opslag' ? huis.diep + 8 : huis.diep + wkStrook;
  const hoog = alsMuur ? MUUR_DIKTE : metStrook ? tentH : soort === 'fakkel' ? fakkel : soort === 'opslag' ? huis.breed + 8 : huis.breed;
  const doek = scene.textures.createCanvas(sleutel, (lang + marge * 2) * FIJN, (hoog + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);

  // Eén stuk hek of muur: planken naast elkaar met palen aan de uiteinden.
  const plankenRij = (x: number, y: number, b: number, h: number, staand: boolean) => {
    if (stijl === 'plan' || stijl === 'fout') {
      const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
      ctx.fillStyle = doorzichtig(kleur, 0.45);
      ctx.fillRect(x, y, b, h);
      ctx.strokeStyle = doorzichtig(kleur, 1);
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(x + 0.6, y + 0.6, b - 1.2, h - 1.2);
      ctx.setLineDash([]);
      return;
    }
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
    ctx.fillRect(x + 2, y + 2, b, h);
    ctx.fillStyle = palet.hout.hex;
    ctx.fillRect(x, y, b, h);
    // Naden tussen de planken.
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.45);
    ctx.lineWidth = 0.8;
    const stap = 7;
    if (staand) for (let p = x + stap; p < x + b - 2; p += stap) ctx.beginPath(), ctx.moveTo(p, y + 1), ctx.lineTo(p, y + h - 1), ctx.stroke();
    else for (let p = y + stap; p < y + h - 2; p += stap) ctx.beginPath(), ctx.moveTo(x + 1, p), ctx.lineTo(x + b - 1, p), ctx.stroke();
    // Licht randje bovenop.
    ctx.fillStyle = doorzichtig(palet.oudPapier, 0.18);
    if (staand) ctx.fillRect(x, y, b, 1.5);
    else ctx.fillRect(x, y, 1.5, h);
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, b, h);
  };
  const paal = (x: number, y: number, maat: number) => {
    if (stijl !== 'hout') return;
    ctx.fillStyle = palet.aarde.hex;
    ctx.fillRect(x - maat / 2, y - maat / 2, maat, maat);
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.75);
    ctx.lineWidth = 1;
    ctx.strokeRect(x - maat / 2, y - maat / 2, maat, maat);
  };

  if (metStrook) {
    // Een tent-tekening (B6) of een proviandhut (0.15.0): het gebouw als vlak met een stippelrand en de nok, en rechts
    // een lichtere strook voor de ingang. (Het echte bouwwerk is het plaatje van de tent of de hut zelf.)
    const kleur = stijl === 'fout' ? palet.roest : palet.blauwdruk;
    ctx.fillStyle = doorzichtig(kleur, 0.45);
    ctx.fillRect(0, 0, tentB, tentH);
    ctx.fillStyle = doorzichtig(kleur, 0.2);
    ctx.fillRect(tentB, 0, ingangStrook, tentH);
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(1, 1, tentB - 2, tentH - 2);
    ctx.beginPath();
    ctx.moveTo(4, tentH / 2);
    ctx.lineTo(tentB - 4, tentH / 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeRect(tentB + 1, 1, ingangStrook - 2, tentH - 2);
    ctx.setLineDash([]);
  } else if (soort === 'poort') {
    // De poort (sinds 0.18.1): zo groot als één stuk muur. Dicht: twee houten deuren van staande planken met een
    // schuine schoor, een donkere naad in het midden. Open: de deuren staan opengeklapt tegen de zijkanten en je ziet
    // de grond met een drempel. Als tekening: het stippelvlak met de naad.
    if (stijl === 'plan' || stijl === 'fout') {
      plankenRij(0, 0, lang, hoog, true);
      ctx.strokeStyle = doorzichtig(stijl === 'plan' ? palet.blauwdruk : palet.roest, 1);
      ctx.lineWidth = 1.5;
      ctx.beginPath(), ctx.moveTo(lang / 2, 2), ctx.lineTo(lang / 2, hoog - 2), ctx.stroke();
    } else if (stijl === 'open' || stijl === 'vleugelOpen') {
      // Open: een uitgesleten drempel op de grond, en de deur van boven gezien opengedraaid: een smalle rij planken
      // langs de rand, vanaf het scharnier (links).
      ctx.fillStyle = doorzichtig(palet.aarde, 0.55);
      ctx.fillRect(0, hoog / 2 - 4, lang, 8);
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
      ctx.fillRect(0, hoog / 2 + 2, lang, 2);
      const deurLang = stijl === 'open' ? lang / 2 - 10 : lang - 14;
      plankenRij(10, 0, deurLang, 7, true);
      if (stijl === 'open') plankenRij(lang - 10 - deurLang, hoog - 7, deurLang, 7, true);
    } else if (stijl === 'vleugel') {
      // Eén deur, met het scharnier links: staande planken en een schuine schoor; rechts de naad met de andere deur.
      plankenRij(0, 2, lang, hoog - 4, true);
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath(), ctx.moveTo(4, hoog - 5), ctx.lineTo(lang - 4, 5), ctx.stroke();
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.8);
      ctx.fillRect(lang - 2, 2, 2, hoog - 4);
      ctx.fillStyle = palet.roest.hex;
      ctx.fillRect(1, 5, 5, 3);
      ctx.fillRect(1, hoog - 8, 5, 3);
    } else {
      const deur = (x: number, b: number, spiegel: boolean) => {
        plankenRij(x, 2, b, hoog - 4, true);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.6);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(spiegel ? x + b - 3 : x + 3, 5);
        ctx.lineTo(spiegel ? x + 3 : x + b - 3, hoog - 5);
        ctx.stroke();
      };
      deur(0, lang / 2 - 1, false);
      deur(lang / 2 + 1, lang / 2 - 1, true);
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.8);
      ctx.fillRect(lang / 2 - 1, 2, 2, hoog - 4);
    }
  } else if (soort === 'muur') {
    // Sinds 0.16.0 een muur om op te lopen: een loopbrug van dwarse planken, met aan beide kanten een donkere balk
    // (de rand waar je achter staat) en palen aan de uiteinden.
    const rand = Math.max(4, Math.round(hoog * 0.17));
    plankenRij(0, 0, lang, hoog, true);
    if (stijl === 'hout') {
      for (const y of [0, hoog - rand]) {
        ctx.fillStyle = palet.aarde.hex;
        ctx.fillRect(0, y, lang, rand);
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.12);
        ctx.fillRect(0, y, lang, 1);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
        ctx.lineWidth = 1;
        ctx.strokeRect(0, y, lang, rand);
      }
    } else {
      ctx.strokeStyle = doorzichtig(stijl === 'plan' ? palet.blauwdruk : palet.roest, 0.8);
      ctx.lineWidth = 1;
      for (const y of [rand, hoog - rand]) ctx.beginPath(), ctx.moveTo(2, y), ctx.lineTo(lang - 2, y), ctx.stroke();
    }
  } else if (soort === 'fakkel') {
    // Een fakkel (sinds 0.19.0), van boven gezien: een staak in de grond met een gewikkelde kop van lappen en een
    // vlam. Als tekening: een stippelcirkel met een stip.
    const m = fakkel / 2;
    const cirkel = (r: number) => (ctx.beginPath(), ctx.arc(m, m, r, 0, Math.PI * 2));
    if (stijl === 'plan' || stijl === 'fout') {
      const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
      ctx.fillStyle = doorzichtig(kleur, 0.4);
      cirkel(m - 2);
      ctx.fill();
      ctx.strokeStyle = doorzichtig(kleur, 1);
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = doorzichtig(kleur, 1);
      cirkel(3);
      ctx.fill();
    } else {
      // Een zachte gloed om de vlam (overdag zie je hem zo branden, ook zonder lichtcirkel).
      const gloed = ctx.createRadialGradient(m, m, 0, m, m, m);
      gloed.addColorStop(0, doorzichtig(palet.kampvuur, 0.55));
      gloed.addColorStop(1, doorzichtig(palet.kampvuur, 0));
      ctx.fillStyle = gloed;
      ctx.fillRect(0, 0, fakkel, fakkel);
      // De staak (licht van linksboven: schaduw rechtsonder) en de kop van gewikkelde lappen.
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.5);
      ctx.beginPath();
      ctx.arc(m + 1.5, m + 1.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palet.aarde.hex;
      cirkel(5.5);
      ctx.fill();
      ctx.strokeStyle = doorzichtig(palet.oudPapier, 0.55);
      ctx.lineWidth = 1;
      for (const r of [3.5, 5]) cirkel(r), ctx.stroke();
      // De vlam: oranje met een felle kern, iets uit het midden (wind).
      ctx.fillStyle = palet.kampvuur.hex;
      ctx.beginPath();
      ctx.ellipse(m - 0.5, m - 1, 4, 3.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palet.gloed.hex;
      ctx.beginPath();
      ctx.arc(m - 1, m - 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (toren) {
    // De torens als tekening (sinds 0.29.0): een vierkant met een stippelrand, een kruis (de schoren) en vier palen.
    // Het echte bouwwerk is geschilderd (gebouwVerf.ts).
    const m = huis.diep;
    const kleur = stijl === 'fout' ? palet.roest : palet.blauwdruk;
    plankenRij(0, 0, m, m, true);
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(m - 6, m - 6);
    ctx.moveTo(m - 6, 6);
    ctx.lineTo(6, m - 6);
    ctx.stroke();
    ctx.fillStyle = doorzichtig(kleur, 0.9);
    for (const [px, py] of [[5, 5], [m - 5, 5], [m - 5, m - 5], [5, m - 5]]) ctx.fillRect(px - 3.5, py - 3.5, 7, 7);
  } else if (isHuis(soort)) {
    // De wapenkamer en de taakgebouwen als tekening (sinds 0.28.0 met hun eigen maat): het vlak met een stippelrand en
    // de nok, rechts een lichtere strook voor de ingang. Het echte gebouw is geschilderd (gebouwVerf.ts).
    const { diep, breed } = huis;
    const kleur = stijl === 'fout' ? palet.roest : palet.blauwdruk;
    plankenRij(0, 0, diep, breed, true);
    ctx.fillStyle = doorzichtig(kleur, 0.2);
    ctx.fillRect(diep, 0, wkStrook, breed);
    ctx.strokeStyle = doorzichtig(kleur, 1);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // De barak en de werkplaats hebben een lang dak (de nok in de lengte); de rest een nok van achter naar voor.
    if (breed > diep) ctx.moveTo(diep / 2, 4), ctx.lineTo(diep / 2, breed - 4);
    else ctx.moveTo(4, breed / 2), ctx.lineTo(diep - 4, breed / 2);
    ctx.stroke();
    // (Het radiostation, sinds 0.48.0, heeft geen strook.)
    if (wkStrook > 0) {
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(diep + 1, 1, wkStrook - 2, breed - 2);
      ctx.setLineDash([]);
    }
  } else {
    // De opslag als tekening: een laag hekje rondom (het echte hek is geschilderd, zie gebouwVerf.ts).
    const m = huis.diep + 8;
    const n = huis.breed + 8;
    const d = 6;
    plankenRij(0, 0, m, d, true);
    plankenRij(0, n - d, m, d, true);
    plankenRij(0, d, d, n - 2 * d, false);
    plankenRij(m - d, d, d, n - 2 * d, false);
    for (const px of [d / 2, m / 2, m - d / 2]) for (const py of [d / 2, n / 2, n - d / 2]) if (px !== m / 2 || py !== n / 2) paal(px, py, 8);
  }
  doek.refresh();
  return sleutel;
}

/** Waar de blikjes in de proviand staan (in het eigen assenstelsel, midden in 0,0), en hoe groot. */
function proviandPlekken(soort: 'kist' | 'hut' | 'keuken'): { plekken: [number, number][]; maat: number } {
  // Sinds 0.28.0 met de maten uit gebouwMaten: diep (x, naar de ingang) en breed (y).
  const { diep, breed } = maatVan(soort === 'kist' ? 'kist' : soort === 'keuken' ? 'keuken' : 'proviand');
  const { eten } = instellingen.proviand[soort];
  const plekken: [number, number][] = [];
  if (soort === 'keuken') {
    // Sinds 0.44.0: op de toonbank langs de rand van het afdak (zie keuken in gebouwVerf), in twee rijen.
    const per = Math.ceil(eten / 2);
    const x = -diep / 2 + 44;
    for (let i = 0; i < eten; i++) {
      const rij = Math.floor(i / per);
      const k = i % per;
      plekken.push([x + 4 + rij * 6, -breed / 2 + 16 + ((k + 0.5) / per) * (breed - 32)]);
    }
    return { plekken, maat: 6 };
  }
  if (soort === 'kist') {
    // In de kist (binnen de rand): rijen van 3.
    const kolommen = 3;
    const rijen = Math.ceil(eten / kolommen);
    const b = diep - 26;
    const h = breed - 28;
    for (let i = 0; i < eten; i++) {
      const k = i % kolommen;
      const r = Math.floor(i / kolommen);
      plekken.push([0.5 + (k - (kolommen - 1) / 2) * (b / kolommen), (r - (rijen - 1) / 2) * (h / rijen)]);
    }
    return { plekken, maat: 9 };
  }
  // In de hut: op de vloer van de open voorkant (de voorste 16 beeldpunten), in twee rijen langs de voorkant.
  const per = Math.ceil(eten / 2);
  for (let i = 0; i < eten; i++) {
    const rij = Math.floor(i / per);
    const k = i % per;
    plekken.push([diep / 2 - 12 + rij * 7, -breed / 2 + 6 + ((k + 0.5) / per) * (breed - 12)]);
  }
  return { plekken, maat: 6 };
}

/** In elke teller staat het getal even ver rechts van het midden van het icoon (sinds 0.11.0: één nette rij). */
const TELLER_GETAL_X = 16;

/** Eenmalig een plaatje van een stam: schors met een lichte zaagkant aan beide uiteinden. */
/** Een klein toeval met een vast begin (zodat een plaatje er elke keer hetzelfde uitziet). */
function vastToeval(zaad: number): () => number {
  let z = zaad;
  return () => (z = (z * 16807) % 2147483647) / 2147483647;
}

/** Een onregelmatige veelhoek rond (mx, my): een brok steen. */
function brokPad(ctx: CanvasRenderingContext2D, mx: number, my: number, rx: number, ry: number, punten: number, toeval: () => number): void {
  ctx.beginPath();
  for (let i = 0; i < punten; i++) {
    const a = (i / punten) * Math.PI * 2 + toeval() * 0.3;
    const f = 0.78 + toeval() * 0.28;
    const x = mx + Math.cos(a) * rx * f;
    const y = my + Math.sin(a) * ry * f;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Een blok steen (sinds 0.26.0, K20): een hoekig grijs brok met licht van linksboven, zo groot als een stam. Ligt op
 * de grond na het hakken van een rots, en op de rug van wie het draagt.
 */
function steenBlokTextuur(scene: Phaser.Scene): string {
  const sleutel = 'vormen-steenblok';
  if (scene.textures.exists(sleutel)) return sleutel;
  const b = 16;
  const h = 13;
  const marge = 3;
  const doek = scene.textures.createCanvas(sleutel, (b + marge * 2) * FIJN, (h + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
  ctx.beginPath();
  ctx.moveTo(4, 2), ctx.lineTo(b - 1, 2), ctx.lineTo(b + 1.5, h - 1), ctx.lineTo(3, h + 1.5), ctx.lineTo(1, 6);
  ctx.closePath();
  ctx.fill();
  const vlak = () => {
    ctx.beginPath();
    ctx.moveTo(2.5, 0.5), ctx.lineTo(b - 2.5, 0), ctx.lineTo(b, h - 3), ctx.lineTo(b - 3, h), ctx.lineTo(1, h - 1), ctx.lineTo(0, 4);
    ctx.closePath();
  };
  vlak();
  ctx.fillStyle = meng(palet.beton, palet.bot, 0.35);
  ctx.fill();
  // De bovenkant iets lichter, de zijkant rechtsonder donkerder.
  ctx.fillStyle = doorzichtig(palet.bot, 0.22);
  ctx.beginPath();
  ctx.moveTo(2.5, 0.5), ctx.lineTo(b - 2.5, 0), ctx.lineTo(b - 4, 5), ctx.lineTo(1.5, 5.5), ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
  ctx.beginPath();
  ctx.moveTo(b - 4, 5), ctx.lineTo(b, h - 3), ctx.lineTo(b - 3, h), ctx.lineTo(b - 5, h - 1);
  ctx.closePath();
  ctx.fill();
  vlak();
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.65);
  ctx.lineWidth = 1;
  ctx.stroke();
  doek.refresh();
  return sleutel;
}

/**
 * Een rots (sinds 0.26.0, K20): een groot, grauw brok met een paar kleinere stenen ernaast, barsten en licht van
 * linksboven. Hier hak je steen uit. Vier varianten (één keer getekend).
 */
function rotsTextuur(scene: Phaser.Scene, variant: number): string {
  const sleutel = `vormen-rots-${variant}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const maat = 64;
  const doek = scene.textures.createCanvas(sleutel, maat * FIJN, maat * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  const toeval = vastToeval(97 + variant * 131);
  const m = maat / 2;
  const brokken: [number, number, number, number][] = [
    [m + 7 + toeval() * 4, m + 9, 8, 6],
    [m - 12, m + 10 + toeval() * 3, 6, 5],
    [m, m, 21, 17],
  ];
  for (const [x, y, rx, ry] of brokken) {
    const vorm = vastToeval(13 + variant * 7 + rx);
    brokPad(ctx, x + 3, y + 4, rx, ry, 9, vastToeval(13 + variant * 7 + rx));
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
    ctx.fill();
    brokPad(ctx, x, y, rx, ry, 9, vorm);
    ctx.fillStyle = meng(palet.beton, palet.bot, 0.22);
    ctx.fill();
    // Licht van linksboven: een lichtere vlek, en donker rechtsonder.
    const glans = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
    glans.addColorStop(0, doorzichtig(palet.bot, 0.3));
    glans.addColorStop(0.55, doorzichtig(palet.bot, 0));
    glans.addColorStop(1, doorzichtig(palet.nachtzwart, 0.35));
    ctx.fillStyle = glans;
    ctx.fill();
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  // Barsten in het grote brok.
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.5);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    let x = m - 10 + toeval() * 20;
    let y = m - 9 + toeval() * 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += (toeval() - 0.4) * 7;
      y += 2 + toeval() * 4;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  doek.refresh();
  return sleutel;
}

/**
 * Een stuk stenen muur (sinds 0.26.0, K20), even groot als een stuk houten muur: gemetselde grijze blokken in
 * rijen (om en om verspringend), met voegen en licht van linksboven.
 */
function steenMuurTextuur(scene: Phaser.Scene): string {
  const sleutel = 'vormen-steenmuur';
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  const lang = MUUR_LENGTE + MUUR_OVERLAP;
  const hoog = MUUR_DIKTE;
  const doek = scene.textures.createCanvas(sleutel, (lang + marge * 2) * FIJN, (hoog + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
  ctx.fillRect(2, 2, lang, hoog);
  // De voeg (donker) onder alles.
  ctx.fillStyle = meng(palet.beton, palet.nachtzwart, 0.45);
  ctx.fillRect(0, 0, lang, hoog);
  const toeval = vastToeval(41);
  const rijen = 3;
  const rij = hoog / rijen;
  for (let r = 0; r < rijen; r++) {
    let x = r % 2 ? -7 : 0;
    while (x < lang) {
      const b = 12 + toeval() * 6;
      const x0 = Math.max(0, x) + 0.8;
      const x1 = Math.min(lang, x + b) - 0.8;
      if (x1 > x0) {
        const y0 = r * rij + 0.8;
        ctx.fillStyle = meng(palet.beton, palet.bot, 0.18 + toeval() * 0.14);
        ctx.fillRect(x0, y0, x1 - x0, rij - 1.6);
        ctx.fillStyle = doorzichtig(palet.bot, 0.2);
        ctx.fillRect(x0, y0, x1 - x0, 1.2);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.22);
        ctx.fillRect(x0, y0 + rij - 2.8, x1 - x0, 1.2);
      }
      x += b;
    }
  }
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.6);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(0.6, 0.6, lang - 1.2, hoog - 1.2);
  doek.refresh();
  return sleutel;
}

function stamTextuur(scene: Phaser.Scene): string {
  if (scene.textures.exists(STAM)) return STAM;
  const marge = 3;
  const b = STAM_LENGTE + marge * 2;
  const h = STAM_DIKTE + marge * 2;
  const doek = scene.textures.createCanvas(STAM, b * FIJN, h * FIJN);
  if (!doek) return STAM;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  const r = STAM_DIKTE / 2;
  const my = marge + r;
  // Schaduw.
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
  ctx.fillRect(marge + 2, marge + 2, STAM_LENGTE, STAM_DIKTE);
  // Schors.
  ctx.fillStyle = palet.hout.hex;
  ctx.fillRect(marge, marge, STAM_LENGTE, STAM_DIKTE);
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.6);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(marge, marge, STAM_LENGTE, STAM_DIKTE);
  // Lijntjes in de schors.
  ctx.strokeStyle = doorzichtig(palet.aarde, 0.9);
  ctx.lineWidth = 1;
  for (const [x0, x1, y] of [[6, 16, my - 1.5], [12, 26, my + 1.8], [20, 30, my - 0.5]]) {
    ctx.beginPath();
    ctx.moveTo(marge + x0, y);
    ctx.lineTo(marge + x1, y);
    ctx.stroke();
  }
  // De zaagkanten: licht bruin hout (hout met een waas oud papier erover) met een paar jaarringen.
  for (const x of [marge, marge + STAM_LENGTE]) {
    const ovaal = (rx: number, ry: number) => {
      ctx.beginPath();
      ctx.ellipse(x, my, rx, ry, 0, 0, Math.PI * 2);
    };
    ovaal(2.4, r);
    ctx.fillStyle = palet.hout.hex;
    ctx.fill();
    ctx.fillStyle = doorzichtig(palet.oudPapier, 0.32);
    ctx.fill();
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.55);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.strokeStyle = doorzichtig(palet.hout, 0.9);
    ctx.lineWidth = 0.45;
    for (const deel of [0.68, 0.4]) {
      ovaal(2.4 * deel, r * deel);
      ctx.stroke();
    }
    ctx.fillStyle = doorzichtig(palet.aarde, 0.9);
    ovaal(0.45, 0.9);
    ctx.fill();
  }
  doek.refresh();
  return STAM;
}

/**
 * Eenmalig de kampgrond: een onregelmatige plek platgetrapte aarde die zacht overgaat in het gras.
 * Geen perfecte cirkels: veel zachte vlekken op een grillige rand, met wat steentjes en plukjes gras.
 * `straal` is ongeveer hoe ver de aarde reikt (in de wereld); het plaatje is iets groter voor de zachte rand.
 */
function kampgrondTextuur(scene: Phaser.Scene, straal: number): string {
  if (scene.textures.exists(KAMPGROND)) return KAMPGROND;
  const maat = Math.ceil(straal * 2.6);
  const fijn = 2; // zachte vlekken hoeven minder fijn
  const doek = scene.textures.createCanvas(KAMPGROND, maat * fijn, maat * fijn);
  if (!doek) return KAMPGROND;
  const ctx = doek.getContext();
  ctx.scale(fijn, fijn);
  const m = maat / 2;
  let s = 31;
  const toeval = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Een grillige rand: de straal golft rond (een paar golven over elkaar).
  const golven = [0, 1, 2].map(() => ({ fase: toeval() * Math.PI * 2, sterkte: 0.08 + toeval() * 0.1 }));
  const rand = (hoek: number) => straal * (1 + golven.reduce((som, g, i) => som + Math.sin(hoek * (i + 2) + g.fase) * g.sterkte, 0));
  const vlek = (x: number, y: number, r: number, alpha: number) => {
    const verloop = ctx.createRadialGradient(x, y, 0, x, y, r);
    verloop.addColorStop(0, doorzichtig(palet.aarde, alpha));
    verloop.addColorStop(0.6, doorzichtig(palet.aarde, alpha * 0.6));
    verloop.addColorStop(1, doorzichtig(palet.aarde, 0));
    ctx.fillStyle = verloop;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Veel zachte vlekken binnen de grillige rand: in het midden dichter, naar buiten toe losser.
  for (let i = 0; i < 140; i++) {
    const hoek = toeval() * Math.PI * 2;
    const deel = Math.sqrt(toeval());
    const afstand = rand(hoek) * deel * 0.85;
    vlek(m + Math.cos(hoek) * afstand, m + Math.sin(hoek) * afstand, straal * (0.18 + toeval() * 0.22), 0.16 + (1 - deel) * 0.14);
  }
  // Een paar uitlopers (paadjes die het gras in gaan).
  for (let p = 0; p < 4; p++) {
    const hoek = toeval() * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      const afstand = rand(hoek) * (0.8 + k * 0.1);
      const zij = hoek + (toeval() - 0.5) * 0.15;
      vlek(m + Math.cos(zij) * afstand, m + Math.sin(zij) * afstand, straal * (0.12 - k * 0.012), 0.14);
    }
  }
  // Steentjes en plukjes gras die nog net overeind staan.
  for (let i = 0; i < 40; i++) {
    const hoek = toeval() * Math.PI * 2;
    const afstand = rand(hoek) * Math.sqrt(toeval()) * 0.9;
    const x = m + Math.cos(hoek) * afstand;
    const y = m + Math.sin(hoek) * afstand;
    if (toeval() < 0.5) {
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.18);
      ctx.beginPath();
      ctx.ellipse(x, y, 1.5 + toeval() * 2, 1 + toeval() * 1.5, toeval() * 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = doorzichtig(palet.zombiegroen, 0.14);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (toeval() - 0.5) * 4, y - 3 - toeval() * 3);
      ctx.stroke();
    }
  }
  doek.refresh();
  return KAMPGROND;
}

/**
 * Eenmalig de boomvormen, naast elkaar op één plaatje (frames 0, 1, 2). Van bovenaf: schaduw, een donkere kruin
 * met lichtere bollen erop. Eén plaatje voor alle bomen: honderden bomen tekenen gaat zo in één keer.
 */
function boomTextuur(scene: Phaser.Scene): string {
  if (scene.textures.exists(BOOM)) return BOOM;
  const doek = scene.textures.createCanvas(BOOM, BOOM_MAAT * BOOM_VORMEN * FIJN, BOOM_MAAT * FIJN);
  if (!doek) return BOOM;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  // Geschilderd zoals het landschap (sinds 0.27.0): bollen bladeren met een donkere rand, licht van linksboven en
  // een schaduw naar rechtsonder. Daarom draaien de bomen niet meer (het licht moet overal van dezelfde kant komen).
  const lijn = meng(palet.nachtzwart, palet.asfalt, 0.3);
  const donker = meng(palet.mosgrauw, palet.nachtzwart, 0.4);
  const blad = meng(palet.mosgrauw, palet.zombiegroen, 0.28);
  const licht = meng(palet.mosgrauw, palet.zombiegroen, 0.66, 0.8);
  const nerf = meng(palet.mosgrauw, palet.nachtzwart, 0.55, 0.55);
  const t = vastToeval(1357);
  const r = (BOOM_MAAT - 10) / 2 / 1.12;
  const bol = (x: number, y: number, straal: number) => {
    ctx.moveTo(x + straal, y);
    ctx.arc(x, y, straal, 0, Math.PI * 2);
  };
  for (let v = 0; v < BOOM_VORMEN; v++) {
    const mx = v * BOOM_MAAT + BOOM_MAAT / 2;
    const my = BOOM_MAAT / 2;
    const bollen: [number, number, number][] = [];
    const aantal = 6 + (v % 4);
    const draai = t() * Math.PI * 2;
    for (let i = 0; i < aantal; i++) {
      const hoek = draai + (i / aantal) * Math.PI * 2 + (t() - 0.5) * 0.5;
      const afstand = r * (0.5 + 0.12 * t());
      bollen.push([mx + Math.cos(hoek) * afstand, my + Math.sin(hoek) * afstand, r * (0.44 + 0.14 * t())]);
    }
    bollen.push([mx + (t() - 0.5) * r * 0.3, my + (t() - 0.5) * r * 0.3, r * 0.56]);
    const vul = (kleur: string, dx: number, dy: number, schaal: number, extra = 0) => {
      ctx.fillStyle = kleur;
      ctx.beginPath();
      for (const [x, y, st] of bollen) bol(x + dx * st, y + dy * st, st * schaal + extra);
      ctx.fill();
    };
    vul(doorzichtig(palet.nachtzwart, 0.38), 0.32, 0.4, 1);
    vul(lijn, 0, 0, 1, 1.4);
    vul(donker, 0, 0, 1);
    vul(blad, -0.16, -0.2, 0.8);
    vul(licht, -0.36, -0.42, 0.36);
    // Een paar donkere vegen tussen de bollen (blad in de schaduw), zodat het geen egale bol is.
    ctx.strokeStyle = nerf;
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x, y, st] of bollen) {
      const h = t() * Math.PI * 2;
      ctx.moveTo(x + Math.cos(h) * st * 0.5, y + Math.sin(h) * st * 0.5);
      ctx.quadraticCurveTo(x + st * 0.15, y + st * 0.25, x + Math.cos(h + 1.4) * st * 0.55, y + Math.sin(h + 1.4) * st * 0.55);
    }
    ctx.stroke();
    doek.add(v, 0, v * BOOM_MAAT * FIJN, 0, BOOM_MAAT * FIJN, BOOM_MAAT * FIJN);
  }
  doek.refresh();
  return BOOM;
}

/** Eenmalig een plaatje van een munt maken (veel munten tegelijk tekenen gaat zo sneller). */
function muntTextuur(scene: Phaser.Scene): string {
  if (!scene.textures.exists(MUNT)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(palet.nachtzwart.getal, 0.5).fillCircle(7, 8, 5.5);
    g.fillStyle(palet.gloed.getal, 1).fillCircle(6, 6, 5.5);
    g.lineStyle(1.5, palet.kampvuur.getal, 1).strokeCircle(6, 6, 5.5);
    g.lineStyle(1, palet.kampvuur.getal, 0.8).strokeCircle(6, 6, 2.5);
    g.fillStyle(palet.oudPapier.getal, 0.9).fillRect(3.5, 3, 2, 1.5);
    g.generateTexture(MUNT, 14, 14);
    g.destroy();
  }
  return MUNT;
}

/** Maakt eenmalig de zachte gloed (een rond kleurverloop) en een vonkje. */
function maakTexturen(scene: Phaser.Scene): void {
  if (!scene.textures.exists(GLOED)) {
    const maat = 512;
    const doek = scene.textures.createCanvas(GLOED, maat, maat);
    if (doek) {
      const ctx = doek.getContext();
      const verloop = ctx.createRadialGradient(maat / 2, maat / 2, 0, maat / 2, maat / 2, maat / 2);
      verloop.addColorStop(0, doorzichtig(palet.gloed, 0.55));
      verloop.addColorStop(0.18, doorzichtig(palet.kampvuur, 0.4));
      verloop.addColorStop(0.5, doorzichtig(palet.kampvuur, 0.12));
      verloop.addColorStop(1, doorzichtig(palet.kampvuur, 0));
      ctx.fillStyle = verloop;
      ctx.fillRect(0, 0, maat, maat);
      doek.refresh();
    }
  }
  if (!scene.textures.exists(VONK)) {
    const g = scene.make.graphics({}, false);
    g.fillStyle(palet.gloed.getal, 1).fillRect(0, 0, 3, 3);
    g.generateTexture(VONK, 3, 3);
    g.destroy();
  }
}

/**
 * Getekende voorwerpen zonder eigen plaatje (sinds 0.41.0, deel B): sniper, demper, rugtas en bodyarmor. In dezelfde
 * stijl als het pistool: platte vlakken met een donkere rand, rond (0, 0), ongeveer 28 breed.
 */
/**
 * De kist voor voorwerpen bij je tent (sinds 0.41.0, deel B): een houten kist met ijzeren banden en een slot, van
 * boven gezien, één keer getekend (fijn, zodat hij scherp blijft). Geeft de sleutel van het plaatje (24 x 18 groot).
 */
export function kistPlaatje(scene: Phaser.Scene): string {
  const sleutel = 'kist-voorwerpen';
  if (scene.textures.exists(sleutel)) return sleutel;
  const f = 4;
  const g = scene.make.graphics({}, false);
  g.fillStyle(palet.nachtzwart.getal, 0.35).fillRoundedRect(2 * f, 3 * f, 24 * f, 18 * f, 3 * f);
  g.fillStyle(palet.hout.getal, 1).fillRoundedRect(0, 0, 24 * f, 18 * f, 3 * f);
  g.fillStyle(palet.aarde.getal, 1).fillRect(2 * f, 6 * f, 20 * f, 1.2 * f).fillRect(2 * f, 11 * f, 20 * f, 1.2 * f);
  g.fillStyle(palet.beton.getal, 1).fillRect(5 * f, 0, 2.5 * f, 18 * f).fillRect(16.5 * f, 0, 2.5 * f, 18 * f);
  g.fillStyle(palet.gloed.getal, 0.9).fillRect(10.5 * f, 7 * f, 3 * f, 4 * f);
  g.lineStyle(1.2 * f, palet.nachtzwart.getal, 1).strokeRoundedRect(0.6 * f, 0.6 * f, 22.8 * f, 16.8 * f, 3 * f);
  g.generateTexture(sleutel, 26 * f, 21 * f);
  g.destroy();
  return sleutel;
}

/**
 * Een bundeltje (sinds 0.42.0, deel C): een dichtgeknoopte zak van grauw linnen voor eten, lappen en schroot. Op de rug
 * van wie het draagt, of op de grond waar het neergelegd is. Gemaakt op 4x, getoond op ongeveer 0,3.
 */
export function bundelPlaatje(scene: Phaser.Scene): string {
  const sleutel = 'bundel';
  if (scene.textures.exists(sleutel)) return sleutel;
  const f = 4;
  const g = scene.make.graphics({}, false);
  g.fillStyle(palet.nachtzwart.getal, 0.35).fillEllipse(13 * f, 15 * f, 20 * f, 13 * f);
  g.fillStyle(palet.oudPapier.getal, 1).fillEllipse(11 * f, 13 * f, 19 * f, 14 * f);
  g.fillStyle(palet.aarde.getal, 0.45).fillEllipse(13 * f, 15 * f, 11 * f, 7 * f);
  // De knoop en de punten van de doek.
  g.fillStyle(palet.oudPapier.getal, 1).fillTriangle(8 * f, 5 * f, 14 * f, 5 * f, 11 * f, 8 * f);
  g.fillStyle(palet.hout.getal, 1).fillCircle(11 * f, 6.5 * f, 2 * f);
  g.lineStyle(1.2 * f, palet.nachtzwart.getal, 1).strokeEllipse(11 * f, 13 * f, 19 * f, 14 * f);
  g.lineStyle(0.8 * f, palet.nachtzwart.getal, 0.6).lineBetween(6 * f, 12 * f, 10 * f, 17 * f).lineBetween(13 * f, 10 * f, 16 * f, 16 * f);
  g.generateTexture(sleutel, 24 * f, 22 * f);
  g.destroy();
  return sleutel;
}

/**
 * Een bessenstruik (sinds 0.43.0, deel D): een bos bladeren in een paar groentinten, vol met donkerrode bessen of
 * (geplukt) alleen blad. Eén plaatje per toestand, één keer gemaakt.
 */
export function struikPlaatje(scene: Phaser.Scene, vol: boolean): string {
  const sleutel = vol ? 'struik-vol' : 'struik-leeg';
  if (scene.textures.exists(sleutel)) return sleutel;
  const f = 4;
  const g = scene.make.graphics({}, false);
  const donker = mengGetal(palet.mosgrauw, palet.nachtzwart, 0.35);
  const blad = mengGetal(palet.mosgrauw, palet.bladgroen, 0.38);
  const licht = mengGetal(palet.mosgrauw, palet.bladgroen, 0.62);
  g.fillStyle(palet.nachtzwart.getal, 0.35).fillEllipse(19 * f, 22 * f, 32 * f, 16 * f);
  // Bladeren: grote, donkere bollen onder, lichtere erboven (het licht komt van linksboven).
  const bollen: [number, number, number][] = [[10, 16, 8], [19, 18, 9], [27, 15, 8], [15, 10, 8], [23, 9, 8]];
  g.fillStyle(donker, 1);
  for (const [x, y, r] of bollen) g.fillCircle(x * f, (y + 1) * f, r * f);
  g.fillStyle(blad, 1);
  for (const [x, y, r] of bollen) g.fillCircle((x - 0.6) * f, (y - 0.4) * f, (r - 1.2) * f);
  g.fillStyle(licht, 0.9);
  for (const [x, y, r] of bollen) g.fillCircle((x - 2) * f, (y - 2) * f, (r * 0.45) * f);
  // Een paar donkere bladnerven.
  g.lineStyle(0.7 * f, donker, 0.8).lineBetween(12 * f, 15 * f, 16 * f, 19 * f).lineBetween(22 * f, 11 * f, 25 * f, 15 * f);
  if (vol) {
    const bes = mengGetal(palet.roest, palet.paars, 0.35);
    const plekken: [number, number][] = [[9, 13], [13, 18], [17, 12], [21, 17], [25, 12], [28, 17], [19, 7], [14, 8], [24, 20], [11, 20]];
    for (const [x, y] of plekken) {
      g.fillStyle(palet.nachtzwart.getal, 0.5).fillCircle((x + 0.5) * f, (y + 0.6) * f, 2 * f);
      g.fillStyle(bes, 1).fillCircle(x * f, y * f, 1.9 * f);
      g.fillStyle(palet.oudPapier.getal, 0.7).fillCircle((x - 0.6) * f, (y - 0.6) * f, 0.6 * f);
    }
  }
  g.generateTexture(sleutel, 38 * f, 30 * f);
  g.destroy();
  return sleutel;
}

/**
 * Een bankje rond het vuur (sinds 0.44.0, deel E), van boven: twee planken op twee stammetjes, met een zachte schaduw.
 * Langs x (36 lang in de wereld), dwars y. Eén keer getekend (op f = 4) en hergebruikt.
 */
export function bankPlaatje(scene: Phaser.Scene): string {
  const sleutel = 'bankje';
  if (scene.textures.exists(sleutel)) return sleutel;
  const f = 4;
  const B = 40;
  const H = 18;
  const g = scene.make.graphics({}, false);
  const donker = mengGetal(palet.hout, palet.nachtzwart, 0.45);
  const plank = mengGetal(palet.hout, palet.oudPapier, 0.12);
  const plank2 = mengGetal(palet.hout, palet.aarde, 0.3);
  const licht = mengGetal(palet.hout, palet.oudPapier, 0.45);
  // Schaduw (licht van linksboven: schaduw rechtsonder).
  g.fillStyle(palet.nachtzwart.getal, 0.32).fillRoundedRect(4.5 * f, 5.5 * f, 33 * f, 11 * f, 3 * f);
  // De stammetjes eronder, aan beide uiteinden (je ziet de zaagkant).
  for (const x of [8, 32]) {
    g.fillStyle(donker, 1).fillEllipse(x * f, 9.5 * f, 7 * f, 12 * f);
    g.fillStyle(mengGetal(palet.hout, palet.oudPapier, 0.3), 1).fillEllipse((x - 0.3) * f, 9.2 * f, 5 * f, 10 * f);
    g.lineStyle(0.6 * f, donker, 0.8).strokeEllipse((x - 0.3) * f, 9.2 * f, 3 * f, 6 * f);
  }
  // Twee planken, elk iets anders van kleur, met nerven en een lichte rand aan de lichtkant.
  const planken: [number, number][] = [[4, plank], [9.6, plank2]];
  for (const [y, kleur] of planken) {
    g.fillStyle(donker, 1).fillRoundedRect(2.4 * f, (y - 0.4) * f, 35.2 * f, 5.6 * f, 1.2 * f);
    g.fillStyle(kleur, 1).fillRoundedRect(3 * f, y * f, 34 * f, 4.6 * f, 1 * f);
    g.fillStyle(licht, 0.55).fillRect(3.6 * f, (y + 0.4) * f, 32.8 * f, 0.9 * f);
    g.lineStyle(0.45 * f, donker, 0.55);
    g.lineBetween(6 * f, (y + 2.4) * f, 15 * f, (y + 2.1) * f).lineBetween(19 * f, (y + 2.8) * f, 33 * f, (y + 2.5) * f);
    // Spijkers.
    g.fillStyle(palet.nachtzwart.getal, 0.7).fillCircle(8 * f, (y + 2.3) * f, 0.5 * f).fillCircle(32 * f, (y + 2.3) * f, 0.5 * f);
  }
  g.generateTexture(sleutel, B * f, H * f);
  g.destroy();
  return sleutel;
}

/** Voorwerpen met een plaatje van de eigenaar (de rest wordt getekend). Hardloopschoenen: de laarzen. */
const FOTO: Partial<Record<Voorwerp, IcoonNaam>> = { mes: 'mes', bijl: 'hakbijl', lantaarn: 'lantaarn', radio: 'radio', hamer: 'hamer', houweel: 'houweel', schep: 'schep', schoenen: 'laarzen' };

export function tekenSniper(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  // Lange loop, kijker erop, houten kolf.
  g.fillStyle(palet.beton.getal, 1).fillRect(-6, -3, 22, 4).fillRect(-2, -9, 11, 4);
  g.fillStyle(palet.hout.getal, 1).fillTriangle(-17, -3, -6, -3, -17, 7).fillRect(-6, -3, 6, 6);
  g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRect(-6, -3, 22, 4).strokeRect(-2, -9, 11, 4).strokeTriangle(-17, -3, -6, -3, -17, 7);
  g.lineBetween(1, -5, 1, -3).lineBetween(6, -5, 6, -3);
  return g;
}

export function tekenDemper(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  // Een dikke buis met ringen, schuin.
  g.fillStyle(palet.beton.getal, 1).fillRoundedRect(-14, -5, 28, 10, 3);
  g.fillStyle(palet.asfalt.getal, 1).fillRect(10, -3, 4, 6);
  g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRoundedRect(-14, -5, 28, 10, 3);
  g.lineStyle(1, palet.nachtzwart.getal, 0.8).lineBetween(-6, -5, -6, 5).lineBetween(0, -5, 0, 5).lineBetween(6, -5, 6, 5);
  g.setAngle(-30);
  return g;
}

export function tekenRugtas(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  // Leren tas met een klep, een vakje voorop en twee riemen.
  g.fillStyle(palet.aarde.getal, 1).fillRoundedRect(-11, -10, 22, 24, 5);
  g.fillStyle(palet.hout.getal, 1).fillRoundedRect(-11, -12, 22, 11, 4).fillRoundedRect(-7, 3, 14, 8, 2);
  g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRoundedRect(-11, -10, 22, 24, 5).strokeRoundedRect(-11, -12, 22, 11, 4).strokeRoundedRect(-7, 3, 14, 8, 2);
  g.fillStyle(palet.gloed.getal, 0.9).fillRect(-1.5, -3, 3, 3);
  g.lineStyle(2, palet.asfalt.getal, 1).lineBetween(-6, -14, -6, -12).lineBetween(6, -14, 6, -12);
  return g;
}

export function tekenPantser(g: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  // Een vest met twee platen en schouderbanden.
  g.fillStyle(palet.mosgrauw.getal, 1).fillPoints([
    { x: -12, y: -12 }, { x: -5, y: -12 }, { x: 0, y: -7 }, { x: 5, y: -12 }, { x: 12, y: -12 }, { x: 13, y: 13 }, { x: -13, y: 13 },
  ], true);
  g.fillStyle(palet.beton.getal, 1).fillRoundedRect(-10, -4, 9, 14, 2).fillRoundedRect(1, -4, 9, 14, 2);
  g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokePoints([
    { x: -12, y: -12 }, { x: -5, y: -12 }, { x: 0, y: -7 }, { x: 5, y: -12 }, { x: 12, y: -12 }, { x: 13, y: 13 }, { x: -13, y: 13 },
  ], true);
  g.strokeRoundedRect(-10, -4, 9, 14, 2).strokeRoundedRect(1, -4, 9, 14, 2);
  return g;
}

/** Het getekende pistool (in het vakje, en sinds 0.23.0 op het barakbord), rond (0, 0), ongeveer 26 breed. */
export function tekenPistool(plaatje: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  plaatje.fillStyle(palet.beton.getal, 1).fillRect(-13, -9, 24, 7).fillRect(-13, -2, 9, 3);
  plaatje.fillStyle(palet.hout.getal, 1).fillRect(-13, 0, 8, 12);
  plaatje.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRect(-13, -9, 24, 7).strokeRect(-13, 0, 8, 12);
  plaatje.lineStyle(1.5, palet.beton.getal, 1).strokeRect(-4, -1, 5, 5);
  return plaatje;
}

// ---------------------------------------------------------------- het geschilderde landschap (sinds 0.27.0)

/**
 * Het geschilderde landschap (src/uiterlijk/landschapVerf.ts) in de scène zetten: een zachte waas en plukjes over het
 * hele gras, de geschilderde stukken (rivier, rotsen, heuvels, paadjes) en losse struiken. Zuinig: alleen wat in (en
 * vlak rond) het beeld is, wordt getekend. Sinds 0.46.0 (de grote kaart) worden de stukken rond de camera geschilderd
 * terwijl je speelt (elk beeld een klein beetje): elk stuk is een eigen plaatje, dat naar een ander stuk verhuist als
 * het ver uit beeld is. Over de rivier drijft een beetje lichte schittering (een paar plaatjes die langzaam
 * meebewegen). Zonder geschilderd landschap (in de tests) gebeurt er niets.
 */
function tekenLandschap(scene: Phaser.Scene, land: Landschap): LandschapBeeld {
  const gebakken = gebakkenLandschap();
  if (!gebakken) return { werkBij() {}, meting: () => ({ stukken: 0, maxStukken: 0, mb: 0, ms: 0, geschilderd: 0 }) };
  const maat = land.breed * land.vak;
  // Het spel tekent plaatjes scherp (zonder mengen tussen beeldpunten). Het geschilderde landschap wordt juist zacht
  // gemengd: anders zie je bij inzoomen blokjes ("trapjes") in plaats van vloeiende randen.
  const textuur = (sleutel: string, doek: HTMLCanvasElement) => {
    if (!scene.textures.exists(sleutel)) scene.textures.addCanvas(sleutel, doek)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    return sleutel;
  };
  // Alles wat stilligt, komt op het grondvel (sinds 0.57.0: samen één laag, zie grondvel.ts).
  const grond = grondvelVan(scene);
  grond.leg(scene.add.image(0, 0, textuur('landschap-waas', gebakken.waas)).setOrigin(0).setScale(gebakken.waasSchaal));
  grond.leg(herhaald(scene, maat, maat, textuur('landschap-plukjes', gebakken.plukjes), gebakken.plukjesMaat / gebakken.plukjes.width));

  // De geschilderde stukken: elk plaatje van de schilder een eigen textuur en een eigen beeld (zonder de rand).
  const schilder = gebakken.schilder;
  const cel = schilder.brokMaat;
  const per = schilder.per;
  const s = schilder.scherpte;
  const texturen: Phaser.Textures.Texture[] = [];
  const stukBeelden: Phaser.GameObjects.Image[] = [];
  /** Per plaatje: welk stuk het beeld nu laat zien (-1: geen). */
  const getoond: number[] = [];
  // Als gewoon plaatje (addImage), niet als CanvasTexture: die leest bij het maken het hele doek terug
  // (getImageData), en dat kost op een telefoon veel tijd (de grafische chip moet dan wachten).
  const maakVak = (v: number) => {
    const sleutel = `landschap-vak-${v}`;
    const tex = scene.textures.exists(sleutel) ? scene.textures.get(sleutel) : scene.textures.addImage(sleutel, schilder.doeken[v] as unknown as HTMLImageElement);
    if (!tex) return;
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (!tex.has('stuk')) tex.add('stuk', 0, schilder.rand * s, schilder.rand * s, cel * s, cel * s);
    texturen[v] = tex;
    stukBeelden[v] = grond.leg(scene.add.image(0, 0, sleutel, 'stuk').setOrigin(0).setScale(1 / s).setDepth(1).setVisible(false));
    getoond[v] = -1;
  };
  for (let v = 0; v < schilder.doeken.length; v++) maakVak(v);
  // Een plaatje is (opnieuw) geschilderd: naar de grafische chip, en het beeld naar zijn nieuwe plek.
  schilder.klaar = (v) => {
    if (!texturen[v]) maakVak(v);
    else texturen[v].source[0].update();
    getoond[v] = -1;
    const stuk = schilder.stukVan[v];
    const x = (stuk % per) * cel;
    const y = Math.floor(stuk / per) * cel;
    grond.verander({ x, y, right: x + cel, bottom: y + cel });
  };

  // Per vak van één stuk: de struiken die erin liggen, om alleen te tekenen wat in beeld is.
  const vakken: Phaser.GameObjects.Image[][] = Array.from({ length: per * per }, () => []);
  const inVak = (x: number, y: number, beeld: Phaser.GameObjects.Image) => {
    const i = Math.min(per - 1, Math.max(0, Math.floor(x / cel)));
    const j = Math.min(per - 1, Math.max(0, Math.floor(y / cel)));
    vakken[j * per + i].push(beeld.setVisible(false));
  };
  const struikSleutel = textuur('landschap-struiken', gebakken.struikPlaatje);
  const struikTex = scene.textures.get(struikSleutel);
  const vak = gebakken.struikVak * gebakken.struikScherpte;
  for (let soort = 0; soort * vak < gebakken.struikPlaatje.width; soort++) {
    if (!struikTex.has(`s${soort}`)) struikTex.add(`s${soort}`, 0, soort * vak, 0, vak, vak);
  }
  for (const st of gebakken.struiken) {
    inVak(st.x, st.y, grond.leg(scene.add.image(st.x, st.y, struikSleutel, `s${st.soort}`).setScale(st.schaal / gebakken.struikScherpte).setDepth(1.1)));
  }

  // De schittering op het water: een paar zachte lichte streepjes die met de stroom meedrijven en weer vervagen.
  const glimSleutel = 'landschap-glim';
  if (!scene.textures.exists(glimSleutel)) {
    const doek = scene.textures.createCanvas(glimSleutel, 48, 12);
    const ctx = doek?.getContext();
    if (doek && ctx) {
      const verloop = ctx.createRadialGradient(24, 6, 0, 24, 6, 24);
      verloop.addColorStop(0, doorzichtig(palet.wit, 0.55));
      verloop.addColorStop(1, doorzichtig(palet.wit, 0));
      ctx.setTransform(1, 0, 0, 0.25, 0, 4.5);
      ctx.fillStyle = verloop;
      ctx.fillRect(0, 0, 48, 48);
      doek.refresh();
      doek.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
  const stroom = gebakken.stroom;
  const glimmers = Array.from({ length: instellingen.landschap.waterBeweging }, () => ({
    beeld: scene.add.image(0, 0, glimSleutel).setDepth(1.5).setVisible(false),
    plek: -1,
    langs: 0,
    dwars: 0,
    leven: 0,
    duur: 1,
  }));
  let vorig = [0, 0, -1, -1];
  let vorigeTijd = -1;
  const toonVakken = (x0: number, y0: number, x1: number, y1: number, zichtbaar: boolean) => {
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const beeld of vakken[j * per + i]) beeld.setVisible(zichtbaar);
  };
  const { vooruit, vooruitStil, stilSeconden, verfMs, verfHaastMs } = instellingen.landschap;
  let stilX = 0;
  let stilY = 0;
  let stilSinds = 0;
  // Vlak voordat de grond getekend wordt: alleen de struiken en geschilderde stukken in dit vlak laten zien.
  grond.kies = (vlak) => {
    const x0 = Math.max(0, Math.floor((vlak.x - 40) / cel));
    const y0 = Math.max(0, Math.floor((vlak.y - 40) / cel));
    const x1 = Math.min(per - 1, Math.floor((vlak.right + 40) / cel));
    const y1 = Math.min(per - 1, Math.floor((vlak.bottom + 40) / cel));
    if (x0 !== vorig[0] || y0 !== vorig[1] || x1 !== vorig[2] || y1 !== vorig[3]) {
      toonVakken(vorig[0], vorig[1], vorig[2], vorig[3], false);
      vorig = [x0, y0, x1, y1];
      toonVakken(x0, y0, x1, y1, true);
    }
    for (let v = 0; v < stukBeelden.length; v++) {
      const stuk = schilder.stukVan[v];
      const plaatje = stukBeelden[v];
      if (stuk < 0) {
        plaatje.visible = false;
        continue;
      }
      const i = stuk % per;
      const j = (stuk - i) / per;
      if (getoond[v] !== stuk) {
        plaatje.setPosition(i * cel, j * cel);
        getoond[v] = stuk;
      }
      plaatje.visible = i >= x0 && i <= x1 && j >= y0 && j <= y1;
    }
  };
  return {
    meting: () => ({ stukken: schilder.doeken.length, maxStukken: schilder.maxVakken, mb: schilder.mb, ms: schilder.laatsteMs, geschilderd: schilder.geschilderd }),
    werkBij(beeld, tijd) {
      // Bijschilderen rond het beeld (binnen een vaste tijd). Staat het beeld stil, dan ver vooruit (sinds 0.57.0): zo
      // is er tijdens het lopen meestal niets meer te schilderen.
      if (Math.abs(beeld.x - stilX) + Math.abs(beeld.y - stilY) > 1) {
        stilX = beeld.x;
        stilY = beeld.y;
        stilSinds = tijd;
      }
      const ver = tijd - stilSinds > stilSeconden * 1000 ? vooruitStil : vooruit;
      schilder.werkBij(
        { x0: beeld.x - ver, y0: beeld.y - ver, x1: beeld.right + ver, y1: beeld.bottom + ver },
        { x0: beeld.x, y0: beeld.y, x1: beeld.right, y1: beeld.bottom },
        verfMs,
        verfHaastMs,
      );
      // De schittering: alleen op stukken rivier in (of vlak bij) het beeld.
      const dt = vorigeTijd < 0 ? 0 : Math.min(0.1, (tijd - vorigeTijd) / 1000);
      vorigeTijd = tijd;
      for (const g of glimmers) {
        g.leven += dt;
        if (g.plek < 0 || g.leven >= g.duur) {
          g.beeld.setVisible(false);
          g.plek = -1;
          // Een nieuwe plek op de rivier in beeld (een paar keer proberen; niets in beeld: dan niets).
          for (let poging = 0; poging < 4; poging++) {
            const p = Math.floor(Math.random() * stroom.length);
            const st = stroom[p];
            if (!st || st.x < beeld.x - 60 || st.x > beeld.right + 60 || st.y < beeld.y - 60 || st.y > beeld.bottom + 60) continue;
            g.plek = p;
            g.langs = 0;
            g.dwars = (Math.random() - 0.5) * st.h * 1.3;
            g.leven = 0;
            g.duur = 2.2 + Math.random() * 2.6;
            g.beeld.setVisible(true).setRotation(Math.atan2(st.ry, st.rx));
            break;
          }
          if (g.plek < 0) continue;
        }
        const st = stroom[g.plek];
        g.langs += dt * 16;
        const f = g.leven / g.duur;
        g.beeld
          .setPosition(st.x + st.rx * g.langs - st.ry * g.dwars, st.y + st.ry * g.langs + st.rx * g.dwars)
          .setAlpha(Math.sin(f * Math.PI) * 0.32)
          .setScale(1.1 + 0.7 * Math.sin(f * Math.PI), 0.55);
      }
    },
  };
}

export const vormen: Uiterlijk = {
  grond(scene, breedte, hoogte, vakje) {
    // Gras over de hele kaart: één herhaald plaatje (snel, ook op oude telefoons).
    // Sinds 0.57.0 ligt alles van de grond op het grondvel: samen één laag (zie grondvel.ts).
    const grond = grondvelVan(scene);
    grond.leg(herhaald(scene, breedte, hoogte, grasTextuur(scene), 1 / FIJN));
    const g = scene.add.graphics();

    // Kampgrond rond het midden: een onregelmatige plek platgetrapte aarde (de open plek om te bouwen).
    grond.leg(scene.add.image(breedte / 2, hoogte / 2, kampgrondTextuur(scene, vakje * 2.6)).setScale(1 / 2).setDepth(0.5));

    // Rand van de kaart.
    grond.leg(g.lineStyle(6, palet.roest.getal, 0.6).strokeRect(0, 0, breedte, hoogte));
  },

  landschap(scene, land) {
    return tekenLandschap(scene, land);
  },

  stam(scene) {
    return scene.add.image(0, 0, stamTextuur(scene)).setScale(1 / FIJN);
  },

  steenBlok(scene) {
    return scene.add.image(0, 0, steenBlokTextuur(scene)).setScale(1 / FIJN);
  },

  rots(scene, variant) {
    return scene.add.image(0, 0, rotsTextuur(scene, variant % 4)).setScale(1 / FIJN);
  },

  valTextuur(scene, inhoud) {
    return valTextuur(scene, inhoud);
  },

  grachtTextuur(scene) {
    return grachtTextuur(scene, 'hout');
  },

  kanaalTextuur(scene) {
    return grachtTextuur(scene, 'water');
  },

  tunnelMond(scene) {
    return scene.add.image(0, 0, tunnelMondTextuur(scene)).setOrigin(0, 0.5).setScale(1 / FIJN);
  },

  steenMuurTextuur(scene) {
    return steenMuurTextuur(scene);
  },

  muurPaal(scene, maat) {
    const sleutel = `vormen-muurpaal-${maat}`;
    if (!scene.textures.exists(sleutel)) {
      const m = (maat + 2) * FIJN;
      const doek = scene.textures.createCanvas(sleutel, m, m);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        // Sinds 0.18.0 een gewone vierkante paal in de houtkleur van de muur (geen ronde schijf meer): het vlak in
        // het hout, een licht randje linksboven (het licht) en een donkere rand.
        ctx.fillStyle = palet.hout.hex;
        ctx.fillRect(1, 1, maat, maat);
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.16);
        ctx.fillRect(1, 1, maat, 2);
        ctx.fillRect(1, 1, 2, maat);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
        ctx.fillRect(1, maat - 1, maat, 2);
        ctx.fillRect(maat - 1, 1, 2, maat);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.75);
        ctx.lineWidth = 1;
        ctx.strokeRect(1, 1, maat, maat);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  muurNaad(scene) {
    // Sinds 0.18.0: waar twee stukken van een muur in een bocht op elkaar aansluiten, geen paal maar een kort stukje
    // muur dat de naad afdekt (de planken lopen door), met een smal donker dwarsbalkje in het midden.
    const sleutel = 'vormen-muurnaad';
    const lang = NAAD_LENGTE;
    const hoog = MUUR_DIKTE;
    if (!scene.textures.exists(sleutel)) {
      const doek = scene.textures.createCanvas(sleutel, lang * FIJN, hoog * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        const rand = Math.max(4, Math.round(hoog * 0.17));
        ctx.fillStyle = palet.hout.hex;
        ctx.fillRect(0, 0, lang, hoog);
        ctx.fillStyle = palet.aarde.hex;
        ctx.fillRect(0, 0, lang, rand);
        ctx.fillRect(0, hoog - rand, lang, rand);
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.12);
        ctx.fillRect(0, 0, lang, 1);
        ctx.fillRect(0, hoog - rand, lang, 1);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.7);
        ctx.fillRect(0, rand - 1, lang, 1);
        ctx.fillRect(0, hoog - 1, lang, 1);
        // Het dwarsbalkje.
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.5);
        ctx.fillRect(lang / 2 - 1, rand, 2, hoog - 2 * rand);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  ingangPijl(scene) {
    // Twee punthaken achter elkaar (>>), licht met een donkere rand: goed te zien op de blauwe tekening.
    const sleutel = 'vormen-ingangpijl';
    if (!scene.textures.exists(sleutel)) {
      const w = 22;
      const h = 18;
      const doek = scene.textures.createCanvas(sleutel, w * FIJN, h * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        const haak = (x: number) => {
          ctx.beginPath();
          ctx.moveTo(x, 3);
          ctx.lineTo(x + 7, h / 2);
          ctx.lineTo(x, h - 3);
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const x of [4, 11]) {
          haak(x);
          ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
          ctx.lineWidth = 5;
          ctx.stroke();
          haak(x);
          ctx.strokeStyle = palet.oudPapier.hex;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  drempel(scene, lengte) {
    // Een lichte plank met een donkere rand en een schaduw: hier is de deur.
    const l = Math.round(lengte);
    const sleutel = `vormen-drempel-${l}`;
    if (!scene.textures.exists(sleutel)) {
      const w = 6;
      const doek = scene.textures.createCanvas(sleutel, (w + 2) * FIJN, (l + 2) * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
        ctx.fillRect(1.5, 1.5, w, l);
        ctx.fillStyle = meng(palet.hout, palet.oudPapier, 0.3);
        ctx.fillRect(0.5, 0.5, w, l);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
        ctx.lineWidth = 0.8;
        ctx.strokeRect(0.5, 0.5, w, l);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  scheuren(scene, breed, hoog, zwaar) {
    // Donkere, hoekige scheuren met een lichte rand (gebroken hout), zoals een kras in een plank. Vaste vorm (geen
    // toeval). Sinds 0.28.0 zo groot als het gebouw: op een groot gebouw komen meer groepjes scheuren (één per
    // ongeveer 56 beeldpunten), elk iets anders gedraaid, zodat je de schade ook op een barak goed ziet.
    const b = Math.max(8, Math.round(breed));
    const h = Math.max(8, Math.round(hoog));
    const sleutel = `vormen-scheuren-${b}x${h}-${zwaar ? 2 : 1}`;
    if (!scene.textures.exists(sleutel)) {
      const doek = scene.textures.createCanvas(sleutel, b * FIJN, h * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        const lijnen: number[][] = [
          [0.12, 0.3, 0.3, 0.42, 0.42, 0.36, 0.58, 0.55, 0.7, 0.5],
          [0.42, 0.36, 0.48, 0.18],
          [0.58, 0.55, 0.62, 0.72],
        ];
        if (zwaar) {
          lijnen.push([0.2, 0.75, 0.35, 0.66, 0.5, 0.78, 0.68, 0.7, 0.86, 0.82]);
          lijnen.push([0.7, 0.5, 0.88, 0.38]);
          lijnen.push([0.35, 0.66, 0.3, 0.88]);
        }
        const kolommen = Math.max(1, Math.round(b / 56));
        const rijen = Math.max(1, Math.round(h / 56));
        const cb = b / kolommen;
        const ch = h / rijen;
        const maat = Math.min(cb, ch, 56) * 0.95;
        const teken = (kleur: string, dikte: number, dx: number, dy: number) => {
          ctx.strokeStyle = kleur;
          ctx.lineWidth = dikte;
          ctx.lineJoin = 'miter';
          for (let k = 0; k < kolommen; k++) {
            for (let r = 0; r < rijen; r++) {
              // Elk groepje om en om gespiegeld en een beetje verschoven: niet allemaal hetzelfde.
              const spiegel = (k + r) % 2 === 1;
              const ox = k * cb + (cb - maat) / 2 + ((k * 7 + r * 3) % 5) - 2;
              const oy = r * ch + (ch - maat) / 2 + ((k * 3 + r * 5) % 5) - 2;
              for (const l of lijnen) {
                ctx.beginPath();
                for (let i = 0; i < l.length; i += 2) {
                  const x = ox + (spiegel ? 1 - l[i] : l[i]) * maat + dx;
                  const y = oy + l[i + 1] * maat + dy;
                  if (i === 0) ctx.moveTo(x, y);
                  else ctx.lineTo(x, y);
                }
                ctx.stroke();
              }
            }
          }
        };
        teken(doorzichtig(palet.oudPapier, 0.25), 1.6, 0.6, 0.6);
        teken(doorzichtig(palet.nachtzwart, 0.85), zwaar ? 1.6 : 1.2, 0, 0);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },


  overloop(scene, maat) {
    // Een vierkant blokje van planken, lichter dan de loopbrug (je ziet het van boven, dicht bij de camera), met een
    // donkere rand en een schaduw. Zo zie je waar de trap bovenaan op de muur komt.
    const sleutel = `vormen-overloop-${maat}`;
    if (!scene.textures.exists(sleutel)) {
      const marge = 2;
      const doek = scene.textures.createCanvas(sleutel, (maat + marge * 2) * FIJN, (maat + marge * 2) * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        ctx.translate(marge, marge);
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.5);
        ctx.fillRect(1.5, 1.5, maat, maat);
        ctx.fillStyle = meng(palet.hout, palet.oudPapier, 0.22);
        ctx.fillRect(0, 0, maat, maat);
        // Drie planken.
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
        for (let i = 1; i < 3; i++) ctx.fillRect((maat * i) / 3 - 0.5, 1, 1, maat - 2);
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.18);
        ctx.fillRect(0, 0, maat, 1.2);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.85);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(0, 0, maat, maat);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  trap(scene, lengte, breedte) {
    const sleutel = `vormen-trap-${lengte}x${breedte}`;
    if (!scene.textures.exists(sleutel)) {
      const marge = 2;
      const doek = scene.textures.createCanvas(sleutel, (lengte + marge * 2) * FIJN, (breedte + marge * 2) * FIJN);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        ctx.scale(FIJN, FIJN);
        ctx.translate(marge, marge);
        // Schaduw op de grond, iets breder naar de voet toe.
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.45);
        ctx.fillRect(1.5, 2, lengte, breedte);
        // Twee zijbalken (langs de muur en aan de buitenkant), met losse treden ertussen: donker bij de voet (laag),
        // lichter naar boven (dichter bij de muur en de camera). Tussen de treden een donkere kier.
        const balk = 3;
        ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.6);
        ctx.fillRect(0, balk, lengte, breedte - 2 * balk);
        const treden = Math.max(4, Math.round(lengte / 8));
        const t = lengte / treden;
        for (let i = 0; i < treden; i++) {
          const x = i * t + 1;
          ctx.fillStyle = meng(palet.aarde, palet.hout, 0.3 + (0.7 * i) / (treden - 1));
          ctx.fillRect(x, balk, t - 2.2, breedte - 2 * balk);
          ctx.fillStyle = doorzichtig(palet.oudPapier, 0.1 + (0.18 * i) / treden);
          ctx.fillRect(x, balk, t - 2.2, 1.2);
        }
        ctx.fillStyle = palet.aarde.hex;
        ctx.fillRect(0, 0, lengte, balk);
        ctx.fillRect(0, breedte - balk, lengte, balk);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.75);
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, lengte, breedte);
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  poortTextuur(scene, stijl) {
    return bouwTextuur(scene, 'poort', stijl);
  },

  bouwStuk(scene, soort, stijl) {
    return scene.add.image(0, 0, bouwTextuur(scene, soort, stijl)).setScale(1 / FIJN);
  },

  vondstGloed(scene, kleur, maat) {
    const GLOED = 'vormen-vondst-gloed';
    const STRALEN = 'vormen-vondst-stralen';
    const M = 256;
    if (!scene.textures.exists(GLOED)) {
      // Wit getekend; de kleur komt er later als tint overheen.
      const doek = scene.textures.createCanvas(GLOED, M, M);
      const ctx = doek?.getContext();
      if (doek && ctx) {
        const verloop = ctx.createRadialGradient(M / 2, M / 2, 0, M / 2, M / 2, M / 2);
        verloop.addColorStop(0, doorzichtig(palet.wit, 1));
        verloop.addColorStop(0.3, doorzichtig(palet.wit, 0.55));
        verloop.addColorStop(1, doorzichtig(palet.wit, 0));
        ctx.fillStyle = verloop;
        ctx.fillRect(0, 0, M, M);
        doek.refresh();
      }
      const doek2 = scene.textures.createCanvas(STRALEN, M, M);
      const ctx2 = doek2?.getContext();
      if (doek2 && ctx2) {
        const verloop = ctx2.createRadialGradient(M / 2, M / 2, 0, M / 2, M / 2, M / 2);
        verloop.addColorStop(0, doorzichtig(palet.wit, 0.7));
        verloop.addColorStop(1, doorzichtig(palet.wit, 0));
        ctx2.fillStyle = verloop;
        const stralen = 12;
        for (let i = 0; i < stralen; i++) {
          const hoek = (i / stralen) * Math.PI * 2;
          const breed = 0.11;
          ctx2.beginPath();
          ctx2.moveTo(M / 2, M / 2);
          ctx2.arc(M / 2, M / 2, M / 2, hoek - breed, hoek + breed);
          ctx2.closePath();
          ctx2.fill();
        }
        doek2.refresh();
      }
    }
    const stralen = scene.add.image(0, 0, STRALEN).setTint(kleur.getal).setDisplaySize(maat, maat);
    const gloed = scene.add.image(0, 0, GLOED).setTint(kleur.getal).setDisplaySize(maat * 0.8, maat * 0.8);
    const beeld = scene.add.container(0, 0, [stralen, gloed]);
    // De stralen draaien langzaam en de gloed ademt; bij het opruimen stoppen ook die bewegingen.
    scene.tweens.add({ targets: stralen, angle: 360, duration: 9000, repeat: -1 });
    scene.tweens.add({ targets: gloed, scale: gloed.scale * 1.12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    beeld.once(Phaser.GameObjects.Events.DESTROY, () => scene.tweens.killTweensOf([stralen, gloed]));
    return beeld;
  },

  bouwGrens(scene, straal) {
    // Een stippellijn in blauwdruk: hier mag je bouwen.
    // Zuinig (sinds 0.8.1): één keer op een plaatje getekend. Als losse lijnstukjes (Graphics) werd hij elk beeld
    // opnieuw opgebouwd, en dat kostte in de bouwstand het meeste rekenwerk van alles.
    const sleutel = `vormen-bouwgrens-${Math.round(straal)}`;
    if (!scene.textures.exists(sleutel)) {
      const maat = Math.ceil(straal * 2 + 16);
      const doek = scene.textures.createCanvas(sleutel, maat, maat);
      if (doek) {
        const ctx = doek.getContext();
        const m = maat / 2;
        const stukken = Math.max(24, Math.round((Math.PI * 2 * straal) / 22));
        for (const [dikte, kleur, alpha] of [[7, palet.nachtzwart, 0.35], [3, palet.blauwdruk, 0.95]] as const) {
          ctx.strokeStyle = doorzichtig(kleur, alpha);
          ctx.lineWidth = dikte;
          for (let i = 0; i < stukken; i += 2) {
            ctx.beginPath();
            ctx.arc(m, m, straal, (i / stukken) * Math.PI * 2, ((i + 1) / stukken) * Math.PI * 2);
            ctx.stroke();
          }
        }
        doek.refresh();
      }
    }
    return scene.add.image(0, 0, sleutel);
  },

  houtsnipper(scene, nummer) {
    const kleuren = [palet.oudPapier, palet.hout, palet.aarde];
    const maat = 2.5 + (nummer % 3) * 1.2;
    return scene.add.rectangle(0, 0, maat, maat * 0.6, kleuren[nummer % kleuren.length].getal);
  },

  steensplinter(scene, nummer) {
    const kleuren = [palet.bot.getal, mengGetal(palet.beton, palet.bot, 0.5), palet.beton.getal];
    const maat = 2.5 + (nummer % 3) * 1.2;
    return scene.add.rectangle(0, 0, maat, maat * 0.8, kleuren[nummer % kleuren.length]);
  },

  boom(scene, x, y, kruin, variant) {
    return vormen.zetBoom(scene.add.image(x, y, boomTextuur(scene), 0), x, y, kruin, variant);
  },

  zetBoom(beeld, x, y, kruin, variant) {
    const vorm = Math.min(BOOM_VORMEN - 1, Math.floor(variant * BOOM_VORMEN));
    return beeld
      .setFrame(vorm)
      .setPosition(x, y)
      .setScale((kruin * 2) / (BOOM_MAAT - 10) / FIJN)
      // Elke boom net iets anders van kleur (sommige donkerder), zodat het bos niet één egale kleur is.
      .setTint(mengGetal(palet.wit, palet.beton, ((variant * 7.31) % 1) * 0.45));
  },

  kampvuur(scene, x, y) {
    maakTexturen(scene);

    const gloed = scene.add.image(0, 0, GLOED).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1);
    const hout1 = scene.add.rectangle(0, 6, 44, 9, palet.hout.getal).setAngle(25);
    const hout2 = scene.add.rectangle(0, 6, 44, 9, palet.hout.getal).setAngle(-25);
    const vlam = scene.add.circle(0, 0, 17, palet.kampvuur.getal);
    const kern = scene.add.circle(0, -2, 8, palet.gloed.getal);

    const vonken = scene.add.particles(0, -6, VONK, {
      speedX: { min: -14, max: 14 },
      speedY: { min: -70, max: -25 },
      lifespan: { min: 500, max: 1300 },
      alpha: { start: 1, end: 0 },
      scale: { start: 1.2, end: 0.4 },
      frequency: 140,
      quantity: 1,
      blendMode: Phaser.BlendModes.ADD,
    });

    flakker(scene, gloed, { schaal: [0.95, 1.2], alpha: [0.75, 1], duur: [90, 260] });
    flakker(scene, vlam, { schaal: [0.85, 1.15], alpha: [0.85, 1], duur: [60, 180] });
    flakker(scene, kern, { schaal: [0.7, 1.25], alpha: [0.8, 1], duur: [50, 140] });

    // Gloed en vlam zitten in een eigen laagje, zodat ze samen kleiner kunnen worden.
    const gloedDeel = scene.add.container(0, 0, [gloed]);
    const vlamDeel = scene.add.container(0, 0, [vlam, kern]);
    // Kort oplichten in roest als het vuur geraakt wordt.
    const flits = scene.add.circle(0, 0, 21, palet.roest.getal).setAlpha(0);
    // Smeulende kolen als het vuur uit is.
    const kolen = scene.add.container(0, 4, [
      scene.add.circle(-7, 0, 4, palet.roest.getal),
      scene.add.circle(5, -3, 3, palet.kampvuur.getal),
      scene.add.circle(2, 5, 3, palet.roest.getal),
    ]);
    kolen.setVisible(false);
    const kolenGloed = scene.tweens.add({
      targets: kolen,
      alpha: { from: 0.35, to: 0.9 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      paused: true,
    });
    const rook = scene.add.particles(0, -4, VONK, {
      speedX: { min: -12, max: 12 },
      speedY: { min: -40, max: -15 },
      lifespan: { min: 900, max: 1800 },
      alpha: { start: 0.5, end: 0 },
      scale: { start: 2.5, end: 5 },
      tint: palet.beton.getal,
      emitting: false,
    });

    const beeld = scene.add.container(x, y, [gloedDeel, hout1, hout2, kolen, vlamDeel, flits, vonken, rook]);

    return {
      beeld,
      grootte(deel) {
        gloedDeel.setScale(deel);
        vlamDeel.setScale(deel);
      },
      gloed(sterkte) {
        gloedDeel.setAlpha(sterkte);
      },
      geraakt(seconden) {
        scene.tweens.killTweensOf(flits);
        flits.setAlpha(0.85);
        scene.tweens.add({ targets: flits, alpha: 0, duration: seconden * 1000, ease: 'Quad.easeOut' });
      },
      doof() {
        gloedDeel.setVisible(false);
        vlamDeel.setVisible(false);
        vonken.stop();
        kolen.setVisible(true);
        kolenGloed.resume();
        rook.explode(14);
      },
      ontsteek() {
        gloedDeel.setVisible(true);
        vlamDeel.setVisible(true);
        vonken.start();
        kolen.setVisible(false);
        kolenGloed.pause();
        flits.setAlpha(0);
      },
    };
  },

  zombie(scene, soort: ZombieNaam) {
    // Sinds 0.37.0 geschilderd, per soort een eigen silhouet (src/uiterlijk/zombieVerf.ts): één vast plaatje per soort
    // (een vast plaatje tekent veel sneller dan een vorm die elk beeld opnieuw wordt opgebouwd).
    // Sinds 0.52.0 zonder houder eromheen (zuiniger tekenen); het oplichten is een los rondje.
    const maat = instellingen.zombieSoorten[soort].maat;
    const g = scene.add
      .image(0, 0, zombieTextuur(scene, soort))
      .setOrigin(ZOMBIE_MIDDEN / ZOMBIE_MAAT)
      .setScale(1 / ZOMBIE_FIJN);
    // Licht kort op bij een treffer: de lichtste kleur uit het palet.
    const oplicht = scene.add.circle(0, 0, 13 * maat, palet.oudPapier.getal).setAlpha(0).setVisible(false);
    return { beeld: g, oplicht, schaal: 1 / ZOMBIE_FIJN };
  },

  munt(scene) {
    return scene.add.image(0, 0, muntTextuur(scene));
  },

  muntenTeller(scene, getal) {
    // Sinds 0.14.0: twee stapeltjes munten (een plaatje, zie iconen.ts).
    const blikje = scene.add.container(0, 0, [maakIcoon(scene, 'munten')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [blikje, getal]), blikje, getal };
  },

  kogelTeller(scene, getal) {
    // Sinds 0.14.0: een plaatje (één keer getekend, zie iconen.ts), in dezelfde stijl als de andere iconen.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'kogels')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  etenTeller(scene, getal) {
    // Sinds 0.14.0: een plaatje (één keer getekend, zie iconen.ts), in dezelfde stijl als de andere iconen.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'eten')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  lappenTeller(scene, getal) {
    // Sinds 0.14.0: een plaatje (één keer getekend, zie iconen.ts), in dezelfde stijl als de andere iconen.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'lappen')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  lap(scene) {
    const sleutel = 'vormen-lap';
    if (!scene.textures.exists(sleutel)) {
      const g = scene.make.graphics({}, false);
      const s = FIJN;
      g.fillStyle(palet.oudPapier.getal, 1).fillRoundedRect(1 * s, 1 * s, 12 * s, 8 * s, 2 * s);
      g.fillStyle(palet.roest.getal, 1).fillRect(1 * s, 4 * s, 12 * s, 2 * s);
      g.lineStyle(1 * s, palet.nachtzwart.getal, 0.8).strokeRoundedRect(1 * s, 1 * s, 12 * s, 8 * s, 2 * s);
      g.generateTexture(sleutel, 14 * s, 10 * s);
      g.destroy();
    }
    return scene.add.image(0, 0, sleutel).setScale(1 / FIJN);
  },

  schrootTeller(scene, getal) {
    // Sinds 0.32.0: het schroot-icoon van de eigenaar, zoals steen.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'schroot')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  steenTeller(scene, getal) {
    // Sinds 0.26.0: het steen-icoon van de eigenaar, zoals hout.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'steen')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  houtTeller(scene, getal) {
    // Sinds 0.14.0: een plaatje (één keer getekend, zie iconen.ts), in dezelfde stijl als de andere iconen.
    const icoon = scene.add.container(0, 0, [maakIcoon(scene, 'hout')]);
    getal.setOrigin(0, 0.5).setPosition(TELLER_GETAL_X, 1);
    return { beeld: scene.add.container(0, 0, [icoon, getal]), icoon, getal };
  },

  tent(scene, hoek, hut = false): TentBeeld {
    // Sinds 0.28.0 geschilderd (gebouwVerf.ts), 1 x 1 vakje; alleen om te slapen (eten gaat in de proviand).
    // Sinds 0.33.0 kan het ook een houten hut zijn (even groot).
    return { beeld: scene.add.container(0, 0, [gebouwBeeld(scene, hut ? 'hut' : 'tent', hoek)]) };
  },

  gebouw(scene, soort, hoek) {
    return gebouwBeeld(scene, soort, hoek);
  },

  gebouwTextuur(scene, soort, hoek) {
    return gebouwPlaatje(scene, soort, hoek).sleutel;
  },

  lapBundel(scene) {
    return scene.add.image(0, 0, lapBundelTextuur(scene)).setScale(1 / VERF);
  },

  proviand(scene, soort, hoek): ProviandBeeld {
    // Sinds 0.28.0 geschilderd: de kist (1 x 1) of de hut (2 breed, 1 diep). Het midden van het gebouw ligt op (0, 0).
    const lijf = gebouwBeeld(scene, soort === 'kist' ? 'kist' : soort === 'keuken' ? 'keuken' : 'proviand', hoek);
    const beeld = scene.add.container(0, 0, [lijf]);
    const { plekken, maat } = proviandPlekken(soort);
    const blikjes: Phaser.GameObjects.Image[] = [];
    return {
      beeld,
      zetEten(aantal) {
        // De blikjes worden pas gemaakt als ze nodig zijn, en daarna alleen nog aan- of uitgezet.
        while (blikjes.length < Math.min(aantal, plekken.length)) {
          const [x, y] = plekken[blikjes.length];
          // Sinds 0.15.1 het eten-icoon van de eigenaar (twee blikjes), klein; één keer verkleind en hergebruikt.
          const blik = scene.add.image(x, y, icoonTextuur(scene, 'eten', 48)).setDisplaySize(maat * 1.2, maat * 1.2);
          blikjes.push(blik);
          beeld.add(blik);
        }
        blikjes.forEach((b, i) => b.setVisible(i < aantal));
      },
    };
  },

  hongerBalk(scene) {
    // Even groot als het levensbalkje van de held (30 x 5), maar dunner (3) en in een eigen kleur: zo zie je dat het
    // iets anders is. Twee vaste plaatjes: een donkere rand met een gloed-randje, en een witte vulling die getint wordt.
    const breedte = 30;
    const hoogte = 3;
    const RAND = 'vormen-hongerbalk-rand';
    const VUL = 'vormen-hongerbalk-vul';
    if (!scene.textures.exists(RAND)) {
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.75).fillRect(0, 0, (breedte + 4) * FIJN, (hoogte + 4) * FIJN);
      g.lineStyle(FIJN, palet.hout.getal, 1).strokeRect(FIJN / 2, FIJN / 2, (breedte + 3) * FIJN, (hoogte + 3) * FIJN);
      g.generateTexture(RAND, (breedte + 4) * FIJN, (hoogte + 4) * FIJN);
      g.clear();
      g.fillStyle(palet.wit.getal, 1).fillRect(0, 0, 4, 4);
      g.generateTexture(VUL, 4, 4);
      g.destroy();
    }
    const rand = scene.add.image(0, 0, RAND).setScale(1 / FIJN);
    const vulling = scene.add.image(-breedte / 2, 0, VUL).setOrigin(0, 0.5).setDisplaySize(breedte, hoogte);
    const beeld = scene.add.container(0, 0, [rand, vulling]);
    let getoond = -1;
    return {
      beeld,
      zet(deel) {
        const d = Phaser.Math.Clamp(deel, 0, 1);
        // Alleen bijwerken als het zichtbaar verandert (zuinig).
        const stap = Math.round(d * breedte);
        if (stap === getoond) return;
        getoond = stap;
        vulling.setVisible(stap > 0).setDisplaySize(Math.max(0.01, stap), hoogte);
        vulling.setTint((d < 0.25 ? palet.roest : palet.gloed).getal);
      },
    };
  },

  lichaam(scene, kleur) {
    // Plat op de grond: een donkere plas, het lijf grauw en uitgestrekt, de armen opzij. Eén vast plaatje per kleur.
    const g = vastPlaatje(scene, `vormen-lichaam-${kleur.hex}`, { x: -20, y: -17, b: 38, h: 34 }, (g) => {
    g.fillStyle(palet.roest.getal, 0.35).fillEllipse(-2, 3, 34, 24);
    g.fillStyle(kleur.getal, 0.75).fillRect(-4, -15, 5, 12).fillRect(-4, 3, 5, 12);
    g.fillStyle(kleur.getal, 0.75).fillEllipse(0, 0, 26, 18);
    g.lineStyle(1.5, palet.mosgrauw.getal, 0.9).strokeEllipse(0, 0, 26, 18);
    g.fillStyle(palet.mosgrauw.getal, 0.9).fillCircle(11, 0, 5);
    });
    return scene.add.container(0, 0, [g]);
  },

  voortgangsRing(scene, straal) {
    const g = scene.add.graphics();
    const beeld = scene.add.container(0, 0, [g]);
    const teken = (deel: number) => {
      g.clear();
      g.fillStyle(palet.nachtzwart.getal, 0.6).fillCircle(0, 0, straal + 3);
      g.lineStyle(3, palet.beton.getal, 1).strokeCircle(0, 0, straal);
      if (deel > 0) {
        g.lineStyle(4, palet.gloed.getal, 1).beginPath();
        g.arc(0, 0, straal, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, deel)).strokePath();
      }
    };
    teken(0);
    return { beeld, zet: teken };
  },

  sfeer(scene, diepte) {
    // Nacht: een donker vel over de wereld, waar het licht "gaten" in brandt.
    // Sinds 0.8.1 tekent de grafische chip dit vel (een RenderTexture): elk beeld vullen en daarna de lichten
    // eruit wissen met één vast plaatje van een zachte lichtvlek. Vroeger werd het vel op de processor getekend en
    // elk beeld opnieuw naar de grafische chip gestuurd; dat gaf op telefoons de pieken.
    // Het vel is klein (1 punt = DEEL wereldpunten) en wordt vergroot: zo blijft het zacht en snel.
    // Het is iets groter dan het scherm, zodat de randen nooit zichtbaar worden.
    const DEEL = 4;
    const rand = 96;
    const VLEK = 'vormen-lichtvlek';
    const VLEK_MAAT = 128;
    // Licht van onder een boom (sinds 0.51.0, een fakkel in een boom): de kruin houdt een deel van het licht tegen (daar
    // blijft het half donker); vlak onder de rand van de kruin is het meteen fel, en verder weg over de grond zachter.
    // (De stappen zijn delen van het lichtbereik, 260: 0,115 is ongeveer 30 beeldpunten, de rand van een grote kruin.)
    const RING = 'vormen-lichtring';
    if (!scene.textures.exists(RING)) {
      const doek = scene.textures.createCanvas(RING, VLEK_MAAT, VLEK_MAAT);
      if (!doek) throw new Error('Lichtring niet gemaakt');
      const ctx = doek.getContext();
      const m = VLEK_MAAT / 2;
      const verloop = ctx.createRadialGradient(m, m, 0, m, m, m);
      verloop.addColorStop(0, doorzichtig(palet.nachtzwart, 0.5));
      verloop.addColorStop(0.06, doorzichtig(palet.nachtzwart, 0.5));
      verloop.addColorStop(0.115, doorzichtig(palet.nachtzwart, 1));
      verloop.addColorStop(0.45, doorzichtig(palet.nachtzwart, 0.82));
      verloop.addColorStop(1, doorzichtig(palet.nachtzwart, 0));
      ctx.fillStyle = verloop;
      ctx.fillRect(0, 0, VLEK_MAAT, VLEK_MAAT);
      doek.refresh();
    }
    if (!scene.textures.exists(VLEK)) {
      const doek = scene.textures.createCanvas(VLEK, VLEK_MAAT, VLEK_MAAT);
      if (!doek) throw new Error('Lichtvlek niet gemaakt');
      const ctx = doek.getContext();
      const m = VLEK_MAAT / 2;
      const verloop = ctx.createRadialGradient(m, m, 0, m, m, m);
      verloop.addColorStop(0, doorzichtig(palet.nachtzwart, 1));
      verloop.addColorStop(0.45, doorzichtig(palet.nachtzwart, 0.85));
      verloop.addColorStop(1, doorzichtig(palet.nachtzwart, 0));
      ctx.fillStyle = verloop;
      ctx.fillRect(0, 0, VLEK_MAAT, VLEK_MAAT);
      doek.refresh();
    }
    // Het vel krijgt meteen een ruime maat en wordt alleen vervangen als het beeld groter wordt (vergroten met
    // resize werkt in deze Phaser-versie niet goed: dan tekent hij in de oude maat). Te groot is niet erg.
    const maakVel = (b: number, h: number) => scene.add.renderTexture(0, 0, b, h).setOrigin(0).setDepth(diepte);
    let vel = maakVel(64, 64);
    // Dag: een vleugje warme gloed over alles.
    const dag = scene.add.rectangle(0, 0, 64, 64, palet.gloed.getal).setOrigin(0).setDepth(diepte).setBlendMode(Phaser.BlendModes.ADD);
    const { nachtDonker, dagGloed } = instellingen.dagNacht;
    // Losse lichtvlekken (niet in de scène), die in één keer uit het vel gewist worden.
    const vlekken: Phaser.GameObjects.Image[] = [];
    const teWissen: Phaser.GameObjects.Image[] = [];
    // Sinds 0.57.0 (warmte): met de grafische chip geen laag voor het daglicht meer (zie daglicht.ts), en het donkere vel
    // in één ronde, hooguit zo vaak per seconde als nodig is om het licht te laten flakkeren en meelopen.
    const chip = chipVan(scene);
    const zetDaglicht = maakDaglicht(scene);
    const gloed = [(palet.gloed.getal >> 16) & 255, (palet.gloed.getal >> 8) & 255, palet.gloed.getal & 255].map((k) => k / 255);
    // (Een kwart korter dan de tijd ertussen: anders valt er door kleine afrondingen steeds een beeld tussenuit.)
    const wachtMs = 750 / instellingen.zuinig.lichtVerversingen;
    const lichtVlekken: Vlek[] = [];
    let getekend = -Infinity;
    let velNacht = -1;
    return {
      teken(beeld, nacht, lichten) {
        const x = beeld.x - rand;
        const y = beeld.y - rand;
        const breedte = beeld.width + rand * 2;
        const hoogte = beeld.height + rand * 2;
        if (zetDaglicht) {
          // (Deze gloed komt ook op het donkere vel zelf; daarom gaat hij in de schemering net zo snel weg als eerst.)
          const sterkte = Math.floor(dagGloed * (1 - nacht) * (1 - nachtDonker * nacht) * 255) / 255;
          zetDaglicht(gloed[0] * sterkte, gloed[1] * sterkte, gloed[2] * sterkte);
          dag.setVisible(false);
        } else dag.setPosition(x, y).setSize(breedte, hoogte).setAlpha(dagGloed * (1 - nacht)).setVisible(nacht < 1);
        if (nacht <= 0) {
          vel.setVisible(false);
          return;
        }
        if (chip && !chip.contextLost) {
          // Ligt het vorige vel nog ruim om het beeld heen, en is het vers genoeg? Dan blijft het liggen.
          const nu = performance.now();
          const speling = 16;
          const goed =
            vel.visible && velNacht === nacht && nu - getekend < wachtMs && nu >= getekend &&
            vel.x <= beeld.x - speling && vel.y <= beeld.y - speling &&
            vel.x + vel.width * DEEL >= beeld.right + speling && vel.y + vel.height * DEEL >= beeld.bottom + speling;
          if (goed) return;
          getekend = nu;
          velNacht = nacht;
        }
        const b = Math.ceil(breedte / DEEL);
        const h = Math.ceil(hoogte / DEEL);
        if (vel.width < b || vel.height < h) {
          const nieuweB = Math.max(b, vel.width) + 16;
          const nieuweH = Math.max(h, vel.height) + 16;
          vel.destroy();
          vel = maakVel(nieuweB, nieuweH);
        }
        const doel = chip && (vel.texture as Phaser.Textures.DynamicTexture).renderTarget;
        if (chip && doel) {
          let n = 0;
          for (const l of lichten) {
            if (l.straal <= 0) continue;
            const plaatje = scene.textures.get(l.ring ? RING : VLEK).source[0].glTexture;
            if (!plaatje) continue;
            const v = (lichtVlekken[n] ??= { x: 0, y: 0, maat: 0, plaatje });
            v.x = (l.x - x) / DEEL;
            v.y = (l.y - y) / DEEL;
            v.maat = (l.straal * 2) / DEEL;
            v.plaatje = plaatje;
            n++;
          }
          tekenDonkervel(chip, doel, palet.nachtzwart.getal, nachtDonker * nacht, lichtVlekken, n);
          vel.setPosition(x, y).setScale(DEEL).setVisible(true);
          return;
        }
        vel.clear();
        vel.fill(palet.nachtzwart.getal, nachtDonker * nacht);
        teWissen.length = 0;
        for (const l of lichten) {
          const r = l.straal / DEEL;
          if (r <= 0) continue;
          const vlek = vlekken[teWissen.length] ?? scene.make.image({ key: VLEK }, false);
          vlekken[teWissen.length] = vlek;
          const sleutel = l.ring ? RING : VLEK;
          if (vlek.texture.key !== sleutel) vlek.setTexture(sleutel);
          vlek.setPosition((l.x - x) / DEEL, (l.y - y) / DEEL).setScale((r * 2) / VLEK_MAAT);
          teWissen.push(vlek);
        }
        if (teWissen.length > 0) vel.erase(teWissen);
        vel.setPosition(x, y).setScale(DEEL).setVisible(true);
      },
    };
  },

  kogel(scene) {
    return scene.add.rectangle(0, 0, 12, 2.5, palet.gloed.getal).setBlendMode(Phaser.BlendModes.ADD);
  },

  snipper(scene, nummer) {
    const kleuren = [palet.zombiegroen, palet.mosgrauw, palet.roest];
    const maat = 3 + (nummer % 3) * 1.5;
    return scene.add.rectangle(0, 0, maat, maat * 0.7, kleuren[nummer % kleuren.length].getal);
  },

  hongerTeken(scene) {
    const g = vastPlaatje(scene, 'vormen-hongerteken', { x: -12, y: -12, b: 24, h: 24 }, (g) => {
    g.fillStyle(palet.nachtzwart.getal, 0.7).fillCircle(0, 0, 10);
    g.lineStyle(2, palet.roest.getal, 1).strokeCircle(0, 0, 10);
    // Een leeg, open blikje (geen etiket meer, deksel open).
    g.fillStyle(palet.beton.getal, 1).fillRect(-4, -3, 8, 9);
    g.fillStyle(palet.nachtzwart.getal, 0.8).fillEllipse(0, -3, 8, 3);
    g.lineStyle(1, palet.oudPapier.getal, 0.9).strokeEllipse(0, -3, 8, 3);
    g.lineStyle(1.2, palet.oudPapier.getal, 0.9).lineBetween(3, -4, 6, -8);
    });
    return scene.add.container(0, 0, [g]);
  },

  heldBalk(scene) {
    // Sinds 0.19.1 twee vaste plaatjes (de rand, en een witte vulling die getint en uitgerekt wordt), en alleen
    // bijwerken als het zichtbaar verandert. Eerst Graphics die elk beeld opnieuw getekend werden (ook bij elke
    // overlevende).
    const breedte = 30;
    const hoogte = 5;
    const rand = vastPlaatje(scene, 'vormen-heldbalk-rand', { x: -breedte / 2 - 3, y: -hoogte / 2 - 3, b: breedte + 6, h: hoogte + 6 }, (g) => {
      g.fillStyle(palet.nachtzwart.getal, 0.75).fillRect(-breedte / 2 - 2, -hoogte / 2 - 2, breedte + 4, hoogte + 4);
      g.lineStyle(1, palet.aarde.getal, 1).strokeRect(-breedte / 2 - 2, -hoogte / 2 - 2, breedte + 4, hoogte + 4);
    });
    const vulling = scene.add.image(-breedte / 2, 0, witVlak(scene)).setOrigin(0, 0.5).setDisplaySize(breedte, hoogte);
    const beeld = scene.add.container(0, 0, [rand, vulling]);
    let getoond = -1;
    return {
      beeld,
      zet(deel) {
        const d = Phaser.Math.Clamp(deel, 0, 1);
        // Op halve beeldpunten nauwkeurig, met de kleur erbij (onder 30% roest).
        const stap = Math.round(d * breedte * 2) + (d < 0.3 ? 1000 : 0);
        if (stap === getoond) return;
        getoond = stap;
        vulling.setVisible(d > 0).setDisplaySize(Math.max(0.01, breedte * d), hoogte);
        vulling.setTint((d < 0.3 ? palet.roest : palet.bot).getal);
      },
    };
  },

  lootBalk(scene) {
    // Een klein balkje in gloed, met een donkere rand: zo lang duurt het doorzoeken nog.
    const breedte = 34;
    const hoogte = 6;
    // Sinds 0.19.1 vaste plaatjes (zoals heldBalk).
    const rand = vastPlaatje(scene, 'vormen-lootbalk-rand', { x: -breedte / 2 - 3, y: -hoogte / 2 - 3, b: breedte + 6, h: hoogte + 6 }, (g) => {
      g.fillStyle(palet.nachtzwart.getal, 0.8).fillRect(-breedte / 2 - 2, -hoogte / 2 - 2, breedte + 4, hoogte + 4);
      g.lineStyle(1, palet.hout.getal, 1).strokeRect(-breedte / 2 - 2, -hoogte / 2 - 2, breedte + 4, hoogte + 4);
    });
    const vulling = scene.add.image(-breedte / 2, 0, witVlak(scene)).setOrigin(0, 0.5).setDisplaySize(breedte, hoogte).setTint(palet.gloed.getal);
    const beeld = scene.add.container(0, 0, [rand, vulling]);
    return {
      beeld,
      zet(deel) {
        const d = Phaser.Math.Clamp(deel, 0, 1);
        vulling.setVisible(d > 0).setDisplaySize(Math.max(0.01, breedte * d), hoogte);
      },
    };
  },

  vakje(scene, maat, getal, vergroting = 1) {
    const half = maat / 2;
    const achter = scene.add.graphics();
    achter.fillStyle(palet.nachtzwart.getal, 0.6).fillRect(-half + 3, -half + 4, maat, maat);
    achter.fillStyle(palet.asfalt.getal, 0.85).fillRect(-half, -half, maat, maat);
    const rand = scene.add.graphics();
    // Het plaatje zit in een eigen laagje dat kan "draaien" (omklappen zoals een rol).
    const plaatje = scene.add.graphics();
    // Mes en hakbijl (sinds 0.15.1): de icoontjes van de eigenaar. Ze worden pas gemaakt als ze nodig zijn, scherp
    // op de maat waarop ze getoond worden (bij een vondst groter: `vergroting`). Het pistool blijft getekend.
    const foto = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    const rol = scene.add.container(0, 0, [plaatje, foto]);
    const fotoMaat = maat * 0.86;
    const delen: Phaser.GameObjects.GameObject[] = [achter, rand, rol];
    if (getal) {
      getal.setOrigin(1, 1).setPosition(half - 3, half - 1).setVisible(false);
      delen.push(getal);
    }
    const beeld = scene.add.container(0, 0, delen);
    beeld.setSize(maat, maat);
    let gekozen = false;
    let leeg = true;
    let zeldKleur: number | null = null;

    const tekenRand = () => {
      rand.clear();
      if (gekozen) {
        rand.lineStyle(3, palet.kampvuur.getal, 1).strokeRect(-half, -half, maat, maat);
        rand.fillStyle(palet.gloed.getal, 0.35).fillRect(-half, -half, maat, 3);
      } else {
        rand.lineStyle(2, palet.beton.getal, 0.8).strokeRect(-half, -half, maat, maat);
      }
      // De zeldzaamheid (sinds 0.30.0): een streepje onderin, in de kleur van de gloed.
      if (zeldKleur !== null) rand.fillStyle(zeldKleur, 0.95).fillRect(-half + 4, half - 6, maat - 8, 3);
      // Niet gekozen: half doorzichtig; leeg (dicht): nog vager.
      beeld.setAlpha(gekozen ? 1 : leeg ? 0.4 : 0.65);
    };

    const tekenPlaatje = (voorwerp: Voorwerp | null) => {
      plaatje.clear().setAngle(0);
      foto.setVisible(false);
      const foto_ = voorwerp ? FOTO[voorwerp] : undefined;
      if (foto_) {
        foto.setTexture(icoonTextuur(scene, foto_, fotoMaat * vergroting * scherm.scherpte)).setDisplaySize(fotoMaat, fotoMaat).setVisible(true);
      } else if (voorwerp === 'pistool') {
        tekenPistool(plaatje);
      } else if (voorwerp === 'sniper') {
        tekenSniper(plaatje);
      } else if (voorwerp === 'demper') {
        tekenDemper(plaatje);
      } else if (voorwerp === 'rugtas') {
        tekenRugtas(plaatje);
      } else if (voorwerp === 'pantser') {
        tekenPantser(plaatje);
      } else {
        // Leeg: twee dichtgetimmerde planken.
        plaatje.lineStyle(4, palet.hout.getal, 0.7).lineBetween(-14, -10, 14, 10).lineBetween(-14, 10, 14, -10);
      }
    };

    tekenPlaatje(null);
    tekenRand();
    return {
      beeld,
      zetGekozen(aan) {
        gekozen = aan;
        tekenRand();
      },
      zetInhoud(voorwerp, wissel) {
        leeg = voorwerp === null;
        getal?.setVisible(voorwerp === 'pistool');
        tekenRand();
        scene.tweens.killTweensOf(rol);
        if (!wissel) {
          rol.setScale(1).setY(0);
          tekenPlaatje(voorwerp);
          return;
        }
        // Wisselen: het oude plaatje klapt weg (omhoog), het nieuwe klapt erin.
        scene.tweens.add({
          targets: rol,
          scaleY: 0,
          y: -10,
          duration: 90,
          ease: 'Quad.easeIn',
          onComplete: () => {
            tekenPlaatje(voorwerp);
            rol.setY(10);
            scene.tweens.add({ targets: rol, scaleY: 1, y: 0, duration: 130, ease: 'Back.easeOut' });
          },
        });
      },
      val() {
        scene.tweens.killTweensOf(beeld);
        beeld.setScale(1.35);
        scene.tweens.add({ targets: beeld, scale: 1, duration: 500, ease: 'Bounce.easeOut' });
      },
      zetZeldKleur(kleur) {
        if (kleur === zeldKleur) return;
        zeldKleur = kleur;
        tekenRand();
      },
    };
  },

  ervaringsBalk(scene, breedte) {
    const hoogte = 4;
    const rand = scene.add.graphics();
    rand.fillStyle(palet.nachtzwart.getal, 0.7).fillRect(-breedte / 2 - 1, -hoogte / 2 - 1, breedte + 2, hoogte + 2);
    const vulling = scene.add.graphics();
    const beeld = scene.add.container(0, 0, [rand, vulling]);
    return {
      beeld,
      zet(deel) {
        const d = Phaser.Math.Clamp(deel, 0, 1);
        vulling.clear();
        vulling.fillStyle(palet.gloed.getal, 0.9).fillRect(-breedte / 2, -hoogte / 2, breedte * d, hoogte);
      },
    };
  },

  pijltje(scene) {
    // Eén vast plaatje (zuinig: tientallen pijltjes tegelijk kosten dan bijna niets).
    if (!scene.textures.exists(PIJLTJE)) {
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.6).fillTriangle(22, 10, 8, 2, 8, 18);
      g.fillStyle(palet.zombiegroen.getal, 1).fillTriangle(20, 10, 9, 4, 9, 16);
      g.fillStyle(palet.zombiegroen.getal, 0.8).fillRect(2, 8.5, 5, 3);
      g.generateTexture(PIJLTJE, 24, 20);
      g.destroy();
    }
    return scene.add.image(0, 0, PIJLTJE).setOrigin(13 / 24, 0.5);
  },

  meldPijl(scene) {
    if (!scene.textures.exists(MELDPIJL)) {
      // Zelfde vorm als het pijltje, maar groter, in bladgroen met een rand van oud papier: dit is een melding.
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.7).fillTriangle(35, 15, 13, 2, 13, 28).fillRect(3, 11, 11, 8);
      g.fillStyle(palet.bladgroen.getal, 1).fillTriangle(32, 15, 15, 5, 15, 25).fillRect(5, 12.5, 10, 5);
      g.lineStyle(2, palet.oudPapier.getal, 0.9).strokeTriangle(32, 15, 15, 5, 15, 25);
      g.generateTexture(MELDPIJL, 38, 30);
      g.destroy();
    }
    return scene.add.image(0, 0, MELDPIJL).setOrigin(20 / 38, 0.5);
  },

  meldTeken(scene) {
    if (!scene.textures.exists(MELDTEKEN)) {
      // Een kleine groene punt naar beneden, boven de zombie (ook in het donker te zien).
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.7).fillTriangle(1, 1, 19, 1, 10, 16);
      g.fillStyle(palet.bladgroen.getal, 1).fillTriangle(3.5, 2.5, 16.5, 2.5, 10, 13);
      g.lineStyle(1.5, palet.oudPapier.getal, 0.85).strokeTriangle(3.5, 2.5, 16.5, 2.5, 10, 13);
      g.generateTexture(MELDTEKEN, 20, 17);
      g.destroy();
    }
    return scene.add.image(0, 0, MELDTEKEN).setOrigin(0.5, 1);
  },

  overlevende(scene, commandeur = false) {
    if (commandeur) {
      if (!scene.textures.exists(COMMANDEUR)) {
        // Sinds 0.47.0: een commandeur. Even groot als een overlevende, maar in een lange grijze jas (beton) met gouden
        // schouderstukken, en van boven zie je zijn pet: donker, met een klep naar voren en een gouden insigne.
        const g = scene.make.graphics({}, false);
        g.fillStyle(palet.nachtzwart.getal, 0.45).fillRect(6, 6, 22, 22);
        g.fillStyle(palet.beton.getal, 1).fillRect(3, 3, 22, 22);
        g.fillStyle(palet.gloed.getal, 1).fillRect(6, 3, 7, 3).fillRect(6, 22, 7, 3);
        g.lineStyle(2, palet.nachtzwart.getal, 1).strokeRect(3, 3, 22, 22);
        g.fillStyle(palet.nachtzwart.getal, 1).fillEllipse(19.5, 14, 7, 11);
        g.fillStyle(palet.asfalt.getal, 1).fillCircle(13, 14, 6.5);
        g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeCircle(13, 14, 6.5);
        g.fillStyle(palet.gloed.getal, 1).fillCircle(16.5, 14, 1.8);
        g.generateTexture(COMMANDEUR, 30, 30);
        g.destroy();
      }
      return scene.add.image(0, 0, COMMANDEUR).setOrigin(14 / 30, 14 / 30);
    }
    if (!scene.textures.exists(OVERLEVENDE)) {
      // Zoals de held (een blokje met een punt naar voren), maar kleiner en in hout: zo zie je meteen wie bij jou hoort
      // (de held is bot, zombies zijn groen). Een lichte sjaal (oud papier) over de schouders.
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.45).fillRect(6, 6, 22, 22);
      g.fillStyle(palet.hout.getal, 1).fillRect(3, 3, 22, 22);
      g.fillStyle(palet.oudPapier.getal, 1).fillRect(3, 3, 7, 22);
      g.lineStyle(2, palet.nachtzwart.getal, 1).strokeRect(3, 3, 22, 22);
      g.fillStyle(palet.nachtzwart.getal, 1).fillTriangle(23, 14, 15, 9, 15, 19);
      g.generateTexture(OVERLEVENDE, 30, 30);
      g.destroy();
    }
    return scene.add.image(0, 0, OVERLEVENDE).setOrigin(14 / 30, 14 / 30);
  },

  handelaar(scene) {
    if (!scene.textures.exists(HANDELAAR)) {
      // Sinds 0.48.0 (deel H): de handelaar. Iets groter dan een overlevende: een lange jas (aarde), een grote rugzak op
      // zijn rug (roest, met een opgerolde deken erop) en van boven zie je zijn brede hoed (hout, met een donkere band).
      // Kijkt naar rechts bij hoek 0 (de rugzak zit links, achter hem).
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.45).fillRect(6, 7, 26, 24);
      g.fillStyle(palet.roest.getal, 1).fillRoundedRect(2, 6, 12, 22, 3);
      g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRoundedRect(2, 6, 12, 22, 3);
      g.fillStyle(mengGetal(palet.oudPapier, palet.aarde, 0.35), 1).fillRoundedRect(1, 9, 5, 16, 2);
      g.lineStyle(1, palet.nachtzwart.getal, 0.9).strokeRoundedRect(1, 9, 5, 16, 2);
      g.fillStyle(palet.aarde.getal, 1).fillRect(9, 5, 19, 24);
      g.lineStyle(2, palet.nachtzwart.getal, 1).strokeRect(9, 5, 19, 24);
      g.fillStyle(palet.nachtzwart.getal, 0.75).fillRect(10, 9, 9, 2).fillRect(10, 23, 9, 2);
      g.fillStyle(palet.hout.getal, 1).fillCircle(20, 17, 9.5);
      g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeCircle(20, 17, 9.5);
      g.lineStyle(2, palet.nachtzwart.getal, 0.65).strokeCircle(20, 17, 5.2);
      g.fillStyle(mengGetal(palet.hout, palet.oudPapier, 0.3), 1).fillCircle(20, 17, 4.2);
      g.generateTexture(HANDELAAR, 34, 34);
      g.destroy();
    }
    return scene.add.image(0, 0, HANDELAAR).setOrigin(18 / 34, 17 / 34);
  },

  handelBordje(scene, tekst) {
    // Sinds 0.48.0 (deel H): een plankje aan een paaltje, met handgeschreven tekst (donker op licht hout).
    const t = scene.add
      .text(0, -30, tekst, {
        fontFamily: letters.marker,
        fontSize: '12px',
        color: palet.nachtzwart.hex,
        align: 'center',
        wordWrap: { width: 78, useAdvancedWrap: true },
        resolution: scherm.scherpte * 2,
      })
      .setOrigin(0.5);
    const b = Math.max(58, Math.ceil(t.width) + 14);
    const h = Math.max(24, Math.ceil(t.height) + 8);
    const g = scene.add.graphics();
    g.fillStyle(palet.nachtzwart.getal, 0.35).fillRect(1, -10, 5, 16);
    g.fillStyle(palet.hout.getal, 1).fillRect(-2, -14, 4, 20);
    g.lineStyle(1, palet.nachtzwart.getal, 1).strokeRect(-2, -14, 4, 20);
    g.fillStyle(palet.nachtzwart.getal, 0.4).fillRect(-b / 2 + 3, -30 - h / 2 + 3, b, h);
    g.fillStyle(mengGetal(palet.hout, palet.oudPapier, 0.55), 1).fillRect(-b / 2, -30 - h / 2, b, h);
    g.lineStyle(1, mengGetal(palet.hout, palet.nachtzwart, 0.2), 0.6);
    for (let y = -30 - h / 2 + 8; y < -30 + h / 2 - 2; y += 8) g.lineBetween(-b / 2 + 2, y, b / 2 - 2, y);
    g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRect(-b / 2, -30 - h / 2, b, h);
    return scene.add.container(0, 0, [g, t]);
  },

  mensenPijl(scene) {
    if (!scene.textures.exists(MENSENPIJL)) {
      // Zelfde vorm als de vuurpijl, maar kleiner en in hout met oud papier: geen gevaar, wel iets om heen te gaan.
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.7).fillTriangle(44, 19, 22, 2, 22, 36).fillRect(3, 12, 22, 14);
      g.fillStyle(palet.hout.getal, 1).fillTriangle(41, 19, 24, 6, 24, 32).fillRect(6, 15, 19, 8);
      g.lineStyle(2, palet.oudPapier.getal, 0.9).strokeTriangle(41, 19, 24, 6, 24, 32);
      g.generateTexture(MENSENPIJL, 46, 38);
      g.destroy();
    }
    return scene.add.image(0, 0, MENSENPIJL).setOrigin(25 / 46, 0.5);
  },

  tutorialPijl(scene) {
    if (!scene.textures.exists(TUTORIALPIJL)) {
      // Zelfde vorm als de andere pijlen, in het geel van de meldingen: hier moet je zijn of tikken.
      const g = scene.make.graphics({}, false);
      g.fillStyle(palet.nachtzwart.getal, 0.75).fillTriangle(52, 22, 26, 1, 26, 43).fillRect(3, 14, 26, 16);
      g.fillStyle(palet.gloed.getal, 1).fillTriangle(48, 22, 28, 5, 28, 39).fillRect(6, 17, 23, 10);
      g.lineStyle(2, palet.nachtzwart.getal, 0.9).strokeTriangle(48, 22, 28, 5, 28, 39);
      g.generateTexture(TUTORIALPIJL, 54, 44);
      g.destroy();
    }
    return scene.add.image(0, 0, TUTORIALPIJL).setOrigin(50 / 54, 0.5);
  },

  vuurPijl(scene) {
    if (!scene.textures.exists(VUURPIJL)) {
      const g = scene.make.graphics({}, false);
      // Een dikke pijl: schacht en punt, rood (roest) met een donkere rand.
      g.fillStyle(palet.nachtzwart.getal, 0.7).fillTriangle(60, 26, 30, 2, 30, 50).fillRect(4, 16, 30, 20);
      g.fillStyle(palet.roest.getal, 1).fillTriangle(56, 26, 32, 6, 32, 46).fillRect(7, 19, 27, 14);
      g.lineStyle(2, palet.oudPapier.getal, 0.5).strokeTriangle(56, 26, 32, 6, 32, 46);
      g.generateTexture(VUURPIJL, 62, 52);
      g.destroy();
    }
    return scene.add.image(0, 0, VUURPIJL).setOrigin(34 / 62, 0.5);
  },

  verschijnplek(scene) {
    if (!scene.textures.exists(VERSCHIJNPLEK)) {
      const g = scene.make.graphics({}, false);
      g.lineStyle(5, palet.nachtzwart.getal, 0.7).strokeCircle(20, 20, 15);
      g.lineStyle(3, palet.roest.getal, 1).strokeCircle(20, 20, 15).lineBetween(10, 10, 30, 30).lineBetween(30, 10, 10, 30);
      g.generateTexture(VERSCHIJNPLEK, 40, 40);
      g.destroy();
    }
    return scene.add.image(0, 0, VERSCHIJNPLEK);
  },

  levensbalk(scene, breedte, label) {
    const hoogte = 24;
    const links = -breedte / 2;
    const boven = -hoogte / 2;
    const ruimte = label.width + 18; // plek voor het woordje
    const balkLinks = links + ruimte;
    const balkBreedte = breedte - ruimte - 6;
    const balkBoven = boven + 5;
    const balkHoogte = hoogte - 10;

    // Houten plankje met een donkere gleuf.
    const plank = scene.add.graphics();
    plank.fillStyle(palet.nachtzwart.getal, 0.6).fillRect(links + 3, boven + 3, breedte, hoogte);
    plank.fillStyle(palet.hout.getal, 1).fillRect(links, boven, breedte, hoogte);
    plank.lineStyle(2, palet.aarde.getal, 1).strokeRect(links, boven, breedte, hoogte);
    plank.fillStyle(palet.nachtzwart.getal, 1).fillRect(balkLinks, balkBoven, balkBreedte, balkHoogte);

    const vulling = scene.add.graphics();
    const streepjes = scene.add.graphics();
    streepjes.lineStyle(1, palet.nachtzwart.getal, 0.55);
    for (let i = 1; i < 10; i++) {
      const sx = balkLinks + (balkBreedte * i) / 10;
      streepjes.lineBetween(sx, balkBoven, sx, balkBoven + balkHoogte);
    }

    label.setOrigin(0, 0.5).setPosition(links + 9, 0);

    let doel = 1;
    let nagloei = 1;
    const teken = (): void => {
      vulling.clear();
      // Wat er net af ging, blijft even oplichten en zakt dan mee.
      if (nagloei > doel) {
        vulling.fillStyle(palet.oudPapier.getal, 0.75);
        vulling.fillRect(balkLinks + balkBreedte * doel, balkBoven, balkBreedte * (nagloei - doel), balkHoogte);
      }
      const kleur = doel < 0.25 ? palet.roest : palet.kampvuur;
      vulling.fillStyle(kleur.getal, 1).fillRect(balkLinks, balkBoven, balkBreedte * doel, balkHoogte);
      vulling.fillStyle(palet.gloed.getal, 0.7).fillRect(balkLinks, balkBoven, balkBreedte * doel, 3);
    };
    teken();

    const beeld = scene.add.container(0, 0, [plank, vulling, streepjes, label]);
    beeld.setSize(breedte, hoogte);
    return {
      beeld,
      zet(deel) {
        doel = Phaser.Math.Clamp(deel, 0, 1);
        if (nagloei < doel) nagloei = doel;
        teken();
      },
      bijwerken(dt) {
        if (nagloei <= doel) return;
        nagloei = Math.max(doel, nagloei - dt * 0.35);
        teken();
      },
    };
  },

  knop(scene, breedte, hoogte, tekst) {
    const g = scene.add.graphics();
    const links = -breedte / 2;
    const boven = -hoogte / 2;
    g.fillStyle(palet.nachtzwart.getal, 0.6).fillRect(links + 4, boven + 5, breedte, hoogte);
    g.fillStyle(palet.kampvuur.getal, 1).fillRect(links, boven, breedte, hoogte);
    g.fillStyle(palet.gloed.getal, 0.5).fillRect(links, boven, breedte, 4);
    g.lineStyle(3, palet.roest.getal, 1).strokeRect(links, boven, breedte, hoogte);
    // Afgebladderde verf in de hoeken.
    g.fillStyle(palet.hout.getal, 1).fillTriangle(links, boven + hoogte, links + 14, boven + hoogte, links, boven + hoogte - 9);
    g.fillTriangle(-links, boven, -links - 10, boven, -links, boven + 7);
    tekst.setOrigin(0.5).setPosition(0, 1);
    const beeld = scene.add.container(0, 0, [g, tekst]);
    beeld.setSize(breedte, hoogte);
    return beeld;
  },

  held(scene, x, y) {
    // Sinds 0.19.1 zijn alle delen vaste plaatjes (eerst Graphics, die elk beeld opnieuw werden opgebouwd).
    const g = vastPlaatje(scene, 'vormen-held-lijf', { x: -14, y: -14, b: 30, h: 30 }, (g) => {
      // Schaduw iets naar rechtsonder: een eerste hint van hoogte.
      g.fillStyle(palet.nachtzwart.getal, 0.45).fillRect(-11, -11, 26, 26);
      // Lijf.
      g.fillStyle(palet.bot.getal, 1).fillRect(-13, -13, 26, 26);
      g.lineStyle(2, palet.nachtzwart.getal, 1).strokeRect(-13, -13, 26, 26);
      // Driehoekje aan de voorkant: zo zie je waar hij heen kijkt.
      g.fillStyle(palet.nachtzwart.getal, 1).fillTriangle(10, 0, 1, -6, 1, 6);
    });
    // Loop (voorkant) apart, zodat hij weg kan als de held zijn mes pakt.
    const loop = scene.add.rectangle(16, 0, 12, 6, palet.beton.getal);

    // Licht op in roest als een zombie hem slaat.
    const oplicht = scene.add.rectangle(0, 0, 28, 28, palet.roest.getal).setAlpha(0).setVisible(false);
    // Vuurflits aan het eind van de loop.
    const flits = vastPlaatje(scene, 'vormen-held-flits', { x: -3, y: -7, b: 18, h: 14 }, (g) => {
      g.fillStyle(palet.gloed.getal, 1).fillTriangle(0, -6, 0, 6, 14, 0);
      g.fillStyle(palet.kampvuur.getal, 1).fillCircle(2, 0, 4);
    });
    flits.setPosition(22, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setVisible(false);

    // Neergevallen: een donkere plas eronder, het lijf plat en grauw.
    const plas = scene.add.ellipse(-4, 4, 40, 30, palet.roest.getal, 0.45).setVisible(false);
    // Het mes: een lemmet van oud papier aan een houten heft. Normaal weggestopt.
    const mes = vastPlaatje(scene, 'vormen-held-mes', { x: -1, y: -5, b: 36, h: 10 }, (g) => {
      g.fillStyle(palet.hout.getal, 1).fillRect(12, -2, 7, 4);
      g.fillStyle(palet.oudPapier.getal, 1).fillTriangle(19, -3, 19, 3, 33, 0);
      g.lineStyle(1, palet.nachtzwart.getal, 0.8).strokeTriangle(19, -3, 19, 3, 33, 0);
    });
    mes.setVisible(false);
    // De hakbijl: een langere houten steel met een grijze kop. Normaal weggestopt.
    const bijl = vastPlaatje(scene, 'vormen-held-bijl', { x: -1, y: -14, b: 41, h: 18 }, (g) => {
      g.fillStyle(palet.hout.getal, 1).fillRect(10, -2, 26, 4);
      g.fillStyle(palet.beton.getal, 1).fillRect(30, -10, 8, 9);
      g.fillStyle(palet.oudPapier.getal, 1).fillRect(30, -12, 8, 3);
      g.lineStyle(1, palet.nachtzwart.getal, 0.9).strokeRect(30, -12, 8, 11);
    });
    bijl.setVisible(false);
    // Het houweel (sinds 0.58.0): een steel met een gebogen ijzeren kop met twee punten.
    const houweel = vastPlaatje(scene, 'vormen-held-houweel', { x: -1, y: -17, b: 41, h: 34 }, (g) => {
      g.fillStyle(palet.hout.getal, 1).fillRect(10, -2, 26, 4);
      g.fillStyle(palet.beton.getal, 1).fillTriangle(32, -5, 38, -4, 27, -15).fillTriangle(32, 5, 38, 4, 27, 15).fillRect(32, -5, 6, 10);
      g.fillStyle(palet.oudPapier.getal, 1).fillTriangle(36, -4, 38, -4, 27, -15).fillTriangle(36, 4, 38, 4, 27, 15);
      g.lineStyle(1, palet.nachtzwart.getal, 0.9).lineBetween(32, -5, 27, -15).lineBetween(27, -15, 38, -4).lineBetween(38, -4, 38, 4).lineBetween(38, 4, 27, 15).lineBetween(27, 15, 32, 5);
    });
    houweel.setVisible(false);
    // Het spoor van een zwaai: een vage boog voor de held (bij de bijl en het houweel groter en voller).
    // Twee vaste plaatjes (mes en bijl), die alleen wisselen als hij iets anders pakt.
    const spoorPlaatje = (straal: number, dikte: number) =>
      vastPlaatje(scene, `vormen-held-spoor-${straal}`, { x: -1, y: -straal - dikte, b: straal + dikte + 2, h: (straal + dikte) * 2 }, (g) => {
        g.lineStyle(dikte, palet.oudPapier.getal, 0.55).beginPath().arc(0, 0, straal, -1.1, 1.1).strokePath();
      });
    const spoorBijl = spoorPlaatje(40, 7);
    const spoorBijlSleutel = spoorBijl.texture.key;
    const spoorBijlOrigin = { x: spoorBijl.originX, y: spoorBijl.originY };
    spoorBijl.destroy();
    const spoor = spoorPlaatje(28, 4);
    const spoorMesSleutel = spoor.texture.key;
    const spoorMesOrigin = { x: spoor.originX, y: spoor.originY };
    let inHandNu: Voorwerp = 'pistool';
    const tekenSpoor = (straal: number) => {
      if (straal === 40) spoor.setTexture(spoorBijlSleutel).setOrigin(spoorBijlOrigin.x, spoorBijlOrigin.y);
      else spoor.setTexture(spoorMesSleutel).setOrigin(spoorMesOrigin.x, spoorMesOrigin.y);
    };
    spoor.setAlpha(0).setVisible(false);

    // De lantaarn aan zijn riem (sinds 0.30.0): een klein ijzeren lampje met een warm lichtje, aan zijn zij.
    const lamp = vastPlaatje(scene, 'vormen-held-lantaarn', { x: -5, y: -7, b: 10, h: 14 }, (g) => {
      g.fillStyle(palet.nachtzwart.getal, 0.9).fillRect(-1, -7, 2, 3);
      g.fillStyle(palet.gloed.getal, 0.35).fillCircle(0, 1, 5);
      g.fillStyle(palet.asfalt.getal, 1).fillRect(-3.5, -4, 7, 10);
      g.fillStyle(palet.gloed.getal, 1).fillRect(-2, -2.5, 4, 7);
      g.fillStyle(palet.kampvuur.getal, 1).fillRect(-1, 0, 2, 3);
      g.lineStyle(1, palet.nachtzwart.getal, 1).strokeRect(-3.5, -4, 7, 10);
    });
    lamp.setPosition(-5, 13).setVisible(false);
    const figuur = scene.add.container(0, 0, [loop, g, oplicht, lamp]);
    let gebukt = false;
    const beeld = scene.add.container(x, y, [plas, spoor, mes, bijl, houweel, figuur, flits]);
    const slagDingen = [mes, bijl, houweel];
    const zwaar = () => inHandNu === 'bijl' || inHandNu === 'houweel';

    return {
      beeld,
      oplicht,
      vuurflits: flits,
      loopLengte: 22,
      neer(ligt) {
        plas.setVisible(ligt);
        figuur.setScale(ligt ? 1.1 : 1, ligt ? 0.7 : 1).setAngle(ligt ? 90 : 0).setAlpha(ligt ? 0.55 : 1);
        if (ligt) {
          flits.setVisible(false);
          for (const d of slagDingen) d.setVisible(false);
          spoor.setVisible(false);
        }
      },
      inHand(voorwerp) {
        inHandNu = voorwerp;
        loop.setVisible(voorwerp === 'pistool');
        tekenSpoor(zwaar() ? 40 : 28);
      },
      zwaai(seconden) {
        // Van links naar rechts langs de voorkant, snel en duidelijk.
        // De bijl en het houweel zwaaien trager en zwaarder dan het mes.
        const ding = inHandNu === 'bijl' ? bijl : inHandNu === 'houweel' ? houweel : mes;
        const duur = Math.min(zwaar() ? 300 : 220, seconden * 1000 * 0.7);
        scene.tweens.killTweensOf([...slagDingen, spoor]);
        for (const d of slagDingen) d.setVisible(false);
        ding.setVisible(true).setRotation(-1.3);
        spoor.setVisible(true).setAlpha(0.9);
        scene.tweens.add({ targets: ding, rotation: 1.2, duration: duur, ease: zwaar() ? 'Cubic.easeIn' : 'Quad.easeOut', onComplete: () => ding.setVisible(false) });
        scene.tweens.add({ targets: spoor, alpha: 0, duration: duur * 1.4, ease: 'Quad.easeIn', onComplete: () => spoor.setVisible(false) });
      },
      buk(aan) {
        if (aan === gebukt) return;
        gebukt = aan;
        scene.tweens.killTweensOf(figuur);
        if (!aan) {
          figuur.setScale(1).setPosition(0, 0).setAngle(0);
          return;
        }
        // Gebukt: kleiner (van boven gezien), iets naar voren, en heen en weer rommelen.
        figuur.setAngle(-10);
        scene.tweens.add({ targets: figuur, scaleX: 0.8, scaleY: 0.8, x: 4, duration: 160, ease: 'Quad.easeOut' });
        scene.tweens.add({ targets: figuur, angle: 10, duration: 220, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
      },
      lantaarn(aan) {
        if (lamp.visible !== aan) lamp.setVisible(aan);
      },
    };
  },

  joystick(scene, straal) {
    const ring = scene.add.graphics();
    ring.fillStyle(palet.nachtzwart.getal, 0.45).fillCircle(0, 0, straal);
    ring.lineStyle(3, palet.beton.getal, 0.9).strokeCircle(0, 0, straal);
    ring.lineStyle(1, palet.beton.getal, 0.5).strokeCircle(0, 0, straal * 0.55);
    // Vier streepjes, zoals op een oud kompas.
    ring.lineStyle(3, palet.oudPapier.getal, 0.55);
    for (let i = 0; i < 4; i++) {
      const hoek = (i * Math.PI) / 2;
      const binnen = straal - 9;
      ring.lineBetween(Math.cos(hoek) * binnen, Math.sin(hoek) * binnen, Math.cos(hoek) * straal, Math.sin(hoek) * straal);
    }

    const knopStraal = straal * 0.42;
    const knop = scene.add.graphics();
    knop.fillStyle(palet.hout.getal, 0.95).fillCircle(0, 0, knopStraal);
    knop.lineStyle(3, palet.aarde.getal, 1).strokeCircle(0, 0, knopStraal);
    knop.fillStyle(palet.oudPapier.getal, 0.7).fillCircle(0, 0, 3);

    return { basis: scene.add.container(0, 0, [ring]), knop: scene.add.container(0, 0, [knop]) };
  },

  bord(scene, breedte, hoogte, tekst) {
    const g = scene.add.graphics();
    const links = -breedte / 2;
    const boven = -hoogte / 2;
    // Schaduw, plank, rand en nerven.
    g.fillStyle(palet.nachtzwart.getal, 0.6).fillRect(links + 6, boven + 6, breedte, hoogte);
    g.fillStyle(palet.hout.getal, 1).fillRect(links, boven, breedte, hoogte);
    g.lineStyle(4, palet.aarde.getal, 1).strokeRect(links, boven, breedte, hoogte);
    g.lineStyle(2, palet.aarde.getal, 0.55);
    for (let y = boven + hoogte / 3; y < boven + hoogte - 4; y += hoogte / 3) {
      g.lineBetween(links + 4, y, links + breedte - 4, y);
    }
    // Spijkers in de hoeken.
    g.fillStyle(palet.beton.getal, 1);
    for (const [sx, sy] of [[links + 12, boven + 12], [-links - 12, boven + 12], [links + 12, -boven - 12], [-links - 12, -boven - 12]]) {
      g.fillPoints(SPIJKER.map(([dx, dy]) => ({ x: sx + dx, y: sy + dy })), true, true);
    }
    tekst.setOrigin(0.5).setPosition(0, 0);
    return scene.add.container(0, 0, [g, tekst]);
  },
};
