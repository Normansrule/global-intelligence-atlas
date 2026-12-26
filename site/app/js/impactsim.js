// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.51: the impact simulator. Pick a nuclear weapon or an asteroid, click anywhere on the
// globe, and watch what would happen there: the flash, the fireball, the shock wave sweeping out over the ground, the
// rings of damage, the mushroom cloud and the fallout downwind; or the meteor's glowing track, its airburst or crater,
// and the ocean wave. An EDUCATIONAL SIMULATION for curiosity and learning, built on public textbook scaling laws
// (impactmath.js); nothing here predicts any real event.
// Loaded on demand (Tools, Simulate; What's new), so it costs nothing at start-up.
import { THREE } from '../vendor/vendor.min.mjs';
import * as M from './impactmath.js';
import { getLocal } from './feeds.js';

if (typeof document !== 'undefined' && !document.querySelector('link[data-impact]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/impact.css', import.meta.url).href; l.dataset.impact = '1'; document.head.appendChild(l); }

const KM = 100 / 6371; // globe units in one kilometre (globe.gl's Earth has radius 100)
const D2R = Math.PI / 180;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WIND = [['north', 0], ['north-east', 45], ['east', 90], ['south-east', 135], ['south', 180], ['south-west', 225], ['west', 270], ['north-west', 315]];

export const st = {
  mode: 'nuke',
  nuke: { preset: 'littleboy', kt: 15, burst: 'air', hob: 600, windKmh: 24, windFrom: 270, fission: 0.5 },
  rock: { preset: 'tunguska', d: 60, rho: 3000, v: 15, angle: 45, water: false, depth: 3700, autoWater: true },
  at: null, place: '', fx: null, cas: null, phase: 'idle', t0: 0, scene: null, tilted: false, runs: 0,
};
let X = null; let cities = null; let land = null; let observer = null; let raf = 0;

