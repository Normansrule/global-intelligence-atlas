# Changelog

Release notes for Global Intelligence Atlas (GIA), newest first. Versions before 2.0 were released as Terra Atlas, an educational fork of [World Monitor](https://github.com/koala73/worldmonitor) by Elie Habib. The [README](README.md) describes the project as it is now; the roadmap and progress tracker are in [README → Progress](README.md#-progress) and [`HANDOFF.md`](HANDOFF.md) section 9.

---

## 🌫️ v2.96: Smoke and dust forecast

- **Smoke and dust forecast (Layers, Earth science):** where wildfire smoke, haze, pollution and desert dust will be near the ground over the next four days, as a colour wash on the globe in the US air quality bands, with a time slider and Play under the layer.
- **Worst places:** pins on the worst spots at the time shown; each opens four days of 3-hourly bars, the worst moment and plain-words advice.
- **Data:** the Copernicus Atmosphere Monitoring Service global forecast via Open-Meteo, sampled every 4° and every 3 hours when the site is deployed (`tools/fetch-smoke.mjs`, `site/app/js/smokemath.js`).
- **Tests:** `tests/e2e/test_v296.py` (14 checks).

## ⚔️ v2.95: Open data for conflict zones, watch regions and AI data centres

- **Conflict zones from recorded events (roadmap item 9):** with open data on (the default), each zone is drawn around the deadly events the Uppsala Conflict Data Program (UCDP) recorded in the last 12 months, named after its deadliest provinces, with its deaths, dates, parties and kinds of violence. 38 zones on 25 December 2026.
- **Watch regions that follow the violence:** the 30 provinces with the most deaths in the last 90 days, each marked rising, falling, steady or new against the 90 days before.
- **AI data centres from Epoch AI:** the largest sites with their chips in H100 equivalents, power, cost, owners and users, placed by looking each address up in OpenStreetMap; the card shows Epoch AI's power figure and says when a site is drawn at its town.
- **Monthly job:** `tools/fetch-open-data.mjs` adds `conflicts`, `hotspots` and `datacenters` (the grouping is in `tools/open-derive.mjs`); About → Datasets still switches back to World Monitor's lists. Pipelines and trade routes stay World Monitor's (no open source with routes).
- **Tests:** `tests/opendata295/test-derive.mjs` (24 checks) and `tests/e2e/test_v295.py` (18 checks).

## ⬆️ v2.94: The desktop app updates itself

- **Signed automatic updates (roadmap item 10):** the desktop app asks the latest GitHub Release for `latest.json` once a day, 20 seconds after start, and says when a newer version is ready; About → **Check for updates** shows the version, date and release notes with **Install and restart**. It installs only an update whose signature matches the public key built into the app (Tauri's updater plugin, `desktop/src-tauri/src/updates.rs`, `site/app/js/updates.js`).
- **Switched on by the owner:** `desktop.yml` signs the release and writes `latest.json` when the `TAURI_SIGNING_PRIVATE_KEY` secret and the `GIA_UPDATER_PUBKEY` variable are set (`HANDOFF.md` section 5 has the four commands). Until then the builds are as before and the app says it does not update itself.
- **Tests:** `tests/e2e/test_v294.py` (13 checks).

## 🧰 v2.93: Code health and an up-to-date handoff guide

- **Type checks (roadmap item 12):** TypeScript now checks the pure modules (the ones the Node tests import: airport delays, space weather, car parks, homes, street view, impact and outbreak simulators, Where was this? and more) on every push, with `tsconfig.check.json`. It found no bugs; the code was made type-clean with small changes (numbers from dates written as `+date`, and table types in JSDoc).
- **Offline kit:** `offline-pack.json` lists the two files v2.92 added, so the Offline kit saves them too.
- **Handoff guide:** `HANDOFF.md` section 6 describes the atlas as it is now (the data jobs and when they run, what has been checked against the live services and what only on stand-ins, the known gaps), section 2 records how the owner works, and section 7 lists the newest checks. Roadmap item 10 (desktop polish) is marked started: notifications, offline mode and the Offline kit are done.

## 🩺 v2.92: Every source checked, live

- **Check every source now (Tools → Data health):** 38 checks, one for each service the atlas reads, from space weather and airport delays to transit, homes sold, car parks and NASA. Each asks for a small live answer and reads it with the atlas's own reader for that layer or card, so a service that changed its format fails the check, not only one that is down. Services that browsers cannot read show what the live-data job last got from them.
- **Weekly probe:** `tools/probe-sources.mjs` runs the same checks on GitHub, plus one row for each source in `outlook.json` and `parking.json` and the age of `faa-delays.json`, and opens the "data-health" issue when one fails. It also runs after a publish that changes the checks.
- **Live data every few minutes again:** GitHub started the live-data job only about every 4 to 7 hours (14 runs from 20 to 24 December 2026), so each run now starts the next one, and starts the news and replay jobs when they are over 40 minutes old. Run the workflow with `chain=no`, or disable it, to pause.
- **Air quality fixed:** the live-data job left `site/app/data/cities.json` out of its checkout, so the air quality step failed on every run.
- **Readable errors:** camera feed errors in Data health show the host, not the whole address.
- **Code:** NOAA's readers move to `site/app/js/spaceweathermath.js` so Node can run them; `site/app/js/sourcecheck.js` holds the checks.
- **Tests:** `tests/sourcecheck292/test-sourcecheck.mjs` (19 checks) and `tests/e2e/test_v292.py` (12 checks).
## 🎯 v2.91: Simulators and tools, one step away

- **Simulate on the rail (K):** the nuclear blast, the asteroid impact and the outbreak as large cards, then eclipses, quake replay, docking with the ISS, the time machine and the future view.
- **Find a tool:** Tools starts with a search box (other names work: nuke, meteor, pandemic) and the four tools used last; every card shows its key.
- **Command palette:** Ctrl+K now finds every tool and leads with the simulators.
- **Links:** `app/?tool=nuke` (asteroid, outbreak, firemap, clock …) opens a tool; with `#@lat,lng,alt` the simulator aims at that place. The home page links straight to the three simulators.
- **No tap needed:** "Use the middle of the view" sets ground zero. Keys-only features (Where was this?, Drop in, Future view, Clean view) now have cards.
- **Phones:** Simulate has a tab; Saved moved into Tools so every tab name still fits.
- **Tests:** `tests/e2e/test_v291.py` (26 checks).

## 🌊 v2.90: River levels and flood gauges

- **River levels and floods (Layers, Live Earth):** about 12,000 US river gauges coloured by flood category (major, moderate, minor, near flood stage, below it), with forecast flooding shown before it happens and pulsing rings where rivers flood now.
- **Each gauge's card:** the level and flow now, rising or falling, the forecast, where it stands against its flood stages in plain words, a hydrograph of the last week and the forecast with the flood bands, the forecast crest and the highest crests on record.
- **Data:** the National Weather Service's National Water Prediction Service, collected every 15 minutes by the live-data job (`tools/fetch-live.mjs`, `site/app/js/rivermath.js`).
- **Fix:** the desktop app may now read the FAA's airport status (needed by v2.89) and the water service.
- **Tests:** `tests/e2e/test_v290.py` (12 checks).

## 🛬 v2.89: US airport delays

- **US airport delays (Layers, Live Earth):** the FAA's ground stops (red, pulsing), ground delay programs (orange, pulsing), arrival and departure delays (amber), closures (grey) and deicing (blue) as pins at US airports, each with a card in plain words: how long, why, and until when.
- **Data:** the FAA's National Airspace System status, read every few minutes by the live-data job into `faa-delays.json` (`tools/fetch-live.mjs`, `site/app/js/faamath.js`).
- **Tests:** `tests/e2e/test_v289.py` (11 checks).

## ☀️ v2.88: Space weather now

- **Space weather now (Layers, Live Earth):** NOAA's three scales right now (radio blackouts R, radiation storms S, geomagnetic storms G) in plain words, the solar wind and its north–south magnetic field over the last day, the Sun's X-rays and the biggest flare, the planetary K-index, and NOAA's outlook for the next three days.
- **On the globe:** during a radio blackout the sunlit side is shaded, strongest where the Sun is high; during a radiation storm the polar caps are.
- **Data:** NOAA Space Weather Prediction Center feeds, read in the browser; the readers accept NOAA's 2026 formats.
- **Tests:** `tests/e2e/test_v288.py` (12 checks).

## 🅿️ v2.87: Car parks, how busy shops and town centres are

- **Car parks, how full:** Layers → Economy → **Car parks: how full (business activity)** shows about 800 to 1,000 car parks that count their own cars, coloured from empty (green) to full (red): Dresden, Freiburg, Kaiserslautern, Nuremberg and the rest of Baden-Württemberg (ParkAPI and MobiData BW), Strasbourg, Ghent and Hong Kong. A Hong Kong car park that gives free places but no size shows its free places only.
- **Against its usual level:** click one for its free places, how full it usually is at this hour of this weekday (learned from four weeks of counts, from about two weeks on), this week against last, a week chart and the place from above (Esri World Imagery, an older picture).
- **Measured, estimated, unknown:** counted numbers are solid; close in, OpenStreetMap car parks with no count show an estimate from at least three counting car parks of the same kind nearby, labelled "est.", or a question mark. Old counts (over 90 minutes) are marked and kept out of the comparisons.
- **Shops against usual:** the panel ranks towns by how busy their shopping car parks are against their own usual level, and the Outlook (E) lists big swings under Business as signals, never as odds. No free feed covers the United States.
- **Bot:** a new `parking` job in the live-data snapshot (every 20 minutes or so) writes `parking.json` and `parking-usual.json`; the app reads the feeds itself when the snapshot is old.
- **Tests:** `tests/parking287/test-parking.mjs` (14 checks on real recorded answers from each feed) and `tests/e2e/test_v287.py` (20 checks with the accessibility check).

## ⛰️ v2.86: Elevation profile on measured lines

- **Elevation profile (Measure, M):** after picking two points, the Measure card draws the ground under the line, and the sea floor where it crosses water, with the highest and lowest points, total climb and descent, the share over the sea and the average slope. Moving along the chart (or using the arrow, Home and End keys) reads the height at that point and marks the spot on the globe.
- **Data:** Terrain Tiles (Mapzen / Tilezen on AWS), as already used by the street-level views; sea depths from ETOPO1 inside them.
- **Tests:** `tests/e2e/test_v286.py` (12 checks).

## 🔭 v2.85: The Outlook, what may happen next

- **Outlook:** press **E** (or Tools → **Outlook**, or Outlook in the Future view's Simulate row) for what may happen next in the world, each with its chance, its date and who says so: Polymarket and Manifold prediction markets, the Metaculus forecasters, the VIEWS conflict model (the chance of deadly fighting in each country next month), the IMF's growth and inflation projections, NOAA's space weather for the next three days, the National Hurricane Center's forecast peaks, launch weather and the elections and referendums ahead.
- **On the globe:** every forecast with a place is a pin in the colour of its kind, bigger when likelier; click a pin or a row for what kind of forecast it is, what the number means, how it is made and a link to the source. Filter by kind; order by kind, soonest, most likely or most traded; keep the pins on the globe.
- **Aftershock odds:** after an M6 or larger earthquake, the chance of a strong aftershock in the next week from the Reasenberg and Jones model: the one chance the Atlas works out itself, labelled as such.
- **Company jets:** when that layer is in the build, its pairings appear under Business as speculative signals, never as odds.
- **Bot:** a new hourly `outlook` job in the live-data snapshot gathers the markets, Metaculus, VIEWS, the IMF and Wikidata, each on its own so one failing leaves the rest.
- **Tests:** `tests/outlook/test-outlook.mjs` (14 checks, each source's published format and the aftershock formula worked by hand) and `tests/e2e/test_v285.py` (22 checks).

## ✈️ v2.84: Company jets, and trips that might hint at a deal

- **Company jets:** Tools → **Company jets** lists the jets that the public aircraft register (the OpenSky Network aircraft database) ties to 63 large listed companies as owner or operator, never trusts, trustees, lessors or people: where they are now and where they landed in the last 45 days. A company jet's flight card names the company and its last trips.
- **Possible deal hints, marked speculation:** a trip by one company's jet to an airport within 60 km of another company's head office, weighed by how unusual it is (less where many companies are based, none for trips home or routine trips, more when both companies' jets were there), every trip listed as evidence. Faint, weak or worth a look, never more; faint ones are folded away.
- **Bot:** the weekly Aircraft types job also writes `fleet.json` (address, registration, type, company only) to the aircraft-db branch; the live-data job keeps the trips in `corpjets.json`.
- **Tests:** `tests/corpjets284/test-corpjets.mjs` (30 checks: matching, arrivals, hint weights, the weekly job on a made-up register) and `tests/e2e/test_v284.py` (14 checks, WCAG 2.2 AA with axe-core).

## 🌊 v2.82: Ocean currents and sea temperature

- **Ocean currents (Layers, Earth science):** thousands of streaks drift with today's surface current across every ocean, coloured by the water temperature (ice-cold blue to warm coral); faster water is brighter. The Gulf Stream, Kuroshio, Agulhas, Humboldt and the great gyres show at a glance.
- **Data:** Copernicus Marine SMOC currents and Météo-France sea temperature through the Open-Meteo marine API, sampled on a 3° grid over the sea once a day while the site deploys (`tools/fetch-ocean.mjs`, `site/app/data/ocean.json`).
- **Tests:** `tests/e2e/test_v282.py` (11 checks) on a made-up ocean grid.

## 📖 v2.81: The Atlas with no internet and on paper

- **The Atlas book:** Tools → **Atlas book** (or the Offline kit) lays out the whole atlas as a printed atlas, about 47 pages, to print or save as a PDF: a cover with the Earth lit by the real Sun, contents and how to use it; the world (Equal Earth) with where people live; the Earth from space by day and night; eight continent maps (Lambert equal-area) with every country, capital and big city, rivers, lakes, airports, a grid and a scale; moving plates and the last quakes; the world today; time zones; every country (capital, people, area, GDP, languages, money, calling code, neighbours); 450 cities and 600 airports with their map page; star charts for the north and the south and a calendar of Moon phases, seasons and eclipses to 2032; the Moon with its landing sites; the planets to scale; finding your way with no instruments, day length and distances. A4 or Letter, black and white for a plain printer, or just some sections.
- **A full offline mode:** the Offline kit says how ready the device is (the site, today's world, the satellite map) and can **Save today's world** (every live layer once, kept on the device and printed in the book), **Save the satellite map** (NASA's picture of the whole world, or the area round the view in detail; the Satellite base map then works with no internet) and save everything with or without the 3D models.
- **Fixed:** the saved-site list had fallen 300 files behind (new pages and data since v2.60 were not saved for offline); rebuilt, and a Tests step now fails when it is out of date.
- **Tests:** `tests/e2e/test_v281.py` (24 checks): the book at A4 and Letter with nothing overflowing, its PDF, the Offline kit, Save today's world, the saved satellite map answering with no internet.

 3D cities closer to the real thing: the City model, buildings as mapped

- **City model (after Osiris's map cut-out):** the **City model** button in the city view lifts a square block (500 m, 1 km or 2 km a side) round the middle of the view out as a 3D model on a table: the ground from Terrain Tiles with earth walls on its sides, the Esri aerial photograph on top, every OpenStreetMap building, and trees. The Sun stands where it is there now; buildings shade each other and the ground. Drag to turn, scroll to zoom, a time slider runs through the day into night (lit windows), hills ×2 or ×3, Turn, Names over the landmarks (faded when a nearer building hides them), Save picture (PNG with credits). A footnote says what is real and what is drawn.
- **Click a building:** in the City model, a card with its name (or the name of the building it is part of), kind, height and how it is known, where it starts, roof shape, address, year built, architect, operator, Wikipedia and OpenStreetMap links; the building glows gold.
- **Buildings as they are mapped (Simple 3D Buildings):** a building mapped in parts is drawn part by part (each from its own lowest to highest point) with its outline hidden; dome, onion and cone roofs are curved; multipolygon buildings keep their courtyards open; churches, cathedrals, mosques, temples, castles and city gates get stone walls with tall arched windows; glass towers mirror the sky and the street, pane by pane. The street close-ups now read building parts and multipolygons too (up to 8,000 shapes).
- **Tests:** `tests/e2e/test_v279.py` (20 checks) on a made-up town (`tests/e2e/cityfixture.py`: map data, aerial tiles and ground heights); `test_v258.py` now expects a dome roof to be drawn as a dome.

## 🛰️ v2.80: Before and after, from NASA's satellites

- **Before and after (J, or Tools):** NASA's real daily satellite picture (Global Imagery Browse Services) of the middle of the view on two days, with a divider to drag between them, from the keyboard too; each side labelled with its day; Swap, zoom in and out, and **Open in NASA Worldview** for the same place and day.
- **Fix, NASA satellite pictures:** Suomi NPP's pictures in NASA's service stopped on 2 November 2026 and Terra's on 2 December, so the Satellite base map and the clouds, fires, night lights and snow overlays had gone blank; they now come from NOAA-20 (the same camera).
- **Four pictures:** VIIRS true colour, MODIS true colour (Aqua, back to 2002), a false-colour picture where burnt land and flood water stand out, and night lights.
- **From a card:** fires, storms, earthquakes, dams, disaster alerts and weather warnings have a **Before and after** button for that spot.
- **Languages:** its words in Spanish, French, German and Portuguese.
- **Tests:** `tests/e2e/test_v280.py` (19 checks).

## 🏙️ v2.79: 3D cities closer to the real thing: the City model, buildings as mapped

- **City model (after Osiris's map cut-out):** the **City model** button in the city view lifts a square block (500 m, 1 km or 2 km a side) round the middle of the view out as a 3D model on a table: the ground from Terrain Tiles with earth walls on its sides, the Esri aerial photograph on top, every OpenStreetMap building, and trees. The Sun stands where it is there now; buildings shade each other and the ground. Drag to turn, scroll to zoom, a time slider runs through the day into night (lit windows), hills ×2 or ×3, Turn, Names over the landmarks (faded when a nearer building hides them), Save picture (PNG with credits). A footnote says what is real and what is drawn.
- **Click a building:** in the City model, a card with its name (or the name of the building it is part of), kind, height and how it is known, where it starts, roof shape, address, year built, architect, operator, Wikipedia and OpenStreetMap links; the building glows gold.
- **Buildings as they are mapped (Simple 3D Buildings):** a building mapped in parts is drawn part by part (each from its own lowest to highest point) with its outline hidden; dome, onion and cone roofs are curved; multipolygon buildings keep their courtyards open; churches, cathedrals, mosques, temples, castles and city gates get stone walls with tall arched windows; glass towers mirror the sky and the street, pane by pane. The street close-ups now read building parts and multipolygons too (up to 8,000 shapes).
- **Tests:** `tests/e2e/test_v279.py` (20 checks) on a made-up town (`tests/e2e/cityfixture.py`: map data, aerial tiles and ground heights); `test_v258.py` now expects a dome roof to be drawn as a dome.

## 🌍 v2.78: The Earth in real space, Earth and space as two views, a calmer globe, Clean view

- **Always in space:** the Earth hangs among the real stars (Tycho star map and catalogue stars) on the day theme too; the day theme now lightens only the panels round it.
- **Earth and space, two views:** above about 29,000 km the Earth's symbols, names, columns, drawn layers and the Future view grid step away and nothing on it answers the pointer, so no Earth pop-up sits on the starfield; scrolling out past the farthest Earth view (or pressing − there) opens the whole solar system. Out in space the Earth's layers panel, base-map button and spin button step aside and come back with the Earth.
- **A calmer, more realistic globe:** symbols drawn in one light tone inside round dark-glass badges with a ring in the layer's colour; finer name cards and "+N" counts; from orbit at most 48 symbols spaced further apart; aircraft a fifth smaller from orbit in calmer height colours; undersea cables finer and fainter from afar; the Future view grid and ring fainter.
- **Clean view (H):** the globe edge to edge with every panel and bar put away; H or Esc brings them back.
- **Tests:** `tests/e2e/test_v278.py` (14 checks); `test_space.py` now expects the stars on the day theme.

## 🌐 v2.77: Numbers in four languages, a linter, and the v2.76 Tests fix

- **Numbers in sentences:** with the atlas in Spanish, French, German or Portuguese, text built round a number is translated too: "13 layers" → "13 capas", "3 h ago" → "hace 3 h", "120 km from the view", "one figure = 5", "Sun over 23° S, 56° W", and each part of a line joined by " · ". The ticker is translated too, its headlines left as written.
- **Code health (roadmap item 12):** `eslint.config.mjs` and a Tests step run ESLint with the rules that find real mistakes. It found six keys written twice in the references (a role was being lost), one in a data tool, and nine over-long numbers; all fixed.
- **The red Tests check on v2.76:** the helicopter test now waits for the next frame instead of a fixed 300 ms (GitHub's runner is slower), and the v2.42 light-theme accessibility check waits for a hint's fade-in to finish. Nothing in the app changed.
- **Tests:** `tests/e2e/test_v277.py` (9 checks) and `tests/i18n275/test-i18n.mjs` (36).

## 🌐 v2.76: The cards in Spanish, French, German and Portuguese

- **The cards speak the atlas's language:** in Español, Français, Deutsch or Português, the cards' labels, buttons, notes, "About this layer" and each layer's description are now translated as well as the frame: about 6,000 phrases per language (from about 700).
- **Labels with values:** a text such as "Nearest airport: Orly" now swaps its label and keeps its value.
- **Names stay names:** a card's title and subtitle, Wikipedia's text and quoted data are marked `translate="no"`, so a city called Orange stays Orange. The Analyst's example questions stay English, the language it reads.
- **Headlines:** stay as their publishers wrote them, each with a Translate link (Google Translate, new tab, only on a click).
- **Honest limits:** sentences the atlas builds from numbers and names stay English; the translations await a native speaker's review.
- **Tests:** `tests/e2e/test_v276.py` (17 checks, with axe-core on a card in Spanish) and the v2.75 dictionary checks over the larger dictionaries.

## 🌐 v2.75: The atlas in Spanish, French, German and Portuguese

- **Four more languages for the frame of the atlas:** Español, Français, Deutsch and Português. The top bar, the sections, the layers and their groups, the tools, the shortcuts sheet, Style studio and the status bar are translated (about 700 phrases each). Choose one in Tools → Style studio → Language; a browser set to one of them gets it by itself. Cards, live data and the news stay in English for now.
- **How it works:** the English stays in the code; `site/app/js/i18n.js` swaps whole phrases from `site/app/i18n/<language>.json`, in the page and in anything drawn later. An unknown phrase stays in English. English loads nothing extra. Adding a language is one more file and one line.
- **Honest limits:** the translations were written by an AI model and checked by rules, not yet by native speakers (see `docs/ASSUMPTIONS.md`).
- **Landing sites have pop-ups:** in the space view, pointing at a landing-site pin (Apollo 11, Perseverance, Chang'e 6) shows the mission, who landed it and when, and what it did.
- **Roadmap item 11 (accessibility and languages):** the list view, high contrast and the first translations are all in. What is left is the words of the cards.
- **Tests:** `tests/i18n275/test-i18n.mjs` (29 checks) and `tests/e2e/test_v275.py` (21 checks, with axe-core in Spanish).
- **Types, not owners:** the Yak-18T no longer carries Aeroflot's name and badge, and the Cessna 337, Piper PA-34 and YS-11 models no longer carry a registration; the marks are painted out of their textures.

---

## 🚁 v2.74: Helicopters with turning rotors, warships and cruise ships, and 105 more aeroplanes in 3D

- **33 real helicopters with turning rotors:** from the Robinson R22 to the Chinook, the Apache and the V-22 Osprey, each a detailed 3D model from FlightGear (GPL-2.0) at its real size. The rotors turn in every view of the plane card (Close up, In flight, From the ground, Binoculars, Street level): slowly enough to follow on the ground, blurred in the air, and still when your system asks for reduced motion. The card gives each rotor's real speed, and says so when a type is drawn as a similar helicopter that is not a relative.
- **105 more aeroplanes in 3D:** light aircraft, turboprops, older airliners, military transports, bombers, trainers and fighters, from the Cessna 172 and the DC-3 to the C-130, the B-52 and the F-16, each converted from a FlightGear model (GPL-2.0). In flight a model's own landing gear goes up, fixed wheels stay down as on the real aircraft, and tail-draggers (DC-3, An-2, Piper Cub and others) are drawn level instead of sitting on their tail wheel. Military aircraft are shown in a typical air force's colours, and the card says so.
- **Warships, cruise ships and service boats:** an aircraft carrier (Nimitz class), a cruiser (Ticonderoga class), a frigate (Oliver Hazard Perry class) and an amphibious ship (San Antonio class) from real models, plus a cruise ship, a large trawler and a sailing yacht. Nineteen new drawn kinds cover navy, coast guard, pilot, rescue, police and work boats, a surfaced submarine and a hovercraft. Ships are recognised from their Automatic Identification System (AIS) type, name and size, and the card always says what the model shows and how near it is to the real ship.
- **Type classes:** more aircraft types now get the right drawn shape when there is no model (for example the Tu-134, An-12, Canadair water bombers and the Pitts Special), and the Sukhoi Superjet (SU95) is no longer drawn as a fighter.
- **Tests:** three new browser test files (helicopters, ships, aircraft). The flight-search test now waits for the first search, which builds its index on the first key press and can take over 3 seconds on a slow machine.

---

## 🏠 v2.73: Homes for sale and sold, and every kind of ship

- **Homes (Layers → Economy, property and industry → Homes for sale and sold):** zoom in to a town and each home is a price tag, red for sale and violet sold. Click one for the card: price, bedrooms, bathrooms, size, price per square foot or metre, days on the market, price history, the listing office, an aerial picture of the spot, photos taken nearby, and links to the listing sites for that place.
  - **Sold, France:** every sale registered with the tax authority (Demandes de valeurs foncières, DVF, open data through Cerema), last three years. No key.
  - **Sold, England and Wales:** HM Land Registry Price Paid Data for the postcodes round the view, last two years. No key. Street and postcode only: house numbers are left out.
  - **For sale, United States:** RentCast's public sale listings with your own free key, which stays in your browser. Each area is asked once a day so the free plan lasts.
  - **Everywhere:** the panel links to the listing sites for the country in view (Zillow opens on the same area), because listings elsewhere are not open data.
- **Every kind of ship:** Live ships are now coloured by kind: cargo, tankers, passenger ships and ferries, fishing vessels, navy ships, coast guard, police and rescue, tugs, work boats, high-speed craft, sailing and pleasure boats. The panel counts each kind on the map (press one to show only it) and lists the navy and coast guard ships broadcasting nearest the view. Navy and coast guard ships that leave their type blank are recognised by name (USNS, HMS, COAST GUARD…) and the card says so.
- **Ships keep moving:** between reports a ship under way slides along its course at its last speed for up to 20 minutes, and its card shows where it should be now. Moored and anchored ships stay put.

---

## 🚶 v2.72: drop in (street view you can walk through, and the spot in everyone's photos)

- **The figure:** a little walker sits with the map controls. Drag it onto the map and let go, click it, or press **P**, to drop in. While you carry it over a town, blue dots show where street-level pictures exist (brighter for 360° panoramas).
- **Street view:** stand inside the 360° panoramas people have shared openly, drag to look around, and follow the arrows on the ground (or ↑ and ↓) from picture to picture. Each picture shows who took it, when, and its licence. Pictures come from Panoramax with no key, and from Mapillary too if you add your own free token under Sources (it stays in your browser). A small map shows where you stand and where else you can walk.
- **Photo view:** the openly licensed photos taken within about 450 m (Wikimedia Commons, plus ordinary street photos), each standing where it was taken and turned the way the camera faced, over the satellite picture. Drag to walk round, click a photo to step into it, ← and → turn to the next. It says how many photos were turned by guess, and that the arrangement is a representation, not a 3D scan.
- **Where there is nothing:** it says there is no data, and points to where you can add your own pictures.
- The point card (click empty map) has **Street view here** and **Photo view** buttons; Find anything (Ctrl+K) has "Drop in".
- **Fix:** a pop-up message no longer slides over the map buttons for a moment while it springs in.

---

## 🎖️ v2.71: Modern business jets, ships in detail, the Command look with a radar, a tidier solar system, a list view and high contrast

- **In view, as a list (I, Tools → Look and access, or the "Skip to a list" link the first Tab reaches):** everything the view shows, as text, grouped by layer: the 30 nearest the middle of each, with how far and which way ("4.2 km west"), and the layer with something nearest the middle first. Tab through it; Enter opens that thing's card. "Update to this view" after moving. Made for the keyboard and screen readers, useful for anyone.
- **High contrast:** pure white or black panels, full-strength words and lines, wide focus rings. It comes on by itself when your system asks for more contrast, and can be chosen in Style studio (Contrast of the words and panels → High, or the High contrast preset). Windows contrast themes keep borders on buttons.
- **Modern business jets:** private jets no longer look like old aircraft. Six real 3D models (Gulfstream G550, Bombardier Challenger 650, Cessna Citation X, Dassault Falcon 50, Pilatus PC-24, Embraer Phenom 100; FlightGear, GPL-2.0) now cover about 50 business-jet types, each at its own length with landing gear to scale on the ground. Before, all but one were a generic drawn shape.
- **Every ship and boat in more detail:** guard rails, stores cranes, lifeboats in davits and satellite domes on cargo ships; lashing bridges on container ships; ribbed hatch covers on bulk carriers; pipe runs, vents, hose cranes and a helicopter mark on tankers; domes on gas tanks; vents and a stern ramp on car carriers; a pool, radomes and tenders on cruise ships; a net drum and floats on trawlers; tyre fenders and a towing winch on tugs; a flybridge, radar arch and tender on yachts; a boom, wheel and guard wires on sailing boats.
- **Solar system, tidied:** close to a planet or moon, the stray white lines across the picture are gone (they were every orbit, seen from inside); names no longer pile on top of each other; and every name has a pop-up, as on the Earth: what it is, how far it is now, how long its light takes and what a click does. It works from the keyboard too.
- **Command look (Style studio → Command):** the feel of a strategy game's command screen, drawn from scratch: square steel panels, amber on olive, capitals, the globe in a frame, with its own day and night colours. Nothing from any game is used.
- **Radar (B, or Tools):** a small map of the whole world in the corner with a dot for everything on the layers that are on and the outline of what the globe shows. Click or drag on it to fly there; the arrow keys move the view. It comes with the Command look and works without it.
- **Roadmap item 11** (accessibility and languages) is started: the list view and high contrast are done; translations are next.
- **GitHub Tests check:** the v2.69 test step that failed on the published v2.70 (it waited a fixed 1.5 seconds for camera names) now waits for them.

---

## ✈️ v2.70: Flight watch and Live from the ISS (after Osiris)

- **Flight watch:** press **Watch** on a plane card to keep it in a small dock at the bottom left of the globe, up to eight flights side by side: height (or flight level), speed, heading, and a line of its height over the last hour. A note comes up when one squawks an emergency code (7500, 7600, 7700), lands, takes off, drops out of the feed for 5 minutes or comes back. Click a row to go to that flight; × takes it off; the list is kept in this browser. After Osiris's FlightWatchPanel; Track (F) still follows one flight with the camera.
- **Live from the ISS (Tools → Flights and space, the ISS card, the space stations panel):** three live cameras outside the International Space Station, with where the station is over right now. Nothing loads from YouTube until you press Play (youtube-nocookie.com); each camera has a link to watch it on YouTube itself. After Osiris's SpaceCam.
- **GitHub Tests check:** the v2.66 motion test that failed on the published v2.68 (it looked at one moment that a slow runner could miss) now watches every frame for up to 2 seconds.

---

## ⚡ v2.69: faster start-up, Sites at risk and Style studio (after Osiris)

- **Starts faster:** the globe now opens with the 36,000 traffic cameras as positions only (155 kB instead of about 1 MB compressed) and loads their names and pictures when you zoom in or open one; two parts of the app asking for the same file now share one download; the loading screen's Earth is a 27 kB picture of its own. The files fetched in the first seconds fell from 13.9 MB to 7.8 MB.
- **Sites at risk (Tools → Monitor):** paste or open your own list of places (a spreadsheet saved as CSV, GeoJSON, or "name, lat, lng" lines) and each is checked against the last week's earthquakes, fire hot spots, disaster alerts, storms, volcanoes, floods and conflict zones: High, Elevated, Watch or Clear, with the reasons and distances, a pin on the globe and a CSV to save. After the supplier risk overlay in Osiris; the list stays in your browser.
- **Style studio (Tools → Look):** pick the accent colour (six, each readable in day and night), the size of the words, the corners, and the globe picture's brightness, contrast and colour, or start from a preset (Night ops, Vivid, Calm, Large print). After Osiris's Style Studio; applied before the first paint, so there is no flash.
- **What else from Osiris, and what not:** almost everything Osiris does was already in the atlas; its Telegram war-channel feed, people lookups, port scanner and paid-key prediction engine are left out on purpose (docs/ASSUMPTIONS.md, v2.69).

---

## 📍 v2.68: a radius you can defend in Where was this?

- **A radius, not just a country:** Where was this? now says how far its answer can be trusted: "within 325 km of the middle of Japan, on 80 % of the clues' weight", and draws that circle on the globe as a dashed ring. A city the photo AI is sure of narrows it to the city; a position in the file, to about 50 m.
- **The evidence for and against:** each clue is listed with what it says, how many countries it leaves and whether it fits the answer (✓) or not (✗). A clue against the answer is shown, not hidden.
- **Honest when it cannot narrow it down:** a single weak clue (a 50 Hz hum fits most of the world) says it is not yet narrowed to one region, draws no circle and suggests what would help.
- **Country sizes:** the locator's country file now carries each country's size from its outline, so the circle fits the country.
- **The idea** follows Revern's "defensible radius" for image locations; it is built from the atlas's own clues and runs on your own computer like the rest of the tool.

---

## 🔭 v2.67: NASA's asteroid tracker, exoplanet hunter and fire map

- **Asteroid tracker in the space view:** the solar system card lists every asteroid NASA JPL says will pass within 0.05 AU of the Earth in the next 60 days (and the last week's), soonest first, as Moon distances, with its speed and size. The next ones are drawn on their orbits and named in the view, and each has its own card: when, how close (with JPL's uncertainty), how fast, how big, its orbit.
- **Exoplanet hunter (Tools, or the space view):** every confirmed planet round another star from the NASA Exoplanet Archive. A map of the whole sky with each star coloured by how its planet was found, each system drawn to scale with its habitable zone, the short list of Earth-sized planets in a habitable zone, and a hunt: mark the dips in a star's light curve, simulated from its real planet's size and orbit, and find the planet's year yourself.
- **NASA fire map (Tools):** pick any of the last 7 days and the globe shows NASA's satellite picture of that day, that day's fire detections and the wildfires NASA is following by name, with a bar for each day's count and the day's biggest fires.
- **Kept fresh by the data bot:** the close approaches and orbits every 6 hours, the planet list once a day.
- **Steadier tests:** the v2.66 motion test waits for each move to finish instead of a fixed time, and no longer pins the What's new title.
- **IntelBase is left out:** its data is breach and infostealer records about people, so it is not used. The "defensible radius" idea from Revern is planned for Where was this?.

---

## ✨ v2.66: motion after anime.js

- **Cards that assemble themselves:** open anything and its picture settles, the title and the line under it rise, the figures arrive as a staggered grid on a spring, then the buttons, all in under a second. A card that refreshes itself (a live flight, a clock) stays still; only a new card moves in.
- **Drawers, toasts and What's new:** the rows of a drawer section slide in one after another, a toast springs up, and the What's new title rises letter by letter and goes back to plain text.
- **The front page moves:** a field of dots behind the headline ripples out in a staggered wave from wherever you click, the orbit lines round the globe draw themselves in, "Ways in" pops up as a grid from the middle, and the inventory numbers count up.
- **Built with anime.js itself:** [anime.js](https://animejs.com) 5.0.1 by Julian Garnier (MIT) is bundled and only loaded the first time something moves, so start-up is no slower. It needs no eval or WebAssembly, so it runs under the page's security policy.
- **A steadier test for the plane strobes:** the In flight check now tests the flash rule itself and that every drawn frame follows it, instead of hoping a slow test machine happens to draw a frame inside a 0.08 s flash.
- **Calm when you want it:** Settings → Calm motion keeps everything still, and so does your system's reduce-motion setting (then anime.js is never even downloaded). Every move only fades and slides things already in place and clears its styles at the end, so nothing is ever left half-shown.

---

## 🚌 v2.65: landing gear to scale, a click that zooms to the thing, and transit routes and whole networks

- **Landing gear to scale:** a few aircraft models (the Boeing 737-600, -700 and -900, and the A330-300) came out on comically long legs, about 6.5 m. Their files carry a stray line drawing about 5 m under the belly that is not part of the aircraft, and it was being measured as the bottom of the plane. It is now dropped, so they stand about a metre off the ground like the real ones, and a test measures every model.
- **Click a thing, see that thing:** clicking something on the map now brings the camera to it, framed to its size: a landmark a couple of kilometres across, an airport a few, a city by how many people live there, an earthquake by how far its shaking reaches, and a cable, pipeline, conflict area or transit line whole. Clicking empty ground does what it did before. Planes, satellites and anything in the sky keep their own views. Turn it off in Settings with "Zoom to what I click".
- **Transit routes:** click a bus, tram, subway train, commuter train or ferry in Boston or Toronto and its whole route is drawn in the agency's own colour, with every stop, where it is going, the next stops ahead and how many others on the line are out now. "Whole route" frames the line.
- **The whole network:** "Whole network" draws every line in the city at once, each in its own colour (Boston's subway and light rail always, and every route with a vehicle out). Click a line for its page: its length, stops and directions.
- **GitHub checks green again:** the Rust lock file moves `serde_json` to 1.0.157 for three advisories published on 6 December (RUSTSEC-2026-0649, -0650 and -0659), and two tests no longer depend on things the GitHub runner does not have (Pillow) or on its speed.

---

## 🚁 v2.64: helicopters in detail, a plain map by default, a loading screen, and NASA's machines

- **Helicopters like the planes:** a helicopter's card now shows a detailed 3D model of the real thing, from FlightGear's own helicopters: Robinson R44, Bell 206 JetRanger, Airbus H125 (AS350), Airbus H145 (EC145), Leonardo AW139, Sikorsky UH-60 Black Hawk and Bell UH-1 Huey, each with its rotors, skids or wheels, doors and paint. More than 40 helicopter type codes use them (an R66 or a Bell 407 shows its close relative and says so); a helicopter that sends no type is shown as the commonest one, the H125, and the card says that too.
- **The plain map is the default:** coming down into a city the view now stays straight down like a normal map. Leaning over and the tilt-shift blur are only on when you tick them (Map → 3D cities), or when you ask for a city in 3D. The globe is never drawn with fewer pixels than the screen has (the Fast setting and big screens used to go below that, which looked blurry).
- **No crosshair unless you want it:** the circle in the middle of the screen is off by default; turn it on with the tick box on the "world right now" card or X.
- **A loading screen that waits for the Earth:** a small turning Earth, a bar and three steps (the atlas, the Earth's surface, the first picture). It stays until the Earth is actually drawn, never waits for the live data, offers Skip after 4 seconds and lets go by itself after 12. The Earth's two pictures now download alongside the program instead of after it.
- **NASA's machines:** the rovers, landers, probes, telescopes and Earth satellites now have NASA's own full renderings and 3D models you can turn (Perseverance, Ingenuity, Curiosity, InSight, Spirit and Opportunity, Viking, the Apollo Lunar Module, the Lunar Reconnaissance Orbiter, the Mars Reconnaissance Orbiter, Juno, Cassini, Voyager, Parker Solar Probe, Dawn, OSIRIS-REx, Hubble, Webb, Landsat 8, Terra, Aqua and the relay satellites), how each one got there (the rocket, cruise stage, heat shield, parachute, sky crane…), and three rows of real NASA photographs: the machine being built and launched, the ride there, and the pictures it took. They are on the Mars and Moon pages (NASA's machines here), the landing sites, the spacecraft cards and the satellite cards.

---

## 🏙️ v2.63: a city closer to real life

- **Buildings shade each other:** in a street close-up the Sun's shadows now fall on the walls and roofs of neighbouring buildings too, not only on the ground: a low roof beside a tower goes dark when the tower is between it and the Sun, the lower floors of a narrow street lose the sun first in the evening, and the Sun's glint leaves the windows in shadow. The shadows have soft edges about a metre wide, and are worked out again only when the Sun moves (the Sun clock, the time machine, or every ten seconds of real time). Fast quality uses a coarser map, High a finer one.
- **The street sky follows the clock:** the sky over a tilted street now takes the Sun from the atlas's clock, so moving the Sun clock to noon or midnight turns the sky to day or night with the shadows.
- **One click to the real city:** the city view's bar has **Real-life 3D…**, which opens Map → 3D cities with Google chosen, the steps to get a free key shown and the key box ready. With a key the buildings are Google's photographed 3D city (real facades, trees and street furniture), as on the sites that show cities in photoreal 3D; without one, the drawn city from open map data is shown, labelled Open map 3D.

---

## ☀️ v2.62: shadows where the real Sun puts them, and a Sun clock

- **Real shadows in the city close-ups:** every drawn building and every tree throws its shadow on the ground where the Sun is over that street right now: short at noon in summer, long and stretched towards the north-east on a winter afternoon, none at night or with the Sun below the horizon. Shadows are blue-grey (lit by the sky alone, as real ones are), fade into the distant haze, and where two shadows overlap the ground is darkened once, not twice. Tall buildings with a raised base (building:min_height) leave a gap under their shadow; pitched roofs count half their rise.
- **Golden light:** when the Sun is low its light crosses many times more air and loses its blue, so walls facing it and the ground turn warm at sunrise and sunset.
- **The Sun clock:** in a street close-up a bar at the foot of the view moves the Sun through the day (local sun time, noon = the Sun at its highest) and to 21 June, 20 March or 21 December, and says in words how high the Sun is, from where, and how long the shadows are. It moves the atlas's own clock (the time machine), so the globe's day and night, the windows and the street lamps all agree; Now brings everything back to the real time. Hidden in space and the other views. (`site/app/js/sunclock.js`; `world.js` shadowReach, shadowCaster; `closeup.js` setSunTime, sun.)

---

## 🪐 v2.61: each view keeps its own overlays, a locator that knows when it cannot help

- **Overlays that belong to the view:** the globe's tools no longer show over space. Flying out to a planet, docking with the ISS, a hilltop or a fire's ground view switches Detect boxes off (and back on when you return to the globe) and hides the heads-up display's reticle and counts, the where-am-I trail, the Future view's card and the hover tip; tracking and the ISS ride stop. S does not scan in space. (`site/app/js/scenes.js`, `<body data-scene>`.)
- **Where was this? turns away what it cannot place:** a plain one-colour picture, a recording under 1.5 s, silence or a steady test tone is turned away with the reason, before anything else; with the AI, a screenshot, a page of text, a drawing, a close-up face or a plate of food (photos), or beeps or a studio music track (recordings) too. A file that carries its own position is never turned away, and "Use it anyway" overrides.
- **What the sound itself says:** how long the echoes take to die away (the reverberation time, from the recording) says whether it was indoors in an ordinary room, in a large hard space (a church, hall, station or cave) or outdoors; wind on the microphone says outdoors. That tells the kind of place, not where on Earth, and the panel says so. Three animal calls that belong to one region are new soft clues for the sound AI: a kookaburra (Australia), howler monkeys (Central and South America) and a cicada chorus (warm countries).
- **Ships under a real sky:** the ship close-up has the sky itself behind it (blue overhead, pale at the horizon, the Sun's glare) and the sea runs out to a hazy horizon, in both Alongside and Under way.
- **Uploads:** audio already went through the same gate as photos (real type from the first bytes, size limits, no web page or script content) and is rebuilt into a clean WAV before anything plays or reads it (v2.54); v2.61's checks run on that clean copy.

---

## 📍 v2.60: Where was this? from the front page, ships under way, real building colours

- **Where was this?, easier to start:** the home page has a drop zone: drop or choose a photo or a sound recording and the globe opens with it (the file is handed over inside the browser and deleted once taken; nothing is uploaded). On the globe, drop or paste (Ctrl+V) a photo or recording anywhere, or press W. Links open it too: `app/?where=1`, or an example such as `app/?where=lisbon`. "Where was this?" is also in Ctrl+K.
- **Where was this?, sharper:** after naming the country and city, the photo AI looks for the clues a person would: which side of the road the traffic is on, the writing system on signs (13 choices), and snow, tropical plants or desert. A clue it is sure of (70 % for the road, 50 % for the rest) counts as a soft clue; snow and the camera's month together point to a hemisphere (snow in July: the south's winter). What it saw is shown as chips, the ones it used marked. The pins on the globe carry the country and its share, and an "Ask the AI on every file" switch (remembered) runs it by itself.
- **Ships under way:** a ship making way (1 knot or more by its broadcast) gets an Under way view beside Alongside: open sea that runs past at its speed, a gentle roll and pitch (slower and smaller on bigger ships), its bow and stern waves in Kelvin's 19.47° wedge with crests 2πU²/g apart, and churned water from the propeller down the middle.
- **Real building colours:** in drawn city close-ups, buildings take OpenStreetMap's `building:colour` and `roof:colour` where they are mapped (hex or names), else a colour from `building:material` and `roof:material` (brick, stone, glass, tiles, slate, copper…); the rest keep a typical colour.

---

## ✈️ v2.59: planes in flight, a trail back out, balconies

- **In flight:** a plane that is in the air gets an In flight view beside Close up: wheels up, the nose raised or lowered by its live vertical rate (flight path angle plus a typical 2.5° cruise angle of attack), a cloud deck far below at a typical height, the sky darker with height, and its lights as the rules place them: red on the left wingtip, green on the right, white at the tail, white strobes double-flashing on both wingtips and red beacons on the top and bottom of the fuselage. Above 26,000 ft each engine leaves a contrail. The lights are placed on each model's own wingtips, tail and fuselage, found from its vertices. A plane that lands goes back to Close up.
- **Where am I:** a trail at the foot of the globe names where the view is, from the world to its continent, country and the nearest town (World › Europe › France › Paris), or the ocean. Each step flies back out to it; O steps out one level (on the shortcuts sheet too). Countries come from the bundled outlines, so it works without the borders layer.
- **Balconies:** in drawn city close-ups, two in three blocks of flats (four floors or more) get balconies on every other bay: a slab, a railing and the slab's shadow, fading with distance.
- **Fixed:** the facade shader read each building's seed as an interpolated number, so on some graphics hardware the pattern of lit windows at night (and the new balconies) flickered from pixel to pixel; it is rounded now.

---

## 🧭 v2.58: easier to find your way, ships and streets in more detail

- **Every key on one sheet:** press `?` (or Tools → All keys, or "Keyboard shortcuts" in Ctrl+K) for every keyboard shortcut grouped by what it does; About and sources is a button on it. Before, `?` opened About and the keys were only in button tooltips.
- **Back through what you opened:** the browser's Back button (and Alt+←) now steps back through the cards you opened, then closes the last one, before it goes back to an earlier view. Closing a card takes its steps out of the history again, so Back never stalls on cards already closed.
- **Ships with real hull lines:** the 3D ships have a lofted hull (34 stations) with a raked bow, a bulbous bow below the waterline on big ships, a round bilge, flare at the bow and a stern run that sweeps up over a propeller and rudder; antifouling red below the boot top; anchors, a radar mast with two scanners and a masthead light, green and red sidelights, a foremast, a freefall lifeboat on cargo ships, mooring bitts and draught marks; and the ship's own name (from its AIS signal) painted on both bows and across the stern.
- **Roofs with their real shape:** in the drawn city close-ups, roofs follow OpenStreetMap's `roof:shape` and `roof:height` where they are mapped (gabled, hipped, pyramidal, skillion and their kin); houses with no tag get a typical gabled or hipped roof; gable walls rise to the ridge; big flat roofs carry air-conditioning plant and, on taller buildings, a lift room; walls have a cornice, a band over the ground floor and window sills.
- **Fixed:** since v2.47 the drawn buildings' shader did not compile (a `mix()` of a colour with a number), so drawn city close-ups showed streets, parks and trees but no buildings. The browser only logged it; the v2.58 test now fails on any shader error.
- **Small things:** an unknown map style name passed to `setBase` (a plugin, the console) is ignored instead of throwing.

---

## ✈️ v2.57: polish, real landing gear and links that work in an open atlas

- **Each airliner on its own gear:** up close, the real 3D aircraft now stand on their own type's landing gear at its real track and wheelbase: twin wheels under the A320 and 737 families, four-wheel bogies under the 757, 767, 787, A330 and A350-900, six-wheel bogies under the 777 and A350-1000, the A340's centre leg, the 747's four bogies (18 wheels), the A380's 22 wheels and the An-225's 32, with bogie beams and hubs. The plane card lists the gear ("18 wheels: two main legs with four-wheel bogies, two body legs with four-wheel bogies").
- **ATR 72 in 3D:** ATR 72s (AT72, AT75, AT76) are drawn from the ATR 42 model scaled to their length, named as a relative on the card, instead of the drawn stand-in.
- **Links in an open atlas:** a view link pasted into the address bar of an atlas that is already open, or Back and Forward between links, now flies there and adds its layers, its selected item and its tilt or place in space (before, only a fresh page load read the link).
- **Pictures that fail quietly:** camera walls, landmark and wildlife photos, news and launch pictures used inline `onerror`/`onload` attributes, which the page's security policy blocks (the browser logged a violation for each); they now use the guard's `data-fallback` and `data-onload`.
- **Small things:** the Future view card says "1 natural event", "1 ship at sea" and so on when there is one.

---

## 🦠 v2.56: the outbreak simulator

- **Watch a germ travel the world:** a fictional pathogen (route, R₀, days hidden, days infectious, fatality, or one of five made-up profiles) starts in any city you click and spreads day by day on the real scheduled flights between 1,503 cities and by road between neighbours: a heat map on the globe, arcs for the busiest routes for infected travellers, play, pause, speed and a day slider.
- **Run the response:** testing and isolation, travel limits, masks and distancing (protective gear for close contact, bed nets for insect-borne), a vaccine with its readiness and rollout, and how soon to act after detection. Change anything and it is worked out again at once.
- **Read the situation:** infected now and so far, deaths, countries, the effective reproduction number Rₜ, a timeline chart with detection, response and vaccine marks and the no-response curve, hotspots, a situation report of each turning point, and the lives saved against doing nothing.
- **Hypothetical and educational:** a metapopulation SEIR model after the global travel models of epidemiology (GLEAM and others), run in a background worker; every assumption is in docs/ASSUMPTIONS.md. Tools → Simulate, What's new and the Future view card.
- **Steadier checks:** four older browser tests (Intel inspector, v2.2 ships, v2.41 photo strip, security) now wait for results and open one browser page at a time, since the photoreal Earth draws more slowly on the test machines' software graphics.

---

## 🛫 v2.55: flight status, is it on time?

- **On time, late or early:** open a plane and see when it left the gate and when it gets in, against the timetable, with the delay in minutes, the terminal, gate, check-in desk and baggage belt, and a timeline from gate to take-off, cruise, landing and gate.
- **Where this plane goes next:** when this aircraft can be ready again after a typical turnaround for its size, and, with the timetable, its actual next flight and how late that is likely to leave because of it.
- **Making a connection?** Type your next flight's departure time and pick the kind of change; the card says comfortable, tight, at risk or missed, against a typical minimum connection time.
- **On-time record:** the flight number's last seven days, the share within 15 minutes of schedule, the average and worst delay and any cancellations, with a bar per flight.
- **Honest estimates:** without a timetable every time is worked out from the plane's live position and ground speed and marked "est."; with a free AeroDataBox key (kept in your browser only) the timetable, gates and history come in too.

---

## 📍 v2.54: "Where was this?" with real AI on the web, examples to try, and every file checked

- **Real AI in the browser:** ask the AI where a photo was taken and it names the country and then the likeliest city, running on your own computer (on the graphics card where it can). StreetCLIP, trained on 1.1 million street-level photos, where the graphics card supports it; CLIP otherwise. Nothing is uploaded.
- **Recordings too:** Whisper works out which language is spoken and writes the words down; CLAP names the sounds around (a call to prayer, rainforest, snow and wind point to parts of the world).
- **Examples to try:** four photos (Tokyo, Lisbon, Bangkok, Nairobi) and three recordings (Polish, Malayalam, a call to prayer) from Wikimedia Commons, each credited, with the answer hidden until you ask.
- **Every file checked:** the real type is read from the file's first bytes, SVG, web pages, scripts, documents, archives and programs are refused even when renamed, sizes and picture dimensions are checked, and every photo or recording is redrawn into a new file with no metadata or hidden content before it is shown, played or given to the AI.
- **Fix:** the AI engine now loads the WebAssembly build Transformers.js actually uses (v2.46 shipped the wrong one).

---

## 🏙️ v2.53: fly into a city at its real size

- **Snow-globe view:** as you zoom down into a city the view leans over by itself (to 55° near the ground) and a tilt-shift lens keeps the middle sharp and softens the top and bottom, like a tilt-shift photograph of a real city. Your own tilt always wins. Settings under Map → 3D cities.
- **Photoreal 3D cities:** give your own Google Map Tiles key, a Cesium ion token or any 3D Tiles address under Map → 3D cities and the photographed city streams into the globe as you zoom, at true scale, lit by the real Sun, with Google's credits on the map.
- **Without a key:** the open map city's roofs now come from the real aerial photograph, and parks let the photograph show through.
- **Live cameras in the city:** the public cameras around you float over their spots as small live screens on stems, refreshed every 20 seconds; click one to watch it.
- **About 2,500 more US traffic cameras** (700 with live video) from OpenTrafficCamMap, added by the daily camera collector.
- **What's new → Take me to a city**, and **City in 3D** in Future view's Simulate row, fly down into the nearest big city.
- **Fixes:** in a city the tilt button opens the hilltop view again (the automatic lean no longer counts as your tilt); a map-marker error when a layer emptied mid-zoom; 3DTilesRendererJS moves from the reference projects (19 now) to the libraries, since its code ships; the close-up and Offline kit tests wait for the result instead of a fixed time, so CI's software renderer passes.

---

## 🌍 v2.52: a photoreal Earth, and the world right now

- **Real air:** the haze over the ground, the thin blue line at the Earth's edge and the red light at sunset are worked out from how sunlight scatters in the air (Rayleigh and Mie single scattering), not painted on.
- **Today's real clouds:** the cloud cover of the last few hours from weather satellites (Live Cloud Maps, from EUMETSAT imagery), lit by the real Sun, with shadows on the ground and city lights dimmed under them; refreshed every 3 hours, with a copy saved at each deploy.
- **Future view:** a heads-up layer with a longitude ring marking where the Sun is overhead, the day and night line, a faint grid with a scan sweep, corner brackets and a card of what is moving in the world right now, with every simulation one click away (eclipse, quake replay, impact, ISS docking, hilltop, night sky). Button or U.
- **Vivid:** a new map style with the whole planet in daylight under the live clouds.

---

## 💥 v2.51: the impact simulator, a nuclear blast or an asteroid anywhere on Earth

- **Nuclear blast (Tools → Simulate):** pick a weapon from the Davy Crockett to Tsar Bomba, or any yield from 10 tonnes to 100 megatons, in the air or on the ground; click a place on the globe and press Detonate. The flash, the fireball, the shock wave sweeping out, the rings of blast (20, 5 and 1 psi), burns and radiation, the mushroom cloud rising to its real height, fallout plumes downwind for ground bursts, and a rough count of people killed and hurt in the cities under it.
- **Asteroid impact:** size, speed, angle and what it is made of, or a famous one (Chelyabinsk, Tunguska, Meteor Crater, Apophis and Bennu if they hit, Chicxulub). It slows and breaks up in the air, then bursts in the sky or digs a crater; you see its glowing track, the airburst or the crater and the ejecta, the earthquake it makes, ocean waves if it lands at sea, and how often something that big hits the Earth.
- **Min-max:** a short headline and the rings with their sizes; click a ring for what it means.
- **An educational simulation,** labelled as such, built from public physics (Glasstone & Dolan 1977; Collins, Melosh & Marcus 2005; OTA 1979) with every assumption in docs/ASSUMPTIONS.md.

---

## ✈️ v2.50: real 3D aircraft

- **Real aircraft models:** the plane close-up now shows a detailed 3D model of the actual type for 39 aircraft, covering 68 type codes: every A320 and 737 family member, the A330, A340, A350, A380, 747, 757, 767, 777, 787, CRJ, E-Jets, A220, ATR, Dash 8-400, BAe 146, Citation, Piper PA-28, the ASK 21 glider, the EC135 helicopter, the An-225 and the Beluga. They come from the Flightradar24 3D view set, made from FlightGear's aircraft (GPL-2.0).
- **True to size:** each model is scaled to the type's real length; a type without its own model (the 777-300ER, the 737 MAX, the A320neo) uses its nearest relative and the card says which.
- **On its wheels:** landing gear is added under models that were made for flight, so they sit on the apron.
- **Small download:** the whole set is about 25 MB and each model loads only when you open that type's card; every other type keeps the drawn model.

---

## 🪐 v2.49: planets, ships and planes that look more real

- **Saturn's rings cast their shadow** across its clouds, from where the Sun really is, and the giant planets and Venus darken towards their edges as they do in telescope and spacecraft photos (the Minnaert law).
- **Living clouds:** the bands of Jupiter, Saturn, Uranus and Neptune drift slowly against each other and their edges curl.
- **Truer colours:** Mars's dark ground is the dusky brown the rovers see instead of blue; the Moon and other bare worlds glow brighter at full phase (the opposition surge).
- **Ships in real sunlight:** the bridge and container stacks shade the deck and throw their shadows onto the quay; white water where the hull meets the sea.
- **Cleaner aircraft (Alek's request):** two windscreen panes, one row of passenger windows and the main door, nothing else on the outside.
- **What's new → Show me Saturn** flies there.

---

## 🛫 v2.48: aircraft that look like real ones

- **Real shapes:** wings, tailplane and fin are now true aerofoils (13% thick at the wing root, thinner at the tip) with the upward tilt of real wings and the kinked trailing edge of every airliner; turbofans have a rounded intake lip, the fat fan cowl, a core exhaust and a cone; a belly fairing over the wing root, flap-track fairings under the wing and a tail cone that sweeps up.
- **Real details:** the airline's name along the forward fuselage, a light grey belly, door seams instead of grey slabs, smaller nose wheels, propeller blades you can count (six on an ATR 72-600 or Dash 8-400), and a light aircraft's cabin windows, wing struts and small wheels. Business jets get a few big windows.
- **On a real apron:** the close-up stands the plane on concrete slabs with a yellow taxi line under the nose wheel, and the Sun now casts the plane's real shadow on the ground.
- **What's new → Show me a plane** opens a live airliner's card with its 3D model.

---

## ✨ v2.47: a more lifelike sky, planes, ships and cities

- **The real stars:** 8,920 stars you could see by eye on a dark night, from the HYG star catalogue, each at its true place, brightness and colour, drawn as sharp points over NASA's star map. Planets now hide the stars behind them.
- **Star names and constellations (new):** in space, the **Stars** button names the brightest stars and draws the 88 constellations.
- **Aircraft up close:** lit by the whole sky through a filmic curve, with a soft shadow; passenger windows, doors, a windscreen, engine fans and spinners, and the wheels down on the ground (long enough to clear the engines). A plane of unknown type gets the same detailed model of its class's example.
- **Plane windows where they belong:** the cabin row sits at its real height (it was a quarter of the fuselage too high, near the roof), flush with the curved side and clear of the doors; the A380 has a row on each deck. The cockpit has proper panes, two at the front and one at each side, instead of a dark band over the top, and the nose droops to a tip below the middle as on real airliners.
- **Publishing no longer blocked:** GitHub's push protection mistook a 32-letter name inside the on-device AI library for a Mistral AI key. Those names are now written with one escaped letter (the same code), and a new secret check (`tools/check-secrets.py`) runs in CI and before every push.
- **Ships up close:** a rippled sea that mirrors the sky, cabin windows on every deck, a soot-black funnel top and containers in the weathered colours of real ones.
- **Cities up close:** light from the open sky with a warm bounce from the street, walls darker towards the street where the sky is hidden, the Sun caught in glass towers and roofs that are not one flat colour.

---

## 📍 v2.46: "Where was this?" from a photo or a sound

- **Where was this? (Intel → Tools):** give it a photo or a sound recording and the globe flies to where it was most likely taken, with how sure it is (Exact, Likely, Possible or a wide guess), the six likeliest countries as bars you can click, and a pin on the likeliest with the next two dimmer.
- **Clues it reads by itself:** the GPS position in a photo, the place a phone writes into a video or voice memo, the camera clock's offset from UTC (drawn on the globe as a band of longitudes) and the 50 or 60 Hz mains hum in a recording. **Clues you add:** which side of the road cars drive on, words on signs (the writing system and language give a country away) and the language you hear.
- **On-device AI in the desktop app only:** a picture model (CLIP) and a speech model (Whisper) download once on request and run on the computer; the web page uses the clues alone. Nothing you give it is uploaded.
- **Easier to reach:** the file choosers in Intel's tools can now be reached with the keyboard.

---

## 🌊 v2.45: a more lifelike Earth and planets, and a quieter space view

- **The sea moves:** waves catch the Sun in a sparkling glint path that changes as you zoom, the water mirrors the sky at a low angle, haze thickens towards the edge of the Earth and city lights glow at night. A new **Ultra** quality level draws the sharpest picture.
- **Planets in relief:** the Moon, Mercury, Mars and the small worlds show highlands and craters in raking light, and worlds with air wear a thin glowing halo.
- **Space without the Earth's clutter:** out in space, the Earth's pins, hover tips and clicks no longer answer the mouse.
- **Smoother and green:** the waves come from a precomputed texture so the frame rate holds, the mouse wheel zooms to the same spot however fast you scroll, and the light theme's credit line passes the contrast check that had kept GitHub's e2e check red since v2.41.
- **Security:** the desktop app moves to Tauri 2.13, fixing the moderate `glib` advisory (RUSTSEC-2024-0429); photo and archive links from outside services must be https.

---

## ⚓ v2.44: the world's shipwrecks, and a sharper Analyst

- **Shipwrecks:** every wreck in Wikidata with a position, coloured by age and sized by lives lost. Each card leads with a photograph of the ship and gives when it was lost and how long ago, how many died, how deep it lies, when it was built and its flag.
- **The Analyst asks more (A):** "oldest shipwrecks in view", "deadliest shipwrecks worldwide", "newest dams", then "which of those is closest?" to ask again of what it just found. Years read as years, and BC is kept.
- **CI:** every check run step by step as GitHub runs it. A flight-photo check that depended on timing now waits for the photo, and Track no longer loses its zoom-in on a slow frame.

---

## 🔎 v2.43: ask the globe, and the world's dams

- **Analyst (A):** ask in plain words, "fastest planes in view", "how many ships within 200 km?", "deepest earthquakes worldwide", "tallest dams in view", and get a count, a one-line answer and a ranked list you can click. It reads the question on this device and sends nothing anywhere; a layer that is off is one click from on.
- **Dams:** every dam of 30 m or more in Wikidata, shaded and sized by height, with its river, country, the year it was built, its hydro capacity, its rank by height and its own photograph from Wikimedia Commons.

---

## 🎯 v2.42: track anything, see the whole picture, direct the camera

- **Track anything (F):** open a plane, ship, satellite, vehicle or place and press Track. The camera locks on, a fading trail grows behind it, a readout gives its height, speed, heading and position, and the nearest live camera within 50 km is one click away.
- **Global context (G):** one switch for the full picture (flights, ships, satellites, quakes, fires, alerts, storms, conflicts and news) over the whole Earth; press G again for your exact view and layers back.
- **Scene director:** keep views as shots, play them as a smooth camera tour, record a video clip, and share the tour as a link or a file.
- **Real photos on more cards:** flight cards lead with the real aircraft; satellites, rockets, landmarks, ports and plants are looked up by name; a stand-in photo of the same type says so.
- **Noir:** a black-and-white film look (key 7). The ISS docking scene and 3D surroundings now say they are representations.

---

## 📻 v2.41: from God's Eye View: world radio, live transit, directions, drawing, detection boxes and real photos first

- **World radio:** about 1,500 stations that stream online, at the places they broadcast from and coloured by what they play. Click one to listen and drag the analogue tuner: the globe flies from station to station.
- **Detection boxes (D):** corner brackets and an id on every plane, ship, satellite, vehicle and pin in view, with a sweep line and the track count.
- **Contacts (N):** everything tracked within 250 km of the middle of the view, nearest first; N jumps to the next one.
- **Directions:** click a start and a finish for a drive, walk or cycle route along real roads with every turn and a street photo at each, then fly along it or keep it as a drawing.
- **Draw:** areas, lines and pins on the real world, named, coloured and measured, kept on this device, saved and opened as GeoJSON.
- **Live transit:** every bus, tram, subway and commuter train in Boston and every bus and streetcar in Toronto, with trails. **Bike share:** live bikes and docks in nine cities.
- **Real photos first:** cards open with a real photograph of that aircraft, that ship or the place, credited to the photographer. Where the atlas has to draw something, it now says it is a representation.

---

## 🌄 v2.40: stand on the hills and look across the city, plus accessibility and security fixes

- **Hilltop view:** the tilt button now takes you into the land instead of tipping a flat picture. You stand on the highest ground near where you were looking, with the real hills rising around you out to about 30 km, the satellite picture draped over them, the city's buildings standing up, and the sky and light of the time of day.
- **Labels pop up** over the sights, peaks, parks, lakes, stations and districts you can see, each with how far and which way it is. Click one for its card, turn to face it or walk over to it.
- **Look around** by dragging, with the arrow keys or the turn buttons; stand on the hill, at drone height or in a helicopter; stretch the hills two or three times taller for gentle country; double-click the land to walk there.
- **Accessibility to WCAG 2.2 AA:** an automatic check (axe-core) of the app, the website and the new view now finds nothing; four kinds of problems it found are fixed (a wrong radio-button state on the page, a box without a role, low-contrast status text in the light theme, and unnamed fluid-lab controls).
- **Security:** 11 known problems in the desktop app's Rust crates fixed by updates; security checks now fail on any finding; a page framed by another site hides behind an "open in its own tab" link; and a `security.txt` says how to report a problem.

---

## 🔥 v2.39: a wildfire tracker

- **Fires by age:** every NASA FIRMS hot spot is coloured by how long ago a satellite saw it (pale yellow in the last 3 hours, orange, then red a day ago), so a fire's burning edge is its brightest side. The old colouring by heat is one click away in the layer's options.
- **Each fire's page:** click a hot spot for its whole fire: the ground it has burnt, hot spots and heat, which way and how fast it is spreading, whether it is growing or dying down, the fire weather, and a map that plays its spread back pass by pass over up to 7 days, with the globe playing along.
- **See it in person:** stand on the real ground 1.5 km from the burning edge, on the side you pick, and watch the flames, the glow of the fire line, the smoke drifting with the live wind and the burnt ground. Walk closer, stand on a ridge, rise in a helicopter, or go full screen.
- **Tools → Wildfire tracker:** the 15 fires giving off the most heat now, with gas flares left out.
- **The live-data job** now also saves 7 days of the 150 biggest fires every hour, for the spread.

---

## 🕒 v2.38: a world clock, and a steadier website

- **World clock:** under Tools, the time now in sixteen cities from Honolulu to Sydney, with day, twilight or night, each city's offset from UTC and from you, and a bar of each city's local day. Click a city to fly there.
- **Find a meeting time:** tick the cities you need and it lists the hours in the next day inside 08:00 to 18:00 in all of them, in your time and theirs.
- **A steadier website:** the GitHub Pages publishing step now waits 45 seconds and tries once more when it fails, which it did on about one run in four.

---

## ✨ v2.37: visitors from other stars

- **The three interstellar objects:** ʻOumuamua (2017), Borisov (2019) and 3I/ATLAS (2025), drawn in the solar system on their real open paths, with a label where each is now.
- **Each one's page:** how far out it is and how fast it is leaving, its speed in interstellar space, when it passed closest to the Sun and the Earth, how much the Sun bent its path, who found it and what it is.
- **Checked:** the paths reproduce the published close passes (ʻOumuamua by the Earth in October 2017, Borisov in December 2019, 3I/ATLAS by Mars and the Earth in 2025) and their published speeds.
- **On the solar system card:** a table of the three, with how far out each is and how fast it is leaving.

---

## 🛰️ v2.36: a sleeker atlas, and the spacecraft at work

- **Sleeker:** the map buttons are one frosted stack and the live bar is frosted, so the globe shows through at the edges; each layer fits on one line with its source set underneath; an info button replaces the Learn buttons; the status bar's frame rate, quality and credits step back; the details panel slides in.
- **Spacecraft at work:** a table on the solar system card and a page for each of 22 spacecraft: Webb and Euclid at L2; SOHO, DSCOVR, Aditya-L1 and ACE at L1, with a sketch of where those points are; six orbiters and two rovers at Mars; and how long a radio signal takes to each.
- **Parker Solar Probe:** how far from the Sun it is now on its 88-day orbit, how fast it is going, and when it next dives to 6.1 million km from the surface.
- **On the way:** Europa Clipper, JUICE, BepiColombo, Lucy, Hera and Psyche, with where each is going and when it arrives.
- **Tests:** the docking test now holds the thruster key until the speed builds, so a slow test computer no longer fails it.

---

## 🗞️ v2.35: countries in the news

- **The world's news on the map:** a new layer, Countries in the news, shades every country by how many headlines in the last 48 hours name it, by its name, its people or its capital, from public broadcasters and established newspapers only.
- **Coloured by what the news is about:** conflict, politics, economy and markets, courts and regulation, technology, climate or society, whichever most of a country's stories are about.
- **Click a country:** its stories grouped by angle, each linking to its publisher, and a button to its full country page.
- **Sharper angles:** more conflict words (prisoners, soldiers, frontline, drills, warships), and a company's colour in Companies in the news is now the angle most of its stories take.

---

## 🪨 v2.34: asteroids that pass the Earth

- **Six asteroids on their real orbits:** Apophis, Didymos and its moon Dimorphos, Eros, Psyche, Ryugu and Itokawa, drawn in the solar system view with labels where they are now, within 2 % of NASA JPL's distances.
- **Each asteroid's page:** where it is now (from the Sun and the Earth, speed, where in the sky), an orbit drawn from above with the planets, its next close pass by the Earth in kilometres and Moon distances, whether its path crosses the Earth's, its size, spin and story, and the spacecraft that went there.
- **Apophis in 2029:** on 13 April 2029 it passes about 32,000 km above the ground, closer than the geostationary satellites and visible without a telescope.
- **The missions:** DART shortening Dimorphos's orbit by 33 minutes, Hera on its way, NEAR Shoemaker landing on Eros, Hayabusa and Hayabusa2 bringing grains home from Itokawa and Ryugu, and Psyche flying to a metal-rich world.
- **On the solar system card:** a table of the six, how far each is from the Earth now and when it next passes close.

---

## 📰 v2.33: companies and countries in the news, a docking you can look around, smoother zooming

- **Companies in the news:** a new layer puts the companies the last 48 hours of headlines name at their headquarters (Apple in Cupertino, Nvidia in Santa Clara…), sized by how many stories and coloured by the angle most take. Only public broadcasters, established newspapers and UN News count; state-controlled outlets are left out.
- **Each company's page:** its stories grouped by angle (politics and government, economy and markets, courts and regulation, conflict and security, technology, climate and energy, people and society), a bar of the angles, the countries the stories name as buttons to their pages, and each story linking to its publisher.
- **In the news on every country page:** credible stories that name the country, its people or its capital, by angle.
- **More headlines:** business, technology and politics feeds from BBC News, The Guardian, NPR, CBC News and DW join the News tab's world feeds.
- **Dock with the ISS, looking around:** drag to swing the view round the capsule or the station, scroll or pinch to zoom, double-click to reset, Space to pause, and a fourth view straight down at the Earth from under the station: city lights on the night side, blue air at the edge, sharp satellite imagery of the ground below, and the country or sea you are over.
- **Smoother zooming:** no more spiky shards of the shaded Earth cutting through the map, and no more night shading coming and going in blotches as you zoom in.

---

## ☄️ v2.32: the famous comets

- **Six comets on their real orbits:** Halley, Encke, Swift–Tuttle, Tempel–Tuttle, 67P/Churyumov–Gerasimenko (Rosetta's comet) and Hale–Bopp, drawn in the solar system view in their own colours, with a tail streaming away from the Sun when one is within about 3 AU (Encke now).
- **Each comet's page:** where it is now (distance from the Sun and the Earth, speed, falling in or climbing out, the constellation and how far from the Sun in the sky), an orbit drawn from above with the planets' orbits, its period, closest and farthest points with the speed at each, the last and next closest passes, the meteor showers made of its dust with the next peak, its nucleus and story, and the spacecraft that visited.
- **On the solar system card:** a table of the comets, how far out each is, whether it is falling in or climbing away, and when it next comes back.
- **Checked against JPL:** every comet's distance from the Sun and the Earth on 18 November 2026 is within 3 % of NASA JPL's figure (`tests/comets/test-comets.mjs`).
- **Offline test:** the test that opens the app with the network off now waits for the saved copies first and reports which layer is missing if one is, after it timed out on GitHub's runner.

---

## 🔭 v2.31: tonight's sky, the next 60 days and the far spacecraft

- **Tonight:** on the solar system card, from wherever the globe is looking, when it is fully dark and, for the Moon and each planet, whether it is up in those hours, when it is highest, which way to look, how bright and in front of which stars.
- **The next 60 days:** the Moon's phases (drawn), the Moon passing close to planets, oppositions and greatest elongations, the peaks of the big meteor showers and eclipses. The Moon's own page gets its month ahead.
- **The far spacecraft:** Voyager 1, Voyager 2 and New Horizons each show how far they are from Earth now (not just the Sun), how long a command takes there and back, when they pass one light-day from the Sun (Voyager 1: November 2026), and the star each will pass next.
- **Tests back to green:** GitHub moved `ubuntu-latest` to Ubuntu 26.04, which Playwright 1.56 cannot install a browser on, so the end-to-end job failed on main after v2.30. The test and screenshot jobs now run on Ubuntu 24.04.
- A new reference: the International Meteor Organization's shower calendar. Every figure and its limits are in `docs/ASSUMPTIONS.md`.

## 🪐 v2.30: the Sun, the planets and their moons in depth

- **Standing there:** on every one of the 34 bodies, what someone of 70 kg would weigh, how high a 50 cm jump would go (on Bennu you would leave for good), the speed needed to leave, how wide and bright the Sun looks, and how long the day and the year are.
- **In our sky:** whether it is up now from the place the globe was looking at, when it next rises and sets, and the best date to see it (opposition, greatest elongation or the full Moon). Moons of other planets use their planet's times.
- **Getting there:** the classic minimum-energy trip from Earth (time and speed to add from low Earth orbit), how often the planets line up for it and the next launch window, from where the planets really are, next to how long real missions took.
- **Its air, size to scale and missions:** what the air is made of as bars with the pressure against Earth's, the body drawn next to the Earth (and the Moon), and the spacecraft that went there.
- What's new has Try buttons for Mars and Titan. Every figure and its limits are in `docs/ASSUMPTIONS.md`.

## 💹 v2.29: markets, cloud regions and AI labs in depth

- **Exchanges, central banks and financial centres:** the local time there now, whether its exchange is open and how long until that changes, lunch breaks included; the world's trading day as a 24-hour strip of 16 big exchanges with a line for now; every exchange open right now; and the financial places near it.
- **Cloud regions:** how long a round trip takes to 12 big cities on every continent (as a floor, the speed of light in fibre over a realistic route), how many people live within 10 and 30 milliseconds, both drawn as rings on the globe, and the other providers' regions and AI data centres next door.
- **AI labs:** when it was founded and what it works on, the labs and tech headquarters around it, and the compute near it: the nearest cloud regions with their round-trip time and the AI data centres.
- All three open one another and work offline from the atlas's own data. Every figure and its limits are in `docs/ASSUMPTIONS.md`.

## ⚔️ v2.28: conflict zones, watch regions and military bases in depth

- **Conflict zones:** how big each drawn theatre is against a country you know; the countries it covers with each one's share as bars; at least how many people live in its cities and towns; the military bases in and near it grouped by the power that runs them; and what is at stake: nuclear plants, chokepoints, pipelines, ports, cable landings and big airports.
- **Watch regions:** the same for everything within 500 km, ringed on the globe, and the distance to the nearest conflict zone.
- **Military bases:** the network each belongs to (how many bases its power has and in how many countries, the nearest ones), the other powers' bases within 1,000 km with a line to the nearest of each, and the chokepoint, conflict zone and watch region it overlooks.
- All three open one another and work offline from the atlas's own data. Every figure and its limits are in `docs/ASSUMPTIONS.md`.

## 🚀 v2.27: spaceports and mines in depth

- **Spaceports:** the speed Earth's spin lends a rocket there, the flattest orbit it can reach straight up and the cost of flattening it for the geostationary belt; the directions a rocket can fly while staying over open sea for 900 km, as a compass rose on the page and a fan on the globe, and which orbits those reach (geostationary transfer, the space station, polar, Sun-synchronous); its launches in the atlas's list; the spaceports near it.
- **Mines and processing plants:** what the mineral is for and which country mines most of it; the site's yearly output as a share of the world's; the nearest port and the export port for its mineral, with the line drawn on the globe; the plants that refine it and the exchanges that price it; the other mines of the same mineral. Works for both the Critical minerals and the Mines and processing plants layers.
- Both pages open one another and work offline: everything comes from the atlas's own data. Every figure and its source is in `docs/ASSUMPTIONS.md`.

## 🛢️ v2.26: chokepoints, pipelines, trade routes and AI data centres in depth

- **Chokepoints:** each one's narrowest width against straits you know, the live ships passing now and which way they are heading, the trade routes that rely on it, the pipelines built to avoid it (with their oil added up) and what happens if it closes.
- **Pipelines:** length against journeys you know, capacity as a flow you can picture (an Olympic pool every so many seconds or minutes, tonnes or TWh a year, a share of the world's oil or gas), how long the oil or gas takes end to end, the countries on its line in order, the chokepoint it avoids and the lines it meets. The oil or gas is drawn flowing along it.
- **Trade routes:** stop by stop with the distance and day at sea, volume as containers or barrels a minute, the chokepoints it relies on with what closing each would mean, and the ships at each stop now.
- **AI data centres:** the electricity its chips need as a range (with how it is worked out), as US homes, reactors and GWh a year; the big power stations within 150 km and the share of their output it would take; the owners' other sites and its neighbours.
- The four pages open one another and work offline: everything comes from the atlas's own data. Waterway names keep small words lower-case; AI data centres in service are no longer drawn faded.

## ⚡ v2.25: live watch layers, and the whole atlas offline

- **Hurricane forecasts:** every active Atlantic and eastern or central Pacific storm from the National Hurricane Center, with its forecast track, its forecast points out to five days and the cone of uncertainty, in the Saffir–Simpson colours. Its page gives the wind in knots and km/h, the pressure, the motion and the forecast hour by hour.
- **Lightning:** the last 15 minutes of strike density over the Americas and the Pacific from NOAA nowCOAST, wrapped on the globe.
- **Wildfire outlines:** the mapped edge of every current US wildfire (NIFC WFIGS), coloured by containment, with its size, cause, crews and cost.
- **Restricted airspace:** US prohibited and restricted areas from the FAA, with each one's floor, ceiling, hours and controlling agency.
- **GPS interference:** where aircraft report poor GPS integrity, per 1° square, from adsb.lol and gpsjam.org's published bands. The idea and the feeds for all five came from God's Eye View.
- **Offline, everything:** space, the small worlds, city close-ups, Dock with the ISS and the new layers keep working with no internet. The app could not have opened offline with the new layers without this: the service worker's start-up list now covers them, and `build-preload.mjs --check` fails CI if a start-up file is ever missing from it. NASA Trek space maps, close-up terrain and the lightning image are kept for offline, and each saved layer says how old it is.
- **Tests that do not age or depend on live feeds:** the new layers are tested on sample answers in each service's own format with times made relative to now (`tests/e2e/watchmock.py`), with every service down too. The whole suite was run with the clock 180 days ahead; the one fault it found (close-up lights a few seconds late after moving from day to night) is fixed. The Tests workflow's time limit rose from 30 to 50 minutes, since the suite already took 26. The offline tests (`test_offline.py`, new `test_offline_all.py`) now run in CI.
- **Outlines fill the right side:** the globe reads a ring the d3-geo way (the area on its right), while GeoJSON and the ArcGIS services send outer rings the other way round, so a fire outline painted the whole planet. Every polygon given to the globe now has its outer rings clockwise (`smallSide()` in `watchfeeds.js`); outlines that were already right are unchanged, and a test checks the order.
- The duplicate God's Eye View entry in the sources and the references is merged into one.

## 🛰️ v2.24: dock with the ISS

- **Dock with the ISS:** a new window (Tools → Dock with the ISS, the station's card, or the command palette) puts you in a crew capsule 200 m in front of the International Space Station. Fly it to the forward docking port by hand (W/S forward and back, A/D left and right, R/F up and down, arrow keys and Q/E to turn, or the on-screen pads) or press Autopilot (P) and watch it fly the approach the way real ones go: straight in, a hold at 20 m, then about 0.1 m/s to contact. Contact counts only within the soft-capture limits of the International Docking System Standard (closing at 0.05–0.10 m/s, within 10 cm of the axis, lined up within 4°); miss one and the window says which. Three views (chase, the capsule's own camera with a cross to line up, and from the station) and three time speeds (1×, 10×, 50×).
- **Real orbit, real Earth:** the capsule drifts the way orbital mechanics makes it drift near a station (the Clohessy–Wiltshire equations), and below is the part of the Earth the real station is over right now, moving at its speed, lit by the real Sun, so the station passes into the Earth's shadow when the real one does (the capsule's floodlights come on).
- **The station:** NASA's public-domain ISS model, thinned to about 73,000 triangles and scaled to the real 109 m truss by the new `tools/build-iss.py` (the station comes out 109 × 76 m; NASA gives 109 × 73 m). It loads only when you open the window (380 kB compressed).
- **Positions in search:** type a position (48.8584, 2.2945, or 33.87 S 151.21 E, or 48°51′30″N 2°17′40″E) or paste a `geo:` link, and the first result flies there and opens what is at that spot, with no lookup on the internet.
- **Where these came from:** of the six projects sent for ideas, God's Eye View gave the position search, and an autopilot for SpaceX's docking simulator the idea of the autopilot; no code was taken from either. Open Eagle Eye's cameras have been in the atlas since v2.16. What was used, left out and why is in `docs/ASSUMPTIONS.md`.
- **Under the hood:** new `tests/e2e/test_v224.py` (19 checks: the station's size and port, the autopilot docking from 200 m, a too-fast contact refused, drift off the V-bar, the window and its controls, position search).

---

## 📎 v2.23: references and assumptions on record

- **Assumptions written down:** the new [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md) lists, release by release, what the atlas takes as true without checking it, what it simplifies (with the size of the error where known), what could not be tested here, and why one source was chosen over another. It covers v2.20 to v2.22 in full and v2.13 to v2.19 from their changelog entries. The README, `docs/REFERENCES.md` and the app's About panel link to it.
- **Change list and licence notices:** `NOTICE.md`, the list of changes the AGPL asks for, stopped at v2.12; it now has a row for every release up to this one. A new [`LICENSES/stellarium-planetsephems-MIT.txt`](LICENSES/stellarium-planetsephems-MIT.txt) carries the full MIT notice of Johannes Gajdosik's code that the moon positions of v2.21 and v2.22 were translated from, and `outermoons.js` and `smallworlds.js` point to it.
- **Version numbers that agree:** the desktop app (`desktop/package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml`, `Cargo.lock`) had stayed at 2.12.0 and `CITATION.cff` at 2.10.0; they now say 2.23.0.
- **Fix (tests):** the Tests check on GitHub failed for v2.22 because one v2.21 check, that Saturn's moons are labelled when you fly there, depended on the date: the camera arrives about 5 Saturn radii out, and on some days no moon is in front of it. The check now backs out to about 40 radii first and asks for at least three labelled moons. The app itself was not wrong.
- **Under the hood:** new `tests/docs/check_release.py` (10 checks: every version string matches the app, this release has its section in `ASSUMPTIONS.md` with labelled items, its row in `NOTICE.md` and its changelog section, every licence notice `NOTICE.md` points to exists, and the README and references link the assumptions), run by the Tests workflow; the release checklist in `HANDOFF.md` section 8 adds the assumptions section.

---

## 🪨 v2.22: the small worlds

- **Six more worlds:** Mars's moons Phobos and Deimos, Pluto's moon Charon, the dwarf planet Ceres, the asteroid Vesta and the near-Earth asteroid Bennu, each with its map, its facts (NASA fact sheets and mission pages), a label, its orbit (with Orbits on) and a card. Mars's card lists its two moons and Pluto's lists Charon; the solar system card has a Small worlds table with each one's distance from the Sun and from the Earth. Their names show once you zoom in on the inner solar system.
- **Real shapes:** Phobos, Deimos, Vesta and Bennu are drawn in their real shapes instead of as balls. The new `tools/build-smallworlds.py` turns a shape model into a radius for every vertex of a 128 × 64 sphere (2.8° steps), saved as a 17 kB file in `site/app/data/shapes/`. The app moves each vertex out to that radius and works out the lighting from the new surface. The models are Stellarium's (Phobos, Deimos and Vesta; their texture coordinates are longitude and latitude, so each shape lines up with its map) and NASA 3D Resources' Bennu (OSIRIS-REx). The closest you may fly allows for each world's longest reach, so you cannot fly into Deimos's long end.
- **Real positions:** the new `smallworlds.js` places Phobos and Deimos with Lainey's ephemerides of the Martian moons (Royal Observatory of Belgium and IMCCE, fitted to observations from 1877 to 2005), translated from Johannes Gajdosik's MIT-licensed C compilation in Stellarium. Charon sits 19,596 km out over Pluto's prime meridian, which the International Astronomical Union defines as the meridian facing Charon. Ceres, Vesta and Bennu follow two-body orbits from Minor Planet Center elements, turned by their rotation elements. Bennu's place is approximate, because each close pass by the Earth changes its orbit a little. The file (about 8 kB compressed) loads the first time you open space or Mars or Pluto comes close; each shape (12–14 kB compressed) loads when you fly near it.
- **Maps:** Phobos and Charon from NASA 3D Resources; Deimos from Stellarium; Ceres and Vesta from USGS mosaics of NASA Dawn images and Bennu from NASA's OSIRIS-REx mosaic, as prepared for Stellarium. On Vesta the north, which was in winter darkness when Dawn was there, is plain grey, and a credit line printed on the map was painted over; the credit is in `textures/space/CREDITS.md` and on the card.
- **Fix:** the map credit on the cards of the moons of Saturn, Uranus and Neptune named Voyager and Galileo; it now names Cassini or Voyager 2.
- **Under the hood:** new `tests/e2e/test_v222.py` (21 checks: the shape files, the offline pack, loading on demand, Phobos's and Deimos's distances, orbit planes and periods, the asteroids' distances and Vesta's period, Mars's card, all six drawn and mapped with the four shapes, the closest approach to Deimos, Charon over Pluto's prime meridian, the cards' credits, the solar system table and labels, the orbits, the new sources). Six new references (Lainey et al. 2007, Gajdosik 2006, Minor Planet Center, Stellarium, USGS Dawn mosaics, the Bennu global mosaic). The first visit grows by about 4.8 kB compressed (gzip), mostly the new bodies' facts in `bodies.js` and their handling in `cosmos.js`.

---

## 🌗 v2.21: moons of Saturn, Uranus and Neptune

- **Thirteen more moons:** Mimas, Enceladus, Tethys, Dione, Rhea, Titan and Iapetus (Saturn), Miranda, Ariel, Umbriel, Titania and Oberon (Uranus) and Triton (Neptune), each drawn at its real size with a map from NASA 3D Resources, its facts from NASA's fact sheets, a label, its orbit (with Orbits on) and a card. A planet's card lists its big moons to fly to; a moon's card offers its planet and its sisters.
- **Real positions:** new `outermoons.js` computes Saturn's moons with TASS 1.7 (Vienne and Duriez, 1995) and Uranus's with GUST86 (Laskar and Jacobson, 1987), translated from Johannes Gajdosik's MIT-licensed C compilation in Stellarium by the new `tools/build-outermoons.py`, then turned from the ecliptic into the J2000 equator frame the rest of the space view uses. Triton follows fixed JPL osculating elements for June 2008; its orbit plane slowly turns, so its place is approximate and its card says so. The file (about 35 kB compressed) loads only when Saturn, Uranus or Neptune is close enough for its moons to show.
- **Honest maps:** where Voyager 2 never photographed a moon (the northern halves of Uranus's moons, most of Triton) the NASA maps were black, which looked like night; those parts are now plain grey, and the cards say what the grey means. Titan's map, a rendering of its haze, is toned down towards its real colour and lit like a world with air.
- **Planets on busy devices:** the space view started only when the browser had an idle moment, which a slow or busy device might never have, so the planets could stay missing; it now starts within 5 seconds regardless.
- **Repository fixes:** the desktop app build failed on Windows because one flight-route file was named `CON.json`, a name Windows reserves; Windows-reserved airline codes now get a leading underscore (`_CON.json`; `build-flightdb.py` and `flightdb.js` agree). The Tests workflow failed since early November because the News tab test had grown to 28 checks while the workflow still expected 25; it now requires all checks to pass, whatever their number. The offline pack (`offline-pack.json`) was rebuilt: it was missing the files added since v2.14, such as the close-up and tilt code.
- **Under the hood:** new `tests/e2e/test_v221.py` (21 checks: no Windows-reserved names, the offline pack, the start without an idle moment, each moon's distance, the planes of the orbits, Triton going backwards, Titan's period, loading on demand, cards and chips, every moon drawn and mapped, orbits). The first visit grows by about 3.9 kB compressed (the moons' facts and names in `bodies.js` and `cosmos.js`, and the new references); the moons' positions code (35 kB) and maps load only when needed.

---

## 🪐 v2.20: the whole solar system

- **Space opens on the solar system:** the planet button (and Explore → The solar system, and links with `&sp=system`) now open a view from about 100 astronomical units (AU) out, 55° above the plane of the planets with the Earth towards you, instead of flying straight to the Moon. Every planet and Pluto sits where Astronomy Engine puts it for the atlas clock, on its orbit, as a dot with its name (the Earth too). Drag to turn, right-drag or two fingers to slide, scroll to zoom (out to 400 AU); click a planet or its name to fly there. The card lists each planet's distance from the Sun and how long its sunlight takes.
- **The asteroid and Kuiper belts:** 6,000 rocks between 2.1 and 3.3 AU, with the Kirkwood gaps at 2.50, 2.82 and 2.96 AU left empty, and 5,000 between about 39 and 48 AU (a quarter of them plutinos at 39.4 AU). Each one follows its own Kepler orbit in the vertex shader, so the time machine sets them turning at their real speeds. The rocks are illustrative, not individual known asteroids. They show in the solar system view and whenever you are more than 0.3 AU from what you are looking at.
- **The farthest spacecraft:** Voyager 1, Voyager 2 and New Horizons, placed from their direction from the Sun and their published distance on 1 January 2025 carried forward at cruise speed (good to about 1 AU). Zoom out to find them; each has a card with its distance, speed and how long a radio signal takes (Voyager 1 passes one light-day in November 2026).
- **Fly much closer:** the closest you may fly to a body is now set by its best map: until one map pixel covers about a quarter of a screen pixel (about 16 km up on the Moon, 60 km on Mars) instead of a fixed height. On the Moon, Mars and Mercury a 6 × 6 patch of NASA Solar System Treks tiles at the level that matches your height (up to level 8 on the Moon, 7 on Mars, 6 on Mercury) is drawn over the global map under you, and swapped as you move; turning slows as you get closer. A faint fine grain in the planet shader stops the closest views looking smeared where the map runs out of detail.
- **Fix:** the orbit switch also set the belts' visibility, so they showed close to planets; orbits and belts are now separate.
- **README:** a New in v2.20 section with three views; the space paragraph describes the solar system view.
- **Under the hood:** new `tests/e2e/test_v220.py` (22 checks: the solar system view and its link, panning and zoom range, the planet table and its distances, the belts and the Kirkwood gaps, the spacecraft and their cards, flying to a planet by its name, the closest height on the Moon, the tile patch's levels and grid on the Moon and Mars, dropping it on the way out). `test_space.py` now expects the space button to open the solar system and counts the belts apart from the planet dots. Two new references (NASA JPL Voyager status, Johns Hopkins APL New Horizons). The first visit grows by about 7.2 kB compressed (gzip), almost all of it `cosmos.js`, which is loaded at start-up.

---

## 🏙️ v2.19: a whole city up close

- **Tilt:** a tilt button (and the <kbd>V</kbd> key, or <kbd>Shift</kbd> + drag) swings the camera down so you look across a city instead of straight down. `tilt.js` lays the tilt on top of globe.gl's OrbitControls: each frame the camera goes back to where the controls left it, the controls move it, and it is swung about the point in the middle of the screen by the tilt angle, so zoom and drag feel the same. The address bar, scale bar and close-ups still get the straight-down position; clicks use the tilted camera. The tilt fades out above about 320 km and is gone by 1,600 km, never takes the camera below 250 m, and links keep it (`&t=60`). A sky dome (blue by day, a warm band towards the Sun at dusk, dark at night) fills the view above the horizon, the air seen from space steps aside, and country borders, drawn 25 km up, are hidden while tilted. Loaded the first time it is used.
- **Buildings with windows** (`world.js`): every OpenStreetMap building gets a facade drawn in its shader: windows one storey apart (from `building:levels`, or 3.2 m), glass curtain walls on towers and tall offices, shop windows at street level on shops and offices, few windows on sheds and factories; brick, stone, plaster, concrete or glass colours and slate, tar or terracotta roofs. Walls are lit by the real Sun (its direction now), and from far away the windows blend into an even tone instead of flickering. After dark about a third of the windows light up, each its own warm or cool colour, more between 5 and 11 p.m. and fewer between 1 and 5 a.m.
- **Parks, woods, rivers and lakes:** the close-up query now also asks OpenStreetMap for parks, gardens, pitches, grass, woods, beaches, rivers, canals, lakes and ponds (including multipolygon lakes and woods, joined into whole outlines) within 1.4 km, and mapped trees within 900 m. Water ripples, reflects the sky and glints where the Sun catches it. Trees are drawn where they are mapped and scattered through parks and woods (up to 7,000).
- **Streets:** pavements beside every road, asphalt, dashed lane lines (yellow centre lines in the Americas, white elsewhere), edge lines on main roads, zebra crossings where town roads meet and a street lamp every 32 m. After dark the lamps glow and pool warm light on the road, and cars and ships are no longer lit as if by day.
- **Air:** distant parts of the scene fade into haze, pale by day and dark blue at night.
- **Fixes:** links made at close zoom kept only three decimals of height, so they reopened at 0; they now keep two significant figures and five decimals of latitude and longitude. The street and building close-ups no longer fail as a whole if the ground or buildings cannot be built (the traffic keeps running).
- **README:** a New in v2.19 section with an afternoon and a midnight view.
- **Under the hood:** new `tests/e2e/test_v219.py` (22 checks: what the map's pieces are, joined outlines, facade styles, windows lit by the hour, the tilt's limits, every layer built from a test town, the tilt button, links and the V key, lights after dark). `test_sky.py` now leaves the shader keeper's one-vertex specks out of its draw-call count (that check failed now and then on v2.17 as well). The first visit grows by about 1.5 kB (the tilt button and its wiring, and the What's new text); `world.js` and `tilt.js` load only when you zoom in or tilt.

---

## 🚦 v2.18: close-ups that behave like the real thing

- **Traffic that drives like traffic:** `followTraffic()` in `closeup.js` replaces constant-speed vehicles with a simple car-following model: each vehicle keeps about 1.2 s and 2 m to the one ahead in its lane, accelerates at up to 2.5 m/s² and brakes at up to 6 m/s², slows to about a third of its speed for the junction at the end of its road, and on town roads (primary to residential) stops at a traffic light that changes every 30 seconds, half the roads at a time; a driver too close to stop comfortably goes on through, as on amber. Still simulated on the real roads, and the map still says so.
- **Ships with wakes:** `wakeGeometry()` draws two foam arms at the Kelvin angle (19.5°) and a churned centre line from the stern of every moving ship, from 0.6 to 6 ship lengths long and brighter with speed; it is rebuilt only when the speed changes by a knot.
- **Lights after dark:** when the Sun is more than 3° below the horizon at the view (`solarElevation`, checked every 10 seconds), ships carry their navigation lights (white masthead and stern, red to port, green to starboard) and vehicles their headlights and red tail lights, brighter while braking; all vehicle lights are one point cloud.
- **README:** an animated close-ups panel (cars queueing at a light, a ship's wake at 19.5°) drawn by `tools/readme-art.mjs`, and a New in v2.18 section.
- **Under the hood:** new `tests/e2e/test_v218.py` (10 checks: no collisions, a queue at red, stopping at the line, acceleration within 6 m/s², wakes that grow with speed, lights only after dark, traffic waiting in town). The first visit grows by only 0.4 kB (the What’s new text): the close-up code still loads only when you zoom in that far.

---

## ⚡ v2.17: the Earth sooner, never a black globe

- **The whole Earth sooner:** the relief map (`earth-topology.png`) and ocean-glint mask (`earth-water.png`) start as one-pixel stand-ins and load once the page is idle, so the first view no longer waits for them; the water mask is now stored in one grey channel (430 kB → 200 kB, the same pixels). The 4K day and night pair (2.2 MB) loads six seconds after that, so it does not compete with the live layers, and not at all when the browser asks to save data or reports a 2G or 3G connection. Measured with the new first-visit timer (median of five runs, software WebGL): the finished Earth on a phone-like connection 4.01 s → 3.45 s, on broadband 1.91 s → 1.58 s, and 2.38 MB → 1.59 MB downloaded before it.
- **Never a black globe:** globe.gl hides its sphere while map tiles are on, so the close-up satellite imagery left a black globe until its tiles arrived, or for good when they could not (offline or blocked). A Sun-lit Earth (the same day/night material) now sits just under the tiles and steps aside when they switch off.
- **Planes that look like planes:** below about 41 km (the height at which ships become 3D models) `flights.js` paints planes white instead of by height, shrinks them from their map size toward their true length (reached at about 6 km, never under a quarter of the map size so they stay findable) and adds their lights as one gliding point cloud: red left and green right wingtip lights, white strobes that double-flash on the wingtips and tail, and a red beacon on top, each plane on its own beat. `gia.lightCount()` reports how many planes carry them.
- **README:** designed Launch and Download buttons (Windows, macOS, Linux) at the top and in a new Get the app section with how to install the web app, an animated How the world reaches your screen diagram, an animated first-visit chart and a before/after picture; all drawn by `tools/readme-art.mjs` in dark and light versions.
- **A calmer whole-globe view:** `fatlines.js` takes a `farOpacity`; undersea cables fade to 40 % at the whole-globe view and are fully drawn again from about 4,000 km up.
- **Speed you can check:** `tests/perf/startup.py` with `tests/perf/h2-server.mjs` serves the site over HTTP/2 with gzip (as GitHub Pages does), throttles the network and processor, mocks every live feed and prints medians for first paint, globe ready, Earth texture in and bytes before it. Tried and dropped after measuring: minifying the app scripts (29 % smaller, no measurable gain once gzipped) and a slimmer three.js bundle (6 % smaller).
- **Under the hood:** new `tests/e2e/test_v217.py` (14 checks, in the test workflow); the air-quality and Baltic-ships tests wait for their data instead of a fixed time, which made them flaky on busy machines.

---

## ✨ v2.16: closer, faster, truer to life

- **Lifelike close-ups (new `closeup.js`, loaded the first time you zoom in that far):** below about 41 km every live ship in view becomes its 3D model from the ship cards, at its broadcast length and beam, turned to its heading and gliding at its reported speed from its icon for up to two minutes until the next report. Below about 6 km one Overpass query fetches the roads (1.8 km round) and buildings (900 m round) from OpenStreetMap; cars, vans, lorries and buses (instanced meshes, four draw calls) drive the real roads on the correct side for the country, at speeds and spacing by road class, fewer at night by the local hour, on half see-through asphalt strips; buildings are raised to their mapped height below about 2.5 km. Icons and pins stay on top. The attribution line says the traffic is simulated, a one-time note explains it, and Map has a switch to turn close-ups off. Planes already became true-size 3D models up close. Idea from God's Eye View (Bilawal Sidhu, MIT); no code copied.
- **Faster first view:** `tools/build-preload.mjs` writes a `modulepreload` link for all 83 start-up modules into `app/index.html` (checked in the tests), so the browser asks for them at once instead of one level of imports at a time. The traffic-camera list (5.5 MB), the airline, aircraft-type and airport tables (600 kB) and the star map (900 kB) now load when the browser is idle after the first frames. On a local server the page downloads 4.5 MB instead of 11 MB before it has loaded.
- **Animals in pictures:** an animal's page asks iNaturalist for the taxon in depth and shows up to 12 photos people took in the wild, only those with a Creative Commons licence or public-domain mark, each credited with its photographer and licence link; pressing one shows it large. Below: its family tree (class, order, family, genus), the Wikipedia summary as plain text (markup and scripts removed), its iNaturalist sighting count and conservation status.
- **Print look:** a sixth sensor look (key 6, or Map → Print) draws the live globe as an ordered 4 × 4 halftone (Bayer, 1973) in navy ink on warm paper, with a faint paper grain and vignette. It is an SVG filter on the globe canvas (luminance, a tone curve, a tiled threshold screen from a `data:` image, an arithmetic compare and a two-colour lookup), so it needs no extra script and runs within the Content Security Policy. Idea from codeptor's ascii-dither-shader; that repository has no licence, so nothing was copied.
- **About 1,700 more public cameras:** `tools/cameras/eagle-eye.mjs` merges the Open Eagle Eye registry (stuchapin909, MIT) into Public webcams worldwide during the daily data job. A camera is added only if the registry marks it verified and free of sign-in, its address is HTTPS on a named host with no credentials, its host passes the same reviewed-publisher rules as WorldCam (eleven hosts were reviewed and added: Wyoming, Kentucky (TRIMARC) and Missouri road agencies, CET São Paulo, BC Ferries, GeoNet, the Finnish Meteorological Institute, the Swedish Institute of Space Physics, Sodankylä Geophysical Observatory and AuroraMAX), and no camera already in the atlas or the agency camera layer is within 60 m. Only metadata is stored; images load from each publisher.
- **Steadier webcam job:** the WorldCam list currently answers "not found". Instead of stopping, `tools/fetch-worldcams.mjs` now rebuilds from the last published snapshot (dropping the previous Open Eagle Eye rows first, so removals carry through) and still refreshes the Osiris and Open Eagle Eye additions; `index.json` records whether WorldCam was fresh.
- **README:** a New in v2.16 showcase with a split Normal / Print picture, the v2.15 and v2.16 milestones, and credits for Open Eagle Eye and ascii-dither-shader.
- **Under the hood:** new tests `tests/cameras/eagle-eye.test.mjs` (15 checks), `tests/e2e/test_print.py` (8), `tests/e2e/test_closeup.py` (16) and six more wildlife checks (37 in all); the v2.15 and v2.16 browser tests now run in the Tests workflow; three new references in `docs/REFERENCES.md`.

---

## 🫁 v2.15: the air you breathe, storm warnings, and a voice

- **Air quality, everywhere:** a new layer colours about 400 places (every capital, then the biggest cities at least 160 km apart) by the US Air Quality Index now, from one batched request to the Open-Meteo air-quality API (Copernicus Atmosphere Monitoring Service (CAMS) models). A place's page gives a gauge with the index in words, who should take care and what to do (US Environmental Protection Agency (EPA) bands), the main pollutant and why, the fine-particle dose as cigarettes a day (Muller and Muller, 2015), the ultraviolet (UV) index, desert dust, the change since this time yesterday, five days hour by hour with the cleanest hours today and tomorrow, and, folded, each pollutant against the World Health Organization (WHO) 2021 guideline and pollen in Europe. Any clicked spot gets its air in Here now, with a button to a full page. An hourly `air.json` in the live-data branch keeps the layer working when the service is unreachable.
- **US weather warnings:** every live National Weather Service (NWS) warning, watch and advisory drawn as its exact area in the NWS map colours; zone-based alerts get their outlines from their forecast zones. The page explains the Common Alerting Protocol (CAP) severity, urgency and certainty in plain words, counts down the time left, counts the cities and people inside, puts what to do first and folds the full text. A filter picks warnings, warnings and watches, or every alert; `nws.json` in the live-data branch is the fallback.
- **Listen and sound:** a headphones button in every page header reads the page aloud with the system voice; a speaker button in the top bar switches on soft cues made with the Web Audio API (page opened, something big in Just in, a tornado or extreme warning). Off by default.
- **README:** an animated strip of all 71 layers in day and night versions, a New in v2.15 showcase, three new Click anything tiles, new feature sections and idea credits (Argus, free-sfx, ElevenLabs MCP, Emil Kowalski's design skills; ideas only, nothing copied).
- **Under the hood:** `aqi.js` holds the index arithmetic for both the app and `tools/fetch-live.mjs`; the desktop app may fetch from `air-quality-api.open-meteo.com` and `api.weather.gov`; `tools/probe-sources.mjs` checks both; seven new references in `docs/REFERENCES.md`; new test `tests/e2e/test_sense.py` (35 checks).

---

## 🔒 Security hardening

A defensive review of the website, the desktop app, the proxy and the GitHub automation, with fixes. What is protected and what is still open is written down in [SECURITY.md](SECURITY.md).

- **Website:** every page now carries a Content Security Policy (CSP) that runs only the site's own script files: no inline scripts, inline event handlers, `eval` or plug-ins, and frames only from YouTube. A new page guard (`app/js/guard.js`) takes inline handlers off any HTML that reaches the page, disarms `javascript:` links and sandboxes stray frames; live TV frames are sandboxed. The address in the edition links is escaped. A new test feeds the whole app hostile data (an HTML and script payload in every name, title and place of every feed and data file) and fails if any of it becomes a real element or runs.
- **Desktop app:** the same CSP through Tauri; native fetches only over `https://` on the standard port with no credentials in the address, every redirect must stay on the data-host list (no bouncing to your local network), answers over 48 MB are refused; the window may open web, mail and phone links only (no files or folders); WebView2 SmartScreen is back on.
- **Proxy:** browsers on other websites are turned away, redirects may not leave the host list, other ports and credentials are refused, and every answer is marked as inert data.
- **GitHub automation:** every action is pinned to a full commit SHA, read-only workflows no longer keep the token in their checkout, form input no longer reaches a shell command directly, the promo-video workflow got least permissions, the desktop build tool is pinned with a lock file (`npm ci --ignore-scripts`), and the Playwright test tool is pinned. New `security.yml` runs GitHub CodeQL, RustSec (`cargo audit`) and `npm audit` weekly and on every push, plus `tools/check-workflows.py`, which fails a workflow that is unpinned, has no permissions block, pastes event text into a shell or uses `pull_request_target`.

---

## 🚢 v2.14: ships you can see, alerts and power plants in depth

- **Every ship in 3D, with its cargo:** a ship's card now shows its kind built at its real length, beam and draught on a see-through sea, slowly turning, with a 1.8 m person on the quay for scale: container stacks in a line's mix of colours, hatch covers over ore and grain, a tanker's pipe deck, the domes of a gas carrier, a car carrier's tall box, a cruise ship's decks and lifeboats, a fishing boat's gantry, a tug's fenders, a sailing boat's sails. Ships do not broadcast what they carry, so the kind is read from their Automatic Identification System (AIS) type, their size and their name, and the card says which, with what it holds when full (containers, tonnes, barrels, cubic metres of gas, cars or passengers). Port pages show the reference ship you pick in 3D, and a side-on picture of each of the nine reference ships and of the biggest ships in port.
- **Every disaster alert in depth:** a Global Disaster Alert and Coordination System (GDACS) alert's page shows its level on the green, orange and red scale with what each means (whether help from abroad is likely needed), what GDACS weighs for that kind of hazard, the people living within the distances that matter for it as Isotype figures, a link to the same earthquake's own page or the same storm, volcano, fire or flood tracked by NASA, the weather there now and the other alerts within 1,000 km. On the globe: its rings in the alert's colour.
- **Every power plant in depth:** its capacity factor (how much of the year it effectively runs flat out) against the typical figure for its fuel from the U.S. Energy Information Administration, the people its output could supply, its life-cycle carbon against every other kind of power (Intergovernmental Panel on Climate Change medians) and in cars, its country's plants by fuel as one bar with its rank, and for wind and solar farms how hard it is likely running right now from the wind at turbine height or the sunshine there. On the globe: a 50 km ring and a line to each neighbouring plant in its fuel's colour.

---

## 🔎 v2.13: click anything for the whole story

This release carries everything built since v2.12: the six items just below, then the Counted world redesign, weather you can see, and an in-depth page for every plane, ship, airport, earthquake, natural event, country, city, satellite and rocket launch.

- **Every port in depth:** click a port and its page gives the sea at the harbour now (wave height with the sea state in words from the World Meteorological Organization (WMO) scale and a wave drawn as high and as quick as the real one, wind with its Beaufort force, water temperature, swell and current, and a warning in gale-force wind), the tide over yesterday, today and tomorrow with the next high and low water (from a global ocean model, not for navigation), and **Can it take your ship?**: a cut-away of its channel, anchorage, cargo pier, oil and gas terminal depths with the tide on top and the hull of the ship you pick, and a verdict for nine typical ships from a fishing boat to a very large crude carrier: fits at any tide, only near high tide, anchors off and works cargo by barge, or cannot (too deep, too long or too wide). **Ships here now** draws the live ships within 20 km as figures coloured moored, at anchor or moving, by kind, with the biggest as buttons that open their own card and the deepest against the channel. **Getting in** lists what limits entry (tide, swell, ice, bridges), pilots, tugs, traffic services and shelter; **What it handles** the cargo it takes (containers, bulk, oil, gas, roll-on/roll-off), its heaviest crane lift, repairs, dry dock, supplies and services; then the nearest city, airports and harbours, and its Sailing Directions volume, chart and navigational warning area. A World Monitor port borrows the World Port Index record of the harbour nearest it. On the globe: the 20 km and 100 km circles. Sea and tide from Open-Meteo's marine models.
- **Every undersea cable in depth:** click a cable for its length against journeys you know and how long light takes to cross it (against a satellite hop), its age and owners, its landing stations by country, **If it were cut** (how many cables land in each of its countries, with those that have three or fewer marked), **Ships over it now** (vessels stopped or at anchor within 2 km of its route away from port, the most common way cables are damaged) and the cables that share its landings. On the globe light flows along it and its landing stations are ringed.
- **Every nuclear plant in depth:** its power and a year's output in the electricity of how many people, the people living within its 16, 30 and 80 km planning zones as Isotype figures, which way the wind would carry anything released now (an arrow on the globe with the rings), and the other plants within 300 km.
- **Fixed: ports had no cargo-pier or oil-terminal depths.** The World Port Index import read the wrong field names, so every port showed a dash; the monthly open-data job now reads them, along with the rest of the index (tide range, shelter, entry limits, pilots, tugs, cargo facilities, cranes, repairs, supplies, services and charts).
- **Fixed: a shared link lost its live flights, ships and cameras** when the person opening it had not seen the new version yet; it put the default layers in their place.
- **Fixed: some Wikidata operators showed as a code** such as "Q274591" when they had no English name; they are now left out.

- **New look for the app and the website**, after Otto Neurath and Gerd Arntz's Isotype picture statistics: a flat red, ultramarine, ochre and green palette where each colour names a category, Jost for headings and numbers, Atkinson Hyperlegible for reading, nearly square corners, no gradients, glow or frosted glass. The README's new Design section explains the principles.
- **Day and night themes** for the app and the website, in their own colours rather than plain white and black: day is warm map paper with ultramarine ink, night is deep navy with pale blue and amber. They follow the system setting until you press Night at the top right; the choice is shared between the two, and the new theme spreads out from the button as a circle. The globe sits on paper by day and among stars at night.
- **The world right now, counted:** the top of the Live section draws earthquakes, disaster alerts, thunderstorms, fires, aircraft and news as rows of identical figures, each row saying what one figure stands for. Click a row to switch the layer on or fly to it.
- **Weather you can see:** a new Clouds, rain, storms and fire smoke layer draws real clouds from the Open-Meteo forecast, rain and snow where they are falling, lightning inside thunderstorms and the glow and smoke of large fires from NASA's Fire Information for Resource Management System (FIRMS), lit by the real Sun. It also has its own **Weather map style**: pick Weather under Map and the Earth turns a muted slate with the clouds, rain, lightning and smoke over it; pick any other style and the weather switches off again (unless you had switched the layer on yourself).
- **Home page rebuilt** around live counts from the US Geological Survey (USGS) and NASA's Earth Observatory Natural Event Tracker (EONET), tied to a globe that shows where they are. The feature card wall became a plain index; the auto-scrolling marquee, the travelling button border, the split-text hero and card tilt are gone, along with the GreenSock Animation Platform (GSAP) files they needed.
- **Motion like a finished product, kept quiet:** on the website the hero settles in line by line while the globe opens behind it, sections rise into place as you scroll, numbers count up, the nav underline slides, buttons lift with a light sweep, index rows grow a coloured edge, a thin bar under the nav shows how far down the page you are, and pages cross-fade into each other. In the app, drawer and notes contents rise in, the search box pops open and messages slide up. Everything moves only position and opacity, plays once and stops.
- **The home page tells a story around one live globe**, after Apple's product pages: the globe stays pinned while five chapters scroll past (earthquakes on the Ring of Fire, fires seen from orbit, storms, volcanoes, then everything at once). Each chapter turns the globe to its place, lights only its own points with slow rings around the biggest, and counts its live number up. The headline rises word by word, the globe leans toward your pointer, a faint orbit wireframe turns behind it as you scroll, section titles fill with ink as they cross the screen, and the main buttons are magnetic. Phones get the globe pinned under the navigation; reduced motion shows everything at once and still.
- **Fewer words, more on click:** the home page keeps one line per item (a number and a label, or a title and a tag) and opens each one for the detail and a button into the globe; the Learn page folds every lesson to its subject, title and key equation; long explanations in the app's sections fold to one line you can click open. The home page's still screenshot is gone; the live globe beside the counts does that job.
- **News headlines with their pictures:** each headline in the News tab shows the image the publisher attached to the story in its own feed, loaded from the publisher's server. A story without one, or whose picture will not load, shows a tile with the publisher's initials so the list stays aligned.
- **Calmer motion elsewhere:** buttons press in when tapped, figures count in only when a number changes, the Live ticker holds still (scroll it sideways), and the pulsing dots and spinning reticle are still. With reduced motion on, nothing travels.
- **Pins stay visible down to the closest zoom.** Zoom onto a ship in the Atlantic, an earthquake or a power plant and its symbol stays on it all the way to about 570 m up; before, symbols right under the camera faded out below about 3 km. Planes are drawn below the camera however close you get, so a plane you zoom onto never vanishes behind you.
- **Landmarks to see everywhere:** a new Landmarks layer under Places, on by default, puts nearly 200 landmarks on every continent on the globe, each drawn as what it is: an ancient site, a temple, church or mosque, a castle or palace, a tower or monument, a bridge or work of engineering, or a natural wonder. The pins stay visible from orbit to street level. Click one for a slowly drifting photo from Wikimedia Commons credited to its author under its licence, the first sentence of its Wikipedia article, its key figures from Wikidata (built, height or elevation, area, visitors a year, United Nations Educational, Scientific and Cultural Organization (UNESCO) World Heritage status) and chips for the landmarks nearby. Nothing is copied into the site; each card asks Wikipedia and Wikidata when it opens.
- **A live view at landmarks:** when a public traffic camera is within 15 km of a landmark, its card shows the camera's latest picture with its distance; click it to open the camera.
- **Fixed: the weather stayed on after leaving the Weather map style** when the page had been reloaded or opened from a link in that style. Picking another style now always takes away the weather the style brought; a weather layer you switched on yourself before picking the style still stays.
- **Every plane in detail, like a flight-tracking app:** click a plane and its flight view now leads with the flight number and airline (BA 117, British Airways) rather than the raw callsign, says what the plane is doing (climbing out of, cruising at flight level 380, on final approach into), and lists the aircraft model with its typical seats, range, length and wingspan, its year of first flight, the country it is registered in (flagging military aircraft) and how many of the airline's planes are in the air now. The scheduled route, with stops, shows the local time at both ends and the weather at the destination. On the globe the route already flown is drawn in gold, the track in coral and the rest of the way dashed and moving to a ringed, labelled destination. Search a flight number (BA117, BAW117) or an airline name to find it in the air, and show only one airline's planes from its flight view or from search. Hovering a plane names the flight, model and route. The tables (5,900 airlines, 2,900 aircraft types, 620,000 scheduled routes, 3,800 airports and the address blocks of every country) come from Virtual Radar Server's public-domain standing data, rebuilt by `tools/build-flightdb.py`, and are kept in the site, so they work without any flight-tracking account.
- **A 3D model of the exact aircraft:** the flight view now opens with a 3D model of that plane's own type rather than a typical one of its class, built to its real length and wingspan with its real engines: two or four under the wings, two on the tail (CRJ900, Gulfstream G650), three on the MD-11 with one in the tail fin, propellers under a high wing on an ATR 72 or a Hercules, a T-tail where it has one, the 747's upper-deck hump and the A380's double deck, winglets where they are fitted, cockpit windows, and the tail in the airline's colours for about 50 airlines. It turns slowly next to a 1.8 m person for scale, and the line under it says what you are looking at (for example "Boeing 777-300ER, drawn to scale: 73.9 m long, 64.8 m wingspan, two jet engines under the wings"). Aircraft names were tidied too (ERJ 145 instead of C-99, CRJ900 instead of CL-600 Challenger 890), and 27 more types have their seats, range and size.
- **Airports in depth:** click an airport and its card counts the places you can fly to nonstop, the countries and the airlines, lists the busiest routes with their distance and airlines, names the main airlines and the longest nonstop flight, and draws every scheduled route out of it on the globe as gold arcs (all in one draw call). London Heathrow, for example: 302 destinations in 101 countries.
- **Ships in detail:** a ship's card now gives its flag (the country its Maritime Mobile Service Identity (MMSI) belongs to), its type in words (cargo ship, tanker, tug, pilot boat, with any dangerous-goods category), its length and width, whether it fits the original Panama Canal locks, only the 2016 ones or neither, a readable destination (NLRTM becomes RTM, Netherlands) and how many other ships under the same flag are on the map. One button shows only cargo ships, tankers, passenger ships or any other kind; hovering a ship names its type and flag.
- **Eclipses you can watch:** Explore → Eclipses lists the next four eclipses of the Sun and of the Moon (faint penumbral ones left out) and the last total one of each, worked out in your browser by Astronomy Engine; times agree with NASA's predictions to about a minute. Press Watch and the atlas switches to the Day/night map, runs the time machine at 10 minutes a second from two hours before the middle to two hours after, and pauses. For an eclipse of the Sun the Moon's real shadow sweeps across the globe: the ground darkens with the share of the Sun hidden, and under the dark centre (totality) the street lights come on. Its centre lands within 20 km of where NASA puts greatest eclipse (2 August 2027: Luxor, Egypt). For an eclipse of the Moon the camera flies out to the Moon, which slides into the Earth's shadow and turns copper red from the sunsets the Earth's air bends into it. Jupiter's moons darken in Jupiter's shadow the same way.
- **Landing sites on the Moon and Mars:** gold pins mark where 17 spacecraft landed on the Moon (Luna 9, the six Apollo landings, Lunokhod 1, the Chang'e landers including both far-side ones, Chandrayaan-3, SLIM, Odysseus and Blue Ghost) and 10 on Mars (Viking to Perseverance and Zhurong). They ride round with the body and hide when it turns away; names appear once it fills the view, and a click turns the site toward you and tells its story: who, when, the crew and what it found. The Landings button in the space bar hides them. Apollo positions from Davies and Colvin (2000); the others from the NASA Space Science Data Coordinated Archive (NSSDCA).
- **The Moon and the planets, where they really are:** behind the globe is now NASA's Tycho map of the real star sky with the Milky Way (it turns with the Earth), and the Sun, the Moon, the eight planets, Pluto and Jupiter's four big moons at their true positions, sizes and distances right now, worked out in your browser by Astronomy Engine. Click a name, the new planet button above the zoom buttons, or Explore → Fly to the Moon, and the camera flies out there. Turn it round, zoom in close, and fly on with the space bar along the top; Orbits draws their paths and Earth flies you back to exactly where you were. Each one is turned the way it really faces us, so the Moon shows its real phase and wobble (libration) and Saturn's rings their real tilt, with Saturn's shadow across them. Its card gives its distance now, how long its light takes to reach us, how bright it is in our sky, the constellation it is in front of, and its key figures from NASA's fact sheets. Maps from Solar System Scope (Creative Commons Attribution 4.0, made from NASA mission imagery) and NASA 3D Resources (public domain); fly close to the Moon, Mars or Mercury and the atlas loads NASA's own full global mosaic from Solar System Treks. Venus can be seen with or without its clouds. Links can open in space (`&sp=saturn`), the time machine moves everything, and the layer is called Moon and planets under Sky and space.
- **Every country in depth:** click a country and its page draws its people as Isotype figures (one figure is always a round number of people, blue for towns and cities, ochre for the countryside), gives its population, area, density and time zones with its rank among all countries, and sets it against the world on income per person, life expectancy, life in towns and cities, internet use, electricity, renewable energy and forest, each with the world marked on the bar, the change since 2000 and a trend line since 1990. The top line gives the official name, region, capital and the time there now, day or night. **Inside it right now** counts what your layers show within its borders (earthquakes this week with the largest, planes in its sky, open natural events, live cameras) and lists its landmarks as buttons; **Borders** lists its neighbours as buttons that fly you there and open their page; languages, money, what its people are called, driving side, phone code, web suffix and United Nations membership fold away underneath. On the globe the country is outlined in thick gold lines (one draw call), its neighbours are traced and its capital is pinned. Live from REST Countries, the World Bank and Wikipedia.
- **Every city in depth:** click a city and its page gives the weather there now (temperature, feels-like, today's range, wind and gusts, humidity, the Ultraviolet (UV) index) and a line for the next 24 hours with the hours rain is likely; a daylight ribbon with sunrise, sunset and now, how much longer or shorter tomorrow is, and its longest and shortest days; its people as Isotype figures with its rank in the world and in its country; the nearest airports with how many places the main one flies to nonstop and its farthest flight; what your layers show within 100 km, with nearby landmarks as buttons; and the exact other side of the Earth with the nearest city and a button to fly there. The top line names its country as a button that opens the country page, and the local time. On the globe a gold circle marks 100 km round it. Weather live from Open-Meteo.
- **Every rocket launch in depth:** click a launch pad and its page counts down live, says how sure the time is and how long the window lasts, gives the time at the pad and yours and whether it flies in daylight, at twilight (when the plume can glow like a jellyfish) or at night, and the weather forecast at the pad for the launch hour with what usually holds a launch (thunderstorms and thick cloud, strong gusts, the jet stream 10 km up). **Flight plan** lists every step from propellant loading to satellite deployment with T− and T+ times, ticked off live during the flight. **Where it goes** gives its target orbit, the heading it leaves on (worked out from the pad latitude and the orbit tilt), the seas and countries under its climb, the free speed Earth's spin gives it and where its booster lands. The crew with their agency, age and days already in space; the rocket drawn to scale beside the Statue of Liberty and the Saturn V with its payload, weight, thrust and every launch it has flown as a square; the booster's serial and flight count; the mission and the pad's own record. On the globe: its climb to orbit, its first orbit, the booster landing spot and a 300 km circle, and during the flight a ring where the rocket should be. From The Space Devs' Launch Library 2 and Open-Meteo.
- **Every satellite and space station in depth:** click one and its page says what it is for, who owns it and when and where it was launched (CelesTrak SATCAT), then ticks live with its speed, height, the country under it and whether it is in sunlight. Its orbit is drawn to scale with its height on a ladder from an airliner to the geostationary ring, how much of each orbit is sunlit and how many sunrises it sees a day, the countries and seas of its next orbit with the minutes until each, the people inside its horizon now, and the orbits and distance flown since launch. The globe shows its footprint, a line to the ground and its next orbit in one draw call.
- **Every storm, volcano and wildfire in depth:** click a natural event and its page says where it is (the country as a button, the nearest city), how long it has been going, the weather there now and the people living near it as Isotype figures. A storm gives its wind and its step on the Saffir-Simpson scale (hurricane, typhoon or cyclone, by ocean), its wind over its life, which way and how fast it is moving and how far it has come, with its track on the globe coloured by strength. A volcano gets its photo and story, the people within 10, 30 and 100 km and which way its ash would drift on the wind 5.5 km up, with rings and an arrow on the globe. A wildfire gives its size against places you know, the fire weather, which way it would spread and the satellite hotspots near it. Icebergs give their size.
- **Every earthquake in depth:** click a quake and its card becomes an event page. It leads with the magnitude, depth, strongest shaking (Modified Mercalli) and how many people said they felt it, the PAGER alert in words (estimated deaths) and the tsunami flag with what it really means. The energy is given in tonnes of TNT and Hiroshima bombs on a magnitude scale from "felt" to Japan 2011, and a cut-away shows the depth through the crust and mantle against Everest and the deepest borehole. **How the fault moved:** the moment tensor drawn as a beachball, named in words (thrust, normal, or left- or right-lateral strike-slip), with the nearest plate boundary. **Shaking:** the ShakeMap contours drawn on the globe in the USGS colours and labelled, the "Did You Feel It?" count, and the nearest cities with their distance, direction and shaking. **The waves:** when the P and S waves reached the nearest big city and London, New York, Tokyo, Sydney, São Paulo or Johannesburg (IASP91 travel times), while both wavefronts sweep across the globe 60 times faster than real in one shader, with the shadow the core casts from 103° to 143°. **Aftershocks:** the foreshocks and aftershocks inside the Gardner and Knopoff window, counted, plotted against time and ringed on the globe, with Båth's law for the largest. **How well it is measured:** reviewed or automatic, stations used, azimuthal gap and position uncertainty. Everything is live from the USGS ComCat detail feed and event query; nothing is copied into the site.
- **Drawn interface icons:** the buttons that used text characters as pictures (close, back, play and pause, rewind and fast forward, zoom in and out, auto-rotate, save a picture, the layers menu and the folding arrows) now use one set of line icons drawn on the same 24-point grid, so they line up, keep their weight in both themes and every font, and say what they do to screen readers.
- **Easier to hit:** every button, chip and switch in the app is at least 24 pixels in each direction, and on touch screens the small ones (layer chips, Learn, the folding arrows, map controls, the space bar and the plane view modes) reach 44 pixels with an invisible margin, as the Web Content Accessibility Guidelines (WCAG) 2.2 and Apple's Human Interface Guidelines ask. The home page's chapter dots grew to 24-pixel targets with the same small dot.
- **A plainer home page:** the small capitals line above the headline moved under the buttons as a quiet note (version, free, no account, no server), and the chapter numbers 01 to 05 are gone; the chapter titles carry the story. Small capital labels in landmark cards became ordinary sentence case.
- **A cinematic Earth, lit by the real Sun:** mountains are shaded from the Sun's direction (strongest near sunset, where shadows are long), daylight falls off toward the night side, the oceans glint where the Sun reflects toward you, the air glows blue along the day side's edge and red-orange along the line of sunset and almost vanishes on the night side, and city lights burn warm only where it is dark. All of it comes from real data: NASA's day and night imagery, elevation and the water mask.
- **Planes leave trails:** every plane in the air draws a short trail that fades out behind it, longer for faster planes, so the flow of traffic over the oceans and between cities shows at a glance. The trails glide with the planes on the graphics card and all of them are drawn together in one go, so 20,000 planes cost no more than one. Switch them off under Live flights → Trails.
- **Ships leave wakes:** every ship under way trails the V of a real wake, two arms opening at 19.5° either side of its course (the angle Lord Kelvin found in 1887, the same for every ship at every speed) with ripples running back from the stern and churned water behind it. Faster ships leave longer wakes; moored and anchored ships leave none. All wakes are drawn together in one go on the graphics card.
- **Storm tracks flow:** a storm, iceberg or other moving natural event draws its track with dashes flowing from its first sighting toward its latest position, which pulses slowly, so you can see where it is heading.
- **Just in:** when a strong earthquake (magnitude 4.5 or more), a red disaster alert, an emergency squawk or a rocket launch going live appears while the atlas is open, it jumps to the front of the Live strip with a Just in mark for 15 minutes, a light sweeps across it once, and a shockwave rolls out over the globe from where it happened. What was already there when the page opened, or when you switched a layer on, is not marked.
- **Fewer words from orbit:** from far away the cards on the globe carry only the name; the kind and the place come back as you zoom in, and in the tip when you point at a symbol.
- **Every card says less and shows more:** figures appear as tiles (the number large, its label small), the zoom, link and share buttons sit in one row, long text folds to three lines, and the weather, position and layer notes wait under More.
- **Accessibility:** consistent focus rings, sentence-case headings in the right order, and colours checked for contrast in both themes. The phone navigation on the website now scrolls instead of disappearing.

---

## 📰 v2.12: a News tab with world headlines and free live news channels

- **News in the rail** (between Tools and Intel), modelled on World Monitor's news feeds and live news panel.
- **Headlines:** the latest stories from 16 publishers' own RSS and Atom feeds: BBC News (world and six regions), The Guardian, Deutsche Welle (DW), France 24, NPR (National Public Radio), CBC News (Canadian Broadcasting Corporation), MercoPress, Al Jazeera, Africanews, The Hindu, CNA (Channel NewsAsia), The Japan Times, The Kyiv Independent, ABC News (Australian Broadcasting Corporation), RNZ (Radio New Zealand) and UN News. Filter by region or word; each story opens on the publisher's site. Only the title, time and link are kept.
- **Live TV:** 22 news channels from broadcasters' official free streams: their YouTube live stream through the embedded player, or their own HLS stream where browsers may play it (Al Jazeera, DW, NHK World-Japan, TRT World, CGTN, Arirang, CBS News, tagesschau24 and RTVE's Canal 24 Horas). Sound starts muted, one channel plays at a time and playback stops when you leave the tab. No relays, re-streams or sanctioned channels.
- **Ownership labels** on every headline and channel: public, state-controlled or state-funded, commercial or intergovernmental.
- **`news.yml`** reads the feeds and checks the channels every 30 minutes and writes the `news-data` branch; a branch push checks every source live and publishes nothing. Each publisher and channel is credited in `sources.js` and the APA references.

---

## 🌐 v2.11: cameras worldwide, the World Monitor baseline, property and industry

- **Traffic cameras from 22 more agencies:** Arizona, Florida, Georgia, North Carolina, Louisiana, Indiana, Michigan, Washington, Nevada, Utah, Oregon and Houston in the United States; Edmonton, Ottawa and Toronto in Canada; Singapore; Japan's river cameras; Italy's motorways, Sweden, Poland and city cameras in the Balkans and Switzerland. Ontario and Alberta no longer need a key. The last live check collected 34,537 traffic cameras.
- **900 public webcams in 74 countries from [Osiris](https://github.com/simplifaisoul/osiris)'s list**, including Japan, South Korea, Southeast Asia, Africa, Latin America and the two public mainland China webcams it lists. Mainland China publishes no open traffic camera feeds; Hong Kong and Taiwan are covered by their transport departments. Cameras whose publishers block embedding are page links only.
- **The rest of World Monitor's map datasets as layers:** military bases (all operators), gamma irradiators, technology headquarters, cloud regions, AI labs, startup ecosystems, financial centres, mining sites, commodity hubs and Gulf investments.
- **Markers that share a spot:** close up they fan out round it, each with its own symbol; further out a click on the "+N" badge or the spot lists every one. Satellites and other things in space are never spread or listed, and still show at their own height.
- **Economy, property and industry** (new group): house prices by area (U.S. Federal Housing Finance Agency (FHFA), UK House Price Index, Eurostat, Organisation for Economic Co-operation and Development (OECD)), U.S. county home values and rents (American Community Survey (ACS)), homes sold in England and Wales by postcode district (HM Land Registry Price Paid Data, no addresses kept), what each country exports (CEPII BACI), heavy industry with emissions (Climate TRACE) and factories mapped in OpenStreetMap. The monthly `economy.yml` job writes the `economy-data` branch.
- **Checks before merging:** `camera-check.yml` and `economy.yml` try every source live on a branch push and publish nothing; the live-data status now says whether OpenSky Network keys are missing or their login failed.

---

## 🚀 v2.10: the Global Intelligence Atlas (GIA) repository launch

- **A new README** with a feature gallery, a web app versus desktop app comparison, a progress tracker, architecture diagrams and the references; the version notes moved here.
- **Faster in the browser:** the page asks for the globe engine and the first modules in parallel (`modulepreload`), and on repeat visits the service worker answers the 1.4 MB engine, the Earth textures and images from its cache at once, refreshing them in the background.
- **Same app on the web and the desktop:** both run the same `site/` folder; the desktop release now says so and links the web app.
- **Real screenshots from the live site:** the manual **Refresh README screenshots** workflow retakes the README pictures and the spinning-globe GIF from GitHub Pages.

---

## 🗺️ v2.9: open data in place of World Monitor's lists

- **Open data for infrastructure:** Ports (every large, medium and small harbour in the U.S. National Geospatial-Intelligence Agency (NGA) World Port Index, with depths), Nuclear sites, Spaceports, Financial centres and Critical minerals (Wikidata), Undersea cables (TeleGeography's Submarine Cable Map) and Chokepoints (the U.S. Energy Information Administration (EIA) list) can draw independently sourced open data. The monthly **Open data** workflow (`tools/fetch-open-data.mjs`) writes it to the `open-data` branch.
- **About → Datasets:** open data where available (the default), open data only, or World Monitor's curated lists as before; `"datasets"` in `config.json` or `?datasets=` sets it. Pipelines, trade routes, AI data centres, conflict zones and watch regions still use World Monitor's lists. World Monitor and Elie Habib stay credited everywhere.

---

## 💧 v2.8: pesticides measured in rivers, lakes and wells

- **Pesticides in rivers and wells:** sample results from the Water Quality Portal (U.S. Geological Survey, U.S. Environmental Protection Agency (EPA), states and tribes) for 15 pesticides, including atrazine, simazine, metolachlor, glyphosate, 2,4-D, chlorpyrifos and imidacloprid, over the last three years. Pick one pesticide, wells, rivers or lakes, and detections only. Red sites were above an EPA drinking-water limit (maximum contaminant level); each site's card lists every pesticide with its highest value, how often it was found, the last sample date and a link to the raw results.

---

## 🏭 v2.7: pollution burden by neighbourhood and environmental violations

- **Pollution burden, California tracts:** CalEnviroScreen 4.0 from the Office of Environmental Health Hazard Assessment for every census tract. Pick the overall score or one indicator (pesticide use nearby, fine particles, diesel, drinking water, lead, traffic, cleanup sites, asthma, poverty and more) and see each neighbourhood's percentile; the card lists them all.
- **Environmental violations:** facilities the EPA or a state found in violation of a permit, took formal action against or fined, from ECHO (Enforcement and Compliance History Online), with inspections, penalties and a link to the EPA's report.

---

## ☁ v2.6: chemicals and environment, down to the square mile

- **Pesticide use, California:** every farm pesticide application reported to the California Department of Pesticide Regulation (Pesticide Use Reporting), added up for each one-mile survey section. Pick one chemical, tick **Aerial applications only** to see crop dusting, and read the month-by-month bars. A section's card lists its pounds, aerial share, main chemicals, crop, county and survey section.
- **Pesticide estimates, U.S. counties:** the U.S. Geological Survey's estimate of each pesticide used on farms in every county of the lower 48 states.
- **Toxic chemical releases:** every facility in the EPA Toxics Release Inventory, with its top chemicals and how much were known or suspected carcinogens.
- A monthly workflow (`regional.yml` + `tools/fetch-regional.mjs`) downloads the yearly files and boils them down onto a `regional-data` branch. Run it once after pushing.

---

## 🧩 v2.5: layers that describe themselves, editions and plug-ins

- **Layer manifest** (About → Layer manifest): every layer with its data sources, their licences, how often it refreshes and what it can do; download it as JSON.
- **Editions** from one codebase: `?edition=classroom` for schools (no surveillance cameras, plate readers, crime, conflict, news or Intel) and `?edition=lite` for slow devices. Site owners set `"edition"` in `site/app/config.json`.
- **Plug-in layers:** drop a module into `site/app/plugins/` and add `?plugins=name` (or `"plugins"` in `config.json`). Each plug-in is checked before it is added. Try `?plugins=daylength` for hours of daylight today at every latitude; the guide is [`site/app/plugins/README.md`](site/app/plugins/README.md).

---

## ⏪ v2.4: replay the last two weeks

- **Replay the last days** (Layers → Live): every aircraft (coloured by height), every ship and the disaster alerts in force, saved once an hour for 14 days, plus the magnitude 4+ earthquakes of the 24 hours before each hour from the USGS catalogue. Drag the slider under the layer, press Play or step an hour at a time; day and night follow the replayed hour, and turning the layer off returns to now.
- A new hourly workflow (`history.yml` + `tools/build-history.mjs`) keeps the frames on an orphan `history` branch, about 200 KB an hour, force-pushed as one commit so it never grows past 14 days.
- **20 reference projects** for visuals, presentation, frameworks and modelling theory are credited in About, on the credits page and in [`docs/REFERENCES.md`](docs/REFERENCES.md) (APA 7th edition). Atlas copies no code from them, and every licence is compatible with AGPL-3.0-only.

| # | Project | Licence | What Atlas takes from it |
|---|---|---|---|
| 1 | [CesiumJS (Cesium GS)](https://github.com/CesiumGS/cesium) | Apache-2.0 | Reference for virtual-globe design: terrain under a globe, time-dynamic scenes driven by one clock, and the timeline widget that inspired the Replay slider. |
| 2 | [deck.gl (vis.gl, OpenJS Foundation)](https://github.com/visgl/deck.gl) | MIT | Reference for batching very large point and trip layers on the graphics card in a few draw calls, as Atlas does for aircraft and ships. |
| 3 | [kepler.gl](https://github.com/keplergl/kepler.gl) | MIT | Reference for time-filtered playback of geospatial data with a play button and a time slider (the Replay layer). |
| 4 | [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | BSD-3-Clause | Reference for vector tiles, label placement and globe projection in an open map renderer. |
| 5 | [3DTilesRendererJS (NASA Jet Propulsion Laboratory, NASA-AMMOS)](https://github.com/NASA-AMMOS/3DTilesRendererJS) | Apache-2.0 | Reference for streaming 3D terrain and buildings into three.js by level of detail, for the street-level and 3D surroundings views. |
| 6 | [Apache ECharts](https://github.com/apache/echarts) | Apache-2.0 | Reference for clear, animated dashboard charts (feed health and counts). |
| 7 | [D3 (Data-Driven Documents)](https://github.com/d3/d3) | ISC | Reference for map projections, scales and colour ramps (Bostock et al., 2011). |
| 8 | [Observable Plot](https://github.com/observablehq/plot) | ISC | Reference for the grammar of graphics: small, honest charts with labelled axes for Learn cards. |
| 9 | [OpenLayers](https://github.com/openlayers/openlayers) | BSD-2-Clause | Reference for handling many tile sources and coordinate reference systems side by side. |
| 10 | [reveal.js (Hakim El Hattab)](https://github.com/hakimel/reveal.js) | MIT | Reference for presentation flow: step-by-step guided tours with keyboard control. |
| 11 | [H3: hexagonal hierarchical geospatial index (Uber)](https://github.com/uber/h3) | Apache-2.0 | Reference for equal-area hexagonal binning to summarise dense points such as fires and aircraft. |
| 12 | [Turf.js](https://github.com/Turfjs/turf) | MIT | Reference for geodesic measures (distance, bearing, point in polygon) used in watch areas and flight paths. |
| 13 | [Supercluster (Mapbox)](https://github.com/mapbox/supercluster) | ISC | Reference for fast hierarchical point clustering by zoom level (marker decluttering). |
| 14 | [PROJ (OSGeo)](https://github.com/OSGeo/PROJ) | MIT | Reference for coordinate transformations, such as the local east-north frame used to place terrain and buildings. |
| 15 | [FilterPy (Roger Labbe)](https://github.com/rlabbe/filterpy) | MIT | Modelling theory: Kalman filtering, the principled form of the dead-reckoning that glides aircraft between position reports (Kalman, 1960). |
| 16 | [traffic (Xavier Olive)](https://github.com/xoolive/traffic) | MIT | Modelling theory: aircraft trajectory processing and analysis from ADS-B data (Olive, 2019). |
| 17 | [MovingPandas (Anita Graser)](https://github.com/movingpandas/movingpandas) | BSD-3-Clause | Modelling theory: movement data as trajectories over time, the model behind the hourly Replay frames (Graser, 2019). |
| 18 | [Skyfield (Brandon Rhodes)](https://github.com/skyfielders/python-skyfield) | MIT | Modelling theory: accurate positions of the Sun, Moon and satellites, used to check the app’s own formulas. |
| 19 | [OSINT Framework (Justin Nordine)](https://github.com/lockfale/OSINT-Framework) | MIT | Reference for organising open-source intelligence tools as a browsable tree (the Intel directory). |
| 20 | [NetworkX](https://github.com/networkx/networkx) | BSD-3-Clause | Modelling theory: graph and network analysis for cables, pipelines, power and trade routes (Hagberg et al., 2008). |

---

## 🏔 v2.3: real terrain and buildings at street level

- **Street level** (flight panel): stand in the real landscape below a plane, at the spot where it is 30° above the horizon. Hills come from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), buildings from OpenStreetMap through the Overpass API, raised to their mapped height or number of floors. The plane's height is measured from the real ground there.
- **3D surroundings** (camera cards): the hills and buildings around any camera, with a pin where it stands. Drag to turn, scroll to zoom.
- Built in local metres around one point and merged into one mesh for the ground and one for all buildings, so a whole town costs two draw calls. No key needed.

---

## ⚓ v2.2: ships worldwide

**Live ships** now covers the world. Ships broadcast the Automatic Identification System (AIS); AISStream relays what its receivers hear, but needs a free key and does not allow web pages to connect. So:

- **Website:** add the repository secret `AISSTREAM_KEY` (free at [aisstream.io](https://aisstream.io)). The live-data job listens for a minute every few minutes and publishes every vessel heard in the last 30 minutes.
- **Desktop app:** paste your own key under Live ships in Layers for ships in view, straight from AISStream.
- **Proxy (optional):** `npx wrangler secret put AISSTREAM_KEY` turns on `/ais`, ships in view for website visitors.
- **No key:** the layer shows the Baltic Sea from Fintraffic, as before.

---

## 🔥 v2.1: fires, radar, alerts and a health check

| | |
|---|---|
| **Fire hotspots** | Every active fire NASA’s VIIRS (Visible Infrared Imaging Radiometer Suite) instrument detected in the last 24 hours, from NASA FIRMS (Fire Information for Resource Management System), coloured by fire radiative power. The live-data job saves a copy every 30 minutes; the desktop app reads NASA’s file directly. Optional secret `FIRMS_MAP_KEY` (free) switches the job to the FIRMS area API. |
| **Weather radar** | RainViewer’s global radar mosaic for the past two hours in 10-minute frames, wrapped on a transparent shell, with a time slider and Play button under the layer in Layers. RainViewer’s free tier allows 100 tile requests a minute, so frames are built from a few large tiles and requests are rate-limited. |
| **Watch areas** | Tools → Watch areas: draw a circle, choose earthquakes above a magnitude, GDACS (Global Disaster Alert and Coordination System) alerts, emergency squawks, fire hotspots or a news surge, and get browser or desktop notifications. Stored only in the browser (localStorage). |
| **Data health** | Tools → Data health (also in About): every source’s status, last update, item count and error, from the live-data `status.json`, the aircraft table, the camera collector and this session’s requests. A weekly workflow ([`health.yml`](.github/workflows/health.yml), [`tools/probe-sources.mjs`](tools/probe-sources.mjs)) probes every source and opens a GitHub issue labelled `data-health` when one breaks. |
| **Aircraft types** | A weekly workflow ([`aircraft-db.yml`](.github/workflows/aircraft-db.yml)) turns the OpenSky Network aircraft database into 256 small files on the orphan branch `aircraft-db`. The live-data job fills in each aircraft’s ICAO (International Civil Aviation Organization) type code from it, and the app looks up planes it receives live, so shapes, the flights board and search by type are accurate. |
| **Cameras** | Checked the eight v1.12 sources against the live services: Québec (Web Mercator coordinates, images found on each camera’s Québec 511 page), New Zealand (nested names, relative image paths), DriveBC (relative image paths) and Iceland (field names) are fixed; Spain and New South Wales already matched; Germany’s Autobahn webcam lists are currently empty at the source. 511 Ontario and 511 Alberta now need free developer keys (`ONTARIO_511_KEY`, `ALBERTA_511_KEY`). |

---

## 🕵 Intelligence toolkit (adapted from Osiris)

Tools now has an **Intelligence toolkit**: open-source intelligence (OSINT) lookups anyone can run, each with a short “How this works” lesson. Type anything into one box and it picks the tool.

- **Domain lookup:** Domain Name System (DNS) records, registration through the Registration Data Access Protocol (RDAP), and Certificate Transparency (CT) certificates with the subdomains they reveal.
- **Address or network:** who runs an internet address or autonomous system (AS) number, its Border Gateway Protocol (BGP) announcements, and an approximate place you can fly to on the globe.
- **Software flaw:** a Common Vulnerabilities and Exposures (CVE) record with its Common Vulnerability Scoring System (CVSS) score, Exploit Prediction Scoring System (EPSS) chance, and whether the Cybersecurity and Infrastructure Security Agency (CISA) lists it as exploited.
- **Sanctions search:** the U.S. Treasury Office of Foreign Assets Control (OFAC) Specially Designated Nationals (SDN) list, refreshed daily by `.github/workflows/intel.yml`.
- **Crypto wallet:** Bitcoin and Ethereum balances and history, checked against sanctioned addresses.
- **Conflict monitor:** Osiris’s active conflict zones ranked by live GDELT conflict reports from the last 24 hours.

It is adapted from [Osiris](https://github.com/simplifaisoul/osiris) by simplifaisoul (MIT licence). Osiris runs these lookups on a server; here they go straight from the browser or desktop app to public registries, so the site stays static. Osiris’s port scanner and its searches for private people (usernames, phone numbers, leaked passwords) are deliberately not included.

---

## 🗂 Intel: declassified documents and investigation tools

A new **Intel** section on the left rail brings open-source intelligence (OSINT) to the globe, all running in the browser:

- **Declassified documents:** 52 records that governments once kept secret and have since released officially (Zimmermann Telegram, Venona, the Pentagon Papers, the Stasi files, the Mitrokhin Archive, the Chile and Argentina declassification projects and more), pinned where they happened, on a timeline you can filter by year and topic. Each card links to the archive that holds the original. A directory lists 18 archives in the United States, United Kingdom, Germany, Australia, Canada, India, Japan and Brazil, and a live search finds released documents on the Internet Archive.
- **Redaction inspector:** open a PDF and see whether its black boxes really removed the words, or whether the text is still in the file underneath. It also lists redactions marked but never applied, metadata, and earlier saved versions, and can save a picture-only copy that is safe to share. It reports only what is in the file and never guesses at removed text. A fictional training sample is included.
- **Photo location:** reads the Exchangeable Image File Format (EXIF) data of a photo (camera, time, Global Positioning System (GPS) position) and flies there.
- **Shadow clock:** from an object and its shadow, finds the times of day at a place, or draws on the globe every place the photo could have been taken at a known time.
- **Web archive lookup:** first, latest and nearest saved copies of a web page from the Wayback Machine.

---

## 🧱 v2.0: its own project

Global Intelligence Atlas is no longer a fork. The globe, website, desktop app, data jobs and documentation now live in this repository on their own, without World Monitor’s server code or CI. What remains from World Monitor is credited and kept under the same licence:

| | |
|---|---|
| **What still comes from World Monitor** | The curated static datasets in `site/app/data/worldmonitor-static.json` (undersea cables, pipelines, ports, trade routes, chokepoints, AI data centres, spaceports, nuclear sites, economic centres, critical minerals, conflict zones, hotspots), the country outlines, the original layer catalogue and 3D-globe concept. [`tools/extract-upstream-data.mjs`](tools/extract-upstream-data.mjs) rebuilds that file from any World Monitor checkout. |
| **Licence** | Because those datasets and ideas are AGPL-3.0-only, so is this project. See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md). |
| **References** | Every library, data source and paper is listed in APA 7th edition style in [`docs/REFERENCES.md`](docs/REFERENCES.md), starting with World Monitor itself. |
| **Continuing the work** | [`HANDOFF.md`](HANDOFF.md) is a briefing for the next developer or AI agent: the architecture, how data flows, how to test, what is unfinished and a prioritised feature list. |

The release history below keeps the Terra Atlas version notes, since that is how the features arrived.

---

## ✈ History — Terra Atlas v1.12: 3D planes, a view from the ground, and a sharper map

<img src="site/docs-media/app-planes3d.jpg" alt="Global Intelligence Atlas v1.12: an airliner as a 3D model next to a person for scale, the same plane seen from the ground at its real height beside the Moon, and through binoculars" />

| | |
|---|---|
| **Planes by type** | Every aircraft is sorted into one of eight classes (wide-body, narrow-body, regional jet, turboprop, business jet, light aircraft, helicopter, fast jet) from its ICAO (International Civil Aviation Organization) type code, its ADS-B (Automatic Dependent Surveillance–Broadcast) emitter category or, when neither is known, its speed and height. Zoomed out, each class is a flat silhouette; below about 760 km the planes become low-poly 3D models (`planes3d.js`, about 300 triangles each, one instanced draw call per class), and close to the ground they are drawn at their real size. The live-data snapshot now records the emitter category (`?extended=1` on OpenSky). |
| **From the ground** | The flight panel has a small 3D viewer (`planeview.js`): **Close up** turns the model next to a 1.8 m person; **From the ground** puts you below, looking up at 60° to the plane's real height, with the Moon at its true size beside it; **Binoculars 10×** magnifies the same patch of sky. The caption works out the angle it spans (an A320 at 35,000 ft is about a third of the Moon's width). |
| **News that always loads** | GDELT (Global Database of Events, Language, and Tone) often refuses browsers or goes down. The live-data job now saves each news topic every 20 minutes, and when the GEO 2.0 API itself is down it builds the same map from GDELT's 15-minute event export. The site falls back to that copy automatically. |
| **Easier zooming** | The mouse wheel and trackpad pinch zoom **towards the cursor**, smoothly, from orbit to street level in about 30 notches (the old wheel needed about 60). Every card for something on the ground has **Zoom to street level** and **Show the area**; double-click dives in faster; the closest zoom is now about 570 m up. |
| **No grey haze** | Sharp satellite imagery now switches in from about 4,800 km up instead of 760 km, so the stretched 4K globe picture (a blue-grey blur at mid zoom) is gone. Pulsing rings for news and earthquakes had stopped shrinking as you zoomed in and washed over whole regions; they now keep their size on screen. Night shading follows you down to the ground instead of vanishing below 5 km. |
| **More cameras** | New daily sources: Autobahn GmbH (Germany), DGT (Spain), Vegagerðin (Iceland), the Freeway Bureau (Taiwan, live motion-JPEG streams), NZ Transport Agency (New Zealand), Live Traffic NSW (Australia), DriveBC (British Columbia) and Québec 511. Each source is optional: a failing one keeps its previous list. Mainland China's road agencies publish no open camera feeds, so Hong Kong and Taiwan cover the region. |

---

## 🧭 History — Terra Atlas v1.11: a layout where nothing overlaps

<img src="site/docs-media/app-layout.jpg" alt="Global Intelligence Atlas v1.11: section rail and Live dashboard on the left, the globe in the middle, details of a wildfire on the right, status bar along the bottom" />

| | |
|---|---|
| **Fixed regions** | The window is now a fixed layout: a top bar (search, live count, flights count and snapshot age, Find anything), a **section rail** on the left, one section drawer, the globe, a **Details** drawer on the right and a one-line status bar. The globe is resized to the space between the drawers, so panels never cover each other, the zoom buttons or the time machine. An automated check of every chrome element at 1920, 1440, 1280, 1100, 900 and 390 px wide, with details, the time machine, a toast and the Map section open, finds no overlaps. |
| **Sections** | **Layers** (a filter box, an "On the map" strip where × hides a layer, groups that fold away, and options shown only for layers that are on) · **Map** (base map, sensor look, street-level detail, frame rate) · **Live** (an at-a-glance board, then the feed) · **Explore** (start-here cards, tours, quiz, lessons) · **Tools** (measure, trace, sky, area scan, flights board, ISS ride, flight finder, camera wall, time machine, replay, share, save, picture, spin) · **Saved** · **About**. |
| **At a glance** | Earthquakes in the last 24 hours (and the strongest), aircraft tracked, where the ISS is right now, a countdown to the next launch, red and orange disaster alerts, the Moon's phase, the Sun's height at the view centre and places in the news. Each tile opens the matching view. |
| **Easier to move around** | The Details drawer has a **Back** button. Esc closes the details first, then the section. `?` opens the keyboard list. On windows narrower than 1,280 px only one drawer is open at a time, and on phones the rail becomes a tab bar and the drawers become sheets. |
| **Faster** | Undersea cables and pipelines are drawn as one batch of GPU-widened lines (`fatlines.js`) instead of 90 separate thick-line objects, and earthquake pulses are one GPU-animated object (`pulses.js`) instead of dozens of lines rebuilt every frame. Draw calls with the default layers fell from 157 to 36. The drawing resolution also adapts to a pixel budget (about 4 million pixels on High), so big and high-DPI screens no longer render far more pixels than they need. Long tasks in the zoom-and-drag test fell to one (74 ms). |

---

## 🌌 History — Terra Atlas v1.10: smooth and steady, plus the sky above you

| | |
|---|---|
| **Fixed: blank flashes** | The idle renderer (v1.7) skipped drawing when the globe was still, but globe.gl's render pass cleared the screen first. On normal 60 fps screens that gave blank or black flicker. The whole render pass is now skipped, so the last frame simply stays on screen. |
| **Fixed: map stopped updating with real data** | Merging layers used `push(...array)`, which overflows JavaScript's call stack past ~100,000 items. The full plate-reader and camera sets hit that, so the map silently stopped refreshing. |
| **Fixed: stutter** | The hovered country was re-triangulated as a filled polygon on every change (and filled the whole screen up close); it is now a cached outline, and nothing hover-related runs while you drag. Plate-reader data is reused between camera moves, and the click index is cached per layer with numeric keys. Long tasks during a zoom-and-drag test with real data fell from 25 (2.2 s, worst 213 ms) to 4 (0.3 s, worst 104 ms). |
| **Steadier markers and names** | City names are placed so they never overlap each other or a symbol. Markers that were showing keep a head start, so they stop reshuffling every time the camera pauses, and labels fade out at the planet's edge instead of piling up there. Fewer name cards are open at once. |
| **Planes glide on the GPU** | Each plane carries its velocity into the vertex shader, so motion is perfectly smooth at any frame rate with no CPU cost (positions are re-based every 5 s). Moving 10,000 planes on the CPU now takes 3 ms instead of 18. Heights are exaggerated less from far away, so planes no longer make a fuzzy halo around the planet. Hover a plane for its callsign, height and speed. |
| **Sky above here** | Click any spot on the ground, then **Sky above here**, for a live polar chart of the Sun, the Moon, satellites and the planes in that sky, with heights and compass directions, redrawn every 2 seconds (`site/app/js/sky.js`). |
| **Fresher flights** | GitHub often delays or drops 10-minute schedules (the snapshot was found an hour old). Each workflow run now stays alive about 50 minutes and publishes every 4 minutes, and runs queue back to back. Browsers now cache the 250 KB (gzipped) snapshot properly instead of re-downloading it every minute. |
| **Smaller windows** | The side panels now make room when the bottom bar wraps onto two rows, and the top bar drops the Lessons and Home links on narrower screens. |

---

## 🛫 History — Terra Atlas v1.9: gliding planes, airport boards, flight search and shareable links

| | |
|---|---|
| **Planes glide** | Between data updates every airborne plane keeps moving along its heading at its ground speed, redrawn twice a second (once a second on the Fast setting). Planes no longer jump every few seconds, and a followed flight stays centred. |
| **Airport arrivals and departures** | Click any airport to see what is arriving (with a landing estimate), departing and on the ground right now. It is worked out from each nearby plane’s heading, height and climb rate relative to the runway. Click a flight to open its seatback view. |
| **Find any flight** | In the command palette (<kbd>Ctrl</kbd>+<kbd>K</kbd>), type a callsign (`BAW12`), an airline prefix (`UAL` lists every United flight in the air), a registration (`N123AB`) or a type (`A388`). |
| **Shareable links** | Every card has a **Copy a link to this** button. The link reopens the same camera, base map and layers with that earthquake, launch, ship, airport or flight already selected. |
| **Live data confirmed** | The `live-data` snapshot now uses an OpenSky API login and carries about 9,600 aircraft worldwide every 10 minutes, plus launches, disaster alerts and orbits. |

---

## 🔥 History — Terra Atlas v1.8: every marker is the shape of what it is

<img src="site/docs-media/symbols-sheet.jpg" alt="Sheet of all 58 Global Intelligence Atlas map symbols: flame, seismogram, volcano, hurricane, flood, ships, tanker, ferry, sailboat, CCTV camera, plate reader, rocket, power-plant types and more" />

| | |
|---|---|
| **Symbols instead of bubbles** | Markers used to be identical teardrop pins with a small icon inside. Now each marker *is* its symbol, with no bubble around it: a flame for a wildfire, a seismogram for an earthquake, a hurricane spiral for a tropical storm, a cargo ship, tanker, ferry, sailing boat, fishing boat or tug for each AIS ship type, a pump jack, wind turbine, dam, solar panel, reactor trefoil or smokestack for each power-plant fuel, a car, house, bag, pill, spray can or siren for each kind of crime report, a CCTV camera, a plate reader, a rocket, a satellite for the ISS, and the Sun and Moon where they are overhead. 58 symbols in total, drawn as vector paths (`site/app/js/icons.js`) in the layer's colour with a dark halo, so they read on satellite imagery and on dark oceans alike. |
| **Size means something** | Bigger earthquakes, bigger power stations and busier internet buildings get bigger symbols (from 24 to 38 px). The one you clicked grows and gets a white halo. |
| **A key for every layer, and filters** | Each layer lists the kinds currently on the map (in the layer list and in Learn). Click a kind to hide or show it, for example only wildfires, or no thefts. |
| **Everywhere, at every zoom** | Symbols now show from the whole-globe view, where the most important items are shown first, down to street level. They also appear next to layer names, in hover cards, in field notes and in the Live feed and ticker. Click a “+N” badge to zoom into a cluster. |

<table>
<tr>
<td width="50%"><img src="site/docs-media/app-symbols-power.jpg" alt="European power plants drawn as nuclear trefoils, wind turbines, dams, gas flames, pump jacks and solar panels" /><br/><b>Power plants by fuel</b>, sized by capacity.</td>
<td width="50%"><img src="site/docs-media/app-symbols-quakes.jpg" alt="Earthquakes around Japan drawn as seismogram symbols with name cards" /><br/><b>Earthquakes</b> as seismograms, sized by magnitude and coloured by depth.</td>
</tr>
<tr>
<td><img src="site/docs-media/app-symbols-ships.jpg" alt="Ships in the Gulf of Finland drawn as cargo ships, tankers, ferries, sailing boats, fishing boats and tugs" /><br/><b>Ships by type</b> from their AIS type code (test data).</td>
<td><img src="site/docs-media/app-symbols-legend.jpg" alt="The Natural events Learn card with its key of symbols" /><br/><b>Every layer has a key.</b> Click a symbol to filter.</td>
</tr>
</table>

---

## ✈ History — Terra Atlas v1.7 — live flights everywhere, a smoother globe, and the Moon

| | |
|---|---|
| **Live flights that actually load** | Flight trackers (OpenSky, airplanes.live, adsb.lol, adsb.fi) don’t send the Cross-Origin Resource Sharing (CORS) headers that browsers require, so a web page can’t read them and in v1.6 planes often never appeared. Now there are three routes. **(1) Website:** a GitHub Actions job (`.github/workflows/live.yml` + `tools/fetch-live.mjs`) fetches every aircraft worldwide every ~10 minutes and force-pushes it as one commit to an orphan `live-data` branch, which `raw.githubusercontent.com` serves with CORS headers. Your browser then moves each plane forward along its heading at its ground speed until the next snapshot (dead reckoning). **(2) Desktop app:** a native Rust command (`fetch_text`, allowlisted hosts only) reads OpenSky every 90 s and the regional exchanges every few seconds, fully live. **(3) Optional:** a 60-line Cloudflare Worker in `proxy/` gives the website real-time flights as well. |
| **Every layer says where its data came from** | Under each layer, in plain words: “4,000 aircraft from the live-data snapshot (7 min old, positions projected forward)”, or exactly what to do when a source is down. Launches, disaster alerts and satellite orbits now fall back to the same snapshot when their live source is blocked or rate-limited. |
| **Flights board** | How many aircraft are up and on the ground, height bands, the fastest (usually riding a jet stream), the highest, and any emergency squawks; click one for its seatback view. |
| **Ride along with the ISS** | The camera follows the space station, showing which country or ocean it is over, its height and speed, and whether it is day or night below. Zoom freely while riding; grab the globe to stop. |
| **Moon and tides** | Where the Moon is straight overhead right now, its phase and distance, the next new, quarter and full moons, the moonrise/moonset line, and the two tidal bulges (low-precision Astronomical Almanac formulas, about 0.3° accurate). |
| **Command palette (Ctrl+K / ⌘K)** | Type to find any of 45 layers, presets, tours, base maps, looks, 2,500 cities, actions, and your own **saved views** (camera + base map + layers, kept in your browser). |
| **Smoother and lighter** | An idle render governor draws at full speed while you interact, 30 fps when only something is animating, and 5 fps when the picture is still, so the GPU and fans rest and the main thread is free for data. Shader error checks no longer block start-up (13.5 s → 5.6 s of start-up long tasks on a software renderer), the drawing buffer is no longer preserved every frame, and the desktop app asks WebView2 for GPU rasterisation. |

<table>
<tr>
<td width="50%"><img src="site/docs-media/app-ride.jpg" alt="Riding with the ISS over the Great Lakes with thousands of aircraft below" /><br/><b>Ride along with the ISS</b>, with live flights underneath.</td>
<td width="50%"><img src="site/docs-media/app-moon.jpg" alt="The Moon and tides layer with the phase card and the moonrise line" /><br/><b>Moon and tides</b> — phase, distance and the next full moon.</td>
</tr>
<tr>
<td><img src="site/docs-media/app-palette.jpg" alt="The command palette searching for moon" /><br/><b>Command palette</b> — Ctrl+K from anywhere.</td>
<td><img src="site/docs-media/app-flights-board.jpg" alt="The flights board with height bands and the fastest aircraft" /><br/><b>Flights board</b> (screenshot uses test data).</td>
</tr>
</table>

```mermaid
flowchart LR
  subgraph GH[GitHub Actions, every ~10 min]
    F[tools/fetch-live.mjs] -->|OpenSky / airplanes.live / adsb.lol| B[(live-data branch)]
  end
  B -->|raw.githubusercontent.com + CORS| W[Website: snapshot + dead reckoning]
  D[Desktop app: Rust fetch_text] -->|live every 5–90 s| DA[Desktop globe]
  P[Optional Cloudflare Worker proxy/] -->|live + CORS| W
```

---

## ⏱ History — Terra Atlas v1.6 — time and connections

| | |
|---|---|
| **Time machine** | Click the clock (or press `[` `]`) to run the planet from −1 h/s to +6 h/s, pause it, or drag up to 7 days back. The Sun, the day/night line, satellites, space stations and the ISS ground track all follow the clock; **Replay quakes** plays the last week of earthquakes in order at one hour per second. `\` returns to live time. |
| **Trace (press C)** | Click any spot to draw how it is wired to the world: the nearest internet exchange buildings and the busiest regional hub, the undersea-cable landing and every coast those cables reach, power stations within 150 km by fuel, the nearest airport, public cameras and radio receivers, and a beam to every tracked satellite above the horizon — each with its light-speed delay. |
| **Rocket launches** | The next 25 orbital launches from The Space Devs’ Launch Library 2 at their pads, with live countdowns, mission and orbit, launch-weather odds, and webcast links; pads with a launch in the next 24 hours pulse and live webcasts show red. “Why launch from here?” works out the pad’s free speed from Earth’s spin. |
| **Wind and temperature now** | Thousands of streaks drifting with the current 10 m wind over a 2 m temperature map. The grid is fetched from Open-Meteo every 6 hours during the Pages deploy (never committed); the motion is computed in the browser every frame. |
| **Disaster alerts** | Orange and red GDACS alerts (UN OCHA and European Commission) for earthquakes, cyclones, floods, volcanoes, wildfires and droughts; red alerts pulse and join the Live ticker. |
| **Pins at every zoom** | Pins now stand on the ground and are re-seated as you zoom, so they stay under the cursor and clickable all the way down to street level (previously they floated ~30 km up and vanished behind the camera). Columns shrink with zoom, the item you clicked stays pinned, and cluster badges replace hidden columns up close. |


<table>
<tr>
<td width="50%"><img src="site/docs-media/app-trace.jpg" alt="Trace mode over London: arcs to internet exchanges, cable landings, power stations and beams to satellites overhead" /><br/><b>Trace</b> — how London is wired to the world.</td>
<td width="50%"><img src="site/docs-media/app-wind.jpg" alt="Wind streaks drifting over a temperature map of the Atlantic" /><br/><b>Wind and temperature now</b>.</td>
</tr>
<tr>
<td><img src="site/docs-media/app-launches.jpg" alt="Upcoming rocket launch card with countdown and the Why launch from here explanation" /><br/><b>Rocket launches</b> with live countdowns and webcasts.</td>
<td><img src="site/docs-media/app-maxzoom.jpg" alt="Camera pins on a Los Angeles freeway at maximum zoom" /><br/><b>Pins at maximum zoom</b> — still on the street and clickable.</td>
</tr>
</table>

---

## ⚡ History — Terra Atlas v1.5 — fast and detailed

| | |
|---|---|
| **New marker engine** | Every column from every layer is now one instanced mesh (one draw call), and pins and place names are cached canvas sprites instead of DOM elements and 3D text. In a test with 11 layers on over Los Angeles, draw calls fell from 778 to 164 and the freeze after the camera stopped fell from 11.4 s to none over 50 ms. |
| **Map-style pins** | The nearest markers become teardrop pins with icons; the closest get a label card (name and details), cards never overlap, and markers too close together fold into a “+N” cluster badge — like a web map. |
| **Hover cards everywhere** | Point at anything for its details. Hover and click use a latitude/longitude grid index, so finding the thing under the cursor takes microseconds instead of projecting every marker. |
| **No more freezing** | Work after a camera move is split into small slices that yield to the browser between layers, and a newer move cancels the older one. Marker shaders are compiled up front, particle sets are reused, and ray-casting is switched off for the big custom objects. |
| **Quality governor** | Bottom right: a live frame-rate meter and Auto / High / Balanced / Fast. Auto steps down on slow devices (fewer pins, cards and columns, lower pixel ratio, no atmosphere). |

---

## ◎ History — Terra Atlas v1.4 — the connected planet

| | |
|---|---|
| **Overwatch HUD** | Sensor look 5 (or the *HUD* button): a heads-up display over the globe with a rotating crosshair and live read-outs of what is within range — flights, cameras, power, networks, radio — and the nearest of each. |
| **Area scan (press S)** | Pulls every public layer together for the spot under the crosshair: aircraft in range, the tracked satellites that can see that spot *right now* (computed with SGP4 look angles), cameras, internet buildings, power plants, radio receivers, weather, local time and the nearest of each, one click away. |
| **NASA satellite overlays** | Wrap the globe in today’s clouds, rain and snow from the last 30 minutes (IMERG), active fires, last night’s lights, sea-surface temperature, smoke and dust, or snow cover — NASA GIBS images on a transparent shell. |
| **Power plants** | 10,700 plants ≥ 50 MW from the WRI Global Power Plant Database, coloured by fuel with a fuel filter, capacity, generation and owner. |
| **Internet exchanges & data centres** | PeeringDB colocation buildings sized by the number of networks inside — where the internet physically meets. |
| **Live radio receivers** | Public KiwiSDR shortwave receivers worldwide; click one to open it and listen live from that spot on Earth. |
| **Live ships** | Every AIS-broadcasting vessel in the Baltic from Fintraffic’s open feed, plus Finnish road weather cameras in the camera layer. |
| **Satellite footprints** | Any satellite card now shows *What can it see right now?* — the circle of Earth inside its horizon. |

---

## 🔴 History — Terra Atlas v1.3

| | |
|---|---|
| **Live ticker + Live feed** | A red ticker under the search bar streams what is happening now — earthquakes, storms and wildfires, news, and aircraft squawking emergency codes. The **Live** button opens the full feed with filters; **Start live tour** flies from event to event hands-free. |
| **News pins** | Places in the news in the last 24 hours (GDELT), by topic — top stories, disasters, conflict, protests, science, climate — each with its headlines and links to the original articles. |
| **Crime maps** | Official incident reports for Chicago, San Francisco, New York City, Los Angeles and all of England, Wales and Northern Ireland, as 3D hexagon density columns plus pins, with dates, categories and a lesson on reading the numbers fairly. |
| **Camera wall** | Twelve live cameras nearest the centre of your view in one grid, refreshing every 20 s. Plus London JamCams and Hong Kong cameras. |
| **Apply button and presets** | Tick and untick layers, then press **Apply** — nothing changes until you do. One-click presets: Live world, Aviation, Cameras, Crime & civic, Space, Earth science, Infrastructure. Every layer shows a live count. |
| **Flight emergencies** | Aircraft squawking 7500 / 7600 / 7700 are drawn large in red with a pulsing ring and pushed to the Live feed. |
| **Fixes** | Shared objects no longer vanish when layers are toggled (the cause of flights or pins disappearing), and the first visit after an update resets old layer lists saved in the address bar so new layers actually appear. A **What’s new** card and a version badge show which build you are on. |

---

## ✨ History — Terra Atlas v1.1

| | What you get |
|---|---|
| ✈️ **Every flight in the sky** | Live aircraft worldwide (OpenSky) or in detail around your view (adsb.lol), drawn as plane pointers turned to their real heading and coloured by altitude — tens of thousands in a single draw call. |
| 🪟 **Seatback flight view** | Click a plane for an airline-screen style panel: origin → destination with progress, altitude, ground speed, heading, climb rate, outside air temperature, distance and time to go, weather and local time at the destination, and a photo of the actual aircraft. *Follow* keeps the camera on it; *Window view* drops you to satellite imagery beneath it. |
| 📹 **Live traffic cameras** | About 6,000 public road cameras: Caltrans (all 12 California districts), NYC DOT, Transport for London JamCams and Hong Kong’s Transport Department (511 Ontario and Alberta when their feeds respond). Stills refresh every 15 s; Caltrans streams play live and London cameras play a recent video clip. Every camera shows the nearest others as a camera wall. |
| 🚨 **Licence-plate readers** | Flock Safety and other ALPR cameras mapped in OpenStreetMap (largely via DeFlock), with maker, operator and facing direction, a neutral Learn card on the privacy debate, and a live refresh from OpenStreetMap for the area you are viewing. |
| 🛰 **Clickable satellites and the ISS** | Click any satellite for its orbit class, perigee and apogee, inclination and period, draw its full orbit, and get the next times it passes over you. |
| 📍 **Map-style pins and names** | 2,500 city names and 3,300 airports appear as you zoom, like a web map. Close up, markers turn into icon pins with labels. Named places get a Wikipedia summary and photo. |
| 👀 **Look around** | Any point: Street View, Google Earth 3D, Mapillary, open Panoramax street photos and the nearest live cameras. |
| 🧭 **Navigation that behaves like Google Maps** | Dragging covers about one screen of ground at any zoom, each scroll notch changes height by about 15 %, double-click zooms in, arrows pan, `+`/`−` zoom, a locate-me button and a scale bar. Lines and markers keep the same on-screen size at every zoom. |
| ⚡ **Faster start** | 2K textures first and 4K when idle, a procedural star field instead of a 900 kB image, a 30 % smaller 3D engine bundle, and capped pixel ratio on high-density screens. |

> Camera lists and the licence-plate-reader snapshot are collected once a day by [`data.yml`](.github/workflows/data.yml) (run it once by hand after installing: `gh workflow run data.yml`). Flights, satellites and camera pictures are always live.
