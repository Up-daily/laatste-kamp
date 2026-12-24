// Alle zombies samen: de golf van de nacht, een doel kiezen (held of vuur), rechtdoor (ook door het bos), elkaar opzij duwen en slaan.
// Bij zonsopgang vluchten de overgebleven zombies naar de rand van de kaart en verdwijnen (zonder lichaam of buit).
// Zombies worden hergebruikt: er komen nooit meer dan instellingen.zombies.maxTegelijk.

import Phaser from 'phaser';
import { instellingen, kaartMaat, type GolfDeel, type Nacht } from '../config/instellingen';
import { Zombie, type Prooi } from '../figuren/Zombie';
import { zombieSoorten } from '../config/zombies';
import type { Kampvuur } from '../figuren/Kampvuur';
import type { Held } from '../figuren/Held';
import type { Bos } from './Bos';
import type { Kamp, VerschijnVerbod } from './Kamp';
import type { Bouwwerk, Bouwwerken, FakkelLicht } from './Bouwwerken';
import type { Tenten } from './Tenten';
import { volgVoortgang, stuurRichting } from './vastzitten';
import { landschap } from './landschap';
import type { Stroming } from './stroming';
import { gewogen, hoekVan, kantVan, KANTEN, losAantal, type Groep, type Kant, type NachtPlan } from './nachtplan';
import { doelScore, type DoelKeuze } from './commandeur';
import { kolosSchade, valReactie } from './vallen';
import { duwWegVan, omwegVan } from './vastVlak';
import { kijkNaar, tegenGebouw, type SlaDeel, type SlaLijst } from './gebouwAanval';

interface Punt {
  x: number;
  y: number;
}

/** Wat er in één stap gebeurd is. */
export interface ZombieUitkomst {
  vuurGedoofd: boolean;
  heldDood: boolean;
}

/** Van links naar rechts (voor het opzij duwen). */
const vanLinks = (a: Zombie, b: Zombie): number => a.x - b.x;

/** Wat één beeld lang voor alle zombies hetzelfde is (sinds 0.56.0 bij elkaar, zie `beginRonde`). */
interface Ronde {
  dt: number;
  held: Held;
  vuur: Kampvuur;
  schadeAan: boolean;
  zicht: Phaser.Geom.Rectangle;
  heldBoven: boolean;
  onderHeld: Bouwwerk | null;
  mensen: readonly Prooi[];
  jaagAfstand: number;
  lokSnel: number;
  boomFakkels: boolean;
  vallen: Bouwwerken['vallenVast'] | null;
  verLinks: number;
  verRechts: number;
  verBoven: number;
  verOnder: number;
  uitkomst: ZombieUitkomst;
}

export class Zombies {
  /** Alle zombies, ook de slapende (voor hergebruik). */
  readonly lijst: Zombie[] = [];
  /** Hulplijsten die elk beeld opnieuw gevuld worden (niet elk beeld nieuwe lijsten maken). */
  private readonly actief: Zombie[] = [];
  private readonly opVolgorde: Zombie[] = [];
  /** Fakkels in bomen (sinds 0.51.0): hoeveel kleine zombies onder elke fakkel staan of erheen lopen (elk beeld geteld). */
  private readonly onderBoomTel = new Map<Bouwwerk, number>();
  /** Hoeveel zombies van de golf nog moeten komen. */
  private nogTeGaan = 0;
  private golfKlok = 0;
  /** Tijd tussen twee nieuwe zombies in deze nacht. */
  private tussen = 1;
  /** De soorten in de golf van deze nacht. */
  private golfDelen: readonly GolfDeel[] = [];
  /** Het plan van deze nacht (sinds 0.34.0, verborgen): van welke kanten de losse zombies komen, en de groepen. */
  private plan: NachtPlan | null = null;
  /** De groepen die nog (verder) moeten komen: hoeveel nog, over hoeveel seconden de volgende, en om de hoeveel seconden. */
  private readonly groepen: { kant: Kant; over: number; klok: number; tussen: number; sluip: boolean; totaal: number }[] = [];
  /**
   * Verkent iemand deze kant (sinds 0.35.0)? Dan is een grote groep van die kant gemeld (een groene pijl aan de rand).
   * SpelScene vult het in.
   */
  verkend: ((kant: Kant) => boolean) | null = null;
  /** Hoe lang deze nacht al duurt (seconden): voor de groepen. */
  private nachtKlok = 0;
  /** De baas van deze nacht (sinds 0.37.0, de bazenronde), of null; en na hoeveel seconden hij komt. */
  private baas: GolfDeel | null = null;
  private baasMoment = 0;
  /** De baas verschijnt (sinds 0.37.0): SpelScene laat het weten (een melding, een brul, het beeld schudt). */
  baasKomt: ((z: Zombie) => void) | null = null;
  /**
   * De route van sluipers (sinds 0.34.0): dezelfde stromingskaart, maar een vakje in het zicht van een uitkijktoren kost
   * meer. Wordt alleen uitgerekend als er een sluiper om vraagt.
   */
  sluipStroming: Stroming | null = null;
  /** De bomen (zombies lopen eronder door; alleen de stam geeft een klein duwtje). */
  bos: Bos | null = null;
  /** Het kamp: zombies verschijnen buiten zijn bouwgrens (plus een extra afstand). */
  kamp: Kamp | null = null;
  /** Muren: zombies kunnen er niet door en slaan ze kapot. */
  muren: Bouwwerken | null = null;
  /** De stromingskaart (sinds 0.26.0): de route om muren, rivier en bergen heen naar het vuur. */
  stroming: Stroming | null = null;
  /** Het stuk muur onder de held als hij op de muur staat (sinds 0.16.0): daar slaan zombies op in plaats van op hem. */
  stukOnderHeld: () => Bouwwerk | null = () => null;
  /** De overlevenden (sinds 0.17.0): op de grond gaan zombies ook op hen af en slaan ze hen. */
  mensen: () => readonly Prooi[] = () => [];
  raakMens: (wie: Prooi, schade: number, van: Punt) => void = () => {};
  /** De tenten en de andere vaste gebouwen: niemand loopt erdoorheen (sinds 0.11.0). */
  tenten: Tenten | null = null;
  /**
   * De gebouwen die zombies kapot kunnen slaan als ze op hun weg naar het vuur staan (sinds 0.54.0, deel A; besluit Mike),
   * en een klap erop. SpelScene vult het in; zonder lopen ze overal omheen.
   */
  gebouwen: SlaLijst | null = null;
  kijkGebouwen: () => void = () => {};
  raakGebouw: (gebouw: SlaDeel, schade: number) => void = () => {};
  /**
   * Een zombie viel in een val en is dood (sinds 0.53.0, deel J): SpelScene telt hem (ervaring, verslagen), zonder lichaam.
   * Daarna zakt hij de kuil in.
   */
  valDood: ((z: Zombie) => void) | null = null;
  /** Een kolos viel in een val en raakte gewond (sinds 0.54.0): alleen voor het geluid. */
  valGewond: ((z: Zombie) => void) | null = null;
  /** Waar geen zombie mag verschijnen: de bouwgrens van het kamp, en later gebouwen en muren. */
  readonly verboden: VerschijnVerbod[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly diepte: number,
  ) {}

