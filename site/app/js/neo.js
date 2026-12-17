// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.67: the asteroid tracker. Every near-Earth asteroid that passes within 0.05 AU of the
// Earth (about 19.5 times as far as the Moon) from 7 days ago to 60 days ahead, from NASA JPL's Center for Near-Earth
// Object Studies (CNEOS) close-approach API, with each rock's orbit from JPL's Small-Body Database (SBDB) so the space
// view can draw where it is. The live-data bot (tools/fetch-live.mjs) fetches both and writes neo.json; these pure
// functions are shared by the bot and the site. See docs/ASSUMPTIONS.md (v2.67).

export const AU_KM = 149597870.7; export const LD_KM = 384400; const DAY = 864e5;
const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const num = (v) => (v == null || v === '' ? null : Number(v));

/** The close-approach query: within 0.05 AU, from `back` days ago to `ahead` days ahead, with sizes and full names. */
export function cadUrl(now = Date.now(), back = 7, ahead = 60) {
  const d = (ms) => new Date(ms).toISOString().slice(0, 10);
  return `https://ssd-api.jpl.nasa.gov/cad.api?date-min=${d(now - back * DAY)}&date-max=${d(now + ahead * DAY)}&dist-max=0.05&diameter=true&fullname=true`;
}
/** One object's orbit and physical data from the Small-Body Database. */
export const sbdbUrl = (des) => `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${encodeURIComponent(des)}&phys-par=1`;

/** CNEOS's "2026-Dec-20 14:33" (TDB, within a minute of UTC) as milliseconds. */
export function cdMs(cd) {
  const m = /^(\d{4})-([A-Za-z]{3})-(\d{2}) (\d{2}):(\d{2})/.exec(cd ?? ''); if (!m) return null;
  return Date.UTC(+m[1], MON[m[2]], +m[3], +m[4], +m[5]);
}

/** The API's rows as compact rows: [des, name, ms, au, auMin, auMax, vRel km/s, H, diameter km|null, sigma text]. */
export function parseCad(j) {
  const f = j?.fields ?? []; const at = (n) => f.indexOf(n);
  const ix = { des: at('des'), cd: at('cd'), dist: at('dist'), min: at('dist_min'), max: at('dist_max'), v: at('v_rel'), h: at('h'), dia: at('diameter'), sig: at('t_sigma_f'), name: at('fullname') };
  return (j?.data ?? []).map((r) => [r[ix.des], (ix.name >= 0 ? r[ix.name] : r[ix.des])?.trim() ?? r[ix.des], cdMs(r[ix.cd]), num(r[ix.dist]), num(r[ix.min]), num(r[ix.max]), num(r[ix.v]), num(r[ix.h]), ix.dia >= 0 ? num(r[ix.dia]) : null, ix.sig >= 0 ? r[ix.sig] : null]).filter((r) => r[2] != null && r[3] != null);
}

/** SBDB's orbit as the Kepler elements the space view uses: { q, e, i, node, w, tpJd, a, per (days) } plus size data. */
export function parseSbdb(j) {
  const el = Object.fromEntries((j?.orbit?.elements ?? []).map((x) => [x.name, num(x.value)]));
  if (el.e == null || el.q == null || el.i == null || el.om == null || el.w == null || el.tp == null) return null;
  const phys = Object.fromEntries((j?.phys_par ?? []).map((x) => [x.name, num(x.value)]));
  return { q: el.q, e: el.e, i: el.i, node: el.om, w: el.w, tpJd: el.tp, a: el.a ?? el.q / (1 - el.e), per: el.per ?? null, diameter: phys.diameter ?? null, albedo: phys.albedo ?? null, pha: j?.object?.pha ?? null, kind: j?.object?.orbit_class?.name ?? null };
}
export const packEl = (o) => [o.q, o.e, o.i, o.node, o.w, o.tpJd, o.a, o.per, o.diameter, o.albedo, o.pha ? 1 : 0, o.kind];
export const unpackEl = (a) => (a ? { q: a[0], e: a[1], i: a[2], node: a[3], w: a[4], tpJd: a[5], a: a[6], per: a[7], diameter: a[8], albedo: a[9], pha: !!a[10], kind: a[11] } : null);

/**
 * Size from brightness when no one has measured it: D (km) = 1329 / √p × 10^(−H/5), for a dark (albedo 0.05) to a
 * bright (0.25) surface. Returns metres [small, large].
 */
export function sizeFromH(h) {
  if (h == null) return null;
  const d = (p) => (1329 / Math.sqrt(p)) * 10 ** (-h / 5) * 1000;
  return [d(0.25), d(0.05)];
}
const metres = (m) => (m >= 1000 ? `${fmt(m / 1000, m < 10_000 ? 1 : 0)} km` : `${fmt(m < 10 ? m : Math.round(m / 5) * 5)} m`);
/** "about 40–90 m across" (or the measured size). */
export function sizeWords(r, el) {
  const meas = el?.diameter ?? r[8];
  if (meas) return `${metres(meas * 1000)} across (measured)`;
  const s = sizeFromH(r[7]); return s ? `about ${metres(s[0])} to ${metres(s[1])} across (from its brightness)` : 'size unknown';
}
/** Something to picture the size by. */
export function sizeLike(m) {
  if (m == null) return '';
  return m < 12 ? 'a car to a bus' : m < 40 ? 'a house' : m < 120 ? 'a football pitch' : m < 400 ? 'a big stadium' : m < 1500 ? 'a mountain-top village' : 'a small town';
}

