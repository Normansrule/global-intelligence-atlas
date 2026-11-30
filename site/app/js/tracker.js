// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.42, after God's Eye View (Sidhu, 2026, MIT; ideas only, this code is the atlas's own):
//   • Track anything (F, or Track on a card): the camera locks on, a fading trail grows behind it, a readout gives
//     height, speed, heading and position, and the nearest live camera within 50 km is one click away.
//   • Global context (G): one switch for the full picture (flights, ships, satellites, quakes, fires, alerts,
//     storms, conflicts, news) over the whole Earth; press again for your exact view and layers back.
//   • Scene director: keep views as shots, play them as a smooth camera tour, record it as a WebM clip, and share it
//     as a link or a file.
// The pure parts are in trackmath.js.
import { getLocal } from './feeds.js';
import { GLYPHS, glyphSvg } from './icons.js';
import { idOf, findLive, pushTrail, readout, nearestCamera, CONTEXT_LAYERS, contextPlan, encodeScene, decodeScene, sceneSeconds, between, MAX_SHOTS } from './trackmath.js';
import { tagOf } from './gev.js';

GLYPHS.lock ??= [['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z', 's'], ['M12 1v5M12 18v5M1 12h5M18 12h5', 's'], ['M12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', 'c']];
GLYPHS.film ??= [['M2 5h20v14H2z', 'c'], ['M4 7h2v2H4zM4 11h2v2H4zM4 15h2v2H4zM18 7h2v2h-2zM18 11h2v2h-2zM18 15h2v2h-2zM8 8h8v8H8z', 'd']];
GLYPHS.globe2 ??= [['M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19z', 'c'], ['M2.5 12h19M12 2.5c3.2 3 3.2 16 0 19M12 2.5c-3.2 3-3.2 16 0 19', 'sd', 1.6]];

const SCENE_KEY = 'global-intelligence-atlas-scene';
const BOOT_HASH = location.hash; // read before the app rewrites the address with its own view
const fmtKm = (km) => (km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString('en')} km`);
const where = (lat, lng) => `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;

