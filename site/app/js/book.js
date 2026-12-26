// SPDX-License-Identifier: AGPL-3.0-only
// v2.81 Global Intelligence Atlas: the Atlas book. The atlas as a book you can print or save as a PDF, so it stays
// useful on paper with no computer, no power and no internet: the world and each continent as real maps, the
// Earth from space by day and by night, the plates, the world on the day it was made, time zones, every country,
// the big cities and airports, the sky by night, the Moon, the planets, and how to find your way without
// instruments. It is drawn on this device from files the site carries (book-map.json, country-facts.json,
// cities.json, airports.json, stars.json, constellations.json and the NASA pictures), so it works offline too.
// Opened from Tools → Atlas book, the Offline kit, or Ctrl+P in the atlas; app/book.html?paper=letter&only=world,sky.
import { decode, equalEarth, laea, plate, frame, pathOf, graticule, sphereOutline, ringStats, placeLabels, keepOut, paintGlobe, loadImage, gcKm, daylight } from './bookmaps.js';
import { loadDigest } from './lastknown.js';
import { LANDINGS } from './landings.js';
import { BODY } from './bodies.js';
import { CITIES as CLOCK } from './worldclock.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => (n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }));
const big = (n) => (n == null ? '—' : n >= 1e9 ? `${fmt(n / 1e9, 2)} bn` : n >= 1e6 ? `${fmt(n / 1e6, n < 1e7 ? 2 : 1)} m` : fmt(n));
const ll = (lat, lng) => `${fmt(Math.abs(lat), 1)}°${lat >= 0 ? 'N' : 'S'} ${fmt(Math.abs(lng), 1)}°${lng >= 0 ? 'E' : 'W'}`;
const PT = 3.528; // one typographic point in SVG units (tenths of a millimetre)

const PAPER = { a4: { w: 210, h: 297, name: 'A4' }, letter: { w: 215.9, h: 279.4, name: 'US Letter' } };
const MARGIN = 13;
const COLORS = ['', '#efe1c4', '#dce8cc', '#f2d6c8', '#d9e2ee', '#e9d9e8', '#f3e9c0', '#d3e6df'];
const INK = { sea: '#d4e5ee', line: '#56646e', grat: '#a9bfcc', river: '#4f86ad', city: '#1d2329', land: '#ece6d8' };

// The continents: centre of the Lambert projection, the area to fit [west, south, east, north], and the smallest town drawn.
const PLATES = [
  { id: 'europe', name: 'Europe', c: [14, 53], box: [-11, 35, 40, 70], min: 400e3 },
  { id: 'asia', name: 'Asia', c: [92, 36], box: [30, -10, 150, 72], min: 2.5e6 },
  { id: 'middle-east', name: 'The Middle East and South Asia', c: [60, 26], box: [26, 5, 92, 44], min: 900e3 },
  { id: 'africa', name: 'Africa', c: [18, 2], box: [-19, -36, 52, 37], min: 800e3 },
  { id: 'north-america', name: 'North America', c: [-100, 46], box: [-168, 14, -52, 72], min: 800e3 },
  { id: 'central-america', name: 'Central America and the Caribbean', c: [-80, 17], box: [-106, 6, -59, 30], min: 300e3 },
  { id: 'south-america', name: 'South America', c: [-61, -21], box: [-90, -56, -33, 13], min: 600e3 },
  { id: 'oceania', name: 'Australia and Oceania', c: [150, -24], box: [111, -48, 180, -1], min: 80e3 },
];
const SECTIONS = [
  ['cover', 'Cover and contents'], ['world', 'The world'], ['space', 'The Earth from space, by day and by night'], ['continents', 'The continents (8 maps)'],
  ['plates', 'Moving plates'], ['today', 'The world today'], ['time', 'Time zones'], ['countries', 'Every country'], ['cities', 'Cities'],
  ['airports', 'Airports'], ['sky', 'The night sky'], ['moon', 'The Moon'], ['planets', 'The planets'], ['wayfinding', 'Finding your way without a computer'], ['sources', 'Sources'],
];

const state = { paper: 'a4', only: null, bw: false, data: null, plateOf: new Map(), cityPlate: new Map() };

// ---------------------------------------------------------------- data
async function json(p) { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); }
async function loadData() {
  const [map, facts, cities, airports, stars, cons] = await Promise.all(['data/book-map.json', 'data/country-facts.json', 'data/cities.json', 'data/airports.json', 'data/stars.json', 'data/constellations.json'].map(json));
  const countries = map.countries.map((c) => ({ ...c, rings: c.p.map((poly) => poly.map(decode)) }));
  const rivers = map.rivers.map((r) => ({ ...r, lines: r.l.map(decode) }));
  const lakes = map.lakes.map((l) => ({ ...l, rings: l.p.map((poly) => poly.map(decode)) }));
  return {
    countries, rivers, lakes, facts: facts.rows, factsMeta: facts,
    cities: cities.rows.map(([name, lat, lng, pop, capital, cc, region]) => ({ name, lat, lng, pop, capital: !!capital, cc, region })),
    airports: airports.rows.map(([iata, icao, name, lat, lng, elev, city, cc, large]) => ({ iata, icao, name, lat, lng, elev, city, cc, large: !!large })).filter((a) => a.large && a.iata),
    stars: stars.stars, cons: cons.constellations,
  };
}

