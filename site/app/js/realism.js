// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.47: shared lighting for the small 3D viewers (aircraft, ships, docking), so models are lit
// the way the real sky lights them rather than by two flat lamps.
//   skyEnvironment(): a sky dome (blue overhead, pale at the horizon, the Sun as a bright disc, darker ground below) is
//     prefiltered into an environment map (three.js PMREM), which gives every surface soft light from the whole sky
//     and a reflection of it: aluminium fuselages and wet hulls pick up the horizon, the shadow side stays blue-grey.
//   filmic(): a filmic tone curve (ACES) and sRGB output, so the Sun-lit side does not clip to flat white.
//   contactShadow(): a soft dark patch under a model on the ground or the sea, where the sky's light is blocked.
//   seaNormals(): a tiling ripple texture for the sea, scrolled with time.
// None of this is measured light: the colours are chosen to look like a clear day and can be off in haze or cloud.
import { THREE } from '../vendor/vendor.min.mjs';

const SKY_VS = `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = `
  uniform vec3 uSun; uniform float uDay; varying vec3 vD;
  void main() {
    vec3 d = normalize(vD); float up = d.z;
    vec3 zen = mix(vec3(0.02, 0.03, 0.07), vec3(0.16, 0.36, 0.78), uDay);
    vec3 hor = mix(vec3(0.05, 0.06, 0.1), vec3(0.72, 0.82, 0.92), uDay);
    vec3 gnd = mix(vec3(0.02, 0.02, 0.025), vec3(0.24, 0.23, 0.2), uDay);
    vec3 c = up > 0.0 ? mix(hor, zen, pow(up, 0.55)) : mix(hor * 0.8, gnd, pow(-up, 0.4));
    float s = max(dot(d, normalize(uSun)), 0.0);
    c += vec3(1.0, 0.92, 0.8) * (pow(s, 900.0) * 60.0 + pow(s, 12.0) * 0.5) * uDay; // the Sun and its glare
    gl_FragColor = vec4(c, 1.0);
  }`;

const cache = new WeakMap();
/** An environment map of a clear sky with the Sun in direction sun (z up), dimmed at night (day 0…1). */
export function skyEnvironment(renderer, sun = new THREE.Vector3(0.4, -0.6, 1), day = 1) {
  const key = `${sun.x.toFixed(2)},${sun.y.toFixed(2)},${sun.z.toFixed(2)},${day.toFixed(2)}`;
  let c = cache.get(renderer); if (c?.key === key) return c.tex;
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({ uniforms: { uSun: { value: sun.clone() }, uDay: { value: day } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide }));
  scene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(scene, 0, 0.1, 100); pm.dispose();
  dome.geometry.dispose(); dome.material.dispose();
  c?.rt?.dispose(); cache.set(renderer, { key, tex: rt.texture, rt });
  return rt.texture;
}

/** v2.61 The same sky drawn as the visible background (not just reflected): a dome that follows the camera, pale at the
 *  horizon and blue overhead with the Sun's disc and glare, so a ship's sea meets a real horizon. Returns the mesh;
 *  call .userData.follow(camera) before each render. horizon() is the dome's horizon colour, for matching fog. */
export function skyDome(sun = new THREE.Vector3(0.4, -0.6, 1), day = 1, radius = 1000) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), new THREE.ShaderMaterial({ uniforms: { uSun: { value: sun.clone().normalize() }, uDay: { value: day } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
  m.renderOrder = -10; m.frustumCulled = false; m.name = 'sky-dome';
  m.userData.follow = (cam) => m.position.copy(cam.position);
  m.userData.horizon = () => new THREE.Color().setRGB(0.05 + (0.72 - 0.05) * day, 0.06 + (0.82 - 0.06) * day, 0.1 + (0.92 - 0.1) * day);
  return m;
}

/** Filmic tone mapping and sRGB output for a viewer's renderer. */
export function filmic(renderer, exposure = 1) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

/** Painted metal (fuselage, hull) or matte surfaces, lit by the sky. */
export function paint(kind, opts = {}) {
  const base = { side: THREE.DoubleSide, flatShading: !!opts.flat, vertexColors: !!opts.vertexColors };
  if (opts.color != null) base.color = new THREE.Color(opts.color);
  if (kind === 'metal') return new THREE.MeshStandardMaterial({ ...base, metalness: 0.45, roughness: 0.32, envMapIntensity: 1.1 });
  if (kind === 'hull') return new THREE.MeshStandardMaterial({ ...base, metalness: 0.15, roughness: 0.55, envMapIntensity: 0.9 });
  return new THREE.MeshStandardMaterial({ ...base, metalness: 0, roughness: 0.85, envMapIntensity: 0.7 });
}

let shadowTex = null;
/** A soft shadow under a model (w × h in metres), lying flat at height z. */
export function contactShadow(w, h, z = 0.02, strength = 0.55) {
  if (!shadowTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64); grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128); shadowTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: strength, depthWrite: false, toneMapped: false }));
  m.position.z = z; m.renderOrder = 1; return m;
}

let seaTex = null;
/** A tiling normal map of small ripples (value noise, three octaves), for a sea that sparkles and reflects the sky. */
export function seaNormals() {
  if (seaTex) return seaTex;
  const N = 128; const h = new Float32Array(N * N); let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const [cells, amp] of [[8, 1], [16, 0.5], [32, 0.25]]) {
    const g = Array.from({ length: cells * cells }, rnd); const s = N / cells;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = x / s; const gy = y / s; const x0 = Math.floor(gx) % cells; const y0 = Math.floor(gy) % cells; const x1 = (x0 + 1) % cells; const y1 = (y0 + 1) % cells;
      const fx = gx - Math.floor(gx); const fy = gy - Math.floor(gy); const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
      const v = (g[y0 * cells + x0] * (1 - sx) + g[y0 * cells + x1] * sx) * (1 - sy) + (g[y1 * cells + x0] * (1 - sx) + g[y1 * cells + x1] * sx) * sy;
      h[y * N + x] += v * amp;
    }
  }
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * 2.5; const dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * 2.5;
    const l = Math.hypot(dx, dy, 1); const i = (y * N + x) * 4;
    px[i] = (-dx / l * 0.5 + 0.5) * 255; px[i + 1] = (-dy / l * 0.5 + 0.5) * 255; px[i + 2] = (1 / l * 0.5 + 0.5) * 255; px[i + 3] = 255;
  }
  seaTex = new THREE.DataTexture(px, N, N); seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.needsUpdate = true;
  return seaTex;
}

let apronTex = null;
/** v2.48 a concrete apron: 5 m slabs, each a slightly different grey with fine grain, sealed joints and the odd tyre or
 *  oil mark. One tile is 20 m (four slabs) a side; set repeat to the ground's size over 20. Drawn, not photographed. */
export function apron() {
  if (apronTex) return apronTex;
  const N = 512; const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'); let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const S = N / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 128 + Math.round((rnd() - 0.5) * 18); g.fillStyle = `rgb(${v},${v + 1},${v + 3})`; g.fillRect(i * S, j * S, S, S); }
  const img = g.getImageData(0, 0, N, N); const d = img.data;
  for (let k = 0; k < d.length; k += 4) { const n = (rnd() - 0.5) * 16; d[k] += n; d[k + 1] += n; d[k + 2] += n; } // the grain of the concrete
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 10; k++) { const x = rnd() * N; const y = rnd() * N; const r = 10 + rnd() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(40,40,40,0.18)'); gr.addColorStop(1, 'rgba(40,40,40,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // oil and rubber stains
  g.strokeStyle = 'rgba(50,52,56,0.45)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * S, 0); g.lineTo(i * S, N); g.stroke(); g.beginPath(); g.moveTo(0, i * S); g.lineTo(N, i * S); g.stroke(); } // the sealed joints between slabs
  apronTex = new THREE.CanvasTexture(cv); apronTex.wrapS = apronTex.wrapT = THREE.RepeatWrapping; apronTex.colorSpace = THREE.SRGBColorSpace; apronTex.anisotropy = 8;
  return apronTex;
}
