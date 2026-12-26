// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas service worker. Offline mode, part 2: the site itself, every bundled dataset and the
// map tiles you have looked at keep working with no internet. Live feeds are not handled here: feeds.js keeps
// the last good copy of each on the device (lastknown.js) and shows it, with its age, when a source is gone.
//
// Caches:
//   VERSION  the app shell, refreshed with each release (older ones are deleted on activate)
//   PACK     "Save everything for offline" (Tools → Offline kit): every bundled file in app/data/offline-pack.json
//   TILES    OpenStreetMap, NASA GIBS and NASA Trek map tiles and terrain heights you have already looked at, and the
//            newest lightning image, the newest 3,000 (v2.25 added Trek, terrain and lightning)
//   MAP      (v2.81) the satellite map saved on purpose from the Offline kit: NASA GIBS true colour, the whole world at
//            zoom 0 to 5 and areas you choose at 6 to 9. Never trimmed. Kept under a key without the day, so the
//            Satellite base map draws from it offline whatever day it asks for (the kit says which day it shows).
// Only GET answers with res.ok are kept: same-origin ones, plus CORS (never opaque) tiles from TILE_HOSTS.
const VERSION = 'global-intelligence-atlas-v2.96';
const PACK = 'gia-offline-pack';
const TILES = 'gia-offline-tiles';
const MAP = 'gia-offline-map'; // v2.81
const KEEP = new Set([VERSION, PACK, TILES, MAP]);
// v2.81 a GIBS true-colour tile's address without its day and satellite: /wmts/epsg3857/best/<layer>/default/<day>/<matrix>/z/y/x.jpg
const gibsTrue = (url) => url.hostname === 'gibs.earthdata.nasa.gov' && /CorrectedReflectance_TrueColor\/default\/[^/]+\/GoogleMapsCompatible_Level9\/\d+\/\d+\/\d+\.jpg$/.test(url.pathname);
const mapKey = (url) => `https://gia.offline/map/${url.pathname.split('/').slice(-3).join('/')}`;
const MAX_TILES = 3000;
// Tiles whose terms allow keeping what a viewer has seen: OpenStreetMap (passive caching by the viewer's own
// browser, no bulk downloading), NASA GIBS and NASA Solar System Treks (public domain) and the Terrarium terrain
// heights (AWS Open Data, free to use with credit). Esri imagery is left to the browser's own cache.
const TILE_HOSTS = new Set(['tile.openstreetmap.org', 'gibs.earthdata.nasa.gov', 'trek.nasa.gov']);
const tileUrl = (url) => TILE_HOSTS.has(url.hostname) || (url.hostname === 's3.amazonaws.com' && url.pathname.startsWith('/elevation-tiles-prod/terrarium/'));
// The lightning image from the live-data copy (v2.25): one file, kept so the layer still draws offline, marked with its age.
const lightningUrl = (url) => url.hostname === 'raw.githubusercontent.com' && url.pathname.endsWith('/live-data/lightning.png');
const SHELL = [
  './', 'app/', 'app/css/atlas.css', 'app/vendor/vendor.min.mjs',
  'app/js/main.js', 'app/js/lastknown.js', 'app/js/offline.js', 'app/css/offline.css', 'app/data/offline-pack.json', 'app/vendor/astronomy.min.mjs', 'app/js/layers.js', 'app/js/opendata.js', 'app/js/flights.js', 'app/js/cameras.js', 'app/js/places.js', 'app/js/nav.js', 'app/js/icons.js', 'app/js/news.js', 'app/js/crime.js', 'app/js/live.js', 'app/js/networks.js', 'app/js/hud.js', 'app/js/earthfx.js', 'app/js/holo.js', 'app/js/loadscreen.js', 'app/js/nasamedia.js', 'app/js/fitmath.js', 'app/js/neo.js', 'app/js/motion.js', 'app/js/citymode.js', 'app/js/citytiles.js', 'app/js/markers.js', 'app/js/perf.js', 'app/js/clock.js', 'app/js/launches.js', 'app/js/trace.js', 'app/js/wind.js', 'app/js/feeds.js', 'app/js/astro.js', 'app/js/satellites.js', 'app/js/sources.js', 'app/js/tours.js', 'app/js/quiz.js', 'app/js/moon.js', 'app/js/extras.js', 'app/js/keys.js', 'app/js/crumbs.js', 'app/js/planeflight.js', 'app/js/handoff.js', 'app/js/scenes.js', 'app/js/sunclock.js', 'app/js/sky.js', 'app/js/shell.js', 'app/js/toolreg.js', 'app/js/fatlines.js', 'app/js/pulses.js', 'app/js/planes3d.js', 'app/js/planeview.js', 'app/js/planemodels.js', 'app/js/planemodels-more.js', 'app/js/shipmodels.js', 'app/js/hazards.js', 'app/js/health.js', 'app/js/updates.js', 'app/js/watch.js', 'app/js/osint.js', 'app/js/osint-core.js', 'app/js/worldcams.js', 'app/js/intel.js', 'app/js/newsdesk.js', 'app/js/newslist.js', 'app/js/redaction.js', 'app/js/photo-osint.js', 'app/js/ais.js', 'app/js/landscape.js', 'app/js/surroundings.js', 'app/js/replay.js', 'app/js/registry.js', 'app/js/spaceweather.js', 'app/js/spaceweathermath.js', 'app/js/faadelays.js', 'app/js/faamath.js', 'app/js/rivers.js', 'app/js/rivermath.js', 'app/js/smoke.js', 'app/js/smokemath.js', 'app/js/chemicals.js', 'app/js/wmbaseline.js', 'app/js/economy.js', 'app/js/plss.js', 'app/js/skyfx.js', 'app/js/landmarks.js', 'app/js/wakes.js', 'app/js/cosmos.js', 'app/js/bodies.js', 'app/js/landings.js', 'app/js/flightdb.js', 'app/js/shipdb.js', 'app/js/uicons.js', 'app/js/quakedetail.js', 'app/js/countrydetail.js', 'app/js/citydetail.js', 'app/js/eventdetail.js', 'app/js/satdetail.js', 'app/js/launchdetail.js', 'app/js/portdetail.js', 'app/js/cabledetail.js', 'app/js/infradetail.js', 'app/js/sitedetail.js', 'app/js/geodetail.js', 'app/js/econdetail.js', 'app/js/spacedetail.js', 'app/js/skydetail.js', 'app/js/comets.js', 'app/js/asteroids.js', 'app/js/spacecraft.js', 'app/js/interstellar.js', 'app/js/worldclock.js', 'app/js/wildfire.js', 'app/js/firetracker.js', 'app/js/fireview.js', 'app/js/hilltop.js', 'app/js/hillmath.js', 'app/js/newsangles.js', 'app/js/companynews.js', 'app/js/nucleardetail.js', 'app/js/alertdetail.js', 'app/js/powerdetail.js', 'app/js/shipview.js', 'app/plugins/daylength.js', 'app/config.json', 'app/js/pegman.js', 'app/js/svmath.js', 'app/js/shipfleet.js', 'app/css/fleet.css', 'app/js/homes.js', 'app/js/homesmath.js', 'app/css/homes.css',
  'app/data/worldmonitor-static.json', 'app/data/open/waterways.json', 'app/data/countries.geojson', 'app/data/plate-boundaries.json', 'app/data/tle-snapshot-leo.txt', 'app/data/cities.json', 'app/data/airports.json', 'app/data/landmarks.json', 'app/js/wildlife.js', 'app/css/wildlife.css', 'app/data/wildlife.json', 'app/data/wherewas.json', 'app/js/aqi.js', 'app/js/airquality.js', 'app/js/warnings.js', 'app/js/sound.js', 'app/css/sense.css', 'app/js/closeup.js', 'app/js/watchlayers.js', 'app/js/watchfeeds.js', 'app/css/watch.css', 'app/js/gev.js', 'app/js/gevtools.js', 'app/js/photos.js', 'app/css/gev.css', 'app/js/tracker.js', 'app/js/trackmath.js', 'app/js/analyst.js', 'app/js/dams.js', 'app/js/shipwrecks.js', 'app/js/wherewas.js', 'app/js/wheremath.js', 'app/js/whereai.js', 'app/js/upload-guard.js', 'app/js/sanitise.js', 'app/js/sanitise-worker.js', 'app/data/where-examples.json', 'app/js/realism.js', 'app/data/stars.json', 'app/data/constellations.json', 'app/js/impactsim.js', 'app/js/impactmath.js', 'app/js/outbreaksim.js', 'app/js/outbreakmath.js', 'app/js/outbreakworker.js', 'app/css/outbreak.css', 'app/data/outbreak-net.json', 'app/js/flightstatus.js', 'app/js/flightstatusmath.js', 'app/css/flightstatus.css', 'app/css/impact.css',
  'app/textures/earth-blue-marble-2k.jpg', 'app/textures/earth-night-2k.jpg', 'app/textures/earth-loading.jpg', 'app/textures/earth-topology.png',
  'learn/', 'fluid/', 'download/', 'credits/', 'assets/site.css', 'assets/site.js', 'assets/home.js', 'assets/where-home.js', 'assets/motion-home.js', 'app/vendor/anime.esm.min.js', 'assets/orbits.svg', 'app/js/theme.js', 'app/js/theme-boot.js',
  'icons/icon-192.png', 'manifest.webmanifest',
  // v2.81 the Atlas book (its maps and facts come from the pack or are cached the first time it is opened)
  'app/book.html', 'app/js/book.js', 'app/js/bookmaps.js', 'app/css/book.css', 'app/js/landings.js', 'app/js/bodies.js', 'app/js/worldclock.js',
  // v2.87 Car parks (registry.js imports it at start-up)
  'app/js/parking.js', 'app/js/parkingmath.js', 'app/css/parking.css',
  // from the security update (cached when present; a missing one is skipped, so either update can land first)
  'sw-register.js', 'app/js/guard.js', 'fluid/fluid-page.js',
];
const HEAVY = /\/(app\/vendor|app\/textures|docs-media)\/|\.(jpg|png|webp|gif)$/;
// Install: one by one, so a single missing file never stops the rest from being cached.
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.has(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

const anyCache = (req) => caches.match(req, { ignoreSearch: true });
let tilePuts = 0;
async function trimTiles() {
  const c = await caches.open(TILES); const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]); // keys come back oldest first
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) {
    if (lightningUrl(url)) { // network first; offline, the last one seen (whatever its ?t= stamp)
      e.respondWith(fetch(e.request).then((res) => { if (res.ok && res.type === 'cors') { const copy = res.clone(); e.waitUntil(caches.open(TILES).then((c) => c.put(url.origin + url.pathname, copy)).catch(() => {})); } return res; })
        .catch(() => caches.open(TILES).then((c) => c.match(url.origin + url.pathname)).then((hit) => hit ?? Response.error())));
      return;
    }
    if (!tileUrl(url)) return; // live data: network only (feeds.js keeps its own saved copies)
    // A map tile: the network first; the copy from an earlier look when there is no answer.
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok && res.type === 'cors') {
        const copy = res.clone();
        e.waitUntil(caches.open(TILES).then((c) => c.put(e.request, copy)).then(() => { if (++tilePuts % 200 === 0) return trimTiles(); }).catch(() => {}));
      }
      return res;
    }).catch(() => caches.open(TILES).then((c) => c.match(e.request))
      .then((hit) => hit ?? (gibsTrue(url) ? caches.open(MAP).then((c) => c.match(mapKey(url))) : undefined)) // v2.81 the saved satellite map
      .then((hit) => hit ?? Response.error())));
    return;
  }
  const save = (res) => { if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)).catch(() => {}); } return res; };
  // A page that is not in any cache while offline: the app (inside app/) or the home page, never a broken screen.
  const fallback = async () => {
    const hit = await anyCache(e.request); if (hit) return hit;
    if (e.request.mode === 'navigate') return (await anyCache(url.pathname.includes('/app/') ? 'app/' : './')) ?? Response.error();
    return Response.error();
  };
  // Heavy files that rarely change (the 1.4 MB globe engine, Earth textures, README media): answer from the cache at once
  // and refresh it in the background, so a repeat visit does not wait on the network (v2.10 browser tuning).
  if (HEAVY.test(url.pathname)) {
    e.respondWith(anyCache(e.request).then((hit) => {
      const fresh = fetch(e.request).then(save);
      if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh.catch(fallback);
    }));
    return;
  }
  // everything else on the site: network first so updates land quickly, cache as the offline fallback
  e.respondWith(fetch(e.request).then(save).catch(fallback));
});

