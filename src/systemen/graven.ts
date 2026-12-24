// Graven met de schep (sinds 0.50.0, extra deel B): de spelregels voor grachten, kanalen en tunnels, los van het
// tekenen (zonder Phaser; zie docs/WERKAFSPRAKEN.md punt 10).
// - Een gracht bestaat uit stukken: lijnstukken met een breedte en ronde koppen, zoals een weg.
// - Kanalen: een uitgegraven stuk gracht dat water raakt (rivier, meer of beek), loopt vol. Elk uitgegraven stuk dat een
//   vol stuk raakt, loopt mee vol (tot er niets meer bij komt). Een stuk dat nog gegraven wordt, houdt het water tegen.
// - Een tunnel past alleen door een smal stuk berg: beide uiteinden op het land, onderweg geen water, en niet meer (en
//   niet minder) berg dan de grens.
// - Botsen: uit de stukken duwen (een droge gracht voor de held en overlevenden, een kanaal voor iedereen).

/** Een stuk gracht (of tunnel): van punt a naar punt b. */
export interface GraafStuk {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

interface Punt {
  x: number;
  y: number;
}

/** Afstand van (px, py) tot het lijnstuk s. */
export function totStuk(px: number, py: number, s: GraafStuk): number {
  const dx = s.bx - s.ax;
  const dy = s.by - s.ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (py - s.ay) * dy) / l2)) : 0;
  return Math.hypot(px - (s.ax + dx * t), py - (s.ay + dy * t));
}

/** Snijden de lijnstukken a en c elkaar (echt kruisen, niet alleen raken)? */
function kruisen(a: GraafStuk, c: GraafStuk): boolean {
  const kant = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = kant(c.ax, c.ay, c.bx, c.by, a.ax, a.ay);
  const d2 = kant(c.ax, c.ay, c.bx, c.by, a.bx, a.by);
  const d3 = kant(a.ax, a.ay, a.bx, a.by, c.ax, c.ay);
  const d4 = kant(a.ax, a.ay, a.bx, a.by, c.bx, c.by);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** De kleinste afstand tussen twee lijnstukken (0 als ze elkaar kruisen). */
export function afstandTussenStukken(a: GraafStuk, b: GraafStuk): number {
  if (kruisen(a, b)) return 0;
  return Math.min(totStuk(a.ax, a.ay, b), totStuk(a.bx, a.by, b), totStuk(b.ax, b.ay, a), totStuk(b.bx, b.by, a));
}

/**
 * Welke stukken zijn een kanaal? `water(s)`: raakt dit stuk zelf water? Daarna loopt het water door naar elk stuk dat
 * een vol stuk raakt (de lijnen liggen binnen `raak` van elkaar), tot er niets meer bij komt. Zuinig genoeg: alleen als
 * er een stuk gracht af komt of weggaat.
 */
export function kanalen(stukken: readonly GraafStuk[], water: (s: GraafStuk) => boolean, raak: number): boolean[] {
  const nat = stukken.map((s) => water(s));
  const rij: number[] = [];
  nat.forEach((n, i) => {
    if (n) rij.push(i);
  });
  while (rij.length > 0) {
    const i = rij.pop() as number;
    for (let j = 0; j < stukken.length; j++) {
      if (nat[j] || afstandTussenStukken(stukken[i], stukken[j]) > raak) continue;
      nat[j] = true;
      rij.push(j);
    }
  }
  return nat;
}

/** Wat er op de rechte lijn van een tunnel ligt. */
export interface TunnelMeting {
  /** Zoveel beeldpunten van de lijn liggen in de berg. */
  berg: number;
  /** Ligt er ergens water op de lijn (daar graaf je niet onderdoor)? */
  water: boolean;
  /** Liggen beide uiteinden op het land (geen berg en geen water)? */
  eindenVrij: boolean;
}

/** Meet de rechte lijn van a naar b (om de `stap` beeldpunten gekeken). */
export function meetTunnel(a: Punt, b: Punt, isBerg: (x: number, y: number) => boolean, isWater: (x: number, y: number) => boolean, stap = 8): TunnelMeting {
  const lengte = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.ceil(lengte / stap));
  const stuk = lengte / n;
  let berg = 0;
  let water = false;
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const y = a.y + ((b.y - a.y) * i) / n;
    if (isBerg(x, y)) berg += i === 0 || i === n ? stuk / 2 : stuk;
    else if (isWater(x, y)) water = true;
  }
  const vrij = (p: Punt) => !isBerg(p.x, p.y) && !isWater(p.x, p.y);
  return { berg, water, eindenVrij: vrij(a) && vrij(b) };
}

/** Past een tunnel met deze meting? Alleen door een smal stuk berg (tussen `minBerg` en `maxBerg`), met droge uiteinden. */
export function tunnelPast(m: TunnelMeting, minBerg: number, maxBerg: number): boolean {
  return m.eindenVrij && !m.water && m.berg >= minBerg && m.berg <= maxBerg;
}

/** Ligt (px, py) binnen een doosje rond stuk s (met `r` ruimte)? Snel: zo slaan we de meeste stukken meteen over. */
function inDoos(px: number, py: number, s: GraafStuk, r: number): boolean {
  return px >= Math.min(s.ax, s.bx) - r && px <= Math.max(s.ax, s.bx) + r && py >= Math.min(s.ay, s.by) - r && py <= Math.max(s.ay, s.by) + r;
}

/**
 * Duw de cirkel p (met `straal`) uit deze stukken (elk `half` breed aan weerskanten van zijn lijn, met ronde koppen): naar
 * de rand, zo glijdt hij erlangs. Twee rondes (bij een knik in de gracht). Geeft true als hij geschoven is.
 */
export function duwUitStukken(p: Punt, straal: number, stukken: readonly GraafStuk[], half: number): boolean {
  const r = half + straal;
  let geschoven = false;
  for (let ronde = 0; ronde < 2; ronde++) {
    let raak = false;
    for (const s of stukken) {
      if (!inDoos(p.x, p.y, s, r)) continue;
      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.ax) * dx + (p.y - s.ay) * dy) / l2)) : 0;
      const qx = s.ax + dx * t;
      const qy = s.ay + dy * t;
      let ex = p.x - qx;
      let ey = p.y - qy;
      let d = Math.hypot(ex, ey);
      if (d >= r) continue;
      if (d < 0.001) {
        // Precies op de lijn: loodrecht op het stuk wegduwen.
        const l = Math.sqrt(l2);
        ex = l > 0 ? -dy / l : 1;
        ey = l > 0 ? dx / l : 0;
        d = 1;
      }
      p.x = qx + (ex / d) * r;
      p.y = qy + (ey / d) * r;
      raak = true;
      geschoven = true;
    }
    if (!raak) break;
  }
  return geschoven;
}

/** Raakt de cirkel op (x, y) met `straal` een van deze stukken (elk `half` breed)? */
export function raaktStukken(x: number, y: number, straal: number, stukken: readonly GraafStuk[], half: number): boolean {
  const r = half + straal;
  for (const s of stukken) if (inDoos(x, y, s, r) && totStuk(x, y, s) < r) return true;
  return false;
}
