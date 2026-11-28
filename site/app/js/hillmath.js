// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the sums behind the hilltop view (v2.40), kept apart from three.js so they can be tested
// on their own. Local metres around one point: x east, y north, heights in metres above sea level.

const D = Math.PI / 180;

/** Compass bearing (degrees from north, clockwise) of a local offset. */
export const bearingOf = (dx, dy) => ((Math.atan2(dx, dy) / D) + 360) % 360;
const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** "north-east" and so on, for a bearing. */
export const compassWord = (deg) => WORDS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** How far you can see to the horizon from `eyeM` metres up, in km (geometric horizon, with normal refraction). */
export const horizonKm = (eyeM) => 3.57 * Math.sqrt(Math.max(0, eyeM));
/** Distance as words: "350 m", "2.4 km", "18 km". */
export const distWords = (m) => (m < 950 ? `${Math.round(m / 10) * 10} m` : m < 9500 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000)} km`);

/**
 * Where to stand: the highest ground in a ring around the centre (not on top of it, so the city is in front of you).
 * `grid` is an elevation grid ({ n, radiusM, heights (row 0 = south), ground }). Returns { x, y, h, relief, flat,
 * dist, facing } where relief is how far the spot rises above the centre and flat means the land gives no real hill.
 */
export function pickHill(grid, { minM = 700, maxM = 4500, flatM = 40 } = {}) {
  const { n, radiusM, heights, ground } = grid; const step = (2 * radiusM) / (n - 1);
  let best = null; let lo = Infinity; let hi = -Infinity;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const x = -radiusM + c * step; const y = -radiusM + r * step; const d = Math.hypot(x, y);
    const h = heights[r * n + c]; if (d <= maxM) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (d < minM || d > maxM || h <= 0.5) continue;
    const score = h - d * 0.004; // a little nearer wins a tie, so the city is not lost in the haze
    if (!best || score > best.score) best = { x, y, h, d, score };
  }
  if (!best) best = { x: 0, y: -minM, h: ground, d: minM };
  const relief = best.h - ground; const flat = relief < flatM && hi - lo < flatM * 2;
  return { x: best.x, y: best.y, h: best.h, relief, flat, dist: best.d, facing: bearingOf(-best.x, -best.y) };
}

/** The three heights you can look from (metres above the ground under you). */
export const EYES = [
  { key: 'hill', label: 'On the hill', m: 30, about: 'about the height of a lookout tower' },
  { key: 'drone', label: 'Drone', m: 120, about: 'the usual ceiling for small drones (120 m in the EU and UK, 400 ft in the US)' },
  { key: 'heli', label: 'Helicopter', m: 450, about: 'about where a sightseeing helicopter flies' },
];

/** What kind of place an OpenStreetMap feature is, as { kind, rank } (lower rank shows first). Null if not wanted. */
export function poiKind(t = {}) {
  if (t.natural === 'peak' || t.natural === 'volcano') return { kind: t.natural === 'volcano' ? 'Volcano' : 'Peak', rank: 1 };
  if (t.tourism === 'viewpoint') return { kind: 'Viewpoint', rank: 3 };
  if (t.tourism === 'attraction' || t.tourism === 'museum' || t.tourism === 'zoo' || t.tourism === 'theme_park') return { kind: { attraction: 'Sight', museum: 'Museum', zoo: 'Zoo', theme_park: 'Theme park' }[t.tourism], rank: 2 };
  if (t.historic && t.historic !== 'yes' && !/memorial|wayside|boundary|milestone/.test(t.historic)) return { kind: t.historic === 'castle' ? 'Castle' : t.historic === 'monument' ? 'Monument' : 'Historic site', rank: 2 };
  if (t.man_made === 'tower' || t.man_made === 'lighthouse' || t.man_made === 'bridge') return { kind: { tower: 'Tower', lighthouse: 'Lighthouse', bridge: 'Bridge' }[t.man_made], rank: 2 };
  if (t.amenity === 'place_of_worship') return { kind: 'Place of worship', rank: 4 };
  if (t.leisure === 'stadium' || t.building === 'stadium') return { kind: 'Stadium', rank: 3 };
  if (t.leisure === 'park' || t.leisure === 'garden' || t.boundary === 'national_park') return { kind: t.boundary ? 'National park' : 'Park', rank: 4 };
  if (t.natural === 'water' || t.water === 'lake' || t.waterway === 'river') return { kind: t.waterway ? 'River' : 'Lake', rank: 4 };
  if (t.amenity === 'university' || t.amenity === 'hospital') return { kind: t.amenity === 'university' ? 'University' : 'Hospital', rank: 5 };
  if (t.railway === 'station' || t.aeroway === 'aerodrome') return { kind: t.railway ? 'Station' : 'Airport', rank: 4 };
  if (t.place === 'city' || t.place === 'town') return { kind: t.place === 'city' ? 'City' : 'Town', rank: 2 };
  if (t.place === 'suburb' || t.place === 'quarter' || t.place === 'neighbourhood' || t.place === 'village') return { kind: t.place === 'village' ? 'Village' : 'District', rank: 5 };
  return null;
}

/**
 * Which pop-ups to show: drop names seen twice, keep the best ranked and nearer ones, at most `max`.
 * Each item needs { name, rank, dist }.
 */
export function choosePois(items, max = 40) {
  const seen = new Set(); const out = [];
  for (const p of [...items].sort((a, b) => a.rank - b.rank || a.dist - b.dist)) {
    const k = String(p.name).toLowerCase().trim(); if (!k || seen.has(k)) continue; seen.add(k); out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Lay pop-up labels on the screen without overlap: `boxes` are { x, y, w, h, prio } (lower prio first). A label that
 * would cover a better one is lifted up to `lifts` rows higher on a longer stem; if that does not help it is left out
 * until you turn towards it. Returns a Map from each kept index to how far it was lifted (pixels).
 */
export function placeLabels(boxes, pad = 4, lifts = 2) {
  const order = boxes.map((b, i) => i).sort((a, b) => boxes[a].prio - boxes[b].prio); const kept = []; const ok = new Map();
  const hits = (b) => kept.some((k) => b.x < k.x + k.w + pad && b.x + b.w + pad > k.x && b.y < k.y + k.h + pad && b.y + b.h + pad > k.y);
  for (const i of order) {
    const b = boxes[i];
    for (let n = 0; n <= lifts; n++) {
      const dy = n * (b.h + pad + 6); const c = { ...b, y: b.y - dy };
      if ((n > 0 && c.y < 60) || hits(c)) continue; // lifted labels stay below the top bar
      kept.push(c); ok.set(i, dy); break;
    }
  }
  return ok;
}

/** Imagery tiles to drape over ±radiusM around a point: { z, x0, y0, nx, ny, tiles: [[x, y]] } (Web Mercator). */
export function drapeTiles(lat, lng, radiusM, maxTiles = 64) {
  const mLat = 110_540; const mLng = 111_320 * Math.cos(lat * D);
  const s = lat - radiusM / mLat; const nn = lat + radiusM / mLat; const w = lng - radiusM / mLng; const e = lng + radiusM / mLng;
  for (let z = 16; z >= 8; z--) {
    const [x0, y0] = tileXY(nn, w, z); const [x1, y1] = tileXY(s, e, z);
    const nx = x1 - x0 + 1; const ny = y1 - y0 + 1;
    if (nx * ny <= maxTiles) { const tiles = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles.push([x, y]); return { z, x0, y0, nx, ny, tiles }; }
  }
  return null;
}
/** The Web Mercator tile holding a point. */
export function tileXY(lat, lng, z) {
  const n = 2 ** z; const r = Math.max(-85, Math.min(85, lat)) * D;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)];
}
/** A tile's north-west corner as latitude and longitude. */
export function tileCorner(x, y, z) {
  const n = 2 ** z; const lng = (x / n) * 360 - 180; const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / D;
  return [lat, lng];
}

/** The Sun's direction in local axes (x east, y north, z up) from its elevation and compass bearing in degrees. */
export const sunVector = (elDeg, azDeg) => [Math.sin(azDeg * D) * Math.cos(elDeg * D), Math.cos(azDeg * D) * Math.cos(elDeg * D), Math.sin(elDeg * D)];
