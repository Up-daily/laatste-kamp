// Opzet voor de tests (sinds 0.19.1). Het echte spel draait zonder scherm in jsdom; jsdom heeft geen echte canvas
// en laadt geen plaatjes. Daarom:
// - een nep-tekenvlak (vitest-canvas-mock);
// - plaatjes "laden" meteen (een leeg plaatje van 32 x 32), zodat Phaser niet blijft wachten.
// En sinds 0.55.0 begint elke test met hetzelfde toeval: een test doet dan altijd hetzelfde, hoe vaak je hem ook draait en
// hoe druk de computer ook is. Ander toeval proberen (om te zien of een test van geluk afhangt): zet ZAAD op een ander
// getal, bijvoorbeeld (in Git Bash) ZAAD=7 npm run test.
import 'vitest-canvas-mock';
import { beforeEach, vi } from 'vitest';

const ZAAD = Number(process.env.ZAAD ?? 1);

/** Math.random begint opnieuw, met een vaste reeks. */
function zaaiToeval(): void {
  let s = ZAAD >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
zaaiToeval();
beforeEach(zaaiToeval);

const bron = new WeakMap<HTMLImageElement, string>();
Object.defineProperty(HTMLImageElement.prototype, 'src', {
  configurable: true,
  get(this: HTMLImageElement) {
    return bron.get(this) ?? '';
  },
  set(this: HTMLImageElement, waarde: string) {
    bron.set(this, waarde);
    setTimeout(() => {
      this.dispatchEvent(new Event('load'));
    }, 0);
  },
});
for (const maat of ['width', 'height', 'naturalWidth', 'naturalHeight'] as const) {
  Object.defineProperty(HTMLImageElement.prototype, maat, { configurable: true, get: () => 32, set: () => undefined });
}
Object.defineProperty(HTMLImageElement.prototype, 'complete', { configurable: true, get: () => true });

// Het spel bewaart instellingen (zoom, geluid) in localStorage; jsdom heeft dat, maar we beginnen altijd schoon.
localStorage.clear();

// Het nep-tekenvlak onthoudt elke tekenopdracht (voor tests die tekenen controleren), en elke tekenfunctie is een
// vi.fn() die al zijn aanroepen bewaart. Wij gebruiken dat niet, en in een lange test (een uur spel) liep het geheugen
// daardoor vol (gezien in 0.26.3; ook al in 0.26.2, ongeveer 50 MB per 150 beelden). Daarom gooien we die geschiedenis
// na elk stukje spel weg (wisTekenGeschiedenis, vanuit tests/spel.ts). Geen enkele test kijkt naar vi.fn-aanroepen.
type NepVlak = { __clearEvents?: () => void; __clearDrawCalls?: () => void };
const vlakken = new Set<WeakRef<NepVlak>>();
const getContext = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
  const ctx = (getContext as (...a: unknown[]) => unknown).apply(this, args) as NepVlak | null;
  if (ctx) vlakken.add(new WeakRef(ctx));
  return ctx;
} as typeof HTMLCanvasElement.prototype.getContext;

export function wisTekenGeschiedenis(): void {
  vi.clearAllMocks();
  for (const ref of vlakken) {
    const ctx = ref.deref();
    if (!ctx) {
      vlakken.delete(ref);
      continue;
    }
    ctx.__clearEvents?.();
    ctx.__clearDrawCalls?.();
  }
}
