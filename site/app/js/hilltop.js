// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the hilltop view (v2.40). The tilt button used to tip the flat map; up close the land
// still looked like a photo on a table. This opens a full-screen 3D scene instead: you stand on the highest ground
// near the place you were looking at, the real hills rise around you (Terrain Tiles heights, out to about 30 km), the
// satellite picture is draped over them, the city's buildings stand up out of it (OpenStreetMap), and labels pop up
// over the sights, peaks, parks and districts you can see. Drag (or use the arrow keys or the turn buttons) to look
// around, double-click the land to walk there, and change how high you stand.
// Loaded the first time the tilt button is used close to the ground, so it costs nothing at start-up.
import { THREE } from '../vendor/vendor.min.mjs';
import { elevationGrid, fetchBuildings, buildingsMesh, toLocal, toLatLng, landscapeMaterial } from './landscape.js';
import { getFeed } from './feeds.js';
import { solarElevation, subsolarPoint, bearingDeg } from './astro.js';
import { pickHill, EYES, poiKind, choosePois, placeLabels, drapeTiles, tileCorner, compassWord, horizonKm, distWords, bearingOf, sunVector } from './hillmath.js';

const D = Math.PI / 180;
const NEAR_M = 6000; const FAR_M = 30000; const BUILD_M = 1600;
const IMAGERY = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = { Peak: '▲', Volcano: '▲', Viewpoint: '◉', Sight: '★', Museum: '★', Zoo: '★', 'Theme park': '★', Castle: '♜', Monument: '★', 'Historic site': '★', Tower: '❘', Lighthouse: '❘', Bridge: '⌒', 'Place of worship': '✚', Stadium: '◯', Park: '♣', 'National park': '♣', Lake: '≈', River: '≈', University: '◆', Hospital: '✚', Station: '■', Airport: '✈', City: '●', Town: '●', Village: '•', District: '•', Landmark: '★', 'Tallest building': '▮', 'Where you were looking': '◎', 'Highest ground': '▲' };

/** A mosaic of imagery tiles as one canvas texture. Resolves to { texture, z, x0, y0, nx, ny } or null if most tiles fail. */
async function drape(lat, lng, radiusM, maxTiles) {
  const d = drapeTiles(lat, lng, radiusM, maxTiles); if (!d) return null;
  const c = document.createElement('canvas'); c.width = d.nx * 256; c.height = d.ny * 256; const g = c.getContext('2d');
  g.fillStyle = '#6d7a5c'; g.fillRect(0, 0, c.width, c.height);
  let ok = 0;
  await Promise.all(d.tiles.map(([x, y]) => new Promise((resolve) => {
    const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
    const t = setTimeout(() => { img.src = ''; resolve(); }, 15000);
    img.onload = () => { clearTimeout(t); g.drawImage(img, (x - d.x0) * 256, (y - d.y0) * 256, 256, 256); ok++; resolve(); };
    img.onerror = () => { clearTimeout(t); resolve(); };
    img.src = IMAGERY(d.z, x, y);
  })));
  if (ok < d.tiles.length * 0.5) return null;
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return { texture, ...d };
}
/** Texture coordinates of a latitude and longitude in a mosaic. */
function uvOf(m, lat, lng) {
  const n = 2 ** m.z; const r = Math.max(-85, Math.min(85, lat)) * D;
  const px = ((lng + 180) / 360) * n - m.x0; const py = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - m.y0;
  return [px / m.nx, 1 - py / m.ny];
}

const GROUND = [[0, 0x2f6f9f], [1, 0x5e7d4f], [400, 0x8a8455], [1800, 0x9a8f86], [2700, 0xeef2f5]].map(([h, c]) => [h, new THREE.Color(c)]);
function groundColour(h, out) {
  if (h <= 0.5) return out.copy(GROUND[0][1]);
  for (let i = 2; i < GROUND.length; i++) if (h < GROUND[i][0]) return out.copy(GROUND[i - 1][1]).lerp(GROUND[i][1], (h - GROUND[i - 1][0]) / (GROUND[i][0] - GROUND[i - 1][0]));
  return out.copy(GROUND.at(-1)[1]);
}

