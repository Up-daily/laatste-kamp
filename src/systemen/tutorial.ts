// De tutorial (sinds 0.45.0, stap K22; extra nachtopdracht deel A). Een korte uitleg van de basis van de eerste dagen,
// stap voor stap, op het moment dat het nodig is. Los van Phaser (spelregels, zie WERKAFSPRAKEN punt 10): het spel
// geeft af en toe een `TutorialKijk` (wat er nu is), dit bestand zegt welke stap er nu staat. De HUD tekent de melding
// en de pijl. Verborgen regels (heuvels, bos, licht, fakkels als lokaas, slimme zombies) staan er bewust niet in.
// - Een stap is klaar zodra de speler het gedaan heeft (of, bij een stap die alleen iets vertelt, na een paar seconden).
// - Heeft de speler iets al gedaan voor de stap aan de beurt is (een opslag staat er al), dan valt die stap weg.
// - Een stap die nog niet kan (er zijn nog geen overlevenden), wacht; de volgende stap die wel kan, komt eerst.
// - Blijft een stap lang staan zonder dat hij gebeurt (te weinig lappen voor een tent), dan schuift hij op naar de
//   volgende dag, zodat de rest van de uitleg niet vastloopt.
// - Het spel staat nooit stil voor de tutorial.

/** Waar de pijl (of de gloed) naar wijst. */
export type TutorialDoel = 'geen' | 'vuur' | 'duim' | 'vakje' | 'lichaam' | 'boom' | 'stam' | 'bouwknop' | 'opslag' | 'wachtende' | 'hut' | 'proviand' | 'kist';

/** Wat er nu in het spel is (het spel vult dit in). Tellers tellen alles wat er ooit gebeurde. */
export interface TutorialKijk {
  fase: 'dag' | 'nacht' | 'ochtend';
  /** Het nummer van de nacht (en van de dag erna). */
  nacht: number;
  /** Na 18:00 (de avond). */
  avond: boolean;
  /** Zoveel beeldpunten liep de held (in totaal). */
  gelopen: number;
  /** Zoveel lichamen doorzocht (in totaal). */
  gelooted: number;
  /** Er liggen lichamen met iets erin. */
  lichamen: number;
  /** De held heeft een hakbijl, en houdt hem vast. */
  bijl: boolean;
  bijlInHand: boolean;
  /** De held draagt nu hout. */
  draagtHout: boolean;
  /** Er liggen stammen op de grond. */
  stammen: number;
  /** Een opslag: geen, alleen getekend, of af. */
  opslag: 'geen' | 'plan' | 'af';
  /** Zoveel keer gooide de held hout in het vuur. */
  houtInVuur: number;
  /** Het vuur is helemaal heel (er kan geen hout in). */
  vuurVol: boolean;
  /** Er staat (of is getekend) een tent naast je eigen tent. */
  tent: boolean;
  /** Zoveel overlevenden wachten bij het vuur. */
  wachtenden: number;
  /** Zoveel overlevenden wonen in het kamp. */
  inKamp: number;
  /** Een houthakkershut: geen, alleen getekend, of af; en of er een hakbijl in ligt. */
  hut: 'geen' | 'plan' | 'af';
  hutBijl: boolean;
  /** Zoveel overlevenden hakken voor je (houthakker). */
  houthakkers: number;
  /** Zoveel keer legde de held eten in de proviand. */
  etenGelegd: number;
  /** Het bord met de uitrusting is open geweest. */
  uitrusting: boolean;
  /** Er staat (of is getekend) een stuk muur, een poort, een losse fakkel. */
  muur: boolean;
  poort: boolean;
  fakkel: boolean;
  /** De held bouwde of herstelde iets in het donker. */
  nachtGebouwd: boolean;
}

export type TutorialStapId =
  | 'vuur'
  | 'lopen'
  | 'looten'
  | 'hakken'
  | 'opslag'
  | 'opslagHout'
  | 'vuurHout'
  | 'proviand'
  | 'kist'
  | 'tent'
  | 'aannemen'
  | 'hut'
  | 'houthakker'
  | 'muur'
  | 'poort'
  | 'fakkel'
  | 'nacht'
  | 'klaar';

