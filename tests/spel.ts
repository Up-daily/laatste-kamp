// Het echte spel starten zonder scherm, voor de tests (sinds 0.19.1). stap(n) speelt n beelden van 1/60 seconde.
// Het spel draait met een nep-tekenvlak (zie opzet.ts): alle spelregels werken, alleen zie je niets.
import Phaser from 'phaser';
import { SpelScene, nachtVan } from '../src/scenes/SpelScene';
import { losDeel } from '../src/systemen/zombiesoorten';
import { HudScene } from '../src/scenes/HudScene';
import { wisTekenGeschiedenis } from './opzet';

// De bewegingen van Phaser (tweens: een stam die vliegt, een melding die vervaagt) lopen op de echte klok. In de tests lopen
// ze sinds 0.55.0 mee met de beelden, 1/60 seconde per beeld: zo hangt een test niet af van hoe snel de computer is.
(Phaser.Tweens.TweenManager.prototype as unknown as { getDelta: () => number }).getDelta = () => 1000 / 60;

/**
 * Maak van zombie `z` een loper van deze nacht, op dezelfde plek (sinds 0.37.0). Vanaf nacht 5 kan een extra zombie ook
 * een renner zijn (half zoveel leven, kleiner), vanaf nacht 7 een kolos. Een test die op een loper rekent, zet hem zo vast.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function alsLoper(s: any, z: any): any {
  z.wekOp(z.x, z.y, losDeel(nachtVan(s.nacht), 'loper'));
  return z;
}

export interface TestSpel {
  game: Phaser.Game;
  spel: SpelScene;
  hud: HudScene;
  /** Het spel van binnen (ook wat privé is), om dingen klaar te zetten en na te kijken. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  binnen: any;
  stap(n?: number): void;
  /** Meteen naar de ochtend van dag `n` (testmenu), daarna een paar beelden. */
  dag(n: number): void;
}

/**
 * `opslag` (sinds 0.25.0): de tekst die als opgeslagen spel klaarligt (dan verschijnt het startbord). Zonder: geen
 * opgeslagen spel, zodat het spel meteen begint zoals altijd.
 */
export async function startSpel(opslag?: string): Promise<TestSpel> {
  if (opslag === undefined) window.localStorage.removeItem('laatste-kamp.opslag');
  else window.localStorage.setItem('laatste-kamp.opslag', opslag);
  const game = new Phaser.Game({
    type: Phaser.CANVAS, // een nep-tekenvlak (zie opzet.ts); HEADLESS kan geen zelfgemaakte plaatjes
    width: 390,
    height: 844,
    audio: { noAudio: true },
    banner: false,
    seed: ['test'],
    scene: [SpelScene, HudScene],
  });
  await new Promise<void>((klaar) => game.events.once('ready', () => klaar()));
  // Geen eigen klok: de test bepaalt wanneer er een beeld is.
  game.loop.stop();
  let tijd = 0;
  let beelden = 0;
  const stap = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      game.step((tijd += 1000 / 60), 1000 / 60);
      // Om de 300 beelden de geschiedenis van het nep-tekenvlak weg (zie opzet.ts; niet elk beeld, dat meet mee).
      // (Een meting zet het uit: globalThis.geenTekenWis.)
      if (++beelden % 300 === 0 && !(globalThis as { geenTekenWis?: boolean }).geenTekenWis) wisTekenGeschiedenis();
    }
  };
  // Wachten tot beide scènes draaien (het laden van plaatjes gaat buiten de beelden om).
  const scene = (naam: string) => game.scene.getScene(naam) as unknown;
  const klaar = () => {
    const s = scene('spel') as SpelScene | null;
    const h = scene('hud') as HudScene | null;
    // (Met een opgeslagen spel staat het spel stil achter het startbord.)
    return !!s && (s.sys.isActive() || s.sys.isPaused()) && !!h?.sys.isActive() && !!s.vuur;
  };
  for (let i = 0; i < 1000 && !klaar(); i++) {
    stap(1);
    await new Promise((r) => setTimeout(r, 5));
  }
  if (!klaar()) throw new Error('Het spel start niet');
  const spel = scene('spel') as SpelScene;
  const hud = scene('hud') as HudScene;
  stap(5);
  const t: TestSpel = {
    game,
    spel,
    hud,
    binnen: spel,
    stap,
    dag(n: number) {
      spel.springNaarDag(n);
      stap(5);
    },
  };
  return t;
}

/** Wachten tot alles wat door de lucht vliegt (hout, steen: ongeveer een kwart seconde) is aangekomen. */
export function vliegKlaar(t: TestSpel): void {
  t.stap(24);
}

/** Een punt vóór de ingang van een gebouw (sinds 0.24.0 gaat de held aan de voorkant naar binnen). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function voorDeur(b: any): { x: number; y: number } {
  const d = b.draai;
  if (!d) return { x: b.x, y: b.y };
  const lx = d.lbx - 6;
  return { x: d.cx + Math.cos(d.hoek) * lx, y: d.cy + Math.sin(d.hoek) * lx };
}
