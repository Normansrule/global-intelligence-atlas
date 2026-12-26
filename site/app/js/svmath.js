// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.72: the arithmetic and parsing behind the drop-in figure (streetview.js), kept free
// of the page so Node can test it (tests/sv272/test-svmath.mjs).
//  - Street view: pictures from Panoramax (open, keyless) and, with the viewer's own token, Mapillary, turned into
//    one shape: { id, src, lat, lng, heading, pano, date, by, licence, thumb, sd, hd, page, next, prev }.
//  - Photo view: openly licensed photos from Wikimedia Commons (and flat Panoramax pictures) placed where they were
//    taken and turned the way the camera faced, so the spot can be seen pieced together from everyone's photos.

const D = Math.PI / 180;
const M_LAT = 110_540; // metres per degree of latitude (close enough at street scale)
const mLng = (lat) => 111_320 * Math.cos(lat * D);

/** Metres east (x) and north (y) of an origin. */
export const toXY = (o, lat, lng) => [(lng - o.lng) * mLng(o.lat), (lat - o.lat) * M_LAT];
/** The latitude and longitude of a point x metres east and y north of an origin. */
export const fromXY = (o, x, y) => ({ lat: o.lat + y / M_LAT, lng: o.lng + x / mLng(o.lat) });
/** Ground distance in metres between two points (flat-Earth, fine below a few km). */
export const distM = (a, b) => { const [x, y] = toXY(a, b.lat, b.lng); return Math.hypot(x, y); };
/** Compass bearing in degrees from a to b. */
export const bearing = (a, b) => { const [x, y] = toXY(a, b.lat, b.lng); return ((Math.atan2(x, y) / D) + 360) % 360; };
/** Smallest difference between two bearings, 0 to 180. */
export const angleDiff = (a, b) => { const d = Math.abs((((a - b) % 360) + 540) % 360 - 180); return d; };
const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (deg) => WORDS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** A box of about r metres round a point, as Panoramax and Mapillary want it: [west, south, east, north]. */
export const bboxAround = (p, r) => [p.lng - r / mLng(p.lat), p.lat - r / M_LAT, p.lng + r / mLng(p.lat), p.lat + r / M_LAT];

const httpsOnly = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');
const LICENCE = { 'CC-BY-SA-4.0': 'CC BY-SA 4.0', 'CC-BY-4.0': 'CC BY 4.0', 'CC0': 'CC0', 'CC0-1.0': 'CC0', 'etalab-2.0': 'Licence Ouverte 2.0 (Etalab)' };
/** A licence id as people write it. */
export const licenceName = (id) => LICENCE[id] ?? (id ? String(id).replace(/-/g, ' ') : 'see the source');
// Panoramax's geovisio:producer is sometimes an e-mail address: never show one
const notEmail = (s) => (s && !/@/.test(s) ? String(s) : '');

/**
 * Panoramax search results (STAC items) as pictures. A picture is a 360° panorama when the camera says its field of
 * view is 360 (pers:interior_orientation.field_of_view); its heading is view:azimuth (where the middle of the picture
 * points). Pictures without a usable image link or position are dropped.
 */
