// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.85 Outlook: what may happen next in the world, each with its odds, its source and its
// date. Pure functions, shared by the browser (outlookpanel.js) and the live-data bot (tools/fetch-live.mjs), so they
// run and are tested without a page.
//
// Every item is a published forecast, read as its publisher gives it:
//   prediction markets   Polymarket (real money), Manifold (play money): the price of "Yes" is the crowd's chance
//   forecasting crowd    Metaculus community prediction (recency-weighted median)
//   research model       VIEWS (Uppsala and PRIO): the chance of 25 or more deaths in state-based conflict next month
//   official forecasts   IMF World Economic Outlook (growth, inflation), NOAA SWPC (space weather), NHC (storms),
//                        launch providers' weather "go" chance (The Space Devs)
//   scheduled            elections and referendums on Wikidata (a date, no odds)
// and one estimate of the Atlas's own, labelled with its method: aftershock odds after a big earthquake, from the
// Reasenberg and Jones (1989) generic model, as USGS's own forecasts did before they were regionalised.
// Nothing here makes up odds: where a source gives none, the item has none (p: null).

/** The kinds of forecast, with their colour on the globe and in the list. */
export const CATS = {
  conflict: { label: 'Conflict', color: '#ff6b5b', glyph: 'swords' },
  politics: { label: 'Politics', color: '#b99bff', glyph: 'columns' },
  economy: { label: 'Economy', color: '#ffc35a', glyph: 'bank' },
  hazards: { label: 'Weather and disasters', color: '#5bc8ff', glyph: 'storm' },
  space: { label: 'Space', color: '#9fffd0', glyph: 'rocket' },
  business: { label: 'Business', color: '#ff9fd2', glyph: 'plane' },
  world: { label: 'World', color: '#cfd8e0', glyph: 'eye' },
};

/** Who makes a forecast, in words, and how much to read into it. */
export const KINDS = {
  market: { label: 'Prediction market', note: 'The price of a “Yes” share in cents: what traders, betting real money, think the chance is.' },
  play: { label: 'Prediction market (play money)', note: 'The chance traders give it, betting play money; good on many questions, thinner on obscure ones.' },
  crowd: { label: 'Forecasting community', note: 'The recency-weighted median of many forecasters’ chances; a record better than most pundits.' },
  model: { label: 'Research model', note: 'A statistical model of past conflict data, published monthly with its track record.' },
  official: { label: 'Official forecast', note: 'From the agency whose job the forecast is.' },
  scheduled: { label: 'On the calendar', note: 'A fixed date: no odds, only when.' },
  estimate: { label: 'Atlas estimate', note: 'Worked out here from a published formula; the method is given with it.' },
  signal: { label: 'Speculative signal', note: 'A pattern in public data that sometimes comes before an event. Not a forecast.' },
};

