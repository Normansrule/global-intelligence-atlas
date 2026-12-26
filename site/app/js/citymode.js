// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the city view (v2.53). Zoom from the whole planet into a city at its true size, as if you
// were looking into a snow globe through a very good camera:
//   • Lean in: as you come down below about 130 km the view tips over gently, to about 55° at street level, so the
//     city stands up in front of you instead of lying flat (your own tilt always wins: Shift + drag, or the button).
//   • The lens: a tilt-shift look close to the ground. The strip around the point you look at stays sharp and the
//     top and bottom of the picture fall out of focus, with a soft vignette, the way a large-sensor camera with a
//     tilted lens makes a real city look like a model. It is drawn with the browser's own backdrop blur, so the pins
//     and labels above it stay sharp.
//   • Photoreal 3D: real photographed 3D cities (citytiles.js) from Google Photorealistic 3D Tiles, Cesium ion or any
//     3D Tiles address, once you give a key, token or address under Map → 3D cities. Without one, the open-data city
//     of v2.19 (OpenStreetMap buildings, roads, trees, water) stands on the satellite photograph.
//   • Live cameras: the public cameras around you (traffic agencies and webcams worldwide, the same lists as the two
//     camera layers) float above their real spots as small live screens on stems, refreshed every 20 seconds.
//     Click one to open it full size.
import { THREE } from '../vendor/vendor.min.mjs';
import { installCityTiles, PROVIDERS, CITY_ALT } from './citytiles.js';
import { camerasLayer, camerasFull } from './cameras.js';
import { webcamsLayer } from './worldcams.js';
import { haversineKm } from './astro.js';

const D2R = Math.PI / 180;
export const LEAN_FROM = 0.02; // globe radii (about 130 km): the view starts to lean in below this
export const LENS_ALT = 0.006; // about 38 km: the lens starts to work below this
export const CAMS_ALT = 0.002; // about 13 km: the live screens appear below this
const KEY = 'gia-city'; const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** How far the view leans at an altitude (globe radii), in degrees: none above LEAN_FROM, 55° at about 2.5 km. */
export function leanFor(alt) {
  if (!(alt < LEAN_FROM)) return 0;
  const t = Math.log(LEAN_FROM / alt) / Math.log(LEAN_FROM / 0.0004); // 0 at 130 km … 1 at 2.5 km, even per wheel notch
  return Math.round(Math.min(55, 55 * Math.min(1, t) ** 0.8) * 10) / 10;
}
/** How strong the lens is (0–1) at an altitude and tilt: grows as you come down and lean over. */
export function lensFor(alt, tiltDeg) {
  const a = Math.max(0, Math.min(1, Math.log(LENS_ALT / Math.max(alt, 1e-6)) / Math.log(LENS_ALT / 0.0004)));
  const t = Math.max(0, Math.min(1, (tiltDeg - 15) / 30));
  return Math.round(a * t * 100) / 100;
}
/** Pick live screens to show: nearest the middle first, none closer than `gap` pixels to another. */
export function pickScreens(list, max = 8, gap = 150) {
  const out = [];
  for (const c of [...list].sort((a, b) => a.d - b.d)) { if (out.length >= max) break; if (out.every((o) => Math.hypot(o.x - c.x, o.y - c.y) >= gap)) out.push(c); }
  return out;
}

