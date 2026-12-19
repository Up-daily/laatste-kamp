// Opzet voor de tests (sinds 0.19.1). Het echte spel draait zonder scherm in jsdom; jsdom heeft geen echte canvas
// en laadt geen plaatjes. Daarom:
// - een nep-tekenvlak (vitest-canvas-mock);
// - plaatjes "laden" meteen (een leeg plaatje van 32 x 32), zodat Phaser niet blijft wachten.
import 'vitest-canvas-mock';
import { vi } from 'vitest';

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
