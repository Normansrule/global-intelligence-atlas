// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.85 Outlook: what may happen next, on the globe and in one list. Opened from Tools
// (Time), from the Future view's card or with E. Each row: what, the chance, by when, who says so; click a row for how
// the number is made and a link to the source, and the globe turns to the place. Pins on the globe in the colour of
// their kind, bigger for likelier; click one to open its row.
// Forecasts come from the live-data bot's outlook.json (markets, Metaculus, VIEWS, IMF, elections, space weather) and
// straight from the browser for what changes fastest: NOAA space weather, the latest big earthquakes (aftershock
// odds), hurricanes (nhc.json) and the next launches (launches-upcoming.json).
import { THREE } from '../vendor/vendor.min.mjs';
import { getFeed, getSnapshot, getLocal } from './feeds.js';
import { glyphSvg } from './icons.js';
if (typeof document !== 'undefined' && !document.querySelector('link[data-outlook-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/outlook.css', import.meta.url).href; l.dataset.outlookCss = '1'; document.head.appendChild(l); }
import { CATS, KINDS, placeIndex, merge, sortItems, countBy, pct, oddsWord, item, parseScales, parseGeomag, parseStorms, parseLaunches, parseAftershocks, SWPC_SCALES, SWPC_GEOMAG } from './outlook.js';

/** Short names of the sources, with their home pages. */
export const SRC = {
  polymarket: ['Polymarket', 'https://polymarket.com/'],
  manifold: ['Manifold', 'https://manifold.markets/'],
  metaculus: ['Metaculus', 'https://www.metaculus.com/'],
  views: ['VIEWS (Uppsala University and PRIO)', 'https://viewsforecasting.org/'],
  imf: ['IMF World Economic Outlook', 'https://www.imf.org/en/Publications/WEO'],
  elections: ['Wikidata', 'https://www.wikidata.org/'],
  wikidata: ['Wikidata', 'https://www.wikidata.org/'],
  swpc: ['NOAA Space Weather Prediction Center (SWPC)', 'https://www.swpc.noaa.gov/'],
  nhc: ['US National Hurricane Center (NHC)', 'https://www.nhc.noaa.gov/'],
  launchlib: ['The Space Devs, Launch Library 2', 'https://thespacedevs.com/llapi'],
  rj1989: ['Atlas estimate after Reasenberg and Jones (1989), with USGS earthquakes', 'https://doi.org/10.1126/science.243.4895.1173'],
  usgs: ['USGS earthquakes', 'https://earthquake.usgs.gov/'],
  jets: ['Company jets (Atlas signal)', 'https://github.com/Normansrule/global-intelligence-atlas'],
  parking: ['Car parks (Atlas signal, measured)', 'https://github.com/Normansrule/global-intelligence-atlas'], // v2.87
};
const KEY = 'gia-outlook-pins';
const DAY = 86400000;

export function whenWords(isoT, now = Date.now()) {
  if (!isoT) return 'no date';
  const t = Date.parse(isoT); const d = Math.round((t - now) / DAY);
  if (d < 0) return 'now';
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d < 14) return `in ${d} days`;
  const dt = new Date(t);
  return `by ${dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: dt.getUTCFullYear() === new Date(now).getUTCFullYear() ? undefined : 'numeric', timeZone: 'UTC' })}`;
}

