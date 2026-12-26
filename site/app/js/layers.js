// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — the layer catalogue.
// Infrastructure + geopolitics layers started with the curated datasets from World Monitor
// (github.com/koala73/worldmonitor, © Elie Habib, AGPL-3.0-only); since v2.9 most infrastructure layers can draw
// independently sourced open data instead (opendata.js). Live layers read
// public, CORS-enabled feeds directly from the browser, so the site needs no server.

import { getFeed, getLocal } from './feeds.js';
import { infraData } from './opendata.js';
import { terminator, subsolarPoint, smallCircle, fmtLat, fmtLng } from './astro.js';
import { quakeHead, quakeFill, quakeChannels } from './quakedetail.js';
import { countryOverlay } from './countrydetail.js';
import { portHtml, portFill, portOverlay } from './portdetail.js';
import { cableHtml, cableFill, cableOverlay } from './cabledetail.js';
import { chokeHtml, chokeFill, pipeHtml, pipeFill, routeHtml, routeFill, dcHtml, dcFill, infraOverlay } from './infradetail.js';
import { padHtml, padFill, mineHtml, mineFill, siteOverlay } from './sitedetail.js';
import { zoneHtml, zoneFill, spotHtml, spotFill, geoOverlay } from './geodetail.js';
import { cities as cityRows, airports as airportRows } from './citydetail.js';
import { marketHtml, marketFill } from './econdetail.js';
import { nuclearHtml, nuclearFill, nuclearOverlay } from './nucleardetail.js';
import { shipMeta } from './networks.js';
import { eventHtml, eventFill, eventOverlay } from './eventdetail.js';
import { satHtml, satFill, satOverlay, purposeOf } from './satdetail.js';
import { SAT_GROUPS, loadGroup, positions, groundTrack, periodMinutes, orbitalElements, orbitPath } from './satellites.js';

export const GROUPS = [
  { id: 'live', label: 'Live Earth' },
  { id: 'space', label: 'Sky and space' },
  { id: 'science', label: 'Earth science' },
  { id: 'infra', label: 'Infrastructure', note: 'open data and World Monitor' },
  { id: 'geo', label: 'Geopolitics', note: 'from World Monitor' },
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (title, sub = '') => `<div class="tip"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
/** A country's two-letter code from its name as cable and port lists write it ("Congo, Dem. Rep.", "Côte d'Ivoire"…). */
const NAME_FIX = { 'congo, dem. rep.': 'democratic republic of the congo', 'congo, rep.': 'republic of the congo', "côte d'ivoire": 'ivory coast', 'korea, rep.': 'south korea', 'egypt, arab rep.': 'egypt', 'iran, islamic rep.': 'iran', 'yemen, rep.': 'yemen', 'russian federation': 'russia', 'viet nam': 'vietnam', 'turkiye': 'turkey', 'türkiye': 'turkey', 'bahamas, the': 'the bahamas', 'gambia, the': 'gambia', 'micronesia, fed. sts.': 'federated states of micronesia', 'united states': 'united states of america', 'tanzania': 'united republic of tanzania', 'czechia': 'czech republic', 'cabo verde': 'cape verde', 'timor-leste': 'east timor', 'brunei darussalam': 'brunei', 'lao pdr': 'laos', 'syrian arab republic': 'syria', 'serbia': 'republic of serbia' };
function countryCcByName(name) {
  const k = String(name ?? '').toLowerCase().trim(); const want = NAME_FIX[k] ?? k;
  const f = window.gia?.state?.data?.borders?.find((x) => String(x.properties.name ?? '').toLowerCase() === want);
  const cc = f?.properties?.['ISO3166-1-Alpha-2']; return cc && cc !== '-99' ? cc : null;
}
const lonLatToLatLng = (pts) => pts.map(([lng, lat]) => [lat, lng]);
const wiki = (q) => ({ label: 'Wikipedia', url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}` });
const UCDP_LINK = { label: 'UCDP', url: 'https://ucdp.uu.se/' }; // v2.95: conflict zones and watch regions from its events

let WM = null; // World Monitor static bundle
let PLANTS = null;
/** The World Resources Institute's power plants (data/power-plants.json), loaded once, for the data-centre page. */
function powerPlants() { PLANTS ??= getLocal('data/power-plants.json').then((d) => d.rows.map(([name, lat, lng, mw, fuel]) => ({ name, lat, lng, mw, fuel }))); return PLANTS; }
export async function worldMonitorData() {
  if (!WM) WM = await getLocal('data/worldmonitor-static.json');
  return WM;
}

// ---------------------------------------------------------------- colours
const depthColor = (km) => (km < 33 ? '#ffd166' : km < 70 ? '#f79d5c' : km < 300 ? '#e0607e' : '#9b7be0');
const EONET_COLORS = {
  wildfires: '#ff8a4c', severeStorms: '#b7a3ff', volcanoes: '#f0645a', seaLakeIce: '#9fe3ff', floods: '#4aa3ff',
  landslides: '#c9a66b', drought: '#e3c45b', dustHaze: '#d8c29d', snow: '#ffffff', tempExtremes: '#ff5f7e',
  waterColor: '#5fd3a9', manmade: '#bbbbbb', earthquakes: '#ffd166',
};
const PIPE_COLORS = { oil: '#c9803e', gas: '#6fb8ff', lng: '#6fb8ff', hydrogen: '#9ff0c9', products: '#e0a05a', co2: '#aaaaaa' };

export const PLATE_NAMES = {
  AF: 'Africa', AN: 'Antarctica', AR: 'Arabia', AU: 'Australia', CA: 'Caribbean', CO: 'Cocos', EU: 'Eurasia', IN: 'India',
  JF: 'Juan de Fuca', NA: 'North America', NZ: 'Nazca', PA: 'Pacific', PH: 'Philippine Sea', SA: 'South America', SC: 'Scotia',
  SO: 'Somalia', AM: 'Amur', AP: 'Altiplano', AS: 'Aegean Sea', AT: 'Anatolia', BH: "Bird's Head", BR: 'Balmoral Reef',
  BS: 'Banda Sea', BU: 'Burma', CL: 'Caroline', CR: 'Conway Reef', EA: 'Easter', FT: 'Futuna', GP: 'Galápagos',
  JZ: 'Juan Fernández', KE: 'Kermadec', MA: 'Mariana', MN: 'Manus', MO: 'Maoke', MS: 'Molucca Sea', NB: 'North Bismarck',
  ND: 'North Andes', NH: 'New Hebrides', NI: "Niuafo'ou", OK: 'Okhotsk', ON: 'Okinawa', PM: 'Panama', RI: 'Rivera',
  SB: 'South Bismarck', SL: 'Shetland', SS: 'Solomon Sea', SU: 'Sunda', SW: 'Sandwich', TI: 'Timor', TO: 'Tonga',
  WL: 'Woodlark', YA: 'Yangtze',
};

// ---------------------------------------------------------------- helpers
const appendAll = (dst, src) => { for (let i = 0; i < src.length; i++) dst.push(src[i]); };
const point = (layer, d, lat, lng, color, r = 0.22, alt = 0.012, t = '') => ({ lat, lng, color, r, alt, tip: t, ref: { layer, d } });

