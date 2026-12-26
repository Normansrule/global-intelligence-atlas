// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.84: company jets and possible deal hints. Pure code only (no page, no network), so the
// weekly aircraft-db job, the live-data job and the browser all use the same rules.
//
// 1. Which jets: an aircraft counts as a company jet only when the public aircraft register (the OpenSky Network
//    aircraft database, built from national registers) names one of the companies in COMPANIES as its owner or
//    operator, it is a jet, and the owner is not a trust, a bank acting as trustee, a lessor or a person. Nothing about
//    any other aircraft, or any person, is kept.
// 2. Trips: the live-data job notes each time one of those jets is low and slow, or on the ground, near an airport
//    (arrivals()), and keeps 45 days of them.
// 3. Hints: hints() pairs a company with another whose head office is near where its jet went, and weighs the trip
//    by how unusual it is. A jet visit is a weak signal: most such trips are sales calls, board meetings, maintenance
//    or holidays. The atlas shows the evidence and calls the result speculation, never a finding.
// The idea is old (traders watched company jets before the Occidental–Berkshire deal of April 2019; Bloomberg, 2019).

/**
 * Companies the atlas follows: large listed companies with their own flight departments, each with the head office
 * (rounded to about a kilometre) and the words its aircraft are registered under. `re` is matched against the
 * register's owner and operator fields in capitals. Head offices are as published by each company in 2026.
 */
