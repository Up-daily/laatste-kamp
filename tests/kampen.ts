// Proefkampen (0.55.0, deel B): vier indelingen vol werk, met 10 tot 20 overlevenden, om te kijken of iedereen goed loopt.
// Geen test op zich: kampen-055a en kampen-055b spelen er elk twee.
import { startSpel, type TestSpel } from './spel';
import { instellingen } from '../src/config/instellingen';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ding = any;

/** Een rij muur als tekening, langs deze punten (gerekend vanaf het vuur). Niet door een gebouw heen: dat kan in het spel ook niet. */
function tekenMuur(s: Ding, punten: [number, number][]): void {
  const b = s.bouw;
  const v = s.vuur;
  const nieuw: Ding[] = [];
  for (let i = 0; i + 1 < punten.length; i++) {
    const [ax, ay] = punten[i];
    const [bx, by] = punten[i + 1];
    const mx = v.x + (ax + bx) / 2;
    const my = v.y + (ay + by) / 2;
    if (b.lijst.some((g: Ding) => g.soort !== 'muur' && mx > g.ax - 75 && mx < g.bx + 75 && my > g.ay - 75 && my < g.by + 75)) continue;
    const m = b.maak('muur', { ax: v.x + ax, ay: v.y + ay, bx: v.x + bx, by: v.y + by }, instellingen.muur.houtPerStuk, instellingen.muur.leven);
    m.groep = nieuw;
    b.toonVoortgang(m);
    nieuw.push(m);
  }
  b.zetTrappen(nieuw);
  b.werkMuurVakBij();
  b.werkKnopenBij();
  b.muurVorm();
}

/** Een gebouw op (of vlak bij) deze plek, gerekend vanaf het vuur: als tekening, of meteen af. */
export function zetGebouw(s: Ding, soort: string, dx: number, dy: number, af = true): Ding {
  const direct = s.bouw.directBouwen;
  s.bouw.directBouwen = af;
  const p = s.bouw.beginPlekGebouw(soort, { x: s.vuur.x + dx, y: s.vuur.y + dy });
  const b = s.bouw.plaatsGebouw(soort, p.gx, p.gy, 0);
  s.bouw.directBouwen = direct;
  return b;
}

type Plek = [soort: string, dx: number, dy: number];

const indelingen: Record<string, { af: Plek[]; tekeningen: Plek[]; muren: [number, number][][]; vooraf?: (s: Ding) => void }> = {
  // Alle gebouwen dicht om het vuur gepakt.
  dicht: {
    af: [
      ['opslag', -120, 110], ['werkplaats', 150, -90], ['houthakkershut', 0, -170], ['verzamelpost', 140, 90], ['wapenkamer', -10, 190],
      ['werkplaats', -200, -150], ['houthakkershut', -300, 60], ['verzamelpost', -260, 220], ['werkplaats', 260, 220], ['houthakkershut', 300, -200],
    ],
    tekeningen: [['barak', 320, 40], ['opslag', -60, 330]],
    muren: [[[-420, -200], [-420, -100], [-420, 0], [-420, 100]], [[200, 420], [100, 440], [0, 450], [-100, 440]]],
  },
  // Rijen tenten tussen het vuur en het werk (tussen twee tenten past niemand).
  rij: {
    vooraf(s) {
      for (let i = -4; i <= 5; i++) s.tenten.nieuw(s.vuur.x + i * 74, s.vuur.y - 150, Math.PI / 2);
      for (let i = -3; i <= 3; i++) s.tenten.nieuw(s.vuur.x + i * 74, s.vuur.y + 170, -Math.PI / 2);
    },
    af: [
      ['opslag', -120, -300], ['werkplaats', 120, 300], ['houthakkershut', -160, 320], ['verzamelpost', 200, -310], ['wapenkamer', 20, -320],
      ['werkplaats', -360, 60], ['houthakkershut', 340, 60], ['verzamelpost', -380, -200], ['werkplaats', 330, -160], ['houthakkershut', -10, 460],
    ],
    tekeningen: [['barak', 0, -460], ['opslag', 330, 260]],
    muren: [[[-300, -460], [-200, -470], [-100, -480]], [[420, -60], [430, 40], [420, 140]]],
  },
  // Alle werkgebouwen links, al het bouwwerk rechts: iedereen moet om het vuur heen.
  achter: {
    af: [
      ['opslag', -230, 0], ['werkplaats', -240, -160], ['houthakkershut', -240, 170], ['verzamelpost', -400, 0], ['wapenkamer', -400, 170],
      ['werkplaats', -420, -170], ['houthakkershut', -300, 330], ['verzamelpost', -300, -330], ['werkplaats', -120, 330], ['houthakkershut', -560, 60],
    ],
    tekeningen: [['barak', 230, 0], ['opslag', 230, 190], ['houthakkershut', 220, -190], ['val', 130, 60], ['val', 130, -60]],
    muren: [[[360, -200], [370, -100], [375, 0], [370, 100], [360, 200]]],
  },
  // Een dichte ommuring met één poort en werk aan beide kanten; een deel van de muur is beschadigd.
  ommuring: {
    vooraf: (s) => s.ommuringRondVuur(),
    af: [
      ['opslag', -110, -110], ['werkplaats', 130, -40], ['wapenkamer', -110, 90], ['houthakkershut', 200, 480], ['verzamelpost', -480, 100],
      ['werkplaats', -460, -160], ['houthakkershut', -200, -480], ['verzamelpost', 200, -480], ['werkplaats', 60, 520], ['houthakkershut', -240, 520],
    ],
    tekeningen: [['barak', 0, 700], ['opslag', -460, 330], ['val', 0, -430]],
    muren: [[[-120, -560], [0, -570], [120, -560]]],
  },
};

