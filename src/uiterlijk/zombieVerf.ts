// Zombies, geschilderd (sinds 0.37.0, deel E): in de stijl van de gebouwen en het landschap. Gouache: mat, gedempte
// kleuren uit het palet, penseelstreken, een licht onregelmatige donkere omlijning en een zachte schaduw.
//
// Van boven gezien, met het gezicht naar rechts (+x): zo draait het spel hem in zijn looprichting. Elke soort heeft een
// eigen silhouet, zodat je ze in één oogopslag uit elkaar houdt:
// - de loper: zoals altijd (groen, armen naar voren);
// - de renner: mager en bleek, lange dunne armen ver vooruit, flarden kleding die achter hem aan wapperen;
// - de kolos: breed en zwaar, dikke armen met vuisten, een klein hoofd tussen de schouders, een gescheurd vest;
// - de baas: enorm en grauw, botplaten langs zijn rug, klauwen, en twee gloeiende ogen.
// Alles in hetzelfde vak van 38 bij 38 (het midden op 17, 17), keer zijn maat (instellingen.zombieSoorten). Eén plaatje
// per soort, één keer geschilderd en daarna hergebruikt (per beeld kost het niets).

import Phaser from 'phaser';
import { palet, type Kleur } from '../stijl/palet';
import { instellingen } from '../config/instellingen';
import type { ZombieNaam } from '../config/zombies';
import { toeval, ovaal, bibber, vul, binnen, lijn, omlijn, streken, korrel, mix, css, type Doek, type P, type Tint } from './gebouwVerf';

/** Het vak van een zombie (bij maat 1) en waar zijn midden in dat vak ligt. */
export const ZOMBIE_MAAT = 38;
export const ZOMBIE_MIDDEN = 17;
/** Zoveel keer zo fijn geschilderd als in de wereld (scherp op een telefoon). */
export const ZOMBIE_FIJN = 4;

const T = (k: Kleur): Tint => k.getal;
const ZWART = T(palet.nachtzwart);
const PAPIER = T(palet.oudPapier);
const ROEST = T(palet.roest);
const BOT = T(palet.bot);

/** Een strook (een arm) van a naar b, w breed, met afgeronde uiteinden. */
function strook(ax: number, ay: number, bx: number, by: number, w: number): P[] {
  const l = Math.hypot(bx - ax, by - ay) || 1;
  const ux = ((bx - ax) / l) * (w / 2);
  const uy = ((by - ay) / l) * (w / 2);
  const nx = -uy;
  const ny = ux;
  return [
    [ax + nx, ay + ny],
    [bx + nx, by + ny],
    [bx + ux * 0.8 + nx * 0.45, by + uy * 0.8 + ny * 0.45],
    [bx + ux * 0.8 - nx * 0.45, by + uy * 0.8 - ny * 0.45],
    [bx - nx, by - ny],
    [ax - nx, ay - ny],
    [ax - ux * 0.6, ay - uy * 0.6],
  ];
}

/** Een zachte schaduw op de grond (twee lagen, zodat de rand zacht is). */
function schaduw(d: Doek, x: number, y: number, rx: number, ry: number): void {
  vul(d, ovaal(x, y, rx + 0.8, ry + 0.8, 20), css(ZWART, 0.2));
  vul(d, ovaal(x, y, rx - 0.6, ry - 0.6, 20), css(ZWART, 0.26));
}

/**
 * Een stuk huid (of stof): de kleur, licht van linksboven en schaduw rechtsonder (zacht, binnen de vorm), penseelstreken,
 * korrel en de donkere omlijning.
 */