  /**
   * Begin met de golf van deze nacht: de losse zombies komen verspreid over het eerste deel van de nacht. Met een plan
   * (sinds 0.34.0) komen ze van de kanten uit het plan, en komen de groepen uit het plan op hun moment.
   */
  startNacht(nacht: Nacht, plan: NachtPlan | null = null, baas: GolfDeel | null = null): void {
    const { eersteZombieNaSeconden, verspreidOver } = instellingen.nacht;
    this.golfDelen = nacht.golf;
    // De bazenronde (sinds 0.37.0): in deze nacht komt er ook een baas, op een vast moment.
    this.baas = baas;
    this.baasMoment = nacht.duurSeconden * instellingen.bazenronde.moment;
    this.plan = plan;
    this.nachtKlok = 0;
    // De routekaarten alvast klaarzetten (sinds 0.55.0; verdeeld over de eerste beelden): ze zijn bij als de eerste zombie komt.
    this.stroming?.nodig();
    if (plan?.groepen.some((g) => g.sluip)) this.sluipStroming?.nodig();
    this.groepen.length = 0;
    for (const g of plan?.groepen ?? []) this.voegGroepToe(g);
    const los = plan ? losAantal(plan, nacht.aantal) : nacht.aantal;
    this.nogTeGaan = los;
    this.golfKlok = eersteZombieNaSeconden;
    const ruimte = Math.max(0, nacht.duurSeconden * verspreidOver - eersteZombieNaSeconden);
    this.tussen = los > 1 ? ruimte / (los - 1) : 0;
  }

  /** Hoe lang deze nacht al duurt (seconden). */
  get klok(): number {
    return this.nachtKlok;
  }

  /** Een groep zombies die samen komt (uit het plan, of de testknop "Stuur een afleiding"). `na` telt vanaf het begin van de nacht. */
  voegGroepToe(g: Groep): void {
    if (g.aantal <= 0) return;
    const { groepSeconden, sluipSeconden } = instellingen.nachtplan;
    const duur = g.sluip ? sluipSeconden : groepSeconden;
    this.groepen.push({ kant: g.kant, over: g.aantal, klok: g.na - this.nachtKlok, tussen: g.aantal > 1 ? duur / (g.aantal - 1) : 0, sluip: g.sluip, totaal: g.aantal });
  }

  /** Hoeveel zombies van de groepen nog moeten komen. */
  get groepenOver(): number {
    let n = 0;
    for (const g of this.groepen) n += g.over;
    return n;
  }

  /** Van welke kant komt de volgende losse zombie? Naar de verdeling van het plan (zonder plan: van overal). */
  losseKant(): Kant | undefined {
    return this.plan ? gewogen(KANTEN, this.plan.verdeling, Math.random()) : undefined;
  }

  /**
   * Zonsopgang: er komen geen zombies meer bij, en wie er nog is, vlucht naar de rand.
   * Geeft hoeveel zombies er vluchten.
   */
  vlucht(): number {
    this.nogTeGaan = 0;
    this.groepen.length = 0;
    this.baas = null;
    let aantal = 0;
    for (const z of this.lijst) {
      if (!z.actief) continue;
      z.vluchtend = true;
      z.slaat = false;
      aantal++;
    }
    return aantal;
  }

  /** De dag begint: wie nog aan het vluchten is, vervaagt. */
  laatVluchtersGaan(): void {
    for (const z of this.lijst) if (z.actief && z.vluchtend) z.verdwijn();
  }

  /** Alle zombies weg (ook de zombies die nog zouden komen). */
  ruimOp(): void {
    for (const z of this.lijst) if (z.actief) z.slaap();
    this.nogTeGaan = 0;
    this.groepen.length = 0;
    this.baas = null;
  }

  get aantalActief(): number {
    let n = 0;
    for (const z of this.lijst) if (z.actief) n++;
    return n;
  }

  /** De dichtstbijzijnde zombie binnen `bereik` van (x, y), of null. */
  dichtstbij(x: number, y: number, bereik: number, mag?: (z: Zombie) => boolean): Zombie | null {
    let beste: Zombie | null = null;
    let besteAfstand = bereik * bereik;
    for (const z of this.lijst) {
      if (!z.actief || z.vluchtend) continue;
      const afstand = afstandTot(z, x, y);
      // Eerst de afstand, dan pas de (dure) controle of hij mag (zichtlijn langs muren en gebouwen; sinds 0.23.0).
      if (afstand <= besteAfstand && (!mag || mag(z))) {
        besteAfstand = afstand;
        beste = z;
      }
    }
    return beste;
  }

  /**
   * De beste zombie om op te schieten binnen `bereik` (sinds 0.36.0, een instructie van de commandeur): de snelste, de
   * sterkste of die met het minste leven; bij gelijk de dichtstbijzijnde. `mag` (de dure zichtlijn) alleen voor wie
   * de beste zou worden.
   */
  besteDoel(x: number, y: number, bereik: number, keuze: DoelKeuze, mag?: (z: Zombie) => boolean): Zombie | null {
    if (keuze === 'dichtst') return this.dichtstbij(x, y, bereik, mag);
    let beste: Zombie | null = null;
    let besteScore = -Infinity;
    let besteAfstand = Infinity;
    const max = bereik * bereik;
    for (const z of this.lijst) {
      if (!z.actief || z.vluchtend) continue;
      const afstand = afstandTot(z, x, y);
      if (afstand > max) continue;
      const score = doelScore(keuze, z.snelheid, z.leven);
      if (score < besteScore || (score === besteScore && afstand >= besteAfstand)) continue;
      if (mag && !mag(z)) continue;
      beste = z;
      besteScore = score;
      besteAfstand = afstand;
    }
    return beste;
  }