interface StapRegel {
  id: TutorialStapId;
  /** Kan deze stap nu (anders wacht hij)? */
  kan: (k: TutorialKijk) => boolean;
  /** Is het al gedaan voor deze stap aan de beurt is? Dan valt hij weg. */
  al?: (k: TutorialKijk) => boolean;
  /** Is de stap klaar? `s`: zo lang staat hij al (seconden), `b`: hoe het was toen hij begon. */
  klaar: (k: TutorialKijk, s: number, b: TutorialKijk) => boolean;
  /** Waar de pijl naar wijst. */
  doel: (k: TutorialKijk) => TutorialDoel;
  /** Een stap die alleen iets vertelt: hij schuift nooit op (hij is na een paar seconden klaar). */
  vertel?: boolean;
}

/** Zo lang staat een stap die alleen iets vertelt (seconden). */
export const VERTEL_SECONDEN = 7;
/** Zo lang mag een stap staan zonder dat hij gebeurt, voor hij opschuift naar de volgende dag (seconden). */
export const GEDULD_SECONDEN = 75;
/** Zo ver moet de held lopen voor de stap "lopen" klaar is (beeldpunten). */
export const LOOP_AFSTAND = 220;
/** Na zoveel nachten is de tutorial hoe dan ook klaar (een stap die nooit lukt, houdt hem niet eeuwig open). */
export const EINDE_NACHT = 8;

const dag = (k: TutorialKijk) => k.fase === 'dag';
const vanDag = (n: number) => (k: TutorialKijk) => k.fase === 'dag' && k.nacht >= n;

/** Alle stappen, op volgorde. */
export const TUTORIAL_STAPPEN: readonly StapRegel[] = [
  // Nacht 1: het vuur, lopen en vanzelf schieten.
  { id: 'vuur', kan: (k) => k.fase === 'nacht', klaar: (_k, s) => s >= VERTEL_SECONDEN - 1, doel: () => 'vuur', vertel: true },
  { id: 'lopen', kan: () => true, klaar: (k, _s, b) => k.gelopen - b.gelopen >= LOOP_AFSTAND, doel: () => 'duim' },
  // Dag 1: looten, de hakbijl, hout, de opslag, het vuur herstellen.
  // (Alleen als er lichamen liggen: zijn ze 's nachts al allemaal doorzocht, dan de volgende dag.)
  { id: 'looten', kan: (k) => dag(k) && !k.bijl && k.lichamen > 0, al: (k) => k.bijl, klaar: (k, _s, b) => k.bijl || k.gelooted > b.gelooted, doel: () => 'lichaam' },
  // Houdt hij de bijl niet vast, dan wijst de pijl eerst naar het wapenvakje (met een eigen regel tekst).
  {
    id: 'hakken',
    kan: (k) => dag(k) && k.bijl,
    al: (k) => k.opslag !== 'geen',
    klaar: (k) => k.draagtHout,
    doel: (k) => (!k.bijlInHand && !k.draagtHout ? 'vakje' : k.stammen > 0 ? 'stam' : 'boom'),
  },
  { id: 'opslag', kan: (k) => dag(k) && k.bijl, al: (k) => k.opslag !== 'geen', klaar: (k) => k.opslag !== 'geen', doel: () => 'bouwknop' },
  { id: 'opslagHout', kan: (k) => k.opslag === 'plan', al: (k) => k.opslag === 'af', klaar: (k) => k.opslag === 'af', doel: () => 'opslag' },
  {
    id: 'vuurHout',
    // (Alleen als het vuur schade heeft: is het heel, dan komt deze stap een andere dag.)
    kan: (k) => dag(k) && k.opslag === 'af' && !k.vuurVol,
    klaar: (k, _s, b) => k.houtInVuur > b.houtInVuur,
    doel: () => 'vuur',
  },
  // Dag 2: de proviand en het eten, de kist voor voorwerpen, een tent en overlevenden.
  { id: 'proviand', kan: vanDag(2), klaar: (k, s, b) => k.etenGelegd > b.etenGelegd || s >= VERTEL_SECONDEN + 2, doel: () => 'proviand', vertel: true },
  { id: 'kist', kan: vanDag(2), klaar: (k, s) => k.uitrusting || s >= VERTEL_SECONDEN + 2, doel: () => 'kist', vertel: true },
  { id: 'tent', kan: vanDag(2), al: (k) => k.tent, klaar: (k) => k.tent, doel: () => 'bouwknop' },
  { id: 'aannemen', kan: (k) => dag(k) && k.wachtenden > 0, al: (k) => k.inKamp > 0, klaar: (k, _s, b) => k.inKamp > b.inKamp, doel: () => 'wachtende' },
  // Zodra er overlevenden zijn: de houthakkershut en een houthakker.
  { id: 'hut', kan: (k) => dag(k) && k.inKamp > 0, al: (k) => k.hut !== 'geen', klaar: (k) => k.hut !== 'geen', doel: () => 'bouwknop' },
  {
    id: 'houthakker',
    kan: (k) => dag(k) && k.hut === 'af' && k.inKamp > 0,
    al: (k) => k.houthakkers > 0 && k.hutBijl,
    klaar: (k) => k.houthakkers > 0 && k.hutBijl,
    doel: () => 'hut',
  },
  // Dag 3: muur en poort, fakkels, en 's nachts bouwen en herstellen.
  { id: 'muur', kan: vanDag(3), al: (k) => k.muur, klaar: (k) => k.muur, doel: () => 'bouwknop' },
  { id: 'poort', kan: (k) => dag(k) && k.muur, al: (k) => k.poort, klaar: (k) => k.poort, doel: () => 'bouwknop' },
  { id: 'fakkel', kan: vanDag(3), al: (k) => k.fakkel, klaar: (k) => k.fakkel, doel: () => 'bouwknop' },
  {
    id: 'nacht',
    kan: (k) => k.nacht >= 3 && (k.avond || (k.fase === 'nacht' && k.nacht >= 4)),
    klaar: (k, s) => k.nachtGebouwd || s >= VERTEL_SECONDEN + 4,
    doel: () => 'geen',
    vertel: true,
  },
  // Het einde: als al het andere gedaan is (of na nacht EINDE_NACHT).
  { id: 'klaar', kan: () => true, klaar: (_k, s) => s >= VERTEL_SECONDEN - 2, doel: () => 'geen', vertel: true },
];

