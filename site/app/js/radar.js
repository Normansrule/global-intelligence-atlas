// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.71: the radar, a small map of the whole world in the corner of the globe.
// Alek (19 December 2026) asked for the feel of a strategy game's command screen. Those screens keep a small map of
// the whole battlefield in view, with every unit as a dot and a frame round the part on screen; click it and the main
// view goes there. This is that idea, drawn from scratch for the atlas (no game's art, sounds or layout are copied):
// the world as a flat map (plate carrée, from the atlas's own water mask), a dot for every item of the layers that
// are on, the outline of what the globe is showing now, and a click or a drag to fly there.
// It comes with the Command look (Style studio) and can be switched on by itself (Tools, or the B key).
import { horizonDeg } from './maplist.js';

const D2R = Math.PI / 180;
export const KEY = 'gia-radar';
export const MAX_BLIPS = 1500; // per layer: enough to show where a layer is dense without drawing 30,000 dots

/** Plate carrée: latitude and longitude to a point on a w × h map (the whole world, 180° W on the left). */
export function project(lat, lng, w, h) { return [((((lng + 180) % 360) + 360) % 360) / 360 * w, (90 - lat) / 180 * h]; }
/** And back: a point on the map to { lat, lng }, kept inside the world. */
export function unproject(x, y, w, h) { return { lat: Math.max(-90, Math.min(90, 90 - (y / h) * 180)), lng: Math.max(-180, Math.min(180, (x / w) * 360 - 180)) }; }
/** The point `deg` degrees of arc from (lat, lng) along the bearing `brg` (degrees, clockwise from north). */
export function destination(lat, lng, deg, brg) {
  const p = lat * D2R; const d = deg * D2R; const b = brg * D2R;
  const p2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
  const l2 = lng * D2R + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(p2));
  return { lat: p2 / D2R, lng: ((l2 / D2R + 540) % 360) - 180 };
}
/** The outline of what the globe can show from a point of view: the small circle at the horizon (or `cap` degrees
 *  when the view is closer than that), as n points. Altitude is in globe radii, as the globe's own point of view. */
export function footprint(pov, n = 72, cap = null) {
  const r = Math.max(0.4, Math.min(cap ?? horizonDeg(pov.altitude), 89.5));
  return Array.from({ length: n }, (_, i) => destination(pov.lat, pov.lng, r, (i / n) * 360));
}
/** The dots to draw: for each layer that is on, up to `max` of its items that have a place, evenly thinned. */
export function blips(layers, max = MAX_BLIPS) {
  const out = [];
  for (const l of layers) {
    const pts = [];
    for (const d of l.items ?? []) { const lat = d?.lat ?? d?.geometry?.coordinates?.[1]; const lng = d?.lng ?? d?.geometry?.coordinates?.[0]; if (Number.isFinite(lat) && Number.isFinite(lng)) pts.push([lat, lng]); }
    const step = Math.max(1, Math.ceil(pts.length / max));
    out.push({ id: l.id, color: l.color, n: pts.length, pts: step === 1 ? pts : pts.filter((_, i) => i % step === 0) });
  }
  return out;
}
/** What the radar says in words (its accessible name): how many dots, of which layers, and where the view is. */
export function radarWords(bl, where) {
  const total = bl.reduce((s, b) => s + b.n, 0); const top = bl.filter((b) => b.n).sort((a, b) => b.n - a.n).slice(0, 3).map((b) => `${b.n.toLocaleString('en-GB')} ${b.label ?? b.id}`);
  return `Radar: a small map of the whole world. ${total ? `${total.toLocaleString('en-GB')} things from the layers that are on${top.length ? ` (${top.join(', ')})` : ''}.` : 'No layer with places is on.'}${where ? ` The globe is looking at ${where}.` : ''} Click the map to fly there; the arrow keys move the view.`;
}

