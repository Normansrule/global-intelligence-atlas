// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the world around you up close (v2.19). Everything here comes from the same OpenStreetMap
// answer as the close-up roads (closeup.js), built in local metres (x east, y north, z up) and drawn in a handful of
// draw calls:
//   • Buildings with facades: rows of windows one storey (about 3.2 m) apart, glass curtain walls on towers, shop
//     windows at street level on shops and offices, brick, stone, plaster or concrete colours, roofs in slate,
//     terracotta or tar. They are lit by the real Sun (from its position now), so the sunny and shaded sides are
//     right, and after dark about a third of the windows glow, each its own warm or cool colour.
//   • The ground: parks, grass, woods and fields in their greens; rivers, canals, lakes and ponds with ripples that
//     catch the Sun and the sky; pavements beside every road; lane lines (yellow in the Americas, white elsewhere),
//     edge lines and zebra crossings.
//   • Trees: the ones mapped one by one in OpenStreetMap, plus trees scattered through parks and woods.
//   • Street lamps along town roads, each throwing a warm pool of light on the road after dark.
// Distant parts fade into the haze of the air, as they do when you look across a real city.
// The shapes, heights and places are real (OpenStreetMap); the windows, colours and lamps are drawn to look right,
// not mapped one by one.
import { THREE } from '../vendor/vendor.min.mjs';
import { buildingHeight, toLocal } from './landscape.js';

const D2R = Math.PI / 180;
// ------------------------------------------------------------------ pure helpers (tested in test_v219.py)
/** A seeded random number generator, so a place looks the same each time you come back. */
export const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Is a point inside a polygon (ray casting)? */
export function inside(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i]; const [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) c = !c; }
  return c;
}
/** Area of a polygon (m², always positive). */
export function area(ring) { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]); return Math.abs(a / 2); }
/** What a piece of the map is, for the ground: 'water' | 'wood' | 'green' | 'sand' | 'river' (a line) | null. */
export function groundKind(t = {}) {
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin') return 'water';
  if (t.waterway && ['river', 'canal', 'stream'].includes(t.waterway)) return 'river';
  if (t.landuse === 'forest' || t.natural === 'wood' || t.natural === 'scrub') return 'wood';
  if (t.natural === 'beach' || t.natural === 'sand') return 'sand';
  if (['park', 'garden', 'pitch', 'playground', 'golf_course', 'common', 'dog_park'].includes(t.leisure) || ['grass', 'meadow', 'recreation_ground', 'village_green', 'cemetery', 'allotments', 'orchard', 'vineyard', 'farmland'].includes(t.landuse) || t.natural === 'grassland') return 'green';
  return null;
}
/** How wide a mapped river line is drawn when it has no mapped banks (m). */
export const RIVER_W = { river: 28, canal: 14, stream: 4 };
/** How many windows are lit at a local hour, relative to an ordinary evening: most in the evening, few after 1 a.m. */
export function windowsLit(hour) { const h = ((hour % 24) + 24) % 24; return h >= 17 && h < 23 ? 1.2 : h >= 23 || h < 1 ? 0.85 : h < 5 ? 0.3 : h < 8 ? 0.65 : 0.9; }
/** The look of a building from its tags and height: { style, floorH, levels }.
 *  style 0 punched windows (homes, flats), 1 glass curtain wall (towers and offices), 2 houses, 3 sheds and factories. */
export function facadeStyle(tags = {}, h = 10) {
  const b = tags.building; const lv = parseFloat(tags['building:levels']);
  const levels = Number.isFinite(lv) && lv > 0 ? lv : Math.max(1, Math.round(h / 3.2));
  const floorH = Math.max(2.6, Math.min(5, h / levels));
  let style = 0;
  // v2.79 churches, temples, castles and other old stone landmarks: tall, narrow arched windows in masonry
  if (WORSHIP.has(b) || tags.amenity === 'place_of_worship' || ['castle', 'church', 'monastery', 'fort', 'city_gate', 'tower'].includes(tags.historic)) return { style: 5, floorH: Math.max(5, Math.min(8, h / Math.max(1, Math.round(h / 6.5)))), levels: Math.max(1, Math.round(h / 6.5)) };
  if (['industrial', 'warehouse', 'garage', 'garages', 'shed', 'hut', 'roof', 'carport', 'barn', 'farm_auxiliary'].includes(b)) style = 3;
  else if (['house', 'detached', 'semidetached_house', 'bungalow', 'terrace', 'farm'].includes(b) || (b === 'yes' && h <= 8)) style = 2;
  else if (h >= 45 || (['office', 'commercial'].includes(b) && h >= 20)) style = 1;
  return { style, floorH, levels };
}
const WORSHIP = new Set(['church', 'cathedral', 'chapel', 'mosque', 'temple', 'synagogue', 'shrine', 'monastery', 'basilica', 'castle', 'religious']);
/** Pieces of polygon from an Overpass relation: outer member ways joined end to end into closed rings. */
export function relationRings(el, inner = false) { // v2.79 inner = true: the holes (courtyards) instead of the outer rings
  const parts = (el.members ?? []).filter((m) => m.type === 'way' && (m.role === 'inner') === inner && m.geometry?.length >= 2).map((m) => m.geometry.map((g) => [g.lat, g.lon]));
  const rings = []; const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
  while (parts.length) {
    let ring = parts.shift(); let grew = true;
    while (!same(ring[0], ring.at(-1)) && grew) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (same(ring.at(-1), p[0])) ring = ring.concat(p.slice(1)); else if (same(ring.at(-1), p.at(-1))) ring = ring.concat(p.slice(0, -1).reverse());
        else continue;
        parts.splice(i, 1); grew = true; break;
      }
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}

// ------------------------------------------------------------------ v2.79 buildings as OpenStreetMap draws them in 3D
// Simple 3D Buildings (wiki: Simple 3D Buildings): a landmark is often mapped as an outline (building=*) plus the parts
// it is made of (building:part=*), each with its own height, base (min_height) and roof: the tower, the nave, the dome,
// the spire. When the parts cover the outline, the outline is not drawn, only its parts. Buildings mapped as relations
// keep their holes, so courtyards stay open to the sky.
const lalo = (lat0, lng0, pts) => { let r = pts.map(([la, lo]) => toLocal(lat0, lng0, la, lo)); if (r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01) r = r.slice(0, -1); return r; };
const signed = (ring) => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]); return a / 2; }; // > 0: anticlockwise
/** The centre of a ring's area (falls back to the mean of its corners). */
export function centroid(ring) {
  let a = 0; let x = 0; let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; a += f; x += (ring[j][0] + ring[i][0]) * f; y += (ring[j][1] + ring[i][1]) * f; }
  if (Math.abs(a) < 1e-9) return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  return [x / (3 * a), y / (3 * a)];
}
/** Is this element a building part (building:part=*, not "no")? */
export const isPart = (t = {}) => !!t['building:part'] && t['building:part'] !== 'no';
/** Is this element a building outline (building=*, not "no")? */
export const isOutline = (t = {}) => !!t.building && t.building !== 'no' && !isPart(t);
/**
 * Every building and building part in an Overpass answer as rings in local metres: [{ id, tags, ring (anticlockwise),
 * holes (clockwise), part, area }]. Outlines whose parts cover at least `cover` of them are left out (their parts stand
 * for them), as Simple 3D Buildings asks; `dropped` counts them.
 */
export function buildingItems(elements, lat0, lng0, { cover = 0.4 } = {}) {
  const out = [];
  for (const el of elements ?? []) {
    const t = el.tags; if (!t || !(isOutline(t) || isPart(t))) continue;
    const part = isPart(t); let groups = [];
    if (el.type === 'way' && el.geometry?.length >= 4) groups = [{ outer: el.geometry.map((g) => [g.lat, g.lon]), inners: [] }];
    else if (el.type === 'relation') {
      const inners = relationRings(el, true);
      groups = relationRings(el).map((outer) => ({ outer, inners: [] }));
      for (const h of inners) { const g = groups.find((o) => inside(h[0][0], h[0][1], o.outer)) ?? groups[0]; g?.inners.push(h); }
    }
    for (const g of groups) {
      const ring = lalo(lat0, lng0, g.outer); if (ring.length < 3) continue; if (signed(ring) < 0) ring.reverse();
      const holes = g.inners.map((h) => lalo(lat0, lng0, h)).filter((h) => h.length >= 3).map((h) => (signed(h) > 0 ? h.reverse() : h));
      out.push({ id: el.id, type: el.type, tags: t, ring, holes, part, area: area(ring) - holes.reduce((s, h) => s + area(h), 0) });
    }
  }
  const parts = out.filter((b) => b.part).map((b) => ({ b, c: centroid(b.ring), a: b.area }));
  const outlines = out.filter((b) => !b.part);
  for (const p of parts) p.b.parent = outlines.find((o) => inside(p.c[0], p.c[1], o.ring))?.tags ?? null; // a part looks like the building it belongs to
  let dropped = 0;
  const kept = out.filter((b) => {
    if (b.part || !parts.length) return true;
    let got = 0; for (const p of parts) if (inside(p.c[0], p.c[1], b.ring) && !b.holes.some((h) => inside(p.c[0], p.c[1], h))) got += p.a;
    if (got >= cover * b.area) { dropped++; return false; }
    return true;
  });
  kept.dropped = dropped; kept.parts = out.filter((b) => b.part).length;
  return kept;
}
/** Curved roofs: the profile from the eaves (s 1, z 0) to the top (s 0, z 1); s scales the footprint about its centre. */
export const CURVES = {
  dome: Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI / 2; return [Math.cos(a), Math.sin(a)]; }),
  // an onion dome swells out past the walls, then draws in to a point (St Basil's, Bavarian and Russian churches)
  onion: [[1, 0], [1.16, 0.1], [1.25, 0.24], [1.2, 0.38], [1.0, 0.52], [0.7, 0.66], [0.38, 0.8], [0.14, 0.92], [0, 1]],
  cone: [[1, 0], [0, 1]],
};
const CURVE_OF = { dome: 'dome', onion: 'onion', cone: 'cone', 'half-dome': 'dome', round: null };
/** How tall a curved roof is when it is not mapped: about the footprint's radius for a dome, more for an onion or spire. */
export function curvedHeight(shape, ring) { const r = Math.sqrt(area(ring) / Math.PI); return r * ({ dome: 1, onion: 1.6, cone: 2.4 }[shape] ?? 0); }

