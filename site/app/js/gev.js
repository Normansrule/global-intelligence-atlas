// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.41: the pure parts of the features added after God's Eye View (Bilawal Sidhu, MIT
// licence, see LICENSES/godseyeview-MIT.txt). No browser APIs here, so Node tests and the live-data job can use them.
//   • World radio: Radio Browser stations, the tuner order and the station a needle position lands on.
//   • Directions: OSRM routes turned into steps in plain words, and a camera path along the route.
//   • Drawing: lengths and areas on the sphere, and GeoJSON in and out.
//   • Live transit: MBTA (Boston) and Umo / NextBus (Toronto) vehicle feeds in one shape.
//   • Bike share: GBFS station information and status joined.
//   • Detection boxes and contacts: which tracked things are in view, nearest first.

export const R_EARTH_KM = 6371.0088;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (x) => (x == null || x === '' ? NaN : Number(x));

/** Great-circle distance in km (haversine). */
export function distKm(aLat, aLng, bLat, bLng) {
  const p1 = aLat * D2R; const p2 = bLat * D2R; const dp = p2 - p1; const dl = (bLng - aLng) * D2R;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Initial bearing in degrees, 0 = north. */
export function bearing(aLat, aLng, bLat, bLng) {
  const p1 = aLat * D2R; const p2 = bLat * D2R; const dl = (bLng - aLng) * D2R;
  const y = Math.sin(dl) * Math.cos(p2); const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) / D2R) + 360) % 360;
}
export const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : km < 20 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString('en')} km`);
export const fmtMin = (s) => { const m = Math.round(s / 60); return m < 60 ? `${Math.max(1, m)} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };

// ------------------------------------------------------------------ world radio (Radio Browser)
/** Radio Browser mirrors, tried in order. The service asks clients to pick a server from its list; these are the ones it lists. */
export const RADIO_SERVERS = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info'];
/** The station search: geolocated, HTTPS streams that worked at the last check, most listened first. */
export const radioQuery = (limit = 1500) => `/json/stations/search?has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=${limit}`;
/** Radio Browser JSON → slim stations (only https streams with a real position). */
export function slimStations(list) {
  const out = []; const seen = new Set();
  for (const s of Array.isArray(list) ? list : []) {
    const lat = num(s.geo_lat); const lng = num(s.geo_long); const url = String(s.url_resolved || s.url || '');
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) continue;
    if (!/^https:\/\//i.test(url)) continue; // http streams would be blocked as mixed content
    const id = String(s.stationuuid || url); if (seen.has(id)) continue; seen.add(id);
    out.push({
      id, name: String(s.name || 'Unnamed station').trim().slice(0, 80), url, home: /^https?:\/\//i.test(s.homepage ?? '') ? s.homepage : '',
      icon: /^https:\/\//i.test(s.favicon ?? '') ? s.favicon : '', lat, lng,
      country: s.country || '', cc: String(s.countrycode || '').toUpperCase(), place: s.state || '', lang: s.language || '',
      tags: String(s.tags || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 5),
      codec: s.codec || '', kbps: Number(s.bitrate) || 0, votes: Number(s.votes) || 0, clicks: Number(s.clickcount) || 0,
    });
  }
  return out;
}
/** What a station plays, in a few words (news, music, talk …) from its tags. */
export function genreOf(s) {
  const t = (s.tags ?? []).join(' ').toLowerCase();
  if (/news|info|talk|politic/.test(t)) return 'news';
  if (/sport/.test(t)) return 'sport';
  if (/classic|opera|baroque|orchestra/.test(t)) return 'classical';
  if (/jazz|blues|soul/.test(t)) return 'jazz';
  if (/religio|christian|gospel|islam|quran|church|catholic/.test(t)) return 'religious';
  if (/rock|metal|punk|indie|alternative/.test(t)) return 'rock';
  if (/dance|electro|house|techno|trance|edm/.test(t)) return 'dance';
  if (/pop|hits|top 40|top40|chart/.test(t)) return 'pop';
  if (/folk|country|world|tradition|latin|regional/.test(t)) return 'folk';
  return t ? 'music' : 'radio';
}
export const GENRE_COLOUR = { news: '#ffcf6b', sport: '#7ef0a0', classical: '#c9b8ff', jazz: '#ff9ec7', religious: '#e9d8a6', rock: '#ff7a59', dance: '#5fe3ff', pop: '#ff8fd6', folk: '#c9a66b', music: '#9fd0ff', radio: '#cfd8e3' };
/** The tuner: the stations nearest a point (up to n), laid out west to east like a dial. */
export function tunerStations(stations, lat, lng, n = 60) {
  const near = stations.map((s) => [distKm(lat, lng, s.lat, s.lng), s]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, s]) => s);
  const lng0 = lng; const rel = (s) => ((s.lng - lng0 + 540) % 360) - 180;
  return near.sort((a, b) => rel(a) - rel(b) || b.lat - a.lat);
}
/** The station the needle lands on: position 0…1 across the dial → index. */
export const tunerIndex = (pos, count) => (count ? clamp(Math.round(pos * (count - 1)), 0, count - 1) : -1);
/** A made-up but steady dial frequency for a station (the feeds carry none): 87.5–108 MHz FM by its place on the dial. */
export const dialMHz = (i, count) => (count > 1 ? 87.5 + (20.5 * i) / (count - 1) : 98).toFixed(1);

