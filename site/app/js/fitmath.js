// v2.65 Click a thing, see that thing: the camera height that fits what was clicked, from its own shape where the data has one
// (a cable, a pipeline, a conflict area, a transit line) or from its real size where it is a point (a landmark is a few hundred
// metres across, an airport a few kilometres, a city grows with its people, an earthquake's shaking with its magnitude).
// Pure functions, no DOM, so the tests can run them in node.

const R_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

/** Things in the sky or in space: the card opens but the camera stays where it is (their own views follow them). */
export const NO_FIT = new Set(['aircraft', 'stations', 'satellites', 'launches', 'moon', 'sun', 'planets', 'aurora', 'skyfx', 'lightning', 'wind', 'air', 'news', 'replay']);

/** How wide, in km, a view should be to show one of these well, when the data has no shape and no size of its own. */
export const SIZE_KM = {
  landmarks: 1.2, cameras: 0.8, webcams: 1.5, alpr: 0.6, transit: 1.6, bikeshare: 0.8, shipwrecks: 1.5, wildlife: 25, crime: 1,
  airports: 6, ports: 8, ships: 2.5, nuclear: 4, power: 4, dams: 5, irradiators: 1.5, datacenters: 2.5, cloud: 6, ailabs: 1.5,
  techhqs: 1.5, startups: 2, industry: 3, osmworks: 2, mining: 8, minerals: 8, spaceports: 15, bases: 8, radio: 2, worldradio: 30,
  radar: 40, gnss: 60, internet: 30, tri: 3, pur: 3, wqp: 3, pestus: 5, homevalues: 6, houseprices: 6, propsales: 3, homes: 0.5, parking: 1.5,
  volcano: 18, events: 30, fires: 12, perimeters: 20, cyclones: 900, warnings: 120, alerts: 200, hotspots: 600, economic: 40,
  quakes: 60, cities: 30, drawings: 5, watch: 5, echo: 5, overlay: 50,
};
const DEFAULT_KM = 8;

const okLat = (v) => Number.isFinite(v) && Math.abs(v) <= 90;
const okLng = (v) => Number.isFinite(v) && Math.abs(v) <= 180;

/** Pushes [lat, lng] pairs found in a GeoJSON geometry (any type). */
function fromGeometry(g, out) {
  if (!g) return;
  if (g.type === 'GeometryCollection') { for (const x of g.geometries ?? []) fromGeometry(x, out); return; }
  const walk = (c) => { if (!Array.isArray(c)) return; if (typeof c[0] === 'number') { if (okLat(c[1]) && okLng(c[0])) out.push([c[1], c[0]]); return; } for (const x of c) walk(x); };
  walk(g.coordinates);
}
/** Pushes pairs from an array of points whose order is known ('latlng' or 'lnglat'), or worked out when a value is past 90. */
function fromPairs(list, order, out) {
  if (!Array.isArray(list)) return;
  const flat = typeof list[0]?.[0] === 'number' ? [list] : list; // one line or several (cable parts)
  for (const line of flat) {
    if (!Array.isArray(line)) continue;
    let o = order;
    if (!o) o = line.some((p) => Math.abs(p?.[0]) > 90) ? 'lnglat' : 'latlng';
    for (const p of line) {
      if (Array.isArray(p)) { const [lat, lng] = o === 'lnglat' ? [p[1], p[0]] : [p[0], p[1]]; if (okLat(+lat) && okLng(+lng)) out.push([+lat, +lng]); }
      else if (p && typeof p === 'object') { const lat = +(p.lat ?? p.latitude); const lng = +(p.lng ?? p.lon ?? p.longitude); if (okLat(lat) && okLng(lng)) out.push([lat, lng]); }
    }
  }
}

