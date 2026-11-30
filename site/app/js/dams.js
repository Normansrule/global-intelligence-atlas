// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.43: dams of the world (an idea from God's Eye View, which counts and ranks dams).
// Every dam in Wikidata with a position and a height of 30 m or more, asked live from the Wikidata Query Service
// (CC0): its height, river, country, the year it was built, its hydro capacity and, when the item has one, its own
// photograph on Wikimedia Commons, which leads the card. Pure helpers are exported for tests.
import { getFeed } from './feeds.js';
import { haversineKm } from './astro.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && haversineKm(v.lat, v.lng, lat, lng) < v.radiusKm;

// Heights and capacities come normalised to SI units (psn:), so a height entered in feet is still read in metres.
export const DAMS_SPARQL = `SELECT ?d ?dLabel ?coord ?h ?riverLabel ?countryLabel ?inc ?image ?w WHERE {
  ?d wdt:P31/wdt:P279? wd:Q12323; wdt:P625 ?coord; p:P2048/psn:P2048/wikibase:quantityAmount ?h.
  FILTER(?h >= 30 && ?h <= 400)
  OPTIONAL { ?d wdt:P177 ?river. } OPTIONAL { ?d wdt:P17 ?country. } OPTIONAL { ?d wdt:P571 ?inc. }
  OPTIONAL { ?d wdt:P18 ?image. } OPTIONAL { ?d p:P2109/psn:P2109/wikibase:quantityAmount ?w. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} LIMIT 12000`;
export const damsUrl = () => `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(DAMS_SPARQL)}`;

/** Wikidata answer → one dam per item: { id, name, lat, lng, height (m), river, country, year, file, mw }. */
export function parseDams(j) {
  const by = new Map();
  for (const b of j?.results?.bindings ?? []) {
    const id = String(b.d?.value ?? '').split('/').pop(); if (!/^Q\d+$/.test(id)) continue;
    const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(b.coord?.value ?? ''); if (!m) continue;
    const lng = Number(m[1]); const lat = Number(m[2]); const h = Number(b.h?.value);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !(h >= 30)) continue;
    const name = b.dLabel?.value; if (!name || name === id) continue;
    const old = by.get(id) ?? { id, name, lat, lng, height: h, river: null, country: null, year: null, file: null, mw: null };
    old.height = Math.max(old.height, h);
    old.river ??= b.riverLabel?.value && !/^Q\d+$/.test(b.riverLabel.value) ? b.riverLabel.value : null;
    old.country ??= b.countryLabel?.value ?? null;
    const y = b.inc?.value ? Number(String(b.inc.value).slice(0, b.inc.value.startsWith('-') ? 5 : 4)) : null; if (Number.isFinite(y) && y > 0) old.year ??= y;
    if (b.image?.value && !old.file) old.file = decodeURIComponent(b.image.value.split('/').pop()).replace(/_/g, ' ');
    const w = Number(b.w?.value); if (Number.isFinite(w) && w > 0) old.mw = Math.max(old.mw ?? 0, Math.round(w / 1e6));
    by.set(id, old);
  }
  return [...by.values()].sort((a, b) => b.height - a.height);
}
/** Colour by height: a 30 m dam pale, the 300 m giants deep blue. */
export function damColour(h) { const t = Math.min(1, Math.max(0, (h - 30) / 220)); return `hsl(${205 + 20 * t}, ${60 + 30 * t}%, ${78 - 38 * t}%)`; }
/** How it compares, in words, to things people know. */
export function damWords(h) {
  if (h >= 300) return 'taller than the Eiffel Tower’s top platform';
  if (h >= 220) return 'about as tall as the Hoover Dam';
  if (h >= 150) return 'taller than the Great Pyramid';
  if (h >= 93) return 'taller than the Statue of Liberty with its pedestal';
  if (h >= 46) return 'about as tall as a 15-storey building';
  return 'about as tall as a 10-storey building';
}

export function damsLayer(api) {
  return {
    id: 'dams', group: 'infra', label: 'Dams', swatch: '#6fb7ff', on: false, viewDependent: true, pin: 'hydro',
    sources: ['wikidata', 'commons'],
    async load() { return parseDams(await getFeed('wikidata', damsUrl(), { ttl: 7 * 86_400_000, timeout: 45_000 })); },
    channels(ds, ctx) {
      const v = ctx.view; const list = v.altitude > 1 ? ds.filter((d) => d.height >= 150) : ds.filter((d) => inView(v, d.lat, d.lng));
      return {
        points: list.slice(0, 4000).map((d) => ({ lat: d.lat, lng: d.lng, alt: 0.003 + Math.min(0.05, d.height / 6000), r: 0.07 + Math.min(0.3, d.height / 900), color: damColour(d.height), label: d.name, tip: tip(d.name, `${Math.round(d.height)} m high${d.river ? ` · ${d.river}` : ''}`), ref: { layer: 'dams', d } })),
        pick: (ds._pick ??= ds.map((d) => ({ lat: d.lat, lng: d.lng, alt: 0.003, ref: { layer: 'dams', d } }))),
      };
    },
    describeLayer: (ds) => ({ rows: [['Dams 30 m or higher', ds.length.toLocaleString()], ['Tallest', ds[0] ? `${ds[0].name}, ${Math.round(ds[0].height)} m` : '—']] }),
    describe(d) {
      const ds = api.state.data.dams ?? []; const rank = ds.indexOf(d) + 1;
      return {
        title: d.name, sub: [d.river ? `on the ${d.river}` : null, d.country].filter(Boolean).join(' · '),
        photo: { file: d.file, q: d.name, what: 'This dam' },
        rows: [['Height', `${Math.round(d.height)} m (${damWords(d.height)})`], ...(rank ? [['Rank by height', `${rank.toLocaleString()} of ${ds.length.toLocaleString()} in Wikidata`]] : []), ['Built', d.year ?? '—'], ['River', d.river ?? '—'], ['Hydro capacity', d.mw ? `${d.mw.toLocaleString()} MW` : '—']],
        links: [{ label: 'Wikidata', url: `https://www.wikidata.org/wiki/${d.id}` }],
        wiki: d.name, probe: [d.lat, d.lng],
      };
    },
    learn: {
      what: 'Dams 30 m or higher, from Wikidata, sized and shaded by height; zoomed out, the ones of 150 m or more. Click one for its height, river, the year it was built, its hydro capacity and its own photograph.',
      how: 'Wikidata is the free knowledge base behind Wikipedia. The atlas asks its query service for every item that is a dam (or a kind of dam) with a position and a height, normalised to metres, once a week. Coverage is best in Europe, North America, China and Japan; small dams are often missing.',
      try: 'Fly to the Yangtze above Yichang, then turn on Power plants: the Three Gorges Dam is both.',
      refs: ['wikidata', 'commons'],
    },
  };
}
