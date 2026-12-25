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
- **Kleine raadsels.** Vijftien soorten laten zich pas echt zien als je iets doet: stil hangen, meezwemmen, de lamp aan of juist uit, een rol maken, of op hun rug gaan liggen. De tip staat in het logboek, bij het silhouet.
- **Druk.** Dieper dan je pak aankan vernauwt het beeld, barst je masker en versnellen adem en hartslag. Net te diep houd je ruim twintig tellen vol, veel te diep ongeveer zes. Je lint wijst dan naar het heiligdom dat je pak sterker maakt.
- **Heiligdommen.** Vijf ontdekte soorten uit een zone wekken het heiligdom van die zone. Per soort gaat er een steen branden, met een lichtstraal die je van ver ziet. Je pak kan dan een zone dieper, en dat zie je aan de lichtbanden en het langere lint.
- **Meeliften.** Manta's, de bultrug en de lantaarndrager nemen je mee als je rustig op hun rug gaat liggen. Stromingen (dunne lichte strepen in het water) brengen je snel verder. Laat los met `Shift` of `Spatie`; na een tijdje zet het dier je zelf af.
- **Gevaar.** De haai cirkelt en valt uit in een rechte lijn: sprint opzij. De reuzeninktvis komt op je lamp af: doe hem uit. In de afgrond zwemt iets kolossaals: lamp uit of dekking achter een ruïne.
- **Het laatste.** Bij het hart op de bodem wacht iets wat je niet kunt bevechten. Ontwijk het, en geef het daarna wat het zoekt. Wie de game al had uitgespeeld, komt het alsnog tegen.
- **Falen** bestaat niet. Je drijft terug naar het laatste rustpunt en houdt alles wat je ontdekte. Opslaan gaat vanzelf, in de browser.
- **Verdwaald?** Na een halve minuut dwalen wijst een sliert oplichtend plankton de weg.

## Keuzes

- **Samengedrukte diepte.** De wereld is 445 meter diep in zwemafstand; de dieptemeter rekent dat om naar 10.900 meter.
- **Eén doorlopende wereld.** Het terrein is een afstandsveld dat bij het laden wordt berekend. Daardoor zijn grotten, bogen en overhangen mogelijk, zonder laadschermen onderweg.
- **Wat stevig oogt, is stevig.** De duiker botst op de echte vorm van bouwwerken, wrakken en het skelet, op koraal, sponzen, waaiers en paddenstoelen, en op dieren groter dan een hand. Je glijdt eromheen, en dieren wijken zelf ook een beetje. Kelp, gras en dunne sprieten zijn zacht en buigen weg; de lichtbundels zijn licht. De camera en de vissen gebruiken eenvoudiger vormen, want dat scheelt rekenwerk.
- **Code en Blender samen.** De wereld, de scholen, de lichtgevende dieren, muurschilderingen, animaties en geluid ontstaan bij het opstarten in code. Tien modellen die je van dichtbij ziet komen uit Blender (zie onderaan). De enige bibliotheek is Three.js.
- **Verzamelde lichtjes.** Elke ontdekte soort geeft een lichtje dat met je meezwemt. Het is een woordloze teller, en het einde bouwt erop voort.
- **Grote dieren in het logboek.** De haai, de reuzeninktvis en de Slaper krijgen een plek na een ontmoeting, maar tellen niet mee voor de heiligdommen.
- **Het monster versla je niet, je stelt het gerust.** Het pakt licht omdat het bang is in het donker. Elke uitval kun je ontwijken door opzij te sprinten, of door stil te hangen met de lamp uit. Daarna is het even versuft en krijgt het zijn licht terug door het aan te kijken. Wat je teruggaf, blijft bewaard als je flauwvalt.
- **Eén muziekthema.** Elke zone voegt een laag toe aan dezelfde melodie. Pas bij het slot hoor je haar helemaal.
- **Eén schaduwkaart.** Boven volgt hij de zon, beneden de duiklamp. Planten werpen hun schaduw met een eenvoudiger model, en alleen in de buurt.
- **Geen waarschuwing in beeld.** Gevaar kondigt zich aan met een lage toon, vluchtende vissen en donkerder water. Alleen bij de eerste keer verschijnt een korte toetshint.
- **60 beelden per seconde.** Op een 120 Hz-scherm tekent de game elk tweede beeld, omdat een vast ritme rustiger oogt. Zakt de framerate, dan gaan resolutie, randverzachting, schaduwen, lichtbundel en deeltjes in zes standen omlaag.

