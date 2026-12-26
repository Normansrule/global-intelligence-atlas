// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.46: the sums behind "Where was this?", kept apart from the page so they can be tested.
// Every clue narrows a list of countries (data/wherewas.json). A clue that fits a country keeps its weight; one that
// does not divides it by 25 rather than ruling it out, because any single clue can be wrong (a car imported from
// Japan, a camera clock left on home time, a foreign shop sign). The weights are then shared out to add up to 1.

/** Which writing systems appear in a piece of text (Latin left out: it is used everywhere). */
/** @type {[string, number, number][]} */
const RANGES = [
  ['Cyrillic', 0x0400, 0x052f], ['Greek', 0x0370, 0x03ff], ['Armenian', 0x0530, 0x058f], ['Hebrew', 0x0590, 0x05ff],
  ['Arabic', 0x0600, 0x06ff], ['Arabic', 0x0750, 0x077f], ['Thaana', 0x0780, 0x07bf], ['Devanagari', 0x0900, 0x097f],
  ['Bengali', 0x0980, 0x09ff], ['Gurmukhi', 0x0a00, 0x0a7f], ['Gujarati', 0x0a80, 0x0aff], ['Tamil', 0x0b80, 0x0bff],
  ['Telugu', 0x0c00, 0x0c7f], ['Kannada', 0x0c80, 0x0cff], ['Malayalam', 0x0d00, 0x0d7f], ['Sinhala', 0x0d80, 0x0dff],
  ['Thai', 0x0e00, 0x0e7f], ['Lao', 0x0e80, 0x0eff], ['Tibetan', 0x0f00, 0x0fff], ['Myanmar', 0x1000, 0x109f],
  ['Georgian', 0x10a0, 0x10ff], ['Hangul', 0x1100, 0x11ff], ['Ethiopic', 0x1200, 0x139f], ['Khmer', 0x1780, 0x17ff],
  ['Mongolian', 0x1800, 0x18af], ['Tifinagh', 0x2d30, 0x2d7f], ['Kana', 0x3040, 0x30ff], ['Han', 0x3400, 0x9fff],
  ['Hangul', 0xac00, 0xd7af],
];
export function scriptsOf(text) {
  const n = new Map();
  for (const ch of String(text ?? '')) { const c = ch.codePointAt(0); const r = RANGES.find(([, a, b]) => c >= a && c <= b); if (r) n.set(r[0], (n.get(r[0]) ?? 0) + 1); }
  // Japanese mixes Han with kana; Han alone points to Chinese first
  return [...n.keys()];
}

// Common short words that give a Latin-script language away (a few dozen each is enough for a sign or a sentence).
const WORDS = {
  en: 'the and of to in is for on with this that you are from at by street road open closed exit no',
  es: 'el la los las de del y que en por para con una calle salida cerrado abierto no se',
  pt: 'o a os as de do da dos das e que em para com uma rua saída fechado aberto não',
  fr: 'le la les des du de et que en pour avec une rue sortie fermé ouvert ne pas est',
  de: 'der die das und ist nicht mit für auf ein eine straße ausgang geschlossen geöffnet zu von',
  it: 'il lo la gli le di del della e che per con una via uscita chiuso aperto non è',
  nl: 'de het een en van in is niet met voor op straat uitgang gesloten open zijn',
  sv: 'och att det som en på är för med inte gata utgång stängt öppet till av',
  no: 'og det som en på er for med ikke gate utgang stengt åpent til av',
  da: 'og det som en på er for med ikke gade udgang lukket åben til af',
  fi: 'ja on ei se että kanssa katu uloskäynti suljettu avoinna tai',
  pl: 'i w na z nie jest się do że ulica wyjście zamknięte otwarte dla',
  cs: 'a v na se je není že do ulice východ zavřeno otevřeno pro',
  tr: 've bir bu için ile değil da de sokak cadde çıkış kapalı açık',
  id: 'dan yang di ke dari ini itu tidak untuk dengan jalan keluar tutup buka',
  vi: 'và của là không có cho với đường lối ra đóng mở này một',
  ro: 'și în de la cu nu este pe pentru strada ieșire închis deschis',
  hu: 'és a az nem van egy hogy utca kijárat zárva nyitva',
};
const WORDSETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));
/** The likeliest Latin-script language of a text, or null: [{ lang, hits }] best first. */
export function latinLangs(text) {
  const toks = String(text ?? '').toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  if (!toks.length) return [];
  return Object.entries(WORDSETS).map(([lang, s]) => ({ lang, hits: toks.filter((t) => s.has(t)).length })).filter((r) => r.hits > 0).sort((a, b) => b.hits - a.hits);
}

