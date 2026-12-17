// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.67: the exoplanet hunter (Tools → Exoplanet hunter, or the space view's list). Every
// confirmed planet round another star from the NASA Exoplanet Archive (exoplanets.js has the numbers): the stars on a
// map of the whole sky coloured by how each planet was found, each system drawn to scale with its habitable zone,
// the short list of Earth-sized planets in a habitable zone, and the hunt: a star's light curve, simulated from its
// real planet's size and orbit, where you mark the dips and find the planet's year yourself, as the Kepler and TESS
// teams do (Borucki et al., 2010).
import { getSnapshot } from './feeds.js';
import { unpackExo, systems, tally, METHODS, methodColor, sizeClass, starWords, starColor, hz, inHz, insol, earthLike, ly, axis, transitOf, lightCurve, guessPeriod, judge, huntable, systemSvg } from './exoplanets.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => (n == null ? '—' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 }));

/** Module state: the catalogue, the open system, the hunt. */
export const exo = { planets: null, sys: null, byHost: null, gen: null, src: '', err: null, view: 'home', host: null, hunt: null, stats: { hunts: 0, found: 0 } };

export async function loadExo() {
  if (exo.planets) return exo.planets;
  try {
    const j = await getSnapshot('exoarchive', 'exoplanets.json', { ttl: 6 * 36e5 });
    exo.planets = unpackExo(j); exo.gen = j.generatedAt; exo.src = j.src ?? 'NASA Exoplanet Archive';
    exo.sys = systems(exo.planets); exo.byHost = new Map(exo.sys.map((s) => [s.host, s]));
  } catch (e) { exo.err = String(e?.message ?? e); exo.planets = null; }
  return exo.planets;
}

const legend = () => `<ul class="exo-legend">${METHODS.map(([m, c, w]) => `<li title="${esc(w)}"><i style="--c:${c}"></i>${esc(m === 'other' ? 'Other ways' : m)}</li>`).join('')}</ul>`;
const back = (to = 'home', label = 'Back to the hunter') => `<button class="btn ghost" data-exo-go="${to}">${esc(label)}</button>`;
const hostBtn = (h, label = h) => `<button class="linkish" data-exo-host="${esc(h)}">${esc(label)}</button>`;

/** The front page: the counts, the sky, the ways in. */
export function homeHtml() {
  if (!exo.planets) return `<p class="muted">${exo.err ? `The planet list isn’t here yet (${esc(exo.err)}). The live-data bot fetches it from the NASA Exoplanet Archive once a day; try again later.` : 'Loading every known planet…'}</p>`;
  const t = tally(exo.planets);
  const near = exo.planets.filter(earthLike).sort((a, b) => (a.sy_dist ?? 1e9) - (b.sy_dist ?? 1e9));
  return `<p class="exo-lede"><b>${fmt(t.n)}</b> planets round <b>${fmt(t.stars)}</b> other stars, found since ${t.first}. ${fmt(t.thisYear)} were confirmed in ${t.latest}.</p>
    <canvas class="exo-sky" width="680" height="340" role="img" aria-label="The whole sky, with each star that has planets as a dot coloured by how its first planet was found. Click a dot for its system."></canvas>
    ${legend()}
    <p class="small muted">The whole sky, from right ascension 24 h on the left to 0 h on the right, with the north pole at the top. The thick band of yellow dots on the left is the patch of sky Kepler watched for four years. Click a dot to open its system.</p>
    <p class="row"><button class="btn" data-exo-hunt="1">Hunt for a planet</button></p>
    <h4>Could be like Earth: rocky size, in the habitable zone</h4>
    <p class="small muted">${fmt(near.length)} planets under 1.6 times the Earth’s size get between 0.36 and 1.1 times the sunlight the Earth gets, so water could be liquid on them if their air is right. None has been shown to have air or water yet.</p>
    <table class="sys-table"><thead><tr><th>Planet</th><th>Away</th><th>Size</th><th>Sunlight</th></tr></thead><tbody>${near.slice(0, 20).map((p) => `<tr><td>${hostBtn(p.hostname, p.pl_name)}</td><td>${fmt(ly(p), ly(p) < 100 ? 1 : 0)} ly</td><td>${fmt(p.pl_rade, 2)} × ⊕</td><td>${fmt(insol(p), 2)} × ⊕</td></tr>`).join('')}</tbody></table>
    <h4>How they were found</h4>
    <ul class="exo-bars">${METHODS.map(([m, c, w]) => { const n = t.by[m] ?? 0; return `<li><span>${esc(m === 'other' ? 'Other ways' : m)}</span><b style="--c:${c};--w:${((n / t.n) * 100).toFixed(1)}%"></b><em>${fmt(n)}</em><small>${esc(w)}</small></li>`; }).join('')}</ul>
    <p class="small muted">From the NASA Exoplanet Archive’s composite table${exo.gen ? `, fetched ${esc(new Date(exo.gen).toUTCString().slice(5, 22))} UTC` : ''}. One row per confirmed planet with the best value of each number.</p>`;
}