export function parsePanoramax(json) {
  const out = [];
  for (const f of json?.features ?? []) {
    const c = f?.geometry?.coordinates; const a = f?.assets ?? {}; const p = f?.properties ?? {};
    const sd = httpsOnly(a.sd?.href); const hd = httpsOnly(a.hd?.href); const thumb = httpsOnly(a.thumb?.href) || sd;
    if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1]) || !(sd || hd)) continue;
    const io = p['pers:interior_orientation'] ?? {}; const dims = io.sensor_array_dimensions;
    const pano = io.field_of_view === 360 || (io.field_of_view == null && Array.isArray(dims) && dims[0] === dims[1] * 2);
    const link = (rel) => { const l = (f.links ?? []).find((x) => x.rel === rel); const g = l?.geometry?.coordinates; return l?.id ? { id: l.id, href: httpsOnly(l.href), lat: g?.[1], lng: g?.[0] } : null; };
    const self = (f.links ?? []).find((x) => x.rel === 'self')?.href ?? '';
    const coll = f.collection ?? (self.match(/collections\/([\w-]+)/)?.[1] ?? '');
    out.push({
      src: 'panoramax', id: String(f.id), lat: c[1], lng: c[0], heading: Number.isFinite(p['view:azimuth']) ? p['view:azimuth'] : null, pano,
      fov: pano ? 360 : (Number.isFinite(io.field_of_view) ? io.field_of_view : 65), pitch: Number(p['pers:pitch']) || 0, roll: Number(p['pers:roll']) || 0,
      date: p.datetime ?? null, by: f.providers?.find((x) => x.roles?.includes('producer'))?.name ?? notEmail(p['geovisio:producer']) ?? '',
      licence: licenceName(p.license), thumb, sd: sd || hd, hd: hd || sd,
      page: `https://api.panoramax.xyz/?pic=${encodeURIComponent(f.id)}${coll ? `&seq=${encodeURIComponent(coll)}` : ''}`,
      next: link('next'), prev: link('prev'),
    });
  }
  return out;
}

/** Mapillary Graph API images (fields id, computed_geometry|geometry, compass_angle, is_pano, captured_at, thumb_*_url, creator) as pictures. */
export function parseMapillary(json) {
  const out = [];
  for (const m of json?.data ?? []) {
    const c = (m.computed_geometry ?? m.geometry)?.coordinates; const sd = httpsOnly(m.thumb_2048_url) || httpsOnly(m.thumb_1024_url);
    if (!Array.isArray(c) || !sd) continue;
    out.push({
      src: 'mapillary', id: String(m.id), lat: c[1], lng: c[0], heading: Number.isFinite(m.computed_compass_angle ?? m.compass_angle) ? (m.computed_compass_angle ?? m.compass_angle) : null,
      pano: !!m.is_pano, fov: m.is_pano ? 360 : 65, pitch: 0, roll: 0, date: Number.isFinite(m.captured_at) ? new Date(m.captured_at).toISOString() : null,
      by: m.creator?.username ?? '', licence: 'CC BY-SA 4.0', thumb: httpsOnly(m.thumb_256_url) || sd, sd, hd: httpsOnly(m.thumb_original_url) || sd,
      page: `https://www.mapillary.com/app/?pKey=${encodeURIComponent(m.id)}`, next: null, prev: null,
    });
  }
  return out;
}