export interface Uitkomst {
  /** Zoveel mensen deden mee. */
  mensen: number;
  /** Wie zijn werk opgaf terwijl er gewoon een weg naartoe was. */
  onterecht: string[];
  /** Zoveel seconden liep iedereen samen naar zijn werk, en zoveel daarvan kwam iemand niet van zijn plek. */
  loop: number;
  stil: number;
  /** Zoveel seconden achter elkaar stond iemand hooguit stil terwijl hij hoorde te lopen, en wie dat was. */
  langstStil: number;
  wie: string;
  /** Wat er gedaan is: zoveel hout en lappen zitten er in de tekeningen, en zoveel lichamen zijn doorzocht. */
  gebouwd: number;
  doorzocht: number;
}

/** Speel `seconden` van een werkdag in deze indeling met `aantal` mensen (verdeeld over de werkplekken), zonder zombies. */
export async function werkdag(naam: string, aantal: number, seconden: number): Promise<Uitkomst> {
  const t: TestSpel = await startSpel();
  const s = t.binnen as Ding;
  t.dag(4);
  s.zombies.ruimOp();
  const plan = indelingen[naam];
  plan.vooraf?.(s);
  for (const [soort, dx, dy] of plan.af) zetGebouw(s, soort, dx, dy);
  const klaar = s.bouw.lijst.length;
  for (const [soort, dx, dy] of plan.tekeningen) zetGebouw(s, soort, dx, dy, false);
  for (const punten of plan.muren) tekenMuur(s, punten);
  const nieuw = s.bouw.lijst.slice(klaar);
  // Genoeg spullen en gereedschap.
  s.houtErbij(60);
  s.steenErbij(20);
  s.geefLappenAanKamp(60, s.vuur);
  for (let i = 0; i < 4; i++) s.geefSchep();
  for (let i = 0; i < 8; i++) s.kist.voorwerpen.push({ naam: 'hamer', zeld: 'gewoon' });
  const ov = s.overlevenden;
  const inDienst = () => ov.lijst.filter((o: Ding) => o.stand !== 'wacht');
  for (let i = 0; i < 40 && inDienst().length < aantal; i++) if (!s.overlevendenErbij()) break;
  const mensen: Ding[] = inDienst().slice(0, aantal);
  const plekken = s.bouw.lijst.filter((b: Ding) => b.af && ['houthakkershut', 'werkplaats', 'verzamelpost'].includes(b.soort));
  for (const b of plekken) if (b.soort === 'houthakkershut') b.bijlen = 2;
  mensen.forEach((o, i) => ov.stelAan(o, plekken[i % plekken.length], true));
  // Lichamen rondom (een zombie sterft niet midden in een gebouw of berg), en gebouwen en muren om te herstellen.
  const rooster = s.muurloop.rooster;
  rooster.bij();
  const v = s.vuur;
  for (let i = 0; i < 24; i++) {
    const h = (i / 24) * Math.PI * 2;
    const x = v.x + Math.cos(h) * (260 + (i % 4) * 90);
    const y = v.y + Math.sin(h) * (260 + (i % 4) * 90);
    if (rooster.vakken[Math.floor(y / rooster.cel) * rooster.breed + Math.floor(x / rooster.cel)] === 0) s.lichamen.leg(x, y, 0, 'loper', 3, 1, 1);
  }
  const lichamen = s.lichamen.lijst.filter((l: Ding) => !l.doorzocht).length;
  s.bouw.lijst.forEach((b: Ding, i: number) => {
    if (b.af && i % 3 === 0) b.leven = Math.max(1, b.leven * 0.5);
  });
  // Meekijken: wie geeft zijn werk op, en had hij er kunnen komen?
  const onterecht: string[] = [];
  const geefOp = ov.taken.geefOp.bind(ov.taken);
  ov.taken.geefOp = (o: Ding) => {
    if (rooster.zoek(o, o.doel)) onterecht.push(`${o.werk?.soort} van ${plek(o)} naar ${plek(o.doel)}`);
    geefOp(o);
  };
  const plek = (p: Ding) => `(${Math.round(p.x - v.x)}, ${Math.round(p.y - v.y)})`;
  const uit: Uitkomst = { mensen: mensen.length, onterecht, loop: 0, stil: 0, langstStil: 0, wie: '', gebouwd: 0, doorzocht: 0 };
  const vorig = new Map<Ding, { x: number; y: number; stil: number }>();
  for (let sec = 0; sec < seconden && s.fase === 'dag'; sec++) {
    s.zombies.ruimOp();
    t.stap(60);
    for (const o of mensen) {
      const p = vorig.get(o);
      const loopt = o.stand === 'loopt' && !!o.werk;
      const stil = loopt && !!p && Math.hypot(o.x - p.x, o.y - p.y) < 12 ? p.stil + 1 : 0;
      if (loopt && p) uit.loop++;
      if (stil > 0) uit.stil++;
      if (stil > uit.langstStil) {
        uit.langstStil = stil;
        uit.wie = `${o.werk.soort} op ${plek(o)} naar ${plek(o.doel)}`;
      }
      vorig.set(o, { x: o.x, y: o.y, stil });
    }
  }
  uit.gebouwd = nieuw.reduce((som: number, b: Ding) => som + (b.hout ?? 0) + (b.lappen ?? 0), 0);
  uit.doorzocht = lichamen - s.lichamen.lijst.filter((l: Ding) => !l.doorzocht).length;
  return uit;
}
