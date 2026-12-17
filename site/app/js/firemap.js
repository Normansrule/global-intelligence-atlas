// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.67: the NASA fire map (Tools → NASA fire map). One day at a time from the last seven:
// the globe shows NASA's satellite picture of that day (GIBS, VIIRS true colour, where smoke plumes show), the
// fire hot spots NASA FIRMS detected that day (VIIRS, 375 m), and the wildfires NASA's Earth Observatory Natural
// Event Tracker (EONET) is following by name. The panel adds a bar for each day's count, the biggest fires of the day
// and the named fires with their reporting agencies. Pure helpers first, then the panel.
import { tMs, clusterFires, maybeIndustrial, unpackSpread } from './wildfire.js';

const DAY = 864e5;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=45&limit=500'; // the same address as the Natural events layer, so one download serves both
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);

/** The last `n` UTC days (oldest first) as 'YYYY-MM-DD'. Today is left out: its satellite picture is not complete. */
export function lastDays(now = Date.now(), n = 7) { return Array.from({ length: n }, (_, i) => ymd(now - (n - i) * DAY)); }

/** Hot spots grouped by UTC day: { 'YYYY-MM-DD': rows }. */
export function byDay(rows) {
  const m = {}; for (const r of rows) { const d = ymd(tMs(r)); (m[d] ??= []).push(r); } return m;
}

/** Every hot spot we have: the bot's 7 days, with the live 24 hours winning for the last day. */
export function allRows(spreadJson, liveRows = []) {
  const old = unpackSpread(spreadJson).flatMap((f) => f.rows);
  let since = Infinity; for (const r of liveRows) { const t = tMs(r); if (t < since) since = t; }
  return old.filter((r) => tMs(r) < since).concat(liveRows);
}

/** The day's biggest fires (by total heat), leaving out the steady hot spots of gas flares and industry. */
export const biggest = (rows, n = 8) => clusterFires(rows, { minN: 3 }).filter((f) => !maybeIndustrial(f)).slice(0, n);

/** The wildfires EONET is following, newest report first: { id, title, lat, lng, since, last, acres, sources }. */
export function namedFires(events = []) {
  return events.filter((e) => e.categories?.some((c) => c.id === 'wildfires')).map((e) => {
    const g = e.geometry ?? []; const pts = g.filter((x) => x.type === 'Point'); const lastG = g.at(-1); const p = pts.at(-1);
    const ll = p ? [p.coordinates[1], p.coordinates[0]] : lastG?.type === 'Polygon' ? [lastG.coordinates[0][0][1], lastG.coordinates[0][0][0]] : null;
    const mag = [...g].reverse().find((x) => x.magnitudeValue != null);
    return ll && { id: e.id, title: e.title, lat: ll[0], lng: ll[1], since: g[0]?.date ? Date.parse(g[0].date) : null, last: lastG?.date ? Date.parse(lastG.date) : null, acres: mag && /acre/i.test(mag.magnitudeUnit ?? '') ? mag.magnitudeValue : null, sources: (e.sources ?? []).map((s) => ({ id: s.id, url: s.url })) };
  }).filter(Boolean).sort((a, b) => (b.last ?? 0) - (a.last ?? 0));
}

