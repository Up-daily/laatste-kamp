// Opzet voor de tests (sinds 0.19.1). Het echte spel draait zonder scherm in jsdom; jsdom heeft geen echte canvas
// en laadt geen plaatjes. Daarom:
// - een nep-tekenvlak (vitest-canvas-mock);
// - plaatjes "laden" meteen (een leeg plaatje van 32 x 32), zodat Phaser niet blijft wachten.
import 'vitest-canvas-mock';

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
