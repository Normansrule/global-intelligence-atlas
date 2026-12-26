// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the Moon, the Sun and the planets, where they really are right now.
//
// Everything is drawn in its own scene behind the globe, by the same renderer in the same frame: the composer's
// render pass is replaced by one that draws this space scene first, clears the depth buffer and then draws the
// globe on top. The space camera copies the globe camera, so the Moon, the Sun and the planets sit at their true
// directions and true distances from the Earth (1 scene unit = 63.7 km; the Moon is about 6,000 units away, Neptune
// about 700 million), and the Earth hides whatever is behind it.
//
// Positions: Astronomy Engine (Cross, MIT licence; VSOP87 planetary theory, a full lunar theory, Jupiter's moons
// from E2x3), as seen from Earth's centre with light-time correction, turned from the J2000 equator into the
// globe's Earth-fixed frame by precession, nutation and Greenwich sidereal time. Spin: the International
// Astronomical Union (IAU) rotation elements, so the Moon shows the face and wobble (libration) it really shows,
// Saturn's rings are tilted as they really are, and Mars has the side facing us that really faces us.
//
// Explore: click a body (or pick it in the space bar) and the camera flies there and orbits it with its own
// controls; the globe's scene is not drawn meanwhile and the Earth is drawn here instead. Flying back to the Earth
// hands the camera back to the globe at the same spot, so the switch is seamless.
//
// Draw calls: stars 1, one per body on screen (bodies under 1.5 pixels are not drawn as spheres), far bodies as
// dots 1, Saturn's rings 1, the Sun's glow 1, orbits 1–3.
import { ui } from './uicons.js';
import { THREE } from '../vendor/vendor.min.mjs';
import { BODIES, BODY } from './bodies.js';
import { LANDINGS } from './landings.js';
import { hwFor, hwSection, hwListSection } from './nasamedia.js'; // v2.64 the machines: NASA's renderings, 3D models and photos
import { spaceSections } from './spacedetail.js';
import { skySections, moonMonth, probeSections, SHOWERS } from './skydetail.js';
import { COMETS, COMET, cometPos, orbitPoints as cometOrbit, cometSections, cometRows, tailAU } from './comets.js';
import { ASTEROIDS, ASTEROID, asteroidSections, asteroidRows } from './asteroids.js';
import { neoList, neoTable, neoCard, passBand } from './neo.js';
import { getSnapshot } from './feeds.js';
import { CRAFT_BY, PLACES, craftRows, craftSections } from './spacecraft.js';
import { VISITORS, VISITOR, visitorPos, visitorPath, visitorRows, visitorSections } from './interstellar.js';

const D2R = Math.PI / 180;
const R = 100; const KM = R / 6371.0088; // scene units per km
const AU = 149597870.7 * KM;
// v2.21 the big moons of Saturn, Uranus and Neptune (positions from outermoons.js, loaded when first needed)
const SATURNIAN = ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus'];
const URANIAN = ['miranda', 'ariel', 'umbriel', 'titania', 'oberon'];
// v2.22 the small worlds: Mars's two moons, Charon, and Ceres, Vesta and Bennu (positions from smallworlds.js)
const MARTIAN = ['phobos', 'deimos'];
const SMALL = ['ceres', 'vesta', 'bennu'];
const ORDER = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', ...MARTIAN, 'jupiter', 'io', 'europa', 'ganymede', 'callisto', 'saturn', ...SATURNIAN, 'uranus', ...URANIAN, 'neptune', 'triton', 'pluto', 'charon', ...SMALL];
const BAR = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
const GALILEAN = ['io', 'europa', 'ganymede', 'callisto'];
const OUTER = [...SATURNIAN, ...URANIAN, 'triton'];
const MOONS_OF = { mars: MARTIAN, jupiter: GALILEAN, saturn: SATURNIAN, uranus: URANIAN, neptune: ['triton'], pluto: ['charon'] };
const SWMOONS = [...MARTIAN, 'charon'];
/** The planet a moon goes round (not the Earth's Moon), or null. */
const hostOf = (id) => { for (const p in MOONS_OF) if (MOONS_OF[p].includes(id)) return p; return null; };
const PERIOD = { mercury: 87.97, venus: 224.7, mars: 686.98, jupiter: 4332.6, saturn: 10759, uranus: 30685, neptune: 60190, pluto: 90560, earth: 365.256 };
const MOON_PERIOD = { io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.69 };
const CHARON_KM = 19596; // Charon's distance from Pluto's centre

let A = null; // Astronomy Engine, loaded on first use
const loadEngine = () => (A ? Promise.resolve(A) : import('../vendor/astronomy.min.mjs').then((m) => (A = m)));

// ------------------------------------------------------------------ shaders
// Eclipses, from geometry alone: how much of the Sun's disc a dark body hides, seen from one point. Used for the
// Moon's shadow on the Earth (main.js), the Earth's shadow on the Moon and Jupiter's shadow on its moons (below).
// Two discs of angular radius a (the Sun) and b, centres s apart: the hidden fraction is the area of their overlap
// (the lens formula) over the Sun's area. Angles come from atan(|u × v|, u · v), which stays precise for the
// tiny angles involved (the Sun is 0.27° across) where acos(u · v) would not in single precision.
export const ECLIPSE_GLSL = `
  float discHidden(float a, float b, float s) {
    b /= a; s /= a;
    if (s >= 1.0 + b) return 0.0;
    if (s <= abs(1.0 - b)) return min(b * b, 1.0);
    float c1 = clamp((s * s + 1.0 - b * b) / (2.0 * s), -1.0, 1.0);
    float c2 = clamp((s * s + b * b - 1.0) / (2.0 * s * b), -1.0, 1.0);
    float k = max(0.0, (-s + 1.0 + b) * (s + 1.0 - b) * (s - 1.0 + b) * (s + 1.0 + b));
    return clamp((acos(c1) + b * b * acos(c2) - 0.5 * sqrt(k)) / 3.14159265, 0.0, 1.0);
  }
  float angleBetween(vec3 u, vec3 v) { return atan(length(cross(u, v)), dot(u, v)); }`;
// Bodies are lit in view space (camera-relative), so lighting stays crisp even 4.5 billion km from the origin.
const BODY_VS = `
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec3 vE; varying vec3 vNo;
  void main() {
    vUv = uv; vObj = position; vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal); vV = -mv.xyz;
    vec3 po = normalize(position); vec3 eo = cross(vec3(0.0, 1.0, 0.0), po); eo = length(eo) > 1e-5 ? normalize(eo) : vec3(1.0, 0.0, 0.0);
    vE = normalMatrix * eo; vNo = normalMatrix * cross(po, eo); // east and north on the map, in view space
    gl_Position = projectionMatrix * mv;
  }`;
const BODY_FS = `
  uniform sampler2D map; uniform sampler2D map2; uniform float mix2; uniform vec3 sunV; uniform vec4 atm;
  uniform float airless; uniform float ambient; uniform float sun; uniform float uT;
  uniform vec3 occV; uniform float occR; uniform float sunAng; uniform vec3 occRed; uniform float texW; uniform float grainF;
  uniform float bump; uniform float giant; uniform float dust; uniform sampler2D ringMap; uniform vec4 ringS; uniform vec3 sunO;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying vec3 vE; varying vec3 vNo;
  ${ECLIPSE_GLSL}
  // v2.45 relief from the photo itself: on rocky worlds brighter ground is mostly higher (lunar highlands over the dark
  // maria, crater rims), so the map's brightness is read as a height and its slope, from the texels either side, tilts
  // the normal. An approximation: true heights would need an elevation map for every body.
  float lum(vec2 p) { vec3 c = mix(texture2D(map, p).rgb, texture2D(map2, p).rgb, mix2); return dot(c, vec3(0.3, 0.59, 0.11)); }
  // v2.20 fine grain: closer than the map's own pixels, a faint grain (value noise in the body's own coordinates)
  // keeps the surface from turning to blur. It fades in only where one map pixel covers more than two screen pixels.
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float grain(vec3 p) { return vnoise(p) * 0.5 + vnoise(p * 2.13) * 0.3 + vnoise(p * 4.41) * 0.2; }
  void main() {
    vec3 n = normalize(vN); vec3 v = normalize(vV); vec3 l = normalize(sunV);
    vec2 uv = vUv;
    if (sun > 0.5) uv += 0.0025 * vec2(sin(vUv.y * 90.0 + uT * 0.35) + sin(vUv.x * 140.0 - uT * 0.2), cos(vUv.x * 120.0 + uT * 0.3));
    // v2.49 a giant's clouds are never still: each band slides a little east or west of its neighbours (the jet streams
    // alternate with latitude) and the edges between them curl. A small, slow drift of the map, not a fluid simulation.
    if (giant > 0.0) { float lat = vUv.y * 3.1416; float jet = sin(lat * 14.0) * 0.6 + sin(lat * 23.0 + 1.3) * 0.4;
      float curl = vnoise(vec3(vUv * vec2(90.0, 40.0), uT * 0.03)) - 0.5;
      uv += giant * vec2(0.0016 * jet * sin(uT * 0.021) + 0.0011 * curl, 0.00045 * curl); }
    vec3 c = mix(texture2D(map, uv).rgb, texture2D(map2, uv).rgb, mix2);
    // v2.49 Mars: its dark ground is grey-brown basalt under red dust, not blue; the global map's blue-grey areas are
    // pulled toward the dusky colour the rovers and Hubble show. An adjustment of the colour, not new data.
    if (dust > 0.0) { float y = dot(c, vec3(0.3, 0.59, 0.11)); vec3 ochre = y * vec3(1.32, 0.9, 0.64);
      c = mix(c, ochre, dust * (0.3 + 0.55 * smoothstep(-0.04, 0.08, c.b - c.r * 0.78))); }
    float mag = fwidth(uv.x) * texW; // map pixels per screen pixel: below 0.5 we are looking closer than the map
    if (sun < 0.5 && texW > 0.0) { float k = smoothstep(0.5, 0.12, mag) * (airless > 0.5 ? 1.0 : 0.6);
      if (k > 0.0) c *= 1.0 + (grain(vObj * grainF * 0.32) - 0.5) * 0.22 * k + (grain(vObj * grainF * 1.7) - 0.5) * 0.12 * k; }
    if (bump > 0.0 && sun < 0.5 && texW > 0.0) { // a step of about one screen pixel, never less than one map pixel
      float t = max(1.0, mag) / texW; float cl = max(length(vObj.xz) / max(length(vObj), 1e-4), 0.05); // cos(latitude)
      float gu = (lum(uv + vec2(t, 0.0)) - lum(uv - vec2(t, 0.0))) / (2.0 * t); float gv = (lum(uv + vec2(0.0, t)) - lum(uv - vec2(0.0, t))) / (2.0 * t);
      n = normalize(n - bump * (gu / (6.2832 * cl) * normalize(vE) + gv / 3.1416 * normalize(vNo)));
    }
    float nv = max(dot(n, v), 0.0);
    if (sun > 0.5) { // the Sun: its own light, darker toward the edge (limb darkening), slowly churning
      vec3 hot = c * 1.35 + vec3(0.25, 0.16, 0.02) * pow(nv, 3.0);
      gl_FragColor = vec4(hot * (0.45 + 0.55 * pow(nv, 0.45)), 1.0); return;
    }
    float nl = dot(n, l);
    float lam = max(nl, 0.0);
    float ls = nl > 0.0 ? 2.0 * nl / (nl + nv + 1e-3) : 0.0; // Lommel-Seeliger: bare rock stays bright to the edge
    float lit = mix(lam, min(ls, 1.25), airless);
    // v2.49 giants and cloud-covered Venus darken toward the edge (sunlight there crosses more haze before it is
    // scattered back): the Minnaert law I = cos(i)^k cos(e)^(k-1) with k a little over 1 (giant holds k - 1).
    if (giant > 0.0) lit = pow(max(nl, 0.0), 1.0 + giant) * pow(max(nv, 0.02), giant) * (1.0 + giant * 0.6);
    // v2.49 bare rock and dust brighten sharply when the Sun is right behind the viewer (the opposition surge: shadows
    // between grains hide), which is why the full Moon is far more than twice as bright as the half Moon.
    if (airless > 0.5) lit *= 1.0 + 0.35 * exp(-acos(clamp(dot(l, v), -1.0, 1.0)) / 0.06);
    vec3 col = c * (lit * 1.08 + ambient);
    float fr = pow(1.0 - nv, 2.4);
    col += atm.rgb * atm.a * fr * smoothstep(-0.3, 0.45, nl); // thin bright rim where there is air
    col = mix(col, col * vec3(1.0, 0.72, 0.5), atm.a * fr * smoothstep(0.25, -0.05, nl) * smoothstep(-0.3, 0.0, nl)); // dusk at the edge of night
    if (occR > 0.0) { // in the shadow of a bigger body (the Earth for the Moon, Jupiter for its moons)
      vec3 e = occV + vV; float d = length(e); // from this point to the shadow-casting body, in view space
      float h = discHidden(sunAng, asin(min(occR / d, 1.0)), angleBetween(e / d, l));
      col = col * (1.0 - h) + c * lit * h * occRed; // the Earth's air bends red sunset light into its shadow
    }
    if (ringS.w > 0.0) { // v2.49 Saturn: the rings' shadow on the clouds, from where the ray to the Sun crosses the ring plane
      vec3 P = vec3(vObj.x, vObj.y * ringS.z, vObj.z); vec3 L = normalize(sunO);
      if (abs(L.y) > 1e-3) { float t = -P.y / L.y; float r = length((P + t * L).xz);
        if (t > 0.0 && r > ringS.x && r < ringS.y) { float a = texture2D(ringMap, vec2((r - ringS.x) / (ringS.y - ringS.x), 0.5)).a; col *= 1.0 - 0.88 * a * ringS.w; } }
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
const RING_VS = `
  varying vec3 vP;
  void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `
  uniform sampler2D map; uniform vec2 span; uniform vec3 sunL;
  varying vec3 vP;
  void main() {
    float r = length(vP.xz); float u = (r - span.x) / (span.y - span.x);
    if (u < 0.0 || u > 1.0) discard;
    vec4 t = texture2D(map, vec2(u, 0.5));
    vec3 L = normalize(sunL);
    // Saturn's shadow: does the ray from here toward the Sun hit the planet (a unit sphere in these coordinates)?
    float b = dot(vP, L); float c = dot(vP, vP) - 1.0; float h = b * b - c;
    float shadow = (h > 0.0 && -b + sqrt(h) > 0.0 && b < 0.0) ? 0.08 : 1.0;
    float lit = 0.35 + 0.65 * sqrt(abs(L.y));
    gl_FragColor = vec4(t.rgb * lit * shadow * 1.1, t.a * 0.95);
  }`;
const SKY_VS = `
  varying vec2 vUv;
  void main() { vUv = uv; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }`;
const SKY_FS = `
  uniform sampler2D map; uniform float gain; varying vec2 vUv;
  void main() { vec3 c = texture2D(map, vUv).rgb; gl_FragColor = vec4(pow(c, vec3(1.45)) * gain, 1.0); }`;
// v2.47 the naked-eye stars as sharp points (HYG database, data/stars.json), each at its true place, brightness and colour,
// drawn at infinity like the star map behind them. Size and brightness both grow with the star's flux, so Sirius and
// Vega read at once while the faintest stars are a single soft pixel.
const STAR_VS = `
  attribute float aMag; attribute vec3 aColor; uniform float uPx; uniform float uGain; varying vec3 vC; varying float vI;
  void main() {
    float f = pow(10.0, -0.4 * (aMag - 1.0));
    vI = clamp(f, 0.06, 2.2) * uGain; vC = aColor;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99998, p.w);
    gl_PointSize = (1.6 + 3.2 * sqrt(clamp(f, 0.0, 4.0))) * uPx;
  }`;
const STAR_FS = `
  varying vec3 vC; varying float vI;
  void main() {
    vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
    float core = exp(-d * d * 9.0); float halo = exp(-d * 4.0) * 0.28;
    float spike = vI > 0.9 ? (exp(-abs(q.x) * 60.0) + exp(-abs(q.y) * 60.0)) * (1.0 - d) * 0.22 : 0.0; // faint diffraction cross on the brightest, as in photographs
    float a = (core + halo + spike) * vI;
    gl_FragColor = vec4(mix(vec3(1.0), vC, 0.85) * a, a);
  }`;
// v2.47 constellation figures, drawn at infinity like the stars
const CON_VS = `void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99997, p.w); }`;
const CON_FS = `uniform float uA; void main() { gl_FragColor = vec4(vec3(0.42, 0.62, 0.95) * uA, uA); }`;
/** B-V colour index to an RGB colour: temperature by Ballesteros (2012), then a blackbody fit to sRGB. */
export function starRgb(bv) {
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)); const t = T / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (v) => Math.max(0, Math.min(255, v)) / 255;
  return [c(r), c(g), c(b)];
}
const DOT_VS = `
  attribute float aSize; attribute float aAlpha; attribute vec3 aColor; uniform float uPx;
  varying vec3 vC; varying float vA;
  void main() { vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx; }`;
const DOT_FS = `
  varying vec3 vC; varying float vA;
  void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
    float core = smoothstep(0.45, 0.0, d); float halo = pow(1.0 - d, 2.0) * 0.55;
    gl_FragColor = vec4(vC * (core * 1.4 + halo) + core * 0.35, (core + halo) * vA); }`;