/** "+09:00" / "-05:30" → hours, or null. */
export function offsetHours(s) {
  const m = /^([+-])(\d{1,2}):?(\d{2})?$/.exec(String(s ?? '').trim()); if (!m) return null;
  return (m[1] === '-' ? -1 : 1) * (+m[2] + (+(m[3] ?? 0)) / 60);
}

/** A position written in ISO 6709 ("+35.6895+139.6917+040.000/"), as phones store it in videos and voice memos. */
export function iso6709(s) {
  const m = /([+-]\d{1,2}(?:\.\d+)?)([+-]\d{1,3}(?:\.\d+)?)([+-]\d+(?:\.\d+)?)?\/?/.exec(String(s ?? ''));
  if (!m) return null; const lat = +m[1]; const lng = +m[2];
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || (lat === 0 && lng === 0)) return null;
  return { lat, lng, alt: m[3] != null ? +m[3] : null };
}
/** The recording place in an MP4 / M4A / MOV file (the '©xyz' atom, or Apple's location.ISO6709 key), or null. */
export function mp4Location(buf) {
  const b = new Uint8Array(buf); const n = Math.min(b.length, 64 * 1024 * 1024);
  const text = (i, len) => { let s = ''; for (let k = i; k < Math.min(n, i + len); k++) s += String.fromCharCode(b[k]); return s; };
  for (let i = 0; i + 8 < n; i++) {
    if (b[i] === 0xa9 && b[i + 1] === 0x78 && b[i + 2] === 0x79 && b[i + 3] === 0x7a) { const r = iso6709(text(i + 8, 40)); if (r) return { ...r, how: '©xyz' }; }
    if (b[i] === 0x49 && b[i + 1] === 0x53 && b[i + 2] === 0x4f && text(i, 8) === 'ISO6709') {
      // the value follows in the 'ilst' list, a little further on; read the next position-shaped string
      const r = iso6709(text(i + 7, 600).replace(/[^+\-0-9./]/g, ' ').split(' ').find((t) => /^[+-]\d/.test(t)) ?? ''); if (r) return { ...r, how: 'ISO6709' };
    }
  }
  return null;
}

/** Strength of a sine at frequency f in samples (Goertzel's algorithm), as power per sample. */
export function goertzel(x, rate, f) {
  const w = (2 * Math.PI * f) / rate; const c = 2 * Math.cos(w); let s1 = 0; let s2 = 0;
  for (let i = 0; i < x.length; i++) { const s = x[i] + c * s1 - s2; s2 = s1; s1 = s; }
  return (s1 * s1 + s2 * s2 - c * s1 * s2) / x.length;
}
/**
 * Mains hum: electricity grids run at 50 or 60 Hz and recordings near wiring pick up a faint hum at that frequency
 * and its multiples. Compares the energy at 50/100/150 Hz with 60/120/180 Hz, each against its neighbours.
 * Returns { hz: 50 | 60 | null, ratio, s50, s60 }; null when neither stands out (no hum, or too much other sound).
 */
export function mainsHum(x, rate) {
  if (!x?.length || rate < 400) return { hz: null, ratio: 1, s50: 0, s60: 0 };
  const peak = (f) => { const p = goertzel(x, rate, f); const bg = (goertzel(x, rate, f - 4) + goertzel(x, rate, f + 4) + goertzel(x, rate, f - 7) + goertzel(x, rate, f + 7)) / 4; return p / (bg + 1e-12); };
  const s50 = (peak(50) + peak(100) + peak(150)) / 3; const s60 = (peak(60) + peak(120) + peak(180)) / 3;
  const ratio = Math.max(s50, s60) / (Math.min(s50, s60) + 1e-9);
  const hz = Math.max(s50, s60) > 6 && ratio > 3 ? (s50 > s60 ? 50 : 60) : null;
  return { hz, ratio, s50, s60 };
}

const MISS = 1 / 25;
/**
 * Rank countries by the clues. `clues` may hold: drive 'L'|'R'; hz 50|60; tz hours (the camera's offset from UTC,
 * daylight saving allowed); scripts [names]; langs [codes]; ai { cc: probability } (the photo model);
 * scenes [{ set: Set of cc }] (v2.54: sounds that point to a part of the world).
 * Returns { ranked: [{ cc, p, why }], used: [clue names] }.
 */
