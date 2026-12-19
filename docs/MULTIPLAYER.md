# Multiplayer: plan (nog niet bouwen)

Opgesteld bij versie 0.23.1 (19 december 2026). Alleen een plan: er is niets aan het spel veranderd.

**Doel:** 2 tot 4 spelers, ieder op een eigen telefoon, beheren live samen hetzelfde kamp. Ze hakken, bouwen en
looten samen, en verdedigen 's nachts samen. Dat bouwen we pas als het spel voor één speler goed staat. Wat we nu al
anders kunnen doen, staat in deel 5b.

---

## 1. De opzet: wie is de baas?

### Advies: één Durable Object per kamp is de baas

Cloudflare heeft **Durable Objects**: een klein stukje servercode met eigen geheugen en eigen opslag (SQLite).
Elk kamp krijgt er één. Alle telefoons van dat kamp verbinden ermee via een **WebSocket**, een lijn die open blijft
zodat berichten heen en weer kunnen zonder steeds opnieuw te bellen. Het past bij wat we al hebben: het spel draait
al als Cloudflare Worker (sinds 0.22.0 met een stukje servercode voor feedback).

- **De server rekent:** de spelregels draaien in het Durable Object, bijvoorbeeld 20 keer per seconde. Dat zijn
  zombies, schade, buit, bouwen, overlevenden, honger en dag en nacht.
- **De telefoons tekenen en sturen:** ze sturen alleen wat de speler doet ("ik loop naar links", "plaats deze muur",
  "geef mijn bijl aan de hut"). Ze krijgen ongeveer 10 keer per seconde terug hoe het kamp erbij staat, en tekenen dat.
- **Je eigen held beweegt meteen:** je telefoon rekent alvast zelf uit waar je held heen loopt, zodat besturen niet
  traag voelt. De server corrigeert stilletjes als het afwijkt (zie deel 6).

### Waarom de server, en niet één telefoon?

| | Server is de baas (advies) | Eén telefoon is de baas |
|---|---|---|
| Eigenaar gaat offline | De rest speelt gewoon door | Het spel stopt, of moet lastig "verhuizen" naar een andere telefoon |
| Batterij en warmte | Alle telefoons doen even weinig | De baas-telefoon rekent alles en zendt veel: wordt warm, batterij snel leeg |
| Kamp bewaren | Vanzelf op de server | Alleen op die ene telefoon |
| iPhone op de achtergrond | Geen probleem | iOS legt het spel stil: de rest staat ook stil |
| Werk aan de code | Groot: de spelregels moeten los van Phaser (zie deel 5) | Kleiner: Phaser blijft op de baas-telefoon draaien |
| Kosten | Klein bedrag bij Cloudflare (deel 7) | Bijna niets |

De ombouw is bij "server is de baas" groter. Toch is dat de enige opzet die past bij jouw eisen: zuinig voor de
telefoon, doorspelen als iemand weg is, en een kamp dat bewaard blijft. De extra ombouw (spelregels los van het
tekenen) maakt het spel bovendien beter testbaar en maakt opslaan voor één speler mogelijk.

### Afgeraden opzetten

- **Rechtstreeks tussen telefoons (WebRTC, "peer-to-peer"):** dit werkt op 4G vaak niet zonder extra server, en de
  baas-telefoon is weer de zwakke plek.
- **"Lockstep":** iedereen rekent alles zelf uit en je stuurt alleen de knoppen. Dat werkt alleen als elke telefoon
  tot op de laatste komma hetzelfde uitrekent. In de browser, met ons toeval en onze wisselende rekenstap, gaat dat mis,
  en één haperende 4G-telefoon laat dan iedereen haperen.

---

## 2. Hoe je meedoet

1. Op het beginscherm komt "Samen spelen", met "Kamp maken" of "Meedoen".
2. **Kamp maken:** je krijgt een korte code van 5 tekens, zonder tekens die op elkaar lijken (geen 0/O of 1/I/L),
   bijvoorbeeld `K7M4Q`. Een deelknop zet een link klaar voor WhatsApp: `.../?kamp=K7M4Q`.
3. **Meedoen:** open de link, of typ de code. Je vult een naam in (zoals het naamveld bij de feedback) en je held
   verschijnt bij het vuur. Er kunnen er hooguit 4 meedoen.
