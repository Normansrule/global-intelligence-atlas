// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: offline mode, part 3, what you see. When the internet goes (a dropped connection,
// a blocked network or the whole world's), the atlas keeps going on what is on the device:
//  • an "Offline" chip in the top bar, a toast when it changes, and each layer saying how old its saved copy is;
//  • back online: every layer that is on refreshes by itself;
//  • the Offline kit (Tools, or click the chip): what works with no internet, what this device has saved and how
//    old it is, "Save everything for offline" (every bundled dataset, texture and page, through sw.js), and
//    "Where am I", worked out on the device alone: GPS position, the nearest city and airport, sunrise, sunset and
//    dusk, the Moon, which planets are up and when the space station next flies over.
import { onNet, isOffline, listSaved, clearSaved, ago, probe, saveDigest, loadDigest } from './lastknown.js';
import { SOURCES } from './sources.js';
import { haversineKm, bearingDeg, moonState, fmtLat, fmtLng, localSolarTime } from './astro.js';
import { cities, airports } from './citydetail.js';

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const compass = (deg) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
const mb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(n >= 10 * 1048576 ? 0 : 1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const hhmm = (d) => (d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—');
const WORKS = [
  ['The globe', 'day and night lit from the real Sun, borders, relief, the night-time lights'],
  ['Satellites', 'every orbit worked out on the device, from the last orbits it saw or the bundled snapshot'],
  ['Sun, Moon and planets', 'where they are, eclipses, the Moon’s phase and tides'],
  ['Countries, cities, airports, landmarks', 'their pages from the bundled data'],
  ['Search', 'every bundled place, airport, port and layer'],
  ['Tools', 'measure, time machine, tours, the quiz, saved views, pictures'],
  ['Last known', 'every feed you have opened, with its age: quakes, storms, fires, news, launches'],
  ['Lessons and the fluid lab', 'the Learn pages and the simulations'],
  // v2.25: what was added since offline mode first shipped (v2.14)
  ['Space', 'the solar system, every planet and moon, the small worlds and their real shapes, worked out on the device; close-up maps for the parts you have looked at'],
  ['City close-ups', 'the buildings, roads and terrain of places you have already visited up close'],
  ['Dock with the ISS', 'the whole simulator, with the station placed from the saved or bundled orbits'],
  ['Live watch layers', 'the last saved hurricane forecasts, wildfire outlines, restricted airspace, GPS interference (up to a week old) and lightning (up to a day old), each with its age'],
  // v2.81
  ['The Atlas book', 'the whole atlas as a book to print or keep as a PDF: maps, every country, cities, the sky, the Moon, finding your way'],
  ['Country pages', 'capital, people, area, languages, money and neighbours for every country, from the bundled facts'],
  ['The satellite map', 'once saved: the whole world from NASA satellites, and the areas you saved in detail'],
];
// v2.81 Save today's world: every live layer is loaded once (so the device keeps its copy) except the ones that are
// stale within the hour or far too big to keep: planes, ships and the camera lists.
const SKIP_SAVE = /^(aircraft|ships|cameras|webcams|worldcams|alpr|radar|traffic|transit|bikes|homes|replay|trails|flightwatch)$/; // replay moves the clock
const KIND_OF = [[/quake|seism/i, 'quake'], [/cyclone|hurricane|typhoon|storm|tropical/i, 'storm'], [/volcan/i, 'volcano'], [/fire|firms|burn/i, 'fire'], [/flood/i, 'flood'], [/launch|rocket/i, 'launch'], [/alert|warning|gdacs|emergenc/i, 'alert'], [/ice|snow/i, 'ice']];
const kindOf = (s) => (KIND_OF.find(([re]) => re.test(s)) ?? [null, 'other'])[1];
const itemsOf = (d) => (Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.features) ? d.features : Array.isArray(d?.list) ? d.list : []);
const timeOf = (x) => { const p = x?.properties ?? x ?? {}; const v = p.time ?? p.t ?? p.date ?? p.when ?? p.net ?? p.updated; const t = typeof v === 'number' ? v : Date.parse(v); return Number.isFinite(t) ? t : undefined; };
// GIBS true colour for the saved satellite map: NOAA-20 (Suomi NPP stopped on 2 November 2026), two days back so the
// whole world has been imaged; tiles are 256 px in Web Mercator (EPSG:3857), zoom 0 to 9.
const GIBS = (day, z, x, y) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${day}/GoogleMapsCompatible_Level9/${z}/${y}/${x}.jpg`;
const tileOf = (lat, lng, z) => { const n = 2 ** z; const r = Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180; return [Math.floor(((lng + 180) / 360) * n) % n, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)]; };

export function installOffline(api) {
  const { $, esc, toast, openNotes, state } = api;
  // styles in their own file (no inline styles: the security update's content policy)
  if (!document.querySelector('link[data-offline-css]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/offline.css'; l.dataset.offlineCss = '1'; document.head.append(l);
  }

  // ---------------------------------------------------------------- the chip
  const chip = document.createElement('button');
  chip.id = 'offline-chip'; chip.className = 'chipbtn offb'; chip.hidden = true; chip.type = 'button';
  chip.title = 'No internet. The atlas is showing what this device saved. Click for the Offline kit.';
  chip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19" r="1.2"/><path d="M3 3l18 18"/></svg><span>Offline</span>';
  chip.addEventListener('click', () => openKit());
  const bar = document.querySelector('.top-status'); if (bar) bar.insertBefore(chip, document.getElementById('theme-toggle'));
  const live = document.createElement('p'); live.className = 'sr'; live.setAttribute('aria-live', 'polite'); document.body.append(live);

  function show(down, quiet = false) {
    chip.hidden = !down;
    document.body.classList.toggle('is-offline', down);
    if (quiet) return;
    const msg = down ? 'Offline. Showing what this device saved; live data comes back by itself.' : 'Back online. Refreshing the live layers.';
    toast(msg); live.textContent = msg;
    if (!down) setTimeout(() => { for (const id of state.on) api.refreshLayer(id); }, 400);
    if (kitOpen()) openKit();
  }
  show(isOffline(), true);
  onNet((down) => show(down));

  // ---------------------------------------------------------------- service worker messages
  const sw = () => navigator.serviceWorker?.controller ?? null;
  const swReady = () => navigator.serviceWorker?.ready ?? Promise.reject(new Error('no service worker'));
  let packInfo = null; let packJob = null; let mapJob = false;
  navigator.serviceWorker?.addEventListener('message', (e) => {
    const d = e.data; if (d?.from !== 'gia-sw') return;
    if (d.type === 'pack-info') { packInfo = d; paintPack(); paintReady(); }
    if (d.type === 'map-progress' || d.type === 'map-done') { // v2.81
      say('map', d.type === 'map-done' ? `Saved ${(d.done - d.failed).toLocaleString()} map tiles (${mb(d.bytes)})${d.failed ? `; ${d.failed} did not come` : ''}. Choose Satellite under base maps to see it with no internet.` : `Saving the map… ${d.done.toLocaleString()} of ${d.total.toLocaleString()} tiles`);
      if (d.type === 'map-done') { mapJob = false; try { localStorage.setItem('gia-offline-map', JSON.stringify({ t: Date.now(), day: d.day })); } catch { /* private window */ } sw()?.postMessage({ type: 'pack-info' }); }
    }
    if (d.type === 'pack-progress' || d.type === 'pack-done') {
      packJob = d.type === 'pack-done' ? null : d;
      const el = $('#ok-pack-state');
      if (el) el.textContent = d.type === 'pack-done' ? `Saved ${(d.done - d.failed).toLocaleString()} files (${mb(d.bytes)})${d.failed ? `; ${d.failed} were not there and were skipped` : ''}. The atlas now opens with no internet.` : `Saving… ${d.done.toLocaleString()} of ${d.total.toLocaleString()} files (${mb(d.bytes)})`;
      const bar2 = $('#ok-pack-bar'); if (bar2) bar2.value = d.done / Math.max(1, d.total);
      if (d.type === 'pack-done') { sw()?.postMessage({ type: 'pack-info' }); try { localStorage.setItem('gia-offline-pack', String(Date.now())); } catch { /* private window */ } }
    }
  });
  function paintPack() {
    const el = $('#ok-pack-info'); if (!el || !packInfo) return;
    el.textContent = packInfo.files ? `${packInfo.files.toLocaleString()} files saved for offline${packInfo.tiles ? `, plus ${packInfo.tiles.toLocaleString()} map tiles you have looked at` : ''}.` : packInfo.tiles ? `${packInfo.tiles.toLocaleString()} map tiles you have looked at are kept.` : 'Nothing saved for offline yet.';
  }
  async function savePack(part = 'core') {
    const st = $('#ok-pack-state');
    try {
      await swReady();
      if (!sw()) throw new Error('reload the page once, then try again');
      const m = await fetch('data/offline-pack.json', { cache: 'no-cache' }).then((r) => r.json());
      // ask the browser not to clear these when space runs low
      try { await navigator.storage?.persist?.(); } catch { /* optional */ }
      // v2.81 'core' leaves the 3D models (app/models/) out; 'all' saves them too
      const list = m.files.filter(([p]) => part === 'all' || !p.startsWith('app/models/'));
      sw().postMessage({ type: 'pack', urls: list.map(([p]) => new URL(`../${p}`, location.href).href) });
      packJob = { done: 0, total: list.length, bytes: 0 };
      if (st) st.textContent = `Saving… 0 of ${list.length.toLocaleString()} files`;
    } catch (err) {
      if (st) st.textContent = api.isDesktop ? 'The desktop app already carries every file; nothing to save.' : `Could not start: ${err.message}. Offline saving needs the site served over https (as on GitHub Pages).`;
    }
  }

  // ---------------------------------------------------------------- v2.81 Save today's world
  let worldJob = false; const msg = { world: '', map: '' };
  const say = (k, text) => { msg[k] = text; const el = $(`#ok-${k}-state`); if (el) el.textContent = text; };
  async function saveWorld() {
    if (worldJob) return; worldJob = true;
    const now = new Date(); const view = { lat: 0, lng: 0, altitude: 2.6, radiusKm: 20000 };
    const ctx = { now, live: true, base: state.base, pov: { lat: 0, lng: 0, altitude: 2.6 }, view };
    const todo = (api.LAYERS ?? []).filter((l) => typeof l.load === 'function' && l.sources?.length && ['live', 'space', 'science', 'geo'].includes(l.group) && !SKIP_SAVE.test(l.id));
    const items = []; const layers = []; let done = 0; let ok = 0;
    const one = async (l) => {
      try {
        const data = await Promise.race([l.load(state.opts?.[l.id] ?? {}, ctx), new Promise((_, no) => setTimeout(() => no(new Error('timed out')), 45_000))]);
        ok += 1; const list = itemsOf(data); let n = 0;
        for (const it of list) {
          if (n >= 80) break;
          let d = null; try { d = l.describe?.(it); } catch { d = null; }
          const at = d?.probe ?? (it?.geometry?.type === 'Point' ? [it.geometry.coordinates[1], it.geometry.coordinates[0]] : Number.isFinite(it?.lat) ? [it.lat, it.lng ?? it.lon] : null);
          if (!d?.title || !at || !Number.isFinite(at[0]) || !Number.isFinite(at[1])) continue;
          const mag = /^M(\d+(\.\d)?)/.exec(d.title)?.[1];
          if (l.id === 'quakes' && Number(mag) < 4.5) continue;
          items.push({ kind: kindOf(`${l.id} ${d.title} ${d.sub ?? ''}`), layer: l.id, title: String(d.title).slice(0, 140), sub: String(d.sub ?? '').slice(0, 160), lat: +at[0], lng: +at[1], t: timeOf(it), mag: mag ? Number(mag) : undefined });
          n += 1;
        }
        layers.push({ id: l.id, label: l.label, n: list.length });
      } catch { /* that source is down: its saved copy, if any, stays */ }
      done += 1; say('world', `Saving today's world… ${done} of ${todo.length} layers`);
    };
    say('world', `Saving today's world… 0 of ${todo.length} layers`);
    const queue = [...todo]; await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await one(queue.shift()); }));
    const saved = items.length ? await saveDigest({ at: Date.now(), items, layers }) : false;
    worldJob = false;
    say('world', saved ? `Saved ${ok} of ${todo.length} live layers on this device, with ${items.length.toLocaleString()} things they showed. The Atlas book now has today's pages, and these layers draw from the saved copies with no internet.` : `Could not reach the live sources (${ok} of ${todo.length} answered). Try again when the internet is back.`);
    paintReady();
  }

  // ---------------------------------------------------------------- v2.81 Save the satellite map
  async function saveMap(scope) {
    try {
      await swReady(); if (!sw()) throw new Error('reload the page once, then try again');
      if (mapJob) return; mapJob = true;
      const day = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10); const urls = [];
      if (scope === 'world') { for (let z = 0; z <= 5; z++) { const n = 2 ** z; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) urls.push(GIBS(day, z, x, y)); } }
      else {
        const { lat, lng } = state.pov; const km = 450; const dLat = km / 111; const dLng = km / (111 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
        for (let z = 6; z <= 9; z++) {
          const [x0, y0] = tileOf(lat + dLat, lng - dLng, z); const [x1, y1] = tileOf(lat - dLat, lng + dLng, z); const n = 2 ** z;
          for (let x = x0; x <= x1; x++) for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) urls.push(GIBS(day, z, ((x % n) + n) % n, y));
        }
      }
      try { await navigator.storage?.persist?.(); } catch { /* optional */ }
      sw().postMessage({ type: 'map', urls, day });
      say('map', `Saving the map… 0 of ${urls.length.toLocaleString()} tiles (NASA, ${day})`);
    } catch (err) { mapJob = false; say('map', `Could not start: ${err.message}.`); }
  }

  // ---------------------------------------------------------------- v2.81 how ready this device is for no internet
  async function paintReady() {
    const el = $('#ok-ready'); if (!el) return;
    const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const packed = Number(get('gia-offline-pack')) || 0;
    let map = null; try { map = JSON.parse(get('gia-offline-map') || 'null'); } catch { map = null; }
    const dg = await loadDigest().catch(() => null);
    const rows = [
      [!!packed || api.isDesktop, 'The atlas itself', api.isDesktop ? 'the desktop app carries every file' : packed ? `saved ${ago(packed)}${packInfo?.models ? ', with the 3D models' : ', without the 3D models'}` : 'not saved yet: Save everything below'],
      [!!dg, "Today's world", dg ? `saved ${ago(dg.savedAt)}: ${dg.items.length.toLocaleString()} things from ${dg.layers?.length ?? 0} layers` : 'not saved yet'],
      [!!map || (packInfo?.map ?? 0) > 0, 'The satellite map', map ? `saved ${ago(map.t)}, NASA pictures of ${map.day}${packInfo?.map ? `, ${packInfo.map.toLocaleString()} tiles` : ''}` : 'not saved yet'],
      [true, 'Country facts, the sky, the Moon and the book', 'always on the device'],
    ];
    el.innerHTML = rows.map(([ok, a, b]) => `<li class="${ok ? 'ok-yes' : 'ok-no'}"><b>${esc(a)}</b> <span>${esc(b)}</span></li>`).join('');
  }

  // ---------------------------------------------------------------- the Offline kit
  const kitOpen = () => document.body.classList.contains('right-open') && document.querySelector('#notes-title')?.textContent === 'Offline kit';
  async function openKit() {
    const down = isOffline();
    const saved = (await listSaved()).filter((e) => e.id !== 'digest'); // v2.81 the book's digest is listed under Ready
    // one row per source: its newest copy and how many places/areas it covers
    const by = new Map();
    for (const e of saved) { const k = e.id.split(':')[0]; const g = by.get(k) ?? { id: k, t: 0, n: 0, b: 0 }; g.t = Math.max(g.t, e.t); g.n += 1; g.b += e.n; by.set(k, g); }
    const rows = [...by.values()].sort((a, b) => b.t - a.t);
    const total = saved.reduce((s, e) => s + e.n, 0);
    let est = null; try { est = await navigator.storage?.estimate?.(); } catch { /* optional */ }
    let persisted = false; try { persisted = !!(await navigator.storage?.persisted?.()); } catch { /* optional */ }
    const packed = (() => { try { return Number(localStorage.getItem('gia-offline-pack')) || 0; } catch { return 0; } })();
    openNotes('Offline kit', `<div class="ok">
      <p class="ok-state" data-down="${down}"><b>${down ? 'Offline' : 'Online'}</b> ${down ? 'The atlas is running on what this device has. Live data comes back by itself when the internet does.' : 'Everything you open is also kept on this device, so it still works if the internet goes.'}</p>
      ${down ? '<p><button class="btn ghost" data-ok="retry">Check the connection now</button></p>' : ''}
      <h4>Ready for no internet</h4>
      <ul id="ok-ready" class="ok-ready"></ul>
      <h4>Keep it on paper</h4>
      <p>The whole atlas as a book: world and continent maps, every country, the cities, the night sky, the Moon, the planets and how to find your way with no instruments. Print it, or save it as a PDF to keep.</p>
      <div class="row"><a class="btn" href="book.html" data-ok="book">Open the Atlas book</a></div>
      <h4>Where am I</h4>
      <p class="muted">Worked out on this device alone. A phone’s GPS needs no internet; a computer may need the view’s centre instead.</p>
      <div class="row"><button class="btn" data-ok="gps">Use my position</button><button class="btn ghost" data-ok="view">Use the centre of the view</button></div>
      <div id="ok-here" aria-live="polite"></div>
      <h4>Works with no internet</h4>
      <ul class="ok-works">${WORKS.map(([a, b]) => `<li><b>${esc(a)}</b> <span>${esc(b)}</span></li>`).join('')}</ul>
      <p class="muted">Needs the internet: live flights and ships after 20 and 60 minutes, satellite imagery and street maps you have not looked at, weather radar, web searches, news video and live cameras.</p>
      <h4>Save everything for offline</h4>
      <p>Every bundled dataset, Earth texture and page, so the atlas opens and runs with no internet at all. <span class="muted">About ${mb(await packBytes('core'))} without the 3D aircraft, ships and helicopters.${packed ? ` Last saved ${ago(packed)}.` : ''}</span></p>
      <div class="row"><button class="btn" data-ok="pack" ${packJob ? 'disabled' : ''}>${packed ? 'Save again (updates it)' : 'Save everything'}</button><button class="btn ghost" data-ok="pack-all" ${packJob ? 'disabled' : ''}>With the 3D models too (${mb(await packBytes('all'))})</button><button class="btn ghost" data-ok="clear">Clear what is saved</button></div>
      <progress id="ok-pack-bar" max="1" value="${packJob ? packJob.done / Math.max(1, packJob.total) : 0}" ${packJob ? '' : 'hidden'}></progress>
      <p id="ok-pack-state" class="muted" aria-live="polite"></p><p id="ok-pack-info" class="muted"></p>
      <h4>Save today's world</h4>
      <p>Loads every live layer once (quakes, storms, fires, volcanoes, launches, alerts, the news and more) and keeps it on this device, so it shows with no internet and goes into the Atlas book. <span class="muted">Planes and ships move too fast to keep and are left out.</span></p>
      <div class="row"><button class="btn" data-ok="world">Save today's world</button></div>
      <p id="ok-world-state" class="muted" aria-live="polite">${esc(msg.world)}</p>
      <h4>Save the satellite map</h4>
      <p>NASA's satellite picture of the whole world (about 1,400 tiles, 25 MB), or the area round the middle of the view in detail (zoom 6 to 9, about 450 km each way). With no internet, choose Satellite under base maps. <span class="muted">Street maps cannot be saved in bulk: OpenStreetMap's rules forbid it, so only the streets you have looked at are kept.</span></p>
      <div class="row"><button class="btn" data-ok="map-world">Save the world map</button><button class="btn ghost" data-ok="map-area">Save this area in detail</button></div>
      <p id="ok-map-state" class="muted" aria-live="polite">${esc(msg.map)}</p>
      <details class="ok-saved"><summary>Last known data on this device <span class="muted">${rows.length} sources, ${mb(total)}</span></summary>
        ${rows.length ? `<ul class="ok-list">${rows.map((g) => `<li><span>${esc(SOURCES[g.id]?.name ?? g.id)}</span><em>${ago(g.t)}${g.n > 1 ? ` · ${g.n}` : ''}</em></li>`).join('')}</ul>` : '<p class="muted">Nothing yet. Each feed is kept the first time a layer that uses it is switched on.</p>'}
      </details>
      <p class="muted">Storage: ${est ? `${mb(est.usage ?? 0)} used of ${mb(est.quota ?? 0)} this browser allows` : 'unknown'}${persisted ? ' · kept even when space runs low' : ''}. Saved feeds older than 45 days are dropped, and planes and ships are never shown once their copy is too old to be right.</p>
    </div>`);
    if (packJob) $('#ok-pack-bar').hidden = false;
    paintReady();
    sw()?.postMessage({ type: 'pack-info' });
  }
  let packSize = null;
  async function packBytes(part = 'core') {
    if (packSize == null) {
      try { const m = await fetch('data/offline-pack.json').then((r) => r.json()); packSize = { all: m.bytes, core: m.parts?.core?.bytes ?? m.bytes }; } catch { packSize = { all: 200 * 1048576, core: 85 * 1048576 }; }
    }
    return packSize[part];
  }

  // ---------------------------------------------------------------- Where am I
  async function here(lat, lng, how) {
    const out = $('#ok-here'); if (!out) return;
    out.innerHTML = '<p class="muted">Working it out…</p>';
    const now = api.now?.() ?? new Date();
    const [cs, as] = await Promise.all([cities().catch(() => []), airports().catch(() => [])]);
    const near = (list, f = () => true) => { let best = null; let bd = Infinity; for (const p of list) { if (!f(p)) continue; const d = haversineKm(lat, lng, p.lat, p.lng); if (d < bd) { bd = d; best = p; } } return best && { p: best, km: bd, dir: compass(bearingDeg(lat, lng, best.lat, best.lng)) }; };
    const city = near(cs); const big = near(cs, (c) => c.pop >= 1e6); const ap = near(as, (a) => a.large) ?? near(as);
    const sun = await sunTimes(lat, lng, now);
    const m = moonState(now);
    const sky = await planetsUp(lat, lng, now);
    const iss = await issPass(lat, lng);
    const dist = (x) => (x.km < 1 ? 'here' : `${x.km < 10 ? x.km.toFixed(1) : Math.round(x.km).toLocaleString()} km ${x.dir}`);
    const solar = localSolarTime(lng, now);
    out.innerHTML = `<dl class="ok-here">
      <dt>Position</dt><dd><b>${fmtLat(lat)}, ${fmtLng(lng)}</b> <span class="muted">${esc(how)}</span></dd>
      ${city ? `<dt>Nearest town</dt><dd><button class="linkbtn" data-fly="${city.p.lat},${city.p.lng},0.05">${esc(city.p.name)}</button> ${dist(city)}</dd>` : ''}
      ${big && big.p !== city?.p ? `<dt>Nearest big city</dt><dd><button class="linkbtn" data-fly="${big.p.lat},${big.p.lng},0.1">${esc(big.p.name)}</button> ${dist(big)}</dd>` : ''}
      ${ap ? `<dt>Nearest airport</dt><dd><button class="linkbtn" data-fly="${ap.p.lat},${ap.p.lng},0.03">${esc(ap.p.name)}${ap.p.iata ? ` (${esc(ap.p.iata)})` : ''}</button> ${dist(ap)}</dd>` : ''}
      <dt>Sun</dt><dd>${sun}</dd>
      <dt>Sun time</dt><dd>${solar} local solar time (noon is when the Sun is highest)</dd>
      <dt>Moon</dt><dd>${esc(m.name)}, ${Math.round(m.illum * 100)}% lit</dd>
      <dt>Planets up</dt><dd>${sky}</dd>
      ${iss ? `<dt>Space station</dt><dd>${iss}</dd>` : ''}
    </dl>
    <div class="row"><button class="btn ghost" data-fly="${lat},${lng},0.02">Fly there</button></div>`;
  }
  let A = null;
  const engine = async () => (A ??= await import('../vendor/astronomy.min.mjs'));
  async function sunTimes(lat, lng, now) {
    try {
      const E = await engine(); const o = new E.Observer(lat, lng, 0);
      const t = (x) => x?.date ?? null;
      const rise = t(E.SearchRiseSet(E.Body.Sun, o, +1, now, 1)); const set = t(E.SearchRiseSet(E.Body.Sun, o, -1, now, 1));
      const dusk = t(E.SearchAltitude(E.Body.Sun, o, -1, now, 1, -6));
      const eq = E.Equator(E.Body.Sun, now, o, true, true); const alt = E.Horizon(now, o, eq.ra, eq.dec, 'normal').altitude;
      if (!rise && !set) return alt > 0 ? 'Up all day (midnight sun)' : 'Down all day (polar night)';
      return `${alt > 0 ? `Up, ${Math.round(alt)}° high` : alt > -6 ? 'Twilight' : 'Down'} · next sunset <b>${hhmm(set)}</b>${dusk ? `, dark ${hhmm(dusk)}` : ''} · next sunrise <b>${hhmm(rise)}</b>`;
    } catch { return '—'; }
  }
  async function planetsUp(lat, lng, now) {
    try {
      const E = await engine(); const o = new E.Observer(lat, lng, 0);
      const up = [];
      for (const b of ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
        const eq = E.Equator(E.Body[b], now, o, true, true); const h = E.Horizon(now, o, eq.ra, eq.dec, 'normal');
        if (h.altitude > 5) up.push(`${b} ${Math.round(h.altitude)}° up in the ${compass(h.azimuth)}`);
      }
      return up.length ? esc(up.join(' · ')) : 'None above the horizon now';
    } catch { return '—'; }
  }
  async function issPass(lat, lng) {
    try {
      const S = await import('./satellites.js'); const g = await S.loadGroup('stations');
      if (g.snapshot) return ''; // the bundled orbits are too old to time a pass
      const iss = g.sats.find((s) => /ISS|ZARYA/.test(s.name)); if (!iss) return '';
      const p = S.passes(iss, lat, lng, 36)[0];
      return p ? `Next pass ${p.start.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}, up to ${Math.round(p.maxEl)}° high, rising in the ${compass(p.az)}` : 'No pass above 10° in the next 36 hours';
    } catch { return ''; }
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ok], [data-offline]'); if (!t) return;
    if (t.dataset.offline === 'open') return openKit();
    const k = t.dataset.ok;
    if (k === 'retry') { t.disabled = true; t.textContent = 'Checking…'; probe().then((ok) => { if (!ok) { t.disabled = false; t.textContent = 'Still offline. Check again'; } }); }
    if (k === 'view') here(state.pov.lat, state.pov.lng, 'the centre of the view');
    if (k === 'gps') {
      const out = $('#ok-here');
      if (!navigator.geolocation) { if (out) out.innerHTML = '<p class="err">This browser cannot give a position. Use the centre of the view.</p>'; return; }
      if (out) out.innerHTML = '<p class="muted">Asking for your position…</p>';
      navigator.geolocation.getCurrentPosition(
        (p) => here(p.coords.latitude, p.coords.longitude, `GPS, to about ${Math.round(p.coords.accuracy).toLocaleString()} m`),
        (err) => { if (out) out.innerHTML = `<p class="err">${err.code === 1 ? 'Position not allowed. You can allow it in the browser’s site settings, or use the centre of the view.' : 'No position yet (no GPS fix, and no internet to look it up). Try outdoors, or use the centre of the view.'}</p>`; },
        { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 },
      );
    }
    if (k === 'pack' || k === 'pack-all') { t.disabled = true; savePack(k === 'pack-all' ? 'all' : 'core'); $('#ok-pack-bar') && ($('#ok-pack-bar').hidden = false); }
    if (k === 'world') { t.disabled = true; saveWorld().finally(() => { t.disabled = false; }); }
    if (k === 'map-world' || k === 'map-area') saveMap(k === 'map-world' ? 'world' : 'area');
    if (k === 'clear') {
      clearSaved().then(() => { sw()?.postMessage({ type: 'pack-clear' }); try { localStorage.removeItem('gia-offline-pack'); localStorage.removeItem('gia-offline-map'); } catch { /* ignore */ } toast('Cleared the data saved for offline on this device.'); if (kitOpen()) openKit(); });
    }
  });

  return { openKit, isOffline, saveWorld, saveMap };
}
