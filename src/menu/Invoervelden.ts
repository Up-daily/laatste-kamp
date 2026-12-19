// Echte tekstvakken boven het spel (sinds 0.22.0, voor het feedbackbordje).
//
// Phaser tekent alles op één canvas; daar kun je niet in typen. Daarom leggen we gewone tekstvakken van de browser
// precies op de plek van het bord, in de kleuren en letters van het spel (geen web-uiterlijk). Zo werkt het
// toetsenbord van de telefoon gewoon, ook in de app op het beginscherm, met plakken en autocorrectie.
//
// Let op (iPhone):
// - Letters van minstens 16 beeldpunten, anders zoomt Safari in bij het tikken op het vak.
// - Het spel blokkeert aanraken voor de browser (src/browser.ts); tekstvakken zijn daarvan uitgezonderd.
// - Als het toetsenbord dichtgaat, kan de pagina iets verschoven blijven staan: dan zetten we hem terug.
import { palet } from '../stijl/palet';
import { letters } from '../stijl/letters';

/** Een rechthoek op het scherm, in gewone beeldpunten (dezelfde maat als de HUD). */
export interface Vlak {
  x: number;
  y: number;
  breedte: number;
  hoogte: number;
}

const KLASSE = 'lk-invoer';
let stijlKlaar = false;

/** Eén keer de stijl voor de tekstvakken (de kleur van de grijze voorbeeldtekst kan alleen zo). */
function zetStijl(): void {
  if (stijlKlaar) return;
  stijlKlaar = true;
  const stijl = document.createElement('style');
  stijl.textContent = `
    .${KLASSE} {
      position: fixed;
      z-index: 4;
      box-sizing: border-box;
      margin: 0;
      padding: 8px 10px;
      border: 3px solid ${palet.aarde.hex};
      border-radius: 0;
      background: ${palet.oudPapier.hex};
      color: ${palet.nachtzwart.hex};
      caret-color: ${palet.roest.hex};
      font-family: '${letters.typemachine}', monospace;
      font-size: 16px;
      line-height: 1.3;
      outline: none;
      box-shadow: none;
      resize: none;
      -webkit-appearance: none;
      appearance: none;
      -webkit-user-select: text;
      user-select: text;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    .${KLASSE}:focus { border-color: ${palet.kampvuur.hex}; }
    .${KLASSE}::placeholder { color: ${palet.beton.hex}; opacity: 1; }
  `;
  document.head.appendChild(stijl);
}

/** Is dit een tekstvak (waar de browser aanraken wel zelf moet afhandelen)? */
export function isInvoer(doel: EventTarget | null): boolean {
  return doel instanceof HTMLTextAreaElement || doel instanceof HTMLInputElement;
}

export class Invoervelden {
  readonly tekst: HTMLTextAreaElement;
  readonly naam: HTMLInputElement;

  constructor(maxTekst: number, maxNaam: number, bijVerandering: () => void) {
    zetStijl();
    this.tekst = document.createElement('textarea');
    this.tekst.className = KLASSE;
    this.tekst.maxLength = maxTekst;
    this.tekst.rows = 4;
    this.tekst.spellcheck = true;
    this.tekst.setAttribute('autocapitalize', 'sentences');
    this.naam = document.createElement('input');
    this.naam.className = KLASSE;
    this.naam.type = 'text';
    this.naam.maxLength = maxNaam;
    this.naam.autocomplete = 'off';
    this.naam.spellcheck = false;
    this.naam.setAttribute('autocapitalize', 'words');
    this.naam.setAttribute('enterkeyhint', 'done');
    // Enter in het naamvak: klaar met typen (toetsenbord dicht).
    this.naam.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.naam.blur();
    });
    for (const veld of [this.tekst, this.naam]) {
      veld.style.display = 'none';
      veld.addEventListener('input', bijVerandering);
      // Toetsenbord dicht: de pagina terugzetten als de iPhone hem heeft laten verschuiven.
      veld.addEventListener('blur', () => window.scrollTo(0, 0));
      document.body.appendChild(veld);
    }
  }

  zetVoorbeeld(tekst: string, naam: string): void {
    this.tekst.placeholder = tekst;
    this.naam.placeholder = naam;
  }

  toon(tekstVlak: Vlak, naamVlak: Vlak): void {
    plaats(this.tekst, tekstVlak);
    plaats(this.naam, naamVlak);
    this.tekst.style.display = 'block';
    this.naam.style.display = 'block';
  }

  verberg(): void {
    this.typenKlaar();
    this.tekst.style.display = 'none';
    this.naam.style.display = 'none';
  }

  /** Toetsenbord dicht (als een van de vakken het had). */
  typenKlaar(): void {
    const actief = document.activeElement;
    if (actief === this.tekst || actief === this.naam) (actief as HTMLElement).blur();
  }

  /** Typt de speler nu (staat het toetsenbord open)? */
  get typt(): boolean {
    const actief = document.activeElement;
    return actief === this.tekst || actief === this.naam;
  }

  leeg(): void {
    this.tekst.value = '';
    this.naam.value = '';
  }

  vernietig(): void {
    this.tekst.remove();
    this.naam.remove();
  }
}

function plaats(veld: HTMLElement, vlak: Vlak): void {
  veld.style.left = `${Math.round(vlak.x)}px`;
  veld.style.top = `${Math.round(vlak.y)}px`;
  veld.style.width = `${Math.round(vlak.breedte)}px`;
  veld.style.height = `${Math.round(vlak.hoogte)}px`;
}

/**
 * Eén los naamvak (sinds 0.23.0, voor de naam van een overlevende), in dezelfde stijl als de feedbackvakken. Enter of
 * ergens anders tikken: klaar met typen.
 */
export class Naamveld {
  readonly veld: HTMLInputElement;

  constructor(max: number) {
    zetStijl();
    this.veld = document.createElement('input');
    this.veld.className = KLASSE;
    this.veld.type = 'text';
    this.veld.maxLength = max;
    this.veld.autocomplete = 'off';
    this.veld.spellcheck = false;
    this.veld.setAttribute('autocapitalize', 'words');
    this.veld.setAttribute('enterkeyhint', 'done');
    this.veld.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.veld.blur();
    });
    this.veld.style.display = 'none';
    this.veld.addEventListener('blur', () => window.scrollTo(0, 0));
    document.body.appendChild(this.veld);
  }

  toon(vlak: Vlak, waarde: string): void {
    this.veld.value = waarde;
    plaats(this.veld, vlak);
    this.veld.style.display = 'block';
  }

  verberg(): void {
    if (document.activeElement === this.veld) this.veld.blur();
    this.veld.style.display = 'none';
  }
}
