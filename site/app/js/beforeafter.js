// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.80 Before and after: the real satellite picture of one place on two days, side by side
// under a slider, for what a fire, flood, storm, eruption or new building changed. The pictures are NASA's daily
// global mosaics (Global Imagery Browse Services, GIBS), the same ones NASA Worldview shows, from the VIIRS camera on
// the Suomi NPP satellite (or MODIS on Terra); each day's mosaic is stitched from that day's passes, so a strip the
// satellite did not cover is empty, and clouds are real clouds. Opened from Tools (Time) or with J, at the middle
// of the view.

/** The pictures on offer: the GIBS layer for each span of days (by: [[first day, layer], ...], newest last), the deepest
 * zoom, the file type, the first day there is one, what it shows. Satellites retire: Suomi NPP's pictures in GIBS stop on
 * 2 November 2026 and Terra's on 2 December 2026 (checked against GIBS on 23 December 2026), so newer days come from
 * NOAA-20 and Aqua. */
export const LAYERS = {
  viirs: { by: [['2012-01-19', 'VIIRS_SNPP_CorrectedReflectance_TrueColor'], ['2018-01-05', 'VIIRS_NOAA20_CorrectedReflectance_TrueColor']], min: '2012-01-19', max: 9, ext: 'jpg', label: 'True colour (VIIRS)', what: 'as your eye would see it, about 375 m a pixel' },
  modis: { by: [['2002-07-04', 'MODIS_Aqua_CorrectedReflectance_TrueColor']], min: '2002-07-04', max: 9, ext: 'jpg', label: 'True colour (MODIS)', what: 'an older camera with a longer record (from July 2002), a little softer' },
  fire: { by: [['2012-01-19', 'VIIRS_SNPP_CorrectedReflectance_BandsM11-I2-I1'], ['2018-01-05', 'VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1']], min: '2012-01-19', max: 9, ext: 'jpg', label: 'Burn scars and floods (false colour)', what: 'burnt land red-brown, water dark blue, plants green' },
  night: { by: [['2024-03-25', 'VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance']], min: '2024-03-25', max: 8, ext: 'png', label: 'Night lights', what: 'city lights, fires and gas flares at night (power cuts show as dark), from March 2024' },
};
/** The GIBS layer for a picture on a day. */
export function layerId(layer, day) {
  const L = LAYERS[layer] ?? LAYERS.viirs; let id = L.by[0][1];
  for (const [from, v] of L.by) if (day >= from) id = v;
  return id;
}
export const TILE = 256;
const DAY = 86400000;

/** The day as YYYY-MM-DD (UTC). */
export const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
/** Default days: the newest whole mosaic (36 hours back, as the Satellite map does) and ten days before it. */
export function defaultDays(now = Date.now()) { const b = now - 36 * 3600000; return { a: isoDay(b - 10 * DAY), b: isoDay(b) }; }

/** One GIBS tile (Web Mercator, GoogleMapsCompatible matrix sets). */
export function tileUrl(layer, day, z, x, y) {
  const L = LAYERS[layer] ?? LAYERS.viirs;
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layerId(layer, day)}/default/${day}/GoogleMapsCompatible_Level${L.max}/${z}/${y}/${x}.${L.ext}`;
}

/** Fractional Web Mercator tile coordinates of a point. */
export function tileXY(lat, lng, z) {
  const n = 2 ** z; const la = Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n };
}

/** A zoom level from the globe's camera height (in Earth radii): about the same ground across the frame. */
export function zoomFor(altitude, lat = 0, max = 9, frameKm = null) {
  const km = frameKm ?? Math.max(4, altitude * 6371 * 0.9); // the view's width on the ground, near enough
  const z = Math.round(Math.log2((40075 * Math.cos((lat * Math.PI) / 180) * 3.5) / km));
  return Math.max(2, Math.min(max, z));
}

/** Tiles covering a w × h frame centred on lat, lng at zoom z: [{ x, y, left, top }] (x wraps round the world). */
export function tilesFor(lat, lng, z, w, h) {
  const n = 2 ** z; const c = tileXY(lat, lng, z); const out = [];
  const x0 = Math.floor(c.x - w / 2 / TILE); const x1 = Math.floor(c.x + w / 2 / TILE);
  const y0 = Math.max(0, Math.floor(c.y - h / 2 / TILE)); const y1 = Math.min(n - 1, Math.floor(c.y + h / 2 / TILE));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    out.push({ x: ((tx % n) + n) % n, y: ty, left: Math.round(w / 2 + (tx - c.x) * TILE), top: Math.round(h / 2 + (ty - c.y) * TILE) });
  }
  return out;
}

/** NASA Worldview at the same place, day and picture, to go further (every layer, animation, download). */
export function worldviewUrl(layer, day, lat, lng, z) {
  const span = 360 / 2 ** z * 2.2; const b = [lng - span, lat - span * 0.6, lng + span, lat + span * 0.6].map((v) => v.toFixed(3)).join(',');
  return `https://worldview.earthdata.nasa.gov/?v=${b}&l=${layerId(layer, day)},Coastlines_15m&t=${day}-T12%3A00%3A00Z`;
}

