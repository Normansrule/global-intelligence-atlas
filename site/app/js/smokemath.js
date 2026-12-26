// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.96 smoke and dust forecast: the pure part (no imports), shared by the browser and the
// deploy step that builds site/app/data/smoke.json (tools/fetch-smoke.mjs). The forecast is the Copernicus Atmosphere
// Monitoring Service (CAMS) global model as Open-Meteo serves it: fine particles (PM2.5: wildfire smoke, haze and
// pollution together) and desert dust near the ground, every 3 hours for 4 days, on a 4° grid.
export const STEP = 4; export const LAT0 = -60; export const LON0 = -180; export const NLAT = 35; export const NLON = 90; // -60 … 76, -180 … 176
export const HOURS = 3; export const DAYS = 4;
export const AQ_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
export function gridPoints() {
  const out = [];
  for (let i = 0; i < NLAT; i++) for (let j = 0; j < NLON; j++) out.push([i * NLON + j, LAT0 + i * STEP, LON0 + j * STEP]);
  return out;
}
export const chunkUrl = (chunk) => `${AQ_URL}?latitude=${chunk.map((p) => p[1]).join(',')}&longitude=${chunk.map((p) => p[2]).join(',')}&hourly=pm2_5,dust&forecast_days=${DAYS}&timezone=GMT`;

/** Fold Open-Meteo answers (one per grid point, in chunk order) into the step-by-cell arrays of smoke.json. */
export function fold(grid, chunk, answers) {
  answers.forEach((o, m) => {
    const idx = chunk[m][0]; const h = o?.hourly; if (!h?.time) return;
    if (!grid.t0) grid.t0 = `${h.time[0]}:00Z`;
    for (let s = 0; s < grid.steps; s++) {
      const k = s * HOURS; const pm = h.pm2_5?.[k]; const du = h.dust?.[k];
      if (pm != null) grid.pm[s][idx] = Math.round(pm);
      if (du != null) grid.dust[s][idx] = Math.round(du);
    }
  });
  return grid;
}
export const emptyGrid = () => { const steps = (DAYS * 24) / HOURS; const n = NLAT * NLON; return { t0: null, steps, hours: HOURS, step: STEP, lat0: LAT0, lon0: LON0, nlat: NLAT, nlon: NLON, pm: Array.from({ length: steps }, () => new Array(n).fill(null)), dust: Array.from({ length: steps }, () => new Array(n).fill(null)) }; };

/** A value anywhere, from the four grid points around it (missing ones left out). */
export function valueAt(d, field, s, lat, lng) {
  const a = d[field]?.[s]; if (!a) return null;
  const y = (lat - d.lat0) / d.step; const x = ((((lng - d.lon0) % 360) + 360) % 360) / d.step;
  const i0 = Math.floor(y); const j0 = Math.floor(x); const fy = y - i0; const fx = x - j0;
  let sum = 0; let w = 0;
  for (const [di, dj, ww] of [[0, 0, (1 - fy) * (1 - fx)], [0, 1, (1 - fy) * fx], [1, 0, fy * (1 - fx)], [1, 1, fy * fx]]) {
    const i = i0 + di; if (i < 0 || i >= d.nlat) continue; const j = (j0 + dj) % d.nlon;
    const v = a[i * d.nlon + j]; if (v == null || ww <= 0) continue; sum += v * ww; w += ww;
  }
  return w > 0 ? sum / w : null;
}
export const stepTime = (d, s) => new Date(Date.parse(d.t0) + s * d.hours * 3600_000);
/** The step closest to now (0 if the forecast has not started, the last if it is over). */
export const nowStep = (d, now = Date.now()) => Math.max(0, Math.min(d.steps - 1, Math.round((now - Date.parse(d.t0)) / (d.hours * 3600_000))));

// The US Environmental Protection Agency's 24-hour PM2.5 bands (2024 standard), used here for each 3-hour value.
export const PM_BANDS = [[9, 'Good', '#6cc36c'], [35.4, 'Moderate', '#e8d44d'], [55.4, 'Unhealthy for sensitive groups', '#f29a3b'], [125.4, 'Unhealthy', '#e5484d'], [225.4, 'Very unhealthy', '#a04ad0'], [Infinity, 'Hazardous', '#7e1f2f']];
export const pmBand = (v) => PM_BANDS.find((b) => v <= b[0]) ?? PM_BANDS.at(-1);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Colour and opacity (0–255) of one pixel: smoky haze from the fine particles, sand from desert dust where it leads. */
export function pixel(pm, dust) {
  if (pm == null && dust == null) return [0, 0, 0, 0];
  if (dust != null && dust >= 60 && dust >= (pm ?? 0)) {
    const a = Math.min(200, 50 + Math.log10(dust / 60 + 1) * 230);
    return [214, 170, 104, Math.round(a)];
  }
  if (pm == null || pm < 12) return [0, 0, 0, 0];
  const [r, g, b] = hex(pmBand(pm)[2]);
  const a = Math.min(215, 40 + Math.log10(pm / 12) * 170);
  return [r, g, b, Math.round(a)];
}
/** The highest values at one step, at least `apart` degrees from each other: the places to point at. */
export function hotspots(d, s, n = 10, apart = 9) {
  const cells = [];
  for (let k = 0; k < d.nlat * d.nlon; k++) { const v = d.pm[s][k]; if (v != null && v >= 35.5) cells.push([v, k]); }
  cells.sort((a, b) => b[0] - a[0]); const out = [];
  for (const [v, k] of cells) {
    const lat = d.lat0 + Math.floor(k / d.nlon) * d.step; const lng = d.lon0 + (k % d.nlon) * d.step;
    if (out.some((o) => Math.abs(o.lat - lat) < apart && Math.abs(((o.lng - lng + 540) % 360) - 180) < apart)) continue;
    out.push({ lat, lng, pm: v, dust: d.dust[s][k] }); if (out.length >= n) break;
  }
  return out;
}
/** The forecast at one place, step by step, and its worst moment. */
export function seriesAt(d, lat, lng) {
  const rows = []; for (let s = 0; s < d.steps; s++) rows.push({ t: stepTime(d, s), pm: valueAt(d, 'pm', s, lat, lng), dust: valueAt(d, 'dust', s, lat, lng) });
  const peak = rows.reduce((a, r) => (r.pm != null && (a == null || r.pm > a.pm) ? r : a), null);
  return { rows, peak };
}
export function plainWords(pm, dust) {
  if (pm == null) return 'No forecast for this spot.';
  const word = String(pmBand(pm)[1]); const p = Math.round(pm);
  const dustNote = dust != null && dust >= 60 ? ` Desert dust is a large part of it (${Math.round(dust)} µg/m³).` : '';
  const advice = pm > 55.4 ? ' People with heart or lung conditions, children and older adults should keep outdoor effort short.' : pm > 35.4 ? ' Sensitive people may want to take it easier outdoors.' : '';
  return `Fine particles about ${p} µg/m³: ${word.toLowerCase()}.${dustNote}${advice}`;
}
