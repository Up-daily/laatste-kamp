// ALL texts the player sees, in English (since 0.19.1). Same names as nl.ts; the language is chosen on the pause board.
import type { Teksten } from './soort';

export const teksten: Teksten = {
  naam: 'Last Camp',
  titel: 'LAST CAMP',
  ondertitel: 'The fire still burns.',
  laden: 'Lighting the fire…',
  draaiTelefoon: 'Hold your phone upright.',
  vuur: 'FIRE',
  nacht: (nummer: number) => `NIGHT ${nummer}`,
  dag: (nummer: number) => `DAY ${nummer}`,
  startNacht: 'Start the night',
  pauze: 'Paused',
  verder: 'Resume',
  geluidAan: 'Sound: on',
  geluidUit: 'Sound: off',
  muziekAan: 'Music: on',
  muziekUit: 'Music: off',
  taal: 'Language: English',
  pauzeKnop: 'II',
  testmodusAan: 'Test mode on',
  versie: (nummer: string, datum: string) => `v${nummer} · ${datum}`,
  nieuweVersie: {
    kop: 'New version available',
    nuLaden: 'Load now',
    later: 'Later',
  },
  kogelsVol: 'Full: the rest stays behind',
  etenVol: 'Hands full: the rest stays behind',
  etenGelegd: (aantal: number) => `+${aantal} food in the pantry`,
  gegeten: 'Ate',
  nietGegeten: 'Hungry: weak until you eat',
  hongerOver: 'Ate: strong again',
  overlevenden: {
    verschenen: (aantal: number) => (aantal === 1 ? 'Someone is coming to the fire' : `${aantal} people are coming to the fire`),
    aangesloten: 'Joins you',
    honger: (aantal: number) => (aantal === 1 ? 'Someone is hungry' : `${aantal} people are hungry`),
    dood: 'Starved to death',
    gedood: 'Fell in the night',
    vertrokken: 'No place to sleep: left',
    gevlucht: 'Ran away',
  },
  buit: (kogels: number, munten: number, eten = 0, lappen = 0) => {
    const delen: string[] = [];
    if (eten > 0) delen.push(`+${eten} food`);
    if (lappen > 0) delen.push(`+${lappen} ${lappen === 1 ? 'rag' : 'rags'}`);
    if (kogels > 0) delen.push(`+${kogels} ${kogels === 1 ? 'bullet' : 'bullets'}`);
    if (munten > 0) delen.push(`+${munten} ${munten === 1 ? 'coin' : 'coins'}`);
    return delen.length > 0 ? delen.join(', ') : 'Nothing found';
  },
  nachtValt: (seconden: number) => `Night falls in ${Math.floor(seconden / 60)}:${String(seconden % 60).padStart(2, '0')}`,
  gedoofd: 'The fire has gone out.',
  opnieuw: 'Try again',
  terugOver: (seconden: number) => `Back in ${seconden}`,
  zonOp: {
    kop: 'The sun rises',
    verslagen: (aantal: number) => `Zombies killed: ${aantal}`,
    gevlucht: (aantal: number) => `Zombies fled: ${aantal}`,
    naarDag: 'Into the day',
  },
  wapens: {
    pistool: 'Pistol',
    mes: 'Knife',
    bijl: 'Hatchet',
  },
  bijlGevonden: 'Hatchet found!',
  bijlBlijft: 'You already carry a hatchet',
  pistoolBlijft: 'You already carry a pistol',
  zeldzaamheid: {
    gewoon: 'Common',
    ongewoon: 'Uncommon',
    zeldzaam: 'Rare',
    episch: 'Epic',
    legendarisch: 'Legendary',
  },
  xp: (aantal: number) => `+${aantal} XP`,
  verbeterpunt: 'Level up!',
  held: {
    knop: (punten: number) => (punten > 0 ? `Hero (${punten})` : 'Hero'),
    kop: 'Hero',
    punten: (aantal: number) => `Upgrade points: ${aantal}`,
    leven: (leven: number) => `Health ${leven}`,
    snelheid: (procent: number) => `Speed +${procent}%`,
    dragen: (stammen: number) => `Carry ${stammen}`,
    niveau: (niveau: number, max: number) => `${niveau}/${max}`,
    erbij: '+',
    eraf: '−',
    klaar: 'Done',
  },
  zombies: {
    loper: 'Walker',
  },
  testLabel: 'TEST',
  bouwen: {
    knop: 'Build',
    kop: 'Build',
    tent: 'Tent',
    opslag: 'Woodpile',
    muur: 'Wall',
    proviandhut: 'Pantry hut',
    lappen: (lappen: number) => `${lappen} rags`,
    weghalen: 'Remove',
    sluiten: 'Close',
    plaats: 'Place',
    terug: 'Back',
    ongedaan: 'Undo',
    klaar: 'Done',
    hout: (hout: number) => `${hout} wood`,
    houtEnLappen: (hout: number, lappen: number) => `${hout} wood, ${lappen} ${lappen === 1 ? 'rag' : 'rags'}`,
    fakkel: 'Torch',
    afbreken: 'Tear down?',
    afbrekenJa: 'Tear down',
    afbrekenNee: 'No',
    tekeningVraag: 'Place the plan?',
    tekeningPlaatsen: 'Place',
    tekeningWeggooien: 'Discard',
    opslagInhoud: (hout: number, max: number) => `${hout}/${max}`,
    wapenkamerInhoud: (kogels: number) => `${kogels}`,
    wapenkamer: 'Armory',
    poort: 'Gate',
    houthakkershut: 'Woodcutter hut',
    werkplaats: 'Workshop',
    barak: 'Barracks',
    verzamelpost: 'Salvage post',
  },
  taken: {
    vrij: 'free',
    weg: 'Off',
    naSlapen: 'after sleep',
    geefBijl: 'Hand over hatchet',
    bijlen: (n: number) => `axes: ${n}`,
    geenWapen: 'no weapon',
    sluiten: 'Close',
  },
  namen: ['Ada', 'Bram', 'Cor', 'Dina', 'Eef', 'Frits', 'Gijs', 'Hanna', 'Ivo', 'Joke', 'Kees', 'Lot', 'Mats', 'Noor', 'Otto', 'Pien', 'Rik', 'Sem', 'Tess', 'Wim'],
  haalbaarheid: {
    licht: 'Light',
    middel: 'Medium',
    zwaar: 'Heavy',
    zoom: (keer: number) => `Zoom ${keer}`,
    terug: 'Back to the game',
    opnieuw: 'Again',
    kop: 'Summary',
    meter: (m: { bps: number; ms: number; p99: number; z: number; o: number; r: number; t: number }) =>
      `${Math.round(m.bps)} fps   ${m.ms.toFixed(1)} ms (99%: ${m.p99.toFixed(1)})\nzombies ${m.z.toFixed(2)}  survivors ${m.o.toFixed(2)}\nroute map ${m.r.toFixed(2)}  drawing ${m.t.toFixed(2)} ms`,
    aantallen: (stand: string, zombies: number, overlevenden: number, muren: number, seconden: number) =>
      `${stand}, ${seconden} s\n${zombies} zombies, ${overlevenden} survivors, ${muren} walls intact`,
    samenvatting: (s: {
      stand: string;
      zombies: number;
      overlevenden: number;
      muren: number;
      bps: number;
      bpsLaagst: number;
      ms: number;
      p99: number;
      hoogste: number;
      hoogsteNa: number;
      opzetMs: number;
      z: number;
      o: number;
      r: number;
      t: number;
      routes: number;
      routeMs: number;
      zoom: number;
    }) =>
      [
        `Setting: ${s.stand} (zoom ${s.zoom})`,
        `${s.zombies} zombies, ${s.overlevenden} survivors, ${s.muren} walls`,
        `Frames per second: ${s.bps.toFixed(1)} (lowest second ${s.bpsLaagst})`,
        `Work per frame: ${s.ms.toFixed(2)} ms`,
        `99% of frames under: ${s.p99.toFixed(1)} ms`,
        `Highest: ${s.hoogste.toFixed(1)} ms (${s.hoogsteNa < 1 ? 'at the start' : `after ${Math.floor(s.hoogsteNa)} s`})`,
        `Setup (not counted): ${s.opzetMs.toFixed(0)} ms`,
        `Zombies: ${s.z.toFixed(2)} ms`,
        `Survivors: ${s.o.toFixed(2)} ms`,
        `Route map: ${s.r.toFixed(2)} ms`,
        `  (${s.routes} times rebuilt, ${s.routeMs.toFixed(1)} ms each)`,
        `Drawing: ${s.t.toFixed(2)} ms`,
      ].join('\n'),
  },
  meter: (beelden: number, ms: string, hoogste: string) => `${beelden} fps  ${ms} ms (max ${hoogste})`,
  meten: {
    kop: 'MEASUREMENTS (test mode)',
    scherpte: (ruw: string, spel: string) => `devicePixelRatio ${ruw} · game uses ${spel}`,
    venster: (venster: string, scherm: string) => `window ${venster} · screen ${scherm}`,
    zichtbaar: (maat: string, zoom: string, boven: string) => `visible ${maat} · zoom ${zoom} · top ${boven}`,
    vak: (maat: string, boven: string) => `box #spel ${maat} · top ${boven}`,
    canvas: (echt: string, getoond: string, boven: string) => `canvas ${echt} px · shown ${getoond} · top ${boven}`,
    app: (iphone: boolean, modus: string) => `as app: ${iphone ? 'yes' : 'no'} · display ${modus}`,
    veilig: (boven: string, onder: string, b: number, o: number) => `safe top ${boven} · bottom ${onder} (game ${b}/${o})`,
    hud: (zoom: string, rond: boolean, tekst: string, renderer: string) => `HUD zoom ${zoom} · whole pixels ${rond ? 'yes' : 'no'} · text ${tekst}x · ${renderer}`,
  },
  testmenu: {
    kop: 'TEST MENU',
    tijdSnel: (keer: number) => `Time x${keer}`,
    tijdGewoon: 'Time x1',
    zombiesErbij: (aantal: number) => `${aantal} more zombies`,
    vuurBijnaOp: 'Fire almost out',
    heldBijnaDood: 'Hero almost dead',
    zombieSchadeUit: 'Zombie damage off',
    zombieSchadeAan: 'Zombie damage on',
    nachtKlaar: 'End the night',
    springNaarNacht: (nummer: number) => `Jump to night ${nummer}`,
    springNaarDag: (nummer: number) => `Jump to day ${nummer}`,
    muntenErbij: (aantal: number) => `+${aantal} coins`,
    kogelsErbij: (aantal: number) => `+${aantal} bullets`,
    lichamen: (aantal: number) => `Drop ${aantal} bodies`,
    xpErbij: (aantal: number) => `+${aantal} XP`,
    bomenSnelGroeien: 'Trees grow faster',
    bomenGewoonGroeien: 'Trees grow normally',
    zwareTest: (aantal: number) => `Heavy test (${aantal})`,
    houtErbij: (aantal: number) => `+${aantal} wood`,
    geefBijl: 'Give the hatchet',
    geefPistool: 'Give pistol',
    bouwTaakgebouwen: 'Build job buildings',
    haalbaarheid: 'Feasibility test',
    etenErbij: (aantal: number) => `+${aantal} food`,
    lappenErbij: (aantal: number) => `+${aantal} rags`,
    etenWeg: 'Remove all food',
    alleGloeden: 'Show all glows',
    directHakken: 'Instant chopping',
    directBouwen: 'Instant building',
    gewoonBouwen: 'Normal building',
    gewoonHakken: 'Normal chopping',
    verschijnplekken: 'Show spawn points',
    ommuring: 'Wall around the fire',
    fakkelsErbij: (aantal: number) => `+${aantal} torches`,
    overlevendenErbij: '+2 survivors',
    geenPlek: 'No room left',
    alleenOverdag: 'Daytime only',
    testmodusUit: 'Test mode off',
    sluiten: 'Close',
  },
};
