// Mag het testmenu er zijn?
// - Altijd op je eigen computer (of je thuisnetwerk) en op proeflinks van Cloudflare.
// - Op het vaste adres alleen als er ?test achter het adres staat.
// - Op elk ander adres nooit.
//
// Proeflinks van Cloudflare zien er zo uit: <iets>-laatste-kamp.<subdomein>.workers.dev
// Het vaste adres is:                                laatste-kamp.<subdomein>.workers.dev

const WORKER = 'laatste-kamp';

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

/** Staat de testmodus aan (en mag het testmenu er dus zijn)? */
export function isTestmodus(adres: string = location.hostname, zoek: string = location.search): boolean {
  if (isProefomgeving(adres)) return true;
  return isVastAdres(adres) && new URLSearchParams(zoek).has('test');
}
