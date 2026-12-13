// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.55: flight status on the plane card. When it left and when it gets in, against the
// schedule; how late or early; terminal, gate and baggage belt; a timeline from gate to gate; where this aircraft
// goes next and whether it will be late for it; a connection check; and the flight number's on-time record.
// Sources, best first: AeroDataBox (schedules, gates, history; the viewer's own free key, kept in this browser only),
// OpenSky Network's flight list (this airframe's earlier legs), and the plane's own live position and speed, from
// which the take-off and landing times are worked out. Anything worked out is labelled "estimated" on the card.
// The arithmetic is in flightstatusmath.js; the allowances it uses are in docs/ASSUMPTIONS.md (v2.55).
import * as M from './flightstatusmath.js';
import { getFeed } from './feeds.js';
import { haversineKm } from './astro.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-flightstatus]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/flightstatus.css', import.meta.url).href; l.dataset.flightstatus = '1'; document.head.appendChild(l); }

const KEY = 'gia-aerodatabox';
const HOST = 'aerodatabox.p.rapidapi.com';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get: () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }, set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private window */ } } };
const memo = new Map(); // url → promise, for the life of the page (AeroDataBox's free plan counts every call)
let calls = 0;

/** One AeroDataBox call with the viewer's key; null on any failure (no key, quota, unknown flight). */
async function adb(path) {
  const key = store.get(); if (!key) return null;
  const url = `https://${HOST}${path}`;
  if (!memo.has(url)) {
    memo.set(url, (async () => {
      calls++;
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15_000);
      try {
        const r = await fetch(url, { headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': HOST }, signal: ctl.signal });
        if (r.status === 204) return [];
        if (!r.ok) { const e = new Error(`AeroDataBox ${r.status}`); e.http = r.status; throw e; }
        const j = await r.json(); return Array.isArray(j) ? j : j ? [j] : [];
      } finally { clearTimeout(tm); }
    })().catch((e) => { memo.delete(url); lastError = e.http === 401 || e.http === 403 ? 'The key was refused. Check it on RapidAPI.' : e.http === 429 ? 'The free plan’s limit is used up for now.' : 'AeroDataBox did not answer.'; return null; }));
  }
  return memo.get(url);
}
let lastError = '';
let current = null;
/** The open card's numbers (for tests and the console). */
export const lastStatus = () => current?.stats() ?? null;
const today = (t) => new Date(t).toISOString().slice(0, 10);

/** The schedule records for this plane: its flight now, the aircraft's day (for the next flight) and earlier legs. */
async function loadSchedule(a, flight, now) {
  const out = { cur: null, day: [], prev: [], src: null };
  if (store.get()) {
    const byCall = a.call ? await adb(`/flights/callsign/${encodeURIComponent(a.call)}?withAircraftImage=false&withLocation=false`) : null;
    let list = (byCall ?? []).map(M.fromAeroDataBox);
    if (!list.length && flight) list = ((await adb(`/flights/number/${encodeURIComponent(flight.replace(' ', ''))}?withAircraftImage=false&withLocation=false`)) ?? []).map(M.fromAeroDataBox);
    out.cur = M.pickCurrent(list, now, a.id);
    const day = await adb(`/flights/icao24/${encodeURIComponent(a.id)}/${today(now)}?withAircraftImage=false&withLocation=false`);
    out.day = (day ?? []).map(M.fromAeroDataBox);
    if (!out.cur && out.day.length) out.cur = M.pickCurrent(out.day, now, a.id);
    if (out.cur) out.src = 'aerodatabox';
  }
  // OpenSky's flight list (processed overnight, so yesterday and before): this airframe's recent legs.
  try {
    const end = Math.floor(now / 1000); const j = await getFeed('opensky', `https://opensky-network.org/api/flights/aircraft?icao24=${a.id}&begin=${end - 2 * 86400}&end=${end}`, { ttl: 3_600_000, timeout: 8000 });
    out.prev = (Array.isArray(j) ? j : []).map(M.fromOpenSky).filter((f) => f?.takeoff).sort((x, y) => y.takeoff - x.takeoff).slice(0, 4);
  } catch { /* the website can't always reach OpenSky directly */ }
  return out;
}

const wakeLetter = (w) => (!w ? 'M' : /super/.test(w) ? 'J' : /^heavy/.test(w) ? 'H' : /^light$/.test(w) ? 'L' : 'M');
/** HH:MM in an airport's time zone when known, otherwise the viewer's. */
function hm(t, tz) {
  if (t == null) return '—';
  try { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) }); } catch { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
}
const tzNote = (tz) => (tz ? 'local time' : 'your time');
/** The UTC moment for HH:MM on the day nearest `near`, in a time zone (or the viewer's). */
export function atLocal(hhmm, near, tz) {
  const [h, m] = hhmm.split(':').map(Number); if (!Number.isFinite(h)) return null;
  const off = (t) => { if (!tz) return -new Date(t).getTimezoneOffset(); try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value])); return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60000) * 60000) / 60000; } catch { return 0; } };
  const o = off(near); const d = new Date(near + o * 60000); // the local calendar day around `near`
  let best = null;
  for (const k of [-1, 0, 1]) { const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k, h, m) - o * 60000; if (best == null || Math.abs(t - near - 3 * 3600_000) < Math.abs(best - near - 3 * 3600_000)) best = t; }
  return best; // the occurrence closest to three hours after landing: connections are usually later the same day
}

