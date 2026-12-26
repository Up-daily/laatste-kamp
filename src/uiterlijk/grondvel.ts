// ============================================================================
//  DE GROND ALS ÉÉN LAAG (sinds 0.57.0, tegen warmte en voor de batterij)
//  De grond bestaat uit vijf lagen over elkaar: gras, waas, plukjes, de geschilderde stukken (rivier, rotsen, paadjes)
//  en struiken. De grafische chip tekende die elk beeld allemaal opnieuw over het hele scherm, terwijl er niets aan
//  verandert. Dat was ruim de helft van al zijn werk.
//  Nu tekenen we die lagen één keer op een eigen vel dat iets groter is dan het scherm, en daarna elk beeld alleen dat
//  vel. Pas als de camera bij de rand van het vel komt, of als er iets op de grond verandert, komt er een nieuw vel.
//  Je ziet precies hetzelfde: het vel is even scherp als het scherm en ligt op hele beeldpunten (heleBeeldpunten.ts).
//  Tijdens het zoomen verandert de maat elk beeld: dan tekenen we de lagen gewoon rechtstreeks.
//  Alleen tekenen: dit verandert niets aan het spel.
// ============================================================================

import Phaser from 'phaser';
import { instellingen } from '../config/instellingen';
import { palet } from '../stijl/palet';
import { scherm } from '../scherm';
import { losseVellen } from '../systemen/geheugen';
import { GEEN_TINT } from './daglicht';
import { matrixVan } from './heleBeeldpunten';

type Chip = Phaser.Renderer.WebGL.WebGLRenderer;
type Camera = Phaser.Cameras.Scene2D.Camera;

/** Een vlak op de kaart (beeldpunten kaart). */
export interface GrondVlak {
  x: number;
  y: number;
  right: number;
  bottom: number;
}

/** Iets dat op de grond ligt en stil blijft liggen (een plaatje, een herhaald vlak, lijnen). */
interface Grondding extends Phaser.GameObjects.GameObject {
  visible: boolean;
  depth: number;
  blendMode: Phaser.BlendModes | string | number;
  renderWebGL(chip: Chip, ding: unknown, camera: Camera): void;
  renderCanvas(doek: unknown, ding: unknown, camera: Camera): void;
}

/** Ligt `a` helemaal binnen `b`? */
export function ligtBinnen(a: GrondVlak, b: GrondVlak): boolean {
  return a.x >= b.x && a.y >= b.y && a.right <= b.right && a.bottom <= b.bottom;
}

/** Raken `a` en `b` elkaar? */
export function raaktVlak(a: GrondVlak, b: GrondVlak): boolean {
  return a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
}

/** Wat de camera nu laat zien (ook als de zoom of de plek net veranderd is en Phaser zijn eigen vlak nog niet bijwerkte). */
export function zichtVan(camera: Camera): GrondVlak {
  const b = camera.width / camera.zoom;
  const h = camera.height / camera.zoom;
  const x = camera.scrollX + (camera.width - b) / 2;
  const y = camera.scrollY + (camera.height - h) / 2;
  return { x, y, right: x + b, bottom: y + h };
}