4. **Geen account:** elke telefoon maakt één keer een willekeurige sleutel en bewaart die op het toestel (zoals de
   toestelcode bij de feedback). Daarmee herkent het kamp jou als je terugkomt. Geen e-mail, geen wachtwoord.
5. **Opnieuw verbinden na wegvallen:**
   - De telefoon probeert het vanzelf opnieuw, eerst snel en dan steeds rustiger (na 1, 2, 4 en 8 seconden, en zo verder).
   - Met dezelfde sleutel krijg je je eigen held terug, met alles wat hij droeg.
   - Tijdens het wegvallen blijft je held staan. Is hij na 2 minuten nog weg, dan loopt hij naar zijn tent en
     slaapt. Overdag kan hij niet doodgaan; 's nachts kunnen zombies hem wel raken.
   - Bovenin verschijnt een klein teken "geen verbinding", zonder uitlegtekst.

---

## 3. Van wie is het kamp en wat als iemand weg is?

- **Eigenaar:** wie het kamp maakt, is de eigenaar. Alleen de eigenaar kan iemand uit het kamp zetten, het kamp
  opheffen en de nacht starten als niet iedereen klaar is.
- **Iemand gaat offline, ook de eigenaar:** de rest speelt door. Het kamp draait op de server, niet op de telefoon
  van de eigenaar.
- **Iedereen is weg:** het kamp pauzeert. De server bewaart het en stopt met rekenen, dus het kost niets. Wie terugkomt,
  gaat verder waar het stond. Gebeurt dit midden in de nacht, dan gaat de nacht verder zodra er weer iemand is.
- **Pauzeknop:** die pauzeert niet meer het hele kamp (de anderen spelen door). Hij opent alleen het bord, en je
  held blijft staan. Pas als iedereen pauzeert, of iedereen weg is, staat het kamp stil.
- **Bewaren:** het kamp staat in de opslag van het Durable Object. Advies: na 30 dagen zonder spelen opruimen
  (instelbaar). De eigenaar kan het eerder opheffen.

---

## 4. Spelregels voor 2 tot 4 helden

Een voorstel; alle getallen komen in `instellingen.ts` en worden pas bij het bouwen afgesteld.

- **Zombies:** zoveel zombies per nacht als nu, keer `1 + 0,6 × (spelers − 1)`. Met 2 spelers is dat 1,6 keer
  zoveel, met 4 spelers 2,8 keer. Niet keer 4, want samen schiet je ook beter. Het aantal tegelijk actief blijft
  begrensd (advies uit de haalbaarheidstest).
- **Buit:** elk lichaam kan één keer geloot worden, door wie er het eerst bij is. Het balkje loopt bij die speler;
  een tweede speler ziet het lichaam als "bezet".
- **Eigen voorraad per held:** iedereen draagt zelf hooguit 100 kogels, 2 blikjes, 10 lappen en 1 hakbijl, en
  stammen op zijn rug. Wat erboven gaat, gaat zoals nu naar de wapenkamer, proviand of opslag.
- **Kampvoorraad:** opslag, proviand en wapenkamer zijn van iedereen samen. De tellers bovenin tonen bij een tik
  "bij je" en "in het kamp", zoals nu.
- **Hakbijl:** de eerste hakbijl op dag 3 wordt die van wie het lichaam loot. Advies: de gegarandeerde bijl op de
  dag erna één keer per extra speler, zodat iedereen kan hakken.
- **Overlevenden en taken:** die zijn van het kamp. Iedereen mag ze een taak geven. Wordt een taak gewisseld, dan
  zien de anderen een kort teken bij die overlevende.
- **Slaapplekken en eten:** een held heeft geen tent nodig, want helden slapen niet. Bij game over blijft de
  starttent van de eigenaar staan. Eten per nacht groeit mee met het aantal helden, zoals nu met het aantal mensen.
- **Bouwen:** iedereen mag bouwtekeningen plaatsen en afmaken.
- **Weghalen:** een eigen tekening haal je zo weg. Iets wat af is, of een tekening van een ander, haal je weg met
  een tweede bevestiging. Wie dat deed, zien de anderen kort in beeld. De eigenaar kan weghalen beperken tot
  "alleen ik".
