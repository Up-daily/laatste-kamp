// Het kampvuur: heeft leven. Zombies slaan erop; bij 0 dooft het en is het game over.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk, type VuurBeeld } from '../uiterlijk/uiterlijk';

export class Kampvuur {
  readonly x: number;
  readonly y: number;
  readonly max: number = instellingen.kampvuur.leven;
  leven: number = instellingen.kampvuur.leven;
  /** Wanneer het voor het laatst geraakt werd (performance.now, ms): voor de rode pijl naar het vuur. */
  laatstGeraakt = -Infinity;
  /** Vanzelf herstellen gaat in kleine stapjes; pas bij een heel punt wordt het vuur bijgewerkt (zuinig). */
  private vanzelfOpgespaard = 0;
  private readonly vuur: VuurBeeld;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.vuur = uiterlijk.kampvuur(scene, x, y);
  }

  get beeld(): Phaser.GameObjects.Container {
    return this.vuur.beeld;
  }

  get brandt(): boolean {
    return this.leven > 0;
  }

  /** De gloed rond het vuur: alleen 's nachts (1 = nacht, 0 = dag; ertussen bij schemer). */
  zetGloed(sterkte: number): void {
    this.vuur.gloed(sterkte);
  }

  /** Leven als deel van het geheel (0 tot 1). */
  get deel(): number {
    return this.leven / this.max;
  }

  /** Schade doen. Geeft true als het vuur hierdoor dooft. */
  raak(schade: number): boolean {
    if (!this.brandt) return false;
    this.laatstGeraakt = performance.now();
    this.zetLeven(this.leven - schade);
    if (this.brandt) {
      this.vuur.geraakt(instellingen.kampvuur.oplichtSeconden);
      return false;
    }
    this.vuur.doof();
    return true;
  }

  /** Leven direct op een waarde zetten (testmenu). */
  zetLeven(leven: number): void {
    this.leven = Phaser.Math.Clamp(leven, 0, this.max);
    const kleinste = instellingen.kampvuur.kleinsteVlam;
    this.vuur.grootte(kleinste + (1 - kleinste) * this.deel);
  }

  /**
   * Overdag vanzelf herstellen (sinds 0.20.0), tot de helft (instellingen.kampvuur.vanzelfTot), niet verder.
   * Een gedoofd vuur herstelt niet.
   */
  herstelVanzelf(dt: number): void {
    const { vanzelfPerSeconde, vanzelfTot } = instellingen.kampvuur;
    const tot = this.max * vanzelfTot;
    if (!this.brandt || this.leven >= tot) {
      this.vanzelfOpgespaard = 0;
      return;
    }
    this.vanzelfOpgespaard += vanzelfPerSeconde * dt;
    if (this.vanzelfOpgespaard < 1) return;
    const erbij = Math.floor(this.vanzelfOpgespaard);
    this.vanzelfOpgespaard -= erbij;
    this.zetLeven(Math.min(tot, this.leven + erbij));
  }

  /** Hout erin (sinds 0.20.0): zoveel leven erbij, tot vol. Alleen als het vuur nog brandt. */
  voed(leven: number): void {
    if (!this.brandt) return;
    this.zetLeven(this.leven + leven);
  }

  /** Is er genoeg schade om er een stam in te gooien? (Minstens een halve stam aan leven ontbreekt.) */
  get wilHout(): boolean {
    return this.brandt && this.max - this.leven >= instellingen.kampvuur.houtHerstel / 2;
  }

  /** Weer helemaal vol en aan. */
  herstel(): void {
    this.zetLeven(this.max);
    this.vuur.ontsteek();
  }
}
