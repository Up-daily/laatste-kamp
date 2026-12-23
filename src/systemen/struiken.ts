// Bessenstruiken (sinds 0.43.0, deel D): de spelregels, los van het tekenen (WERKAFSPRAKEN punt 10).
// - Struiken staan in het bos en op open plekken, met een vast toeval (elke keer op dezelfde plek).
// - Een volle struik geeft bij het plukken eten (bessen); daarna is hij leeg.
// - Een geplukte struik draagt na een paar dagen weer vrucht (bij het begin van een nieuwe dag).

export interface Punt {
  x: number;
  y: number;
}

/** Een struik: waar hij staat en op welke dag hij geplukt is (-1: hij zit vol). */
export interface StruikStaat {
  x: number;
  y: number;
  geplukt: number;
}

/** Een eenvoudig, vast toeval: met hetzelfde zaadje altijd dezelfde getallen. */
export function vastToeval(zaadje: number): () => number {
  let s = zaadje % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface PlaatsKeuze {
  aantal: number;
  zaadje: number;
  /** De kaart in beeldpunten. */
  breed: number;
  hoog: number;
  /** Mag hier een struik (bos of open plek, geen water of rots, geen boomstam)? */
  kanHier: (x: number, y: number) => boolean;
  /** Niet te dicht bij het kamp (het kampvuur). */
  kamp: Punt;
  afstandKamp: number;
  /** Zo ver moeten twee struiken minstens uit elkaar staan. */
  tussen: number;
}

/** De plekken van de struiken (vast toeval). Lukt het niet om er genoeg te vinden, dan worden het er minder. */
export function plaatsStruiken(k: PlaatsKeuze): Punt[] {
  const t = vastToeval(k.zaadje);
  const plekken: Punt[] = [];
  const pogingen = k.aantal * 60;
  for (let i = 0; i < pogingen && plekken.length < k.aantal; i++) {
    const x = 64 + t() * (k.breed - 128);
    const y = 64 + t() * (k.hoog - 128);
    if (Math.hypot(x - k.kamp.x, y - k.kamp.y) < k.afstandKamp) continue;
    if (plekken.some((p) => Math.hypot(p.x - x, p.y - y) < k.tussen)) continue;
    if (!k.kanHier(x, y)) continue;
    plekken.push({ x: Math.round(x), y: Math.round(y) });
  }
  return plekken;
}

/** Zit hij vol? */
export const vol = (s: StruikStaat): boolean => s.geplukt < 0;

/** Plukken op deze dag: hij is nu leeg. Geeft hoeveel eten het oplevert (0 als hij al leeg was). */
export function pluk(s: StruikStaat, dag: number, eten: number): number {
  if (!vol(s)) return 0;
  s.geplukt = dag;
  return eten;
}

/** Een nieuwe dag: is hij lang genoeg geleden geplukt, dan zit hij weer vol. Geeft true als hij nu (weer) vol is. */
export function groeiTerug(s: StruikStaat, dag: number, naDagen: number): boolean {
  if (vol(s)) return true;
  if (dag - s.geplukt < naDagen) return false;
  s.geplukt = -1;
  return true;
}
