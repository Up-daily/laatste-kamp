// Mag het testmenu er zijn? Alleen op je eigen computer (of je thuisnetwerk) en op proeflinks
// van Cloudflare. Nooit op het vaste adres, en ook niet op elk ander adres dat we niet kennen.
//
// Proeflinks van Cloudflare zien er zo uit: <iets>-laatste-kamp.<subdomein>.workers.dev
// Het vaste adres is:                                laatste-kamp.<subdomein>.workers.dev
// Het verschil is dus het stukje "<iets>-" ervoor.

const WORKER = 'laatste-kamp';

export function isProefomgeving(adres: string = location.hostname): boolean {
  const host = adres.toLowerCase();

  // Eigen computer en thuisnetwerk (telefoon op hetzelfde wifi).
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local')) return true;
  if (/^(192\.168|10)\.\d+\.\d+(\.\d+)?$/.test(host)) return true;

  // Proeflink: het eerste stukje eindigt op "-laatste-kamp" en het adres eindigt op ".workers.dev".
  const delen = host.split('.');
  return host.endsWith('.workers.dev') && delen.length === 4 && delen[0].endsWith(`-${WORKER}`) && delen[0] !== WORKER;
}
