// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.43: the Analyst (A). Ask in plain words, "fastest planes in view", "how many ships
// within 200 km", "deepest quakes worldwide", "tallest dams in view", and get a count and a ranked list of what is
// loaded, each one clickable, with a note when a feed is old, saved or on a fallback. Idea after God's Eye View
// (Sidhu, 2026, MIT), whose analyst engine answers spoken questions over the data already in its layers; here the
// question is typed and read by a small set of rules on this device, so it needs no key and sends nothing anywhere.
// Our own code, none copied. Pure parts are exported for tests.
import { GLYPHS } from './icons.js';
// a bar chart with a question mark, for the Analyst
GLYPHS.ask ??= [['M3 21h18', 'sd', 1.6], ['M5 13h3v7H5zM10.5 9h3v11h-3zM16 15h3v5h-3z', 'c'], ['M15 4.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.3v.6M17.5 11h.01', 's', 1.6]];

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
const km = (a, b, c, d) => 2 * R * Math.asin(Math.min(1, Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2)));
const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
const fmt = (v, d = 0) => Number(v).toLocaleString('en', { maximumFractionDigits: d });
/** A measured value with its unit: "889 km/h", "1,513 lives lost", but a year as "1912" or "480 BC". */
export const valueText = (v, unit) => (unit === 'year' ? (v < 0 ? `${-v} BC` : String(v)) : `${fmt(v, Math.abs(v) < 10 ? 1 : 0)} ${unit}`);

/** What can be asked about: the words that name it, how to name one, and what can be ranked. */
export const SUBJECTS = {
  aircraft: { words: /\b(planes?|aircraft|flights?|jets?|airliners?)\b/, one: 'plane', many: 'planes', name: (d) => d.call || d.flight || String(d.id ?? '').toUpperCase(),
    metrics: { speed: [(d) => num(d.kt) && d.kt * 1.852, 'km/h'], height: [(d) => (d.ground ? 0 : num(d.altFt)), 'ft'] } },
  ships: { words: /\b(ships?|vessels?|boats?|tankers?|freighters?)\b/, one: 'ship', many: 'ships', name: (d) => d.meta?.name || d.name || `MMSI ${d.mmsi}`,
    metrics: { speed: [(d) => num(d.sog) && d.sog * 1.852, 'km/h'] } },
  satellites: { words: /\b(satellites?|sats?)\b/, one: 'satellite', many: 'satellites', name: (d) => d.name,
    metrics: { height: [(d) => num(d.altKm), 'km'] } },
  quakes: { words: /\b(earth ?quakes?|quakes?|tremors?)\b/, one: 'earthquake', many: 'earthquakes', name: (d) => `M${num(d.properties?.mag)?.toFixed(1) ?? '?'} ${d.properties?.place ?? ''}`.trim(),
    metrics: { size: [(d) => num(d.properties?.mag), 'magnitude'], depth: [(d) => num(d.geometry?.coordinates?.[2]), 'km deep'] } },
  fires: { words: /\b(fires?|hot ?spots?|wildfires?|blazes?)\b/, one: 'fire hot spot', many: 'fire hot spots', name: (d) => `${fmt(Array.isArray(d) ? d[2] : d.frp)} MW hot spot`,
    metrics: { size: [(d) => num(Array.isArray(d) ? d[2] : d.frp), 'MW'] } },
  dams: { words: /\b(dams?|reservoirs?)\b/, one: 'dam', many: 'dams', name: (d) => d.name, metrics: { height: [(d) => num(d.height), 'm'], size: [(d) => num(d.mw), 'MW'], age: [(d) => num(d.year), 'year'] } },
  shipwrecks: { words: /\b(ship ?wrecks?|wrecks?|sunken ships?|sinkings?)\b/, one: 'shipwreck', many: 'shipwrecks', name: (d) => d.name,
    metrics: { deaths: [(d) => num(d.deaths), 'lives lost'], age: [(d) => num(d.year), 'year'], depth: [(d) => num(d.depth), 'm deep'] } },
  power: { words: /\b(power ?(plants?|stations?)|plants?|power)\b/, one: 'power plant', many: 'power plants', name: (d) => d.name, metrics: { size: [(d) => num(d.mw), 'MW'] } },
  internet: { words: /\b(data ?cent(re|er)s?|internet exchanges?|server)\b/, one: 'data centre', many: 'data centres', name: (d) => d.name, metrics: { size: [(d) => num(d.nets), 'networks'] } },
  transit: { words: /\b(bus(es)?|trams?|trains?|subways?|transit|vehicles?)\b/, one: 'vehicle', many: 'transit vehicles', name: (d) => d.label || d.route || d.id, metrics: { speed: [(d) => num(d.kmh), 'km/h'] } },
  cameras: { words: /\b(cameras?|webcams?|cctv)\b/, one: 'camera', many: 'cameras', name: (d) => d.name, metrics: {} },
  worldradio: { words: /\b(radio|stations?)\b/, one: 'radio station', many: 'radio stations', name: (d) => d.name, metrics: { size: [(d) => num(d.clicks), 'plays a day'] } },
};
// adjective → [metric, order]
const ADJ = [
  [/\b(fastest|quickest|speediest)\b/, 'speed', 'desc'], [/\bslowest\b/, 'speed', 'asc'],
  [/\b(highest|tallest|top altitude)\b/, 'height', 'desc'], [/\blowest\b/, 'height', 'asc'],
  [/\b(deepest)\b/, 'depth', 'desc'], [/\bshallowest\b/, 'depth', 'asc'],
  [/\b(deadliest|most deaths|most lives lost|worst)\b/, 'deaths', 'desc'],
  [/\b(oldest|earliest|first built)\b/, 'age', 'asc'], [/\b(newest|latest|most recent|youngest)\b/, 'age', 'desc'],
  [/\b(largest|biggest|strongest|most powerful|hottest|most played|busiest)\b/, 'size', 'desc'], [/\b(smallest|weakest)\b/, 'size', 'asc'],
];

