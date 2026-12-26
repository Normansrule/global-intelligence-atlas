// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — the connected planet: power plants, internet buildings, radio receivers you can listen to,
// live ships, and NASA satellite overlays wrapped around the globe.
import { mmsiInfo, shipTypeName, canalFit, niceDestination } from './shipdb.js';
import { THREE } from '../vendor/vendor.min.mjs';
import { getFeed, getLocal, getSnapshot, isDesktop, liveProxy } from './feeds.js';
import { createAisStore, parseFrame, viewBoxes } from './ais.js';
import { haversineKm, fmtLat, fmtLng } from './astro.js';
import { shipWakes } from './wakes.js';
import { FLEET, FLEET_LABEL, FLEET_ONE, FLEET_COLOUR, fleetKind, kindNote, fleetCounts, deadReckon, advance, NAVY_LINKS } from './shipfleet.js'; // v2.73

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && haversineKm(v.lat, v.lng, lat, lng) < v.radiusKm; // cheap latitude test first

// --------------------------------------------------------------- power plants (WRI)
import { powerHtml, powerFill, powerOverlay } from './powerdetail.js';
import { mountShipView } from './shipview.js';
export const FUEL = { Coal: '#8a8f98', Gas: '#ffb15e', Oil: '#b0703c', Nuclear: '#9ff0c9', Hydro: '#4aa3ff', Wind: '#d9f2ff', Solar: '#ffe066', Geothermal: '#ff6f61', Biomass: '#7fc97f', Waste: '#b39ddb', Cogeneration: '#e0a05a', Other: '#cccccc', Storage: '#80deea', Petcoke: '#6d6d6d', 'Wave and Tidal': '#26c6da' };
export const FUEL_GLYPH = { Coal: 'coal', Gas: 'gas', Oil: 'oil', Nuclear: 'nuclear', Hydro: 'hydro', Wind: 'wind', Solar: 'solar', Geothermal: 'geothermal', Biomass: 'leaf', Waste: 'recycle', Storage: 'battery', Cogeneration: 'factory', Petcoke: 'coal' };
export const powerLayer = {
  id: 'power', group: 'infra', label: 'Power plants', swatch: '#ffe066', on: false, viewDependent: true, fresh: true,
  pin: (p) => FUEL_GLYPH[p.fuel] ?? 'bolt',
  legend: Object.entries(FUEL_GLYPH).filter(([f]) => FUEL[f] && f !== 'Petcoke').map(([f, g]) => [g, f, FUEL[f]]),
  sources: ['wri'],
  options: [{ id: 'fuel', label: 'Fuel', multi: true, choices: Object.keys(FUEL).slice(0, 10).map((f) => [f, f]), value: ['Coal', 'Gas', 'Oil', 'Nuclear', 'Hydro', 'Wind', 'Solar', 'Geothermal', 'Biomass', 'Waste'] }],
  async load(o) { const d = await getLocal('data/power-plants.json'); return d.rows.map(([name, lat, lng, mw, fuel, country, owner, year, gwh]) => ({ name, lat, lng, mw, fuel, country, owner, year, gwh })).filter((p) => o.fuel.includes(p.fuel) || !FUEL[p.fuel]); },
  channels(ps, ctx) {
    const v = ctx.view; const list = v.altitude > 1 ? ps.filter((p) => p.mw >= 600) : ps.filter((p) => inView(v, p.lat, p.lng));
    const sel = window.gia?.state?.selected; const open = sel?.layer === 'power' ? powerOverlay(ctx, sel) : null; // the open plant page (powerdetail.js)
    if (sel?.layer === 'power' && sel.d && !list.includes(sel.d)) list.push(sel.d);
    return { ...(open?.custom?.length ? { custom: open.custom } : {}), points: list.slice(0, 4000).map((p) => ({ lat: p.lat, lng: p.lng, alt: 0.004 + Math.min(0.09, p.mw / 60000), r: 0.08 + Math.min(0.4, Math.sqrt(p.mw) / 120), color: FUEL[p.fuel] ?? '#ccc', label: p.name, tip: tip(p.name, `${p.fuel} · ${p.mw.toLocaleString()} MW · ${p.country}`), ref: { layer: 'power', d: p } })) };
  },
  describe(p) {
    const homes = Math.round((p.mw * 1000 * 0.45) / 1.2); // rough: average capacity factor 45 %, 1.2 kW average household load
    const gi = window.gia;
    return {
      /** The plant page: how hard it runs, live wind or sun, its carbon, its country's mix, its neighbours (powerdetail.js). */
      html: powerHtml(p), async fill(stillOpen) { await powerFill(p, { stillOpen, data: gi.state.data, refresh: () => gi.refreshLayer('power', { soft: true }), FUEL, FUEL_GLYPH }); },
      title: p.name, sub: `${p.fuel} power station · ${p.country}`, wiki: p.name,
      rows: [['Capacity', `${p.mw.toLocaleString()} MW`], ['Generation (latest year)', p.gwh ? `${p.gwh.toLocaleString()} GWh` : '—'], ['Owner', p.owner || '—'], ['Commissioned', p.year || '—'], ['Roughly powers', p.gwh ? `${Math.round(p.gwh * 1e6 / 10500).toLocaleString()} U.S.-sized homes` : `~${homes.toLocaleString()} homes (rule of thumb)`]],
      body: 'Megawatts are the most a plant can deliver at once; gigawatt-hours are what it actually produced over a year. A nuclear plant runs near full power ~90 % of the time; solar and wind far less, because the sun sets and the wind drops.',
      probe: [p.lat, p.lng],
    };
  },
  learn: { what: 'Every power station of 50 MW or more in the Global Power Plant Database — about 10,700 plants, coloured by fuel and sized by capacity. Zoomed out, only plants of 600 MW or more are shown. Click one for its plant page: how hard it runs against plants of its kind, how many people its output supplies, how hard a wind or solar farm is likely running right now, its carbon over the whole life cycle against every other kind of power, its country’s plants by fuel, and its neighbours.', how: 'Compiled by the World Resources Institute from national registries, company reports and satellite checks (version 1.3, data up to about 2019–2021).', try: 'Filter to Coal only, then Solar and Wind only, and compare China, India, Germany and the U.S.', refs: ['wri', 'eiacf2024', 'schlomer2014', 'epacar2023', 'openmeteo'] },
};

