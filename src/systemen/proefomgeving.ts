// Mag het testmenu er zijn?
// - Altijd op je eigen computer (of je thuisnetwerk) en op proeflinks van Cloudflare.
// - Op het vaste adres als het spel daar één keer met ?test is geopend. Dat onthoudt dit toestel,
//   ook als je het spel later via het pictogram opent, tot je in het testmenu "Testmodus uit" kiest.
// - Overal (ook via het pictogram op de iPhone): na het geheime gebaar, 5 keer snel tikken op het
//   nachtnummer linksboven. Ook dat onthoudt dit toestel, tot "Testmodus uit".
// - Op een ander adres alleen na dat gebaar (?test werkt daar niet).
//
// Proeflinks van Cloudflare zien er zo uit: <iets>-laatste-kamp.<subdomein>.workers.dev
// Het vaste adres is:                                laatste-kamp.<subdomein>.workers.dev
//
// Let op iPhone: een spel op het beginscherm heeft daar een eigen opslag, los van Safari.
// Daarom opent een pictogram dat je toevoegt terwijl de testmodus aan staat, het spel met ?test.
// In zo'n los geopend spel wint "Testmodus uit" van de ?test in het startadres.

import { bewaar, lees } from './opslag';

const WORKER = 'laatste-kamp';
const SLEUTEL = 'testmodus';

/** Eigen computer, thuisnetwerk of proeflink. */
export function isProefomgeving(adres: string = location.hostname): boolean {
  const host = adres.toLowerCase();

  // Eigen computer en thuisnetwerk (telefoon op hetzelfde wifi).
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local')) return true;
  if (/^(192\.168|10)\.\d+\.\d+(\.\d+)?$/.test(host)) return true;

  // Proeflink: het eerste stukje eindigt op "-laatste-kamp" en het adres eindigt op ".workers.dev".
  const delen = host.split('.');
  return host.endsWith('.workers.dev') && delen.length === 4 && delen[0].endsWith(`-${WORKER}`) && delen[0] !== WORKER;
}

/** Het vaste adres: laatste-kamp.<subdomein>.workers.dev */
export function isVastAdres(adres: string = location.hostname): boolean {
  const delen = adres.toLowerCase().split('.');
  return delen.length === 4 && delen[0] === WORKER && adres.toLowerCase().endsWith('.workers.dev');
}

/** Is het spel geopend via het pictogram op het beginscherm (als losse app)? */
function isLosseApp(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

/** Tijdens dit bezoek uitgezet met "Testmodus uit" (ook op proeflinks, tot je de pagina opnieuw opent). */
let uitgezet = false;

/**
 * Staat de testmodus aan? Opent het vaste adres met ?test, dan wordt dat onthouden.
 * De laatste twee waarden zijn er voor de controle zonder browser.
 */
export function isTestmodus(
  adres: string = location.hostname,
  zoek: string = location.search,
  opgeslagen: string | null = lees(SLEUTEL),
  losseApp: boolean = isLosseApp(),
): boolean {
  if (uitgezet) return false;
  if (isProefomgeving(adres)) return true;
  // Op een ander adres alleen als het geheime gebaar de testmodus heeft aangezet.
  if (!isVastAdres(adres)) return opgeslagen === 'aan';
  const metTest = new URLSearchParams(zoek).has('test');
  // In de losse app staat ?test soms vast in het startadres: daar wint "Testmodus uit".
  if (metTest && !(losseApp && opgeslagen === 'uit')) {
    bewaar(SLEUTEL, 'aan');
    return true;
  }
  return opgeslagen === 'aan';
}

/** Geheim gebaar (5 keer tikken op het nachtnummer): testmodus aan, en onthouden op dit toestel. */
export function zetTestmodusAan(): void {
  uitgezet = false;
  bewaar(SLEUTEL, 'aan');
  kiesManifest(true);
}

/** "Testmodus uit": onthouden op dit toestel en ?test uit het adres halen. */
export function zetTestmodusUit(): void {
  uitgezet = true;
  bewaar(SLEUTEL, 'uit');
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('test')) {
      url.searchParams.delete('test');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Adres aanpassen lukt niet? Dan staat ?test er nog, maar de testmodus is wel uit.
  }
  kiesManifest(false);
}

/**
 * Staat de testmodus aan op het vaste adres, dan opent een pictogram dat je nu op het beginscherm zet
 * het spel met ?test (een tweede manifest met dat startadres).
 */
export function kiesManifest(test: boolean): void {
  if (!isVastAdres()) return;
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link) link.href = test ? './manifest-test.webmanifest' : './manifest.webmanifest';
}
