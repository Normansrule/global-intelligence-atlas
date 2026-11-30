# Assumptions and approximations

What the atlas assumes, simplifies or could not check, release by release, with the reason and where it shows. The sources themselves are in [REFERENCES.md](REFERENCES.md) (APA 7th edition) and `site/app/js/sources.js`; licences and changes to other people's work are in [NOTICE.md](../NOTICE.md), [`LICENSES/`](../LICENSES) and [`site/app/textures/space/CREDITS.md`](../site/app/textures/space/CREDITS.md).

How to read it: **Assumption** is something taken as true without checking it here. **Approximation** is a known simplification with its size of error. **Not verified** is something that could not be tested in the build environment. **Judgement** is a choice between sources or methods, with the reason.

Every release adds a section at the top. `tests/docs/check_release.py` fails if the current version has no section.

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
