// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.42: the pure part of Track anything, Global context and the Scene director
// (tracker.js draws and wires them). Ideas after God's Eye View (Sidhu, 2026, MIT): click to track, one switch
// for the full picture that gives your view back, and camera tours for clips. No DOM here, so Node can test it.

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
export function distKm(a, b, c, d) {
  const s = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function bearing(a, b, c, d) {
  const y = Math.sin(rad(d - b)) * Math.cos(rad(c));
  const x = Math.cos(rad(a)) * Math.sin(rad(c)) - Math.sin(rad(a)) * Math.cos(rad(c)) * Math.cos(rad(d - b));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// ---------------------------------------------------------------- Track anything
/** A stable key for one thing across feed refreshes: its transponder, MMSI, NORAD number… else its name. */
export function idOf(d) {
  for (const k of ['id', 'mmsi', 'hex', 'icao24', 'norad', 'imo', 'stationuuid']) if (d?.[k] != null && d[k] !== '') return `${k}:${d[k]}`;
  return d?.name ? `name:${d.name}` : null;
}
/** The same thing in a layer's newest pick list ({lat, lng, ref: {layer, d}}), or null. */
export function findLive(picks, key) {
  if (!key) return null;
  for (const p of picks ?? []) if (p?.ref && idOf(p.ref.d) === key) return p;
  return null;
}
/** Adds a fix to a trail unless it is within minKm of the last one; keeps the newest `max`. */
export function pushTrail(trail, lat, lng, t, max = 60, minKm = 0.015) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return trail;
  const last = trail[trail.length - 1];
  if (last && distKm(last.lat, last.lng, lat, lng) < minKm) return trail;
  trail.push({ lat, lng, t });
  if (trail.length > max) trail.splice(0, trail.length - max);
  return trail;
}
/** Speed (km/h) and heading (degrees) from the last two fixes at least 1 s apart; null if it has not moved. */
export function motion(trail) {
  const b = trail[trail.length - 1]; if (!b) return null;
  for (let i = trail.length - 2; i >= 0; i--) {
    const a = trail[i]; const dt = (b.t - a.t) / 3600_000;
    if (dt * 3600 >= 1) { const km = distKm(a.lat, a.lng, b.lat, b.lng); return { kmh: km / dt, hdg: bearing(a.lat, a.lng, b.lat, b.lng) }; }
  }
  return null;
}
const ll = (lat, lng) => `${Math.abs(lat).toFixed(3)}${lat >= 0 ? 'N' : 'S'} ${Math.abs(lng).toFixed(3)}${lng >= 0 ? 'E' : 'W'}`;
const hdg3 = (h) => `${String(Math.round(((h % 360) + 360) % 360)).padStart(3, '0')}°`;
/** The readout under a tracked thing: what the feed says first, else what its own trail shows. */
export function readout(d, lat, lng, trail = []) {
  const rows = [];
  if (Number.isFinite(d?.altFt) && !d.ground) rows.push(['ALT', `${Math.round(d.altFt).toLocaleString('en')} ft`]);
  else if (Number.isFinite(d?.altKm)) rows.push(['ALT', `${Math.round(d.altKm).toLocaleString('en')} km`]);
  else if (d?.ground) rows.push(['ALT', 'on the ground']);
  const m = motion(trail);
  const kmh = Number.isFinite(d?.kt) ? d.kt * 1.852 : Number.isFinite(d?.sog) ? d.sog * 1.852 : Number.isFinite(d?.kmh) ? d.kmh : m?.kmh;
  if (Number.isFinite(kmh)) rows.push(['SPD', `${Math.round(kmh).toLocaleString('en')} km/h`]);
  const h = [d?.trk, d?.cog, d?.hdg, d?.heading, d?.bearing].find(Number.isFinite) ?? m?.hdg;
  if (Number.isFinite(h)) rows.push(['HDG', hdg3(h)]);
  rows.push(['POS', ll(lat, lng)]);
  return rows;
}
/** The nearest camera that shows a live picture, within maxKm. */
export function nearestCamera(cams, lat, lng, maxKm = 50) {
  let best = null;
  for (const c of cams ?? []) {
    if (!Number.isFinite(c?.lat) || !Number.isFinite(c?.lng) || !(c.img || c.stream || c.page)) continue;
    const km = distKm(lat, lng, c.lat, c.lng);
    if (km <= maxKm && (!best || km < best.km)) best = { cam: c, km };
  }
  return best;
}

// ---------------------------------------------------------------- Global context
/** The layers one switch turns on for the full situational picture. */
export const CONTEXT_LAYERS = ['borders', 'aircraft', 'ships', 'satellites', 'quakes', 'fires', 'alerts', 'cyclones', 'conflicts', 'news'];
/** Which of the wanted layers to add now (so that leaving takes off only those, and nothing you had on). */
export function contextPlan(onNow, wanted = CONTEXT_LAYERS, known = wanted) {
  const on = new Set(onNow);
  return wanted.filter((id) => known.includes(id) && !on.has(id));
}

// ---------------------------------------------------------------- Scene director
export const MAX_SHOTS = 40;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Shots as a short text for a link: lat,lng,altitude,seconds;… */
export function encodeScene(shots) {
  return shots.slice(0, MAX_SHOTS).map((s) => [s.lat.toFixed(4), s.lng.toFixed(4), Number(s.alt.toPrecision(3)), Number(s.sec.toFixed(1))].join(',')).join(';');
}
/** Reads that text back; anything out of range or malformed is dropped. */
export function decodeScene(text) {
  const out = [];
  for (const part of String(text ?? '').split(';')) {
    const [lat, lng, alt, sec] = part.split(',').map(Number);
    if (![lat, lng, alt, sec].every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || alt <= 0 || alt > 30) continue;
    out.push({ lat, lng, alt, sec: clamp(sec, 0.5, 30) });
    if (out.length >= MAX_SHOTS) break;
  }
  return out;
}
export const sceneSeconds = (shots) => shots.reduce((s, x, i) => s + (i ? x.sec : 0), 0);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** The camera between two shots at fraction t: lat and altitude eased, longitude the short way round. */
export function between(a, b, t) {
  const e = easeInOut(clamp(t, 0, 1));
  let dl = b.lng - a.lng; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
  let lng = a.lng + dl * e; if (lng > 180) lng -= 360; if (lng < -180) lng += 360;
  // a long hop rises on the way, like an aircraft, so the camera never skims the ground between far shots
  const hop = distKm(a.lat, a.lng, b.lat, b.lng) / 6371;
  const lift = Math.sin(Math.PI * e) * Math.min(1.5, hop * 0.8);
  return { lat: a.lat + (b.lat - a.lat) * e, lng, alt: Math.exp(Math.log(a.alt) + (Math.log(b.alt) - Math.log(a.alt)) * e) + lift };
}