const strip = (h) => String(h ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const HEAD_WORD = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
/** The camera heading written in a Commons file page's {{Location|…|heading:…}} template, or null. */
export function headingFromWikitext(text) {
  const m = String(text ?? '').match(/\{\{\s*(?:Location|Location dec|Camera location|Camera location dec)\s*\|[^}]*?heading\s*:\s*([A-Za-z]{1,3}|-?\d+(?:\.\d+)?)/i);
  if (!m) return null;
  const v = m[1]; if (/^[A-Za-z]+$/.test(v)) return HEAD_WORD[v.toUpperCase()] ?? null;
  const n = Number(v); return Number.isFinite(n) ? ((n % 360) + 360) % 360 : null;
}
const BAD_MIME = /svg|gif|tiff|pdf|djvu|ogg|webm|wav|mp3|flac|midi/i;
/**
 * Commons files found by geosearch (prop=imageinfo|coordinates|revisions) as photos. The camera position is the
 * coordinate of type "camera" (else the primary one); where the page also gives the place shown (an object
 * location), the camera is turned to face it. Maps, drawings, scans and sound files are left out.
 */
export function parseCommons(json) {
  const out = [];
  for (const p of Object.values(json?.query?.pages ?? {})) {
    const ii = p?.imageinfo?.[0]; if (!ii || BAD_MIME.test(ii.mime ?? '') || BAD_MIME.test(p.title ?? '')) continue;
    const src = httpsOnly(ii.thumburl) || httpsOnly(ii.url); if (!src) continue;
    if (/\b(map|plan|diagram|logo|coat of arms|flag of|locator|svg)\b/i.test(p.title ?? '')) continue;
    const cs = p.coordinates ?? []; const cam = cs.find((c) => c.type === 'camera') ?? cs.find((c) => c.primary !== undefined) ?? cs[0];
    if (!cam || !Number.isFinite(cam.lat) || !Number.isFinite(cam.lon)) continue;
    const obj = cs.find((c) => c !== cam && c.type !== 'camera' && Number.isFinite(c.lat));
    let heading = headingFromWikitext(p.revisions?.[0]?.slots?.main?.['*'] ?? p.revisions?.[0]?.['*']); let headingFrom = heading != null ? 'camera' : null;
    if (heading == null && obj) { const b = bearing({ lat: cam.lat, lng: cam.lon }, { lat: obj.lat, lng: obj.lon }); if (distM({ lat: cam.lat, lng: cam.lon }, { lat: obj.lat, lng: obj.lon }) > 3) { heading = b; headingFrom = 'object'; } }
    const m = ii.extmetadata ?? {}; const w = ii.thumbwidth ?? ii.width ?? 4; const h = ii.thumbheight ?? ii.height ?? 3;
    out.push({
      src: 'commons', id: String(p.pageid ?? p.title), lat: cam.lat, lng: cam.lon, heading, headingFrom, pano: false, aspect: w && h ? w / h : 4 / 3,
      title: strip(m.ObjectName?.value) || String(p.title ?? '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, ''),
      about: strip(m.ImageDescription?.value).slice(0, 220), date: strip(m.DateTimeOriginal?.value).slice(0, 10) || null,
      by: strip(m.Artist?.value).slice(0, 80) || 'Wikimedia Commons contributor', licence: strip(m.LicenseShortName?.value) || 'see the file page',
      thumb: src, sd: src, hd: src, page: httpsOnly(ii.descriptionurl) || 'https://commons.wikimedia.org/',
    });
  }
  return out;
}

/**
 * Photos whose heading is unknown are turned to face the middle of the other photos near them (weighted by
 * nearness): where everybody points a camera is usually the thing worth seeing. Marked headingFrom 'guess'.
 */
export function guessHeadings(photos) {
  for (const p of photos) {
    if (p.heading != null) continue;
    let sx = 0; let sy = 0; let sw = 0;
    for (const q of photos) { if (q === p) continue; const [x, y] = toXY(p, q.lat, q.lng); const d = Math.hypot(x, y); if (d < 2 || d > 400) continue; const w = 1 / (d + 20); sx += x * w; sy += y * w; sw += w; }
    p.heading = sw > 0 ? ((Math.atan2(sx / sw, sy / sw) / D) + 360) % 360 : 0; p.headingFrom = 'guess';
  }
  return photos;
}

/** The picture nearest a point, preferring 360° panoramas within `panoBonus` metres of the nearest. */
export function nearest(pics, at, panoBonus = 8) {
  let best = null; let bd = Infinity;
  for (const p of pics) { const d = distM(at, p) - (p.pano ? panoBonus : 0); if (d < bd) { bd = d; best = p; } }
  return best;
}

/**
 * Where you can walk from a picture: the nearest other picture in each of eight directions, between minM and maxM
 * away, plus the next and previous ones of the same sequence. Each step is { pic, bearing, dist, words }.
 */
export function neighbours(pics, cur, { minM = 2, maxM = 40, sectors = 8 } = {}) {
  const best = new Map();
  for (const p of pics) {
    if (p.id === cur.id) continue;
    const d = distM(cur, p); if (d < minM || d > maxM) continue;
    const b = bearing(cur, p); const s = Math.round(b / (360 / sectors)) % sectors;
    const o = best.get(s); if (!o || d < o.dist) best.set(s, { pic: p, bearing: b, dist: d });
  }
  // a far picture almost straight behind a near one is reached through the near one
  const steps = [...best.values()].filter((s, _, all) => !all.some((n) => n !== s && n.dist < s.dist * 0.6 && angleDiff(n.bearing, s.bearing) < 40));
  for (const rel of ['next', 'prev']) {
    const l = cur[rel]; if (!l || !Number.isFinite(l.lat)) continue;
    if (steps.some((s) => s.pic.id === l.id)) continue;
    const d = distM(cur, l); if (d < 0.5 || d > maxM * 2) continue;
    const b = bearing(cur, l);
    const clash = steps.findIndex((s) => angleDiff(s.bearing, b) < 22.5); // the sequence wins its own direction
    const step = { pic: pics.find((p) => p.id === l.id) ?? { ...l, src: cur.src, stub: true }, bearing: b, dist: d };
    if (clash >= 0) steps[clash] = step; else steps.push(step);
  }
  for (const s of steps) s.words = `${Math.round(s.dist)} m ${compass(s.bearing)}`;
  return steps.sort((a, b) => a.bearing - b.bearing);
}

/** The step that goes most nearly the way you are looking (within 60°), or null. */
export function stepAhead(steps, lookDeg) {
  let best = null; let bd = 60;
  for (const s of steps) { const d = angleDiff(s.bearing, lookDeg); if (d < bd) { bd = d; best = s; } }
  return best;
}

/** "taken 12 March 2024" style words for an ISO date (or "" when unknown). */
export function dateWords(iso) {
  if (!iso) return '';
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
/** How old a picture is, in words: "this year", "2 years ago". */
export function ageWords(iso, now = new Date()) {
  const d = new Date(iso); if (!iso || Number.isNaN(d.getTime())) return '';
  const y = (+now - +d) / (365.25 * 86_400_000);
  return y < 1 ? 'in the last year' : y < 2 ? 'a year ago' : `${Math.floor(y)} years ago`;
}

/**
 * Lay photos out for the photo view: each at its camera position (x east, y north, metres from the spot), turned
 * the way it faced, its frame stood a few metres in front of the camera so photos from the same spot do not overlap.
 * Photos further than maxM are dropped. Returns [{ ...photo, x, y, yaw, w, h }] nearest first.
 */
export function layoutPhotos(photos, o, { maxM = 450, frameW = 12, ahead = 9 } = {}) {
  const out = [];
  for (const p of photos) {
    const [cx, cy] = toXY(o, p.lat, p.lng); if (Math.hypot(cx, cy) > maxM) continue;
    const hd = (p.heading ?? 0) * D; const w = frameW; const h = w / Math.max(0.4, Math.min(3, p.aspect ?? 4 / 3));
    out.push({ ...p, cx, cy, x: cx + Math.sin(hd) * ahead, y: cy + Math.cos(hd) * ahead, yaw: p.heading ?? 0, w, h });
  }
  return out.sort((a, b) => Math.hypot(a.cx, a.cy) - Math.hypot(b.cx, b.cy));
}

/** The next photo to step to from one you are standing in: the nearest one whose heading turns by about `dir` (−1 left, +1 right). */
export function turnTo(laid, cur, dir) {
  let best = null; let bs = Infinity;
  for (const p of laid) {
    if (p.id === cur.id) continue;
    const turn = ((((p.yaw - cur.yaw) % 360) + 540) % 360) - 180; // −180..180, + is to the right
    if (Math.sign(turn) !== dir || Math.abs(turn) < 5) continue;
    const d = Math.hypot(p.cx - cur.cx, p.cy - cur.cy);
    const score = Math.abs(turn) + d * 0.3; if (score < bs) { bs = score; best = p; }
  }
  return best;
}

/** Search radii tried in turn when the figure is dropped, from the street out to the town. */
export const RADII = [40, 150, 600, 2500];

/** Where to look from in the photo view: the middle of the photos (their median, so one stray photo does not pull it) and how far back to stand to see most of them. */
export function photoCentre(laid) {
  if (!laid.length) return { x: 0, y: 0, dist: 170 };
  const med = (a) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  const x = med(laid.map((p) => p.x)); const y = med(laid.map((p) => p.y));
  const r = [...laid.map((p) => Math.hypot(p.x - x, p.y - y))].sort((a, b) => a - b)[Math.floor(laid.length * 0.8)] ?? 40;
  return { x, y, dist: Math.max(60, Math.min(600, r * 2.4 + 30)) };
}
