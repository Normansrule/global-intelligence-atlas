// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.56: the outbreak simulator. A HYPOTHETICAL, EDUCATIONAL view from a public-health
// response desk: choose a fictional pathogen (how contagious, how long before it shows, how long people stay
// infectious, how deadly, how it spreads), choose the city where it starts, and watch it travel on the world's real
// scheduled flights and between neighbouring cities, day by day, as a heat map on the globe with the busiest
// routes for infected travellers lit up. Then try the response: testing and isolation, travel limits, masks (or
// bed nets), a vaccine, and how soon to act, and compare the result with doing nothing.
// The model is in outbreakmath.js (metapopulation SEIR, after GLEAM and others) and runs in a worker
// (outbreakworker.js). Loaded on demand (Tools, Simulate; What's new), so it costs nothing at start-up.
import { THREE } from '../vendor/vendor.min.mjs';
import * as M from './outbreakmath.js';
import { getLocal, getFeed } from './feeds.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-outbreak]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/outbreak.css', import.meta.url).href; l.dataset.outbreak = '1'; document.head.appendChild(l); }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HUBS = ['Hong Kong', 'London', 'New York', 'São Paulo', 'Lagos', 'Delhi', 'Dubai', 'Sydney', 'Mexico City', 'Jakarta', 'Nairobi', 'Paris'];
const DELAYS = [[0, 'At once'], [14, '2 weeks'], [30, '1 month'], [60, '2 months']];
const SPEEDS = [[4, 'Slow'], [10, 'Normal'], [24, 'Fast']];

export const st = {
  profile: 'heron', p: { ...M.PROFILES[1] }, start: -1, seed: 7, levers: { ...M.DEFAULT_LEVERS },
  res: null, base: null, day: 0, playing: false, speed: 10, phase: 'idle', scene: null, runs: 0, busy: false,
};
let X = null; let netRaw = null; let net = null; let worker = null; let observer = null; let raf = 0; let lastT = 0; let reqId = 0; const waiting = new Map();

// ------------------------------------------------------------------ data and the worker
async function load() {
  netRaw ??= getLocal('data/outbreak-net.json');
  // Country populations (REST Countries, the same call the country cards make) add everyone outside the big cities.
  // Without them, for example offline, the model covers the cities only, and says so.
  const pop = await Promise.race([getFeed('restcountries', 'https://restcountries.com/v3.1/all?fields=cca2,population,area', { ttl: 24 * 3600_000 }).catch(() => null), new Promise((r) => setTimeout(() => r(null), 5000))]);
  const raw = await netRaw; const countryPop = Array.isArray(pop) ? Object.fromEntries(pop.filter((c) => c.cca2 && c.population).map((c) => [c.cca2, c.population])) : null;
  net = M.prepare(raw, countryPop); net.withRest = !!countryPop;
  try {
    worker = new Worker(new URL('./outbreakworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); } };
    worker.onerror = () => { worker = null; };
    worker.postMessage({ net: raw, countryPop });
  } catch { worker = null; }
  return net;
}
function run(params) {
  const id = ++reqId;
  if (worker) return new Promise((resolve) => { waiting.set(id, resolve); worker.postMessage({ id, params, compare: true }); setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); worker = null; resolve(local(params)); } }, 30000); });
  return Promise.resolve(local(params));
}
function local(params) { const res = M.simulate(net, params); const base = M.simulate(net, { ...params, levers: {} }, { light: true }); return { res, base }; }