export function installCity({ globe, R, state, $, api, reduceMotion, wake = () => {}, loadTilt, quality, closeup = () => null }) {
  const stage = $('#stage'); const globeEl = $('#globe');
  // v2.64 the plain, straight-down map is the default everywhere: the lean-in and the tilt-shift lens (the blur at the
  // top and bottom of the screen) are only on when you tick them. Saved settings from before v2.64 had them on without
  // anyone choosing it, so those two are reset once (p: 2 marks settings made from v2.64 on).
  let prefs = { lean: false, lens: false, cams: true, src: null, p: 2 };
  try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (saved.p !== 2) { delete saved.lean; delete saved.lens; } prefs = { ...prefs, ...saved, p: 2 }; } catch { /* private mode: defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* fine */ } };

  // ------------------------------------------------------------------ settings (Map → 3D cities)
  const sect = $('#sect-map .sect-body'); const perfH = [...(sect?.querySelectorAll('h3') ?? [])].find((h) => /Performance/.test(h.textContent));
  const box = document.createElement('div'); box.className = 'city-set'; box.id = 'city-set';
  box.innerHTML = `<h3>3D cities</h3>
    <p class="muted">Zoom into any city to see it at its true size. Photoreal 3D needs your own key; without one the open map city is shown.</p>
    <label class="toggle" title="Tip the view over as you come down, so the city stands up in front of you"><input type="checkbox" id="city-lean" /> Lean in as you zoom</label>
    <label class="toggle" title="Keep the middle sharp and blur the top and bottom, like a tilt-shift camera lens"><input type="checkbox" id="city-lens" /> Tilt-shift lens up close</label>
    <label class="toggle" title="The public cameras around you as small live screens over their real spots"><input type="checkbox" id="city-cams" /> Live camera screens in the city</label>
    <div class="city-src"><label for="city-src-kind">Photoreal 3D</label>
      <select id="city-src-kind"><option value="">Open map data (no key)</option>${Object.entries(PROVIDERS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}</select>
      <input id="city-src-key" type="password" autocomplete="off" spellcheck="false" placeholder="Key" aria-label="Key, token or address" hidden />
      <button class="btn" id="city-src-save" type="button">Use</button></div>
    <p class="muted small" id="city-src-status" role="status"></p>
    <p class="muted small" id="city-src-help"></p>`;
  if (perfH) sect.insertBefore(box, perfH); else sect?.append(box);
  const kind = box.querySelector('#city-src-kind'); const keyIn = box.querySelector('#city-src-key'); const status = box.querySelector('#city-src-status'); const help = box.querySelector('#city-src-help');
  const HELP = {
    '': 'OpenStreetMap buildings, roads, trees and water at their mapped sizes, on the satellite photograph. The facades are drawn to look right, not photographed.',
    google: 'Google Maps Platform → enable the Map Tiles API → create an API key and restrict it to this site’s address. The key stays in this browser. Google’s terms apply; their logo and credits show on the map.',
    ion: 'A Cesium ion access token (cesium.com/ion) with Google Photorealistic 3D Tiles (asset 2275207) added to your assets. The token stays in this browser.',
    url: 'The address of any public tileset.json, for example a city’s own open 3D model.',
  };
  function syncForm() {
    for (const id of ['lean', 'lens', 'cams']) box.querySelector(`#city-${id}`).checked = !!prefs[id];
    kind.value = prefs.src?.provider ?? ''; keyIn.hidden = !kind.value; keyIn.type = kind.value === 'url' ? 'url' : 'password';
    keyIn.placeholder = { google: 'Map Tiles API key', ion: 'Cesium ion token', url: 'https://…/tileset.json' }[kind.value] ?? '';
    keyIn.value = prefs.src?.provider === kind.value ? (prefs.src.key ?? prefs.src.url ?? '') : ''; help.textContent = HELP[kind.value] ?? '';
  }
  kind.addEventListener('change', () => { keyIn.hidden = !kind.value; keyIn.value = ''; keyIn.placeholder = { google: 'Map Tiles API key', ion: 'Cesium ion token', url: 'https://…/tileset.json' }[kind.value] ?? ''; help.textContent = HELP[kind.value] ?? ''; });
  for (const id of ['lean', 'lens', 'cams']) box.querySelector(`#city-${id}`).addEventListener('change', (e) => { prefs[id] = e.target.checked; save(); if (id === 'lean' && !prefs.lean) leanTo(0); update(state.pov); });
  box.querySelector('#city-src-save').addEventListener('click', () => {
    const k = kind.value; const v = keyIn.value.trim();
    if (k && !v) { status.textContent = 'Paste the key, token or address first.'; keyIn.focus(); return; }
    if (k === 'url' && !/^https:\/\/\S+$/.test(v)) { status.textContent = 'The address must start with https://'; return; }
    prefs.src = k ? (k === 'url' ? { provider: k, url: v } : { provider: k, key: v }) : null; save(); setSource(prefs.src);
  });

  // ------------------------------------------------------------------ the photoreal tiles
  const credit = document.createElement('div'); credit.className = 'city-credit'; credit.hidden = true; stage.append(credit);
  const tiles = installCityTiles({ globe, R, state, wake, quality, onCover: (v) => closeup()?.setPhotoreal?.(v),
    onStatus: (s) => { status.textContent = s.state === 'off' ? 'Showing the open map city.' : s.state === 'loading' ? `Starting ${s.label}…` : s.state === 'error' ? `${s.label}: ${s.error}` : `${s.label} is ready: zoom in below about 190 km.`; hud.querySelector('.city-src-tag').textContent = s.state === 'ready' ? 'Photoreal 3D' : 'Open map 3D'; hud.querySelector('[data-city-real]').hidden = s.state === 'ready' || s.state === 'loading'; },
    onCredits: (c) => {
      credit.hidden = !c; if (!c) return;
      // Google's rule: their brand mark, then the data credits on one line, most common first, kept apart from other credits
      const brand = c.provider === 'google' ? '<b class="g-brand" aria-label="Google Maps">Google Maps</b>' : c.provider === 'ion' ? '<b>Cesium ion</b>' : '';
      const html = `${brand}${c.text ? `<span>${esc(c.text)}</span>` : ''}`; if (credit.innerHTML !== html) credit.innerHTML = html;
    } });
  async function setSource(s) {
    await tiles.setSource(s && s.provider ? s : null); tiles.update(state.pov); closeup()?.setPhotoreal?.(false);
  }

  // ------------------------------------------------------------------ the lens
  const lens = document.createElement('div'); lens.className = 'city-lens'; lens.setAttribute('aria-hidden', 'true');
  lens.innerHTML = '<i class="ts-top"></i><i class="ts-bot"></i><i class="ts-vig"></i>';
  const canvas = globeEl.querySelector('canvas'); (canvas?.parentElement ?? globeEl).insertBefore(lens, canvas?.nextSibling ?? null);
  let lensK = -1;
  function setLens(k) { if (Math.abs(k - lensK) < 0.02 && !(k === 0 && lensK > 0)) return; lensK = k; lens.style.setProperty('--ts', String(k)); lens.classList.toggle('on', k > 0.02); }

  // ------------------------------------------------------------------ leaning in
  let leaning = 0; let manual = false; let mine = false; let tilter = null;
  async function leanTo(deg) {
    if (manual || (Math.abs(deg - leaning) < 1.5 && deg !== 0)) return;
    tilter ??= await loadTilt(); if (manual) return;
    leaning = deg; mine = true; try { tilter.set(deg); } finally { mine = false; }
  }
  // a tilt you set by hand (the button, Shift + drag, a link) wins until you go back up above the lean altitude
  addEventListener('gia-tilt', () => { if (!mine && state.pov.altitude < LEAN_FROM) manual = true; });

  // ------------------------------------------------------------------ the city bar
  const hud = document.createElement('div'); hud.className = 'city-hud'; hud.hidden = true; hud.setAttribute('role', 'group'); hud.setAttribute('aria-label', 'City view');
  hud.innerHTML = '<span class="city-src-tag">Open map 3D</span><button type="button" class="city-model-btn" data-city-model title="Lift this block of the city out as a 3D model you can walk round (real ground, aerial photo and buildings, lit by the Sun)">City model</button><button type="button" class="city-real" data-city-real title="Real photographed 3D buildings: add your own free key">Real-life 3D…</button><span class="city-scale"></span><button type="button" class="city-cam-n" data-city-cams hidden></button>';
  stage.append(hud);
  // v2.63 one click from the drawn city to the photographed one: open Map → 3D cities with Google chosen and its steps shown
  hud.querySelector('[data-city-real]').addEventListener('click', () => {
    document.getElementById('view-btn')?.click();
    setTimeout(() => { box.scrollIntoView?.({ block: 'center' }); if (!kind.value) { kind.value = 'google'; kind.dispatchEvent(new Event('change')); } keyIn.focus(); }, 250);
  });
  // v2.79 the city model (citymodel.js): the square around the middle of the screen as a block you can walk round
  let model = null;
  async function openModel() {
    if (model || state.space) return;
    const p = globe.pointOfView(); const label = api.placeName?.(p.lat, p.lng)?.replace(/^the /, '') || 'this place';
    const m = await import('./citymodel.js');
    globe.pauseAnimation?.();
    model = m.openCityModel({ lat: p.lat, lng: p.lng, label, size: p.altitude < 0.00025 ? 500 : 1000, now: api.now ?? (() => new Date()), onClose: () => { model = null; globe.resumeAnimation?.(); } });
    if (!model) globe.resumeAnimation?.();
    return model;
  }
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-city-model]')) openModel(); });
  hud.querySelector('[data-city-cams]').addEventListener('click', () => { prefs.cams = !prefs.cams; save(); syncForm(); refreshCams(true); });

  // ------------------------------------------------------------------ live camera screens
  const wall = document.createElement('div'); wall.className = 'city-cams'; wall.setAttribute('aria-label', 'Live cameras near you'); stage.insertBefore(wall, stage.querySelector('.ticker'));
  const traffic = camerasLayer(api); const webcams = webcamsLayer(api);
  let camList = []; let camAt = null; let camsBusy = false; const screens = new Map(); let shown = [];
  async function loadCams(pov) {
    if (camsBusy) return; camsBusy = true;
    await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 200))); // after the frame that brought you here
    try {
      const radiusKm = Math.max(3, pov.altitude * 6371 * 1.6); const view = { lat: pov.lat, lng: pov.lng, radiusKm, altitude: pov.altitude };
      const [a, b] = await Promise.allSettled([camerasFull(state), webcams.load({ show: 'all' }, { view })]);
      const near = (c) => haversineKm(pov.lat, pov.lng, c.lat, c.lng) < radiusKm * 1.5;
      const ta = a.status === 'fulfilled' ? (a.value.cams ?? []).filter(near).map((c) => ({ ...c, kind: 'traffic' })) : [];
      const tb = b.status === 'fulfilled' ? (b.value.cams ?? []).filter(near).map((c) => ({ ...c, kind: 'webcam' })) : [];
      camList = [...ta, ...tb].filter((c) => c.img || c.stream); camAt = { lat: pov.lat, lng: pov.lng, alt: pov.altitude };
    } finally { camsBusy = false; }
  }
  const vCam = new THREE.Vector3();
  function project(lat, lng, altM) {
    const c = globe.getCoords(lat, lng, altM / 6_371_000); const cam = globe.camera(); const w = globeEl.clientWidth; const h = globeEl.clientHeight;
    // behind the Earth? (the ground point must face the camera)
    const g = globe.getCoords(lat, lng, 0); const cp = cam.position; const dot = (g.x * (cp.x - g.x) + g.y * (cp.y - g.y) + g.z * (cp.z - g.z));
    if (dot < 0) return null;
    const v = vCam.set(c.x, c.y, c.z).project(cam);
    if (v.z > 1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) return null;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
  }
  function layoutCams() {
    const on = prefs.cams && state.pov.altitude < CAMS_ALT && !state.space && camList.length;
    wall.hidden = !on; const btn = hud.querySelector('[data-city-cams]');
    btn.hidden = !camList.length || state.pov.altitude >= CAMS_ALT; btn.textContent = `${camList.length.toLocaleString()} live camera${camList.length === 1 ? '' : 's'} ${prefs.cams ? '· hide' : '· show'}`; btn.setAttribute('aria-pressed', String(!!prefs.cams));
    if (!on) { shown = []; return; }
    const w = globeEl.clientWidth; const h = globeEl.clientHeight; const lift = Math.max(40, Math.min(400, state.pov.altitude * 6_371_000 * 0.08));
    const cand = [];
    for (const c of camList) {
      const top = project(c.lat, c.lng, lift); const foot = project(c.lat, c.lng, 0); if (!top || !foot) continue;
      if (top.x < 90 || top.x > w - 90 || top.y < 70 || top.y > h - 40) continue;
      cand.push({ c, x: top.x, y: top.y, fx: foot.x, fy: foot.y, d: Math.hypot(foot.x - w / 2, foot.y - h / 2) });
    }
    shown = pickScreens(cand, w < 700 ? 3 : 8, w < 700 ? 120 : 160);
    const keep = new Set();
    for (const s of shown) {
      const id = `${s.c.kind}:${s.c.id}`; keep.add(id); let el = screens.get(id);
      if (!el) {
        el = document.createElement('button'); el.type = 'button'; el.className = 'cam-screen'; el.title = `${s.c.name} · ${s.c.source} · open the live view`;
        const src = s.c.img ? bust(s.c.img) : '';
        el.innerHTML = `<i class="stem"></i><span class="scr">${src ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}">` : '<span class="vid">▶ video</span>'}<b class="live">LIVE</b></span><span class="cap">${esc(s.c.name)}</span>`;
        el.querySelector('img')?.addEventListener('error', () => el.classList.add('dead'));
        el.addEventListener('click', () => (s.c.kind === 'traffic' ? traffic : webcams).open(el._cam));
        wall.append(el); screens.set(id, el); el._born = performance.now();
      }
      el._cam = s.c;
      el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px)`; el.style.setProperty('--stem', `${Math.max(0, Math.round(s.fy - s.y))}px`); el.style.setProperty('--lean', `${Math.round(s.fx - s.x)}px`);
    }
    for (const [id, el] of screens) if (!keep.has(id)) { el.remove(); screens.delete(id); }
  }
  const bust = (u) => (/mjpe?g/i.test(u) ? u : `${u}${u.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 20000)}`);
  // every 20 seconds, the next picture from each camera on screen
  setInterval(() => { if (wall.hidden || document.hidden) return; for (const el of screens.values()) { const img = el.querySelector('img'); if (img && el._cam?.img && !/mjpe?g/i.test(el._cam.img)) img.src = bust(el._cam.img); } }, 20_000);
  async function refreshCams(force = false) {
    const p = state.pov;
    if (prefs.cams && p.altitude < CAMS_ALT && (force || !camAt || haversineKm(p.lat, p.lng, camAt.lat, camAt.lng) > Math.max(2, camAt.alt * 6371 * 0.8) || Math.abs(Math.log(p.altitude / camAt.alt)) > 1.2)) await loadCams(p);
    layoutCams();
  }

  // ------------------------------------------------------------------ every camera move
  let raf = 0; let settle = 0;
  function update(pov) {
    tiles.update(pov);
    closeup()?.setPhotoreal?.(tiles.covering());
    const inCity = pov.altitude < LEAN_FROM && !state.space;
    if (prefs.lean && !reduceMotion) { if (!inCity) { if (leaning && !manual) leanTo(0); leaning = 0; manual = false; } else leanTo(leanFor(pov.altitude)); }
    const tilt = tilter?.effective?.() ?? state.tilt ?? 0;
    setLens(prefs.lens && !state.space ? lensFor(pov.altitude, tilt) : 0);
    hud.hidden = !(pov.altitude < CITY_ALT && !state.space);
    if (!hud.hidden) hud.querySelector('.city-scale').textContent = `eye ${fmtM(pov.altitude * 6_371_000)} up · true scale`;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; layoutCams(); });
    clearTimeout(settle); settle = setTimeout(() => refreshCams(), 350);
  }
  // the tilt eases in over a second or so after each move: keep the lens in step with it while you are low down
  setInterval(() => { if (state.pov.altitude < LENS_ALT * 1.5 && !document.hidden) setLens(prefs.lens && !state.space ? lensFor(state.pov.altitude, tilter?.effective?.() ?? 0) : 0); }, 250);
  const fmtM = (m) => (m >= 10_000 ? `${Math.round(m / 1000).toLocaleString()} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

  // "City in 3D" (Future view's Simulate row, What's new): fly down into the nearest of these cities
  const CITIES = [['New York', 40.7075, -74.0110], ['London', 51.5079, -0.0877], ['Paris', 48.8584, 2.2945], ['Tokyo', 35.6595, 139.7005], ['Hong Kong', 22.2855, 114.1577], ['Dubai', 25.1972, 55.2744], ['Sydney', -33.8568, 151.2153], ['Rio de Janeiro', -22.9519, -43.2105], ['San Francisco', 37.7955, -122.3937], ['Singapore', 1.2834, 103.8607], ['Chicago', 41.8827, -87.6233], ['Cape Town', -33.9036, 18.4207]];
  const nearestCity = (lat, lng) => CITIES.map(([n, la, lo]) => ({ n, la, lo, d: haversineKm(lat, lng, la, lo) })).sort((a, b) => a.d - b.d)[0];
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-try-city]'); if (!b) return;
    const c = nearestCity(state.pov.lat, state.pov.lng); manual = false;
    globe.pointOfView({ lat: c.la, lng: c.lo, altitude: 0.0008 }, reduceMotion ? 0 : 4200); api.toast?.(`${c.n} at its real size`);
    // v2.64 asking for a city in 3D is asking for the tilt, so this one leans over even though leaning in is off by default
    if (!prefs.lean) setTimeout(async () => { tilter ??= await loadTilt(); tilter.set(55); }, reduceMotion ? 50 : 4300);
  });
  syncForm();
  // your own source if you gave one, else the open map city
  setSource(prefs.src);
  return {
    update,
    tiles,
    busy: () => tiles.busy(),
    setSource: (s) => { prefs.src = s; save(); syncForm(); return setSource(s); },
    prefs: () => ({ ...prefs, src: prefs.src ? { provider: prefs.src.provider } : null }),
    nearestCity,
    /** True while the tilt on screen is the automatic lean-in (not one you chose), so the tilt button still opens the hilltop view. */
    leaning: () => leaning > 0 && !manual,
    /** v2.79 open the city model of the block in the middle of the screen. */
    openModel,
    stats: () => ({ lean: leaning, manual, lens: lensK, cams: camList.length, screens: shown.length, hud: !hud.hidden, tiles: tiles.stats() }),
  };
}
