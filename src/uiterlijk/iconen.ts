// De icoontjes (sinds 0.15.1): kant-en-klare plaatjes van de eigenaar, in public/iconen/ (PNG met een doorzichtige
// achtergrond). Ze komen uit _iconen/ (256 x 256) en zijn alleen netjes verkleind: 128 x 128, de knoppen 160 x 160,
// mes en hakbijl 256 x 256 (die staan bij een vondst groot in beeld). Niet hertekend of aangepast.
// Sinds 0.21.0 nieuwe versies van tent, opslag, proviand, poort en uitkijktoren (de oude staan in _iconen/oud), en
// nieuw: houthakkershut, werkplaats, barak, verzamelpost en omroepmast.
// - Zuinig: alleen de plaatjes die het spel nu gebruikt worden geladen (`GELADEN`), één keer, bij het opstarten.
//   De rest staat klaar voor later (`LATER`).
// - Scherp: elk plaatje wordt één keer per maat verkleind (stap voor stap halveren, dan de laatste stap met de
//   beste kwaliteit) en als eigen plaatje bewaard. Zo wordt het op elke maat scherp en zonder kartelranden, en
//   hoeft Phaser het niet elk beeld te verkleinen.
// - Daarnaast: het vakje achter een voorraad (ook één keer per maat getekend).

import Phaser from 'phaser';
import { palet, doorzichtig, type Kleur } from '../stijl/palet';
import { scherm } from '../scherm';

/** Zoveel keer fijner tekenen we de vakjes (scherp op telefoons met veel beeldpunten). */
const FIJN = 6;
/** Elk icoon bovenin is zo groot (in beeldpunten van de HUD). */
export const ICOON_MAAT = 24;

/** De voorraden (de vakjes bovenin; steen komt later). */
export type IcoonSoort = 'kogels' | 'eten' | 'hout' | 'munten' | 'lappen' | 'steen';

/** Alle plaatjes die het spel nu gebruikt; deze worden bij het opstarten geladen. */
export const GELADEN = [
  'kogels', 'eten', 'hout', 'munten', 'lappen',
  // Sinds 0.26.0: steen (in de tweede rij vakjes).
  'steen',
  'tent', 'opslag', 'proviand', 'muur', 'wapenkamer', 'poort', 'fakkel',
  // Sinds 0.33.0: de houten hut (bouwbord en tekening).
  'hut',
  // Sinds 0.21.0: de taakgebouwen op het bouwbord.
  'houthakkershut', 'werkplaats', 'barak', 'verzamelpost',
  'mes', 'hakbijl',
  'knop-pauze',
  // Sinds 0.29.0: de torens op het bouwbord.
  'muurtoren', 'uitkijktoren',
  // Sinds 0.30.0: de lantaarn (vondst, vakje en verzamelmenu).
  'lantaarn',
  // Sinds 0.31.0: de radio (vondst, wapenkamer, uitkijktoren en verzamelmenu).
  'radio',
  // Sinds 0.32.0: de omroepmast (bouwbord) en schroot (tweede rij vakjes).
  'omroepmast', 'schroot',
  // Sinds 0.35.0: de verkenner (een kompas; bord Verkenners en het bordje van een overlevende).
  'taak-verkennen',
  // Sinds 0.36.0: de verrekijker voor de commandeur.
  'taak-bewaken',
  // Sinds 0.41.0 (deel B): hamer, schep en hardloopschoenen (de laarzen) als voorwerp.
  'hamer', 'schep', 'laarzen',
  // Sinds 0.49.0 (deel I): het houweel voor de steengroeve.
  'houweel',
] as const;

/** Klaar voor later: ze staan in public/iconen/, maar worden nog niet geladen. */
export const LATER = [
  // Sinds 0.18.0 niet meer op de knoppen (alleen tekst): knop-held, knop-geluid, knop-muziek, knop-level.
  'knop-held', 'knop-geluid', 'knop-muziek', 'knop-level',
  'taak-fakkels', 'taak-hakken', 'taak-looten',
  'kogelriem', 'jas', 'helm', 'verband',
] as const;

export type IcoonNaam = (typeof GELADEN)[number] | (typeof LATER)[number];

const bron = (naam: IcoonNaam): string => `bron-icoon-${naam}`;