export function rankCountries(C, clues = {}) {
  const used = [];
  const rows = Object.entries(C).map(([cc, c]) => ({ cc, w: 1, why: [] }));
  const apply = (name, fits, miss = MISS) => { used.push(name); for (const r of rows) { const ok = fits(C[r.cc], r.cc); if (ok === null) continue; r.w *= ok ? 1 : miss; if (ok) r.why.push(name); } };
  if (clues.drive === 'L' || clues.drive === 'R') apply('drive', (c) => c.d === clues.drive);
  if (clues.hz === 50 || clues.hz === 60) apply('hz', (c) => c.hz.includes(clues.hz));
  if (Number.isFinite(clues.tz)) apply('tz', (c) => clues.tz >= c.tz[0] - 0.01 && clues.tz <= c.tz[1] + 1.01);
  if (clues.scripts?.length) apply('script', (c) => clues.scripts.every((s) => c.s.includes(s)));
  if (clues.langs?.length) apply('lang', (c) => clues.langs.some((l) => c.l.includes(l)));
  // v2.54: sounds the AI heard that point to a part of the world (a call to prayer, rainforest); weaker than a clue
  // you can check yourself, so a miss divides by 6 rather than 25
  for (const sc of clues.scenes ?? []) if (sc?.set?.size) apply('scene', (c, cc) => sc.set.has(cc), 1 / 6);
  // v2.60: what the photo model saw (snow, palms, a script on a sign, the side of the road); soft like the sounds
  for (const lk of clues.looks ?? []) if (lk?.set?.size) apply('look', (c, cc) => lk.set.has(cc), lk.miss ?? 1 / 6);
  if (clues.ai && Object.keys(clues.ai).length) { used.push('ai'); for (const r of rows) { const p = clues.ai[r.cc] ?? 0; r.w *= 0.02 + p; if (p > 0.05) r.why.push('ai'); } }
  const sum = rows.reduce((a, r) => a + r.w, 0) || 1;
  const ranked = rows.map((r) => ({ cc: r.cc, p: r.w / sum, why: r.why })).sort((a, b) => b.p - a.p || a.cc.localeCompare(b.cc));
  return { ranked, used };
}

/** How sure, in words, from the top share and how many countries still fit every clue. */
export function confidence(ranked, used) {
  if (!used.length) return { word: 'No clues yet', level: 0 };
  const top = ranked[0]?.p ?? 0; const fit = ranked.filter((r) => r.why.length === used.length).length;
  if (top >= 0.6 || (fit === 1 && used.length >= 2 && ranked[0].why.length === used.length)) return { word: 'Likely', level: 3, fit };
  if (top >= 0.25) return { word: 'Possible', level: 2, fit };
  return { word: fit > 1 ? `One of ${fit} countries` : 'A wide guess', level: 1, fit };
}

/** The longitudes a UTC offset roughly covers (15° per hour, with a half-zone's slack each side), for the globe. */
export const offsetBand = (h) => [Math.max(-180, h * 15 - 15), Math.min(180, h * 15 + 15)];

/** Languages Whisper names, to the codes in data/wherewas.json (they are the same ISO 639-1 codes, bar a few). */
export const whisperLang = (code) => ({ jw: 'id', haw: 'en', yue: 'zh', nn: 'no', nb: 'no' }[code] ?? code);

// v2.54 ---------------------------------------------------------------------------------------------------------------
/** Countries where most people are Muslim (over 50 %), from Pew Research Center (2011) "The Future of the Global
 *  Muslim Population", Appendix A. A call to prayer can be heard in many other places too, so it is a soft clue. */
export const MUSLIM_MAJORITY = new Set('AF AL DZ AZ BH BD BN BF TD KM DJ EG GM GN ID IR IQ JO KZ XK KW KG LB LY MY MV ML MR MA NE OM PK PS QA SA SN SL SO SD SY TJ TN TR TM AE UZ EH YE'.split(' '));
/** What the sound model is asked about. Most describe the scene only; three point to parts of the world. */
/** Where howler monkeys (genus Alouatta) live: southern Mexico to northern Argentina (IUCN Red List range maps). */
export const HOWLER = new Set('MX GT BZ HN SV NI CR PA CO VE GY SR GF EC PE BO BR PY AR TT'.split(' '));
export const SCENES = [
  { label: 'the Islamic call to prayer (adhan) from a mosque', say: 'a call to prayer', where: (c, cc) => MUSLIM_MAJORITY.has(cc), note: 'countries where most people are Muslim' },
  { label: 'tropical rainforest with birds, frogs and insects', say: 'tropical rainforest', where: (c) => Math.abs(c.c?.[0] ?? c.p[0]) <= 23.44, note: 'countries in the tropics' },
  { label: 'snow, ice and cold arctic wind', say: 'snow and cold wind', where: (c) => Math.abs(c.c?.[0] ?? c.p[0]) >= 40, note: 'countries far from the equator' },
  // v2.61 animals whose calls are heard only in one part of the world (ranges from the IUCN Red List)
  { label: 'a kookaburra laughing', say: 'a kookaburra', where: (c, cc) => cc === 'AU' || cc === 'PG', note: 'Australia (and New Guinea)' },
  { label: 'howler monkeys roaring in a forest', say: 'howler monkeys', where: (c, cc) => HOWLER.has(cc), note: 'Central and South America' },
  { label: 'a loud chorus of cicadas in summer heat', say: 'cicadas', where: (c) => Math.abs(c.c?.[0] ?? c.p[0]) <= 42, note: 'warm countries (nearer the equator than 42°)' },
  // v2.61 recordings that say nothing about a place: turned away when the model is sure
  { label: 'electronic beeps or a test tone', say: 'beeps or a test tone', reject: true },
  { label: 'music from a studio recording with no background', say: 'a studio music recording', reject: true },
  { label: 'church bells ringing', say: 'church bells' },
  { label: 'a train or metro station announcement', say: 'a station announcement' },
  { label: 'busy city street traffic with car horns', say: 'city traffic' },
  { label: 'people talking in a crowd or a market', say: 'a crowd' },
  { label: 'ocean waves on a beach', say: 'the sea' },
  { label: 'birds singing in a quiet countryside', say: 'birdsong' },
  { label: 'rain and thunder', say: 'rain' },
  { label: 'music playing', say: 'music' },
  { label: 'one person speaking clearly', say: 'someone speaking' },
];
/** Sound model scores [{ label, p }] → the scene clues to use: only a sound that clearly stands out (p ≥ 0.6; speech alone scored 0.3 for a call to prayer in tests) and
 *  points somewhere becomes a clue. Returns { heard: [{ say, p }], scenes: [{ set, say, note }] }. */
