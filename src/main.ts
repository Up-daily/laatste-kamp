import Phaser from 'phaser';
import { blokkeerBrowserGebaren } from './browser';
import { laadLetters } from './stijl/letters';
import { palet } from './stijl/palet';
import { beginMaat, volgScherm } from './scherm';
import { SpelScene } from './scenes/SpelScene';
import { HudScene } from './scenes/HudScene';

blokkeerBrowserGebaren();

function startSpel(): void {
  const spel = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'spel',
    backgroundColor: palet.nachtzwart.hex,
    scale: beginMaat(),
    input: { activePointers: 3 },
    scene: [SpelScene, HudScene],
  });
  volgScherm(spel);
}

// Eerst de lettertypes, dan het spel. Lukt laden niet, dan start het spel toch.
laadLetters()
  .catch((fout: unknown) => console.warn('Lettertypes niet geladen:', fout))
  .finally(startSpel);