  /**
   * Laat een zombie uit de golf verschijnen (liefst uit het bos, buiten de bouwgrens; met `kant` aan die kant van het
   * kamp, sinds 0.34.0). Geeft de zombie, of null als het maximum bereikt is.
   */
  laatVerschijnen(max: number = instellingen.zombies.maxTegelijk, kant?: Kant, sluip = false, groepKant = -1, deel?: GolfDeel): Zombie | null {
    if (!deel && this.golfDelen.length === 0) return null;
    // Een gegeven soort (sinds 0.37.0: de testknoppen "Stuur een renner", ...), anders een uit de golf.
    const golf = deel ?? kiesSoort(this.golfDelen);
    // Liefst een slapende zombie van dezelfde soort hergebruiken.
    let zombie = this.lijst.find((z) => !z.actief && z.soort === golf.soort) ?? this.lijst.find((z) => !z.actief);
    if (!zombie) {
      if (this.lijst.length >= max) return null;
      zombie = new Zombie(this.scene, this.diepte);
      this.lijst.push(zombie);
    }
    const { x, y } = this.verschijnPlek(kant);
    zombie.wekOp(x, y, golf);
    zombie.sluip = sluip;
    zombie.groepKant = groepKant;
    return zombie;
  }

  /**
   * De baas verschijnt (sinds 0.37.0, de bazenronde): bij voorkeur aan een kant van waar hij recht naar het kamp kan
   * lopen (geen rivier of berg ertussen; muren slaat hij kapot), ook boven het maximum. Hij is meteen gemeld (een groene
   * pijl naar hem), en SpelScene kondigt hem aan.
   */
  laatBaasVerschijnen(deel: GolfDeel): Zombie {
    let zombie = this.lijst.find((z) => !z.actief && z.soort === deel.soort) ?? this.lijst.find((z) => !z.actief);
    if (!zombie) {
      zombie = new Zombie(this.scene, this.diepte);
      this.lijst.push(zombie);
    }
    const { x, y } = this.baasPlek();
    zombie.wekOp(x, y, deel);
    zombie.gemeld = true;
    this.baasKomt?.(zombie);
    return zombie;
  }

  /** Waar de baas verschijnt: een plek aan een (willekeurige) kant met een rechte weg naar het kamp over land. */
  private baasPlek(): Punt {
    const doel = this.kamp ?? { x: kaartMaat.breedte / 2, y: kaartMaat.hoogte / 2 };
    const kanten = [...KANTEN];
    for (let i = kanten.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [kanten[i], kanten[j]] = [kanten[j], kanten[i]];
    }
    for (const kant of kanten) {
      for (let poging = 0; poging < 3; poging++) {
        const plek = this.plekAan(kant);
        if (plek && !landschap.hardTussen(plek.x, plek.y, doel.x, doel.y)) return plek;
      }
    }
    return this.verschijnPlek();
  }

  /** Mag hier een zombie verschijnen? Niet binnen de bouwgrens (plus extra), en later niet vlak naast een gebouw. */
  private magVerschijnen(x: number, y: number): boolean {
    return !this.verboden.some((v) => v.verbiedt(x, y));
  }

  /**
   * Waar verschijnt een nieuwe zombie? Bij voorkeur onder een boom, net buiten de grens voor zombies (zo komen ze
   * uit het bos). Is daar geen bos, dan ergens in een ring rond het kamp (sinds 0.46.0; vroeger vanaf de rand van de
   * kaart, maar die is op de grote kaart te ver weg). Nooit op een plek die verboden is.
   */
  verschijnPlek(kant?: Kant): Punt {
    // Lukt het aan die kant niet (sinds 0.34.0), dan ergens anders; lukt ook dat niet, dan een bredere ring.
    return (kant === undefined ? null : this.plekAan(kant)) ?? this.plekAan(undefined) ?? this.plekAan(undefined, 3) ?? plekAanDeRand();
  }

  /**
   * Een plek om te verschijnen: aan kant `kant` van het kamp (sinds 0.34.0), of overal (undefined). Geeft null als er aan
   * die kant geen plek is (bijvoorbeeld aan de overkant van de rivier zonder brug).
   */
  plekAan(kant: Kant | undefined, ringKeer = 1): Punt | null {
    const { breedte, hoogte } = kaartMaat;
    const midden = this.kamp ?? { x: breedte / 2, y: hoogte / 2 };
    const vanaf = this.kamp ? this.kamp.verschijnVanaf : 0;
    const ring = instellingen.zombies.verschijnBosDiepte * ringKeer;
    const aanKant = kant === undefined ? undefined : (x: number, y: number) => kantVan(x - midden.x, y - midden.y) === kant;
    for (let poging = 0; poging < 8 && this.bos; poging++) {
      const boom = this.bos.willekeurigeBoom(midden.x, midden.y, vanaf, vanaf + instellingen.zombies.verschijnBosDiepte, aanKant);
      if (!boom) break;
      // Ergens onder de kruin, niet precies op de stam.
      const hoek = Math.random() * Math.PI * 2;
      const afstand = boom.kruin * Phaser.Math.FloatBetween(0.2, 0.6);
      const plek = { x: boom.x + Math.cos(hoek) * afstand, y: boom.y + Math.sin(hoek) * afstand };
      if (this.magVerschijnen(plek.x, plek.y) && (!aanKant || aanKant(plek.x, plek.y))) return plek;
    }
    for (let poging = 0; poging < 20; poging++) {
      // Zonder kamp (alleen in sommige tests): vanaf de rand van de kaart, zoals vroeger.
      const plek = !this.kamp ? (kant === undefined ? plekAanDeRand() : plekAanDeRandAan(kant, midden)) : plekInRing(midden, vanaf, ring, kant);
      if (this.magVerschijnen(plek.x, plek.y)) return plek;
    }
    return null;
  }

  /** Eén stap. dt in seconden. Met `schadeAan` uit (testmenu) slaan zombies zonder schade te doen. */
  private hoogTeller = 0;
  /**
   * Telt de beelden (zuinig): zombies ver buiten beeld worden om het beeld bijgewerkt (sinds 0.52.0), en na een nieuwe
   * routekaart zoekt elk beeld maar een deel van de zombies zijn weg opnieuw (sinds 0.55.0).
   */
  private beeld = 0;

  /**
   * De routekaarten bijhouden (sinds 0.55.0): veranderde er iets en loopt er iemand op, dan elk beeld een stukje verder
   * rekenen aan de nieuwe kaart. Eerst de gewone kaart; wat er aan werk over is, gaat naar die van de sluipers.
   */
  private werkKaartenBij(): void {
    const { stroming, sluipStroming } = this;
    stroming?.kijkGebouwen();
    sluipStroming?.kijkGebouwen();
    let werk: number = instellingen.stroming.perBeeld;
    if (stroming) werk = stroming.reken(werk);
    sluipStroming?.reken(werk);
  }

