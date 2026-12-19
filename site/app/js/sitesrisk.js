// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.69: Sites at risk (Tools → Monitor). Give it your own list of places (suppliers,
// offices, warehouses, family, a trip) as a spreadsheet, GeoJSON or plain lines, and it checks each one against what
// the globe is watching right now: earthquakes of the last week, fire hot spots, GDACS disaster alerts, NASA EONET
// storms, volcanoes and floods, and the conflict zones. Each place gets a level (High, Elevated, Watch, Clear) with
// the reasons and distances behind it, a pin on the globe, and a table you can save. The idea follows the supplier
// risk overlay of Osiris (simplifaisoul, 2026), built here on the atlas's own feeds. The list stays in this browser.
// Pure helpers first (parseSites, assess, hazardsFrom, toCsv), then the panel.
import { haversineKm } from './astro.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const MAX_SITES = 2000;
export const LEVELS = ['Clear', 'Watch', 'Elevated', 'High'];

// ------------------------------------------------------------------ reading the list
const NAME = /^(name|site|label|title|place|supplier|facility|location)$/i;
const LAT = /^(lat|latitude|y)$/i; const LNG = /^(lng|lon|long|longitude|x)$/i;
/** One CSV line into cells (quotes and doubled quotes allowed; comma, semicolon or tab). */
export function cells(line, sep = ',') {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim()); return out;
}
const okLat = (v) => Number.isFinite(v) && v >= -90 && v <= 90; const okLng = (v) => Number.isFinite(v) && v >= -180 && v <= 180;
const num = (s) => (String(s ?? '').trim() === '' ? NaN : Number(String(s ?? '').replace(/[°\s]/g, '').replace(/^([NE])/i, '').replace(/([NE])$/i, '').replace(/^([SW])(.*)$/i, '-$2').replace(/(.*)([SW])$/i, '-$1')));
/**
 * The places in a text: GeoJSON (Points, or any geometry by its first position), or lines of CSV with a header row
 * naming the columns (name, lat/latitude, lng/lon/longitude), or plain "name, lat, lng" / "lat, lng" lines.
 * Returns { sites: [{ name, lat, lng }], skipped: n }.
 */
export function parseSites(text) {
  const t = String(text ?? '').trim(); if (!t) return { sites: [], skipped: 0 };
  if (t[0] === '{' || t[0] === '[') {
    try {
      const j = JSON.parse(t); const feats = Array.isArray(j) ? j : j.type === 'FeatureCollection' ? j.features : [j];
      const sites = []; let skipped = 0;
      for (const f of feats ?? []) {
        let c = f?.geometry?.coordinates ?? f?.coordinates; while (Array.isArray(c?.[0])) c = c[0];
        const p = f?.properties ?? {}; const lat = Number(c?.[1] ?? f?.lat); const lng = Number(c?.[0] ?? f?.lng ?? f?.lon);
        if (okLat(lat) && okLng(lng)) sites.push({ name: String(p.name ?? p.title ?? f?.name ?? `Site ${sites.length + 1}`).slice(0, 80), lat, lng }); else skipped++;
      }
      return { sites: sites.slice(0, MAX_SITES), skipped: skipped + Math.max(0, sites.length - MAX_SITES) };
    } catch { /* not JSON after all: read as lines */ }
  }
  const lines = t.split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l));
  const sep = ['\t', ';', ','].find((s) => lines[0].includes(s)) ?? ',';
  const head = cells(lines[0], sep); let iN = head.findIndex((h) => NAME.test(h)); let iLa = head.findIndex((h) => LAT.test(h)); let iLo = head.findIndex((h) => LNG.test(h));
  const hasHead = iLa >= 0 && iLo >= 0; const rows = hasHead ? lines.slice(1) : lines;
  const sites = []; let skipped = 0;
  for (const l of rows) {
    const c = cells(l, sep); let name; let lat; let lng;
    if (hasHead) { lat = num(c[iLa]); lng = num(c[iLo]); name = iN >= 0 ? c[iN] : ''; }
    else {
      const nums = c.map(num); const k = nums.findIndex((v, i) => okLat(v) && okLng(nums[i + 1]) && c[i] !== '' && c[i + 1] !== '');
      if (k >= 0) { lat = nums[k]; lng = nums[k + 1]; name = c.filter((_, i) => i !== k && i !== k + 1).join(' ').trim(); }
    }
    if (okLat(lat) && okLng(lng)) sites.push({ name: (name || `Site ${sites.length + 1}`).slice(0, 80), lat, lng }); else skipped++;
  }
  return { sites: sites.slice(0, MAX_SITES), skipped: skipped + Math.max(0, sites.length - MAX_SITES) };
}