/** Named places around a point from OpenStreetMap (Overpass), as [{ name, kind, rank, lat, lng, tags, osm }]. */
async function fetchPlaces(lat, lng, radiusM) {
  const a = `(around:${Math.round(radiusM)},${lat.toFixed(5)},${lng.toFixed(5)})`;
  const q = `[out:json][timeout:25];(node["natural"~"^(peak|volcano)$"]["name"]${a};nwr["tourism"~"^(attraction|viewpoint|museum|zoo|theme_park)$"]["name"]${a};nwr["historic"~"^(castle|monument|ruins|fort|archaeological_site|city_gate|tower|church)$"]["name"]${a};nwr["man_made"~"^(tower|lighthouse)$"]["name"]${a};nwr["leisure"~"^(park|stadium)$"]["name"]${a};node["place"~"^(city|town|suburb|quarter|neighbourhood|village)$"]["name"]${a};nwr["railway"="station"]["name"]${a};nwr["natural"="water"]["name"]${a};);out center tags 400;`;
  const j = await getFeed('overpass', `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(q)}`, { ttl: 3600_000, timeout: 40_000 });
  const out = [];
  for (const e of j.elements ?? []) {
    const t = e.tags ?? {}; const k = poiKind(t); if (!k || !t.name) continue;
    const la = e.lat ?? e.center?.lat; const lo = e.lon ?? e.center?.lon; if (!Number.isFinite(la) || !Number.isFinite(lo)) continue;
    out.push({ name: t['name:en'] || t.name, kind: k.kind, rank: k.rank, lat: la, lng: lo, tags: t, osm: `${e.type}/${e.id}` });
  }
  return out;
}
/** The Atlas's own landmarks near a point (works even when OpenStreetMap does not answer). */
async function ownLandmarks(lat, lng, radiusM) {
  try {
    const j = await (await fetch('data/landmarks.json')).json(); const f = j.fields; const iT = f.indexOf('title'); const iA = f.indexOf('lat'); const iO = f.indexOf('lng');
    return j.rows.map((r) => ({ name: r[iT], lat: r[iA], lng: r[iO] })).filter((r) => { const [x, y] = toLocal(lat, lng, r.lat, r.lng); return Math.hypot(x, y) < radiusM; })
      .map((r) => ({ ...r, kind: 'Landmark', rank: 1, tags: {}, osm: null }));
  } catch { return []; }
}

/**
 * Opens the hilltop view over the whole window. `lat`, `lng`: the point you were looking at; `label`: its name.
 * `onClose({ tiltOff })` runs when it closes. Returns the view's API (also gia.hilltop) or null without WebGL.
 */
