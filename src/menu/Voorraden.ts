// De voorraden bovenin (sinds 0.12.1): één rij van compacte vakjes, altijd zichtbaar.
// - Elk vakje: een icoon en een getal. Het getal past altijd in zijn vakje (wordt zo nodig iets kleiner).
// - Tik op een vakje met een verdeling: kort zie je "bij je" (de held) en "in het kamp" (een tentje; bij eten de proviandkist,
//   later voor kogels de wapenkamer), met plaatjes in plaats van woorden. Nog een tik of na een paar seconden verdwijnt het.
// - Sinds 0.58.0 staat er bij hout, lappen, steen en schroot een klein "+2" op de hoek van het vakje: zoveel heeft de held
//   zelf bij zich (het grote getal is wat er in het kamp ligt). Je zag dat eerst aan een bundeltje op zijn rug.
// - Zijn er meer dan PER_RIJ voorraden (steen en schroot), dan komt er rechts een klein knopje dat een tweede rij
//   uitvouwt. Heeft de held daar iets van bij zich, dan staat die rij er vanzelf.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import type { Teller } from '../uiterlijk/uiterlijk';
import { vakjeTextuur, icoon, rondPlaatje } from '../uiterlijk/iconen';

/** Zoveel vakjes staan er in de eerste rij. */
const PER_RIJ = 5;
const HOOGTE = 32;
const TUSSEN = 4;
/** Het icoon staat zo ver in het vakje; het getal begint TELLER_GETAL_X daarachter (zie vormen.ts). */
const ICOON_X = 14;
const GETAL_X = 16;

export interface Voorraad {
  teller: Teller;
  /** Wat het vakje standaard toont. Zonder: het getal wordt elders bijgewerkt (de munten tellen op). */
  getoond?: () => number;
  /** Wat de held er zelf van bij zich heeft (het kleine "+2" op de hoek; sinds 0.58.0). Zonder: geen hoekgetal. */
  mee?: () => number;
  /** Bij een tik: hoeveel bij je en hoeveel in het kamp. Zonder: een tik doet niets. */
  verdeling?: () => { bijJe: number; inKamp: number };
  /** Wat het bordje bij "in het kamp" toont: een tentje (standaard) of de proviandkist (eten, sinds 0.15.0). */
  kamp?: 'tent' | 'proviand' | 'wapenkamer' | 'opslag';
  /** De kleur van het getal (bijvoorbeeld rood bij geen kogels). */
  kleur?: (waarde: number) => string;
}

interface Vakje {
  voorraad: Voorraad;
  /** Het vakje: een plaatje (sinds 0.14.0; als Graphics werd het elk beeld opnieuw opgebouwd, en dat was duur). */
  achter: Phaser.GameObjects.Image;
  vlak: Phaser.GameObjects.Zone;
  waarde: number;
  tekst: string;
  breedte: number;
  /** Het hoekgetal (sinds 0.58.0), en welk getal er nu in staat. */
  hoek: Phaser.GameObjects.Text | null;
  meeNu: number;
}

