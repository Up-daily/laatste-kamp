// Het bos (stap K6; onder de kruinen door sinds 0.5.0; hakken en teruggroeien sinds 0.7.0, stap K7).
// - De bomen staan op de vaste kaart (src/config/kaart.ts).
// - De held en zombies lopen onder de boomkruinen door. De kruinen worden boven hen getekend en zijn niet doorzichtig:
//   onder een kruin zie je ze dus niet, in de open plekken tussen de bomen wel. Dicht bos is 's nachts een risico.
// - Alleen de stam in het midden duwt je een klein stukje opzij; daarna loop je gewoon rechtdoor verder.
// - Een zombie onder een kruin is verstopt: vanaf open terrein schiet de held er niet vanzelf op. Staat de held zelf
//   onder de bomen, dan wel (zie SpelScene). Dit wordt nergens uitgelegd: spelers ontdekken het zelf.
// - Hakken (K7): na een paar slagen valt een boom om. Op die plek groeit langzaam een nieuwe boom, maar alleen als er
//   in de buurt nog bomen staan. Een helemaal gekapt groepje groeit nooit terug. Nieuwe bomen komen alleen op plekken
//   waar in de begin-kaart een boom stond.
// Snel genoeg voor veel bomen en veel zombies: de bomen liggen per vakje in een bakje, we kijken alleen naar de
// bakjes rond een figuur, en we tekenen alleen de bomen in beeld.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { bosZaadje, kaartRaster } from '../config/kaart';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { landschap } from './landschap';

export interface Boom {
  x: number;
  y: number;
  /** Straal van de kruin als hij volgroeid is (wat je ziet, van bovenaf). */
  kruin: number;
  /** Het beeld (alleen zichtbaar als de boom in of vlak bij beeld staat en er staat). */
  beeld: Phaser.GameObjects.Image;
  /** De schaal van het beeld als de boom volgroeid is. */
  schaal: number;
  /** 'staat' (volgroeid), 'weg' (omgehakt) of 'groeit' (een jonge boom). */
  staat: 'staat' | 'weg' | 'groeit';
  /** Hoe groot hij is: 1 = volgroeid. Een jonge boom begint klein. */
  grootte: number;
  /** Zoveel keer is er al op gehakt. */
  slagen: number;
  /** Omgehakt: zo lang wacht deze plek al op een nieuwe boom (seconden). */
  wachten: number;
}

interface Punt {
  x: number;
  y: number;
}