## Testmodus

Zet `?debug` achter het adres (`http://localhost:5173/?debug`, of `index.html?debug`). Pas op: springen overschrijft je opgeslagen voortgang.

| Toets | Effect |
| --- | --- |
| `1` t/m `4` | naar een zone, met het juiste pak |
| `5` | naar het hart op de bodem |
| `6` | vlak voor het monster |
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

| Script | Controleert |
| --- | --- |
| `test.mjs` | geheimen, rustpunten, druk, lichtspoor, automatische kwaliteit |
| `botsen.mjs` | bouwwerken, koraal en dieren houden je tegen, en je zit nergens vast |
| `wonders.mjs` | raadsels, meeliften, stromingen en de grote momenten |
| `dover.mjs` | het monster: eerlijk, te winnen, netjes na flauwvallen of weggaan |
| `pad.mjs` | gamepad, ook in de menu's |
| `full.mjs` | de hele game, van begin tot eind |

## Indeling van de code

| Map | Inhoud |
| --- | --- |
| `src/core` | wiskunde, invoer, opslag en geluid |
| `src/render` | materialen, water en licht, schaduwen, lampbundel, schermeffecten, lichtdeeltjes |
| `src/geo` | het gereedschap waarmee alle modellen worden gebouwd |
| `src/world` | indeling van de wereld, terrein, planten, bouwwerken, muurschilderingen, routes, stromingen |
| `src/player` | duiker, zwemgevoel en camera |
| `src/creatures` | soortenlijst, modellen, gedrag, de drie bedreigingen en het monster |
| `src/game` | spelregels, interface, logboek, grote momenten, het gevecht en het slot |

Wil je iets bijstellen? `src/world/layout.ts` bevat alle plekken, `src/creatures/species.ts` alle soorten, en bovenin `src/player/player.ts` staan de zwemsnelheden.

## Modellen uit Blender

Wat je van dichtbij ziet komt uit Blender: de duiker, het monster, de bultrug, de witpunthaai, de reuzeninktvis, de hengelvis, de manta, de zeeschildpad, de maanvis en de achtergelaten duikhelm. De rest (wereld, scholen, kwallen, kleine dieren) maakt het spel zelf in code; dat is klein, snel en past bij dieren die je alleen in groepen of als licht ziet.

Per model staan er vier bestanden in `blender/uit`: een `.bin` (vorm, skelet, zwembeweging) en drie texturen (kleur, reliëf, glans). `src/render/assets.ts` pakt ze uit bij het laden. Ze zitten in hetzelfde HTML-bestand, dus ook dan is er geen internet nodig.

- `python blender/dieren/<naam>.py <werkmap> [maat]` maakt een model opnieuw. Met `klei` erachter krijg je alleen een snelle weergave van de vorm, met `verf` wordt alleen de kleur opnieuw gemaakt.
- `blender/gereedschap.py` is de gedeelde gereedschapskist: zachte vormen optellen, er een net van maken, vereenvoudigen, bakken, schilderen en wegschrijven.
- `python blender/keur.py` controleert alle modellen op gaten en omgeklapte vlakken. Draai dit na elke nieuwe versie.
- `blender/duiker/maak.sh <werkmap>` maakt de duiker opnieuw; `naar_blend.py` maakt er een net `.blend`-bestand van.
- Nodig: Python 3.13 met `bpy numpy scipy scikit-image pillow`.
- `tools/kijk.mjs` zet modellen in het spel voor de camera, bijvoorbeeld `JOB=duiker.dicht,manta.schuin,dover.bek,relic.0`.

![Modellen in het spel](docs/modellen.jpg)