// ---------------------------------------------------------------- page frame
function geom() {
  const p = PAPER[state.paper]; const w = p.w - 2 * MARGIN; const h = p.h - 2 * MARGIN;
  return { pw: p.w, ph: p.h, w, h, W: w * 10, bodyH: (h - 24) * 10 };
}
let pages = []; let curSec = '';
function page(title, body, { kicker = '', cls = '', id = '' } = {}) {
  pages.push({ title, id });
  return `<section class="page ${cls}"${id ? ` id="p-${id}"` : ''} data-sec="${curSec}" data-title="${esc(title)}">
    ${title ? `<header class="ph"><span class="ph-k">${esc(kicker)}</span><h2>${esc(title)}</h2></header>` : ''}
    <div class="pb">${body}</div>
    <footer class="pf"><span>Global Intelligence Atlas · ${esc(edition())}</span><span class="pn"></span></footer></section>`;
}
const madeAt = new Date();
const edition = () => `Edition of ${madeAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;

function svg(W, H, inner, cls = 'map') { return `<svg class="${cls}" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" style="width:${(W / 10).toFixed(1)}mm;height:${(H / 10).toFixed(1)}mm" xmlns="http://www.w3.org/2000/svg" role="img">${inner}</svg>`; }
const text = (x, y, t, size, { anchor = 'start', cls = '', weight = '' } = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${(size * PT).toFixed(1)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''}${weight ? ` font-weight="${weight}"` : ''}>${esc(t)}</text>`;

// ---------------------------------------------------------------- the land, rivers and lakes through any frame
function landLayers(f, { labels = 0, rivers = true, fill = true } = {}) {
  const D = state.data; let land = ''; const labelItems = [];
  for (const c of D.countries) {
    let d = ''; let best = null;
    for (const poly of c.rings) {
      for (const r of poly) d += pathOf(r, f, true);
      const pts = poly[0].map(([lng, lat]) => f(lng, lat));
      const st = ringStats(pts); if (!best || st.area > best.area) best = st;
    }
    if (!d) continue;
    land += `<path d="${d}" fill="${fill ? COLORS[c.c] ?? COLORS[1] : INK.land}" fill-rule="evenodd"/>`;
    if (labels && best) {
      const [lx, ly, ok] = f(c.l[0], c.l[1]);
      if (ok !== false && f.inside([lx, ly]) && c.r <= labels) {
        const size = c.r <= 2 ? 8.2 : c.r <= 3.5 ? 6.6 : c.r <= 4.5 ? 5.6 : 5;
        const name = c.n.length > 18 && c.r > 3 ? c.n.replace('Republic', 'Rep.').replace('Democratic', 'Dem.') : c.n;
        const textW = name.length * size * PT * 0.62;
        if (best.area > (textW * size * PT) * 0.35 || c.r <= 3) labelItems.push({ x: lx, y: ly, text: name.toUpperCase(), size: size * PT, centre: true, wide: 0.68, cls: `cn r${Math.ceil(c.r)}`, pri: c.r });
      }
    }
  }
  let borders = '';
  for (const c of D.countries) for (const poly of c.rings) for (const r of poly) borders += pathOf(r, f, true);
  let water = '';
  if (rivers) {
    let rv = ''; for (const r of D.rivers) for (const l of r.lines) rv += pathOf(l, f, false);
    let lk = ''; for (const l of D.lakes) for (const poly of l.rings) for (const r of poly) lk += pathOf(r, f, true);
    water = `<path d="${rv}" class="river"/><path d="${lk}" class="lake"/>`;
  }
  return { land: `<g class="land">${land}</g>${water}<path d="${borders}" class="border"/>`, labelItems: labelItems.sort((a, b) => a.pri - b.pri) };
}

// ---------------------------------------------------------------- the cover
async function coverPages() {
  const g = geom();
  const now = new Date(); const sun = subsolar(now);
  const globe = await paintGlobe('textures/earth-blue-marble.jpg', 1400, { lng0: 15, lat0: 18, light: sun, air: true }).catch(() => '');
  const body = `<div class="cover">
    <p class="cv-k">Global Intelligence Atlas</p>
    <h1>The World<br/>on Paper</h1>
    <p class="cv-sub">An atlas of the Earth, its countries and cities, its sky and its neighbours,<br/>made to be read with no computer, no power and no internet.</p>
    ${globe ? `<img class="cv-globe" src="${globe}" alt="The Earth seen from space, lit by the Sun as it was when this edition was made"/>` : ''}
    <p class="cv-ed">${esc(edition())} · ${PAPER[state.paper].name}</p>
    <p class="cv-note">The globe is NASA's Blue Marble, lit as the Sun lit the Earth at ${now.toUTCString().slice(17, 22)} UTC that day.</p></div>`;
  return page('', body, { cls: 'cover-page', id: 'cover' }) + page('Contents', '<ol class="toc"></ol><div class="howto">' + howTo() + '</div>', { kicker: 'Start here', id: 'contents' });
}
function howTo() {
  return `<h3>How to use this book</h3>
  <p>Each map has a grid of latitude and longitude. To find a place from the index, read its latitude (north or south of the Equator) up the side and its longitude (east or west of Greenwich) along the top, as on any chart. A place in the city and airport lists gives the page of the continent map it is on.</p>
  <p>Distances on the continent maps are true near the centre of each map, where the scale bar applies. Areas are true everywhere on every map: the projections are equal-area, so a country twice the size on the page is twice the size on the ground.</p>
  <p>Numbers are the newest the sources had when this edition was made. The world-today pages are a snapshot of that day.</p>
  <h3>Key</h3>
  <div class="key">${svg(860, 260, `
    <rect x="10" y="20" width="60" height="40" fill="${COLORS[1]}" stroke="${INK.line}" stroke-width="2"/>${text(85, 48, 'Country', 7)}
    <path d="M10 95 q20 -14 40 0 t40 0" class="river" fill="none"/>${text(100, 100, 'River', 7)}
    <circle cx="30" cy="140" r="9" class="cap"/>${text(55, 146, 'Capital city', 7)}
    <circle cx="30" cy="185" r="6" class="town"/>${text(55, 191, 'City or town', 7)}
    <path d="M24 226 h12 M30 220 v12" stroke="#7a4d9a" stroke-width="3"/>${text(55, 232, 'Major airport', 7)}
    <path d="M440 40 h90" class="plateb"/>${text(545, 46, 'Plate boundary', 7)}
    <circle cx="460" cy="95" r="11" class="q"/>${text(545, 101, 'Earthquake', 7)}
    <path d="M440 140 h90" class="grat"/>${text(545, 146, 'Latitude, longitude', 7)}
    <circle cx="460" cy="188" r="13" class="popc"/>${text(545, 194, 'City by population', 7)}`, 'key-svg')}</div>
  <h3>The Earth in numbers</h3><table class="tbl small"><tbody>${[['Surface', '510 million km², 71% water'], ['Highest point', 'Mount Everest, 8,849 m'], ['Deepest point', 'Challenger Deep, Mariana Trench, about 10,935 m'], ['Longest river', 'the Nile, about 6,650 km'], ['Largest country', 'Russia, 17.1 million km²'], ['Largest ocean', 'the Pacific, 165 million km²'], ['Round the Equator', '40,075 km'], ['Pole to pole', '20,004 km over the surface'], ['Day', '23 h 56 min turning once against the stars; 24 h from noon to noon'], ['Year', '365.24 days'], ['Tilt', '23.44°, which gives the seasons']].map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('')}</tbody></table>`;
}

// ---------------------------------------------------------------- the world
function worldPage() {
  const g = geom(); const H = Math.min(g.bodyH * 0.45, g.W / 2.05);
  const f = frame(equalEarth, equalEarth.extent, g.W, H, 6);
  const { land, labelItems } = landLayers(f, { labels: 3, rivers: false });
  const caps = state.data.cities.filter((c) => c.capital && c.pop > 1.5e6);
  const capMarks = caps.map((c) => { const [x, y] = f(c.lng, c.lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.6 * PT).toFixed(1)}" class="cap"/>`; }).join('');
  const placed = placeLabels(labelItems, g.W, H, caps.map((c) => { const [x, y] = f(c.lng, c.lat); return keepOut(x, y, 4); }));
  // the continent maps as boxes, each with its page
  const boxes = PLATES.map((p, i) => {
    const [w, s, e, n] = p.box; const ring = [[w, s], [e, s], [e, n], [w, n]];
    const [x, y] = f(e, s);
    return `<path d="${pathOf(ring, f, true, 2)}" class="platebox"/><circle cx="${(x - 14).toFixed(1)}" cy="${(y - 14).toFixed(1)}" r="13" class="boxdot"/>${text(x - 14, y - 9.5, String(i + 1), 4, { anchor: 'middle', cls: 'boxn' })}`;
  }).join('');
  const inner = `<path d="${sphereOutline(f)}" class="sea"/><path d="${graticule(f, 30)}" class="grat"/>${land}${capMarks}${boxes}
    ${placed.map((l) => text(l.tx, l.ty, l.text, l.size / PT, { anchor: l.anchor, cls: l.cls })).join('')}<path d="${sphereOutline(f)}" class="edge"/>`;
  const totals = worldTotals();
  return page('The world', `${svg(g.W, H, inner)}
    <p class="cap-line">Equal Earth projection: every country at its true size relative to the others. Numbered boxes are the continent maps that follow (map 1 Europe to map 8 Australia and Oceania). Dots are capitals of more than 1.5 million people.</p>
    ${peopleMap(g, H)}
    <div class="facts4">${totals.map(([k, v, s]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span><small>${esc(s)}</small></div>`).join('')}</div>`, { kicker: 'Political', id: 'world' });
}
/** Where people live: every city of a million or more as a circle whose area is its population. */
function peopleMap(g, H) {
  const f = frame(equalEarth, equalEarth.extent, g.W, H, 6);
  const { land } = landLayers(f, { fill: false, rivers: false });
  const big1 = state.data.cities.filter((c) => c.pop >= 1e6).sort((a, b) => b.pop - a.pop);
  const k = (pop) => Math.sqrt(pop / 1e6) * 6.2;
  const dots = big1.map((c) => { const [x, y] = f(c.lng, c.lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${k(c.pop).toFixed(1)}" class="popc"/>`; }).join('');
  const top = placeLabels(big1.slice(0, 24).map((c) => { const [x, y] = f(c.lng, c.lat); return { x, y, text: c.name, size: 5.2 * PT, cls: 'townl', gap: k(c.pop) + 3 }; }), g.W, H, []);
  const legend = [1e6, 10e6, 30e6].map((pop, i) => `<circle cx="${60 + i * 120}" cy="${H - 60}" r="${k(pop).toFixed(1)}" class="popc"/>${text(60 + i * 120, H - 60 + k(30e6) + 26, pop >= 1e7 ? `${pop / 1e6} million` : '1 million', 5, { anchor: 'middle' })}`).join('');
  const inner = `<path d="${sphereOutline(f)}" class="sea"/><path d="${graticule(f, 30)}" class="grat"/>${land}${dots}${top.map((l) => text(l.tx, l.ty, l.text, l.size / PT, { anchor: l.anchor, cls: l.cls })).join('')}${legend}<path d="${sphereOutline(f)}" class="edge"/>`;
  return `${svg(g.W, H, inner)}<p class="cap-line">Where people live: the ${big1.length} cities of a million people or more (urban areas, Natural Earth), each circle as big as its population.</p>`;
}
function worldTotals() {
  const rows = Object.values(state.data.facts);
  const pop = rows.reduce((s, r) => s + (r.pop ?? 0), 0); const years = rows.map((r) => r.popY).filter(Boolean);
  const un = rows.filter((r) => r.un).length;
  return [['People', `${fmt(pop / 1e9, 2)} billion`, `sum of countries, ${Math.max(...years)}`], ['UN member states', String(un), 'plus 2 observer states'],
    ['Land area', '149 million km²', 'about 29% of the surface'], ['Earth', '6,371 km', 'mean radius; 40,075 km round the Equator']];
}