export class Grondvel extends Phaser.GameObjects.Image {
  /** Wat er op de grond ligt, onderste eerst. Deze dingen staan niet zelf in de scène. */
  private readonly dingen: Grondding[] = [];
  /** Wordt gevraagd vlak voordat er getekend wordt: laat alleen zien wat in dit vlak ligt. */
  kies: ((vlak: GrondVlak) => void) | null = null;
  /** Zo vaak is er een nieuw vel getekend (om te meten). */
  verversingen = 0;
  /** Testen en meten: uit = de lagen elk beeld rechtstreeks tekenen, zoals voor 0.57.0. */
  aan = true;
  private vel: Phaser.Renderer.WebGL.RenderTarget | null = null;
  private readonly velCamera: Camera;
  /** Het stuk kaart op het vel, of null als het vel niet klopt. */
  private vlak: GrondVlak | null = null;
  private velZoom = 0;
  private vorigeZoom = 0;
  /** Waar het midden van het beeld was toen het vel getekend werd (beeldpunten kaart). */
  private middenX = 0;
  private middenY = 0;
  /** Voor de geheugenmeting (systemen/geheugen.ts). */
  private readonly telling = { naam: 'grondvel', width: 0, height: 0 };
  /** Stukken grond die veranderd zijn sinds het vel getekend is. */
  private readonly veranderd: GrondVlak[] = [];

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, '__WHITE');
    // Niet als 'Image': dan zou inBeeld.ts hem overslaan.
    this.type = 'Grondvel';
    this.velCamera = new Phaser.Cameras.Scene2D.Camera(0, 0, 1, 1).setScene(scene, false).setOrigin(0, 0);
    // Is de grafische chip alles kwijt (de telefoon ging naar iets anders), dan een nieuw vel.
    const chip = scene.sys.game.renderer;
    if (chip instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      const opnieuw = () => this.vergeet();
      chip.on(Phaser.Renderer.Events.RESTORE_WEBGL, opnieuw);
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        chip.off(Phaser.Renderer.Events.RESTORE_WEBGL, opnieuw);
        this.ruimOp();
      });
    }
  }

  /** Het vel zelf weggooien (een andere maat, of de scène stopt). */
  private ruimOp(): void {
    this.vel?.destroy();
    this.vel = null;
    this.vlak = null;
    losseVellen.delete(this.telling);
  }

  /** Leg iets op de grond: het staat dan niet meer los in de scène. */
  leg<T extends Phaser.GameObjects.GameObject>(ding: T): T {
    this.scene.children.remove(ding);
    const nieuw = ding as unknown as Grondding;
    // Onderste eerst; gelijke diepte: in de volgorde waarin ze erbij komen.
    let i = this.dingen.length;
    while (i > 0 && this.dingen[i - 1].depth > nieuw.depth) i--;
    this.dingen.splice(i, 0, nieuw);
    return ding;
  }

  /** Er is iets veranderd op dit stuk grond (bijvoorbeeld een geschilderd stuk dat klaar is). */
  verander(vlak: GrondVlak): void {
    if (this.vlak && raaktVlak(vlak, this.vlak)) this.veranderd.push(vlak);
  }

  /** Het vel klopt niet meer: het volgende beeld een nieuw. */
  vergeet(): void {
    this.vlak = null;
  }

  /**
   * Elk beeld, vóór het tekenen (dan hoeft de grafische chip niet halverwege het beeld van vel te wisselen): is er een
   * nieuw vel nodig?
   */
  werkBij(camera: Camera): void {
    const chip = this.scene.sys.game.renderer;
    if (!this.aan || !(chip instanceof Phaser.Renderer.WebGL.WebGLRenderer) || chip.contextLost) {
      this.vlak = null;
      return;
    }
    const { zoom } = camera;
    const stil = zoom === this.vorigeZoom;
    this.vorigeZoom = zoom;
    if (this.vlak && zoom !== this.velZoom) this.vlak = null;
    // Nog aan het zoomen: wachten tot de maat stil is (tot dan tekent renderWebGL de lagen rechtstreeks).
    if (!stil) return;
    const zicht = zichtVan(camera);
    // De camera schuift hierna nog een klein stukje mee met de held: daar houden we ruimte voor.
    const speling = (instellingen.zuinig.grondSpeling * scherm.scherpte) / zoom;
    const ruim = { x: zicht.x - speling, y: zicht.y - speling, right: zicht.right + speling, bottom: zicht.bottom + speling };
    if (this.vlak && ligtBinnen(ruim, this.vlak) && !this.veranderd.some((v) => raaktVlak(v, ruim))) return;
    this.ververs(chip, camera, zicht);
  }

  /** Alle lagen opnieuw op het vel tekenen, met het beeld in het midden. */
  private ververs(chip: Chip, camera: Camera, zicht: GrondVlak): void {
    const { zoom } = camera;
    const { maxZijde } = instellingen.geheugen;
    const rand = Math.round(instellingen.zuinig.grondRand * scherm.scherpte);
    const krap = 2 * Math.ceil(instellingen.zuinig.grondSpeling * scherm.scherpte) + 2;
    const breed = Math.min(maxZijde, chip.width + 2 * rand);
    const hoog = Math.min(maxZijde, chip.height + 2 * rand);
    this.veranderd.length = 0;
    // Een heel groot scherm (een computer): dan past het niet, en tekenen we de lagen rechtstreeks.
    if (breed < chip.width + krap || hoog < chip.height + krap) {
      this.vlak = null;
      return;
    }
    if (this.vel && (this.vel.width !== breed || this.vel.height !== hoog)) this.ruimOp();
    this.vel ??= new Phaser.Renderer.WebGL.RenderTarget(chip, breed, hoog, 1, 0, false, false, false, true);
    this.telling.width = breed;
    this.telling.height = hoog;
    losseVellen.add(this.telling);
    // Loopt de camera, dan ligt het vel vooral aan die kant verder uit: zo hoeft het minder vaak opnieuw.
    const mx = (zicht.x + zicht.right) / 2;
    const my = (zicht.y + zicht.bottom) / 2;
    const vooruit = (nu: number, toen: number, ruimte: number) => (this.vlak ? Phaser.Math.Clamp((nu - toen) * zoom, -ruimte, ruimte) : 0);
    const vx = vooruit(mx, this.middenX, (breed - chip.width - krap) / 2);
    const vy = vooruit(my, this.middenY, (hoog - chip.height - krap) / 2);
    this.middenX = mx;
    this.middenY = my;
    // De linkerbovenhoek op een heel beeldpunt, zodat het vel straks precies op de beeldpunten van het scherm valt.
    const links = Math.floor(zicht.x * zoom - (breed - chip.width) / 2 + vx);
    const boven = Math.floor(zicht.y * zoom - (hoog - chip.height) / 2 + vy);
    const vlak = { x: links / zoom, y: boven / zoom, right: (links + breed) / zoom, bottom: (boven + hoog) / zoom };
    this.kies?.(vlak);
    const cam = this.velCamera.setSize(breed, hoog).setZoom(zoom).setScroll(vlak.x, vlak.y) as Camera & { preRender(): void };
    cam.preRender();
    this.vel.bind(true);
    chip.setProjectionMatrix(breed, hoog);
    const grond = palet.nachtzwart.getal;
    chip.gl.clearColor(((grond >> 16) & 255) / 255, ((grond >> 8) & 255) / 255, (grond & 255) / 255, 1);
    chip.gl.clear(chip.gl.COLOR_BUFFER_BIT);
    this.tekenLos(chip, cam);
    chip.flush();
    chip.setBlendMode(Phaser.BlendModes.NORMAL);
    this.vel.unbind(true);
    chip.resetProjectionMatrix();
    this.vlak = vlak;
    this.velZoom = zoom;
    this.verversingen++;
  }

  /** De lagen zelf tekenen (op het vel, of rechtstreeks op het scherm). */
  private tekenLos(chip: Chip, camera: Camera): void {
    for (const ding of this.dingen) {
      if (!ding.visible) continue;
      if (ding.blendMode !== chip.currentBlendMode) chip.setBlendMode(ding.blendMode as number);
      ding.renderWebGL(chip, ding, camera);
    }
  }

  /** (Phaser roept dit aan bij het tekenen van de scène, met de grafische chip.) */
  renderWebGL(chip: Chip, _zelf: unknown, camera: Camera): void {
    const { vel, vlak } = this;
    if (!vel || !vlak || camera.zoom !== this.velZoom || !ligtBinnen(camera.worldView, vlak)) {
      this.kies?.(camera.worldView);
      this.tekenLos(chip, camera);
      return;
    }
    // Van de kaart naar het scherm: dezelfde rekening als voor elk plaatje; het komt op hele beeldpunten uit.
    const m = matrixVan(camera);
    const x = Math.round((vlak.x - camera.scrollX) * m.a + m.e);
    const y = Math.round((vlak.y - camera.scrollY) * m.d + m.f);
    // (Een vel staat in de grafische chip op zijn kop: daarom loopt v van 1 naar 0.)
    const pijplijn = chip.pipelines.set(this.pipeline) as Phaser.Renderer.WebGL.Pipelines.MultiPipeline;
    const eenheid = pijplijn.setTexture2D(vel.texture);
    pijplijn.batchQuad(null as unknown as Phaser.GameObjects.GameObject, x, y, x, y + vel.height, x + vel.width, y + vel.height, x + vel.width, y, 0, 1, 1, 0, GEEN_TINT, GEEN_TINT, GEEN_TINT, GEEN_TINT, 0, vel.texture, eenheid);
  }

  /** (Zonder grafische chip, en in de tests: de lagen rechtstreeks.) */
  renderCanvas(doek: unknown, _zelf: unknown, camera: Camera): void {
    this.kies?.(camera.worldView);
    for (const ding of this.dingen) if (ding.visible) ding.renderCanvas(doek, ding, camera);
  }
}

const vellen = new WeakMap<Phaser.Scene, Grondvel>();

/** Het grondvel van deze scène (één per scène, helemaal onderop). */
export function grondvelVan(scene: Phaser.Scene): Grondvel {
  let vel = vellen.get(scene);
  if (!vel || !vel.scene) {
    vel = new Grondvel(scene).setDepth(0);
    scene.add.existing(vel);
    vellen.set(scene, vel);
  }
  return vel;
}
