// Haalbaarheidstest (0.10.1): een losse testopstelling, alleen bereikbaar via het testmenu.
// Het gewone spel verandert niet: dat slaapt zolang deze scène loopt, en gaat daarna gewoon verder.
//
// Wat hier gebeurt:
// - Een kaart van 3200 x 3200 met bos, een stuk rivier en ringen muur (met een paar openingen) rond het kampvuur.
// - Zombies lopen naar het vuur via één gezamenlijke routekaart (een "stromingskaart"): voor elk vakje van 32 x 32
//   staat één keer uitgerekend welke kant je op moet. Muren mogen er wel in (heel duur), dus kan een zombie niet om
//   een muur heen, dan slaat hij hem kapot. Gaat er een muur kapot, dan wordt de kaart opnieuw berekend (hooguit 2 x
//   per seconde).
// - Overlevenden nabootsen werk: hout halen (heen en weer tussen bos en opslag) of op de muur schieten. Ze beslissen
//   twee keer per seconde (buiten beeld elke 2 seconden), niet elk beeld.
// - Zuinig: zombies en overlevenden zijn "bobs" in een Blitter (één tekenopdracht voor allemaal), alles wordt
//   hergebruikt, wat buiten beeld is wordt niet getekend en zombies buiten beeld worden minder vaak bijgewerkt.
// - Meten: beelden per seconde, rekentijd per beeld, pieken, en de tijd voor zombies, overlevenden, routekaart en
//   tekenen. Na 60 seconden een samenvatting.

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet, doorzichtig } from '../stijl/palet';
import { letters } from '../stijl/letters';
import { teksten } from '../teksten/taal';
import { uiterlijk } from '../uiterlijk/uiterlijk';
import { scherm, SCHERM_VERANDERD } from '../scherm';
import { zetRust } from '../systemen/zuinig';

type Stand = 'licht' | 'middel' | 'zwaar';

const H = instellingen.haalbaarheid;
const KAART = H.kaartMaat;
const VAK = H.vakje;
const N = KAART / VAK; // vakjes per rij
const VAKJES = N * N;
/** Emmers voor "wie staat waar" (zoeken naar buren en doelen): 64 x 64. */
const EMMER = 64;
const EN = KAART / EMMER;

/** De 8 richtingen (eerst recht, dan schuin). */
const RX = [1, -1, 0, 0, 1, 1, -1, -1];
const RY = [0, 0, 1, -1, 1, -1, 1, -1];
const RL = RX.map((x, i) => Math.hypot(x, RY[i]));
/** De tegenovergestelde richting (rechts <-> links, rechtsonder <-> linksboven, ...). */
const TEGEN = [1, 0, 3, 2, 7, 6, 5, 4];

/** Kosten van een vakje (10 = gewoon gras). 0 = onbegaanbaar (rivier). Een muur is begaanbaar, maar heel duur. */
const GRAS = 10;
const BOS = 25;
const MUUR = 120;

/** Een eenvoudige wachtrij op afstand (kleinste eerst), voor het uitrekenen van de routekaart. */
class Rij {
  private readonly vak = new Int32Array(VAKJES * 4);
  private readonly sleutel = new Float32Array(VAKJES * 4);
  lengte = 0;
  leeg(): void {
    this.lengte = 0;
  }
  zet(v: number, s: number): void {
    let i = this.lengte++;
    while (i > 0) {
      const ouder = (i - 1) >> 1;
      if (this.sleutel[ouder] <= s) break;
      this.vak[i] = this.vak[ouder];
      this.sleutel[i] = this.sleutel[ouder];
      i = ouder;
    }
    this.vak[i] = v;
    this.sleutel[i] = s;
  }
  pak(): number {
    const boven = this.vak[0];
    const v = this.vak[--this.lengte];
    const s = this.sleutel[this.lengte];
    let i = 0;
    for (;;) {
      let kind = i * 2 + 1;
      if (kind >= this.lengte) break;
      if (kind + 1 < this.lengte && this.sleutel[kind + 1] < this.sleutel[kind]) kind++;
      if (this.sleutel[kind] >= s) break;
      this.vak[i] = this.vak[kind];
      this.sleutel[i] = this.sleutel[kind];
      i = kind;
    }
    this.vak[i] = v;
    this.sleutel[i] = s;
    return boven;
  }
}

interface Muur {
  beeld: Phaser.GameObjects.Image;
  x: number;
  y: number;
  leven: number;
  vakjes: number[];
}

export class HaalbaarheidScene extends Phaser.Scene {
  private stand: Stand = 'licht';
  private zoomStand = 1;

  // ---- de kaart en de routekaart
  private readonly kosten = new Uint16Array(VAKJES);
  private readonly basis = new Uint16Array(VAKJES);
  private readonly muurVan = new Int16Array(VAKJES);
  private readonly afstand = new Float32Array(VAKJES);
  private readonly richting = new Int8Array(VAKJES);
  private readonly rij = new Rij();
  private routeVuil = false;
  private routeKlok = 0;
  private routes = 0;
  private routeMsTotaal = 0;
  private readonly bosPlekken: number[] = [];
  private vuurX = KAART / 2;
  private vuurY = KAART / 2;

  // ---- muren
  private muren: Muur[] = [];

  // ---- zombies (alles in losse rijen getallen: snel en zonder afval)
  private zAantal = 0;
  private zx = new Float32Array(0);
  private zy = new Float32Array(0);
  private zLeven = new Float32Array(0);
  private zKlok = new Float32Array(0);
  private zBijVuur = new Float32Array(0);
  private zBob: Phaser.GameObjects.Bob[] = [];
  private zombieBlitter!: Phaser.GameObjects.Blitter;

