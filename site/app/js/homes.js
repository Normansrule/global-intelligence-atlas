// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.73: Homes, the way a property site shows them. Zoom in to a town and every home for
// sale or recently sold appears as a price tag; click one for the card: price, bedrooms, bathrooms, size, price per
// square foot, days on the market, its price history, the listing office, an aerial picture of the spot and photos
// taken nearby, and where to look further.
//  • For sale (United States): RentCast's sale listings, with your own free key (kept in this browser only; nothing
//    is stored on a server and no listing is republished by the site).
//  • Sold (France): every sale registered with the tax authority (DVF open data, through Cerema's API).
//  • Sold (England and Wales): HM Land Registry Price Paid Data for the postcodes around the view.
// Everywhere else, and next to every card, the listing sites for that place. The reading of each source is in
// homesmath.js; what is assumed is in docs/ASSUMPTIONS.md (v2.73).
import * as H from './homesmath.js';
import { getFeed } from './feeds.js';
import { fmtLat, fmtLng, haversineKm } from './astro.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-homes-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/homes.css', import.meta.url).href; l.dataset.homesCss = '1'; document.head.appendChild(l); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const num = (x, d = 0) => (x == null ? '—' : Number(x).toLocaleString('en-GB', { maximumFractionDigits: d }));
const day = (iso) => { if (!iso) return '—'; const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : iso; };
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && haversineKm(v.lat, v.lng, lat, lng) < v.radiusKm;

export const COLOUR = { sale: '#ff5a5f', sold: '#a98bff' };
const KEY = 'gia-rentcast';
const CACHE = 'gia-rentcast-cache';
const store = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }, set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private window */ } } };
const MAX_ROWS = 4000;

/** RentCast's free plan counts every call, so each area's answer is kept in this browser for a day (30 areas). */
const cache = {
  all() { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } },
  get(k) { const c = this.all()[k]; return c && Date.now() - c.t < 24 * 3600_000 ? c.rows : null; },
  put(k, rows) { try { const c = this.all(); c[k] = { t: Date.now(), rows }; const keys = Object.keys(c).sort((a, b) => c[b].t - c[a].t); for (const old of keys.slice(30)) delete c[old]; localStorage.setItem(CACHE, JSON.stringify(c)); } catch { /* full or private */ } },
};