// v2.45 the air seen edge-on: a slightly larger shell drawn from behind, brightest where it meets the planet's edge and
// fading out with height (roughly an exponential, as air thins), lit on the day side and glowing brighter when the Sun
// is behind the planet (forward scattering). Its thickness is exaggerated so a few pixels of it can be seen.
const HALO_VS = `varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const HALO_FS = `
  uniform vec3 sunV; uniform vec4 atm; uniform float edge; varying vec3 vN; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN); vec3 v = normalize(vV); vec3 l = normalize(sunV);
    float t = clamp(-dot(n, v) / edge, 0.0, 1.0); float dens = exp(-(1.0 - t) * 4.0) * smoothstep(0.0, 0.15, t);
    float day = smoothstep(-0.35, 0.3, dot(n, l)); float fwd = pow(max(dot(-v, l), 0.0), 6.0);
    gl_FragColor = vec4(atm.rgb * atm.a * dens * (day * 1.3 + fwd * 2.5), 1.0);
  }`;
const GLOW_FS = `
  uniform vec3 color; varying vec2 vUv;
  void main() { float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 3.2) * 0.9 + pow(max(0.0, 1.0 - d), 9.0) * 1.6;
    gl_FragColor = vec4(color * a, a); }`;

const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fmtKm = (km) => (km >= 1e9 ? `${(km / 1e9).toFixed(2)} billion km` : km >= 1e6 ? `${(km / 1e6).toFixed(1)} million km` : `${Math.round(km).toLocaleString()} km`);
const fmtLight = (s) => (s < 120 ? `${s.toFixed(1)} light-seconds` : s < 7200 ? `${(s / 60).toFixed(1)} light-minutes` : `${(s / 3600).toFixed(1)} light-hours`);

/**
 * @param {object} o
 * @param {object} o.globe the globe.gl instance
 * @param {() => Date} o.now the atlas clock
 * @param {THREE.Material} o.earthMaterial the day/night Earth material, drawn on the Earth while exploring
 * @param {(title: string, html: string, key?: string) => void} o.openNotes
 */
let active = null; // the installed cosmos, for the layer below

/** The layer-list switch: the Sun, the Moon and the planets drawn in the night sky behind the globe. */
export const planetsLayer = {
  id: 'planets', group: 'space', label: 'Moon and planets', swatch: '#ffd27a', on: true, fresh: true,
  sources: ['astronomyengine', 'iaurotation', 'solarsystemscope', 'nasa3d', 'nasatrek', 'nssdcfacts', 'apollosites', 'nssdcmaster', 'espenak', 'tass17', 'gust86', 'lainey', 'mpcorb', 'stellariumdata', 'curtis2020', 'imocalendar'],
  async load() { return {}; },
  channels() { return {}; },
  onToggle(on) { active?.setBodies(on); },
  learn: {
    what: 'The Sun, the Moon, the eight planets, Pluto and Jupiter’s four big moons, drawn behind the globe where they really are right now, at their real sizes and distances, against NASA’s map of the stars and the Milky Way (night theme). Click a name to fly there and turn it around; the space bar at the top takes you on to the next one, and Earth brings you back. Gold pins on the Moon and Mars mark where spacecraft landed, and eclipses cast their real shadows.',
    how: 'Astronomy Engine works out every position in your browser from the atlas clock, with the same theories observatories use (the VSOP87 planetary theory and a full lunar theory, good to under an arcminute), and turns each body the way the International Astronomical Union’s rotation elements say it faces. The surfaces are global maps made from NASA spacecraft images: Solar System Scope’s set (Creative Commons Attribution 4.0) and NASA 3D Resources (public domain). Flying in close to the Moon, Mars or Mercury also loads NASA’s own full global mosaic from the Solar System Treks service.',
    try: 'Open Explore → Eclipses and press Watch on the total eclipse of 2 August 2027: the Moon’s shadow crosses North Africa and darkens Luxor. Watch an eclipse of the Moon and it turns copper red. Fly to the Moon and find the Apollo landing sites, then turn it round for Chang’e 4 and 6 on the far side. Or fly to the Moon at first or last quarter and look along the line between day and night, where the crater walls cast long shadows. Then open the time machine and run it fast: the phases sweep across the Moon, Jupiter’s moons race round, and Saturn’s rings stay tilted the same way in space as Saturn moves.',
    refs: ['astronomyengine', 'iaurotation', 'solarsystemscope', 'nasa3d', 'nasatrek', 'nssdcfacts', 'apollosites', 'nssdcmaster', 'espenak'],
  },
};

export function installCosmos({ globe, now, earthMaterial, eclipse, watchEclipse, placeName, openNotes, closeNotes, esc, factsHtml, refsHtml, reduceMotion, onChange, wake }) {
  const renderer = globe.renderer(); const mainCam = globe.camera(); const mainScene = globe.scene();
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const cam = new THREE.PerspectiveCamera(mainCam.fov, mainCam.aspect, 10, 1e10);
  const eqj = new THREE.Group(); eqj.matrixAutoUpdate = false; scene.add(eqj); // the J2000 equator, turned into the globe frame
  const loader = new THREE.TextureLoader(); const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 1);
  const st = { sky: true, dark: true, bodies: true, orbits: false, sites: true, starNames: true, focus: null, fly: null, ctl: null, lastCalc: 0, ready: false, venusSurface: false, hires: {}, fast: false };
  const tmp = new THREE.Vector3(); const tmp2 = new THREE.Vector3(); const tmp3 = new THREE.Vector3(); const mat3 = new THREE.Matrix3();

  // ---------------------------------------------------------------- the star sky (NASA Tycho star map, J2000 RA/Dec)
  const skyMat = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, gain: { value: 2.0 } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, depthTest: false, depthWrite: false, side: THREE.BackSide });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), skyMat);
  // The map has right ascension 0 h in the middle growing to the right and declination +90° at the top; three.js
  // spheres put u = 0.5 on +x and the north pole on +y, so a 90° turn about x brings +y onto the J2000 pole.
  sky.rotation.x = Math.PI / 2; sky.frustumCulled = false; sky.renderOrder = -10; sky.visible = false; eqj.add(sky);
  // v2.47 the naked-eye stars as sharp points over the map (which keeps the Milky Way's glow)
  const starMat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: Math.min(devicePixelRatio, 2) }, uGain: { value: 1 } }, vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const starPts = new THREE.Points(new THREE.BufferGeometry(), starMat); starPts.name = 'stars'; starPts.frustumCulled = false; starPts.renderOrder = -9; starPts.visible = false; eqj.add(starPts);
  const starInfo = { count: 0, names: [] };
  (window.requestIdleCallback ?? setTimeout)(() => fetch('data/stars.json').then((r) => r.json()).then((j) => {
    const n = j.stars.length; const pos = new Float32Array(n * 3); const mag = new Float32Array(n); const col = new Float32Array(n * 3); const D = Math.PI / 180;
    j.stars.forEach(([ra, dec, m, bv], i) => { const cd = Math.cos(dec * D); pos.set([cd * Math.cos(ra * D), cd * Math.sin(ra * D), Math.sin(dec * D)], i * 3); mag[i] = m; col.set(starRgb(bv), i * 3); });
    const g = starPts.geometry; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    starInfo.count = n; starInfo.names = j.names.map(([i, name]) => ({ name, ra: j.stars[i][0], dec: j.stars[i][1], mag: j.stars[i][2] })); starInfo.ready = true; buildSkyLabels(); wake?.();
  }).catch(() => { /* the star map alone still shows the sky */ }), { timeout: 3000 });
  // v2.47 the constellations' stick figures (d3-celestial, data/constellations.json), shown with the star names
  const conMat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.22 } }, vertexShader: CON_VS, fragmentShader: CON_FS, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const conLines = new THREE.LineSegments(new THREE.BufferGeometry(), conMat); conLines.frustumCulled = false; conLines.renderOrder = -8; conLines.visible = false; eqj.add(conLines);
  const conInfo = { list: [], ready: false };
  const dirOf = (ra, dec, out = new THREE.Vector3()) => { const a = ra * D2R; const d = dec * D2R; return out.set(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)); };
  function loadConstellations() {
    if (conInfo.loading) return; conInfo.loading = true;
    fetch('data/constellations.json').then((r) => r.json()).then((j) => {
      const seg = [];
      for (const [id, c] of Object.entries(j.constellations)) {
        for (const strip of c.l) for (let i = 1; i < strip.length; i++) { const a = dirOf(strip[i - 1][0], strip[i - 1][1]); const b = dirOf(strip[i][0], strip[i][1]); seg.push(a.x, a.y, a.z, b.x, b.y, b.z); }
        conInfo.list.push({ id, name: c.n, dir: dirOf(c.at[0], c.at[1]) });
      }
      conLines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); conInfo.ready = true; buildSkyLabels(); wake?.();
    }).catch(() => { conInfo.loading = false; });
  }
  (window.requestIdleCallback ?? setTimeout)(() => loader.load('textures/space/stars-tycho.jpg', (t) => { t.anisotropy = aniso; skyMat.uniforms.map.value = t; sky.visible = true; wake?.(); }), { timeout: 2500 }); // v2.16: the 900 kB star map after the Earth

  // ---------------------------------------------------------------- bodies
  const sphere = new THREE.SphereGeometry(1, 96, 48);
  const blank = (hex) => { const [r, g, b] = hexRgb(hex); const t = new THREE.DataTexture(new Uint8Array([r * 255, g * 255, b * 255, 255]), 1, 1); t.needsUpdate = true; return t; };
  const B = {}; // id -> { def, mesh, pos (EQJ, units), r (units), px }
  for (const def of BODIES) {
    const b = { def, r: def.r * KM, pos: new THREE.Vector3(), basis: new THREE.Matrix4(), px: 0, loaded: false };
    if (def.id !== 'earth') {
      const m = new THREE.ShaderMaterial({
        uniforms: {
          map: { value: blank(def.dot) }, map2: { value: blank(def.dot) }, mix2: { value: 0 }, sunV: { value: new THREE.Vector3(1, 0, 0) },
          atm: { value: new THREE.Vector4(...(def.atm ?? [0, 0, 0, 0])) }, airless: { value: def.airless ? 1 : 0 }, ambient: { value: def.id === 'moon' ? 0.018 : 0.006 },
          sun: { value: def.id === 'sun' ? 1 : 0 }, uT: { value: 0 }, texW: { value: 2048 }, grainF: { value: 2048 }, bump: { value: (def.airless ? 1 : def.id === 'mars' ? 0.6 : 0) * 0.006 }, // height of white over black: 0.6% of the radius
          giant: { value: { jupiter: 0.15, saturn: 0.2, uranus: 0.3, neptune: 0.3, venus: 0.12 }[def.id] ?? 0 }, dust: { value: def.id === 'mars' ? 1 : 0 }, // v2.49
          ringMap: { value: blank('#000000') }, ringS: { value: new THREE.Vector4(...(def.ring ?? [0, 0]), def.flat ?? 1, 0) }, sunO: { value: new THREE.Vector3(0, 1, 0) },
          occV: { value: new THREE.Vector3() }, occR: { value: 0 }, sunAng: { value: 0.00465 }, occRed: { value: new THREE.Vector3(...(def.id === 'moon' ? [0.36, 0.11, 0.035] : [0, 0, 0])) },
        },
        vertexShader: BODY_VS, fragmentShader: BODY_FS,
      });
      b.mesh = new THREE.Mesh(sphere, m); b.mesh.matrixAutoUpdate = false; b.mesh.visible = false; b.mesh.userData.body = def.id;
      if (def.atm && def.atm[3] > 0) { // the halo of air above the edge (see HALO_FS)
        const sc = def.id === 'mars' ? 1.012 : def.id === 'titan' ? 1.08 : 1.025;
        const halo = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ uniforms: { sunV: m.uniforms.sunV, atm: m.uniforms.atm, edge: { value: Math.sqrt(1 - 1 / (sc * sc)) } }, vertexShader: HALO_VS, fragmentShader: HALO_FS, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        halo.scale.setScalar(sc); halo.userData.halo = true; b.mesh.add(halo); b.halo = halo;
      }
      eqj.add(b.mesh);
    }
    B[def.id] = b;
  }
  // The Earth while exploring: the globe's own sphere and day/night material, at the globe's own place.
  let earthMesh = null;
  function ensureEarth() {
    if (earthMesh) return;
    let g = null; mainScene.traverse((o) => { if (!g && o.isMesh && o.geometry?.type === 'SphereGeometry' && o.material === earthMaterial) g = o; });
    earthMesh = new THREE.Mesh(g?.geometry ?? new THREE.SphereGeometry(R, 96, 48), earthMaterial);
    if (g) { g.updateWorldMatrix(true, false); earthMesh.matrixAutoUpdate = false; earthMesh.matrix.copy(g.matrixWorld); } else earthMesh.rotation.y = -Math.PI / 2; // three-globe's turn
    earthMesh.userData.body = 'earth'; earthMesh.visible = false; scene.add(earthMesh);
  }
  // v2.22 the real shapes (Phobos, Deimos, Vesta, Bennu): a sphere whose every vertex is moved out to the body's radius
  // in that direction, from the radius map in data/shapes. Until it arrives the body is drawn round.
  function loadShape(b) {
    if (b.shapeLoading || !SW) return; b.shapeLoading = true;
    SW.shape(b.def.shape).then((r) => {
      const g = new THREE.SphereGeometry(1, 128, 64); const p = g.attributes.position; if (p.count !== r.length) return;
      let mx = 0; for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) * r[i], p.getY(i) * r[i], p.getZ(i) * r[i]); mx = Math.max(mx, r[i]); }
      g.computeVertexNormals();
      // the first and last column are one meridian, and each pole row one point: give them one normal
      const n = g.attributes.normal; const W = 129; const v = new THREE.Vector3(); const u = new THREE.Vector3();
      for (let y = 0; y <= 64; y++) { const a = y * W; const z = a + 128; v.fromBufferAttribute(n, a).add(u.fromBufferAttribute(n, z)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(z, v.x, v.y, v.z); }
      for (const y of [0, 64]) { v.set(0, 0, 0); for (let x = 0; x < W; x++) v.add(u.fromBufferAttribute(n, y * W + x)); v.normalize(); for (let x = 0; x < W; x++) n.setXYZ(y * W + x, v.x, v.y, v.z); }
      b.mesh.geometry = g; b.rMax = mx; wake?.();
      if (st.focus === b.def.id && st.ctl) st.ctl.minDistance = b.r * mx + minAltitude(b);
    }).catch(() => { b.shapeLoading = false; });
  }
  /** How far out the body reaches, as a multiple of its mean radius (a guess until its shape has arrived). */
  const reach = (b) => (b.def.shape ? (b.rMax ?? 1.45) : 1);
  function loadTex(b) {
    if (b.loaded || !b.def.tex) return; b.loaded = true;
    const set = (k, url) => loader.load(`textures/space/${url}`, (t) => { t.anisotropy = aniso; b.mesh.material.uniforms[k].value = t; if (k === 'map') b.mesh.material.uniforms.texW.value = b.mesh.material.uniforms.grainF.value = t.image?.width ?? 2048; wake?.(); });
    set('map', b.def.tex); if (b.def.tex2) set('map2', b.def.tex2);
  }

  // Saturn's rings: a flat annulus in Saturn's equator, its colour and transparency from the Solar System Scope strip.
  const ringGeo = (() => {
    const [a, c] = BODY.saturn.ring; const n = 256; const pos = []; const idx = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; const x = Math.cos(t); const z = Math.sin(t); pos.push(x * a, 0, z * a, x * c, 0, z * c); }
    for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  })();
  const rings = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({
    uniforms: { map: { value: blank('#c8b590') }, span: { value: new THREE.Vector2(...BODY.saturn.ring) }, sunL: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  rings.matrixAutoUpdate = false; rings.visible = false; eqj.add(rings);
  let ringsLoaded = false;

  // The Sun's glow: one camera-facing quad, added to the light.
  const glowGeo = new THREE.PlaneGeometry(1, 1);
  const glow = new THREE.Mesh(glowGeo, new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(1.0, 0.82, 0.55) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLOW_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.renderOrder = 5; scene.add(glow);

  // Far-away bodies as glowing dots, all in one draw call.
  const DOTS = ORDER.filter((id) => id !== 'sun'); // v2.20: the Earth too, seen from out in the solar system
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS.length * 3), 3));
  dotGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(DOTS.length), 1));
  dotGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(DOTS.length), 1));
  dotGeo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(DOTS.flatMap((id) => hexRgb(BODY[id].dot))), 3));
  const dots = new THREE.Points(dotGeo, new THREE.ShaderMaterial({ uniforms: { uPx: { value: Math.min(devicePixelRatio, 2) } }, vertexShader: DOT_VS, fragmentShader: DOT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  dots.frustumCulled = false; eqj.add(dots);

  // Orbits: the planets' paths around the Sun (one line set), the Moon's around the Earth, Jupiter's moons around Jupiter.
  const orbitMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false });
  const helio = new THREE.Group(); const jovian = new THREE.Group(); eqj.add(helio); eqj.add(jovian);
  const moonOrbits = { mars: new THREE.Group(), saturn: new THREE.Group(), uranus: new THREE.Group(), neptune: new THREE.Group(), pluto: new THREE.Group() }; for (const g of Object.values(moonOrbits)) eqj.add(g);
  // v2.21 outermoons.js (about 35 kB compressed): fetched the first time Saturn, Uranus or Neptune is close enough for
  // its moons to show, or you fly to one of them.
  let OM = null; let omLoading = false; let outerOrbitsBuilt = false;
  const wantOuter = () => ['saturn', 'uranus', 'neptune'].some((p) => B[p].px > 3 || st.focus === p || hostOf(st.focus) === p);
  function loadOuter() {
    if (OM || omLoading) return; omLoading = true;
    import('./outermoons.js').then((m) => { OM = m; compute(); if (orbitsBuilt && st.t) buildOuterOrbits(st.t); wake?.(); }).catch(() => { omLoading = false; });
  }
  // v2.22 smallworlds.js (Phobos and Deimos, and the orbits of Ceres, Vesta and Bennu; about 8 kB compressed): fetched the
  // first time you leave the globe for space, or Mars or Pluto is close enough for its moons to show.
  let SW = null; let swLoading = null; let smallOrbitsBuilt = false;
  const wantSmall = () => !!st.focus || ['mars', 'pluto'].some((p) => B[p].px > 3);
  function loadSmall() {
    if (SW) return Promise.resolve(SW); if (swLoading) return swLoading;
    swLoading = import('./smallworlds.js').then((m) => { SW = m; if (st.ready) compute(); if (orbitsBuilt && st.t) buildSmallOrbits(st.t); wake?.(); return m; }).catch(() => { swLoading = null; return null; });
    return swLoading;
  }
  let orbitsBuilt = false;

  // v2.20 the asteroid belt and the Kuiper belt: where they really are (2.1–3.3 AU, with the Kirkwood gaps that
  // Jupiter clears, and 39–48 AU beyond Neptune), drawn as thousands of rocks that each go round at their own
  // Kepler speed, so the time machine sets them turning. The rocks themselves are illustrative, not real asteroids.
  const BELT_VS = `attribute vec3 aOrb; attribute vec3 aAng; uniform float uDays; uniform float uAU; uniform mat3 uEcl; uniform float uPx;
    void main() { float a = aOrb.x; float e = aOrb.y; float inc = aOrb.z; float node = aAng.x; float peri = aAng.y;
      float M = aAng.z + 6.2831853 * uDays / (365.25 * pow(a, 1.5)); float E = M + e * sin(M); E = M + e * sin(E); // Kepler, two steps
      float x = a * (cos(E) - e); float y = a * sqrt(1.0 - e * e) * sin(E);
      float cw = cos(peri); float sw = cos(peri - 1.5707963); float cn = cos(node); float sn = sin(node); float ci = cos(inc); float si = sin(inc);
      float xo = x * cw - y * sw; float yo = x * sw + y * cw;
      vec3 p = vec3(xo * cn - yo * ci * sn, xo * sn + yo * ci * cn, yo * si) * uAU; // in the ecliptic
      vec4 mv = modelViewMatrix * vec4(uEcl * p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx; }`;
  const BELT_FS = `uniform vec3 uC; uniform float uA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uC, uA * (1.0 - d * d)); }`;
  const OBL = 23.4392911 * D2R; const eclToEq = new THREE.Matrix3().set(1, 0, 0, 0, Math.cos(OBL), -Math.sin(OBL), 0, Math.sin(OBL), Math.cos(OBL));
  function belt(n, seed, pick, color, alpha, px = 1.6) {
    let r = seed; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    const orb = new Float32Array(n * 3); const ang = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const [a, e, inc] = pick(rnd); orb.set([a, e, inc], i * 3); ang.set([rnd() * 6.2832, rnd() * 6.2832, rnd() * 6.2832], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aOrb', new THREE.BufferAttribute(orb, 3)); g.setAttribute('aAng', new THREE.BufferAttribute(ang, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uDays: { value: 0 }, uAU: { value: AU }, uEcl: { value: eclToEq }, uPx: { value: px * Math.min(devicePixelRatio, 2) }, uC: { value: new THREE.Color(color) }, uA: { value: alpha } }, vertexShader: BELT_VS, fragmentShader: BELT_FS, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; helio.add(m); return m;
  }
  const gauss = (rnd) => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd());
  const GAPS = [2.502, 2.825, 2.958]; // Kirkwood gaps (3:1, 5:2, 7:3 with Jupiter)
  const asteroids = belt(6000, 7, (rnd) => { let a; do a = 2.1 + rnd() * 1.2; while (GAPS.some((g) => Math.abs(a - g) < 0.025)); return [a, Math.min(0.3, Math.abs(gauss(rnd)) * 0.08), Math.abs(gauss(rnd)) * 7 * D2R]; }, '#b8a58c', 0.55);
  const kuiper = belt(5000, 11, (rnd) => [rnd() < 0.25 ? 39.4 + gauss(rnd) * 0.3 : 42 + rnd() * 6, Math.min(0.35, Math.abs(gauss(rnd)) * 0.1), Math.abs(gauss(rnd)) * 10 * D2R], '#a9c2e6', 0.85, 2.4);
  function buildOrbits(t) {
    orbitsBuilt = true;
    const make = (ids, sample, steps) => {
      const pos = []; const col = [];
      for (const id of ids) {
        const c = hexRgb(BODY[id].dot); let prev = null;
        for (let i = 0; i <= steps; i++) { const v = sample(id, i / steps); if (prev) { pos.push(...prev, ...v); col.push(...c, ...c); } prev = v; }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const l = new THREE.LineSegments(g, orbitMat); l.frustumCulled = false; return l;
    };
    const ut = t.ut;
    helio.add(make(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'], (id, f) => {
      const v = A.HelioVector(A.Body[id[0].toUpperCase() + id.slice(1)], A.MakeTime(ut + (f - 0.5) * PERIOD[id])); return [v.x * AU, v.y * AU, v.z * AU];
    }, 360));
    eqj.add(make(['moon'], (_id, f) => { const v = A.GeoMoon(A.MakeTime(ut + (f - 0.5) * 27.32)); return [v.x * AU, v.y * AU, v.z * AU]; }, 240));
    jovian.add(make(GALILEAN, (id, f) => { const v = A.JupiterMoons(A.MakeTime(ut + (f - 0.5) * MOON_PERIOD[id]))[id]; return [v.x * AU, v.y * AU, v.z * AU]; }, 160));
    if (OM) buildOuterOrbits(t);
    if (SW) buildSmallOrbits(t);
    // v2.32 the famous comets' orbits (Kepler orbits from JPL elements, comets.js)
    const cp = []; const cc = [];
    for (const c of COMETS) { const k = hexRgb(c.dot); let prev = null; for (const v of cometOrbit(c, 480)) { const w = [v[0] * AU, v[1] * AU, v[2] * AU]; if (prev) { cp.push(...prev, ...w); cc.push(...k, ...k); } prev = w; } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    const cl = new THREE.LineSegments(cg, orbitMat); cl.frustumCulled = false; cl.userData.comets = true; helio.add(cl);
    // v2.34 the asteroids that pass the Earth or that spacecraft went to (asteroids.js), on the same Kepler orbits
    const ap = []; const ac = [];
    for (const a of ASTEROIDS) { const k = hexRgb(a.dot); let prev = null; for (const v of cometOrbit(a, 240)) { const w = [v[0] * AU, v[1] * AU, v[2] * AU]; if (prev) { ap.push(...prev, ...w); ac.push(...k, ...k); } prev = w; } }
    const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3)); ag.setAttribute('color', new THREE.Float32BufferAttribute(ac, 3));
    const al = new THREE.LineSegments(ag, orbitMat); al.frustumCulled = false; al.userData.asteroids = true; helio.add(al);
    // v2.37 the visitors from other stars (interstellar.js): open paths, 10 years in and 60 years out from perihelion
    const vp = []; const vc = [];
    for (const v of VISITORS) { const k = hexRgb(v.dot); let prev = null; for (const x of visitorPath(v, 10, 60, 300)) { const w = [x[0] * AU, x[1] * AU, x[2] * AU]; if (prev) { vp.push(...prev, ...w); vc.push(...k, ...k); } prev = w; } }
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); vg.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
    const vl = new THREE.LineSegments(vg, orbitMat); vl.frustumCulled = false; vl.userData.visitors = true; helio.add(vl);
  }
  function buildOuterOrbits(t) {
    if (outerOrbitsBuilt || !OM) return; outerOrbitsBuilt = true;
    const make = (ids, sample) => {
      const pos = []; const col = [];
      for (const id of ids) { const c = hexRgb(BODY[id].dot); let prev = null; for (let i = 0; i <= 160; i++) { const v = sample(id, i / 160); if (prev) { pos.push(...prev, ...v); col.push(...c, ...c); } prev = v; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const l = new THREE.LineSegments(g, orbitMat); l.frustumCulled = false; return l;
    };
    const jd = t.tt + 2451545.0; const at = (fn, id, f) => { const v = fn(jd + (f - 0.5) * OM.PERIOD[id]); const w = Array.isArray(v) ? v : v[id]; return [w[0] * AU, w[1] * AU, w[2] * AU]; };
    moonOrbits.saturn.add(make(SATURNIAN, (id, f) => at(OM.saturnMoons, id, f)));
    moonOrbits.uranus.add(make(URANIAN, (id, f) => at(OM.uranusMoons, id, f)));
    moonOrbits.neptune.add(make(['triton'], (id, f) => at(OM.triton, id, f)));
  }
  function buildSmallOrbits(t) {
    if (smallOrbitsBuilt || !SW) return; smallOrbitsBuilt = true;
    const make = (ids, sample, steps = 160) => {
      const pos = []; const col = [];
      for (const id of ids) { const c = hexRgb(BODY[id].dot); let prev = null; for (let i = 0; i <= steps; i++) { const v = sample(id, i / steps); if (prev) { pos.push(...prev, ...v); col.push(...c, ...c); } prev = v; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const l = new THREE.LineSegments(g, orbitMat); l.frustumCulled = false; return l;
    };
    const jd = t.tt + 2451545.0;
    helio.add(make(SMALL, (id, f) => SW.asteroid(id, jd + (f - 0.5) * SW.PERIOD[id]).map((x) => x * AU), 360));
    moonOrbits.mars.add(make(MARTIAN, (id, f) => SW.marsMoons(jd + (f - 0.5) * SW.PERIOD[id])[id].map((x) => x * AU)));
    // Charon: a circle in Pluto's equator (the two are locked face to face, so it never leaves it)
    const P = new THREE.Vector3().setFromMatrixColumn(B.pluto.basis, 0); const Z = new THREE.Vector3().setFromMatrixColumn(B.pluto.basis, 2); const a = CHARON_KM * KM;
    moonOrbits.pluto.add(make(['charon'], (_id, f) => { const w = f * Math.PI * 2; return [0, 1, 2].map((k) => (P.getComponent(k) * Math.cos(w) + Z.getComponent(k) * Math.sin(w)) * a); }));
  }
  const orbitLines = () => [...helio.children.filter((o) => !o.isPoints), ...jovian.children, ...Object.values(moonOrbits).flatMap((g) => g.children), ...eqj.children.filter((o) => o.isLineSegments && o !== conLines)];

  // ---------------------------------------------------------------- where everything is
  const F = new THREE.Matrix4(); const Finv = new THREE.Matrix4();
  function frame(t) {
    const rot = A.Rotation_EQJ_EQD(t); const th = A.SiderealTime(t) * 15 * D2R; const c = Math.cos(th); const s = Math.sin(th);
    const col = (x, y, z) => { const q = A.RotateVector(rot, new A.Vector(x, y, z, t)); const xe = q.x * c + q.y * s; const ye = -q.x * s + q.y * c; return [ye, q.z, xe]; };
    const ex = col(1, 0, 0); const ey = col(0, 1, 0); const ez = col(0, 0, 1);
    const prevInv = Finv.clone();
    F.set(ex[0], ey[0], ez[0], 0, ex[1], ey[1], ez[1], 0, ex[2], ey[2], ez[2], 0, 0, 0, 0, 1);
    eqj.matrix.copy(F); eqj.matrixWorldNeedsUpdate = true; Finv.copy(F).invert();
    // The globe's frame turns with the Earth (once a day). Out in space the camera should not: turn it, its target
    // and any flight along with the frame, so the stars and the body you are looking at hold still.
    if (st.focus && st.framed) {
      const D = new THREE.Matrix4().multiplyMatrices(F, prevInv); const q = new THREE.Quaternion().setFromRotationMatrix(D);
      cam.position.applyMatrix4(D); cam.quaternion.premultiply(q); st.ctl?.target.applyMatrix4(D); st.follow?.applyMatrix4(D);
      if (st.fly) { st.fly.tgt0.applyMatrix4(D); st.fly.dir0.applyQuaternion(q); st.fly.dir1.applyQuaternion(q); }
    }
    st.framed = true;
  }
  const name = (id) => A.Body[id[0].toUpperCase() + id.slice(1)];
  /** Body basis in J2000: +x on the prime meridian, +y the north pole, +z toward 90° west (three.js sphere layout). */
  function orient(b, north, spinDeg) {
    const N = tmp.set(-north.y, north.x, 0); if (N.lengthSq() < 1e-12) N.set(1, 0, 0); N.normalize();
    const p = new THREE.Vector3(north.x, north.y, north.z).normalize();
    const Q = new THREE.Vector3().crossVectors(p, N); const w = spinDeg * D2R;
    const P = N.clone().multiplyScalar(Math.cos(w)).addScaledVector(Q, Math.sin(w));
    const E = new THREE.Vector3().crossVectors(p, P); // 90° east
    b.basis.makeBasis(P, p, E.negate());
  }
  function place(b) {
    if (!b.mesh) return;
    const f = b.def.flat ?? 1;
    b.mesh.matrix.copy(b.basis).scale(tmp.set(b.r, b.r * f, b.r)).setPosition(b.pos);
    b.mesh.matrixWorldNeedsUpdate = true;
  }
  function compute() {
    const t = A.MakeTime(now());
    frame(t);
    for (const id of ORDER) {
      const b = B[id]; if (id === 'earth') { b.pos.set(0, 0, 0); continue; }
      let v;
      if (id === 'moon') v = A.GeoMoon(t);
      else if (hostOf(id) || SMALL.includes(id)) continue;
      else v = A.GeoVector(name(id), t, true);
      b.pos.set(v.x * AU, v.y * AU, v.z * AU);
      try { const ax = A.RotationAxis(name(id), t); orient(b, ax.north, ax.spin); } catch { b.basis.identity(); }
    }
    const jm = A.JupiterMoons(t); const jp = B.jupiter;
    jovian.position.copy(jp.pos); jovian.updateMatrix();
    // v2.21 Saturn's, Uranus's and Neptune's moons, once outermoons.js is here (until then they are not drawn)
    const jd = t.tt + 2451545.0; const om = OM ? { ...OM.saturnMoons(jd), ...OM.uranusMoons(jd), triton: OM.triton(jd) } : null;
    for (const p in moonOrbits) { const g = moonOrbits[p]; g.position.copy(B[p].pos); g.updateMatrix(); }
    // v2.22 Phobos and Deimos (Lainey), Charon over Pluto's prime meridian (the sub-Charon meridian, by definition)
    const mm = SW ? SW.marsMoons(jd) : null; const pm = new THREE.Vector3().setFromMatrixColumn(B.pluto.basis, 0).multiplyScalar(CHARON_KM / 149597870.7);
    for (const id of [...GALILEAN, ...OUTER, ...SWMOONS]) {
      const p = hostOf(id); const pp = B[p]; const b = B[id]; const v = GALILEAN.includes(id) ? jm[id] : MARTIAN.includes(id) ? mm?.[id] : id === 'charon' ? pm : om?.[id];
      b.hidden = !v; if (!v) { b.pos.copy(pp.pos); continue; }
      b.pos.set((v.x ?? v[0]) * AU, (v.y ?? v[1]) * AU, (v.z ?? v[2]) * AU).add(pp.pos);
      // Tidally locked: longitude 0 faces the planet; the pole is the planet's (near enough for these moons).
      const north = new THREE.Vector3().setFromMatrixColumn(pp.basis, 1);
      const toJ = tmp2.copy(pp.pos).sub(b.pos); toJ.addScaledVector(north, -toJ.dot(north)).normalize();
      b.basis.makeBasis(toJ, north, new THREE.Vector3().crossVectors(toJ, north));
    }
    if (!OM && wantOuter()) loadOuter();
    // v2.22 Ceres, Vesta and Bennu on their Kepler orbits around the Sun, turned by their IAU rotation elements
    for (const id of SMALL) {
      const b = B[id]; const v = SW?.asteroid(id, jd); b.hidden = !v;
      if (!v) { b.pos.copy(B.sun.pos); continue; }
      b.pos.set(v[0] * AU, v[1] * AU, v[2] * AU).add(B.sun.pos);
      const [ra, de, w0, w1] = b.def.rot; const north = { x: Math.cos(de * D2R) * Math.cos(ra * D2R), y: Math.cos(de * D2R) * Math.sin(ra * D2R), z: Math.sin(de * D2R) };
      orient(b, north, w0 + w1 * t.tt);
    }
    if (!SW && wantSmall()) loadSmall();
    const sp = B.sun.pos; helio.position.copy(sp); helio.updateMatrix();
    // v2.32 comets: where each is, and its tail (inside about 3 AU), streaming straight away from the Sun
    tails.position.copy(sp); tails.updateMatrix();
    for (const c of COMETS) {
      const v = cometPos(c, jd); const cs = CS[c.id]; cs.pos.set(v[0] * AU, v[1] * AU, v[2] * AU); cs.r = Math.hypot(...v);
      const tl = tailAU(cs.r); const a = cs.tail.geometry.attributes.position;
      const out = tmp2.copy(cs.pos).normalize(); const side = tmp3.set(0, 0, 1).cross(out).normalize();
      TAIL_FAN.forEach((f, j) => { a.setXYZ(2 * j, cs.pos.x, cs.pos.y, cs.pos.z); a.setXYZ(2 * j + 1, cs.pos.x + (out.x + side.x * f) * tl * AU, cs.pos.y + (out.y + side.y * f) * tl * AU, cs.pos.z + (out.z + side.z * f) * tl * AU); });
      a.needsUpdate = true;
      cs.tail.visible = tl > 0 && !!st.focus;
    }
    for (const a of ASTEROIDS) { const v = cometPos(a, jd); const as = AS[a.id]; as.pos.set(v[0] * AU, v[1] * AU, v[2] * AU); as.r = Math.hypot(...v); }
    for (const n of NEO.shown) { const v = cometPos(n.el, jd); n.pos.set(v[0] * AU, v[1] * AU, v[2] * AU); } // v2.67 the asteroid tracker's next passes
    for (const x of VISITORS) { const v = visitorPos(x, (jd - 2440587.5) * 864e5); const vs = VS[x.id]; vs.pos.set(v[0] * AU, v[1] * AU, v[2] * AU); vs.r = Math.hypot(...v); }
    for (const id of ORDER) place(B[id]);
    // Saturn's rings share Saturn's frame (without its slight squash).
    const sat = B.saturn; rings.matrix.copy(sat.basis).scale(tmp.set(sat.r, sat.r, sat.r)).setPosition(sat.pos); rings.matrixWorldNeedsUpdate = true;
    st.t = t; st.ready = true;
  }

  // ---------------------------------------------------------------- per frame
  const camWorld = new THREE.Vector3(); const bodyWorld = new THREE.Vector3(); const sunWorld = new THREE.Vector3(); const occW = new THREE.Vector3();
  const toWorld = (v, out) => out.copy(v).applyMatrix4(F);
  function pxRadius(r, dist) { return (r / Math.max(dist, 1e-6)) * (renderer.domElement.height / renderer.getPixelRatio() / 2) / Math.tan((cam.fov * D2R) / 2); }
  /** Recompute positions when due (every frame while exploring, four times a second otherwise). */
  // While the time machine runs fast (10 minutes a second sweeps an eclipse across the Earth), every frame too.
  function tick() {
    const nowMs = performance.now();
    if (!st.ready || nowMs - st.lastCalc > (st.focus || st.fast ? 15 : 250)) {
      const sim = now().getTime();
      if (st.lastSim != null && nowMs > st.lastCalc) st.fast = Math.abs(sim - st.lastSim) > (nowMs - st.lastCalc) * 4;
      st.lastCalc = nowMs; st.lastSim = sim; compute();
    }
  }
  // The Moon's shadow on the Earth: hand the Moon and the Sun to the Earth's shaders. Switched on only while the Moon
  // passes within 2.3° of the Sun as seen from the Earth's centre (its shadow can then reach some part of the Earth).
  const moonW = new THREE.Vector3(); const sunW = new THREE.Vector3();
  function shadows() {
    if (!eclipse || !st.ready) return;
    toWorld(B.moon.pos, moonW); toWorld(B.sun.pos, sunW); const sd = sunW.length();
    eclipse.moonPos.value.copy(moonW); eclipse.moonR.value = B.moon.r;
    eclipse.sunAt.value.set(sunW.x / sd, sunW.y / sd, sunW.z / sd, B.sun.r / sd);
    const on = moonW.angleTo(sunW) < 0.04 ? 1 : 0;
    if (eclipse.eclOn.value !== on) { eclipse.eclOn.value = on; wake?.(); }
  }
  function update() {
    if (!A) return;
    const nowMs = performance.now();
    eqj.updateMatrixWorld(true);
    cam.updateMatrixWorld(); camWorld.setFromMatrixPosition(cam.matrixWorld);
    toWorld(B.sun.pos, sunWorld);
    const viewRot = mat3.setFromMatrix4(cam.matrixWorldInverse);
    const showBodies = st.focus || (st.bodies && st.dark);
    const pos = dotGeo.attributes.position.array; const size = dotGeo.attributes.aSize.array; const alpha = dotGeo.attributes.aAlpha.array;
    const t = nowMs / 1000;
    for (const id of ORDER) {
      const b = B[id]; toWorld(b.pos, bodyWorld); const dist = bodyWorld.distanceTo(camWorld); b.dist = dist; b.px = pxRadius(b.r, dist);
      if (b.mesh) {
        b.mesh.visible = !!showBodies && b.px > 1.2 && !b.hidden;
        if (b.mesh.visible) {
          if (b.px > 2.5 || st.focus === id) { loadTex(b); if (b.def.shape) loadShape(b); }
          const u = b.mesh.material.uniforms; u.uT.value = reduceMotion ? 0 : t;
          u.sunV.value.copy(sunWorld).sub(bodyWorld).normalize().applyMatrix3(viewRot);
          u.mix2.value = id === 'venus' && st.venusSurface ? 1 : 0;
          const occ = id === 'moon' ? 'earth' : hostOf(id);
          if (occ) {
            const o = occ === 'earth' ? occW.set(0, 0, 0) : toWorld(B[occ].pos, occW);
            u.occV.value.copy(o).sub(camWorld).applyMatrix3(viewRot);
            u.occR.value = B[occ].r * (occ === 'earth' ? 1.02 : 1); // the air makes the Earth's shadow about 2 % wider
            u.sunAng.value = B.sun.r / B.sun.pos.distanceTo(b.pos);
          }
        }
      }
      const k = DOTS.indexOf(id);
      if (k >= 0) {
        pos[k * 3] = b.pos.x; pos[k * 3 + 1] = b.pos.y; pos[k * 3 + 2] = b.pos.z;
        size[k] = id === 'moon' ? 7 : SMALL.includes(id) ? (id === 'bennu' ? 2.2 : 3) : GALILEAN.includes(id) || id === 'titan' || id === 'triton' ? 3.2 : hostOf(id) ? 2.6 : id === 'pluto' ? 3 : id === 'venus' || id === 'jupiter' ? 7.5 : id === 'earth' ? 6.5 : 5.5;
        alpha[k] = showBodies && !b.hidden ? (1 - smooth(1.2, 4, b.px)) * (hostOf(id) ? smooth(4, 40, B[hostOf(id)].px) : 1) : 0;
        if (id === 'earth') alpha[k] = st.focus ? 1 - smooth(1.2, 4, b.px) : 0; // on the globe the Earth is the globe
        if (st.focus === 'system' && (id === 'moon' || hostOf(id))) alpha[k] *= 0.35; // moons sit on their planets out here
      }
    }
    dotGeo.attributes.position.needsUpdate = true; dotGeo.attributes.aSize.needsUpdate = true; dotGeo.attributes.aAlpha.needsUpdate = true;
    // rings
    const sat = B.saturn; rings.visible = !!showBodies && sat.px > 1.5;
    if (rings.visible) {
      if (!ringsLoaded) { ringsLoaded = true; loader.load('textures/space/saturn-rings.png', (tx) => { rings.material.uniforms.map.value = tx; const u = sat.mesh.material.uniforms; u.ringMap.value = tx; u.ringS.value.w = 1; wake?.(); }); }
      const inv = new THREE.Matrix4().copy(sat.basis).invert();
      rings.material.uniforms.sunL.value.copy(B.sun.pos).sub(sat.pos).applyMatrix4(inv).normalize();
      sat.mesh.material.uniforms.sunO.value.copy(rings.material.uniforms.sunL.value); // v2.49 for the rings' shadow on the planet
    }
    // the Sun's glow faces the camera
    const sun = B.sun; glow.visible = !!showBodies;
    glow.position.copy(sunWorld); glow.quaternion.copy(cam.quaternion); glow.scale.setScalar(Math.max(sun.r * (st.focus === 'sun' ? 7 : 12), sun.dist * 0.035)); // never smaller than a bright star
    // v2.20 the belts, turning at their Kepler speeds with the atlas clock
    const belts = st.focus === 'system' || (!!st.focus && !!st.ctl && cam.position.distanceTo(st.ctl.target) > AU * 0.3); // close to a planet the rocks would only look like stars
    for (const m of [asteroids, kuiper]) { m.visible = belts; if (belts && st.t) m.material.uniforms.uDays.value = st.t.ut; }
    sky.visible = !!skyMat.uniforms.map.value && (st.sky || !!st.focus);
    starPts.visible = !!starInfo.ready && (st.sky || !!st.focus);
    const names = !!st.focus && st.starNames; if (names && !conInfo.ready) loadConstellations();
    conLines.visible = names && conInfo.ready;
    // v2.71 the whole solar system shows every path. Close to one body they crossed the picture as stray white streaks
    // (comets', asteroids' and planets' paths seen edge-on from inside), so there only that body's own moons' paths
    // are drawn, unless Orbits is switched on.
    { const f = st.focus; const own = f && f !== 'system' ? (moonOrbits[f] ?? moonOrbits[hostOf(f)] ?? null) : null; const jov = f === 'jupiter' || hostOf(f) === 'jupiter';
      for (const l of orbitLines()) l.visible = st.orbits || f === 'system' || (!!own && l.parent === own) || (jov && l.parent === jovian); }
    if (earthMesh) earthMesh.visible = !!st.focus;
  }

  // ---------------------------------------------------------------- explore mode
  function ensureControls() {
    if (st.ctl) return st.ctl;
    const Ctl = globe.controls().constructor;
    const c = new Ctl(cam, renderer.domElement);
    c.enableDamping = true; c.dampingFactor = 0.09; c.rotateSpeed = 0.55; c.zoomSpeed = 0.9; c.enablePan = false; c.enabled = false;
    st.ctl = c; return c;
  }
  function viewDirFor(id) {
    // Look at the lit side, a little off the line to the Sun so the terminator shows its relief.
    const b = B[id]; const s = toWorld(B.sun.pos, new THREE.Vector3()); const p = toWorld(b.pos, new THREE.Vector3());
    if (id === 'sun') return camWorld.clone().sub(p).normalize();
    if (id === 'moon') return p.clone().negate().normalize().addScaledVector(s.clone().sub(p).normalize(), 0.6).normalize(); // the face we know, turned a little toward the Sun
    const toSun = s.sub(p).normalize(); const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(toSun, up).normalize();
    return toSun.multiplyScalar(0.82).addScaledVector(side, 0.5).addScaledVector(up, 0.18).normalize();
  }
  function fit(id) { const r = B[id].r; return id === 'sun' ? r * 4.2 : id === 'saturn' ? r * 5.2 : r * 3.4; }
  /** v2.20 the whole solar system: from above the plane of the planets, a little tilted, with the Earth towards you. */
  function systemView() {
    const sun = toWorld(B.sun.pos, new THREE.Vector3());
    const north = new THREE.Vector3(0, -Math.sin(OBL), Math.cos(OBL)).applyMatrix4(new THREE.Matrix4().extractRotation(F)); // the ecliptic's north pole
    const toEarth = sun.clone().negate(); toEarth.addScaledVector(north, -toEarth.dot(north)).normalize();
    return { dir: north.multiplyScalar(Math.sin(55 * D2R)).addScaledVector(toEarth, Math.cos(55 * D2R)).normalize(), dist: 100 * AU, tgt: () => toWorld(B.sun.pos, new THREE.Vector3()) };
  }
  async function explore(id, { instant = false } = {}) {
    await loadEngine(); await loadSmall(); compute(); // fresh positions: the clock may just have jumped (an eclipse to watch)
    if (id === 'system') return exploreSystem({ instant });
    if (!BODY[id]) return;
    if (id === 'earth' && !st.focus) return;
    const c = ensureControls(); ensureEarth();
    const from = st.focus;
    if (!from) { // leaving the globe: start exactly where the globe camera is
      try { const pv = globe.pointOfView(); st.obs = { lat: pv.lat, lng: pv.lng, place: placeName?.(pv.lat, pv.lng) }; } catch { /* keep the last place */ } // v2.30 the sky is seen from here
      cam.position.copy(mainCam.position); cam.quaternion.copy(mainCam.quaternion); cam.updateMatrixWorld();
      c.target.set(0, 0, 0);
      globe.controls().enabled = false; globe.enablePointerInteraction(false); globe.controls().autoRotate = false;
      document.body.classList.add('in-space');
    }
    const b = B[id]; const tgt0 = c.target.clone(); const camRel0 = cam.position.clone().sub(tgt0);
    const d0 = camRel0.length(); const dir0 = camRel0.clone().normalize();
    const dir1 = id === 'earth' ? mainCam.position.clone().normalize() : viewDirFor(id);
    const d1 = id === 'earth' ? Math.max(mainCam.position.length(), R * 2.2) : fit(id);
    const tgt1 = () => toWorld(b.pos, new THREE.Vector3());
    const sep = tgt0.distanceTo(tgt1());
    const hop = Math.max(0, Math.log(sep / Math.max(d0, d1, 1)) * 0.45);
    const ms = instant || reduceMotion ? 0 : 2200 + Math.min(2600, Math.log10(1 + sep) * 260);
    st.focus = id; st.fly = { t0: performance.now(), ms, tgt0, dir0, d0, dir1, d1, tgt1, hop, to: id };
    c.enabled = false; c.enablePan = false; c.minDistance = id === 'earth' ? R * 1.04 : b.r * reach(b) + minAltitude(b); c.maxDistance = (id === 'earth' ? R : b.r) * (id === 'sun' ? 40 : 400);
    // On phones the card would cover the body you flew to: it waits behind the ⓘ button in the space bar.
    if (id !== 'earth') { loadTex(b); if (matchMedia('(max-width: 860px)').matches) closeNotes?.(); else card(id); }
    bar(); onChange?.(id === 'earth' ? null : id); wake?.(ms + 1500);
  }
  /** How close you may fly: until one pixel of the best map we have covers about a quarter of a screen pixel. */
  function minAltitude(b) {
    const d = b.def; const px = d.trek && d.trekMax ? 2 ** (d.trekMax + 1) * 256 : (b.mesh?.material.uniforms.texW.value ?? 2048);
    const mPerPx = (2 * Math.PI * b.r) / px; const viewPx = renderer.domElement.height / renderer.getPixelRatio();
    return Math.max(b.r * 0.004, (mPerPx * viewPx) / (2 * Math.tan((cam.fov * D2R) / 2)) / 4);
  }
  async function exploreSystem({ instant = false } = {}) {
    const c = ensureControls(); ensureEarth();
    if (!st.focus) {
      st.obs = null; skyObs(); // v2.31 tonight's sky is seen from where the globe was looking
      cam.position.copy(mainCam.position); cam.quaternion.copy(mainCam.quaternion); cam.updateMatrixWorld(); c.target.set(0, 0, 0);
      globe.controls().enabled = false; globe.enablePointerInteraction(false); globe.controls().autoRotate = false;
      document.body.classList.add('in-space');
    }
    if (!orbitsBuilt && st.t) buildOrbits(st.t);
    const v = systemView(); const tgt0 = c.target.clone(); const rel = cam.position.clone().sub(tgt0); const d0 = rel.length();
    const ms = instant || reduceMotion ? 0 : 4200;
    st.focus = 'system'; st.fly = { t0: performance.now(), ms, tgt0, dir0: rel.normalize(), d0, dir1: v.dir, d1: v.dist, tgt1: v.tgt, hop: 0, to: 'system' };
    c.enabled = false; c.enablePan = true; c.screenSpacePanning = true; c.minDistance = B.sun.r * 6; c.maxDistance = 400 * AU;
    if (matchMedia('(max-width: 860px)').matches) closeNotes?.(); else systemCard();
    bar(); onChange?.('system'); wake?.(ms + 1500);
  }
  function stepFly() {
    const f = st.fly; const c = st.ctl;
    const k = f.ms ? Math.min(1, (performance.now() - f.t0) / f.ms) : 1; const e = easeInOut(k);
    const tg = smooth(0.12, 0.88, k);
    const target = f.tgt0.clone().lerp(f.tgt1(), tg);
    const dir = f.dir0.clone().lerp(f.dir1, e).normalize();
    const dist = Math.exp(Math.log(f.d0) * (1 - e) + Math.log(f.d1) * e + f.hop * Math.sin(Math.PI * e));
    c.target.copy(target); cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target);
    if (k >= 1) {
      st.fly = null; st.follow = f.tgt1();
      if (f.to === 'earth') return leave();
      c.enabled = true;
    }
  }
  function leave() {
    // Hand the camera back to the globe exactly where it is.
    const c = st.ctl; st.focus = null; st.fly = null; if (c) c.enabled = false;
    mainCam.position.copy(cam.position); mainCam.lookAt(0, 0, 0); mainCam.updateMatrixWorld();
    globe.controls().target?.set?.(0, 0, 0); globe.controls().enabled = true; globe.enablePointerInteraction(true); globe.controls().update?.();
    document.body.classList.remove('in-space'); bar(); onChange?.(null); closeNotes?.(); wake?.(1500);
  }
  function follow() {
    // The body keeps moving (the Moon covers its own width in under an hour, faster with the time machine): carry
    // the camera along so it stays put relative to the body.
    if (!st.focus || st.fly || st.focus === 'earth') return;
    if (st.focus === 'system') { // the Sun drifts (seen from the Earth's frame): carry the view with it, keeping any pan
      const p = toWorld(B.sun.pos, new THREE.Vector3()); if (st.follow) { const d = p.clone().sub(st.follow); cam.position.add(d); st.ctl.target.add(d); }
      st.follow = p; st.ctl.rotateSpeed = 0.55; st.ctl.update(); return;
    }
    const p = toWorld(B[st.focus].pos, new THREE.Vector3());
    if (st.follow) { const d = p.clone().sub(st.follow); cam.position.add(d); }
    st.follow = p; st.ctl.target.copy(p);
    const alt = cam.position.distanceTo(p) - B[st.focus].r; st.ctl.rotateSpeed = 0.55 * Math.min(1, Math.max(0.002, alt / B[st.focus].r)); // slower turning near the ground
    st.ctl.update(); detail();
  }

  // ---------------------------------------------------------------- the render pass
  const composer = globe.postProcessingComposer(); const mainPass = composer.passes[0];
  const clear = new THREE.Color();
  const pass = {
    enabled: true, needsSwap: false, clear: false, renderToScreen: false,
    setSize() {}, dispose() {},
    render(r, _w, readBuffer) {
      r.setRenderTarget(this.renderToScreen ? null : readBuffer);
      const auto = r.autoClear; r.autoClear = false;
      const exploring = !!st.focus;
      if (exploring) { r.getClearColor(clear); const a = r.getClearAlpha(); r.setClearColor(0x000000, 1); r.clear(true, true, true); r.setClearColor(clear, a); } else r.clear(true, true, true);
      const drawSpace = A && (exploring || st.dark);
      if (A) { tick(); shadows(); }
      if (drawSpace) {
        if (st.fly) stepFly(); else follow();
        if (!exploring) { cam.position.copy(mainCam.position); cam.quaternion.copy(mainCam.quaternion); }
        cam.fov = mainCam.fov; cam.aspect = mainCam.aspect;
        const near = exploring ? Math.max(1e-3, Math.min(1e4, nearestSurface() * 0.3)) : 10;
        if (cam.near !== near) cam.near = near;
        cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        update();
        r.render(scene, cam);
        r.clearDepth();
        labels();
      } else hideLabels();
      if (!exploring) r.render(mainScene, mainCam);
      r.autoClear = auto;
    },
  };
  composer.passes[0] = pass; mainPass.dispose?.();
  function nearestSurface() {
    let m = Infinity; const c = cam.position;
    for (const id of ORDER) { const b = B[id]; const p = id === 'earth' ? tmp.set(0, 0, 0) : toWorld(b.pos, tmp); m = Math.min(m, c.distanceTo(p) - (id === 'earth' ? R : b.r * reach(b))); }
    return Math.max(m, 1e-3);
  }

  // ---------------------------------------------------------------- labels (a few DOM buttons, placed each frame)
  const host = document.getElementById('stage') ?? document.body;
  const layer = document.createElement('div'); layer.className = 'space-labels'; layer.setAttribute('role', 'group'); layer.setAttribute('aria-label', 'The Sun, the Moon and the planets'); host.appendChild(layer);
  const L = {};
  for (const id of ORDER) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label'; el.dataset.space = id;
    el.innerHTML = `<i style="--c:${BODY[id].dot}"></i><span>${esc(BODY[id].name)}</span>`; el.title = `Fly to ${BODY[id].name}`;
    el.hidden = true; layer.appendChild(el); L[id] = el;
  }
  // v2.20 humanity's farthest spacecraft, out beyond the planets. Approximate: each one's direction from the Sun
  // (right ascension and declination, J2000) and its distance on 1 January 2025, moving outwards at its cruise speed.
  // Good to about 1 AU, which is plenty at this scale; they are shown only in the solar system view.
  const PROBES = [
    { id: 'voyager1', name: 'Voyager 1', ra: 17.2, dec: 12.0, au: 166.4, auYr: 3.57, launched: 1977, note: 'Launched 1977; flew past Jupiter and Saturn, crossed into interstellar space in 2012. The farthest human-made object.', ref: 'jplvoyager' },
    { id: 'voyager2', name: 'Voyager 2', ra: 20.0, dec: -59.5, au: 139.5, auYr: 3.22, launched: 1977, note: 'Launched 1977; the only spacecraft to visit Uranus (1986) and Neptune (1989). In interstellar space since 2018.', ref: 'jplvoyager' },
    { id: 'newhorizons', name: 'New Horizons', ra: 19.75, dec: -20.5, au: 61.0, auYr: 2.89, launched: 2006, note: 'Launched 2006; flew past Pluto in 2015 and Arrokoth in the Kuiper belt in 2019.', ref: 'newhorizons' },
  ];
  const probeAU = (p, ms = now().getTime()) => p.au + p.auYr * (ms - Date.UTC(2025, 0, 1)) / 31557600000;
  const probeDir = (p) => { const a = p.ra * 15 * D2R; const d = p.dec * D2R; return new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)); };
  // v2.32 the famous comets: a label where each one is now (solar system view), its orbit and, near the Sun, its tail
  const tails = new THREE.Group(); eqj.add(tails); tails.matrixAutoUpdate = false;
  const TAIL_FAN = [0, -0.08, 0.08, -0.16, 0.16]; // sideways spread, as a share of the tail's length
  const CS = {}; const CL = {};
  for (const c of COMETS) {
    // the tail: a narrow fan of five streaks, bright at the head and fading out (additive, so black is invisible)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(TAIL_FAN.length * 6).fill(0), 3));
    const k = hexRgb(c.dot); g.setAttribute('color', new THREE.Float32BufferAttribute(TAIL_FAN.flatMap((f) => [...k.map((x) => x * (1 - Math.abs(f) * 2.5)), 0, 0, 0]), 3));
    const tail = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    tail.frustumCulled = false; tail.visible = false; tails.add(tail);
    CS[c.id] = { pos: new THREE.Vector3(), r: 0, tail };
    const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label probe comet'; el.dataset.spaceComet = c.id;
    el.innerHTML = `<i style="--c:${c.dot}"></i><span>${esc(c.name.replace(/^Comet /, ''))}</span>`; el.title = `${c.name}: where it is and when it comes back`;
    el.hidden = true; layer.appendChild(el); CL[c.id] = el;
  }
  // v2.34 asteroids: a label where each is now, in the solar system view
  const AS = {}; const AL = {};
  for (const a of ASTEROIDS) {
    AS[a.id] = { pos: new THREE.Vector3(), r: 0 };
    const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label probe asteroid'; el.dataset.spaceAsteroid = a.id;
    el.innerHTML = `<i style="--c:${a.dot}"></i><span>${esc(a.name)}</span>`; el.title = `${a.name}: where it is and when it next passes the Earth`;
    el.hidden = true; layer.appendChild(el); AL[a.id] = el;
  }
  // v2.37 visitors from other stars: a label where each is now, shown in the solar system view
  const VS = {}; const VL = {};
  for (const x of VISITORS) {
    VS[x.id] = { pos: new THREE.Vector3(), r: 0 };
    const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label probe visitor'; el.dataset.spaceVisitor = x.id;
    el.innerHTML = `<i style="--c:${x.dot}"></i><span>${esc(x.name)}</span>`; el.title = `${x.name}: a visitor from another star, where it is now`;
    el.hidden = true; layer.appendChild(el); VL[x.id] = el;
  }
  function visitorLabels(rect, host0) {
    const on = st.focus === 'system' && !st.fly; const far = st.ctl ? cam.position.distanceTo(st.ctl.target) : 0;
    for (const x of VISITORS) {
      const el = VL[x.id]; const vs = VS[x.id]; let vis = on && far > vs.r * AU * 0.4; // once the view takes in where it is
      if (vis) {
        const w = toWorld(tmp3.copy(B.sun.pos).add(vs.pos), tmp);
        ndc.copy(w).project(cam); vis = ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
        if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height - 7).toFixed(1)}px) translate(-5px, 0)`;
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
  }
  // v2.67 the asteroid tracker (neo.js): every rock passing the Earth in the next 60 days from NASA JPL's close-approach
  // list, its orbit from the Small-Body Database drawn faintly, and a label on the next few to pass.
  const NEO = { list: [], gen: null, err: null, at: 0, lines: null, shown: [], byId: {} };
  async function loadNeo() {
    if (NEO.at && Date.now() - NEO.at < 30 * 60_000) return NEO.list;
    try { const j = await getSnapshot('jplcad', 'neo.json', { ttl: 30 * 60_000 }); NEO.list = neoList(j, now().getTime()); NEO.gen = j.generatedAt; NEO.err = null; } catch (e) { NEO.err = String(e?.message ?? e); NEO.list = []; }
    NEO.at = Date.now(); NEO.byId = Object.fromEntries(NEO.list.map((n) => [n.id, n])); drawNeo(); return NEO.list;
  }
  function drawNeo() {
    if (NEO.lines) { helio.remove(NEO.lines); NEO.lines.geometry.dispose(); NEO.lines = null; }
    for (const n of NEO.shown) n.el2?.remove(); NEO.shown = [];
    const t = now().getTime(); const withOrbit = NEO.list.filter((n) => n.el && n.el.e < 0.99 && n.ms > t - 864e5).slice(0, 30);
    const p = []; const c = [];
    for (const n of withOrbit) { const k = hexRgb(passBand(n.ld).c).map((x) => x * 0.7); let prev = null; for (const v of cometOrbit(n.el, 160)) { const w = [v[0] * AU, v[1] * AU, v[2] * AU]; if (prev) { p.push(...prev, ...w); c.push(...k, ...k); } prev = w; } }
    if (p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); NEO.lines = new THREE.LineSegments(g, orbitMat); NEO.lines.frustumCulled = false; NEO.lines.userData.neo = true; helio.add(NEO.lines); }
    for (const n of withOrbit.slice(0, 6)) {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label probe asteroid neo'; el.dataset.spaceNeo = n.id;
      el.innerHTML = `<i style="--c:${passBand(n.ld).c}"></i><span>${esc(n.name)}</span>`; el.title = `${n.name}: passes the Earth ${new Date(n.ms).toUTCString().slice(5, 16)}`;
      el.hidden = true; layer.appendChild(el); NEO.shown.push({ ...n, pos: new THREE.Vector3(), el2: el });
    }
    if (st.ready) { compute(); wake?.(); }
  }
  function neoLabels(rect, host0) {
    const on = st.focus === 'system' && !st.fly; const far = st.ctl ? cam.position.distanceTo(st.ctl.target) : 0;
    for (const n of NEO.shown) {
      const el = n.el2; let vis = on && far < 6 * AU;
      if (vis) {
        const w = toWorld(tmp3.copy(B.sun.pos).add(n.pos), tmp);
        ndc.copy(w).project(cam); vis = ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
        if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height - 7).toFixed(1)}px) translate(-5px, 0)`;
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
  }
  async function fillNeoSlot() {
    const slot = () => document.querySelector('[data-neo-slot]');
    await loadNeo(); const el = slot(); if (!el) return;
    el.innerHTML = NEO.list.length ? `${neoTable(NEO.list, now().getTime())}<p class="small muted">${NEO.list.filter((n) => !n.past).length} passes within 0.05 AU (about 19 times as far as the Moon) in the next 60 days, from NASA JPL’s close-approach list${NEO.gen ? `, fetched ${esc(new Date(NEO.gen).toUTCString().slice(5, 22))} UTC` : ''}. Red: inside the Moon’s orbit; amber: within 5 times as far. The next ones are named in the view, on their orbits.</p>` : `<p class="small muted">${NEO.err ? 'NASA JPL’s close-approach list isn’t here yet; the live-data bot fetches it every 6 hours.' : 'No close approaches listed.'}</p>`;
  }
  function neoCardOpen(id) {
    const n = NEO.byId[id]; if (!n) return;
    openNotes('Space', `<h3 class="withglyph"><span class="space-glyph" style="--c:${passBand(n.ld).c}">◆</span><span>${esc(n.name)}</span></h3><p class="sub">Near-Earth asteroid · ${n.past ? 'passed' : 'passing'} the Earth</p>
      ${neoCard(n, now().getTime(), { gen: NEO.gen })}
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button></div>
      <details class="more"><summary>Where this comes from</summary><p class="small">The pass (time, distance, speed and its uncertainty) is NASA JPL’s own, worked out with the Earth’s and Moon’s pull. The orbit drawn in the view is a two-body (Kepler) orbit from the Small-Body Database’s elements, so close to the Earth it can be off by a few hundred thousand km; the table’s distance is the one to trust. Sizes without a measurement come from the brightness, for a dark to a bright surface.</p>${refsHtml(['jplsbdbapi', 'jplcad', 'jplsbdb', 'pravec2007'])}</details>`, `space:neo:${id}`);
  }
  function asteroidLabels(rect, host0) {
    const on = st.focus === 'system' && !st.fly; const far = st.ctl ? cam.position.distanceTo(st.ctl.target) : 0;
    for (const a of ASTEROIDS) {
      const el = AL[a.id]; const as = AS[a.id]; let vis = on && far < 12 * AU; // the inner solar system: hidden once zoomed far out
      if (vis) {
        const w = toWorld(tmp3.copy(B.sun.pos).add(as.pos), tmp);
        ndc.copy(w).project(cam); vis = ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
        if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height - 7).toFixed(1)}px) translate(-5px, 0)`;
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
  }
  function cometLabels(rect, host0) {
    const on = st.focus === 'system' && !st.fly; const far = st.ctl ? cam.position.distanceTo(st.ctl.target) : 0;
    for (const c of COMETS) {
      const el = CL[c.id]; const cs = CS[c.id]; let vis = on && (cs.r < 20 || far > cs.r * AU * 0.6); // the far ones once you zoom out to them
      if (vis) {
        const w = toWorld(tmp3.copy(B.sun.pos).add(cs.pos), tmp);
        ndc.copy(w).project(cam); vis = ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
        if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height - 7).toFixed(1)}px) translate(-5px, 0)`;
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
  }
  const PL = {};
  for (const p of PROBES) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'space-label probe'; el.dataset.spaceProbe = p.id;
    el.innerHTML = `<i style="--c:#7fe3c4"></i><span>${esc(p.name)}</span>`; el.title = `${p.name}: about ${Math.round(probeAU(p))} AU from the Sun`;
    el.hidden = true; layer.appendChild(el); PL[p.id] = el;
  }
  function probeLabels(rect, host0) {
    const on = st.focus === 'system' && !st.fly;
    for (const p of PROBES) {
      const el = PL[p.id]; let vis = on;
      if (vis) {
        const w = toWorld(tmp3.copy(B.sun.pos).addScaledVector(probeDir(p), probeAU(p) * AU), tmp);
        ndc.copy(w).project(cam); vis = ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
        if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height - 7).toFixed(1)}px) translate(-5px, 0)`;
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
  }
  // v2.71 Pop-ups in space, as on the Earth: point at (or tab to) a name and a small card says what it is, how far
  // it is right now and what a click does. One element, filled on demand; the names' title texts moved into it.
  const tipEl = document.createElement('div'); tipEl.className = 'tip space-tip'; tipEl.setAttribute('role', 'tooltip'); tipEl.id = 'space-tip'; tipEl.hidden = true; host.appendChild(tipEl);
  function tipHtml(el) {
    if (el.dataset.site) { // v2.75 a landing site: who landed, when, and what it was
      const [body, i] = el.dataset.site.split(':'); const x = LANDINGS[body]?.[Number(i)]; if (!x) return '';
      const when = new Date(`${x.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
      return `<b>${esc(x.name)}</b><span class="st-kind">Landed on ${body === 'moon' ? 'the Moon' : esc(BODY[body]?.name ?? body)} · ${esc(x.who)} · ${when}</span><span>${esc(x.what)}</span><span class="st-do">Click for its story</span>`;
    }
    const id = el.dataset.space; const name = el.querySelector('span')?.textContent ?? '';
    if (id && BODY[id]) {
      const b = BODY[id]; const rows = [];
      if (id !== 'earth' && B[id]?.pos && st.ready) { const km = B[id].pos.length() / KM; rows.push(`${fmtKm(km)} from the Earth now`, `its light takes ${fmtLight(km / 299792.458)}`); }
      return `<b>${esc(b.name)}</b><span class="st-kind">${esc(b.kind ?? (id === 'sun' ? 'Star' : 'Planet'))}</span>${rows.length ? `<span>${rows.map(esc).join(' · ')}</span>` : ''}<span class="st-do">Click to fly there</span>`;
    }
    const kind = el.classList.contains('neo') ? 'Asteroid passing the Earth' : el.classList.contains('comet') ? 'Comet' : el.classList.contains('asteroid') ? 'Asteroid' : el.classList.contains('visitor') ? 'Interstellar object' : 'Spacecraft';
    const said = (el.dataset.tip ?? '').replace(/^[^:]+:\s*/, '');
    return `<b>${esc(name)}</b><span class="st-kind">${kind}</span>${said ? `<span>${esc(said.charAt(0).toUpperCase() + said.slice(1))}</span>` : ''}<span class="st-do">Click for its card</span>`;
  }
  function showTip(el) {
    if (el.title) { el.dataset.tip = el.title; el.removeAttribute('title'); }
    tipEl.innerHTML = tipHtml(el); tipEl.hidden = false; el.setAttribute('aria-describedby', 'space-tip');
    const r = el.getBoundingClientRect(); const h = host.getBoundingClientRect(); const w = tipEl.offsetWidth; const th = tipEl.offsetHeight;
    const x = Math.max(6, Math.min(h.width - w - 6, r.left - h.left + r.width / 2 - w / 2)); const above = r.top - h.top - th - 8;
    tipEl.style.transform = `translate(${x.toFixed(0)}px, ${(above > 50 ? above : r.bottom - h.top + 8).toFixed(0)}px)`;
  }
  const hideTip = () => { if (!tipEl.hidden) { tipEl.hidden = true; host.querySelector('[aria-describedby="space-tip"]')?.removeAttribute('aria-describedby'); } };
  layer.addEventListener('pointerover', (e) => { const el = e.target.closest?.('.space-label'); if (el) showTip(el); });
  layer.addEventListener('pointerout', (e) => { if (e.target.closest?.('.space-label') && !e.relatedTarget?.closest?.('.space-label')) hideTip(); });
  layer.addEventListener('focusin', (e) => { const el = e.target.closest?.('.space-label'); if (el) showTip(el); });
  layer.addEventListener('focusout', hideTip); layer.addEventListener('click', hideTip);
  const siteTips = (root) => { // v2.75 the same pop-ups on the landing-site pins
    root.addEventListener('pointerover', (e) => { const el = e.target.closest?.('.space-site'); if (el) showTip(el); });
    root.addEventListener('pointerout', (e) => { if (e.target.closest?.('.space-site') && !e.relatedTarget?.closest?.('.space-site')) hideTip(); });
    root.addEventListener('focusin', (e) => { const el = e.target.closest?.('.space-site'); if (el) showTip(el); });
    root.addEventListener('focusout', hideTip); root.addEventListener('click', hideTip);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
  // v2.71 Names no longer pile on top of each other: where two would overlap, the more important one stays (the Sun
  // and the planets first, then spacecraft, comets, visitors, asteroids) and the other steps aside until you zoom in
  // or turn the view. A name being pointed at or holding the keyboard focus always stays.
  const RANK = ['earth', 'sun', 'jupiter', 'saturn', 'mars', 'venus', 'mercury', 'uranus', 'neptune', 'pluto', 'moon'];
  const rankOf = (el) => { const id = el.dataset.space; if (id) { const i = RANK.indexOf(id); return i >= 0 ? i : 20; } return el.classList.contains('neo') ? 70 : el.classList.contains('asteroid') ? 60 : el.classList.contains('visitor') ? 50 : el.classList.contains('comet') ? 40 : 30; };
  let tidyN = 0;
  function tidyLabels() {
    if (tidyN++ % 3) return; // every third frame is plenty
    const els = [...layer.querySelectorAll('.space-label:not([hidden])')].map((el) => ({ el, r: el.getBoundingClientRect(), k: rankOf(el) })).sort((a, b) => a.k - b.k);
    const kept = [];
    for (const o of els) {
      const hold = o.el.matches(':hover, :focus-visible');
      const hit = !hold && kept.some((q) => o.r.left < q.right + 2 && o.r.right > q.left - 2 && o.r.top < q.bottom + 1 && o.r.bottom > q.top - 1);
      if (o.el.classList.contains('crowded') !== hit) o.el.classList.toggle('crowded', hit);
      if (!hit) kept.push(o.r);
    }
    if (!skyLayer.hidden) for (const s of skyEls) { if (s.el.hidden) continue; const r = s.el.getBoundingClientRect(); const hit = kept.some((q) => r.left < q.right + 4 && r.right > q.left - 4 && r.top < q.bottom + 2 && r.bottom > q.top - 2); if (s.el.classList.contains('crowded') !== hit) s.el.classList.toggle('crowded', hit); }
  }
  const ndc = new THREE.Vector3();
  function labels() {
    const exploring = !!st.focus; const show = exploring || (st.bodies && st.dark);
    if (!show) return hideLabels();
    const rect = renderer.domElement.getBoundingClientRect(); const host0 = host.getBoundingClientRect();
    const earthR = R; const cpos = cam.position;
    for (const id of ORDER) {
      const el = L[id]; const b = B[id];
      let vis = show && !st.fly && id !== st.focus && !(id === 'earth' && !exploring);
      if (vis && hostOf(id)) vis = !B[id].hidden && exploring && (st.focus === hostOf(id) || hostOf(st.focus) === hostOf(id)) && B[hostOf(id)].px > 12;
      if (vis && id === 'moon' && st.focus === 'system') vis = false; // out here it sits on the Earth's label
      if (vis && SMALL.includes(id)) vis = !b.hidden && (st.focus !== 'system' || cam.position.distanceTo(st.ctl.target) < 12 * AU); // v2.22 named once you zoom in on the inner solar system
      if (vis) {
        const p = id === 'earth' ? tmp.set(0, 0, 0) : toWorld(b.pos, tmp);
        ndc.copy(p).project(cam);
        if (ndc.z > 1 || Math.abs(ndc.x) > 1.05 || Math.abs(ndc.y) > 1.05) vis = false;
        // Hidden behind the Earth (globe view) or behind the body being explored.
        const occ = (cx, r) => { const d = tmp2.copy(p).sub(cpos); const len = d.length(); d.divideScalar(len); const oc = cx.clone().sub(cpos); const tca = oc.dot(d); if (tca < 0 || tca > len) return false; return oc.lengthSq() - tca * tca < r * r; };
        if (vis && !exploring && id !== 'earth' && occ(new THREE.Vector3(), earthR * 1.02)) vis = false;
        if (vis && exploring && B[st.focus] && st.focus !== 'earth' && occ(toWorld(B[st.focus].pos, new THREE.Vector3()), B[st.focus].r)) vis = false;
        if (vis) {
          const x = rect.left - host0.left + (ndc.x + 1) / 2 * rect.width; const y = rect.top - host0.top + (1 - ndc.y) / 2 * rect.height;
          const off = Math.min(60, b.px) + (st.focus === 'system' ? 9 : 6);
          el.style.transform = `translate(${x.toFixed(1)}px, ${(y + off).toFixed(1)}px) translate(-50%, 0)`;
        }
      }
      if (el.hidden === vis) el.hidden = !vis;
    }
    probeLabels(rect, host0); cometLabels(rect, host0); asteroidLabels(rect, host0); neoLabels(rect, host0); visitorLabels(rect, host0); skyLabels(rect, host0);
    sites(); tidyLabels();
  }
  // v2.47 names of the brightest stars and of the constellations, fixed on the sky (not buttons: they only name)
  const skyLayer = document.createElement('div'); skyLayer.className = 'sky-labels'; skyLayer.setAttribute('aria-hidden', 'true'); skyLayer.hidden = true; host.appendChild(skyLayer);
  let skyEls = [];
  function buildSkyLabels() {
    if (!starInfo.ready || !conInfo.ready || skyEls.length) return;
    const mk = (cls, text, dir) => { const el = document.createElement('span'); el.className = cls; el.textContent = text; el.hidden = true; skyLayer.appendChild(el); return { el, dir }; };
    const keep = []; for (const n of starInfo.names.filter((x) => x.mag < 1.6)) { const d = dirOf(n.ra, n.dec); if (!keep.some((k) => k.d.dot(d) > Math.cos(1.5 * D2R))) keep.push({ ...n, d }); } // one name where two stars look like one (Rigil Kentaurus and Toliman)
    skyEls = [...keep.map((n) => mk('sky-star', n.name, dirOf(n.ra, n.dec))), ...conInfo.list.map((c) => mk('sky-con', c.name, c.dir))];
  }
  const skyW = new THREE.Vector3();
  function skyLabels(rect, host0) {
    const on = !!st.focus && st.starNames && skyEls.length && !st.fly; skyLayer.hidden = !on; if (!on) return;
    for (const s of skyEls) {
      skyW.copy(s.dir).transformDirection(eqj.matrixWorld).multiplyScalar(cam.far * 0.4).add(cam.position); ndc.copy(skyW).project(cam);
      let vis = ndc.z < 1 && Math.abs(ndc.x) < 0.98 && Math.abs(ndc.y) < 0.98;
      if (vis && st.focus && B[st.focus] && st.focus !== 'system') { // not on top of the body being explored
        const c = toWorld(B[st.focus].pos, tmp3).project(cam); const rx = B[st.focus].px / rect.width * 2.2; if (Math.hypot(ndc.x - c.x, (ndc.y - c.y) * rect.height / rect.width) < rx) vis = false;
      }
      if (vis) { const x = rect.left - host0.left + (ndc.x + 1) / 2 * rect.width; const y = rect.top - host0.top + (1 - ndc.y) / 2 * rect.height; s.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
      if (s.el.hidden === vis) s.el.hidden = !vis;
    }
  }
  function hideLabels() { skyLayer.hidden = true; for (const id of ORDER) if (!L[id].hidden) L[id].hidden = true; for (const el of [...Object.values(PL), ...Object.values(CL)]) el.hidden = true; siteLayer.hidden = true; }

  // ---------------------------------------------------------------- landing sites: pins on the Moon and Mars
  // Each pin sits on the body's own surface (its latitude and longitude turned by the body's spin), so it rides
  // round with it and hides when it turns away. Names show once the body fills the view; a click tells its story.
  const siteLayer = document.createElement('div'); siteLayer.className = 'space-sites'; siteLayer.hidden = true; siteLayer.setAttribute('aria-label', 'Landing sites'); host.appendChild(siteLayer); siteTips(siteLayer);
  let siteFor = null; let siteEls = [];
  const siteW = new THREE.Vector3(); const siteN = new THREE.Vector3(); const siteC = new THREE.Vector3(); const siteV = new THREE.Vector3();
  function sitePoint(id, s, out) {
    const b = B[id]; const la = s.lat * D2R; const lo = s.lng * D2R; const f = b.def.flat ?? 1;
    out.set(Math.cos(la) * Math.cos(lo), Math.sin(la) * f, -Math.cos(la) * Math.sin(lo)).multiplyScalar(b.r).applyMatrix4(b.basis).add(b.pos);
    return toWorld(out, out);
  }
  function sites() {
    const id = st.focus; const list = st.sites && !st.fly && LANDINGS[id];
    if (!list || B[id].px < 60) { if (!siteLayer.hidden) siteLayer.hidden = true; return; }
    if (siteFor !== id) {
      siteFor = id;
      siteLayer.innerHTML = list.map((x, i) => `<button type="button" class="space-site" data-site="${id}:${i}" title="${esc(x.name)}, ${x.date.slice(0, 4)}"><i></i><span>${esc(x.name)}</span></button>`).join('');
      siteEls = [...siteLayer.children];
    }
    siteLayer.hidden = false; siteLayer.classList.toggle('named', B[id].px > 330);
    const rect = renderer.domElement.getBoundingClientRect(); const host0 = host.getBoundingClientRect();
    toWorld(B[id].pos, siteC);
    list.forEach((x, i) => {
      const el = siteEls[i]; const p = sitePoint(id, x, siteW);
      siteN.copy(p).sub(siteC).normalize(); siteV.copy(cam.position).sub(p).normalize();
      ndc.copy(p).project(cam);
      const vis = siteN.dot(siteV) > 0.1 && ndc.z < 1 && Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1;
      if (vis) el.style.transform = `translate(${(rect.left - host0.left + (ndc.x + 1) / 2 * rect.width).toFixed(1)}px, ${(rect.top - host0.top + (1 - ndc.y) / 2 * rect.height).toFixed(1)}px)`;
      if (el.hidden === vis) el.hidden = !vis;
    });
  }
  /** Turn the body so a landing site faces you, a little closer in. */
  function lookAtSite(id, x) {
    const c = st.ctl; const b = B[id]; if (!c || st.focus !== id) return;
    const n = sitePoint(id, x, new THREE.Vector3()).sub(toWorld(b.pos, new THREE.Vector3())).normalize();
    const rel = cam.position.clone().sub(c.target); const d0 = rel.length();
    st.fly = { t0: performance.now(), ms: reduceMotion ? 0 : 1400, tgt0: c.target.clone(), dir0: rel.normalize(), d0, dir1: n, d1: Math.min(d0, b.r * 2.2), tgt1: () => toWorld(b.pos, new THREE.Vector3()), hop: 0, to: id };
    c.enabled = false; wake?.(1800);
  }
  const fmtLatLng = (la, lo) => `${Math.abs(la).toFixed(2)}° ${la >= 0 ? 'N' : 'S'}, ${Math.abs(lo).toFixed(2)}° ${lo >= 0 ? 'E' : 'W'}`;
  const fmtDay = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  function siteCard(id, i) {
    const x = LANDINGS[id][i]; const apollo = id === 'moon' && x.name.startsWith('Apollo');
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:#ffd27a">⚑</span><span>${esc(x.name)}</span></h3><p class="sub">Landed on ${esc(BODY[id].name === 'Moon' ? 'the Moon' : BODY[id].name)} · ${esc(fmtDay(`${x.date}T12:00:00Z`))}</p>
      ${factsHtml([['Who', x.who], ...(x.crew ? [['Crew', x.crew]] : []), ['Where', fmtLatLng(x.lat, x.lng)]])}
      <p>${esc(x.what)}</p>
      ${hwSection(hwFor(x.name))}
      <div class="quick"><button class="btn ghost" data-space-card="1">About ${esc(BODY[id].name === 'Moon' ? 'the Moon' : BODY[id].name)}</button><button class="btn ghost" data-space="earth">Back to Earth</button></div>
      <details class="more"><summary>Where the position comes from</summary>
        <p class="small">Planetocentric latitude and longitude (east positive), placed on the map with the International Astronomical Union’s rotation elements. The map itself is about 2 km a pixel on the Moon, so the pin marks the place, not the spacecraft.</p>
        ${refsHtml([...(apollo ? ['apollosites'] : ['nssdcmaster']), 'iaurotation'])}
      </details>`, `space:site:${id}:${i}`);
  }

  // ---------------------------------------------------------------- eclipses
  // The next four eclipses of the Sun and of the Moon (faint penumbral ones left out), plus the most recent total
  // one of each, to watch again. Astronomy Engine finds them; "Watch" hands the moment to the atlas (watchEclipse),
  // which runs the time machine through it while the shaders above draw the shadows.
  let eclCache = null;
  const SOLAR = { total: 'Total eclipse of the Sun', annular: 'Ring of fire (annular) eclipse', partial: 'Partial eclipse of the Sun', hybrid: 'Hybrid eclipse of the Sun' };
  const LUNAR = { total: 'Total eclipse of the Moon', partial: 'Partial eclipse of the Moon', penumbral: 'Faint (penumbral) eclipse of the Moon' };
  function subMoon(time) {
    const eq = A.Equator(A.Body.Moon, time, new A.Observer(0, 0, 0), true, true);
    const lng = ((((eq.ra - A.SiderealTime(time)) * 15) % 360) + 540) % 360 - 180; return { lat: eq.dec, lng };
  }
  const solarRow = (x, past = false) => ({ body: 'sun', kind: x.kind, peak: x.peak.date.getTime(), past, ...(Number.isFinite(x.latitude) ? { lat: x.latitude, lng: x.longitude } : subMoon(x.peak)) });
  const lunarRow = (x, past = false) => ({ body: 'moon', kind: x.kind, peak: x.peak.date.getTime(), past, total: x.sd_total * 2, partial: x.sd_partial * 2, ...subMoon(x.peak) });
  function eclipseList() {
    const t0 = now(); const key = Math.floor(t0.getTime() / 3600_000);
    if (eclCache?.key === key) return eclCache.list;
    const T = A.MakeTime(t0); const list = [];
    let x = A.SearchGlobalSolarEclipse(T);
    for (let i = 0; i < 4; i++) { list.push(solarRow(x)); x = A.NextGlobalSolarEclipse(x.peak); }
    let y = A.SearchLunarEclipse(T);
    for (let i = 0, n = 0; i < 16 && n < 4; i++) { if (y.kind !== 'penumbral') { list.push(lunarRow(y)); n++; } y = A.NextLunarEclipse(y.peak); }
    const back = A.MakeTime(new Date(t0.getTime() - 4 * 365.25 * 86400_000)); let ls = null; let ll = null;
    for (let s1 = A.SearchGlobalSolarEclipse(back); s1.peak.date < t0; s1 = A.NextGlobalSolarEclipse(s1.peak)) if (s1.kind === 'total') ls = s1;
    for (let l1 = A.SearchLunarEclipse(back); l1.peak.date < t0; l1 = A.NextLunarEclipse(l1.peak)) if (l1.kind === 'total') ll = l1;
    if (ll) list.push(lunarRow(ll, true)); if (ls) list.push(solarRow(ls, true));
    list.sort((a, b) => a.peak - b.peak);
    eclCache = { key, list }; return list;
  }
  const where = (e) => {
    const p = placeName?.(e.lat, e.lng) || fmtLatLng(e.lat, e.lng);
    if (e.body === 'moon') return `Seen from the night side of the Earth, best from ${p}${e.kind === 'total' ? ` · red for ${Math.round(e.total)} minutes` : ` · ${Math.round(e.partial)} minutes`}`;
    return e.kind === 'partial' ? `A bite out of the Sun, seen from the polar regions near ${p}` : `Best seen from ${p}`;
  };
  const fmtWhen = (ms) => { const d = new Date(ms); return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}, ${d.toISOString().slice(11, 16)} UTC`; };
  async function eclipseCard() {
    await loadEngine(); if (!st.ready) compute();
    const list = eclipseList(); st.eclipses = list;
    openNotes('Eclipses', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:#ffd27a">◐</span><span>Eclipses</span></h3><p class="sub">Worked out in your browser · press Watch to see the shadow move</p>
      <ul class="ecl-list">${list.map((e, i) => `<li class="${e.past ? 'past' : ''}"><i class="ecl-dot ${e.body}" aria-hidden="true"></i><div><b>${esc(e.body === 'sun' ? SOLAR[e.kind] ?? e.kind : LUNAR[e.kind] ?? e.kind)}</b><span>${e.past ? 'Last one · ' : ''}${esc(fmtWhen(e.peak))}</span><small>${esc(where(e))}</small></div><button class="btn ghost" data-eclipse="${i}">Watch</button></li>`).join('')}</ul>
      <details class="more"><summary>How it is worked out</summary>
        <p class="small">Astronomy Engine searches the Moon’s orbit for the moments it lines up with the Sun and the Earth. Watch runs the atlas’s time machine at 10 minutes a second from two hours before the middle of the eclipse and stops two hours after it; press Live to come back. The shadows are drawn from the same positions: on the Earth, how much of the Sun the Moon hides from each spot; on the Moon, how much of the Sun the Earth hides, with the red light the Earth’s air bends into its shadow. The times agree with NASA’s eclipse predictions (Espenak) to within a minute or so.</p>
        ${refsHtml(['astronomyengine', 'espenak'])}
      </details>`, 'eclipses');
  }
  function nextEclipse(body) { if (!A) return null; const e = eclipseList().find((x) => !x.past && x.body === body); return e ? `${(body === 'sun' ? { total: 'Total', annular: 'Ring of fire', partial: 'Partial', hybrid: 'Hybrid' } : { total: 'Total', partial: 'Partial' })[e.kind] ?? e.kind}, ${fmtWhen(e.peak).split(',')[0]}` : null; }

  // Clicks on bodies while exploring (a click, not the end of a drag).
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!st.focus || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), cam);
    const hits = ray.intersectObjects([...ORDER.map((id) => B[id].mesh).filter((m) => m?.visible), earthMesh].filter(Boolean), false);
    let id = hits[0]?.object.userData.body;
    if (!id) { // v2.20 a click near a body's dot flies there too (out in the solar system the bodies are dots)
      let best = 18; for (const k of ORDER) { const p = k === 'earth' ? tmp.set(0, 0, 0) : toWorld(B[k].pos, tmp); ndc.copy(p).project(cam); if (ndc.z > 1) continue;
        const dx = (ndc.x + 1) / 2 * rect.width - (e.clientX - rect.left); const dy = (1 - ndc.y) / 2 * rect.height - (e.clientY - rect.top); const dd = Math.hypot(dx, dy);
        if (dd < best && !(st.focus === 'system' && (k === 'moon' || hostOf(k)))) { best = dd; id = k; } }
    }
    if (id && id !== st.focus) explore(id);
  });

  // ---------------------------------------------------------------- the space bar and the card
  const barEl = document.createElement('div'); barEl.className = 'space-bar'; barEl.hidden = true; barEl.setAttribute('role', 'toolbar'); barEl.setAttribute('aria-label', 'Fly to a body in the solar system');
  host.appendChild(barEl);
  function bar() {
    barEl.hidden = !st.focus;
    if (!st.focus) return;
    const nm = st.focus === 'system' ? 'the solar system' : BODY[st.focus].name;
    barEl.innerHTML = `<button class="sb-home" data-space="earth" title="Back to the globe">${ui('back')}Earth</button><div class="sb-list"><button data-space="system" aria-pressed="${st.focus === 'system'}" title="The whole solar system"><i style="--c:#ffd27a;box-shadow:0 0 0 2px rgba(255,210,122,.35)"></i>Solar system</button>${BAR.filter((id) => id !== 'earth').map((id) => `<button data-space="${id}" aria-pressed="${st.focus === id || hostOf(st.focus) === id}" title="${esc(BODY[id].name)}"><i style="--c:${BODY[id].dot}"></i>${esc(BODY[id].name)}</button>`).join('')}</div><button class="sb-orbits" aria-pressed="${st.orbits}" title="Show the orbits">Orbits</button><button class="sb-stars" aria-pressed="${st.starNames}" title="Name the brightest stars and draw the constellations">Stars</button>${LANDINGS[st.focus] ? `<button class="sb-sites" aria-pressed="${st.sites}" title="Show where spacecraft landed">Landings</button>` : ''}<button class="sb-info" data-space-card="1" title="About ${esc(nm)}" aria-label="About ${esc(nm)}">ⓘ</button>`;
  }
  barEl.addEventListener('click', (e) => {
    if (e.target.closest('.sb-orbits')) { st.orbits = !st.orbits; if (st.orbits && !orbitsBuilt && st.t) buildOrbits(st.t); bar(); wake?.(); }
    if (e.target.closest('.sb-sites')) { st.sites = !st.sites; bar(); wake?.(); }
    if (e.target.closest('.sb-stars')) { st.starNames = !st.starNames; conLines.visible = !!st.focus && st.starNames && conInfo.ready; if (!st.starNames) skyLayer.hidden = true; bar(); wake?.(); }
  });
  function live(id) {
    const b = B[id]; const t = st.t ?? A.MakeTime(now());
    const km = b.pos.length() / KM; const rows = [];
    if (id !== 'earth') rows.push(['From Earth now', fmtKm(km)], ['Light takes', fmtLight(km / 299792.458)]);
    if (id === 'sun' || id === 'moon') { const n = nextEclipse(id); if (n) rows.push(['Next eclipse', n]); }
    if (id !== 'sun' && id !== 'earth') {
      try {
        const il = A.Illumination(name(hostOf(id) ?? id), t);
        if (!hostOf(id)) rows.push(['Brightness in our sky', `magnitude ${il.mag.toFixed(1)}`]);
        if (id === 'moon' || id === 'venus' || id === 'mercury') rows.push(['Lit side facing us', `${Math.round(il.phase_fraction * 100)} %`]);
      } catch { /* not every body has a magnitude model */ }
      try { const eq = A.Equator(name(hostOf(id) ?? id), t, new A.Observer(0, 0, 0), false, true); rows.push(['In front of the stars of', A.Constellation(eq.ra, eq.dec).name]); } catch { /* ignore */ }
    }
    return rows;
  }
  /** v2.31 the place on Earth the sky is seen from: where the globe was looking when you flew out. */
  function skyObs() { if (!st.obs) { try { const pv = globe.pointOfView(); st.obs = { lat: pv.lat, lng: pv.lng, place: placeName?.(pv.lat, pv.lng) }; } catch { st.obs = null; } } return st.obs; }
  /** v2.30 the extra sections of a body's page: standing there, in our sky, getting there, its air, size, missions. */
  function sections(id) {
    if (!st.obs) { try { const pv = globe.pointOfView(); st.obs = { lat: pv.lat, lng: pv.lng, place: placeName?.(pv.lat, pv.lng) }; } catch { st.obs = null; } }
    let extra = ''; if (id === 'moon') { try { extra = moonMonth(A, now()); } catch { extra = ''; } } // v2.31 the Moon's phases ahead
    try { return extra + spaceSections(id, { A, date: now(), obs: st.obs, def: BODY[id], hostName: BODY[hostOf(id)]?.name }) + hwListSection(id); } catch (e) { console.warn('space page', e); return ''; }
  }
  function card(id) {
    const d = BODY[id];
    const credit = { sss: 'Map: Solar System Scope, from NASA imagery (Creative Commons Attribution 4.0)', nasa3d: `Map: NASA 3D Resources, from ${GALILEAN.includes(id) ? 'Voyager and Galileo' : SATURNIAN.includes(id) ? 'Cassini' : URANIAN.includes(id) || id === 'triton' ? 'Voyager 2' : 'spacecraft'} images (public domain)`, bluemarble: 'Map: NASA Blue Marble and Black Marble (public domain)',
      nasa3dnh: 'Map: NASA 3D Resources, from New Horizons images (public domain)', stellarium: 'Map: Stellarium (GNU General Public License 2.0 or later)',
      usgsdawn: 'Map: USGS Astrogeology from NASA Dawn images (public domain), as prepared for Stellarium', nasaosirisrex: 'Map: NASA/Goddard/University of Arizona OSIRIS-REx global mosaic (public domain), as prepared for Stellarium' }[d.credit];
    const shapeNote = d.shape ? ` Shape: ${id === 'bennu' ? 'NASA’s OSIRIS-REx shape model (NASA 3D Resources)' : 'Stellarium’s shape model'}, turned into a radius for every direction (2.8° steps).` : '';
    const venus = id === 'venus' ? `<button class="btn ghost" data-space-venus="1" aria-pressed="${st.venusSurface}">${st.venusSurface ? 'Show the clouds' : 'See the surface (radar)'}</button>` : '';
    // v2.21 a planet's card lists its big moons, a moon's card offers its planet and its sisters
    const fam = MOONS_OF[id] ?? MOONS_OF[hostOf(id)] ?? null;
    const moons = fam ? `<p class="small muted">${MOONS_OF[id] ? ({ mars: 'Moons', pluto: 'Biggest moon' }[id] ?? 'Big moons') : fam.length > 1 ? `Other moons of ${esc(BODY[hostOf(id)].name)}` : 'Goes round'}:</p><div class="chips moon-chips">${(MOONS_OF[id] ? fam : [hostOf(id), ...fam.filter((m) => m !== id)]).map((m) => `<button class="chip" data-space="${m}"><i style="--c:${BODY[m].dot}"></i>${esc(BODY[m].name)}</button>`).join('')}</div>` : '';
    const sharp = st.hires[id] === 'ok' ? '<p class="muted small">Showing NASA’s full global mosaic from the Solar System Treks tile service.</p>' : '';
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:${d.dot}">${esc(d.glyph)}</span><span>${esc(d.name)}</span></h3><p class="sub">${esc(d.kind)} · drag to turn, scroll to fly closer</p>
      ${factsHtml([...live(id), ...d.facts])}
      <p class="fold" tabindex="0" role="button" aria-expanded="false" title="Show the full text">${esc(d.about)}</p>
      ${moons}
      ${sections(id)}
      <div class="quick">${venus}${id === 'sun' || id === 'moon' ? '<button class="btn ghost" data-eclipses="1">Eclipses</button>' : ''}<button class="btn ghost" data-space="earth">Back to Earth</button></div>
      ${sharp}
      <details class="more"><summary>Where the picture comes from</summary>
        <p class="small">${esc(credit ?? '')}.${esc(shapeNote)} Position and spin: ${OUTER.includes(id) ? `${id === 'triton' ? 'a fixed orbit from JPL elements for 2008 (approximate)' : SATURNIAN.includes(id) ? 'the TASS 1.7 theory of Saturn’s moons (IMCCE)' : 'the GUST86 theory of Uranus’s moons (IMCCE)'}, around a planet placed by Astronomy Engine` : MARTIAN.includes(id) ? 'Lainey’s ephemerides of the Martian moons (Royal Observatory of Belgium and IMCCE), around Mars placed by Astronomy Engine' : id === 'charon' ? 'always over the same meridian of Pluto, from Pluto’s rotation (International Astronomical Union), 19,600 km out' : SMALL.includes(id) ? `a fixed Kepler orbit from Minor Planet Center elements${id === 'bennu' ? ' (approximate: the Earth’s pull changes Bennu’s orbit a little at each close pass)' : ''}, and the International Astronomical Union’s rotation elements` : 'Astronomy Engine'}, computed in your browser for the time on the atlas clock (the time machine moves everything).</p>
        ${refsHtml(['astronomyengine', ...(OUTER.includes(id) ? [id === 'triton' ? 'jplsatelem' : SATURNIAN.includes(id) ? 'tass17' : 'gust86', 'stellariumephem'] : []), ...(MARTIAN.includes(id) ? ['lainey', 'stellariummarssat'] : []), ...(SMALL.includes(id) ? ['mpcorb'] : []), 'iaurotation', 'nssdcfacts', ...({ nasa3d: ['nasa3d'], nasa3dnh: ['nasa3d'], bluemarble: ['bluemarble'], sss: ['solarsystemscope'], stellarium: ['stellariumdata'], usgsdawn: ['usgsdawn', 'stellariumdata'], nasaosirisrex: ['bennumosaic', 'stellariumdata'] }[d.credit] ?? []), ...(d.shape && d.credit !== 'stellarium' && id !== 'bennu' ? ['stellariumdata'] : []), ...(id === 'bennu' ? ['nasa3d'] : []), ...(d.trek ? ['nasatrek'] : []), 'curtis2020', 'nssdcmaster'])}
      </details>`, `space:${id}`);
  }
  /** v2.20 the solar system card: every planet, how far from the Sun it is now and how long its light takes. */
  function systemCard() {
    if (!st.ready) return;
    requestAnimationFrame(() => fillNeoSlot()); // v2.67
    const sun = B.sun.pos; const rows = BAR.filter((id) => id !== 'sun' && id !== 'moon').map((id) => { const au = B[id].pos.distanceTo(sun) / AU; return { id, au, min: (au * 149597870.7) / 299792.458 / 60 }; });
    const fmtMin = (m) => (m < 60 ? `${m.toFixed(1)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:#ffd27a">☉</span><span>The solar system</span></h3><p class="sub">Where everything is now · drag to turn, right-drag or two fingers to slide, scroll to zoom · click a planet to fly there</p>
      ${(() => { try { return skySections(A, skyObs(), now()); } catch (e) { console.warn('sky', e); return ''; } })()}
      <table class="sys-table"><thead><tr><th>Planet</th><th>From the Sun</th><th>Sunlight takes</th></tr></thead><tbody>${rows.map((r) => `<tr><td><button class="linkish" data-space="${r.id}"><i style="--c:${BODY[r.id].dot}"></i>${esc(BODY[r.id].name)}</button></td><td>${r.au.toFixed(2)} AU</td><td>${fmtMin(r.min)}</td></tr>`).join('')}</tbody></table>
      <p class="small muted">1 astronomical unit (AU) is the Earth's average distance from the Sun, 149.6 million km. Everything is drawn to scale, so out here the planets are dots: even Jupiter is less than a pixel wide.</p>
      <p><b>Asteroid belt</b> (2.1–3.3 AU, between Mars and Jupiter) and <b>Kuiper belt</b> (39–48 AU, beyond Neptune, Pluto's home): drawn where they are, with the gaps Jupiter's pull clears in the asteroid belt, each rock going round at its own speed. The rocks are illustrative, not individual known asteroids.</p>
      ${SW ? `<h4>Small worlds</h4><table class="sys-table"><thead><tr><th>World</th><th>From the Sun</th><th>From Earth</th></tr></thead><tbody>${SMALL.map((id) => `<tr><td><button class="linkish" data-space="${id}"><i style="--c:${BODY[id].dot}"></i>${esc(BODY[id].name)}</button></td><td>${(B[id].pos.distanceTo(sun) / AU).toFixed(2)} AU</td><td>${(B[id].pos.length() / AU).toFixed(2)} AU</td></tr>`).join('')}</tbody></table><p class="small muted">Ceres, the biggest world in the asteroid belt; Vesta, the second biggest asteroid; and Bennu, the near-Earth asteroid OSIRIS-REx brought a sample home from. Zoom in on the inner solar system to see their names.</p>` : ''}
      <h4>Famous comets</h4>
      <table class="sys-table"><thead><tr><th>Comet</th><th>From the Sun</th><th>Next closest pass</th></tr></thead><tbody>${cometRows(A, now()).map((x) => `<tr><td><button class="linkish" data-space-comet="${x.c.id}"><i style="--c:${x.c.dot}"></i>${esc(x.c.name.replace(/^Comet /, ''))}</button></td><td>${x.r.toFixed(1)} AU ${x.inbound ? '↘' : '↗'}</td><td>${esc(x.next)}</td></tr>`).join('')}</tbody></table>
      <p class="small muted">↘ falling in towards the Sun, ↗ climbing away. Their orbits are drawn in their own colours; a comet near the Sun shows its tail.</p>
      <h4>Asteroid tracker: passing the Earth in the next 60 days</h4>
      <div data-neo-slot><p class="small muted">Loading NASA JPL’s close approaches…</p></div>
      <h4>Worlds round other stars</h4>
      <p>Thousands of planets have been found round other stars. <button class="btn ghost" data-tool="exoplanets">Open the exoplanet hunter</button></p>
      <h4>Asteroids that pass the Earth, and the ones we visited</h4>
      <table class="sys-table"><thead><tr><th>Asteroid</th><th>From the Earth</th><th>Next close pass</th></tr></thead><tbody>${(() => { try { return asteroidRows(A, now()).map((x) => `<tr><td><button class="linkish" data-space-asteroid="${x.a.id}"><i style="--c:${x.a.dot}"></i>${esc(x.a.name)}</button></td><td>${x.delta.toFixed(2)} AU</td><td>${esc(x.next)}</td></tr>`).join(''); } catch (e) { console.warn('asteroids', e); return ''; } })()}</tbody></table>
      <p class="small muted">A close pass here is within 0.2 AU (30 million km, about 78 times as far as the Moon) in the next 15 years. Apophis comes within 32,000 km of the ground in April 2029.</p>
      <h4>The farthest spacecraft</h4>
      <table class="sys-table"><thead><tr><th>Spacecraft</th><th>From the Sun</th><th>Radio takes</th></tr></thead><tbody>${PROBES.map((p) => { const au = probeAU(p); return `<tr><td><button class="linkish" data-space-probe="${p.id}"><i style="--c:#7fe3c4"></i>${esc(p.name)}</button></td><td>about ${Math.round(au)} AU</td><td>${fmtMin((au * 149597870.7) / 299792.458 / 60)}</td></tr>`; }).join('')}</tbody></table>
      <p class="small muted">Zoom out (scroll) to find them, far beyond Pluto. Their places are worked out from published distances and speeds, good to about 1 AU.</p>
      <h4>Visitors from other stars</h4>
      <table class="sys-table"><thead><tr><th>Visitor</th><th>From the Sun</th><th>Leaving at</th></tr></thead><tbody>${(() => { try { return visitorRows(A, now()).map((x) => `<tr><td><button class="linkish" data-space-visitor="${x.v.id}"><i style="--c:${x.v.dot}"></i>${esc(x.v.name)}</button></td><td>${x.r.toFixed(1)} AU</td><td>${x.vInf.toFixed(0)} km/s</td></tr>`).join(''); } catch (e) { console.warn('visitors', e); return ''; } })()}</tbody></table>
      <p class="small muted">The only three objects known to have come in from interstellar space, in 2017, 2019 and 2025. Each passed the Sun once on an open path and is leaving for good; their paths are drawn in their own colours.</p>
      <h4>Spacecraft at work</h4>
      <table class="sys-table sc-table"><thead><tr><th>Spacecraft</th><th>Where</th><th>Radio takes</th></tr></thead><tbody>${(() => { try { return craftRows(craftCtx()).map((x) => `<tr><td><button class="linkish" data-space-craft="${x.c.id}"><i style="--c:${PLACES[x.c.place].dot}"></i>${esc(x.c.short)}</button></td><td>${esc(x.where)}</td><td>${esc(x.sig)}</td></tr>`).join(''); } catch (e) { console.warn('craft', e); return ''; } })()}</tbody></table>
      <p class="small muted">The observatories at L1 and L2 sit about 1.5 million km from the Earth, towards and away from the Sun; the Mars fleet is as far as Mars is. Statuses as of mid-2025.</p>
      <div class="quick"><button class="btn ghost" data-space="earth">Back to Earth</button></div>
      <details class="more"><summary>Where the positions come from</summary><p class="small">Astronomy Engine (VSOP87) computes every planet for the time on the atlas clock; press the time machine to set them moving. The belts use typical orbits (Kirkwood gaps at 2.50, 2.82 and 2.96 AU; the plutinos at 39.4 AU) after Minor Planet Center statistics.</p>${refsHtml(['astronomyengine', 'nssdcfacts', 'mpcorb', 'jplvoyager', 'newhorizons', 'jplsbdb'])}</details>`, 'space:system');
  }
  /** v2.20 one of the far spacecraft. */
  function probeCard(id) {
    const p = PROBES.find((q) => q.id === id); if (!p) return; const au = probeAU(p); const km = au * 149597870.7;
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:#7fe3c4">✦</span><span>${esc(p.name)}</span></h3><p class="sub">Spacecraft · launched ${p.launched}</p>
      ${factsHtml([['From the Sun', `about ${Math.round(au)} AU (${(km / 1e9).toFixed(1)} billion km)`], ['Moving away at', `${(p.auYr * 149597870.7 / 31557600).toFixed(1)} km/s`], ['A radio signal takes', `${(km / 299792.458 / 3600).toFixed(1)} hours`]])}
      <p>${esc(p.note)}</p>
      ${(() => { try { return probeSections(A, p, now()); } catch (e) { console.warn('probe', e); return ''; } })()}
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button></div>
      <details class="more"><summary>Where this comes from</summary><p class="small">Distance on 1 January 2025 and cruise speed from the mission's published status, carried forward to the atlas clock; direction in the sky as seen from the Sun. Good to about 1 AU.</p>${refsHtml([p.ref])}</details>`, `space:${p.id}`);
  }
  /** v2.37 a visitor from another star: the solar system view, then its page. */
  async function showVisitor(id) { if (!VISITOR[id]) return; if (st.focus !== 'system') await explore('system'); else await loadEngine(); visitorCard(id); }
  function visitorCard(id) {
    const v = VISITOR[id]; if (!v) return;
    let body = ''; try { body = visitorSections(A, v, now()); } catch (e) { console.warn('visitor', e); }
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:${v.dot}">✧</span><span>${esc(v.name)}</span></h3><p class="sub">Interstellar object · ${esc(v.code)} · the ${['first', 'second', 'third'][v.n - 1]} known</p>
      ${body}
      <p>${VISITORS.filter((x) => x.id !== id).map((x) => `<button class="btn ghost" data-space-visitor="${x.id}">${esc(x.name)}</button>`).join(' ')}</p>
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button></div>
      <details class="more"><summary>Where this comes from</summary><p class="small">An open (hyperbolic) two-body path from the object's elements in NASA JPL's Small-Body Database, carried to the time on the atlas clock; it leaves out the planets' pulls, which changed these paths very little. Checked against the published close passes: ʻOumuamua by the Earth on 14 October 2017, Borisov on 28 December 2019, and 3I/ATLAS by Mars on 3 October 2025 and the Earth on 19 December 2025.</p>${refsHtml(['jplsbdb', 'nasainterstellar'])}</details>`, `space:visitor-${id}`);
  }
  /** v2.36 a spacecraft at work: where it is now (L1, L2, Mars, round the Sun or on the way), what it does, who is with it. */
  function craftCtx() { const m = B?.mars?.pos; const au = m ? m.length() / AU : 0; return { ms: now().getTime(), marsAU: au > 0.3 ? au : null }; }
  async function showCraft(id) { if (!CRAFT_BY[id]) return; if (st.focus !== 'system') await explore('system'); else await loadEngine(); craftCard(id); }
  function craftCard(id) {
    const c = CRAFT_BY[id]; if (!c) return; const pl = PLACES[c.place];
    let body = ''; try { body = craftSections(c, craftCtx()); } catch (e) { console.warn('craft', e); }
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:${pl.dot}">✦</span><span>${esc(c.name)}</span></h3><p class="sub">Spacecraft · ${esc(pl.name)} · launched ${c.launched}</p>
      ${body}
      ${hwSection(hwFor(c.name))}
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button>${c.place === 'mars' ? '<button class="btn ghost" data-space="mars">Fly to Mars</button>' : ''}</div>
      <details class="more"><summary>Where this comes from</summary><p class="small">L1 and L2 are given at their mean distance from the Earth (the spacecraft circle them on orbits up to several hundred thousand km wide); the Mars fleet's distance is Mars's, from Astronomy Engine; Parker Solar Probe's distance from the Sun follows a fixed 88-day ellipse timed from its 24 December 2024 close pass. Mission facts from the agencies' own pages, as of mid-2025 and not re-checked here.</p>${refsHtml([c.ref, 'astronomyengine'])}</details>`, `space:craft-${id}`);
  }
  /** v2.34 an asteroid from anywhere: the solar system view, then its page. */
  async function showAsteroid(id) { if (!ASTEROID[id]) return; if (st.focus !== 'system') await explore('system'); else await loadEngine(); asteroidCard(id); }
  function asteroidCard(id) {
    const a = ASTEROID[id]; if (!a) return;
    let body = ''; try { body = asteroidSections(A, a, now()); } catch (e) { console.warn('asteroid', e); }
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:${a.dot}">◆</span><span>${esc(a.name)}</span></h3><p class="sub">Asteroid · ${esc(a.code)}</p>
      ${body}
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button></div>
      <details class="more"><summary>Where this comes from</summary><p class="small">A two-body (Kepler) orbit from the asteroid's osculating elements in NASA JPL's Small-Body Database, carried to the time on the atlas clock; within 2 % of JPL's distances in November 2026. Close passes are searched on that orbit day by day, leaving out the Earth's own pull, so a very close pass is given with JPL's figure. ${a.src ? esc(a.src) : ''} Sizes and missions from NASA, ESA and JAXA.</p>${refsHtml(['jplsbdb', 'jplcad', 'nasadart', 'jaxahayabusa2'])}</details>`, `space:asteroid-${id}`);
  }
  /** v2.32 a comet from anywhere: the solar system view (where its orbit and label are), then its page. */
  async function showComet(id) { if (!COMET[id]) return; if (st.focus !== 'system') await explore('system'); else await loadEngine(); cometCard(id); }
  /** v2.32 one of the famous comets. */
  function cometCard(id) {
    const c = COMET[id]; if (!c) return;
    let body = ''; try { body = cometSections(A, c, now(), SHOWERS); } catch (e) { console.warn('comet', e); }
    openNotes('Space', `
      <h3 class="withglyph"><span class="space-glyph" style="--c:${c.dot}">☄</span><span>${esc(c.name)}</span></h3><p class="sub">Comet · ${esc(c.code)}</p>
      ${body}
      <div class="quick"><button class="btn ghost" data-space="system">The solar system</button></div>
      <details class="more"><summary>Where this comes from</summary><p class="small">A two-body (Kepler) orbit from the comet's osculating elements in NASA JPL's Small-Body Database, carried to the time on the atlas clock. It leaves out the planets' pulls and the push of the comet's own jets, so the place drifts by a degree or so over a few years and a return date by up to months. Meteor shower dates from the International Meteor Organization.</p>${refsHtml(['jplsbdb', 'imocalendar', 'esarosetta'])}</details>`, `space:comet-${id}`);
  }
  document.addEventListener('click', (e) => {
    const pr = e.target.closest('[data-space-probe]'); if (pr) { probeCard(pr.dataset.spaceProbe); return; }
    const co = e.target.closest('[data-space-comet]'); if (co) { showComet(co.dataset.spaceComet); return; }
    const as = e.target.closest('[data-space-asteroid]'); if (as) { showAsteroid(as.dataset.spaceAsteroid); return; }
    const ne = e.target.closest('[data-space-neo]'); if (ne) { neoCardOpen(ne.dataset.spaceNeo); return; }
    const sc = e.target.closest('[data-space-craft]'); if (sc) { showCraft(sc.dataset.spaceCraft); return; }
    const vi = e.target.closest('[data-space-visitor]'); if (vi) { showVisitor(vi.dataset.spaceVisitor); return; }
    const v = e.target.closest('[data-space-venus]'); if (v) { st.venusSurface = !st.venusSurface; card('venus'); wake?.(); return; }
    if (e.target.closest('[data-space-card]') && st.focus && st.focus !== 'earth') { if (st.focus === 'system') systemCard(); else card(st.focus); return; }
    const site = e.target.closest('[data-site]');
    if (site) { const [id, i] = site.dataset.site.split(':'); const x = LANDINGS[id]?.[+i]; if (x) { siteCard(id, +i); lookAtSite(id, x); } return; }
    if (e.target.closest('[data-eclipses]')) { eclipseCard(); return; }
    const ec = e.target.closest('[data-eclipse]'); if (ec) { const x = st.eclipses?.[+ec.dataset.eclipse]; if (x) watchEclipse?.(x); return; }
    const b = e.target.closest('[data-space]'); if (b) explore(b.dataset.space); // labels, the space bar, cards and Explore
  });

  // ---------------------------------------------------------------- v2.20 deep zoom: NASA Treks tiles where you look
  // The Treks maps are equirectangular tile pyramids (level z: 2^(z+1) × 2^z tiles of 256 px, row 0 at the north
  // pole). Close to a body that has one, a patch of 6 × 6 tiles at the level that matches your height (one map pixel
  // to about one screen pixel, down to the map's own resolution, trekMax) is laid over the globe map around the point
  // under the middle of the screen, and rebuilt as you move. Tiles that do not arrive leave the coarser map showing.
  const tileCache = new Map(); // url -> Promise<Image>
  const getTile = (url) => {
    if (!tileCache.has(url)) { tileCache.set(url, new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = url; })); if (tileCache.size > 600) tileCache.delete(tileCache.keys().next().value); }
    return tileCache.get(url);
  };
  const patch = { id: null, key: '', mesh: null, cv: null, tex: null, at: 0, z: 0, tiles: 0, loaded: 0 };
  const N_T = 6;
  function dropPatch() { if (patch.mesh) { patch.mesh.geometry.dispose(); patch.mesh.removeFromParent(); patch.tex?.dispose(); } Object.assign(patch, { id: null, key: '', mesh: null, tex: null, tiles: 0, loaded: 0 }); }
  /** The point under the middle of the screen on a body: latitude and longitude (degrees, east positive) and height. */
  function underView(b) {
    const inv = new THREE.Matrix4().copy(b.mesh.matrixWorld).invert(); const p = cam.position.clone().applyMatrix4(inv); // unit-sphere space
    const f = b.def.flat ?? 1; const n = p.clone(); n.y /= f; n.normalize();
    return { lat: Math.asin(Math.max(-1, Math.min(1, n.y))) / D2R, lng: Math.atan2(-n.z, n.x) / D2R, alt: cam.position.distanceTo(toWorld(b.pos, tmp)) - b.r };
  }
  function detail() {
    const id = st.focus; const b = B[id]; const d = b?.def;
    if (!d?.trek || !d.trekMax || st.fly) { if (patch.id && patch.id !== id) dropPatch(); return; }
    const now = performance.now(); if (now - patch.at < 400) return; patch.at = now;
    const v = underView(b); const viewPx = renderer.domElement.height / renderer.getPixelRatio();
    const mPerPx = (v.alt * 2 * Math.tan((cam.fov * D2R) / 2)) / viewPx; // ground units per screen pixel at the centre
    const z = Math.min(d.trekMax, Math.max(4, Math.ceil(Math.log2((2 * Math.PI * b.r) / (256 * mPerPx)) - 1)));
    if (z <= 4 || v.alt > b.r * 0.9) { if (patch.id) dropPatch(); return; } // far away: the global map is enough
    const span = 180 / 2 ** z; const cols = 2 ** (z + 1); const rows = 2 ** z;
    const cx = Math.floor((v.lng + 180) / span); const cy = Math.max(0, Math.min(rows - N_T, Math.floor((90 - v.lat) / span) - (N_T / 2 - 1)));
    const x0 = cx - (N_T / 2 - 1); const key = `${id}/${z}/${x0}/${cy}`;
    if (key === patch.key) return;
    dropPatch(); patch.id = id; patch.key = key; patch.z = z;
    const cv = document.createElement('canvas'); cv.width = cv.height = N_T * 256; const g = cv.getContext('2d');
    // start from the coarser map, so missing tiles never leave holes
    const base = b.mesh.material.uniforms.map.value.image;
    if (base?.width > 1) { const sx = ((x0 * span) / 360) * base.width; const sy = ((cy * span) / 180) * base.height; const sw = ((N_T * span) / 360) * base.width; const sh = ((N_T * span) / 180) * base.height; try { g.drawImage(base, sx, sy, sw, sh, 0, 0, cv.width, cv.height); } catch { /* a map from another origin without CORS */ } }
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = aniso; tex.colorSpace = b.mesh.material.uniforms.map.value.colorSpace ?? tex.colorSpace;
    // the patch: a piece of the unit sphere, a hair above the body's own surface, sharing its lighting
    const phi0 = ((x0 * span) / 360) * Math.PI * 2; const th0 = ((cy * span) / 180) * Math.PI; const dPhi = ((N_T * span) / 360) * Math.PI * 2; const dTh = ((N_T * span) / 180) * Math.PI;
    const geo = new THREE.SphereGeometry(1 + Math.min(2e-4, 0.3 / b.def.r), 64, 64, phi0, dPhi, th0, dTh);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...b.mesh.material.uniforms, map: { value: tex }, map2: { value: tex }, texW: { value: N_T * 256 }, grainF: { value: cols * 256 } }, vertexShader: BODY_VS, fragmentShader: BODY_FS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.userData.body = id; mesh.renderOrder = 1; b.mesh.add(mesh);
    Object.assign(patch, { mesh, cv, tex, tiles: N_T * N_T, loaded: 0 });
    for (let j = 0; j < N_T; j++) for (let i = 0; i < N_T; i++) {
      const tx = (((x0 + i) % cols) + cols) % cols; const ty = cy + j; const k = key;
      getTile(`${d.trek}/${z}/${ty}/${tx}.jpg`).then((im) => { if (patch.key !== k) return; g.drawImage(im, i * 256, j * 256, 256, 256); patch.loaded++; tex.needsUpdate = true; wake?.(); }).catch(() => {});
    }
  }

  // ---------------------------------------------------------------- sharper maps from NASA Solar System Treks
  // Level 3 of the Treks equirectangular tile pyramid is 16 × 8 tiles of 256 px: a 4096 × 2048 global map. Loaded
  // only when you fly in close; if the tiles do not arrive (or the server sends no CORS header), the bundled map stays.
  async function sharpen(id) {
    const d = BODY[id]; if (!d.trek || st.hires[id]) return; st.hires[id] = 'loading';
    const cols = 16; const rows = 8; const size = 256;
    const cv = document.createElement('canvas'); cv.width = cols * size; cv.height = rows * size; const g = cv.getContext('2d');
    const one = (y, x) => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { g.drawImage(im, x * size, y * size, size, size); ok(); }; im.onerror = no; im.src = `${d.trek}/3/${y}/${x}.jpg`; });
    try {
      await one(0, 0);
      const jobs = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (x || y) jobs.push([y, x]);
      for (let i = 0; i < jobs.length; i += 16) await Promise.all(jobs.slice(i, i + 16).map(([y, x]) => one(y, x)));
      const t = new THREE.CanvasTexture(cv); t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      B[id].mesh.material.uniforms.map.value = t; B[id].mesh.material.uniforms.texW.value = B[id].mesh.material.uniforms.grainF.value = cv.width; st.hires[id] = 'ok'; wake?.();
      if (st.focus === id) card(id);
    } catch { st.hires[id] = 'failed'; }
  }
  setInterval(() => { const f = st.focus; if (f && !st.fly && BODY[f]?.trek && B[f].px > 380) sharpen(f); }, 1500);

  // ---------------------------------------------------------------- start
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 1500)))(() => loadEngine().then(() => { compute(); wake?.(); }), { timeout: 5000 }); // v2.21: at most 5 s, even on a device that is never idle
  return active = {
    orbitsShown: () => orbitLines().filter((l) => l.visible).length, // v2.71 for the tests: how many paths are drawn now
    explore, neo: { state: () => NEO, load: () => loadNeo(), open: (id) => neoCardOpen(id) }, comet: (id) => showComet(id), asteroid: (id) => showAsteroid(id), craft: (id) => showCraft(id), visitor: (id) => showVisitor(id), leave: () => st.focus && explore('earth'), eclipses: () => eclipseCard(), eclipseList: () => (A ? eclipseList() : []),
    focus: () => st.focus, flying: () => !!st.fly,
    setDark(on) { st.dark = !!on; st.sky = !!on; wake?.(); },
    setBodies(on) { st.bodies = !!on; wake?.(); },
    setOrbits(on) { st.orbits = !!on; if (on && !orbitsBuilt && A) buildOrbits(st.t ?? A.MakeTime(now())); wake?.(); },
    /** Where a body is right now, for tests and the console: distance (km) and pixels across on screen. */
    info: (id) => (B[id] && st.ready ? { km: B[id].pos.length() / KM, px: B[id].px, visible: !!B[id].mesh?.visible } : null),
    ready: () => st.ready,
    debug: () => ({ cam, B, st, F, scene, CS, AS, VS }),
    /** v2.20 the close-up patch of sharper map tiles, if one is showing: level, tiles asked for, tiles drawn. */
    patch: () => ({ id: patch.id, z: patch.z, tiles: patch.tiles, loaded: patch.loaded }),
    get starField() { return { count: starInfo.count, named: starInfo.names.length, visible: starPts.visible, constellations: conInfo.list.length, lines: conLines.visible, labels: skyLayer.hidden ? [] : skyEls.filter((s) => !s.el.hidden).map((s) => s.el.textContent) }; },
    get stars() { return { set visible(v) { st.dark = !!v; st.sky = !!v; }, get visible() { return st.sky; } }; },
  };
}
