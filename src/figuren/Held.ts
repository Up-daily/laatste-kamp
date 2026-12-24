// De held: loopt met de joystick, vecht vanzelf met wat hij vasthoudt, kan geslagen worden en komt na doodgaan terug.
// Wat hij vasthoudt kies je met het vakje onderin: vasthouden opent een rij met al zijn spullen (pistool, mes,
// en de hakbijl zodra hij die heeft), een korte tik pakt weer wat hij hiervoor vasthad.
// Met het pistool schiet hij, met het mes of de bijl slaat hij naar zombies dichtbij.
// Zijn kogels op terwijl hij het pistool vasthoudt? Dan pakt hij vanzelf het mes, en dat blijft
// zo tot de speler zelf weer kiest (ook als er intussen kogels bijkomen).
// Ervaringspunten maken hem sterker: meer leven en sneller lopen (zie Ervaring.ts).
// Overdag kan hij bukken om een lichaam te doorzoeken (looten).
// Wordt hij een tijdje niet geslagen, dan vult zijn leven vanzelf langzaam aan.
// Honger (B4): is zijn hongerbalk leeg (sinds 0.15.0, zie honger.ts), dan is hij zwak tot hij eet: minder leven,
// langzamer, geen vanzelf herstel, en een teken boven zijn hoofd. Hij sterft niet aan honger (besluit 15).
// Het zakt geleidelijk: over instellingen.honger.heldZwakSeconden van vol naar instellingen.honger.heldLeven.
// Onder zijn levensbalkje staat het hongerbalkje, maar alleen als het onder de helft is.
// Hij kan niet van de kaart af en niet door het kampvuur. Onder boomkruinen loopt hij door (een stam geeft een klein duwtje).

import Phaser from 'phaser';
import { instellingen, kaartMaat } from '../config/instellingen';
import { wapens, type Wapen, type WapenNaam, type Zeldzaamheid } from '../config/wapens';
import { lantaarnLicht, lantaarnLok, wapenVan, type Voorwerp } from '../systemen/voorwerpen';
import { pantserLeven, schoenenKeer, type Vak } from '../systemen/uitrusting';
import { uiterlijk, type HeldBeeld, type KleineBalk } from '../uiterlijk/uiterlijk';
import { besturing } from '../systemen/invoer';
import { lichtOp } from '../stijl/gevoel';
import type { Bos } from '../systemen/Bos';
import { landschap } from '../systemen/landschap';
import { pastErbij, plekken, type Draagsoort, type Last } from '../systemen/draagruimte';
import { bundelPlaatje } from '../uiterlijk/vormen';

interface Punt {
  x: number;
  y: number;
}

export class Held {
  readonly beeld: Phaser.GameObjects.Container;
  private readonly delen: HeldBeeld;
  private readonly balk: KleineBalk;
  x: number;
  y: number;
  readonly straal = instellingen.held.straal;
  /**
   * De zeldzaamheid van wat hij draagt (sinds 0.30.0): een zeldzamer pistool of een zeldzamere hakbijl is sterker en
   * sneller (zie voorwerpen.ts). Het mes is altijd gewoon.
   */
  readonly zeld: Record<WapenNaam, Zeldzaamheid> = { pistool: 'gewoon', mes: 'gewoon', bijl: 'gewoon', sniper: 'gewoon' };
  /**
   * Sinds 0.41.0 (deel B): zijn vuurwapen is een pistool of een sniper (één vuurwapen; in de rij heet het vakje altijd
   * 'pistool', de kleur staat in zeld.pistool), en de andere vaste vakjes (null = leeg).
   */
  vuurwapenNaam: 'pistool' | 'sniper' = 'pistool';
  readonly uit: Record<'demper' | 'hamer' | 'rugtas' | 'schoenen' | 'pantser', Zeldzaamheid | null> = { demper: null, hamer: null, rugtas: null, schoenen: null, pantser: null };
  /** Zijn lantaarn aan de riem (sinds 0.30.0), of null. */
  private lantaarnZ: Zeldzaamheid | null = null;

  /** Zijn vuurwapen (schade, vuursnelheid, bereik, geluid), met de zeldzaamheid van zijn pistool. */
  get vuurwapen(): Wapen {
    return this.wapenMet(instellingen.held.wapen);
  }

  /** Wat dit wapen van hem kan (met zijn zeldzaamheid; het vuurwapen is zijn pistool of sniper, met de demper). */
  wapenMet(naam: WapenNaam): Wapen {
    if (naam === 'pistool' || naam === 'sniper') return wapenVan(this.vuurwapenNaam, this.zeld.pistool, this.uit.demper !== null);
    return wapenVan(naam, this.zeld[naam]);
  }