/** Wat er van de tutorial bewaard wordt (in het opgeslagen spel). */
export interface BewaardeTutorial {
  aan: boolean;
  gedaan: string[];
}

/** De huidige stap (voor de HUD): welke, en waar de pijl naar wijst. */
export interface TutorialNu {
  id: TutorialStapId;
  doel: TutorialDoel;
}

/**
 * De tutorial van één spel. `werkBij` met wat er nu is; `nu` is de stap die er staat (of null: even niets, of klaar).
 * Zuinig: het spel roept hem een paar keer per seconde aan, niet elk beeld.
 */
export class Tutorial {
  aan = false;
  /** De tutorial is helemaal doorlopen (de laatste stap is klaar). */
  klaar = false;
  private readonly gedaan = new Set<TutorialStapId>();
  /** Stappen die vandaag lang bleven staan: ze komen morgen terug. */
  private readonly uitgesteld = new Set<TutorialStapId>();
  private uitgesteldOp = -1;
  private huidig: StapRegel | null = null;
  private begin: TutorialKijk | null = null;
  private seconden = 0;
  /** Teller die ophoogt als de stap wisselt (de HUD weet zo dat er een nieuwe tekst moet). */
  wissel = 0;

  /** Vanaf het begin (het eerste spel, of de tutorial weer aanzetten op het pauzebord). */
  start(): void {
    this.aan = true;
    this.klaar = false;
    this.gedaan.clear();
    this.uitgesteld.clear();
    this.huidig = null;
    this.begin = null;
    this.seconden = 0;
    this.wissel++;
  }

  /** Uitzetten (pauzebord, of een ouder spel zonder tutorial). */
  stop(): void {
    this.aan = false;
    this.huidig = null;
    this.wissel++;
  }

  /** De stap die er nu staat, of null. */
  get nu(): TutorialNu | null {
    if (!this.aan || !this.huidig || !this.kijk) return null;
    return { id: this.huidig.id, doel: this.huidig.doel(this.kijk) };
  }

  /** Is deze stap al gedaan? */
  isGedaan(id: TutorialStapId): boolean {
    return this.gedaan.has(id);
  }

  private kijk: TutorialKijk | null = null;

