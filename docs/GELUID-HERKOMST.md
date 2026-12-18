# Herkomst van de geluiden

Alle opnames en muziek in het spel hebben de licentie **CC0** (publiek domein): vrij te gebruiken, ook commercieel,
zonder voorwaarden en zonder naamsvermelding. Geen geluid uit films of bekende spellen.
De andere geluiden (schot, bijl, hakken, vallende boom, geraakt, sterven, looten, vondst, bouwen, eten, "Level up!",
dag en nacht) zijn met code gemaakt (`src/systemen/geluidMaker.ts`) en hebben geen bron van buiten.

De opnames zijn omgezet met `scripts/geluid-omzetten.mjs`: naar mono, 22050 metingen per seconde, ingekort,
op gelijke sterkte gezet en ingepakt in het kleine formaat `.kgl`. De muziek is het originele mp3-bestand.

| Bestand (public/geluid/) | Wat in het spel | Origineel bestand | Bron (site) | Maker | Licentie |
|---|---|---|---|---|---|
| `kreun-16.kgl` | Zombie kreunt | `zombie-16.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-17.kgl` | Zombie kreunt | `zombie-17.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-18.kgl` | Zombie kreunt | `zombie-18.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `kreun-21.kgl` | Zombie kreunt | `zombie-21.wav` uit `zombies.zip` | OpenGameArt: https://opengameart.org/content/zombies-sound-pack | artisticdude | CC0 |
| `mes-1.kgl` | Messlag (zwiep) | `swish-1.wav` uit `swishes.zip` | OpenGameArt: https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| `mes-2.kgl` | Messlag (zwiep) | `swish-2.wav` uit `swishes.zip` | OpenGameArt: https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| `vuur.kgl` | Kampvuur (lus) | `fire-1.wav` | OpenGameArt: https://opengameart.org/content/fire-crackling | AntumDeluge | CC0 |
| `muziek-dag.mp3` | Muziek overdag | `GameMusic_ForestTheme_24.mp3` ("Dark Forest Theme") | OpenGameArt: https://opengameart.org/content/dark-forest-theme | cynicmusic (voor het spel Pixelsphere) | CC0 |

Gecontroleerd op 18 december 2026: op elke pagina hierboven staat bij "License(s)" alleen CC0.