  /** Wat er in een vast vakje zit (sinds 0.41.0), of null. Het vuurwapen en het mes heeft hij altijd. */
  voorwerpIn(vak: Vak): Voorwerp | null {
    switch (vak) {
      case 'vuurwapen':
        return { naam: this.vuurwapenNaam, zeld: this.zeld.pistool };
      case 'mes':
        return { naam: 'mes', zeld: this.zeld.mes };
      case 'bijl':
        return this.heeft('bijl') ? { naam: 'bijl', zeld: this.zeld.bijl } : null;
      case 'lantaarn':
        return this.lantaarnZ ? { naam: 'lantaarn', zeld: this.lantaarnZ } : null;
      default: {
        const z = this.uit[vak];
        return z ? { naam: vak, zeld: z } : null;
      }
    }
  }

  /**
   * Iets in een vast vakje doen (of het vakje leegmaken met null). Het vuurwapen en het mes kun je niet leegmaken.
   * Geeft false als het niet kan. Wie bodyarmor aantrekt, krijgt het extra leven er meteen bij.
   */
  zetVak(vak: Vak, v: Voorwerp | null): boolean {
    switch (vak) {
      case 'vuurwapen':
        if (!v || (v.naam !== 'pistool' && v.naam !== 'sniper')) return false;
        this.vuurwapenNaam = v.naam;
        this.zeld.pistool = v.zeld;
        return true;
      case 'mes':
        if (!v || v.naam !== 'mes') return false;
        this.zeld.mes = v.zeld;
        return true;
      case 'bijl':
        if (!v) return this.verlies('bijl');
        this.krijg('bijl');
        this.zeld.bijl = v.zeld;
        return true;
      case 'lantaarn':
        this.zetLantaarn(v ? v.zeld : null);
        return true;
      default: {
        if (v && v.naam !== vak) return false;
        const voor = this.volMax;
        this.uit[vak] = v ? v.zeld : null;
        if (vak === 'pantser') {
          const erbij = this.volMax - voor;
          if (this.levend) this.zetLeven(this.leven + erbij);
          else this.balk.zet(this.leven / this.volMax);
        }
        return true;
      }
    }
  }

  /** Zijn lantaarn (de zeldzaamheid), of null. */
  get lantaarn(): Zeldzaamheid | null {
    return this.lantaarnZ;
  }

  /** Een lantaarn aan zijn riem hangen (of weghalen met null). */
  zetLantaarn(z: Zeldzaamheid | null): void {
    this.lantaarnZ = z;
    this.delen.lantaarn(z !== null);
  }

  /** Hoe ver zijn eigen licht 's nachts reikt (zijn lantaarn; zonder lantaarn instellingen.dagNacht.heldLicht). */
  get licht(): number {
    return this.lantaarnZ ? lantaarnLicht(this.lantaarnZ) : instellingen.dagNacht.heldLicht;
  }