  /**
   * Bijwerken met wat er nu is, `dt` seconden na de vorige keer. `zichtbaar`: staat de melding in beeld? Zo niet
   * (de titel, de zonsopgang, pauze), dan loopt de tijd van de stap niet door; wat de speler doet, telt wel.
   */
  werkBij(k: TutorialKijk, dt: number, zichtbaar = true): void {
    this.kijk = k;
    if (!this.aan) return;
    // Een nieuwe dag: wat gisteren opschoof, mag weer.
    if (k.nacht !== this.uitgesteldOp) {
      this.uitgesteld.clear();
      this.uitgesteldOp = k.nacht;
    }
    if (this.huidig) {
      if (zichtbaar) this.seconden += dt;
      const h = this.huidig;
      if (h.klaar(k, this.seconden, this.begin ?? k)) {
        this.markeer(h.id);
      } else if (!h.kan(k)) {
        // Kan even niet meer (de dag is om): later verder.
        this.zet(null, k);
      } else if (!h.vertel && h.id !== 'lopen' && this.seconden >= GEDULD_SECONDEN && this.volgende(k, h.id)) {
        this.uitgesteld.add(h.id);
        this.zet(null, k);
      }
    }
    if (!this.huidig && this.aan) this.zet(this.kies(k), k);
  }

  private markeer(id: TutorialStapId): void {
    this.gedaan.add(id);
    this.huidig = null;
    this.wissel++;
    if (id === 'klaar') {
      this.klaar = true;
      this.aan = false;
    }
  }

  private zet(stap: StapRegel | null, k: TutorialKijk): void {
    if (stap === this.huidig) return;
    this.huidig = stap;
    this.begin = { ...k };
    this.seconden = 0;
    this.wissel++;
  }

  /**
   * Testmenu: de stap die er nu staat is klaar (staat er niets, dan de eerstvolgende die nog open is). Zo zie je alle
   * meldingen snel achter elkaar.
   */
  slaOver(): void {
    if (!this.aan) return;
    if (this.huidig) {
      this.markeer(this.huidig.id);
      return;
    }
    const open = TUTORIAL_STAPPEN.find((s) => !this.gedaan.has(s.id) && s.id !== 'klaar');
    this.markeer(open ? open.id : 'klaar');
  }

  /** Is er na `id` een andere stap die nu kan (om naar op te schuiven)? */
  private volgende(k: TutorialKijk, id: TutorialStapId): boolean {
    let voorbij = false;
    for (const s of TUTORIAL_STAPPEN) {
      if (s.id === id) {
        voorbij = true;
        continue;
      }
      if (voorbij && s.id !== 'klaar' && !this.gedaan.has(s.id) && !this.uitgesteld.has(s.id) && s.kan(k) && !s.al?.(k)) return true;
    }
    return false;
  }

  /** De eerste stap die nog niet gedaan is en nu kan (wat al gebeurd is, valt weg). */
  private kies(k: TutorialKijk): StapRegel | null {
    for (const s of TUTORIAL_STAPPEN) {
      if (this.gedaan.has(s.id)) continue;
      if (s.id === 'klaar') {
        // Alleen als al het andere gedaan is, of na nacht EINDE_NACHT (wat dan nog open staat, vervalt).
        return k.nacht >= EINDE_NACHT || TUTORIAL_STAPPEN.every((x) => x.id === 'klaar' || this.gedaan.has(x.id)) ? s : null;
      }
      if (s.al?.(k)) {
        this.gedaan.add(s.id);
        continue;
      }
      if (this.uitgesteld.has(s.id)) continue;
      if (s.kan(k)) return s;
    }
    return null;
  }

  bewaar(): BewaardeTutorial {
    return { aan: this.aan, gedaan: [...this.gedaan] };
  }

  laad(b: BewaardeTutorial | undefined): void {
    this.gedaan.clear();
    this.uitgesteld.clear();
    this.huidig = null;
    this.begin = null;
    this.seconden = 0;
    this.wissel++;
    // Een ouder spel (zonder tutorial): de tutorial staat uit.
    if (!b || !Array.isArray(b.gedaan)) {
      this.aan = false;
      this.klaar = false;
      return;
    }
    for (const id of b.gedaan) if (TUTORIAL_STAPPEN.some((s) => s.id === id)) this.gedaan.add(id as TutorialStapId);
    this.klaar = this.gedaan.has('klaar');
    this.aan = !!b.aan && !this.klaar;
  }
}