/** Laadt de plaatjes die het spel nu gebruikt (in `preload` van de eerste scène). */
export function laadIconen(scene: Phaser.Scene): void {
  for (const naam of GELADEN) scene.load.image(bron(naam), `${import.meta.env.BASE_URL}iconen/${naam}.png`);
}

/**
 * Het plaatje van een icoon, `beeldpunten` groot in echte schermpixels (één keer per maat gemaakt).
 * Ontbreekt het bestand, dan een leeg plaatje (het spel speelt gewoon door).
 */
export function icoonTextuur(scene: Phaser.Scene, naam: IcoonNaam, beeldpunten: number): string {
  const px = Math.max(4, Math.round(beeldpunten));
  const sleutel = `icoon-${naam}-${px}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const doek = scene.textures.createCanvas(sleutel, px, px);
  if (!doek) return sleutel;
  if (scene.textures.exists(bron(naam))) {
    let beeld = scene.textures.get(bron(naam)).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    let maat = beeld.width;
    // Halveren tot vlak boven de doelmaat: elke stap middelt netjes 2 x 2 pixels (geen kartels, geen flikkerende randjes).
    // Tussenplaatjes meteen weer vrijgeven (sinds 0.32.1): Safari op de iPhone ruimt een doek anders pas laat op.
    const vrij = (tussen: HTMLCanvasElement) => {
      tussen.width = 0;
      tussen.height = 0;
    };
    let tussen: HTMLCanvasElement | null = null;
    while (maat / 2 >= px) {
      const half = document.createElement('canvas');
      half.width = half.height = Math.round(maat / 2);
      const c = half.getContext('2d');
      if (!c) {
        vrij(half);
        break;
      }
      c.imageSmoothingQuality = 'high';
      c.drawImage(beeld, 0, 0, half.width, half.height);
      if (tussen) vrij(tussen);
      tussen = half;
      beeld = half;
      maat = half.width;
    }
    const ctx = doek.getContext();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(beeld, 0, 0, px, px);
    if (tussen) vrij(tussen);
  }
  doek.refresh();
  return sleutel;
}

/** Een icoon als beeld, `maat` groot in beeldpunten van de HUD (`vergroting`: hoeveel groter het nog wordt getoond). */
export function icoon(scene: Phaser.Scene, naam: IcoonNaam, maat: number = ICOON_MAAT, vergroting = 1): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, icoonTextuur(scene, naam, maat * vergroting * scherm.scherpte)).setDisplaySize(maat, maat);
}

/** Het vakje achter een voorraad: donker, doorschijnend, met een houten randje (één keer per maat gemaakt). */
export function vakjeTextuur(scene: Phaser.Scene, breedte: number, hoogte: number): string {
  const w = Math.round(breedte);
  const sleutel = `vakje-${w}x${hoogte}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  const doek = scene.textures.createCanvas(sleutel, w * FIJN, hoogte * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  ctx.beginPath();
  ctx.roundRect(0.75, 0.75, w - 1.5, hoogte - 1.5, 5);
  ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.55);
  ctx.fill();
  ctx.strokeStyle = doorzichtig(palet.hout, 0.9);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  doek.refresh();
  return sleutel;
}

/** Een vlak met ronde hoeken (een cirkel: hoek = de halve breedte), in beeldpunten van de HUD. */
export interface RondVlak {
  x: number;
  y: number;
  b: number;
  h: number;
  hoek: number;
  vul?: { kleur: Kleur; alpha: number };
  rand?: { kleur: Kleur; alpha: number; dikte: number };
}

