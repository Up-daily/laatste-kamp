// Geluid (sinds 0.13.0).
// - Alle geluiden worden met code gemaakt (zie geluidMaker.ts): geen bestanden, geen rechten van anderen.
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
import { geluidNamen, maakGeluid, METINGEN, type GeluidNaam } from './geluidMaker';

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

class Geluid {
  private ctx: AudioContext | null = null;
  private hoofd: GainNode | null = null;
  private readonly fragmenten = new Map<GeluidNaam, AudioBuffer>();
  private readonly spelend = new Map<GeluidNaam, number>();
  private totaal = 0;
  private aanStand = lees(SLEUTEL) !== 'uit';
  private gepauzeerd = false;
  private verborgen = false;
  /** Waar de speler "luistert" (de held), en of er een plek is. */
  private oor: Punt | null = null;
  private readonly luisteraars: Luisteraar[] = [];
  private vuurBron: AudioBufferSourceNode | null = null;
  private vuurVolume: GainNode | null = null;
  private vuurGetoond = -1;
  private klaarGezet = false;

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

  /** De knop op het pauzebord: aan of uit, en dat onthouden. */
  zetAan(aan: boolean): void {
    this.aanStand = aan;
    bewaar(SLEUTEL, aan ? 'aan' : 'uit');
    if (aan) this.ontgrendel();
    this.werkStandBij();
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
    const bron = ctx.createBufferSource();
    bron.buffer = fragment;
    // Een klein beetje verschil in toonhoogte, zodat herhaalde geluiden (schoten, hakken) niet mechanisch klinken.
    bron.playbackRate.value = 1 + (Math.random() * 2 - 1) * soort.variatie;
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
    if (doel === this.vuurGetoond) return;
    this.vuurGetoond = doel;
    const ctx = this.ctx;
    if (!ctx || !this.hoofd) return;
    if (!this.vuurBron && doel > 0) {
      this.vuurVolume = ctx.createGain();
      this.vuurVolume.gain.value = 0;
      this.vuurVolume.connect(this.hoofd);
      this.vuurBron = ctx.createBufferSource();
      this.vuurBron.buffer = this.fragment('vuur');
      this.vuurBron.loop = true;
      this.vuurBron.connect(this.vuurVolume);
      this.vuurBron.start();
    }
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
    }
    this.werkStandBij();
  }

  /** De geluiden vooraf uitrekenen, één per keer met een pauze ertussen (geen hapering). */
  private maakAlles(): void {
    const namen = geluidNamen.filter((n) => !this.fragmenten.has(n));
    const volgende = (): void => {
      const naam = namen.shift();
      if (!naam) return;
      this.fragment(naam);
      window.setTimeout(volgende, 30);
    };
    window.setTimeout(volgende, 30);
  }

  private fragment(naam: GeluidNaam): AudioBuffer {
    let f = this.fragmenten.get(naam);
    if (!f && this.ctx) {
      const metingen = maakGeluid(naam);
      f = this.ctx.createBuffer(1, metingen.length, METINGEN);
      f.getChannelData(0).set(metingen);
      this.fragmenten.set(naam, f);
    }
    return f as AudioBuffer;
  }

  private werkStandBij(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.mag) {
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    } else if (ctx.state === 'running') {
      void ctx.suspend().catch(() => undefined);
    }
  }
}

export const geluid = new Geluid();