export function installOutlook({ api, show, isOpen }) {
  const { globe, state, esc, $ } = api;
  const st = { items: [], cat: 'all', sort: 'top', open: null, sources: {}, loadedAt: 0, loading: null, pins: false };
  try { st.pins = localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }
  let index = null;

  // ---------------------------------------------------------------- data
  async function load(force = false) {
    if (st.loading) return st.loading;
    if (!force && Date.now() - st.loadedAt < 10 * 60_000 && st.items.length) return st.items;
    st.loading = (async () => {
      const now = api.now?.()?.getTime?.() ?? Date.now(); const real = Date.now();
      if (!index) { try { index = placeIndex((await getLocal('data/country-facts.json')).rows); } catch { index = null; } }
      const lists = []; const sources = {};
      const note = (id, ok, n, msg) => { sources[id] = { ok, n, note: msg ?? '' }; };
      const jobs = [
        // the bot's file: markets, Metaculus, VIEWS, IMF, elections (and space weather, used when NOAA is out of reach)
        getSnapshot('outlook', 'outlook.json', { ttl: 10 * 60_000 }).then((j) => {
          for (const [id, arr] of Object.entries(j.parts ?? {})) { const its = (arr ?? []).map(item).filter(Boolean); if (id !== 'swpc') lists.push(its); else sources._swpcBot = its; note(id, j.sources?.[id]?.ok !== false, its.length, j.sources?.[id]?.note); }
          st.botAt = j.generatedAt;
        }).catch((e) => note('outlook', false, 0, e.message)),
        Promise.all([getFeed('swpc', SWPC_SCALES, { ttl: 30 * 60_000 }), getFeed('swpc', SWPC_GEOMAG, { type: 'text', ttl: 30 * 60_000 })])
          .then(([s, g]) => { const its = [...parseScales(s, real), ...parseGeomag(g, real)]; lists.push(its); note('swpc', true, its.length); })
          .catch((e) => { sources._swpcErr = e.message; }),
        getSnapshot('nhc', 'nhc.json', { ttl: 10 * 60_000 }).then((j) => { const its = parseStorms(j.storms, real); lists.push(its); note('nhc', true, its.length); }).catch((e) => note('nhc', false, 0, e.message)),
        getSnapshot('launches', 'launches-upcoming.json', { ttl: 30 * 60_000 }).then((j) => { const its = parseLaunches(j, real); lists.push(its); note('launchlib', true, its.length); }).catch((e) => note('launchlib', false, 0, e.message)),
        getFeed('usgs', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson', { ttl: 15 * 60_000 }).then((j) => { const its = parseAftershocks(j.features, real); lists.push(its); note('rj1989', true, its.length); }).catch((e) => note('rj1989', false, 0, e.message)),
      ];
      await Promise.all(jobs);
      if (!sources.swpc && sources._swpcBot) { lists.push(sources._swpcBot); note('swpc', true, sources._swpcBot.length, 'from the live-data copy'); } else if (!sources.swpc) note('swpc', false, 0, sources._swpcErr);
      delete sources._swpcBot; delete sources._swpcErr;
      // v2.84's company jets: pairings of companies whose jets keep meeting, as speculative signals, never as odds
      // ('faint' ones left out, and the Company jets wording kept: speculation, not news)
      try {
        const c = window.gia?.companyJetsLoad ? await window.gia.companyJetsLoad() : null;
        const hints = c?.hints ? await c.hints(12) : [];
        const co = (id) => c.companies?.find?.((x) => x.id === id) ?? c.companies?.[id] ?? { name: id };
        const its = (hints ?? []).filter((h) => h && h.label !== 'faint').map((h) => item({ id: `jets:${h.a}:${h.b}`, cat: 'business', title: `${co(h.a).name} and ${co(h.b).name}: their company jets keep meeting${h.at?.city ? ` (${h.at.city})` : ''}`, p: null, value: h.label ? `${h.label}, speculation, not news` : 'speculation, not news', when: h.last ?? null, src: 'jets', kind: 'signal', method: 'Company jets seen at the same airports on the same days (the Company jets layer). Deal-makers fly to each other before mergers, but so do partners, customers and conferences: a pattern to look into, not a forecast.', detail: (h.evidence ?? []).slice(0, 4).join(' · '), lat: h.at?.lat, lng: h.at?.lng, coA: h.a, coB: h.b })).filter(Boolean);
        if (its.length) { lists.push(its); note('jets', true, its.length); }
      } catch { /* the Company jets module is not part of this build, or has nothing yet */ }
      // v2.87 car parks: towns whose shopping car parks are far off their usual level, measured counts only
      try {
        const pk = await import('./parking.js'); const hs = await pk.parkingHints(8);
        const its = hs.map((h) => item({ id: h.id, cat: 'business', title: h.title, p: null, value: `${h.label}, measured footfall signal`, when: new Date().toISOString(), src: 'parking', kind: 'signal', method: `Car parks that count their own cars, against the same car park at the same hour and weekday (the Car parks layer). ${pk.CAVEAT}`, detail: h.evidence.join(' · '), lat: h.lat, lng: h.lng })).filter(Boolean);
        if (its.length) { lists.push(its); note('parking', true, its.length); }
      } catch { /* no car-park feed answered */ }
      st.items = merge(lists, real); st.sources = sources; st.loadedAt = Date.now(); st.now = now;
      drawPins();
      return st.items;
    })();
    try { return await st.loading; } finally { st.loading = null; }
  }

  // ---------------------------------------------------------------- the list
  const visible = () => sortItems(st.cat === 'all' ? st.items : st.items.filter((x) => x.cat === st.cat), st.sort);
  function rowHtml(x) {
    const c = CATS[x.cat]; const open = st.open === x.id; const k = KINDS[x.kind];
    const odds = x.p != null
      ? `<span class="ol-odds" style="--p:${(x.p * 100).toFixed(0)}%;--c:${c.color}"><b>${pct(x.p)}</b><i>${esc(oddsWord(x.p))}</i></span>`
      : `<span class="ol-odds ol-none"><b>${x.kind === 'scheduled' ? esc(new Date(x.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })) : x.value ? '' : '—'}</b><i>${esc(x.kind === 'scheduled' ? 'set date' : x.kind === 'signal' ? 'signal' : '')}</i></span>`;
    const src = SRC[x.src] ?? [x.src, null];
    return `<li class="ol-row${open ? ' open' : ''}" data-cat="${x.cat}">
      <button class="ol-main" data-ol-item="${esc(x.id)}" aria-expanded="${open}">
        <span class="ol-g">${glyphSvg(c.glyph, c.color, 18)}</span>
        <span class="ol-t"><b>${esc(x.title)}</b><small>${esc(whenWords(x.when, Date.now()))}${x.value ? ` · ${esc(x.value)}` : ''}${x.country && !x.title.includes(x.country) ? ` · ${esc(x.country)}` : ''} · ${esc(src[0].split(' (')[0].split(',')[0])}</small></span>
        ${odds}
      </button>
      ${open ? `<div class="ol-more">
        <p><span class="ol-kind">${esc(k.label)}</span> ${esc(k.note)}</p>
        ${x.p != null ? `<p class="ol-mean">${pct(x.p)} means: of ten forecasts like this, about ${Math.max(0, Math.min(10, Math.round(x.p * 10)))} come true.</p>` : ''}
        ${x.detail ? `<p>${esc(x.detail)}</p>` : ''}
        ${x.method ? `<p class="muted"><b>How:</b> ${esc(x.method)}</p>` : ''}
        ${x.n ? `<p class="muted">${x.n.toLocaleString('en')} forecasters or traders.</p>` : ''}${x.vol && x.kind === 'market' ? `<p class="muted">$${Math.round(x.vol).toLocaleString('en')} traded.</p>` : ''}
        <p class="row">${x.src === 'jets' && x.coA ? `<button class="btn ghost" data-cj-co="${esc(x.coA)}">First company</button><button class="btn ghost" data-cj-co="${esc(x.coB)}">Second company</button>` : ''}${x.lat != null ? `<button class="btn ghost" data-ol-fly="${esc(x.id)}">Show on the globe</button>` : ''}${x.url ? `<a class="btn ghost" href="${esc(x.url)}" target="_blank" rel="noopener">Source</a>` : src[1] ? `<a class="btn ghost" href="${esc(src[1])}" target="_blank" rel="noopener">${esc(src[0].split(' (')[0])}</a>` : ''}</p>
      </div>` : ''}
    </li>`;
  }
  function html() {
    const list = visible(); const n = countBy(st.items);
    const chips = [['all', 'All', st.items.length], ...Object.entries(CATS).filter(([k]) => n[k]).map(([k, c]) => [k, c.label, n[k]])];
    const ok = Object.entries(st.sources).filter(([, s]) => s.ok && s.n).length;
    return `<div class="ol" data-outlook="1">
      <p class="ol-lede">What may happen next, as forecasters, markets and models see it. <b>${st.items.length}</b> forecasts from ${ok} sources.</p>
      <div class="ol-chips" role="toolbar" aria-label="Kind of forecast">${chips.map(([k, l, c]) => `<button class="ol-chip${st.cat === k ? ' on' : ''}" data-ol-cat="${k}" aria-pressed="${st.cat === k}"${k !== 'all' ? ` style="--c:${CATS[k].color}"` : ''}>${esc(l)} <small>${c}</small></button>`).join('')}</div>
      <div class="ol-bar"><label>Order <select data-ol-sort="1"><option value="top"${st.sort === 'top' ? ' selected' : ''}>By kind</option><option value="soon"${st.sort === 'soon' ? ' selected' : ''}>Soonest</option><option value="likely"${st.sort === 'likely' ? ' selected' : ''}>Most likely</option><option value="big"${st.sort === 'big' ? ' selected' : ''}>Most traded</option></select></label>
        <label class="ol-pin"><input type="checkbox" data-ol-pins="1"${st.pins ? ' checked' : ''}> Keep on the globe</label>
        <button class="btn ghost" data-ol-reload="1" title="Ask the sources again">Refresh</button></div>
      ${list.length ? `<ul class="ol-list">${list.map(rowHtml).join('')}</ul>` : `<p class="muted">${st.loadedAt ? 'Nothing here right now: no source answered with a forecast of this kind.' : 'Asking the forecasters…'}</p>`}
      <details class="ol-how"><summary>How to read these, and the sources</summary>
        <p>A chance is a measure of belief, not a promise: a well-calibrated forecaster’s 70 % events happen about 7 times in 10, so 3 in 10 do not. Markets can be moved by money and mood, models by gaps in data. Where two sources disagree, both are shown. The Atlas adds no odds of its own except the aftershock estimate, which says how it is made.</p>
        <ul class="ol-src">${Object.entries(st.sources).map(([id, s]) => `<li class="${s.ok ? 'ok' : 'bad'}"><b>${esc((SRC[id] ?? [id])[0])}</b> ${s.ok ? `${s.n} forecasts` : `not reached${s.note ? ` (${esc(s.note)})` : ''}`}</li>`).join('')}</ul>
        ${st.botAt ? `<p class="muted">Markets, models and elections last gathered ${esc(new Date(st.botAt).toUTCString().slice(5, 22))} GMT.</p>` : ''}
      </details>
      <p class="row"><button class="btn ghost" data-wc-back="1">Back to Tools</button></p>
    </div>`;
  }
  const KEYN = 'tool:outlook';
  function render(keepScroll = true) {
    const sc = document.querySelector('#sect-tools'); const top = sc?.scrollTop ?? 0;
    show('Outlook: what may happen next', html(), KEYN);
    if (keepScroll && sc) { sc.scrollTop = top; requestAnimationFrame(() => { sc.scrollTop = top; }); }
    drawPins();
  }
  async function open(opts = {}) {
    if (opts.cat && (CATS[opts.cat] || opts.cat === 'all')) st.cat = opts.cat;
    render(false);
    await load(!!opts.force);
    if (isOpen(KEYN)) render(false);
    return st.items.length;
  }
  function select(id, fly = true) {
    const x = st.items.find((i) => i.id === id); if (!x) return;
    st.open = st.open === id && !fly ? null : id;
    if (st.cat !== 'all' && x.cat !== st.cat) st.cat = 'all';
    if (!isOpen(KEYN)) render(false); else render();
    if (fly && x.lat != null) api.fly(x.lat, x.lng, Math.max(0.6, Math.min(state.pov?.altitude ?? 2, 1.6)), false);
    requestAnimationFrame(() => document.querySelector(`[data-ol-item="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }));
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    const row = t.closest?.('[data-ol-item]'); if (row) { const id = row.dataset.olItem; st.open = st.open === id ? null : id; render(); return; }
    const fly = t.closest?.('[data-ol-fly]'); if (fly) { select(fly.dataset.olFly, true); return; }
    const cat = t.closest?.('[data-ol-cat]'); if (cat) { st.cat = cat.dataset.olCat; st.open = null; render(false); return; }
    if (t.closest?.('[data-ol-reload]')) { load(true).then(() => isOpen(KEYN) && render()); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches?.('[data-ol-sort]')) { st.sort = t.value; render(false); }
    if (t.matches?.('[data-ol-pins]')) { st.pins = t.checked; try { localStorage.setItem(KEY, st.pins ? '1' : '0'); } catch { /* private mode */ } drawPins(); }
  });

  // ---------------------------------------------------------------- pins on the globe
  // One Points draw call: a soft disc with a bright rim, its colour the kind, its size the chance (undated and no-odds
  // items a middle size). They sit 0.4 % of the Earth's radius up, so the globe hides those on its far side.
  const group = new THREE.Group(); group.name = 'outlook-pins'; globe.scene().add(group);
  const VS = 'attribute vec3 color; attribute float size; uniform float uPx; uniform float uT; varying vec3 vC; varying float vA; void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * uPx; vA = 0.9 + 0.1 * sin(uT * 2.0 + position.x); }';
  const FS = 'varying vec3 vC; varying float vA; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); if (r > 1.0) discard; float halo = 1.0 - smoothstep(0.78, 1.0, r); float ring = smoothstep(0.5, 0.62, r) * (1.0 - smoothstep(0.74, 0.84, r)); float core = 1.0 - smoothstep(0.26, 0.36, r); vec3 col = mix(vec3(0.02, 0.05, 0.09), vC, max(ring, core)); col = mix(col, vec3(1.0), core * 0.35); float a = max(halo * 0.55, max(ring, core)) * vA; gl_FragColor = vec4(col, a); }';
  const mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: Math.min(2, window.devicePixelRatio || 1) }, uT: { value: 0 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false });
  let pts = null; let placed = [];
  const showPins = () => (st.pins || isOpen(KEYN)) && !state.space && !state.farEarth;
  function drawPins() {
    if (pts) { group.remove(pts); pts.geometry.dispose(); pts = null; }
    placed = (st.cat === 'all' ? st.items : st.items.filter((x) => x.cat === st.cat)).filter((x) => x.lat != null && x.lng != null);
    group.visible = showPins();
    if (!placed.length) return;
    const pos = []; const col = []; const size = []; const c = new THREE.Color();
    // several forecasts on one country centre: spread them on a small ring so each can be clicked
    const at = new Map();
    for (const x of placed) {
      const k = `${x.lat.toFixed(1)},${x.lng.toFixed(1)}`; const i = at.get(k) ?? 0; at.set(k, i + 1);
      const a = i * 2.4; const r = i ? 0.7 + 0.25 * Math.sqrt(i) : 0;
      x._lat = x.lat + r * Math.sin(a); x._lng = x.lng + r * Math.cos(a) / Math.max(0.2, Math.cos(x.lat * Math.PI / 180));
      const v = globe.getCoords(x._lat, x._lng, 0.012); pos.push(v.x, v.y, v.z);
      c.setStyle(CATS[x.cat].color); col.push(c.r, c.g, c.b);
      size.push(x.id === st.open ? 40 : 18 + 18 * (x.p ?? 0.45));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    pts = new THREE.Points(g, mat); pts.raycast = () => {}; pts.renderOrder = 5; group.add(pts);
    pts.onBeforeRender = () => { mat.uniforms.uT.value = api.reduceMotion ? 0 : performance.now() / 1000; group.visible = showPins(); };
  }
  setInterval(() => { group.visible = showPins(); }, 1000);
  // clicking a pin opens its row: the nearest pin on the near side of the Earth within 14 px of the click
  function pinAt(cx, cy) {
    if (!group.visible || !placed.length) return null;
    const el = globe.renderer().domElement; const r = el.getBoundingClientRect(); const cam = globe.camera().position;
    let best = null; let bd = 14 * 14;
    for (const x of placed) {
      const g = globe.getCoords(x._lat, x._lng, 0.012); if (g.x * (cam.x - g.x) + g.y * (cam.y - g.y) + g.z * (cam.z - g.z) <= 0) continue; // the far side
      const s = globe.getScreenCoords(x._lat, x._lng, 0.012); const dx = s.x + r.left - cx; const dy = s.y + r.top - cy; const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }
  let down = null;
  const stage = $('#stage') ?? document.body;
  stage.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }, true);
  stage.addEventListener('click', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    if (e.target !== globe.renderer().domElement) return;
    const x = pinAt(e.clientX, e.clientY); if (!x) return;
    e.stopPropagation(); e.preventDefault(); select(x.id, false);
  }, true);

  return {
    open, load, select, close: () => { st.open = null; drawPins(); },
    isOpen: () => isOpen(KEYN), toggle: () => (isOpen(KEYN) ? api.$('#drawer-close')?.click() : open()),
    items: () => st.items, sources: () => st.sources, pinAt,
    stats: () => ({ n: st.items.length, cats: countBy(st.items), cat: st.cat, sort: st.sort, open: st.open, pins: placed.length, pinsVisible: group.visible, onGlobe: !!globe.scene().getObjectByName('outlook-pins'), sources: st.sources }),
  };
}
