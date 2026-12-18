// De iconen van de voorraden bovenin, en de vakjes eromheen (sinds 0.14.0).
// - Eén stijl: een dikke donkere rand, licht van linksboven (een lichte glans), een zachte schaduw rechtsonder, en
//   alleen kleuren uit het palet. Klein en in één oogopslag herkenbaar.
// - Zuinig: elk icoon en elk vakje wordt één keer getekend en als plaatje bewaard. (Tot 0.13.2 werden ze met
//   Phaser-Graphics getekend; die worden elk beeld opnieuw opgebouwd uit vormen, en dat kostte samen ongeveer
//   1,6 ms per beeld, meer dan de hele spelwereld.)
// - De kogels zien er hetzelfde uit als eerst (op verzoek), maar zijn nu ook een plaatje.

import Phaser from 'phaser';
import { palet, doorzichtig } from '../stijl/palet';

/** Zoveel keer fijner tekenen we de plaatjes (scherp op telefoons met veel beeldpunten). */
const FIJN = 4;
/** Elk icoon is zo groot (in beeldpunten van de HUD). */
export const ICOON_MAAT = 24;
/** De dikke rand van alle iconen. */
const RAND = 1.6;

export type IcoonSoort = 'kogels' | 'eten' | 'hout' | 'munten' | 'lappen';

type Tekenaar = (ctx: CanvasRenderingContext2D) => void;

const SCHADUW = doorzichtig(palet.nachtzwart, 0.5);
const LIJN = palet.nachtzwart.hex;
const GLANS = doorzichtig(palet.wit, 0.4);

function pad(ctx: CanvasRenderingContext2D, vorm: () => void, vul: string, schaduw = true): void {
  if (schaduw) {
    ctx.save();
    ctx.translate(1.1, 1.3);
    vorm();
    ctx.fillStyle = SCHADUW;
    ctx.fill();
    ctx.restore();
  }
  vorm();
  ctx.fillStyle = vul;
  ctx.fill();
}

function rand(ctx: CanvasRenderingContext2D, vorm: () => void, dikte = RAND): void {
  vorm();
  ctx.strokeStyle = LIJN;
  ctx.lineWidth = dikte;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Een munt van opzij (een plat schijfje), `y` is het midden van de bovenkant. */
function munt(ctx: CanvasRenderingContext2D, x: number, y: number, schaduw: boolean): void {
  const rx = 6;
  const ry = 2.3;
  const dik = 2.2;
  const zijkant = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - rx, y);
    ctx.lineTo(x - rx, y + dik);
    ctx.ellipse(x, y + dik, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + rx, y);
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI, false);
    ctx.closePath();
  };
  pad(ctx, zijkant, palet.kampvuur.hex, schaduw);
  rand(ctx, zijkant);
  const boven = (): void => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  };
  pad(ctx, boven, palet.gloed.hex, false);
  rand(ctx, boven);
}

const tekenaars: Record<Exclude<IcoonSoort, 'kogels'>, Tekenaar> = {
  /** Twee stapeltjes munten: een hoog en een laag, met de bovenste munt plat zichtbaar. */
  munten(ctx) {
    for (let i = 0; i < 4; i++) munt(ctx, 8, 18 - i * 3.4, i === 0);
    for (let i = 0; i < 2; i++) munt(ctx, 16.5, 18.5 - i * 3.4, i === 0);
    // Glans op de bovenste munten (licht van linksboven) en een slag op de bovenste.
    ctx.strokeStyle = GLANS;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(8, 7.8, 3.4, 1.1, 0, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(16.5, 15.1, 3.4, 1.1, 0, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  },

  /** Een blikje, schuin van boven gezien: metalen deksel met een rand, rood etiket met een lichte streep. */
  eten(ctx) {
    blik(ctx, 12, 6.5, 6.8, 12.5);
  },

  /**
   * Een stapeltje opgevouwen stof, van opzij: drie lagen met ronde vouwranden (zoals opgevouwen was), de bovenste
   * met een roestrode streep, en een losse slip die eronder uit hangt.
   */
  lappen(ctx) {
    // De slip: een golvend randje stof rechtsonder.
    const slip = (): void => {
      ctx.beginPath();
      ctx.moveTo(15, 18);
      ctx.quadraticCurveTo(19, 19, 18, 21.5);
      ctx.quadraticCurveTo(20.5, 21, 21.5, 22);
      ctx.lineTo(19.5, 17);
      ctx.closePath();
    };
    pad(ctx, slip, palet.bot.hex);
    rand(ctx, slip, 1.2);
    const lagen: [number, string][] = [
      [16.5, palet.bot.hex],
      [12, palet.oudPapier.hex],
      [7.5, palet.oudPapier.hex],
    ];
    lagen.forEach(([y, kleur], i) => {
      const x = 3 + (i % 2) * 1;
      const laag = (): void => {
        ctx.beginPath();
        ctx.roundRect(x, y, 17, 5, 2.5);
      };
      pad(ctx, laag, kleur, i === 0);
      if (i === 2) {
        ctx.save();
        laag();
        ctx.clip();
        ctx.fillStyle = palet.roest.hex;
        ctx.fillRect(x + 9, y, 3.2, 5);
        ctx.restore();
      }
      rand(ctx, laag);
      // De vouw: een zachte lijn langs de voorkant.
      ctx.strokeStyle = doorzichtig(palet.aarde, 0.7);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 2.5, y + 3.3);
      ctx.lineTo(x + 14.5, y + 3.3);
      ctx.stroke();
    });
    // Glans op de bovenste laag.
    ctx.strokeStyle = GLANS;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6.5, 8.6);
    ctx.lineTo(11, 8.6);
    ctx.stroke();
  },

  /** Drie stammen op een stapel, van de zaagkant: schors, licht hout met jaarringen, glans linksboven. */
  hout(ctx) {
    const stammen: [number, number][] = [
      [6.8, 16.2],
      [17.2, 16.2],
      [12, 7.6],
    ];
    const straal = 5.4;
    for (const [x, y] of stammen) {
      const schors = (): void => {
        ctx.beginPath();
        ctx.arc(x, y, straal, 0, Math.PI * 2);
      };
      pad(ctx, schors, palet.aarde.hex);
      // De zaagkant: licht hout.
      ctx.beginPath();
      ctx.arc(x, y, straal - 1.5, 0, Math.PI * 2);
      ctx.fillStyle = palet.hout.hex;
      ctx.fill();
      ctx.fillStyle = doorzichtig(palet.gloed, 0.38);
      ctx.fill();
      // Jaarringen en het hart.
      ctx.strokeStyle = doorzichtig(palet.hout, 0.85);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palet.hout.hex;
      ctx.beginPath();
      ctx.arc(x, y, 0.9, 0, Math.PI * 2);
      ctx.fill();
      rand(ctx, schors);
      // Glans linksboven op de schors.
      ctx.strokeStyle = GLANS;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, straal - 0.9, Math.PI * 1.05, Math.PI * 1.45);
      ctx.stroke();
    }
  },
};

