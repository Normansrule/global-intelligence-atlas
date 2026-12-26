<div align="center">

<a href="https://normansrule.github.io/global-intelligence-atlas/app/"><img src="site/docs-media/hero-globe.webp" alt="The Global Intelligence Atlas (GIA) globe turning on a deep-blue field: dawn sweeps across the Americas, city lights glow on the night side, clouds, rain bands and thunderstorms with lightning drift over the Atlantic, the Amazon and the Congo, fires glow orange in Africa and South America, and the line between day and night stays put while the Earth turns under the Sun" width="100%" /></a>

<h1>Global Intelligence Atlas</h1>

<h3>The world right now, counted.</h3>

<p>A live 3D Earth you can spin, click and learn from.<br/>Storms, earthquakes, flights, ships, satellites, launches, cables and ports: click any of them for the whole story.<br/><b>In your browser or as a desktop app. No account, no key, no server, and it keeps working offline.</b></p>

<p align="center">
<a href="https://normansrule.github.io/global-intelligence-atlas/app/"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-web-light.svg" /><img src="site/docs-media/btn-web-dark.svg" alt="Launch the atlas in your browser" width="300" /></picture></a>
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-windows-light.svg" /><img src="site/docs-media/btn-windows-dark.svg" alt="Download for Windows" width="220" /></picture></a>
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-macos-light.svg" /><img src="site/docs-media/btn-macos-dark.svg" alt="Download for macOS" width="220" /></picture></a>
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-linux-light.svg" /><img src="site/docs-media/btn-linux-dark.svg" alt="Download for Linux" width="220" /></picture></a>
</p>

<sub><a href="https://normansrule.github.io/global-intelligence-atlas/">Website</a> · <a href="#-get-the-app">Install it from the browser, or which download to pick</a></sub>

