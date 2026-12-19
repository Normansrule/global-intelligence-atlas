// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.70: Flight watch, after Osiris's (simplifaisoul, 2026; the idea only, this code is the
// atlas's own). Pin up to eight flights from their cards ("Watch") and follow them side by side in a small dock on
// the globe: height, speed and heading as they come in, a line of each one's height over the last hour, and a note
// when one squawks an emergency, lands, takes off, or drops out of the feed. Click a row to go to it. The list is
// kept in this browser. Track (F, v2.42) still locks the camera on one; this keeps an eye on several.
// Pure helpers first (step, spark), then the dock.
export const MAX = 8; export const LOST_MS = 5 * 60_000; export const KEEP_MS = 60 * 60_000;
const KEY = 'gia-flightwatch';
const EMERGENCY = { 7500: 'unlawful interference', 7600: 'radio failure', 7700: 'general emergency' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * One watched flight after a look at the feed. `w` = { id, call, … , last, hist: [[t, altFt]], lost, events }; `a` =
 * the aircraft now (or undefined if it is not in the feed). Returns { w: the new state, news: [{ kind, text }] }.
 */
export function step(w, a, now) {
  const n = { ...w, hist: [...(w.hist ?? [])] }; const news = []; const who = w.call || w.id;
  if (a) {
    const was = w.last;
    n.last = { lat: a.lat, lng: a.lng, altFt: a.altFt ?? 0, kt: a.kt ?? null, trk: a.trk ?? 0, ground: !!a.ground, squawk: a.squawk ? String(a.squawk) : '', t: now };
    if (a.call) n.call = String(a.call).trim(); if (a.type) n.type = a.type;
    if (w.lost) { news.push({ kind: 'back', text: `${who} is back in the feed` }); n.lost = false; }
    if (EMERGENCY[n.last.squawk] && n.last.squawk !== was?.squawk) news.push({ kind: 'squawk', text: `${who} squawks ${n.last.squawk}: ${EMERGENCY[n.last.squawk]}` });
    if (was && !was.ground && n.last.ground) news.push({ kind: 'landed', text: `${who} has landed` });
    if (was && was.ground && !n.last.ground) news.push({ kind: 'airborne', text: `${who} has taken off` });
    if (!n.hist.length || now - n.hist.at(-1)[0] >= 30_000) n.hist.push([now, n.last.ground ? 0 : Math.round(n.last.altFt)]);
  } else if (w.last && !w.lost && now - w.last.t > LOST_MS) { n.lost = true; news.push({ kind: 'lost', text: `${who} has not been seen for 5 minutes (out of range, or landed where no receiver hears it)` }); }
  n.hist = n.hist.filter(([t]) => now - t <= KEEP_MS);
  return { w: n, news };
}
/** A tiny line of height over time, as an SVG path in a w × h box (0 ft at the bottom, 45,000 ft at the top). */
export function spark(hist, w = 72, h = 18, now = Date.now()) {
  if (!hist?.length) return '';
  const x = (t) => w - Math.max(0, Math.min(1, (now - t) / KEEP_MS)) * w; const y = (ft) => h - Math.max(0, Math.min(1, ft / 45_000)) * (h - 2) - 1;
  return hist.map(([t, ft], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(ft).toFixed(1)}`).join(' ');
}
const arrow = (deg) => `<i class="fw-hdg" style="transform:rotate(${Math.round(deg) || 0}deg)" aria-hidden="true">↑</i>`;

export function installFlightWatch(api) {
  let list = []; try { list = (JSON.parse(localStorage.getItem(KEY) || '[]') ?? []).slice(0, MAX).map((x) => ({ id: String(x.id), call: String(x.call ?? ''), type: x.type ?? '', hist: [], last: null })); } catch { /* nothing kept */ }
  let log = []; let timer = null; let folded = false;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(list.map(({ id, call, type }) => ({ id, call, type })))); } catch { /* private mode */ } };
  const dock = document.createElement('section'); dock.className = 'fw-dock'; dock.id = 'fw-dock'; dock.setAttribute('aria-label', 'Flight watch');
  (document.getElementById('stage') ?? document.body).appendChild(dock);
  function render() {
    dock.hidden = !list.length; if (!list.length) return;
    const now = Date.now();
    dock.innerHTML = `<header><b>Flight watch</b><small>${list.length} of ${MAX}</small><button class="fw-fold" data-fw-fold aria-expanded="${!folded}" title="${folded ? 'Show' : 'Fold'}">${folded ? '▴' : '▾'}</button></header>
      ${folded ? '' : `<ul>${list.map((w) => { const l = w.last; const em = EMERGENCY[l?.squawk];
        return `<li class="${w.lost ? 'lost' : ''}${em ? ' em' : ''}"><button class="fw-row" data-fw-go="${esc(w.id)}" title="Go to ${esc(w.call || w.id)}"><b>${esc(w.call || w.id)}</b><small>${esc(w.type || '')}</small>
          <span class="fw-num">${!l ? 'waiting…' : w.lost ? 'not seen' : l.ground ? 'on the ground' : `${Math.round(l.altFt / 100) * 100 >= 18000 ? `FL${Math.round(l.altFt / 100)}` : `${Math.round(l.altFt).toLocaleString()} ft`} · ${l.kt != null ? `${Math.round(l.kt)} kt` : '—'} ${arrow(l.trk)}`}</span>
          ${w.hist.length > 1 ? `<svg class="fw-spark" viewBox="0 0 72 18" width="72" height="18" aria-hidden="true"><path d="${spark(w.hist, 72, 18, now)}"/></svg>` : ''}${em ? `<em>${esc(l.squawk)}</em>` : ''}</button><button class="fw-x" data-fw-del="${esc(w.id)}" aria-label="Stop watching ${esc(w.call || w.id)}">×</button></li>`; }).join('')}</ul>
      ${log.length ? `<p class="fw-log">${esc(log[0].text)} <small>${new Date(log[0].t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></p>` : ''}`}`;
  }
  function look() {
    const ac = api.state.data.aircraft?.ac; if (!ac) return render();
    const by = new Map(ac.map((a) => [String(a.id), a])); const now = Date.now();
    list = list.map((w) => { const r = step(w, by.get(w.id), now); for (const n of r.news) { log.unshift({ ...n, t: now }); api.toast(n.text); } return r.w; });
    log = log.slice(0, 10); render();
  }
  function start() {
    clearInterval(timer); if (!list.length) { render(); return; }
    if (!api.state.on.has('aircraft')) api.toggleLayer('aircraft', true); // the watch reads the live flights layer
    timer = setInterval(look, 10_000); look();
  }
  function add(a) {
    if (!a) return false; const id = String(a.id);
    if (list.some((w) => w.id === id)) { api.toast(`${a.call || id} is already in Flight watch.`); return false; }
    if (list.length >= MAX) { api.toast(`Flight watch holds ${MAX} flights; take one off first.`); return false; }
    list.push({ id, call: String(a.call ?? '').trim(), type: a.type ?? '', hist: [], last: null }); keep(); start();
    api.toast(`Watching ${a.call || id}. It is in the dock at the bottom left of the globe.`); return true;
  }
  function remove(id) { list = list.filter((w) => w.id !== id); keep(); start(); }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-fw-add],[data-fw-go],[data-fw-del],[data-fw-fold]'); if (!t) return;
    if (t.dataset.fwAdd != null) { const id = t.dataset.fwAdd; add(api.state.data.aircraft?.ac?.find((a) => String(a.id) === id)); }
    if (t.dataset.fwDel) remove(t.dataset.fwDel);
    if (t.dataset.fwFold != null) { folded = !folded; render(); }
    if (t.dataset.fwGo) {
      const w = list.find((x) => x.id === t.dataset.fwGo); const a = api.state.data.aircraft?.ac?.find((x) => String(x.id) === w?.id);
      if (a) { api.select({ layer: 'aircraft', d: a }); api.fly(a.lat, a.lng, Math.min(api.state.pov.altitude, 0.4)); } else if (w?.last) api.fly(w.last.lat, w.last.lng, 0.6); else api.toast('Not in the feed yet.');
    }
  });
  start();
  return { add, remove, look, get list() { return list.map((w) => ({ ...w })); }, get log() { return [...log]; } };
}