function huid(d: Doek, pts: P[], kleur: Tint, dikte: number, streekLengte = 3.5): void {
  const vorm = bibber(d, pts, 0.35);
  vul(d, vorm, css(kleur));
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of vorm) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const r = Math.max(x1 - x0, y1 - y0) / 2;
  binnen(d, vorm, () => {
    const c = d.ctx;
    const licht = c.createRadialGradient(cx - r * 0.45, cy - r * 0.45, 0, cx - r * 0.45, cy - r * 0.45, r * 1.1);
    licht.addColorStop(0, css(mix(kleur, PAPIER, 0.4), 0.55));
    licht.addColorStop(1, css(mix(kleur, PAPIER, 0.4), 0));
    c.fillStyle = licht;
    c.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
    const donker = c.createRadialGradient(cx + r * 0.7, cy + r * 0.7, 0, cx + r * 0.7, cy + r * 0.7, r * 1.2);
    donker.addColorStop(0, css(ZWART, 0.4));
    donker.addColorStop(1, css(ZWART, 0));
    c.fillStyle = donker;
    c.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  });
  streken(d, vorm, kleur, Math.max(3, Math.round(r * 1.6)), streekLengte);
  korrel(d, vorm, Math.round(r * r * 0.8));
  omlijn(d, vorm, dikte);
}

/** Een wond: een donkerrode vlek met een nog donkerder rand. */
function wond(d: Doek, x: number, y: number, rx: number, ry: number): void {
  const vorm = bibber(d, ovaal(x, y, rx, ry, 10), 0.3);
  vul(d, vorm, css(mix(ROEST, ZWART, 0.15), 0.92));
  vul(d, bibber(d, ovaal(x + rx * 0.2, y + ry * 0.2, rx * 0.5, ry * 0.5, 8), 0.2), css(mix(ROEST, ZWART, 0.5), 0.8));
}

/** Een flard stof die achter hem aan wappert (een open, golvende lijn). */
function flard(d: Doek, pts: P[], kleur: Tint, dikte: number): void {
  lijn(d, pts, dikte + 0.9, css(ZWART, 0.55));
  lijn(d, pts, dikte, css(kleur));
}

// ---------------------------------------------------------------- de soorten

function loper(d: Doek, dikte: number): void {
  const vel = T(palet.zombiegroen);
  const hoofd = T(palet.mosgrauw);
  schaduw(d, 3, 3, 12.5, 12.5);
  // Armen naar voren gestoken, met donkere handen.
  for (const y of [-7.5, 7.5]) {
    huid(d, strook(3, y, 16, y + (y < 0 ? 0.6 : -0.6), 5), vel, dikte * 0.75, 2.5);
    vul(d, bibber(d, ovaal(16.6, y + (y < 0 ? 0.6 : -0.6), 2.2, 2.4, 9), 0.2), css(mix(vel, ZWART, 0.35)));
  }
  huid(d, ovaal(0, 0, 12, 12, 22), vel, dikte);
  // Een gescheurd hemd over zijn rug, in vaal grijs.
  const hemd: P[] = [
    [-11.5, -4],
    [-6, -10.5],
    [-2.5, -8],
    [-4.5, -2],
    [-2, 3.5],
    [-5.5, 10.5],
    [-11.5, 4.5],
  ];
  const rug = ovaal(0, 0, 12, 12, 22);
  binnen(d, rug, () => {
    vul(d, bibber(d, hemd, 0.5), css(mix(T(palet.beton), vel, 0.25), 0.75));
    streken(d, hemd, T(palet.beton), 5, 3);
  });
  wond(d, -6, 5.5, 2.6, 2.2);
  // Het hoofd (van boven gezien), met een paar plukken haar.
  huid(d, ovaal(2.5, 0, 5.5, 5.5, 16), hoofd, dikte * 0.8, 2);
  for (const y of [-2.5, 0, 2.2]) lijn(d, [[1, y], [-2.5, y * 1.3]], 0.7, css(mix(hoofd, ZWART, 0.5), 0.8));
}

