// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.79: the city model. A square of the city, 500 m to 2 km a side, lifted out of the map
// as a solid block you can walk round, like an architect's model on a table (after the "cut-out" in Osiris,
// simplifaisoul/osiris, MIT). Everything in it is real data except the facades:
//   • the ground is the real terrain (Terrain Tiles heights) with the real aerial photograph draped over it (Esri World
//     Imagery), so every road, square, roof and tree is where it is;
//   • every building stands up at its mapped height (OpenStreetMap), with its parts (towers, spires, domes), its
//     courtyards and its mapped colours (world.js), sitting on the slope it is built on;
//   • it is lit by the real Sun for the place and the time you pick, so the buildings throw their shadows across the
//     ground and each other; after sunset the windows light up;
//   • the sides of the block are cut earth, and the names of the tallest and best-known buildings stand over them.
// Drag to walk round it, right-drag (or Shift + drag) to slide it, scroll or pinch to come closer; click a building for
// what is known about it. Loaded the first time the city model is opened (city bar, What's new), so it costs nothing
// at start-up.
import { THREE } from '../vendor/vendor.min.mjs';
import { buildWorld, aerialPhoto, buildingItems, centroid, WORLD_GLSL } from './world.js';
import { elevationGrid, toLocal, toLatLng } from './landscape.js';
import { getFeed } from './feeds.js';
import { solarElevation, subsolarPoint, bearingDeg } from './astro.js';
import { sunVector } from './hillmath.js';

const D = Math.PI / 180;
export const SIZES = [[500, '500 m'], [1000, '1 km'], [2000, '2 km']];
export const RELIEF = [1, 2, 3];
const PHOTO = (x, y, z) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });

