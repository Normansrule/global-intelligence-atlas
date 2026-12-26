// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.96 smoke and dust forecast: where fine particles (wildfire smoke, haze, pollution) and
// desert dust will be near the ground over the next four days, from the Copernicus Atmosphere Monitoring Service (CAMS)
// global forecast via Open-Meteo. The grid (site/app/data/smoke.json, 4°, every 3 hours) is built at deploy by
// tools/fetch-smoke.mjs; here each step becomes a smooth colour wash on a shell just above the globe, with a time slider
// and Play under the layer, and pins on the worst places at the time shown.
import { THREE } from '../vendor/vendor.min.mjs';
import { getLocal } from './feeds.js';
import { ui } from './uicons.js';
import { valueAt, stepTime, nowStep, pixel, hotspots, seriesAt, plainWords, pmBand, PM_BANDS } from './smokemath.js';

export * from './smokemath.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const fmtLat = (v) => `${Math.abs(v)}° ${v >= 0 ? 'N' : 'S'}`; const fmtLng = (v) => `${Math.abs(v)}° ${v >= 0 ? 'E' : 'W'}`;
const when = (t) => t.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', timeZone: 'UTC' }) + ' UTC';

/** One step as an equirectangular picture, 1° a pixel (the globe's texture layout). */
export function stepImage(d, s, W = 360) {
  const H = W / 2; const img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const lat = 90 - ((y + 0.5) / H) * 180;
    for (let x = 0; x < W; x++) {
      const lng = -180 + ((x + 0.5) / W) * 360;
      const p = pixel(valueAt(d, 'pm', s, lat, lng), valueAt(d, 'dust', s, lat, lng));
      const o = (y * W + x) * 4; img[o] = p[0]; img[o + 1] = p[1]; img[o + 2] = p[2]; img[o + 3] = p[3];
    }
  }
  return { W, H, img };
}

