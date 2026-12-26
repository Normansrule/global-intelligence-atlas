// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — v2.52 Future view: a heads-up layer over the photoreal Earth, every mark on it a real
// quantity. A longitude scale ring round the equator with the Sun's longitude (the subsolar point) and the longitude
// you are looking at; the day/night line (the terminator, worked out from the Sun's real position) traced in light; a
// faint 15° latitude and longitude grid that glows on the night side, with a slow scan sweep; corner brackets and a
// glass card of what is moving in the world right now. Turned on and off with the Future view button (key U).
import { THREE } from '../vendor/vendor.min.mjs';

const KEY = 'gia-future';
const CROSS_KEY = 'gia-crosshair';
const GRID_VS = 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main() { vUv = uv; vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz); vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const GRID_FS = `
  uniform vec3 sunDir; uniform float uTime; uniform float amt; uniform float sweep;
  varying vec2 vUv; varying vec3 vN; varying vec3 vP;
  float line(float x, float step, float w) { float d = abs(fract(x / step + 0.5) - 0.5) * step; return 1.0 - smoothstep(0.0, w, d / fwidth(x)); }
  void main() {
    float lng = vUv.x * 360.0 - 180.0; float lat = vUv.y * 180.0 - 90.0;
    float g = max(line(lng, 15.0, 0.7), line(lat, 15.0, 0.7));
    float eq = max(line(lat, 180.0, 1.4), line(lng, 360.0, 1.4)); // the equator and the prime meridian a little stronger
    vec3 V = normalize(cameraPosition - vP); float rim = pow(1.0 - max(dot(normalize(vN), V), 0.0), 3.0);
    float night = 1.0 - smoothstep(-0.15, 0.1, dot(normalize(vN), normalize(sunDir)));
    // the scan: a band of light sweeping east round the planet once every 16 seconds
    float s = fract(lng / 360.0 - uTime / 16.0); float scan = sweep * (smoothstep(0.0, 0.015, s) * (1.0 - smoothstep(0.015, 0.09, s)));
    float a = (g * (0.025 + 0.09 * night + 0.12 * rim) + eq * 0.07 + scan * (0.05 + 0.2 * g)) * amt;
    gl_FragColor = vec4(mix(vec3(0.35, 0.9, 1.0), vec3(0.6, 1.0, 0.95), scan), a);
  }`;

