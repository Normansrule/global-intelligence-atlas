// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.90 river levels and flood gauges: the pure part (no imports), shared by the browser and
// the live-data job (tools/fetch-live.mjs). The data is the US National Weather Service's National Water Prediction
// Service (NWPS): about 13,000 river gauges, most of them measured by the US Geological Survey (USGS), each with the
// latest reading, the flood category it is in and, where a River Forecast Center forecasts it, the forecast.
export const NWPS = 'https://api.water.noaa.gov/nwps/v1';
// The whole list in one request is too slow for the service (it times out), so the job asks for it in boxes.
export const BOXES = [];
for (let x = -125; x < -65; x += 10) for (let y = 24; y < 50; y += 10) BOXES.push([x, y, x + 10, y + 10]);
BOXES.push([-180, 50, -140, 72], [-161, 18, -154, 23], [-68, 17, -64, 19], [144, 13, 146, 16], [-171, -15, -169, -14]);
export const boxUrl = (b) => `${NWPS}/gauges?bbox.xmin=${b[0]}&bbox.ymin=${b[1]}&bbox.xmax=${b[2]}&bbox.ymax=${b[3]}&srid=EPSG_4326`;
export const gaugeUrl = (lid) => `${NWPS}/gauges/${encodeURIComponent(lid)}`;
export const flowUrl = (lid) => `${NWPS}/gauges/${encodeURIComponent(lid)}/stageflow`;
export const pageUrl = (lid) => `https://water.noaa.gov/gauges/${encodeURIComponent(String(lid).toLowerCase())}`;

// The National Weather Service's flood categories, worst first, in the colours of its own hydrographs (a little
// softened for a dark globe). "Action" is the stage at which people who look after the river start to act.
export const CATS = {
  major: { rank: 6, colour: '#b65ce8', word: 'Major flooding' },
  moderate: { rank: 5, colour: '#e5484d', word: 'Moderate flooding' },
  minor: { rank: 4, colour: '#f29a3b', word: 'Minor flooding' },
  action: { rank: 3, colour: '#f2d24b', word: 'Near flood stage' },
  normal: { rank: 2, colour: '#4aa3ff', word: 'Below flood stage' },
  low: { rank: 1, colour: '#c9a46b', word: 'Low water' },
  nostage: { rank: 1, colour: '#7fb6d9', word: 'No flood stage set' },
  old: { rank: 0, colour: '#8a94a0', word: 'No recent reading' },
};
const CODE = { major: 'major', moderate: 'moderate', minor: 'minor', action: 'action', no_flooding: 'normal', low_threshold: 'low', not_defined: 'nostage', obs_not_current: 'old', fcst_not_current: 'old' };
export const catOf = (s) => CODE[s] ?? null; // out_of_service and anything unknown: null
export const isFlooding = (c) => c === 'minor' || c === 'moderate' || c === 'major';
const num = (x, d = 2) => (x == null || !Number.isFinite(+x) || +x <= -999 ? null : Math.round(+x * 10 ** d) / 10 ** d);

// One gauge as a compact row for river-gauges.json. Gauges out of service are left out.
export const ROW_FIELDS = ['lid', 'name', 'state', 'lat', 'lng', 'cat', 'stage', 'unit', 'flow', 'flowUnit', 'at', 'fcat', 'fstage', 'fat'];
export function packGauge(g) {
  const o = g?.status?.observed ?? {}; const f = g?.status?.forecast ?? {};
  const cat = catOf(o.floodCategory); if (!cat || g.latitude == null || g.longitude == null) return null;
  const fcat = catOf(f.floodCategory);
  return [g.lid, g.name ?? g.lid, g.state?.abbreviation ?? '', num(g.latitude, 4), num(g.longitude, 4), cat, num(o.primary), o.primaryUnit ?? '', num(o.secondary, 3), o.secondaryUnit ?? '', o.validTime ?? null,
    fcat === 'old' ? null : fcat, fcat === 'old' ? null : num(f.primary), fcat === 'old' ? null : f.validTime ?? null];
}
export function unpack(fields, rows) {
  return rows.map((r) => { const g = {}; fields.forEach((k, i) => { g[k] = r[i]; }); return g; });
}

/** The worse of the category now and the forecast one: a river forecast to flood matters before it does. */
export function worst(g) {
  const a = CATS[g.cat]?.rank ?? 0; const b = (isFlooding(g.fcat) || g.fcat === 'action') ? CATS[g.fcat].rank : 0;
  return b > a ? g.fcat : g.cat;
}
export function trend(g) {
  if (g.stage == null || g.fstage == null) return null;
  const d = g.fstage - g.stage; const tol = Math.max(0.15, Math.abs(g.stage) * 0.01);
  return d > tol ? 'rising' : d < -tol ? 'falling' : 'steady';
}

/** Flood stages from a gauge's detail record (NWPS /gauges/{lid}): {action, minor, moderate, major} in its stage unit. */
export function stagesOf(detail) {
  const c = detail?.flood?.categories ?? {}; const out = {};
  for (const k of ['action', 'minor', 'moderate', 'major']) { const s = num(c[k]?.stage); if (s != null) out[k] = s; }
  return out;
}
export function crestsOf(detail, n = 3) {
  return (detail?.flood?.crests?.historic ?? []).filter((c) => num(c.stage) != null).sort((a, b) => b.stage - a.stage).slice(0, n)
    .map((c) => ({ stage: num(c.stage), at: c.occurredTime, flow: num(c.flow, 0) }));
}