// ------------------------------------------------------------------ directions (OSRM)
export const PROFILES = { car: { label: 'Drive', host: 'routed-car', glyph: 'car' }, foot: { label: 'Walk', host: 'routed-foot', glyph: 'walk' }, bike: { label: 'Cycle', host: 'routed-bike', glyph: 'bike' } };
/** The FOSSGIS OSRM servers (routing.openstreetmap.de): the same keyless routing openstreetmap.org uses. */
export function routeUrl(profile, a, b) {
  const p = PROFILES[profile] ?? PROFILES.car;
  const f = (x) => Number(x).toFixed(6);
  return `https://routing.openstreetmap.de/${p.host}/route/v1/driving/${f(a[1])},${f(a[0])};${f(b[1])},${f(b[0])}?overview=full&geometries=geojson&steps=true&alternatives=false`;
}
const SIDE = { left: 'left', right: 'right', 'slight left': 'slightly left', 'slight right': 'slightly right', 'sharp left': 'sharp left', 'sharp right': 'sharp right', straight: 'straight on', uturn: 'a U-turn' };
/** One OSRM step in plain words. */
export function stepText(st) {
  const m = st?.maneuver ?? {}; const road = st?.name ? ` onto ${st.name}` : ''; const on = st?.name ? ` on ${st.name}` : ''; const mod = SIDE[m.modifier] ?? '';
  switch (m.type) {
    case 'depart': return `Start${on}${m.bearing_after != null ? ` heading ${compass8(m.bearing_after)}` : ''}`;
    case 'arrive': return `Arrive${m.modifier && m.modifier !== 'straight' ? ` (on the ${m.modifier.replace('slight ', '')})` : ''}`;
    case 'roundabout': case 'rotary': return `At the roundabout take exit ${m.exit ?? 1}${road}`;
    case 'exit roundabout': case 'exit rotary': return `Leave the roundabout${road}`;
    case 'merge': return `Merge ${mod || 'ahead'}${road}`;
    case 'on ramp': return `Take the ramp ${mod}${road}`.replace('  ', ' ');
    case 'off ramp': return `Take the exit ${mod}${road}`.replace('  ', ' ');
    case 'fork': return `Keep ${mod.replace('slightly ', '') || 'ahead'} at the fork${road}`;
    case 'end of road': return `At the end of the road turn ${mod}${road}`;
    case 'continue': case 'new name': return mod === 'straight on' || !mod ? `Continue${on}` : `Bear ${mod}${road}`;
    case 'turn': default: return mod === 'a U-turn' ? `Make a U-turn${road}` : mod === 'straight on' ? `Go straight on${road}` : `Turn ${mod || 'ahead'}${road}`;
  }
}
const C8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass8 = (deg) => C8[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** OSRM response → { km, s, pts [[lat,lng]], steps [{text, km, s, lat, lng}] }. Throws with a plain message when there is no route. */
export function parseRoute(j) {
  if (!j || j.code !== 'Ok' || !j.routes?.length) throw new Error(j?.code === 'NoRoute' ? 'There is no road or path between those two points.' : j?.message || 'The routing service sent no route.');
  const r = j.routes[0];
  const pts = (r.geometry?.coordinates ?? []).map(([x, y]) => [y, x]);
  const steps = (r.legs ?? []).flatMap((l) => l.steps ?? []).map((st) => ({ text: stepText(st), km: (st.distance ?? 0) / 1000, s: st.duration ?? 0, lat: st.maneuver?.location?.[1], lng: st.maneuver?.location?.[0] }));
  return { km: (r.distance ?? 0) / 1000, s: r.duration ?? 0, pts, steps };
}
/** Points spaced evenly along a line (for flying the camera along it): n points, each with the heading onward. */
export function alongLine(pts, n = 120) {
  if (!pts?.length) return [];
  if (pts.length === 1) return [{ lat: pts[0][0], lng: pts[0][1], hdg: 0 }];
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  const total = cum[cum.length - 1] || 1e-9; const out = []; let j = 1;
  for (let k = 0; k < n; k++) {
    const d = (total * k) / (n - 1);
    while (j < pts.length - 1 && cum[j] < d) j++;
    const seg = cum[j] - cum[j - 1] || 1e-9; const f = clamp((d - cum[j - 1]) / seg, 0, 1);
    const a = pts[j - 1]; const b = pts[j];
    out.push({ lat: a[0] + (b[0] - a[0]) * f, lng: a[1] + (b[1] - a[1]) * f, hdg: bearing(a[0], a[1], b[0], b[1]) });
  }
  return out;
}

// ------------------------------------------------------------------ drawing
export const DRAW_COLOURS = ['#ffcf6b', '#5fe3ff', '#ff7a90', '#7ef0a0', '#c9b8ff', '#ffffff'];
/** Length of a path in km. */
export function pathKm(pts) { let s = 0; for (let i = 1; i < (pts?.length ?? 0); i++) s += distKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); return s; }
/** Area of a closed ring on the sphere in km² (spherical excess, Chamberlain & Duquette 2007). */
export function ringAreaKm2(pts) {
  const n = pts?.length ?? 0; if (n < 3) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const [la1, lo1] = pts[i]; const [la2, lo2] = pts[(i + 1) % n];
    s += (lo2 - lo1) * D2R * (2 + Math.sin(la1 * D2R) + Math.sin(la2 * D2R));
  }
  return Math.abs((s * R_EARTH_KM * R_EARTH_KM) / 2);
}
export const fmtArea = (km2) => (km2 < 1 ? `${Math.round(km2 * 100) } hectares` : km2 < 100 ? `${km2.toFixed(1)} km²` : `${Math.round(km2).toLocaleString('en')} km²`);
/** What a shape measures, in words. */
export function shapeFacts(s) {
  if (s.kind === 'area') return `${fmtArea(ringAreaKm2(s.pts))} · edge ${fmtKm(pathKm([...s.pts, s.pts[0]]))}`;
  if (s.kind === 'line') return `${fmtKm(pathKm(s.pts))}`;
  const [lat, lng] = s.pts[0] ?? [0, 0]; return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
}
/** Shapes → a GeoJSON FeatureCollection (RFC 7946: [lng, lat], outer rings anticlockwise). */
export function toGeoJSON(shapes) {
  return {
    type: 'FeatureCollection',
    features: shapes.map((s) => {
      const c = s.pts.map(([la, lo]) => [+lo.toFixed(6), +la.toFixed(6)]);
      let geometry;
      if (s.kind === 'pin') geometry = { type: 'Point', coordinates: c[0] };
      else if (s.kind === 'line') geometry = { type: 'LineString', coordinates: c };
      else { const ring = [...c, c[0]]; if (signedArea(ring) < 0) ring.reverse(); geometry = { type: 'Polygon', coordinates: [ring] }; }
      return { type: 'Feature', properties: { name: s.name, color: s.color, kind: s.kind }, geometry };
    }),
  };
}
const signedArea = (ring) => { let s = 0; for (let i = 1; i < ring.length; i++) s += (ring[i][0] - ring[i - 1][0]) * (ring[i][1] + ring[i - 1][1]); return -s; };
/** GeoJSON (Feature, FeatureCollection or geometry) → shapes; at most 500, anything else is skipped. */
export function fromGeoJSON(gj, idBase = Date.now()) {
  const feats = gj?.type === 'FeatureCollection' ? gj.features : gj?.type === 'Feature' ? [gj] : gj?.type ? [{ type: 'Feature', properties: {}, geometry: gj }] : [];
  const out = []; let i = 0;
  const ok = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180;
  const ll = (cs) => cs.filter(ok).map(([lo, la]) => [la, lo]);
  for (const f of feats ?? []) {
    const g = f?.geometry; const p = f?.properties ?? {}; if (!g) continue;
    const color = /^#[0-9a-f]{6}$/i.test(p.color ?? '') ? p.color : DRAW_COLOURS[out.length % DRAW_COLOURS.length];
    const name = String(p.name ?? p.title ?? '').slice(0, 60);
    const push = (kind, pts) => { if (pts.length >= (kind === 'area' ? 3 : kind === 'line' ? 2 : 1)) out.push({ id: `s${idBase}-${i++}`, kind, name: name || `${kind === 'area' ? 'Area' : kind === 'line' ? 'Line' : 'Pin'} ${out.length + 1}`, color, pts, hidden: false }); };
    if (g.type === 'Point' && ok(g.coordinates)) push('pin', ll([g.coordinates]));
    else if (g.type === 'MultiPoint') { for (const c of g.coordinates ?? []) if (ok(c)) push('pin', ll([c])); }
    else if (g.type === 'LineString') push('line', ll(g.coordinates ?? []));
    else if (g.type === 'MultiLineString') { for (const l of g.coordinates ?? []) push('line', ll(l)); }
    else if (g.type === 'Polygon') push('area', ll((g.coordinates?.[0] ?? []).slice(0, -1)));
    else if (g.type === 'MultiPolygon') for (const pg of g.coordinates ?? []) push('area', ll((pg?.[0] ?? []).slice(0, -1)));
    if (out.length >= 500) break;
  }
  return out.slice(0, 500);
}

