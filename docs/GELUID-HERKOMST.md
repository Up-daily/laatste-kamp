# Herkomst van de geluiden

Alle opnames en muziek in het spel hebben de licentie **CC0** (publiek domein): vrij te gebruiken, ook commercieel,
zonder voorwaarden en zonder naamsvermelding. Geen geluid uit films of bekende spellen.
De andere geluiden (schot, bijl, hakken, vallende boom, geraakt, vondst, bouwen, eten, "Level up!", dag en nacht,
een overlevende die zich aansluit (sinds 0.14.0), en de terugval voor mes, looten en sterven) zijn met code gemaakt (`src/systemen/geluidMaker.ts`) en hebben geen bron
van buiten.

Omzetten (sinds 0.13.2): eerst met ffmpeg naar mono 16-bit WAV (22050 metingen per seconde, het vuur 16000), daarna met
`scripts/geluid-omzetten.mjs` ingekort, op gelijke sterkte gezet en ingepakt in het kleine formaat `.kgl`.
De muziek is met ffmpeg omgezet naar mono mp3 van 56 kbit/s (van 1,9 MB naar 0,65 MB).

| Bestand (public/geluid/) | Wat in het spel | Origineel bestand | Bron (site) | Maker | Licentie |
|---|---|---|---|---|---|
| `kreun-16.kgl` | Zombie kreunt | `zombie-16.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-17.kgl` | Zombie kreunt | `zombie-17.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-18.kgl` | Zombie kreunt | `zombie-18.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-21.kgl` | Zombie kreunt (sinds 0.37.0 ook, samen met `kreun-16.kgl`, de brul van de baas: dezelfde opname veel lager afgespeeld; geen nieuw bestand) | `zombie-21.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `dood-5.kgl` | Zombie sterft (doodskreet) | `zombie-5.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `dood-11.kgl` | Zombie sterft (doodskreet) | `zombie-11.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `dood-24.kgl` | Zombie sterft (doodskreet) | `zombie-24.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `mes-1.kgl` | Messlag (zwiep) | `swish-1.wav` uit `swishes.zip` | OpenGameArt: https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| `mes-2.kgl` | Messlag (zwiep) | `swish-2.wav` uit `swishes.zip` | OpenGameArt: https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| `looten-1.kgl` | Looten (zacht geritsel van stof, sinds 0.14.0) | `rustling.ogg` ("Fabric Rustling"), stuk 7,75 tot 8,6 s | OpenGameArt: https://opengameart.org/content/fabric-rustling | Iochi Glaucus | CC0 |
| `looten-2.kgl` | Looten (zacht geritsel van stof) | `rustling.ogg`, stuk 18,5 tot 19,25 s | OpenGameArt: https://opengameart.org/content/fabric-rustling | Iochi Glaucus | CC0 |
| `looten-3.kgl` | Looten (zacht geritsel van stof) | `rustling.ogg`, stuk 16,55 tot 17,2 s | OpenGameArt: https://opengameart.org/content/fabric-rustling | Iochi Glaucus | CC0 |
| `vuur.kgl` | Kampvuur (naadloze lus) | `fire.wav` ("Fireplace Sound loop") | OpenGameArt: https://opengameart.org/content/fireplace-sound-loop | PagDev | CC0 |
| `muziek-dag.mp3` | Muziek overdag | `GameMusic_ForestTheme_24.mp3` ("Dark Forest Theme") | OpenGameArt: https://opengameart.org/content/dark-forest-theme | cynicmusic (voor het spel Pixelsphere) | CC0 |

Niet meer in gebruik: `fire-1.wav` van AntumDeluge (https://opengameart.org/content/fire-crackling, CC0), het kampvuur
van 0.13.1 (te lomp geknetter).

Niet meer in gebruik: het met code gemaakte lootgeluid als eerste keus (sinds 0.14.0 alleen nog terugval als de
opnames ontbreken; het was te lomp).

Gecontroleerd op 18 december 2026: op elke pagina hierboven staat bij "License(s)" alleen CC0 (ook "Fabric
Rustling", gecontroleerd voor 0.14.0).