// --------------------------------------------------------------- internet buildings (PeeringDB)
export const internetLayer = {
  id: 'internet', group: 'infra', label: 'Internet exchanges & data centres', swatch: '#7ed6c4', on: false, viewDependent: true, pin: (f) => (f.ixs ? 'ix' : 'server'), legend: [['ix', 'Building with an internet exchange'], ['server', 'Data centre']],
  sources: ['peeringdb'],
  async load() { const d = await getLocal('data/networks.json').catch(() => { throw new Error('network data not collected yet — run the “Refresh camera data” workflow once'); }); return d.facilities.map(([name, lat, lng, city, country, nets, ixs, web]) => ({ name, lat, lng, city, country, nets, ixs, web })); },
  channels(fs, ctx) {
    const v = ctx.view; const list = v.altitude > 1 ? fs.filter((f) => f.nets >= 60) : fs.filter((f) => inView(v, f.lat, f.lng));
    return { points: list.slice(0, 3000).map((f) => ({ lat: f.lat, lng: f.lng, alt: 0.004 + Math.min(0.12, f.nets / 3000), r: 0.12 + Math.min(0.35, Math.sqrt(f.nets) / 50), color: f.nets > 150 ? '#7ed6c4' : 'rgba(126,214,196,0.6)', label: f.name, tip: tip(f.name, `${f.nets} networks · ${f.city}`), ref: { layer: 'internet', d: f } })) };
  },
  describe(f) {
    return {
      title: f.name, sub: `${f.city}, ${f.country}`,
      rows: [['Networks present', f.nets.toLocaleString()], ['Internet exchanges inside', f.ixs || '—']],
      body: 'This is a colocation building where networks physically meet. Carriers, clouds and content networks rent space side by side and plug into each other with short fibre cross-connects — often through an internet exchange — so traffic between them never has to cross an ocean.',
      links: [...(f.web ? [{ label: 'Website', url: f.web }] : []), { label: 'Search PeeringDB', url: `https://www.peeringdb.com/search?q=${encodeURIComponent(f.name)}` }], probe: [f.lat, f.lng],
    };
  },
  learn: { what: 'The buildings where the internet’s networks meet: colocation data centres and internet exchanges listed in PeeringDB, sized by how many networks are present.', how: 'PeeringDB is the database network engineers use to find each other; each facility lists its address and the networks inside. A daily GitHub Action copies the public facility list.', try: 'Turn on Undersea cables too: the busiest buildings sit near where cables land — Marseille, Singapore, Ashburn, Frankfurt, Amsterdam.', refs: ['peeringdb'] },
};