export function homesLayer(api) {
  const rows = new Map(); const asked = new Map(); // source → last [lat, lng, km] asked, so a small move asks nothing new
  const note = { rentcast: '', dvf: '', ppd: '', calls: 0, lastCall: 0 };
  let last = null; let lastKey = '';
  const add = (list) => { for (const r of list) rows.set(r.id, r); if (rows.size > MAX_ROWS) { const drop = [...rows.keys()].slice(0, rows.size - MAX_ROWS); for (const k of drop) rows.delete(k); } };
  const fresh = (src, v, km) => { const a = asked.get(src); return !a || haversineKm(a[0], a[1], v.lat, v.lng) > km * 0.6 || Math.abs(a[2] - km) > km * 0.5; };

  async function forSale(v, km) {
    if (!store.get()) { note.rentcast = 'add your free RentCast key (Layers → Homes) to see homes for sale here'; return; }
    if (!fresh('rentcast', v, km)) return;
    const miles = Math.min(10, km / 1.609); const k = `${v.lat.toFixed(2)},${v.lng.toFixed(2)},${Math.round(miles)}`;
    const hit = cache.get(k); if (hit) { add(hit); asked.set('rentcast', [v.lat, v.lng, km]); note.rentcast = `${hit.length} homes for sale (saved earlier today)`; return; }
    if (Date.now() - note.lastCall < 15_000) return; // at most one call every 15 s while you pan
    note.lastCall = Date.now(); note.calls++;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20_000);
    try {
      const r = await fetch(H.rentcastUrl(v.lat, v.lng, miles), { headers: { 'X-Api-Key': store.get(), Accept: 'application/json' }, signal: ctl.signal });
      if (r.status === 401 || r.status === 403) { note.rentcast = 'RentCast refused the key: check it in your RentCast dashboard'; return; }
      if (r.status === 429) { note.rentcast = 'your RentCast plan’s calls are used up for now'; return; }
      if (!r.ok) { note.rentcast = `RentCast answered ${r.status}`; return; }
      const list = H.fromRentCast(await r.json()); cache.put(k, list); add(list); asked.set('rentcast', [v.lat, v.lng, km]);
      note.rentcast = `${list.length} homes for sale within ${miles.toFixed(1)} miles`;
    } catch (e) { note.rentcast = e.name === 'AbortError' ? 'RentCast took too long to answer' : 'RentCast could not be reached from this page (try the desktop app)'; } finally { clearTimeout(tm); }
  }
  async function soldFrance(v, km) {
    if (!fresh('dvf', v, km)) return;
    try {
      const j = await getFeed('dvf', H.dvfUrl(v.lat, v.lng, Math.min(2, km), new Date().getFullYear() - 3), { ttl: 24 * 3600_000, timeout: 25_000 });
      const list = H.fromDVF(j); add(list); asked.set('dvf', [v.lat, v.lng, km]); note.dvf = `${list.length} homes sold in the last three years`;
    } catch (e) { note.dvf = `French sales unavailable: ${e.message ?? e}`; }
  }
  async function soldEnglandWales(v, km) {
    if (!fresh('ppd', v, km)) return;
    try {
      const pc = await getFeed('postcodes', H.postcodesUrl(v.lat, v.lng, Math.min(2000, km * 1000)), { ttl: 24 * 3600_000 });
      const at = new Map((pc.result ?? []).map((p) => [p.postcode, [p.latitude, p.longitude]]));
      if (!at.size) { note.ppd = 'no postcodes here'; asked.set('ppd', [v.lat, v.lng, km]); return; }
      const since = new Date(Date.now() - 2 * 365.25 * 86400_000).toISOString().slice(0, 10);
      const j = await getFeed('landregistry', H.ppdUrl(H.ppdQuery([...at.keys()], since)), { ttl: 24 * 3600_000, timeout: 30_000 });
      const list = H.fromPPD(j, at); add(list); asked.set('ppd', [v.lat, v.lng, km]); note.ppd = `${list.length} homes sold in the last two years`;
    } catch (e) { note.ppd = `Land Registry sales unavailable: ${e.message ?? e}`; }
  }

  const layer = {
    id: 'homes', group: 'econ', label: 'Homes for sale and sold (zoom in)', swatch: COLOUR.sale, on: false, viewDependent: true, reloadOnView: true, pin: 'house',
    legend: [['house', 'For sale', COLOUR.sale], ['house', 'Sold', COLOUR.sold]],
    sources: ['rentcast', 'dvf', 'cerema', 'landregistry', 'postcodesio', 'esri'],
    options: [{ id: 'show', label: 'Show', multi: true, choices: [['sale', 'For sale'], ['sold', 'Sold']], value: ['sale', 'sold'] }],
    async load(o, ctx) {
      const v = ctx.view; const km = Math.max(0.5, Math.min(6, v.radiusKm * 0.7)); const want = new Set(o?.show ?? ['sale', 'sold']);
      if (v.altitude < 0.06) {
        const jobs = [];
        if (want.has('sale') && H.covers('US', v.lat, v.lng)) jobs.push(forSale(v, km));
        if (want.has('sold') && H.covers('FR', v.lat, v.lng)) jobs.push(soldFrance(v, km));
        if (want.has('sold') && H.covers('EW', v.lat, v.lng)) jobs.push(soldEnglandWales(v, km));
        await Promise.all(jobs);
      }
      const key = `${rows.size}|${note.rentcast}|${note.dvf}|${note.ppd}|${[...want].join()}`; if (last && key === lastKey) return last;
      lastKey = key;
      const list = [...rows.values()].filter((r) => want.has(r.status));
      last = { rows: list, want, zoomed: v.altitude < 0.06, notes: { ...note }, statusNote: list.length ? `${list.length.toLocaleString()} homes loaded` : 'zoom in to a town to load homes' };
      return last;
    },
    channels(d, ctx) {
      const v = ctx.view; const near = v.altitude < 0.3 ? d.rows.filter((r) => inView(v, r.lat, r.lng)) : [];
      near.sort((a, b) => haversineKm(v.lat, v.lng, a.lat, a.lng) - haversineKm(v.lat, v.lng, b.lat, b.lng));
      return {
        particles: (d._particles ??= ['sale', 'sold'].map((s) => ({ color: COLOUR[s], size: 1.6, pts: d.rows.filter((r) => r.status === s).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.0013 })) })).filter((g) => g.pts.length)),
        points: near.slice(0, 600).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.003, r: 0.05, color: COLOUR[r.status], label: H.priceTag(r.price, r.cur), tip: tip(H.priceTag(r.price, r.cur), tagLine(r)), ref: { layer: 'homes', d: r } })),
        pick: (d._pick ??= d.rows.map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.0013, ref: { layer: 'homes', d: r } }))),
      };
    },
    count: (d) => d.rows.length.toLocaleString(),
    describe(r) { return card(r, api); },
    describeLayer(d) {
      const s = H.areaStats(d.rows);
      return { rows: [['For sale', num(s.sale)], ...(s.saleMedian ? [['Middle asking price', H.priceFull(s.saleMedian, s.saleCur)]] : []), ...(s.perSqft ? [['Middle price per sq ft', `$${num(s.perSqft)}`]] : []), ['Sold', num(s.sold)], ...(s.soldMedian ? [['Middle sold price', H.priceFull(s.soldMedian, s.soldCur)]] : []), ...(s.perM2 ? [['Middle price per m² (France)', `€${num(s.perM2)}`]] : [])] };
    },
    panel(d) {
      const v = api?.view?.() ?? { lat: 0, lng: 0, radiusKm: 3 };
      const cc = ccAt(v.lat, v.lng); const place = api?.placeName?.(v.lat, v.lng) ?? '';
      const n = d?.notes ?? note; const s = d ? H.areaStats(d.rows) : null;
      const lines = [n.rentcast && ['For sale (US)', n.rentcast], n.ppd && ['Sold (England and Wales)', n.ppd], n.dvf && ['Sold (France)', n.dvf]].filter(Boolean);
      return `<div class="hm-panel">
        ${s && (s.sale || s.sold) ? `<p class="hm-sum"><b>${num(s.sale)}</b> for sale${s.saleMedian ? ` · middle ${esc(H.priceFull(s.saleMedian, s.saleCur))}` : ''} · <b>${num(s.sold)}</b> sold${s.soldMedian ? ` · middle ${esc(H.priceFull(s.soldMedian, s.soldCur))}` : ''}</p>` : `<p class="hm-sum">${d?.zoomed ? 'No homes loaded here yet.' : 'Zoom in to a town to load homes.'}</p>`}
        ${lines.length ? `<ul class="hm-notes">${lines.map(([a, b]) => `<li><b>${esc(a)}:</b> ${esc(b)}</li>`).join('')}</ul>` : ''}
        <form class="hm-key" data-homes-key><label>RentCast key for homes for sale in the US <a href="https://app.rentcast.io/app/api" target="_blank" rel="noopener">(free)</a></label>
          <span class="row"><input type="password" autocomplete="off" placeholder="${store.get() ? '••••••••' : 'Paste your key'}" aria-label="RentCast key"><button class="btn" type="submit">Save</button>${store.get() ? '<button class="btn ghost" type="button" data-homes-forget>Forget</button>' : ''}</span>
          <small>Kept in this browser only. The free plan allows a limited number of calls a month, so each area is asked once a day.</small></form>
        <p class="hm-further">Look at homes for sale ${place ? `near ${esc(place)}` : 'here'}: ${H.lookFurther(cc, v.lat, v.lng, place.replace(/^near /, ''), Math.max(1, v.radiusKm)).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>
      </div>`;
    },
    learn: {
      what: 'Homes the way a property site shows them: zoom in to a town and every home for sale or recently sold appears as a price tag (red for sale, violet sold). Click one for its price, rooms, size, price per square foot or metre, days on the market, price history, the listing office, an aerial picture of the spot and photos taken nearby, then open the listing sites for that place. Homes for sale come from RentCast in the United States with your own free key; homes sold come from the official open records of France and of England and Wales.',
      how: 'In the United States the layer asks RentCast for listings round the middle of the view (it gathers public listings from listing services; the key stays in your browser, and each area is asked at most once a day). In France it asks Cerema’s open API for the sales the tax authority registered (Demandes de valeurs foncières, DVF) in a small box round the view; in England and Wales it finds the postcodes round the view (postcodes.io) and asks HM Land Registry for their sales at full market value in the last two years. Sales are placed at the parcel or postcode and named by street only, without the house number. Elsewhere there is no open source of listings, so the panel links to the main listing sites for that country.',
      try: 'Zoom into a Paris arrondissement and compare the price per square metre with a village in the Creuse; then into Manchester and compare terraced houses with flats; then, with a RentCast key, into Austin, Texas.',
      refs: ['rentcast', 'dvf', 'cerema', 'landregistry', 'postcodesio'],
    },
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('submit', (e) => {
      const f = e.target.closest?.('[data-homes-key]'); if (!f) return;
      e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v || v === '••••••••') return;
      store.set(v); document.activeElement?.blur?.(); /* so the panel can redraw with the answer */ asked.delete('rentcast'); note.lastCall = 0; note.rentcast = 'key saved: looking for homes for sale'; api?.toast?.('RentCast key saved in this browser'); api?.refreshLayer?.('homes');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-homes-forget]')) return;
      store.set(''); try { localStorage.removeItem(CACHE); } catch { /* private window */ }
      for (const [k, r] of rows) if (r.src === 'rentcast') rows.delete(k);
      note.rentcast = ''; asked.delete('rentcast'); api?.toast?.('RentCast key and saved listings removed from this browser'); api?.refreshLayer?.('homes');
    });
  }
  return layer;
}