export function sceneClues(scores, C, min = 0.6) {
  const heard = []; const scenes = [];
  for (const s of scores ?? []) {
    const sc = SCENES.find((x) => x.label === s.label); if (!sc || !(s.p > 0.08)) continue;
    heard.push({ say: sc.say, p: s.p });
    if (sc.reject) continue;
    if (sc.where && s.p >= min) scenes.push({ set: new Set(Object.keys(C).filter((cc) => sc.where(C[cc], cc))), say: sc.say, note: sc.note });
  }
  // v2.61 a sound that says nothing about a place, when the model is sure of it (and it is the loudest thing heard)
  const top = [...(scores ?? [])].sort((a, b) => b.p - a.p)[0]; const sc = top && SCENES.find((x) => x.label === top.label);
  const reject = sc?.reject && top.p >= 0.75 ? { say: sc.say, p: top.p } : null;
  return { heard: heard.slice(0, 3), scenes, reject };
}

/** The cities to compare a photo with: for each of the likeliest countries, its capital and largest places
 *  (data/cities.json rows [name, lat, lon, pop, capital, cc, region]). Labels are "City, Country". */
export function cityCandidates(rows, top, names, perCountry = 12) {
  const out = [];
  for (const cc of top) {
    const mine = rows.filter((r) => r[5] === cc).sort((a, b) => (b[4] - a[4]) || (b[3] - a[3])).slice(0, perCountry);
    for (const r of mine) out.push({ key: `${cc}|${r[0]}`, label: `${r[0]}, ${names[cc] ?? cc}`, cc, name: r[0], lat: r[1], lng: r[2] });
  }
  // the same label twice (two places of one name) would merge their scores; keep the larger
  const seen = new Set(); return out.filter((c) => (seen.has(c.label) ? false : seen.add(c.label)));
}
/** Country shares × city shares within each country → the likeliest places, best first. */
export function rankPlaces(countryP, cityShares, cands) {
  const byCc = {}; for (const c of cands) { const s = cityShares[c.key] ?? 0; (byCc[c.cc] ??= []).push([c, s]); }
  const out = [];
  for (const [cc, list] of Object.entries(byCc)) { const tot = list.reduce((a, l) => a + l[1], 0) || 1; for (const [c, s] of list) out.push({ ...c, p: (countryP[cc] ?? 0) * (s / tot) }); }
  return out.sort((a, b) => b.p - a.p);
}

// v2.60 ---------------------------------------------------------------------------------------------------------------
/** Countries that are mostly desert or steppe (Köppen B climates over most of the land), after Beck et al. (2018)
 *  "Present and future Köppen-Geiger climate classification maps at 1-km resolution". Rounded by eye: a judgement. */
export const ARID = new Set('DZ EG LY SA AE OM YE QA KW BH IQ JO SY IR AF PK TM UZ KZ MN NE ML MR TD SD ER DJ SO EH NA BW AU IL PS MA TN'.split(' '));
const lat = (c) => c.c?.[0] ?? c.p[0];
const script = (name) => (c) => c.s.includes(name);
/** What the photo model is asked to look for, a group at a time (the shares within a group add up to 1). Each label
 *  either points to the countries it fits or (null) just describes the scene, so a scene with none of them stays neutral. */