// ------------------------------------------------------------------ the rules
/** How far an earthquake can shake hard enough to matter: 50 km at magnitude 5, doubling with each whole magnitude. */
export const quakeReachKm = (m) => 50 * 2 ** (m - 5);
// GDACS alert reach by type (km) and EONET event reach by category (km), with the level each counts for.
export const GDACS_KM = { TC: 300, EQ: 150, FL: 100, VO: 50, WF: 50, DR: 300 };
export const EONET = { volcanoes: [50, 2, 'Volcano'], severeStorms: [300, 1, 'Storm'], floods: [100, 1, 'Flood'], wildfires: [25, 1, 'Wildfire'], landslides: [25, 1, 'Landslide'] };
export const FIRE_KM = 10;
/** Is a point inside a ring of [lng, lat] (ray casting; fine for the zones' few hundred km). */
export function inRing(lat, lng, ring) {
  let k = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) k = !k;
  }
  return k;
}
/**
 * One place against the hazards: { level 0–3, reasons: [{ kind, text, km, sev }] } with the worst first.
 * hz = { quakes: [{ lat, lng, mag, place, time }], fires: [[lat, lng, frp, …]], alerts: [{ lat, lng, level, type, name }],
 *        events: [{ lat, lng, cat, title }], zones: [{ name, coords: [[lng, lat], …] }] }.
 */
export function assess(site, hz) {
  const R = []; const d = (lat, lng) => haversineKm(site.lat, site.lng, lat, lng);
  for (const q of hz.quakes ?? []) {
    if (!(q.mag >= 4.5)) continue; const km = d(q.lat, q.lng); const reach = quakeReachKm(q.mag);
    if (km <= reach) R.push({ kind: 'quake', km, sev: q.mag >= 6.5 ? 3 : q.mag >= 5.5 ? 2 : 1, text: `M${q.mag.toFixed(1)} earthquake ${Math.round(km)} km away${q.place ? ` (${q.place})` : ''}` });
  }
  let nf = 0; let near = Infinity;
  for (const f of hz.fires ?? []) { const km = d(f[0], f[1]); if (km <= FIRE_KM) { nf++; near = Math.min(near, km); } }
  if (nf) R.push({ kind: 'fire', km: near, sev: nf >= 10 ? 2 : 1, text: `${nf} fire hot spot${nf === 1 ? '' : 's'} within ${FIRE_KM} km, the nearest ${near < 1 ? 'under 1' : Math.round(near)} km away` });
  for (const a of hz.alerts ?? []) {
    const reach = (GDACS_KM[a.type] ?? 100) * (a.level === 'Red' ? 2 : 1); const km = d(a.lat, a.lng);
    if (km <= reach && (a.level === 'Red' || a.level === 'Orange')) R.push({ kind: 'alert', km, sev: a.level === 'Red' ? 3 : 2, text: `${a.level} disaster alert: ${a.name} (${Math.round(km)} km)` });
  }
  for (const e of hz.events ?? []) {
    const rule = EONET[e.cat]; if (!rule) continue; const km = d(e.lat, e.lng);
    if (km <= rule[0]) R.push({ kind: 'event', km, sev: rule[1], text: `${rule[2]}: ${e.title} (${Math.round(km)} km)` });
  }
  for (const z of hz.zones ?? []) {
    if (!z.coords?.length) continue;
    if (inRing(site.lat, site.lng, z.coords)) { R.push({ kind: 'conflict', km: 0, sev: 3, text: `Inside a conflict zone: ${z.name}` }); continue; }
    const km = Math.min(...z.coords.map(([lng, lat]) => d(lat, lng)));
    if (km <= 100) R.push({ kind: 'conflict', km, sev: 1, text: `${Math.round(km)} km from the conflict zone ${z.name}` });
  }
  R.sort((a, b) => b.sev - a.sev || a.km - b.km);
  return { level: R.length ? R[0].sev : 0, reasons: R };
}
/** Every place, worst first. */
export const assessAll = (sites, hz) => sites.map((s) => ({ ...s, ...assess(s, hz) })).sort((a, b) => b.level - a.level || (a.reasons[0]?.km ?? 1e9) - (b.reasons[0]?.km ?? 1e9) || a.name.localeCompare(b.name));
/** The layers' own data turned into the hazards assess() reads. */
export function hazardsFrom({ quakes, fires, alerts, events, zones }) {
  return {
    quakes: (quakes ?? []).map((f) => ({ lat: f.geometry?.coordinates?.[1], lng: f.geometry?.coordinates?.[0], mag: f.properties?.mag, place: f.properties?.place, time: f.properties?.time })).filter((q) => Number.isFinite(q.lat)),
    fires: fires?.rows ?? fires ?? [],
    alerts: alerts ?? [],
    events: (events ?? []).map((e) => { const g = e.geometry ?? []; const p = [...g].reverse().find((x) => x.type === 'Point'); const pg = g.find((x) => x.type === 'Polygon'); const c = p ? p.coordinates : pg?.coordinates?.[0]?.[0]; return c && { lat: c[1], lng: c[0], cat: e.categories?.[0]?.id, title: e.title }; }).filter(Boolean),
    zones: zones ?? [],
  };
}
/** The results as CSV (RFC 4180 quoting). */
export function toCsv(rows) {
  const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return ['name,latitude,longitude,level,reasons', ...rows.map((r) => [r.name, r.lat.toFixed(5), r.lng.toFixed(5), LEVELS[r.level], r.reasons.map((x) => x.text).join('; ')].map(q).join(','))].join('\n') + '\n';
}
export const EXAMPLE = `name,lat,lng
Taipei office,25.033,121.565
Tokyo warehouse,35.68,139.77
Manila supplier,14.6,120.98
Istanbul plant,41.01,28.98
Los Angeles port,33.74,-118.27
Santiago office,-33.45,-70.67
Mexico City supplier,19.43,-99.13
Kyiv office,50.45,30.52
Jakarta plant,-6.2,106.82
Reykjavik data centre,64.15,-21.94
Lagos depot,6.45,3.39
Sydney office,-33.87,151.21`;