- **Doodgaan:** een held die sterft, komt de volgende ochtend terug bij het vuur, zonder wat hij droeg (dat blijft
  liggen en kan geloot worden). Game over is pas als het vuur uitgaat, of als alle helden tegelijk dood zijn.
- **Nacht starten:** iedereen tikt op "Klaar". Of de eigenaar start, met een korte aftelling voor de anderen.
- **Ervaring en level:** iedere held heeft zijn eigen ervaring en verbeteringen. De ervaring van een dode zombie gaat
  naar wie hem doodde; wie in de buurt was, krijgt een deel.

---

## 5. Wat er in de code anders moet

### 5a. Hoe het nu zit

Wat ik in de code zag (versie 0.23.1):

- **Spelregels zitten vast aan Phaser:** de spelregels zitten in dezelfde stukken code als het tekenen. Zeventien
  bestanden in `systemen/` en `figuren/` werken direct met Phaser (zombies, held, bouwwerken, overlevenden, kogels,
  bos, en meer). Een zombie *is* een Phaser-plaatje; zijn plek is de plek van dat plaatje. Een server heeft geen
  scherm en geen Phaser.
- **Wisselende rekenstap:** de rekenstap hangt af van hoe snel het beeld is (`delta` in `SpelScene.update`). Op twee
  toestellen loopt het daardoor net anders.
- **Toeval:** `Math.random` wordt op ongeveer 55 plekken gebruikt, verspreid over 12 bestanden.
- **Opslaan:** het spel wordt niet opgeslagen. Alleen instellingen (geluid, taal) staan op de telefoon. Sluit je het
  spel, dan begin je opnieuw.
- **Eén held:** de code gaat uit van precies één held (`spel.held` op heel veel plekken).
- **Handelingen:** wat de speler doet (bouwen, geven, aanstellen) gaat via knoppen in `HudScene` die direct functies
  aanroepen, niet via één ingang.
- **Wat al helpt:** de automatische tests (`npm run test`) draaien het spel al zonder scherm (jsdom). Dat is een goede
  basis om stap voor stap om te bouwen zonder dingen kapot te maken.

### Welke delen het raakt en hoe groot

| Deel | Wat moet er gebeuren | Grootte |
|---|---|---|
| Spelstand | Alles wat het spel is (helden, zombies, bomen, bouwwerken, voorraden, overlevenden, klok) wordt gewone gegevens, met een id per ding | zwaar |
| Zombies | Bewegen, padzoeken en slaan los van de plaatjes; de gezamenlijke routekaart kan zo mee | zwaar |
| Bouwen | Plaatsen, controleren, hout brengen en afbreken als regels; het slepen en tekenen blijft op de telefoon | zwaar |
| Overlevenden en taken | Het grootste bestand (`Overlevenden.ts`, ongeveer 1300 regels) moet uit elkaar in regels en uiterlijk | zwaar |
| Held | Meerdere helden; besturing wordt "invoer" die van de telefoon of van de server komt | middel |
| Opslaan | De spelstand opslaan en weer inladen (eerst op de telefoon, later op de server) | middel |
| HUD en borden | Blijven op de telefoon, maar lezen uit de spelstand en sturen opdrachten | middel |
| Geluid en licht | Blijven op de telefoon; ze reageren op wat er in de spelstand gebeurt | licht |

**Eerlijk:** dit is samen de grootste klus tot nu toe, geschat op 15 tot 25 werksessies (zie deel 9). Het meeste
werk is de ombouw van de spelregels, niet het netwerk.

### 5b. Wat we VANAF NU anders bouwen

Deze afspraken maken de latere ombouw kleiner. Ze kosten nu weinig extra werk.

1. **Nieuwe spelregels in gewone TypeScript, zonder Phaser:** het tekenen roept de regels aan, niet andersom. Een
   nieuwe regel moet te testen zijn zonder scherm.
2. **Toeval uit één bron:** nieuwe code gebruikt één toevalsbron met een zaadje, niet `Math.random`. Bestaande plekken
   bouwen we om als we er toch zijn.
3. **Tijd uit de spelklok:** geen `Date.now()` of tijd van de scène in spelregels.
4. **Elk ding een id:** nieuwe dingen (gebouw, overlevende, lichaam) krijgen een vast nummer, zodat je er later naar
   kunt verwijzen in berichten en in een opslagbestand.
