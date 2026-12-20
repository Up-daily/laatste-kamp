// Geluid (sinds 0.13.0) en muziek (sinds 0.13.1).
// - De meeste geluiden worden met code gemaakt (geluidMaker.ts). Kreunen, kampvuur en mes komen sinds 0.13.1 uit
//   echte opnames, en sinds 0.13.2 ook het sterven van een zombie. Allemaal uit
//   opnames met een vrije licentie (CC0): kleine .kgl-bestanden in public/geluid/ (geluidBestand.ts). Herkomst:
//   docs/GELUID-HERKOMST.md. Ontbreekt een opname, dan speelt het spel gewoon door (mes en sterven: met het gemaakte
//   geluid; kreunen en vuur: stil).
// - Muziek: overdag een rustig stuk (mp3, public/geluid/muziek-dag.mp3); 's nachts geen muziek, alleen het vuur en de
//   zombies (die zijn spannend genoeg). De muziek wordt gestreamd (niet helemaal uitgepakt in het geheugen) en pas
//   geladen als de muziek aan staat. Eigen knop op het pauzebord, onthouden.
// - iPhone: geluid mag pas na de eerste tik op het scherm. Bij elke tik kijken we of het geluid nog loopt, en
//   anders zetten we het weer aan (ook in de app op het beginscherm, na terugkomen uit een andere app).
// - Zuinig: geluid stopt in de pauze en als het spel op de achtergrond staat; hooguit een paar geluiden tegelijk
//   (per soort en in totaal); geluid buiten gehoorsafstand wordt niet eens gestart.
// - Ver weg klinkt zachter dan dichtbij, en een beetje links of rechts.
// - Voor later (nog geen spelregels): elk geluid in de wereld heeft een "luidheid" (hoe ver het te horen is). Wie wil
//   weten dat er een geluid was (later: zombies die op een schot afkomen, een geluiddemper die de luidheid kleiner
//   maakt), luistert met `geluid.luister`. Dat gebeurt los van aan of uit: geluid uitzetten verandert de spelregels niet.

import { instellingen } from '../config/instellingen';
import { lees, bewaar } from './opslag';
import { codeNamen, isCodeNaam, maakGeluid, METINGEN, type GeluidNaam } from './geluidMaker';
import { laadOpname, maakLus } from './geluidBestand';

export type { GeluidNaam } from './geluidMaker';

interface Punt {
  x: number;
  y: number;
}

/** Wat een luisteraar hoort: welk geluid, waar, en hoe ver het reikt (beeldpunten). */
export interface Gehoord {
  naam: GeluidNaam;
  x: number;
  y: number;
  luidheid: number;
}

type Luisteraar = (gehoord: Gehoord) => void;

const SLEUTEL = 'geluid';
const SLEUTEL_MUZIEK = 'muziek';
/** Waar de geluidsbestanden staan (naast het spel). */
const MAP = `${import.meta.env.BASE_URL}geluid/`;

class Geluid {
  private ctx: AudioContext | null = null;
  private hoofd: GainNode | null = null;
  /** Gemaakte geluiden (één per naam). */
  private readonly fragmenten = new Map<GeluidNaam, AudioBuffer>();
  /** Opnames (een paar varianten per naam). Gaan voor op de gemaakte geluiden. */
  private readonly opnames = new Map<GeluidNaam, AudioBuffer[]>();
  private readonly spelend = new Map<GeluidNaam, number>();
  private totaal = 0;
  private aanStand = lees(SLEUTEL) !== 'uit';
  private muziekStand = lees(SLEUTEL_MUZIEK) !== 'uit';
  private gepauzeerd = false;
  private verborgen = false;
  /** Waar de speler "luistert" (de held), en of er een plek is. */
  private oor: Punt | null = null;
  private readonly luisteraars: Luisteraar[] = [];
  private vuurBron: AudioBufferSourceNode | null = null;
  private vuurVolume: GainNode | null = null;
  private vuurGetoond = -1;
  private klaarGezet = false;
  /** Muziek: het audio-element (gestreamd), zijn volume, en of het nu dag is (dan speelt hij). */
  private muziek: HTMLAudioElement | null = null;
  private muziekVolume: GainNode | null = null;
  private dag = false;
  private muziekStop = 0;
  /** Het muziekbestand ontbreekt of is kapot: niet steeds opnieuw proberen. */
  private muziekKapot = false;