/** One system's page. */
export function systemHtml(s) {
  const z = hz({ st_rad: s.rad, st_teff: s.teff });
  const rows = s.planets.map((p) => { const sc = sizeClass(p.pl_rade); return `<tr${inHz(p) ? ' class="exo-hz"' : ''}><td><b>${esc(p.pl_name.replace(s.host, '').trim() || p.pl_name)}</b><br><small>${esc(p.discoverymethod ?? '')} · ${p.disc_year ?? ''}</small></td><td>${p.pl_rade ? `${fmt(p.pl_rade, 2)} × ⊕` : '—'}<br><small>${esc(sc.w)}</small></td><td>${p.pl_orbper ? (p.pl_orbper < 800 ? `${fmt(p.pl_orbper, p.pl_orbper < 10 ? 2 : 0)} days` : `${fmt(p.pl_orbper / 365.25, 1)} years`) : '—'}<br><small>${axis(p) ? `${fmt(axis(p), 3)} AU` : ''}</small></td><td>${p.pl_eqt ? `${fmt(p.pl_eqt - 273)} °C` : '—'}<br><small>${insol(p) != null ? `${fmt(insol(p), insol(p) < 10 ? 2 : 0)} × ⊕ light` : ''}</small></td></tr>`; }).join('');
  const hunt = s.planets.find((p) => huntable([p]).length);
  return `<p class="exo-star" style="--c:${starColor(s.teff)}"><i></i>${esc(starWords(s))}${s.dist ? `, ${fmt(s.dist * 3.26156, s.dist < 30 ? 1 : 0)} light years away` : ''}${s.vmag ? ` · magnitude ${fmt(s.vmag, 1)}${s.vmag < 6 ? ' (you can see it without a telescope)' : ''}` : ''}</p>
    ${systemSvg(s)}
    <table class="sys-table"><thead><tr><th>Planet</th><th>Size</th><th>Year</th><th>Temperature</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small muted">${z ? `Green band: the habitable zone, ${fmt(z.inner, 3)} to ${fmt(z.outer, 3)} AU from this star, where a planet like the Earth could keep liquid water. Rows in green are inside it. ` : ''}Temperatures are the planet’s equilibrium temperature: what it would be with no air, from its sunlight alone. Sizes and orbits are drawn to scale; the planets’ dots are not.</p>
    <p class="row">${hunt ? `<button class="btn" data-exo-hunt="${esc(hunt.pl_name)}">Hunt ${esc(hunt.pl_name)} yourself</button>` : ''}${back()}</p>`;
}