// ------------------------------------------------------------------ pure helpers (tested in test_v279.py)
/** Local sun time (minutes after midnight, 0 to 1439) at a longitude for a moment: the Sun is due south near 12:00. */
export function sunMinutes(lng, date) { const m = date.getUTCHours() * 60 + date.getUTCMinutes() + lng * 4; return ((Math.round(m) % 1440) + 1440) % 1440; }
/** The moment on the same UTC day as `date` when the local sun time at `lng` is `minutes`. */
export function atSunMinutes(lng, date, minutes) { const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); return new Date(d.getTime() + (minutes - lng * 4) * 60_000); }
/** "14:05" */
export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min) % 60).padStart(2, '0')}`;
/** Is a point (local metres) on the block of `half` metres either side of the centre? */
export const onBlock = (x, y, half) => Math.abs(x) <= half && Math.abs(y) <= half;
/** The Overpass question for a block: buildings, their parts, building relations, trees, and parks and woods (for their trees). */
export function modelQuery(lat, lng, half) {
  const r = Math.round(half * 1.45); const ll = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  return `[out:json][timeout:30];(way["building"](around:${r},${ll});way["building:part"](around:${r},${ll});relation["building"](around:${r},${ll});relation["building:part"](around:${r},${ll}););out tags geom 9000;`
    + `(way["leisure"~"^(park|garden)$"](around:${r},${ll});way["landuse"~"^(grass|forest|village_green|cemetery)$"](around:${r},${ll});way["natural"~"^(wood|scrub)$"](around:${r},${ll}););out tags geom 600;node["natural"="tree"](around:${r},${ll});out 5000;`;
}
/** The elements whose middle is on the block (buildings and trees); parks and woods are kept whole (their trees are clipped later). */
export function onBlockOnly(elements, lat, lng, half) {
  return (elements ?? []).filter((el) => {
    const t = el.tags ?? {};
    if (el.type === 'node') { const [x, y] = toLocal(lat, lng, el.lat, el.lon); return onBlock(x, y, half); }
    if (!(t.building || t['building:part'])) return true;
    const pts = el.type === 'way' ? el.geometry : (el.members ?? []).filter((m) => m.role !== 'inner').flatMap((m) => m.geometry ?? []);
    if (!pts?.length) return false;
    // the whole footprint on the block (a model's edge cuts no building in half; one that crosses it is left off)
    return pts.every((g) => { const [x, y] = toLocal(lat, lng, g.lat, g.lon); return onBlock(x, y, half + 1); });
  });
}
/** How a building's height is known, in words. */
export function heightWords(m) {
  const h = m.h - (m.min ?? 0);
  if (m.how === 'mapped') return `${fmt(m.h, m.h < 20 ? 1 : 0)} m, as mapped`;
  if (m.how === 'floors') return `about ${fmt(m.h)} m, from ${fmt(m.levels)} floor${m.levels === 1 ? '' : 's'}`;
  return `about ${fmt(h)} m, typical for its kind (height not mapped)`;
}
const KIND = { yes: 'Building', cathedral: 'Cathedral', church: 'Church', chapel: 'Chapel', mosque: 'Mosque', temple: 'Temple', synagogue: 'Synagogue', apartments: 'Flats', residential: 'Homes', house: 'House', detached: 'House',
  terrace: 'Terraced houses', commercial: 'Commercial building', office: 'Offices', retail: 'Shops', hotel: 'Hotel', industrial: 'Industrial building', warehouse: 'Warehouse', school: 'School', university: 'University building',
  hospital: 'Hospital', train_station: 'Railway station', transportation: 'Transport building', stadium: 'Stadium', museum: 'Museum', government: 'Government building', civic: 'Public building', public: 'Public building',
  tower: 'Tower', castle: 'Castle', palace: 'Palace', parking: 'Car park', garage: 'Garage', roof: 'Roof', bridge: 'Bridge' };
export const kindWord = (k) => KIND[k] ?? (k && k !== 'yes' ? k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Building');
/** The buildings worth a name over them: named, tallest first, at most `max`, not two within `gap` metres. */
export function pickLabels(meta, max = 10, gap = 60) {
  const best = new Map(); // one label per name (a cathedral's parts share it)
  for (let i = 0; i < meta.length; i++) {
    const m = meta[i]; const name = m.name || m.parentName; if (!name) continue;
    const top = m.h; const b = best.get(name);
    if (!b || top > b.h) best.set(name, { i, name, h: top, c: m.c });
  }
  const out = [];
  for (const l of [...best.values()].sort((a, b) => b.h - a.h)) {
    if (out.some((o) => Math.hypot(o.c[0] - l.c[0], o.c[1] - l.c[1]) < gap)) continue;
    out.push(l); if (out.length >= max) break;
  }
  return out;
}

// ------------------------------------------------------------------ shaders
const TOP_VS = `varying vec3 vP; varying vec3 vN; varying vec2 vXY; attribute vec2 aXY;
void main() { vP = position; vN = normal; vXY = aXY; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// the block's top: the aerial photograph (already lit by the Sun on the day it was taken), shaded by the slope against
// the Sun now and darkened where the buildings' shadows fall (the world's shadow map)
const TOP_FS = `${WORLD_GLSL}
varying vec3 vP; varying vec3 vN; varying vec2 vXY; uniform vec3 uPlain;
void main() {
  vec3 n = normalize(vN); vec4 ph = photoAt(vXY); vec3 base = mix(uPlain, ph.rgb, ph.a);
  float up = max(uSun.z, 0.0); float ndl = max(dot(n, uSun), 0.0); float vis = ndl > 0.0 ? sunVis(vP, n) : 1.0;
  float day = smoothstep(-0.05, 0.12, uSun.z);
  float lit = mix(0.42, 1.0, vis) * (0.62 + 0.38 * clamp(ndl / max(up, 0.08), 0.0, 1.6)); // relief and shadows against an even photo
  vec3 c = base * mix(vec3(0.07, 0.085, 0.13), vec3(lit) * mix(vec3(1.0, 0.78, 0.58), vec3(1.0), smoothstep(0.03, 0.35, uSun.z)), day);
  c += base * vec3(1.0, 0.72, 0.42) * 0.10 * uNight * smoothstep(0.35, 0.8, dot(base, vec3(0.33))); // a little city glow off pale streets at night
  gl_FragColor = vec4(haze(c, vP), 1.0);
}`;
const FLOOR_FS = `varying vec3 vP; uniform float uHalf; uniform float uStep; uniform vec3 uLine; uniform float uNight;
void main() {
  vec2 q = abs(vP.xy) - vec2(uHalf); float out_ = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  vec2 g = abs(fract(vP.xy / uStep - 0.5) - 0.5) / fwidth(vP.xy / uStep); float line = 1.0 - min(min(g.x, g.y), 1.0);
  float fade = exp(-max(out_, 0.0) / (uHalf * 1.6));
  float shade = 0.55 * exp(-max(out_, 0.0) / (uHalf * 0.09)); // the block's soft contact shadow on the table
  gl_FragColor = vec4(uLine * line * 0.35 * fade, line * 0.35 * fade * (1.0 - shade)) + vec4(0.0, 0.0, 0.0, shade);
}`;

// ------------------------------------------------------------------ the view
let current = null;
/** The open model's numbers, for tests and the status line; null when none is open. */
export const currentModel = () => current;

/**
 * Opens the city model of the square around (lat, lng). Options: label (place name), size (metres a side), now()
 * (the atlas clock), onClose(). Returns { close(), ready (a promise), stats() } or null without WebGL.
 */
export function openCityModel({ lat, lng, label = 'this place', size = 1000, now = () => new Date(), onClose = () => {} }) {
  current?.close();
  if (!document.querySelector('link[data-citymodel-css]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/citymodel.css', import.meta.url).href; l.dataset.citymodelCss = ''; document.head.append(l); }
  const back = document.activeElement;
  const ov = document.createElement('div'); ov.className = 'cm-overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `City model of ${label}`);
  ov.innerHTML = `<canvas class="cm-canvas" tabindex="0" aria-label="3D model of ${esc(label)}. Drag or use the arrow keys to walk round it, plus and minus to come closer, click a building for its details."></canvas>
    <div class="cm-pins" role="group" aria-label="Named buildings"></div>
    <header class="cm-top">
      <div class="cm-title"><span class="cm-kicker">City model</span><h2>${esc(label)}</h2><p class="cm-sub" aria-live="polite"></p></div>
      <button class="cm-btn cm-x" data-cm="close" aria-label="Close the city model (Esc)" title="Close (Esc)">✕</button>
    </header>
    <ol class="cm-steps" aria-live="polite"><li data-step="ground">Ground heights</li><li data-step="photo">Aerial photograph</li><li data-step="bld">Buildings</li></ol>
    <aside class="cm-card" hidden role="region" aria-label="Building details" aria-live="polite"></aside>
    <div class="cm-bar" role="toolbar" aria-label="City model controls">
      <div class="cm-seg" role="radiogroup" aria-label="Size of the block">${SIZES.map(([m, t]) => `<button role="radio" data-cm-size="${m}" aria-checked="${m === size}" title="A block ${t} a side">${t}</button>`).join('')}</div>
      <div class="cm-seg" role="radiogroup" aria-label="Height of the hills">${RELIEF.map((k) => `<button role="radio" data-cm-relief="${k}" aria-checked="${k === 1}" title="${k === 1 ? 'Hills at their true height' : `Hills drawn ${k} times taller than they are (buildings stay true)`}">${k === 1 ? 'True' : `×${k}`}</button>`).join('')}</div>
      <label class="cm-time" title="Move the Sun through the day: the shadows and, after dark, the windows follow"><span class="cm-sun" aria-hidden="true">☀</span><input type="range" min="0" max="1435" step="5" data-cm="time" aria-label="Time of day (local sun time)" /><output></output></label>
      <button class="cm-btn" data-cm="now" title="The Sun as it is now">Now</button>
      <button class="cm-btn" data-cm="spin" aria-pressed="${!reduceMotion}" title="Turn the model slowly">Turn</button>
      <button class="cm-btn" data-cm="labels" aria-pressed="true" title="Names over the buildings">Names</button>
      <button class="cm-btn" data-cm="save" title="Save this view as a picture">Save picture</button>
    </div>
    <p class="cm-note" role="note"></p>
    <p class="cm-attr">Heights: Terrain Tiles (Mapzen, AWS Open Data) · Imagery © Esri, Maxar, Earthstar Geographics · Buildings © OpenStreetMap contributors</p>`;
  document.body.append(ov);
  const $ = (s) => ov.querySelector(s);
  const canvas = $('canvas'); const sub = $('.cm-sub'); const note = $('.cm-note'); const card = $('.cm-card'); const pinsEl = $('.cm-pins'); const steps = $('.cm-steps');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, logarithmicDepthBuffer: false }); }
  catch { note.textContent = 'The city model needs WebGL, which this browser has switched off.'; $('[data-cm=close]').addEventListener('click', () => { ov.remove(); onClose(); }); return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 16 / 9, 1, 100_000); cam.up.set(0, 0, 1);
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x4a4238, 1.1); hemi.position.set(0, 0, 1); scene.add(hemi);
  const sunL = new THREE.DirectionalLight(0xfff0dc, 1.6); scene.add(sunL);
  const st = { size, half: size / 2, relief: 1, minutes: sunMinutes(lng, now()), live: true, spin: !reduceMotion, labels: true, ready: false, loading: false, sel: -1, err: '', photo: null, grid: null, world: null, minH: 0, ground: 0 };
  const view = { az: -35 * D, el: 38 * D, dist: size * 1.9, tx: 0, ty: 0, tz: 0 };
  let block = null; let floor = null; let worldObj = null; let orig = null; let treeOrig = null; let labels = []; let dirty = true; let raf = 0; let disposed = false; let lastSun = null; let bakes = 0;
  const top = { uniforms: null };

  // ---------------------------------------------------------------- loading
  const step = (id, s) => { const li = steps.querySelector(`[data-step="${id}"]`); if (li) li.dataset.state = s; };
  async function load() {
    st.loading = true; st.ready = false; st.err = ''; steps.hidden = false; for (const id of ['ground', 'photo', 'bld']) step(id, 'wait');
    clear(); card.hidden = true; st.sel = -1;
    const { half } = st; const token = {}; load.token = token;
    const groundP = elevationGrid(lat, lng, half, Math.min(201, Math.max(97, Math.round(half / 6) | 1))).then((g) => { step('ground', 'ok'); return g; }, () => { step('ground', 'fail'); return null; });
    const maxTex = Math.min(renderer.capabilities.maxTextureSize, half > 700 ? 4096 : 2048);
    const photoP = aerialPhoto(lat, lng, half, PHOTO, { size: maxTex, maxTiles: half > 700 ? 160 : 100, maxZ: 19 }).then((p) => { step('photo', p ? 'ok' : 'fail'); return p; }, () => { step('photo', 'fail'); return null; });
    const dataP = getFeed('overpass', `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(modelQuery(lat, lng, half))}`, { ttl: 6 * 3600_000, timeout: 45_000 })
      .then((j) => { step('bld', 'ok'); return j?.elements ?? []; }, (e) => { step('bld', 'fail'); st.err = e?.message ?? 'Overpass did not answer'; return []; });
    const [grid, photo, els] = await Promise.all([groundP, photoP, dataP]);
    if (disposed || load.token !== token) { photo?.texture?.dispose(); return; }
    st.grid = grid; st.photo = photo;
    build(grid, photo, onBlockOnly(els, lat, lng, half));
    st.loading = false; st.ready = true; steps.hidden = true; dirty = true;
  }

  function clear() {
    for (const o of [block, floor]) if (o) { o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); scene.remove(o); }
    if (worldObj) { scene.remove(worldObj.group); worldObj.dispose(); } else st.photo?.texture?.dispose();
    block = floor = worldObj = null; orig = treeOrig = null; labels = []; pinsEl.textContent = ''; lastSun = null;
  }

  const H = (x, y) => (st.grid ? (st.grid.at(x, y) - st.minH) * st.relief : 0);
  function build(grid, photo, els) {
    const { half } = st;
    // the lowest ground on the block is the table top: the block stands its relief above it, on a slab of earth
    if (grid) { let lo = Infinity; let hi = -Infinity; const n = grid.n; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const h = grid.heights[r * n + c]; lo = Math.min(lo, h); hi = Math.max(hi, h); } st.minH = Math.max(-430, lo); st.maxH = hi; } else { st.minH = 0; st.maxH = 0; }
    // ---- the buildings (and trees) from world.js, in the same local metres
    try { worldObj = buildWorld(els, lat, lng, [], { maxTrees: 5000 }); } catch (e) { st.err = `buildings: ${e.message}`; worldObj = null; }
    if (worldObj) {
      for (const name of ['ground', 'shadows', 'tree-shadows', 'lamp-posts', 'lamp-light', 'lamp-heads']) { const o = worldObj.group.getObjectByName(name); if (o) o.visible = false; }
      if (photo) worldObj.setPhoto(photo);
      worldObj.uniforms.uSelC.value.set(getComputedStyle(ov).getPropertyValue('--cm-accent').trim() || '#f2c46d');
      const g = worldObj.buildings?.geometry; if (g) orig = g.attributes.position.array.slice();
      const trees = worldObj.group.getObjectByName('trees'); if (trees) treeOrig = trees.instanceMatrix.array.slice();
      scene.add(worldObj.group);
    }
    // ---- the block: the photographed ground on the real terrain, earth sides, a bright rim
    const n = grid?.n ?? 2; const seg = n - 1; block = new THREE.Group(); block.name = 'block';
    const tg = new THREE.PlaneGeometry(2 * half, 2 * half, seg, seg);
    const xy = new Float32Array(tg.attributes.position.count * 2); for (let i = 0; i < tg.attributes.position.count; i++) { xy[i * 2] = tg.attributes.position.getX(i); xy[i * 2 + 1] = tg.attributes.position.getY(i); }
    tg.setAttribute('aXY', new THREE.BufferAttribute(xy, 2));
    const uniforms = worldObj ? worldObj.uniforms : { uNight: { value: 0 }, uLit: { value: 1 }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.3, 0.3, 0.9) }, uCam: { value: new THREE.Vector3() }, uHaze: { value: 1e6 }, uPhoto: { value: photo?.texture ?? null }, uPhotoOn: { value: photo ? 1 : 0 }, uPhotoHalf: { value: half }, uGreenA: { value: 1 }, uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowMapOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 }, uShadow: { value: 0 } };
    const topMat = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uPlain: { value: new THREE.Color(0.40, 0.44, 0.37) } }, vertexShader: TOP_VS, fragmentShader: TOP_FS });
    top.mat = topMat; top.uniforms = uniforms;
    const surface = new THREE.Mesh(tg, topMat); surface.name = 'surface'; block.add(surface);
    const wallGeo = new THREE.BufferGeometry(); const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true }); const walls = new THREE.Mesh(wallGeo, wallMat); walls.name = 'sides'; block.add(walls);
    const rimMat = new THREE.LineBasicMaterial({ color: new THREE.Color(getComputedStyle(ov).getPropertyValue('--cm-accent').trim() || '#f2c46d'), transparent: true, opacity: 0.9 });
    const rim = new THREE.LineLoop(new THREE.BufferGeometry(), rimMat); rim.name = 'rim'; block.add(rim);
    scene.add(block);
    // ---- the table: a faint grid and the block's soft shadow
    const fg = new THREE.PlaneGeometry(half * 14, half * 14);
    floor = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: { uHalf: { value: half }, uStep: { value: half / 5 }, uLine: { value: new THREE.Color(0.62, 0.72, 0.86) }, uNight: { value: 0 } }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FLOOR_FS, transparent: true, depthWrite: false }));
    floor.name = 'table'; floor.renderOrder = -1; scene.add(floor);
    lift(); placeLabels(); frameView(); describe();
  }

  /** Puts everything on the terrain at the current relief: the block's top and sides, each building on its own ground. */
  function lift() {
    const { half } = st; if (!block) return;
    const thick = Math.max(half * 0.09, (st.maxH - st.minH) * st.relief * 0.25 + half * 0.05);
    const surface = block.getObjectByName('surface'); const p = surface.geometry.attributes.position; const xy = surface.geometry.attributes.aXY;
    for (let i = 0; i < p.count; i++) p.setZ(i, H(xy.getX(i), xy.getY(i)));
    p.needsUpdate = true; surface.geometry.computeVertexNormals(); surface.geometry.computeBoundingSphere();
    // the sides: cut earth, topsoil at the top, then clay, then darker rock, in bands
    const k = 64; const P = []; const C = []; const N = [];
    const bands = [[0, [0.36, 0.27, 0.19]], [0.06, [0.48, 0.38, 0.27]], [0.35, [0.42, 0.36, 0.30]], [0.7, [0.26, 0.24, 0.23]], [1, [0.12, 0.12, 0.13]]];
    const colAt = (f) => { for (let i = 1; i < bands.length; i++) if (f <= bands[i][0]) { const [a, ca] = bands[i - 1]; const [b, cb] = bands[i]; const t = (f - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * t); } return bands.at(-1)[1]; };
    const edges = [[[-half, -half], [half, -half], [0, -1]], [[half, -half], [half, half], [1, 0]], [[half, half], [-half, half], [0, 1]], [[-half, half], [-half, -half], [-1, 0]]];
    const rimPts = [];
    for (const [a, b, nn] of edges) for (let i = 0; i < k; i++) {
      const t0 = i / k; const t1 = (i + 1) / k; const x0 = a[0] + (b[0] - a[0]) * t0; const y0 = a[1] + (b[1] - a[1]) * t0; const x1 = a[0] + (b[0] - a[0]) * t1; const y1 = a[1] + (b[1] - a[1]) * t1;
      const z0 = H(x0, y0); const z1 = H(x1, y1); rimPts.push(x0, y0, z0 + 0.4);
      const fz = [0, 0.06, 0.35, 0.7, 1]; // bands down the side, measured from the top
      for (let j = 0; j < fz.length - 1; j++) {
        const za0 = z0 - (z0 + thick) * fz[j]; const za1 = z1 - (z1 + thick) * fz[j]; const zb0 = z0 - (z0 + thick) * fz[j + 1]; const zb1 = z1 - (z1 + thick) * fz[j + 1];
        const ca = colAt(fz[j]); const cb = colAt(fz[j + 1]);
        P.push(x0, y0, za0, x1, y1, za1, x1, y1, zb1, x0, y0, za0, x1, y1, zb1, x0, y0, zb0); C.push(...ca, ...ca, ...cb, ...ca, ...cb, ...cb);
        for (let q = 0; q < 6; q++) N.push(nn[0], nn[1], 0);
      }
    }
    const walls = block.getObjectByName('sides'); walls.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); walls.geometry.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); walls.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); walls.geometry.computeBoundingSphere();
    const rim = block.getObjectByName('rim'); rim.geometry.setAttribute('position', new THREE.Float32BufferAttribute(rimPts, 3)); rim.geometry.computeBoundingSphere();
    floor.position.z = -thick - 0.5; st.thick = thick;
    // the buildings: each moved up onto the ground under its middle (so roofs stay level), and its foot carried down to
    // the ground at each corner, so on a slope it is dug in on the high side and stands on a plinth on the low side
    const bg = worldObj?.buildings?.geometry;
    if (bg && orig) {
      const pos = bg.attributes.position.array; const id = bg.attributes.aId.array; const fac = bg.attributes.aFac.array; const meta = worldObj.meta;
      const base = meta.map((m) => H(m.c[0], m.c[1]));
      for (let i = 0, v = 0; v < id.length; v++, i += 3) {
        const m = meta[id[v]]; const x = orig[i]; const y = orig[i + 1]; const z = orig[i + 2];
        const foot = fac[v * 4 + 3] < 0.5 && fac[v * 4 + 1] === 0 && !(m.min > 0) && z <= 0.05; // a wall's lowest edge on a building that stands on the ground (not a lift room on its roof)
        pos[i] = x; pos[i + 1] = y; pos[i + 2] = foot ? Math.min(z + base[id[v]], H(x, y) - 0.3) : z + base[id[v]];
      }
      bg.attributes.position.needsUpdate = true; bg.computeBoundingBox(); bg.computeBoundingSphere();
      worldObj.group.userData.base = base;
    }
    const trees = worldObj?.group.getObjectByName('trees');
    if (trees && treeOrig) {
      const a = trees.instanceMatrix.array;
      for (let i = 0; i < trees.count; i++) { const o = i * 16; const x = treeOrig[o + 12]; const y = treeOrig[o + 13]; a.set(treeOrig.subarray(o, o + 16), o); if (!onBlock(x, y, st.half - 2)) { for (let j = 0; j < 12; j++) a[o + j] = 0; } else a[o + 14] = treeOrig[o + 14] + H(x, y); }
      trees.instanceMatrix.needsUpdate = true;
    }
    lastSun = null; dirty = true; // the shadows must be drawn again
  }

  function placeLabels() {
    pinsEl.textContent = ''; labels = [];
    if (!worldObj) return;
    const meta = worldObj.meta; const base = worldObj.group.userData.base ?? [];
    for (const m of meta) if (!m.name && m.part && !m.parentName) { const host = meta.find((o) => !o.part && o.name && Math.hypot(o.c[0] - m.c[0], o.c[1] - m.c[1]) < 80); if (host) m.parentName = host.name; }
    for (const l of pickLabels(meta, st.half > 700 ? 12 : 9)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cm-pin'; b.innerHTML = `<span>${esc(l.name)}</span><i></i>`;
      b.title = `${l.name}: ${fmt(l.h)} m tall`; b.addEventListener('click', () => select(l.i, true));
      pinsEl.append(b); labels.push({ el: b, i: l.i, name: l.name, at: new THREE.Vector3(l.c[0], l.c[1], (base[l.i] ?? 0) + l.h + 6) });
    }
  }
  const v3 = new THREE.Vector3();
  function layoutLabels() {
    pinsEl.hidden = !st.labels || !labels.length; if (pinsEl.hidden) return;
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    for (const l of labels) {
      v3.copy(l.at).project(cam); const off = v3.z > 1 || v3.x < -1.05 || v3.x > 1.05 || v3.y < -1.05 || v3.y > 1.05;
      l.el.hidden = off; if (off) continue;
      l.el.style.transform = `translate(${Math.round((v3.x + 1) / 2 * w)}px, ${Math.round((1 - v3.y) / 2 * h)}px)`;
      l.el.classList.toggle('on', l.i === st.sel);
    }
    const t = performance.now(); clearTimeout(occT); if (t - occludedAt > 450) { occludedAt = t; occlude(); } else occT = setTimeout(() => { occludedAt = performance.now(); occlude(); }, 460);
  }
  // a name whose building is hidden behind another fades, so it does not seem to sit on the nearer one
  let occludedAt = 0; let occT = 0; const oray = new THREE.Raycaster(); const odir = new THREE.Vector3();
  function occlude() {
    const mesh = worldObj?.buildings; if (!mesh) return; const ids = mesh.geometry.attributes.aId; const meta = worldObj.meta;
    for (const l of labels) {
      if (l.el.hidden) continue;
      odir.copy(l.at).sub(cam.position); const far = odir.length(); oray.set(cam.position, odir.normalize()); oray.far = far;
      const hit = oray.intersectObject(mesh, false)[0]; const m = hit ? meta[ids.getX(hit.face.a)] : null;
      l.el.classList.toggle('behind', !!m && (m.name || m.parentName) !== l.name && hit.distance < far - 10);
    }
  }

  // ---------------------------------------------------------------- the Sun and the time of day
  const sunNow = () => {
    const at = st.live ? now() : atSunMinutes(lng, now(), st.minutes);
    const el = solarElevation(lat, lng, at); const s = subsolarPoint(at); const az = bearingDeg(lat, lng, s.lat, s.lng);
    return { el, az, at, v: new THREE.Vector3(...sunVector(el, az)) };
  };
  function applySun() {
    const s = sunNow(); st.sun = { el: s.el, az: s.az };
    const night = s.el > 4 ? 0 : s.el < -6 ? 1 : (4 - s.el) / 10; st.night = night;
    sunL.position.copy(s.v).multiplyScalar(1000); sunL.intensity = 1.7 * (1 - night) * Math.min(1, Math.max(0, (s.el + 2) / 10)); hemi.intensity = 0.35 + 0.85 * (1 - night);
    const hour = ((st.live ? sunMinutes(lng, s.at) : st.minutes) / 60);
    worldObj?.update({ night, t: performance.now() / 1000, camLocal: cam.position, sunLocal: s.v, haze: st.half * 40, hour });
    if (!worldObj && top.uniforms) { top.uniforms.uSun.value.copy(s.v).normalize(); top.uniforms.uNight.value = night; top.uniforms.uCam.value.copy(cam.position); }
    const trees = worldObj?.group.getObjectByName('trees'); if (trees) trees.material.color.setScalar(1 - night * 0.8);
    ov.classList.toggle('night', night > 0.5);
    // the shadow map, only when the Sun has moved enough to see
    if (worldObj && (!lastSun || lastSun.angleTo(s.v) > 0.3 * D)) { if (worldObj.bakeShadows(renderer, s.v, st.half > 700 ? 4096 : 2048)) bakes++; lastSun = s.v.clone(); }
    const mins = st.live ? sunMinutes(lng, s.at) : st.minutes; const r = $('[data-cm=time]'); if (document.activeElement !== r) r.value = String(mins);
    $('.cm-time output').textContent = `${hhmm(mins)}${st.live ? ' now' : ''}`;
  }
  function describe() {
    const meta = worldObj?.meta ?? []; const stats = worldObj?.stats?.() ?? {};
    const tall = meta.reduce((b, m) => (m.h > (b?.h ?? 0) ? m : b), null);
    const relief = st.grid ? Math.round(st.maxH - st.minH) : 0;
    sub.textContent = `${SIZES.find(([m]) => m === st.size)?.[1] ?? `${st.size} m`} a side · ${fmt(stats.buildings ?? 0)} building${stats.buildings === 1 ? '' : 's'}${stats.parts ? ` (${fmt(stats.parts)} drawn part by part)` : ''}${tall ? ` · tallest ${fmt(tall.h)} m` : ''}${relief ? ` · ground rises ${fmt(relief)} m` : ''}`;
    const notes = [];
    if (!st.photo) notes.push('No aerial photograph reached the atlas, so the ground is shown in a plain colour: a representation of this spot.');
    if (!(stats.buildings > 0)) notes.push(st.err ? `No building data came back (${st.err}): the ground is real, the buildings are missing.` : 'No buildings are mapped on this block in OpenStreetMap: the ground and photograph are real.');
    if (!st.grid) notes.push('The ground heights did not load, so the block is drawn flat.');
    notes.push('Real: the ground, the photograph, every building’s outline, parts and height. Drawn: the walls, windows and trees, to look right.');
    note.textContent = notes.join(' ');
  }

  // ---------------------------------------------------------------- the camera and moving round
  function frameView() {
    const tall = Math.max(30, ...(worldObj?.meta ?? []).map((m) => m.h));
    view.tz = Math.min(tall * 0.3, st.half * 0.2) + H(0, 0) * 0.5; view.tx = 0; view.ty = 0; view.dist = st.half * 3.6; view.el = 36 * D;
    cam.near = Math.max(0.5, st.half / 400); cam.far = st.half * 60; cam.updateProjectionMatrix(); dirty = true;
  }
  function placeCam() {
    const ce = Math.cos(view.el); cam.position.set(view.tx + view.dist * ce * Math.sin(view.az), view.ty - view.dist * ce * Math.cos(view.az), view.tz + view.dist * Math.sin(view.el));
    cam.lookAt(view.tx, view.ty, view.tz);
  }
  const ptrs = new Map(); let drag = null; let moved = 0; let idleAt = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { pan: e.button === 2 || e.shiftKey || ptrs.size > 1, pinch: ptrs.size === 2 ? pinchLen() : 0 }; moved = 0; idleAt = performance.now(); });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p || !drag) return; const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2) { const L = pinchLen(); if (drag.pinch) view.dist = clampDist(view.dist * drag.pinch / L); drag.pinch = L; pan(dx / 2, dy / 2); }
    else if (drag.pan) pan(dx, dy);
    else { view.az -= dx * 0.006; view.el = Math.max(8 * D, Math.min(88 * D, view.el + dy * 0.005)); }
    idleAt = performance.now(); dirty = true;
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) { if (drag && moved < 5 && e.button !== 2) pick(e); drag = null; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.dist = clampDist(view.dist * Math.exp(e.deltaY * 0.0012)); idleAt = performance.now(); dirty = true; }, { passive: false });
  const pinchLen = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const clampDist = (d) => Math.max(st.half * 0.12, Math.min(st.half * 9, d));
  function pan(dx, dy) {
    const k = view.dist / canvas.clientHeight * 0.9; const c = Math.cos(view.az); const s = Math.sin(view.az);
    view.tx = Math.max(-st.half, Math.min(st.half, view.tx - (dx * c - dy * s * Math.sin(view.el)) * k));
    view.ty = Math.max(-st.half, Math.min(st.half, view.ty - (dx * s + dy * c * Math.sin(view.el)) * k));
  }
  canvas.addEventListener('keydown', (e) => {
    const k = e.key; let used = true;
    if (k === 'ArrowLeft') view.az += 8 * D; else if (k === 'ArrowRight') view.az -= 8 * D;
    else if (k === 'ArrowUp') view.el = Math.min(88 * D, view.el + 5 * D); else if (k === 'ArrowDown') view.el = Math.max(8 * D, view.el - 5 * D);
    else if (k === '+' || k === '=') view.dist = clampDist(view.dist / 1.25); else if (k === '-' || k === '_') view.dist = clampDist(view.dist * 1.25);
    else used = false;
    if (used) { e.preventDefault(); idleAt = performance.now(); dirty = true; }
  });
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function pick(e) {
    const mesh = worldObj?.buildings; if (!mesh) return;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam); const hit = ray.intersectObject(mesh, false)[0];
    select(hit ? mesh.geometry.attributes.aId.getX(hit.face.a) : -1);
  }
  function select(i, fly = false) {
    st.sel = i ?? -1; worldObj?.select(st.sel); dirty = true;
    if (st.sel < 0) { card.hidden = true; return; }
    const m = worldObj.meta[st.sel]; card.innerHTML = cardHtml(m); card.hidden = false;
    card.querySelector('[data-cm=card-x]')?.addEventListener('click', () => select(-1));
    if (fly) { view.tx = m.c[0]; view.ty = m.c[1]; view.dist = clampDist(Math.max(m.h * 4, st.half * 0.6)); }
  }
  function cardHtml(m) {
    const t = m.tags ?? {}; const kind = (m.kind === 'yes' || m.part) && m.parentKind && m.parentKind !== 'yes' ? m.parentKind : m.kind;
    const name = m.name || m.parentName || kindWord(kind);
    const rows = [['Kind', kindWord(kind)], ['Height', heightWords(m)]];
    if (m.min > 0) rows.push(['Starts', `${fmt(m.min)} m up (part of a bigger building)`]);
    else if (m.part) rows.push(m.name || !m.parentName ? ['Part of', m.parentName || 'a bigger building'] : ['This piece', `one part of the building${t['building:part'] && t['building:part'] !== 'yes' ? ` (${t['building:part'].replace(/_/g, ' ')})` : ''}`]);
    if (t['roof:shape']) rows.push(['Roof', t['roof:shape'].replace(/_/g, ' ')]);
    const addr = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '); if (addr) rows.push(['Address', addr]);
    if (t.start_date) rows.push(['Built', t.start_date]); if (t.architect) rows.push(['Architect', t.architect]); if (t.operator) rows.push(['Run by', t.operator]);
    const wp = /^([a-z-]{2,12}):(.+)$/.exec(t.wikipedia ?? '');
    const links = [`<a href="https://www.openstreetmap.org/${m.type === 'relation' ? 'relation' : 'way'}/${encodeURIComponent(m.id)}" target="_blank" rel="noopener">On OpenStreetMap</a>`];
    if (wp) links.unshift(`<a href="https://${wp[1]}.wikipedia.org/wiki/${encodeURIComponent(wp[2].replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia</a>`);
    return `<header><h3>${esc(name)}</h3><button class="cm-btn" data-cm="card-x" aria-label="Close the details">✕</button></header>
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="cm-links">${links.join(' · ')}</p>`;
  }

  // ---------------------------------------------------------------- controls
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cmSize) { const v = Number(b.dataset.cmSize); if (v !== st.size) { st.size = v; st.half = v / 2; radio('size', v); load(); } }
    else if (b.dataset.cmRelief) { const v = Number(b.dataset.cmRelief); st.relief = v; radio('relief', v); lift(); placeLabels(); }
    else if (b.dataset.cm === 'close') close();
    else if (b.dataset.cm === 'now') { st.live = true; applySun(); dirty = true; }
    else if (b.dataset.cm === 'spin') { st.spin = !st.spin; b.setAttribute('aria-pressed', String(st.spin)); }
    else if (b.dataset.cm === 'labels') { st.labels = !st.labels; b.setAttribute('aria-pressed', String(st.labels)); dirty = true; }
    else if (b.dataset.cm === 'save') savePicture();
  });
  const radio = (k, v) => ov.querySelectorAll(`[data-cm-${k}]`).forEach((x) => x.setAttribute('aria-checked', String(Number(x.dataset[`cm${k[0].toUpperCase()}${k.slice(1)}`]) === v)));
  $('[data-cm=time]').addEventListener('input', (e) => { st.live = false; st.minutes = Number(e.target.value); applySun(); dirty = true; });
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); if (!card.hidden) select(-1); else close(); } };
  document.addEventListener('keydown', onKey, true);

  function savePicture() {
    render();
    const out = document.createElement('canvas'); out.width = canvas.width; out.height = canvas.height; const g = out.getContext('2d');
    const bg = g.createRadialGradient(out.width / 2, out.height * 0.45, 0, out.width / 2, out.height * 0.45, out.width * 0.75);
    const night = ov.classList.contains('night'); bg.addColorStop(0, night ? '#18223a' : '#3a4a63'); bg.addColorStop(1, night ? '#05080f' : '#121a28');
    g.fillStyle = bg; g.fillRect(0, 0, out.width, out.height); g.drawImage(canvas, 0, 0);
    const k = out.width / canvas.clientWidth; g.font = `${Math.round(12 * k)}px system-ui, sans-serif`; g.fillStyle = 'rgba(255,255,255,0.75)'; g.textAlign = 'right';
    g.fillText(`${label} · Global Intelligence Atlas · Terrain Tiles · Imagery © Esri, Maxar, Earthstar Geographics · © OpenStreetMap contributors`, out.width - 14 * k, out.height - 12 * k);
    out.toBlob((blob) => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `city-model-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'place'}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
    st.saved = (st.saved ?? 0) + 1;
  }

  // ---------------------------------------------------------------- drawing
  function resize() { const w = ov.clientWidth; const h = ov.clientHeight; if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); dirty = true; } }
  function render() { resize(); placeCam(); applySun(); renderer.render(scene, cam); layoutLabels(); st.frames = (st.frames ?? 0) + 1; }
  let lastT = performance.now(); let sunTick = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop); if (document.hidden) return;
    const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    if (st.spin && st.ready && !drag && t - idleAt > 2500) { view.az += dt * 0.06; dirty = true; }
    if (st.live && t - sunTick > 30_000) { sunTick = t; dirty = true; }
    if (dirty) { dirty = false; render(); }
  }
  raf = requestAnimationFrame(loop);
  addEventListener('resize', resize);

  function close() {
    if (disposed) return; disposed = true; cancelAnimationFrame(raf); clearTimeout(occT); removeEventListener('resize', resize); document.removeEventListener('keydown', onKey, true);
    clear(); renderer.dispose(); ov.remove(); current = null; back?.focus?.(); onClose();
  }
  const ready = load();
  canvas.focus({ preventScroll: true });
  const api = {
    close, ready,
    stats: () => ({ ready: st.ready, size: st.size, relief: st.relief, buildings: worldObj?.stats?.().buildings ?? 0, parts: worldObj?.stats?.().parts ?? 0, curved: worldObj?.stats?.().curved ?? 0, courtyards: worldObj?.stats?.().courtyards ?? 0, outlinesHidden: worldObj?.stats?.().outlinesHidden ?? 0,
      photo: !!st.photo, ground: !!st.grid, relief_m: st.grid ? st.maxH - st.minH : 0, thick: st.thick, sun: st.sun, night: st.night, bakes, shadowMap: worldObj?.uniforms?.uShadowMapOn.value === 1, labels: labels.length, labelsShown: labels.filter((l) => !l.el.hidden).length, sel: st.sel, frames: st.frames ?? 0, saved: st.saved ?? 0, view: { ...view }, minutes: st.minutes, live: st.live, err: st.err }),
    /** For tests: the height of the block's top at a local point, and of a building's base. */
    groundAt: (x, y) => H(x, y),
    select, setView: (v) => { Object.assign(view, v); dirty = true; }, redraw: () => { dirty = true; render(); },
    meta: () => worldObj?.meta ?? [],
  };
  current = api;
  return api;
}
