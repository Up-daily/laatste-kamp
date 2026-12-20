// De kogels van de held: korte, snelle streepjes. Ze worden hergebruikt.
// Een kogel raakt de eerste zombie die hij tegenkomt, of verdwijnt na het bereik van het wapen.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type Laagje } from '../uiterlijk/uiterlijk';
import type { Zombie } from '../figuren/Zombie';
import { landschap } from './landschap';

interface Kogel {
  beeld: Laagje;
  actief: boolean;
  x: number;
  y: number;
  hoek: number;
  afgelegd: number;
  /** Afgevuurd vanaf de muur (sinds 0.16.0): dan gaat hij over muren heen. */
  overMuur: boolean;
  /** Schade en bereik van het wapen waarmee hij is afgevuurd (sinds 0.17.0: ook door overlevenden). */
  schade: number;
  bereik: number;
}

export class Kogels {
  private readonly lijst: Kogel[] = [];
  /** Muren (sinds 0.16.0): een kogel van de grond gaat er niet doorheen. */
  muren: { muurTussen(ax: number, ay: number, bx: number, by: number): boolean } | null = null;
  /** Tenten en gebouwen (sinds 0.23.0): ook daar blijft een kogel in steken (niet in het kampvuur of een fakkel). */
  gebouwen: { gebouwTussen(ax: number, ay: number, bx: number, by: number): boolean } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  /** Vuur een kogel af vanaf (x, y) in richting hoek. */
  vuur(x: number, y: number, hoek: number, overMuur: boolean, schade: number, bereik: number): void {
    let kogel = this.lijst.find((k) => !k.actief);
    if (!kogel) {
      if (this.lijst.length >= instellingen.kogels.maxTegelijk) return;
      kogel = { beeld: uiterlijk.kogel(this.scene).setDepth(this.diepte), actief: false, x: 0, y: 0, hoek: 0, afgelegd: 0, overMuur: false, schade: 0, bereik: 0 };
      this.lijst.push(kogel);
    }
    Object.assign(kogel, { actief: true, x, y, hoek, afgelegd: 0, overMuur, schade, bereik: bereik * 1.15 });
    kogel.beeld.setPosition(x, y).setRotation(hoek).setVisible(true).setActive(true);
  }

  /** Alle kogels weg. */
  ruimOp(): void {
    for (const k of this.lijst) this.weg(k);
  }

  /** Eén stap. Roept `geraakt` aan voor elke zombie die een kogel raakt (met de schade van die kogel). */
  update(dt: number, zombies: readonly Zombie[], geraakt: (zombie: Zombie, hoek: number, schade: number) => void): void {
    const { snelheid } = instellingen.kogels;
    // Een kogel raakt een zombie binnen zijn straal plus een beetje (sinds 0.37.0 per zombie: een kolos is groter).
    const marge = 3;

    for (const k of this.lijst) {
      if (!k.actief) continue;
      const stap = snelheid * dt;
      const dx = Math.cos(k.hoek);
      const dy = Math.sin(k.hoek);

      // Kijk langs het hele stukje van deze stap, zodat een snelle kogel nergens doorheen schiet.
      let getroffen: Zombie | null = null;
      let dichtst = Infinity;
      for (const z of zombies) {
        if (!z.actief) continue;
        const rx = z.x - k.x;
        const ry = z.y - k.y;
        const langs = Phaser.Math.Clamp(rx * dx + ry * dy, 0, stap);
        const ax = rx - dx * langs;
        const ay = ry - dy * langs;
        const raakAfstand = z.straal + marge;
        if (ax * ax + ay * ay <= raakAfstand * raakAfstand && langs < dichtst) {
          dichtst = langs;
          getroffen = z;
        }
      }

      // Een muur, tent of gebouw in de weg (en niet vanaf de muur geschoten)? Dan blijft de kogel erin steken. (Vanaf de
      // muur schiet je over alles heen: de tenten en gebouwen zijn lager dan de muur.)
      const muren = k.overMuur ? null : this.muren;
      const gebouwen = k.overMuur ? null : this.gebouwen;
      const tot = getroffen ? dichtst : stap;
      const ex = k.x + dx * tot;
      const ey = k.y + dy * tot;
      // Niet door een berg, ook niet vanaf de muur; over de rivier wel (sinds 0.26.0).
      if ((muren && muren.muurTussen(k.x, k.y, ex, ey)) || (gebouwen && gebouwen.gebouwTussen(k.x, k.y, ex, ey)) || landschap.bergTussen(k.x, k.y, ex, ey)) {
        this.weg(k);
        continue;
      }
      if (getroffen) {
        geraakt(getroffen, k.hoek, k.schade);
        this.weg(k);
        continue;
      }

      k.x += dx * stap;
      k.y += dy * stap;
      k.afgelegd += stap;
      if (k.afgelegd > k.bereik) this.weg(k);
      else k.beeld.setPosition(k.x, k.y);
    }
  }

  private weg(k: Kogel): void {
    k.actief = false;
    k.beeld.setVisible(false).setActive(false);
  }
}