/** The panel. api: { view() → {lat, lng, altitude}, esc, toast, stage, onOpen?, onClose? } */
export function installBeforeAfter({ view, esc, toast, stage, onOpen, onClose }) {
  let el = null; const st = { layer: 'viirs', ...defaultDays(), lat: 0, lng: 0, z: 5, split: 0.5, loaded: 0, missing: 0 };
  const fmt = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  function build() {
    el = document.createElement('section'); el.className = 'ba'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Before and after');
    const max = isoDay(Date.now() - DAY);
    el.innerHTML = `<header class="ba-bar">
        <b class="ba-title">Before and after</b>
        <label>Before <input type="date" class="ba-a" max="${max}"></label>
        <label>After <input type="date" class="ba-b" max="${max}"></label>
        <label class="ba-pick">Picture <select class="ba-layer">${Object.entries(LAYERS).map(([k, l]) => `<option value="${k}">${esc(l.label)}</option>`).join('')}</select></label>
        <span class="ba-tools"><button class="btn ghost ba-zout" aria-label="Zoom out">−</button><button class="btn ghost ba-zin" aria-label="Zoom in">+</button>
        <button class="btn ghost ba-swap" title="Swap the two days">Swap</button><button class="btn ghost ba-close" aria-label="Close Before and after">Esc</button></span>
      </header>
      <div class="ba-view" translate="no">
        <div class="ba-side ba-before"></div><div class="ba-side ba-after"></div>
        <div class="ba-rule" aria-hidden="true"><i></i></div>
        <span class="ba-tag ba-tag-a"></span><span class="ba-tag ba-tag-b"></span>
        <input class="ba-range" type="range" min="0" max="100" step="1" value="50" aria-label="Divider between the two days">
      </div>
      <footer class="ba-foot"><span class="ba-what"></span> <span class="ba-src">Pictures: NASA Global Imagery Browse Services (GIBS), public domain. Each day is stitched from that day’s passes: an empty strip is where the satellite did not pass, white is cloud.</span> <a class="ba-wv" target="_blank" rel="noopener">Open in NASA Worldview</a></footer>`;
    stage.appendChild(el);
    const q = (s) => el.querySelector(s);
    q('.ba-a').addEventListener('change', (e) => { if (e.target.value) { st.a = e.target.value; render(); } });
    q('.ba-b').addEventListener('change', (e) => { if (e.target.value) { st.b = e.target.value; render(); } });
    q('.ba-layer').addEventListener('change', (e) => { st.layer = e.target.value; st.z = Math.min(st.z, LAYERS[st.layer].max); render(); });
    q('.ba-swap').addEventListener('click', () => { [st.a, st.b] = [st.b, st.a]; render(); });
    q('.ba-zin').addEventListener('click', () => { st.z = Math.min(LAYERS[st.layer].max, st.z + 1); render(); });
    q('.ba-zout').addEventListener('click', () => { st.z = Math.max(2, st.z - 1); render(); });
    q('.ba-close').addEventListener('click', () => close());
    const range = q('.ba-range'); range.addEventListener('input', () => setSplit(range.value / 100));
    // drag the divider (or anywhere in the frame): the slider follows the pointer
    const v = q('.ba-view'); let drag = false;
    const at = (e) => { const r = v.getBoundingClientRect(); setSplit((e.clientX - r.left) / r.width); };
    v.addEventListener('pointerdown', (e) => { if (e.target === range) return; drag = true; v.setPointerCapture?.(e.pointerId); at(e); });
    v.addEventListener('pointermove', (e) => { if (drag) at(e); });
    v.addEventListener('pointerup', () => { drag = false; }); v.addEventListener('pointercancel', () => { drag = false; });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    new ResizeObserver(() => { if (!el.hidden) render(); }).observe(v);
  }
  function setSplit(f) {
    st.split = Math.max(0, Math.min(1, f)); const p = `${(st.split * 100).toFixed(1)}%`;
    el.querySelector('.ba-after').style.clipPath = `inset(0 0 0 ${p})`; el.querySelector('.ba-rule').style.left = p;
    const r = el.querySelector('.ba-range'); if (Math.abs(r.value - st.split * 100) > 0.5) r.value = Math.round(st.split * 100);
  }
  function fill(side, day) {
    const v = el.querySelector('.ba-view'); const w = v.clientWidth || 800; const h = v.clientHeight || 500;
    side.replaceChildren(...tilesFor(st.lat, st.lng, st.z, w, h).map((t) => {
      const img = new Image(TILE, TILE); img.alt = ''; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      img.style.left = `${t.left}px`; img.style.top = `${t.top}px`;
      img.addEventListener('load', () => { st.loaded++; }); img.addEventListener('error', () => { st.missing++; img.classList.add('miss'); });
      img.src = tileUrl(st.layer, day, st.z, t.x, t.y); return img;
    }));
  }
  function render() {
    if (!el) return; st.loaded = 0; st.missing = 0;
    const L = LAYERS[st.layer]; const q = (s) => el.querySelector(s);
    if (st.a < L.min) st.a = L.min; if (st.b < L.min) st.b = L.min;
    q('.ba-a').value = st.a; q('.ba-b').value = st.b; q('.ba-layer').value = st.layer; q('.ba-a').min = L.min; q('.ba-b').min = L.min;
    fill(q('.ba-before'), st.a); fill(q('.ba-after'), st.b);
    q('.ba-tag-a').textContent = `Before · ${fmt(st.a)}`; q('.ba-tag-b').textContent = `After · ${fmt(st.b)}`;
    q('.ba-what').textContent = `${L.label}: ${L.what}.`;
    q('.ba-wv').href = worldviewUrl(st.layer, st.b, st.lat, st.lng, st.z);
    q('.ba-zin').disabled = st.z >= L.max; q('.ba-zout').disabled = st.z <= 2;
    setSplit(st.split);
  }
  function open(opts = {}) {
    if (!el) build();
    const p = view(); st.lat = opts.lat ?? p.lat; st.lng = opts.lng ?? p.lng;
    if (opts.a) st.a = opts.a; if (opts.b) st.b = opts.b; if (opts.layer && LAYERS[opts.layer]) st.layer = opts.layer;
    st.z = opts.z ?? zoomFor(p.altitude, st.lat, LAYERS[st.layer].max);
    el.hidden = false; document.body.classList.add('ba-open'); onOpen?.(); render();
    el.querySelector('.ba-range').focus({ preventScroll: true });
    if (!opts.quiet) toast?.('Before and after: drag the line to compare the two days; pick the days at the top.', 3200);
    return api;
  }
  function close() { if (!el || el.hidden) return; el.hidden = true; document.body.classList.remove('ba-open'); onClose?.(); }
  const api = { open, close, toggle: () => (el && !el.hidden ? close() : open()), isOpen: () => !!el && !el.hidden, state: () => ({ ...st }), split: setSplit };
  return api;
}
