// Telefoon-check (sinds 0.56.0): hoe zwaar is het spel voor een telefoon? Starten met: npm run build, en dan npm run telefoon
//
// Het script opent een eigen, onzichtbare browser (Edge of Chrome) die zich voordoet als een iPhone (390 x 844, scherpte 3) met
// een processor die 4 keer trager is, zet een vol kamp neer en meet twee dingen:
// - het rekenwerk: de rekentijd per beeld (die moet ruim passen: 33 ms bij 30 beelden, 16,7 ms bij 60) en per seconde;
// - het werk van de grafische chip (sinds 0.57.0): hoeveel beeldpunten hij schildert. "Lagen" is hoe vaak het hele scherm per
//   beeld beschilderd wordt. Dit wordt precies geteld, dus het is elke keer hetzelfde, ook op een drukke computer.
// Samen bepalen die twee hoe warm de telefoon wordt. De grenzen (het warmtebudget) staan in instellingen.warmte.
//
//   npm run telefoon                          alle situaties
//   npm run telefoon -- nacht bouw            alleen deze (dag, kaart, kaart2, bos, bouw, nacht, nacht2; de 2 is op 2x snelheid)
//   npm run telefoon -- --oud C:\map\dist     naast een oudere bouw, met hetzelfde toeval, om de beurt een stukje. Zo telt het
//                                             niet mee dat de computer soms drukker is: de eerlijkste manier om te vergelijken.
//   --spaar uit      met "Batterij sparen" uit (gewoon staat hij aan, zoals op elke telefoon)
//   --trager 1       niet vertragen (dan geldt het budget uit de instellingen, zuinig.rekenBudgetMs)
//   --beurten 12     hoe vaak elk stukje van 40 beelden gemeten wordt
//   --foto <map>     bewaar van elke situatie een foto
//
// Het raakt alleen zijn eigen browser aan en gebruikt een eigen, tijdelijk profiel dat daarna weer weg is.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { instellingen } from '../src/config/instellingen.ts';

const wortel = fileURLToPath(new URL('..', import.meta.url));
const slaap = (ms) => new Promise((klaar) => setTimeout(klaar, ms));

// ---- Wat wil je meten? ----
const NAMEN = {
  dag: 'Overdag in het kamp',
  kaart: 'Over de kaart lopen',
  kaart2: 'Over de kaart lopen, 2x',
  bos: 'Door een dicht bos lopen',
  bouw: 'Bouwstand, beeld schuiven',
  nacht: 'Nacht, 200 zombies',
  nacht2: 'Nacht, 200 zombies, 2x',
};
const keuze = { oud: null, trager: 4, beurten: 12, foto: null, spaar: 'aan' };
const wat = [];
for (let i = 2; i < process.argv.length; i++) {
  const woord = process.argv[i];
  const naam = woord.replace(/^--/, '');
  if (woord.startsWith('--') && naam in keuze) keuze[naam] = process.argv[++i];
  else if (woord in NAMEN) wat.push(woord);
  else {
    console.error(`Dit ken ik niet: ${woord}. Kies uit: ${Object.keys(NAMEN).join(', ')}, --oud, --spaar, --trager, --beurten, --foto.`);
    process.exit(1);
  }
}
// (Altijd in deze volgorde: na de nacht is het kamp niet meer hetzelfde.)
const situaties = Object.keys(NAMEN).filter((n) => wat.length === 0 || wat.includes(n));
const trager = Number(keuze.trager);
const beurten = Math.max(2, Number(keuze.beurten));
const PER_BEURT = 40;

const bouwen = [{ naam: 'nu', map: join(wortel, 'dist') }];
if (keuze.oud) bouwen.unshift({ naam: 'oud', map: resolve(keuze.oud) });
for (const b of bouwen) {
  if (existsSync(join(b.map, 'index.html'))) continue;
  console.error(`Geen gebouwd spel in ${b.map}. Draai eerst: npm run build`);
  process.exit(1);
}

