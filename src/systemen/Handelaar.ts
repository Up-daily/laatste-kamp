// De handelaar (sinds 0.48.0, deel H): de figuur in de wereld. De regels (wanneer hij komt) staan in handel.ts.
//
// Om de zoveel dagen komt hij overdag uit het bos, loopt naar het vuur, staat daar met een bordje "Handel volgt later"
// en loopt aan het eind van de dag weer het bos in. Valt de nacht eerder (het testmenu, "Start de nacht"), dan is hij
// meteen weg. Zombies en overlevenden laten hem met rust; hij botst nergens tegen (hij loopt wel om muren heen).
// Zuinig: alleen als hij er is, kost hij iets (één plaatje en één bordje), en zijn route rekent hij één keer per tocht.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { teksten } from '../teksten/taal';
import { landschap } from './landschap';
import type { Muurloop } from './Muurloop';
import type { Tenten } from './Tenten';
import { handelaarHier, handelaarKomt, type HandelaarFase } from './handel';

interface Punt {
  x: number;
  y: number;
}

/** Loopt hij langer dan dit (seconden) over één tocht, dan is hij er meteen (hij komt nooit vast te zitten). */
const MAX_TOCHT = 60;

export class Handelaar {
  fase: HandelaarFase = 'weg';
  x = 0;
  y = 0;
  /** Testmenu: op deze dag komt hij ook (0: niet). Wordt opgeslagen. */
  extraDag = 0;
  /** Om muren heen lopen (SpelScene vult dit in). */
  muurloop: Muurloop | null = null;
  /** De dag waarop hij het laatst kwam: zo komt hij maar één keer per dag. */
  private gekomen = 0;
  private beeld: Phaser.GameObjects.Image | null = null;
  private bordje: Phaser.GameObjects.Container | null = null;
  private route: Punt[] = [];
  private tocht = 0;
  /** Waar hij vandaag bij het vuur staat (gekozen als hij komt). */
  private staan: Punt | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly vuur: Punt,
    private readonly tenten: Tenten,
    private readonly diepte: number,
  ) {}

  /** Komt hij op deze dag (de vaste dagen, of de dag van het testmenu)? */
  komtOp(dag: number): boolean {
    const h = instellingen.handelaar;
    return handelaarKomt(dag, h.vanafDag, h.elkeDagen) || dag === this.extraDag;
  }

  /** Wanneer hij weer vertrekt (seconden sinds het begin van de dag). */
  get vertrekKlok(): number {
    return instellingen.dagNacht.dagSeconden - instellingen.handelaar.vertrekVoor;
  }

  /** Is hij in de wereld (onderweg of bij het vuur)? */
  get hier(): boolean {
    return this.fase !== 'weg';
  }

  /**
   * Waar hij bij het vuur staat: liefst rechtsonder, schuin tussen de plekken van de mensen die wachten. Staat daar een
   * gebouw of tent (of water, een rots), dan een andere kant, of iets verder weg. Gekozen als hij komt.
   */
  get plek(): Punt {
    return this.staan ?? this.kiesPlek();
  }

  private kiesPlek(): Punt {
    const basis = instellingen.kampvuur.botsStraal + instellingen.handelaar.plekAfstand;
    const hoeken = [1, 3, 7, 5, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((n) => (n * Math.PI) / 4);
    for (const extra of [0, 40, 90, 150]) {
      for (const hoek of hoeken) {
        const p = { x: this.vuur.x + Math.cos(hoek) * (basis + extra), y: this.vuur.y + Math.sin(hoek) * (basis + extra) };
        if (!this.tenten.raakt(p, 34) && landschap.bereikbaar(p.x, p.y) && !landschap.raaktHard(p.x, p.y, 20)) return p;
      }
    }
    const hoek = Math.PI / 4;
    return { x: this.vuur.x + Math.cos(hoek) * basis, y: this.vuur.y + Math.sin(hoek) * basis };
  }

  /**
   * Elk beeld. `isDag`: overdag (niet 's nachts); `dag`: het nummer van de dag; `dagKlok`: seconden sinds het begin van
   * de dag. Geeft true op het moment dat hij uit het bos komt (voor een melding).
   */
  update(dt: number, isDag: boolean, dag: number, dagKlok: number): boolean {
    if (!isDag) {
      if (this.hier) this.verdwijn();
      return false;
    }
    const h = instellingen.handelaar;
    if (this.fase === 'weg') {
      if (this.gekomen === dag || !handelaarHier(true, this.komtOp(dag), dagKlok, h.komtSeconden, this.vertrekKlok)) return false;
      this.komUitBos(dag);
      return true;
    }
    if (this.fase === 'staat') {
      if (dagKlok >= this.vertrekKlok) this.vertrek();
      return false;
    }
    if (this.loop(dt)) {
      if (this.fase === 'komt') this.kom();
      else this.verdwijn();
    }
    return false;
  }

  /**
   * Een opgeslagen spel (of een nieuwe dag na het laden): hoort hij nu bij het vuur, dan staat hij er meteen (zonder
   * eerst te lopen). Anders komt (of kwam) hij op zijn gewone tijd.
   */
  laad(isDag: boolean, dag: number, dagKlok: number, extraDag: number): void {
    this.verdwijn();
    this.extraDag = extraDag;
    this.gekomen = 0;
    const h = instellingen.handelaar;
    if (!handelaarHier(isDag, this.komtOp(dag), dagKlok, h.komtSeconden, this.vertrekKlok)) {
      // Na zijn vertrek geladen: vandaag niet meer.
      if (isDag && this.komtOp(dag) && dagKlok >= this.vertrekKlok) this.gekomen = dag;
      return;
    }
    this.gekomen = dag;
    this.staan = this.kiesPlek();
    this.maakBeeld(this.staan.x, this.staan.y);
    this.kom();
  }

  /**
   * Testmenu: de handelaar komt nu (alleen overdag; geeft false 's nachts). Is hij er al, dan blijft het die. Hij blijft
   * tot het eind van de dag (of komt meteen terug als hij al vertrokken was).
   */
  stuur(isDag: boolean, dag: number): boolean {
    if (!isDag) return false;
    this.extraDag = dag;
    if (this.fase === 'komt' || this.fase === 'staat') return true;
    if (this.fase === 'gaat') this.verdwijn();
    this.komUitBos(dag);
    return true;
  }

  /** Tikt de speler op hem (binnen `bereik`)? */
  bij(p: Punt, bereik: number): boolean {
    return this.hier && Math.hypot(p.x - this.x, p.y - this.y) <= bereik;
  }

  /** Bij game over of een nieuw spel: weg. */
  weg(): void {
    this.verdwijn();
    this.extraDag = 0;
    this.gekomen = 0;
  }

  private komUitBos(dag: number): void {
    this.gekomen = dag;
    this.staan = this.kiesPlek();
    const start = this.bosrand(this.staan);
    this.maakBeeld(start.x, start.y);
    this.fase = 'komt';
    this.zetRoute(this.staan);
  }

  /** Aangekomen bij het vuur: hij kijkt naar het vuur en zet zijn bordje neer. */
  private kom(): void {
    this.fase = 'staat';
    this.route.length = 0;
    this.beeld?.setRotation(Math.atan2(this.vuur.y - this.y, this.vuur.x - this.x));
    this.zetBordje();
  }

  private zetBordje(): void {
    this.bordje?.destroy();
    this.bordje = uiterlijk
      .handelBordje(this.scene, teksten.handelaar.bordje)
      .setPosition(this.x + 56, this.y + 10)
      .setDepth(this.diepte + 0.5);
  }

  /** De speler koos een andere taal (sinds 0.55.0): staat het bordje er, dan komt er een nieuw in die taal. */
  taalGewisseld(): void {
    if (this.bordje) this.zetBordje();
  }

  private vertrek(): void {
    this.fase = 'gaat';
    this.bordje?.destroy();
    this.bordje = null;
    this.zetRoute(this.bosrand({ x: this.x, y: this.y }));
  }

  private verdwijn(): void {
    this.fase = 'weg';
    this.staan = null;
    this.beeld?.destroy();
    this.beeld = null;
    this.bordje?.destroy();
    this.bordje = null;
    this.route.length = 0;
  }

  private maakBeeld(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.tocht = 0;
    this.beeld?.destroy();
    this.beeld = uiterlijk.handelaar(this.scene).setPosition(x, y).setDepth(this.diepte);
  }

  /** Een plek aan de rand van het bos (bereikbaar, niet in water of tegen een berg), liefst de kant van `kant` op. */
  private bosrand(kant: Punt): Punt {
    const afstand = instellingen.handelaar.afstand;
    const basis = Math.atan2(kant.y - this.vuur.y, kant.x - this.vuur.x);
    for (let poging = 0; poging < 24; poging++) {
      const hoek = basis + (poging === 0 ? 0 : (Math.random() - 0.5) * Math.PI * 1.6);
      const p = { x: this.vuur.x + Math.cos(hoek) * afstand, y: this.vuur.y + Math.sin(hoek) * afstand };
      if (landschap.bereikbaar(p.x, p.y) && !landschap.raaktHard(p.x, p.y, 20)) return p;
    }
    return { x: this.vuur.x + Math.cos(basis) * afstand, y: this.vuur.y + Math.sin(basis) * afstand };
  }

  /** De route naar `doel`: om muren en gebouwen heen (één keer per tocht). Geen weg? Dan recht (hij klimt eroverheen). */
  private zetRoute(doel: Punt): void {
    this.tocht = 0;
    const ml = this.muurloop;
    const route = ml && !ml.vrijePad(this, doel) ? ml.grondRoute(this, doel) : null;
    this.route = route && route.length > 0 ? route.map((p) => ({ x: p.x, y: p.y })) : [{ x: doel.x, y: doel.y }];
  }

  /** Een stap over de route. Geeft true als hij er is. */
  private loop(dt: number): boolean {
    this.tocht += dt;
    const doel = this.route[this.route.length - 1];
    if (!doel || this.tocht > MAX_TOCHT) {
      if (doel) {
        this.x = doel.x;
        this.y = doel.y;
        this.beeld?.setPosition(this.x, this.y);
      }
      return true;
    }
    let stap = instellingen.handelaar.snelheid * dt;
    while (stap > 0 && this.route.length > 0) {
      const p = this.route[0];
      const dx = p.x - this.x;
      const dy = p.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= stap) {
        this.x = p.x;
        this.y = p.y;
        stap -= d;
        this.route.shift();
        continue;
      }
      this.x += (dx / d) * stap;
      this.y += (dy / d) * stap;
      this.beeld?.setRotation(Math.atan2(dy, dx));
      stap = 0;
    }
    if (this.route.length === 0) {
      this.beeld?.setPosition(this.x, this.y);
      return true;
    }
    // Uit gebouwen en het water houden (zoals de overlevenden).
    this.tenten.duwWeg(this, 10);
    landschap.duwUit(this, 10);
    this.beeld?.setPosition(this.x, this.y);
    return false;
  }
}