/**
 * Mounts flight status into `el` for plane `a`. getRoute() returns the route flights.js found (adsbdb's shape:
 * origin/destination with latitude/longitude). Returns { update(a) } for the card's live refresh.
 */
export function mountFlightStatus(el, a, { getRoute, flight, wake, now = () => Date.now() } = {}) {
  let plane = a; let sched = { cur: null, day: [], prev: [], src: null }; let alive = true;
  const W = wakeLetter(wake);
  el.innerHTML = `<section class="fs" aria-label="Flight status">
    <div class="fs-top"><span class="fs-pill" data-tone="none" aria-live="polite">Working out times…</span><small class="fs-src"></small></div>
    <div class="fs-ends"></div>
    <ol class="fs-line" aria-label="Progress, gate to gate"></ol>
    <p class="fs-note"></p>
    <details class="fs-more" data-fs="next"><summary>Where this plane goes next</summary><div class="fs-body"></div></details>
    <details class="fs-more" data-fs="conn"><summary>Making a connection?</summary><div class="fs-body">
      <div class="fs-form"><label>Next flight leaves at <input type="time" data-fs-in="time" /></label>
      <label>Changing <select data-fs-in="kind"><option value="same">within the terminal (45 min)</option><option value="terminal">terminal (75 min)</option><option value="intl">to or from an international flight (90 min)</option></select></label></div>
      <p class="fs-conn" aria-live="polite"><small class="muted">Type the departure time of your next flight, in the arrival airport’s time.</small></p></div></details>
    <details class="fs-more" data-fs="hist"><summary>On-time record</summary><div class="fs-body"><p class="muted">Opens with schedule data.</p></div></details>
    <details class="fs-more" data-fs="data"><summary>Schedule data</summary><div class="fs-body">
      <p>Times from the plane itself are always shown, worked out from where it is and how fast it is going. For the timetable, gates, the aircraft’s next flight and the on-time record, add a free <a href="https://rapidapi.com/aedbx-aedbx/api/aerodatabox" target="_blank" rel="noopener">AeroDataBox</a> key (RapidAPI, Basic plan). It stays in this browser and is sent only to AeroDataBox.</p>
      <div class="fs-form"><label>AeroDataBox key <input type="password" autocomplete="off" spellcheck="false" data-fs-in="key" /></label><button class="btn ghost" data-fs-act="save">Save</button><button class="btn ghost" data-fs-act="forget">Forget</button></div>
      <p class="fs-keynote muted" aria-live="polite"></p></div></details>
  </section>`;
  const $ = (s) => el.querySelector(s);
  $('[data-fs-in="key"]').value = store.get() ? '••••••••' : '';
  $('[data-fs-in="key"]').addEventListener('focus', (e) => { if (e.target.value === '••••••••') e.target.value = ''; });

  const live = () => {
    const r = getRoute?.(); let doneKm = null; let togoKm = null;
    if (r?.origin && r?.destination) { doneKm = haversineKm(r.origin.latitude, r.origin.longitude, plane.lat, plane.lng); togoKm = haversineKm(plane.lat, plane.lng, r.destination.latitude, r.destination.longitude); }
    return { doneKm, togoKm, kt: plane.kt, vs: plane.vs, ground: !!plane.ground, wake: W };
  };
  let lastT = null;
  function render() {
    if (!alive || !el.isConnected) { alive = false; return; }
    const L = live(); const c = sched.cur; const T = M.flightTimes(L, c, now()); lastT = T;
    const r = getRoute?.(); const tzD = c?.from?.tz ?? null; const tzA = c?.to?.tz ?? null;
    const d = T.arrDelay ?? T.depDelay; const w = M.delayWords(d);
    const pill = $('.fs-pill');
    if (c?.cancelled) { pill.textContent = 'Cancelled'; pill.dataset.tone = 'bad'; }
    else if (c?.diverted) { pill.textContent = 'Diverted'; pill.dataset.tone = 'bad'; }
    else if (d != null) { pill.textContent = `${w.text}${T.arr.src === 'est' ? ' · estimated' : ''}`; pill.dataset.tone = w.tone; }
    else if (T.arr.best != null) { pill.textContent = `Lands about ${hm(T.on.best, tzA)} · estimated`; pill.dataset.tone = 'none'; }
    else { pill.textContent = L.ground ? 'On the ground' : 'No route to time'; pill.dataset.tone = 'none'; }
    $('.fs-src').textContent = c ? `Schedule: AeroDataBox${c.status && c.status !== 'Unknown' ? ` · ${c.status.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()}` : ''}` : r?.origin ? 'No timetable: times from live position and speed' : '';
    const code = (ap, s) => s?.iata ?? s?.icao ?? ap?.iata_code ?? ap?.icao_code ?? '';
    const end = (side, x, tz, words, chips) => {
      const tag = x.src === 'est' ? '<small class="fs-est">est.</small>' : x.src === 'live' ? '<small class="fs-live">reported</small>' : '';
      const was = x.sched != null && x.best != null && Math.abs(x.best - x.sched) > 5 * M.MIN ? `<s title="Scheduled">${hm(x.sched, tz)}</s>` : x.sched != null && x.best == null ? `<span class="muted">sched. ${hm(x.sched, tz)}</span>` : '';
      return `<div class="fs-end${side === 'arr' ? ' right' : ''}"><span class="fs-lbl">${words}</span><b class="fs-time" data-fs-t="${side}">${hm(x.best ?? x.sched, tz)}</b>${was}${tag}<small class="muted">${tzNote(tz)}</small>${chips ? `<span class="fs-chips">${chips}</span>` : ''}</div>`;
    };
    const chip = (k, v) => (v ? `<span class="fs-chip"><i>${k}</i>${esc(v)}</span>` : '');
    const left = L.ground && T.phase <= 1 ? (T.phase === 1 ? 'Leaving the gate' : 'Departs') : 'Left the gate';
    const right = T.phase === 5 ? 'Landed · at the gate about' : 'At the gate';
    $('.fs-ends').innerHTML = (r?.origin || c) ? end('dep', T.dep, tzD, `${left} ${esc(code(r?.origin, c?.from))}`, chip('Terminal', c?.depTerminal) + chip('Gate', c?.depGate) + chip('Check-in', c?.checkIn)) + end('arr', T.arr, tzA, `${right} ${esc(code(r?.destination, c?.to))}`, chip('Terminal', c?.arrTerminal) + chip('Gate', c?.arrGate) + chip('Bags', c?.belt)) : '';
    const steps = [['Gate', T.dep, tzD], ['Taxi', null], ['Take-off', T.off, tzD], ['Cruise', null], ['Landing', T.on, tzA], ['Gate', T.arr, tzA]];
    const at = [0, 1, 2, 3, 4, 5][T.phase] ?? 3; // which step is happening now
    $('.fs-line').innerHTML = steps.map(([k, x, tz], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}><span>${k}</span><time>${x?.best != null ? `${hm(x.best, tz)}${x.src === 'est' ? '*' : ''}` : ''}</time></li>`).join('');
    const notes = [];
    if (T.arr.src === 'est') notes.push('* Estimated from the plane’s live position and ground speed, with typical times for the approach and taxiing.');
    if (T.srcArr != null && T.arr.src === 'est' && Math.abs(T.srcArr - T.arr.best) > 10 * M.MIN) notes.push(`The airline or airport says ${hm(T.srcArr, tzA)}.`);
    if (T.typicalDiff != null && !c) notes.push(`About ${Math.abs(T.typicalDiff)} min ${T.typicalDiff >= 0 ? 'longer' : 'shorter'} than a typical flight this long.`);
    $('.fs-note').textContent = notes.join(' ');
    renderNext(T, tzA); renderConn();
  }
  function renderNext(T, tzA) {
    const box = $('[data-fs="next"] .fs-body'); const c = sched.cur;
    const ready = M.nextReady(T.arr.best, W); const parts = [];
    const nx = M.pickNext(sched.day, c);
    if (nx) {
      const k = M.knockOn(T.arr.best, W, nx.depSched);
      parts.push(`<p><b>${esc(nx.number ?? 'Next flight')}</b> to ${esc(nx.to?.city ?? nx.to?.name ?? nx.to?.iata ?? '?')}, scheduled ${hm(nx.depSched, nx.from?.tz)}${nx.depGate ? ` from gate ${esc(nx.depGate)}` : ''}.</p>`);
      if (k) parts.push(`<p class="fs-verdict" data-tone="${k.late > 15 ? 'bad' : k.late > 0 ? 'warn' : 'ok'}">${k.late > 0 ? `This aircraft can’t be ready until about ${hm(k.ready, nx.from?.tz)}, so that flight is likely to leave about ${k.late} min late.` : `It should be ready with ${k.slack} min to spare.`}</p>`);
    } else if (ready != null) {
      parts.push(`<p>If it flies on from here, the earliest it could leave again is about <b>${hm(ready, tzA)}</b> (${tzNote(tzA)}, estimated): at the gate plus a ${M.TURN[W]}-minute turnaround, typical for its size.</p>`);
      if (!store.get()) parts.push('<p class="muted">Add schedule data to see its actual next flight.</p>');
    }
    if (sched.prev.length) parts.push(`<h5>Its earlier flights</h5><ul class="fs-prev">${sched.prev.map((f) => `<li>${esc(f.callsign ?? '—')} · ${esc(f.fromIcao ?? '?')} → ${esc(f.toIcao ?? '?')} · took off ${new Date(f.takeoff).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</li>`).join('')}</ul><small class="muted">From OpenSky Network (airports as OpenSky estimates them; your time).</small>`);
    box.innerHTML = parts.join('') || '<p class="muted">Nothing to go on yet: the route of this flight isn’t known.</p>';
  }
  function renderConn() {
    const v = $('[data-fs-in="time"]').value; const out = $('.fs-conn'); if (!v || !lastT) return;
    const tz = sched.cur?.to?.tz ?? null; const nextDep = atLocal(v, lastT.arr.best ?? now(), tz);
    const k = $('[data-fs-in="kind"]').value; const res = M.connection(lastT.arr.best, nextDep, k);
    if (!res) { out.innerHTML = '<small class="muted">The arrival time isn’t known yet.</small>'; return; }
    const tone = { ok: 'ok', tight: 'warn', risk: 'bad', missed: 'bad' }[res.level];
    out.innerHTML = `<span class="fs-verdict" data-tone="${tone}" data-fs-conn="${res.level}"><b>${res.text}</b> · ${res.gap >= 0 ? `${res.gap} min from the gate to departure, ${res.spare >= 0 ? `${res.spare} min more than` : `${-res.spare} min short of`} the ${res.mct}-minute minimum` : `${-res.gap} min after it is due to leave`}.</span>${lastT.arr.src === 'est' ? ' <small class="muted">Based on the estimated arrival.</small>' : ''}`;
  }
  async function renderHist() {
    const box = $('[data-fs="hist"] .fs-body');
    if (!store.get()) { box.innerHTML = '<p class="muted">The on-time record needs schedule data (below).</p>'; return; }
    const num = (sched.cur?.number ?? flight ?? '').replace(/\s+/g, '');
    if (!num) { box.innerHTML = '<p class="muted">No flight number to look up.</p>'; return; }
    box.innerHTML = '<p class="muted">Looking up the last seven days…</p>';
    const [from, to] = M.historyRange(now());
    const past = ((await adb(`/flights/number/${encodeURIComponent(num)}/${from}/${to}?withAircraftImage=false&withLocation=false`)) ?? []).map(M.fromAeroDataBox);
    const rec = M.onTimeRecord(past);
    if (!rec) { box.innerHTML = `<p class="muted">${esc(lastError || 'No finished flights of this number in the last seven days.')}</p>`; return; }
    const bars = past.filter((f) => f.cancelled || (f.arrSched != null && f.arrActual != null)).map((f) => {
      const d = f.cancelled ? null : M.delayMin(f.arrActual, f.arrSched); const tone = f.cancelled ? 'bad' : d > 45 ? 'bad' : d > M.ON_TIME_MIN ? 'warn' : 'ok';
      const h = f.cancelled ? 100 : M.clampPct(Math.abs(d) / 1.2 + 8);
      return `<li data-tone="${tone}" title="${new Date(f.arrSched ?? f.depSched).toLocaleDateString()} · ${f.cancelled ? 'cancelled' : M.delayWords(d).text}"><i style="height:${h}%"></i></li>`;
    }).join('');
    box.innerHTML = `<p class="fs-rec"><b data-fs-ontime="${rec.onTimePct}">${rec.onTimePct}%</b> on time (within ${M.ON_TIME_MIN} min) over the last ${rec.n} flight${rec.n === 1 ? '' : 's'}${rec.cancelled ? `, ${rec.cancelled} cancelled` : ''}. Average delay ${rec.avgDelay} min, worst ${rec.worst > 0 ? `${rec.worst} min late` : 'on time'}.</p><ul class="fs-bars" aria-hidden="true">${bars}</ul><small class="muted">Arrival against schedule, oldest first. From AeroDataBox.</small>`;
  }
  async function refetch() {
    sched = await loadSchedule(plane, flight, now()); if (!alive) return;
    $('.fs-keynote').textContent = store.get() ? (sched.cur ? `Schedule found (${calls} call${calls === 1 ? '' : 's'} to AeroDataBox on this page).` : lastError || 'AeroDataBox has no schedule for this flight.') : '';
    render(); if ($('[data-fs="hist"]').open) renderHist();
  }
  el.addEventListener('input', (e) => { if (e.target.matches('[data-fs-in="time"], [data-fs-in="kind"]')) renderConn(); });
  el.addEventListener('change', (e) => { if (e.target.matches('[data-fs-in="kind"]')) renderConn(); });
  el.addEventListener('toggle', (e) => { if (e.target.matches('[data-fs="hist"]') && e.target.open) renderHist(); }, true);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fs-act]'); if (!b) return;
    const inp = $('[data-fs-in="key"]');
    if (b.dataset.fsAct === 'save') { const v = inp.value.trim(); if (v && v !== '••••••••') { store.set(v); memo.clear(); inp.value = '••••••••'; $('.fs-keynote').textContent = 'Saved in this browser. Looking up the schedule…'; refetch(); } }
    if (b.dataset.fsAct === 'forget') { store.set(''); memo.clear(); inp.value = ''; sched = { ...sched, cur: null, day: [] }; $('.fs-keynote').textContent = 'Forgotten.'; render(); }
  });
  render(); const ready = refetch();
  current = { update(next) { if (next) plane = next; render(); }, stats: () => ({ sched, times: lastT, calls, tzArr: sched.cur?.to?.tz ?? null }), ready, dispose() { alive = false; } };
  return current;
}