function renner(d: Doek, dikte: number): void {
  const vel = mix(BOT, T(palet.zombiegroen), 0.3);
  const hoofd = mix(vel, ZWART, 0.35);
  const stof = mix(PAPIER, T(palet.aarde), 0.35);
  schaduw(d, 3, 3, 9.5, 10.5);
  // Flarden kleding die achter hem aan wapperen (hij rent).
  flard(d, [[-6, -5.5], [-9.5, -7.5], [-13.5, -6.2]], stof, 1.8);
  flard(d, [[-7.5, 0.5], [-11, 1.8], [-15, 0.6]], stof, 1.6);
  flard(d, [[-6, 6], [-9.5, 8.3], [-13, 7.4]], stof, 1.8);
  // Lange, dunne armen ver vooruit, met klauwende vingers.
  for (const y of [-6.5, 6.5]) {
    const eind = y < 0 ? -4.6 : 4.6;
    huid(d, strook(2, y, 19.5, eind, 3.4), vel, dikte * 0.65, 2);
    for (const v of [-1.1, 0, 1.1]) lijn(d, [[19.5, eind + v], [21, eind + v * 1.5]], 0.6, css(mix(vel, ZWART, 0.55)));
  }
  huid(d, ovaal(-1, 0, 8.5, 9.8, 20), vel, dikte);
  // Ribben door de dunne huid.
  for (const x of [-4.5, -1.5, 1.5]) lijn(d, [[x, -5.5], [x - 0.6, 0], [x, 5.5]], 0.7, css(mix(vel, ZWART, 0.5), 0.55));
  wond(d, -3, -6, 1.8, 1.5);
  // Het hoofd naar voren, met lang, sliertig haar naar achteren.
  huid(d, ovaal(5, 0, 4.6, 4.4, 14), hoofd, dikte * 0.75, 1.8);
  for (const y of [-2.6, -1, 0.8, 2.4]) lijn(d, [[3.5, y], [-1, y * 1.5], [-4, y * 1.8]], 0.65, css(mix(hoofd, ZWART, 0.55), 0.85));
}

function kolos(d: Doek, dikte: number): void {
  const vel = mix(T(palet.aarde), T(palet.zombiegroen), 0.3);
  const hoofd = mix(vel, ZWART, 0.4);
  schaduw(d, 3, 3, 12, 15.5);
  // Dikke armen met grote vuisten.
  for (const y of [-11, 11]) {
    const eind = y < 0 ? -11.4 : 11.4;
    huid(d, strook(2, y, 13, eind, 6.5), vel, dikte * 0.85, 3);
    huid(d, ovaal(15, eind, 4, 4, 14), mix(vel, ZWART, 0.15), dikte * 0.8, 2);
  }
  const lijf = ovaal(-1, 0, 10.5, 13.5, 24);
  huid(d, lijf, vel, dikte);
  // Een gescheurd vest over zijn rug, met grove steken.
  const vest: P[] = [
    [-12, -12],
    [-3.5, -12],
    [-2.5, -6],
    [-4.5, 0],
    [-2.5, 6],
    [-3.5, 12],
    [-12, 12],
  ];
  binnen(d, lijf, () => {
    vul(d, bibber(d, vest, 0.6), css(mix(T(palet.beton), ZWART, 0.25), 0.85));
    streken(d, vest, T(palet.beton), 6, 3.5);
  });
  for (const y of [-7, -2, 3, 8]) lijn(d, [[-4.6, y - 1], [-3.2, y + 1]], 0.6, css(PAPIER, 0.5));
  // Brede schouders (hoger dan de rug, dus lichter), een litteken, en een klein hoofd ertussen.
  huid(d, ovaal(0.5, -9.5, 5.8, 5, 16), mix(vel, PAPIER, 0.08), dikte * 0.85, 2.5);
  huid(d, ovaal(0.5, 9.5, 5.8, 5, 16), mix(vel, PAPIER, 0.08), dikte * 0.85, 2.5);
  lijn(d, [[-1.5, -12], [2.5, -7.5]], 0.8, css(mix(ROEST, ZWART, 0.3), 0.9));
  wond(d, -7.5, 4, 2.4, 2);
  huid(d, ovaal(4.5, 0, 5, 5, 16), hoofd, dikte * 0.8, 2);
}