/** v2.61 What kind of picture it is, asked first: pictures of these kinds say nothing about where on Earth. */
export const KINDS = [
  ['a photo taken outdoors of a street, buildings or a landscape', false, 'a place outdoors'],
  ['a photo taken indoors in a room', false, 'a room indoors'],
  ['a screenshot of a computer screen or a phone app', true, 'a screenshot'],
  ['a scanned page of text or a document', true, 'a page of text'],
  ['a drawing, cartoon, logo or diagram', true, 'a drawing or diagram'],
  ['a close-up selfie of a face filling the picture', true, 'a close-up of a face'],
  ['a close-up of a plate of food', true, 'a close-up of food'],
];
/** Photo model shares over KINDS → { kind, p, reject } (reject when the no-place kinds together reach 75 %). */
export function pictureKind(scores) {
  const by = new Map((scores ?? []).map((s) => [s.label, s.p])); let no = 0; let best = null;
  for (const [label, bad, say] of KINDS) { const p = by.get(label) ?? 0; if (bad) no += p; if (!best || p > best.p) best = { say, p, bad }; }
  return { kind: best?.say ?? null, p: best?.p ?? 0, reject: !!best?.bad && no >= 0.75, noPlace: no };
}
export const LOOKS = [
  { key: 'drive', min: 0.7, miss: 1 / 4, labels: [
    ['cars driving on the right-hand side of the road', (c) => c.d === 'R', 'traffic on the right', 'countries that drive on the right'],
    ['cars driving on the left-hand side of the road', (c) => c.d === 'L', 'traffic on the left', 'countries that drive on the left'],
    ['a place with no road or cars', null, 'no traffic'] ] },
  { key: 'script', min: 0.5, miss: 1 / 6, labels: [
    ['a sign written in the Latin alphabet', null, 'Latin letters'],
    ['a sign written in Cyrillic letters', script('Cyrillic'), 'Cyrillic writing', 'countries that write in Cyrillic'],
    ['a sign written in Arabic script', script('Arabic'), 'Arabic writing', 'countries that write in Arabic script'],
    ['a sign written in Chinese characters', script('Han'), 'Chinese characters', 'countries that write in Chinese characters'],
    ['a sign written in Japanese', script('Kana'), 'Japanese writing', 'Japan'],
    ['a sign written in Korean Hangul', script('Hangul'), 'Korean writing', 'the Koreas'],
    ['a sign written in Devanagari script', script('Devanagari'), 'Devanagari writing', 'India and Nepal'],
    ['a sign written in Thai script', script('Thai'), 'Thai writing', 'Thailand'],
    ['a sign written in Hebrew', script('Hebrew'), 'Hebrew writing', 'Israel'],
    ['a sign written in Greek letters', script('Greek'), 'Greek writing', 'Greece and Cyprus'],
    ['a sign written in Georgian script', script('Georgian'), 'Georgian writing', 'Georgia'],
    ['a sign written in Ethiopic script', script('Ethiopic'), 'Ethiopic writing', 'Ethiopia and Eritrea'],
    ['a scene with no writing', null, 'no writing'] ] },
  { key: 'land', min: 0.5, miss: 1 / 6, labels: [
    ['snow on the ground', (c) => Math.abs(lat(c)) >= 33, 'snow', 'countries far from the equator'],
    ['tropical palm trees and lush jungle', (c) => Math.abs(lat(c)) <= 26, 'tropical plants', 'countries in or near the tropics'],
    ['a dry, sandy or rocky desert', (c, cc) => ARID.has(cc), 'desert', 'mostly dry countries'],
    ['green fields and leafy trees', null, 'green fields'],
    ['a busy city street', null, 'a city street'] ] },
];
/** Photo model answers { key: [{ label, p }] } → { seen: [{ say, p }], looks: [{ set, say, note, miss }] }. `month`
 *  (1 to 12, from the camera clock) turns snow into a hemisphere: snow in June to August is the south's winter. */
