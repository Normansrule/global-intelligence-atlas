// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: photoreal 3D cities (v2.53). Streams real 3D Tiles (the Open Geospatial Consortium
// standard) straight into the globe's own scene, so you zoom from the whole planet down into a photographed 3D
// city without a cut: Google Photorealistic 3D Tiles (with your own Map Tiles key), anything hosted on Cesium ion
// (with your own token), or any public 3D Tiles address. Streaming and level of detail come from 3DTilesRendererJS
// (NASA Jet Propulsion Laboratory, Apache-2.0), loaded only the first time a source is set.
//
// True scale: the tiles are in Earth-centred metres on the WGS 84 ellipsoid; the globe is a sphere of R scene units.
// Around the place you look at, east, north and up in the tiles are laid onto east, north and up on the globe, one
// metre for one metre (R / 6,371 km scene units per metre), so every building is its real size. The local ground is
// lowered or raised onto the globe's surface (measured by casting rays down into the tiles), so pins, flights and
// ships sit on the real streets. The frame follows you as you pan; far from the middle the error grows by about
// 1.5 m per kilometre (the sphere's degree of latitude is not the ellipsoid's), which is out of sight by then.
//
// The photographs are lit by the real Sun: dimmed and cooled after sunset, warmed near sunrise and sunset, and the
// distance fades into the air the way it does through a real lens (aerial perspective).
import { THREE } from '../vendor/vendor.min.mjs';
import { solarElevation } from './astro.js';

const D2R = Math.PI / 180;
const EARTH_M = 6_371_000;
const WGS_A = 6_378_137; const WGS_E2 = 6.69437999014e-3;
export const CITY_ALT = 0.03; // globe radii (about 190 km): below this the tiles stream in
export const COVER_ALT = 0.012; // below this (about 76 km) the tiles replace the globe's own surface once they have loaded
export const PROVIDERS = {
  google: { label: 'Google Photorealistic 3D Tiles', needs: 'key', url: 'https://tile.googleapis.com/v1/3dtiles/root.json' },
  ion: { label: 'Cesium ion', needs: 'token', asset: 2275207 }, // 2275207 = Google Photorealistic 3D Tiles on Cesium ion; 96188 = Cesium OSM Buildings
  url: { label: 'Any public 3D Tiles address', needs: 'url' },
};

/** Local metres (x east, y north, z up) at a place → globe.gl scene units, as closeup.js placeMatrix() with heading 90 (kept here so this file needs no close-up code at start-up). */
export function placeEnu(m, R, lat, lng) {
  const phi = (90 - lat) * D2R; const th = (90 - lng) * D2R; const sp = Math.sin(phi); const cp = Math.cos(phi); const st = Math.sin(th); const ct = Math.cos(th);
  const u = [sp * ct, cp, sp * st]; const e = [st, 0, -ct]; const n = [-cp * ct, sp, -cp * st]; const k = R / EARTH_M;
  return m.set(e[0] * k, n[0] * k, u[0] * k, u[0] * R, e[1] * k, n[1] * k, u[1] * k, u[1] * R, e[2] * k, n[2] * k, u[2] * k, u[2] * R, 0, 0, 0, 1);
}
/** Earth-centred, Earth-fixed metres of a place on the WGS 84 ellipsoid (lat, lng in degrees, h in metres). */
export function ecef(lat, lng, h = 0) {
  const p = lat * D2R; const l = lng * D2R; const s = Math.sin(p); const N = WGS_A / Math.sqrt(1 - WGS_E2 * s * s);
  return [(N + h) * Math.cos(p) * Math.cos(l), (N + h) * Math.cos(p) * Math.sin(l), (N * (1 - WGS_E2) + h) * s];
}
/** The matrix from local east-north-up metres at a place to Earth-centred metres (columns east, north, up, origin). */
export function enuToEcef(m, lat, lng, h = 0) {
  const p = lat * D2R; const l = lng * D2R; const sp = Math.sin(p); const cp = Math.cos(p); const sl = Math.sin(l); const cl = Math.cos(l);
  const [x, y, z] = ecef(lat, lng, h);
  return m.set(-sl, -sp * cl, cp * cl, x, cl, -sp * sl, cp * sl, y, 0, cp, sp, z, 0, 0, 0, 1);
}
/** The matrix that puts the tiles (Earth-centred metres) onto the globe around (lat, lng), the ground at height `ground` (m above the ellipsoid) on the sphere. */
export function tilesToGlobe(m, R, lat, lng, ground = 0) {
  const g = placeEnu(new THREE.Matrix4(), R, lat, lng); // local metres → globe (east, north, up), scaled
  const e = enuToEcef(new THREE.Matrix4(), lat, lng, ground).invert(); // Earth-centred metres → local metres
  return m.multiplyMatrices(g, e);
}
/** Copyright lines of the tiles in view, most common first, joined by semicolons (the Map Tiles rule). */
export function sortCredits(list) {
  const n = new Map(); for (const s of list) for (const part of String(s ?? '').split(';')) { const t = part.trim(); if (t) n.set(t, (n.get(t) ?? 0) + 1); }
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).join('; ');
}

