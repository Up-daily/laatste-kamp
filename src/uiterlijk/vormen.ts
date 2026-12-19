// Fase 1: alles als simpele vormen, in de kleuren van het palet.

import Phaser from 'phaser';
import { palet, doorzichtig, meng, type Kleur } from '../stijl/palet';
import { icoon as maakIcoon, icoonTextuur } from './iconen';
import { flakker } from '../stijl/gevoel';
import { instellingen } from '../config/instellingen';
import { scherm } from '../scherm';
import type { ProviandBeeld, TentBeeld, Uiterlijk, Voorwerp } from './uiterlijk';
import { isHuis, isTaak, type HuisSoort, type TaakSoort } from '../systemen/taaksoort';
import { BERG, HEUVEL, RIVIER } from '../systemen/landschap';

const GLOED = 'vormen-gloed';
const VONK = 'vormen-vonk';
const MUNT = 'vormen-munt';
const GRAS = 'vormen-gras';
const BOOM = 'vormen-boom';
/** Hoeveel boomvormen er zijn, en hoe groot het plaatje van een boom is (de kruin vult het bijna). */
const BOOM_VORMEN = 3;
const BOOM_MAAT = 72;
const KAMPGROND = 'vormen-kampgrond';
const STAM = 'vormen-stam';
const PIJLTJE = 'vormen-pijltje';
const VUURPIJL = 'vormen-vuurpijl';
const OVERLEVENDE = 'vormen-overlevende';
const MENSENPIJL = 'vormen-mensenpijl';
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
const OPSLAG_MAAT = instellingen.kaart.vakjeGrootte * instellingen.opslag.vakjes;
const WAPENKAMER_MAAT = instellingen.kaart.vakjeGrootte * instellingen.wapenkamer.vakjes;
const TAAK_MAAT = instellingen.kaart.vakjeGrootte * instellingen.taken.vakjes;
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
 * Eenmalig een plaatje van een zombie in deze kleur (één per zombiesoort). Een vast plaatje tekent veel sneller
 * dan een getekende vorm die elk beeld opnieuw wordt opgebouwd: zo blijven 80 zombies in beeld soepel.
 * Het midden van de zombie ligt op (ZOMBIE_MIDDEN, ZOMBIE_MIDDEN) in het plaatje.
 */