/** A question → { subject, metric, order, near, count, scope: 'view' | 'world' | km, n }. Null if it names nothing known. */
export function parseQuestion(q, prev = null) {
  const t = ` ${String(q ?? '').toLowerCase().replace(/[?!.,]/g, ' ')} `;
  // v2.44 a follow-up ("which of those is closest?") asks again of the things the last answer found
  const followUp = !!prev && /\b(of those|of them|among them|among those|of these)\b/.test(t);
  const subject = ['shipwrecks', ...Object.keys(SUBJECTS).filter((k) => k !== 'shipwrecks')].find((k) => SUBJECTS[k].words.test(t)) ?? (followUp ? prev.subject : null); if (!subject) return null;
  let metric = null; let order = 'desc';
  for (const [re, m, o] of ADJ) if (re.test(t)) { metric = m; order = o; break; }
  if (metric && !SUBJECTS[subject].metrics[metric]) metric = Object.keys(SUBJECTS[subject].metrics)[0] ?? null;
  const near = /\b(nearest|closest|near me|nearby|close by)\b/.test(t);
  const count = /\b(how many|count|number of|total)\b/.test(t) || (!metric && !near);
  const within = /\bwithin (\d+(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|miles?|mi)\b/.exec(t);
  const scope = within ? Number(within[1]) * (/^mi/.test(within[2]) ? 1.609 : 1) : /\b(world|worldwide|everywhere|on earth|globally|anywhere|all)\b/.test(t) ? 'world' : 'view';
  const n = Math.min(25, Math.max(1, Number(/\b(?:top|first)\s+(\d+)\b/.exec(t)?.[1] ?? /\b(\d+)\s+(?:fastest|highest|largest|biggest|nearest|closest|deepest|tallest|slowest|lowest|oldest|newest|deadliest)\b/.exec(t)?.[1] ?? 10)));
  const again = followUp && subject === prev.subject;
  return { subject, metric, order, near, count, scope: again ? 'world' : scope, n, ...(again ? { followUp: true } : {}) };
}
/** Is a point inside the scope? `view` is { lat, lng, radiusKm }. */
export function inScope(scope, view, lat, lng) {
  if (scope === 'world') return true;
  const r = scope === 'view' ? view.radiusKm : scope;
  return km(view.lat, view.lng, lat, lng) <= r;
}
/** Answer a parsed question from pick lists ({lat, lng, ref: {layer, d}}). */
export function answer(p, picks, view) {
  const S = SUBJECTS[p.subject]; const seen = new Set(); const rows = [];
  for (const it of picks ?? []) {
    if (!it?.ref || seen.has(it.ref.d)) continue;
    // a moving thing's own position is fresher than its pick (planes glide between refreshes)
    const lat = num(it.ref.d?.lat) ?? it.lat; const lng = num(it.ref.d?.lng) ?? it.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue; seen.add(it.ref.d);
    if (!inScope(p.scope, view, lat, lng)) continue;
    const m = p.metric ? S.metrics[p.metric] : null; const value = m ? m[0](it.ref.d) : null;
    rows.push({ ref: it.ref, lat, lng, value: Number.isFinite(value) ? value : null, dist: km(view.lat, view.lng, lat, lng), name: S.name(it.ref.d) });
  }
  const total = rows.length;
  let ranked = rows;
  if (p.metric) ranked = rows.filter((r) => r.value != null).sort((a, b) => (p.order === 'asc' ? a.value - b.value : b.value - a.value));
  else ranked = [...rows].sort((a, b) => a.dist - b.dist); // a count or "nearest" lists the closest first
  const unit = p.metric ? S.metrics[p.metric][1] : null;
  return { total, unit, top: ranked.slice(0, p.n), measured: p.metric ? ranked.length : null, all: ranked.map((r) => ({ lat: r.lat, lng: r.lng, ref: r.ref })) };
}
/** The answer in one sentence. */
export function sentence(p, a) {
  const S = SUBJECTS[p.subject]; const where = p.followUp ? 'in the last answer' : p.scope === 'world' ? 'loaded worldwide' : p.scope === 'view' ? 'in view' : `within ${fmt(p.scope)} km of the middle of the view`;
  const head = `${fmt(a.total)} ${a.total === 1 ? S.one : S.many} ${where}`;
  if (!a.top.length) return `${head}.`;
  const t = a.top[0];
  if (p.metric) { const word = { speed: p.order === 'asc' ? 'slowest' : 'fastest', height: p.order === 'asc' ? 'lowest' : 'highest', depth: p.order === 'asc' ? 'shallowest' : 'deepest', size: p.order === 'asc' ? 'smallest' : 'largest', deaths: p.order === 'asc' ? 'least deadly' : 'deadliest', age: p.order === 'asc' ? 'oldest' : 'newest' }[p.metric]; return `${head}. The ${word} is ${t.name}, ${valueText(t.value, a.unit)}.`; }
  return `${head}. The nearest is ${t.name}, ${fmt(t.dist, t.dist < 10 ? 1 : 0)} km away.`;
}
export const EXAMPLES = ['Fastest planes in view', 'How many ships within 200 km?', 'Highest satellites worldwide', 'Deepest earthquakes worldwide', 'Largest fires in view', 'Tallest dams in view', 'Deadliest shipwrecks worldwide', 'Oldest shipwrecks in view', 'Nearest cameras'];

// ---------------------------------------------------------------- the panel (browser only)
export function installAnalyst(x) {
  const { state, esc, shell } = x; let last = null;
  const picksOf = (id) => { const ch = state.chan?.[id]; return ch?.pick?.length ? ch.pick : ch?.points ?? []; };
  function health(id) {
    const s = state.lstatus?.[id]; if (!s) return '';
    if (s.s === 'error') return `The ${x.LAYERS.find((l) => l.id === id)?.label ?? id} feed did not load: ${s.note ?? ''}`;
    if (/saved|old|offline|fallback|snapshot|stale/i.test(s.note ?? '')) return s.note;
    return '';
  }
  function ask(q) {
    const p = parseQuestion(q, last?.p); const v = x.view();
    let html;
    if (!p) html = `<p class="muted">I can count and rank ${Object.values(SUBJECTS).map((s) => s.many).join(', ')}. Try one of the examples.</p>`;
    else if (!state.on.has(p.subject)) { const l = x.LAYERS.find((z) => z.id === p.subject); html = `<p>${esc(l?.label ?? p.subject)} is off, so there is nothing to count yet.</p><div class="row"><button class="btn" data-an-on="${p.subject}">Turn it on and ask again</button></div>`; }
    else {
      const a = answer(p, p.followUp ? last.a.all : picksOf(p.subject), v); last = { p, a, q };
      const note = health(p.subject);
      html = `<p class="an-answer" role="status">${esc(sentence(p, a))}</p>${note ? `<p class="muted an-note">${esc(note)}</p>` : ''}
        ${a.top.length ? `<ol class="an-list">${a.top.map((r, i) => `<li><button class="linklike" data-an-open="${i}"><b>${esc(r.name)}</b><small>${r.value != null ? `${esc(valueText(r.value, a.unit))} · ` : ''}${fmt(r.dist, r.dist < 10 ? 1 : 0)} km away</small></button></li>`).join('')}</ol>` : ''}
        ${p.metric && a.measured < a.total ? `<p class="muted">${fmt(a.total - a.measured)} of them do not report this, so they are not ranked.</p>` : ''}`;
    }
    panel(q, html);
  }
  function panel(q = '', result = '') {
    shell.show('tools', 'Analyst', `
      <form class="an-form" role="search" data-an-form="1"><label for="an-q" class="sr">Ask about what is on the globe</label>
        <input id="an-q" type="search" placeholder="Fastest planes in view" value="${esc(q)}" autocomplete="off" /><button class="btn" type="submit">Ask</button></form>
      <div class="an-ex" translate="no">${EXAMPLES.map((e) => `<button class="chip-q" data-an-q="${esc(e)}">${esc(e)}</button>`).join('')}</div>
      <div id="an-out">${result || '<p class="muted gev-hint">Counts and ranks what is loaded on the globe, on this device. Nothing is sent anywhere.</p>'}</div>`, 'tool:analyst');
    if (!q) setTimeout(() => document.getElementById('an-q')?.focus(), 50);
  }
  document.addEventListener('submit', (e) => { if (!e.target.matches?.('[data-an-form]')) return; e.preventDefault(); ask(e.target.querySelector('input').value); });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-an-q],[data-an-open],[data-an-on],[data-gev-analyst],[data-gev-dams],[data-gev-wrecks]'); if (!t) return; const d = t.dataset;
    if (d.anQ) ask(d.anQ);
    else if (d.anOpen != null && last) { const r = last.a.top[Number(d.anOpen)]; if (r) { x.select(r.ref); x.globe.pointOfView({ lat: r.lat, lng: r.lng, altitude: Math.min(x.state.pov.altitude, 0.4) }, x.reduceMotion ? 0 : 1000); } }
    else if (d.anOn) { x.toggleLayer(d.anOn, true); const q = document.getElementById('an-q')?.value; let tries = 0; const wait = setInterval(() => { if (picksOf(d.anOn).length || ++tries > 40) { clearInterval(wait); ask(q); } }, 500); }
    else if (d.gevAnalyst != null) panel();
    else if (d.gevWrecks != null) { x.toggleLayer('shipwrecks', true); x.globe.pointOfView({ lat: 45, lng: -35, altitude: 1.8 }, x.reduceMotion ? 0 : 1500); }
    else if (d.gevDams != null) { x.toggleLayer('dams', true); x.globe.pointOfView({ lat: 31, lng: 104, altitude: 1.6 }, x.reduceMotion ? 0 : 1500); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'a' || e.key === 'A') { e.preventDefault(); panel(); }
  });
  return { ask, panel, last: () => last };
}
