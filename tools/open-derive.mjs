// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.95: open data for three layers that had only World Monitor's hand-drawn lists.
// Pure functions (no network), used by tools/fetch-open-data.mjs and checked by tests/opendata295/.
//   Conflict zones  areas where the Uppsala Conflict Data Program (UCDP) recorded deadly organised violence in the
//                   last 12 months: its candidate events (CC BY 4.0) grouped on a 1° grid, drawn as the outline
//                   around each group's events.
//   Watch regions   the provinces with the most deaths in UCDP's last 90 days, with the 90 days before for comparison.
//   AI data centres Epoch AI's list of AI data centers (CC BY 4.0), placed by looking each address up in
//                   OpenStreetMap's Nominatim.

/** Parses CSV text (RFC 4180: quoted fields may hold commas, quotes and line breaks) into objects keyed by header. */
export function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  const s = String(text ?? '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim() !== ''));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

// ------------------------------------------------------------------ UCDP candidate events
const VIOLENCE = { 1: 'state', 2: 'groups', 3: 'civilians' };
/** UCDP's unnamed actors ("XXX475") and how a side reads in the atlas. */
export const sideName = (s) => (/^XXX\d+$/i.test(String(s ?? '').trim()) ? 'Unidentified armed group' : String(s ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim());
/** The actors on one side (UCDP lists several with commas: "Government of Israel, Government of United States of America"). */
export const sidesOf = (s) => String(s ?? '').split(/,\s+/).map(sideName).filter(Boolean);
/** A province without its kind ("Taiz governorate" → "Taiz"), for names; the full form stays in `location`. */
export const bareAdm = (s) => String(s ?? '').replace(/\s+(province|state|region|governorate|oblast|district|department|county|prefecture|division|territory|municipality)$/i, '').trim();
/** A conflict's name with unnamed actors written out ("XXX475 - Civilians" → "Unidentified armed group - Civilians"). */
export const conflictName = (s) => String(s ?? '').replace(/XXX\d+/g, 'Unidentified armed group').trim();
/** One event from a UCDP candidate row, or null without a usable place. where_prec 1-4 is at most a province; 5-7 is
 *  a country or a sea and is left out of the map (it still counts in nothing here, so totals are for placed events). */
export function ucdpEvent(r) {
  const lat = Number(r.latitude); const lon = Number(r.longitude); const prec = Number(r.where_prec);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !(prec >= 1 && prec <= 4)) return null;
  const date = String(r.date_start ?? '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return { id: String(r.id), lat, lon, prec, date, deaths: Math.max(0, Math.round(Number(r.best) || 0)), kind: VIOLENCE[r.type_of_violence] ?? 'state',
    conflict: conflictName(r.conflict_name), sides: [...sidesOf(r.side_a), ...sidesOf(r.side_b)], country: String(r.country ?? '').replace(/\s*\(.*\)$/, '').trim(), adm1: String(r.adm_1 ?? '').trim() };
}
/** Events from several candidate files, each event once (a later file wins: UCDP revises events between releases). */
export function mergeEvents(files) {
  const by = new Map(); for (const rows of files) for (const r of rows) { const e = ucdpEvent(r); if (e) by.set(e.id, e); }
  return [...by.values()];
}
const dayMs = 86_400_000;
const latest = (ev) => ev.reduce((m, e) => (e.date > m ? e.date : m), '');
const earliest = (ev) => ev.reduce((m, e) => (!m || e.date < m ? e.date : m), '');
const since = (ev, days, end = latest(ev)) => {
  const want = new Date(Date.parse(end) - (days - 1) * dayMs).toISOString().slice(0, 10); const first = earliest(ev);
  const from = first > want ? first : want; return { from, to: end, ev: ev.filter((e) => e.date >= want && e.date <= end) };
};
const slug = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const r3 = (x) => Math.round(x * 1000) / 1000;
const top = (pairs, n) => [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
const tally = (ev, key) => { const m = new Map(); for (const e of ev) for (const k of [].concat(key(e))) if (k) m.set(k, (m.get(k) ?? 0) + Math.max(1, e.deaths)); return m; };
/** Death-weighted middle of a group of events, as [lon, lat]. */
export function middle(ev) {
  let w = 0; let x = 0; let y = 0; for (const e of ev) { const k = Math.max(1, e.deaths); w += k; x += e.lon * k; y += e.lat * k; }
  return w ? [r3(x / w), r3(y / w)] : null;
}
/** Convex hull ([lon, lat] points), anticlockwise, closed. Fewer than 3 distinct points give a small square around them. */
export function hull(points, pad = 0.15) {
  const pts = [...new Map(points.map((p) => [`${p[0]},${p[1]}`, p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = []; for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  const upper = []; for (const p of [...pts].reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  let ring = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  const cx = pts.reduce((s, p) => s + p[0], 0) / (pts.length || 1); const cy = pts.reduce((s, p) => s + p[1], 0) / (pts.length || 1);
  if (ring.length < 3) ring = [[cx - pad, cy - pad], [cx + pad, cy - pad], [cx + pad, cy + pad], [cx - pad, cy + pad]];
  else ring = ring.map(([x, y]) => { const dx = x - cx; const dy = y - cy; const d = Math.hypot(dx, dy) || 1; return [x + (dx / d) * pad, y + (dy / d) * pad]; });
  ring = ring.map(([x, y]) => [r3(Math.max(-180, Math.min(180, x))), r3(Math.max(-90, Math.min(90, y)))]);
  return [...ring, ring[0]];
}
const share = (ev, kind) => { const all = ev.reduce((s, e) => s + e.deaths, 0) || 1; return Math.round((ev.filter((e) => e.kind === kind).reduce((s, e) => s + e.deaths, 0) / all) * 100); };
const fmt = (n) => Math.round(n).toLocaleString('en');
const placeName = (ev, country) => {
  const p = top(tally(ev.filter((e) => e.adm1), (e) => bareAdm(e.adm1)), 2);
  return p.length ? `${country}: ${p.join(' and ')}` : country;
};
export const INTENSITY = [[1000, 'high'], [250, 'medium'], [0, 'low']];
const intensity = (deaths) => INTENSITY.find(([n]) => deaths >= n)[1];

/** Conflict zones: events of the last `days` days on a `cell`° grid; touching cells in one country form a zone; zones
 *  with at least `minDeaths` deaths, the deadliest `max` of them, each drawn as the padded outline of the events in the
 *  squares that hold 90 % of its deaths. */
export function conflictZones(events, { days = 365, cell = 1, minDeaths = 100, max = 40, core = 0.9 } = {}) {
  const { from, to, ev } = since(events, days);
  const cells = new Map(); const key = (c, i, j) => `${c}|${i}|${j}`;
  for (const e of ev) { const k = key(e.country, Math.floor(e.lat / cell), Math.floor(e.lon / cell)); (cells.get(k) ?? cells.set(k, []).get(k)).push(e); }
  const seen = new Set(); const zones = [];
  for (const start of cells.keys()) {
    if (seen.has(start)) continue; seen.add(start);
    const group = []; const stack = [start]; const parts = [];
    while (stack.length) {
      const k = stack.pop(); group.push(...cells.get(k)); parts.push(cells.get(k)); const [c, i, j] = k.split('|'); const I = Number(i); const J = Number(j);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const n = key(c, I + di, J + dj); if (cells.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); } }
    }
    const deaths = group.reduce((s, e) => s + e.deaths, 0); if (deaths < minDeaths) continue;
    const country = group[0].country; const name = placeName(group, country);
    const parties = top(tally(group, (e) => e.sides.filter((s) => s !== 'Civilians')), 4);
    const conflicts = top(tally(group, (e) => e.conflict), 3);
    // the outline: around the squares that hold the first `core` share of the deaths, deadliest first, so a few
    // far-off strikes (a city hit once) do not stretch it across a whole country; the totals still count every event
    const byDeaths = parts.map((c) => [c, c.reduce((t, e) => t + e.deaths, 0)]).sort((x, y) => y[1] - x[1]);
    const inner = []; let acc = 0; for (const [c, d] of byDeaths) { if (inner.length && acc >= deaths * core) break; inner.push(...c); acc += d; }
    zones.push({ id: `ucdp-${slug(name)}`, name, coords: hull(inner.map((e) => [e.lon, e.lat])), center: middle(group), intensity: intensity(deaths), parties,
      deaths, events: group.length, from, to, src: 'ucdp',
      description: `${fmt(group.length)} events with ${fmt(deaths)} deaths (UCDP best estimate) from ${from} to ${to}: ${share(group, 'state')} % in fighting that involves a state, ${share(group, 'groups')} % between armed groups and ${share(group, 'civilians')} % in attacks on civilians. Main conflicts: ${conflicts.join('; ')}.` });
  }
  const seenId = new Map(); const out = zones.sort((a, b) => b.deaths - a.deaths).slice(0, max);
  for (const z of out) { const n = (seenId.get(z.id) ?? 0) + 1; seenId.set(z.id, n); if (n > 1) z.id += `-${n}`; }
  return out;
}

/** Watch regions: the provinces (UCDP's adm_1, or the country when none is given) with the most deaths in the last
 *  `days` days, at least `minDeaths`, compared with the `days` before. Each sits at its events' death-weighted middle. */
export function watchRegions(events, { days = 90, minDeaths = 25, max = 30, rise = 1.25 } = {}) {
  const { from, to, ev } = since(events, days);
  const prevEnd = new Date(Date.parse(from) - dayMs).toISOString().slice(0, 10);
  const prev = since(events, days, prevEnd).ev;
  const keyOf = (e) => `${e.country}|${e.adm1 || e.country}`;
  const now = new Map(); for (const e of ev) (now.get(keyOf(e)) ?? now.set(keyOf(e), []).get(keyOf(e))).push(e);
  const before = new Map(); for (const e of prev) before.set(keyOf(e), (before.get(keyOf(e)) ?? 0) + e.deaths);
  const rows = [];
  for (const [k, group] of now) {
    const deaths = group.reduce((s, e) => s + e.deaths, 0); if (deaths < minDeaths) continue;
    const [country, place] = k.split('|'); const was = before.get(k) ?? 0;
    const trend = was === 0 ? 'new' : deaths >= was * rise ? 'rising' : deaths <= was / rise ? 'falling' : 'steady';
    const [lon, lat] = middle(group); const conflicts = top(tally(group, (e) => e.conflict), 2);
    const name = place === country ? country : bareAdm(place);
    rows.push({ id: `ucdp-w-${slug(`${country}-${place}`)}`, name, lat, lon, subtext: `${fmt(deaths)} deaths in ${days} days, ${trend}`, location: place === country ? country : `${place}, ${country}`,
      deaths, before: was, trend, from, to, src: 'ucdp',
      description: `${fmt(group.length)} events with ${fmt(deaths)} deaths (UCDP best estimate) from ${from} to ${to}, against ${fmt(was)} in the ${days} days before. Mostly: ${conflicts.join('; ')}.` });
  }
  return rows.sort((a, b) => b.deaths - a.deaths).slice(0, max);
}

// ------------------------------------------------------------------ Epoch AI data centres
const untag = (s) => String(s ?? '').replace(/\s*#\w+/g, '').split(',').map((x) => x.trim()).filter(Boolean);
const num = (s) => { const n = Number(String(s ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
/** One data centre from a row of Epoch AI's data_centers.csv, without a position yet. */
export function epochRow(r) {
  const name = String(r.Name ?? '').trim(); if (!name) return null;
  const h100e = num(r['Current H100 equivalents']); const mw = num(r['Current power (MW)']); const cost = num(r['Current total capital cost (2025 USD billions)']);
  const chips = untag(r['Current chip types']).join(', ') || untag(r['All chip types']).join(', ');
  return { id: `epoch-${slug(name)}`, name, owner: untag(r.Owner).join(', ') || null, users: untag(r.Users).join(', ') || null, country: String(r.Country ?? '').trim() || null,
    address: String(r.Address ?? '').replace(/\s+/g, ' ').trim() || null, status: h100e > 0 || mw > 0 ? 'existing' : 'planned',
    chipType: chips || null, chipCount: null, h100e: h100e > 0 ? Math.round(h100e) : null, powerMW: mw > 0 ? Math.round(mw) : null, costBn: cost > 0 ? Math.round(cost * 10) / 10 : null, src: 'epoch' };
}
const isPlusCode = (s) => /^[23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{0,3}$/i.test(s);
/** The searches to try for an address, most exact first: the whole address (with its country), then without its first
 *  part each time, stopping before only the country or a postcode is left ("China, 010111" finds a postcode anywhere). A short Plus Code ("HP79+MP") is dropped, since
 *  Nominatim cannot read one. Each answer is cached by its search, so each runs once. */
export function geocodeQueries(address, country) {
  if (!address) return [];
  let parts = address.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length && isPlusCode(parts[0].split(/\s+/)[0])) { parts[0] = parts[0].split(/\s+/).slice(1).join(' '); parts = parts.filter(Boolean); }
  const hasCountry = country && parts.some((p) => p.toLowerCase().includes(country.toLowerCase()) || (country === 'United States' && /^(USA|US)$/i.test(p)));
  const tail = hasCountry ? [] : country ? [country] : [];
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const rest = parts.slice(i); const left = rest.filter((p) => !(country && p.toLowerCase() === country.toLowerCase()) && !/^(USA|US)$/i.test(p) && !/^[\d\s-]+$/.test(p));
    if (!left.length) break;
    out.push({ q: [...rest, ...tail].join(', '), exact: i === 0 });
  }
  return out;
}