  update(dt: number, held: Held, vuur: Kampvuur, schadeAan: boolean, zicht: Phaser.Geom.Rectangle): ZombieUitkomst {
    this.golf(dt);
    this.kijkGebouwen();
    this.werkKaartenBij();

    // Dezelfde lijst elk beeld hergebruiken (geen nieuw lijstje per beeld: dat geeft opruimpieken).
    const actief = this.actief;
    actief.length = 0;
    for (const z of this.lijst) if (z.actief) actief.push(z);
    // Op een heuvel iets groter (sinds 0.38.0): elke zombie één keer per 8 beelden kijken (zuinig).
    this.hoogTeller = (this.hoogTeller + 1) % 8;
    const heuvelSchaal = instellingen.landschap.heuvelSchaal;
    for (let i = this.hoogTeller; i < actief.length; i += 8) {
      const z = actief[i];
      z.zetHoog(landschap.heuvel(z.x, z.y) ? heuvelSchaal : 1);
    }
    this.beeld = (this.beeld + 1) & 1023;
    const ronde = this.beginRonde(dt, held, vuur, schadeAan, zicht);

    // Sinds 0.56.0 staat het werk per zombie in eigen functies (het stond hier, in één lange functie). De regels zijn
    // dezelfde, maar zo kan de browser ze goed versnellen: een lange functie die maar één keer per beeld draait, viel om en om
    // terug op trage code, en gooide per beeld honderden kB geheugen weg.
    // 1. Doel kiezen en er rechtdoor heen lopen (ook door het bos). Is het vuur uit, dan staat alles stil.
    for (let i = 0; i < actief.length; i++) this.kiesEnLoop(actief[i], ronde);

    // 2. Elkaar licht opzij duwen, zodat ze niet door elkaar heen lopen.
    // Gesorteerd van links naar rechts: dan hoeft elke zombie alleen de
    // buren rechts van hem te bekijken die minder dan twee keer de straal verder staan. Vroeger werden alle paren
    // bekeken; als 200 zombies samenklonterden gaf dat pieken.
    // Sinds 0.37.0 met elk zijn eigen maat: een kleine zombie wordt verder opzij geduwd dan een grote.
    const rij = this.opVolgorde;
    rij.length = 0;
    let grootste = 0;
    for (let i = 0; i < actief.length; i++) {
      const z = actief[i];
      rij.push(z);
      if (z.straal > grootste) grootste = z.straal;
    }
    rij.sort(vanLinks);
    for (let i = 0; i < rij.length; i++) duwBuren(rij, i, grootste, instellingen.zombies.duwKracht);

    // 3. Niet door de held heen (een neergevallen held ligt op de grond: daar lopen ze overheen).
    if (held.levend && !ronde.heldBoven) for (let i = 0; i < actief.length; i++) langsHeld(actief[i], held);

    // 4. Een duwtje bij een stam, niet in het vuur en niet van de kaart. Daarna tekenen en slaan.
    // (Een zombie die dit beeld is overgeslagen, ver buiten beeld, volgende keer.)
    for (let i = 0; i < actief.length; i++) if (!actief[i].overgeslagen) this.duwEnSla(actief[i], ronde);

    return ronde.uitkomst;
  }

  /** Wat dit beeld voor alle zombies hetzelfde is (één keer per beeld bij elkaar gezocht, niet per zombie). */
  private beginRonde(dt: number, held: Held, vuur: Kampvuur, schadeAan: boolean, zicht: Phaser.Geom.Rectangle): Ronde {
    // Zombies horen het wapen van de held: binnen die afstand komen ze op hem af. Verborgen (sinds 0.30.0): een felle
    // lantaarn trekt ze van verder aan, en dan lopen ze sneller op hem af.
    const lok = held.lok;
    // Op de muur raken ze hem niet; ze slaan op het stuk onder hem. Op de grond zien ze hem niet door een muur.
    const heldBoven = held.opMuur;
    // Fakkels in bomen (sinds 0.51.0, verborgen): hooguit onderBoom kleine domme zombies gaan onder zo'n fakkel staan; de
    // rest loopt door. Alleen als er zulke fakkels zijn wordt er geteld (anders kost het niets).
    const tel = this.onderBoomTel;
    tel.clear();
    const boomFakkels = !!this.muren && this.muren.boomFakkels > 0;
    if (boomFakkels) {
      for (const z of this.actief) {
        const l = z.licht;
        if (l?.boom && l.los?.af && z.soort !== 'kolos') tel.set(l.los, (tel.get(l.los) ?? 0) + 1);
      }
    }
    // Zuinig (sinds 0.52.0): een zombie ver buiten beeld wordt maar om het beeld bijgewerkt, met de tijd van twee beelden
    // (de helft van zulke zombies het ene beeld, de andere helft het volgende). Dat zie je niet: hij is ver weg. Hij komt
    // even snel vooruit en slaat even vaak; het scheelt rekenwerk zolang veel zombies nog onderweg zijn.
    const ver = instellingen.zombies.verBuitenBeeld;
    return {
      dt,
      held,
      vuur,
      schadeAan,
      zicht,
      heldBoven,
      onderHeld: heldBoven ? this.stukOnderHeld() : null,
      mensen: this.mensen(),
      jaagAfstand: lok ? Math.max(held.wapen.geluid, lok.afstand) : held.wapen.geluid,
      lokSnel: lok ? lok.snelheid : 1,
      boomFakkels,
      // Vallen (sinds 0.53.0, deel J): alleen als er een af is, wordt er gekeken (anders kost het niets).
      vallen: this.muren && this.muren.vallenVast.length > 0 ? this.muren.vallenVast : null,
      verLinks: zicht.x - ver,
      verRechts: zicht.right + ver,
      verBoven: zicht.y - ver,
      verOnder: zicht.bottom + ver,
      uitkomst: { vuurGedoofd: false, heldDood: false },
    };
  }

  /** Mag hij naar dit licht? Een fakkel in een boom alleen als er nog plek is, of als hij er al heen liep (`oudLos`). */
  private oudLos: Bouwwerk | null = null;
  private readonly magLicht = (l: FakkelLicht) =>
    !l.boom || !l.los || l.los === this.oudLos || (this.onderBoomTel.get(l.los) ?? 0) < instellingen.fakkel.onderBoom;

