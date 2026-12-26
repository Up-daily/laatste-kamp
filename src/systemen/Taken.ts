// Dagwerk van overlevenden met een taak (sinds 0.21.0, takensysteem deel 1).
// - Houthakker (houthakkershut): haalt eerst een hakbijl (uit de hut, waar de held er een afgaf, of uit de wapenkamer).
//   Hakt dan bomen in de buurt van de hut, pakt de stammen op en brengt ze naar een opslag met plek. Is er geen opslag
//   (of zijn ze allemaal vol), dan legt hij ze bij de hut neer; ligt daar al een stapeltje, dan wacht hij.
// - Bouwer (werkplaats): zoekt een bouwtekening die nog iets nodig heeft. Hout haalt hij uit een opslag (of hij pakt
//   een losse stam op), lappen haalt hij bij de werkplaats uit de gezamenlijke voorraad (de lappen van het kamp).
//   Hij legt ze bij de tekening, zoals de held. Bouwers houden rekening met wat een andere bouwer al brengt.
//   Is er geen tekening meer af te maken, dan herstelt hij beschadigde bouwwerken met hout uit de opslag (sinds 0.24.0):
//   eerst wat het meest beschadigd is (het dichtst bij kapot), bij gelijke schade wat het dichtst bij het vuur staat.
// - Looter (verzamelpost): doorzoekt de lichamen van de vorige nacht in de buurt van de post en brengt de buit weg:
//   eten naar de proviand, kogels, wapens en gereedschap naar de wapenkamer, lappen en munten naar de verzamelpost
//   (het kamp). Zonder wapenkamer laat hij kogels, wapens en gereedschap in het lichaam.
// - Bewaker (barak, sinds 0.55.0): slaapt overdag, en vult tussen 18:00 en 22:00 (na het eten) de munitiekisten bij uit de
//   wapenkamer. Overdag doet een bouwer dat.
// - Steenhouwer (steengroeve, sinds 0.49.0): haalt een houweel (sinds 0.58.0; uit de groeve of de voorraad), hakt blokken
//   steen uit de rotsen bij de groeve (die raken op), pakt ze op (hooguit steengroeve.draagSteen) en brengt ze naar een opslag met plek voor steen.
//   Is die er niet, dan legt hij ze bij de groeve neer; ligt daar al een stapeltje, dan wacht hij.
// - Kan hij er komen (sinds 0.55.0)? Hij kiest alleen werk waar een weg naartoe is (het looprooster weet dat meteen). Komt
//   hij onderweg toch niet verder, dan zoekt hij eerst een paar keer een nieuwe route; pas daarna geeft hij het op, en na
//   een poosje probeert hij het opnieuw (onderweg.ts). Wat hij niet kwijt kan, legt hij neer: er verdwijnt niets.
// - Zuinig: kiezen wat hij gaat doen gebeurt alleen als hij klaar is met een stap, of bij een beslissing (een paar keer
//   per seconde, buiten beeld minder vaak; zie Overlevenden). Elk beeld loopt alleen het klokje van de stap waar hij is.

import { instellingen } from '../config/instellingen';
import { verzameling } from './verzameling';
import { trede, wapenVan, type Voorwerp, type VoorwerpNaam } from './voorwerpen';
import { haalVoorwerpen, heeftVoorwerp, houweelKeer, rugtasPlekken, slechtste, tel, type VoorraadPlek } from './uitrusting';
import { isVol, pastErbij, type Last } from './draagruimte';
import { Lichamen } from './Lichamen';
import type { Boom, Bos } from './Bos';
import type { Stam, Stammen } from './Stammen';
import { stofVan, type Bouwwerk, type Bouwwerken } from './Bouwwerken';
import { maatVan } from './gebouwMaat';
import type { Lichaam } from './Lichamen';
import type { Proviand } from './Proviand';
import type { HerstelDoel, Herstellen } from './Herstellen';
import type { Overlevende } from './Overlevenden';
import { wereld, type Gedraaid } from './draai';
import { baanVan, isHuis, isTaak } from './taaksoort';
import { schrootBuit } from './omroep';
import type { Bessen, Struik } from './Bessen';
import { vol } from './struiken';
import { herstelPer, minstePer, type HerstelStof } from './herstel';
import { magBouwen, magHerstellen, zoektBessen, zoektLichamen } from './werkModus';
import type { Rots } from './Rotsen';

interface Punt {
  x: number;
  y: number;
}

/** Wat een werker nu doet. `klok` telt de seconden op de plek zelf. */
export type WerkStap =
  | { soort: 'bijlHalen'; van: VoorraadPlek }
  | { soort: 'hamerHalen'; van: VoorraadPlek }
  | { soort: 'schepHalen'; van: VoorraadPlek }
  | { soort: 'houweelHalen'; van: VoorraadPlek }
  | { soort: 'graven'; plan: Bouwwerk; klok: number }
  | { soort: 'hakken'; boom: Boom; klok: number }
  | { soort: 'rotsHakken'; rots: Rots; klok: number }
  | { soort: 'steenWegbrengen'; naar: Bouwwerk | null; klok: number }
  | { soort: 'oppakken'; stam: Stam; klok: number }
  | { soort: 'wegbrengen'; naar: Bouwwerk | null; klok: number }
  | { soort: 'halen'; van: Bouwwerk; stof: 'hout' | 'lappen' | 'steen'; aantal: number; klok: number }
  | { soort: 'bouwen'; plan: Bouwwerk; klok: number }
  | { soort: 'herstellen'; doel: HerstelDoel; klok: number }
  | { soort: 'looten'; lichaam: Lichaam; klok: number }
  | { soort: 'plukken'; struik: Struik; klok: number }
  | { soort: 'afgeven'; naar: 'proviand' | 'post'; klok: number }
  | { soort: 'afgeven'; naar: 'wapenkamer'; wk: Bouwwerk; klok: number }
  | { soort: 'afgeven'; naar: 'opslag'; opslag: Bouwwerk; klok: number }
  | { soort: 'kogelsHalen'; van: Bouwwerk; kist: Bouwwerk; klok: number }
  | { soort: 'kogelsBrengen'; naar: Bouwwerk; klok: number }
  | { soort: 'wachten' };

/** Wat een looter van een lichaam meeneemt. */
export interface Buit {
  eten: number;
  kogels: number;
  lappen: number;
  munten: number;
  bijlen: number;
  pistolen: number;
  /** Sinds 0.31.0. */
  radios: number;
  /** Sinds 0.32.0: schroot (naar de teller, zoals munten). */
  schroot: number;
  /** Sinds 0.38.0: uit zoveel lichamen heeft hij deze ronde buit (sinds 0.42.0 tot zijn draagruimte vol is). */
  lichamen?: number;
}

export function legeBuit(): Buit {
  return { eten: 0, kogels: 0, lappen: 0, munten: 0, bijlen: 0, pistolen: 0, radios: 0, schroot: 0, lichamen: 0 };
}

/**
 * Wat de overlevenden vandaag gevonden hebben (sinds 0.30.0): het overzicht "Dit is er vandaag gevonden" aan het eind
 * van de dag, in plaats van een melding per vondst. Hakbijlen en pistolen met hun zeldzaamheid.
 */
export interface DagVondst {
  eten: number;
  kogels: number;
  lappen: number;
  munten: number;
  /** Sinds 0.32.0. */
  schroot: number;
  voorwerpen: Voorwerp[];
}

export function legeDagVondst(): DagVondst {
  return { eten: 0, kogels: 0, lappen: 0, munten: 0, schroot: 0, voorwerpen: [] };
}

/** Is er iets gevonden? */
export function heeftVondst(v: DagVondst): boolean {
  return v.eten + v.kogels + v.lappen + v.munten + v.schroot + v.voorwerpen.length > 0;
}

/** Wat het dagwerk van de rest van het spel nodig heeft (SpelScene vult het in). */
export interface TakenWereld {
  bos: Bos;
  stammen: Stammen;
  bouw: Bouwwerken;
  lichamen: Lichamen;
  proviand: Proviand;
  /** Herstellen (sinds 0.24.0): beschadigde bouwwerken. */
  herstellen: Herstellen;
  /** Het kampvuur (voor de volgorde bij herstellen: bij gelijke schade het dichtst bij het vuur eerst). */
  vuur?: Punt;
  /** De bessenstruiken (sinds 0.43.0): looters met "Bessen" of "Beide" plukken ze. */
  bessen?: Bessen;
  /** Is er een weg van `van` naar `naar` (sinds 0.55.0; goedkoop: het looprooster weet dat zonder te zoeken)? */
  kanKomen?: (van: Punt, naar: Punt) => boolean;
  /** Eén slag met de bijl op een boom (snippers, geluid; valt hij om, dan komen er stammen). */
  hak: (boom: Boom, van: Punt) => void;
  /** Je ziet hem zwaaien met zijn bijl (sinds 0.23.0). */
  zwaai: (o: Overlevende) => void;
  /** De gezamenlijke lappen (sinds 0.23.0: die in de opslag). */
  lappen: () => number;
  neemLappen: (aantal: number, bij: Punt, opslag?: Bouwwerk) => number;
  geefLappen: (aantal: number, bij: Punt) => void;
  /** Munten naar de teller (vanaf x, y). */
  geefMunten: (aantal: number, x: number, y: number) => void;
  /** Schroot naar de teller (sinds 0.32.0), en de nacht van nu (schroot zit pas vanaf schroot.vanafNacht in lichamen). */
  geefSchroot?: (aantal: number) => void;
  /** Zoveel lappen of schroot past er nog in de opslagen (sinds 0.58.0; zonder opslag geen grens). */
  plekInOpslag?: (soort: 'lappen' | 'schroot') => number;
  nacht?: () => number;
  /**
   * Sinds 0.41.0 (deel B): de voorraad voorwerpen (de kist bij de tent en de wapenkamers), en een gevonden voorwerp
   * daarin leggen.
   */
  bakken?: () => readonly VoorraadPlek[];
  bewaarVoorwerp?: (v: Voorwerp) => void;
  /** De rotsen (sinds 0.49.0, deel I): voor de steenhouwer. */
  rotsen?: () => readonly Rots[];
  /** Eén slag op een rots (splinters, geluid). Geeft true als er een blok steen af viel (het ligt dan naast de rots). */
  hakRots?: (rots: Rots, van: Punt) => boolean;
}