/** Every position that describes the shape of an item: the drawn shape first (shape), then the data's own geometry. */
export function shapeOf(d, shape = null) {
  const out = [];
  if (shape?.pts) fromPairs(shape.pts, 'latlng', out);
  if (shape?.geometry) fromGeometry(shape.geometry, out);
  if (out.length > 1 || !d) return out;
  if (d.geometry && d.geometry.type !== 'Point') fromGeometry(d.geometry, out);
  else if (Array.isArray(d.coords)) fromPairs(d.coords, 'lnglat', out);
  else if (Array.isArray(d.parts)) fromPairs(d.parts, 'lnglat', out);
  else if (Array.isArray(d.points)) fromPairs(d.points, 'lnglat', out);
  else if (Array.isArray(d.path)) fromPairs(d.path, null, out);
  else if (Array.isArray(d.track)) fromPairs(d.track, null, out);
  else if (Array.isArray(d.stops)) fromPairs(d.stops, 'latlng', out);
  else if (Array.isArray(d.paths)) fromPairs(d.paths, 'latlng', out);
  return out.length > 1 ? out : [];
}

/** The smallest box round a set of positions, crossing the 180° line when that is shorter: { lat, lng, wKm, hKm }. */
export function boxOf(pts) {
  if (!pts.length) return null;
  let s = 90; let n = -90; for (const [la] of pts) { s = Math.min(s, la); n = Math.max(n, la); }
  const lngs = pts.map((p) => ((p[1] + 540) % 360) - 180).sort((a, b) => a - b);
  let gap = 360 - (lngs[lngs.length - 1] - lngs[0]); let w = lngs[0]; // the widest empty stretch of longitude lies outside the box
  for (let i = 1; i < lngs.length; i++) { const g = lngs[i] - lngs[i - 1]; if (g > gap) { gap = g; w = lngs[i]; } }
  const span = 360 - gap; const lng = ((w + span / 2 + 540) % 360) - 180; const lat = (s + n) / 2;
  return { lat, lng, wKm: rad(span) * R_KM * Math.cos(rad(lat)), hKm: rad(n - s) * R_KM };
}

/** The real width, in km, of a point-like thing: from its own size where the data gives one, else from its kind. */
export function sizeKm(layer, d = {}) {
  const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : null);
  const own = n(d.radiusKm) ? 2 * n(d.radiusKm) : n(d.sizeKm) ?? n(d.km) ?? (n(d.areaKm2) ? Math.sqrt(n(d.areaKm2)) * 1.6 : null) ?? (n(d.acres) ? Math.sqrt(n(d.acres) * 0.004047) * 1.6 : null) ?? (n(d.hectares) ? Math.sqrt(n(d.hectares) * 0.01) * 1.6 : null);
  if (own) return own;
  if (layer === 'quakes') { const m = n(d.mag ?? d.properties?.mag); return m ? Math.max(15, Math.min(1500, 10 ** (0.5 * m - 1))) : SIZE_KM.quakes; } // about where it was felt strongly
  if (layer === 'cities') { const p = n(d.pop ?? d.population); return p ? Math.max(6, Math.min(90, 7 * Math.sqrt(p / 1e5))) : SIZE_KM.cities; }
  if (layer === 'events' && /volcan/i.test(d.kind ?? d.category ?? d.type ?? '')) return SIZE_KM.volcano;
  return SIZE_KM[layer] ?? DEFAULT_KM;
}

/**
 * Where to put the camera so the item fills the view: { lat, lng, altitude, km } or null (leave the camera alone).
 * fovDeg is the camera's vertical field of view; the view is made 1.6 times the thing, so it has room round it and the card
 * that opens beside it does not cover it.
 */
export function fitView(layer, d, { shape = null, at = null, fovDeg = 50, min = 0.00009, max = 3 } = {}) {
  if (!d || NO_FIT.has(layer)) return null;
  const pts = shapeOf(d, shape); let lat; let lng; let km;
  if (pts.length > 1) { const b = boxOf(pts); lat = b.lat; lng = b.lng; km = Math.max(b.wKm, b.hKm, 0.3); }
  else {
    const p = at ?? [d.lat ?? d.latitude ?? d.geometry?.coordinates?.[1], d.lng ?? d.lon ?? d.longitude ?? d.geometry?.coordinates?.[0]];
    lat = +p[0]; lng = +p[1]; km = sizeKm(layer, d);
  }
  if (!okLat(lat) || !okLng(lng)) return null;
  const view = Math.min(km * 1.6, Math.PI * R_KM);
  const altitude = Math.max(min, Math.min(max, view / (2 * R_KM * Math.tan(rad(fovDeg) / 2))));
  return { lat, lng, altitude, km };
}