const ZOMBIE_MAAT = 38;
const ZOMBIE_MIDDEN = 17;
function zombieTextuur(scene: Phaser.Scene, kleur: Kleur): string {
  const sleutel = `vormen-zombie-${kleur.hex}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const doek = scene.textures.createCanvas(sleutel, ZOMBIE_MAAT * FIJN, ZOMBIE_MAAT * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(ZOMBIE_MIDDEN, ZOMBIE_MIDDEN);
  const rondje = (x: number, y: number, r: number, vul: string, rand?: { kleur: string; dikte: number }) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = vul;
    ctx.fill();
    if (rand) {
      ctx.strokeStyle = rand.kleur;
      ctx.lineWidth = rand.dikte;
      ctx.stroke();
    }
  };
  const blok = (x: number, y: number, b: number, h: number) => {
    ctx.fillStyle = kleur.hex;
    ctx.fillRect(x, y, b, h);
    ctx.strokeStyle = palet.mosgrauw.hex;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, b, h);
  };
  // Schaduw.
  rondje(3, 3, 12, doorzichtig(palet.nachtzwart, 0.45));
  // Armen naar voren gestoken.
  blok(4, -10, 13, 5);
  blok(4, 5, 13, 5);
  // Lijf.
  rondje(0, 0, 12, kleur.hex, { kleur: palet.mosgrauw.hex, dikte: 2 });
  // Hoofd (van boven gezien) en een wond.
  rondje(2, 0, 5.5, palet.mosgrauw.hex);
  rondje(-6, 5, 2.5, doorzichtig(palet.roest, 0.9));
  doek.refresh();
  return sleutel;
}

/**
 * Eenmalig een plaatje van een bouwwerk. 'hout' is het echte bouwwerk; 'plan' de doorschijnende blauwe tekening;
 * 'fout' dezelfde tekening in rood (hier kan het niet).
 */
/** De plaatjes van een poort: dicht of open, een hele poort van één stuk of één deur (vleugel) van een dubbele. */
export type PoortStijl = 'hout' | 'plan' | 'fout' | 'open' | 'vleugel' | 'vleugelOpen';

/**
 * Het dak van een taakgebouw (sinds 0.21.0): over het houten dak van het huisje een laag in een eigen kleur, zodat je
 * ze uit elkaar houdt. Houthakkershut: bemost hout. Werkplaats: golfplaat. Barak: teerdak. Verzamelpost: een zeil.
 */
function huisDak(ctx: CanvasRenderingContext2D, soort: TaakSoort, m: number): void {
  const laag: Record<TaakSoort, [Kleur, number]> = {
    houthakkershut: [palet.mosgrauw, 0.35],
    werkplaats: [palet.beton, 0.6],
    barak: [palet.asfalt, 0.55],
    verzamelpost: [palet.oudPapier, 0.4],
  };
  const [kleur, sterkte] = laag[soort];
  ctx.fillStyle = doorzichtig(kleur, sterkte);
  ctx.fillRect(0, 0, m, m);
  // Het licht komt van linksboven: de bovenste helft iets lichter.
  ctx.fillStyle = doorzichtig(palet.oudPapier, 0.08);
  ctx.fillRect(0, 0, m, m / 2);
  if (soort === 'werkplaats') {
    // Golfplaat: dunne lichte lijnen dwars op de nok.
    ctx.strokeStyle = doorzichtig(palet.oudPapier, 0.18);
    ctx.lineWidth = 1;
    for (let p = 4; p < m - 1; p += 5) ctx.beginPath(), ctx.moveTo(p, 1), ctx.lineTo(p, m - 1), ctx.stroke();
  }
  if (soort === 'verzamelpost') {
    // Het zeil is met touw vastgemaakt: twee lijnen schuin over het dak.
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.5);
    ctx.lineWidth = 1;
    ctx.beginPath(), ctx.moveTo(2, 2), ctx.lineTo(m - 2, m - 2), ctx.stroke();
    ctx.beginPath(), ctx.moveTo(m - 2, 2), ctx.lineTo(2, m - 2), ctx.stroke();
  }
}

/** Wat er vóór de deur van een taakgebouw staat (in de strook rechts van het huisje, vanaf x = m). */
function huisDetails(ctx: CanvasRenderingContext2D, soort: TaakSoort, m: number): void {
  const rand = (x: number, y: number, b: number, h: number) => {
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, b, h);
  };
  if (soort === 'houthakkershut') {
    // Een stapeltje stammen (van opzij: drie rondjes met jaarringen) en een hakblok.
    for (const [x, y] of [[m + 8, 8], [m + 16, 8], [m + 12, 15]] as const) {
      ctx.fillStyle = palet.hout.hex;
      ctx.beginPath(), ctx.arc(x, y, 4, 0, Math.PI * 2), ctx.fill();
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = doorzichtig(palet.oudPapier, 0.45);
      ctx.beginPath(), ctx.arc(x, y, 1.6, 0, Math.PI * 2), ctx.fill();
    }
    ctx.fillStyle = palet.aarde.hex;
    ctx.beginPath(), ctx.arc(m + 13, m - 12, 5.5, 0, Math.PI * 2), ctx.fill();
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
    ctx.stroke();
  } else if (soort === 'werkplaats') {
    // Een zaagbok met een plank erop.
    ctx.fillStyle = palet.hout.hex;
    ctx.fillRect(m + 5, 8, 16, 4);
    rand(m + 5, 8, 16, 4);
    ctx.strokeStyle = palet.aarde.hex;
    ctx.lineWidth = 2;
    ctx.beginPath(), ctx.moveTo(m + 7, 18), ctx.lineTo(m + 19, 28), ctx.stroke();
    ctx.beginPath(), ctx.moveTo(m + 19, 18), ctx.lineTo(m + 7, 28), ctx.stroke();
    ctx.fillStyle = doorzichtig(palet.oudPapier, 0.6);
    ctx.fillRect(m + 6, m - 16, 14, 3);
  } else if (soort === 'barak') {
    // Zandzakken op een rij.
    for (const [x, y] of [[m + 4, 6], [m + 4, 15], [m + 4, m - 22], [m + 4, m - 13]] as const) {
      ctx.fillStyle = palet.aarde.hex;
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 3.5, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else {
    // Een paar zakken en een kist met buit.
    for (const [x, y] of [[m + 10, 10], [m + 16, 18]] as const) {
      ctx.fillStyle = meng(palet.oudPapier, palet.aarde, 0.55);
      ctx.beginPath(), ctx.ellipse(x, y, 5, 6, 0.3, 0, Math.PI * 2), ctx.fill();
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = palet.hout.hex;
    ctx.fillRect(m + 6, m - 18, 12, 10);
    rand(m + 6, m - 18, 12, 10);
  }
}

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

function bouwTextuur(scene: Phaser.Scene, soort: 'muur' | 'opslag' | 'tent' | 'proviand' | HuisSoort | 'poort' | 'fakkel' | 'brug', stijl: PoortStijl): string {
  if (soort === 'brug') return brugTextuur(scene, stijl);
  const sleutel = `${BOUW}-${soort}-${stijl}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 3;
  // Een tent en een proviandhut: het gebouw met rechts de strook vóór de ingang.
  const metStrook = soort === 'tent' || soort === 'proviand';
  const tentB = soort === 'proviand' ? instellingen.proviand.hut.breedte : instellingen.tent.breedte;
  const tentH = soort === 'proviand' ? instellingen.proviand.hut.hoogte : instellingen.tent.hoogte;
  const ingangStrook = soort === 'proviand' ? instellingen.proviand.ingangStrook : instellingen.tent.ingangStrook;
  // Een stuk muur is sinds 0.16.0 precies zo lang als het stuk (plus een klein beetje): op elke knik staat een paal.
  const vierkant = soort === 'wapenkamer' ? WAPENKAMER_MAAT : isTaak(soort) ? TAAK_MAAT : OPSLAG_MAAT + 8;
  const alsMuur = soort === 'muur' || soort === 'poort';
  const wkStrook = soort === 'wapenkamer' ? instellingen.wapenkamer.ingangStrook : isTaak(soort) ? instellingen.taken.ingangStrook : 0;
  // Een fakkel (sinds 0.19.0): klein, met wat ruimte rond de vlam.
  const fakkel = instellingen.fakkel.maat + 8;
  const lang = alsMuur ? MUUR_LENGTE + MUUR_OVERLAP : metStrook ? tentB + ingangStrook : soort === 'fakkel' ? fakkel : vierkant + wkStrook;
  const hoog = alsMuur ? MUUR_DIKTE : metStrook ? tentH : soort === 'fakkel' ? fakkel : vierkant;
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
  } else if (isHuis(soort)) {
    // De wapenkamer (sinds 0.18.0): een klein houten huisje van boven gezien (een dak van planken met een nok),
    // met vóór de deur twee kogelkistjes. De taakgebouwen (sinds 0.21.0) zijn hetzelfde huisje met een ander dak en
    // iets anders vóór de deur (zie huisDetails).
    const m = vierkant;
    if (stijl !== 'hout') {
      plankenRij(0, 0, m, m, true);
      const kleur = stijl === 'plan' ? palet.blauwdruk : palet.roest;
      ctx.strokeStyle = doorzichtig(kleur, 1);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, m / 2);
      ctx.lineTo(m - 4, m / 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
      ctx.fillRect(3, 3, m - 2, m - 2);
      // Twee dakhelften: de bovenste iets lichter (het licht komt van linksboven).
      ctx.fillStyle = palet.aarde.hex;
      ctx.fillRect(0, 0, m, m);
      ctx.fillStyle = palet.hout.hex;
      ctx.fillRect(0, 0, m, m / 2);
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.45);
      ctx.lineWidth = 0.8;
      for (let p = 7; p < m - 2; p += 7) {
        ctx.beginPath(), ctx.moveTo(p, 1), ctx.lineTo(p, m - 1), ctx.stroke();
      }
      // De nok.
      if (soort !== 'wapenkamer') huisDak(ctx, soort, m);
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.55);
      ctx.fillRect(0, m / 2 - 1.5, m, 3);
      ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0.5, 0.5, m - 1, m - 1);
      // De deur rechts (sinds 0.18.1, de ingang), en twee kogelkistjes ervoor in de strook.
      ctx.fillStyle = palet.nachtzwart.hex;
      ctx.fillRect(m - 3, m / 2 - 12, 4, 24);
      ctx.fillStyle = doorzichtig(palet.aarde, 0.35);
      ctx.fillRect(m + 1, m / 2 - 14, 6, 28);
      if (soort !== 'wapenkamer') huisDetails(ctx, soort, m);
      else for (const [kx, ky] of [[m + 6, 6], [m + 8, m - 16]] as const) {
        ctx.fillStyle = palet.mosgrauw.hex;
        ctx.fillRect(kx, ky, 10, 8);
        ctx.fillStyle = doorzichtig(palet.oudPapier, 0.5);
        ctx.fillRect(kx + 2, ky + 3, 6, 1.5);
        ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.8);
        ctx.lineWidth = 1;
        ctx.strokeRect(kx, ky, 10, 8);
      }
    }
  } else {
    // Een laag hekje rondom; binnen een beetje aangestampte grond.
    const m = OPSLAG_MAAT + 8;
    const d = 6;
    if (stijl === 'hout') {
      ctx.fillStyle = doorzichtig(palet.aarde, 0.55);
      ctx.fillRect(d, d, m - 2 * d, m - 2 * d);
    }
    plankenRij(0, 0, m, d, true);
    plankenRij(0, m - d, m, d, true);
    plankenRij(0, d, d, m - 2 * d, false);
    plankenRij(m - d, d, d, m - 2 * d, false);
    for (const px of [d / 2, m / 2, m - d / 2]) for (const py of [d / 2, m / 2, m - d / 2]) if (px !== m / 2 || py !== m / 2) paal(px, py, 8);
  }
  doek.refresh();
  return sleutel;
}

