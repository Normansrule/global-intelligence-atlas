// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — v2.52 the photoreal Earth.
//   1. The air, worked out physically: sunlight scattered by molecules (Rayleigh) and by haze (Mie) along every line of
//      sight through a model atmosphere that thins out exponentially with height (Nishita et al. 1993; Bruneton &
//      Neyret 2008 coefficients). Blue sky at the limb, the ground fading into haze towards the edge, red and orange
//      light where the Sun sets, the Earth's own shadow falling across its air at the terminator: none of it painted.
//   2. The real clouds of the last few hours: Matt Eason's Live Cloud Maps (CC0), built every three hours from
//      EUMETSAT geostationary satellite images (contains modified EUMETSAT data), wrapped round the globe, lit by the
//      real Sun, with their shadows on the ground and the city lights dimmed under them.
// ATMO_GLSL is shared by the Earth's own shader in main.js, the air beyond its edge and the cloud shell.
import { THREE } from '../vendor/vendor.min.mjs';

// Scene units: the Earth's radius is 100 (globe.gl), so 1 unit = 63.71 km. The atmosphere is drawn 1.5× thicker than
// the real one (scale heights 8 km and 1.2 km become 12 and 1.8 km) so it reads at globe scale; the scattering
// coefficients are divided by the same 1.5, so the optical depth straight up, and with it the colour, stays Earth's.
export const ATMO = { scale: 1.5, hR: 8, hM: 1.2, top: 92.4 /* km, 1.5 × ~62 km */, betaR: [5.802e-3, 13.558e-3, 33.1e-3], betaM: 3.996e-3, g: 0.76, sun: 20 };
const U = 63.71; // km per scene unit
const f = (x) => x.toFixed(5);
const bR = ATMO.betaR.map((b) => (b * U) / ATMO.scale);

export const ATMO_GLSL = `
  uniform float atmoOn; uniform float atmoGain; uniform int atmoN;
  #define ATM_PI 3.14159265
  const float ATM_R = 100.0; const float ATM_TOP = ${f(100 + ATMO.top / U)};
  const float ATM_HR = ${f((ATMO.hR * ATMO.scale) / U)}; const float ATM_HM = ${f((ATMO.hM * ATMO.scale) / U)};
  const vec3 ATM_BR = vec3(${bR.map(f).join(', ')}); const float ATM_BM = ${f((ATMO.betaM * U) / ATMO.scale)};
  vec2 atmRsi(vec3 o, vec3 d, float r) { float b = dot(o, d); float c = dot(o, o) - r * r; float h = b * b - c; if (h < 0.0) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b - h, -b + h); }
  // Light scattered towards the eye along ro + rd·t, t up to tEnd (the ground or infinity); T is what gets through.
  vec3 atmScatter(vec3 ro, vec3 rd, float tEnd, vec3 L, int steps, out vec3 T) {
    T = vec3(1.0);
    vec2 a = atmRsi(ro, rd, ATM_TOP); float t0 = max(a.x, 0.0); float t1 = min(a.y, tEnd);
    if (t1 <= t0) return vec3(0.0);
    float ds = (t1 - t0) / float(steps);
    float mu = dot(rd, L); float g = ${f(ATMO.g)};
    float pR = 3.0 / (16.0 * ATM_PI) * (1.0 + mu * mu);
    float pM = 3.0 / (8.0 * ATM_PI) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    vec3 sR = vec3(0.0); vec3 sM = vec3(0.0); float oR = 0.0; float oM = 0.0;
    for (int i = 0; i < 24; i++) {
      if (i >= steps) break;
      vec3 p = ro + rd * (t0 + ds * (float(i) + 0.5));
      float h = max(length(p) - ATM_R, 0.0);
      float dR = exp(-h / ATM_HR) * ds; float dM = exp(-h / ATM_HM) * ds;
      oR += dR; oM += dM;
      // in the Earth's shadow? (softened over the few hundred kilometres where the Sun's disc sets)
      float side = dot(p, L); float lit = side > 0.0 ? 1.0 : smoothstep(ATM_R - 0.5, ATM_R + 0.2, length(p - L * side));
      if (lit <= 0.0) continue;
      float dl = atmRsi(p, L, ATM_TOP).y / 4.0; float lR = 0.0; float lM = 0.0;
      for (int j = 0; j < 4; j++) { float hl = max(length(p + L * (dl * (float(j) + 0.5))) - ATM_R, 0.0); lR += exp(-hl / ATM_HR) * dl; lM += exp(-hl / ATM_HM) * dl; }
      vec3 att = exp(-(ATM_BR * (oR + lR) + ATM_BM * 1.11 * (oM + lM)));
      sR += att * dR * lit; sM += att * dM * lit;
    }
    T = exp(-(ATM_BR * oR + ATM_BM * 1.11 * oM));
    return ${f(ATMO.sun)} * (pR * ATM_BR * sR + pM * ATM_BM * sM);
  }
  // Live clouds: the greyscale map (white = thick cloud) as cover from 0 to 1.
  uniform sampler2D cloudTex; uniform float cloudOn;
  float cloudCover(vec2 uv) { return smoothstep(0.14, 0.82, texture2D(cloudTex, uv).r); }
`;