// ------------------------------------------------------------------ shaders (all shading in the local metres)
const COMMON = `uniform float uNight; uniform float uLit; uniform float uT; uniform vec3 uSun; uniform vec3 uCam; uniform float uHaze; uniform sampler2D uPhoto; uniform float uPhotoOn; uniform float uPhotoHalf; uniform float uGreenA;
// v2.53 the aerial photograph of this spot (0 outside it): roofs are taken from it, so from above the city is the real one
vec4 photoAt(vec2 xy) { vec2 uv = xy / (2.0 * uPhotoHalf) + 0.5; float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); float edge = smoothstep(0.0, 0.06, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y))); return vec4(texture2D(uPhoto, uv).rgb, uPhotoOn * inside * edge); }
vec3 haze(vec3 c, vec3 p) { float d = length(uCam - p); float f = 1.0 - exp(-d / uHaze); vec3 hz = mix(vec3(0.70, 0.79, 0.88), vec3(0.025, 0.035, 0.07), uNight); return mix(c, hz, f * 0.85); }
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// v2.63 how much of the Sun reaches this point past the neighbouring buildings and trees: the depth seen from the Sun
// (bakeShadows) compared at nine points around it, so the edge of a shadow is soft over about a metre
uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowMapOn; uniform float uShadowTexel;
float sunVis(vec3 p, vec3 n) {
  if (uShadowMapOn < 0.5) return 1.0;
  vec4 q = uShadowMat * vec4(p + n * 0.35, 1.0); vec3 c = q.xyz / q.w * 0.5 + 0.5;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float v = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) v += step(c.z - 0.0012, texture2D(uShadowMap, c.xy + vec2(float(i), float(j)) * uShadowTexel).r);
  return v / 9.0;
}`;
/** v2.79 the shared shading code (haze, the aerial photograph, the Sun's shadow map), for views that draw their own ground. */
export const WORLD_GLSL = COMMON;
const BLD_VS = `attribute vec4 aFac; attribute vec3 aInfo; attribute vec3 aCol; attribute float aId; varying vec4 vFac; varying vec3 vInfo; varying vec3 vCol; varying vec3 vN; varying vec3 vP; varying float vId;
void main() { vFac = aFac; vInfo = aInfo; vCol = aCol; vN = normal; vP = position; vId = aId; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BLD_FS = `${COMMON}
varying vec4 vFac; varying vec3 vInfo; varying vec3 vCol; varying vec3 vN; varying vec3 vP; varying float vId; uniform float uSel; uniform vec3 uSelC;
float box(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
void main() {
  vec3 n = normalize(vN); float sunUp = max(0.0, uSun.z);
  float vis = dot(n, uSun) > 0.0 ? sunVis(vP, n) : 1.0; // v2.63 in a neighbour's shadow?
  float direct = 0.62 * max(0.0, dot(n, uSun)) * smoothstep(-0.05, 0.12, uSun.z) * vis;
  float lam = 0.38 + direct + 0.12 * n.z;
  // v2.62 a low Sun shines through more air, which takes out the blue: golden light on the walls facing it
  vec3 sunC = mix(vec3(1.0, 0.66, 0.40), vec3(1.0), smoothstep(0.03, 0.35, uSun.z));
  vec3 lamC = vec3(lam) + direct * (sunC - vec3(1.0));
  // v2.47 sky light: shaded sides take the blue of the open sky, with a warm bounce from the street below; walls darken
  // towards the street, where the neighbours hide most of the sky (ambient occlusion), and roofs are not one flat colour
  vec3 amb = mix(vec3(1.06, 0.98, 0.90), vec3(0.88, 0.95, 1.10), 0.5 + 0.5 * n.z);
  float ao = vFac.w < 0.5 ? mix(0.62, 1.0, smoothstep(0.0, 9.0, vFac.y)) : 1.0;
  float mottle = vFac.w < 0.5 ? 1.0 : 0.88 + 0.24 * hash(floor(vP * 0.25));
  vec3 base = vCol * mix(lamC * amb * ao * mottle, vec3((0.10 + 0.05 * n.z) * ao), uNight);
  if (vFac.w > 0.5 && uPhotoOn > 0.5) { // a roof: the real one, from the aerial photograph (already lit by the Sun when it was taken)
    vec4 ph = photoAt(vP.xy); vec3 roofP = ph.rgb * mix(0.92 + 0.08 * smoothstep(-0.05, 0.25, uSun.z), 0.11, uNight);
    base = mix(base, roofP, ph.a);
  }
  vec3 c = base;
  if (vFac.w < 0.5) { // a wall: windows
    float sd = floor(vFac.z + 0.5); // the building's seed: a whole number, rounded so every pixel of a wall reads the same
    float u = vFac.x; float v = vFac.y; float fh = vInfo.x; int style = int(vInfo.y + 0.5); float H = vInfo.z;
    float colW = style == 1 ? 1.6 : style == 3 ? 7.0 : style == 5 ? 4.4 : 3.1;
    float fl = floor(v / fh); float fy = fract(v / fh); float ci = floor(u / colW); float cx = fract(u / colW);
    float aa = clamp(fwidth(u) / colW, 0.0, 1.0); float aay = clamp(fwidth(v) / fh, 0.0, 1.0);
    // v2.58 the trim that makes a wall read as built: a cornice under the eaves, a band over the ground floor, and sills
    float fw = max(fwidth(v), 0.02);
    float trim = style == 0 || style == 2 || style == 4 || style == 5 ? max(box(v, H - 0.55, H - 0.1, fw), box(v, fh - 0.14, fh + 0.06, fw) * step(1.5, H / fh)) : 0.0;
    if (style == 0 || style == 4) trim = max(trim, box(fy, 0.23, 0.28, aay) * box(cx, 0.2, 0.8, aa) * step(0.5, fl) * (1.0 - smoothstep(0.3, 0.6, max(aa, aay))));
    base *= 1.0 + 0.16 * trim * (1.0 - uNight);
    float w;
    if (style == 1) w = box(fy, 0.06, 0.94, aay) * box(cx, 0.05, 0.95, aa);
    else if (style == 3) w = box(fy, 0.55, 0.85, aay) * box(cx, 0.15, 0.85, aa) * step(0.5, fl + 0.5);
    else if (style == 5) { // v2.79 a tall lancet window with a round arch, in thick stone
      float ax = (cx - 0.5) / 0.11; float ay = (fy - 0.72) / 0.14;
      w = box(fy, 0.16, 0.86, aay) * box(cx, 0.39, 0.61, aa) * (fy < 0.72 ? 1.0 : step(ax * ax + ay * ay, 1.0));
    }
    else w = box(fy, 0.28, 0.82, aay) * box(cx, 0.24, 0.76, aa);
    if (fl < 0.5 && vInfo.y > 0.5 && vInfo.y < 1.5) w = box(fy, 0.08, 0.80, aay) * box(cx, 0.04, 0.96, aa); // shop windows at street level
    w *= step(0.6, v) * (1.0 - step(H - 0.7, v)); // none in the plinth or the parapet
    float cover = style == 1 ? 0.8 : style == 3 ? 0.1 : style == 5 ? 0.1 : 0.28; // how much of a wall is glass, seen from far away
    float far = smoothstep(0.35, 0.8, max(aa, aay)); w = mix(w, cover, far);
    vec3 view = normalize(uCam - vP); float fres = pow(1.0 - max(dot(n, view), 0.0), 2.0);
    vec3 glass = mix(vec3(0.10, 0.14, 0.19), vec3(0.55, 0.68, 0.80), 0.25 + 0.6 * fres) * mix(0.55 + 0.45 * sunUp, 0.06, uNight);
    if (style == 1) { // v2.79 a curtain wall mirrors the sky above the horizon and the darker street below it; panels differ a little
      vec3 rf = reflect(-view, n);
      vec3 sky = mix(vec3(0.66, 0.75, 0.84), vec3(0.20, 0.38, 0.62), smoothstep(0.0, 0.75, rf.z));
      sky = mix(sky, vec3(0.95, 0.72, 0.50), 0.45 * (1.0 - smoothstep(0.0, 0.3, uSun.z)) * smoothstep(-0.1, 0.1, uSun.z) * (1.0 - smoothstep(0.0, 0.4, rf.z)));
      vec3 refl = mix(vec3(0.24, 0.26, 0.28), sky, smoothstep(-0.5, 0.08, rf.z)); // seen from above, the far street and the horizon
      float pane = 0.9 + 0.18 * hash(vec3(fl, floor(ci / 2.0), sd + 11.0));
      glass = mix(vec3(0.08, 0.13, 0.17), refl * pane, 0.58 + 0.38 * fres) * mix(0.62 + 0.48 * sunUp, 0.07, uNight);
    }
    float h1 = hash(vec3(fl, ci, sd)); float h2 = hash(vec3(ci + 7.0, fl * 1.7, sd + 3.0));
    float share = (style == 3 ? 0.12 : style == 1 ? 0.40 : style == 5 ? 0.15 : 0.32) * uLit;
    float lit = step(h1, share);
    vec3 lamp = mix(vec3(1.0, 0.78, 0.48), vec3(0.82, 0.88, 1.0), step(0.72, h2)) * (0.65 + 0.5 * h2);
    vec3 hv = normalize(view + uSun); glass += vec3(1.0, 0.94, 0.84) * pow(max(dot(n, hv), 0.0), style == 1 ? 120.0 : 60.0) * (style == 1 ? 1.6 : 0.6) * smoothstep(0.0, 0.15, uSun.z) * (1.0 - uNight) * vis; // v2.47 the Sun caught in the glass (v2.63 not in shadow)
    vec3 win = mix(glass, mix(glass, lamp, lit), uNight);
    win = mix(win, mix(glass, lamp, share * 0.9), far * uNight);
    c = mix(base, win, w);
    // v2.59 balconies on blocks of flats: every other bay from the first floor up, a concrete slab with a railing in
    // front of the window and the slab's shadow on the wall below; they fade out with distance like the windows
    if (style == 4 && fl > 0.5 && v < H - 0.7) {
      float bay = step(0.5, mod(ci + sd, 2.0)) * box(cx, 0.08, 0.92, aa) * (1.0 - far);
      float slab = box(fy, 0.0, 0.07, aay); float rail = box(fy, 0.07, 0.36, aay); float shade = box(fy, 0.84, 1.0, aay) * step(fl + 1.5, H / fh);
      vec3 railC = mix(vec3(0.20, 0.22, 0.24), vec3(0.62, 0.70, 0.76), 0.35 + 0.4 * fres) * mix(0.6 + 0.4 * sunUp, 0.08, uNight);
      c = mix(c, railC, rail * bay * 0.6); c = mix(c, base * 1.18, slab * bay); c *= 1.0 - 0.32 * shade * bay;
    }
  }
  if (abs(vId - uSel) < 0.5) { vec3 view = normalize(uCam - vP); c = mix(c, uSelC, 0.28 + 0.5 * pow(1.0 - abs(dot(n, view)), 3.0)); } // v2.79 the building you picked
  gl_FragColor = vec4(haze(c, vP), 1.0);
}`;
const GND_VS = `attribute vec4 aC; attribute float aK; varying vec4 vC; varying float vK; varying vec3 vP;
void main() { vC = aC; vK = aK; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GND_FS = `${COMMON}
varying vec4 vC; varying float vK; varying vec3 vP;
void main() {
  vec3 c = vC.rgb; float day = 1.0 - uNight; float sun = smoothstep(-0.05, 0.25, uSun.z);
  c *= mix(0.55 + 0.45 * sun, 0.13, uNight);
  c *= mix(vec3(1.0), mix(vec3(1.0, 0.74, 0.52), vec3(1.0), smoothstep(0.03, 0.35, uSun.z)), sun * day); // v2.62 golden hour
  if (vK > 0.5 && vK < 1.5) { // water: ripples that move with time, the sky in them at a glance, the Sun glinting
    vec2 q = vP.xy;
    float dx = cos(q.x * 0.31 + uT * 1.3) * 0.5 + cos((q.x + q.y) * 0.83 + uT * 2.1) * 0.25 + cos(q.x * 2.1 - q.y * 1.3 + uT * 3.3) * 0.1;
    float dy = cos(q.y * 0.27 - uT * 1.1) * 0.5 + cos((q.x - q.y) * 0.77 + uT * 1.7) * 0.25 + cos(q.y * 1.9 + q.x * 1.1 - uT * 2.9) * 0.1;
    vec3 n = normalize(vec3(dx * 0.09, dy * 0.09, 1.0));
    vec3 v = normalize(uCam - vP); float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 sky = mix(vec3(0.62, 0.76, 0.90), vec3(0.03, 0.05, 0.10), uNight);
    c = mix(c, sky, 0.15 + 0.7 * fres);
    vec3 h = normalize(v + uSun); c += vec3(1.0, 0.95, 0.85) * pow(max(dot(n, h), 0.0), 220.0) * 2.2 * sun * day;
  }
  float a = vC.a; if (vK > 1.5) a *= mix(1.0, uGreenA, uPhotoOn); // v2.53 parks and woods let the real photograph show through
  gl_FragColor = vec4(haze(c, vP), a);
}`;
const POOL_VS = `attribute vec3 aAt; attribute float aR; varying vec2 vQ; varying vec3 vP;
void main() { vQ = position.xy; vec3 p = aAt + vec3(position.xy * aR, 0.0); vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const POOL_FS = `${COMMON}
varying vec2 vQ; varying vec3 vP;
void main() { float r = length(vQ); float a = (1.0 - smoothstep(0.0, 1.0, r)); a = a * a * 0.55 * uNight; float d = length(uCam - vP); a *= exp(-d / (uHaze * 1.4));
  gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * a, a); }`;

const GREENS = { green: [0.36, 0.55, 0.30], wood: [0.20, 0.38, 0.20], sand: [0.86, 0.80, 0.62] };
const WATER = [0.12, 0.30, 0.42];
const WALLS = [[0.80, 0.76, 0.69], [0.70, 0.45, 0.36], [0.86, 0.84, 0.80], [0.62, 0.60, 0.58], [0.78, 0.68, 0.52], [0.55, 0.34, 0.27], [0.90, 0.88, 0.82], [0.68, 0.70, 0.72]];
const STONE = [[0.80, 0.75, 0.64], [0.72, 0.68, 0.60], [0.85, 0.82, 0.74], [0.66, 0.62, 0.55]]; // v2.79 old stone
const TOWER = [[0.55, 0.62, 0.68], [0.42, 0.50, 0.56], [0.70, 0.72, 0.74], [0.36, 0.44, 0.50]];
const ROOFS = [[0.33, 0.33, 0.35], [0.45, 0.43, 0.40], [0.26, 0.27, 0.30], [0.55, 0.53, 0.50]];
const TILE_ROOFS = [[0.62, 0.30, 0.22], [0.50, 0.26, 0.20], [0.35, 0.36, 0.40], [0.45, 0.42, 0.38]];

// ------------------------------------------------------------------ v2.60 real colours where they are mapped
// OpenStreetMap's building:colour and roof:colour (a #hex value or a colour name), else building:material and
// roof:material (brick, stone, concrete, glass, wood; tiles, slate, metal, copper, thatch) pick the colour; only
// buildings with none of these keep a typical colour chosen by their id. Wiki: Key:building:colour, Key:roof:colour.
const NAMED = { white: '#f2f0ea', black: '#2a2a2a', grey: '#8f8f8f', gray: '#8f8f8f', lightgrey: '#c4c4c2', lightgray: '#c4c4c2', darkgrey: '#5a5a5a', darkgray: '#5a5a5a', silver: '#bfc1c2',
  red: '#a8443a', darkred: '#7a2e28', maroon: '#6e2a24', brown: '#7b5236', tan: '#c9ae86', beige: '#ddd0b4', cream: '#efe6cf', ivory: '#f2eedf', yellow: '#e2c565', orange: '#d48a45',
  pink: '#e2aaa4', salmon: '#e09a85', green: '#5d8a58', darkgreen: '#36563a', lightgreen: '#9fc49a', olive: '#7f7d4a', blue: '#4f6e9a', lightblue: '#9ab8d4', darkblue: '#2f4466', navy: '#2b3a5a',
  terracotta: '#b65c3e', sand: '#d8c49a', ochre: '#c49a4a', gold: '#c9a54a', purple: '#6e5a86', teal: '#3f7f7c', turquoise: '#5bb3ad' };
const WALL_MATERIAL = { brick: '#9c5a44', stone: '#c3b49a', sandstone: '#cdb38a', limestone: '#d9d0bd', granite: '#9a9692', concrete: '#a7a59f', plaster: '#e3dccc', render: '#e3dccc', glass: '#7f95a6',
  wood: '#8c6a48', timber_framing: '#e6dcc6', metal: '#9ea3a6', steel: '#9ea3a6', mud: '#a8875e', adobe: '#b98f63', cement_block: '#b1aea7', marble: '#ece9e2' };
const ROOF_MATERIAL = { roof_tiles: '#a9533b', tile: '#a9533b', tiles: '#a9533b', clay: '#a9533b', slate: '#4b4f56', metal: '#8d9396', tin: '#8d9396', copper: '#5f9c86', zinc: '#7f878c',
  concrete: '#9a9893', asphalt: '#4a4a4c', tar_paper: '#3f4042', eternit: '#7c7d7b', thatch: '#b59a62', glass: '#8aa2b3', grass: '#6a8c4f', stone: '#8f8a82', wood: '#7a5b3e', gravel: '#9b968c', plants: '#6a8c4f' };
/** An OpenStreetMap colour value ("#c0a080", "#ca8", "brick red", "light grey") → [r, g, b] 0 to 1, or null. */
export function osmColour(v) {
  let t = String(v ?? '').trim().toLowerCase(); if (!t) return null;
  t = t.split(';')[0].trim().replace(/[\s_-]+/g, '');
  if (NAMED[t]) t = NAMED[t];
  else if (t.endsWith('ish') && NAMED[t.slice(0, -3)]) t = NAMED[t.slice(0, -3)];
  else if (/^[0-9a-f]{6}$|^[0-9a-f]{3}$/.test(t)) t = `#${t}`;
  let m = /^#([0-9a-f]{3})$/.exec(t); if (m) t = `#${m[1].split('').map((x) => x + x).join('')}`;
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(t); if (!m) return null;
  return [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255];
}
/** The wall and roof colours a building's own tags give, each null when it gives none: { wall, roof }. */
export function taggedColours(tags = {}) {
  const pick = (val, table) => osmColour(val) ?? (table[String(val ?? '').trim().toLowerCase()] ? osmColour(table[String(val).trim().toLowerCase()]) : null);
  return { wall: osmColour(tags['building:colour']) ?? pick(tags['building:material'], WALL_MATERIAL), roof: osmColour(tags['roof:colour']) ?? pick(tags['roof:material'], ROOF_MATERIAL) };
}