// ------------------------------------------------------------------ the panel
export async function openImpact(x, mode, at) {
  X = x; if (mode === 'nuke' || mode === 'rock') st.mode = mode;
  cities ??= getLocal('data/cities.json').then((d) => d.rows).catch(() => []);
  land ??= getLocal('data/countries.geojson').then(indexLand).catch(() => null);
  render();
  setTap(true);
  if (at && Number.isFinite(at.lat) && Number.isFinite(at.lng)) tap(at.lat, at.lng); // v2.91 a link with a place: ground zero there
  if (!observer) {
    observer = new MutationObserver(() => { if (X.state.groundTap === tap && !X.shell.isOpen('tool:impact')) setTap(false); });
    const title = document.getElementById('drawer-title'); if (title) observer.observe(title, { childList: true, characterData: true, subtree: true });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
}
function setTap(on) { X.state.groundTap = on ? tap : null; const el = document.querySelector('#globe'); if (el) el.style.cursor = on ? 'crosshair' : ''; }
async function tap(lat, lng) {
  st.at = { lat, lng }; st.place = await placeWords(lat, lng);
  if (st.rock.autoWater) { const L = await land; st.rock.water = L ? !onLand(L, lat, lng) : false; }
  marker(); await compute(); render();
}

function render() {
  const n = st.nuke; const r = st.rock; const nuke = st.mode === 'nuke';
  const opt = (list, cur) => list.map((p) => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const where = st.at ? `<p class="im-at"><b>Ground zero:</b> ${esc(st.place || `${st.at.lat.toFixed(2)}, ${st.at.lng.toFixed(2)}`)}${!nuke ? ` <span class="im-tag">${r.water ? 'ocean' : 'land'}</span>` : ''}</p>` : '<p class="im-at im-hint">Click anywhere on the globe to choose ground zero.</p><p class="row"><button class="btn ghost" type="button" data-im-here="1">Use the middle of the view</button></p>'; // v2.91 no tap needed (phones)
  const controls = nuke ? `
    <label class="im-row">Weapon <select data-im="preset">${opt(M.WEAPONS, n.preset)}<option value="custom" ${n.preset === 'custom' ? 'selected' : ''}>Custom</option></select></label>
    <label class="im-row">Yield <input type="range" min="0" max="1000" step="1" value="${M.sliderFromKt(n.kt)}" data-im="kt" aria-valuetext="${esc(M.fmtEnergy(n.kt))}"><output data-im-out="kt">${esc(M.fmtEnergy(n.kt))}</output></label>
    <div class="im-row"><span>Burst</span><div class="seg" role="radiogroup" aria-label="Burst">${[['air', 'In the air'], ['surface', 'On the ground']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${n.burst === k}" data-im-burst="${k}">${l}</button>`).join('')}</div></div>
    ${n.burst === 'surface' ? `<label class="im-row">Wind from <select data-im="windFrom">${WIND.map(([w, d]) => `<option value="${d}" ${d === n.windFrom ? 'selected' : ''}>${w}</option>`).join('')}</select></label>
    <label class="im-row">Wind speed <input type="range" min="5" max="100" step="1" value="${n.windKmh}" data-im="windKmh"><output data-im-out="windKmh">${n.windKmh} km/h</output></label>` : ''}` : `
    <label class="im-row">Object <select data-im="preset">${opt(M.ROCKS, r.preset)}<option value="custom" ${r.preset === 'custom' ? 'selected' : ''}>Custom</option></select></label>
    <label class="im-row">Size <input type="range" min="0" max="1000" step="1" value="${Math.round(((Math.log10(r.d)) / 4.3) * 1000)}" data-im="d"><output data-im-out="d">${M.fmtLen(r.d)}</output></label>
    <label class="im-row">Made of <select data-im="rho">${M.DENSITIES.map(([nm, v]) => `<option value="${v}" ${v === r.rho ? 'selected' : ''}>${nm}</option>`).join('')}${M.DENSITIES.some(([, v]) => v === r.rho) ? '' : `<option value="${r.rho}" selected>${r.rho.toLocaleString('en')} kg/m³</option>`}</select></label>
    <label class="im-row">Speed <input type="range" min="11" max="72" step="0.5" value="${r.v}" data-im="v"><output data-im-out="v">${r.v} km/s</output></label>
    <label class="im-row">Angle <input type="range" min="5" max="90" step="1" value="${r.angle}" data-im="angle"><output data-im-out="angle">${r.angle}° from flat</output></label>
    <div class="im-row"><span>Lands in</span><div class="seg" role="radiogroup" aria-label="Lands in">${[['land', 'Ground'], ['water', 'Ocean']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${(k === 'water') === !!r.water}" data-im-water="${k}">${l}</button>`).join('')}</div></div>
    ${r.water ? `<label class="im-row">Ocean depth <input type="range" min="100" max="8000" step="100" value="${r.depth}" data-im="depth"><output data-im-out="depth">${M.fmtLen(r.depth)}</output></label>` : ''}`;
  const presetNote = (nuke ? M.WEAPONS.find((p) => p.id === n.preset) : M.ROCKS.find((p) => p.id === r.preset))?.note;
  X.shell.show('tools', 'Impact simulator', `
    <p class="im-edu" role="note"><b>Educational simulation.</b> Rough estimates from public physics; not a forecast of any real event.</p>
    <div class="seg im-mode" role="radiogroup" aria-label="What to simulate">${[['nuke', 'Nuclear'], ['rock', 'Asteroid']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${st.mode === k}" data-im-mode="${k}">${l}</button>`).join('')}</div>
    <div class="im-form">${controls}</div>
    ${presetNote ? `<p class="muted im-note">${esc(presetNote)}</p>` : ''}
    ${where}
    <p class="row"><button class="btn im-go" type="button" data-im-go="1" ${st.at ? '' : 'disabled'}>${nuke ? 'Detonate' : 'Launch'}</button>${st.at ? '<button class="btn ghost" type="button" data-im-clear="1">Clear</button>' : ''}</p>
    <div id="im-out" aria-live="polite">${results()}</div>
    <details class="im-how"><summary>How it works and the sources</summary>
      <p>Blast distances scale with the cube root of the energy from a one-kiloton reference curve; heat follows the fireball's light thinning out with distance and haze; people are spread around each city centre and counted by how hard the blast hits them. ${nuke ? 'Fallout is an idealised plume drawn along the wind; real fallout follows the winds at every height and rain brings it down in hot spots.' : 'The asteroid slows and heats in the air; if the air pressure on its face beats its strength, it breaks up, spreads like a pancake and may burst in the sky before it reaches the ground.'}</p>
      <ul class="im-refs"><li>Glasstone, S., &amp; Dolan, P. J. (1977). <i>The effects of nuclear weapons</i> (3rd ed.). US Department of Defense and Energy Research and Development Administration.</li><li>Collins, G. S., Melosh, H. J., &amp; Marcus, R. A. (2005). Earth Impact Effects Program. <i>Meteoritics &amp; Planetary Science, 40</i>(6), 817–840.</li><li>Office of Technology Assessment. (1979). <i>The effects of nuclear war</i>. US Congress.</li><li>Clark, C. (1951). Urban population densities. <i>Journal of the Royal Statistical Society A, 114</i>(4), 490–496.</li></ul>
      <p class="muted">Every number and assumption is listed in docs/ASSUMPTIONS.md (v2.51). Inspired by tools such as NUKEMAP and Impact: Earth!; this is our own code.</p></details>
    <p class="row"><button class="btn ghost" data-wc-back="1">Back</button></p>`, 'tool:impact');
}

function ringList(fx) {
  return `<ul class="im-rings">${fx.rings.map((g) => `<li><details><summary><i style="background:${g.color}"></i><span>${esc(g.label)}</span><b>${M.fmtKm(g.km)}</b></summary><p>${esc(g.what)} Radius ${M.fmtKm(g.km)}, area ${areaWords(g.km)}.</p></details></li>`).join('')}
    ${(fx.fallout ?? []).map((p) => `<li><details><summary><i style="background:${p.color}"></i><span>Fallout, ${esc(p.label)}</span><b>${M.fmtKm(p.lengthKm)}</b></summary><p>${p.dose >= 1000 ? 'A deadly dose within hours outdoors.' : p.dose >= 100 ? 'Radiation sickness within a day outdoors; shelter indoors.' : 'Shelter indoors for days; the dose builds up.'} Reaches about ${M.fmtKm(p.lengthKm)} downwind and ${M.fmtKm(p.widthKm)} across.</p></details></li>`).join('')}</ul>`;
}
const areaWords = (km) => { const a = Math.PI * km * km; return a < 1 ? `${Math.round(a * 100)} hectares` : `${(+a.toPrecision(2)).toLocaleString('en')} km²`; };

function results() {
  const fx = st.fx; if (!fx || !st.at) return '';
  const c = st.cas;
  const people = c ? `<div class="im-cas"><div><b>${M.fmtPeople(c.dead)}</b><span>estimated deaths</span></div><div><b>${M.fmtPeople(c.hurt)}</b><span>estimated injuries</span></div></div>
    ${c.cities.length ? `<p class="muted im-cities">Worst hit: ${c.cities.map((x) => `${esc(x.name)} (${M.fmtPeople(x.dead + x.hurt)} killed or hurt)`).join(', ')}.</p>` : '<p class="muted im-cities">No large town inside the damage rings.</p>'}` : '';
  if (fx.kind === 'nuke') {
    return `<div class="im-head"><b>${esc(M.fmtEnergy(fx.kt))}</b><span>${fx.hiroshimas >= 1.5 ? `${(+fx.hiroshimas.toPrecision(2)).toLocaleString('en')} × Hiroshima` : fx.hiroshimas >= 0.67 ? 'about the Hiroshima bomb' : `${+(fx.hiroshimas * 100).toPrecision(2)} % of Hiroshima`}</span></div>
      ${people}${ringList(fx)}
      <p class="muted im-extra">Mushroom cloud rises to about ${Math.round(fx.cloud.topKm)} km.${fx.crater ? ` Crater about ${M.fmtLen(fx.crater)} across.` : ` Burst ${M.fmtLen(fx.hob)} up: no crater and little fallout.`}</p>`;
  }
  const how = fx.burstKm != null ? `It breaks up ${Math.round(fx.breakupKm)} km up and bursts ${fx.burstKm >= 1 ? `${fx.burstKm.toFixed(1)} km` : M.fmtLen(fx.burstKm * 1000)} above the ground.`
    : fx.breakupKm != null ? `It breaks up ${Math.round(fx.breakupKm)} km up but the pieces still hit at ${fx.impactKms.toFixed(1)} km/s.` : `It stays whole and hits at ${fx.impactKms.toFixed(1)} km/s.`;
  const crater = fx.crater ? ` A crater ${M.fmtLen(fx.crater.diameter)} wide and ${M.fmtLen(fx.crater.depth)} deep.` : fx.tsunami ? ' The sea swallows the blow: no crater on the sea floor.' : '';
  const quake = fx.magnitude != null ? ` The ground shakes like a magnitude ${fx.magnitude.toFixed(1)} earthquake.` : '';
  const wave = fx.tsunami ? ` Waves about ${M.fmtLen(fx.wave100)} high 100 km away and ${M.fmtLen(fx.wave1000)} at 1,000 km.` : '';
  return `<div class="im-head"><b>${esc(M.fmtEnergy(fx.kt))}</b><span>${(+fx.hiroshimas.toPrecision(2)).toLocaleString('en')} × Hiroshima</span></div>
    <p class="im-story">${how}${crater}${quake}${wave}</p>
    ${people}${ringList(fx)}
    <p class="muted im-extra">Something this big hits the Earth ${M.fmtYears(fx.everyYears)} on average.</p>`;
}

async function compute() {
  if (!st.at) { st.fx = null; st.cas = null; return; }
  st.fx = st.mode === 'nuke' ? M.nukeEffects(st.nuke) : M.asteroidEffects(st.rock);
  const rows = await cities; st.cas = rows?.length ? M.casualties(st.at.lat, st.at.lng, st.fx, rows) : null;
}
async function refresh() {
  await compute(); const out = document.querySelector('#im-out'); if (out) out.innerHTML = results();
  if (st.scene && st.phase !== 'idle') { drawRings(1e9); }
}

// ------------------------------------------------------------------ controls
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-im-mode],[data-im-burst],[data-im-water],[data-im-go],[data-im-clear],[data-im-here]'); if (!t || !X) return;
    if (t.dataset.imMode) { st.mode = t.dataset.imMode; clearScene(); compute().then(render); }
    else if (t.dataset.imBurst) { st.nuke.burst = t.dataset.imBurst; st.nuke.preset = 'custom'; st.nuke.hob = undefined; compute().then(render); }
    else if (t.dataset.imWater) { st.rock.water = t.dataset.imWater === 'water'; st.rock.autoWater = false; compute().then(render); }
    else if (t.dataset.imGo) go();
    else if (t.dataset.imHere) { const p = X.state.pov; tap(p.lat, p.lng); }
    else if (t.dataset.imClear) { clearScene(); st.at = null; st.fx = null; st.cas = null; render(); }
  });
  const onInput = (e) => {
    const t = e.target.closest?.('[data-im]'); if (!t || !X) return; const k = t.dataset.im; const v = +t.value; const n = st.nuke; const r = st.rock;
    if (k === 'preset') {
      if (st.mode === 'nuke') { const p = M.WEAPONS.find((w) => w.id === t.value); n.preset = t.value; if (p) Object.assign(n, { kt: p.kt, burst: p.burst, hob: p.hob }); }
      else { const p = M.ROCKS.find((w) => w.id === t.value); r.preset = t.value; if (p) Object.assign(r, { d: p.d, rho: p.rho, v: p.v, angle: p.angle }); }
      compute().then(render); return;
    }
    if (k === 'kt') { n.kt = +M.ktFromSlider(v).toPrecision(2); n.preset = 'custom'; n.hob = undefined; }
    else if (k === 'windFrom' || k === 'windKmh') n[k] = v;
    else if (k === 'd') { r.d = +(10 ** ((v / 1000) * 4.3)).toPrecision(2); r.preset = 'custom'; }
    else if (k === 'rho') { r.rho = v; r.preset = 'custom'; }
    else if (k === 'v' || k === 'angle' || k === 'depth') { r[k] = v; if (k !== 'depth') r.preset = 'custom'; }
    const o = document.querySelector(`[data-im-out="${k}"]`);
    if (o) o.textContent = k === 'kt' ? M.fmtEnergy(n.kt) : k === 'd' ? M.fmtLen(r.d) : k === 'v' ? `${r.v} km/s` : k === 'angle' ? `${r.angle}° from flat` : k === 'depth' ? M.fmtLen(r.depth) : k === 'windKmh' ? `${n.windKmh} km/h` : '';
    if (t.type === 'range') t.setAttribute('aria-valuetext', o?.textContent ?? '');
    const sel = document.querySelector('[data-im="preset"]'); if (sel && k !== 'depth' && k !== 'windFrom' && k !== 'windKmh') sel.value = 'custom';
    clearTimeout(onInput.t); onInput.t = setTimeout(refresh, e.type === 'change' ? 0 : 120);
  };
  document.addEventListener('input', onInput); document.addEventListener('change', (e) => { if (e.target.closest?.('select[data-im]')) onInput(e); });
}

// ------------------------------------------------------------------ land or sea, and the place's name
async function placeWords(lat, lng) {
  const rows = await cities; let best = null; let bk = 80;
  for (const r of rows ?? []) { if (Math.abs(r[1] - lat) > 1) continue; const k = M.gcKm(lat, lng, r[1], r[2]); if (k < bk) { bk = k; best = r; } }
  const L = await land; const c = L ? countryOf(L, lat, lng) : null;
  if (best) return `${bk < 12 ? '' : `${Math.round(bk)} km from `}${best[0]}${c && c !== best[0] ? `, ${c}` : ''}`;
  return c ?? (L ? 'open ocean' : `${lat.toFixed(2)}, ${lng.toFixed(2)}`);
}
function indexLand(g) {
  return g.features.filter((f) => f.geometry).map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return polys.map((p) => { const name = f.properties?.name; let a = 180; let b = -180; let c = 90; let d = -90; for (const [x, y] of p[0]) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return { box: [a, b, c, d], rings: p, name }; });
  }).flat();
}
const inRing = (ring, x, y) => { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i]; const [xj, yj] = ring[j]; if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; } return inside; };
export const onLand = (L, lat, lng) => !!countryOf(L, lat, lng);
export function countryOf(L, lat, lng) { for (const p of L) { const [a, b, c, d] = p.box; if (lng < a || lng > b || lat < c || lat > d) continue; if (inRing(p.rings[0], lng, lat) && !p.rings.slice(1).some((h) => inRing(h, lng, lat))) return p.name || 'land'; } return null; }

// ------------------------------------------------------------------ on the globe
const ALT = 0.00006; // caps float 0.4 km over the ground so they never sink into it
function cap(pts, color, opacity, centre) {
  const { globe } = X; const pos = []; const c = globe.getCoords(centre[0], centre[1], ALT);
  for (let i = 0; i + 1 < pts.length; i++) { const a = globe.getCoords(pts[i][0], pts[i][1], ALT); const b = globe.getCoords(pts[i + 1][0], pts[i + 1][1], ALT); pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const lp = []; for (const p of pts) { const a = globe.getCoords(p[0], p[1], ALT * 1.2); lp.push(a.x, a.y, a.z); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }));
  const grp = new THREE.Group(); grp.add(fill, line); grp.userData = { fill, line, opacity }; fill.renderOrder = 30; line.renderOrder = 31; // after the imagery tiles, which are drawn in the transparent pass too grp.raycast = () => {}; fill.raycast = () => {}; line.raycast = () => {};
  return grp;
}
function frame(lat, lng) {
  // a local frame at ground zero, in kilometres: x east, y up, z south (three.js right-handed)
  const { globe } = X; const p = globe.getCoords(lat, lng, 0); const up = new THREE.Vector3(p.x, p.y, p.z).normalize();
  const n = globe.getCoords(lat + 0.01, lng, 0); const north = new THREE.Vector3(n.x - p.x, n.y - p.y, n.z - p.z); north.addScaledVector(up, -north.dot(up)).normalize();
  const east = new THREE.Vector3().crossVectors(north, up).normalize();
  const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.matrixAutoUpdate = true;
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, north.clone().negate())); g.scale.setScalar(KM);
  return g;
}
function marker() {
  ensureScene(); const s = st.scene; if (s.marker) { s.root.remove(s.marker); dispose(s.marker); }
  const fx = st.mode === 'nuke' ? M.nukeEffects(st.nuke) : M.asteroidEffects(st.rock); const km = Math.max(0.5, fx.rings.find((r) => r.id === 'psi5')?.km ?? 1) * 0.25;
  s.marker = cap(M.circle(st.at.lat, st.at.lng, km, 48), 0xffffff, 0.08, [st.at.lat, st.at.lng]); s.root.add(s.marker);
}
function ensureScene() {
  if (st.scene) return st.scene;
  const root = new THREE.Group(); root.name = 'impact-sim'; X.globe.scene().add(root);
  st.scene = { root, rings: [], parts: [], marker: null, local: null, flash: null };
  return st.scene;
}
function dispose(o) { o.traverse?.((c) => { c.geometry?.dispose?.(); if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); }); }); }
export function clearScene() {
  cancelAnimationFrame(raf); raf = 0; st.phase = 'idle';
  const s = st.scene; if (!s) return; X.globe.scene().remove(s.root); dispose(s.root); st.scene = null;
  document.querySelector('.impact-flash')?.remove();
  if (st.tilted) { st.tilted = false; window.gia?.tilt?.(0); }
}

const SOFT_VS = `attribute float aSeed; attribute float aKind; uniform float uT, uTop, uCap, uRise, uCool, uSize, uScale, uSpread, uShape;
  varying float vHeat; varying float vA; varying float vShade; varying float vTone;
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  void main() {
    float s = aSeed; float u = h1(s); float v = h1(s + 1.7); float w = h1(s + 3.1);
    float top = uTop * uRise; float capR = uCap * (0.35 + 0.65 * uRise); vec3 p; float heat;
    if (aKind < 0.5) {            // the cap: a rolling torus with a dome on top
      float ring = u * 6.2832; float roll = v * 6.2832 + uT * 0.35; float r2 = capR * 0.42 * (0.55 + 0.45 * w);
      float R = capR * 0.62;
      p = vec3((R + r2 * cos(roll)) * cos(ring), top - capR * 0.15 + r2 * sin(roll) * 0.8, (R + r2 * cos(roll)) * sin(ring));
      if (w > 0.72) { float rr = capR * 0.55 * sqrt(u); p = vec3(rr * cos(v * 6.2832), top + capR * 0.25 * (1.0 - rr / capR), rr * sin(v * 6.2832)); }
      heat = 1.0 - smoothstep(0.0, 1.0, length(vec2(cos(roll), sin(roll)) * r2) / max(r2, 0.001)) * 0.4;
    } else if (aKind < 1.5 && uShape > 1.5) { // airburst: no stem, a ragged debris cloud hanging where it burst
      float a = u * 6.2832; float rr = capR * 0.9 * sqrt(v); p = vec3(rr * cos(a), top - capR * 0.3 + (w - 0.5) * capR * 0.5, rr * sin(a)); heat = 0.5;
    } else if (aKind < 1.5 && uShape > 0.5) { // crater: the ejecta curtain, an upside-down cone of rock thrown out
      float y = u * top * 0.55; float rr = uCap * 0.18 + y * 0.95 * min(1.0, uRise * 2.0); float a = w * 6.2832 + y * 0.05;
      rr *= 0.9 + 0.1 * v; p = vec3(rr * cos(a), y, rr * sin(a)); heat = 0.35 * (1.0 - y / max(top, 0.001));
    } else if (aKind < 1.5) {     // the stem: a column rising and twisting into the cap
      float y = u * max(top - capR * 0.35, 0.0); float rr = capR * (0.12 + 0.10 * (1.0 - y / max(top, 0.001))) * sqrt(v);
      float a = w * 6.2832 + uT * 0.6 + y * 0.3; p = vec3(rr * cos(a), y, rr * sin(a)); heat = 0.7;
    } else {                      // the base surge: dust rolling out over the ground
      float a = u * 6.2832; float rr = uSpread * (0.3 + 0.7 * sqrt(v)); p = vec3(rr * cos(a), uCap * 0.05 * w, rr * sin(a)); heat = 0.0;
    }
    vTone = 0.75 + 0.5 * h1(s + 5.3); vHeat = heat * (1.0 - uCool); vShade = clamp(p.y / max(uTop, 0.001), 0.0, 1.0);
    vA = aKind > 1.5 ? 0.35 * smoothstep(0.0, 0.2, uSpread / max(uCap, 0.001)) : 0.55;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(uSize * uScale * (aKind < 0.5 ? capR : aKind < 1.5 ? capR * 0.5 : uCap * 0.4) / max(-mv.z, 0.0001), 1.0, 160.0);
    gl_Position = projectionMatrix * mv;
  }`;
const SOFT_FS = `varying float vHeat; varying float vA; varying float vShade; varying float vTone; uniform vec3 uSmoke; uniform float uFade;
  void main() {
    vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.0, r) * vA * uFade;
    vec3 hot = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.85, 0.45), vHeat * vHeat);
    vec3 smoke = uSmoke * (0.45 + 0.7 * vShade) * vTone * (0.8 + 0.45 * (0.5 - d.y));
    gl_FragColor = vec4(mix(smoke, hot, clamp(vHeat * 1.15, 0.0, 1.0)), a);
  }`;
const FIRE_VS = `varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FIRE_FS = `uniform float uT, uHeat, uA; varying vec3 vN; varying vec3 vP;
  float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float n3(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main() {
    float rim = pow(1.0 - abs(vN.z), 1.6); float n = n3(vP * 3.0 + uT * 0.8) * 0.6 + n3(vP * 7.0 - uT) * 0.4;
    vec3 white = vec3(1.0, 0.98, 0.9); vec3 orange = vec3(1.0, 0.45, 0.1); vec3 red = vec3(0.55, 0.08, 0.02);
    vec3 c = mix(mix(red, orange, n), white, clamp(uHeat * (1.2 - rim) + n * 0.15, 0.0, 1.0));
    gl_FragColor = vec4(c, uA * (0.65 + 0.35 * (1.0 - rim)));
  }`;
const SHOCK_FS = `uniform float uA; varying vec3 vN; varying vec3 vP; void main() { float rim = pow(1.0 - abs(vN.z), 2.5); gl_FragColor = vec4(vec3(0.85, 0.93, 1.0), uA * rim); }`;

function buildRings() {
  const s = st.scene; const fx = st.fx; const { lat, lng } = st.at;
  for (const r of s.rings) { s.root.remove(r.obj); dispose(r.obj); } s.rings = [];
  const fills = { fireball: 0.65, crater: 0.85, psi20: 0.5, psi5: 0.38, rad: 0.24, thermal: 0.28, psi1: 0.24, thermal1: 0.14, glass: 0.1 };
  for (const g of fx.rings) { const km = Math.min(g.km, 19000); const obj = cap(M.circle(lat, lng, km, km > 200 ? 180 : 96), new THREE.Color(g.color).getHex(), fills[g.id] ?? 0.15, [lat, lng]); obj.visible = false; s.root.add(obj); s.rings.push({ id: g.id, km, obj, at: 0 }); }
  for (const p of fx.fallout ?? []) { const obj = cap(M.plume(lat, lng, p.bearing, Math.min(p.lengthKm, 8000), p.widthKm, p.upwindKm), new THREE.Color(p.color).getHex(), 0.2, [lat, lng]); obj.visible = false; s.root.add(obj); s.rings.push({ id: `fallout${p.dose}`, km: p.lengthKm, obj, fallout: true }); }
  if (fx.tsunami) {
    for (let i = 0; i < 4; i++) { const obj = cap(M.circle(lat, lng, 1, 120), 0xbfeaff, 0.0, [lat, lng]); obj.children[0].visible = false; obj.visible = false; s.root.add(obj); s.rings.push({ id: `wave${i}`, wave: i, km: 0, obj }); }
  }
}
/** Shows each ring once the shock has reached it (now = seconds since the burst; Infinity draws them all). */
function drawRings(now) {
  const s = st.scene; if (!s || !st.fx) return;
  if (now >= 1e9) buildRings();
  const fx = st.fx; const blast = fx.rings.filter((r) => !['crater', 'fireball', 'rad', 'thermal', 'thermal1'].includes(r.id)); const far = Math.max(...blast.map((r) => r.km), 0.1);
  const SHOCK = 4.5; const nuke = fx.kind === 'nuke';
  for (const r of s.rings) {
    let when; if (r.fallout) when = 7.5; else if (r.wave != null) when = 2 + r.wave * 1.2; else if (['fireball', 'crater'].includes(r.id)) when = 0.15; else if (['thermal', 'thermal1', 'rad'].includes(r.id)) when = 0.3; else when = 0.3 + SHOCK * Math.sqrt(r.km / far);
    const k = Math.max(0, Math.min(1, (now - when) / 0.8));
    r.obj.visible = k > 0;
    if (r.wave != null) { // ocean waves: rings running outwards for ever, fading as they go
      const span = 9; const age = ((now - when) % span) / span; const km = 30 + age * Math.min(3000, (fx.tsunami.rimWaveM > 0 ? 3000 : 300));
      if (k > 0 && Math.abs(km - r.km) > 2) { const pts = M.circle(st.at.lat, st.at.lng, km, 120); const pos = r.obj.userData.line.geometry.attributes.position; for (let i = 0; i < pts.length; i++) { const a = X.globe.getCoords(pts[i][0], pts[i][1], ALT * 1.2); pos.setXYZ(i, a.x, a.y, a.z); } pos.needsUpdate = true; r.km = km; }
      r.obj.userData.line.material.opacity = k * (1 - age) * 0.9; continue;
    }
    r.obj.userData.fill.material.opacity = r.obj.userData.opacity * k * (r.fallout ? Math.min(1, (now - when) / 4) : 1);
    if (r.fallout && now < when + 4) { const sc = Math.max(0.02, (now - when) / 4); r.obj.scale.setScalar(1); r.obj.userData.fill.material.opacity *= sc; }
    void nuke;
  }
}

/** Run the simulation at the chosen spot: fly there, tilt, then play the burst. */
export async function go(opts = {}) {
  if (!st.at || !X) return; await compute(); clearScene(); ensureScene(); st.runs++;
  const fx = st.fx; const { lat, lng } = st.at; const instant = opts.instant || X.reduceMotion;
  const visKm = Math.max(fx.rings.find((r) => r.id === 'psi1')?.km ?? 1, fx.kind === 'nuke' ? fx.cloud.topKm * 1.6 : 1, 2);
  const alt = Math.min(1.6, Math.max(0.006, (visKm * 3.4) / 6371));
  X.globe.pointOfView({ lat, lng, altitude: alt }, instant ? 0 : 1800); st.visKm = visKm;
  buildRings();
  const s = st.scene; const local = frame(lat, lng); s.root.add(local); s.local = local;
  if (fx.kind === 'nuke' || fx.burstKm != null || fx.groundJoules > 0) buildBurst(local, fx);
  if (fx.kind === 'rock') buildMeteor(local, fx);
  out(`${fx.kind === 'nuke' ? 'Detonating' : 'Incoming'}…`);
  X.globe.resumeAnimation?.();
  const start = () => {
    st.t0 = performance.now(); st.phase = 'run';
    if (!instant && alt <= 0.045 && !opts.noTilt && window.gia?.tilt) { st.tilted = true; window.gia.tilt(50); }
    const loop = () => { if (st.phase === 'idle') return; tick(instant ? 60 : (performance.now() - st.t0) / 1000); raf = requestAnimationFrame(loop); };
    loop();
  };
  if (instant) start(); else setTimeout(start, 1900);
  return fx;
}
function out(msg) { const o = document.querySelector('.im-go'); if (o) o.textContent = msg; setTimeout(() => { const b = document.querySelector('.im-go'); if (b) b.textContent = st.mode === 'nuke' ? 'Detonate again' : 'Launch again'; }, 4000); }

function buildBurst(local, fx) {
  const s = st.scene; const nuke = fx.kind === 'nuke';
  const fbKm = fx.rings.find((r) => r.id === 'fireball')?.km ?? 0.2; const hobKm = nuke ? fx.hob / 1000 : (fx.burstKm ?? 0);
  // the fireball
  const fire = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uHeat: { value: 1 }, uA: { value: 1 } }, vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  fire.position.y = Math.max(hobKm, fbKm * 0.3); fire.scale.setScalar(0.001); fire.renderOrder = 42; local.add(fire);
  // the shock wave: a thin glassy dome spreading out
  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.6 } }, vertexShader: FIRE_VS, fragmentShader: SHOCK_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  shock.scale.setScalar(0.001); shock.renderOrder = 41; local.add(shock);
  // the mushroom cloud (nuclear) or the dust column (asteroid), as soft particles
  const air = !nuke && fx.burstKm != null; const ckt = Math.cbrt(fx.kt);
  const topKm = nuke ? fx.cloud.topKm : air ? fx.burstKm + ckt * 0.3 : Math.min(60, Math.max(2, ckt * 1.2));
  const capKm = nuke ? fx.cloud.radiusKm : air ? Math.max(0.5, ckt * 0.6) : topKm * 0.4;
  const perf = window.gia?.state?.perf?.label ?? ''; const N = perf === 'Fast' ? 900 : 2400;
  const seed = new Float32Array(N); const kind = new Float32Array(N); const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { seed[i] = i * 1.618 + 0.3; kind[i] = i < N * 0.55 ? 0 : i < N * 0.8 ? 1 : 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const smoke = fx.tsunami ? new THREE.Color(0.9, 0.93, 0.97) : nuke && fx.air ? new THREE.Color(0.82, 0.78, 0.74) : new THREE.Color(0.62, 0.53, 0.45); // steam over the sea
  const cloud = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTop: { value: topKm }, uCap: { value: capKm }, uRise: { value: 0 }, uCool: { value: 0 }, uSize: { value: 0.9 }, uScale: { value: 600 }, uSpread: { value: 0 }, uSmoke: { value: smoke }, uFade: { value: 1 }, uShape: { value: nuke ? 0 : fx.burstKm != null ? 2 : 1 } }, vertexShader: SOFT_VS, fragmentShader: SOFT_FS, transparent: true, depthWrite: false }));
  cloud.frustumCulled = false; cloud.renderOrder = 43; cloud.visible = false; local.add(cloud);
  s.parts.push({ fire, shock, cloud, fbKm, hobKm, topKm, capKm, far: Math.max(...fx.rings.filter((r) => /^psi/.test(r.id)).map((r) => r.km), fbKm * 3) });
}
function buildMeteor(local, fx) {
  const s = st.scene; const th = st.rock.angle * D2R; const az = 60 * D2R; // it comes in from the north-east, bearing 60°
  const dir = new THREE.Vector3(-Math.sin(az) * Math.cos(th), -Math.sin(th), Math.cos(az) * Math.cos(th)).normalize(); // travel direction (x east, z south)
  const endY = fx.burstKm ?? 0; const startY = Math.max(endY + 10, Math.min(140, (st.visKm ?? 50) * 1.1)); const len = (startY - endY) / Math.sin(th);
  // the real entry starts ~100 km up; the track is shortened to stay in view
  const end = new THREE.Vector3(0, endY, 0); const startP = end.clone().addScaledVector(dir, -len);
  const sizeKm = Math.max(st.rock.d / 1000 * 3, Math.min(6, (s.parts[0]?.fbKm ?? 1) * 0.6), (st.visKm ?? 20) * 0.012);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uHeat: { value: 1 }, uA: { value: 1 } }, vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  head.scale.setScalar(sizeKm); head.position.copy(startP); head.renderOrder = 44; local.add(head);
  const TN = 64; const tp = new Float32Array(TN * 3); const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, depthWrite: false })); trail.frustumCulled = false; trail.renderOrder = 44; local.add(trail);
  s.meteor = { head, trail, startP, end, sizeKm, TN, arrive: 2.6 };
}

