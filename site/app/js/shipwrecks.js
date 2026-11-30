// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.44: shipwrecks of the world (an idea from God's Eye View, whose Shipwrecks layer
// joins EMODnet and Wikidata). Every wreck in Wikidata with a position, asked live from the Wikidata Query Service
// (CC0): when it was lost, how many died, how deep it lies, its flag and, when the item has one, its own photograph
// on Wikimedia Commons (usually the ship afloat, before it was lost), which leads the card. Pure helpers are exported
// for tests.
import { getFeed } from './feeds.js';
import { haversineKm } from './astro.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && haversineKm(v.lat, v.lng, lat, lng) < v.radiusKm;

// Q852190 shipwreck. A wreck's loss date is its end of existence (P576) or, failing that, its point in time (P585);
// depth (P4511 vertical depth) comes normalised to metres.
export const WRECKS_SPARQL = `SELECT ?w ?wLabel ?coord ?lost ?when ?deaths ?depth ?countryLabel ?image ?built WHERE {
  ?w wdt:P31/wdt:P279? wd:Q852190; wdt:P625 ?coord.
  OPTIONAL { ?w wdt:P576 ?lost. } OPTIONAL { ?w wdt:P585 ?when. } OPTIONAL { ?w wdt:P571 ?built. }
  OPTIONAL { ?w wdt:P1120 ?deaths. } OPTIONAL { ?w p:P4511/psn:P4511/wikibase:quantityAmount ?depth. }
  OPTIONAL { ?w wdt:P17 ?country. } OPTIONAL { ?w wdt:P18 ?image. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} LIMIT 15000`;
export const wrecksUrl = () => `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(WRECKS_SPARQL)}`;

/** A Wikidata date ("1912-04-15T00:00:00Z", "-0480-…") → its year, or null. */
export const yearOf = (v) => { if (!v) return null; const s = String(v); const y = Number(s.slice(0, s.startsWith('-') ? 5 : 4)); return Number.isFinite(y) && y !== 0 ? y : null; };

/** Wikidata answer → one wreck per item: { id, name, lat, lng, year (lost), built, deaths, depth (m), country, file }. Newest loss first. */
export function parseWrecks(j) {
  const by = new Map();
  for (const b of j?.results?.bindings ?? []) {
    const id = String(b.w?.value ?? '').split('/').pop(); if (!/^Q\d+$/.test(id)) continue;
    const m = /Point\(([-\d.eE]+) ([-\d.eE]+)\)/.exec(b.coord?.value ?? ''); if (!m) continue;
    const lng = Number(m[1]); const lat = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const name = b.wLabel?.value; if (!name || name === id) continue;
    const old = by.get(id) ?? { id, name, lat, lng, year: null, built: null, deaths: null, depth: null, country: null, file: null };
    old.year ??= yearOf(b.lost?.value) ?? yearOf(b.when?.value);
    old.built ??= yearOf(b.built?.value);
    const d = Number(b.deaths?.value); if (Number.isFinite(d) && d >= 0) old.deaths = Math.max(old.deaths ?? 0, Math.round(d));
    const z = Math.abs(Number(b.depth?.value)); if (Number.isFinite(z) && z > 0 && z < 11_000) old.depth ??= Math.round(z);
    old.country ??= b.countryLabel?.value && !/^Q\d+$/.test(b.countryLabel.value) ? b.countryLabel.value : null;
    if (b.image?.value && !old.file) old.file = decodeURIComponent(b.image.value.split('/').pop()).replace(/_/g, ' ');
    by.set(id, old);
  }
  return [...by.values()].sort((a, b) => (b.deaths ?? -1) - (a.deaths ?? -1) || (b.year ?? -1e4) - (a.year ?? -1e4));
}
/** Colour by age: recent wrecks rust-orange, ancient ones deep teal. */
export function wreckColour(year) {
  if (year == null) return 'hsl(30, 25%, 62%)';
  const t = Math.min(1, Math.max(0, (2025 - year) / 600)); return `hsl(${24 + 150 * t}, ${70 - 20 * t}%, ${60 - 18 * t}%)`;
}
/** How long ago, in words. */
export function wreckAge(year, now = new Date().getUTCFullYear()) {
  if (year == null) return null;
  const n = now - year; if (n < 1) return 'this year';
  return year < 0 ? `${Math.abs(year)} BC, about ${n.toLocaleString('en')} years ago` : `${n.toLocaleString('en')} year${n === 1 ? '' : 's'} ago`;
}