  // ---- overlevenden
  private oAantal = 0;
  private ox = new Float32Array(0);
  private oy = new Float32Array(0);
  private oDoelX = new Float32Array(0);
  private oDoelY = new Float32Array(0);
  private oTaak = new Uint8Array(0); // 0 = hout halen, 1 = op de muur
  private oFase = new Uint8Array(0); // hout: 0 = naar het bos, 1 = hakken, 2 = naar de opslag, 3 = neerleggen
  private oWacht = new Float32Array(0);
  private oDenk = new Float32Array(0);
  private oSchiet = new Float32Array(0);
  private oPost = new Int16Array(0);
  private oBob: Phaser.GameObjects.Bob[] = [];
  private overlevendeBlitter!: Phaser.GameObjects.Blitter;

  // ---- wie staat waar (emmers)
  private readonly emmerBegin = new Int32Array(EN * EN + 1);
  private emmerInhoud = new Int32Array(0);

  // ---- tekenen
  private sporen!: Phaser.GameObjects.Graphics;
  private readonly schoten: { ax: number; ay: number; bx: number; by: number; tot: number }[] = [];
  private beeldNummer = 0;
  private cullKlok = 0;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private readonly wereld: Phaser.GameObjects.GameObject[] = [];
  private readonly ui: Phaser.GameObjects.GameObject[] = [];
  private meterTekst!: Phaser.GameObjects.Text;
  private aantalTekst!: Phaser.GameObjects.Text;
  private standKnoppen: Phaser.GameObjects.Container[] = [];
  private zoomKnop!: Phaser.GameObjects.Container;
  private terugKnop!: Phaser.GameObjects.Container;
  private samenvatting: Phaser.GameObjects.Container | null = null;
  private sleep: { x: number; y: number; sx: number; sy: number } | null = null;

  // ---- meten
  private begonnen = 0;
  private klaar = false;
  /**
   * Begin van de stap van dit beeld (-1 = onbekend). Sinds 0.12.0 na elk beeld weer op -1: tot 0.11.0 bleef de
   * tijd van de vorige keer staan, en dan telde het eerste beeld na het (opnieuw) openen van de test de hele tijd
   * sindsdien als rekentijd (zo kwam de "Hoogste: 2292 ms" op de iPhone).
   */
  private stapBegin = -1;
  private tekenBegin = 0;
  /** Het beeld waarin een stand wordt opgezet, telt niet mee (dat is opzetten, geen spelen); apart gemeten. */
  private overslaan = false;
  private opzetMs = 0;
  /** De hoogste rekentijd en wanneer (seconden na de start). */
  private hoogsteMs = 0;
  private hoogsteNa = 0;
  private beeldMs: number[] = [];
  private som = { z: 0, o: 0, r: 0, t: 0, ms: 0, n: 0 };
  private venster = { z: 0, o: 0, r: 0, t: 0, ms: 0, n: 0, lijst: [] as number[], sinds: 0 };
  private dezeBeeld = { z: 0, o: 0, r: 0 };
  private perSeconde: number[] = [];
  private secondeBeelden = 0;
  private secondeBegin = 0;

  constructor() {
    super('haalbaarheid');
  }