// ------------------------------------------------------------------ live transit
export const TRANSIT = {
  mbta: { label: 'Boston (MBTA)', lat: 42.3555, lng: -71.0605, url: 'https://api-v3.mbta.com/vehicles?fields%5Bvehicle%5D=latitude,longitude,bearing,current_status,label,updated_at,speed', source: 'mbta' },
  ttc: { label: 'Toronto (TTC)', lat: 43.6532, lng: -79.3832, url: 'https://retro.umoiq.com/service/publicJSONFeed?command=vehicleLocations&a=ttc&t=0', source: 'umoiq' },
};
export const MODE_COLOUR = { subway: '#ff6b5e', tram: '#7ef0a0', rail: '#c9b8ff', bus: '#ffcf6b', ferry: '#5fe3ff' };
export const MODE_WORD = { subway: 'Subway', tram: 'Tram / light rail', rail: 'Commuter rail', bus: 'Bus', ferry: 'Ferry' };
/** MBTA route id → mode. */
export function mbtaMode(route) {
  const r = String(route ?? '');
  if (/^(Red|Orange|Blue)$/.test(r)) return 'subway';
  if (/^(Green|Mattapan)/.test(r)) return 'tram';
  if (/^CR-/.test(r)) return 'rail';
  if (/^Boat-/.test(r)) return 'ferry';
  return 'bus';
}
/** MBTA V3 API JSON:API vehicles → slim vehicles. */
export function parseMbta(j) {
  return (j?.data ?? []).map((v) => {
    const a = v.attributes ?? {}; const route = v.relationships?.route?.data?.id ?? '';
    return { id: `mbta:${v.id}`, op: 'mbta', route, label: a.label ?? v.id, mode: mbtaMode(route), lat: Number(a.latitude), lng: Number(a.longitude), hdg: Number(a.bearing) || 0, kmh: a.speed != null ? Math.round(a.speed * 3.6) : null, status: String(a.current_status ?? '').toLowerCase().replace(/_/g, ' '), at: Date.parse(a.updated_at ?? '') || null };
  }).filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng));
}
/** TTC route tags: 501–512 streetcars, 1–4 subway (no positions published), the rest buses. */
export const ttcMode = (route) => (/^5\d\d$/.test(String(route)) ? 'tram' : 'bus');
/** Umo (NextBus) publicJSONFeed vehicleLocations → slim vehicles. */
export function parseUmo(j, op = 'ttc', now = Date.now()) {
  const list = Array.isArray(j?.vehicle) ? j.vehicle : j?.vehicle ? [j.vehicle] : [];
  return list.map((v) => ({ id: `${op}:${v.id}`, op, route: v.routeTag ?? '', label: v.id, mode: ttcMode(v.routeTag), lat: Number(v.lat), lng: Number(v.lon), hdg: Number(v.heading) >= 0 ? Number(v.heading) : 0, kmh: v.speedKmHr != null ? Number(v.speedKmHr) : null, status: v.predictable === 'false' ? 'not in service' : 'in service', at: now - (Number(v.secsSinceReport) || 0) * 1000 }))
    .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng) && (v.lat !== 0 || v.lng !== 0));
}
/** Keeps each vehicle's last positions across refreshes (for trails): mutates and returns `hist`. */
export function remember(hist, vehicles, keep = 12) {
  const seen = new Set();
  for (const v of vehicles) {
    seen.add(v.id); const h = hist.get(v.id) ?? [];
    const last = h[h.length - 1];
    if (!last || last[0] !== v.lat || last[1] !== v.lng) h.push([v.lat, v.lng]);
    if (h.length > keep) h.splice(0, h.length - keep);
    hist.set(v.id, h);
  }
  for (const k of hist.keys()) if (!seen.has(k)) hist.delete(k);
  return hist;
}