// ------------------------------------------------------------------ the panel
export async function openOutbreak(x) {
  X = x; render(); setTap(true);
  if (!net) { await load(); if (st.start < 0) st.start = M.nearestNode(net, 22.3, 114.17).i; render(); }
  if (!observer) {
    observer = new MutationObserver(() => { if (X.state.groundTap === tap && !X.shell.isOpen('tool:outbreak')) { setTap(false); pause(); } });
    const title = document.getElementById('drawer-title'); if (title) observer.observe(title, { childList: true, characterData: true, subtree: true });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
}
function setTap(on) { X.state.groundTap = on ? tap : null; const el = document.querySelector('#globe'); if (el) el.style.cursor = on ? 'crosshair' : ''; }
function tap(lat, lng) { if (!net) return; st.start = M.nearestNode(net, lat, lng).i; afterChange(true); }

const slider = (k, label, min, max, step, val, out) => `<label class="ob-row">${label} <input type="range" min="${min}" max="${max}" step="${step}" value="${val}" data-ob="${k}" aria-valuetext="${esc(out)}"><output data-ob-out="${k}">${esc(out)}</output></label>`;
const ifrToSlider = (v) => Math.round(((Math.log10(v) + 2) / Math.log10(5000)) * 1000); // 0.01 % to 50 %
const sliderToIfr = (s) => +(10 ** ((s / 1000) * Math.log10(5000) - 2)).toPrecision(2);
const outText = (k) => { const p = st.p; const L = st.levers; return { r0: `${p.r0.toFixed(1)}`, inc: `${p.inc} days`, inf: `${p.inf} days`, ifr: M.fmtPct(p.ifr), test: `${Math.round(L.test * 100)} %`, travel: `${Math.round(L.travel * 100)} %`, masks: `${Math.round(L.masks * 100)} %`, vaccineDays: `${L.vaccineDays} days`, vaccineRate: `${L.vaccineRate} % a week`, day: M.dayWords(st.day) }[k] ?? ''; };

function render() {
  if (!X) return; const p = st.p; const L = st.levers; const route = M.ROUTES[p.route];
  const startName = net && st.start >= 0 ? placeName(st.start) : 'Loading the world’s flights…';
  const prof = M.PROFILES.find((x) => x.id === st.profile);
  X.shell.show('tools', 'Outbreak simulator', `
    <p class="ob-edu" role="note"><b>Hypothetical and educational.</b> A fictional germ spreading on real travel data. Not a forecast of any real outbreak.</p>
    <h4 class="ob-h">1 · The pathogen</h4>
    <div class="ob-form">
      <label class="ob-row">Profile <select data-ob="profile">${M.PROFILES.map((x) => `<option value="${x.id}" ${x.id === st.profile ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="custom" ${st.profile === 'custom' ? 'selected' : ''}>Custom</option></select></label>
      <div class="ob-row ob-segrow"><span>Spreads</span><div class="seg" role="radiogroup" aria-label="How it spreads">${Object.entries(M.ROUTES).map(([k, r]) => `<button type="button" role="radio" aria-checked="${p.route === k}" data-ob-route="${k}">${r.label}</button>`).join('')}</div></div>
      ${slider('r0', 'Contagious (R₀)', 1.1, 10, 0.1, p.r0, outText('r0'))}
      ${slider('inc', 'Hidden for', 1, 21, 1, p.inc, outText('inc'))}
      ${slider('inf', 'Infectious for', 2, 21, 1, p.inf, outText('inf'))}
      ${slider('ifr', 'Fatality', 0, 1000, 1, ifrToSlider(p.ifr), outText('ifr'))}
    </div>
    <p class="muted ob-note">${esc(prof?.note ?? route.what)} Each case infects ${p.r0.toFixed(1)} others in a fully susceptible city; spread stalls once about ${Math.round(M.herdThreshold(p.r0) * 100)} % are immune.</p>
    <h4 class="ob-h">2 · Where it starts</h4>
    <p class="ob-at"><b>${esc(startName)}</b> <span class="muted">· click the globe to move it</span></p>
    <div class="ob-hubs">${HUBS.map((h) => `<button type="button" class="chip" data-ob-hub="${esc(h)}">${esc(h)}</button>`).join('')}<button type="button" class="chip" data-ob-hub="*">Anywhere</button></div>
    <h4 class="ob-h">3 · The public-health response</h4>
    <div class="ob-form">
      ${slider('test', 'Testing and isolation', 0, 100, 5, L.test * 100, outText('test'))}
      ${slider('travel', 'Travel limits', 0, 90, 5, L.travel * 100, outText('travel'))}
      ${slider('masks', esc(route.lever), 0, 100, 5, L.masks * 100, outText('masks'))}
      <label class="ob-row ob-check"><input type="checkbox" data-ob="vaccine" ${L.vaccine ? 'checked' : ''}> <span>Develop a vaccine</span></label>
      ${L.vaccine ? `${slider('vaccineDays', 'Ready after', 60, 540, 10, L.vaccineDays, outText('vaccineDays'))}${slider('vaccineRate', 'Rollout', 0.5, 5, 0.5, L.vaccineRate, outText('vaccineRate'))}` : ''}
      <div class="ob-row ob-segrow"><span>Act after detection</span><div class="seg" role="radiogroup" aria-label="How soon after detection the measures start">${DELAYS.map(([d, l]) => `<button type="button" role="radio" aria-checked="${L.delay === d}" data-ob-delay="${d}">${l}</button>`).join('')}</div></div>
    </div>
    <p class="muted ob-note">Measures start ${L.delay ? `${DELAYS.find(([d]) => d === L.delay)?.[1] ?? `${L.delay} days`} after` : 'as soon as'} the outbreak is detected (about ${M.DETECT_AT.toLocaleString('en')} infections). Change anything while it plays and the outbreak is worked out again.</p>
    <p class="row"><button class="btn ob-go" type="button" data-ob-go="1" ${net && st.start >= 0 && !st.busy ? '' : 'disabled'}>${st.busy ? 'Working it out…' : st.res ? 'Start again' : 'Start the outbreak'}</button>${st.res ? '<button class="btn ghost" type="button" data-ob-clear="1">Clear</button>' : ''}</p>
    <div id="ob-out">${results()}</div>
    <details class="ob-how"><summary>How it works and the sources</summary>
      <p>Every city of 300,000 people or more is one population, split into people who can catch it, people infected but not yet infectious, infectious people and people who have recovered or died (an SEIR model). Infected people travel on the scheduled flights between ${net ? net.N.toLocaleString('en') : '1,500'} places${net?.withRest ? ', and everyone outside the big cities is counted as one population per country' : ' (country populations were not available, so only the big cities are modelled)'}; neighbours within 400 km also swap people by road and rail. Whether the first traveller reaches a city is chance; after that the numbers are averages. Passenger numbers are shared out from the world total for 2023.</p>
      <ul class="ob-refs"><li>Kermack, W. O., &amp; McKendrick, A. G. (1927). A contribution to the mathematical theory of epidemics. <i>Proceedings of the Royal Society A, 115</i>(772), 700–721.</li><li>Anderson, R. M., &amp; May, R. M. (1991). <i>Infectious diseases of humans: Dynamics and control</i>. Oxford University Press.</li><li>Balcan, D., et al. (2009). Multiscale mobility networks and the spatial spreading of infectious diseases. <i>PNAS, 106</i>(51), 21484–21489.</li><li>Colizza, V., Barrat, A., Barthélemy, M., &amp; Vespignani, A. (2006). The role of the airline transportation network in the prediction and predictability of global epidemics. <i>PNAS, 103</i>(7), 2015–2020.</li><li>Brockmann, D., &amp; Helbing, D. (2013). The hidden geometry of complex, network-driven contagion phenomena. <i>Science, 342</i>(6164), 1337–1342.</li><li>Centers for Disease Control and Prevention. (2012). <i>Principles of epidemiology in public health practice</i> (3rd ed.).</li></ul>
      <p class="muted">Every number and assumption is in docs/ASSUMPTIONS.md (v2.56). The pathogens are fictional and generic; nothing here describes a real agent.</p></details>
    <p class="row"><button class="btn ghost" data-wc-back="1">Back to Tools</button></p>`, 'tool:outbreak');
}
const placeName = (i) => { const n = net.nodes[i]; return n.rest ? `outside the cities, ${n.cc}` : `${n.name}${n.cc ? `, ${n.cc}` : ''}`; };

function results() {
  const r = st.res; if (!r) return '';
  const s = M.dayStats(r, st.day); const play = st.playing;
  return `<div class="ob-player">
      <button class="btn ob-play" type="button" data-ob-play="1" aria-label="${play ? 'Pause' : 'Play'}">${play ? '❚❚' : '▶'}</button>
      <label class="ob-scrub"><span class="sr-only">Day</span><input type="range" min="0" max="${r.days}" step="1" value="${st.day}" data-ob="day" aria-valuetext="${esc(M.dayWords(st.day))}"></label>
      <output data-ob-out="day">${esc(M.dayWords(st.day))}</output>
    </div>
    <div class="seg ob-speed" role="radiogroup" aria-label="Playback speed">${SPEEDS.map(([v, l]) => `<button type="button" role="radio" aria-checked="${st.speed === v}" data-ob-speed="${v}">${l}</button>`).join('')}</div>
    <div id="ob-live" aria-live="off">${live(s)}</div>`;
}
function live(s) {
  const r = st.res; const b = st.base; const anyLever = st.levers.test || st.levers.travel || st.levers.masks || st.levers.vaccine;
  const tiles = [[M.fmtPeople(s.active), 'infected now', 'hot'], [M.fmtPeople(s.infected), 'infected so far', ''], [M.fmtPeople(s.dead), 'deaths so far', 'dead'], [`${s.countries}`, s.countries === 1 ? 'country' : 'countries', '']];
  const rtCls = s.rt >= 1 ? 'up' : 'down';
  const saved = anyLever && b ? Math.max(0, b.totals.dead - r.totals.dead) : 0;
  const hot = M.hotCities(net, r, s.day, 5);
  const events = r.events.filter((e) => e.day <= s.day).slice(-7).reverse();
  return `<div class="ob-tiles">${tiles.map(([v, l, c]) => `<div class="${c}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
    <p class="ob-rt"><span class="ob-chip ${rtCls}" title="The effective reproduction number: how many people each case infects today">Rₜ ${s.rt.toFixed(2)}</span> ${s.rt >= 1 ? 'Still growing' : s.active >= 1 ? 'Shrinking' : 'Over'}${s.vaccinated >= 1 ? ` · ${M.fmtPeople(s.vaccinated)} protected by vaccine` : ''} · ${s.cities.toLocaleString('en')} places reached</p>
    ${chart()}
    <div class="ob-sum">${anyLever ? `<p><b>Your response</b> over 18 months: ${M.fmtPeople(r.totals.infected)} infected and ${M.fmtPeople(r.totals.dead)} deaths, against ${M.fmtPeople(b.totals.infected)} and ${M.fmtPeople(b.totals.dead)} with no response. <b class="ob-saved">${saved >= 1 ? `${M.fmtPeople(saved)} lives saved.` : 'No lives saved yet: try acting sooner or harder.'}</b></p>`
      : `<p>No response: over 18 months ${M.fmtPeople(r.totals.infected)} people (${M.fmtPct(r.totals.attack * 100)} of those modelled) are infected and ${M.fmtPeople(r.totals.dead)} die. Turn on some measures and run it again to compare.</p>`}</div>
    ${hot.length ? `<h4 class="ob-h">Hotspots on ${esc(M.dayWords(s.day))}</h4><ul class="ob-hot">${hot.map((h) => `<li><button type="button" data-ob-fly="${h.i}"><span>${esc(h.name)}${h.cc ? ` <small>${esc(h.cc)}</small>` : ''}</span><b>${esc(M.fmtPeople(h.active))}</b><small>${h.per100k >= 1 ? `${Math.round(h.per100k).toLocaleString('en')} per 100,000` : ''}</small></button></li>`).join('')}</ul>` : ''}
    <h4 class="ob-h">Situation report</h4>
    <ol class="ob-log">${events.map((e) => `<li class="k-${e.kind}"><button type="button" data-ob-jump="${e.day}"><b>Day ${e.day}</b> ${esc(e.text)}</button></li>`).join('')}</ol>`;
}

function chart() {
  const r = st.res; const b = st.base; const W = 320; const H = 110; const n = r.days;
  const top = Math.max(1, ...r.active, ...(b ? b.active : [])); const dTop = Math.max(1, r.dead[n], b ? b.dead[n] : 0);
  const x = (d) => ((d / n) * W).toFixed(1); const y = (v) => (H - (v / top) * (H - 6)).toFixed(1); const yd = (v) => (H - (v / dTop) * (H - 6)).toFixed(1);
  const step = Math.max(1, Math.floor(n / 160)); const pts = (arr, f) => { const o = []; for (let d = 0; d <= n; d += step) o.push(`${x(d)},${f(arr[d])}`); return o.join(' '); };
  const marks = [[r.detect, 'detect', 'Detected'], [r.respond, 'respond', 'Response'], [r.vaxStart, 'vaccine', 'Vaccine']].filter(([d]) => d >= 0 && d <= n);
  return `<figure class="ob-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Infected people over time, peaking at ${esc(M.fmtPeople(r.peak))} on day ${r.peakDay}" data-ob-chart="1">
      ${b && (st.levers.test || st.levers.travel || st.levers.masks || st.levers.vaccine) ? `<polyline class="base" points="${pts(b.active, y)}"/>` : ''}
      <polygon class="area" points="0,${H} ${pts(r.active, y)} ${W},${H}"/>
      <polyline class="dead" points="${pts(r.dead, yd)}"/>
      ${marks.map(([d, k]) => `<line class="m-${k}" x1="${x(d)}" x2="${x(d)}" y1="0" y2="${H}"/>`).join('')}
      <line class="now" x1="${x(st.day)}" x2="${x(st.day)}" y1="0" y2="${H}"/>
    </svg><figcaption><span class="k area">infected now</span><span class="k dead">deaths (own scale)</span>${b && (st.levers.test || st.levers.travel || st.levers.masks || st.levers.vaccine) ? '<span class="k base">no response</span>' : ''}${marks.map(([, k, l]) => `<span class="k m-${k}">${l}</span>`).join('')}</figcaption></figure>`;
}

// ------------------------------------------------------------------ controls
let rerunTimer = 0;
function afterChange(full) {
  if (full) render(); else { const n = document.querySelector('.ob-note'); if (n) render(); }
  if (st.res) { clearTimeout(rerunTimer); rerunTimer = setTimeout(() => go({ keepDay: true, noFly: true }), 250); }
}
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-ob-route],[data-ob-delay],[data-ob-go],[data-ob-clear],[data-ob-play],[data-ob-speed],[data-ob-hub],[data-ob-fly],[data-ob-jump],[data-ob-chart]'); if (!t || !X) return;
    const d = t.dataset;
    if (d.obRoute) { st.p.route = d.obRoute; st.profile = 'custom'; afterChange(true); }
    else if (d.obDelay) { st.levers.delay = +d.obDelay; afterChange(true); }
    else if (d.obGo) go();
    else if (d.obClear) { clearScene(); st.res = null; st.base = null; st.day = 0; render(); }
    else if (d.obPlay) { if (st.playing) pause(); else play(); }
    else if (d.obSpeed) { st.speed = +d.obSpeed; t.parentElement.querySelectorAll('[role=radio]').forEach((b) => b.setAttribute('aria-checked', String(b === t))); }
    else if (d.obHub && net) { const i = d.obHub === '*' ? randomStart() : net.nodes.findIndex((n) => n.name === d.obHub); if (i >= 0) { st.start = i; afterChange(true); X.globe.pointOfView({ lat: net.lat[i], lng: net.lng[i], altitude: 2.2 }, X.reduceMotion ? 0 : 1200); } }
    else if (d.obFly && net) { const i = +d.obFly; X.globe.pointOfView({ lat: net.lat[i], lng: net.lng[i], altitude: 0.7 }, X.reduceMotion ? 0 : 1400); }
    else if (d.obJump) setDay(+d.obJump);
    else if (d.obChart && st.res) { const box = t.getBoundingClientRect(); setDay(Math.round(((e.clientX - box.left) / box.width) * st.res.days)); }
  });
  const onInput = (e) => {
    const t = e.target.closest?.('[data-ob]'); if (!t || !X) return; const k = t.dataset.ob; const v = +t.value; const p = st.p; const L = st.levers;
    if (k === 'day') { setDay(v); return; }
    if (k === 'profile') { if (t.value !== 'custom') { const pr = M.PROFILES.find((x) => x.id === t.value); if (pr) st.p = { ...pr }; } st.profile = t.value; afterChange(true); return; }
    if (k === 'vaccine') { L.vaccine = t.checked; afterChange(true); return; }
    if (k === 'r0' || k === 'inc' || k === 'inf') { p[k] = v; st.profile = 'custom'; }
    else if (k === 'ifr') { p.ifr = sliderToIfr(v); st.profile = 'custom'; }
    else if (k === 'test' || k === 'travel' || k === 'masks') L[k] = v / 100;
    else if (k === 'vaccineDays' || k === 'vaccineRate') L[k] = v;
    const o = document.querySelector(`[data-ob-out="${k}"]`); if (o) o.textContent = outText(k); t.setAttribute('aria-valuetext', outText(k));
    const sel = document.querySelector('[data-ob="profile"]'); if (sel && ['r0', 'inc', 'inf', 'ifr'].includes(k)) sel.value = 'custom';
    if (st.res) { clearTimeout(rerunTimer); rerunTimer = setTimeout(() => go({ keepDay: true, noFly: true }), e.type === 'change' ? 0 : 300); }
  };
  document.addEventListener('input', onInput); document.addEventListener('change', (e) => { if (e.target.closest?.('select[data-ob], input[type=checkbox][data-ob]')) onInput(e); });
}
function randomStart() { const big = []; for (let i = 0; i < net.N; i++) if (!net.nodes[i].rest && net.pop[i] >= 1e6) big.push(i); return big[Math.floor(Math.random() * big.length)]; }

/** Work the outbreak out and play it. */
export async function go(opts = {}) {
  if (!X || !net || st.start < 0) return; st.busy = true; st.runs++;
  if (!opts.keepDay) { const b = document.querySelector('.ob-go'); if (b) { b.disabled = true; b.textContent = 'Working it out…'; } }
  const params = { route: st.p.route, r0: st.p.r0, inc: st.p.inc, inf: st.p.inf, ifr: st.p.ifr, start: st.start, seed: st.seed, levers: { ...st.levers } };
  const { res, base } = await run(params); st.busy = false;
  st.res = res; st.base = base; if (!opts.keepDay) st.day = 0; st.day = Math.min(st.day, res.days); st.phase = 'run';
  ensureScene(); render(); draw();
  if (!opts.noFly) X.globe.pointOfView({ lat: net.lat[st.start], lng: net.lng[st.start], altitude: 2.4 }, opts.instant || X.reduceMotion ? 0 : 1500);
  if (!opts.keepDay && !opts.paused) play();
  return res;
}
function play() {
  if (!st.res) return; if (st.day >= st.res.days) st.day = 0; st.playing = true; syncPlay(); lastT = performance.now(); let acc = 0;
  cancelAnimationFrame(raf);
  const loop = (now) => {
    if (!st.playing) return; acc += ((now - lastT) / 1000) * st.speed; lastT = now;
    if (acc >= 1) { const steps = Math.floor(acc); acc -= steps; setDay(st.day + steps, true); if (st.day >= st.res.days) { pause(); return; } }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
function pause() { st.playing = false; cancelAnimationFrame(raf); syncPlay(); }
function syncPlay() { const b = document.querySelector('[data-ob-play]'); if (b) { b.textContent = st.playing ? '❚❚' : '▶'; b.setAttribute('aria-label', st.playing ? 'Pause' : 'Play'); } }
/** Show one day: the panel's numbers, the chart's playhead and the globe. */
export function setDay(d, fromPlay = false) {
  if (!st.res) return; st.day = Math.max(0, Math.min(st.res.days, d | 0)); if (!fromPlay && st.playing) pause();
  const sc = document.querySelector('[data-ob="day"]'); if (sc) { sc.value = String(st.day); sc.setAttribute('aria-valuetext', M.dayWords(st.day)); }
  const o = document.querySelector('[data-ob-out="day"]'); if (o) o.textContent = M.dayWords(st.day);
  const lv = document.querySelector('#ob-live'); if (lv && (!fromPlay || st.day % 2 === 0 || st.day >= st.res.days)) lv.innerHTML = live(M.dayStats(st.res, st.day));
  draw();
}

// ------------------------------------------------------------------ on the globe: a heat map and the busy routes
const HEAT_VS = `attribute float aHeat; attribute float aSeen; uniform float uPx, uT;
  varying float vHeat; varying float vSeen;
  void main() { vHeat = aHeat; vSeen = aSeen; vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float s = aHeat > 0.0 ? (5.0 + 22.0 * aHeat) * (1.0 + 0.08 * sin(uT * 2.5 + position.x)) : (aSeen > 0.0 ? 4.0 : 0.0);
    gl_PointSize = s * uPx; gl_Position = projectionMatrix * mv; }`;
const HEAT_FS = `varying float vHeat; varying float vSeen;
  void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || (vHeat <= 0.0 && vSeen <= 0.0)) discard;
    if (vHeat <= 0.0) { gl_FragColor = vec4(0.45, 0.85, 0.8, smoothstep(0.5, 0.3, r) * 0.55); return; }
    vec3 c = mix(vec3(1.0, 0.86, 0.35), vec3(1.0, 0.32, 0.12), smoothstep(0.0, 0.55, vHeat)); c = mix(c, vec3(0.86, 0.1, 0.42), smoothstep(0.55, 1.0, vHeat));
    float core = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(c * (0.75 + 0.5 * core), core * (0.55 + 0.4 * vHeat)); }`;
const ARC_VS = `attribute float aK; attribute float aW; uniform float uT; varying float vK; varying float vW; void main() { vK = aK; vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FS = `varying float vK; varying float vW; uniform float uT, uMove;
  void main() { float head = fract(uT * 0.45); float pulse = uMove > 0.5 ? smoothstep(0.25, 0.0, abs(vK - head)) : 0.0;
    gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.3), vec3(1.0, 0.95, 0.8), pulse), (0.25 + 0.75 * pulse) * vW); }`;
const ARCS = 30; const SEG = 18;
function ensureScene() {
  if (st.scene) return st.scene;
  const { globe } = X; const root = new THREE.Group(); root.name = 'outbreak-sim'; globe.scene().add(root);
  const N = net.N; const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const c = globe.getCoords(net.lat[i], net.lng[i], 0.004); pos[i * 3] = c.x; pos[i * 3 + 1] = c.y; pos[i * 3 + 2] = c.z; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aHeat', new THREE.BufferAttribute(new Float32Array(N), 1)); g.setAttribute('aSeen', new THREE.BufferAttribute(new Float32Array(N), 1));
  const heat = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPx: { value: Math.min(2, window.devicePixelRatio || 1) }, uT: { value: 0 } }, vertexShader: HEAT_VS, fragmentShader: HEAT_FS, transparent: true, depthWrite: false }));
  heat.renderOrder = 32; heat.frustumCulled = false; heat.raycast = () => {}; root.add(heat);
  const ap = new Float32Array(ARCS * SEG * 2 * 3); const ak = new Float32Array(ARCS * SEG * 2); const aw = new Float32Array(ARCS * SEG * 2);
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('aK', new THREE.BufferAttribute(ak, 1)); ag.setAttribute('aW', new THREE.BufferAttribute(aw, 1));
  const arcs = new THREE.LineSegments(ag, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uMove: { value: X.reduceMotion ? 0 : 1 } }, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  arcs.renderOrder = 33; arcs.frustumCulled = false; arcs.raycast = () => {}; root.add(arcs);
  // the material is compiled now, not on the first frame of the outbreak
  try { X.globe.renderer().compile(X.globe.scene(), X.globe.camera()); } catch { /* compile is best effort */ }
  const tick = () => { if (!st.scene) return; const t = performance.now() / 1000; heat.material.uniforms.uT.value = t; arcs.material.uniforms.uT.value = t; if (st.playing) wake(600); st.scene.anim = requestAnimationFrame(tick); };
  st.scene = { root, heat, arcs, anim: 0, arcCount: 0, hot: 0 }; tick();
  return st.scene;
}
function draw() {
  const s = st.scene; const r = st.res; if (!s || !r) return; const N = r.N; const t = st.day; const row = t * N;
  const ha = s.heat.geometry.attributes.aHeat; const sa = s.heat.geometry.attributes.aSeen; let hot = 0;
  for (let i = 0; i < N; i++) {
    const a = r.hist[row + i]; const prev = a / net.pop[i];
    // brightness from how common it is (1 in 100,000 to 1 in 10), size grows with the number of people infected
    const h = a >= 1 ? Math.min(1, Math.max(0.05, 0.5 * Math.max(0, (Math.log10(prev) + 5) / 4) + 0.5 * Math.min(1, Math.log10(a) / 6))) : 0;
    ha.array[i] = h; sa.array[i] = r.first[i] >= 0 && r.first[i] <= t ? 1 : 0; if (h > 0) hot++;
  }
  ha.needsUpdate = true; sa.needsUpdate = true; s.hot = hot;
  // today's busiest routes for infected travellers, as arcs
  const list = r.flows?.[Math.max(0, t - 1)] ?? []; const ap = s.arcs.geometry.attributes.position; const ak = s.arcs.geometry.attributes.aK; const aw = s.arcs.geometry.attributes.aW;
  const maxF = Math.max(1, ...list.map((f) => f[2])); let v = 0;
  for (let k = 0; k < ARCS; k++) {
    const f = list[k];
    for (let j = 0; j < SEG; j++) {
      for (const q of [j, j + 1]) {
        if (f) { const [lat, lng, alt] = arcPoint(f[0], f[1], q / SEG); const c = X.globe.getCoords(lat, lng, alt); ap.setXYZ(v, c.x, c.y, c.z); ak.array[v] = q / SEG; aw.array[v] = 0.35 + 0.65 * Math.min(1, Math.log10(1 + f[2]) / Math.log10(1 + maxF)); }
        else { ap.setXYZ(v, 0, 0, 0); aw.array[v] = 0; }
        v++;
      }
    }
  }
  ap.needsUpdate = true; ak.needsUpdate = true; aw.needsUpdate = true; s.arcCount = Math.min(ARCS, list.length);
  X.globe.resumeAnimation?.(); wake(600);
}
function arcPoint(a, b, k) {
  const D = Math.PI / 180; const la1 = net.lat[a] * D; const lo1 = net.lng[a] * D; const la2 = net.lat[b] * D; const lo2 = net.lng[b] * D;
  const p1 = [Math.cos(la1) * Math.cos(lo1), Math.cos(la1) * Math.sin(lo1), Math.sin(la1)]; const p2 = [Math.cos(la2) * Math.cos(lo2), Math.cos(la2) * Math.sin(lo2), Math.sin(la2)];
  const dot = Math.min(1, Math.max(-1, p1[0] * p2[0] + p1[1] * p2[1] + p1[2] * p2[2])); const w = Math.acos(dot);
  let x; let y; let z; if (w < 1e-6) [x, y, z] = p1; else { const s1 = Math.sin((1 - k) * w) / Math.sin(w); const s2 = Math.sin(k * w) / Math.sin(w); x = s1 * p1[0] + s2 * p2[0]; y = s1 * p1[1] + s2 * p2[1]; z = s1 * p1[2] + s2 * p2[2]; }
  return [Math.atan2(z, Math.hypot(x, y)) / D, Math.atan2(y, x) / D, 0.005 + Math.sin(Math.PI * k) * Math.min(0.1, w * 0.12)];
}
const wake = (ms) => { try { window.gia?.gov?.()?.wake?.(ms); } catch { /* no governor */ } };
function dispose(o) { o.traverse?.((c) => { c.geometry?.dispose?.(); c.material?.dispose?.(); }); }
export function clearScene() {
  pause(); st.phase = 'idle'; const s = st.scene; if (!s) return; cancelAnimationFrame(s.anim); X.globe.scene().remove(s.root); dispose(s.root); st.scene = null;
}

/** For tests and tinkering: what is on the globe and in the panel now. */
export function stats() {
  const r = st.res; return { phase: st.phase, ready: !!net, day: st.day, playing: st.playing, busy: st.busy, start: net && st.start >= 0 ? net.nodes[st.start].name : null, runs: st.runs, worker: !!worker,
    N: net?.N ?? 0, withRest: !!net?.withRest, hot: st.scene?.hot ?? 0, arcs: st.scene?.arcCount ?? 0, onGlobe: !!X?.globe.scene().getObjectByName('outbreak-sim'),
    totals: r?.totals ?? null, base: st.base?.totals ?? null, detect: r?.detect ?? -1, respond: r?.respond ?? -1, vaxStart: r?.vaxStart ?? -1, events: r ? r.events.map((e) => [e.day, e.kind]) : [], today: r ? M.dayStats(r, st.day) : null };
}
/** For tests: choose the starting city without a mouse click. */
export const place = (lat, lng) => tap(lat, lng);