/** A 1 × 1 black texture: no clouds until the real map arrives. */
export function emptyClouds() { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; }

export const atmoUniforms = () => ({ atmoOn: { value: 1 }, atmoGain: { value: 0.42 }, atmoN: { value: 16 }, cloudTex: { value: emptyClouds() }, cloudOn: { value: 0 } });

// The air seen beyond the edge of the Earth (and the sky all round when the camera is down in it).
export const AIR_FS = `
  uniform vec3 sunDir; uniform float lit; uniform float strength; uniform float tiltFade; uniform float allDay; varying vec3 vW;
  ${ATMO_GLSL}
  void main() {
    vec3 C = cameraPosition; vec3 D = normalize(vW - C);
    vec3 L = allDay > 0.5 ? normalize(normalize(C) + vec3(0.0, 0.35, 0.0)) : normalize(sunDir);
    if (atmoOn > 0.5 && lit > 0.5) {
      vec2 g = atmRsi(C, D, ATM_R); float tEnd = g.x > 0.0 ? g.x : 1e9; vec3 T;
      vec3 S = atmScatter(C, D, tEnd, L, atmoN, T);
      gl_FragColor = vec4((1.0 - exp(-S * atmoGain)) * strength * tiltFade, 1.0);
      return;
    }
    vec3 Tp = C + D * max(-dot(C, D), 0.0); // where this line of sight passes closest to the Earth's centre
    float h = max(length(Tp) / ATM_R - 1.0, 0.0);
    float a = exp(-h / 0.035) * smoothstep(0.16, 0.11, h);
    float s = dot(normalize(Tp), L);
    float day = mix(1.0, 0.03 + 0.97 * smoothstep(-0.3, 0.2, s), lit);
    vec3 c = mix(vec3(1.0, 0.42, 0.16), vec3(0.36, 0.62, 1.0), mix(1.0, smoothstep(-0.14, 0.28, s), lit));
    c += vec3(1.0, 0.82, 0.55) * pow(max(dot(D, L), 0.0), 10.0) * lit * 2.2;
    gl_FragColor = vec4(c * a * day * strength * tiltFade, 1.0);
  }`;

