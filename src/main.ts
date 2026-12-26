import Phaser from 'phaser';
import { blokkeerBrowserGebaren } from './browser';
import { laadLetters } from './stijl/letters';
import { palet } from './stijl/palet';
import { beginMaat, volgScherm } from './scherm';
import { SpelScene } from './scenes/SpelScene';
import { HudScene } from './scenes/HudScene';
import { HaalbaarheidScene } from './scenes/HaalbaarheidScene';
import { begin as beginZuinig, klokInstelling } from './systemen/zuinig';
import { begin as beginFeedback } from './systemen/feedback';
import { bakLandschap } from './uiterlijk/landschapVerf';
import { volgScherpte } from './uiterlijk/scherpte';
import { ruimReserveVellenOp } from './systemen/geheugen';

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
    // Sinds 0.57.0 (geheugen): geen reserve-vellen voor effecten die we niet gebruiken. Phaser maakte er 120 (met hun
    // dieptevellen op een iPhone samen ruim 600 MB); wat er dan nog over is, ruimt ruimReserveVellenOp hieronder op.
    // Kantverzachting staat altijd uit (elk punt vier keer bewaren; op een telefoon deed Phaser dat al niet).
    render: { antialiasGL: false },
    disablePreFX: true,
    disablePostFX: true,
    // Zuinig: hooguit zoveel beelden per seconde (zie src/systemen/zuinig.ts en instellingen.zuinig).
    fps: klokInstelling(),
    scene: [SpelScene, HudScene, HaalbaarheidScene],
  });
  volgScherm(spel);
  volgScherpte(spel);
  spel.events.once(Phaser.Core.Events.READY, () => ruimReserveVellenOp(spel));
  beginZuinig(spel);
  // Feedback die eerder niet verstuurd kon worden (geen internet): nu opnieuw proberen (sinds 0.22.0).
  beginFeedback();
}

/** Het laadbalkje in het laadscherm (index.html) bijwerken: 0 tot 1. */
function toonVoortgang(deel: number): void {
  const balk = document.getElementById('laadbalk');
  if (balk) balk.style.width = `${Math.round(Math.max(0, Math.min(1, deel)) * 100)}%`;
}

// Eerst de lettertypes en het geschilderde landschap (sinds 0.27.0, met een laadbalkje), dan het spel.
// Lukt een van beide niet, dan start het spel toch (zonder geschilderd landschap: dan alleen gras).
laadLetters()
  .catch((fout: unknown) => console.warn('Lettertypes niet geladen:', fout))
  .then(() => bakLandschap(toonVoortgang))
  .catch((fout: unknown) => console.warn('Landschap niet geschilderd:', fout))
  .finally(startSpel);
