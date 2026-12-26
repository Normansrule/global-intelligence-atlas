// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.87: how full car parks are, read as a sign of how busy shops and town centres are.
// The arithmetic shared by the Car parks layer (parking.js), the live-data job (tools/fetch-live.mjs) and the tests.
//
// Three kinds of number are kept apart everywhere:
//   measured   a car park that counts its own cars (barrier or sensor counts published by its city or operator)
//   estimated  a car park with no count, given the capacity-weighted fill of at least three measured car parks of the
//              same kind within 15 km, and labelled as such (never shown as a measurement)
//   unknown    everything else: the car park is drawn, with no fill at all
// "Usual" is the same car park at the same hour of the same weekday over the past weeks, learned by the live-data job
// every 20 minutes (parking-usual.json); until a slot has enough readings the card says it is still learning.

export const MAX_AGE_MIN = 90; // older than this the count is shown as stale, not live
export const DROP_AGE_DAYS = 7; // older than this the car park is left out (a feed that stopped)
export const USUAL_MIN = 6; // readings a weekday-hour slot needs before "usual" is shown (about two weeks)
export const USUAL_CAP = 12; // a slot's mean then moves like an average of the last ~12 readings (about four weeks)
export const DAYS_KEPT = 28;

export const PARKENDD_CITIES = ['Dresden', 'Freiburg', 'Kaiserslautern', 'Nuernberg', 'Zuerich', 'Basel', 'Hamburg', 'Heidelberg', 'Ingolstadt', 'Wiesbaden', 'Ulm', 'Aarhus'];
export const PARKENDD = (city) => `https://api.parkendd.de/${encodeURIComponent(city)}`;
export const HK_INFO = 'https://api.data.gov.hk/v1/carpark-info-vacancy?data=info&vehicleTypes=privateCar&lang=en_US';
export const HK_VACANCY = 'https://api.data.gov.hk/v1/carpark-info-vacancy?data=vacancy&vehicleTypes=privateCar&lang=en_US';
export const GENT = 'https://data.stad.gent/api/explore/v2.1/catalog/datasets/bezetting-parkeergarages-real-time/records?limit=100';
export const STRASBOURG = 'https://data.strasbourg.eu/api/explore/v2.1/catalog/datasets/occupation-parkings-temps-reel/records?limit=100';
export const MOBIDATA = (lat, lng, m) => `https://api.mobidata-bw.de/park-api/api/public/v3/parking-sites?purpose=CAR&lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&radius=${Math.round(m)}&limit=1000`;
// MobiData BW covers Baden-Württemberg; the live-data job asks round these towns (radius 15 km).
export const MOBIDATA_TOWNS = [['Stuttgart', 48.7758, 9.1829], ['Karlsruhe', 49.0069, 8.4037], ['Mannheim', 49.4875, 8.466], ['Freiburg', 47.999, 7.8421], ['Heidelberg', 49.3988, 8.6724], ['Ulm', 48.4011, 9.9876], ['Heilbronn', 49.1427, 9.2109], ['Pforzheim', 48.8922, 8.6946], ['Reutlingen', 48.4914, 9.2043], ['Esslingen', 48.7406, 9.3108], ['Konstanz', 47.6603, 9.1758], ['Tübingen', 48.5216, 9.0576], ['Ludwigsburg', 48.8975, 9.1916], ['Baden-Baden', 48.7606, 8.2398]];
export const BW_BOX = [47.5, 7.5, 49.8, 10.5]; // south, west, north, east