export const COMPANIES = [
  // United States: technology and media
  { id: 'aapl', name: 'Apple', ticker: 'AAPL', sector: 'Technology', city: 'Cupertino', hq: [37.335, -122.009], re: '\\bAPPLE (INC|OPERATIONS|COMPUTER)' },
  { id: 'msft', name: 'Microsoft', ticker: 'MSFT', sector: 'Technology', city: 'Redmond', hq: [47.640, -122.128], re: '\\bMICROSOFT\\b' },
  { id: 'googl', name: 'Alphabet (Google)', ticker: 'GOOGL', sector: 'Technology', city: 'Mountain View', hq: [37.422, -122.084], re: '\\b(GOOGLE|ALPHABET) (INC|LLC)' },
  { id: 'amzn', name: 'Amazon', ticker: 'AMZN', sector: 'Retail and cloud', city: 'Seattle', hq: [47.622, -122.337], re: '\\bAMAZON(\\.COM)? (INC|SERVICES|CORPORATE)' },
  { id: 'meta', name: 'Meta Platforms', ticker: 'META', sector: 'Technology', city: 'Menlo Park', hq: [37.485, -122.148], re: '\\b(META PLATFORMS|FACEBOOK)\\b' },
  { id: 'nvda', name: 'Nvidia', ticker: 'NVDA', sector: 'Semiconductors', city: 'Santa Clara', hq: [37.371, -121.963], re: '\\bNVIDIA\\b' },
  { id: 'intc', name: 'Intel', ticker: 'INTC', sector: 'Semiconductors', city: 'Santa Clara', hq: [37.388, -121.964], re: '\\bINTEL CORP' },
  { id: 'crm', name: 'Salesforce', ticker: 'CRM', sector: 'Software', city: 'San Francisco', hq: [37.790, -122.397], re: '\\bSALESFORCE\\b' },
  { id: 'nflx', name: 'Netflix', ticker: 'NFLX', sector: 'Media', city: 'Los Gatos', hq: [37.257, -121.964], re: '\\bNETFLIX\\b' },
  { id: 'dis', name: 'Walt Disney', ticker: 'DIS', sector: 'Media', city: 'Burbank', hq: [34.156, -118.326], re: '\\b(WALT )?DISNEY\\b' },
  { id: 'cmcsa', name: 'Comcast', ticker: 'CMCSA', sector: 'Media', city: 'Philadelphia', hq: [39.955, -75.169], re: '\\bCOMCAST\\b' },
  { id: 'tsla', name: 'Tesla', ticker: 'TSLA', sector: 'Cars', city: 'Austin', hq: [30.222, -97.618], re: '\\bTESLA (INC|MOTORS)' },
  // United States: retail and consumer
  { id: 'wmt', name: 'Walmart', ticker: 'WMT', sector: 'Retail', city: 'Bentonville', hq: [36.373, -94.209], re: '\\bWAL-?MART\\b' },
  { id: 'tgt', name: 'Target', ticker: 'TGT', sector: 'Retail', city: 'Minneapolis', hq: [44.976, -93.274], re: '\\bTARGET (CORP|BRANDS)' },
  { id: 'cost', name: 'Costco', ticker: 'COST', sector: 'Retail', city: 'Issaquah', hq: [47.552, -122.046], re: '\\bCOSTCO\\b' },
  { id: 'hd', name: 'Home Depot', ticker: 'HD', sector: 'Retail', city: 'Atlanta', hq: [33.865, -84.477], re: '\\bHOME DEPOT\\b' },
  { id: 'pg', name: 'Procter & Gamble', ticker: 'PG', sector: 'Consumer goods', city: 'Cincinnati', hq: [39.104, -84.505], re: '\\bPROCTER (&|AND) GAMBLE\\b' },
  { id: 'ko', name: 'Coca-Cola', ticker: 'KO', sector: 'Drinks', city: 'Atlanta', hq: [33.771, -84.397], re: '\\bCOCA[- ]COLA\\b' },
  { id: 'pep', name: 'PepsiCo', ticker: 'PEP', sector: 'Food and drinks', city: 'Purchase, New York', hq: [41.044, -73.703], re: '\\bPEPSICO\\b' },
  { id: 'nke', name: 'Nike', ticker: 'NKE', sector: 'Clothing', city: 'Beaverton', hq: [45.510, -122.830], re: '\\bNIKE (INC|IHM)' },
  { id: 'sbux', name: 'Starbucks', ticker: 'SBUX', sector: 'Restaurants', city: 'Seattle', hq: [47.581, -122.335], re: '\\bSTARBUCKS\\b' },
  { id: 'mcd', name: "McDonald's", ticker: 'MCD', sector: 'Restaurants', city: 'Chicago', hq: [41.887, -87.653], re: "\\bMC ?DONALD'?S (CORP|USA)" },
  { id: 'cvs', name: 'CVS Health', ticker: 'CVS', sector: 'Health care', city: 'Woonsocket', hq: [42.003, -71.515], re: '\\bCVS (HEALTH|PHARMACY|CAREMARK)' },
  { id: 'wba', name: 'Walgreens', ticker: 'WBA', sector: 'Pharmacy', city: 'Deerfield', hq: [42.172, -87.846], re: '\\bWALGREEN' },
  // United States: health
  { id: 'jnj', name: 'Johnson & Johnson', ticker: 'JNJ', sector: 'Health care', city: 'New Brunswick', hq: [40.497, -74.445], re: '\\bJOHNSON (&|AND) JOHNSON\\b' },
  { id: 'pfe', name: 'Pfizer', ticker: 'PFE', sector: 'Medicines', city: 'New York', hq: [40.756, -74.002], re: '\\bPFIZER\\b' },
  { id: 'mrk', name: 'Merck & Co.', ticker: 'MRK', sector: 'Medicines', city: 'Rahway', hq: [40.618, -74.285], re: '\\bMERCK (&|AND) CO|\\bMERCK SHARP' },
  { id: 'abbv', name: 'AbbVie', ticker: 'ABBV', sector: 'Medicines', city: 'North Chicago', hq: [42.309, -87.867], re: '\\bABBVIE\\b' },
  { id: 'lly', name: 'Eli Lilly', ticker: 'LLY', sector: 'Medicines', city: 'Indianapolis', hq: [39.758, -86.150], re: '\\bELI LILLY\\b' },
  { id: 'unh', name: 'UnitedHealth Group', ticker: 'UNH', sector: 'Health insurance', city: 'Minnetonka', hq: [44.920, -93.470], re: '\\bUNITEDHEALTH\\b' },
  // United States: finance
  { id: 'brk', name: 'Berkshire Hathaway', ticker: 'BRK', sector: 'Conglomerate', city: 'Omaha', hq: [41.259, -95.967], re: '\\bBERKSHIRE HATHAWAY\\b' },
  { id: 'jpm', name: 'JPMorgan Chase', ticker: 'JPM', sector: 'Banking', city: 'New York', hq: [40.756, -73.975], re: '\\bJ\\.? ?P\\.? ?MORGAN\\b' },
  { id: 'gs', name: 'Goldman Sachs', ticker: 'GS', sector: 'Banking', city: 'New York', hq: [40.715, -74.015], re: '\\bGOLDMAN SACHS\\b' },
  { id: 'bac', name: 'Bank of America', ticker: 'BAC', sector: 'Banking', city: 'Charlotte', hq: [35.227, -80.843], re: '\\bBANK OF AMERICA\\b' },
  // United States: energy and industry
  { id: 'xom', name: 'ExxonMobil', ticker: 'XOM', sector: 'Oil and gas', city: 'Spring, Texas', hq: [30.100, -95.420], re: '\\bEXXON' },
  { id: 'cvx', name: 'Chevron', ticker: 'CVX', sector: 'Oil and gas', city: 'Houston', hq: [29.758, -95.366], re: '\\bCHEVRON\\b' },
  { id: 'oxy', name: 'Occidental Petroleum', ticker: 'OXY', sector: 'Oil and gas', city: 'Houston', hq: [29.731, -95.435], re: '\\bOCCIDENTAL (PETROLEUM|OIL)' },
  { id: 'cop', name: 'ConocoPhillips', ticker: 'COP', sector: 'Oil and gas', city: 'Houston', hq: [29.771, -95.564], re: '\\bCONOCO' },
  { id: 'dvn', name: 'Devon Energy', ticker: 'DVN', sector: 'Oil and gas', city: 'Oklahoma City', hq: [35.468, -97.517], re: '\\bDEVON ENERGY\\b' },
  { id: 'gm', name: 'General Motors', ticker: 'GM', sector: 'Cars', city: 'Detroit', hq: [42.329, -83.040], re: '\\bGENERAL MOTORS\\b' },
  { id: 'f', name: 'Ford', ticker: 'F', sector: 'Cars', city: 'Dearborn', hq: [42.315, -83.211], re: '\\bFORD MOTOR\\b' },
  { id: 'cat', name: 'Caterpillar', ticker: 'CAT', sector: 'Machinery', city: 'Irving, Texas', hq: [32.869, -96.944], re: '\\bCATERPILLAR\\b' },
  { id: 'de', name: 'Deere & Company', ticker: 'DE', sector: 'Machinery', city: 'Moline', hq: [41.463, -90.457], re: '\\bDEERE (&|AND) CO' },
  { id: 'mmm', name: '3M', ticker: 'MMM', sector: 'Industry', city: 'Saint Paul', hq: [44.953, -93.001], re: '\\b3M (CO|COMPANY)\\b|\\bMINNESOTA MINING' },
  { id: 'hon', name: 'Honeywell', ticker: 'HON', sector: 'Industry', city: 'Charlotte', hq: [35.225, -80.842], re: '\\bHONEYWELL INTERNATIONAL\\b' },
  { id: 'lmt', name: 'Lockheed Martin', ticker: 'LMT', sector: 'Defence', city: 'Bethesda', hq: [39.028, -77.137], re: '\\bLOCKHEED MARTIN\\b' },
  // Europe
  { id: 'nesn', name: 'Nestlé', ticker: 'NESN', sector: 'Food', city: 'Vevey', hq: [46.464, 6.848], re: '\\bNESTL[EÉ]\\b' },
  { id: 'novn', name: 'Novartis', ticker: 'NOVN', sector: 'Medicines', city: 'Basel', hq: [47.570, 7.583], re: '\\bNOVARTIS\\b' },
  { id: 'rog', name: 'Roche', ticker: 'ROG', sector: 'Medicines', city: 'Basel', hq: [47.559, 7.606], re: '\\bROCHE\\b' },
  { id: 'glen', name: 'Glencore', ticker: 'GLEN', sector: 'Mining and trading', city: 'Baar', hq: [47.196, 8.528], re: '\\bGLENCORE\\b' },
  { id: 'ulvr', name: 'Unilever', ticker: 'ULVR', sector: 'Consumer goods', city: 'London', hq: [51.511, -0.108], re: '\\bUNILEVER\\b' },
  { id: 'shel', name: 'Shell', ticker: 'SHEL', sector: 'Oil and gas', city: 'London', hq: [51.503, -0.120], re: '\\bSHELL (AIRCRAFT|INTERNATIONAL|PLC|OIL)' },
  { id: 'rio', name: 'Rio Tinto', ticker: 'RIO', sector: 'Mining', city: 'London', hq: [51.512, -0.143], re: '\\bRIO TINTO\\b' },
  { id: 'sie', name: 'Siemens', ticker: 'SIE', sector: 'Industry', city: 'Munich', hq: [48.146, 11.565], re: '\\bSIEMENS\\b' },
  { id: 'vow', name: 'Volkswagen', ticker: 'VOW', sector: 'Cars', city: 'Wolfsburg', hq: [52.432, 10.795], re: '\\bVOLKSWAGEN\\b' },
  { id: 'bmw', name: 'BMW', ticker: 'BMW', sector: 'Cars', city: 'Munich', hq: [48.177, 11.559], re: '\\bBMW\\b|\\bBAYERISCHE MOTOREN' },
  { id: 'mbg', name: 'Mercedes-Benz Group', ticker: 'MBG', sector: 'Cars', city: 'Stuttgart', hq: [48.784, 9.240], re: '\\bMERCEDES-BENZ\\b|\\bDAIMLER\\b' },
  { id: 'mc', name: 'LVMH', ticker: 'MC', sector: 'Luxury goods', city: 'Paris', hq: [48.869, 2.307], re: '\\bLVMH\\b|\\bLOUIS VUITTON MOET' },
  { id: 'tte', name: 'TotalEnergies', ticker: 'TTE', sector: 'Oil and gas', city: 'Courbevoie', hq: [48.893, 2.239], re: '\\bTOTALENERGIES\\b|\\bTOTAL SE\\b' },
  // Asia, the Middle East and Australia
  { id: '7203', name: 'Toyota', ticker: '7203', sector: 'Cars', city: 'Toyota City', hq: [35.083, 137.156], re: '\\bTOYOTA MOTOR\\b' },
  { id: '005930', name: 'Samsung Electronics', ticker: '005930', sector: 'Technology', city: 'Suwon', hq: [37.258, 127.053], re: '\\bSAMSUNG\\b' },
  { id: '2222', name: 'Saudi Aramco', ticker: '2222', sector: 'Oil and gas', city: 'Dhahran', hq: [26.311, 50.145], re: '\\bSAUDI ARAMCO\\b|\\bARAMCO\\b' },
  { id: 'bhp', name: 'BHP', ticker: 'BHP', sector: 'Mining', city: 'Melbourne', hq: [-37.818, 144.956], re: '\\bBHP\\b' },
];
const RE = COMPANIES.map((c) => [c.id, new RegExp(c.re)]);
export const byId = Object.fromEntries(COMPANIES.map((c) => [c.id, c]));

