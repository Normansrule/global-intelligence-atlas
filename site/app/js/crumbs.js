// SPDX-License-Identifier: AGPL-3.0-only
// v2.59 Where am I: a small trail at the foot of the globe that names where the view is, from the world down to the
// nearest town (World › Europe › France › Paris). Each step is a button that flies back out to that level, and the O
// key steps out one level, so after diving into a street there is always one obvious way back up.
// Countries come from the borders layer (Natural Earth), continents from the United Nations regions of each country
// (the M49 standard, with the Americas split at Panama), towns from the bundled Natural Earth populated places.

/** ISO 3166 alpha-2 codes by continent (United Nations M49 regions; Central America and the Caribbean count as North America). */
const BY = {
  Africa: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW',
  Asia: 'AF AM AZ BH BD BT BN KH CN CY GE HK IN ID IR IQ IL JP JO KZ KW KG LA LB MO MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TW TJ TH TL TR TM AE UZ VN YE IO CC CX',
  Europe: 'AX AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GI GR GG VA HU IS IE IM IT JE XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB',
  'North America': 'AI AG AW BS BB BZ BM BQ VG CA KY CR CU CW DM DO SV GL GD GP GT HT HN JM MQ MX MS NI PA PR BL KN LC MF PM VC SX TT TC US VI',
  'South America': 'AR BO BV BR CL CO EC FK GF GY PY PE GS SR UY VE',
  Oceania: 'AS AU CK FJ PF GU KI MH FM NR NC NZ NU NF MP PW PG PN WS SB TK TO TV UM VU WF',
  Antarctica: 'AQ TF HM',
};
const CONTINENT = {}; for (const [k, v] of Object.entries(BY)) for (const c of v.split(' ')) CONTINENT[c] = k;
/** Where each continent is seen whole from: [lat, lng, altitude in Earth radii]. */
export const CONTINENT_VIEW = { Africa: [2, 20, 1.6], Asia: [34, 95, 1.9], Europe: [52, 15, 1.1], 'North America': [45, -100, 1.7], 'South America': [-18, -60, 1.5], Oceania: [-22, 145, 1.5], Antarctica: [-80, 0, 1.6] };
export const continentOf = (cc) => CONTINENT[String(cc ?? '').toUpperCase()] ?? null;

const D2R = Math.PI / 180;
/** Great-circle distance in km. */
const km = (a, b, c, d) => { const s = Math.sin((c - a) * D2R / 2) ** 2 + Math.cos(a * D2R) * Math.cos(c * D2R) * Math.sin((d - b) * D2R / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(s))); };
/** The part of a country the point is in (France's mainland, not its territories) as [lat, lng, altitude] that frames it. */
export function frameOf(feature, lat, lng) {
  const g = feature?.geometry; if (!g) return null;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const inRing = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const p = polys.find((q) => inRing(q[0])) ?? polys.reduce((a, b) => (b[0].length > a[0].length ? b : a));
  let x0 = 180; let x1 = -180; let y0 = 90; let y1 = -90;
  for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cy = (y0 + y1) / 2; const ext = Math.max(y1 - y0, (x1 - x0) * Math.cos(cy * D2R));
  return [cy, (x0 + x1) / 2, Math.max(0.05, Math.min(1.8, ext / 38))];
}
/** The trail for a view: [{ level, name, to: [lat, lng, alt] }], world first. */
export function trailFor({ lat, lng, altitude }, { country = null, cities = null } = {}) {
  const out = [{ level: 'world', name: 'World', to: [18, lng, 2.4] }];
  if (altitude > 2) return out;
  const cc = country?.properties?.['ISO3166-1-Alpha-2']; const cont = continentOf(cc);
  if (cont) out.push({ level: 'continent', name: cont, to: CONTINENT_VIEW[cont] });
  if (country) out.push({ level: 'country', name: country.properties.name, to: frameOf(country, lat, lng) });
  if (altitude < 0.05 && cities?.length) { // within about 300 km of the ground: the nearest town, if it is close
    let best = null; let bd = Infinity;
    for (const c of cities) { if (Math.abs(c.lat - lat) > 1 || (cc && c.cc && c.cc !== cc)) continue; const d = km(lat, lng, c.lat, c.lng); const r = c.pop > 1e6 ? 40 : c.pop > 1e5 ? 20 : 10; if (d < r && d - r < bd) { bd = d - r; best = c; } }
    if (best) out.push({ level: 'city', name: best.name, to: [best.lat, best.lng, best.pop > 5e6 ? 0.03 : 0.015] });
  }
  if (!country && out.length === 1) out.push({ level: 'sea', name: null, to: null }); // over the sea, away from towns
  return out;
}

/** A point-in-country lookup over the bundled outlines, with a bounding box per polygon first. */
export function countryIndex(features) {
  const idx = []; for (const f of features) { if (!f.geometry) continue; const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const p of polys) { let x0 = 180; let x1 = -180; let y0 = 90; let y1 = -90; for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } idx.push({ f, p, bb: [x0, x1, y0, y1] }); } }
  return (lat, lng) => {
    const inRing = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
    for (const { f, p, bb } of idx) if (lng >= bb[0] && lng <= bb[1] && lat >= bb[2] && lat <= bb[3] && inRing(p[0]) && !p.slice(1).some(inRing)) return f;
    return null;
  };
}

export function installCrumbs({ globe, state, fly, getLocal, waterName, inSpace = () => false }) {
  const nav = document.createElement('nav'); nav.id = 'crumbs'; nav.setAttribute('aria-label', 'Where the view is'); nav.hidden = true;
  (document.getElementById('globe') ?? document.body).appendChild(nav);
  let cities = null; let last = ''; let trail = []; let countryAt = () => null;
  getLocal('data/countries.geojson').then((g) => { countryAt = countryIndex(g.features); last = ''; render(); }).catch(() => {});
  getLocal('data/cities.json').then((d) => { cities = d.rows.map(([name, lat, lng, pop, capital, cc]) => ({ name, lat, lng, pop, cc })); }).catch(() => {});
  function render() {
    if (inSpace()) { nav.hidden = true; return; }
    const p = globe.pointOfView(); if (!p) return;
    trail = trailFor(p, { country: countryAt(p.lat, p.lng), cities });
    const sea = trail.find((t) => t.level === 'sea'); if (sea) sea.name = waterName(p.lat, p.lng).replace(/^the /, '');
    const key = trail.map((t) => t.name).join('›');
    nav.hidden = trail.length < 2;
    if (key === last) return; last = key;
    nav.innerHTML = trail.map((t, i) => (i === trail.length - 1 || !t.to
      ? `<span aria-current="location">${escape(t.name)}</span>`
      : `<button type="button" data-crumb="${i}" title="Fly out to ${escape(t.name)} (O steps out one level)">${escape(t.name)}</button>`)).join('<i aria-hidden="true">›</i>');
  }
  const escape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function go(i) { const t = trail[i]; if (t?.to) fly(t.to[0], t.to[1], t.to[2]); }
  /** Out one level: to the step above the one the view is at now. */
  function out() { render(); const i = trail.length - 2; if (i >= 0) go(i); }
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-crumb]'); if (b) go(+b.dataset.crumb); });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches?.('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'o' || e.key === 'O') out();
  });
  const timer = setInterval(() => { if (!document.hidden) render(); }, 600);
  render();
  return { render, out, trail: () => trail.map((t) => ({ level: t.level, name: t.name })), stop: () => clearInterval(timer) };
}
