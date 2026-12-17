// Alles wat over de speelwereld heen ligt: titel, joystick en de melding bij dwars houden.
// Deze camera beweegt niet mee; posities zijn in gewone beeldpunten vanaf linksboven.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten } from '../teksten/nl';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { Joystick } from '../menu/Joystick';
import { scherm, isDwars, SCHERM_VERANDERD } from '../scherm';

export class HudScene extends Phaser.Scene {
  private titel!: Phaser.GameObjects.Text;
  private ondertitel!: Phaser.GameObjects.Text;
  private joystick!: Joystick;
  private dwarsLaag!: Phaser.GameObjects.Rectangle;
  private dwarsBord!: Phaser.GameObjects.Container;

  constructor() {
    super('hud');
  }

  create(): void {
    const s = scherm.scherpte;

    this.titel = this.add
      .text(0, 0, teksten.titel, {
        fontFamily: letters.stencil,
        fontSize: '30px',
        color: palet.oudPapier.hex,
        resolution: s,
      })
      .setOrigin(0.5, 0)
      .setShadow(2, 2, palet.nachtzwart.hex, 0, false, true);

    this.ondertitel = this.add
      .text(0, 0, teksten.ondertitel, {
        fontFamily: letters.typemachine,
        fontSize: '16px',
        color: palet.gloed.hex,
        resolution: s,
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.85);

    // Titel even laten staan, dan rustig laten vervagen.
    const { zichtbaarSeconden, vervaagSeconden } = instellingen.titel;
    this.tweens.add({
      targets: [this.titel, this.ondertitel],
      alpha: 0,
      delay: zichtbaarSeconden * 1000,
      duration: vervaagSeconden * 1000,
      ease: 'Sine.easeInOut',
    });

    this.joystick = new Joystick(this);

    // Melding als de telefoon dwars wordt gehouden: een houten bord in het midden.
    this.dwarsLaag = this.add.rectangle(0, 0, 10, 10, palet.nachtzwart.getal, 0.9).setOrigin(0).setDepth(100);
    const bordTekst = this.add.text(0, 0, teksten.draaiTelefoon, {
      fontFamily: letters.marker,
      fontSize: '24px',
      color: palet.oudPapier.hex,
      align: 'center',
      resolution: s,
    });
    bordTekst.setShadow(1, 2, palet.nachtzwart.hex, 0, false, true);
    this.dwarsBord = uiterlijk.bord(this, 330, 110, bordTekst).setDepth(101);

    this.schik();
    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(SCHERM_VERANDERD, this.schik, this));

    verbergLaadscherm();
  }

  /** Plaatst alles opnieuw voor de huidige schermmaat. */
  private schik(): void {
    const { breedte, hoogte, scherpte } = scherm;
    const camera = this.cameras.main;
    camera.setSize(this.scale.width, this.scale.height);
    camera.setOrigin(0, 0);
    camera.setZoom(scherpte);
    camera.setScroll(0, 0);

    this.titel.setPosition(breedte / 2, Math.max(18, hoogte * 0.06));
    this.ondertitel.setPosition(breedte / 2, this.titel.y + this.titel.height + 4);

    const dwars = isDwars(this.game);
    this.dwarsLaag.setSize(breedte, hoogte).setVisible(dwars);
    this.dwarsBord.setPosition(breedte / 2, hoogte / 2).setVisible(dwars);
    this.dwarsBord.setScale(Math.min(1, (breedte - 32) / 340, (hoogte - 32) / 120));
    this.joystick.actief = !dwars;
    if (dwars) this.joystick.loslaten();
  }
}

/** Laat het laadscherm uit index.html rustig verdwijnen. */
function verbergLaadscherm(): void {
  const laden = document.getElementById('laden');
  if (!laden) return;
  laden.classList.add('weg');
  window.setTimeout(() => laden.remove(), 700);
}