// ---- Elke bouw zijn eigen kleine webserver (en dus zijn eigen opgeslagen spel) ----
const SOORT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
function serveer(map) {
  const server = createServer((vraag, antwoord) => {
    const pad = normalize(decodeURIComponent(new URL(vraag.url, 'http://localhost').pathname));
    const bestand = join(map, pad === sep ? 'index.html' : pad);
    if (!bestand.startsWith(map) || !existsSync(bestand) || !statSync(bestand).isFile()) {
      antwoord.writeHead(404).end();
      return;
    }
    antwoord.writeHead(200, { 'content-type': SOORT[extname(bestand)] ?? 'application/octet-stream' }).end(readFileSync(bestand));
  });
  return new Promise((klaar) => server.listen(0, '127.0.0.1', () => klaar(server)));
}

// ---- De browser ----
function zoekBrowser() {
  const plekken = [
    process.env.BROWSER_PAD,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const gevonden = plekken.find((p) => p && existsSync(p));
  if (!gevonden) throw new Error('Geen Edge of Chrome gevonden. Zet het pad in BROWSER_PAD.');
  return gevonden;
}

/** Praten met één tabblad (of de browser zelf) via het Chrome DevTools-protocol. */
async function verbind(adres) {
  const lijn = new WebSocket(adres);
  await new Promise((klaar, fout) => {
    lijn.onopen = klaar;
    lijn.onerror = () => fout(new Error('geen verbinding met de testbrowser'));
  });
  let nummer = 0;
  const wachtend = new Map();
  lijn.onmessage = (e) => {
    const m = JSON.parse(e.data);
    const w = wachtend.get(m.id);
    if (!w) return;
    wachtend.delete(m.id);
    if (m.error) w.fout(new Error(m.error.message));
    else w.klaar(m.result);
  };
  return (method, params = {}) =>
    new Promise((klaar, fout) => {
      wachtend.set(++nummer, { klaar, fout });
      lijn.send(JSON.stringify({ id: nummer, method, params }));
    });
}

// ---- Dit stuk draait in het spel zelf (via window.laatsteKamp, alleen in testmodus) ----
function inHetSpel() {
  const s = window.laatsteKamp;
  const h = s.scene.get('hud');
  const v = s.vuur;
  let klok = performance.now();
  let beeld = 0;
  let hoek = 0;
  let bosPlek = v;
  const ZESTIG = 1000 / 60;
  const stap = (n, duur = ZESTIG) => {
    for (let i = 0; i < n; i++) s.game.step((klok += duur), duur);
  };
  /** Zoveel beelden per seconde tekent deze bouw nu (met "Batterij sparen" 30). In rust zijn het er 5: dat telt niet. */
  const perSeconde = () => Math.max(30, s.game.loop.fpsLimit || 60);
  // Hetzelfde toeval in elke bouw, zodat er precies hetzelfde gebeurt.
  const zaai = (getal) => {
    let q = getal >>> 0;
    Math.random = () => {
      q = (q + 0x6d2b79f5) >>> 0;
      let t = Math.imul(q ^ (q >>> 15), 1 | q);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  // Twee tabbladen verbergen elkaar; het spel zou dan op pauze gaan.
  Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
  Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
  window.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);
  if (h.startBord) h.nieuwSpel(null);
  h.hervat();
  s.game.loop.sleep(); // het spel loopt alleen nog als wij een beeld vragen

  // (`beeld` telt in beelden van 1/60 seconde, zodat er bij 30 beelden per seconde evenveel gebeurt.)
  const rondlopen = (keer) => {
    const r = 500 + 900 * Math.abs(Math.sin(beeld / 500));
    hoek += (2.2 * keer) / r;
    s.held.x = v.x + Math.cos(hoek) * r;
    s.held.y = v.y + Math.sin(hoek) * r;
    s.dagKlok = 90;
  };
  const dag = () => void (s.dagKlok = 90);
  // Overdag echt dag: de overgang van de nacht is meteen klaar.
  const licht = () => {
    s.tweens.killTweensOf(s);
    s.donker = 0;
  };
  const nacht = () => void (s.nachtKlok = 0);
  const donker = () => {
    if (s.fase === 'nacht') return;
    s.zombieSchade = false;
    s.startNacht();
    s.extraZombies(200, true);
    for (const z of s.zombies.lijst) if (z.actief) z.leven = 1e6;
    s.nachtKlok = 0;
    stap(400);
  };
  const situaties = {
    dag: { begin: licht, elk: dag },
    kaart: { begin: licht, elk: rondlopen },
    kaart2: { snelheid: 2, begin: licht, elk: rondlopen },
    bos: {
      begin: () => {
        licht();
        // Het dichtste bos van de kaart: de boom met de meeste buren.
        const { bomen } = s.bos;
        let meest = 0;
        for (let i = 0; i < bomen.length; i += 25) {
          const buren = bomen.filter((b) => Math.hypot(b.x - bomen[i].x, b.y - bomen[i].y) < 450).length;
          if (buren > meest) [meest, bosPlek] = [buren, bomen[i]];
        }
      },
      elk: () => {
        s.held.x = bosPlek.x + Math.sin(beeld / 90) * 220;
        s.held.y = bosPlek.y + Math.cos(beeld / 70) * 220;
        s.dagKlok = 90;
      },
    },
    bouw: {
      begin: () => {
        licht();
        s.held.x = v.x + 40;
        s.held.y = v.y + 40;
        stap(60);
        s.startBouwen(true);
      },
      elk: () => {
        s.cameras.main.centerOn(v.x + Math.sin(beeld / 60) * 260, v.y + Math.cos(beeld / 80) * 260);
        s.dagKlok = 90;
      },
      eind: () => {
        s.stopBouwen();
        stap(30);
      },
    },
    nacht: { begin: donker, elk: nacht },
    nacht2: { snelheid: 2, begin: donker, elk: nacht },
  };
  const meet = (naam, n) => {
    const gl = s.game.renderer.gl;
    const punt = new Uint8Array(4);
    const tijden = [];
    h.hervat();
    const duur = 1000 / perSeconde();
    const keer = duur / ZESTIG;
    for (let i = 0; i < n; i++) {
      situaties[naam].elk(keer);
      beeld += keer;
      const t0 = performance.now();
      stap(1, duur);
      tijden.push(performance.now() - t0);
      // Wachten tot de grafische chip klaar is, zodat die tijd niet bij het volgende beeld telt.
      gl.finish();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punt);
    }
    return tijden;
  };
  // Oppervlak van een driehoek, voor zover hij binnen (0, 0) - (breed, hoog) ligt: zoveel beeldpunten schildert de chip.
  const oppervlak = (punten, breed, hoog) => {
    for (const [as, grens, kant] of [[0, 0, 1], [0, breed, -1], [1, 0, 1], [1, hoog, -1]]) {
      const over = [];
      for (let i = 0; i < punten.length; i++) {
        const a = punten[i];
        const b = punten[(i + 1) % punten.length];
        const da = (a[as] - grens) * kant;
        const db = (b[as] - grens) * kant;
        if (da >= 0) over.push(a);
        if (da >= 0 !== db >= 0) over.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
      }
      punten = over;
      if (punten.length < 3) return 0;
    }
    let som = 0;
    punten.forEach(([x, y], i) => {
      const [x2, y2] = punten[(i + 1) % punten.length];
      som += x * y2 - x2 * y;
    });
    return Math.abs(som) / 2;
  };
  /** Wat de grafische chip per beeld doet: meeluisteren met elke opdracht die hij krijgt (alleen tijdens dit tellen). */
  const telChip = (naam, n) => {
    const { gl } = s.game.renderer;
    const { width, height } = s.game.canvas;
    const som = { scherm: 0, vellen: 0, opdrachten: 0, plaatjes: 0 };
    const inhoud = new Map();
    let buffer = null;
    let stukje = 28; // zoveel bytes per hoekpunt
    let vel = null;
    let maat = [width, height];
    const plaatje = (...a) => void (som.plaatjes += a.length >= 9 ? a[a.length - 6] * a[a.length - 5] * 4 : (a.at(-1)?.width ?? 0) * (a.at(-1)?.height ?? 0) * 4);
    const mee = {
      bindBuffer: (soort, b) => void (soort === gl.ARRAY_BUFFER && (buffer = b)),
      bufferSubData: (soort, _plek, d) => void (soort === gl.ARRAY_BUFFER && inhoud.set(buffer, d)),
      vertexAttribPointer: (_i, _aantal, _soort, _norm, breedte, plek) => void (plek === 0 && breedte && (stukje = breedte)),
      viewport: (_x, _y, b, h2) => void (maat = [b, h2]),
      bindFramebuffer: (_soort, f) => void (vel = f),
      texImage2D: plaatje,
      texSubImage2D: plaatje,
      drawArrays: (soort, eerste, aantal) => {
        som.opdrachten++;
        const d = inhoud.get(buffer);
        if (!d) return;
        const getallen = new Float32Array(d.buffer ?? d, d.byteOffset ?? 0, d.byteLength >> 2);
        const punt = (i) => [getallen[(i * stukje) / 4], getallen[(i * stukje) / 4 + 1]];
        for (let i = eerste; i + 2 < eerste + aantal; i += soort === gl.TRIANGLES ? 3 : 1) {
          som[vel ? 'vellen' : 'scherm'] += oppervlak([punt(i), punt(i + 1), punt(i + 2)], ...maat);
        }
      },
    };
    const echt = Object.getPrototypeOf(gl);
    for (const [opdracht, luister] of Object.entries(mee)) {
      gl[opdracht] = (...a) => {
        luister(...a);
        return echt[opdracht].apply(gl, a);
      };
    }
    meet(naam, n);
    for (const opdracht of Object.keys(mee)) delete gl[opdracht];
    return { lagen: (som.scherm + som.vellen) / n / (width * height), punten: (som.scherm + som.vellen) / n, opdrachten: som.opdrachten / n, plaatjesKB: som.plaatjes / n / 1024, perSeconde: perSeconde(), maat: `${width} x ${height}` };
  };
  window.telefoonCheck = {
    meet,
    telChip,
    /** Dag 6, een ommuring rond het vuur, tien gebouwen eromheen en overlevenden aan het werk. */
    kamp() {
      zaai(5);
      s.nachtKlaar();
      stap(2);
      s.naarDag();
      stap(30);
      s.dagKlok = 60;
      s.springNaarDag(6);
      stap(10);
      h.zonBord?.setVisible(false);
      h.zonLaag?.setVisible(false);
      s.ommuringRondVuur();
      stap(5);
      s.bouw.directBouwen = true;
      for (const [soort, dx, dy] of [
        ['opslag', -120, -60], ['werkplaats', 420, 0], ['houthakkershut', 0, -420], ['verzamelpost', 0, 430], ['wapenkamer', 130, -90],
        ['barak', 430, -260], ['uitkijktoren', -430, 0], ['uitkijktoren', 430, 260], ['houthakkershut', -430, 260], ['verzamelpost', -430, -260],
      ]) {
        const plek = s.bouw.beginPlekGebouw(soort, { x: v.x + dx, y: v.y + dy });
        s.bouw.plaatsGebouw(soort, plek.gx, plek.gy, 0);
      }
      s.bouw.directBouwen = false;
      for (let i = 0; i < 5; i++) s.overlevendenErbij();
      stap(5);
      s.houtErbij(200);
      const werk = s.bouw.lijst.filter((b) => b.af && ['houthakkershut', 'verzamelpost', 'werkplaats', 'barak', 'uitkijktoren'].includes(b.soort));
      const mensen = s.overlevenden.lijst.filter((o) => o.stand !== 'wacht');
      mensen.forEach((o, i) => s.overlevenden.stelAan(o, werk[i % werk.length], true));
      s.zombieSchade = false;
      stap(300);
      return `${mensen.length} overlevenden, ${s.bouw.lijst.length} bouwwerken`;
    },
    begin(naam) {
      zaai(7);
      beeld = 0;
      hoek = 0;
      situaties[naam].begin?.();
      s.tijdSchaal = situaties[naam].snelheid ?? 1;
      meet(naam, 60); // warmlopen
    },
    eind(naam) {
      s.tijdSchaal = 1;
      situaties[naam].eind?.();
    },
    geheugen() {
      h.meterKlok = h.meterGeheugenKlok = -1e9;
      stap(2);
      return Math.round(h.meterGeheugen);
    },
  };
}

// ---- Meten ----
const servers = [];
const profiel = mkdtempSync(join(tmpdir(), 'laatste-kamp-telefoon-'));
let browser = null;
let stuur = null;
try {
  browser = spawn(zoekBrowser(), [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profiel}`, '--no-first-run', '--no-default-browser-check', '--window-size=390,844',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-extensions', '--disable-sync', '--mute-audio', 'about:blank',
  ], { stdio: 'ignore' });
  // De browser kiest zelf een vrije poort en schrijft die in zijn profiel.
  const poortBestand = join(profiel, 'DevToolsActivePort');
  for (let i = 0; i < 80 && !existsSync(poortBestand); i++) await slaap(250);
  await slaap(300);
  const [poort, ingang] = readFileSync(poortBestand, 'utf8').trim().split('\n');
  stuur = await verbind(`ws://127.0.0.1:${poort}${ingang}`);

  const tabbladen = [];
  for (const bouw of bouwen) {
    const server = await serveer(bouw.map);
    servers.push(server);
    const { targetId } = await stuur('Target.createTarget', { url: 'about:blank' });
    const zeg = await verbind(`ws://127.0.0.1:${poort}/devtools/page/${targetId}`);
    const js = async (code) => {
      const r = await zeg('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`${bouw.naam}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      return r.result.value;
    };
    await zeg('Page.enable');
    await zeg('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await zeg('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    // (Op een iPhone tekent Phaser op een andere manier dan op een computer: hij kijkt naar de naam van de browser.)
    await zeg('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', platform: 'iPhone' });
    await zeg('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('laatste-kamp.tutorial', 'uit'); localStorage.setItem('laatste-kamp.batterij', '${keuze.spaar === 'uit' ? 'uit' : 'aan'}'); } catch {}` });
    await zeg('Page.navigate', { url: `http://localhost:${server.address().port}/` });
    let klaar = false;
    for (let i = 0; i < 160 && !klaar; i++) {
      await slaap(250);
      klaar = await js(`(window.laatsteKamp?.scene?.get?.('hud')?.sys?.settings?.status ?? 0) >= 5`);
    }
    if (!klaar) throw new Error(`${bouw.naam}: het spel laadt niet`);
    tabbladen.push({ ...bouw, zeg, js, tijden: [] });
  }

  // Op een processor met snelle en langzame kernen: altijd op de snelle meten, anders zijn twee metingen niet te vergelijken.
  const snelleKernen = cpus()[0].model.includes('Ultra 5 125U') ? 3075 : 0; // de testcomputer: kern 0, 1, 10 en 11
  if (process.platform === 'win32' && snelleKernen) {
    const { processInfo } = await stuur('SystemInfo.getProcessInfo');
    const ids = processInfo.filter((p) => p.type === 'renderer').map((p) => p.id).join(',');
    execFileSync('powershell', ['-NoProfile', '-Command', `foreach ($i in ${ids}) { try { $p = Get-Process -Id $i; $p.ProcessorAffinity = [IntPtr]${snelleKernen}; $p.PriorityClass = 'High' } catch {} }`]);
  }

  let kamp = '';
  for (const t of tabbladen) {
    await t.js(`(${inHetSpel})()`);
    kamp = await t.js('window.telefoonCheck.kamp()');
  }
  console.log(`Kamp: ${kamp}. "Batterij sparen" ${keuze.spaar === 'uit' ? 'uit' : 'aan'}. Processor ${trager} keer trager, ${beurten} x ${PER_BEURT} beelden per situatie.\n`);

  const gem = (lijst) => lijst.reduce((a, b) => a + b, 0) / lijst.length;
  const deel = (lijst, d) => [...lijst].sort((a, b) => a - b)[Math.min(lijst.length - 1, Math.floor(lijst.length * d))];
  const getal = (x) => x.toFixed(2).replace('.', ',').padStart(6);
  // Het warmtebudget geldt voor een telefoon zoals de spelers hem gebruiken: "Batterij sparen" aan, processor 4 keer trager.
  const { warmte } = instellingen;
  const metBudget = keuze.spaar !== 'uit' && trager === 4;
  let teVeel = 0;
  if (keuze.foto) mkdirSync(keuze.foto, { recursive: true });
  for (const naam of situaties) {
    for (const t of tabbladen) {
      t.tijden = [];
      await t.js(`window.telefoonCheck.begin('${naam}')`);
      await t.zeg('Emulation.setCPUThrottlingRate', { rate: trager });
    }
    for (let i = 0; i < beurten; i++) {
      for (const t of i % 2 ? [...tabbladen].reverse() : tabbladen) t.tijden.push(await t.js(`window.telefoonCheck.meet('${naam}', ${PER_BEURT})`));
    }
    for (const t of tabbladen) {
      await t.zeg('Emulation.setCPUThrottlingRate', { rate: 1 });
      const alles = t.tijden.flat();
      const chip = await t.js(`window.telefoonCheck.telChip('${naam}', 60)`);
      // (De middelste beurt: een beurt waarin de computer even druk was met iets anders, telt zo niet mee.)
      t.rekenPerSeconde = deel(t.tijden.map(gem), 0.5) * chip.perSeconde;
      t.puntenPerSeconde = (chip.punten * chip.perSeconde) / 1e6;
      t.beelden = chip.perSeconde;
      console.log(`${NAMEN[naam].padEnd(27)} ${t.naam.padEnd(4)} rekenwerk ${getal(gem(alles))} ms per beeld   99 van de 100 onder ${getal(deel(alles, 0.99))}   langste ${getal(Math.max(...alles))}   = ${Math.round(t.rekenPerSeconde)} ms per seconde`);
      console.log(`${''.padEnd(32)} chip ${getal(chip.lagen)} lagen op ${chip.maat}, ${chip.perSeconde} beelden   ${Math.round(chip.opdrachten)} opdrachten   = ${Math.round(t.puntenPerSeconde)} miljoen beeldpunten per seconde`);
      if (metBudget && t.naam === 'nu') {
        const grens = naam.startsWith('nacht') ? warmte.nacht : warmte.dag;
        const over = [];
        if (chip.lagen > grens.lagen) over.push(`${getal(chip.lagen).trim()} lagen (hooguit ${grens.lagen})`);
        if (t.puntenPerSeconde > grens.miljoenPunten) over.push(`${Math.round(t.puntenPerSeconde)} miljoen beeldpunten per seconde (hooguit ${grens.miljoenPunten})`);
        // (Op 2x snelheid gebeurt er twee keer zoveel in het spel.)
        const rekenGrens = grens.rekenMs * (naam.endsWith('2') ? 2 : 1);
        if (t.rekenPerSeconde > rekenGrens) over.push(`${Math.round(t.rekenPerSeconde)} ms rekenwerk per seconde (hooguit ${rekenGrens})`);
        teVeel += over.length;
        console.log(`${''.padEnd(32)} ${over.length ? `BOVEN HET WARMTEBUDGET: ${over.join(', ')}` : 'binnen het warmtebudget'}`);
      }
      if (keuze.foto) writeFileSync(join(keuze.foto, `${naam}-${t.naam}.jpg`), Buffer.from((await t.zeg('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
      await t.js(`window.telefoonCheck.eind('${naam}')`);
    }
    if (tabbladen.length === 2) {
      // Per beurt vergelijken (oud en nu vlak na elkaar), met hoe zeker dat is. Per seconde, niet per beeld: een bouw die
      // minder beelden per seconde tekent, is ook echt zuiniger.
      const [oudeBouw, nieuw] = tabbladen;
      const verschil = oudeBouw.tijden.map((oud, i) => (gem(nieuw.tijden[i]) * nieuw.beelden) / (gem(oud) * oudeBouw.beelden) - 1);
      const m = gem(verschil);
      const speling = 2 * Math.sqrt(gem(verschil.map((x) => (x - m) ** 2)) / (verschil.length - 1));
      const zin = (d) => `${Math.abs(d * 100).toFixed(0)}% ${d < 0 ? 'lichter' : 'zwaarder'}`;
      console.log(`${''.padEnd(32)} per seconde: rekenwerk ${zin(m)} (ongeveer ${(speling * 100).toFixed(0)}% speling), grafische chip ${zin(nieuw.puntenPerSeconde / oudeBouw.puntenPerSeconde - 1)}\n`);
    }
  }
  for (const t of tabbladen) console.log(`Plaatjes samen (${t.naam}): ${await t.js('window.telefoonCheck.geheugen()')} MB`);
  if (metBudget) console.log(teVeel ? `\nLET OP: ${teVeel} keer boven het warmtebudget (instellingen.warmte, zie docs/WERKAFSPRAKEN.md punt 8).` : '\nAlles binnen het warmtebudget.');
} finally {
  // Alles van dit script weer weg: de browser, de servers en het tijdelijke profiel.
  await Promise.race([stuur?.('Browser.close').catch(() => {}), slaap(3000)]);
  await slaap(500);
  browser?.kill();
  for (const s of servers) {
    s.closeAllConnections();
    s.close();
  }
  await slaap(500);
  try {
    rmSync(profiel, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    console.log(`(Het tijdelijke profiel kon nog niet weg: ${profiel})`);
  }
}
process.exit(process.exitCode ?? 0);