  /** Eén keer, bij de start: luister naar de eerste (en elke volgende) tik, en naar wegklikken van het spel. */
  zetKlaar(): void {
    if (this.klaarGezet) return;
    this.klaarGezet = true;
    const tik = (): void => this.ontgrendel();
    // Op de iPhone moet het in de afhandeling van de tik zelf gebeuren (touchend of pointerup).
    for (const soort of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
      window.addEventListener(soort, tik, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      this.verborgen = document.hidden;
      this.werkStandBij();
    });
  }

  get aan(): boolean {
    return this.aanStand;
  }

  get muziekAan(): boolean {
    return this.muziekStand;
  }

  /** De knop op het pauzebord: geluid aan of uit (ook de muziek), en dat onthouden. */
  zetAan(aan: boolean): void {
    this.aanStand = aan;
    bewaar(SLEUTEL, aan ? 'aan' : 'uit');
    if (aan) this.ontgrendel();
    this.werkStandBij();
  }

  /** De knop op het pauzebord: muziek aan of uit, en dat onthouden. Wordt aangeroepen vanuit een tik. */
  zetMuziekAan(aan: boolean): void {
    this.muziekStand = aan;
    bewaar(SLEUTEL_MUZIEK, aan ? 'aan' : 'uit');
    if (aan) this.ontgrendel();
    this.werkStandBij();
  }

  /** Dag of nacht: overdag speelt de muziek (zacht aan), 's nachts niet (zacht uit). */
  zetDag(dag: boolean): void {
    if (dag === this.dag) return;
    this.dag = dag;
    this.werkMuziekBij();
  }

  /** De pauze: alles stil (de geluidskaart gaat ook echt in rust, dat scheelt batterij). */
  zetPauze(pauze: boolean): void {
    this.gepauzeerd = pauze;
    this.werkStandBij();
  }

  /** Waar de held staat: daar hoort de speler. Ver weg = zachter. */
  zetOor(p: Punt | null): void {
    this.oor = p;
  }

  /** Voor later: hoor elk geluid in de wereld (ook als het geluid uit staat). Geeft een functie om te stoppen. */
  luister(luisteraar: Luisteraar): () => void {
    this.luisteraars.push(luisteraar);
    return () => {
      const i = this.luisteraars.indexOf(luisteraar);
      if (i >= 0) this.luisteraars.splice(i, 1);
    };
  }

