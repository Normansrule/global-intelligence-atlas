// SPDX-License-Identifier: AGPL-3.0-only
// v2.81 Global Intelligence Atlas: the map drawing behind the printed Atlas book (book.js). Everything here is
// plain geometry worked out on the device, so the book can be made with no internet:
//   • Equal Earth (Šavrič, Patterson and Jenny 2018) for the world maps: equal-area, so every country prints at
//     its true size relative to the others, with a shape that reads like a globe;
//   • Lambert azimuthal equal-area (Snyder 1987, p. 182–190) centred on each continent, the projection national
//     atlases use for continents;
//   • azimuthal equidistant about the celestial poles for the star charts;
//   • an orthographic globe painted pixel by pixel from the real NASA Blue Marble (and planet) pictures.
// SVG output is in tenths of a millimetre, so a line or a letter keeps its printed size on any paper.

const D2R = Math.PI / 180;

/** Natural Earth rings in book-map.json: deltas in hundredths of a degree → [[lng, lat], …] */
export function decode(r) {
  const out = []; let x = 0; let y = 0;
  for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; out.push([x / 100, y / 100]); }
  return out;
}

// ---------------------------------------------------------------- projections (unit sphere, y up)
const A1 = 1.340264; const A2 = -0.081106; const A3 = 0.000893; const A4 = 0.003796; const M = Math.sqrt(3) / 2;
/** Equal Earth. x in about ±2.71, y in about ±1.32. */
export function equalEarth(lng, lat) {
  const l = lng * D2R; const p = lat * D2R;
  const t = Math.asin(M * Math.sin(p)); const t2 = t * t; const t6 = t2 * t2 * t2;
  const x = (l * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
  const y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  return [x, y];
}
equalEarth.extent = [-2.7064, -1.3173, 2.7064, 1.3173];

/** Lambert azimuthal equal-area about (lng0, lat0). Points more than `limit` degrees away are pulled back to that
 *  circle along their own bearing, so a country that runs off round the back of the Earth still closes neatly
 *  (that edge is far outside the printed frame). */
export function laea(lng0, lat0, limit = 80) {
  const s0 = Math.sin(lat0 * D2R); const c0 = Math.cos(lat0 * D2R); const cl = Math.cos(limit * D2R); const rl = 2 * Math.sin((limit * D2R) / 2);
  return (lng, lat) => {
    const p = lat * D2R; const dl = (lng - lng0) * D2R;
    const sp = Math.sin(p); const cp = Math.cos(p); const cd = Math.cos(dl);
    const cosc = s0 * sp + c0 * cp * cd;
    const dx = cp * Math.sin(dl); const dy = c0 * sp - s0 * cp * cd;
    if (cosc < cl) { const n = Math.hypot(dx, dy) || 1; return [(dx / n) * rl, (dy / n) * rl, false]; }
    const k = Math.sqrt(2 / (1 + cosc));
    return [k * dx, k * dy, true];
  };
}

/** Plate carrée (for laying lines over the equirectangular NASA pictures). */
export const plate = (lng, lat) => [lng * D2R, lat * D2R];
plate.extent = [-Math.PI, -Math.PI / 2, Math.PI, Math.PI / 2];

// ---------------------------------------------------------------- frames: projection → SVG units
/** Fit `extent` [x0, y0, x1, y1] (projected units) into a W × H box (SVG units), centred. */
export function frame(proj, extent, W, H, pad = 0) {
  const [x0, y0, x1, y1] = extent;
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = W / 2 - ((x0 + x1) / 2) * s; const oy = H / 2 + ((y0 + y1) / 2) * s;
  const f = (lng, lat) => { const [x, y, ok] = proj(lng, lat); return [ox + x * s, oy - y * s, ok !== false]; };
  f.scale = s; f.W = W; f.H = H; f.inside = ([x, y]) => x >= 0 && y >= 0 && x <= W && y <= H;
  return f;
}

const r1 = (v) => Math.round(v * 10) / 10;
/** An SVG path for one ring (closed) or line (open), drawn through frame f. Long straight jumps (more than half
 *  the frame across, which only happen at a projection's edge) lift the pen. */
export function pathOf(pts, f, closed = true, densify = 0) {
  let d = ''; let px = null; let py = null;
  const seq = densify ? dense(pts, densify) : pts;
  for (const [lng, lat] of seq) {
    const [x, y] = f(lng, lat);
    if (px === null) d += `M${r1(x)} ${r1(y)}`;
    else if (Math.abs(x - px) > f.W * 0.5 && !closed) d += `M${r1(x)} ${r1(y)}`;
    else if (Math.abs(x - px) >= 0.15 || Math.abs(y - py) >= 0.15) d += `L${r1(x)} ${r1(y)}`; else continue;
    px = x; py = y;
  }
  return closed && d ? `${d}Z` : d;
}
/** Add points along long edges (graticule lines are curves in every projection but plate carrée). */
function dense(pts, stepDeg) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]; out.push(a); const b = pts[i + 1]; if (!b) break;
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / stepDeg);
    for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** Meridians and parallels every `step` degrees as one path. */
