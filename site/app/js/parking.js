// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.87: Car parks, how full they are now, as a sign of how busy shops and town centres are.
// Every car park that counts its own cars and publishes the count openly (about 800 today: Germany, Switzerland,
// France, Belgium and Hong Kong) is a pin coloured from empty (green) to full (red). Click one for its fill, the free
// places, how fresh the count is, how full it usually is at this hour of this weekday, this week against last week,
// its usual week as a chart and the spot from above. The panel ranks places by how busy their shopping car parks
// are against usual. Zoomed right in, car parks with no count are drawn too (OpenStreetMap), with an estimate only
// where at least three measured car parks of the same kind are nearby, and labelled as one.
// The numbers and the rules are in parkingmath.js; what is assumed is in docs/ASSUMPTIONS.md (v2.87).
import * as P from './parkingmath.js';
import { getFeed, getSnapshot } from './feeds.js';
import { fmtLat, fmtLng, haversineKm } from './astro.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-parking-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/parking.css', import.meta.url).href; l.dataset.parkingCss = '1'; document.head.appendChild(l); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)} %`);
const num = (x) => (x == null ? '—' : Number(x).toLocaleString('en-GB'));
const ago = (t, now = Date.now()) => { if (!t) return 'time not given'; const m = Math.round((now - t) / 60_000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/** Empty green → amber → full red (OKLCH-ish stops picked to stay apart for common colour blindness: lightness falls too). */
const STOPS = [[0, [94, 214, 140]], [0.5, [246, 196, 83]], [0.8, [255, 138, 61]], [1, [236, 64, 78]]];
export function fillColour(f) {
  if (f == null) return '#8a97a8';
  const x = Math.max(0, Math.min(1, f)); let i = 0; while (i < STOPS.length - 2 && x > STOPS[i + 1][0]) i++;
  const [a, ca] = STOPS[i]; const [b, cb] = STOPS[i + 1]; const t = (x - a) / (b - a || 1);
  return `rgb(${ca.map((v, k) => Math.round(v + (cb[k] - v) * t)).join(',')})`;
}
export const GREY = '#8a97a8'; export const FREE_ONLY = '#6fb7ff';
const colourOf = (r, now) => { const l = P.liveness(r, now); return l === 'live' ? fillColour(r.fill) : l === 'free' ? FREE_ONLY : l === 'flag' ? (r.flag === 'full' ? fillColour(1) : fillColour(0.3)) : GREY; };
const labelOf = (r, now) => { const l = P.liveness(r, now); return l === 'live' ? pct(r.fill) : l === 'free' ? `${num(r.free)} free` : l === 'flag' ? (r.flag === 'full' ? 'full' : 'space') : l === 'closed' ? 'closed' : l === 'stale' ? `${pct(r.fill)}?` : '?'; };
const LIVE_WORD = { live: 'Counted live', free: 'Free places counted live (capacity not published)', flag: 'Says only whether it is full', stale: 'Count is old', closed: 'Closed', nodata: 'No count from its operator now' };

// ---------------------------------------------------------------- the readings, shared by the layer and the Outlook
const S = { rows: [], usual: null, at: 0, via: '', loading: null, notes: {}, extra: new Map() };
async function direct() {
  const rows = []; const notes = {};
  const job = async (id, fn) => { try { const r = await fn(); rows.push(...r); notes[id] = `${r.length} car parks`; } catch (e) { notes[id] = `unavailable: ${e.message ?? e}`; } };
  await Promise.all([
    ...P.PARKENDD_CITIES.map((c) => job(`parkendd:${c}`, async () => P.fromParkenDD(await getFeed('parkendd', P.PARKENDD(c), { ttl: 4 * 60_000, timeout: 20_000 }), c))),
    job('hk', async () => { const [i, v] = await Promise.all([getFeed('hkparking', P.HK_INFO, { ttl: 24 * 3600_000, timeout: 25_000 }), getFeed('hkparking', P.HK_VACANCY, { ttl: 4 * 60_000, timeout: 25_000 })]); return P.fromHongKong(i, v); }),
    job('gent', async () => P.fromGent(await getFeed('gentparking', P.GENT, { ttl: 4 * 60_000 }))),
    job('strasbourg', async () => P.fromStrasbourg(await getFeed('sxbparking', P.STRASBOURG, { ttl: 4 * 60_000 }))),
  ]);
  return { rows, notes };
}
/** Loads (at most every 4 minutes) the live-data copy, or each source straight from the browser when that copy is missing or old. */
export async function loadReadings(force = false) {
  if (!force && S.at && Date.now() - S.at < 4 * 60_000) return S;
  if (S.loading) return S.loading;
  S.loading = (async () => {
    let rows = null;
    try {
      const j = await getSnapshot('parking', 'parking.json', { ttl: 4 * 60_000 });
      if (j?.rows?.length && Date.now() - Date.parse(j.generatedAt) < 45 * 60_000) { rows = P.unpack(j); S.via = 'snapshot'; S.notes = j.sources ?? {}; S.botAt = Date.parse(j.generatedAt); }
    } catch { /* not built yet: ask the sources */ }
    if (!rows) { const d = await direct(); rows = d.rows; S.notes = d.notes; S.via = 'direct'; }
    S.rows = rows; S.at = Date.now();
    try { S.usual = await getSnapshot('parking', 'parking-usual.json', { ttl: 30 * 60_000 }); } catch { /* not learned yet */ }
    return S;
  })();
  try { return await S.loading; } finally { S.loading = null; }
}
const allRows = () => P.mergeRows([...S.rows, ...S.extra.values()]);
/** For the Outlook (Business): notable measured readings, { id, place, lat, lng, label, title, evidence[], kind, score }. */
export async function parkingHints(n = 8) { await loadReadings(); return P.hints(allRows(), S.usual, Date.now(), n); }
export const CAVEAT = 'Car parks tell you about footfall, not profit: a full car park can mean a sale, a holiday, bad weather for walking or a closed rival; an empty one can mean online orders, a strike or road works. Compare the same car park with its own usual level, never one place with another.';

export function parkingLayer(api) {
  const osm = new Map(); let osmAt = null; let osmNote = '';
  const mbwAsked = { at: null, t: 0 };
  async function moreHere(v) {
    // Baden-Württemberg: MobiData BW round the view (thousands of sites, too many for the live-data copy)
    const [s, w, n, e] = P.BW_BOX;
    if (v.altitude < 0.35 && v.lat > s && v.lat < n && v.lng > w && v.lng < e) {
      const km = Math.min(25, Math.max(3, v.radiusKm));
      if (!mbwAsked.at || haversineKm(mbwAsked.at[0], mbwAsked.at[1], v.lat, v.lng) > km * 0.5 || Date.now() - mbwAsked.t > 5 * 60_000) {
        try { const j = await getFeed('mobidata', P.MOBIDATA(v.lat, v.lng, km * 1000), { ttl: 4 * 60_000, timeout: 20_000 }); for (const r of P.fromMobiData(j)) S.extra.set(r.id, r); mbwAsked.at = [v.lat, v.lng]; mbwAsked.t = Date.now(); } catch { /* the bot's copy has the main towns */ }
      }
    }
    // Zoomed right in: car parks with no count, from OpenStreetMap
    if (v.altitude < 0.02) {
      const m = Math.min(2500, Math.max(400, v.radiusKm * 800));
      if (!osmAt || haversineKm(osmAt[0], osmAt[1], v.lat, v.lng) > m / 1000 * 0.5) {
        try { const j = await getFeed('overpass', `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(P.osmQuery(v.lat, v.lng, m))}`, { ttl: 6 * 3600_000, timeout: 35_000 }); for (const r of P.fromOsm(j)) osm.set(r.id, r); osmAt = [v.lat, v.lng]; osmNote = ''; } catch (e) { osmNote = `OpenStreetMap car parks unavailable: ${e.message ?? e}`; }
        if (osm.size > 3000) for (const k of [...osm.keys()].slice(0, osm.size - 3000)) osm.delete(k);
      }
    }
  }

  const layer = {
    id: 'parking', group: 'econ', label: 'Car parks: how full (business activity)', swatch: '#f6a23d', on: false, refresh: 5 * 60_000, viewDependent: true, reloadOnView: true,
    pin: 'parking',
    legend: [['parking', 'Empty', fillColour(0.05)], ['parking', 'Half full', fillColour(0.5)], ['parking', 'Full', fillColour(1)], ['parking', 'No live count', GREY]],
    sources: ['parkendd', 'mobidata', 'hkparking', 'gentparking', 'sxbparking', 'osm', 'overpass', 'esri', 'esriwayback'],
    options: [{ id: 'kinds', label: 'Show', multi: true, choices: Object.entries(P.KINDS).map(([k, v]) => [k, v.label]), value: Object.keys(P.KINDS) }, { id: 'unknown', label: 'Car parks with no count (zoomed in)', choices: [['on', 'Show'], ['off', 'Hide']], value: 'on' }],
    async load(o, ctx) {
      const v = ctx.view; const kinds = new Set(o?.kinds ?? Object.keys(P.KINDS));
      await loadReadings();
      await moreHere(v);
      const now = Date.now(); const rows = allRows().filter((r) => kinds.has(r.kind));
      const unknown = (o?.unknown ?? 'on') === 'on' ? [...osm.values()].filter((r) => kinds.has(r.kind) && !rows.some((m) => Math.abs(m.lat - r.lat) < 0.0008 && Math.abs(m.lng - r.lng) < 0.0012)).map((r) => ({ ...r, est: P.estimateFor(r.lat, r.lng, r.kind, rows, { now }) })) : [];
      const live = rows.filter((r) => P.liveness(r, now) === 'live').length;
      return { rows, unknown, usual: S.usual, via: S.via, notes: S.notes, osmNote, now, live, statusNote: `${live.toLocaleString()} car parks counted live${S.via === 'snapshot' ? '' : ' (straight from the sources)'}` };
    },
    channels(d, ctx) {
      const v = ctx.view; const now = d.now;
      const near = v.altitude < 0.8 ? d.rows.filter((r) => haversineKm(v.lat, v.lng, r.lat, r.lng) < Math.max(3, v.radiusKm * 1.2)) : [];
      const rank = { live: 0, free: 1, flag: 1, stale: 2, closed: 3, nodata: 4 }; // a live count leads its cluster
      near.sort((a, b) => (rank[P.liveness(a, now)] - rank[P.liveness(b, now)]) || ((b.total ?? 0) - (a.total ?? 0)));
      const pts = near.slice(0, 500).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.003, r: 0.045 + Math.min(0.05, Math.sqrt(r.total ?? 100) / 900), color: colourOf(r, now), label: v.altitude < 0.12 ? labelOf(r, now) : '', tip: tip(`${r.name}: ${labelOf(r, now)}`, `${P.KINDS[r.kind]?.long ?? ''} · ${LIVE_WORD[P.liveness(r, now)]}${r.at ? `, ${ago(r.at, now)}` : ''}`), ref: { layer: 'parking', d: r } }));
      const unk = d.unknown.slice(0, 400).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.0025, r: 0.035, color: r.est ? fillColour(r.est.fill) : GREY, label: v.altitude < 0.01 ? (r.est ? `~${pct(r.est.fill)} est.` : '?') : '', tip: tip(r.name, r.est ? `No count. Estimate ~${pct(r.est.fill)} from ${r.est.n} measured ${P.KINDS[r.kind].long.toLowerCase()} car parks nearby` : 'No live count'), ref: { layer: 'parking', d: r } }));
      return {
        particles: [...new Set(d.rows.map((r) => colourOf(r, now)))].map((c) => ({ color: c, size: 2.2, pts: d.rows.filter((r) => colourOf(r, now) === c).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.0013 })) })),
        points: [...pts, ...unk],
        pick: d.rows.map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.0013, ref: { layer: 'parking', d: r } })),
      };
    },
    count: (d) => d.live.toLocaleString(),
    describe(r) { return card(r); },
    describeLayer(d) { const A = P.areas(d.rows, d.usual, d.now).filter((a) => a.live); return { rows: [['Counted live now', num(d.live)], ['Places', num(A.reduce((s, a) => s + a.places, 0))], ['Towns and districts', num(A.length)]] }; },
    panel(d) { return panelHtml(d); },
    learn: {
      what: 'How full car parks are right now, as a sign of how busy shops, town centres, stations and hospitals are. Every pin is a car park that counts its own cars and publishes the count openly, coloured from empty (green) to full (red). Click one for its free places, how fresh the count is, how full it usually is at this hour of this weekday, this week against last week, its usual week and the spot from above. The panel ranks towns by how busy their shopping car parks are against their usual level, which is the signal analysts read for retail footfall.',
      how: 'The live-data job reads every open car-park feed it knows every 20 minutes (ParkAPI for German and Swiss cities, MobiData BW for Baden-Württemberg, the Hong Kong Transport Department, and the cities of Ghent and Strasbourg) and learns, for each car park, its average fill at each hour of each weekday (it needs about two weeks before it shows "usual"). The browser reads that copy, or the feeds themselves when the copy is missing. A car park is "shopping" when its name names a shop, a department store or a shopping centre: a judgement, set out in docs/ASSUMPTIONS.md. Zoomed right in, OpenStreetMap adds car parks with no count; one gets an estimate only when at least three measured car parks of the same kind lie within 15 km, and is always marked as an estimate.',
      try: 'Open the panel on a Saturday afternoon and compare Nuremberg’s department-store car parks with a weekday; zoom into Strasbourg’s Rivetoile shopping centre; then into Kwun Tong in Hong Kong and its malls.',
      refs: ['parkendd', 'mobidata', 'hkparking', 'gentparking', 'sxbparking', 'osm', 'overpass', 'esriwayback', 'carcounting'],
    },
  };
  return layer;
}

// ---------------------------------------------------------------- the panel
function panelHtml(d) {
  if (!d) return '<p class="pk-sum">Loading the car parks…</p>';
  const A = P.areas(d.rows, d.usual, d.now).filter((a) => a.live);
  const shop = A.filter((a) => a.kinds.shopping).sort((x, y) => (Math.abs(y.kinds.shopping.vs?.pts ?? 0) - Math.abs(x.kinds.shopping.vs?.pts ?? 0)) || (y.kinds.shopping.places - x.kinds.shopping.places));
  const learning = !d.usual || !Object.keys(d.usual.lots ?? {}).length;
  const H = P.hints(d.rows, d.usual, d.now, 5);
  const bar = (f) => `<span class="pk-bar" style="--f:${Math.round((f ?? 0) * 100)}%;--c:${fillColour(f)}"><i></i></span>`;
  const vs = (k) => (k?.vs ? `<span class="pk-vs pk-${k.vs.tone}">${k.vs.pts > 0 ? '+' : ''}${k.vs.pts}</span>` : '<span class="pk-vs pk-none" title="still learning the usual level">·</span>');
  const wk = (k) => (k?.trend ? `<span class="pk-vs pk-${k.trend.pts >= 5 ? 'up' : k.trend.pts <= -5 ? 'down' : 'same'}">${k.trend.pts > 0 ? '+' : ''}${k.trend.pts.toFixed(0)}</span>` : '<span class="pk-vs pk-none">·</span>');
  return `<div class="pk-panel">
    <p class="pk-sum"><b>${num(d.live)}</b> car parks counted live in <b>${num(A.length)}</b> towns and districts${d.via === 'direct' ? ' (read straight from the sources)' : ''}.</p>
    <div class="pk-scale" aria-label="Colour scale"><span style="background:linear-gradient(90deg,${[0, 0.25, 0.5, 0.75, 1].map(fillColour).join(',')})"></span><small><i>empty</i><i>half</i><i>full</i></small></div>
    <p class="pk-kinds"><span class="pk-chip pk-m">Measured</span> counted by the car park <span class="pk-chip pk-e">Estimate</span> nearby counts, zoomed in <span class="pk-chip pk-u">Unknown</span> no count</p>
    ${H.length ? `<h4>Notable now</h4><ul class="pk-hints">${H.map((h) => `<li><button class="linkish" data-fly="${h.lat.toFixed(4)},${h.lng.toFixed(4)},0.05">${esc(h.title)}</button><small>${esc(h.evidence.join(' · '))}</small></li>`).join('')}</ul>` : ''}
    <h4>Shopping car parks by town</h4>
    ${learning ? '<p class="pk-note">The usual level for each hour of the week is still being learned (it takes about two weeks of counts), so the comparison columns fill in over time. Fill now is live already.</p>' : ''}
    ${shop.length ? `<table class="pk-table"><thead><tr><th scope="col">Town</th><th scope="col">Fill now</th><th scope="col" title="Percentage points against the usual fill for this hour and weekday">vs usual</th><th scope="col" title="Average daily fill, last 7 days against the 7 before, in points">Week</th></tr></thead><tbody>
      ${shop.slice(0, 14).map((a) => { const k = a.kinds.shopping; return `<tr><th scope="row"><button class="linkish" data-fly="${a.lat.toFixed(4)},${a.lng.toFixed(4)},0.06">${esc(a.city)}</button><small>${k.n} car parks · ${num(k.places)} places</small></th><td>${bar(k.fill)}${pct(k.fill)}</td><td>${vs(k)}</td><td>${wk(k)}</td></tr>`; }).join('')}
    </tbody></table>` : '<p class="pk-note">No shopping car park is counted live at the moment.</p>'}
    <details class="pk-more"><summary>All towns, every kind of car park</summary><table class="pk-table"><tbody>
      ${A.slice(0, 40).map((a) => `<tr><th scope="row"><button class="linkish" data-fly="${a.lat.toFixed(4)},${a.lng.toFixed(4)},0.06">${esc(a.city)}</button><small>${a.live} live${a.stale ? `, ${a.stale} old` : ''}</small></th><td>${bar(a.all)}${pct(a.all)}</td><td colspan="2">${Object.entries(a.kinds).map(([k, v]) => `<span class="pk-k" style="--c:${P.KINDS[k].color}" title="${esc(P.KINDS[k].long)}">${esc(P.KINDS[k].label)} ${pct(v.fill)}</span>`).join(' ')}</td></tr>`).join('')}
    </tbody></table></details>
    <details class="pk-more"><summary>What this can and cannot tell you</summary><p>${esc(CAVEAT)}</p><p>Hedge funds buy satellite counts of cars in retailers’ car parks for the same reason; this layer uses the car parks’ own counters instead, so it covers fewer places but is exact and live. For a car park with no counter, open its card and compare it from above at different dates (Esri Wayback).</p></details>
    ${d.osmNote ? `<p class="pk-note">${esc(d.osmNote)}</p>` : ''}
  </div>`;
}

// ---------------------------------------------------------------- the card
const tile = (lat, lng, z = 18) => { const n = 2 ** z; const x = Math.floor(((lng + 180) / 360) * n); const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n); return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`; };
const wayback = (lat, lng) => `https://livingatlas.arcgis.com/wayback/#mapCenter=${lng.toFixed(5)}%2C${lat.toFixed(5)}%2C18&mode=swipe`;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** The usual week: 7 rows of 24 hours, each cell coloured by the usual fill (hours shown in UTC, as learned). */
function weekChart(week, nowSlot) {
  if (!week || !week.some((x) => x != null)) return '';
  const W = 24 * 9; const H = 7 * 11;
  const cells = week.map((f, s) => `<rect x="${(s % 24) * 9}" y="${Math.floor(s / 24) * 11}" width="8" height="10" rx="1.5" fill="${f == null ? 'rgba(138,151,168,.18)' : fillColour(f)}"${s === nowSlot ? ' stroke="#fff" stroke-width="1.4"' : ''}><title>${DAYS[Math.floor(s / 24)]} ${String(s % 24).padStart(2, '0')}:00 UTC: ${f == null ? 'still learning' : `usually ${Math.round(f * 100)} % full`}</title></rect>`).join('');
  return `<figure class="pk-week"><svg viewBox="-26 -2 ${W + 28} ${H + 14}" role="img" aria-label="Usual fill for each hour of the week">${DAYS.map((d, i) => `<text x="-4" y="${i * 11 + 8}" text-anchor="end">${d}</text>`).join('')}${[0, 6, 12, 18].map((h) => `<text x="${h * 9}" y="${H + 10}">${h}h</text>`).join('')}${cells}</svg><figcaption>Its usual week (hours in UTC); the outlined square is now.</figcaption></figure>`;
}
function card(r) {
  const now = Date.now(); const l = P.liveness(r, now); const K = P.KINDS[r.kind] ?? P.KINDS.city;
  if (r.src === 'osm') {
    const e = r.est;
    return {
      title: r.name, sub: `${K.long} · ${e ? `estimate ~${pct(e.fill)}` : 'no live count'}`,
      html: `<div class="pk-gauge pk-est" style="--f:${Math.round((e?.fill ?? 0) * 100)}%;--c:${e ? fillColour(e.fill) : GREY}"><b>${e ? `~${pct(e.fill)}` : '?'}</b><span>${e ? 'Estimate, not a count' : 'Unknown'}</span></div>
        <p class="pk-why">${e ? `Nobody publishes a count for this car park. The estimate is the capacity-weighted fill of the ${e.n} ${esc(K.long.toLowerCase())} car parks counted live within ${e.km.toFixed(0)} km: it says how busy places like it are nearby, not how full this one is.` : 'Nobody publishes a count for this car park, and there are not three counted car parks of the same kind nearby to estimate from. Compare it from above at different dates instead.'}</p>
        ${aerial(r)}`,
      rows: [['Kind (judgement)', K.long], ...(r.shop ? [['Next to', r.shop]] : []), ['Places (mapped)', r.total ? num(r.total) : 'not mapped'], ['Type', r.type || '—'], ...(r.fee ? [['Fee', r.fee]] : []), ['Where', `${fmtLat(r.lat)}, ${fmtLng(r.lng)}`], ['Source', 'OpenStreetMap']],
      body: CAVEAT, links: [{ label: 'Compare from above at other dates (Esri Wayback)', url: wayback(r.lat, r.lng) }, { label: 'OpenStreetMap', url: r.url }], probe: [r.lat, r.lng],
    };
  }
  const u = P.usualAt(S.usual, r.id, now); const c = l === 'live' ? P.compareWords(r.fill, u) : null; const tr = P.weekTrend(S.usual, r.id);
  const big = l === 'live' ? pct(r.fill) : l === 'free' ? num(r.free) : l === 'flag' ? (r.flag === 'full' ? 'Full' : 'Space') : l === 'closed' ? 'Closed' : l === 'stale' ? pct(r.fill) : '?';
  const small = l === 'live' ? 'full now' : l === 'free' ? 'places free now' : l === 'stale' ? `full ${ago(r.at, now)}` : LIVE_WORD[l];
  const srcName = { parkendd: 'ParkAPI (ParkenDD)', mobidata: 'MobiData BW', hk: 'Hong Kong Transport Department', gent: 'City of Ghent', strasbourg: 'Eurométropole de Strasbourg' }[r.src] ?? r.src;
  return {
    title: r.name, sub: `${K.long} · ${r.city} · ${l === 'live' ? 'measured' : LIVE_WORD[l].toLowerCase()}`,
    html: `<div class="pk-gauge${l === 'live' ? '' : ' pk-dim'}" style="--f:${Math.round((r.fill ?? 0) * 100)}%;--c:${colourOf(r, now)}"><b>${esc(big)}</b><span>${esc(small)}</span></div>
      ${c ? `<p class="pk-cmp pk-${c.tone}"><b>${esc(c.word[0].toUpperCase() + c.word.slice(1))}</b>: usually ${pct(u)} at this hour on a ${new Date(now).toLocaleDateString('en-GB', { weekday: 'long' })} (${c.pts > 0 ? '+' : ''}${c.pts} points).</p>` : l === 'live' ? '<p class="pk-cmp pk-none">Its usual level for this hour is still being learned (about two weeks of counts).</p>' : ''}
      ${tr ? `<p class="pk-cmp pk-${tr.pts >= 5 ? 'up' : tr.pts <= -5 ? 'down' : 'same'}">This week ${pct(tr.now)} on average, last week ${pct(tr.before)} (${tr.pts > 0 ? '+' : ''}${tr.pts.toFixed(0)} points).</p>` : ''}
      ${weekChart(P.usualWeek(S.usual, r.id), P.slotOf(now))}
      ${aerial(r)}`,
    rows: [['Free places', r.free == null ? '—' : num(r.free)], ['Places', r.total ? num(r.total) : 'not published'], ['Count', `${LIVE_WORD[l]}${r.at ? `, ${ago(r.at, now)}` : ''}`], ['Kind (judgement from its name)', K.long], ['Town', r.city || '—'], ['Where', `${fmtLat(r.lat)}, ${fmtLng(r.lng)}`], ['Source', srcName]],
    body: `Measured: the car park counts the cars that enter and leave and publishes the free places. ${CAVEAT}`,
    links: [...(r.url ? [{ label: 'Operator’s page', url: r.url }] : []), { label: 'Compare from above at other dates (Esri Wayback)', url: wayback(r.lat, r.lng) }],
    probe: [r.lat, r.lng],
  };
}
const aerial = (r) => `<figure class="pk-aerial"><img src="${esc(tile(r.lat, r.lng))}" alt="The car park from above" loading="lazy" decoding="async" width="256" height="256" referrerpolicy="no-referrer"><span class="pk-pin" aria-hidden="true"></span><figcaption>From above (Esri World Imagery, an older picture, not live).</figcaption></figure>`;