// ------------------------------------------------------------------ v2.58 roofs with their real shape
// OpenStreetMap's roof:shape (and roof:height) where it is mapped; houses with none get a typical pitched roof (gabled
// or hipped, chosen by the building's id so it stays the same), and everything else stays flat. A roof is the lowest of
// a few sloping planes over the footprint's oriented box, so a gable's ridge and a hip's corners fall where they should.
const PITCHED = { gabled: 'gabled', gambrel: 'gabled', saltbox: 'gabled', hipped: 'hipped', 'half-hipped': 'hipped', side_hipped: 'hipped', mansard: 'hipped', pyramidal: 'pyramidal', skillion: 'skillion', lean_to: 'skillion' };
/** The smallest box around a footprint, any way round: { cx, cy, ax: [x, y] along the long side, ay: across, L, W, fill }. */
export function orientedBox(ring) {
  let best = null; const A = area(ring);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]; const b = ring[(i + 1) % ring.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
    const ux = (b[0] - a[0]) / l; const uy = (b[1] - a[1]) / l;
    let t0 = Infinity; let t1 = -Infinity; let s0 = Infinity; let s1 = -Infinity;
    for (const [x, y] of ring) { const t = x * ux + y * uy; const sv = -x * uy + y * ux; t0 = Math.min(t0, t); t1 = Math.max(t1, t); s0 = Math.min(s0, sv); s1 = Math.max(s1, sv); }
    const ar = (t1 - t0) * (s1 - s0);
    if (!best || ar < best.ar) best = { ar, ux, uy, t0, t1, s0, s1 };
  }
  if (!best) return null;
  let { ux, uy, t0, t1, s0, s1 } = best; let L = t1 - t0; let W = s1 - s0; const tc = (t0 + t1) / 2; const sc = (s0 + s1) / 2;
  const cx = tc * ux - sc * uy; const cy = tc * uy + sc * ux;
  if (W > L) { [L, W] = [W, L]; [ux, uy] = [-uy, ux]; } // ax always along the long side
  return { cx, cy, ax: [ux, uy], ay: [-uy, ux], L, W, fill: A / Math.max(1e-6, best.ar) };
}
/** Which roof to draw: 'flat' | 'gabled' | 'hipped' | 'pyramidal' | 'skillion', and its height in metres. */
export function roofOf(tags = {}, style, ring, h, pick = 0.5) {
  const curve = CURVE_OF[tags['roof:shape']]; // v2.79 domes, onion domes and cones keep their shape on any footprint
  if (curve && ring.length >= 3) { const mapped = parseFloat(tags['roof:height']); const rh = Math.min(Number.isFinite(mapped) && mapped > 0 ? mapped : curvedHeight(curve, ring), h); return { shape: curve, rh, box: null, curved: true }; }
  const tagged = PITCHED[tags['roof:shape']] ?? (tags['roof:shape'] ? 'flat' : null);
  const box = ring.length >= 3 && ring.length <= 40 ? orientedBox(ring) : null;
  const fits = box && box.fill > 0.8 && box.W >= 3 && box.W <= 30 && box.L <= 80; // near enough a rectangle to roof as one
  let shape = tagged ?? (style === 2 && fits ? (pick < 0.6 ? 'gabled' : 'hipped') : 'flat');
  if (!fits) shape = 'flat';
  if (shape === 'flat') return { shape, rh: 0, box };
  const mapped = parseFloat(tags['roof:height']);
  const rh = Math.min(Number.isFinite(mapped) && mapped > 0 ? mapped : Math.max(1.4, Math.min(5, box.W * (shape === 'skillion' ? 0.18 : 0.32))), h * (style === 2 ? 0.48 : 0.3));
  return { shape, rh, box };
}
/** The roof's sloping planes, as z = a·x + b·y + c above the eaves: the roof at a point is the lowest of them. */
export function roofPlanes({ shape, rh, box }) {
  const { cx, cy, ax, ay, L, W } = box; const hw = W / 2; const hl = L / 2;
  // z = k·(d − (p − c)·u): rises k metres per metre inwards from the line d metres out from the centre along u
  const plane = (u, d, k) => [-k * u[0], -k * u[1], k * (d + u[0] * cx + u[1] * cy)];
  const neg = (u) => [-u[0], -u[1]];
  if (shape === 'skillion') return [plane(ay, hw, rh / W)]; // one slope, rh high on one long side down to 0 on the other
  const k = rh / hw;
  const P = [plane(ay, hw, k), plane(neg(ay), hw, k)]; // gabled: two slopes meeting along the ridge
  if (shape === 'hipped') P.push(plane(ax, hl, k), plane(neg(ax), hl, k)); // and the ends slope at the same pitch
  if (shape === 'pyramidal') P.push(plane(ax, hl, rh / hl), plane(neg(ax), hl, rh / hl)); // four slopes to one point
  return P;
}
const zAt = (P, x, y, cap) => { let z = Infinity; for (const [a, b, c] of P) z = Math.min(z, a * x + b * y + c); return Math.max(0, Math.min(cap, z)); };
/** Keep the part of a polygon where f(x, y) = a·x + b·y + c ≤ 0 (Sutherland–Hodgman against one line). */
function clipHalf(poly, a, b, c) {
  const out = []; const f = ([x, y]) => a * x + b * y + c;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]; const q = poly[(i + 1) % poly.length]; const fp = f(p); const fq = f(q);
    if (fp <= 0) out.push(p);
    if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