// ================================================================ LAYERS
export const LAYERS = [
  // ------------------------------------------------------------ LIVE EARTH
  {
    id: 'quakes', pin: 'quake', group: 'live', label: 'Earthquakes', swatch: '#f79d5c', on: true, refresh: 5 * 60_000, timeDriven: true,
    sources: ['usgs', 'usgsdetail'],
    options: [{ id: 'feed', label: 'Window', choices: [['2.5_day', 'M2.5+ · 24 h'], ['2.5_week', 'M2.5+ · 7 days'], ['4.5_month', 'M4.5+ · 30 days'], ['significant_month', 'Significant · 30 days']], value: '2.5_week' }],
    async load(o) {
      const j = await getFeed('usgs', `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${o.feed}.geojson`);
      return j.features;
    },
    channels(fs, ctx) {
      const now = ctx?.now ? ctx.now.getTime() : Date.now(); const live = ctx?.live ?? true;
      const points = []; const rings = [];
      // In time-machine mode only quakes that have "happened" by the clock are shown, and each one pulses
      // for its first 3 simulated hours — so a replay shows the planet shaking in the right order.
      const ringWindow = live ? 36 * 3600_000 : 3 * 3600_000;
      for (const f of fs) {
        if (!live && f.properties.time > now) continue;
        const [lng, lat, depth] = f.geometry.coordinates; const m = f.properties.mag ?? 0;
        points.push(point('quakes', f, lat, lng, depthColor(depth), 0.07 + m * 0.055, Math.max(0.004, m * m * 0.0016),
          tip(`M${m.toFixed(1)} · ${f.properties.place ?? ''}`, `${Math.round(depth)} km deep · ${new Date(f.properties.time).toUTCString().slice(5, 22)} UTC`)));
        if ((m >= 4.5 || !live) && now - f.properties.time < ringWindow && now >= f.properties.time) rings.push({ lat, lng, color: depthColor(depth), maxR: m * 0.9, speed: m * 0.6, period: 1400 });
      }
      // The open quake adds its shaking contours, sweeping P and S wavefronts and its foreshocks and aftershocks (quakedetail.js)
      const sel = window.gia?.state?.selected;
      if (ctx && sel?.layer === 'quakes') { const x = quakeChannels(ctx, sel); appendAll(points, x.points); return { points, rings, custom: x.custom, labels: x.labels }; }
      return { points, rings };
    },
    describe(f) {
      const p = f.properties; const [lng, lat] = f.geometry.coordinates;
      return {
        title: `M${p.mag?.toFixed(1)} earthquake`, sub: p.place,
        html: quakeHead(f),
        rows: [['When', `${new Date(p.time).toUTCString().slice(0, 25)} UTC`], ['Where', `${fmtLat(lat)}, ${fmtLng(lng)}`]],
        probe: [lat, lng],
        async fill(stillOpen) { await quakeFill(f, { stillOpen, plateLabel, globe: window.gia.globe, refresh: () => window.gia?.refreshLayer?.('quakes', { soft: true }) }); },
        links: [{ label: 'USGS event page', url: p.url }],
      };
    },
    learn: {
      what: 'Every earthquake the USGS catalogued in the chosen window. Bar height grows with magnitude; colour shows depth — yellow shallow, orange crustal, pink intermediate, purple deep. Rings pulse for M4.5+ events in the last 36 hours. Click one for its event page: the shaking and who felt it, the PAGER alert, the energy, a cut-away to its depth, how the fault moved, when its waves reached cities near and far (and sweeping across the globe), and its aftershocks.',
      how: 'Seismometers worldwide time the arrival of P and S waves; the gap between them gives distance, and several stations triangulate the hypocentre. Moment magnitude (Mw) comes from fault area × slip × rock rigidity.',
      try: 'Turn on Plate boundaries and look at South America or Japan from the side: shallow quakes sit at the trench and get deeper inland — the Wadati–Benioff zone of a subducting plate.',
      refs: ['usgs', 'usgsdetail', 'shakemap', 'pager', 'iasp91', 'akirichards', 'gardnerknopoff', 'bath', 'gutenbergrichter', 'usgsplates'],
    },
  },
  {
    id: 'events', legend: [['flame', 'Wildfire'], ['storm', 'Severe storm'], ['volcano', 'Volcano'], ['water', 'Flood'], ['ice', 'Sea and lake ice'], ['drought', 'Drought'], ['dust', 'Dust and haze'], ['landslide', 'Landslide'], ['snow', 'Snow'], ['thermo', 'Temperature extreme'], ['factory', 'Human-made']], pin: (d) => ({ wildfires: 'flame', severeStorms: 'storm', volcanoes: 'volcano', seaLakeIce: 'ice', floods: 'water', earthquakes: 'quake', drought: 'drought', dustHaze: 'dust', landslides: 'landslide', snow: 'snow', tempExtremes: 'thermo', manmade: 'factory', waterColor: 'water' }[d.categories?.[0]?.id] ?? 'alert'), group: 'live', label: 'Natural events', swatch: '#ff8a4c', on: true, refresh: 30 * 60_000,
    sources: ['eonet'],
    async load() {
      const j = await getFeed('eonet', 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=45&limit=500');
      return j.events;
    },
    channels(evs, ctx) {
      const points = []; const paths = []; const rings = [];
      for (const e of evs) {
        const cat = e.categories?.[0]?.id ?? 'manmade'; const color = EONET_COLORS[cat] ?? '#ddd';
        const pts = e.geometry.filter((g) => g.type === 'Point').map((g) => [g.coordinates[1], g.coordinates[0]]);
        const polys = e.geometry.filter((g) => g.type === 'Polygon');
        const last = pts.at(-1) ?? (polys[0] ? [polys[0].coordinates[0][0][1], polys[0].coordinates[0][0][0]] : null);
        if (!last) continue;
        points.push(point('events', e, last[0], last[1], color, 0.3, 0.02, tip(e.title, e.categories?.[0]?.title)));
        // A track flows: dashes run along it from the first fix to the latest, so you see which way the storm is heading,
        // and the latest position pulses slowly.
        if (pts.length > 2) {
          paths.push({ pts: pts.map(([a, b]) => [a, b, 0.01]), color: [`${color}66`, color], stroke: 1.2, dash: [0.14, 0.04], animMs: Math.max(4000, pts.length * 400), tip: tip(`${e.title} — track`), ref: { layer: 'events', d: e } });
          rings.push({ lat: last[0], lng: last[1], color, maxR: 2.2, speed: 1.1, period: 2600 });
        }
      }
      const sel = window.gia?.state?.selected; const open = sel?.layer === 'events' ? eventOverlay(ctx, sel) : null; // the open event page (eventdetail.js)
      return { points, paths, rings, ...(open?.custom?.length ? { custom: open.custom } : {}) };
    },
    describe(e) {
      const g = e.geometry.at(-1); const k = e.categories?.[0]?.id;
      return {
        title: e.title, sub: e.categories?.map((c) => c.title).join(', '),
        html: eventHtml(e),
        rows: [['Last update', g?.date ? new Date(g.date).toUTCString() : '—'], ['Position', g?.type === 'Point' ? `${g.coordinates[1].toFixed(2)}°, ${g.coordinates[0].toFixed(2)}°` : 'an area']],
        // a volcano's own Wikipedia article gives its photo and story ("Sheveluch Volcano, Russia" → Sheveluch)
        ...(k === 'volcanoes' ? { wiki: e.title.replace(/\s*volcano\b/i, '').split(',')[0].trim() } : {}),
        probe: g?.type === 'Point' ? [g.coordinates[1], g.coordinates[0]] : undefined,
        /** The event page: where and how long, the weather, people near it and what each kind adds (eventdetail.js). */
        async fill(stillOpen) { const gi = window.gia; await eventFill(e, { stillOpen, data: gi.state.data, countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('events', { soft: true }) }); },
        links: (e.sources ?? []).map((s) => ({ label: `Source: ${s.id}`, url: s.url })),
      };
    },
    learn: {
      what: 'Open natural events from NASA’s Earth Observatory Natural Event Tracker: wildfires, tropical storms, volcanoes, icebergs, floods and more. An event that moves, such as a storm or an iceberg, draws its track with dashes flowing from its first sighting to its latest, which pulses. Click one for its page: a storm\'s category and wind over its life, a volcano\'s people within 10, 30 and 100 km and where its ash would drift, a wildfire\'s size and fire weather.',
      how: 'EONET links each event to the agencies that report it (InciWeb, GDACS, JTWC, Smithsonian GVP, the U.S. National Ice Center…) and to satellite imagery of the same place and day.',
      try: 'Find a storm track and follow it: most tropical cyclones drift west in the trade winds, then curve poleward and east — the “recurve”.',
      refs: ['eonet', 'openmeteo', 'sshws', 'freire2019', 'neurath'],
    },
  },
  {
    id: 'aurora', group: 'live', label: 'Aurora forecast', swatch: '#7ef0a0', on: false, refresh: 15 * 60_000,
    sources: ['swpc'],
    async load() {
      const [ov, kp] = await Promise.all([
        getFeed('swpc', 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json'),
        getFeed('swpc', 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json').catch(() => null),
      ]);
      return { ov, kp };
    },
    channels({ ov }) {
      const bins = [[8, '#3fbf7f', 0.55], [25, '#7ef0a0', 0.8], [50, '#e6ff8a', 1.0], [75, '#ff7a9c', 1.2]];
      const particles = bins.map(([, color, size]) => ({ color, size, pts: [] }));
      for (const [lon, lat, v] of ov.coordinates) {
        if (v < 8) continue;
        const i = v >= 75 ? 3 : v >= 50 ? 2 : v >= 25 ? 1 : 0;
        particles[i].pts.push({ lat, lng: lon > 180 ? lon - 360 : lon, alt: 0.02 + v * 0.0003 });
      }
      return { particles };
    },
    describeLayer({ ov, kp }) {
      const last = Array.isArray(kp) ? kp.at(-1) : null;
      const kpVal = last ? (Array.isArray(last) ? last[1] : last.Kp ?? last.kp_index) : null;
      return { rows: [['Forecast for', ov['Forecast Time'] ?? '—'], ['Planetary Kp (latest)', kpVal ?? '—']] };
    },
    learn: {
      what: 'NOAA’s 30-minute OVATION forecast of where the aurora is likely to be visible, as a probability from 8 % (dim green) to 75 %+ (bright pink).',
      how: 'The model is driven by solar-wind measurements from spacecraft at the L1 point, 1.5 million km sunward — which is why the forecast only looks about half an hour ahead.',
      try: 'Compare the oval with the day/night line: aurora is always there, but you can only see it on the night side. Kp 5 or more is a geomagnetic storm.',
      refs: ['swpc', 'kp'],
    },
  },


  // ------------------------------------------------------------ SPACE
  {
    id: 'sun', pin: 'sun', group: 'space', label: 'Day and night', swatch: '#ffd37a', on: true, refresh: 60_000, timeDriven: true,
    sources: ['solar'],
    async load() { return {}; },
    channels(_d, ctx) {
      const s = subsolarPoint(ctx.now);
      const line = terminator(ctx.now).map(([a, b]) => [a, b, 0.004]);
      const out = {
        paths: [{ pts: line, color: 'rgba(255,211,122,0.75)', stroke: 0.5, dash: [0.02, 0.01], tip: tip('Terminator', 'the line between day and night') , ref: { layer: 'sun', d: s } }],
        points: [{ lat: s.lat, lng: s.lng, alt: 0.05, r: 0.5, color: '#ffd37a', label: 'Sun overhead', tip: tip('Sun overhead', 'the subsolar point'), ref: { layer: 'sun', d: s } }],
      };
      // Texture and tile base maps get a smooth night shade from main.js (a shader sphere lit by the same Sun).
      return out;
    },
    describe(s) {
      return {
        title: 'The subsolar point', sub: `${fmtLat(s.lat)}, ${fmtLng(s.lng)}`,
        rows: [['Solar declination', `${s.lat.toFixed(2)}°`]],
        body: 'The Sun is directly overhead here right now. Its latitude — the solar declination — swings between the Tropic of Cancer (+23.44°) in June and the Tropic of Capricorn (−23.44°) in December because Earth’s axis is tilted.',
        links: [wiki('Subsolar point')],
      };
    },
    learn: {
      what: 'The dashed line is the terminator, where the Sun is on the horizon. The label marks the subsolar point, where it is straight overhead. In the Day/night base map the whole globe is lit from the real Sun position.',
      how: 'Computed in your browser from the date with the NOAA/USNO low-precision solar formulas — accurate to about a hundredth of a degree.',
      try: 'Near a solstice, spin to a pole: one polar cap stays entirely in daylight and the other entirely in darkness. Near an equinox the terminator runs almost exactly north–south.',
      refs: ['solar'],
    },
  },
  {
    id: 'stations', pin: 'sat', group: 'space', label: 'Space stations', swatch: '#ffd37a', on: true, refresh: 2_000, timeDriven: true,
    sources: ['celestrak', 'satellitejs', 'tlesnapshot'],
    async load() { return loadGroup('stations'); },
    channels(g, ctx) {
      const pos = positions(g, ctx.now);
      const labels = []; const paths = []; const points = [];
      for (const p of pos) {
        const iss = /ISS \(ZARYA\)|^ISS$/.test(p.name); const css = /TIANHE/.test(p.name);
        if (!iss && pos.length > 12 && !/TIANGONG|CSS/.test(p.name)) continue;
        const d = { ...p, group: 'Space stations', snapshot: g.snapshot, snapshotEpoch: g.snapshotEpoch };
        const nm = iss ? 'ISS' : css ? 'Tiangong' : p.name;
        if (iss || css) points.push({ lat: p.lat, lng: p.lng, alt: 0.02, r: iss ? 0.5 : 0.42, color: '#ffd37a', label: nm, tip: tip(nm, `${Math.round(p.altKm)} km up · ${Math.round(p.speedKms * 3600).toLocaleString()} km/h`), ref: { layer: 'stations', d } });
        else labels.push({ lat: p.lat, lng: p.lng, alt: p.alt, text: '', size: 1.1, color: '#ffd37a', dot: 0.35, ref: { layer: 'stations', d } });
        if (iss) paths.push({ pts: groundTrack(p.sat, g.snapshot, 92, 40, ctx.now).map(([a, b]) => [a, b, 0.003]), color: ['rgba(255,211,122,0.05)', 'rgba(255,211,122,0.8)'], stroke: 0.45, tip: tip('ISS ground track', '±92 minutes ≈ one orbit each way'), ref: { layer: 'stations', d } });
      }
      const sel = window.gia?.state?.selected; const open = sel?.layer === 'stations' ? satOverlay(ctx, sel) : null; // the open satellite page (satdetail.js)
      return { labels, paths, points, ...(open?.custom?.length ? { custom: open.custom } : {}) };
    },
    describe(p) {
      const per = periodMinutes(p.sat);
      return {
        title: p.name, sub: p.snapshot ? `Offline snapshot — positions as if it were ${p.snapshotEpoch?.toISOString().slice(0, 10)}` : 'Live from CelesTrak elements',
        rows: [['Altitude', `${Math.round(p.altKm)} km`], ['Speed', `${p.speedKms?.toFixed(2)} km/s (${Math.round(p.speedKms * 3600).toLocaleString()} km/h)`],
          ['Orbital period', `${per.toFixed(1)} min — ${(1440 / per).toFixed(1)} orbits a day`], ['NORAD id', p.norad], ['Position', `${fmtLat(p.lat)}, ${fmtLng(p.lng)}`]],
        html: (/ISS \(ZARYA\)|^ISS$/.test(p.name) ? '<p class="row"><button class="btn" data-isslive="0">Live video from the ISS</button></p>' : '') + satHtml(p), wiki: purposeOf(p.name, p.group).wiki, // v2.70
        /** The satellite page: what it is, live speed and light, its orbit to scale, where next, what it sees, its record (satdetail.js). */
        async fill(stillOpen) { const gi = window.gia; await satFill(p, { stillOpen, countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('stations', { soft: true }) }); },
        body: 'At this height the station is still inside a thin trace of atmosphere, so drag slowly lowers its orbit and it needs periodic re-boosts. The yellow line is its ground track: the orbit stays fixed in space while Earth turns underneath, so each pass shifts about 23° west.',
        links: [{ label: 'NASA — Spot the Station', url: 'https://spotthestation.nasa.gov' }, wiki(p.name)],
        actions: [['passes', 'When can I see it from here?'], ['orbit', 'Show its full orbit'], ...(/ISS/.test(p.name) ? [['ride', 'Ride along with the ISS'], ['dock', 'Dock with the ISS']] : [])],
      };
    },
    learn: {
      what: 'Crewed stations, propagated live every two seconds, with the ISS ground track for one orbit before and after now. Click one for its page: live speed and light, its orbit to scale, where it flies next and what it can see.',
      how: 'CelesTrak publishes two-line element sets (TLEs) from U.S. Space Force tracking. The SGP4 model turns them into a position at any moment, entirely in your browser.',
      try: 'Watch the ISS for a minute: it covers roughly 460 km — about the length of California’s Central Valley.',
      refs: ['celestrak', 'satcat', 'satellitejs', 'nasaorbits', 'montenbruck2000'],
    },
  },
  {
    id: 'satellites', group: 'space', label: 'Satellite shells', swatch: '#b7a3ff', on: false, refresh: 3_000, timeDriven: true,
    sources: ['celestrak', 'satellitejs', 'tlesnapshot'],
    options: [{ id: 'groups', label: 'Groups', multi: true, choices: Object.entries(SAT_GROUPS).filter(([k]) => k !== 'stations').map(([k, g]) => [k, g.label]), value: ['visual', 'gps-ops', 'weather'] }],
    async load(o) {
      const res = {};
      await Promise.all(o.groups.map(async (k) => { try { res[k] = await loadGroup(k); } catch { /* shown via status */ } }));
      return res;
    },
    channels(groups, ctx) {
      const particles = []; const pick = []; const paths = [];
      for (const [k, g] of Object.entries(groups)) {
        const def = SAT_GROUPS[k];
        const pos = positions(g, ctx.now);
        particles.push({ color: def.color, size: def.size, pts: pos.map((p) => ({ lat: p.lat, lng: p.lng, alt: p.alt })) });
        for (const p of pos) pick.push({ lat: p.lat, lng: p.lng, alt: p.alt, ref: { layer: 'satellites', d: { ...p, group: def.label, snapshot: g.snapshot, snapshotEpoch: g.snapshotEpoch } } });
      }
      if (orbitOf.sat) paths.push({ pts: orbitPath(orbitOf.sat, orbitOf.snapshot, ctx.now), color: 'rgba(183,163,255,0.9)', stroke: 0.5, passive: true });
      const sel = window.gia?.state?.selected; const open = sel?.layer === 'satellites' ? satOverlay(ctx, sel) : null; // the open satellite page (satdetail.js)
      return { particles, pick, paths, ...(open?.custom?.length ? { custom: open.custom } : {}) };
    },
    describe: (p) => describeSat(p),
    learn: {
      what: 'Each dot is one satellite, grouped by job. Click a dot for its page: what it does and who owns it, its speed and whether it is in sunlight right now, its orbit drawn to scale, the countries it will fly over next and the people inside its horizon. Low Earth orbit hugs the planet; GPS sits in a medium-orbit shell about 20,200 km up; geostationary satellites form a ring 35,786 km above the equator.',
      how: 'Same pipeline as the stations: CelesTrak TLEs + SGP4, recomputed every three seconds. Zoom out a long way to see the GPS and geostationary shells.',
      try: 'Enable Geostationary and look straight down at the North Pole: the ring is perfectly circular and does not move relative to the ground — the orbital period equals one sidereal day.',
      refs: ['celestrak', 'satcat', 'satellitejs', 'nasaorbits', 'montenbruck2000'],
    },
  },

  // ------------------------------------------------------------ EARTH SCIENCE
  {
    id: 'plates', group: 'science', label: 'Plate boundaries', swatch: '#f0645a', on: false,
    sources: ['pb2002', 'bird2003'],
    async load() {
      const g = await getLocal('data/plate-boundaries.json');
      return g.features.map((f) => ({ name: f.properties.Name, pts: lonLatToLatLng(f.geometry.coordinates) }));
    },
    channels(lines) {
      return { paths: lines.map((l) => ({ pts: l.pts.map(([a, b]) => [a, b, 0.003]), color: 'rgba(240,100,90,0.9)', stroke: 0.7, tip: tip(plateLabel(l.name), 'plate boundary (PB2002)'), ref: { layer: 'plates', d: l } })) };
    },
    describe(l) {
      return {
        title: plateLabel(l.name), sub: 'Plate boundary from Bird (2003)',
        body: 'Plates move a few centimetres a year — about as fast as fingernails grow. Where they pull apart, new ocean floor forms (mid-ocean ridges); where they collide, one dives under the other (subduction) or mountains rise; where they slide past, you get transform faults like the San Andreas.',
        links: [{ label: 'Bird (2003), G³', url: 'https://doi.org/10.1029/2001GC000252' }, { label: 'USGS: This Dynamic Earth', url: 'https://pubs.usgs.gov/gip/dynamic/dynamic.html' }],
      };
    },
    learn: {
      what: 'The 52 plates of Peter Bird’s PB2002 model, including the small “microplates” around Indonesia, the Andes and the western Pacific.',
      how: 'Boundaries were compiled from seafloor topography, magnetic stripes, earthquake locations and volcano chains, then checked against GPS-measured plate motions.',
      try: 'Turn Earthquakes on at the same time. Almost every dot lands on a red line — the Ring of Fire is literally the outline of the Pacific Plate.',
      refs: ['pb2002', 'bird2003', 'usgsplates'],
    },
  },
  {
    id: 'grid', group: 'science', label: 'Graticule and circles', swatch: '#9fc3e6', on: false,
    sources: ['solar'],
    async load() { return {}; },
    channels() {
      const paths = []; const labels = [];
      for (let lng = -180; lng < 180; lng += 15) paths.push({ pts: Array.from({ length: 37 }, (_, i) => [-90 + i * 5, lng, 0.0015]), color: 'rgba(159,195,230,0.18)', stroke: 0.15, passive: true });
      for (let lat = -75; lat <= 75; lat += 15) paths.push({ pts: Array.from({ length: 73 }, (_, i) => [lat, -180 + i * 5, 0.0015]), color: 'rgba(159,195,230,0.18)', stroke: 0.15, passive: true });
      const tilt = 23.44;
      const special = [[0, 'Equator', '#9fc3e6'], [tilt, 'Tropic of Cancer', '#ffd37a'], [-tilt, 'Tropic of Capricorn', '#ffd37a'], [90 - tilt, 'Arctic Circle', '#9fe3ff'], [-(90 - tilt), 'Antarctic Circle', '#9fe3ff']];
      for (const [lat, name, color] of special) {
        paths.push({ pts: Array.from({ length: 181 }, (_, i) => [lat, -180 + i * 2, 0.002]), color, stroke: 0.35, tip: tip(name, `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}`), ref: { layer: 'grid', d: { name, lat } } });
        labels.push({ lat: lat + 1.2, lng: -30, text: name, size: 0.8, color, dot: 0, ref: { layer: 'grid', d: { name, lat } } });
      }
      return { paths, labels };
    },
    describe(d) {
      return {
        title: d.name, sub: `${Math.abs(d.lat).toFixed(2)}° ${d.lat >= 0 ? 'N' : 'S'}`,
        body: 'The tropics and polar circles are set by Earth’s 23.44° axial tilt. Between the tropics the Sun passes directly overhead at least once a year; beyond the polar circles there is at least one day a year of midnight sun and one of polar night.',
        links: [wiki(d.name)],
      };
    },
    learn: {
      what: 'Lines every 15° of latitude and longitude — 15° of longitude is exactly one hour of Earth’s rotation — plus the equator, tropics and polar circles.',
      how: 'Pure geometry. The tropics sit at the axial tilt; the polar circles at 90° minus it.',
      try: 'Switch on Day and night and compare the terminator with the polar circles near a solstice — they touch.',
      refs: ['solar'],
    },
  },
  {
    id: 'borders', group: 'science', label: 'Countries', swatch: '#eef3f6', on: true,
    // the capital pin on an open country page reopens that page (it never falls through to the layer notes)
    open(f) { const c = f.properties; window.gia?.surfaceClick?.(c.capLat ?? 0, c.capLng ?? 0, f); },
    sources: ['natearth', 'restcountries', 'worldbank', 'wikipedia'],
    async load() { return (await getLocal('data/countries.geojson')).features.filter((f) => f.geometry); },
    // One merged line mesh for all outlines (hundreds of polygons would cost hundreds of draw calls);
    // hover and click use a point-in-polygon lookup instead of ray-casting every country.
    channels(fs, ctx) {
      const h = ctx.hover; const sel = countryOverlay(ctx); // the open country page: gold outline, neighbours, capital (countrydetail.js)
      return {
        // The hovered country gets a bright outline (cached per country). Filling it with a polygon meant
        // re-triangulating thousands of vertices on every hover change, and up close the fill covered the screen.
        custom: [ctx.outlineMesh('borders', fs), ...(h ? [ctx.outlineMesh(`hover:${h.properties.name}`, [h], 0xffe08a, 0.95, 0.0046)] : []), ...sel.custom],
        points: sel.points,
      };
    },
    learn: {
      what: 'Country outlines (the same Natural Earth-derived set World Monitor uses). Hover to highlight; click a country for its page: its people as Isotype figures, its rank among all countries, how it compares with the world since 1990, its neighbours, the time in its capital and what is happening inside it now. The globe outlines it in gold with its neighbours and capital.',
      how: 'The page pulls REST Countries (capital, population, area, languages, money, neighbours), World Bank indicators (each year since 1990, for the country and the world) and a Wikipedia summary, all live from your browser. One figure always stands for the same number of people, as Otto Neurath’s Isotype rules ask.',
      try: 'Click a country, then click through its neighbours and watch income per person and life expectancy change across the border.',
      refs: ['natearth', 'restcountries', 'worldbank', 'wikipedia', 'neurath'],
    },
  },

  // ------------------------------------------------------------ INFRASTRUCTURE (World Monitor data)
  {
    id: 'cables', group: 'infra', label: 'Undersea cables', swatch: '#7ed6c4', on: true, sources: ['worldmonitor', 'telegeography', 'opendata'],
    async load() { return infraData('cables', async () => (await worldMonitorData()).cables); },
    // All cables in one draw call (fatlines.js); hover and click find the nearest line segment.
    channels(cs, ctx) {
      if (!cs._fat) {
        // open data (TeleGeography) splits a cable into several parts; each part is one line pointing at the same cable
        const lines = cs.flatMap((c) => (c.parts ?? [c.points]).map((pts) => [c, pts]));
        cs._fat = ctx.fatLines(lines.map(([c, pts]) => ({ pts: lonLatToLatLng(pts), color: c.major ? '#63b8aa' : '#3a7d73', width: c.major ? 1.3 : 0.85, alt: 0.0025 })), { farOpacity: 0.26 }); // v2.78 finer and quieter from afar
        cs._set = { segs: cs._fat.segs, items: lines.map(([c]) => ({ ref: { layer: 'cables', d: c }, tip: tip(c.name, c.rfsYear ? `in service ${c.rfsYear}` : c.planned ? 'planned' : 'submarine cable') })) };
      }
      const sel = window.gia?.state?.selected; const open = sel?.layer === 'cables' ? cableOverlay(ctx, sel) : null; // the open cable page (cabledetail.js)
      return { custom: [cs._fat, ...(open?.custom ?? [])], lines: [cs._set], ...(open?.paths?.length ? { paths: open.paths } : {}) };
    },
    describe(c) {
      const gi = window.gia;
      return {
        title: c.name, sub: 'Submarine fibre-optic cable',
        /** The cable page: its length in light-time, where it lands, which countries hang on it, ships stopped over it (cabledetail.js). */
        html: cableHtml(c), async fill() { cableFill(c, { data: gi.state.data, countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('cables', { soft: true }), shipMeta, byName: countryCcByName }); },
        rows: [['Ready for service', c.rfsYear ?? (c.planned ? 'planned' : '—')], ...(c.lengthKm ? [['Length', `${c.lengthKm.toLocaleString()} km`]] : []), ['Owners', c.owners?.join(', ') || '—'], ['Landings', (c.landingPoints ?? []).map((l) => `${l.city}, ${l.countryName}`).join(' · ') || '—']],
        body: 'Light in glass fibre travels at about two-thirds of its vacuum speed, roughly 204,000 km/s. Amplifiers every 50–100 km along the seabed keep the signal alive; the cable itself is often no thicker than a garden hose.',
        links: [{ label: 'TeleGeography cable map', url: c.parts ? `https://www.submarinecablemap.com/submarine-cable/${encodeURIComponent(c.id)}` : 'https://www.submarinecablemap.com' }, wiki(`${c.name} cable`)],
      };
    },
    learn: {
      what: 'Submarine communication cables and their landing points: every cable on TeleGeography’s Submarine Cable Map when open data is on (About → Datasets), or World Monitor’s curated major cables. Click a cable for its page: its length in the time light takes to cross it, where it lands, how many other cables each of its countries has to fall back on, the ships stopped over its route now and the cables that share its landings. Light flows along the open cable on the globe.',
      how: 'TeleGeography, a telecommunications research firm, maps every cable system from operators and public filings and shares the map under a non-commercial licence (CC BY-NC-SA 3.0); World Monitor’s routes are simplified to key waypoints. Over 95 % of intercontinental internet traffic crosses cables like these — not satellites.',
      try: 'Use Measure between New York and London, then read the “light in fibre” line: that is the physical floor on transatlantic latency.',
      refs: ['worldmonitor', 'telegeography', 'agrawal2010'],
    },
  },
  {
    id: 'pipelines', group: 'infra', label: 'Pipelines', swatch: '#c9803e', on: false, sources: ['worldmonitor', 'ieaoil', 'ieagas', 'fina'],
    async load() { return (await worldMonitorData()).pipelines; },
    channels(ps, ctx) {
      if (!ps._fat) {
        // planned or paused lines are drawn thinner and darker instead of dashed
        ps._fat = ctx.fatLines(ps.map((p) => ({ pts: lonLatToLatLng(p.points), color: p.status === 'operating' ? PIPE_COLORS[p.type] ?? '#c9803e' : '#6d5a44', width: p.status === 'operating' ? 2 : 1.2, alt: 0.003 })));
        ps._set = { segs: ps._fat.segs, items: ps.map((p) => ({ ref: { layer: 'pipelines', d: p }, tip: tip(p.name, `${p.type} · ${p.status}`) })) };
      }
      const open = infraOverlay(ctx, 'pipelines', window.gia?.state?.selected); // the open pipeline page (infradetail.js)
      return { custom: [ps._fat, ...open.custom], lines: [ps._set], ...(open.paths.length ? { paths: open.paths } : {}) };
    },
    describe(p) {
      const gi = window.gia;
      return { title: p.name, sub: `${p.type} pipeline · ${p.status}`,
        /** The pipeline page: its flow as pools and shares of the world, the countries it crosses, the chokepoint it avoids (infradetail.js). */
        html: pipeHtml(p), async fill() { pipeFill(p, { data: gi.state.data, wm: await worldMonitorData(), countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('pipelines', { soft: true }) }); },
        rows: [['Capacity', p.capacity ?? '—'], ['Length', p.length ?? '—'], ['Operator', p.operator ?? '—'], ['Countries', p.countries?.join(', ') ?? '—']], links: [wiki(p.name)] };
    },
    learn: {
      what: 'Major oil (amber) and gas (blue) pipelines from World Monitor’s energy catalogue. Dashed lines are planned, paused or under construction.',
      how: 'Compiled from operator disclosures and energy-agency reports; routes are simplified.',
      try: 'Look at how many lines converge on Europe from the east and south, then open Chokepoints to see where the sea routes compete with them.',
      refs: ['worldmonitor'],
    },
  },
  {
    id: 'routes', group: 'infra', label: 'Trade routes', swatch: '#e3b55b', on: false, sources: ['worldmonitor', 'unctad'],
    async load() { return (await worldMonitorData()).tradeRoutes; },
    channels(rs, ctx) {
      const arcs = [];
      for (const r of rs) for (let i = 0; i + 1 < r.stops.length; i++) {
        const [a, b] = [r.stops[i], r.stops[i + 1]];
        arcs.push({ sLat: a[0], sLng: a[1], eLat: b[0], eLng: b[1], color: ['rgba(227,181,91,0.15)', 'rgba(227,181,91,0.95)'], stroke: 0.4, alt: 0.05, dashLen: 0.35, dashGap: 0.15, animMs: 4000, tip: tip(r.name, r.volumeDesc), ref: { layer: 'routes', d: r } });
      }
      const open = ctx ? infraOverlay(ctx, 'routes', window.gia?.state?.selected) : { custom: [] }; // the open route page (infradetail.js)
      return { arcs, ...(open.custom.length ? { custom: open.custom } : {}) };
    },
    describe(r) {
      const gi = window.gia;
      return { title: r.name, sub: `${r.category} route · ${r.status}`,
        /** The route page: stop by stop with days at sea, the chokepoints it relies on, ships at its stops (infradetail.js). */
        html: routeHtml(r), async fill() { routeFill(r, { data: gi.state.data, wm: await worldMonitorData(), metaOf: shipMeta, refresh: () => gi.refreshLayer('routes', { soft: true }) }); },
        rows: [['Volume', r.volumeDesc ?? '—'], ['Passes', r.stops.slice(1, -1).map((s) => s[2]).join(' → ') || 'open ocean']], links: [{ label: 'UNCTAD Review of Maritime Transport', url: 'https://unctad.org/topic/transport-and-trade-logistics/review-of-maritime-transport' }] };
    },
    learn: {
      what: 'Principal container, tanker and bulk routes from World Monitor, drawn port → chokepoints → port.',
      how: 'Arcs are schematic hops between waypoints, not ship tracks. Around 80 % of world trade by volume moves by sea.',
      try: 'Pick the China → Europe routes and count how many pass through a single strait.',
      refs: ['worldmonitor', 'unctad'],
    },
  },
  {
    id: 'waterways', pin: 'strait', group: 'infra', label: 'Chokepoints', swatch: '#e3b55b', on: false, sources: ['worldmonitor', 'eia'],
    async load() { return infraData('waterways', async () => (await worldMonitorData()).waterways); },
    channels(ws, ctx) {
      const open = ctx ? infraOverlay(ctx, 'waterways', window.gia?.state?.selected) : { custom: [] }; // the open chokepoint page (infradetail.js)
      return {
        ...(open.custom.length ? { custom: open.custom } : {}),
        points: ws.map((w) => point('waterways', w, w.lat, w.lon, '#e3b55b', 0.4, 0.02, tip(title(w.name), w.description))),
        labels: ws.map((w) => ({ lat: w.lat, lng: w.lon, text: title(w.name), size: 0.75, color: '#e3b55b', dot: 0, ref: { layer: 'waterways', d: w } })),
      };
    },
    describe(w) { const gi = window.gia; return { wiki: title(w.name), probe: [w.lat, w.lon], title: title(w.name), sub: 'Strategic waterway', body: w.description,
      /** The chokepoint page: its width, ships passing now and which way, routes through it, pipelines round it, if it closed (infradetail.js). */
      html: chokeHtml(w), async fill() { chokeFill(w, { data: gi.state.data, wm: await worldMonitorData(), metaOf: shipMeta, refresh: () => gi.refreshLayer('waterways', { soft: true }) }); }, links: [{ label: 'EIA: World Oil Transit Chokepoints', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints' }, wiki(title(w.name))] }; },
    learn: {
      what: 'Narrow straits and canals that a large share of shipping must pass through.',
      how: 'With open data on, the eight oil-transit chokepoints of the U.S. Energy Information Administration (EIA); otherwise positions and notes from World Monitor’s chokepoint registry.',
      try: 'Click Hormuz, then Measure its width at the narrowest point.',
      refs: ['worldmonitor', 'eia'],
    },
  },
  {
    id: 'ports', pin: 'anchor', group: 'infra', label: 'Ports', swatch: '#9fc3e6', on: false, sources: ['worldmonitor', 'ngawpi', 'opendata'],
    async load() { return infraData('ports', async () => (await worldMonitorData()).ports); },
    channels(ps, ctx) {
      const r = { Large: 0.28, Medium: 0.19, Small: 0.12 };
      const sel = window.gia?.state?.selected; const open = ctx && sel?.layer === 'ports' ? portOverlay(ctx, sel) : null; // the open port page (portdetail.js)
      return { points: ps.map((p) => point('ports', p, p.lat, p.lon, p.size === 'Small' ? 'rgba(159,195,230,0.6)' : '#9fc3e6', r[p.size] ?? 0.28, p.size ? (p.size === 'Large' ? 0.012 : 0.006) : 0.015, tip(p.name, p.wpi ? `${p.size ?? ''} harbour · ${p.country}` : `${p.type} port${p.rank ? ` · #${p.rank}` : ''}`))), ...(open?.custom?.length ? { custom: open.custom } : {}) };
    },
    describe(p) {
      const m = (x) => (x ? `${x} m` : '—'); const gi = window.gia;
      /** The port page: the sea and tide now, which ships fit, getting in, cargo, ships in port, getting there (portdetail.js). */
      const page = { html: portHtml(p), async fill(stillOpen) { await portFill(p, { stillOpen, data: gi.state.data, countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('ports', { soft: true }), shipMeta }); } };
      if (p.wpi) {
        return { wiki: p.name, probe: [p.lat, p.lon], title: p.name, sub: `${p.country} · ${p.type}`, ...page,
          rows: [['Harbour type', p.harbourType ?? '—'], ['UN/LOCODE', p.locode ?? '—'], ['Channel depth', m(p.channelDepthM)], ['Cargo pier depth', m(p.cargoPierDepthM)], ['Oil terminal depth', m(p.oilTerminalDepthM)], ['Liquefied natural gas terminal depth', m(p.lngTerminalDepthM)], ['Longest ship', m(p.maxVesselLengthM)], ['Water body', p.water ?? '—'], ['World Port Index number', p.wpi]],
          links: [{ label: 'NGA World Port Index', url: 'https://msi.nga.mil/Publications/WPI' }, wiki(p.name)] };
      }
      return { wiki: p.name, probe: [p.lat, p.lon], title: p.name, sub: `${p.country} · ${p.type} port`, ...page, rows: [['Rank', p.rank ?? '—']], links: [wiki(p.name)] };
    },
    learn: { what: 'Ports of the world: with open data on, every large, medium and small harbour in the U.S. National Geospatial-Intelligence Agency’s World Port Index, sized by harbour size; otherwise World Monitor’s list of the biggest container, oil, LNG and bulk ports. Click one for its port page: the waves, wind and water temperature now, the tide over three days with the next high and low water, a cut-away of its depths showing which of nine typical ships can get in, what limits entry, the cargo it handles and its heaviest lift, the live ships in port now and the nearest airports.', how: 'The World Port Index (Pub. 150) is a U.S. Government publication for mariners, in the public domain. World Monitor’s list was curated from port-authority statistics.', try: 'Notice how many large harbours sit on one stretch of coast between Shanghai and Singapore, then click one and pick the very large crude carrier: only a few hundred ports in the world are deep enough for it.', refs: ['ngawpi', 'openmeteomarine', 'wmocodes', 'worldmonitor'] },
  },
  {
    id: 'datacenters', pin: 'chip', group: 'infra', label: 'AI data centres', swatch: '#b7a3ff', on: false, sources: ['worldmonitor', 'epochdc', 'nominatim', 'wri', 'nvdgx', 'nvl72', 'uptime', 'eiahome'],
    async load() { return infraData('datacenters', async () => (await worldMonitorData()).datacenters); },
    channels(ds, ctx) { const open = ctx ? infraOverlay(ctx, 'datacenters', window.gia?.state?.selected) : { custom: [] }; // the open data-centre page (infradetail.js)
      return { ...(open.custom.length ? { custom: open.custom } : {}), points: ds.map((d) => point('datacenters', d, d.lat, d.lon, d.status !== 'planned' ? '#b7a3ff' : 'rgba(183,163,255,0.55)', 0.16 + Math.min(0.35, Math.log10((d.chipCount ?? d.h100e ?? 1000) + 1) * 0.05), 0.01 + Math.min(0.12, (d.chipCount ?? d.h100e ?? 0) / 4e6), tip(d.name, `${d.owner ?? ''} · ${d.status}`))) }; },
    describe(d) { const gi = window.gia; return { title: d.name, sub: `${d.owner ?? ''} · ${d.country}`,
      /** The data-centre page: the power its chips need as homes and reactors, power stations near it, its owners' other sites (infradetail.js). */
      html: dcHtml(d), async fill(stillOpen) { await dcFill(d, { data: gi.state.data, wm: await worldMonitorData(), plants: powerPlants, stillOpen, refresh: () => gi.refreshLayer('datacenters', { soft: true }) }); }, rows: d.src === 'epoch' ? [['Status', d.status], ['Chips', d.chipType ?? '—'], ['H100 equivalents', d.h100e ? d.h100e.toLocaleString() : '—'], ['Power now', d.powerMW ? `${d.powerMW.toLocaleString()} MW` : '—'], ['Placed at', d.placed === 'address' ? 'its address' : 'its town (address not found)']] : [['Status', d.status], ['Accelerators', d.chipType ?? '—'], ['Chip count', d.chipCount ? d.chipCount.toLocaleString() : '—']], body: 'Large AI clusters are measured in accelerators and in grid power: a 100,000-GPU site draws on the order of 150 MW, as much electricity as more than 100,000 homes.' }; },
    learn: { what: 'The largest AI compute clusters. With open data on (About → Datasets), Epoch AI’s list of AI data centres, each placed by looking its address up in OpenStreetMap; otherwise World Monitor’s list. Bar height scales with chip count (in H100 equivalents for Epoch AI’s list).', how: 'Epoch AI builds its list from permits, satellite pictures and company statements and estimates each site’s chips and power; sites whose address could not be found are left off. Planned sites are faded.', try: 'Turn on Pipelines and Nuclear sites too — compute follows cheap, reliable power.', refs: ['epochdc', 'nominatim', 'worldmonitor'] },
  },
  {
    id: 'nuclear', pin: 'nuclear', group: 'infra', label: 'Nuclear sites', swatch: '#9ff0c9', on: false, sources: ['worldmonitor', 'wikidata', 'iaea', 'opendata'],
    async load() { return infraData('nuclear', async () => (await worldMonitorData()).nuclear); },
    channels(ns, ctx) {
      const sel = window.gia?.state?.selected; const open = ctx && sel?.layer === 'nuclear' ? nuclearOverlay(ctx, sel) : null; // the open plant page (nucleardetail.js)
      return { points: ns.map((n) => point('nuclear', n, n.lat, n.lon, n.status === 'active' ? '#9ff0c9' : 'rgba(159,240,201,0.4)', 0.16, 0.008, tip(n.name, `${n.type} · ${n.status}`))), ...(open?.custom?.length ? { custom: open.custom } : {}) };
    },
    describe(n) { const gi = window.gia; return { wiki: n.name, title: n.name, sub: `${n.type} · ${n.status}`,
      /** The plant page: its output, the people in its planning zones, the wind now and its neighbours (nucleardetail.js). */
      html: nuclearHtml(n), async fill(stillOpen) { await nuclearFill(n, { stillOpen, data: gi.state.data, refresh: () => gi.refreshLayer('nuclear', { soft: true }) }); },
      rows: [['Operator / country', n.operator ?? '—'], ...(n.wikidata ? [['Country', n.country ?? '—'], ['Capacity', n.capacityMW ? `${n.capacityMW.toLocaleString()} MW` : '—'], ['In service', n.opened ? `${n.opened}${n.closed ? `–${n.closed}` : ''}` : '—']] : [])], links: [{ label: 'IAEA PRIS', url: 'https://pris.iaea.org' }, ...(n.wikidata ? [{ label: 'Wikidata', url: n.wikidata }] : []), wiki(n.name)] }; },
    learn: { what: 'Nuclear power plants: from Wikidata when open data is on (with capacity and years in service), otherwise World Monitor’s catalogue of plants and other nuclear facilities. Click one for its page: what it makes in a year and how many people that supplies, the people living within its 16, 30 and 80 km planning zones, which way the wind would carry anything released now, and the other plants near it.', how: 'Wikidata is the free, openly licensed (CC0) knowledge base behind Wikipedia; a monthly job asks it for every nuclear power plant with coordinates. World Monitor’s list was curated from public registries such as the IAEA’s Power Reactor Information System.', try: 'Compare France, Japan and South Korea — dense fleets on coasts, because reactors need lots of cooling water.', refs: ['worldmonitor', 'iaea', 'nrcepz', 'ember2024'] },
  },
  {
    id: 'spaceports', pin: 'rocket', group: 'infra', label: 'Spaceports', swatch: '#ffd37a', on: false, sources: ['worldmonitor', 'wikidata', 'opendata', 'curtis2020', 'iers'],
    async load() { return infraData('spaceports', async () => (await worldMonitorData()).spaceports); },
    channels(ss, ctx) { const open = ctx ? siteOverlay(ctx, 'spaceports', window.gia?.state?.selected) : { custom: [] }; // the open spaceport page's sea-safe fan (sitedetail.js)
      return { ...(open.custom.length ? { custom: open.custom } : {}), points: ss.map((s) => point('spaceports', s, s.lat, s.lon, '#ffd37a', 0.35, 0.03, tip(s.name, s.operator))) }; },
    describe(s) { const gi = window.gia; return { wiki: s.name, probe: [s.lat, s.lon], title: s.name, sub: `${s.country} · ${s.operator}`,
      /** The spaceport page: Earth's spin there, the directions over open sea and the orbits they reach, its launches, its neighbours (sitedetail.js). */
      html: padHtml(s), async fill() { padFill(s, { data: gi.state.data, wm: await worldMonitorData(), countryAt: (a, b) => gi.countryAt(a, b), bordersReady: !!gi.state.data.borders, launchesOn: gi.state.on.has('launches'), refresh: () => gi.refreshLayer('spaceports', { soft: true }) }); },
      rows: [['Status', s.status], ['Launch cadence', s.launches]], links: [...(s.wikidata ? [{ label: 'Wikidata', url: s.wikidata }] : []), wiki(s.name)] }; },
    learn: { what: 'Orbital launch sites: every spaceport in Wikidata when open data is on, otherwise World Monitor’s list of active ones. Click one for its page: the speed Earth’s spin lends a rocket there, the flattest orbit it can reach, the directions a rocket can fly while staying over open sea (drawn as a fan on the globe) and the orbits those lead to, its launches in the atlas’s list and the spaceports near it.', how: 'From Wikidata (CC0) or World Monitor’s spaceport list. The fan is worked out from the atlas’s own country outlines, every 5° out to 900 km.', try: 'Open Kennedy Space Center and then Vandenberg: one fans out east over the Atlantic, the other south over the Pacific, which is why polar satellites launch from California.', refs: ['worldmonitor', 'curtis2020', 'iers'] },
  },
  {
    id: 'economic', pin: 'bank', group: 'infra', label: 'Financial centres', swatch: '#e9f2f7', on: false, sources: ['worldmonitor', 'wikidata', 'opendata', 'ianatz'],
    async load() { return infraData('economic', async () => (await worldMonitorData()).economic); },
    channels(es) { return { points: es.map((e) => point('economic', e, e.lat, e.lon, '#e9f2f7', 0.26, 0.02, tip(e.name, e.type))) }; },
    describe(e) { const gi = window.gia; return { wiki: e.name, title: e.name, sub: `${e.country} · ${e.type}`,
      /** The market page: the local time, whether it is trading, the world's trading day, what is open now (econdetail.js). */
      html: marketHtml(e), async fill() { const wm = await worldMonitorData(); marketFill(e, { layer: 'economic', all: [...(gi.state.data.economic ?? wm.economic), ...wm.finance], refresh: () => gi.refreshLayer('economic', { soft: true }) }); },
      links: [...(e.wikidata ? [{ label: 'Wikidata', url: e.wikidata }] : []), wiki(e.name)] }; },
    learn: { what: 'Stock exchanges, central banks and financial hubs. Click one for its page: the local time there, whether its exchange is trading and for how long, the world’s trading day as a 24-hour strip with a line for now, every exchange open right now and the financial places near it.', how: 'From Wikidata (CC0: every stock exchange and central bank with a location) when open data is on, otherwise World Monitor’s economic-centres list.', try: 'Switch on Day and night — trading moves west with the Sun from Tokyo to London to New York.', refs: ['worldmonitor'] },
  },
  {
    id: 'minerals', pin: 'mine', group: 'infra', label: 'Critical minerals', swatch: '#c9a66b', on: false, sources: ['worldmonitor', 'wikidata', 'opendata', 'usgsmcs', 'wnaura'],
    async load() { return infraData('minerals', async () => (await worldMonitorData()).minerals); },
    channels(ms, ctx) { const open = ctx ? siteOverlay(ctx, 'minerals', window.gia?.state?.selected) : { custom: [] }; // the open mine page's line to its port (sitedetail.js)
      return { ...(open.custom.length ? { custom: open.custom } : {}), points: ms.map((m) => point('minerals', m, m.lat, m.lon, '#c9a66b', 0.34, 0.03, tip(m.name, m.mineral))) }; },
    describe(m) { const gi = window.gia; return { wiki: m.name, title: m.name, sub: `${m.mineral} · ${m.country}`,
      /** The mine page: what the mineral is for, the site's share of the world, its port, where it is refined and priced (sitedetail.js). */
      html: mineHtml(m), async fill() { mineFill(m, { layer: 'minerals', data: gi.state.data, wm: await worldMonitorData(), refresh: () => gi.refreshLayer('minerals', { soft: true }) }); },
      rows: [['Operator', m.operator], ['Status', m.status]], links: m.wikidata ? [{ label: 'Wikidata', url: m.wikidata }] : [] }; },
    learn: { what: 'Mines for lithium, cobalt, nickel, copper, rare earths, graphite, uranium and other battery and chip minerals. Click one for its page: what the mineral is for and which country mines most of it, the site’s share of world output where known, the nearest port and the export port for its mineral, where it is refined and priced, and the other mines of the same mineral.', how: 'From Wikidata (CC0: mines whose product is one of these minerals) when open data is on, otherwise World Monitor’s list of landmark mines.', try: 'Compare where these are mined with where the AI data centres are.', refs: ['worldmonitor', 'usgsmcs', 'wnaura'] },
  },

  // ------------------------------------------------------------ GEOPOLITICS (World Monitor data)
  {
    id: 'conflicts', group: 'geo', label: 'Conflict zones', swatch: '#f07a63', on: false, sources: ['worldmonitor', 'ucdp', 'natearth', 'ourairports', 'chamberlain2007'],
    async load() { return infraData('conflicts', async () => (await worldMonitorData()).conflicts); },
    channels(zs) {
      return { polygons: zs.map((z) => ({ geometry: { type: 'Polygon', coordinates: [z.coords] }, cap: 'rgba(240,122,99,0.22)', side: 'rgba(240,122,99,0.12)', stroke: 'rgba(240,122,99,0.9)', alt: 0.012, tip: tip(z.name, z.intensity), ref: { layer: 'conflicts', d: z } })) };
    },
    describe(z) { const gi = window.gia; return { title: z.name, sub: `Intensity: ${z.intensity}`,
      /** The conflict-zone page: its size, the countries it covers, the people inside, the bases in and near it, what is at stake (geodetail.js). */
      html: zoneHtml(z), async fill(stillOpen) { const [cs, as] = await Promise.all([cityRows(), airportRows()]); if (stillOpen && !stillOpen()) return; zoneFill(z, { data: gi.state.data, wm: await worldMonitorData(), countryAt: gi.state.data.borders ? (a, b) => gi.countryAt(a, b) : null, features: gi.state.data.borders, cities: cs, airports: as, refresh: () => gi.refreshLayer('conflicts', { soft: true }) }); },
      rows: [['Parties', z.parties?.join(', ') ?? '—'], ...(z.src === 'ucdp' ? [['Deaths', `${z.deaths.toLocaleString()} (${z.from} to ${z.to})`]] : [])], body: z.description, links: z.src === 'ucdp' ? [UCDP_LINK] : [wiki(z.name)] }; },
    learn: { what: 'Where organised violence killed people in the last 12 months. With open data on (About → Datasets), each zone is the outline around the events the Uppsala Conflict Data Program (UCDP) recorded there; otherwise World Monitor’s hand-drawn theatres. Click one for its page: how big the drawn area is against a country you know, the countries it covers, the people in the cities and towns inside it, the military bases in and near it by the power that runs them, and the nuclear plants, ports, airports, pipelines, cables and chokepoints at stake.', how: 'UCDP’s candidate events, released monthly, are grouped on a 1° grid; touching squares in one country make a zone, kept when its events killed 100 people or more. The outline is drawn around the squares that hold 90 % of the deaths, so it shows where violence was recorded, not a front line. Intensity: high from 1,000 deaths, medium from 250.', try: 'Turn on Chokepoints: several theatres sit beside a strategic strait.', refs: ['ucdp', 'worldmonitor'] },
  },
  {
    id: 'hotspots', pin: 'eye', group: 'geo', label: 'Watch regions', swatch: '#f07a63', on: false, sources: ['worldmonitor', 'ucdp', 'natearth', 'ourairports'],
    async load() { return infraData('hotspots', async () => (await worldMonitorData()).hotspots); },
    channels(hs, ctx) { const open = ctx ? geoOverlay(ctx, 'hotspots', window.gia?.state?.selected) : { custom: [] }; // the open watch region's 500 km ring (geodetail.js)
      return { ...(open.custom.length ? { custom: open.custom } : {}), points: hs.map((h) => point('hotspots', h, h.lat, h.lon, '#f07a63', 0.32, 0.02, tip(h.name, h.subtext))) }; },
    describe(h) { const gi = window.gia; return { title: h.name, sub: h.location,
      /** The watch-region page: everything within 500 km, and the nearest conflict (geodetail.js). */
      html: spotHtml(h), async fill(stillOpen) { const [cs, as] = await Promise.all([cityRows(), airportRows()]); if (stillOpen && !stillOpen()) return; spotFill(h, { data: gi.state.data, wm: await worldMonitorData(), countryAt: gi.state.data.borders ? (a, b) => gi.countryAt(a, b) : null, cities: cs, airports: as, refresh: () => gi.refreshLayer('hotspots', { soft: true }) }); },
      links: h.src === 'ucdp' ? [UCDP_LINK] : [wiki(h.name)] }; },
    learn: { what: 'Places to watch. With open data on, the 30 provinces where UCDP recorded the most deaths in the last 90 days, each marked rising, falling or steady against the 90 days before; otherwise the regions World Monitor tracks. Click one for its page: the countries, people, military bases and key sites within 500 km of it, and the nearest conflict zone.', how: 'Each sits at the middle of its events, weighted by deaths. UCDP’s monthly figures are first estimates and change when it checks them again.', try: 'Open one, then use the country card to read background on the countries involved.', refs: ['ucdp', 'worldmonitor'] },
  },
];

export const orbitOf = { sat: null, snapshot: false };
function describeSat(p) {
  const el = orbitalElements(p.sat);
  return {
    title: p.name, sub: `${p.group} · NORAD ${p.norad}${p.snapshot ? ' · offline snapshot' : ''}`,
    html: satHtml(p), wiki: purposeOf(p.name, p.group).wiki,
    rows: [['Orbit', el.cls], ['Period', `${el.periodMin.toFixed(1)} min`], ['Inclination', `${el.incDeg.toFixed(1)}°`], ['Eccentricity', el.ecc.toFixed(4)]],
    /** The satellite page (satdetail.js). */
    async fill(stillOpen) { const gi = window.gia; await satFill(p, { stillOpen, countryAt: (a, b) => gi.countryAt(a, b), refresh: () => gi.refreshLayer('satellites', { soft: true }) }); },
    links: [{ label: 'CelesTrak record', url: `https://celestrak.org/satcat/table-satcat.php?CATNR=${p.norad}` }, { label: 'N2YO live tracker', url: `https://www.n2yo.com/satellite/?s=${p.norad}` }],
    actions: [['passes', 'When can I see it from here?'], ['orbit', 'Show its full orbit']],
  };
}
function title(s) { return String(s).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/(?!^)\b(Of|The|El|De)\b/g, (w) => w.toLowerCase()); } // "STRAIT OF HORMUZ" → "Strait of Hormuz"
export function plateLabel(code) {
  const [a, b] = String(code).split(/[-\\/]/);
  return `${PLATE_NAMES[a] ?? a} – ${PLATE_NAMES[b] ?? b} boundary`;
}
export const layerById = Object.fromEntries(LAYERS.map((l) => [l.id, l]));