// --------------------------------------------------------------- radio receivers you can listen to (KiwiSDR)
export const radioLayer = {
  id: 'radio', group: 'cams', label: 'Live radio receivers', swatch: '#b7a3ff', on: false, viewDependent: true, pin: 'radio', fresh: true,
  sources: ['kiwisdr'],
  async load() { const d = await getLocal('data/networks.json'); return (d.radios ?? []).map(([name, lat, lng, url, users, max, antenna, loc]) => ({ name, lat, lng, url, users, max, antenna, loc })); },
  channels(rs, ctx) {
    const v = ctx.view;
    return {
      particles: (rs._particles ??= [{ color: '#b7a3ff', size: 2, pts: rs.map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.002 })) }]),
      points: (v.altitude < 1.3 ? rs.filter((r) => inView(v, r.lat, r.lng)) : []).slice(0, 600).map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.006, r: 0.1, color: '#b7a3ff', label: r.loc || r.name, tip: tip(r.name, `${r.users}/${r.max} listeners · ${r.antenna}`), ref: { layer: 'radio', d: r } })),
      pick: (rs._pick ??= rs.map((r) => ({ lat: r.lat, lng: r.lng, alt: 0.002, ref: { layer: 'radio', d: r } }))),
    };
  },
  describe(r) {
    return {
      title: r.name, sub: r.loc || 'Public shortwave receiver',
      rows: [['Listeners now', `${r.users} of ${r.max}`], ['Antenna', r.antenna || '—'], ['Covers', '0–30 MHz: shortwave broadcasters, radio amateurs, aircraft over oceans, time signals']],
      html: `<p><a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">Listen live on this receiver</a></p>`,
      body: 'Shortwave signals bounce off the ionosphere, so a receiver here can hear stations thousands of kilometres away — and what it hears changes between day and night as the ionosphere changes. Try 9–12 MHz for international broadcasters, 5–6 MHz at night, or 10 MHz for the WWV time signal.',
      probe: [r.lat, r.lng],
    };
  },
  learn: { what: 'Hundreds of KiwiSDR shortwave receivers that their owners share with the public. Click one to open it and tune the radio spectrum from that spot on Earth, live in your browser.', how: 'A community directory of public KiwiSDR receivers is collected daily. The receiver pages themselves are run by their volunteer owners.', try: 'Open a receiver on the night side of the planet and one on the day side, tune both to 6 MHz, and compare — that is the ionosphere at work.', refs: ['kiwisdr'] },
};