export function graticule(f, step = 30, latMax = 90) {
  let d = '';
  for (let lng = -180; lng <= 180; lng += step) d += pathOf([[lng, -latMax], [lng, latMax]], f, false, 2);
  for (let lat = -90 + step; lat < 90; lat += step) if (Math.abs(lat) <= latMax) d += pathOf([[-180, lat], [180, lat]], f, false, 2);
  return d;
}
/** The outline of the whole Earth in frame f (for the world maps' ocean and edge). */
export function sphereOutline(f) { return pathOf([[-180, -90], [-180, 90], [180, 90], [180, -90]], f, true, 1); }

/** Projected area and centroid of a ring of SVG points (shoelace). */
export function ringStats(pts) {
  let a = 0; let cx = 0; let cy = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const c = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
    a += c; cx += (pts[j][0] + pts[i][0]) * c; cy += (pts[j][1] + pts[i][1]) * c;
  }
  a /= 2; return { area: Math.abs(a), cx: a ? cx / (6 * a) : pts[0][0], cy: a ? cy / (6 * a) : pts[0][1] };
}

// ---------------------------------------------------------------- labels that do not collide
/** Greedy placement: items in priority order, each tries its spots (right, left, above, below or centred) and
 *  keeps the first that overlaps nothing already placed and stays inside the frame. Returns placed labels. */
export function placeLabels(items, W, H, taken = []) {
  const boxes = [...taken]; const out = [];
  const hit = (b) => b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H || boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  for (const it of items) {
    const w = it.text.length * it.size * (it.wide ?? 0.52) + 4; const h = it.size * 1.1; const g = it.gap ?? it.size * 0.45;
    const spots = it.centre
      ? [[it.x - w / 2, it.y - h / 2, 'middle', it.x, it.y + it.size * 0.35]]
      : [[it.x + g, it.y - h / 2, 'start', it.x + g + 2, it.y + it.size * 0.35], [it.x - g - w, it.y - h / 2, 'end', it.x - g - 2, it.y + it.size * 0.35],
        [it.x - w / 2, it.y - g - h, 'middle', it.x, it.y - g - it.size * 0.25], [it.x - w / 2, it.y + g, 'middle', it.x, it.y + g + it.size * 0.85]];
    for (const [x0, y0, anchor, tx, ty] of spots) {
      const b = { x0, y0, x1: x0 + w, y1: y0 + h };
      if (hit(b)) continue;
      boxes.push(b); out.push({ ...it, anchor, tx, ty }); break;
    }
  }
  return out;
}
export const keepOut = (x, y, r) => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r });

// ---------------------------------------------------------------- painted globes
const imgCache = new Map();
export function loadImage(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((resolve, reject) => { const i = new Image(); i.decoding = 'async'; i.onload = () => resolve(i); i.onerror = () => reject(new Error(`could not load ${src}`)); i.src = src; }));
  return imgCache.get(src);
}
/** Paint an orthographic globe of an equirectangular picture, seen from (lng0, lat0), lit from `light`
 *  ([lng, lat] of the point under the Sun, or null for even light), with a thin air glow for the Earth.
 *  Returns a PNG data address. */