// ------------------------------------------------------------------ v2.65 transit lines: the route a vehicle runs and the whole network
// Boston: the MBTA V3 API's route patterns, each with its representative trip's shape (a Google encoded polyline) and stops.
// Toronto: Umo's routeConfig, which gives each route's drawn path pieces, its stops and its colour.
const MBTA_API = 'https://api-v3.mbta.com';
const enc = (s) => encodeURIComponent(s);
const MBTA_PATTERN_FIELDS = 'include=representative_trip.shape,route&fields%5Broute_pattern%5D=name,direction_id,typicality&fields%5Btrip%5D=headsign&fields%5Bshape%5D=polyline&fields%5Broute%5D=short_name,long_name,color,type';
/** One MBTA route (or several, comma-separated) with its typical patterns and their shapes. */
export const mbtaLineUrl = (routes) => `${MBTA_API}/route_patterns?filter%5Broute%5D=${[].concat(routes).map(enc).join(',')}&${MBTA_PATTERN_FIELDS}`;
export const mbtaStopsUrl = (route) => `${MBTA_API}/stops?filter%5Broute%5D=${enc(route)}&fields%5Bstop%5D=name,latitude,longitude`;
export const umoLineUrl = (op, route) => `https://retro.umoiq.com/service/publicJSONFeed?command=routeConfig&a=${enc(op)}&r=${enc(route)}`;
/** Subway and light-rail lines are always part of Boston's network map, whether or not a train is reporting. */
export const MBTA_RAPID = ['Red', 'Mattapan', 'Orange', 'Blue', 'Green-B', 'Green-C', 'Green-D', 'Green-E'];
export const lineKey = (op, route) => `${op}:${route}`;

