# Diepte

Een rustige 3D-duikgame. Je bent alleen in een enorme oceaan, ontdekt vissen en zoekt je weg naar de bodem, tien kilometer lager.

![De vier zones: rif, schemering, middernacht en afgrond](docs/zones.jpg)

## Spelen

Je hebt [Node.js](https://nodejs.org) 22 of nieuwer nodig.

```bash
npm install
```

```bash
npm run dev
```

`npm run build` maakt één bestand, `dist/index.html`. Dat opent met een dubbelklik, zonder server en zonder internet.

## Besturing

| Actie | Toetsenbord en muis | Alleen trackpad | Gamepad |
| --- | --- | --- | --- |
| Kijken | muis | vinger bewegen | rechterstick |
| Vooruit | `W` of muisknop ingedrukt | klik vasthouden | linkerstick |
| Achteruit, opzij | `S`, `A`, `D` | | linkerstick |
| Omhoog, omlaag | `Spatie`, `C` | scrollen met twee vingers | triggers |
| Sprint | `Shift` | dubbelklik en vasthouden | A of R1 |
| Lamp | `F` of rechtermuisknop | tik met twee vingers | X of Y |
| Logboek | `Tab` | | View |
| Pauze | `Esc` | | Menu |
| Framerate, draw calls en diepte | `F3` (op een MacBook meestal `fn` + `F3`) | | |

## Hoe het werkt

- **Ontdekken.** Zwem rustig naar een dier toe en blijf in de buurt. De gloed op het dier laat zien hoe ver je bent. Schuwe soorten vluchten als je haast maakt. Er zijn 23 soorten; vier daarvan zijn echt zeldzaam.
- **Druk.** Dieper dan je pak aankan vernauwt het beeld, barst je masker en versnellen adem en hartslag. Net te diep houd je ruim twintig tellen vol, veel te diep ongeveer zes.
- **Heiligdommen.** Vijf ontdekte soorten uit een zone wekken het heiligdom van die zone. Je pak kan dan een zone dieper, en dat zie je aan de lichtbanden en het langere lint.
- **Gevaar.** De haai cirkelt en valt uit in een rechte lijn: sprint opzij. De reuzeninktvis komt op je lamp af: doe hem uit. In de afgrond zwemt iets kolossaals: lamp uit of dekking achter een ruïne.
- **Falen** bestaat niet. Je drijft terug naar het laatste rustpunt en houdt alles wat je ontdekte. Opslaan gaat vanzelf, in de browser.
- **Verdwaald?** Na een halve minuut dwalen wijst een sliert oplichtend plankton de weg.

## Keuzes

- **Samengedrukte diepte.** De wereld is 445 meter diep in zwemafstand; de dieptemeter rekent dat om naar 10.900 meter.
- **Eén doorlopende wereld.** Het terrein is een afstandsveld dat bij het laden wordt berekend. Daardoor zijn grotten, bogen en overhangen mogelijk, zonder laadschermen onderweg.
- **Alles in code.** Modellen, texturen, animaties, muurschilderingen en geluid ontstaan bij het opstarten. De enige bibliotheek is Three.js.
- **Verzamelde lichtjes.** Elke ontdekte soort geeft een lichtje dat met je meezwemt. Het is een woordloze teller, en het einde bouwt erop voort.
- **Grote dieren in het logboek.** De haai, de reuzeninktvis en de Slaper krijgen een plek na een ontmoeting, maar tellen niet mee voor de heiligdommen.
- **Geen waarschuwing in beeld.** Gevaar kondigt zich aan met een lage toon, vluchtende vissen en donkerder water. Alleen bij de eerste keer verschijnt een korte toetshint.
- **60 beelden per seconde.** Op een 120 Hz-scherm tekent de game elk tweede beeld, omdat een vast ritme rustiger oogt. Zakt de framerate, dan gaan resolutie, randverzachting en deeltjes in zes standen omlaag.

## Testmodus

Zet `?debug` achter het adres (`http://localhost:5173/?debug`, of `index.html?debug`). Pas op: springen overschrijft je opgeslagen voortgang.

| Toets | Effect |
| --- | --- |
| `1` t/m `4` | naar een zone, met het juiste pak |
| `5` | naar het hart op de bodem, vlak voor het einde |
| `N` | alle soorten van deze zone ontdekken |
| `G` | onkwetsbaar aan of uit |
| `T` | gevaar oproepen |

## Automatisch testen

`tools/bot.js` speelt de game zoals een speler: kijken, zwemmen, sprinten en de lamp. Playwright zit niet in de afhankelijkheden; installeer het los of wijs het aan met `PW=/pad/naar/playwright`.

```bash
npm run dev -- --port 5199
```

```bash
node tools/play.mjs /tmp/uit tools/test.mjs
```

```bash
node tools/play.mjs /tmp/uit tools/full.mjs
```

`test.mjs` controleert de regels (geheimen, rustpunten, druk, lichtspoor, opslag). `full.mjs` speelt van begin tot eind.

## Indeling van de code

| Map | Inhoud |
| --- | --- |
| `src/core` | wiskunde, invoer, opslag en geluid |
| `src/render` | materialen, water en licht, schermeffecten, lichtdeeltjes |
| `src/geo` | het gereedschap waarmee alle modellen worden gebouwd |
| `src/world` | indeling van de wereld, terrein, planten, bouwwerken, muurschilderingen, routes |
| `src/player` | duiker, zwemgevoel en camera |
| `src/creatures` | soortenlijst, modellen, gedrag en de drie bedreigingen |
| `src/game` | spelregels, interface, logboek en slot |

Wil je iets bijstellen? `src/world/layout.ts` bevat alle plekken, `src/creatures/species.ts` alle soorten, en bovenin `src/player/player.ts` staan de zwemsnelheden.