/**
 * v2.79 a dome, onion dome or cone over a footprint: the footprint drawn in towards its centre, step by step up the
 * profile (CURVES), with smooth normals so it catches the light like a round roof. `tri` is cityBuildings' triangle adder.
 */
function curvedRoof(tri, ring, roof, zE, seed, lid, col) {
  const prof = CURVES[roof.shape] ?? CURVES.dome; const [cx, cy] = centroid(ring); const rh = roof.rh; const n = ring.length; const fac = [0, 0, seed, 1];
  const at = (k, j) => { const [s, z] = prof[j]; return [cx + (ring[k][0] - cx) * s, cy + (ring[k][1] - cy) * s, zE + z * rh]; };
  const nrm = (k, j) => { // outward normal from the slope of the profile at this step
    const a = prof[Math.max(0, j - 1)]; const b = prof[Math.min(prof.length - 1, j + 1)];
    const dx = ring[k][0] - cx; const dy = ring[k][1] - cy; const r = Math.hypot(dx, dy) || 1;
    const dr = (b[0] - a[0]) * r; const dz = (b[1] - a[1]) * rh; const L = Math.hypot(dr, dz) || 1;
    return [(dx / r) * (dz / L), (dy / r) * (dz / L), -dr / L];
  };
  for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    const a = at(k, j); const b = at(k2, j); const c = at(k2, j + 1); const d = at(k, j + 1);
    const na = nrm(k, j); const nb = nrm(k2, j); const nc = nrm(k2, j + 1); const nd = nrm(k, j + 1);
    tri(a, b, c, na, fac, fac, fac, lid, col, nb, nc);
    if (j < prof.length - 2 || prof.at(-1)[0] > 0) tri(a, c, d, na, fac, fac, fac, lid, col, nc, nd);
  }
}