// ------------------------------------------------------------------ the Offline kit's requests
// { type: 'pack', urls }   save each same-origin file into PACK, reporting progress
// { type: 'pack-info' }    how many files and map tiles are saved
// { type: 'pack-clear' }   delete the saved pack and tiles
self.addEventListener('message', (e) => {
  const d = e.data ?? {}; const reply = (m) => e.source?.postMessage({ ...m, from: 'gia-sw' });
  if (d.type === 'pack' && Array.isArray(d.urls)) {
    e.waitUntil((async () => {
      const c = await caches.open(PACK);
      const urls = d.urls.map((u) => { try { return new URL(u, self.registration.scope); } catch { return null; } }).filter((u) => u && u.origin === location.origin).map((u) => u.href);
      let done = 0; let failed = 0; let bytes = 0;
      const queue = [...urls]; const step = async () => {
        while (queue.length) {
          const u = queue.shift();
          try { const res = await fetch(u, { cache: 'no-cache' }); if (!res.ok) throw new Error(res.status); const b = await res.clone().blob(); bytes += b.size; await c.put(u, res); } catch { failed += 1; }
          done += 1; if (done % 10 === 0 || !queue.length) reply({ type: 'pack-progress', done, failed, total: urls.length, bytes });
        }
      };
      await Promise.all([step(), step(), step(), step()]);
      reply({ type: 'pack-done', done, failed, total: urls.length, bytes });
    })());
  }
  // v2.81 Save the satellite map: NASA GIBS true-colour tiles (public domain), kept under a key without the day, so a
  // tile of any day is answered from the saved one when there is no internet. Only GIBS true colour is accepted here.
  if (d.type === 'map' && Array.isArray(d.urls)) {
    e.waitUntil((async () => {
      const c = await caches.open(MAP);
      const urls = d.urls.slice(0, 6000).map((u) => { try { return new URL(u); } catch { return null; } }).filter((u) => u && gibsTrue(u));
      let done = 0; let failed = 0; let bytes = 0;
      const queue = [...urls]; const step = async () => {
        while (queue.length) {
          const u = queue.shift();
          try { const res = await fetch(u.href, { mode: 'cors' }); if (!res.ok) throw new Error(res.status); const b = await res.blob(); bytes += b.size; await c.put(mapKey(u), new Response(b, { headers: { 'Content-Type': 'image/jpeg' } })); } catch { failed += 1; }
          done += 1; if (done % 20 === 0 || !queue.length) reply({ type: 'map-progress', done, failed, total: urls.length, bytes });
        }
      };
      await Promise.all([step(), step(), step(), step(), step(), step()]);
      reply({ type: 'map-done', done, failed, total: urls.length, bytes, day: d.day });
    })());
  }
  if (d.type === 'pack-info') {
    e.waitUntil(Promise.all([PACK, TILES, MAP].map((n) => caches.open(n).then((c) => c.keys()))).then(([p, t, m]) => reply({
      type: 'pack-info', files: p.length, tiles: t.length, map: m.length, models: p.filter((r) => r.url.includes('/app/models/')).length, // v2.81
    })));
  }
  if (d.type === 'pack-clear') e.waitUntil(Promise.all([caches.delete(PACK), caches.delete(TILES), caches.delete(MAP)]).then(() => reply({ type: 'pack-info', files: 0, tiles: 0, map: 0, models: 0 })));
});