function tick(t) {
  const s = st.scene; if (!s) return; const fx = st.fx;
  let t0 = 0; // the burst happens at t0
  if (s.meteor) {
    const m = s.meteor; t0 = m.arrive; const k = Math.min(1, t / m.arrive); const e = k * k * (3 - 2 * k) * 0.2 + k * 0.8;
    m.head.position.lerpVectors(m.startP, m.end, e); m.head.visible = t < m.arrive; m.head.material.uniforms.uT.value = t;
    const tp = m.trail.geometry.attributes.position; for (let i = 0; i < m.TN; i++) { const q = Math.max(0, e - (i / m.TN) * 0.45); const p = new THREE.Vector3().lerpVectors(m.startP, m.end, q); tp.setXYZ(i, p.x, p.y, p.z); } tp.needsUpdate = true;
    m.trail.material.opacity = t < m.arrive ? 0.9 : Math.max(0, 0.9 - (t - m.arrive) * 0.15);
  }
  const b = t - t0; // seconds since the burst
  if (b >= 0 && !s.flashed) { s.flashed = true; flash(); }
  drawRings(b < 0 ? -1 : b);
  for (const p of s.parts) {
    const fire = p.fire; const u = fire.material.uniforms; u.uT.value = t;
    if (b < 0) { fire.visible = false; p.shock.visible = false; continue; }
    fire.visible = true;
    const grow = Math.min(1, b / 0.7); const rise = Math.max(0, Math.min(1, (b - 0.8) / 6)); const ease = 1 - (1 - rise) ** 2.2;
    fire.scale.setScalar(p.fbKm * (0.2 + 0.8 * Math.sqrt(grow)) * (1 - 0.5 * ease) + p.capKm * 0.35 * ease);
    fire.position.y = Math.max(p.hobKm, p.fbKm * 0.6) + (p.topKm - p.capKm * 0.2 - Math.max(p.hobKm, p.fbKm)) * ease;
    u.uHeat.value = Math.max(0, 1 - b / 2.5); u.uA.value = Math.max(0, 1 - Math.max(0, b - 2) / 5);
    const sh = Math.min(1, b / 5.2); p.shock.visible = sh < 1; p.shock.scale.setScalar(Math.max(0.01, p.far * Math.sqrt(sh))); p.shock.material.uniforms.uA.value = 0.55 * (1 - sh);
    const cu = p.cloud.material.uniforms; p.cloud.visible = b > 0.6; cu.uT.value = t; cu.uRise.value = ease; cu.uCool.value = Math.min(1, b / 9);
    cu.uFade.value = 1 - 0.65 * Math.min(1, Math.max(0, (b - 12) / 5)); // the cloud thins and drifts, so the rings below show
    cu.uSpread.value = Math.min(1, b / 6) * Math.min(p.far * 0.35, p.capKm * 2.2);
    cu.uScale.value = X.globe.renderer().domElement.clientHeight / (2 * Math.tan((X.globe.camera().fov * D2R) / 2)) * KM;
  }
}
function flash() {
  if (X.reduceMotion) return; const f = document.createElement('div'); f.className = 'impact-flash'; f.setAttribute('aria-hidden', 'true'); document.body.append(f);
  setTimeout(() => f.remove(), 1600);
}

/** For tests and tinkering: what is on the globe now. */
export function stats() {
  const s = st.scene; return { phase: st.phase, at: st.at, mode: st.mode, rings: s ? s.rings.filter((r) => r.obj.visible).map((r) => r.id) : [], cloud: !!s?.parts?.[0]?.cloud?.visible, meteor: !!s?.meteor, fx: st.fx && { kind: st.fx.kind, kt: st.fx.kt, rings: st.fx.rings.map((r) => [r.id, r.km]), burstKm: st.fx.burstKm ?? null, crater: st.fx.crater ?? null, fallout: (st.fx.fallout ?? []).length, tsunami: !!st.fx.tsunami }, cas: st.cas && { dead: st.cas.dead, hurt: st.cas.hurt } };
}
/** For tests: choose ground zero without a mouse click. */
export const place = (lat, lng) => tap(lat, lng);