/** Starts a hunt: a random huntable planet (or the one asked for). */
export function newHunt(name, seed = (Math.random() * 2 ** 31) | 0) {
  const pool = huntable(exo.planets ?? []); if (!pool.length) return null;
  const p = (name && pool.find((x) => x.pl_name === name)) || pool[seed % pool.length];
  const tr = transitOf(p); const lc = lightCurve(tr, { days: 30, stepH: 0.5, seed });
  exo.hunt = { p, tr, lc, marks: [], seed, done: null, fold: null }; exo.stats.hunts++;
  return exo.hunt;
}
export function huntHtml() {
  const h = exo.hunt; if (!h) return `<p class="muted">No planet to hunt yet.</p>${back()}`;
  const star = exo.byHost?.get(h.p.hostname);
  return `<p class="exo-howto">A star’s brightness over 30 days, every half hour. Somewhere in it a planet passes in front of its star again and again, dimming it by <b>${fmt(h.tr.depth * 1e6)} parts per million</b> for about <b>${fmt(h.tr.hours, 1)} hours</b>. Click the bottom of each dip you find, then check.</p>
    <canvas class="exo-curve" width="680" height="220" role="img" aria-label="The star's light curve: brightness against time over 30 days"></canvas>
    <p class="exo-verdict" aria-live="polite">${h.done ? esc(h.done.w) : h.marks.length ? `${h.marks.length} dip${h.marks.length > 1 ? 's' : ''} marked.` : 'No dips marked yet.'}</p>
    <p class="row"><button class="btn" data-exo-check="1">Check my planet</button><button class="btn ghost" data-exo-fold="1"${h.marks.length < 2 ? ' disabled' : ''}>Fold at my period</button><button class="btn ghost" data-exo-clear="1">Clear marks</button><button class="btn ghost" data-exo-hunt="1">Another star</button></p>
    ${h.done?.ok ? `<p class="exo-found">That is <b>${esc(h.p.pl_name)}</b>, ${esc(sizeClass(h.p.pl_rade).w)}, found by ${esc(h.p.disc_facility ?? 'a transit survey')} in ${h.p.disc_year}. ${star ? hostBtn(h.p.hostname, `Open the ${h.p.hostname} system`) : ''}</p>` : ''}
    <p class="small muted">Simulated from the catalogue’s numbers for this planet (its size against its star’s, its orbit and so the length of each dip), with random noise added to make it a hunt. It is not the telescope’s own measurements.</p>
    <p class="row">${back()}</p>`;
}

/** Draws the light curve (and the marks, or the curve folded at the player's period). */
export function drawCurve(cv) {
  const h = exo.hunt; if (!cv || !h) return;
  const g = cv.getContext('2d'); const W = cv.width; const H = cv.height; g.clearRect(0, 0, W, H);
  const { t, f } = h.lc; const fold = h.fold; const span = fold ?? t[t.length - 1];
  let lo = Infinity; let hi = -Infinity; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const X = (x) => 8 + ((x % span) / span) * (W - 16); const Y = (v) => 8 + ((hi - v) / (hi - lo)) * (H - 28);
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 0, W, H);
  g.fillStyle = fold ? 'rgba(255,210,122,0.55)' : '#ffd27a';
  for (let i = 0; i < t.length; i++) { const x = fold ? X(((t[i] - (h.marks[0] ?? 0) + span * 1.5) % span)) : X(t[i]); g.fillRect(x - 1, Y(f[i]) - 1, 2, 2); }
  if (!fold) { g.strokeStyle = '#5fe3ff'; g.lineWidth = 1.5; for (const m of h.marks) { const x = X(m); g.beginPath(); g.moveTo(x, 4); g.lineTo(x, H - 20); g.stroke(); } }
  g.fillStyle = '#9fb3c8'; g.font = '11px system-ui, sans-serif';
  g.fillText(fold ? `folded every ${fmt(fold / 24, 2)} days: a real planet lines its dips up in the middle` : 'day 0', 8, H - 6);
  if (!fold) for (let d = 5; d <= 30; d += 5) g.fillText(`${d}`, X(d * 24) - 6, H - 6);
}
/** A click on the curve: the time (hours) it marks. */
export function curveTime(cv, clientX) {
  const h = exo.hunt; if (!h) return null; const r = cv.getBoundingClientRect(); const span = h.lc.t[h.lc.t.length - 1];
  const x = ((clientX - r.left) / r.width) * cv.width; return Math.max(0, Math.min(span, ((x - 8) / (cv.width - 16)) * span));
}
/** Snaps a mark to the lowest point within the dip's length of where you clicked. */
export function snapMark(tH) {
  const h = exo.hunt; const w = Math.max(1, h.tr.hours); let best = tH; let low = Infinity;
  const { t, f } = h.lc; for (let i = 0; i < t.length; i++) if (Math.abs(t[i] - tH) <= w) { let s = 0; let n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(t.length - 1, i + 2); j++) { s += f[j]; n++; } if (s / n < low) { low = s / n; best = t[i]; } }
  return best;
}

