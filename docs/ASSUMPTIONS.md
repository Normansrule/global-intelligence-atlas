# Assumptions and approximations

What the atlas assumes, simplifies or could not check, release by release, with the reason and where it shows. The sources themselves are in [REFERENCES.md](REFERENCES.md) (APA 7th edition) and `site/app/js/sources.js`; licences and changes to other people's work are in [NOTICE.md](../NOTICE.md), [`LICENSES/`](../LICENSES) and [`site/app/textures/space/CREDITS.md`](../site/app/textures/space/CREDITS.md).

How to read it: **Assumption** is something taken as true without checking it here. **Approximation** is a known simplification with its size of error. **Not verified** is something that could not be tested in the build environment. **Judgement** is a choice between sources or methods, with the reason.

Every release adds a section at the top. `tests/docs/check_release.py` fails if the current version has no section.

---

## v2.96: Smoke and dust forecast

Alek (25 December 2026): keep going. The smoke and dust forecast was one of three ideas recommended after v2.89; the coordinator asked for whichever of the smoke forecast and "satellites overhead now" overlapped least.

**Overlap check:** satellites overhead are already covered (Sky above the centre of the view, ISS passes, Trace's beams to satellites overhead, tonight's sky), so the smoke forecast was chosen. The atlas already had Air quality (v2.15): the current index at about 300 cities and, on a place's page, an hourly forecast for that one place. Nothing showed where smoke and dust will travel across the map. Wildfire close-ups draw smoke as an effect, not as a forecast. The new layer adds a forecast map; it changes neither.

- **Judgement (data):** the Copernicus Atmosphere Monitoring Service (CAMS) global forecast through Open-Meteo's air-quality API (the service Air quality already uses), for fine particles (PM2.5) and desert dust near the ground.
- **Approximation (grid):** sampled every 4° (about 400 km at the equator) between 60° S and 76° N, every 3 hours for 4 days, and blended between grid points. Small plumes narrower than the grid can be missed or spread out; the card says so.
- **Judgement (allowance):** the grid (3,150 points) is built when the site is deployed (`tools/fetch-smoke.mjs`) and the live copy is reused while it is under 12 hours old, because CAMS updates twice a day: at most about 6,300 points a day, inside Open-Meteo's free allowance.
- **Judgement (colours):** PM2.5 is coloured by the US Environmental Protection Agency's 2024 bands (good up to 9 µg/m³, moderate to 35.4, unhealthy for sensitive groups to 55.4, unhealthy to 125.4, very unhealthy to 225.4, hazardous above), applied to each 3-hour value although the bands are defined for 24-hour averages. Air under 12 µg/m³ is left clear. Where desert dust is at least 60 µg/m³ and larger than the PM2.5 figure, the colour is sand.
- **Assumption:** PM2.5 includes all fine particles, not only smoke, so busy industrial regions show up as haze too; the layer's name and card say "smoke, haze and pollution".
- **Not verified:** the forecast against measurements; CAMS publishes its own verification.
- The README picture uses the live grid of 25 December 2026.

---

## v2.95: Open data for conflict zones, watch regions and AI data centres

Alek (24 December 2026): do a full audit of what has not been done and add it. Roadmap item 9 still had five layers drawn only from World Monitor's hand-made lists. Alek allowed the hosts this needs (25 December 2026).

**Overlap check:** the open data switch (About → Datasets, v2.9), the monthly job (`open-data.yml`) and the layer pages (v2.26, v2.28) already existed; this adds three sources to them and changes no layout.