/**
 * Eenmalig een plaatje van een tent, van boven gezien: twee schuine doekhelften met een nok in het midden,
 * scheerlijnen naar haringen in de grond, en rechts de ingang (een donkere opening met een opengeslagen flap).
 */
function tentTextuur(scene: Phaser.Scene, b: number, h: number): string {
  const sleutel = `vormen-tent-${b}x${h}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const marge = 10;
  const doek = scene.textures.createCanvas(sleutel, (b + marge * 2) * FIJN, (h + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  // Scheerlijnen en haringen (onder het doek).
  ctx.strokeStyle = doorzichtig(palet.beton, 0.9);
  ctx.lineWidth = 1;
  const lijnen: [number, number, number, number][] = [
    [6, 4, -6, -7], [b - 10, 4, b - 2, -7], [6, h - 4, -6, h + 7], [b - 10, h - 4, b - 2, h + 7],
  ];
  for (const [x1, y1, x2, y2] of lijnen) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = palet.hout.hex;
    ctx.fillRect(x2 - 1.5, y2 - 1.5, 3, 3);
  }
  // Schaduw.
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
  ctx.fillRect(4, 5, b - 6, h - 4);
  // Twee doekhelften: de bovenste in het licht, de onderste iets donkerder.
  const nok = h / 2;
  ctx.fillStyle = palet.bot.hex;
  ctx.fillRect(0, 0, b - 8, nok);
  ctx.fillStyle = palet.aarde.hex;
  ctx.fillRect(0, nok, b - 8, nok);
  ctx.fillStyle = doorzichtig(palet.bot, 0.18);
  ctx.fillRect(0, nok, b - 8, nok);
  // Naden in het doek.
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.25);
  for (let x = 14; x < b - 10; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x, h - 2);
    ctx.stroke();
  }
  // De nok (een paal onder het doek).
  ctx.strokeStyle = palet.hout.hex;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-2, nok);
  ctx.lineTo(b - 6, nok);
  ctx.stroke();
  // Ingang rechts: een donkere driehoek en een opengeslagen flap.
  ctx.fillStyle = palet.nachtzwart.hex;
  ctx.beginPath();
  ctx.moveTo(b - 8, 3);
  ctx.lineTo(b + 2, nok);
  ctx.lineTo(b - 8, h - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palet.bot.hex;
  ctx.beginPath();
  ctx.moveTo(b - 8, 3);
  ctx.lineTo(b + 4, 1);
  ctx.lineTo(b - 2, nok - 4);
  ctx.closePath();
  ctx.fill();
  // Rand.
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(0, 0, b - 8, h);
  doek.refresh();
  return sleutel;
}

/** Planken (van boven gezien) in een rechthoek: hout met naden, licht van linksboven, een donkere rand. */
function planken(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, staand: boolean, kleur = palet.hout): void {
  ctx.fillStyle = kleur.hex;
  ctx.fillRect(x, y, b, h);
  const g = ctx.createLinearGradient(x, y, x + b, y + h);
  g.addColorStop(0, doorzichtig(palet.oudPapier, 0.16));
  g.addColorStop(1, doorzichtig(palet.nachtzwart, 0.22));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, b, h);
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.45);
  ctx.lineWidth = 0.7;
  const stap = 5;
  ctx.beginPath();
  if (staand) for (let p = x + stap; p < x + b - 1; p += stap) ctx.moveTo(p, y + 0.5), ctx.lineTo(p, y + h - 0.5);
  else for (let p = y + stap; p < y + h - 1; p += stap) ctx.moveTo(x + 0.5, p), ctx.lineTo(x + b - 0.5, p);
  ctx.stroke();
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.7);
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, b, h);
}

/**
 * De proviand (sinds 0.15.0), van boven, ingang rechts:
 * - kist: een open houten kist met een donkere bodem (daar staan de blikjes in) en een opengeslagen deksel links;
 * - hut: een schuurtje met een dak van planken (links) en een open voorkant met een vloer (rechts), waar de blikjes staan.
 */
function proviandTextuur(scene: Phaser.Scene, soort: 'kist' | 'hut'): string {
  const sleutel = `vormen-proviand-${soort}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const { breedte: b, hoogte: h } = instellingen.proviand[soort];
  const marge = 6;
  const doek = scene.textures.createCanvas(sleutel, (b + marge * 2) * FIJN, (h + marge * 2) * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.translate(marge, marge);
  // Schaduw op de grond (rechtsonder).
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.4);
  ctx.fillRect(3, 4, b, h);
  if (soort === 'kist') {
    // De wanden: een rand van planken; binnen de donkere bodem.
    planken(ctx, 0, 0, b, h, true);
    ctx.fillStyle = meng(palet.aarde, palet.nachtzwart, 0.45);
    ctx.fillRect(3.5, 3.5, b - 7, h - 7);
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.6);
    ctx.lineWidth = 1;
    ctx.strokeRect(3.5, 3.5, b - 7, h - 7);
    // IJzeren hoekbeslag.
    ctx.fillStyle = palet.beton.hex;
    for (const [x, y] of [[0, 0], [b - 3, 0], [0, h - 3], [b - 3, h - 3]]) ctx.fillRect(x, y, 3, 3);
    // Het deksel staat open en ligt achterover (links van de kist).
    planken(ctx, -5, 1, 5, h - 2, false, palet.aarde);
  } else {
    const dak = Math.round(b * 0.58);
    // De vloer van de open voorkant (planken dwars), met palen op de hoeken.
    planken(ctx, dak - 2, 1, b - dak + 2, h - 2, false, palet.aarde);
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.25);
    ctx.fillRect(dak - 2, 1, 5, h - 2);
    // Het dak: twee helften met een nok in het midden (licht van boven).
    planken(ctx, 0, 0, dak, h / 2, true, palet.roest);
    planken(ctx, 0, h / 2, dak, h / 2, true, palet.aarde);
    ctx.strokeStyle = palet.hout.hex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, h / 2);
    ctx.lineTo(dak + 1, h / 2);
    ctx.stroke();
    ctx.fillStyle = palet.hout.hex;
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.75);
    ctx.lineWidth = 1;
    for (const [x, y] of [[b - 4, 0], [b - 4, h - 4]]) {
      ctx.fillRect(x, y, 4, 4);
      ctx.strokeRect(x, y, 4, 4);
    }
  }
  doek.refresh();
  return sleutel;
}

