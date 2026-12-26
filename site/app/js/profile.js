// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.86 Elevation profile: the ground (and the sea floor) under a measured line, from the
// same Terrain Tiles the street-level views use (Mapzen / Tilezen on the AWS Registry of Open Data, heights in the
// colour of each pixel). The line is sampled at evenly spaced points along the great circle; the tile zoom is the
// deepest at which the whole line needs no more than 24 tiles, so a walk across a town is read at a few metres a
// pixel and an ocean crossing at a few kilometres.
import { TERRAIN_URL, decodeTerrarium } from './landscape.js';

const R_KM = 6371.0088; const D = Math.PI / 180;
const worldPx = (lat, lng, z) => {
  const s = 256 * 2 ** z; const r = Math.max(-85, Math.min(85, lat)) * D;
  return [((lng + 180) / 360) * s, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s];
};

/** n + 1 evenly spaced points on the great circle from a to b, each [lat, lng, km from a]. */
export function along(a, b, n = 240) {
  const [p1, l1, p2, l2] = [a[0] * D, a[1] * D, b[0] * D, b[1] * D];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    if (d < 1e-9) { out.push([a[0], a[1], 0]); continue; }
    const A = Math.sin((1 - f) * d) / Math.sin(d); const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2); const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2); const z = A * Math.sin(p1) + B * Math.sin(p2);
    out.push([Math.atan2(z, Math.hypot(x, y)) / D, Math.atan2(y, x) / D, f * d * R_KM]);
  }
  return out;
}

const tilesAt = (pts, z) => { const N = 2 ** z; return [...new Set(pts.map(([la, lo]) => { const [x, y] = worldPx(la, lo, z); return `${((Math.floor(x / 256) % N) + N) % N}/${Math.floor(y / 256)}`; }))]; };

/** The deepest zoom (14 at most) at which the points need no more than maxTiles tiles, and those tiles. */
export function pickZoom(pts, maxTiles = 24) {
  for (let z = 14; z >= 1; z--) {
    const tiles = tilesAt(pts, z); if (tiles.length <= maxTiles) return { z, tiles };
  }
  return { z: 0, tiles: ['0/0'] };
}

/** Climb, descent, highest and lowest from a list of heights (climb counts only rises over 2 m, against noise). */
export function stats(pts) {
  let up = 0; let down = 0; let hi = pts[0]; let lo = pts[0]; let ref = pts[0][3];
  for (const p of pts) {
    if (p[3] > hi[3]) hi = p; if (p[3] < lo[3]) lo = p;
    const dh = p[3] - ref; if (dh > 2) { up += dh; ref = p[3]; } else if (dh < -2) { down -= dh; ref = p[3]; }
  }
  const sea = pts.filter((p) => p[3] < 0).length / pts.length;
  return { up, down, hi, lo, sea };
}

function loadTile(z, key) {
  const [x, y] = key.split('/').map(Number);
  return new Promise((resolve) => {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); resolve(g.getImageData(0, 0, c.width, c.height)); };
    img.onerror = () => resolve(null);
    img.src = TERRAIN_URL(z, x, y);
  });
}

/** Heights along a → b: [[lat, lng, km, metres], ...], with z, the tile zoom, and missing, how many tiles failed. */
async function readAt(pts, z, tiles) {
  const got = new Map(await Promise.all(tiles.map(async (k) => [k, await loadTile(z, k)])));
  const N = 2 ** z;
  const hs = pts.map(([la, lo]) => {
    const [x, y] = worldPx(la, lo, z); const tx = ((Math.floor(x / 256) % N) + N) % N; const ty = Math.floor(y / 256);
    const im = got.get(`${tx}/${ty}`); if (!im) return null;
    const px = Math.min(255, Math.floor(x) - Math.floor(x / 256) * 256); const py = Math.min(255, Math.floor(y) - ty * 256);
    const i = (py * im.width + px) * 4; return decodeTerrarium(im.data[i], im.data[i + 1], im.data[i + 2]);
  });
  return { hs, missing: tiles.filter((k) => !got.get(k)).length };
}

/** The deepest zoom of the Terrain Tiles that still carries the sea floor (ETOPO1); past it the sea reads 0 m. */
export const SEA_FLOOR_ZOOM = 10;