  /** Verborgen: hoe ver en hoe snel zombies op zijn lantaarn afkomen (null zonder lantaarn). */
  get lok(): { afstand: number; snelheid: number } | null {
    return this.lantaarnZ ? lantaarnLok(this.lantaarnZ) : null;
  }
  /** Al zijn spullen, in volgorde (de rij boven het vakje). Wat hij vindt, komt erachter. */
  readonly spullen: WapenNaam[] = [...instellingen.held.spullen];
  /** Wat hij nu vasthoudt. */
  gekozen: WapenNaam = instellingen.held.wapen;
  /** De bomen: hij loopt eronder door; alleen een stam duwt hem een klein stukje opzij. */
  bos: Bos | null = null;
  /** Muren: hij kan er niet doorheen (een poort komt later, K13). */
  muren: { duwWeg(p: Punt, straal: number): unknown; duwUitGracht?(p: Punt, straal: number): unknown } | null = null;
  /** Op een weg loopt hij sneller (sinds 0.49.0, deel I): zoveel keer sneller op (x, y). De scène vult dit in. */
  wegFactor: (x: number, y: number) => number = () => 1;
  /**
   * Op de muur lopen (sinds 0.16.0): na het lopen kijkt Muurloop of hij een trap op of af gaat. Staat hij boven,
   * dan houden muren, tenten, bomen en het vuur hem niet tegen.
   */
  klim: { houdBij(h: Held): boolean; readonly boven: boolean } | null = null;
  /** Tenten: hij loopt er omheen, niet doorheen (sinds 0.11.0). */
  tenten: { duwWeg(p: Punt, straal: number): void } | null = null;
  /** Stammen die hij op zijn rug draagt (K8). */
  private gedragen = 0;
  private readonly rug: Phaser.GameObjects.Image[] = [];
  /** Blokken steen op zijn rug (sinds 0.26.0); samen met de stammen hooguit zoveel als hij kan dragen. */
  private steenGedragen = 0;
  /** Het bundeltje op zijn rug (sinds 0.42.0): te zien als hij eten, lappen of schroot meeneemt. */
  private bundel: Phaser.GameObjects.Image | null = null;
  /** Schroot dat hij bij zich heeft (sinds 0.42.0, deel C): het gaat naar de opslag als hij erlangs loopt. */
  schroot = 0;
  /** Zoveel plekken heeft hij om te dragen (sinds 0.42.0): SpelScene zet het (ervaring.dragen plus zijn rugtas). */
  plekken = 2;
  private readonly steenRug: Phaser.GameObjects.Image[] = [];
  /** Wat hij hiervoor vasthad (een korte tik op het vakje pakt dat weer). */
  private vorige: WapenNaam | null = null;
  /** Extra leven en snelheid door ervaringspunten. */
  private extraLeven = 0;
  private snelheidKeer = 1;
  /** Kogels die hij nog heeft. Blijven als hij doodgaat; "Opnieuw" zet ze terug. */
  kogels: number = instellingen.start.kogels;
  leven: number = instellingen.held.leven;
  /** Kijkrichting (en schietrichting). */
  hoek = 0;
  private schietKlok = 0;
  /** Seconden sinds hij voor het laatst geslagen is (voor het herstellen). */
  private rustKlok = 0;
  /** Wat hij nu in zijn hand heeft (voor het beeld). */
  private inHand: WapenNaam | null = null;
  /** Seconden tot hij terugkomt (alleen als hij dood is). */
  private terugKlok = 0;