// Every simulation in the atlas, one click from the card: each button reuses the feature's own trigger.
const SIMS = [
  { label: 'Outlook', attr: 'data-tool="outlook"', title: 'What may happen next: published forecasts with their odds (E)' }, // v2.85
  { label: 'Eclipse', attr: 'data-eclipses="1"', title: 'The next eclipses, and watch the Moon’s shadow cross the Earth' },
  { label: 'Quake replay', attr: 'data-start="replay"', title: 'Replay the last 7 days of earthquakes' },
  { label: 'Impact', attr: 'data-sim="impact"', title: 'What a nuclear blast or an asteroid strike would do here', when: () => !!document.querySelector('[data-sim-impact-ready]') },
  { label: 'Outbreak', attr: 'data-sim="outbreak"', title: 'How a fictional germ would travel the world’s flights, and what a public-health response changes', when: () => !!document.querySelector('[data-sim-outbreak-ready]') },
  { label: 'Dock with ISS', attr: 'data-dock', title: 'Fly a capsule to the space station over where it really is' },
  { label: 'City in 3D', attr: 'data-try-city', title: 'Fly down into the nearest big city at its real size, through the tilt-shift lens' },
  { label: 'Hilltop', attr: 'data-try-hill', title: 'Stand on the hills over Rio de Janeiro in 3D' },
  { label: 'Night sky', attr: 'data-try-stars', title: 'The real stars and planets from the solar system view' },
];
export function installHolo({ globe, R, state, $, sunDir, reduceMotion, wake, counts, toggleLayer }) {
  let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* storage blocked: on */ }
  // v2.64 the crosshair in the middle of the screen is off unless you turn it on (the tick box on the card, or X)
  let cross = false; try { cross = localStorage.getItem(CROSS_KEY) === '1'; } catch (e) { /* storage blocked: off */ }
  const group = new THREE.Group(); group.name = 'holo'; globe.scene().add(group);
  // 1. the grid shell, just above the clouds
  const gridMat = new THREE.ShaderMaterial({ uniforms: { sunDir, uTime: { value: 0 }, amt: { value: 1 }, sweep: { value: reduceMotion ? 0 : 1 } }, vertexShader: GRID_VS, fragmentShader: GRID_FS, extensions: { derivatives: true }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const grid = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0018, 180, 90), gridMat);
  grid.rotation.y = -Math.PI / 2; grid.raycast = () => {}; group.add(grid);
  // 2. the longitude scale ring, 0.12 R beyond the equator: a tick every 5°, longer every 30°
  const ringR = 0.12; const pts = [];
  const P = (lat, lng, alt) => { const c = globe.getCoords(lat, lng, alt); return [c.x, c.y, c.z]; };
  for (let lng = -180; lng < 180; lng += 1) pts.push(...P(0, lng, ringR), ...P(0, lng + 1, ringR));
  for (let lng = -180; lng < 180; lng += 5) { const big = lng % 30 === 0; pts.push(...P(0, lng, ringR), ...P(big ? 2.4 : 1.1, lng, ringR + (big ? 0.012 : 0.004))); }
  const ringGeo = new THREE.BufferGeometry(); ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const ringMat = new THREE.LineBasicMaterial({ color: 0x6fe7ff, transparent: true, opacity: 0.55, depthWrite: false });
  const ring = new THREE.LineSegments(ringGeo, ringMat); ring.raycast = () => {}; group.add(ring);
  // the Sun's longitude and the view's longitude as two markers riding the ring
  const marker = (color, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false })); m.userData.size = size; m.raycast = () => {}; group.add(m); return m; };
  const sunMark = marker(0xffd166, 3.2); const viewMark = marker(0x6fe7ff, 2.2);
  const place = (m, lng) => { const s = m.userData.size; const a = m.geometry.attributes.position; const v = [P(0, lng, ringR - 0.004), P(-s * 0.7, lng - s * 0.6, ringR - 0.03), P(s * 0.7, lng + s * 0.6, ringR - 0.03)]; v.forEach((p, i) => a.setXYZ(i, ...p)); a.needsUpdate = true; m.geometry.computeBoundingSphere(); };
  // 3. the terminator: every point on the ground 90° from the subsolar point, traced 20 km up
  const termGeo = new THREE.BufferGeometry(); termGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 361), 3));
  const term = new THREE.Line(termGeo, new THREE.LineBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.85, depthWrite: false })); term.raycast = () => {}; group.add(term);
  let sunLng = 0;
  function updateSun() {
    const L = sunDir.value.clone().normalize(); const u = new THREE.Vector3(0, 1, 0).cross(L); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); const v = L.clone().cross(u).normalize();
    const a = termGeo.attributes.position; const r = R * 1.003;
    for (let i = 0; i <= 360; i++) { const t = (i / 360) * Math.PI * 2; a.setXYZ(i, r * (Math.cos(t) * u.x + Math.sin(t) * v.x), r * (Math.cos(t) * u.y + Math.sin(t) * v.y), r * (Math.cos(t) * u.z + Math.sin(t) * v.z)); }
    a.needsUpdate = true; termGeo.computeBoundingSphere();
    sunLng = globe.toGeoCoords({ x: L.x * R, y: L.y * R, z: L.z * R }).lng; place(sunMark, sunLng);
  }
  // 4. the screen layer: corner brackets, a reticle, the scan lines and the "right now" card
  const stage = $('#stage');
  const hud = document.createElement('div'); hud.className = 'fx-hud'; hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = '<i class="fx-c tl"></i><i class="fx-c tr"></i><i class="fx-c bl"></i><i class="fx-c br"></i><div class="fx-reticle"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="44"/><circle class="fx-spin" cx="60" cy="60" r="54" stroke-dasharray="3 9"/><path d="M60 4v14M60 102v14M4 60h14M102 60h14"/></svg></div><div class="fx-scan"></div>';
  stage.insertBefore(hud, stage.querySelector('.ticker'));
  const card = document.createElement('section'); card.className = 'fx-now'; card.setAttribute('aria-label', 'The world right now');
  stage.insertBefore(card, stage.querySelector('.ticker'));
  let lastHtml = '';
  function renderCard() {
    const rows = counts().filter((r) => r.n != null);
    const html = `<h2><i class="live-dot"></i>The world right now</h2>${rows.map((r) => `<button class="fx-row${r.on ? '' : ' off'}" data-fx-layer="${r.id}" title="${r.on ? r.what : `Show ${r.what}`}"><b>${r.n.toLocaleString()}</b><span>${r.label}</span><small>${r.src}</small></button>`).join('')}
      <h2 class="fx-sim-h">Simulate</h2><div class="fx-sims">${SIMS.filter((x) => !x.when || x.when()).map((x) => `<button class="fx-sim" ${x.attr} title="${x.title}">${x.label}</button>`).join('')}</div>
      <label class="fx-cross"><input type="checkbox" data-fx-cross${cross ? ' checked' : ''} /> Crosshair <kbd>X</kbd></label>`;
    if (html !== lastHtml) { card.innerHTML = html; lastHtml = html; }
  }
  card.addEventListener('change', (e) => { if (e.target.matches?.('[data-fx-cross]')) setCross(e.target.checked); });
  function setCross(v) { cross = !!v; try { localStorage.setItem(CROSS_KEY, cross ? '1' : '0'); } catch (e) { /* fine */ } hud.classList.toggle('no-cross', !cross); const t = card.querySelector('[data-fx-cross]'); if (t) t.checked = cross; lastHtml = ''; }
  addEventListener('keydown', (e) => { if ((e.key === 'x' || e.key === 'X') && on && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.isContentEditable) setCross(!cross); });
  card.addEventListener('click', (e) => { const b = e.target.closest('[data-fx-layer]'); if (b && b.classList.contains('off')) toggleLayer(b.dataset.fxLayer, true); });
  // the Future view button under the map controls
  const btn = document.createElement('button'); btn.id = 'future'; btn.title = 'Future view: the heads-up layer over the Earth (U)'; btn.setAttribute('aria-label', 'Future view'); btn.setAttribute('aria-pressed', String(on));
  btn.innerHTML = '<svg class="ui-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>';
  const ctl = $('.mapctl'); ctl?.insertBefore(btn, $('#zin'));
  btn.addEventListener('click', () => set(!on));
  addEventListener('keydown', (e) => { if ((e.key === 'u' || e.key === 'U') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.isContentEditable) set(!on); });
  function set(v) {
    on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* fine */ }
    btn.setAttribute('aria-pressed', String(on)); sync(); wake?.(600);
  }
  function sync() {
    const visible = on && !state.space && !state.farEarth; // not out in space, nor round an Earth seen from far away (v2.78)
    group.visible = visible; document.body.classList.toggle('future', on); hud.hidden = !on; card.hidden = !on;
  }
  let t0 = performance.now(); let lastSun = 0;
  grid.onBeforeRender = () => {
    const now = performance.now();
    if (!reduceMotion) gridMat.uniforms.uTime.value = (now - t0) / 1000;
    // the grid and ring fade as you come down to the ground, where they would only get in the way
    const alt = state.pov?.altitude ?? 2.4; const k = Math.max(0, Math.min(1, (alt - 0.08) / 0.5));
    gridMat.uniforms.amt.value = k * 0.45; ringMat.opacity = 0.3 * k; // v2.78 fainter: an instrument's overlay over a real planet, not a cartoon cage ring.visible = sunMark.visible = viewMark.visible = k > 0.02;
    if (now - lastSun > 5000) { lastSun = now; updateSun(); }
    place(viewMark, state.pov?.lng ?? 0); term.visible = !state.on.has('sun') && k > 0.02; // the Day and night layer draws its own; none down in a city
  };
  setInterval(() => { if (on) renderCard(); }, 2000);
  hud.classList.toggle('no-cross', !cross);
  updateSun(); sync(); renderCard();
  return { show: set, sync, crosshair: setCross, get on() { return on; }, stats: () => ({ on, crosshair: cross && on, visible: group.visible, sunLng, rows: counts().filter((r) => r.n != null).length, card: !card.hidden }) };
}