const CLOUD_VS = `
  varying vec3 vNormal; varying vec2 vUv; varying vec3 vPos;
  void main() { vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz); vUv = uv; vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CLOUD_FS = `
  uniform vec3 sunDir; uniform vec2 ctexel; uniform float opacity; uniform float allDay;
  varying vec3 vNormal; varying vec2 vUv; varying vec3 vPos;
  ${ATMO_GLSL}
  /*ECLIPSE*/
  void main() {
    float a = cloudCover(vUv);
    if (a < 0.02) discard;
    vec3 n = normalize(vNormal); vec3 V = normalize(cameraPosition - vPos);
    vec3 L = allDay > 0.5 ? normalize(V + vec3(0.0, 0.35, 0.0)) : normalize(sunDir);
    float i = dot(n, L);
    // the tops of the clouds: the brightness gradient of the map tilts the normal, so thick towers catch the Sun on
    // one side and fall into shade on the other, strongest near the terminator where the light is low
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0)); vec3 north = cross(n, east);
    float gx = cloudCover(vUv + vec2(ctexel.x, 0.0)) - cloudCover(vUv - vec2(ctexel.x, 0.0));
    float gy = cloudCover(vUv + vec2(0.0, ctexel.y)) - cloudCover(vUv - vec2(0.0, ctexel.y));
    vec3 bn = normalize(n - 1.4 * (gx * east + gy * north));
    float sunUp = smoothstep(-0.1, 0.08, i);
    vec3 sun = mix(vec3(1.0, 0.5, 0.26), vec3(1.0, 0.98, 0.95), smoothstep(0.0, 0.32, i)); // reddened low Sun
    float dif = clamp(0.35 + 0.65 * dot(bn, L), 0.0, 1.0) * (0.55 + 0.45 * a);
    float ecl = 1.0 - 0.93 * pow(moonShadow(vPos), 0.6); // the Moon's shadow in an eclipse of the Sun
    vec3 c = sun * dif * sunUp * 0.95 * ecl + vec3(0.012, 0.016, 0.026);
    if (atmoOn > 0.5 && allDay < 0.5) { vec3 T; vec3 S = atmScatter(cameraPosition, -V, length(vPos - cameraPosition), L, atmoN / 2 + 1, T); c = c * T + (1.0 - exp(-S * atmoGain)) * ecl; }
    // on the night side the clouds still hide the stars and dim the lights, but faintly
    gl_FragColor = vec4(c, a * opacity * (0.45 + 0.55 * sunUp));
  }`;

/** The live cloud shell and its loader. */
export function installEarthFx({ globe, R, eclipse, eclipseGlsl, earthMaterial, airMaterial, sunDir, wake, quality, onCredit }) {
  const uni = earthMaterial.uniforms; // atmoOn, atmoGain, atmoN, cloudTex, cloudOn are shared by reference
  for (const k of ['atmoOn', 'atmoGain', 'atmoN', 'cloudTex', 'cloudOn']) airMaterial.uniforms[k] = uni[k];
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...(eclipse ?? {}), sunDir, ctexel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) }, opacity: { value: 0.96 }, allDay: uni.allDay, atmoOn: uni.atmoOn, atmoGain: uni.atmoGain, atmoN: uni.atmoN, cloudTex: uni.cloudTex, cloudOn: uni.cloudOn },
    vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS.replace('/*ECLIPSE*/', eclipseGlsl ?? 'float moonShadow(vec3 p) { return 0.0; }'), transparent: true, depthWrite: false,
  });
  // 9.5 km up (1.0015 R): above the ground and the country lines, below the markers (they stand 13 km and more up),
  // so the clouds never hide a pin. Same orientation as globe.gl's own sphere.
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0015, 160, 80), mat);
  shell.rotation.y = -Math.PI / 2; shell.raycast = () => {}; shell.renderOrder = -1; shell.visible = false; shell.name = 'live-clouds';
  globe.scene().add(shell);
  const st = { want: true, loaded: null, at: 0, src: null, size: 0, failed: false };
  const LIVE = (px) => `https://clouds.matteason.co.uk/images/${px}x${px / 2}/clouds.jpg`;
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  function use(t, src) {
    t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    const old = uni.cloudTex.value; uni.cloudTex.value = t; mat.uniforms.ctexel.value.set(1 / t.image.width, 1 / t.image.height);
    if (old && old !== t) old.dispose?.();
    st.loaded = src; st.at = Date.now(); st.size = t.image.width; sync(); wake?.(800); onCredit?.();
  }
  function load() {
    const q = quality?.() ?? 1; const px = q >= 1 ? 4096 : 2048;
    const net = navigator.connection; const small = net?.saveData || /(^|-)2g|3g/.test(net?.effectiveType ?? '');
    // the live map first; if its host is blocked or down, the copy the site saved when it last deployed
    loader.load(LIVE(small ? 1024 : px), (t) => use(t, 'live'), undefined, () => loader.load('data/clouds/clouds.jpg', (t) => use(t, 'saved'), undefined, () => { st.failed = true; sync(); }));
  }
  let shown = false;
  function sync() {
    const on = st.want && !!st.loaded;
    uni.cloudOn.value = on && shown ? 1 : 0; shell.visible = on && shown;
  }
  setInterval(() => { if (st.want && shown && Date.now() - st.at > 3 * 3600_000) load(); }, 10 * 60_000); // fresh map every 3 hours
  return {
    shell, st,
    /** Whether the clouds can be seen at all (the Sun-lit Earth is the base, no modelled weather clouds over it). */
    show(v) { shown = !!v; if (shown && st.want && !st.loaded && !st.failed && !st.requested) { st.requested = true; load(); } sync(); },
    setWanted(v) { st.want = !!v; if (v && !st.loaded && !st.requested && shown) { st.requested = true; load(); } sync(); },
    /** Quality: 16 steps along each line of sight (12 on Balanced, 8 on Fast). */
    setQuality(fx) { uni.atmoN.value = fx >= 1 ? 16 : fx > 0 ? 12 : 8; },
    credit() { return st.loaded ? 'Live clouds: <a href="https://github.com/matteason/live-cloud-maps">Live Cloud Maps</a> by Matt Eason (CC0), contains modified EUMETSAT data' : ''; },
    stats() { return { clouds: shell.visible, src: st.loaded, size: st.size, atmo: uni.atmoOn.value, steps: uni.atmoN.value, cloudOn: uni.cloudOn.value }; },
  };
}