// --------------------------------------------------------------- live ships (Digitraffic, Baltic & Nordic waters)
const NAV = ['Under way (engine)', 'At anchor', 'Not under command', 'Restricted manoeuvrability', 'Constrained by draught', 'Moored', 'Aground', 'Fishing', 'Under way (sail)'];
let vesselMeta = null;
/** AIS ship-type code → symbol (ITU-R M.1371: 30 fishing, 31–32 & 52 towing/tug, 36–37 sail and pleasure, 60–69 passenger, 70–79 cargo, 80–89 tanker). */
export function shipGlyph(t) {
  if (t === 30) return 'fishing';
  if (t === 31 || t === 32 || t === 52) return 'tug';
  if (t === 36 || t === 37) return 'sailboat';
  if (t >= 60 && t <= 69) return 'ferry';
  if (t >= 80 && t <= 89) return 'tanker';
  return 'ship';
}
// Ships: worldwide from AISStream when it is available, otherwise the Baltic from Fintraffic (no key needed).
//   website:  the live-data job's ships.json (every vessel heard in the last 30 minutes; needs the AISSTREAM_KEY
//             repository secret), plus ships in view from your proxy's /ais endpoint when config.json has a proxy;
//   desktop:  the same snapshot plus ships in view straight from AISStream with your own free key (Layers → Live ships).
// AISStream refuses connections from web pages, so the browser never opens the stream itself.
const AIS_KEY = 'global-intelligence-atlas-aisstream-key';
const aisKey = () => { try { return localStorage.getItem(AIS_KEY) || ''; } catch { return ''; } };
const live = { store: createAisStore(), at: 0, where: null, busy: null, note: '', version: 0 };
let worldStatic = null; let shipsMemo = null; let snapMiss = { until: 0, note: '' }; // no ships.json yet: ask again in 10 minutes
const liveMode = () => (isDesktop && aisKey() ? 'desktop' : liveProxy() ? 'proxy' : '');
async function collectInView(v) {
  const mode = liveMode(); if (!mode || v.radiusKm > 2500) return; // regional only: AISStream allows three connections per key
  const moved = !live.where || haversineKm(live.where.lat, live.where.lng, v.lat, v.lng) > v.radiusKm / 2 || Math.abs(live.where.radiusKm - v.radiusKm) > v.radiusKm / 2;
  if (live.busy || (!moved && Date.now() - live.at < 60_000)) return;
  live.busy = (async () => {
    const boxes = viewBoxes(v);
    if (mode === 'desktop') {
      const msgs = await window.__TAURI_INTERNALS__.invoke('ais_collect', { key: aisKey(), boxes, seconds: 6 });
      for (const m of msgs) live.store.add(parseFrame(m));
      live.note = `${msgs.length} reports in view straight from AISStream`;
    } else {
      let n = 0;
      for (const [[s, w], [nn, e]] of boxes) {
        const r = await fetch(`${liveProxy().replace(/\/$/, '')}/ais?b=${s},${w},${nn},${e}`);
        const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `proxy answered HTTP ${r.status}`);
        live.store.load(j.rows, j.statics); n += j.rows.length;
      }
      live.note = `${n} vessels in view through your proxy`;
    }
    live.store.prune(20); live.at = Date.now(); live.where = { lat: v.lat, lng: v.lng, radiusKm: v.radiusKm }; live.version++;
  })().catch((e) => { live.note = `ships in view unavailable: ${e.message ?? e}`; live.at = Date.now(); live.where = { lat: v.lat, lng: v.lng, radiusKm: v.radiusKm }; }).finally(() => { live.busy = null; });
  await live.busy;
}
function shipFromRow(r, via) {
  return { mmsi: r[0], lat: r[1], lng: r[2], sog: r[3], cog: r[4], heading: r[5], nav: r[6], t: r[7] * 60_000, via, meta: { name: r[8], shipType: r[9] } };
}
async function worldShips(ctx) {
  let snap = null; let snapErr = '';
  try {
    if (Date.now() < snapMiss.until) throw new Error(snapMiss.note);
    snap = await getSnapshot('aisstream', 'ships.json', { ttl: 120_000 }).catch((e) => { if (e.http === 404) snapMiss = { until: Date.now() + 600_000, note: e.message }; throw e; });
    if (Date.now() - Date.parse(snap.generatedAt) > 90 * 60_000) { snapErr = `the worldwide snapshot is ${Math.round((Date.now() - Date.parse(snap.generatedAt)) / 3600_000)} hours old`; snap = null; }
  } catch (e) { snapErr = e.message; }
  await collectInView(ctx.view);
  if (!snap && !live.store.size) throw new Error(snapErr || 'no worldwide ship data');
  const key = `${snap?.generatedAt}|${live.version}`;
  if (shipsMemo?.key === key) return shipsMemo.ships;
  if (snap && !worldStatic) getSnapshot('aisstream', 'ships-static.json', { ttl: 30 * 60_000 }).then((j) => { worldStatic = new Map(j.rows.map((r) => [r[0], r])); }).catch(() => {});
  const byId = new Map();
  for (const r of snap?.rows ?? []) byId.set(r[0], shipFromRow(r, 'snapshot'));
  for (const r of live.store.rows()) { const o = byId.get(r[0]); if (!o || o.t < r[7] * 60_000) byId.set(r[0], shipFromRow(r, 'live')); }
  const ships = [...byId.values()];
  ships.src = 'world'; ships.at = snap?.generatedAt; ships.snapCount = snap?.rows.length ?? 0; ships.liveNote = live.note; ships.snapErr = snapErr;
  shipsMemo = { key, ships };
  return ships;
}
async function balticShips() {
  const j = await getFeed('digitraffic', 'https://meri.digitraffic.fi/api/ais/v1/locations', { ttl: 50_000, timeout: 30_000 });
  if (!vesselMeta) { try { const m = await getFeed('digitraffic', 'https://meri.digitraffic.fi/api/ais/v1/vessels', { ttl: 3600_000, timeout: 30_000 }); vesselMeta = new Map(m.map((v) => [v.mmsi, v])); } catch { vesselMeta = new Map(); } }
  const ships = (j.features ?? []).map((f) => ({ mmsi: f.mmsi ?? f.properties.mmsi, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], sog: f.properties.sog, cog: f.properties.cog, heading: f.properties.heading, nav: f.properties.navStat, t: f.properties.timestampExternal, meta: vesselMeta.get(f.mmsi ?? f.properties.mmsi) }));
  ships.src = 'baltic';
  return ships;
}
/** Static details (call sign, IMO number, destination, size) for a vessel, from whichever source has them. */
export function shipMeta(s) {
  if (s.via == null) return s.meta ?? {}; // Fintraffic: already complete (draught in decimetres)
  const r = worldStatic?.get(s.mmsi); const l = live.store.staticOf(s.mmsi);
  const pick = (k, i) => l?.[k] ?? r?.[i] ?? null;
  const draught = pick('draught', 6);
  return { name: s.meta.name ?? pick('name', 1), shipType: s.meta.shipType ?? pick('type', 2), callSign: pick('call', 3), imo: pick('imo', 4), destination: pick('dest', 5), draught: draught ? draught * 10 : null, length: pick('len', 7), width: pick('beam', 8) };
}
/** The ships filter (card button or search): one broad kind (v2.73 shipfleet.js fleetKind) or null for every ship. */
export const shipState = { kind: null, all: [] };
/** v2.73 every ship's broad kind (shipfleet.js), kept on the ship object: type code first, then its name or radio number. */
const fleetOf = (s) => (s._fk ??= fleetKind(s.meta?.shipType ?? shipMeta(s).shipType, s.meta?.name ?? shipMeta(s).name, s.mmsi));
export const kindOfShip = (s) => fleetOf(s).kind;
let shipViewNow = null; // the open ship card's 3D view
const shipTip = (s) => { const f = mmsiInfo(s.mmsi); const t = shipTypeName(s.meta?.shipType);
  return tip(s.meta?.name ?? `MMSI ${s.mmsi}`, [t, f?.flag ? `${f.flag} flag` : '', `${s.sog ?? 0} kn`, NAV[s.nav]].filter(Boolean).join(' · ')); };
