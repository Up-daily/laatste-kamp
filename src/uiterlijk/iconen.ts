// De iconen van de voorraden bovenin, en de vakjes eromheen (sinds 0.14.0; opnieuw getekend in 0.15.0).
// - Eén stijl, geschilderd en grauw: geen dikke zwarte rand, maar vlakken die met doorschijnende lagen worden
//   opgebouwd (licht van linksboven, schaduw rechtsonder), met korte penseelstreken erover en een zachte schaduw op
//   de grond. Alle kleuren komen uit het palet (tussentinten zijn mengsels van paletkleuren, zie `meng`).
// - Een smalle, donkere omtrek (half doorzichtig) houdt ze op klein formaat in één oogopslag herkenbaar.
// - Zuinig: elk icoon en elk vakje wordt één keer getekend en als plaatje bewaard. (Tot 0.13.2 werden ze met
//   Phaser-Graphics getekend; die worden elk beeld opnieuw opgebouwd uit vormen, en dat kostte samen ongeveer
//   1,6 ms per beeld.)
// - De kogels zien er hetzelfde uit als eerst (op verzoek), maar zijn ook een plaatje.
// - Steen is er alvast (voor later), maar staat nog niet in de rij bovenin.

import Phaser from 'phaser';
import { palet, doorzichtig, meng, mengKleur, type Kleur } from '../stijl/palet';

/** Zoveel keer fijner tekenen we de plaatjes (scherp op telefoons met veel beeldpunten). */
const FIJN = 6;
/** Elk icoon is zo groot (in beeldpunten van de HUD). */
export const ICOON_MAAT = 24;

export type IcoonSoort = 'kogels' | 'eten' | 'hout' | 'munten' | 'lappen' | 'steen';

type Tekenaar = (ctx: CanvasRenderingContext2D) => void;
type Punt = [number, number];