/** All buildings as one mesh with facade attributes. Returns { mesh, count, glass, homes, pitched, plant }. */
export function cityBuildings(buildings, lat0, lng0, material) {
  const P = []; const N = []; const F = []; const I = []; const C = []; const SP = []; const SH = []; let count = 0; let glass = 0; let homes = 0; let pitched = 0; let plant = 0; let wallsTagged = 0; let roofsTagged = 0;
  const ID = []; const meta = []; let cur = 0; let curved = 0; let courtyards = 0; // v2.79 which building each triangle belongs to, for a click
  const tri = (a, b, c, n, fa, fb, fc, info, col, n2, n3) => { P.push(...a, ...b, ...c); N.push(...n, ...(n2 ?? n), ...(n3 ?? n)); for (let k = 0; k < 3; k++) { I.push(...info); C.push(...col); ID.push(cur); } F.push(...fa, ...fb, ...fc); };
  const items = buildings.length && buildings[0].ring ? buildings : buildingItems(buildings, lat0, lng0);
  /** A flat-topped box (rooftop plant, lift rooms): four walls without windows and a lid that takes the aerial photo. */
  const unit = (x, y, w, d, ang, z0, hgt, col, seed) => {
    const c = Math.cos(ang); const sn = Math.sin(ang); const pt = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
    const q = [pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)]; const info = [9, 3, hgt];
    for (let k = 0; k < 4; k++) { const a = q[k]; const b = q[(k + 1) % 4]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0];
      tri([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z0 + hgt], n, [0, 0, seed, 0], [L, 0, seed, 0], [L, hgt, seed, 0], info, col);
      tri([a[0], a[1], z0], [b[0], b[1], z0 + hgt], [a[0], a[1], z0 + hgt], n, [0, 0, seed, 0], [L, hgt, seed, 0], [0, hgt, seed, 0], info, col); }
    tri([...q[0], z0 + hgt], [...q[1], z0 + hgt], [...q[2], z0 + hgt], [0, 0, 1], [0, 0, seed, 1], [0, 0, seed, 1], [0, 0, seed, 1], info, col);
    tri([...q[0], z0 + hgt], [...q[2], z0 + hgt], [...q[3], z0 + hgt], [0, 0, 1], [0, 0, seed, 1], [0, 0, seed, 1], [0, 0, seed, 1], info, col);
  };
  for (const b of items) {
    const ring = b.ring; const holes = b.holes ?? []; if (ring.length < 3) continue;
    const v2 = ring.map(([x, y]) => new THREE.Vector2(x, y));
    const look = b.parent ? { ...b.parent, ...b.tags, building: b.parent.building } : (b.tags ?? {}); // v2.79 a part takes its building's kind and colours unless it has its own
    const { h, min, how } = buildingHeight(b.tags ?? {}); const { style, floorH, levels } = facadeStyle(look, h);
    cur = meta.length; meta.push({ id: b.id, type: b.type ?? 'way', part: !!b.part, name: b.tags?.name ?? b.tags?.['name:en'] ?? '', h, min, how, levels, kind: b.tags?.building ?? b.tags?.['building:part'] ?? 'yes', c: centroid(ring), tags: b.tags ?? {}, parentName: b.parent ? (b.parent.name ?? b.parent['name:en'] ?? '') : '', parentKind: b.parent?.building ?? '' });
    const R = seeded(Number(b.id) || count + 1); const seed = Math.floor(R() * 97);
    const tc = taggedColours(look); // v2.60 the mapped colours first
    const wall = tc.wall ?? (style === 1 ? TOWER[Math.floor(R() * TOWER.length)] : style === 5 ? STONE[Math.floor(R() * STONE.length)] : WALLS[Math.floor(R() * WALLS.length)]);
    const roofCol = tc.roof ?? (style === 2 ? TILE_ROOFS[Math.floor(R() * TILE_ROOFS.length)] : ROOFS[Math.floor(R() * ROOFS.length)]);
    if (tc.wall) wallsTagged++; if (tc.roof) roofsTagged++;
    const shop = style === 0 && (['commercial', 'retail', 'office', 'hotel'].includes(b.tags?.building) || b.tags?.shop || R() < 0.25) ? 1 : style;
    const roof = holes.length ? { shape: 'flat', rh: 0, box: null } : roofOf(b.tags ?? {}, style, ring, h - min, R()); if (holes.length) courtyards++;
    const planes = roof.shape === 'flat' || roof.curved ? null : roofPlanes(roof);
    const z0 = min; const zE = h - roof.rh; const H = zE - z0; let u = 0; // walls to the eaves; the gable ends rise above them
    const top = (x, y) => (planes ? zAt(planes, x, y, roof.rh) : 0);
    // v2.59 blocks of flats (four floors or more, not shops) get balconies on two in three buildings
    const flats = style === 0 && shop !== 1 && ['apartments', 'residential', 'dormitory'].includes(b.tags?.building) && H / floorH >= 3.5 && R() < 0.67;
    const info = [floorH, shop === 1 && style === 0 ? 1 : flats ? 4 : style, H];
    for (const wr of [ring, ...holes]) for (let i = 0; i < wr.length; i++) { // v2.79 the courtyard walls too (holes run clockwise, so they face in)
      const a = wr[i]; const c = wr[(i + 1) % wr.length]; const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const n = [(c[1] - a[1]) / L, -(c[0] - a[0]) / L, 0];
      // where the roof line bends along this wall (a gable's peak), so the wall's top follows it exactly
      const ts = [0, 1];
      if (planes) for (let p = 0; p < planes.length; p++) for (let q = p + 1; q < planes.length; q++) {
        const f = ([x, y]) => (planes[p][0] - planes[q][0]) * x + (planes[p][1] - planes[q][1]) * y + planes[p][2] - planes[q][2];
        const fa = f(a); const fc = f(c); if ((fa < 0 && fc > 0) || (fa > 0 && fc < 0)) ts.push(fa / (fa - fc));
      }
      ts.sort((x, y) => x - y);
      // u runs along the wall from a whole column, so windows never get cut at the corners
      for (let k = 1; k < ts.length; k++) {
        const t0 = ts[k - 1]; const t1 = ts[k]; if (t1 - t0 < 1e-6) continue;
        const p0 = [a[0] + (c[0] - a[0]) * t0, a[1] + (c[1] - a[1]) * t0]; const p1 = [a[0] + (c[0] - a[0]) * t1, a[1] + (c[1] - a[1]) * t1];
        const h0 = zE + top(...p0); const h1 = zE + top(...p1); const u0 = u + L * t0; const u1 = u + L * t1;
        tri([p0[0], p0[1], z0], [p1[0], p1[1], z0], [p1[0], p1[1], h1], n, [u0, 0, seed, 0], [u1, 0, seed, 0], [u1, h1 - z0, seed, 0], info, wall);
        tri([p0[0], p0[1], z0], [p1[0], p1[1], h1], [p0[0], p0[1], h0], n, [u0, 0, seed, 0], [u1, h1 - z0, seed, 0], [u0, h0 - z0, seed, 0], info, wall);
      }
      u += L + 1.3;
    }
    const lid = [floorH, style, H];
    if (roof.curved) { curvedRoof(tri, ring, roof, zE, seed, lid, roofCol); curved++; }
    else if (planes) { // each slope over its own part of the footprint
      for (let p = 0; p < planes.length; p++) {
        let poly = ring;
        for (let q = 0; q < planes.length && poly.length >= 3; q++) if (q !== p) poly = clipHalf(poly, planes[p][0] - planes[q][0], planes[p][1] - planes[q][1], planes[p][2] - planes[q][2]);
        if (poly.length < 3) continue;
        const [pa, pb] = planes[p]; const nl = Math.hypot(pa, pb, 1); const nn = [-pa / nl, -pb / nl, 1 / nl];
        const pv = poly.map(([x, y]) => new THREE.Vector2(x, y)); if (THREE.ShapeUtils.isClockWise(pv)) { pv.reverse(); poly = [...poly].reverse(); }
        const zz = poly.map(([x, y]) => zE + top(x, y));
        for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pv, [])) tri([poly[i][0], poly[i][1], zz[i]], [poly[j][0], poly[j][1], zz[j]], [poly[k][0], poly[k][1], zz[k]], nn, [0, 0, seed, 1], [0, 0, seed, 1], [0, 0, seed, 1], lid, roofCol);
      }
      pitched++;
    } else {
      const all = ring.concat(...holes); const hv = holes.map((hr) => hr.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v2, hv)) tri([all[i][0], all[i][1], zE], [all[j][0], all[j][1], zE], [all[k][0], all[k][1], zE], [0, 0, 1], [0, 0, seed, 1], [0, 0, seed, 1], [0, 0, seed, 1], lid, roofCol);
      // v2.58 what sits on a big flat roof: air-conditioning plant, and a lift room on anything over about 8 storeys
      const A = area(ring);
      if (style !== 2 && A > 350 && roof.box) {
        const bx = roof.box; const ang = Math.atan2(bx.ax[1], bx.ax[0]); const nU = Math.min(5, 1 + Math.floor(A / 900)); let got = 0;
        const grey = [0.72, 0.73, 0.74];
        for (let k = 0; k < nU * 3 && k < 15; k++) {
          const tu = (R() - 0.5) * bx.L * 0.7; const tv = (R() - 0.5) * bx.W * 0.7;
          const x = bx.cx + bx.ax[0] * tu + bx.ay[0] * tv; const y = bx.cy + bx.ax[1] * tu + bx.ay[1] * tv;
          if (!inside(x, y, ring)) continue;
          const w = 2 + R() * 3; const d = 1.5 + R() * 2; if (!inside(x + bx.ax[0] * w / 2, y + bx.ax[1] * w / 2, ring) || !inside(x - bx.ax[0] * w / 2, y - bx.ax[1] * w / 2, ring)) continue;
          unit(x, y, w, d, ang, zE, 1.2 + R() * 1.2, grey, seed); plant++;
          if (++got >= nU) break;
        }
        if (h >= 26 && inside(bx.cx, bx.cy, ring)) { unit(bx.cx, bx.cy, Math.min(8, bx.L * 0.25), Math.min(6, bx.W * 0.3), ang, zE, 3.2, wall, seed); plant++; }
      }
    }
    // v2.62 what this building throws on the ground: its footprint at the top (the ridge counted at half the roof's
    // rise) and at the bottom, joined by the band each wall sweeps out
    shadowCaster(SP, SH, ring, THREE.ShapeUtils.triangulateShape(v2, []), z0, planes || roof.curved ? zE + roof.rh * 0.5 : h);
    count++; if (style === 1) glass++; if (style === 2) homes++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aFac', new THREE.Float32BufferAttribute(F, 4)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(I, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aId', new THREE.Float32BufferAttribute(ID, 1));
  const mesh = new THREE.Mesh(g, material); mesh.name = 'buildings'; mesh.frustumCulled = false;
  return { mesh, count, glass, homes, pitched, plant, wallsTagged, roofsTagged, curved, courtyards, parts: items.parts ?? items.filter((b) => b.part).length, outlinesHidden: items.dropped ?? 0, meta, shadow: { P: SP, H: SH } };
}