async function spacePage() {
  const g = geom(); const H = g.W / 2;
  const f = frame(plate, plate.extent, g.W, H, 0);
  let coast = ''; for (const c of state.data.countries) for (const poly of c.rings) for (const r of poly) coast += pathOf(r, f, true);
  const overlay = (cls) => `<path d="${graticule(f, 30)}" class="grat ${cls}"/><path d="${coast}" class="coast ${cls}"/>`;
  const img = (src, alt, cls) => `<div class="plate-img"><img src="${src}" alt="${esc(alt)}"/>${svg(g.W, H, overlay(cls), 'over')}</div>`;
  return page('The Earth from space', `${img('textures/earth-blue-marble.jpg', 'The Earth by day, from NASA Blue Marble', 'day')}
    <p class="cap-line">By day: NASA's Blue Marble, a cloud-free mosaic of a whole year of satellite pictures. Deserts, forests, ice and the shallow seas over the continental shelves show as they really look.</p>
    ${img('textures/earth-night.jpg', 'The Earth at night, from NASA Black Marble', 'night')}
    <p class="cap-line">By night: NASA's Black Marble, the lights of cities, roads, gas flares and fishing fleets seen by the Suomi NPP satellite. Where people live, and where there is power, at a glance.</p>`, { kicker: 'Plate carrée, from NASA pictures', id: 'space' });
}

// ---------------------------------------------------------------- the continents
function continentPage(p, n) {
  const g = geom();
  const proj = laea(p.c[0], p.c[1], 110);
  const [w, s, e, nn] = p.box; const pts = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push([w + (e - w) * t, s], [w + (e - w) * t, nn], [w, s + (nn - s) * t], [e, s + (nn - s) * t]); }
  const xy = pts.map(([a, b]) => proj(a, b));
  const ext = [Math.min(...xy.map((q) => q[0])), Math.min(...xy.map((q) => q[1])), Math.max(...xy.map((q) => q[0])), Math.max(...xy.map((q) => q[1]))];
  // as tall as its shape needs; a wide region leaves room underneath for the list of its countries
  const H = Math.max(g.W * 0.62, Math.min(g.bodyH - 90, g.W * ((ext[3] - ext[1]) / (ext[2] - ext[0])) * 1.02));
  const f = frame(proj, ext, g.W, H, 0);
  const { land, labelItems } = landLayers(f, { labels: 6 });
  const D = state.data;
  // towns: capitals first, then by size
  const towns = D.cities.filter((c) => (c.capital || c.pop >= p.min)).map((c) => { const [x, y, ok] = f(c.lng, c.lat); return { ...c, x, y, ok }; }).filter((c) => c.ok && f.inside([c.x, c.y]))
    .sort((a, b) => (b.capital - a.capital) || b.pop - a.pop);
  const aps = D.airports.map((a) => { const [x, y, ok] = f(a.lng, a.lat); return { ...a, x, y, ok }; }).filter((a) => a.ok && f.inside([a.x, a.y]));
  // country names first (towns then keep clear of them), then towns, capitals first
  const countryLbl = placeLabels(labelItems, g.W, H, []);
  const keep = towns.map((t) => keepOut(t.x, t.y, t.capital ? 9 : 6));
  const taken = [...keep, ...countryLbl.map((l) => { const w2 = l.text.length * l.size * 0.68 / 2; return { x0: l.tx - w2, y0: l.ty - l.size, x1: l.tx + w2, y1: l.ty + 2 }; })];
  const townLbl = placeLabels(towns.map((t) => ({ x: t.x, y: t.y, text: t.name, size: (t.capital ? 6.4 : t.pop > 5e6 ? 6 : 5.2) * PT, cls: t.capital ? 'capl' : 'townl', t })), g.W, H, taken);
  const shown = new Set(townLbl.map((l) => l.t));
  for (const t of shown) if (!state.cityPlate.has(`${t.name}|${t.cc}`)) state.cityPlate.set(`${t.name}|${t.cc}`, n);
  for (const a of aps) if (!state.cityPlate.has(`ap:${a.iata}`)) state.cityPlate.set(`ap:${a.iata}`, n);
  for (const c of D.countries) { const [x, y, ok] = f(c.l[0], c.l[1]); if (ok && f.inside([x, y]) && !state.plateOf.has(c.cc)) state.plateOf.set(c.cc, n); }
  const dots = [...shown].map((t) => `<circle cx="${t.x.toFixed(1)}" cy="${t.y.toFixed(1)}" r="${((t.capital ? 1.5 : 1.05) * PT).toFixed(1)}" class="${t.capital ? 'cap' : 'town'}"/>`).join('');
  const apMarks = aps.map((a) => `<path d="M${(a.x - 4.5).toFixed(1)} ${a.y.toFixed(1)}h9M${a.x.toFixed(1)} ${(a.y - 4.5).toFixed(1)}v9" class="ap"/>`).join('');
  // grid labels along the top and the left
  const step = (e - w) > 60 ? 20 : 10; let gl = '';
  for (let lng = Math.ceil(w / step) * step; lng <= e; lng += step) { const [x, y] = f(lng, nn); if (f.inside([x, Math.max(1, y)])) gl += text(x, 22, `${Math.abs(lng)}°${lng < 0 ? 'W' : lng > 0 ? 'E' : ''}`, 5, { anchor: 'middle', cls: 'gl' }); }
  for (let lat = Math.ceil(s / step) * step; lat <= nn; lat += step) { const [x, y] = f(w, lat); if (y > 30 && y < H - 10) gl += text(8, y - 4, `${Math.abs(lat)}°${lat < 0 ? 'S' : lat > 0 ? 'N' : ''}`, 5, { cls: 'gl' }); }
  // scale bar, true at the centre: one projected unit is one Earth radius
  const kmPerUnit = 6371 / f.scale; const nice = [100, 200, 250, 500, 1000, 2000]; const km = nice.find((k) => k / kmPerUnit > 260) ?? 2000;
  const bw = km / kmPerUnit; const sx = g.W - bw - 40; const sy = H - 40;
  const bar = `<rect x="${sx - 14}" y="${sy - 40}" width="${bw + 44}" height="58" class="scalebg"/><path d="M${sx} ${sy}h${bw}M${sx} ${sy - 9}v9M${(sx + bw / 2).toFixed(1)} ${sy - 6}v6M${(sx + bw).toFixed(1)} ${sy - 9}v9" class="scale"/>${text(sx, sy - 14, '0', 5)}${text(sx + bw, sy - 14, `${fmt(km)} km`, 5, { anchor: 'end' })}`;
  const inner = `<rect width="${g.W}" height="${H}" class="sea"/><path d="${graticule(f, step / 2 >= 10 ? 10 : 5, 85)}" class="grat"/>${land}${apMarks}${dots}
    ${countryLbl.map((l) => text(l.tx, l.ty, l.text, l.size / PT, { anchor: l.anchor, cls: l.cls })).join('')}
    ${townLbl.map((l) => text(l.tx, l.ty, l.text, l.size / PT, { anchor: l.anchor, cls: l.cls })).join('')}${gl}${bar}<rect width="${g.W}" height="${H}" class="edge"/>`;
  const scaleNote = `1 cm on this map is about ${fmt(Math.round(kmPerUnit * 100 / 10) * 10)} km at its centre`;
  const room = (g.bodyH - H) / 10 - 22; // millimetres left under the map
  let list = '';
  if (room > 25) {
    const inBox = ([lng, lat]) => lng >= w && lng <= e && lat >= s && lat <= nn;
    const here = [...new Set(D.countries.filter((c) => inBox(c.l) && f.inside(f(c.l[0], c.l[1]))).map((c) => D.facts[c.cc]).filter(Boolean))]
      .sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0));
    const lines = Math.max(1, Math.floor((room - 10) / 3.6));
    if (here.length <= lines) {
      const rows = [...here].sort((a, b) => a.n.localeCompare(b.n, 'en'));
      list = `<h3>On this map</h3><table class="tbl small fit"><thead><tr><th>Country</th><th>Capital</th><th class="num">People</th><th class="num">Area km²</th><th class="num">GDP a person</th><th>Languages</th><th>Money</th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${esc(r.n)}</b></td><td>${esc(r.cap || '—')}</td><td class="num">${big(r.pop)}</td><td class="num">${fmt(r.area)}</td><td class="num">${r.gdp && r.pop ? `$${fmt(r.gdp / r.pop)}` : '—'}</td><td><small>${esc(r.lang.slice(0, 3).join(', '))}</small></td><td><small>${esc(r.cur.slice(0, 1).join(', '))}</small></td></tr>`).join('')}</tbody></table>`;
    } else {
      const fit = lines * 3; const rows = here.slice(0, fit).sort((a, b) => a.n.localeCompare(b.n, 'en'));
      const per = Math.ceil(rows.length / 3);
      const tbl = (part) => `<table class="tbl small fit"><tbody>${part.map((r) => `<tr><td><b>${esc(r.n)}</b> <small>${esc(r.cap)}</small></td><td class="num">${big(r.pop)}</td></tr>`).join('')}</tbody></table>`;
      list = `<h3>On this map${here.length > rows.length ? `: the ${rows.length} most populous of its ${here.length} countries and territories` : ''}</h3><div class="tcols c3">${[0, 1, 2].map((k) => tbl(rows.slice(k * per, (k + 1) * per))).join('')}</div>`;
    }
  }
  return page(p.name, `${svg(g.W, H, inner)}<p class="cap-line">Lambert azimuthal equal-area projection centred on ${ll(p.c[1], p.c[0])}. ${esc(scaleNote)}. Capitals in bold; other cities of more than ${big(p.min)} people; crosses are the major airports.</p>${list}`, { kicker: `Map ${n}`, id: p.id });
}

// ---------------------------------------------------------------- plates and the world today
async function platesPage(today) {
  const g = geom(); const H = g.W / 2.05;
  const f = frame(equalEarth, equalEarth.extent, g.W, H, 6);
  const { land } = landLayers(f, { fill: false, rivers: false });
  const pb = await json('data/plate-boundaries.json').catch(() => ({ features: [] }));
  let lines = ''; for (const ft of pb.features) { const gg = ft.geometry; const ls = gg.type === 'MultiLineString' ? gg.coordinates : [gg.coordinates]; for (const l of ls) lines += pathOf(l, f, false); }
  const quakes = (today?.items ?? []).filter((i) => i.kind === 'quake');
  const qd = quakes.map((q) => { const [x, y] = f(q.lng, q.lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(Math.max(0.6, (q.mag ?? 4.5) - 3.6) * PT).toFixed(1)}" class="q"/>`; }).join('');
  const inner = `<path d="${sphereOutline(f)}" class="sea"/><path d="${graticule(f, 30)}" class="grat"/>${land}<path d="${lines}" class="plateb"/>${qd}<path d="${sphereOutline(f)}" class="edge"/>`;
  return page('Moving plates', `${svg(g.W, H, inner)}
    <p class="cap-line">Plate boundaries (Bird 2003)${quakes.length ? ` and the ${quakes.length} earthquakes of magnitude 4.5 or more in the week to ${esc(today.when)} (USGS), sized by magnitude` : ''}.</p>
    <div class="cols2"><div><h3>Why the ground shakes where it does</h3><p>The Earth's shell is broken into about fifteen large plates that move a few centimetres a year, about as fast as fingernails grow. Almost every earthquake and most volcanoes sit on the lines where they meet: they pull apart at mid-ocean ridges, slide past each other on faults such as the San Andreas, or one dives under another at an ocean trench, where the deepest and strongest earthquakes happen.</p></div>
    <div><h3>If the ground shakes</h3><p><b>Drop, cover and hold on</b> under a sturdy table, away from windows. Outside, move into the open, away from buildings and wires. On a coast, if the shaking is strong or lasts more than 20 seconds, or the sea draws back, go to high ground at once and stay there for hours: a tsunami comes in several waves.</p></div></div>`, { kicker: 'The Earth at work', id: 'plates' });
}