/** Een eenvoudig, vast toeval: met hetzelfde zaadje altijd dezelfde getallen. */
function vastToeval(zaadje: number): () => number {
  let s = zaadje % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class Bos {
  readonly bomen: Boom[] = [];
  /** Staat hier een bouwwerk? Daar groeit geen boom terug (wordt gezet door SpelScene). */
  bezet: ((x: number, y: number) => boolean) | null = null;
  /** Per vakje de bomen die daar staan. */
  private readonly bakjes: Boom[][];
  private readonly vakje = instellingen.kaart.vakjeGrootte;
  private readonly breed = instellingen.kaart.vakjesBreed;
  private readonly hoog = instellingen.kaart.vakjesHoog;
  /** De grootste kruin (om te weten hoe ver we om ons heen moeten kijken). */
  private readonly grootste = instellingen.bos.kruinStraal[1];
  /** Testmenu: zoveel keer zo snel groeien bomen terug. */
  groeiKeer = 1;
  /** Testmenu "Direct hakken": een boom valt bij de eerste slag. */
  directHakken = false;
  /** Teruggroeien hoeft niet elk beeld: zo vaak kijken we (seconden). */
  private groeiKlok = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    diepte: number,
  ) {
    this.bakjes = Array.from({ length: this.breed * this.hoog }, () => []);
    const { bomenPerVakje, kruinStraal } = instellingen.bos;
    const toeval = vastToeval(bosZaadje);
    // De losse bomen ('L') krijgen hun eigen toeval, zodat het bos zelf precies hetzelfde blijft.
    const losToeval = vastToeval(bosZaadje + 1);
    for (let vy = 0; vy < this.hoog; vy++) {
      const regel = kaartRaster[vy] ?? '';
      for (let vx = 0; vx < this.breed; vx++) {
        const letter = regel[vx];
        if (letter !== 'B' && letter !== 'L') continue;
        const t = letter === 'B' ? toeval : losToeval;
        const tussen = (a: number, b: number) => a + t() * (b - a);
        const aantal = letter === 'L' ? 1 : Math.round(tussen(bomenPerVakje[0], bomenPerVakje[1]));
        for (let k = 0; k < aantal; k++) {
          const kruin = tussen(kruinStraal[0], kruinStraal[1]);
          // Binnen het vakje, met wat ruimte; bij twee bomen niet precies bovenop elkaar.
          let x = 0;
          let y = 0;
          for (let poging = 0; poging < 6; poging++) {
            x = (vx + tussen(0.2, 0.8)) * this.vakje;
            y = (vy + tussen(0.2, 0.8)) * this.vakje;
            if (!this.bomen.some((b) => Math.hypot(b.x - x, b.y - y) < (b.kruin + kruin) * 0.65)) break;
          }
          const variant = t();
          // Sinds 0.27.0 volgen rivier en bergen het raster niet meer: geen boom in het water of in de rots.
          if (landschap.raaktHard(x, y, kruin * 0.45)) continue;
          const beeld = uiterlijk.boom(scene, x, y, kruin, variant).setDepth(diepte).setVisible(false);
          const boom: Boom = { x, y, kruin, beeld, schaal: beeld.scaleX, staat: 'staat', grootte: 1, slagen: 0, wachten: 0 };
          this.bomen.push(boom);
          this.bakje(x, y)?.push(boom);
        }
      }
    }
  }

  /** Welke vakjes nu getekend worden (x0, y0, x1, y1), zodat we alleen iets doen als dat verandert. */
  private getoond = [0, 0, -1, -1];

  /**
   * Alleen de bomen in (en vlak rond) het beeld tekenen. Scheelt veel werk op de grote kaart:
   * de telefoon tekent dan een paar honderd bomen in plaats van alle bomen.
   */
  toon(beeld: Phaser.Geom.Rectangle): void {
    const rand = this.grootste;
    const x0 = Math.max(0, Math.floor((beeld.x - rand) / this.vakje));
    const y0 = Math.max(0, Math.floor((beeld.y - rand) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((beeld.right + rand) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((beeld.bottom + rand) / this.vakje));
    const [ox0, oy0, ox1, oy1] = this.getoond;
    if (x0 === ox0 && y0 === oy0 && x1 === ox1 && y1 === oy1) return;
    this.zetZichtbaar(ox0, oy0, ox1, oy1, false);
    this.getoond = [x0, y0, x1, y1];
    this.zetZichtbaar(x0, y0, x1, y1, true);
  }

  private zetZichtbaar(x0: number, y0: number, x1: number, y1: number, zichtbaar: boolean): void {
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) boom.beeld.setVisible(zichtbaar && boom.staat !== 'weg');
      }
    }
  }

  /** Staat deze boom in het stuk kaart dat nu getekend wordt? */
  private inBeeld(boom: Boom): boolean {
    const vx = Math.floor(boom.x / this.vakje);
    const vy = Math.floor(boom.y / this.vakje);
    const [x0, y0, x1, y1] = this.getoond;
    return vx >= x0 && vx <= x1 && vy >= y0 && vy <= y1;
  }

  private bakje(x: number, y: number): Boom[] | undefined {
    const vx = Math.floor(x / this.vakje);
    const vy = Math.floor(y / this.vakje);
    if (vx < 0 || vy < 0 || vx >= this.breed || vy >= this.hoog) return undefined;
    return this.bakjes[vy * this.breed + vx];
  }

  /** Alle bomen die binnen `bereik` van (x, y) kunnen liggen. Roept `doe` aan per boom; stopt als `doe` true geeft. */
  /** Alle bomen in de bakjes rond (x, y) binnen `bereik` (plus de grootste kruin). Stopt als `doe` true geeft. */
  rondom(x: number, y: number, bereik: number, doe: (boom: Boom) => boolean | void): void {
    const ver = bereik + this.grootste;
    const x0 = Math.max(0, Math.floor((x - ver) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((x + ver) / this.vakje));
    const y0 = Math.max(0, Math.floor((y - ver) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((y + ver) / this.vakje));
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) if (doe(boom)) return;
      }
    }
  }

  /**
   * De stam: wie er vlak tegenaan loopt, wordt een klein stukje opzij geduwd (tot stamDuw van het midden).
   * Daarna loopt hij gewoon rechtdoor verder. Een omgehakte boom duwt niet. Past `p` aan.
   */
  duwWeg(p: Punt): void {
    const stam = instellingen.bos.stamDuw;
    this.rondom(p.x, p.y, stam, (boom) => {
      if (boom.staat === 'weg') return;
      const dx = p.x - boom.x;
      const dy = p.y - boom.y;
      if (Math.abs(dx) >= stam || Math.abs(dy) >= stam) return;
      const afstand = Math.sqrt(dx * dx + dy * dy);
      if (afstand >= stam) return;
      const nx = afstand > 0.001 ? dx / afstand : 1;
      const ny = afstand > 0.001 ? dy / afstand : 0;
      p.x = boom.x + nx * stam;
      p.y = boom.y + ny * stam;
    });
  }

  /** Staat (x, y) onder een boomkruin (dan zie je het niet)? Een jonge boom heeft een kleinere kruin. */
  onderKruin(x: number, y: number): boolean {
    const deel = instellingen.bos.verstoptDeel;
    let onder = false;
    this.rondom(x, y, 0, (boom) => {
      if (boom.staat === 'weg') return;
      const r = boom.kruin * boom.grootte * deel;
      if ((boom.x - x) ** 2 + (boom.y - y) ** 2 < r * r) onder = true;
      return onder;
    });
    return onder;
  }

  /**
   * De dichtstbijzijnde volgroeide boom binnen `bereik` van (x, y) (gemeten tot de stam), of null. Met `mag` alleen
   * bomen die daaraan voldoen (sinds 0.21.0: een houthakker slaat bomen over waar een ander al op hakt).
   */
  boomBij(x: number, y: number, bereik: number, mag?: (boom: Boom) => boolean): Boom | null {
    let beste: Boom | null = null;
    let afstand = bereik * bereik;
    this.rondom(x, y, bereik, (boom) => {
      if (boom.staat !== 'staat' || (mag && !mag(boom))) return;
      const d = (boom.x - x) ** 2 + (boom.y - y) ** 2;
      if (d <= afstand) {
        afstand = d;
        beste = boom;
      }
    });
    return beste;
  }

  /** Staat er binnen `bereik` een boom waar al op gehakt is (die nog niet om is)? Dan hakt de held die eerst om. */
  halfGehakt(x: number, y: number, bereik: number): boolean {
    let gevonden = false;
    this.rondom(x, y, bereik, (boom) => {
      if (boom.staat === 'staat' && boom.slagen > 0 && (boom.x - x) ** 2 + (boom.y - y) ** 2 <= bereik * bereik) gevonden = true;
    });
    return gevonden;
  }

  /**
   * Een willekeurige volgroeide boom tussen `dichtst` en `verst` van (x, y), of null als daar geen bos is. Met `mag`
   * (sinds 0.34.0) alleen een boom waarvoor die vraag ja zegt (bijvoorbeeld: aan de noordkant van het kamp).
   */
  willekeurigeBoom(x: number, y: number, dichtst: number, verst: number, mag?: (bx: number, by: number) => boolean): Boom | null {
    const kandidaten: Boom[] = [];
    const min = dichtst * dichtst;
    const max = verst * verst;
    for (const boom of this.bomen) {
      if (boom.staat !== 'staat') continue;
      const d = (boom.x - x) ** 2 + (boom.y - y) ** 2;
      if (d >= min && d <= max && (!mag || mag(boom.x, boom.y))) kandidaten.push(boom);
    }
    return kandidaten.length > 0 ? kandidaten[Math.floor(Math.random() * kandidaten.length)] : null;
  }

  /**
   * Eén slag met de bijl op deze boom (vanuit richting `hoek`): de boom schudt.
   * Geeft true als hij hierdoor omvalt; dan valt hij weg van de held en is de plek leeg.
   */
  hak(boom: Boom, hoek: number): boolean {
    if (boom.staat !== 'staat') return false;
    boom.slagen++;
    const beeld = boom.beeld;
    this.scene.tweens.killTweensOf(beeld);
    beeld.setPosition(boom.x, boom.y).setAngle(beeld.angle);
    if (boom.slagen < (this.directHakken ? 1 : instellingen.bos.hakSlagen)) {
      // Schudden: even een stukje heen en weer, de kant op van de klap.
      this.scene.tweens.add({
        targets: beeld,
        x: { from: boom.x + Math.cos(hoek) * 3, to: boom.x },
        y: { from: boom.y + Math.sin(hoek) * 3, to: boom.y },
        duration: 260,
        ease: 'Elastic.easeOut',
      });
      return false;
    }
    // Omvallen: de kruin kantelt weg van de held (van boven gezien schuift hij weg en wordt hij platter) en vervaagt.
    boom.staat = 'weg';
    boom.slagen = 0;
    boom.wachten = 0;
    boom.grootte = 0;
    this.scene.tweens.add({
      targets: beeld,
      x: boom.x + Math.cos(hoek) * boom.kruin * 1.3,
      y: boom.y + Math.sin(hoek) * boom.kruin * 1.3,
      scaleX: boom.schaal * 0.85,
      scaleY: boom.schaal * 0.85,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeIn',
      onComplete: () => beeld.setVisible(false).setAlpha(1).setPosition(boom.x, boom.y).setScale(boom.schaal),
    });
    return true;
  }

  /** Opslaan (sinds 0.25.0): alleen de bomen die niet gewoon staan, als [nummer, staat, grootte, slagen, wachten]. */
  bewaar(): [number, number, number, number, number][] {
    const uit: [number, number, number, number, number][] = [];
    this.bomen.forEach((b, i) => {
      if (b.staat === 'staat' && b.slagen === 0) return;
      uit.push([i, b.staat === 'staat' ? 0 : b.staat === 'weg' ? 1 : 2, Math.round(b.grootte * 1000) / 1000, b.slagen, Math.round(b.wachten)]);
    });
    return uit;
  }

  /** Een opgeslagen spel: eerst alle bomen terug, dan de omgehakte, groeiende en half gehakte zoals ze waren. */
  laad(lijst: readonly (readonly number[])[]): void {
    this.herstel();
    for (const [i, staat, grootte, slagen, wachten] of lijst) {
      const boom = this.bomen[i];
      if (!boom) continue;
      boom.staat = staat === 1 ? 'weg' : staat === 2 ? 'groeit' : 'staat';
      boom.grootte = boom.staat === 'weg' ? 0 : Phaser.Math.Clamp(grootte, 0.05, 1);
      boom.slagen = slagen;
      boom.wachten = wachten;
      boom.beeld.setScale(boom.schaal * Math.max(boom.grootte, 0.01)).setVisible(boom.staat !== 'weg' && this.inBeeld(boom));
    }
    this.getoond = [0, 0, -1, -1];
  }

  /** Alle bomen weer zoals in de begin-kaart (na game over). */
  herstel(): void {
    for (const boom of this.bomen) {
      this.scene.tweens.killTweensOf(boom.beeld);
      boom.staat = 'staat';
      boom.grootte = 1;
      boom.slagen = 0;
      boom.wachten = 0;
      boom.beeld.setPosition(boom.x, boom.y).setAlpha(1).setScale(boom.schaal).setVisible(this.inBeeld(boom));
    }
  }

  /**
   * Teruggroeien (elke seconde bekeken). Een lege plek wacht teruggroeiSeconden, maar alleen zolang er in de buurt
   * nog bomen staan (ook jonge). Daarna komt er een jonge boom, die in opgroeiSeconden zichtbaar volgroeit.
   */
  update(dt: number): void {
    this.groeiKlok += dt * this.groeiKeer;
    if (this.groeiKlok < 1) return;
    const stap = this.groeiKlok;
    this.groeiKlok = 0;
    const { teruggroeiSeconden, opgroeiSeconden, jongeBoom } = instellingen.bos;
    for (const boom of this.bomen) {
      if (boom.staat === 'staat') continue;
      if (boom.staat === 'weg') {
        // Geen buren, of er staat een bouwwerk: dan groeit hier niets terug.
        if (!this.heeftBuren(boom) || this.bezet?.(boom.x, boom.y)) {
          boom.wachten = 0;
          continue;
        }
        boom.wachten += stap;
        if (boom.wachten < teruggroeiSeconden) continue;
        boom.staat = 'groeit';
        boom.grootte = jongeBoom;
        this.scene.tweens.killTweensOf(boom.beeld);
        boom.beeld.setPosition(boom.x, boom.y).setAlpha(1).setVisible(this.inBeeld(boom));
      } else {
        boom.grootte = Math.min(1, boom.grootte + (stap / opgroeiSeconden) * (1 - jongeBoom));
        if (boom.grootte >= 1) boom.staat = 'staat';
      }
      boom.beeld.setScale(boom.schaal * boom.grootte);
    }
  }

  /** Staat er in de buurt van deze plek nog een (jonge of volgroeide) boom? */
  private heeftBuren(plek: Boom): boolean {
    const afstand = instellingen.bos.buurAfstand;
    let gevonden = false;
    this.rondom(plek.x, plek.y, afstand, (boom) => {
      if (boom === plek || boom.staat === 'weg') return;
      if ((boom.x - plek.x) ** 2 + (boom.y - plek.y) ** 2 <= afstand * afstand) gevonden = true;
      return gevonden;
    });
    return gevonden;
  }
}