/** Een vaste reeks "willekeurige" getallen, zodat elk icoon er elke keer precies hetzelfde uitziet. */
function reeks(zaad: number): () => number {
  let s = zaad >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function veelhoek(ctx: CanvasRenderingContext2D, punten: readonly Punt[]): void {
  ctx.beginPath();
  punten.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** Een zachte schaduw op de grond (een platte, vage ovaal). */
function grondSchaduw(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, doorzichtig(palet.nachtzwart, 0.55));
  g.addColorStop(1, doorzichtig(palet.nachtzwart, 0));
  ctx.fillStyle = g;
  ctx.scale(1, ry / rx);
  ctx.beginPath();
  ctx.arc(x, (y * rx) / ry, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Penseelstreken binnen de laatst gemaakte vorm (die wordt de clip): `aantal` korte streken in ongeveer richting
 * `hoek`, doorschijnend, in kleur `kleur`. Zo krijgt een vlak de geschilderde, ongelijke huid van de voorbeelden.
 */
function streken(ctx: CanvasRenderingContext2D, vorm: () => void, kleur: string, aantal: number, lengte: number, hoek: number, dikte: number, zaad: number, vak: [number, number, number, number]): void {
  const r = reeks(zaad);
  ctx.save();
  vorm();
  ctx.clip();
  ctx.strokeStyle = kleur;
  ctx.lineCap = 'round';
  const [x0, y0, x1, y1] = vak;
  for (let i = 0; i < aantal; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    const h = hoek + (r() - 0.5) * 0.5;
    const l = lengte * (0.5 + r());
    ctx.lineWidth = dikte * (0.6 + r() * 0.8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(h) * l, y + Math.sin(h) * l);
    ctx.stroke();
  }
  ctx.restore();
}

/** Vullen, en daarna een smalle, half doorzichtige donkere omtrek (geen harde zwarte lijn). */
function vlak(ctx: CanvasRenderingContext2D, vorm: () => void, vul: string | CanvasGradient): void {
  vorm();
  ctx.fillStyle = vul;
  ctx.fill();
}

function omtrek(ctx: CanvasRenderingContext2D, vorm: () => void, dikte = 0.9, alpha = 0.6): void {
  vorm();
  ctx.strokeStyle = doorzichtig(palet.nachtzwart, alpha);
  ctx.lineWidth = dikte;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Een kleurverloop over een cilinder (van links naar rechts): rand donker, licht net links van het midden. */
function cilinderVerloop(ctx: CanvasRenderingContext2D, x: number, half: number, basis: Kleur): CanvasGradient {
  const g = ctx.createLinearGradient(x - half, 0, x + half, 0);
  g.addColorStop(0, meng(basis, palet.nachtzwart, 0.35));
  g.addColorStop(0.28, meng(basis, palet.oudPapier, 0.35));
  g.addColorStop(0.55, meng(basis, palet.nachtzwart, 0.05));
  g.addColorStop(1, meng(basis, palet.nachtzwart, 0.55));
  return g;
}

// ---------------------------------------------------------------- steen

/**
 * Eén brok steen, onregelmatig gehakt: de hele omtrek (middentoon), een bovenvlak dat het licht vangt en een donkere
 * kant rechtsonder. Met penseelstreken en een lichte rand waar het licht de bovenkant raakt.
 */
function brok(ctx: CanvasRenderingContext2D, rand: Punt[], boven: Punt[], donker: Punt[], zaad: number): void {
  const basis = palet.beton;
  const vak: [number, number, number, number] = [
    Math.min(...rand.map((p) => p[0])),
    Math.min(...rand.map((p) => p[1])),
    Math.max(...rand.map((p) => p[0])),
    Math.max(...rand.map((p) => p[1])),
  ];
  const r = (): void => veelhoek(ctx, rand);
  vlak(ctx, r, meng(basis, palet.bot, 0.12));
  streken(ctx, r, doorzichtig(palet.asfalt, 0.3), 12, 2.4, 1.3, 0.55, zaad, vak);
  const d = (): void => veelhoek(ctx, donker);
  vlak(ctx, d, meng(basis, palet.nachtzwart, 0.42));
  streken(ctx, d, doorzichtig(palet.aarde, 0.4), 8, 2.2, 1.45, 0.55, zaad + 1, vak);
  const t = (): void => veelhoek(ctx, boven);
  vlak(ctx, t, meng(basis, palet.bot, 0.52));
  streken(ctx, t, doorzichtig(palet.oudPapier, 0.32), 14, 2.2, -0.2, 0.45, zaad + 2, vak);
  streken(ctx, t, doorzichtig(palet.asfalt, 0.2), 5, 1.6, 0.9, 0.4, zaad + 3, vak);
  // Een heldere rand waar het licht de bovenkant raakt (de eerste drie punten).
  ctx.strokeStyle = doorzichtig(palet.wit, 0.42);
  ctx.lineWidth = 0.55;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  boven.slice(0, 3).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  omtrek(ctx, r, 0.8, 0.55);
}

// ---------------------------------------------------------------- blik

/**
 * Een blik eten van opzij en iets van boven (3/4). `x` is het midden, `boven` de hoogte van het deksel, `half` de halve
 * breedte, `hoog` de hoogte. Het etiket in `etiket`, met een band van oud papier.
 */
function blik(ctx: CanvasRenderingContext2D, x: number, boven: number, half: number, hoog: number, etiket: Kleur, ring: boolean, zaad: number): void {
  const ry = half * 0.42;
  const onder = boven + hoog;
  const lijf = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - half, boven);
    ctx.lineTo(x - half, onder);
    ctx.ellipse(x, onder, half, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + half, boven);
    ctx.closePath();
  };
  vlak(ctx, lijf, cilinderVerloop(ctx, x, half, palet.beton));
  // Het etiket (doffe kleur), met een lichte band en een rond vlekje als plaatje.
  ctx.save();
  lijf();
  ctx.clip();
  const etiketBoven = boven + hoog * 0.18;
  const etiketHoog = hoog * 0.66;
  ctx.fillStyle = cilinderVerloop(ctx, x, half, etiket);
  ctx.fillRect(x - half, etiketBoven, half * 2, etiketHoog);
  ctx.fillStyle = cilinderVerloop(ctx, x, half, palet.oudPapier);
  ctx.fillRect(x - half, etiketBoven + etiketHoog * 0.32, half * 2, etiketHoog * 0.36);
  ctx.fillStyle = doorzichtig(etiket, 0.85);
  ctx.beginPath();
  ctx.ellipse(x - half * 0.15, etiketBoven + etiketHoog * 0.5, half * 0.38, etiketHoog * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Krassen en vuil: een paar donkere streken (het blik is oud).
  streken(ctx, lijf, doorzichtig(palet.aarde, 0.35), 8, 1.6, 0.2, 0.45, zaad, [x - half, boven, x + half, onder]);
  omtrek(ctx, lijf);
  // Het deksel: dof metaal, met een opstaande rand.
  const deksel = (): void => {
    ctx.beginPath();
    ctx.ellipse(x, boven, half, ry, 0, 0, Math.PI * 2);
  };
  const g = ctx.createLinearGradient(x - half, boven - ry, x + half, boven + ry);
  g.addColorStop(0, meng(palet.bot, palet.wit, 0.3));
  g.addColorStop(1, meng(palet.beton, palet.nachtzwart, 0.1));
  vlak(ctx, deksel, g);
  ctx.strokeStyle = doorzichtig(palet.asfalt, 0.55);
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.ellipse(x, boven, half - 1, ry - 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (ring) {
    // Een treklipje op het deksel.
    ctx.strokeStyle = doorzichtig(palet.asfalt, 0.75);
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(x - half * 0.35, boven, half * 0.28, ry * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  omtrek(ctx, deksel, 0.7, 0.55);
}

// ---------------------------------------------------------------- hout

/** Een stam van opzij, liggend: schors naar links, de zaagkant (een ovaal) rechts. */
function stam(ctx: CanvasRenderingContext2D, links: number, rechts: number, y: number, straal: number, zaad: number, tak = false): void {
  const rx = straal * 0.55;
  const lijf = (): void => {
    ctx.beginPath();
    ctx.moveTo(rechts, y - straal);
    ctx.lineTo(links + rx * 0.6, y - straal);
    ctx.ellipse(links + rx * 0.6, y, rx * 0.6, straal, 0, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(rechts, y + straal);
    ctx.closePath();
  };
  // Schors: rond verloop van boven (licht) naar onder (donker).
  const g = ctx.createLinearGradient(0, y - straal, 0, y + straal);
  g.addColorStop(0, meng(palet.hout, palet.bot, 0.22));
  g.addColorStop(0.45, palet.hout.hex);
  g.addColorStop(1, meng(palet.aarde, palet.nachtzwart, 0.45));
  vlak(ctx, lijf, g);
  // De lange barsten in de schors.
  streken(ctx, lijf, doorzichtig(palet.nachtzwart, 0.4), 10, 3, 0, 0.45, zaad, [links, y - straal, rechts, y + straal]);
  streken(ctx, lijf, doorzichtig(palet.bot, 0.25), 6, 2.5, 0, 0.4, zaad + 3, [links, y - straal, rechts, y]);
  omtrek(ctx, lijf);
  if (tak) {
    // Een afgezaagd takje bovenop.
    const t = (): void => veelhoek(ctx, [[links + 4, y - straal + 0.3], [links + 5.2, y - straal - 2.4], [links + 6.6, y - straal - 2.1], [links + 6.4, y - straal + 0.3]]);
    vlak(ctx, t, palet.hout.hex);
    omtrek(ctx, t, 0.7);
  }
  // De zaagkant: licht hout met jaarringen, licht van linksboven.
  const kant = (): void => {
    ctx.beginPath();
    ctx.ellipse(rechts, y, rx, straal, 0, 0, Math.PI * 2);
  };
  const k = ctx.createRadialGradient(rechts - rx * 0.4, y - straal * 0.4, 0, rechts, y, straal);
  k.addColorStop(0, meng(palet.hout, palet.gloed, 0.55));
  k.addColorStop(1, meng(palet.hout, palet.gloed, 0.22));
  vlak(ctx, kant, k);
  ctx.strokeStyle = doorzichtig(palet.aarde, 0.55);
  ctx.lineWidth = 0.45;
  for (const deel of [0.68, 0.38]) {
    ctx.beginPath();
    ctx.ellipse(rechts + 0.15, y + 0.1, rx * deel, straal * deel, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = meng(palet.aarde, palet.nachtzwart, 0.2);
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.ellipse(rechts, y, rx, straal, 0, 0, Math.PI * 2);
  ctx.stroke();
  omtrek(ctx, kant, 0.6, 0.5);
}

// ---------------------------------------------------------------- munten

/** Eén munt van opzij (een plat schijfje met een geribbelde zijkant); `y` is het midden van de bovenkant. */
function munt(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number): void {
  const ry = rx * 0.38;
  const dik = 1.9;
  const zijkant = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - rx, y);
    ctx.lineTo(x - rx, y + dik);
    ctx.ellipse(x, y + dik, rx, ry, 0, Math.PI, 0, true);
    ctx.lineTo(x + rx, y);
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI, false);
    ctx.closePath();
  };
  // Dof, oud goud: de gloed met een laag hout erover (geen glimmende speelgoedmunt).
  vlak(ctx, zijkant, cilinderVerloop(ctx, x, rx, palet.gloed));
  ctx.fillStyle = doorzichtig(palet.hout, 0.35);
  zijkant();
  ctx.fill();
  // De ribbels.
  ctx.strokeStyle = doorzichtig(palet.aarde, 0.55);
  ctx.lineWidth = 0.35;
  for (let i = -rx + 1; i < rx; i += 1.2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + ry * Math.sqrt(1 - (i / rx) ** 2) * 0.9);
    ctx.lineTo(x + i, y + dik + ry * Math.sqrt(1 - (i / rx) ** 2) * 0.9);
    ctx.stroke();
  }
  omtrek(ctx, zijkant, 0.6, 0.55);
  const boven = (): void => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  };
  const g = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  g.addColorStop(0, meng(palet.gloed, palet.oudPapier, 0.35));
  g.addColorStop(1, meng(palet.gloed, palet.hout, 0.45));
  vlak(ctx, boven, g);
  ctx.strokeStyle = doorzichtig(palet.hout, 0.6);
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.68, ry * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();
  omtrek(ctx, boven, 0.55, 0.5);
}

// ---------------------------------------------------------------- de iconen

const tekenaars: Record<Exclude<IcoonSoort, 'kogels'>, Tekenaar> = {
  /** Drie brokken steen: een grote achteraan, twee kleinere ervoor (alvast voor later). */
  steen(ctx) {
    grondSchaduw(ctx, 12.5, 19.8, 11, 3.2);
    brok(ctx, [[6, 8], [9, 4.8], [15, 4.2], [18.6, 7], [19, 12.5], [14, 14], [7.2, 13]], [[6, 8], [9, 4.8], [15, 4.2], [18.6, 7], [15, 9.2], [8.6, 9.6]], [[15, 9.2], [18.6, 7], [19, 12.5], [14, 14]], 21);
    brok(ctx, [[2.4, 13.5], [4.6, 10.6], [9.6, 10.2], [11.4, 13], [10.8, 19.4], [4.2, 20], [2.2, 17.8]], [[2.4, 13.5], [4.6, 10.6], [9.6, 10.2], [11.4, 13], [7.8, 14.2], [3.6, 14.4]], [[7.8, 14.2], [11.4, 13], [10.8, 19.4], [8.2, 19.8]], 33);
    brok(ctx, [[11.8, 14], [14.4, 11.4], [19.6, 11.6], [21.6, 14.6], [21, 19.6], [13.6, 20.4], [11.6, 18]], [[11.8, 14], [14.4, 11.4], [19.6, 11.6], [21.6, 14.6], [17.8, 15.6], [13, 15.4]], [[17.8, 15.6], [21.6, 14.6], [21, 19.6], [17.4, 20.2]], 45);
  },

  /** Twee blikken: een hoog blik achteraan (roest), een laag, breed blik ervoor (oud papier met een donker plaatje). */
  eten(ctx) {
    grondSchaduw(ctx, 12.5, 21, 11, 2.6);
    blik(ctx, 15.5, 4.2, 5.2, 14.8, palet.roest, false, 7);
    blik(ctx, 8.6, 12.2, 6.4, 7.4, palet.mosgrauw, true, 9);
  },

  /** Een stapeltje houtblokken: twee onderaan, één erbovenop (met een afgezaagd takje). */
  hout(ctx) {
    grondSchaduw(ctx, 12, 21, 11.5, 2.6);
    stam(ctx, 2, 13.2, 16.6, 3.9, 11);
    stam(ctx, 4.5, 19.6, 16.8, 3.9, 13);
    stam(ctx, 3.2, 16.6, 9.4, 3.7, 17, true);
  },

  /** Twee stapeltjes dof goud: een hoog en een laag, met de bovenste munt plat zichtbaar. */
  munten(ctx) {
    grondSchaduw(ctx, 12, 20.5, 11, 2.6);
    for (let i = 0; i < 4; i++) munt(ctx, 8.4, 17.6 - i * 2.7, 5.6);
    for (let i = 0; i < 2; i++) munt(ctx, 16.4, 18.6 - i * 2.7, 5.4);
    // Een munt die schuin tegen het lage stapeltje leunt.
    ctx.save();
    ctx.translate(19.4, 14.2);
    ctx.rotate(0.9);
    munt(ctx, 0, 0, 3.6);
    ctx.restore();
  },

  /**
   * Een opgevouwen lap stof, van boven: een zacht, ongelijk vierkant verschoten linnen met golvende randen, een
   * omgeslagen hoek (de binnenkant lichter, met schaduw eronder), zachte kreukels en een gestikte zoom.
   */
  lappen(ctx) {
    grondSchaduw(ctx, 12.5, 19, 11, 3.6);
    // Verschoten linnen: bot met een warme zweem hout.
    const stof = mengKleur(palet.bot, palet.hout, 0.22);
    const donker = meng(palet.bot, palet.aarde, 0.62);
    // Het opgevouwen pakketje: de onderste lagen zie je als een dikke, donkere rand aan de voorkant.
    const dikte = (): void => {
      ctx.beginPath();
      ctx.moveTo(3.6, 9.2);
      ctx.quadraticCurveTo(4.2, 15.5, 5.6, 19.6);
      ctx.quadraticCurveTo(12.6, 20.8, 19.6, 18.4);
      ctx.quadraticCurveTo(20.6, 13, 20.4, 8.4);
      ctx.closePath();
    };
    vlak(ctx, dikte, donker);
    omtrek(ctx, dikte, 0.7, 0.5);
    // De bovenkant: zacht vierkant met golvende randen.
    const boven = (): void => {
      ctx.beginPath();
      ctx.moveTo(3.4, 6.2);
      ctx.quadraticCurveTo(8, 4.4, 12.4, 5.4);
      ctx.quadraticCurveTo(16.8, 3.8, 20.6, 5.2);
      ctx.quadraticCurveTo(21.6, 11, 20.2, 16.6);
      ctx.quadraticCurveTo(13, 18.8, 5.4, 17.4);
      ctx.quadraticCurveTo(3, 11.8, 3.4, 6.2);
      ctx.closePath();
    };
    const g = ctx.createLinearGradient(3, 4, 20, 18);
    g.addColorStop(0, meng(stof, palet.oudPapier, 0.35));
    g.addColorStop(0.55, meng(stof, palet.aarde, 0.18));
    g.addColorStop(1, meng(stof, palet.aarde, 0.48));
    vlak(ctx, boven, g);
    // Kreukels: brede, zachte donkere banen met een lichte rand ernaast.
    ctx.save();
    boven();
    ctx.clip();
    ctx.lineCap = 'round';
    const kreuk = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number): void => {
      ctx.strokeStyle = doorzichtig(palet.aarde, 0.4);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.strokeStyle = doorzichtig(palet.oudPapier, 0.4);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x1 - 0.8, y1 - 0.8);
      ctx.quadraticCurveTo(cx - 0.8, cy - 0.8, x2 - 0.8, y2 - 0.8);
      ctx.stroke();
    };
    kreuk(6, 14.5, 9.5, 11, 13.5, 11.6);
    kreuk(9, 16.8, 13, 14.2, 18.6, 14.8);
    kreuk(14.6, 6.8, 15.4, 9.6, 19.4, 10.2);
    ctx.restore();
    streken(ctx, boven, doorzichtig(palet.aarde, 0.22), 14, 2.4, 0.15, 0.35, 5, [3, 4, 21, 18]);
    // Een gestikte zoom langs de voorkant.
    ctx.save();
    boven();
    ctx.clip();
    ctx.setLineDash([0.9, 0.8]);
    ctx.strokeStyle = doorzichtig(palet.aarde, 0.75);
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(6, 15.9);
    ctx.quadraticCurveTo(13, 17.2, 19.2, 15.2);
    ctx.stroke();
    ctx.restore();
    omtrek(ctx, boven, 0.75, 0.5);
    // De omgeslagen hoek linksboven: schaduw eronder, dan het flapje (de binnenkant, lichter).
    const schaduw = (): void => veelhoek(ctx, [[3.6, 6.4], [10.6, 5.6], [4.6, 12.6]]);
    vlak(ctx, schaduw, doorzichtig(palet.nachtzwart, 0.3));
    const flap = (): void => {
      ctx.beginPath();
      ctx.moveTo(3.4, 6.2);
      ctx.quadraticCurveTo(6.6, 5.2, 9.8, 5.1);
      ctx.quadraticCurveTo(8.2, 8.2, 8.6, 10.4);
      ctx.quadraticCurveTo(5.6, 8.4, 3.4, 6.2);
      ctx.closePath();
    };
    vlak(ctx, flap, meng(stof, palet.oudPapier, 0.6));
    omtrek(ctx, flap, 0.6, 0.45);
  },
};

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

/** Eén blikje (zoals in het icoon) voor in de proviand (sinds 0.15.0). 14 x 18 beeldpunten. */
export function proviandBlikjeTextuur(scene: Phaser.Scene): string {
  const sleutel = 'icoon-blikje-proviand';
  if (scene.textures.exists(sleutel)) return sleutel;
  const b = 14;
  const h = 18;
  const doek = scene.textures.createCanvas(sleutel, b * FIJN, h * FIJN);
  if (!doek) return sleutel;
  const ctx = doek.getContext();
  ctx.scale(FIJN, FIJN);
  blik(ctx, 7, 3.6, 5.6, 11.2, palet.roest, true, 7);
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