/** Een pad met ronde hoeken (met arcTo: werkt ook in oude browsers). */
function rondPad(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, h: number, hoek: number): void {
  const r = Math.max(0, Math.min(hoek, b / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + b, y, x + b, y + h, r);
  ctx.arcTo(x + b, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + b, y, r);
  ctx.closePath();
}

let tijdelijkTeller = 0;

/**
 * Vlakken met ronde hoeken (en cirkels) als één vast plaatje (sinds 0.52.0, zuinig). Een Graphics met ronde hoeken of
 * cirkels rekent Phaser elk beeld opnieuw uit: honderd punten per hoek, en dan nog driehoeken zoeken. Eén zo'n knopje
 * kostte 0,17 ms per beeld; een plaatje kost bijna niets. Het plaatje ligt precies waar de vlakken liggen (de randen
 * steken half buiten het vlak uit, zoals bij een Graphics). Scherp op echte schermpixels.
 * - `sleutel`: één plaatje per sleutel (hergebruikt). Zonder sleutel (null): een tijdelijk plaatje, dat weer verdwijnt
 *   als het beeld verdwijnt (voor bordjes met steeds een andere maat).
 * - `maxScherp`: hooguit zo scherp (grote bordjes: een vlak met een randje is op 2 keer al scherp genoeg, en het scheelt
 *   geheugen).
 */
export function rondPlaatje(scene: Phaser.Scene, sleutel: string | null, vlakken: readonly RondVlak[], maxScherp = 3): Phaser.GameObjects.Image {
  let links = Infinity;
  let boven = Infinity;
  let rechts = -Infinity;
  let onder = -Infinity;
  for (const v of vlakken) {
    const uit = (v.rand ? v.rand.dikte / 2 : 0) + 1;
    links = Math.min(links, v.x - uit);
    boven = Math.min(boven, v.y - uit);
    rechts = Math.max(rechts, v.x + v.b + uit);
    onder = Math.max(onder, v.y + v.h + uit);
  }
  const scherp = Math.min(maxScherp, Math.max(2, Math.ceil(scherm.scherpte)));
  const naam = sleutel ? `rond-${sleutel}-${scherp}` : `rond-tijdelijk-${++tijdelijkTeller}`;
  if (!scene.textures.exists(naam)) {
    const doek = scene.textures.createCanvas(naam, Math.ceil((rechts - links) * scherp), Math.ceil((onder - boven) * scherp));
    const ctx = doek?.getContext();
    if (doek && ctx) {
      ctx.scale(scherp, scherp);
      ctx.translate(-links, -boven);
      for (const v of vlakken) {
        rondPad(ctx, v.x, v.y, v.b, v.h, v.hoek);
        if (v.vul) {
          ctx.fillStyle = doorzichtig(v.vul.kleur, v.vul.alpha);
          ctx.fill();
        }
        if (v.rand) {
          ctx.strokeStyle = doorzichtig(v.rand.kleur, v.rand.alpha);
          ctx.lineWidth = v.rand.dikte;
          ctx.stroke();
        }
      }
      doek.refresh();
    }
  }
  const beeld = scene.add.image(links, boven, naam).setOrigin(0).setScale(1 / scherp);
  if (!sleutel) beeld.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(naam));
  return beeld;
}

/**
 * Een grote cirkel (vlak met rand) als plaatje, midden op (x, y): één keer getekend (sinds 0.55.0, het zicht van een
 * uitkijktoren). Alleen een kwart wordt getekend, op `maat` x `maat` beeldpunten, en vier keer gespiegeld getoond: zo is de
 * rand twee keer zo scherp voor hetzelfde geheugen. Bij het weghalen van de cirkel gaat het plaatje mee.
 */
export function cirkelPlaatje(scene: Phaser.Scene, x: number, y: number, straal: number, vul: { kleur: Kleur; alpha: number }, rand: { kleur: Kleur; alpha: number; dikte: number }, maat: number): Phaser.GameObjects.Container {
  const breed = straal + rand.dikte / 2 + 1;
  const naam = `rond-tijdelijk-${++tijdelijkTeller}`;
  const doek = scene.textures.createCanvas(naam, maat, maat);
  const ctx = doek?.getContext();
  if (doek && ctx) {
    ctx.scale(maat / breed, maat / breed);
    ctx.beginPath();
    ctx.arc(0, 0, straal, 0, Math.PI * 2);
    ctx.fillStyle = doorzichtig(vul.kleur, vul.alpha);
    ctx.fill();
    ctx.strokeStyle = doorzichtig(rand.kleur, rand.alpha);
    ctx.lineWidth = rand.dikte;
    ctx.stroke();
    doek.refresh();
  }
  const kwart = (links: boolean, boven: boolean) =>
    scene.add
      .image(links ? -breed : 0, boven ? -breed : 0, naam)
      .setOrigin(0)
      .setDisplaySize(breed, breed)
      .setFlip(links, boven);
  const cirkel = scene.add.container(x, y, [kwart(false, false), kwart(true, false), kwart(false, true), kwart(true, true)]);
  cirkel.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(naam));
  return cirkel;
}