export function installTracker(x) {
  const { state, globe, esc, shell } = x; const $ = (s) => document.querySelector(s);

  // ---------------------------------------------------------------- Track anything
  const tr = { key: null, ref: null, trail: [], pos: null, timer: 0, raf: 0, last: 0, cam: null, cams: null };
  const host = () => $('#globe');
  function ensureUi() {
    if (!tr.cv) { tr.cv = document.createElement('canvas'); tr.cv.id = 'trackfx'; tr.cv.setAttribute('aria-hidden', 'true'); (host()?.parentElement ?? document.body).appendChild(tr.cv); }
    if (!tr.bar) {
      tr.bar = document.createElement('div'); tr.bar.id = 'trackbar'; tr.bar.className = 'trackbar'; tr.bar.setAttribute('role', 'group'); tr.bar.setAttribute('aria-label', 'Tracking');
      (host()?.parentElement ?? document.body).appendChild(tr.bar);
    }
  }
  /** Where the tracked thing is now: the layer's newest pick, else the object itself (planes glide in place). */
  function resolve() {
    const ch = state.chan?.[tr.ref.layer]; const p = findLive(ch?.pick?.length ? ch.pick : ch?.points, tr.key);
    if (p) { const d = p.ref.d; tr.ref = { layer: tr.ref.layer, d }; const own = Number.isFinite(d?.lat) && Number.isFinite(d?.lng); return { lat: own ? d.lat : p.lat, lng: own ? d.lng : p.lng, alt: p.alt ?? 0.002 }; } // planes glide in place between pick lists
    const d = tr.ref.d; if (Number.isFinite(d?.lat) && Number.isFinite(d?.lng)) return { lat: d.lat, lng: d.lng, alt: tr.pos?.alt ?? 0.002 };
    return tr.pos;
  }
  async function cameras() {
    if (tr.cams) return tr.cams;
    const out = [];
    const walk = (v, layer, depth = 0) => { if (!v || depth > 3) return; if (Array.isArray(v)) { for (const c of v) if (c && typeof c === 'object' && Number.isFinite(c.lat) && Number.isFinite(c.lng) && (c.img || c.stream || c.page)) out.push({ ...c, _layer: layer }); else if (c && typeof c === 'object') walk(c, layer, depth + 1); } else if (typeof v === 'object') for (const k of Object.keys(v)) if (!k.startsWith('_')) walk(v[k], layer, depth + 1); };
    if (state.data?.cameras?.cams) walk(state.data.cameras.cams, 'cameras');
    else { try { const d = await getLocal('data/cameras.json'); const src = d.sources.map((s) => s.name); for (const [id, name, lat, lng, img, stream, si, extra] of d.cams) out.push({ id, name, lat, lng, img, stream, source: src[si], extra, _layer: 'cameras' }); } catch { /* no camera list */ } }
    if (state.data?.webcams) walk(state.data.webcams, 'webcams');
    return (tr.cams = out);
  }
  function track(ref) {
    if (!ref?.d) { x.toast('Open something on the globe first, then press F or Track to follow it'); return; }
    const key = idOf(ref.d) ?? `at:${ref.d.lat},${ref.d.lng}`;
    if (tr.key === key) return untrack();
    untrack(true);
    tr.key = key; tr.ref = ref; tr.trail = []; tr.cam = null; tr.cams = null; tr.since = Date.now(); tr.hold = Date.now() + (x.reduceMotion ? 0 : 1400);
    ensureUi(); document.body.classList.add('tracking');
    tr.pos = resolve(); if (!tr.pos) { untrack(); x.toast('This has no position to follow'); return; }
    pushTrail(tr.trail, tr.pos.lat, tr.pos.lng, Date.now());
    const alt = Math.min(state.pov.altitude, ref.layer === 'satellites' || ref.layer === 'stations' ? 1.2 : 0.35);
    tr.alt = alt; globe.pointOfView({ lat: tr.pos.lat, lng: tr.pos.lng, altitude: alt }, x.reduceMotion ? 0 : 1200);
    tick(); tr.timer = setInterval(tick, 1000);
    const loop = (t) => { if (!tr.key) return; if (t - tr.last > 66) { tr.last = t; paint(); } tr.raf = requestAnimationFrame(loop); }; tr.raf = requestAnimationFrame(loop);
    cameras().then((cs) => { if (!tr.key) return; tr.cam = nearestCamera(cs, tr.pos.lat, tr.pos.lng, 50); bar(); });
    x.toast(`Tracking ${tagOf(ref.layer, ref.d)}. Press F again or Stop to let go.`);
    document.querySelectorAll('[data-track]').forEach((b) => b.setAttribute('aria-pressed', 'true'));
  }
  function untrack(quiet = false) {
    if (!tr.key) return;
    clearInterval(tr.timer); cancelAnimationFrame(tr.raf);
    tr.key = null; tr.ref = null; tr.trail = []; tr.pos = null;
    document.body.classList.remove('tracking');
    if (tr.cv) tr.cv.getContext('2d').clearRect(0, 0, tr.cv.width, tr.cv.height);
    if (tr.bar) tr.bar.hidden = true;
    document.querySelectorAll('[data-track]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    if (!quiet) x.toast('Stopped tracking');
  }
  let lastCamAt = 0;
  function tick() {
    if (!tr.key) return;
    const p = resolve(); if (!p) return;
    tr.pos = p; pushTrail(tr.trail, p.lat, p.lng, Date.now());
    // the camera stays on it at whatever height you zoom to
    const v = state.pov; if (Date.now() >= tr.hold && (Math.abs(v.lat - p.lat) > 1e-4 || Math.abs(v.lng - p.lng) > 1e-4)) globe.pointOfView({ lat: p.lat, lng: p.lng, altitude: Date.now() - tr.since < 5000 ? Math.min(v.altitude, tr.alt ?? v.altitude) : v.altitude }, x.reduceMotion ? 0 : 900); // a slow frame must not undo the zoom-in
    if (tr.cams && Date.now() - lastCamAt > 15_000) { lastCamAt = Date.now(); tr.cam = nearestCamera(tr.cams, p.lat, p.lng, 50); }
    bar();
  }
  function bar() {
    if (!tr.bar || !tr.key || !tr.pos) return;
    const rows = readout(tr.ref.d, tr.pos.lat, tr.pos.lng, tr.trail);
    tr.bar.hidden = false;
    tr.bar.innerHTML = `<span class="tb-lock">${glyphSvg('lock', '#7dffb2', 16)}<b>${esc(tagOf(tr.ref.layer, tr.ref.d).toUpperCase())}</b></span>
      ${rows.map(([k, v]) => `<span class="tb-row"><i>${k}</i>${esc(v)}</span>`).join('')}
      ${tr.cam ? `<button class="btn ghost tb-cam" data-track-cam="1" title="Open the nearest live camera">Camera ${fmtKm(tr.cam.km)} away</button>` : ''}
      <button class="btn ghost" data-track-open="1">Card</button><button class="btn" data-track-stop="1">Stop</button>`;
  }
  function paint() {
    const cv = tr.cv; const el = host(); if (!cv || !el || !tr.pos) return;
    const w = el.clientWidth; const h = el.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const col = getComputedStyle(document.body).getPropertyValue('--detect').trim() || '#7dffb2';
    const d = tr.ref.d; const now = Number.isFinite(d?.lat) && tr.ref.layer === 'aircraft' ? { lat: d.lat, lng: d.lng } : tr.pos; // planes glide between fixes
    const pts = [...tr.trail, { ...now }].map((q) => globe.getScreenCoords(q.lat, q.lng, tr.pos.alt)).filter(Boolean);
    c.lineCap = 'round'; c.strokeStyle = col;
    for (let i = 1; i < pts.length; i++) { c.globalAlpha = 0.08 + 0.8 * (i / pts.length) ** 1.6; c.lineWidth = 1 + 2.2 * (i / pts.length); c.beginPath(); c.moveTo(pts[i - 1].x, pts[i - 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke(); }
    const s = pts[pts.length - 1]; if (!s) return;
    const t = performance.now() / 1000; const r = 18; const spin = x.reduceMotion ? 0 : t * 0.9;
    c.globalAlpha = 0.95; c.lineWidth = 1.6; c.beginPath();
    for (let k = 0; k < 4; k++) { const a0 = spin + (k * Math.PI) / 2; c.moveTo(s.x + Math.cos(a0) * r, s.y + Math.sin(a0) * r); c.arc(s.x, s.y, r, a0, a0 + 0.9); }
    c.stroke();
    c.globalAlpha = 0.7; c.fillStyle = col; c.beginPath(); c.arc(s.x, s.y, 3, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 0.9; c.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'; c.fillStyle = col; c.textBaseline = 'bottom';
    c.fillText(`LOCK ${tagOf(tr.ref.layer, tr.ref.d).toUpperCase()}`, s.x + r + 6, s.y - 4);
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- Global context
  const gc = { on: false, added: [], pov: null };
  function globalContext(on = !gc.on) {
    if (on === gc.on) return;
    gc.on = on; document.body.classList.toggle('context-on', on);
    document.querySelectorAll('[data-gctx]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    if (on) {
      gc.pov = { ...globe.pointOfView() };
      gc.added = contextPlan(state.on, CONTEXT_LAYERS, x.LAYERS.map((l) => l.id));
      for (const id of gc.added) x.toggleLayer(id, true);
      globe.pointOfView({ lat: gc.pov.lat, lng: gc.pov.lng, altitude: 2.6 }, x.reduceMotion ? 0 : 1600);
      x.toast(`Global context: ${gc.added.length ? `${gc.added.length} more layers on` : 'everything already on'}. Press G to go back to your view.`);
    } else {
      for (const id of gc.added) if (state.on.has(id)) x.toggleLayer(id, false);
      gc.added = [];
      if (gc.pov) globe.pointOfView(gc.pov, x.reduceMotion ? 0 : 1400);
      x.toast('Back to your view and your layers');
    }
  }

  // ---------------------------------------------------------------- Scene director
  const dir = { shots: [], playing: false, raf: 0, rec: null, chunks: [], lastClip: null };
  try { dir.shots = decodeScene(localStorage.getItem(SCENE_KEY) ?? ''); } catch { /* private mode */ }
  const save = () => { try { localStorage.setItem(SCENE_KEY, encodeScene(dir.shots)); } catch { /* private mode */ } };
  const shared = /[#&]sc=([^&]+)/.exec(BOOT_HASH);
  if (shared) { const s = decodeScene(decodeURIComponent(shared[1])); if (s.length) { dir.shots = s; save(); setTimeout(() => { director(); x.toast(`A shared camera tour with ${s.length} shots is ready. Press Play.`); }, 2500); } }
  function addShot() {
    if (dir.shots.length >= MAX_SHOTS) { x.toast(`A tour holds up to ${MAX_SHOTS} shots`); return; }
    const p = globe.pointOfView(); dir.shots.push({ lat: p.lat, lng: p.lng, alt: Math.max(0.0005, p.altitude), sec: dir.shots.length ? 4 : 1 }); save(); director();
  }
  function director() {
    const n = dir.shots.length; const secs = sceneSeconds(dir.shots);
    const rec = typeof MediaRecorder !== 'undefined' && !!host()?.querySelector('canvas')?.captureStream;
    shell.show('tools', 'Scene director', `
      <p class="muted gev-hint">Move the globe, keep the view as a shot, repeat. Play flies smoothly from shot to shot.</p>
      <div class="row"><button class="btn" data-dir-add="1">${glyphSvg('film', '#ffcf6b', 16)} Keep this view as a shot</button></div>
      ${n ? `<ol class="shots-list">${dir.shots.map((s, i) => `<li><span><b>Shot ${i + 1}</b><small>${where(s.lat, s.lng)} · ${fmtKm(s.alt * 6371)} up</small></span>
          ${i ? `<label class="dir-sec">fly <input type="number" min="0.5" max="30" step="0.5" value="${s.sec}" data-dir-sec="${i}" aria-label="Seconds to fly to shot ${i + 1}" /> s</label>` : '<small class="dir-sec">start</small>'}
          <span class="shape-act"><button class="btn ghost" data-dir-go="${i}" aria-label="Go to shot ${i + 1}">Go</button><button class="btn ghost" data-dir-del="${i}" aria-label="Delete shot ${i + 1}">Delete</button></span></li>`).join('')}</ol>
        <p class="muted">${n} shot${n === 1 ? '' : 's'} · ${secs.toFixed(1)} s</p>
        <div class="row">
          <button class="btn" data-dir-play="1" ${n < 2 ? 'disabled' : ''}>${dir.playing ? 'Stop' : 'Play'}</button>
          ${rec ? `<button class="btn ghost" data-dir-rec="1" ${n < 2 ? 'disabled' : ''}>Record a clip</button>` : ''}
          <button class="btn ghost" data-dir-link="1">Copy link</button>
          <button class="btn ghost" data-dir-save="1">Save file</button>
          <button class="btn ghost" data-dir-clear="1">Clear</button>
        </div>
        ${dir.lastClip ? `<p><a class="btn ghost" href="${dir.lastClip}" download="atlas-tour.webm">Download the clip (WebM)</a></p>` : ''}` : '<p class="muted">No shots yet.</p>'}
      <div class="row"><label class="btn ghost filebtn">Open a tour file<input type="file" accept=".json,application/json" data-dir-open="1" class="sr" /></label></div>`, 'tool:director');
  }
  function play(record = false) {
    if (dir.playing) return stop();
    const shots = dir.shots; if (shots.length < 2) return;
    dir.playing = true; director();
    if (record) startRec();
    globe.pointOfView({ lat: shots[0].lat, lng: shots[0].lng, altitude: shots[0].alt }, 0);
    let i = 1; let t0 = performance.now() + 400;
    const step = (now) => {
      if (!dir.playing) return;
      const seg = shots[i]; const dur = (x.reduceMotion ? 0.01 : seg.sec) * 1000; const f = Math.max(0, (now - t0) / dur);
      if (f >= 1) {
        globe.pointOfView({ lat: seg.lat, lng: seg.lng, altitude: seg.alt }, 0);
        i += 1; t0 = now + (x.reduceMotion ? 1500 : 250);
        if (i >= shots.length) { setTimeout(stop, 600); return; }
      } else { const p = between(shots[i - 1], seg, f); globe.pointOfView({ lat: p.lat, lng: p.lng, altitude: p.alt }, 0); }
      dir.raf = requestAnimationFrame(step);
    };
    dir.raf = requestAnimationFrame(step);
  }
  function stop() {
    dir.playing = false; cancelAnimationFrame(dir.raf);
    if (dir.rec && dir.rec.state !== 'inactive') dir.rec.stop();
    if (shell.isOpen('tool:director')) director();
  }
  function startRec() {
    const cv = host()?.querySelector('canvas'); if (!cv?.captureStream) return;
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';
    try {
      dir.chunks = []; dir.rec = new MediaRecorder(cv.captureStream(30), mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : undefined);
      dir.rec.ondataavailable = (e) => { if (e.data?.size) dir.chunks.push(e.data); };
      dir.rec.onstop = () => { if (dir.lastClip) URL.revokeObjectURL(dir.lastClip); const blob = new Blob(dir.chunks, { type: 'video/webm' }); dir.clipBytes = blob.size; dir.lastClip = URL.createObjectURL(blob); if (shell.isOpen('tool:director')) director(); x.toast('The clip is ready: Download it under the tour'); };
      dir.rec.start(500);
    } catch { dir.rec = null; x.toast('This browser cannot record the globe; the tour plays without recording'); }
  }
  function shareLink() {
    const base = location.href.replace(/[#&]sc=[^&]*/, '');
    const url = `${base}${base.includes('#') ? '&' : '#'}sc=${encodeURIComponent(encodeScene(dir.shots))}`;
    navigator.clipboard?.writeText(url).then(() => x.toast('Link copied: it opens this tour'), () => x.toast(url));
    dir.lastLink = url; return url;
  }
  function saveFile() {
    const blob = new Blob([JSON.stringify({ type: 'atlas-camera-tour', version: 1, shots: dir.shots }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'atlas-tour.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function openFile(file) {
    try {
      const j = JSON.parse(await file.text()); const s = decodeScene(encodeScene((j.shots ?? []).filter((q) => [q.lat, q.lng, q.alt, q.sec].every(Number.isFinite))));
      if (!s.length) throw new Error('no shots');
      dir.shots = s; save(); director(); x.toast(`Opened a tour with ${s.length} shots`);
    } catch { x.toast('That file is not a camera tour from the atlas'); }
  }

  // ---------------------------------------------------------------- wiring
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-track],[data-track-stop],[data-track-cam],[data-track-open],[data-gctx],[data-gev-dir],[data-dir-add],[data-dir-go],[data-dir-del],[data-dir-play],[data-dir-rec],[data-dir-link],[data-dir-save],[data-dir-clear]');
    if (!t) return; const d = t.dataset;
    if (d.track != null) track(x.currentRef());
    else if (d.trackStop) untrack();
    else if (d.trackCam && tr.cam) x.select({ layer: tr.cam.cam._layer, d: tr.cam.cam });
    else if (d.trackOpen && tr.ref) x.select(tr.ref);
    else if (d.gctx) globalContext();
    else if (d.gevDir) director();
    else if (d.dirAdd) addShot();
    else if (d.dirGo) { const s = dir.shots[Number(d.dirGo)]; if (s) globe.pointOfView({ lat: s.lat, lng: s.lng, altitude: s.alt }, x.reduceMotion ? 0 : 1200); }
    else if (d.dirDel) { dir.shots.splice(Number(d.dirDel), 1); save(); director(); }
    else if (d.dirPlay) play(false);
    else if (d.dirRec) play(true);
    else if (d.dirLink) shareLink();
    else if (d.dirSave) saveFile();
    else if (d.dirClear) { dir.shots = []; save(); director(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset?.dirSec) { const s = dir.shots[Number(t.dataset.dirSec)]; if (s) { s.sec = Math.min(30, Math.max(0.5, Number(t.value) || 4)); save(); } }
    else if (t.dataset?.dirOpen && t.files?.[0]) openFile(t.files[0]);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f' || e.key === 'F') { if (tr.key) untrack(); else track(x.currentRef()); }
    else if (e.key === 'g' || e.key === 'G') globalContext();
    else if (e.key === 'Escape' && dir.playing) stop();
  });
  return {
    track, untrack, tracking: () => tr.key, trail: () => tr.trail.length, trackCamera: () => tr.cam,
    globalContext, contextOn: () => gc.on, contextAdded: () => [...gc.added],
    director, addShot, play, stop, shots: () => dir.shots, playing: () => dir.playing, shareLink, clipBytes: () => dir.clipBytes ?? 0,
  };
}