5. **Toestand als gewone gegevens:** sla op wat iets *is* in gewone velden, niet in een Phaser-plaatje
   (bijvoorbeeld `x` en `y` naast het plaatje, niet alleen in het plaatje).
6. **Handelingen als opdracht:** nieuwe knoppen roepen één functie aan met een korte opdracht ("plaats tent op x, y,
   draaiing"), en die functie doet de regels. Later stuurt de telefoon precies die opdracht naar de server.
7. **Niet uitgaan van één held:** schrijf nieuwe code met "de held die dit doet" als invoer, niet `spel.held`.
8. **Nooit vanuit regels het scherm lezen:** geen camera, beeldpunten op het scherm of HUD in spelregels.

Besloten (Mike, december 2026): deze 8 regels staan sinds versie 0.24.0 in `docs/WERKAFSPRAKEN.md` (punt 10) en gelden
voor alle nieuwe code.

---

## 6. Trage of wegvallende verbinding (4G)

Op 4G duurt een bericht vaak 50 tot 150 ms heen en terug, soms een halve seconde, en soms valt het even weg. Zo
voorkom je haperen:

- **Eigen held voorspellen:** je telefoon beweegt je held meteen, en de server stuurt bij. Wijkt het weinig af, dan
  schuift hij ongemerkt bij; wijkt het veel af, dan springt hij.
- **Anderen gladstrijken:** andere helden en zombies teken je ongeveer 100 ms "in het verleden", tussen twee
  berichten in. Dan bewegen ze vloeiend, ook als een bericht te laat komt.
- **Weinig en klein sturen:**
  - De server stuurt 10 keer per seconde, alleen wat veranderd is.
  - Hij stuurt alleen wat in de buurt van jouw held is; zombies ver weg minder vaak.
  - Berichten gaan als kleine getallen (binair), niet als lange tekst.
- **Opdrachten met bevestiging:** "plaats muur" of "geef bijl" stuur je één keer met een nummer, en de server
  bevestigt. Komt er geen bevestiging, dan stuurt de telefoon hem opnieuw. Dubbel uitvoeren kan niet, dankzij het
  nummer.
- **Balkjes:** looten en oppakken lopen op de telefoon meteen, en de server controleert aan het eind of het mocht.
- **Wegvallen:** zie deel 2. Het spel loopt door met wat het laatst wist. Na een seconde zonder bericht verschijnt
  het teken "geen verbinding".
- **Testen:** in de testmodus komt een knop "slechte verbinding" die berichten expres vertraagt en laat wegvallen.

---

## 7. Kosten bij Cloudflare

Gelezen op de prijspagina van Cloudflare Durable Objects (stand 11 december 2026):

| | Gratis | Betaald (Workers Paid, $5 per maand) |
|---|---|---|
| Verzoeken | 100.000 per dag | 1 miljoen per maand inbegrepen, daarna $0,15 per miljoen |
| Rekentijd (128 MB × seconden dat het object draait) | 13.000 GB-s per dag | 400.000 GB-s per maand inbegrepen, daarna $12,50 per miljoen GB-s |
| Opslag (SQLite) | 5 GB | 5 GB inbegrepen |
| Opslag schrijven | 100.000 regels per dag | 50 miljoen regels per maand inbegrepen |

- **Berichten naar de server:** 20 berichten tellen als 1 verzoek.
- **Berichten naar de telefoons:** die zijn gratis.
- **Rekentijd tijdens spelen:** zolang er gespeeld wordt, draait de spellus, en die rekentijd telt mee. Is iedereen
  weg, dan stopt de lus en kost het niets.
- **Gratis grenzen:** op het gratis plan houdt het bij het overschrijden van een grens op met werken. Er komt dan
  geen rekening.

**Aannames:**
- "Spelers" zijn mensen die in een maand meespelen.
- Iedereen speelt 10 uur per maand, met gemiddeld 3 spelers per kamp.
- De telefoon stuurt 10 berichten per seconde (besturing).

| Spelers per maand | Kampuren | Rekentijd | Verzoeken | Kosten |
|---|---|---|---|---|
| 10 | ongeveer 33 | ongeveer 15.000 GB-s (ongeveer 500 per dag) | ongeveer 180.000 (6.000 per dag) | **gratis** |
| 100 | ongeveer 330 | ongeveer 154.000 GB-s (5.100 per dag) | ongeveer 1,8 miljoen (60.000 per dag) | **gratis**, maar op drukke avonden kan de daggrens worden geraakt; veilig: $5 |
| 1000 | ongeveer 3300 | ongeveer 1,5 miljoen GB-s | ongeveer 18 miljoen | **ongeveer $5 + $14 + $3 = $22 per maand** |

- **Opslag:** een kamp is hooguit een paar honderd kB. Bewaren om de 30 seconden en bij belangrijke momenten blijft
  ver onder de grenzen.
- **Dataverkeer:** de spelbestanden komen al gratis uit Cloudflare, zoals nu.
- **Advies:** begin op het gratis plan. Stap over op het betaalde plan zodra jullie met meer dan ongeveer 50 mensen
  spelen.
- **Veiligheid:** bouw een vaste stop in. Na 3 uur zonder invoer van wie dan ook stopt de spellus, zodat een fout
  nooit ongemerkt doorrekent.

---

## 8. Zuinig voor de telefoon

- **Batterij:** de telefoon rekent minder dan nu, want zombies, overlevenden en padzoeken rekent de server. Hij tekent
  alleen, en rekent zijn eigen held voor. De begrenzing (60 beelden per seconde, borden 5, achtergrond stop) blijft.
- **Radio:** de 4G-radio verbruikt het meeste als hij steeds aan en uit gaat. Daarom gebundeld sturen, 10 keer per
  seconde, en niets sturen als je stilstaat (dan alleen af en toe een "ik ben er nog").
- **Data:** doel is hooguit ongeveer 15 MB per uur spelen. Een uur spelen op 4G kost dan minder dan een filmpje van
  een paar minuten. Dat haal je door alleen het nabije te sturen, alleen veranderingen, en kleine getallen. Dit meten
  we bij het bouwen en melden we in het verslag.
- **Achtergrond:** gaat het spel naar de achtergrond, dan sluit de telefoon na 30 seconden de verbinding (iOS doet dat
  toch). Je held gaat dan slapen zoals bij wegvallen.

---

## 9. Stappenplan

Pas beginnen als het spel voor één speler goed staat. Elke stap is daarna te testen. De stappen 1 tot en met 5 maken
het spel voor één speler beter (opslaan) en veranderen niets aan hoe het speelt.

| Stap | Wat | Testen | Grootte |
|---|---|---|---|
| M0 | De 8 afspraken uit deel 5b vanaf nu volgen | Bij elke opdracht | doorlopend, bijna niets |
| M1 | Eén toevalsbron met zaadje, en een vaste rekenstap voor de spelregels (tekenen blijft vloeiend) | Spel speelt hetzelfde; test: zelfde zaadje geeft zelfde nacht | middel |
| M2 | Handelingen als opdracht: alle knoppen (bouwen, weghalen, geven, aanstellen, wapenkamer) via één ingang | Alles werkt nog; tests per opdracht | middel |
| M3 | Spelstand als gewone gegevens, en **opslaan en laden op de telefoon** | Spel afsluiten en verder spelen waar je was | zwaar (2 sessies) |
| M4 | Spelregels los van Phaser, deel voor deel: klok en vuur, zombies, held, bouwwerken, voorraden, overlevenden en taken | Na elk deel: tests en spel ziet er hetzelfde uit | zwaar (4 tot 6 sessies) |
| M5 | Meerdere helden in de spelregels; testmenu "tweede held" die met een simpele computerspeler meeloopt | Twee helden op één telefoon | zwaar |
| M6 | Durable Object met een lege kamer: kamp maken, code, meedoen, opnieuw verbinden, namen zien | Twee telefoons zien elkaar in een lijst | middel |
| M7 | Spelregels draaien op de server; telefoons sturen invoer en tekenen wat ze krijgen | Samen lopen en schieten op twee telefoons | zwaar (2 sessies) |
| M8 | Voorspellen, gladstrijken, alleen het nabije sturen, testknop "slechte verbinding" | Soepel op 4G; data per uur gemeten | zwaar |
| M9 | Spelregels voor 2 tot 4 helden (deel 4) | Met z'n tweeën een paar nachten spelen | middel |
| M10 | Kamp bewaren op de server, eigenaar weg, iedereen weg, opruimen na 30 dagen, vaste stop | Telefoon uit en weer aan, kamp is er nog | middel |
| M11 | Testronde met vrienden; metingen van data, batterij en kosten | Verslag met cijfers | middel |

Totaal: ongeveer 15 tot 25 werksessies. M3 (opslaan) is ook zonder multiplayer een flinke winst.

---

## 10. Risico's en wat ik zou afraden

- **De ombouw kan het spel breken:** stap M4 raakt bijna alles. De tests helpen, en zijn al een goede basis, maar er
  zullen nieuwe foutjes komen. Daarom in kleine stappen, met na elke stap een test op je telefoon.
- **Het spel groeit intussen door:** zolang we nieuwe dingen bouwen op de oude manier, groeit de klus. De afspraken
  uit 5b houden dat klein.
- **iOS en de achtergrond:** een iPhone sluit de verbinding als het spel op de achtergrond gaat (telefoontje,
  WhatsApp openen). Opnieuw verbinden moet dus heel goed werken; dat is gewoon gedrag, geen fout.
- **Afstand tot de server:** een Durable Object staat op één plek, dicht bij wie het kamp maakt. Spelen vrienden in
  Nederland samen, dan is dat prima. Speelt iemand vanuit een ander werelddeel mee, dan voelt het trager.
- **Kosten bij een fout:** een kamp dat nooit stopt met rekenen kost geld. De vaste stop (deel 7) is verplicht.
- **Valsspelen:** de server beslist, dus dat is lastig. Onder vrienden is het geen echt risico; we doen er niets
  extra voor.
- **Ik zou afraden:**
  - Nu al aan multiplayer beginnen, voordat het spel voor één speler af en goed is.
  - Rechtstreeks tussen telefoons spelen, of lockstep (zie deel 1).
  - Accounts met e-mail en wachtwoord: de sleutel op het toestel is genoeg voor vrienden.
  - Spelen met onbekenden (een lobby of "matchmaking"): veel extra werk en moderatie.
  - Meer dan 4 spelers.
  - Live samen spelen en tegelijk ook "om de beurt" spelen bouwen: kies er één.

---

## Besluiten voor Mike

**Besloten (december 2026, bij versie 0.24.0):**

- Besluit 1: **ja**, de server (één Durable Object per kamp) is de baas.
- Besluit 2: **ja**, de 8 afspraken uit deel 5b staan in `docs/WERKAFSPRAKEN.md` en gelden vanaf nu voor alle nieuwe code.
- Besluit 3: **ja**, opslaan voor één speler (M3) komt eerder dan de rest van multiplayer, in een eigen opdracht.
- Besluit 4 tot en met 10: nog open; Mike neemt ze later.

De oorspronkelijke vragen:

1. **Opzet:** akkoord met "de server (Durable Object) is de baas", ook al is de ombouw groter dan bij "één telefoon is
   de baas"?
2. **Vanaf nu:** mogen de 8 afspraken uit deel 5b in `docs/WERKAFSPRAKEN.md`?
3. **Opslaan:** mag stap M3 (opslaan en laden voor één speler) eerder komen, los van multiplayer?
4. **Iedereen weg midden in de nacht:** moet het kamp dan pauzeren (advies), of doorlopen?
5. **Zombies:** akkoord met `1 + 0,6 × (spelers − 1)` als begin?
6. **Doodgaan:** komt een dode held de volgende ochtend terug bij het vuur, en is het pas game over als het vuur uit
   is of alle helden dood zijn?
7. **Weghalen:** mag iedereen alles weghalen (met bevestiging), of alleen de eigenaar?
8. **Nacht starten:** moet iedereen op "Klaar" tikken, of mag alleen de eigenaar starten?
9. **Bewaren:** hoe lang blijft een kamp bewaard zonder spelen? Advies: 30 dagen.
10. **Kosten:** is ongeveer $5 per maand (betaald plan) akkoord zodra jullie met meer dan ongeveer 50 mensen spelen?