/** Heights along a → b: { pts: [[lat, lng, km, metres], ...], z (tile zoom), missing (tiles that failed), seaZ }. */
export async function profileAlong(a, b, n = 240) {
  const pts = along(a, b, n); const { z, tiles } = pickZoom(pts);
  const first = await readAt(pts, z, tiles); const hs = first.hs; let { missing } = first; let seaZ = null;
  // close up, the tiles flatten the sea to 0 m: read those points again at the deepest zoom that has the sea floor
  const flat = z > SEA_FLOOR_ZOOM ? pts.map((p, i) => (hs[i] === 0 ? i : -1)).filter((i) => i >= 0) : [];
  if (flat.length) {
    const sub = flat.map((i) => pts[i]); const zz = Math.min(pickZoom(sub, 12).z, SEA_FLOOR_ZOOM);
    const again = await readAt(sub, zz, tilesAt(sub, zz));
    flat.forEach((i, k) => { if (again.hs[k] != null && again.hs[k] < 0) hs[i] = again.hs[k]; });
    missing += again.missing; seaZ = zz;
  }
  const ok = pts.map((p, i) => [p[0], p[1], p[2], hs[i]]).filter((p) => p[3] != null);
  return { pts: ok, z, missing, seaZ };
}

const fmtM = (m) => `${Math.round(m).toLocaleString()} m`;
const fmtKmShort = (km) => (km < 10 ? `${km.toFixed(km < 1 ? 2 : 1)} km` : `${Math.round(km).toLocaleString()} km`);

/** The chart: an SVG of the ground (earth tones) and the sea (blue, down to the sea floor), with axes and labels. */
export function profileSvg(pts, { w = 340, h = 150 } = {}) {
  const L = 44; const Rm = 8; const T = 10; const B = 22; const W = w - L - Rm; const H = h - T - B;
  const km = pts[pts.length - 1][2] || 1; let lo = Math.min(0, ...pts.map((p) => p[3])); let hi = Math.max(...pts.map((p) => p[3]));
  if (hi - lo < 20) { hi += 10; lo -= 10; }
  const pad = (hi - lo) * 0.08; hi += pad; lo -= lo < 0 ? pad : 0;
  const X = (k) => L + (k / km) * W; const Y = (m) => T + (1 - (m - lo) / (hi - lo)) * H; const y0 = Y(0);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[2]).toFixed(1)},${Y(p[3]).toFixed(1)}`).join('');
  const ground = `${line}L${X(km).toFixed(1)},${(T + H).toFixed(1)}L${L},${(T + H).toFixed(1)}Z`;
  const sea = lo < 0 ? `<rect x="${L}" y="${y0.toFixed(1)}" width="${W}" height="${(T + H - y0).toFixed(1)}" fill="url(#pf-sea)" clip-path="url(#pf-below)"/>` : '';
  const ticks = [lo < 0 ? lo : null, 0, hi].filter((v) => v != null).map((v) => Math.round(v / 10) * 10);
  const yl = [...new Set(ticks)].map((v) => `<text x="${L - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${v.toLocaleString()} m</text><line x1="${L}" x2="${L + W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="pf-grid"/>`).join('');
  const xl = [0, 0.5, 1].map((f) => `<text x="${X(km * f).toFixed(1)}" y="${h - 6}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${fmtKmShort(km * f)}</text>`).join('');
  return `<svg class="pf-svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Elevation profile along the measured line">
    <defs><linearGradient id="pf-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b48a"/><stop offset="0.55" stop-color="#7f9a63"/><stop offset="1" stop-color="#3f5a3a"/></linearGradient>
      <linearGradient id="pf-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d7fb5" stop-opacity="0.85"/><stop offset="1" stop-color="#0e2a4a" stop-opacity="0.95"/></linearGradient>
      <clipPath id="pf-below"><path d="${line}L${X(km).toFixed(1)},${y0.toFixed(1)}L${L},${y0.toFixed(1)}Z"/></clipPath></defs>
    ${yl}<path d="${ground}" fill="url(#pf-land)" opacity="0.95"/>${sea}<path d="${line}" fill="none" stroke="#f1e6cc" stroke-width="1.2"/>
    ${xl}<line class="pf-cursor" x1="0" x2="0" y1="${T}" y2="${T + H}" visibility="hidden"/><circle class="pf-dot" r="3.5" visibility="hidden"/>
    <rect class="pf-hit" x="${L}" y="${T}" width="${W}" height="${H}" fill="transparent" data-km="${km}" data-l="${L}" data-w="${W}"/></svg>`;
}

