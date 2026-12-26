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
// bakjes rond een figuur, en we tekenen alleen de bomen in beeld. Sinds 0.46.0 (de grote kaart, duizenden bomen)
// heeft alleen een boom in of vlak bij beeld een plaatje: plaatjes komen uit een voorraad en gaan erin terug.
// Sinds 0.57.0 houdt een boom die in beeld blijft zijn eigen plaatje, en heeft elke boom een vaste plek in de volgorde
// (welke kruin boven welke ligt). Eerder werden alle plaatjes opnieuw uitgedeeld zodra de camera een vakje opschoof: de
// kruinen lagen dan ineens in een andere volgorde over elkaar, alsof de bomen schoven.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { bosZaadje, kaartRaster } from '../config/kaart';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { landschap } from './landschap';

export interface Boom {
  /** Zijn plek in de lijst: ligt voor altijd vast, en bepaalt welke kruin boven ligt (de hoogste). */
  nr: number;
  x: number;
  y: number;
  /** Straal van de kruin als hij volgroeid is (wat je ziet, van bovenaf). */
  kruin: number;
  /**
   * Het beeld: alleen als de boom in of vlak bij beeld staat en er staat (sinds 0.46.0 uit een voorraad; anders null).
   */
  beeld: Phaser.GameObjects.Image | null;
  /** Welke vorm en kleur (0 tot 1, zie uiterlijk.boom). */
  variant: number;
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
  /** Er hangt een fakkel in (sinds 0.51.0, extra deel C): dan wordt hij niet omgehakt. */
  fakkel?: boolean;
}

interface Punt {
  x: number;
  y: number;
}