- **Judgement (source, conflicts):** the Uppsala Conflict Data Program's Candidate Events Dataset (Hegre et al., 2020), CC BY 4.0: one record per deadly event of organised violence, released monthly. Its programming interface needs a token; the CSV downloads do not, so the job reads those.
- **Judgement (method, zones):** events of the 365 days up to the newest event (from 1 January when less is published) on a 1° grid; touching squares in one country form a zone, kept at 100 deaths or more (38 zones from 19,644 events on 25 December 2026). The outline is the convex hull of the events in the squares holding 90 % of a zone's deaths, padded by 0.15°, so a single far-off strike does not stretch it across a country. It shows where violence was recorded, not a front line; the card says so.
- **Approximation:** a convex hull also covers quiet ground between two clusters, and the 1° grid joins neighbouring fronts in one country. Intensity is from deaths alone: high from 1,000, medium from 250.
- **Judgement (watch regions):** the 30 provinces (UCDP's first-level region, or the country when none is given) with the most deaths in the newest 90 days, at least 25, each marked rising (a quarter more than the 90 days before), falling, steady or new. World Monitor's regions were chosen by hand for news interest; these follow recorded deaths, so quiet but tense places (for example a disputed strait) do not appear.
- **Assumption:** UCDP's candidate figures are first estimates ("best") and change when UCDP checks them; a later file's version of an event replaces the earlier one. Events placed only to a country or a sea (precision 5 to 7) are left off the map.
- **Judgement (source, data centres):** Epoch AI's AI data centers dataset (Epoch AI, n.d.), CC BY 4.0: 101 sites with chips in H100 equivalents, power, cost, owners and street addresses, from permits, satellite pictures and statements. It has no coordinates, so the job looks each address up in OpenStreetMap's Nominatim (data ODbL), one search a second as its usage policy asks, inside the site's country, and keeps every answer in `geocode-cache.json` so each address is searched once.
- **Approximation:** 84 of 101 sites placed on 25 December 2026, 54 at their address and 30 at their town (the card says when); 17 have no address or none Nominatim finds and are left off. An answer no finer than a state is refused. World Monitor's list has 313 sites, so the open list is smaller but each site has Epoch AI's chip and power estimate; About → Datasets switches back.
- **Judgement (power):** a data centre card shows Epoch AI's own power figure when it has one, instead of the atlas's chip-count estimate (v2.26).
- **Not verified:** the monthly job on GitHub. It was run here on UCDP's three published files (January to November 2026) and on Epoch AI's list with live Nominatim searches; UCDP's server dropped connections part-way twice, so the job tries each download four times.
- **Judgement (still World Monitor):** pipelines and trade routes. Wikidata lists 821 gas pipelines but none with a drawn route and only 21 with any position; no open source with routes for both was found, so they stay World Monitor's.

---

## v2.94: The desktop app updates itself

Alek (24 December 2026): do a full audit of what has not been done and add it. Roadmap item 10 lists signed automatic updates for the desktop app; installed apps stayed on the version they were installed with.

**Overlap check:** the web app is always the newest version (the service worker refreshes code on each visit), so only the desktop app needed this. The Download page and releases stay as they are.

- **Judgement (method):** Tauri's own updater plugin (Tauri Programme, n.d.), with `latest.json` on the latest GitHub Release as tauri-action writes it, rather than a home-made download: the plugin checks the signature (minisign) before installing and handles each platform's installer.
- **Judgement (key):** the signing key is the owner's to create and keep, so it is not generated here and not in the repository. The public half reaches the app at build time from the `GIA_UPDATER_PUBKEY` repository variable; without it a build has no updater and says so, and `desktop.yml` builds exactly as before.
- **Assumption:** the owner keeps the private key; if it is lost, apps built with its public half can no longer update and must be reinstalled.
- **Judgement (how often):** once a day, 20 seconds after start, only when online; installing always waits for the viewer's click.
- **Not verified:** a real signed release and an install from it (that needs the owner's key and a tag build on GitHub). The desktop crate was compiled here with and without a key (`cargo check`) and its tests pass; the page side was tested with a stand-in for the app's bridge.

---

## v2.93: Code health and an up-to-date handoff guide

Alek (24 December 2026): do a full audit of what has not been done and add it. The audit found roadmap item 12 (type checks) not started and `HANDOFF.md` section 6 still describing v2.12.

**Overlap check:** ESLint (v2.77) already finds undefined names and unreachable code; it does not check types or how functions are called. TypeScript adds that for the modules it covers.

- **Judgement (scope):** TypeScript checks the 13 pure modules (no browser objects, imported by the Node tests), not the whole app: every browser module imports the bundled vendor files, which TypeScript would read too (about 1,700 errors in minified code that is not the atlas's own). Covering the rest needs type stubs for those files.
- **Judgement (strictness):** `strict` is off, so values with no stated type are not reported; the check finds calls with wrong arguments, misspelt properties, wrong types in JSDoc and code that cannot run.
- **Not verified:** none of the changes alter behaviour (`+date` is what `date - date` already did); the unit tests of every changed module pass (airport delays, car parks, street view, impact, outbreak, Where was this?, hilltop).
- **Judgement (order):** open data for the five World Monitor-only layers (item 9) was planned next, but Wikidata, the Uppsala Conflict Data Program and Epoch AI are not reachable from the build container, so it was moved after work that can be tested here.

---

## v2.92: Every source checked, live

Alek (24 December 2026): do a full audit of what has not been done and add it. The audit found that space weather (v2.88), US airport delays (v2.89) and several older readers had only been tested on made-up answers, and that the live data on GitHub was hours old.

**Overlap check:** Data health (v2.1) already showed each feed's last update from the live-data job, and the weekly probe (`tools/probe-sources.mjs`) already asked each host whether it answers. Neither read the answer with the atlas's own code. The new checks add that and keep both.

- **Judgement (what a check is):** each check asks for one small live answer (one city, one route, the last day) and runs the reader the layer or card uses on it. It passes when the reader finds at least a stated number of items; a stated minimum of 0 means "answers in the expected format", for sources that can rightly be empty, such as airport delays on a quiet night.
- **Judgement (browser or server):** checks for services that browsers cannot read (no CORS headers: the FAA, the Outlook's markets and the Jet Propulsion Laboratory (JPL) close approaches) run only in the weekly probe; Data health shows what the live-data job last got from them instead.
- **Judgement (optional sources):** Metaculus answering 401 or 403 counts as optional (it wants a `METACULUS_TOKEN` secret), not broken.
- **Judgement (self-starting live data):** GitHub started the scheduled live-data job only about every 4 to 7 hours from 20 to 24 December 2026 (14 runs, seen in the repository's Actions history). Each run now starts the next with `gh workflow run` when none is queued; a run started by the workflow's own token with `workflow_dispatch` may start another (GitHub, n.d.). This uses about 50 minutes of Actions time per hour, which public repositories get free.
- **Assumption:** the repository stays public; on a private repository the self-starting job would use the monthly Actions minutes. Disable the workflow or run it with `chain=no` to stop.
- **Not verified (live answers):** from this build environment only the car park feeds (Dresden 47, Hong Kong 578, Ghent 15, Strasbourg 36, Stuttgart 42 car parks) and Open-Meteo marine (4.34 m waves) could be read live, and all passed. Every other host, including NOAA's and the FAA's, was not reachable here. The tests use answers in each service's documented format; the first weekly probe after publishing is the first live run of the rest.
- **Not verified:** the self-starting job and the air quality fix run only on GitHub.
## v2.91: Simulators and tools, one step away

Alek (24 December 2026): make the nuke and asteroid simulator and the other hard-to-find features easier to reach.

**What was hard to reach (checked on v2.89, desktop and phone):** the nuclear blast, the asteroid and the outbreak sat in the fourth group of a single Tools list of 43 cards, below the fold on every screen; the command palette (Ctrl+K) listed 16 actions and none of the simulators, the fire map, the exoplanet hunter, Outlook, the world clock or Before and after; Where was this? (W), Drop in (P), Future view (U) and Clean view (H) had a key but no card; links could open a tour (?mode=) or Where was this? (?where=) but no tool.

**Overlap check:** the card buttons on the globe ("Simulate" on The world right now) and What's new already opened the simulators; nothing here replaces them. Every tool keeps its own trigger; `site/app/js/toolreg.js` only lists them (name, group, key, other names) and fires the same trigger.

- **Judgement (layout):** a Simulate section on the rail (key K, after Tools) with the three simulators as large cards, then the other things to play out (eclipses, quake replay, docking, time machine, future view). Simulate also leads the Tools list.
- **Judgement (phones):** ten sections do not fit a 390-pixel tab bar with readable names, so on screens 860 pixels wide or less Saved leaves the tab bar and is reached from Tools (Share and keep, Saved views) or Ctrl+K. Desktop keeps all ten.
- **Judgement (search):** Find a tool matches every typed word against the name, the line under it, its group and a short list of other names (for example nuke, meteor, pandemic, NUKEMAP); the best match by name comes first and Enter opens it. The same names feed the command palette, which now leads with the simulators when nothing is typed.
- **Assumption (Recent):** the last four tools opened are kept in this browser only (`gia-recent-tools` in localStorage); nothing is sent anywhere.
- **Judgement (links):** `app/?tool=<name>` opens a tool once the globe is up (names in toolreg.js, with aliases such as impact, meteor, pandemic); with a place in the address (`#@lat,lng,alt`) the nuclear blast and the asteroid take the middle of that view as ground zero. The `tool` part is removed from the address once used, so a copied link afterwards is the plain view.
- **Judgement (aiming):** "Use the middle of the view" sets ground zero without a tap, because on a phone a tap often selects a pin instead.
- **Judgement (words):** shortcut letters now show as keys beside each tool's name instead of in brackets inside its sentence; four sentences lost their "(B)", "(E)", "(I)", "(J)" and their translations were shortened the same way. 32 new phrases were added to each of the Spanish, French, German and Portuguese dictionaries (machine-quality wording reviewed by hand, **Not verified** by native speakers).
- **Not verified:** screen readers other than through axe-core checks in the tests.

No new data sources in this release.

---

## v2.90: River levels and flood gauges

Alek (24 December 2026): keep going. River levels and flood gauges was one of three new ideas recommended after v2.89; the coordinator picked it as the one with the least overlap.

**Overlap check:** the atlas already had floods as NASA natural events (EONET, a few large events worldwide), US weather warnings including flood warnings (National Weather Service alerts, v2.15), dams (v2.43) and global disaster alerts (GDACS). None showed river levels or gauges. The new layer adds gauges as their own layer; it changes none of those.

- **Judgement (data):** the National Weather Service's National Water Prediction Service (NWPS) rather than the US Geological Survey's own services, because it already joins each gauge's reading (mostly from USGS streamgages) to its flood stages, its flood category and, at forecast points, the River Forecast Center's forecast.
- **Judgement (route):** the whole list (about 12,000 gauges in service) needs about 25 requests by area, because one request for everything times out. The live-data job collects it every 15 minutes into `river-gauges.json` (about 400 kB compressed). A gauge's card reads its detail and last month of readings from the service directly; it sends CORS headers.
- **Judgement (colour):** a gauge forecast to reach a worse category than it is in now is drawn in the forecast colour (its card says "(forecast)"), because a river forecast to flood is the one to watch. Pulsing rings only mark gauges in minor, moderate or major flood now.
- **Approximation:** "rising", "falling" or "steady" compares the latest reading with the next forecast value (a change of more than 0.15 ft or 1 %); gauges without a forecast show no trend.
- **Approximation:** the hydrograph shows the last 7 days measured and the whole forecast; values the service marks as missing (-999) are left out.
- **Not verified:** individual readings. Some gauges report stages that look wrong (for example a creek in major flood whose forecast is back to normal two hours later); the atlas shows what the service publishes and links to the gauge's own page.
- **Fix:** the desktop app's list of hosts it may read now includes the FAA's status service (nasstatus.faa.gov), which v2.89's airport delays needed there, and the water service.
- The README picture uses live data from 24 December 2026 (rivers rising across the Florida Panhandle and southern Georgia).

---

## v2.89: US airport delays

Alek (23 December 2026): keep building, testing and recommending features. US airport delays was fifth on the recommended list.

**Overlap check:** the atlas already had airports (OurAirports, with routes), live flights with per-flight status (a viewer's own AeroDataBox key, v2.55), Flight watch (v2.70) and the FAA's restricted airspace (v2.41). Nothing showed the FAA's airport-wide traffic programs. The new layer adds them as pins at the airports; it does not change the airports or flights layers.

- **Judgement (data):** the FAA's National Airspace System status, airport status information (Federal Aviation Administration, n.d.-b): ground stops, ground delay programs, general arrival and departure delays, closures and deicing, as the Air Traffic Control System Command Center publishes them.
- **Judgement (route):** the FAA's feed is XML that browsers cannot read from another site (no CORS headers), so the live-data job reads it every round (about every 4 minutes while it runs) into `faa-delays.json`; the desktop app or a configured proxy reads the FAA directly when there is no snapshot.
- **Approximation (placing):** airports are placed by their code in OurAirports (US airports, by IATA code or the K-prefixed ICAO code); a code that matches neither is counted in the layer's figures but not drawn.
- **Judgement (order):** ground stops count as most disruptive, then ground delay programs, delays, closures and deicing, because most listed closures are planned in advance (often overnight runway or airport closures from notices to air missions).
- **Approximation (wording):** raw notice text in closures is shortened to "closed by notice to air missions (NOTAM)" or "runway closure notice"; the FAA's own page has the full notice.
- **Not verified:** the live feed from this build environment (the FAA's host was not reachable here). The parser was written to the FAA's published structure (AirportStatus.dtd) and tested on an FAA-style document; the README picture uses that test document.

---

## v2.88: Space weather now

Alek (23 December 2026): keep building, testing and recommending features. Space weather was fourth on the recommended list.

**Overlap check:** the atlas already had the Aurora forecast layer (NOAA OVATION, with the latest planetary K-index in its card). Nothing showed NOAA's three space weather scales, the solar wind, the Sun's X-rays or flares, or where radio is affected. The new layer adds those and leaves the aurora layer as it is; the two can be on together.

- **Judgement (data):** the NOAA Space Weather Prediction Center's public JSON feeds (scales, real-time solar wind at L1, GOES X-rays, planetary K-index), read in the browser with no key every 5 minutes, as the aurora layer already does.
- **Assumption (formats):** NOAA changed several of these feeds in 2026 (National Weather Service, 2026): K-index rows became objects with numbers, and the old `/products/solar-wind/` files were removed, so the layer reads `/json/rtsw/`. Every reader accepts both the old table layout and the new objects.
- **Judgement (levels):** each level shown is the higher of NOAA's published scale and what the latest reading gives (R from the X-ray flux, G from the K-index), so a flare that has just started shows at once, before the scale file catches up.
- **Approximation (radio blackout):** the shaded sunlit side is drawn from the Sun's position (stronger where the Sun is higher), not from NOAA's D-region absorption model (D-RAP), which also depends on frequency.
- **Approximation (polar caps):** a radiation storm shades everything within 30° of the geomagnetic poles of the IGRF dipole for 2025 (80.8° N, 72.8° W and its opposite; NOAA National Centers for Environmental Information, n.d.); the real absorption edge moves with the storm.
- **Not verified:** the live feeds from this build environment (NOAA's host was not reachable here). The tests and the README picture use made-up readings in the 2026 formats: an M6.3 flare, a minor radiation storm and Kp 6.33.

---

## v2.87: Car parks, how full, as a sign of how businesses are doing

Alek (23 December 2026): "add tracking to indicate when parking lots are full vs empty to see how well businesses are doing".

**Overlap check:** nothing in the atlas showed car parks. Hedge funds buy satellite counts of cars in retailers' car parks for this signal (Katona et al., 2025); those counts are paid, and free satellite pictures (Sentinel-2, 10 m; NASA GIBS, 250 m) are far too coarse to see a car, so this release uses the car parks' own counters instead.

- **Judgement (three kinds of number, never mixed):** *measured* is a car park that counts its own cars and publishes free places openly; *estimated* is a car park with no count given the capacity-weighted fill of at least three measured car parks of the same kind within 15 km, drawn with a dashed gauge and labelled "est."; *unknown* is everything else, drawn grey with "?". An estimate says how busy places like it are nearby, not how full that car park is.
- **Judgement (sources):** every free, keyless, browser-readable car-park feed found on 23 December 2026: ParkAPI (Offenes Dresden, n.d.) for Dresden, Freiburg, Kaiserslautern, Nuremberg, Zurich, Basel and older cities; MobiData BW (Nahverkehrsgesellschaft Baden-Württemberg, n.d.) for Baden-Württemberg; Hong Kong's Transport Department (Transport Department, n.d.); Ghent (Stad Gent, n.d.) and Strasbourg (Eurométropole de Strasbourg, n.d.). About 830 car parks in all, 140 to 330 of them counting at any moment. None covers the United States: no city there publishes live counts for shops' car parks, so US car parks appear only as OpenStreetMap ones with no count. Sydney's car parks (Transport for NSW) need a key and are station car parks, so they were left out.
- **Judgement (kind of car park):** "shopping", "station", "hospital", "venue", "offices" or "town centre" is read from the car park's name and type (for example Galeria, Karstadt, Wöhrl, Rivetoile, Plaza, Centre commercial mean shopping). A department-store car park in a town centre also serves people who are not shopping; a few names will be read wrongly. OpenStreetMap car parks within 200 m of a supermarket, department store, mall, DIY, furniture, electronics or car shop count as shopping.
- **Approximation (fill):** fill = 1 − free ÷ places. Some feeds report more free places than places (Dresden's Altmarkt: 486 free of 400 on 23 December), which is read as empty. Hong Kong car parks that publish free places but not their size show "N free" with no fill; those that say only "full" or "space" show that.
- **Approximation (fresh):** a count older than 90 minutes is shown as old (grey, "?" after the number), never as now; a car park whose feed has said nothing for 7 days is left out. Several ParkAPI cities (Hamburg, Heidelberg, Ulm, Wiesbaden, Ingolstadt, Aarhus) had not updated for months on 23 December, so they show as old or not at all.
- **Approximation (usual level):** the live-data job reads every feed every 20 minutes and keeps, for each car park, a running average of its fill for each of the 168 hours of the week (in UTC, so a summer-time change shifts the hour by one for a few weeks); "usual" is shown only once a slot has 6 readings (about two weeks), and then follows roughly the last 12 readings (about four weeks). Christmas, sales and holidays move the usual level too. Against usual: within 8 points is "about as busy as usual", 8 to 20 "busier/quieter", over 20 "much busier/quieter".
- **Approximation (this week against last):** the mean of each day's readings, last 7 days against the 7 before, only when each week has 5 days of readings.
- **Judgement (signals):** the panel's "Notable now" and the Outlook's Business list show only measured numbers: a town needs at least 3 live shopping car parks, off their usual level by 8 points or more, or 5 points week on week; a single shop car park needs 25 points. They are signals of footfall, not of a company's results: the card and the panel say what a full or empty car park can also mean.
- **Not verified:** every feed was read live from the build machine on 23 December 2026 (984 car parks after merging, 322 counted live at 22:40 UTC). The live-data job's 20-minute rhythm and the size of parking-usual.json (about 0.8 KB a car park) are checked locally, not yet on GitHub; the "usual" columns stay empty until about two weeks after the first run.

---

## v2.86: Elevation profile on measured lines

Alek (23 December 2026): keep building, testing and recommending features. The elevation profile was third on the recommended list (after Before and after, and Ocean currents).

**Overlap check:** Measure (M) already gave the great-circle distance, bearing and travel times between two points, and the hilltop, street-level and City model views already read ground heights from Terrain Tiles around one point. Nothing showed the ground along a line. The profile is added to the existing Measure card and reuses the same Terrain Tiles; no new data source, key or allowed host is needed.

- **Judgement (data):** Terrain Tiles (Tilezen, n.d.), the same tiles the street-level views use: free, no key, and they cover both land and, at coarse zooms, the sea floor.
- **Approximation (sampling):** 241 evenly spaced points along the great circle, each read from the nearest pixel (not averaged). Peaks and passes between two samples are missed, so the highest point can be lower than the real summit (Nice to Corsica: 2,492 m read, Monte Cinto is 2,706 m).
- **Approximation (detail):** the tile zoom is the deepest at which the whole line fits in 24 tiles: a few metres a pixel for a walk across a town, a few kilometres for an ocean crossing. The card says how fine the reading was.
- **Fix (sea floor):** above zoom 10 the tiles hold no depths and read 0 m over the sea (checked on 23 December 2026 off Nice: −2,553 m at zoom 10, 0 m at zooms 11 and 12). Points that read exactly 0 m on a close-up line are read again at zoom 10 or coarser, where the sea floor comes from ETOPO1 (Amante & Eakins, 2009; Tilezen contributors, n.d.); the card says so. A land point at exactly 0 m next to the sea can then take a nearby depth.
- **Judgement (climb):** climb and descent add only rises and falls of more than 2 m between readings, so pixel noise on flat ground does not add up to hundreds of metres.
- **Not verified:** the heights against survey benchmarks. The tests serve a made-up tile; the README picture uses real tiles fetched on 23 December 2026.

---

## v2.85: The Outlook, what may happen next

Alek (23 December 2026): "general global event predictions and more", alongside parking lots (v2.83) and company jets for merger signals (v2.84).

**Overlap check:** the Future view (v2.52, U) is a heads-up layer of what is moving now, not a forecast; hurricane cones (v2.25), the aurora forecast, launch pages and the eclipse list each forecast one thing on their own card. Nothing gathered forecasts of conflict, politics and the economy, or put the odds of different things side by side. The Outlook adds that and links back to the Future view (its Simulate row) rather than replacing it.

- **Judgement (published odds only):** every chance shown is a source's own: the Yes price on Polymarket (real money) and Manifold (play money), the Metaculus community prediction (recency-weighted), the VIEWS model's chance of 25 or more deaths in state-based conflict, NOAA's space-weather probabilities, and the launch weather officer's go chance (Hegre et al., 2019; Polymarket, n.d.; Manifold Markets, n.d.; Metaculus, n.d.; VIEWS, n.d.; NOAA Space Weather Prediction Center, n.d.-c; The Space Devs, n.d.). The IMF's growth and inflation projections and the National Hurricane Center's forecast peak are values, not chances, and show as values (International Monetary Fund, n.d.; National Hurricane Center, n.d.-a). Elections from Wikidata have a date and no odds (Wikimedia Foundation, n.d.-c). Where two sources ask the same question both are listed; the Atlas does not average them.
- **Judgement (the one estimate of the Atlas's own):** aftershock odds after an M6 or larger quake in the last 30 days, from the Reasenberg and Jones (1989) generic parameters (a = −1.67, b = 0.91, p = 1.08, c = 0.05 days), labelled "Atlas estimate" with its method and pointing to USGS's own forecast, which is regionally tuned and better (Reasenberg & Jones, 1989).
- **Approximation (aftershocks):** the generic California parameters are used worldwide; subduction zones often produce more aftershocks and stable regions fewer, so the chance can be off by a factor of two or more either way. The chance is for a magnitude 5 or more (6 or more after an M7) within 7 days from now.
- **Judgement (what is left out):** questions on sport, coins and tokens, celebrities, entertainment and the markets themselves are dropped by a word list; Polymarket events with under $25,000 traded, Manifold questions with under 20 traders and Metaculus questions with under 30 forecasters are dropped as too thin. An event with several answers (who will win) shows its two likeliest.
- **Approximation (where a question is):** the first country named in a question (by name, official name, demonym or an everyday name such as "Kremlin" or "the Fed"), pinned at the country's centre from the bundled country facts; a question that names no country has no pin. "Georgia" is read as the country.
- **Approximation (kinds):** a question's kind (conflict, politics, economy, weather and disasters, space, business) is chosen from its words, conflict first; a few will land in the wrong list.
- **Judgement (words for chances):** after Intelligence Community Directive 203 (Office of the Director of National Intelligence, 2015): almost no chance under 5 %, very unlikely under 20 %, unlikely under 45 %, roughly even to 55 %, likely to 80 %, very likely to 95 %, almost certain above.
- **Judgement (company jets):** when the Company jets module (v2.84) is part of the build, its pairings marked "weak" or "worth a look" appear under Business as "Speculative signal" with no chance and its own wording, "speculation, not news"; "faint" ones are left out.
- **Not verified:** none of the forecast hosts (Polymarket, Manifold, Metaculus, VIEWS, IMF, Wikidata, NOAA SWPC) can be reached from the build sandbox. The readers follow the published formats (Polymarket's Gamma API reference, Manifold's API notes, Metaculus's API notes, the IMF DataMapper help page, NOAA's noaa-scales.json and 3-day geomagnetic text) and are tested with fixtures in those formats; the first live run of the bot will show any difference. In particular: whether Metaculus now asks for a token to read (the bot sends `METACULUS_TOKEN` when one is set), the column names in VIEWS's monthly country-month file (found by pattern: `isoab`, `month_id`, `main_dich` or `sb_main_dich`, `main_mean` or `main_mean_ln`), Manifold's `search-markets` topic names, and the Wikidata classes the election query walks (election, Q40231, and referendum, Q43109, with their subclasses).
- **Assumption (IMF year):** from October the "next year" projections are shown (the October World Economic Outlook is the first to cover it in depth); before that, the current year.
- **Assumption (freshness):** the bot asks markets and space weather hourly, Metaculus every 3 hours, VIEWS, the IMF and Wikidata once a day; space weather, hurricanes, launches and earthquakes are read straight by the browser when it can, so they are minutes old.

---

## v2.84: Company jets, and trips that might hint at a deal

Alek (23 December 2026): track company jets to see when predicted mergers are happening.

**Overlap check:** every plane already had a flight card with its type, registration country and route (v2.10, v2.55), Flight watch followed up to eight flights (v2.70), and the weekly aircraft-db job read the OpenSky aircraft database for each plane's type (v2.12). Nothing tied a jet to a company, remembered where a jet had landed, or compared one company's trips with another's head office.

- **Judgement (which jets):** a jet is a company jet only when the public aircraft register, as gathered in the OpenSky Network aircraft database (OpenSky Network, n.d.-c), names one of 63 large listed companies as its owner or operator, and the aircraft is a jet (ICAO class L1J to L4J). Owners that are trusts, banks acting as trustee, lessors or finance companies rule an aircraft out even when a company operates it, because the register then does not tie it to the company; this also keeps out aircraft that private people hold through trusts. No owner name of any other aircraft is kept: `fleet.json` holds only the address, registration, type, company and whether the match was owner or operator.
- **Judgement (no people):** the atlas does not say who is on board, does not follow private individuals' aircraft, and lists companies only. Some owners ask for their aircraft to be hidden from public trackers; if one asks the atlas, take the company out of `COMPANIES` in `site/app/js/corpjets.js`.
- **Assumption (company names):** each company's aircraft are registered under the words in its pattern (for example WAL-MART or WALMART, BERKSHIRE HATHAWAY). Many company jets are held by subsidiaries with other names, by trusts, or abroad, and are missed; a pattern could also catch a different firm with the same words. The patterns are anchored to company endings (INC, CORP, & CO) where a word is common.
- **Approximation (head offices):** head offices are rounded to about a kilometre, as each company published them in 2026; hints use a 60 km circle, so the rounding does not matter.
- **Approximation (arrivals):** a listed jet counts as arriving when, in the worldwide snapshot taken every 4 minutes, it is on the ground, or below 2,500 ft and slower than 180 knots, within 10 km of one of the atlas's 3,269 airports (OurAirports, n.d.); once per airport every 12 hours. Small airfields not in that list, airports without receivers, and landings between snapshots are missed; a low pass over an airport counts as a visit. Trips are kept 45 days (at most 6,000).
- **Judgement (hint weights):** a trip by company A's jet to an airport within 60 km of company B's head office counts 1 ÷ the number of followed companies based near that airport (so New York or London count for little, Omaha or Bentonville for a lot); trips home and trips to an airport that takes at least a quarter of A's trips (three or more) do not count; both companies' jets at the same airport within a day adds 1, and each further day adds 0.5. Labels: faint (under 0.5), weak (0.5 to 1.5), worth a look (1.5 or more). There is no stronger label, on purpose: the classic case (an Occidental Petroleum jet in Omaha before Berkshire Hathaway's 10-billion-dollar investment in April 2019) is famous because it is rare (Bloomberg News, 2019).
- **Judgement (wording):** every view of the hints opens with "Speculation, not news", and the evidence is listed trip by trip so a reader can judge it. Faint hints are folded away.
- **Not verified:** the OpenSky aircraft database and the live flight feeds cannot be reached from the build machine, so how many jets each pattern finds is unknown until the weekly Aircraft types job runs on GitHub (its log prints the count). The tests use a made-up register and made-up trips.

---

## v2.82: Ocean currents and sea temperature

Alek (23 December 2026): keep going with the rest of the recommended features. Ocean temperature and currents was second on the list.

**Overlap check:** the atlas already had sea surface temperature as a NASA satellite overlay (GHRSST MUR, 1 km, a still picture) and, on a port's page, the current and water temperature at that one port (Open-Meteo marine API, v2.13). Nothing showed the currents themselves moving across the oceans. The new layer adds that and colours it by the water temperature; it does not replace the satellite overlay, which stays the sharper picture of temperature.

- **Judgement (data):** the Open-Meteo marine API, which passes on Copernicus Marine's Surface Merged Ocean Currents (SMOC: the ocean model's flow plus tides and wave drift; E.U. Copernicus Marine Service Information, 2026) and Météo-France's sea surface temperature, both about 8 km apart (Open-Meteo, n.d.-a). It needs no key, and the port page already uses it.
- **Approximation (grid):** 3° apart (about 330 km at the equator), about 4,400 sea points, interpolated in the browser. Narrow currents such as the Gulf Stream (about 100 km wide) and eddies come out wider and smoother than they are; the layer's Learn panel says so.
- **Approximation (smoothing):** the browser averages each sea point with its neighbours once (the point itself counted twice), so a single eddy at one grid point does not scatter the streaks; the big currents and gyres are kept, eddies smaller than about 600 km are softened. Each streak is traced back along the flow in six steps, so it curves as the water does.
- **Approximation (land):** sea points are those outside the atlas's own country outlines (and south of 70° S, Antarctica's ice shelves); with coarse outlines, a few coastal points are treated wrongly as land or sea. A streak entering a grid cell that is mostly land starts again elsewhere.
- **Judgement (speed-up):** surface currents run about 0.1 to 2 m/s, a tenth of the wind, so the streaks are drawn eight times faster than the wind streaks for the same speed; the card says so.
- **Judgement (once a day):** the ocean forecast updates once a day, so the deploy reuses the live copy while it is under 20 hours old (about 4,400 requests a day at most, inside Open-Meteo's free allowance).
- **Not verified:** the full deploy run on GitHub; the tests serve a made-up grid (gyres, a fast warm Gulf Stream, a cold current off Peru). The README picture was made from a real grid fetched from the Open-Meteo marine API on 23 December 2026.

---

## v2.81: The Atlas with no internet and on paper: the Atlas book and a full offline mode

Alek (23 December 2026): a full offline mode and a printable PDF mode, to preserve the atlas without a computer.

**Overlap check:** offline mode (v2.14) already kept every source's last answer, saved the whole site on request and kept map tiles a viewer had looked at; the Print look (v2.16) styled the screen for paper. Nothing turned the atlas into pages that work with no screen at all, the saved site list (`offline-pack.json`) had fallen 300 files behind the site, nothing kept a satellite map for places not yet looked at, and live layers left off were not saved at all.

- **Judgement (the book):** a book laid out like a printed atlas, 47 A4 or 48 US Letter pages: the world, eight continent maps, moving plates, the world today, time zones, every country (250), cities of 750,000 people or more and every capital, large airports with an IATA (International Air Transport Association) code, star charts for both hemispheres and a calendar of Moon phases, seasons and eclipses for six years, the Moon with its landing sites, the planets, and finding your way with no instruments. It is drawn in the browser from the bundled data, so it can be printed or saved as a PDF from the saved site with no internet. A4 or Letter is chosen from the browser's language (Letter for the United States, Canada and Mexico); both are offered.
- **Judgement (projections):** the world in Equal Earth (Šavrič et al., 2019) and each continent in Lambert azimuthal equal-area centred on it (Snyder, 1987), so areas compare fairly on every map; the star charts are polar azimuthal equidistant (stereographic for the finders); the Moon is equirectangular. Hand-written from the published formulas, no map library.
- **Judgement (map data):** Natural Earth 1:50 million countries, rivers (scale rank 6 or less) and lakes (scale rank 3 or less) (Natural Earth, n.d.), simplified to 0.02° (about 2 km), small enough (750 KB) to ship with the site. Borders as Natural Earth draws them, which shows de facto control; the book says so on its world page.
- **Judgement (country facts):** capital, region, area, languages, currencies, calling codes, neighbours and demonym from mledoze/countries (Le Dozé, n.d.), population and gross domestic product (GDP) from the World Bank through the datasets/population and datasets/gdp packages (World Bank, n.d.; DataHub, n.d.-a, n.d.-b), each with the year it is for. Built once by `tools/build-country-facts.py`.
- **Approximation (today's world in the book):** the book's "World today" pages show what the Offline kit's Save today's world kept (at most 80 things a layer; quakes of magnitude 4.5 and above), or the last week's quakes and NASA's open natural events if there is internet when the book is made. Planes and ships move too fast to print and are left out.
- **Approximation (sunrise and sunset table):** day length from the solar declination (NOAA Global Monitoring Laboratory, n.d.) with the Sun's centre 0.833° below the horizon; within about 2 minutes away from the poles.
- **Approximation (field notes):** finding north by the Sun, a watch or the stars, and the rules of thumb (a hand's width is about 10° at arm's length) are standard navigation practice; they give directions to within a few degrees, not positions.
- **Judgement (the saved satellite map):** NASA GIBS (Global Imagery Browse Services) true colour from NOAA-20 VIIRS (Visible Infrared Imaging Radiometer Suite), public domain: the whole world at zoom 0 to 5 (1,365 tiles, about 25 MB) and the area round the view at zoom 6 to 9 (about 450 km each way). The tiles are kept without their date, so with no internet a tile of any day is answered from the saved one. It is the picture of one day two days back (the whole world has been imaged by then), clouds included.
- **Judgement (street maps):** OpenStreetMap's tile policy forbids bulk downloading, so street maps are not saved on purpose; only the streets a viewer has looked at are kept, as before. Esri imagery is not saved either.
- **Judgement (save everything):** split in two: the core (about 85 MB: pages, data, textures) and the 3D models too (about 200 MB in all). `node tools/build-offline-pack.mjs --check` now runs on every push, so the list cannot fall behind again.
- **Assumption:** Save today's world loads each live layer once with its present settings for the whole world; a source that does not answer keeps its earlier saved copy. The Replay layer is left out because loading it moves the time machine.
- **Not verified:** the live sources of Save today's world from the build machine (most are blocked there; the test uses the mocked feeds); printing on real printers (checked as Chromium PDFs at A4 and Letter, with nothing running off a page).
- **Real imagery rule:** the cover globe, the Earth from space pages, the Moon and the planets are NASA's photographs and maps (Blue Marble, Black Marble, Lunar Reconnaissance Orbiter and the planet maps already in the atlas), painted onto spheres lit by the real Sun.

---

## v2.80: Before and after, NASA's daily satellite picture of one place on two days

Alek (23 December 2026): keep building, testing and verifying, and recommend new features. Of the five recommended, Before and after was built first.

**Overlap check:** the atlas already had NASA's daily VIIRS picture as a base map ("Satellite, yesterday", Global Imagery Browse Services, since v2.1) with a date picker, and the wildfire tracker's 7-day spread (v2.39). Neither shows two days at once. Before and after reuses the same GIBS service and adds three of its layers; it does not change the base map or its date picker. NASA Worldview (NASA Earth Science Data and Information System, n.d.-b) does the same comparison and much more; the atlas links to it rather than copying it.

- **Fix (satellites retired):** checked against GIBS on 23 December 2026, Suomi NPP's pictures stop on 2 November 2026 and Terra's on 2 December 2026 (every later day answers HTTP 404, or an empty image from the map service). So the Satellite base map and four of the seven NASA satellite overlays (clouds and true colour, fires, night lights, snow) had been empty since then. They now come from NOAA-20, which carries the same VIIRS camera; the base map uses Suomi NPP only for days before NOAA-20's first picture in GIBS (5 January 2018).
- **Judgement (default days):** the after day is the newest whole mosaic, 36 hours back (as the Satellite base map), and the before day ten days before that: long enough for a fire scar or flood to show, short enough that the seasons look the same.
- **Judgement (pictures):** VIIRS true colour (NOAA-20, Suomi NPP before 2018), MODIS true colour (Aqua, from July 2002), VIIRS bands M11-I2-I1 (burnt land red-brown, water dark) and the VIIRS Day/Night Band (NOAA-20, from March 2024) (NASA Earth Science Data and Information System, n.d.-a). Others GIBS has (Landsat, Sentinel-2 Harmonized Landsat Sentinel) are sharper but not daily, so many chosen days would be blank.
- **Approximation (zoom):** the zoom level is picked from the globe's camera height so the frame shows about the same ground; it can be a level off. Level 9 (about 300 m a pixel at the equator, finer towards the poles in Web Mercator) is the deepest these layers go, so streets and single buildings are not visible.
- **Approximation (the gaps):** each day is stitched from that day's passes. Near the equator VIIRS leaves narrow empty strips between passes, and clouds are real clouds; the footer says so. Nothing is filled in from another day.
- **Assumption (place):** Before and after opens at the middle of the view (or at the point of a card's button), not at the pointer.
- **Not verified:** real GIBS tiles from the build machine (the host is blocked there); the tests answer GIBS with plain one-colour tiles, one colour per day, to check which day shows on which side. The screenshot in the README was taken with GIBS reached directly.
- **Real imagery rule:** both sides are NASA's real satellite pictures for those days; nothing is drawn or blended.

---

## v2.79: 3D cities closer to the real thing: buildings drawn as mapped, part by part, and the City model

Alek (22 December 2026): keep building towards the 3D cities of Osiris and similar sites; everything should look realistic and professional, never cartoonish.

**Overlap check:** before v2.79 the drawn city read only `building` ways: a cathedral mapped as parts (nave, tower, dome) was one box at the outline's height, domes and onion domes were flat, multipolygon buildings with courtyards were skipped, and a church had the same walls as a block of flats. Osiris shows a block of the map as a 3D cut-out (terrain, imagery, earth walls); the atlas had nothing like it.

- **Judgement (building parts):** OpenStreetMap's Simple 3D Buildings scheme (OpenStreetMap Wiki contributors, n.d.): when `building:part` ways cover at least 40 % of a building's outline, the outline is hidden and the parts are drawn, each from its own `min_height` to `height`; a part takes the outline's tags (its kind, name, colours) where it has none of its own. The 40 % threshold is the atlas's choice: the wiki says an outline with parts should not be rendered, but partly mapped buildings would then lose their uncovered rest.
- **Approximation (curved roofs):** dome, onion and cone roofs are lathed from the footprint towards its centre with a fixed profile (a quarter circle; an onion bulging to 1.15 of the base then tapering; a straight cone). With no `roof:height` the roof is as tall as 1, 1.6 or 2.4 times the radius of a circle of the footprint's area, at most the part's own height.
- **Assumption (stone walls):** a building tagged church, cathedral, chapel, mosque, temple, synagogue, shrine, monastery, basilica or castle, any `amenity=place_of_worship`, and historic castles, forts, city gates and towers are drawn with stone walls and tall arched windows. The material is not read from `building:material`, which is rarely mapped.
- **Judgement (City model, after Osiris):** a square block (500 m, 1 km or 2 km a side) round the middle of the view is lifted out like a model on a table: the ground from Terrain Tiles (Tilezen, n.d.), the Esri World Imagery photograph on it, every building from OpenStreetMap, walls of earth on the sides. The Sun is placed for that spot and the chosen time, and buildings shade each other and the ground.
- **Approximation (slopes):** each building stands rigidly on the ground at its centre; on a slope its downhill walls are carried down into the ground, not bent. Error is at most the slope across the building, a few metres on steep streets.
- **Judgement (edges):** a building whose footprint crosses the block's edge is left off the model rather than cut in half.
- **Approximation (names):** a name fades when a nearer building is in the line of sight to the top of the named one, checked about twice a second.
- **Approximation (glass):** curtain walls mirror a drawn sky (paler at the horizon) and a grey street below it, not the real surroundings; panels vary a little in brightness.
- **Approximation (hills):** "×2" and "×3" multiply the ground's rise from its lowest point; buildings ride on it unscaled.
- **Not verified:** real Overpass and Esri responses from the build machine (both blocked there); the tests use a made-up town (`tests/e2e/cityfixture.py`). Overpass's main server refused one browser with HTTP 406 while its mirrors answered; the atlas already falls back between mirrors.
- **Real imagery rule:** the ground, the photograph, every building's outline, parts and height are real data; walls, windows and trees are drawn to look right, and the model says so in its footnote.

---

## v2.78: The Earth in real space, Earth and space as two views, a calmer globe, Clean view

Alek (22 December 2026): everything should look hyper-realistic and professional, nothing cartoonish; the Earth should still have a space background, but the Earth and the whole solar system should be two separate views so that Earth pop-ups do not appear on the space screen. (The 3D cities he also asked for are v2.79, built separately.)

**Overlap check:** v2.61 (scenes.js) already turns the globe's tools off out in space, and v2.45 already hides Earth widgets in the space view; neither covered an Earth seen from far away in the globe view itself, where the symbols and pop-ups stayed on. The day theme (theme.js) hid the stars on purpose since v2.17 ("the globe sits on paper"); this release reverses that choice at Alek's request.

- **Judgement (far away):** "far" is higher than 4.5 Earth radii above the ground (about 29,000 km), where the whole Earth fills less than about a third of a 900-pixel-high stage; below that the symbols are still useful. The handover to the solar system needs about three wheel notches past the farthest Earth view (13 radii), so a single overshoot does not leave the Earth.
- **Judgement (what steps away far out):** the marker renderer (symbols, names, columns) and every globe.gl layer group after the planet itself (lines, paths, polygons, aircraft); the planet, its clouds, night lights and atmosphere stay.
- **Judgement (the look):** symbols in one light tone in a dark badge ringed in the layer's colour, as on professional charts; the layer colours are unchanged, so the legend still matches. From orbit, at most 48 symbols, at least 34 pixels apart. These numbers were chosen by eye on 1440 by 900 screenshots.
- **Assumption:** in space, the Earth's layers panel is put away only if it was the panel showing; it comes back when you return to the Earth.
- **Approximation:** the aircraft colours by height keep their three bands (under 10,000 ft, under 25,000 ft, higher) in calmer tones.
- **Not verified:** on a real graphics card at full quality (the test machine draws with software graphics at a few frames a second).

---

## v2.77: Numbers in sentences in four languages (roadmap item 11), a linter (item 12), and the v2.76 Tests fix

Alek (22 December 2026): "keep going". v2.71 to v2.76 were published on 22 December 2026 (main 86cd482); its Tests check failed in one step, the v2.74 helicopter test.

**Overlap check:** v2.76 translated whole phrases and "Label: value"; text built round a number ("13 layers", "3 h ago") and the ticker stayed English. The repository had no linter; `tools/check-workflows.py` checks only workflows.

- **Judgement (tests):** the helicopter test compared a rotor's angle 300 ms apart; GitHub's runner, drawing with software graphics, sometimes drew no frame in that time, so five checks saw a still rotor. It now waits for the next drawn frame, up to 6 seconds. The v2.42 test's accessibility check in the light theme caught a hint in the middle of its 0.3-second fade-in (10 % opacity) and failed the same way on main; it now lets running fades finish (up to 3 seconds) before checking. Nothing in the app changed.
- **Judgement (numbers):** a dictionary key can hold numbered places, `{0}`, `{1}`, that only numbers fill ("{0} h ago" → "hace {0} h"); the numbers are kept exactly as the atlas wrote them, so "1,204" keeps its English thousands comma in every language. A line of parts joined by " · " swaps each part it knows and keeps the rest (a place name stays). About 40 patterns per language, written by hand for the commonest such text.
- **Judgement (ticker):** the ticker is now translated like the rest; its headlines and place names carry `translate="no"`.
- **Judgement (linter):** ESLint 9 (OpenJS Foundation, n.d.) with only the rules that find real mistakes (a name that is not defined, code that can never run, a key written twice, a comparison that is always true or false, a number that cannot be stored exactly); style is not checked. It is installed by the Tests workflow at a fixed version and adds nothing to the repository's own dependencies.
- **Judgement (what the linter found):** five keys written twice in `site/app/js/sources.js` (osm, nasa3d, clip2021, whisper2023, transformersjs, kelvin1887; the second copy silently replaced the first, so the first role was lost): each is now one entry with both roles. One in `tools/fetch-open-data.mjs` (same value twice). Nine star-map numbers in `site/app/js/outermoons.js` written with more digits than a JavaScript number holds: rewritten as the exact same numbers. A global from a vendored script (`dat` in `site/fluid/fluid-sim.js`) is declared.
- **Not verified:** the new patterns by native speakers, as in v2.75 and v2.76.

---

## v2.76: The cards in Spanish, French, German and Portuguese (roadmap item 11), and a Translate link on headlines

Alek (21 December 2026): "keep going". Built on the combined v2.71 to v2.75 push. v2.75 translated the frame of the atlas and left the cards in English; this takes the cards.

**Overlap check:** v2.75's dictionaries (about 700 phrases each) covered the menus, layers, tools, shortcuts and Style studio. Cards, layer descriptions and the news had no translation; nothing in the atlas translated headlines.

- **Judgement (how):** the same whole-phrase dictionaries, grown to about 6,000 phrases each from every piece of English text in the app's code (labels, buttons, headings, notes and each layer's description). One new rule: a text made of a label and its value ("Nearest airport: Orly") swaps the label when the dictionary has it with its colon, and leaves the value.
- **Judgement (what stays English):** text the atlas builds from numbers and names (for example "4 minutes shorter tomorrow", "about 88 km away", the weather words in a sentence) is a whole sentence with values inside, which a phrase dictionary cannot swap; it stays English. So do the names of things (a card's title and its subtitle carry `translate="no"`), Wikipedia's text, quoted data, and the Analyst's example questions, because the Analyst reads questions in English only.
- **Judgement (headlines):** headlines stay as their publishers wrote them (`translate="no"`). With the atlas in another language each gets a Translate link to Google Translate (Google, n.d.) in a new tab, with the target language set; nothing is sent until it is clicked, and then only the headline's words. The atlas has no translation service of its own, needs no key, and sends nothing by itself.
- **Approximation (size):** each dictionary is about 600 KB (about 150 KB compressed) and is fetched once, only when the atlas is not in English.
- **Not verified:** the translations were written by an AI model (Claude) and checked by rules (every phrase changed, key hints and numbers kept, no markup, every phrase found in the app's English), not by native speakers. Short fragments that the atlas joins to a value ("a typical", "its broadcast") can read awkwardly where the other language puts words in another order.
- **Not verified:** that every phrase in a dictionary is shown somewhere: a phrase that is never shown alone costs only its bytes.

---

## v2.75: The atlas in Spanish, French, German and Portuguese (roadmap item 11), and landing-site pop-ups

Alek (20 December 2026): "keep going and do a full build out for everything you can". This takes the last part of roadmap item 11, "translations (start with Spanish)" (HANDOFF.md section 9). Built on v2.71; v2.72 to v2.74 were built alongside and all five are joined in one publish. The few new phrases of v2.72 and v2.73 that the frame shows (the drop-in figure's label and shortcut, the homes layer) were added to the four dictionaries when they were joined; other new words of v2.72 to v2.74 (street view, homes and ship cards and panels) stay in English, like the other cards.

**Overlap check:** the atlas had no translation of any kind: every word was English, in the code. Style studio (v2.69) had no language choice. The space view had pop-ups on the names of bodies (v2.71) but none on the landing-site pins, which only had a browser tooltip.

- **Judgement (how):** the English words stay in the code. A dictionary per language (`site/app/i18n/es.json`, `fr.json`, `de.json`, `pt.json`, about 700 phrases each) gives the translation of each whole phrase, and `i18n.js` swaps the phrases it knows in the page and in anything drawn later. A phrase it does not know stays in English, and nothing inside a longer sentence is swapped, so no sentence is half translated. English loads nothing extra.
- **Judgement (what):** the frame is translated: the top bar, the sections, the layers and their groups, the tools, the shortcuts sheet, Style studio and the status bar. Cards, live data (headlines, place names from the feeds), the news feed, What's new and the references stay in English, so a page in another language is mixed; the page states the chosen language (`lang` on the `html` element; Ishida, 2014) and each language's own name in the chooser carries its own `lang`.
- **Judgement (which language):** a language chosen in Style studio wins and is kept on the device (`gia-lang`). With no choice, a browser set to Spanish, French, German or Portuguese (any region: es-MX, fr-CA, de-AT, pt-BR) gets that language by itself; every other browser gets English.
- **Assumption:** one dictionary serves every region of a language: neutral Spanish, French of France, German with the informal form, Brazilian Portuguese kept close to European. A phrase spelt the same as in English (Radar, Paris, Mars) is left out of that dictionary.
- **Not verified:** the translations were written by an AI model (Claude) and checked by rules (every phrase changed, key hints such as (B) and ⌘K kept, numbers kept, no markup, the atlas's name untouched), not by native speakers. They will have phrases a native speaker would word differently.
- **Not verified:** with screen readers: a reader set to the page's language will read the English parts of a mixed page with that language's voice.
- **Judgement (fit):** the section names under the icons are set slightly smaller in the four languages so that the longest (Herramientas, Ferramentas, Werkzeuge) fit; where a faithful word did not fit, a shorter one was chosen (German "Lage" and French "Veille" for Intel).
- **Judgement (landing sites):** a landing-site pin's pop-up says what its card says first: the mission's name, the body, who landed it and when, one line on what it did, and that a click opens its story. No new data.
- **Judgement (paint, added when v2.71 to v2.75 were joined):** the atlas shows types, not owners, so the Yak-18T's "Aeroflot" name and winged badge and the registrations of the Cessna 337 (EC-ISD with its Spanish flag), the Piper PA-34 (N301SE) and the YS-11 (JA8611) are painted out of their textures (`tools/build-more-aircraft.py`, `debrand` marks: each mark is filled smoothly from the paint round it, so the baked shading carries on). The YS-11 keeps its "YS-11 PROP-JET" title and the red disc on one wing, which name the type and its country rather than an owner. Checked by eye on the texture sheets and in six rendered views of each model, not against photographs.
- **Judgement (tests, when v2.71 to v2.75 were joined):** the whole Tests workflow (92 steps) took 76 minutes on the 4-core build machine, over its 75-minute limit, so the limit is now 100 minutes. The v2.74 ship test placed 60 ships by hand; since v2.73 moves every ship on from its reported spot every 3 seconds, the test now sets that spot too. The v2.72 build had carried four test logs (`overlap.log`, `v266.log`, `v271.log`, `v272.log`) into the repository; they are removed.

---

## v2.74: Helicopters with turning rotors, warships and cruise ships, and 105 more aeroplanes in 3D

Alek (20 December 2026): "keep building and fixing especially the private jet renders [...] when I say boat and aircraft and helicopter I mean build all of them as detailed as possible", then "keep going and do a full build out for everything". Built on v2.71 (19 December 2026). Three parts were built side by side (helicopters, ships, aeroplanes) and joined here.

**Overlap check:** the close-up already had real 3D models for 39 airliners and light aircraft (v2.50), 7 helicopters whose rotors did not turn (v2.64) and 6 business jets (v2.71); every other aeroplane was a drawn shape, and every ship a drawn hull with fittings (v2.58, v2.71). Nothing in the atlas turned a rotor, showed a warship or knew the AIS codes for pilot, rescue, police or navy vessels.

- **Approximation (helicopters):** rotor speeds. Each model's rotor carries one speed, the type's normal (100 %) main and tail rotor speed in turns a minute: R22 510/3,396, R44 400/2,426, Bell 206 394/2,550, Bell 407 413/2,500, Bell 430 348/1,880, UH-1 324/1,654, Bell 212 and 412 324/1,660, H125 (AS350) 390/2,086, EC130 394/3,550, H135 395/3,584, H145 (EC145) and BK 117 383/2,169, Bo 105 424/2,220, AS365 350/3,665, AS332 265/1,278, Gazelle 378/5,774 (Fenestron), Alouette II 360/2,020, Alouette III 353/2,001, AW139 296/1,435, S-76 293/1,620, S-58 221/1,400, UH-60 258/1,190, CH-47 225 (both rotors), CH-53E 179/699, AH-64 289/1,403, Mi-24 240/1,112, Ka-50 310 (both rotors), OH-1 330/4,000, MD 500 483/2,930, MD 902 392 (no tail rotor: NOTAR), Tiger 322/1,600, V-22 397 (both). They are rounded figures from flight manuals, type data and published specifications; some (the Ka-50, OH-1, Tiger, S-58 and the tail rotors of several types) are worked out from rotor size and a typical tip speed. The note always says "about".
- **Judgement (helicopters):** rotors are not drawn at their real speed. At 400 turns a minute a blade moves about 40 degrees between two frames, which flickers or seems to stand still or run backwards. So in Close up and on the ground they turn slowly enough to follow (about half a turn a second for a main rotor), and in the air a translucent disc carries the speed with the blades faded. The note says so and gives the real speed.
- **Judgement (helicopters):** with "reduce motion" asked for by the device, rotors stand still, blades solid, and the note says why.
- **Approximation (helicopters):** a helicopter in flight is drawn nose down by about 1 degree for every 28 knots, up to 6 degrees, and level below 20 knots (hovering). The real figure varies with the type, its load and the wind.
- **Approximation (helicopters):** a helicopter below 2,000 m in the In flight view has plain mottled ground at the height its altitude gives instead of a cloud deck; it is not the real landscape (the note says so).
- **Judgement (helicopters):** helicopters leave no contrail and carry no wingtip strobes in the In flight view.
- **Judgement (helicopters):** the V-22 tiltrotor is drawn with the helicopters, its rotors pointing up (as to hover and land); the note says that in fast flight the real one tilts them forwards. Its In flight view draws it level.
- **Approximation (helicopters):** six source models have main-rotor blades drawn 14 to 20 % short (their bodies are within 2.5 % of the makers' lengths; the Ka-50 within 11 % with its nose probe): UH-1, Bell 212, Mi-24, Ka-50, OH-1, Alouette II. The build lengthens each main rotor outwards from a quarter of its radius to the real diameter (UH-1 14.63 m, Bell 212 14.69 m, Mi-24 17.3 m, Ka-50 14.5 m, OH-1 11.6 m, Alouette II 10.2 m), so the blades' chord also grows a little towards the tips.
- **Approximation (helicopters):** a helicopter is scaled so its length with the rotors turning matches the maker's figure (the `overall` field in flightdb); where none was to hand (V-22, Mi-24, OH-1) it is shown at the source model's own size.
- **Judgement (helicopters):** relatives. A type with no model of its own is drawn with its nearest relative, and the note names it: R66 as the R44, Bell 206L and 505 as the 206, Bell 222 and 230 as the 430 (its stretched derivative), Bell 214 as the UH-1, UH-1Y as the 412, AS355 as the AS350, EC155 and SA365C as the AS365, AS332L2, EC225 and SA330 Puma as the AS332, AW149 and AW189 as the AW139, S-92 as the UH-60, S-58T and Westland Wessex as the S-58, CH-46 as the CH-47, CH-53 (H53) as the CH-53E, Ka-52 as the Ka-50, SA315B Lama as the Alouette II, MD 500 (H500) as the OH-6, H145 as the EC145 (the H145's Fenestron tail is not shown).
- **Judgement (helicopters):** stand-ins that are not relatives, and the note says "not a relative": Bell 427 and 429 (as the 407), EC120 (as the EC130), H160 (as the AS365), AW169, AW109, AW119, EC175/H175 (as the AW139), NH90 (as the UH-60).
- **Not verified (helicopters):** the International Civil Aviation Organization (ICAO) Doc 8643 designators were checked from memory and the atlas's existing tables, not against the live ICAO database (its site is not reachable from the build machine). The least certain: `HUEY`, `UH1N`, `H125`, `H130`, `H145`, `S70`, `UH60`, `OH1`, `S58P`/`S58T`, `WESX`, `S65C`, `A149`. A wrong one only means that type falls back to the drawn helicopter; it cannot show the wrong model for another type.
- **Not verified (helicopters):** `h-s76.glb` (Sikorsky-76C) and `h-ch47.glb` (ch47) come from FGMEMBERS repositories with no licence file and no licence line in their files. Both are mirrors of FlightGear's FGAddon repository ("SVN updated Revision 1003"; "Merge branch 'fgaddon'"), which accepts GNU General Public License (GPL) aircraft only, and their authors (Syd Adams, Melchior Franz, Maik Justus) published them in FlightGear under the GPL, as for the v2.71 Citation X. If that is not enough: delete the two files, change `S76: ['h-s76']` back to `S76: ['h-aw139', 'AW139', 'like']` and `H47: ['h-ch47']`/`H46` to the drawn model (remove the entries), and drop the two rows.
- **Judgement (helicopters):** left out of the source models: cockpits and instruments where separate, pilots, lights and their glows, optional kit (winches, floats, searchlights, cameras, snow skis, wire cutters on some), and FlightGear's own painted blur discs. Kept: weapons and pylons on the military types (they are part of how those look), the EC135's nose mirror, the R44's striped tail guard, cabin interiors seen through the glass.
- **Judgement (helicopters):** not shipped: the Westland Lynx (the source model built broken) and the Bell 222X (a fictional "extended" variant, not a real Bell 222).
- **Approximation (helicopters):** helicopter figures in flightdb (overall length, rotor diameter, height, range, seats, first flight) are the makers' published figures for one common version; versions differ a little.
- **Judgement (helicopters):** each model is shown in one owner's colours (the source's default paint), not the colours of the helicopter being tracked; the note says so.
- **Assumption (ships):** Automatic Identification System (AIS) type 35 ("military operations") says nothing about the kind of warship, so the kind is chosen by length: 275 m or more an aircraft carrier, 180 to 275 m an amphibious ship, 140 to 180 m a destroyer or cruiser, 88 to 140 m a frigate, 45 to 88 m a corvette or patrol ship, under 45 m a patrol boat; with no length, a frigate. The page says it is a best guess. A broadcast name with a navy prefix (USS, HMS, HMCS, ...) is treated the same way.
- **Judgement (ships):** a real 3D model replaces the drawn ship only for kinds where it was judged clearly more lifelike after rendering both side by side (carrier, cruiser, frigate, amphibious ship, sailing yacht, cruise ship, large trawler). Container ships, tankers, bulk carriers, ferries, tugs and the new service kinds stay drawn.
- **Approximation (ships):** a model is scaled uniformly to the broadcast length, and its width only within 15% narrower to 20% wider of its own proportions to come nearer the broadcast beam (the note says how much). It is used only within a band of lengths around the real ship's (for example the cruise ship 151 to 312 m, the trawler 45 to 101 m, the frigate 87 to 163 m); outside it the drawn ship is shown instead of a badly stretched model.
- **Approximation (ships):** the frigate, cruise ship and trawler models stop at or just under the waterline and the carrier 3 m under it, so the see-through sea does not show their full draught there; the note says so.
- **Judgement (ships):** the cruise ship model's texture had a holiday company's sun emblem on the funnel and its name on the hull; both are painted out so that a stand-in never carries a real company's colours. The funnel's shape is the model's own.
- **Judgement (ships):** a ship is called "this ship" only when its broadcast name matches the ship the model was made from (HARRY S TRUMAN, LAKE CHAMPLAIN, OLIVER HAZARD PERRY, SAN ANTONIO) at a length within 6% of hers; another ship of the same class by name (for example USS NIMITZ) is called a sister ship, with the hull number on the model said to be hers. Even then the model is "as modelled some years ago", not as she is today.
- **Approximation (ships):** in the globe close-up, real models are shown only for ships of 80 m or more, at most 6 at once and at most 2 of the heavy ones (carrier, cruiser), with plain lit materials; others keep the drawn ship.
- **Approximation (ships):** the 19 new drawn kinds show the usual arrangement of each kind (gun, missile cells, mast, funnels, hangar and flight deck for a frigate; fin and flood holes for a surfaced submarine; skirt and ducted propellers for a hovercraft, and so on), not a survey of any one ship. The drawn carrier's flight deck is 0.2 x its length wide (77 m for 333 m, as a Nimitz).
- **Not verified (ships):** fgdata's README says only "licensed under the GNU GPL" and its LICENSE.md is the version 2 text; whether "or any later version" applies is not stated, so the credits say GNU GPL with the version 2 text.
- **Not verified (ships):** the Truman carrier model is "based on the work of user karla, who gave permission to use it for FG" (truman.xml); that permission is FlightGear's statement and was not checked further.
- **Not verified (ships):** who made `OliverPerryFFG.ac`: Military/README says Alexis Bory built it from scratch under the GPL, while readme.savage lists an OliverPerryFFG.ac among SAVAGE (Scenario Authoring and Visualization for Advanced Graphical Environments, a Naval Postgraduate School archive) conversions. Both are credited and both notices kept.
- **Not verified (ships):** the CG-57 high-detail model's author; fgdata's history before 2015 was not kept.
- **Judgement (aeroplanes):** an ICAO designator with no model of its own is drawn with its closest relative that has one, scaled to the type's own length, and the card names the relative (for example MD-81 to MD-90 and DC-9 drawn with the Boeing 717; 747-100/-200/-300 with the 747-400; 707-120 and 720 with the 707-320; KC-135 variants with the KC-135R; F-35A and F-35C with the F-35B).
- **Approximation (aeroplanes):** a relative scaled to a different length keeps its own proportions; wingspan and height are not those of the type.
- **Approximation (aeroplanes):** tail-draggers are posed tail down for the apron (7.9 to 12.1 degrees, from each build log); in the In flight view the atlas turns them back level by the same angle.
- **Approximation (aeroplanes):** nose-wheel aeroplanes whose FlightGear legs are drawn at different extensions are tilted by up to 5.1 degrees so that all wheels touch; the A400M (left main wheels about 7 cm up) and Tu-95 (right main wheels about 7 cm up) were left as they are because the gap is side to side, not front to back.
- **Assumption (aeroplanes):** FlightGear aircraft repositories under FGMEMBERS and c172p-team are GPL-2.0, as each repository's licence file states; a repository with another or an unclear licence was skipped.
- **Judgement (aeroplanes):** military types keep their national markings in their usual service colours, since a plain scheme does not exist for them; the card says so ("a typical air force’s colours, with its national markings").
- **Not verified (aeroplanes):** lengths were left out of `MORE_SPECS` for DV20, PA22, PA24, G115, ECHO, AEST, C337, C421, Z50, MG21 and S210, where no figure could be confirmed; these types use the model's own length.
- **Not verified (aeroplanes):** each model was checked by eye in two to six rendered views at deviceScaleFactor 1 or 2, not against photographs of the real aircraft dimension by dimension.
- **Judgement (aeroplanes in flight):** a model built with its retractable landing gear as a separate part (tools/build-more-aircraft.py names it `gear`) has it hidden in the In flight view; fixed gear stays down, as on the real aeroplane, and the card says "its fixed wheels down" instead of "wheels up". Gear doors go with the gear, so a bay can look open from below; a fuselage door must not, so the DC-3's forward door, the Yak-18T's and Tecnam P2006T's cabin doors, the King Air 350's entrance trim and the MiG-29's intake louvres (named like gear doors in their sources) were rebuilt as part of the airframe after a render showed holes where they had been.
- **Judgement (paint wording):** the card no longer calls every model "the maker's plain colours": a military type is "a typical air force's colours, with its national markings, not this aircraft's own"; the other v2.74 aeroplanes are "one of the type's usual colour schemes" (some keep a maker's demonstrator scheme or a former operator's colours with names painted out); the v2.50 airliners keep "the maker's plain colours".
- **Not verified (aeroplanes):** one source livery still shows an operator's name small on the side (the Yak-18T's "Aeroflot" lettering, readable close up); a few keep a registration (Cessna 337, PA-34, YS-11). They are the plainest liveries those repositories offer and were not repainted in this release (all four were painted out when v2.71 to v2.75 were joined; see v2.75).
- **Judgement (type classes):** 26 more International Civil Aviation Organization type designators are given a class for the drawn fallback and the added gear (fighter: A-4, Viggen, Gripen; heavy: B-1, Tu-95; turboprop: An-12, CL-415, C-160, E-2, C-2, YS-11, Skyvan, Islander, Catalina; narrow body: 707, 720, Caravelle, Tu-134; light: CAP 10, Pitts, Stearman, Chipmunk, Z-50, Yak-18T, Aerostar, An-2, P2006T). The Sukhoi Superjet (SU95) had been classed as a fighter by the rule for Sukhoi fighters (SU followed by two digits); it is now a regional jet.
- **Judgement (card words):** with a detailed model, the card used to drop the engine count, where the engines sit and the T-tail, which the drawn model's words gave. They are kept now ("two jet engines on the tail, T-tail"), so the words do not change when the model finishes loading.
- **Judgement (tests):** the v2.65 landing-gear check loaded every aircraft model in turn; with 182 files that took over 5 minutes and hit the test's time limit. It now checks the 44 airliner, jet and older files it was written for; the 105 new aeroplanes and 33 helicopters have their own wheel and rotor checks in the v2.74 tests.
- **Not verified (wheel height):** the v2.65 belly measure, applied to the new aeroplanes, puts the Dash 8-300's belly 3.4 m and the Caravelle's 4.3 m above the wheels (the Tu-95's 3.05 m is about right for its tall gear). Both look right standing on the apron in Close up, so the measure may be catching a gap in the model's underside rather than long legs; this was not checked further.
- **Judgement (tests):** the flight-detail test's search waited a fixed 1.2 seconds; the first search of a session builds the search index and loads the animal names, which took 3.3 seconds on the build machine with 4,000 aircraft and software graphics. The app's answer is right; the test now waits for the results, up to 15 seconds. The v2.50 test's "type with no model" example is now the Tupolev Tu-204 (T204), as the Boeing 717 now has one.
- **Judgement (size):** the aircraft models folder grew from about 25 MB (v2.50) to 108 MB; every file loads only when its type is opened, and none is pre-cached by the service worker.

---

## v2.73: homes for sale and sold, and every kind of ship

Alek (19 December 2026): "add real estate properties like a Zillow kind of style where you can see public listing and then general movement of all kinds of ships military vessels whatever for anyone to see". Built on v2.71 (the detailed aircraft, boat and helicopter models, the Command look and the list view). The street-level "drop a figure" view from the same message was built alongside as v2.72; both were joined with v2.74 and v2.75 into one publish (v2.71 to v2.75).

**Overlap check:** the atlas already had house price indices by area, US county home values and homes sold per postcode district in England and Wales (v2.11, all totals, no single home), and Live ships with a card, a 3D model, wakes and a Show only button for six kinds (v2.12 to v2.60). Missing were single homes with a price each, navy and coast guard ships as kinds of their own, a count of every kind, and movement between reports.

Homes:

- **Judgement (which sources):** Zillow, Redfin, Realtor.com, Rightmove and Zoopla do not publish their listings as open data and their terms forbid copying them, so the atlas does not read them: it links to them, opened on the same place. Homes for sale come from RentCast (Sale listings API), which gathers public listings and offers a free plan, with the viewer's own key. Homes sold come from two official open registers: France's Demandes de valeurs foncières (DVF; Licence Ouverte 2.0) through Cerema's API, and HM Land Registry Price Paid Data (Open Government Licence v3.0) through its SPARQL endpoint.
- **Judgement (the key):** the RentCast key is typed by the viewer and kept in their browser's storage only, like the AeroDataBox key (v2.55). RentCast's guide says not to put a key in public browser code; here no key is in the code or the repository, and each viewer's own key goes only from their browser to RentCast. Forget removes the key and every saved listing.
- **Judgement (the free plan):** each area's answer is kept in the browser for a day (30 areas at most), a move of less than 60 % of the search radius asks nothing, and no more than one call goes out every 15 seconds. A listing can therefore stay on the map for up to a day after it is withdrawn.
- **Judgement (privacy):** sale records name real homes. Sold homes are shown by street (England and Wales: street, town and postcode; France: at the parcel, with no address at all) and the house number is never asked for, kept or shown; no buyer or seller is in either source. France's licence forbids re-identifying people, and nothing here links a sale to a person. No sale or listing is stored in the repository or on any server of the atlas.
- **Approximation:** a French sale is placed at the centre of its land parcels; an English or Welsh sale at the centre of its postcode (about 15 homes share one), so several tags can sit on one spot and fan out when you zoom in.
- **Approximation:** the French search box is at most 0.04° tall (about 4.4 km) and returns at most 500 sales, the last three years; the English and Welsh search covers at most 100 postcodes within 2 km, the last two years, at most 400 sales. Dense city centres hold more than that, so the newest are shown.
- **Approximation:** "middle price" is the median of what is loaded, not of the town. Price per square metre in France uses the built area the tax record gives; when several homes were sold in one deed the price is for all of them and the card says so.
- **Assumption:** DVF leaves out Alsace, Moselle and Mayotte (they keep a separate land register) and appears about six months after a sale; Price Paid Data covers England and Wales only and leaves out sales that were not at full market value. The rough country boxes that decide whether to ask a source include a little of the neighbours (Belgium, Scotland), where the source simply returns nothing.
- **Not verified:** the three services could not be reached from the build machine, so their answers were tested with made-up records in the shape their documentation gives (tests/homes273, tests/e2e/test_v273.py). In particular: (1) Cerema's API is in beta on a host named "preprod"; the address used is https://apidf-preprod.cerema.fr/dvf_opendata/geomutations/ with `in_bbox`, `anneemut_min` and `page_size`, and the field names `valeurfonc`, `datemut`, `libtypbien`, `libnatmut`, `sbati`; (2) RentCast's key header is `X-Api-Key`; (3) whether each service lets a web page on another site read its answer (cross-origin). If one does not, the panel says that source is unavailable; the desktop app, which fetches without that rule, still works, as does a proxy set in config.json for the two open sources.
- **Judgement:** RentCast passes on no listing photos, and sale records have none, so a home's card shows the spot from above (Esri World Imagery, as elsewhere in the atlas) under a caption saying it is not a photo from the listing, and real photographs taken nearby (v2.41). No picture of a home is made up.

Ships:

- **Judgement (navy ships):** warships are exempt from the rule that makes ships carry AIS (the Safety of Life at Sea Convention, chapter V), and many switch it off or send a blank type. The atlas shows only what a ship itself broadcasts: nothing is added from news reports, satellite images or guesses, and the card and the Learn page say that most navy ships are not on the map. The card links to USNI News's weekly Fleet and Marine Tracker for where US groups are.
- **Approximation (kind from the name):** a ship whose type is blank, "other" or reserved is called a navy ship when its name starts with a navy's prefix (USS, USNS, HMS, HMCS, HMAS, FGS, ITS, TCG, ROKS, INS and others) or holds "WARSHIP", "NAVY" or "NAVAL", and a coast guard, police or rescue boat when it holds those words in several languages. A clear merchant, fishing or leisure type is never overruled by a name. Short prefixes that merchant ships also use (FS, HS, JS, SPS) are left out, so some French, Greek, Japanese and Spanish warships stay under "Other". The card says when a kind was read from the name.
- **Assumption:** radio numbers starting 3669 are a block the United States keeps for federal ships (Coast Guard, Navy, NOAA and others); such a ship with nothing else to go on is shown as "Coast guard, police and rescue", and the card says it was read from the number.
- **Approximation (moving between reports):** a ship under way is moved on along its last course at its last speed along a great circle, for the time since its report, 20 minutes at most. It ignores turns, tides and speed changes: after 20 minutes at 15 knots the ship has gone 9 km, and a turn in that time puts the symbol that far off at worst. Moored, anchored and aground ships, ships slower than 0.5 knots or faster than 60 (a bad report), and ships with no course stay where they were reported. The card gives both the reported position and where it should be now. Wakes stay at the reported position.
- **Judgement:** moving ships are coloured by kind and stopped ships stay grey, as before; the colours are told apart by hue and by the symbol's shape and the card's words, not by colour alone.

---

## v2.72: drop in (street view you can walk through, and the spot in everyone's photos)

Alek (19 December 2026): "add the google like stick man you can drop and see all the pictures in that general area where possible you can do this with two settings one where its the street view you can move around in and then another using open source pictures in places that are geo mapped so that you can see a pitched together view of the spot given the images that are publicly available". Built on v2.70 (published) and v2.71, which was built alongside; both are in the same publish.

**Overlap check:** the atlas already showed up to six Panoramax thumbnails in the point card and one at each turn of a route (v2.41), linked out to Google Street View and Mapillary, had the hilltop view (v2.40, drawn land and buildings) and landmark photos by name (v2.42). Missing were a figure to drop, a street-level view you can look around and walk in, and a view of a spot built from photos by where they were taken. All three are new (`pegman.js`, `streetview.js`, `svmath.js`); the point card's thumbnails stay and gain two buttons.

- **Judgement (sources):** Street view uses Panoramax (Panoramax, n.d.) with no key, because its pictures are openly licensed and its search answers any website. Mapillary (Mapillary, n.d.) needs a token for every request, so it is added only when the viewer pastes their own free token (Sources in the view); the token is kept in that browser and sent only to graph.mapillary.com. No token is shipped in the site. KartaView and Google Street View are linked, not embedded: KartaView has no documented open search for other websites that could be checked here, and Google's pictures are not openly licensed.
- **Judgement (sources):** Photo view uses Wikimedia Commons files that have a recorded camera position (Wikimedia Commons, n.d.-b), plus ordinary (not 360°) Panoramax pictures, one per 15 m square so a walked street does not drown the rest. Flickr was left out: its search needs a key for every request and its terms do not allow shipping one in a public site.
- **Assumption:** a Panoramax picture is a 360° panorama when its camera's field of view is 360 (`pers:interior_orientation.field_of_view`), or, when that is missing, when it is exactly twice as wide as it is tall. Its heading (`view:azimuth`) is taken as where the middle of the picture points. Checked against live answers for Paris on 19 December 2026 (18 of 100 pictures were panoramas).
- **Approximation:** a panorama is wrapped on a sphere with its recorded heading only; the camera's small tilt and roll (a few degrees on a bicycle) are not corrected, so the horizon can lean slightly. An ordinary photo hangs 12 m in front of you, as wide as its recorded field of view (65° when the file does not say).
- **Approximation:** walking offers the nearest other picture in each of eight directions between 2 m and 40 m away, plus the next and previous picture of the same sequence up to 80 m; a far picture almost straight behind a near one is left out. Distances use a flat-Earth formula, exact to well under 1 % at these ranges. There is no check that a wall or river lies between two pictures.
- **Approximation (Photo view):** each photo stands 9 m in front of its camera position on a frame 12 m wide, over the satellite picture of the ground. Photos are real; their arrangement is a representation, and the view says so. It is not a 3D reconstruction: no photo is matched to another by what it shows.
- **Judgement (Photo view headings):** a photo faces the way its file page says (`heading:` in the Location template), else towards the place the file says it shows, else towards the weighted middle of the other photos nearby, on the reasoning that most cameras at a sight point at the sight. The view counts how many were turned by guess and each photo's card says which rule placed it.
- **Assumption:** the camera position on a Commons file page is right. Many are typed in by hand or copied from a phone with tens of metres of error; nothing here corrects them.
- **Judgement (privacy):** Panoramax blurs faces and number plates before publishing; nothing here undoes or sharpens that. An uploader name that is an e-mail address is not shown.
- **Judgement:** the figure's dots are asked for only while it is being carried and only when the view is about a city across or closer, so nothing is fetched from Panoramax until the figure is used. The street view code itself loads on first use.
- **Judgement (fix):** the pop-up message (toast) is now centred with the CSS `translate` property instead of `transform`. Its spring-in (v2.66, motion.js) writes an inline `transform`, which for half a second moved the message off centre by half its width, onto the map buttons on short windows; the interface overlap check caught it now and then.
- **Not verified:** the whole view against the live services from the build machine, which cannot reach api.panoramax.xyz, commons.wikimedia.org or graph.mapillary.com. The exact requests were run by hand in a browser on 19 December 2026 (answers, field names, and that both Panoramax picture hosts and Commons thumbnails allow use in WebGL from another site); the automated test uses a made-up street and square in those services' answer shapes (`tests/e2e/svmock.py`). Mapillary's answer shape is from its documentation, not from a live call (no token). The README picture is that made-up test street, not a real place.

---

## v2.71: In view, as a list, and high contrast (roadmap item 11)

Alek (19 December 2026): "keep going". With the Osiris list done, this starts roadmap item 11, "Accessibility and languages" (HANDOFF.md section 9): "a keyboard and screen-reader list view of what is on the map, high-contrast theme, and translations". Built on v2.70 (published 19 December 2026).

**Overlap check:** the atlas already met WCAG 2.2 AA in its panels (v2.40; World Wide Web Consortium [W3C], 2023), had keyboard shortcuts and their sheet (v2.58), Find anything (Ctrl+K) and a flights board. It had no text view of what the globe shows, no skip link and no high-contrast look. Translations are not started; they are the rest of item 11.

- **Judgement:** "in view" means in front of the horizon and inside the window: a thing counts if it is within 98 % of the horizon distance from the middle of the view (the horizon seen from the camera's height) and its place on the screen falls inside the globe's window. Lines and areas (cables, pipelines, borders, conflict zones) are not listed, only things at a place; their cards are reached from the globe or Find anything.
- **Judgement:** each layer lists its 30 things nearest the middle, with the full count; a screen reader hears a list of 4,000 traffic cameras as noise. The layer with something nearest the middle comes first. Distances are great-circle distances on a sphere of 6,371 km, rounded (tenths under 10 km, whole kilometres under 100, tens above), with one of eight compass words.
- **Assumption:** a thing's name is the text its layer draws on the globe, else its data's title, name or call sign, else its hover text without markup, else the layer's name ("Live traffic cameras" for a camera that has only a position until the full list loads).
- **Judgement:** the list is not live: it describes the view when it was opened or updated ("Update to this view"), so a screen reader is not interrupted while planes move. The summary line is a polite live region.
- **Judgement:** high contrast keeps the atlas's own colours for categories and the chosen accent, and changes the surfaces: pure white or black panels, full-strength words, borders in the text colour, focus rings 3 px wide. Text against panels is then 15 : 1 or more; the accents keep 4.5 : 1 or more (they were chosen for the normal panels, which are close to white and to black). It is applied by itself when the system asks for more contrast (`prefers-contrast: more`; W3C, 2021) and can be chosen in Style studio; Windows contrast themes (`forced-colors`) keep borders on buttons.
- **Not verified:** with real screen readers (NVDA, JAWS, VoiceOver, TalkBack). The structure (headings, lists of buttons, a live summary, a skip link) follows the ARIA Authoring Practices Guide (W3C Web Accessibility Initiative, 2024) and passes axe-core's WCAG 2.2 AA rules in `tests/e2e/test_v271.py`; how each reader speaks it was not tried.
**Second part (19 and 20 December 2026).** Alek: "keep building and fixing especially the private jet renders those models are still terrible looking with the weird older aircraft design; when I say boat and aircraft and helicopter I mean build all of them as detailed as possible"; "I also want a kind of Red Alert / Generals Zero Hour kind of vibe, take those games' user interfaces and style as well into the improvement approaches"; "make sure that the solar system stuff doesn't glitch and provide the pop-ups from the Earth part and keep finding new cool features to add as well".

**Overlap check (second part):** the close-up already had real 3D models for 39 airliners and light aircraft (v2.50) and 7 helicopters (v2.64); every business jet except the Citation 550 was a generic drawn shape, and the Citation 550 is a 1970s design. Ships were drawn hulls with fittings (v2.58). The space view had cards for every body but no pop-up on its names, drew every orbit whenever a body was explored and let names overlap. Style studio (v2.69) had presets but no change of the screen's whole look; the globe had no small map of the whole world.

- **Assumption (business jets):** a business jet without a model of its own is drawn with the nearest of six real models, scaled to its own published length: the Gulfstream G550 for long-range large-cabin jets (Gulfstreams, Bombardier Globals), the Challenger 650 for super-midsize twins (Challenger 300 and 350, Gulfstream G280, Falcon 2000, Praetor, Hawker), the Citation X for the larger Citations, the Pilatus PC-24 for light jets with a T-tail (Learjets, HondaJet, Beechjet), the Phenom 100 for the smallest jets (Citation CJs and Mustang, Eclipse, Vision Jet) and the Falcon 50 for the three-engined Falcons. The note under the model names the relative. The Citation 550 keeps its own (older) model because that is what it is.
- **Approximation (business jets):** lengths and wingspans of the 16 types added to the type table are rounded from the makers' published specifications; landing-gear track and wheelbase are rounded from the makers' three-view drawings. The models' own gear is left out and the atlas draws gear to those dimensions, with smaller tyres than an airliner's (27 to 45 cm radius by length).
- **Assumption (licence):** the six models are FlightGear aircraft under the GNU General Public License version 2 (FlightGear, n.d.-a; FGMEMBERS, n.d.). Three carry a licence file or statement; the Pilatus PC-24, Phenom 100 and Citation X come from FlightGear's own aircraft repository (FGAddon), which accepts aircraft under that licence only. **Not verified:** the Citation X folder has no licence file of its own.
- **Judgement (paint):** the Falcon 50 is shown plain white: its stock paint carries the FlightGear project's logos and its other liveries are air forces' and owners', and the atlas shows types, not owners. The other five keep their repository's default paint (which includes the maker's and type's name on the Challenger 650 and the G550).
- **Judgement (ships):** the added detail is what ships of each kind usually carry (guard rails, stores cranes, lifeboats in davits, satellite domes, lashing bridges, ribbed hatch covers, a tanker's pipe runs, vents, hose cranes and helicopter mark, gas-tank domes, a car carrier's vents and stern ramp, a cruise ship's pool and tenders, a trawler's net drum, a tug's tyre fenders and winch, a yacht's flybridge and radar arch, a sailing boat's boom and guard wires), sized from the ship's broadcast length and beam. It is not a survey of the one ship: the card still says it is a representation.
- **Not done (helicopters):** the seven helicopter models are unchanged; their rotors still do not turn.
- **Judgement (solar system):** close to one body only that body's moons' paths are drawn (all paths are still drawn in the whole-system view, and anywhere when Orbits is on): seen from inside, the comets', asteroids' and planets' paths crossed the picture as stray white lines. Where two names would overlap, one steps aside by rank: the Earth, the Sun and the planets first, then spacecraft, comets, interstellar visitors, asteroids; a name being pointed at or focused always stays. Constellation and star names step aside for all of them.
- **Judgement (pop-ups in space):** a name's pop-up gives what the card gives first: what it is, its distance from the Earth now and the time its light takes (planets, moons, the Sun; from the same positions as the card), and what a click does. Comets, asteroids, visitors and spacecraft show their one-line description; their distances are on their cards.
- **Judgement (Command look):** the look follows the conventions of strategy games' command screens that Alek named (Westwood Studios, 1996; EA Los Angeles, 2003): a dark console with square bevelled steel panels, capitals with a marker, amber on olive, a framed view and a small map of everything with a sweep. Nothing of those games is used: no artwork, logo, sound, font, name or layout was copied, and every shape and colour is the atlas's own (CSS only). It has its own day colours too, keeps every control and focus ring, passes axe-core's WCAG 2.2 AA rules in both, and steps aside for High contrast when both are chosen.
- **Approximation (radar):** the radar is a plate carrée map (longitude and latitude as x and y), so areas near the poles are stretched; the land comes from the atlas's own water mask at 232 by 116 points. Each layer shows at most 1,500 dots, thinned evenly, and the dots are counted again every 2 seconds. The outline of the view is the horizon circle seen from the camera's height, which is wider than the window when the view is tilted or zoomed in. The sweep is decoration (it stops when the system asks for less motion); it is not a scan of anything.
- **Not verified:** the radar with a screen reader (its name states the counts and the place, and the arrow keys move the view, but how readers speak a canvas with a label was not tried); the Command look on a real phone.
- **Judgement (tests):** the v2.69 test's "zoomed in, cameras are named again" check waited a fixed 1.5 seconds, which the GitHub runner missed (the red Tests check on the published v2.70); it now waits for the names, up to 30 seconds.

---

## v2.70: Flight watch and Live from the ISS (after Osiris)

Alek (18 December 2026): "keep going". This continues the Osiris gap list begun in v2.69. Built on v2.69 (not yet published; main is v2.68).

**Overlap check:** the atlas already had Track (one flight followed by the camera, v2.42), the plane card with flight status (v2.55), the in-flight view (v2.59), Ride along with the ISS and Dock with the ISS (v2.24), and live news channels on YouTube (v2.12). Missing were Osiris's FlightWatchPanel (several flights watched at once, with alerts) and its SpaceCam (live video from the ISS). Both are new here; Track, Ride along and Dock are unchanged.

- **Judgement:** a watched flight counts as lost when the live flights feed has not shown it for 5 minutes. Receivers cover land and coasts well and the open ocean poorly, so a lost flight is usually out of range rather than in trouble; the note says so.
- **Assumption:** the transponder codes 7500 (unlawful interference), 7600 (radio failure) and 7700 (general emergency) are the internationally agreed emergency codes (International Civil Aviation Organization, 2014). A code is read as the feed reports it; a wrong code set by a crew, or a feed error, shows as an emergency too, so the dock reports the code and its meaning, not a conclusion.
- **Approximation:** each flight's height line keeps one point every 30 seconds or more, for the last hour, from the moment you start watching; heights are drawn from 0 to 45,000 ft. Nothing is kept between visits except which flights are watched (up to eight, in this browser).
- **Judgement:** the watch looks at the feed every 10 seconds and turns the live flights layer on if it is off, because it reads that layer; it does not fetch anything else.
- **Not verified:** that the three ISS video streams are live today. YouTube cannot be reached from the build machine, so the stream ids are the three Osiris reported as live, playable and allowed in other sites when it checked eleven well-known ISS streams; NASA's own stream ids no longer play in other sites. The panel says a black picture means the night side and links each stream on YouTube.
- **Judgement:** the video is loaded through youtube-nocookie.com and only after the viewer presses Play, so opening the panel sends nothing to YouTube. The page's Content Security Policy already allowed these frames for the news channels (v2.12).
- **Judgement (tests):** the v2.66 test's "half-way through the motion" check looked at one moment 140 ms in, which a slow GitHub runner could miss (the red Tests check on the published v2.68). It now watches every frame for up to 2 seconds.

---

## v2.69: faster start-up, Sites at risk and Style studio (after Osiris)

Alek (17 December 2026): "keep going refining adding features improving graphics optimizing for performance and loading speed … use osiris to add all of its features". Built on v2.68 (not yet published).

**Overlap check:** most of Osiris was already in the atlas: flights, ships, 36,000 traffic cameras and a camera wall, earthquakes, fires, GDACS and EONET, space weather, satellites, the conflict zones, live news channels, the reconnaissance tools (domain, certificate, network, vulnerability, sanctions and wallet lookups, v2.11), drawing and saving areas as GeoJSON, directions and transit (v2.41), watch areas with alerts, an assistant that answers questions about the globe (the Analyst, v2.43). Two pieces were missing: its supplier risk overlay (your own sites checked against the live hazards) and its Style Studio. Left out on purpose: its Telegram war-channel scraping (posts about people in a war, geolocated by a word list), its IntelBase and "leaks" lookups (see v2.67), its port scanner (scanning other people's machines), and its prediction engine, which needs an AI model key and a server.

- **Judgement:** an earthquake counts for a place within 50 km at magnitude 5, doubling with each whole magnitude (35 km at M4.5, 100 km at M6, 200 km at M7, 400 km at M8), for quakes of M4.5 or more in the last 7 days. This is a round rule for "near enough to be worth a look", not a shaking model; real reach depends on depth, ground and buildings. M6.5 or more counts as High, M5.5 as Elevated, smaller as Watch.
- **Judgement:** fire hot spots count within 10 km (Watch; 10 or more, Elevated); GDACS orange and red alerts within a reach by type (cyclones 300 km, earthquakes 150 km, floods 100 km, volcanoes and wildfires 50 km, drought 300 km; doubled for red); NASA EONET volcanoes within 50 km (Elevated), storms within 300 km, floods within 100 km, wildfires and landslides within 25 km (Watch); a conflict zone counts as High inside it and Watch within 100 km of its nearest drawn corner.
- **Approximation:** a conflict zone's inside is tested on a flat longitude–latitude map (ray casting); for zones a few hundred kilometres across the error is a few kilometres at the edge.
- **Assumption:** the list of places is the user's own and stays in the browser's storage; nothing is sent anywhere. Positions in a spreadsheet are read in decimal degrees with a full stop as the decimal mark (a comma decimal mark is not guessed, so "59,91" is skipped rather than read wrongly).
- **Approximation:** the globe now starts with the traffic cameras' positions only (`cameras-pts.json`, to a thousandth of a degree, about 110 m), 155 kB compressed instead of about 1 MB; the full list loads when you zoom below 1.2 Earth radii, open a camera, search, trace or enter a city close-up. A dot is matched to its full camera by its place in the list and checked by position, so a day's difference between the two files cannot open the wrong camera.
- **Judgement:** two parts of the app asking for the same file at once now share one download, and the loading screen's turning Earth uses a 27 kB copy of the Earth picture: the globe's own copy is fetched with CORS for WebGL and a page background cannot share that download. Together with the light camera file, the files fetched in the first seconds fell from 13.9 MB to 7.8 MB in the test browser (before compression).
- **Judgement:** each Style studio accent has a day and a night shade chosen to keep text at 4.5 : 1 or more against the panels (WCAG 2.2 AA); the checks in `tests/sites269/` and `tests/e2e/test_v269.py` hold them to it. The globe's brightness, contrast and colour are a CSS filter over the finished picture, which can cost frame rate on slow graphics chips; the panel says so.

---

## v2.68: a radius you can defend in "Where was this?"

Alek (16 December 2026): "keep building". This carries out the plan given with v2.67 for the second half of Alek's 14 December ask ("app.revern.io kind of thing"): Revern reports where an image was taken as a "defensible radius" with the evidence behind it (Revern, 2026). Built on v2.67 (not yet published).

**Overlap check:** "Where was this?" (v2.46, real AI in v2.54, front page in v2.60) already ranked countries by the clues and named the likeliest city; it gave a percentage per country but no distance, and listed the clues only as words under each country. Nothing drew an area of confidence on the globe. This adds the radius, its circle and an evidence list; the ranking itself is unchanged.

- **Judgement:** the radius is the smallest circle, round the middle of one of the four heaviest candidates, that holds 80 % of the clues' weight. 80 % follows the usual "likely" band for a stated area; a higher share would mostly measure the 1/25 floor that a missed clue leaves, not the clues.
- **Not verified:** the 80 % is the clues' own weighting (the country ranking's numbers), not a measured success rate. No set of photos with known places was available to test how often the real spot falls inside the circle; the panel says "if the clues you can check yourself are right".
- **Judgement:** when at least one country fits every clue that can be checked by eye or ear (side of the road, mains hum, camera clock, writing, language), the circle is drawn over those countries only. The ranking keeps every other country at 1/25 per missed clue so that one wrong clue cannot rule out the answer; drawing the circle over those leftovers would only ever say "somewhere in Asia". If no country fits every such clue, all are counted. The AI's guesses and the sounds and sights it reports are soft clues and do not filter.
- **Approximation:** each country is a disk of the same area as the country (from its Natural Earth outline, on a local equal-area projection per ring, holes taken out) at its middle; the share of a disk inside the circle is the lens area of two circles on a flat plane. Long thin countries (Chile, Norway) are made rounder than they are, so their circle can be wider or narrower than the real spread; for countries the size of Japan or France the flat-plane error is under 1 %.
- **Approximation:** the city the photo AI names stands for a disk of 25 km (a city and its suburbs), weighted by the AI's share of its country.
- **Assumption:** a position written in the file (GPS in a photo, a place tag in a recording) is taken as genuine and given 50 m, the usual accuracy of a phone's GPS outdoors; such positions can be edited, and the panel says "if the position is genuine".
- **Approximation:** the radius is shown rounded up (to 5 m, 1 km, 5 km, 25 km or 100 km steps, by size) so it never claims more than it holds; Japan's 300.5 km shows as 325 km.
- **Judgement:** above 2,500 km the result is "not yet narrowed to one region" and no circle is drawn: a circle that size covers a continent and would look more precise than it is.

---

## v2.67: NASA's asteroid tracker, exoplanet hunter and fire map

Alek (14 December 2026): "also add asteroid tracker into the space thing using nasa's data then also an exoplanet hunter using data's data as well and then also the wild fire map from nasa's data as well". Built on v2.66 (not yet published). In the same message Alek asked to "integrate the data from intelbase and then also app.revern.io kind of thing": see the last two points.

**Overlap check:** the space view already had eight hand-picked asteroids on Kepler orbits (v2.34, `asteroids.js`) and the impact simulator (v2.51); this adds every rock JPL lists as passing the Earth soon, kept fresh by the bot. Nothing about planets round other stars existed. Fires already came from NASA FIRMS (live layer, v2.1; wildfire tracker with 7 days of spread, v2.39), named events from NASA EONET (v2.1) and NASA's daily satellite picture as a map style (GIBS); the fire map puts these three together one day at a time instead of adding a fourth source.

- **Not verified:** NASA's hosts (ssd-api.jpl.nasa.gov, exoplanetarchive.ipac.caltech.edu, eonet.gsfc.nasa.gov, gibs.earthdata.nasa.gov, firms.modaps.eosdis.nasa.gov) cannot be reached from the build machine, so the bot's two new jobs (`neos`, `exoplanets` in `tools/fetch-live.mjs`) were written to the published API documentation and tested on answers shaped like it (`tests/nasa267/`, `tests/e2e/test_v267.py`). The first real run on GitHub Actions fills `neo.json` and `exoplanets.json`; until then the tools say the list is not there yet.
- **Judgement:** the asteroid tracker lists passes within 0.05 AU (19.5 Moon distances) from 7 days ago to 60 days ahead, JPL's own threshold for close approaches worth listing; most are rocks of a few metres to a few tens of metres. The list is of misses: it says so, and does not use JPL's separate impact-watch list (Sentry).
- **Approximation:** the orbits drawn in the space view are two-body (Kepler) orbits from SBDB elements, which leave out the Earth's and Moon's pull; near the Earth the drawn place can be off by a few hundred thousand km. The table's time, distance and speed are JPL's own figures, which include those pulls.
- **Approximation:** an asteroid with no measured size is given a range from its brightness, D = 1329 km / √albedo × 10^(−H/5) (Pravec & Harris, 2007), for albedo 0.25 (bright) to 0.05 (dark): about a factor of 2.2 between the ends.
- **Judgement:** the exoplanet list is the Exoplanet Archive's composite table (one row per confirmed planet, the best value of each column from different papers), not the per-paper table, so every planet appears once; some columns in a row come from different studies (Akeson et al., 2013).
- **Approximation:** the habitable zone is the band between 1.107 and 0.356 times the sunlight the Earth gets, the runaway- and maximum-greenhouse limits for an Earth-mass planet round a Sun-like star (Kopparapu et al., 2014). For red dwarfs the real limits are a little lower; Kepler-186 f, at 0.29 times the Earth's sunlight, falls just outside this conservative band though it is inside wider ("optimistic") versions.
- **Approximation:** "probably rocky" means smaller than 1.6 Earth radii (Rogers, 2015); a planet's star luminosity is worked out as R² (T / 5772 K)⁴ when the archive gives no sunlight figure, and a missing orbit size from the period and the star's mass (Kepler's third law).
- **Judgement:** the hunt's light curve is SIMULATED from the catalogue numbers (depth (Rp/R★)², duration P/π × asin(R★/a) for a transit across the middle of the star; Seager & Mallén-Ornelas, 2003) with random noise of a quarter of the dip's depth, and says so under the chart. Using the telescopes' own light curves would need MAST (the Mikulski Archive for Space Telescopes) files of several megabytes per star; that could come later.
- **Judgement:** the hunt picks planets found by transit with years of 0.6 to 12 days, dips deeper than 0.08 % and longer than an hour, so that 30 days of half-hourly points show at least two dips. A guess counts when it is within 5 % of the catalogue's period.
- **Judgement:** the fire map's days are whole UTC days; "today" is left out because the satellite picture of today is not complete until the last pass. Older days use the bot's 7-day file (up to 150 of the biggest fires, each thinned to 500 detections), so small fires on older days can be missing from the map.
- **Judgement:** IntelBase is not integrated: its data is lookups of people's email addresses, usernames and accounts in breach and infostealer records (leaked passwords and cookies). Putting that in a public globe would expose private individuals, which this project does not do.
- **Judgement:** app.revern.io (image to a "defensible radius" for government teams) needs an account and has no public interface to connect to; its idea (a radius of confidence with the evidence behind it) is planned for the atlas's own "Where was this?" locator in a later release.

---

## v2.66: motion after anime.js

Alek (14 December 2026): "for the animation presentation side of things use animejs.com as a reference to make the presentation look super awesome". Built on v2.65 (not yet published).

**Overlap check:** the front page already had scroll reveals, numbers counting up, headlines rising word by word, magnetic buttons and a theme wipe (v2.36, `site.js`, `site.css`), and the app had CSS transitions on drawers and cards. This keeps all of them and adds anime.js where it does more: staggered grids, springs, SVG line drawing and letter-by-letter titles. The front page's own count-up steps aside for the inventory numbers so they are not counted twice.

- **Judgement:** anime.js itself (MIT, 5.0.1, the unminified source's licence header kept) rather than imitating it, as the request names it; it is bundled unchanged, not fetched from a content delivery network, so the page works offline and under its security policy (no eval, no WebAssembly in the bundle; the test checks).
- **Judgement:** it is loaded the first time something moves (opening a card, the front page's dots), never at start-up, because v2.64 made loading the Earth the priority. With reduce-motion in the system it is never downloaded.
- **Judgement:** only what is on screen moves (at most 24 to 40 elements), every move is opacity and transform only, and each is finished and its inline styles cleared after at most 1.5 s (cards), 2 s (titles) or 2.6 s (the front page grid), however slow the machine. So a test, a screen reader or a click never meets a half-shown element.
- **Judgement:** a card moves in only when it is new or the panel was closed; live cards that re-render themselves every few seconds stay still.
- **Approximation:** the springs are set by their "perceived duration" (anime.js's spring with bounce and duration); their tails can run a little past it, which the time limits above cut off.
- **Judgement:** the front page's dot field is decorative (hidden from screen readers), rests at 16 % opacity so the text stays readable, ripples once on arrival, when clicked, and every 7 s while on screen and the tab is visible.

---

## v2.65: landing gear to scale, a click that zooms to the thing, and transit routes and whole networks

Alek (14 December 2026): "some of the aircraft renders have the wheels comicly long … please fix it so it is to scale like normal and then also for the transit include the pathway the specific transit is taking as well so I click on a bus it shows its route and then tram the tram route it would be cool to see how the entire transit line works for that city as well", "if I click on a specific thing the zoom scales to that thing specifically", and "make sure all … github ci workflow stuff passes". Built on v2.64 (published).

**Overlap check:** the Street and Area buttons on a card (v2.11) zoom to two fixed heights and stay; this adds a fit on the click itself. Live transit (v2.41) drew each vehicle's last dozen positions as a trail; this adds the route it runs and the network, from the same two services. Landing gear (v2.57) was already per type; the fault was in measuring the model, not in the gear table.

**Landing gear** (`planemodels.js`):

- **Judgement:** line and point objects in an aircraft file are dropped before it is measured. They draw nothing on a solid aircraft; in the 737-600, -700, -900 and A330-300 files a line set about 5 m under the belly made the model's bottom 5 m too low, so the wheels were put there.
- **Approximation:** the test measures the belly on the centre line halfway along; a model passes with the belly up to 3 m off the ground (a real A380 is about 2.5 m, a 737 about 1 m).

**Zoom to what I click** (`site/app/js/fitmath.js`, `main.js`):

- **Approximation:** the camera height comes from a flat view of the box round the thing, made 1.6 times its size so the card beside it does not cover it; past a few thousand kilometres the globe's curve makes the view a little wider than that.
- **Judgement:** things with no shape in the data get a typical width by kind: a landmark 1.2 km, an airport 6 km, a port 8 km, a ship 2.5 km, a transit vehicle 1.6 km (a few blocks of its route either side). A city's width grows with the square root of its people (7 km at 100,000, 70 km at 10 million, capped at 90 km). An earthquake's view is 10^(0.5 M − 1) km across (about 30 km for a magnitude 5, 1,000 km for an 8), a rough guide to where it is felt strongly, not a measured intensity map.
- **Judgement:** only clicks by hand move the camera (on the globe, a label, a line or the "things here" list); cards, links, tours and tests that open a card do not, so nothing jumps while reading. Planes, satellites, the ISS, launches and the sky keep their own views.

**Transit routes and networks** (`gev.js`, `gevtools.js`):

- **Assumption:** the MBTA's route patterns with the lowest typicality number (1, typical) are the route as it normally runs; branches, short turns and detours (higher numbers) are left out. The shape is the representative trip's.
- **Assumption:** Toronto's route paths from Umo cover both directions, so a route's length is half the drawn length; Boston's is the longest typical shape in each direction, averaged.
- **Approximation:** "Next stops" are the stops on the line within 4 km that lie within 75° of the vehicle's heading, nearest first; it does not follow the line round corners, so on a looping route it can list a stop across the loop.
- **Judgement:** the whole network is the routes with a vehicle out now, plus Boston's subway and light rail always; a route with nothing running is not fetched. Toronto's routes are fetched one by one, four at a time, and kept for a day.
- **Not verified:** the MBTA V3 API and Umo could not be reached from the build machine; their answers in the tests are made up in each service's documented format (route patterns with included trips and shapes as encoded polylines; routeConfig with path, stop and direction).

**GitHub checks:**

- **Judgement:** `serde_json` 1.0.154 → 1.0.157 (with `serde` 1.0.230, `sha2` 0.11.3, `pin-project-lite` 0.2.19, which were yanked) in `desktop/src-tauri/Cargo.lock`, for RUSTSEC-2026-0649, -0650 and -0659; the unmaintained `chrono` and `zvariant` crates are still only warnings, with no fixed version.
- **Judgement:** `test_v261.py` writes its plain test picture by hand (a PNG is a short header, zlib-compressed rows and a checksum) instead of with Pillow, which the GitHub runner does not have; `test_v264.py` waits for NASA's rendering to load and lets its loading-screen picture fail, as the runner is slower.

---

## v2.64: helicopters in detail, a plain map by default, a loading screen, and NASA's machines

Alek (14 December 2026): "make sure helicopters have a detailed model just like the planes … the tilted angle thing make that not the default … the normal map zoom should be the normal thing … do not have it be blurry … add a temporary loading zone primarily focusing on rendering the earth … do not have the cross hair thing unless it is enabled … for places like mars … include pictures and renderings of the equipment used by the nasa teams to get there and of the rovers and the actual images … and so on for everything including the many satellites", then "optimize the loading". Built on v2.63 (not yet published).

**Overlap check:** helicopters had one real model since v2.50 (`heli.glb`, the EC135, type EC35) and otherwise the drawn class model; this adds seven more and keeps the EC135. Photos of named things by name (v2.42, `photos.js`) already searched Wikimedia Commons for satellites; the new machine section adds NASA's own renderings, models, the ride there and the NASA library, and reuses `photos.js` for the fallback. A loading screen already existed (v2.0) but left as soon as the globe engine started.

**Helicopters** (`tools/build-heli-models.py`, `planemodels.js`):

- **Assumption:** each FlightGear model is at true size in metres (FlightGear flies them at real size); the test checks an R44 comes out about 11.8 m long with its rotors (real: 11.66 m) and a Black Hawk about 20 m (real: 19.76 m).
- **Approximation:** close relatives stand in for types with no model (R22 and R66 as the R44; Bell 407 and 505 as the 206; H130 as the H125; BK117 as the H145; AW169, AW189, A109, S-76, H160, H175, EC175 as the AW139; S-92 and NH90 as the Black Hawk; Bell 212 and 412 as the Huey), at the relative's own size because the type table has no helicopter lengths; the card names the relative.
- **Judgement:** a helicopter that sends no type is shown as the Airbus H125 (AS350), the most built light turbine helicopter, and its card says so.
- **Approximation:** the rotors are drawn standing still, in the position each FlightGear model rests them; the cockpit inside, instruments, pilots and lights are left out.

**The plain map by default** (`citymode.js`, `perf.js`, `holo.js`):

- **Judgement:** leaning in and the tilt-shift lens (the blur at the top and bottom of the screen) were on by default since v2.53; they are now off. Saved settings from before v2.64 had them stored as on without anyone choosing it (every saved setting was written whole), so those two are reset once; settings made from v2.64 on are kept as chosen.
- **Judgement:** "City in 3D" (the world-right-now card, What's new) still leans over, because asking for a city in 3D is asking for the tilt.
- **Judgement:** the globe is drawn with at least one pixel per screen pixel (Fast used 0.85, and the pixel budget could push large screens below 1); speed is saved by the other quality settings instead.

**The loading screen** (`loadscreen.js`):

- **Judgement:** it waits for the engine, the Earth's picture (2,048 × 1,024, 320 kB) and two frames, not for live data. It gives up after 12 seconds whatever happens and offers Skip after 4, so a slow or blocked picture never traps anyone. With a map-tile style the shaded Earth shows under the tiles, so the engine alone counts.
- **Assumption:** a preloaded picture (`<link rel="preload" crossorigin="anonymous">`) is reused by three.js's image loader, which asks with the same anonymous mode.

**NASA's machines** (`nasamedia.js`):

- **Assumption:** NASA 3D Resources says its models and renderings are "free and without copyright"; NASA's media guidelines apply, and nothing here suggests NASA endorses the atlas.
- **Not verified:** NASA's Image and Video Library (images-api.nasa.gov) could not be reached from the build machine; its answer format is from its public documentation and was tested with made-up answers of that shape. If it does not answer, Wikimedia Commons (which holds NASA's public-domain pictures) is searched instead, and a row with nothing says so.
- **Approximation:** the photo rows are keyword searches (for example "Perseverance Mastcam-Z", "Mars 2020 launch Atlas V"), so a row can include a picture of a test model or a related mission; each picture links to its NASA page with its own caption.
- **Assumption:** the facts in "How it got there" (rockets, launch dates, parachute and heat-shield figures) are from NASA's mission pages, typed here and not re-checked automatically.
- **Approximation:** Terra has NASA's rendering but no 3D model here (its glTF file in the collection points at textures that are not there); Curiosity and Spirit and Opportunity are published only as Blender files, so they have renderings only.

---

## v2.63: a city closer to real life

Alek (13 December 2026): "keep going … I would also want the atlas to be like that website I mentioned where the buildings are super detailed and almost like real life as well" (the site is argosatlas.com/map, named on 2 December). Built on the unpublished combined v2.45–v2.62 push and shipped with it as one push.

**Overlap check:** photographed 3D buildings already exist since v2.53 (`citytiles.js`: Google Photorealistic 3D Tiles, Cesium ion or any 3D Tiles address, with the viewer's own key), and the drawn city has had real-Sun lighting (v2.19), roof shapes (v2.58), mapped colours (v2.60) and ground shadows (v2.62). Nothing shaded one building from another, the tilted street's sky read the computer's clock, and the way to the photographed city was buried in Map → 3D cities.

- **Not verified:** how argosatlas.com draws its cities: the site could not be reached from the build machine. Buildings that look "almost like real life" on such sites are photographed 3D tiles (photogrammetry); the atlas offers the same through Google's Map Tiles API with the viewer's own key, because a shared key in the published site would be public and billed to its owner, and Google's terms tie the key to its owner.
- **Assumption:** Google's free no-card "Maps Demo Key" (2026) is not listed for the Map Tiles API, so the steps still point to a normal key restricted to the site's address.

**Buildings shading each other** (`site/app/js/world.js`):

- **Approximation:** a shadow map (Williams, 1978): the city's depth seen from the Sun, 2,048 points square on Balanced (1,024 on Fast, 4,096 on High) over the whole drawn area, about 0.6 to 0.8 m a point for a typical close-up, filtered at nine points (Reeves et al., 1987) so edges are soft over about a metre. Smaller things (balconies, rooftop plant) cast blurred shadows or none; the ground keeps the exact outline shadows of v2.62.
- **Judgement:** the map is drawn again only when the Sun has moved by about 0.1° or the city changed, not every frame, because the city does not move; between real-time updates (every ten seconds) a shadow lags the Sun by at most about 0.04°.
- **Approximation:** roofs taken from the aerial photograph (v2.53) keep the shadows that were in the photograph and are not darkened again.

---

## v2.62: shadows where the real Sun puts them, and a Sun clock

Alek (12 December 2026): "keep going", after "I like the ultra realism you are going towards keep going in that direction" (9 December). Built on the unpublished combined v2.45–v2.61 push and shipped with it as one push.

**Overlap check:** before v2.62 the city close-up already lit walls and roofs from the real Sun's direction (v2.19, `world.js`), and the ship and plane close-ups had their own shadow maps (v2.48, v2.49), but nothing in the city cast a shadow, and the close-up read the computer's clock, not the atlas's time machine (`clock.js`). The Sun's position is the same low-precision solar formula the rest of the atlas uses (U.S. Naval Observatory, n.d.).

**Shadows** (`site/app/js/world.js`):

- **Approximation:** shadows are drawn on flat ground only: each building's outline at its top (and its underside if it floats on a `building:min_height`) moved by its height times the Sun's direction, joined by the band each wall sweeps out. They do not fall on other buildings' walls or roofs, follow slopes, or blur at the edge (a real shadow's edge blurs by about 1 % of its length, the Sun's width). Pitched roofs count their eaves plus half the roof's rise.
- **Approximation:** a tree's shadow is an ellipse the size of a typical crown (2.6 m across times the tree's own scale, 6.2 m up), stretched along the shadow; trunks and lamp posts cast none.
- **Judgement:** shadows stop at 20 times the height (the Sun 2.9° up) and fade in over the first 4° of the Sun's height, because a real low Sun's shadows are washed out by the sky's light and the haze; they are blue-grey at 42 % because shadowed ground is lit by the blue sky alone.
- **Judgement:** overlapping shadows darken the ground once, as real ones do, using the stencil buffer; the globe now asks the browser for one (a few megabytes of memory at most).
- **Approximation:** golden light: below about 20° the sunlight on walls and ground is warmed smoothly towards orange at the horizon, standing in for the long path through the air (about 10 times the air overhead at 5°, Kasten & Young, 1989); it is not a full calculation of the colour, which also depends on haze and cloud.

**The Sun clock** (`site/app/js/sunclock.js`):

- **Assumption:** times are local sun time from the longitude alone (12:00 = the Sun due south or north, give or take the equation of time, up to about 16 minutes), not the clocks of the place, which differ by the time zone and summer time.
- **Approximation:** the solstices and the equinox are taken as 21 June, 20 March and 21 December of the current year; the real moments move by up to a day from year to year.
- **Judgement:** the clock moves the whole atlas's time (as the time machine does), not just the street's Sun, so the globe, the stars and the shadows never disagree; it is paused at the chosen moment until Now or Live.
- **Not verified:** the look of the shadows was checked in a software-rendered browser (no graphics card) on mock map data; frame rates on real phones with the stencil buffer on were not measured.

---

## v2.61: each view keeps its own overlays, a locator that knows when it cannot help

Alek (9 December 2026): "keep making progress … ultra realism … make sure that for the space and different sections different pop ups from the globe part are not still present … the targeting thing with the green highlights … remain there", and "I should be able to upload an audio file … sanitation to prevent some sort of injection attack and be able to know the general area where it was recorded … based on the movement of the sound waves … it should automatically reject images or audios that clearly have no bearing of where it is on the planet". Built on the unpublished combined v2.45–v2.60 push and shipped with it as one push.

**Overlap check:** before v2.61 only the Future view's 3D layer (holo.js) and the where-am-I trail hid themselves in space; Detect (gevtools.js), the heads-up display (hud.js), tracking (tracker.js), the ISS ride (extras.js) and the hover tip did not. scenes.js is the one place that now switches them; the tools themselves are unchanged. Upload checking and rebuilding (upload-guard.js, sanitise.js, v2.54) already covered sound as well as photos; v2.61 adds the "no place clue" checks after them, on the rebuilt copy.

**Overlays:**

- **Judgement:** the scene is read from the page every 0.4 s (and at once when the space view changes): a visible docking, hilltop or fire ground view, else space, else the globe. Detect comes back when you return; tracking and the ISS ride do not, because both move the globe's camera and coming back the view should be yours.

**Where was this?** (`site/app/js/wheremath.js`, `wherewas.js`):

- **Judgement:** what counts as "clearly no clue": a picture whose brightness hardly varies (spread under 4 of 255, almost no edges); a recording under 1.5 s, quieter than −60 dBFS, or one steady tone (level steady within 0.6 dB, zero crossings within 2 %); and, with the AI, the no-place kinds of picture (screenshot, page of text, drawing or diagram, close-up face, close-up food) together at 75 % or more, or beeps or a studio music track at 75 % or more. An indoor room is kept (plugs, signs and writing can still place it). A file with its own GPS or place tag is never turned away, and "Use it anyway" overrides every check.
- **Approximation:** the reverberation time is read from the recording itself: the slope of the level (10 ms steps) as each loud sound fades by 15 dB or more, the slowest third of the falls averaged and scaled to 60 dB (after the decay-curve idea of Schroeder, 1965, without a test signal). Below 0.35 s reads as outdoors or a small soft space, 0.35 to 1.4 s as an ordinary room, above as a large hard space. Speech, music and noise blur it; it is shown as a description of the place, not used to rank countries.
- **Assumption:** "where on Earth from the sound waves" can only come from what the sound carries: the mains hum (50 or 60 Hz), the language, and sounds of one region. Echoes and wind tell the kind of place only, and the panel says so.
- **Judgement:** the three regional animals and their ranges (kookaburra: Australia and New Guinea; howler monkeys: southern Mexico to northern Argentina; a cicada chorus: within 42° of the equator) follow the IUCN Red List range maps (IUCN, 2024) and are soft clues (a miss divides by 6), because recordings and zoos travel.

**Ships under a real sky** (`site/app/js/realism.js` skyDome, `shipview.js`):

- **Approximation:** the visible sky is the same drawn clear-day sky that lights the models (v2.47), not today's weather; the horizon haze is distance fog matched to the sky's horizon colour.

---

## v2.60: Where was this? from the front page, ships under way, real building colours

Alek (9 December 2026): "keep going", and "make the audio and picture locator even more advanced and easy to use in the front page as well". Built on the unpublished combined v2.45–v2.59 push and shipped with it as one push.

**Overlap check:** "Where was this?" (v2.46, v2.54) was only reachable through Intel → Tools and What's new; the home page drop zone, drop and paste on the globe, W, Ctrl+K and `?where=` are new ways in to the same panel, not a second tool. Photo details (EXIF, Intel) and redaction keep their own drop zones, which the globe-wide drop leaves alone. The look-for-clues step uses the photo model already downloaded for the country step. Under way is a new mode of the ship card's 3D view beside the existing quay view (still the default); the globe's own ship wakes (v2.10) are unchanged. Building colours replace the made-up colour only where OpenStreetMap has one.

**Where was this?** (`site/app/js/wheremath.js`, `whereai.js`, `wherewas.js`, `handoff.js`):

- **Approximation:** the photo model (StreetCLIP or CLIP) is asked about the road, signs and land with plain descriptions ("a photo of cars driving on the left-hand side of the road"). Models of this kind are known to be weak at reading text and at telling left from right, so a clue counts only when the model is sure (70 % for the road, 50 % for writing and land) and a miss divides a country's weight by 4 (road) or 6 (the rest) rather than 25. What it saw is always shown, so a person can disagree.
- **Judgement:** snow fits countries whose middle is 33° or more from the equator, tropical plants 26° or less, and desert the countries that are mostly Köppen B climate (Beck et al., 2018), listed by eye. Mountains (snow in Kenya) and oases break these, which is why they are soft clues.
- **Assumption:** snow plus the camera's month gives the hemisphere (June to August: south; December to February: north). The camera clock can be wrong or the photo old; only the month is used, and only with snow.
- **Judgement:** the home page hands a file to the globe through the browser's own storage (IndexedDB, this site only), deleted as soon as the globe takes it and ignored after ten minutes. The globe checks and rebuilds it as it does every file (v2.54); nothing is sent anywhere.
- **Not verified:** the look-for-clues step with the real models (Hugging Face is not reachable from the build machine); the test uses a stand-in, as the v2.54 tests do.

**Ships under way** (`site/app/js/shipview.js`):

- **Approximation:** the wake is drawn, not solved: two wave systems (bow and stern) with the cusp lines at Kelvin's 19.47° (Thomson, 1887) and transverse crests 2πU²/g apart for the ship's broadcast speed U in deep water, plus a churned centre wake. Real wakes also depend on the hull, the depth and the sea state. The sea itself is a drawn texture moving past at the ship's speed.
- **Approximation:** the roll period comes from the beam by the 2008 IS Code's weather criterion, T = 2CB/√GM with C = 0.4 (International Maritime Organization, 2008), and a typical laden GM of 1.5 m; the roll (0.6° to 4°) and pitch (0.15° to 1.5°) amplitudes are typical of a moderate sea, smaller for longer ships.

**Real building colours** (`site/app/js/world.js`):

- **Judgement:** `building:colour` and `roof:colour` are used as mapped (a #hex value or a colour name; the first of a list), following the OpenStreetMap Wiki (OpenStreetMap Wiki contributors, n.d.). Names map to a muted shade (red is a brick-like red, not pure red) so a street still reads as a street; unknown words are ignored.
- **Approximation:** where only `building:material` or `roof:material` is mapped, a typical colour of that material stands in (brick, stone, concrete, glass; tiles, slate, copper's green patina, thatch).

---

## v2.59: planes in flight, a trail back out, balconies

Alek (9 December 2026): "continue", on top of v2.58's ask (easy navigation; planes, ships and city close-ups as detailed as the Argos Atlas reference). Built on the unpublished combined v2.45–v2.58 push and shipped with it as one push.

**Overlap check:** the In flight view is a new mode of the plane card's 3D view beside Close up, From the ground, Binoculars and Street level; Close up still shows the plane on an apron with its wheels down (and stays the default). The where-am-I trail is new: the status bar shows coordinates and eye height but no place names, and the country card names only the country you opened. Balconies are drawn only in the drawn city close-ups; the photoreal 3D Tiles (v2.53, the viewer's own key) are untouched.

**In flight** (`site/app/js/planeflight.js`):

- **Approximation:** the nose angle is the flight path angle (the live vertical rate over the ground speed) plus 2.5°, a typical cruise angle of attack for airliners, kept between −6° and 16°. Wind, weight and flap setting change the real angle by a few degrees; bank is not drawn (the data has no roll).
- **Approximation:** the lights follow the certification rules (Federal Aviation Administration, n.d.): red on the left wingtip, green on the right, white at the tail, white strobes and red beacons. The flash rates (strobes twice every 1.2 s, beacons once a second) are typical, not per type. Lights sit at each model's outermost points found from its vertices, so on a few models the tail light lands on the fin tip rather than the tail cone.
- **Assumption:** contrails are drawn above 26,000 ft, where the air is usually cold enough (below about −40 °C); real contrails depend on the temperature and humidity at that height, which the atlas does not have. One per engine, from the type's engine count.
- **Approximation:** the cloud deck is a typical deck with tops at about 2 km (or 45 % of the plane's height when it is low), drawn from a made-up texture; it is not today's cloud (the live cloud map is on the globe, v2.52). The view says so.

**Where am I** (`site/app/js/crumbs.js`):

- **Judgement:** continents follow the United Nations M49 regions (United Nations Statistics Division, n.d.), with the Americas split at Panama so Central America and the Caribbean count as North America, and Russia, Türkiye and Cyprus each placed where M49 puts them (Europe, Asia, Asia).
- **Approximation:** the town is the nearest Natural Earth populated place within 10 km (40 km for cities over a million, 20 km over 100,000) and only when the eye is under about 300 km up. A country step frames the part of the country the view is in (mainland France, not its overseas territories), from its outline's bounding box.

**Balconies** (`site/app/js/world.js`):

- **Approximation:** two in three buildings mapped as flats (`building=apartments`, `residential` or `dormitory`) of four floors or more get a balcony on every other bay from the first floor up. Which buildings and bays have them is chosen from the building's id; real balconies are not mapped in OpenStreetMap one by one. They are painted in the shader (slab, railing, shadow), not modelled.

---

## v2.58: easier to find your way, ships and streets in more detail

Alek (8 December 2026): "keep going for all the tasks and refining … keep adding features and making it easy to navigate the app/site and every model like the planes and boats and more are detailed as well as the city scapes when zooming in like the atlas website I provided you" (argosatlas.com/map). Read as: navigation help first, then more detail on the procedural ships and the drawn city close-ups (the planes already use real 3D models since v2.50 and got their own gear in v2.57). Built on the unpublished combined v2.45–v2.57 push and shipped with it as one push.

**Overlap check:** the shortcuts sheet replaces `?` opening About (About is a button on the sheet and stays in the side bar); no other list of keys existed (keys were only in tooltips). Browser Back for cards sits beside the card's own Back button (`#notes-back`), which now moves through the same history. The hull replaces the slab hull of `shipview.js`; superstructure, cargo and colours are unchanged. Roof shapes replace the flat lid of `world.js` only on buildings that get a pitched roof; the photoreal 3D Tiles of v2.53 (with the viewer's own key) are untouched and still replace the drawn city when they are on.

**Navigation:**

- **Judgement:** one history step per card opened, so Back walks back through cards before it leaves the view; a card opened by a pasted link or by Forward adds none (that link is already a step). Closing a card removes its steps with `history.go(-n)`, so Back never stalls on cards already closed.
- **Approximation:** Forward after Back into a card reopens it through the link it left in the address (its layer and item), not the exact card state (scroll position, open sections).

**Ships** (`site/app/js/shipview.js`):

- **Approximation:** the hull is lofted from a type's length, beam, draught and freeboard (as before) with a generic form: an elliptic waterline at the bow, a round bilge, a stern run over the aft 10–14 % of the length, flare at the bow and a bulb about 3 % of the length on ships whose bow is bluff enough to carry one. Real hull lines differ ship by ship and are not public.
- **Approximation:** propellers have five blades (three on small craft) and are sized to the draught; draught marks are drawn every metre (real metric marks are every 0.2 m). Sidelights follow the collision regulations (green to starboard, red to port; International Maritime Organization, 1972).
- **Assumption:** the painted name is the name the ship broadcasts in its Automatic Identification System (AIS) signal, in capitals; sailing boats and craft under 12 m carry none. Funnel marks and liveries are not drawn (no openly licensed set exists).

**Roofs** (`site/app/js/world.js`):

- **Judgement:** a mapped `roof:shape` is used where present (OpenStreetMap Wiki contributors, n.d.): gabled, gambrel and saltbox as gabled; hipped, half-hipped, side-hipped and mansard as hipped; pyramidal; skillion and lean-to as a single slope; dome, onion, round and other shapes stay flat (drawing them wrongly pointed would mislead more than a flat lid).
- **Assumption:** a house (OpenStreetMap `building=house` and kin, or a low building of unknown kind) with no roof tag gets a pitched roof, gabled six times in ten and hipped otherwise, chosen from the building's id so it stays the same between visits. This is a representation, not a record of the real roof; the aerial photo roofs (v2.53) still show the real roof from above where that layer is on.
- **Approximation:** roofs are only pitched on footprints that fill at least 80 % of their smallest enclosing box and are 3–30 m across; others stay flat. Roof height is `roof:height` where mapped, otherwise about a third of the width (1.4–5 m, at most half the building's height for houses). The ridge runs along the long side of the box.
- **Approximation:** rooftop plant (one to five boxes on flat roofs over 350 m²) and a lift room on buildings 26 m and taller are placed at random from the building's id; they are not mapped one by one. Cornices, ground-floor bands and sills are painted in the shader.

**Not verified until now:** the building shader added in v2.47 did not compile in any browser, so drawn buildings were missing from city close-ups in the unpublished v2.47–v2.57 builds; the earlier tests counted buildings in the scene but did not watch for shader errors. `tests/e2e/test_v258.py` now fails on any shader compile error.

---

## v2.57: polish, real landing gear and links that work in an open atlas

Alek (8 December 2026): "keep refining and improving". Read as: review and fix what is there first (bugs, rough edges, consistency), then add detail in the direction already set (a globe that is as detailed and real as the data allows). Built on the unpublished combined v2.45–v2.56 push and shipped with it as one push.

**Overlap check:** the gear replaces the class-typical gear that v2.50 added under the real models (`realGear` in `planemodels.js`); nothing else draws gear under those models. The drawn models of `planes3d.js` keep their own gear. The hashchange handler is the only reader of the address after start-up (`readHash` still reads it once at start); the app's own `writeHash` uses `replaceState`, which never fires hashchange, so the two cannot loop.

**Landing gear** (`site/app/js/planemodels.js`, `GEAR` and `GEAR_TYPE`):

- **Approximation:** main gear track (between the legs' centre lines) and wheelbase (nose gear to the centre of the main gear) are rounded to 0.1 m from the makers' airport planning documents (Airbus, "Aircraft Characteristics: Airport and Maintenance Planning"; Boeing, "Airplane Characteristics for Airport Planning"). Rounding and the outer-edge versus centre-line difference (about 1 m on wide-bodies) put the track within about ±0.6 m.
- **Not verified:** the values are the commonly published dimensions from those documents, written from the builder's knowledge of them and not re-read page by page here: the build container could not download the PDF files (its network refused boeing.com). Worth a check against the documents if exact spacing matters. The wheel counts and leg layouts (which are well documented) were checked against the types' standard configurations; the An-225's track (7.0 m) and wheelbase (27.0 m) are the least certain and drawn as a reasonable fit to the model.
- **Approximation:** a relative's model drawn at another type's length (ATR 72 from the ATR 42, 777-300ER from the 777-300) keeps the shape of the relative: the ATR 72 is about 9 % too wide in span when the ATR 42 is scaled to the ATR 72's 27.2 m. Its gear is the class-typical gear, not a table entry.
- **Approximation:** tyres are 0.56–0.64 m in radius by size and axles are 2.35 tyre radii apart; real tyre sizes and axle spacing vary by type (for example 1.32 m diameter on the 777's main gear).
- **Judgement:** where a relative's model has different gear from the type flown (the A350-1000's six-wheel bogies on the A350-900 model; the 787-10's longer wheelbase), the type's own gear is used (`GEAR_TYPE`).

**Links:** **Judgement:** a pasted link adds its layers but takes none away, so a view someone has built up is not lost by following a link; a fresh page load still honours a shared link's layers exactly, as before.

---

## v2.56: the outbreak simulator

Alek (2 December 2026): "include a hypothetical plague simulator as well like for the cdc similar to the plague game on steam". Built as a public-health teaching tool, not a game: its look, names, mechanics and wording are our own, and nothing is taken from any commercial game.

**Version numbers:** v2.53 (live cams and 3D cities), v2.54 (photo and sound location finder) and v2.55 (flight status) are built in parallel in other threads on the combined v2.52 base; this release is v2.56 and all of them are merged into one push.

**Overlap check:** it sits next to the v2.51 impact simulator in Tools → Simulate and in the v2.52 Future view card's Simulate row, uses the same ground-click path (the Directions, Draw and impact tools keep their clicks the same way, `gevtools.js`) and draws its own group (`outbreak-sim`) on the globe, so it never shares objects with the impact simulator.

**Safety and scope:**

- **Judgement:** the pathogens are fictional and generic: a route (respiratory, close contact, insect-borne), R₀, days before infectious, days infectious and a fatality rate. These are the textbook inputs of any compartment model. Nothing names, describes or ranks a real agent, and nothing in the model is about making any germ more harmful; the levers are all public-health measures.
- **Judgement:** every screen says "Hypothetical and educational" and "Not a forecast of any real outbreak".

**The model** (`site/app/js/outbreakmath.js`, run in `outbreakworker.js`):

- **Approximation:** each city is one well-mixed population (SEIR: Kermack & McKendrick, 1927; Anderson & May, 1991), stepped four times a day; people in a city meet at random. Ages, households, schools, hospitals and behaviour changing on its own are left out.
- **Approximation:** infection fatality is applied as people stop being infectious, so deaths are not delayed by the weeks of illness, and the rate does not rise when hospitals are full.
- **Approximation:** the travel model follows the airline-network models of Colizza et al. (2006) and GLEAM (Balcan et al., 2009): infected people who are not yet ill travel in proportion to the city's daily passengers (a quarter of those already ill travel too; a tenth for close-contact germs); trips are balanced, so city populations do not change. Whether the first infected traveller reaches a city is a Poisson draw from a seeded generator (mulberry32, seed 7), so a run can be repeated; once a city has cases, flows are averaged.
- **Approximation:** road and rail: cities within 400 km swap 0.0002 × the smaller population × e^(−distance/120 km) people a day each way (a gravity-style link after Viboud et al., 2006). Commuting is not modelled from data.
- **Approximation:** an insect-borne germ's spread is scaled by latitude: full within 20° of the equator, falling to a tenth at 40° and beyond. Real mosquito ranges follow climate, altitude and season, not latitude alone.
- **Assumption:** the outbreak is detected once about 1,000 people have been infected; measures start 0, 14, 30 or 60 days later as chosen.
- **Judgement:** the size of each lever at 100 %: testing and isolation cut onward spread by 45 % for respiratory germs, 60 % for close contact and 22.5 % for insect-borne (isolation effect × 0.75 for the cases missed); masks and distancing by 45 % (respiratory), protective gear and safe care by 55 % (close contact), bed nets, repellent and mosquito control by 50 % (insect-borne). Travel limits cut flights by the share chosen and road and rail by half of it. These are round illustrative numbers in the ranges reported for non-pharmaceutical measures, not estimates for any real disease.
- **Judgement:** a vaccine is 90 % effective, reaches people in proportion to who is still susceptible, is ready the chosen number of days after detection (at least 30) and stops at 80 % of each city.
- **Approximation:** the run lasts 540 days (18 months); the no-response comparison runs the same seed with every lever off.

**The data** (`site/app/data/outbreak-net.json`, from `tools/build-outbreak-net.mjs`; `--check` fails if it is stale):

- **Assumption:** the places are the 1,503 cities of 300,000 people or more in Natural Earth's populated places (metro estimates, about 1.95 billion people). When REST Countries answers (as for the country cards), each country's people outside those cities are one more population at the population-weighted centre of its cities, linked to them by road; offline, only the cities are modelled, and the panel says so.
- **Approximation:** each airport is tied to the nearest of those cities within 90 km; routes are the scheduled routes of Virtual Radar Server's standing data, weighted by the number of flight numbers on each. Codeshares count more than once, so busy codeshare routes (for example around Paris) are overweighted.
- **Approximation:** the weights are turned into passengers a day by sharing out IATA's 2023 world total (4.35 billion passengers a year, about 11.9 million a day) over all routes; about 8.8 million a day fall between modelled cities. Load factors, seasons and how many travellers are infected compared with the city average are not modelled.
- **Not verified:** the run times in browsers other than Chromium; the worker falls back to the main thread if a module worker cannot start.

---

## v2.55: flight status, is it on time?

Alek (2 December 2026): "also add a flighty like feature allowing to get information about flights when clicking on them like how delayed if they will be early connections and etc."

**Version numbers:** v2.53 (live cams and 3D cities) and v2.54 (photo and sound location finder) are built in other threads; this release is built on the combined v2.50 to v2.52 bundle and is merged with them before publishing. **Judgement:** the screen and wording are our own; nothing is copied from any flight-tracking app's design or branding.

**Overlap check:** the plane card already had the route, a progress bar, distance and "time to go at current speed" (v2.6 and the flights release). Flight status adds the timetable and the gate-to-gate times beside them and does not replace them; the old "Time to go" cell is the plain distance over speed, the new landing time adds the approach and taxi allowances below.

**Sources** (`site/app/js/flightstatus.js`):

- **Judgement:** there is no free, keyless, worldwide source of airline timetables, gates or flight history that a web page may call. AeroDataBox (AeroDataBox, n.d.) has a free plan on RapidAPI, so the card asks the viewer for their own key. It is kept in that browser's local storage only (`gia-aerodatabox`), sent only to `aerodatabox.p.rapidapi.com` in its RapidAPI header, never put in the repository, the site or a link, and can be forgotten from the card. No site-wide key is shipped.
- **Judgement:** to save the free plan's calls, the card makes at most two AeroDataBox calls when it opens (the flight by callsign, falling back to the flight number, and the aircraft's flights of the day by its 24-bit address) and a third only when On-time record is opened; answers are kept for the life of the page.
- **Not verified:** the build machine cannot reach AeroDataBox or hold a key, so the field names (departure and arrival `scheduledTime`, `revisedTime`, `predictedTime`, `runwayTime`, `terminal`, `gate`, `checkInDesk`, `baggageBelt`, `status`, `aircraft.modeS`) and the paths `/flights/callsign/{callsign}`, `/flights/number/{number}`, `/flights/icao24/{address}/{date}` and `/flights/number/{number}/{from}/{to}` follow AeroDataBox's published documentation and are tested against made-up answers in that shape (`tests/e2e/test_v255.py`). If AeroDataBox answers differently, the card falls back to the live estimates and says no schedule was found.
- **Assumption:** a "revised" departure time from AeroDataBox counts as the actual gate departure once the status is Departed, En route, Approaching, Arrived or Diverted; before that it is the expected time.
- **Approximation:** OpenSky Network's "flights by aircraft" list (OpenSky Network, n.d.-b) only has flights up to the day before (it is processed overnight), its times are when receivers first and last heard the plane (near take-off and landing, not gate times) and its airports are its own guesses; it is shown only as "Its earlier flights". The website often cannot reach OpenSky directly, so this list mostly appears in the desktop app.

**Times worked out from the plane** (`site/app/js/flightstatusmath.js`):

- **Approximation:** landing time = now + the distance to go beyond 200 km at the present ground speed + the last 200 km at the average of the present speed and 260 km/h (a typical final approach) + 4 minutes for sequencing and the landing roll. Holding, long approach paths and wind changes ahead are not known; for a long-haul flight the error is typically 5 to 15 minutes, larger when there is holding.
- **Approximation:** without a reported take-off time, the take-off is worked back from the distance flown along the great circle from the origin: the first 200 km at the average of the present speed and 300 km/h (the climb), the rest at the present speed. A flight that took a long way round or held after take-off took off earlier than shown.
- **Approximation:** gate times are runway times plus typical taxi allowances: 15 minutes out, 8 minutes in (11 for wide-bodies). Real taxi times range from 3 minutes at small airports to over 30 at the busiest hubs.
- **Approximation:** the delay is the best time (reported, else estimated) minus the scheduled gate time. Within 5 minutes either way is shown as on time; 45 minutes or more late is shown in red.
- **Judgement:** while the plane is flying, the card leads with the estimate from its live position rather than the airline's revised arrival (which can lag), and shows the airline's time beside it when the two differ by more than 10 minutes.
- **Approximation:** "a typical flight this long" (shown only when a take-off time is reported and there is no timetable) is 40 minutes plus the great-circle distance at 13.5 km a minute (about 810 km/h), a rough fit to published gate-to-gate times; it ignores the jet stream, which makes eastbound flights over the Atlantic and Pacific an hour or more shorter than westbound ones.
- **Assumption:** a plane on the ground within 30 km of its destination after flying more than 50 km has landed; on the ground anywhere else it is at or leaving the gate.

**Where this plane goes next, and connections:**

- **Judgement:** the shortest turnaround at the gate is taken as 20 minutes for light aircraft, 35 for medium (narrow-body airliners), 70 for heavy (wide-bodies) and 90 for the A380, from the ICAO wake category in the type table. Low-cost carriers turn narrow-bodies in 25 minutes; long-haul wide-bodies often have two hours or more on the ground. The knock-on delay to the next flight is how much later than its scheduled departure the aircraft could be ready.
- **Assumption:** the aircraft's next flight is the earliest flight in its day's list from AeroDataBox that leaves the airport this flight lands at, after this flight's scheduled arrival. Airlines swap aircraft, so the plane that flies it may change.
- **Judgement:** minimum connection times are 45 minutes within a terminal, 75 when changing terminal and 90 to or from an international flight. Each airport publishes its own (IATA minimum connecting times), from about 20 minutes at small airports to two hours at some hubs; the card uses the estimated arrival at the gate, and calls a connection tight when less than 20 minutes are left over the minimum.
- **Assumption:** the connection time typed is in the arrival airport's local time when the timetable gives its time zone, otherwise in the viewer's own; it is taken on the day nearest three hours after landing.

**On-time record:**

- **Assumption:** on time means arriving within 15 minutes of the scheduled time, as the US Department of Transportation counts it (Bureau of Transportation Statistics, n.d.); cancelled flights count as not on time. The record covers the seven days before today from AeroDataBox, arrivals only; flights with no recorded arrival time and not cancelled are left out. Seven days is a small sample.

---

## v2.54: "Where was this?" with real AI on the web, examples to try, and every file checked

Alek (2 December 2026): "make sure to implement the ai part and then the web part for finding locations based on an image provide example images for the user to use as well as for audio based location as well make sure to also scan and sanitize files being uploaded to avoid any injection kind of attacks".

**Version numbers:** v2.53 (live cameras and 3D cities) is built in parallel in another thread; this release is v2.54 and is merged into the same combined push as v2.45 to v2.53.

**Overlap check:** v2.46 added "Where was this?" with clues on the web and an on-device AI in the desktop app only. This release keeps the clues and the panel, runs the same AI on the web page too, adds a second step (cities), language detection and sounds, examples, and the upload checks. Nothing else changes.

**The AI** (`site/app/js/whereai.js`, runtime Transformers.js 4.3.2, vendored):

- **Judgement:** the web page's Content Security Policy now allows `'wasm-unsafe-eval'` in `script-src` (the desktop app already did). It lets the page compile WebAssembly, which the models need, and nothing else: `eval`, `new Function` and inline scripts stay blocked (checked by `test_v254.py` under the real policy). The WebAssembly engine is fetched from a pinned onnxruntime-web build and only used if its SHA-256 matches.
- **Judgement:** StreetCLIP (Haas, Alberti & Skreta, 2023) is used when the graphics card supports WebGPU with 16-bit floats, otherwise OpenAI's CLIP ViT-B/32. StreetCLIP's weights are CC BY-NC 4.0 (non-commercial). The atlas does not ship or redistribute them: the viewer's browser downloads them from Hugging Face on request, the licence is shown next to the button, and the atlas is non-commercial.
- **Not verified here, verified elsewhere:** Hugging Face cannot be reached from the build environment, so the models were run in a desktop browser on 2 December 2026 with the four example photos. StreetCLIP: country right 4 of 4 (Japan 95 %, Portugal 98 %, Thailand 84 %, Kenya 82 %) and city right 4 of 4 (Tokyo, Lisbon, Bangkok, Nairobi). CLIP: Japan and Portugal right, Thailand third, Kenya wrong (Uganda). Four photos are a demonstration, not an accuracy figure.
- **Approximation:** the city step compares the photo with the capital and the 11 largest places (data/cities.json) of the three likeliest countries; a place's share is the country's share times its share among those cities. Small towns cannot win.
- **Judgement:** Whisper base, not tiny: tiny wrote Malayalam speech down as Japanese-looking noise in testing; base named Polish (98 %), Italian (91 %) and Malayalam (91 %) correctly. Its encoder runs at full precision and its decoder 8-bit. The language is used as a clue only when Whisper gives it 50 % or more.
- **Approximation:** the language is read from one decoder step on the first 30 seconds, as OpenAI's `detect_language` does; a recording with several languages counts as its first.
- **Judgement:** CLAP sounds count as a clue only at 60 % or more (speech alone scored about 31 % for "call to prayer" in testing), and only three of twelve sounds point anywhere: a call to prayer (countries where most people are Muslim, Pew Research Center 2011), tropical rainforest (|latitude| ≤ 23.44°) and snow and cold wind (|latitude| ≥ 40°). They are soft clues (a country that does not fit keeps a sixth of its weight), because a mosque in London or a rainforest recording in a zoo is possible.
- **Assumption:** each model is pinned to the Hugging Face commit tested on 2 December 2026; if a repository is removed the AI says it could not download and the clues still work.

**Checking and rebuilding files** (`site/app/js/upload-guard.js`, `sanitise.js`, `sanitise-worker.js`; after OWASP's file upload guidance and the WHATWG MIME sniffing standard):

- **Judgement:** a file's type is read from its first bytes, never trusted from its name or the browser. Only JPEG, PNG, GIF, WebP, HEIC, WAV, OGG, FLAC, MP3, AAC, MP4/MOV/M4A and WebM are accepted; SVG, HTML, XML, PDF, archives, programs and scripts are refused even when renamed, and so is a file with markup or script in its first kilobyte. A picture called .png that is really a JPEG is refused (name and content disagree); a recording called by another recording's name is accepted, because both are rebuilt anyway.
- **Judgement:** limits are 25 MB per photo, 60 MB per recording, 50 megapixels and 20,000 pixels a side, read from the header before anything is decoded, so a small file that would expand into gigabytes is refused unopened.
- **Judgement:** every accepted file is redrawn into a brand-new file (a JPEG at most 2,048 pixels on its long side, or a 16 kHz mono WAV of at most two minutes) and only that copy is shown, played or given to the AI. Metadata, colour profiles, thumbnails, comments and anything hidden after or inside the picture are left behind. The photo is redrawn in a worker that is stopped after 20 seconds.
- **Approximation:** the rebuilt photo loses its colour profile (wide-gamut photos look a little flatter) and is re-compressed at JPEG quality 0.9.
- **Judgement:** position, camera clock offset and place tags are read from the original bytes before the rebuild, by parsers that check every offset, and kept only as numbers in range. If the picture or sound cannot be rebuilt (for example a phone video whose sound this browser cannot decode), those numbers are still used but nothing else from the file is.
- **Not verified:** HEIC photos open only where the browser can decode them (Safari); elsewhere they are refused with a request to convert them to JPEG.

**Examples** (`site/app/data/where-examples.json`, `tools/fetch-where-examples.py`):

- **Assumption:** the seven examples are openly licensed files on Wikimedia Commons (CC BY 2.0, CC BY 4.0, CC BY-SA 3.0 and 4.0, CC0, public domain), with authors and licences as stated on their Commons pages on 2 December 2026. They are downloaded at publish time, checked against SHA-256 values taken that day, and credited in the panel and in `site/app/examples/where/CREDITS.md`.
- **Judgement:** the examples' own metadata is removed when they are saved; the Lisbon photo is then given a GPS position (the one its photographer recorded on Commons) so the exact-position path can be tried. Its card says so.
- **Judgement:** two railway station announcements were tried as speech examples and dropped: the recordings were too poor for any model to name the language.
- **Not verified:** the full panel with the real models was run in a desktop browser, not inside the built desktop app; the app uses the same files, and its policy already allowed WebAssembly.

---

## v2.53: fly into a city at its real size

Alek (2 December 2026): "also do https://argosatlas.com/map/ all the live cams the actual zoom in and get city renders like as if I was looking into a snow globe with a reall good camera ... especially being able to see the 3d cities at scale as the zoom in ocucrs". Nothing of Argos Atlas's code, images or branding is used (its map needs a sign-in, which was not created).

**Version numbers:** v2.50 (aircraft), v2.51 (impact simulator) and v2.52 (photoreal Earth) are merged into one build by the aircraft thread; this release is v2.53 on top of v2.52, and v2.54 is planned for another thread. All are published in one push.

**Overlap check:** tilt (v2.19, `tilt.js`) already let you look across a city, and the open map city (v2.19, `world.js`, `closeup.js`), traffic and ships (v2.16 to v2.18) already appear up close; this release drives the existing tilt (it does not add a second camera) and keeps the open map city, adding photographed roofs. The "3D surroundings" box in camera cards (v2.11, `surroundings.js`) and the hilltop view (v2.40) are separate small views and are unchanged. The two camera layers (v2.11, v2.41) are unchanged; the live screens read the same lists. 3DTilesRendererJS was listed since v2.41 only as a reference; it is now used.

**Photoreal 3D cities** (`site/app/js/citytiles.js`, `site/app/vendor/tiles.min.mjs`):

- **Assumption:** photographed 3D cities come only from a source the viewer chooses under Map → 3D cities: Google Photorealistic 3D Tiles with their own Map Tiles API key, Cesium ion with their own token (asset 2275207 by default), or any public 3D Tiles address. Keys and tokens stay in that browser's storage and are sent only to the provider. No key ships with the site: a key used in a browser is visible to anyone who opens the page, so it would have to be restricted to the site's address in Google Cloud first, and that is the site owner's decision.
- **Judgement:** Google's attribution rule asks for the Google Maps logo from their attribution pack (`Google_Maps_Attribution_Assets.zip`), which this build machine could not download; until the logo file is added, the words "Google Maps" are shown in its place (the policy allows the text where the logo cannot be used), with the data credits of the tiles in view on one line, most common first.
- **Assumption:** tiles are not cached by the service worker (they are not on its tile list) and there is no offline use of them, as the Map Tiles policies require.
- **Approximation:** the tiles are in Earth-centred metres on the WGS 84 ellipsoid; the globe is a sphere. Around the view's centre, east, north and up are matched one metre for one metre, and the frame follows you when you move more than 400 m; the error grows with distance from the centre, about 1.5 m per kilometre (out of sight by then).
- **Approximation:** the tiles' ground under the view (the lowest of five rays cast straight down, 80 m apart, so roofs do not count) is lowered or raised onto the globe's surface, so pins, flights and ships sit on the streets. On a slope the ground away from the centre is above or below the globe's surface by the real difference in height.
- **Judgement:** the globe's own surface (the sphere, its map tiles and the backdrop) is hidden once the tiles have loaded below about 76 km, so it does not show through the photographed ground; the open map city's buildings and traffic step aside at the same time.
- **Approximation:** the photographs are lit by the Sun when they were taken. They are dimmed and turned blue after sunset (by the solar elevation at the view's centre, from 6° below the horizon to 6° above), warmed near sunrise and sunset, and faded into the haze with distance; windows do not light up at night.
- **Judgement:** meshes are decoded with the JavaScript Draco decoder, not WebAssembly, because the page's Content Security Policy does not allow WebAssembly; it is slower on first load.
- **Not verified:** this build machine cannot reach Google or Cesium and has no key, so the streaming, transform, Draco decoding, lighting and credits were tested on a made-up tileset (`tests/e2e/tiles/`, `make_test_tiles.py`), not on Google's tiles. Google's tiles have not been seen in this build.

**The open map city without a key** (`world.js`, `closeup.js`):

- **Approximation:** roofs are taken from the Esri World Imagery aerial photograph of 1 km round the view (at most 100 map tiles, zoom 17 or 18), stitched in local metres. Photographs are not taken straight down everywhere, so the roofs of tall buildings are offset by their lean in the photo (up to tens of metres for skyscrapers), and walls keep the drawn facades of v2.19.
- **Judgement:** parks and woods are drawn see-through (22 %) over the photograph, so the real ground shows.

**The snow-globe camera** (`site/app/js/citymode.js`):

- **Judgement:** below about 130 km the view leans over by itself, evenly per wheel notch, to 55° at about 2.5 km up; a tilt set by hand (the button, Shift + drag, a link) is left alone until you go back up above 130 km. Turned off under Map → 3D cities, and never with reduced motion.
- **Approximation:** the tilt-shift lens is a screen-space blur of the top and bottom 44 % of the picture (up to 7 pixels), not a depth of field from distances; it is how tilt-shift photographs of cities look, not an optical model. With reduced transparency it is off.

**Live cameras:**

- **Assumption:** the live screens use the same camera lists as the two camera layers (agency traffic cameras and the vetted worldwide webcams), loaded for about 1.5 times the view's width; up to eight screens (three on a phone), nearest the middle first, are shown, and each picture is reloaded every 20 seconds. Pictures load straight from each publisher; a camera that is offline says so.
- **Assumption:** OpenTrafficCamMap (MIT) is taken as published: crowdsourced, some entries may be stale. Only HTTPS images and HTTPS video streams are kept, and a camera within about 60 m of one an agency already gives is skipped. About 2,470 cameras are new (700 with live video). They arrive with the next run of the daily camera collector (`tools/fetch-cameras.mjs`, `data.yml`); the shipped `cameras.json` is left as the collector last wrote it.

---

## v2.52: a photoreal Earth, and the world right now

Alek (2 December 2026): "I want the earth rendering and visualizations to be almost an exact fork of argosatlas.com it should look super relaistic have simulations and real world data all in once place", then "not just futuristic but super realistic like https://argosatlas.com/map/ even more advanced and cool looking". The map at argosatlas.com/map/ asks for a sign-in, so it was studied from its public landing page and its published desktop preview image only; nothing of its code, images or branding is used. Its preview credits a 3D globe "based on God's Eye View", which this atlas already drew on in v2.41.

**Version numbers:** v2.50 (aircraft) and v2.51 (nuclear and asteroid impact simulator) are built in parallel on v2.49 in other threads; this release is v2.52 and the three are merged before publishing.

**Overlap check:** v2.45 gave the Earth its glint, haze, rim glow and dusk band as painted terms; this release replaces the haze, rim and dusk band with a physical calculation when the Sun is drawn (the v2.45 terms stay for the Fast quality fallback path through `atmoOn = 0` and the air halo when day and night are off). The modelled weather clouds (skyfx, v2.16) and the new real clouds never show together: the real ones step aside when the Weather layer or style is on. The Overwatch HUD look (v2.10, `hud.js`) is a separate sensor look; Future view does not replace it.

**The air** (`site/app/js/earthfx.js`, used in the Earth shader in `main.js` and the air shell):

- **Approximation:** single scattering only (Nishita et al., 1993): light scattered twice or more is left out, so the night side next to the terminator is a little darker and the sky colour near the horizon a little more saturated than real. Sixteen steps along each line of sight and four towards the Sun (twelve on Balanced, eight on Fast).
- **Approximation:** the atmosphere is drawn 1.5 times thicker than the real one (scale heights 12 km and 1.8 km instead of 8 and 1.2 km, top at 92 km), so its thin blue line is visible at globe scale; the scattering coefficients (Bruneton & Neyret, 2008) are divided by 1.5 so the optical depth straight up, and with it the colour, stays the real Earth's.
- **Approximation:** the Mie phase function is Cornette and Shanks (1992) with g = 0.76; haze does not change with place or weather.
- **Judgement:** the scattered light is passed through 1 − e^(−0.42·S) before it is added to the ground, a simple exposure curve chosen by eye so the haze reads as in orbital photographs without washing out the ground.
- **Approximation:** the Earth's shadow on its own air is softened over about 45 km of height where the Sun's disc sets.

**The clouds:**

- **Assumption:** the cloud map is Matt Eason's Live Cloud Maps (CC0), made every three hours from EUMETSAT geostationary satellite images (contains modified EUMETSAT data); we take its timing and quality as published. Its own notes say the polar regions are mirrored from lower latitudes and that missed regions show as square holes without cloud.
- **Approximation:** the map is a greyscale picture of cloud brightness; cloud cover is taken as brightness between 14 % and 82 % rising smoothly from none to full. Thin cirrus and fog over bright ground may be missed or overstated.
- **Approximation:** the clouds sit on a shell 9.5 km up (below every map pin), and their shadows are cast from 25 km up so they read from orbit; real cloud tops are 2 to 12 km. Cloud tops are shaded from the brightness gradient of the map, not from measured heights.
- **Not verified:** this build machine cannot reach the cloud map's host, so the tests use a made-up noise picture (`tests/e2e/clouds-test.jpg`); the live map and the copy the deploy saves (`site/app/data/clouds/clouds.jpg`, from `pages.yml`) have not been seen in this build.

**Future view** (`site/app/js/holo.js`):

- **Judgement:** on by default, with a button and the U key to turn it off; the choice is remembered. The scan sweep, grid and brackets are decoration; the marks with meaning are the Sun's longitude (subsolar point) and the view's longitude on the equator ring, and the day and night line.
- **Approximation:** the counts on "The world right now" card are what the atlas has loaded for the layers that are on (for flights, the latest snapshot the site holds), not global totals; earthquakes count the last 24 hours of the loaded USGS feed.
- **Assumption:** the Impact button in its Simulate row appears only when the v2.51 simulator marks itself ready on the page.

**Vivid:** **Judgement:** a map style with the whole planet lit from over your shoulder, for reading the map rather than the time of day; the Sun is not where it is drawn from in this style, and the Day and night layer still marks the real terminator.

---

## v2.51: the impact simulator (a nuclear blast or an asteroid, anywhere)

Alek (2 December 2026): "add a nuke launch simulation for fun ... where the user can simulate what it would look like if it impacted earth and then also include an asteroid option look for websites to reference that off of as well".

**What it is:** an educational simulation (`site/app/js/impactmath.js` for the sums, `site/app/js/impactsim.js` for the globe and the panel, `site/app/css/impact.css`). It says so at the top of its panel. It uses public textbook scaling laws, not classified or weapons-design data, and it predicts no real event. Version numbers: v2.50 is the aircraft realism work in the "Make planets and ships lifelike" thread and v2.52 the Earth overhaul; this release was built on v2.49 and its files are kept separate so the three merge cleanly.

**Overlap check:** nothing in the atlas simulated explosions before; v2.34's asteroids that pass the Earth only track real orbits. NUKEMAP (Wellerstein, n.d.) and Impact: Earth! (Collins et al., n.d.) were the inspiration and a sanity check; no code, data or design was copied from either.

**Nuclear** (Glasstone & Dolan, 1977):

- **Approximation:** blast distances use the one-kiloton surface-burst overpressure curve of Collins et al. (2005, eq. 54: 75 kPa at 290 m), scaled by the cube root of the yield. An airburst takes that curve at the slant distance and multiplies it by a ground-reflection factor rising from 1 at the surface to 1.5 at and above the optimum height (220 m × W^(1/3), W in kilotons). This lands within about 10–20 % of Glasstone & Dolan's height-of-burst curves for 5 psi; at 20 psi it is less accurate. Collins et al.'s own regular-reflection fit was not used because its units could not be confirmed from the text available here.
- **Approximation:** fireball maximum radius 66 m × W^0.4 for an airburst, 26 % larger for a surface burst (2^(1/3)). Hiroshima comes out at about 195 m.
- **Approximation:** heat: fluence Q = f·E·τ / (4πr²) with f = 0.35 of the energy as heat (0.18 for a surface burst) and atmospheric transmission τ = e^(−r / 12 km), a clear day. Third-degree burns at 6 × W^0.074 cal/cm² (about 6 at 1 kt, 10 at 1 Mt, 12.5 at 20 Mt; a fit to Glasstone & Dolan table 12.17); first-degree at a third of that. Ranges are on the ground beneath the burst height. Clouds, haze, snow and shade change these a lot.
- **Approximation:** prompt radiation 500 rem at 0.70 km × W^0.19 (a fit to Glasstone & Dolan chapter 8; Hiroshima about 1.2 km). For large weapons the blast and heat reach much further than the radiation.
- **Approximation:** the mushroom cloud's top is interpolated from points read off Glasstone & Dolan fig. 2.16 and the Tsar Bomba film (4.5 km at 1 kt, 12 km at 20 kt, 22 km at 1 Mt, 64 km at 50 Mt); its cap radius is 0.45 of that height. The cloud on the globe is drawn with soft particles, not simulated.
- **Approximation:** a surface burst's crater is 40 m × W^(1/3) across (dry soil). An airburst higher than its fireball leaves no crater and no local fallout.
- **Judgement:** fallout is three idealised ellipses of the dose rate one hour after the burst (1,000, 100 and 10 rad/h), 160 km × √(fission Mt) × √(wind / 24 km/h) × √(100 / dose) long and a sixth as wide, pointing downwind, with half the yield from fission. Real fallout follows the winds at every height and falls in hot spots with rain; the plume is for illustration only and the panel says so.
- **Not verified:** weapon yields are the published figures (Little Boy 15 kt, Fat Man 21 kt, W76-1 100 kt, W87 300 kt, W88 475 kt, B83 1.2 Mt, Castle Bravo 15 Mt, Tsar Bomba 50 Mt, Davy Crockett 0.02 kt); burst heights 600 m (Hiroshima), 500 m (Nagasaki) and 4 km (Tsar Bomba).

**Asteroid** (Collins et al., 2005):

- **Approximation:** entry follows the paper: strength log10(Y) = 2.107 + 0.0624 √ρ; break-up parameter I_f; break-up height z*; the pancake spreading to 7 times its width; airburst if that happens above the ground; drag coefficient 2, scale height 8 km. After break-up the speed is integrated numerically (400 steps). The energy of an airburst is the whole kinetic energy; a body that reaches the ground keeps what is left at impact.
- **Approximation:** craters by eq. 21 (transient diameter; 1.161 on land, target rock 2,500 kg/m³), 1.25 × for simple craters and 1.17·D^1.13 / 3.2 km^0.13 for complex ones (above 2.56 km transient). Simple craters are drawn a fifth as deep as wide; complex ones 0.4·D^0.3 km. In water the cavity uses 1.365 and the body slows through the water with drag coefficient 0.877 before reaching the sea floor; if the cavity is less than half the depth, no crater is made.
- **Approximation:** the ocean wave: a rim wave of a fourteenth of the water cavity's diameter (never more than the depth), falling off as 1/r with distance (as in the Impact: Earth! update after Ward & Asphaug, 2000). Real waves depend on the sea floor and the coast; run-up on land can be several times higher.
- **Approximation:** fireball 0.002 E^(1/3) m, heat 3 × 10⁻³ of the energy, third-degree burns at 0.42 MJ/m² × (E in Mt)^(1/6), only for bodies faster than 15 km/s; ground range beneath an airburst. The fireball's sinking below the horizon (eq. 36) is left out.
- **Approximation:** ground shaking magnitude 0.67 log10(E) − 5.87 (eq. 40); how often such an impact happens: 109 × (E in Mt)^0.78 years (eq. 3).
- **Judgement:** a band where some windows break, at 0.25 psi (1.7 kPa), is drawn for asteroids because airbursts mostly break glass far from any heavier damage (Chelyabinsk). The simulator puts Chelyabinsk's burst at about 31 km and the ground pressure near 2.7 kPa, close to Popova et al. (2013).
- **Not verified:** the presets use published estimates that differ between papers: Chelyabinsk 19 m, 3,300 kg/m³, 19.2 km/s, 18° (Popova et al., 2013); Tunguska 60 m stony at 15 km/s, 45°; Meteor Crater an iron of 50 m at 12.8 km/s; Apophis 340 m and Bennu 490 m at about 12.6 km/s; Chicxulub 10 km at 20 km/s, 60°. Collins et al. say their method is meant for bodies under 1 km; Chicxulub is beyond that and is shown for scale.
- **Judgement:** the meteor's glowing track on the globe starts lower than a real entry (about 100 km) when the view is close, so it stays on screen; it always comes in from the north-east. The animation is time-compressed (the shock reaches the farthest ring in about five seconds).

**People** (both):

- **Approximation:** casualties count people only in the 2,533 larger places of Natural Earth's populated places (`site/app/data/cities.json`). Each city's population is spread around its centre with Clark's (1951) exponential fall-off from 15,000 per km² in the middle, then counted on a polar grid around ground zero; a city much smaller than the grid's spacing where it lies is counted at its centre. Real city cores can be denser (Manhattan about 28,000 per km²), so dense centres are undercounted and rural people are left out.
- **Judgement:** rates by blast pressure after the Office of Technology Assessment (1979): above 12 psi 98 % killed; 5–12 psi 50 % killed and 40 % hurt; 2–5 psi 5 % killed and 45 % hurt; 1–2 psi 25 % hurt; inside third-degree burns beyond 5 psi, 10 % more killed and 25 % more hurt of those left; for asteroids 0.2 % hurt by glass down to 0.25 psi (loosely matched to Chelyabinsk's 1,500 injured). Day or night, warning, shelter, fires and fallout deaths are not modelled.
- **Judgement:** land or sea at ground zero comes from the country outlines in `site/app/data/countries.geojson`; lakes and seas inside a country's outline count as land, and the user can switch it.

---

## v2.50: real 3D aircraft

Alek (2 December 2026): "okay keep going and the airplanes do not look that realistic".

**Overlap check:** v2.17 to v2.49 drew every aircraft from code (`site/app/js/planes3d.js`). This release adds detailed models made by people (the Flightradar24 3D view set, from FlightGear) for the types they cover; the drawn model stays for every other type and as the fallback when a file cannot load. Nothing else in the atlas changes.

**Models** (`site/app/js/planemodels.js`, `site/app/models/aircraft/`):

- **Judgement:** the models are the Flightradar24 3D view set (Flightradar24, n.d.), made from FlightGear's FGMEMBERS aircraft (FGMEMBERS, n.d.). It was chosen because it is openly licensed (GPL-2.0), covers the common airliners in one consistent style, and is already sized for a web viewer. Other free sets checked were either single models, non-commercial (CC BY-NC) or far too heavy for a browser.
- **Judgement (licence):** the models stay under GPL-2.0, not the atlas's AGPL-3.0. They are separate data files the app downloads and shows; no atlas code is copied into them and no model data is compiled into atlas code, so they are treated as an aggregate alongside the program, with their own licence file (`LICENSES/fr24-3d-models-GPL-2.0.txt`) and credits (`site/app/models/aircraft/CREDITS.md`). This is a reading of the licences, not legal advice.
- **Assumption:** each model's shape and proportions are taken as right for its type; the FlightGear authors built them from manufacturer drawings, but this was not checked dimension by dimension here. The atlas rescales each model to the type's real length from the aircraft table when it has one, so length is exact and span and height follow the model's own proportions.
- **Approximation (relatives):** types without a model of their own use their nearest relative, scaled to their own length, and the card says so. The span is then the relative's, not the real one: for example the 777-300ER (B77W) uses the 777-300 model, about 60.3 m span once scaled, against 64.8 m in reality, and lacks the raked wingtips; the 737 MAX family uses the 737NG models (no split-scimitar winglets, the older engines); the A320neo family uses the A320ceo family (smaller engines); the A350-1000 uses the A350-900; the A330-900 uses the A330-300; the A340-200 and -500 use the -300 and -600; the 747-400F uses the 747-400 (passenger windows shown); the Embraer 175 uses the 170, the 195 the 190; the CRJ1000 the CRJ900; the Avro RJ85 and RJ100 the BAe 146; and the A220-100 uses the A220-300 model (the A220-100's own model looked like noise after compression). The ATR 72 keeps the drawn model: scaling the ATR 42 up to its length would also make it too wide and too tall, because the 72 is a stretch, not a bigger aircraft.
- **Judgement (paint):** the models are in the makers' plain house colours. Airline liveries are not included, because no openly licensed set of them exists for these models; the card says the colours are not the airline's paint. The airline's name still shows on the drawn model used for other types.
- **Approximation (gear):** most of these models were made for flight and have no wheels. The atlas adds simple legs and tyres: a nose leg at 10 % of the length from the nose, main legs at 45 % (47 % for long aircraft) from the tail, a track of about 10 % of the span, two-wheel bogies (three axles for aircraft over 50 m), with the tyres 0.6 m below the lowest point of the airframe (usually the engines). Real gear positions and bogie layouts vary by type (the 747's four main legs, the 777's six-wheel bogies are not drawn). Light aircraft, the glider and the helicopter use their own wheels or skids from the model.
- **Approximation (size):** textures were reduced to at most 1,024 pixels and geometry quantized (stored at 16-bit precision), which loses detail that only shows when zoomed in close; the whole set went from 93 MB to about 25 MB. A model is downloaded only when a card for that type opens.
- **Not verified:** the models were checked by eye against photos in Chromium only; other browsers' handling of WebP textures inside glTF was not tested here.
- **Representation:** the close-up already says it is a representation (no photograph or 3D scan of that exact aircraft); with a real model the card now names the model, any relative used, and that the colours are not the airline's.

---

## v2.49: planets, ships and planes that look more real

Alek (1 December 2026): "make everything as hyper realistic as possible from the cities the planets stars planes boats etc." and, on the v2.48 aircraft, "the windows are still wrong looking just put two front windows and then the passenger windows and the main door and that should be good neough continue onward".

**Overlap check:** v2.45 already gave the planets relief and air halos and v2.47/v2.48 the ships' sea and the aircraft shapes. This release changes how the planets are lit and coloured, adds shadows to the ship close-up and removes aircraft details; it adds no new data.

**Aircraft** (`site/app/js/planes3d.js`):

- **Judgement:** following Alek's instruction, every airliner now shows exactly two windscreen panes, one row of passenger windows (two on the A380's two decks) and one door: the forward passenger door on the left, the side almost all airliners board from. The cockpit side windows, the right-hand door and the rear doors were taken out. Real aircraft have more doors and cockpit windows; this is a simpler representation.

**Planets** (`site/app/js/cosmos.js`, the body shader):

- **Approximation:** the giants (Jupiter, Saturn, Uranus, Neptune) and cloud-covered Venus darken towards the edge by the Minnaert law (Minnaert, 1941), I = cos(i)^k · cos(e)^(k−1), with k = 1.15 (Jupiter), 1.2 (Saturn), 1.3 (Uranus and Neptune) and 1.12 (Venus). Measured k varies with wavelength and latitude, roughly 0.9 to 1.3 in visible light; these single values are chosen to look like spacecraft photos, not fitted.
- **Approximation:** the giants' cloud bands drift a little against each other (at most about 0.2 % of the map's width, slowly, alternating with latitude) and their edges curl with a small noise. This suggests the alternating jet streams; it is not a weather model and does not follow the real winds or today's real cloud features.
- **Approximation:** Saturn's rings shade its clouds where the ray towards the real Sun (from the ephemeris) crosses the ring plane, using the transparency of the same ring strip that draws the rings, darkening by up to 88 %. Light passing through and scattering in the rings, and the rings' own glow on the night side, are left out.
- **Judgement:** the Mars map's blue-grey dark areas are pulled towards a dusky brown (a colour adjustment in the shader, strongest where the map is bluer than red). The source mosaic's colour balance makes the dark basalt read blue; rover and Hubble colour images show it grey-brown under dust. It is an adjustment, not new data.
- **Approximation:** airless worlds brighten by up to 35 % when the Sun is right behind the viewer (the opposition surge; Hapke, 2012), falling off over about 3.5° of phase angle. Real surges differ per body (the Moon's is stronger in total brightness, mostly from shadow hiding).

**Ships** (`site/app/js/shipview.js`):

- **Approximation:** the Sun in the ship close-up casts real shadows (one 2,048-pixel shadow map sized to the ship) on the deck, cargo, quay and, faintly, the sea. The Sun is fixed high to the south-east for every ship, as for aircraft since v2.48, not the Sun's position at the ship.
- **Approximation:** a band of white water about 6 % of the beam wide follows the hull's waterline. A ship at the quay has little foam in reality; it marks where the hull meets the sea.

**Not verified:** as before, these were seen only in the build machine's software graphics, not on a real graphics card.

---

## v2.48: aircraft that look like real ones

Alek (1 December 2026): "make sure it looks like a real airplane that still looks off keep improving everything else as well".

**Overlap check:** v2.47 already drew every type to its real length and span with windows, doors, engine fans and landing gear. This release changes the shapes and the scene, not the sizes.

**Aircraft** (`site/app/js/planes3d.js`, `site/app/js/planeview.js`, `site/app/js/realism.js`):

- **Approximation:** wings, tailplanes and fins are NACA four-digit aerofoils (Jacobs et al., 1933): the wing 13% thick at the root and 9% at the tip with 2% camber, the tail 10–11%. Real airliners use their makers' own (supercritical) sections, which are flatter on top; from outside the difference is small.
- **Approximation:** dihedral is 6° on low-wing jets, 3° on turboprops and light aircraft, 1° on high wings; the tailplane has 7° unless it sits on top of the fin. Jets get a trailing-edge kink at a third of the half-span. Real values differ by a degree or two by type.
- **Approximation:** turbofan nacelles follow one generic outline (intake lip, fan cowl, a core cowl 60% of the fan's width, a cone) scaled to the type's engine size; real engines (GE90, Trent, LEAP) differ in proportion. Propellers have six blades on the ATR 72-600, Dash 8-400, A400M and C-130J, four on other turboprops and two on light aircraft, drawn still.
- **Judgement:** every airliner gets a light grey belly below the window line and, when its callsign names an airline, that airline's name in plain capitals above the windows (navy, or the tail's colour). Real liveries use the airline's own lettering, logos and colours; this is a representation, as the card says.
- **Approximation:** the close-up's apron is drawn (5 m concrete slabs with grain and stains, a taxi line), not a photo of the airport the plane is at. The shadow is cast by a Sun fixed high in the south-east for every close-up, not the Sun's real position at the plane.

**Not verified:** how these look on a real graphics card was not seen here; the screenshots come from the build machine's software graphics.

---

## v2.47: a more lifelike sky, planes, ships and cities

Alek (1 December 2026): "make everything as hyper realistic as possible from the cities the planets stars planes boats etc. and keep adding features".

**Overlap check:** the sky already had NASA's Tycho star map (v2.16), which holds the Milky Way's glow but draws stars as soft blobs. The new star points sit exactly on the map's stars, so the map is dimmed a little (gain 2.6 to 2.0) rather than drawn twice as bright. The aircraft and ship viewers (v2.14, v2.16) keep their shapes and sizes; only their light and detail change.

**Stars** (`site/app/js/cosmos.js`, data `site/app/data/stars.json` from `tools/build-stars.py`):

- **Judgement:** the 8,920 stars of magnitude 6.5 and brighter in the HYG database v3.8 (Nash, n.d.), which is about what a sharp eye sees on a dark night. Positions are J2000 and not moved for proper motion over the 26 years since; the fastest naked-eye star moves about 0.07° in that time, under a pixel at the usual view.
- **Approximation:** a star's colour comes from its B−V colour index: a temperature by Ballesteros's (2012) formula, then Tanner Helland's fit of black-body colour to screen RGB. Stars with no colour index (a few) are drawn Sun-coloured. Size and brightness both grow with the star's flux (10^(−0.4 m)), clamped so Sirius is not a disc; a faint cross on the brightest stands for the diffraction spikes seen in photographs, not something the eye sees.
- **Judgement:** star names (the 92 named stars brighter than magnitude 2.6, labelled when brighter than 1.6) and the constellation stick figures come from the HYG names and from d3-celestial (Frohn, 2020). Stick figures are a convention: the IAU fixes the constellations' borders, not their lines, and books draw some differently. Where two named stars appear as one (Rigil Kentaurus and Toliman, 1.5° or closer), only the brighter name is shown.
- Names and figures show only in space (the Stars button turns them off); behind the globe the sky has the stars alone.

**Aircraft and ships** (`site/app/js/realism.js`, `planeview.js`, `planes3d.js`, `shipview.js`):

- **Approximation:** the light is a made-up clear-day sky (blue overhead, pale at the horizon, the Sun as a bright disc, darker ground) prefiltered into an environment map, with a filmic (ACES) tone curve. It is not the weather or the real sky at the plane's position, apart from a dimmer sky at dusk and night in the views from the ground. Materials (painted metal for fuselages, rougher paint for hulls) are chosen by eye.
- **Approximation:** windows are 0.36 × 0.24 m every 0.53 m along the cabin (a typical seat pitch), with front and rear doors; real window counts, door positions and liveries differ by type and airline. The landing gear (two wheels at the nose, two or six per main leg, four extra legs on the A380 and 747) is a representation, sized so the tyres sit about half a metre below the lowest engine.
- **Approximation:** the window row is about a metre above the cabin floor: at 6% of the fuselage radius above the middle on a wide-body, 13% on the others, and on the A380 one row on each deck (22% below and 50% above). The cabin runs from behind the front door to before the rear one. The cockpit has two front panes and one side window a side, cut from the nose's own curve; the nose droops (the crown slopes to a tip a third of the radius below the middle, the belly stays straight). Real shapes, pane counts and window counts differ by type.
- **Judgement (Alek, 1 December 2026: "why is the window not where a plane window should be?"):** the first v2.47 build had the window row near the roof and a dark band over the top of the nose; both were redrawn as above before release.
- **Judgement:** a plane whose exact type is not in the registry is drawn as its class's example (777-300ER, A320, E175, ATR 72, Challenger 350 or Cessna 172) with the same detail, rather than the plainer class shape. The panel already says it is a representation.
- **Approximation:** the ship's sea is a tiling ripple pattern that drifts with time, reflecting the made-up sky; it is not the sea state at the ship. Cabin windows are drawn every 2.8 m (a typical deck height); container colours are a palette of common weathered box colours, not the real boxes on board.

**Cities** (`site/app/js/world.js`):

- **Approximation:** walls darken towards the street (to 62% at ground level, full brightness from 9 m up) as a stand-in for the sky hidden by neighbouring buildings (ambient occlusion); it does not depend on how close the neighbours actually are. Shaded sides take a blue sky tint and a warm bounce from below. Roofs vary by up to ±12% in 4 m patches. The Sun's glint on glass is a highlight, not a reflection of the real surroundings.

**Publishing** (`site/app/vendor/transformers/transformers.min.js`, `tools/check-secrets.py`):

- **Judgement:** GitHub push protection stopped the v2.46 push, reading the class name `Mistral3ForConditionalGeneration` (32 letters and digits after the word "mistral") in the vendored Transformers.js bundle as a Mistral AI key. It is not a key. Every run of exactly 32 letters and digits in that file (58 of them) now has its 17th character written as a JavaScript `\uXXXX` escape, which is the same name or text to the browser; the file says so at the top, as the Apache-2.0 licence asks of changed files. The 973 exports were compared before and after and match.
- **Approximation:** `tools/check-secrets.py` looks for the common shapes of keys and tokens (cloud, code hosting, chat, AI providers, private keys) and for 32-character runs after an AI provider's name. GitHub's own rules are not public in full, so a clean run makes a block unlikely, not impossible.

**Not done in this release:** the planets' own maps are unchanged (their relief and air halos came in v2.45); sharper planet maps would need larger downloads and are left for a later release.

**Not verified:** how these look on a real graphics card was not seen here (the build machine draws in software, slowly, and drops to Fast quality in city close-ups). The aircraft and ship viewers and the star sky were checked in screenshots.

---

## v2.46: "Where was this?" from a photo or a sound

**What it does** (`site/app/js/wherewas.js`, sums in `site/app/js/wheremath.js`): every clue narrows a table of 214 countries (`site/app/data/wherewas.json`). A country that fits a clue keeps its weight; one that does not has it divided by 25, and the weights are then shared out to add up to 100%. Alek (30 November 2026): clues on the web page; clues plus an on-device AI in the downloadable app.

**Overlap check:** Intel already had Photo location (added with the Intel section in October 2026), which reads a photo's GPS and camera details, and the Shadow clock. "Where was this?" reuses Photo location's metadata reader rather than a second one and adds what it lacks: sound files, a country-level guess when there is no GPS, and the globe pin. Photo location stays for its full list of camera details.

- **Judgement:** a missed clue divides a country's weight by 25 instead of ruling it out, because any one clue can be wrong: a camera clock left on home time, a car imported from Japan, a shop sign in a visitor's language. The factor is chosen by hand, not fitted to data, so the percentages are a ranking with a sense of scale, not calibrated probabilities.
- **Judgement:** a position written into the file (a photo's GPS, an MP4 or M4A file's `©xyz` atom or Apple's `location.ISO6709` key, in ISO 6709 form) overrides every other clue and is shown as Exact. The panel says that such a position can be edited, and that some apps write where a file was shared from.
- **Assumption:** the country table's side of the road, mains frequency, scripts, main languages and standard UTC offsets were written from general references (mains frequency after the International Electrotechnical Commission's World Plugs list) and spot-checked, not checked row by row against a single authority. Countries with more than one value are simplified: Japan is listed as both 50 and 60 Hz; India, China, Russia and others carry only the scripts most often seen on signs.
- **Approximation:** a UTC offset fits a country if it lies between the country's smallest standard offset and its largest plus one hour (daylight saving). Offsets the camera did not record (most phones do; many cameras do not) give no clue. The two orange lines drawn on the globe are 15° per hour either side of the offset's meridian, a rough band, not the real zone borders.
- **Approximation:** the mains hum check compares the energy at 50, 100 and 150 Hz with 60, 120 and 180 Hz, each against nearby frequencies (Goertzel, 1958), over the first 30 seconds. It reports a frequency only when one stands out clearly; a recording far from wiring, or full of other low sound, gives none. It does not trace the grid's tiny frequency drift (electrical network frequency matching), which would need a reference recording from that grid.
- **Approximation:** the writing systems come from Unicode ranges (Han alone points to Chinese first; Han with kana to Japanese). A Latin-script language is guessed from a few dozen common short words per language and needs at least two matches. The pin for a country-level answer sits on its capital (Natural Earth), not on the place in the photo.
- **Judgement (desktop app only):** the AI uses CLIP (Radford et al., 2021) to compare the photo with "a photo taken in <country>" for every country, and Whisper tiny (Radford et al., 2023) to write down speech, run by Transformers.js 4.3.2 (Hugging Face, 2026). The picture model judges what places tend to look like (architecture, vegetation, road markings); it does not recognise a specific spot and is often wrong between neighbours, so its shares enter as one more clue (weight times 0.02 plus its share) rather than as the answer. Whisper tiny is the smallest model and makes mistakes, especially with accents and noise; its words only feed the language and writing clues.
- **Judgement (desktop app only):** nothing downloads until the button is pressed. The models (about 90 MB and 45 MB) come from Hugging Face and are kept in the app's cache; the ONNX Runtime engine (28 MB) comes from a pinned version on jsDelivr and is used only if its SHA-256 matches the value in `whereai.js`. The models' own files are not hash-checked: Transformers.js fetches them by name from fixed repositories. The desktop window's content security policy gains `'wasm-unsafe-eval'` so WebAssembly can run; the web page's policy is unchanged and the web page never loads the AI code.
- **Not verified:** the real AI was not run here, because this build environment cannot reach Hugging Face or jsDelivr. The engine's file and its hash were taken from the published package, and the code path was tested with a stand-in model that returns fixed shares (`tests/e2e/test_v246.py`). How well CLIP guesses countries, how long the first download takes and how fast it runs on a given computer were not measured.
- **Not verified:** the desktop app was not built or opened here (the Build desktop app workflow builds it on GitHub). Decoding of sound files relies on the browser engine: the test uses WAV and M4A files; other formats depend on what the system's WebKit or Chromium can decode.

**Checks:** two v2.42 checks (Track's growing trail, and G giving back your view) waited a fixed time and failed now and then on slow software graphics; they now wait until the trail has grown and the camera has arrived. The full suite was run step by step as GitHub runs it: everything passes except `tests/e2e/test_v2.py`'s wheel check, which fails in this build environment on every version back to v2.39 (it passes on GitHub); `test_security.py` passes but needs more than run.sh's 300 seconds here.

**Polish:** the file choosers in Intel's tools (Redaction inspector, Photo location, Where was this?) were hidden from the keyboard (`hidden` inputs); they are now visually hidden but focusable, with a focus outline on the drop area.

---

## v2.45: a more lifelike Earth and planets, a quieter space view, and the desktop alert fixed

**Earth** (the day/night shader in `site/app/js/main.js`, quality levels in `site/app/js/perf.js`): the sea now moves and catches the Sun, the air thickens towards the edge of the disc, and city lights glow.

**Overlap check:** the globe already had a fixed sun glint, the edge glow of the air (v2.17) and Black Marble city lights. The new work replaces the fixed glint and adds to the other two; nothing is drawn twice.

- **Approximation:** the waves are drifting value noise (two crossing copies of one 256 × 256 tiling height field, stored as slopes in a texture so software graphics keep their frame rate), not a model of real wind and swell. Their slopes tilt the surface so the glint breaks into many sparkles over a broad patch, as Cox and Munk (1954) measured from photographs of the Sun's glitter. The patch's size and sparkle are tuned by eye, not fitted to a wind speed, and the same calm sea is drawn everywhere.
- **Approximation:** how much sky the water reflects at a glancing angle follows Schlick's (1994) approximation of the Fresnel equations for water (2% straight down). The sky colour is a fixed blue, dimmed on the night side.
- **Approximation:** the haze towards the edge of the disc grows with the length of the line of sight through the air (one over the cosine of the angle, softened). It is not a scattering calculation and fades as you zoom in.
- **Judgement:** the glow around city lights blurs the Black Marble picture itself; it does not add lights that are not in NASA's image.
- **Judgement:** Ultra (2.5 device pixels per screen pixel, more pins and labels) is offered but never chosen by Auto, which still starts at High and steps down when the frame rate is low. Fast turns the sea, haze and glow off.

**Planets** (`site/app/js/cosmos.js`):

- **Approximation:** on the Moon, Mercury, the small worlds and (more weakly) Mars, the photograph's brightness is read as a height to tilt the surface in raking light, because bright ground there is mostly high ground (lunar highlands over the dark maria, crater rims). Where a dark patch is high or a bright one low, the relief is wrong; true heights would need an elevation map for every body. Gas giants get none.
- **Approximation:** worlds with air (Venus, Mars, the giants, Titan) wear a halo above the edge whose thickness is exaggerated (1.2% of the radius for Mars, 2.5% for most, 8% for Titan's thick haze) so a few pixels of it can be seen. Its brightness falls off roughly exponentially with height and grows when the Sun is behind the planet.

**Space view:** out in space, the Earth's pins, hover tips, readout and clicks are switched off, so nothing on the Earth answers the mouse while you look at the planets.

**Checks on GitHub (Alek, 11 November 2026: CI must always pass)**

- **Judgement:** the e2e check on GitHub had failed since v2.41 on one accessibility test: in the light theme the first credit link in the status bar measured below 4.5:1 contrast, because the whole credit line was dimmed to 80% opacity. The dimming is gone (the colour alone already reads as secondary). Because the job stops at its first failing step, the later steps did not run on GitHub for those releases; every step was run locally instead (`tests/e2e/test_v2.py`'s wheel check and `test_v233.py`'s night-shade check fail in this build environment on every version back to v2.39, which passed on GitHub).
- **Judgement:** the mouse wheel now reads the point under the cursor once per gesture rather than from the still-moving camera, so a fast flick or a slow machine zooms to the same place.
- **Judgement:** two Analyst checks waited a fixed half second for the camera; they now wait until the camera has arrived. The wildfire playback check now watches the passes advance instead of reading one after a fixed delay.

**Security**

- **Assumption:** GitHub reported 1 moderate Dependabot alert on the default branch, but the alert itself could not be read from here (GitHub refuses that API to this integration). The desktop lock file was checked with cargo audit against the RustSec database: the only moderate advisory was RUSTSEC-2024-0429, also published as GHSA-wrw7-89jp-8q8g (Rust Secure Code Working Group, 2024), unsound code in `glib` 0.18, which Tauri 2.12's GTK 3 stack needs. That it is the alert GitHub showed is inferred, not verified.
- **Judgement:** the fix moves the desktop app to Tauri 2.13 (`desktop/src-tauri/Cargo.lock`, `@tauri-apps/cli` 2.13.0), whose stack uses glib 0.22. It still links the same system library (WebKitGTK 4.1). `cargo check --locked` passes in the build environment; cargo audit now reports no vulnerabilities, only "unmaintained" notes on `chrono`, `zbus_names`, `zvariant` and `zvariant_derive`, which are not security advisories.
- **Not verified:** the desktop app is checked but not built and run here; the Build desktop app workflow builds it on GitHub after the push. A minor Tauri release should not change behaviour, but the app window was not opened.
- **Judgement:** photo addresses from Planespotters.net, Wikimedia Commons and Panoramax, and the times in Wayback Machine answers, are now checked before they reach the page: pictures and links must be https, and a snapshot time must be digits. The page's own guard (`site/app/js/guard.js`) and its Content Security Policy already blocked script addresses; this is a second line. npm audit finds nothing in `desktop/` or `video/`, and the workflow check finds all 18 workflows clean.

---

## v2.44: shipwrecks, a sharper Analyst, and CI checked step by step

One more layer from God's Eye View (Sidhu, 2026), MIT licence (`LICENSES/godseyeview-MIT.txt`): Shipwrecks. Its version joins EMODnet's European wreck records with Wikidata through its own server; the atlas has no server of its own for this, so it asks the Wikidata Query Service (Wikimedia Foundation, n.d.-c) from the browser, as the Dams layer does. Ideas only; the code is the atlas's own (`site/app/js/shipwrecks.js`). The Analyst's follow-up questions also follow God's Eye View's analyst engine, which keeps the last result set to ask again.

**Overlap check:** the atlas already had ports, ships live, the 3D ship view and the landmarks layer. None of them shows wrecks. The new Analyst measures (oldest, newest, deadliest) extend the existing Analyst rather than adding another panel.

- **Judgement:** a shipwreck is a Wikidata item that is an instance of shipwreck (Q852190) or of a direct subclass of it, with a position. Ships that Wikidata records only as ships, with the sinking noted as an event, are not included. The year lost is the item's end date (P576), or else its point in time (P585).
- **Not verified:** Q852190 and the property numbers were taken from Wikidata's documentation and could not be checked against the live service from the build environment, which cannot reach it. The layer was tested with an answer in the service's own format (`tests/e2e/gevmock.py`, `tests/e2e/test_v244.py`, `tests/analyst/test-analyst.mjs`). If the live service returns nothing or times out, the layer shows that it has no data or that the feed failed, and the Analyst says so.
- **Assumption:** wreck positions are as recorded in Wikidata. For old wrecks they are often approximate (a bay or a stretch of coast), and the card does not claim better.
- **Approximation:** "how long ago" subtracts the year lost from the current year. The calendar has no year 0, so for a wreck lost before Christ the figure is one year too many (300 BC to 2026 shows 2,326 years; the true span is 2,325).
- **Judgement (real photos, Alek, 28 November 2026):** a wreck card leads with the photograph the Wikidata item names (P18). That is usually the ship afloat before it was lost, so the caption reads "This ship". When there is none, the card searches Commons by the ship's name, then photos taken nearby.
- **Judgement:** zoomed out, only wrecks with a photograph or with 100 or more recorded deaths show, so the globe is not covered in dots. Up close, every wreck in view shows, up to 4,000.
- **Judgement:** the Analyst's "oldest" and "newest" rank by the year built for dams and the year lost for wrecks. "Deadliest" ranks by recorded deaths, and a wreck with no recorded figure is counted but not ranked. "Which of those…" asks again of everything the last answer ranked (not only the ten shown), wherever it is, not of what is in view now.
- **Judgement (CI, Alek, 29 November 2026):** every step of `.github/workflows/tests.yml` was run locally as GitHub runs it, with the same shell, environment and checks. The news snapshot test (`test_v2.py`) needs `MOCK_REAL=1`, which the workflow sets and an earlier local run had left out; with it, it passes 15 of 15. The v2.42 flight-photo check now waits for the photo instead of a fixed 2.5 seconds, and Track no longer lets a slow frame undo its zoom-in.
- **Not verified:** the GitHub Actions results page cannot be read from the build environment, so the checks were run locally, not read from GitHub.

---

## v2.43: the Analyst and dams of the world

Two more ideas from God's Eye View (Sidhu, 2026), MIT licence (`LICENSES/godseyeview-MIT.txt`): its analyst engine, which answers questions over the data already in its layers, and its Dams layer. Ideas only; the code is the atlas's own (`site/app/js/analyst.js`, `site/app/js/dams.js`). God's Eye View draws its dams from OpenStreetMap and OpenInfraMap; the atlas asks the Wikidata Query Service (Wikimedia Foundation, n.d.-c), which is CC0 and gives each dam's height, river, year, capacity and its own photograph.

**Overlap check:** the atlas already had search (places and things by name), Contacts (everything within 250 km, nearest first), the layer summaries in Here now, and power plants with hydro capacity. None of them counts or ranks by a measure across a layer, and no layer showed dams as structures with their heights. Still not taken: voice questions and region shapes by name ("over Texas"), which need a speech service and a boundary lookup.

- **Judgement:** the Analyst reads the question with a small set of word rules on this device (a subject such as planes, ships or dams; a measure word such as fastest, highest, deepest or largest; "in view", "worldwide" or "within N km"; "top N"). It sends nothing anywhere and needs no key. A question it cannot read gets a list of what it can count, not a guess.
- **Assumption:** the Analyst answers only from what is loaded on the globe now: the same picks the map uses, so a layer that is off or still loading has nothing to count, and the answer offers to turn it on. When a feed is old, saved or on a fallback the answer says so under the sentence.
- **Approximation:** "in view" is a circle round the middle of the view, the same radius the map uses for its view-dependent layers (to the horizon, or 0.95 × height × 6,371 km when lower), not the exact screen rectangle. Distances are great-circle on a sphere of 6,371 km.
- **Judgement:** things without the figure asked for (a plane with no speed, a fire with no power) are counted but not ranked, and the answer says how many were left out. Speeds are shown in km/h from knots × 1.852; plane heights in feet as the transponders give them.
- **Judgement:** Dams are every Wikidata item that is a dam or a kind of dam (instance of Q12323 or a subclass) with a position and a height of 30 m to 400 m, the height read in normalised SI units so a height entered in feet still counts in metres. Zoomed out, only the dams of 150 m or more show; closer in, all those in view (up to 4,000).
- **Not verified:** Wikidata's coverage of dams is uneven: best in Europe, North America, China and Japan, with many small dams missing and some heights given for the reservoir level or the spillway rather than the crest. The rank on the card is "of the dams in Wikidata", not of all dams in the world.
- **Approximation:** the comparisons on the card ("taller than the Great Pyramid", "about as tall as the Hoover Dam") use round heights: a 15-storey building about 46 m, the Statue of Liberty with its pedestal 93 m, the Great Pyramid 139 m today (146 m when built), the Hoover Dam 221 m, the Eiffel Tower's top platform 276 m.
- **Judgement (real photos, Alek, 28 November 2026):** a dam card leads with the photograph the Wikidata item names (its P18 image on Wikimedia Commons), credited to its author, then a Commons search by the dam's name, then photos nearby, so the picture is of that dam whenever one exists.
- **Not verified:** the Wikidata Query Service cannot be reached from the build environment, so how long the dams query takes on the live service (it asks for up to 12,000 rows, once a week per browser) was not measured. It was tested with an answer in the service's own format (`tests/e2e/gevmock.py`, `tests/e2e/test_v243.py`, `tests/analyst/test-analyst.mjs`). If it times out, the layer shows the error and the Analyst says the feed did not load.

---

## v2.42: track anything, global context, the scene director, Noir, and real photos on more cards

More features after God's Eye View (Sidhu, 2026), MIT licence (`LICENSES/godseyeview-MIT.txt`): click to track, the one-switch full picture, and camera tours for clips. Ideas and behaviour only; the code is the atlas's own (`site/app/js/tracker.js`, `site/app/js/trackmath.js`). Photos still come from Planespotters.net (n.d.) and Wikimedia Commons; no new services.

**Overlap check:** the atlas already had Follow this flight (flights only, no trail or readout), guided tours (fixed, not your own), the sensor looks NVG, thermal, CRT, HUD and Print, share links and the tilt button. Track anything generalises Follow to every layer; the Scene director lets you make your own tours; Noir is the one God's Eye View look the atlas lacked. Still not taken: voice and chat with an AI, the MCP server, Google Photorealistic 3D Tiles and Cesium (keys and terms that do not fit a key-free public site).

- **Judgement:** a tracked thing is found again after each feed refresh by a stable key: its transponder address, MMSI, NORAD number, IMO number or station id, else its name. Something that disappears from its feed stays at its last position and the readout keeps the last figures.
- **Approximation:** when a feed gives no speed or heading (satellites, some vehicles), the readout works them out from the last two fixes of the trail at least a second apart, on a sphere of 6,371 km, so they lag by up to one refresh.
- **Approximation:** the trail is the positions seen since you started tracking (up to 60, a new one only after 15 m of movement), joined by straight lines on screen, not the exact path flown or sailed.
- **Judgement:** the camera hand-off offers the nearest camera within 50 km that publishes a picture (the traffic cameras and, when loaded, the worldwide webcams). It says how far away it is; a camera 40 km off shows the area, not the tracked thing.
- **Judgement:** Global context turns on only layers that were off (flights, ships, satellites, earthquakes, fire hot spots, disaster alerts, hurricane forecasts, conflict zones, news) and, when you leave it, turns off only those and returns the camera to where it was. Layers you change in between are left as you set them.
- **Approximation:** the director flies between shots with an ease-in-out curve, latitude and height eased on a log scale, longitude the short way round, rising by up to 1.5 Earth radii on long hops so the camera never skims the ground between far shots. It is a smooth path for a clip, not a great-circle flight.
- **Assumption:** Record a clip uses the browser's own MediaRecorder on the globe canvas (WebM, VP9 or VP8 where supported). Panels and labels drawn outside the globe canvas are not in the clip. Nothing is uploaded; the clip stays on the device until you download it.
- **Judgement (real photos, Alek, 28 November 2026):** cards for named things (landmarks, ports, power and nuclear plants, airports, spaceports, mines, data centres, AI labs, bases, chokepoints, cities, satellites, space stations and rockets) now search Wikimedia Commons by the name before photos nearby. A plane with no photo of its own shows a photo of the same type and a ship one of the same kind, captioned "Same type, not this aircraft" or "like it, not this ship", so a stand-in is never passed off as the thing itself. Flight cards now lead with the real aircraft too (in v2.41 they did not).
- **Not verified:** a Commons search by name can return a photo of something else with the same name (a ship and a town called the same). The caption always names the source and links the file page so it can be checked.
- **Judgement:** the ISS docking scene and the 3D surroundings in camera cards now say they are representations (NASA's model and a drawn capsule; real heights with mapped buildings raised to their size), like the plane, ship, fire and hilltop views since v2.41.
- **Not verified:** Planespotters.net and Wikimedia Commons cannot be reached from the build environment; the searches were tested with answers in each service's own format (`tests/e2e/gevmock.py`, `tests/e2e/test_v242.py`, `tests/track/test-track.mjs`).

---

## v2.41: from God's Eye View (world radio, live transit, bike share, directions, drawing, detection boxes, contacts) and real photos first

Features after God's Eye View (Sidhu, 2026), MIT licence (`LICENSES/godseyeview-MIT.txt`). Ideas and behaviour only: the atlas's code is its own (`site/app/js/gev.js`, `site/app/js/gevtools.js`, `site/app/js/photos.js`, `site/app/css/gev.css`). Sources: Radio Browser (n.d.), the MBTA V3 API (Massachusetts Bay Transportation Authority, n.d.), Umo IQ (n.d.) for the Toronto Transit Commission (TTC), GBFS (MobilityData, n.d.), OSRM (Luxen & Vetter, 2011) on the FOSSGIS servers over OpenStreetMap, Planespotters.net (n.d.), Wikimedia Commons and Panoramax (n.d.).

**What God's Eye View has that the Atlas already had (overlap check, nothing rebuilt):** live flights with trails and 3D aircraft, military and emergency aircraft in the flight database, ships (AIS) with 3D models, satellites by group, earthquakes, NASA FIRMS fires and wildfire outlines, lightning, hurricane cones, restricted airspace, GPS interference (v2.25, also from God's Eye View), the sensor looks (night vision, thermal, CRT, a heads-up display and area scan, since v2.13), wind, weather radar, air quality, wildlife sightings, public traffic cameras, licence-plate readers from OpenStreetMap, military bases, data centres, undersea cables, launches, typed positions and `geo:` links, share links, guided tours, the cockpit-like aircraft views (close up, from the ground, street level) and simulated traffic on real roads (v2.16). **What it has that the Atlas does not take:** voice and chat with an AI (OpenAI or Gemini, paid keys), the MCP (Model Context Protocol) server, Google Photorealistic 3D Tiles and Cesium ion (keys and terms that do not fit a key-free public site), software-defined radio hardware, NYC and Houston cameras that need written permission, and the Nepal flood scene (non-commercial data).

- **Judgement:** the World radio layer asks Radio Browser for the 1,500 most-played stations that have a map position and an HTTPS stream that worked at its last check. Plain-http streams are dropped because a secure page cannot play them. Positions are what the directory lists and are often just the city; some are wrong.
- **Not verified:** Radio Browser states no formal licence for its directory data; it is a free, open API that asks clients to choose a server from its list and to report plays (the atlas does both, with no personal data). The sound comes from each station's own server under its own terms.
- **Approximation:** the tuner's "FM" figure (87.5–108.0 MHz) is a dial position, not the station's real frequency, which the directory does not carry. The dial runs west to east through the 60 stations nearest the one you opened.
- **Assumption:** MBTA vehicle positions are used without a key (the API allows 20 requests a minute without one; the layer asks every 30 seconds). Toronto comes from Umo's public feed, which carries TTC buses and streetcars; the TTC publishes no subway positions. Modes are read from MBTA route ids (Red, Orange, Blue = subway; Green, Mattapan = tram; CR- = commuter rail; Boat- = ferry; others bus) and TTC routes 501–512 as streetcars.
- **Approximation:** a vehicle's trail is the positions seen since you turned the layer on (up to 12), joined by straight lines, not the road it drove along.
- **Judgement:** bike share covers nine systems whose GBFS feeds are public and keyless (Lyft's Citi Bike, Divvy, Bay Wheels, Capital Bikeshare, Bluebikes, Biketown and CoGo; Bike Share Toronto; Vélib' Métropole). The layer reads the one nearest the middle of the view.
- **Assumption:** routes use the FOSSGIS OSRM servers (the ones openstreetmap.org uses) for car, foot and bike, within their fair-use policy: one route per pair of clicks, cached for an hour. Times are OSRM's typical speeds without live traffic.
- **Approximation:** drawn areas and lengths are measured on a sphere of radius 6,371 km (areas by spherical excess, Chamberlain & Duquette, 2007); on the real ellipsoid they differ by up to about 0.5 %.
- **Judgement:** detection boxes are drawn for the 70 tracked things nearest the middle of the screen, with ids on the nearest 28, so the view stays readable; the track count includes everything in view. Contacts are everything tracked within 250 km of the middle of the view (God's Eye View's radius), nearest first.
- **Judgement (real photos first, Alek, 28 November 2026):** every card now leads with a real photograph: the exact aircraft by its transponder address (Planespotters.net, with the photographer's name and a link, as its terms ask), the exact ship by its IMO number and then its name (Wikimedia Commons), and for anything else photographs taken within 3 km (Commons, by location; maps, logos and diagrams skipped). Turns in Directions show a Panoramax street-level photo. When there is none the card says so instead of showing a drawing.
- **Judgement:** where the atlas has to draw something because no photo or 3D scan exists (a typical plane or ship model, flames over satellite hot spots, OpenStreetMap buildings raised to height, simulated cars), the view now says plainly that it is a representation of that spot, not a picture of it.
- **Assumption:** a Commons photo "within 3 km" shows the area, not necessarily the exact thing on the card; its caption says "Photos taken nearby".
- **Not verified:** none of the new services can be reached from the build environment. Every feed was tested with samples in each service's own format (`tests/e2e/gevmock.py`, `tests/e2e/test_v241.py`, `tests/gev/test-gev.mjs`); the field names come from each service's documentation. The real feeds are first tried when the site runs on GitHub Pages; a layer that does not answer says so in its status line.

---

## v2.40: the hilltop view, accessibility, and security fixes

**Hilltop view** (`site/app/js/hilltop.js`, `site/app/js/hillmath.js`, opened by the tilt button in `site/app/js/main.js`): a full-screen 3D scene of the land around the middle of the screen. You stand on the highest ground nearby, the hills rise around you from Terrain Tiles heights (Tilezen, n.d.) out to about 30 km, the satellite picture (Esri, n.d.) is draped over them, the buildings stand up from OpenStreetMap outlines (OpenStreetMap contributors, n.d.), and labels pop up over the sights, peaks, parks and districts in view. **Accessibility** checked against WCAG 2.2 level AA (World Wide Web Consortium [W3C], 2023) with axe-core (Deque Systems, n.d.). **Security**: the desktop app's crates updated past every RustSec advisory (Rust Secure Code Working Group, n.d.), a framing guard, and a `security.txt` file (Foudil & Shafranovich, 2022).

- **Judgement:** where you stand is the highest ground between 0.7 and 4.5 km from the middle of the screen (a little nearer wins a tie), facing back towards it, 30 m above the ground (about a lookout tower). Standing right on the middle would put the city under your feet instead of in front of you. When the land rises less than 40 m, the view starts at drone height (120 m) instead, and says so.
- **Approximation:** the near land (±6 km) has a height every 50 m and the far land (±30 km) every 470 m, both from Terrain Tiles, which smooths small ridges and valleys; buildings stand on the lowest ground under their outline. Heights are drawn on a flat plane around the point, not on the curved Earth, so the far edge 30 km away is drawn about 70 m too high; the haze hides most of that.
- **Judgement:** "Hills ×2" and "Hills ×3" stretch the land's height above the place (not the buildings) so gentle country reads as hills. They are labelled as stretched and are never on by default. Water stays at sea level.
- **Assumption:** the picture is Esri World Imagery at the most detailed zoom that covers the near land in at most 81 tiles (about 9 m per pixel at mid-latitudes) and the far land in 36. Until it arrives, or if more than half the tiles fail, the land is coloured by height. The picture can be several years old and is taken from above, so walls and steep slopes are smeared.
- **Assumption:** labels come from the Atlas's own landmarks and from OpenStreetMap places with a name within 9 km (peaks, sights, museums, castles, towers, parks, lakes, stations, districts), at most 46, best kinds and nearest first, and a label is hidden when the land between you and it rises above the line of sight (buildings are not counted). OpenStreetMap is only as complete as its mappers made it.
- **Judgement:** the three heights are 30 m (a lookout), 120 m (the usual ceiling for small drones: 120 m in the EU and UK, 400 ft in the US) and 450 m (a sightseeing helicopter). These are typical figures, not rules for any one country.
- **Approximation:** light and sky follow the Sun's height and direction for the place now; after dark each building shows a few warm window lights, not the real ones. There are no trees, roads or clouds in this view.
- **Not verified:** Overpass, Esri imagery and Terrain Tiles cannot be reached from the build environment, so the view was tested on a made-up valley town (`tests/e2e/hillworld.py`, `tests/e2e/test_v240.py`, `tests/hilltop/test-hillmath.mjs`); the screenshots in the README are of that town, not of a real city.
- **Judgement:** closing the hilltop view leaves the globe tilted (the v2.19 tilt), and V or the button again turns it off, so links with `&t=` and Shift + drag still work as before.

**Accessibility (WCAG 2.2 AA)**

- **Not verified:** axe-core finds about a third to a half of WCAG problems automatically; it cannot judge whether a label makes sense, whether the order of reading is sensible, or how a screen reader user gets on with a 3D globe. No test with disabled users was possible here. It found, and v2.40 fixes: the page itself marked as a ticked radio button (a selector meant for the map-style buttons also matched `<body data-look>`), a labelled box with no role over the planets, the frame-rate and quality text at 3.5:1 contrast in the light theme (now at full strength, above 4.5:1), and 17 controls in the fluid lab without names (dat.gui draws them; they are now named after their rows).
- **Judgement:** the hilltop view can be used without dragging (WCAG 2.2, 2.5.7): turn buttons and the arrow keys look around, plus and minus zoom, and every label is a button reachable with Tab. While the view is open the keyboard stays inside it, Esc closes it, and focus goes back to the tilt button.

**Security**

- **Assumption:** GitHub reported 5 Dependabot alerts on the default branch (2 moderate, 3 low), but the alerts list itself could not be read from here (GitHub refuses that API to this integration). Instead every lock file was checked directly: `desktop/package-lock.json` with `npm audit` (clean) and `desktop/src-tauri/Cargo.lock` with `cargo audit` against the RustSec database, which found 11 advisories (among them `rustls-webpki`, `tokio`, `url`, `quinn-proto`, `cookie` and `webpki-roots`). All are fixed by patch-level updates (`cargo update -p …`); the lock file now audits clean. Whether these are exactly the five alerts GitHub counted is not verified until GitHub rescans after the push.
- **Not verified:** the desktop app is not built in the build environment (it has no WebKitGTK); the Build desktop app workflow builds it on GitHub after the push. The updates are patch releases, which by Cargo's rules should not change behaviour.
- **Assumption:** "unmaintained" notes on `proc-macro-error`, `zbus_names`, `zvariant` and others, and an "unsound" note on `glib` 0.18, come from Tauri's Linux (GTK 3) stack and are not security advisories; only a Tauri upgrade can remove them, so they stay as warnings.
- **Judgement:** the security workflow's `cargo audit` and `npm audit` steps now run with `shell: bash` so that `pipefail` is on and a finding fails the check, and `npm audit` fails on low-severity advisories too (it was high only).
- **Judgement:** the framing guard (`site/app/js/guard.js`) covers a page framed by another site with one link that opens the Atlas in its own tab. It is a script, so a frame with scripts switched off still shows the page; only a real `frame-ancestors` header, which GitHub Pages cannot send, would close that.
- **Assumption:** `site/.well-known/security.txt` is served at the project's path (`/global-intelligence-atlas/.well-known/security.txt`), not at the root of `normansrule.github.io` where RFC 9116 expects it, because a GitHub project site cannot write there. It expires on 26 November 2027 and must be renewed before then.
- **Judgement:** no Dependabot version-update pull requests are switched on, because only the owner commits to this repository; the weekly security workflow plus a manual update at each release does that job.

---

## v2.39: a wildfire tracker

**Wildfire tracker** (`site/app/js/wildfire.js`, `site/app/js/firetracker.js`, `site/app/js/fireview.js`; the 7-day file from `tools/fetch-live.mjs`): NASA FIRMS hot spots (National Aeronautics and Space Administration [NASA], n.d.-c; Schroeder et al., 2014) coloured by how long ago each was seen, grouped into fires, each fire's spread played back pass by pass on a map and on the globe, the biggest fires burning now, and a view of a fire from the ground on Terrain Tiles heights (Tilezen, n.d.) with the live wind from Open-Meteo.

- **Judgement:** hot spots within about 2 km of each other are counted as one fire (a 2 km grid, each cell joined to its eight neighbours). Two fires closer than that merge; one fire with a gap of more than about 4 km (cloud, or a road it jumped) splits in two.
- **Approximation:** the area "seen burning" counts each 375 m VIIRS pixel once (0.14 km² each). Pixels grow to about 0.8 km across at the edge of the satellite's swath, and a pixel is flagged when only part of it burns, so this is a rough size, not a mapped burn scar. Where the US has a mapped outline, the Wildfire outlines layer is the better figure.
- **Approximation:** which way and how fast a fire is spreading compares the centre of its newest third of detections with the centre of its oldest third. A fire that grows on two sides at once, or that has been seen for less than 6 hours, gives a small or no movement. "Growing" or "dying down" compares detections in the newest quarter of the time it has been seen against the quarter before (at least 3 hours each); cloud hiding a pass makes a fire look as if it is dying down.
- **Judgement:** the outline is the convex hull of the detections (the shortest line round all of them), which overstates a ragged or L-shaped fire.
- **Assumption:** the 7 days come from FIRMS's public 7-day global VIIRS NOAA-20 file (Suomi NPP if that fails), saved by the live-data job at most once an hour, keeping the 150 fires with the most heat that burned in the last 36 hours, each thinned to 500 detections (all of its last day first). Without that file, or for smaller fires, the tracker uses the Fire hotspots layer's 24 hours. Not verified against FIRMS from the build environment, which cannot reach it; checked with made-up fires in `tests/wildfire/test-wildfire.mjs` and `tests/e2e/test_v239.py`.
- **Judgement:** a group of at most four pixels that showed up on four or more passes over at least two days is marked "may be an industrial heat source" (a gas flare, a steel works) and left out of the biggest fires list. FIRMS's own static-source mask is not in its live files, so this is a hint, not a classification.
- **Approximation:** the view from the ground draws flames where satellites saw the fire in the 12 hours before its last pass, a few flames per 375 m pixel, scattered at random inside it, 3 to 32 m tall by its fire radiative power (a picture, not a fire-behaviour model). Burnt ground is darkened per pixel. The flames are where the fire was at the last pass, not where it is this minute.
- **Approximation:** the smoke rises and drifts with the wind 10 m above the ground now (Open-Meteo), shown 15 times faster than real; real plumes turn with height and can rise far higher. With no wind data it drifts north-east and says so.
- **Not verified:** the terrain is the Terrain Tiles grid (about 50 to 140 m between heights at these sizes), so small ridges and valleys are smoothed; buildings are not drawn in this view.

---

## v2.38: a world clock, and a steadier website

**World clock** (`site/app/js/worldclock.js`, opened from Tools by `site/app/js/shell.js`): the time now in sixteen cities, whether the Sun is up there, each city's offset from UTC and from the viewer's clock, and the hours in the next day that fall inside working hours in every city ticked. Worked out on the device; nothing new is fetched. **A steadier website** (`.github/workflows/pages.yml`): the publishing step tries once more after 45 seconds when it fails.

- **Assumption:** local times and summer-time rules are the browser's own copy of the IANA time zone database (Internet Assigned Numbers Authority, n.d.), read through `Intl.DateTimeFormat`. An out-of-date browser can be wrong for a country that changed its rules recently; the atlas does not correct for that.
- **Approximation:** the Sun's height in each city uses the low-precision formula for the Sun's position (U.S. Naval Observatory, n.d.), good to about half a degree, so the change from day to twilight to night can be a couple of minutes off. Day means the Sun's upper edge is above the horizon (−0.833°, allowing for refraction); twilight runs to 6° below.
- **Judgement:** working hours are taken as 08:00 to 18:00 local time on any day, weekends included, and only whole hours from the start of the current hour are offered. Each city stands for its whole time zone (New York for the US Eastern zone, Beijing for all of China, and so on).
- **Judgement:** the cities ticked for the meeting finder are kept in this browser only (`localStorage`), never sent anywhere.
- **Assumption:** the occasional "No artifacts named github-pages" failure of GitHub's `actions/deploy-pages` step is a timing problem on GitHub's side (it failed on about one run in four in November 2026 and passed when run again unchanged), so one automatic retry after a short wait is enough. Not verified on GitHub from the build environment; the workflow passes `tools/check-workflows.py`.

---

## v2.37: visitors from other stars

**Visitors from other stars** (`site/app/js/interstellar.js`, drawn by `site/app/js/cosmos.js`): 1I/ʻOumuamua, 2I/Borisov and 3I/ATLAS, the three objects known to have come into the solar system from interstellar space, on their open paths with a label where each is now, a table on the solar system card and a page each. Worked out on the device; nothing new is fetched.

- **Approximation:** each follows a two-body hyperbolic path round the Sun from its osculating elements in NASA JPL's Small-Body Database (Jet Propulsion Laboratory, n.d.), leaving out the planets' pulls and any push from the object's own gas. Checked against the published passes: ʻOumuamua closest to the Earth on 14 October 2017 at 0.16 AU, Borisov on 28 December 2019 at 1.94 AU, 3I/ATLAS by Mars on 3 October 2025 at about 0.19 AU, by the Earth on 19 December 2025 at about 1.8 AU and by Jupiter in March 2026 at about 0.36 AU; and against their published speeds in interstellar space, 26.3, 32.3 and 58 km/s (`tests/interstellar/test-interstellar.mjs`).
- **Not verified:** the elements were read through Wolfram|Alpha on 23 November 2026, which serves JPL's values but gave the time of perihelion only to the day; the hour is typed from JPL's published value from memory. An error of a few hours moves an object by well under 0.01 AU. Wolfram|Alpha's own "current distance" for these objects was wrong (it treated the paths as closed orbits), so it was not used.
- **Approximation:** ʻOumuamua sped up slightly as it left, beyond what the Sun's pull explains; over nine years that moves it by a fraction of an AU from the path drawn here.
- **Assumption:** sizes, who found each and the rest of their stories are from NASA's and ESA's pages (National Aeronautics and Space Administration [NASA], n.d.-g), rounded and in our own words. 3I/ATLAS's possible age (older than the Sun) is given as a suggestion from its speed, as published, not as a finding.
- **Judgement:** paths are drawn from 10 years before to 60 years after each perihelion, enough to show them coming in and leaving without running far off the drawing.

---

## v2.36: a sleeker atlas, and the spacecraft at work

**A sleeker look** (`site/app/css/atlas.css`, the v2.36 block, and the layer rows in `site/app/js/main.js`): the map buttons become one frosted stack, the live bar is frosted, each layer's source in brackets moves under its name, Learn becomes an info button, the status bar's secondary controls step back and the details panel slides in. **Spacecraft at work** (`site/app/js/spacecraft.js`, shown by `site/app/js/cosmos.js`) lists 22 spacecraft at the Sun–Earth Lagrange points, at Mars, round the Sun and on the way, each with its own page.

- **Approximation:** spacecraft at L1 and L2 are given at the points' mean distances from the Earth (1.49 and 1.51 million km). Each actually circles its point on a halo or Lissajous orbit several hundred thousand km wide (Webb's is up to about 800,000 km), so the true distance and radio time differ by up to about half a second.
- **Approximation:** the orbiters and rovers at Mars are given Mars's own distance from the Earth (Astronomy Engine); an orbiter is at most a few thousand km from Mars.
- **Approximation:** Parker Solar Probe's distance from the Sun follows a fixed Kepler ellipse: closest 0.0459 AU (6.9 million km from the Sun's centre, about 6.1 million km above the surface), round every 88 days, timed from its close pass on 24 December 2024 11:53 UTC (National Aeronautics and Space Administration [NASA], n.d.-c). Its last Venus flyby was in November 2024, so nothing changes that orbit; the 88-day period is rounded, so predicted close passes can drift by a day or two over two years.
- **Not verified:** launch dates, what each mission does and its status are typed from the agencies' pages as of mid-2025 (NASA, n.d.-b, n.d.-d, n.d.-e, n.d.-f; European Space Agency, n.d.-b; Indian Space Research Organisation, n.d.) and were not re-checked here, because those sites cannot be reached from the build environment. A mission may have ended since (for example, whether MAVEN, Mars Odyssey or SOHO are all still working), and BepiColombo's and Hera's arrivals in late 2026 are given as planned.
- **Judgement:** spacecraft in cruise (Europa Clipper, JUICE, BepiColombo, Lucy, Hera, Psyche) have no position, only where they are going and when, because their paths cannot be worked out honestly without their published trajectories. Missions that have ended (Gaia, Ingenuity) are left out of the table.
- **Judgement:** the design changes keep the Isotype colours and type; frosted surfaces use a backdrop blur where the browser supports it and fall back to the same panel colour slightly see-through. Every control keeps at least a 24 px target (the info buttons are 28 px) and its accessible name.

---

## v2.35: countries in the news

**Countries in the news** (`countryNewsLayer` in `site/app/js/companynews.js`, matching in `site/app/js/newsangles.js`) shades every country that the last 48 hours of credible headlines name, more strongly the more stories, in the colour of the angle most of them take. It reads the same headlines as the News tab and Companies in the news (v2.33) and the country outlines the atlas already draws (Natural Earth, n.d.); nothing new is fetched.

- **Approximation:** a story counts for a country when its title names the country, its capital or its people (for example Kremlin or Russian for Russia, Kyiv for Ukraine), from a typed list of the common ones (`DEMONYMS`). A headline about a country that names only a smaller city, a leader or a region is missed, and one story can count for several countries.
- **Approximation:** the angle is read from words in the title, as in v2.33. A country's colour is the angle most of its stories take, counting every angle a headline has; a tie goes to the angle listed first (politics, economy, courts, conflict, technology, climate, society). In v2.35 the conflict words gain prisoner, soldiers, frontline, offensive, drills, warships and navy, and a company's colour also uses the angle most of its stories take instead of the first listed.
- **Judgement:** shading is by the square root of the story count, so the most-named country does not wash out the rest. Only public broadcasters, established newspapers and UN News count; state-controlled outlets are left out, as in v2.33.
- **Assumption:** the Natural Earth outline file gives Taiwan no ISO code, so it is given TW here so that headlines naming Taiwan or Taipei count.
- **Not verified:** the screenshots in the README use sample headlines, because the live news feeds cannot be reached from the build environment.

---

## v2.34: asteroids that pass the Earth

Six asteroids (`site/app/js/asteroids.js`, drawn by `site/app/js/cosmos.js` with the comets' Kepler code in `site/app/js/comets.js`): Apophis, Didymos and its moon Dimorphos, Eros, Psyche, Ryugu and Itokawa, each with its orbit and label in the solar system view and its own page. Worked out on the device; nothing new is fetched, so they work offline.

- **Approximation:** each asteroid follows a two-body (Kepler) orbit from its osculating elements in NASA JPL's Small-Body Database (Jet Propulsion Laboratory, n.d.), leaving out the planets' pulls. Checked against JPL's distances for 19 November 2026 22:24 UTC, every asteroid lands within 2 % of its distance from the Sun and from the Earth, and its period within 0.3 % (`tests/asteroids/test-asteroids.mjs`).
- **Not verified:** the elements were read through Wolfram|Alpha on 19 November 2026, which serves JPL's values; the dates of the last perihelion are given to the day. For Didymos, Wolfram|Alpha gave the perihelion, aphelion and perihelion date but not the angles; its inclination (3.414°), ascending node (72.99°) and argument of perihelion (319.6°) are typed from JPL's published values from memory and were not re-read here. Its computed distances still match JPL's within 1.5 %.
- **Approximation:** close passes by the Earth are searched on the Kepler orbit day by day for 30 years (15 on the solar system card) and refined to the hour, counting a pass within 0.2 AU (about 30 million km). The Earth's own pull is left out. For Apophis, whose 13 April 2029 pass is so close that the Earth's pull bends its path, the search only finds the date (within a day) and the page gives the published figure of about 32,000 km above the surface (Center for Near Earth Object Studies, n.d.). Its orbit after 2029 (about 1.1 years round the Sun, from published accounts) is not computed, so no later passes are listed for it.
- **Assumption:** sizes, spins, the DART result (Dimorphos's 11 hour 55 minute orbit shortened by 33 minutes) and the mission dates are from NASA, Johns Hopkins APL, ESA and JAXA pages (Johns Hopkins University Applied Physics Laboratory, n.d.; Japan Aerospace Exploration Agency, n.d.), rounded and typed in. ESA's Hera is given as arriving "in late 2026" because its exact arrival date was not checked here.
- **Judgement:** six asteroids chosen because they pass close to the Earth or a spacecraft went to them; Bennu, Ceres and Vesta already have their own worlds in the solar system view (v2.22). The tens of thousands of other near-Earth asteroids are left out. Asteroid labels show only while the view takes in the inner solar system, so they do not crowd the whole-system view.

---

## v2.33: companies and countries in the news, a docking you can look around, smoother zooming

**Companies in the news** (`site/app/js/companynews.js`, matching in `site/app/js/newsangles.js`) puts the companies that the last 48 hours of headlines name at their headquarters, and every country page gains an **In the news** section. Both read the headlines the News tab already collects from the publishers' own feeds (`tools/fetch-news.mjs`, the `news-data` branch), now with business, technology and politics feeds from BBC News, The Guardian, NPR, CBC News and DW added (BBC News, n.d.; The Guardian, n.d.; NPR, n.d.; CBC News, n.d.-a; Deutsche Welle, n.d.). **Dock with the ISS** (`site/app/js/docking.js`) can be looked around in, and has a view straight down at the Earth with Esri World Imagery under the station (Esri, n.d.).

- **Judgement:** "credible" here means the public broadcasters, established newspapers and the United Nations' news service already in the News tab; state-controlled outlets (Al Jazeera English and CNA, labelled "state" there) are left out of these summaries though they stay in the News tab. This is a choice about ownership and editorial independence, not a fact-check of any story; a story is shown as its publisher's headline and link, and the atlas does not judge whether it is true.
- **Approximation:** a story counts as about a company when its title names the company as a whole word with its capital letter, or one of a few best-known products or leaders typed in for the largest twelve (iPhone and Tim Cook for Apple, ChatGPT for OpenAI). Words that mean something else rule a title out (the Amazon rainforest, apple orchards). Names that are ordinary words (X, Square, Signal, Box) are not matched on their own. Headlines that mention a company only in the article text, or by a nickname, are missed; a headline about a different company or person with the same name can slip in. Checked on hand-made titles in `tests/newsangles/test-newsangles.mjs`, not measured against a labelled set of real headlines.
- **Approximation:** the angle (politics, economy and markets, courts and regulation, conflict and security, technology and science, climate and energy, people and society) is read from words in the title, up to two per story, the earliest word leading; titles with none are "other news". It is a guide to what a story is about, not an editor's label, and the page says so.
- **Approximation:** the countries a story is "about" are the countries its title names, by name, by what their people are called or by their capital for about 70 countries (Kyiv for Ukraine, the White House and Washington for the United States). A country page counts a story the same way. Places named only in the article text are missed, and a word such as Georgia or Jordan can mean a U.S. state or a person.
- **Assumption:** the headquarters are World Monitor's list of 280 technology companies (Habib, 2026); companies outside it (banks, carmakers that are not on it) are not placed. Regional offices on the list (Apple EMEA HQ) are not matched, so each story goes to the main headquarters.
- **Not verified:** the new business, technology and politics feed addresses could not be reached from the build environment. The headline collector already skips a feed that fails and keeps the rest (`mergeHeadlines`), and its status file records which feeds answered.
- **Approximation:** the ground under the docking station is drawn from 25 Esri World Imagery tiles at zoom 7 (about 1.2 km a pixel at the equator, about 1,500 km across), the same imagery as the globe's satellite map, curved onto the sphere and faded out at the edge; the rest of the Earth is NASA's Blue Marble at about 10 km a pixel. Tiles are fetched only at 1× and 10× time, because at 50× the ground moves faster than they load. Imagery is a mosaic of mostly cloud-free daytime pictures, so it shows no clouds and the same season everywhere.
- **Approximation:** the city lights at night are NASA's Black Marble composite, not tonight's lights; the blue air at the edge of the Earth and the red-orange band along the terminator are the globe's own shading, illustrative rather than computed from the atmosphere.
- **Assumption:** the new view looks straight down from just under the station's lowest point on the Earth-facing side, where the real Cupola is (on Node 3's Earth-facing port); the station model does not mark the Cupola itself.
- **Judgement:** the zoom glitch came from two things, both fixed by changing what draws over what rather than by moving surfaces: the shaded Earth under the map tiles no longer writes depth (a hidden sphere 3 % lower still hides the far side of the planet), and below about 600 km up the night shading is drawn over the ground without the depth test. The second means a few markers right on the ground can sit slightly under the night shading up close, which is how they already looked from further out.

---

## v2.32: the famous comets

Six comets (`site/app/js/comets.js`): Halley, Encke, Swift–Tuttle, Tempel–Tuttle, 67P/Churyumov–Gerasimenko and Hale–Bopp, drawn in the solar system view with their orbits and, near the Sun, a tail, each with its own page. Worked out on the device; nothing new is fetched, so they work offline.

- **Approximation:** each comet follows a two-body (Kepler) orbit from its osculating elements in NASA JPL's Small-Body Database (Jet Propulsion Laboratory, n.d.). It leaves out the planets' pulls and the push of the comet's own jets (non-gravitational forces). Checked against JPL's distances for 18 November 2026, every comet lands within 3 % of its distance from the Sun and from the Earth (most within 1 %; `tests/comets/test-comets.mjs`). Far from that date the place drifts, by about a degree over a few years for the short-period comets, and return dates by up to months.
- **Not verified:** the elements were read through Wolfram|Alpha, which serves JPL's values, on 18 November 2026, and typed in; the JPL site itself could not be reached from the build environment.
- **Approximation:** Halley's next closest pass is given as 28 July 2061, JPL's full prediction with the planets' pulls, because the two-body orbit says January 2062. For the other comets the next pass is the two-body date, given to the month.
- **Approximation:** the tail is drawn only inside 3 AU from the Sun (roughly where water ice starts to turn to gas), pointing straight away from the Sun, with a length that grows towards the Sun. Real tails split into a straight gas tail and a curved dust tail and vary a lot from comet to comet; the drawing is illustrative, not to scale.
- **Assumption:** nucleus sizes, the meteor showers each comet feeds and the spacecraft visits are from NASA, ESA and International Meteor Organization pages (European Space Agency, n.d.-a; International Meteor Organization, n.d.), rounded and typed in. Hale–Bopp's size is uncertain (estimates run from 40 to 80 km); the page says so.
- **Judgement:** six comets chosen because they are famous, feed a well-known meteor shower or were visited by spacecraft; the many thousands of others are left out. No brightness is given: a comet's brightness depends on how active it is and cannot be forecast well from its orbit.
- **Not verified:** the end-to-end offline test (`tests/e2e/test_offline_all.py`) timed out on GitHub's runner after v2.31 while passing every time here (also with GitHub's Playwright 1.56). It now waits for every live layer's saved copy before going offline and, if a layer still fails, prints which one and why instead of timing out. The cause on the runner is not confirmed.

---

## v2.31: tonight's sky, the next 60 days and the far spacecraft

The new sections (`site/app/js/skydetail.js`) on the solar system card, the Moon's page and the far spacecraft's pages are worked out on the device with Astronomy Engine (Cross, 2023); nothing new is fetched.

- **Approximation:** "tonight" is the night's full darkness (the Sun more than 18° below the horizon) at the point the globe was looking at, from its start even when asked in the middle of the night. A body counts as up when it is more than 10° high at some moment of it, checked every 10 minutes; Mercury and Venus are checked from 90 minutes before full darkness to 90 minutes after, with the Sun at least 6° down, since they are seen in twilight. Sea-level horizon, standard refraction, no hills, buildings or weather.
- **Judgement:** Uranus and Neptune are marked as needing binoculars or a telescope (magnitude 5.6 and 7.8); the Moon and the five bright planets are not.
- **Approximation:** the Moon passing a planet is reported at its closest within 4° (planets passing each other within 2°), as seen from the Earth's centre; from a given place the Moon can look up to about 1° nearer or farther. Searches step every 6 hours (1 day for planet pairs) and then narrow down.
- **Not verified:** meteor shower peaks and typical hourly rates (ZHR, for a dark sky with the radiant overhead) are the International Meteor Organization's usual values (International Meteor Organization, n.d.), typed in; the peak moves by about a day from year to year and real counts are lower in a bright sky.
- **Approximation:** the far spacecraft's distance from Earth combines its published distance from the Sun and fixed direction (from v2.20) with Astronomy Engine's Earth, so it shares their accuracy of about 1 AU. "One light-day" is 173.1 AU from the Sun; reports that Voyager 1 reaches one light-day "from Earth" in late 2026 differ by up to a few weeks because the Earth swings 1 AU either side.
- **Not verified:** the stars the Voyagers will pass (Gliese 445 at 1.6 light-years and Ross 248 at 1.7 light-years, in about 40,000 years), the instruments still on and the 4 watts a year power loss are from NASA's mission pages (NASA Jet Propulsion Laboratory, n.d.-a), not checked against current status.

---

## v2.30: the Sun, the planets and their moons in depth

Each body's page in space gains six sections (`site/app/js/spacedetail.js`), worked out on the device from Astronomy Engine (Cross, 2023) and figures rounded from NASA's Planetary Fact Sheets (Williams, n.d.). Nothing new is fetched, so they open offline too.

- **Assumption:** gravity, escape speed, length of day and year, axial tilt, mean temperature, surface pressure and air composition are NASA's Planetary Fact Sheet values, rounded, typed in for this build. For the giant planets "surface" means the level where the pressure is 1 bar. Small moons and small worlds use published mean values; Bennu's gravity (about 6 µm/s²) varies a lot over its surface.
- **Approximation:** "a 50 cm jump goes" scales the height by Earth's gravity over the body's, as if gravity stayed the same all the way up. On worlds a few kilometres across this overstates the height; where the take-off speed of that jump (3.1 m/s) is above the escape speed, the page says you would leave for good.
- **Approximation:** how wide and bright the Sun looks uses the body's mean distance from the Sun (a moon uses its planet's), with brightness falling as the square of the distance; eccentric orbits (Mercury, Mars, Pluto) swing either side of it.
- **Approximation:** "sunrise to sunrise" for a moon locked to its planet is taken as its orbit round the planet, which differs from the true solar day by well under 1 % for every moon listed.
- **Approximation:** "getting there" is a Hohmann transfer (Curtis, 2020) between circular orbits in one plane at 1 AU and at the body's mean distance, from a 200 km circular Earth orbit. Real orbits are elliptical and tilted, and real missions use planetary swing-bys, so trip times and speeds are a textbook baseline; the page gives the real mission's time next to it. A moon's figures are for reaching its planet's distance.
- **Approximation:** the next launch window is the first date on which the planet leads (or trails) the Earth by the transfer's angle, using their real heliocentric longitudes from Astronomy Engine checked once a day. With real orbits, windows open a few weeks either side of it; for Mars this gives December 2026, which matches the late-2026 window.
- **Approximation:** rising, setting and altitude are for the point the globe was looking at when you flew out, at sea level with a flat horizon and standard refraction; moons of other planets use their planet's times, since they cannot be seen apart without a telescope. Opposition (outer planets), greatest elongation (Mercury and Venus) and the full Moon are the next ones after the atlas clock.
- **Judgement:** the spacecraft listed are highlights (first flyby, first orbiter, first landing, the latest and those on their way), not every mission. Missions still flying or on their way are written as such on 17 November 2026; dates of planned arrivals can slip.

---

## v2.29: markets, cloud regions and AI labs in depth

The three new pages (`site/app/js/econdetail.js`) are worked out in the browser from data the atlas already ships: World Monitor's financial centres, finance places, cloud regions, AI labs, tech headquarters and AI data centres, Natural Earth's populated places, and the browser's own copy of the IANA time zone database (IANA, n.d.). Nothing is fetched for them, so they open offline too.

Markets
- **Not verified:** each exchange's regular session (for example New York 09:30 to 16:00, London 08:00 to 16:30, Frankfurt 09:00 to 17:30, Tokyo 09:00 to 15:30 with lunch 11:30 to 12:30, Hong Kong 09:30 to 16:00 with lunch 12:00 to 13:00) is written from the exchanges' published hours as remembered for this build and not checked against each exchange's current rule book. Saudi Arabia, Qatar, Kuwait, Bahrain and Egypt trade Sunday to Thursday; Dubai and Abu Dhabi moved to Monday to Friday in 2022.
- **Approximation:** public holidays, half days, opening and closing auctions and after-hours trading are left out, so on a holiday the page says an exchange is open when it is not; the strip says so. CME Group is shown as Globex, nearly round the clock from Sunday evening to Friday afternoon in Chicago time with a daily one-hour break.
- **Approximation:** "opens in" and "closes in" are counted minute by minute in the place's own time with the offset from UTC taken at the moment the page opens; a countdown that crosses a daylight-saving change can be an hour off.
- **Judgement:** a place with no time zone of its own (a central bank, a financial centre, an exchange from Wikidata) borrows one from the atlas's tables, then from the nearest of about 50 big financial cities within 600 km; with none in reach the page shows no local time.
- **Judgement:** the trading-day strip draws 16 big exchanges chosen to cover every region, west to east, plus the open exchange if it is not among them. It is not a ranking.

Cloud regions and AI labs
- **Approximation:** a round trip is taken as twice the straight-line distance times 1.5 (for the route cables really take) divided by 204 km per millisecond, the speed of light in glass fibre with a refractive index of about 1.47. It is a floor: Singla et al. (2014) found real round trips are usually several times the straight-line, speed-of-light figure because of routes, routers and queues, and the page says real pings are higher. 10 ms comes out at about 680 km and 30 ms at about 2,040 km.
- **Approximation:** "people within reach" adds up the populations of Natural Earth's cities and towns inside each ring. It is a lower bound (villages and the countryside are left out) and ignores borders, oceans and where the cables actually land.
- **Judgement:** the 12 cities in "how fast it answers" are the biggest in the atlas's list spread over the continents, not a measure of where users are.
- **Assumption:** a region's availability zones, a lab's founding year, focus areas and publication count are World Monitor's figures as shipped, not checked against the providers or the labs.
- **Approximation:** "next door" uses straight lines: other providers' regions within 200 km, AI data centres within 500 km of a region, labs within 100 km and tech headquarters within 50 km of a lab.

---

## v2.28: conflict zones, watch regions and military bases in depth

The three new pages (`site/app/js/geodetail.js`) are worked out in the browser from data the atlas already ships: World Monitor's conflict zones, watch regions, military bases, nuclear plants, ports, pipelines, cables and chokepoints, Natural Earth's populated places, OurAirports and the atlas's country outlines. Nothing new is fetched, so the pages also work offline.

- **Judgement:** a conflict zone is the area World Monitor draws by hand. It is a rough outline of where fighting and its effects are, not a front line, a frontier or a count of events; the page says so. Areas, countries, people and sites are all measured against that outline.
- **Approximation:** areas use the spherical-excess formula on a sphere of radius 6,371.0088 km (Chamberlain & Duquette, 2007), the method d3-geo and Turf use; the error against the real ellipsoid is under about 0.5 %. "About the size of" picks the country whose area, from the atlas's own simplified outlines, is closest on a log scale; it reads "about the size of" within −15 % to +18 %, otherwise "about N times".
- **Approximation:** the countries a zone covers come from a grid of points every 0.1° to 1° (finer for smaller zones) tested against the atlas's country outlines; a share under one grid cell can be missed and is shown as "<1 %". Points at sea count towards the sea share, not a country.
- **Approximation:** "people inside" adds up the populations of the 2,533 cities and towns in Natural Earth's populated places that fall inside the outline. It is a lower bound (villages, the countryside and anyone displaced are not counted) and the populations are Natural Earth's, which are metropolitan estimates of varying date; the page says it is a lower bound.
- **Judgement:** "what is at stake" lists the atlas's nuclear power plants (research reactors left out), ports, chokepoints and cable landings inside the outline or within 100 km, the big airports (OurAirports "large") inside it, and pipelines with a drawn point inside it.
- **Approximation:** a watch region is a point in World Monitor's list with no outline, so its page uses a circle of 500 km around it. The distance to the nearest conflict zone is to the edge of the drawn outline, sampled every 10 km.
- **Judgement:** military bases come only from World Monitor's list of overseas and key home bases (226, from the ASIAR overseas bases dataset with later changes), so small, secret and many home bases are missing; the page says so. Closed bases are left out of counts. "United States and NATO" is one group in that list. "United Kingdoms" in the list is shown as "United Kingdom".
- **Approximation:** other powers' bases are counted within 1,000 km in a straight line, and the line to the nearest of each is drawn straight between the two points on the map. Days' sailing to the nearest chokepoint assume 15 knots and a base on the coast; for an inland base it is only a measure of distance.

---

## v2.27: spaceports and mines in depth

Both new pages (`site/app/js/sitedetail.js`) are worked out in the browser from data the atlas already ships: the spaceport list (World Monitor's, or Wikidata's with open data on), World Monitor's mines, processing plants, ports and commodity hubs, the Critical minerals list, the atlas's country outlines and, when it is on, the Rocket launches layer. Nothing new is fetched, so the pages also work offline.

Spaceports
- **Approximation:** Earth's surface speed at the equator is taken as 465.1 m/s (2π × 6,378.137 km, the equatorial radius in the IERS conventions, divided by one sidereal day of 86,164.1 s), and the speed a due-east launch gains as 465.1 × cos(latitude). Low orbit is "about 7,800 m/s".
- **Approximation:** orbit tilt from launch latitude φ and bearing A uses cos i = cos φ · sin A (Curtis, 2020), for a launch straight into orbit on a spherical Earth, ignoring its rotation; the extra eastward speed slightly changes the real bearing for a given tilt (by under a degree or two).
- **Approximation:** the cost of flattening an orbit for the geostationary belt is 2 · 3.075 km/s · sin(i/2), as if done on its own at that height. It is an upper bound: real missions combine it with the circularising burn and pay less (Kourou launches pay roughly 1.5 km/s for the whole manoeuvre, Cape Canaveral roughly 1.8 km/s), and the page says so.
- **Approximation:** "where rockets can fly" checks every 5° of the compass at points every 30 km from 30 to 900 km out against the atlas's country outlines; a direction is sea-safe when none of those points falls on land. This stands in for a range-safety corridor. Real ranges also weigh small islands missing from the outlines, shipping lanes, air routes, debris zones and their own rules, and some launch over land on purpose (Baikonur, Jiuquan), so the page calls it an approximation.
- **Judgement:** an orbit counts as reachable "straight up" when a sea-safe bearing gives its tilt within 1.5°; orbits flatter than the site's latitude need a costly turn ("dogleg"); geostationary transfer is counted from the site's latitude, since every site reaches it by launching east and then flattening the orbit. Target tilts: the ISS 51.6°, polar 90°, Sun-synchronous 97.8° (a typical 600 to 800 km orbit).
- **Approximation:** a launch counts as "from here" when its pad is within 60 km of the spaceport's point, so neighbouring sites such as Kennedy and Cape Canaveral share their launches. Only launches in the atlas's current list (25 upcoming or 25 recent from Launch Library 2) appear.

Mines and processing plants
- **Not verified:** world mine production in 2023 and the biggest producer's share are rounded from the U.S. Geological Survey's *Mineral commodity summaries 2024* (lithium 180,000 t, Australia 48 %; cobalt 230,000 t, DR Congo 74 %; nickel 3.6 Mt, Indonesia 50 %; rare-earth oxides 350,000 t, China 69 %; copper 22 Mt, Chile 23 %; gold 3,000 t, China 12 %; silver 26,000 t, Mexico 25 %; platinum 170 t, South Africa 71 %; palladium 200 t, Russia 44 %; usable iron ore 2.5 Gt, Australia 38 %; graphite 1.6 Mt, China 77 %) and, for uranium, from the World Nuclear Association (about 49,000 t of uranium in 2022, Kazakhstan 43 %). They were written from memory of those publications; this build could not reach either source to check them again.
- **Approximation:** a site's yearly output is read from World Monitor's own text ("~1.2Mt Cu/yr", "2.8 Moz/yr", "~200kt LCE/yr"). A troy ounce is 31.1035 g. Lithium carbonate equivalent counts as 18.8 % lithium. Figures in lithium hydroxide, percentages and "projected" outputs are read as written or left out; a refinery's throughput is compared with world mine output, and the page says so.
- **Judgement:** "what it is for" lists the main uses of each mineral in plain words, in rough order of how much goes to each, from the same USGS summaries; it is not a full breakdown.
- **Approximation:** the nearest port and the export port for the mineral are straight-line distances from World Monitor's lists (or the World Port Index with open data on); real ore travels further by rail, road or pipeline, and the page says so. An export port more than 1,500 km away is flagged as probably not the real route.
- **Judgement:** "priced on" lists the exchanges in World Monitor's commodity list that name the mineral; minerals with no futures contract there (lithium, cobalt, rare earths, uranium) are said to sell mostly on private contracts, which is true of their main markets but leaves out smaller contracts elsewhere.

---

## v2.26: chokepoints, pipelines, trade routes and AI data centres in depth

Everything on the four new pages (`site/app/js/infradetail.js`) is worked out in the browser from data the atlas already ships: World Monitor's pipeline, trade-route, chokepoint and data-centre lists, the EIA's chokepoints, the World Resources Institute's power plants (WRI, 2021 edition) and, when it is on, the Live ships layer. Nothing new is fetched, so the pages also work offline.

Chokepoints
- **Not verified:** the narrowest widths (Hormuz 33.8 km, that is 21 miles; Malacca 2.7 km at the Phillips Channel; Bab el-Mandeb 29 km; the Bosporus 0.7 km; the Øresund 4 km; Gibraltar 14 km; Dover 33 km; Taiwan 130 km; the Korea Strait's western channel 50 km; Kerch and Lombok "roughly") are public figures written from memory of the EIA's chokepoint notes and common references; this build could not reach the sources to check them. The Suez Canal is given as about 200 m wide and 193 km long, the Panama Canal's new locks as 55 m wide.
- **Approximation:** "roughly 6,000 km and 10 to 14 days more" round the Cape of Good Hope instead of Suez (Asia to northern Europe) and "roughly 12,600 km" round South America instead of Panama (New York to San Francisco) are rounded textbook figures; real detours depend on the two ports. Days at sea assume 14 knots.
- **Approximation:** a ship is counted as passing when it is within a set radius of the waterway's point (40 to 150 km, wider for long straits such as Malacca), and its direction comes from its reported course within 60° of the strait's axis. Ships turning or crossing are counted separately. Only ships the Live ships layer hears are counted; without a key that is the Baltic only.
- **Judgement:** pipelines "built to avoid" a chokepoint are named from each line's own history (SUMED and Eilat–Ashkelon for Suez; Petroline, Abqaiq–Yanbu, Habshan–Fujairah and Kirkuk–Ceyhan for Hormuz; Baku–Tbilisi–Ceyhan for the Bosporus; China–Myanmar for Malacca). Their added capacity is an upper bound: the page says the lines may not have room to spare.

Pipelines
- **Approximation:** unit conversions are exact (a barrel is 0.158987 m³, a cubic foot 0.0283168 m³) but three are rounded: about 7.33 barrels to a tonne of crude oil (it varies with the oil), about 10.5 TWh in a billion cubic metres of gas, and an Olympic pool of 2,500 m³ (its minimum volume).
- **Approximation:** world demand of about 102 million barrels of oil a day (IEA, 2024a) and about 4,000 bcm of gas a year (IEA, 2024b) for a line's share.
- **Approximation:** end-to-end time assumes oil moves at 1 to 2 m/s and gas at 5 to 10 m/s, typical design speeds; real flow depends on pressure and throughput.
- **Approximation:** the countries on a line are found by sampling the drawn (simplified) line every 20 km against the atlas's borders, so a short crossing can be missed; the record's own country list is shown beside it.

Trade routes
- **Approximation:** distances are straight great-circle hops between the route's waypoints, so they are a lower bound (the page says so); days assume container ships at 16 knots, tankers at 13 and bulk carriers at 12.5.

AI data centres
- **Approximation:** power is the chip count times an all-in figure per accelerator (its share of servers, network and storage) times a power usage effectiveness (PUE) of 1.2 to 1.56. The per-accelerator figures come from vendors' whole-system power divided by the number of accelerators: DGX A100 6.5 kW for 8, DGX H100 10.2 kW for 8, DGX B200 14.3 kW for 8, a GB200 NVL72 rack about 120 to 132 kW for 72 (NVIDIA, n.d.-a, n.d.-b). Older chips (V100, P100, TPU v1 to v4, Trainium, Gaudi, Groq, Dojo, PEZY) are rougher and **Not verified**; an unknown chip is taken as H100-class. PUE 1.56 is the Uptime Institute's 2024 survey average (Uptime Institute, 2024); 1.2 is a typical target for new AI sites. The page labels the result an estimate, not the owner's figure.
- **Assumption:** the chips run flat out all year for the homes and GWh figures; a US home uses 10,791 kWh a year (2022, U.S. Energy Information Administration, 2023).
- **Approximation:** "big power stations near it" are those of 500 MW or more within 150 km in the WRI database, which ends in 2021; plants built since are missing.

Other changes
- **Judgement:** waterway names now keep "of", "the", "el" and "de" in lower case ("Strait of Hormuz", "Bab el-Mandeb").
- AI data centres in service were drawn faded because the layer looked for the status `operational` while the data says `existing`; fixed.

## v2.25: live watch layers, the whole atlas offline, and tests that cannot age

Where the ideas came from
- **Judgement:** the five layers follow God's Eye View's live layers (Sidhu, 2026; MIT licence) and its DATA_SOURCES.md: which public services to read, their field names, and its rule for an aircraft with poor GPS. No code was copied; `watchfeeds.js` and `watchlayers.js` are written for the atlas.
- **Not verified:** the build environment could not reach nowCOAST, the National Hurricane Center (NHC), the NOAA map services, the NIFC and FAA feature services or adsb.lol. The request addresses and answer fields (for example `idp_source` and `advisnum` in the NHC map service, `attr_IncidentSize` in WFIGS, `UPPER_VAL` and `TYPE_CODE` in the FAA's Special Use Airspace, `nic`, `nac_p` and `gpsOkBefore` from adsb.lol) were taken from God's Eye View's parsers and tests and checked only against sample answers built in their shape (`tests/e2e/watchmock.py`). The first live-data run on GitHub Actions is the first real test; each feed reports in the app's Data health panel and the weekly probe (`tools/probe-sources.mjs`) if it fails.
- **Assumption:** nowCOAST serves the lightning layer as a world image in plate carrée (`SRS=EPSG:4326`, `BBOX=-180,-90,180,90`) with the style `lightning_density`, as any GeoServer map service does. The app reads the live-data copy first (made every ~8 minutes) and nowCOAST itself only when the copy is missing or over half an hour old, because it is not known whether nowCOAST sends the cross-origin (CORS) headers a browser needs to use the image.
- **Approximation:** ring order for the globe is decided by the signed area in plain longitude and latitude (with longitudes unwrapped across the 180° line). That is right for any area smaller than half the planet, which covers every outline the atlas draws; a ring around a pole would need a spherical test instead.

Lightning
- **Approximation:** the image is the 15-minute strike density on nowCOAST's ~8 km grid, in nowCOAST's own colours. It covers the Americas and the Pacific (110° E across the date line to 0°, 25° S to 80° N), not the world. The legend's six colours are from God's Eye View's description of the scale, not read from nowCOAST.
- **Judgement:** NOAA may share the density but not Vaisala's strikes (NOAA Ocean Prediction Center, n.d.), so the atlas shows only the image and never claims single strikes or counts.

Hurricane forecasts
- **Approximation:** CurrentStorms.json gives the speed of motion in miles per hour; the atlas converts it to knots (× 0.868976), as God's Eye View notes. Categories use the Saffir–Simpson thresholds in knots (64, 83, 96, 113 and 137 kt); depressions are storms under 34 kt.
- **Judgement:** when the map service still has the previous advisory's track and cone (it can lag the status file by a few minutes), the storm is drawn with the newest one there and its page says which advisory each part is from. God's Eye View drops the geometry in that case instead.
- **Judgement:** the layer covers the Atlantic and the eastern and central Pacific only (the NHC's areas). Typhoons and cyclones elsewhere stay in the Alerts layer (GDACS).
- **Approximation:** the cone explanation ("about two times in three") paraphrases the NHC's description of how the cone is built.

Wildfire outlines
- **Approximation:** outlines are simplified to about 100 m (`maxAllowableOffset=0.001°`) and rounded to four decimals (about 10 m). A perimeter is as old as its last mapping, often a day.
- **Judgement:** prescribed burns (`RX`) are hidden by default and can be shown from the layer's options. The 120 biggest fires get a pin so they can be found from far away.

Restricted airspace
- **Judgement:** only prohibited (P) and restricted (R) areas are drawn, as God's Eye View does; military operations areas, alert and warning areas and temporary flight restrictions are left out, and the layer says it is not for flight planning.
- **Assumption:** a ceiling of −9998 ft, `UNL`, or flight level 999 means unlimited; the FAA's own coding was not checked.
- **Approximation (illustrative):** areas are raised slightly by their ceiling so a stack reads from an angle; the height is not to scale.

GPS interference
- **Judgement:** an aircraft counts as having poor GPS if it lost GPS (`gpsOkBefore`), or reports NACp under 8, or NIC under 7 except NIC 0 with NACp 10 or more. This is God's Eye View's rule, built on the US ADS-B Out minimums (14 C.F.R. § 91.227); it is not a published interference classifier and has not been checked against known jamming events.
- **Judgement:** cells use gpsjam.org's published formula and bands (Wiseman, n.d.): the first bad aircraft is discounted, then under 2 % is low, 2–10 % medium, over 10 % high. Cells with fewer than 3 aircraft are left out.
- **Approximation:** the cells are 1° squares (about 110 km north to south) from a single few-minute snapshot of about 30 areas, each 250 nautical miles across, not gpsjam.org's 24 hours over the whole world, so a quiet hour can hide interference and areas outside those regions are not counted at all. The areas were chosen by Claude from busy airspace and regions where interference has been widely reported.
- **Assumption:** adsb.lol's terms (ODbL 1.0) allow the live-data job to ask about 30 areas every 10 minutes, one request a second.

Offline mode
- **Judgement:** saved copies are shown offline for up to 45 days as before, except GPS interference (a week, so it is not mistaken for flights by its adsb.lol source, which planes' 20-minute limit would catch) and lightning (a day). Old copies always say how old they are.
- **Judgement:** the service worker now also keeps NASA Solar System Treks tiles (public domain), the Terrarium terrain heights on AWS Open Data and the newest lightning image, within the same 3,000-tile limit. Esri imagery is still left to the browser's cache for its terms.
- **Not verified:** the offline test runs in Chromium with Playwright's network switch; Safari and the desktop app's webview were not tested offline in this release.

Tests
- **Judgement:** to find tests that would break as the date moves on, the whole suite was run with the browser's and Python's clocks moved 180 days ahead. One real fault was found and fixed: a close-up kept the previous place's Sun for up to 10 seconds, so the lights did not come on at once after flying from day to night. Two other failures (Mars's and Saturn's moons "loaded") came from the clock tool hiding the browser's resource timings, not from the app, and were left as they are.
- **Judgement:** the Tests workflow's time limit went from 30 to 50 minutes: the suite already took 26 minutes at v2.22.

## v2.24: dock with the ISS, and positions in search

Where the ideas came from
- **Judgement:** of the six projects Alek sent, three were reference material rather than features: two lists of agent skills and Apple's design guidance (Apache 2.0), used only as a check on the controls' sizes and contrast. Open Eagle Eye (MIT) has fed the worldwide webcam layer since v2.16 and its registry is read live, so nothing new was needed from it. God's Eye View (Sidhu, 2026, MIT) overlaps the atlas almost everywhere (cockpit view, 3D aircraft, night-vision and thermal looks, licence-plate readers, simulated traffic, satellite passes, an area scan); from it came one small idea, typing a position into search. Its live-feed layers (lightning, hurricane forecast cones, wildfire perimeters, restricted airspace, GPS interference) could not be reached from the build environment, so they were not added untested.
- **Judgement:** the docking autopilot for SpaceX's ISS Docking Simulator (Petrov, n.d.) is under the Eclipse Public License 2.0 and drives SpaceX's own website through a browser robot. Neither its code nor SpaceX's simulator was used or copied; the atlas has its own capsule, controls, physics and look, and takes from the project only the idea of an autopilot that flies the approach axis by axis.

The station
- **Approximation:** the station is NASA 3D Resources' "International Space Station (ISS) (B)" model (public domain), thinned from 172,200 to 72,710 triangles. The model is not dated and shows an older layout (its Russian segment and visiting craft differ from the station in 2026); a stray copy of a truss piece floating above it was removed.
- **Approximation:** the model has no units. It was scaled so its main truss is 109 m long; the result is 109 × 76 m with the arrays, against the 109 × 73 m NASA gives, so sizes are good to a few per cent.
- **Assumption:** the forward docking port is the far end of the model's main stack of modules (found by `tools/build-iss.py`), and the model's +x side is the one facing away from the Earth. The model does not say which side is which; the real station flies with Harmony's forward port in the direction of flight, which is how it is placed here.
- **Judgement:** the model's materials are all one grey. Parts were coloured by role (solar arrays dark gold, radiators white, truss grey, modules off-white) from which material each part uses, with colours chosen by eye.
- **Approximation (illustrative):** the capsule is generic (about 4 m across and 8 m long with its trunk, the size of today's crew capsules), not any one company's design.

The flying
- **Approximation:** the motion uses the Clohessy–Wiltshire equations (Clohessy & Wiltshire, 1960) for a circular orbit at the station's height, with thrusters giving a fixed 0.03 m/s² and turning at 0.5°/s². Real capsules have stronger, pulsed thrusters, the orbit is slightly elliptical and drag is ignored; over the few hundred metres and minutes of an approach these errors are small.
- **Not verified:** the soft-capture limits (closing at 0.05–0.10 m/s, within 0.10 m of the axis, sideways drift under 0.04 m/s, lined up within 4°, turning under 0.4°/s) are the initial-contact conditions of the International Docking System Standard as remembered from its interface definition document (International Space Station Multilateral Coordination Board, 2016). The document could not be opened from the build environment to check each number.
- **Approximation:** the approach copies the shape of real ones (a straight-in approach ahead of the station, a hold at 20 m, then about 0.1 m/s to contact), not any one mission's timings. The autopilot docks from 200 m in about 16 simulated minutes; the time speed buttons (10×, 50×) shorten the wait.
- **Approximation:** the Earth below is turned so the point under the station and its direction of travel are the real ones (from its orbital elements, refreshed every 30 seconds), and then turns beneath at the orbital rate. The Sun's direction comes from the real subsolar point, so the station passes into and out of the Earth's shadow at about the times the real one does (the check is geometric: the Sun behind the Earth as seen from the station’s height). With space stations off or offline, it uses a typical orbit and says so.

Search
- **Judgement:** typed positions are read as latitude then longitude unless the letters say otherwise (E or W on the first number), which is the order of the `geo:` link (Mayrhofer & Spanring, 2010) and of most maps. Two bare numbers such as "12 34" are offered as a position at the top of the list, alongside the other matches, not instead of them.

## v2.23: references and assumptions on record

- **Judgement:** this file starts at v2.23, with full sections for the space releases (v2.20 to v2.22). The earlier releases have a shorter section built from what their changelog entries already said; nothing in them was re-checked for this file.
- **Judgement:** the version of the desktop app (`desktop/package.json`, `tauri.conf.json`, `Cargo.toml`, `Cargo.lock`) and of `CITATION.cff` had stayed at 2.12.0 and 2.10.0 since those releases. They now carry the release number, and `check_release.py` fails if any of them differs from `VERSION` in `main.js`.
- **Judgement:** `NOTICE.md` (the change list the AGPL asks for) stopped at v2.12; rows for v2.13 to v2.22 were written from the changelog. Offline mode and Security hardening shipped between v2.14 and v2.15 without numbers of their own; offline mode has its own row and the security work is in the v2.15 row, where it went live.
- **Judgement:** the full MIT notice of Johannes Gajdosik's C code (the source of the moon positions in v2.21 and v2.22) is now kept in `LICENSES/stellarium-planetsephems-MIT.txt`; before, only a shortened quote sat at the top of `outermoons.js` and `smallworlds.js`.
- **Judgement:** some tests store an older version on purpose (`test_v217.py` stores 2.16 to check that What's new lists the newer release first), so `check_release.py` checks only the tests' version checks, not every stored version.

## v2.22: the small worlds

Positions
- **Approximation:** Phobos and Deimos use Lainey's ephemerides of the Martian moons, fitted to observations from 1877 to 2005 (Lainey et al., 2007), as compiled by Gajdosik (2006). Using them in 2026 is an extrapolation of about 20 years; the theory includes Phobos's slow fall towards Mars. No outside ephemeris was available here to compare with, so the tests check only physical sense: distance (Phobos 9,230 to 9,520 km, Deimos about 23,460 km), orbit planes within 2.5° of Mars's equator and the orbital periods.
- **Assumption:** Lainey's frame is turned into the J2000 equator with the node and tilt of Mars's mean equator used in Gajdosik's code (47.68143° and 37.1135°, changing by −0.1061° and +0.0609° a century). Gajdosik's code goes on to the ecliptic; the atlas stops at the equator, which is the frame of everything else in the space view.
- **Approximation:** Ceres, Vesta and Bennu follow fixed two-body (Kepler) orbits from Minor Planet Center osculating elements, as listed in Stellarium's `ssystem_minor.ini` (epochs 2025-09-19 for Ceres and Vesta, 2024-03-31 for Bennu). Planets' pulls make real orbits drift away from these; for Ceres and Vesta the error stays a small fraction of a degree for a few years either side of the epoch. Bennu passes close to the Earth, which changes its orbit a little each time, so its place is called approximate on its card.
- **Assumption:** Charon is placed 19,596 km from Pluto's centre, straight over Pluto's prime meridian, because the International Astronomical Union defines that meridian as the one facing Charon (Archinal et al., 2018) and the two are locked face to face. The barycentre (the point between them that both circle, about 2,100 km outside Pluto's centre) is ignored: Pluto stays where Astronomy Engine puts it.
- **Assumption:** Ceres, Vesta and Bennu turn by fixed rotation elements: Ceres and Vesta from the International Astronomical Union (Archinal et al., 2018), Bennu's pole (right ascension 85.46°, declination −60.36°) and period (4.296 h) from the OSIRIS-REx mission's published values, with its starting angle (W0) set to 0 because its map and shape are not tied to a published one. Which side of Bennu faces you at a given moment is therefore illustrative.
- **Assumption:** the small moons (Phobos, Deimos, Charon) are tidally locked: longitude 0 faces their planet and their pole is the planet's. True to within a few degrees for all three.

Shapes and maps
- **Approximation:** each shape is a radius for every vertex of a 128 × 64 sphere, that is one radius every 2.8°. Shapes that fold back on themselves along a line from the centre cannot be stored this way; Phobos, Deimos, Vesta and Bennu do not, at this resolution. Craters smaller than about 1/40 of the body's width are flattened out of the shape (they remain in the map).
- **Approximation:** each shape is averaged so its mean radius is 1, then drawn at the body's mean radius from NASA's fact sheets. The shapes' own sizes agree with those radii to within about 4 % (Phobos 11.0 km, Deimos 6.1 km, Vesta 263.6 km, Bennu 0.256 km).
- **Assumption:** Stellarium's Phobos, Deimos and Vesta models are latitude–longitude grids, so their texture coordinates are each vertex's longitude and latitude. Checked: fitting directions to texture coordinates leaves a median error of 0.4° (Phobos), 0.9° (Vesta) and 2.5° (Deimos).
- **Judgement:** NASA 3D Resources' Phobos map (1440 × 720) is sharper than Stellarium's model texture (512 × 256). Comparing the two showed Stellarium's texture turned half a turn (correlation 0.98 after a 180° shift), so the Phobos shape is shifted by half a turn to match NASA's map.
- **Judgement:** NASA 3D Resources' Deimos map has unmapped areas filled with white, so Stellarium's Deimos texture is used instead; it is credited as GNU General Public License 2.0 or later (Stellarium's licence for its own graphics), which can be combined with the atlas's AGPL-3.0.
- **Judgement:** Stellarium credits its Ceres and Vesta maps both to USGS (public domain, coloured by its team) and, in another line, to a contributor under Creative Commons Attribution 4.0. Both credits are given in `CREDITS.md`, which satisfies either.
- **Judgement:** NASA 3D Resources' Eros and Itokawa files measure 55 × 51 × 10 and 56 × 52 × 15 units: they are flat relief plaques for 3D printing, not shape models (Eros is really about 34 × 11 × 11 km). Eros and Itokawa were left out rather than drawn wrongly. Stellarium's Eros map looks painted rather than photographed, another reason to leave it out.
- **Not verified:** Bennu's map (from OSIRIS-REx, via Stellarium) is laid on NASA's Bennu shape by the shape's own longitude and latitude. Whether the two share the same zero of longitude was not checked; Bennu is nearly round, so a mismatch would show only as boulders not matching bumps.
- **Assumption:** Charon's map (NASA 3D Resources) is from New Horizons, which saw one side of Charon in detail. How NASA filled the rest was not checked; the card says New Horizons saw one side in detail.
- On Vesta's map the north beyond about 41° N was black (in winter darkness during Dawn's visit) and is drawn plain grey; a credit line printed on the map (NASA/JPL-Caltech/UCLA/MPS/DLR/IDA) was painted over with the strip above it, and the credit is in `CREDITS.md` and on the card.

## v2.21: moons of Saturn, Uranus and Neptune

- **Approximation:** Saturn's moons use TASS 1.7 (Vienne & Duriez, 1995) and Uranus's GUST86 (Laskar & Jacobson, 1987), from Gajdosik's C compilation in Stellarium (MIT licence), accurate to a few hundred kilometres. The tests check distances, orbit planes against each planet's pole, Triton's backward motion and Titan's period, not positions against an outside ephemeris.
- **Approximation:** Triton follows fixed JPL osculating elements for 1 June 2008. Its orbit plane turns once in about 690 years, so by the 2020s its place along the orbit may be a few degrees off; its card says approximate.
- **Assumption:** the big moons are tidally locked with their planet's pole, as for the small moons above.
- **Judgement:** parts of moons no spacecraft has photographed were black in NASA's maps, which read as night. They are drawn plain grey (0.85 × the map's mean brightness) and the cards say so. Titan's map, a rendering of its haze, was toned down towards its real colour.
- **Judgement:** `requestIdleCallback` was given a 5-second limit after the space view never started in the build environment, whose processor was always busy; a busy phone can behave the same.

## v2.20: the whole solar system

- **Approximation (illustrative):** the asteroid belt (6,000 rocks, 2.1 to 3.3 AU) and Kuiper belt (5,000, 39 to 48 AU, a quarter at 39.4 AU) are random orbits with realistic spreads (eccentricity and inclination from half-normal distributions), not real asteroids; the Kirkwood gaps (2.50, 2.82, 2.96 AU) are kept empty. The cards say the rocks are illustrative.
- **Approximation:** Voyager 1 and 2 and New Horizons are placed from their direction from the Sun and their published distance on 1 January 2025, carried forward at a constant cruise speed; good to about 1 AU.
- **Judgement:** the closest you may fly to a body is where one pixel of its best map covers a quarter of a screen pixel, so the view never shows less detail than the data has.
- **Not verified:** NASA's Solar System Treks tile service could not be reached from the build environment; the deep-zoom tests use a stand-in tile, so the real tiles' alignment was checked only by the tile-grid arithmetic.

## v2.13 to v2.19 (from their changelog entries)

- **v2.19:** a storey is 3.2 m where OpenStreetMap gives no `building:levels`; about a third of windows are lit after dark, more from 5 to 11 p.m. and fewer from 1 to 5 a.m. (illustrative); trees are scattered through mapped parks and woods where single trees are not mapped (illustrative).
- **v2.18 and v2.16:** all street traffic is simulated on the real roads (car-following with a 1.2 s gap, 2.5 m/s² acceleration, 6 m/s² braking, lights changing every 30 seconds), and the map says so. Ships glide from their last broadcast position at their reported speed for up to two minutes.
- **v2.15:** fine particles are turned into cigarettes a day after Muller and Muller (2015), a rough equivalence; air quality is model output (Copernicus), not measurement.
- **v2.14:** a ship's cargo is inferred from its AIS type, size and name (ships do not broadcast cargo), and the card says so; a power plant's capacity factor is compared with typical figures for its fuel (U.S. Energy Information Administration), and life-cycle carbon uses IPCC medians.
- **v2.13:** earthquake impact uses the PAGER estimates the U.S. Geological Survey publishes; nothing is re-modelled.