export const shipsLayer = {
  id: 'ships', group: 'live', label: 'Live ships', swatch: '#4aa3ff', on: false, refresh: 60_000, viewDependent: true,
  get reloadOnView() { return !!liveMode(); }, // ships in view follow the camera on the desktop app or with a proxy
  pin: (s) => shipGlyph(s.meta?.shipType),
  legend: [['ship', 'Cargo', FLEET_COLOUR.cargo], ['tanker', 'Tanker', FLEET_COLOUR.tanker], ['ferry', 'Passenger and ferry', FLEET_COLOUR.passenger], ['fishing', 'Fishing', FLEET_COLOUR.fishing], ['ship', 'Navy', FLEET_COLOUR.military], ['ship', 'Coast guard, police, rescue', FLEET_COLOUR.government], ['tug', 'Tug and towing', FLEET_COLOUR.tug], ['sailboat', 'Sailing and pleasure', FLEET_COLOUR.leisure]],
  sources: ['aisstream', 'digitraffic', 'itu585', 'pyais', 'usnifleet'],
  options: [{ id: 'src', label: 'Source', choices: [['auto', 'Worldwide when available'], ['world', 'Worldwide only (AISStream)'], ['baltic', 'Baltic only (Fintraffic)']], value: 'auto' }],
  async load(o, ctx) {
    if (o.src !== 'baltic') {
      try { return await worldShips(ctx); } catch (e) { if (o.src === 'world') throw e; shipsLayer.fallback = e.message; }
    }
    return balticShips();
  },
  channels(all, ctx) {
    shipState.all = all;
    // v2.73 every ship is moved on along its course since its last report (at most 20 minutes), at most every 3 s
    const t = Date.now(); let moved = false; if (!(t - (all._adv ?? 0) < 3000)) { all._adv = t; if (advance(all, t)) { moved = true; delete all._pick; delete all._particles; if (all._only) { delete all._only.ss._pick; delete all._only.ss._particles; } } }
    const ss = shipState.kind ? (all._only?.k === shipState.kind ? all._only.ss : (all._only = { k: shipState.kind, ss: Object.assign(all.filter((s) => kindOfShip(s) === shipState.kind), { src: all.src }) }).ss) : all;
    const v = ctx.view; const wakes = shipWakes(); wakes.set(ss, moved); // moving ships trail a Kelvin wake (wakes.js): one draw call for all of them
    return {
      custom: [wakes.wrap],
      particles: (ss._particles ??= [{ color: '#4aa3ff', size: 1.8, pts: ss.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.0015 })) }]),
      // v2.73 coloured by kind
      points: (v.altitude < 0.6 ? ss.filter((s) => inView(v, s.lat, s.lng)) : []).slice(0, 1200).map((s) => { return { lat: s.lat, lng: s.lng, alt: 0.003, r: 0.05, color: s.sog > 0.5 ? FLEET_COLOUR[kindOfShip(s)] : '#c9dcec', label: s.meta?.name ?? String(s.mmsi), tip: shipTip(s), ref: { layer: 'ships', d: s } }; }),
      pick: (ss._pick ??= ss.map((s) => ({ lat: s.lat, lng: s.lng, alt: 0.0015, ref: { layer: 'ships', d: s } }))),
    };
  },
  describe(s) {
    const m = shipMeta(s); const ago = s.t ? Math.max(0, Math.round((Date.now() - s.t) / 60_000)) : null;
    const f = mmsiInfo(s.mmsi); const type = shipTypeName(m.shipType); const fk = fleetOf(s); const kind = fk.kind === 'other' ? null : fk.kind; const fnote = kindNote(fk);
    const now = deadReckon(s, Date.now()); const navy = kind === 'military' || kind === 'government';
    const dest = niceDestination(m.destination); const draught = m.draught ? m.draught / 10 : null;
    const sameFlag = f?.cc ? shipState.all.filter((x) => x.mmsi !== s.mmsi && mmsiInfo(x.mmsi)?.cc === f.cc).length : 0;
    const on = !!shipState.kind && shipState.kind === kind;
    const label = (k) => FLEET_LABEL[k].charAt(0).toLowerCase() + FLEET_LABEL[k].slice(1);
    return {
      photo: { imo: m.imo, name: m.name, kind: { cargo: 'Cargo ship', tanker: 'Oil tanker', passenger: 'Passenger ferry', fishing: 'Fishing vessel', tug: 'Tugboat', leisure: 'Sailing yacht', military: 'Warship', government: 'Coast guard vessel' }[kind] }, // real photo by IMO number, name, then (v2.42, said so) its kind (photos.js)
      title: m.name || `Vessel ${s.mmsi}`, sub: [type, dest ? `bound for ${dest}` : '', NAV[s.nav]].filter(Boolean).join(' · '),
      rows: [['Type', type ?? '—'], ...(kind ? [['Kind', `${FLEET_ONE[kind]}${fnote ? ` (${fnote})` : ''}`]] : []), ['Flag', f?.flag ? `${f.flag}${f.kind !== 'Ship' ? ` (${f.kind.toLowerCase()})` : ''}` : f?.kind ?? '—'], ...(dest ? [['Destination', dest !== m.destination ? `${dest} (${m.destination})` : dest]] : []),
        ['Speed', `${s.sog ?? 0} knots (${Math.round((s.sog ?? 0) * 1.852)} km/h)`], ['Course', s.cog != null ? `${Math.round(s.cog)}°` : '—'],
        ...(m.length ? [['Size', `${m.length} m long${m.width ? ` × ${m.width} m wide` : ''}`]] : []), ['Draught', draught ? `${draught} m` : '—'],
        ...(canalFit(m.length, m.width, draught) ? [['Panama Canal', canalFit(m.length, m.width, draught)]] : []),
        ['MMSI (Maritime Mobile Service Identity)', s.mmsi], ['Call sign', m.callSign || '—'], ['IMO (International Maritime Organization) number', m.imo || '—'],
        ...(sameFlag ? [[`Other ships under this flag`, `${sameFlag.toLocaleString()} on the map now`]] : []),
        ['Position', `${fmtLat(s.lat0 ?? s.lat)}, ${fmtLng(s.lng0 ?? s.lng)}`], ...(now.min ? [['Where it should be now', `${fmtLat(now.lat)}, ${fmtLng(now.lng)}: ${now.min} min on along its course at its last speed`]] : []), ...(ago != null ? [['Last report', ago < 1 ? 'just now' : `${ago} min ago`]] : []), ['Source', s.via === 'live' ? (liveMode() === 'desktop' ? 'AISStream, live in view' : 'AISStream through your proxy') : s.via === 'snapshot' ? 'AISStream (live-data snapshot)' : 'Fintraffic Digitraffic']],
      /** What it looks like: its kind of ship in 3D at its real size, with its cargo (shipview.js). */
      async fill(stillOpen) { if (!stillOpen()) return; shipViewNow?.dispose(); shipViewNow = mountShipView(document.getElementById('ship-3d'), m, { seed: s.mmsi, sog: s.sog }); /* v2.60 with its speed, for Under way */ },
      html: `<div id="ship-3d" class="ship-3d"></div>` + (kind ? `<div class="row"><button class="btn ghost" data-shipkind="${on ? '' : kind}" data-kind="${kind}" data-label="Show only ${label(kind)}" aria-pressed="${on}">${on ? 'Show every ship again' : `Show only ${label(kind)}`}</button></div>` : '')
        + (navy ? `<p class="shipnote">${kind === 'military' ? 'Navy ships do not have to broadcast AIS, and warships often switch it off on operations, so only some are ever on the map: usually in port, near busy straits or on training.' : 'Coast guard, police, customs and rescue boats broadcast AIS on most patrols, so they show where a country is watching its waters.'} Military bases are a layer of their own (Layers → Military bases).</p>` : ''),
      body: 'Ships broadcast the Automatic Identification System (AIS) every few seconds on marine VHF (very high frequency) radio so they can see each other in fog and darkness. Coastal and volunteer receivers pick the signals up; AISStream relays them worldwide and Finland’s Fintraffic publishes the Baltic openly.',
      links: [{ label: 'VesselFinder', url: `https://www.vesselfinder.com/?mmsi=${s.mmsi}` }, { label: 'MarineTraffic', url: `https://www.marinetraffic.com/en/ais/details/ships/mmsi:${s.mmsi}` }, ...(kind === 'military' ? NAVY_LINKS : [])],
    };
  },
  describeLayer: (ss) => ({ rows: [...fleetRows(ss), ['Showing', ss.src === 'world' ? 'Worldwide (AISStream)' : 'Baltic Sea (Fintraffic)'], ['Vessels', ss.length.toLocaleString()], ...(ss.src === 'world' ? [['Snapshot', ss.at ? `${ss.snapCount.toLocaleString()} vessels, ${new Date(ss.at).toLocaleTimeString()}` : ss.snapErr || '—'], ...(ss.liveNote ? [['In view', ss.liveNote]] : [])] : shipsLayer.fallback ? [['Why not worldwide', shipsLayer.fallback]] : [])] }),
  panel(ss) {
    const src = ss?.src === 'world' ? `Worldwide: ${ss.length.toLocaleString()} vessels from AISStream.` : `Baltic only (Fintraffic). ${isDesktop ? 'Add a free AISStream key below for ships in view anywhere.' : 'Worldwide ships appear when the site’s live-data job has an AISSTREAM_KEY secret.'}`;
    return `<p class="shipnote">${esc(src)}</p>${fleetPanel(ss)}${isDesktop ? `<form class="aiskey" data-ais-form><input type="password" autocomplete="off" placeholder="AISStream key (free at aisstream.io)" aria-label="AISStream key" value="${esc(aisKey())}"><button class="btn" type="submit">Save</button></form>` : ''}`;
  },
  learn: { what: 'Ships broadcasting AIS around the world: worldwide from AISStream when the site’s live-data job has a key (or on the desktop app with your own), otherwise every ship in the Baltic Sea and nearby Nordic waters from Fintraffic. Each kind has its colour (v2.73): green cargo ships, red tankers, blue passenger ships and ferries, orange fishing boats, lavender navy ships, yellow coast guard, police and rescue boats; grey ones are moored or anchored. The Live ships panel counts every kind on the map (press one to show only it) and lists the navy and coast guard ships broadcasting nearest the view. Between reports a moving ship keeps sliding along its course at its last speed, for up to 20 minutes, so the map shows where it should be now. Click one for its flag (from the first three digits of its radio identity), its type, size, destination and whether it fits the Panama Canal, and show only cargo ships, tankers or any other kind. The card also shows the ship in 3D at its real size with its cargo: its kind (container ship, bulk carrier, tanker, gas carrier, car carrier, cruise ship and more) is read from its type, size and name, because ships do not broadcast what they carry. Each moving ship trails a wake that ripples back from its stern: two arms at 19.5° either side of its course and churned water behind it, longer the faster it goes.', how: 'AISStream relays AIS heard by volunteer receivers as a WebSocket stream. It needs a free key and does not allow web pages to connect, so the live-data job listens for a minute every few minutes and keeps every vessel heard in the last 30 minutes; the desktop app (or your proxy) adds ships in view. Fintraffic’s Digitraffic service publishes Baltic AIS openly (CC BY 4.0) and needs no key, so it remains the fallback.', try: 'Zoom into the Strait of Singapore or the English Channel, then compare with the Gulf of Finland at night. Every wake opens at the same angle, about 19.5°, whatever the ship’s speed: Lord Kelvin showed in 1887 that this follows from how waves spread on deep water.', refs: ['aisstream', 'digitraffic', 'itu1371', 'itu585', 'pyais', 'panamacanal', 'kelvin1887', 'usnifleet'] },
};