/**
 * Een blikje eten, schuin van boven gezien (ook gebruikt bij de tent). `x` is het midden, `boven` de hoogte van het
 * deksel, `half` de halve breedte en `hoog` de hoogte van het blik.
 */
function blik(ctx: CanvasRenderingContext2D, x: number, boven: number, half: number, hoog: number): void {
  const ry = half * 0.5;
  const onder = boven + hoog;
  const lijf = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - half, boven);
    ctx.lineTo(x - half, onder);
    ctx.ellipse(x, onder, half, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + half, boven);
    ctx.closePath();
  };
  pad(ctx, lijf, palet.beton.hex);
  // Het etiket, met een lichte streep, en glans aan de linkerkant.
  ctx.save();
  lijf();
  ctx.clip();
  ctx.fillStyle = palet.roest.hex;
  ctx.fillRect(x - half, boven + hoog * 0.28, half * 2, hoog * 0.55);
  ctx.fillStyle = palet.oudPapier.hex;
  ctx.fillRect(x - half, boven + hoog * 0.5, half * 2, hoog * 0.12);
  ctx.fillStyle = GLANS;
  ctx.fillRect(x - half + 1.2, boven, 1.4, hoog + ry);
  ctx.restore();
  rand(ctx, lijf);
  // Het deksel: licht metaal met een rand erin.
  const deksel = (): void => {
    ctx.beginPath();
    ctx.ellipse(x, boven, half, ry, 0, 0, Math.PI * 2);
  };
  pad(ctx, deksel, palet.oudPapier.hex, false);
  rand(ctx, deksel, 1.2);
  ctx.strokeStyle = palet.bot.hex;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(x, boven, half - 1.6, ry - 0.8, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** De kogels: precies zoals ze waren (drie koperen hulzen met een donkere punt), nu als plaatje. */
function kogelTextuur(scene: Phaser.Scene, sleutel: string): void {
  const g = scene.make.graphics({}, false);
  const s = FIJN;
  const m = ICOON_MAAT / 2;
  for (const x of [-7, 0, 7]) {
    const X = (v: number): number => (m + v) * s;
    const Y = (v: number): number => (m + v) * s;
    g.fillStyle(palet.nachtzwart.getal, 0.5).fillRect(X(x - 2), Y(-7), 6 * s, 17 * s);
    g.fillStyle(palet.gloed.getal, 1).fillRect(X(x - 3), Y(-4), 6 * s, 13 * s);
    g.fillStyle(palet.beton.getal, 1).fillTriangle(X(x - 3), Y(-4), X(x + 3), Y(-4), X(x), Y(-11));
    g.lineStyle(1 * s, palet.kampvuur.getal, 1).strokeRect(X(x - 3), Y(-4), 6 * s, 13 * s);
  }
  g.generateTexture(sleutel, ICOON_MAAT * s, ICOON_MAAT * s);
  g.destroy();
}

/** Het plaatje van een icoon (één keer gemaakt). */
export function icoonTextuur(scene: Phaser.Scene, soort: IcoonSoort): string {
  const sleutel = `icoon-${soort}`;
  if (scene.textures.exists(sleutel)) return sleutel;
  if (soort === 'kogels') {
    kogelTextuur(scene, sleutel);
    return sleutel;
  }
  const doek = scene.textures.createCanvas(sleutel, ICOON_MAAT * FIJN, ICOON_MAAT * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  tekenaars[soort](ctx);
  doek.refresh();
  return sleutel;
}

/** Een icoon als beeld, `ICOON_MAAT` groot, met het midden op 0,0. */
export function icoon(scene: Phaser.Scene, soort: IcoonSoort): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, icoonTextuur(scene, soort)).setScale(1 / FIJN);
}

/** Het blikje bij de tent: hetzelfde blikje als het icoon, iets smaller van vorm (sinds 0.14.0). */
export function tentBlikjeTextuur(scene: Phaser.Scene): string {
  const sleutel = 'icoon-blikje-tent';
  if (scene.textures.exists(sleutel)) return sleutel;
  const b = 16;
  const h = 20;
  const doek = scene.textures.createCanvas(sleutel, b * FIJN, h * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  blik(ctx, 7.5, 4, 5.5, 12.5);
  doek.refresh();
  return sleutel;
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