function baas(d: Doek, dikte: number): void {
  const vel = mix(T(palet.beton), T(palet.zombiegroen), 0.18);
  const hoofd = mix(vel, ZWART, 0.45);
  schaduw(d, 3, 3, 12.5, 15.5);
  // Enorme armen met benen klauwen.
  for (const y of [-12, 12]) {
    const eind = y < 0 ? -13 : 13;
    huid(d, strook(2, y, 15, eind, 6.6), vel, dikte * 0.85, 3);
    for (const v of [-2, 0, 2]) {
      const klauw: P[] = [
        [16.5, eind + v - 0.8],
        [20.5, eind + v * 1.3],
        [16.5, eind + v + 0.8],
      ];
      vul(d, klauw, css(BOT));
      omlijn(d, klauw, dikte * 0.45);
    }
  }
  const lijf = ovaal(-1, 0, 11.5, 14, 26);
  huid(d, lijf, vel, dikte);
  // Blootliggende ribben aan één kant en een paar diepe wonden.
  for (const x of [-2, 1, 4]) lijn(d, [[x, 4.5], [x - 1, 8.5], [x, 11.5]], 0.9, css(mix(BOT, PAPIER, 0.2), 0.8));
  wond(d, -5, 7, 2.8, 2.3);
  wond(d, 2, -8.5, 2.2, 1.8);
  // Botplaten langs zijn ruggengraat (wijzen naar achteren).
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 3;
    const y = i % 2 === 0 ? -1.6 : 1.6;
    const plaat: P[] = [
      [x + 2, y - 2.2],
      [x - 2.8, y],
      [x + 2, y + 2.2],
    ];
    vul(d, plaat, css(mix(BOT, PAPIER, 0.1)));
    lijn(d, [[x + 1.5, y - 1], [x - 1.2, y]], 0.5, css(ZWART, 0.4));
    omlijn(d, plaat, dikte * 0.5);
  }
  // Het hoofd, met twee gloeiende ogen.
  huid(d, ovaal(5.5, 0, 5, 5.4, 16), hoofd, dikte * 0.8, 2);
  for (const y of [-1.9, 1.9]) {
    vul(d, ovaal(8.6, y, 1.6, 1.6, 10), css(T(palet.gloed), 0.25));
    vul(d, ovaal(8.6, y, 0.85, 0.85, 8), css(T(palet.gloed)));
  }
}

const SCHILDERS: Record<ZombieNaam, (d: Doek, dikte: number) => void> = { loper, renner, kolos, baas };
const ZAAD: Record<ZombieNaam, number> = { loper: 11, renner: 23, kolos: 37, baas: 53 };

/** Het plaatje van een soort (één keer geschilderd). Het midden van de zombie ligt op ZOMBIE_MIDDEN keer zijn maat. */
export function zombieTextuur(scene: Phaser.Scene, soort: ZombieNaam): string {
  const sleutel = `zombie-${soort}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const maat = instellingen.zombieSoorten[soort].maat;
  const zijde = Math.ceil(ZOMBIE_MAAT * maat * ZOMBIE_FIJN);
  const doek = scene.textures.createCanvas(sleutel, zijde, zijde);
  const ctx = doek?.getContext();
  if (!doek || !ctx) return sleutel;
  ctx.scale(ZOMBIE_FIJN * maat, ZOMBIE_FIJN * maat);
  ctx.translate(ZOMBIE_MIDDEN, ZOMBIE_MIDDEN);
  const d: Doek = { ctx, L: [-0.42, -0.42, 0.8], r: toeval(ZAAD[soort]) };
  // De omlijning blijft ongeveer even dik in de wereld (een grote zombie wordt anders erg zwaar omlijnd).
  SCHILDERS[soort](d, 1.6 / Math.sqrt(maat));
  doek.refresh();
  doek.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return sleutel;
}