/** Zoveel keer kiest hij in één keer iets anders als er geen weg naartoe is (daarna bij de volgende beslissing verder). */
const KIES_POGINGEN = 8;

export class Taken {
  /** Iedereen in het kamp (om te zien wat een ander al doet). */
  mensen: () => readonly Overlevende[] = () => [];

  /** Wat de looters vandaag vonden (zie DagVondst). */
  private vandaag = legeDagVondst();

  constructor(private readonly w: TakenWereld) {}

  /** Het overzicht van vandaag ophalen (aan het eind van de dag); daarna begint het opnieuw. */
  neemVandaag(): DagVondst {
    const v = this.vandaag;
    this.vandaag = legeDagVondst();
    return v;
  }

  /** Kies (opnieuw) wat hij gaat doen, als zijn stap klaar of niet meer geldig is. */
  kies(o: Overlevende): void {
    if (o.werk && o.werk.soort !== 'wachten' && this.geldig(o.werk)) return;
    o.werk = null;
    o.voor = null;
    o.herstel = null;
    const g = o.werkGebouw;
    if (!g || !isTaak(g.soort)) return;
    const baan = baanVan[g.soort];
    // Een bewaker werkt alleen 's avonds (sinds 0.55.0).
    if (baan === 'bewaker') {
      this.avondWerk(o);
      return;
    }
    // Zijn gebouw is kapotgeslagen (sinds 0.54.0): hij wacht ervoor tot het er weer staat. Een bouwer werkt door: die bouwt
    // alles weer op, ook zijn eigen werkplaats.
    if (!g.af && baan !== 'bouwer') {
      o.werk = { soort: 'wachten' };
      this.zetDoel(o);
      return;
    }
    for (let poging = 1; ; poging++) {
      o.werk =
        (baan === 'houthakker'
          ? this.kiesHouthakker(o, g)
          : baan === 'steenhouwer'
            ? this.kiesSteenhouwer(o, g)
            : baan === 'bouwer'
              ? this.kiesBouwer(o, g)
              : baan === 'looter'
                ? this.kiesLooter(o, g)
                : null) ?? { soort: 'wachten' };
      if (o.werk.soort === 'wachten' || this.kan(o, this.plekVoor(o, o.werk))) break;
      // Er is geen weg naartoe (sinds 0.55.0): even overslaan, en meteen iets anders kiezen.
      this.slaOver(o, o.werk, instellingen.taken.geenWegOverslaan);
      o.werk = { soort: 'wachten' };
      if (poging >= KIES_POGINGEN) break;
    }
    this.zetDoel(o);
  }

  /**
   * 's Avonds, tussen 18:00 en 22:00 (sinds 0.55.0): een bewaker vult de munitiekisten bij uit de wapenkamer, de
   * dichtstbijzijnde eerst, voordat hij naar zijn post gaat. Geeft false als er niets te doen is.
   */
  avondWerk(o: Overlevende): boolean {
    if (o.werk && o.werk.soort !== 'wachten' && this.geldig(o.werk)) return true;
    for (let poging = 0; poging < KIES_POGINGEN; poging++) {
      o.werk = (o.kistKogels > 0 ? this.kogelsWegbrengen(o) : null) ?? this.kistVullen(o, o);
      if (!o.werk) return false;
      if (this.kan(o, this.plekVoor(o, o.werk))) {
        this.zetDoel(o);
        return true;
      }
      // Geen weg naartoe: even overslaan, en een andere kist of wapenkamer kiezen.
      this.slaOver(o, o.werk, instellingen.taken.geenWegOverslaan);
    }
    o.werk = null;
    return false;
  }

  /** Is er een weg van hem naar deze plek (sinds 0.55.0)? */
  private kan(o: Overlevende, plek: Punt | null): boolean {
    return !plek || (this.w.kanKomen?.(o, plek) ?? true);
  }

  /**
   * Hij kan er echt niet komen (sinds 0.23.0 nooit meer vast): dit doel slaat hij een poosje over (sinds 0.55.0; eerst de
   * rest van de dag), en hij kiest iets anders.
   */
  geefOp(o: Overlevende): void {
    if (o.werk) this.slaOver(o, o.werk);
    o.werk = null;
    o.voor = null;
    o.herstel = null;
    this.kies(o);
  }

  /**
   * Het doel van deze stap een poosje overslaan (`seconden`; anders eerst 20, en steeds langer als het weer niet lukt). Kan
   * hij zijn stammen, steen of lappen zelfs bij zijn eigen gebouw niet kwijt, dan legt hij ze hier neer.
   */
  private slaOver(o: Overlevende, s: WerkStap, seconden?: number): void {
    const over = (ding: object) => o.overslaan.add(ding, seconden);
    switch (s.soort) {
      case 'hakken':
        return over(s.boom);
      case 'rotsHakken':
        return over(s.rots);
      case 'steenWegbrengen':
        if (s.naar) return over(s.naar);
        this.w.stammen.legSteen(o.x, o.y, o.steen);
        o.steen = 0;
        return;
      case 'oppakken':
        return over(s.stam);
      case 'looten':
        return over(s.lichaam);
      case 'plukken':
        return over(s.struik);
      case 'bijlHalen':
      case 'hamerHalen':
      case 'schepHalen':
      case 'houweelHalen':
      case 'halen':
        o.voor = null;
        o.herstel = null;
        return over(s.van);
      case 'bouwen':
      case 'graven':
        o.voor = null;
        return over(s.plan);
      case 'herstellen':
        o.herstel = null;
        return over(s.doel);
      case 'wegbrengen':
        if (s.naar) return over(s.naar);
        // Zelfs bij zijn eigen hut komt hij niet: hier neerleggen.
        this.w.stammen.strooi(o.x, o.y, o.stammen);
        o.stammen = 0;
        return;
      case 'afgeven':
        // (Sinds 0.55.0 alleen de plek waar hij niet kan komen; wat hij nergens kwijt kan, legt kiesLooter neer.)
        if (s.naar === 'proviand') return over(this.w.proviand);
        if (s.naar === 'wapenkamer') return over(s.wk);
        if (s.naar === 'opslag') return over(s.opslag);
        // Lappen en munten horen bij het kamp (de tellers): die komen er altijd, ook als hij de post niet haalt.
        this.geefAf(o, 'post');
        return;
      // Sinds 0.51.0.
      case 'kogelsHalen':
        o.kogelKist = null;
        over(s.van);
        return over(s.kist);
      case 'kogelsBrengen':
        o.kogelKist = null;
        return over(s.naar);
    }
  }

  /** Is de stap nog zinvol (de boom staat nog, het lichaam ligt er nog, de tekening is nog niet af)? */
  private geldig(s: WerkStap): boolean {
    switch (s.soort) {
      case 'hakken':
        return s.boom.staat === 'staat';
      case 'rotsHakken':
        // (Sinds 0.58.0 kan een rots op zijn: iemand anders sloeg het laatste blok eraf.)
        return !this.w.rotsen || this.w.rotsen().includes(s.rots);
      case 'oppakken':
        return this.w.stammen.lijst.includes(s.stam);
      case 'looten':
        return this.w.lichamen.lijst.includes(s.lichaam);
      case 'plukken':
        return vol(s.struik);
      case 'bouwen':
        // (Een houten stuk dat van steen wordt, sinds 0.33.0, is al af maar heeft nog steen nodig.)
        // (Een stuk tunnel, sinds 0.50.0, alleen als hij erbij kan: de stukken ervoor zijn uitgegraven.)
        if (s.plan.soort === 'tunnel' && !this.w.bouw.graafPlek(s.plan)) return false;
        return (!s.plan.af || !!s.plan.ombouw) && this.w.bouw.lijst.includes(s.plan);
      case 'graven':
        return this.w.bouw.moetGraven(s.plan) && this.w.bouw.graafPlek(s.plan) !== null;
      case 'herstellen':
        return this.w.herstellen.nodig(s.doel) > 0;
      case 'bijlHalen':
      case 'hamerHalen':
      case 'schepHalen':
      case 'houweelHalen':
        return this.bakken().includes(s.van) || this.staat(s.van as Bouwwerk);
      case 'halen':
        return this.staat(s.van);
      case 'wegbrengen':
      case 'steenWegbrengen':
        return !s.naar || this.staat(s.naar);
      case 'afgeven':
        if (s.naar === 'opslag') return this.staat(s.opslag);
        return s.naar !== 'wapenkamer' || this.staat(s.wk);
      // Sinds 0.51.0: kogels voor een munitiekist (die moet er nog staan en af zijn).
      case 'kogelsHalen':
        return this.staat(s.van) && this.staat(s.kist);
      case 'kogelsBrengen':
        return this.staat(s.naar);
      default:
        return true;
    }
  }