// ------------------------------------------------------------------ small helpers
const num = (x) => { const n = typeof x === 'string' ? parseFloat(x) : x; return Number.isFinite(n) ? n : null; };
const clamp01 = (p) => (p == null ? null : Math.max(0, Math.min(1, p)));
const str = (s, n = 200) => (typeof s === 'string' && s.trim() ? s.trim().replace(/\s+/g, ' ').slice(0, n) : null);
const iso = (t) => { if (t == null || t === '') return null; const d = new Date(typeof t === 'number' ? t : String(t)); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const httpsUrl = (u) => (typeof u === 'string' && /^https:\/\/[^\s"<>]+$/.test(u) ? u : null);
const parseList = (x) => { if (Array.isArray(x)) return x; if (typeof x !== 'string') return []; try { const v = JSON.parse(x); return Array.isArray(v) ? v : []; } catch { return []; } };

// ------------------------------------------------------------------ what a question is about
// Questions on sports, coins, celebrities and the like are left out: the Outlook is about the state of the world.
const NOISE = /\b(nba|nfl|nhl|mlb|ufc|fifa|premier league|champions league|super bowl|world series|grand slam|wimbledon|f1|formula 1|grand prix|olympic medal|bitcoin|btc|ethereum|eth\b|solana|dogecoin|crypto|memecoin|token|nft|taylor swift|kanye|album|movie|box office|oscars?|grammy|emmy|eurovision|tweet|tweets|elon musk post|mrbeast|youtube|tiktok|spotify|airdrop|kardashian|bachelor|love island|survivor|reality show|golf|tennis|boxing|chess|esports|game of the year|gta|anime|manifold|metaculus|this market|my )\b/i;
const CAT_WORDS = [
  ['conflict', /\b(war|wars|ceasefire|cease-fire|truce|invade|invasion|invades|strike|strikes|airstrike|missile|missiles|troops|military|army|attack|attacks|nuclear test|nuclear weapon|drone|drones|hostages?|militants?|insurgen\w*|coup|annex\w*|occup\w*|blockade|shelling|offensive|clash\w*|border|hamas|hezbollah|houthis?|nato|taliban|isis|wagner|rebels?|frontline|peace deal|peace talks|armistice)\b/i],
  ['economy', /\b(recession|gdp|inflation|cpi|interest rates?|rate cut|rate hike|fed\b|federal reserve|ecb|bank of (?:england|japan|canada)|central bank|tariffs?|trade deal|unemployment|jobs report|oil price|brent|wti|default|debt ceiling|shutdown|stock market|s&p|nasdaq|dow|bond|yields?|currency|devalu\w*|imf|bailout|budget)\b/i],
  ['hazards', /\b(earthquake|hurricane|typhoon|cyclone|tornado|flood\w*|drought|heat ?wave|wildfires?|volcan\w*|eruption|tsunami|pandemic|outbreak|epidemic|h5n1|bird flu|measles|mpox|covid|ebola|cholera|el ni[nñ]o|la ni[nñ]a|hottest year|temperature record|sea ice|snow)\b/i],
  ['space', /\b(launch|launches|spacex|starship|nasa|artemis|moon landing|mars|orbit|satellite|iss\b|space station|rocket|blue origin|asteroid|comet|solar storm)\b/i],
  ['business', /\b(merger|acquisition|acquire|acquires|takeover|ipo|bankrupt\w*|ceo|layoffs?|antitrust|market cap|earnings|deal to buy|buyout|chapter 11)\b/i],
  ['politics', /\b(election|elections|elected|vote|votes|voting|referendum|president|presidential|prime minister|chancellor|parliament|congress|senate|house of|government|coalition|cabinet|resign\w*|impeach\w*|out as|leader|party|parties|polls?|minister|supreme court|legislation|bill|law|sanctions?|summit|treaty|un security council|regime)\b/i],
];
/** The category a question belongs to, by its words (first match wins, conflict before politics). */
export function categorize(text) {
  const t = String(text ?? '');
  for (const [cat, re] of CAT_WORDS) if (re.test(t)) return cat;
  return 'world';
}
/** True when a question is about sport, coins, celebrities or the markets themselves: left out. */
export const isNoise = (text) => NOISE.test(String(text ?? ''));

// ------------------------------------------------------------------ where a question is
// Country names, official names and demonyms from the bundled country facts (data/country-facts.json), plus the
// everyday names people write. Longest names are tried first ("South Sudan" before "Sudan").
const ALIASES = { US: ['united states', 'u.s.', 'usa', 'america', 'american', 'trump', 'white house', 'fed', 'federal reserve', 'congress', 'senate'], GB: ['uk', 'u.k.', 'britain', 'british', 'england', 'english', 'scotland', 'scottish', 'wales', 'bank of england'], RU: ['russia', 'russian', 'kremlin', 'putin', 'moscow'], UA: ['ukraine', 'ukrainian', 'kyiv', 'kiev', 'zelensky', 'zelenskyy', 'crimea', 'donbas', 'donetsk', 'kharkiv', 'zaporizhzhia'], CN: ['china', 'chinese', 'beijing', 'xi jinping', 'pboc'], TW: ['taiwan', 'taiwanese', 'taipei'], IL: ['israel', 'israeli', 'netanyahu', 'idf', 'tel aviv'], PS: ['gaza', 'palestine', 'palestinian', 'west bank', 'hamas'], IR: ['iran', 'iranian', 'tehran', 'khamenei'], KP: ['north korea', 'north korean', 'pyongyang', 'kim jong un'], KR: ['south korea', 'south korean', 'seoul'], JP: ['japan', 'japanese', 'tokyo', 'bank of japan'], IN: ['india', 'indian', 'modi', 'new delhi'], PK: ['pakistan', 'pakistani'], VE: ['venezuela', 'venezuelan', 'maduro', 'caracas'], DE: ['germany', 'german', 'berlin', 'bundestag'], FR: ['france', 'french', 'paris', 'macron'], EU: [], SY: ['syria', 'syrian', 'damascus'], LB: ['lebanon', 'lebanese', 'hezbollah', 'beirut'], YE: ['yemen', 'yemeni', 'houthi', 'houthis'], SD: ['sudan', 'sudanese', 'khartoum', 'darfur'], SS: ['south sudan'], CD: ['congo', 'drc', 'dr congo', 'kinshasa', 'goma'], MX: ['mexico', 'mexican'], CA: ['canada', 'canadian', 'ottawa', 'bank of canada'], BR: ['brazil', 'brazilian', 'lula'], AR: ['argentina', 'argentine', 'milei'], TR: ['turkey', 'türkiye', 'turkish', 'erdogan', 'erdoğan'], SA: ['saudi', 'saudi arabia', 'riyadh'], AE: ['uae', 'emirates', 'dubai', 'abu dhabi'], EG: ['egypt', 'egyptian', 'cairo'], ET: ['ethiopia', 'ethiopian', 'tigray', 'amhara'], NG: ['nigeria', 'nigerian'], ZA: ['south africa', 'south african'], AU: ['australia', 'australian'], IT: ['italy', 'italian', 'rome', 'meloni'], ES: ['spain', 'spanish', 'madrid'], PL: ['poland', 'polish', 'warsaw'], HU: ['hungary', 'hungarian', 'orban', 'orbán'], GE: ['georgia (country)', 'tbilisi'], AM: ['armenia', 'armenian'], AZ: ['azerbaijan', 'azerbaijani'], MM: ['myanmar', 'burma', 'burmese'], AF: ['afghanistan', 'afghan', 'kabul', 'taliban'], HT: ['haiti', 'haitian'], CU: ['cuba', 'cuban', 'havana'], CO: ['colombia', 'colombian'], CL: ['chile', 'chilean'], PE: ['peru', 'peruvian'], BY: ['belarus', 'belarusian', 'lukashenko'], RS: ['serbia', 'serbian'], XK: ['kosovo'], GR: ['greece', 'greek'], NL: ['netherlands', 'dutch'], SE: ['sweden', 'swedish'], FI: ['finland', 'finnish'], NO: ['norway', 'norwegian'], DK: ['denmark', 'danish', 'greenland'], ML: ['mali', 'malian'], BF: ['burkina faso'], NE: ['niger'], SO: ['somalia', 'somali', 'al-shabaab'], LY: ['libya', 'libyan'], IQ: ['iraq', 'iraqi', 'baghdad'], PH: ['philippines', 'philippine', 'filipino', 'manila'], VN: ['vietnam', 'vietnamese'], TH: ['thailand', 'thai', 'bangkok'], ID: ['indonesia', 'indonesian', 'jakarta'], BD: ['bangladesh', 'bangladeshi', 'dhaka'], LK: ['sri lanka'], NP: ['nepal'], KE: ['kenya', 'kenyan', 'nairobi'], GH: ['ghana'], CI: ["côte d'ivoire", 'ivory coast'], MZ: ['mozambique'], ZW: ['zimbabwe'], NZ: ['new zealand'], IE: ['ireland', 'irish'], PT: ['portugal', 'portuguese'], AT: ['austria', 'austrian'], CH: ['switzerland', 'swiss'], BE: ['belgium', 'belgian'], CZ: ['czech', 'czechia'], RO: ['romania', 'romanian'], MD: ['moldova', 'moldovan'], BG: ['bulgaria', 'bulgarian'], EC: ['ecuador'], BO: ['bolivia'], PY: ['paraguay'], UY: ['uruguay'], NI: ['nicaragua'], SV: ['el salvador', 'bukele'], GT: ['guatemala'], HN: ['honduras'], PA: ['panama', 'panama canal'], JO: ['jordan'], QA: ['qatar'], KW: ['kuwait'], OM: ['oman'], DZ: ['algeria'], MA: ['morocco'], TN: ['tunisia'], KZ: ['kazakhstan'], UZ: ['uzbekistan'], MN: ['mongolia'], SG: ['singapore'], MY: ['malaysia'], KH: ['cambodia'], LA: ['laos'] };
/** Build the name matcher once from the country facts rows ({ AF: { n, o, dem, a3, ll } ... }). */
export function placeIndex(rows) {
  const names = [];
  for (const [a2, r] of Object.entries(rows ?? {})) {
    if (!r?.ll) continue;
    const add = (s) => { const k = String(s ?? '').toLowerCase().trim(); if (k.length >= 4 || ['uk', 'usa', 'uae', 'drc', 'idf'].includes(k)) names.push([k, a2]); };
    add(r.n); if (r.o && r.o.length < 40) add(r.o); if (r.dem && !/^(american|english|african)$/i.test(r.dem)) add(r.dem);
  }
  for (const [a2, list] of Object.entries(ALIASES)) for (const k of list) if (rows?.[a2]?.ll) names.push([k, a2]);
  names.sort((a, b) => b[0].length - a[0].length);
  const res = names.map(([k, a2]) => [new RegExp(`(^|[^a-z\\u00c0-\\u024f])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^a-z\\u00c0-\\u024f])`, 'i'), a2]);
  return { rows, res };
}
/** The country a text is about (its alpha-2 code, name and centre), or null. The first country named wins. */
export function placeOf(text, index) {
  if (!index) return null;
  const t = String(text ?? ''); let best = null;
  for (const [re, a2] of index.res) {
    const m = re.exec(t); if (!m) continue;
    const at = m.index + m[1].length;
    if (!best || at < best.at) best = { at, a2 };
  }
  if (!best) return null;
  const r = index.rows[best.a2];
  return { cc: best.a2, a3: r.a3 ?? null, country: r.n, lat: r.ll[0], lng: r.ll[1] };
}
/** The same for an ISO 3166-1 alpha-3 code (VIEWS, IMF, Wikidata). */
export function placeOfA3(a3, index) {
  if (!index || !a3) return null;
  for (const [a2, r] of Object.entries(index.rows)) if (r.a3 === a3 && r.ll) return { cc: a2, a3, country: r.n, lat: r.ll[0], lng: r.ll[1] };
  return null;
}

/** One forecast, every field checked. */
export function item(o) {
  const title = str(o.title, 220); if (!title) return null;
  return {
    id: str(o.id, 120) ?? title.slice(0, 80), cat: CATS[o.cat] ? o.cat : 'world', title,
    p: clamp01(num(o.p)), value: str(o.value, 120), when: iso(o.when), src: str(o.src, 30) ?? 'unknown', kind: KINDS[o.kind] ? o.kind : 'official',
    url: httpsUrl(o.url), method: str(o.method, 600), detail: str(o.detail, 600), updated: iso(o.updated),
    lat: num(o.lat), lng: num(o.lng), cc: str(o.cc, 3), coA: str(o.coA, 60), coB: str(o.coB, 60), country: str(o.country, 60), n: num(o.n), vol: num(o.vol),
  };
}
const withPlace = (o, place) => (place ? { ...o, lat: place.lat, lng: place.lng, cc: place.cc, country: place.country } : o);

// ------------------------------------------------------------------ Polymarket (Gamma API)
export const POLY_TAGS = ['geopolitics', 'world', 'economy', 'elections', 'politics'];
export const polymarketUrl = (tag, limit = 40) => `https://gamma-api.polymarket.com/events?active=true&closed=false&archived=false&tag_slug=${encodeURIComponent(tag)}&order=volume&ascending=false&limit=${limit}`;
/** Events → items. A Yes/No market gives one item; an event of several markets (who will win…) gives its two
 * likeliest answers. outcomes and outcomePrices come as JSON strings. Markets under $25,000 traded are left out. */
export function parsePolymarket(events, index, minVol = 25000) {
  const out = [];
  for (const e of Array.isArray(events) ? events : []) {
    const title = str(e?.title, 200); if (!title || isNoise(title)) continue;
    const markets = (e.markets ?? []).filter((m) => m && !m.closed && m.active !== false);
    const rows = markets.map((m) => {
      const outs = parseList(m.outcomes); const prices = parseList(m.outcomePrices).map(num);
      const yes = outs.findIndex((o) => /^yes$/i.test(String(o)));
      return { m, p: yes >= 0 ? prices[yes] : null, vol: num(m.volumeNum) ?? num(m.volume) ?? 0 };
    }).filter((r) => r.p != null && r.p > 0.005 && r.p < 0.995);
    if (!rows.length) continue;
    const vol = num(e.volume) ?? rows.reduce((s, r) => s + r.vol, 0);
    if (vol < minVol) continue;
    const pick = rows.length === 1 ? rows : rows.sort((a, b) => b.p - a.p).slice(0, 2);
    for (const r of pick) {
      const q = rows.length === 1 ? (str(r.m.question, 200) ?? title) : `${title}: ${str(r.m.groupItemTitle, 80) ?? str(r.m.question, 120)}`;
      const place = placeOf(`${title} ${r.m.question ?? ''}`, index);
      const it = item(withPlace({ id: `poly:${r.m.id ?? r.m.slug ?? q}`, cat: categorize(`${title} ${r.m.question ?? ''}`), title: q, p: r.p, when: r.m.endDate ?? e.endDate, src: 'polymarket', kind: 'market', url: e.slug ? `https://polymarket.com/event/${e.slug}` : null, vol }, place));
      if (it) out.push(it);
    }
  }
  return out;
}

// ------------------------------------------------------------------ Manifold
export const manifoldUrl = (topic, limit = 40) => `https://api.manifold.markets/v0/search-markets?term=&filter=open&contractType=BINARY&sort=liquidity&topicSlug=${encodeURIComponent(topic)}&limit=${limit}`;
export const MANIFOLD_TOPICS = ['geopolitics', 'world-default', 'economics-default'];
/** Search results → items. Binary, open, with at least 20 traders. */
export function parseManifold(list, index, minTraders = 20) {
  const out = [];
  for (const m of Array.isArray(list) ? list : []) {
    if (!m || m.isResolved || (m.outcomeType && m.outcomeType !== 'BINARY')) continue;
    const q = str(m.question, 200); if (!q || isNoise(q)) continue;
    const traders = num(m.uniqueBettorCount);
    if (traders != null && traders < minTraders) continue;
    const it = item(withPlace({ id: `manifold:${m.id ?? q}`, cat: categorize(q), title: q, p: num(m.probability), when: m.closeTime, src: 'manifold', kind: 'play', url: m.url, n: traders, vol: num(m.volume), updated: m.lastUpdatedTime }, placeOf(q, index)));
    if (it && it.p != null) out.push(it);
  }
  return out;
}

// ------------------------------------------------------------------ Metaculus
export const metaculusUrl = (limit = 60) => `https://www.metaculus.com/api/posts/?statuses=open&forecast_type=binary&order_by=-hotness&with_cp=true&limit=${limit}`;
/** The community prediction of a binary question: the recency-weighted aggregate's latest centre (or forecast_values[1]). */
export function metaculusP(q) {
  const lt = q?.aggregations?.recency_weighted?.latest ?? q?.aggregations?.unweighted?.latest;
  if (!lt) return null;
  const c = Array.isArray(lt.centers) ? num(lt.centers[0]) : null;
  if (c != null) return c;
  return Array.isArray(lt.forecast_values) ? num(lt.forecast_values[1]) : null;
}
export function parseMetaculus(j, index, minForecasters = 30) {
  const out = [];
  for (const post of j?.results ?? []) {
    const q = post?.question; if (!q || (q.type && q.type !== 'binary')) continue;
    const title = str(post.title ?? q.title, 200); if (!title || isNoise(title)) continue;
    if ((num(post.nr_forecasters) ?? 0) < minForecasters) continue;
    const p = metaculusP(q); if (p == null) continue;
    const it = item(withPlace({ id: `metaculus:${post.id}`, cat: categorize(title), title, p, when: q.scheduled_resolve_time ?? post.scheduled_resolve_time, src: 'metaculus', kind: 'crowd', url: post.id ? `https://www.metaculus.com/questions/${post.id}/` : null, n: num(post.nr_forecasters) }, placeOf(title, index)));
    if (it) out.push(it);
  }
  return out;
}

// ------------------------------------------------------------------ VIEWS conflict forecasts
/** VIEWS counts months from January 1980 = 1. */
export const viewsMonth = (id) => { const k = Number(id) - 1; return `${1980 + Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`; };
/** The country-month file's newest link on the VIEWS data page (it changes every month). */
export function viewsCsvLink(html) {
  const all = [...String(html ?? '').matchAll(/https:\/\/viewsforecasting\.org\/wp-content\/uploads\/[\w/.-]+?_cm\.csv/g)].map((m) => m[0]);
  return all.sort().pop() ?? null;
}
function csvRows(text) {
  const lines = String(text ?? '').split(/\r?\n/).filter((l) => l.trim());
  const split = (l) => { const out = []; let cur = ''; let q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const head = split(lines.shift() ?? '').map((h) => h.trim().toLowerCase());
  return { head, rows: lines.map(split) };
}
/** The country-month CSV → for the first forecast month, each country's chance of 25 or more battle deaths and the
 * expected number. Column names are found by pattern (the file's own codebook names them), state-based violence first. */
export function parseViews(text, index) {
  const { head, rows } = csvRows(text);
  const col = (...res) => { for (const re of res) { const i = head.findIndex((h) => re.test(h)); if (i >= 0) return i; } return -1; };
  const cA3 = col(/^isoab$/, /^iso_?a?3$/, /^isoname$/, /iso/);
  const cName = col(/^name$/, /^country(_name)?$/);
  const cMonth = col(/^month_id$/, /month/);
  const cP = col(/^sb_main_dich$/, /^main_dich$/, /sb.*dich/, /dich/, /^sb.*prob/, /prob/);
  const cMean = col(/^sb_main_mean$/, /^main_mean$/, /^sb.*mean(?!_ln)/, /mean(?!_ln)/);
  const cMeanLn = col(/^sb_main_mean_ln$/, /^main_mean_ln$/, /mean_ln/);
  if (cMonth < 0 || (cP < 0 && cMean < 0 && cMeanLn < 0)) return { month: null, items: [] };
  const first = Math.min(...rows.map((r) => Number(r[cMonth])).filter(Number.isFinite));
  const month = Number.isFinite(first) ? viewsMonth(first) : null;
  const out = [];
  for (const r of rows) {
    if (Number(r[cMonth]) !== first) continue;
    const a3 = cA3 >= 0 ? String(r[cA3]).trim().toUpperCase() : null;
    const place = placeOfA3(a3, index) ?? (cName >= 0 ? placeOf(r[cName], index) : null);
    const p = cP >= 0 ? num(r[cP]) : null;
    const mean = cMean >= 0 ? num(r[cMean]) : cMeanLn >= 0 && num(r[cMeanLn]) != null ? Math.expm1(num(r[cMeanLn])) : null;
    if (!place || (p == null && mean == null)) continue;
    const it = item(withPlace({ id: `views:${place.cc}`, cat: 'conflict', title: `Deadly fighting in ${place.country} in ${monthWord(month)} (25 or more deaths)`, p, value: mean != null ? `about ${Math.round(mean).toLocaleString('en')} deaths expected` : null, when: `${month}-28T00:00:00Z`, src: 'views', kind: 'model', url: 'https://viewsforecasting.org/', method: 'VIEWS fatalities model: an ensemble of machine-learning models trained on Uppsala Conflict Data Program counts since 1989 and conflict history, economy, politics and climate. “Fighting involving the state” is state-based armed conflict, UCDP’s definition.' }, place));
    if (it) out.push(it);
  }
  return { month, items: out.sort((a, b) => (b.p ?? 0) - (a.p ?? 0) || (num(b.value?.match(/[\d,]+/)?.[0]?.replace(/,/g, '')) ?? 0) - (num(a.value?.match(/[\d,]+/)?.[0]?.replace(/,/g, '')) ?? 0)) };
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthWord = (ym) => { const m = /^(\d{4})-(\d{2})/.exec(ym ?? ''); return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : 'next month'; };

// ------------------------------------------------------------------ IMF World Economic Outlook
export const IMF_INDICATORS = { NGDP_RPCH: 'growth', PCPIPCH: 'inflation' };
export const imfUrl = (ind, years) => `https://www.imf.org/external/datamapper/api/v1/${ind}?periods=${years.join(',')}`;
export const G20 = ['USA', 'CHN', 'JPN', 'DEU', 'IND', 'GBR', 'FRA', 'ITA', 'BRA', 'CAN', 'RUS', 'KOR', 'AUS', 'MEX', 'IDN', 'TUR', 'SAU', 'ARG', 'ZAF'];
/** The DataMapper answers { values: { NGDP_RPCH: { USA: { "2027": 2.1 } } } }. Kept: the world, the G20, every country
 * the IMF expects to shrink, and every country with inflation over 25 %. */
export function parseImf(growth, inflation, year, index) {
  const G = growth?.values?.NGDP_RPCH ?? {}; const I = inflation?.values?.PCPIPCH ?? {};
  const y = String(year); const out = [];
  const at = (tbl, a3) => num(tbl?.[a3]?.[y]);
  const world = at(G, 'W00') ?? at(G, 'WEOWORLD');
  const method = 'IMF staff projections in the World Economic Outlook (published in April and October, updated in January and July), country by country, assuming today’s policies stay as announced.';
  if (world != null) out.push(item({ id: `imf:world:${y}`, cat: 'economy', title: `The world economy grows ${world.toFixed(1)} % in ${y}`, value: `${world.toFixed(1)} % growth`, when: `${y}-12-31T00:00:00Z`, src: 'imf', kind: 'official', url: 'https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/WEOWORLD', method }));
  const seen = new Set();
  for (const a3 of Object.keys(G)) {
    const place = placeOfA3(a3, index); if (!place) continue;
    const g = at(G, a3); const inf = at(I, a3);
    const keep = G20.includes(a3) || (g != null && g < 0) || (inf != null && inf > 25);
    if (!keep || g == null || seen.has(a3)) continue; seen.add(a3);
    const shrink = g < 0;
    const title = shrink ? `${place.country}’s economy shrinks ${Math.abs(g).toFixed(1)} % in ${y}` : `${place.country}’s economy grows ${g.toFixed(1)} % in ${y}`;
    out.push(item(withPlace({ id: `imf:${a3}:${y}`, cat: 'economy', title, value: `${g >= 0 ? '+' : ''}${g.toFixed(1)} % growth${inf != null ? `, prices up ${inf.toFixed(1)} %` : ''}`, when: `${y}-12-31T00:00:00Z`, src: 'imf', kind: 'official', url: `https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/${a3}`, method, detail: inf != null && inf > 25 ? `High inflation: the IMF expects prices to rise ${inf.toFixed(0)} % over the year.` : null }, place)));
  }
  return out.filter(Boolean);
}

// ------------------------------------------------------------------ elections (Wikidata)
/** Elections and referendums on a national scale in the next 13 months, with the country's ISO code. */
export function electionsQuery(now = Date.now()) {
  const a = new Date(now).toISOString().slice(0, 10); const b = new Date(now + 400 * 86400000).toISOString().slice(0, 10);
  return `SELECT ?e ?eLabel ?date ?iso WHERE {
  ?e wdt:P585 ?date.
  FILTER(?date >= "${a}T00:00:00Z"^^xsd:dateTime && ?date < "${b}T00:00:00Z"^^xsd:dateTime)
  VALUES ?root { wd:Q40231 wd:Q43109 }
  ?e wdt:P31/wdt:P279* ?root; wdt:P17 ?c. ?c wdt:P298 ?iso.
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} ORDER BY ?date LIMIT 300`;
}
export const wikidataUrl = (q) => `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`;
const LOCAL = /\b(municipal|local|mayoral|city council|regional|provincial|state election|gubernatorial|by-election|primary|primaries|county|district|cantonal|prefectural|autonomous community|landtag|council)\b/i;
export function parseElections(j, index) {
  const out = []; const seen = new Set();
  for (const b of j?.results?.bindings ?? []) {
    const label = str(b.eLabel?.value, 160); const a3 = b.iso?.value; const when = iso(b.date?.value);
    if (!label || !when || /^Q\d+$/.test(label) || LOCAL.test(label)) continue;
    const key = `${a3}:${when.slice(0, 10)}`; if (seen.has(key)) continue; seen.add(key);
    const place = placeOfA3(a3, index);
    const qid = String(b.e?.value ?? '').split('/').pop();
    const it = item(withPlace({ id: `wd:${qid}`, cat: 'politics', title: label, when, src: 'wikidata', kind: 'scheduled', url: /^Q\d+$/.test(qid) ? `https://www.wikidata.org/wiki/${qid}` : null }, place));
    if (it) out.push(it);
  }
  return out;
}

// ------------------------------------------------------------------ NOAA space weather
export const SWPC_SCALES = 'https://services.swpc.noaa.gov/products/noaa-scales.json';
export const SWPC_GEOMAG = 'https://services.swpc.noaa.gov/text/3-day-geomag-forecast.txt';
/** noaa-scales.json days 1 to 3: the chance of radio blackouts (R1–R2 minor, R3+ major) and a solar radiation storm (S1+). */
export function parseScales(j, now = Date.now()) {
  const out = [];
  for (const d of ['1', '2', '3']) {
    const x = j?.[d]; if (!x) continue;
    const day = iso(`${x.DateStamp}T12:00:00Z`) ?? iso(now + Number(d) * 86400000);
    const rMin = num(x.R?.MinorProb); const rMaj = num(x.R?.MajorProb); const s = num(x.S?.Prob);
    const url = 'https://www.swpc.noaa.gov/noaa-scales-explanation';
    const method = 'NOAA Space Weather Prediction Center forecasters, from the Sun’s active regions, their flare history and the solar wind.';
    if (d === '1' || (rMaj ?? 0) >= 10) {
      if (rMin != null) out.push(item({ id: `swpc:r:${d}`, cat: 'space', title: `Radio blackout from a solar flare (R1 or more), ${dayWord(day)}`, p: (rMin + (rMaj ?? 0)) / 100, when: day, src: 'swpc', kind: 'official', url, method, detail: 'R1 and R2: short-wave radio fades on the sunlit side for minutes to an hour. R3 and above: wide blackouts of an hour or more.' }));
      if (s != null) out.push(item({ id: `swpc:s:${d}`, cat: 'space', title: `Solar radiation storm (S1 or more), ${dayWord(day)}`, p: s / 100, when: day, src: 'swpc', kind: 'official', url, method, detail: 'Energetic protons from the Sun: radio trouble over the poles, extra dose for astronauts and on polar flights.' }));
    }
  }
  return out.filter(Boolean);
}
/** The 3-day geomagnetic text: "Minor storm 10/05/05" style lines (middle latitudes first) → chance of a G1+ storm. */
export function parseGeomag(text, now = Date.now()) {
  const t = String(text ?? '');
  const row = (label) => { const m = new RegExp(`^\\s*${label}\\s+(\\d+)\\s*/\\s*(\\d+)\\s*/\\s*(\\d+)`, 'im').exec(t); return m ? m.slice(1, 4).map(Number) : null; };
  const minor = row('Minor storm'); const mod = row('Moderate storm'); const strong = row('Strong-Extreme storm');
  if (!minor) return [];
  const out = [];
  for (let i = 0; i < 3; i++) {
    const day = iso(new Date(now).setUTCHours(12, 0, 0, 0) + (i + 1) * 86400000);
    const p = (minor[i] + (mod?.[i] ?? 0) + (strong?.[i] ?? 0)) / 100;
    if (i > 0 && p < 0.1) continue;
    out.push(item({ id: `swpc:g:${i + 1}`, cat: 'space', title: `Geomagnetic storm (G1 or more, aurora further from the poles), ${dayWord(day)}`, p, when: day, src: 'swpc', kind: 'official', url: 'https://www.swpc.noaa.gov/products/3-day-forecast', method: 'NOAA SWPC’s 3-day geomagnetic forecast for middle latitudes: minor, moderate and strong-to-extreme storm chances added up.', detail: strong?.[i] ? `Chance of a strong or extreme storm (G4–G5): ${strong[i]} %.` : null }));
  }
  return out.filter(Boolean);
}
export const dayWord = (isoDay) => { const d = new Date(isoDay ?? ''); return Number.isNaN(d.getTime()) ? 'soon' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };

// ------------------------------------------------------------------ hurricanes (NHC, from the live-data nhc.json)
const SSHWS = [[137, 5], [113, 4], [96, 3], [83, 2], [64, 1]];
export const stormCat = (kt) => { for (const [min, c] of SSHWS) if (kt >= min) return c; return 0; };
export function parseStorms(storms, now = Date.now()) {
  const out = [];
  for (const s of Array.isArray(storms) ? storms : []) {
    const pts = (s.points ?? []).filter((p) => p.tau > 0 && p.windKt != null);
    if (!pts.length) continue;
    const peak = pts.reduce((a, b) => (b.windKt > a.windKt ? b : a));
    const c = stormCat(peak.windKt); const now0 = stormCat(s.windKt ?? 0);
    const what = c ? `a category ${c} hurricane` : peak.windKt >= 34 ? 'a tropical storm' : 'a tropical depression';
    const title = `${s.name} peaks as ${what} (${peak.windKt} knots) in about ${Math.round(peak.tau / 24) || 1} day${Math.round(peak.tau / 24) === 1 ? '' : 's'}`;
    out.push(item({ id: `nhc:${s.id}`, cat: 'hazards', title, value: `${s.windKt ?? '?'} → ${peak.windKt} knots`, when: iso(now + peak.tau * 3600000), src: 'nhc', kind: 'official', url: s.url ?? 'https://www.nhc.noaa.gov/', lat: peak.lat, lng: peak.lng, method: 'US National Hurricane Center forecast advisory: the official track and intensity for the next 5 days. Its average 3-day track error is about 140 km (2019–2023).', detail: c > now0 ? `Strengthening: category ${now0 || 'below 1'} now.` : null }));
  }
  return out.filter(Boolean);
}

// ------------------------------------------------------------------ launches (The Space Devs, live-data launches-upcoming.json)
export function parseLaunches(j, now = Date.now(), days = 14) {
  const out = [];
  for (const l of j?.results ?? []) {
    const t = Date.parse(l.net ?? ''); if (!Number.isFinite(t) || t < now || t > now + days * 86400000) continue;
    const p = num(l.probability); const pad = l.pad ?? {};
    const it = item({ id: `ll2:${l.id}`, cat: 'space', title: `${str(l.name, 120)} lifts off from ${str(pad.location?.name, 80) ?? 'its pad'}`, p: p != null && p >= 0 ? p / 100 : null, when: l.net, src: 'launchlib', kind: 'official', url: null, lat: num(pad.latitude), lng: num(pad.longitude), method: p != null && p >= 0 ? 'The launch range’s weather officer’s chance that the weather allows the launch (the “go” chance), as The Space Devs carry it. Rockets also slip for technical reasons, which this does not count.' : 'The provider’s target date; launches often slip.', detail: str(l.status?.name, 60) });
    if (it) out.push(it);
  }
  return out;
}

// ------------------------------------------------------------------ aftershocks: the Atlas's own estimate
// Reasenberg and Jones (1989) generic parameters (a = −1.67, b = 0.91, p = 1.08, c = 0.05 days): the rate of
// aftershocks of magnitude M or more, t days after a mainshock of magnitude Mm, is 10^(a + b (Mm − M)) (t + c)^−p.
// The expected number in a window [t1, t2] is its integral; the chance of at least one is 1 − e^(−N).
export const RJ = { a: -1.67, b: 0.91, p: 1.08, c: 0.05 };
export function aftershockN(Mm, M, t1, t2, k = RJ) {
  const amp = 10 ** (k.a + k.b * (Mm - M));
  const I = k.p === 1 ? Math.log((t2 + k.c) / (t1 + k.c)) : ((t2 + k.c) ** (1 - k.p) - (t1 + k.c) ** (1 - k.p)) / (1 - k.p);
  return amp * I;
}
export const aftershockP = (Mm, M, t1, t2, k = RJ) => 1 - Math.exp(-aftershockN(Mm, M, t1, t2, k));
/** USGS features (M6+ in the last 30 days) → the chance of an M5+ (and of a bigger quake) in the next 7 days. */
export function parseAftershocks(features, now = Date.now(), days = 7) {
  const out = [];
  for (const f of Array.isArray(features) ? features : []) {
    const Mm = num(f?.properties?.mag); const t = num(f?.properties?.time); const c = f?.geometry?.coordinates;
    if (Mm == null || Mm < 6 || t == null || !Array.isArray(c)) continue;
    const t1 = (now - t) / 86400000; if (t1 < 0 || t1 > 30) continue;
    const M = Mm >= 7 ? 6 : 5;
    const p = aftershockP(Mm, M, t1, t1 + days); const big = aftershockP(Mm, Mm, t1, t1 + days);
    const place = str(f.properties.place, 120) ?? 'the epicentre';
    out.push(item({ id: `as:${f.id}`, cat: 'hazards', title: `An aftershock of M${M} or more after the M${Mm.toFixed(1)} earthquake (${place}) in the next ${days} days`, p, when: iso(now + days * 86400000), src: 'rj1989', kind: 'estimate', url: httpsUrl(f.properties.url), lat: c[1], lng: c[0], method: `Reasenberg and Jones (1989) generic model (a = −1.67, b = 0.91, p = 1.08, c = 0.05 days) for an M${Mm.toFixed(1)} mainshock ${t1.toFixed(1)} days ago. USGS publishes its own, regionally tuned forecast on the quake’s page, which is the one to use.`, detail: `Chance of a quake bigger than the M${Mm.toFixed(1)} in the same ${days} days: ${pct(big)}.` }));
  }
  return out.filter(Boolean);
}

// ------------------------------------------------------------------ putting it together
export const pct = (p) => (p == null ? '—' : p < 0.01 ? '<1 %' : p > 0.99 ? '>99 %' : `${Math.round(p * 100)} %`);
/** In words, as forecasters say it (after the US intelligence community's words of estimative probability, ICD 203). */
export function oddsWord(p) {
  if (p == null) return '';
  if (p < 0.05) return 'almost no chance'; if (p < 0.2) return 'very unlikely'; if (p < 0.45) return 'unlikely';
  if (p < 0.55) return 'roughly even'; if (p < 0.8) return 'likely'; if (p < 0.95) return 'very likely'; return 'almost certain';
}
/** Drop past items and duplicates (the same question on two sites stays twice only if the titles differ), sort. */
export function merge(lists, now = Date.now()) {
  const seen = new Set(); const all = [];
  for (const it of lists.flat()) {
    if (!it) continue;
    const w = it.when ? Date.parse(it.when) : null;
    if (w != null && w < now - 86400000 && it.kind !== 'model') continue;
    const k = it.id; if (seen.has(k)) continue; seen.add(k); all.push(it);
  }
  return all;
}
/** The order of the kinds in the Top view: a briefing reads conflict first and space weather last. */
export const CAT_ORDER = ['conflict', 'politics', 'economy', 'hazards', 'business', 'world', 'space'];
/** Sort: 'top' (by kind, then likeliest), 'soon' (soonest first, undated last), 'likely', 'big' (traded, traders). */
export function sortItems(items, how = 'top') {
  const t = (x) => (x.when ? Date.parse(x.when) : Infinity);
  const a = [...items];
  if (how === 'top') { a.sort((x, y) => CAT_ORDER.indexOf(x.cat) - CAT_ORDER.indexOf(y.cat) || (y.p ?? -1) - (x.p ?? -1) || t(x) - t(y)); return a; }
  if (how === 'likely') a.sort((x, y) => (y.p ?? -1) - (x.p ?? -1) || t(x) - t(y));
  else if (how === 'big') a.sort((x, y) => (y.vol ?? y.n ?? 0) - (x.vol ?? x.n ?? 0) || t(x) - t(y));
  else a.sort((x, y) => t(x) - t(y) || (y.p ?? 0) - (x.p ?? 0));
  return a;
}
/** Counts by category, for the chips. */
export const countBy = (items) => items.reduce((m, it) => { m[it.cat] = (m[it.cat] ?? 0) + 1; return m; }, {});
