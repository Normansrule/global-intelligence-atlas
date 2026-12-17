// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.41: features after God's Eye View (Bilawal Sidhu, MIT licence; see
// LICENSES/godseyeview-MIT.txt). Ideas and behaviour follow it; the code is the atlas's own (no code was copied).
//   • World radio: thousands of geolocated stations (Radio Browser), an analogue tuner that flies to each broadcaster.
//   • Live transit: buses, trams, subway and trains in Boston (MBTA) and Toronto (TTC), with trails.
//   • Bike share: live docks and bikes in nine cities (GBFS).
//   • Directions: click A and B for a drive, walk or cycle route on the globe with steps, then fly along it.
//   • Draw: areas, lines and pins on the real world, named and coloured, kept on this device, GeoJSON in and out.
//   • Detection boxes [D]: corner brackets and an id on everything tracked in view, like a sensor's tracker.
//   • Contacts [N]: everything tracked within 250 km of the middle of the view, nearest first; N steps to the next.
// Pure parts (parsing, measuring, choosing) are in gev.js.
import { getFeed } from './feeds.js';
import { GLYPHS, glyphSvg } from './icons.js';
import {
  RADIO_SERVERS, radioQuery, slimStations, genreOf, GENRE_COLOUR, tunerStations, tunerIndex, dialMHz,
  PROFILES, routeUrl, parseRoute, alongLine, fmtKm, fmtMin,
  DRAW_COLOURS, shapeFacts, toGeoJSON, fromGeoJSON, distKm,
  TRANSIT, MODE_COLOUR, MODE_WORD, parseMbta, parseUmo, remember,
  mbtaLineUrl, mbtaStopsUrl, umoLineUrl, parseMbtaLines, parseMbtaStops, parseUmoLine, stopsAhead, networkRoutes, lineKey,
  BIKES, bikeUrls, nearestBikes, joinGbfs, bikeColour,
  facing, tagOf, contacts, TRACKABLE, compass8,
} from './gev.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-gev]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/gev.css', import.meta.url).href; l.dataset.gev = '1'; document.head.appendChild(l); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const ago = (ms) => { const s = Math.round(ms / 1000); return s < 90 ? `${Math.max(0, s)} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && distKm(v.lat, v.lng, lat, lng) < v.radiusKm;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

GLYPHS.bus ??= [['M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2v2h-3v-2H8v2H5v-2a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'c'], ['M5.5 6h13v5h-13zM7 15.5a1.2 1.2 0 1 0 0 .1M17 15.5a1.2 1.2 0 1 0 0 .1', 'd']];
GLYPHS.bike ??= [['M5.5 10.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM18.5 10.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z', 'c'], ['M5.5 15l3.5-6h6l3.5 6M9 9l3 6h-6M13 6h2.5', 'd']];
GLYPHS.route ??= [['M6 2.5a3.5 3.5 0 0 1 3.5 3.5c0 2.6-3.5 6.5-3.5 6.5S2.5 8.6 2.5 6A3.5 3.5 0 0 1 6 2.5zM18 11.5a3.5 3.5 0 0 1 3.5 3.5c0 2.6-3.5 6.5-3.5 6.5s-3.5-3.9-3.5-6.5a3.5 3.5 0 0 1 3.5-3.5z', 'c'], ['M6 13v3a3 3 0 0 0 3 3h5M10 6h5a3 3 0 0 1 3 3v2', 'd']];
GLYPHS.pen ??= [['M15.5 3.5l5 5L9 20H4v-5z', 'c'], ['M13.5 5.5l5 5M4 20l3-3', 'd']];
GLYPHS.target ??= [['M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z', 'c'], ['M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM12 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 1v4M12 19v4M1 12h4M19 12h4', 'd']];

// ================================================================== world radio
const radio = { audio: null, station: null, playing: false, list: [], tuner: [], at: null };
function audioEl() {
  if (radio.audio) return radio.audio;
  const a = new Audio(); a.preload = 'none'; a.crossOrigin = null;
  a.addEventListener('playing', () => { radio.playing = true; paintRadio(); });
  a.addEventListener('pause', () => { radio.playing = false; paintRadio(); });
  a.addEventListener('error', () => { radio.playing = false; paintRadio('This station is not answering right now. Try the next one on the dial.'); });
  radio.audio = a; return a;
}
function play(s) {
  const a = audioEl(); radio.station = s;
  a.src = s.url; a.play().catch(() => paintRadio('Your browser blocked the sound. Press Play again.'));
  // Radio Browser asks players to report a play, which keeps its "most listened" order honest
  fetch(`${RADIO_SERVERS[0]}/json/url/${encodeURIComponent(s.id)}`, { mode: 'cors', credentials: 'omit' }).catch(() => {});
  paintRadio();
}
export function stopRadio() { if (radio.audio) { radio.audio.pause(); radio.audio.removeAttribute('src'); radio.audio.load(); } radio.playing = false; paintRadio(); }
function paintRadio(msg) {
  document.querySelectorAll('[data-radio-play]').forEach((b) => {
    const mine = radio.station && b.dataset.radioPlay === radio.station.id;
    b.textContent = mine && radio.playing ? 'Stop' : 'Play'; b.setAttribute('aria-pressed', String(!!(mine && radio.playing)));
  });
  const n = document.getElementById('radio-now'); if (n) n.textContent = msg || (radio.station ? `${radio.playing ? 'On air' : 'Tuned to'}: ${radio.station.name}${radio.station.country ? `, ${radio.station.country}` : ''}` : 'Not playing');
  document.body.classList.toggle('radio-on', radio.playing);
}
function tunerHtml(s) {
  const list = radio.tuner; const i = Math.max(0, list.findIndex((x) => x.id === s.id));
  const ticks = list.map((x, k) => `<i style="left:${list.length > 1 ? (100 * k) / (list.length - 1) : 50}%;--c:${GENRE_COLOUR[genreOf(x)]}"></i>`).join('');
  return `<div class="tuner" role="group" aria-label="Radio tuner">
    <div class="tuner-face"><span class="tuner-band">FM</span><div class="tuner-ticks">${ticks}</div><b class="tuner-mhz" id="tuner-mhz">${dialMHz(i, list.length)}</b></div>
    <input type="range" class="tuner-needle" data-radio-tuner="1" min="0" max="${Math.max(0, list.length - 1)}" step="1" value="${i}" aria-label="Tune across ${list.length} nearby stations, west to east" aria-valuetext="${esc(s.name)}"/>
    <p class="muted tuner-help">Drag the needle: ${list.length} stations nearest this one, west to east. The globe flies to each.</p>
  </div>`;
}
export function worldRadioLayer(api) {
  return {
    id: 'worldradio', group: 'cams', label: 'World radio', swatch: '#ffcf6b', on: false, refresh: 6 * 3600_000, pin: 'radio', viewDependent: true,
    sources: ['radiobrowser'],
    legend: Object.entries(GENRE_COLOUR).filter(([k]) => k !== 'radio').map(([k, c]) => ['radio', k[0].toUpperCase() + k.slice(1), c]),
    async load() {
      let last = null;
      for (const host of RADIO_SERVERS) {
        try {
          const j = await getFeed('radiobrowser', host + radioQuery(), { ttl: 6 * 3600_000, timeout: 20_000 });
          const list = slimStations(j); if (!list.length) throw new Error('no stations'); radio.list = list;
          return { list, statusNote: `${list.length.toLocaleString('en')} stations streaming over HTTPS` };
        } catch (e) { last = e; }
      }
      throw last ?? new Error('Radio Browser did not answer');
    },
    channels(d, ctx) {
      const v = ctx.view; const list = d.list ?? [];
      const shown = (v.altitude < 1.4 ? list.filter((s) => inView(v, s.lat, s.lng)) : list.slice(0, 250)).slice(0, 450);
      return {
        particles: (d._p ??= [{ color: '#ffcf6b', size: 1.6, pts: list.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.002 })) }]),
        points: shown.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.006, r: radio.station?.id === s.id ? 0.22 : 0.11, color: GENRE_COLOUR[genreOf(s)], label: v.altitude < 0.25 ? s.name : undefined, tip: tip(s.name, [s.place, s.country].filter(Boolean).join(', ') + (s.tags.length ? ` · ${s.tags.slice(0, 2).join(', ')}` : '')), ref: { layer: 'worldradio', d: s } })),
        rings: radio.playing && radio.station ? [{ lat: radio.station.lat, lng: radio.station.lng, color: '#ffcf6b', maxR: 1.6, speed: 1.2, period: 900 }] : [],
        pick: (d._k ??= list.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.002, ref: { layer: 'worldradio', d: s } }))),
      };
    },
    count: (d) => `${(d.list?.length ?? 0).toLocaleString('en')} stations`,
    stop: () => stopRadio(),
    describe(s) {
      radio.tuner = tunerStations(radio.list.length ? radio.list : [s], s.lat, s.lng, 60);
      const playing = radio.playing && radio.station?.id === s.id;
      return {
        title: s.name, sub: [s.place, s.country].filter(Boolean).join(', ') || 'Radio station',
        html: `<div class="radio-card">
          ${s.icon ? `<img class="radio-logo" src="${esc(s.icon)}" alt="" loading="lazy" data-fallback="hide"/>` : ''}
          <p class="row"><button class="btn" data-radio-play="${esc(s.id)}" aria-pressed="${playing}">${playing ? 'Stop' : 'Play'}</button><span id="radio-now" class="muted" aria-live="polite">${radio.station ? '' : 'Not playing'}</span></p>
          ${tunerHtml(s)}</div>`,
        rows: [['Plays', s.tags.length ? s.tags.join(', ') : genreOf(s)], ['Language', s.lang || '—'], ['Stream', `${s.codec || 'audio'}${s.kbps ? `, ${s.kbps} kbit/s` : ''}`], ['Listeners', s.clicks ? `${s.clicks.toLocaleString('en')} plays in the last day (Radio Browser)` : '—']],
        links: [{ label: 'Station website', url: s.home }],
        probe: [s.lat, s.lng],
      };
    },
    learn: {
      what: 'Radio stations around the world that stream online, each at the place it broadcasts from, coloured by what it mostly plays: news and talk, pop, rock, classical, jazz, dance, folk and more. Click one to listen; drag the tuner to step through the stations nearby and the globe flies to each.',
      how: 'Radio Browser is a free, community-run directory of more than 50,000 internet radio stations. Listeners and station owners add them, and its servers check every stream regularly. The atlas asks for the most-played stations that have a map position and a secure (HTTPS) stream that worked at the last check. The sound comes straight from each station’s own server, so the atlas never handles it. Positions are what the directory lists and are sometimes just the city.',
      try: 'Open a station in Lagos, then drag the tuner east across West Africa. Or zoom into Europe at night and hop across the border stations to hear the languages change.',
      refs: ['radiobrowser'],
    },
  };
}

// ================================================================== live transit
const transitHist = new Map(); let transitPicked = null;
// v2.65 each vehicle's route, and each city's whole network, line by line (gev.js parses the agencies' own route data)
const transitLines = new Map(); // 'mbta:Red' → line { key, op, route, name, short, mode, colour, paths, stops, heads, km }
const transitWait = new Map(); // key → Promise while a line loads
const transitNet = { on: new Set(), loading: new Set(), v: 0, fat: null, fatV: -1, set: null, route: null, routeKey: null, routeFat: null };
const LINE_TTL = 24 * 3600_000;
const lineRef = (L) => ({ layer: 'transit', d: { isLine: true, key: L.key, op: L.op, route: L.route, name: L.name, short: L.short, mode: L.mode, colour: L.colour, paths: L.paths, km: L.km, heads: L.heads } });
/** One route, with its stops: from the cache, or fetched once (both cities' route data change only with the timetable). */
function loadLine(op, route) {
  const key = lineKey(op, route); const have = transitLines.get(key);
  if (have?.stops?.length || (have && op !== 'mbta' && have.paths.length)) return Promise.resolve(have);
  if (transitWait.has(key)) return transitWait.get(key);
  const p = (async () => {
    let L = null;
    if (op === 'mbta') {
      const [j, st] = await Promise.all([getFeed('mbta', mbtaLineUrl(route), { ttl: LINE_TTL, timeout: 20_000 }), getFeed('mbta', mbtaStopsUrl(route), { ttl: LINE_TTL, timeout: 20_000 }).catch(() => null)]);
      L = parseMbtaLines(j).find((x) => x.route === String(route)) ?? null; if (L) L.stops = parseMbtaStops(st);
    } else L = parseUmoLine(await getFeed('umoiq', umoLineUrl(op, route), { ttl: LINE_TTL, timeout: 20_000 }), op);
    if (L) { transitLines.set(key, L); transitNet.v++; }
    return L;
  })().catch(() => null).finally(() => transitWait.delete(key));
  transitWait.set(key, p); return p;
}
/** A city's whole network: Boston in one request (every route's typical shapes), Toronto route by route, four at a time. */
async function loadNetwork(op, vehicles, redraw) {
  if (transitNet.loading.has(op)) return; transitNet.loading.add(op);
  try {
    const routes = networkRoutes(op, vehicles).filter((r) => !transitLines.has(lineKey(op, r)));
    if (op === 'mbta' && routes.length) {
      for (let i = 0; i < routes.length; i += 60) { // keeps each address a sensible length
        try { for (const L of parseMbtaLines(await getFeed('mbta', mbtaLineUrl(routes.slice(i, i + 60)), { ttl: LINE_TTL, timeout: 30_000 }))) if (!transitLines.has(L.key)) transitLines.set(L.key, L); } catch { /* the next batch may still answer */ }
        transitNet.v++; redraw();
      }
    } else {
      let n = 0; const queue = [...routes];
      await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) { await loadLine(op, queue.shift()); if (++n % 8 === 0) redraw(); } }));
    }
  } finally { transitNet.loading.delete(op); transitNet.v++; redraw(); }
}
const transitOps = (d) => [...new Set((d?.vehicles ?? []).map((v) => v.op))];
const routeLen = (L) => (L.km ? `about ${fmtKm(L.km)} end to end` : '—');
export function transitLayer(api) {
  const redraw = () => api.refreshLayer?.('transit', { soft: true });
  if (typeof document !== 'undefined' && !transitLayer.wired) {
    transitLayer.wired = true;
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tr-net],[data-tr-fit],[data-tr-stop]'); if (!t) return;
      if (t.dataset.trNet) {
        const op = t.dataset.trNet; const on = !transitNet.on.has(op);
        if (on) { transitNet.on.add(op); loadNetwork(op, api.state?.data?.transit?.vehicles, redraw); api.toast?.(`Drawing every ${TRANSIT[op]?.label ?? op} line, each in its own colour. Click a line for its page.`); } else transitNet.on.delete(op);
        transitNet.v++; t.setAttribute('aria-pressed', String(on)); t.textContent = on ? 'Hide the whole network' : 'Whole network'; redraw();
        if (on) { const c = TRANSIT[op]; if (c) api.globe?.pointOfView({ lat: c.lat, lng: c.lng, altitude: op === 'mbta' ? 0.012 : 0.006 }, api.reduceMotion ? 0 : 1300); }
      } else if (t.dataset.trFit) { const L = transitLines.get(t.dataset.trFit); if (L) window.gia?.fit?.to(lineRef(L)); }
      else if (t.dataset.trStop) { const [la, ln] = t.dataset.trStop.split(',').map(Number); api.globe?.pointOfView({ lat: la, lng: ln, altitude: 0.00035 }, api.reduceMotion ? 0 : 1100); }
    });
  }
  /** The open vehicle's or line's route (its page fills this in once the route has loaded). */
  const lineHtml = (L, v) => {
    const ahead = v ? stopsAhead(L, v) : [];
    const stops = L.stops ?? [];
    return `<div class="tr-route"><p class="tr-name"><i style="background:${esc(L.colour)}"></i><b>${esc(L.short && L.short !== L.name ? `${L.short} ${L.name}` : L.name)}</b></p>
      ${L.heads?.length ? `<p class="sub">To ${esc(L.heads.slice(0, 2).join(' · '))}</p>` : ''}
      ${api.factsHtml ? api.factsHtml([['Route length', routeLen(L)], ['Stops', stops.length ? String(stops.length) : '—'], ['Out now', `${(api.state?.data?.transit?.vehicles ?? []).filter((x) => x.op === L.op && String(x.route) === L.route).length} vehicles`]]) : ''}
      ${ahead.length ? `<p class="tr-ahead"><b>Next stops</b> ${ahead.map((s) => `<button class="chip" data-tr-stop="${s.lat},${s.lng}">${esc(s.name)} <small>${fmtKm(s.km)}</small></button>`).join('')}</p>` : ''}
      <div class="row"><button class="btn" data-tr-fit="${esc(L.key)}">Whole route</button><button class="btn ghost" data-tr-net="${esc(L.op)}" aria-pressed="${transitNet.on.has(L.op)}">${transitNet.on.has(L.op) ? 'Hide the whole network' : 'Whole network'}</button></div>
      ${stops.length ? `<details class="tr-stops"><summary>All ${stops.length} stops</summary><ol>${stops.map((s) => `<li><button class="linkish" data-tr-stop="${s.lat},${s.lng}">${esc(s.name)}</button></li>`).join('')}</ol></details>` : ''}</div>`;
  };
  return {
    id: 'transit', group: 'live', label: 'Live transit', swatch: '#ffcf6b', on: false, refresh: 30_000, pin: 'bus',
    sources: ['mbta', 'umoiq', 'polyline'],
    legend: Object.entries(MODE_COLOUR).map(([k, c]) => ['bus', MODE_WORD[k], c]),
    options: [{ id: 'city', label: 'City', choices: Object.entries(TRANSIT).map(([k, t]) => [k, t.label]).concat([['all', 'Both']]), value: 'all' }],
    async load(o) {
      const ids = o.city && o.city !== 'all' ? [o.city] : Object.keys(TRANSIT);
      const got = await Promise.all(ids.map(async (k) => {
        try { const j = await getFeed(TRANSIT[k].source, TRANSIT[k].url, { ttl: 20_000, timeout: 15_000 }); return k === 'mbta' ? parseMbta(j) : parseUmo(j, 'ttc'); } catch { return null; }
      }));
      if (got.every((g) => g == null)) throw new Error('Neither transit feed answered');
      const vehicles = got.flat().filter(Boolean); remember(transitHist, vehicles);
      for (const op of transitNet.on) loadNetwork(op, vehicles, redraw); // routes that started running since
      const by = {}; for (const v of vehicles) by[v.mode] = (by[v.mode] ?? 0) + 1;
      return { vehicles, statusNote: `${vehicles.length} vehicles · ${Object.entries(by).map(([m, n]) => `${n} ${MODE_WORD[m].toLowerCase()}`).join(', ')}${got.some((g) => g == null) ? ' · one city did not answer' : ''}` };
    },
    channels(d, ctx) {
      const v = ctx.view; const vs = d.vehicles ?? [];
      const near = v.altitude < 0.6 ? vs.filter((x) => inView(v, x.lat, x.lng)) : [];
      const paths = [];
      for (const x of near) { const h = transitHist.get(x.id); if (h?.length > 1) paths.push({ pts: h.map(([a, b]) => [a, b, 0.00025]), color: MODE_COLOUR[x.mode], stroke: transitPicked === x.id ? 0.5 : 0.18 }); }
      const custom = []; const lines = []; const points = [];
      // the whole network of each city switched on: every line in its agency colour, in one draw call
      const netLines = [...transitLines.values()].filter((L) => transitNet.on.has(L.op));
      if (netLines.length && ctx.fatLines) {
        if (transitNet.fatV !== transitNet.v) {
          const parts = netLines.flatMap((L) => L.paths.map((p) => [L, p]));
          transitNet.fat = ctx.fatLines(parts.map(([L, p]) => ({ pts: p, color: L.colour, width: L.mode === 'bus' ? 1.1 : 2.2, alt: 0.0002 })), { farOpacity: 0.55 });
          transitNet.set = { segs: transitNet.fat.segs, items: parts.map(([L]) => ({ ref: lineRef(L), tip: tip(`${MODE_WORD[L.mode]} ${L.short || L.name}`, L.short && L.short !== L.name ? L.name : 'the whole line') })) };
          transitNet.fatV = transitNet.v;
        }
        custom.push(transitNet.fat); lines.push(transitNet.set);
      }
      // the open vehicle's (or line's) own route, drawn bold, with its stops
      const sel = window.gia?.state?.selected; const sd = sel?.layer === 'transit' ? sel.d : null;
      const L = sd ? transitLines.get(sd.isLine ? sd.key : lineKey(sd.op, sd.route)) : null;
      if (L && ctx.fatLines) {
        if (transitNet.routeKey !== `${L.key}:${transitNet.v}`) { transitNet.routeFat = ctx.fatLines(L.paths.map((p) => ({ pts: p, color: L.colour, width: 4.2, alt: 0.00028 })), { farOpacity: 0.9 }); transitNet.routeKey = `${L.key}:${transitNet.v}`; }
        custom.push(transitNet.routeFat);
        for (const s of L.stops ?? []) points.push({ lat: s.lat, lng: s.lng, alt: 0.00029, r: 0.02, color: '#ffffff', label: v.altitude < 0.012 ? s.name : undefined, tip: tip(s.name, `stop on ${L.short || L.name}`) });
      }
      return {
        particles: [{ color: '#ffcf6b', size: 2, pts: vs.map((x) => ({ lat: x.lat, lng: x.lng, alt: 0.001 })) }],
        points: points.concat(near.slice(0, 900).map((x) => ({ lat: x.lat, lng: x.lng, alt: 0.0003, r: transitPicked === x.id ? 0.08 : 0.035, color: MODE_COLOUR[x.mode], label: v.altitude < 0.03 ? x.route : undefined, tip: tip(`${MODE_WORD[x.mode]} ${x.route}`, `${x.status}${x.kmh != null ? ` · ${x.kmh} km/h` : ''}`), ref: { layer: 'transit', d: x } }))),
        paths, ...(custom.length ? { custom } : {}), ...(lines.length ? { lines } : {}),
        pick: vs.map((x) => ({ lat: x.lat, lng: x.lng, alt: 0.001, ref: { layer: 'transit', d: x } })),
      };
    },
    count: (d) => `${d.vehicles?.length ?? 0} vehicles`,
    describe(x) {
      if (x.isLine) { // a line of the network map
        transitPicked = null; const key = x.key;
        return {
          title: `${MODE_WORD[x.mode]} ${x.short || x.name}`, sub: `${TRANSIT[x.op]?.label ?? x.op} · the whole line`,
          html: `<div id="tr-line" class="tr-line" data-key="${esc(key)}">${lineHtml(transitLines.get(key) ?? x)}</div>`,
          async fill(stillOpen) { const L = await loadLine(x.op, x.route); if (!L || (stillOpen && !stillOpen())) return; const el = document.getElementById('tr-line'); if (el?.dataset.key === key) el.innerHTML = lineHtml(L); redraw(); },
        };
      }
      transitPicked = x.id; const h = transitHist.get(x.id) ?? []; const key = lineKey(x.op, x.route);
      const L0 = transitLines.get(key);
      return {
        title: `${MODE_WORD[x.mode]} ${x.route}`, sub: `${TRANSIT[x.op]?.label ?? x.op} · vehicle ${x.label}`,
        rows: [['Now', x.status || '—'], ['Speed', x.kmh != null ? `${x.kmh} km/h` : 'not reported'], ['Heading', `${compass8(x.hdg)} (${Math.round(x.hdg)}°)`], ['Last report', x.at ? ago(Date.now() - x.at) : '—'], ['Trail', h.length > 1 ? `${h.length} positions since you turned this on (it grows every 30 s)` : 'it grows every 30 s while this stays on']],
        html: `<div id="tr-line" class="tr-line" data-key="${esc(key)}">${L0 ? lineHtml(L0, x) : '<p class="muted">Loading the route it runs…</p>'}</div>`,
        async fill(stillOpen) {
          const L = await loadLine(x.op, x.route); if (stillOpen && !stillOpen()) return;
          const el = document.getElementById('tr-line'); if (el?.dataset.key !== key) return;
          el.innerHTML = L ? lineHtml(L, x) : `<p class="muted">${esc(TRANSIT[x.op]?.label ?? 'The agency')} did not send this route just now. Its trail still shows where it has been.</p>`;
          if (L) redraw();
        },
        probe: [x.lat, x.lng],
      };
    },
    learn: {
      what: 'Every bus, tram, subway train and commuter train in Boston, and every bus and streetcar in Toronto, where it is right now, coloured by kind, with a short trail of where it has been. Click one for its route: the whole line drawn in the agency’s own colour with its stops, where it is heading and the next stops ahead. Whole network draws every line in the city at once; click a line for its page.',
      how: 'Transit agencies put a GPS receiver on each vehicle and publish the positions every few seconds. Boston’s MBTA publishes them on its open V3 API, Toronto’s TTC through Umo (formerly NextBus). The atlas reads both every 30 seconds without a key and keeps the last dozen positions of each vehicle for its trail. Routes come from the same services: the MBTA’s route patterns (the shape of each route’s typical trip) and stops, and Umo’s route configuration (each route’s path, stops and colour). Toronto’s subway publishes no positions.',
      try: 'Zoom into downtown Boston at rush hour and click a Green Line tram: its whole line lights up in green with every stop. Then press Whole network and see how the city’s lines fit together.',
      refs: ['mbta', 'umoiq', 'polyline'],
    },
  };
}

// ================================================================== bike share
export function bikeLayer(api) {
  return {
    id: 'bikeshare', group: 'places', label: 'Bike share', swatch: '#7ef0a0', on: false, refresh: 90_000, pin: 'bike', viewDependent: true, reloadOnView: true,
    sources: ['gbfs'],
    legend: [['bike', 'Plenty of bikes', '#7ef0a0'], ['bike', 'Fewer than 3', '#ffcf6b'], ['bike', 'Empty', '#ff6b5e'], ['bike', 'Closed', '#7d8796']],
    options: [{ id: 'sys', label: 'City', choices: [['near', 'Nearest to the view']].concat(Object.entries(BIKES).map(([k, b]) => [k, b.label])), value: 'near' }],
    async load(o, ctx) {
      const v = ctx?.view ?? api.view();
      const near = nearestBikes(v.lat, v.lng); const sys = o.sys && o.sys !== 'near' ? o.sys : near.id;
      const u = bikeUrls(sys);
      const [info, status] = await Promise.all([getFeed('gbfs', u.info, { ttl: 6 * 3600_000 }), getFeed('gbfs', u.status, { ttl: 60_000 })]);
      const stations = joinGbfs(info, status);
      const bikes = stations.reduce((a, s) => a + s.bikes, 0);
      return { sys, stations, statusNote: `${BIKES[sys].label}: ${stations.length} stations, ${bikes.toLocaleString('en')} bikes free${o.sys === 'near' && near.km > 300 ? ` · the nearest city with live bike share, ${Math.round(near.km)} km away` : ''}` };
    },
    channels(d, ctx) {
      const v = ctx.view; const ss = d.stations ?? [];
      const near = v.altitude < 0.5 ? ss.filter((s) => inView(v, s.lat, s.lng)) : [];
      return {
        particles: [{ color: '#7ef0a0', size: 1.6, pts: ss.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.001 })) }],
        points: near.slice(0, 1200).map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.0003, r: 0.03 + Math.min(0.05, s.bikes / 600), color: bikeColour(s), label: v.altitude < 0.02 ? String(s.bikes) : undefined, tip: tip(s.name, `${s.bikes} bikes${s.ebikes ? ` (${s.ebikes} electric)` : ''} · ${s.docks} free docks`), ref: { layer: 'bikeshare', d: { ...s, sys: d.sys } } })),
        pick: ss.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.001, ref: { layer: 'bikeshare', d: { ...s, sys: d.sys } } })),
      };
    },
    count: (d) => `${d.stations?.length ?? 0} stations`,
    describe(s) {
      const cap = s.cap || s.bikes + s.docks; const pct = cap ? Math.round((100 * s.bikes) / cap) : 0;
      return {
        title: s.name, sub: BIKES[s.sys]?.label ?? 'Bike share',
        html: `<div class="bikebar" role="img" aria-label="${s.bikes} bikes and ${s.docks} free docks"><i style="width:${pct}%"></i></div>`,
        rows: [['Bikes free', `${s.bikes}${s.ebikes ? ` (${s.ebikes} electric)` : ''}`], ['Free docks', String(s.docks)], ['Size', cap ? `${cap} docks` : '—'], ['Open', s.renting ? 'yes' : 'not renting now'], ['Last report', s.at ? ago(Date.now() - s.at) : '—']],
        probe: [s.lat, s.lng],
      };
    },
    learn: {
      what: 'Bike-share stations in nine cities (New York, Chicago, the San Francisco Bay, Washington, Boston, Portland, Columbus, Toronto and Paris), coloured by how many bikes are free now: green plenty, amber fewer than three, red empty. Click one for bikes, electric bikes and free docks.',
      how: 'Bike-share systems publish their stations and live counts in the General Bikeshare Feed Specification (GBFS), an open standard. The atlas reads the system nearest the middle of your view and refreshes it every 90 seconds. The counts are what each dock last reported, usually within a minute or two.',
      try: 'Look at Manhattan at 9 in the morning and again at 6 in the evening (New York time): bikes pile up in Midtown in the morning and drain back out at night.',
      refs: ['gbfs'],
    },
  };
}

// ================================================================== drawings and the route (one layer draws both)
const DKEY = 'global-intelligence-atlas-drawings';
const draw = { shapes: store.get(DKEY, []).filter((s) => s && Array.isArray(s.pts)), kind: null, color: DRAW_COLOURS[0], pts: [] };
const route = { a: null, b: null, profile: 'car', res: null, err: null, flying: false };
const saveShapes = () => store.set(DKEY, draw.shapes);
const fat = { key: '', obj: null };
export function drawingsLayer() {
  return {
    id: 'drawings', group: 'places', label: 'My drawings and routes', swatch: '#ffcf6b', on: false, pinless: true, viewDependent: true,
    sources: ['osrm', 'osm'],
    async load() { return { n: draw.shapes.length }; },
    channels(d, ctx) {
      const out = { polygons: [], points: [], labels: [], rings: [], custom: [] };
      // keep everything just above the ground and below the camera: heights are in globe radii (0.001 = 6.4 km)
      const eye = ctx?.view?.altitude ?? ctx?.pov?.altitude ?? 1; const LIFT = Math.min(0.0035, Math.max(0.000012, eye * 0.04)); const bucket = Math.round(Math.log2(LIFT) * 2);
      // lines are drawn a fixed number of pixels wide at every zoom (fatlines.js), so a street route shows as well as a long one
      const fl = []; const line = (pts, color, w = 1.5) => fl.push({ pts: pts.map(([a, b]) => [a, b]), color, width: w * 2.4, alt: LIFT });
      for (const s of draw.shapes) {
        if (s.hidden || !s.pts.length) continue;
        const t = tip(s.name, shapeFacts(s));
        if (s.kind === 'area' && s.pts.length >= 3) {
          const ring = [...s.pts, s.pts[0]].map(([a, b]) => [b, a]);
          out.polygons.push({ geometry: { type: 'Polygon', coordinates: [ring] }, cap: `${s.color}33`, side: `${s.color}11`, stroke: s.color, alt: LIFT * 0.6, tip: t });
        }
        if (s.kind === 'line') line(s.pts, s.color, 1.4);
        if (s.kind === 'area' && s.pts.length >= 3) line([...s.pts, s.pts[0]], s.color, 1);
        const [la, lo] = s.kind === 'area' ? centroid(s.pts) : s.pts[s.kind === 'line' ? Math.floor(s.pts.length / 2) : 0];
        out.points.push({ lat: la, lng: lo, alt: LIFT * 1.2, r: s.kind === 'pin' ? 0.2 : 0.08, color: s.color, label: s.name, tip: t });
      }
      if (draw.kind && draw.pts.length) {
        const p = draw.kind === 'area' && draw.pts.length > 2 ? [...draw.pts, draw.pts[0]] : draw.pts;
        if (p.length > 1) line(p, draw.color, 1);
        for (const [a, b] of draw.pts) out.points.push({ lat: a, lng: b, alt: LIFT * 1.2, r: 0.07, color: draw.color });
      }
      if (route.res) {
        line(route.res.pts, '#06121f', 2.4); line(route.res.pts, '#5fe3ff', 1.4);
      }
      for (const [k, p] of [['A', route.a], ['B', route.b]]) if (p) {
        out.points.push({ lat: p[0], lng: p[1], alt: LIFT * 1.3, r: 0.18, color: k === 'A' ? '#7ef0a0' : '#ff7a90', label: k, tip: tip(k === 'A' ? 'Start' : 'Finish') });
        out.rings.push({ lat: p[0], lng: p[1], color: k === 'A' ? '#7ef0a0' : '#ff7a90', maxR: 0.9, speed: 0.6, period: 1400 });
      }
      const key = bucket + JSON.stringify(fl.map((l) => [l.color, l.pts.length, l.pts[0], l.pts[l.pts.length - 1]]));
      if (key !== fat.key) { fat.obj?.obj?.geometry?.dispose?.(); fat.obj = fl.length && ctx?.fatLines ? ctx.fatLines(fl, { opacity: 0.95 }) : null; fat.key = key; }
      if (fat.obj) out.custom.push(fat.obj);
      return out;
    },
    count: () => `${draw.shapes.length} drawings`,
    learn: { what: 'What you draw with Tools → Draw (areas, lines and pins, kept on this device) and the route from Tools → Directions.', how: 'Areas and lengths are measured on a sphere of the Earth’s mean radius (6,371 km). Routes come from OSRM on the FOSSGIS servers that openstreetmap.org uses, over OpenStreetMap roads and paths.', try: 'Draw the outline of your town, then ask for directions across it and fly the route.', refs: ['osrm', 'osm'] },
  };
}
function centroid(pts) { let a = 0; let b = 0; for (const [x, y] of pts) { a += x; b += y; } return [a / pts.length, b / pts.length]; }

// ================================================================== the tools (Directions, Draw, Contacts, Detection)
export function installGev(x) {
  const { $, shell, toast, globe, state } = x;
  const g = (n, c) => glyphSvg(n, c, 22);
  const ensure = () => { if (!state.on.has('drawings')) x.toggleLayer('drawings', true); else x.refreshLayer('drawings', { soft: true }); };
  const redraw = () => x.refreshLayer('drawings', { soft: true });
  const setTap = (fn) => { state.groundTap = fn; const el = $('#globe'); if (el) el.style.cursor = fn ? 'crosshair' : ''; };
  const back = '<p class="row"><button class="btn ghost" data-wc-back="1">Back to Tools</button></p>';

  // ---------------------------------------------------------------- directions
  function directions() {
    ensure();
    setTap((lat, lng) => {
      if (!route.a || (route.a && route.b)) { route.a = [lat, lng]; route.b = null; route.res = null; route.err = null; }
      else { route.b = [lat, lng]; fetchRoute(); }
      redraw(); directions();
    });
    const r = route.res; const which = !route.a || route.b ? 'A, the start' : 'B, the finish';
    const steps = r ? r.steps.map((s, i) => `<li><button class="linklike" data-route-step="${i}">${esc(s.text)}</button><small>${s.km > 0.005 ? fmtKm(s.km) : ''}</small></li>`).join('') : '';
    shell.show('tools', 'Directions', `
      <div class="seg" role="radiogroup" aria-label="Travel by">${Object.entries(PROFILES).map(([k, p]) => `<button role="radio" aria-checked="${route.profile === k}" data-route-profile="${k}">${p.label}</button>`).join('')}</div>
      <p class="gev-hint">${route.a && route.b && !r && !route.err ? 'Finding the way…' : `Click the globe for <b>${which}</b>.`}</p>
      ${route.err ? `<p class="warn">${esc(route.err)}</p>` : ''}
      ${r ? `<div class="route-sum"><b>${fmtKm(r.km)}</b><span>${fmtMin(r.s)} ${PROFILES[route.profile].label.toLowerCase() === 'drive' ? 'by car' : route.profile === 'foot' ? 'on foot' : 'by bike'}</span></div>
        <p class="row"><button class="btn" data-route-fly="1">${route.flying ? 'Stop' : 'Fly the route'}</button><button class="btn ghost" data-route-save="1">Keep as a drawing</button><button class="btn ghost" data-route-clear="1">Clear</button></p>
        <ol class="route-steps">${steps}</ol>` : route.a ? '<p class="row"><button class="btn ghost" data-route-clear="1">Clear</button></p>' : ''}
      <p class="muted">Routes: OSRM on the FOSSGIS servers, over OpenStreetMap (© OpenStreetMap contributors, ODbL). Times are typical, without live traffic.</p>${back}`, 'tool:directions');
  }
  async function fetchRoute() {
    const want = `${route.profile}|${route.a}|${route.b}`;
    try {
      const j = await getFeed('osrm', routeUrl(route.profile, route.a, route.b), { ttl: 3600_000, timeout: 20_000, proxy: false });
      if (want !== `${route.profile}|${route.a}|${route.b}`) return;
      route.res = parseRoute(j); route.err = null;
      // frame the whole route
      const la = route.res.pts.map((p) => p[0]); const lo = route.res.pts.map((p) => p[1]);
      const c = [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2];
      const span = Math.max(...route.res.pts.map(([a, b]) => distKm(c[0], c[1], a, b)), 0.3);
      globe.pointOfView({ lat: c[0], lng: c[1], altitude: Math.min(1.5, Math.max(0.0025, span / 2600)) }, x.reduceMotion ? 0 : 1200);
    } catch (e) { route.res = null; route.err = e?.message?.startsWith('There is') ? e.message : 'The routing service did not answer. Try again in a moment.'; }
    redraw(); if (shell.isOpen('tool:directions')) directions();
  }
  // a real street-level photo at a turn (Panoramax, open and keyless), or a plain note that there is none
  async function stepPhoto(li, s) {
    if (!li || li.querySelector('.step-photo')) return;
    const box = document.createElement('div'); box.className = 'step-photo'; box.textContent = 'Looking for a street-level photo here…'; li.appendChild(box);
    try {
      const dd = 0.0015; const j = await getFeed('panoramax', `https://api.panoramax.xyz/api/search?bbox=${s.lng - dd},${s.lat - dd},${s.lng + dd},${s.lat + dd}&limit=1`, { ttl: 3600_000 });
      const ok = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : ''); // v2.45 https only
      const f = (j.features ?? []).find((z) => ok(z.assets?.thumb?.href));
      box.innerHTML = f ? `<a href="${esc(ok(f.assets.hd?.href) || ok(f.assets.thumb.href))}" target="_blank" rel="noopener"><img src="${esc(f.assets.thumb.href)}" alt="Street-level photo at this turn" loading="lazy" data-fallback="hide"/></a><small class="muted">Panoramax contributors, CC BY-SA</small>` : '<small class="muted">No street-level photo has been taken at this turn yet.</small>';
    } catch { box.innerHTML = '<small class="muted">Street-level photos did not load.</small>'; }
  }
  let flyTimer = null;
  function flyRoute() {
    if (route.flying || !route.res) { route.flying = false; clearInterval(flyTimer); return directions(); }
    const pts = alongLine(route.res.pts, 90); let i = 0; route.flying = true;
    const alt = Math.min(0.08, Math.max(0.006, route.res.km / 2500));
    globe.pointOfView({ lat: pts[0].lat, lng: pts[0].lng, altitude: alt }, x.reduceMotion ? 0 : 1200);
    clearInterval(flyTimer);
    flyTimer = setInterval(() => {
      if (!route.flying || ++i >= pts.length) { route.flying = false; clearInterval(flyTimer); if (shell.isOpen('tool:directions')) directions(); return; }
      globe.pointOfView({ lat: pts[i].lat, lng: pts[i].lng, altitude: alt }, 140);
    }, x.reduceMotion ? 400 : 150);
    directions();
  }

  // ---------------------------------------------------------------- draw
  function drawPanel() {
    ensure();
    setTap(draw.kind ? (lat, lng) => {
      draw.pts.push([lat, lng]);
      if (draw.kind === 'pin') return finish();
      redraw(); drawPanel();
    } : null);
    const rows = draw.shapes.map((s) => `<li class="shape-row"><i class="sw" style="--c:${s.color}"></i><input aria-label="Name of ${esc(s.name)}" data-shape-name="${s.id}" value="${esc(s.name)}" maxlength="60"/><small>${esc(shapeFacts(s))}</small>
      <span class="shape-act"><button class="btn ghost" data-shape-fly="${s.id}">Go</button><button class="btn ghost" data-shape-hide="${s.id}" aria-pressed="${!!s.hidden}">${s.hidden ? 'Show' : 'Hide'}</button><button class="btn ghost" data-shape-del="${s.id}" aria-label="Delete ${esc(s.name)}">Delete</button></span></li>`).join('');
    shell.show('tools', 'Draw', `
      <div class="seg" role="radiogroup" aria-label="Shape">${[['area', 'Area'], ['line', 'Line'], ['pin', 'Pin']].map(([k, l]) => `<button role="radio" aria-checked="${draw.kind === k}" data-draw-kind="${k}">${l}</button>`).join('')}</div>
      <div class="swatches" role="radiogroup" aria-label="Colour">${DRAW_COLOURS.map((c) => `<button role="radio" aria-checked="${draw.color === c}" data-draw-colour="${c}" style="--c:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
      <p class="gev-hint">${!draw.kind ? 'Choose Area, Line or Pin, then click the globe.' : draw.kind === 'pin' ? 'Click the globe where the pin goes.' : `Click each corner${draw.pts.length ? ` (${draw.pts.length} so far)` : ''}, then Finish or press Enter.`}</p>
      ${draw.kind && draw.kind !== 'pin' ? `<p class="row"><button class="btn" data-draw-finish="1" ${draw.pts.length < (draw.kind === 'area' ? 3 : 2) ? 'disabled' : ''}>Finish</button><button class="btn ghost" data-draw-undo="1" ${draw.pts.length ? '' : 'disabled'}>Undo point</button><button class="btn ghost" data-draw-cancel="1">Cancel</button></p>` : ''}
      <h4>Your drawings</h4>${rows ? `<ul class="shapes">${rows}</ul>` : '<p class="muted">Nothing drawn yet. Drawings stay on this device.</p>'}
      <p class="row"><button class="btn ghost" data-draw-export="1" ${draw.shapes.length ? '' : 'disabled'}>Save as GeoJSON</button><label class="btn ghost filebtn">Open GeoJSON<input type="file" accept=".geojson,.json,application/geo+json,application/json" data-draw-import="1" hidden/></label>${draw.shapes.length ? '<button class="btn ghost" data-draw-clear="1">Clear all</button>' : ''}</p>${back}`, 'tool:draw');
  }
  function finish() {
    const need = draw.kind === 'area' ? 3 : draw.kind === 'line' ? 2 : 1;
    if (draw.pts.length >= need) {
      const n = draw.shapes.filter((s) => s.kind === draw.kind).length + 1;
      draw.shapes.push({ id: `s${Date.now()}`, kind: draw.kind, name: `${draw.kind === 'area' ? 'Area' : draw.kind === 'line' ? 'Line' : 'Pin'} ${n}`, color: draw.color, pts: draw.pts, hidden: false });
      saveShapes();
    }
    draw.pts = []; redraw(); drawPanel();
  }

  // ---------------------------------------------------------------- contacts
  let roster = []; let cursor = -1;
  function allPicks() {
    const out = [];
    for (const id of Object.keys(TRACKABLE)) { if (!state.on.has(id)) continue; const ch = state.chan[id]; for (const p of ch?.pick ?? ch?.points ?? []) if (p.ref) out.push(p); }
    return out;
  }
  function contactsPanel() {
    const v = x.view(); roster = contacts(allPicks(), v.lat, v.lng, 250, 80);
    const on = Object.keys(TRACKABLE).filter((k) => state.on.has(k));
    const rows = roster.map((c, i) => `<li><button class="contact${i === cursor ? ' on' : ''}" data-contact="${i}"><b>${esc(tagOf(c.ref.layer, c.ref.d))}</b><span>${esc(TRACKABLE[c.ref.layer])}</span><small>${fmtKm(c.km)} ${compass8(c.brg)}</small></button></li>`).join('');
    shell.show('tools', 'Contacts', `
      <p class="gev-hint">Everything tracked within 250 km of the middle of the view, nearest first. Press <kbd>N</kbd> for the next one.</p>
      ${on.length ? '' : '<p class="warn">Turn on Live flights, Ships, Satellites or Live transit to see contacts.</p>'}
      <p class="row"><button class="btn ghost" data-contact-refresh="1">Look again here</button><span class="muted">${roster.length} contacts</span></p>
      <ol class="contacts">${rows}</ol>${back}`, 'tool:contacts');
  }
  function goContact(i) {
    if (!roster.length) { const v = x.view(); roster = contacts(allPicks(), v.lat, v.lng, 250, 80); }
    if (!roster.length) return toast('No tracked contacts within 250 km. Turn on Live flights or Ships, or move the view.');
    cursor = ((i % roster.length) + roster.length) % roster.length; const c = roster[cursor];
    globe.pointOfView({ lat: c.lat, lng: c.lng, altitude: Math.min(state.pov.altitude, 0.25) }, x.reduceMotion ? 0 : 900);
    x.select(c.ref);
    if (shell.isOpen('tool:contacts')) document.querySelectorAll('[data-contact]').forEach((b) => b.classList.toggle('on', Number(b.dataset.contact) === cursor));
  }

  // ---------------------------------------------------------------- detection boxes
  const det = { on: false, cv: null, raf: 0, last: 0 };
  function detect(on = !det.on) {
    det.on = on; document.body.classList.toggle('detect-on', on);
    document.querySelectorAll('[data-gev="detect"]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (on) {
      if (!det.cv) { det.cv = document.createElement('canvas'); det.cv.id = 'detect'; det.cv.setAttribute('aria-hidden', 'true'); ($('#globe')?.parentElement ?? document.body).appendChild(det.cv); }
      det.cv.hidden = false; const tick = (t) => { if (!det.on) return; if (t - det.last > 80) { det.last = t; paintDetect(); } det.raf = requestAnimationFrame(tick); }; det.raf = requestAnimationFrame(tick);
    } else { cancelAnimationFrame(det.raf); if (det.cv) det.cv.hidden = true; }
  }
  function paintDetect() {
    const cv = det.cv; const host = $('#globe'); if (!cv || !host) return;
    const w = host.clientWidth; const h = host.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const v = state.pov; const boxes = [];
    for (const id of state.on) {
      const ch = state.chan[id]; const src = ch?.points?.length ? ch.points : ch?.pick ?? [];
      for (let i = 0; i < src.length && boxes.length < 2400; i++) {
        const p = src[i]; if (!p?.ref || !Number.isFinite(p.lat)) continue;
        if (!facing(v.lat, v.lng, v.altitude, p.lat, p.lng)) continue;
        const s = globe.getScreenCoords(p.lat, p.lng, p.alt ?? 0.002); if (!s || s.x < 0 || s.y < 0 || s.x > w || s.y > h) continue;
        boxes.push({ x: s.x, y: s.y, d: Math.hypot(s.x - w / 2, s.y - h / 2), layer: p.ref.layer, ref: p.ref, color: p.color });
      }
    }
    boxes.sort((a, b) => a.d - b.d);
    // nearest the middle first, but never two boxes closer than 44 px, so they spread over the view instead of piling up
    const show = []; const cell = new Map(); const G = 44;
    for (const bx of boxes) {
      if (show.length >= 70) break;
      const gx = Math.floor(bx.x / G); const gy = Math.floor(bx.y / G); let clash = false;
      for (let i = -1; i <= 1 && !clash; i++) for (let j = -1; j <= 1 && !clash; j++) for (const o of cell.get(`${gx + i},${gy + j}`) ?? []) if (Math.hypot(o.x - bx.x, o.y - bx.y) < G) { clash = true; break; }
      if (clash) continue;
      show.push(bx); const k = `${gx},${gy}`; cell.set(k, [...(cell.get(k) ?? []), bx]);
    }
    const col = getComputedStyle(document.body).getPropertyValue('--detect').trim() || '#7dffb2';
    c.lineWidth = 1.25; c.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'; c.textBaseline = 'bottom';
    const t = performance.now();
    const labelled = [];
    for (const [k, b] of show.entries()) {
      const r = 9 + 3 * Math.max(0, 1 - b.d / 500); const q = r * 0.45; const lc = TRACKABLE[b.layer] ? col : (b.color || col);
      c.strokeStyle = lc; c.globalAlpha = 0.9;
      c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const cx = b.x + sx * r; const cy = b.y + sy * r; c.moveTo(cx, cy - sy * q); c.lineTo(cx, cy); c.lineTo(cx - sx * q, cy); }
      c.stroke();
      const free = k < 28 && !labelled.some((o) => Math.abs(o.x - b.x) < 120 && Math.abs(o.y - b.y) < 34); if (free) labelled.push(b);
      if (free) { const tag = tagOf(b.layer, b.ref.d); c.fillStyle = lc; c.globalAlpha = 0.95; c.fillText(tag.toUpperCase(), b.x + r + 3, b.y - r + 9); c.globalAlpha = 0.55; c.fillText(`${b.layer.toUpperCase()}-${String(k + 1).padStart(2, '0')}`, b.x + r + 3, b.y - r + 20); }
    }
    // the centre reticle and a sweeping line, with the counts
    c.globalAlpha = 0.5; c.strokeStyle = col; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, Math.PI * 2); c.moveTo(w / 2 - 40, h / 2); c.lineTo(w / 2 - 30, h / 2); c.moveTo(w / 2 + 30, h / 2); c.lineTo(w / 2 + 40, h / 2); c.moveTo(w / 2, h / 2 - 40); c.lineTo(w / 2, h / 2 - 30); c.moveTo(w / 2, h / 2 + 30); c.lineTo(w / 2, h / 2 + 40); c.stroke();
    if (!x.reduceMotion) { const y = ((t / 18) % (h + 40)) - 20; const gr = c.createLinearGradient(0, y - 30, 0, y); gr.addColorStop(0, 'rgba(125,255,178,0)'); gr.addColorStop(1, 'rgba(125,255,178,0.10)'); c.globalAlpha = 1; c.fillStyle = gr; c.fillRect(0, y - 30, w, 30); }
    c.globalAlpha = 0.85; c.fillStyle = col; c.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'; c.textBaseline = 'bottom';
    c.fillText(`TRACKS ${boxes.length}  ·  BOXED ${show.length}  ·  ${Math.abs(v.lat).toFixed(2)}${v.lat >= 0 ? 'N' : 'S'} ${Math.abs(v.lng).toFixed(2)}${v.lng >= 0 ? 'E' : 'W'}`, 14, h - 14);
    c.globalAlpha = 1;
    det.count = boxes.length; det.boxed = show.length;
  }

  // ---------------------------------------------------------------- events
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-gev],[data-radio-play],[data-route-profile],[data-route-fly],[data-route-clear],[data-route-save],[data-route-step],[data-draw-kind],[data-draw-colour],[data-draw-finish],[data-draw-undo],[data-draw-cancel],[data-draw-export],[data-draw-clear],[data-shape-fly],[data-shape-hide],[data-shape-del],[data-contact],[data-contact-refresh]');
    if (!t) return; const d = t.dataset;
    if (d.gev === 'directions') directions();
    else if (d.gev === 'draw') drawPanel();
    else if (d.gev === 'contacts') contactsPanel();
    else if (d.gev === 'detect') detect();
    else if (d.gev === 'radio') { if (!state.on.has('worldradio')) x.toggleLayer('worldradio', true); toast('World radio is on: click a station on the globe to listen'); }
    else if (d.radioPlay) { const s = radio.list.find((z) => z.id === d.radioPlay) ?? radio.station; if (!s) return; if (radio.playing && radio.station?.id === s.id) stopRadio(); else play(s); x.refreshLayer('worldradio', { soft: true }); }
    else if (d.routeProfile) { route.profile = d.routeProfile; route.res = null; if (route.a && route.b) fetchRoute(); directions(); }
    else if (d.routeFly) flyRoute();
    else if (d.routeClear) { route.a = route.b = route.res = route.err = null; route.flying = false; redraw(); directions(); }
    else if (d.routeSave && route.res) { draw.shapes.push({ id: `s${Date.now()}`, kind: 'line', name: `${PROFILES[route.profile].label} ${fmtKm(route.res.km)}`, color: '#5fe3ff', pts: route.res.pts.filter((_, i, a) => i % Math.ceil(a.length / 400) === 0 || i === a.length - 1), hidden: false }); saveShapes(); toast('Kept under Tools → Draw'); redraw(); }
    else if (d.routeStep != null) { const s = route.res?.steps[Number(d.routeStep)]; if (s) { globe.pointOfView({ lat: s.lat, lng: s.lng, altitude: 0.004 }, x.reduceMotion ? 0 : 900); stepPhoto(t.closest('li'), s); } }
    else if (d.drawKind) { draw.kind = draw.kind === d.drawKind ? null : d.drawKind; draw.pts = []; drawPanel(); }
    else if (d.drawColour) { draw.color = d.drawColour; drawPanel(); }
    else if (d.drawFinish) finish();
    else if (d.drawUndo) { draw.pts.pop(); redraw(); drawPanel(); }
    else if (d.drawCancel) { draw.kind = null; draw.pts = []; redraw(); drawPanel(); }
    else if (d.drawExport) { const blob = new Blob([JSON.stringify(toGeoJSON(draw.shapes), null, 1)], { type: 'application/geo+json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'atlas-drawings.geojson'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    else if (d.drawClear) { draw.shapes = []; saveShapes(); redraw(); drawPanel(); }
    else if (d.shapeFly) { const s = draw.shapes.find((z) => z.id === d.shapeFly); if (s) { const [la, lo] = centroid(s.pts); const span = Math.max(...s.pts.map(([a, b]) => distKm(la, lo, a, b)), 1); globe.pointOfView({ lat: la, lng: lo, altitude: Math.min(2, Math.max(0.01, span / 2500)) }, x.reduceMotion ? 0 : 1200); } }
    else if (d.shapeHide) { const s = draw.shapes.find((z) => z.id === d.shapeHide); if (s) { s.hidden = !s.hidden; saveShapes(); redraw(); drawPanel(); } }
    else if (d.shapeDel) { draw.shapes = draw.shapes.filter((z) => z.id !== d.shapeDel); saveShapes(); redraw(); drawPanel(); }
    else if (d.contact != null) goContact(Number(d.contact));
    else if (d.contactRefresh) { cursor = -1; contactsPanel(); }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches?.('[data-shape-name]')) { const s = draw.shapes.find((z) => z.id === t.dataset.shapeName); if (s) { s.name = t.value.trim().slice(0, 60) || s.name; saveShapes(); redraw(); } }
    if (t.matches?.('[data-draw-import]') && t.files?.[0]) {
      try { const got = fromGeoJSON(JSON.parse(await t.files[0].text())); if (!got.length) throw new Error('nothing'); draw.shapes.push(...got); saveShapes(); redraw(); drawPanel(); toast(`Opened ${got.length} shape${got.length === 1 ? '' : 's'}`); } catch { toast('That file has no points, lines or areas the atlas can read.'); }
    }
  });
  let tuneT = null;
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.matches?.('[data-radio-tuner]')) return;
    const i = tunerIndex(Number(t.value) / Math.max(1, Number(t.max)), radio.tuner.length); const s = radio.tuner[i]; if (!s) return;
    const m = document.getElementById('tuner-mhz'); if (m) m.textContent = dialMHz(i, radio.tuner.length);
    t.setAttribute('aria-valuetext', s.name);
    clearTimeout(tuneT);
    tuneT = setTimeout(() => {
      const was = radio.playing;
      globe.pointOfView({ lat: s.lat, lng: s.lng, altitude: Math.min(state.pov.altitude, 0.6) }, x.reduceMotion ? 0 : 700);
      x.select({ layer: 'worldradio', d: s });
      if (was) play(s);
      requestAnimationFrame(() => document.querySelector('[data-radio-tuner]')?.focus());
    }, 260);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'd' || e.key === 'D') detect();
    else if (e.key === 'n' || e.key === 'N') goContact(cursor + 1);
    else if (e.key === 'Enter' && draw.kind && draw.kind !== 'pin' && shell.isOpen('tool:draw')) finish();
  });
  // a tap tool ends when its panel is left
  const mo = new MutationObserver(() => { if (state.groundTap && !shell.isOpen('tool:directions') && !shell.isOpen('tool:draw') && !shell.isOpen('tool:impact') && !shell.isOpen('tool:outbreak')) { setTap(null); if (route.flying) { route.flying = false; clearInterval(flyTimer); } } });
  const title = document.getElementById('drawer-title'); if (title) mo.observe(title, { childList: true, characterData: true, subtree: true });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  return { directions, draw: drawPanel, contacts: contactsPanel, nextContact: () => goContact(cursor + 1), detect, detectCount: () => det.count ?? 0, radio, route, shapes: () => draw.shapes, stopRadio };
}