export function lookClues(groups, C, month = null) {
  const seen = []; const looks = [];
  for (const g of LOOKS) {
    const best = [...(groups?.[g.key] ?? [])].sort((a, b) => b.p - a.p)[0]; if (!best) continue;
    const L = g.labels.find((l) => l[0] === best.label); if (!L) continue;
    seen.push({ say: L[2], p: best.p, key: g.key });
    if (L[1] && best.p >= g.min) looks.push({ set: new Set(Object.keys(C).filter((cc) => /** @type {Function} */ (L[1])(C[cc], cc))), say: L[2], note: L[3], miss: g.miss });
    if (g.key === 'land' && L[2] === 'snow' && best.p >= g.min && month >= 1 && month <= 12) {
      const south = month >= 6 && month <= 8; const north = month === 12 || month <= 2;
      if (south || north) looks.push({ set: new Set(Object.keys(C).filter((cc) => (south ? lat(C[cc]) < 5 : lat(C[cc]) > -5))), say: `snow in ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1]}`, note: south ? 'the southern hemisphere (its winter)' : 'the northern hemisphere (its winter)', miss: 1 / 6 });
    }
  }
  return { seen, looks };
}
/** The month (1 to 12) of an EXIF date such as "2024:07:14 10:02:11", or null. */
export function exifMonth(s) { const m = /^\d{4}[:-](\d{2})[:-]\d{2}/.exec(String(s ?? '')); const v = m ? +m[1] : NaN; return v >= 1 && v <= 12 ? v : null; }

// v2.61 ---------------------------------------------------------------------------------------------------------------
// Turning away files that say nothing about where on Earth they were made, and what the sound itself says.
const db = (x) => 10 * Math.log10(x + 1e-12);
/** A first look at the rebuilt photo's pixels (RGBA, any size; 64 × 64 is plenty): { ok, reason, spread, edges }.
 *  Turns away an almost plain picture (one colour: a blank, a lens cap, a flat sky), which no clue can place. */
export function pictureCheck(rgba, w, h) {
  const n = w * h; if (!n) return { ok: false, reason: 'The picture is empty.', spread: 0, edges: 0 };
  const L = new Float32Array(n); let sum = 0;
  for (let i = 0; i < n; i++) { const v = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]; L[i] = v; sum += v; }
  const mean = sum / n; let sq = 0; for (let i = 0; i < n; i++) sq += (L[i] - mean) ** 2; const spread = Math.sqrt(sq / n);
  let e = 0; let m = 0; for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; m++; if (Math.abs(L[i] - L[i + 1]) > 12 || Math.abs(L[i] - L[i + w]) > 12) e++; }
  const edges = m ? e / m : 0;
  if (spread < 4 && edges < 0.01) return { ok: false, reason: 'It is almost one plain colour, with nothing in it to place.', spread, edges };
  return { ok: true, reason: '', spread, edges };
}
/** A first look at the rebuilt recording (mono samples): { ok, reason, seconds, level, steady }. Turns away recordings too
 *  short to hold a clue, silence, and a steady tone or test signal (no room, no voices, no hum to read). */
export function soundCheck(x, rate) {
  const seconds = x?.length ? x.length / rate : 0;
  if (seconds < 1.5) return { ok: false, reason: `It is only ${seconds.toFixed(1)} s long: too short to hear anything that points to a place.`, seconds, level: -Infinity, steady: false };
  const f = Math.max(1, Math.round(rate * 0.05)); const lv = [];
  for (let i = 0; i + f <= x.length; i += f) { let s = 0; for (let k = i; k < i + f; k++) s += x[k] * x[k]; lv.push(db(s / f)); }
  const level = db(x.reduce((a, v) => a + v * v, 0) / x.length);
  if (level < -60) return { ok: false, reason: 'It is silent (or nearly): there is nothing to listen to.', seconds, level, steady: false };
  const on = lv.filter((v) => v > level - 20); const mu = on.reduce((a, v) => a + v, 0) / (on.length || 1);
  const sd = Math.sqrt(on.reduce((a, v) => a + (v - mu) ** 2, 0) / (on.length || 1));
  let zc = 0; for (let i = 1; i < x.length; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) zc++;
  const zcr = zc / x.length; let zv = 0; const parts = 8; const seg = Math.floor(x.length / parts); const zs = [];
  for (let p = 0; p < parts; p++) { let c = 0; for (let i = p * seg + 1; i < (p + 1) * seg; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) c++; zs.push(c / seg); }
  for (const z of zs) zv = Math.max(zv, Math.abs(z - zcr)); const steady = sd < 0.6 && zv < zcr * 0.02;
  if (steady) return { ok: false, reason: 'It is one steady tone (a test signal or a beep), with no room, voices or hum to read.', seconds, level, steady };
  return { ok: true, reason: '', seconds, level, steady };
}
/**
 * What the sound itself says about the place it was recorded: how long echoes take to die away (the reverberation
 * time, from the slope of the level as sounds fade, Schroeder 1965 style but from the recording itself), how loud
 * the quiet between sounds is, and gusts of wind on the microphone. This tells the kind of place, not where on Earth:
 * { rt60, floor, wind, setting, say }. rt60 is null when the recording has no clear stops to measure.
 */