  create(): void {
    zetRust(false);
    this.wereld.length = 0;
    this.ui.length = 0;
    this.samenvatting = null;
    this.muren = [];
    this.schoten.length = 0;
    this.maakTextures();
    this.maakKaart();

    const achtergrond = this.add.image(0, 0, 'hb-achtergrond').setOrigin(0).setScale(2).setDepth(0);
    const vuur = this.add.image(this.vuurX, this.vuurY, 'hb-vuur').setDepth(3);
    const opslag = this.add.image(this.vuurX + 90, this.vuurY + 60, 'hb-opslag').setDepth(2);
    this.zombieBlitter = this.add.blitter(0, 0, 'hb-zombie').setDepth(5);
    this.overlevendeBlitter = this.add.blitter(0, 0, 'hb-overlevende').setDepth(6);
    this.sporen = this.add.graphics().setDepth(7);
    this.wereld.push(achtergrond, vuur, opslag, this.zombieBlitter, this.overlevendeBlitter, this.sporen);

    this.maakUi();
    // Eén camera voor de wereld (zoomen en schuiven), één voor de knoppen en de meter.
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.setOrigin(0, 0);
    this.cameras.main.ignore(this.ui);
    this.uiCamera.ignore(this.wereld);
    this.schik();

    this.game.events.on(SCHERM_VERANDERD, this.schik, this);
    this.game.events.on(Phaser.Core.Events.PRE_STEP, this.voorStap, this);
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, this.voorTekenen, this);
    this.game.events.on(Phaser.Core.Events.POST_RENDER, this.naTekenen, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(SCHERM_VERANDERD, this.schik, this);
      this.game.events.off(Phaser.Core.Events.PRE_STEP, this.voorStap, this);
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, this.voorTekenen, this);
      this.game.events.off(Phaser.Core.Events.POST_RENDER, this.naTekenen, this);
      this.cameras.remove(this.uiCamera);
      // Het grote achtergrondplaatje meteen weer vrijgeven (geheugen op de telefoon).
      this.textures.remove('hb-achtergrond');
    });

    // Schuiven met een vinger.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer, onder: Phaser.GameObjects.GameObject[]) => {
      if (onder.length > 0) return;
      const c = this.cameras.main;
      this.sleep = { x: p.x, y: p.y, sx: c.scrollX, sy: c.scrollY };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (!this.sleep || !p.isDown) return;
      const c = this.cameras.main;
      c.setScroll(this.sleep.sx - (p.x - this.sleep.x) / c.zoom, this.sleep.sy - (p.y - this.sleep.y) / c.zoom);
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, () => (this.sleep = null));

    this.begin('licht');
  }

  // ======================================================================== opzetten

  /** Kleine vaste plaatjes, eenmalig getekend. */
  private maakTextures(): void {
    const g = this.make.graphics({}, false);
    const maak = (sleutel: string, b: number, h: number, teken: () => void) => {
      if (this.textures.exists(sleutel)) return;
      g.clear();
      teken();
      g.generateTexture(sleutel, b, h);
    };
    maak('hb-zombie', 20, 20, () => {
      g.fillStyle(palet.nachtzwart.getal, 0.5).fillCircle(11, 11, 8);
      g.fillStyle(palet.zombiegroen.getal, 1).fillCircle(10, 10, 8);
      g.lineStyle(1.5, palet.mosgrauw.getal, 1).strokeCircle(10, 10, 8);
      g.fillStyle(palet.roest.getal, 1).fillRect(12, 7, 3, 2).fillRect(12, 11, 3, 2);
    });
    maak('hb-overlevende', 20, 20, () => {
      g.fillStyle(palet.nachtzwart.getal, 0.5).fillCircle(11, 11, 8);
      g.fillStyle(palet.bot.getal, 1).fillCircle(10, 10, 8);
      g.lineStyle(1.5, palet.nachtzwart.getal, 1).strokeCircle(10, 10, 8);
      g.fillStyle(palet.kampvuur.getal, 1).fillCircle(10, 10, 3);
    });
    maak('hb-muur', 64, 12, () => {
      g.fillStyle(palet.hout.getal, 1).fillRect(0, 1, 64, 10);
      g.lineStyle(1.5, palet.nachtzwart.getal, 0.8).strokeRect(0, 1, 64, 10);
      g.lineStyle(1, palet.aarde.getal, 1).lineBetween(16, 2, 16, 10).lineBetween(32, 2, 32, 10).lineBetween(48, 2, 48, 10);
    });
    maak('hb-vuur', 48, 48, () => {
      g.fillStyle(palet.beton.getal, 1).fillCircle(24, 24, 22);
      g.fillStyle(palet.kampvuur.getal, 1).fillCircle(24, 24, 15);
      g.fillStyle(palet.gloed.getal, 1).fillCircle(24, 24, 8);
    });
    maak('hb-opslag', 128, 128, () => {
      g.lineStyle(6, palet.hout.getal, 1).strokeRect(4, 4, 120, 120);
    });
    g.destroy();
  }

  /**
   * De kaart: gras, bos (buiten het kamp), een stuk rivier en ringen muur met openingen. Alles wat vast is, gaat
   * in één groot achtergrondplaatje (op halve maat, om geheugen te sparen).
   */
  private maakKaart(): void {
    this.kosten.fill(GRAS);
    this.muurVan.fill(-1);
    this.bosPlekken.length = 0;
    // Altijd hetzelfde toeval, zodat elke test dezelfde kaart heeft.
    const toeval = new Phaser.Math.RandomDataGenerator(['laatste-kamp-haalbaarheid']);
    const vuurVak = (x: number, y: number) => Math.hypot(x * VAK + VAK / 2 - this.vuurX, y * VAK + VAK / 2 - this.vuurY);
    // Bos: plekken met bomen, buiten 900 van het vuur.
    for (let i = 0; i < 70; i++) {
      const hoek = toeval.realInRange(0, Math.PI * 2);
      const r = toeval.realInRange(950, 1500);
      const mx = Math.floor((this.vuurX + Math.cos(hoek) * r) / VAK);
      const my = Math.floor((this.vuurY + Math.sin(hoek) * r) / VAK);
      const straal = toeval.between(3, 7);
      for (let y = my - straal; y <= my + straal; y++) {
        for (let x = mx - straal; x <= mx + straal; x++) {
          if (x < 0 || y < 0 || x >= N || y >= N || Math.hypot(x - mx, y - my) > straal) continue;
          if (vuurVak(x, y) < 900) continue;
          const v = y * N + x;
          if (this.kosten[v] !== BOS) this.bosPlekken.push(v);
          this.kosten[v] = BOS;
        }
      }
    }
    // Een stuk rivier: van de linkerrand naar het midden-noorden, met een bocht. Onbegaanbaar.
    const rivier: number[] = [];
    for (let x = 0; x < N * 0.62; x++) {
      const yMidden = N * 0.2 + Math.sin(x / 9) * 4;
      for (let dy = -2; dy <= 2; dy++) {
        const y = Math.round(yMidden + dy);
        const v = y * N + x;
        this.kosten[v] = 0;
        rivier.push(v);
      }
    }
    this.basis.set(this.kosten);

    // Het achtergrondplaatje (halve maat).
    const half = KAART / 2;
    if (this.textures.exists('hb-achtergrond')) this.textures.remove('hb-achtergrond');
    const doek = this.textures.createCanvas('hb-achtergrond', half, half);
    if (!doek) return;
    const ctx = doek.getContext();
    ctx.fillStyle = palet.mosgrauw.hex;
    ctx.fillRect(0, 0, half, half);
    ctx.fillStyle = palet.aarde.hex;
    ctx.beginPath();
    ctx.arc(this.vuurX / 2, this.vuurY / 2, 420, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palet.blauwdruk.hex;
    for (const v of rivier) ctx.fillRect(((v % N) * VAK) / 2, (Math.floor(v / N) * VAK) / 2, VAK / 2 + 1, VAK / 2 + 1);
    for (const v of this.bosPlekken) {
      const x = ((v % N) * VAK + toeval.between(4, 28)) / 2;
      const y = (Math.floor(v / N) * VAK + toeval.between(4, 28)) / 2;
      ctx.fillStyle = doorzichtig(palet.nachtzwart, 0.35);
      ctx.beginPath();
      ctx.arc(x + 2, y + 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = doorzichtig(palet.zombiegroen, 0.85);
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    doek.refresh();
  }

  /** Ringen muur rond het vuur, elk met twee openingen, tot er `aantal` stukken zijn. */
  private maakMuren(aantal: number): void {
    for (const m of this.muren) m.beeld.destroy();
    this.muren = [];
    this.kosten.set(this.basis);
    this.muurVan.fill(-1);
    let ring = 0;
    while (this.muren.length < aantal) {
      const r = 260 + ring * 110;
      const stukken = Math.floor((Math.PI * 2 * r) / H.muurStuk);
      const opening1 = (ring * 1.7) % 1;
      for (let i = 0; i < stukken && this.muren.length < aantal; i++) {
        const deel = i / stukken;
        // Twee openingen per ring, op steeds een andere plek: zo moeten zombies zigzaggen.
        const afstandTot = (a: number) => Math.min(Math.abs(deel - a), 1 - Math.abs(deel - a));
        if (afstandTot(opening1) < 0.025 || afstandTot((opening1 + 0.5) % 1) < 0.025) continue;
        const a1 = deel * Math.PI * 2;
        const a2 = ((i + 1) / stukken) * Math.PI * 2;
        const ax = this.vuurX + Math.cos(a1) * r;
        const ay = this.vuurY + Math.sin(a1) * r;
        const bx = this.vuurX + Math.cos(a2) * r;
        const by = this.vuurY + Math.sin(a2) * r;
        const x = (ax + bx) / 2;
        const y = (ay + by) / 2;
        const beeld = this.add.image(x, y, 'hb-muur').setRotation(Math.atan2(by - ay, bx - ax)).setDepth(4);
        beeld.setDisplaySize(Math.hypot(bx - ax, by - ay) + 2, 12);
        this.uiCamera?.ignore(beeld);
        const muur: Muur = { beeld, x, y, leven: H.muurLeven, vakjes: [] };
        const nummer = this.muren.length;
        // De vakjes waar dit stuk doorheen loopt.
        const stappen = Math.ceil(Math.hypot(bx - ax, by - ay) / (VAK / 3));
        for (let s = 0; s <= stappen; s++) {
          const px = Math.floor((ax + ((bx - ax) * s) / stappen) / VAK);
          const py = Math.floor((ay + ((by - ay) * s) / stappen) / VAK);
          const v = py * N + px;
          if (this.muurVan[v] === -1) {
            this.muurVan[v] = nummer;
            this.kosten[v] = MUUR;
            muur.vakjes.push(v);
          }
        }
        this.muren.push(muur);
      }
      ring++;
    }
  }

  // ======================================================================== de routekaart

  /**
   * Eén gezamenlijke routekaart voor alle zombies: vanaf het vuur naar buiten de goedkoopste weg uitrekenen
   * (Dijkstra), en per vakje onthouden welke buur dichter bij het vuur ligt.
   */
  private rekenRoute(): void {
    const begin = performance.now();
    this.afstand.fill(Infinity);
    this.richting.fill(-1);
    const rij = this.rij;
    rij.leeg();
    const doel = Math.floor(this.vuurY / VAK) * N + Math.floor(this.vuurX / VAK);
    this.afstand[doel] = 0;
    rij.zet(doel, 0);
    const k = this.kosten;
    const harde = (v: number) => k[v] === 0 || k[v] >= MUUR;
    while (rij.lengte > 0) {
      const v = rij.pak();
      const d = this.afstand[v];
      const x = v % N;
      const y = (v - x) / N;
      for (let r = 0; r < 8; r++) {
        const nx = x + RX[r];
        const ny = y + RY[r];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const w = ny * N + nx;
        if (k[w] === 0) continue;
        // Schuin alleen als je niet langs een hoek van een muur of de rivier snijdt.
        if (r >= 4 && (harde(y * N + nx) || harde(ny * N + x))) continue;
        const nd = d + ((k[w] + k[v]) / 2) * RL[r];
        if (nd < this.afstand[w]) {
          this.afstand[w] = nd;
          // Vanaf w ga je de andere kant op: terug naar v.
          this.richting[w] = TEGEN[r];
          rij.zet(w, nd);
        }
      }
    }
    const ms = performance.now() - begin;
    this.dezeBeeld.r += ms;
    this.routes++;
    this.routeMsTotaal += ms;
  }

  // ======================================================================== een stand beginnen

  private begin(stand: Stand): void {
    const opzet = performance.now();
    this.stand = stand;
    const s = H.standen[stand];
    this.sluitSamenvatting();
    this.maakMuren(s.muren);
    this.routes = 0;
    this.routeMsTotaal = 0;
    this.rekenRoute();
    this.routeVuil = false;

    // Zombies: verspreid over de buitenkant.
    this.zAantal = s.zombies;
    this.zx = new Float32Array(s.zombies);
    this.zy = new Float32Array(s.zombies);
    this.zLeven = new Float32Array(s.zombies);
    this.zKlok = new Float32Array(s.zombies);
    this.zBijVuur = new Float32Array(s.zombies);
    this.zombieBlitter.clear();
    this.zBob = [];
    for (let i = 0; i < s.zombies; i++) {
      this.zBob.push(this.zombieBlitter.create(0, 0));
      this.nieuweZombie(i, true);
    }
    this.emmerInhoud = new Int32Array(Math.max(s.zombies, 1));

    // Overlevenden: 40% haalt hout, 60% staat op de muur.
    this.oAantal = s.overlevenden;
    this.ox = new Float32Array(s.overlevenden);
    this.oy = new Float32Array(s.overlevenden);
    this.oDoelX = new Float32Array(s.overlevenden);
    this.oDoelY = new Float32Array(s.overlevenden);
    this.oTaak = new Uint8Array(s.overlevenden);
    this.oFase = new Uint8Array(s.overlevenden);
    this.oWacht = new Float32Array(s.overlevenden);
    this.oDenk = new Float32Array(s.overlevenden);
    this.oSchiet = new Float32Array(s.overlevenden);
    this.oPost = new Int16Array(s.overlevenden);
    this.overlevendeBlitter.clear();
    this.oBob = [];
    for (let i = 0; i < s.overlevenden; i++) {
      this.oBob.push(this.overlevendeBlitter.create(0, 0));
      this.ox[i] = this.vuurX + Math.cos(i) * 60;
      this.oy[i] = this.vuurY + Math.sin(i) * 60;
      this.oTaak[i] = i % 5 < 2 ? 0 : 1;
      this.oDenk[i] = (i % 10) * 0.05; // niet allemaal tegelijk denken
      if (this.oTaak[i] === 0) this.kiesBos(i);
      else this.kiesPost(i);
    }
    this.schoten.length = 0;

    // Meten opnieuw beginnen.
    this.klaar = false;
    this.begonnen = performance.now();
    this.beeldMs = [];
    this.som = { z: 0, o: 0, r: 0, t: 0, ms: 0, n: 0 };
    this.venster = { z: 0, o: 0, r: 0, t: 0, ms: 0, n: 0, lijst: [], sinds: performance.now() };
    this.perSeconde = [];
    this.secondeBeelden = 0;
    this.secondeBegin = performance.now();
    this.standKnoppen.forEach((k, i) => k.setAlpha((['licht', 'middel', 'zwaar'] as const)[i] === stand ? 1 : 0.6));
    this.cameras.main.centerOn(this.vuurX, this.vuurY);
    this.hoogsteMs = 0;
    this.hoogsteNa = 0;
    this.opzetMs = performance.now() - opzet;
    this.overslaan = true;
  }

  /** Een zombie (opnieuw) laten beginnen aan de rand, of bij het begin ergens buiten het kamp. */
  private nieuweZombie(i: number, overal: boolean): void {
    for (let poging = 0; poging < 20; poging++) {
      let x: number;
      let y: number;
      if (overal) {
        const hoek = Math.random() * Math.PI * 2;
        const r = 900 + Math.random() * 600;
        x = this.vuurX + Math.cos(hoek) * r;
        y = this.vuurY + Math.sin(hoek) * r;
      } else {
        const kant = Math.floor(Math.random() * 4);
        const t = 40 + Math.random() * (KAART - 80);
        x = kant === 0 ? 40 : kant === 1 ? KAART - 40 : t;
        y = kant === 2 ? 40 : kant === 3 ? KAART - 40 : t;
      }
      const v = Math.floor(y / VAK) * N + Math.floor(x / VAK);
      if (this.kosten[v] === 0 || this.muurVan[v] !== -1) continue;
      this.zx[i] = x;
      this.zy[i] = y;
      break;
    }
    this.zLeven[i] = H.zombieLeven;
    this.zKlok[i] = Math.random();
    this.zBijVuur[i] = 0;
  }

  private kiesBos(i: number): void {
    const v = this.bosPlekken[Math.floor(Math.random() * this.bosPlekken.length)];
    this.oDoelX[i] = (v % N) * VAK + VAK / 2;
    this.oDoelY[i] = Math.floor(v / N) * VAK + VAK / 2;
    this.oFase[i] = 0;
  }

  private kiesPost(i: number): void {
    const heel = this.muren.filter((m) => m.leven > 0);
    if (heel.length === 0) {
      this.oTaak[i] = 0;
      this.kiesBos(i);
      return;
    }
    const nummer = this.muren.indexOf(heel[Math.floor(Math.random() * heel.length)]);
    const m = this.muren[nummer];
    // Net binnen de muur (aan de kant van het vuur).
    const dx = this.vuurX - m.x;
    const dy = this.vuurY - m.y;
    const d = Math.hypot(dx, dy) || 1;
    this.oPost[i] = nummer;
    this.oDoelX[i] = m.x + (dx / d) * 16;
    this.oDoelY[i] = m.y + (dy / d) * 16;
  }

  // ======================================================================== elk beeld

  update(_tijd: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.beeldNummer++;
    const beeld = this.cameras.main.worldView;
    const marge = 40;
    const links = beeld.x - marge;
    const rechts = beeld.right + marge;
    const boven = beeld.y - marge;
    const onder = beeld.bottom + marge;

    // De routekaart opnieuw (na een kapotte muur), hooguit een paar keer per seconde.
    this.routeKlok -= dt;
    if (this.routeVuil && this.routeKlok <= 0) {
      this.rekenRoute();
      this.routeVuil = false;
      this.routeKlok = 1 / H.routeHooguitPerSeconde;
    }

    let t = performance.now();
    this.vulEmmers();
    this.werkZombiesBij(dt, links, rechts, boven, onder);
    let nu = performance.now();
    this.dezeBeeld.z += nu - t;
    t = nu;
    this.werkOverlevendenBij(dt, links, rechts, boven, onder);
    this.tekenSchoten(dt);
    // Muren buiten beeld niet tekenen (vier keer per seconde kijken is genoeg).
    this.cullKlok -= dt;
    if (this.cullKlok <= 0) {
      this.cullKlok = 0.25;
      for (const m of this.muren) m.beeld.setVisible(m.leven > 0 && m.x > links - 40 && m.x < rechts + 40 && m.y > boven - 40 && m.y < onder + 40);
    }
    nu = performance.now();
    this.dezeBeeld.o += nu - t;
  }

  /** Iedereen in een emmer van 64 x 64 (in één keer, zonder lijsten te maken). */
  private vulEmmers(): void {
    const begin = this.emmerBegin;
    begin.fill(0);
    for (let i = 0; i < this.zAantal; i++) begin[this.emmer(this.zx[i], this.zy[i]) + 1]++;
    for (let e = 0; e < EN * EN; e++) begin[e + 1] += begin[e];
    const plek = begin.slice(0, EN * EN);
    for (let i = 0; i < this.zAantal; i++) this.emmerInhoud[plek[this.emmer(this.zx[i], this.zy[i])]++] = i;
  }

  private emmer(x: number, y: number): number {
    const ex = Math.min(EN - 1, Math.max(0, Math.floor(x / EMMER)));
    const ey = Math.min(EN - 1, Math.max(0, Math.floor(y / EMMER)));
    return ey * EN + ex;
  }

  private werkZombiesBij(dt: number, links: number, rechts: number, boven: number, onder: number): void {
    const snel = H.zombieSnelheid;
    const elke = H.verWegElke;
    for (let i = 0; i < this.zAantal; i++) {
      const x = this.zx[i];
      const y = this.zy[i];
      const inBeeld = x > links && x < rechts && y > boven && y < onder;
      this.zBob[i].setVisible(inBeeld);
      // Buiten beeld: maar elk vierde beeld bijwerken, met een vier keer zo grote stap.
      if (!inBeeld && (this.beeldNummer + i) % elke !== 0) continue;
      const stap = inBeeld ? dt : dt * elke;
      const vx = Math.floor(x / VAK);
      const vy = Math.floor(y / VAK);
      const v = vy * N + vx;
      const r = this.richting[v];
      if (r < 0) {
        // Bij het vuur (of vast): even blijven, daarna opnieuw aan de rand.
        this.zBijVuur[i] += stap;
        if (this.zBijVuur[i] > H.zombieBijVuurSeconden) this.nieuweZombie(i, false);
      } else {
        const doel = (vy + RY[r]) * N + vx + RX[r];
        const muur = this.muurVan[doel];
        if (muur >= 0 && this.muren[muur].leven > 0) {
          // Een muur in de weg: erop slaan.
          this.zKlok[i] -= stap;
          if (this.zKlok[i] <= 0) {
            this.zKlok[i] = 1;
            this.raakMuur(muur);
          }
        } else {
          // Naar het midden van het volgende vakje lopen.
          const dx = (vx + RX[r]) * VAK + VAK / 2 - x;
          const dy = (vy + RY[r]) * VAK + VAK / 2 - y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          this.zx[i] = x + (dx / d) * snel * stap;
          this.zy[i] = y + (dy / d) * snel * stap;
        }
      }
      // Een beetje uit elkaar blijven (alleen in beeld: daar zie je het).
      if (inBeeld) this.duwUitElkaar(i);
      if (inBeeld) this.zBob[i].reset(this.zx[i] - 10, this.zy[i] - 10);
    }
  }

  private duwUitElkaar(i: number): void {
    const x = this.zx[i];
    const y = this.zy[i];
    const ex = Math.floor(x / EMMER);
    const ey = Math.floor(y / EMMER);
    const min = 16;
    for (let by = ey - 1; by <= ey + 1; by++) {
      if (by < 0 || by >= EN) continue;
      for (let bx = ex - 1; bx <= ex + 1; bx++) {
        if (bx < 0 || bx >= EN) continue;
        const e = by * EN + bx;
        for (let k = this.emmerBegin[e]; k < this.emmerBegin[e + 1]; k++) {
          const j = this.emmerInhoud[k];
          if (j === i) continue;
          const dx = x - this.zx[j];
          const dy = y - this.zy[j];
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const duw = (min - d) * 0.25;
          this.zx[i] += (dx / d) * duw;
          this.zy[i] += (dy / d) * duw;
        }
      }
    }
  }

  private raakMuur(nummer: number): void {
    const m = this.muren[nummer];
    m.leven -= H.zombieSchade;
    if (m.leven > 0) {
      m.beeld.setAlpha(0.45 + 0.55 * (m.leven / H.muurLeven));
      return;
    }
    // Kapot: de vakjes zijn weer gewoon begaanbaar, en de routekaart moet opnieuw.
    m.beeld.setVisible(false);
    for (const v of m.vakjes) {
      this.kosten[v] = this.basis[v];
      this.muurVan[v] = -1;
    }
    this.routeVuil = true;
  }

  private werkOverlevendenBij(dt: number, links: number, rechts: number, boven: number, onder: number): void {
    const snel = H.overlevendeSnelheid;
    for (let i = 0; i < this.oAantal; i++) {
      const x = this.ox[i];
      const y = this.oy[i];
      const inBeeld = x > links && x < rechts && y > boven && y < onder;
      this.oBob[i].setVisible(inBeeld);
      // Lopen gaat elk beeld (anders schokt het), maar dat is maar een paar sommen.
      const dx = this.oDoelX[i] - x;
      const dy = this.oDoelY[i] - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 2) {
        const s = Math.min(d, snel * dt);
        this.ox[i] = x + (dx / d) * s;
        this.oy[i] = y + (dy / d) * s;
      }
      if (inBeeld) this.oBob[i].reset(this.ox[i] - 10, this.oy[i] - 10);
      this.oSchiet[i] -= dt;
      this.oWacht[i] -= dt;
      // Beslissen: twee keer per seconde (buiten beeld elke 2 seconden).
      this.oDenk[i] -= dt;
      if (this.oDenk[i] > 0) continue;
      this.oDenk[i] = inBeeld ? H.denkSeconden : H.denkVerSeconden;
      this.denk(i, d <= 2, inBeeld);
    }
  }

  private denk(i: number, aangekomen: boolean, inBeeld: boolean): void {
    if (this.oTaak[i] === 0) {
      // Hout halen: naar het bos, hakken, naar de opslag, neerleggen, en weer opnieuw.
      if (!aangekomen || this.oWacht[i] > 0) return;
      const fase = this.oFase[i];
      if (fase === 0) {
        this.oFase[i] = 1;
        this.oWacht[i] = 3;
      } else if (fase === 1) {
        this.oFase[i] = 2;
        this.oDoelX[i] = this.vuurX + 90 + (Math.random() - 0.5) * 80;
        this.oDoelY[i] = this.vuurY + 60 + (Math.random() - 0.5) * 80;
      } else if (fase === 2) {
        this.oFase[i] = 3;
        this.oWacht[i] = 1;
      } else {
        this.kiesBos(i);
      }
      return;
    }
    // Op de muur: is de muur kapot, dan een andere post zoeken. Anders schieten op de dichtstbijzijnde zombie.
    if (this.muren[this.oPost[i]].leven <= 0) {
      this.kiesPost(i);
      return;
    }
    if (this.oSchiet[i] > 0) return;
    const doel = this.dichtsteZombie(this.ox[i], this.oy[i], H.schietBereik);
    if (doel < 0) return;
    this.oSchiet[i] = H.schietSeconden;
    this.zLeven[doel] -= H.schietSchade;
    if (inBeeld) this.schoten.push({ ax: this.ox[i], ay: this.oy[i], bx: this.zx[doel], by: this.zy[doel], tot: 0.12 });
    if (this.zLeven[doel] <= 0) this.nieuweZombie(doel, false);
  }

  /** De dichtstbijzijnde zombie binnen `bereik` (via de emmers), of -1. */
  private dichtsteZombie(x: number, y: number, bereik: number): number {
    const r = Math.ceil(bereik / EMMER);
    const ex = Math.floor(x / EMMER);
    const ey = Math.floor(y / EMMER);
    let beste = -1;
    let besteD = bereik * bereik;
    for (let by = Math.max(0, ey - r); by <= Math.min(EN - 1, ey + r); by++) {
      for (let bx = Math.max(0, ex - r); bx <= Math.min(EN - 1, ex + r); bx++) {
        const e = by * EN + bx;
        for (let k = this.emmerBegin[e]; k < this.emmerBegin[e + 1]; k++) {
          const j = this.emmerInhoud[k];
          const dx = this.zx[j] - x;
          const dy = this.zy[j] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < besteD) {
            besteD = d2;
            beste = j;
          }
        }
      }
    }
    return beste;
  }

  private tekenSchoten(dt: number): void {
    const g = this.sporen;
    g.clear();
    if (this.schoten.length === 0) return;
    g.lineStyle(2, palet.gloed.getal, 0.9);
    for (let i = this.schoten.length - 1; i >= 0; i--) {
      const s = this.schoten[i];
      s.tot -= dt;
      if (s.tot <= 0) {
        this.schoten.splice(i, 1);
        continue;
      }
      g.lineBetween(s.ax, s.ay, s.bx, s.by);
    }
  }

  // ======================================================================== meten

  private voorStap(): void {
    this.stapBegin = performance.now();
    this.dezeBeeld.z = 0;
    this.dezeBeeld.o = 0;
    this.dezeBeeld.r = 0;
  }

  private voorTekenen(): void {
    this.tekenBegin = performance.now();
  }

  private naTekenen(): void {
    const nu = performance.now();
    // Geen geldig begin (het eerste beeld van deze scène), of het beeld waarin een stand werd opgezet: niet meetellen.
    if (this.stapBegin < 0 || this.overslaan) {
      this.overslaan = false;
      this.stapBegin = -1;
      return;
    }
    const teken = nu - this.tekenBegin;
    const ms = nu - this.stapBegin;
    this.stapBegin = -1;
    const b = this.dezeBeeld;
    // De routekaart zit binnen "zombies" gemeten als hij daar berekend wordt; hier apart gehouden.
    const v = this.venster;
    v.z += b.z;
    v.o += b.o;
    v.r += b.r;
    v.t += teken;
    v.ms += ms;
    v.n++;
    v.lijst.push(ms);
    if (!this.klaar) {
      this.beeldMs.push(ms);
      if (ms > this.hoogsteMs) {
        this.hoogsteMs = ms;
        this.hoogsteNa = (nu - this.begonnen) / 1000;
      }
      this.som.z += b.z;
      this.som.o += b.o;
      this.som.r += b.r;
      this.som.t += teken;
      this.som.ms += ms;
      this.som.n++;
      this.secondeBeelden++;
      if (nu - this.secondeBegin >= 1000) {
        this.perSeconde.push(this.secondeBeelden);
        this.secondeBeelden = 0;
        this.secondeBegin = nu;
      }
    }
    // De meter op het scherm: twee keer per seconde.
    if (nu - v.sinds >= 500) {
      const lijst = v.lijst.sort((a, c) => a - c);
      this.meterTekst.setText(
        teksten.haalbaarheid.meter({
          bps: (v.n * 1000) / (nu - v.sinds),
          ms: v.ms / v.n,
          p99: lijst[Math.min(lijst.length - 1, Math.floor(lijst.length * 0.99))],
          z: v.z / v.n,
          o: v.o / v.n,
          r: v.r / v.n,
          t: v.t / v.n,
        }),
      );
      const s = H.standen[this.stand];
      const heel = this.muren.filter((m) => m.leven > 0).length;
      this.aantalTekst.setText(teksten.haalbaarheid.aantallen(teksten.haalbaarheid[this.stand], s.zombies, s.overlevenden, heel, Math.floor((nu - this.begonnen) / 1000)));
      this.venster = { z: 0, o: 0, r: 0, t: 0, ms: 0, n: 0, lijst: [], sinds: nu };
    }
    if (!this.klaar && nu - this.begonnen >= H.duurSeconden * 1000) {
      this.klaar = true;
      this.toonSamenvatting();
    }
  }

  // ======================================================================== scherm

  private tekst(inhoud: string, familie: string, grootte: number, kleur: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, inhoud, { fontFamily: familie, fontSize: `${grootte}px`, color: kleur, resolution: scherm.scherpte });
  }

  private knop(inhoud: string, breedte: number, actie: () => void): Phaser.GameObjects.Container {
    const tekst = this.tekst(inhoud, letters.stencil, 15, palet.nachtzwart.hex).setOrigin(0.5);
    const knop = uiterlijk.knop(this, breedte, 40, tekst).setDepth(50);
    knop.setSize(breedte, 40).setInteractive({ useHandCursor: true });
    knop.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, actie);
    return knop;
  }

  private maakUi(): void {
    const t = teksten.haalbaarheid;
    this.standKnoppen = (['licht', 'middel', 'zwaar'] as const).map((s) => this.knop(t[s], 100, () => this.begin(s)));
    this.zoomKnop = this.knop(t.zoom(this.zoomStand), 110, () => this.volgendeZoom());
    this.terugKnop = this.knop(t.terug, 190, () => this.terugNaarSpel());
    const schaduw = (tekst: Phaser.GameObjects.Text) => tekst.setShadow(1, 1, palet.nachtzwart.hex, 2, false, true).setDepth(50);
    this.meterTekst = schaduw(this.tekst('', letters.typemachine, 14, palet.oudPapier.hex));
    this.aantalTekst = schaduw(this.tekst('', letters.typemachine, 13, palet.gloed.hex));
    this.ui.push(...this.standKnoppen, this.zoomKnop, this.terugKnop, this.meterTekst, this.aantalTekst);
  }

  private schik(): void {
    const { breedte, hoogte, scherpte, veiligBoven, veiligOnder } = scherm;
    const c = this.cameras.main;
    c.setSize(this.scale.width, this.scale.height);
    c.setZoom(scherpte * this.zoomStand);
    c.setBounds(0, 0, KAART, KAART);
    this.uiCamera.setSize(this.scale.width, this.scale.height);
    this.uiCamera.setZoom(scherpte);
    this.uiCamera.setScroll(0, 0);
    const boven = veiligBoven + 30;
    this.standKnoppen.forEach((k, i) => k.setPosition(breedte / 2 + (i - 1) * 108, boven));
    this.meterTekst.setPosition(12, boven + 30);
    this.aantalTekst.setPosition(12, boven + 90);
    this.zoomKnop.setPosition(70, hoogte - veiligOnder - 34);
    this.terugKnop.setPosition(breedte - 105, hoogte - veiligOnder - 34);
    this.samenvatting?.setPosition(breedte / 2, hoogte / 2);
  }

  private volgendeZoom(): void {
    const zooms = H.zooms;
    const i = zooms.indexOf(this.zoomStand as (typeof zooms)[number]);
    this.zoomStand = zooms[(i + 1) % zooms.length];
    (this.zoomKnop.list[1] as Phaser.GameObjects.Text).setText(teksten.haalbaarheid.zoom(this.zoomStand));
    const midden = this.cameras.main.midPoint;
    const x = midden.x;
    const y = midden.y;
    this.schik();
    this.cameras.main.centerOn(x, y);
  }

  private toonSamenvatting(): void {
    this.sluitSamenvatting();
    const t = teksten.haalbaarheid;
    const s = H.standen[this.stand];
    const n = Math.max(1, this.som.n);
    const lijst = [...this.beeldMs].sort((a, b) => a - b);
    const tekst = t.samenvatting({
      stand: t[this.stand],
      zombies: s.zombies,
      overlevenden: s.overlevenden,
      muren: s.muren,
      bps: (this.som.n * 1000) / Math.max(1, performance.now() - this.begonnen),
      bpsLaagst: this.perSeconde.length > 1 ? Math.min(...this.perSeconde.slice(1)) : 0,
      ms: this.som.ms / n,
      p99: lijst[Math.min(lijst.length - 1, Math.floor(lijst.length * 0.99))] ?? 0,
      hoogste: this.hoogsteMs,
      hoogsteNa: this.hoogsteNa,
      opzetMs: this.opzetMs,
      z: this.som.z / n,
      o: this.som.o / n,
      r: this.som.r / n,
      t: this.som.t / n,
      routes: this.routes,
      routeMs: this.routeMsTotaal / Math.max(1, this.routes),
      zoom: this.zoomStand,
    });
    const kop = this.tekst(t.kop, letters.marker, 24, palet.gloed.hex).setOrigin(0.5);
    const bord = uiterlijk.bord(this, 330, 300, kop);
    kop.setY(-122);
    const inhoud = this.tekst(tekst, letters.typemachine, 13, palet.oudPapier.hex).setOrigin(0.5, 0).setY(-96).setAlign('left');
    inhoud.setShadow(1, 1, palet.nachtzwart.hex, 0, false, true);
    const opnieuw = this.knop(t.opnieuw, 130, () => this.begin(this.stand)).setPosition(0, 112);
    this.samenvatting = this.add.container(scherm.breedte / 2, scherm.hoogte / 2, [bord, inhoud, opnieuw]).setDepth(60);
    this.cameras.main.ignore(this.samenvatting);
    // Zichtbaar in de console, zodat je het ook kunt kopiëren.
    console.info(`[haalbaarheid]\n${tekst}`);
  }

  private sluitSamenvatting(): void {
    this.samenvatting?.destroy();
    this.samenvatting = null;
  }

  /** Terug naar het spel: deze scène stopt (alles wordt opgeruimd) en het spel gaat verder waar het was. */
  private terugNaarSpel(): void {
    this.scene.wake('spel');
    this.scene.wake('hud');
    this.scene.stop();
  }
}
