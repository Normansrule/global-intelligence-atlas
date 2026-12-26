// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.89 US airport delays: the Federal Aviation Administration's (FAA) National Airspace
// System status: ground stops, ground delay programs, arrival and departure delays, deicing and closures at US
// airports, as the FAA's Air Traffic Control System Command Center publishes them. The FAA's feed is XML without
// CORS headers, so the live-data job (tools/fetch-live.mjs) reads it every few minutes into faa-delays.json; the
// desktop app and a configured proxy can read the FAA directly. Parsing is plain text matching, so the same code
// runs in Node (the job) and in the browser.
import { getFeed, getSnapshot, getLocal } from './feeds.js';
import { FAA_URL, parseFaa, byAirport, KINDS, plainReason, oneLine } from './faamath.js';

export { FAA_URL, parseFaa, byAirport, KINDS, plainReason, oneLine, minutesOf } from './faamath.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;

// ------------------------------------------------------------------ the layer
let airportsByCode = null;
async function airports() {
  if (airportsByCode) return airportsByCode;
  const d = await getLocal('data/airports.json'); airportsByCode = new Map();
  for (const [iata, icao, name, lat, lng, , city, cc] of d.rows) {
    if (cc !== 'US' && cc !== 'PR' && cc !== 'GU' && cc !== 'VI') continue;
    const a = { iata, icao, name, lat, lng, city };
    if (iata) airportsByCode.set(iata, a);
    if (icao && /^K[A-Z]{3}$/.test(icao) && !airportsByCode.has(icao.slice(1))) airportsByCode.set(icao.slice(1), a);
  }
  return airportsByCode;
}

export const faaDelaysLayer = {
  id: 'faadelays', group: 'live', label: 'US airport delays', swatch: '#ef7a52', on: false, refresh: 5 * 60_000, pin: 'plane',
  sources: ['faanas', 'livedata'],
  async load() {
    let parsed = null; let via = 'snapshot';
    try { const j = await getSnapshot('faanas', 'faa-delays.json', { ttl: 4 * 60_000 }); parsed = { updated: j.updated, items: j.items ?? [], at: j.generatedAt }; } catch { /* no snapshot: try the FAA itself */ }
    if (!parsed) { const x = await getFeed('faanas', FAA_URL, { type: 'text', ttl: 4 * 60_000 }); parsed = { ...parseFaa(x), at: new Date().toISOString() }; via = 'faa'; }
    const codes = await airports();
    const list = byAirport(parsed.items).map((a) => ({ ...a, apt: codes.get(a.arpt) ?? null }));
    return { ...parsed, via, list, placed: list.filter((a) => a.apt) };
  },
  channels(d) {
    const points = d.placed.map((a) => {
      const k = KINDS[a.worst];
      return { lat: a.apt.lat, lng: a.apt.lng, alt: 0.012, r: 0.2 + k.rank * 0.05, color: k.colour, label: `${a.arpt} · ${k.word}`, tip: tip(`${a.arpt} · ${k.word}`, oneLine(a.list[0])), ref: { layer: 'faadelays', d: a } };
    });
    const rings = d.placed.filter((a) => a.worst === 'stop' || a.worst === 'gdp').map((a) => ({ lat: a.apt.lat, lng: a.apt.lng, color: KINDS[a.worst].colour, maxR: 1.2, speed: 0.8, period: 1800 }));
    return { points, rings };
  },
  describe(a) {
    const k = KINDS[a.worst]; const apt = a.apt;
    return {
      title: `${apt?.name ?? a.arpt}`, sub: `${a.arpt}${apt?.city ? ` · ${apt.city}` : ''} · ${k.word}`,
      html: `<div class="faa">
        ${a.list.map((p) => `<div class="faa-row" style="--c:${KINDS[p.kind].colour}"><b>${esc(KINDS[p.kind].word)}</b><span>${esc(oneLine(p))}</span><small>Reason: ${esc(plainReason(p))}</small></div>`).join('')}
        <p class="muted">From the FAA’s National Airspace System status (Air Traffic Control System Command Center). Delays here are the FAA’s programs for the whole airport, not one flight’s delay.</p>
        <p><a href="https://nasstatus.faa.gov/" target="_blank" rel="noopener">FAA National Airspace System status</a></p></div>`,
    };
  },
  describeLayer(d) {
    const n = (k) => d.list.filter((a) => a.list.some((p) => p.kind === k)).length;
    return { rows: [['Airports affected', String(d.list.length)], ['Ground stops', String(n('stop'))], ['Ground delay programs', String(n('gdp'))], ['Arrival or departure delays', String(n('delay'))], ['Closures', String(n('closure'))], ['FAA update', d.updated || '—']] };
  },
  learn: {
    what: 'Where the US Federal Aviation Administration is holding or slowing traffic right now: ground stops (red: flights to the airport wait at their departure airports), ground delay programs (orange: flights get later departure times), general arrival and departure delays (amber), deicing (blue) and closures (grey).',
    how: 'The FAA’s Air Traffic Control System Command Center publishes the National Airspace System status as an XML feed. The atlas’s live-data job reads it every few minutes; the desktop app can read it directly. Airports are placed from OurAirports by their FAA or IATA code.',
    try: 'On a stormy summer afternoon, look at the New York airports and Atlanta: a ground stop at one hub soon shows up as delays elsewhere.',
    refs: ['faanas', 'faaatcscc', 'ourairports'],
  },
};