/** Google's encoded polyline (precision 5) → [[lat, lng], …]. */
export function decodePolyline(str) {
  const out = []; let i = 0; let lat = 0; let lng = 0; const s = String(str ?? '');
  const next = () => { let r = 0; let sh = 0; let b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20 && i < s.length + 1); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { lat += next(); if (i > s.length) break; lng += next(); out.push([lat / 1e5, lng / 1e5]); }
  return out;
}
const hex = (c, fb) => (/^[0-9a-f]{6}$/i.test(String(c ?? '')) ? `#${String(c).toLowerCase()}` : fb);
const MBTA_TYPE = { 0: 'tram', 1: 'subway', 2: 'rail', 3: 'bus', 4: 'ferry' };

/** MBTA route_patterns (JSON:API, with included trips, shapes and routes) → lines, one per route, typical patterns only. */
export function parseMbtaLines(j) {
  const inc = new Map((j?.included ?? []).map((x) => [`${x.type}:${x.id}`, x]));
  const by = new Map();
  for (const p of j?.data ?? []) {
    const route = p.relationships?.route?.data?.id; if (!route) continue;
    const trip = inc.get(`trip:${p.relationships?.representative_trip?.data?.id}`);
    const shape = inc.get(`shape:${trip?.relationships?.shape?.data?.id}`);
    const pts = decodePolyline(shape?.attributes?.polyline); if (pts.length < 2) continue;
    const r = inc.get(`route:${route}`)?.attributes ?? {};
    const L = by.get(route) ?? { key: lineKey('mbta', route), op: 'mbta', route, name: r.long_name || r.short_name || route, short: r.short_name || '', mode: MBTA_TYPE[r.type] ?? mbtaMode(route), colour: hex(r.color, MODE_COLOUR[mbtaMode(route)]), patterns: [] };
    L.patterns.push({ typ: Number(p.attributes?.typicality ?? 1), dir: Number(p.attributes?.direction_id ?? 0), head: trip?.attributes?.headsign ?? p.attributes?.name ?? '', shapeId: shape.id, pts });
    by.set(route, L);
  }
  return [...by.values()].map((L) => {
    const best = Math.min(...L.patterns.map((p) => p.typ)); const seen = new Set();
    const keep = L.patterns.filter((p) => p.typ === best && !seen.has(p.shapeId) && seen.add(p.shapeId));
    const dirs = [...new Set(keep.map((p) => p.dir))];
    const km = dirs.length ? dirs.map((d) => Math.max(...keep.filter((p) => p.dir === d).map((p) => pathKm(p.pts)))).reduce((a, b) => a + b, 0) / dirs.length : 0;
    return { key: L.key, op: 'mbta', route: L.route, name: L.name, short: L.short, mode: L.mode, colour: L.colour, paths: keep.map((p) => p.pts), heads: [...new Set(keep.map((p) => p.head).filter(Boolean))], km, stops: [] };
  });
}
/** MBTA stops on one route → [{ name, lat, lng }]. */
export function parseMbtaStops(j) {
  return (j?.data ?? []).map((s) => ({ name: s.attributes?.name ?? s.id, lat: Number(s.attributes?.latitude), lng: Number(s.attributes?.longitude) })).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
}
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
/** Umo routeConfig → one line (its path pieces, stops, colour and directions). */
export function parseUmoLine(j, op = 'ttc') {
  const r = arr(j?.route)[0]; if (!r) return null;
  const paths = arr(r.path).map((p) => arr(p.point).map((q) => [Number(q.lat), Number(q.lon)]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))).filter((p) => p.length > 1);
  const stops = arr(r.stop).map((s) => ({ name: s.title ?? s.tag, lat: Number(s.lat), lng: Number(s.lon) })).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  const mode = ttcMode(r.tag);
  return { key: lineKey(op, r.tag), op, route: String(r.tag), name: String(r.title ?? r.tag).replace(/^\d+-/, ''), short: String(r.tag), mode, colour: hex(r.color, MODE_COLOUR[mode]),
    paths, stops, heads: arr(r.direction).map((d) => d.title).filter(Boolean), km: paths.reduce((k, p) => k + pathKm(p), 0) / 2 }; // pieces cover both directions
}
/**
 * The stops a vehicle is heading for: stops on its line within 4 km that lie ahead of it (within 75° of its heading),
 * nearest first. An approximation: it does not follow the line's turns.
 */