/** The snapshot's rows as objects, soonest first, with the orbit if the bot found one. */
export function neoList(snap, now = Date.now()) {
  const els = snap?.el ?? {};
  return (snap?.rows ?? []).map((r) => {
    const el = unpackEl(els[r[0]]); const s = sizeFromH(r[7]); const mid = (el?.diameter ?? r[8]) ? (el?.diameter ?? r[8]) * 1000 : s ? Math.sqrt(s[0] * s[1]) : null;
    return { id: `neo-${r[0].replace(/[^A-Za-z0-9]+/g, '-')}`, des: r[0], name: r[1].replace(/^\((.+)\)$/, '$1'), ms: r[2], au: r[3], auMin: r[4], auMax: r[5], km: r[3] * AU_KM, ld: (r[3] * AU_KM) / LD_KM, v: r[6], h: r[7], sigma: r[9], el, sizeM: mid, row: r, past: r[2] < now };
  }).sort((a, b) => a.ms - b.ms);
}

/** "closer than the Moon", "3.2 times as far as the Moon". */
export function moonWords(ld) {
  if (ld < 1) return `${fmt(ld * 100)}% of the way to the Moon`;
  return ld < 1.05 ? 'about as far as the Moon' : `${fmt(ld, ld < 10 ? 1 : 0)} times as far as the Moon`;
}
/** How a pass compares, for the table: a word and a colour. */
export function passBand(ld) {
  return ld < 1 ? { w: 'inside the Moon’s orbit', c: '#ff7a5a' } : ld < 5 ? { w: 'close', c: '#ffb35a' } : { w: 'routine', c: '#9fc3e6' };
}
const day = (ms) => new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hourCycle: 'h23' }) + ' UTC';
const inWords = (ms, now) => { const d = (ms - now) / DAY; return Math.abs(d) < 1 ? (d >= 0 ? `in ${fmt(Math.max(1, d * 24))} h` : `${fmt(Math.max(1, -d * 24))} h ago`) : d > 0 ? `in ${fmt(d)} days` : `${fmt(-d)} days ago`; };

/** The table rows for the space view's tracker. */
export function neoTable(list, now = Date.now(), { max = 40 } = {}) {
  const up = list.filter((n) => !n.past); const past = list.filter((n) => n.past).slice(-5);
  const row = (n) => { const b = passBand(n.ld); return `<tr${n.past ? ' class="muted"' : ''}><td><button class="linkish" data-space-neo="${esc(n.id)}"><i style="--c:${b.c}"></i>${esc(n.name)}</button></td><td>${esc(day(n.ms))}<br><small>${esc(inWords(n.ms, now))}</small></td><td>${fmt(n.ld, n.ld < 10 ? 1 : 0)} × Moon<br><small>${fmt(n.km / 1000)} thousand km</small></td><td>${n.sizeM ? metres(n.sizeM) : '—'}</td></tr>`; };
  return `<table class="sys-table neo-table"><thead><tr><th>Asteroid</th><th>Closest</th><th>Distance</th><th>Size</th></tr></thead><tbody>${up.slice(0, max).map(row).join('')}${past.length ? `<tr><td colspan="4" class="small muted">The last week</td></tr>${past.map(row).join('')}` : ''}</tbody></table>`;
}

/** One asteroid's card. */
export function neoCard(n, now = Date.now(), { gen } = {}) {
  const b = passBand(n.ld); const like = sizeLike(n.sizeM);
  const facts = [
    [n.past ? 'Passed' : 'Closest', `${day(n.ms)} (${inWords(n.ms, now)})`],
    ['Distance', `${fmt(n.km)} km: ${moonWords(n.ld)}`],
    ['Could be', `${fmt(n.auMin * AU_KM)} to ${fmt(n.auMax * AU_KM)} km (JPL’s 3-sigma range)`],
    ['Speed past the Earth', `${fmt(n.v, 1)} km/s (${fmt(n.v * 3600)} km/h)`],
    ['Size', `${sizeWords(n.row, n.el)}${like ? `, like ${like}` : ''}`],
    ['Brightness (H)', n.h != null ? `${fmt(n.h, 1)}` : '—'],
    ...(n.el ? [['Orbit', `${fmt(n.el.a, 2)} AU across on average, eccentricity ${fmt(n.el.e, 2)}, tilted ${fmt(n.el.i, 1)}°${n.el.per ? `; once round the Sun every ${n.el.per > 700 ? `${fmt(n.el.per / 365.25, 1)} years` : `${fmt(n.el.per)} days`}` : ''}`], ['Kind', `${n.el.kind ?? 'near-Earth asteroid'}${n.el.pha ? ' · listed as potentially hazardous (big enough, and its orbit comes within 0.05 AU of the Earth’s)' : ''}`]] : []),
    ['Timing uncertainty', n.sigma ? `± ${n.sigma}` : '—'],
  ];
  return `<div class="neo-card"><p class="neo-band" style="--c:${b.c}">${esc(b.w)} · ${esc(moonWords(n.ld))}</p>
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p class="small muted">${n.ld < 1 ? 'Passes inside the Moon’s orbit happen several times a month; most are by rocks a few metres to a few tens of metres across. ' : ''}No asteroid on this list is on course to hit the Earth: JPL’s close-approach list is of misses, and Sentry, its impact-watch list, is a separate list.</p>
    <p class="small"><a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(n.des)}" target="_blank" rel="noopener">JPL Small-Body Database: ${esc(n.des)}</a>${gen ? ` · list fetched ${esc(day(Date.parse(gen)))}` : ''}</p></div>`;
}