/** The whole block for the Measure card: chart, readout and figures. */
export function profileHtml(res) {
  const { pts } = res; if (pts.length < 2) return '<p class="muted">No ground heights could be loaded for this line.</p>';
  const s = stats(pts); const km = pts[pts.length - 1][2];
  const rows = [['Highest', `${fmtM(s.hi[3])} at ${fmtKmShort(s.hi[2])}`], ['Lowest', `${s.lo[3] < 0 ? `${fmtM(-s.lo[3])} below sea level` : fmtM(s.lo[3])} at ${fmtKmShort(s.lo[2])}`],
    ['Climb along the way', fmtM(s.up)], ['Descent along the way', fmtM(s.down)], ...(s.sea > 0.02 ? [['Over the sea', `${Math.round(s.sea * 100)} % of the line (the profile shows the sea floor)`]] : []),
    ['Average slope', `${(((s.hi[3] - s.lo[3]) / Math.max(1, Math.abs(s.hi[2] - s.lo[2]) * 1000)) * 100).toFixed(1)} % from the lowest to the highest point`]];
  const res1 = (40075 * Math.cos(((pts[0][0] + pts[pts.length - 1][0]) / 2) * D)) / (256 * 2 ** res.z);
  return `<div class="pf" data-pf>
      <div class="pf-head"><b>Elevation profile</b><span class="pf-read" aria-live="polite">Move along the chart to read a point</span></div>
      ${profileSvg(pts)}
      <dl class="rows">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <p class="muted">Heights from Terrain Tiles (Mapzen, open data on AWS), read every ${fmtKmShort(km / (pts.length - 1))} along the line at about ${res1 < 1 ? `${Math.round(res1 * 1000)} m` : `${res1.toFixed(1)} km`} a pixel${res.missing ? `; ${res.missing} tile${res.missing > 1 ? 's' : ''} did not load, so part of the line is left out` : ''}. Below sea level the line follows the sea floor (ETOPO1)${res.seaZ != null ? `, read more coarsely, at about ${((40075 * Math.cos(((pts[0][0] + pts[pts.length - 1][0]) / 2) * D)) / (256 * 2 ** res.seaZ)).toFixed(1)} km a pixel, because the close-up tiles hold no depths` : ''}.</p>
    </div>`;
}

/** Hover and keyboard reading on the chart; onPoint(lat, lng) lets the globe show where along the line it is. */
export function wireProfile(root, res, onPoint) {
  const box = root.querySelector('[data-pf]'); if (!box) return;
  const svg = box.querySelector('.pf-svg'); const hit = box.querySelector('.pf-hit'); const cur = box.querySelector('.pf-cursor'); const dot = box.querySelector('.pf-dot'); const read = box.querySelector('.pf-read');
  if (!svg || !hit) return;
  const { pts } = res; const km = +hit.dataset.km; const L = +hit.dataset.l; const W = +hit.dataset.w;
  const vb = svg.viewBox.baseVal; const ys = pts.map((p) => p[3]); let lo = Math.min(0, ...ys); let hi = Math.max(...ys);
  if (hi - lo < 20) { hi += 10; lo -= 10; } const pad = (hi - lo) * 0.08; hi += pad; lo -= lo < 0 ? pad : 0;
  const T = 10; const H = vb.height - T - 22; const Y = (m) => T + (1 - (m - lo) / (hi - lo)) * H;
  let idx = 0;
  const show = (i) => {
    idx = Math.max(0, Math.min(pts.length - 1, i)); const p = pts[idx]; const x = L + (p[2] / km) * W;
    cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x); dot.setAttribute('cy', Y(p[3])); dot.setAttribute('visibility', 'visible');
    read.textContent = `${fmtKmShort(p[2])} along: ${p[3] < 0 ? `${fmtM(-p[3])} below sea level` : fmtM(p[3])}`;
    onPoint?.(p[0], p[1]);
  };
  const at = (e) => { const r = svg.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * vb.width; const f = (vx - L) / W; show(Math.round(f * (pts.length - 1))); };
  svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at);
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + step); } else if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - step); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); } else if (e.key === 'End') { e.preventDefault(); show(pts.length - 1); }
  });
}