export function smokeLayer(api) {
  const st = { s: 0, playing: null, d: null };
  const tex = new Map();
  let shell = null; const SHELL = { get obj() { return shell; } };
  const texture = (s) => {
    if (tex.has(s)) return tex.get(s);
    const { W, H, img } = stepImage(st.d, s);
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(img, W, H), 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace ?? t.colorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
    tex.set(s, t); return t;
  };
  const ensure = () => {
    if (shell) return shell;
    shell = new THREE.Mesh(new THREE.SphereGeometry(100 * 1.0022, 128, 64), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.85 }));
    shell.rotation.y = -Math.PI / 2; shell.renderOrder = 2; shell.raycast = () => {}; shell.name = 'smoke-shell';
    return shell;
  };
  const label = () => (st.d ? `${when(stepTime(st.d, st.s))}${st.s === nowStep(st.d) ? ' · now' : ''}` : '');
  function show(s) {
    if (!st.d) return;
    st.s = Math.max(0, Math.min(st.d.steps - 1, s));
    ensure().material.map = texture(st.s); shell.material.needsUpdate = true;
    const el = document.getElementById('smoke-time'); if (el) el.textContent = label();
    const sl = document.getElementById('smoke-slider'); if (sl && Number(sl.value) !== st.s) sl.value = String(st.s);
    api.refreshLayer?.('smoke', { soft: true }); api.compose?.();
  }
  function play(on) {
    clearInterval(st.playing); st.playing = null;
    const b = document.getElementById('smoke-play'); if (b) b.innerHTML = `${ui(on ? 'pause' : 'play')}${on ? 'Pause' : 'Play'}`;
    if (on) st.playing = setInterval(() => show((st.s + 1) % st.d.steps), 600);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('input', (e) => { if (e.target.id === 'smoke-slider') { play(false); show(Number(e.target.value)); } });
    document.addEventListener('click', (e) => { if (e.target.closest?.('#smoke-play')) play(!st.playing); });
  }
  return {
    id: 'smoke', group: 'science', label: 'Smoke and dust forecast', swatch: '#c9a46b', on: false, refresh: 3 * 3600_000, pin: 'dust',
    sources: ['cams', 'openmeteoaq'],
    async load() {
      const d = await getLocal('data/smoke.json');
      if (!d?.t0 || !d.pm?.length) throw new Error('the smoke forecast has not been built yet (it is made when the site is deployed)');
      if (st.d?.generatedAt !== d.generatedAt) { for (const t of tex.values()) t.dispose(); tex.clear(); }
      st.d = d; st.s = nowStep(d); texture(st.s);
      return { ...d, statusNote: `${d.steps} steps, every ${d.hours} hours, from ${when(stepTime(d, 0))}` };
    },
    channels(d) {
      st.d = d; ensure(); if (shell.material.map !== texture(st.s)) { shell.material.map = texture(st.s); shell.material.needsUpdate = true; }
      const spots = hotspots(d, st.s, 10);
      const points = spots.map((h) => {
        const dusty = h.dust != null && h.dust >= h.pm; const [, word, colour] = pmBand(h.pm);
        const name = dusty ? 'Desert dust' : 'Smoke and haze';
        return { lat: h.lat, lng: h.lng, alt: 0.01, r: 0.16, color: dusty ? '#d6aa68' : colour, label: `${name} · ${h.pm} µg/m³`, tip: tip(`${name}: ${word.toLowerCase()}`, `PM2.5 about ${h.pm} µg/m³ at ${label()}`), ref: { layer: 'smoke', d: { ...h, name } } };
      });
      return { custom: [SHELL], points };
    },
    panel: (d) => (d ? `<div class="radarctl"><button class="btn ghost" id="smoke-play" type="button">${ui(st.playing ? 'pause' : 'play')}${st.playing ? 'Pause' : 'Play'}</button>
      <input type="range" id="smoke-slider" min="0" max="${d.steps - 1}" step="1" value="${st.s}" aria-label="Forecast time" />
      <small id="smoke-time">${esc(label())}</small></div>` : ''),
    stop: () => play(false),
    describe(h) {
      const { rows, peak } = seriesAt(st.d, h.lat, h.lng);
      const max = Math.max(60, ...rows.map((r) => r.pm ?? 0));
      const w = 300; const hgt = 70; const bw = w / rows.length;
      const bars = rows.map((r, i) => (r.pm == null ? '' : `<rect x="${(i * bw).toFixed(1)}" y="${(hgt - (r.pm / max) * hgt).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${((r.pm / max) * hgt).toFixed(1)}" fill="${pmBand(r.pm)[2]}"${i === st.s ? ' stroke="currentColor"' : ''}><title>${esc(when(r.t))} · ${Math.round(r.pm)} µg/m³</title></rect>`)).join('');
      const now = rows[st.s] ?? {};
      return {
        title: `${h.name} near ${fmtLat(h.lat)}, ${fmtLng(h.lng)}`, sub: `Forecast for ${label()}`, probe: [h.lat, h.lng],
        html: `<p class="rv-words">${esc(plainWords(now.pm, now.dust))}</p>
          <svg class="sm-bars" viewBox="0 0 ${w} ${hgt}" role="img" aria-label="Fine particles every 3 hours for 4 days">${bars}</svg>
          <p class="muted">Every 3 hours for 4 days (UTC), coloured by the US air quality bands.${peak ? ` Worst: about ${Math.round(peak.pm)} µg/m³ on ${esc(when(peak.t))}.` : ''}</p>
          <p class="muted">A forecast on a 4° grid (about 400 km): it shows where smoke and dust travel, not the air in one street. Fine particles include pollution, so busy cities show up too.</p>`,
      };
    },
    describeLayer: (d) => {
      const s = st.s; const spots = hotspots(d, s, 50);
      return { rows: [['Showing', label()], ['Forecast from', when(stepTime(d, 0))], ['Places unhealthy or worse', String(spots.filter((x) => x.pm > 55.4).length)], ['Worst', spots[0] ? `${spots[0].pm} µg/m³ near ${fmtLat(spots[0].lat)}, ${fmtLng(spots[0].lng)}` : '—'], ['Built', d.generatedAt ? new Date(d.generatedAt).toUTCString() : '—']] };
    },
    learn: {
      what: `Where wildfire smoke, haze, pollution and desert dust will be near the ground over the next four days. Colours follow the US air quality bands for fine particles (PM2.5): ${PM_BANDS.slice(1).map((b) => b[1].toLowerCase()).join(', ')}; sand colour marks desert dust. Use the slider and Play under this layer in Layers.`,
      how: 'The Copernicus Atmosphere Monitoring Service runs a global model twice a day that carries smoke from satellite-detected fires, dust lifted by wind and human pollution on the forecast winds. Open-Meteo serves it; the atlas samples it every 4° and every 3 hours when the site is deployed and blends the grid into a smooth wash.',
      try: 'Press Play and watch Saharan dust cross the Atlantic towards the Caribbean, or smoke from big fires drift downwind for days.',
      refs: ['cams', 'openmeteoaq', 'epaaqi2024'],
    },
  };
}