export const KINDS = {
  shopping: { label: 'Shops', long: 'Shopping', color: '#ff7a59', glyph: 'cart' },
  city: { label: 'Town centre', long: 'Town centre', color: '#5ab0ff', glyph: 'pin' },
  station: { label: 'Station, park and ride', long: 'Station or park and ride', color: '#7bd88f', glyph: 'train' },
  hospital: { label: 'Hospital', long: 'Hospital', color: '#ff6b8a', glyph: 'plus' },
  venue: { label: 'Venue, fair, sport', long: 'Venue (fair, sport, culture)', color: '#c79bff', glyph: 'star' },
  work: { label: 'Offices, business park', long: 'Offices or business park', color: '#f4c95d', glyph: 'briefcase' },
};
/** @type {[string, RegExp][]} */
const RX = [
  ['hospital', /klinik|hospital|krankenhaus|ziekenhuis|clinique|h[oô]pital|spital/i],
  ['station', /bahnhof|\bhbf\b|\bgare\b|station|p\s*\+\s*r\b|p\s*&\s*r\b|park\s*(?:&|and|\+)\s*ride|relais|b-park|\bmtr\b|airport|flughafen|a[ée]roport/i],
  ['venue', /messe|stadion|stadium|arena|theat|\boper|op[ée]ra|konzert|kongress|congress|z[ée]nith|museum|\bzoo\b|expo|exposition|xiqu|cultural|coliseum|coubertin|sports? (?:centre|center|ground)|swimming|therme/i],
  ['work', /business|office|technolog|science park|industrial|gewerbe|entreprise|campus|hochschule|universit|cyberport/i],
  ['shopping', /galeria|kaufhof|karstadt|kaufhaus|einkauf|shopping|\bmall\b|arcaden|passage|globus|w[oö]hrl|dodenhof|alsterhaus|ikea|outlet|retail|winkelcentrum|centre commercial|center commercial|commercial|carrefour|auchan|leclerc|rivetoile|kaufland|marktkauf|famila|baumarkt|hornbach|bauhaus|\bobi\b|\bcoop\b|\bmigros\b|jelmoli|\bplaza\b|\bsquare\b|\barcade\b|the loop|festival walk|megabox|harbour city|telford|\bk11\b|mikiki|\belements\b|apm\b|times square|citygate|shopping cent|market ?place|markthalle|galerie\b|\bsupermarket/i],
];
/** The kind of car park, a judgement from its name and type (see docs/ASSUMPTIONS.md v2.87). */
export function kindOf(name = '', type = '') {
  const s = `${name} ${type}`;
  for (const [k, rx] of RX) if (rx.test(s)) return k;
  if (/park\s*and\s*ride|park_and_ride|p\+r/i.test(type)) return 'station';
  return 'city';
}

const num = (x) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
/** Fill from total and free places, 0 (empty) to 1 (full); free above total (it happens) counts as empty. */
export function fillOf(total, free) {
  const t = num(total); const f = num(free);
  if (!t || t <= 0 || f == null) return null;
  return Math.max(0, Math.min(1, 1 - Math.min(Math.max(f, 0), t) / t));
}
const at = (s) => { const t = typeof s === 'number' ? s : Date.parse(s); return Number.isFinite(t) && t > 946684800000 ? t : null; }; // 1970 placeholders → no time
/** A row everyone understands: { id, src, name, city, lat, lng, kind, total, free, fill, at, state, url } */
function row(o) {
  const lat = num(o.lat); const lng = num(o.lng);
  if (lat == null || lng == null || (Math.abs(lat) < 0.01 && Math.abs(lng) < 0.01)) return null;
  const total = num(o.total); const free = num(o.free);
  return { id: o.id, src: o.src, name: String(o.name ?? '').trim() || 'Car park', city: o.city ?? '', lat, lng, kind: o.kind ?? kindOf(o.name, o.type), type: o.type ?? '', total: total && total > 0 ? Math.round(total) : null, free: free == null ? null : Math.max(0, Math.round(free)), fill: o.state === 'closed' ? null : fillOf(total, free), at: o.at ?? null, state: o.state ?? 'open', flag: o.flag ?? null, url: o.url ?? '' };
}