  /** Staat dit gebouw er nog? (Sinds 0.54.0 kan het ook kapotgeslagen zijn: dan ligt er alleen een tekening.) */
  private staat(b: Bouwwerk): boolean {
    return b.af && this.w.bouw.lijst.includes(b);
  }

  /** Eén stap (elk beeld): is hij op de plek, dan loopt het klokje van wat hij daar doet. */
  stap(o: Overlevende, dt: number): void {
    const s = o.werk;
    if (!s || o.stand !== 'thuis') return;
    if (!this.geldig(s)) {
      o.werk = null;
      this.kies(o);
      return;
    }
    const t = instellingen.taken;
    switch (s.soort) {
      case 'bijlHalen': {
        // (Sinds 0.41.0 de slechtste die er ligt, met zijn kleur: de held houdt de beste.)
        const i = slechtste(s.van.voorwerpen, ['bijl']);
        if (i >= 0) {
          o.bijlZeld = s.van.voorwerpen.splice(i, 1)[0].zeld;
          o.bijl = true;
        }
        return this.klaar(o);
      }
      case 'hamerHalen': {
        // Een bouwer haalt een hamer (sinds 0.41.0): de slechtste die er ligt.
        const i = slechtste(s.van.voorwerpen, ['hamer']);
        if (i >= 0) o.hamer = s.van.voorwerpen.splice(i, 1)[0].zeld;
        return this.klaar(o);
      }
      case 'schepHalen': {
        // Een bouwer haalt een schep (sinds 0.50.0, extra deel B): daarmee graaft hij grachten en tunnels.
        const i = slechtste(s.van.voorwerpen, ['schep']);
        if (i >= 0) o.schep = s.van.voorwerpen.splice(i, 1)[0].zeld;
        return this.klaar(o);
      }
      case 'houweelHalen': {
        // Een steenhouwer haalt een houweel (sinds 0.58.0): het slechtste dat er ligt.
        const i = slechtste(s.van.voorwerpen, ['houweel']);
        if (i >= 0) o.houweel = s.van.voorwerpen.splice(i, 1)[0].zeld;
        return this.klaar(o);
      }
      case 'graven': {
        // Graven (sinds 0.50.0): elke slag gaat er een stuk af; is het stuk uitgegraven (en bij een tunnel ook al het
        // hout er), dan is het af.
        s.klok += dt;
        o.beeld.setRotation(Math.atan2(s.plan.y - o.y, s.plan.x - o.x));
        if (s.klok < t.legSeconden) return;
        const tijd = s.klok;
        s.klok = 0;
        if (o.schep === null) return this.klaar(o);
        this.w.bouw.graaf(s.plan, tijd, o);
        if (!this.w.bouw.moetGraven(s.plan)) this.klaar(o);
        return;
      }
      case 'hakken': {
        s.klok += dt;
        o.beeld.setRotation(Math.atan2(s.boom.y - o.y, s.boom.x - o.x));
        // (Met een betere hakbijl sneller, sinds 0.41.0: zoals de held.)
        if (s.klok < t.hakSlagSeconden / (wapenVan('bijl', o.bijlZeld).aanvallenPerSeconde / wapenVan('bijl', 'gewoon').aanvallenPerSeconde)) return;
        s.klok = 0;
        this.w.hak(s.boom, o);
        this.w.zwaai(o);
        if (s.boom.staat !== 'staat') this.klaar(o);
        return;
      }
      case 'rotsHakken': {
        // Steen hakken (sinds 0.49.0): zoals hout hakken, met zijn houweel op de rots (sinds 0.58.0; een beter houweel hakt
        // sneller). Valt er een blok af, dan pakt hij het op.
        s.klok += dt;
        o.beeld.setRotation(Math.atan2(s.rots.y - o.y, s.rots.x - o.x));
        if (s.klok < t.hakSlagSeconden / Math.max(1, houweelKeer(o.houweel))) return;
        s.klok = 0;
        const blok = this.w.hakRots?.(s.rots, o) ?? false;
        this.w.zwaai(o);
        if (blok) this.klaar(o);
        return;
      }
      case 'oppakken': {
        s.klok += dt;
        if (s.klok < instellingen.dragen.oppakSeconden) return;
        this.w.bouw.vlieg(s.stam, o, () => {});
        this.w.stammen.pak(s.stam);
        // (Een blok steen, sinds 0.49.0: de steenhouwer.)
        if (s.stam.steen) o.steen++;
        else o.stammen++;
        return this.klaar(o);
      }
      case 'steenWegbrengen': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        s.klok = 0;
        if (s.naar) {
          if (this.w.bouw.steenVol(s.naar)) return this.klaar(o);
          this.w.bouw.legSteenInOpslag(s.naar, o);
        } else {
          this.w.stammen.legSteen(o.x, o.y, 1);
        }
        o.steen--;
        if (o.steen <= 0) this.klaar(o);
        return;
      }
      case 'wegbrengen': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        s.klok = 0;
        if (s.naar) {
          if (this.w.bouw.opslagVol(s.naar)) return this.klaar(o);
          this.w.bouw.legInOpslag(s.naar, o);
        } else {
          this.w.stammen.strooi(o.x, o.y, 1);
        }
        o.stammen--;
        if (o.stammen <= 0) this.klaar(o);
        return;
      }
      case 'halen': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        s.klok = 0;
        if (s.stof === 'lappen') {
          o.lappen += this.w.neemLappen(s.aantal, o, s.van);
          return this.klaar(o);
        }
        if (s.stof === 'steen') {
          o.steen += this.w.bouw.haalSteen(s.van, o, s.aantal);
          return this.klaar(o);
        }
        if (o.stammen >= s.aantal || !this.w.bouw.haalUitOpslag(s.van, o)) return this.klaar(o);
        o.stammen++;
        if (o.stammen >= s.aantal) this.klaar(o);
        return;
      }
      case 'bouwen': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        s.klok = 0;
        const b = s.plan;
        if (o.lappen > 0 && this.heeftNodig(b, 'lappen') > 0) {
          o.lappen--;
          this.w.bouw.legLap(b, o);
        } else if (o.steen > 0 && this.heeftNodig(b, 'steen') > 0) {
          o.steen--;
          this.w.bouw.legSteen(b, o);
        } else if (o.stammen > 0 && this.heeftNodig(b, 'hout') > 0) {
          o.stammen--;
          this.w.bouw.legHout(b, o);
        } else {
          this.klaar(o);
        }
        return;
      }
      case 'herstellen': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        s.klok = 0;
        // Sinds 0.43.0 (deel D): met zijn hamer (zoveel leven per stuk), hout of steen (bij een stenen muur).
        const hs = this.w.herstellen;
        const per = herstelPer(o.hamer);
        const steen = hs.stof(s.doel) === 'steen';
        if (per > 0 && (steen ? o.steen : o.stammen) > 0 && hs.nodig(s.doel, per) > 0) {
          if (steen) o.steen--;
          else o.stammen--;
          hs.herstel(s.doel, o, per);
        } else {
          this.klaar(o);
        }
        return;
      }
      case 'plukken': {
        // Bessen plukken (sinds 0.43.0): de struik is daarna leeg, de bessen gaan als eten mee (zoveel als past).
        s.klok += dt;
        o.beeld.setRotation(Math.atan2(s.struik.y - o.y, s.struik.x - o.x));
        if (s.klok < instellingen.bessen.plukSeconden) return;
        const bessen = this.w.bessen;
        if (bessen) {
          const b = o.buit ?? legeBuit();
          const n = bessen.pluk(s.struik, this.w.nacht?.() ?? 0);
          const mee = pastErbij(this.buitLast(b), 'eten', n, this.looterPlekken(o));
          b.eten += mee;
          this.vandaag.eten += mee;
          if (b.eten > 0) o.buit = b;
        }
        return this.klaar(o);
      }
      case 'kogelsHalen': {
        // Kogels voor een munitiekist (sinds 0.51.0): zoveel als er nog in passen.
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        const plek = instellingen.munitiekist.max - s.kist.inhoud - o.kistKogels;
        if (plek > 0) o.kistKogels += this.w.bouw.neemUitWapenkamers('kogels', plek, o, s.van);
        o.kogelKist = s.kist;
        return this.klaar(o);
      }
      case 'kogelsBrengen': {
        // In de munitiekist (wat niet past, houdt hij: dat gaat naar een andere kist of terug), of terug in de wapenkamer.
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        const bouw = this.w.bouw;
        if (s.naar.soort === 'munitiekist') o.kistKogels -= bouw.legInKist(s.naar, o.kistKogels);
        else o.kistKogels -= bouw.legInWapenkamers('kogels', o.kistKogels, o, s.naar, true);
        o.kogelKist = null;
        return this.klaar(o);
      }
      case 'looten': {
        s.klok += dt;
        if (s.klok < t.lootSeconden) return;
        this.neemBuit(o, s.lichaam);
        return this.klaar(o);
      }
      case 'afgeven': {
        s.klok += dt;
        if (s.klok < t.legSeconden) return;
        this.geefAf(o, s.naar);
        return this.klaar(o);
      }
      default:
        return;
    }
  }

  /** Klaar met deze stap: meteen de volgende kiezen. */
  private klaar(o: Overlevende): void {
    o.werk = null;
    this.kies(o);
  }

  // ---------------------------------------------------------------- houthakker

  private kiesHouthakker(o: Overlevende, hut: Bouwwerk): WerkStap | null {
    const t = instellingen.taken;
    if (!o.bijl) {
      if ((hut.bijlen ?? 0) > 0 && !o.overslaan.has(hut)) return { soort: 'bijlHalen', van: hut };
      // (Sinds 0.41.0 ook uit de kist; waar de slechtste ligt.)
      const plek = this.bakMet(['bijl'], o);
      if (plek) return { soort: 'bijlHalen', van: plek };
      return null;
    }
    const opslag = this.opslagMetPlek(hut, o);
    if (o.stammen >= t.draagStammen) return { soort: 'wegbrengen', naar: opslag, klok: 0 };
    // Losse stammen in de buurt (niet het stapeltje bij de hut zelf, dat is voor bouwers en de held).
    const stam = this.losseStam(hut, true, o);
    if (stam) return { soort: 'oppakken', stam, klok: 0 };
    if (o.stammen > 0) return { soort: 'wegbrengen', naar: opslag, klok: 0 };
    // Geen opslag met plek en er ligt al een stapeltje bij de hut: wachten (niet het hele bos omhakken).
    if (!opslag && this.stapelBij(hut) >= 6) return null;
    const bezet = new Set<Boom>();
    for (const m of this.mensen()) if (m !== o && m.werk?.soort === 'hakken') bezet.add(m.werk.boom);
    // (Een boom met een fakkel erin, sinds 0.51.0, hakt hij niet om.)
    const boom = this.w.bos.boomBij(hut.x, hut.y, t.hakAfstand, (b) => !b.fakkel && !bezet.has(b) && !o.overslaan.has(b) && this.kan(o, b));
    return boom ? { soort: 'hakken', boom, klok: 0 } : null;
  }

  // ---------------------------------------------------------------- steenhouwer (sinds 0.49.0, deel I)

  private kiesSteenhouwer(o: Overlevende, groeve: Bouwwerk): WerkStap | null {
    const g = instellingen.steengroeve;
    if (!o.houweel) {
      if (tel(groeve.voorwerpen, ['houweel']) > 0 && !o.overslaan.has(groeve)) return { soort: 'houweelHalen', van: groeve };
      const plek = this.bakMet(['houweel'], o);
      if (plek) return { soort: 'houweelHalen', van: plek };
      return null;
    }
    const opslag = this.opslagMetSteenPlek(groeve, o);
    if (o.steen >= g.draagSteen) return { soort: 'steenWegbrengen', naar: opslag, klok: 0 };
    // Losse blokken steen bij de groeve (niet het stapeltje vlak bij de groeve zelf: dat is voor bouwers en de held).
    const blok = this.losBlok(groeve, o);
    if (blok) return { soort: 'oppakken', stam: blok, klok: 0 };
    if (o.steen > 0) return { soort: 'steenWegbrengen', naar: opslag, klok: 0 };
    // Geen opslag met plek en er ligt al een stapeltje bij de groeve: wachten.
    if (!opslag && this.steenBij(groeve) >= 6) return null;
    const rots = this.rotsVoor(groeve, o);
    return rots ? { soort: 'rotsHakken', rots, klok: 0 } : null;
  }

  /**
   * De rots waar hij op hakt: de dichtstbijzijnde binnen steengroeve.hakAfstand van de groeve. Liefst een rots waar nog
   * niemand op hakt; anders mag hij met iemand meehakken. (Rotsen die op zijn, staan niet meer in de lijst; zijn ze hier
   * allemaal op, dan heeft hij geen werk meer en moet de groeve ergens anders staan.)
   */
  private rotsVoor(groeve: Bouwwerk, o: Overlevende): Rots | null {
    const bezet = new Set<Rots>();
    for (const m of this.mensen()) if (m !== o && m.werk?.soort === 'rotsHakken') bezet.add(m.werk.rots);
    let vrij: Rots | null = null;
    let gedeeld: Rots | null = null;
    let dVrij: number = instellingen.steengroeve.hakAfstand;
    let dGedeeld = dVrij;
    for (const r of this.w.rotsen?.() ?? []) {
      const d = Math.hypot(r.x - groeve.x, r.y - groeve.y);
      if (d > dVrij && d > dGedeeld) continue;
      if (o.overslaan.has(r) || !this.kan(o, r)) continue;
      if (!bezet.has(r) && d <= dVrij) {
        dVrij = d;
        vrij = r;
      } else if (d <= dGedeeld) {
        dGedeeld = d;
        gedeeld = r;
      }
    }
    return vrij ?? gedeeld;
  }

  /** Een los blok steen binnen hakAfstand van de groeve waar nog niemand heen gaat (niet het stapeltje vlakbij). */
  private losBlok(groeve: Bouwwerk, o: Overlevende): Stam | null {
    const bezet = new Set<Stam>();
    for (const m of this.mensen()) if (m.werk?.soort === 'oppakken') bezet.add(m.werk.stam);
    let beste: Stam | null = null;
    let afstand = instellingen.steengroeve.hakAfstand ** 2;
    for (const s of this.w.stammen.lijst) {
      if (!s.steen || bezet.has(s) || o.overslaan.has(s)) continue;
      const d = (s.x - groeve.x) ** 2 + (s.y - groeve.y) ** 2;
      if (d < 90 * 90) continue;
      if (d < afstand && this.kan(o, s)) {
        afstand = d;
        beste = s;
      }
    }
    return beste;
  }

  /** Zoveel blokken steen liggen er vlak bij dit gebouw. */
  private steenBij(b: Bouwwerk): number {
    let n = 0;
    for (const s of this.w.stammen.lijst) if (s.steen && (s.x - b.x) ** 2 + (s.y - b.y) ** 2 < 90 * 90) n++;
    return n;
  }

  /** De dichtstbijzijnde opslag (af) met plek voor steen, of null. */
  private opslagMetSteenPlek(bij: Punt, o: Overlevende): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.w.bouw.opslagen) {
      if (this.w.bouw.steenVol(b) || o.overslaan.has(b)) continue;
      const d = (b.x - bij.x) ** 2 + (b.y - bij.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Een losse stam binnen hakAfstand van `bij` waar nog niemand heen gaat. `nietBijHut`: niet het stapeltje bij de hut. */
  private losseStam(bij: Bouwwerk, nietBijHut: boolean, o: Overlevende): Stam | null {
    const bezet = new Set<Stam>();
    for (const m of this.mensen()) if (m.werk?.soort === 'oppakken') bezet.add(m.werk.stam);
    let beste: Stam | null = null;
    let afstand = instellingen.taken.hakAfstand ** 2;
    for (const s of this.w.stammen.lijst) {
      // Blokken steen (sinds 0.26.0) laten werkers liggen: houthakkers hakken geen steen.
      if (s.steen || bezet.has(s) || o.overslaan.has(s)) continue;
      const d = (s.x - bij.x) ** 2 + (s.y - bij.y) ** 2;
      if (nietBijHut && d < 90 * 90) continue;
      if (d < afstand && this.kan(o, s)) {
        afstand = d;
        beste = s;
      }
    }
    return beste;
  }

  /** Zoveel losse stammen liggen er vlak bij dit gebouw. */
  private stapelBij(b: Bouwwerk): number {
    let n = 0;
    for (const s of this.w.stammen.lijst) if ((s.x - b.x) ** 2 + (s.y - b.y) ** 2 < 90 * 90) n++;
    return n;
  }

  /** De dichtstbijzijnde opslag (af) waar nog plek in is, of null. */
  private opslagMetPlek(bij: Punt, o: Overlevende): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.w.bouw.opslagen) {
      if (this.w.bouw.opslagVol(b) || o.overslaan.has(b)) continue;
      const d = (b.x - bij.x) ** 2 + (b.y - bij.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  // ---------------------------------------------------------------- bouwer

  /** Zoveel hout (of lappen) heeft deze tekening nog nodig. Een tent rekent zijn lappen als hout (zie stofVan). */
  private heeftNodig(b: Bouwwerk, stof: 'hout' | 'lappen' | 'steen'): number {
    // Steen: ook voor een houten stuk dat van steen wordt (sinds 0.33.0; dat is al af).
    if (stof === 'steen') return this.w.bouw.steenTekort(b);
    // Een muurtoren (sinds 0.29.0) kan pas gebouwd worden als het stuk muur eronder af is.
    if (b.af || !this.w.bouw.bouwbaar(b)) return 0;
    if (stofVan(b.soort) === 'lappen') return stof === 'lappen' ? b.nodig - b.hout : 0;
    return stof === 'hout' ? b.nodig - b.hout : b.lappenNodig - b.lappen;
  }

  /** Wat andere bouwers al naar deze tekening brengen (of gaan halen). */
  private onderweg(b: Bouwwerk, stof: 'hout' | 'lappen' | 'steen', behalve: Overlevende): number {
    let n = 0;
    for (const m of this.mensen()) {
      if (m === behalve || m.voor !== b) continue;
      n += stof === 'hout' ? m.stammen : stof === 'steen' ? m.steen : m.lappen;
      if (m.werk?.soort === 'halen' && m.werk.stof === stof) n += m.werk.aantal;
    }
    return n;
  }

  /** De dichtstbijzijnde tekening die (na wat anderen brengen) nog `stof` nodig heeft. */
  private tekeningDie(stof: 'hout' | 'lappen' | 'steen', bij: Punt, o: Overlevende): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.w.bouw.lijst) {
      if ((b.af && !b.ombouw) || o.overslaan.has(b) || this.heeftNodig(b, stof) - this.onderweg(b, stof, o) <= 0) continue;
      // Een stuk tunnel (sinds 0.50.0) pas als hij erbij kan (de stukken ervoor zijn uitgegraven).
      if (b.soort === 'tunnel' && !this.w.bouw.graafPlek(b)) continue;
      const d = (b.x - bij.x) ** 2 + (b.y - bij.y) ** 2;
      // (Sinds 0.55.0 alleen waar hij bij kan komen: anders haalt hij er voor niets hout voor.)
      if (d < afstand && this.kan(o, this.plekVoor(o, { soort: 'bouwen', plan: b, klok: 0 }))) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  private kiesBouwer(o: Overlevende, wp: Bouwwerk): WerkStap | null {
    const t = instellingen.taken;
    // Kogels voor een munitiekist (sinds 0.51.0): eerst wegbrengen.
    if (o.kistKogels > 0) {
      const stap = this.kogelsWegbrengen(o);
      if (stap) return stap;
    }
    // Sinds 0.41.0: eerst een hamer halen als er een ligt (de slechtste). Zonder hamer bouwt hij gewoon (sinds 0.43.0:
    // herstellen kan alleen met een hamer).
    if (o.hamer === null && o.lappen + o.steen + o.stammen === 0) {
      const plek = this.bakMet(['hamer'], o);
      if (plek) return { soort: 'hamerHalen', van: plek };
    }
    // Sinds 0.43.0 (deel D): repareren, bouwen of beide (bij beide gaat repareren voor).
    const bouwen = magBouwen(o.bouwModus);
    const herstellen = magHerstellen(o.bouwModus) && o.hamer !== null;
    // Draagt hij hout of steen en is er iets te herstellen met wat hij draagt: eerst dat.
    if (herstellen && (o.stammen > 0 || o.steen > 0)) {
      const stof: HerstelStof = o.stammen > 0 ? 'hout' : 'steen';
      const hs = this.w.herstellen;
      const per = herstelPer(o.hamer);
      const kapot = o.herstel && hs.stof(o.herstel) === stof && hs.nodig(o.herstel, per) > 0 ? o.herstel : this.teHerstellen(o, o, stof);
      if (kapot) {
        o.herstel = kapot;
        return { soort: 'herstellen', doel: kapot, klok: 0 };
      }
    }
    if (!bouwen) {
      // Alleen repareren: wat hij nog draagt, terug in de opslag; dan iets halen om te herstellen.
      if (o.lappen > 0) {
        this.w.geefLappen(o.lappen, o);
        o.lappen = 0;
      }
      if (o.steen > 0) {
        const over = this.w.bouw.vulSteen(o.steen);
        if (over > 0) this.w.stammen.legSteen(o.x, o.y, over);
        o.steen = 0;
      }
      if (o.stammen > 0) return { soort: 'wegbrengen', naar: this.opslagMetPlek(o, o), klok: 0 };
      // (Daarna een munitiekist aanvullen, sinds 0.51.0.)
      return (herstellen ? this.kiesHerstellen(o, wp) : null) ?? this.kistVullen(o, wp);
    }
    if (o.lappen > 0) {
      const plan = o.voor && this.heeftNodig(o.voor, 'lappen') > 0 ? o.voor : this.tekeningDie('lappen', o, o);
      if (plan) {
        o.voor = plan;
        return { soort: 'bouwen', plan, klok: 0 };
      }
      this.w.geefLappen(o.lappen, o);
      o.lappen = 0;
    }
    // Steen (sinds 0.26.0): naar een stenen muur. Is er geen meer die steen nodig heeft, dan terug in de opslag.
    if (o.steen > 0) {
      const plan = o.voor && this.heeftNodig(o.voor, 'steen') > 0 ? o.voor : this.tekeningDie('steen', o, o);
      if (plan) {
        o.voor = plan;
        return { soort: 'bouwen', plan, klok: 0 };
      }
      const over = this.w.bouw.vulSteen(o.steen);
      if (over > 0) this.w.stammen.legSteen(o.x, o.y, over);
      o.steen = 0;
    }
    if (o.stammen > 0) {
      const plan = o.voor && this.heeftNodig(o.voor, 'hout') > 0 ? o.voor : this.tekeningDie('hout', o, o);
      if (plan) {
        o.voor = plan;
        return { soort: 'bouwen', plan, klok: 0 };
      }
      // (Herstellen met wat hij draagt ging hierboven al, als hij een hamer heeft.)
      return { soort: 'wegbrengen', naar: this.opslagMetPlek(o, o), klok: 0 };
    }
    // Iets te herstellen? Dat gaat voor (sinds 0.43.0, bij "Beide").
    if (herstellen) {
      const stap = this.kiesHerstellen(o, wp);
      if (stap) return stap;
    }
    // Een munitiekist aanvullen (sinds 0.51.0, extra deel C): kogels uit de wapenkamer erheen brengen.
    const vullen = this.kistVullen(o, wp);
    if (vullen) return vullen;
    // Graven (sinds 0.50.0, extra deel B): een gracht of tunnel uitgraven, met een schep. Zonder schep: eerst er een halen
    // (als er een ligt). Elke bouwer een eigen stuk.
    const graafStuk = this.teGraven(o, wp);
    if (graafStuk) {
      if (o.schep !== null) return { soort: 'graven', plan: graafStuk, klok: 0 };
      const plek = this.bakMet(['schep'], o);
      if (plek) return { soort: 'schepHalen', van: plek };
    }
    // Iets halen voor een tekening: eerst lappen (licht), dan hout.
    // (Sinds 0.23.0 liggen de lappen in de opslag: daar haalt hij ze.)
    const lapOpslag = this.w.lappen() > 0 ? this.w.bouw.dichtsteOpslag(wp, true) : null;
    const lapPlan = lapOpslag && !o.overslaan.has(lapOpslag) ? this.tekeningDie('lappen', wp, o) : null;
    if (lapPlan && lapOpslag) {
      o.voor = lapPlan;
      const aantal = Math.min(4, this.heeftNodig(lapPlan, 'lappen') - this.onderweg(lapPlan, 'lappen', o));
      return { soort: 'halen', van: lapOpslag, stof: 'lappen', aantal, klok: 0 };
    }
    // Dan steen voor een stenen muur (sinds 0.26.0), uit de opslag.
    const steenOpslag = this.w.bouw.opslagMetSteen(wp);
    const steenPlan = steenOpslag && !o.overslaan.has(steenOpslag) ? this.tekeningDie('steen', wp, o) : null;
    if (steenPlan && steenOpslag) {
      o.voor = steenPlan;
      const aantal = Math.min(t.draagStammen, this.heeftNodig(steenPlan, 'steen') - this.onderweg(steenPlan, 'steen', o));
      return { soort: 'halen', van: steenOpslag, stof: 'steen', aantal, klok: 0 };
    }
    const houtPlan = this.tekeningDie('hout', wp, o);
    if (!houtPlan) return null;
    const aantal = Math.min(t.draagStammen, this.heeftNodig(houtPlan, 'hout') - this.onderweg(houtPlan, 'hout', o));
    const opslag = this.opslagMetHout(houtPlan, o);
    o.voor = houtPlan;
    if (opslag) return { soort: 'halen', van: opslag, stof: 'hout', aantal, klok: 0 };
    const stam = this.losseStam(wp, false, o);
    if (stam) return { soort: 'oppakken', stam, klok: 0 };
    o.voor = null;
    return null;
  }

  /**
   * Een munitiekist aanvullen (sinds 0.51.0, extra deel C): de dichtstbijzijnde kist waar minstens vulVanaf kogels bij
   * kunnen (en waar geen ander al mee bezig is), met kogels uit een wapenkamer. Null als er niets te doen is. Overdag een
   * bouwer, 's avonds een bewaker (sinds 0.55.0).
   */
  private kistVullen(o: Overlevende, bij: Punt): WerkStap | null {
    const bouw = this.w.bouw;
    if (bouw.kisten.length === 0) return null;
    // (Een bouwer die om 18:00 stopte met kogels in zijn handen, is er nu niet mee bezig.)
    const bezig = (k: Bouwwerk) => this.mensen().some((m) => m !== o && ((m.werk?.soort === 'kogelsHalen' && m.werk.kist === k) || (m.werk?.soort === 'kogelsBrengen' && m.werk.naar === k)));
    const kist = bouw.kistDieKogelsNodig(bij, instellingen.munitiekist.vulVanaf, (k) => !o.overslaan.has(k) && !bezig(k) && this.kan(o, k));
    if (!kist) return null;
    const wk = bouw.wapenkamerMet('kogels', bij);
    if (!wk || o.overslaan.has(wk)) return null;
    o.kogelKist = kist;
    return { soort: 'kogelsHalen', van: wk, kist, klok: 0 };
  }

  /**
   * Kogels die hij voor een munitiekist draagt (sinds 0.51.0): naar die kist, of een andere die ze nodig heeft; anders
   * terug naar de dichtstbijzijnde wapenkamer. Kan dat allemaal niet, dan gaan ze meteen terug (er verdwijnt niets).
   */
  private kogelsWegbrengen(o: Overlevende): WerkStap | null {
    const bouw = this.w.bouw;
    const max = instellingen.munitiekist.max;
    const eigen = o.kogelKist;
    const kist = eigen && bouw.kisten.includes(eigen) && eigen.inhoud < max && !o.overslaan.has(eigen) ? eigen : bouw.kistDieKogelsNodig(o, 1, (k) => !o.overslaan.has(k));
    if (kist) {
      o.kogelKist = kist;
      return { soort: 'kogelsBrengen', naar: kist, klok: 0 };
    }
    o.kogelKist = null;
    let wk: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const w of bouw.wapenkamers) {
      const d = Math.hypot(w.x - o.x, w.y - o.y);
      if (!o.overslaan.has(w) && d < afstand) {
        afstand = d;
        wk = w;
      }
    }
    if (wk) return { soort: 'kogelsBrengen', naar: wk, klok: 0 };
    const over = o.kistKogels - bouw.legInWapenkamers('kogels', o.kistKogels, o, undefined, true);
    if (over > 0) bouw.kogelsTerug(over);
    o.kistKogels = 0;
    return null;
  }

  /**
   * Het stuk gracht of tunnel dat deze bouwer gaat uitgraven (sinds 0.50.0): het dichtstbijzijnde dat nog gegraven moet
   * worden, waar hij bij kan, en waar nog geen andere bouwer aan graaft. Null als er niets is.
   */
  private teGraven(o: Overlevende, bij: Punt): Bouwwerk | null {
    const bouw = this.w.bouw;
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of bouw.lijst) {
      if (!bouw.moetGraven(b) || o.overslaan.has(b)) continue;
      if (this.mensen().some((m) => m !== o && m.werk?.soort === 'graven' && m.werk.plan === b)) continue;
      const plek = bouw.graafPlek(b, bij);
      if (!plek) continue;
      const d = (plek.x - bij.x) ** 2 + (plek.y - bij.y) ** 2;
      if (d < afstand && this.kan(o, this.plekVoor(o, { soort: 'graven', plan: b, klok: 0 }))) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  /** Wat andere bouwers al naar dit beschadigde bouwwerk brengen (of gaan halen): stukken hout of steen. */
  private onderwegHerstel(d: HerstelDoel, behalve: Overlevende): number {
    let n = 0;
    for (const m of this.mensen()) {
      if (m === behalve || m.herstel !== d) continue;
      n += m.stammen + m.steen;
      if (m.werk?.soort === 'halen' && m.werk.stof !== 'lappen') n += m.werk.aantal;
    }
    return n;
  }

  /**
   * Het beschadigde bouwwerk dat deze bouwer gaat herstellen (na wat anderen al brengen), of null. Eerst wat het meest
   * beschadigd is (het kleinste deel leven over: het dichtst bij kapot); bij gelijke schade (op een tiende) wat het
   * dichtst bij het vuur staat (of bij hem, zonder vuur).
   */
  private teHerstellen(o: Overlevende, bij: Punt, stof?: HerstelStof): HerstelDoel | null {
    const hs = this.w.herstellen;
    if (!hs.erIsSchade) return null;
    const midden = this.w.vuur ?? bij;
    // (Sinds 0.43.0: met zijn hamer, en met `stof` alleen wat met hout of met steen hersteld wordt.)
    const per = herstelPer(o.hamer) || minstePer();
    let beste: HerstelDoel | null = null;
    let besteDeel = Infinity;
    let besteAfstand = Infinity;
    for (const d of hs.doelen()) {
      if ((stof && hs.stof(d) !== stof) || o.overslaan.has(d) || hs.nodig(d, per) - this.onderwegHerstel(d, o) <= 0) continue;
      const h = hs.heelheid(d);
      const deel = Math.round((h.leven / h.max) * 10);
      const m = hs.midden(d);
      const afstand = (m.x - midden.x) ** 2 + (m.y - midden.y) ** 2;
      if ((deel < besteDeel || (deel === besteDeel && afstand < besteAfstand)) && this.kan(o, this.plekVoor(o, { soort: 'herstellen', doel: d, klok: 0 }))) {
        beste = d;
        besteDeel = deel;
        besteAfstand = afstand;
      }
    }
    return beste;
  }

  /** Geen tekening meer af te maken: hout uit de opslag halen voor een beschadigd bouwwerk (sinds 0.24.0). */
  private kiesHerstellen(o: Overlevende, wp: Bouwwerk): WerkStap | null {
    if (o.hamer === null) return null;
    const kapot = this.teHerstellen(o, wp);
    if (!kapot) return null;
    const hs = this.w.herstellen;
    const aantal = Math.min(instellingen.taken.draagStammen, hs.nodig(kapot, herstelPer(o.hamer)) - this.onderwegHerstel(kapot, o));
    if (aantal <= 0) return null;
    // Sinds 0.43.0: een stenen muur herstel je met steen.
    if (hs.stof(kapot) === 'steen') {
      const steenOpslag = this.w.bouw.opslagMetSteen(hs.midden(kapot));
      if (!steenOpslag || o.overslaan.has(steenOpslag)) return null;
      o.herstel = kapot;
      return { soort: 'halen', van: steenOpslag, stof: 'steen', aantal, klok: 0 };
    }
    const opslag = this.opslagMetHout(hs.midden(kapot), o);
    if (!opslag) return null;
    o.herstel = kapot;
    return { soort: 'halen', van: opslag, stof: 'hout', aantal, klok: 0 };
  }

  /** De dichtstbijzijnde opslag (af) met hout erin, of null. */
  private opslagMetHout(bij: Punt, o: Overlevende): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const b of this.w.bouw.opslagen) {
      if (b.inhoud < instellingen.dragen.houtPerStam || o.overslaan.has(b)) continue;
      const d = (b.x - bij.x) ** 2 + (b.y - bij.y) ** 2;
      if (d < afstand) {
        afstand = d;
        beste = b;
      }
    }
    return beste;
  }

  // ---------------------------------------------------------------- looter

  /** De dichtstbijzijnde wapenkamer waar hij buit heen kan brengen (niet onbereikbaar), of null. */
  private wapenkamerVoor(o: Overlevende): Bouwwerk | null {
    let beste: Bouwwerk | null = null;
    let afstand = Infinity;
    for (const wk of this.w.bouw.wapenkamers) {
      if (o.overslaan.has(wk)) continue;
      const d = Math.hypot(wk.x - o.x, wk.y - o.y);
      if (d < afstand) {
        afstand = d;
        beste = wk;
      }
    }
    return beste;
  }

  /** Kan hij eten kwijt (er is plek in de proviand en hij kan er komen)? */
  private proviandVoor(o: Overlevende): boolean {
    return !o.overslaan.has(this.w.proviand) && this.w.proviand.eten < this.w.proviand.max;
  }

  /** Bij een brug (sinds 0.26.0): het uiteinde op het droge dat het dichtst bij hem ligt (het midden is water). */
  private brugKant(b: Bouwwerk, o: Overlevende): Punt {
    const d = b.draai;
    if (!d) return { x: b.x, y: b.y };
    const c = Math.cos(d.hoek);
    const s = Math.sin(d.hoek);
    const half = (d.lbx - d.lax) / 2 - 12;
    const a = { x: d.cx - c * half, y: d.cy - s * half };
    const e = { x: d.cx + c * half, y: d.cy + s * half };
    return Math.hypot(a.x - o.x, a.y - o.y) <= Math.hypot(e.x - o.x, e.y - o.y) ? a : e;
  }

  private kiesLooter(o: Overlevende, post: Bouwwerk): WerkStap | null {
    const b = o.buit;
    // Sinds 0.43.0 (deel D): lichamen van zombies, bessen, of beide (eerst de lichamen).
    const lichamen = zoektLichamen(o.lootModus);
    const bessen = zoektBessen(o.lootModus);
    if (b) {
      // Sinds 0.42.0 (deel C): eerst nog een lichaam doorzoeken zolang zijn draagruimte niet vol is (vervangt "twee
      // lichamen"); dan alles in één keer weg.
      if (!isVol(this.buitLast(b), this.looterPlekken(o))) {
        const l = lichamen ? this.volgendLichaam(o, post) : null;
        if (l) return { soort: 'looten', lichaam: l, klok: 0 };
        const s = bessen ? this.volgendeStruik(o, post) : null;
        if (s) return { soort: 'plukken', struik: s, klok: 0 };
      }
      // Afgeven: de dichtstbijzijnde plek eerst (proviand, wapenkamer, verzamelpost).
      const opties: { stap: WerkStap; x: number; y: number }[] = [];
      if (b.eten > 0) {
        if (!o.overslaan.has(this.w.proviand)) opties.push({ stap: { soort: 'afgeven', naar: 'proviand', klok: 0 }, ...this.w.proviand.midden });
        else this.legNeer(o, 'eten'); // kan hij niet kwijt: hier neerleggen
      }
      if (b.kogels > 0 || b.bijlen > 0 || b.pistolen > 0 || b.radios > 0) {
        const wk = this.wapenkamerVoor(o);
        if (wk) opties.push({ stap: { soort: 'afgeven', naar: 'wapenkamer', wk, klok: 0 }, x: wk.x, y: wk.y });
        else this.legNeer(o, 'kogels');
      }
      // Lappen en schroot naar de opslag (sinds 0.42.0; zonder opslag naar de post, het kamp), munten gaan mee.
      if (b.lappen > 0 || b.munten > 0 || b.schroot > 0) {
        const opslag = this.w.bouw.dichtsteOpslag(o);
        if (opslag && !o.overslaan.has(opslag)) opties.push({ stap: { soort: 'afgeven', naar: 'opslag', opslag, klok: 0 }, x: opslag.x, y: opslag.y });
        else opties.push({ stap: { soort: 'afgeven', naar: 'post', klok: 0 }, x: post.x, y: post.y });
      }
      let beste: WerkStap | null = null;
      let afstand = Infinity;
      for (const p of opties) {
        const d = (p.x - o.x) ** 2 + (p.y - o.y) ** 2;
        if (d < afstand) {
          afstand = d;
          beste = p.stap;
        }
      }
      if (beste) return beste;
      o.buit = null;
    }
    const l = lichamen ? this.volgendLichaam(o, post) : null;
    if (l) return { soort: 'looten', lichaam: l, klok: 0 };
    const s = bessen ? this.volgendeStruik(o, post) : null;
    return s ? { soort: 'plukken', struik: s, klok: 0 } : null;
  }

  /**
   * De dichtstbijzijnde volle bessenstruik bij de post die nog niemand plukt (sinds 0.43.0), als de proviand nog eten
   * kan hebben en hij nog eten kan dragen; anders null.
   */
  private volgendeStruik(o: Overlevende, post: Bouwwerk): Struik | null {
    const bessen = this.w.bessen;
    if (!bessen || !this.proviandVoor(o)) return null;
    if (o.buit && pastErbij(this.buitLast(o.buit), 'eten', 1, this.looterPlekken(o)) <= 0) return null;
    const bezet = new Set<Struik>();
    for (const m of this.mensen()) if (m !== o && m.werk?.soort === 'plukken') bezet.add(m.werk.struik);
    return bessen.bij(post.x, post.y, instellingen.bessen.zoekAfstand, (s) => !bezet.has(s) && !o.overslaan.has(s) && this.kan(o, s));
  }

  /** Het dichtstbijzijnde lichaam bij de post dat nog niemand doorzoekt en waar iets in zit voor hem. */
  private volgendLichaam(o: Overlevende, post: Bouwwerk): Lichaam | null {
    const bezet = new Set<Lichaam>();
    for (const m of this.mensen()) if (m !== o && m.werk?.soort === 'looten') bezet.add(m.werk.lichaam);
    return this.w.lichamen.dichtstbij(post.x, post.y, instellingen.taken.zoekAfstand, (x) => !bezet.has(x) && !o.overslaan.has(x) && this.iets(x, o) && this.kan(o, x));
  }

  /** Is er iets in dit lichaam dat deze looter mee kan nemen én kwijt kan? */
  private iets(l: Lichaam, o: Overlevende): boolean {
    if (!l.doorzocht) return true;
    if (l.eten > 0 && this.proviandVoor(o)) return true;
    // (Voorwerpen neemt hij sinds 0.41.0 altijd mee: ze gaan meteen in de voorraad.)
    if (heeftVoorwerp(l)) return true;
    // Lappen en schroot die in het lichaam bleven (sinds 0.42.0: niet alles paste), als er nog plek is in de opslag.
    if ((l.lappen > 0 && this.plekVoorBuit(o, 'lappen') > 0) || (l.schroot > 0 && this.plekVoorBuit(o, 'schroot') > 0)) return true;
    return !!this.wapenkamerVoor(o) && l.kogels > 0;
  }

  /**
   * De buit uit een lichaam: lappen en munten (de eerste keer), eten zoveel als in de proviand past, en kogels, wapens
   * en gereedschap alleen als hij ze ergens kwijt kan (een wapenkamer). Wat hij niet mee kan nemen, blijft liggen.
   * Is het lichaam leeg, dan verdwijnt het.
   */
  private neemBuit(o: Overlevende, l: Lichaam): void {
    const b = o.buit ?? legeBuit();
    // Wat hij vindt, komt ook in het overzicht van vandaag (sinds 0.30.0).
    const v = this.vandaag;
    if (!l.doorzocht) {
      const { muntKans, munten } = instellingen.looten;
      if (Math.random() < muntKans) {
        const n = munten[0] + Math.floor(Math.random() * (munten[1] - munten[0] + 1));
        b.munten += n;
        v.munten += n;
      }
      // Schroot (sinds 0.32.0): zoals munten, de eerste keer (sinds 0.42.0 in het lichaam: wat niet past, blijft).
      l.schroot += schrootBuit(this.w.nacht?.() ?? 0);
      l.doorzocht = true;
    }
    // Sinds 0.42.0 (deel C): eten, lappen en schroot zoveel als in zijn draagruimte past; de rest blijft liggen.
    const max = this.looterPlekken(o);
    if (this.proviandVoor(o)) {
      const plek = Math.max(0, this.w.proviand.max - this.w.proviand.eten - b.eten);
      const eten = pastErbij(this.buitLast(b), 'eten', Math.min(l.eten, plek), max);
      b.eten += eten;
      v.eten += eten;
      l.eten -= eten;
    }
    // (En sinds 0.58.0 niet meer dan er nog in de opslagen past.)
    const lappen = pastErbij(this.buitLast(b), 'lappen', Math.min(l.lappen, this.plekVoorBuit(o, 'lappen')), max);
    b.lappen += lappen;
    v.lappen += lappen;
    l.lappen -= lappen;
    const schroot = pastErbij(this.buitLast(b), 'schroot', Math.min(l.schroot, this.plekVoorBuit(o, 'schroot')), max);
    b.schroot += schroot;
    v.schroot += schroot;
    l.schroot -= schroot;
    if (this.wapenkamerVoor(o)) {
      // (Niet meer dan er nog in de wapenkamers past; de rest blijft liggen.)
      const bouw = this.w.bouw;
      const kogels = Math.min(l.kogels, Math.max(0, bouw.plekInWapenkamers('kogels') - b.kogels));
      b.kogels += kogels;
      v.kogels += kogels;
      l.kogels -= kogels;
    }
    // Voorwerpen (sinds 0.41.0, deel B): alles gaat mee, meteen in de voorraad (de kist of een wapenkamer), met zijn
    // kleur. De kaart komt in het verzamelmenu, en het staat in het overzicht van vandaag.
    for (const x of haalVoorwerpen(l)) {
      v.voorwerpen.push(x);
      verzameling.voegToe(x.naam, x.zeld);
      this.w.bewaarVoorwerp?.(x);
    }
    b.lichamen = (b.lichamen ?? 0) + 1;
    o.buit = b;
    if (Lichamen.leeg(l)) this.w.lichamen.weg(l);

  }

  /** Zoveel lappen of schroot kan deze looter nog kwijt in de opslagen, naast wat hij al bij zich heeft (sinds 0.58.0). */
  private plekVoorBuit(o: Overlevende, soort: 'lappen' | 'schroot'): number {
    return Math.max(0, (this.w.plekInOpslag?.(soort) ?? Infinity) - (o.buit?.[soort] ?? 0));
  }

  /** Wat een looter draagt, voor zijn draagruimte (kogels en munten tellen niet). */
  private buitLast(b: Buit): Last {
    return { eten: b.eten, lappen: b.lappen, schroot: b.schroot };
  }

  /** Zoveel plekken heeft een looter (sinds 0.42.0): draagruimte.looter, plus zijn rugtas. */
  looterPlekken(o: Overlevende): number {
    return instellingen.draagruimte.looter + rugtasPlekken(o.kleding.rugtas);
  }

  /** De voorraad voorwerpen (de kist en de wapenkamers; zonder SpelScene alleen de wapenkamers). */
  private bakken(): readonly VoorraadPlek[] {
    return this.w.bakken?.() ?? this.w.bouw.wapenkamers;
  }

  /** De plek in de voorraad waar de slechtste van deze soort ligt (die hij niet overslaat), of null. */
  private bakMet(namen: readonly VoorwerpNaam[], o: Overlevende): VoorraadPlek | null {
    let beste: VoorraadPlek | null = null;
    let kleur = Infinity;
    for (const b of this.bakken()) {
      if (o.overslaan.has(b)) continue;
      const i = slechtste(b.voorwerpen, namen);
      if (i >= 0 && trede(b.voorwerpen[i].zeld) < kleur) {
        kleur = trede(b.voorwerpen[i].zeld);
        beste = b;
      }
    }
    return beste;
  }

  /**
   * Eten of kogels die hij niet kwijt kan (de plek is weg of onbereikbaar): in een bundeltje op de grond, zodat hij verder
   * kan (sinds 0.55.0; eerst was het weg). De held of een andere looter kan het oppakken.
   */
  private legNeer(o: Overlevende, wat: 'eten' | 'kogels'): void {
    const b = o.buit;
    if (!b) return;
    if (b[wat] > 0) this.w.lichamen.legBundel(o.x, o.y, { [wat]: b[wat] });
    b[wat] = 0;
    if (wat === 'eten') return;
    // (Voorwerpen gaan sinds 0.41.0 meteen naar de voorraad; deze drie zijn altijd 0.)
    b.bijlen = 0;
    b.pistolen = 0;
    b.radios = 0;
  }

  /** De buit afgeven op de plek waar hij nu is. */
  private geefAf(o: Overlevende, naar: 'proviand' | 'wapenkamer' | 'post' | 'opslag'): void {
    const b = o.buit;
    if (!b) return;
    if (naar === 'proviand') {
      this.w.proviand.leg(b.eten);
      b.eten = 0; // (wat niet meer past, is verloren; hij nam alleen mee wat paste)
    } else if (naar === 'wapenkamer') {
      // In de wapenkamer waar hij staat; is die vol, dan in de volgende. Wat nergens past, laat hij vallen (sinds 0.23.0).
      const bouw = this.w.bouw;
      const wk = o.werk?.soort === 'afgeven' && o.werk.naar === 'wapenkamer' ? o.werk.wk : undefined;
      bouw.legInWapenkamers('kogels', b.kogels, o, wk);
      bouw.legInWapenkamers('bijlen', b.bijlen, o, wk);
      bouw.legInWapenkamers('pistolen', b.pistolen, o, wk);
      bouw.legInWapenkamers('radios', b.radios, o, wk);
      b.kogels = 0;
      b.bijlen = 0;
      b.pistolen = 0;
      b.radios = 0;
    } else {
      if (b.lappen > 0) this.w.geefLappen(b.lappen, o);
      if (b.munten > 0) this.w.geefMunten(b.munten, o.x, o.y);
      if (b.schroot > 0) this.w.geefSchroot?.(b.schroot);
      b.lappen = 0;
      b.munten = 0;
      b.schroot = 0;
    }
  }

  // ---------------------------------------------------------------- waar hij heen loopt

  /** Zet zijn doel voor deze stap (en of hij moet lopen). */
  /** Weer verder met zijn werk (sinds 0.24.1, na het vluchten): opnieuw kiezen, en het doel van zijn stap zetten. */
  hervat(o: Overlevende): void {
    if (o.werk && o.werk.soort !== 'wachten' && this.geldig(o.werk)) this.zetDoel(o);
    else this.kies(o);
  }

  private zetDoel(o: Overlevende): void {
    const p = this.plekVoor(o, o.werk);
    if (!p) return;
    o.doel.x = p.x;
    o.doel.y = p.y;
    o.route.length = 0;
    o.stand = Math.hypot(p.x - o.x, p.y - o.y) > 4 ? 'loopt' : 'thuis';
  }

  /** Waar hij gaat staan voor stap `s` (sinds 0.55.0 ook voor een stap die hij nog kan kiezen). */
  private plekVoor(o: Overlevende, s: WerkStap | null): Punt | null {
    const g = o.werkGebouw;
    if (!s) return null;
    const nummer = this.mensen().indexOf(o);
    switch (s.soort) {
      case 'bijlHalen':
      case 'hamerHalen':
      case 'schepHalen':
      case 'houweelHalen':
        return 'soort' in s.van ? this.voor(s.van as Bouwwerk, nummer) : { x: s.van.x + 16, y: s.van.y + 10 };
      case 'graven': {
        // Een tunnel: bij het uiteinde waar hij al bij kan. Een gracht: ernaast, aan zijn kant.
        const b = s.plan;
        if (b.soort === 'tunnel') return this.w.bouw.graafPlek(b, o);
        // Een val (sinds 0.53.0, deel J): vlak naast de kuil, aan zijn kant.
        if (b.soort === 'val') {
          const d = Math.hypot(o.x - b.x, o.y - b.y) || 1;
          const r = instellingen.val.maat / 2 + 12;
          return { x: b.x + ((o.x - b.x) / d) * r, y: b.y + ((o.y - b.y) / d) * r };
        }
        return this.bijLijn(b, o, instellingen.gracht.breedte / 2 + 14);
      }
      case 'hakken': {
        // Vlak naast de stam, aan zijn kant.
        const d = Math.hypot(o.x - s.boom.x, o.y - s.boom.y) || 1;
        const r = instellingen.bos.hakBereik - 6;
        return { x: s.boom.x + ((o.x - s.boom.x) / d) * r, y: s.boom.y + ((o.y - s.boom.y) / d) * r };
      }
      case 'rotsHakken': {
        // Vlak naast de rots, aan zijn kant.
        const d = Math.hypot(o.x - s.rots.x, o.y - s.rots.y) || 1;
        const r = instellingen.steen.rotsStraal + instellingen.steen.rotsBereik - 6;
        return { x: s.rots.x + ((o.x - s.rots.x) / d) * r, y: s.rots.y + ((o.y - s.rots.y) / d) * r };
      }
      case 'oppakken':
        return s.stam;
      case 'wegbrengen':
      case 'steenWegbrengen':
        return s.naar ? { x: s.naar.x, y: s.naar.y } : g ? this.voor(g, nummer) : null;
      case 'halen':
        return s.stof === 'hout' ? { x: s.van.x, y: s.van.y } : this.voor(s.van, nummer);
      case 'bouwen': {
        const b = s.plan;
        if (b.soort === 'brug') return this.brugKant(b, o);
        // (Een stuk tunnel, sinds 0.50.0: bij het uiteinde waar hij al bij kan; het hout vliegt erheen.)
        if (b.soort === 'tunnel') return this.w.bouw.graafPlek(b, o);
        // (Een volgend niveau van je woning, sinds 0.49.0: de oude woning staat er nog en is vast; dus vóór de ingang.)
        if (b.soort === 'woning') return this.voor(b, nummer);
        if (b.soort !== 'muur') return { x: b.x, y: b.y };
        return this.bijMuur(b, o);
      }
      case 'herstellen': {
        const d = s.doel;
        // Een gebouw met een ingang: vóór de ingang. Een stuk muur: ervoor, aan zijn kant (zoals bij bouwen).
        if ('plan' in d) {
          if (d.soort === 'muur') return this.bijMuur(d, o);
          if (d.soort === 'brug') return this.brugKant(d, o);
          return d.draai ? this.voor(d, nummer) : { x: d.x, y: d.y };
        }
        if (d === this.w.proviand) return this.w.proviand.standPlek(nummer);
        const m = this.w.herstellen.midden(d, o);
        // Een tent: vóór de ingang (de plek waar een overlevende bij de tent staat).
        return 'slaapplekken' in d ? this.tentPlek(d, nummer) : m;
      }
      case 'looten':
        return s.lichaam;
      case 'plukken': {
        // Vlak naast de struik, aan zijn kant.
        const d = Math.hypot(o.x - s.struik.x, o.y - s.struik.y) || 1;
        const r = instellingen.bessen.maat + 6;
        return { x: s.struik.x + ((o.x - s.struik.x) / d) * r, y: s.struik.y + ((o.y - s.struik.y) / d) * r };
      }
      case 'afgeven':
        if (s.naar === 'proviand') return this.w.proviand.standPlek(nummer);
        if (s.naar === 'wapenkamer') return this.voor(s.wk, nummer);
        // (De opslag, sinds 0.42.0: zoals een bouwer daar hout haalt.)
        if (s.naar === 'opslag') return { x: s.opslag.x, y: s.opslag.y };
        return g ? this.voor(g, nummer) : null;
      case 'wachten':
        return g ? this.voor(g, nummer) : null;
      // Sinds 0.51.0: vóór de wapenkamer; op de munitiekist (je loopt eroverheen).
      case 'kogelsHalen':
        return this.voor(s.van, nummer);
      case 'kogelsBrengen':
        return s.naar.soort === 'munitiekist' ? { x: s.naar.x, y: s.naar.y } : this.voor(s.naar, nummer);
    }
  }

  /** Een stuk muur: het punt van de lijn het dichtst bij hem, een stukje ervoor (aan zijn kant). */
  private bijMuur(b: Bouwwerk, o: Overlevende): Punt {
    return this.bijLijn(b, o, instellingen.muur.dikte / 2 + 12);
  }

  /** Naast een lijnvormig bouwwerk (een muur, of sinds 0.50.0 een gracht), aan zijn kant, `r` van het midden van de lijn. */
  private bijLijn(b: Bouwwerk, o: Overlevende, r: number): Punt {
    const lx = b.bx - b.ax;
    const ly = b.by - b.ay;
    const t = Math.max(0, Math.min(1, ((o.x - b.ax) * lx + (o.y - b.ay) * ly) / (lx * lx + ly * ly || 1)));
    const px = b.ax + lx * t;
    const py = b.ay + ly * t;
    const d = Math.hypot(o.x - px, o.y - py) || 1;
    return { x: px + ((o.x - px) / d) * r, y: py + ((o.y - py) / d) * r };
  }

  /** Vóór de ingang van een tent (in de strook). */
  private tentPlek(t: { draai: Gedraaid; vastLbx: number }, nummer: number): Punt {
    return wereld(t.vastLbx + instellingen.tent.ingangStrook - 4, ((nummer % 3) - 1) * 14, t.draai);
  }

  /** Een plek vóór de ingang van een huisje (in de strook), per werker een beetje anders. */
  voor(b: Bouwwerk, nummer: number): Punt {
    if (!b.draai) return { x: b.x, y: b.y };
    const strook = b.soort === 'wapenkamer' ? instellingen.wapenkamer.ingangStrook : instellingen.taken.ingangStrook;
    const half = isHuis(b.soort) ? maatVan(b.soort).diep / 2 : 0;
    return wereld(half + strook - 4, ((nummer % 5) - 2) * 16, b.draai);
  }
}