  /** 1. Eén zombie: een doel kiezen en er rechtdoor heen lopen (ook door het bos). Is het vuur uit, dan staat hij stil. */
  private kiesEnLoop(z: Zombie, ronde: Ronde): void {
    const { dt, held, vuur, heldBoven, mensen, jaagAfstand, lokSnel, boomFakkels, vallen } = ronde;
    const { zichtSeconden } = instellingen.zombies;
    // Sinds 0.37.0 heeft elke zombie zijn eigen maat (z.straal): de ringen hieronder zijn zonder zijn straal.
    const vuurBots = instellingen.kampvuur.botsStraal;
    const heldStraal = held.straal;
    const mensAfstand = instellingen.overlevenden.lokAfstand;
    const mensStraal = instellingen.overlevenden.straal;
    const fakkelHalf = instellingen.fakkel.maat / 2;
    const { lokAfstand, vuurVoorrang, langsAfstand, onderAfstand } = instellingen.fakkel;
    const { nieuweKaartBeelden } = instellingen.stroming;
    const tel = this.onderBoomTel;
    z.overgeslagen = false;
    z.stapTijd = dt;
    if (!vuur.brandt) {
      z.onderBoom = false;
      z.slaat = false;
      return;
    }
    if (((z.nummer + this.beeld) & 1) === 1 && (z.x < ronde.verLinks || z.x > ronde.verRechts || z.y < ronde.verBoven || z.y > ronde.verOnder)) {
      // (Hij houdt wat hij deed: slaan, onder een boom staan.)
      z.overgeslagen = true;
      z.wachtTijd += dt;
      return;
    }
    z.onderBoom = false;
    // De tijd voor deze stap: dit beeld, plus wat hij nog moest inhalen.
    const zdt = dt + z.wachtTijd;
    z.wachtTijd = 0;
    z.stapTijd = zdt;
    if (z.vluchtend) {
      // Weg van het kamp, recht naar de rand.
      const wx = z.x - vuur.x;
      const wy = z.y - vuur.y;
      const lengte = Math.sqrt(wx * wx + wy * wy) || 1;
      const richting = { x: wx / lengte, y: wy / lengte };
      const stap = z.snelheid * instellingen.zombies.vluchtSnelheid * zdt;
      z.x += richting.x * stap;
      z.y += richting.y * stap;
      z.hoek = Math.atan2(richting.y, richting.x);
      z.slaat = false;
      return;
    }
    // Een kolos in een val (sinds 0.53.0, deel J): tot hij eruit geklommen is, staat hij stil (en slaat niet).
    if (z.inVal) {
      z.klimKlok -= zdt;
      z.slaat = false;
      if (z.klimKlok > 0) return;
      z.uitVal = z.inVal;
      z.inVal = null;
    }
    let naarHeld = held.levend && (held.x - z.x) ** 2 + (held.y - z.y) ** 2 < jaagAfstand * jaagAfstand;
    // Een paar keer per seconde (niet elk beeld): ziet hij de held, of staat er een muur tussen? En is er een
    // overlevende op de grond vlakbij die hij ziet?
    z.zichtKlok -= zdt;
    if (z.zichtKlok <= 0) {
      z.zichtKlok += zichtSeconden;
      // Zicht gaat ook niet door een berg (sinds 0.26.0).
      z.zietHeld =
        !naarHeld || ((heldBoven || !this.muren || !this.muren.muurTussen(z.x, z.y, held.x, held.y)) && !landschap.bergTussen(z.x, z.y, held.x, held.y));
      z.prooi = mensen.length > 0 ? this.zoekProoi(z, mensen, mensAfstand) : null;
      // Verborgen (sinds 0.19.0): een domme zombie loopt naar licht in de buurt (een fakkel), niet naar het vuur.
      // Sinds 0.26.4: is het kampvuur dichtbij, dan gaat dat voor; alleen een fakkel waar hij vlak langs loopt telt nog.
      // Een sluiper (sinds 0.34.0) laat zich niet door licht lokken: hij wil juist niet gezien worden.
      if (this.muren && zombieSoorten[z.soort].lichtLokt && !z.sluip) {
        const vuurDichtbij = (vuur.x - z.x) ** 2 + (vuur.y - z.y) ** 2 < vuurVoorrang * vuurVoorrang;
        // (Een kolos gaat altijd naar een fakkel in een boom: hij slaat hem eruit. Sinds 0.51.0.)
        const klein = boomFakkels && z.soort !== 'kolos';
        const oud = z.licht;
        const oudLos = (this.oudLos = oud?.los ?? null);
        z.licht = this.muren.lichtBij(z.x, z.y, vuurDichtbij ? langsAfstand : lokAfstand, klein ? this.magLicht : undefined);
        if (klein && z.licht?.los !== oudLos) {
          if (oud?.boom && oudLos) tel.set(oudLos, Math.max(0, (tel.get(oudLos) ?? 1) - 1));
          const nieuw = z.licht?.boom ? z.licht.los : null;
          if (nieuw) tel.set(nieuw, (tel.get(nieuw) ?? 0) + 1);
        }
      } else z.licht = null;
      // Kan hij recht naar het vuur (sinds 0.26.0)? Zo niet, dan volgt hij de stromingskaart. Een sluiper (sinds 0.34.0)
      // volgt zijn eigen route zodra er uitkijktorens zijn (recht lopen zou hem door hun zicht kunnen brengen).
      // De baas (sinds 0.37.0) walst door muren: hij loopt recht op het vuur af, alleen om rivier en bergen heen.
      const kaart = z.sluip && this.sluipStroming ? this.sluipStroming : this.stroming;
      if (z.soort === 'baas') z.vrijeWeg = !landschap.hardTussen(z.x, z.y, vuur.x, vuur.y);
      else z.vrijeWeg = !kaart || (!(z.sluip && kaart.extraKosten) && kaart.rechtVrij(z.x, z.y, vuur.x, vuur.y));
    }
    naarHeld = naarHeld && z.zietHeld;
    const prooi = !naarHeld && z.prooi && z.prooi.leven > 0 && !z.prooi.opMuur ? z.prooi : null;
    // Een fakkel die al kapot is (een losse, of het stuk muur waar hij op stond), telt niet meer.
    const licht = !naarHeld && !prooi && z.licht && (z.licht.los ?? z.licht.stuk)?.af ? z.licht : null;
    z.doel = naarHeld ? 'held' : prooi ? 'mens' : licht ? 'licht' : 'vuur';
    const doel: Punt = naarHeld ? held : prooi ?? licht ?? vuur;
    // Een fakkel in een boom (sinds 0.51.0): een kleine zombie blijft eronder staan (onder de kruin); een kolos loopt tot
    // de stam en slaat hem eruit.
    const onder = !!licht?.boom && z.soort !== 'kolos';
    const naarLicht = licht ? (licht.boom ? (onder ? onderAfstand - z.straal : 10) : licht.los ? fakkelHalf : -z.straal) : 0;
    const ring = z.straal + (naarHeld ? heldStraal : prooi ? mensStraal : licht ? naarLicht : vuurBots);
    const dx = doel.x - z.x;
    const dy = doel.y - z.y;
    const afstand = Math.sqrt(dx * dx + dy * dy);
    // Sloeg hij vorig beeld op een muur (of een gebouw, sinds 0.54.0), dan wil hij nu niet lopen (dat is geen vastzitten).
    if (z.slaatGebouw && (z.doel !== 'vuur' || !z.gebouw || z.gebouw.weg)) z.slaatGebouw = false;
    const sloegMuur = z.muur !== null || z.slaatGebouw;
    z.slaat = afstand <= ring + 1.5;
    // Onder een fakkel in een boom: stil blijven staan (niet slaan, niet lopen).
    if (onder && z.slaat) {
      z.slaat = false;
      z.onderBoom = true;
    }
    // Vastzitten (sinds 0.24.1): komt hij een tijdje nauwelijks vooruit, dan even schuin om het obstakel heen.
    const omweg = volgVoortgang(z.voortgang, z.x, z.y, !z.slaat && !sloegMuur && afstand > ring + 4, z.snelheid, zdt);
    if (!z.slaat && !z.onderBoom && !z.slaatGebouw && afstand > 0.01) {
      // Op een held met een felle lantaarn af: sneller (verborgen, sinds 0.30.0).
      // (Op een weg sneller, sinds 0.49.0, deel I: zombies ook. In een droge gracht trager, sinds 0.50.0: hij klimt erdoor.)
      const snel = (naarHeld ? z.snelheid * lokSnel : z.snelheid) * (this.muren ? this.muren.zombieFactor(z.x, z.y) : 1);
      // Kan hij niet recht naar het vuur, dan langs de stromingskaart (om rivier, bergen en muren heen; sinds 0.26.0).
      let naar: Punt = doel;
      const st = z.sluip && this.sluipStroming ? this.sluipStroming : this.stroming;
      if (st && z.doel === 'vuur' && !z.vrijeWeg) {
        // Alleen opnieuw zoeken als hij in een ander vakje staat of er een nieuwe kaart is. (Bij een nieuwe kaart niet
        // allemaal in hetzelfde beeld, sinds 0.55.0: elk beeld een deel van de zombies.)
        st.nodig();
        const v = st.vakVan(z.x, z.y);
        if (v !== z.routeVak || (z.routeKeer !== st.keer && (z.nummer + this.beeld) % nieuweKaartBeelden === 0)) {
          z.routeVak = v;
          z.routeKeer = st.keer;
          z.routeGoed = st.volgende(z.x, z.y, z.route);
        }
        if (z.routeGoed) naar = z.route;
      }
      // Staat er een gebouw in de weg? Sinds 0.54.0 (deel A) beslist hij op weg naar het vuur: midden op zijn weg, dan slaat
      // hij zich erdoorheen (rechtdoor); hoeft hij maar een stapje opzij, dan eerst naar een hoek ervan. Wat niet kapot
      // kan, en voor wie iets anders wil (de held, licht) of een sluiper is: altijd eromheen.
      let langsTent: Punt = naar;
      if (this.gebouwen && z.doel === 'vuur' && !z.sluip) {
        langsTent = this.gebouwen.kies(z, naar, instellingen.zombies.gebouwOpzij, omweg) ?? omwegVan(this.gebouwen.hard, z, naar, z.straal) ?? naar;
      } else {
        z.gebouw = null;
        if (this.tenten) langsTent = this.tenten.omweg(z, naar, z.straal, false);
      }
      // Een sluiper (sinds 0.53.0, deel J) loopt om een val heen; een domme zombie loopt er gewoon in.
      const via = z.sluip && vallen ? (omwegVan(vallen, z, langsTent, z.straal) ?? langsTent) : langsTent;
      if (via !== doel || omweg) {
        const vx = via.x - z.x;
        const vy = via.y - z.y;
        const lengte = Math.sqrt(vx * vx + vy * vy) || 1;
        const stap = Math.min(snel * zdt, lengte);
        const r = stuurRichting(z.voortgang, vx / lengte, vy / lengte);
        z.x += r.x * stap;
        z.y += r.y * stap;
        if (naar !== doel) z.hoek = Math.atan2(vy, vx);
      } else {
        const stap = Math.min(snel * zdt, afstand - ring);
        z.x += (dx / afstand) * stap;
        z.y += (dy / afstand) * stap;
      }
    }
    if (afstand > 0.01 && (z.vrijeWeg || z.doel !== 'vuur')) z.hoek = Math.atan2(dy, dx);
    z.duw(zdt);
  }