  /** Honger (B4): zwak tot hij eet. */
  private hongerig = false;
  /** Hoe ver de honger is (0 = net begonnen, 1 = het eind van de nacht: zo zwak als hij wordt). */
  private hongerDeel = 0;
  private readonly hongerBeeld: Phaser.GameObjects.Container;
  /** Het hongerbalkje onder het levensbalkje (sinds 0.15.0), en hoe vol het is. */
  private readonly hongerBalk: KleineBalk;
  private hongerVol = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly vuur: Punt,
  ) {
    this.x = vuur.x + instellingen.held.startAfstand;
    this.y = vuur.y;
    this.delen = uiterlijk.held(scene, this.x, this.y);
    this.beeld = this.delen.beeld;
    this.balk = uiterlijk.heldBalk(scene);
    this.balk.zet(1);
    this.hongerBeeld = uiterlijk.hongerTeken(scene).setVisible(false);
    this.hongerBalk = uiterlijk.hongerBalk(scene);
    this.hongerBalk.zet(1);
    this.hongerBalk.beeld.setVisible(false);
    // Het teken klopt zachtjes, zodat je het ziet (één beweging, geen werk per beeld).
    scene.tweens.add({ targets: this.hongerBeeld, scale: 1.15, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** De hongerbalk (0 tot 1) tonen: het balkje onder zijn levensbalk, alleen onder de helft (en als hij leeft). */
  zetHongerBalk(deel: number): void {
    this.hongerVol = deel;
    this.hongerBalk.zet(deel);
    this.hongerBalk.beeld.setVisible(this.levend && deel < instellingen.honger.toonOnder);
  }

  /** Heeft hij honger (B4)? */
  get honger(): boolean {
    return this.hongerig;
  }

  /**
   * Honger aan (een dag niet gegeten) of uit (gegeten). Met honger is zijn hoogste leven lager; wat hij te veel had,
   * is weg. Na het eten mag het leven weer tot het gewone hoogste aangroeien (vanzelf, langzaam).
   */
  zetHonger(aan: boolean): void {
    if (this.hongerig === aan) return;
    this.hongerig = aan;
    this.hongerDeel = 0;
    this.zetLeven(this.leven);
    this.hongerBeeld.setVisible(aan && this.levend);
  }

  get levend(): boolean {
    return this.leven > 0;
  }

  /** Zijn gewone hoogste leven (meer door ervaringspunten). */
  private get volMax(): number {
    // (Sinds 0.41.0 met het extra leven van zijn bodyarmor.)
    return instellingen.held.leven + this.extraLeven + pantserLeven(this.uit.pantser);
  }

  /**
   * Honger zakt geleidelijk (sinds 0.12.0): `deel` 0 is het begin van de nacht, 1 het eind (en daarna, tot hij eet).
   * Zijn hoogste leven zakt mee; had hij meer, dan zakt zijn leven mee.
   */
  zetHongerDeel(deel: number): void {
    if (!this.hongerig) return;
    // Alleen zwakker, nooit vanzelf weer sterker (heeft hij ook de volgende dag niet gegeten, dan blijft hij zwak).
    const nieuw = Math.max(this.hongerDeel, Phaser.Math.Clamp(deel, 0, 1));
    if (nieuw === this.hongerDeel) return;
    this.hongerDeel = nieuw;
    if (this.leven > this.max) this.zetLeven(this.leven);
  }

  /** Hoe zwak hij nu is door honger (0 = niet, 1 = zo zwak als het wordt). */
  private get zwakte(): number {
    return this.hongerig ? this.hongerDeel : 0;
  }

  /** Zijn hoogste leven nu (met honger minder). */
  get max(): number {
    return this.volMax * (1 - (1 - instellingen.honger.heldLeven) * this.zwakte);
  }

  /** Het wapen waar hij nu mee vecht: wat hij vasthoudt. */
  get wapen(): Wapen {
    return this.wapenMet(this.gekozen);
  }

  /** Zijn beste slagwapen (de bijl als hij die heeft, anders het mes): voor een verstopte zombie vlakbij. */
  get slagwapen(): WapenNaam {
    const slag = this.spullen.filter((naam) => wapens[naam].soort === 'slag');
    return slag.reduce((beste, naam) => (this.wapenMet(naam).schade > this.wapenMet(beste).schade ? naam : beste), slag[0] ?? instellingen.held.reserve);
  }

  /** Hij draagt maximaal zoveel kogels. Geeft hoeveel hij er echt kon pakken (de rest blijft waar hij was). */
  pakKogels(aantal: number): number {
    const erbij = Math.max(0, Math.min(aantal, instellingen.held.maxKogels - this.kogels));
    this.kogels += erbij;
    return erbij;
  }

  /**
   * Zijn eigen voorraad blikjes (sinds 0.15.1, hooguit instellingen.eten.dragen): daar eet hij uit als hij honger
   * heeft, zodat hij niet steeds naar de proviand hoeft. Bij de proviand vult hij hem vanzelf aan.
   */
  eten = 0;
  /** Buit-eten dat hij meeneemt voor de proviand (wat niet meer in zijn eigen voorraad past; sinds 0.42.0 zoveel als in zijn draagruimte past). */
  etenMee = 0;
  /** Kogels die hij meeneemt voor de wapenkamer (sinds 0.18.0: wat niet meer in zijn eigen 100 past). */
  kogelsMee = 0;
  /**
   * Gereedschap en wapens die hij meeneemt voor de wapenkamer (sinds 0.21.0): hij draagt maar één hakbijl zelf, en
   * maar één pistool.
   */
  bijlenMee = 0;
  pistolenMee = 0;
  /** Radio's die hij meeneemt voor de wapenkamer (sinds 0.31.0: zelf kan hij er niets mee, een wachter wel). */
  radiosMee = 0;
  /**
   * Zijn eigen lappen (B5; sinds 0.23.0 hooguit instellingen.lappen.dragen). Hij legt ze vanzelf bij een tekening die
   * lappen nodig heeft.
   */
  lappen = 0;
  /** Lappen die hij meeneemt voor de opslag (sinds 0.23.0: wat niet meer in zijn eigen lappen past). */
  lappenMee = 0;

  /** Alle lappen die hij bij zich heeft. */
  get lappenBijJe(): number {
    return this.lappen + this.lappenMee;
  }

  /** Lappen erbij: eerst zijn eigen (tot lappen.dragen), de rest neemt hij mee voor de opslag. */
  krijgLappen(aantal: number): void {
    const eigen = Math.max(0, Math.min(aantal, instellingen.lappen.dragen - this.lappen));
    this.lappen += eigen;
    this.lappenMee += aantal - eigen;
  }

  /** Eén lap gebruiken (voor een tekening): eerst van wat hij meeneemt, dan van zijn eigen. */
  gebruikLap(): boolean {
    if (this.lappenMee > 0) this.lappenMee--;
    else if (this.lappen > 0) this.lappen--;
    else return false;
    return true;
  }

  /** Kan hij nog eten dragen (in zijn eigen voorraad of mee voor de proviand)? */
  get etenVol(): boolean {
    // (Sinds 0.42.0: zijn eigen voorraad is vol en er past geen eten meer in zijn draagruimte.)
    return this.eten >= instellingen.eten.dragen && this.kanErbij('eten', 1) === 0;
  }

  /** Al het eten dat hij bij zich heeft. */
  get etenBijJe(): number {
    return this.eten + this.etenMee;
  }

  /** Kan hij nog kogels dragen? */
  get kogelsVol(): boolean {
    return this.kogels >= instellingen.held.maxKogels;
  }

  /** Zoveel stammen draagt hij. */
  get draagt(): number {
    return this.gedragen;
  }

  /** Stammen op zijn rug: je ziet ze dwars over zijn schouders liggen (hooguit 5 te zien). */
  set draagt(aantal: number) {
    this.gedragen = Math.max(0, aantal);
    const zichtbaar = Math.min(5, this.gedragen);
    while (this.rug.length < zichtbaar) {
      const i = this.rug.length;
      const stam = uiterlijk.stam(this.scene).setPosition(-9 - i * 4.5, (i % 2) * 2 - 1).setRotation(Math.PI / 2 + (i % 2 ? 0.08 : -0.08));
      this.beeld.add(stam);
      this.rug.push(stam);
    }
    this.rug.forEach((stam, i) => stam.setVisible(i < zichtbaar));
    this.toonSteen();
  }

  /** Zoveel blokken steen draagt hij (sinds 0.26.0). */
  get steen(): number {
    return this.steenGedragen;
  }

  set steen(aantal: number) {
    this.steenGedragen = Math.max(0, aantal);
    this.toonSteen();
  }

  /** Stammen en blokken steen samen (wat hij kan dragen geldt voor allebei). */
  get last(): number {
    return this.gedragen + this.steenGedragen;
  }

  /**
   * Wat telt voor zijn draagruimte (sinds 0.42.0): stammen, steen, het eten dat hij meeneemt voor de proviand, al zijn
   * lappen en schroot. Zijn eigen blikjes (zijn noodvoorraad op zak) en kogels tellen niet.
   */
  get draagLast(): Last {
    return { stam: this.gedragen, steen: this.steenGedragen, eten: this.etenMee, lappen: this.lappenBijJe, schroot: this.schroot };
  }

  /** Zoveel plekken zijn bezet. */
  get bezet(): number {
    return plekken(this.draagLast);
  }

  /** Zoveel van deze soort kan hij nog dragen (hooguit `aantal`). */
  kanErbij(soort: Draagsoort, aantal: number): number {
    return pastErbij(this.draagLast, soort, aantal, this.plekken);
  }

  /** Het bundeltje op zijn rug tonen of verbergen (alleen als het verandert). */
  private toonBundel(): void {
    const zien = this.etenMee + this.lappenBijJe + this.schroot > 0;
    if (zien === (this.bundel?.visible ?? false)) return;
    if (!this.bundel) {
      this.bundel = this.scene.add.image(-3, 9, bundelPlaatje(this.scene)).setScale(0.3);
      this.beeld.add(this.bundel);
    }
    this.bundel.setVisible(zien);
  }

  /** De blokken steen liggen op zijn rug na de stammen (samen hooguit 5 te zien). */
  private toonSteen(): void {
    const zichtbaar = Math.max(0, Math.min(5 - Math.min(5, this.gedragen), this.steenGedragen));
    while (this.steenRug.length < zichtbaar) {
      const blok = uiterlijk.steenBlok(this.scene).setRotation(Math.PI / 2);
      this.beeld.add(blok);
      this.steenRug.push(blok);
    }
    const start = Math.min(5, this.gedragen);
    this.steenRug.forEach((blok, i) => blok.setVisible(i < zichtbaar).setPosition(-10 - (start + i) * 4.5, ((start + i) % 2) * 2 - 1));
  }

  /** Dit vasthouden (uit de rij boven het vakje). Geeft false als hij het niet heeft of al vasthoudt. */
  kies(naam: WapenNaam): boolean {
    if (!this.heeft(naam) || naam === this.gekozen) return false;
    this.vorige = this.gekozen;
    this.gekozen = naam;
    return true;
  }

  /**
   * Korte tik op het vakje: weer pakken wat hij hiervoor vasthad. Had hij nog niets anders vast (net begonnen), dan
   * pakt hij het volgende wat hij heeft, zodat een tik ook meteen werkt. Geeft false als het niet kan.
   */
  wisselTerug(): boolean {
    const terug = this.vorige;
    if (terug && this.heeft(terug) && this.kanPakken(terug)) return this.kies(terug);
    const start = this.spullen.indexOf(this.gekozen);
    for (let stap = 1; stap < this.spullen.length; stap++) {
      const naam = this.spullen[(start + stap) % this.spullen.length];
      if (this.kanPakken(naam)) return this.kies(naam);
    }
    return false;
  }

  /** Een leeg pistool pakken heeft geen zin: dan zou hij meteen weer het mes nemen. */
  private kanPakken(naam: WapenNaam): boolean {
    return !(wapens[naam].soort === 'schiet' && this.kogels <= 0);
  }

  /** Heeft hij dit? */
  heeft(naam: WapenNaam): boolean {
    return this.spullen.includes(naam);
  }

  /** Iets gevonden (bijvoorbeeld de hakbijl): het komt achteraan in zijn spullen. Geeft true als het nieuw is. */
  krijg(naam: WapenNaam): boolean {
    if (this.heeft(naam)) return false;
    this.spullen.push(naam);
    // Een korte tik op het vakje pakt nu dit nieuwe voorwerp (sinds 0.45.0; eerst het volgende in de rij, vaak het mes).
    if (this.gekozen !== naam) this.vorige = naam;
    return true;
  }

  /**
   * Iets afgeven (sinds 0.21.0: de hakbijl aan een houthakkershut). Hield hij het vast, dan pakt hij wat hij hiervoor
   * had (of het eerste wat hij nog heeft). Geeft false als hij het niet had.
   */
  verlies(naam: WapenNaam): boolean {
    const i = this.spullen.indexOf(naam);
    if (i < 0) return false;
    this.spullen.splice(i, 1);
    if (this.vorige === naam) this.vorige = null;
    if (this.gekozen === naam) {
      this.gekozen = this.vorige && this.heeft(this.vorige) ? this.vorige : this.spullen[0];
      this.vorige = null;
    }
    return true;
  }

  /** Game over en opnieuw: alleen de spullen uit het begin, het pistool in de hand. */
  beginOpnieuw(): void {
    this.spullen.splice(0, this.spullen.length, ...instellingen.held.spullen);
    this.gekozen = instellingen.held.wapen;
    this.vorige = null;
    // Sinds 0.30.0: weer gewone spullen en geen lantaarn (de gevonden kaarten blijven in het verzamelmenu).
    this.zeld.pistool = 'gewoon';
    this.zeld.mes = 'gewoon';
    this.zeld.bijl = 'gewoon';
    this.zeld.sniper = 'gewoon';
    this.zetLantaarn(null);
    // Sinds 0.41.0: weer een pistool en lege vakjes.
    this.vuurwapenNaam = 'pistool';
    for (const k of Object.keys(this.uit) as (keyof Held['uit'])[]) this.uit[k] = null;
    this.draagt = 0;
    this.steen = 0;
    this.schroot = 0;
    this.eten = 0;
    this.etenMee = 0;
    this.kogelsMee = 0;
    this.bijlenMee = 0;
    this.pistolenMee = 0;
    this.radiosMee = 0;
    this.lappen = 0;
    this.lappenMee = 0;
    this.zetHonger(false);
    this.zetVerbeteringen(0, 1);
  }

  /** Verbeteringen door ervaringspunten. Komt er leven bij, dan krijgt hij dat er meteen bij (en gaat het eraf, dan ook). */
  zetVerbeteringen(extraLeven: number, snelheidKeer: number): void {
    const erbij = extraLeven - this.extraLeven;
    this.extraLeven = extraLeven;
    this.snelheidKeer = snelheidKeer;
    if (this.levend) this.zetLeven(this.leven + erbij);
    else this.balk.zet(this.leven / this.volMax);
  }

  /** Bukken om een lichaam te doorzoeken, of weer rechtop. */
  buk(aan: boolean): void {
    if (this.levend) this.delen.buk(aan);
  }

  /** Hele seconden tot hij terugkomt (voor de aftelling). */
  get terugOver(): number {
    return Math.max(1, Math.ceil(this.terugKlok));
  }

  private diepte = { staand: 0, liggend: 0 };

  /**
   * Diepte van het beeld: staand, en neergevallen (lager, op de grond). Het balkje erboven krijgt `balk`:
   * dat mag boven de boomkruinen liggen, zodat je ongeveer weet waar hij is als hij onder een boom loopt.
   */
  zetDiepte(staand: number, liggend: number, balk: number): void {
    this.diepte = { staand, liggend };
    this.beeld.setDepth(this.levend ? staand : liggend);
    this.balk.beeld.setDepth(balk);
    this.hongerBalk.beeld.setDepth(balk);
    this.hongerBeeld.setDepth(balk);
  }

  /** Terug naar het begin: naast het kampvuur, vol leven, kijkend naar rechts. */
  zetTerug(): void {
    this.x = this.vuur.x + instellingen.held.startAfstand;
    this.y = this.vuur.y;
    this.hoek = 0;
    this.schietKlok = 0;
    this.terugKlok = 0;
    this.rustKlok = 0;
    this.zetLeven(this.max);
    this.delen.buk(false);
    this.delen.neer(false);
    this.beeld.setDepth(this.diepte.staand);
    this.balk.beeld.setVisible(true);
    this.hongerBeeld.setVisible(this.hongerig);
    this.zetHongerBalk(this.hongerVol);
    this.teken();
  }

  /** Leven direct op een waarde zetten (testmenu). */
  zetLeven(leven: number): void {
    this.leven = Phaser.Math.Clamp(leven, 0, this.max);
    // Het balkje toont het leven tegen zijn gewone hoogste: met honger zie je dat het niet meer vol kan.
    this.balk.zet(this.leven / this.volMax);
  }

  /** Een zombie slaat hem. Geeft true als hij hierdoor doodgaat. */
  raak(schade: number): boolean {
    if (!this.levend) return false;
    this.rustKlok = 0;
    this.zetLeven(this.leven - schade);
    lichtOp(this.scene, this.delen.oplicht, instellingen.held.oplichtSeconden, 0.85);
    if (this.levend) return false;
    // Neervallen: hij blijft liggen tot de wachttijd om is.
    this.delen.buk(false);
    this.terugKlok = instellingen.held.terugkomenNaSeconden;
    this.delen.neer(true);
    this.beeld.setDepth(this.diepte.liggend);
    this.balk.beeld.setVisible(false);
    this.hongerBalk.beeld.setVisible(false);
    this.hongerBeeld.setVisible(false);
    return true;
  }

  /** Waar de kogel begint: het eind van de loop. */
  loopPunt(): Punt {
    const lengte = this.delen.loopLengte;
    return { x: this.x + Math.cos(this.hoek) * lengte, y: this.y + Math.sin(this.hoek) * lengte };
  }

  /**
   * Eén stap. dt = verstreken tijd in seconden, doel = de zombie waar hij op richt (of niets).
   * Met `nood` (een slagwapen) vecht hij even met dat wapen in plaats van wat hij vasthoudt:
   * bij een verstopte zombie vlakbij. Daarna heeft hij weer gewoon wat hij gekozen had.
   * Geeft 'schiet' als hij nu een kogel afvuurt, 'slag' als hij nu slaat, anders null.
   */
  update(dt: number, doel: Punt | null, nood: WapenNaam | null = null): 'schiet' | 'slag' | null {
    this.toonBundel();
    if (!this.levend) {
      this.terugKlok -= dt;
      if (this.terugKlok <= 0) this.zetTerug();
      return null;
    }

    // Een tijdje niet geslagen: het leven vult langzaam aan.
    this.rustKlok += dt;
    const { herstelNaSeconden, herstelPerSeconde } = instellingen.held;
    // Met honger herstelt hij niet vanzelf (B4).
    if (!this.hongerig && this.leven < this.max && this.rustKlok >= herstelNaSeconden) this.zetLeven(this.leven + herstelPerSeconde * dt);

    // Kogels op terwijl hij schiet? Dan pakt hij vanzelf zijn reservewapen (het mes).
    if (this.wapen.soort === 'schiet' && this.kogels <= 0) this.kies(instellingen.held.reserve);

    // Het juiste wapen in zijn hand laten zien (even het slagwapen als hij daarmee moet vechten).
    const inHand = nood ?? this.gekozen;
    const wapen = this.wapenMet(inHand);
    if (inHand !== this.inHand) {
      this.inHand = inHand;
      this.delen.inHand(inHand);
    }

    const { straal, draaiSnelheid, richtHoek } = instellingen.held;
    // (Sinds 0.41.0 sneller met hardloopschoenen.)
    // (Sinds 0.49.0 ook sneller op een weg.)
    const snelheid = instellingen.held.snelheid * this.snelheidKeer * schoenenKeer(this.uit.schoenen) * (1 - (1 - instellingen.honger.heldSnelheid) * this.zwakte) * this.wegFactor(this.x, this.y);
    const vx = besturing.x * snelheid;
    const vy = besturing.y * snelheid;
    this.x += vx * dt;
    this.y += vy * dt;

    // Niet van de kaart af.
    this.x = Phaser.Math.Clamp(this.x, straal, kaartMaat.breedte - straal);
    this.y = Phaser.Math.Clamp(this.y, straal, kaartMaat.hoogte - straal);

    // Op de muur (of net een trap op)? Dan houdt niets op de grond hem tegen (sinds 0.16.0).
    if (!this.klim?.houdBij(this)) this.bots(straal);

    // Draai soepel naar zijn doel; zonder doel naar de looprichting.
    let gewenst: number | null = null;
    if (doel) gewenst = Math.atan2(doel.y - this.y, doel.x - this.x);
    else if (vx !== 0 || vy !== 0) gewenst = Math.atan2(vy, vx);
    if (gewenst !== null) this.hoek = Phaser.Math.Angle.RotateTo(this.hoek, gewenst, draaiSnelheid * dt);

    // Schieten of slaan zodra hij ongeveer goed kijkt en zijn wapen klaar is.
    this.schietKlok = Math.max(0, this.schietKlok - dt);
    let actie: 'schiet' | 'slag' | null = null;
    if (doel && gewenst !== null && this.schietKlok === 0 && Math.abs(Phaser.Math.Angle.Wrap(gewenst - this.hoek)) < richtHoek) {
      this.schietKlok = 1 / wapen.aanvallenPerSeconde;
      if (wapen.soort === 'schiet') {
        this.kogels--;
        lichtOp(this.scene, this.delen.vuurflits, instellingen.raakgevoel.vuurflitsSeconden);
      } else {
        this.delen.zwaai(1 / wapen.aanvallenPerSeconde);
      }
      actie = wapen.soort;
    }

    this.teken();
    return actie;
  }

  /** Op de grond: niet door stammen, muren, tenten of het vuur. */
  private bots(straal: number): void {
    // Vlak tegen een stam: een klein duwtje opzij, daarna loopt hij gewoon verder.
    this.bos?.duwWeg(this);
    // Niet door een muur.
    this.muren?.duwWeg(this, straal);
    // Niet door een tent.
    this.tenten?.duwWeg(this, straal);
    // Niet door rivier of berg (sinds 0.26.0).
    landschap.duwUit(this, straal);
    // Niet door een droge gracht (sinds 0.50.0; wel over een brug).
    this.muren?.duwUitGracht?.(this, straal);

    // Niet door het kampvuur: duw hem terug naar de rand ervan (zo glijdt hij er langs).
    const dx = this.x - this.vuur.x;
    const dy = this.y - this.vuur.y;
    const afstand = Math.sqrt(dx * dx + dy * dy);
    const minimaal = instellingen.kampvuur.botsStraal + straal;
    if (afstand < minimaal) {
      const nx = afstand > 0 ? dx / afstand : 1;
      const ny = afstand > 0 ? dy / afstand : 0;
      this.x = this.vuur.x + nx * minimaal;
      this.y = this.vuur.y + ny * minimaal;
    }
  }

  /** Hoe hoog hij staat (0 = op de grond, 1 = boven op de muur): boven ziet hij er iets groter uit (sinds 0.16.0). */
  zetHoogte(deel: number): void {
    this.hoogteDeel = deel;
  }

  /** Hoe hoog hij staat (zie zetHoogte); op de muurtoren meer dan 1 (sinds 0.38.0). */
  private hoogteDeel = 0;

  /**
   * Zijn grootte (sinds 0.38.0): op de muur of een muurtoren groter (zie zetHoogte), op de grond op een heuvel ook iets
   * groter. Zacht naar de nieuwe maat, zodat hij aan de rand van een heuvel niet verspringt.
   */
  private werkSchaalBij(): void {
    const doel = this.hoogteDeel > 0
      ? 1 + (instellingen.muur.opMuurSchaal - 1) * this.hoogteDeel
      : landschap.heuvel(this.x, this.y) ? instellingen.landschap.heuvelSchaal : 1;
    const nu = this.beeld.scale;
    if (nu === doel) return;
    const schaal = Math.abs(doel - nu) < 0.004 ? doel : nu + (doel - nu) * 0.25;
    this.beeld.setScale(schaal);
  }

  /** Staat hij boven op een muur (of een trap)? */
  get opMuur(): boolean {
    return this.klim?.boven ?? false;
  }

  private teken(): void {
    this.werkSchaalBij();
    this.beeld.setPosition(this.x, this.y).setRotation(this.hoek);
    this.balk.beeld.setPosition(this.x, this.y - this.straal - 14);
    this.hongerBalk.beeld.setPosition(this.x, this.y - this.straal - 8);
    if (this.hongerig) this.hongerBeeld.setPosition(this.x, this.y - this.straal - 32);
  }
}