// v2.73 every kind of ship at a glance: one button per kind with how many are on the map (press one to show only
// that kind, again for all), and the navy and coast guard ships now broadcasting, nearest the view first.
const fleetMemo = new WeakMap();
const countsOf = (ss) => { if (!ss) return null; let c = fleetMemo.get(ss); if (!c) { c = fleetCounts(ss, kindOfShip); fleetMemo.set(ss, c); } return c; };
function fleetRows(ss) { const c = countsOf(ss); if (!c) return []; return [['Navy ships broadcasting', c.military.toLocaleString()], ['Coast guard, police and rescue', c.government.toLocaleString()]]; }
export function fleetPanel(ss) {
  const c = countsOf(ss); if (!c?.total) return '';
  const chips = FLEET.filter(([k]) => c[k]).map(([k, l, col]) => `<button class="fleet-chip" data-fleet="${k}" aria-pressed="${shipState.kind === k}" style="--fc:${col}"><i aria-hidden="true"></i>${esc(l)} <b>${c[k].toLocaleString()}</b></button>`).join('');
  const v = window.gia?.view?.(); const near = (s) => (v ? haversineKm(v.lat, v.lng, s.lat, s.lng) : 0);
  const navy = ss.filter((s) => { const k = kindOfShip(s); return k === 'military' || k === 'government'; }).map((s) => [near(s), s]).sort((a, b) => a[0] - b[0]).slice(0, 8);
  const list = navy.length ? `<h4 class="fleet-h">Navy and coast guard ships on the map</h4><ul class="fleet-list">${navy.map(([, s]) => `<li><button data-ship-go="${s.mmsi}"><i style="--fc:${FLEET_COLOUR[kindOfShip(s)]}" aria-hidden="true"></i>${esc(s.meta?.name || shipMeta(s).name || `MMSI ${s.mmsi}`)}</button> <span>${esc(mmsiInfo(s.mmsi)?.flag ?? '')}${s.sog > 0.5 ? ` · ${s.sog} kn` : ' · stopped'}</span></li>`).join('')}</ul>` : '';
  return `<div class="fleet" role="group" aria-label="Show one kind of ship">${chips}${shipState.kind ? '<button class="fleet-chip all" data-fleet="">Every ship</button>' : ''}</div>${list}`;
}
// Ships keep moving between reports: while the layer is on and you are close enough to see single ships, their
// symbols are moved on along their course every few seconds (no new download; shipfleet.js deadReckon).
let fleetTimer = null;
function fleetMotion() {
  if (fleetTimer || typeof window === 'undefined') return;
  fleetTimer = setInterval(() => {
    const g = window.gia; if (!g?.state?.on?.has('ships') || !g.state.data.ships || document.hidden) return;
    if ((g.view?.().altitude ?? 9) < 0.6) g.refreshLayer('ships', { soft: true });
  }, 4000);
}