export function acoustics(x, rate) {
  const f = Math.max(1, Math.round(rate * 0.01)); const lv = [];
  for (let i = 0; i + f <= x.length; i += f) { let s = 0; for (let k = i; k < i + f; k++) s += x[k] * x[k]; lv.push(db(s / f)); }
  const sorted = [...lv].sort((a, b) => a - b); const floor = sorted[Math.floor(sorted.length * 0.1)] ?? -90; const peak = sorted[Math.floor(sorted.length * 0.98)] ?? floor;
  // decays: from a local peak, follow the level down while it keeps falling; keep falls of 15 dB or more
  const slopes = [];
  for (let i = 2; i < lv.length - 3; i++) {
    if (!(lv[i] >= lv[i - 1] && lv[i] >= lv[i + 1] && lv[i] > floor + 20)) continue;
    let j = i; let lo = lv[i];
    while (j + 1 < lv.length && lv[j + 1] <= lo + 1.5 && j - i < 300) { j++; lo = Math.min(lo, lv[j]); }
    const fall = lv[i] - lo; if (fall < 15 || lo > floor + 25 && fall < 20) continue;
    // fit the middle of the fall (from 5 dB below the peak to 5 dB above the bottom)
    const pts = []; for (let k = i; k <= j; k++) if (lv[k] <= lv[i] - 5 && lv[k] >= lo + 5) pts.push([(k - i) * 0.01, lv[k]]);
    if (pts.length < 3) continue;
    const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length; const my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const sl = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / (pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0) || 1);
    if (sl < -10) slopes.push(sl); i = j;
  }
  slopes.sort((a, b) => b - a); // slowest (most reverberant) first: a room's echo sets the slowest decay
  const use = slopes.slice(0, Math.max(1, Math.ceil(slopes.length / 3)));
  const rt60 = slopes.length >= 2 ? Math.min(8, 60 / -(use.reduce((a, v) => a + v, 0) / use.length)) : null;
  // wind: much more energy below 120 Hz (not the mains hum) than above, coming and going
  const low = goertzel(x, rate, 30) + goertzel(x, rate, 40) + goertzel(x, rate, 80) + goertzel(x, rate, 95);
  const mid = goertzel(x, rate, 400) + goertzel(x, rate, 700) + goertzel(x, rate, 1000) + goertzel(x, rate, 1500);
  const wind = low > mid * 30;
  const setting = wind ? 'outdoors' : rt60 == null ? null : rt60 >= 1.4 ? 'hall' : rt60 >= 0.35 ? 'room' : 'open';
  const say = { outdoors: 'outdoors, with wind on the microphone', hall: 'a large hard space (a church, a hall, a station or a cave)', room: 'indoors, in an ordinary room', open: 'outdoors or in a small soft space (echoes die almost at once)' }[setting] ?? null;
  return { rt60, floor, peak, wind, setting, say };
}

// v2.68 ---------------------------------------------------------------------------------------------------------------
// A radius you can defend: instead of only "Portugal 72 %", "within 140 km of this point, on the clues' own weights",
// with each clue listed as for or against. The idea follows visual-intelligence tools that report an image's place as
// a radius with its evidence (Revern, 2026), built here from the same clues as the country list. Every candidate is a
// disk: a country is a disk as big as the country (wherewas.json `r`) at its middle, the city the photo AI picked is
// a disk of CITY_KM, a position from the file is a disk of its accuracy. The radius is the smallest circle, round one
// of the candidates' middles, that holds TARGET of the weight. The weights are the clues' own scores, not a measured
// success rate: see docs/ASSUMPTIONS.md (v2.68).
const R_EARTH = 6371.0088;
export const TARGET = 0.8; export const CITY_KM = 25; export const WIDE_KM = 2500;
/** Great-circle distance in km. */
export function gcKm(a, b) {
  const r = Math.PI / 180; const dLat = (b[0] - a[0]) * r; const dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** The share of a disk (radius s, its middle d km away) inside a circle of radius R round a point: the lens area. */
export function diskShare(d, s, R) {
  if (s <= 0) return d <= R ? 1 : 0;
  if (R <= 0) return 0; if (d + s <= R) return 1; if (d >= R + s) return 0; if (d + R <= s) return (R * R) / (s * s);
  const a = s * s * Math.acos((d * d + s * s - R * R) / (2 * d * s)) + R * R * Math.acos((d * d + R * R - s * s) / (2 * d * R)) - 0.5 * Math.sqrt((-d + s + R) * (d + s - R) * (d - s + R) * (d + s + R));
  return Math.max(0, Math.min(1, a / (Math.PI * s * s)));
}
/** The weight inside radius R round `at`. */
export const weightWithin = (parts, at, R) => parts.reduce((a, q) => a + q.w * diskShare(gcKm(at, q.at), q.km, R), 0);
/** Smallest R round `at` holding `target` of the weight (bisection, metres-precise enough). */
export function radiusFor(parts, at, target = TARGET) {
  let lo = 0; let hi = 20100; if (weightWithin(parts, at, hi) < target - 1e-9) return Infinity;
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (weightWithin(parts, at, m) >= target) hi = m; else lo = m; }
  return hi;
}
/**
 * The candidates as disks from the country ranking, the city the photo AI picked (with its share of its country) or a
 * position from the file. Returns [{ at: [lat, lng], km, w, label, kind }], weights summing to 1.
 */
