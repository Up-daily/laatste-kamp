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
import { palet, doorzichtig } from '../stijl/palet';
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
