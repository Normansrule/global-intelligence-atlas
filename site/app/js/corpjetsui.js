// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.84: the Company jets panel (Tools, or the note on a company jet's flight card).
// The rules are in corpjets.js. The list of jets comes from the weekly aircraft-db job (fleet.json) and the trips from
// the live-data job (corpjets.json, every 4 minutes); without them the panel says so and shows nothing made up.
import { COMPANIES, byId, hints, homeBase, VISIT_FIELDS } from './corpjets.js';
import { getSnapshot } from './feeds.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
if (typeof document !== 'undefined' && !document.querySelector('link[data-corpjets-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/corpjets.css', import.meta.url).href; l.dataset.corpjetsCss = '1'; document.head.appendChild(l); }

export const CAVEAT = 'Speculation, not news. A company jet near another company’s head office is a weak signal: most such trips are sales calls, board meetings, suppliers, maintenance or holidays, and most deals are agreed without one. Treat a hint as a reason to look, never as proof that a deal is happening.';
const when = (t) => { const d = new Date(t); return Number.isNaN(+d) ? '' : d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const ago = (t) => { const m = Math.round((Date.now() - Date.parse(t)) / 60_000); return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
const obj = (v) => Object.fromEntries(VISIT_FIELDS.map((k, i) => [k, v[i]]));

let data = null; let loading = null;
/** fleet: Map icao → [reg, type, company, via]; visits: [{…}]; now: [{…}] company jets in the feed right now. */
export function load(force = false) {
  if (data && !force) return Promise.resolve(data);
  loading ??= Promise.all([
    getSnapshot('aircraftdb', 'fleet.json', { branch: 'aircraft-db', ttl: 6 * 3_600_000 }).catch(() => null),
    getSnapshot('corpjets', 'corpjets.json', { ttl: 4 * 60_000 }).catch(() => null),
  ]).then(([f, c]) => {
    data = { fleet: new Map((f?.jets ?? []).map((j) => [j[0], [j[1], j[2], j[3], j[4]]])), fleetAt: f?.generatedAt ?? null, visits: (c?.visits ?? []).map(obj), at: c?.generatedAt ?? null,
      now: (c?.now ?? []).map((r) => ({ icao: r[0], company: r[1], call: r[2], lat: r[3], lng: r[4], altFt: r[5], ground: r[6], kt: r[7], trk: r[8] })) };
    return data;
  }).finally(() => { loading = null; });
  return loading;
}

const coName = (id) => byId[id]?.name ?? id;
function hintHtml(h, i) {
  const a = byId[h.a]; const b = byId[h.b];
  return `<li class="cj-hint cj-${h.label.replace(/ /g, '-')}"><details${i === 0 ? ' open' : ''}><summary><b>${esc(a?.name)}</b> with <b>${esc(b?.name)}</b>
    <span class="cj-tag">${esc(h.label)}</span><small>${h.trips} trip${h.trips === 1 ? '' : 's'} on ${h.days} day${h.days === 1 ? '' : 's'} · last ${esc(ago(h.last))}</small></summary>
    <ul class="cj-ev">${h.evidence.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
    <p class="cj-small">${esc(a?.sector)} (${esc(a?.city)}) and ${esc(b?.sector)} (${esc(b?.city)}). Score ${h.score}: each trip counts less where many followed companies are based, more when both companies' jets were there, more again on a return visit.</p>
    <div class="row"><button class="btn ghost" data-cj-co="${esc(h.a)}">${esc(a?.name)}'s trips</button><button class="btn ghost" data-cj-co="${esc(h.b)}">${esc(b?.name)}'s trips</button>
    <button class="btn ghost" data-cj-fly="${h.at.lat},${h.at.lng}">Show ${esc(h.at.iata)}</button></div></details></li>`;
}
function tripHtml(v) {
  return `<li><button data-cj-fly="${v.lat},${v.lng}" title="Show ${esc(v.name)}">${esc(v.iata || v.airport)}</button> <b>${esc(coName(v.company))}</b> ${esc(v.reg || v.icao)} <small>${esc(v.type)} · ${esc(v.city || v.name)} · ${esc(when(v.t))}</small></li>`;
}

export function panelHtml(d, { company = null } = {}) {
  const hs = hints(d.visits, { max: 12 }).filter((h) => !company || h.a === company || h.b === company);
  const co = company ? byId[company] : null;
  const jets = [...d.fleet].filter(([, f]) => !company || f[2] === company);
  const trips = d.visits.filter((v) => !company || v.company === company).slice(-25).reverse();
  const air = d.now.filter((n) => !company || n.company === company);
  const base = co ? homeBase(d.visits, co.id) : null;
  const followed = new Set([...d.fleet.values()].map((f) => f[2]));
  if (!d.fleet.size) {
    return `<p class="cj-caveat">${esc(CAVEAT)}</p><p>The list of company jets is not built yet. GitHub builds it with the weekly Aircraft types job (Mondays), from the public aircraft register; trips appear here as soon as the live-data job sees one of those jets land. To build it now, run <b>Aircraft types</b> under Actions on GitHub.</p>${companiesHtml(followed)}`;
  }
  return `<p class="cj-caveat" role="note">${esc(CAVEAT)}</p>
    ${co ? `<p class="cj-co"><b>${esc(co.name)}</b> <small>${esc(co.ticker)} · ${esc(co.sector)} · head office ${esc(co.city)}</small><br>${jets.length} jet${jets.length === 1 ? '' : 's'} on the public register${base ? ` · usually at ${esc(d.visits.find((v) => v.airport === base.airport)?.iata || base.airport)} (${Math.round(base.share * 100)} % of trips)` : ''} <button class="btn ghost" data-cj-co="">Every company</button></p>` : ''}
    <h4>Possible deal hints <small>(last 45 days)</small></h4>
    ${hs.some((h) => h.label !== 'faint') ? `<ol class="cj-hints">${hs.filter((h) => h.label !== 'faint').map(hintHtml).join('')}</ol>` : `<p class="muted">No company jet has gone near another followed company's head office${co ? '' : ' in the last 45 days'} in a way that stands out. That is the usual state of things.</p>`}
    ${hs.some((h) => h.label === 'faint') ? `<details class="more cj-faint"><summary>${hs.filter((h) => h.label === 'faint').length} faint ones (trips to places where many companies are based)</summary><ol class="cj-hints">${hs.filter((h) => h.label === 'faint').map((h) => hintHtml(h, 1)).join('')}</ol></details>` : ''}
    <h4>In the air or on the ground now <small>${air.length}</small></h4>
    ${air.length ? `<ul class="cj-list">${air.map((n) => `<li><button data-cj-ac="${esc(n.icao)}" data-cj-at="${n.lat},${n.lng}">${esc(n.call || d.fleet.get(n.icao)?.[0] || n.icao)}</button> <b>${esc(coName(n.company))}</b> <small>${esc(d.fleet.get(n.icao)?.[1] ?? '')} · ${n.ground ? 'on the ground' : `${Math.round((n.altFt ?? 0) / 100) * 100} ft, ${Math.round(n.kt ?? 0)} kt`}</small></li>`).join('')}</ul>` : '<p class="muted">None of them is broadcasting right now (or none is within reach of a receiver).</p>'}
    <h4>Latest trips</h4>
    ${trips.length ? `<ul class="cj-list">${trips.map(tripHtml).join('')}</ul>` : '<p class="muted">No landings seen yet.</p>'}
    ${co ? '' : companiesHtml(followed)}
    <details class="more"><summary>How company jets and hints work</summary>
      <p>A jet is a company jet here only when the public aircraft register (the OpenSky Network aircraft database, built from national registers) names one of ${COMPANIES.length} large listed companies as its owner or operator. Jets held by a trust, a bank acting as trustee, a lessor or a finance company are left out, even if a company flies them, because then the register does not tie them to the company; so are aircraft of people. The atlas never says who is on board and does not know. Many company jets are not on this list at all (held through trusts, or registered abroad), and some aircraft owners ask for their aircraft to be kept off public trackers.</p>
      <p>Every 4 minutes the live-data job checks the worldwide flight snapshot: a listed jet that is on the ground, or below 2,500 ft and slower than 180 knots, within 10 km of an airport, has arrived there (once per airport every 12 hours). Trips are kept 45 days. Small airfields that are not in the atlas's airport list, and places no receiver hears, are missed.</p>
      <p>A hint pairs a company with another whose head office is within 60 km of where its jet went. Trips home, and trips to an airport the company uses for at least a quarter of its flights, do not count. Each trip counts 1 divided by the number of followed companies based near that airport, so New York counts for little and Omaha for a lot; both companies' jets at the same airport within a day adds 1; a second day adds 0.5. Labels go from faint to weak to worth a look, never further. In April 2019 traders who watched an Occidental Petroleum jet fly to Omaha saw Berkshire Hathaway's 10-billion-dollar investment in Occidental before it was announced; for every such case there are many trips that meant nothing.</p>
      <p class="muted">Jet list ${esc(d.fleetAt ? when(d.fleetAt) : 'not built')} · trips ${esc(d.at ? ago(d.at) : 'none yet')}. Sources: OpenSky Network (2026), OurAirports (2026), Bloomberg (2019).</p></details>`;
}
function companiesHtml(followed) {
  return `<h4>Companies followed <small>${COMPANIES.length}</small></h4><p class="cj-cos">${COMPANIES.map((c) => `<button class="cj-chip${followed.has(c.id) ? ' has' : ''}" data-cj-co="${esc(c.id)}" title="${esc(c.sector)}, ${esc(c.city)}${followed.has(c.id) ? '' : ': no jet on the public register yet'}">${esc(c.name)}</button>`).join('')}</p>`;
}

/** The note on a flight card when the plane is a company jet (empty string otherwise). */
export function cardHtml(d, icao) {
  const f = d?.fleet.get(String(icao).toLowerCase()); if (!f) return '';
  const c = byId[f[2]]; const mine = d.visits.filter((v) => v.icao === icao).slice(-4).reverse();
  return `<h4>Company jet</h4><p><b>${esc(c?.name)}</b> <small>${esc(c?.ticker)} · ${esc(c?.sector)} · head office ${esc(c?.city)}</small><br><span class="muted">The public aircraft register names ${esc(c?.name)} as its ${f[3] === 'operator' ? 'operator' : 'owner'}. Who is on board is not known.</span></p>
    ${mine.length ? `<ul class="cj-list">${mine.map(tripHtml).join('')}</ul>` : ''}<div class="row"><button class="btn ghost" data-cj-co="${esc(f[2])}">${esc(c?.name)}'s trips and hints</button></div>`;
}

export function installCompanyJets(api) {
  let company = null;
  async function open(co = company) {
    company = co || null;
    api.openNotes('Company jets', '<p class="muted">Loading company jets…</p>', 'corpjets');
    const d = await load();
    if (!api.isOpen('corpjets')) return; // closed while loading
    api.openNotes('Company jets', `<div class="cj" data-key="corpjets">${panelHtml(d, { company })}</div>`, 'corpjets');
  }
  async function fillCard(el, icao, tag = null) {
    if (!el) return; const d = await load(); el.innerHTML = cardHtml(d, icao);
    const f = d.fleet.get(String(icao).toLowerCase()); const c = f && byId[f[2]];
    if (tag) { tag.hidden = !c; tag.innerHTML = c ? `<button class="cj-chip has" data-cj-co="${esc(c.id)}" title="Its trips and possible deal hints">Company jet · ${esc(c.name)} (${esc(c.ticker)})</button>` : ''; }
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-cj-co],[data-cj-fly],[data-cj-ac]'); if (!t) return;
    if (t.dataset.cjCo != null) { e.preventDefault(); open(t.dataset.cjCo); }
    if (t.dataset.cjFly) { const [lat, lng] = t.dataset.cjFly.split(',').map(Number); api.fly(lat, lng, 0.25); }
    if (t.dataset.cjAc) {
      const a = api.state.data.aircraft?.ac?.find((x) => String(x.id) === t.dataset.cjAc);
      if (a) { api.select({ layer: 'aircraft', d: a }); api.fly(a.lat, a.lng, Math.min(api.state.pov.altitude, 0.4)); }
      else { if (!api.state.on.has('aircraft')) api.toggleLayer('aircraft', true); const [lat, lng] = t.dataset.cjAt.split(',').map(Number); api.fly(lat, lng, 0.3); }
    }
  });
  return { open, fillCard, load, hints: async (max = 12) => hints((await load()).visits, { max }), get companies() { return COMPANIES.map((c) => ({ ...c })); } };
}