  /** 4. Eén zombie: een duwtje bij een stam, niet in het vuur en niet van de kaart. Daarna tekenen en slaan. */
  private duwEnSla(z: Zombie, ronde: Ronde): void {
    const { held, vuur, schadeAan, zicht, heldBoven, onderHeld, vallen, uitkomst } = ronde;
    const vuurBots = instellingen.kampvuur.botsStraal;
    const { vol: valVol, maat: valMaat, kolosKlimSeconden: kolosKlim, kolosSchade: kolosDeel } = instellingen.val;
    const zdt = z.stapTijd;
    const straal = z.straal;
    const rand = straal + 2;
    const vuurRing = vuurBots + straal;
    this.bos?.duwWeg(z);
    this.tenten?.duwWeg(z, straal, false);
    // Niet door rivier of berg (sinds 0.26.0).
    landschap.duwUit(z, straal);
    // Een val (sinds 0.53.0, deel J): een domme zombie valt erin en is dood, een kolos raakt gewond en klimt eruit (stap 1),
    // een sluiper loopt eromheen, de baas loopt eroverheen. Een volle val: iedereen loopt eroverheen.
    if (vallen && this.muren && !z.vluchtend) {
      if (z.inVal) {
        z.x = z.inVal.x;
        z.y = z.inVal.y;
      } else if (z.sluip) {
        duwWegVan(vallen, z, straal);
      } else if (z.soort !== 'baas') {
        if (z.uitVal && (z.uitVal.x - z.x) ** 2 + (z.uitVal.y - z.y) ** 2 > valMaat * valMaat) z.uitVal = null;
        const val = this.muren.valOnder(z.x, z.y, z.uitVal);
        const reactie = val ? valReactie(z.soort, z.sluip, val, valVol) : 'over';
        let dood = reactie === 'dood';
        if (val && reactie === 'klimt') {
          z.inVal = val;
          z.klimKlok = kolosKlim;
          z.x = val.x;
          z.y = val.y;
          z.slaat = false;
          // De spiesen kosten hem een deel van zijn leven (sinds 0.54.0). Was hij al zo gewond dat hij dat niet haalt, dan
          // blijft hij liggen, net als een domme zombie.
          dood = z.prik(kolosSchade(z.volLeven, kolosDeel));
          if (!dood) this.valGewond?.(z);
        }
        if (val && dood) {
          this.muren.valtErin(val);
          this.valDood?.(z);
          z.valIn(val.x, val.y);
          return;
        }
      }
    }
    // Over een brug lopen slaat hem langzaam kapot (sinds 0.26.0): één klap per seconde, niet elk beeld.
    if (schadeAan && this.muren && landschap.aantalBruggen > 0 && landschap.opBrug(z.x, z.y)) {
      z.brugKlok += zdt;
      if (z.brugKlok >= 1) {
        z.brugKlok -= 1;
        const brug = this.muren.brugOp(z.x, z.y);
        if (brug) this.muren.raak(brug, instellingen.brug.trapSchade);
      }
    }
    const dx = z.x - vuur.x;
    const dy = z.y - vuur.y;
    const afstand = Math.sqrt(dx * dx + dy * dy);
    if (afstand < vuurRing) {
      const nx = afstand > 0.001 ? dx / afstand : 1;
      const ny = afstand > 0.001 ? dy / afstand : 0;
      z.x = vuur.x + nx * vuurRing;
      z.y = vuur.y + ny * vuurRing;
    }
    z.x = Phaser.Math.Clamp(z.x, straal, kaartMaat.breedte - straal);
    z.y = Phaser.Math.Clamp(z.y, straal, kaartMaat.hoogte - straal);
    // Niet door een muur: blijft ervoor staan en slaat erop (slim eromheen lopen komt later, K16).
    // (Ook niet door een munitiekist, sinds 0.51.0: die slaat hij kapot. Mensen lopen eroverheen.)
    z.muur = this.muren?.duwWeg(z, straal) ?? this.muren?.kistTegen(z, straal) ?? null;
    // Bij de held op de muur: ze slaan op het stuk onder hem.
    if (onderHeld && z.slaat && z.doel === 'held') z.muur ??= onderHeld;
    if (z.muur && !z.vluchtend) {
      z.slaat = true;
      z.hoek = Math.atan2(z.muur.y - z.y, z.muur.x - z.x);
    }
    // Een gebouw op zijn weg naar het vuur (sinds 0.54.0): staat hij ertegenaan, dan slaat hij erop (is hij al bij het
    // vuur, dan gaat dat voor).
    const gebouw = z.gebouwDoor && z.doel === 'vuur' && !z.slaat && !z.vluchtend && !z.inVal ? z.gebouw : null;
    z.slaatGebouw = !!gebouw && !gebouw.weg && tegenGebouw(gebouw.deel, z, straal + 3);
    if (gebouw && z.slaatGebouw) {
      z.slaat = true;
      z.hoek = kijkNaar(gebouw.deel, z);
    }

    const marge = 40;
    const inBeeld = z.x > zicht.x - marge && z.x < zicht.right + marge && z.y > zicht.y - marge && z.y < zicht.bottom + marge;
    z.teken(zdt, vuur.brandt && !z.slaat && !z.onderBoom, inBeeld);
    if (z.vluchtend) {
      // Aan de rand, of uit beeld: weg (geen lichaam, geen buit). Wat je niet ziet, hoeft niet helemaal tot de rand te lopen.
      const aanRand = z.x <= rand || z.y <= rand || z.x >= kaartMaat.breedte - rand || z.y >= kaartMaat.hoogte - rand;
      // (Zonder elk beeld een nieuw vierkant te maken.)
      const uitBeeld = z.x + 30 <= zicht.x || z.x - 30 >= zicht.right || z.y + 30 <= zicht.y || z.y - 30 >= zicht.bottom;
      if (aanRand || uitBeeld) z.verdwijn();
      return;
    }

    if (!z.slaat) return;
    z.klapKlok -= zdt;
    if (z.klapKlok > 0) return;
    z.klapKlok += 1 / z.klappenPerSeconde;
    z.klap();
    if (!schadeAan) return;
    if (z.muur) {
      // Op een muur (of poort, toren) slaat hij met zijn muurschade (sinds 0.37.0: een kolos en de baas veel harder).
      this.muren?.raak(z.muur, z.muurSchade);
    } else if (gebouw && z.slaatGebouw) {
      this.raakGebouw(gebouw, z.muurSchade);
    } else if (z.doel === 'held') {
      if (!heldBoven && held.raak(z.schade)) uitkomst.heldDood = true;
    } else if (z.doel === 'mens' && z.prooi) {
      this.raakMens(z.prooi, z.schade, z);
    } else if (z.doel === 'licht') {
      // Een losse fakkel kapotslaan. Bij een muurfakkel staat hij tegen de muur (z.muur, hierboven). Een fakkel in een
      // boom (sinds 0.51.0) slaat alleen een kolos eruit.
      if (z.licht?.los && (!z.licht.boom || z.soort === 'kolos')) this.muren?.raak(z.licht.los, z.muurSchade);
    } else if (vuur.raak(z.schade)) {
      uitkomst.vuurGedoofd = true;
    }
  }