/** The panel's HTML for a day (or null = the live 24 hours). */
export function fireMapHtml({ days, counts, day, top = [], named = [], src = '' }) {
  const max = Math.max(1, ...days.map((d) => counts[d] ?? 0));
  const bars = days.map((d) => { const n = counts[d] ?? 0; const lab = new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }); return `<button class="fm-day${d === day ? ' on' : ''}" data-fm-day="${d}" aria-pressed="${d === day}" title="${fmt(n)} hot spots on ${d}"><b style="--h:${((n / max) * 100).toFixed(0)}%"></b><span>${esc(lab)}</span><small>${n >= 1000 ? `${fmt(n / 1000, 1)}k` : fmt(n)}</small></button>`; }).join('');
  const fly = (lat, lng, label) => `<button class="linkish" data-fm-fly="${lat.toFixed(3)},${lng.toFixed(3)}">${esc(label)}</button>`;
  return `<p class="fm-lede">${day ? `<b>${esc(new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }))}</b>: NASA’s satellite picture of the day under that day’s ${fmt(counts[day] ?? 0)} fire hot spots.` : 'The live picture: the last 24 hours of hot spots on today’s map.'}</p>
    <div class="fm-days" role="group" aria-label="Pick a day">${bars}</div>
    <p class="row"><button class="btn ghost" data-fm-day="live"${day ? '' : ' disabled'}>Back to live</button></p>
    <p class="small muted">Each hot spot is a 375 m patch the VIIRS instrument saw burning hotter than its surroundings as its satellite passed (about twice a day and twice a night). Clouds and thick smoke hide fires from it, and the picture under them is the same instrument’s true-colour view, where smoke shows as grey-brown plumes.</p>
    ${top.length ? `<h4>The biggest fires ${day ? 'that day' : 'now'}</h4><table class="sys-table"><thead><tr><th>Fire near</th><th>Hot spots</th><th>Heat</th></tr></thead><tbody>${top.map((f) => `<tr><td>${fly(f.lat, f.lng, `${f.lat.toFixed(2)}°, ${f.lng.toFixed(2)}°`)}</td><td>${fmt(f.n)}</td><td>${fmt(f.frp)} MW</td></tr>`).join('')}</tbody></table>` : ''}
    <h4>Wildfires NASA is following by name</h4>
    ${named.length ? `<ul class="fm-named">${named.slice(0, 25).map((n) => `<li>${fly(n.lat, n.lng, n.title)}<small>${n.since ? `since ${esc(new Date(n.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }))}` : ''}${n.acres ? ` · ${fmt(n.acres)} acres (${fmt(n.acres * 0.0040469, 1)} km²)` : ''}${n.sources.length ? ` · ${n.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.id)}</a>`).join(', ')}` : ''}</small></li>`).join('')}</ul>` : '<p class="muted small">None open right now, or the Natural Event Tracker did not answer.</p>'}
    <p class="small muted">${esc(src)} · NASA GIBS satellite picture · NASA EONET named events. We acknowledge the use of data and imagery from NASA’s Fire Information for Resource Management System (FIRMS) and Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS).</p>`;
}

/** The panel, wired to the globe through window.gia. */
export function installFireMap({ show, isOpen }) {
  const KEY = 'tool:firemap'; const T = 'NASA fire map';
  const st = { day: null, all: null, src: '', named: [], stats: { opened: 0, days: 0 } };
  async function data() {
    const gi = window.gia; const { getSnapshot, getFeed } = await import('./feeds.js'); const hz = await import('./hazards.js');
    let live = gi?.state?.data?.fires?.rows; let src = '';
    if (!live || hz.fireDay.rows) { try { const l = await hz.loadFireRows(); live = l.rows; src = l.src; } catch { live = live ?? []; } }
    let spread = null; try { spread = await getSnapshot('firms', 'fires-spread.json', { ttl: 30 * 60_000 }); src = spread.src ?? src; } catch { /* the live day alone */ }
    st.all = allRows(spread, live); st.src = src || 'NASA FIRMS';
    try { const j = await getFeed('eonet', EONET_URL); st.named = namedFires(j.events); } catch { st.named = []; }
  }
  function paint() {
    const days = lastDays(); const by = byDay(st.all ?? []); const counts = Object.fromEntries(Object.entries(by).map(([d, r]) => [d, r.length]));
    const rows = st.day ? by[st.day] ?? [] : (st.all ?? []).filter((r) => Date.now() - tMs(r) < DAY);
    let top = []; try { top = biggest(rows); } catch { top = []; }
    show(T, fireMapHtml({ days, counts, day: st.day, top, named: st.named, src: st.src }), KEY);
  }
  async function pick(day) {
    const gi = window.gia; const hz = await import('./hazards.js');
    st.day = day && day !== 'live' ? day : null; st.stats.days++;
    if (st.day) {
      hz.fireDay.day = st.day; hz.fireDay.rows = byDay(st.all ?? [])[st.day] ?? []; hz.fireDay.src = `NASA FIRMS · ${st.day}`;
      gi.state.gibsDate = st.day; const inp = document.querySelector('#gibs-date-input'); if (inp) inp.value = st.day;
      gi.setBase('gibs');
    } else { hz.fireDay.day = null; hz.fireDay.rows = null; gi.state.gibsDate = null; }
    if (gi.state.on.has('fires')) gi.refreshLayer('fires'); else gi.toggleLayer('fires', true);
    paint();
  }
  async function open() {
    st.stats.opened++; show(T, '<p class="muted">Gathering a week of NASA fire detections…</p>', KEY);
    await data(); if (!isOpen(KEY)) return;
    const gi = window.gia; if (gi && !gi.state.on.has('fires')) gi.toggleLayer('fires', true); if (gi && !gi.state.on.has('events')) gi.toggleLayer('events', true);
    paint();
  }
  document.addEventListener('click', (e) => {
    const d = e.target.closest?.('[data-fm-day]'); if (d) { pick(d.dataset.fmDay); return; }
    const f = e.target.closest?.('[data-fm-fly]'); if (f) { const [lat, lng] = f.dataset.fmFly.split(',').map(Number); window.gia?.globe?.pointOfView({ lat, lng, altitude: 0.35 }, 1200); }
  });
  return { open, pick, state: st };
}
