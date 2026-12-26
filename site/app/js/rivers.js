// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.90 river levels and flood gauges: every US river gauge the National Weather Service's
// National Water Prediction Service (NWPS) publishes, coloured by its flood category now (or the forecast one, when a
// River Forecast Center expects the river to rise into flood). The live-data job (tools/fetch-live.mjs) collects the
// whole list every 15 minutes into river-gauges.json, because the service needs about 25 requests for it; a gauge's
// card then asks the service itself (it sends CORS headers) for the flood stages, record crests and the hydrograph.
import { getFeed, getSnapshot } from './feeds.js';
import { haversineKm } from './astro.js';
import { CATS, ROW_FIELDS, unpack, worst, trend, isFlooding, gaugeUrl, flowUrl, pageUrl, stagesOf, crestsOf, plainWords, seriesOf, crestOf, hydroSvg } from './rivermath.js';

export * from './rivermath.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const inView = (v, lat, lng) => Math.abs(lat - v.lat) * 111 < v.radiusKm && haversineKm(v.lat, v.lng, lat, lng) < v.radiusKm;
const fmt = (x) => (x == null ? '—' : Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 100) / 100).toString());
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '');
const ARROW = { rising: '↗ rising', falling: '↘ falling', steady: '→ steady' };
const reading = (g) => (g.stage == null ? 'no reading' : `${fmt(g.stage)} ${g.unit}${g.flow != null ? ` · ${fmt(g.flow)} ${g.flowUnit}` : ''}`);

export const riversLayer = {
  id: 'rivers', group: 'live', label: 'River levels and floods', swatch: '#4aa3ff', on: false, refresh: 15 * 60_000, pin: 'water', viewDependent: true,
  sources: ['nwps', 'usgsnwis', 'livedata'],
  async load() {
    const j = await getSnapshot('nwps', 'river-gauges.json', { ttl: 10 * 60_000 });
    const gauges = unpack(j.fields ?? ROW_FIELDS, j.rows ?? []).map((g) => ({ ...g, w: worst(g), tr: trend(g) }));
    return { at: j.generatedAt, gauges, alert: gauges.filter((g) => CATS[g.w].rank >= CATS.action.rank).sort((a, b) => CATS[b.w].rank - CATS[a.w].rank) };
  },
  channels(d, ctx) {
    const v = ctx?.view ?? { altitude: 9 };
    // every gauge as a fine dot in its colour (one memoised set per category, so the shader is built once)
    d._particles ??= ['normal', 'nostage', 'low', 'old'].map((k) => ({ color: CATS[k].colour, size: k === 'old' ? 0.9 : 1.2, pts: d.gauges.filter((g) => g.w === k).map((g) => ({ lat: g.lat, lng: g.lng, alt: 0.001 })) }));
    const near = v.altitude < 1.1 ? d.gauges.filter((g) => CATS[g.w].rank < CATS.action.rank && inView(v, g.lat, g.lng)).slice(0, 1200) : [];
    const pin = (g, big) => ({
      lat: g.lat, lng: g.lng, alt: big ? 0.01 : 0.004, r: big ? 0.12 + (CATS[g.w].rank - 3) * 0.05 : 0.05, color: CATS[g.w].colour,
      label: big ? g.name : undefined, tip: tip(g.name, `${CATS[g.w].word}${g.w !== g.cat ? ' (forecast)' : ''} · ${reading(g)}${g.tr ? ` · ${ARROW[g.tr]}` : ''}`), ref: { layer: 'rivers', d: g },
    });
    const rings = d.alert.filter((g) => isFlooding(g.cat)).map((g) => ({ lat: g.lat, lng: g.lng, color: CATS[g.cat].colour, maxR: 0.5 + (CATS[g.cat].rank - 3) * 0.35, speed: 0.6, period: 2200 }));
    return { particles: d._particles, points: [...near.map((g) => pin(g, false)), ...d.alert.map((g) => pin(g, true))], rings, pick: (d._pick ??= d.gauges.map((g) => ({ lat: g.lat, lng: g.lng, alt: 0.001, ref: { layer: 'rivers', d: g } }))) };
  },
  describe(g) {
    const k = CATS[g.w];
    return {
      title: g.name, sub: `${g.state ? `${g.state} · ` : ''}${k.word}${g.w !== g.cat ? ' (forecast)' : ''}`,
      html: `<div class="rv" id="rv-${esc(g.lid)}">
        <div class="faa-row" style="--c:${k.colour}"><b>${esc(CATS[g.cat].word)} now</b><span>${esc(reading(g))}${g.tr ? ` · ${esc(ARROW[g.tr])}` : ''}</span><small>${g.at ? `Measured ${esc(when(g.at))}` : ''}</small></div>
        ${g.fcat && g.fstage != null ? `<div class="faa-row" style="--c:${CATS[g.fcat].colour}"><b>Forecast: ${esc(CATS[g.fcat].word.toLowerCase())}</b><span>${fmt(g.fstage)} ${esc(g.unit)} by ${esc(when(g.fat))}</span></div>` : ''}
        <div class="rv-more"><p class="muted">Loading the flood stages and the river’s last days…</p></div>
        <p class="muted">From the National Weather Service’s National Water Prediction Service; most gauges are measured by the US Geological Survey.</p>
        <p><a href="${esc(pageUrl(g.lid))}" target="_blank" rel="noopener">This gauge at the National Water Prediction Service</a></p></div>`,
      fill: (alive) => fillGauge(g, alive),
    };
  },
  describeLayer(d) {
    const n = (k) => d.gauges.filter((g) => g.cat === k).length;
    const f = (k) => d.gauges.filter((g) => g.fcat === k).length;
    return { rows: [['Gauges', d.gauges.length.toLocaleString('en-US')], ['Major flooding now', String(n('major'))], ['Moderate flooding now', String(n('moderate'))], ['Minor flooding now', String(n('minor'))], ['Near flood stage now', String(n('action'))], ['Forecast to flood', String(f('minor') + f('moderate') + f('major'))], ['Collected', d.at ? new Date(d.at).toUTCString() : '—']] };
  },
  learn: {
    what: 'River gauges across the United States and its territories, coloured by the National Weather Service’s flood categories: purple major, red moderate and orange minor flooding, yellow near flood stage (action stage), blue below it. A gauge the forecasters expect to flood shows the forecast colour. Pulsing rings mark rivers in flood now.',
    how: 'The National Water Prediction Service publishes each gauge’s latest stage (the water height at the gauge, in feet) and flow, its flood stages and, for about 3,000 forecast points, the River Forecast Center’s forecast. Most readings come from US Geological Survey gauges every 15 to 60 minutes. The atlas collects the list every 15 minutes; a gauge’s card reads its last week and forecast straight from the service.',
    try: 'After a big storm, look downstream of the flooding gauges: the forecast hydrographs show the crest moving down the river over the next days.',
    refs: ['nwps', 'nwsfloodcat', 'usgsnwis'],
  },
};

