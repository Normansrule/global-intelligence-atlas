// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.92: check every source with the atlas's own readers.
// Each check asks one live service for a small answer and runs it through the same reader the atlas uses (the code
// that draws the layer or fills the card), so a check passes only when the atlas would really show something: a
// service that answers but changed its format fails here. The same list runs in two places:
//   • in the browser, from Tools → Data health → "Check every source now", for the services a browser can read
//     directly (where: 'browser'); the others show the live-data job's last result instead;
//   • on GitHub Actions, in tools/probe-sources.mjs (weekly, and once after each publish), for every check.
// Nothing here needs a browser: no window, no document, no drawing code.
import { URLS as SWPC, readScales, readXray, readKp, readWind } from './spaceweathermath.js';
import { FAA_URL, parseFaa } from './faamath.js';
import { placeIndex, polymarketUrl, parsePolymarket, manifoldUrl, parseManifold, metaculusUrl, parseMetaculus, viewsCsvLink, parseViews, IMF_INDICATORS, imfUrl, parseImf, electionsQuery, wikidataUrl, parseElections, SWPC_GEOMAG, parseGeomag } from './outlook.js';
import { TRANSIT, parseMbta, parseUmo, mbtaLineUrl, parseMbtaLines, umoLineUrl, parseUmoLine, BIKES, bikeUrls, joinGbfs } from './gev.js';
import { cadUrl, parseCad } from './neo.js';
import { EXO_FIELDS } from './exoplanets.js';
import { nasaSearchUrl, parseNasa } from './nasamedia.js';
import { parsePanoramax, parseCommons } from './svmath.js';
import { dvfUrl, fromDVF, postcodesUrl, ppdQuery, ppdUrl, fromPPD } from './homesmath.js';
import * as PK from './parkingmath.js';

const enc = encodeURIComponent;
const box = (lat, lng, d) => [lng - d, lat - d, lng + d, lat + d].map((v) => v.toFixed(5)).join(',');
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);

/**
 * Every check: id (a key in sources.js), what it feeds (shown with the result), where it can run ('browser' when the
 * atlas reads it from the viewer's browser, 'server' when only the live-data job can), the minimum count that means
 * "working", and run(get, ctx) → { n, note }. get(url, { type, headers }) fetches and parses (json or text);
 * ctx.index() gives the Outlook's country matcher; ctx.metaculusToken is the optional Metaculus token (server only). A run that throws, or counts fewer than min, fails.
 */