export function stopsAhead(line, v, n = 3) {
  if (!line?.stops?.length || !Number.isFinite(v?.hdg)) return [];
  return line.stops.map((s) => ({ ...s, km: distKm(v.lat, v.lng, s.lat, s.lng), off: Math.abs(((bearing(v.lat, v.lng, s.lat, s.lng) - v.hdg + 540) % 360) - 180) }))
    .filter((s) => s.km > 0.03 && s.km < 4 && s.off < 75).sort((a, b) => a.km - b.km).slice(0, n);
}
/** The routes that make up a city's network map: every route with a vehicle out now, and Boston's subway and light rail always. */
export function networkRoutes(op, vehicles) {
  const live = [...new Set((vehicles ?? []).filter((v) => v.op === op && v.route).map((v) => String(v.route)))];
  return op === 'mbta' ? [...new Set([...MBTA_RAPID, ...live])] : live.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

// ------------------------------------------------------------------ bike share (GBFS)
const lyft = (sys) => `https://gbfs.lyft.com/gbfs/2.3/${sys}/en/`;
export const BIKES = {
  nyc: { label: 'New York (Citi Bike)', lat: 40.73, lng: -73.99, base: lyft('bkn') },
  chi: { label: 'Chicago (Divvy)', lat: 41.88, lng: -87.63, base: lyft('chi') },
  sf: { label: 'San Francisco Bay (Bay Wheels)', lat: 37.77, lng: -122.42, base: lyft('bay') },
  dc: { label: 'Washington, DC (Capital Bikeshare)', lat: 38.9, lng: -77.03, base: lyft('dca-cabi') },
  bos: { label: 'Boston (Bluebikes)', lat: 42.36, lng: -71.06, base: lyft('bos') },
  pdx: { label: 'Portland (Biketown)', lat: 45.52, lng: -122.68, base: lyft('pdx') },
  cmh: { label: 'Columbus (CoGo)', lat: 39.96, lng: -83.0, base: lyft('cmh') },
  tor: { label: 'Toronto (Bike Share Toronto)', lat: 43.65, lng: -79.38, base: 'https://tor.publicbikesystem.net/customer/gbfs/v2/en/' },
  par: { label: 'Paris (Vélib’ Métropole)', lat: 48.86, lng: 2.35, base: 'https://velib-metropole-opendata.smovengo.cloud/opendata/Velib_Metropole/' },
};
export const bikeUrls = (sys) => { const b = BIKES[sys]?.base ?? ''; return { info: `${b}station_information.json`, status: `${b}station_status.json` }; };
/** The system nearest a point (and how far it is). */
export function nearestBikes(lat, lng) {
  let best = null; for (const [k, s] of Object.entries(BIKES)) { const d = distKm(lat, lng, s.lat, s.lng); if (!best || d < best.km) best = { id: k, km: d }; } return best;
}
/** GBFS station_information + station_status → stations with bikes, e-bikes and free docks. */
export function joinGbfs(info, status) {
  const st = new Map((status?.data?.stations ?? []).map((s) => [String(s.station_id), s]));
  return (info?.data?.stations ?? []).map((s) => {
    const x = st.get(String(s.station_id)) ?? {};
    const ebikes = Number(x.num_ebikes_available ?? (x.num_bikes_available_types?.find?.((t) => t.ebike != null)?.ebike) ?? 0) || 0;
    const types = Array.isArray(x.num_bikes_available_types) ? x.num_bikes_available_types : null;
    const ebikes2 = types ? types.reduce((a, t) => a + (Number(t.ebike) || 0), 0) : ebikes;
    return { id: String(s.station_id), name: String(s.name ?? '').slice(0, 80), lat: Number(s.lat), lng: Number(s.lon), cap: Number(s.capacity) || null, bikes: Number(x.num_bikes_available) || 0, ebikes: ebikes2, docks: Number(x.num_docks_available) || 0, renting: x.is_renting !== false && x.is_renting !== 0, at: x.last_reported ? Number(x.last_reported) * 1000 : null };
  }).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
}
/** Colour by how many bikes there are: red empty, amber few, green plenty. */
export const bikeColour = (s) => (!s.renting ? '#7d8796' : s.bikes === 0 ? '#ff6b5e' : s.bikes < 3 ? '#ffcf6b' : '#7ef0a0');

// ------------------------------------------------------------------ detection boxes and contacts
/** Is a point on the side of the globe facing a camera above (vLat, vLng) at `alt` globe radii? */
export function facing(vLat, vLng, alt, lat, lng) {
  const horizon = Math.acos(1 / (1 + Math.max(alt, 0.0001))); // the angle from the sub-camera point to the horizon
  return distKm(vLat, vLng, lat, lng) / R_EARTH_KM < horizon * 0.98;
}
/** The short id shown on a box: callsign, name, number. */
export function tagOf(layer, d) {
  const t = d?.callsign || d?.call || d?.flight || d?.name || d?.label || d?.title || d?.id || d?.norad || '';
  return String(t).trim().slice(0, 18) || layer.toUpperCase();
}
/** Contacts: tracked things within `km` of a point, nearest first, from layers' pick lists ({lat,lng,ref:{layer,d}}). */
export function contacts(picks, lat, lng, km = 250, max = 80) {
  const out = [];
  for (const p of picks) { if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lng)) continue; const d = distKm(lat, lng, p.lat, p.lng); if (d <= km) out.push({ ...p, km: d, brg: bearing(lat, lng, p.lat, p.lng) }); }
  return out.sort((a, b) => a.km - b.km).slice(0, max);
}
/** Layers whose things move and can be tracked, with the word for one of them. */
export const TRACKABLE = { aircraft: 'Aircraft', ships: 'Ship', stations: 'Space station', satellites: 'Satellite', transit: 'Transit vehicle', quakes: 'Earthquake', fires: 'Fire' };