async function fillGauge(g, alive) {
  const box = document.querySelector(`#rv-${CSS.escape(g.lid)} .rv-more`); if (!box) return;
  try {
    const [detail, sf] = await Promise.all([getFeed('nwps', gaugeUrl(g.lid), { ttl: 60 * 60_000, timeout: 25_000 }), getFeed('nwps', flowUrl(g.lid), { ttl: 10 * 60_000, timeout: 25_000 }).catch(() => null)]);
    if (!alive()) return;
    const stages = stagesOf(detail); const s = sf ? seriesOf(sf) : { obs: [], fc: [], unit: g.unit };
    const crest = crestOf(s.fc); const crests = crestsOf(detail);
    const unit = s.unit || g.unit || 'ft';
    box.innerHTML = `<p class="rv-words">${esc(plainWords(g.stage, stages, unit))}</p>
      ${hydroSvg(s, stages, {})}
      ${crest && g.stage != null && crest.v > g.stage ? `<p>Forecast crest: <b>${fmt(crest.v)} ${esc(unit)}</b> on ${esc(when(new Date(crest.t).toISOString()))}.</p>` : ''}
      ${Object.keys(stages).length ? `<table class="rv-stages"><tbody>${['major', 'moderate', 'minor', 'action'].filter((k) => stages[k] != null).map((k) => `<tr><td><i style="background:${CATS[k].colour}"></i>${esc(k === 'action' ? 'Action' : `${k[0].toUpperCase()}${k.slice(1)} flood`)}</td><td>${fmt(stages[k])} ${esc(unit)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${crests.length ? `<p class="muted">Highest on record: ${crests.map((c) => `${fmt(c.stage)} ${esc(unit)} (${esc(new Date(c.at).getUTCFullYear())})`).join(', ')}.</p>` : ''}`;
  } catch {
    if (alive()) box.innerHTML = '<p class="muted">The flood stages and the river’s last days need the National Water Prediction Service, which is not answering right now.</p>';
  }
}
