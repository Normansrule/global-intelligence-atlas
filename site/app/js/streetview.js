// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.72: drop in. Drag the figure (pegman.js) onto the map, or press P, and this opens over
// the whole window with two ways to see the spot:
//   Street view: walk through street-level pictures that people have shared openly. 360° panoramas wrap all the way
//     round you; ordinary photos hang in front of you the way the camera faced. Arrows on the ground (or the arrow
//     keys) step to the next picture in that direction. Pictures: Panoramax (keyless) and, with your own token,
//     Mapillary.
//   Photo view: the spot pieced together from openly licensed photos (Wikimedia Commons, plus flat Panoramax
//     pictures). Each photo stands where it was taken, turned the way the camera faced, over the satellite picture
//     of the ground. Orbit round, then click a photo to step into it and turn from one to the next.
// Loaded the first time the figure is used, so it costs nothing at start-up.
import { THREE } from '../vendor/vendor.min.mjs';
import { getFeed } from './feeds.js';
import { drapeTiles, tileCorner } from './hillmath.js';
import {
  parsePanoramax, parseMapillary, parseCommons, guessHeadings, nearest, neighbours, stepAhead, layoutPhotos, turnTo,
  bboxAround, toXY, distM, compass, dateWords, ageWords, RADII, angleDiff, photoCentre,
} from './svmath.js';

const D = Math.PI / 180;
const IMAGERY = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const PANORAMAX = (b, n) => `https://api.panoramax.xyz/api/search?bbox=${b.map((v) => v.toFixed(6)).join(',')}&limit=${n}`;
const MAPILLARY = (b, n, t) => `https://graph.mapillary.com/images?access_token=${encodeURIComponent(t)}&fields=id,computed_geometry,geometry,compass_angle,computed_compass_angle,is_pano,captured_at,thumb_256_url,thumb_2048_url,thumb_original_url,creator&bbox=${b.map((v) => v.toFixed(6)).join(',')}&limit=${n}`;
const COMMONS = (lat, lng, r) => `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=${lat.toFixed(5)}%7C${lng.toFixed(5)}&ggsradius=${r}&ggslimit=50&ggsnamespace=6&prop=imageinfo%7Ccoordinates%7Crevisions&iiprop=url%7Cextmetadata%7Csize%7Cmime&iiurlwidth=1024&iiextmetadatafilter=LicenseShortName%7CArtist%7CImageDescription%7CDateTimeOriginal%7CObjectName&coprop=type%7Cname&coprimary=all&colimit=max&rvprop=content&rvslots=main`;
const TOKEN_KEY = 'gia-mapillary-token';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
export const mapillaryToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
const SRC_NAME = { panoramax: 'Panoramax', mapillary: 'Mapillary', commons: 'Wikimedia Commons' };
const HEAD_WORDS = { camera: 'the way the camera recorded it was facing', object: 'towards the place the photo shows', guess: 'towards the middle of the other photos here (the file does not say which way the camera faced)' };

/** Street-level pictures within r metres of a point, from every source we can use. */
export async function picturesNear(at, r, limit = 200) {
  const b = bboxAround(at, r); const jobs = [getFeed('panoramax', PANORAMAX(b, limit), { ttl: 3600_000 }).then(parsePanoramax)];
  const tok = mapillaryToken(); if (tok) jobs.push(getFeed('mapillary', MAPILLARY(b, Math.min(limit, 500), tok), { ttl: 3600_000, proxy: false }).then(parseMapillary));
  const got = await Promise.allSettled(jobs);
  if (got.every((g) => g.status === 'rejected')) throw got[0].reason;
  return got.flatMap((g) => (g.status === 'fulfilled' ? g.value : []));
}
/** The nearest street-level picture to a point, looking further out step by step (RADII). */
export async function findStart(at) {
  let err = null;
  for (const r of RADII) {
    try { const pics = await picturesNear(at, r, r > 600 ? 400 : 200); const p = nearest(pics, at); if (p) return { pic: p, pics, r, far: distM(at, p) }; } catch (e) { err = e; }
  }
  if (err) throw err; return null;
}