// ------------------------------------------------------------------ v2.62 shadows cast by the real Sun
/** Longest shadow drawn, in heights: the Sun 2.9° up. Lower than that the shadow is lost in the haze anyway. */
export const SHADOW_MAX = 20;
/**
 * Where the Sun throws a shadow, from its direction in local east, north, up (any length). Each metre of height lands
 * k = −(east, north) / up metres away on flat ground. Returns { k: [kx, ky], len (metres per metre of height), elev
 * (degrees), az (degrees from north, the way the Sun is), dir (degrees from north, the way the shadow points) }.
 */
export function shadowReach(sun, max = SHADOW_MAX) {
  const l = Math.hypot(sun.x, sun.y, sun.z) || 1; const x = sun.x / l; const y = sun.y / l; const z = sun.z / l;
  const elev = Math.asin(Math.max(-1, Math.min(1, z))) / D2R; const az = ((Math.atan2(x, y) / D2R) + 360) % 360;
  if (z <= 0) return { k: [0, 0], len: Infinity, elev, az, dir: (az + 180) % 360 };
  let kx = -x / z; let ky = -y / z; const len = Math.hypot(kx, ky); if (len > max) { kx *= max / len; ky *= max / len; }
  return { k: [kx, ky], len, elev, az, dir: (az + 180) % 360 };
}
/**
 * One building's shadow volume as ground triangles: each vertex keeps its spot (x, y) and the height it stands for;
 * the shader moves it k × height across the ground. Footprint at the top, at the bottom if the part floats (a
 * building:min_height), and a band swept by every wall.
 */
export function shadowCaster(P, H, ring, tris, z0, top) {
  const add = (x, y, h) => { P.push(x, y); H.push(h); };
  for (const [i, j, k] of tris) { add(...ring[i], top); add(...ring[j], top); add(...ring[k], top); }
  if (z0 > 0.5) for (const [i, j, k] of tris) { add(...ring[i], z0); add(...ring[j], z0); add(...ring[k], z0); }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]; const b = ring[(i + 1) % ring.length];
    add(...a, z0); add(...b, z0); add(...b, top); add(...a, z0); add(...b, top); add(...a, top);
  }
}
// Shadows are the ground lit by the sky alone, so they are blue-grey, lighter in hazy distance, gone at night. Each
// pixel is darkened once however many shadows overlap there (the stencil marks it), as in the real world.
const SHADOW_COMMON = `uniform vec3 uSun; uniform vec3 uCam; uniform float uHaze; uniform float uNight; uniform float uShadow;
  vec2 shadowK() { vec3 s = normalize(uSun); vec2 k = -s.xy / max(s.z, 0.02); float L = length(k); return L > ${SHADOW_MAX.toFixed(1)} ? k * (${SHADOW_MAX.toFixed(1)} / L) : k; }
  float shadowA(vec3 p) { vec3 s = normalize(uSun); return uShadow * smoothstep(0.0, 0.07, s.z) * (1.0 - uNight) * exp(-distance(p, uCam) / (uHaze * 0.9)); }`;
const SHADOW_VS = `${SHADOW_COMMON} attribute float aH; varying vec3 vP;
  void main() { vec2 p = position.xy + shadowK() * aH; vP = vec3(p, 0.16); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0); }`;
const SHADOW_FS = `${SHADOW_COMMON} varying vec3 vP;
  void main() { float a = shadowA(vP); if (a < 0.004) discard; gl_FragColor = vec4(0.06, 0.08, 0.14, a); }`;
// a tree's crown: an ellipse stretched along the shadow by 1 / sin(elevation), its centre thrown by the crown's height
const TREESHADE_VS = `${SHADOW_COMMON} attribute vec3 aAt; varying vec2 vQ; varying vec3 vP;
  void main() {
    vec2 k = shadowK(); float L = length(k); vec2 d = L > 1e-4 ? k / L : vec2(1.0, 0.0); vec2 sd = vec2(-d.y, d.x);
    float r = 2.6 * aAt.z; float along = r * sqrt(1.0 + L * L); vQ = position.xy;
    vec2 c = aAt.xy + k * 6.2 * aAt.z; vec2 p = c + d * position.x * along + sd * position.y * r;
    vP = vec3(p, 0.16); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
  }`;
const TREESHADE_FS = `${SHADOW_COMMON} varying vec2 vQ; varying vec3 vP;
  void main() { float e = dot(vQ, vQ); if (e > 1.0) discard; float a = shadowA(vP) * 0.8 * smoothstep(1.0, 0.7, e); if (a < 0.004) discard; gl_FragColor = vec4(0.06, 0.08, 0.14, a); }`;
/** The material shadows share: drawn after the ground, once per pixel (stencil), never over what stands in front. */
function shadowMaterial(uniforms, vs, fs) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 0x40, stencilFuncMask: 0x40, stencilWriteMask: 0x40, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
}

/** A strip `half` metres either side of a polyline, pushed as triangles at height z. */
function strip(P, pts, half, z, from = 0, to = Infinity) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]; const [bx, by] = pts[i]; const L = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / L) * half; const ny = ((bx - ax) / L) * half;
    P.push(ax + nx, ay + ny, z, ax - nx, ay - ny, z, bx + nx, by + ny, z, bx + nx, by + ny, z, ax - nx, ay - ny, z, bx - nx, by - ny, z);
  }
  return P;
}
const roadHalf = (w) => (w.oneway ? w.lanes : w.lanes * 2) * 1.75 + 0.6;

/**
 * Builds the world around (lat0, lng0) from an Overpass answer and the roads (closeup.js roadsFrom).
 * Returns { group, update({ night, t, camLocal, sunLocal, haze }), stats(), dispose() }.
 */