export function openHilltop({ lat, lng, label = 'this place', onClose = () => {}, onReady = () => {} }) {
  const back = document.activeElement;
  const ov = document.createElement('div'); ov.className = 'ht-overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', `Hilltop view near ${label}`);
  ov.innerHTML = `<canvas class="ht-canvas" tabindex="0" aria-label="3D view of the land around ${esc(label)}. Arrow keys look around, plus and minus zoom, double-click the land to walk there."></canvas>
    <div class="ht-stems" aria-hidden="true"></div><div class="ht-pops" role="group" aria-label="Places you can see"></div>
    <div class="ht-top">
      <div class="ht-title"><b>Hilltop view</b><span class="ht-where">${esc(label)}</span></div>
      <p class="repr ht-repr" role="note">Real hills and satellite picture. The buildings are OpenStreetMap outlines raised to their mapped height: a representation, not a 3D scan.</p>
      <div class="ht-ctl" role="toolbar" aria-label="Hilltop view controls">
        <div class="seg" role="radiogroup" aria-label="How high you stand">${EYES.map((e, i) => `<button role="radio" data-ht-eye="${i}" aria-checked="${i === 0}" title="${esc(e.label)}: ${e.m} m up, ${esc(e.about)}">${esc(e.label)}</button>`).join('')}</div>
        <div class="seg" role="radiogroup" aria-label="Height of the hills">${[1, 2, 3].map((k) => `<button role="radio" data-ht-relief="${k}" aria-checked="${k === 1}" title="${k === 1 ? 'True height' : `Hills drawn ${k} times taller than they are`}">${k === 1 ? 'True hills' : `Hills ×${k}`}</button>`).join('')}</div>
        <button class="btn ghost" data-ht="pops" aria-pressed="true">Labels</button>
        <button class="btn ghost ht-x" data-ht="close" aria-label="Close the hilltop view (Esc)">Close</button>
      </div>
    </div>
    <div class="ht-turn" role="group" aria-label="Look around">
      <button class="btn ghost" data-ht-turn="left" aria-label="Turn left">◀</button><button class="btn ghost" data-ht-turn="up" aria-label="Look up">▲</button>
      <button class="btn ghost" data-ht-turn="down" aria-label="Look down">▼</button><button class="btn ghost" data-ht-turn="right" aria-label="Turn right">▶</button>
      <button class="btn ghost" data-ht-turn="in" aria-label="Zoom in">+</button><button class="btn ghost" data-ht-turn="out" aria-label="Zoom out">−</button>
    </div>
    <div class="ht-card" hidden role="region" aria-live="polite"></div>
    <p class="ht-hud" aria-live="polite">Loading the hills, the picture and the buildings around ${esc(label)}…</p>
    <p class="ht-attr">Heights: Terrain Tiles (Mapzen, AWS Open Data) · Imagery © Esri, Maxar, Earthstar Geographics · Buildings and places © OpenStreetMap contributors</p>`;
  document.body.append(ov);
  const canvas = ov.querySelector('canvas'); const hud = ov.querySelector('.ht-hud'); const popsEl = ov.querySelector('.ht-pops'); const stemsEl = ov.querySelector('.ht-stems'); const card = ov.querySelector('.ht-card');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true }); }
  catch { hud.textContent = 'The hilltop view needs WebGL, which this browser has switched off.'; ov.querySelector('[data-ht=close]').addEventListener('click', () => { ov.remove(); onClose({}); }); return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));

  // light and sky for the time and place
  const now = new Date(); const sunEl = solarElevation(lat, lng, now); const sub = subsolarPoint(now); const sunAz = bearingDeg(lat, lng, sub.lat, sub.lng);
  const day = sunEl > 6 ? 1 : sunEl > -6 ? (sunEl + 6) / 12 : 0;
  const horizonC = new THREE.Color(0x0d1426).lerp(new THREE.Color(0xc9dbe8), day); const zenithC = new THREE.Color(0x03060f).lerp(new THREE.Color(0x3d78c2), day);
  const dusk = day * (1 - day) * 4; horizonC.lerp(new THREE.Color(0xf0a070), dusk * 0.45);
  const scene = new THREE.Scene(); scene.background = horizonC.clone(); scene.fog = new THREE.Fog(horizonC.clone(), 2500, FAR_M * 1.15);
  const cam = new THREE.PerspectiveCamera(55, 16 / 9, 1, FAR_M * 3); cam.up.set(0, 0, 1);
  const sv = sunVector(Math.max(2, sunEl), sunAz);
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x4a4136, 0.45 + 1.5 * day));
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.15 + 1.9 * day); sun.position.set(sv[0], sv[1], sv[2]); scene.add(sun);
  // sky dome: a gradient from the horizon to the zenith, warmer towards a low Sun
  const sky = new THREE.Mesh(new THREE.SphereGeometry(FAR_M * 2.4, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uH: { value: horizonC }, uZ: { value: zenithC }, uSun: { value: new THREE.Vector3(...sv).normalize() }, uDusk: { value: dusk } },
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uH; uniform vec3 uZ; uniform vec3 uSun; uniform float uDusk; varying vec3 vD;
      void main() { float h = max(vD.z, 0.0); vec3 c = mix(uH, uZ, pow(h, 0.5)); float s = max(dot(vD, uSun), 0.0);
        c += vec3(1.0, 0.75, 0.45) * pow(s, 8.0) * (0.25 + uDusk * 0.5) + vec3(1.0, 0.95, 0.85) * pow(s, 400.0); gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10; scene.add(sky);

  const colourMat = landscapeMaterial(); const bMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const st = { eye: 0, relief: 1, yaw: 0, pitch: -3, fov: 45, x: 0, y: -1000, labels: true, ready: false, imagery: { near: false, far: false }, notes: [], hill: null, ground: 0 };
  let near = null; let far = null; let nearMesh = null; let farMesh = null; let bld = null; let bList = []; let lights = null; let pois = []; let disposed = false;
  const g0 = () => near?.ground ?? 0;
  const groundAt = (x, y) => { // metres above sea level
    if (near && Math.abs(x) < NEAR_M && Math.abs(y) < NEAR_M) return near.at(x, y);
    if (far && Math.abs(x) < FAR_M && Math.abs(y) < FAR_M) return far.at(x, y);
    return g0();
  };
  const zAt = (x, y) => (Math.max(0, groundAt(x, y)) - g0()) * st.relief; // scene height (water stays flat at sea level)

  function terrain(grid, radiusM, mosaic, inner) {
    const { n, heights } = grid; const geo = new THREE.PlaneGeometry(2 * radiusM, 2 * radiusM, n - 1, n - 1);
    const pos = geo.attributes.position; const col = new Float32Array(pos.count * 3); const uv = geo.attributes.uv; const c = new THREE.Color();
    const base = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const r = n - 1 - Math.floor(i / n); let h = heights[r * n + (i % n)]; const x = pos.getX(i); const y = pos.getY(i);
      if (inner && Math.abs(x) < inner - 30 && Math.abs(y) < inner - 30) h = near.at(x, y) - 8; // tucked under the near land
      base[i] = Math.max(0, h); groundColour(h, c).toArray(col, i * 3);
      if (mosaic) { const [la, lo] = toLatLng(lat, lng, x, y); const [u, v] = uvOf(mosaic, la, lo); uv.setXY(i, u, v); }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.userData.base = base;
    const mesh = new THREE.Mesh(geo, colourMat); lift(mesh); return mesh;
  }
  function lift(mesh) {
    const pos = mesh.geometry.attributes.position; const base = mesh.geometry.userData.base;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, (base[i] - g0()) * st.relief);
    pos.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
  }
  function buildings() {
    if (bld) { bld.mesh.removeFromParent(); bld.mesh.geometry.dispose(); }
    if (lights) { lights.removeFromParent(); lights.geometry.dispose(); lights = null; }
    if (!bList.length) return;
    bld = buildingsMesh(bList, lat, lng, (x, y) => zAt(x, y), bMat); scene.add(bld.mesh);
    if (day < 0.5) { // after dark: a warm glow in each building's windows
      const P = [];
      for (const b of bList) {
        const g = b.geometry; let x = 0; let y = 0; for (const p of g) { const [lx, ly] = toLocal(lat, lng, p.lat, p.lon); x += lx; y += ly; } x /= g.length; y /= g.length;
        const h = Math.max(4, parseFloat(b.tags.height) || (parseFloat(b.tags['building:levels']) || 3) * 3.2);
        for (let k = 0.3; k < 1; k += 0.35) P.push(x, y, zAt(x, y) + h * k);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      lights = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffc77a, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9 * (1 - day * 2), depthWrite: false }));
      scene.add(lights);
    }
  }
  function eyeZ() { return zAt(st.x, st.y) + EYES[st.eye].m; }

  // ---------------------------------------------------------------- pop-up labels
  function setPois(list) {
    pois = list.map((p, i) => {
      const [x, y] = p.x != null ? [p.x, p.y] : toLocal(lat, lng, p.lat, p.lng);
      const lift = p.kind === 'Tallest building' ? p.h + 12 : p.kind === 'Peak' || p.kind === 'Highest ground' ? 25 : p.kind === 'City' || p.kind === 'Town' || p.kind === 'District' || p.kind === 'Village' ? 140 : 45;
      return { ...p, i, x, y, lift, el: null, on: false, seen: true };
    });
    popsEl.innerHTML = pois.map((p) => `<button class="ht-pop" data-ht-pop="${p.i}" tabindex="-1"><span class="ht-i" aria-hidden="true">${ICON[p.kind] ?? '•'}</span><b>${esc(p.name)}</b><small>${esc(p.kind)}<span class="ht-d"></span></small></button>`).join('');
    for (const el of popsEl.querySelectorAll('.ht-pop')) pois[+el.dataset.htPop].el = el;
    stemsEl.innerHTML = pois.map(() => '<i class="ht-stem"></i>').join(''); stemsEl.querySelectorAll('.ht-stem').forEach((el, i) => { pois[i].stem = el; });
  }
  const V = new THREE.Vector3();
  function hiddenByLand(p) { // walk along the line of sight and see whether the land rises above it
    const ex = st.x; const ey = st.y; const ez = eyeZ(); const tz = zAt(p.x, p.y) + p.lift * 0.6; const dist = Math.hypot(p.x - ex, p.y - ey);
    const steps = Math.min(48, Math.max(8, Math.round(dist / 250)));
    for (let k = 1; k < steps; k++) { const f = k / steps; if (zAt(ex + (p.x - ex) * f, ey + (p.y - ey) * f) > ez + (tz - ez) * f + 2) return true; }
    return false;
  }
  let lastSeen = 0;
  function labels(t) {
    if (!pois.length) return;
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    if (t - lastSeen > 400) { lastSeen = t; for (const p of pois) p.seen = !hiddenByLand(p); }
    const boxes = []; const idx = [];
    for (const p of pois) {
      if (!st.labels || !p.seen) continue;
      V.set(p.x, p.y, zAt(p.x, p.y) + p.lift).project(cam);
      if (V.z > 1 || V.z < -1 || Math.abs(V.x) > 1.1 || Math.abs(V.y) > 1.1) continue;
      const sx = (V.x + 1) / 2 * w; const sy = (1 - V.y) / 2 * h; const bw = p.el.offsetWidth || 120; const bh = p.el.offsetHeight || 34;
      if (sy < 70 || sy > h - 40) continue;
      boxes.push({ x: sx - bw / 2, y: sy - bh - 10, w: bw, h: bh, prio: p.rank * 100000 + Math.hypot(p.x - st.x, p.y - st.y) / 10 }); idx.push(p);
    }
    const ok = placeLabels(boxes);
    const shown = new Set();
    idx.forEach((p, k) => { if (!ok.has(k)) return; shown.add(p); const b = boxes[k]; const dy = ok.get(k); p.el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(b.y - dy)}px)`; p.stem.style.transform = `translate(${Math.round(b.x + b.w / 2)}px, ${Math.round(b.y + b.h - dy)}px) scaleY(${(10 + dy) / 10})`; });
    for (const p of pois) {
      const on = shown.has(p);
      if (on !== p.on) { p.on = on; p.el.classList.toggle('on', on); p.stem.classList.toggle('on', on); p.el.tabIndex = on ? 0 : -1; p.el.setAttribute('aria-hidden', on ? 'false' : 'true'); }
      if (on) { const d = Math.hypot(p.x - st.x, p.y - st.y); const s = ` · ${distWords(d)}`; const de = p.el.querySelector('.ht-d'); if (de.textContent !== s) de.textContent = s; }
    }
  }
  function showCard(p) {
    const d = Math.hypot(p.x - st.x, p.y - st.y); const dir = compassWord(bearingOf(p.x - st.x, p.y - st.y)); const ele = Math.round(groundAt(p.x, p.y));
    const wiki = /^([a-z-]+):(.+)$/.exec(p.tags?.wikipedia ?? ''); const tall = p.h ?? parseFloat(p.tags?.height);
    const lines = [`${distWords(d)} to the ${dir} of you`, `Ground ${ele.toLocaleString()} m above sea level`];
    if (Number.isFinite(tall)) lines.push(`${Math.round(tall)} m tall`);
    if (p.tags?.ele && p.kind === 'Peak') lines.push(`Summit ${esc(p.tags.ele)} m (mapped)`);
    if (p.tags?.description) lines.push(esc(String(p.tags.description).slice(0, 160)));
    card.innerHTML = `<h3>${esc(p.name)}</h3><p class="muted">${esc(p.kind)}</p><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <div class="row"><button class="btn" data-ht="lookat" data-i="${p.i}">Turn to it</button><button class="btn ghost" data-ht="walk" data-i="${p.i}">Stand beside it</button>
      ${wiki ? `<a class="btn ghost" href="https://${esc(wiki[1])}.wikipedia.org/wiki/${encodeURIComponent(wiki[2].replace(/ /g, '_'))}" target="_blank" rel="noopener noreferrer">Wikipedia</a>` : ''}
      ${p.osm ? `<a class="btn ghost" href="https://www.openstreetmap.org/${esc(p.osm)}" target="_blank" rel="noopener noreferrer">On the map</a>` : ''}
      <button class="btn ghost" data-ht="card-x" aria-label="Close this card">✕</button></div>`;
    card.hidden = false; card.querySelector('button').focus();
  }

  // ---------------------------------------------------------------- camera, input and the frame loop
  let dirty = true; let anim = null; let raf = 0; let drag = null;
  const ease = (k) => 1 - (1 - k) ** 3;
  function goTo(to, ms = 1200) { // smooth move of yaw / pitch / x / y
    if (reduceMotion || ms <= 0) { Object.assign(st, to); dirty = true; return; }
    const from = { yaw: st.yaw, pitch: st.pitch, x: st.x, y: st.y, fov: st.fov };
    if (to.yaw != null) { let dy = ((to.yaw - from.yaw + 540) % 360) - 180; to = { ...to, yaw: from.yaw + dy }; }
    anim = { from, to, t0: performance.now(), ms };
  }
  function lookAtPoint(x, y, z) { const dx = x - st.x; const dy = y - st.y; return { yaw: bearingOf(dx, dy), pitch: Math.max(-60, Math.min(30, Math.atan2(z - eyeZ(), Math.hypot(dx, dy)) / D)) }; }
  function size() {
    const w = canvas.clientWidth || innerWidth; const h = canvas.clientHeight || innerHeight; const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; }
  }
  function writeHud() {
    if (!st.ready) return;
    const e = EYES[st.eye]; const asl = Math.round(groundAt(st.x, st.y) + e.m);
    hud.textContent = `Looking ${compassWord(st.yaw)} · ${e.label.toLowerCase()}, ${e.m} m up, ${asl.toLocaleString()} m above sea level · horizon about ${Math.round(horizonKm(Math.max(1, asl - Math.max(0, g0()))))} km${st.relief > 1 ? ` · hills drawn ${st.relief}× taller` : ''}${st.notes.length ? ` · ${st.notes.join(' ')}` : ''}`;
  }
  function frame(t) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (!ov.isConnected) { close(); return; }
    size();
    if (anim) {
      const k = Math.min(1, (t - anim.t0) / anim.ms); const e = ease(k);
      for (const key of Object.keys(anim.to)) st[key] = anim.from[key] + (anim.to[key] - anim.from[key]) * e;
      if (k >= 1) { anim = null; writeHud(); }
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    const ez = eyeZ(); cam.position.set(st.x, st.y, ez); cam.fov = st.fov; cam.updateProjectionMatrix();
    const cp = Math.cos(st.pitch * D); cam.lookAt(st.x + Math.sin(st.yaw * D) * cp * 1000, st.y + Math.cos(st.yaw * D) * cp * 1000, ez + Math.sin(st.pitch * D) * 1000);
    sky.position.copy(cam.position);
    renderer.render(scene, cam);
    labels(t);
  }
  const turn = (dy, dp) => { st.yaw = (st.yaw + dy + 360) % 360; st.pitch = Math.max(-70, Math.min(40, st.pitch + dp)); dirty = true; writeHud(); };
  const zoom = (k) => { st.fov = Math.max(15, Math.min(80, st.fov * k)); dirty = true; };
  canvas.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); anim = null; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const k = st.fov / 45 * 0.15; turn(-(e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  const ray = new THREE.Raycaster(); const nd = new THREE.Vector2();
  canvas.addEventListener('dblclick', (e) => { // walk to the spot you double-click
    const r = canvas.getBoundingClientRect(); nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(nd, cam);
    const hit = ray.intersectObjects([nearMesh, farMesh].filter(Boolean), false)[0]; if (!hit) return;
    goTo({ x: hit.point.x, y: hit.point.y }, 1600);
  });
  const keys = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (!card.hidden) { card.hidden = true; canvas.focus(); } else close(); return; }
    if (e.target.matches('input, select, textarea')) return;
    if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); close({ tiltOff: true }); return; }
    if (e.key === 'Tab') { // keep the keyboard inside the view while it is open
      const f = [...ov.querySelectorAll('button:not([hidden]):not([tabindex="-1"]), a[href], canvas[tabindex]')].filter((el) => el.offsetParent !== null || el === canvas);
      if (!f.length) return; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (e.target !== canvas) return;
    const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
    if (m) { e.preventDefault(); turn(...m); } else if (e.key === '+' || e.key === '=') zoom(1 / 1.15); else if (e.key === '-' || e.key === '_') zoom(1.15);
  };
  ov.addEventListener('keydown', keys);
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.htEye != null) { st.eye = +b.dataset.htEye; radio('[data-ht-eye]', b); dirty = true; writeHud(); lastSeen = 0; }
    else if (b.dataset.htRelief != null) { st.relief = +b.dataset.htRelief; radio('[data-ht-relief]', b); if (nearMesh) lift(nearMesh); if (farMesh) lift(farMesh); buildings(); dirty = true; writeHud(); lastSeen = 0; }
    else if (b.dataset.htTurn) { const t = b.dataset.htTurn; if (t === 'left') turn(-15, 0); else if (t === 'right') turn(15, 0); else if (t === 'up') turn(0, 6); else if (t === 'down') turn(0, -6); else zoom(t === 'in' ? 1 / 1.25 : 1.25); }
    else if (b.dataset.htPop != null) showCard(pois[+b.dataset.htPop]);
    else if (b.dataset.ht === 'pops') { st.labels = !st.labels; b.setAttribute('aria-pressed', String(st.labels)); dirty = true; }
    else if (b.dataset.ht === 'close') close();
    else if (b.dataset.ht === 'card-x') { card.hidden = true; canvas.focus(); }
    else if (b.dataset.ht === 'lookat') { const p = pois[+b.dataset.i]; goTo(lookAtPoint(p.x, p.y, zAt(p.x, p.y) + p.lift * 0.5)); }
    else if (b.dataset.ht === 'walk') { const p = pois[+b.dataset.i]; const d = Math.hypot(p.x - st.x, p.y - st.y) || 1; const k = Math.max(0, (d - 250) / d); const x = st.x + (p.x - st.x) * k; const y = st.y + (p.y - st.y) * k; goTo({ x, y, ...{ yaw: bearingOf(p.x - x, p.y - y) } }, 1800); card.hidden = true; }
  });
  function radio(sel, on) { for (const b of ov.querySelectorAll(sel)) b.setAttribute('aria-checked', String(b === on)); }
  addEventListener('resize', () => { dirty = true; });

  function close(o = {}) {
    if (disposed) return; disposed = true; cancelAnimationFrame(raf);
    scene.traverse((n) => { n.geometry?.dispose(); if (n.material) { n.material.map?.dispose(); n.material.dispose(); } });
    renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; ov.remove();
    if (window.gia?.hilltop === api) delete window.gia.hilltop;
    try { (back && back.isConnected ? back : document.getElementById('tilt'))?.focus(); } catch { /* the page is going away */ }
    onClose(o);
  }

  // ---------------------------------------------------------------- loading
  const ready = (async () => {
    const [nR, fR, bR, pR, lR] = await Promise.allSettled([elevationGrid(lat, lng, NEAR_M, 241), elevationGrid(lat, lng, FAR_M, 129), fetchBuildings(lat, lng, BUILD_M, 6000), fetchPlaces(lat, lng, 9000), ownLandmarks(lat, lng, 9000)]);
    if (disposed) return api;
    near = nR.status === 'fulfilled' ? nR.value : null; far = fR.status === 'fulfilled' ? fR.value : null;
    if (!near) { st.notes.push('Heights did not load, so the land is drawn flat.'); near = { n: 2, radiusM: NEAR_M, heights: new Float32Array(4).fill(1), ground: 1, at: () => 1 }; }
    // where to stand and which way to face
    const hill = pickHill(near); st.hill = hill; st.x = hill.x; st.y = hill.y; st.ground = hill.h;
    if (hill.flat) { st.eye = 1; radio('[data-ht-eye]', ov.querySelector('[data-ht-eye="1"]')); st.notes.push('The land here is nearly flat, so you start up at drone height.'); }
    nearMesh = terrain(near, NEAR_M, null, 0); scene.add(nearMesh);
    if (far) { farMesh = terrain(far, FAR_M, null, NEAR_M); scene.add(farMesh); }
    bList = bR.status === 'fulfilled' ? bR.value : []; if (bR.status !== 'fulfilled') st.notes.push('Buildings did not load.');
    buildings();
    const look = lookAtPoint(0, 0, 0); st.yaw = look.yaw; st.pitch = Math.max(-25, Math.min(2, look.pitch));
    // pop-ups: the place itself, the highest ground, the tallest building, the Atlas's landmarks and OpenStreetMap's places
    const own = [{ name: label, kind: 'Where you were looking', rank: 0, x: 0, y: 0, tags: {}, osm: null, dist: 0 }];
    if (!hill.flat) own.push({ name: `Highest ground (${Math.round(hill.h)} m)`, kind: 'Highest ground', rank: 6, x: hill.x, y: hill.y, tags: {}, osm: null });
    if (bld?.tallest && bld.tallest.h >= 30) own.push({ name: bld.tallest.name || 'Tallest building in view', kind: 'Tallest building', rank: 2, x: bld.tallest.x, y: bld.tallest.y, h: bld.tallest.h, tags: {}, osm: null });
    const osm = [...(lR.status === 'fulfilled' ? lR.value : []), ...(pR.status === 'fulfilled' ? pR.value : [])].map((p) => { const [x, y] = toLocal(lat, lng, p.lat, p.lng); return { ...p, x, y, dist: Math.hypot(x - st.x, y - st.y) }; });
    if (pR.status !== 'fulfilled') st.notes.push('OpenStreetMap places did not load; showing the Atlas’s own.');
    setPois([...own, ...choosePois(osm, 46)]);
    st.ready = true; dirty = true; writeHud(); onReady(api);
    // the satellite picture, draped over the land once it arrives (the land is coloured by height until then)
    const [mn, mf] = await Promise.all([drape(lat, lng, NEAR_M, 81), far ? drape(lat, lng, FAR_M, 36) : null]);
    if (disposed) return api;
    for (const [mesh, m, key, grid, R, inner] of [[nearMesh, mn, 'near', near, NEAR_M, 0], [farMesh, mf, 'far', far, FAR_M, NEAR_M]]) {
      if (!mesh || !m) continue;
      const fresh = terrain(grid, R, m, inner); fresh.material = new THREE.MeshLambertMaterial({ map: m.texture, side: THREE.DoubleSide });
      scene.add(fresh); mesh.removeFromParent(); mesh.geometry.dispose(); if (key === 'near') nearMesh = fresh; else farMesh = fresh; st.imagery[key] = true;
    }
    dirty = true; return api;
  })().catch((err) => { hud.textContent = `The hilltop view could not load (${err?.message ?? err}).`; return api; });

  const api = {
    ready, close, state: () => ({ ...st, hill: st.hill && { ...st.hill }, pois: pois.length, shown: pois.filter((p) => p.on).length, buildings: bld?.count ?? 0, tallest: bld?.tallest ?? null, nearN: near?.n ?? 0, farN: far?.n ?? 0, lights: lights ? lights.geometry.attributes.position.count : 0, day }),
    pois: () => pois.map((p) => ({ name: p.name, kind: p.kind, on: p.on, seen: p.seen, x: Math.round(p.x), y: Math.round(p.y) })),
    eyeZ, zAt, turn, goTo, render: () => { dirty = true; },
  };
  if (window.gia) window.gia.hilltop = api;
  raf = requestAnimationFrame(frame);
  canvas.focus();
  return api;
}
