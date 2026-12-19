// Wachters in de uitkijktoren (sinds 0.31.0, deel F): wat ziet een wachter? Los van het tekenen (WERKAFSPRAKEN punt
// 10): alleen getallen erin, ja of nee eruit.
//
// - Een wachter ziet zo ver als zijn toren kijkt (instellingen.uitkijktoren.zicht, verder op een heuvel).
// - Maar alleen wat in het licht loopt: het kampvuur, de fakkels en de lantaarn van de held. In het donker ziet hij niets.
// - Hij kijkt over muren en bomen heen (hij zit hoog).

/** Een lichtje: waar, en hoe ver het licht reikt. */
export interface Licht {
  x: number;
  y: number;
  straal: number;
}

/** Een wachter in zijn toren: waar, en hoe ver hij ziet. */
export interface Kijker {
  x: number;
  y: number;
  zicht: number;
}

/** Staat (x, y) in het licht van een van deze lichtjes? */
export function inHetLicht(x: number, y: number, lichten: readonly Licht[]): boolean {
  for (const l of lichten) if ((x - l.x) ** 2 + (y - l.y) ** 2 <= l.straal * l.straal) return true;
  return false;
}

/** Ziet een van de wachters (x, y)? Alleen binnen zijn zicht, en alleen als het daar licht is. */
export function gezien(x: number, y: number, kijkers: readonly Kijker[], lichten: readonly Licht[]): boolean {
  let binnen = false;
  for (const k of kijkers) {
    if ((x - k.x) ** 2 + (y - k.y) ** 2 <= k.zicht * k.zicht) {
      binnen = true;
      break;
    }
  }
  return binnen && inHetLicht(x, y, lichten);
}