/** Owners the atlas never treats as the company: trusts and trustees (often a private person behind them), lessors, banks holding title. */
export const EXCLUDE = /\bTRUST(EE|EES)?\b|\bESCROW\b|\bLEASING\b|\bLESSOR\b|\bBANK OF UTAH\b|\bWILMINGTON\b|\bAS OWNER TRUSTEE\b|\bFINANCE\b|\bCAPITAL\b/;

/**
 * Which company a register entry belongs to, or null. Only jets (ICAO class L1J…L4J). The owner is checked first, then
 * the operator; an owner that is a trust, trustee, lessor or finance company rules the aircraft out entirely, even if
 * a company operates it, because the register then does not tie it to the company itself.
 */
export function matchCompany({ owner = '', operator = '', cls = '' } = {}) {
  if (!/^L\dJ$/.test(String(cls).toUpperCase())) return null;
  const o = String(owner).toUpperCase(); const p = String(operator).toUpperCase();
  if (EXCLUDE.test(o)) return null;
  for (const [id, re] of RE) if (re.test(o)) return { id, via: 'owner' };
  for (const [id, re] of RE) if (re.test(p)) return { id, via: 'operator' };
  return null;
}

const R = 6371; const rad = Math.PI / 180;
export function km(a, b, c, d) { const x = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); }