const KIND = { quake: ['Earthquake', '#c8452c'], storm: ['Storm', '#2f6db3'], fire: ['Wildfire', '#e0781e'], volcano: ['Volcano', '#8a3b12'], flood: ['Flood', '#2a8fa8'], ice: ['Ice', '#6fa7c9'], launch: ['Launch', '#6b4fa0'], alert: ['Alert', '#b3122e'], other: ['Event', '#555f66'] };
async function todayData() {
  const d = await loadDigest().catch(() => null);
  if (d?.items?.length) return { ...d, when: new Date(d.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), from: 'saved on this device with Save today\u2019s world' };
  // no saved copy: ask two open sources directly (works when online; offline the pages say how to fill them)
  const items = [];
  try {
    const q = await (await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson')).json();
    for (const ft of q.features) { const [lng, lat, depth] = ft.geometry.coordinates; items.push({ kind: 'quake', title: `M${ft.properties.mag?.toFixed(1)} earthquake`, sub: ft.properties.place ?? '', lat, lng, t: ft.properties.time, mag: ft.properties.mag, depth }); }
  } catch { /* offline */ }
  try {
    const e = await (await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&limit=200')).json();
    const kindOf = (c) => (/wildfire/i.test(c) ? 'fire' : /storm/i.test(c) ? 'storm' : /volcano/i.test(c) ? 'volcano' : /flood/i.test(c) ? 'flood' : /ice/i.test(c) ? 'ice' : 'other');
    for (const ev of e.events) { const g = ev.geometry?.at(-1); if (!g || g.type !== 'Point') continue; items.push({ kind: kindOf(ev.categories?.[0]?.title ?? ''), title: ev.title, sub: ev.categories?.[0]?.title ?? '', lat: g.coordinates[1], lng: g.coordinates[0], t: Date.parse(g.date) }); }
  } catch { /* offline */ }
  if (!items.length) return null;
  return { items, when: madeAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), from: 'the United States Geological Survey (USGS) and NASA EONET, as the book was made' };
}
function todayPages(today) {
  const g = geom();
  if (!today) {
    return page('The world today', `<div class="empty"><p>No snapshot of today is on this device yet, and the internet could not be reached.</p>
      <p>In the atlas, open <b>Tools → Offline kit → Save today's world</b> while online. It loads every live layer once and keeps what each one showed, and the next book you make will carry those pages: the earthquakes, storms, fires, volcanoes, launches and alerts of that day on a map and in a list.</p></div>`, { kicker: 'A snapshot', id: 'today' });
  }
  const pri = { quake: 0, storm: 1, volcano: 2, fire: 3, flood: 4, alert: 5, launch: 6, ice: 7, other: 8 };
  const list = [...today.items].filter((i) => Number.isFinite(i.lat) && Number.isFinite(i.lng))
    .sort((a, b) => (pri[a.kind] ?? 9) - (pri[b.kind] ?? 9) || (b.mag ?? 0) - (a.mag ?? 0) || (b.t ?? 0) - (a.t ?? 0));
  const quakes = list.filter((i) => i.kind === 'quake'); const rest = list.filter((i) => i.kind !== 'quake');
  const pick = [...quakes.slice(0, 22), ...rest.slice(0, 48)];
  const H = g.W / 2.05; const f = frame(equalEarth, equalEarth.extent, g.W, H, 6);
  const { land } = landLayers(f, { fill: false, rivers: false });
  const marks = pick.map((it, i) => { const [x, y] = f(it.lng, it.lat); const col = (KIND[it.kind] ?? KIND.other)[1]; return `<g class="tm"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${col}"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" font-size="13" text-anchor="middle">${i + 1}</text></g>`; }).join('');
  const inner = `<path d="${sphereOutline(f)}" class="sea"/><path d="${graticule(f, 30)}" class="grat"/>${land}${marks}<path d="${sphereOutline(f)}" class="edge"/>`;
  const counts = Object.entries(list.reduce((m, i) => ((m[i.kind] = (m[i.kind] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const row = (it, i) => `<tr><td class="n"><i style="background:${(KIND[it.kind] ?? KIND.other)[1]}">${i + 1}</i></td><td><b>${esc(it.title)}</b>${it.sub ? `<br/><small>${esc(it.sub)}</small>` : ''}</td><td>${it.t ? esc(new Date(it.t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })) : ''}</td><td class="num">${ll(it.lat, it.lng)}</td></tr>`;
  // the list flows on from under the map onto as many pages as it needs (layoutFlows)
  const key = `f${flows.size}`; flows.set(key, { title: 'The world today', kicker: 'A snapshot', head: ['', 'What and where', 'When (UTC)', 'Position'], rows: pick.map(row), cols: 1, cls: 'today' });
  const first = page('The world today', `${svg(g.W, H, inner)}<p class="cap-line">What the live layers showed on ${esc(today.when)}, from ${esc(today.from)}. ${counts.map(([k, v]) => `${v} ${(KIND[k] ?? KIND.other)[0].toLowerCase()}${v === 1 ? '' : 's'}`).join(', ')}. Times in Coordinated Universal Time (UTC).</p>
    <div class="tcols c1 flowbox today" data-flow="${key}"></div>`, { kicker: 'A snapshot', id: 'today' });
  return first;
}

// ---------------------------------------------------------------- time zones
function timePage() {
  const g = geom(); const H = g.W / 2.05; const f = frame(equalEarth, equalEarth.extent, g.W, H, 6);
  let bands = '';
  for (let k = -12; k <= 12; k++) {
    const a = Math.max(-180, k * 15 - 7.5); const b = Math.min(180, k * 15 + 7.5);
    bands += `<path d="${pathOf([[a, -90], [a, 90], [b, 90], [b, -90]], f, true, 2)}" class="${k % 2 ? 'tz1' : 'tz0'}"/>`;
    const [x] = f((a + b) / 2, 0); bands += text(x, 26, `${k > 0 ? '+' : k < 0 ? '−' : '±'}${Math.abs(k)}`, 5.2, { anchor: 'middle', cls: 'tzl' });
  }
  const { land } = landLayers(f, { fill: false, rivers: false });
  const dots = CLOCK.map((c) => { const [x, y] = f(c.lng, c.lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" class="cap"/>`; }).join('');
  const inner = `<path d="${sphereOutline(f)}" class="sea"/>${bands}${land}${dots}<path d="${sphereOutline(f)}" class="edge"/>`;
  const off = (tz, d) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value.replace('GMT', 'UTC') || 'UTC'; } catch { return '—'; } };
  const jan = new Date(Date.UTC(madeAt.getUTCFullYear(), 0, 15)); const jul = new Date(Date.UTC(madeAt.getUTCFullYear(), 6, 15));
  const rows = [...CLOCK].sort((a, b) => a.lng - b.lng).map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.country)}</td><td>${esc(off(c.tz, madeAt))}</td><td>${esc(off(c.tz, jan))}</td><td>${esc(off(c.tz, jul))}</td><td class="num">${esc(new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, hour: '2-digit', minute: '2-digit' }).format(new Date(Date.UTC(madeAt.getUTCFullYear(), madeAt.getUTCMonth(), madeAt.getUTCDate(), 12))))}</td></tr>`).join('');
  return page('Time zones', `${svg(g.W, H, inner)}<p class="cap-line">Nautical time zones, one hour for each 15° of longitude, the time at sea. On land, countries draw their own borders between zones and many move their clocks in summer; the table gives the legal offsets.</p>
    <table class="tbl"><thead><tr><th>City</th><th>Country</th><th>On the edition date</th><th>In January</th><th>In July</th><th>When it is 12:00 UTC</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">With no clock: the Sun is highest at local noon. Each 15° of longitude east of Greenwich is one hour later; each degree is four minutes.</p>`, { kicker: 'Time', id: 'time' });
}

// ---------------------------------------------------------------- the gazetteer
// Long lists flow from page to page: each is laid out after the book is drawn, filling one column after another and
// starting a new page ("…, continued") when the last column is full, so no row is ever cut off.
const flows = new Map();
function tablePages(title, kicker, head, rows, _per, id, colsPerPage = 1) {
  const key = `f${flows.size}`; flows.set(key, { title, kicker, head, rows, cols: colsPerPage });
  return page(title, `<div class="tcols c${colsPerPage} flowbox" data-flow="${key}"></div>`, { kicker, id, cls: 'flow' });
}
function layoutFlows(root) {
  for (const box of root.querySelectorAll('[data-flow]')) {
    const fl = flows.get(box.dataset.flow); const queue = [...fl.rows]; let pg = box.closest('.page'); let holder = box;
    const tpl = document.createElement('template');
    const newTable = () => { tpl.innerHTML = `<table class="tbl small ${fl.cls ?? ''}"><thead><tr>${fl.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody></tbody></table>`; return tpl.content.firstElementChild; };
    const body = () => pg.querySelector('.pb');
    const over = () => body().scrollHeight > body().clientHeight + 1;
    while (queue.length) {
      for (let c = 0; c < fl.cols && queue.length; c++) {
        const t = newTable(); holder.append(t); const tb = t.tBodies[0];
        // add rows in batches, then step back one at a time when the page overflows
        while (queue.length) {
          const batch = queue.splice(0, 6); tpl.innerHTML = batch.join(''); tb.append(...tpl.content.children);
          if (over()) { while (over() && tb.rows.length > 1) { queue.unshift(tb.rows[tb.rows.length - 1].outerHTML); tb.rows[tb.rows.length - 1].remove(); } break; }
        }
      }
      if (!queue.length) break;
      const next = pg.cloneNode(true); next.removeAttribute('id'); next.querySelector('h2').textContent = `${fl.title}, continued`;
      const nb = next.querySelector('.flowbox'); nb.innerHTML = ''; nb.removeAttribute('data-flow');
      for (const el of [...next.querySelector('.pb').children]) if (el !== nb) el.remove(); // v2.81 a map above the list stays on the first page
      pg.after(next); pg = next; holder = nb;
    }
  }
}
const pageOfPlate = (n) => (n ? `<span class="pref" data-plate="${n}"></span>` : '');
function countryPages() {
  const D = state.data;
  const rows = Object.entries(D.facts).map(([cc, r]) => ({ cc, ...r })).sort((a, b) => a.n.localeCompare(b.n, 'en'));
  const g = geom(); const per = Math.floor((g.h - 30) / 4.15);
  const html = rows.map((r) => {
    const gdpp = r.gdp && r.pop ? r.gdp / r.pop : null;
    return `<tr><td><b>${esc(r.n)}</b>${r.un ? '' : '<sup>*</sup>'}<br/><small>${esc(r.cap || '—')}</small></td><td>${esc(r.sub || r.reg)}</td><td class="num">${fmt(r.area)}</td><td class="num">${big(r.pop)}</td><td class="num">${gdpp ? `$${fmt(gdpp)}` : '—'}</td><td><small>${esc(r.lang.slice(0, 3).join(', '))}</small></td><td><small>${esc(r.cur.slice(0, 2).join(', '))}</small></td><td>${esc(r.tel)}</td><td class="num">${pageOfPlate(state.plateOf.get(r.cc))}</td></tr>`;
  });
  return tablePages('Every country', 'Gazetteer: * not a United Nations member', ['Country and capital', 'Region', 'Area km²', 'People', 'GDP a person', 'Languages', 'Money', 'Phone', 'Page'], html, per, 'countries');
}
function cityPages() {
  const D = state.data; const g = geom(); const per = Math.floor((g.h - 26) / 3.05);
  const rows = D.cities.filter((c) => c.pop >= 750e3 || c.capital).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const html = rows.map((c) => `<tr><td>${c.capital ? '<b>' : ''}${esc(c.name)}${c.capital ? '</b>' : ''}</td><td>${esc(c.cc)}</td><td class="num">${ll(c.lat, c.lng)}</td><td class="num">${big(c.pop)}</td><td class="num">${pageOfPlate(state.cityPlate.get(`${c.name}|${c.cc}`))}</td></tr>`);
  return tablePages('Cities', 'Gazetteer: capitals in bold, and every city of 750,000 or more', ['City', 'Land', 'Position', 'People', 'Page'], html, per, 'cities', 2);
}
function airportPages() {
  const D = state.data; const g = geom(); const per = Math.floor((g.h - 26) / 3.05);
  const rows = [...D.airports].sort((a, b) => a.iata.localeCompare(b.iata));
  const short = (n) => { const t = n.replace(/ International Airport$/, ' Intl').replace(/ Airport$/, ''); return t.length > 34 ? `${t.slice(0, 33)}…` : t; };
  const html = rows.map((a) => `<tr><td><b>${esc(a.iata)}</b></td><td>${esc(short(a.name))} <small>${esc(a.cc)}</small></td><td class="num">${ll(a.lat, a.lng)}</td><td class="num">${fmt(a.elev)}</td><td class="num">${pageOfPlate(state.cityPlate.get(`ap:${a.iata}`))}</td></tr>`);
  return tablePages('Airports', 'The major airports, by their three-letter code; height in feet', ['Code', 'Airport', 'Position', 'Ft', 'Page'], html, Math.floor(per * 0.62), 'airports', 2);
}

// ---------------------------------------------------------------- the sky
function starChart(north, size) {
  const R = size / 2 - 70; const c = size / 2; const lim = 120; // degrees from the pole shown
  const P = (ra, dec) => { const r = ((north ? 90 - dec : 90 + dec) / lim) * R; const a = ra * Math.PI / 180; return [c + (north ? 1 : -1) * r * Math.sin(a), c + r * Math.cos(a), r <= R]; };
  let g = `<circle cx="${c}" cy="${c}" r="${R}" class="skybg"/>`;
  for (let d = 30; d < lim; d += 30) g += `<circle cx="${c}" cy="${c}" r="${(d / lim) * R}" class="skygrid"/>`;
  for (let h = 0; h < 24; h += 2) { const [x, y] = P(h * 15, north ? -30 : 30); g += `<path d="M${c} ${c}L${x.toFixed(1)} ${y.toFixed(1)}" class="skygrid"/>`; const [tx, ty] = P(h * 15, north ? -31 - 6 : 37); g += text(tx, ty + 6, `${h}h`, 5.4, { anchor: 'middle', cls: 'skyl' }); }
  for (const [ab, k] of Object.entries(state.data.cons)) {
    let d = ''; for (const l of k.l) { let pen = false; for (const [ra, dec] of l) { const [x, y, ok] = P(ra, dec); if (!ok) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; } }
    if (d) g += `<path d="${d}" class="conl"/>`;
    const [x, y, ok] = P(k.at[0], k.at[1]); if (ok && Math.hypot(x - c, y - c) < R - 20) g += text(x, y, k.n.toUpperCase(), 4.3, { anchor: 'middle', cls: 'conn' });
  }
  for (const [ra, dec, mag] of state.data.stars) { if (mag > 5.2) continue; const [x, y, ok] = P(ra, dec); if (!ok) continue; g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(1.6, (5.6 - mag) * 2.6).toFixed(1)}" class="star"/>`; }
  g += `<circle cx="${c}" cy="${c}" r="${R}" class="skyedge"/>`;
  return svg(size, size, g, 'sky');
}
async function skyPages() {
  const g = geom(); const size = Math.min(g.W, g.bodyH / 2 - 150);
  const p1 = page('The night sky', `<div class="sky2">${starChart(true, size)}<p class="cap-line">The northern sky: everything north of 30° south, with the north celestial pole in the middle. Polaris, the Pole Star, sits within a degree of it.</p>
    ${starChart(false, size)}<p class="cap-line">The southern sky: everything south of 30° north, with the south celestial pole in the middle, where no bright star stands (find it from the Southern Cross).</p></div>`, { kicker: 'Stars to magnitude 5.2 (HYG), constellation figures (d3-celestial)', id: 'sky' });
  // the Moon, the seasons, eclipses and the planets, worked out with Astronomy Engine
  const E = await import('../vendor/astronomy.min.mjs');
  const phases = [];
  let mq = E.SearchMoonQuarter(madeAt); for (let i = 0; i < 50; i++) { phases.push(mq); mq = E.NextMoonQuarter(mq); }
  const QN = ['New Moon', 'First quarter', 'Full Moon', 'Last quarter'];
  const byMonth = new Map(); for (const p of phases) { const d = p.time.date; const k = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(`${QN[p.quarter].replace(' quarter', ' qtr')} ${d.getUTCDate()}`); }
  const phaseRows = [...byMonth].slice(0, 12).map(([m, l]) => `<tr><td><b>${esc(m)}</b></td><td>${esc(l.join(' · '))}</td></tr>`).join('');
  const ecl = []; let se = E.SearchGlobalSolarEclipse(madeAt); let le = E.SearchLunarEclipse(madeAt);
  const until = new Date(madeAt.getTime() + 6 * 365.25 * 864e5);
  while (se.peak.date < until) { ecl.push({ d: se.peak.date, k: `Solar, ${se.kind}`, w: se.latitude != null ? `best seen near ${ll(se.latitude, se.longitude)}` : 'partial, high latitudes' }); se = E.NextGlobalSolarEclipse(se.peak); }
  while (le.peak.date < until) { ecl.push({ d: le.peak.date, k: `Lunar, ${le.kind}`, w: 'seen from the night side of the Earth' }); le = E.NextLunarEclipse(le.peak); }
  ecl.sort((a, b) => a.d - b.d);
  const seasons = [madeAt.getUTCFullYear(), madeAt.getUTCFullYear() + 1].flatMap((y) => { const s = E.Seasons(y); return [['March equinox', s.mar_equinox], ['June solstice', s.jun_solstice], ['September equinox', s.sep_equinox], ['December solstice', s.dec_solstice]].map(([n, tt]) => [n, tt.date]); }).filter(([, d]) => d > madeAt).slice(0, 4);
  const planets = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const months = []; for (let i = 0; i < 12; i++) months.push(new Date(Date.UTC(madeAt.getUTCFullYear(), madeAt.getUTCMonth() + i, 15)));
  const vis = (b, d) => { const e = E.Elongation(E.Body[b], d); return e.elongation < (b === 'Mercury' ? 18 : 15) ? '·' : e.visibility === 'evening' ? 'eve' : 'morn'; };
  const planetRows = months.map((d) => `<tr><td>${esc(d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }))}</td>${planets.map((b) => `<td class="c">${vis(b, d)}</td>`).join('')}</tr>`).join('');
  const p2 = page('Moon, seasons, eclipses, planets', `<div class="cols2"><div><h3>Phases of the Moon (UTC dates)</h3><table class="tbl small"><tbody>${phaseRows}</tbody></table>
    <h3>Seasons</h3><table class="tbl small"><tbody>${seasons.map(([n, d]) => `<tr><td>${esc(n)}</td><td>${esc(d.toUTCString().slice(5, 22))} UTC</td></tr>`).join('')}</tbody></table>
    <h3>Where the bright planets are</h3><table class="tbl small"><thead><tr><th></th>${planets.map((b) => `<th class="c">${b.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${planetRows}</tbody></table>
    <p class="note">eve: in the west after sunset · morn: in the east before sunrise · ·: too close to the Sun to see.</p></div>
    <div><h3>Eclipses, the next six years</h3><table class="tbl small"><tbody>${ecl.map((x) => `<tr><td class="num">${esc(x.d.toISOString().slice(0, 10))}</td><td><b>${esc(x.k)}</b> <small>${esc(x.w)}</small></td></tr>`).join('')}</tbody></table></div></div>
    <p class="note">Never look at the Sun, even in an eclipse, except through proper eclipse glasses or by projecting it through a pinhole onto card.</p>`, { kicker: 'Worked out with Astronomy Engine', id: 'sky-calendar' });
  return p1 + p2;
}

async function moonPage() {
  const g = geom(); const H = g.W / 2; const f = frame(plate, plate.extent, g.W, H, 0);
  const sites = LANDINGS.moon;
  const marks = sites.map((s, i) => { const [x, y] = f(s.lng, s.lat); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="20" class="ls"/>${text(x, y + 7, String(i + 1), 5.6, { anchor: 'middle', cls: 'lsn' })}`; }).join('');
  const overlay = `<path d="${graticule(f, 30)}" class="grat night"/>${marks}`;
  const [face, far] = await Promise.all([0, 180].map((l) => paintGlobe('textures/space/moon.jpg', 800, { lng0: l, lat0: 0 }).catch(() => '')));
  const list = sites.map((s, i) => `<tr><td class="n"><i>${i + 1}</i></td><td><b>${esc(s.name)}</b> <small>${esc(s.date)} · ${esc(s.who)}</small>${s.crew ? `<br/><small>${esc(s.crew)}</small>` : ''}</td></tr>`);
  const half = Math.ceil(list.length / 2);
  return page('The Moon', `<div class="plate-img"><img src="textures/space/moon.jpg" alt="Map of the whole Moon from NASA Lunar Reconnaissance Orbiter pictures"/>${svg(g.W, H, overlay, 'over')}</div>
    <p class="cap-line">The whole Moon from NASA's Lunar Reconnaissance Orbiter, the near side in the middle. Numbers mark every soft landing.</p>
    <div class="moonfaces">${face ? `<figure><img class="moonface" src="${face}" alt="The near side of the Moon"/><figcaption>The near side, always turned to the Earth</figcaption></figure>` : ''}${far ? `<figure><img class="moonface" src="${far}" alt="The far side of the Moon"/><figcaption>The far side, never seen from the Earth</figcaption></figure>` : ''}</div>
    <h3>Where spacecraft have landed</h3><div class="tcols c2"><table class="tbl small"><tbody>${list.slice(0, half).join('')}</tbody></table><table class="tbl small"><tbody>${list.slice(half).join('')}</tbody></table></div>`, { kicker: '3,474 km across, 384,400 km away', id: 'moon' });
}

async function planetsPage() {
  const ids = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
  const tex = (b) => (b.id === 'earth' ? 'textures/earth-blue-marble.jpg' : `textures/space/${b.tex}`);
  const cards = await Promise.all(ids.map(async (id) => {
    const b = BODY[id]; if (!b) return '';
    const img = await paintGlobe(tex(b), 360, { lng0: 20, lat0: 12 }).catch(() => '');
    return `<div class="pl"><div class="plimg">${img ? `<img src="${img}" alt="${esc(b.name)}"/>` : ''}</div><div><h4>${esc(b.name)}</h4><dl>${(b.facts ?? []).slice(0, 5).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></div>`;
  }));
  const g = geom();
  // sizes to scale: the planets against the edge of the Sun (radii from the fact cards, NASA)
  const R = { mercury: 2440, venus: 6052, earth: 6371, mars: 3390, jupiter: 69911, saturn: 58232, uranus: 25362, neptune: 24622, pluto: 1188 };
  const k = 78 / 69911; let x = 150; let strip = `<circle cx="${(-695700 * k + 90).toFixed(1)}" cy="110" r="${(695700 * k).toFixed(1)}" class="sunarc"/>`;
  for (const [id, r] of Object.entries(R)) { const rr = Math.max(1.5, r * k); x += rr + 26; strip += `<circle cx="${x.toFixed(1)}" cy="110" r="${rr.toFixed(1)}" class="pc pc-${id}"/>${text(x, 110 + 78 + 26, BODY[id].name, 5, { anchor: 'middle' })}`; x += rr + 26; }
  const AU = [['Mercury', 0.387], ['Venus', 0.723], ['Earth', 1], ['Mars', 1.524], ['Jupiter', 5.203], ['Saturn', 9.537], ['Uranus', 19.19], ['Neptune', 30.07], ['Pluto', 39.48]];
  const dist = `<table class="tbl small"><thead><tr><th>From the Sun</th><th class="num">Average distance</th><th class="num">Millions of km</th><th class="num">Sunlight takes</th></tr></thead><tbody>${AU.map(([n, au]) => `<tr><td><b>${n}</b></td><td class="num">${fmt(au, au < 10 ? 2 : 1)} AU</td><td class="num">${fmt(au * 149.6)}</td><td class="num">${au * 499 < 3600 ? `${fmt(au * 499 / 60, 1)} min` : `${fmt(au * 499 / 3600, 1)} h`}</td></tr>`).join('')}</tbody></table>`;
  return page('The Sun and the planets', `<div class="plgrid">${cards.join('')}</div><p class="cap-line">Pictures from Solar System Scope (CC BY 4.0) and NASA; figures from NASA's planetary fact sheets.</p>
    <h3>Their sizes to scale, against the edge of the Sun</h3>${svg(Math.min(g.W, x + 20), 230, strip, 'map scalestrip')}
    ${dist}<p class="note">An astronomical unit (AU) is the Earth's average distance from the Sun, 149.6 million km. Average distances from NASA's planetary fact sheets.</p>`, { kicker: 'Our neighbours', id: 'planets' });
}

// ---------------------------------------------------------------- finding your way
function wayPages() {
  const g = geom();
  const lats = [70, 60, 50, 40, 30, 20, 10, 0, -10, -20, -30, -40, -50];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const doy = (m) => Math.round(new Date(Date.UTC(2025, m, 15)).getTime() / 864e5 - new Date(Date.UTC(2025, 0, 0)).getTime() / 864e5);
  const hm = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`.replace(/:60$/, ':59');
  const dayRows = lats.map((lat) => `<tr><td><b>${Math.abs(lat)}°${lat > 0 ? 'N' : lat < 0 ? 'S' : ''}</b></td>${months.map((_, m) => { const d = daylight(lat, doy(m)); return `<td class="c">${d.len === 0 ? 'night' : d.len === 24 ? 'day' : hm(d.len)}</td>`; }).join('')}</tr>`).join('');
  const hubs = [['London', 51.51, -0.13], ['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24], ['Mexico City', 19.43, -99.13], ['São Paulo', -23.55, -46.63], ['Lagos', 6.52, 3.38], ['Cairo', 30.04, 31.24], ['Moscow', 55.76, 37.62], ['Dubai', 25.2, 55.27], ['Mumbai', 19.08, 72.88], ['Beijing', 39.9, 116.4], ['Tokyo', 35.68, 139.69], ['Sydney', -33.87, 151.21]];
  const dist = `<table class="tbl small dist"><thead><tr><th></th>${hubs.map(([n]) => `<th class="c">${esc(n.split(' ')[0].slice(0, 6))}</th>`).join('')}</tr></thead><tbody>${hubs.map(([n, a, b]) => `<tr><td><b>${esc(n)}</b></td>${hubs.map(([, c, d]) => `<td class="c">${n === hubs.find((h) => h[1] === c)[0] ? '' : fmt(gcKm([b, a], [d, c]) / 1000, 1)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const p1 = page('Finding your way without a computer', `<div class="cols2"><div>
    <h3>North from the Sun</h3><p><b>Shadow stick.</b> Push a stick upright into flat ground and mark the tip of its shadow with a stone. Wait 15 to 20 minutes and mark the tip again. A line from the first mark to the second runs west to east, anywhere on Earth; north is at right angles to it, on the side away from the Sun in the northern half of the world, towards it in the southern.</p>
    <p><b>Noon.</b> When the Sun is highest (shadows shortest) it is due south from the northern mid-latitudes, due north from the southern ones.</p>
    <p><b>A watch with hands</b> (northern half): point the hour hand at the Sun; south is halfway between it and 12. In the southern half point 12 at the Sun; north is halfway between 12 and the hour hand. In summer time use 1 instead of 12.</p>
    <h3>North from the stars</h3><p><b>Polaris</b> is almost exactly over the North Pole. Follow the two end stars of the Plough (Big Dipper) five times their own distance. <b>Your latitude</b> is Polaris's height above the horizon: a fist at arm's length is about 10°, a fingertip about 1°.</p>
    <p><b>The south celestial pole</b> has no bright star. Extend the long axis of the Southern Cross four and a half times its length, then look straight down to the horizon: that is south.</p>
    </div><div>
    <h3>Reading positions</h3><p>One degree of latitude is 111 km (60 nautical miles) everywhere; one minute of latitude is one nautical mile, 1.852 km. One degree of longitude is 111 km at the Equator, 96 km at 30°, 79 km at 45°, 56 km at 60°.</p>
    <h3>Time from the Sun</h3><p>Local noon is when shadows are shortest. Fifteen degrees of longitude make one hour; one degree, four minutes. The difference between local noon and noon at Greenwich gives your longitude, if you know Greenwich time.</p>
    <h3>Distance by eye</h3><p>Hold your thumb up at arm's length, close one eye and line it up with a far object, then switch eyes: the jump, judged in a known size such as a house (about 10 m), times ten is the distance.</p>
    <h3>Water and safety</h3><p>Boil water for at least one minute (three above 2,000 m) to make it safe. Stay with a vehicle or a wreck: it is easier to find than a person. Three of anything (fires, whistles, flashes) means help.</p></div></div>
    <div class="finders">${finder('north')}${finder('south')}</div>`, { kicker: 'Field notes', id: 'wayfinding' });
  const p2 = page('Daylight and distances', `<h3>Hours of daylight on the 15th of each month</h3><table class="tbl small"><thead><tr><th>Latitude</th>${months.map((m) => `<th class="c">${m}</th>`).join('')}</tr></thead><tbody>${dayRows}</tbody></table>
    <p class="note">Sunrise is at 12:00 local solar time less half the daylight, sunset at 12:00 plus half. Worked out from the Sun's position (NOAA's approximation).</p>
    <h3>Great-circle distances, thousands of km</h3>${dist}<p class="note">The shortest way over the curved Earth, as a plane flies it. Multiply by 0.54 for nautical miles, by 0.62 for statute miles.</p>
    <h3>Units</h3><table class="tbl small conv"><tbody>${[['1 kilometre', '0.621 miles · 0.540 nautical miles'], ['1 metre', '3.281 feet · 1.094 yards'], ['1 nautical mile', '1.852 km · one minute of latitude'], ['1 knot', '1.852 km/h · 1.151 mph'], ['Temperature', '°F = °C × 9/5 + 32 · water boils at 100 °C (212 °F) at sea level'], ['1 kilogram', '2.205 pounds'], ['1 litre', '0.264 US gallons · 0.220 imperial gallons'], ['1 hectare', '2.471 acres · 10,000 m²'], ['1 square kilometre', '0.386 square miles · 100 hectares']].map(([a, b]) => `<tr><td><b>${a}</b></td><td>${b}</td></tr>`).join('')}</tbody></table>`, { kicker: 'Field notes', id: 'daylight' });
  return p1 + p2;
}

/** A small piece of the real sky (HYG stars, d3-celestial lines) with the pointer line drawn on it. */
function finder(which) {
  const N = which === 'north';
  const c = N ? [120, 74] : [195, -73]; const span = N ? 62 : 44; const W = 860; const H = 620;
  const D2 = Math.PI / 180; const ra0 = c[0] * D2; const de0 = c[1] * D2;
  const P = (ra, dec) => { // stereographic about the centre, east to the left as the sky looks from below
    const a = ra * D2; const d = dec * D2; const cosc = Math.sin(de0) * Math.sin(d) + Math.cos(de0) * Math.cos(d) * Math.cos(a - ra0);
    const kk = 2 / (1 + cosc); const x = kk * Math.cos(d) * Math.sin(a - ra0); const y = kk * (Math.cos(de0) * Math.sin(d) - Math.sin(de0) * Math.cos(d) * Math.cos(a - ra0));
    const sc = (W / 2) / (2 * Math.tan((span * D2) / 2)); return [W / 2 - x * sc, H / 2 - y * sc, cosc > 0.5];
  };
  let gg = `<rect width="${W}" height="${H}" rx="18" class="skybg"/>`;
  const want = N ? ['UMa', 'UMi', 'Cas'] : ['Cru', 'Cen', 'Car', 'Mus'];
  for (const ab of want) { const k = state.data.cons[ab]; if (!k) continue; let d = ''; for (const l of k.l) { let pen = false; for (const [ra, dec] of l) { const [x, y, ok] = P(ra, dec); if (!ok) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; pen = true; } } gg += `<path d="${d}" class="conl"/>`; const [lx, ly, ok] = P(k.at[0], k.at[1]); if (ok && lx > 40 && lx < W - 40 && ly > 30 && ly < H - 20) gg += text(lx, ly, k.n.toUpperCase(), 4.4, { anchor: 'middle', cls: 'conn' }); }
  for (const [ra, dec, mag] of state.data.stars) { if (mag > 4.6) continue; const [x, y, ok] = P(ra, dec); if (!ok || x < 0 || y < 0 || x > W || y > H) continue; gg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(1.6, (4.9 - mag) * 2.5).toFixed(1)}" class="star"/>`; }
  const ptr = N ? [[165.46, 56.38], [37.95, 89.26]] : [[187.79, -57.11], [0, -90]];
  const [x1, y1] = P(...ptr[0]); const [x2, y2] = P(...ptr[1]);
  gg += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" class="pointer"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="16" class="poletarget"/>`;
  gg += text(x2 + 24, y2 + 8, N ? 'Polaris: north' : 'South celestial pole', 6, { cls: 'polelbl' });
  return `<figure>${svg(W, H, gg, 'sky')}<figcaption>${N ? 'The Plough points to Polaris, over the North Pole.' : 'The Southern Cross points to the south celestial pole.'}</figcaption></figure>`;
}

function sourcesPage() {
  const m = state.data.factsMeta;
  const items = [
    ['Countries, coasts, rivers and lakes', 'Natural Earth, 1:50 million (public domain). naturalearthdata.com'],
    ['Country facts', `mledoze/countries (Open Database License 1.0); population and gross domestic product (GDP): World Bank World Development Indicators (CC BY 4.0) via the datasets project. Built ${m.generatedAt}.`],
    ['Cities', 'Natural Earth populated places (public domain).'],
    ['Airports', 'OurAirports (public domain).'],
    ['The Earth by day and by night', 'NASA Earth Observatory: Blue Marble Next Generation and Black Marble (public domain).'],
    ['Plate boundaries', 'Bird, P. (2003). An updated digital model of plate boundaries. Geochemistry, Geophysics, Geosystems, 4(3). doi:10.1029/2001GC000252'],
    ['The world today', 'United States Geological Survey (USGS) earthquake feeds; NASA Earth Observatory Natural Event Tracker (EONET); and the atlas\u2019s live layers saved on the device. Each source\u2019s own terms apply.'],
    ['Stars and constellations', 'HYG database v3.8 (CC BY-SA 4.0); constellation lines from d3-celestial by Olaf Frohn (BSD 3-Clause).'],
    ['Moon, planets, eclipses and seasons', 'Astronomy Engine by Don Cross (MIT); Solar System Scope textures (CC BY 4.0); NASA Lunar Reconnaissance Orbiter; NASA Space Science Data Coordinated Archive landing sites.'],
    ['Projections', 'Šavrič, B., Patterson, T., & Jenny, B. (2019). The Equal Earth map projection. International Journal of Geographical Information Science, 33(3), 454–465. Snyder, J. P. (1987). Map projections: A working manual (USGS Professional Paper 1395).'],
    ['Daylight', 'NOAA Global Monitoring Laboratory, General solar position calculations.'],
  ];
  return page('Sources', `<dl class="srcs">${items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <p class="note">Global Intelligence Atlas is free software (GNU Affero General Public License v3.0). This book was drawn on the reader's own device from the files the atlas carries; nothing in it was sent anywhere. The full list of sources and assumptions is in docs/REFERENCES.md and docs/ASSUMPTIONS.md.</p>`, { kicker: 'Where everything comes from', id: 'sources' });
}

function subsolar(d) {
  const n = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5; const g = (2 * Math.PI / 365) * (n - 1);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const eot = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes() + eot;
  return [-(mins / 4 - 180), decl * 180 / Math.PI];
}

// ---------------------------------------------------------------- build and print
const want = (id) => !state.only || state.only.has(id);
async function build() {
  const out = $('#book'); const st = $('#bk-state');
  pages = []; flows.clear(); state.plateOf.clear(); state.cityPlate.clear();
  document.documentElement.style.setProperty('--pw', `${PAPER[state.paper].w}mm`); document.documentElement.style.setProperty('--ph', `${PAPER[state.paper].h}mm`); document.documentElement.style.setProperty('--m', `${MARGIN}mm`);
  $('#page-size').textContent = `@page { size: ${state.paper === 'a4' ? 'A4' : 'letter'} portrait; margin: 0 }`;
  document.body.classList.toggle('bw', state.bw);
  st.textContent = 'Drawing the maps…';
  state.data ??= await loadData();
  const today = want('today') || want('plates') ? await todayData() : null;
  const parts = [];
  const step = async (id, fn) => { if (!want(id)) return; curSec = id; st.textContent = `Drawing: ${SECTIONS.find((s) => s[0] === id)?.[1] ?? id}…`; await new Promise((r) => setTimeout(r)); parts.push(await fn()); };
  // continents are drawn first (they decide which page each country and city is on), then laid out in order
  curSec = 'continents';
  const contHtml = want('continents') ? PLATES.map((p, i) => continentPage(p, i + 1)).join('') : '';
  const contPages = pages.slice(); pages = [];
  await step('cover', coverPages);
  await step('world', worldPage);
  await step('space', spacePage);
  if (want('continents')) { parts.push(contHtml); pages.push(...contPages); }
  await step('plates', () => platesPage(today));
  await step('today', () => todayPages(today));
  await step('time', timePage);
  await step('countries', countryPages);
  await step('cities', cityPages);
  await step('airports', airportPages);
  await step('sky', skyPages);
  await step('moon', moonPage);
  await step('planets', planetsPage);
  await step('wayfinding', wayPages);
  await step('sources', sourcesPage);
  out.innerHTML = parts.join('');
  st.textContent = 'Laying out the lists…'; await new Promise((r) => setTimeout(r));
  layoutFlows(out); flows.clear();
  // page numbers, the contents and the "page" column of the gazetteer
  const secs = [...out.querySelectorAll('.page')];
  secs.forEach((s, i) => { const pn = s.querySelector('.pn'); if (pn) pn.textContent = String(i + 1); });
  const pageOfId = (id) => secs.findIndex((s) => s.id === `p-${id}`) + 1;
  const toc = out.querySelector('.toc');
  if (toc) toc.innerHTML = secs.map((s, i) => [s, i + 1]).filter(([s]) => s.id && !/cover|contents/.test(s.id)).map(([s, n]) => `<li><span>${esc(s.dataset.title)}</span><i></i><b>${n}</b></li>`).join('');
  for (const el of out.querySelectorAll('.pref')) { const p = PLATES[Number(el.dataset.plate) - 1]; el.textContent = p ? String(pageOfId(p.id)) : ''; }
  await Promise.all([...out.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; }))));
  // a list under a map that does not quite fit loses its last rows rather than running off the page
  for (const sec of secs) { const b = sec.querySelector('.pb'); const ts = [...sec.querySelectorAll('table.fit')]; let k = 0; while (b && ts.length && b.scrollHeight > b.clientHeight + 1 && k++ < 200) { const t = ts.reduce((a, x) => (x.rows.length > a.rows.length ? x : a)); t.deleteRow(-1); } }
  const cut = secs.filter((s) => { const b = s.querySelector('.pb'); return b && b.scrollHeight > b.clientHeight + 2; }).map((s) => s.dataset.title || s.id);
  document.body.dataset.overflow = cut.join('|');
  if (cut.length) console.warn('Atlas book: something does not fit on', cut);
  st.textContent = `${secs.length} pages, ${PAPER[state.paper].name}. Ready to print or save as a PDF.`;
  document.body.dataset.ready = '1';
  return secs.length;
}

function controls() {
  const q = new URLSearchParams(location.search);
  if (PAPER[q.get('paper')]) state.paper = q.get('paper');
  else if (/^en-(US|CA)|^es-(US|MX)/.test(navigator.language)) state.paper = 'letter';
  if (q.get('only')) state.only = new Set(q.get('only').split(','));
  state.bw = q.get('bw') === '1';
  const bar = $('#bk-bar');
  bar.innerHTML = `<a class="bk-back" href="./">← Back to the atlas</a>
    <label>Paper <select id="bk-paper">${Object.entries(PAPER).map(([k, p]) => `<option value="${k}"${k === state.paper ? ' selected' : ''}>${p.name}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="bk-bw"${state.bw ? ' checked' : ''}/> Black and white</label>
    <details class="bk-secs"><summary>Sections</summary>${SECTIONS.map(([id, n]) => `<label><input type="checkbox" data-sec="${id}"${want(id) ? ' checked' : ''}/> ${esc(n)}</label>`).join('')}</details>
    <button class="bk-print" id="bk-print" type="button">Print or save as PDF</button>
    <span id="bk-state" aria-live="polite"></span>`;
  $('#bk-paper').addEventListener('change', (e) => { state.paper = e.target.value; build(); });
  $('#bk-bw').addEventListener('change', (e) => { state.bw = e.target.checked; document.body.classList.toggle('bw', state.bw); });
  bar.addEventListener('change', (e) => {
    const s = e.target.dataset?.sec; if (!s) return;
    const on = new Set([...bar.querySelectorAll('[data-sec]')].filter((x) => x.checked).map((x) => x.dataset.sec));
    state.only = on.size === SECTIONS.length ? null : on; build();
  });
  $('#bk-print').addEventListener('click', () => window.print());
}

controls();
window.bookReady = build().catch((err) => { $('#bk-state').textContent = `Could not make the book: ${err.message}`; console.error(err); throw err; });