// ------------------------------------------------------------------ the panel
const KEY = 'gia-sites';
export function installSites(api, show) {
  const T = 'Sites at risk'; const K = 'tool:sites';
  let text = ''; try { text = localStorage.getItem(KEY) ?? ''; } catch { /* private mode */ }
  let rows = null; let busy = false; let note = '';
  const layer = (id) => api.LAYERS.find((l) => l.id === id);
  const safe = (p) => Promise.resolve(p).catch(() => null);
  async function hazards() {
    const s = api.state.data;
    const [quakes, alerts, fires, events, zones] = await Promise.all([
      safe(s.quakes ?? layer('quakes')?.load({ feed: '2.5_week' })),
      safe(s.alerts ?? layer('alerts')?.load({ level: 'Orange;Red' })),
      safe(s.fires ?? layer('fires')?.load({ conf: '1' })),
      safe(s.events ?? layer('events')?.load({})),
      safe(s.conflicts ?? layer('conflicts')?.load({})),
    ]);
    const missing = [!quakes && 'earthquakes', !alerts && 'disaster alerts', !fires && 'fire hot spots', !events && 'storms and volcanoes', !zones && 'conflict zones'].filter(Boolean);
    return { hz: hazardsFrom({ quakes, fires, alerts, events, zones }), missing };
  }
  function pins() {
    if (!rows) return;
    api.setPins(rows.slice(0, 400).map((r) => ({ lat: r.lat, lng: r.lng, cls: `site l${r.level}`, tag: r.level ? `${r.name} · ${LEVELS[r.level]}` : '' })));
  }
  function html() {
    const counts = [3, 2, 1, 0].map((l) => [l, rows ? rows.filter((r) => r.level === l).length : 0]);
    return `<p class="sr-howto">Your own list of places (suppliers, offices, a trip) checked against what the globe is watching now: earthquakes of the last week, fire hot spots, disaster alerts, storms, volcanoes, floods and conflict zones. The list stays in this browser.</p>
      <label class="sr-lab" for="sr-text">Places: a spreadsheet saved as CSV with name, lat and lng columns, GeoJSON, or one “name, lat, lng” per line</label>
      <textarea id="sr-text" class="sr-text" rows="7" spellcheck="false" placeholder="Taipei office, 25.033, 121.565">${esc(text)}</textarea>
      <div class="row"><button class="btn" data-sr="check"${busy ? ' disabled' : ''}>${busy ? 'Checking…' : 'Check my places'}</button><label class="btn ghost sr-file">Open a file<input type="file" accept=".csv,.txt,.json,.geojson,text/csv,application/json" data-sr-file hidden /></label><button class="btn ghost" data-sr="example">Try 12 example places</button>${text ? '<button class="btn ghost" data-sr="clear">Clear</button>' : ''}</div>
      ${note ? `<p class="sr-note" role="status">${esc(note)}</p>` : ''}
      ${rows ? `<div class="sr-sum">${counts.map(([l, n]) => `<span class="sr-chip l${l}"><b>${n}</b> ${LEVELS[l]}</span>`).join('')}</div>
      <ol class="sr-list">${rows.slice(0, 300).map((r) => `<li class="l${r.level}"><button class="sr-row" data-fly="${r.lat.toFixed(4)},${r.lng.toFixed(4)},0.35"><span class="sr-lv">${LEVELS[r.level]}</span><b>${esc(r.name)}</b></button>${r.reasons.length ? `<ul>${r.reasons.slice(0, 3).map((x) => `<li>${esc(x.text)}</li>`).join('')}${r.reasons.length > 3 ? `<li class="sr-more">and ${r.reasons.length - 3} more</li>` : ''}</ul>` : '<small>Nothing the globe is watching is near.</small>'}</li>`).join('')}</ol>
      <p class="row"><button class="btn ghost" data-sr="csv">Save the results (CSV)</button></p>` : ''}
      <p class="small sr-rules">How near counts: an earthquake of the last week within 50 km at magnitude 5, doubling with each magnitude (M6 100 km, M7 200 km); fire hot spots within ${FIRE_KM} km; a GDACS alert within its reach (cyclones 300 km, floods 100 km; doubled for red); a volcano within 50 km, a storm within 300 km; inside or within 100 km of a conflict zone. A guide, not a forecast: see the assumptions (v2.69).</p>`;
  }
  const render = () => show(T, html(), K);
  async function run() {
    const { sites, skipped } = parseSites(text);
    if (!sites.length) { note = 'No places found: each needs a latitude and a longitude.'; rows = null; return render(); }
    busy = true; render();
    try {
      const { hz, missing } = await hazards();
      rows = assessAll(sites, hz);
      note = `${sites.length.toLocaleString()} place${sites.length === 1 ? '' : 's'} checked${skipped ? `, ${skipped} line${skipped === 1 ? '' : 's'} skipped (no position)` : ''}${missing.length ? `. Could not reach: ${missing.join(', ')}` : ''}.`;
      pins();
    } finally { busy = false; }
    render();
  }
  const keep = () => { try { localStorage.setItem(KEY, text); } catch { /* private mode */ } };
  document.addEventListener('input', (e) => { if (e.target.id === 'sr-text') { text = e.target.value; keep(); } });
  document.addEventListener('change', async (e) => {
    const f = e.target.closest?.('[data-sr-file]')?.files?.[0]; if (!f) return;
    if (f.size > 5e6) { note = 'That file is over 5 MB.'; return render(); }
    text = await f.text(); keep(); run();
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sr]'); if (!b) return; const k = b.dataset.sr;
    if (k === 'check') { const ta = document.getElementById('sr-text'); if (ta) text = ta.value; keep(); run(); }
    if (k === 'example') { text = EXAMPLE; keep(); run(); }
    if (k === 'clear') { text = ''; rows = null; note = ''; keep(); api.clearTool(); render(); }
    if (k === 'csv' && rows) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' })); a.download = 'atlas-sites-at-risk.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  });
  return { open: () => { render(); if (rows) pins(); }, run, get rows() { return rows; }, set text(v) { text = v; }, get text() { return text; } };
}
