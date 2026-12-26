// "Wat is er nieuw" (sinds 0.24.2): per versie 1 tot 3 korte regels voor spelers, in het Nederlands en het Engels.
// Nieuwste bovenaan. Een nieuwe versie = één nieuw blok bovenaan deze lijst (zie WERKAFSPRAKEN). Geen technische
// woorden: wat je merkt in het spel. Kleine reparaties samen in één regel.

export interface Nieuws {
  versie: string;
  nl: readonly string[];
  en: readonly string[];
}

export const nieuws: readonly Nieuws[] = [
  {
    versie: '0.58.0',
    nl: [
      'Je pakt meteen 2 stammen tegelijk. Loop je langs de opslag, dan gaat alles wat je bij je hebt er vanzelf in. Iets eruit halen? Tik op de opslag en kies.',
      'Steen hak je nu met een houweel. Die vind je bij zombies, en rond dag 3 krijg je er zeker een. Een rots raakt een keer op.',
      'Bovenin zie je met een kleine plus wat je zelf bij je hebt.',
    ],
    en: [
      'You now pick up 2 logs at once. Walk past the woodpile and everything you carry goes in by itself. Want to take something out? Tap the woodpile and choose.',
      'Stone now needs a pickaxe. Zombies drop them, and around day 3 you are sure to get one. A rock runs out after a while.',
      'At the top, a small plus shows what you have on you.',
    ],
  },
  {
    versie: '0.57.0',
    nl: [
      'Je telefoon blijft veel koeler en je batterij gaat langer mee, vooral als je over de kaart loopt.',
      'Nieuw op het pauzebord: "Batterij sparen". Op een telefoon staat het vanzelf aan. Zet je het uit, dan beweegt alles vloeiender en is het beeld iets scherper, maar dat kost meer batterij.',
      'Bomen blijven netjes op hun plek als je loopt. Ze schuiven niet meer over elkaar.',
    ],
    en: [
      'Your phone stays much cooler and your battery lasts longer, especially when you walk across the map.',
      'New on the pause board: "Battery saver". On a phone it is on by default. Turn it off and everything moves more smoothly and looks a bit sharper, but it uses more battery.',
      'Trees stay put while you walk. They no longer slide over each other.',
    ],
  },
  {
    versie: '0.56.0',
    nl: [
      'Het spel loopt soepeler en gebruikt minder batterij, vooral als je over de kaart loopt of bouwt. Je ziet geen verschil.',
      'Ook nachten met veel zombies lopen soepeler.',
    ],
    en: [
      'The game runs more smoothly and uses less battery, especially when you walk across the map or build. Nothing looks different.',
      'Nights with many zombies run more smoothly too.',
    ],
  },
  {
    versie: '0.55.0',
    nl: [
      'Je overlevenden geven werk niet meer te snel op. Ze zoeken een andere weg, en is er echt geen, dan proberen ze het later nog eens.',
      'Bewakers vullen tussen 18:00 en 22:00 de munitiekisten bij uit de wapenkamer, voordat ze op wacht gaan.',
      'Geen hapering meer als een stuk muur kapotgaat of als je een brug bouwt. Het bordje van de handelaar staat altijd in de taal die je koos.',
    ],
    en: [
      'Your survivors no longer give up on work too quickly. They look for another way, and if there really is none, they try again later.',
      'Between 18:00 and 22:00 guards fill up the ammo boxes from the armory, before they go on watch.',
      'No more hiccup when a piece of wall breaks or when you build a bridge. The trader\'s sign is always in the language you chose.',
    ],
  },
  {
    versie: '0.54.0',
    nl: [
      'Pas op je gebouwen: staat een tent, opslag of ander gebouw midden op de weg naar het vuur, dan slaan zombies het kapot. Er blijft een tekening liggen om het weer op te bouwen, en wat erin lag raak je niet kwijt. Je eigen tent en je woning gaan nooit kapot.',
      'Een kolos die in een val loopt, raakt nu flink gewond. De val en de gracht staan voortaan bij Verdediging.',
    ],
    en: [
      'Watch your buildings: if a tent, woodpile or other building stands right on the way to the fire, zombies smash it. A plan stays behind so you can rebuild it, and you keep what was inside. Your own tent and your home never break.',
      'A brute that walks into a trap now gets badly hurt. The trap and the moat are now under Defence.',
    ],
  },
  {
    versie: '0.53.0',
    nl: ['Nieuw bij Overig: de val, een kuil met houten spiesen (4 hout). Een bouwer met een schep graaft hem uit. De meeste zombies die erin lopen, zijn meteen dood (niets te looten). Na 5 zombies is hij vol; overdag maakt een bouwer hem leeg en zet nieuwe spiesen. Jij en je overlevenden lopen eromheen.'],
    en: ['New under Other: the trap, a pit with wooden spikes (4 wood). A builder with a shovel digs it. Most zombies that walk into it die on the spot (nothing to loot). After 5 zombies it is full; by day a builder empties it and sets new spikes. You and your survivors walk around it.'],
  },
  {
    versie: '0.52.0',
    nl: ['Zuiniger \'s nachts: met veel zombies doet het spel minder rekenwerk, dus je telefoon blijft koeler en de batterij gaat langer mee. Er ziet niets anders uit.'],
    en: ['More efficient at night: with lots of zombies the game does less work, so your phone stays cooler and the battery lasts longer. Nothing looks different.'],
  },
  {
    versie: '0.51.0',
    nl: [
      'Nieuw bij Verdediging: de munitiekist, voor bij een muur of toren. Een bouwer vult de kist overdag met kogels uit de wapenkamer, en bewakers halen er \'s nachts hun kogels uit in plaats van helemaal naar de wapenkamer te lopen. Slaan zombies de kist kapot, dan zijn de kogels weg.',
      'Een fakkel kun je nu ook in een boom hangen: zet de fakkel vlak bij een boom. Het licht valt onder de boom op de grond. Zo\'n fakkel hangt hoog en gaat minder snel kapot, en die boom wordt niet omgehakt.',
    ],
    en: [
      'New under Defence: the ammo box, to place by a wall or tower. A builder fills it with bullets from the armory by day, and guards take their bullets from it at night instead of walking all the way to the armory. If zombies smash the box, the bullets are gone.',
      'You can now hang a torch in a tree: place the torch right next to a tree. The light falls on the ground under the tree. A torch up there breaks less easily, and that tree is never chopped down.',
    ],
  },
  {
    versie: '0.50.0',
    nl: [
      'Graven met de schep (bij Overig): trek een gracht zoals een weg. Een bouwer met een schep graaft hem uit. Zombies klimmen er langzaam doorheen; jij en je overlevenden lopen eromheen of over een brug.',
      'Raakt een gracht een rivier of meer, dan loopt hij vol en wordt het een kanaal: daar kan niemand door, alleen over een brug. Zo stuur je zombies een andere kant op.',
      'Een tunnel door een smal stuk berg: een rechte lijn, hout voor de stutten en lang graven. Daarna kan iedereen erdoor, zombies ook.',
    ],
    en: [
      'Digging with a shovel (under Other): draw a moat like a road. A builder with a shovel digs it. Zombies climb through slowly; you and your survivors walk around it or over a bridge.',
      'If a moat touches a river or lake, it fills up and becomes a canal: nobody gets through, only over a bridge. That way you steer zombies elsewhere.',
      'A tunnel through a thin ridge: a straight line, wood for the supports and a long dig. After that everyone can pass, zombies too.',
    ],
  },
  {
    versie: '0.49.0',
    nl: [
      'Je eigen woning naast het vuur (bij Wonen) laat zien hoe ver je kamp is: van een bankje via een tent en een houten hut tot een groot huis. Elke stap maakt de bouwgrens groter.',
      'Nieuw: de steengroeve bij de rotsen, waar overlevenden met een bijl steen hakken en naar de opslag brengen. En wegen van steen, die je trekt zoals een muur: iedereen loopt er sneller over, zombies ook.',
      'Een houten muurtoren kun je van steen maken: sterker, en er passen twee mensen op.',
    ],
    en: [
      'Your own home next to the fire (under Living) shows how far your camp has come: from a bench via a tent and a wooden hut to a big house. Every step makes the building limit larger.',
      'New: the quarry by the rocks, where survivors cut stone with an axe and bring it to storage. And stone roads, drawn like a wall: everyone walks faster on them, zombies too.',
      'A wooden wall tower can be turned into stone: stronger, and two people fit on it.',
    ],
  },
  {
    versie: '0.48.0',
    nl: [
      'Nieuw gebouw: het radiostation (bij Opslag en werk), van hout, schroot en een radio. Eén per kamp. Staat het, dan komen er elke dag mensen naar je vuur in plaats van om de dag, en vaker met een commandeur.',
      'Om de paar dagen komt er overdag een handelaar langs, die met een bordje bij het vuur staat en \'s avonds weer vertrekt. Handelen kan nog niet: dat komt later.',
    ],
    en: [
      'New building: the radio station (under Storage & work), made of wood, scrap and a radio. One per camp. Once it stands, people come to your fire every day instead of every other day, and more often with a commander.',
      'Every few days a trader passes by during the day, stands by the fire with a sign and leaves again in the evening. Trading is not possible yet: that comes later.',
    ],
  },
  {
    versie: '0.47.0',
    nl: [
      'Niet iedereen kan nog commandeur worden. Soms komt er een commandeur mee met de mensen die naar het vuur lopen (pas na een paar nachten, en zeldzaam). Herkenbaar aan pet, grijze jas en gloed.',
      'Een commandeur werkt alleen met een radio (uit de wapenkamer). Je mag er meer hebben: elke commandeur leidt 4 bewakers. Commandeurs staan \'s nachts bij het vuur, maar kunnen doodgaan.',
    ],
    en: [
      'Not everyone can become a commander any more. Sometimes a commander comes along with the people walking to the fire (only after a few nights, and rarely). You can tell by the cap, grey coat and glow.',
      'A commander only works with a radio (fetched from the armory). You may have more than one: each commander leads 4 guards. At night they stand by the fire, but they can die.',
    ],
  },
  {
    versie: '0.46.0',
    nl: [
      'De kaart is ruim 3 keer zo groot: meer plateaus en heuvels, een meer met een eilandje, een beek, een vijver, grote bossen en open vlaktes. Je kamp ligt in het midden.',
      'Meer ruimte om te bouwen: de bouwgrens is groter (ook bij elk kampniveau). Zombies komen nog steeds op tijd naar je kamp.',
      'Een opgeslagen spel van de oude kaart kan niet verder: je begint een nieuw kamp (het oude spel blijft wel bewaard op je telefoon).',
    ],
    en: [
      'The map is more than 3 times bigger: more plateaus and hills, a lake with an island, a stream, a pond, large forests and open plains. Your camp is in the middle.',
      'More room to build: the build limit is larger (at every camp level too). Zombies still reach your camp in time.',
      'A saved game from the old map cannot continue: you start a new camp (the old game is still kept on your phone).',
    ],
  },
  {
    versie: '0.45.0',
    nl: [
      'Nieuw: een korte uitleg voor nieuwe spelers. Een melding bovenin en een gele pijl laten zien wat je kunt doen, de eerste dagen stap voor stap.',
      'Aan of uit op het pauzebord (knop "Tutorial"). Aanzetten begint de uitleg opnieuw.',
    ],
    en: [
      'New: a short tutorial for new players. A message at the top and a yellow arrow show what to do, step by step over the first days.',
      'Turn it on or off in the pause menu ("Tutorial" button). Turning it on starts it again.',
    ],
  },
  {
    versie: '0.44.0',
    nl: [
      'Er is een klok: linksboven zie je de dag en de tijd. Om 18:00 stoppen de werkers, iedereen eet en gaat bij het vuur zitten. Om 22:00 valt de nacht.',
      'Bewakers en wachters worden om 18:00 wakker, eten mee en gaan om 22:00 naar hun post. Rond het vuur staan bankjes.',
      'Nieuw: bouw je proviandhut uit tot keuken, met meer ruimte voor eten en tafels voor 8 mensen.',
    ],
    en: [
      'There is a clock: top left shows the day and the time. At 18:00 workers stop, everyone eats and sits by the fire. Night falls at 22:00.',
      'Guards and watchers wake up at 18:00, eat with the others and go to their post at 22:00. There are benches around the fire.',
      'New: upgrade your pantry hut to a kitchen, with more room for food and tables for 8 people.',
    ],
  },
  {
    versie: '0.43.0',
    nl: [
      'Herstellen kan alleen nog met een hamer: een betere hamer geeft meer leven per hout (of steen bij een stenen muur). Heb je niets bij je, dan komt het uit de opslag.',
      'Je ziet nu "-1" met een icoontje als er iets op gaat (bouwen, herstellen, eten) en "+10" met een hartje bij herstellen. Elk gebouw heeft zijn eigen leven.',
      'Op de werkplaats kies je per bouwer: repareren, bouwen of beide. Op de verzamelpost per looter: zombies, bessen of beide. Er groeien bessenstruiken.',
    ],
    en: [
      'Repairs now need a hammer: a better hammer restores more per wood (or stone for a stone wall). Carrying nothing? It comes from the storage.',
      'You now see "-1" with an icon when something is used (building, repairing, eating) and "+10" with a heart when repairing. Each building has its own health.',
      'At the workshop, choose per builder: repair, build or both. At the gathering post, per looter: zombies, berries or both. Berry bushes grow on the map.',
    ],
  },
  {
    versie: '0.42.0',
    nl: [
      'Nieuw: draagruimte. Je hebt 2 plekken (een rugtas geeft er meer): een stam, een steen, 2 blikjes, 5 lappen of 3 schroot per plek.',
      'Wat niet past, blijft in het lichaam liggen. Loop langs de opslag of de proviand en je legt het vanzelf neer.',
      '"Laat vallen" werkt nu voor alles. Een looter neemt mee tot zijn 4 plekken vol zijn.',
    ],
    en: [
      'New: carrying space. You have 2 slots (a backpack adds more): one log, one stone, 2 cans, 5 rags or 3 scrap per slot.',
      'What does not fit stays in the body. Walk past the storage or the provisions and you drop it off automatically.',
      '"Drop" now works for everything. A looter carries until all 4 slots are full.',
    ],
  },
  {
    versie: '0.41.0',
    nl: [
      'Nieuw: vaste vakjes voor je uitrusting. Tik op de held of op de kist bij je tent om te wisselen.',
      'Alles wat je vindt, bewaar je: iets beters kun je meteen uitrusten, de rest gaat naar de kist of de wapenkamer.',
      'Nieuwe voorwerpen: sniper, demper, hamer, rugtas, hardloopschoenen, bodyarmor en schep. Overlevenden pakken zelf gereedschap en kun je kleding geven.',
    ],
    en: [
      'New: fixed slots for your gear. Tap the hero or the chest by your tent to swap.',
      'You keep everything you find: equip something better right away, the rest goes to the chest or the armory.',
      'New items: sniper, silencer, hammer, backpack, running shoes, body armor and shovel. Survivors fetch their own tools, and you can give them gear.',
    ],
  },
  {
    versie: '0.40.0',
    nl: [
      'Nieuw: een knop voor 2x snelheid naast de pauzeknop, en "Laat vallen" om neer te leggen wat je draagt.',
      'Je mag nu ook \'s nachts bouwen en herstellen. Sta stil om te bouwen; loop weg om weer te vechten.',
      'Looten gaat sneller (2 seconden).',
    ],
    en: [
      'New: a 2x speed button next to pause, and "Drop" to put down what you carry.',
      'You can now build and repair at night too. Stand still to build; walk away to fight again.',
      'Looting is quicker (2 seconds).',
    ],
  },
  {
    versie: '0.39.1',
    nl: ['Bij het alarm pakken mensen zonder wapen een pistool uit de wapenkamer, als daar pistolen en kogels liggen. \'s Ochtends brengen ze het terug.'],
    en: ['When the alarm sounds, people without a weapon grab a pistol from the armory if there are pistols and bullets. They bring it back in the morning.'],
  },
  {
    versie: '0.39.0',
    nl: ['Het bouwbord is ingedeeld in groepen met tabbladen bovenaan: Wonen, Opslag en werk, Verdediging en Overig. Bij elk gebouw staat de prijs.'],
    en: ['The build board is sorted into groups with tabs at the top: Living, Storage & work, Defence and Other. Every building shows its price.'],
  },
  {
    versie: '0.38.0',
    nl: [
      'Voor nu makkelijker: minder zombies per nacht, de baas is minder sterk, en renners en kolossen komen later.',
      'Bij het alarm vecht iedereen met wat hij heeft: een pistool, een bijl of een mes. Een radio geef je direct aan de wachter.',
      'Pijlen alleen nog naar gemelde zombies en bij bewakers op de muur. De poort zwaait open, en fakkels op de muur zet je zelf aan of uit.',
    ],
    en: [
      'Easier for now: fewer zombies per night, a weaker boss, and runners and brutes arrive later.',
      'When the alarm sounds, everyone fights with what they have: a pistol, a hatchet or a knife. You can hand a radio straight to the lookout.',
      'Arrows only point to reported zombies and to guards on the wall. The gate swings open, and you switch wall torches on or off yourself.',
    ],
  },
  {
    versie: '0.37.0',
    nl: [
      'Nieuwe zombies: vanaf nacht 5 komen er renners (snel, maar weinig leven) en vanaf nacht 7 kolossen (langzaam, sterk, en ze slaan muren snel kapot).',
      'Elke 10e nacht komt er een enorme zombie die door muren heen walst. Je hoort hem aankomen.',
      'In de verzameling staat nu ook een kaart per zombiesoort, met zijn sterke en zwakke punten. Die krijg je de eerste keer dat je er een verslaat.',
    ],
    en: [
      'New zombies: from night 5 runners appear (fast, but little health), and from night 7 brutes (slow, tough, and they smash walls fast).',
      'Every 10th night a giant zombie comes that crushes through walls. You will hear it coming.',
      'The collection now has a card for every kind of zombie, with its strong and weak points. You get it the first time you defeat one.',
    ],
  },
  {
    versie: '0.36.0',
    nl: [
      'Nieuw: de commandeur. Tik op de barak en kies "Commandeur". \'s Nachts staat de commandeur bij het vuur en stuurt de bewakers naar de kant waar zombies gezien zijn.',
      'Op het bord van de commandeur kies je op welke zombies de bewakers eerst schieten, hoe ver ze van hun post gaan en wanneer ze kogels halen. Elke commandeur heeft een eigen specialiteit.',
    ],
    en: [
      'New: the commander. Tap the barracks and choose "Commander". At night the commander stands by the fire and sends the guards to the side where zombies were spotted.',
      'On the commander\'s board you choose which zombies the guards shoot first, how far they leave their post and when they fetch ammo. Every commander has a specialty.',
    ],
  },
  {
    versie: '0.35.0',
    nl: [
      'Nieuw: verkenners. Tik op de verzamelpost en kies "Verkenners". Per kant (noord, oost, zuid, west) één verkenner.',
      'Een verkenner is \'s nachts buiten de kaart en ziet grote groepen aankomen. Overdag hoor je van welke kant ze komen.',
    ],
    en: [
      'New: scouts. Tap the salvage post and choose "Scouts". One scout per side (north, east, south, west).',
      'A scout spends the night outside the map and spots large groups. During the day you hear which side they come from.',
    ],
  },
  {
    versie: '0.34.0',
    nl: ['De zombies worden slimmer.'],
    en: ['The zombies are getting smarter.'],
  },
  {
    versie: '0.33.0',
    nl: [
      'Nieuw: tik overdag op een tent en kies "Maak een houten hut". Een hut is sterker. Je kunt ook meteen een hut bouwen.',
      'Nieuw: tik in de bouwstand (muur) op een houten muur en kies "Maak van steen". Het hout blijft staan tot de steen er ligt.',
      'Een wachter ziet geen zombies onder de bomen, ook niet in het licht.',
    ],
    en: [
      'New: tap a tent during the day and choose "Build a wooden hut". A hut is sturdier. You can also build a hut straight away.',
      'New: in build mode (wall), tap a wooden wall and choose "Rebuild in stone". The wood stays up until the stone is in.',
      'A lookout cannot see zombies under the trees, not even in the light.',
    ],
  },
  {
    versie: '0.32.1',
    nl: ['Het spel start weer op de iPhone: het gebruikt nu veel minder geheugen.'],
    en: ['The game starts on iPhone again: it now uses much less memory.'],
  },
  {
    versie: '0.32.0',
    nl: [
      'Nieuw: schroot, buit die je soms in lichamen vindt (in de tweede rij vakjes bovenin).',
      'Nieuw: de omroepmast. Bouw hem met hout, een radio en schroot. Tik er \'s nachts op en kies Alarm: iedereen wordt wakker en vecht mee bij het vuur.',
    ],
    en: [
      'New: scrap, loot you sometimes find on bodies (in the second row of counters at the top).',
      'New: the siren mast. Build it with wood, a radio and scrap. Tap it at night and choose Alarm: everyone wakes up and fights by the fire.',
    ],
  },
  {
    versie: '0.31.0',
    nl: [
      'Nieuw: de wachter. Tik op een uitkijktoren en kies een overlevende. Hij slaapt overdag in de toren en staat \'s nachts veilig boven op wacht.',
      'Nieuw: de radio, een zeldzame vondst voor de wapenkamer. De wachter haalt hem op en meldt dan zombies die hij in het licht ziet: een groene pijl wijst ze aan.',
    ],
    en: [
      'New: the lookout. Tap a lookout tower and pick a survivor. They sleep in the tower by day and keep watch safely up top at night.',
      'New: the radio, a rare find for the armory. The lookout fetches it and then reports zombies seen in the light: a green arrow points them out.',
    ],
  },
  {
    versie: '0.30.0',
    nl: [
      'Voorwerpen hebben nu een zeldzaamheid, van wit tot oranje: hoe zeldzamer, hoe sterker. Een vondst toont zijn kaart; dubbel tikken op het vakje onderin ook.',
      'Nieuw: lantaarns. De held hangt de beste aan zijn riem en die geeft \'s nachts licht. Rond dag 3 vind je er zeker een.',
      'Op het pauzebord staat de Verzameling met al je gevonden kaarten. Wat je overlevenden vonden, zie je aan het eind van de dag.',
    ],
    en: [
      'Items now have a rarity, from white to orange: the rarer, the stronger. A find shows its card; so does a double tap on the slot at the bottom.',
      'New: lanterns. The hero carries the best one on the belt, and it gives light at night. Around day 3 you are sure to find one.',
      'The pause board has a Collection with all the cards you found. What your survivors found is shown at the end of the day.',
    ],
  },
  {
    versie: '0.29.0',
    nl: [
      'Nieuw: de muurtoren. Tik in de bouwstand op een stuk muur. Op de toren schiet je verder en zombies slaan de toren in plaats van jou.',
      'Bewakers gaan \'s nachts eerst op de torens staan.',
      'Nieuw: de uitkijktoren, overal te bouwen. Tik erop en je ziet hoe ver hij kijkt, vanaf een heuvel nog verder.',
    ],
    en: [
      'New: the wall tower. In build mode, tap a piece of wall. From the tower you shoot further, and zombies hit the tower instead of you.',
      'At night, guards take the towers first.',
      'New: the lookout tower, to build anywhere. Tap it to see how far it looks, even further from a hill.',
    ],
  },
  {
    versie: '0.28.0',
    nl: [
      'Alle gebouwen zijn opnieuw geschilderd, elk met een eigen dak en kleur. De ingang is duidelijk en je ziet waar het gebouw voor is.',
      'Gebouwen hebben verschillende maten: een tent is 1 vakje, de opslag en de hutten 2 bij 2, de werkplaats en de barak 3 bij 2.',
      'In de opslag zie je de stapels hout, steen en lappen groeien. Schade zie je als scheuren over het hele gebouw.',
    ],
    en: [
      'All buildings have been repainted, each with its own roof and colour. The entrance is clear and you can see what a building is for.',
      'Buildings now come in different sizes: a tent is 1 tile, the woodpile and huts 2 by 2, the workshop and barracks 3 by 2.',
      'In the woodpile you see the stacks of wood, stone and rags grow. Damage shows as cracks across the whole building.',
    ],
  },
  {
    versie: '0.27.0',
    nl: [
      'Het landschap is opnieuw geschilderd: rotsplateaus met gelaagde wanden, zachte heuvels en een rivier met bochten en een eilandje.',
      'Geen blokjes meer: alle randen zijn grillig. Bij het opstarten loopt een balkje vol terwijl het landschap wordt geschilderd.',
      'Een spel van de oude kaart kan niet verder: je begint met een nieuw kamp.',
    ],
    en: [
      'The landscape has been repainted: rock plateaus with layered cliffs, soft hills and a winding river with an islet.',
      'No more blocks: every edge is irregular. At startup a bar fills up while the landscape is painted.',
      'A game from the old map cannot continue: you start with a new camp.',
    ],
  },
  {
    versie: '0.26.4',
    nl: [
      'Op het pauzebord: "Nieuw spel". De poort is altijd dicht en gaat vanzelf open als iemand erdoor wil.',
      'Overlevenden zoeken echt een weg om gebouwen heen. Spullen afgeven kan nu overal naast een gebouw.',
      'Schuiven op borden loopt vloeiend. Zombies gaan vlak bij het vuur minder snel op fakkels af.',
    ],
    en: [
      'On the pause board: "New game". The gate is always closed and opens by itself when someone wants through.',
      'Survivors really find a way around buildings. You can now hand things over anywhere next to a building.',
      'Sliding on boards is smooth. Near the fire, zombies are less drawn to torches.',
    ],
  },
  {
    versie: '0.26.3',
    nl: [
      'Steen: hak met de bijl blokken uit de rotsen bij de bergen, en leg ze in de opslag. Nieuwe teller (tik op het pijltje).',
      'Nieuw op het bouwbord: de stenen muur. Kost steen, wat hout en een lap, en houdt veel langer stand.',
    ],
    en: [
      'Stone: chop blocks out of the rocks near the mountains with your axe, and put them in the woodpile. New counter (tap the arrow).',
      'New on the build board: the stone wall. Costs stone, some wood and a rag, and lasts much longer.',
    ],
  },
  {
    versie: '0.26.2',
    nl: [
      'Een muur tegen een berg of de rivier sluit zonder gat aan. Muur plus berg of rivier is ook een dichte ommuring.',
      'Nieuw op het bouwbord: de brug (hout). Iedereen kan erover, zombies ook, en ze slaan hem langzaam kapot.',
    ],
    en: [
      'A wall against a mountain or the river closes without a gap. Wall plus mountain or river also counts as a closed ring.',
      'New on the build board: the bridge (wood). Everyone can cross it, zombies too, and they slowly smash it.',
    ],
  },
  {
    versie: '0.26.1',
    nl: [
      'Zombies zoeken hun weg: om de rivier, bergen en gebouwen heen, naar een opening of open poort.',
      'Is er geen weg, dan slaan ze zich door het zwakste stuk muur in de buurt.',
    ],
    en: [
      'Zombies find their way: around the river, mountains and buildings, to a gap or an open gate.',
      'If there is no way through, they smash the weakest piece of wall nearby.',
    ],
  },
  {
    versie: '0.26.0',
    nl: [
      'Nieuwe kaart: een rivier, bergen en heuvels. Niemand komt door water of over een berg; zombies ook niet.',
      'Kogels gaan over de rivier, niet door een berg. Achter een berg zie je niets.',
      'Een oud opgeslagen spel past niet op de nieuwe kaart: je begint opnieuw.',
    ],
    en: [
      'New map: a river, mountains and hills. Nobody crosses water or climbs a mountain, zombies included.',
      'Bullets fly over the river, not through a mountain. You cannot see behind a mountain.',
      'An old saved game does not fit the new map: you start over.',
    ],
  },
  {
    versie: '0.25.0',
    nl: [
      'Je kamp wordt bewaard: bij het begin van elke dag en nacht, bij pauze en als je de app sluit.',
      'Bij het openen kies je "Verder spelen" of "Nieuw spel". Een nacht begint bij verder spelen opnieuw.',
    ],
    en: [
      'Your camp is saved: at the start of every day and night, when you pause and when you close the app.',
      'When you open the game, choose "Continue" or "New game". A night starts over when you continue.',
    ],
  },
  {
    versie: '0.24.2',
    nl: ['Tik op het versienummer op het pauzebord: dan zie je wat er nieuw is.'],
    en: ['Tap the version number on the pause board to see what is new.'],
  },
  {
    versie: '0.24.1',
    nl: [
      'Overlevenden die niet vechten, rennen weg als een zombie ze slaat. Zombies en overlevenden lopen om gebouwen heen als ze vastzitten.',
      'Kogels pakken of je hakbijl afgeven kan alleen als je bij het gebouw staat. Bij het kiezen van een werker zie je waar hij al werkt.',
      'Kogels gaan over de opslag heen. Kleine fouten opgelost.',
    ],
    en: [
      'Survivors who do not fight now run away when a zombie hits them. Zombies and survivors walk around buildings when they get stuck.',
      'Taking bullets or handing over your hatchet only works when you stand at the building. When choosing a worker you see where he already works.',
      'Bullets fly over the woodpile. Small fixes.',
    ],
  },
  {
    versie: '0.24.0',
    nl: [
      'Herstellen: breng stammen naar een beschadigde muur, tent of gebouw. Bouwers in de werkplaats herstellen ook.',
      'Schade zie je aan donker hout met scheuren. Bij het bouwen zie je waar de ingang van een gebouw is.',
      'De eerste hakbijl vind je al op dag 1.',
    ],
    en: [
      'Repairing: bring logs to a damaged wall, tent or building. Builders in the workshop repair too.',
      'Damage shows as dark, cracked wood. When building you see where the entrance is.',
      'You find your first hatchet on day 1.',
    ],
  },
  {
    versie: '0.23.1',
    nl: ['Een tik op het wapenvakje wisselt meteen van wapen, ook bij de start.'],
    en: ['A tap on the weapon slot switches weapons right away, also at the start.'],
  },
  {
    versie: '0.23.0',
    nl: [
      'Geef overlevenden een naam. Houthakkers dragen stammen en hebben elk hun eigen bijl nodig.',
      'Lappen gaan in de opslag. In de wapenkamer kies je met een schuifbalk hoeveel kogels je meeneemt.',
      'Kogels gaan niet door tenten en gebouwen. Fakkels geven meer licht.',
    ],
    en: [
      'Give survivors a name. Woodcutters carry logs and each need their own hatchet.',
      'Rags go into the woodpile. In the armory a slider sets how many bullets you take.',
      'Bullets do not go through tents and buildings. Torches give more light.',
    ],
  },
  {
    versie: '0.22.0',
    nl: ['Op het pauzebord staat een knop "Feedback": stuur je ideeën en opmerkingen.'],
    en: ['The pause board has a "Feedback" button: send us your ideas and comments.'],
  },
  {
    versie: '0.21.0',
    nl: [
      'Taken: houthakkershut, werkplaats, barak en verzamelpost. Zet overlevenden aan het werk.',
      'Hakbijlen en pistolen vind je nu ook als buit.',
    ],
    en: [
      'Jobs: woodcutter hut, workshop, barracks and scavenger post. Put survivors to work.',
      'Hatchets and pistols can now be looted too.',
    ],
  },
  {
    versie: '0.20.0',
    nl: ['Het kampvuur herstelt overdag vanzelf een beetje; met een stam maak je het weer vol.', 'Elke zombie laat een lap achter, en je vindt meer kogels.'],
    en: ['The campfire slowly recovers by day; a log fills it back up.', 'Every zombie drops a rag, and you find more bullets.'],
  },
  {
    versie: '0.19.1',
    nl: ['Het spel is er nu ook in het Engels (knop op het pauzebord).', 'Meer fakkels op de muur. Het spel is zuiniger.'],
    en: ['The game is now also in English (button on the pause board).', 'More torches on the wall. The game uses less battery.'],
  },
  {
    versie: '0.19.0',
    nl: ['Fakkels: zet ze los neer of krijg ze op je muur. Ze geven licht en lokken zombies.', 'Een stuk muur kost nu ook een lap.'],
    en: ['Torches: place them anywhere or get them on your wall. They give light and lure zombies.', 'A piece of wall now also costs a rag.'],
  },
  {
    versie: '0.18.2',
    nl: ['Bouwen werkt prettiger: draaien met twee vingers, en je raakt een tekening niet meer kwijt.'],
    en: ['Building feels better: rotate with two fingers, and you no longer lose a blueprint.'],
  },
  {
    versie: '0.18.1',
    nl: ['De poort: overdag open, \'s nachts dicht. Overlevenden lopen door de poort.'],
    en: ['The gate: open by day, closed at night. Survivors walk through it.'],
  },
  {
    versie: '0.18.0',
    nl: [
      'Om de paar nachten komen er nieuwe overlevenden naar het vuur. De wapenkamer bewaart je kogels.',
      'Stuur overlevenden op de muur naar een plek. Gebouwen plaatsen gaat soepel.',
    ],
    en: [
      'Every few nights new survivors come to the fire. The armory stores your bullets.',
      'Send survivors on the wall to a spot. Placing buildings is smooth.',
    ],
  },
  {
    versie: '0.17.0',
    nl: ['Overlevenden verdedigen \'s nachts het kamp: op de muur of bij hun tent.'],
    en: ['Survivors defend the camp at night: on the wall or at their tent.'],
  },
  {
    versie: '0.16.0',
    nl: ['Muren zijn dikker: via trappen loop je erop en schiet je eroverheen.'],
    en: ['Walls are thicker: climb the stairs, walk on top and shoot over them.'],
  },
  {
    versie: '0.15.1',
    nl: ['Nieuwe icoontjes. De held houdt zelf twee blikjes eten bij zich.'],
    en: ['New icons. The hero keeps two cans of food with him.'],
  },
  {
    versie: '0.15.0',
    nl: ['De proviandkist bij het vuur bewaart het eten. Een hongerbalk laat zien wanneer iemand moet eten.'],
    en: ['The supply crate by the fire stores the food. A hunger bar shows when someone needs to eat.'],
  },
  {
    versie: '0.14.0',
    nl: ['Rekruteer overlevenden voor je tenten. Draai gebouwen met twee vingers.'],
    en: ['Recruit survivors for your tents. Rotate buildings with two fingers.'],
  },
  {
    versie: '0.13.2',
    nl: ['Rustiger kampvuur en zachtere muziek. Kleine fouten opgelost.'],
    en: ['A calmer campfire and softer music. Small fixes.'],
  },
  {
    versie: '0.13.1',
    nl: ['Betere geluiden en overdag een rustig muziekje (knop "Muziek").'],
    en: ['Better sounds and calm music by day ("Music" button).'],
  },
  {
    versie: '0.13.0',
    nl: ['Het spel heeft nu geluid.'],
    en: ['The game now has sound.'],
  },
  {
    versie: '0.12.1',
    nl: ['Rustiger bovenin het scherm. De dag duurt 5 minuten. Kleine fouten opgelost.'],
    en: ['A calmer top of the screen. A day lasts 5 minutes. Small fixes.'],
  },
  {
    versie: '0.12.0',
    nl: ['Loot lappen van zombies en maak er een tent van.'],
    en: ['Loot rags from zombies and make a tent from them.'],
  },
  {
    versie: '0.11.0',
    nl: ['Honger: de held moet eten. Tellers bovenin op één rij.'],
    en: ['Hunger: the hero has to eat. Counters at the top in one row.'],
  },
  {
    versie: '0.10.1',
    nl: ['Een snelheidstest in het testmenu.'],
    en: ['A speed test in the test menu.'],
  },
  {
    versie: '0.10.0',
    nl: ['Je eigen tent naast het vuur. Loot eten van zombies.'],
    en: ['Your own tent next to the fire. Loot food from zombies.'],
  },
  {
    versie: '0.1 - 0.9',
    nl: [
      'Het begin: overleef de nacht bij het kampvuur, schiet zombies en loot hun spullen.',
      'Daarna: bomen hakken, hout dragen, een opslag en muren bouwen, en levels voor de held.',
    ],
    en: [
      'The start: survive the night by the campfire, shoot zombies and loot their stuff.',
      'Then: chopping trees, carrying wood, building a woodpile and walls, and levels for the hero.',
    ],
  },
];