export function buildWorld(elements, lat0, lng0, roads, { americas = lng0 < -30, maxTrees = 7000 } = {}) {
  const group = new THREE.Group(); group.name = 'world';
  const uniforms = { uNight: { value: 0 }, uLit: { value: 1 }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.3, 0.3, 0.9) }, uCam: { value: new THREE.Vector3(0, 0, 2000) }, uHaze: { value: 9000 }, uPhoto: { value: null }, uPhotoOn: { value: 0 }, uPhotoHalf: { value: 1000 }, uSel: { value: -1 }, uSelC: { value: new THREE.Color(0.98, 0.78, 0.36) }, uGreenA: { value: 0.22 }, uShadow: { value: 0.42 }, uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowMapOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 } };
  const bldMat = new THREE.ShaderMaterial({ uniforms, vertexShader: BLD_VS, fragmentShader: BLD_FS, side: THREE.DoubleSide });
  const gndMat = new THREE.ShaderMaterial({ uniforms, vertexShader: GND_VS, fragmentShader: GND_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const R = seeded(Math.round(lat0 * 1000) * 7919 + Math.round(lng0 * 1000));
  const loc = (g) => toLocal(lat0, lng0, g.lat, g.lon);

  // ---- areas: parks, woods, water
  const areas = []; const rivers = []; const treesAt = [];
  for (const el of elements ?? []) {
    if (el.type === 'node' && el.tags?.natural === 'tree') { treesAt.push([...toLocal(lat0, lng0, el.lat, el.lon), 1]); continue; }
    const kind = groundKind(el.tags); if (!kind) continue;
    if (kind === 'river') { if (el.type === 'way' && el.geometry?.length >= 2) rivers.push({ pts: el.geometry.map(loc), w: RIVER_W[el.tags.waterway] ?? 10 }); continue; }
    const rings = el.type === 'way' && el.geometry?.length >= 4 ? [el.geometry.map((g) => [g.lat, g.lon])] : el.type === 'relation' ? relationRings(el) : [];
    for (const r of rings) {
      let ring = r.map(([la, lo]) => toLocal(lat0, lng0, la, lo)); if (ring.length > 1 && Math.hypot(ring[0][0] - ring.at(-1)[0], ring[0][1] - ring.at(-1)[1]) < 0.01) ring = ring.slice(0, -1);
      if (ring.length >= 3) areas.push({ kind, ring, a: area(ring) });
    }
  }
  // drawn biggest first, so a pond sits on its park
  areas.sort((a, b) => b.a - a.a);
  const GP = []; const GC = []; const GK = [];
  const fill = (P, col, alpha, k) => { for (let i = 0; i < P.length / 3; i++) { GC.push(col[0], col[1], col[2], alpha); GK.push(k); } for (let i = 0; i < P.length; i++) GP.push(P[i]); }; // (no spread: too many arguments for big towns)
  let z = 0.02;
  for (const a of areas) {
    const v2 = a.ring.map(([x, y]) => new THREE.Vector2(x, y)); if (THREE.ShapeUtils.isClockWise(v2)) v2.reverse();
    const P = []; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v2, [])) P.push(v2[i].x, v2[i].y, z, v2[j].x, v2[j].y, z, v2[k].x, v2[k].y, z);
    const water = a.kind === 'water'; const col = water ? WATER : GREENS[a.kind];
    const jit = 0.9 + R() * 0.2; fill(P, col.map((c) => c * jit), water ? 0.94 : 0.9, water ? 1 : 2); z += 0.002;
  }
  for (const r of rivers) fill(strip([], r.pts, r.w / 2, 0.03), WATER, 0.94, 1);
  // pavements, asphalt and markings
  const lane = americas ? [0.95, 0.78, 0.2] : [0.95, 0.95, 0.92]; const white = [0.95, 0.95, 0.92];
  for (const w of roads) fill(strip([], w.pts, roadHalf(w) + (w.cls.startsWith('motorway') ? 1 : 2.6), 0.06), [0.60, 0.59, 0.56], 0.88, 0);
  for (const w of roads) fill(strip([], w.pts, roadHalf(w), 0.07), [0.20, 0.22, 0.24], 0.92, 0);
  const marks = []; const zebra = [];
  for (const w of roads) {
    const half = roadHalf(w) - 0.6; const dash = w.cls.startsWith('motorway') ? [3, 9] : [3, 5];
    // dashed lines between lanes (and the centre line of a two-way road), every lane width across
    const lanesAll = w.oneway ? w.lanes : w.lanes * 2;
    for (let k = 1; k < lanesAll; k++) {
      const off = -half + (k * 2 * half) / lanesAll; const centre = !w.oneway && k === w.lanes;
      for (let s = 2; s < w.len - 2; s += dash[0] + dash[1]) {
        const p0 = along(w, s); const p1 = along(w, Math.min(w.len, s + dash[0]));
        const nx = -Math.sin(p0[2]) * off; const ny = Math.cos(p0[2]) * off;
        strip(centre ? marks.yellow ??= [] : marks, [[p0[0] + nx, p0[1] + ny], [p1[0] + nx, p1[1] + ny]], 0.22, 0.09);
      }
    }
    // solid edge lines on bigger roads, zebra crossings where town roads meet
    if (['motorway', 'trunk', 'primary', 'secondary'].includes(w.cls)) for (const side of [-1, 1]) strip(marks, w.pts.map(([x, y], i) => { const j = Math.min(w.pts.length - 1, i + 1); const i0 = j === i ? i - 1 : i; const a = Math.atan2(w.pts[j][1] - w.pts[i0][1], w.pts[j][0] - w.pts[i0][0]); return [x - Math.sin(a) * side * (half - 0.3), y + Math.cos(a) * side * (half - 0.3)]; }), 0.15, 0.09);
    if (!w.cls.startsWith('motorway') && !w.cls.startsWith('trunk')) {
      for (const s of [6, w.len - 6]) {
        if (w.len < 30) continue; const [x, y, a] = along(w, s); const ca = Math.cos(a); const sa = Math.sin(a);
        for (let q = -half + 0.5; q < half - 0.3; q += 1.2) { const cx = x - sa * q; const cy = y + ca * q; strip(zebra, [[cx - ca * 1.6, cy - sa * 1.6], [cx + ca * 1.6, cy + sa * 1.6]], 0.3, 0.09); }
      }
    }
  }
  fill(marks, white, 0.85, 0); fill(marks.yellow ?? [], lane, 0.9, 0); fill(zebra, white, 0.85, 0);
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3)); gg.setAttribute('aC', new THREE.Float32BufferAttribute(GC, 4)); gg.setAttribute('aK', new THREE.Float32BufferAttribute(GK, 1));
  const ground = new THREE.Mesh(gg, gndMat); ground.name = 'ground'; ground.frustumCulled = false; ground.renderOrder = 1; group.add(ground);

  // ---- trees: mapped ones, then scattered through parks and woods
  for (const a of areas) {
    if (a.kind !== 'green' && a.kind !== 'wood') continue;
    const n = Math.min(a.kind === 'wood' ? 2500 : 900, Math.floor(a.a / (a.kind === 'wood' ? 80 : 320)));
    let minx = Infinity; let miny = Infinity; let maxx = -Infinity; let maxy = -Infinity; for (const [x, y] of a.ring) { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); }
    for (let i = 0, tries = 0; i < n && tries < n * 3 && treesAt.length < maxTrees; tries++) { const x = minx + R() * (maxx - minx); const y = miny + R() * (maxy - miny); if (inside(x, y, a.ring)) { treesAt.push([x, y, a.kind === 'wood' ? 2 : 0]); i++; } }
  }
  const nT = Math.min(maxTrees, treesAt.length);
  const crown = new THREE.IcosahedronGeometry(1, 0); crown.scale(2.6, 2.6, 2.3); crown.translate(0, 0, 6.2);
  const trunk = new THREE.CylinderGeometry(0.22, 0.32, 4.4, 6); trunk.rotateX(Math.PI / 2); trunk.translate(0, 0, 2.2);
  const treeGeo = mergeColoured([[crown, [0.27, 0.47, 0.22]], [trunk, [0.36, 0.27, 0.19]]]);
  const treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, Math.max(1, nT)); trees.count = nT; trees.frustumCulled = false; trees.name = 'trees';
  const m4 = new THREE.Matrix4(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3(); const at = new THREE.Vector3(); const zAxis = new THREE.Vector3(0, 0, 1); const col = new THREE.Color();
  for (let i = 0; i < nT; i++) {
    const [x, y, k] = treesAt[i]; const s = (k === 2 ? 0.9 : 0.75) + R() * 0.55;
    q.setFromAxisAngle(zAxis, R() * Math.PI * 2); sc.set(s, s, s * (0.85 + R() * 0.35)); at.set(x, y, 0); trees.setMatrixAt(i, m4.compose(at, q, sc));
    col.setRGB(0.75 + R() * 0.4, 0.8 + R() * 0.35, 0.7 + R() * 0.3); if (k === 2) col.multiplyScalar(0.75); trees.setColorAt(i, col);
  }
  if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  group.add(trees);

  // ---- street lamps: a pole every ~32 m on town roads, and a pool of light on the road after dark
  const lampsAt = [];
  for (const w of roads) {
    if (w.cls === 'service') continue; const both = ['motorway', 'trunk', 'primary', 'secondary'].includes(w.cls); const off = roadHalf(w) + 1.2;
    for (let s = 10, k = 0; s < w.len - 5 && lampsAt.length < 5000; s += 32, k++) {
      const [x, y, a] = along(w, s); const nx = -Math.sin(a); const ny = Math.cos(a);
      for (const side of both ? [1, -1] : [k % 2 ? 1 : -1]) lampsAt.push([x + nx * off * side, y + ny * off * side, a, side]);
    }
  }
  const poleGeo = mergeColoured([[new THREE.CylinderGeometry(0.09, 0.13, 8, 5).rotateX(Math.PI / 2).translate(0, 0, 4), [0.30, 0.31, 0.33]], [new THREE.BoxGeometry(0.12, 1.8, 0.12).translate(0, -0.9, 7.9), [0.30, 0.31, 0.33]], [new THREE.BoxGeometry(0.5, 0.6, 0.18).translate(0, -1.7, 7.8), [1, 0.92, 0.75]]]);
  const poles = new THREE.InstancedMesh(poleGeo, treeMat, Math.max(1, lampsAt.length)); poles.count = lampsAt.length; poles.frustumCulled = false; poles.name = 'lamp-posts';
  const poolGeo = new THREE.InstancedBufferGeometry(); poolGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const PA = new Float32Array(lampsAt.length * 3); const PR = new Float32Array(lampsAt.length);
  lampsAt.forEach(([x, y, a, side], i) => {
    q.setFromAxisAngle(zAxis, a + (side > 0 ? 0 : Math.PI)); at.set(x, y, 0); sc.set(1, 1, 1); poles.setMatrixAt(i, m4.compose(at, q, sc));
    const hx = x + Math.sin(a) * side * 1.7; const hy = y - Math.cos(a) * side * 1.7; PA.set([hx, hy, 0.12], i * 3); PR[i] = 9 + R() * 3;
  });
  poolGeo.setAttribute('aAt', new THREE.InstancedBufferAttribute(PA, 3)); poolGeo.setAttribute('aR', new THREE.InstancedBufferAttribute(PR, 1)); poolGeo.instanceCount = lampsAt.length;
  const pools = new THREE.Mesh(poolGeo, new THREE.ShaderMaterial({ uniforms, vertexShader: POOL_VS, fragmentShader: POOL_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pools.frustumCulled = false; pools.renderOrder = 2; pools.name = 'lamp-light';
  group.add(poles); group.add(pools);
  // the lamp heads themselves glow after dark
  const headGeo = new THREE.BufferGeometry(); const HP = new Float32Array(lampsAt.length * 3);
  lampsAt.forEach(([x, y, a, side], i) => HP.set([x + Math.sin(a) * side * 1.7, y - Math.cos(a) * side * 1.7, 7.7], i * 3));
  headGeo.setAttribute('position', new THREE.BufferAttribute(HP, 3));
  const heads = new THREE.Points(headGeo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  heads.frustumCulled = false; heads.renderOrder = 3; heads.name = 'lamp-heads'; group.add(heads);

  // ---- buildings
  const bl = buildingItems(elements, lat0, lng0); // v2.79 outlines, parts and relations (courtyards), as OpenStreetMap draws them in 3D
  const city = cityBuildings(bl, lat0, lng0, bldMat); if (city.count) group.add(city.mesh);
  // ---- v2.62 shadows on the ground where the real Sun puts them
  const sg = new THREE.BufferGeometry(); const SP3 = new Float32Array((city.shadow.P.length / 2) * 3);
  for (let i = 0, j = 0; i < city.shadow.P.length; i += 2, j += 3) { SP3[j] = city.shadow.P[i]; SP3[j + 1] = city.shadow.P[i + 1]; }
  sg.setAttribute('position', new THREE.BufferAttribute(SP3, 3)); sg.setAttribute('aH', new THREE.Float32BufferAttribute(city.shadow.H, 1));
  const shadows = new THREE.Mesh(sg, shadowMaterial(uniforms, SHADOW_VS, SHADOW_FS)); shadows.name = 'shadows'; shadows.frustumCulled = false; shadows.renderOrder = 1.5; shadows.visible = city.count > 0; group.add(shadows);
  const tsg = new THREE.InstancedBufferGeometry(); tsg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const TA = new Float32Array(Math.max(1, nT) * 3);
  for (let i = 0; i < nT; i++) { trees.getMatrixAt(i, m4); const el = m4.elements; TA.set([el[12], el[13], Math.hypot(el[0], el[1], el[2])], i * 3); }
  tsg.setAttribute('aAt', new THREE.InstancedBufferAttribute(TA, 3)); tsg.instanceCount = nT;
  const treeShade = new THREE.Mesh(tsg, shadowMaterial(uniforms, TREESHADE_VS, TREESHADE_FS)); treeShade.name = 'tree-shadows'; treeShade.frustumCulled = false; treeShade.renderOrder = 1.5; treeShade.visible = nT > 0; group.add(treeShade);

  let bake = null; let bakes = 0; // v2.63
  const counts = { parks: areas.filter((a) => a.kind === 'green').length, woods: areas.filter((a) => a.kind === 'wood').length, water: areas.filter((a) => a.kind === 'water').length + rivers.length, trees: nT, mappedTrees: treesAt.filter((t) => t[2] === 1).length, lamps: lampsAt.length, buildings: city.count, parts: city.parts, outlinesHidden: city.outlinesHidden, curved: city.curved, courtyards: city.courtyards, glass: city.glass, homes: city.homes, pitched: city.pitched, plant: city.plant, wallsTagged: city.wallsTagged, roofsTagged: city.roofsTagged, shadowTris: city.shadow.H.length / 3, marks: (marks.length + (marks.yellow?.length ?? 0) + zebra.length) / 18 };
  return {
    group, buildings: city.count ? city.mesh : null, uniforms, meta: city.meta, // v2.79 meta[aId]: each building's name, height and tags

    update({ night = 0, t = 0, camLocal, sunLocal, haze, hour = 21 } = {}) {
      uniforms.uNight.value = night; uniforms.uLit.value = windowsLit(hour); uniforms.uT.value = t; if (camLocal) uniforms.uCam.value.copy(camLocal); if (sunLocal) uniforms.uSun.value.copy(sunLocal).normalize();
      if (haze) uniforms.uHaze.value = haze; treeMat.color.setScalar(1 - night * 0.82); pools.visible = night > 0.05; heads.visible = night > 0.3; heads.material.opacity = night;
    },
    /**
     * v2.63 the shadows buildings and trees throw on each other: the depth of everything seen from the Sun, drawn
     * once each time the Sun moves (the city does not), then read by the buildings' shader. `renderer` is the page's
     * WebGL renderer; `sun` the Sun's direction in local east, north, up. Returns false when there is nothing to do.
     */
    bakeShadows(renderer, sun, size = 2048) {
      const s = sun?.clone?.().normalize(); if (!renderer || !s || s.z <= 0.02 || !city.count) { uniforms.uShadowMapOn.value = 0; return false; }
      const sh = bake ??= (() => {
        const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(size, size); rt.depthTexture.type = THREE.UnsignedIntType;
        const scene = new THREE.Scene(); const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
        scene.add(new THREE.Mesh(city.mesh.geometry, depth));
        if (nT) { const t = new THREE.InstancedMesh(treeGeo, depth, nT); t.instanceMatrix = trees.instanceMatrix; t.count = nT; t.frustumCulled = false; scene.add(t); }
        city.mesh.geometry.computeBoundingBox(); const bb = city.mesh.geometry.boundingBox; const ctr = bb.getCenter(new THREE.Vector3()); const r = bb.getSize(new THREE.Vector3()).length() / 2 + 10;
        const cam = new THREE.OrthographicCamera(-r, r, r, -r, 1, 4 * r + 10);
        return { rt, scene, depth, cam, ctr, r };
      })();
      const { cam, ctr, r } = sh; cam.up.set(0, 0, 1); if (Math.abs(s.z) > 0.995) cam.up.set(0, 1, 0);
      cam.position.copy(ctr).addScaledVector(s, 2 * r); cam.lookAt(ctr); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const prev = renderer.getRenderTarget(); const ac = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(sh.rt); renderer.clear(true, true, false); renderer.render(sh.scene, cam); renderer.setRenderTarget(prev); renderer.autoClear = ac;
      uniforms.uShadowMap.value = sh.rt.depthTexture; uniforms.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      uniforms.uShadowTexel.value = 1 / size; uniforms.uShadowMapOn.value = 1; bakes++;
      return true;
    },
    /** v2.79 mark one building (its index in meta, the aId of its triangles) in a warm colour; -1 or null for none. */
    select(i) { uniforms.uSel.value = i == null ? -1 : i; },
    /** v2.53 the aerial photograph (aerialPhoto()) to take the roofs from, or null. */
    setPhoto(p) { uniforms.uPhoto.value?.dispose?.(); uniforms.uPhoto.value = p ? p.texture : null; uniforms.uPhotoOn.value = p ? 1 : 0; if (p) uniforms.uPhotoHalf.value = p.half; },
    stats: () => ({ ...counts, shadows: shadows.visible && uniforms.uShadow.value > 0, shadowMap: uniforms.uShadowMapOn.value === 1, bakes, shadow: shadowReach(uniforms.uSun.value), night: uniforms.uNight.value, lampsOn: pools.visible, windowsLit: uniforms.uLit.value, photo: uniforms.uPhotoOn.value === 1 ? { half: uniforms.uPhotoHalf.value } : null }),
    dispose() { uniforms.uPhoto.value?.dispose?.(); if (bake) { bake.rt.depthTexture?.dispose(); bake.rt.dispose(); bake.depth.dispose(); } group.traverse((o) => { o.geometry?.dispose(); }); for (const m of [bldMat, gndMat, treeMat, pools.material, heads.material, shadows.material, treeShade.material]) m.dispose(); group.removeFromParent(); },
  };
}

// ------------------------------------------------------------------ v2.53 the aerial photograph of a spot
/** Web Mercator tile x, y at zoom z for a latitude and longitude (fractional). */
export function tileXY(lat, lng, z) { const n = 2 ** z; const r = lat * D2R; return [((lng + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n]; }
/** Latitude and longitude of a tile corner. */
export function tileLatLng(x, y, z) { const n = 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / D2R, (x / n) * 360 - 180]; }
/** The tiles needed to cover `half` metres either side of (lat0, lng0), choosing the zoom so there are at most `maxTiles`. */
export function photoTiles(lat0, lng0, half, maxTiles = 100, maxZ = 18) {
  for (let z = maxZ; z >= 12; z--) {
    const dLat = half / 110_540; const dLng = half / (111_320 * Math.cos(lat0 * D2R));
    const [x0, y0] = tileXY(lat0 + dLat, lng0 - dLng, z); const [x1, y1] = tileXY(lat0 - dLat, lng0 + dLng, z);
    const xs = [Math.floor(x0), Math.floor(x1)]; const ys = [Math.floor(y0), Math.floor(y1)];
    const n = (xs[1] - xs[0] + 1) * (ys[1] - ys[0] + 1);
    if (n <= maxTiles) { const out = []; for (let x = xs[0]; x <= xs[1]; x++) for (let y = ys[0]; y <= ys[1]; y++) out.push({ x, y, z }); return out; }
  }
  return [];
}
/**
 * The aerial photograph of `half` metres either side of a spot, stitched from map tiles into one texture in the
 * world's local metres. `url(x, y, z)` gives a tile address (it must allow cross-origin use). Resolves to
 * { texture, half, tiles, failed } or null if no tile loaded.
 */
export async function aerialPhoto(lat0, lng0, half, url, { size = 2048, maxTiles = 100, maxZ = 18, parallel = 8 } = {}) {
  const tiles = photoTiles(lat0, lng0, half, maxTiles, maxZ); if (!tiles.length) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  const px = (x) => ((x + half) / (2 * half)) * size; const py = (y) => ((half - y) / (2 * half)) * size;
  let ok = 0; let failed = 0; const queue = [...tiles];
  const one = (t) => new Promise((res) => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    im.onload = () => {
      const [la0, lo0] = tileLatLng(t.x, t.y, t.z); const [la1, lo1] = tileLatLng(t.x + 1, t.y + 1, t.z);
      const [ax, ay] = toLocal(lat0, lng0, la0, lo0); const [bx, by] = toLocal(lat0, lng0, la1, lo1);
      g.drawImage(im, px(ax), py(ay), px(bx) - px(ax) + 0.6, py(by) - py(ay) + 0.6); ok++; res();
    };
    im.onerror = () => { failed++; res(); };
    im.src = url(t.x, t.y, t.z);
  });
  await Promise.all(Array.from({ length: parallel }, async () => { while (queue.length) await one(queue.shift()); }));
  if (!ok) return null;
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, half, tiles: ok, failed, zoom: tiles[0].z };
}

/** Position and heading along a road (as closeup.js along()). */
function along(w, s) {
  let i = 1; while (i < w.cum.length - 1 && w.cum[i] < s) i++;
  const a = w.pts[i - 1]; const b = w.pts[i]; const seg = w.cum[i] - w.cum[i - 1] || 1; const t = Math.max(0, Math.min(1, (s - w.cum[i - 1]) / seg));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
/** Several geometries, each in one colour, merged into one with vertex colours. */
function mergeColoured(list) {
  const pos = []; const nor = []; const col = [];
  for (const [g0, c] of list) { const g = g0.index ? g0.toNonIndexed() : g0; g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** The Sun's direction in local east, north, up components, from its direction on the globe. */
export function sunLocal(sunWorld, frame) { const [e, n, u] = [frame.e, frame.n, frame.u]; const d = (a) => sunWorld.x * a[0] + sunWorld.y * a[1] + sunWorld.z * a[2]; return new THREE.Vector3(d(e), d(n), d(u)); }
export const DEG = D2R;
