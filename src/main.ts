import Phaser from 'phaser';
import { blokkeerBrowserGebaren } from './browser';
import { laadLetters } from './stijl/letters';
import { palet } from './stijl/palet';
import { beginMaat, volgScherm } from './scherm';
import { SpelScene } from './scenes/SpelScene';
import { HudScene } from './scenes/HudScene';
import { HaalbaarheidScene } from './scenes/HaalbaarheidScene';
import { begin as beginZuinig, klokInstelling } from './systemen/zuinig';

blokkeerBrowserGebaren();

function startSpel(): void {
  const spel = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'spel',
    backgroundColor: palet.nachtzwart.hex,
    scale: beginMaat(),
    input: { activePointers: 3 },
    // Phaser maakt zelf geen geluid: dat doet src/systemen/Geluid.ts (één geluidskaart, zuinig).
    audio: { noAudio: true },
    // Zuinig: hooguit zoveel beelden per seconde (zie src/systemen/zuinig.ts en instellingen.zuinig).
    fps: klokInstelling(),
    scene: [SpelScene, HudScene, HaalbaarheidScene],
  });
  volgScherm(spel);
  beginZuinig(spel);
}

// Eerst de lettertypes, dan het spel. Lukt laden niet, dan start het spel toch.
laadLetters()
  .catch((fout: unknown) => console.warn('Lettertypes niet geladen:', fout))
  .finally(startSpel);