const f1 = (x) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 10) / 10).toFixed(1));
/** Where the river is against its flood stages, in plain words. */
export function plainWords(stage, stages, unit = 'ft') {
  if (stage == null) return 'No current reading.';
  const order = ['action', 'minor', 'moderate', 'major'].filter((k) => stages[k] != null);
  if (!order.length) return `${f1(stage)} ${unit}. No flood stage is set for this gauge.`;
  const above = order.filter((k) => stage >= stages[k]);
  const next = order.find((k) => stage < stages[k]);
  const name = { action: 'action stage', minor: 'flood stage', moderate: 'moderate flood stage', major: 'major flood stage' };
  if (!next) { const top = order.at(-1); return `${f1(stage)} ${unit}: ${f1(stage - stages[top])} ${unit} above ${name[top]}.`; }
  const nowWord = above.length ? `, above ${name[above.at(-1)]}` : '';
  return `${f1(stage)} ${unit}${nowWord}: ${f1(stages[next] - stage)} ${unit} below ${name[next]} (${f1(stages[next])} ${unit}).`;
}

/** Observed and forecast series from NWPS /stageflow, cleaned (-999 means no value), observed kept to the last days. */
export function seriesOf(sf, days = 7) {
  const clean = (a) => (a ?? []).map((p) => ({ t: Date.parse(p.validTime), v: num(p.primary) })).filter((p) => Number.isFinite(p.t) && p.v != null).sort((a, b) => a.t - b.t);
  const obs = clean(sf?.observed?.data); const fc = clean(sf?.forecast?.data);
  const end = obs.length ? obs.at(-1).t : Date.now();
  return { obs: obs.filter((p) => p.t >= end - days * 86_400_000), fc: obs.length ? fc.filter((p) => p.t > end) : fc, unit: sf?.observed?.primaryUnits ?? sf?.forecast?.primaryUnits ?? 'ft', name: sf?.observed?.primaryName ?? 'Stage' };
}
export const crestOf = (fc) => (fc?.length ? fc.reduce((a, p) => (p.v > a.v ? p : a), fc[0]) : null);

/** A hydrograph: the flood bands, the last days measured (solid) and the forecast (dashed), with a "now" line. */
export function hydroSvg({ obs, fc, unit }, stages, { w = 320, h = 150 } = {}) {
  const pts = [...obs, ...fc]; if (pts.length < 2) return '';
  const pad = { l: 34, r: 6, t: 8, b: 18 };
  const t0 = pts[0].t; const t1 = pts.at(-1).t;
  const vals = pts.map((p) => p.v); const marks = Object.values(stages);
  let lo = Math.min(...vals); let hi = Math.max(...vals);
  const near = marks.filter((m) => m <= hi + (hi - lo + 1) * 0.6); hi = Math.max(hi, ...near); lo = Math.min(lo, ...near);
  const span = hi - lo || 1; lo -= span * 0.08; hi += span * 0.12;
  const X = (t) => pad.l + ((t - t0) / (t1 - t0 || 1)) * (w - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (h - pad.t - pad.b);
  const band = (from, to, c) => { const a = Math.max(lo, from); const b = Math.min(hi, to); return b > a ? `<rect x="${pad.l}" y="${Y(b).toFixed(1)}" width="${w - pad.l - pad.r}" height="${(Y(a) - Y(b)).toFixed(1)}" fill="${c}" opacity="0.16"/>` : ''; };
  const ks = ['action', 'minor', 'moderate', 'major'].filter((k) => stages[k] != null);
  const bands = ks.map((k, i) => band(stages[k], i + 1 < ks.length ? stages[ks[i + 1]] : hi, CATS[k].colour)).join('');
  const lines = ks.map((k) => (stages[k] > lo && stages[k] < hi ? `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(stages[k]).toFixed(1)}" y2="${Y(stages[k]).toFixed(1)}" stroke="${CATS[k].colour}" stroke-width="1" stroke-dasharray="3 3"/>` : '')).join('');
  const path = (a) => a.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const now = obs.length ? obs.at(-1) : null;
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1].map((v) => `<text x="${pad.l - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${f1(v)}</text>`).join('');
  const day = (t) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `<svg class="rv-hydro" viewBox="0 0 ${w} ${h}" role="img" aria-label="River level over the last days and the forecast, in ${unit}">
    ${bands}${lines}<g class="rv-axis">${ticks}<text x="${pad.l}" y="${h - 4}">${day(t0)}</text><text x="${w - pad.r}" y="${h - 4}" text-anchor="end">${day(t1)}</text><text x="4" y="${pad.t + 6}">${unit}</text></g>
    ${obs.length > 1 ? `<path d="${path(obs)}" fill="none" stroke="#7cc4ff" stroke-width="2"/>` : ''}
    ${fc.length > 1 ? `<path d="${path(now ? [now, ...fc] : fc)}" fill="none" stroke="currentColor" stroke-opacity="0.75" stroke-width="1.8" stroke-dasharray="5 4"/>` : ''}
    ${now ? `<line x1="${X(now.t).toFixed(1)}" x2="${X(now.t).toFixed(1)}" y1="${pad.t}" y2="${h - pad.b}" stroke="currentColor" opacity="0.35"/><circle cx="${X(now.t).toFixed(1)}" cy="${Y(now.v).toFixed(1)}" r="3.5" fill="#7cc4ff"/>` : ''}
  </svg>`;
}