/** The sky map: every star with planets, equirectangular, RA increasing to the left as on a star chart. */
export function drawSky(cv) {
  if (!cv || !exo.sys) return; const g = cv.getContext('2d'); const W = cv.width; const H = cv.height;
  g.fillStyle = '#050b16'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(159,195,230,0.14)'; g.lineWidth = 1;
  for (let ra = 0; ra <= 360; ra += 30) { const x = W - (ra / 360) * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let de = -60; de <= 60; de += 30) { const y = H / 2 - (de / 90) * (H / 2); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  for (const s of exo.sys) {
    if (s.ra == null || s.dec == null) continue; const x = W - (s.ra / 360) * W; const y = H / 2 - (s.dec / 90) * (H / 2);
    g.fillStyle = methodColor(s.planets[0].discoverymethod); g.globalAlpha = s.host === exo.host ? 1 : 0.75; const r = s.host === exo.host ? 4 : s.planets.length > 2 ? 1.8 : 1.2;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}
/** The system nearest a click on the sky map (within 8 px). */
export function skyHit(cv, clientX, clientY) {
  const r = cv.getBoundingClientRect(); const x = ((clientX - r.left) / r.width) * cv.width; const y = ((clientY - r.top) / r.height) * cv.height;
  let best = null; let bd = 64;
  for (const s of exo.sys ?? []) { if (s.ra == null) continue; const sx = cv.width - (s.ra / 360) * cv.width; const sy = cv.height / 2 - (s.dec / 90) * (cv.height / 2); const d = (sx - x) ** 2 + (sy - y) ** 2; if (d < bd) { bd = d; best = s; } }
  return best;
}

/** Wires the hunter into a drawer: show(title, html) paints it; isOpen() says whether it is still showing. */
export function installExo({ show, isOpen }) {
  const KEY = 'tool:exoplanets'; const T = 'Exoplanet hunter';
  const paint = () => {
    if (exo.view === 'system' && exo.byHost?.get(exo.host)) show(`${exo.host}`, systemHtml(exo.byHost.get(exo.host)), KEY);
    else if (exo.view === 'hunt') show('Hunt for a planet', huntHtml(), KEY);
    else show(T, homeHtml(), KEY);
    requestAnimationFrame(() => { drawSky(document.querySelector('.exo-sky')); drawCurve(document.querySelector('.exo-curve')); });
  };
  async function open(view = 'home', arg) {
    exo.view = view; if (view === 'system') exo.host = arg;
    if (!exo.planets) { show(T, '<p class="muted">Loading every known planet from the NASA Exoplanet Archive…</p>', KEY); await loadExo(); if (!isOpen(KEY)) return; }
    if (view === 'hunt' && (!exo.hunt || arg)) newHunt(typeof arg === 'string' ? arg : null);
    paint();
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-exo-open],[data-exo-go],[data-exo-host],[data-exo-hunt],[data-exo-check],[data-exo-clear],[data-exo-fold],.exo-sky,.exo-curve'); if (!el) return;
    if (el.matches('[data-exo-open]')) { open('home'); return; }
    if (el.matches('[data-exo-go]')) { open(el.dataset.exoGo); return; }
    if (el.matches('[data-exo-host]')) { open('system', el.dataset.exoHost); return; }
    if (el.matches('[data-exo-hunt]')) { exo.hunt = null; open('hunt', el.dataset.exoHunt === '1' ? true : el.dataset.exoHunt); return; }
    const h = exo.hunt;
    if (el.matches('.exo-sky')) { const s = skyHit(el, e.clientX, e.clientY); if (s) open('system', s.host); return; }
    if (!h) return;
    if (el.matches('.exo-curve')) { if (h.fold) { h.fold = null; } else { const t = curveTime(el, e.clientX); if (t == null) return; const m = snapMark(t); const near = h.marks.findIndex((x) => Math.abs(x - m) < Math.max(2, h.tr.hours)); if (near >= 0) h.marks.splice(near, 1); else h.marks.push(m); h.done = null; } paint(); return; }
    if (el.matches('[data-exo-clear]')) { h.marks = []; h.done = null; h.fold = null; paint(); return; }
    if (el.matches('[data-exo-fold]')) { const g = guessPeriod(h.marks); h.fold = g ?? null; paint(); return; }
    if (el.matches('[data-exo-check]')) { h.done = judge(guessPeriod(h.marks), h.p.pl_orbper); if (h.done.ok) exo.stats.found++; paint(); }
  });
  return { open, paint, state: exo };
}