/** "3 bd · 2 ba · 1,850 sq ft" or "Flat · 64 m² · sold 3 Mar 2025". */
export function tagLine(r) {
  if (r.status === 'sale') return [r.beds != null ? `${r.beds === 0 ? 'Studio' : `${r.beds} bd`}` : '', r.baths != null ? `${r.baths} ba` : '', r.sqft ? `${num(r.sqft)} sq ft` : '', r.type].filter(Boolean).join(' · ');
  return [r.type, r.m2 ? `${num(r.m2)} m²` : '', r.date ? `sold ${day(r.date)}` : ''].filter(Boolean).join(' · ');
}
const ccAt = (lat, lng) => {
  const f = typeof window !== 'undefined' ? window.gia?.countryAt?.(lat, lng) : null; const cc = f?.properties?.['ISO3166-1-Alpha-2'];
  if (cc) return cc; if (H.covers('US', lat, lng)) return 'US'; if (H.covers('FR', lat, lng)) return 'FR'; if (H.covers('EW', lat, lng)) return 'GB'; return '';
};
const imagery = (lat, lng, z = 18) => { const t = H.tileOf(lat, lng, z); return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${t.z}/${t.y}/${t.x}`; };

/** The card for one home: price first, then the figures, its history and where to look further. */
function card(r, api) {
  const sale = r.status === 'sale'; const place = api?.placeName?.(r.lat, r.lng) ?? '';
  const where = r.street || place || `${fmtLat(r.lat)}, ${fmtLng(r.lng)}`;
  const per = sale && r.sqft > 100 ? r.price / r.sqft : r.m2 > 9 ? r.price / r.m2 : null;
  const facts = sale
    ? [['Type', [r.type, r.listingType && r.listingType !== 'Standard' ? r.listingType.toLowerCase() : ''].filter(Boolean).join(', ') || '—'], ['Bedrooms', r.beds == null ? '—' : r.beds === 0 ? 'Studio' : r.beds], ['Bathrooms', r.baths ?? '—'],
      ['Size', r.sqft ? `${num(r.sqft)} sq ft (${num(r.sqft * 0.0929)} m²)` : '—'], ...(per ? [['Price per sq ft', `$${num(per)}`]] : []), ...(r.lot ? [['Lot', `${num(r.lot)} sq ft`]] : []), ...(r.year ? [['Built', r.year]] : []),
      ...(r.hoa ? [['HOA (homeowners association) fee', `$${num(r.hoa)} a month`]] : []), ['Listed', day(r.listed)], ...(r.dom != null ? [['Days on the market', num(r.dom)]] : []), ['Last seen listed', day(r.seen)],
      ...(r.office ? [['Listed by', [r.agent, r.office].filter(Boolean).join(', ')]] : []), ...(r.builder ? [['Builder', r.builder]] : []), ...(r.mls ? [['MLS (Multiple Listing Service) number', r.mls]] : []), ['Source', 'RentCast (public listings)']]
    : [['Type', r.type || '—'], ...(r.m2 ? [['Floor area', `${num(r.m2)} m² (${num(r.m2 * 10.764)} sq ft)`]] : []), ...(per ? [['Price per m²', H.priceFull(per, r.cur)]] : []), ['Sold on', day(r.date)],
      ...(r.tenure ? [['Tenure', r.tenure]] : []), ...(r.newBuild ? [['New build', 'Yes']] : []), ...(r.units > 1 ? [['Sold together', `${r.units} homes in one sale (the price is for all of them)`]] : []),
      ['Where', r.src === 'ppd' ? `${where}${r.postcode ? ` (postcode ${r.postcode})` : ''}` : where], ['Source', r.src === 'dvf' ? 'DVF open data, Cerema (France)' : 'HM Land Registry Price Paid Data']];
  const hist = sale && r.hist?.length ? `<details class="hm-hist"><summary>Price history</summary><table><tbody>${r.hist.map((h) => `<tr><td>${esc(day(h.day))}</td><td>${esc(h.event || h.type || 'Listed')}</td><td>${esc(H.priceFull(h.price, 'USD'))}</td></tr>`).join('')}</tbody></table></details>` : '';
  const cc = r.src === 'rentcast' ? 'US' : r.src === 'dvf' ? 'FR' : 'GB';
  return {
    title: H.priceFull(r.price, r.cur), sub: `${sale ? 'For sale' : 'Sold'} · ${tagLine(r)}`,
    html: `<figure class="hm-aerial"><img src="${esc(imagery(r.lat, r.lng))}" alt="Aerial picture of the spot" loading="lazy" decoding="async" width="256" height="256" referrerpolicy="no-referrer"><span class="hm-pin" aria-hidden="true"></span><figcaption>The spot from above (Esri World Imagery). Not a photo from the listing: ${sale ? 'RentCast does not pass listing photos on.' : 'sale records have no photos.'} Photos taken nearby are above.</figcaption></figure>
      <p class="hm-where">${esc(where)}</p>${hist}`,
    rows: facts,
    body: sale ? 'Asking prices are what the seller hopes for; the price it sells at can be lower or higher. A listing can stay on this map for a day after it is withdrawn or sold, because each area is looked up at most once a day.'
      : r.src === 'dvf' ? 'Every sale of a property in France (except Alsace, Moselle and Mayotte) is registered with the tax authority and published as open data about six months later. The price is what the buyer paid, without the notary’s fees; when several homes or a home and land were sold together the price is for all of them.'
        : 'Every residential sale in England and Wales is registered with HM Land Registry and published as Price Paid Data within a few weeks. Only standard sales at full market value are shown. The record names the street and postcode; the house number is left out here.',
    links: [...(sale && r.address ? [{ label: 'Zillow', url: `https://www.zillow.com/homes/${encodeURIComponent(r.address.replace(/\s+/g, '-'))}_rb/` }, { label: 'Search this listing', url: `https://www.google.com/search?q=${encodeURIComponent(r.address)}` }] : []),
      ...(r.officeUrl ? [{ label: 'Listing office', url: r.officeUrl }] : []), ...H.lookFurther(cc, r.lat, r.lng, place.replace(/^near /, ''), 2).slice(0, 2)],
    probe: [r.lat, r.lng],
  };
}