export class Voorraden {
  private readonly vakjes: Vakje[] = [];
  private uitgeklapt = false;
  /** Staat de tweede rij er nu (uitgevouwen, of omdat de held er iets van bij zich heeft)? */
  private tweedeRij = false;
  private knopje: Phaser.GameObjects.Container | null = null;
  /** Het bordje met de verdeling, en bij welk vakje het hoort. */
  private readonly verdeelBord: Phaser.GameObjects.Container;
  private readonly bijJeTekst: Phaser.GameObjects.Text;
  private readonly inKampTekst: Phaser.GameObjects.Text;
  private readonly tentje: Phaser.GameObjects.Graphics;
  private readonly kistje: Phaser.GameObjects.Graphics;
  /** Bij kogels (sinds 0.18.0): het icoon van de wapenkamer. */
  private readonly wapenkamer: Phaser.GameObjects.Image;
  private readonly opslag: Phaser.GameObjects.Image;
  private verdeelVan: Vakje | null = null;
  private verdeelTot = 0;
  /** De onderkant van de (zichtbare) rijen. */
  onder = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    voorraden: Voorraad[],
    diepte: number,
    maakTekst: (inhoud: string) => Phaser.GameObjects.Text,
  ) {
    for (const voorraad of voorraden) {
      const achter = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(diepte - 0.5);
      const vlak = scene.add.zone(0, 0, 10, 10).setOrigin(0).setDepth(diepte + 0.5).setInteractive();
      const hoek = voorraad.mee ? maakTekst('').setOrigin(1, 0.5).setScale(0.78).setColor(palet.gloed.hex).setStroke(palet.nachtzwart.hex, 5).setDepth(diepte + 0.4).setVisible(false) : null;
      const vakje: Vakje = { voorraad, achter, vlak, waarde: Number.NaN, tekst: '', breedte: 0, hoek, meeNu: 0 };
      vlak.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.tik(vakje));
      voorraad.teller.beeld.setDepth(diepte);
      this.vakjes.push(vakje);
    }
    if (voorraden.length > PER_RIJ) {
      // Het knopje is een vast plaatje met een pijltje erop (sinds 0.52.0, zuinig: als Graphics met ronde hoeken werd het
      // elk beeld opnieuw uitgerekend, en dat kostte 0,17 ms per beeld). Het pijltje is één driehoek (goedkoop).
      const achter = rondPlaatje(scene, 'voorraden-knopje', [
        { x: -11, y: -HOOGTE / 2, b: 22, h: HOOGTE, hoek: 5, vul: { kleur: palet.nachtzwart, alpha: 0.55 }, rand: { kleur: palet.hout, alpha: 0.9, dikte: 1.5 } },
      ]);
      const pijl = scene.add.graphics();
      const knop = scene.add.container(0, 0, [achter, pijl]).setDepth(diepte).setSize(22, HOOGTE).setInteractive();
      knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        this.uitgeklapt = !this.uitgeklapt;
        this.tekenKnopje();
        this.scene.events.emit(VOORRADEN_SCHIK);
      });
      this.knopje = knop;
      this.tekenKnopje();
    }

    // Het bordje met de verdeling: een held met zijn getal, en een tentje met het getal van het kamp.
    // (Het plankje met ronde hoeken is sinds 0.52.0 een vast plaatje: zie rondPlaatje.)
    const plank = rondPlaatje(scene, 'voorraden-verdeelbord', [
      { x: -42, y: 0, b: 84, h: 54, hoek: 5, vul: { kleur: palet.nachtzwart, alpha: 0.82 }, rand: { kleur: palet.hout, alpha: 1, dikte: 2 } },
    ]);
    // De held: een vierkantje in zijn kleur met een donker driehoekje (zoals in het spel).
    const heldje = scene.add.graphics();
    heldje.fillStyle(palet.bot.getal, 1).fillRect(-34, 7, 14, 14);
    heldje.fillStyle(palet.nachtzwart.getal, 1).fillTriangle(-30, 10, -30, 18, -23, 14);
    heldje.lineStyle(1, palet.nachtzwart.getal, 0.8).strokeRect(-34, 7, 14, 14);
    // Het kamp: een tentje, of (bij eten) de proviandkist: een open houten kistje met een blikje erin.
    const tentje = scene.add.graphics();
    tentje.fillStyle(palet.oudPapier.getal, 1).fillTriangle(-36, 47, -18, 47, -27, 31);
    tentje.fillStyle(palet.nachtzwart.getal, 1).fillTriangle(-30, 47, -24, 47, -27, 39);
    tentje.lineStyle(1, palet.nachtzwart.getal, 0.8).strokeTriangle(-36, 47, -18, 47, -27, 31);
    const kistje = scene.add.graphics();
    kistje.fillStyle(palet.hout.getal, 1).fillRect(-37, 34, 20, 13);
    kistje.fillStyle(palet.nachtzwart.getal, 0.8).fillRect(-34.5, 36.5, 15, 8);
    kistje.fillStyle(palet.roest.getal, 1).fillRect(-30, 37.5, 6, 6);
    kistje.fillStyle(palet.bot.getal, 1).fillRect(-30, 37.5, 6, 1.5);
    kistje.lineStyle(1, palet.nachtzwart.getal, 0.8).strokeRect(-37, 34, 20, 13);
    this.tentje = tentje;
    this.kistje = kistje;
    this.bijJeTekst = maakTekst('0').setOrigin(0, 0.5).setPosition(-12, 14);
    this.inKampTekst = maakTekst('0').setOrigin(0, 0.5).setPosition(-12, 40);
    this.wapenkamer = icoon(scene, 'wapenkamer', 22).setPosition(-27, 40);
    // Lappen (sinds 0.23.0): de opslag.
    this.opslag = icoon(scene, 'opslag', 22).setPosition(-27, 40);
    this.verdeelBord = scene.add.container(0, 0, [plank, heldje, tentje, kistje, this.wapenkamer, this.opslag, this.bijJeTekst, this.inKampTekst]).setDepth(diepte + 2).setVisible(false);
  }

  /** Hoort de tweede rij er nu te staan? */
  private get tweedeRijNodig(): boolean {
    if (this.uitgeklapt) return true;
    for (let i = PER_RIJ; i < this.vakjes.length; i++) if (this.vakjes[i].meeNu > 0) return true;
    return false;
  }

  /** Zet de vakjes neer: de eerste rij begint op hoogte `boven`, over de hele breedte (met `rand` aan de kanten). */
  schik(boven: number, breedte: number, rand: number): void {
    this.tweedeRij = this.tweedeRijNodig;
    const meer = this.vakjes.length > PER_RIJ;
    const ruimte = breedte - 2 * rand - (meer ? 22 + TUSSEN : 0);
    const per = Math.min(PER_RIJ, this.vakjes.length);
    const w = Math.min(78, (ruimte - (per - 1) * TUSSEN) / per);
    this.vakjes.forEach((v, i) => {
      const rij = Math.floor(i / PER_RIJ);
      const kolom = i % PER_RIJ;
      const x = rand + kolom * (w + TUSSEN);
      const y = boven + rij * (HOOGTE + TUSSEN);
      const zichtbaar = rij === 0 || this.tweedeRij;
      v.breedte = w;
      v.achter.setTexture(vakjeTextuur(this.scene, w, HOOGTE)).setPosition(x, y).setDisplaySize(w, HOOGTE).setVisible(zichtbaar);
      v.vlak.setPosition(x, y).setSize(w, HOOGTE).setVisible(zichtbaar);
      if (v.vlak.input) v.vlak.input.hitArea.setTo(0, 0, w, HOOGTE);
      v.voorraad.teller.beeld.setPosition(x + ICOON_X, y + HOOGTE / 2).setVisible(zichtbaar);
      v.hoek?.setPosition(x + w + 1, y + 2).setVisible(zichtbaar && v.meeNu > 0);
      v.tekst = '';
    });
    if (this.knopje) this.knopje.setPosition(breedte - rand - 11, boven + HOOGTE / 2);
    const rijen = this.tweedeRij ? Math.ceil(this.vakjes.length / PER_RIJ) : 1;
    this.onder = boven + rijen * HOOGTE + (rijen - 1) * TUSSEN;
    this.verbergVerdeling();
  }

  /** Elk beeld: de getallen bijwerken (alleen als ze veranderen) en het verdeelbordje op tijd weghalen. */
  bijwerken(): void {
    for (const v of this.vakjes) {
      const { getoond, kleur, teller } = v.voorraad;
      if (getoond) {
        const waarde = getoond();
        if (waarde !== v.waarde) {
          const eerste = Number.isNaN(v.waarde);
          v.waarde = waarde;
          teller.getal.setText(String(waarde));
          if (kleur) teller.getal.setColor(kleur(waarde));
          if (!eerste) this.tikOp(teller.icoon);
        }
      }
      // Het getal past altijd in het vakje (3 cijfers, hout 4): zo nodig iets kleiner.
      if (teller.getal.text !== v.tekst) {
        v.tekst = teller.getal.text;
        teller.getal.setScale(1);
        const ruimte = v.breedte - ICOON_X - GETAL_X - 4;
        if (teller.getal.width > ruimte) teller.getal.setScale(ruimte / teller.getal.width);
      }
      const mee = v.voorraad.mee?.() ?? 0;
      if (mee !== v.meeNu) {
        v.meeNu = mee;
        if (mee > 0) v.hoek?.setText(`+${mee}`);
        v.hoek?.setVisible(mee > 0 && v.achter.visible);
      }
    }
    if (this.tweedeRijNodig !== this.tweedeRij) this.scene.events.emit(VOORRADEN_SCHIK);
    if (this.verdeelVan) {
      if (this.scene.time.now > this.verdeelTot) this.verbergVerdeling();
      else this.zetVerdeling(this.verdeelVan);
    }
  }

  private tik(v: Vakje): void {
    if (!v.voorraad.verdeling || this.verdeelVan === v) {
      this.verbergVerdeling();
      return;
    }
    this.verdeelVan = v;
    const kamp = v.voorraad.kamp ?? 'tent';
    this.tentje.setVisible(kamp === 'tent');
    this.kistje.setVisible(kamp === 'proviand');
    this.wapenkamer.setVisible(kamp === 'wapenkamer');
    this.opslag.setVisible(kamp === 'opslag');
    this.verdeelTot = this.scene.time.now + instellingen.voorraden.verdelingSeconden * 1000;
    const vlak = v.vlak;
    this.verdeelBord.setPosition(vlak.x + v.breedte / 2, vlak.y + HOOGTE + 4).setVisible(true).setAlpha(0);
    this.scene.tweens.killTweensOf(this.verdeelBord);
    this.scene.tweens.add({ targets: this.verdeelBord, alpha: 1, duration: 120 });
    this.zetVerdeling(v);
  }

  private zetVerdeling(v: Vakje): void {
    const d = v.voorraad.verdeling?.();
    if (!d) return;
    const bijJe = String(d.bijJe);
    const inKamp = String(d.inKamp);
    if (this.bijJeTekst.text !== bijJe) this.bijJeTekst.setText(bijJe);
    if (this.inKampTekst.text !== inKamp) this.inKampTekst.setText(inKamp);
  }

  private verbergVerdeling(): void {
    this.verdeelVan = null;
    this.scene.tweens.killTweensOf(this.verdeelBord);
    this.verdeelBord.setVisible(false);
  }

  private tikOp(icoon: Phaser.GameObjects.Container): void {
    this.scene.tweens.killTweensOf(icoon);
    icoon.setScale(1.25);
    this.scene.tweens.add({ targets: icoon, scale: 1, duration: 140, ease: 'Quad.easeOut' });
  }

  /** Het knopje voor de tweede rij: een pijltje omlaag (dicht) of omhoog (open). */
  private tekenKnopje(): void {
    const g = this.knopje?.list[1] as Phaser.GameObjects.Graphics | undefined;
    if (!g) return;
    g.clear();
    g.fillStyle(palet.oudPapier.getal, 1);
    if (this.uitgeklapt) g.fillTriangle(-5, 3, 5, 3, 0, -4);
    else g.fillTriangle(-5, -3, 5, -3, 0, 4);
  }
}

/** Seintje (op de scène): de tweede rij is open of dicht gegaan, alles eronder moet opnieuw geschikt worden. */
export const VOORRADEN_SCHIK = 'voorraden-schik';