export const CHECKS = [
  // ---------------------------------------------------------------- v2.88 Space weather now (NOAA SWPC)
  { id: 'swpc', key: 'swpc-scales', feature: 'Space weather: NOAA scales today and the next three days (v2.88)', where: 'browser', min: 3,
    run: async (get) => { const s = readScales(await get(SWPC.scales)); if (!s?.now) throw new Error('no "today" in the scales'); return { n: 1 + s.days.length, note: `today R${s.now.R} S${s.now.S} G${s.now.G}, ${s.days.length} days ahead` }; } },
  { id: 'swpc', key: 'swpc-xray', feature: 'Space weather: the Sun’s X-rays, solar flares (v2.88)', where: 'browser', min: 60,
    run: async (get) => { const x = readXray(await get(SWPC.xray)); return { n: x.rows.length, note: x.last ? `${x.rows.length} readings, the last ${Math.round((Date.now() - x.last.t) / 60000)} min old` : 'no 0.1–0.8 nm readings' }; } },
  { id: 'swpc', key: 'swpc-kp', feature: 'Space weather: planetary K-index (v2.88)', where: 'browser', min: 4,
    run: async (get) => { const k = readKp(await get(SWPC.kp)); return { n: k.rows.length, note: k.last ? `${k.rows.length} readings, Kp now ${k.last.kp.toFixed(2)}` : 'no readings' }; } },
  { id: 'swpc', key: 'swpc-wind', feature: 'Space weather: solar wind and its magnetic field at L1 (v2.88)', where: 'browser', min: 30,
    run: async (get) => { const [w, m] = await Promise.all([get(SWPC.wind), get(SWPC.mag)]); const r = readWind(w, m); return { n: Math.min(r.w.length, r.m.length), note: `${r.w.length} speed and ${r.m.length} field readings${r.last ? `, ${Math.round(r.last.v)} km/s now` : ''}` }; } },
  { id: 'swpc', key: 'swpc-geomag', feature: 'Outlook: NOAA’s three-day geomagnetic forecast (v2.85)', where: 'browser', min: 0,
    run: async (get) => { const t = await get(SWPC_GEOMAG, { type: 'text' }); if (!/Kp index/i.test(t)) throw new Error('not the three-day forecast text'); const its = parseGeomag(t); return { n: its.length, note: its.length ? `${its.length} storm days forecast` : 'read; no storm days forecast' }; } },
  // ---------------------------------------------------------------- v2.89 US airport delays (FAA)
  { id: 'faanas', feature: 'US airport delays (v2.89)', where: 'server', min: 0,
    run: async (get) => { const x = await get(FAA_URL, { type: 'text', headers: { Accept: 'application/xml' } }); if (!/AIRPORT_STATUS_INFORMATION/.test(x)) throw new Error('the answer is not the FAA status document'); const { updated, items } = parseFaa(x); return { n: items.length, note: `${items.length} programs at ${new Set(items.map((p) => p.arpt)).size} airports (FAA time ${updated || 'not given'})` }; } },
  // ---------------------------------------------------------------- v2.85 Outlook (the forecasts the live-data job collects)
  { id: 'polymarket', feature: 'Outlook: prediction market odds (v2.85)', where: 'server', min: 1,
    run: async (get, ctx) => { const its = parsePolymarket(await get(polymarketUrl('geopolitics')), await ctx.index()); return { n: its.length, note: `${its.length} questions from the geopolitics list` }; } },
  { id: 'manifold', feature: 'Outlook: forecast community odds (v2.85)', where: 'server', min: 1,
    run: async (get, ctx) => { const its = parseManifold(await get(manifoldUrl('geopolitics')), await ctx.index()); return { n: its.length, note: `${its.length} questions on geopolitics` }; } },
  { id: 'metaculus', feature: 'Outlook: forecaster community odds (v2.85)', where: 'server', min: 1, softIf: /HTTP 40[13]/,
    soft: 'Metaculus asks for a free token: add it as the METACULUS_TOKEN secret to include its questions',
    run: async (get, ctx) => { const its = parseMetaculus(await get(metaculusUrl(), { headers: ctx.metaculusToken ? { Authorization: `Token ${ctx.metaculusToken}` } : {} }), await ctx.index()); return { n: its.length, note: `${its.length} open questions` }; } },
  { id: 'viewsfc', feature: 'Outlook: conflict deaths forecast by country (v2.85)', where: 'server', min: 1,
    run: async (get, ctx) => { const link = viewsCsvLink(await get('https://viewsforecasting.org/data/', { type: 'text' })); if (!link) throw new Error('no country-month file linked on the VIEWS data page'); const v = parseViews(await get(link, { type: 'text' }), await ctx.index()); return { n: v.items.length, note: `${v.items.length} country forecasts` }; } },
  { id: 'imfweo', feature: 'Outlook: growth and inflation forecasts (v2.85)', where: 'server', min: 10,
    run: async (get, ctx) => { const y = new Date().getUTCFullYear() + (new Date().getUTCMonth() >= 9 ? 1 : 0); const [g, i] = await Promise.all(Object.keys(IMF_INDICATORS).map((k) => get(imfUrl(k, [y])))); const its = parseImf(g, i, y, await ctx.index()); return { n: its.length, note: `${its.length} forecasts for ${y}` }; } },
  { id: 'wikidata', key: 'elections', feature: 'Outlook: elections in the next months (v2.85)', where: 'server', min: 1,
    run: async (get, ctx) => { const its = parseElections(await get(wikidataUrl(electionsQuery()), { headers: { Accept: 'application/sparql-results+json' } }), await ctx.index()); return { n: its.length, note: `${its.length} elections` }; } },
  // ---------------------------------------------------------------- v2.41 / v2.65 transit and bikes
  { id: 'mbta', feature: 'Live transit, Boston: vehicles (v2.41)', where: 'browser', min: 1,
    run: async (get) => { const v = parseMbta(await get(TRANSIT.mbta.url)); return { n: v.length, note: `${v.length} vehicles reporting` }; } },
  { id: 'mbta', key: 'mbta-lines', feature: 'Live transit, Boston: a line’s route and stops (v2.65)', where: 'browser', min: 1,
    run: async (get) => { const l = parseMbtaLines(await get(mbtaLineUrl('Red'))); return { n: l.length, note: `${l.length} line${l.length === 1 ? '' : 's'}, ${l[0]?.paths?.length ?? 0} paths on the Red Line` }; } },
  { id: 'umoiq', feature: 'Live transit, Toronto: vehicles (v2.41)', where: 'browser', min: 1,
    run: async (get) => { const v = parseUmo(await get(TRANSIT.ttc.url)); return { n: v.length, note: `${v.length} vehicles reporting` }; } },
  { id: 'umoiq', key: 'umo-line', feature: 'Live transit, Toronto: a line’s route and stops (v2.65)', where: 'browser', min: 1,
    run: async (get) => { const l = parseUmoLine(await get(umoLineUrl('ttc', '501'))); return { n: l?.paths?.length ?? 0, note: l ? `the 501 streetcar: ${l.paths.length} path pieces, ${l.stops.length} stops` : 'no route in the answer' }; } },
  { id: 'gbfs', feature: 'Bike-share stations (v2.41)', where: 'browser', min: 50,
    run: async (get) => { const u = bikeUrls('nyc'); const [i, s] = await Promise.all([get(u.info), get(u.status)]); const r = joinGbfs(i, s); return { n: r.length, note: `${r.length} stations in ${BIKES.nyc.label}` }; } },
  // ---------------------------------------------------------------- v2.67 NASA trackers, v2.64 NASA's machines
  { id: 'jplcad', feature: 'Asteroid tracker: close approaches (v2.67)', where: 'server', min: 1,
    run: async (get) => { const r = parseCad(await get(cadUrl())); return { n: r.length, note: `${r.length} close approaches in the window` }; } },
  { id: 'exoarchive', feature: 'Exoplanet hunter: the planet table (v2.67)', where: 'server', min: 5,
    run: async (get) => {
      const j = await get(`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${enc(`select top 5 ${EXO_FIELDS.join(',')} from pscomppars`)}&format=json`);
      const rows = Array.isArray(j) ? j : []; const missing = EXO_FIELDS.filter((f) => rows[0] && !(f in rows[0]));
      if (missing.length) throw new Error(`columns missing: ${missing.join(', ')}`);
      return { n: rows.length, note: `${rows.length} rows with all ${EXO_FIELDS.length} columns` };
    } },
  { id: 'nasaimages', feature: 'NASA’s machines: photos they took (v2.64)', where: 'browser', min: 1,
    run: async (get) => { const p = parseNasa(await get(nasaSearchUrl('Curiosity rover Mars', 8))); return { n: p.length, note: `${p.length} photos for “Curiosity rover Mars”` }; } },
  // ---------------------------------------------------------------- v2.72 drop in: street view and photo view
  { id: 'panoramax', feature: 'Drop in: street-level pictures (v2.72)', where: 'browser', min: 1,
    run: async (get) => { const p = parsePanoramax(await get(`https://api.panoramax.xyz/api/search?bbox=${box(48.8584, 2.2945, 0.01)}&limit=20`)); return { n: p.length, note: `${p.length} pictures by the Eiffel Tower` }; } },
  { id: 'commons', feature: 'Drop in: everyone’s photos of a spot (v2.72)', where: 'browser', min: 1,
    run: async (get) => { const p = parseCommons(await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=48.85840%7C2.29450&ggsradius=300&ggslimit=20&ggsnamespace=6&prop=imageinfo%7Ccoordinates&iiprop=url%7Cextmetadata%7Csize%7Cmime&iiurlwidth=640&coprop=type%7Cname&coprimary=all`)); return { n: p.length, note: `${p.length} photos within 300 m of the Eiffel Tower` }; } },
  // ---------------------------------------------------------------- v2.73 homes sold
  { id: 'dvf', feature: 'Homes sold, France (v2.73)', where: 'browser', min: 1,
    run: async (get) => { const r = fromDVF(await get(dvfUrl(48.8566, 2.3522, 0.6, new Date().getUTCFullYear() - 3))); return { n: r.length, note: `${r.length} home sales in central Paris since ${new Date().getUTCFullYear() - 3}` }; } },
  { id: 'landregistry', feature: 'Homes sold, England and Wales (v2.73)', where: 'browser', min: 1,
    run: async (get) => {
      const pc = await get(postcodesUrl(51.4975, -0.1357, 800)); const at = new Map((pc?.result ?? []).map((p) => [p.postcode, [p.latitude, p.longitude]]));
      if (!at.size) throw new Error('postcodes.io gave no postcodes');
      const r = fromPPD(await get(ppdUrl(ppdQuery([...at.keys()].slice(0, 40), isoDay(Date.now() - 3 * 365 * 86400e3)))), at);
      return { n: r.length, note: `${r.length} sales in ${Math.min(40, at.size)} Westminster postcodes (postcodes.io and HM Land Registry)` };
    } },
  // ---------------------------------------------------------------- v2.87 car parks
  { id: 'parkendd', feature: 'Car parks, how full: Germany and Switzerland (v2.87)', where: 'browser', min: 3,
    run: async (get) => { const r = PK.fromParkenDD(await get(PK.PARKENDD('Dresden')), 'Dresden'); return { n: r.length, note: `${r.length} car parks in Dresden, ${r.filter((x) => x.free != null).length} counting` }; } },
  { id: 'hkparking', feature: 'Car parks, how full: Hong Kong (v2.87)', where: 'browser', min: 20,
    run: async (get) => { const [i, v] = await Promise.all([get(PK.HK_INFO), get(PK.HK_VACANCY)]); const r = PK.fromHongKong(i, v); return { n: r.length, note: `${r.length} car parks` }; } },
  { id: 'gentparking', feature: 'Car parks, how full: Ghent (v2.87)', where: 'browser', min: 3,
    run: async (get) => { const r = PK.fromGent(await get(PK.GENT)); return { n: r.length, note: `${r.length} car parks` }; } },
  { id: 'sxbparking', feature: 'Car parks, how full: Strasbourg (v2.87)', where: 'browser', min: 3,
    run: async (get) => { const r = PK.fromStrasbourg(await get(PK.STRASBOURG)); return { n: r.length, note: `${r.length} car parks` }; } },
  { id: 'mobidata', feature: 'Car parks, how full: Baden-Württemberg (v2.87)', where: 'browser', min: 3,
    run: async (get) => { const [, lat, lng] = PK.MOBIDATA_TOWNS[0]; const r = PK.fromMobiData(await get(PK.MOBIDATA(lat, lng, 5000))); return { n: r.length, note: `${r.length} car parks counting near ${PK.MOBIDATA_TOWNS[0][0]}` }; } },
  // ---------------------------------------------------------------- everyday sources the cards lean on
  { id: 'usgs', feature: 'Earthquakes (v1)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'); return { n: j?.features?.length ?? 0, note: `${j?.features?.length ?? 0} quakes of magnitude 2.5 or more in a day` }; } },
  { id: 'eonet', feature: 'Storms, volcanoes and wildfires (v2.10)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=10&limit=80'); return { n: j?.events?.length ?? 0, note: `${j?.events?.length ?? 0} open events` }; } },
  { id: 'openmeteo', key: 'marine', feature: 'Sea state on ship and ocean cards (v2.82)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://marine-api.open-meteo.com/v1/marine?latitude=50&longitude=-20&current=wave_height,ocean_current_velocity'); const ok = j?.current?.wave_height != null; return { n: ok ? 1 : 0, note: ok ? `waves ${j.current.wave_height} m in the North Atlantic` : 'no wave height' }; } },
  { id: 'inaturalist', feature: 'Wildlife: sighting counts (v2.14)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://api.inaturalist.org/v1/observations/species_counts?taxon_id=47136&lat=61.2&lng=-149.9&radius=50&per_page=1'); return { n: j?.total_results ?? 0, note: `${j?.total_results ?? 0} species of moth seen near Anchorage` }; } },
  { id: 'gbif', feature: 'Wildlife: species names and records (v2.14)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://api.gbif.org/v1/species/match?name=Alces%20alces&kingdom=Animalia'); return { n: j?.usageKey ? 1 : 0, note: j?.usageKey ? `moose is GBIF species ${j.usageKey}` : 'no match for the moose' }; } },
  { id: 'restcountries', feature: 'Country cards (v2.7)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://restcountries.com/v3.1/alpha/NO?fields=name,capital,population'); return { n: j?.name ? 1 : 0, note: j?.name ? `${j.name.common}: capital ${j.capital?.[0] ?? '—'}` : 'no country' }; } },
  { id: 'worldbank', feature: 'Country cards: economy figures (v2.7)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://api.worldbank.org/v2/country/NO/indicator/NY.GDP.MKTP.CD?format=json&mrnev=1'); const v = j?.[1]?.[0]?.value; return { n: v ? 1 : 0, note: v ? `Norway GDP ${j[1][0].date}` : 'no value' }; } },
  { id: 'wikipedia', feature: 'Summaries on cards', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://en.wikipedia.org/api/rest_v1/page/summary/Moon'); return { n: j?.extract ? 1 : 0, note: j?.title ? `“${j.title}” summary` : 'no summary' }; } },
  { id: 'adsbdb', feature: 'Plane cards: owner, route and photo (v2.5)', where: 'browser', min: 1,
    run: async (get) => { const j = await get('https://api.adsbdb.com/v0/callsign/BAW1'); const r = j?.response?.flightroute; return { n: r ? 1 : 0, note: r ? `BAW1 flies ${r.origin?.iata_code ?? '?'} to ${r.destination?.iata_code ?? '?'}` : 'no route for BAW1' }; } },
];

/** Plain fetch for the checks: one answer, parsed, with a time limit. Works in browsers and Node 18+. */
export function plainGet({ timeout = 45_000, headers = {} } = {}) {
  return async (url, o = {}) => {
    const r = await fetch(url, { headers: { ...(o.type === 'text' ? {} : { Accept: 'application/json' }), ...headers, ...(o.headers ?? {}) }, signal: AbortSignal.timeout(o.timeout ?? timeout) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const body = await r.text();
    if (o.type === 'text') return body;
    try { return JSON.parse(body); } catch { throw new Error('the answer is not JSON'); }
  };
}

/** Runs one check: { key, id, feature, where, ok, n, note, ms }. A check that is slower than its limit fails. */
export async function runCheck(c, get, ctx) {
  const t0 = Date.now();
  try {
    const { n, note } = await c.run(typeof get.for === 'function' ? get.for(c) : get, ctx); // get.for(check): a fetcher per source (the app's routes)
    const ok = Number.isFinite(n) && n >= c.min;
    return { key: c.key ?? c.id, id: c.id, feature: c.feature, where: c.where, ok, n, note: ok ? note : `${note} (expected at least ${c.min})`, ms: Date.now() - t0 };
  } catch (e) {
    const note = e?.name === 'TimeoutError' ? 'timed out' : String(e?.message ?? e);
    const soft = !!(c.softIf && c.softIf.test(note));
    return { key: c.key ?? c.id, id: c.id, feature: c.feature, where: c.where, ok: false, soft, n: 0, note: soft ? `${note}: ${c.soft}` : note, ms: Date.now() - t0 };
  }
}

/** Runs checks a few at a time (so no one service gets many requests at once); onEach(result) after each. */
export async function runChecks(list, get, ctx, { parallel = 4, onEach = () => {} } = {}) {
  const out = []; let i = 0;
  const worker = async () => { while (i < list.length) { const c = list[i++]; const r = await runCheck(c, get, ctx); out.push(r); onEach(r); } };
  await Promise.all(Array.from({ length: Math.min(parallel, list.length) }, worker));
  return list.map((c) => out.find((r) => r.key === (c.key ?? c.id)));
}

/** The Outlook's country matcher, built once from the country facts rows ({ AF: { n, ll, … } }). */
export function indexFrom(loadFacts) {
  let p = null;
  return () => (p ??= Promise.resolve(loadFacts()).then((f) => placeIndex(f?.rows ?? f)));
}

/** Markdown table of results (for the workflow's summary and the GitHub issue). */
export function markdown(results) {
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  return ['| | Source | Feeds | Result | Time |', '|---|---|---|---|---|',
    ...results.map((r) => `| ${r.ok ? '✅' : r.soft ? '⚪' : '❌'} | ${esc(r.key)} | ${esc(r.feature)} | ${esc(r.note)} | ${(r.ms / 1000).toFixed(1)} s |`)].join('\n');
}