if (typeof document !== 'undefined') {
  fleetMotion();
  if (!document.querySelector('link[data-fleet-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/fleet.css', import.meta.url).href; l.dataset.fleetCss = '1'; document.head.appendChild(l); }
  document.addEventListener('click', (e) => {
    const f = e.target.closest?.('[data-fleet]');
    if (f) {
      shipState.kind = f.dataset.fleet && shipState.kind !== f.dataset.fleet ? f.dataset.fleet : null;
      window.gia?.refreshLayer?.('ships', { soft: true });
      const lp = document.querySelector('[data-lpanel="ships"]'); if (lp) lp.innerHTML = shipsLayer.panel(shipState.all);
      lp?.querySelector(`[data-fleet="${shipState.kind ?? ''}"]`)?.focus();
      return;
    }
    const g = e.target.closest?.('[data-ship-go]'); if (!g) return;
    const s = shipState.all.find((x) => String(x.mmsi) === g.dataset.shipGo); if (!s) return;
    window.gia?.globe?.pointOfView({ lat: s.lat, lng: s.lng, altitude: 0.05 }, 1200); window.gia?.select?.({ layer: 'ships', d: s });
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest?.('[data-ais-form]'); if (!f) return;
    e.preventDefault();
    try { localStorage.setItem(AIS_KEY, f.querySelector('input').value.trim()); } catch { /* private window */ }
    live.at = 0; live.where = null; shipsMemo = null; window.gia?.refreshLayer?.('ships');
  });
}