export function openStreetView({ lat, lng, label = 'this spot', mode = 'street', onClose = () => {}, toast = () => {} }) {
  const back = document.activeElement; const spot = { lat, lng };
  const ov = document.createElement('div'); ov.className = 'sv-overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', `Drop-in view of ${label}`);
  ov.innerHTML = `<canvas class="sv-canvas" tabindex="0"></canvas>
    <div class="sv-flat" hidden></div>
    <div class="sv-arrows" role="group" aria-label="Walk to the next picture"></div>
    <div class="sv-top">
      <div class="sv-title"><b class="sv-h">Street view</b><span class="sv-where">${esc(label)}</span></div>
      <div class="sv-ctl" role="toolbar" aria-label="Drop-in view controls">
        <div class="seg" role="radiogroup" aria-label="How to see this spot">
          <button role="radio" data-sv-mode="street" aria-checked="${mode === 'street'}" title="Walk through street-level pictures">Street view</button>
          <button role="radio" data-sv-mode="photos" aria-checked="${mode === 'photos'}" title="The spot pieced together from everyone’s photos">Photo view</button>
        </div>
        <button class="btn ghost" data-sv="sources" aria-expanded="false">Sources</button>
        <button class="btn ghost" data-sv="close" aria-label="Close the drop-in view (Esc)">Close</button>
      </div>
    </div>
    <div class="sv-src" hidden role="region" aria-label="Where the pictures come from"></div>
    <div class="sv-card" role="region" aria-live="polite" aria-label="About this picture"></div>
    <div class="sv-mini" aria-hidden="true"><div class="sv-mini-tiles"></div><i class="sv-me"></i></div>
    <div class="sv-turn" role="group" aria-label="Look around">
      <button class="btn ghost" data-sv-turn="left" aria-label="Turn left">◀</button><button class="btn ghost" data-sv-turn="fwd" aria-label="Step forward">▲</button>
      <button class="btn ghost" data-sv-turn="right" aria-label="Turn right">▶</button><button class="btn ghost" data-sv-turn="in" aria-label="Zoom in">+</button>
      <button class="btn ghost" data-sv-turn="back" aria-label="Step back">▼</button><button class="btn ghost" data-sv-turn="out" aria-label="Zoom out">−</button>
    </div>
    <div class="sv-strip" role="group" aria-label="Photos of this spot" hidden></div>
    <p class="sv-hud" aria-live="polite">Looking for pictures near ${esc(label)}…</p>
    <p class="sv-attr"></p>`;
  document.body.append(ov);
  const $ = (s) => ov.querySelector(s);
  const canvas = $('.sv-canvas'); const hud = $('.sv-hud'); const card = $('.sv-card'); const arrowsEl = $('.sv-arrows'); const attr = $('.sv-attr'); const strip = $('.sv-strip'); const flat = $('.sv-flat');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch { renderer = null; }
  renderer?.setPixelRatio(Math.min(2, devicePixelRatio));
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');

  const st = {
    mode, yaw: 0, pitch: 0, fov: 75, pic: null, steps: [], pool: new Map(), seen: [], disposed: false, busy: false, notes: [],
    photos: [], laid: [], inPhoto: null, orbit: { az: 200, el: 32, dist: 170, cx: 0, cy: 0 }, photoReady: false, dirty: true, glFailed: !renderer,
  };
  /** The colour drawn at the top and the foot of the view just now, as [[r, g, b], [r, g, b]] (used by the tests). */
  function sample() {
    if (!renderer) return null; const gl = renderer.getContext(); st.dirty = true; frame(performance.now());
    const px = (y) => { const b = new Uint8Array(4); gl.readPixels(Math.floor(canvas.width / 2), y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return [b[0], b[1], b[2]]; };
    return [px(canvas.height - 12), px(12)];
  }
  const api = { sample, get mode() { return st.mode; }, get pic() { return st.pic; }, get steps() { return st.steps; }, get photos() { return st.laid; }, get inPhoto() { return st.inPhoto; }, get yaw() { return st.yaw; }, setMode, go, stepTo, enterPhoto, leavePhoto, turnPhoto, close, look: (y) => { st.yaw = ((y % 360) + 360) % 360; st.dirty = true; }, ready: null, photosReady: null };

  // ------------------------------------------------------------------ the street scene
  const sScene = new THREE.Scene(); sScene.background = new THREE.Color(0x0b1220);
  const sCam = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 2000);
  const sphereGeo = new THREE.SphereGeometry(500, 64, 32); sphereGeo.scale(-1, 1, 1);
  let panoMesh = null; let oldMesh = null; let fade = null;
  /** A picture as a mesh: a sphere round you for a panorama, a frame hung in front of you for a photo. */
  function meshFor(pic, tex) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
    const h = pic.heading ?? 0;
    if (pic.pano) { const m = new THREE.Mesh(sphereGeo, mat); m.rotation.y = -(h + 90) * D; return m; }
    const asp = tex.image ? tex.image.width / tex.image.height : 4 / 3; const dist = 12; const w = 2 * dist * Math.tan((pic.fov || 65) * D / 2); const g = new THREE.PlaneGeometry(w, w / asp);
    const m = new THREE.Mesh(g, mat); m.position.set(Math.sin(h * D) * dist, -(pic.pitch || 0) * D * dist, -Math.cos(h * D) * dist); m.rotation.y = -h * D; return m;
  }
  const texCache = new Map();
  function texture(url) {
    if (texCache.has(url)) return texCache.get(url);
    const p = new Promise((resolve, reject) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; resolve(t); }, undefined, () => reject(new Error('picture did not load'))));
    texCache.set(url, p); p.catch(() => texCache.delete(url)); return p;
  }

  async function show(pic, how = 'jump') {
    const token = (show.token = (show.token ?? 0) + 1);
    hud.textContent = `Loading the picture${pic.pano ? ' (a 360° panorama)' : ''}…`;
    let tex = null;
    if (renderer && !st.glFailed) { try { tex = await texture(pic.sd); } catch { tex = null; } }
    if (token !== show.token || st.disposed) return;
    const wasYaw = st.yaw; const prev = st.pic;
    st.pic = pic; st.seen.push(pic.id); if (st.seen.length > 400) st.seen.shift();
    if (how === 'jump') { st.yaw = pic.heading ?? st.yaw; st.pitch = 0; } else st.yaw = wasYaw; // walking keeps the way you look
    if (tex) {
      flat.hidden = true; canvas.hidden = false;
      if (oldMesh) { oldMesh.removeFromParent(); oldMesh.geometry !== sphereGeo && oldMesh.geometry.dispose(); oldMesh.material.dispose(); }
      oldMesh = panoMesh; panoMesh = meshFor(pic, tex); sScene.add(panoMesh);
      fade = { t0: performance.now(), ms: reduceMotion ? 1 : how === 'walk' ? 520 : 380, walk: how === 'walk', fov0: st.fov };
      if (pic.pano && pic.hd && pic.hd !== pic.sd && renderer.capabilities.maxTextureSize >= 8192) texture(pic.hd).then((t) => { if (st.pic === pic && panoMesh && !st.disposed) { panoMesh.material.map = t; panoMesh.material.needsUpdate = true; st.dirty = true; } }).catch(() => {});
    } else { // drawn flat: no WebGL, or the host would not let the picture into WebGL
      canvas.hidden = true; flat.hidden = false;
      flat.innerHTML = `<img src="${esc(pic.sd)}" alt="Street-level picture${pic.heading != null ? ` looking ${compass(pic.heading)}` : ''}" data-fallback="hide"/>`;
    }
    st.steps = neighbours([...st.pool.values()], pic);
    writeCard(); drawArrows(); mini(); st.dirty = true;
    hud.textContent = st.steps.length ? 'Drag to look around. Click an arrow, or press ↑, to walk on.' : 'No other pictures close by: this is as far as anyone has walked here.';
    if (prev && how === 'walk') api.onWalk?.(pic, prev);
    if (st.steps.length < 3) top(pic); // load the pictures round the new spot
  }
  async function top(pic) {
    try { const more = await picturesNear(pic, 70, 200); let added = 0; for (const p of more) if (!st.pool.has(p.id)) { st.pool.set(p.id, p); added++; } if (added && st.pic === pic) { st.steps = neighbours([...st.pool.values()], pic); drawArrows(); mini(); } } catch { /* the walk just stops here */ }
  }
  async function go(step) {
    if (!step) return; let pic = step.pic ?? step;
    if (pic.stub) { // the next picture in a sequence we have not loaded yet
      try { const j = await getFeed('panoramax', pic.href, { ttl: 3600_000 }); pic = parsePanoramax({ features: [j] })[0] ?? null; } catch { pic = null; }
      if (!pic) { hud.textContent = 'That picture did not load.'; return; }
      st.pool.set(pic.id, pic);
    }
    await show(pic, 'walk');
  }
  function stepTo(dir = 'fwd') { const s = stepAhead(st.steps, dir === 'back' ? st.yaw + 180 : st.yaw); if (s) go(s); else hud.textContent = dir === 'back' ? 'No picture behind you.' : 'No picture that way: turn towards an arrow.'; }

  function writeCard() {
    const p = st.pic; if (!p) return;
    const when = dateWords(p.date); const age = ageWords(p.date);
    card.innerHTML = `<p class="sv-meta"><b>${p.pano ? '360° panorama' : 'Photo'}</b>${p.heading != null ? `, looking ${compass(p.heading)}` : ''}${when ? ` · taken ${esc(when)}${age ? ` (${esc(age)})` : ''}` : ''}</p>
      <p class="sv-by">${p.by ? `by ${esc(p.by)} · ` : ''}${esc(p.licence)} · <a href="${esc(p.page)}" target="_blank" rel="noopener">on ${SRC_NAME[p.src]}</a></p>
      ${p.pano ? '' : '<p class="sv-how">An ordinary photo, not a panorama: it shows only the way the camera faced.</p>'}
      ${distM(spot, p) > 60 ? `<p class="sv-far">The nearest picture is ${Math.round(distM(spot, p))} m ${compass(Math.atan2(...toXY(spot, p.lat, p.lng)) / D)} of where you dropped in.</p>` : ''}`;
    attr.textContent = `Street-level pictures: ${[...new Set([...st.pool.values()].map((x) => SRC_NAME[x.src]))].join(', ') || 'Panoramax'} contributors, each under its own licence (shown above).`;
  }
  // arrows on the ground: HTML buttons placed where each direction meets the street, 6 m ahead
  function drawArrows() {
    arrowsEl.innerHTML = st.mode !== 'street' ? '' : st.steps.map((s, i) => `<button class="sv-arrow" data-sv-step="${i}" aria-label="Walk ${esc(s.words)}" title="${esc(s.words)}"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 26 20 12l12 14-12-5z"/></svg></button>`).join('');
    placeArrows();
  }
  const v3 = new THREE.Vector3();
  function placeArrows() {
    if (st.mode !== 'street') return;
    const w = ov.clientWidth; const h = ov.clientHeight; let i = 0;
    for (const b of arrowsEl.children) {
      const s = st.steps[i++]; if (!s) continue;
      const r = canvas.hidden ? 4 : Math.min(6, Math.max(3.5, s.dist * 0.5));
      if (canvas.hidden) { // flat picture: a ring of arrows along the foot of the window
        const rel = ((((s.bearing - st.yaw) % 360) + 540) % 360) - 180; b.style.transform = `translate(${w / 2 + rel / 180 * w * 0.42 - 22}px, ${h - 150}px) rotate(${rel}deg)`; b.hidden = false; continue;
      }
      v3.set(Math.sin(s.bearing * D) * r, -2.2, -Math.cos(s.bearing * D) * r).project(sCam);
      if (v3.z > 1 || v3.z < -1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { b.hidden = true; continue; }
      const rel = ((((s.bearing - st.yaw) % 360) + 540) % 360) - 180;
      b.hidden = false; b.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w - 22}px, ${(-v3.y * 0.5 + 0.5) * h - 22}px) perspective(160px) rotateX(${Math.min(62, 40 + st.pitch * -0.5)}deg) rotate(${rel}deg)`;
    }
  }
  // the little map in the corner: the satellite picture, every picture near you as a dot, and where you look
  function mini() {
    const box = $('.sv-mini'); const tiles = $('.sv-mini-tiles'); const p = st.mode === 'street' ? st.pic : st.inPhoto ?? spot; if (!p) return;
    const z = 18; const n = 2 ** z; const r = p.lat * D; const fx = ((p.lng + 180) / 360) * n; const fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
    const W = box.clientWidth || 160; const tx = Math.floor(fx); const ty = Math.floor(fy); let html = '';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) html += `<img alt="" src="${IMAGERY(z, tx + dx, ty + dy)}" style="left:${(tx + dx - fx) * 256 + W / 2}px;top:${(ty + dy - fy) * 256 + W / 2}px" data-fallback="hide"/>`;
    const toPx = (q) => { const qr = q.lat * D; return [(((q.lng + 180) / 360) * n - fx) * 256 + W / 2, (((1 - Math.log(Math.tan(qr) + 1 / Math.cos(qr)) / Math.PI) / 2) * n - fy) * 256 + W / 2]; };
    const dots = st.mode === 'street' ? [...st.pool.values()] : st.laid;
    for (const q of dots.slice(0, 400)) { const [x, y] = toPx(q); if (x < 0 || y < 0 || x > W || y > W) continue; html += `<b class="sv-dot${q.pano ? ' pano' : ''}" style="left:${x}px;top:${y}px"></b>`; }
    tiles.innerHTML = html; $('.sv-me').style.transform = `translate(-50%, -50%) rotate(${st.mode === 'street' ? st.yaw : st.inPhoto ? st.inPhoto.yaw : st.orbit.az + 180}deg)`;
  }

  // ------------------------------------------------------------------ the photo scene
  const pScene = new THREE.Scene(); const pCam = new THREE.PerspectiveCamera(55, 16 / 9, 1, 8000);
  const skyTop = new THREE.Color(0x3d78c2); const skyLow = new THREE.Color(0xc9dbe8); pScene.background = skyLow.clone(); pScene.fog = new THREE.Fog(skyLow.clone(), 900, 2600);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.ShaderMaterial({ uniforms: { a: { value: skyLow }, b: { value: skyTop } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float vH; void main() { vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 a; uniform vec3 b; varying float vH; void main() { gl_FragColor = vec4(mix(a, b, pow(max(vH, 0.0), 0.6)), 1.0); }' }));
  pScene.add(sky);
  const frames = []; let ground = null;
  const camAnim = { a: null };
  async function buildPhotos() {
    hud.textContent = 'Gathering the openly licensed photos taken around here…';
    const [c, px] = await Promise.allSettled([getFeed('commons', COMMONS(lat, lng, 500), { ttl: 3600_000 }), picturesNear(spot, 150, 300)]);
    if (st.disposed) return;
    let photos = c.status === 'fulfilled' ? parseCommons(c.value) : [];
    if (c.status === 'rejected') st.notes.push('Wikimedia Commons did not answer.');
    // flat street pictures help too: one per 15 m square, so a walked street does not drown the rest
    const cells = new Set();
    for (const p of (px.status === 'fulfilled' ? px.value : [])) { if (p.pano || p.heading == null) continue; const [x, y] = toXY(spot, p.lat, p.lng); const k = `${Math.round(x / 15)},${Math.round(y / 15)}`; if (cells.has(k)) continue; cells.add(k); photos.push({ ...p, headingFrom: 'camera', title: `Street photo looking ${compass(p.heading)}`, aspect: 4 / 3 }); if (cells.size >= 24) break; }
    photos = guessHeadings(photos);
    st.laid = layoutPhotos(photos, spot).slice(0, 70);
    // two frames from one place, turned the same way, would hide each other: stack them
    for (let i = 0; i < st.laid.length; i++) { const a = st.laid[i]; a.lift = 0; for (let j = 0; j < i; j++) { const b = st.laid[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < 7 && angleDiff(a.yaw, b.yaw) < 25) a.lift = Math.max(a.lift, b.lift + b.h + 0.6); } }
    await groundDrape();
    if (st.disposed) return;
    { const c = photoCentre(st.laid); st.orbit.cx = c.x; st.orbit.cy = c.y; st.orbit.dist = c.dist; const o = orbitPose(); camNow.pos.copy(o.pos); camNow.look.copy(o.look); }
    for (const p of st.laid) addFrame(p);
    strip.innerHTML = st.laid.map((p, i) => `<button data-sv-photo="${i}" title="${esc(p.title)}"><img src="${esc(p.thumb)}" alt="${esc(p.title)}" loading="lazy" data-fallback="hide"/></button>`).join('');
    st.photoReady = true; st.dirty = true; mini();
    const how = { camera: 0, object: 0, guess: 0 }; for (const p of st.laid) how[p.headingFrom ?? 'guess']++;
    hud.textContent = st.laid.length ? `${st.laid.length} photos stand where they were taken. Drag to walk round, click one to step into it.` : 'Nobody has shared an openly licensed photo taken within 450 m of here yet.';
    card.innerHTML = st.laid.length ? `<p class="sv-meta"><b>Photo view</b> · ${st.laid.length} photos from ${[...new Set(st.laid.map((p) => SRC_NAME[p.src]))].join(' and ')}</p><p class="repr" role="note">The photos are real. Where they stand is where each was taken; ${how.camera + how.object} face the way their file says, ${how.guess} are turned towards the middle of the others because their file does not say. The arrangement is a representation of this spot, not a 3D scan.</p>` : `<p class="repr" role="note">No photo data here: only the satellite picture of the ground.</p>`;
    attr.textContent = 'Photos: Wikimedia Commons and Panoramax contributors, each under its own licence (shown on the photo) · Ground: imagery © Esri, Maxar, Earthstar Geographics';
  }
  async function groundDrape() {
    const d = drapeTiles(lat, lng, 520, 36); if (!d) return;
    const c = document.createElement('canvas'); c.width = d.nx * 256; c.height = d.ny * 256; const g = c.getContext('2d'); g.fillStyle = '#5e6b58'; g.fillRect(0, 0, c.width, c.height);
    await Promise.all(d.tiles.map(([x, y]) => new Promise((res) => { const img = new Image(); img.crossOrigin = 'anonymous'; const t = setTimeout(res, 12000); img.onload = () => { clearTimeout(t); g.drawImage(img, (x - d.x0) * 256, (y - d.y0) * 256); res(); }; img.onerror = () => { clearTimeout(t); res(); }; img.src = IMAGERY(d.z, x, y); })));
    const nw = tileCorner(d.x0, d.y0, d.z); const se = tileCorner(d.x0 + d.nx, d.y0 + d.ny, d.z);
    const [x0, y0] = toXY(spot, nw[0], nw[1]); const [x1, y1] = toXY(spot, se[0], se[1]);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    ground = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y0 - y1), new THREE.MeshBasicMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set((x0 + x1) / 2, 0, -(y0 + y1) / 2); pScene.add(ground);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3, 4.2, 40), new THREE.MeshBasicMaterial({ color: 0xffd166 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; pScene.add(ring); // where you dropped in
  }
  const frameMat = new THREE.MeshBasicMaterial({ color: 0xf4f6fa }); const stemMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
  function addFrame(p) {
    const grp = new THREE.Group(); grp.position.set(p.x, 2.2 + p.lift + p.h / 2, -p.y); grp.rotation.y = -p.yaw * D;
    const border = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 0.35, p.h + 0.35), frameMat); border.position.z = -0.02; grp.add(border);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 0.35, p.h + 0.35), new THREE.MeshBasicMaterial({ color: 0x223044 })); back.rotation.y = Math.PI; back.position.z = -0.04; grp.add(back);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ color: 0x8090a0 })); grp.add(pic);
    pScene.add(grp);
    const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.cx, 0.3, -p.cy), new THREE.Vector3(p.x, 2.2 + p.lift, -p.y)]), stemMat); pScene.add(stem);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16), new THREE.MeshBasicMaterial({ color: p.src === 'commons' ? 0x7cc4ff : 0xffd166 })); dot.rotation.x = -Math.PI / 2; dot.position.set(p.cx, 0.25, -p.cy); pScene.add(dot);
    pic.userData.photo = p; border.userData.photo = p; frames.push({ p, grp, pic });
    texture(p.sd).then((t) => { if (st.disposed) return; pic.material.map = t; pic.material.color.set(0xffffff); pic.material.needsUpdate = true; st.dirty = true; }).catch(() => { pic.material.color.set(0x444c58); });
  }
  function orbitPose() { const o = st.orbit; const e = o.el * D; const a = o.az * D; return { pos: new THREE.Vector3(o.cx + Math.sin(a) * Math.cos(e) * o.dist, Math.sin(e) * o.dist + 2, -o.cy - Math.cos(a) * Math.cos(e) * o.dist), look: new THREE.Vector3(o.cx, 5, -o.cy) }; }
  /** Where to stand to see a photo fill most of the window: behind its frame, on its own line of sight. */
  function photoPose(p) {
    const asp = ov.clientWidth / Math.max(1, ov.clientHeight); const vf = pCam.fov * D; const hf = 2 * Math.atan(Math.tan(vf / 2) * asp);
    const dist = Math.max((p.w / 2) / Math.tan(hf / 2), (p.h / 2) / Math.tan(vf / 2)) / 0.74;
    const c = new THREE.Vector3(p.x, 2.2 + p.lift + p.h / 2, -p.y); const dir = new THREE.Vector3(Math.sin(p.yaw * D), 0, -Math.cos(p.yaw * D));
    return { pos: c.clone().addScaledVector(dir, -dist), look: c };
  }
  const camNow = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  function moveCam(to, ms = 1100) { camAnim.a = reduceMotion ? null : { t0: performance.now(), ms, from: { pos: camNow.pos.clone(), look: camNow.look.clone() }, to }; if (!camAnim.a) { camNow.pos.copy(to.pos); camNow.look.copy(to.look); } st.dirty = true; }
  function enterPhoto(i) {
    const p = typeof i === 'number' ? st.laid[i] : i; if (!p) return;
    st.inPhoto = p; moveCam(photoPose(p));
    const hw = HEAD_WORDS[p.headingFrom ?? 'guess'];
    card.innerHTML = `<p class="sv-meta"><b>${esc(p.title)}</b>${p.date ? ` · ${esc(dateWords(p.date) || p.date)}` : ''}</p>${p.about && p.about !== p.title ? `<p class="sv-about">${esc(p.about)}</p>` : ''}
      <p class="sv-by">${esc(p.by)} · ${esc(p.licence)} · <a href="${esc(p.page)}" target="_blank" rel="noopener">on ${SRC_NAME[p.src]}</a></p>
      <p class="sv-how">Taken ${Math.round(Math.hypot(p.cx, p.cy))} m ${compass(Math.atan2(p.cx, p.cy) / D)} of the spot, facing ${compass(p.yaw)}: turned ${esc(hw)}.</p>
      <p class="row"><button class="btn ghost" data-sv-pturn="-1" aria-label="The next photo to the left">◀ Left</button><button class="btn ghost" data-sv="out">Step back out</button><button class="btn ghost" data-sv-pturn="1" aria-label="The next photo to the right">Right ▶</button></p>`;
    for (const b of strip.children) b.setAttribute('aria-current', String(b.dataset.svPhoto === String(st.laid.indexOf(p))));
    hud.textContent = '← and → turn to the next photo, Esc or ↓ steps back out.'; mini();
  }
  function leavePhoto() { if (!st.inPhoto) return; st.inPhoto = null; moveCam(orbitPose()); for (const b of strip.children) b.removeAttribute('aria-current'); hud.textContent = 'Drag to walk round, click a photo to step into it.'; card.innerHTML = ''; mini(); }
  function turnPhoto(dir) { if (!st.inPhoto) return; const n = turnTo(st.laid, st.inPhoto, dir); if (n) enterPhoto(n); else hud.textContent = `No other photo turned further ${dir < 0 ? 'left' : 'right'}.`; }

  // ------------------------------------------------------------------ modes
  async function setMode(m) {
    st.mode = m; for (const b of ov.querySelectorAll('[data-sv-mode]')) b.setAttribute('aria-checked', String(b.dataset.svMode === m));
    $('.sv-h').textContent = m === 'street' ? 'Street view' : 'Photo view'; ov.dataset.svView = m; strip.hidden = m !== 'photos'; flat.hidden = true; canvas.hidden = false;
    canvas.setAttribute('aria-label', m === 'street' ? 'Street-level picture. Drag or use the arrow keys to look around; up and down walk to the next picture.' : 'The photos taken here, each standing where it was taken. Drag to walk round; the list of photos below opens each one.');
    if (m === 'street') {
      if (!st.pic) await (api.ready ??= startStreet()); else { show(st.pic, 'stay'); }
    } else {
      arrowsEl.innerHTML = '';
      if (!st.photoReady) { const o = orbitPose(); camNow.pos.copy(o.pos); camNow.look.copy(o.look); await (api.photosReady ??= buildPhotos()); } else { hud.textContent = 'Drag to walk round, click a photo to step into it.'; card.innerHTML = ''; st.inPhoto = null; moveCam(orbitPose(), 1); }
    }
    mini(); st.dirty = true;
  }
  async function startStreet() {
    let s = null; let failed = false;
    try { s = await findStart(spot); } catch { failed = true; }
    if (st.disposed) return api;
    if (!s) {
      hud.textContent = failed ? 'The street-level picture services did not answer. Try again in a moment, or use Photo view.' : 'No one has shared a street-level picture within 2.5 km of here yet.';
      card.innerHTML = `<p class="repr" role="note">No street-level picture data here. You can <button class="btn ghost" data-sv-mode="photos">see the photos taken nearby</button>, or add your own on <a href="https://panoramax.fr" target="_blank" rel="noopener">Panoramax</a> or <a href="https://www.mapillary.com/app/?lat=${lat}&lng=${lng}&z=16" target="_blank" rel="noopener">Mapillary</a>.</p>`;
      return api;
    }
    for (const p of s.pics) st.pool.set(p.id, p);
    await show(s.pic, 'jump');
    return api;
  }

  // ------------------------------------------------------------------ drawing
  let raf = 0; const t0 = performance.now();
  function size() { const w = ov.clientWidth; const h = ov.clientHeight; if (renderer && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio()))) { renderer.setSize(w, h, false); st.dirty = true; } sCam.aspect = pCam.aspect = w / Math.max(1, h); }
  function frame(t) {
    if (st.disposed) return; raf = requestAnimationFrame(frame);
    if (!ov.isConnected) { close(); return; }
    size();
    if (st.mode === 'street') {
      if (fade) {
        const k = Math.min(1, (t - fade.t0) / fade.ms); const e = ease(k);
        if (panoMesh) panoMesh.material.opacity = e; if (oldMesh) oldMesh.material.opacity = 1 - e;
        st.fov = fade.walk ? fade.fov0 * (1 - 0.12 * Math.sin(k * Math.PI)) : st.fov; // a small lunge forward as you step
        if (k >= 1) { if (fade.walk) st.fov = fade.fov0; if (oldMesh) { oldMesh.removeFromParent(); oldMesh.geometry !== sphereGeo && oldMesh.geometry.dispose(); oldMesh.material.dispose(); oldMesh = null; } fade = null; }
        st.dirty = true;
      }
      if (!st.dirty || !renderer || canvas.hidden) { if (canvas.hidden && st.dirty) { placeArrows(); st.dirty = false; } return; }
      st.dirty = false; sCam.fov = st.fov; sCam.updateProjectionMatrix();
      const cp = Math.cos(st.pitch * D); sCam.lookAt(Math.sin(st.yaw * D) * cp, Math.sin(st.pitch * D), -Math.cos(st.yaw * D) * cp);
      renderer.render(sScene, sCam); placeArrows(); $('.sv-me').style.transform = `translate(-50%, -50%) rotate(${st.yaw}deg)`;
    } else {
      if (camAnim.a) { const a = camAnim.a; const k = Math.min(1, (t - a.t0) / a.ms); const e = ease(k); camNow.pos.lerpVectors(a.from.pos, a.to.pos, e); camNow.look.lerpVectors(a.from.look, a.to.look, e); if (k >= 1) camAnim.a = null; st.dirty = true; }
      else if (!st.inPhoto && !drag && !reduceMotion && st.photoReady && t - lastTouch > 6000) { st.orbit.az = (st.orbit.az + 0.03) % 360; const o = orbitPose(); camNow.pos.copy(o.pos); camNow.look.copy(o.look); st.dirty = true; } // a slow turn while you look
      if (!st.dirty || !renderer) return; st.dirty = false;
      pCam.position.copy(camNow.pos); pCam.lookAt(camNow.look); pCam.updateProjectionMatrix(); sky.position.copy(pCam.position);
      renderer.render(pScene, pCam);
    }
  }
  raf = requestAnimationFrame(frame);

  // ------------------------------------------------------------------ input
  let drag = null; let lastTouch = 0; let moved = 0;
  const turn = (dy, dp) => { st.yaw = (((st.yaw + dy) % 360) + 360) % 360; st.pitch = Math.max(-80, Math.min(80, st.pitch + dp)); st.dirty = true; };
  const zoom = (k) => { if (st.mode === 'street') st.fov = Math.max(25, Math.min(95, st.fov * k)); else if (!st.inPhoto) { st.orbit.dist = Math.max(25, Math.min(900, st.orbit.dist * k)); const o = orbitPose(); camNow.pos.copy(o.pos); camNow.look.copy(o.look); } st.dirty = true; };
  canvas.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY }; moved = 0; canvas.setPointerCapture(e.pointerId); lastTouch = performance.now(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return; const dx = e.clientX - drag.x; const dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag = { x: e.clientX, y: e.clientY }; lastTouch = performance.now();
    if (st.mode === 'street') { const k = st.fov / 75 * 0.18; turn(-dx * k, dy * k); }
    else if (!st.inPhoto) { st.orbit.az = (st.orbit.az - dx * 0.3 + 360) % 360; st.orbit.el = Math.max(8, Math.min(85, st.orbit.el + dy * 0.2)); const o = orbitPose(); camNow.pos.copy(o.pos); camNow.look.copy(o.look); camAnim.a = null; st.dirty = true; }
  });
  const ray = new THREE.Raycaster(); const nd = new THREE.Vector2();
  canvas.addEventListener('pointerup', (e) => {
    const wasDrag = moved > 6; drag = null; if (wasDrag) return;
    const r = canvas.getBoundingClientRect(); nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (st.mode === 'street') { // a click on the street walks the way you clicked
      ray.setFromCamera(nd, sCam); const d = ray.ray.direction; if (d.y > -0.05) return;
      const b = ((Math.atan2(d.x, -d.z) / D) + 360) % 360; const s = stepAhead(st.steps, b); if (s) go(s);
    } else {
      ray.setFromCamera(nd, pCam); const hit = ray.intersectObjects(frames.flatMap((f) => [f.pic]), false)[0];
      if (hit) enterPhoto(hit.object.userData.photo); else if (st.inPhoto) leavePhoto();
    }
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); lastTouch = performance.now(); zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  const keys = (e) => {
    if (e.key !== 'Tab') e.stopPropagation(); // the globe's own keys (W, V, P…) wait while you are down here
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!$('.sv-src').hidden) { $('.sv-src').hidden = true; $('[data-sv=sources]').setAttribute('aria-expanded', 'false'); $('[data-sv=sources]').focus(); } else if (st.inPhoto) leavePhoto(); else close(); return; }
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'Tab') { // keep the keyboard inside the view while it is open
      const f = [...ov.querySelectorAll('button:not([hidden]), a[href], input, canvas[tabindex]')].filter((el) => el.offsetParent !== null || el === canvas);
      if (!f.length) return; const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      return;
    }
    if (e.target !== canvas && e.target !== ov) return;
    lastTouch = performance.now();
    if (st.mode === 'street') {
      if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-8, 0); } else if (e.key === 'ArrowRight') { e.preventDefault(); turn(8, 0); }
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); stepTo('fwd'); } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); stepTo('back'); }
      else if (e.key === 'PageUp') turn(0, 6); else if (e.key === 'PageDown') turn(0, -6);
    } else if (st.inPhoto) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); turnPhoto(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); turnPhoto(1); } else if (e.key === 'ArrowDown') { e.preventDefault(); leavePhoto(); }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); st.orbit.az = (st.orbit.az + (e.key === 'ArrowLeft' ? 10 : -10) + 360) % 360; moveCam(orbitPose(), 250); }
    else if (e.key === 'ArrowUp' && st.laid.length) { e.preventDefault(); enterPhoto(0); }
    if (e.key === '+' || e.key === '=') zoom(1 / 1.15); else if (e.key === '-' || e.key === '_') zoom(1.15);
  };
  ov.addEventListener('keydown', keys);
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.svMode) setMode(b.dataset.svMode);
    else if (b.dataset.svStep != null) go(st.steps[+b.dataset.svStep]);
    else if (b.dataset.svPhoto != null) enterPhoto(+b.dataset.svPhoto);
    else if (b.dataset.svPturn) turnPhoto(+b.dataset.svPturn);
    else if (b.dataset.svTurn) {
      const t = b.dataset.svTurn;
      if (t === 'in' || t === 'out') zoom(t === 'in' ? 1 / 1.2 : 1.2);
      else if (st.mode === 'street') { if (t === 'left') turn(-20, 0); else if (t === 'right') turn(20, 0); else stepTo(t); }
      else if (st.inPhoto) { if (t === 'left' || t === 'right') turnPhoto(t === 'left' ? -1 : 1); else if (t === 'back') leavePhoto(); }
      else if (t === 'left' || t === 'right') { st.orbit.az = (st.orbit.az + (t === 'left' ? 20 : -20) + 360) % 360; moveCam(orbitPose(), 300); } else if (t === 'fwd' && st.laid.length) enterPhoto(0); else if (t === 'back') zoom(1.25);
    }
    else if (b.dataset.sv === 'out') leavePhoto();
    else if (b.dataset.sv === 'close') close();
    else if (b.dataset.sv === 'sources') { const s = $('.sv-src'); s.hidden = !s.hidden; b.setAttribute('aria-expanded', String(!s.hidden)); if (!s.hidden) sourcesPanel(); }
    else if (b.dataset.sv === 'token') { const v = $('#sv-token').value.trim(); try { if (v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } toast(v ? 'Mapillary pictures will be added from the next spot you drop in.' : 'Mapillary token removed.'); sourcesPanel(); $('#sv-token')?.focus(); }
  });
  function sourcesPanel() {
    const has = !!mapillaryToken();
    $('.sv-src').innerHTML = `<h3>Where the pictures come from</h3>
      <p><b>Panoramax</b>: street-level pictures shared under open licences (mostly CC BY-SA 4.0), no key needed.</p>
      <p><b>Mapillary</b>: ${has ? 'added, with your token.' : 'add your own free client token to include its pictures too.'} The token stays in this browser and is sent only to Mapillary.</p>
      <p class="row"><label for="sv-token">Mapillary client token</label> <input id="sv-token" type="password" autocomplete="off" value="${has ? '••••••••' : ''}" placeholder="MLY|…"/> <button class="btn ghost" data-sv="token">${has ? 'Save' : 'Add'}</button></p>
      <p><b>Wikimedia Commons</b>: photos with a recorded camera position, under each file’s own free licence.</p>
      <p>Also look here on <a href="https://kartaview.org/map/@${lat},${lng},17z" target="_blank" rel="noopener">KartaView</a> or <a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}" target="_blank" rel="noopener">Google Street View</a> (opens their sites).</p>`;
    const inp = $('#sv-token'); inp?.addEventListener('focus', () => { if (inp.value.startsWith('•')) inp.value = ''; }, { once: true });
  }
  addEventListener('resize', () => { st.dirty = true; });

  function close() {
    if (st.disposed) return; st.disposed = true; cancelAnimationFrame(raf);
    const at = st.mode === 'street' && st.pic ? { lat: st.pic.lat, lng: st.pic.lng } : null;
    for (const s of [sScene, pScene]) s.traverse((n) => { if (n.geometry && n.geometry !== sphereGeo) n.geometry.dispose(); if (n.material) { n.material.map?.dispose?.(); n.material.dispose?.(); } });
    sphereGeo.dispose(); renderer?.dispose(); renderer?.forceContextLoss?.(); renderer = null; ov.remove();
    if (window.gia?.streetView === api) delete window.gia.streetView;
    try { (back && back.isConnected ? back : document.getElementById('pegman'))?.focus(); } catch { /* the page is going away */ }
    onClose({ at, mode: st.mode });
  }

  if (st.glFailed) st.notes.push('WebGL is off in this browser, so pictures are shown flat.');
  ov.dataset.svView = mode; canvas.focus();
  setMode(mode);
  return api;
}