/** Waar de blikjes in de proviand staan (in het eigen assenstelsel, midden in 0,0), en hoe groot. */
function proviandPlekken(soort: 'kist' | 'hut'): { plekken: [number, number][]; maat: number } {
  const { breedte: b, hoogte: h, eten } = instellingen.proviand[soort];
  if (soort === 'kist') {
    // In de kist: rijen van 3.
    const kolommen = 3;
    const rijen = Math.ceil(eten / kolommen);
    const plekken: [number, number][] = [];
    for (let i = 0; i < eten; i++) {
      const k = i % kolommen;
      const r = Math.floor(i / kolommen);
      plekken.push([(k - (kolommen - 1) / 2) * ((b - 10) / kolommen), (r - (rijen - 1) / 2) * ((h - 9) / rijen)]);
    }
    return { plekken, maat: 7 };
  }
  // In de hut: op de vloer van de open voorkant, in kolommen van 5.
  const dak = Math.round(b * 0.58);
  const per = 5;
  const kolommen = Math.ceil(eten / per);
  const vloer = b - dak - 6;
  const plekken: [number, number][] = [];
  for (let i = 0; i < eten; i++) {
    const k = Math.floor(i / per);
    const r = i % per;
    plekken.push([-b / 2 + dak + 3 + ((k + 0.5) / kolommen) * vloer, -h / 2 + 4 + ((r + 0.5) / per) * (h - 8)]);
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
// ---------------------------------------------------------------- het landschap (sinds 0.26.0)

const LANDSCHAP = 'vormen-landschap';
/** Een tegel van het landschap is zo groot in het plaatje (twee keer de maat in de wereld: scherp genoeg). */
const TEGEL = 128;
/** Rand om elke tegel (de buitenste pixels herhaald), zodat er bij inzoomen geen naadjes tussen de tegels komen. */
const TEGEL_RAND = 2;
/** Schaduw van een berg op het gras ernaast (alleen voor het tekenen): bit 1 = berg erboven, bit 8 = berg links. */
export const SCHADUW = 9;

/**
 * Het pad van één tegel: een vierkant, met afgeronde hoeken waar twee kanten naast elkaar open zijn (geen buur van
 * dezelfde soort), aan de open kanten \`in\` naar binnen geschoven. open = [boven, rechts, onder, links].
 */
function tegelPad(ctx: CanvasRenderingContext2D, open: readonly boolean[], r: number, inset = 0): void {
  const s = TEGEL;
  const [n, o, z, w] = open;
  const x0 = w ? inset : 0;
  const y0 = n ? inset : 0;
  const x1 = s - (o ? inset : 0);
  const y1 = s - (z ? inset : 0);
  ctx.beginPath();
  ctx.moveTo(n && w ? x0 + r : x0, y0);
  if (n && o) {
    ctx.lineTo(x1 - r, y0);
    ctx.arcTo(x1, y0, x1, y0 + r, r);
  } else ctx.lineTo(x1, y0);
  if (o && z) {
    ctx.lineTo(x1, y1 - r);
    ctx.arcTo(x1, y1, x1 - r, y1, r);
  } else ctx.lineTo(x1, y1);
  if (z && w) {
    ctx.lineTo(x0 + r, y1);
    ctx.arcTo(x0, y1, x0, y1 - r, r);
  } else ctx.lineTo(x0, y1);
  if (w && n) {
    ctx.lineTo(x0, y0 + r);
    ctx.arcTo(x0, y0, x0 + r, y0, r);
  } else ctx.lineTo(x0, y0);
  ctx.closePath();
}

/**
 * Alleen de open kanten van een tegel als pad (met de afgeronde hoeken ertussen), om een oever of bergrand te
 * trekken. Dichte kanten (een buur van dezelfde soort) krijgen geen lijn: zo komt er geen naad tussen twee tegels.
 */
function randPad(ctx: CanvasRenderingContext2D, open: readonly boolean[], r: number): void {
  const s = TEGEL;
  // Hoeken met de klok mee, vanaf linksboven; kant i loopt van hoek i naar hoek i+1.
  const hoek = [
    [0, 0],
    [s, 0],
    [s, s],
    [0, s],
  ];
  // Kant 0 = boven, 1 = rechts, 2 = onder, 3 = links (zoals \`open\`).
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    if (!open[i]) continue;
    const [ax, ay] = hoek[i];
    const [bx, by] = hoek[(i + 1) % 4];
    const lengte = s;
    const ux = (bx - ax) / lengte;
    const uy = (by - ay) / lengte;
    const rondBegin = open[(i + 3) % 4];
    const rondEind = open[(i + 1) % 4];
    ctx.moveTo(ax + ux * (rondBegin ? r : 0), ay + uy * (rondBegin ? r : 0));
    ctx.lineTo(bx - ux * (rondEind ? r : 0), by - uy * (rondEind ? r : 0));
    if (rondEind) {
      const [cx, cy] = hoek[(i + 2) % 4];
      const vx = (cx - bx) / lengte;
      const vy = (cy - by) / lengte;
      ctx.arcTo(bx, by, bx + vx * r, by + vy * r, r);
    }
  }
}

/**
 * Binnenhoeken: zijn twee kanten naast elkaar dicht maar ligt schuin daartussen iets anders, dan een rondje in die
 * hoek (zo lopen de oevers en bergranden van de twee buren netjes in elkaar over). Bits 16, 32, 64, 128 = rechtsboven,
 * rechtsonder, linksonder, linksboven ligt iets anders.
 */
function binnenHoeken(ctx: CanvasRenderingContext2D, buren: number, straal: number, kleur: string): void {
  const s = TEGEL;
  ctx.fillStyle = kleur;
  const hoeken: [number, number, number][] = [
    [16, s, 0],
    [32, s, s],
    [64, 0, s],
    [128, 0, 0],
  ];
  for (const [bit, x, y] of hoeken) {
    if (!(buren & bit)) continue;
    ctx.beginPath();
    ctx.arc(x, y, straal, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Eén tegel tekenen. buren: bits 1 boven, 2 rechts, 4 onder, 8 links = buur van dezelfde soort; en 16, 32, 64, 128
 * (rechtsboven, rechtsonder, linksonder, linksboven) = een binnenhoek: beide kanten ernaast dicht, schuin iets anders.
 * Voor SCHADUW: bit 1 = berg erboven, 8 = berg links.
 */
function tekenTegel(ctx: CanvasRenderingContext2D, soort: number, buren: number): void {
  const s = TEGEL;
  const k = s / 64; // beeldpunten in het plaatje per beeldpunt in de wereld
  const open = [!(buren & 1), !(buren & 2), !(buren & 4), !(buren & 8)];
  let zaad = 17 + soort * 31 + buren * 7;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  ctx.save();
  if (soort === SCHADUW) {
    // De schaduw van een berg valt op het gras eronder en rechts ervan.
    const lang = 20 * k;
    if (buren & 1) {
      const g = ctx.createLinearGradient(0, 0, 0, lang);
      g.addColorStop(0, doorzichtig(palet.nachtzwart, 0.45));
      g.addColorStop(1, doorzichtig(palet.nachtzwart, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, lang);
    }
    if (buren & 8) {
      const g = ctx.createLinearGradient(0, 0, lang, 0);
      g.addColorStop(0, doorzichtig(palet.nachtzwart, 0.36));
      g.addColorStop(1, doorzichtig(palet.nachtzwart, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, lang, s);
    }
  } else if (soort === RIVIER) {
    const water = meng(palet.blauwdruk, palet.asfalt, 0.58);
    const r = 24 * k;
    tegelPad(ctx, open, r);
    ctx.clip();
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, s, s);
    // Iets donkerder midden in de stroom.
    ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.12);
    tegelPad(ctx, open, r, 20 * k);
    ctx.fill();
    // Oever langs de open kanten: een donkere rand, daarbinnen modder, en een dun randje gras.
    const oever = (breed: number, kleur: string) => {
      randPad(ctx, open, r);
      ctx.lineWidth = 2 * breed * k;
      ctx.strokeStyle = kleur;
      ctx.stroke();
      binnenHoeken(ctx, buren, breed * k, kleur);
    };
    oever(11, meng(palet.aarde, palet.nachtzwart, 0.35));
    oever(8, palet.aarde.hex);
    oever(2, meng(palet.mosgrauw, palet.nachtzwart, 0.3));
    // Rimpels: korte, lichte boogjes.
    ctx.strokeStyle = doorzichtig(palet.oudPapier, 0.1);
    ctx.lineWidth = 1.2 * k;
    for (let i = 0; i < 5; i++) {
      const x = (14 + toeval() * 36) * k;
      const y = (14 + toeval() * 36) * k;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5 * k, y - 2 * k, x + 10 * k, y);
      ctx.stroke();
    }
  } else if (soort === BERG) {
    // Een berg: donkere hellingen langs de randen, een lichtere top, en aan de onderkant een steile wand.
    const r = 18 * k;
    const helling = meng(palet.beton, palet.nachtzwart, 0.5);
    const top = meng(palet.beton, palet.bot, 0.22);
    tegelPad(ctx, open, r);
    ctx.clip();
    ctx.fillStyle = helling;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = top;
    tegelPad(ctx, open, r * 0.6, 13 * k);
    ctx.fill();
    // De top heeft binnenhoeken die met de buren meelopen.
    binnenHoeken(ctx, buren, 13 * k, helling);
    // Wand aan de onderkant (schaduw), licht op de boven- en linkerrand.
    ctx.fillStyle = meng(palet.beton, palet.nachtzwart, 0.72);
    if (open[2]) ctx.fillRect(0, s - 11 * k, s, 11 * k);
    if (open[1]) ctx.fillRect(s - 6 * k, 0, 6 * k, s);
    randPad(ctx, [open[0], false, false, open[3]], r);
    ctx.lineWidth = 2 * 3 * k;
    ctx.strokeStyle = doorzichtig(palet.oudPapier, 0.14);
    ctx.stroke();
    // Een duidelijke rand.
    randPad(ctx, open, r);
    ctx.lineWidth = 2 * 2 * k;
    ctx.strokeStyle = meng(palet.nachtzwart, palet.beton, 0.2);
    ctx.stroke();
    binnenHoeken(ctx, buren, 2 * k, meng(palet.nachtzwart, palet.beton, 0.2));
    // Brokken en barsten op de top.
    for (let i = 0; i < 6; i++) {
      const x = (12 + toeval() * 40) * k;
      const y = (12 + toeval() * 40) * k;
      const rb = (3 + toeval() * 6) * k;
      ctx.fillStyle = toeval() < 0.5 ? doorzichtig(palet.oudPapier, 0.1) : doorzichtig(palet.nachtzwart, 0.18);
      ctx.beginPath();
      ctx.moveTo(x - rb, y + rb * 0.4);
      ctx.lineTo(x - rb * 0.2, y - rb);
      ctx.lineTo(x + rb, y - rb * 0.2);
      ctx.lineTo(x + rb * 0.5, y + rb);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.32);
    ctx.lineWidth = 1.2 * k;
    for (let i = 0; i < 2; i++) {
      let x = (16 + toeval() * 32) * k;
      let y = (16 + toeval() * 32) * k;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) {
        x += (toeval() - 0.5) * 12 * k;
        y += (3 + toeval() * 6) * k;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    // Heuvel: subtiel. Een iets lichtere tint, met schaduw aan de onder- en rechterkant, ronde hoeken.
    tegelPad(ctx, open, 32 * k);
    ctx.clip();
    ctx.fillStyle = doorzichtig(palet.zombiegroen, 0.1);
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = doorzichtig(palet.oudPapier, 0.05);
    tegelPad(ctx, open, 24 * k, 10 * k);
    ctx.fill();
    const strook = 18 * k;
    const schaduw = (x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, doorzichtig(palet.nachtzwart, 0));
      g.addColorStop(1, doorzichtig(palet.nachtzwart, 0.24));
      return g;
    };
    if (open[2]) {
      ctx.fillStyle = schaduw(0, s - strook, 0, s);
      ctx.fillRect(0, s - strook, s, strook);
    }
    if (open[1]) {
      ctx.fillStyle = schaduw(s - strook, 0, s, 0);
      ctx.fillRect(s - strook, 0, strook, s);
    }
  }
  ctx.restore();
}

/**
 * Eenmalig de tegels van het landschap die de kaart gebruikt, in één plaatje (zuinig: één keer tekenen). `tegels`
 * is de lijst [soort, buren]; tegel i komt op plek i (16 per rij).
 */
function landschapTextuur(scene: Phaser.Scene, tegels: readonly [number, number][]): string {
  if (scene.textures.exists(LANDSCHAP)) return LANDSCHAP;
  const cel = TEGEL + TEGEL_RAND * 2;
  const rijen = Math.max(1, Math.ceil(tegels.length / 16));
  const doek = scene.textures.createCanvas(LANDSCHAP, cel * 16, cel * rijen);
  if (!doek) return LANDSCHAP;
  const ctx = doek.getContext();
  if (!ctx) return LANDSCHAP;
  const c = doek.getSourceImage() as HTMLCanvasElement;
  const r = TEGEL_RAND;
  tegels.forEach(([soort, buren], i) => {
    const x = (i % 16) * cel + r;
    const y = Math.floor(i / 16) * cel + r;
    ctx.save();
    ctx.translate(x, y);
    tekenTegel(ctx, soort, buren);
    ctx.restore();
    // De rand: de buitenste rij pixels herhalen.
    ctx.drawImage(c, x, y, TEGEL, 1, x, y - r, TEGEL, r);
    ctx.drawImage(c, x, y + TEGEL - 1, TEGEL, 1, x, y + TEGEL, TEGEL, r);
    ctx.drawImage(c, x, y - r, 1, TEGEL + r * 2, x - r, y - r, r, TEGEL + r * 2);
    ctx.drawImage(c, x + TEGEL - 1, y - r, 1, TEGEL + r * 2, x + TEGEL, y - r, r, TEGEL + r * 2);
  });
  doek.refresh();
  return LANDSCHAP;
}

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
  const r = BOOM_MAAT / 2 - 5;
  const rondje = (x: number, y: number, straal: number, kleur: string) => {
    ctx.fillStyle = kleur;
    ctx.beginPath();
    ctx.arc(x, y, straal, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let v = 0; v < BOOM_VORMEN; v++) {
    const mx = v * BOOM_MAAT + BOOM_MAAT / 2;
    const my = BOOM_MAAT / 2;
    rondje(mx + 3, my + 4, r, doorzichtig(palet.nachtzwart, 0.4));
    rondje(mx, my, r, palet.mosgrauw.hex);
    ctx.strokeStyle = doorzichtig(palet.nachtzwart, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
    // Bollen bladeren, per vorm anders.
    const bollen = 4 + v;
    for (let k = 0; k < bollen; k++) {
      const hoek = (k / bollen) * Math.PI * 2 + v;
      const afstand = r * (0.38 + 0.12 * ((k + v) % 2));
      rondje(mx + Math.cos(hoek) * afstand, my + Math.sin(hoek) * afstand, r * 0.45, doorzichtig(palet.zombiegroen, 0.2));
    }
    rondje(mx - r * 0.25, my - r * 0.25, r * 0.4, doorzichtig(palet.zombiegroen, 0.18));
    rondje(mx, my, r * 0.16, doorzichtig(palet.nachtzwart, 0.18));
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

/** Het getekende pistool (in het vakje, en sinds 0.23.0 op het barakbord), rond (0, 0), ongeveer 26 breed. */
export function tekenPistool(plaatje: Phaser.GameObjects.Graphics): Phaser.GameObjects.Graphics {
  plaatje.fillStyle(palet.beton.getal, 1).fillRect(-13, -9, 24, 7).fillRect(-13, -2, 9, 3);
  plaatje.fillStyle(palet.hout.getal, 1).fillRect(-13, 0, 8, 12);
  plaatje.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeRect(-13, -9, 24, 7).strokeRect(-13, 0, 8, 12);
  plaatje.lineStyle(1.5, palet.beton.getal, 1).strokeRect(-4, -1, 5, 5);
  return plaatje;
}

export const vormen: Uiterlijk = {
  grond(scene, breedte, hoogte, vakje) {
    // Gras over de hele kaart: één herhaald plaatje (snel, ook op oude telefoons).
    scene.add.tileSprite(0, 0, breedte, hoogte, grasTextuur(scene)).setOrigin(0).setTileScale(1 / FIJN);
    const g = scene.add.graphics();

    // Kampgrond rond het midden: een onregelmatige plek platgetrapte aarde (de open plek om te bouwen).
    scene.add.image(breedte / 2, hoogte / 2, kampgrondTextuur(scene, vakje * 2.6)).setScale(1 / 2);

    // Rand van de kaart.
    g.lineStyle(6, palet.roest.getal, 0.6).strokeRect(0, 0, breedte, hoogte);
  },

  landschap(scene, land) {
    // Eén tegelkaart (Phaser tekent alleen wat in beeld is): per vakje de tegel die past bij zijn buren.
    const zelfde = (vx: number, vy: number, soort: number) =>
      vx < 0 || vy < 0 || vx >= land.breed || vy >= land.hoog ? soort !== HEUVEL : land.vakSoort(vx, vy) === soort;
    const data: number[][] = [];
    const tegels: [number, number][] = [];
    const nummer = new Map<number, number>();
    for (let vy = 0; vy < land.hoog; vy++) {
      const rij: number[] = [];
      for (let vx = 0; vx < land.breed; vx++) {
        let soort = land.vakSoort(vx, vy);
        if (soort !== RIVIER && soort !== BERG && soort !== HEUVEL) {
          // Gras: de schaduw van een berg erboven of links ervan.
          const schaduw = (land.vakSoort(vx, vy - 1) === BERG ? 1 : 0) | (land.vakSoort(vx - 1, vy) === BERG ? 8 : 0);
          if (schaduw === 0) {
            rij.push(-1);
            continue;
          }
          soort = SCHADUW;
          const sleutelTegel = soort * 256 + schaduw;
          let plek = nummer.get(sleutelTegel);
          if (plek === undefined) {
            plek = tegels.length;
            nummer.set(sleutelTegel, plek);
            tegels.push([soort, schaduw]);
          }
          rij.push(plek);
          continue;
        }
        const z = (dx: number, dy: number) => zelfde(vx + dx, vy + dy, soort);
        const n = z(0, -1);
        const o = z(1, 0);
        const zu = z(0, 1);
        const w = z(-1, 0);
        // Binnenhoeken tellen alleen als beide kanten ernaast dicht zijn (anders is het een gewone buitenhoek).
        const buren =
          (n ? 1 : 0) | (o ? 2 : 0) | (zu ? 4 : 0) | (w ? 8 : 0) |
          (n && o && !z(1, -1) ? 16 : 0) | (zu && o && !z(1, 1) ? 32 : 0) | (zu && w && !z(-1, 1) ? 64 : 0) | (n && w && !z(-1, -1) ? 128 : 0);
        const sleutelTegel = soort * 256 + buren;
        let plek = nummer.get(sleutelTegel);
        if (plek === undefined) {
          plek = tegels.length;
          nummer.set(sleutelTegel, plek);
          tegels.push([soort, buren]);
        }
        rij.push(plek);
      }
      data.push(rij);
    }
    const sleutel = landschapTextuur(scene, tegels);
    const kaart = scene.make.tilemap({ data, tileWidth: TEGEL, tileHeight: TEGEL });
    const set = kaart.addTilesetImage(sleutel, sleutel, TEGEL, TEGEL, TEGEL_RAND, TEGEL_RAND * 2);
    if (!set) return;
    kaart.createLayer(0, set, 0, 0)?.setScale(land.vak / TEGEL);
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

  scheuren(scene, maat, zwaar) {
    // Donkere, hoekige scheuren met een lichte rand (gebroken hout), zoals een kras in een plank. Vaste vorm (geen
    // toeval): elk beschadigd bouwwerk krijgt hetzelfde plaatje, maar gedraaid en geschaald naar zijn maat.
    const sleutel = `vormen-scheuren-${maat}-${zwaar ? 2 : 1}`;
    if (!scene.textures.exists(sleutel)) {
      const doek = scene.textures.createCanvas(sleutel, maat * FIJN, maat * FIJN);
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
        const teken = (kleur: string, dikte: number, dx: number, dy: number) => {
          ctx.strokeStyle = kleur;
          ctx.lineWidth = dikte;
          ctx.lineJoin = 'miter';
          for (const l of lijnen) {
            ctx.beginPath();
            ctx.moveTo(l[0] * maat + dx, l[1] * maat + dy);
            for (let i = 2; i < l.length; i += 2) ctx.lineTo(l[i] * maat + dx, l[i + 1] * maat + dy);
            ctx.stroke();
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

  boom(scene, x, y, kruin, variant) {
    const vorm = Math.min(BOOM_VORMEN - 1, Math.floor(variant * BOOM_VORMEN));
    return scene.add
      .image(x, y, boomTextuur(scene), vorm)
      .setScale((kruin * 2) / (BOOM_MAAT - 10) / FIJN)
      .setRotation(variant * Math.PI * 6);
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

  zombie(scene, kleur: Kleur) {
    // Schaduw, armen naar voren, lijf, hoofd en een wond: één vast plaatje per kleur (snel).
    const g = scene.add
      .image(0, 0, zombieTextuur(scene, kleur))
      .setOrigin(ZOMBIE_MIDDEN / ZOMBIE_MAAT)
      .setScale(1 / FIJN);
    // Licht kort op bij een treffer: de lichtste kleur uit het palet.
    const oplicht = scene.add.circle(0, 0, 13, palet.oudPapier.getal).setAlpha(0).setVisible(false);
    return { beeld: scene.add.container(0, 0, [g, oplicht]), oplicht };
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

  tentPlaatje(scene, breedte, hoogte) {
    const marge = 10;
    return scene.add.image(0, 0, tentTextuur(scene, breedte, hoogte)).setDisplaySize(breedte + marge * 2, hoogte + marge * 2);
  },

  tent(scene, breedte, hoogte): TentBeeld {
    const marge = 10;
    const lijf = scene.add.image(0, 0, tentTextuur(scene, breedte, hoogte)).setDisplaySize(breedte + marge * 2, hoogte + marge * 2);
    // Sinds 0.15.0 is een tent alleen om te slapen: er staan geen blikjes meer voor de ingang (eten gaat in de proviand).
    return { beeld: scene.add.container(0, 0, [lijf]) };
  },

  proviand(scene, soort): ProviandBeeld {
    const { breedte, hoogte } = instellingen.proviand[soort];
    const marge = 6;
    // Het plaatje is iets groter dan het gebouw (schaduw, deksel); het midden van het gebouw ligt op (0, 0).
    const lijf = scene.add.image(0, 0, proviandTextuur(scene, soort)).setDisplaySize(breedte + marge * 2, hoogte + marge * 2);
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

  proviandPlaatje(scene) {
    const { breedte, hoogte } = instellingen.proviand.hut;
    const marge = 6;
    return scene.add.image(0, 0, proviandTextuur(scene, 'hut')).setDisplaySize(breedte + marge * 2, hoogte + marge * 2);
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
    return {
      teken(beeld, nacht, lichten) {
        const x = beeld.x - rand;
        const y = beeld.y - rand;
        const breedte = beeld.width + rand * 2;
        const hoogte = beeld.height + rand * 2;
        dag.setPosition(x, y).setSize(breedte, hoogte).setAlpha(dagGloed * (1 - nacht)).setVisible(nacht < 1);
        if (nacht <= 0) {
          vel.setVisible(false);
          return;
        }
        const b = Math.ceil(breedte / DEEL);
        const h = Math.ceil(hoogte / DEEL);
        if (vel.width < b || vel.height < h) {
          const nieuweB = Math.max(b, vel.width) + 16;
          const nieuweH = Math.max(h, vel.height) + 16;
          vel.destroy();
          vel = maakVel(nieuweB, nieuweH);
        }
        vel.clear();
        vel.fill(palet.nachtzwart.getal, nachtDonker * nacht);
        teWissen.length = 0;
        for (const l of lichten) {
          const r = l.straal / DEEL;
          if (r <= 0) continue;
          const vlek = vlekken[teWissen.length] ?? scene.make.image({ key: VLEK }, false);
          vlekken[teWissen.length] = vlek;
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

    const tekenRand = () => {
      rand.clear();
      if (gekozen) {
        rand.lineStyle(3, palet.kampvuur.getal, 1).strokeRect(-half, -half, maat, maat);
        rand.fillStyle(palet.gloed.getal, 0.35).fillRect(-half, -half, maat, 3);
      } else {
        rand.lineStyle(2, palet.beton.getal, 0.8).strokeRect(-half, -half, maat, maat);
      }
      // Niet gekozen: half doorzichtig; leeg (dicht): nog vager.
      beeld.setAlpha(gekozen ? 1 : leeg ? 0.4 : 0.65);
    };

    const tekenPlaatje = (voorwerp: Voorwerp | null) => {
      plaatje.clear().setAngle(0);
      foto.setVisible(false);
      if (voorwerp === 'mes' || voorwerp === 'bijl') {
        const naam = voorwerp === 'mes' ? 'mes' : 'hakbijl';
        foto.setTexture(icoonTextuur(scene, naam, fotoMaat * vergroting * scherm.scherpte)).setDisplaySize(fotoMaat, fotoMaat).setVisible(true);
      } else if (voorwerp === 'pistool') {
        tekenPistool(plaatje);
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

  overlevende(scene) {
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
    // Het spoor van een zwaai: een vage boog voor de held (bij de bijl groter en voller).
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

    const figuur = scene.add.container(0, 0, [loop, g, oplicht]);
    let gebukt = false;
    const beeld = scene.add.container(x, y, [plas, spoor, mes, bijl, figuur, flits]);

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
          mes.setVisible(false);
          bijl.setVisible(false);
          spoor.setVisible(false);
        }
      },
      inHand(voorwerp) {
        inHandNu = voorwerp;
        loop.setVisible(voorwerp === 'pistool');
        tekenSpoor(voorwerp === 'bijl' ? 40 : 28);
      },
      zwaai(seconden) {
        // Van links naar rechts langs de voorkant, snel en duidelijk.
        // De bijl zwaait trager en zwaarder dan het mes.
        const ding = inHandNu === 'bijl' ? bijl : mes;
        const duur = Math.min(inHandNu === 'bijl' ? 300 : 220, seconden * 1000 * 0.7);
        scene.tweens.killTweensOf([mes, bijl, spoor]);
        mes.setVisible(false);
        bijl.setVisible(false);
        ding.setVisible(true).setRotation(-1.3);
        spoor.setVisible(true).setAlpha(0.9);
        scene.tweens.add({ targets: ding, rotation: 1.2, duration: duur, ease: inHandNu === 'bijl' ? 'Cubic.easeIn' : 'Quad.easeOut', onComplete: () => ding.setVisible(false) });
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
      g.fillCircle(sx, sy, 3.5);
    }
    tekst.setOrigin(0.5).setPosition(0, 0);
    return scene.add.container(0, 0, [g, tekst]);
  },
};