/** A finder for the nearest airport, from the atlas's airports.json ({ fields, rows }), on a 1° grid. */
export function airportFinder(airports) {
  const f = Object.fromEntries(airports.fields.map((k, i) => [k, i])); const grid = new Map();
  const list = airports.rows.map((r) => ({ id: r[f.icao] || r[f.iata], iata: r[f.iata] || '', name: r[f.name], city: r[f.city] || '', cc: r[f.cc] || '', lat: r[f.lat], lng: r[f.lon] }));
  for (const a of list) { const k = `${Math.floor(a.lat)},${Math.floor(a.lng)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(a); }
  return (lat, lng, maxKm = 10) => {
    let best = null; let bd = maxKm;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const a of grid.get(`${Math.floor(lat) + i},${Math.floor(lng) + j}`) ?? []) { const d = km(lat, lng, a.lat, a.lng); if (d <= bd) { bd = d; best = a; } }
    return best && { ...best, km: bd };
  };
}

export const KEEP_DAYS = 45; export const MAX_VISITS = 6000; export const SAME_STOP_H = 12;
/** Visit rows as kept on the live-data branch. */
export const VISIT_FIELDS = ['icao', 'company', 'reg', 'type', 'airport', 'iata', 'name', 'city', 'cc', 'lat', 'lng', 't'];

/**
 * New arrivals in one flight snapshot. `rows` are flights.json rows ([icao, call, lat, lng, altFt, ground, kt, …,
 * type 10, reg 11]); `fleet` maps icao → [reg, type, company]; `prev` is the kept visit list. A company jet counts as
 * arriving when it is on the ground, or below 2,500 ft and slower than 180 knots, within 10 km of an airport, and it
 * has not already been counted at that airport in the last 12 hours. Returns the whole new list, oldest first, trimmed
 * to 45 days and 6,000 visits.
 */
export function arrivals(prev, rows, fleet, nearest, now = Date.now()) {
  const out = (prev ?? []).filter((v) => now - Date.parse(v[11]) <= KEEP_DAYS * 86_400_000);
  const last = new Map(); for (const v of out) last.set(v[0], v);
  for (const r of rows) {
    const f = fleet.get?.(r[0]) ?? fleet[r[0]]; if (!f) continue;
    const low = r[5] === 1 || r[5] === true || ((r[4] ?? 99_999) <= 2500 && (r[6] ?? 999) <= 180);
    if (!low || r[2] == null) continue;
    const a = nearest(r[2], r[3], 10); if (!a) continue;
    const l = last.get(r[0]); if (l && l[4] === a.id && now - Date.parse(l[11]) < SAME_STOP_H * 3_600_000) continue;
    const v = [r[0], f[2], r[11] || f[0] || '', r[10] || f[1] || '', a.id, a.iata, a.name, a.city, a.cc, Math.round(a.lat * 1e3) / 1e3, Math.round(a.lng * 1e3) / 1e3, new Date(now).toISOString()];
    out.push(v); last.set(r[0], v);
  }
  return out.slice(-MAX_VISITS);
}

export const NEAR_KM = 60;
const asObj = (v) => (Array.isArray(v) ? Object.fromEntries(VISIT_FIELDS.map((k, i) => [k, v[i]])) : v);

/**
 * Possible deal hints from the kept visits. For each trip by company A's jet to an airport within 60 km of another
 * company B's head office:
 *  - skipped if A's own head office is also within 60 km (a trip home), or the airport is routine for A (at least
 *    three trips and a quarter of all of A's trips);
 *  - weighed 1 ÷ the number of followed companies with a head office near that airport, so a trip to New York, where
 *    many are based, counts for little and a trip to Omaha or Bentonville counts for a lot;
 *  - plus 1 when a jet of B was at the same airport within a day (both sides there), and plus 0.5 for each further
 *    day with a trip (coming back again).
 * Pairs are joined both ways (A to B and B to A). Returns at most `max` pairs, strongest first, each
 * { a, b, score, label, trips, evidence: [text], last }. A label of "faint", "weak" or "worth a look", never more.
 */
export function hints(visits, { max = 20, companies = COMPANIES } = {}) {
  const vs = (visits ?? []).map(asObj).filter((v) => v.company && v.t);
  const co = Object.fromEntries(companies.map((c) => [c.id, c]));
  const near = (lat, lng) => companies.filter((c) => km(lat, lng, c.hq[0], c.hq[1]) <= NEAR_KM);
  const byCo = new Map(); for (const v of vs) { if (!byCo.has(v.company)) byCo.set(v.company, []); byCo.get(v.company).push(v); }
  const routine = (cid, apt) => { const l = byCo.get(cid) ?? []; const n = l.filter((v) => v.airport === apt).length; return n >= 3 && n / l.length >= 0.25; };
  const pairs = new Map();
  for (const v of vs) {
    const a = co[v.company]; if (!a) continue;
    const here = near(v.lat, v.lng); if (!here.length || here.some((c) => c.id === a.id)) continue;
    if (routine(a.id, v.airport)) continue;
    for (const b of here) {
      const key = [a.id, b.id].sort().join('|'); const p = pairs.get(key) ?? { a: key.split('|')[0], b: key.split('|')[1], score: 0, days: new Set(), trips: [], evidence: [], last: '' };
      const day = v.t.slice(0, 10); const w = 1 / here.length;
      p.score += p.days.has(day) ? 0 : (p.days.size ? 0.5 : 0) + w; p.days.add(day);
      const d = Math.round(km(v.lat, v.lng, b.hq[0], b.hq[1]));
      const fmt = new Date(v.t).toUTCString().slice(5, 22);
      p.evidence.push(`${fmt} UTC: ${a.name}'s ${v.type || 'jet'} ${v.reg || v.icao} reached ${v.iata || v.airport} (${v.city || v.name}), ${d} km from ${b.name}'s head office${here.length > 1 ? `; ${here.length - 1} other followed compan${here.length === 2 ? 'y is' : 'ies are'} based near there too` : ''}.`);
      const meet = (byCo.get(b.id) ?? []).find((x) => x.airport === v.airport && Math.abs(Date.parse(x.t) - Date.parse(v.t)) <= 86_400_000);
      if (meet && !p.trips.some((t) => t.meet === meet.t)) { p.score += 1; p.evidence.push(`Within a day, ${b.name}'s jet ${meet.reg || meet.icao} was at the same airport.`); }
      p.trips.push({ ...v, meet: meet?.t ?? null }); if (v.t > p.last) p.last = v.t;
      pairs.set(key, p);
    }
  }
  return [...pairs.values()].map((p) => { const z = p.trips.reduce((m, t) => (t.t > m.t ? t : m), p.trips[0]);
    return { a: p.a, b: p.b, score: Math.round(p.score * 100) / 100, label: label(p.score), trips: p.trips.length, days: p.days.size, evidence: p.evidence.slice(-8), last: p.last, at: { lat: z.lat, lng: z.lng, iata: z.iata || z.airport, city: z.city || z.name } }; })
    .sort((x, y) => y.score - x.score || (y.last > x.last ? 1 : -1)).slice(0, max);
}
export function label(score) { return score >= 1.5 ? 'worth a look' : score >= 0.5 ? 'weak' : 'faint'; }

/** A company's usual base: the airport where its jets were most often seen, or null with fewer than three trips. */
export function homeBase(visits, cid) {
  const n = new Map(); let total = 0;
  for (const v of (visits ?? []).map(asObj)) if (v.company === cid) { total += 1; n.set(v.airport, (n.get(v.airport) ?? 0) + 1); }
  if (total < 3) return null;
  const [apt, k] = [...n].sort((x, y) => y[1] - x[1])[0];
  return { airport: apt, share: k / total };
}