export function candidateDisks(C, ranked, { place = null, placeShare = 0, exact = null, used = null } = {}) {
  if (exact) return [{ at: [exact.lat, exact.lng], km: Math.max(0.01, exact.acc ?? 0.05), w: 1, label: 'the position in the file', kind: 'exact' }];
  // With `used`, the circle is for the case that the clues you can check yourself are right: only the countries that
  // fit every one of them stay (the ranking keeps the others at 1/25 a miss so a wrong clue cannot zero the answer,
  // but a radius drawn round them would only say "somewhere in Asia"). If no country fits them all, all stay.
  const hard = (used ?? []).filter((u) => !SOFT.has(u));
  const fitAll = hard.length ? ranked.filter((r) => hard.every((u) => r.why.includes(u))) : [];
  const pool = fitAll.length ? fitAll : ranked;
  const parts = [];
  for (const r of pool) {
    if (r.p < 0.002) continue; const c = C[r.cc]; if (!c) continue;
    const share = place && place.cc === r.cc ? Math.max(0, Math.min(1, placeShare)) : 0;
    if (share > 0) parts.push({ at: [+place.lat, +place.lng], km: CITY_KM, w: r.p * share, label: place.name, kind: 'city' });
    if (share < 1) parts.push({ at: c.c ?? c.p, km: c.r ?? 300, w: r.p * (1 - share), label: c.n, kind: 'country' });
  }
  const tot = parts.reduce((a, q) => a + q.w, 0) || 1; for (const q of parts) q.w /= tot;
  return parts;
}
/**
 * The circle to report: round whichever of the heaviest candidates' middles gives the smallest radius holding TARGET
 * of the weight. { at, km, target, wide (too big to be a useful place), parts }.
 */
export function defensibleRadius(parts, target = TARGET) {
  if (!parts.length) return null;
  const heads = [...parts].sort((a, b) => b.w - a.w).slice(0, 4);
  let best = null;
  for (const h of heads) { const km = radiusFor(parts, h.at, target); if (!best || km < best.km) best = { at: h.at, km, around: h.label, kind: h.kind }; }
  return { ...best, target, wide: !(best.km < WIDE_KM), parts };
}
/** A radius in words: "within 140 km", rounded to what the clues can support. */
export function radiusWords(km) {
  if (!Number.isFinite(km)) return 'not narrowed to one part of the world';
  if (km < 0.1) return `within ${Math.max(5, Math.round(km * 1000 / 5) * 5)} m`;
  if (km < 10) return `within ${km < 2 ? km.toFixed(1) : Math.round(km)} km`;
  const step = km < 100 ? 5 : km < 1000 ? 25 : 100; return `within ${(Math.ceil(km / step) * step).toLocaleString('en-GB')} km`;
}
/** What each clue says, how many countries it leaves, and whether the answer fits it: the evidence behind the circle. */
export const CLUE_WORDS = { drive: 'Side of the road', hz: 'Mains hum', tz: 'Camera clock', script: 'Writing', lang: 'Language', scene: 'Sounds the AI heard', look: 'What the AI saw', ai: 'The picture AI' };
export const SOFT = new Set(['scene', 'look', 'ai']);
export function evidence(ranked, used, clues = {}) {
  const top = ranked[0]; const n = ranked.length;
  const value = { drive: clues.drive === 'L' ? 'traffic on the left' : clues.drive === 'R' ? 'traffic on the right' : '', hz: clues.hz ? `${clues.hz} Hz` : '', tz: Number.isFinite(clues.tz) ? `UTC${clues.tz >= 0 ? '+' : '−'}${Math.abs(clues.tz)}` : '', script: (clues.scripts ?? []).join(', '), lang: (clues.langs ?? []).join(', '), ai: '', scene: '', look: '' };
  return [...new Set(used)].map((u) => {
    const fit = ranked.filter((r) => r.why.includes(u)).length;
    return { clue: u, name: CLUE_WORDS[u] ?? u, value: value[u] ?? '', fits: fit, of: n, agrees: !!top?.why.includes(u), soft: SOFT.has(u) };
  }).sort((a, b) => (+a.soft - +b.soft) || (a.fits - b.fits));
}