// ---------------------------------------------------------------- one reader per source
const CITY_NAMES = { Nuernberg: 'Nuremberg', Zuerich: 'Zurich' };
export function fromParkenDD(j, city) {
  const t = at(j?.last_updated ? `${j.last_updated}Z` : null);
  return (j?.lots ?? []).map((l) => row({
    id: `pdd:${l.id}`, src: 'parkendd', name: l.name, city: CITY_NAMES[city] ?? city, lat: l.coords?.lat, lng: l.coords?.lng, type: l.lot_type ?? '', total: l.total, free: l.state === 'nodata' ? null : l.free, at: t,
    state: l.state === 'closed' ? 'closed' : l.state === 'nodata' || l.state === 'unknown' ? 'nodata' : 'open',
  })).filter(Boolean);
}
/** Hong Kong: the Transport Department's one-stop list. vacancy_type A = a count, B = only "full or not", C = closed. */
export function fromHongKong(info, vac) {
  const v = new Map((vac?.results ?? []).map((r) => [String(r.park_Id), r.privateCar?.[0]]));
  return (info?.results ?? []).map((c) => {
    const s = v.get(String(c.park_Id)); const total = c.privateCar?.space || null; if (!s) return null;
    const t = at(s.lastupdate ? `${s.lastupdate.replace(' ', 'T')}+08:00` : null);
    const type = s.vacancy_type; const closed = type === 'C' || (c.opening_status && c.opening_status !== 'OPEN');
    return row({ id: `hk:${c.park_Id}`, src: 'hk', name: c.name, city: c.district ? `${c.district.replace(/ District$/, '')}, Hong Kong` : 'Hong Kong', lat: c.latitude, lng: c.longitude, type: c.carpark_Type ?? '', total, free: type === 'A' ? s.vacancy : null, at: t, state: closed ? 'closed' : type === 'B' ? 'flag' : 'open', flag: type === 'B' ? (s.vacancy > 0 ? 'space' : 'full') : null, url: c.website ?? '' });
  }).filter(Boolean);
}
export function fromGent(j) {
  return (j?.results ?? []).map((r) => row({ id: `gent:${String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, src: 'gent', name: r.name, city: 'Ghent', lat: r.location?.lat, lng: r.location?.lon, type: `${r.type ?? ''} ${r.categorie ?? ''}`, total: r.totalcapacity, free: r.availablecapacity, at: at(r.lastupdate), state: r.temporaryclosed || r.isopennow === 0 ? 'closed' : 'open', url: r.urllinkaddress ?? '' })).filter(Boolean);
}
export function fromStrasbourg(j) {
  return (j?.results ?? []).map((r) => row({ id: `sxb:${r.ident ?? r.idsurfs}`, src: 'strasbourg', name: String(r.nom_parking ?? '').replace(/^Parking\s+/i, ''), city: 'Strasbourg', lat: r.position?.lat, lng: r.position?.lon, type: r.parking_relais === 'oui' ? 'park_and_ride' : '', total: r.total, free: r.libre, at: at(r.ts), state: /ferm/i.test(r.etat_descriptif ?? '') || r.etat === 0 ? 'closed' : 'open' })).filter(Boolean);
}
const TOWN = (addr) => { const m = /\b\d{5}\s+([^,]+)$/.exec(String(addr ?? '').trim()); return m ? m[1].trim() : ''; };
/** A site with no address: the nearest of MobiData's main towns within 25 km, else the state. */
const nearTown = (lat, lng) => { let best = null; let bd = 25; for (const [t, a, b] of MOBIDATA_TOWNS) { const d = dist(lat, lng, a, b); if (d < bd) { bd = d; best = t; } } return best ?? 'Baden-Württemberg'; };
export function fromMobiData(j) {
  return (j?.items ?? []).filter((s) => s.realtime_free_capacity != null || s.realtime_opening_status === 'CLOSED').map((s) => row({
    id: `mbw:${s.id}`, src: 'mobidata', name: s.name, city: TOWN(s.address) || nearTown(s.lat, s.lon), lat: s.lat, lng: s.lon, type: `${s.type ?? ''} ${s.park_and_ride_type ?? ''}`,
    total: s.realtime_capacity ?? s.capacity, free: s.realtime_free_capacity, at: at(s.realtime_data_updated_at), state: s.realtime_opening_status === 'CLOSED' ? 'closed' : 'open', url: s.public_url ?? '',
  })).filter(Boolean);
}

// ---------------------------------------------------------------- freshness, merging
export const ageMin = (r, now = Date.now()) => (r.at ? (now - r.at) / 60_000 : Infinity);
/** live | free (free places counted, capacity unknown) | stale | closed | nodata | flag (only says full or not). */
export function liveness(r, now = Date.now()) {
  if (r.state === 'closed') return 'closed';
  if (r.state === 'nodata') return 'nodata';
  if (ageMin(r, now) > MAX_AGE_MIN) return 'stale';
  if (r.state === 'flag') return 'flag';
  if (r.fill == null) return r.free != null ? 'free' : 'nodata'; // a count of free places, capacity not published
  return 'live';
}
/** Drops feeds that stopped and the same car park reported twice (a city and a regional feed): the fresher wins. */
export function mergeRows(rows, now = Date.now()) {
  const keep = rows.filter((r) => r.at == null || ageMin(r, now) < DROP_AGE_DAYS * 1440);
  const out = []; const cell = new Map(); const key = (lat, lng) => `${Math.round(lat * 500)},${Math.round(lng * 300)}`;
  keep.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  for (const r of keep) {
    let dup = false;
    const [a, b] = key(r.lat, r.lng).split(',').map(Number);
    for (let i = -1; i <= 1 && !dup; i++) for (let j = -1; j <= 1 && !dup; j++) for (const o of cell.get(`${a + i},${b + j}`) ?? []) {
      if (o.src === r.src) continue;
      const d = dist(o.lat, o.lng, r.lat, r.lng);
      if (d < 0.08 && (!o.total || !r.total || Math.abs(o.total - r.total) <= Math.max(15, 0.15 * Math.max(o.total, r.total)))) { dup = true; break; }
    }
    if (dup) continue;
    out.push(r); const k = key(r.lat, r.lng); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(r);
  }
  return out;
}
/** km between two points (haversine). */
export function dist(lat1, lng1, lat2, lng2) {
  const R = 6371; const toR = Math.PI / 180; const dLat = (lat2 - lat1) * toR; const dLng = (lng2 - lng1) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---------------------------------------------------------------- the usual level (learned by the live-data job)
/** Hour of the week in UTC, 0 = Monday 00:00 to 167 = Sunday 23:00. Same car park, same slot: so time zones cancel out. */
export const slotOf = (t) => { const d = new Date(t); return ((d.getUTCDay() + 6) % 7) * 24 + d.getUTCHours(); };
const dayOf = (t) => Math.floor(t / 86400_000);
const slotN = (L, s) => { const c = L?.n?.[s]; return c === 'X' ? USUAL_CAP : parseInt(c ?? '0', 36) || 0; }; // one character a slot: 0-b, X = full (12)
/** Adds the readings of one round to the learned file (mutates and returns it). Readings older than MAX_AGE_MIN are skipped. */
export function learn(usual, rows, now = Date.now()) {
  const u = usual && usual.lots ? usual : { since: new Date(now).toISOString(), slots: 168, lots: {} };
  u.generatedAt = new Date(now).toISOString();
  const today = dayOf(now);
  for (const r of rows) {
    if (liveness(r, now) !== 'live') continue;
    const L = (u.lots[r.id] ??= { m: Array(168).fill(-1), n: '0'.repeat(168), d0: today, d: [], t: [0, 0], k: r.kind, c: r.city, cap: r.total });
    L.k = r.kind; L.c = r.city; L.cap = r.total ?? L.cap;
    const s = slotOf(r.at ?? now); const n = slotN(L, s); const v = r.fill * 100;
    const nn = Math.min(USUAL_CAP, n + 1); L.m[s] = L.m[s] < 0 ? Math.round(v) : Math.round(L.m[s] + (v - L.m[s]) / nn);
    L.n = L.n.slice(0, s) + (nn >= USUAL_CAP ? 'X' : nn.toString(36)) + L.n.slice(s + 1);
    // daily means: t = [sum, count] for the day in progress; d = finished days (oldest first), d0 = the day after the last one
    if (today !== L.d0) { const gap = Math.min(DAYS_KEPT, today - L.d0); if (L.t[1]) L.d.push(Math.round(L.t[0] / L.t[1])); else if (L.d0 < today) L.d.push(-1); for (let i = 1; i < gap; i++) L.d.push(-1); L.d = L.d.slice(-DAYS_KEPT); L.d0 = today; L.t = [0, 0]; }
    L.t[0] += v; L.t[1] += 1;
  }
  for (const [id, L] of Object.entries(u.lots)) if (today - L.d0 > DAYS_KEPT) delete u.lots[id]; // a car park not seen for four weeks
  return u;
}
/** The usual fill (0–1) for this car park at this hour of the week, or null while it is still learning. */
export function usualAt(usual, id, t = Date.now()) {
  const L = usual?.lots?.[id]; if (!L) return null; const s = slotOf(t);
  return slotN(L, s) >= USUAL_MIN && L.m[s] >= 0 ? L.m[s] / 100 : null;
}
/** The usual week as 168 values (null where still learning): for the card's chart. */
export function usualWeek(usual, id) { const L = usual?.lots?.[id]; if (!L) return null; return L.m.map((m, s) => (m >= 0 && slotN(L, s) >= USUAL_MIN ? m / 100 : null)); }
/** Last 7 days against the 7 before (mean daily fill, percentage points), when each week has at least 5 days. */
export function weekTrend(usual, id) {
  const d = usual?.lots?.[id]?.d ?? []; if (d.length < 10) return null;
  const last = d.slice(-7).filter((x) => x >= 0); const prev = d.slice(-14, -7).filter((x) => x >= 0);
  if (last.length < 5 || prev.length < 5) return null;
  const a = last.reduce((s, x) => s + x, 0) / last.length; const b = prev.reduce((s, x) => s + x, 0) / prev.length;
  return { now: a / 100, before: b / 100, pts: a - b, rel: b > 0 ? (a - b) / b : null };
}
/** "much busier than usual" etc. from the difference in percentage points. */
export function compareWords(fill, usual) {
  if (fill == null || usual == null) return null;
  const pts = Math.round((fill - usual) * 100); const a = Math.abs(pts);
  const word = a < 8 ? 'about as busy as usual' : a < 20 ? (pts > 0 ? 'busier than usual' : 'quieter than usual') : pts > 0 ? 'much busier than usual' : 'much quieter than usual';
  return { pts, word, tone: a < 8 ? 'same' : pts > 0 ? 'up' : 'down' };
}

// ---------------------------------------------------------------- estimates, areas, signals
/** A car park with no count: the capacity-weighted fill of measured car parks of the same kind within km, if at least 3. */
export function estimateFor(lat, lng, kind, rows, { km = 15, min = 3, now = Date.now() } = {}) {
  let w = 0; let s = 0; let n = 0; let far = 0;
  for (const r of rows) {
    if (r.kind !== kind || liveness(r, now) !== 'live') continue;
    const d = dist(lat, lng, r.lat, r.lng); if (d > km) continue;
    const cap = r.total ?? 100; w += cap; s += cap * r.fill; n += 1; far = Math.max(far, d);
  }
  return n >= min ? { fill: s / w, n, km: far } : null;
}
/** Areas (a city or district) with their car parks: fill now, usual now, change on last week, per kind. */
export function areas(rows, usual, now = Date.now()) {
  const by = new Map();
  for (const r of rows) {
    const k = `${r.city}`; if (!by.has(k)) by.set(k, { city: r.city, rows: [], lat: 0, lng: 0 });
    by.get(k).rows.push(r);
  }
  const out = [];
  for (const a of by.values()) {
    a.lat = a.rows.reduce((s, r) => s + r.lat, 0) / a.rows.length; a.lng = a.rows.reduce((s, r) => s + r.lng, 0) / a.rows.length;
    const live = a.rows.filter((r) => liveness(r, now) === 'live');
    a.live = live.length; a.places = live.reduce((s, r) => s + (r.total ?? 0), 0);
    a.kinds = {};
    for (const kind of Object.keys(KINDS)) {
      const L = live.filter((r) => r.kind === kind); if (!L.length) continue;
      const W = L.reduce((s, r) => s + (r.total ?? 100), 0);
      const fill = L.reduce((s, r) => s + (r.total ?? 100) * r.fill, 0) / W;
      const U = L.map((r) => [r, usualAt(usual, r.id, now)]).filter(([, u]) => u != null);
      const UW = U.reduce((s, [r]) => s + (r.total ?? 100), 0);
      const usualFill = U.length >= Math.max(2, Math.ceil(L.length / 2)) ? U.reduce((s, [r, u]) => s + (r.total ?? 100) * u, 0) / UW : null;
      const usualNow = U.length >= Math.max(2, Math.ceil(L.length / 2)) ? U.reduce((s, [r]) => s + (r.total ?? 100) * r.fill, 0) / UW : null;
      const T = L.map((r) => [r, weekTrend(usual, r.id)]).filter(([, t]) => t);
      const TW = T.reduce((s, [r]) => s + (r.total ?? 100), 0);
      const trend = T.length >= 2 ? { pts: T.reduce((s, [r, t]) => s + (r.total ?? 100) * t.pts, 0) / TW, n: T.length } : null;
      a.kinds[kind] = { n: L.length, places: L.reduce((s, r) => s + (r.total ?? 0), 0), fill, usual: usualFill, vs: usualFill != null ? compareWords(usualNow, usualFill) : null, trend };
    }
    a.all = live.length ? live.reduce((s, r) => s + (r.total ?? 100) * r.fill, 0) / live.reduce((s, r) => s + (r.total ?? 100), 0) : null;
    a.stale = a.rows.filter((r) => liveness(r, now) === 'stale').length;
    a.newest = Math.max(0, ...a.rows.map((r) => r.at ?? 0)) || null;
    out.push(a);
  }
  return out.sort((x, y) => y.places - x.places);
}
/**
 * Notable readings, for the Outlook (Business) and the panel: { id, place, lat, lng, label, title, evidence[], kind, score }.
 * Only measured numbers; a hint needs an area with at least 3 live shopping car parks, or one named shop car park far
 * off its usual level. Signals of footfall, never of a company's results.
 */
export function hints(rows, usual, now = Date.now(), max = 12) {
  const out = [];
  for (const a of areas(rows, usual, now)) {
    const s = a.kinds.shopping; if (!s || s.n < 3) continue;
    if (s.vs && s.vs.tone !== 'same') out.push({ id: `parking:now:${a.city}`, place: a.city, lat: a.lat, lng: a.lng, kind: 'measured', label: s.vs.word, score: Math.abs(s.vs.pts), title: `Shopping car parks in ${a.city}: ${s.vs.word}`, evidence: [`${s.n} shopping car parks counted live, ${Math.round(s.fill * 100)} % full`, `usual for this hour and weekday ${Math.round(s.usual * 100)} %`, `${s.places.toLocaleString('en-GB')} places`] });
    if (s.trend && Math.abs(s.trend.pts) >= 5) out.push({ id: `parking:week:${a.city}`, place: a.city, lat: a.lat, lng: a.lng, kind: 'measured', label: s.trend.pts > 0 ? 'fuller this week' : 'emptier this week', score: Math.abs(s.trend.pts) * 1.5, title: `Shopping car parks in ${a.city}: ${s.trend.pts > 0 ? 'fuller' : 'emptier'} this week than last`, evidence: [`average daily fill ${s.trend.pts > 0 ? 'up' : 'down'} ${Math.abs(s.trend.pts).toFixed(0)} points over 7 days`, `${s.trend.n} car parks with two full weeks of counts`] });
  }
  for (const r of rows) {
    if (r.kind !== 'shopping' || liveness(r, now) !== 'live') continue;
    const u = usualAt(usual, r.id, now); const c = compareWords(r.fill, u); if (!c || Math.abs(c.pts) < 25) continue;
    out.push({ id: `parking:lot:${r.id}`, place: r.city, lat: r.lat, lng: r.lng, kind: 'measured', label: c.word, score: Math.abs(c.pts) * 0.8, title: `${r.name} (${r.city}): ${c.word}`, evidence: [`${Math.round(r.fill * 100)} % full now (${r.free} of ${r.total} free)`, `usual for this hour and weekday ${Math.round(u * 100)} %`] });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, max);
}

/** Readings as compact rows for the live-data file. */
export const ROW_FIELDS = ['id', 'src', 'name', 'city', 'lat', 'lng', 'kind', 'total', 'free', 'at', 'state', 'flag', 'url'];
export const pack = (rows) => rows.map((r) => [r.id, r.src, r.name, r.city, Math.round(r.lat * 1e5) / 1e5, Math.round(r.lng * 1e5) / 1e5, r.kind, r.total, r.free, r.at, r.state, r.flag, r.url || '']);
export const unpack = (j) => (j?.rows ?? []).map((a) => { const r = Object.fromEntries(ROW_FIELDS.map((k, i) => [k, a[i]])); r.fill = r.state === 'closed' ? null : fillOf(r.total, r.free); return r; });

/** OpenStreetMap car parks with no count, round a point (the layer's "unknown" ones, near shops when zoomed in). */
export function osmQuery(lat, lng, m) {
  return `[out:json][timeout:25];(way["amenity"="parking"]["access"!~"private|no|customers_only_private"](around:${Math.round(m)},${lat.toFixed(5)},${lng.toFixed(5)});relation["amenity"="parking"](around:${Math.round(m)},${lat.toFixed(5)},${lng.toFixed(5)}););out center tags 300;(nwr["shop"~"^(supermarket|department_store|mall|hardware|doityourself|wholesale|furniture|electronics|car|garden_centre)$"](around:${Math.round(m)},${lat.toFixed(5)},${lng.toFixed(5)}););out center tags 400;`;
}
/** Car parks from Overpass, each tied to the nearest big shop within 200 m (its name and brand); small ones left out. */
export function fromOsm(j) {
  const els = j?.elements ?? []; const c = (e) => (e.center ? [e.center.lat, e.center.lon] : [e.lat, e.lon]);
  const shops = els.filter((e) => e.tags?.shop).map((e) => ({ name: e.tags.brand || e.tags.name || '', shop: e.tags.shop, at: c(e) })).filter((s) => s.name);
  return els.filter((e) => e.tags?.amenity === 'parking').map((e) => {
    const [lat, lng] = c(e); if (lat == null) return null; const t = e.tags;
    let near = null; let best = 0.2; for (const s of shops) { const d = dist(lat, lng, s.at[0], s.at[1]); if (d < best) { best = d; near = s; } }
    const cap = num(t.capacity); const name = t.name || (near ? `${near.name} car park` : '');
    if (!name && !(cap >= 50) && t.parking !== 'multi-storey') return null; // unnamed small lots: not worth a pin
    const kind = near || /customers/.test(t.access ?? '') ? 'shopping' : kindOf(`${name} ${t.operator ?? ''}`, t.parking ?? '');
    return { id: `osm:${e.type[0]}${e.id}`, src: 'osm', name: name || 'Car park', city: '', lat, lng, kind, type: t.parking ?? 'surface', total: cap, free: null, fill: null, at: null, state: 'unknown', flag: null, url: `https://www.openstreetmap.org/${e.type}/${e.id}`, shop: near ? near.name : t.operator ?? '', fee: t.fee ?? '' };
  }).filter(Boolean);
}
