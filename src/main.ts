import Phaser from 'phaser';
import { blokkeerBrowserGebaren } from './browser';
import { laadLetters } from './stijl/letters';
import { palet } from './stijl/palet';
import { SpelScene } from './scenes/SpelScene';

blokkeerBrowserGebaren();

function startSpel(): void {
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'spel',
    backgroundColor: palet.nachtzwart.hex,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    scene: [SpelScene],
  });
}

// Eerst de lettertypes, dan het spel. Lukt laden niet, dan start het spel toch.
laadLetters()
  .catch((fout: unknown) => console.warn('Lettertypes niet geladen:', fout))
  .finally(startSpel);