export function shipwrecksLayer(api) {
  return {
    id: 'shipwrecks', group: 'places', label: 'Shipwrecks', swatch: '#d9824b', on: false, viewDependent: true, pin: 'anchor',
    sources: ['wikidata', 'commons'],
    async load() { return parseWrecks(await getFeed('wikidata', wrecksUrl(), { ttl: 7 * 86_400_000, timeout: 45_000 })); },
    channels(ds, ctx) {
      const v = ctx.view; const list = v.altitude > 1 ? ds.filter((d) => (d.deaths ?? 0) >= 100 || d.file) : ds.filter((d) => inView(v, d.lat, d.lng));
      return {
        points: list.slice(0, 4000).map((d) => ({ lat: d.lat, lng: d.lng, alt: 0.002, r: 0.08 + Math.min(0.28, Math.sqrt(d.deaths ?? 0) / 160), color: wreckColour(d.year), label: d.name, tip: tip(d.name, [d.year != null ? `lost ${d.year < 0 ? `${-d.year} BC` : d.year}` : null, d.deaths ? `${d.deaths.toLocaleString()} died` : null].filter(Boolean).join(' · ')), ref: { layer: 'shipwrecks', d } })),
        pick: (ds._pick ??= ds.map((d) => ({ lat: d.lat, lng: d.lng, alt: 0.002, ref: { layer: 'shipwrecks', d } }))),
      };
    },
    describeLayer: (ds) => ({ rows: [['Wrecks with a position', ds.length.toLocaleString()], ['Most lives lost', ds[0]?.deaths ? `${ds[0].name}, ${ds[0].deaths.toLocaleString()}` : '—']] }),
    describe(d) {
      const age = wreckAge(d.year);
      return {
        title: d.name, sub: [d.year != null ? `lost ${d.year < 0 ? `${-d.year} BC` : d.year}` : 'date of loss not recorded', d.country].filter(Boolean).join(' · '),
        photo: { file: d.file, q: d.name, what: 'This ship' },
        rows: [['Lost', d.year != null ? `${d.year < 0 ? `${-d.year} BC` : d.year}${age ? ` (${age})` : ''}` : '—'], ['Lives lost', d.deaths != null ? d.deaths.toLocaleString() : '—'], ['Depth', d.depth ? `${d.depth.toLocaleString()} m` : '—'], ['Built', d.built != null ? String(d.built) : '—'], ['Flag', d.country ?? '—']],
        links: [{ label: 'Wikidata', url: `https://www.wikidata.org/wiki/${d.id}` }],
        wiki: d.name, probe: [d.lat, d.lng],
      };
    },
    learn: {
      what: 'Shipwrecks from Wikidata, coloured by age (recent ones orange, ancient ones teal) and sized by lives lost; zoomed out, the ones with a photo or 100 or more dead. Click one for when it was lost, how many died, how deep it lies and a photograph of the ship.',
      how: 'Wikidata is the free knowledge base behind Wikipedia. The atlas asks its query service for every item that is a shipwreck with a position, once a week. Positions are as recorded, often approximate for old wrecks; many wrecks known to divers are not in Wikidata.',
      try: 'Fly to the North Atlantic south of Newfoundland and turn this on: the Titanic lies at 41.7° N, 49.9° W.',
      refs: ['wikidata', 'commons'],
    },
  };
}