/** Alle bomen samen liggen binnen dit kleine stukje onder hun hoogte: boven een fakkel in de boom, onder de torens. */
const LAAGJE = 0.04;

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
  /** Plaatjes die nu bij geen boom horen (sinds 0.46.0): een boom die in beeld komt, krijgt er een. */
  private readonly voorraad: Phaser.GameObjects.Image[] = [];
  /** Zoveel plaatjes zijn er gemaakt (voor de meting en de tests). */
  plaatjes = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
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
            if (!this.teDichtbij(x, y, kruin)) break;
          }
          const variant = t();
          // Sinds 0.27.0 volgen rivier en bergen het raster niet meer: geen boom in het water of in de rots.
          if (landschap.raaktHard(x, y, kruin * 0.45)) continue;
          const boom: Boom = { nr: this.bomen.length, x, y, kruin, beeld: null, variant, schaal: 0, staat: 'staat', grootte: 1, slagen: 0, wachten: 0 };
          this.bomen.push(boom);
          this.bakje(x, y)?.push(boom);
        }
      }
    }
  }

  /**
   * Staat er al een boom zo dichtbij dat de kruinen te veel overlappen? Alleen de bakjes rond (x, y): verder weg kan
   * het niet (de grootste kruinen samen zijn kleiner dan een vakje). Zo is het maken van het bos snel, ook met heel
   * veel bomen; de uitkomst is hetzelfde als vroeger (toen werd elke boom met alle andere vergeleken).
   */
  private teDichtbij(x: number, y: number, kruin: number): boolean {
    const vx = Math.floor(x / this.vakje);
    const vy = Math.floor(y / this.vakje);
    for (let j = Math.max(0, vy - 1); j <= Math.min(this.hoog - 1, vy + 1); j++) {
      for (let i = Math.max(0, vx - 1); i <= Math.min(this.breed - 1, vx + 1); i++) {
        for (const b of this.bakjes[j * this.breed + i]) if (Math.hypot(b.x - x, b.y - y) < (b.kruin + kruin) * 0.65) return true;
      }
    }
    return false;
  }

  /** Elke boom ligt altijd op dezelfde plek in de volgorde: twee kruinen over elkaar wisselen dus nooit. */
  private diepteVan(boom: Boom): number {
    return this.diepte - LAAGJE * (1 - boom.nr / this.bomen.length);
  }

  /** Een boom in beeld krijgt een plaatje (uit de voorraad, of een nieuw). Een omgehakte boom niet. */
  private geefBeeld(boom: Boom): void {
    if (boom.beeld || boom.staat === 'weg') return;
    let beeld = this.voorraad.pop();
    if (!beeld) {
      beeld = uiterlijk.boom(this.scene, boom.x, boom.y, boom.kruin, boom.variant);
      this.plaatjes++;
    } else uiterlijk.zetBoom(beeld, boom.x, boom.y, boom.kruin, boom.variant);
    boom.schaal = beeld.scaleX;
    beeld.setAlpha(1).setScale(boom.schaal * Math.max(boom.grootte, 0.01)).setVisible(true).setDepth(this.diepteVan(boom));
    boom.beeld = beeld;
  }

  /** Het plaatje terug in de voorraad (de boom is uit beeld, of omgehakt). */
  private neemBeeld(boom: Boom): void {
    const beeld = boom.beeld;
    if (!beeld) return;
    this.scene.tweens.killTweensOf(beeld);
    beeld.setVisible(false);
    this.voorraad.push(beeld);
    boom.beeld = null;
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
    // Eerst de vakjes die uit beeld gaan (die plaatjes zijn dan weer vrij), dan de nieuwe. De rest blijft zoals het is.
    const oud = this.getoond;
    const nieuw = [x0, y0, x1, y1];
    this.getoond = nieuw;
    this.zetZichtbaar(oud, nieuw, false);
    this.zetZichtbaar(nieuw, oud, true);
  }

  /** De bomen in de vakjes van `van` die niet ook in `behalve` liggen, een plaatje geven of afnemen. */
  private zetZichtbaar(van: readonly number[], behalve: readonly number[], zichtbaar: boolean): void {
    const [x0, y0, x1, y1] = van;
    for (let vy = y0; vy <= y1; vy++) {
      const rijBlijft = vy >= behalve[1] && vy <= behalve[3];
      for (let vx = x0; vx <= x1; vx++) {
        if (rijBlijft && vx >= behalve[0] && vx <= behalve[2]) {
          vx = behalve[2];
          continue;
        }
        for (const boom of this.bakjes[vy * this.breed + vx]) {
          if (zichtbaar) this.geefBeeld(boom);
          else this.neemBeeld(boom);
        }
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
      if (boom.staat !== 'staat') return;
      const d = (boom.x - x) ** 2 + (boom.y - y) ** 2;
      // (Eerst de afstand: `mag` kost meer.)
      if (d > afstand || (mag && !mag(boom))) return;
      afstand = d;
      beste = boom;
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
    // Sinds 0.46.0 alleen de bakjes binnen `verst` (de grote kaart heeft duizenden bomen), en zonder lijst: elke
    // geschikte boom heeft evenveel kans (de n-de wint met kans 1/n).
    const min = dichtst * dichtst;
    const max = verst * verst;
    let gekozen: Boom | null = null;
    let aantal = 0;
    const x0 = Math.max(0, Math.floor((x - verst) / this.vakje));
    const x1 = Math.min(this.breed - 1, Math.floor((x + verst) / this.vakje));
    const y0 = Math.max(0, Math.floor((y - verst) / this.vakje));
    const y1 = Math.min(this.hoog - 1, Math.floor((y + verst) / this.vakje));
    for (let vy = y0; vy <= y1; vy++) {
      for (let vx = x0; vx <= x1; vx++) {
        for (const boom of this.bakjes[vy * this.breed + vx]) {
          if (boom.staat !== 'staat') continue;
          const d = (boom.x - x) ** 2 + (boom.y - y) ** 2;
          if (d < min || d > max || (mag && !mag(boom.x, boom.y))) continue;
          aantal++;
          if (Math.random() * aantal < 1) gekozen = boom;
        }
      }
    }
    return gekozen;
  }

  /**
   * Eén slag met de bijl op deze boom (vanuit richting `hoek`): de boom schudt.
   * Geeft true als hij hierdoor omvalt; dan valt hij weg van de held en is de plek leeg.
   */
  hak(boom: Boom, hoek: number): boolean {
    // (Een boom met een fakkel erin, sinds 0.51.0, hak je niet om.)
    if (boom.staat !== 'staat' || boom.fakkel) return false;
    boom.slagen++;
    // Uit beeld (een houthakker ver weg) heeft de boom geen plaatje: dan alleen de regels, zonder schudden of vallen.
    const beeld = boom.beeld;
    if (beeld) {
      this.scene.tweens.killTweensOf(beeld);
      beeld.setPosition(boom.x, boom.y).setAngle(beeld.angle);
    }
    if (boom.slagen < (this.directHakken ? 1 : instellingen.bos.hakSlagen)) {
      if (!beeld) return false;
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
    if (!beeld) return true;
    this.scene.tweens.add({
      targets: beeld,
      x: boom.x + Math.cos(hoek) * boom.kruin * 1.3,
      y: boom.y + Math.sin(hoek) * boom.kruin * 1.3,
      scaleX: boom.schaal * 0.85,
      scaleY: boom.schaal * 0.85,
      alpha: 0,
      duration: 650,
      ease: 'Quad.easeIn',
      // Gevallen: het plaatje terug in de voorraad (tenzij de boom intussen weer groeit en het nog nodig heeft).
      onComplete: () => {
        if (boom.beeld === beeld && boom.staat === 'weg') this.neemBeeld(boom);
      },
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
    }
  }

  /**
   * Alle bomen weer zoals in de begin-kaart (na game over). Alle plaatjes gaan terug in de voorraad; bij het volgende
   * beeld krijgen de bomen in beeld er weer een (toon).
   */
  herstel(): void {
    for (const boom of this.bomen) {
      this.neemBeeld(boom);
      boom.staat = 'staat';
      boom.grootte = 1;
      boom.slagen = 0;
      boom.wachten = 0;
    }
    this.getoond = [0, 0, -1, -1];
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
        if (boom.beeld) {
          // Het plaatje van het omvallen (nog bezig): weer gewoon neerzetten.
          this.scene.tweens.killTweensOf(boom.beeld);
          boom.beeld.setPosition(boom.x, boom.y).setAlpha(1);
        } else if (this.inBeeld(boom)) this.geefBeeld(boom);
      } else {
        boom.grootte = Math.min(1, boom.grootte + (stap / opgroeiSeconden) * (1 - jongeBoom));
        if (boom.grootte >= 1) boom.staat = 'staat';
      }
      boom.beeld?.setScale(boom.schaal * boom.grootte);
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