// --------------------------------------------------------------- NASA satellite overlays (GIBS, equirectangular WMS on a shell)
// v2.80: Suomi NPP's pictures in GIBS stopped on 2 November 2026 and Terra's on 2 December 2026, so true colour, fires,
// night lights and snow now come from NOAA-20 (the same VIIRS camera); before, those four overlays came back empty.
export const OVERLAYS = {
  clouds: ['Clouds and true colour (today)', 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', 'jpeg', 0.95, 1],
  rain: ['Rain and snow now (IMERG, 30-minute)', 'IMERG_Precipitation_Rate', 'png', 0.9, 0],
  fires: ['Fires and hot spots (VIIRS)', 'VIIRS_NOAA20_Thermal_Anomalies_375m_All', 'png', 1, 1],
  night: ['Lights at night (last night)', 'VIIRS_NOAA20_DayNightBand', 'png', 0.9, 1],
  sst: ['Sea surface temperature', 'GHRSST_L4_MUR_Sea_Surface_Temperature', 'png', 0.85, 1],
  aerosol: ['Smoke, dust and haze (aerosols)', 'MODIS_Combined_Value_Added_AOD', 'png', 0.8, 1],
  snow: ['Snow cover', 'VIIRS_NOAA20_NDSI_Snow_Cover', 'png', 0.85, 1],
};
let shell = null;
export function overlayLayer(api) {
  return {
    id: 'overlay', group: 'space', label: 'NASA satellite overlays', swatch: '#9fe3ff', on: false, fresh: true, refresh: 30 * 60_000,
    sources: ['gibs'],
    options: [{ id: 'kind', label: 'Overlay', choices: Object.entries(OVERLAYS).map(([k, v]) => [k, v[0]]), value: 'clouds' }, { id: 'opacity', label: 'Opacity', choices: [['1', 'Solid'], ['0.75', '75 %'], ['0.5', '50 %']], value: '0.75' }],
    async load(o) {
      const [label, layer, fmt, , daysBack] = OVERLAYS[o.kind];
      const day = new Date(Date.now() - (daysBack * 24 + 6) * 3600_000).toISOString().slice(0, 10);
      const time = o.kind === 'rain' ? new Date(Math.floor((Date.now() - 5 * 3600_000) / 1800_000) * 1800_000).toISOString().slice(0, 19) + 'Z' : day;
      const url = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=${layer}&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=4096&HEIGHT=2048&FORMAT=image/${fmt}&TRANSPARENT=TRUE&TIME=${time}`;
      const tex = await new Promise((res, rej) => new THREE.TextureLoader().load(url, res, undefined, () => rej(new Error(`NASA GIBS has no “${label}” image for ${time} yet`))));
      tex.colorSpace = THREE.SRGBColorSpace ?? tex.colorSpace;
      return { tex, label, time, opacity: Number(o.opacity) };
    },
    channels(d) {
      if (!shell) {
        shell = new THREE.Mesh(new THREE.SphereGeometry(100 * 1.0012, 160, 80), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        shell.rotation.y = -Math.PI / 2; // three-globe's texture alignment
        shell.renderOrder = 1; shell.raycast = () => {};
      }
      shell.material.map = d.tex; shell.material.opacity = d.opacity; shell.material.needsUpdate = true;
      return { custom: [SHELL] };
    },
    describeLayer: (d) => ({ rows: [['Showing', d.label], ['Image time', d.time], ['Source', 'NASA GIBS (EOSDIS)']] }),
    learn: {
      what: 'Wrap the globe in what NASA’s satellites saw: today’s clouds, rain and snow falling in the last half hour, active fires, city lights last night, ocean temperature, smoke and dust, or snow cover.',
      how: 'NASA’s Global Imagery Browse Services turns data from NOAA-20, Aqua and the GPM constellation into global images within hours. Global Intelligence Atlas requests one world image and wraps it on a transparent shell just above the ground.',
      try: 'Show Fires with Natural events on; then switch to Smoke and dust and follow the smoke downwind.',
      refs: ['gibs'],
    },
  };
}
const SHELL = { get obj() { return shell; } };
