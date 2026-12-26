// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.88 (moved here in v2.92): the readers of NOAA's space weather feeds, with nothing that
// needs a browser, so the Data health check (site/app/js/sourcecheck.js) and tools/probe-sources.mjs can run the very
// same code on the live answers. SWPC changed several JSON formats in 2026 (SCN 26-21): K-index rows became objects and
// values became numbers, so every reader below accepts both the old "first row holds the keys" tables and the new objects.
const BASE = 'https://services.swpc.noaa.gov';
export const URLS = {
  scales: `${BASE}/products/noaa-scales.json`,
  wind: `${BASE}/json/rtsw/rtsw_wind_1m.json`,
  mag: `${BASE}/json/rtsw/rtsw_mag_1m.json`,
  xray: `${BASE}/json/goes/primary/xrays-1-day.json`,
  kp: `${BASE}/products/noaa-planetary-k-index.json`,
};
/** Geomagnetic poles of the IGRF-14 dipole for 2025 (NOAA NCEI), used for the polar caps. */
export const GEOMAG_N = [80.8, -72.8]; export const GEOMAG_S = [-80.8, 107.2];

// ------------------------------------------------------------------ reading the feeds
/** Rows as objects, whether the feed is the old table (first row = keys) or the new list of objects. */
export function rowsOf(j) {
  if (!Array.isArray(j) || !j.length) return [];
  if (Array.isArray(j[0])) { const keys = j[0]; return j.slice(1).map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]]))); }
  return j.filter((r) => r && typeof r === 'object');
}
const num = (v) => (v == null || v === '' ? null : Number.isFinite(+v) ? +v : null);
const time = (t) => { if (!t) return null; const s = String(t).replace(' ', 'T'); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); return Number.isNaN(+d) ? null : d; };

/** X-ray class of a 0.1–0.8 nm flux in W/m²: A, B, C, M or X with one decimal (M5.2 = 5.2 × 10⁻⁵). */
export function flareClass(flux) {
  if (!(flux > 0)) return '—';
  /** @type {[string, number][]} */
  const L = [['X', 1e-4], ['M', 1e-5], ['C', 1e-6], ['B', 1e-7], ['A', 1e-8]];
  for (const [c, b] of L) if (flux >= b) return `${c}${(Math.floor((flux / b) * 10 + 1e-6) / 10).toFixed(1)}`;
  return `A${(flux / 1e-8).toFixed(1)}`;
}
/** NOAA radio blackout level for an X-ray flux: R1 from M1, R2 from M5, R3 from X1, R4 from X10, R5 from X20. */
export const radioLevel = (flux) => (flux >= 2e-3 ? 5 : flux >= 1e-3 ? 4 : flux >= 1e-4 ? 3 : flux >= 5e-5 ? 2 : flux >= 1e-5 ? 1 : 0);
/** NOAA geomagnetic storm level for a Kp: G1 at Kp 5 … G5 at Kp 9. */
export const stormLevel = (kp) => (kp == null ? 0 : Math.max(0, Math.min(5, Math.floor(kp + 1e-9) - 4)));

export function readScales(j) {
  if (!j || typeof j !== 'object') return null;
  const day = (k) => { const d = j[k]; if (!d) return null; const lv = (x) => num(x?.Scale) ?? 0;
    return { date: d.DateStamp, time: d.TimeStamp, R: lv(d.R), S: lv(d.S), G: lv(d.G), Rtext: d.R?.Text, Stext: d.S?.Text, Gtext: d.G?.Text,
      minor: num(d.R?.MinorProb), major: num(d.R?.MajorProb), sProb: num(d.S?.Prob) }; };
  return { past: day('-1'), now: day('0'), days: ['1', '2', '3'].map(day).filter(Boolean) };
}
export function readWind(wind, mag) {
  const pick = (rows) => rowsOf(rows).filter((r) => r.active !== false).map((r) => ({ ...r, t: time(r.time_tag) })).filter((r) => r.t).sort((a, b) => +a.t - +b.t);
  const w = pick(wind).map((r) => ({ t: r.t, v: num(r.proton_speed ?? r.speed), n: num(r.proton_density ?? r.density) })).filter((r) => r.v != null);
  const m = pick(mag).map((r) => ({ t: r.t, bz: num(r.bz_gsm ?? r.bz), bt: num(r.bt) })).filter((r) => r.bz != null);
  return { w, m, last: w.at(-1) ?? null, lastMag: m.at(-1) ?? null };
}
export function readXray(j) {
  const rows = rowsOf(j).filter((r) => /0\.1-0\.8/.test(r.energy ?? '')).map((r) => ({ t: time(r.time_tag), f: num(r.observed_flux ?? r.flux) })).filter((r) => r.t && r.f > 0).sort((a, b) => +a.t - +b.t);
  const peak = rows.reduce((p, r) => (!p || r.f > p.f ? r : p), null);
  return { rows, last: rows.at(-1) ?? null, peak };
}
export function readKp(j) {
  const rows = rowsOf(j).map((r) => ({ t: time(r.time_tag), kp: num(r.Kp ?? r.kp ?? r.kp_index) })).filter((r) => r.t && r.kp != null);
  return { rows, last: rows.at(-1) ?? null, max24: rows.filter((r) => +rows.at(-1).t - +r.t <= 24 * 3600e3).reduce((m, r) => Math.max(m, r.kp), 0) };
}