  /** De dichtstbijzijnde overlevende op de grond binnen `bereik` die hij ziet (geen muur ertussen), of null. */
  private zoekProoi(z: Zombie, mensen: readonly Prooi[], bereik: number): Prooi | null {
    let beste: Prooi | null = null;
    let afstand = bereik * bereik;
    for (const m of mensen) {
      if (m.leven <= 0 || m.opMuur) continue;
      const d = (m.x - z.x) ** 2 + (m.y - z.y) ** 2;
      if (d < afstand && !this.muren?.muurTussen(z.x, z.y, m.x, m.y) && !landschap.bergTussen(z.x, z.y, m.x, m.y)) {
        afstand = d;
        beste = m;
      }
    }
    return beste;
  }

  /** De golf: één voor één een nieuwe zombie, en de groepen op hun moment (sinds 0.34.0). */
  private golf(dt: number): void {
    this.nachtKlok += dt;
    if (this.baas && this.nachtKlok >= this.baasMoment) {
      const deel = this.baas;
      this.baas = null;
      this.laatBaasVerschijnen(deel);
    }
    for (let i = this.groepen.length - 1; i >= 0; i--) {
      const g = this.groepen[i];
      g.klok -= dt;
      // (Hooguit een paar per beeld: zo blijft het zuinig, ook bij een grote groep.)
      // Een grote groep (geen sluipers) van een kant met een verkenner is gemeld (sinds 0.35.0): hij ziet alleen groepen
      // van minstens verkenner.zietVanaf.
      const gezien = !g.sluip && g.totaal >= instellingen.verkenner.zietVanaf && !!this.verkend?.(g.kant);
      for (let n = 0; n < 3 && g.klok <= 0 && g.over > 0; n++) {
        const z = this.laatVerschijnen(undefined, g.kant, g.sluip, g.sluip ? -1 : g.kant);
        if (!z) {
          g.klok = 0.25; // maximum bereikt: straks nog eens proberen
          break;
        }
        if (gezien) z.gemeld = true;
        g.over--;
        g.klok += g.tussen;
      }
      if (g.over <= 0) this.groepen.splice(i, 1);
    }
    if (this.nogTeGaan <= 0) return;
    this.golfKlok -= dt;
    if (this.golfKlok > 0) return;
    if (this.laatVerschijnen(undefined, this.losseKant())) {
      this.nogTeGaan--;
      this.golfKlok += this.tussen;
    } else {
      this.golfKlok = 0.25; // maximum bereikt: straks nog eens proberen
    }
  }
}

