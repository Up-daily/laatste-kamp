// Zitplekken voor de avond (sinds 0.44.0, deel E). Los van Phaser (spelregels).
// - Rond het vuur staan vanzelf 4 tot 6 bankjes, elk met 2 plekken: één bankje per 2 mensen in het kamp, minstens
//   instellingen.bankjes.min en hooguit .max. Een bankje staat niet op een gebouw of muur (dan valt het af).
// - Wie geen plek op een bankje heeft, gaat naar de keuken (als die er is, 8 plekken aan tafel); wie daar ook geen
//   plek heeft, zit in het gras bij het vuur.

import { instellingen } from '../config/instellingen';

export interface Punt {
  x: number;
  y: number;
}

/** Een bankje: het midden, en de hoek waarin het staat (de zitkant kijkt naar het vuur). */
export interface Bank {
  x: number;
  y: number;
  /** De richting van het vuur naar het bankje. */
  hoek: number;
}

/** Een gekozen zitplek: op een bankje, aan tafel in de keuken, of in het gras. */
export interface Zit {
  soort: 'bank' | 'keuken' | 'gras';
  /** Het nummer van de plek (per soort). */
  i: number;
}

/** Hoeveel bankjes er staan bij zoveel mensen in het kamp. */
export function aantalBanken(mensen: number, b = instellingen.bankjes): number {
  return Math.min(b.max, Math.max(b.min, Math.ceil(mensen / b.plekken)));
}

/**
 * De bankjes rond het vuur: gelijk verdeeld over een kring, zo gedraaid dat de eerste schuin linksonder staat (niet
 * boven, waar 's nachts de commandeur staat). `vrij(x, y)` zegt of er geen gebouw of muur staat; is een plek niet vrij,
 * dan schuift dat bankje een stukje op langs de kring (`schuif`, een deel van de afstand tot het volgende bankje), en
 * staat daar ook iets, dan valt het af (null: de nummers van de andere bankjes blijven dezelfde).
 */
export function bankPlekken(vuur: Punt, aantal: number, vrij: (x: number, y: number) => boolean, b = instellingen.bankjes): (Bank | null)[] {
  const straal = instellingen.kampvuur.botsStraal + b.afstand;
  const tussen = (Math.PI * 2) / aantal;
  const uit: (Bank | null)[] = [];
  for (let i = 0; i < aantal; i++) {
    let bank: Bank | null = null;
    for (const schuif of [0, b.schuif, -b.schuif]) {
      const hoek = Math.PI * 0.75 + i * tussen + schuif * tussen;
      const x = vuur.x + Math.cos(hoek) * straal;
      const y = vuur.y + Math.sin(hoek) * straal;
      if (vrij(x, y)) {
        bank = { x, y, hoek };
        break;
      }
    }
    uit.push(bank);
  }
  return uit;
}

/** De zitplekken op een bankje (2): naast elkaar langs het bankje. */
export function plekkenOpBank(bank: Bank, b = instellingen.bankjes): Punt[] {
  // Langs het bankje loopt het dwars op de richting naar het vuur.
  const lx = -Math.sin(bank.hoek);
  const ly = Math.cos(bank.hoek);
  const uit: Punt[] = [];
  for (let j = 0; j < b.plekken; j++) {
    const t = (j + 0.5) / b.plekken - 0.5;
    uit.push({ x: bank.x + lx * t * b.lengte, y: bank.y + ly * t * b.lengte });
  }
  return uit;
}

/**
 * Plek `n` in het gras bij het vuur: verspreid over een ring (met de gulden hoek, zodat ze niet op een kluitje zitten).
 * `vrij` zegt of er geen gebouw of muur staat; is het daar niet vrij, dan schuift de plek een stukje op.
 */
export function grasPlek(vuur: Punt, n: number, vrij: (x: number, y: number) => boolean, b = instellingen.bankjes): Punt {
  const basis = instellingen.kampvuur.botsStraal + b.grasAfstand;
  for (let poging = 0; poging < 12; poging++) {
    const k = n + poging * 7;
    const hoek = Math.PI * 0.25 + k * 2.39996;
    const straal = basis + (k % 3) * 12;
    const p = { x: vuur.x + Math.cos(hoek) * straal, y: vuur.y + Math.sin(hoek) * straal };
    if (vrij(p.x, p.y)) return p;
  }
  // Nergens vrij (een heel vol kamp): dan maar dicht bij het vuur.
  const hoek = Math.PI * 0.25 + n * 2.39996;
  const straal = instellingen.kampvuur.botsStraal + instellingen.overlevenden.zitRing;
  return { x: vuur.x + Math.cos(hoek) * straal, y: vuur.y + Math.sin(hoek) * straal };
}

/**
 * Kies een zitplek voor iemand op plek `bij`: de dichtstbijzijnde vrije plek op een bankje, anders aan tafel in de
 * keuken (`keuken` plekken, 0 als er geen keuken is), anders in het gras. `bezet` zegt of een plek al genomen is.
 */
export function kiesZit(bij: Punt, banken: readonly (Bank | null)[], keuken: number, bezet: (z: Zit) => boolean, b = instellingen.bankjes): Zit {
  let beste: Zit | null = null;
  let afstand = Infinity;
  banken.forEach((bank, bi) => {
    if (!bank) return;
    plekkenOpBank(bank, b).forEach((p, j) => {
      const z: Zit = { soort: 'bank', i: bi * b.plekken + j };
      if (bezet(z)) return;
      const d = Math.hypot(p.x - bij.x, p.y - bij.y);
      if (d < afstand) {
        afstand = d;
        beste = z;
      }
    });
  });
  if (beste) return beste;
  for (let i = 0; i < keuken; i++) {
    const z: Zit = { soort: 'keuken', i };
    if (!bezet(z)) return z;
  }
  for (let i = 0; ; i++) {
    const z: Zit = { soort: 'gras', i };
    if (!bezet(z)) return z;
  }
}

/** Bestaat deze plek (nog)? Een bankje kan wegvallen (er staat nu een gebouw), de keuken kan er (nog) niet zijn. */
export function zitBestaat(z: Zit, banken: readonly (Bank | null)[], keuken: number, b = instellingen.bankjes): boolean {
  if (z.soort === 'bank') return !!banken[Math.floor(z.i / b.plekken)];
  if (z.soort === 'keuken') return z.i < keuken;
  return true;
}

/** Dezelfde plek? */
export function zelfdeZit(a: Zit | null, b: Zit | null): boolean {
  return !!a && !!b && a.soort === b.soort && a.i === b.i;
}
