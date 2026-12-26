#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the "live-data" snapshot.
//
// Several of the best live feeds cannot be read straight from a web page because they don't send
// Cross-Origin Resource Sharing (CORS) headers. Flight trackers are the main example.
// This script runs on GitHub Actions every ~10 minutes (.github/workflows/live.yml). It fetches those
// feeds server-side and writes small JSON files that the workflow force-pushes to an orphan branch
// called `live-data`. raw.githubusercontent.com serves that branch with CORS headers, so the site reads
// it from any browser. The desktop app and the optional proxy fetch live instead.
//
// Usage: node tools/fetch-live.mjs <outDir>
// Optional env: OPENSKY_CLIENT_ID + OPENSKY_CLIENT_SECRET (free OpenSky API client, better quota)
//               FIRMS_MAP_KEY (free NASA FIRMS map key; without it the public 24-hour fire files are used)
//               AIRCRAFT_DB_DIR (default ./adb: a checkout of the `aircraft-db` branch, see build-aircraft-db.mjs)
//               AISSTREAM_KEY (free AISStream key, https://aisstream.io): ships worldwide. AIS_SECONDS (default 60)
//               is how long each round listens (LIVE_ONLY=ships runs just that feed); vessels stay in ships.json for 30 minutes after their last report.
import { writeFileSync, readFileSync, existsSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { AIS_URL, SHIP_FIELDS, STATIC_FIELDS, aisSubscription, createAisStore, parseFrame } from '../site/app/js/ais.js';
import { airSites, batchUrl, batchRows, CURRENT } from '../site/app/js/aqi.js';
import { NWS_ACTIVE, slim, fillZones } from '../site/app/js/warnings.js';
import { clusterFires, maybeIndustrial, thin, packSpread } from '../site/app/js/wildfire.js';
import { cadUrl, sbdbUrl, parseCad, parseSbdb, packEl } from '../site/app/js/neo.js';
import { arrivals, airportFinder, VISIT_FIELDS } from '../site/app/js/corpjets.js'; // v2.84 company jets
import { EXO_FIELDS, exoUrl, packExo } from '../site/app/js/exoplanets.js';
import { placeIndex, POLY_TAGS, polymarketUrl, parsePolymarket, MANIFOLD_TOPICS, manifoldUrl, parseManifold, metaculusUrl, parseMetaculus, viewsCsvLink, parseViews, IMF_INDICATORS, imfUrl, parseImf, electionsQuery, wikidataUrl, parseElections, SWPC_SCALES, SWPC_GEOMAG, parseScales, parseGeomag } from '../site/app/js/outlook.js'; // v2.85
import * as PK from '../site/app/js/parkingmath.js'; // v2.87 car parks
import { FAA_URL, parseFaa } from '../site/app/js/faamath.js'; // v2.89 US airport delays
import { BOXES, boxUrl, packGauge, ROW_FIELDS as GAUGE_FIELDS } from '../site/app/js/rivermath.js'; // v2.90 river gauges
import { lightningUrl, LIGHTNING_CAPS, lightningTime, NHC_STATUS, NHC_QUERIES, assembleStorms, wfigsUrl, slimFires, suaUrl, slimZones, GNSS_HUBS, gnssUrl, gnssRow, gnssCells } from '../site/app/js/watchfeeds.js';

const OUT = process.argv[2] ?? 'live';
mkdirSync(OUT, { recursive: true });
const UA = { 'User-Agent': 'GlobalIntelligenceAtlas/1.7 (+https://github.com/Normansrule/global-intelligence-atlas; educational globe)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log('[live]', ...a);
const status = { generatedAt: new Date().toISOString(), run: process.env.GITHUB_RUN_ID ?? null, feeds: {} };

async function get(url, { type = 'json', timeout = 45_000, headers = {} } = {}) {
  const r = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
  return type === 'text' ? r.text() : type === 'bytes' ? Buffer.from(await r.arrayBuffer()) : r.json();
}
const write = (name, obj) => { const s = typeof obj === 'string' ? obj : JSON.stringify(obj); writeFileSync(join(OUT, name), s); return s.length; };
const ageMin = (name) => {
  const p = join(OUT, name); if (!existsSync(p)) return Infinity;
  try { const j = JSON.parse(readFileSync(p, 'utf8')); if (j.generatedAt) return (Date.now() - Date.parse(j.generatedAt)) / 60_000; } catch { /* text file */ }
  return (Date.now() - statSync(p).mtimeMs) / 60_000;
};

// ------------------------------------------------------------------ flights
// Compact rows: [icao24, callsign, lat, lng, altFt, onGround(0|1), knots, track°, vertical ft/min, squawk, type, registration, category]
// category uses OpenSky's numbers: 2 light, 3 small, 4 large, 5 high-vortex large (B757), 6 heavy, 7 high performance,
// 8 rotorcraft, 9 glider, 10 balloon, 12 ultralight, 14 drone (0/1 = not broadcast). The site picks a 3D model from it.
const FIELDS = ['id', 'call', 'lat', 'lng', 'altFt', 'ground', 'kt', 'trk', 'vs', 'squawk', 'type', 'reg', 'cat'];
const ADSB_CAT = { A1: 2, A2: 3, A3: 4, A4: 5, A5: 6, A6: 7, A7: 8, B1: 9, B2: 10, B3: 11, B4: 12, B6: 14, B7: 15 };
const r1 = (x, d = 0) => (x == null || Number.isNaN(x) ? null : Math.round(x * 10 ** d) / 10 ** d);

async function openskyToken() {
  const id = process.env.OPENSKY_CLIENT_ID?.trim(); const secret = process.env.OPENSKY_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  const r = await fetch('https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...UA },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }), signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`OpenSky token HTTP ${r.status}`);
  return (await r.json()).access_token;
}
async function fromOpenSky() {
  let token = null; let why = process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET ? '' : ', no API client keys set';
  try { token = await openskyToken(); } catch (e) { why = `, API client login failed: ${e.message}`; log('OpenSky login failed, trying anonymous:', e.message); }
  if (!token && !why) why = ', API client login gave no token';
  const j = await get('https://opensky-network.org/api/states/all?extended=1', { timeout: 60_000, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const rows = (j.states ?? []).filter((s) => s[5] != null && s[6] != null).map((s) => [
    s[0], (s[1] ?? '').trim(), r1(s[6], 3), r1(s[5], 3), r1((s[13] ?? s[7] ?? 0) * 3.281), s[8] ? 1 : 0,
    s[9] != null ? r1(s[9] * 1.944) : null, r1(s[10] ?? 0), s[11] != null ? r1(s[11] * 196.85) : null, s[14] ?? null, null, null, s[17] > 1 ? s[17] : null,
  ]);
  return { src: `OpenSky Network (worldwide${token ? ', API client' : `, anonymous${why}`})`, at: (j.time ?? Date.now() / 1000) * 1000, rows };
}
// Regional fallback: community ADS-B exchanges only answer "within N nautical miles of a point", so we
// sweep the busiest airspace (1 request a second to respect their limits) and merge by ICAO address.
const HUBS = [
  [40.6, -74], [42, -87.9], [33.9, -84.4], [32.9, -97], [39.8, -104.7], [34, -118.4], [37.6, -122.4], [47.5, -122.3], [25.8, -80.3], [29.9, -95.3],
  [38.9, -77], [44.9, -93.2], [36.1, -115.2], [33.4, -112], [43.7, -79.6], [49.2, -123.2], [45.5, -73.7], [19.4, -99.1], [21.3, -157.9], [61.2, -150],
  [51.5, -0.4], [49, 2.5], [50, 8.6], [52.3, 4.8], [48.4, 11.8], [41.3, 2.1], [40.5, -3.6], [41.8, 12.3], [47.5, 19.3], [55.6, 12.6], [59.7, 17.9], [52.2, 21],
  [41.3, 28.8], [55.9, 37.4], [25.3, 55.4], [25.3, 51.6], [24.9, 46.7], [30.1, 31.4], [28.6, 77.1], [19.1, 72.9], [13.2, 77.7], [1.36, 103.99], [13.7, 100.7],
  [22.3, 113.9], [31.1, 121.8], [40.1, 116.6], [37.5, 126.4], [35.6, 139.8], [34.4, 135.2], [-33.9, 151.2], [-37.7, 144.8], [-27.4, 153.1], [-31.9, 116],
  [-36.9, 174.8], [-23.4, -46.5], [-34.8, -58.5], [4.7, -74.1], [-12, -77.1], [-33.4, -70.8], [-26.1, 28.2], [-1.3, 36.9], [6.6, 3.3], [9.0, 38.8], [36.7, 3.2],
  [64, -22.6], [53.4, -6.2], [60.2, 11.1], [38.8, -9.1], [37.9, 23.9], [45.4, -75.7], [39.2, -76.7], [35.2, -80.9], [30.2, -97.7], [39.3, -94.7], [40.8, -111.9],
];
function rowFromAdsb(a) {
  return [a.hex, (a.flight ?? '').trim(), r1(a.lat, 3), r1(a.lon, 3), typeof a.alt_baro === 'number' ? a.alt_baro : 0, a.alt_baro === 'ground' ? 1 : 0,
    r1(a.gs), r1(a.track ?? a.true_heading ?? 0), a.baro_rate ?? null, a.squawk ?? null, a.t ?? null, a.r ?? null, ADSB_CAT[a.category] ?? null];
}
async function fromExchanges() {
  const APIS = [
    ['airplanes.live', (la, lo) => `https://api.airplanes.live/v2/point/${la}/${lo}/250`],
    ['adsb.lol', (la, lo) => `https://api.adsb.lol/v2/lat/${la}/lon/${lo}/dist/250`],
    ['adsb.fi', (la, lo) => `https://opendata.adsb.fi/api/v2/lat/${la}/lon/${lo}/dist/250`],
  ];
  for (const [name, url] of APIS) {
    const seen = new Map(); let ok = 0; let fail = 0;
    for (const [la, lo] of HUBS) {
      try { const j = await get(url(la, lo), { timeout: 20_000 }); ok += 1; for (const a of j.ac ?? []) if (a.lat != null && a.lon != null) seen.set(a.hex, rowFromAdsb(a)); } catch (e) { fail += 1; if (fail === 1) log(name, e.message); }
      if (fail >= 4 && ok === 0) break; // this exchange is refusing us; try the next one
      await sleep(1100);
    }
    if (seen.size > 500) return { src: `${name} (${ok} regions around major airports)`, at: Date.now(), rows: [...seen.values()] };
    log(`${name}: only ${seen.size} aircraft (${ok} ok, ${fail} failed)`);
  }
  throw new Error('no flight source answered');
}
// Aircraft type table (ICAO 24-bit address → [type, registration, ICAO class]) from the weekly `aircraft-db` job.
// OpenSky sends no type, so without it the app could only guess each plane's shape.
function typeTable() {
  const dir = join(process.env.AIRCRAFT_DB_DIR ?? 'adb', 'types');
  if (!existsSync(dir)) return null;
  const t = new Map();
  for (const f of readdirSync(dir)) if (f.endsWith('.json')) for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(dir, f), 'utf8')))) t.set(k, v);
  return t;
}
async function flights() {
  let res = null;
  try { res = await fromOpenSky(); if (res.rows.length < 1000) throw new Error(`only ${res.rows.length} aircraft`); } catch (e) { log('OpenSky:', e.message); res = null; }
  if (!res) res = await fromExchanges();
  const types = typeTable(); let typed = 0;
  if (types) for (const r of res.rows) { const t = types.get(r[0]); if (t) { if (!r[10]) r[10] = t[0]; if (!r[11] && t[1]) r[11] = t[1]; } if (r[10]) typed += 1; }
  const n = write('flights.json', { generatedAt: new Date(res.at).toISOString(), src: res.src, fields: FIELDS, ac: res.rows, typed });
  let corp = ''; try { corp = companyJets(res.rows, res.at); } catch (e) { corp = ` (company jets: ${e.message})`; } // v2.84
  return { note: `${res.rows.length} aircraft from ${res.src}, ${typed} with a known type${types ? '' : ' (no aircraft-db table yet)'}, ${(n / 1024).toFixed(0)} KB${corp}`, count: res.rows.length };
}
// v2.84 company jets: jets the public register ties to a followed company (fleet.json from the aircraft-db job) that
// came down at an airport, kept 45 days in corpjets.json next to the flights (site/app/js/corpjets.js has the rules).
let nearestAirport = null;
function companyJets(rows, at) {
  const fp = join(process.env.AIRCRAFT_DB_DIR ?? 'adb', 'fleet.json'); if (!existsSync(fp)) return ' (no company-jet list yet)';
  const fleet = new Map(JSON.parse(readFileSync(fp, 'utf8')).jets.map((j) => [j[0], [j[1], j[2], j[3]]]));
  nearestAirport ??= airportFinder(JSON.parse(readFileSync(new URL('../site/app/data/airports.json', import.meta.url), 'utf8')));
  let prev = []; try { prev = JSON.parse(readFileSync(join(OUT, 'corpjets.json'), 'utf8')).visits ?? []; } catch { /* first run */ }
  const now = typeof at === 'number' ? at : Date.parse(at) || Date.now();
  const visits = arrivals(prev, rows, fleet, nearestAirport, now);
  const air = rows.filter((r) => fleet.has(r[0])).map((r) => [r[0], fleet.get(r[0])[2], r[1], r[2], r[3], r[4], r[5], r[6], r[7]]);
  write('corpjets.json', { generatedAt: new Date(now).toISOString(), fleet: fleet.size, fields: VISIT_FIELDS, visits, nowFields: ['icao', 'company', 'call', 'lat', 'lng', 'altFt', 'ground', 'kt', 'trk'], now: air });
  return `, ${air.length} of ${fleet.size} company jets in the feed, ${visits.length - prev.length >= 0 ? visits.length - prev.length : 0} new arrivals`;
}

// ------------------------------------------------------------------ slower feeds (only refreshed when stale)
// ------------------------------------------------------------------ fire hotspots (NASA FIRMS)
// VIIRS on NOAA-20 sees active fires at 375 m. With a free FIRMS map key the area API is used; without one, the
// public 24-hour global file. Compact rows: [lat, lng, fire radiative power MW, confidence 0 low|1 nominal|2 high,
// minutes since 1970 (UTC), 1 = day | 0 = night]. Refreshed every 30 minutes (FIRMS updates every few hours).
const FIRE_FIELDS = ['lat', 'lng', 'frp', 'conf', 't', 'day'];
function parseFirms(csv) {
  const [head, ...lines] = csv.trim().split('\n'); const h = head.split(',').map((x) => x.trim()); const c = Object.fromEntries(h.map((x, i) => [x, i]));
  if (c.latitude == null || c.longitude == null) throw new Error(`unexpected FIRMS columns: ${head.slice(0, 120)}`);
  const conf = (v) => { const s = String(v).trim().toLowerCase(); if (/^\d+$/.test(s)) return Number(s) >= 80 ? 2 : Number(s) >= 30 ? 1 : 0; return s[0] === 'h' ? 2 : s[0] === 'l' ? 0 : 1; };
  const rows = [];
  for (const l of lines) {
    const f = l.split(','); const lat = Number(f[c.latitude]); const lng = Number(f[c.longitude]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const t = String(f[c.acq_time] ?? '0').padStart(4, '0'); const at = Date.parse(`${f[c.acq_date]}T${t.slice(0, 2)}:${t.slice(2)}:00Z`);
    rows.push([r1(lat, 3), r1(lng, 3), r1(Number(f[c.frp]) || 0, 1), conf(f[c.confidence]), Number.isFinite(at) ? Math.round(at / 60_000) : null, f[c.daynight] === 'N' ? 0 : 1]);
  }
  return rows;
}
async function fires() {
  if (ageMin('fires.json') < 30) return 'fresh enough';
  const key = process.env.FIRMS_MAP_KEY;
  const tries = [
    ...(key ? [['VIIRS NOAA-20 (FIRMS area API)', `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_NOAA20_NRT/world/1`], ['VIIRS Suomi NPP (FIRMS area API)', `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/world/1`]] : []),
    ['VIIRS NOAA-20, global 24 hours', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv'],
    ['VIIRS Suomi NPP, global 24 hours', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv'],
    ['MODIS Terra and Aqua, global 24 hours', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv'],
  ];
  let lastErr = null;
  for (const [src, url] of tries) {
    try {
      const rows = parseFirms(await get(url, { type: 'text', timeout: 120_000 }));
      if (rows.length < 100) throw new Error(`only ${rows.length} hotspots`);
      const n = write('fires.json', { generatedAt: new Date().toISOString(), src: `NASA FIRMS · ${src}`, fields: FIRE_FIELDS, rows });
      return { note: `${rows.length} hotspots from ${src}, ${(n / 1024).toFixed(0)} KB`, count: rows.length };
    } catch (e) { lastErr = e; log('FIRMS', src, e.message); }
  }
  throw lastErr ?? new Error('no FIRMS file answered');
}

// v2.39 the wildfire tracker's 7 days: FIRMS's public 7-day global file, grouped into fires (wildfire.js); the 150
// fires with the most heat that burned in the last 36 hours and do not look like gas flares, each thinned to 500
// detections (all of its last day first). Rows are relative to each fire's centre to keep the file small.
async function fireSpread() {
  if (ageMin('fires-spread.json') < 60) return 'fresh enough';
  const tries = [
    ['VIIRS NOAA-20, global 7 days', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_7d.csv'],
    ['VIIRS Suomi NPP, global 7 days', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_7d.csv'],
  ];
  let lastErr = null;
  for (const [src, url] of tries) {
    try {
      const rows = parseFirms(await get(url, { type: 'text', timeout: 240_000 }));
      if (rows.length < 1000) throw new Error(`only ${rows.length} hotspots`);
      const now = Date.now();
      const fires = clusterFires(rows, { minN: 10 }).filter((f) => f.last > now - 36 * 36e5 && !maybeIndustrial(f)).slice(0, 150).map((f) => thin(f, 500));
      const n = write('fires-spread.json', { generatedAt: new Date().toISOString(), src: `NASA FIRMS · ${src}`, fields: FIRE_FIELDS, fires: packSpread(fires) });
      return { note: `${fires.length} fires from ${rows.length} hotspots (${src}), ${(n / 1024).toFixed(0)} KB`, count: fires.length };
    } catch (e) { lastErr = e; log('FIRMS 7 days', src, e.message); }
  }
  throw lastErr ?? new Error('no FIRMS 7-day file answered');
}

// v2.67 the asteroid tracker: every close approach within 0.05 AU from 7 days ago to 60 days ahead (NASA JPL CNEOS),
// and each rock's orbit from JPL's Small-Body Database, one request at a time (JPL asks for one at once). Every 6
// hours; orbits already known are kept from the last file, so a round asks only for the new names.
async function neos() {
  if (ageMin('neo.json') < 360) return 'fresh enough';
  const rows = parseCad(await get(cadUrl(), { timeout: 60_000 }));
  let prev = {}; try { prev = JSON.parse(readFileSync(join(OUT, 'neo.json'), 'utf8')).el ?? {}; } catch { /* first run */ }
  const el = {}; let asked = 0;
  for (const des of [...new Set(rows.map((r) => r[0]))]) {
    if (prev[des]) { el[des] = prev[des]; continue; }
    if (asked >= 120) break;
    try { const o = parseSbdb(await get(sbdbUrl(des), { timeout: 30_000 })); asked++; if (o) el[des] = packEl(o); } catch (e) { log('SBDB', des, e.message); }
    await sleep(400);
  }
  const n = write('neo.json', { generatedAt: new Date().toISOString(), src: 'NASA JPL CNEOS close approaches + Small-Body Database', fields: ['des', 'name', 'ms', 'au', 'auMin', 'auMax', 'vRel', 'h', 'diameter', 'sigma'], rows, el });
  return { note: `${rows.length} close approaches, ${Object.keys(el).length} orbits (${asked} new), ${(n / 1024).toFixed(0)} KB`, count: rows.length };
}

// v2.67 the exoplanet hunter: every confirmed planet from the NASA Exoplanet Archive's composite table, once a day.
async function exoplanets() {
  if (ageMin('exoplanets.json') < 24 * 60) return 'fresh enough';
  const rows = await get(exoUrl(), { timeout: 120_000 });
  if (!Array.isArray(rows) || rows.length < 3000) throw new Error(`only ${rows?.length ?? 0} planets`);
  const n = write('exoplanets.json', { generatedAt: new Date().toISOString(), src: 'NASA Exoplanet Archive, Planetary Systems Composite Parameters', fields: EXO_FIELDS, rows: packExo(rows) });
  return { note: `${rows.length} planets, ${(n / 1024).toFixed(0)} KB`, count: rows.length };
}

// Ships worldwide from AISStream. The stream is listened to for AIS_SECONDS each round and merged with the previous
// snapshot, so ships.json holds every vessel heard in the last 30 minutes. ships-static.json (names, call signs,
// destinations, sizes) is kept for a day. The `ws` package is used when installed (it compresses the stream, which
// AISStream asks for); otherwise Node's own WebSocket.
async function openSocket(url) {
  try { const { WebSocket: WS } = await import('ws'); return new WS(url, { perMessageDeflate: true }); } catch { return new WebSocket(url); }
}
async function listenAis(key, seconds, store, boxes) {
  const ws = await openSocket(process.env.AIS_URL ?? AIS_URL); ws.binaryType = 'arraybuffer';
  return new Promise((resolve, reject) => {
    let err = null;
    const stop = setTimeout(() => ws.close(), seconds * 1000);
    ws.onopen = () => ws.send(aisSubscription(key, boxes));
    ws.onmessage = (e) => { const m = parseFrame(e.data); if (m?.error) { err = new Error(`AISStream: ${m.error}`); ws.close(); } else store.add(m); };
    ws.onerror = (e) => { err ??= new Error(`AISStream connection failed${e?.message ? `: ${e.message}` : ''}`); };
    ws.onclose = () => { clearTimeout(stop); if (err && !store.messages) reject(err); else resolve(store.messages); };
  });
}
async function ships() {
  const key = process.env.AISSTREAM_KEY;
  if (!key) return { note: 'skipped: add the free AISSTREAM_KEY secret for ships worldwide (the app uses the Finnish Baltic feed meanwhile)', count: 0 };
  const store = createAisStore();
  try { store.load(JSON.parse(readFileSync(join(OUT, 'ships.json'), 'utf8')).rows, JSON.parse(readFileSync(join(OUT, 'ships-static.json'), 'utf8')).rows); } catch { /* first run */ }
  const before = store.messages; const seconds = Number(process.env.AIS_SECONDS ?? 60);
  await listenAis(key, seconds, store);
  const heard = store.messages - before;
  if (!heard) throw new Error('AISStream sent nothing (check the AISSTREAM_KEY secret)');
  store.prune(30);
  const rows = store.rows(); const statics = store.statics(); const at = new Date().toISOString();
  const n = write('ships.json', { generatedAt: at, src: 'AISStream', fields: SHIP_FIELDS, rows });
  write('ships-static.json', { generatedAt: at, src: 'AISStream', fields: STATIC_FIELDS, rows: statics });
  return { note: `${rows.length} vessels (${heard} reports in ${seconds} s), ${(n / 1024).toFixed(0)} KB`, count: rows.length };
}

async function launches() {
  if (ageMin('launches-upcoming.json') < 55) return 'fresh enough';
  for (const which of ['upcoming', 'previous']) {
    const j = await get(`https://ll.thespacedevs.com/2.2.0/launch/${which}/?limit=25&mode=detailed`);
    write(`launches-${which}.json`, { ...j, generatedAt: new Date().toISOString() });
    await sleep(3000);
  }
  return 'upcoming + previous';
}
async function gdacs() {
  const j = await get('https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;WF;DR&alertlevel=Green;Orange;Red');
  write('gdacs.json', { ...j, generatedAt: new Date().toISOString() });
  return `${j.features?.length ?? 0} events`;
}
// ------------------------------------------------------------------ air quality (v2.15)
// The Air quality layer's ~400 places, refreshed hourly (the models update hourly). Rows: [lat, lng, ...CURRENT].
async function air() {
  if (ageMin('air.json') < 55) return 'fresh enough';
  const sites = airSites(JSON.parse(readFileSync(new URL('../site/app/data/cities.json', import.meta.url), 'utf8')).rows);
  const rows = [];
  for (let i = 0; i < sites.length; i += 100) {
    const part = sites.slice(i, i + 100);
    batchRows(await get(batchUrl(part))).forEach((v, j) => rows.push([part[j].lat, part[j].lng, ...v]));
    await sleep(400);
  }
  write('air.json', { generatedAt: new Date().toISOString(), fields: ['lat', 'lng', ...CURRENT], rows, source: 'Open-Meteo air-quality API (CAMS), CC BY 4.0' });
  return { note: `${rows.filter((r) => r[2] != null).length} places`, count: rows.length };
}

// ------------------------------------------------------------------ US weather warnings (v2.15)
// Every active NWS alert with an outline: storm-based polygons as sent, zone-based ones filled from their forecast zones
// (zone outlines cached in the run folder for a day). Coordinates are rounded to 3 decimals (about 100 m).
const round3 = (g) => { const w = (x) => (typeof x[0] === 'number' ? [Math.round(x[0] * 1e3) / 1e3, Math.round(x[1] * 1e3) / 1e3] : x.map(w)); return g ? { type: g.type, coordinates: w(g.coordinates) } : null; };
async function nws() {
  const j = await get(NWS_ACTIVE, { headers: { Accept: 'application/geo+json' } });
  const alerts = (j.features ?? []).map(slim);
  const zoneCache = (() => { try { const z = JSON.parse(readFileSync(join(OUT, 'nws-zones.json'), 'utf8')); return Date.now() - Date.parse(z.at) < 86_400_000 ? z.zones : {}; } catch { return {}; } })();
  await fillZones(alerts, async (u) => { if (zoneCache[u] !== undefined) return { geometry: zoneCache[u] }; const z = await get(u, { headers: { Accept: 'application/geo+json' }, timeout: 20_000 }); zoneCache[u] = round3(z.geometry); return { geometry: zoneCache[u] }; }, { max: 400 });
  write('nws-zones.json', { at: new Date().toISOString(), zones: zoneCache });
  const out = alerts.filter((a) => a.geometry).map((a) => ({ ...a, geometry: round3(a.geometry), zones: a.zones }));
  write('nws.json', { generatedAt: new Date().toISOString(), alerts: out, total: alerts.length });
  return { note: `${out.length} of ${alerts.length} alerts with an outline`, count: out.length };
}

// ------------------------------------------------------------------ live watch layers (v2.25, site/app/js/watchfeeds.js)
// Lightning: the 15-minute strike density as one world PNG (nowCOAST updates it every few minutes), with its time.
async function lightning() {
  if (ageMin('lightning.json') < 8) return 'fresh enough';
  const png = await get(lightningUrl(), { type: 'bytes', timeout: 60_000 });
  if (png.length < 100 || png.readUInt32BE(0) !== 0x89504e47) throw new Error('nowCOAST did not send a PNG image');
  let time = null; try { time = lightningTime(await get(LIGHTNING_CAPS, { type: 'text', timeout: 30_000 })); } catch (e) { log('lightning time:', e.message); }
  writeFileSync(join(OUT, 'lightning.png'), png);
  write('lightning.json', { generatedAt: new Date().toISOString(), time, bytes: png.length, source: 'NOAA/NWS nowCOAST, derived from Vaisala NLDN/GLD360' });
  return { note: `${(png.length / 1024).toFixed(0)} KB image${time ? ` for ${time}` : ''}`, count: 1 };
}
// Hurricane forecasts: active storms (NHC) with the forecast points, track and cone of their latest advisory.
async function nhc() {
  if (ageMin('nhc.json') < 8) return 'fresh enough';
  const status = await get(NHC_STATUS);
  const gis = (status.activeStorms ?? []).length ? await Promise.all(NHC_QUERIES.map((u) => get(u, { timeout: 30_000 }).catch((e) => { log('NHC map service:', e.message); return null; }))) : [];
  const storms = assembleStorms(status, gis);
  write('nhc.json', { generatedAt: new Date().toISOString(), storms });
  return { note: `${storms.length} active storms, ${storms.filter((s) => s.cone).length} with a cone`, count: storms.length };
}
// ArcGIS feature services send at most maxRecordCount features a page; follow exceededTransferLimit for up to five pages.
async function arcgisPages(url) {
  const features = [];
  for (let page = 0; page < 5; page++) {
    const j = await get(url(features.length), { timeout: 60_000 });
    if (!Array.isArray(j.features)) throw new Error('no features in the answer');
    features.push(...j.features);
    if (!(j.exceededTransferLimit || j.properties?.exceededTransferLimit) || !j.features.length) break;
    await sleep(800);
  }
  return { features };
}
async function perimeters() {
  if (ageMin('perimeters.json') < 25) return 'fresh enough';
  const fires = slimFires(await arcgisPages(wfigsUrl));
  const n = write('perimeters.json', { generatedAt: new Date().toISOString(), fires });
  return { note: `${fires.length} fire outlines, ${(n / 1024).toFixed(0)} KB`, count: fires.length };
}
async function airspace() {
  if (ageMin('airspace.json') < 12 * 60) return 'fresh enough';
  const zones = slimZones(await arcgisPages(suaUrl));
  if (!zones.length) throw new Error('the FAA listed no prohibited or restricted areas (the previous copy is kept)');
  const n = write('airspace.json', { generatedAt: new Date().toISOString(), zones });
  return { note: `${zones.length} prohibited and restricted areas, ${(n / 1024).toFixed(0)} KB`, count: zones.length };
}
// GPS interference: aircraft position integrity around ~30 areas from adsb.lol (ODbL), counted per 1° cell.
async function gnss() {
  if (ageMin('gnss.json') < 10) return 'fresh enough';
  const rows = []; let ok = 0; let fail = 0; let aircraft = 0;
  for (const hub of GNSS_HUBS) {
    try { const j = await get(gnssUrl(hub), { timeout: 20_000 }); ok += 1; for (const a of j.ac ?? []) { aircraft += 1; const r = gnssRow(a); if (r) rows.push(r); } } catch (e) { fail += 1; if (fail === 1) log('adsb.lol:', e.message); }
    if (fail >= 4 && ok === 0) break;
    await sleep(1100);
  }
  if (!ok) throw new Error('adsb.lol did not answer (the previous copy is kept)');
  const cells = gnssCells(rows);
  write('gnss.json', { generatedAt: new Date().toISOString(), deg: 1, fields: ['south', 'west', 'aircraft', 'bad'], cells, aircraft: rows.length, regions: ok, source: 'adsb.lol (ODbL 1.0); method after gpsjam.org and God’s Eye View' });
  return { note: `${cells.length} cells from ${rows.length} aircraft in ${ok} regions, ${cells.filter((c) => c[3] > 1 && (c[3] - 1) / c[2] >= 0.02).length} with poor GPS`, count: cells.length };
}

async function tles() {
  // CelesTrak asks that a group is downloaded at most once every two hours.
  if (ageMin('tle-meta.json') < 115) return 'fresh enough';
  const out = [];
  for (const g of ['stations', 'visual', 'weather', 'gps-ops', 'geo', 'starlink']) {
    try { const t = await get(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`, { type: 'text', timeout: 90_000 }); if (t.includes('\n1 ')) { write(`tle-${g}.txt`, t); out.push(g); } } catch (e) { log(`TLE ${g}:`, e.message); }
    await sleep(2000);
  }
  if (out.length) write('tle-meta.json', { generatedAt: new Date().toISOString(), groups: out });
  if (!out.length) throw new Error('CelesTrak answered for no group (the previous orbits are kept)');
  return out.join(', ');
}

// ------------------------------------------------------------------ news (GDELT)
// The GDELT GEO 2.0 API (places in the news) is often offline or slow and sends no CORS headers when it fails,
// so the site reads these copies. One topic is refreshed per round (each about every 25 minutes). If GEO is
// down, the newest GDELT 2.0 event export (every 15 minutes, with a location and source link for each event)
// is turned into the same shape.
const TOPICS = {
  top: '(breaking OR "this morning" OR announced OR officials)',
  disaster: '(earthquake OR flood OR wildfire OR hurricane OR typhoon OR cyclone OR tornado OR landslide OR eruption)',
  conflict: '(airstrike OR missile OR shelling OR ceasefire OR troops OR militants)',
  protest: '(protest OR protesters OR demonstration OR strike OR rally)',
  science: '(NASA OR launch OR satellite OR telescope OR scientists OR discovery)',
  climate: '(heatwave OR drought OR emissions OR "power grid" OR blackout OR pipeline)',
};
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const titleFromUrl = (u) => {
  try {
    const seg = new URL(u).pathname.split('/').filter(Boolean).reverse().find((x) => /[a-z]{3,}-[a-z]{3,}/i.test(x)) ?? '';
    const t = decodeURIComponent(seg).replace(/\.(s?html?|php|aspx?)$/i, '').replace(/[-_]+/g, ' ').replace(/\b\d{5,}\b/g, '').trim();
    return t ? t[0].toUpperCase() + t.slice(1) : new URL(u).hostname;
  } catch { return u; }
};
const TOPIC_WORDS = {
  disaster: /earthquake|quake|flood|wildfire|bushfire|hurricane|typhoon|cyclone|tornado|landslide|volcan|eruption|storm|tsunami|disaster/i,
  science: /nasa|space|launch|satellite|telescope|scien|research|discover|rocket|astronom|esa-|spacex/i,
  climate: /climate|heatwave|heat-wave|drought|emission|power-grid|blackout|outage|pipeline|energy|carbon|renewable/i,
};
let eventsCache = null;
async function fromEvents(topic) {
  if (!eventsCache) {
    const last = await get('http://data.gdeltproject.org/gdeltv2/lastupdate.txt', { type: 'text' });
    const zipUrl = last.split('\n').map((l) => l.trim().split(' ').pop()).find((u) => /export\.CSV\.zip$/i.test(u));
    if (!zipUrl) throw new Error('no export file listed');
    const r = await fetch(zipUrl, { headers: UA, signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`export HTTP ${r.status}`);
    const zp = join(OUT, '.events.zip'); writeFileSync(zp, Buffer.from(await r.arrayBuffer()));
    const csv = execFileSync('unzip', ['-p', zp], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
    execFileSync('rm', ['-f', zp]);
    eventsCache = csv.split('\n').map((l) => l.split('\t')).filter((c) => c.length > 60);
  }
  // CAMEO root codes: 14 protest; 15 force posture, 18 assault, 19 fight, 20 mass violence → conflict.
  // Other topics are matched on words in the article address (most news sites put the headline there).
  const want = topic === 'protest' ? ['14'] : topic === 'conflict' ? ['15', '18', '19', '20'] : null;
  const words = TOPIC_WORDS[topic] ?? null;
  const places = new Map();
  for (const c of eventsCache) {
    if (want && !want.includes(c[28])) continue;
    if (words && !words.test(c[60] ?? '')) continue;
    const name = c[52]; const lat = Number(c[56]); const lng = Number(c[57]); const url = c[60];
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || !/^https?:/.test(url ?? '')) continue;
    const p = places.get(name) ?? { name, lat, lng, count: 0, urls: new Set() };
    p.count += Number(c[33]) || 1; p.urls.add(url); places.set(name, p);
  }
  const features = [...places.values()].sort((a, b) => b.count - a.count).slice(0, 250).map((p) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: { name: p.name, count: p.count, html: [...p.urls].slice(0, 8).map((u) => `<a href="${escHtml(u)}" title="${escHtml(titleFromUrl(u))}">${escHtml(titleFromUrl(u))}</a>`).join('<br>') },
  }));
  return { type: 'FeatureCollection', features, via: 'GDELT 2.0 event export' };
}
async function news() {
  const stale = Object.keys(TOPICS).map((t) => [t, ageMin(`news-${t}.json`)]).filter(([, age]) => age >= 20).sort((a, b) => b[1] - a[1]);
  if (!stale.length) return 'fresh enough';
  const done = []; let geoDown = false;
  for (const [topic] of stale.slice(0, 3)) { // at most three topics a round keeps GDELT happy
    let j = null; let via = 'GDELT GEO 2.0 API';
    try {
      if (geoDown) throw new Error('skipped (down this round)');
      const url = `https://api.gdeltproject.org/api/v2/geo/geo?query=${encodeURIComponent(`${TOPICS[topic]} sourcelang:english`)}&mode=PointData&format=GeoJSON&timespan=24H&maxpoints=250`;
      j = await get(url, { timeout: 30_000 });
      if (!j.features?.length) throw new Error('empty');
    } catch (e) {
      log('GDELT GEO', topic, e.message, '→ event export'); geoDown = true;
      try { j = await fromEvents(topic); via = j.via; } catch (e2) { log('GDELT events:', e2.message); continue; }
    }
    write(`news-${topic}.json`, { ...j, generatedAt: new Date().toISOString(), via });
    done.push(`${topic} ${j.features.length}`);
    await sleep(1500);
  }
  if (!done.length) throw new Error('GDELT unreachable');
  return `${done.join(', ')} places via ${geoDown ? 'event export' : 'GEO API'}`;
}

// ------------------------------------------------------------------ v2.85 the Outlook: published forecasts
// Prediction markets (Polymarket, Manifold), the Metaculus community, the VIEWS conflict model (monthly), the IMF
// World Economic Outlook (daily is plenty), Wikidata's coming elections, NOAA SWPC space weather; each source on its
// own, so one that fails leaves the others. Hourly. METACULUS_TOKEN (optional) is sent if Metaculus asks for one.
async function outlook() {
  if (ageMin('outlook.json') < 55) return 'fresh enough';
  // the country names and centres; live.yml checks out only tools and site/app/js, so they come from main on GitHub then
  const factsFile = new URL('../site/app/data/country-facts.json', import.meta.url);
  const facts = existsSync(factsFile) ? JSON.parse(readFileSync(factsFile, 'utf8')) : await get(`https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY ?? 'Normansrule/global-intelligence-atlas'}/main/site/app/data/country-facts.json`);
  const index = placeIndex(facts.rows);
  let prev = {}; try { prev = JSON.parse(readFileSync(join(OUT, 'outlook.json'), 'utf8')); } catch { /* first run */ }
  const now = Date.now(); const sources = {}; const parts = {};
  const keep = (id, hours) => prev.sources?.[id]?.ok && prev.parts?.[id] && (now - Date.parse(prev.sources[id].at)) / 3600000 < hours;
  async function run(id, hours, fn) {
    if (keep(id, hours)) { parts[id] = prev.parts[id]; sources[id] = prev.sources[id]; return; }
    try { const items = await fn(); parts[id] = items; sources[id] = { ok: true, at: new Date().toISOString(), n: items.length }; }
    catch (e) { log('outlook', id, e.message); parts[id] = prev.parts?.[id] ?? []; sources[id] = { ...(prev.sources?.[id] ?? {}), ok: false, note: e.message, failedAt: new Date().toISOString() }; }
    await sleep(800);
  }
  await run('polymarket', 1, async () => { const all = []; for (const t of POLY_TAGS) { all.push(...parsePolymarket(await get(polymarketUrl(t)), index)); await sleep(500); } return all; });
  await run('manifold', 1, async () => { const all = []; for (const t of MANIFOLD_TOPICS) { all.push(...parseManifold(await get(manifoldUrl(t)), index)); await sleep(500); } return all; });
  await run('metaculus', 3, async () => parseMetaculus(await get(metaculusUrl(), { headers: process.env.METACULUS_TOKEN ? { Authorization: `Token ${process.env.METACULUS_TOKEN}` } : {} }), index));
  await run('views', 24, async () => { const link = viewsCsvLink(await get('https://viewsforecasting.org/data/', { type: 'text' })); if (!link) throw new Error('no country-month file linked on the VIEWS data page'); const v = parseViews(await get(link, { type: 'text', timeout: 120_000 }), index); if (!v.items.length) throw new Error('VIEWS file had no rows this parser knows'); return v.items.slice(0, 60); });
  await run('imf', 24, async () => { const y = new Date().getUTCFullYear() + (new Date().getUTCMonth() >= 9 ? 1 : 0); const [g, i] = await Promise.all(Object.keys(IMF_INDICATORS).map((k) => get(imfUrl(k, [y])))); return parseImf(g, i, y, index); });
  await run('elections', 24, async () => parseElections(await get(wikidataUrl(electionsQuery(now)), { headers: { Accept: 'application/sparql-results+json' }, timeout: 90_000 }), index));
  await run('swpc', 1, async () => [...parseScales(await get(SWPC_SCALES), now), ...parseGeomag(await get(SWPC_GEOMAG, { type: 'text' }), now)]);
  const total = Object.values(parts).reduce((s, a) => s + a.length, 0);
  if (!total) throw new Error('no source answered');
  write('outlook.json', { generatedAt: new Date().toISOString(), sources, parts });
  return { note: `${total} forecasts (${Object.entries(sources).map(([k, v]) => `${k} ${v.ok ? v.n : 'failed'}`).join(', ')})`, count: total };
}

// v2.87 car parks: every open car-park count (ParkAPI, MobiData BW round its main towns, Hong Kong, Ghent, Strasbourg)
// every 20 minutes into parking.json, and the usual fill of each car park for each hour of the week into
// parking-usual.json (site/app/js/parkingmath.js has the rules). Each source on its own, so one that fails leaves the rest.
async function parking() {
  if (ageMin('parking.json') < 19) return 'fresh enough';
  const rows = []; const sources = {};
  const run = async (id, fn) => { try { const r = await fn(); rows.push(...r); sources[id] = `${r.length}`; } catch (e) { sources[id] = `failed: ${e.message}`; log('parking', id, e.message); } };
  for (const c of PK.PARKENDD_CITIES) await run(`parkendd:${c}`, async () => PK.fromParkenDD(await get(PK.PARKENDD(c), { timeout: 30_000 }), c));
  await run('hk', async () => { const [i, v] = await Promise.all([get(PK.HK_INFO), get(PK.HK_VACANCY)]); return PK.fromHongKong(i, v); });
  await run('gent', async () => PK.fromGent(await get(PK.GENT)));
  await run('strasbourg', async () => PK.fromStrasbourg(await get(PK.STRASBOURG)));
  for (const [t, lat, lng] of PK.MOBIDATA_TOWNS) { await run(`mobidata:${t}`, async () => PK.fromMobiData(await get(PK.MOBIDATA(lat, lng, 15000), { timeout: 30_000 }))); await sleep(300); }
  const now = Date.now(); const merged = PK.mergeRows(rows, now);
  if (!merged.length) throw new Error('no car-park feed answered');
  let usual = null; try { usual = JSON.parse(readFileSync(join(OUT, 'parking-usual.json'), 'utf8')); } catch { /* first run */ }
  usual = PK.learn(usual, merged, now);
  write('parking.json', { generatedAt: new Date(now).toISOString(), fields: PK.ROW_FIELDS, sources, rows: PK.pack(merged) });
  write('parking-usual.json', usual);
  const live = merged.filter((r) => PK.liveness(r, now) === 'live').length;
  return { note: `${merged.length} car parks, ${live} counted live, usual level learned for ${Object.keys(usual.lots).length}`, count: merged.length };
}

// v2.89 US airport delays: the FAA's National Airspace System status (XML, no CORS headers) as faa-delays.json, every
// round (it changes by the minute when storms move through).
async function faaDelays() {
  if (ageMin('faa-delays.json') < 3) return 'fresh enough';
  const x = await get(FAA_URL, { type: 'text', timeout: 30_000, headers: { Accept: 'application/xml' } });
  if (!/AIRPORT_STATUS_INFORMATION/.test(x)) throw new Error('the FAA answered without its status document');
  const { updated, items } = parseFaa(x);
  write('faa-delays.json', { generatedAt: new Date().toISOString(), src: 'FAA National Airspace System status', updated, items });
  return { note: `${items.length} programs at ${new Set(items.map((p) => p.arpt)).size} airports (FAA ${updated || 'time not given'})`, count: items.length };
}

// v2.90 river levels and flood gauges: every gauge of the National Weather Service's National Water Prediction Service,
// asked for in boxes (the whole list in one request times out), four at a time, every 15 minutes into river-gauges.json.
// A box that fails is asked once more; if one still fails, its gauges are kept from the last file rather than dropped.
async function riverGauges() {
  if (ageMin('river-gauges.json') < 14) return 'fresh enough';
  const seen = new Map(); const failed = [];
  const one = async (b) => { for (let i = 0; i < 2; i++) { try { const j = await get(boxUrl(b), { timeout: 90_000 }); for (const g of j.gauges ?? []) seen.set(g.lid, g); return; } catch (e) { if (i) failed.push(b); else await sleep(2000); } } };
  for (let i = 0; i < BOXES.length; i += 4) await Promise.all(BOXES.slice(i, i + 4).map(one));
  const rows = [...seen.values()].map(packGauge).filter(Boolean);
  if (failed.length) {
    try { const old = JSON.parse(readFileSync(join(OUT, 'river-gauges.json'), 'utf8')); const have = new Set(rows.map((r) => r[0])); const inBox = (r) => failed.some((b) => r[4] >= b[0] && r[4] <= b[2] && r[3] >= b[1] && r[3] <= b[3]); for (const r of old.rows ?? []) if (!have.has(r[0]) && inBox(r)) rows.push(r); } catch { /* first run */ }
  }
  if (rows.length < 1000) throw new Error(`only ${rows.length} gauges answered`);
  write('river-gauges.json', { generatedAt: new Date().toISOString(), src: 'NOAA National Water Prediction Service', fields: GAUGE_FIELDS, rows });
  const flood = rows.filter((r) => ['minor', 'moderate', 'major'].includes(r[5])).length;
  return { note: `${rows.length} gauges, ${flood} in flood now${failed.length ? `, ${failed.length} boxes kept from the last run` : ''}`, count: rows.length };
}

// status.json feeds the app's Data health panel. A feed that is "fresh enough" keeps the time and count of its
// last real refresh from the previous status file.
const prevStatus = (() => { try { return JSON.parse(readFileSync(join(OUT, 'status.json'), 'utf8')).feeds ?? {}; } catch { return {}; } })();
const only = process.env.LIVE_ONLY?.split(','); // e.g. LIVE_ONLY=ships for a quick local test
for (const [name, fn] of [['flights', flights], ['gdacs', gdacs], ['launches', launches], ['tle', tles], ['news', news], ['fires', fires], ['spread', fireSpread], ['neo', neos], ['exoplanets', exoplanets], ['ships', ships], ['air', air], ['nws', nws], ['lightning', lightning], ['nhc', nhc], ['perimeters', perimeters], ['airspace', airspace], ['gnss', gnss], ['outlook', outlook] /* v2.85 */, ['parking', parking] /* v2.87 */, ['faa', faaDelays] /* v2.89 */, ['rivers', riverGauges] /* v2.90 */]) {
  if (only && !only.includes(name)) { if (prevStatus[name]) status.feeds[name] = prevStatus[name]; continue; }
  const t0 = Date.now();
  try {
    const r = await fn(); const fresh = r !== 'fresh enough'; const note = typeof r === 'object' ? r.note : r;
    status.feeds[name] = fresh ? { ok: true, note, at: new Date().toISOString(), count: r.count ?? null, ms: Date.now() - t0 } : { ...prevStatus[name], ok: prevStatus[name]?.ok ?? true, note: prevStatus[name]?.note ?? note };
    log(name, '→', note);
  } catch (e) { status.feeds[name] = { ...prevStatus[name], ok: false, note: e.message, failedAt: new Date().toISOString() }; log(name, 'FAILED:', e.message); }
}
write('status.json', status);
write('README.md', `# Global Intelligence Atlas live-data\n\nMachine-written snapshots for https://normansrule.github.io/global-intelligence-atlas/app/ — rebuilt every ~4 minutes by \`.github/workflows/live.yml\` on the main branch. Nothing here is edited by hand; each run replaces the whole branch.\n\nLast run: ${status.generatedAt}\n\n${Object.entries(status.feeds).map(([k, v]) => `- **${k}**: ${v.ok ? 'ok' : 'failed'} — ${v.note}`).join('\n')}\n\nData: OpenSky Network / airplanes.live / adsb.lol (flights), NASA FIRMS (fire hotspots), AISStream (ships), The Space Devs (launches), GDACS (disaster alerts), CelesTrak (orbits), The GDELT Project (news), Open-Meteo / CAMS (air quality), US National Weather Service (weather warnings), NOAA nowCOAST (lightning density), NHC (hurricane forecasts), NIFC WFIGS (fire perimeters), FAA (special use airspace), adsb.lol (GPS integrity), Polymarket, Manifold, Metaculus, VIEWS, IMF, Wikidata and NOAA SWPC (the Outlook's forecasts, v2.85), ParkAPI, MobiData BW, Hong Kong Transport Department, Stad Gent and Eurométropole de Strasbourg (car parks, v2.87), FAA (airport delays, v2.89), NOAA National Water Prediction Service and USGS (river gauges, v2.90). See docs/REFERENCES.md on main for licences.\n`);
if (!only && !status.feeds.flights?.ok && !existsSync(join(OUT, 'flights.json'))) process.exitCode = 1;