[![Version](https://img.shields.io/badge/version-2.96.0-1f4e9c)](CHANGELOG.md)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)
[![Deploy to Pages](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/pages.yml/badge.svg)](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/pages.yml)
[![Tests](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/tests.yml/badge.svg)](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/tests.yml)
[![Desktop build](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/desktop.yml/badge.svg)](https://github.com/Normansrule/global-intelligence-atlas/actions/workflows/desktop.yml)
[![Roadmap](https://img.shields.io/badge/roadmap-8_of_12_done-2e6a3c)](#-progress)
![No server](https://img.shields.io/badge/server-none-2e6a3c)
![No API keys required](https://img.shields.io/badge/API_keys-none_required-2e6a3c)

<table>
<tr>
<td align="center" width="20%"><h2>76</h2>layers in 11 groups</td>
<td align="center" width="20%"><h2>160+</h2>live and open sources</td>
<td align="center" width="20%"><h2>29</h2>kinds of thing to click for the whole story</td>
<td align="center" width="20%"><h2>15</h2>lessons, 6 tours, 1 quiz</td>
<td align="center" width="20%"><h2>0</h2>accounts, keys or servers</td>
</tr>
</table>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="site/docs-media/layers-light.svg" />
  <img src="site/docs-media/layers-dark.svg" alt="The layers of the atlas scrolling past as labelled chips, each with its colour: air quality, US weather warnings, live flights, earthquakes, ships, rocket launches, wildlife, satellites, undersea cables, landmarks and the rest" width="100%" />
</picture>

[What's new](#-new-in-v248-aircraft-that-look-like-real-ones) · [Get the app](#-get-the-app) · [Click anything](#-click-anything) · [At a glance](#-at-a-glance) · [Web or desktop](#-web-app-and-desktop-app) · [Gallery](#-gallery) · [Features](#-features) · [Design](#-design) · [Progress](#-progress) · [How it works](#-how-it-works) · [Run it](#-run-it-yourself) · [References](#-data-and-references) · [Credits](#-credits) · [Changelog](CHANGELOG.md)

<sub>Global Intelligence Atlas (GIA) is built on the basis of <a href="https://github.com/koala73/worldmonitor">World Monitor</a> by Elie Habib.</sub>

</div>

---

## 🌫️ New in v2.96: Smoke and dust forecast

<p align="center"><img src="site/docs-media/v296-smoke.jpg" alt="The smoke and dust forecast over Africa, the Middle East and Asia on 25 December 2026: sand-coloured Saharan dust and red and purple haze over northern India, with the time slider under the layer and one place's four-day chart (live forecast)" width="880"></p>

- **Smoke and dust forecast:** turn on **Smoke and dust forecast** (Layers) and press Play to watch smoke, haze and desert dust move over the next four days.
- **Worst places:** pins mark the worst spots; click one for four days of bars and what it means for being outside.

## ⚔️ New in v2.95: Conflicts and AI data centres from open data

<p align="center"><img src="site/docs-media/v295-conflicts.jpg" alt="The globe over Ukraine and the Middle East with two conflict zones outlined in red and two watch regions marked with an eye; the Conflict zones card for Ukraine: Donetsk and Zaporizhzhya shows its area, high intensity, the parties and the line saying the outline is drawn around the deadly events the Uppsala Conflict Data Program recorded from 1 January to 30 November 2026, not a front line" width="900"></p>

- **Conflict zones and watch regions** now come from the deadly events the Uppsala Conflict Data Program (UCDP) records each month: zones are outlined around the last 12 months of events, and the watch regions are the 30 provinces with the most deaths in the last 90 days, marked rising or falling.
- **AI data centres** come from Epoch AI's list, with chips, power and cost, placed from each street address with OpenStreetMap. Ten of the twelve layers that began with World Monitor's lists now have open data; About → **Datasets** still switches back.

## ⬆️ New in v2.94: The desktop app updates itself

<p align="center"><img src="site/docs-media/v294-update.jpg" alt="The Updates card in the desktop app: version 2.95.0 is ready, with its release date, its notes, a line saying the download is checked against the app's signature key, and an Install and restart button (made with a test answer)" width="880"></p>

- **Signed updates:** the desktop app checks once a day for a newer release and offers **Install and restart** (About → **Check for updates**). It installs only a release signed with the owner's key, which is switched on once with the steps in `HANDOFF.md` section 5.

## 🩺 New in v2.92: Every source checked, live

<p align="center"><img src="site/docs-media/v292-checks.jpg" alt="The Data health panel beside the globe after Check every source now: space weather checks passing with what NOAA's answers held, the three-day geomagnetic forecast failing, and US airport delays marked as read by the live-data job (made from test answers)" width="880"></p>

- **Check every source now:** Tools → **Data health** asks every service the atlas reads for a small live answer and reads it with the same code that draws the layer, so a changed format shows as failing, not only a service that is down.
- **Fresher live data:** the live-data job starts its next run itself, so planes, ships and the rest stay minutes old instead of hours, and air quality is read again.

## 🎯 New in v2.91: Simulators and tools, one step away

<p align="center"><img src="site/docs-media/v291-simulate.jpg" alt="The new Simulate section open beside the globe: large cards for Nuclear blast, Asteroid impact and Outbreak spread, then eclipses, quake replay, docking with the ISS and the time machine" width="900" /></p>

- **Simulate (K):** the nuclear blast, the asteroid and the outbreak have their own section on the side bar.
- **Find a tool:** a search box and your recent tools at the top of Tools; Ctrl+K finds every tool, by other names too.
- **Links:** `app/?tool=nuke` opens a simulator straight away.

## 🌊 New in v2.90: River levels and flood gauges

<p align="center"><img src="site/docs-media/v290-rivers.jpg" alt="River levels and floods over the south-eastern United States on 24 December 2026: gauges coloured by flood category, with the Choctawhatchee River at Caryville in minor flood and forecast to reach moderate flood, its card showing the hydrograph, flood stages and record crests" width="880"></p>

- **River levels and floods:** turn on **River levels and floods** (Layers) to see about 12,000 US river gauges coloured by flood category, with rivers forecast to flood shown before they do.
- **Every gauge explained:** click one for the level now, rising or falling, how far it is from flood stage, a hydrograph with the forecast, the expected crest and the record floods.

## 🛬 New in v2.89: US airport delays

<p align="center"><img src="site/docs-media/v289-delays.jpg" alt="The US airport delays layer over the United States at night: a pulsing red ground stop at Atlanta and departure delays at Chicago O'Hare, with Atlanta's card explaining the ground stop in plain words (made from a test document)" width="880"></p>

- **US airport delays:** turn on **US airport delays** (Layers) to see where the FAA is holding or slowing traffic: ground stops, ground delay programs, delays, closures and deicing.
- **Plain words:** click an airport for how long, why and until when.

## ☀️ New in v2.88: Space weather now

<p align="center"><img src="site/docs-media/v288-spaceweather.jpg" alt="The Space weather now card beside the globe: radio blackouts R2, radiation storm S1 and geomagnetic storm G2, the solar wind and the Sun's X-rays, with the sunlit side of the Earth shaded where shortwave radio fades (made from test readings)" width="880"></p>

- **Space weather now:** turn on **Space weather now** (Layers) for NOAA's radio blackout, radiation storm and geomagnetic storm levels in plain words, the solar wind, solar flares and the three-day outlook.
- **On the globe:** the sunlit side is shaded during a radio blackout and the polar caps during a radiation storm.

## 🅿️ New in v2.87: Car parks, how busy shops and town centres are

<p align="center"><img src="site/docs-media/v287-car-parks.jpg" alt="Car parks round Strasbourg and Baden-Württemberg on the globe on 23 December 2026 at night, each a P symbol with how full it is: Rivetoile shopping centre 7 % and Westarkaden 0 %, counted live; Korb marked with a question mark because its count is 4 hours old; Pforzheim station with no count" width="880"></p>

- **Car parks:** about 800 car parks that count their own cars (Germany, Switzerland, Strasbourg, Ghent, Hong Kong), from empty (green) to full (red). Layers, Economy, **Car parks: how full**.
- **Against usual:** each card shows how full the car park usually is at this hour of this weekday, this week against last, and its usual week; the panel ranks towns by their shopping car parks, and big swings appear in the Outlook under Business.
- **Honest:** measured counts, estimates (from three or more counted car parks of the same kind nearby) and unknown car parks are always marked apart; old counts are greyed. For car parks with no counter, compare them from above at different dates.
## ⛰️ New in v2.86: Elevation profile on measured lines

<p align="center"><img src="site/docs-media/v286-profile.jpg" alt="A line measured from Nice to Corsica, with the Measure card showing its elevation profile: the sea floor dropping to about 2,700 metres below the Mediterranean, then the mountains of Corsica rising to about 2,500 metres" width="880"></p>

- **Elevation profile:** press **M** (Measure), click two points, and the card draws the ground under the line and the sea floor where it crosses water, with the highest and lowest points, climb, descent and slope.
- **Read any point:** move along the chart to read the height there and see the spot on the globe.

## 🔭 New in v2.85: The Outlook, what may happen next

- **Outlook:** press <kbd>E</kbd> for what may happen next in the world, each with its chance, its date and who says so: prediction markets (Polymarket, Manifold), the Metaculus forecasters, the VIEWS conflict model, the IMF, NOAA space weather, the National Hurricane Center, launch weather and the elections ahead.
- **On the globe:** a pin for every forecast with a place, in the colour of its kind and bigger when likelier; click one for how the number is made and the source.
- **Honest odds:** only published chances, side by side when sources disagree; the one estimate of the Atlas's own (aftershocks after a big quake) says how it is made.

## ✈️ New in v2.84: Company jets, and trips that might hint at a deal

<p align="center"><img src="site/docs-media/v284-company-jets.jpg" alt="The Company jets panel beside the globe, with test data: a note that this is speculation, then a possible deal hint, Berkshire Hathaway with Occidental Petroleum, marked worth a look, with its evidence: two trips by Occidental's jet to Omaha, 8 km from Berkshire's head office, and Berkshire's own jet at the same airport within a day" width="880"></p>

- **Company jets:** jets that the public aircraft register ties to 63 large listed companies (never trusts or people), where they are now and where they landed in the last 45 days. Tools, **Company jets**; a company jet's flight card says whose it is.
- **Possible deal hints, marked speculation:** a jet visiting another company's home town is weighed by how unusual the trip is, with every trip listed as evidence. Faint, weak or worth a look, never more.

## 🌊 New in v2.82: Ocean currents and sea temperature

<p align="center"><img src="site/docs-media/v282-ocean.jpg" alt="The Ocean currents layer over the Atlantic on 23 December 2026: curved streaks following the real surface current, coloured by water temperature, with eddies in the North Atlantic and the westward equatorial current" width="880"></p>

- **Ocean currents:** turn on **Ocean currents and sea temperature** (Layers, Earth science) to see today's surface current moving across every ocean, coloured by how warm the water is.
- **Real data:** Copernicus Marine's currents and Météo-France's sea temperature, refreshed once a day.

## 📖 New in v2.81: The Atlas with no internet and on paper

<p align="center"><img src="site/docs-media/v281-atlas-book.jpg" alt="Pages of the Atlas book: the cover with the Earth lit by the Sun, the political world map, the map of Europe with its countries, capitals and rivers, and the northern star chart." width="900"></p>

- **The Atlas book:** the whole atlas as a printed atlas (about 47 pages) to print or keep as a PDF: world and continent maps, every country, cities and airports, the night sky, the Moon, the planets and finding your way with no instruments.
- **Full offline mode:** save today's world, NASA's satellite map and the whole site; the Offline kit shows what is ready.

## 🛰️ New in v2.80: Before and after, from NASA's satellites

<p align="center"><img src="site/docs-media/v280-before-after.jpg" alt="Before and after round Lake Baikal: NASA's real satellite picture of 12 October 2026 on the left, brown hills and the open lake, and of 8 December 2026 on the right, the same land under snow, with the divider between them" width="880"></p>

- **Before and after:** press <kbd>J</kbd> for NASA's real satellite picture of the middle of the view on two days, with a line to drag between them: what a fire, flood, storm or eruption changed.
- **Four pictures:** true colour from two satellites, false colour for burn scars and floods, and night lights for power cuts.
- **Fixed:** the Satellite base map and four NASA overlays had gone blank when two older satellites retired in November and December; they now come from NOAA-20.
- **From a card:** fires, storms, quakes, dams and alerts open it at their spot; **Open in NASA Worldview** goes further.

## 🏙️ New in v2.79: 3D cities closer to the real thing

<p align="center"><img src="site/docs-media/v279-city-model.jpg" alt="Four views of the new City model, here of a made-up test town: the whole one-kilometre block standing on its ground like a model on a table, with names over a cathedral and a church; close on the cathedral, its tall stone tower with a pyramid spire, its nave and its dome, and its card (Cathedral, 96 m as mapped, pyramidal roof); glass towers mirroring the sky; and the same block at night with lit windows." width="900"></p>

- **City model:** in the city view, lift the block round you out as a 3D model on a table: the real ground and hills, the aerial photo and every building, lit by the Sun there now. Turn it, slide into night, steepen the hills, save a picture.
- **Click a building:** its name, kind, height, age, architect and links.
- **Buildings as mapped:** cathedrals part by part with towers, spires, domes and onion domes; open courtyards; stone churches and castles; glass towers that mirror the sky.

## 🌍 New in v2.78: The Earth in real space, and a calmer, more realistic globe

<p align="center"><img src="site/docs-media/v278-clean-view.jpg" alt="Clean view: the Earth over Africa and Europe among real stars, with every panel put away; a few round symbols with short name cards (London, Leptis Magna, Zuma Rock, the ISS), city names and fine aircraft markers." width="900"></p>

- **Always in space:** the Earth hangs among the real stars on the day theme too.
- **Earth and space, two views:** zoom far out and the Earth's symbols and pop-ups step away; scroll out further and the whole solar system takes over.
- **A calmer map:** symbols in neat round badges, finer name cards, fewer symbols from orbit, finer aircraft, quieter cables.
- **Clean view:** press `H` for just the globe and the stars.

## 🌐 New in v2.77: Numbers in your language too, and sturdier checks

<p align="center"><img src="site/docs-media/v277-numbers.jpg" alt="The atlas in Spanish with the Live panel open: Terremotos, últimas 24 horas 40, una figura = 5, el más fuerte M6.8; Aeronaves rastreadas 4000, instantánea de hace 7 min; the International Space Station a 430 km de altura; the Moon 97 % iluminada; and the ticker reading Lanzamiento, en vivo ahora, hace 12 min." width="900"></p>

- **Numbers in sentences:** "13 layers", "3 h ago", "120 km from the view" and the ticker's times in Spanish, French, German and Portuguese, the numbers kept.
- **Sturdier checks:** every push is linted for real mistakes (roadmap item 12 started); the six it found are fixed, and the helicopter test that failed on GitHub now waits for the next frame.

## 🌐 New in v2.76: The cards in Spanish, French, German and Portuguese too

<p align="center"><img src="site/docs-media/v276-cards.jpg" alt="Two city cards for Paris side by side. Left, in Spanish: the card titled Nombres de ciudades, with the weather labelled Hoy, Viento, Humedad and Índice UV and the Luz del día section, the name Paris kept as it is. Right, in German: the same card titled Städtenamen, with Heute, Wind, Luftfeuchtigkeit and UV-Index. Sentences built from numbers, such as feels like 9°, are still in English." width="900"></p>

- **The cards speak your language:** labels, buttons, notes and each layer's description, about 6,000 phrases per language.
- **Names stay names:** places, ships, flights and quoted text are left as they are.
- **Headlines:** as their publishers wrote them, with a Translate link on each.

## 🌐 New in v2.75: The atlas in Spanish, French, German and Portuguese

<p align="center"><img src="site/docs-media/v275-languages.jpg" alt="Two pictures of the atlas side by side. Left: in Spanish at night, with the sections Capas, Mapa, En vivo, Explorar, Herramientas and the panel El mundo ahora mismo. Right: in German, with the sections Ebenen, Karte, Live, Entdecken, Werkzeuge and the layers Erdbeben, Naturereignisse, Live-Flüge." width="900"></p>

- **Four more languages:** Español, Français, Deutsch, Português for the frame of the atlas: menus, layers, tools, shortcuts, Style studio (about 700 phrases each).
- **By itself or by choice:** a browser set to one of them gets it; or choose in Tools → Style studio → Language.
- **Honest limits:** cards and live data stay in English for now, and the translations (written with an AI model) await a native speaker's review.
- **Landing-site pop-ups:** point at a landing-site pin in the space view for the mission, who landed it and when.

---

## 🚁 New in v2.74: Helicopters with turning rotors, warships and cruise ships, and 105 more aeroplanes in 3D

<p align="center"><img src="site/docs-media/v274-models.jpg" alt="Two pictures. Left: a white Airbus EC135 helicopter with red and blue stripes on the apron in Close up, a detailed 3D model with its four main rotor blades and its tail fan, next to an orange figure of a person for scale. Right: the aircraft carrier USS Harry S. Truman under way on a blue sea, a detailed 3D model with its island, the number 75 and aircraft parked on the flight deck, and the white wake behind it." width="900"></p>

- **33 helicopters with turning rotors:** from the Robinson R22 to the Chinook, the Apache and the V-22 Osprey, each a detailed 3D model at its real size; the rotors turn in every view and stand still when your system asks for reduced motion.
- **105 more aeroplanes:** light aircraft, turboprops, older airliners, military transports, bombers, trainers and fighters, from the Cessna 172 and the DC-3 to the C-130, the B-52 and the F-16. In flight their wheels go up and tail-draggers fly level.
- **Warships, cruise ships and service boats:** an aircraft carrier, a cruiser, a frigate and an amphibious ship from real models, a cruise ship and a large trawler, and 19 new drawn kinds for navy, coast guard, pilot, rescue and work boats. The card always says what the model shows and how near it is to the real ship.
- All the new models come from FlightGear's volunteers (GPL-2.0 and GNU GPL; ship models partly from the Scenario Authoring and Visualization for Advanced Graphical Environments (SAVAGE) library), credited in each models folder's CREDITS.md.

---

## 🏠 New in v2.73: homes for sale and sold, and every kind of ship

<p align="center"><img src="site/docs-media/v273-homes-ships.jpg" alt="Two views of the atlas side by side. Left: the Live ships panel counting cargo ships, tankers, fishing vessels, navy ships and coast guard, with the navy and coast guard ships listed by name, and a cargo ship's card. Right: homes in a town as price tags, with one home's card showing its price, bedrooms, bathrooms and size." width="920" /></p>

- **Homes:** zoom in to a town and homes appear as price tags, red for sale and violet sold; click one for price, rooms, size, history and the spot from above. Sold homes come from the open records of France and of England and Wales; homes for sale in the United States come from RentCast with your own free key.
- **Every kind of ship:** cargo, tankers, ferries, fishing boats, navy ships, coast guard and more, each in its colour and counted in the panel, and every ship keeps moving along its course between reports.

---

## 🚶 New in v2.72: drop in

<p align="center"><img src="site/docs-media/v272-dropin.jpg" alt="Left: Street view inside a 360° panorama, with a card naming the photographer, date and licence, an arrow on the ground to walk on, a small map with dots for the other pictures, and Street view and Photo view buttons. Right: Photo view, a ring of photos standing on the satellite picture where each was taken, facing the square they show, with a strip of the photos along the foot. Both drawn from the made-up test street, not a real place." width="900"></p>

- **Drag the figure onto the map** (or press P) to drop in. Dots show where street-level pictures exist while you carry it.
- **Street view:** look around inside openly shared 360° panoramas (Panoramax; Mapillary with your own token) and walk from picture to picture.
- **Photo view:** the spot pieced together from openly licensed photos (Wikimedia Commons), each standing where it was taken and facing the way the camera faced.

---

## 🎖️ New in v2.71: Modern business jets, ships in detail, a Command look with a radar, and a list view

<p align="center"><img src="site/docs-media/v271-list-contrast.jpg" alt="Left: the In view, as a list panel over Europe, saying 4,346 things are in view around Paris, France, from 5 layers, then the Landmarks list: Notre-Dame de Paris at the middle, the Louvre 1.5 km north-west, the Eiffel Tower 4.2 km west, and so on. Right: Style studio in high contrast, white panels with black words, with Contrast of the words and panels set to High." width="900"></p>

<p align="center"><img src="site/docs-media/v271-command-jets.jpg" alt="Four pictures. Top left: the atlas in the Command look, dark olive panels with amber capitals, Style studio open, the globe in a frame and a small radar map of the whole world in the corner. Top right: a white Bombardier Challenger 650 business jet on the apron, a detailed 3D model with its landing gear down. Bottom left: four ships in detail, a container ship, a bulk carrier with ribbed hatch covers, a tanker with pipe runs and a gas carrier with four domes. Bottom right: the solar system with a pop-up on Saturn saying it is a planet 1.38 billion km from the Earth now and its light takes 76.4 light-minutes." width="900"></p>

- **Modern business jets:** six real 3D models (Gulfstream G550, Challenger 650, Citation X, Falcon 50, PC-24, Phenom 100) cover about 50 private-jet types, each at its own length.
- **Ships and boats in detail:** rails, cranes, lifeboats, pipe runs, hatch covers, fenders, flybridges: every kind of ship carries what its kind carries.
- **Command look and radar:** Style studio → Command gives the screen the feel of a strategy game's command console (drawn from scratch, by day and by night). The radar (B) is a small map of the whole world: click it to fly there.
- **A tidier solar system:** no stray lines near a planet, no piled-up names, and a pop-up on every name.
- **In view, as a list:** press I (or Tab once from the top of the page) for everything the view shows as text, grouped by layer, nearest the middle first, with how far and which way; Enter opens a card.
- **High contrast:** white or black panels, full-strength words, wide focus rings; on by itself when your system asks for more contrast, or chosen in Style studio. Roadmap item 11 is started.

---

## ✈️ New in v2.70: Flight watch and Live from the ISS

<p align="center"><img src="site/docs-media/v270-watch-iss.jpg" alt="The globe over the west coast of North America with live flights. Bottom left, the Flight watch dock lists two watched flights with their height, speed and heading. Right, the Live from the ISS panel: three camera choices, a Play button over a picture of the Earth, and a note that the station is over the Pacific Ocean right now." width="900"></p>

- **Flight watch:** press Watch on up to eight plane cards and follow them side by side, with a note when one squawks an emergency, lands, takes off or drops out of the feed.
- **Live from the ISS:** three live cameras outside the space station next to where it is now; nothing loads from YouTube until you press Play. Both after Osiris.

---

## ⚡ New in v2.69: faster start-up, Sites at risk and Style studio

<p align="center"><img src="site/docs-media/v269-sites-studio.jpg" alt="Left: the Sites at risk panel with twelve example places checked: 3 High (Kyiv inside a conflict zone, Santiago and Tokyo near strong earthquakes) and 9 Clear, each with its reasons, and the places pinned on the globe. Right: the Style studio with the Vivid preset chosen: violet accent, larger words, round corners and sliders for the globe's brightness, contrast and colour." width="900"></p>

- **Starts faster:** the first seconds now fetch 7.8 MB instead of 13.9 MB: the cameras start as positions only, no file is downloaded twice, and the loading screen has its own small Earth.
- **Sites at risk:** your own list of places checked against the week's earthquakes, fires, disaster alerts, storms, volcanoes, floods and conflict zones, each with a level, its reasons, a pin and a CSV to save.
- **Style studio:** accent colour, size of the words, corners and the globe picture's look, with presets; both after Osiris.

---

## 📍 New in v2.68: a radius you can defend in Where was this?

<p align="center"><img src="site/docs-media/v268-radius.jpg" alt="Where was this? with three clues (Japanese writing, traffic on the left, a UTC+9 camera clock): the panel says Within 325 km of the middle of Japan, on 80 % of the clues' weight, with a tick beside each clue and how many countries it fits, and the globe shows a dashed circle over Japan between the two orange clock lines." width="900"></p>

- **A radius, not just a country:** the smallest circle that holds 80 % of the clues' weight, in words and as a dashed ring on the globe; a sure city narrows it to the city, a position in the file to about 50 m.
- **The evidence:** every clue with what it says, how many countries it leaves and a ✓ or ✗ for whether it fits the answer.
- **Honest when it can't:** one weak clue says it is not narrowed down yet and draws no circle.

---

## 🔭 New in v2.67: NASA's asteroid tracker, exoplanet hunter and fire map

<p align="center"><img src="site/docs-media/v267-nasa.jpg" alt="Three panels and the space view, drawn with test data: the NASA fire map with a bar for each of the last seven days and the day's biggest fires and named wildfires; the exoplanet hunter's light curve with the dips marked and the planet found; and the solar system with an asteroid's card saying it passes inside the Moon's orbit in two days." width="900"></p>

- **Asteroid tracker:** every asteroid NASA JPL says will pass within 0.05 AU of the Earth in the next 60 days, in the space view as a list, on their orbits and as cards (when, how close, how fast, how big).
- **Exoplanet hunter:** every confirmed planet from the NASA Exoplanet Archive on a map of the sky, each system to scale with its habitable zone, the Earth-sized ones in a habitable zone, and a hunt where you find a planet from the dips in its star's light.
- **NASA fire map:** any of the last 7 days with NASA's satellite picture, that day's fire detections and the named wildfires.

---

## ✨ New in v2.66: motion after anime.js

<p align="center"><img src="site/docs-media/v266-home.jpg" alt="The front page at night: the headline The world right now, counted, with a faint field of dots behind it, and on the right the live globe inside the thin orbit lines that draw themselves in when the page opens." width="760" /></p>

- **Cards assemble themselves:** the picture settles, the title rises, the figures arrive in a staggered grid on a spring, then the buttons. Drawer rows slide in, toasts spring up, and the What's new title rises letter by letter.
- **The front page moves:** a field of dots behind the headline ripples from wherever you click, the orbit lines draw themselves round the globe, Ways in pops up from the middle and the numbers count up.
- **Made with [anime.js](https://animejs.com)** (MIT), loaded only when something first moves. Settings → Calm motion, or your system's reduce-motion setting, keeps everything still.

---

## 🚌 New in v2.65: transit routes, the whole network, and a click that zooms to the thing

<p align="center"><img src="site/docs-media/v265-transit.jpg" alt="A Boston subway train's card beside the map: the Red Line drawn in red through the city with its stops as white dots, the live buses, trams and trains around it, and the card listing the line's length, its 7 stops, 6 trains out now, the next stops ahead and buttons for the whole route and the whole network." width="760" /></p>
<p align="center"><sub>Click a train, tram or bus: its line is drawn in the agency's colour with its stops (test data in the agencies' own formats, as the build machine cannot reach them).</sub></p>

- **Transit routes:** click a bus, tram, subway train, commuter train or ferry in Boston or Toronto to see the whole route it runs, its stops, where it is going and the next stops ahead. **Whole network** draws every line in the city in its own colour; click a line for its page.
- **Click a thing, see that thing:** the camera comes to what you click, framed to its size: close for a landmark, a whole cable or conflict area, a city by its people, an earthquake by how far it was felt. Settings → Zoom to what I click.
- **Landing gear to scale:** the 737s and the A330 no longer stand on 6.5 m legs.

---

## 🚁 New in v2.64: helicopters in detail, a plain map by default, and NASA's machines

<p align="center"><img src="site/docs-media/v264-heli-rover.jpg" alt="Left: an Airbus H145 helicopter in blue and white paint on the apron, a detailed 3D model with its rotors, skids, windows and doors, a 1.8 m person beside it for scale. Right: NASA's own rendering of the Perseverance rover, with its wheels, mast and robotic arm." width="900">
<p align="center"><sub>Left: the aircraft card for a helicopter, rendered in the build machine's software graphics (FlightGear's H145 model). Right: NASA's rendering of Perseverance from NASA 3D Resources, as shown on its card.</sub></p>

**Helicopters like the planes:** seven real helicopter models (R44, Bell 206, H125, H145, AW139, Black Hawk, Huey) for more than 40 type codes. **The plain map is the default:** no automatic lean-over, no tilt-shift blur, never drawn below the screen's sharpness, and no crosshair unless you turn it on (X). **A loading screen** with a turning Earth that waits until the Earth is drawn. **NASA's machines:** the rovers, landers, probes, telescopes and satellites with NASA's own renderings and 3D models to turn, the rocket and hardware that got each one there, and rows of real NASA photographs, including the pictures they took.

## 🏙️ Also new in v2.63: a city closer to real life

<p align="center"><img src="site/docs-media/v263-city.jpg" alt="A drawn city block on a June evening, the Sun 18 degrees up in the west: long shadows stretch east across the ground and fall on the walls of the buildings behind, while the west-facing walls glow warm in the low sunlight." width="900"></p>
<p align="center"><sub>Rendered in the build machine's software graphics on made-up test buildings (no aerial photograph). With your own key, Real-life 3D shows Google's photographed city instead.</sub></p>

**Buildings shade each other:** the Sun's shadows now fall on neighbouring walls and roofs, not just the ground, with soft edges. **The street sky follows the Sun clock.** **Real-life 3D…** in the city view takes you straight to the free key that turns the drawn city into the real photographed one.

## ☀️ Also new in v2.62: shadows where the real Sun puts them, and a Sun clock

<p align="center"><img src="site/docs-media/v262-shadows.jpg" alt="The same block of a city close-up twice. Left: a June morning, the Sun 46° up in the east, short shadows falling west from each building and a long one from a tower. Right: a December afternoon, the Sun 7° up in the south-west, long shadows stretching far to the north-east across the ground, with the Sun clock bar below." width="900"></p>
<p align="center"><sub>Rendered in the build machine's software graphics on made-up test buildings. The shadows come from where the Sun is at that place and moment.</sub></p>

**Real shadows:** in a street close-up every building and tree throws its shadow where the Sun really is over that street now, short at a summer noon, long on a winter afternoon, none at night; low Sun turns the light golden. **The Sun clock:** a bar at the foot of the close-up moves the Sun through the day, or to 21 June, 20 March or 21 December, and the whole globe follows; Now brings it back.

## 🪐 Also new in v2.61: each view keeps its own overlays, a locator that knows when it cannot help

<p align="center"><img src="site/docs-media/v261-views.jpg" alt="Left: Mars in space with the globe's green Detect boxes and heads-up reticle still drawn over it, as before. Middle: the same view in v2.61 with Mars clear of them. Right: a container ship under way on a blue sea that runs out to a hazy horizon under a pale sky." width="900"></p>
<p align="center"><sub>Rendered in the build machine's software graphics, in the heads-up display look (hence the teal Mars). Left, before; middle and right, v2.61.</sub></p>

**Overlays that belong to the view:** Detect boxes, the heads-up display and the other globe tools go when you fly out to space (or dock, or stand on a hilltop) and come back with the globe. **Where was this?** turns away a picture or a recording that holds no clue to where on Earth it was made, and says why; it reads the echoes in a recording (indoors, a big hall, outdoors) and knows a kookaburra from howler monkeys. **Ships under a real sky**, with a horizon.

## 📍 Also new in v2.60: Where was this? from the front page, ships under way, real building colours

<p align="center"><img src="site/docs-media/v260-sea-where.jpg" alt="Left: a container ship under way on open sea, seen from astern and to one side, with a white wake fanning out behind it in a wedge and churned water down the middle. Right: the globe with three labelled pins, Russia 37 %, Ukraine 20 % and France 3 %, beside the Where was this? panel listing what the photo AI saw: traffic on the right, Cyrillic writing and snow." width="900"></p>
<p align="center"><sub>Rendered in the build machine's software graphics, with a stand-in for the AI (the test's). The wake and sea are drawn; the ship's size and speed come from its broadcast.</sub></p>

**Where was this?, from the front page:** drop a photo or a recording on the home page (or anywhere on the globe, or paste it, or press <kbd>W</kbd>) and the globe works out where it was taken; the AI now also looks for the side of the road, the writing on signs and snow, palms or desert, and the pins show each country's share. **Ships under way:** a moving ship sails on open sea with its bow and stern waves and its wake. **Real building colours:** drawn buildings take their mapped wall and roof colours.

## ✈️ Also new in v2.59: planes in flight, a trail back out, balconies

<p align="center"><img src="site/docs-media/v259-flight.jpg" alt="A Boeing 747-400 in flight seen from ahead and to its right against a dark high-altitude sky with a cloud deck far below: wheels up, a green light on its right wingtip, a red light on the far wingtip, a white light on the tail, and four white contrails streaming back from its engines." width="100%"></p>
<p align="center"><sub>Rendered in the build machine's software graphics. The model and its attitude come from the type and its live data; the clouds and lights are drawn.</sub></p>

**In flight:** a plane in the air is shown flying: wheels up, its nose raised as it climbs, its navigation lights, strobes and beacon flashing as the real ones do, contrails at cruise height and cloud far below. **Where am I:** a trail at the foot of the globe (World › Europe › France › Paris) flies you back out a step at a time; <kbd>O</kbd> steps out one level. **Balconies** on blocks of flats in drawn city close-ups.

## 🧭 Also new in v2.58: easier to find your way, ships and streets in more detail

<p align="center"><img src="site/docs-media/v258-detail.jpg" alt="Left: a container ship up close with a raked bow, a dark hull with a red waterline, stacks of coloured containers, a white bridge block with a radar mast, an orange lifeboat at the stern and the name MAERSK ESSEX painted on the bow. Right: a street of drawn houses with gabled, hipped, pyramid and single-slope roofs in red and slate, cornice bands and windows, with a glass office tower behind." width="100%"></p>
<p align="center"><sub>Rendered in the build machine's software graphics. The ship's shape is drawn from its type and size; the houses' outlines and roof shapes come from OpenStreetMap where mapped.</sub></p>

**Every key on one sheet:** press <kbd>?</kbd> for all the keyboard shortcuts. **Back through what you opened:** the browser's Back button steps back through the cards you opened. **Ships with real hull lines:** a raked bow with a bulb, a stern over the propeller and rudder, masts, anchors, a lifeboat, draught marks and the ship's name on the bows. **Roofs with their real shape** in drawn city close-ups (gabled, hipped, pyramid, single slope, from OpenStreetMap where mapped), rooftop plant and cornices, and a fix that brings the drawn buildings back.

## ✈️ Also new in v2.57: planes on their own wheels, and links that work in an open atlas

<p align="center"><img src="site/docs-media/v257-gear.jpg" alt="Side views of three real 3D aircraft standing on their own landing gear: a Boeing 747-400 with a twin-wheel nose leg and four four-wheel bogies under the wings and body, an Airbus A380 with four-wheel wing bogies and six-wheel body bogies, and a Boeing 777 with a six-wheel bogie on each main leg." width="100%"></p>
<p align="center"><sub>Rendered in the build machine's software graphics.</sub></p>

**Each airliner on its own gear:** up close, the real 3D aircraft stand on their own type's landing gear at its real spacing, from twin wheels under an A320 to 18 under a 747, 22 under an A380 and 32 under the An-225, and the plane card names it. **ATR 72s in 3D** from the ATR 42 model. **Links that work in an open atlas:** paste a shared view into the address bar, or go Back and Forward, and the globe flies there with its layers. **Quieter failures:** pictures that cannot load step aside without tripping the page's security policy.

## 🦠 Also new in v2.56: the outbreak simulator

<p align="center"><img src="site/docs-media/v256-outbreak.jpg" alt="The Outbreak simulator panel beside the globe on day 110: tiles for 41.8 thousand infected now, 95.5 thousand so far, 376 deaths and 86 countries, an effective reproduction number of 1.78, a timeline chart with the dashed no-response curve, a note that the response saved 3.38 million lives, and a list of hotspots led by Hong Kong; on the globe, glowing dots over infected cities across Asia, the Middle East and Europe and faint arcs of infected travellers leaving Hong Kong." width="100%"></p>
<p align="center"><sub>Rendered in the build machine's software graphics. Hypothetical and educational: a fictional germ on real travel data, not a forecast.</sub></p>

**Watch a germ travel the world:** pick a fictional pathogen (how it spreads, how contagious, how long it hides, how deadly) and the city where it starts, and watch it ride the real scheduled flights between 1,500 cities day by day, as a heat map with the busiest routes for infected travellers lit up. **Run the response:** testing and isolation, travel limits, masks or bed nets, a vaccine, and how soon to act; see the curve bend, a situation report, the hotspots and the lives saved against doing nothing. A metapopulation SEIR model after GLEAM and other travel models, with every assumption written down. Tools → Simulate.

## 🛫 Also new in v2.55: flight status, is it on time?

<p align="center"><img src="site/docs-media/v255-flight-status.jpg" alt="Two flight status panels for a made-up British Airways flight from London Heathrow to New York JFK. Left, with no timetable: estimated gate departure and arrival times in your own time, marked est., and a timeline from gate, taxi and take-off to cruise (highlighted), landing and gate. Right, with an AeroDataBox key: a red pill saying 3 h 42 min late, reported departure with the scheduled time struck through, Terminal 5 Gate B42 and Check-in Zone E at London, Terminal 7 Gate 4 and Bags 3 at New York, and the folded sections Where this plane goes next, Making a connection?, On-time record and Schedule data." width="760" /></p>
<p align="center"><sub>Made-up test data in the build machine's browser, to show the layout.</sub></p>

**On time, late or early:** open a plane for when it left and when it gets in against the timetable, with terminal, gate and baggage belt and a gate-to-gate timeline. **Where this plane goes next:** when it can be ready again and whether its next flight will leave late. **Making a connection?** type your next flight's time for comfortable, tight or at risk. **On-time record** for the past week. Without a timetable every time is worked out from the plane's live position and speed and marked as an estimate; add a free AeroDataBox key (kept in your browser) for the timetable, gates and history.

## 📍 Also new in v2.54: "Where was this?" with real AI on the web

**Ask the AI:** give it a photo and StreetCLIP (or CLIP on computers without a suitable graphics card) names the country and then the likeliest city; give it a recording and Whisper names the language and writes the words down, while CLAP names the sounds around. It all runs in your browser, on your computer, and nothing is uploaded. **Try an example:** four photos and three recordings from Wikimedia Commons, credited, with the answer hidden until you ask. **Every file checked:** its real type is read from its first bytes, disguised SVG, web pages, scripts and programs are refused, and every photo or recording is redrawn into a clean new file before anything uses it.

## 🏙️ Also new in v2.53: fly into a city at its real size

**Snow-globe view:** zoom down into any city and the view can lean over while a tilt-shift lens keeps the middle sharp and softens the edges, like a tilt-shift photograph of a real city (from v2.64 both are off until you tick them under Map → 3D cities). **Photoreal 3D cities:** with your own Google Map Tiles key (or a Cesium ion token, or any 3D Tiles address) under Map → 3D cities, the photographed city streams into the globe at true scale, lit by the real Sun. Without a key, the open map city's roofs now come from the real aerial photograph. **Live cameras in the city:** the public cameras around you float over their spots as small live screens; click one to watch it. About 2,500 more US traffic cameras join the camera layer. **What's new → Take me to a city** flies you in.

## 🌍 Also new in v2.52: a photoreal Earth, and the world right now

<p align="center"><img src="site/docs-media/v252-earth.jpg" alt="Three views of the globe: the Sun-lit Earth with a thin blue line of air at its edge, haze towards the rim and the Future view heads-up layer (a longitude ring with the Sun's mark, a faint grid, corner brackets and a card of live counts); the same Earth at the day and night line with the air reddening; and the Vivid style with the whole planet in daylight." width="100%"></p>
<p align="center"><sub>Rendered in the build machine's software graphics, which cannot reach the live cloud map, so the clouds are not shown here.</sub></p>

**Real air:** the haze over the ground, the thin blue line at the Earth's edge and the red light at sunset are worked out from how sunlight scatters in the air, not painted on. **Today's real clouds** from weather satellites, refreshed every 3 hours, with their shadows on the ground. **Future view:** a heads-up layer with a longitude ring that marks where the Sun is overhead, the day and night line, a grid with a scan sweep, and a card of what is moving in the world right now with every simulation one click away (button or U). **Vivid:** the whole planet in daylight.

## 💥 Also new in v2.51: the impact simulator

<p align="center"><img src="site/docs-media/v251-impact.jpg" alt="Four panels: the Impact simulator panel with Little Boy over Paris (about 47,000 estimated deaths, the damage rings listed); a mushroom cloud over Paris on the tilted globe; an iron asteroid's dust cloud and ejecta over Meteor Crater with the blast rings on the ground; and a 340 m asteroid's crater and rings seen from above." width="100%" /></p>
<p align="center"><sub>Rendered in the build machine's software graphics. An educational simulation: rough public physics, not a forecast.</sub></p>

**Nuclear blast:** pick a weapon or any yield, click anywhere, press Detonate: flash, fireball, shock wave, blast, burn and radiation rings, the mushroom cloud at its real height, fallout downwind and a rough casualty count. **Asteroid impact:** size, speed, angle and material, or Chelyabinsk, Tunguska, Meteor Crater, Chicxulub: break-up in the air, airburst or crater, quake, ocean waves. Tools → Simulate, or What's new.

## ✈️ Also new in v2.50: real 3D aircraft

<p align="center"><img src="site/docs-media/v250-aircraft.jpg" alt="Two plane close-ups on a sunlit concrete apron: on the left an Airbus A320 seen from behind the tail, with its row of cabin windows, rear door, swept wings and landing gear; on the right a long Boeing 777-300 seen from the side, with its big twin engines, doors, flap fairings and a raked tail, both in plain white house colours." width="100%" /></p>
<p align="center"><sub>Rendered in the build machine's software graphics. Each is a model of the type, not of that exact aircraft, as the card says.</sub></p>

**The real thing up close:** the plane close-up now shows a detailed 3D model of the exact type for 39 aircraft and 68 type codes (every A320 and 737, the A330, A340, A350, A380, 747, 757, 767, 777, 787, regional jets, turboprops, a business jet, a light aircraft, a glider and a helicopter), made by FlightGear's modellers and shared by Flightradar24 under GPL-2.0. **True to size:** scaled to the type's real length; a type without its own model borrows its closest relative's and says so. **On its wheels:** landing gear under every airliner. Every other type keeps the drawn model. Credits: [`site/app/models/aircraft/CREDITS.md`](site/app/models/aircraft/CREDITS.md).

## 🪐 Also new in v2.49: planets, ships and planes that look more real

<p align="center"><img src="site/docs-media/v249-lifelike.jpg" alt="Four views: Saturn with the dark shadow of its rings lying across its cream clouds; Mars in dusky red-brown with no blue cast; a container ship whose stacks and bridge throw shadows onto the quay beside it; and the nose of a Lufthansa airliner with two windscreen panes, one door and a single row of windows." width="100%" /></p>
<p align="center"><sub>Rendered in the build machine's software graphics. The ship and aircraft are representations of their kind, as their cards say.</sub></p>

**Saturn's rings shade its clouds** from the Sun's real direction, and the giants and Venus darken towards their edges as in spacecraft photos. **Living clouds:** the giants' bands drift against each other. **Truer colours:** Mars without the blue cast; bare worlds brighten at full phase. **Ships in real sunlight:** shadows on deck and quay, white water at the hull. **Cleaner aircraft:** two windscreen panes, one row of windows and the main door. **What's new → Show me Saturn** flies there.

## 🛫 Also new in v2.48: aircraft that look like real ones

<p align="center"><img src="site/docs-media/v248-plane.jpg" alt="A Boeing 777-300ER in British Airways titles parked on a concrete apron in sunshine: aerofoil wings tilting up towards the tips with flap fairings underneath, a big turbofan with its intake lip and exhaust cone, a navy tail, a row of cabin windows, the nose wheel on a yellow taxi line and the plane's shadow cast on the slabs." width="100%" /></p>
<p align="center"><sub>The close-up of a live flight, rendered in the build machine's software graphics. It is a representation of the type, as the card says.</sub></p>

**Real shapes:** wings, tail and fin are true aerofoils with the upward tilt of real wings; engines have a rounded intake, a core exhaust and a cone; a belly fairing, flap fairings under the wing and a tail that sweeps up. **Real details:** the airline's name along the side, a grey belly, door seams, propeller blades you can count, and a cabin and wing struts on small planes. **On a real apron:** concrete slabs, a taxi line under the nose wheel and the Sun's own shadow. **What's new → Show me a plane** opens one.

## ✨ Also new in v2.47: a more lifelike sky, planes, ships and cities

<p align="center"><img src="site/docs-media/v247-lifelike.jpg" alt="Left, the solar system view against a sky of real stars in their own colours, with faint constellation lines and names such as Crux, Circinus and Octans, and bright stars named, like Rigil Kentaurus, Hadar and Acrux. Right, a close-up of a wide-body airliner on the apron: a rounded nose with a dark windscreen band, a row of passenger windows, engines with fan faces, landing gear down and a soft shadow underneath." width="100%" /></p>
<p align="center"><sub>Rendered in the build machine's software graphics; the airliner is a representation of its type, as the card says.</sub></p>

**Real stars:** the space view now shows 8,920 stars from the HYG catalogue at their true positions, brightness and colours (blue-white Rigel, orange Betelgeuse), and they disappear behind planets the way real stars do. **Constellations:** faint lines and names for all 88, with the brightest stars named; the **Stars** button hides them. **Planes:** every aircraft gets a detailed model of its type, even when only its size class is known, with windows, doors, engine fans, landing gear on the ground and light from the whole sky. **Ships:** a rippled sea that reflects the sky, cabin windows on the bridge and weathered containers. **Cities:** buildings pick up sky light, darken towards the street and glint where glass faces the Sun.

## 📍 Also new in v2.46: "Where was this?" from a photo or a sound

<p align="center"><img src="site/docs-media/v246-where.jpg" alt="The globe over Japan with an orange pin on Tokyo and two dimmer pins, between two faint orange lines of longitude. On the right the Where was this? panel reads Likely: Japan 72 percent, from the side of the road, the camera clock and the writing (Han and Kana), with bars for Japan, Australia, Hong Kong, Indonesia, Macao and Malaysia." width="100%" /></p>
<p align="center"><sub>A test photo whose camera clock says UTC+9, with left-hand traffic and a Japanese sign typed in.</sub></p>

**Intel → Tools → Where was this?** Give it a photo or a sound recording and the globe flies to where it was most likely taken, with how sure it is and why. It reads the GPS position in a photo, the place a phone writes into a video or voice memo, the camera clock's offset from UTC and the 50 or 60 Hz mains hum in a recording; add the side of the road, words on signs or the language you hear to narrow it down. **In the desktop app** an on-device AI can also look at the photo (CLIP) and write down what is said (Whisper); it downloads once when you ask and runs on your computer. Nothing you give it is uploaded. How it decides, and what it cannot do, is in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md).

## 🌊 Also new in v2.45: a more lifelike Earth and planets

<p align="center"><img src="site/docs-media/v245-realism.jpg" alt="Left, the whole Earth over the Indian Ocean: the Sun's glint breaks into a sparkling patch on the sea east of Madagascar, the air glows blue at the edge and the land fades into haze towards the rim. Right, the Moon in the space view, its craters and highlands in relief along the line between day and night." width="100%" /></p>
<p align="center"><sub>Rendered in the build machine's software graphics at High quality.</sub></p>

**The sea moves:** waves catch the Sun in a sparkling glint path that changes as you zoom, the water mirrors the sky at a low angle, haze thickens towards the edge of the Earth and city lights glow at night; choose **Ultra** under Performance for the sharpest picture. **Planets in relief:** the Moon, Mercury, Mars and the small worlds show their highlands and craters in raking light, and worlds with air wear a thin glowing halo. **A quieter space view:** out in space the Earth's pins and hover tips no longer answer the mouse. **Safer:** the desktop app moves to Tauri 2.13, fixing a moderate advisory in its GTK bindings.

## ⚓ Also new in v2.44: the world's shipwrecks, and a sharper Analyst

<p align="center"><img src="site/docs-media/v244-wreck.jpg" alt="The North Atlantic at night with shipwreck pins: an anchor for the Titanic, labelled lost 1912 and 1,517 died, and another for the Lusitania off Ireland. On the right the Titanic card leads with a photograph of the ship, credited, then lost 1912 (114 years ago), 1,517 lives lost, 3,800 m deep, built 1911 and the United Kingdom flag." width="100%" /></p>
<p align="center"><sub>Sample wrecks and photos (the build machine cannot reach the live feeds).</sub></p>

One more layer from [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu (MIT), in the Atlas's own code. **Shipwrecks:** every wreck in Wikidata with a position, coloured by age and sized by lives lost, each card led by a photograph of the ship, with when it was lost, how many died and how deep it lies. **The Analyst asks more (A):** "oldest shipwrecks in view", "deadliest shipwrecks worldwide", "newest dams", then "which of those is closest?" to ask again of what it just found.

## 🔎 And in v2.43: ask the globe, and the world's dams

<p align="center"><img src="site/docs-media/v243-analyst.jpg" alt="The Analyst panel on the left has answered 'tallest dams worldwide': 5 dams loaded worldwide, the highest Jinping-I Dam at 305 m, with a numbered list of dams, their heights and distances. In the middle the satellite view over the Yangtze near Yichang shows the Three Gorges Dam and Geheyan Dam pins with their heights. On the right the Three Gorges Dam card leads with its photograph, credited, then 181 m (taller than the Great Pyramid), 3 of 5 by height, built 2003, the Yangtze, and 22,500 MW of hydro capacity." width="100%" /></p>
<p align="center"><sub>Sample dams, flights and photos (the build machine cannot reach the live feeds).</sub></p>

Two more ideas from [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu (MIT), in the Atlas's own code. **Analyst (A):** ask in plain words, "fastest planes in view", "how many ships within 200 km?", "deepest earthquakes worldwide", and get a count, a one-line answer and a ranked list you can click; it reads the question on your device and sends nothing anywhere. **Dams:** every dam of 30 m or more in Wikidata, shaded by height, with its river, the year it was built, its hydro capacity, its rank and its own photograph.

## 🎯 Earlier, in v2.42: track anything, see the whole picture, direct the camera

<p align="center"><img src="site/docs-media/v242-track.jpg" alt="Tracking a flight over the western United States: a green lock ring and LOCK label on the plane with its fading trail, a readout at the top with height 5,646 ft, speed 780 km/h, heading 225° and position, a button for the live camera 4.4 km away, and the flight card on the right led by a photo of that exact aircraft credited to its photographer." width="100%" /></p>
<p align="center"><sub>Sample flights and photos (the build machine cannot reach the live feeds).</sub></p>

More from [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu (MIT), in the Atlas's own code. **Track anything (F):** the camera locks on to any plane, ship, satellite, vehicle or place, with a fading trail, a live readout of height, speed and heading, and the nearest live camera one click away. **Global context (G):** one switch for the full picture over the whole Earth, and your exact view back after. **Scene director:** keep views as shots, play them as a smooth camera tour, record a video clip or share the tour as a link. **Real photos on more cards:** flight cards lead with the real aircraft, named places, satellites and rockets are looked up by name, and a stand-in of the same type says so. Plus a **Noir** film look (key 7).

## 📻 Earlier, in v2.41: track, listen, plan and draw, after God's Eye View

<p align="center"><img src="site/docs-media/v241-detect.jpg" alt="Detection boxes over Europe: thousands of live aircraft, each of the nearest 70 in green corner brackets, the nearest with their callsigns and track numbers, a reticle in the middle of the screen and a line reading TRACKS and BOXED with the position. On the right, a World radio card with an amber analogue tuner dial, its red needle over a row of coloured station marks." width="100%" /></p>
<p align="center"><sub>Sample flights and stations (the build machine cannot reach the live feeds or the satellite picture).</sub></p>

Ideas from [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) by Bilawal Sidhu (MIT), built in the Atlas's own code and kept key-free. **World radio**: about 1,500 stations that stream online, at the places they broadcast from; click one to listen and drag the **analogue tuner** to fly from station to station. **Detection boxes** (press **D**) put a bracket and an id on everything tracked in view. **Contacts** (press **N**) step through everything within 250 km, nearest first. **Directions** draws a drive, walk or cycle route along real roads with every turn and a street photo at each, then flies along it. **Draw** areas, lines and pins on the real world, measured and saved as GeoJSON. **Live transit** in Boston and Toronto with trails, and **bike share** in nine cities. And **real photos first**: cards open with a photograph of that aircraft, that ship or the place, credited to its photographer, and anything the Atlas has to draw (a typical plane model, simulated traffic) now says it is a representation.

## 🌄 Also new in v2.40: stand on the hills and look across the city

<p align="center"><img src="site/docs-media/v240-hilltop.jpg" alt="The hilltop view: standing on a wooded hill 715 m above sea level and looking west across a valley town 4.5 km away, its buildings standing up from the plain, a lake to the left, hills and far mountains fading into the haze on the horizon. Labels with thin stems pop up over the places in view: Belvedere viewpoint 8.3 km, Central Station 4.6 km, Torre Uno, the tallest building, 4.4 km, Civic Museum, Riverside, Parco Grande and the middle of the town. A card for Torre Uno says it is 4.4 km to the west, on ground 125 m above sea level and 180 m tall, with Turn to it and Stand beside it buttons." width="100%" /></p>
<p align="center"><sub>A made-up valley town (the build machine cannot reach the terrain, imagery or map services), from the hill above it.</sub></p>

The **tilt button** no longer just tips a flat picture. Zoom in on a city, press it (or **V**), and you **stand on the highest ground nearby**: the real hills rise around you out to about 30 km, the satellite picture is draped over them, the city's **buildings stand up**, and the sky and light follow the time of day. **Labels pop up** over the sights, peaks, parks, lakes, stations and districts in view, each with how far and which way; click one to **turn to it** or **walk over**. Look around by dragging, with the arrow keys or the turn buttons, rise to **drone or helicopter** height, or stretch gentle country's hills **two or three times taller**. Also in v2.40: the whole atlas checked against the **WCAG 2.2 AA** accessibility standard, **11 known security problems** in the desktop app's parts fixed, security checks that fail on any finding, and a guard against other sites framing the Atlas.

## 🔥 Also new in v2.39: a wildfire tracker

<p align="center"><img src="site/docs-media/v239-wildfire.jpg" alt="Left: a fire at night seen from a helicopter 450 m up, its burnt ground dark, the part burning now glowing orange along its edge with flames and smoke rising. Right: the fire's page: 9.7 km² seen burning, 144 hot spots, 3,960 MW, growing, spreading east at about 2 km a day, the fire weather, and a map of its hot spots coloured by age with a Play the spread button." width="100%" /></p>
<p align="center"><sub>A made-up test fire in northern California (the build machine cannot reach NASA FIRMS), seen from a helicopter at night, and its page.</sub></p>

Every **NASA FIRMS** hot spot is now coloured by how long ago a satellite saw it, so the burning edge of a fire is its brightest side. Click one for the page of its **whole fire**: the ground it has burnt, which way and how fast it is spreading, whether it is growing, the fire weather, and its spread **played back pass by pass** over up to 7 days, on a map and on the globe. Then **see it in person**: stand on the real ground 1.5 km from the burning edge, on the side you choose, with the flames, the glow of the fire line, smoke drifting with the live wind and the burnt ground; walk closer, stand on a ridge or rise in a helicopter. **Tools → Wildfire tracker** lists the 15 biggest fires burning now. Hot spots come in every 30 minutes; each satellite passes about twice a day.

## 🕒 Also new in v2.38: a world clock, and a steadier website

<p align="center"><img src="site/docs-media/v238-clock.jpg" alt="The atlas at night over Europe, Africa and Asia with the World clock open in the left drawer: sixteen cities from Honolulu to Sydney, each with its local time, the Sun or Moon for day or night, its offset from UTC and from the viewer, and a bar of its local day with a dot at the current hour. New York, London and Berlin are ticked for the meeting finder." width="100%" /></p>
<p align="center"><sub>The world clock at 23:25 in London, 23 November 2026, with New York, London and Berlin ticked.</sub></p>

Under **Tools → World clock**: the time now in sixteen cities from Honolulu to Sydney, whether the Sun is up there, how far each is ahead of or behind you, and a bar of each city's day. Tick the cities you need and **Find a meeting time** lists the hours in the next day that fall inside 08:00 to 18:00 in all of them (New York, London and Berlin: 13:00 to 17:00 London time). Click a city to fly there. Behind the scenes, the website's publishing step now tries once more by itself when GitHub's side fails, which it did on about one run in four.

## ✨ Also new in v2.37: visitors from other stars

<p align="center"><img src="site/docs-media/v237-visitors.jpg" alt="The solar system in the atlas with the open paths of the three interstellar objects running in from far away, round the Sun and out again, labelled Borisov and 3I/ATLAS among the planets and comets; next to two pages. 3I/ATLAS: 13.6 AU from the Sun between the orbits of Saturn and Uranus, leaving at 59 km/s, closest to the Sun on 29 October 2025 and to the Earth on 19 December 2025, an eccentricity of 6.14. ʻOumuamua: closest to the Earth on 14 October 2017 at 24 million km, its path turned through 113 degrees by the Sun, found by Robert Weryk with Pan-STARRS1." width="100%" /></p>
<p align="center"><sub>3I/ATLAS leaving past Saturn's orbit and ʻOumuamua's story, 23 November 2026.</sub></p>

Only three things are known to have come into the solar system from another star: **ʻOumuamua** in 2017, **Borisov** in 2019 and **3I/ATLAS** in 2025. Each now flies on its real open path in the solar system view, with a label where it is. Click one for its page: how far out it is and how fast it is leaving, its speed in interstellar space (26, 32 and 58 km/s), when it passed closest to the Sun and the Earth, how much the Sun bent its path, who found it and what it is. The paths reproduce the published close passes, including 3I/ATLAS's pass by Mars in October 2025; the limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v237-visitors-from-other-stars).

## ✨ Also new in v2.36: a sleeker atlas, and the spacecraft at work

<p align="center"><img src="site/docs-media/v236-sleek.jpg" alt="Two views of the atlas. Left: the day theme with the layers drawer, each layer on one line with its source in small type underneath (Fire hotspots, NASA FIRMS) and an info button, and the map buttons as one frosted stack beside the globe. Right: the solar system at night with the James Webb Space Telescope's page: at Sun–Earth L2, 1.51 million km from the Earth, a radio signal 5 seconds each way, and a sketch of the Sun, L1, the Earth and L2 along one line." width="100%" /></p>
<p align="center"><sub>The new layer rows and map buttons, and the James Webb Space Telescope at L2, 22 November 2026.</sub></p>

The atlas looks **lighter**: the map buttons are one frosted stack, the live bar is frosted so the globe shows through, each layer fits on one line with its source set underneath, a small info button replaces the Learn buttons, and the status bar's secondary controls step back. **Spacecraft at work** adds a table to the solar system card and a page for each of 22 spacecraft: **Webb** and **Euclid** at L2, **SOHO**, **DSCOVR**, **Aditya-L1** and **ACE** at L1, the six orbiters and two rovers at **Mars**, how far each is and how long a radio signal takes; **Parker Solar Probe**'s distance from the Sun right now and its next dive to 6.1 million km from the surface; and the missions on the way, from Europa Clipper to Hera. What is approximate, and what could not be checked, is in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v236-a-sleeker-atlas-and-the-spacecraft-at-work).

## ✨ Also new in v2.35: countries in the news

<p align="center"><img src="site/docs-media/v235-countries.jpg" alt="Two views of the globe with Countries in the news on. Left: Europe, the Middle East and Africa, with Russia, Ukraine, Israel and Sudan shaded red for conflict, Germany and Iran blue for politics, and Ukraine's page: three stories from three publishers, all conflict and security, with a button to open Ukraine's page. Right: Asia, with China teal for economy and Russia red, and Taiwan's page: one economy story about chip exports and one conflict story about drills." width="100%" /></p>
<p align="center"><sub>Ukraine and Taiwan in the news, by angle (sample headlines).</sub></p>

A new layer, **Countries in the news**, shades every country that the last 48 hours of headlines name: the more stories, the stronger the colour, and the colour is what most of them are about, so **conflict** shows red, **politics** blue, **economy and markets** teal, **courts** amber and **technology** violet. A story counts when its title names the country, its capital or its people, and only public broadcasters, established newspapers and UN News are read; state-controlled outlets are left out. Click a country for its stories grouped by angle, each linking to its publisher, and a button to its full country page. How stories are matched, and what that misses, is in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v235-countries-in-the-news).

## ✨ Also new in v2.34: asteroids that pass the Earth

<p align="center"><img src="site/docs-media/v234-asteroids.jpg" alt="The inner solar system in the atlas with the orbits and labels of Apophis, Didymos and Dimorphos, Eros, Ryugu and Itokawa among the planets, next to two asteroid pages. Apophis: its next close pass on 13 April 2029, about 32,000 km above the Earth's surface, closer than the geostationary satellites. Didymos and Dimorphos: their sizes and spin, the DART impact that shortened Dimorphos's orbit by 33 minutes, and the Hera mission on its way." width="100%" /></p>
<p align="center"><sub>Apophis's 2029 pass and the DART test at Didymos, 19 November 2026.</sub></p>

Six asteroids now fly on their real orbits in the solar system view: **Apophis**, **Didymos** with its moon **Dimorphos**, **Eros**, **Psyche**, **Ryugu** and **Itokawa**. Click one for its page: how far it is from the Sun and the Earth now, its orbit drawn from above among the planets, its **next close pass by the Earth** in kilometres and Moon distances, its size and spin, and the **spacecraft** that went there. On 13 April 2029 **Apophis** passes about 32,000 km above the ground, closer than the geostationary satellites and bright enough to see without a telescope; **DART** knocked Dimorphos into an orbit 33 minutes shorter in 2022; Hayabusa and Hayabusa2 brought grains home from Itokawa and Ryugu. The positions land within 2 % of NASA JPL's own distances; the limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v234-asteroids-that-pass-the-earth).

## ✨ Also new in v2.33: companies and countries in the news, and the ISS from every side

<p align="center"><img src="site/docs-media/v233-news.jpg" alt="Two views of the atlas. Left: the globe over California with Companies in the news on, and Apple's page: three stories from three publishers, a bar of their angles, and the stories grouped under politics and government, economy, business and markets, and courts and regulation, each linking to its publisher, with China as a button under where these stories are. Right: Dock with the ISS in the new Earth below view, looking down and ahead from under the station at Florida and the Bahamas with the curved horizon, labelled below: the Atlantic Ocean, 24.5° N, 78.0° W, daytime." width="100%" /></p>
<p align="center"><sub>Apple in the news, by angle (sample headlines), and Florida from under the space station.</sub></p>

**Companies in the news** puts the companies the last 48 hours of headlines name at their headquarters, sized by how many stories and coloured by the angle most of them take, so you see not only where something is happening but whether it is politics, money, the courts, conflict or technology. Only public broadcasters, established newspapers and UN News count; state-controlled outlets are left out. Click a company for its stories grouped by angle, each linking to its publisher, and the countries they name as buttons; every **country page** now has an **In the news** section too, and the News tab reads business, technology and politics feeds from BBC News, The Guardian, NPR, CBC News and DW. **Dock with the ISS** can now be looked around in: drag to swing the view, scroll or pinch to zoom, Space to pause, and a new view straight down at the Earth from under the station, with city lights at night and sharp satellite imagery of the ground below. Zooming in on the map no longer throws up spiky shards or blotches of night. How stories are matched and sorted, and what that misses, is in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v233-companies-and-countries-in-the-news-a-docking-you-can-look-around-smoother-zooming).

## ✨ Also new in v2.32: the famous comets

<p align="center"><img src="site/docs-media/v232-comets.jpg" alt="Two views of the solar system in the atlas. Left: the orbits of six comets drawn among the planets, and Halley's Comet's page: its orbit drawn from above with the planets' orbits out to Neptune, 35.16 AU from the Sun, beyond Neptune's orbit, falling back in towards the Sun at under 1 km/s. Right: comet Encke close up with its tail streaming away from the Sun, and its page: 0.93 AU from the Earth, 26.7 km/s, in Pegasus, its tail growing, and the Taurids meteor showers made of its dust." width="100%" /></p>
<p align="center"><sub>Halley's Comet, falling back towards the Sun for 2061, and Encke with its tail, 18 November 2026.</sub></p>

Six famous comets now fly on their real orbits in the solar system view: **Halley**, **Encke**, **Swift–Tuttle**, **Tempel–Tuttle**, **67P/Churyumov–Gerasimenko** (Rosetta's comet) and **Hale–Bopp**, each in its own colour, with a tail streaming away from the Sun when one comes within about 3 AU. Click one for its page: how far it is from the Sun and the Earth now, how fast it is going and whether it is falling in or climbing away, where it is in the sky, its orbit drawn from above among the planets, its closest and farthest points, its last and next closest passes, the **meteor showers** made of its dust with their next peaks (Halley gives the Orionids and Eta Aquariids, Swift–Tuttle the Perseids, Tempel–Tuttle the Leonids), its nucleus, and the **spacecraft** that visited it (Giotto at Halley, Rosetta and Philae at 67P). The positions are two-body orbits from NASA JPL's elements and land within 3 % of JPL's own distances for 18 November 2026.

## ✨ Also new in v2.31: tonight's sky, the next 60 days and the far spacecraft

<p align="center"><img src="site/docs-media/v231-sky.jpg" alt="Two views of the solar system in the atlas. Left: the solar system card, Tonight from United Kingdom: full darkness from 18:05 until 05:25, then the Moon and each planet with when it is highest, which way and how bright, for example Jupiter 51° high in the south at 05:15, magnitude −2.1, and Uranus needing binoculars. Right: Voyager 1's page: 173.9 AU from Earth now, a command and its answer take 48.2 hours, one light-day from the Sun in November 2026." width="100%"/></p>
<p align="center"><sub>Tonight's sky from London, and Voyager 1 passing one light-day from the Sun.</sub></p>

The solar system card now starts with **tonight**: from wherever the globe was looking, when it is fully dark and, for the Moon and each planet, whether it is up then, when it is highest, which way to look and how bright. Below it are **the next 60 days**: the Moon's phases, the Moon passing close to planets, oppositions, meteor shower peaks and eclipses. The Moon's page gets its month ahead. **Voyager 1, Voyager 2 and New Horizons** each show how far they are from Earth now, how long a command takes there and back, when they pass one light-day from the Sun (Voyager 1 does this month) and the star each will pass next. The limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v231-tonights-sky-the-next-60-days-and-the-far-spacecraft).

## ✨ Also new in v2.30: the Sun, the planets and their moons in depth

<p align="center"><img src="site/docs-media/v230-space.jpg" alt="Two pages of the atlas in space. Left: Mars filling the view, and its page: someone of 70 kg weighs like 26.5 kg, a 50 cm jump goes 1.32 m, the Sun looks 65.6 % as wide with 43.1 % of the light, 669 days in its year; then getting there: 259 days, 3.61 km/s from low Earth orbit, the planets line up every 2.14 years, next launch window around December 2026. Right: Titan, and its page: air at 1.48 times Earth's pressure, 98.4 % nitrogen and 1.4 % methane as bars, then the spacecraft that went there: Voyager 1, Cassini–Huygens and Dragonfly." width="100%"/></p>
<p align="center"><sub>Mars and Titan, each with a deeper page of its own.</sub></p>

Every one of the 34 bodies in space now has a fuller page. **Standing there** gives what someone of 70 kg would weigh, how high a 50 cm jump would go (on Bennu you would leave it for good), the speed needed to leave, how wide and bright the Sun looks, and how long the day and the year are. **In our sky** says whether it is up now from the place the globe was looking at, when it next rises and sets, and the best date to see it. **Getting there** gives the classic minimum-energy trip from Earth, the speed a rocket must add, how often the planets line up and the next launch window, worked out from where the planets really are, with real missions' times beside it. Then **its air** as bars, the body **drawn to scale** next to the Earth, and the **spacecraft that went there**. Everything works offline; the limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v230-the-sun-the-planets-and-their-moons-in-depth).

## ✨ Also new in v2.29: markets, cloud regions and AI labs in depth

<p align="center"><img src="site/docs-media/v229-econ.jpg" alt="Two pages of the atlas. Left: the New York Stock Exchange on the east coast of North America, and its page: Tuesday 10:21 local time in New York, open now, closes in 5 hours 39 minutes, then the world's trading day as a strip of 16 exchanges from New Zealand to Brazil in UTC with the ones trading now in green and a line for now. Right: Amazon's US East region in Virginia with a green ring at 10 milliseconds and a blue ring at 30 milliseconds round trip, AI data centres around it, and its page: 6 zones, then round-trip times from 5.2 ms to New York to 202 ms to Manila." width="100%"/></p>
<p align="center"><sub>The New York Stock Exchange and Amazon's Virginia cloud region, each with a page of its own. The clock and the open exchanges are whenever you look.</sub></p>

Three more layers now open into a full page. An **exchange, central bank or financial centre** shows the local time there, whether its exchange is trading and how long until that changes (lunch breaks included), the world's trading day as a 24-hour strip of 16 big exchanges with a line for now, every exchange open right now and the financial places near it. A **cloud region** shows how long a round trip takes to 12 big cities on every continent, as a floor set by the speed of light in fibre, how many people live within 10 and 30 milliseconds (both drawn as rings on the globe), and the other providers' regions and AI data centres next door. An **AI lab** shows when it was founded and what it works on, the labs and tech headquarters around it, and the cloud regions nearest it with their round-trip time. Everything works offline from the atlas's own data; the limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v229-markets-cloud-regions-and-ai-labs-in-depth).

## ✨ Also new in v2.28: conflict zones, watch regions and military bases in depth

<p align="center"><img src="site/docs-media/v228-geo.jpg" alt="Two pages of the atlas. Left: the Sudan Civil War zone outlined in red over Africa with military bases around it, and its page: 1,941 thousand square kilometres, about the size of Saudi Arabia, intensity high, the parties, then bars for the countries it covers (Sudan 89 %, Chad 5 %, Libya 3 %, South Sudan 2 %) and at least 10 million people in 14 cities and towns. Right: Camp Lemonnier in Djibouti ringed at 1,000 km, and its page: 124 United States and NATO bases on the map in 31 countries, the nearest ones, and the host countries with the most." width="100%"/></p>
<p align="center"><sub>Sudan's conflict zone and Camp Lemonnier, each with a page of its own.</sub></p>

Three geopolitical layers now open into a full page. A **conflict zone** shows how big its drawn area is against a country you know, the countries it covers and each one's share, at least how many people live in its cities and towns, the military bases in and near it grouped by the power that runs them, and what is at stake there: nuclear plants, chokepoints, pipelines, ports, cable landings and big airports. A **watch region** does the same for everything within 500 km and gives the nearest conflict. A **military base** shows the network it belongs to, the other powers' bases within 1,000 km with a line to the nearest of each, and the chokepoint, conflict and watch region it overlooks. Open Camp Lemonnier to see China, France, Japan and Italy all within reach. Everything works offline from the atlas's own data; the limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v228-conflict-zones-watch-regions-and-military-bases-in-depth).

## ✨ Also new in v2.27: spaceports and mines in depth

<p align="center"><img src="site/docs-media/v227-sites.jpg" alt="Two pages of the atlas. Left: Kennedy Space Center in Florida with a gold fan of lines spreading north-east to south-east over the Atlantic inside a 900 km circle, and its page: 408 m/s free from Earth's spin at 28.6° N, the flattest orbit straight up 28.6°, 1.5 km/s to remove the tilt for geostationary, and 125° of the compass over open sea. Right: the Chuquicamata copper mine in Chile's Atacama Desert with a gold line to Coloso Port at Antofagasta, and its page: copper goes into electric wiring, motors and power lines, Chile mined about 23 % of the world's copper in 2023, the world's largest open pit by volume, the export port 213 km away." width="100%"/></p>
<p align="center"><sub>Kennedy Space Center's sea-safe launch directions, and a copper mine's way to the sea.</sub></p>

Two more kinds of place now open into a full page. A **spaceport** shows the speed Earth's spin lends a rocket there, the flattest orbit it can reach straight up and the cost of flattening it for the geostationary belt, then the directions a rocket can fly while staying over open sea for its first 900 km, as a compass rose and a fan on the globe, with the orbits those directions reach (geostationary transfer, the space station, polar, Sun-synchronous), its launches in the atlas's list and the spaceports near it. Open Kennedy and then Vandenberg to see why polar satellites launch from California. A **mine or processing plant** shows what its mineral is for and which country mines most of it, the site's yearly output as a share of the world's, the line to its export port, the plants that refine the mineral and the exchanges that price it, and the other mines of the same mineral. Both work offline from the atlas's own data. The figures and their limits are in [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md#v227-spaceports-and-mines-in-depth).

## ✨ Also new in v2.26: chokepoints, pipelines, trade routes and AI data centres in depth

<p align="center"><img src="site/docs-media/v226-infra.jpg" alt="Two pages of the atlas. Left: the Strait of Hormuz ringed in gold on a night map of the Gulf, with its page: 34 km at its narrowest, about as wide as the Strait of Dover, and ships passing now, 9 heading into the Persian Gulf and 7 out to the Gulf of Oman, 13 tankers and 7 cargo ships. Right: an AI data centre in Wisconsin ringed in violet among other sites, with its page: 700,000 NVIDIA GB200 accelerators needing about 1,512 to 1,966 MW, the electricity of about 1.2 million US homes, and the big power stations within 150 km." width="100%"></p>
<p align="center"><sub>The Strait of Hormuz and an AI data centre, each with a page of its own. The ships in the Hormuz picture were placed by the test script, not heard live.</sub></p>

Four more kinds of thing now open into a full page. A **chokepoint** shows how narrow it is against straits you know, the live ships passing it and which way they are heading, the trade routes that rely on it, the pipelines built to avoid it (Hormuz has four, up to about 11 million barrels a day) and what happens if it closes. A **pipeline** shows what it carries as a flow you can picture (an Olympic pool every few minutes, a share of the world's oil or gas), how long the oil or gas takes from end to end and every country on its line, with the oil drawn flowing along it. A **trade route** goes stop by stop with the distance and days at sea and the chokepoints it relies on. An **AI data centre** shows the electricity its chips need, as homes and reactors, worked out from its chip count and labelled as an estimate, and the big power stations near it. Everything comes from data the atlas already has, so the pages work offline too. What this release assumes is in [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md).

## ✨ Also new in v2.25: live watch layers, and the whole atlas offline

<p align="center"><img src="site/docs-media/v225-watch.jpg" alt="The atlas's globe over the Americas with the Hurricane forecasts and Lightning layers on. A hurricane's forecast points run north from the Gulf of Mexico, labelled from now to 120 hours, and a second storm sits off Mexico's Pacific coast. A patch of lightning strike density glows off Brazil. The side panel shows the hurricane's page: its forecast hour by hour with wind in knots and km/h and its category." width="100%"></p>
<p align="center"><sub>Hurricane forecasts and lightning. The screenshot uses the test suite's sample storms, not a real advisory.</sub></p>

Five new layers in Live Earth. **Hurricane forecasts** draw every active Atlantic and eastern or central Pacific storm from the National Hurricane Center (NHC): its forecast track, its forecast points out to five days and the cone of uncertainty, with the wind, pressure and motion on its page. **Lightning** wraps the last 15 minutes of strike density from NOAA nowCOAST round the globe. **Wildfire outlines** draw the mapped edge of every current US wildfire (NIFC), coloured by containment, with its size, cause, crews and cost. **Restricted airspace** shows the FAA's prohibited and restricted areas with their floors, ceilings and hours. **GPS interference** marks the 1° squares where aircraft report poor GPS, counted from adsb.lol with gpsjam.org's published bands. The idea and the feeds came from God's Eye View.

**The whole atlas now works offline.** Use it once online (or press **Save everything** in the Offline kit), and with no internet it still opens with space, the small worlds, city close-ups, Dock with the ISS and the live layers, each live layer saying it is showing what the device saved and how long ago. A test in CI saves everything, cuts the network and checks each part. What this release assumes is in [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md).

## ✨ Also new in v2.24: dock with the ISS

<p align="center"><img src="site/docs-media/v224-dock-iss.jpg" alt="Two views of the atlas's Dock with the ISS window. Left: from behind a crew capsule, the International Space Station spreads across the view 35 m ahead, its truss and solar arrays above the desert of Egypt, with readouts for distance, closing speed and alignment on the left. Right: the same capsule seen from the station, 5 m from its docking port, with the Nile delta and the Mediterranean below." width="100%"></p>
<p align="center"><sub>Fly a capsule to the station's docking port, by hand or on autopilot, over where the real station is now.</sub></p>

**Dock with the ISS** (Tools, the station's card, or the command palette) puts you in a crew capsule 200 m in front of the International Space Station (ISS). Fly it to the forward docking port with the keys or the on-screen pads, or press **Autopilot** and watch it fly the approach real ones fly: straight in, a hold at 20 m, then about 0.1 m/s to contact. Contact only counts within the soft-capture limits of the International Docking System Standard (IDSS): closing at 0.05 to 0.10 m/s, within 10 cm of the axis, lined up within 4°. The capsule drifts the way orbital mechanics makes it drift near a station (the Clohessy–Wiltshire equations), and below is the part of the Earth the real station is over right now, lit by the real Sun. The station is NASA's public-domain model, scaled to its real 109 m truss. Search now also takes a typed position or a `geo:` link. What this release assumes is in [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md).

## ✨ Also new in v2.22: the small worlds

<p align="center"><img src="site/docs-media/v222-small-worlds.jpg" alt="Three views from the atlas's space mode. Left: Phobos, a lumpy grey potato covered in craters and grooves. Middle: Vesta, seen from the south, with the ridges of its giant Rheasilvia crater. Right: Bennu, a small rubble-covered rock shaped like a spinning top." width="100%"></p>
<p align="center"><sub>Phobos, Vesta and Bennu in their real shapes, where they really are now.</sub></p>

Six more worlds: Mars's moons **Phobos and Deimos**, Pluto's moon **Charon**, the dwarf planet **Ceres**, the asteroid **Vesta** and the near-Earth asteroid **Bennu**, from which NASA's OSIRIS-REx brought a sample home in 2023. Phobos, Deimos, Vesta and Bennu are drawn in their real shapes, from spacecraft shape models, instead of as balls. Phobos and Deimos are placed by Lainey's theory of the Martian moons. Charon always hangs over the same spot of Pluto. Ceres, Vesta and Bennu follow their orbits round the Sun, from Minor Planet Center elements; Bennu's place is approximate. Each has its map, its facts and a card. Fly to Mars to find its moons, or zoom in on the inner solar system to find the asteroids.

## ✨ Also new in v2.21: moons of Saturn, Uranus and Neptune

<p align="center"><img src="site/docs-media/v221-moons.jpg" alt="Three views from the atlas's space mode. Left: Saturn and its rings with its moons Mimas, Enceladus, Tethys, Dione and Rhea labelled where they are. Middle: Dione close up, grey and cratered. Right: Titan, a pale orange ball of haze." width="100%"></p>
<p align="center"><sub>Fly to Saturn, Uranus or Neptune and their big moons are where they really are; each planet's card lists them to fly to.</sub></p>

Thirteen more moons: **Mimas, Enceladus, Tethys, Dione, Rhea, Titan and Iapetus** round Saturn, **Miranda, Ariel, Umbriel, Titania and Oberon** round Uranus, and **Triton** round Neptune. Their positions are worked out in your browser from the same theories planetarium software uses (TASS 1.7 for Saturn's moons and GUST86 for Uranus's, from the Paris Observatory's IMCCE), each with a NASA map, its facts and its orbit. Where no spacecraft has photographed a moon, its map is plain grey. Triton follows a fixed orbit from NASA JPL elements, so its place is approximate. Also in v2.21, the planets appear within 5 seconds even on a busy device.

## ✨ And in v2.20: the whole solar system

<p align="center"><img src="site/docs-media/v220-space.jpg" alt="Three views from the atlas's space mode. Left: the solar system from above, every planet on its orbit where it is today, the asteroid belt as a ring of brown specks around the Sun and the Kuiper belt as pale blue specks beyond Neptune. Middle: zoomed out further, the Kuiper belt as a blue ring with New Horizons and Voyager 2 labelled outside it. Right: Mars close up, the Valles Marineris canyon across its face." width="100%"></p>
<p align="center"><sub>Press the planet button: space now opens on the whole solar system. Click any planet to fly there.</sub></p>

<table>
<tr>
<td width="33%" valign="top">

### 🪐 Everything where it is today
Space opens on **every planet on its orbit**, placed for the atlas clock by Astronomy Engine. **Drag** to turn, **right-drag** (or two fingers) to slide, **scroll** to zoom, and **click a planet** to fly there. The card lists each one's distance from the Sun and how long its sunlight takes.

</td>
<td width="33%" valign="top">

### ☄️ Belts and the farthest spacecraft
The **asteroid belt** (with the gaps Jupiter's pull clears) and the **Kuiper belt** beyond Neptune, each rock turning at its own speed with the time machine. Zoom out to find **Voyager 1 and 2** and **New Horizons**, with how far they are and how long a radio signal takes.

</td>
<td width="33%" valign="top">

### 🔭 Fly much closer
On the **Moon, Mars and Mercury**, a patch of sharper **NASA Treks** map tiles loads under you as you go down, to the finest level NASA publishes (about 80 m per pixel on the Moon). You can fly in until one map pixel covers about a quarter of a screen pixel.

</td>
</tr>
</table>

## ✨ Also in v2.19: a whole city up close

<p align="center"><img src="site/docs-media/v219-city.jpg" alt="Two tilted views across the same town, about 700 m up. Afternoon: glass towers and brick and plaster blocks lit from the side where the Sun is, a park with a rippling pond and trees, a road with lane lines. Midnight: the same blocks dark with about a third of their windows lit in warm and cool colours, street lamps glowing along every road." width="100%"></p>
<p align="center"><sub>A made-up test town (the real one comes from OpenStreetMap wherever you zoom in). Press the tilt button or <kbd>V</kbd> to look across the city; <kbd>Shift</kbd> + drag tilts by hand.</sub></p>

<table>
<tr>
<td width="33%" valign="top">

### 🏙️ Tilt and buildings with windows
Zoomed in, the **tilt** swings the view down so you look across the city, with the sky above the horizon. Every building has **rows of windows** a storey apart, glass curtain walls on towers and shop windows at street level, and its walls are **lit from where the Sun really is** right now.

</td>
<td width="33%" valign="top">

### 🌳 Parks, woods, rivers and lakes
Parks, grass, woods, beaches, rivers, canals, lakes and ponds come from **OpenStreetMap** around you, with the mapped trees and more scattered through parks and woods. Water **ripples and glints** in the Sun and reflects the sky.

</td>
<td width="33%" valign="top">

### 🌃 Streets and city lights
Roads get **pavements, lane lines** (yellow in the Americas, white elsewhere), edge lines and **zebra crossings**, with **street lamps** every 30 m or so. After dark the lamps pool warm light on the road and about a third of the windows light up, more in the evening and fewer after midnight.

</td>
</tr>
</table>

## ✨ And in v2.18: close-ups that behave like the real thing

<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/closeups-v218-light.svg" /><img src="site/docs-media/closeups-v218-dark.svg" alt="Animated: cars queue at a red traffic light and pull away one after another on green; a ship trails a V-shaped foam wake at 19.5 degrees with a red light to port and green to starboard." width="100%" /></picture></p>

<table>
<tr>
<td width="33%" valign="top">

### 🚦 Traffic that drives like traffic
At street level every simulated car, van, lorry and bus now keeps a safe gap to the one ahead (about 1.2 seconds and 2 m), pulls away and brakes like a car, slows for junctions and **queues at red lights** on town roads. The roads are real OpenStreetMap roads; the traffic is still simulated, and the map says so.

</td>
<td width="33%" valign="top">

### 🌊 Ships with wakes
Every moving ship drags a **foam wake** behind it, spreading at the Kelvin angle (19.5°), the angle every boat's wake makes on calm water whatever its size or speed. It grows longer and brighter the faster the ship goes.

</td>
<td width="33%" valign="top">

### 🌙 Lights after dark
Where the Sun has set, ships show their **navigation lights** (white masthead and stern, red to port, green to starboard), vehicles their **headlights and red tail lights** (brighter when they brake), and planes keep their wingtip lights and strobes from v2.17.

</td>
</tr>
</table>

## ✨ Also in v2.17: the Earth sooner, never a black globe

<p align="center"><img src="site/docs-media/v217-under-tiles.jpg" alt="Two views of Europe zoomed in while the satellite photo tiles have not arrived: on the left (v2.16) the globe is black with only borders and city names; on the right (v2.17) the Sun-lit Earth shows underneath, with city lights on the night side." width="92%"></p>

<table>
<tr>
<td width="50%" valign="top">

### ⚡ The whole Earth sooner
The first view now waits only for what it shows. The relief and ocean-glint maps (600 kB, the water mask now stored in one channel at half the size) arrive just after the Earth is on screen, and the sharper 4K Earth (2.2 MB) waits until the live layers have had time to come in, and is skipped on slow or data-saver connections.

</td>
<td width="50%" valign="top">

### 🌍 Never a black globe
Zoom in close and the satellite photos load tile by tile. Until now the globe went black while they did, or for good when they could not load (offline, or blocked by a network). The Sun-lit Earth now lies underneath, so there is always land, sea and city lights to look at.

</td>
</tr>
<tr>
<td valign="top">

### 🧭 A calmer whole-globe view
Every undersea cable on Earth at once is a green web over the land. Cables now fade back when you see the whole planet and come back in full as you zoom in, so the continents and the live pins read first.

</td>
<td valign="top">

### ✈️ Planes that look like planes
Zoomed right in, live planes lose their map colours and are painted white like real aircraft, shrink smoothly to their **true size** near the ground (to scale with the roads, cars and buildings of the close-ups), and carry their **real lights**: red on the left wingtip, green on the right, white strobes that double-flash and a blinking red beacon. They glide on the graphics card between reports, so motion stays smooth at any frame rate.

</td>
</tr>
<tr>
<td valign="top">

### 📏 Speed you can check
`tests/perf/startup.py` times a first visit the way a visitor meets it: HTTP/2 with gzip like GitHub Pages, a throttled network and processor, and every live feed mocked so runs compare fairly. The numbers below come from it.

</td>
<td valign="top">

### 🚢 Ships and traffic, still live
From v2.16: below about 41 km every live ship is its 3D model at its broadcast size, moving at its reported speed and heading, and below about 6 km simulated cars, vans, lorries and buses drive the real roads (the map says they are simulated).

</td>
</tr>
</table>

<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/speed-v217-light.svg" /><img src="site/docs-media/speed-v217-dark.svg" alt="A first visit, timed. Phone-like connection, the finished Earth: v2.16 4.01 s, v2.17 3.45 s. Broadband: 1.91 s to 1.58 s. Downloaded before the Earth is drawn: 2.38 MB to 1.59 MB." width="100%" /></picture></p>

<sub>The finished Earth is the later of two moments: the globe is up, and its day picture has arrived. Measured with software WebGL in a cloud container, so absolute times are slower than on a real phone or laptop; the comparison is what counts.</sub>

## ✨ Also new in v2.16: closer, faster, truer to life

<p align="center"><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@28,20,1.9&l=borders,cities&s=1"><img src="site/docs-media/v216-print.jpg" alt="The globe over Europe and Africa split down the middle: on the left the normal satellite view, on the right the Print look, the same Earth drawn as navy halftone dots on warm paper like an old atlas plate" width="760" /></a></p>

<table>
<tr>
<td width="50%" valign="top">

### 🔭 Lifelike close-ups
Zoom right in and the map fills with things at their real size. Every live ship becomes a **3D model at its broadcast length and beam**, turned to its heading and gliding at its reported speed. Below about 6 km, **cars, vans, lorries and buses drive the real OpenStreetMap roads**, on the correct side for the country, faster on motorways, fewer at night, among buildings raised to their mapped height. The icons stay on top. The traffic is simulated and the map says so.

</td>
<td width="50%" valign="top">

### ⚡ Faster first view
Every one of the 83 start-up scripts is now requested at once instead of one level of imports at a time, and the heavy files wait until the globe is on screen: the 5.5 MB traffic-camera list, the 600 kB airline and aircraft tables and the 900 kB star map. The page now downloads **less than half as much before it is ready** (4.5 MB instead of 11 MB). The close-up code loads only when you first zoom in that far.

</td>
</tr>
<tr>
<td valign="top">

### 🦌 Animals you can see
Every animal's page now opens with a **strip of real photos** people took of it in the wild, each with an open licence (Creative Commons or public domain) and its photographer's name; press one to see it large. Underneath: its family tree (mammals › deer › moose), a short Wikipedia summary, how often it has been seen and its conservation status, all from iNaturalist.

</td>
<td valign="top">

### 🖨 Print, and 📷 1,700 more cameras
Press <kbd>6</kbd> for **Print**: the live globe as halftone dots in ink on paper, an ordered dither (Bayer, 1973) done by the browser's own image filters. And about **1,700 more public cameras** from the checked [Open Eagle Eye](https://github.com/stuchapin909/Open-Eagle-Eye) registry (Colorado, Pennsylvania, Wisconsin, Virginia, Singapore, GeoNet and USGS volcanoes, BC Ferries), each through the same publisher rules as every other webcam.

</td>
</tr>
</table>

| Start-up, same machine, local server, average of two runs | v2.15 | v2.16 |
|---|---:|---:|
| Data downloaded before the page has loaded | 11.0 MB | **4.5 MB** |
| Page ready (DOMContentLoaded) | 555 ms | **496 ms** |
| Page loaded (load event) | 1,002 ms | **926 ms** |

<sub>A local server has no network delay, so it cannot show what the parallel script requests save on a real connection: several round trips before the globe appears.</sub>

<p align="center"><sub>Click the picture to open the globe, then press 6. Close-ups: zoom into any port or city with Live ships on.</sub></p>

---

## 🌫 New in v2.15: the air you breathe, and storm warnings

<table>
<tr>
<td width="50%" valign="top"><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@24,84,1.6&l=borders,air,cities&s=1"><img src="site/docs-media/v215-air.jpg" alt="The globe over South Asia with air-quality badges coloured by the US Air Quality Index, and the page for Delhi: a gauge at 162 Unhealthy, what everyone should do, fine particles as 3.1 cigarettes a day, the main pollutant, the UV index, desert dust and the next five days as hourly bars" /></a></td>
<td width="50%" valign="top"><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@37,-98,1&l=borders,warnings,cities&s=1"><img src="site/docs-media/v215-warnings.jpg" alt="The United States with weather alerts drawn as their real areas in the National Weather Service colours, and the page for a tornado warning near Dallas: 36 minutes left, how serious, how soon and how sure in plain words, the cities and people inside, and what to do" /></a></td>
</tr>
<tr>
<td valign="top"><b>🫁 Air quality, everywhere.</b> About 400 places coloured by the US Air Quality Index now; the bad ones pulse. Click one: who should take care and what to do, the main pollutant and <i>why</i>, every pollutant against the World Health Organization (WHO) guideline, the fine-particle dose as cigarettes, and five days hour by hour with the cleanest hours to go out. Click <b>any spot on Earth</b> for its air too.</td>
<td valign="top"><b>⛈ US weather warnings.</b> Every live tornado, thunderstorm, flood, winter storm, heat and fire-weather alert from the National Weather Service (NWS), drawn as the exact area it covers. Its page says how serious, how soon and how sure in plain words, counts down the time left, counts the cities and people inside and puts <i>what to do</i> first.</td>
</tr>
</table>

<p align="center">🎧 <b>Listen</b> reads any page aloud in your system's own voice &nbsp;·&nbsp; 🔈 switch on <b>sound</b> for soft cues when something big happens &nbsp;·&nbsp; both made in the browser, nothing to download</p>

<p align="center"><sub>Pictures from the app with sample data (the warnings are made up for the picture). Click either one to open the live layer.</sub></p>

---

## 👆 Click anything

Every dot on the globe opens into a page of its own: one line first, the full detail when you ask for it, and a link to where the numbers come from. Each link below opens that layer on the live globe.

<table>
<tr>
<td width="33%" valign="top">✈ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@51.5,-0.5,0.9&l=borders,aircraft,airports,cities&s=1">Planes and airports</a></b><br/><sub>Airline, flight number, aircraft model in 3D, its route and how much is flown. Airports draw every nonstop route.</sub></td>
<td width="33%" valign="top">🛳 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@1.3,103.8,0.5&l=borders,ports,ships,cities&s=1">Ships and ports</a></b><br/><sub>Flag, type, size and destination, and a 3D model of the ship with its cargo. Ports give the tide now and which ships can get in.</sub></td>
<td width="33%" valign="top">〰 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@20,150,2.4&l=borders,quakes,plates&s=1">Earthquakes</a></b><br/><sub>Fault beachball, shaking map, P and S waves sweeping the globe, aftershocks.</sub></td>
</tr>
<tr>
<td valign="top">🌀 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@15,-40,2.6&b=weather&l=events,borders&s=1">Storms, volcanoes and wildfires</a></b><br/><sub>Wind on the Saffir-Simpson scale, the track coloured by strength, ash drift, fire weather, people nearby.</sub></td>
<td valign="top">⚑ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@46,8,1.6&l=borders,cities&s=1">Countries</a></b><br/><sub>Its people as Isotype figures, how it compares with the world, its neighbours, what is happening inside it now.</sub></td>
<td valign="top">◉ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@35.7,139.7,0.6&l=borders,cities,airports&s=1">Cities</a></b><br/><sub>Weather and daylight, airports, everything within 100 km and the spot on the other side of the Earth.</sub></td>
</tr>
<tr>
<td valign="top">🛰 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@20,0,3.2&l=borders,stations,satellites&s=1">Satellites and space stations</a></b><br/><sub>What it is for, its orbit to scale, sunlight or shadow, where it flies next and what it can see.</sub></td>
<td valign="top">🚀 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@25,-60,2.6&l=borders,launches,cities&s=1">Rocket launches</a></b><br/><sub>Live countdown, pad weather, the flight plan ticked off live, the rocket drawn to scale.</sub></td>
<td valign="top">🔌 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@10,45,2.2&l=borders,cables,ships&s=1">Undersea cables</a></b><br/><sub>Light-time end to end, its landings, the countries that depend on it, ships stopped over it.</sub></td>
</tr>
<tr>
<td valign="top">☢ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@50,5,1.4&l=borders,nuclear,cities&s=1">Nuclear plants</a></b><br/><sub>Output, the people inside its 16, 30 and 80 km planning zones, the wind there now.</sub></td>
<td valign="top">🏛 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@41.9,12.5,0.8&l=borders,landmarks&s=1">Landmarks</a></b><br/><sub>Nearly 200 on every continent, with a credited photo, key figures and what else is nearby.</sub></td>
<td valign="top">🪐 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@15,0,3&b=daynight&l=sun,planets&s=1">The Moon, the planets and eclipses</a></b><br/><sub>Fly to any of them where they really are now: your weight there, when it rises, the trip from Earth and its next launch window, the missions that went; watch an eclipse's shadow cross the globe.</sub></td>
</tr>
<tr>
<td valign="top">⚠ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@10,100,2.6&l=borders,alerts,cities&s=1">Disaster alerts</a></b><br/><sub>The Global Disaster Alert and Coordination System (GDACS) level in words, the people inside each ring, the quake or storm behind it.</sub></td>
<td valign="top">⚡ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@48,10,1.4&l=borders,power,cities&s=1">Power plants</a></b><br/><sub>Capacity and how much of it is used, carbon per unit of power, the country's mix, the wind and sun there now.</sub></td>
<td valign="top">🦌 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@60,-100,2.4&l=borders,wildlife&s=1">Wildlife</a></b><br/><sub>Search any animal for the best places to see it, ranked by the chance of a sighting, plus 36 hotspots of unique animals.</sub></td>
</tr>
<tr>
<td valign="top">🫁 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@24,84,1.6&l=borders,air,cities&s=1">Air quality</a></b><br/><sub>The index in words, who should take care, the main pollutant and why, the dose as cigarettes, the cleanest hours this week.</sub></td>
<td valign="top">⛈ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@37,-98,1&l=borders,warnings,cities&s=1">US weather warnings</a></b><br/><sub>The exact area, how serious, soon and sure, the time left, the people inside and what to do.</sub></td>
<td valign="top">📍 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@20,0,2.4&l=borders,cities&s=1">Any spot on Earth</a></b><br/><sub>Click the ground: the weather, height, air, Sun, nearest plate boundary, street photos and cameras right there.</sub></td>
</tr>
<tr>
<td valign="top">⚓ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@26.4,56.4,0.6&l=borders,waterways,routes&s=1">Chokepoints and trade routes</a></b><br/><sub>How narrow, the ships passing now and which way, the routes that rely on it, what closing it would cost; routes stop by stop in days at sea.</sub></td>
<td valign="top">🛢 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@45,30,1.6&l=borders,pipelines&s=1">Pipelines</a></b><br/><sub>Its flow as an Olympic pool every few minutes and a share of the world, end-to-end time, every country on its line, the chokepoint it avoids.</sub></td>
<td valign="top">🖥 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@40,-95,1.8&l=borders,datacenters&s=1">AI data centres</a></b><br/><sub>The power its chips need as homes and reactors, the big power stations near it and its owners' other sites.</sub></td>
</tr>
<tr>
<td valign="top">🚀 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@28.5,-80.6,0.6&l=borders,spaceports,launches&s=1">Spaceports</a></b><br/><sub>The speed Earth's spin lends, the directions over open sea and the orbits they reach, its launches.</sub></td>
<td valign="top">⛏ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@-23,-69,0.6&l=borders,mining,minerals,commodities&s=1">Mines and refineries</a></b><br/><sub>What the mineral is for, the site's share of the world, the way to its port, where it is refined and priced.</sub></td>
<td valign="top">🔋 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@-10,30,2&l=borders,minerals&s=1">Critical minerals</a></b><br/><sub>Lithium, cobalt, nickel and rare earths: who mines most of each and the other mines of it.</sub></td>
</tr>
<tr>
<td valign="top">⚔ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@20,35,2.2&l=borders,conflicts,bases&s=1">Conflict zones</a></b><br/><sub>Its size against a country you know, the countries and people inside, the bases near it, what is at stake.</sub></td>
<td valign="top">👁 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@10,40,2.2&l=borders,hotspots&s=1">Watch regions</a></b><br/><sub>Everything within 500 km: countries, people, bases and key sites, and the nearest conflict.</sub></td>
<td valign="top">🛡 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@11.5,43.2,0.8&l=borders,bases&s=1">Military bases</a></b><br/><sub>Its power's network, other powers within 1,000 km, the chokepoint and conflict it overlooks.</sub></td>
</tr>
<tr>
<td valign="top">🏦 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@45,-30,2.6&l=borders,economic,finance&s=1">Exchanges and financial centres</a></b><br/><sub>The local time, open or closed and for how long, the world's trading day, what is trading now.</sub></td>
<td valign="top">☁ <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@39,-77,1.1&l=borders,cloud,datacenters&s=1">Cloud regions</a></b><br/><sub>Round trips to big cities, people within 10 and 30 ms, the regions and AI data centres next door.</sub></td>
<td valign="top">🧠 <b><a href="https://normansrule.github.io/global-intelligence-atlas/app/#@37.6,-122.2,0.5&l=borders,ailabs,cloud&s=1">AI labs</a></b><br/><sub>When it was founded and what it works on, the labs around it, the compute nearest it.</sub></td>
</tr>
</table>

<p align="center"><sub>The picture at the top is the app itself, rendered with a sample weather grid and real NASA fire detections: the globe lit by the real Sun, city lights coming on along the line between day and night as the Earth turns, clouds, rain and lightning drawn as things in the scene.</sub></p>

---

## 🌍 At a glance


| | |
|---|---|
| **76 layers in 11 groups** | Live Earth (with hurricane forecasts, lightning, wildfire outlines, restricted airspace and GPS interference), air quality, US weather warnings, wildlife, economy and property, chemicals and environment, cameras, civic data, sky and space, Earth science, places, infrastructure, geopolitics and Intel |
| **Data sources and references** | Every source is listed in the app (About) and in [`docs/REFERENCES.md`](docs/REFERENCES.md) in American Psychological Association (APA) 7th edition style |
| **No server, no account, no key** | No application programming interface (API) keys needed. A static site on GitHub Pages; scheduled GitHub Actions jobs collect what browsers cannot fetch directly |
| **Weather you can see** | Real clouds from the forecast, rain and snow where they are falling, lightning in thunderstorms, and the glow and smoke of large fires, drawn on the globe rather than as symbols. Pick the Weather map style to switch it all on over a muted Earth, and any other style to switch it off |
| **Landmarks with photos** | Nearly 200 landmarks on every continent, drawn as what they are (ancient site, temple, castle, tower, bridge, natural wonder). Click one for its photo from Wikimedia Commons with the author's credit, a line from Wikipedia, its key figures from Wikidata and the landmarks nearby |
| **The Moon and the planets** | The real star sky with the Milky Way behind the globe, and the Sun, the Moon, every planet, Pluto and Jupiter's four big moons where they really are right now. Fly to any of them, turn it round on NASA-made maps, read its card and fly on; Earth brings you back |
| **Learn as you go** | Every layer has a card: what you are seeing, how it is measured, something to try, and its sources. Fifteen lessons, six guided tours and a quiz |
| **The air and the warnings** | The air people are breathing in about 400 places and at any spot you click, against the World Health Organization guidelines, with five days ahead; every live US weather warning drawn as its real area, with what to do |
| **Listen** | Any page read aloud in your system's own voice, and soft optional sound cues when something big happens, all made in the browser |
| **Works offline** | The app keeps a copy of every feed it has loaded on your device. When the connection drops it says so, shows the last copy with its age, and catches up when you are back. The Offline kit saves the whole atlas for a trip and answers "where am I" with the nearest city, the Sun, the Moon, the planets and the next space station pass |
| **Locked down** | A strict Content Security Policy (CSP) on every page (no inline scripts), every outside name and title escaped and fuzz-tested with hostile data, a desktop app that only fetches from listed hosts over HTTPS, and GitHub Actions workflows pinned to exact versions. Report a problem privately from the repository's Security tab |
| **Two ways to run it, one codebase** | The web app and the desktop app run the same `site/` folder, so they have the same features |

---

## 📲 Get the app

<table>
<tr>
<td width="33%" valign="top" align="center">

### 🌐 In your browser
<a href="https://normansrule.github.io/global-intelligence-atlas/app/"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-web-light.svg" /><img src="site/docs-media/btn-web-dark.svg" alt="Launch the atlas in your browser" width="300" /></picture></a>

Nothing to install. Works in any recent Chrome, Edge, Firefox or Safari, on a laptop, tablet or phone.

</td>
<td width="33%" valign="top" align="center">

### 📌 As an installed web app
Open the atlas, then choose **Install** in the address bar (Chrome, Edge) or **Share → Add to Home Screen** (iPhone, iPad). It opens in its own window and keeps working offline.

</td>
<td width="33%" valign="top" align="center">

### 💻 As a desktop app
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-windows-light.svg" /><img src="site/docs-media/btn-windows-dark.svg" alt="Download for Windows" width="220" /></picture></a>
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-macos-light.svg" /><img src="site/docs-media/btn-macos-dark.svg" alt="Download for macOS" width="220" /></picture></a>
<a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/btn-linux-light.svg" /><img src="site/docs-media/btn-linux-dark.svg" alt="Download for Linux" width="220" /></picture></a>

Flights and ships in real time, system notifications for your watch areas.

</td>
</tr>
</table>

<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="site/docs-media/flow-light.svg" /><img src="site/docs-media/flow-dark.svg" alt="How the data reaches you: more than 160 open sources are fetched by GitHub Actions every few minutes into a public snapshot that the web app reads; the desktop app also asks the live sources directly." width="100%" /></picture></p>

---

## 🖥 Web app and desktop app

Both are built from the same files, so every layer, tool and lesson is in both. The web app is tuned for the browser; the desktop app adds what a browser is not allowed to do.

| | 🌐 **Web app** (GitHub Pages) | 💻 **Desktop app** (Tauri) |
|---|---|---|
| **Open it** | [normansrule.github.io/global-intelligence-atlas/app](https://normansrule.github.io/global-intelligence-atlas/app/) | [Releases](https://github.com/Normansrule/global-intelligence-atlas/releases/latest): `.msi` / `.exe`, `.dmg` (Apple silicon and Intel), `.AppImage` / `.deb` / `.rpm` |
| **Code** | `site/` | the same `site/`, wrapped by [`desktop/`](desktop/) (`"frontendDist": "../../site"`) |
| **Layers, tools, lessons** | All | All |
| **Live data the browser cannot fetch** | Read from snapshots the GitHub Actions jobs publish every few minutes | Fetched directly (no cross-origin limits), so flights and ships are real time |
| **Ships worldwide** | Snapshot from the `live-data` branch | Live AISStream collector (with a free key) |
| **Notifications for watch areas** | Browser notifications | System notifications |
| **Offline** | Installable web app; a service worker keeps the app, textures and datasets | Everything bundled in the app |
| **Updates** | Every push to `main` | Every version tag builds a new release |

**Browser tuning:** draw calls are batched (one mesh per colour band, merged country outlines, a fast marker renderer), the pixel ratio is capped on high-density screens, an automatic quality setting steps down when the frame rate drops and rests when the tab is hidden, layers that depend on the view load only what is on screen, the page fetches the globe engine and its first modules in parallel (`modulepreload`), and on repeat visits the service worker answers the 1.4 MB engine, the Earth textures and images from its cache at once while refreshing them in the background.

---

## 🖼 Gallery

<p align="center"><img src="site/docs-media/global-intelligence-atlas-looks.gif" alt="East Asia on the globe cycling through the sensor looks: normal, night vision, thermal and an old cathode-ray screen" width="600" /></p>

<table>
<tr>
<td width="50%"><img src="site/docs-media/design-weather.jpg" alt="The globe with real clouds, rain bands, thunderstorms flashing with lightning and the smoke of large fires" /><br/><b>Weather you can see.</b> Clouds, rain, lightning and fire smoke drawn physically on the globe from today's data.</td>
<td width="50%"><img src="site/docs-media/design-live.jpg" alt="The Live section in the light theme, counting earthquakes and disaster alerts as rows of figures" /><br/><b>The world right now, counted.</b> Each row is a chart: one figure stands for a stated number of things. Click a row to see them.</td>
</tr>
<tr>
<td><img src="site/docs-media/design-app-dark.jpg" alt="The app in the dark theme with stars behind the globe" /><br/><b>Dark theme.</b> The same chart on ink, with stars behind the globe. It follows your system setting until you pick one.</td>
<td><img src="site/docs-media/design-home.jpg" alt="The home page: the headline The world right now, counted, live counts and a globe" /><br/><b>Home page.</b> Live counts from the US Geological Survey (USGS) and the National Aeronautics and Space Administration (NASA), tied to a globe that shows where they are.</td>
</tr>
<tr>
<td><a href="https://normansrule.github.io/global-intelligence-atlas/learn/"><img src="site/docs-media/learn.jpg" alt="The Learn page" /></a><br/><b>Fifteen lessons</b>, each with its equation, sources and a button that opens it on the globe.</td>
<td><img src="site/docs-media/design-mobile.jpg" alt="The app on a phone, with the globe and the section bar" width="260" /><br/><b>On a phone.</b> Every section works down to phone width.</td>
</tr>
</table>

> The pictures were taken from the app itself with recorded sample data (`tools/screenshots.py` retakes the older ones). After the site is live, **Actions → Refresh README screenshots** retakes them from GitHub Pages with live data.

---

## ✨ Features

Each line opens into the full story.

<details>
<summary><b>🌋 Live Earth</b></summary>

Earthquakes (U.S. Geological Survey (USGS)), natural events and storm tracks (NASA Earth Observatory Natural Event Tracker (EONET)), fire hotspots (NASA Fire Information for Resource Management System (FIRMS)), weather radar (RainViewer), physical clouds, rain, snow and lightning from the Open-Meteo forecast with fire glow and smoke from NASA FIRMS, disaster alerts (Global Disaster Alert and Coordination System (GDACS)), aurora (National Oceanic and Atmospheric Administration (NOAA) Space Weather Prediction Center (SWPC)), wind and temperature (Open-Meteo), rocket launches (Launch Library 2) and news pins (GDELT). Live flights worldwide with a flights board, 3D planes and a seat-back view; ships worldwide from the Automatic Identification System (AIS).
</details>

<details>
<summary><b>✈ Every plane and ship, in detail</b></summary>

Click a plane and its flight view reads like an airline's own tracker: the flight number and airline (BAW117 is British Airways BA 117), the aircraft model with its typical seats, range, length and wingspan, the country it is registered in (and whether it is military), what it is doing (climbing out of London, cruising at flight level 380, descending into New York), its scheduled route from airport to airport with the local time at each end, and how much of it is flown, with a 3D model of that exact aircraft type (real length, wingspan and engines, in the airline's tail colours). The globe draws the flight's path: the track flown in coral and the rest of the route dashed ahead to a ringed destination. Search a flight number (BA117) or an airline to find it in the air, and show only one airline's planes. Ships give their flag (from the first three digits of their radio identity), their type, size, destination and whether they fit the Panama Canal, and can be filtered to cargo ships, tankers or any other kind. Airports show every scheduled nonstop route out of them as gold arcs, with their busiest routes and main airlines. The airline, model, route and registration tables come from Virtual Radar Server's public-domain standing data and are kept in the site, so none of this needs a paid flight-tracking service.
</details>

<details>
<summary><b>🚀 Every rocket launch, in depth</b></summary>

Click a launch pad and its card becomes a launch page. A live countdown leads, with the status, how sure the time is, the launch window and the chance of good weather. It says when that is for you and at the pad, and whether it flies in daylight, at twilight (when the climbing plume can glow like a jellyfish over a dark coast) or at night. **Weather at lift-off** is the Open-Meteo forecast at the pad for the launch hour (wind and gusts, cloud, rain chance and the jet stream 10 km up) with what in it usually holds a launch. **Flight plan** lists every published step, from propellant loading to satellite deployment, with T− and T+ times, the abbreviations written out (Main engine cut-off (MECO)), ticked off live as the flight goes. **Where it goes** gives the target orbit, the heading it leaves on, worked out from the pad latitude and the orbit tilt, the seas and countries under its climb (and a warning when an inland pad drops spent stages on land), the free speed Earth's spin gives it, and where the booster lands. **Crew** shows who is aboard with their role, agency, age and days already spent in space. **The rocket** is drawn to scale beside the Statue of Liberty and the Saturn V, with its payload in cars, its weight in jumbo jets, its thrust against its weight and every launch it has flown as a square (red for failures). **Booster**, **Mission** and **The pad** give the serial and flight count, the customer and latest note, and how many launches the pad, the site, the provider and the world have seen. On the globe it draws the climb in orange, the first orbit in lilac, the booster landing spot and a 300 km circle; during the flight a red ring marks where the rocket should be by now. From The Space Devs' Launch Library 2.
</details>

<details>
<summary><b>🛰 Every satellite and space station, in depth</b></summary>

Click a space station or any satellite dot and its card becomes a satellite page. It opens with what the satellite is for in plain words (a crewed station, internet from space, navigation, weather, Earth imaging, phones, a spent rocket stage or debris) and, from the CelesTrak satellite catalogue (SATCAT), who owns it, when and where it was launched and how long it has been up. A live box ticks every two seconds with its speed (Paris to New York in so many minutes), height, the country or sea under it and whether it is in sunlight or in Earth's shadow. Its orbit is drawn to scale around the Earth, with its lowest and highest points and where it is now, and its height sits on a ladder from an airliner to the geostationary ring; the page says how much of each orbit is sunlit and how many sunrises it sees a day. **Where next** lists the countries and seas it will fly over in its next orbit with the minutes until each (a geostationary satellite says where it hangs instead). **What it can see** gives the radius of its horizon and the people in the cities inside it right now, and **its record** gives its catalogue numbers, kind, status, radar size against things you know, and the orbits flown and distance travelled since launch. On the globe it draws the footprint, a line down to the ground and the next orbit. Well-known ones get their Wikipedia photo. Orbits from CelesTrak with SGP4 in your browser.
</details>

<details>
<summary><b>🜂 Every storm, volcano and wildfire, in depth</b></summary>

Click a natural event and its card becomes an event page. It says where it is (the country as a button, or open water, and the nearest city), how long it has been going and when it was last reported, the weather there now, and the people living in the cities on the map near it as Isotype figures. A **storm** gives its sustained wind and its step on the Saffir-Simpson scale, called a hurricane, typhoon or cyclone depending on the ocean, with its wind over its life drawn over the coloured steps, how fast and which way it is moving and how far it has come; on the globe its track is coloured by strength. A **volcano** gets its photo and story from Wikipedia, counts the people within 10, 30 and 100 km (the distances volcanologists use), and says which way its ash would drift on the wind 5.5 km up, with the rings and an arrow on the globe. A **wildfire** gives its size against places you know, the fire weather (wind, humidity, rain chance), which way it would spread and how many satellite hotspots are burning near it. Icebergs give their size. Events from NASA's Earth Observatory Natural Event Tracker (EONET); weather from Open-Meteo.
</details>

<details>
<summary><b>◉ Every city, in depth</b></summary>

Click a city and its page gives the weather there now (temperature, what it feels like, today's range, wind and gusts, humidity, the Ultraviolet (UV) index) with the next 24 hours as a temperature line and the hours rain is likely. A daylight ribbon marks sunrise, sunset and now, says how much longer or shorter tomorrow is and gives the city's longest and shortest days of the year. Its people are drawn as Isotype figures with its rank in the world and in its country, and the top line names its country as a button and the local time. **Getting there** lists the nearest airports and how many places the main one flies to nonstop, with its farthest flight; **Within 100 km** counts the earthquakes, planes and cameras your layers show and gives the landmarks nearby as buttons; and **The other side of the Earth** finds the spot exactly opposite, the country or ocean there and the nearest city, with a button to fly to it. On the globe a gold circle marks 100 km round the city. Weather live from Open-Meteo; day length from the Sun's position; airports and routes from OurAirports and Virtual Radar Server's standing data.
</details>

<details>
<summary><b>⚑ Every country, in depth</b></summary>

Click a country and its page draws its people as rows of Isotype figures (one figure is always the same round number of people; blue figures live in towns and cities, ochre in the countryside), gives its population, area and density with its rank among all countries, and sets it against the world on income per person, life expectancy, life in towns and cities, internet use, electricity, renewable energy and forest, each with its trend since 1990. It says the time and whether it is day or night in the capital, lists languages, money, driving side, phone code and web suffix, counts what the layers you have on show inside its borders right now (earthquakes this week, planes in its sky, open natural events, live cameras, its landmarks), and gives its neighbours as buttons that fly you there. On the globe the country is outlined in gold, its neighbours are traced and its capital is pinned. Live from REST Countries, the World Bank and Wikipedia.
</details>

<details>
<summary><b>〰 Every earthquake, in depth</b></summary>

Click an earthquake and its card becomes an event page. It opens with the magnitude, the depth, the strongest shaking on the Modified Mercalli scale and how many people reported feeling it, the alert from the U.S. Geological Survey's Prompt Assessment of Global Earthquakes for Response (PAGER) in words, and the tsunami flag with what it really means. The energy is given in tonnes of TNT and Hiroshima bombs on a magnitude scale, and a cut-away drawing shows how far down it started, through the crust and mantle. The fault solution is drawn as a beachball and named (thrust, normal, or left- or right-lateral strike-slip) with the nearest plate boundary. The shaking contours from ShakeMap are drawn on the globe in their standard colours, with the nearby cities and the shaking each one felt. A table gives when the first (P) and second (S) waves reached nearby and distant cities, and both wavefronts sweep out across the globe 60 times faster than real, leaving the shadow the Earth's core casts. The foreshocks and aftershocks are counted, plotted and ringed on the globe, and the card says how well the quake is located. All of it comes live from the USGS; the travel times, energy and aftershock window come from published formulas (IASP91, Gutenberg and Richter, Gardner and Knopoff).
</details>

<details>
<summary><b>🪐 The Moon, the planets, eclipses and a cinematic Earth</b></summary>

The globe is lit by the real Sun: mountains cast shading from the Sun's direction, the oceans glint where sunlight reflects toward you, the air glows blue on the day side and red-orange along the line of sunset, and city lights come on only where it is dark. Behind it is NASA's Tycho star map with the Milky Way, and the Sun, the Moon, the eight planets, Pluto Jupiter's four big moons and (since v2.21) the thirteen big moons of Saturn, Uranus and Neptune, and (since v2.22) Phobos, Deimos, Charon, Ceres, Vesta and Bennu, at their true positions, sizes and distances, worked out in the browser by [Astronomy Engine](https://github.com/cosinekitty/astronomy) and turned the way the International Astronomical Union (IAU) says each one faces, so the Moon shows its real phase and wobble (libration) and Saturn's rings their real tilt. The planet button by the zoom buttons (or Explore → The solar system) opens the whole solar system from above, with the asteroid and Kuiper belts and the farthest spacecraft (Voyager 1 and 2, New Horizons); click a name and the camera flies there and you can turn it and zoom in, on the Moon, Mars and Mercury down to the finest map NASA publishes; the space bar flies on to the next one, Orbits draws their paths, and Earth flies back to the globe. Maps come from Solar System Scope (Creative Commons Attribution 4.0, made from NASA mission imagery) and NASA 3D Resources (public domain); close to the Moon, Mars or Mercury the atlas also loads NASA's own full global mosaic from Solar System Treks. Links can open in space (`#…&sp=saturn`).

**Eclipses and landing sites.** Explore → Eclipses lists the coming eclipses of the Sun and the Moon; Watch runs the time machine through one while the real shadows are drawn: the Moon's shadow sweeping across the globe (its centre within 20 km of NASA's greatest-eclipse point) and the Earth's copper-red shadow on the Moon. Gold pins mark 17 landings on the Moon and 10 on Mars, each with its story.
</details>

<details>
<summary><b>🦌 Wildlife: where to see any animal</b></summary>

Search for an animal (a moose, a snow leopard, a puffin) and the atlas ranks the places you are most likely to see it, as a percentage: of all sightings of that kind of animal reported in a region in the last ten years, the share that were this one, from the Global Biodiversity Information Facility (GBIF) and iNaturalist. Each place gives the best months, where it was last seen and photos under Creative Commons licences. Thirty-six hotspots of unique animals, from Madagascar to the Galápagos, list what lives only there.
</details>

<details>
<summary><b>🫁 Air quality, everywhere and at any spot</b></summary>

About 400 places (every capital, then the biggest cities at least 160 km apart) are coloured by the US Air Quality Index now, from green (good) to maroon (hazardous); taller badges are worse air and red or worse ones pulse. Click one and its page opens with a gauge and the index in words, then **who should take care and what to do** (the US Environmental Protection Agency's advice for that band), the **main pollutant and why** (ozone on sunny afternoons, fine particles from traffic, heating and burning, desert dust on the wind, smoke when fire hotspots burn within 300 km), the fine-particle dose as **cigarettes a day** (Berkeley Earth: 22 µg/m³ for a day is about one), the ultraviolet (UV) index, desert dust and whether the air is better or worse than this time yesterday. **Next five days** draws every hour as a bar in its band colour and names the cleanest hours today and tomorrow. Folded underneath: each of six pollutants against the World Health Organization (WHO) 2021 guideline, and pollen in Europe. Click any spot on the ground and **Here now** gives its air in one line, with a button for the full page. Values come from the Copernicus Atmosphere Monitoring Service (CAMS) models through Open-Meteo, about 40 km worldwide and 10 km in Europe, so they describe the area rather than one street; an hourly snapshot keeps the layer working when the service cannot be reached.
</details>

<details>
<summary><b>⛈ US weather warnings, in depth</b></summary>

Every live warning, watch and advisory from the US National Weather Service (NWS) is drawn as the exact area it covers, in the NWS map colours: red tornado warnings, orange severe thunderstorms, dark red flash floods, pink winter storms, coral heat, deep pink fire weather. Storm-based warnings carry their own outline; alerts issued by forecast zone get theirs from the zones they name. Choose warnings only, warnings and watches, or every alert. An alert's page opens with its kind and a bar counting down the time left, the headline, and the three Common Alerting Protocol (CAP) words (how serious, how soon, how sure) in plain English; then the cities inside the area and about how many people live in them, **what to do** in a box of its own, other alerts over the same zones as buttons, and the full text folded away. A snapshot made every few minutes on GitHub keeps it working when the browser cannot reach the NWS. The atlas is not a warning system: always follow local officials.
</details>

<details>
<summary><b>🎧 Listen and sound</b></summary>

The headphones button in the header of every page reads it aloud with the voice your system already has (the Web Speech API): the title, the line under it and the main text, never the folded sections, and it stops when the page changes. The speaker button in the top bar switches on quiet sound cues, made on the spot with the Web Audio API so there are no audio files: a soft tick when a page opens, a two-note chime when something big appears in Just in (lower for bigger events) and a low double pulse for a tornado or extreme warning. Sound starts off and remembers your choice.
</details>

<details>
<summary><b>⚠ Every disaster alert and power plant, in depth</b></summary>

A disaster alert from the Global Disaster Alert and Coordination System (GDACS) opens into its level in plain words, the people living inside the rings its hazard uses, the earthquake or storm behind it and the alerts nearby. A power plant gives its capacity, how much of it is really used against the typical figure from the U.S. Energy Information Administration (EIA), the carbon dioxide per unit of power over its life from the Intergovernmental Panel on Climate Change (IPCC), the country's power mix and, for wind and solar, the wind and sunshine there now.
</details>

<details>
<summary><b>☁ Chemicals and environment</b></summary>

Pesticide use by county and by square mile, the U.S. Environmental Protection Agency (EPA) Toxics Release Inventory (TRI), CalEnviroScreen pollution burden by census tract, environmental violations from EPA Enforcement and Compliance History Online (ECHO), and pesticides measured in rivers, lakes and wells from the Water Quality Portal, compared with EPA drinking-water limits.
</details>

<details>
<summary><b>🛳 Infrastructure and open data</b></summary>

Undersea cables, pipelines, trade routes, chokepoints, ports, artificial intelligence (AI) data centres, nuclear sites, spaceports, financial centres and critical minerals. Eight of these layers can draw independently sourced open data (Wikidata, the National Geospatial-Intelligence Agency (NGA) World Port Index, TeleGeography, the U.S. Energy Information Administration (EIA) and Epoch AI), refreshed monthly, and so can conflict zones and watch regions (the Uppsala Conflict Data Program (UCDP)); About → Datasets switches between open data and World Monitor’s curated lists.
</details>

<details>
<summary><b>📰 News: world headlines and live news channels</b></summary>

The News tab lists the latest stories from 16 publishers' own feeds around the world (filter by region or word; each opens on the publisher's site, with the picture the publisher attached to it in its feed) and plays 22 free live news channels from the broadcasters' official streams: their YouTube live stream, or their own HTTP Live Streaming (HLS) stream. Every headline and channel says who owns it (public, state or commercial), as World Monitor does. `news.yml` refreshes both every 30 minutes.
</details>

<details>
<summary><b>🕵 Intel and the Intelligence toolkit</b></summary>

Declassified documents on a map and timeline, a redaction inspector for Portable Document Format (PDF) files, photo location from its metadata, a shadow clock and web-archive lookups. The toolkit, adapted from [Osiris](https://github.com/simplifaisoul/osiris), looks up domains, networks, software flaws (Common Vulnerabilities and Exposures (CVE)), sanctions lists and crypto wallets straight from public registries, and ranks conflict zones by live reports.
</details>

<details>
<summary><b>⏪ Replay, terrain and the view from the ground</b></summary>

Replay the last two weeks of flights, ships, alerts and fires; real terrain and 3D buildings at street level; the sky above any place; a time machine for day, night and the seasons; trace how a place is connected (power, internet, cameras).
</details>

<details>
<summary><b>🧩 Editions and plug-ins</b></summary>

Every layer describes itself (sources, licence, refresh, capabilities). Choose an edition (Full, Classroom without surveillance or conflict layers, or Lite) and add plug-in layers from a web address (URL).
</details>

<details>
<summary><b>🎓 Learning</b></summary>

Fifteen lessons on the [Learn page](https://normansrule.github.io/global-intelligence-atlas/learn/), six narrated tours (the Ring of Fire, arteries of the internet, chokepoints of world trade, orbits, the seasons, energy and minerals), the “Where on Earth?” quiz scored by great-circle distance, and a measuring tool that gives distance, bearing and the light time through fibre.
</details>

**Keyboard:** `/` search · `Ctrl+K` find anything · `C` trace · `[` `]` time speed · `\` live time · `S` area scan · `1`–`4` sensor looks · `5` heads-up display (HUD) · `6` Print · `T` tours · `Q` quiz · `M` measure · `R` spin · arrows pan · `+` `−` zoom · `Esc` close. **Share a view:** the address bar always holds the camera, base map and layers, for example `app/#@26.5,56.3,0.35&b=imagery&l=waterways,routes`.

---

## 📊 Progress

**Roadmap:** `████████████████████████████░░` **94 %** (8 of 12 items done, 4 in progress; [`HANDOFF.md`](HANDOFF.md) section 9 has the details)

| # | Roadmap item | Status | Shipped in |
|---|---|---|---|
| 1 | Data health panel and source monitor | ✅ Done | v2.1 |
| 2 | Accurate aircraft types | ✅ Done | v2.1 |
| 3 | Fire hotspots and weather radar | ✅ Done | v2.1 |
| 4 | Watch areas and alerts | ✅ Done | v2.1 |
| 5 | Ships worldwide | ✅ Done | v2.2 |
| 6 | Terrain and buildings for the ground view | ✅ Done | v2.3 |
| 7 | History and replay | ✅ Done | v2.4 |
| 8 | Layer plug-in system and editions | ✅ Done | v2.5 |
| 9 | Open data in place of World Monitor’s lists | 🟡 In progress: 10 of 12 layers `██████████░░` | v2.9, v2.95 |
| 10 | Desktop polish: code signing, signed auto-updates, offline snapshot | 🟡 In progress: offline mode, native notifications and signed auto-updates done (updates start once the owner's key is set); code signing next | v2.1, v2.14, v2.81, v2.94 |
| 11 | Accessibility and languages | 🟡 In progress: list view, high contrast, four languages for the frame, the cards and numbers done; longer built sentences and a native review next | v2.71, v2.75–v2.77 |
| 12 | Code health: type checks, linting, splitting `main.js` | 🟡 In progress: linting and type checks of the pure modules done; wider type checks and splitting `main.js` next | v2.77, v2.93 |

**Still to move to open data (item 9):** pipelines (Global Energy Monitor) and trade routes. No open source with drawn routes for either has been found yet.

| Milestone | What it brought |
|---|---|
| v1.1 – v1.12 | Released as Terra Atlas: the globe, live layers, flights, cameras, tours, the quiz and the desktop app |
| v2.0 | Its own project, with references, a handoff guide and its own data jobs |
| v2.1 – v2.5 | Roadmap items 1 to 8 |
| v2.6 – v2.8 | Chemicals and environment |
| v2.9 | Open data for seven infrastructure layers |
| v2.10 | The Global Intelligence Atlas (GIA) repository launch: this README, browser tuning, release branding |
| v2.11 | Cameras from 22 more agencies and Osiris's worldwide webcam list, the rest of World Monitor's map datasets, markers that share a spot, economy, property and industry |
| v2.12 | A News tab: headlines from 16 publishers' own feeds around the world and free live news channels from broadcasters' official streams |
| **v2.96** | **Smoke and dust forecast: four days of smoke, haze and desert dust on the globe, with a time slider and the worst places explained** |
| v2.95 | Open data for conflict zones and watch regions (UCDP's recorded events) and AI data centres (Epoch AI) |
| v2.94 | Signed automatic updates for the desktop app (once the owner's signing key is set) |
| v2.93 | Code health: TypeScript checks the pure modules on every push, and the handoff guide is up to date again |
| v2.92 | Every source checked live with the atlas's own readers (Data health and the weekly probe), live data every few minutes again, air quality fixed |
| v2.91 | Simulators and tools, one step away: a Simulate section (K), Find a tool and Recent, every tool in Ctrl+K, links that open a tool |
| v2.90 | River levels and flood gauges: about 12,000 US river gauges by flood category, with forecasts, hydrographs and record crests in plain words |
| v2.89 | US airport delays: the FAA's ground stops, ground delay programs, delays, closures and deicing as pins at US airports, explained in plain words |
| v2.88 | Space weather now: NOAA's radio blackout, radiation storm and geomagnetic storm levels, the solar wind, flares and the three-day outlook, with the affected side of the Earth shaded |
| v2.87 | Car parks: how full about 800 counting car parks are now, against their usual level for the hour, as a sign of how busy shops and town centres are |
| **v2.86** | **Elevation profile on measured lines: the ground and the sea floor under any line you measure, with climb, descent and a point-by-point reading (Terrain Tiles)** |
| v2.85 | The Outlook: what may happen next, with each forecast's chance, date and source (markets, Metaculus, VIEWS, IMF, NOAA, NHC, elections), pins on the globe, aftershock odds (E) |
| v2.84 | Company jets: jets the public register ties to 63 listed companies, their trips, and possible deal hints marked as speculation |
| v2.82 | Ocean currents and sea temperature: today's surface current moving across every ocean, coloured by water temperature (Copernicus Marine, through Open-Meteo) |
| v2.81 | The Atlas with no internet and on paper: the Atlas book (about 47 printed pages: maps, every country, cities, sky, Moon, planets, finding your way) and a full offline mode (today's world, NASA's satellite map, the whole site) |
| v2.80 | Before and after: NASA's daily satellite picture of one place on two days, with a slider between them (J); four pictures; a button on fire, storm, quake, dam and alert cards |
| v2.79 | 3D cities closer to the real thing: the City model (a block of the city as a 3D model on its real ground), buildings drawn part by part with domes, spires and courtyards, a card for every building |
| v2.78 | The Earth in real space on both themes; Earth and space as two views; a calmer, more realistic globe; Clean view (H) |
| v2.77 | Numbers in sentences in four languages; ESLint on every push (roadmap item 12 started); the v2.76 Tests fix |
| v2.76 | The cards in Spanish, French, German and Portuguese (about 6,000 phrases each); a Translate link on headlines |
| v2.75 | The frame of the atlas in Spanish, French, German and Portuguese (roadmap item 11); landing-site pop-ups |
| **v2.74** | **Helicopters with turning rotors (33 real models), 105 more aeroplanes in 3D with wheels up in flight, warships, cruise ships and 19 new kinds of service boat** |
| **v2.73** | **Homes for sale and sold as price tags (France, England and Wales, United States), every kind of ship coloured and counted with navies and coast guards, ships that keep moving between reports** |
| **v2.72** | **Drop in: drag the figure onto the map for a street view you can walk through (open panoramas) and a photo view of the spot from openly licensed photos** |
| v2.71 | Modern business jets (6 real models, about 50 types), ships in detail, the Command look and radar, solar-system pop-ups; In view, as a list, and high contrast (roadmap item 11 started) |
| v2.70 | Flight watch (up to eight flights side by side, with emergency, landing and lost alerts) and Live from the ISS |
| v2.69 | Faster start-up (7.8 MB instead of 13.9 MB), Sites at risk for your own list of places, Style studio |
| v2.68 | Where was this? gives a radius you can defend: a circle on the globe holding 80 % of the clues' weight, with the evidence for and against |
| v2.67 | NASA data in three tools: an asteroid tracker in the space view, an exoplanet hunter, a fire map for any of the last 7 days |
| v2.66 | Motion after anime.js: cards that assemble themselves, a front page whose dots ripple and orbits draw themselves, Calm motion |
| v2.65 | Transit routes and whole networks (click a bus or tram for its line and stops), a click that zooms to fit the thing, landing gear to scale, GitHub checks green again |
| v2.64 | Helicopters as detailed 3D models, the plain map by default (no automatic tilt, blur or crosshair), a loading screen that waits for the Earth, NASA's machines with their renderings, 3D models and real photos |
| v2.63 | A city closer to real life: buildings shade each other, the street sky follows the Sun clock, one click to the real photographed 3D city |
| v2.62 | Shadows where the real Sun puts them in the city close-ups, golden low-Sun light, and a Sun clock that moves the Sun through the day and the year |
| v2.61 | Each view keeps its own overlays (nothing from the globe over space), Where was this? turns away files with no place clue and reads the echoes, ships under a real sky |
| v2.60 | Where was this? from the home page (drop, paste, W), the photo AI looking for road, writing and land clues, ships under way with their wake, real building colours |
| v2.59 | Planes in flight (wheels up, climb attitude, working lights, contrails), a where-am-I trail that flies you back out, balconies on blocks of flats |
| v2.58 | Easier to find your way (every key on one sheet, Back through the cards you opened), ships with real hull lines and their names, roofs with their real shape in drawn cities |
| v2.57 | Polish: each airliner on its own type's landing gear (wheel counts and spacing), ATR 72s in 3D, view links that work in an open atlas, pictures that fail without security-policy errors |
| v2.56 | The outbreak simulator: a fictional germ spreading on real flights between 1,503 cities, with a public-health response (testing, travel limits, masks, vaccines), a heat map, a timeline and the lives saved |
| v2.55 | Flight status: departure and arrival against the timetable, delay, terminal, gate and baggage belt, gate-to-gate timeline, the aircraft's next flight, connection risk and the on-time record |
| v2.54 | "Where was this?" with real AI on the web (country then city from a photo, language and sounds from a recording), example photos and recordings, and every upload checked and rebuilt |
| v2.53 | Fly into a city at its real size: the view leans in as you zoom, a tilt-shift lens, photoreal 3D Tiles at true scale with your own key (Google, Cesium ion or any 3D Tiles address), roofs from the aerial photograph, live camera screens in the city, about 2,500 more US traffic cameras |
| v2.52 | A photoreal Earth: physical atmospheric scattering, live satellite clouds with shadows, Vivid style, Future view heads-up layer and The world right now card |
| v2.51 | The impact simulator: a nuclear blast or an asteroid anywhere on the globe, with fireball, shock wave, damage rings, mushroom cloud, fallout, craters, ocean waves and a rough casualty count |
| v2.50 | Real 3D aircraft: a detailed model of the exact type for 39 aircraft (68 type codes) from FlightGear via Flightradar24, scaled to real length, with landing gear |
| v2.49 | Planets, ships and planes that look more real: Saturn's ring shadow, darker edges and drifting bands on the giants, Mars without the blue cast, the Sun's shadows on ships, simpler airliner windows |
| v2.48 | Aircraft that look like real ones: aerofoil wings and tail, shaped engines, fairings, the airline's name, propeller blades; a sunlit close-up on a concrete apron |
| v2.47 | A more lifelike sky (8,920 real stars in their colours, all 88 constellations), planes with a detailed model for every class and landing gear, ships on a rippled sea, cities lit by the sky |
| v2.46 | "Where was this?": a photo or a sound to a pin on the globe from its GPS, camera clock, mains hum, road side, writing and language, plus an on-device AI in the desktop app |
| v2.45 | A more lifelike Earth (moving sea and Sun glint, haze, city glow, Ultra quality), planets in relief with air halos, a space view free of Earth widgets, Tauri 2.13 for the desktop alert |
| v2.44 | Shipwrecks of the world from Wikidata, each with a photo of the ship; the Analyst ranks oldest, newest and deadliest and answers follow-ups; every CI step checked |
| v2.43 | The Analyst: ask what is on the globe and get a ranked, clickable answer; dams of the world from Wikidata, each with its own photo |
| v2.42 | Track anything with a trail, readout and camera hand-off; global context; the scene director for camera tours and clips; Noir; real photos on more cards |
| v2.41 | After God's Eye View: world radio with a tuner, detection boxes, contacts, directions, drawing, live transit and bike share; real photos first, and drawn views labelled as representations |
| v2.40 | The hilltop view: stand on the real hills and look across the city in 3D, with labels over what you see; WCAG 2.2 AA accessibility; desktop security updates |
| v2.39 | A wildfire tracker: hot spots by age, each fire's spread played back over 7 days, and the view from the ground |
| v2.38 | A world clock with a meeting finder, and a website deploy that retries by itself |
| v2.37 | Visitors from other stars: ʻOumuamua, Borisov and 3I/ATLAS on their real open paths, where each is now and how fast it is leaving |
| v2.36 | **A sleeker look (frosted map controls, one-line layer rows, info buttons) and 22 spacecraft at work: L1, L2, Mars, Parker Solar Probe and the missions on the way** |
| v2.35 | **Countries in the news: every country shaded by how many credible headlines name it, coloured by what they are about** |
| v2.34 | **Six asteroids on their real orbits: where each is, its next close pass by the Earth (Apophis in 2029), and the spacecraft that went there** |
| v2.33 | **Companies and countries in the news from credible outlets, by angle; Dock with the ISS you can look around in, with the Earth below; smoother zooming** |
| v2.32 | **Six famous comets on their real orbits, with tails near the Sun, where each is now, when it comes back, its meteor showers and the spacecraft that visited** |
| v2.31 | **Tonight's sky from anywhere, the next 60 days of Moon phases, close passes, meteor showers and eclipses, and the far spacecraft from Earth now** |
| v2.30 | **The Sun, the planets and their moons in depth: your weight and the Sun on each world, when it rises and the best night to see it, the trip from Earth and the next launch window, its air, its size and the spacecraft that went there** |
| v2.29 | **Markets, cloud regions and AI labs in depth: the local time and trading status of every exchange with the world's trading day, round trips and people within reach of each cloud region, the compute near each AI lab** |
| v2.28 | **Conflict zones, watch regions and military bases in depth: each theatre's size, countries, people, bases and what is at stake; each base's network, rival powers within 1,000 km and what it overlooks** |
| v2.27 | **Spaceports and mines in depth: Earth's spin and sea-safe launch directions with the orbits they reach, each mine's share of world output, its way to the sea, where its mineral is refined and priced** |
| v2.26 | **Chokepoints, pipelines, trade routes and AI data centres in depth: ships passing each strait and which way, pipeline flow as pools and shares of the world, routes stop by stop, the power each AI site needs and the power stations near it** |
| v2.25 | **Live watch layers (hurricane forecasts with their cones, lightning, US wildfire outlines, restricted airspace, GPS interference) and the whole atlas offline: space, close-ups, docking and the live layers keep working with no internet, each saying how old its copy is** |
| v2.24 | **Dock with the ISS: fly a capsule to the station by hand or on autopilot, with real orbital drift, real docking limits and the real Earth below; positions and geo: links in search** |
| v2.23 | **References and assumptions on record: what each release assumes or approximates, in `docs/ASSUMPTIONS.md`; the change list and licence notices brought up to date; every version number checked** |
| v2.22 | **The small worlds: Phobos, Deimos, Charon, Ceres, Vesta and Bennu, the odd-shaped ones in their real shapes, each where it really is now** |
| v2.21 | **Thirteen big moons of Saturn, Uranus and Neptune, placed by the TASS 1.7 and GUST86 theories, with NASA maps; the desktop app builds on Windows again** |
| v2.20 | **The whole solar system: space opens on every planet where it is today, with the asteroid and Kuiper belts and the farthest spacecraft; click a planet to fly there; sharper NASA maps as you fly in close to the Moon, Mars and Mercury** |
| v2.19 | **A whole city up close: tilt to look across it, buildings with windows lit by the real Sun and after dark, parks, woods, rivers and lakes with trees and rippling water, pavements, lane lines and street lamps** |
| v2.18 | **Close-ups that behave like the real thing: traffic that keeps its distance and queues at red lights, ship wakes at the Kelvin angle, and navigation, head and tail lights after dark** |
| v2.17 | **The finished Earth 14 to 17 % sooner with 0.8 MB less before it, lifelike planes up close with their real lights, a redesigned README, the Sun-lit Earth under close-up imagery instead of black, cables that fade at the whole-globe view, and a repeatable first-visit timer** |
| v2.16 | **Lifelike close-ups (3D ships at real size, simulated traffic on real roads, buildings), a faster first view, animal photo galleries, the Print look and about 1,700 more cameras** |
| **v2.15** | **Air quality everywhere, US weather warnings drawn as their real areas, Listen and sound** |
| **v2.14** | **Ships in 3D with their cargo, and in-depth pages for every disaster alert and power plant** |
| **v2.13** | **Click anything for the whole story: in-depth pages for every plane, ship, airport, port, undersea cable, nuclear plant, earthquake, natural event, country, city, satellite and launch; the Counted world redesign** |

Full release notes: [`CHANGELOG.md`](CHANGELOG.md).

---

## 🎨 Design

The look is called **Counted world**. It borrows from Isotype, the picture-statistics language Otto Neurath and Gerd Arntz made in 1920s Vienna so that anyone could read public numbers, which is exactly what this project is for.

- **Quantities are counted, not decorated.** Where the app tells you how many of something there are, it draws a row of identical little figures, and the row says what one figure stands for ("one figure = 5"). Single facts get a single figure.
- **Colour names a category.** A small flat palette: red for hazards and anything live, ultramarine for actions, selection and focus, ochre for warnings and time, green for links and things that are switched on. No gradients, no glow, no frosted glass.
- **Two typefaces with jobs.** Jost, a geometric face in the spirit of the Isotype charts, for headings and numbers; Atkinson Hyperlegible, designed by the Braille Institute for low-vision readers, for everything you read.
- **Day is a map on paper, night is the same map at sea.** Day is warm, slightly yellowed paper (#ece5d6) with ultramarine ink; night is deep navy (#0b1524) with pale blue, sea green and amber. Every colour is a token with a day and a night value, checked for contrast in both (every text pair is at least 4.6 to 1). A faint graticule sits behind the website's hero, the globe rests on paper by day and among stars at night, and switching spreads the new theme out from the button as a circle.
- **Motion arrives, then holds still.** Things move when they appear or when you act: the website's hero settles in line by line, sections rise in as you scroll, numbers count up, links and rows answer the pointer, buttons press in by 3 %, and pages cross-fade. Nothing loops or moves on a timer, and only position and opacity are animated so it stays smooth. With reduced motion switched on in your system, nothing travels; colour changes still show what happened.
- **One object, one story.** The home page pins a single live globe and lets the story scroll past it; every chapter steers the globe rather than showing a picture of it.
- **Fewest words, most information.** Each item shows one line; click it for the full detail, the sources and a button into the globe. Long explanations fold to a single line until you open them.
- **One spacing and type scale.** Five text sizes and a 4-point spacing scale, shared by the app and the website, so panels line up and nothing overlaps (checked at six window sizes by `tests/e2e/overlap.py`).
- **The weather is physical.** Clouds, rain, lightning and smoke are drawn as things in the scene, lit by the real Sun, rather than as icons, in a handful of draw calls so ordinary laptops keep up.

The full design profile is in [`PRODUCT.md`](PRODUCT.md); the tokens are at the top of [`site/app/css/atlas.css`](site/app/css/atlas.css) and [`site/assets/site.css`](site/assets/site.css).

---

## 🔧 How it works

```mermaid
flowchart LR
    subgraph Jobs["GitHub Actions (scheduled)"]
      LV["live.yml<br/>every few minutes"]
      HS["history.yml<br/>hourly"]
      RG["regional.yml · open-data.yml<br/>weekly · monthly"]
      IN["intel.yml · data.yml<br/>daily"]
    end
    subgraph Branches["Data branches"]
      LD[("live-data")]
      HI[("history")]
      RD[("regional-data · open-data")]
      MN[("main: data/intel, cameras, networks")]
    end
    LV --> LD
    HS --> HI
    RG --> RD
    IN --> MN
    subgraph Site["site/ (one codebase)"]
      F["feeds.js<br/>timeouts · cache · status"] --> L["layers<br/>load → channels → describe"] --> C["compose()<br/>only changed channels redraw"] --> G["globe.gl + three.js<br/>batched draw calls"]
    end
    LD & HI & RD & MN --> F
    API["Public APIs the browser can reach<br/>USGS · NASA · NOAA · CelesTrak · Open-Meteo …"] --> F
    Site --> P["GitHub Pages<br/>web app"]
    Site --> D["Tauri<br/>desktop app"] --> R["GitHub Release<br/>.msi · .exe · .dmg · .AppImage · .deb · .rpm"]
```

- **Every layer is one object** with `load()`, `channels()`, `describe()` and `learn`. Adding a layer means adding one object to the registry ([`site/app/js/registry.js`](site/app/js/registry.js)).
- **Honest failure:** each layer shows a status dot; when a source is down or blocked, its card says what failed.
- **Data jobs** write orphan branches that the app reads through raw GitHub URLs, so the site itself stays static.

```
site/                 everything GitHub Pages serves (and the desktop app packages)
├── index.html        home page (live counts and a globe)
├── assets/           website styles and scripts (site.css, site.js, home.js)
├── app/              the globe: js/ (one module per feature), css/, data/, textures/, vendor/ (globe.gl + three.js)
│   ├── css/atlas.css     every colour, size and motion token, light and dark
│   ├── js/theme.js       light and dark themes for the page and the 3D scene
│   └── js/skyfx.js       clouds, rain, lightning and fire drawn on the globe
├── learn/ fluid/ download/ credits/
└── sw.js             offline cache
desktop/              Tauri 2 shell around site/
tools/                data jobs, screenshots, references
tests/                headless-browser and Node tests
.github/workflows/    pages · desktop · tests · live · history · regional · open-data · intel · data · health · aircraft-db · screenshots · video
```

---

## 🚀 Run it yourself

**Use it:** open the [web app](https://normansrule.github.io/global-intelligence-atlas/app/), drag to spin the globe and scroll to zoom. The bar on the left opens the sections: **Layers** to switch things on, **Live** for what is happening right now (counted), **Explore** for tours, the quiz and lessons, **Tools** for measuring and tracing. Click anything on the globe for its card. The half-filled circle at the top right switches between light and dark.

**Preview locally** (any static server):

```bash
git clone https://github.com/Normansrule/global-intelligence-atlas.git && cd global-intelligence-atlas
cd site && python3 -m http.server 8080          # open http://localhost:8080/app/
```

**Publish your own copy:** Settings → Pages → Source: GitHub Actions. [`pages.yml`](.github/workflows/pages.yml) publishes `site/` on every push. Start the data jobs once by hand (`gh workflow run live.yml`, `intel.yml`, `data.yml`, `regional.yml`, `open-data.yml`, `economy.yml`, `news.yml`, `aircraft-db.yml`, then `history.yml`); after that they run on their schedules.

**Desktop release:** push a version tag and [`desktop.yml`](.github/workflows/desktop.yml) builds every platform and attaches the files to a GitHub Release:

```bash
git tag v2.14.0 && git push origin v2.14.0
```

The builds are not code-signed, so Windows SmartScreen and macOS Gatekeeper ask you to confirm the first launch (the Download page explains how).

**Optional keys** (repository secrets): `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` for a better flight feed, `FIRMS_MAP_KEY` for fire hotspots, `AISSTREAM_KEY` for ships worldwide, `WSDOT_ACCESS_CODE` for Washington's official camera list (the public list is used without it), `CENSUS_API_KEY` (free) for the U.S. county home values. A small Cloudflare Worker in [`proxy/`](proxy/) gives the web app real-time flights too.

**Tests** (headless Chromium with software WebGL; the same tests run in GitHub Actions):

```bash
pip install playwright && python -m playwright install chromium
MOCK_REAL=1 bash tests/e2e/run.sh test_v2.py     # expect "SUMMARY 15 / 15"
bash tests/e2e/run.sh overlap.py                  # expect "no overlaps" at six window sizes
bash tests/e2e/run.sh test_pins_zoom.py            # pins stay on screen down to the closest zoom
python3 tests/docs/check_readme.py                # README pictures, links and progress tracker
```

**Rebuild the references, screenshots and animations:** `python3 tools/build-references.py` · `python3 tools/screenshots.py` · `python3 tools/make_gif.py` · `python3 tools/make_gif.py --looks`. Developer guide: [`HANDOFF.md`](HANDOFF.md).

---

## 📚 Data and references

Every library, data set and paper is cited in APA 7th edition style in [`docs/REFERENCES.md`](docs/REFERENCES.md) (over 300 references), with a second table showing where each is used and under which licence. The app’s About panel lists the same sources.

What the atlas **assumes, approximates or could not verify**, and why it picked one source over another, is written down release by release in [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md): for example, that Phobos's position in 2026 extrapolates a theory fitted to observations up to 2005, that the asteroid belt's rocks are illustrative, and that a ship's cargo is inferred from its type and size. Each item is marked as an assumption, an approximation, something not verified, or a judgement between sources.

Key references:

- Habib, E. (2026). *World Monitor* [Computer software]. GitHub. https://github.com/koala73/worldmonitor
- simplifaisoul. (2026). *Osiris: Open source intelligence & reconnaissance integrated system* [Computer software]. GitHub. https://github.com/simplifaisoul/osiris
- Asturiano, V. (2026a). *globe.gl* [Computer software]. GitHub. https://github.com/vasturiano/globe.gl
- Bird, P. (2003). An updated digital model of plate boundaries. *Geochemistry, Geophysics, Geosystems, 4*(3), Article 1027. https://doi.org/10.1029/2001GC000252
- U.S. Geological Survey. (n.d.-a). *Earthquake Hazards Program: GeoJSON summary feeds* [Data set]. Retrieved October 14, 2026, from https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php

The full list, with retrieval dates for live feeds, is in [`docs/REFERENCES.md`](docs/REFERENCES.md). How to cite this project: [`CITATION.cff`](CITATION.cff).

---

## 🙏 Credits

**Global Intelligence Atlas (GIA) is built on the basis of [World Monitor](https://github.com/koala73/worldmonitor) by [Elie Habib](https://github.com/koala73)**, a real-time global intelligence dashboard. Its 3D-globe concept, layer catalogue, curated datasets and country outlines come from that project, and World Monitor stays credited in the app, on the Credits page and in [`NOTICE.md`](NOTICE.md), which records what was taken and what changed.

| Project | How GIA uses it |
|---|---|
| [World Monitor](https://github.com/koala73/worldmonitor) · AGPL-3.0 | The basis: concept, curated datasets, country outlines |
| [Osiris](https://github.com/simplifaisoul/osiris) · MIT | Design of the Intelligence toolkit, the conflict-zone list and its worldwide public webcam list |
| [globe.gl](https://github.com/vasturiano/globe.gl) · [three.js](https://github.com/mrdoob/three.js) · MIT | 3D globe, tile engine, shaders |
| [satellite.js](https://github.com/shashwatak/satellite-js) · MIT | Orbit propagation (Simplified General Perturbations 4, SGP4) |
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) · MIT | Positions and spin of the Sun, Moon, planets, Pluto and Jupiter's moons |
| [Solar System Scope textures](https://www.solarsystemscope.com/textures/) · CC BY 4.0 · [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) · public domain | Maps of the Sun, Moon and planets, and the star sky |
| [Tauri](https://github.com/tauri-apps/tauri) · MIT / Apache-2.0 | Desktop app |
| [WebGL Fluid Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) · MIT | Fluid lab |
| [hls.js](https://github.com/video-dev/hls.js) · Apache-2.0 | Live camera video |
| [God’s Eye View](https://github.com/bilawalsidhu/gods-eye-view) · MIT | Inspiration for the sensor looks and for simulated traffic on real roads (no code copied) |
| [Open Eagle Eye](https://github.com/stuchapin909/Open-Eagle-Eye) · MIT | Its verified camera registry, merged into Public webcams worldwide under the atlas's own publisher rules |
| [ascii-dither-shader](https://github.com/codeptor/ascii-dither-shader) | Idea for the Print look (no licence stated, so nothing copied; the dither is Bayer's 1973 method) |
| [Argus](https://github.com/MeyerThorsten/Argus) · AGPL-3.0 | Idea for the air-quality and US weather-alert layers (no code copied) |
| [free-sfx](https://github.com/arnofaure/free-sfx) · CC BY 4.0 · [ElevenLabs MCP](https://github.com/elevenlabs/elevenlabs-mcp) · MIT | Ideas for the sound cues and Listen (both are made in the browser; no audio or code copied) |
| [Skills for designers and engineers](https://github.com/emilkowalski/skills) by Emil Kowalski · MIT | Motion rules for the v2.15 pages: ease-out, under 300 ms, grow from 96 %, reduced motion respected |
| [Remotion](https://github.com/remotion-dev/remotion) | Promo video rendered from code |
| [Jost](https://github.com/indestructible-type/Jost) · [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) · SIL Open Font License (OFL) | Typefaces |

Satellite imagery: *we acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS).* Map data © OpenStreetMap contributors (ODbL).

## 📄 License

**GNU Affero General Public License, version 3 only (AGPL-3.0-only)**, the same as World Monitor, whose datasets it ships. You may use, study, share and modify this project; if you run a modified version for others over a network, you must offer them its source. See [`LICENSE`](LICENSE).