// colour the photographs like the light at that place now: night, golden hour, and the air between you and them
const GRADE_VS_HEAD = 'varying vec3 vCtW;\n';
const GRADE_VS_BODY = 'vCtW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n';
const GRADE_FS_HEAD = 'uniform float ctDay; uniform float ctGold; uniform float ctK; uniform vec3 ctHaze; uniform float ctMist; varying vec3 vCtW;\n';
const GRADE_FS_BODY = `{
  vec3 c = gl_FragColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 night = vec3(l * 0.10, l * 0.13, l * 0.22) + c * 0.03;          // moonlit: little colour, a blue cast
  vec3 gold = c * vec3(1.10, 0.92, 0.74);                                // low Sun: warmer and a little darker
  c = mix(night, mix(c, gold, ctGold), ctDay);
  float d = length(cameraPosition - vCtW) / ctK;                         // metres from the lens
  float f = 1.0 - exp(-d / ctMist);
  c = mix(c, ctHaze, f * 0.8);
  gl_FragColor.rgb = c;
}`;

export function installCityTiles({ globe, R, state, wake = () => {}, onStatus = () => {}, onCredits = () => {}, onCover = () => {}, quality = () => 1 }) {
  const scene = globe.scene(); const cam = globe.camera(); const renderer = globe.renderer();
  const K = R / EARTH_M;
  const uniforms = { ctDay: { value: 1 }, ctGold: { value: 0 }, ctK: { value: K }, ctHaze: { value: new THREE.Color(0.72, 0.8, 0.9) }, ctMist: { value: 22_000 } };
  const holder = new THREE.Group(); holder.name = 'city-tiles'; holder.matrixAutoUpdate = false; scene.add(holder);
  let mod = null; let tiles = null; let src = null; let err = ''; let raf = 0; let on = false;
  const anchor = { lat: NaN, lng: NaN, ground: 0, want: 0, measured: false };
  let globeHidden = false; let hiddenMeshes = [];
  const ray = new THREE.Raycaster(); const v1 = new THREE.Vector3(); const v2 = new THREE.Vector3();

  function grade(material) {
    if (material.userData.ctGraded) return; material.userData.ctGraded = true;
    const prev = material.onBeforeCompile; const prevKey = material.customProgramCacheKey?.bind(material); // keep the fade plugin's own changes
    material.onBeforeCompile = (sh, r) => {
      prev?.call(material, sh, r);
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = GRADE_VS_HEAD + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${GRADE_VS_BODY}`);
      sh.fragmentShader = GRADE_FS_HEAD + sh.fragmentShader.replace(/}\s*$/, `${GRADE_FS_BODY}\n}`);
    };
    material.customProgramCacheKey = () => `gia-city-grade|${prevKey?.() ?? ''}`; material.needsUpdate = true;
  }

  async function start(s) {
    stop(); src = s; err = '';
    if (!s) { onStatus({ state: 'off' }); return; }
    onStatus({ state: 'loading', label: PROVIDERS[s.provider]?.label });
    try {
      mod ??= await import('../vendor/tiles.min.mjs');
      const { TilesRenderer, GoogleCloudAuthPlugin, CesiumIonAuthPlugin, GLTFExtensionsPlugin, TilesFadePlugin, DRACOLoader } = mod;
      tiles = s.provider === 'url' ? new TilesRenderer(s.url) : new TilesRenderer();
      if (s.provider === 'google') tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: s.key, autoRefreshToken: true }));
      if (s.provider === 'ion') tiles.registerPlugin(new CesiumIonAuthPlugin({ apiToken: s.key, assetId: s.asset ?? PROVIDERS.ion.asset, autoRefreshToken: true }));
      // Draco-compressed meshes (Google's are) are decoded by the JavaScript decoder in a worker: no WebAssembly
      const draco = new DRACOLoader().setDecoderPath(new URL('../vendor/draco/', import.meta.url).href).setDecoderConfig({ type: 'js' });
      tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
      tiles.registerPlugin(new TilesFadePlugin());
      tiles.errorTarget = [24, 14, 8][Math.max(0, Math.min(2, quality()))] ?? 14;
      tiles.lruCache.maxSize = 1600; tiles.lruCache.minSize = 600;
      tiles.addEventListener('load-model', ({ scene: s3 }) => { s3.traverse((o) => { if (o.material) [].concat(o.material).forEach(grade); o.raycast !== undefined && (o.userData.cityTile = true); }); wake(800); });
      tiles.addEventListener('load-error', (e) => { err = String(e?.error?.message ?? e?.error ?? 'a tile did not load').slice(0, 160); onStatus({ state: 'error', label: PROVIDERS[s.provider]?.label, error: err }); });
      tiles.addEventListener('tiles-load-end', () => wake(400));
      tiles.setCamera(cam); tiles.setResolutionFromRenderer(cam, renderer);
      holder.add(tiles.group);
      if (on) loop();
      onStatus({ state: 'ready', label: PROVIDERS[s.provider]?.label });
    } catch (e) { err = e.message; tiles = null; onStatus({ state: 'error', label: PROVIDERS[s?.provider]?.label, error: err }); }
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0; showGlobe(true);
    if (tiles) { tiles.group.removeFromParent(); try { tiles.dispose(); } catch { /* already gone */ } tiles = null; }
    anchor.lat = NaN; anchor.measured = false; onCredits(null);
  }

  // the globe's own surface (the sphere and its map tiles) steps aside once the city has loaded around you
  function showGlobe(v) {
    if (v === !globeHidden) return;
    // globe.gl keeps the sphere, its map-tile engine and the backdrop under the tiles together in one group: hide that group
    if (!v) { hiddenMeshes = []; const gm = globe.globeMaterial(); let g = null; scene.traverse((o) => { if (!g && o.material === gm) g = o; }); const layer = g?.parent && g.parent !== scene ? g.parent : g; if (layer) { layer.visible = false; hiddenMeshes = [layer]; } }
    else for (const o of hiddenMeshes) o.visible = true;
    globeHidden = !v; onCover(globeHidden);
  }

  // how high the ground is under the middle of the view: the lowest of five rays cast straight down (so a roof does not count)
  function measureGround() {
    if (!tiles || !tiles.visibleTiles?.size) return;
    const pov = state.pov; const lowest = []; const up = globe.getCoords(pov.lat, pov.lng, 0); v1.set(up.x, up.y, up.z).normalize();
    for (const [dn, de] of [[0, 0], [80, 0], [-80, 0], [0, 80], [0, -80]]) {
      const la = pov.lat + dn / 110_540; const lo = pov.lng + de / (111_320 * Math.cos(pov.lat * D2R) || 1);
      const top = globe.getCoords(la, lo, 9000 / EARTH_M); v2.set(top.x, top.y, top.z);
      ray.set(v2, v1.clone().negate()); ray.far = (18_000 + 9000) * K;
      const hit = ray.intersectObject(tiles.group, true)[0];
      if (hit) lowest.push(9000 - hit.distance / K); // metres above the globe's surface, as the tiles now sit
    }
    if (!lowest.length) return;
    anchor.want = anchor.ground + Math.min(...lowest); anchor.measured = true;
  }

  let last = 0; let lastMeasure = 0; let lastCredit = 0; let lastSun = 0;
  function frame() {
    raf = 0; if (!on || !tiles) return;
    const now = performance.now(); const dt = Math.min(0.2, (now - (last || now)) / 1000); last = now;
    const pov = state.pov;
    // follow the view: a new frame when you have moved more than 400 m; the ground eases to its measured height
    const moved = !Number.isFinite(anchor.lat) || Math.hypot((pov.lat - anchor.lat) * 110_540, (pov.lng - anchor.lng) * 111_320 * Math.cos(pov.lat * D2R)) > 400;
    if (moved) { anchor.lat = pov.lat; anchor.lng = pov.lng; }
    if (now - lastMeasure > 700) { lastMeasure = now; measureGround(); }
    anchor.ground += (anchor.want - anchor.ground) * Math.min(1, dt * (anchor.measured ? 3 : 0));
    tilesToGlobe(holder.matrix, R, anchor.lat, anchor.lng, anchor.ground); holder.matrixWorldNeedsUpdate = true; holder.updateMatrixWorld(true);
    tiles.setResolutionFromRenderer(cam, renderer); cam.updateMatrixWorld(); tiles.update();
    if (now - lastSun > 5000) {
      lastSun = now; const el = solarElevation(pov.lat, pov.lng, new Date());
      uniforms.ctDay.value = Math.max(0, Math.min(1, (el + 6) / 12)); uniforms.ctGold.value = Math.max(0, Math.min(1, 1 - Math.abs(el - 3) / 9)) * uniforms.ctDay.value;
      uniforms.ctHaze.value.setRGB(0.72, 0.80, 0.90).lerp(new THREE.Color(0.96, 0.72, 0.52), uniforms.ctGold.value * 0.6).lerp(new THREE.Color(0.03, 0.045, 0.09), 1 - uniforms.ctDay.value);
    }
    uniforms.ctMist.value = Math.max(9000, pov.altitude * EARTH_M * 4);
    const loaded = tiles.visibleTiles?.size > 0 && (tiles.loadProgress ?? 1) > 0.6;
    showGlobe(!(pov.altitude < COVER_ALT && loaded));
    if (now - lastCredit > 1500) {
      lastCredit = now; const list = [];
      tiles.forEachLoadedModel?.((s3, tile) => { if (tiles.visibleTiles.has(tile)) list.push(tile.cached?.metadata?.asset?.copyright ?? s3?.userData?.asset?.copyright); });
      const attrs = tiles.getAttributions?.() ?? []; const fromPlugin = attrs.filter((a) => a.type === 'string').map((a) => a.value);
      onCredits({ provider: src.provider, text: sortCredits([...fromPlugin, ...list]) });
    }
    raf = requestAnimationFrame(frame);
  }
  function loop() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  return {
    setSource: start,
    source: () => src,
    update(pov) {
      const want = !!tiles && pov.altitude < CITY_ALT && !state.space;
      if (want === on) return; on = want; holder.visible = on;
      if (on) loop(); else { cancelAnimationFrame(raf); raf = 0; showGlobe(true); onCredits(null); }
    },
    active: () => on && !!tiles,
    covering: () => globeHidden,
    busy: () => on && !!tiles && (tiles.loadProgress ?? 1) < 1,
    groundAt: () => anchor.ground,
    stats: () => ({ on, source: src?.provider ?? null, tiles: tiles?.visibleTiles?.size ?? 0, loaded: tiles?.stats?.loaded ?? 0, progress: tiles?.loadProgress ?? 0, ground: Math.round(anchor.ground * 10) / 10, measured: anchor.measured, covering: globeHidden, error: err, day: uniforms.ctDay.value }),
  };
}