export function installRadar(api) {
  const { state, globe } = api; const stage = document.getElementById('stage'); if (!stage) return null;
  const W = 232; const H = 116; const dpr = Math.min(2, window.devicePixelRatio || 1);
  const box = document.createElement('section'); box.id = 'radar'; box.className = 'radar'; box.hidden = true; box.setAttribute('aria-label', 'Radar');
  box.innerHTML = `<header><b>Radar</b><span class="radar-where" aria-hidden="true"></span><button type="button" class="radar-x" title="Hide the radar (B)" aria-label="Hide the radar">×</button></header>
    <canvas width="${W * dpr}" height="${H * dpr}" style="width:${W}px;height:${H}px" tabindex="0" role="img" aria-label="Radar"></canvas>`;
  stage.appendChild(box);
  const cv = box.querySelector('canvas'); const ctx = cv.getContext('2d'); const whereEl = box.querySelector('.radar-where');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The land, once: the water mask (white = sea) painted in the panel's own colours, so it follows the look and theme.
  let land = null; let landKey = '';
  const mask = new Image(); mask.decoding = 'async'; mask.src = new URL('../textures/earth-water.png', import.meta.url).href; mask.addEventListener('load', () => { landKey = ''; draw(); });
  // colours come from the page's own design tokens (so the radar follows the theme and the look): a hidden element
  // per colour, whose computed colour the canvas can use as it is
  const probes = {}; const css = (n, d) => { const el = probes[n] ??= box.appendChild(Object.assign(document.createElement('i'), { hidden: true })); el.style.color = `var(${n}, ${d})`; return getComputedStyle(el).color || d; };
  function paintLand() {
    const sea = css('--radar-sea', '#0b1726'); const ground = css('--radar-land', '#3f6d8f'); const key = sea + ground;
    if (key === landKey || !mask.complete || !mask.naturalWidth) return; landKey = key;
    land = document.createElement('canvas'); land.width = W * dpr; land.height = H * dpr; const c = land.getContext('2d');
    c.drawImage(mask, 0, 0, land.width, land.height); // white sea, black land
    c.globalCompositeOperation = 'multiply'; c.fillStyle = sea; c.fillRect(0, 0, land.width, land.height); // sea colour, land stays black
    c.globalCompositeOperation = 'lighter'; const t = document.createElement('canvas'); t.width = land.width; t.height = land.height; const tc = t.getContext('2d');
    tc.drawImage(mask, 0, 0, t.width, t.height); tc.globalCompositeOperation = 'difference'; tc.fillStyle = '#fff'; tc.fillRect(0, 0, t.width, t.height); // now white land
    tc.globalCompositeOperation = 'multiply'; tc.fillStyle = ground; tc.fillRect(0, 0, t.width, t.height); c.drawImage(t, 0, 0);
  }
  const layers = () => api.LAYERS.filter((l) => state.on.has(l.id) && state.chan[l.id]).map((l) => { const ch = state.chan[l.id]; return { id: l.id, label: String(l.label).replace(/ \([^()]+\)$/, '').toLowerCase(), color: l.swatch ?? '#ffffff', items: [...(ch.points ?? []), ...(ch.labels ?? []), ...(ch.html ?? []), ...(ch.pick ?? [])].map((r) => r?.d ?? r) }; });
  let last = []; let lastAt = -1e9; let t0 = performance.now();
  function draw() {
    if (box.hidden) return;
    paintLand(); const w = W * dpr; const h = H * dpr; ctx.clearRect(0, 0, w, h);
    if (land) ctx.drawImage(land, 0, 0); else { ctx.fillStyle = css('--radar-sea', '#0b1726'); ctx.fillRect(0, 0, w, h); }
    // a grid every 30°, faint
    ctx.strokeStyle = css('--radar-grid', 'rgba(255,255,255,0.10)'); ctx.lineWidth = 1; ctx.beginPath();
    for (let g = 30; g < 360; g += 30) { const x = Math.round(g / 360 * w) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let g = 30; g < 180; g += 30) { const y = Math.round(g / 180 * h) + 0.5; ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    if (performance.now() - lastAt > 2000 || !last.length) { const ls = layers(); last = blips(ls).map((b, i) => ({ ...b, label: ls[i].label })); lastAt = performance.now(); } // the dots are counted again every 2 s
    for (const b of last) { ctx.fillStyle = b.color; const s = (b.n > 400 ? 1 : 1.6) * dpr; for (const [lat, lng] of b.pts) { const [x, y] = project(lat, lng, w, h); ctx.fillRect(x - s / 2, y - s / 2, s, s); } }
    // the sweep: a soft wedge turning once every 6 s round the view's middle (still when motion is reduced)
    const pov = state.pov; const [cx, cy] = project(pov.lat, pov.lng, w, h);
    if (!reduce) { const a = ((performance.now() - t0) / 6000) * Math.PI * 2; const g = ctx.createConicGradient(a, cx, cy); const k = css('--radar-ink', '#7fe3ff'); g.addColorStop(0, 'transparent'); g.addColorStop(0.86, 'transparent'); g.addColorStop(1, k); ctx.globalAlpha = 0.16; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    // what the globe shows now: the outline (it wraps at the date line, so it is drawn as dots joined only when near)
    ctx.strokeStyle = css('--radar-ink', '#7fe3ff'); ctx.lineWidth = 1.4 * dpr; ctx.beginPath(); let px = null; let py = null;
    const f = footprint(pov, 96); for (const p of [...f, f[0]]) { const [x, y] = project(p.lat, p.lng, w, h); if (px !== null && Math.abs(x - px) < w / 3) { ctx.moveTo(px, py); ctx.lineTo(x, y); } px = x; py = y; }
    ctx.stroke();
    ctx.fillStyle = css('--radar-ink', '#7fe3ff'); ctx.fillRect(cx - 2 * dpr, cy - 2 * dpr, 4 * dpr, 4 * dpr);
    const where = api.placeName?.(pov.lat, pov.lng) ?? ''; whereEl.textContent = where; cv.setAttribute('aria-label', radarWords(last, where));
  }
  let timer = 0; // ten pictures a second for the sweep; one every 2 s when motion is reduced
  function start() { stop(); draw(); timer = setInterval(() => { if (!document.hidden) draw(); }, reduce ? 2000 : 100); }
  function stop() { clearInterval(timer); timer = 0; }
    // click or drag: the globe goes there, at the height it is at now
  const go = (e, ms) => { const r = cv.getBoundingClientRect(); const p = unproject(e.clientX - r.left, e.clientY - r.top, r.width, r.height); globe.pointOfView({ lat: Math.max(-85, Math.min(85, p.lat)), lng: p.lng, altitude: globe.pointOfView().altitude }, reduce ? 0 : ms); };
  let dragging = false;
  cv.addEventListener('pointerdown', (e) => { dragging = true; cv.setPointerCapture?.(e.pointerId); go(e, 500); });
  cv.addEventListener('pointermove', (e) => { if (dragging) go(e, 0); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { dragging = false; });
  cv.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation();
    const step = Math.max(2, Math.min(30, horizonDeg(state.pov.altitude) / 3)); globe.pointOfView({ lat: Math.max(-85, Math.min(85, state.pov.lat + d[0] * step)), lng: ((state.pov.lng + d[1] * step + 540) % 360) - 180, altitude: globe.pointOfView().altitude }, reduce ? 0 : 300);
  });
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  /** Shown when asked for, or (when nobody has said) with the Command look. */
  const wanted = () => { const s = saved(); return s === '1' || (s === null && document.documentElement.dataset.console === 'command'); };
  function show(on, keep = true) {
    if (keep) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* this visit only */ } }
    box.hidden = !on; document.body.classList.toggle('radar-on', !!on); if (on) start(); else stop();
    document.querySelectorAll('[data-tool="radar"]').forEach((b) => b.setAttribute('aria-pressed', String(!!on)));
    return on;
  }
  box.querySelector('.radar-x').addEventListener('click', () => show(false));
  new MutationObserver(() => { landKey = ''; if (saved() === null) show(wanted(), false); else draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-console', 'data-theme'] });
  if (wanted()) show(true, false);
  return { show, toggle: () => show(box.hidden), get on() { return !box.hidden; }, draw, get blips() { return last.map((b) => ({ id: b.id, n: b.n, drawn: b.pts.length })); }, el: box };
}