export async function paintGlobe(src, size, { lng0 = 0, lat0 = 0, light = null, air = false, bg = null } = {}) {
  const im = await loadImage(src);
  const tw = Math.min(im.naturalWidth, 4096); const th = Math.round(tw / 2);
  const tc = document.createElement('canvas'); tc.width = tw; tc.height = th;
  const tx = tc.getContext('2d', { willReadFrequently: true }); tx.drawImage(im, 0, 0, tw, th);
  const tex = tx.getImageData(0, 0, tw, th).data;
  const c = document.createElement('canvas'); c.width = size; c.height = size; const cx = c.getContext('2d');
  if (bg) { cx.fillStyle = bg; cx.fillRect(0, 0, size, size); }
  const R = size * (air ? 0.46 : 0.49); const mid = size / 2;
  const out = cx.getImageData(0, 0, size, size); const o = out.data;
  const s0 = Math.sin(lat0 * D2R); const c0 = Math.cos(lat0 * D2R);
  let L = null;
  if (light) { const la = light[1] * D2R; const lo = light[0] * D2R; L = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; }
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5 - mid) / R; const y = (mid - py - 0.5) / R; const rr = x * x + y * y;
      const i = (py * size + px) * 4;
      if (rr > 1) {
        if (air && rr < 1.1) { const a = (1 - (Math.sqrt(rr) - 1) / 0.0488) ** 2; o[i] = 120; o[i + 1] = 170; o[i + 2] = 255; o[i + 3] = Math.max(0, Math.min(255, a * 110)); }
        continue;
      }
      const z = Math.sqrt(1 - rr);
      // inverse orthographic: (x, y, z) in the view frame → latitude and longitude
      const lat = Math.asin(y * c0 + z * s0); const lng = lng0 * D2R + Math.atan2(x, z * c0 - y * s0);
      let u = (((lng / (2 * Math.PI)) + 0.5) % 1 + 1) % 1; const v = 0.5 - lat / Math.PI;
      const ti = (Math.min(th - 1, Math.max(0, Math.floor(v * th))) * tw + Math.floor(u * tw)) * 4;
      let k = 0.35 + 0.65 * Math.pow(z, 0.35); // limb darkening, gentle
      if (L) {
        const cl = Math.cos(lat); const n = [cl * Math.cos(lng), cl * Math.sin(lng), Math.sin(lat)];
        const d = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
        k *= 0.18 + 0.82 * Math.max(0, Math.min(1, d * 1.6 + 0.15));
      }
      let r = tex[ti] * k; let g = tex[ti + 1] * k; let b = tex[ti + 2] * k;
      if (air) { const h = Math.pow(1 - z, 3) * 0.55; r = r * (1 - h) + 120 * h; g = g * (1 - h) + 170 * h; b = b * (1 - h) + 255 * h; }
      o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255;
    }
  }
  cx.putImageData(out, 0, 0);
  return c.toDataURL('image/png');
}

// ---------------------------------------------------------------- great circles and the Sun
export function gcKm(a, b) {
  const p1 = a[1] * D2R; const p2 = b[1] * D2R; const dp = p2 - p1; const dl = (b[0] - a[0]) * D2R;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Hours of daylight at latitude `lat` on day-of-year n (NOAA's approximate declination, refraction and the
 *  Sun's half-width: −0.833°). Returns [sunrise, sunset] in local solar hours, or 0/24 for polar night/day. */
export function daylight(lat, n) {
  const g = (2 * Math.PI / 365) * (n - 1);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = (Math.sin(-0.833 * D2R) - Math.sin(lat * D2R) * Math.sin(decl)) / (Math.cos(lat * D2R) * Math.cos(decl));
  if (cosH >= 1) return { len: 0 };
  if (cosH <= -1) return { len: 24 };
  const H = Math.acos(cosH) / D2R / 15;
  return { len: 2 * H, rise: 12 - H, set: 12 + H };
}