  /**
   * Een geluid laten klinken. Met een plek: ver weg zachter (en buiten gehoorsafstand niet). `demping` (0 tot 1)
   * maakt het geluid zachter en kleiner van luidheid (later: geluiddemper). Zonder plek: gewoon, overal even hard.
   */
  speel(naam: GeluidNaam, plek?: Punt, demping = 1): void {
    const g = instellingen.geluid;
    const soort = g.soorten[naam];
    if (plek && this.luisteraars.length > 0 && soort.luidheid > 0) {
      const gehoord: Gehoord = { naam, x: plek.x, y: plek.y, luidheid: soort.luidheid * demping };
      for (const l of this.luisteraars) l(gehoord);
    }
    const ctx = this.ctx;
    if (!ctx || !this.hoofd || ctx.state !== 'running' || !this.mag) return;
    // Niet te veel tegelijk: per soort en in totaal.
    const nu = this.spelend.get(naam) ?? 0;
    if (nu >= soort.maxTegelijk || this.totaal >= g.maxTegelijk) return;
    let volume = soort.volume * demping;
    let pan = 0;
    if (plek && this.oor) {
      const dx = plek.x - this.oor.x;
      const d = Math.hypot(dx, plek.y - this.oor.y);
      if (d >= g.hoorBereik) return;
      const dichtbij = 1 - d / g.hoorBereik;
      volume *= dichtbij * dichtbij;
      pan = Math.max(-g.panMax, Math.min(g.panMax, dx / g.panBreedte));
    }
    if (volume < 0.01) return;
    const fragment = this.fragment(naam);
    if (!fragment) return;
    const bron = ctx.createBufferSource();
    bron.buffer = fragment;
    // Een klein beetje verschil in toonhoogte, zodat herhaalde geluiden (schoten, hakken) niet mechanisch klinken.
    // Sinds 0.37.0 kan een soort ook een vaste andere toonhoogte hebben (de brul van de baas: een kreun, veel lager).
    const toon = 'toon' in soort ? soort.toon : 1;
    bron.playbackRate.value = toon * (1 + (Math.random() * 2 - 1) * soort.variatie);
    const sterkte = ctx.createGain();
    sterkte.gain.value = volume;
    bron.connect(sterkte);
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const links = ctx.createStereoPanner();
      links.pan.value = pan;
      sterkte.connect(links).connect(this.hoofd);
    } else {
      sterkte.connect(this.hoofd);
    }
    this.spelend.set(naam, nu + 1);
    this.totaal++;
    bron.onended = () => {
      this.spelend.set(naam, Math.max(0, (this.spelend.get(naam) ?? 1) - 1));
      this.totaal = Math.max(0, this.totaal - 1);
      bron.disconnect();
    };
    bron.start();
  }

  /**
   * Het kampvuur: een zacht knisperen dat altijd doorloopt (zolang het vuur brandt), harder als de held dichtbij is.
   * `plek` = het vuur, of null als het niet brandt. Elk beeld aanroepen mag: er verandert alleen iets bij een verschil.
   */
  zetVuur(plek: Punt | null): void {
    const g = instellingen.geluid;
    let doel = 0;
    if (plek && this.oor) {
      const d = Math.hypot(plek.x - this.oor.x, plek.y - this.oor.y);
      const dichtbij = Math.max(0, 1 - d / g.vuurBereik);
      doel = g.vuurZacht + (g.vuurDichtbij - g.vuurZacht) * dichtbij * dichtbij;
    }
    doel = Math.round(doel * 100) / 100;
    const ctx = this.ctx;
    if (!ctx || !this.hoofd) return;
    // De lus start één keer (zodra de opname er is) en loopt daarna altijd door; alleen het volume verandert.
    // (In 0.13.0 werd de lus aan begin en eind zacht gemaakt: daardoor viel het geluid elke 3 seconden even weg.)
    if (!this.vuurBron && doel > 0) {
      const lus = this.opnames.get('vuur')?.[0];
      if (!lus) return;
      this.vuurVolume = ctx.createGain();
      this.vuurVolume.gain.value = 0;
      this.vuurVolume.connect(this.hoofd);
      this.vuurBron = ctx.createBufferSource();
      this.vuurBron.buffer = lus;
      this.vuurBron.loop = true;
      this.vuurBron.connect(this.vuurVolume);
      this.vuurBron.start();
      this.vuurGetoond = -1;
    }
    if (doel === this.vuurGetoond) return;
    this.vuurGetoond = doel;
    // Rustig naar het nieuwe volume (geen sprongen).
    this.vuurVolume?.gain.setTargetAtTime(doel, ctx.currentTime, 0.25);
  }

  // ---------------------------------------------------------------- binnenkant

  private get mag(): boolean {
    return this.aanStand && !this.gepauzeerd && !this.verborgen;
  }

  /** Bij een tik: maak de geluidskaart aan (de eerste keer) en zet hem aan als dat mag. */
  private ontgrendel(): void {
    if (!this.aanStand) return;
    if (!this.ctx) {
      const Kaart = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Kaart) return;
      try {
        this.ctx = new Kaart({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.hoofd = this.ctx.createGain();
      this.hoofd.gain.value = instellingen.geluid.volume;
      this.hoofd.connect(this.ctx.destination);
      // De iPhone wil in dezelfde tik echt iets horen afspelen: een heel kort stil fragment.
      const stil = this.ctx.createBufferSource();
      stil.buffer = this.ctx.createBuffer(1, 1, METINGEN);
      stil.connect(this.ctx.destination);
      stil.start();
      this.maakAlles();
      this.laadOpnames();
    }
    // Muziek: het element moet op de iPhone de eerste keer in een tik starten; daarna mag het ook later.
    if (this.muziekStand && !this.muziek && !this.muziekKapot) this.maakMuziek();
    this.werkStandBij();
  }

  /** De gemaakte geluiden vooraf uitrekenen, één per keer met een pauze ertussen (geen hapering). */
  private maakAlles(): void {
    const namen = codeNamen.filter((n) => !this.fragmenten.has(n));
    const volgende = (): void => {
      const naam = namen.shift();
      if (!naam) return;
      this.fragment(naam);
      window.setTimeout(volgende, 30);
    };
    window.setTimeout(volgende, 30);
  }

  /** De opnames ophalen (klein, samen ongeveer 90 KB). Wat niet lukt, blijft weg: dan de terugval of stilte. */
  private laadOpnames(): void {
    const { opnames, vuurOverloop } = instellingen.geluid;
    for (const [naam, bestanden] of Object.entries(opnames) as [GeluidNaam, readonly string[]][]) {
      for (const bestand of bestanden) {
        void laadOpname(`${MAP}${bestand}.kgl`).then((opname) => {
          const ctx = this.ctx;
          if (!opname || !ctx) return;
          const metingen = naam === 'vuur' ? maakLus(opname, vuurOverloop) : opname.metingen;
          const buffer = ctx.createBuffer(1, metingen.length, opname.rate);
          buffer.getChannelData(0).set(metingen);
          const lijst = this.opnames.get(naam) ?? [];
          lijst.push(buffer);
          this.opnames.set(naam, lijst);
        });
      }
    }
  }

  /** Het fragment voor dit geluid: een opname (willekeurige variant) als die er is, anders het gemaakte geluid. */
  private fragment(naam: GeluidNaam): AudioBuffer | null {
    const opnames = this.opnames.get(naam);
    if (opnames && opnames.length > 0) return opnames[Math.floor(Math.random() * opnames.length)];
    if (!isCodeNaam(naam) || !this.ctx) return null;
    let f = this.fragmenten.get(naam);
    if (!f) {
      const metingen = maakGeluid(naam);
      f = this.ctx.createBuffer(1, metingen.length, METINGEN);
      f.getChannelData(0).set(metingen);
      this.fragmenten.set(naam, f);
    }
    return f;
  }

  /** De muziek: een gestreamd mp3-bestand, via een volumeknop van de geluidskaart (zodat we zacht kunnen in- en uitfaden). */
  private maakMuziek(): void {
    const ctx = this.ctx;
    if (!ctx || !this.hoofd) return;
    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.src = `${MAP}${instellingen.geluid.muziek.bestand}`;
    // Op de iPhone kan het volume van een audio-element niet omlaag; daarom gaat het door de geluidskaart.
    try {
      const bron = ctx.createMediaElementSource(el);
      this.muziekVolume = ctx.createGain();
      this.muziekVolume.gain.value = 0;
      bron.connect(this.muziekVolume).connect(this.hoofd);
    } catch {
      return;
    }
    el.addEventListener('error', () => {
      // Geen bestand of kapot: dan maar zonder muziek (het spel gaat gewoon door).
      this.muziekKapot = true;
      this.muziek = null;
    });
    this.muziek = el;
    // In deze tik één keer starten (iPhone), daarna regelt werkMuziekBij of hij echt hoort te spelen.
    void el.play().catch(() => undefined);
    this.werkMuziekBij();
  }

  /** Muziek aan of uit, zacht in en uit: alleen overdag, met geluid en muziek aan, niet in de pauze of op de achtergrond. */
  private werkMuziekBij(): void {
    const ctx = this.ctx;
    const el = this.muziek;
    if (!ctx || !el || !this.muziekVolume) return;
    const spelen = this.muziekStand && this.dag && this.mag;
    const { volume, faadSeconden } = instellingen.geluid.muziek;
    window.clearTimeout(this.muziekStop);
    if (spelen) {
      if (el.paused) void el.play().catch(() => undefined);
      this.muziekVolume.gain.setTargetAtTime(volume, ctx.currentTime, faadSeconden / 3);
    } else {
      this.muziekVolume.gain.setTargetAtTime(0, ctx.currentTime, faadSeconden / 6);
      // Na het uitfaden echt stoppen (scheelt batterij); in de pauze of op de achtergrond meteen.
      const wacht = this.mag ? faadSeconden * 1000 : 0;
      this.muziekStop = window.setTimeout(() => el.pause(), wacht);
    }
  }

  private werkStandBij(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.mag) {
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => undefined);
    }
    this.werkMuziekBij();
  }
}

export const geluid = new Geluid();
