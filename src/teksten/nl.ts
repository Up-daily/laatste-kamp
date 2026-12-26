// ALLE teksten die de speler ziet, in het Nederlands.
// Sinds 0.19.1 is er ook een Engelse versie (en.ts) met dezelfde namen; welke taal het spel gebruikt, staat in taal.ts.
// Een nieuwe tekst zet je in beide bestanden (de controle klaagt als hij in en.ts ontbreekt).

export const teksten = {
  naam: 'Laatste Kamp',
  titel: 'LAATSTE KAMP',
  ondertitel: 'Het vuur brandt nog.',
  laden: 'Het vuur wordt aangestoken…',
  draaiTelefoon: 'Houd je telefoon rechtop.',
  vuur: 'VUUR',
  nacht: (nummer: number) => `NACHT ${nummer}`,
  dag: (nummer: number) => `DAG ${nummer}`,
  /** De klok linksboven (sinds 0.44.0): "DAG 4 · 14:30". */
  klok: (naam: string, tijd: string) => `${naam} · ${tijd}`,
  avond: 'Avond: iedereen eet bij het vuur',
  startNacht: 'Start de nacht',
  // Sinds 0.40.0: wat de held draagt neerleggen waar hij staat.
  laatVallen: 'Laat vallen',
  pauze: 'Pauze',
  verder: 'Verder',
  /** De knop op het pauzebord (sinds 0.13.0). */
  geluidAan: 'Geluid: aan',
  geluidUit: 'Geluid: uit',
  muziekAan: 'Muziek: aan',
  muziekUit: 'Muziek: uit',
  /** Minder beelden per seconde en iets minder scherp (sinds 0.57.0): de telefoon blijft koeler. */
  batterijAan: 'Batterij sparen: aan',
  batterijUit: 'Batterij sparen: uit',
  /** De taalknop op het pauzebord (sinds 0.19.1): hij noemt de taal die nu aan staat. */
  taal: 'Taal: Nederlands',
  /** Het feedbackbordje (sinds 0.22.0), te openen vanaf het pauzebord. */
  /** Het startbord bij een opgeslagen spel (sinds 0.25.0). */
  start: {
    verder: 'Verder spelen',
    nieuw: 'Nieuw spel',
    zeker: 'Je huidige kamp gaat verloren',
    ja: 'Nieuw spel',
    terug: 'Terug',
    kapot: 'Kamp niet te laden',
    nieuweKaart: 'Nieuwe kaart: een nieuw kamp',
    gewist: 'Opgeslagen spel gewist',
  },
  /** "Wat is er nieuw" (sinds 0.24.2); de regels zelf staan in teksten/nieuws.ts. */
  nieuws: {
    kop: 'Wat is er nieuw',
    terug: 'Terug',
  },
  /** De tutorial (sinds 0.45.0, K22): korte uitleg op het juiste moment, hooguit twee of drie regels. */
  tutorial: {
    vuur: 'Zombies komen op je vuur af.\nHoud het vuur brandend.',
    lopen: 'Sleep je duim om te lopen.\nJe held schiet vanzelf.',
    looten: 'Doorzoek de lichamen:\nsta stil naast een lichaam.',
    hakken: 'Hakbijl gevonden!\nHak een boom en pak het hout op.',
    hakkenVakje: 'Hakbijl gevonden!\nTik op je wapen rechtsonder.',
    opslag: 'Bouw een opslag voor je hout:\ntik op Bouwen.',
    opslagHout: 'Breng hout naar de opslag\nom hem te bouwen.',
    vuurHout: 'Gooi hout in het vuur\nom het te herstellen.',
    proviand: 'Loop met eten langs de proviand.\nOm 18:00 eet iedereen daaruit.',
    kist: 'Tik op je held of de kist bij je tent:\ndaar rust je je uit met je spullen.',
    tent: 'Bouw een tent van lappen:\ndan kan er iemand bij je wonen.',
    aannemen: 'Er wacht iemand bij het vuur.\nSta er stil naast om aan te nemen.',
    hut: 'Bouw een houthakkershut:\ndan hakt een overlevende voor je.',
    houthakker: 'Je kunt maar 1 hakbijl dragen.\nTik op de hut, geef je bijl\nen kies een houthakker.',
    muur: 'Bouw een muur om je kamp:\ntik op Bouwen.',
    poort: 'Zet een poort in je muur,\ndan kun je erdoor.',
    fakkel: 'Zet fakkels neer:\nze geven licht in de nacht.',
    nacht: 'Ook in het donker kun je bouwen,\nen met een hamer herstellen.',
    klaar: 'Je bent op jezelf aangewezen.\nSucces!',
    knopAan: 'Tutorial: aan',
    knopUit: 'Tutorial: uit',
  },
  feedback: {
    knop: 'Feedback',
    kop: 'Feedback',
    intro: 'Laatste Kamp is nog in vroege ontwikkeling en verre van compleet. Je ideeën en opmerkingen zijn al heel welkom!',
    voorbeeld: 'Je idee of opmerking…',
    naam: 'Naam (niet verplicht)',
    bewaard: 'We bewaren: je bericht, je naam als je die invult, de versie, dag/nacht en het soort apparaat. Geen e-mail, geen locatie.',
    versturen: 'Versturen',
    terug: 'Terug',
    bedankt: 'Bedankt!',
    later: 'Geen verbinding.\nJe bericht wordt later verstuurd.',
    teVeel: 'Even wachten: je hebt al veel verstuurd.\nProbeer het later nog eens.',
  },
  pauzeKnop: 'II',
  testmodusAan: 'Testmodus aan',
  /** Op het pauzebord, bijvoorbeeld "v0.2.0 · 17 dec". */
  versie: (nummer: string, datum: string) => `v${nummer} · ${datum}`,
  nieuweVersie: {
    kop: 'Nieuwe versie beschikbaar',
    nuLaden: 'Nu laden',
    later: 'Later',
  },
  /** De held kan niet meer kogels dragen: de rest blijft in het lichaam. */
  kogelsVol: 'Vol: de rest blijft liggen',
  /** Eten (B3). */
  etenVol: 'Handen vol: de rest blijft liggen',
  /** Sinds 0.43.0: herstellen kan alleen met een hamer. */
  hamerNodig: 'Herstellen kan alleen met een hamer',
  /** Sinds 0.58.0: steen hakken kan alleen met een houweel. */
  houweelNodig: 'Steen hakken kan alleen met een houweel',
  etenGelegd: (aantal: number) => `+${aantal} eten in de proviand`,
  gegeten: 'Gegeten',
  nietGegeten: 'Honger: zwak tot je eet',
  hongerOver: 'Gegeten: weer sterk',
  /** Overlevenden (B7). */
  overlevenden: {
    verschenen: (aantal: number) => (aantal === 1 ? 'Iemand komt naar het vuur' : `${aantal} mensen komen naar het vuur`),
    // Sinds 0.47.0: er zit een commandeur bij.
    verschenenCommandeur: (aantal: number) => (aantal === 1 ? 'Een commandeur komt naar het vuur' : `${aantal} mensen komen naar het vuur, met een commandeur`),
    aangesloten: 'Sluit zich bij je aan',
    honger: (aantal: number) => (aantal === 1 ? 'Iemand heeft honger' : `${aantal} mensen hebben honger`),
    dood: 'Gestorven van de honger',
    gedood: 'Gevallen in de nacht',
    vertrokken: 'Geen slaapplek: vertrokken',
    gevlucht: 'Weggerend',
  },
  /** Wat je vond bij het looten, bijvoorbeeld "+3 kogels, +1 munt". */
  buit: (kogels: number, munten: number, eten = 0, lappen = 0, schroot = 0) => {
    const delen: string[] = [];
    if (eten > 0) delen.push(`+${eten} eten`);
    if (lappen > 0) delen.push(`+${lappen} ${lappen === 1 ? 'lap' : 'lappen'}`);
    if (kogels > 0) delen.push(`+${kogels} ${kogels === 1 ? 'kogel' : 'kogels'}`);
    if (munten > 0) delen.push(`+${munten} ${munten === 1 ? 'munt' : 'munten'}`);
    if (schroot > 0) delen.push(`+${schroot} schroot`);
    return delen.length > 0 ? delen.join(', ') : 'Niets gevonden';
  },
  /** Overdag onder het dagnummer: hoe lang het nog licht is. */
  nachtValt: (seconden: number) => `De nacht valt over ${Math.floor(seconden / 60)}:${String(seconden % 60).padStart(2, '0')}`,
  gedoofd: 'Het vuur is gedoofd.',
  opnieuw: 'Opnieuw',
  terugOver: (seconden: number) => `Terug over ${seconden}`,
  zonOp: {
    kop: 'De zon komt op',
    verslagen: (aantal: number) => `Zombies verslagen: ${aantal}`,
    gevlucht: (aantal: number) => `Zombies gevlucht: ${aantal}`,
    naarDag: 'Naar de dag',
  },
  wapens: {
    pistool: 'Pistool',
    mes: 'Mes',
    bijl: 'Hakbijl',
    /** Sinds 0.30.0: geen wapen, maar hij staat in dezelfde rij namen (vondst, kaart, verzamelmenu). */
    lantaarn: 'Lantaarn',
    /** Sinds 0.31.0: voor een wachter in de uitkijktoren. */
    radio: 'Radio',
    /** Sinds 0.41.0 (deel B): nieuwe voorwerpen. */
    sniper: 'Sniper',
    demper: 'Demper',
    hamer: 'Hamer',
    rugtas: 'Rugtas',
    schoenen: 'Hardloopschoenen',
    pantser: 'Bodyarmor',
    schep: 'Schep',
    houweel: 'Houweel',
  },
  /** De regels op een voorwerpkaart (sinds 0.30.0). */
  /** Het bord "Uitrusting" en de keuze bij een betere vondst (sinds 0.41.0). */
  uitrusting: {
    kop: 'Uitrusting',
    opslag: 'In kist en wapenkamer',
    leeg: 'Niets in de opslag',
    uitrusten: 'Uitrusten',
    naarOpslag: 'Naar de opslag',
    nu: 'Nu',
    sluiten: 'Sluiten',
    kleding: 'Kleding',
    schoenenKort: 'Schoenen',
  },
  kaart: {
    kracht: 'Kracht',
    snelheid: 'Snelheid',
    bereik: 'Bereik',
    licht: 'Licht',
    leven: 'Leven',
    plekken: 'Draagplekken',
    herstel: 'Herstel',
    nieuw: 'Nieuw!',
  },
  /** Het verzamelmenu op het pauzebord (sinds 0.30.0). */
  verzameling: {
    knop: 'Verzameling',
    kop: 'Verzameling',
    teller: (gevonden: number, totaal: number) => `${gevonden} / ${totaal}`,
    terug: 'Terug',
    /** Sinds 0.37.0: de rij met de kaarten van de zombiesoorten. */
    zombies: 'Zombies',
  },
  /** Aan het eind van de dag (sinds 0.30.0): wat de overlevenden vonden. */
  dagVondst: 'Dit is er vandaag gevonden',
  /** Bij zonsopgang na nacht 1. */
  bijlGevonden: 'Hakbijl gevonden!',
  /** Sinds 0.21.0: hij draagt er al een en er is geen wapenkamer; de bijl blijft in het lichaam. */
  bijlBlijft: 'Je draagt al een hakbijl',
  pistoolBlijft: 'Je draagt al een pistool',
  /** Sinds 0.31.0: een radio blijft liggen (geen wapenkamer, of die is vol). */
  radioBlijft: 'De radio blijft liggen: geen plek in een wapenkamer',
  /** De zeldzaamheid onder een gevonden voorwerp. */
  zeldzaamheid: {
    gewoon: 'Gewoon',
    ongewoon: 'Ongewoon',
    zeldzaam: 'Zeldzaam',
    episch: 'Episch',
    legendarisch: 'Legendarisch',
  },
  xp: (aantal: number) => `+${aantal} XP`,
  verbeterpunt: 'Level up!',
  /** Het bord "Held": verbeterpunten besteden. */
  held: {
    knop: (punten: number) => (punten > 0 ? `Held (${punten})` : 'Held'),
    kop: 'Held',
    punten: (aantal: number) => `Verbeterpunten: ${aantal}`,
    leven: (leven: number) => `Leven ${leven}`,
    snelheid: (procent: number) => `Snelheid +${procent}%`,
    dragen: (stammen: number) => `Dragen ${stammen}`,
    niveau: (niveau: number, max: number) => `${niveau}/${max}`,
    erbij: '+',
    eraf: '−',
    klaar: 'Klaar',
  },
  zombies: {
    loper: 'Loper',
    // Sinds 0.37.0 (deel E).
    renner: 'Renner',
    kolos: 'Kolos',
    baas: 'Baas',
  },
  /** De kaart van een zombiesoort in de verzameling (sinds 0.37.0): sterk en zwak, en hoe hij zich verhoudt tot een loper. */
  zombieKaart: {
    sterk: 'Sterk',
    zwak: 'Zwak',
    leven: 'Leven',
    snelheid: 'Snelheid',
    muren: 'Muurschade',
    punten: {
      loper: { sterk: 'komt met velen tegelijk', zwak: 'traag, en volgt elk licht' },
      renner: { sterk: 'snel: haalt je bijna in', zwak: 'weinig leven, zwak tegen muren' },
      kolos: { sterk: 'veel leven, slaat muren snel kapot', zwak: 'langzaam: schiet hem van ver af' },
      baas: { sterk: 'walst door muren, enorm veel leven', zwak: 'heel langzaam: houd afstand en schiet samen' },
    },
  },
  /** De bazenronde (sinds 0.37.0): de melding als de baas verschijnt. */
  baasKomt: 'Een enorme zombie komt eraan!',
  /** De eerste keer dat je een zombiesoort verslaat (sinds 0.37.0). */
  nieuweZombieKaart: (naam: string) => `Nieuwe kaart: ${naam}`,
  testLabel: 'TEST',
  /** Bouwen (K9 en K10). Prijzen handgeschreven op het bord. */
  bouwen: {
    knop: 'Bouwen',
    kop: 'Bouwen',
    tent: 'Tent',
    /** Sinds 0.33.0: de houten hut, en de keuzes "ombouwen" (een tent tot hut, een houten muur tot steen). */
    hut: 'Hut',
    maakHut: 'Maak een houten hut',
    maakSteen: 'Maak van steen',
    fakkelAan: 'Fakkel erop',
    fakkelUit: 'Fakkel eraf',
    tentHeld: 'Jij',
    opslag: 'Opslag',
    muur: 'Muur',
    proviandhut: 'Proviandhut',
    keuken: 'Keuken',
    lappen: (lappen: number) => `${lappen} lappen`,
    weghalen: 'Weghalen',
    sluiten: 'Sluiten',
    plaats: 'Plaats',
    terug: 'Terug',
    ongedaan: 'Ongedaan',
    klaar: 'Klaar',
    hout: (hout: number) => `${hout} hout`,
    /** Hout en lappen samen (sinds 0.19.0: een muur en een fakkel kosten allebei). */
    houtEnLappen: (hout: number, lappen: number) => `${hout} hout, ${lappen} ${lappen === 1 ? 'lap' : 'lappen'}`,
    /** De omroepmast (sinds 0.32.0): hout, schroot en een radio. */
    mastKosten: (hout: number, schroot: number) => `${hout} hout, ${schroot} schroot, 1 radio`,
    steenKosten: (steen: number, hout: number, lappen: number) => `${steen} steen, ${hout} hout, ${lappen} ${lappen === 1 ? 'lap' : 'lappen'}`,
    steenMuur: 'Stenen muur',
    // Sinds 0.38.0: de tabbladen van het bouwbord, en de prijs van een muur (per stuk).
    groepen: ['Wonen', 'Opslag en werk', 'Verdediging', 'Overig'],
    perStuk: (prijs: string) => `${prijs} per stuk`,
    fakkel: 'Fakkel',
    brug: 'Brug',
    // Sinds 0.29.0 (K17).
    muurtoren: 'Muurtoren',
    uitkijktoren: 'Uitkijktoren',
    omroepmast: 'Omroepmast',
    // Sinds 0.48.0 (deel H).
    radiostation: 'Radiostation',
    afbreken: 'Afbreken?',
    afbrekenJa: 'Afbreken',
    afbrekenNee: 'Nee',
    tekeningVraag: 'Tekening plaatsen?',
    tekeningPlaatsen: 'Plaatsen',
    tekeningWeggooien: 'Weggooien',
    opslagInhoud: (hout: number, max: number) => `${hout}/${max}`,
    wapenkamerInhoud: (kogels: number) => `${kogels}`,
    wapenkamer: 'Wapenkamer',
    poort: 'Poort',
    houthakkershut: 'Houthakkershut',
    werkplaats: 'Werkplaats',
    barak: 'Barak',
    verzamelpost: 'Verzamelpost',
    // Sinds 0.49.0 (deel I): de steengroeve, de stenen toren, wegen en je eigen woning.
    steengroeve: 'Steengroeve',
    stenenToren: 'Stenen toren',
    straat: 'Weg',
    woning: 'Eigen woning',
    woningVerbeteren: 'Woning verbeteren',
    woningNiveaus: ['Alleen het vuur', 'Bankje', 'Tent', 'Houten hut', 'Groot huis'],
    woningNu: (naam: string) => `Nu: ${naam}`,
    woningVolgende: (naam: string) => `Volgende: ${naam}`,
    woningVerbeter: 'Verbeteren',
    woningHoogste: 'Hoogste niveau',
    woningBezig: 'Wordt verbeterd',
    steen: (steen: number) => `${steen} steen`,
    /** Hout, lappen en steen samen (alleen wat erbij hoort). */
    prijs: (hout: number, lappen: number, steen: number) =>
      [hout > 0 ? `${hout} hout` : '', lappen > 0 ? `${lappen} ${lappen === 1 ? 'lap' : 'lappen'}` : '', steen > 0 ? `${steen} steen` : ''].filter(Boolean).join(', '),
    steengroeveHier: 'Zet de steengroeve bij rotsen',
    woningHier: 'Zet je woning naast het vuur',
    woningNietWeg: 'Je eigen woning kun je niet weghalen',
    stenenTorenTik: 'Tik op een houten muurtoren',
    // Sinds 0.50.0 (extra deel B): grachten en tunnels.
    gracht: 'Gracht',
    tunnel: 'Tunnel',
    alleenTijd: 'Alleen tijd',
    grachtHier: 'Een bouwer met een schep graaft hem uit\nRaakt hij water, dan wordt het een kanaal',
    tunnelHier: 'Trek een rechte lijn door een smalle berg\nEen bouwer met een schep graaft hem uit',
    // Sinds 0.51.0 (extra deel C): de munitiekist en de fakkel in een boom.
    munitiekist: 'Munitiekist',
    munitiekistHier: 'Zet hem bij een muur of toren',
    munitiekistInhoud: (kogels: number, max: number) => `Munitiekist: ${kogels} van ${max} kogels`,
    fakkelHier: 'Zet hem op de grond of in een boom',
    // Sinds 0.53.0 (deel J): de val.
    val: 'Val',
    valHier: 'Een bouwer met een schep graaft hem uit\nDomme zombies lopen erin',
    valInhoud: (zombies: number, max: number) => `Val: ${zombies} van ${max} zombies`,
    // Sinds 0.54.0 (deel A): zombies sloegen een gebouw kapot.
    kapotgeslagen: (naam: string) => `Kapotgeslagen: ${naam}`,
  },
  /** Taken (sinds 0.21.0): het aanstel-bord van een taakgebouw. Kort, zonder uitleg. */
  /** Het wapenkamerbord (sinds 0.23.0). */
  /** De omroepmast (sinds 0.32.0): de knop op zijn bord, en de melding als de sirene gaat. */
  omroep: {
    alarm: 'Alarm',
    melding: 'Alarm! Iedereen vecht mee',
  },
  /** Je eigen woning (sinds 0.49.0, deel I): een niveau hoger. */
  kamp: {
    gegroeid: 'Je kamp is gegroeid!\nJe mag verder bouwen.',
  },
  // Sinds 0.48.0 (deel H): het radiostation en de handelaar.
  radiostation: {
    tik: 'Radiostation: er komen vaker mensen naar je vuur',
  },
  handelaar: {
    komt: 'Er komt een handelaar langs',
    bordje: 'Handel volgt later',
  },
  /** Het bord van een opslag (sinds 0.58.0). */
  opslagBord: {
    pak: (soort: 'hout' | 'steen' | 'lappen' | 'schroot') => `Pak ${soort}`,
    vol: (soort: 'hout' | 'steen' | 'lappen' | 'schroot') => `De opslag is vol met ${soort}`,
    loopErheen: 'Loop naar de opslag',
  },
  wapenkamerBord: {
    bijJe: 'bij je',
    inWapenkamer: 'in de wapenkamer',
    loopErheen: 'Loop naar de wapenkamer',
  },
  taken: {
    vrij: 'vrij',
    weg: 'Weg',
    naSlapen: 'na het slapen',
    /** Sinds 0.43.0: wat een bouwer doet (werkplaats) en wat een looter zoekt (verzamelpost). */
    bouwModi: { repareren: 'Repareren', bouwen: 'Bouwen', beide: 'Beide' },
    lootModi: { zombies: 'Zombies', bessen: 'Bessen', beide: 'Beide' },
    geefBijl: 'Geef je hakbijl',
    loopNaarHut: 'Loop naar de hut',
    geefHouweel: 'Geef je houweel',
    loopNaarGroeve: 'Loop naar de steengroeve',
    geefRadio: 'Geef je radio',
    loopNaarToren: 'Loop naar de toren',
    bijlen: (n: number) => `hakbijlen: ${n}`,
    geenWapen: 'geen wapen',
    sluiten: 'Sluiten',
    geenTaak: 'geen taak',
    naam: 'Naam',
    // Sinds 0.35.0: verkenners (aan te stellen bij de verzamelpost).
    verkenners: 'Verkenners',
    verkenner: (kant: string) => `Verkenner ${kant}`,
    terug: 'Terug',
    // Sinds 0.36.0: de commandeur (zijn bord via de barak; sinds 0.47.0 komt hij zelf naar het vuur).
    commandeur: 'Commandeur',
  },
  /** Verkenners (sinds 0.35.0): hun melding overdag. */
  verkenner: {
    melding: (kant: string, uit: string) => `Verkenner ${kant}:\neen grote groep komt vannacht uit ${uit}`,
  },
  /** De commandeur (sinds 0.36.0): zijn specialiteit en de instructies voor alle bewakers op zijn bord. */
  commandeur: {
    specialiteit: { leiding: 'Leiding', training: 'Training', zuinig: 'Zuinig' },
    effect: { leiding: 'bewakers sneller op hun plek', training: 'bewakers doen meer schade', zuinig: 'iedereen minder honger' },
    doel: 'Eerst op',
    doelen: { dichtst: 'Dichtstbij', snelst: 'Snelste', sterkst: 'Sterkste', zwakst: 'Minste leven' },
    afwijken: 'Afwijken',
    afstanden: { klein: 'Klein', midden: 'Midden', groot: 'Groot' },
    kogels: 'Kogels halen',
    kogelGrens: (procent: number) => (procent <= 0 ? 'als ze op zijn' : `onder ${procent}%`),
    // Sinds 0.47.0 (deel G): er mogen er meer zijn, en hij werkt alleen met een radio.
    geen: 'nog geen commandeur',
    geenRadio: 'geen radio',
    aanstellen: 'Aanstellen',
    geleid: (aantal: number, van: number) => `Geleid: ${aantal} van ${van} bewakers`,
  },
  /** Namen van overlevenden (sinds 0.21.0), om ze op het aanstel-bord uit elkaar te houden. */
  namen: ['Ada', 'Bram', 'Cor', 'Dina', 'Eef', 'Frits', 'Gijs', 'Hanna', 'Ivo', 'Joke', 'Kees', 'Lot', 'Mats', 'Noor', 'Otto', 'Pien', 'Rik', 'Sem', 'Tess', 'Wim'],
  /** Haalbaarheidstest (0.10.1): de losse testopstelling. */
  haalbaarheid: {
    licht: 'Licht',
    middel: 'Middel',
    zwaar: 'Zwaar',
    zoom: (keer: number) => `Zoom ${keer}`,
    terug: 'Terug naar het spel',
    opnieuw: 'Opnieuw',
    kop: 'Samenvatting',
    meter: (m: { bps: number; ms: number; p99: number; z: number; o: number; r: number; t: number }) =>
      `${Math.round(m.bps)} b/s   ${m.ms.toFixed(1)} ms (99%: ${m.p99.toFixed(1)})\nzombies ${m.z.toFixed(2)}  overlevenden ${m.o.toFixed(2)}\nroutekaart ${m.r.toFixed(2)}  tekenen ${m.t.toFixed(2)} ms`,
    aantallen: (stand: string, zombies: number, overlevenden: number, muren: number, seconden: number) =>
      `${stand}, ${seconden} s\n${zombies} zombies, ${overlevenden} overlevenden, ${muren} muren heel`,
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
        `Stand: ${s.stand} (zoom ${s.zoom})`,
        `${s.zombies} zombies, ${s.overlevenden} overlevenden, ${s.muren} muren`,
        `Beelden per seconde: ${s.bps.toFixed(1)} (laagste seconde ${s.bpsLaagst})`,
        `Rekentijd per beeld: ${s.ms.toFixed(2)} ms`,
        `99% van de beelden onder: ${s.p99.toFixed(1)} ms`,
        `Hoogste: ${s.hoogste.toFixed(1)} ms (${s.hoogsteNa < 1 ? 'bij de start' : `na ${Math.floor(s.hoogsteNa)} s`})`,
        `Opzetten (telt niet mee): ${s.opzetMs.toFixed(0)} ms`,
        `Zombies: ${s.z.toFixed(2)} ms`,
        `Overlevenden: ${s.o.toFixed(2)} ms`,
        `Routekaart: ${s.r.toFixed(2)} ms`,
        `  (${s.routes} keer opnieuw, ${s.routeMs.toFixed(1)} ms per keer)`,
        `Tekenen: ${s.t.toFixed(2)} ms`,
      ].join('\n'),
  },
  /** Testmodus: de snelheidsmeter. ms = rekentijd per beeld (gemiddeld, hoogste); mb = geheugen van de plaatjes. */
  meter: (beelden: number, ms: string, hoogste: string, mb: number) => `${beelden} b/s  ${ms} ms (max ${hoogste})\nplaatjes ${mb} MB`,
  /** Meetblok op het pauzebord (alleen testmodus), voor het onderzoek naar de wazige bovenkant. */
  meten: {
    kop: 'METINGEN (testmodus)',
    scherpte: (ruw: string, spel: string) => `devicePixelRatio ${ruw} · spel gebruikt ${spel}`,
    venster: (venster: string, scherm: string) => `venster ${venster} · scherm ${scherm}`,
    zichtbaar: (maat: string, zoom: string, boven: string) => `zichtbaar ${maat} · zoom ${zoom} · boven ${boven}`,
    vak: (maat: string, boven: string) => `vak #spel ${maat} · boven ${boven}`,
    canvas: (echt: string, getoond: string, boven: string) => `canvas ${echt} px · getoond ${getoond} · boven ${boven}`,
    app: (iphone: boolean, modus: string) => `als app: ${iphone ? 'ja' : 'nee'} · weergave ${modus}`,
    veilig: (boven: string, onder: string, b: number, o: number) => `veilig boven ${boven} · onder ${onder} (spel ${b}/${o})`,
    hud: (zoom: string, rond: boolean, tekst: string, renderer: string) => `HUD zoom ${zoom} · hele pixels ${rond ? 'ja' : 'nee'} · tekst ${tekst}x · ${renderer}`,
  },
  testmenu: {
    kop: 'TESTMENU',
    tijdSnel: (keer: number) => `Tijd x${keer}`,
    tijdGewoon: 'Tijd x1',
    zombiesErbij: (aantal: number) => `${aantal} zombies erbij`,
    vuurBijnaOp: 'Vuur bijna op',
    heldBijnaDood: 'Held bijna dood',
    zombieSchadeUit: 'Zombie-schade uit',
    zombieSchadeAan: 'Zombie-schade aan',
    pijltjesAlle: 'Pijltjes: alle zombies',
    pijltjesGemeld: 'Pijltjes: alleen gemeld',
    nachtKlaar: 'Nacht klaar',
    springNaarNacht: (nummer: number) => `Spring naar nacht ${nummer}`,
    /** B7: meteen de ochtend van die dag, met een tent (de overlevenden staan er meteen). */
    springNaarDag: (nummer: number) => `Spring naar dag ${nummer}`,
    muntenErbij: (aantal: number) => `+${aantal} munten`,
    kogelsErbij: (aantal: number) => `+${aantal} kogels`,
    lichamen: (aantal: number) => `${aantal} lichamen neerleggen`,
    xpErbij: (aantal: number) => `+${aantal} XP`,
    bomenSnelGroeien: 'Bomen sneller laten groeien',
    bomenGewoonGroeien: 'Bomen gewoon laten groeien',
    zwareTest: (aantal: number) => `Zware test (${aantal})`,
    houtErbij: (aantal: number) => `+${aantal} hout`,
    geefBijl: 'Geef de hakbijl',
    geefPistool: 'Geef pistool',
    bouwTaakgebouwen: 'Bouw taakgebouwen',
    bouwTorens: 'Bouw torens',
    geefLantaarn: 'Geef lantaarn',
    geefRadio: 'Geef radio',
    geefVoorwerpen: 'Van elk voorwerp één',
    rijkLichaam: 'Lichaam vol buit naast je',
    hamer: (kleur: string) => `Hamer: ${kleur}`,
    houweel: (kleur: string) => `Houweel: ${kleur}`,
    geenHamer: 'geen',
    struikenVol: 'Alle struiken vol',
    keukenErbij: 'Keuken erbij',
    naarAvond: 'Naar 18:00',
    startTutorial: 'Start tutorial',
    tutorialVolgende: 'Tutorial: volgende',
    naarStruik: 'Naar een struik',
    allesBeschadigen: 'Alles beschadigen',
    opslagWissen: 'Opgeslagen spel wissen',
    naarRivier: 'Spring naar de rivier',
    naarVerPlek: 'Spring ver weg (grote kaart)',
    steenErbij: (aantal: number) => `Geef ${aantal} steen`,
    schrootErbij: (aantal: number) => `Geef ${aantal} schroot`,
    bouwMast: 'Bouw omroepmast',
    bouwRadiostation: 'Bouw radiostation',
    // Sinds 0.49.0 (deel I).
    torensSteen: 'Torens van steen',
    bouwSteengroeve: 'Bouw steengroeve',
    kampNiveau: 'Kamp een niveau hoger',
    bouwWeg: 'Bouw een weg',
    // Sinds 0.50.0 (extra deel B): graven met de schep.
    geefSchep: 'Geef schep',
    bouwGracht: 'Bouw gracht',
    bouwKanaal: 'Bouw kanaal',
    bouwTunnel: 'Bouw tunnel',
    geenWater: 'Geen water in de buurt',
    geenTunnel: 'Geen plek voor een tunnel',
    // Sinds 0.51.0 (extra deel C).
    munitiekisten: 'Munitiekisten',
    boomFakkels: 'Fakkels in bomen',
    geenBomen: 'Geen bomen in de buurt',
    // Sinds 0.53.0 (deel J).
    bouwVallen: 'Bouw vallen',
    vallenVol: 'Vallen vol',
    haalbaarheid: 'Haalbaarheidstest',
    etenErbij: (aantal: number) => `+${aantal} eten`,
    lappenErbij: (aantal: number) => `+${aantal} lappen`,
    etenWeg: 'Eten weg',
    alleGloeden: 'Toon alle gloeden',
    directHakken: 'Direct hakken',
    directBouwen: 'Direct bouwen',
    gewoonBouwen: 'Gewoon bouwen',
    gewoonHakken: 'Gewoon hakken',
    verschijnplekken: 'Toon verschijnplekken',
    ommuring: 'Ommuring rond het vuur',
    fakkelsErbij: (aantal: number) => `+${aantal} fakkels`,
    overlevendenErbij: '+2 overlevenden',
    geenPlek: 'Geen plek meer',
    alleenOverdag: 'Alleen overdag',
    // Sinds 0.38.0: de tabbladen (de tweede bladzijde van 0.34.0 is weg).
    groepen: ['Tijd', 'Spullen', 'Kamp', 'Mensen', 'Zombies', 'Overig'],
    afleiding: 'Stuur een afleiding',
    toonNachtplan: 'Toon nachtplan',
    /** Het plan van de nachtplanner (alleen in het testmenu: in het spel wordt niets uitgelegd). */
    nachtplan: (nacht: number, kant: string, groep: number) => `Nacht ${nacht}: vooral uit ${kant}, groep van ${groep}`,
    nachtplanAfleiding: (aantal: number, kant: string) => `Afleiding: ${aantal} sluipers uit ${kant}`,
    // Sinds 0.35.0 (deel C).
    maakVerkenners: 'Maak verkenners',
    meldVerkenners: 'Verkenners melden',
    geenGroep: 'Geen grote groep gezien',
    stuurCommandeur: 'Stuur een commandeur',
    stuurHandelaar: 'Stuur een handelaar',
    // Sinds 0.37.0 (deel E).
    stuurRenner: 'Stuur een renner',
    stuurKolos: 'Stuur een kolos',
    stuurBaas: 'Stuur de baas',
    testmodusUit: 'Testmodus uit',
    sluiten: 'Sluiten',
  },
  /** De kanten van het kamp (sinds 0.34.0): kort (noord) en met "uit" ervoor (uit het noorden). */
  kanten: {
    kort: ['noord', 'oost', 'zuid', 'west'],
    uit: ['het noorden', 'het oosten', 'het zuiden', 'het westen'],
    /** Met een hoofdletter (sinds 0.35.0, op het bord Verkenners). */
    naam: ['Noord', 'Oost', 'Zuid', 'West'],
  },
} as const;