/** 2. Zombie i en zijn buren rechts van hem (`rij` staat van links naar rechts) duwen elkaar licht opzij. */
function duwBuren(rij: readonly Zombie[], i: number, grootste: number, duwKracht: number): void {
  const a = rij[i];
  const verst = a.straal + grootste;
  for (let j = i + 1; j < rij.length; j++) {
    const b = rij[j];
    const dx = b.x - a.x;
    if (dx >= verst) break;
    const minimaal = a.straal + b.straal;
    const dy = b.y - a.y;
    if (dx >= minimaal || dy >= minimaal || dy <= -minimaal) continue;
    const afstand = Math.sqrt(dx * dx + dy * dy);
    if (afstand >= minimaal) continue;
    const nx = afstand > 0.001 ? dx / afstand : Math.cos(i);
    const ny = afstand > 0.001 ? dy / afstand : Math.sin(i);
    const duw = (minimaal - afstand) * duwKracht;
    const deelA = b.straal / minimaal;
    a.x -= nx * duw * deelA;
    a.y -= ny * duw * deelA;
    b.x += nx * duw * (1 - deelA);
    b.y += ny * duw * (1 - deelA);
  }
}

/** 3. Eén zombie loopt niet door de held heen. */
function langsHeld(z: Zombie, held: Held): void {
  const heldRing = held.straal + z.straal;
  const dx = z.x - held.x;
  const dy = z.y - held.y;
  const afstand = Math.sqrt(dx * dx + dy * dy);
  if (afstand >= heldRing) return;
  const nx = afstand > 0.001 ? dx / afstand : 1;
  const ny = afstand > 0.001 ? dy / afstand : 0;
  if (z.doel === 'held') {
    z.x = held.x + nx * heldRing;
    z.y = held.y + ny * heldRing;
  } else {
    // Op weg naar het vuur: een klein zijstapje, zodat hij erlangs loopt.
    const kant = Math.sign(Math.cos(z.hoek) * ny - Math.sin(z.hoek) * nx) || 1;
    z.x = held.x + nx * heldRing - Math.sin(z.hoek) * kant * 1.5;
    z.y = held.y + ny * heldRing + Math.cos(z.hoek) * kant * 1.5;
  }
}

/**
 * De afstand (in het kwadraat) van (x, y) tot zombie z. Bij een grote zombie (sinds 0.37.0: kolos, baas) tot zijn rand
 * in plaats van zijn midden, zodat je hem van even ver raakt als een loper; bij een loper precies als vroeger.
 */
function afstandTot(z: Zombie, x: number, y: number): number {
  const kwadraat = (z.x - x) ** 2 + (z.y - y) ** 2;
  const extra = z.straal - instellingen.zombies.straal;
  if (extra <= 0) return kwadraat;
  const d = Math.max(0, Math.sqrt(kwadraat) - extra);
  return d * d;
}

/** Kies een soort uit de golf, naar verhouding van hun "deel". */
function kiesSoort(delen: readonly GolfDeel[]): GolfDeel {
  const totaal = delen.reduce((som, d) => som + d.deel, 0);
  let lot = Math.random() * totaal;
  for (const d of delen) {
    lot -= d.deel;
    if (lot < 0) return d;
  }
  return delen[delen.length - 1];
}

/**
 * Een willekeurige plek vlak binnen de rand van de kaart aan kant `kant` van `midden` (sinds 0.34.0): een lijn vanaf het
 * midden, ergens binnen die kant, tot aan de rand.
 */
function plekAanDeRandAan(kant: Kant, midden: Punt): Punt {
  const binnen = instellingen.zombies.straal + 8;
  const { breedte, hoogte } = kaartMaat;
  const hoek = hoekVan(kant) + (Math.random() - 0.5) * (Math.PI / 2) * 0.98;
  const dx = Math.cos(hoek);
  const dy = Math.sin(hoek);
  let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (breedte - binnen - midden.x) / dx);
  if (dx < -1e-6) t = Math.min(t, (binnen - midden.x) / dx);
  if (dy > 1e-6) t = Math.min(t, (hoogte - binnen - midden.y) / dy);
  if (dy < -1e-6) t = Math.min(t, (binnen - midden.y) / dy);
  if (!Number.isFinite(t) || t < 0) t = 0;
  return { x: midden.x + dx * t, y: midden.y + dy * t };
}

/**
 * Een willekeurige plek in de ring rond het kamp (sinds 0.46.0): tussen `vanaf` en `vanaf + breedte` van het midden,
 * aan kant `kant` (of overal), binnen de kaart. Zo zijn zombies zonder bos in de buurt toch op tijd bij het kamp.
 */
function plekInRing(midden: Punt, vanaf: number, breedte: number, kant: Kant | undefined): Punt {
  const binnen = instellingen.zombies.straal + 8;
  const { breedte: kaartB, hoogte: kaartH } = kaartMaat;
  const hoek = kant === undefined ? Math.random() * Math.PI * 2 : hoekVan(kant) + (Math.random() - 0.5) * (Math.PI / 2) * 0.98;
  const afstand = vanaf + Math.random() * breedte;
  return {
    x: Phaser.Math.Clamp(midden.x + Math.cos(hoek) * afstand, binnen, kaartB - binnen),
    y: Phaser.Math.Clamp(midden.y + Math.sin(hoek) * afstand, binnen, kaartH - binnen),
  };
}

/** Een willekeurige plek vlak binnen de rand van de kaart (als er geen bos is om uit te komen). */
function plekAanDeRand(): Punt {
  const binnen = instellingen.zombies.straal + 8;
  const { breedte, hoogte } = kaartMaat;
  const langs = Math.random();
  switch (Phaser.Math.Between(0, 3)) {
    case 0:
      return { x: binnen + langs * (breedte - 2 * binnen), y: binnen };
    case 1:
      return { x: breedte - binnen, y: binnen + langs * (hoogte - 2 * binnen) };
    case 2:
      return { x: binnen + langs * (breedte - 2 * binnen), y: hoogte - binnen };
    default:
      return { x: binnen, y: binnen + langs * (hoogte - 2 * binnen) };
  }
}
