// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — main application.
// Copyright (C) 2026 Aleksander Norman. Builds on World Monitor, Copyright (C) 2024-2026 Elie Habib
// (https://github.com/koala73/worldmonitor). Licensed under the GNU AGPL v3.0 only; see LICENSE.

import { ui } from './uicons.js';
import { Globe, THREE } from '../vendor/vendor.min.mjs';
import { LAYERS, GROUPS, layerById, worldMonitorData, plateLabel } from './layers.js';
import { fitView } from './fitmath.js';
import { cardIn, pop, titleIn, setMotion, motionLevel, motionStats } from './motion.js'; // v2.66 motion after anime.js
import { quakeClose } from './quakedetail.js';
import { cityClose } from './citydetail.js';
import { eventClose } from './eventdetail.js';
import { satClose } from './satdetail.js';
import { launchClose } from './launchdetail.js';
import { portClose } from './portdetail.js';
import { cableClose } from './cabledetail.js';
import { infraClose } from './infradetail.js';
import { siteClose } from './sitedetail.js';
import { geoClose } from './geodetail.js';
import { econClose } from './econdetail.js';
import { nuclearClose } from './nucleardetail.js';
import { alertClose } from './alertdetail.js';
import { powerClose } from './powerdetail.js';
import { countryHtml, countryFill, countryClose, cd as openCountry } from './countrydetail.js';
import { getFeed, getLocal } from './feeds.js';
import { smallSide } from './watchfeeds.js';
import * as astro from './astro.js';
import { SOURCES } from './sources.js';
import { TOURS } from './tours.js';
import { moonLayer } from './moon.js';
import { installExtras, waterName } from './extras.js';
import { installKeys } from './keys.js';
import { toolFor, runTool } from './toolreg.js'; // v2.91
import { installCrumbs } from './crumbs.js';
import { installSky } from './sky.js';
import { buildFatLines, nearestLine } from './fatlines.js';
import { createPulses } from './pulses.js';
import { warmWakes } from './wakes.js';
import { installShell, SECTION_FOR_KEY, SECTION_FOR_TITLE } from './shell.js';
const pulses = createPulses(100);
import { Quiz, buildQuestionPool } from './quiz.js';
import { flightsLayer, flightState, layoutPlanes, deckAction, glidePlanes, flightsNow, planesStale, planeCounts, lightCount, warmPlanes, findFlights, findAirlinesLive, setAirlineFilter, describeFlight } from './flights.js';
import { camerasLayer, alprLayer, stopCameraMedia, alprRow, camerasFull } from './cameras.js';
import { citiesLayer, airportsLayer } from './places.js';
import { installNavigation } from './nav.js';
import { newsLayer } from './news.js';
import { crimeLayer } from './crime.js';
import { installLive } from './live.js';
import { openWall } from './cameras.js';
import { webcamsLayer } from './worldcams.js';
import { powerLayer, internetLayer, radioLayer, shipsLayer, shipState, overlayLayer } from './networks.js';
import { installHud } from './hud.js';
import { ATMO_GLSL, AIR_FS, atmoUniforms, installEarthFx } from './earthfx.js'; // v2.52 physical air and live clouds
import { installLoadScreen } from './loadscreen.js';
import { installNasaMedia } from './nasamedia.js'; // v2.64 NASA's machines: renderings, 3D models, photos // v2.64 the loading screen waits for the Earth
import { installHolo } from './holo.js'; // v2.52 the far-future heads-up layer
import { installCity } from './citymode.js'; // v2.53 the city view: lean in, tilt-shift lens, photoreal 3D tiles, live camera screens
import { MarkerRenderer, GeoIndex, MultiIndex, iconsReady } from './markers.js';
import { installPerformance, installProgramKeeper, installIdleGovernor } from './perf.js';
import { clock, SPEEDS, speedLabel } from './clock.js';
import { launchesLayer, alertsLayer, countdown } from './launches.js';
import { animalNames } from './wildlife.js';
import { installTrace } from './trace.js';
import { installIntel } from './intel.js';
import { openWhereWas, openWhereWithFile, openWhereExample, whereFile, whereWas } from './wherewas.js';
import { takeHandoff } from './handoff.js';
import { installScenes } from './scenes.js'; // v2.61 each view keeps its own overlays
import { installSunClock } from './sunclock.js'; // v2.62 move the Sun, watch the shadows
import { installNewsDesk } from './newsdesk.js';
import { windLayer } from './wind.js';
import { smallCircle } from './astro.js';
import { firesLayer, radarLayer } from './hazards.js';
import { installHealth } from './health.js';
import { installUpdates } from './updates.js';
import { installWatch } from './watch.js';
import { installOffline } from './offline.js'; // offline mode
import { installSound } from './sound.js'; // v2.15 sound cues and Listen
import { airProbe } from './airquality.js'; // v2.15 the air at any clicked spot
import { isOffline, servedSince } from './lastknown.js'; // offline mode
import { isDesktop, feedsReady, appConfig } from './feeds.js';
import { REGISTRY, EXTRA_GROUPS, EDITIONS, editionOf, manifest, validateLayer, pluginNames } from './registry.js';
import { DATASET_MODES, OPEN_DATA, WM_ONLY, datasetMode, setDatasetMode, infraData, origins } from './opendata.js';
export const VERSION = '2.96';
const NEW_VERSION = (() => { try { return localStorage.getItem('global-intelligence-atlas-version') !== VERSION; } catch { return false; } })();

import { glyphSvg, unitSvg } from './icons.js';
import { installTheme } from './theme.js';
import { installCosmos, ECLIPSE_GLSL } from './cosmos.js';
// The symbol shown next to each layer name (layers with pins use their own; the rest are listed here).
const LAYER_GLYPH = { quakes: 'quake', events: 'flame', alerts: 'alert', aircraft: 'plane', stations: 'sat', satellites: 'sat', sun: 'sun', moon: 'moon', power: 'bolt', internet: 'server', ships: 'ship', crime: 'badge', cities: 'city', aurora: 'snow', wind: 'dust', skyfx: 'storm', overlay: 'sat', cables: 'ix', pipelines: 'oil', routes: 'ship', plates: 'quake', conflicts: 'swords', grid: 'eye', borders: 'pin', radar: 'storm', fires: 'flame', watch: 'eye', replay: 'clock' };
const layerGlyph = (l) => LAYER_GLYPH[l.id] ?? (typeof l.pin === 'string' ? l.pin : null);
/** The symbol for one item (a wildfire → flame, a tanker → tanker…). */
const itemGlyph = (ref) => { const l = ref && layerById[ref.layer]; if (!l) return null; try { return (typeof l.pin === 'function' ? l.pin(ref.d) : l.pin) ?? layerGlyph(l); } catch { return layerGlyph(l); } };
import { orbitOf } from './layers.js';
import { installGev } from './gevtools.js'; // v2.41 radio, transit, bikes, directions, draw, detection, contacts
import { installPegman } from './pegman.js'; // v2.72 the drop-in figure (streetview.js loads on first use)
import { fillPhotos } from './photos.js'; // v2.41 real photos first
import { installTracker } from './tracker.js'; // v2.42 track anything, global context, scene director
import { installAnalyst } from './analyst.js'; // v2.43 ask about what is on the globe
import { passes, positions as satPositions } from './satellites.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = 100; // globe.gl globe radius in scene units
const isMobile = matchMedia('(max-width: 860px)').matches;

// ------------------------------------------------------------------ state
const state = {
  base: 'daynight', detailTiles: null, autoDetail: true,
  on: new Set(LAYERS.filter((l) => l.on).map((l) => l.id)),
  opts: Object.fromEntries(LAYERS.map((l) => [l.id, Object.fromEntries((l.options ?? []).map((o) => [o.id, structuredClone(o.value)]))])),
  data: {}, chan: {}, lstatus: {}, loadedAt: {},
  hover: null, mode: null, pov: { lat: 20, lng: 0, altitude: 2.4 },
  tool: { points: [], paths: [], arcs: [], html: [], labels: [], rings: [] },
  tour: null, quiz: null, measure: [],
};

// ------------------------------------------------------------------ base maps
const TILE = {
  imagery: { url: (x, y, l) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${l}/${y}/${x}`, max: 19, attr: 'Imagery © <a href="https://www.esri.com">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community' },
  gibs: { url: (x, y, l) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${gibsDate() < '2018-01-05' ? 'VIIRS_SNPP' : 'VIIRS_NOAA20'}_CorrectedReflectance_TrueColor/default/${gibsDate()}/GoogleMapsCompatible_Level9/${l}/${y}/${x}.jpg`, max: 9, attr: 'NASA GIBS — VIIRS true colour for <span id="gibs-date"></span>. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s ESDIS' },
  streets: { url: (x, y, l) => `https://tile.openstreetmap.org/${l}/${x}/${y}.png`, max: 19, attr: 'Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' },
};
function gibsDate() { return state.gibsDate ?? new Date(Date.now() - 36 * 3600_000).toISOString().slice(0, 10); }
const TEX = {
  daynight: { attr: 'Day/night: NASA Blue Marble + Black Marble, lit from the real Sun position' },
  // v2.52 the whole planet in daylight, as most map globes show it, with the same real air and clouds
  vivid: { attr: 'Vivid: NASA Blue Marble in full daylight under live clouds' },
  bluemarble: { img: 'textures/earth-blue-marble.jpg', bump: 'textures/earth-topology.png', attr: 'NASA Blue Marble, relief from three-globe' },
  night: { img: 'textures/earth-night.jpg', attr: 'NASA Black Marble city lights' },
  // A weather map: the day/night Earth with its colour drained toward slate so live clouds, rain, lightning and
  // smoke (the skyfx layer, switched on and off with this style) read first.
  weather: { attr: 'Weather: NASA Blue Marble muted under clouds, rain and lightning from the Open-Meteo forecast and fire smoke from NASA FIRMS' },
};
const SHADED = new Set(['daynight', 'weather', 'vivid']); // bases drawn with the Sun-lit day/night shader
let markers = null; let keeper = null; let gov = null;
let perf = { q: { pins: 140, pinsPerLayer: 40, cards: 24, labels: 120, columns: 30000 }, moving() {} };
readHash();

// ------------------------------------------------------------------ globe
const globe = new Globe($('#globe'), { rendererConfig: { antialias: true, powerPreference: 'high-performance', stencil: true }, animateIn: false });
// Don't block on shader error checks: three.js otherwise waits for every shader to finish compiling the
// moment it is created (seconds on some Windows/ANGLE and Linux drivers). Errors still show with ?debug.
globe.renderer().debug.checkShaderErrors = new URLSearchParams(location.search).has('debug');
const defaultMaterial = globe.globeMaterial();
const loader = new THREE.TextureLoader();
const boot = installLoadScreen(document.getElementById('loading')); boot.step('code'); // v2.64
// The Moon's shadow during an eclipse of the Sun: cosmos.js fills these in from Astronomy Engine (the Moon's place,
// its radius, the Sun's direction and angular radius) and switches them on only while the Moon is near the Sun.
const eclipse = { moonPos: { value: new THREE.Vector3(0, 0, 1e4) }, moonR: { value: 27.27 }, sunAt: { value: new THREE.Vector4(1, 0, 0, 0.00465) }, eclOn: { value: 0 } };
const ECLIPSE_UNIFORMS = 'uniform vec3 moonPos; uniform float moonR; uniform vec4 sunAt; uniform float eclOn;';
// How much of the Sun the Moon hides from this point on the Earth (0 most of the time, 1 under the umbra).
const MOON_SHADOW = `${ECLIPSE_GLSL}
  float moonShadow(vec3 p) { if (eclOn < 0.5) return 0.0; vec3 m = moonPos - p; float d = length(m); return discHidden(sunAt.w, asin(min(moonR / d, 1.0)), angleBetween(m / d, sunAt.xyz)); }`;
// A one-pixel stand-in for a map that loads later.
function flatTexture(v) { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; }
// v2.45 the sea's waves: a 256 × 256 tiling height field (value noise, three octaves that repeat across the tile),
// stored as its slopes so the shader reads them in one texture fetch instead of working out noise per pixel (much
// cheaper, above all on software graphics). Mipmaps fade the waves smoothly as they get smaller than a pixel.
function waveTexture(N = 256) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const h = new Float32Array(N * N);
  for (const [cells, amp] of [[8, 0.55], [16, 0.3], [32, 0.15]]) {
    const g = Array.from({ length: cells * cells }, rnd); const at = (i, j) => g[((j % cells) * cells) + (i % cells)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells; const fy = (y / N) * cells; const i = Math.floor(fx); const j = Math.floor(fy);
      let u = fx - i; let v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      h[y * N + x] += amp * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v);
    }
  }
  const d = new Uint8Array(N * N * 4); const k = N / 24; // slopes per tile unit, scaled to fill the byte range
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const sx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * k; const sy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * k;
    const o = (y * N + x) * 4; d[o] = Math.round(h[y * N + x] * 255); d[o + 1] = Math.round(Math.max(0, Math.min(1, sx * 0.5 + 0.5)) * 255); d[o + 2] = Math.round(Math.max(0, Math.min(1, sy * 0.5 + 0.5)) * 255); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const dayNightMaterial = new THREE.ShaderMaterial({
  uniforms: {
    ...eclipse,
    dayTexture: { value: loader.load('textures/earth-blue-marble-2k.jpg', () => earthIn(), undefined, () => earthIn()) }, // v2.64 the loading screen waits for this
    nightTexture: { value: loader.load('textures/earth-night-2k.jpg') },
    // Relief and water: the elevation map three-globe ships (earth-topology.png) shades the mountains from the real
    // Sun direction, and its water mask (earth-water.png) gives the oceans the Sun's glint.
    // Both wait until the Earth is on screen (see 'Sharper Earth' below): flat relief and no glint for the first second
    // cost nothing to look at, and the two maps are 600 kB that the first view no longer waits for (v2.17).
    topo: { value: flatTexture(128) }, water: { value: flatTexture(0) },
    texel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) }, relief: { value: 9 },
    sunDir: { value: new THREE.Vector3(1, 0, 0) },
    mute: { value: 0 },
    // v2.45 realism: moving sea, sky reflected on the water, haze in the air, glowing city lights (fx 0 on Fast)
    uTime: { value: 0 }, fx: { value: 1 }, zoomK: { value: 0 }, waveTex: { value: waveTexture() },
    // v2.52 the air worked out physically (earthfx.js), live clouds and their shadows, and the all-daylight Vivid style
    ...atmoUniforms(), allDay: { value: 0 },
  },
  vertexShader: `
    varying vec3 vNormal; varying vec2 vUv; varying vec3 vPos;
    void main() {
      vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
      vUv = uv; vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  // The cinematic Earth, every effect from a real quantity: the Sun's direction (subsolar point), NASA's day and
  // night imagery, elevation and the water mask. Mountains are shaded by the Sun (strongest near the terminator,
  // where shadows are long), daylight falls off toward the night side, the oceans glint where the Sun reflects
  // toward you, the air scatters blue toward the edge of the disc and red-orange along the terminator, and city
  // lights glow only where it is dark.
  fragmentShader: `
    uniform sampler2D dayTexture; uniform sampler2D nightTexture; uniform sampler2D topo; uniform sampler2D water;
    uniform vec3 sunDir; uniform float mute; uniform vec2 texel; uniform float relief;
    uniform float uTime; uniform float fx; uniform float zoomK; uniform sampler2D waveTex; uniform float allDay;
    varying vec3 vNormal; varying vec2 vUv; varying vec3 vPos;
    ${ATMO_GLSL}
    ${ECLIPSE_UNIFORMS}
    ${MOON_SHADOW}
    void main() {
      vec3 n = normalize(vNormal); vec3 V = normalize(cameraPosition - vPos);
      // Vivid (v2.52): daylight everywhere, the Sun over your shoulder, so the whole planet reads at once
      vec3 L = allDay > 0.5 ? normalize(V + vec3(0.0, 0.35, 0.0) + 0.25 * cross(vec3(0.0, 1.0, 0.0), V)) : normalize(sunDir);
      float i = dot(n, L);
      // relief: the elevation gradient tilts the normal (east and north on the sphere)
      vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0)); vec3 north = cross(n, east);
      float h0 = texture2D(topo, vUv).r; float hx = texture2D(topo, vUv + vec2(texel.x, 0.0)).r; float hy = texture2D(topo, vUv + vec2(0.0, texel.y)).r;
      vec3 bn = normalize(n - relief * ((hx - h0) * east + (hy - h0) * north));
      float shade = clamp(1.0 + (dot(bn, L) - i) * 2.2, 0.55, 1.45);
      vec4 day = texture2D(dayTexture, vUv);
      day.rgb *= shade * (0.62 + 0.38 * smoothstep(-0.05, 0.6, i)); // brightest under the Sun
      float w = texture2D(water, vUv).r;
      // v2.52 cloud shadows: each spot looks up towards the Sun through the live cloud map, 25 km up (drawn higher than
      // the clouds' real 2-12 km so the shadows read from orbit); longer shadows when the Sun is low
      float cloudHere = 0.0; float cloudShade = 0.0;
      if (cloudOn > 0.5) {
        cloudHere = cloudCover(vUv);
        float lat = (vUv.y - 0.5) * 3.14159; vec2 lt = vec2(dot(L, cross(vec3(0.0, 1.0, 0.0), n)), dot(L, cross(n, normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0)))));
        vec2 off = lt * (0.004 / max(i, 0.25)); off.x /= 6.2832 * max(cos(lat), 0.2); off.y /= 3.1416;
        cloudShade = cloudCover(vUv + off) * smoothstep(0.0, 0.15, i);
        day.rgb *= 1.0 - 0.55 * cloudShade;
        w *= 1.0 - 0.8 * cloudHere; // no glint through cloud
      }
      // v2.45 the sea moves: wave slopes from drifting noise tilt the normal (finer and stronger as you zoom in), so the
      // Sun's glint breaks up into a sparkling path; the water reflects the sky more at a glancing angle (Fresnel).
      vec2 slope = vec2(0.0); float sunUp = smoothstep(0.0, 0.2, i);
      if (w > 0.01 && fx > 0.0 && sunUp > 0.0) { // the waves only cost time on sunlit water
        float sc = mix(260.0, 1500.0, zoomK); vec2 wp = vUv * vec2(sc * 2.0, sc) + vec2(uTime * 0.06, uTime * 0.035);
        slope = (texture2D(waveTex, wp / 8.0).gb * 2.0 - 1.0) * 1.6 + (texture2D(waveTex, wp / 3.1 + vec2(0.37, 0.71) - vec2(uTime * 0.011)).gb * 2.0 - 1.0) * 0.9;
      }
      vec3 wn = normalize(n + fx * w * mix(0.05, 0.06, zoomK) * (slope.x * east + slope.y * north));
      vec3 H = normalize(L + V); float nh = max(dot(wn, H), 0.0); float nh0 = max(dot(n, H), 0.0);
      day.rgb += vec3(1.0, 0.93, 0.8) * w * (pow(nh, mix(140.0, mix(260.0, 520.0, zoomK), fx)) * mix(0.85, 1.1, fx) * (1.0 - 0.6 * zoomK) + pow(nh0, mix(14.0, 60.0, zoomK)) * mix(0.07, 0.4, zoomK)) * sunUp;
      float fres = 0.02 + 0.98 * pow(1.0 - max(dot(wn, V), 0.0), 5.0);
      day.rgb = mix(day.rgb, vec3(0.42, 0.6, 0.86) * (0.35 + 0.65 * sunUp), fx * w * fres * 0.55);
      vec4 night = texture2D(nightTexture, vUv);
      // city lights bleed a soft glow into the dark around them, as they do in a long exposure from orbit
      vec2 gt = texel * mix(3.0, 1.2, zoomK); vec3 glow = vec3(0.0);
      if (fx > 0.0 && i < 0.12) glow = (texture2D(nightTexture, vUv + vec2(gt.x, 0.0)).rgb + texture2D(nightTexture, vUv - vec2(gt.x, 0.0)).rgb + texture2D(nightTexture, vUv + vec2(0.0, gt.y)).rgb + texture2D(nightTexture, vUv - vec2(0.0, gt.y)).rgb) * 0.25;
      night.rgb = night.rgb * night.rgb * vec3(1.9, 1.55, 1.05) * 2.1 + vec3(0.004, 0.009, 0.022); // warm lights on a dark-navy planet
      night.rgb += fx * glow * glow * vec3(1.0, 0.7, 0.35) * 0.9;
      night.rgb *= 1.0 - 0.65 * cloudHere;            // city lights dimmed under cloud
      float k = allDay > 0.5 ? 1.0 : smoothstep(-0.08, 0.12, i); // civil-twilight-ish blend
      // The Moon's shadow: the ground darkens with the share of the Sun hidden, and under the umbra (totality) it
      // falls to deep twilight with the street lights on.
      float ecl = moonShadow(vPos);
      // (The response is eased, as a camera exposed for daylight sees it, so the wide partial shadow reads too.)
      day.rgb *= 1.0 - 0.93 * pow(ecl, 0.6); k *= 1.0 - 0.75 * smoothstep(0.93, 1.0, ecl);
      vec4 col = mix(night, day, k);
      // v2.45 aerial perspective: the longer the line of sight through the air (towards the edge of the disc), the more
      // the ground fades into blue haze on the day side
      if (atmoOn > 0.5) {
        // v2.52 the air between the eye and the ground, worked out physically (earthfx.js): the ground dims by what the
        // air absorbs on the way and gains the light the air scatters towards the eye
        vec3 Ta; vec3 Sa = atmScatter(cameraPosition, -V, length(vPos - cameraPosition), L, atmoN, Ta);
        col.rgb = col.rgb * Ta + (1.0 - exp(-Sa * atmoGain)) * (1.0 - 0.93 * pow(ecl, 0.6)); // the air under the Moon's shadow goes dark too
      } else {
        float mu = max(dot(n, V), 0.0); float haze = (1.0 - exp(-0.18 / (mu + 0.08))) * fx * smoothstep(-0.1, 0.4, i) * (1.0 - zoomK * 0.7);
        col.rgb = mix(col.rgb, vec3(0.62, 0.76, 0.98), haze * 0.38);
        float rim = pow(1.0 - max(dot(n, V), 0.0), 2.6);
        col.rgb = mix(col.rgb, vec3(0.38, 0.62, 1.0), rim * 0.55 * smoothstep(-0.2, 0.45, i)); // blue air at the edge
        col.rgb += vec3(1.0, 0.45, 0.18) * (0.10 + 0.35 * rim) * (1.0 - abs(k * 2.0 - 1.0)); // red-orange dusk band
      }
      float g = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      col.rgb = mix(col.rgb, vec3(g * 0.82, g * 0.9, g * 1.04 + 0.03), mute); // weather map: slate, so clouds lead
      gl_FragColor = col;
    }`,
});
dayNightMaterial.uniforms.topo.value.wrapS = THREE.RepeatWrapping;
// The air seen from space, lit by the real Sun: a glow beyond the edge of the Earth that is blue on the day side,
// red-orange where the Sun is setting and almost nothing on the night side (globe.gl's own atmosphere glows the same
// colour all the way round, so it is switched off). Behind the Earth (back faces only), one draw call.
const airMaterial = new THREE.ShaderMaterial({
  uniforms: { sunDir: dayNightMaterial.uniforms.sunDir, lit: { value: 1 }, strength: { value: 1 }, tiltFade: { value: 1 }, ...Object.fromEntries(['atmoOn', 'atmoGain', 'atmoN', 'cloudTex', 'cloudOn'].map((k) => [k, dayNightMaterial.uniforms[k]])) },
  vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: AIR_FS, // v2.52 physical scattering (earthfx.js); the v2.45 glow when the Sun is not drawn
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.16, 96, 48), airMaterial); air.raycast = () => {};
// Night shade for every base map except Day/night: a transparent sphere just above the ground,
// darkened on the side facing away from the Sun, with a soft twilight edge.
const nightShade = new THREE.Mesh(
  new THREE.SphereGeometry(R * 1.0008, 128, 64),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { sunDir: dayNightMaterial.uniforms.sunDir, ...eclipse },
    vertexShader: 'varying vec3 vNormal; varying vec3 vPos; void main() { vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz); vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 sunDir; varying vec3 vNormal; varying vec3 vPos; ${ECLIPSE_UNIFORMS} ${MOON_SHADOW}
      void main() { float i = dot(normalize(vNormal), normalize(sunDir)); gl_FragColor = vec4(0.01, 0.03, 0.08, max((1.0 - smoothstep(-0.12, 0.08, i)) * 0.5, pow(moonShadow(vPos), 0.6) * 0.8)); }`,
  }),
);
nightShade.visible = false; nightShade.raycast = () => {}; nightShade.name = 'night-shade';
// Night shading also goes over the detail tiles, so the day/night line stays where it is when they switch in.
function updateShade() {
  nightShade.visible = state.on.has('sun') && (!SHADED.has(state.base) || !!state.detailTiles);
  airMaterial.uniforms.lit.value = SHADED.has(state.base) || state.on.has('sun') ? 1 : 0; // the air follows the Sun whenever day and night are drawn
  // v2.52 the real clouds go over the Sun-lit Earth, unless the modelled weather clouds (skyfx) or map tiles are there
  earthfx?.show(SHADED.has(state.base) && state.base !== 'weather' && !state.detailTiles && !state.on.has('skyfx'));
}
const DETAIL_ON = 0.75; const DETAIL_OFF = 1.0;
function updateSun() {
  const s = astro.subsolarPoint(clock.date());
  const c = globe.getCoords(s.lat, s.lng, 0);
  dayNightMaterial.uniforms.sunDir.value.set(c.x, c.y, c.z).normalize();
}

// Radii and line widths in globe.gl are angles on the sphere, so a 0.5° cable is 55 km wide.
// Scaling them with the camera height keeps markers and lines the same size on screen at every zoom.
let zkAlt = 2.4;
const zk = () => Math.max(0.0002, Math.min(1, zkAlt / 2.2));
function applyZoomScale(force = false) {
  const a = state.pov.altitude;
  if (!force && Math.abs(Math.log(a / zkAlt)) < 0.3) return;
  zkAlt = a;
  markers?.rescale(zk()); pulses.setScale(zk()); keeper?.schedule();
  globe.pathStroke((d) => (d.stroke == null ? null : d.stroke * zk()))
    .arcStroke((d) => (d.stroke == null ? null : d.stroke * zk()))
    .ringMaxRadius((d) => d.maxR * zk());
}
function dominant(points, a) {
  const n = {}; for (const p of points) n[p.color] = (n[p.color] ?? 0) + 1;
  const c = Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0] ?? '#f07a63'; const [r, g, b] = hex2rgb(c);
  return `rgba(${r},${g},${b},${a})`;
}
const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const val = (v, d) => (typeof v === 'function' ? v(d) : v);

globe
  .showAtmosphere(false).atmosphereColor('#7fb6ff').atmosphereAltitude(0.16) // the Sun-lit air (air, above) replaces it
  // points
  .pointLat('lat').pointLng('lng').pointAltitude('alt').pointRadius('r').pointColor('color').pointLabel('tip')
  .pointResolution(10).pointsMerge(false).pointsTransitionDuration(0)
  .onPointClick((d) => d.ref && pickSelect(d.ref, null, [d.lat, d.lng]))
  // rings
  .ringLat('lat').ringLng('lng').ringMaxRadius('maxR').ringPropagationSpeed('speed').ringRepeatPeriod('period')
  .ringColor((d) => { const [r, g, b] = hex2rgb(d.color); return (t) => `rgba(${r},${g},${b},${1 - t})`; })
  // paths
  .pathPoints('pts').pathPointLat((p) => p[0]).pathPointLng((p) => p[1]).pathPointAlt((p) => p[2] ?? 0.002)
  .pathColor('color').pathStroke('stroke').pathLabel((d) => d.tip ?? '').pathTransitionDuration(0)
  .pathDashLength((d) => (d.dash ? d.dash[0] : d.animate ? 0.12 : 1))
  .pathDashGap((d) => (d.dash ? d.dash[1] : d.animate ? 0.015 : 0))
  .pathDashAnimateTime((d) => (reduceMotion ? 0 : d.animate ? 40000 : d.animMs ?? 0))
  .onPathClick((d, e, c) => (d.ref && !d.passive ? pickSelect(d.ref, d) : groundClick(e, c)))
  // arcs
  .arcStartLat('sLat').arcStartLng('sLng').arcEndLat('eLat').arcEndLng('eLng').arcColor('color').arcStroke('stroke')
  .arcAltitude((d) => d.alt ?? null).arcDashLength((d) => d.dashLen ?? 1).arcDashGap((d) => d.dashGap ?? 0)
  .arcDashAnimateTime((d) => (reduceMotion ? 0 : d.animMs ?? 0)).arcLabel((d) => d.tip ?? '').arcsTransitionDuration(0)
  .onArcClick((d, e, c) => (d.ref ? pickSelect(d.ref, { pts: [[d.sLat, d.sLng], [d.eLat, d.eLng]] }) : groundClick(e, c)))
  // polygons
  .polygonGeoJsonGeometry('geometry').polygonAltitude('alt').polygonLabel((d) => d.tip ?? '')
  .polygonSideColor('side').polygonsTransitionDuration(0)
  .onPolygonClick((d, _e, at) => {
    if (d.ref && !d.passive && !d.country) return pickSelect(d.ref, d);
    surfaceClick(at.lat, at.lng, d.country ?? null);
  })
  // labels
  .labelLat('lat').labelLng('lng').labelAltitude((d) => d.alt ?? 0.004).labelText('text').labelSize('size')
  .labelColor('color').labelDotRadius('dot').labelResolution(2).labelsTransitionDuration(0)
  .onLabelClick((d) => d.ref && pickSelect(d.ref, null, [d.lat, d.lng]))
  // particles (satellites, aurora)
  .particlesList('pts').particleLat('lat').particleLng('lng').particleAltitude('alt')
  .particlesColor('color').particlesSize('size').particlesSizeAttenuation(false).particleLabel(() => '').customLayerLabel(() => '')
  // Clicks on background dots, custom meshes and hexagons fall through to the ground beneath them —
  // otherwise dense layers (cameras, receivers, ships) swallow clicks meant for the map.
  .onParticleClick((_d, e, c) => groundClick(e, c)).onCustomLayerClick((_d, e, c) => groundClick(e, c)).onHexClick((_d, e, c) => groundClick(e, c))
  // html (pins)
  .htmlLat('lat').htmlLng('lng').htmlAltitude((d) => d.alt ?? 0).htmlElement('el').htmlTransitionDuration(0)
  // hexagon columns (crime density)
  .hexBinPointLat('lat').hexBinPointLng('lng').hexBinPointWeight('w').hexBinMerge(true).hexTransitionDuration(0).hexMargin(0.12)
  .hexAltitude(({ sumWeight }) => Math.min(0.25, state.pov.altitude * 0.03 * Math.sqrt(sumWeight)))
  .hexTopColor(({ points }) => dominant(points, 0.92)).hexSideColor(({ points }) => dominant(points, 0.55))
  // custom three.js objects (merged outlines)
  .customThreeObject((d) => d.obj).customThreeObjectUpdate(() => {})
  // surface clicks + camera
  .onGlobeClick(({ lat, lng }) => surfaceClick(lat, lng, state.on.has('borders') ? countryAt(lat, lng) : null))
  .onZoom((pov) => onCamera(pov))
  .onGlobeReady(() => { globeIn(); tileBackdrop(!!(TILE[state.base] ?? (state.detailTiles && TILE[state.detailTiles]))); intro(); });
// v2.64 the loading screen goes once the Earth is drawn: the engine ready, the Earth's picture in (or map tiles, which
// show the shaded Earth under them until they arrive), then two frames so the first full picture is on screen.
function earthIn() { earthIn.ok = true; firstPicture(); }
function globeIn() { globeIn.ok = true; if (TILE[state.base]) earthIn.ok = true; firstPicture(); }
function firstPicture() {
  if (!earthIn.ok || !globeIn.ok || firstPicture.ran) return; firstPicture.ran = true; boot.step('earth');
  requestAnimationFrame(() => requestAnimationFrame(() => boot.step('draw')));
}

restylePolygons();
zkAlt = state.pov.altitude; applyZoomScale(true);
globe.scene().add(nightShade);
markers = new MarkerRenderer(globe);
keeper = installProgramKeeper(globe);
globe.scene().add(markers.object);
setTimeout(() => markers.warm(globe.renderer(), globe.scene(), globe.camera()), 1200);
setTimeout(() => warmPlanes(globe), 2600); // the 3D aircraft shader, compiled in the background
setTimeout(() => warmWakes(globe), 3200); // and the ship wake shader
iconsReady.then(() => { compose.last.points = null; scheduleCompose(); });
const controls = globe.controls();
controls.autoRotateSpeed = 0.35;
globe.renderer().setPixelRatio(Math.min(devicePixelRatio, 1.75)); // 4K phones don't need 3× pixels for a globe
const nav = installNavigation({ globe, R, $, reduceMotion, onLeave: () => { if (state.space || document.body.classList.contains('in-space')) return; toast('Leaving the Earth: the whole solar system. Earth (top left) comes back.'); cosmos.explore('system'); }, onLocate: (lat, lng) => { fly(lat, lng, 0.012); state.home = [lat, lng]; setTimeout(() => probeCard(lat, lng), 400); } });
// v2.19 tilt: look across a city instead of straight down (tilt.js, loaded the first time it is used)
let tilter = null; let tiltLoading = null;
function loadTilt() {
  return (tiltLoading ??= import('./tilt.js').then((m) => (tilter = m.installTilt(globe, { R, reduceMotion, now: () => clock.date(), onFrame: tiltFrame, onChange: (d) => { state.tilt = d; dispatchEvent(new CustomEvent('gia-tilt', { detail: { deg: d } })); $('#tilt')?.setAttribute('aria-pressed', d > 0 && !city?.leaning?.() ? 'true' : 'false'); writeHash(); } }))));
}
// Tilted near the ground the sky dome takes over from the air seen from space, and lines drawn kilometres above the
// ground (country borders) would hang in the sky, so they step aside.
function tiltFrame(k) { airMaterial.uniforms.tiltFade.value = 1 - k; const b = meshCache.borders?.obj; if (b) b.visible = k < 0.3; }
async function setTilt(deg) {
  const t = await loadTilt();
  if (deg > 0 && state.pov.altitude > 0.05) { const p = globe.pointOfView(); globe.pointOfView({ lat: p.lat, lng: p.lng, altitude: 0.012 }, reduceMotion ? 0 : 1600); if (!setTilt.told) { setTilt.told = true; toast('Tilt works close to the ground: zooming in. Shift + drag up or down to tilt by hand.'); } }
  t.set(deg); return t;
}
// v2.40 the tilt toggle opens the hilltop view (hilltop.js): real hills, the satellite picture draped over them,
// the buildings standing up and labels over what you can see, from the highest ground near the middle of the screen.
// Closing it leaves the globe tilted; V or the button again turns the tilt off.
let hill = null; let hillLoading = null;
async function openHill() {
  if (hill || hillLoading || state.space) return;
  const p = globe.pointOfView(); const label = placeName(p.lat, p.lng).replace(/^the /, '') || 'this place';
  hillLoading = import('./hilltop.js').then((m) => {
    hill = m.openHilltop({ lat: p.lat, lng: p.lng, label,
      onReady: () => { globe.pauseAnimation?.(); },
      onClose: (o) => { hill = null; globe.resumeAnimation?.(); if (o.tiltOff) setTilt(0); } });
    return hill;
  }).finally(() => { hillLoading = null; });
  return hillLoading;
}
function toggleTiltView() {
  const on = (tilter?.get() ?? 0) > 0 && !city?.leaning?.(); // v2.53: the city lean-in is not the tilt you chose
  if (on) { hill?.close(); return setTilt(0); }
  const far = state.pov.altitude > 0.05;
  const t = setTilt(60);
  setTimeout(() => openHill(), far && !reduceMotion ? 1700 : 0);
  return t;
}
$('#tilt')?.addEventListener('click', () => toggleTiltView());
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-try-where]')) openWhereWas(api); }); // What's new: v2.46, v2.54
// v2.69 Sites at risk (sitesrisk.js): loaded the first time it is opened
// v2.73 What's new: turn a layer on and open the Layers drawer at it
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-new-layer]'); if (!b) return; const id = b.dataset.newLayer; toggleLayer(id, true); closeNotes(); shell?.open('layers'); setTimeout(() => { const g = document.querySelector(`[data-gtoggle="${layerById[id]?.group}"]`); if (g?.getAttribute('aria-expanded') === 'false') g.click(); document.getElementById(`ly-${id}`)?.scrollIntoView({ block: 'center' }); if (id === 'homes' && state.pov.altitude > 0.06) toast('Zoom in to a town to load homes'); if (id === 'parking' && state.pov.altitude > 1) fly(49.0, 8.5, 0.35); /* v2.87: to where most car parks count */ }, 200); });
// v2.70 Flight watch (flightwatch.js): loaded on the first Watch, or after start-up if flights are being watched
let fwatch = null; const fwLoad = () => (fwatch ??= import('./flightwatch.js').then((m) => { const f = m.installFlightWatch(api); window.gia.flightWatch = f; return f; }));
document.addEventListener('click', async (e) => { const b = e.target.closest?.('[data-fw-add]'); if (!b || fwatch) return; const f = await fwLoad(); f.add(state.data.aircraft?.ac?.find((a) => String(a.id) === b.dataset.fwAdd)); });
try { if (JSON.parse(localStorage.getItem('gia-flightwatch') || '[]').length) addEventListener('load', () => setTimeout(fwLoad, 2500), { once: true }); } catch { /* private mode */ }
// v2.84 Company jets (corpjetsui.js): Tools, a company jet's flight card, gia.companyJets for other panels
let cjets = null; const cjLoad = () => (cjets ??= import('./corpjetsui.js').then((m) => { const c = m.installCompanyJets(api); window.gia.companyJets = c; return c; }));
document.addEventListener('click', async (e) => { const b = e.target.closest?.('[data-tool="corpjets"]'); if (!b) return; e.preventDefault(); (await cjLoad()).open(''); });
// v2.70 Live from the ISS (isslive.js): the video only loads when Play is pressed
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-isslive],[data-isslive-play]'); if (!b) return;
  const m = await import('./isslive.js'); const play = b.dataset.isslivePlay != null; const i = Number(play ? b.dataset.isslivePlay : b.dataset.isslive) || 0;
  const g = state.data.stations ?? await import('./satellites.js').then((s) => s.loadGroup('stations')).catch(() => null); // the stations layer may be off
  const iss = g ? satPositions(g, clock.date()).find((p) => /ISS \(ZARYA\)|^ISS$/.test(p.name)) : null;
  openNotes('Live from the ISS', m.issLiveHtml(i, play, iss ? placeName(iss.lat, iss.lng) : ''), 'isslive');
});
// v2.71 In view, as a list (maplist.js): everything the view shows as text, for the keyboard and screen readers (I)
let mapList = null; const mapListOpen = async () => { mapList ??= import('./maplist.js').then((m) => m.installMapList(api, (t, h, k) => shell.show('tools', t, h, k))); const t = await mapList; window.gia.mapList = t; return t.open(); };
// v2.75 languages (i18n.js): Spanish, French, German or Portuguese for the frame when one is chosen (Style studio)
// or the browser is set to it; English loads nothing
{ let saved = null; try { saved = localStorage.getItem('gia-lang'); } catch { /* private mode */ }
  const want = /^(es|fr|de|pt)$/.test(saved ?? '') || (saved !== 'en' && /^(es|fr|de|pt)\b/i.test(navigator.language ?? ''));
  if (want) import('./i18n.js').then((m) => m.installI18n()).then((t) => { window.gia.i18n = t; }).catch(() => {});
  document.addEventListener('input', (e) => { const l = e.target?.dataset?.lang; if (l) import('./i18n.js').then((m) => m.setLang(l)); }); }
// v2.71 the radar (radar.js): a small map of the whole world with a dot for everything on the layers that are on (B)
// v2.80 Before and after (beforeafter.js): NASA's daily satellite picture of the middle of the view on two days, under a slider
let baP = null; const beforeAfter = async (opts) => { baP ??= import('./beforeafter.js').then((m) => m.installBeforeAfter({ view: () => ({ ...state.pov }), esc, toast, stage: $('#stage') })); const t = await baP; window.gia.beforeAfter = t; if (opts !== undefined) t.open(opts); return t; };
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-tool="beforeafter"], [data-before-after]'); if (!b) return; e.preventDefault(); const [lat, lng] = (b.dataset.beforeAfter ?? '').split(',').map(Number); beforeAfter(Number.isFinite(lat) && b.dataset.beforeAfter ? { lat, lng, z: 8 } : {}); });
// v2.85 Outlook (outlook.js, outlookpanel.js): what may happen next, each forecast with its odds, source and date (E)
let olP = null; const outlookTool = async (opts) => { olP ??= import('./outlookpanel.js').then((m) => m.installOutlook({ api, show: (t, h, k) => shell.show('tools', t, h, k), isOpen: (k) => shell.isOpen(k) })); const t = await olP; window.gia.outlook = t; if (opts !== undefined) await t.open(opts); return t; };
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-tool="outlook"]'); if (!b) return; e.preventDefault(); closeNotes(); outlookTool({ cat: b.dataset.outlookCat }); });
let radarP = null; const radarTool = async () => { radarP ??= import('./radar.js').then((m) => m.installRadar(api)); const t = await radarP; window.gia.radar = t; return t; };
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-tool="radar"]')) radarTool().then((t) => t?.toggle()); });
{ const want = () => { try { const s = localStorage.getItem('gia-radar'); return s === '1' || (s === null && document.documentElement.dataset.console === 'command'); } catch { return false; } };
  if (want()) setTimeout(radarTool, 2600);
  new MutationObserver(() => { if (!radarP && want()) radarTool(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-console'] }); }
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-tool="maplist"]')) return; e.preventDefault(); mapListOpen().then(() => document.querySelector('.ml-sum')?.focus()); });
// v2.72 drop in: drag the figure (pegman.js) onto the map, click it or press P; streetview.js opens street-level
// pictures you can walk through, or the spot pieced together from everyone's photos
let dropIn = null;
async function openDropIn(lat, lng, how = 'middle', mode = 'street') {
  dropIn?.close();
  const m = await import('./streetview.js');
  if (how !== 'middle') fly(lat, lng, Math.min(state.pov.altitude, 0.004), false);
  dropIn = m.openStreetView({ lat, lng, mode, label: placeName(lat, lng) || `${astro.fmtLat(lat)}, ${astro.fmtLng(lng)}`, toast,
    onClose: ({ at }) => { dropIn = null; if (at) fly(at.lat, at.lng, Math.min(state.pov.altitude, 0.004), false); } });
  window.gia.streetView = dropIn; return dropIn;
}
const pegman = $('#pegman') ? installPegman({ globe, globeEl: $('#globe'), button: $('#pegman'), getFeed, state, inSpace: () => inSpace(), toast, open: (a, b, how) => openDropIn(a, b, how) }) : null;
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-dropin-here]')) pegman?.dropMiddle(); });
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-dropin]'); if (!b) return; const [a, c] = b.dataset.dropin.split(',').map(Number); openDropIn(a, c, 'card', b.dataset.dropinMode || 'street'); });
document.addEventListener('keydown', (e) => { if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, select, textarea, [contenteditable="true"], .sv-overlay')) pegman?.dropMiddle(); });
let sitesTool = null; let studioTool = null; // v2.69 Style studio (studio.js), also loaded on first use
document.addEventListener('click', async (e) => { if (!e.target.closest?.('[data-tool="studio"]')) return; studioTool ??= import('./studio.js').then((m) => m.installStudio((t, h, k) => shell.show('tools', t, h, k))); const t = await studioTool; window.gia.studio = t; t.open(); });
document.addEventListener('click', async (e) => { if (!e.target.closest?.('[data-tool="sites"]')) return; sitesTool ??= import('./sitesrisk.js').then((m) => m.installSites(api, (t, h, k) => shell.show('tools', t, h, k))); const t = await sitesTool; window.gia.sites = t; t.open(); });
// v2.60 Where was this? from anywhere: drop or paste a photo or recording on the globe, or press W. Drop zones of
// other tools (photo details, redaction) and the panel's own keep their files.
const OTHER_DROPS = '#exif-drop, #redact-drop, #ww-drop, input, textarea';
const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
document.addEventListener('dragover', (e) => { if (!hasFiles(e) || e.target.closest?.(OTHER_DROPS)) { document.body.classList.remove('ww-dropping'); return; } e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('ww-dropping'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('ww-dropping'); });
document.addEventListener('drop', (e) => {
  document.body.classList.remove('ww-dropping'); if (e.defaultPrevented || e.target.closest?.(OTHER_DROPS)) return;
  const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault();
  if (whereFile(f)) openWhereWithFile(api, f); else toast('Drop a photo or a sound recording to find where it was taken.');
});
document.addEventListener('paste', (e) => {
  if (e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
  const f = [...(e.clipboardData?.files ?? [])][0] ?? [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file')?.getAsFile(); if (!whereFile(f)) return;
  e.preventDefault(); const named = f.name && f.name !== 'image.png' ? f : new File([f], `pasted-${Date.now()}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: f.type });
  if (document.querySelector('#notes.open #ww-drop')) whereWas.readFile(named); else openWhereWithFile(api, named);
});
document.addEventListener('keydown', (e) => { if ((e.key === 'w' || e.key === 'W') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, select, textarea, [contenteditable="true"]')) openWhereWas(api); });
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-try-stars]')) { closeNotes(); cosmos?.explore?.('system'); } }); // What's new: v2.47
// v2.51 the impact simulator (impactsim.js), loaded when first opened from Tools or What's new
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-impact-open],[data-sim="impact"]'); if (!b) return; closeNotes(); import('./impactsim.js').then((m) => m.openImpact({ ...api, shell }, b.dataset.impactOpen ?? 'nuke')); });
{ const m = document.createElement('span'); m.hidden = true; m.dataset.simImpactReady = '1'; document.body.append(m); } // lets other panels offer an Impact button (data-sim="impact")
// v2.56 the outbreak simulator (outbreaksim.js), loaded when first opened from Tools, What's new or the Future view card
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-outbreak-open],[data-sim="outbreak"]'); if (!b) return; closeNotes(); import('./outbreaksim.js').then((m) => m.openOutbreak({ ...api, shell })); });
{ const m = document.createElement('span'); m.hidden = true; m.dataset.simOutbreakReady = '1'; document.body.append(m); } // lets other panels offer an Outbreak button (data-sim="outbreak")
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-try-future]')) { closeNotes(); holo.show(true); if (state.base !== 'daynight' && state.base !== 'vivid') setBase('daynight'); const s = astro.subsolarPoint(clock.date()); globe.pointOfView({ lat: Math.max(-35, Math.min(35, s.lat)), lng: s.lng - 55, altitude: 2.3 }, reduceMotion ? 0 : 1600); } }); // What's new: v2.52
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-try-saturn]')) { closeNotes(); cosmos?.explore?.('saturn'); } }); // What's new: v2.49
// What's new v2.48: open a live airliner's card (a wide-body if one is in the air), turning flights on first if needed
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-try-plane]')) return; closeNotes();
  const pick = () => { const ac = state.data.aircraft?.ac ?? []; const a = ac.find((x) => /^(B77|B78|A35|A33|B74|A38)/.test(x.type ?? '') && x.call) ?? ac.find((x) => x.call) ?? ac[0];
    if (!a) return false; fly(a.lat, a.lng, 0.5, false); select({ layer: 'aircraft', d: a }); return true; };
  if (pick()) return;
  if (!state.on.has('aircraft')) { state.pending.set('aircraft', true); applyPending(); }
  let n = 0; const t = setInterval(() => { if (pick() || ++n > 40) clearInterval(t); }, 500);
});
document.addEventListener('click', (e) => { // What's new: fly to Rio de Janeiro (hills all round the city) and stand on them
  if (!e.target.closest?.('[data-try-hill]')) return;
  closeNotes(); globe.pointOfView({ lat: -22.9519, lng: -43.2105, altitude: 0.004 }, reduceMotion ? 0 : 2500);
  setTimeout(() => { if (!((tilter?.get() ?? 0) > 0)) toggleTiltView(); else openHill(); }, reduceMotion ? 50 : 2700);
});
document.addEventListener('keydown', (e) => { if (!e.target.matches('input, select, textarea') && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'v' || e.key === 'V')) toggleTiltView(); });
{ // Shift + drag up or down tilts by hand (the drag does not also turn the globe)
  let drag = null; const el = $('#globe');
  el?.addEventListener('pointerdown', (e) => { if (!e.shiftKey || e.button !== 0) return; drag = { y: e.clientY, from: tilter?.get() ?? 0 }; controls.enabled = false; el.setPointerCapture(e.pointerId); e.stopPropagation(); loadTilt(); }, true);
  el?.addEventListener('pointermove', (e) => { if (drag && tilter) tilter.set(drag.from + (drag.y - e.clientY) * 0.3); });
  const end = () => { if (drag) { drag = null; controls.enabled = true; } };
  el?.addEventListener('pointerup', end); el?.addEventListener('pointercancel', end);
}
globe.scene().add(air);
// v2.52 the photoreal Earth: physical air on the ground and beyond its edge, the real clouds of the last three hours
var earthfx = installEarthFx({ globe, R, eclipse, eclipseGlsl: `${ECLIPSE_UNIFORMS}\n${MOON_SHADOW}`, earthMaterial: dayNightMaterial, airMaterial, sunDir: dayNightMaterial.uniforms.sunDir, wake: (ms) => gov?.wake(ms), quality: () => perf?.q?.fx ?? 1, onCredit: () => writeAttribution() });
airMaterial.uniforms.allDay = dayNightMaterial.uniforms.allDay;
updateShade();
// Space behind the globe: the real star sky with the Milky Way, the Sun, the Moon and the planets where they really are
// (cosmos.js). Click one to fly there. Shown with the night theme; exploring works in both.
globe.camera().far = Math.max(globe.camera().far, 12000); globe.camera().updateProjectionMatrix();
const cosmos = installCosmos({
  globe, now: () => clock.date(), earthMaterial: dayNightMaterial, eclipse, watchEclipse: (e) => watchEclipse(e), placeName: (a, b) => placeName(a, b), reduceMotion, esc,
  openNotes: (t, h, k) => openNotes(t, h, k), closeNotes: () => closeNotes(), factsHtml: (r) => factsHtml(r), refsHtml: (r) => refsHtml(r),
  wake: (ms) => gov?.wake(ms), onChange: (id) => { state.space = id; holo?.sync(); setTimeout(() => scenes?.update(), 0); if (id) { document.querySelector('.hovertip')?.setAttribute('hidden', ''); setTimeout(() => setHover(null), 0); } setTimeout(writeHash, 0); },
});
cosmos.setBodies(state.on.has('planets'));
// The theme switches the night sky (stars, Moon, planets) on and off and dims the air on the day theme's paper.
const stars = { set visible(v) { cosmos.setDark(v); airMaterial.uniforms.strength.value = v ? 1 : 0.7; }, get visible() { return cosmos.stars.visible; } };
installTheme({ globe, stars, button: $('#theme-toggle') });
// Sharper Earth: once the page is idle, add the relief and water maps, then swap the quick 2K day/night textures for 4K.
(window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 4000 }) : (f) => setTimeout(f, 2500))(() => {
  const u = dayNightMaterial.uniforms; const texel = u.texel.value;
  loader.load('textures/earth-topology.png', (t) => { u.topo.value = t; texel.set(1 / t.image.width, 1 / t.image.height); gov?.wake(300); });
  loader.load('textures/earth-water.png', (t) => { u.water.value = t; gov?.wake(300); });
  // The 4K pair is 2.2 MB: skipped when the browser asks to save data or the connection is slow, and fetched only
  // after the live layers have had a few seconds to arrive, so it never holds up the planes or the earthquakes.
  const net = navigator.connection; if (net?.saveData || /(^|-)2g|3g/.test(net?.effectiveType ?? '')) return;
  setTimeout(sharper4k, 6000);
});
function sharper4k() {
  const aniso = globe.renderer().capabilities.getMaxAnisotropy?.() ?? 1; // sharper when the globe is seen at an angle
  loader.load('textures/earth-blue-marble.jpg', (t) => { t.anisotropy = Math.min(8, aniso); t.colorSpace = dayNightMaterial.uniforms.dayTexture.value.colorSpace; dayNightMaterial.uniforms.dayTexture.value = t; });
  loader.load('textures/earth-night.jpg', (t) => { t.anisotropy = Math.min(8, aniso); dayNightMaterial.uniforms.nightTexture.value = t; });
}
// The globe fills the stage between the drawers; it is resized whenever a drawer opens or closes.
const stageSize = { w: innerWidth, h: innerHeight };
{ const gEl = $('#globe'); const fit = () => { const w = gEl.clientWidth; const h = gEl.clientHeight; if (!w || !h || (w === stageSize.w && h === stageSize.h && globe.width() === w)) return; stageSize.w = w; stageSize.h = h; globe.width(w).height(h); markers?.setViewport(h); perf?.refit?.(); gov?.wake(600); }; new ResizeObserver(() => requestAnimationFrame(fit)).observe(gEl); requestAnimationFrame(fit); }

function restylePolygons() {
  globe.polygonCapColor((d) => (d.country ? (d.country === state.hover ? 'rgba(227,181,91,0.20)' : 'rgba(0,0,0,0)') : val(d.cap, d)));
  globe.polygonStrokeColor((d) => (d.country ? (d.country === state.hover ? 'rgba(227,181,91,1)' : 'rgba(238,243,246,0.26)') : val(d.stroke, d)));
}

// ------------------------------------------------------------------ base-map switching
let booted = false; // set once the layer panel exists; before that a layer is switched on by adding it to state.on
function setBase(base) {
  if (!TILE[base] && !TEX[base]) return; // v2.58 an unknown style name (a plugin, the console) changes nothing
  // The Weather style brings the weather layer with it and takes it away again when you leave, unless the layer
  // was already on before you picked the style. A page opened in the Weather style (a reload or a shared link, whose
  // address lists the weather layer too) counts as the style bringing it, so leaving the style still clears it.
  if (base === 'weather' && !state.excluded?.has('skyfx') && (!booted || !state.on.has('skyfx'))) { state.wxStyle = true; if (booted) toggleLayer('skyfx', true); else state.on.add('skyfx'); }
  if (state.base === 'weather' && base !== 'weather' && state.wxStyle) { state.wxStyle = false; if (state.on.has('skyfx')) toggleLayer('skyfx', false); }
  state.base = base; state.detailTiles = null;
  document.querySelectorAll('[role="radio"][data-base]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.base === base)));
  viewLabel();
  applyBase();
  refreshLayer('sun');
  writeHash();
}
// Under the map tiles: globe.gl hides its sphere while tiles are on, so until they arrive (or when they cannot load
// at all, offline or blocked) the view was black. The Sun-lit Earth now shows through instead (v2.17).
/** The Sun-lit Earth under the tiles: the same shader and uniforms as the globe's, but it never writes depth (v2.33). */
function backdropMaterial() {
  const m = dayNightMaterial.clone(); m.uniforms = dayNightMaterial.uniforms; m.depthWrite = false; return m;
}
function tileBackdrop(on) {
  let underTiles = tileBackdrop.mesh; // kept on the function: this can run before the module reaches this line
  if (on && !underTiles) {
    let g = null; globe.scene().traverse((o) => { if (!g && o.__globeObjType === 'globe') g = o; });
    if (!g) { if ((tileBackdrop.tries = (tileBackdrop.tries ?? 0) + 1) < 120) requestAnimationFrame(() => tileBackdrop(!!(TILE[state.base] ?? (state.detailTiles && TILE[state.detailTiles])))); return; } // the globe joins the scene a moment after it is ready
    // v2.33: drawn first and without writing depth, so the map tiles always cover it. Before, it sat 3 km under the
    // ground and the big, coarse tiles of the first zoom levels cut through it while zooming in: spiky shards of the
    // shaded Earth flickering through the map. A plain sphere further down (3 % of the radius) still writes depth,
    // so markers on the far side of the planet stay hidden where tiles have not arrived yet.
    underTiles = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9995, 128, 64), backdropMaterial());
    underTiles.renderOrder = -10; underTiles.rotation.y = -Math.PI / 2; underTiles.raycast = () => {}; underTiles.name = 'under-tiles';
    const occluder = new THREE.Mesh(new THREE.SphereGeometry(R * 0.97, 64, 32), new THREE.MeshBasicMaterial({ colorWrite: false }));
    occluder.renderOrder = -11; occluder.raycast = () => {}; underTiles.add(occluder);
    g.add(underTiles); tileBackdrop.mesh = underTiles;
  }
  if (underTiles) underTiles.visible = on;
  // globe.gl puts a black sphere just under its tiles; with the backdrop no longer writing depth it would paint over
  // it, so while the backdrop shows that sphere only writes depth (it still hides the far side of the planet).
  underTiles?.parent?.traverse((o) => { if (o.isMesh && o !== underTiles && o.parent !== underTiles && o.geometry?.type === 'SphereGeometry' && o.material?.type === 'MeshBasicMaterial' && o.material.color?.getHex() === 0) o.material.colorWrite = !on; });
}
function applyBase() {
  const tiles = TILE[state.base] ?? (state.detailTiles && TILE[state.detailTiles]);
  tileBackdrop(!!tiles);
  if (tiles) {
    globe.globeTileEngineMaxLevel(tiles.max).globeTileEngineUrl(tiles.url);
  } else {
    globe.globeTileEngineUrl(null);
    dayNightMaterial.uniforms.mute.value = state.base === 'weather' ? 0.62 : 0;
    dayNightMaterial.uniforms.allDay.value = state.base === 'vivid' ? 1 : 0;
    if (SHADED.has(state.base)) { updateSun(); globe.globeMaterial(dayNightMaterial); } else {
      globe.globeMaterial(defaultMaterial);
      globe.globeImageUrl(TEX[state.base].img).bumpImageUrl(TEX[state.base].bump ?? null);
    }
  }
  updateSun(); updateShade();
  if (state.base === 'gibs') globe.globeTileEngineClearCache();
  $('#gibs-pick').hidden = state.base !== 'gibs';
  const credit = tiles ? tiles.attr : TEX[state.base].attr; closeNote.credit = credit;
  setTimeout(() => { const g = $('#gibs-date'); if (g) g.textContent = gibsDate(); });
  writeAttribution();
}
function writeAttribution() {
  const credit = closeNote.credit; const cl = earthfx?.shell.visible ? ` · ${earthfx.credit()}` : '';
  $('#attribution').innerHTML = `${closeNote.text ? `<b class="close-note">${esc(closeNote.text)}</b> · ` : ''}${credit}${cl} · Built on <a href="https://github.com/koala73/worldmonitor">World Monitor</a> by Elie Habib · <a href="#" data-open-about>Sources and licence</a>`;
}

// ------------------------------------------------------------------ layers: load + compose
function flightsChip(d) {
  const el = document.getElementById('flights-chip'); if (!el) return;
  el.hidden = !d?.ac?.length || !state.on.has('aircraft');
  if (el.hidden) return;
  const age = d.snapshotAge != null ? ` <small>${d.snapshotAge < 1.5 ? 'just now' : `${Math.round(d.snapshotAge)} min old`}</small>` : ' <small>live</small>';
  el.innerHTML = `${glyphSvg('plane', '#8ecbff', 16)} ${d.ac.length.toLocaleString()}${age}`;
}
const agoShort = (t) => { const m = (Date.now() - t) / 60_000; return m < 1.5 ? 'just now' : m < 90 ? `${Math.round(m)} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; }; // offline mode
async function refreshLayer(id, { soft = false } = {}) {
  const l = layerById[id];
  if (!l || !state.on.has(id)) return;
  if (soft && state.data[id]) { state.chan[id] = l.channels(state.data[id], ctx()); return scheduleCompose(); }
  const first = !state.data[id];
  if (first) setLStatus(id, 'loading');
  const t0 = Date.now(); // offline mode: did this load come from copies saved on the device?
  try {
    const data = await l.load(state.opts[id], ctx());
    state.data[id] = data;
    state.chan[id] = l.channels(data, ctx());
    state.loadedAt[id] = Date.now();
    const snap = data && (data.snapshot || Object.values(data).some?.((g) => g?.snapshot));
    const savedAt = isOffline() ? servedSince(t0) : 0; // offline mode
    setLStatus(id, 'ok', savedAt ? `Offline: showing what this device saved ${agoShort(savedAt)}.` : data?.statusNote ?? (snap ? 'Live source unreachable — showing the bundled snapshot' : ''));
    if (id === 'aircraft') flightsChip(data);
    if (state.pendingSel) setTimeout(() => trySharedSel(id), 0);
  } catch (err) {
    console.warn(err);
    state.loadedAt[id] = Date.now(); // back off until the layer's next refresh
    setLStatus(id, 'error', isOffline() ? 'Offline, and this device has no saved copy of this layer yet (or it is too old to be right). It fills in when the internet is back.' /* offline mode */ : err.help ?? `Could not load: ${err.message}. The source may be down or blocked by your network; try again later.`);
  }
  compose();
}
const viewOf = (pov) => {
  const a = pov.altitude; const horizon = Math.acos(1 / (1 + a)) * astro.R_EARTH_KM; // km to the horizon
  return { lat: pov.lat, lng: pov.lng, altitude: a, radiusKm: Math.min(horizon, a * astro.R_EARTH_KM * 0.95 + 5) };
};
const fatLines = (lines, opts) => buildFatLines((a, b, c) => globe.getCoords(a, b, c), lines, opts);
const ctx = () => ({ now: clock.date(), live: clock.isLive(), base: state.base, hover: state.hover, pov: state.pov, view: viewOf(state.pov), outlineMesh, fatLines, globe, THREE });

const meshCache = {};
function outlineMesh(key, features, color = 0xeef3f6, opacity = 0.3, alt = 0.004) {
  if (meshCache[key]) return meshCache[key];
  const pos = [];
  const ring = (r) => { for (let i = 0; i + 1 < r.length; i++) { const a = globe.getCoords(r[i][1], r[i][0], alt); const b = globe.getCoords(r[i + 1][1], r[i + 1][0], alt); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); } };
  for (const f of features) {
    const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const p of polys) for (const r of p) ring(r);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  obj.raycast = () => {};
  meshCache[key] = { obj };
  return meshCache[key];
}

// Point-in-polygon country lookup (ray casting, bbox pre-filter).
let countryIndex = null;
function countryAt(lat, lng) {
  const fs = state.data.borders; if (!fs) return null;
  countryIndex ??= fs.map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let x0 = 180; let x1 = -180; let y0 = 90; let y1 = -90;
    for (const p of polys) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { f, polys, bb: [x0, x1, y0, y1] };
  });
  const inRing = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c; } return c; };
  for (const c of countryIndex) {
    const [x0, x1, y0, y1] = c.bb; if (lng < x0 || lng > x1 || lat < y0 || lat > y1) continue;
    for (const p of c.polys) if (inRing(p[0]) && !p.slice(1).some(inRing)) return c.f;
  }
  return null;
}

let composeQueued = false;
function scheduleCompose() { if (composeQueued) return; composeQueued = true; requestAnimationFrame(() => { composeQueued = false; compose(); }); }
// push(...big) overflows the call stack past ~100,000 items (the full plate-reader and camera sets do), so append in a loop
function appendAll(dst, src) { for (let i = 0; i < src.length; i++) dst.push(src[i]); }
function compose() {
  const acc = { points: [], rings: [], paths: [], arcs: [], polygons: [], labels: [], particles: [], html: [], custom: [], pick: [], hexes: [], lines: [] };
  for (const l of LAYERS) {
    if (!state.on.has(l.id)) continue;
    const ch = state.chan[l.id];
    if (!ch) continue;
    for (const k of Object.keys(acc)) if (ch[k]) appendAll(acc[k], ch[k]);
  }
  for (const k of Object.keys(state.tool)) appendAll(acc[k], state.tool[k]);
  if (acc.rings.length) acc.custom.push(pulses.wrap); // all pulsing rings: one GPU-animated object (pulses.js)
  compose.animating = acc.rings.length > 0 || acc.custom.some((c) => c.animating) || acc.particles.length > 0 || acc.arcs.some((a) => a.animMs) || acc.paths.some((p) => p.animMs);
  gov?.wake(500);
  document.body.classList.toggle('close', state.pov.altitude < 0.025);
  // Only hand globe.gl the channels whose contents actually changed — re-digesting
  // unchanged paths/polygons every tick is what makes globes stutter.
  const markerDirty = ['points', 'labels', 'pick'].some((k) => { const prev = compose.last[k]; const sig = acc[k]; return !(prev && prev.length === sig.length && prev.every((x, i) => x === sig[i])); }) || compose.forceMarkers;
  if (markerDirty) { compose.forceMarkers = false; for (const k of ['points', 'labels', 'pick']) compose.last[k] = acc[k]; markerPass(acc); }
  for (const k of Object.keys(acc)) {
    if (k === 'points' || k === 'labels' || k === 'pick') continue;
    const sig = acc[k];
    const prev = compose.last[k];
    if (prev && prev.length === sig.length && prev.every((x, i) => x === sig[i])) continue;
    compose.last[k] = sig;
    SETTERS[k](sig);
    if (k === 'paths' || k === 'arcs' || k === 'rings' || k === 'hexes' || k === 'polygons') keeper?.schedule();
  }
}

compose.last = {};

// ---- Fast markers: columns in one instanced mesh, the nearest markers as sprite pins (with a label card
// for the closest ones), names as cached sprites, and a lat/lng grid index for hover and click.
state.index = new GeoIndex(0.5); state.elevated = []; const idxCache = new WeakMap();
function markerPass(acc) {
  const v = viewOf(state.pov); const q = perf.q;
  markers.setCamera(state.pov.altitude);
  const pts = filterByGlyph(acc.points); const labels = acc.labels;
  const selD = state.selected?.d;
  const pins = []; const cols = [];
  {
    const perLayer = {}; const far = v.altitude > 1.1; const lat0 = v.lat; const cosl = Math.cos(lat0 * Math.PI / 180);
    const cand = [];
    for (const p of pts) {
      const l = p.ref && layerById[p.ref.layer];
      if (!l?.pin) { cols.push(p); continue; }
      const dy = (p.lat - lat0) * 111; const dx = (p.lng - v.lng) * 111 * cosl; const km = Math.sqrt(dx * dx + dy * dy);
      if (km > v.radiusKm) { cols.push(p); continue; }
      cand.push({ p, km, l });
    }
    // Up close the nearest things win; from far away the most important ones do (taller column = bigger quake, bigger plant…).
    // Hysteresis: whatever was shown last time keeps a head start, so symbols and cards don't swap around every time the camera stops.
    const prev = markerPass.prev ?? new Set(); const keep = (c) => (prev.has(c.p.ref?.d) ? 1 : 0);
    if (far) cand.sort((x, y) => (y.p.alt ?? 0) * (1 + 0.5 * keep(y)) - (x.p.alt ?? 0) * (1 + 0.5 * keep(x)) || x.km - y.km);
    else cand.sort((x, y) => x.km * (keep(x) ? 0.6 : 1) - y.km * (keep(y) ? 0.6 : 1));
    if (cand.length > 1500) { for (const c of cand.slice(1500)) cols.push(c.p); cand.length = 1500; }
    // The thing you clicked always stays a pin — it is never clustered away or dropped when you zoom in.
    const si = selD ? cand.findIndex((c) => c.p.ref?.d === selD) : -1;
    if (si > 0) cand.unshift(cand.splice(si, 1)[0]);
    // Declutter in screen space, like a web map: the nearest markers win, cards never overlap,
    // and markers too close to a kept one fold into it as a "+N" cluster badge.
    const placed = []; const cards = []; state.clustered = [];
    if (v.altitude < 0.12) { // v2.11: things at the very same spot fan out round it, each with its own symbol (space objects are never pins)
      const spot = new Map(); for (const c of cand) { const k = `${Math.round(c.p.lat * 1e4)},${Math.round(c.p.lng * 1e4)}`; (spot.get(k) ?? spot.set(k, []).get(k)).push(c); }
      const kpx = kmPerPx();
      // the ring is wide enough that neighbouring symbols sit at least 32 px apart, so none of them folds into another
      let gi = 0;
      for (const g of spot.values()) if (g.length > 1 && g.length <= 24) { gi++; const rkm = kpx * Math.max(30, 16 / Math.sin(Math.PI / g.length)); g.forEach((c, k) => { const a = (2 * Math.PI * k) / g.length; c.grp = gi; c.at = { lat: c.p.lat + (rkm * Math.sin(a)) / 111, lng: c.p.lng + (rkm * Math.cos(a)) / (111 * Math.max(0.05, Math.cos(c.p.lat * Math.PI / 180))) }; }); }
    }
    for (const c of cand) {
      const isSel = !!selD && c.p.ref?.d === selD;
      if (!isSel && (pins.length >= (far ? Math.min(q.pins, 48) : q.pins) || (perLayer[c.l.id] ?? 0) >= q.pinsPerLayer)) { cols.push(c.p); continue; } // v2.78 from orbit, fewer symbols: a calmer, clearer planet
      const at = c.at ?? c.p; const sc = globe.getScreenCoords(at.lat, at.lng, markers.floatAlt);
      if (!sc || sc.x < -40 || sc.y < -40 || sc.x > stageSize.w + 40 || sc.y > stageSize.h + 40) { cols.push(c.p); continue; }
      const hitsCard = !c.grp && cards.some((r) => sc.x + 14 > r.x0 && sc.x - 14 < r.x1 && sc.y + 14 > r.y0 && sc.y - 14 < r.y1);
      const near = placed.find((o) => (!c.grp || o.grp !== c.grp) && Math.abs(o.x - sc.x) < (far ? 34 : 22) && Math.abs(o.y - sc.y) < (far ? 34 : 26)) ?? (hitsCard ? placed.reduce((b, o) => (!b || Math.hypot(o.x - sc.x, o.y - sc.y) < Math.hypot(b.x - sc.x, b.y - sc.y) ? o : b), null) : null);
      if (near && !isSel) { near.pin.more = (near.pin.more ?? 0) + 1; (near.pin.members ??= []).push(c.p); if (v.altitude > 0.3 && !far) cols.push(c.p); else state.clustered.push(c.p); continue; } // up close the "+N" badge stands in for the column
      perLayer[c.l.id] = (perLayer[c.l.id] ?? 0) + 1;
      const icon = typeof c.l.pin === 'function' ? c.l.pin(c.p.ref.d) : c.l.pin;
      // From far away a card is just the name (fewer words over the planet); the kind and place come back as you zoom in, and on hover
      const [title, sub0] = tipParts(c.p); const sub = far && !isSel ? '' : sub0;
      const rect = { x0: sc.x + 14, x1: sc.x + 40 + Math.min(240, 7.2 * Math.max(title.length, sub.length * 0.9)), y0: sc.y - 18, y1: sc.y + 18 };
      const cardFree = isSel || !c.grp && cards.length < (far ? Math.min(6, q.cards) : q.cards) && !cards.some((r) => r.x0 < rect.x1 && rect.x0 < r.x1 && r.y0 < rect.y1 && rect.y0 < r.y1)
        && !placed.some((o) => o.x + 14 > rect.x0 && o.x - 14 < rect.x1 && o.y + 14 > rect.y0 && o.y - 14 < rect.y1);
      if (cardFree) cards.push(rect);
      // bigger things get bigger symbols: size follows the marker's radius (magnitude, megawatts, networks…)
      const size = Math.round(Math.max(24, Math.min(38, 20 + (c.p.r ?? 0.22) * 36)) / 2) * 2;
      const pin = { lat: at.lat, lng: at.lng, home: c.at ? { lat: c.p.lat, lng: c.p.lng } : null, alt: c.p.alt, icon, size, color: solid(c.p.color, c.l.swatch), title, sub, detailed: cardFree, selected: isSel, ref: c.p.ref, tip: c.p.tip };
      pins.push(pin); placed.push({ x: sc.x, y: sc.y, pin, grp: c.grp });
    }
  }
  markerPass.prev = new Set(pins.map((p) => p.ref?.d));
  // Names never overlap each other or a symbol: place them greedily, biggest first, and drop any that would collide.
  const boxes = pins.map((p) => { const s = globe.getScreenCoords(p.lat, p.lng, markers.floatAlt); return s ? { x0: s.x - 15, x1: s.x + (p.detailed ? 260 : 15), y0: s.y - 17, y1: s.y + 17 } : null; }).filter(Boolean);
  const lbl = [];
  const sortedLabels = labels.map((l, i) => [l, i]).sort((a, b) => (b[0].size ?? 1) - (a[0].size ?? 1) || a[1] - b[1]).map(([l]) => l);
  const cam = globe.camera().position; const camL = cam.length(); const horizon = R / camL;
  const facing = (lat, lng) => { const w = globe.getCoords(lat, lng, 0); return (w.x * cam.x + w.y * cam.y + w.z * cam.z) / (Math.hypot(w.x, w.y, w.z) * camL) > horizon + 0.01; };
  for (const l of sortedLabels) {
    if (lbl.length >= q.labels) break;
    if (!facing(l.lat, l.lng)) continue; // far side of the planet: not drawn, so it must not block anything
    const size = l.px ? l.size : Math.max(11, Math.min(16, (l.size ?? 1) * 12));
    const text = l.text ?? '';
    if (text) {
      const s = globe.getScreenCoords(l.lat, l.lng, markers.floatAlt);
      if (s) {
        const box = { x0: s.x - 4, x1: s.x + 12 + text.length * size * 0.56, y0: s.y - size * 0.8, y1: s.y + size * 0.8 };
        if (boxes.some((b) => box.x0 < b.x1 && b.x0 < box.x1 && box.y0 < b.y1 && b.y0 < box.y1)) continue;
        boxes.push(box);
      }
    }
    lbl.push({ lat: l.lat, lng: l.lng, alt: l.alt ?? 0.004, text, color: solid(l.color, '#eef3f6'), size, ref: l.ref, tip: l.tip });
  }
  markers.setPoints(cols.length > q.columns ? cols.slice(0, q.columns) : cols, zk());
  markers.setSprites(pins, lbl);
  // Index for hover and click. Things well above the ground are picked in screen space instead. Each layer's
  // index is cached against its data arrays and only rebuilt when they change (or the zoom band does).
  const cell = v.altitude < 0.05 ? 0.05 : v.altitude < 0.5 ? 0.25 : 1;
  const parts = []; const elevated = [];
  const build = (arr) => { const idx = new GeoIndex(cell); const el = []; for (const p of arr) { if (!p.ref) continue; if ((p.alt ?? 0) > 0.03) el.push(p); else idx.add(p); } return { idx, el }; };
  const use = (arr, cacheable) => {
    if (!arr?.length) return;
    let c = cacheable ? idxCache.get(arr) : null;
    if (!c || c.cell !== cell || c.v !== arr.__v) { c = { ...build(arr), cell, v: arr.__v }; if (cacheable) idxCache.set(arr, c); }
    parts.push(c.idx); for (const p of c.el) elevated.push(p);
  };
  for (const l of LAYERS) {
    if (!state.on.has(l.id)) continue; const ch = state.chan[l.id]; if (!ch) continue;
    const filtered = state.hideGlyph[l.id]?.size;
    use(filtered ? filterByGlyph(ch.points ?? []) : ch.points, !filtered); use(ch.pick, true);
  }
  use(state.tool.points, false); use(state.tool.pick, false); use(lbl, false);
  state.index = new MultiIndex(parts); state.elevated = elevated;
  cullSprites();
}
// Symbol filters: click a symbol in a layer's key to hide or show that kind (e.g. only wildfires).
state.hideGlyph = {};
function filterByGlyph(pts) {
  const active = Object.entries(state.hideGlyph).filter(([, set]) => set.size);
  if (!active.length) return pts;
  const hide = Object.fromEntries(active);
  return pts.filter((p) => { const set = p.ref && hide[p.ref.layer]; return !set || !set.has(itemGlyph(p.ref)); });
}
function toggleGlyph(layerId, g) {
  const set = (state.hideGlyph[layerId] ??= new Set());
  if (set.has(g)) set.delete(g); else set.add(g);
  document.querySelectorAll(`[data-gfilter="${layerId}:${g}"]`).forEach((b) => b.setAttribute('aria-pressed', String(!set.has(g))));
  compose.forceMarkers = true; compose();
}
/** Kinds actually on the map for a layer right now (so the key only lists what you can see). */
function presentGlyphs(l) {
  const pts = state.chan[l.id]?.points; if (!pts?.length) return new Set();
  const out = new Set(); for (const p of pts) { const g = itemGlyph(p.ref); if (g) out.add(g); if (out.size >= l.legend.length) break; } return out;
}
function chipsInner(l) {
  const have = presentGlyphs(l); const hidden = state.hideGlyph[l.id] ?? new Set();
  return l.legend.filter(([g]) => have.has(g) || hidden.has(g)).map(([g, label, c]) => `<button class="lchip" data-gfilter="${l.id}:${g}" aria-pressed="${!hidden.has(g)}" title="Show or hide: ${esc(label)}">${glyphSvg(g, c ?? l.swatch, 16)}<span>${esc(label.replace(/ \(.*\)$/, ''))}</span></button>`).join('');
}
function renderChips(id) {
  const l = layerById[id]; const el = document.querySelector(`[data-lchips="${id}"]`); if (!l?.legend || !el) return;
  const html = state.on.has(id) ? chipsInner(l) : ''; if (el.innerHTML !== html) el.innerHTML = html; el.hidden = !html;
}
const legendChips = (l) => (l.legend ? `<div class="lchips" data-lchips="${l.id}" role="group" aria-label="Show or hide kinds" ${state.on.has(l.id) ? '' : 'hidden'}>${state.on.has(l.id) ? chipsInner(l) : ''}</div>` : '');
function tipParts(p) {
  const m = /<b>([\s\S]*?)<\/b>(?:<span>([\s\S]*?)<\/span>)?/.exec(p.tip ?? '');
  const clean = (x) => (x ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  return [clean(m?.[1]) || p.label || '', clean(m?.[2])];
}
const solid = (c, fb) => (typeof c === 'string' && (c.startsWith('#') || c.startsWith('rgb')) ? c.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)') : fb);
// Hide sprites on the far side of the planet (sprites ignore depth so they never clip into the ground).
function cullSprites() {
  const c = globe.camera().position; const cl = c.length();
  for (const sp of markers.pool) {
    if (!sp.userData.d) continue;
    if (!sp.userData.want) { sp.visible = false; continue; }
    // Fade sprites out as they reach the planet's edge instead of letting them pile up on the rim and pop.
    // The fade works on the angle to the horizon, not its cosine: close to the ground the horizon is only a few
    // degrees away, and a fixed cosine band would fade out a pin standing right under the camera.
    const p = sp.position; const dot = (p.x * c.x + p.y * c.y + p.z * c.z) / (p.length() * cl);
    const ang = Math.acos(Math.min(1, dot)); const horizon = Math.acos(Math.min(1, R / cl));
    const fade = Math.max(0, Math.min(1, (horizon - ang) / (horizon * (sp.userData.pin ? 0.12 : 0.2))));
    sp.visible = fade > 0.02; sp.material.opacity = fade;
  }
}
const plainTip = (t) => String(t ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
// every outer ring clockwise, so the globe fills the area inside it and not the rest of the planet (see smallSide)
const SIDED = new WeakMap();
const sidedPoly = (p) => { if (!p?.geometry || typeof p.geometry !== 'object') return p; let g = SIDED.get(p.geometry); if (!g) { g = smallSide(p.geometry); SIDED.set(p.geometry, g); } return g === p.geometry ? p : { ...p, geometry: g }; };
const SETTERS = {
  rings: (d) => pulses.set(d), paths: (d) => globe.pathsData(d), arcs: (d) => globe.arcsData(d),
  polygons: (d) => globe.polygonsData(d.map(sidedPoly)), particles: (d) => globe.particlesData(d),
  html: (d) => globe.htmlElementsData(d), custom: (d) => globe.customLayerData(d), pick: () => {}, lines: (d) => { state.lineSets = d; },
  hexes: (d) => globe.hexBinResolution(state.pov.altitude < 0.006 ? 9 : state.pov.altitude < 0.02 ? 8 : state.pov.altitude < 0.07 ? 7 : 6).hexBinPointsData(d),
};

// Periodic refresh — each layer declares its own cadence.
setInterval(() => {
  const now = Date.now();
  for (const l of LAYERS) if (l.refresh && state.on.has(l.id) && now - (state.loadedAt[l.id] ?? 0) >= l.refresh) refreshLayer(l.id);
  updateSun();
}, 1000);
// Time machine: while the clock runs faster than real time (or has been moved), time-driven layers
// (Sun, stations, satellites, earthquake replay) are recomputed several times a second.
setInterval(() => {
  if (clock.isLive()) { state.eclipseEnd = null; return; }
  if (state.eclipseEnd && clock.now() >= state.eclipseEnd && !clock.paused) { state.eclipseEnd = null; clock.pause(true); tickClock(); toast('The eclipse is over. Press Live to come back to now, or play on.'); }
  updateSun();
  for (const l of LAYERS) if (l.timeDriven && state.on.has(l.id) && state.data[l.id]) state.chan[l.id] = l.channels(state.data[l.id], ctx());
  scheduleCompose();
}, 300);

// ------------------------------------------------------------------ layer panel
function countOf(id) {
  const l = layerById[id]; const ch = state.chan[id]; const d = state.data[id];
  if (!ch || !d) return '';
  if (l.count) return l.count(d);
  const n = ch.pick?.length || (ch.points?.length ?? 0) + (ch.labels?.length ?? 0) + (ch.paths?.length ?? 0) + (ch.polygons?.length ?? 0) + (ch.arcs?.length ?? 0) + (ch.particles ?? []).reduce((s2, g) => s2 + g.pts.length, 0);
  return n ? n.toLocaleString() : '';
}
function updateCount(id) { const el = document.querySelector(`[data-count="${id}"]`); if (el) el.textContent = state.on.has(id) ? countOf(id) : ''; }
function setLStatus(id, s, note = '') {
  state.lstatus[id] = { s, note };
  if (s !== 'loading') setTimeout(() => updateCount(id), 0);
  const dot = document.querySelector(`[data-status="${id}"]`);
  if (dot) { dot.dataset.s = s; dot.title = note || (s === 'ok' ? 'Loaded' : s === 'loading' ? 'Loading…' : ''); }
  const ln = document.querySelector(`[data-lnote="${id}"]`);
  if (ln) { ln.textContent = note; ln.dataset.s = s; ln.hidden = !note || !state.on.has(id) || s === 'loading'; }
  if (s === 'ok') renderChips(id);
  const lp = document.querySelector(`[data-lpanel="${id}"]`); const l = layerById[id];
  if (lp && l?.panel && s === 'ok' && !lp.contains(document.activeElement)) { lp.innerHTML = l.panel(state.data[id]); lp.hidden = !state.on.has(id); }
}
const PRESETS = [
  ['Connected planet', ['sun', 'borders', 'cities', 'cables', 'internet', 'power', 'aircraft', 'ships', 'radio', 'stations', 'satellites']],
  ['Live world', ['sun', 'borders', 'cities', 'quakes', 'events', 'alerts', 'news', 'aircraft', 'stations', 'launches']],
  ['Weather', ['sun', 'borders', 'cities', 'skyfx', 'wind', 'events', 'alerts']],
  ['Space & time', ['sun', 'borders', 'stations', 'satellites', 'launches', 'aurora']],
  ['Aviation', ['sun', 'borders', 'cities', 'airports', 'aircraft']],
  ['Cameras', ['borders', 'cities', 'cameras', 'alpr']],
  ['Crime & civic', ['borders', 'cities', 'crime', 'cameras']],
  ['Space', ['sun', 'stations', 'satellites', 'aurora']],
  ['Earth science', ['quakes', 'plates', 'events', 'grid', 'borders']],
  ['Infrastructure', ['cables', 'pipelines', 'routes', 'waterways', 'ports', 'datacenters', 'borders']],
];
state.pending = new Map();
function renderLayerPanel() {
  const presets = `<div class="presets" role="group" aria-label="Quick presets">${PRESETS.map(([n], i) => `<button class="chip" data-preset="${i}">${esc(n)}</button>`).join('')}<button class="chip" data-preset="clear">Clear all</button></div>`;
  const wantOn = (l) => (state.pending.has(l.id) ? state.pending.get(l.id) : state.on.has(l.id));
  const active = LAYERS.filter((l) => state.on.has(l.id));
  // "On the map": every active layer as a chip you can switch off in one click
  const activeHtml = `<div class="active-layers"><div class="al-head"><b>On the map</b><small>${active.length} layer${active.length === 1 ? '' : 's'}</small></div>
    <div class="al-list">${active.map((l) => `<button class="al" data-off="${l.id}" title="Hide ${esc(l.label)}" style="--sw:${l.swatch}">${layerGlyph(l) ? glyphSvg(layerGlyph(l), l.swatch, 14) : '<i class="dot"></i>'}<span>${esc(l.label.replace(/ \(.*\)$/, ''))}</span>${ui('close', 'x')}</button>`).join('') || '<span class="muted">Nothing yet: tick a layer below or pick a preset.</span>'}</div></div>`;
  const html = activeHtml + presets + GROUPS.map((g) => {
    const ls = LAYERS.filter((l) => l.group === g.id); const nOn = ls.filter((l) => state.on.has(l.id)).length;
    const collapsed = state.collapsed.has(g.id);
    return `
    <section class="group${collapsed ? ' collapsed' : ''}" data-group="${g.id}"><h3><button class="gtoggle" data-gtoggle="${g.id}" aria-expanded="${!collapsed}">${ui('chevron')}${esc(g.label)}</button><small>${nOn ? `${nOn} on · ` : ''}${ls.length}${g.note ? ` · ${esc(g.note)}` : ''}</small></h3>
      ${ls.map((l) => `
        <div class="layer${wantOn(l) ? ' is-on' : ''}" style="--sw:${l.swatch}" data-name="${esc(`${l.label} ${g.label}`.toLowerCase())}">
          <input type="checkbox" id="ly-${l.id}" data-layer="${l.id}" ${(state.pending.has(l.id) ? state.pending.get(l.id) : state.on.has(l.id)) ? 'checked' : ''}/>
          <label class="sw" for="ly-${l.id}" aria-hidden="true"></label>
          <label for="ly-${l.id}">${layerGlyph(l) ? glyphSvg(layerGlyph(l), l.swatch, 17) : ''}${layerName(l.label)}${l.fresh ? ' <em class="new">new</em>' : ''}${state.pending.has(l.id) ? ' <em class="pend">' + (state.pending.get(l.id) ? 'will show' : 'will hide') + '</em>' : ''}<span class="cnt" data-count="${l.id}">${state.on.has(l.id) ? countOf(l.id) : ''}</span></label>
          <span class="st" data-status="${l.id}" data-s="${state.lstatus[l.id]?.s ?? ''}"></span>
          <button class="learn" data-learn="${l.id}" aria-label="Learn about ${esc(l.label)}" title="Learn about this layer">${ui('info')}</button>
          ${(l.options ?? []).map((o) => optionHtml(l, o)).join('')}
          ${legendChips(l)}
          ${l.panel ? `<div class="lpanel" data-lpanel="${l.id}" ${state.on.has(l.id) && state.data[l.id] ? '' : 'hidden'}>${state.on.has(l.id) ? l.panel(state.data[l.id]) : ''}</div>` : ''}
          <p class="lnote" data-lnote="${l.id}" data-s="${state.lstatus[l.id]?.s ?? ''}" ${state.on.has(l.id) && state.lstatus[l.id]?.note && state.lstatus[l.id]?.s !== 'loading' ? '' : 'hidden'}>${esc(state.lstatus[l.id]?.note ?? '')}</p>
        </div>`).join('')}
    </section>`; }).join('');
  $('#layer-list').innerHTML = html;
  filterLayers();
  const n = state.pending.size;
  $('#apply-bar').hidden = n === 0;
  $('#apply-count').textContent = `${n} change${n === 1 ? '' : 's'} ready`;
}
// Layer filter (the box above the list): hides non-matching rows without re-rendering, so typing stays smooth.
function filterLayers() {
  const q = ($('#layer-filter')?.value ?? '').trim().toLowerCase(); const list = $('#layer-list');
  list.classList.toggle('filtering', !!q);
  list.querySelectorAll('.layer').forEach((el) => { el.hidden = !!q && !el.dataset.name.includes(q); });
  list.querySelectorAll('.group').forEach((g) => { g.hidden = !!q && !g.querySelector('.layer:not([hidden])'); });
}
state.collapsed = (() => { try { return new Set(JSON.parse(localStorage.getItem('global-intelligence-atlas-collapsed') ?? '[]')); } catch { return new Set(); } })();
function applyPending() {
  if (!state.pending.size) return;
  const shown = []; const hidden = [];
  for (const [id, on] of state.pending) { (on ? shown : hidden).push(layerById[id].label); }
  const changes = [...state.pending]; state.pending.clear();
  for (const [id, on] of changes) toggleLayer(id, on, { quiet: true });
  renderLayerPanel(); writeHash();
  toast([shown.length ? `Showing ${shown.join(', ')}` : '', hidden.length ? `Hidden ${hidden.join(', ')}` : ''].filter(Boolean).join(' · '));
}
function stage(id, on) {
  if (on === state.on.has(id)) state.pending.delete(id); else state.pending.set(id, on);
  renderLayerPanel();
}
function preset(i) {
  const want = i === 'clear' ? new Set() : new Set(PRESETS[i][1]);
  state.pending.clear();
  for (const l of LAYERS) if (want.has(l.id) !== state.on.has(l.id)) state.pending.set(l.id, want.has(l.id));
  renderLayerPanel(); applyPending();
}
function toast(msg, ms = 4200) {
  if (!msg) return;
  const t = $('#toast'); const showing = !t.hidden && !t.classList.contains('out'); t.textContent = msg; t.hidden = false; t.classList.remove('out'); if (!showing) pop(t); // v2.66 springs in
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.classList.add('out'); setTimeout(() => { t.hidden = true; }, 400); }, ms);
}
function optionHtml(l, o) {
  const v = state.opts[l.id][o.id];
  if (o.multi) return `<div class="opts" role="group" aria-label="${esc(o.label)}">${o.choices.map(([k, lab]) => `<button class="chip" data-opt="${l.id}:${o.id}:${k}" aria-pressed="${v.includes(k)}">${esc(lab)}</button>`).join('')}</div>`;
  return `<div class="opts"><select data-opt="${l.id}:${o.id}" aria-label="${esc(o.label)}">${o.choices.map(([k, lab]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select></div>`;
}
$('#layer-list').addEventListener('change', (e) => {
  const id = e.target.dataset.layer;
  if (id) return stage(id, e.target.checked);
  const [lid, oid] = (e.target.dataset.opt ?? '').split(':');
  if (lid) { state.opts[lid][oid] = e.target.value; delete state.data[lid]; refreshLayer(lid); }
});
$('#layer-list').addEventListener('click', (e) => {
  const off = e.target.closest('[data-off]'); if (off) { toggleLayer(off.dataset.off, false); renderLayerPanel(); toast(`Hidden: ${layerById[off.dataset.off].label}`); return; }
  const gt = e.target.closest('[data-gtoggle]');
  if (gt) { const id = gt.dataset.gtoggle; if (state.collapsed.has(id)) state.collapsed.delete(id); else state.collapsed.add(id); try { localStorage.setItem('global-intelligence-atlas-collapsed', JSON.stringify([...state.collapsed])); } catch { /* ignore */ } gt.closest('.group').classList.toggle('collapsed'); gt.setAttribute('aria-expanded', String(!state.collapsed.has(id))); return; }
  const pr = e.target.closest('[data-preset]'); if (pr) return preset(pr.dataset.preset === 'clear' ? 'clear' : Number(pr.dataset.preset));
  const learn = e.target.closest('[data-learn]');
  if (learn) return showLearn(learn.dataset.learn);
  const chip = e.target.closest('.chip[data-opt]');
  if (chip) {
    const [lid, oid, k] = chip.dataset.opt.split(':');
    const arr = state.opts[lid][oid]; const i = arr.indexOf(k);
    if (i >= 0) arr.splice(i, 1); else arr.push(k);
    chip.setAttribute('aria-pressed', String(i < 0));
    refreshLayer(lid);
  }
});
function toggleLayer(id, on, { quiet = false } = {}) {
  if (on && state.excluded?.has(id)) return; // left out of this edition
  state.pending.delete(id);
  layerById[id]?.onToggle?.(on);
  if (on) state.on.add(id); else { state.on.delete(id); updateCount(id); layerById[id]?.stop?.(); const lp = document.querySelector(`[data-lpanel="${id}"]`); if (lp) lp.hidden = true; }
  updateShade();
  const cb = document.getElementById(`ly-${id}`); if (cb) cb.checked = on;
  renderChips(id); const ln = document.querySelector(`[data-lnote="${id}"]`); if (ln && !on) ln.hidden = true;
  if (id === 'aircraft') flightsChip(on ? state.data.aircraft : null);
  if (on) refreshLayer(id); else compose();
  writeHash();
}

// ------------------------------------------------------------------ field notes
function openNotes(title, html, key = null) {
  // Sections (live feed, saved views, about, the tours list) open in the left drawer; details in the right one.
  const sect = (key && SECTION_FOR_KEY[key]) || SECTION_FOR_TITLE[title];
  if (sect && shell) { shell.show(sect, title, html, key ?? `section:${sect}`); return; }
  stopCameraMedia();
  state.notesKey = key;
  if (!key?.startsWith('flight:')) { flightState.selected = null; flightState.follow = false; }
  $('#notes-title').textContent = title;
  $('#notes-body').innerHTML = html;
  nasaMedia?.fill($('#notes-body')); // v2.64 the NASA photo rows on a machine's card
  const fresh = !$('#notes').classList.contains('open') || openNotes.key !== (key ?? title); openNotes.key = key ?? title;
  $('#notes').classList.add('open'); document.body.classList.add('right-open');
  if (fresh) requestAnimationFrame(() => cardIn($('#notes-body'))); // v2.66 the card assembles itself (motion.js); a card refreshing itself stays still
  // Back history: each card remembers how to reopen itself (a fresh copy, so live numbers stay live).
  const reopen = state.reopen ?? (() => openNotes(title, html, key)); state.reopen = null;
  if (state.histNav) state.histNav = false;
  else if (!key?.startsWith('flight:') || detailsHist.at(-1)?.key !== key) { detailsHist.push({ title, key, fn: reopen }); if (detailsHist.length > 30) detailsHist.shift(); cardPush(); }
  updateBack();
  // On narrower windows only one drawer at a time, so the globe never gets squeezed to a sliver.
  if (innerWidth < 1280 && document.body.classList.contains('left-open')) { shell?.close(); state.leftAuto = innerWidth > 860; }
  $('#notes-body').scrollTop = 0;
}
const detailsHist = [];
function updateBack() { const b = $('#notes-back'); if (!b) return; b.hidden = detailsHist.length < 2; if (!b.hidden) b.title = `Back to ${detailsHist.at(-2).title}`; }
// v2.58 The browser's Back button steps back through the cards you opened, then closes the last one, before it
// leaves the view. Each card adds one history entry ({ gia: 'card', depth }); closing a card takes its entries away.
const cardHist = { depth: 0, unwinding: false, pending: false, quietUntil: 0 };
function cardPush() {
  if (state.linking || state.noPush) return; // a card opened by a link or by Forward is already in the history
  if (cardHist.unwinding) { cardHist.pending = true; return; }
  cardHist.depth = Math.min(30, cardHist.depth + 1);
  try { history.pushState({ gia: 'card', depth: cardHist.depth }, '', location.href); } catch { /* sandboxed frame */ }
}
function cardUnwind() {
  if (cardHist.depth < 1 || cardHist.unwinding) return;
  const n = cardHist.depth; cardHist.depth = 0; cardHist.unwinding = true;
  setTimeout(() => { cardHist.unwinding = false; }, 1500); // in case the browser had fewer entries than that
  history.go(-n);
}
/** popstate for the card entries; false means this was a view link, for followLink. */
function cardPop(e) {
  const d = e.state?.gia === 'card' ? e.state.depth : 0;
  // the hashchange that follows this step can arrive after the app has already changed the address (leaving space,
  // say), so for a moment no link is followed at all, not only this same address
  const quiet = () => { cardHist.quietUntil = performance.now() + 1000; };
  if (cardHist.unwinding) { cardHist.unwinding = false; cardHist.depth = d; quiet(); writeHash(); if (cardHist.pending) { cardHist.pending = false; if (detailsHist.length) cardPush(); } return true; }
  if (d >= cardHist.depth) { cardHist.depth = d; return false; }
  const steps = cardHist.depth - d; cardHist.depth = d; quiet();
  if (d === 0 || detailsHist.length <= steps) closeNotes(true);
  else { detailsHist.splice(detailsHist.length - steps); const prev = detailsHist.at(-1); state.histNav = true; prev.fn(); updateBack(); writeHash(); }
  return true;
}
function detailsBack() { if (cardHist.depth >= 2 && !cardHist.unwinding) { history.back(); return; } if (detailsHist.length < 2) return; detailsHist.pop(); const prev = detailsHist.at(-1); state.histNav = true; prev.fn(); updateBack(); }
// An open earthquake draws its shaking, waves and aftershocks; take them away when another card replaces it.
function leaveQuake(prev, next) {
  if (prev?.layer === 'cities' && next?.d !== prev.d) { cityClose(); setTimeout(() => refreshLayer('cities', { soft: true }), 0); } // the city page's circle (citydetail.js)
  if ((prev?.layer === 'stations' || prev?.layer === 'satellites') && next?.d?.norad !== prev.d?.norad) { satClose(); setTimeout(() => refreshLayer(prev.layer, { soft: true }), 0); } // the satellite page's footprint and next orbit (satdetail.js)
  if (prev?.layer === 'launches' && next?.d?.id !== prev.d?.id) { launchClose(); setTimeout(() => refreshLayer('launches', { soft: true }), 0); } // the launch page's climb, orbit and landing spot (launchdetail.js)
  if (prev?.layer === 'nuclear' && next?.d !== prev.d) { nuclearClose(); setTimeout(() => refreshLayer('nuclear', { soft: true }), 0); } // the plant page's rings and wind arrow (nucleardetail.js)
  if (['waterways', 'pipelines', 'routes', 'datacenters'].includes(prev?.layer) && next?.d !== prev.d) { infraClose(); setTimeout(() => refreshLayer(prev.layer, { soft: true }), 0); } // the chokepoint, pipeline, route or data-centre page's marks (infradetail.js)
  if (['spaceports', 'minerals', 'mining'].includes(prev?.layer) && next?.d !== prev.d) { siteClose(); setTimeout(() => refreshLayer(prev.layer, { soft: true }), 0); } // the spaceport or mine page's marks (sitedetail.js)
  if (['conflicts', 'hotspots', 'bases'].includes(prev?.layer) && next?.d !== prev.d) { geoClose(); setTimeout(() => refreshLayer(prev.layer, { soft: true }), 0); } // the conflict, watch-region or base page's marks (geodetail.js)
  if (['economic', 'finance', 'cloud', 'ailabs'].includes(prev?.layer) && next?.d !== prev.d) { econClose(); setTimeout(() => refreshLayer(prev.layer, { soft: true }), 0); } // the market, cloud or lab page's marks (econdetail.js)
  if (prev?.layer === 'cables' && next?.d !== prev.d) { cableClose(); setTimeout(() => refreshLayer('cables', { soft: true }), 0); } // the cable page's flowing light and landing rings (cabledetail.js)
  if (prev?.layer === 'ports' && next?.d !== prev.d) { portClose(); setTimeout(() => refreshLayer('ports', { soft: true }), 0); } // the port page's circles (portdetail.js)
  if (prev?.layer === 'power' && next?.d !== prev.d) { powerClose(); setTimeout(() => refreshLayer('power', { soft: true }), 0); } // the plant page's ring and lines (powerdetail.js)
  if (prev?.layer === 'alerts' && next?.d !== prev.d) { alertClose(); setTimeout(() => refreshLayer('alerts', { soft: true }), 0); } // the alert page's rings (alertdetail.js)
  if (prev?.layer === 'events' && next?.d !== prev.d) { eventClose(); setTimeout(() => refreshLayer('events', { soft: true }), 0); } // the event page's rings, track and arrow (eventdetail.js)
  if (prev?.layer !== 'quakes' || (next?.layer === 'quakes' && next.d?.id === prev.d?.id)) return;
  quakeClose(); if (next?.layer !== 'quakes') setTimeout(() => refreshLayer('quakes', { soft: true }), 0);
}
function closeNotes(fromPop = false) { if (!fromPop) cardUnwind(); detailsHist.length = 0; updateBack(); $('#notes').classList.remove('open'); document.body.classList.remove('right-open'); if (state.leftAuto) { state.leftAuto = false; shell?.open(shell.current()); } stopCameraMedia(); state.notesKey = null; setTimeout(writeHash, 0); if (state.selected) { leaveQuake(state.selected, null); state.selected = null; compose.forceMarkers = true; scheduleCompose(); } if (openCountry.f) { countryClose(); refreshBorders(); } if (flightState.selected) { flightState.selected = null; flightState.follow = false; refreshLayer('aircraft', { soft: true }); } }
const isOpen = (key) => (state.notesKey === key && $('#notes').classList.contains('open')) || !!shell?.isOpen(key);
const linksHtml = (links) => (links?.length ? `<div class="links">${links.filter((l) => l.url).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>` : '');
const rowsHtml = (rows) => (rows?.length ? `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '');
/** Card figures: short values become tiles (the value large, its label small); long ones keep a full-width row. */
const factsHtml = (rows) => (rows?.length ? `<dl class="facts">${rows.map(([k, v]) => `<div${String(v).length > 26 ? ' class="wide"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '');
const refsHtml = (ids) => `<ul class="sources">${ids.map((i) => SOURCES[i]).filter(Boolean).map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a><small>${esc(s.license)}</small></li>`).join('')}</ul>`;

// Every card for something on the ground gets one-click zooms, so nobody has to wheel down from orbit.
const AIRBORNE = new Set(['aircraft', 'stations', 'satellites', 'launches', 'moon', 'sun']);
/** Where an item is, whatever shape its data has (plain lat/lng, lon, or a GeoJSON point). */
function locOf(d) {
  if (!d) return null;
  const lng = d.lng ?? d.lon ?? d.longitude; const lat = d.lat ?? d.latitude;
  if (Number.isFinite(+lat) && Number.isFinite(+lng) && lat !== null && lng !== null) return [+lat, +lng];
  const c = d.geometry?.coordinates; if ((d.geometry?.type ?? 'Point') === 'Point' && Number.isFinite(c?.[0]) && Number.isFinite(c?.[1])) return [c[1], c[0]];
  return null;
}
function zoomRow(at, layer) {
  if (!at || AIRBORNE.has(layer)) return '';
  const [lat, lng] = at; const v = `${(+lat).toFixed(5)},${(+lng).toFixed(5)}`;
  // v2.80 things that change the ground (fires, storms, floods, quakes, dams) get Before and after: NASA's picture of the spot on two days
  const ba = BA_LAYERS.has(layer) ? `<button class="btn ghost" data-before-after="${v}" title="NASA's satellite picture of this place on two days, with a slider between them">Before and after</button>` : '';
  return `<button class="btn" data-zoomto="${v},street" title="Zoom to street level">Street</button><button class="btn ghost" data-zoomto="${v},area" title="Show the area">Area</button>${ba}`;
}
const BA_LAYERS = new Set(['fires', 'events', 'cyclones', 'perimeters', 'alerts', 'quakes', 'dams', 'warnings']);
// Cable pages: a cable that shares a landing opens its own page (cabledetail.js).
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cable-id]'); if (!b) return;
  const d = state.data.cables?.find((c) => String(c.id ?? c.name) === b.dataset.cableId); if (d) select({ layer: 'cables', d });
});
// Chokepoint, pipeline, route and data-centre pages open each other (infradetail.js): switch the layer on if needed, then fly there.
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ix-layer]'); if (!b) return;
  const layer = b.dataset.ixLayer; const id = b.dataset.ixId;
  if (!state.on.has(layer)) { toggleLayer(layer, true); renderLayerPanel(); }
  for (let i = 0; i < 50 && !state.data[layer]; i++) await new Promise((r) => setTimeout(r, 100));
  const nm = b.dataset.ixName?.toLowerCase(); // open data renames ids (Wikidata's wd-…), so a Try button may also name the place
  const d = state.data[layer]?.find((x) => String(x.id ?? x.name) === id) ?? (nm ? state.data[layer]?.find((x) => String(x.name ?? '').toLowerCase().includes(nm)) : null); if (!d) return;
  const at = layer === 'conflicts' ? [d.center[1], d.center[0]] : layer === 'routes' ? d.stops[Math.floor(d.stops.length / 2)] : layer === 'pipelines' ? [d.points[Math.floor(d.points.length / 2)][1], d.points[Math.floor(d.points.length / 2)][0]] : [d.lat, d.lon];
  const alt = layer === 'routes' || layer === 'conflicts' ? 2 : layer === 'pipelines' ? 0.9 : layer === 'waterways' ? 0.6 : 0.4;
  globe.pointOfView({ lat: at[0], lng: at[1], altitude: alt }, reduceMotion ? 0 : 1400);
  select({ layer, d });
});
// Port pages: a ship in port opens its own card (portdetail.js, Ships here now).
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mmsi]'); if (!b) return;
  const d = state.data.ships?.find((s) => String(s.mmsi) === b.dataset.mmsi); if (!d) return;
  select({ layer: 'ships', d });
  globe.pointOfView({ lat: d.lat, lng: d.lng, altitude: Math.min(Math.max(state.pov.altitude, 0.03), 0.2) }, reduceMotion ? 0 : 1400);
});
// Landmark cards: the Nearby chips fly to the next landmark and open its card.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-landmark]'); if (!b) return;
  const d = layerById.landmarks?.byTitle?.(b.dataset.landmark); if (!d) return;
  select({ layer: 'landmarks', d });
  globe.pointOfView({ lat: d.lat, lng: d.lng, altitude: Math.min(Math.max(state.pov.altitude, 0.12), 0.9) }, reduceMotion ? 0 : 1400);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-zoomto]'); if (!b) return;
  const [lat, lng, level] = b.dataset.zoomto.split(',');
  nav.zoomTo(+lat, +lng, level);
});

// v2.65 Click a thing, see that thing: clicks by hand (not cards, tours or links) move the camera to fit what was clicked,
// its whole shape where it has one, else its real size (fitmath.js). Off with Settings → "Zoom to what I click".
const fitClick = { on: true, last: null };
try { fitClick.on = localStorage.getItem('gia-fit-click') !== 'off'; } catch { /* private mode */ }
function fitTo(ref, shape = null, at = null) {
  if (!fitClick.on || !ref?.d || inSpace() || ['measure', 'quiz', 'trace'].includes(state.mode)) return null;
  const v = fitView(ref.layer, ref.d, { shape, at, fovDeg: globe.camera().fov });
  if (!v) return null;
  fitClick.last = { layer: ref.layer, ...v, t: Date.now() };
  nav.cancel?.(); globe.pointOfView({ lat: v.lat, lng: v.lng, altitude: v.altitude }, reduceMotion ? 0 : 1300);
  return v;
}
function pickSelect(ref, shape = null, at = null) { select(ref); fitTo(ref, shape, at); }
function select(ref) {
  const l = layerById[ref.layer];
  if (l?.open) return l.open(ref.d);
  if (!l?.describe) return showLearn(ref.layer);
  const c = l.describe(ref.d);
  leaveQuake(state.selected, ref);
  if (openCountry.f) { countryClose(); refreshBorders(); }
  state.selected = ref; compose.forceMarkers = true; scheduleCompose();
  state.reopen = () => select(ref);
  const key = `sel:${ref.layer}:${c.title}`;
  // Fewest words first: photo, name, the figures, then one row of buttons. Everything else waits under "More".
  const quick = zoomRow(c.probe ?? locOf(ref.d), ref.layer) + (c.links ?? []).filter((x) => x.url).map((x) => `<a class="btn ghost" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join('') + (Number.isFinite(ref.d?.lat) || c.probe ? '<button class="btn ghost" data-track="1" aria-pressed="false" title="Lock the camera on with a trail and a live readout (F)">Track</button>' : '') + '<button class="btn ghost" data-share="1" title="Copy a link to this">Share</button>';
  openNotes(l.label, `
    <div id="sel-photo" class="sel-photo"></div><div id="sel-wiki" translate="no"></div>
    <h3 class="withglyph">${itemGlyph(ref) ? glyphSvg(itemGlyph(ref), l.swatch, 30) : ''}<span translate="no">${esc(c.title)}</span></h3>${c.sub ? `<p class="sub" translate="no">${esc(c.sub)}</p>` : ''}
    ${c.html ?? ''}${factsHtml(c.rows)}${c.body ? `<p class="fold" tabindex="0" role="button" aria-expanded="false" title="Show the full text" translate="no">${esc(c.body)}</p>` : ''}
    ${c.actions?.length ? `<div class="row">${c.actions.map(([a, t]) => `<button class="btn ghost" data-action="${a}">${esc(t)}</button>`).join('')}</div><div id="sel-action"></div>` : ''}
    <div class="quick">${quick}</div>
    <details class="more"><summary>${c.probe ? 'Here now, and about this layer' : 'About this layer'}</summary>
      ${c.probe ? probeHtml(c.probe[0], c.probe[1]) : ''}
      <h4>About this layer</h4><p>${esc(l.learn.what)}</p>
      <div class="row"><button class="btn ghost" data-learn-more="${l.id}">How it is measured, and something to try</button></div>
    </details>`, key);
  writeHash();
  if (c.probe) fillProbe(c.probe[0], c.probe[1]);
  if (c.wiki) wikiCard(c.wiki, key);
  fillPhotos($('#sel-photo'), ref, c, { getFeed, alive: () => isOpen(key) }); // v2.41 real photos first (photos.js)
  if (c.fill) c.fill(() => isOpen(key));
  if (ref.layer === 'airports' && state.data.aircraft) runAction('airport-board');
}
// Wikipedia summary + photo for named things (only exact article matches, never disambiguation pages).
async function wikiCard(title, key) {
  try {
    const w = await getFeed('wikipedia', `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(String(title).replace(/ /g, '_'))}`, { ttl: 86_400_000 });
    if (w.type !== 'standard' || !isOpen(key)) return;
    $('#sel-wiki').innerHTML = `<figure class="wiki">${w.thumbnail ? `<img src="${esc(w.thumbnail.source)}" alt="" loading="lazy" />` : ''}<figcaption class="fold" tabindex="0" role="button" aria-expanded="false" title="Show the full text">${esc(w.extract)} <a href="${esc(w.content_urls?.desktop?.page)}" target="_blank" rel="noopener">Wikipedia</a></figcaption></figure>`;
  } catch { /* no article, no card */ }
}
/** Arrivals and departures right now, worked out from live aircraft around an airport. */
function airportBoard(ap) {
  const ac = state.data.aircraft?.ac;
  if (!ac?.length) return `<p class="muted">Turn on Live flights to see arrivals and departures here. <button class="btn ghost" data-enable-flights="1">Turn on Live flights</button></p>`;
  const arr = []; const dep = []; const ground = []; const over = [];
  for (const a of ac) {
    const km = astro.haversineKm(ap.lat, ap.lng, a.lat, a.lng); if (km > 90) continue;
    if (a.ground || (a.altFt < 400 + ap.elev && km < 6)) { if (km < 6) ground.push([a, km]); continue; }
    const toAp = astro.bearingDeg(a.lat, a.lng, ap.lat, ap.lng); const diff = Math.abs(((a.trk - toAp + 540) % 360) - 180);
    if (a.altFt > 15000) { if (km < 40) over.push([a, km]); continue; }
    if (diff < 50 && (a.vs == null || a.vs < 300)) arr.push([a, km]); else if (diff > 110 && (a.vs == null || a.vs > -300)) dep.push([a, km]); else over.push([a, km]);
  }
  const row = ([a, km], extra) => `<button class="tour-card" data-flight="${esc(a.id)}"><b>${esc(a.call || a.id.toUpperCase())}${a.type ? ` · ${esc(a.type)}` : ''}</b><span>${extra}</span></button>`;
  const eta = (a, km) => (a.kt ? Math.max(1, Math.round((km / (a.kt * 1.852)) * 60)) : null);
  arr.sort((x, y) => x[1] - y[1]); dep.sort((x, y) => x[1] - y[1]);
  const list = (title, rows, fmt) => `<h4>${title} <small class="muted">${rows.length}</small></h4>${rows.length ? rows.slice(0, 8).map((r) => row(r, fmt(r))).join('') : '<p class="muted">None right now.</p>'}`;
  return `<div class="deck">${list('Arriving', arr, ([a, km]) => `${Math.round(km)} km out · ${Math.round(a.altFt).toLocaleString()} ft${eta(a, km) ? ` · lands in about ${eta(a, km)} min` : ''}`)}
    ${list('Departing', dep, ([a, km]) => `${Math.round(km)} km away · climbing through ${Math.round(a.altFt).toLocaleString()} ft`)}
    ${list('On the ground', ground, ([a]) => (a.kt > 5 ? `taxiing at ${Math.round(a.kt)} kt` : 'parked or holding'))}
    ${over.length ? `<p class="muted">${over.length} more aircraft within 90 km are passing overhead or manoeuvring.</p>` : ''}
    <p class="muted">Worked out from each plane’s heading, height and climb rate relative to the airport${state.data.aircraft.src?.includes('snapshot') ? ', using the 10-minute snapshot moved forward in time, so treat it as an estimate' : ''}.</p></div>`;
}
async function runAction(kind) {
  const ref = state.selected; const out = $('#sel-action');
  if (kind === 'ride') return extras?.ride(true);
  if (kind === 'dock') return extras?.dock();
  if (kind === 'airport-board' && ref?.d) { if (out) out.innerHTML = airportBoard(ref.d); return; }
  if (kind === 'orbit' && ref?.d?.sat) { orbitOf.sat = ref.d.sat; orbitOf.snapshot = ref.d.snapshot; toggleLayer('satellites', true); refreshLayer('satellites', { soft: true }); if (out) out.innerHTML = '<p class="muted">Orbit drawn in violet — one full revolution from now.</p>'; }
  if (kind === 'passes' && ref?.d?.sat) {
    if (ref.d.snapshot) { out.innerHTML = '<p class="err">Pass predictions need live orbital elements, and CelesTrak is unreachable right now.</p>'; return; }
    out.innerHTML = '<p class="muted">Finding your location…</p>';
    const go = (lat, lng) => {
      const ps = passes(ref.d.sat, lat, lng, 48);
      out.innerHTML = ps.length ? `<p>Next passes above 10° for ${astro.fmtLat(lat)}, ${astro.fmtLng(lng)}:</p><dl>${ps.map((p) => {
        const dark = astro.solarElevation(lat, lng, p.maxAt) < -6;
        return `<dt>${p.start.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</dt><dd>up to ${Math.round(p.maxEl)}°, ${Math.max(1, Math.round((p.end - p.start) / 60000))} min${dark ? ' · sky dark — look for a moving star' : ' · daylight'}</dd>`;
      }).join('')}</dl><p class="muted">Satellites are only visible when your sky is dark but they are still sunlit, usually within two hours of sunset or sunrise.</p>` : '<p>No passes above 10° in the next 48 hours from here.</p>';
    };
    if (state.home) return go(...state.home);
    navigator.geolocation?.getCurrentPosition((p) => { state.home = [p.coords.latitude, p.coords.longitude]; go(...state.home); }, () => go(state.pov.lat, state.pov.lng));
  }
  if (kind === 'footprint' && ref?.d?.altKm) {
    const ang = (Math.acos(astro.R_EARTH_KM / (astro.R_EARTH_KM + ref.d.altKm)) * 180) / Math.PI;
    state.tool.paths = [{ pts: smallCircle(ref.d.lat, ref.d.lng, ang, 180).map(([a, b]) => [a, b, 0.004]), color: '#9fe3ff', stroke: 0.9, passive: true }];
    state.tool.rings = [{ lat: ref.d.lat, lng: ref.d.lng, color: '#9fe3ff', maxR: ang / Math.max(zk(), 0.001), speed: ang / Math.max(zk(), 0.001), period: 2200 }];
    compose();
    const areaFrac = (1 - Math.cos((ang * Math.PI) / 180)) / 2;
    if (out) out.innerHTML = `<p>From ${Math.round(ref.d.altKm).toLocaleString()} km up it can see a circle ${Math.round((ang * Math.PI / 180) * astro.R_EARTH_KM).toLocaleString()} km in radius — about ${(areaFrac * 100).toFixed(1)} % of Earth’s surface. Anyone inside the cyan circle could in principle see it above their horizon.</p>`;
    globe.pointOfView({ lat: ref.d.lat, lng: ref.d.lng, altitude: Math.max(state.pov.altitude, 1.8) }, reduceMotion ? 0 : 1200);
  }
  if (kind === 'launch-azimuth' && ref?.d) {
    const boost = 465.1 * Math.cos((ref.d.lat * Math.PI) / 180);
    if (out) out.innerHTML = `<p>Earth’s spin carries this pad east at <b>${Math.round(boost)} m/s</b> (${Math.round(boost * 3.6).toLocaleString()} km/h) — free speed for a rocket launching east. Orbit needs about 7,800 m/s, so that is ${((boost / 7800) * 100).toFixed(1)} % of the job done before lift-off. A pad’s latitude is also the lowest orbital inclination it can reach directly (${Math.abs(ref.d.lat).toFixed(1)}° here), which is why equatorial sites such as Kourou are prized for geostationary missions, and why most pads face an ocean: spent stages must fall on water.</p>`;
  }
  if (kind === 'crime-goto' && ref?.d?.goto) globe.pointOfView({ lat: ref.d.goto.lat, lng: ref.d.goto.lng, altitude: 0.03 }, reduceMotion ? 0 : 1800);
  if (kind === 'zoom-alpr' && ref?.d) globe.pointOfView({ lat: ref.d.lat, lng: ref.d.lng, altitude: 0.25 }, reduceMotion ? 0 : 1500);
  if (kind === 'near-flights' && ref?.d) { state.opts.aircraft.scope = 'near'; delete state.data.aircraft; toggleLayer('aircraft', true); renderLayerPanel(); globe.pointOfView({ lat: ref.d.lat, lng: ref.d.lng, altitude: 0.08 }, reduceMotion ? 0 : 1500); }
}
function legendHtml(l) {
  const items = l.legend ?? (layerGlyph(l) ? [[layerGlyph(l), l.label]] : []);
  return items.length ? `<h4>Symbols on the map</h4>${l.legend ? '<p class="muted">Click a symbol to hide or show that kind.</p>' : ''}<div class="legend">${items.map(([g, label, c]) => (l.legend ? `<button class="lchip" data-gfilter="${l.id}:${g}" aria-pressed="${!state.hideGlyph[l.id]?.has(g)}">${glyphSvg(g, c ?? l.swatch, 24)}<span>${esc(label)}</span></button>` : `<span>${glyphSvg(g, c ?? l.swatch, 24)}${esc(label)}</span>`)).join('')}</div>` : '';
}
function showLearn(id) {
  const l = layerById[id]; const st = state.lstatus[id];
  const extra = l.describeLayer && state.data[id] ? rowsHtml(l.describeLayer(state.data[id]).rows) : '';
  openNotes('Learn', `
    <h3>${esc(l.label)}</h3>
    ${st?.note ? `<p class="${st.s === 'error' ? 'err' : 'muted'}">${esc(st.note)}</p>` : ''}
    ${extra}
    ${legendHtml(l)}
    <h4>What you are seeing</h4><p>${esc(l.learn.what)}</p>
    <h4>How it is measured</h4><p>${esc(l.learn.how)}</p>
    <h4>Try this</h4><p>${esc(l.learn.try)}</p>
    ${state.on.has(id) ? '' : `<p><button class="btn" data-enable="${id}">Show this layer</button></p>`}
    ${id === 'alpr' ? '<p><button class="btn ghost" data-alpr-live="1">Load the latest for this area from OpenStreetMap</button></p>' : ''}
    ${id === 'cameras' ? '<p><button class="btn" data-wall="1">Open the camera wall for this view</button></p>' : ''}
    ${id === 'aircraft' ? '<p><button class="btn" data-board="1">Open the flights board</button></p>' : ''}
    ${id === 'stations' ? '<p><button class="btn" data-ride="on">Ride along with the ISS</button> <button class="btn ghost" data-isslive="0">Live video from the ISS</button> <button class="btn ghost" data-dock>Dock with the ISS</button></p>' : ''}
    <h4>Sources and further reading</h4>${refsHtml(l.learn.refs)}`);
}
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#notes-body, .sect-body')) return;
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.whatsnew) whatsNew();
  if (t.dataset.learnMore) showLearn(t.dataset.learnMore);
  if (t.dataset.enable) { toggleLayer(t.dataset.enable, true); showLearn(t.dataset.enable); }
  if (t.dataset.tour) { if (state.mode !== 'tours') setMode('tours'); startTour(t.dataset.tour); }
  if (t.dataset.step) stepTour(Number(t.dataset.step));
  if (t.id === 'tour-exit') endTour();
  if (t.id === 'tour-play') toggleTourPlay(t);
  if (t.id === 'quiz-start' || t.id === 'quiz-again') startQuiz();
  if (t.id === 'quiz-next') nextQuestion();
  if (t.dataset.fly) { const [a, b, c] = t.dataset.fly.split(',').map(Number); fly(a, b, c); }
  if (t.dataset.here) { const p = state.here?.[Number(t.dataset.here)]; if (p?.ref) pickSelect(p.ref, null, Number.isFinite(p.lat) ? [p.lat, p.lng] : null); }
  if (t.dataset.action) runAction(t.dataset.action);
  if (t.dataset.board) extras?.flightsBoard();
  if (t.dataset.share) shareLink();
  if (t.dataset.sky) { const [a, b] = t.dataset.sky.split(',').map(Number); sky.open(a, b); }
  if (t.dataset.enableFlights) { toggleLayer('aircraft', true); renderLayerPanel(); setTimeout(() => { if (state.selected?.layer === 'airports') runAction('airport-board'); }, 5000); }
  if (t.dataset.deck) deckAction(t.dataset.deck, api);
  if (t.dataset.shipkind != null) { shipState.kind = t.dataset.shipkind || null; refreshLayer('ships', { soft: true }); toast(shipState.kind ? 'Showing only this kind of ship. Press the button again to see every ship.' : 'Showing every ship again'); t.dataset.shipkind = shipState.kind ? '' : t.dataset.kind; t.setAttribute('aria-pressed', String(!!shipState.kind)); t.textContent = shipState.kind ? 'Show every ship again' : t.dataset.label; return; }
  if (t.dataset.airline != null) { setAirlineFilter(t.dataset.airline, api); toast(t.dataset.airline ? 'Showing only this airline’s planes. Press the button again to see every airline.' : 'Showing every airline again'); const a = state.data.aircraft?.ac?.find((x) => x.id === flightState.selected); if (a) layerById.aircraft.open(a); }
  if (t.dataset.cam) { const w = t.dataset.cam.startsWith('w-'); const c = w ? layerById.webcams.find(t.dataset.cam) : state.data.cameras?.cams.find((x) => x.id === t.dataset.cam); if (c) { select({ layer: w ? 'webcams' : 'cameras', d: c }); fly(c.lat, c.lng, Math.min(state.pov.altitude, 0.02)); } }
  if (t.dataset.alprLive) layerById.alpr.fetchLive(viewOf(state.pov)).then((n) => { t.textContent = `Loaded ${n} from OpenStreetMap`; refreshLayer('alpr'); }).catch(() => { t.textContent = 'Overpass did not respond — try again shortly'; });
});
document.addEventListener('click', (e) => { const gf = e.target.closest('[data-gfilter]'); if (gf) { const [lid, g] = gf.dataset.gfilter.split(':'); toggleGlyph(lid, g); } });
document.addEventListener('click', (e) => { if (e.target.closest('[data-open-about]')) { e.preventDefault(); setMode('about'); } });
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.close === 'notes') { closeNotes(); if (state.mode) setMode(null); } else shell?.close();
}));

// ------------------------------------------------------------------ surface clicks: probe + country card
function groundClick(e, c) {
  const g = c?.lat != null ? c : globe.toGlobeCoords(e.offsetX, e.offsetY); if (!g) return;
  surfaceClick(g.lat, g.lng, state.on.has('borders') ? countryAt(g.lat, g.lng) : null);
}
function surfaceClick(lat, lng, country) {
  if (inSpace()) return; // v2.45: the Earth does not answer clicks from space
  if (state.clickConsumed) return; // a marker already handled this click (globe.gl's own click can arrive a frame later)
  if (state.watchPick) return watch.pick(lat, lng);
  if (state.groundTap) return state.groundTap(lat, lng); // v2.41 Directions and Draw (gevtools.js)
  if (state.mode === 'measure') return measureClick(lat, lng);
  if (state.mode === 'quiz') return quizClick(lat, lng);
  if (state.mode === 'trace') return tracer.trace(lat, lng);
  if (state.mode === 'tours') return;
  setPins([{ lat, lng, cls: '' }]);
  if (country) return countryCard(country, lat, lng);
  probeCard(lat, lng);
}

function probeHtml(lat, lng) {
  const now = clock.date(); const el = astro.solarElevation(lat, lng, now);
  return `
    <dl>
      <dt>Position</dt><dd>${astro.fmtLat(lat)}, ${astro.fmtLng(lng)}</dd>
      <dt>Local solar time</dt><dd>${astro.localSolarTime(lng, now)}</dd>
      <dt>Sun elevation</dt><dd>${el.toFixed(1)}° — ${el > 0 ? 'daytime' : el > -6 ? 'civil twilight' : el > -18 ? 'twilight' : 'night'}</dd>
    </dl>
    <div id="probe-live" class="muted">Fetching weather and elevation…</div>
    <div id="probe-air"></div>
    <div id="probe-plate" class="muted"></div>
    <h4>Look around</h4>
    <div class="row">
      <button class="btn" data-sky="${lat},${lng}">Sky above here</button>
      <button class="btn" data-dropin="${lat},${lng}">Street view here</button>
      <button class="btn ghost" data-dropin="${lat},${lng}" data-dropin-mode="photos">Photo view</button>
      <a class="btn ghost" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}" target="_blank" rel="noopener">Google Street View</a>
      <a class="btn ghost" href="https://earth.google.com/web/@${lat},${lng},150a,900d,35y,0h,65t,0r" target="_blank" rel="noopener">Google Earth 3D</a>
      <a class="btn ghost" href="https://www.mapillary.com/app/?lat=${lat}&lng=${lng}&z=17" target="_blank" rel="noopener">Mapillary</a>
      <button class="btn ghost" data-fly="${lat},${lng},0.0015">Zoom to street level</button>
      <button class="btn" data-trace="${lat},${lng}">Trace connections</button>
    </div>
    <div id="probe-photos"></div><div id="probe-cams"></div>`;
}
async function fillProbe(lat, lng) {
  const token = `${lat},${lng}`; fillProbe.token = token;
  lookAround(lat, lng, token);
  airProbe(lat, lng, $('#probe-air'), () => fillProbe.token === token); // v2.15
  getLocal('data/plate-boundaries.json').then((g) => {
    const lines = g.features.map((f) => ({ name: f.properties.Name, pts: f.geometry.coordinates.map(([a, b]) => [b, a]) }));
    const n = astro.nearestOnLines(lat, lng, lines);
    const el = $('#probe-plate');
    if (el && fillProbe.token === token) el.innerHTML = `Nearest plate boundary: <b>${esc(plateLabel(n.line.name))}</b>, about ${astro.fmtKm(n.km)} away.`;
  }).catch(() => {});
  try {
    const [w, e] = await Promise.all([
      getFeed('openmeteo', `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,cloud_cover,weather_code&timezone=auto`),
      getFeed('openmeteo', `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}`),
    ]);
    if (fillProbe.token !== token) return;
    const c = w.current; const elev = e.elevation?.[0];
    $('#probe-live').outerHTML = `<dl>
      <dt>Weather now</dt><dd>${esc(WMO[c.weather_code] ?? '—')}, ${c.temperature_2m} °C</dd>
      <dt>Wind</dt><dd>${c.wind_speed_10m} km/h from ${Math.round(c.wind_direction_10m)}°</dd>
      <dt>Humidity · clouds</dt><dd>${c.relative_humidity_2m} % · ${c.cloud_cover} %</dd>
      <dt>Ground elevation</dt><dd>${elev != null ? `${Math.round(elev).toLocaleString()} m ${elev < 0 ? '(below sea level — seafloor or depression)' : ''}` : '—'}</dd>
      <dt>Time zone</dt><dd>${esc(w.timezone ?? '—')}</dd></dl>
      <p class="muted">Weather: Open-Meteo (CC BY 4.0).</p>`;
  } catch {
    const el = $('#probe-live'); if (el && fillProbe.token === token) el.innerHTML = '<span class="err">Open-Meteo did not respond. Weather and elevation are unavailable right now.</span>';
  }
}
// Street-level photos from Panoramax (open, keyless) and the nearest live cameras.
async function lookAround(lat, lng, token) {
  const cams = state.data.cameras ? (await camerasFull(state).catch(() => null))?.cams : null; // v2.69 the layer may hold only positions
  if (cams) {
    const near = cams.map((c) => ({ c, km: astro.haversineKm(lat, lng, c.lat, c.lng) })).filter((x) => x.km < 25).sort((a, b) => a.km - b.km).slice(0, 4);
    if (near.length && $('#probe-cams')) $('#probe-cams').innerHTML = `<h4>Live cameras nearby</h4><div class="camwall">${near.map(({ c, km }) => `<button class="camtile" data-cam="${esc(c.id)}"><img src="${esc(c.img)}" alt="" loading="lazy" data-fallback="hide"/><span>${esc(c.name)}</span><small>${km.toFixed(1)} km</small></button>`).join('')}</div>`;
  }
  try {
    const d = 0.004;
    const j = await getFeed('panoramax', `https://api.panoramax.xyz/api/search?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&limit=6`, { ttl: 3600_000 });
    const fs = (j.features ?? []).filter((f) => f.assets?.thumb?.href);
    if (fillProbe.token !== token || !fs.length || !$('#probe-photos')) return;
    $('#probe-photos').innerHTML = `<div class="photos">${fs.map((f) => `<a href="${esc(f.assets.hd?.href ?? f.assets.thumb.href)}" target="_blank" rel="noopener"><img src="${esc(f.assets.thumb.href)}" alt="Street-level photo" loading="lazy"/></a>`).join('')}</div><p class="muted">Street-level photos: Panoramax contributors (CC BY-SA).</p>`;
  } catch { /* optional */ }
}
const WMO = { 0: 'Clear', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Heavy freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Heavy showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail' };

function probeCard(lat, lng) {
  state.reopen = () => probeCard(lat, lng);
  openNotes('Point probe', `<h3>This spot on Earth</h3><div class="quick">${zoomRow([lat, lng], 'probe')}</div>${probeHtml(lat, lng)}`);
  fillProbe(lat, lng);
}

const flagOf = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '');

async function countryCard(f, lat, lng) {
  const p = f.properties; const cc = p['ISO3166-1-Alpha-2']; const name = p.name;
  state.reopen = () => countryCard(f, lat, lng);
  const key = `country:${cc ?? name}`;
  if (state.selected) { leaveQuake(state.selected, null); state.selected = null; }
  openNotes('Country', `<h3><span class="flag">${flagOf(cc)}</span>${esc(name)}</h3>${countryHtml(f)}
    <details class="more"><summary>The point you clicked</summary>${probeHtml(lat, lng)}</details>`, key);
  fillProbe(lat, lng);
  // the country page (countrydetail.js): Isotype people, the country against the world, neighbours, what is inside it now
  countryFill(f, { stillOpen: () => isOpen(key), data: state.data, refresh: refreshBorders, featureByCc: (c) => state.data.borders?.find((x) => x.properties['ISO3166-1-Alpha-2'] === c) });
}
function refreshBorders() { if (state.data.borders && state.on.has('borders')) { state.chan.borders = layerById.borders.channels(state.data.borders, ctx()); compose.forceMarkers = true; scheduleCompose(); } }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-country-cc]'); if (b) {
    const f = state.data.borders?.find((x) => x.properties['ISO3166-1-Alpha-2'] === b.dataset.countryCc); if (!f) return;
    const ll = countryCentre(f); globe.pointOfView({ lat: ll[0], lng: ll[1], altitude: Math.max(0.6, state.pov.altitude ?? 1.6) }, reduceMotion ? 0 : 1200); countryCard(f, ll[0], ll[1]); return;
  }
  const l = e.target.closest('[data-cd-layer]'); if (!l) return;
  const id = l.dataset.cdLayer; if (!state.on.has(id)) { toggleLayer(id, true); renderLayerPanel(); }
  if (l.dataset.cdEvent) { const ev2 = state.data.events?.find((x) => String(x.id) === l.dataset.cdEvent); const g = ev2?.geometry?.filter((x) => x.type === 'Point').at(-1)?.coordinates; if (ev2) { if (g) globe.pointOfView({ lat: g[1], lng: g[0], altitude: 1.2 }, reduceMotion ? 0 : 1200); select({ layer: 'events', d: ev2 }); } }
  if (l.dataset.cdPower) { const [la, ln] = l.dataset.cdPower.split(',').map(Number); const p2 = state.data.power?.find((x) => x.lat === la && x.lng === ln); if (p2) { globe.pointOfView({ lat: la, lng: ln, altitude: Math.min(state.pov.altitude ?? 0.4, 0.4) }, reduceMotion ? 0 : 1200); select({ layer: 'power', d: p2 }); } }
  if (l.dataset.cdAlert) { const a2 = state.data.alerts?.find((x) => x.id === l.dataset.cdAlert); if (a2) { globe.pointOfView({ lat: a2.lat, lng: a2.lng, altitude: 1.2 }, reduceMotion ? 0 : 1200); select({ layer: 'alerts', d: a2 }); } }
  if (l.dataset.cdQuake) { const q = state.data.quakes?.find((x) => x.id === l.dataset.cdQuake); if (q) { const [lng2, lat2] = q.geometry.coordinates; globe.pointOfView({ lat: lat2, lng: lng2, altitude: 0.9 }, reduceMotion ? 0 : 1200); select({ layer: 'quakes', d: q }); } }
});
/** The middle of a country's largest piece of land (the centroid of its biggest ring, by area). */
function countryCentre(f) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; let best = null;
  for (const p of polys) { const r = p[0]; let A = 0, cx = 0, cy = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const k = r[j][0] * r[i][1] - r[i][0] * r[j][1]; A += k; cx += (r[j][0] + r[i][0]) * k; cy += (r[j][1] + r[i][1]) * k; } if (A && (!best || Math.abs(A) > best[0])) best = [Math.abs(A), cy / (3 * A), cx / (3 * A)]; }
  return best ? [best[1], best[2]] : [0, 0];
}

// ------------------------------------------------------------------ pins / tool overlays
function pinEl(cls, tag = '') { const d = document.createElement('div'); d.className = `pin ${cls}`; if (tag) { d.dataset.tag = tag; d.classList.add('tagged'); } return d; } // v2.60 a pin can carry a short label (Where was this? percentages)
function setPins(pins) { state.tool.html = pins.map((p) => ({ lat: p.lat, lng: p.lng, el: pinEl(p.cls, p.tag) })); compose(); }
function clearTool() { state.tool = { points: [], paths: [], arcs: [], html: [], labels: [], rings: [] }; compose(); }
/** "Just in": a slow shockwave where something big has just happened (live.js), in that event's colour, for 9 s. Its size follows the zoom like the quake rings, so it reads the same at every height. */
function flash(lat, lng, color = '#f07a63') { if (reduceMotion) return; const r = 8; const ring = { lat, lng, color, maxR: r, speed: r / 2.2, period: 700, flash: true }; state.tool.rings.push(ring); compose(); setTimeout(() => { state.tool.rings = state.tool.rings.filter((x) => x !== ring); compose(); }, 9000); }
function pulse(lat, lng, rKm) { const ring = { lat, lng, color: '#7ed6c4', maxR: rKm / 111 / Math.max(zk(), 0.001), speed: rKm / 111 / 0.9 / Math.max(zk(), 0.001), period: 900 }; state.tool.rings.push(ring); compose(); setTimeout(() => { state.tool.rings = state.tool.rings.filter((r) => r !== ring); compose(); }, 3200); }
function setHover(c) {
  if (c === state.hover || state.dragging) return; // never rebuild anything while the globe is being dragged
  state.hover = c; $('#globe').style.cursor = c && !state.mode ? 'pointer' : state.mode === 'measure' || state.mode === 'quiz' ? 'crosshair' : '';
  if (state.data.borders && state.on.has('borders')) { state.chan.borders = layerById.borders.channels(state.data.borders, ctx()); compose(); }
}

// ------------------------------------------------------------------ measure
function measureClick(lat, lng) {
  if (state.measure.length >= 2) state.measure = [];
  state.measure.push([lat, lng]);
  const [a, b] = state.measure;
  state.tool.html = state.measure.map(([la, lo]) => ({ lat: la, lng: lo, el: pinEl('') }));
  state.tool.paths = [];
  if (b) {
    const km = astro.haversineKm(a[0], a[1], b[0], b[1]);
    state.tool.paths = [{ pts: astro.greatCirclePoints(a[0], a[1], b[0], b[1], 128).map(([x, y]) => [x, y, 0.006]), color: '#e3b55b', stroke: 1.1, passive: true }];
    const fibreMs = (km / 204000) * 1000; const vacMs = (km / 299792) * 1000;
    openNotes('Measure', `<h3>${astro.fmtKm(km)}</h3><p class="sub">Great-circle distance — the shortest path over the surface.</p>
      ${rowsHtml([['From', `${astro.fmtLat(a[0])}, ${astro.fmtLng(a[1])}`], ['To', `${astro.fmtLat(b[0])}, ${astro.fmtLng(b[1])}`],
        ['Initial bearing', `${astro.bearingDeg(a[0], a[1], b[0], b[1]).toFixed(1)}°`], ['Nautical miles', `${Math.round(km / 1.852).toLocaleString()} nmi`],
        ['Light in fibre, one way', `${fibreMs.toFixed(1)} ms (round trip ≥ ${(2 * fibreMs).toFixed(0)} ms)`], ['Light in vacuum', `${vacMs.toFixed(1)} ms`],
        ['Airliner at 900 km/h', `${(km / 900).toFixed(1)} h`]])}
      <div id="m-profile" class="pf-wait" aria-busy="true">Reading the ground along the line…</div>
      <p>The line curves on a flat map but is “straight” on the sphere. Its compass bearing changes along the way, which is why long flights look bent on paper charts. Real cables take longer routes, so real latency is higher than the fibre figure.</p>
      <p class="muted">Click two new points to measure again. Formulas: haversine and initial bearing (Aviation Formulary).</p>`);
    measureProfile(a, b);
  } else openNotes('Measure', '<h3>Pick the second point</h3><p>Click anywhere else on the globe.</p>');
  compose();
}
// v2.86 the ground under the measured line (profile.js, Terrain Tiles), drawn into the Measure card once it loads
async function measureProfile(a, b) {
  const want = `${a}|${b}`; measureProfile.want = want;
  try {
    const pf = await import('./profile.js'); const res = await pf.profileAlong(a, b);
    const box = $('#m-profile'); if (!box || measureProfile.want !== want) return;
    box.outerHTML = pf.profileHtml(res); state.measureProfile = res;
    let raf = 0; const pins = state.tool.html.slice(0, 2);
    pf.wireProfile($('#notes-body'), res, (lat, lng) => {
      if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (measureProfile.want !== want) return; state.tool.html = [...pins, { lat, lng, el: pinEl('pf-here') }]; compose(); });
    });
  } catch {
    const box = $('#m-profile'); if (box && measureProfile.want === want) { box.removeAttribute('aria-busy'); box.textContent = 'The ground heights could not be loaded (Terrain Tiles did not answer).'; }
  }
}

// ------------------------------------------------------------------ tours
let tourTimer = null;
function toursHome() {
  openNotes('Guided tours', `<p>Short stories told on the globe. Each one switches on the layers it needs.</p>
    ${TOURS.map((t) => `<button class="tour-card" data-tour="${t.id}"><b>${esc(t.title)}</b><span>${esc(t.blurb)}</span></button>`).join('')}`);
}
function startTour(id) {
  const t = TOURS.find((x) => x.id === id);
  state.tour = { t, i: 0, prevOn: new Set(state.on), prevBase: state.base, prevSat: [...state.opts.satellites.groups] };
  if (t.satGroups) state.opts.satellites.groups = [...t.satGroups];
  for (const l of LAYERS) toggleLayer(l.id, t.layers.includes(l.id));
  renderLayerPanel();
  setBase(t.base);
  stepTour(0);
}
function stepTour(i) {
  const { t } = state.tour; state.tour.i = Math.max(0, Math.min(t.steps.length - 1, i));
  const s = t.steps[state.tour.i];
  globe.pointOfView(s.pov, reduceMotion ? 0 : 2600);
  openNotes(t.title, `<div class="steps">${t.steps.map((_, k) => `<i class="${k <= state.tour.i ? 'on' : ''}"></i>`).join('')}</div>
    <p class="kicker">Step ${state.tour.i + 1} of ${t.steps.length}</p><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
    <div class="row"><button class="btn ghost" data-step="${state.tour.i - 1}" ${state.tour.i === 0 ? 'disabled' : ''}>Back</button>
    ${state.tour.i < t.steps.length - 1 ? `<button class="btn" data-step="${state.tour.i + 1}">Next</button>` : '<button class="btn" id="tour-exit">Finish tour</button>'}
    <button class="btn ghost" id="tour-play" aria-pressed="${!!tourTimer}">${tourTimer ? 'Pause' : 'Autoplay'}</button></div>`);
}
function toggleTourPlay(btn) {
  if (tourTimer) { clearInterval(tourTimer); tourTimer = null; btn.textContent = 'Autoplay'; return; }
  btn.textContent = 'Pause';
  tourTimer = setInterval(() => { if (!state.tour) return; if (state.tour.i >= state.tour.t.steps.length - 1) { clearInterval(tourTimer); tourTimer = null; return; } stepTour(state.tour.i + 1); }, 10000);
}
function endTour() {
  clearInterval(tourTimer); tourTimer = null;
  if (state.tour) endTourSilently();
  setMode(null);
}

// ------------------------------------------------------------------ quiz
let pool = null;
async function quizHome() {
  openNotes('Where on Earth?', `<p>You get eight places. Click where you think each one is. Closer guesses score more — up to 1,000 points each, halving roughly every 1,000 km.</p>
    <p class="muted">Tip: switch Countries off for a harder game.</p><button class="btn" id="quiz-start">Start</button>`);
}
async function startQuiz() {
  pool ??= await buildQuestionPool();
  state.quiz = new Quiz(pool, 8); clearTool();
  globe.pointOfView({ lat: 15, lng: state.pov.lng, altitude: 2.6 }, reduceMotion ? 0 : 1200);
  askQuestion();
}
function askQuestion() {
  const q = state.quiz.current;
  openNotes('Where on Earth?', `<div class="steps">${state.quiz.rounds.map((_, k) => `<i class="${k < state.quiz.i ? 'on' : ''}"></i>`).join('')}</div>
    <p class="kicker">${esc(q.kind)} · question ${state.quiz.i + 1} of ${state.quiz.rounds.length}</p><h3>${esc(q.name)}</h3>
    <p>Click its location on the globe.</p><p class="muted">Score so far: ${state.quiz.score.toLocaleString()}</p>`);
  state.quiz.awaiting = true;
}
function quizClick(lat, lng) {
  if (!state.quiz?.awaiting) return;
  state.quiz.awaiting = false;
  const r = state.quiz.guess(lat, lng);
  state.tool.html = [{ lat, lng, el: pinEl('guess') }, { lat: r.q.lat, lng: r.q.lng, el: pinEl('truth') }];
  state.tool.arcs = [{ sLat: lat, sLng: lng, eLat: r.q.lat, eLng: r.q.lng, color: ['#f07a63', '#7ed6c4'], stroke: 0.7, dashLen: 1, dashGap: 0 }];
  compose();
  openNotes('Where on Earth?', `<p class="kicker">${esc(r.q.kind)}</p><h3>${esc(r.q.name)}</h3>
    <p class="score">+${r.pts}</p><p>You were ${r.kmText} away.</p>${r.q.fact ? `<p>${esc(r.q.fact)}</p>` : ''}
    <button class="btn" id="quiz-next">${state.quiz.done ? 'See your score' : 'Next place'}</button>`);
}
function nextQuestion() {
  clearTool();
  if (!state.quiz.done) return askQuestion();
  const best = Math.max(...state.quiz.results.map((r) => r.pts)); const avg = state.quiz.results.reduce((s, r) => s + r.km, 0) / state.quiz.results.length;
  openNotes('Where on Earth?', `<h3>Final score</h3><p class="score">${state.quiz.score.toLocaleString()}</p>
    ${rowsHtml([['Average miss', astro.fmtKm(avg)], ['Best round', `${best} points`]])}
    ${rowsHtml(state.quiz.results.map((r) => [r.q.name, `${r.kmText} · ${r.pts}`]))}
    <button class="btn" id="quiz-again">Play again</button>`);
}

// ------------------------------------------------------------------ about
function aboutPanel() {
  const repo = sourceRepoUrl();
  openNotes('About and sources', `
    <div class="credit"><p><b>Global Intelligence Atlas grew out of <a href="https://github.com/koala73/worldmonitor" target="_blank" rel="noopener">World Monitor</a> by Elie Habib.</b>
    Its original 3D-globe concept, layer catalogue and curated datasets come from that project. Global Intelligence Atlas is now its own project: a static, server-free globe for the web and the desktop with live public feeds, deep-zoom imagery, tours, a quiz and teaching notes.</p></div>
    <p>Free software under the <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener">GNU AGPL v3.0</a>. You can read, copy and change the source code of this exact site: <a href="${esc(repo)}" target="_blank" rel="noopener">${esc(repo.replace('https://', ''))}</a>.</p>
    <h4>Keyboard</h4>${rowsHtml([['C', 'Trace connections'], ['S', 'Area scan'], ['[ ]', 'Time machine slower / faster'], ['\\', 'Back to live time'], ['/', 'Search'], ['R', 'Auto-rotate'], ['1 – 7', 'Normal, night vision, thermal, CRT, HUD, Print, Noir'], ['F', 'Track what is open: camera lock, trail, readout'], ['G', 'Global context on and off'], ['A', 'Analyst: ask about what is on the globe'], ['L', 'Layers'], ['?', 'Keyboard and about'], ['Ctrl+K', 'Find anything: layers, places, flights, tools'], ['T · Q · M', 'Tours, quiz, measure'], ['D', 'Detection boxes on everything tracked'], ['N', 'Next contact nearby'], ['Esc', 'Close the details, then the section']])}
    <p><button class="btn ghost" data-health="open">Data health: is every source working?</button> <button class="btn ghost" data-manifest>Layer manifest</button> <button class="btn ghost" data-datasets>Datasets: open data or World Monitor</button>${isDesktop ? ' <button class="btn ghost" data-update="check">Check for updates</button>' : ''}</p>
    <h4>Data, libraries and references</h4>
    <p class="muted">What the atlas assumes, approximates or could not check, and why it chose each source: <a href="${esc(repo)}/blob/main/docs/ASSUMPTIONS.md" target="_blank" rel="noopener">assumptions, release by release</a>.</p>
    <ul class="sources">${Object.values(SOURCES).filter((s) => !s.ref).map(sourceItem).join('')}</ul>
    <h4>Reference projects</h4><p class="muted">Nineteen open-source projects Atlas learns from for visuals, presentation, frameworks and modelling theory. No code is copied from them, and every licence is compatible with the AGPL.</p>
    <ul class="sources">${Object.values(SOURCES).filter((s) => s.ref).map(sourceItem).join('')}</ul>`);
}
function sourceItem(s) {
  return `<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)}</a><small>${esc(s.role)} — ${esc(s.license)}</small></li>`;
}
function sourceRepoUrl() {
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  if (m) { const repo = location.pathname.split('/').filter(Boolean)[0]; return `https://github.com/${m[1]}/${repo ?? `${m[1]}.github.io`}`; }
  return 'https://github.com/Normansrule/global-intelligence-atlas';
}

// ------------------------------------------------------------------ modes
function setMode(mode) {
  const next = state.mode === mode ? null : mode;
  if (state.tour && next !== 'tours') { clearInterval(tourTimer); tourTimer = null; endTourSilently(); }
  state.mode = next;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));
  state.measure = []; clearTool();
  $('#globe').style.cursor = state.mode === 'measure' || state.mode === 'quiz' ? 'crosshair' : '';
  if (state.mode === 'tours') toursHome();
  else if (state.mode === 'quiz') quizHome();
  else if (state.mode === 'measure') openNotes('Measure', '<h3>Pick two points</h3><p>Click the globe twice to get the great-circle distance, bearing, and how long light takes to cross it in an optical fibre.</p>');
  else if (state.mode === 'about') aboutPanel();
  else if (state.mode === 'trace') openNotes('Trace', '<h3>Click any place</h3><p>Trace draws how that spot is wired to the world: the nearest internet exchange buildings, the undersea cables that land nearby and every coast they reach, the power stations, the airport, public cameras and radio receivers, and a beam to each satellite overhead — with the light-speed delay of each link.</p><p class="muted">Tip: press C to turn Trace on or off.</p>');
  else closeNotes();
  if (state.mode !== 'trace') tracer?.clear();
  $('#globe').style.cursor = ['measure', 'quiz', 'trace'].includes(state.mode) ? 'crosshair' : '';
}
function endTourSilently() {
  const { prevOn, prevBase, prevSat } = state.tour; state.tour = null;
  state.opts.satellites.groups = prevSat;
  for (const l of LAYERS) toggleLayer(l.id, prevOn.has(l.id));
  renderLayerPanel(); setBase(prevBase);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
document.querySelectorAll('[data-base]').forEach((b) => b.addEventListener('click', () => setBase(b.dataset.base)));

// ------------------------------------------------------------------ search
let index = null; let sel = -1; let hits = [];
async function buildIndex() {
  const wm0 = await worldMonitorData();
  // the same rows the layers draw: open data or World Monitor's lists (opendata.js)
  const wm = { ...wm0 };
  await Promise.all(Object.keys(OPEN_DATA).map(async (id) => { wm[id] = await infraData(id, async () => wm0[id]).catch(() => wm0[id]); }));
  const I = [];
  const add = (name, kind, lat, lng, alt, ref) => I.push({ name, kind, lat, lng, alt, ref, key: name.toLowerCase() });
  wm.cables.forEach((c) => { const [lng, lat] = c.points[Math.floor(c.points.length / 2)] ?? [0, 0]; add(c.name, 'Cable', lat, lng, 1.2, { layer: 'cables', d: c }); });
  wm.pipelines.forEach((p) => { const [lng, lat] = p.points[Math.floor(p.points.length / 2)]; add(p.name, 'Pipeline', lat, lng, 1, { layer: 'pipelines', d: p }); });
  wm.ports.forEach((p) => add(p.name, 'Port', p.lat, p.lon, 0.25, { layer: 'ports', d: p }));
  wm.waterways.forEach((w) => add(w.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), 'Chokepoint', w.lat, w.lon, 0.4, { layer: 'waterways', d: w }));
  wm.datacenters.forEach((d) => add(d.name, 'AI data centre', d.lat, d.lon, 0.15, { layer: 'datacenters', d }));
  wm.spaceports.forEach((s) => add(s.name, 'Spaceport', s.lat, s.lon, 0.2, { layer: 'spaceports', d: s }));
  wm.nuclear.forEach((n) => add(n.name, 'Nuclear site', n.lat, n.lon, 0.15, { layer: 'nuclear', d: n }));
  wm.economic.forEach((e) => add(e.name, 'Financial centre', e.lat, e.lon, 0.2, { layer: 'economic', d: e }));
  wm.minerals.forEach((m) => add(m.name, 'Mine', m.lat, m.lon, 0.2, { layer: 'minerals', d: m }));
  (await getLocal('data/countries.geojson')).features.filter((f) => f.geometry).forEach((f) => {
    const c = centroid(f.geometry); if (c) add(f.properties.name, 'Country', c[0], c[1], 1.1, null);
  });
  (await getLocal('data/cities.json')).rows.forEach(([name, lat, lng, pop, capital, cc, region]) => add(name, capital ? 'Capital city' : 'City', lat, lng, 0.06, { layer: 'cities', d: { name, lat, lng, pop, capital: !!capital, cc, region } }));
  (await getLocal('data/airports.json')).rows.forEach(([iata, icao, name, lat, lng, elev, city, cc, large]) => {
    const d = { iata, icao, name, lat, lng, elev, city, cc, large: !!large };
    add(`${iata} · ${name}`, 'Airport', lat, lng, 0.03, { layer: 'airports', d });
  });
  TOURS.forEach((t) => I.push({ name: t.title, kind: 'Tour', tour: t.id, key: t.title.toLowerCase() }));
  LAYERS.forEach((l) => I.push({ name: l.label, kind: 'Layer', layer: l.id, key: l.label.toLowerCase() }));
  return I;
}
function centroid(g) {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  let best = null; let bestN = 0;
  for (const p of polys) if (p[0].length > bestN) { bestN = p[0].length; best = p[0]; }
  if (!best) return null;
  const [sx, sy] = best.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
  return [sy / best.length, sx / best.length];
}
const q = $('#q'); const list = $('#results');
q.addEventListener('input', async () => {
  index ??= await buildIndex();
  const s = q.value.trim().toLowerCase();
  if (s.length < 2) { list.hidden = true; return; }
  hits = index.filter((x) => x.key.includes(s)).sort((a, b) => a.key.indexOf(s) - b.key.indexOf(s) || (b.kind.includes('City') - a.kind.includes('City')) || a.name.length - b.name.length).slice(0, 9);
  // Planes in the air now, by flight number, callsign or registration, and airlines, with how many are flying.
  if (state.on.has('aircraft')) {
    const fl = findFlights(q.value).map((a) => { const f = describeFlight(a); return { name: `${f.flight ?? a.call}${f.model ? ` · ${f.model}` : ''}`, kind: `In the air now${f.airline ? ` · ${f.airline}` : ''}`, lat: a.lat, lng: a.lng, alt: 0.5, flight: a }; });
    const al = findAirlinesLive(q.value).map((x) => ({ name: x.name, kind: `Airline · ${x.n.toLocaleString()} in the air now`, airline: x.icao }));
    hits = [...fl, ...al, ...hits].slice(0, 9);
  }
  // Animals: where to see one (wildlife.js); an exact animal name goes first
  const wild = (await animalNames(s)).map((n) => ({ name: `Where to see: ${n}`, kind: 'Wildlife · best places and chances', wild: n, exact: n === s }));
  if (q.value.trim().toLowerCase() !== s) return; // typed on meanwhile
  hits = [...wild.filter((w) => w.exact), ...hits, ...wild.filter((w) => !w.exact)].slice(0, 9);
  // v2.24 a typed position (decimal, degrees-minutes-seconds or a geo: link) goes first, with no geocoder
  const pc = astro.parseCoords(q.value);
  if (pc) hits = [{ name: `${astro.fmtLat(pc.lat)}, ${astro.fmtLng(pc.lng)}`, kind: 'Go to this position', lat: pc.lat, lng: pc.lng, alt: 0.12, coords: true }, ...hits].slice(0, 9);
  hits.push({ name: `Search “${q.value.trim()}” worldwide`, kind: 'OpenStreetMap', osm: true });
  sel = -1; renderHits();
});
function renderHits() {
  list.innerHTML = hits.map((h, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel}">${esc(h.name)}<small>${esc(h.kind)}</small></li>`).join('');
  list.hidden = !hits.length;
}
q.addEventListener('keydown', (e) => {
  if (list.hidden) return;
  if (e.key === 'ArrowDown') { sel = Math.min(hits.length - 1, sel + 1); renderHits(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); renderHits(); e.preventDefault(); }
  if (e.key === 'Escape') { list.hidden = true; q.blur(); }
});
$('#search').addEventListener('submit', (e) => { e.preventDefault(); choose(hits[sel >= 0 ? sel : 0]); });
list.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) choose(hits[Number(li.dataset.i)]); });
q.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
async function choose(h) {
  if (!h) return;
  list.hidden = true; q.blur();
  if (h.tour) { setMode('tours'); return startTour(h.tour); }
  if (h.flight) { fly(h.lat, h.lng, h.alt, false); return select({ layer: 'aircraft', d: h.flight }); }
  if (h.airline) { setAirlineFilter(h.airline, api); return toast(`Showing only ${h.name}. Clear it from any of its planes’ flight view.`); }
  if (h.layer) { toggleLayer(h.layer, true); return showLearn(h.layer); }
  if (h.wild) return layerById.wildlife?.search(h.wild);
  if (h.osm) return geocode(q.value.trim());
  if (h.coords) { fly(h.lat, h.lng, h.alt); return surfaceClick(h.lat, h.lng, countryAt(h.lat, h.lng)); }
  if (h.ref) { toggleLayer(h.ref.layer, true); select(h.ref); }
  fly(h.lat, h.lng, h.alt);
  if (h.kind === 'Country') { setPins([]); }
}
async function geocode(text) {
  try {
    const r = await getFeed('nominatim', `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(text)}`, { ttl: 3600_000 });
    if (!r.length) return openNotes('Search', `<p>No place called “${esc(text)}” was found in OpenStreetMap.</p>`);
    openNotes('Search', `<p class="muted">Results © OpenStreetMap contributors (Nominatim).</p>${r.map((p) => {
      const bb = p.boundingbox.map(Number); const span = Math.max(bb[1] - bb[0], (bb[3] - bb[2]) * Math.cos(Number(p.lat) * Math.PI / 180));
      const alt = Math.max(0.002, Math.min(2.5, span / 40));
      return `<button class="tour-card" data-fly="${p.lat},${p.lon},${alt}"><b>${esc(p.name || p.display_name.split(',')[0])}</b><span>${esc(p.display_name)}</span></button>`;
    }).join('')}`);
    const p = r[0]; const bb = p.boundingbox.map(Number);
    fly(Number(p.lat), Number(p.lon), Math.max(0.002, Math.min(2.5, Math.max(bb[1] - bb[0], bb[3] - bb[2]) / 40)));
  } catch { openNotes('Search', isOffline() ? '<p>Offline: searching the whole map needs the internet. Places, airports, ports and layers bundled with the atlas are still found as you type.</p>' /* offline mode */ : '<p class="err">OpenStreetMap search did not respond. Try again in a moment.</p>'); }
}
function fly(lat, lng, altitude, pin = true) {
  globe.pointOfView({ lat, lng, altitude }, reduceMotion ? 0 : 2200);
  if (pin) setPins([{ lat, lng, cls: '' }]);
}
let followAt = 0;
function followTo(lat, lng) { if (performance.now() - followAt < 900) return; followAt = performance.now(); globe.pointOfView({ lat, lng, altitude: state.pov.altitude }, reduceMotion ? 0 : 1100); }

// ------------------------------------------------------------------ camera, readout, auto-detail, hash
// ------------------------------------------------------------------ v2.16 lifelike close-ups
const closeNote = { text: '', credit: '' };
let closeup = null; let closeupLoading = false;
function closeups(pov) {
  if (closeup) return closeup.update(pov);
  if (closeupLoading || pov.altitude > 0.0065 || $('#closeups')?.checked === false) return;
  closeupLoading = true;
  import('./closeup.js').then((m) => {
    closeup = m.installCloseup({ globe, R, ships: () => (state.on.has('ships') ? state.data.ships : null), now: () => clock.date(), isLive: () => clock.isLive(), shadowSize: () => ({ Fast: 1024, Balanced: 2048, High: 4096 }[perf.q.label] ?? 2048),
      note: (t) => { if (t === closeNote.text) return; closeNote.text = t; const a = $('#attribution'); if (a) { a.querySelector('.close-note')?.nextSibling?.remove(); a.querySelector('.close-note')?.remove(); if (t) a.insertAdjacentHTML('afterbegin', `<b class="close-note">${esc(t)}</b> · `); } if (t && !closeNote.told) { closeNote.told = true; toast('Close-up: the roads and buildings are real; the cars are a simulated representation of traffic, and ships are typical models at their real size.'); } } });
    closeup.update(state.pov);
  }).catch(() => { closeupLoading = false; });
}
function onCamera(pov) {
  const prevAlt = state.pov.altitude;
  state.pov = pov;
  farEarth(pov.altitude);
  nav.tune(pov.altitude);
  pulses.setScale(Math.max(0.0002, Math.min(1, pov.altitude / 2.2))); // smooth, every frame (a uniform: free)
  // The night shade floats just above the ground: 5 km up from far away (no flicker against the globe), only
  // tens of metres up close, so low planes and the camera itself are never above or inside it.
  nightShade.scale.setScalar((1 + Math.min(0.0008, Math.max(0.000006, pov.altitude * 0.0015))) / 1.0008);
  // v2.33: up close the shade's flat facets (each about 300 km across) dip up to 2 km into the curved ground, so the
  // depth test hid them in patches and the night came and went in blotches while zooming. Below about 600 km up it
  // is drawn over the ground without the depth test (only the near side of the planet is on screen by then).
  dayNightMaterial.uniforms.zoomK.value = Math.max(0, Math.min(1, Math.log10(2.4 / Math.max(pov.altitude, 0.0024)) / 3)); // v2.45 0 far … 1 at about 15 km
  const close = pov.altitude < 0.1; const sm = nightShade.material;
  if (sm.depthTest === close) { sm.depthTest = !close; nightShade.renderOrder = close ? 1 : 0; sm.needsUpdate = true; }
  if (state.on.has('aircraft') && (Math.abs(Math.log(pov.altitude / prevAlt)) > 0.02 || planesStale(pov))) layoutPlanes(globe, pov.altitude);
  closeups(pov); // v2.16 lifelike close-ups (closeup.js, loaded the first time you zoom in that far)
  city?.update(pov); // v2.53 the city view
  if (!onCamera.raf) onCamera.raf = requestAnimationFrame(() => {
    onCamera.raf = 0;
    // Zooming: re-seat pins on the ground and resize columns so nothing floats above or behind the camera.
    if (Math.abs(Math.log(state.pov.altitude / (onCamera.seatAlt ?? 1))) > 0.1) { onCamera.seatAlt = state.pov.altitude; markers.setCamera(state.pov.altitude); markers.reseat(); zkAlt = state.pov.altitude; markers.rescale(zk()); }
    cullSprites();
  });
  perf?.moving();
  clearTimeout(onCamera.v); onCamera.v = setTimeout(viewSettled, 280);
  if (!cursor) showReadout(pov.lat, pov.lng);
  $('#ro-alt').textContent = `eye ${Math.round(pov.altitude * astro.R_EARTH_KM).toLocaleString()} km`;
  // Automatic detail: below about 4,800 km the 4K globe picture is stretched past its resolution and turns into a
  // grey-blue blur, so switch to sharp satellite tiles well before that (and back only once you are far out).
  if (state.autoDetail && !TILE[state.base]) {
    if (!state.detailTiles && pov.altitude < (state.base === 'night' ? 0.12 : DETAIL_ON)) { state.detailTiles = 'imagery'; applyBase(); }
    else if (state.detailTiles && pov.altitude > (state.base === 'night' ? 0.2 : DETAIL_OFF)) { state.detailTiles = null; applyBase(); }
  }
  clearTimeout(onCamera.t); onCamera.t = setTimeout(writeHash, 500);
}
// After the camera stops: refresh the layers that depend on what is in view (city names, pins, cameras…).
// Work is split into small slices with a yield between layers, so the page never locks up.
const yieldToBrowser = () => new Promise((r) => (window.scheduler?.yield ? window.scheduler.yield().then(r) : setTimeout(r, 0)));
let settleRun = 0;
async function viewSettled() {
  const run = ++settleRun;
  applyZoomScale();
  for (const l of LAYERS) {
    if (!l.viewDependent || !state.on.has(l.id) || !state.data[l.id]) continue;
    await yieldToBrowser(); if (run !== settleRun) return; // a newer camera move superseded this one
    if (l.reloadOnView) refreshLayer(l.id); else state.chan[l.id] = l.channels(state.data[l.id], ctx());
  }
  compose.forceMarkers = true; compose();
}
// Screen-space picking for things drawn as particles or instances (planes, satellites, cameras from afar).
let downAt = null;
$('#globe').addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; state.clickConsumed = false; state.dragging = true; }, true);
addEventListener('pointerup', () => { state.dragging = false; }, true); addEventListener('pointercancel', () => { state.dragging = false; }, true);
$('#globe').addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5 || ['measure', 'quiz', 'trace'].includes(state.mode)) return; // these modes want the ground, not the marker
  if (e.target.closest?.('.pinx')) return;
  const rect = $('#globe').getBoundingClientRect(); const x = e.clientX - rect.left; const y = e.clientY - rect.top;
  const hit = pickAt(x, y);
  if (hit?.zoom) { state.hitAt = performance.now(); state.clickConsumed = true; openHere(hit); return; }
  if (hit) { state.hitAt = performance.now(); state.clickConsumed = true; pickSelect(hit.ref, null, Number.isFinite(hit.lat) ? [hit.lat, hit.lng] : null); }
}, true);
// v2.11: a "+N" badge opens a list of everything folded into it, so markers that share a spot are always reachable.
function openHere(hit) {
  state.here = hit.group ?? [];
  const rows = state.here.map((p, i) => { const [t, sub] = tipParts(p); const l = layerById[p.ref?.layer]; return `<button class="tour-card" data-here="${i}"><b>${esc(t || l?.label || 'Marker')}</b><span>${esc([l?.label, sub].filter(Boolean).join(' · '))}</span></button>`; }).join('');
  openNotes(`${state.here.length} things here`, `<p class="sub">These markers sit too close together to show one by one at this zoom. Pick one, or zoom in to see them spread out.</p>
    <div class="tour-list">${rows}</div><p><button class="btn ghost" data-fly="${hit.lat},${hit.lng},${Math.max(0.0006, state.pov.altitude / 4)}">Zoom in here</button></p>`, 'here');
}
function kmPerPx() { const fov = (globe.camera().fov * Math.PI) / 180; return Math.max(0.0005, (2 * state.pov.altitude * astro.R_EARTH_KM * Math.tan(fov / 2)) / (stageSize.h || innerHeight)); }
const occludedFn = () => { const c = globe.camera().position; const cl = c.length(); return (d) => { const w = globe.getCoords(d.lat, d.lng, d.alt ?? 0); return (w.x * c.x + w.y * c.y + w.z * c.z) / (Math.hypot(w.x, w.y, w.z) * cl) < R / cl - 0.002; }; };
// v2.45 in space (the solar system or another body) the Earth's markers, pins, lines and countries are not there to
// point at: nothing on the Earth answers the mouse, so no Earth cards or hover tips pop up where the globe was.
const inSpace = () => !!state.space || document.body.classList.contains('in-space');
function pickAt(x, y, { elevated = true } = {}) {
  if (state.farEarth) return null; // v2.78 far out, the Earth is a planet in the sky: nothing on it answers the pointer
  if (inSpace()) return null;
  const pin = markers.hitPin(x, y, occludedFn()); if (pin) return pin;
  const g = globe.toGlobeCoords(x, y);
  if (g) {
    const n = state.index.nearest(g.lat, g.lng, kmPerPx() * 9);
    if (n) { // v2.11: several things at the same spot (within 20 m) → list them all instead of silently picking one
      const same = state.index.within(n.item.lat, n.item.lng, 0.02).filter((it, i, a) => it.ref && a.findIndex((o) => o.ref?.d === it.ref.d) === i);
      return same.length > 1 ? { zoom: true, lat: n.item.lat, lng: n.item.lng, more: same.length - 1, group: same, tip: `<div class="tip"><b>${same.length} things here</b><span>Click to see them all</span></div>` } : n.item;
    }
    // merged line layers (cables, pipelines): the nearest segment within a few pixels
    let best = null;
    for (const set of state.lineSets ?? []) { const r = nearestLine(set.segs, g.lat, g.lng, best ? best.km : kmPerPx() * 6); if (r) best = { ...r, set }; }
    if (best) { const it = best.set.items[best.line]; return { lat: g.lat, lng: g.lng, ref: it.ref, tip: it.tip }; }
  }
  if (!elevated) return null;
  const cam = globe.camera().position; const cr = cam.length();
  let best = null; let bestD = 11;
  for (const p of state.elevated) {
    const s2 = globe.getScreenCoords(p.lat, p.lng, p.alt); if (!s2) continue;
    const d = Math.hypot(s2.x - x, s2.y - y); if (d < bestD) { best = p; bestD = d; }
  }
  if (best) return best;
  for (const l of LAYERS) {
    const pk = state.on.has(l.id) && l.pickScreen !== false && ['aircraft', 'satellites'].includes(l.id) && state.chan[l.id]?.pick; if (!pk) continue;
    for (const p of pk) {
      const s = globe.getScreenCoords(p.lat, p.lng, p.alt); if (!s) continue;
      const d = Math.hypot(s.x - x, s.y - y); if (d >= bestD) continue;
      const w = globe.getCoords(p.lat, p.lng, p.alt); // hidden behind the Earth?
      const dx = w.x - cam.x; const dy = w.y - cam.y; const dz = w.z - cam.z; const len = Math.hypot(dx, dy, dz);
      const tca = -(cam.x * dx + cam.y * dy + cam.z * dz) / len; const d2 = cr * cr - tca * tca;
      if (tca > 0 && d2 < R * R && tca - Math.sqrt(R * R - d2) < len - 0.01) continue;
      best = p; bestD = d;
    }
  }
  return best;
}
const planeTip = (a) => { const f = describeFlight(a); const r = flightState.route[a.call]; return `<div class="tip"><b>${esc(f.flight || a.id.toUpperCase())}${f.model ? ` · ${esc(f.model)}` : ''}</b>${f.airline || r?.origin ? `<span>${esc([f.airline, r?.origin && r?.destination ? `${r.origin.iata_code || r.origin.icao_code} → ${r.destination.iata_code || r.destination.icao_code}` : ''].filter(Boolean).join(' · '))}</span>` : ''}<span>${a.ground ? 'on the ground' : `${Math.round(a.altFt).toLocaleString()} ft`}${a.kt ? ` · ${Math.round(a.kt * 1.852)} km/h` : ''} · click for the flight view</span></div>`; };
// Hover tooltips from the same index (throttled).
let hoverAt = 0; const tipEl = document.createElement('div'); tipEl.className = 'hovertip'; tipEl.hidden = true; document.body.appendChild(tipEl);
$('#globe').addEventListener('pointermove', (e) => {
  const now = performance.now(); if (now - hoverAt < 70) return; hoverAt = now;
  if (inSpace()) { tipEl.hidden = true; return; }
  const rect = $('#globe').getBoundingClientRect(); const x = e.clientX - rect.left; const y = e.clientY - rect.top;
  const h0 = pickAt(x, y, { elevated: false });
  const h = h0 && !h0.tip && h0.ref?.layer === 'aircraft' ? { ...h0, tip: planeTip(h0.ref.d) } : h0;
  if (e.buttons) { tipEl.hidden = true; return; } // no hover cards while dragging
  if (h?.tip) { const gn = !h.zoom && itemGlyph(h.ref); tipEl.innerHTML = (gn ? glyphSvg(gn, solid(h.color, layerById[h.ref.layer]?.swatch ?? '#eef3f6'), 22) : '') + h.tip; tipEl.hidden = false; tipEl.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - 300)}px, ${e.clientY + 14}px)`; $('#globe').style.cursor = 'pointer'; }
  else if (state.hover && state.pov.altitude > 0.25 && !state.mode && !state.farEarth) { tipEl.innerHTML = `<div class="tip"><b>${esc(state.hover.properties.name)}</b><span>click for the country card</span></div>`; tipEl.hidden = false; tipEl.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - 300)}px, ${e.clientY + 14}px)`; }
  else { tipEl.hidden = true; if (!state.hover) $('#globe').style.cursor = state.mode === 'measure' || state.mode === 'quiz' ? 'crosshair' : ''; }
});
$('#globe').addEventListener('pointerleave', () => { tipEl.hidden = true; });
let cursor = null;
function showReadout(lat, lng) { $('#ro-lat').textContent = astro.fmtLat(lat); $('#ro-lng').textContent = astro.fmtLng(lng); }
$('#globe').addEventListener('pointermove', (e) => {
  const c = inSpace() ? null : globe.toGlobeCoords(e.offsetX, e.offsetY);
  cursor = c; if (c) showReadout(c.lat, c.lng); else showReadout(state.pov.lat, state.pov.lng);
  if (!hoverQueued) { hoverQueued = true; requestAnimationFrame(() => { hoverQueued = false; setHover(cursor && state.on.has('borders') ? countryAt(cursor.lat, cursor.lng) : null); }); }
});
let hoverQueued = false;
$('#calm-motion')?.addEventListener('change', (e) => setMotion(e.target.checked ? 'calm' : 'full')); // v2.66
if ($('#calm-motion')) { $('#calm-motion').checked = motionLevel() !== 'full'; $('#calm-motion').disabled = motionLevel() === 'off'; }
$('#fit-click')?.addEventListener('change', (e) => { fitClick.on = e.target.checked; try { localStorage.setItem('gia-fit-click', e.target.checked ? 'on' : 'off'); } catch { /* private mode */ } });
if ($('#fit-click')) $('#fit-click').checked = fitClick.on;
$('#closeups')?.addEventListener('change', (e) => { if (closeup) closeup.setEnabled(e.target.checked); else if (e.target.checked) closeups(state.pov); try { localStorage.setItem('global-intelligence-atlas-closeups', e.target.checked ? 'on' : 'off'); } catch { /* private mode */ } });
try { if (localStorage.getItem('global-intelligence-atlas-closeups') === 'off' && $('#closeups')) $('#closeups').checked = false; } catch { /* private mode */ }
$('#autodetail').addEventListener('change', (e) => { state.autoDetail = e.target.checked; if (!state.autoDetail && state.detailTiles) { state.detailTiles = null; applyBase(); } });

function readHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  const m = h.match(/@(-?[\d.]+),(-?[\d.]+),([\d.]+)/);
  if (m) state.pov = { lat: +m[1], lng: +m[2], altitude: +m[3] }; else state.pov = { lat: 18, lng: Math.round(-new Date().getTimezoneOffset() / 4), altitude: 2.4 };
  const b = h.match(/[&]b=([a-z]+)/); if (b && (TILE[b[1]] || TEX[b[1]])) state.base = b[1];
  const shared = /[&]s=1/.test(h); // a link someone shared: always honour its layers
  const l = h.match(/[&]l=([\w,]*)/); state.bootLayers = l ? l[1].split(',') : []; if (l && (!NEW_VERSION || shared)) state.on = new Set(l[1].split(',').filter((x) => layerById[x] && !state.excluded?.has(x)));
  const tl = h.match(/[&]t=(\d+)/); state.pendingTilt = tl ? Math.min(75, +tl[1]) : 0; // v2.19 a tilted view: #...&t=60
  const sp = h.match(/[&]sp=([a-z]+)/); state.pendingSpace = sp ? sp[1] : null; // a link into space: #...&sp=saturn
  const sel = h.match(/[&]sel=([\w-]+)~([^&]+)/);
  if (sel && layerById[sel[1]]) { state.pendingSel = { layer: sel[1], id: sel[2] }; state.on.add(sel[1]); }
}
function writeHash() {
  if (state.linking) return; // v2.57 following a pasted link: leave the address as the link
  const p = state.pov; const sel = currentSel();
  history.replaceState(history.state, '', `#@${p.lat.toFixed(p.altitude < 0.01 ? 5 : 3)},${p.lng.toFixed(p.altitude < 0.01 ? 5 : 3)},${p.altitude < 0.01 ? +p.altitude.toPrecision(2) : p.altitude.toFixed(3)}&b=${state.base}&l=${[...state.on].join(',')}${sel ? `&sel=${sel.layer}~${encodeURIComponent(sel.id)}` : ''}${state.space ? `&sp=${state.space}` : ''}${state.tilt ? `&t=${Math.round(state.tilt)}` : ''}`);
}
// ---- shareable links to one item: #...&sel=layer~id
const idOf = (d) => { const v = d?.id ?? d?.icao ?? d?.mmsi ?? d?.iata ?? d?.norad ?? d?.name ?? d?.title; return v == null ? null : String(v).slice(0, 80); };
function currentSel() {
  if (flightState.selected) return { layer: 'aircraft', id: flightState.selected };
  const r = state.selected; const id = r && idOf(r.d); return id ? { layer: r.layer, id } : null;
}
function shareLink() {
  writeHash();
  const url = `${location.origin}${location.pathname}${location.hash}${location.hash.includes('s=1') ? '' : '&s=1'}`;
  const done = () => toast('Link copied — it opens this view with the same layers and this item selected');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => prompt('Copy this link', url)); else prompt('Copy this link', url);
}
/** After a layer loads, open the item a shared link pointed at. */
function trySharedSel(id) {
  const want = state.pendingSel; if (!want || want.layer !== id) return;
  const ch = state.chan[id]; if (!ch) return;
  const refs = [...(ch.points ?? []), ...(ch.pick ?? []), ...(ch.labels ?? [])].map((p) => p.ref).filter(Boolean);
  const ref = refs.find((r) => idOf(r.d) === decodeURIComponent(want.id)) ?? (id === 'aircraft' ? (state.data.aircraft?.ac ?? []).filter((a) => a.id === want.id).map((a) => ({ layer: 'aircraft', d: a }))[0] : null);
  if (!ref) return;
  state.pendingSel = null; state.noPush = true; try { select(ref); } finally { state.noPush = false; }
  const d = ref.d; const lat = d.lat ?? d.geometry?.coordinates?.[1]; const lng = d.lng ?? d.geometry?.coordinates?.[0];
  if (Number.isFinite(lat) && Number.isFinite(lng) && !/@/.test(location.hash.split('&')[0])) fly(lat, lng, Math.min(state.pov.altitude, 1.2), false);
}

// ------------------------------------------------------------------ clock, spin, screenshot, keys
function tickClock() {
  const d = clock.date(); const s = astro.subsolarPoint(d); const live = clock.isLive();
  const off = (clock.now() - Date.now()) / 3600_000;
  $('#clock').innerHTML = `<b>${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)}</b> UTC ${live ? '<i class="livepill">LIVE</i>' : `<i class="timepill">${off >= 0 ? '+' : '−'}${Math.abs(off) < 48 ? `${Math.abs(off).toFixed(1)} h` : `${Math.abs(off / 24).toFixed(1)} d`} · ${clock.paused ? 'paused' : speedLabel(clock.speed)}</i>`} · Sun over ${astro.fmtLat(s.lat).replace(/\.\d+/, '')}, ${astro.fmtLng(s.lng).replace(/\.\d+/, '')}`;
  const sl = $('#time-slider'); if (sl && document.activeElement !== sl) sl.value = String(Math.max(-168, Math.min(48, off)));
  $('#time-play') && ($('#time-play').innerHTML = ui(clock.paused ? 'play' : 'pause'), $('#time-play').setAttribute('aria-label', clock.paused ? 'Play' : 'Pause'));
  $('#time-speed') && ($('#time-speed').textContent = speedLabel(clock.speed));
  document.body.classList.toggle('timetravel', !live);
}
setInterval(tickClock, 500); tickClock();
// ---- time machine controls
function stepSpeed(dir) { const i = SPEEDS.indexOf(clock.speed); const j = Math.max(0, Math.min(SPEEDS.length - 1, (i < 0 ? SPEEDS.indexOf(1) : i) + dir)); clock.setSpeed(SPEEDS[j]); tickClock(); }
$('#clock').addEventListener('click', () => { $('#timebar').hidden = !$('#timebar').hidden; });
// When the time machine is open, lift the zoom buttons above it so the two never overlap.
{ const tb = $('#timebar'); const mc = document.querySelector('.stage .mapctl');
  // Keep the map controls above the time bar. Its height changes when it wraps: when the stage narrows (a side panel
  // opens) or its clock text changes length. Mutation observers run before the next paint, so measure right away.
  const lift = () => { if (mc) mc.style.bottom = tb.hidden ? '' : `${tb.offsetHeight + 22}px`; };
  const ro = new ResizeObserver(lift); ro.observe(tb); ro.observe(document.querySelector('.stage') ?? tb);
  new MutationObserver(lift).observe(tb, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true, characterData: true });
  new MutationObserver(lift).observe(document.body, { attributes: true, attributeFilter: ['class'] }); }
$('#time-slower').addEventListener('click', () => stepSpeed(-1));
$('#time-faster').addEventListener('click', () => stepSpeed(1));
$('#time-play').addEventListener('click', () => { clock.pause(); tickClock(); });
$('#time-live').addEventListener('click', () => { clock.live(); tickClock(); for (const id of ['sun', 'stations', 'satellites', 'quakes']) refreshLayer(id, { soft: true }); toast('Back to live time'); });
$('#time-back').addEventListener('click', () => { clock.shift(-3600_000 * 6); tickClock(); });
$('#time-fwd').addEventListener('click', () => { clock.shift(3600_000 * 6); tickClock(); });
$('#time-slider').addEventListener('input', (e) => { clock.set(Date.now() + Number(e.target.value) * 3600_000); tickClock(); });
$('#time-replay').addEventListener('click', () => replayQuakes());
// Watch an eclipse: the Day/night map (the only one that draws the Moon's shadow on the ground), the time machine at
// 10 minutes a second from two hours before the middle to two hours after, then a pause. An eclipse of the Sun is
// watched on the globe over the place where it is greatest; an eclipse of the Moon out at the Moon.
function watchEclipse(e) {
  if (!SHADED.has(state.base)) setBase('daynight');
  clock.set(e.peak - 2 * 3600_000); clock.setSpeed(600); state.eclipseEnd = e.peak + 2 * 3600_000;
  $('#timebar').hidden = false; tickClock(); refreshLayer('sun', { soft: true });
  const kind = e.body === 'sun' ? 'Eclipse of the Sun' : 'Eclipse of the Moon';
  if (e.body === 'moon') cosmos.explore('moon');
  else {
    const go = () => globe.pointOfView({ lat: e.lat, lng: e.lng, altitude: 2.1 }, reduceMotion ? 0 : 2200);
    if (cosmos.focus()) { cosmos.leave(); setTimeout(go, reduceMotion ? 50 : 4200); } else { closeNotes(); go(); }
  }
  toast(`${kind}, ${new Date(e.peak).toISOString().slice(0, 10)}: running at 10 minutes a second. Press Live to come back.`);
}
function replayQuakes() {
  state.opts.quakes.feed = '2.5_week'; delete state.data.quakes; if (!state.on.has('quakes')) toggleLayer('quakes', true); else refreshLayer('quakes');
  clock.set(Date.now() - 7 * 86_400_000); clock.setSpeed(3600); $('#timebar').hidden = false; tickClock();
  globe.pointOfView({ lat: 5, lng: 150, altitude: 2.4 }, reduceMotion ? 0 : 1500);
  toast('Replaying the last 7 days of earthquakes at one hour per second — watch the Ring of Fire light up');
}
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === '[') stepSpeed(-1); if (e.key === ']') stepSpeed(1); if (e.key === '\\') { clock.live(); tickClock(); }
});
$('#spin').addEventListener('click', toggleSpin);
function toggleSpin() { controls.autoRotate = !controls.autoRotate; $('#spin').setAttribute('aria-pressed', String(controls.autoRotate)); }
$('#shot').addEventListener('click', () => {
  const a = document.createElement('a');
  gov?.renderNow(); // the drawing buffer isn't preserved (faster), so draw a fresh frame and read it straight away
  a.href = globe.renderer().domElement.toDataURL('image/png');
  a.download = `global-intelligence-atlas-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.png`; a.click();
});
$('#brand').addEventListener('click', (e) => { e.preventDefault(); globe.pointOfView({ lat: 18, lng: state.pov.lng, altitude: 2.4 }, reduceMotion ? 0 : 1500); });
$('#open-layers').addEventListener('click', () => shell?.open('layers'));
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === '/') { e.preventDefault(); q.focus(); }
  else if (e.key === 'r' || e.key === 'R') toggleSpin();
  else if (e.key === 'l' || e.key === 'L') shell?.open('layers');
  else if (e.key === 'b' || e.key === 'B') radarTool().then((t) => t?.toggle()); // v2.71
  else if ((e.key === 'j' || e.key === 'J') && !e.ctrlKey && !e.metaKey && !e.altKey) beforeAfter().then((t) => t.toggle()); // v2.80
  else if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey) outlookTool().then((t) => t.toggle()); // v2.85
  else if (e.key === 'i' || e.key === 'I') mapListOpen().then(() => document.querySelector('.ml-sum')?.focus()); // v2.71
  else if (e.key === '?') keys.toggle(); // v2.58 the shortcuts sheet (About is a button on it)
  else if (e.key === 't' || e.key === 'T') setMode('tours');
  else if (e.key === 'q' || e.key === 'Q') setMode('quiz');
  else if (e.key === 'm' || e.key === 'M') setMode('measure');
  else if (e.key === 'c' || e.key === 'C') setMode('trace');
  else if (e.key === 'Escape') { if (window.gia?.beforeAfter?.isOpen?.()) window.gia.beforeAfter.close(); else if (state.tour) endTour(); else if (state.mode) setMode(null); else if (document.body.classList.contains('right-open')) closeNotes(); else return; e.stopImmediatePropagation(); }
});

// ------------------------------------------------------------------ sensor looks (idea from God's Eye View, MIT)
const LOOKS = ['normal', 'nvg', 'flir', 'crt', 'hud', 'print', 'noir'];
function setLook(look) {
  state.look = LOOKS.includes(look) ? look : 'normal';
  document.body.dataset.look = state.look;
  hud?.show(state.look === 'hud');
  document.querySelectorAll('[role="radio"][data-look]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.look === state.look)));
  viewLabel();
}
function viewLabel() {
  const el = document.getElementById('view-label'); if (!el) return;
  const b = document.querySelector(`button[data-base="${state.base}"]`)?.textContent ?? 'Map'; const l = document.querySelector(`button[data-look="${state.look}"]`)?.textContent ?? '';
  el.textContent = `Map: ${b}${l && l !== 'Normal' ? ` · ${l}` : ''}`;
}
document.getElementById('view-btn')?.addEventListener('click', () => shell?.open('map'));
document.querySelectorAll('[data-look]').forEach((b) => b.addEventListener('click', () => setLook(b.dataset.look)));
document.addEventListener('keydown', (e) => { if (!e.target.matches('input, select, textarea') && /^[1-7]$/.test(e.key)) setLook(LOOKS[Number(e.key) - 1]); });
const keys = installKeys({ esc, openAbout: () => shell?.open('about') });
const sunclock = installSunClock({ closeup: () => closeup, clock, host: document.getElementById('globe') ?? document.body }); // v2.62
const crumbs = installCrumbs({ globe, state, fly: (a, b, c) => fly(a, b, c, false), getLocal, waterName, inSpace: () => !!(cosmos?.focus?.() || state.space) }); // v2.59 where am I
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-keys-open]')) keys.open(); });
let gev = null; let tracker = null; let analyst = null; let hud = null; let tracer = null; let extras = null; let sky = null; let shell = null;
$('#gibs-date-input').max = new Date(Date.now() - 24 * 3600_000).toISOString().slice(0, 10);
$('#gibs-date-input').value = gibsDate();
$('#gibs-date-input').addEventListener('change', (e) => { state.gibsDate = e.target.value || null; applyBase(); });

// ------------------------------------------------------------------ plug-in layers (flights, cameras, places)
const api = { factsHtml: (r) => factsHtml(r), now: () => clock.date(), view: () => viewOf(state.pov), particleBudget: () => ({ High: 6000, Balanced: 3500, Fast: 1500 }[perf.q.label] ?? 4000), clearTool: () => clearTool(), setPins: (p) => setPins(p), compose: () => { compose.forceMarkers = true; compose(); }, closeNotes: () => closeNotes(), LAYERS, pulse: (a, b, c) => pulse(a, b, c), flash: (a, b, c) => flash(a, b, c), globe, state, esc, $, reduceMotion, openNotes, isOpen, refreshLayer, fly, followTo, setBase, wmo: (c) => WMO[c] ?? '—', select, toast: (m) => toast(m), toggleLayer: (id, on) => toggleLayer(id, on), openWall: () => openWall(api), placeName: (a, b) => placeName(a, b), isDesktop, repoUrl: () => sourceRepoUrl() };
const health = installHealth(api); const watch = installWatch(api); const updates = installUpdates(api); // v2.94
const offline = installOffline(api); // offline mode: the chip, the Offline kit, refresh when the internet is back
installSound(); // v2.15: the speaker in the top bar and Listen in the page header
{
  const add = (layer, afterId) => { const i = LAYERS.findIndex((l) => l.id === afterId); LAYERS.splice(i + 1, 0, layer); layerById[layer.id] = layer; };
  const added = [];
  for (const r of REGISTRY) { const l = r.make(api, { watch }); if (r.group) l.group = r.group; add(l, r.after); added.push(l); }
  for (const l of LAYERS) l.fresh = ['ports', 'cables'].includes(l.id); // the “new” badge marks what changed in this version
  layerById.aircraft.on = true; layerById.cameras.on = true;
  for (const [i, g] of EXTRA_GROUPS) GROUPS.splice(i, 0, g);
  // A shared link (&s=1) keeps exactly its layers, even on a visitor's first look at a new version; before v2.13
  // the layers added here (live flights, ships, cameras…) were dropped from such a link and the defaults put in.
  const hash = decodeURIComponent(location.hash); const sharedLink = /[&]s=1/.test(hash);
  for (const l of added) {
    state.opts[l.id] = Object.fromEntries((l.options ?? []).map((o) => [o.id, structuredClone(o.value)]));
    if (l.on && ((NEW_VERSION && !sharedLink) || !hash.includes('&l='))) state.on.add(l.id);
  }
  // hash may list layers that only exist now
  const hl = hash.match(/[&]l=([\w,]*)/);
  if (hl && (!NEW_VERSION || sharedLink)) for (const id of hl[1].split(',')) if (layerById[id] && !state.excluded?.has(id)) state.on.add(id);
  const q = new URLSearchParams(location.search);
  applyEdition(q.get('edition'));
  feedsReady.then(() => {
    if (!q.has('edition') && appConfig().edition) applyEdition(appConfig().edition);
    loadPlugins([...(appConfig().plugins ?? []), ...(q.get('plugins') ?? '').split(',')]);
  });
}

// ------------------------------------------------------------------ editions and plug-ins (registry.js)
// An edition leaves layers out: they leave LAYERS (so lists, presets, tours and drawing skip them) but stay in
// layerById, so code that names them keeps working. Plug-ins are layer modules in app/plugins/<name>.js.
function applyEdition(name) {
  const id = editionOf(name); const ed = EDITIONS[id];
  state.edition = id; state.excluded = new Set(ed.exclude);
  for (const x of ed.exclude) {
    if (state.on.has(x)) { if (document.querySelector('#layer-list .group')) toggleLayer(x, false, { quiet: true }); else state.on.delete(x); }
    const i = LAYERS.findIndex((l) => l.id === x); if (i >= 0) LAYERS.splice(i, 1);
  }
  document.body.dataset.edition = id;
  for (const sec of ed.hideSections) document.querySelectorAll(`.rail [data-section="${sec}"]`).forEach((b) => { b.hidden = true; });
  if (document.querySelector('#layer-list .group')) renderLayerPanel();
}
state.plugins = [];
async function loadPlugins(names) {
  for (const name of pluginNames(names.filter(Boolean))) {
    if (state.plugins.some((p) => p.name === name)) continue;
    try {
      const mod = await import(`../plugins/${name}.js`);
      for (const [k, v] of Object.entries(mod.sources ?? {})) if (!SOURCES[k]) SOURCES[k] = { ...v, plugin: name };
      const l = typeof mod.default === 'function' ? mod.default(api) : mod.default;
      const problems = validateLayer(l, { groups: GROUPS, taken: new Set(Object.keys(layerById)) });
      if (problems.length) { state.plugins.push({ name, ok: false, problems }); console.warn(`[plugins] ${name}:`, problems.join('; ')); toast(`Plug-in “${name}” was not added: ${problems[0]}`); continue; }
      if (state.excluded?.has(l.id)) continue;
      l.plugin = name; l.fresh = true;
      const after = [...LAYERS].reverse().find((x) => x.group === l.group)?.id;
      const i = after ? LAYERS.findIndex((x) => x.id === after) : LAYERS.length - 1; LAYERS.splice(i + 1, 0, l); layerById[l.id] = l;
      state.opts[l.id] = Object.fromEntries((l.options ?? []).map((o) => [o.id, structuredClone(o.value)]));
      state.plugins.push({ name, ok: true, id: l.id });
      if (l.on || state.bootLayers?.includes(l.id)) toggleLayer(l.id, true, { quiet: true });
    } catch (e) { state.plugins.push({ name, ok: false, problems: [e.message] }); console.warn(`[plugins] ${name}:`, e); }
  }
  renderLayerPanel();
}
function layerManifest() {
  return { app: 'Global Intelligence Atlas', version: VERSION, edition: state.edition, generatedAt: new Date().toISOString(),
    editions: Object.fromEntries(Object.entries(EDITIONS).map(([k, e]) => [k, { label: e.label, about: e.about, exclude: e.exclude }])),
    layers: Object.values(layerById).map((l) => ({ ...manifest(l, { origin: l.plugin ? `plugin:${l.plugin}` : 'core' }), inThisEdition: !state.excluded?.has(l.id) })),
    plugins: state.plugins };
}
function manifestPanel() {
  const m = layerManifest(); const blob = URL.createObjectURL(new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' }));
  openNotes('Layer manifest', `<p>Each layer describes itself: where its data comes from, under which terms, how often it refreshes and what it can do. This is the <b>${esc(EDITIONS[m.edition].label)}</b> edition (${esc(EDITIONS[m.edition].about)}).</p>
    <p><a class="btn ghost" href="${blob}" download="global-intelligence-atlas-layers-${VERSION}.json">Download the manifest (JSON)</a></p>
    <div class="table-scroll"><table class="manifest"><thead><tr><th>Layer</th><th>Sources and terms</th><th>Refresh</th><th>Can</th></tr></thead><tbody>
    ${m.layers.filter((l) => l.inThisEdition).map((l) => `<tr data-mf="${esc(l.id)}"><td><b style="color:${esc(l.swatch)}">●</b> ${esc(l.label)}<small>${esc(l.id)} · ${esc(l.group)}${l.origin !== 'core' ? ` · ${esc(l.origin)}` : ''}</small></td><td>${l.sources.map((s) => `${esc(s.name ?? s.id)}<small>${esc(s.license ?? '')}</small>`).join('')}</td><td>${l.refreshSeconds ? `${l.refreshSeconds >= 3600 ? `${Math.round(l.refreshSeconds / 3600)} h` : l.refreshSeconds >= 60 ? `${Math.round(l.refreshSeconds / 60)} min` : `${l.refreshSeconds} s`}` : 'once'}</td><td>${esc(l.capabilities.join(', '))}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted">Editions: ${Object.entries(EDITIONS).map(([k, e]) => `<a href="?edition=${k}${esc(location.hash)}">${esc(e.label)}</a>`).join(' · ')}. Plug-ins: ${m.plugins.length ? m.plugins.map((p) => `${esc(p.name)} (${p.ok ? 'added' : esc(p.problems[0])})`).join(', ') : 'none'}.</p>`, 'manifest');
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-manifest]')) manifestPanel(); });

// ------------------------------------------------------------------ datasets (opendata.js)
// Most infrastructure layers can draw independently sourced open data instead of World Monitor's curated lists.
function datasetsPanel() {
  const mode = datasetMode();
  const ids = [...Object.keys(OPEN_DATA), ...WM_ONLY].filter((id) => layerById[id]);
  const now = (id) => (WM_ONLY.includes(id) || origins[id] === 'worldmonitor' ? 'World Monitor' : origins[id] === 'open' ? 'Open data' : 'not loaded yet');
  openNotes('Datasets', `<p>The infrastructure layers began with the curated lists from <a href="https://github.com/koala73/worldmonitor" target="_blank" rel="noopener">World Monitor</a> by Elie Habib. Most of them can now draw independently sourced open data instead, refreshed monthly. World Monitor stays credited whichever you choose.</p>
    <div class="chemctl"><select id="ds-mode" aria-label="Datasets">${Object.entries(DATASET_MODES).map(([k, l]) => `<option value="${k}" ${k === mode ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><small>Site owners set the default with "datasets" in config.json; a link can carry ?datasets=open.</small></div>
    <div class="table-scroll"><table class="manifest"><thead><tr><th>Layer</th><th>Open data and terms</th><th>Drawing now</th></tr></thead><tbody>
    ${ids.map((id) => { const o = OPEN_DATA[id]; return `<tr data-ds="${esc(id)}"><td>${esc(layerById[id].label)}<small>${esc(id)}</small></td><td>${o ? `${esc(o.name)}<small>${esc(o.terms)}</small>` : 'None yet: World Monitor’s list only'}</td><td>${now(id)}</td></tr>`; }).join('')}
    </tbody></table></div>`, 'datasets');
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-datasets]')) datasetsPanel(); });
document.addEventListener('change', (e) => {
  if (e.target.id !== 'ds-mode') return;
  setDatasetMode(e.target.value); index = null;
  for (const id of Object.keys(OPEN_DATA)) { delete state.data[id]; delete origins[id]; if (state.on.has(id)) refreshLayer(id); }
  setTimeout(() => { if (state.notesKey === 'datasets') datasetsPanel(); }, 1500);
});

// ------------------------------------------------------------------ boot
function intro() {
  if (intro.done) return; intro.done = true;
  const target = { ...state.pov };
  if (reduceMotion || location.hash.includes('@')) return;
  globe.pointOfView({ ...target, altitude: 7 }, 0);
  requestAnimationFrame(() => globe.pointOfView(target, 2400));
}
globe.pointOfView(state.pov, 0);
setBase(state.base);
renderLayerPanel();
// v2.16 speed: draw the globe and the light layers first; big local files (the 5 MB traffic-camera list) wait until
// the browser is idle after the first frames, so they never hold up the first view.
const LATER = new Set(['cameras', 'webcams', 'alpr']);
const whenIdle = (fn, ms = 1500) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: ms }) : setTimeout(fn, 300));
for (const id of state.on) if (!LATER.has(id)) refreshLayer(id);
addEventListener('load', () => whenIdle(() => { for (const id of state.on) if (LATER.has(id) && !state.data[id]) refreshLayer(id); }), { once: true });
if (document.readyState === 'complete') whenIdle(() => { for (const id of state.on) if (LATER.has(id) && !state.data[id]) refreshLayer(id); });
booted = true;
$('#apply-now').addEventListener('click', applyPending);
$('#notes-back')?.addEventListener('click', detailsBack);
$('#layer-filter')?.addEventListener('input', filterLayers);
$('#apply-undo').addEventListener('click', () => { state.pending.clear(); renderLayerPanel(); });
const live = installLive(api);
tracer = installTrace(api);
/** A human name for a spot: the nearest big city if there is one close by, else the country or the sea. */
function placeName(lat, lng) {
  let best = null; let bestKm = 120;
  for (const c of state.data.cities ?? []) { if (Math.abs(c.lat - lat) > 1.2) continue; const km = astro.haversineKm(lat, lng, c.lat, c.lng); if (km < bestKm) { bestKm = km; best = c; } }
  const country = countryAt(lat, lng)?.properties?.name;
  if (best) return `${bestKm < 15 ? '' : 'near '}${best.name}${country ? `, ${country}` : ''}`;
  return country ?? waterName(lat, lng);
}
sky = installSky({ ...api, placeName });
extras = installExtras({
  ...api, LAYERS, PRESETS, TOURS, toggleLayer, renderLayerPanel, showLearn, preset, countryAt, geocode, fly,
  startTour: (id) => { if (state.mode !== 'tours') setMode('tours'); startTour(id); },
  start: (k) => { const b = document.createElement('button'); b.dataset.start = k; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); },
  trace: () => { setMode('trace'); tracer.trace(state.pov.lat, state.pov.lng); },
  whatsNew: () => whatsNew(), where: () => openWhereWas(api), dropIn: () => pegman?.dropMiddle(), keys, layer: (id) => layerById[id], solarElevation: astro.solarElevation, sky: (lat, lng) => sky.open(lat, lng),
});
$('#pal-open').addEventListener('click', () => extras.open());
// "The world right now, counted": the top of the Live section as an Isotype chart. Quantities are rows of
// identical units (one unit = a round number of things, stated in the row); single facts get one glyph. Every
// row is a button that switches on, or flies to, what it counts.
const UNIT_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
const unitFor = (n, max = 12) => UNIT_STEPS.find((u) => n / u <= max) ?? 20000;
const lastCount = new Map(); // label -> number shown last time, so units only count in when the number changed
const countedRow = (attrs, glyph, tone, label, n, sub) => {
  const same = lastCount.get(label) === n; lastCount.set(label, n);
  const per = unitFor(n); const whole = Math.floor(n / per); const part = n / per - whole;
  const units = Array.from({ length: whole }, (_, i) => `<i style="--i:${i}">${unitSvg(glyph)}</i>`).join('')
    + (part >= 0.1 ? `<i class="part" style="--i:${whole};--p:${Math.round(part * 100)}%">${unitSvg(glyph)}</i>` : '');
  return `<button class="crow tone-${tone}${same ? ' still' : ''}" ${attrs}><span class="crow-l">${esc(label)}</span><b>${n.toLocaleString()}</b>`
    + `<span class="crow-u" role="img" aria-label="${n.toLocaleString()} ${esc(label.toLowerCase())}">${units || '<em>none</em>'}</span>`
    + `<small>${per > 1 ? `one figure = ${per.toLocaleString()} · ` : ''}${sub}</small></button>`;
};
const factRow = (attrs, glyph, tone, label, value, sub) => `<button class="crow fact tone-${tone}" ${attrs}><span class="crow-l">${esc(label)}</span><b>${value}</b><span class="crow-u">${unitSvg(glyph, 18)}</span><small>${sub}</small></button>`;
const offRow = (attrs, glyph, label, sub) => `<button class="crow off" ${attrs}><span class="crow-l">${esc(label)}</span><b>Off</b><span class="crow-u">${unitSvg(glyph, 18)}</span><small>${sub}</small></button>`;
api.liveOverview = () => {
  const now = clock.date().getTime(); const t = []; const f = [];
  const qs = (state.data.quakes ?? []).filter((q) => now - q.properties.time < 86_400_000);
  if (state.data.quakes) { const top = qs.reduce((b, q) => (!b || q.properties.mag > b.properties.mag ? q : b), null); t.push(countedRow(top ? `data-fly="${top.geometry.coordinates[1]},${top.geometry.coordinates[0]},1.2"` : 'data-enable="quakes"', 'quake', 'red', 'Earthquakes, last 24 hours', qs.length, top ? `strongest M${top.properties.mag.toFixed(1)}` : 'none recorded')); }
  else t.push(offRow('data-enable="quakes"', 'quake', 'Earthquakes', 'turn on to count them'));
  const al = state.data.alerts;
  if (al) { const red = al.filter((a) => a.level === 'Red').length; const orange = al.filter((a) => a.level === 'Orange').length; t.push(countedRow('data-enable="alerts"', 'alert', 'red', 'Disaster alerts, red and orange', red + orange, `${red} red · ${orange} orange`)); }
  else t.push(offRow('data-enable="alerts"', 'alert', 'Disaster alerts', 'turn on the Global Disaster Alert and Coordination System (GDACS)'));
  const wx = api.skyStats?.();
  if (wx) { t.push(countedRow('data-enable="skyfx"', 'bolt', 'blue', 'Thunderstorms on the globe', wx.storms, `${Math.round(wx.cloud * 100)} % of the Earth under cloud`)); if (wx.fires != null) t.push(countedRow('data-enable="skyfx"', 'flame', 'red', 'Fire hotspots', wx.fires, 'seen by satellite in the last day')); }
  else t.push(offRow('data-enable="skyfx"', 'storm', 'Weather', 'turn on clouds, rain, lightning and fire'));
  const ac = state.data.aircraft; if (ac) t.push(countedRow('data-board="1"', 'plane', 'blue', 'Aircraft tracked', ac.ac.length, ac.snapshotAge != null ? `snapshot ${Math.round(ac.snapshotAge)} min old` : 'live'));
  const nw = state.data.news; if (nw) t.push(countedRow('data-enable="news"', 'news', 'green', 'Places in the news', nw.items?.length ?? 0, 'last 24 hours'));
  const iss = state.data.stations ? satPositions(state.data.stations, clock.date()).find((p) => /ISS \(ZARYA\)|^ISS$/.test(p.name)) : null;
  f.push(iss ? factRow('data-ride="on"', 'sat', 'blue', 'The International Space Station (ISS) is over', esc(placeName(iss.lat, iss.lng).replace(/^the /, '')), `${Math.round(iss.altKm)} km up · ride along`) : offRow('data-enable="stations"', 'sat', 'International Space Station (ISS)', 'turn on space stations'));
  const next = (state.data.launches ?? []).filter((l) => l.net > now - 3600_000).sort((a, b) => a.net - b.net)[0];
  f.push(next ? factRow(`data-fly="${next.lat},${next.lng},1.4"`, 'rocket', 'ochre', 'Next launch', countdown(next.net - now), esc(next.name.split('|').pop().trim())) : offRow('data-enable="launches"', 'rocket', 'Next launch', 'turn on launches'));
  const m = astro.moonState(clock.date()); f.push(factRow('data-start="moon"', 'moon', 'ink', 'The Moon', `${Math.round(m.illum * 100)} % lit`, esc(m.name)));
  const el = astro.solarElevation(state.pov.lat, state.pov.lng, clock.date());
  f.push(factRow('data-tool="sky"', 'sun', 'ochre', 'Sun at the view centre', `${Math.round(el)}°`, el > 0 ? 'daytime · see the sky' : el > -6 ? 'twilight · see the sky' : 'night · see the sky'));
  return `<h3 class="counted-h">The world right now, counted</h3><div class="counted">${t.join('')}</div><div class="facts">${f.join('')}</div>`;
};
shell = installShell({ $, esc, TOURS, closeNotes, closeDetails: () => { state.leftAuto = false; closeNotes(); }, openLive: () => live.openFeed('all'), openSaved: () => extras.viewsPanel(), openAbout: () => aboutPanel(), sky: () => sky.open(state.pov.lat, state.pov.lng), palette: () => extras.open() });
installIntel({ ...api, shell });
gev = installGev({ ...api, shell });
tracker = installTracker({ ...api, shell, currentRef: () => state.selected ?? (flightState.selected ? { layer: 'aircraft', d: state.data.aircraft?.ac?.find((a) => a.id === flightState.selected) } : null) });
analyst = installAnalyst({ ...api, shell });
installNewsDesk({ ...api, shell });
$('#flights-chip').addEventListener('click', () => extras.flightsBoard());
// Live countdowns in any open card
setInterval(() => document.querySelectorAll('.countdown[data-net]').forEach((el) => { el.textContent = countdown(Number(el.dataset.net) - Date.now()); }), 1000);
perf = installPerformance({ globe, $, toast: (m) => toast(m), onChange: () => { dayNightMaterial.uniforms.fx.value = Math.min(1, perf?.q?.fx ?? 1); earthfx?.setQuality(perf?.q?.fx ?? 1); compose.forceMarkers = true; scheduleCompose(); } });
dayNightMaterial.uniforms.fx.value = Math.min(1, perf.q.fx ?? 1);
earthfx.setQuality(perf.q.fx ?? 1);
// v2.45 the sea's waves drift with time (still with reduced motion)
(function seaClock(t) { if (!reduceMotion) dayNightMaterial.uniforms.uTime.value = t / 1000; requestAnimationFrame(seaClock); })(0);
// Planes glide between data refreshes (twice a second; once a second on the Fast setting).
let glideAt = 0;
setInterval(() => {
  if (!state.on.has('aircraft') || document.hidden || !state.data.aircraft) return;
  const now = performance.now(); if (perf.q.label === 'Fast' && now - glideAt < 950) return; glideAt = now;
  const sel = glidePlanes(globe, state.pov.altitude);
  if (sel && flightState.follow) followTo(sel.lat, sel.lng);
}, 500);
// Keep side panels clear of the bottom bar, whose height changes when it wraps on narrower windows.
gov = installIdleGovernor(globe, {
  busy: () => controls.autoRotate || !!state.tour || flightState.follow || !!state.ride || cosmos.flying(),
  animating: () => !!closeup?.active() || !!city?.busy() || compose.animating || !!cosmos.focus() || state.on.has('wind') || state.on.has('skyfx') || state.on.has('aircraft') || !clock.isLive(),
});
hud = installHud(api);
// v2.52 Future view (holo.js): the heads-up layer, and its card of what is moving in the world right now
const FX_ROWS = [
  ['aircraft', 'flights in the air', 'ADS-B', (d) => d?.ac?.length, 'flight in the air'],
  ['ships', 'ships at sea', 'AIS', (d) => d?.length, 'ship at sea'],
  ['quakes', 'earthquakes in 24 h', 'USGS', (d) => d?.filter?.((q) => Date.now() - (q.properties?.time ?? 0) < 86_400_000).length, 'earthquake in 24 h'],
  ['events', 'natural events', 'NASA EONET', (d) => d?.length, 'natural event'],
  ['satellites', 'satellites tracked', 'CelesTrak', (d) => d?.length ?? d?.sats?.length, 'satellite tracked'],
  ['cameras', 'live cameras', 'public feeds', (d) => d?.length, 'live camera'],
  ['news', 'news stories placed', 'news feeds', (d) => d?.length, 'news story placed'],
];
// v2.53 the city view (citymode.js): lean in as you zoom, the tilt-shift lens, photoreal 3D tiles, live camera screens
var city = installCity({ globe, R, state, $, api, reduceMotion, wake: (ms) => gov?.wake(ms), loadTilt, quality: () => ({ Fast: 0, Balanced: 1, High: 2 }[perf.q.label] ?? 1), closeup: () => closeup });
var nasaMedia = installNasaMedia({ openNotes: (t, h, k) => openNotes(t, h, k), reduceMotion }); // v2.64
var holo = installHolo({ globe, R, state, $, sunDir: dayNightMaterial.uniforms.sunDir, reduceMotion, wake: (ms) => gov?.wake(ms), toggleLayer,
  counts: () => FX_ROWS.map(([id, many, src, f, one]) => { const d = state.data[id]; const n = d ? f(d) : null; const label = n === 1 ? one : many; return { id, label, src, n: typeof n === 'number' ? n : null, on: state.on.has(id), what: layerById[id]?.label ?? many }; }) });
if (state.look === 'hud') hud.show(true);
// v2.61 the globe's own overlays go when you leave the globe (space, docking, a hilltop, a fire's ground view) and come back with it
// v2.78 Clean view (H): only the Earth (or space) and its stars, edge to edge, every panel and bar put away, for
// looking, presenting and pictures. H or Esc brings the panels back. The globe keeps working (drag, zoom, click).
function cleanView(on = !document.body.classList.contains('clean-view')) {
  document.body.classList.toggle('clean-view', !!on);
  if (on) toast('Clean view: press H or Esc to bring the panels back.', 2600);
  gov?.wake(800); return !!on;
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'h' || e.key === 'H') { e.preventDefault(); cleanView(); }
  else if (e.key === 'Escape' && document.body.classList.contains('clean-view')) cleanView(false);
});
// v2.78 Earth and space are two views. Zoomed far out (the Earth a small ball among the stars), the Earth's own pins,
// labels and pop-ups fade and stop answering the pointer, so they never sit on top of the starfield; further out
// still, the wheel hands over to the solar system (nav.js onLeave). Far = higher than 4.5 Earth radii (about 29,000 km).
function farEarth(alt) {
  const far = alt > 4.5 && !state.space && !document.body.classList.contains('in-space');
  if (far === state.farEarth) return; state.farEarth = far;
  document.body.toggleAttribute('data-far-earth', far);
  globe.enablePointerInteraction(!far);
  if (far) { const t = document.querySelector('.hovertip'); if (t) t.hidden = true; }
  if (markers) markers.object.visible = !far; // the Earth's symbols, names and columns go with them
  // …and so do the drawn layers round it (cables, routes, borders, aircraft): from that far the Earth looks as it
  // does from space. globe.gl keeps every layer in its own group after the planet's own (children[0]).
  const tg = globe.scene().children.find((o) => o.type === 'Group' && o.children.length >= 10 && o.children[0]?.children?.some((c) => c.isMesh));
  holo?.sync(); // the Future view's grid and rings too
  for (const g of tg?.children.slice(1) ?? []) { if (far) { g.userData.farWas = g.visible; g.visible = false; } else if ('farWas' in g.userData) { g.visible = g.userData.farWas; delete g.userData.farWas; } }
}
var scenes = installScenes({
  onChange: (next, was) => {
    state.farEarth = undefined; if (next === 'globe') setTimeout(() => farEarth(globe.pointOfView().altitude), 50); else document.body.removeAttribute('data-far-earth');
    // v2.78 the Earth's own panel (its layers) steps aside out in space, and comes back with the Earth
    if (next === 'space' && was === 'globe' && document.body.classList.contains('left-open') && shell?.current?.() === 'layers') { state.layersAway = true; shell.close(); }
    if (next === 'globe' && state.layersAway) { state.layersAway = false; shell?.open?.('layers'); }
  },
  inSpace: () => !!state.space,
  tools: [
    { id: 'detect', on: () => document.body.classList.contains('detect-on'), off: () => gev?.detect(false), back: () => gev?.detect(true) },
    { id: 'track', on: () => !!tracker?.tracking(), off: () => tracker?.untrack() },
    { id: 'ride', on: () => !!state.ride, off: () => extras?.ride(false) },
    { id: 'tip', on: () => !tipEl.hidden, off: () => { tipEl.hidden = true; } },
  ],
});
if (state.pendingTilt) loadTilt().then((t) => t.set(state.pendingTilt));
if (state.pendingSpace) setTimeout(() => cosmos.explore(state.pendingSpace, { instant: true }), 1800); // opened from a link into space
addEventListener('keydown', (e) => { if (e.key === 'Escape' && cosmos.focus() && !e.target.closest?.('input, textarea')) cosmos.leave(); });
// v2.57 A view link pasted into the address bar of an Atlas that is already open (or Back and Forward between such
// links) now goes there. The app writes its own view with replaceState, which never fires hashchange, so every
// hashchange is a link from someone else: its layers are added (none taken away), its item opened, its view flown to.
let lastLink = null; // Back and Forward fire popstate and, when the address part after # differs, hashchange too: act once
const followLink = () => { const h = decodeURIComponent(location.hash.slice(1)); if (h === lastLink || performance.now() < cardHist.quietUntil) return; lastLink = h; onHashLink(h); setTimeout(() => { lastLink = null; }, 400); };
addEventListener('hashchange', followLink); addEventListener('popstate', (e) => { if (!cardPop(e)) followLink(); });
function onHashLink(h) {
  const link = location.hash; state.linking = true; // the address keeps the link itself while it is followed
  try { followHashLink(h); } finally { state.linking = false; if (location.hash !== link) history.replaceState(history.state, '', link); }
}
function followHashLink(h) {
  const m = h.match(/@(-?[\d.]+),(-?[\d.]+),([\d.]+)/);
  const to = m && Number.isFinite(+m[1]) && Number.isFinite(+m[2]) ? { lat: Math.max(-90, Math.min(90, +m[1])), lng: ((+m[2] + 540) % 360) - 180, altitude: Math.max(0.0005, Math.min(12, +m[3] || 2.4)) } : null;
  if (to) state.pov = { ...to }; // so anything that rewrites the address meanwhile (a layer turning on) keeps the link's view
  const l = h.match(/[&]l=([\w,]*)/);
  if (l) for (const id of l[1].split(',')) if (layerById[id] && !state.excluded?.has(id) && !state.on.has(id)) toggleLayer(id, true, { quiet: true });
  const sel = h.match(/[&]sel=([\w-]+)~([^&]+)/);
  if (sel && layerById[sel[1]]) { state.pendingSel = { layer: sel[1], id: sel[2] }; if (!state.on.has(sel[1])) toggleLayer(sel[1], true, { quiet: true }); else trySharedSel(sel[1]); }
  const sp = h.match(/[&]sp=([a-z]+)/);
  if (sp) cosmos.explore(sp[1]);
  else if (to) { if (cosmos.focus()) cosmos.leave(); fly(to.lat, to.lng, to.altitude, false); }
  const tl = h.match(/[&]t=(\d+)/); if (tl) setTilt(Math.min(75, +tl[1]));
}
const toolLink = new URLSearchParams(location.search).get('tool'); // v2.91 app/?tool=nuke opens that tool, nothing in front of it
if (NEW_VERSION) { if (!state.pendingSel && !state.pendingSpace && !toolLink) setTimeout(whatsNew, 600); try { localStorage.setItem('global-intelligence-atlas-version', VERSION); } catch { /* private mode */ } }
else if (!location.hash.includes('@') && !isMobile && !toolLink) welcome();
/** v2.36 A layer's name with its source in brackets set apart and muted: "Fire hotspots" over "NASA FIRMS". */
function layerName(label) {
  const m = /^(.*?) \(([^()]+)\)$/.exec(label);
  return m ? `<span class="ln">${esc(m[1])}<small class="src">${esc(m[2])}</small></span>` : `<span class="ln">${esc(label)}</span>`;
}
function whatsNew() {
  const g = (n, c) => glyphSvg(n, c, 26);
  openNotes(`What’s new in v${VERSION}`, `<h3>Smoke and dust forecast for the next four days</h3>
    <div class="newlist">
      <span>${g('dust', '#c9a46b')}<b>Smoke and dust forecast:</b> turn on <b>Smoke and dust forecast</b> in Layers and press Play under it to watch wildfire smoke, haze and desert dust move over the next four days. Pins mark the worst places; click one for its four days and what it means for being outside.</span>
    </div>
    <h4>From v2.95: Conflicts and AI data centres from open data</h4>
    <div class="newlist">
      <span>${g('swords', '#f07a63')}<b>Conflict zones:</b> drawn around the deadly events the Uppsala Conflict Data Program recorded in the last 12 months, with deaths, dates and parties.</span>
      <span>${g('eye', '#f07a63')}<b>Watch regions:</b> the 30 provinces with the most deaths in the last 90 days, rising or falling.</span>
      <span>${g('chip', '#b7a3ff')}<b>AI data centres:</b> Epoch AI’s list with chips, power and cost, placed from each address with OpenStreetMap.</span>
    </div>
    <p class="row"><button class="btn" data-new-layer="conflicts">Conflict zones</button><button class="btn" data-new-layer="hotspots">Watch regions</button><button class="btn" data-new-layer="datacenters">AI data centres</button></p>
    <h4>From v2.94: The desktop app updates itself</h4>
    <div class="newlist">
      <span>${g('chip', '#7ed6c4')}<b>Signed updates:</b> the desktop app checks once a day for a newer version and installs it when you click <b>Install and restart</b> (About → Check for updates). It installs only releases signed with the atlas’s own key.</span>
    </div>
    ${isDesktop ? '<p class="row"><button class="btn" data-update="check">Check for updates</button></p>' : ''}
    <h4>From v2.93: Steadier under the hood</h4>
    <div class="newlist">
      <span>${g('chip', '#9fb7ff')}<b>Type checks:</b> the code behind airport delays, space weather, car parks, the simulators and Where was this? is now checked by TypeScript on every change.</span>
    </div>
    <h4>From v2.92: Every source checked, live</h4>
    <div class="newlist">
      <span>${g('server', '#7ed6c4')}<b>Check every source now:</b> Tools → Data health asks each service the atlas reads for a small live answer and reads it with the same code that draws the layer, so a service that changed its format shows as failing, not just one that is down.</span>
      <span>${g('clock', '#9fb7ff')}<b>Fresher live data:</b> the live-data job now starts its next run itself instead of waiting hours for GitHub’s timer, and air quality is read again.</span>
    </div>
    <p class="row"><button class="btn" data-health="checkall">Check every source now</button></p>
    <h4>From v2.91: Simulators and tools, one step away</h4>
    <div class="newlist">
      <span>${g('nuclear', '#ff7a3d')}<b>Simulate on the side bar:</b> the nuclear blast, the asteroid impact and the outbreak have their own section (or press <kbd>K</kbd>). <button class="btn ghost" data-section-open="simulate">Open Simulate</button></span>
      <span>${g('eye', '#9fe6ff')}<b>Find a tool:</b> Tools starts with a search box and the tools you used last; <kbd>Ctrl</kbd>+<kbd>K</kbd> now finds every tool, by other names too (“nuke”, “meteor”, “pandemic”).</span>
      <span>${g('pin', '#e3b55b')}<b>Aim without a tap:</b> “Use the middle of the view” sets ground zero; a link like <code>app/?tool=nuke</code> opens a tool straight away.</span>
    </div>
    <h4>From v2.90: River levels and flood gauges across the United States</h4>
    <div class="newlist">
      <span>${g('water', '#4aa3ff')}<b>River levels and floods:</b> turn on <b>River levels and floods</b> in Layers to see about 12,000 river gauges coloured by flood category, with rivers forecast to flood shown before they do. Click one for the level, the forecast, how far it is from flood stage and the record floods.</span>
    </div>
    <h4>From v2.89: US airport delays from the Federal Aviation Administration</h4>
    <div class="newlist">
      <span>${g('plane', '#ef7a52')}<b>US airport delays:</b> turn on <b>US airport delays</b> in Layers to see where the FAA is holding or slowing traffic: ground stops, ground delay programs, delays, closures and deicing. Click an airport for how long, why and until when.</span>
    </div>
    <h4>From v2.88: Space weather now, from the Sun to the Earth</h4>
    <div class="newlist">
      <span>${g('sun', '#f2d46b')}<b>Space weather now:</b> turn on <b>Space weather now</b> in Layers for NOAA’s radio blackout, radiation storm and geomagnetic storm levels in plain words, the solar wind, solar flares and the outlook for the next three days. During a blackout the sunlit side of the Earth is shaded.</span>
    </div>
    <h4>From v2.87: Car parks: how busy shops and town centres are</h4>
    <div class="newlist">
      <span>${g('parking', '#f6a23d')}<b>Car parks:</b> turn on <b>Car parks: how full</b> (Layers, Economy) to see about 800 car parks that count their own cars, from empty (green) to full (red): Germany, Switzerland, Strasbourg, Ghent and Hong Kong. Click one for its free places, how full it usually is at this hour of this weekday, and this week against last.</span>
      <span>${g('bag', '#ff7a59')}<b>Shops against usual:</b> the panel ranks towns by how busy their shopping car parks are against their own usual level, and the Outlook (<kbd>E</kbd>) lists the big swings under Business. Measured, estimated and unknown are always kept apart.</span>
    </div>
    <p class="row"><button class="btn" data-new-layer="parking">Show car parks</button></p>
    <h4>From v2.86: Elevation profile on measured lines</h4>
    <div class="newlist">
      <span>${g('peak', '#c9b48a')}<b>Elevation profile:</b> press <b>M</b> and click two points: the Measure card now draws the ground under the line, and the sea floor where it crosses water, with the highest and lowest points, climb and descent. Move along the chart to read any point and see it on the globe.</span>
    </div>
    <h4>From v2.85: The Outlook: what may happen next</h4>
    <div class="newlist">
      <span>${g('eye', '#cfe6ff')}<b>Outlook:</b> press <kbd>E</kbd> (or Tools, Outlook) for what may happen next in the world, each with its chance, its date and who says so: prediction markets, the Metaculus forecasters, the VIEWS conflict model, the International Monetary Fund (IMF), NOAA space weather, the National Hurricane Center (NHC), launch weather and the elections ahead.</span>
      <span>${g('pin', '#ffd37a')}<b>On the globe:</b> each forecast is a pin in the colour of its kind, bigger when likelier; click one, or a row, for how the number is made and a link to the source.</span>
      <span>${g('quake', '#ff9a6b')}<b>Aftershock odds:</b> after a big earthquake, the chance of a strong aftershock in the next week, from the Reasenberg and Jones model (the only odds the Atlas works out itself, and it says so).</span>
    </div>
    <p class="row"><button class="btn" data-tool="outlook">Open the Outlook</button></p>
    <h4>From v2.84: Company jets</h4>
    <div class="newlist">
      <span>${g('plane', '#e3b55b')}<b>Company jets:</b> Tools, <b>Company jets</b> lists the jets the public aircraft register ties to 63 large listed companies (never trusts or people), where they are now and where they landed in the last 45 days. A company jet's flight card names the company.</span>
      <span>${g('eye', '#cfe6ff')}<b>Possible deal hints, marked speculation:</b> a jet visiting another company's home town, weighed by how unusual the trip is, with every trip listed as evidence. Faint, weak or worth a look, never more.</span>
    </div>
    <p class="row"><button class="btn" data-tool="corpjets">Company jets</button></p>
    <h4>From v2.82: Ocean currents and sea temperature</h4>
    <div class="newlist">
      <span>${g('water', '#5fc9d8')}<b>Ocean currents:</b> turn on <b>Ocean currents and sea temperature</b> in Layers to see today’s surface current moving across every ocean, coloured by how warm the water is: the Gulf Stream, the Kuroshio, the Agulhas and the great gyres.</span>
    </div>
    <h4>From v2.81: The Atlas with no internet and on paper</h4>
    <div class="newlist">
      <span>${g('pen', '#d9c7a0')}<b>The Atlas book:</b> the whole atlas as a printed atlas to print or save as a PDF: world and continent maps, every country, cities and airports, the night sky, the Moon, the planets and finding your way with no instruments.</span>
      <span>${g('server', '#e3b55b')}<b>Full offline mode:</b> the Offline kit saves today's world, NASA's satellite map of the whole world and the area you are looking at, and the whole site, and shows what is ready for no internet.</span>
    </div>
    <p class="row"><a class="btn" href="book.html" target="_blank" rel="noopener">Open the Atlas book</a><button class="btn ghost" data-offline="open">Offline kit</button></p>
    <h4>From v2.80: Before and after, from NASA’s satellites</h4>
    <div class="newlist">
      <span>${g('sat', '#9fe6ff')}<b>Before and after:</b> press <kbd>J</kbd> (or Tools, Before and after) for NASA’s real satellite picture of the middle of the view on two days, with a line you drag between them: what a fire, flood, storm or eruption changed.</span>
      <span>${g('flame', '#ff9a6b')}<b>Four pictures:</b> true colour from two satellites, a false-colour picture where burnt land and flood water stand out, and night lights for power cuts.</span>
      <span>${g('sat', '#c9d8f2')}<b>Fixed:</b> the Satellite base map and the clouds, fires, night lights and snow overlays had gone blank when two older NASA satellites retired in November and December; they now come from NOAA-20.</span>
      <span>${g('pin', '#ffd37a')}<b>From a card:</b> fires, storms, quakes, dams and alerts have a <b>Before and after</b> button for that spot; <b>Open in NASA Worldview</b> goes further.</span>
    </div>
    <p class="row"><button class="btn" data-tool="beforeafter">Before and after</button></p>
    <h4>From v2.79: 3D cities closer to the real thing</h4>
    <div class="newlist">
      <span>${g('city', '#f2c46d')}<b>City model:</b> in the city view, <b>City model</b> lifts the block round you out as a 3D model on a table: the real ground and hills, the aerial photo and every building, lit by the Sun there now. Turn it, slide through the day into night, make the hills steeper, save a picture.</span>
      <span>${g('pin', '#ffd37a')}<b>Click a building:</b> its name, kind, height, age, architect and links, in the City model.</span>
      <span>${g('city', '#c9d8f2')}<b>Buildings as they are mapped:</b> cathedrals part by part with their towers, spires, domes and onion domes; courtyards open; churches and castles in stone; glass towers that mirror the sky.</span>
    </div>
    <h4>From v2.78: The Earth in real space, and a calmer, more realistic globe</h4>
    <div class="newlist">
      <span>${g('moon', '#c9d8f2')}<b>Always in space:</b> the Earth hangs among the real stars on the day theme too; the day theme lightens the panels round it, not the sky.</span>
      <span>${g('sat', '#9fe6ff')}<b>Earth and space, two views:</b> zoom far out and the Earth’s symbols, lines and pop-ups step away, so it looks as it does from space; scroll out further and the whole solar system takes over, with the Earth’s layers panel put away until you come back.</span>
      <span>${g('pin', '#ffd37a')}<b>A cleaner map:</b> symbols in neat round badges, finer name cards, fewer symbols from orbit, finer aircraft, quieter cables.</span>
      <span>${g('eye', '#7ed6c4')}<b>Clean view:</b> press <kbd>H</kbd> for just the globe and the stars, edge to edge; <kbd>H</kbd> or <kbd>Esc</kbd> brings the panels back.</span>
    </div>
    <h4>From v2.77: Numbers in your language too, and sturdier checks</h4>
    <div class="newlist">
      <span>${g('pin', '#9fe6ff')}<b>Numbers in sentences:</b> with the atlas in <span lang="es">Español</span>, <span lang="fr">Français</span>, <span lang="de">Deutsch</span> or <span lang="pt">Português</span>, “13 layers”, “3 h ago”, “120 km from the view” and the ticker’s times are translated too, the numbers kept as they were.</span>
      <span>${g('badge', '#ffd37a')}<b>Sturdier checks:</b> every push is now checked for mistakes such as a name that is not defined or a key written twice; the six it found are fixed, and the helicopter test that failed on GitHub now waits for the next frame.</span>
    </div>
    <p class="row"><button class="btn" data-tool="studio">Style studio</button></p>
    <h4>From v2.76: The cards in Spanish, French, German and Portuguese too</h4>
    <div class="newlist">
      <span>${g('pin', '#9fe6ff')}<b>The cards speak your language:</b> with the atlas in <span lang="es">Español</span>, <span lang="fr">Français</span>, <span lang="de">Deutsch</span> or <span lang="pt">Português</span>, the cards’ labels, buttons, notes and each layer’s own description are translated too: about 6,000 phrases each.</span>
      <span>${g('news', '#ffd37a')}<b>Headlines, one click away:</b> headlines stay as their publishers wrote them, each with a Translate link that opens it in Google Translate in a new tab.</span>
      <span>${g('badge', '#c7a6ff')}<b>Names stay names:</b> places, ships, flights and quoted text are left as they are, and the Analyst still reads questions in English.</span>
    </div>
    <p class="row"><button class="btn" data-tool="studio">Style studio</button></p>
    <h4>From v2.75: The atlas in Spanish, French, German and Portuguese</h4>
    <div class="newlist">
      <span>${g('pin', '#9fe6ff')}<b>Four more languages:</b> <span lang="es">Español</span>, <span lang="fr">Français</span>, <span lang="de">Deutsch</span> and <span lang="pt">Português</span> for the frame of the atlas: the menus, layers, tools, shortcuts and Style studio.</span>
      <span>${g('badge', '#ffd37a')}<b>By itself or by choice:</b> a browser set to one of them gets it; or choose in Style studio → Language. Cards and live data stay in English for now.</span>
      <span>${g('moon', '#c7a6ff')}<b>Landing-site pop-ups:</b> in the space view, point at a landing-site pin for the mission, who landed it and when.</span>
    </div>
    <p class="row"><button class="btn" data-tool="studio">Style studio</button><button class="btn ghost" data-space="system">Solar system</button></p>
    <h4>From v2.74: Real helicopters with turning rotors, warships and cruise ships, and a hundred more aeroplanes in 3D</h4>
    <div class="newlist">
      <span>${g('plane', '#ffd37a')}<b>33 helicopters with turning rotors:</b> from the Robinson R22 to the Chinook, the Apache and the V-22 Osprey, each a detailed model at its real size. The rotors turn slowly enough to follow on the ground and blur in the air, and the card gives each one’s real speed.</span>
      <span>${g('plane', '#93b6ff')}<b>105 more aeroplanes:</b> light aircraft, turboprops, older airliners, military transports, bombers, trainers and fighters, from the Cessna 172 and the DC-3 to the C-130, the B-52 and the F-16. In flight their wheels go up and tail-draggers fly level.</span>
      <span>${g('ship', '#7fd4ff')}<b>Warships, cruise ships and service boats:</b> an aircraft carrier, a cruiser, a frigate and an amphibious ship from real models, a cruise ship and a large trawler, and 19 new kinds drawn for navy, coast guard, pilot, rescue and work boats. The card always says what the model shows and how near it is to the real ship.</span>
    </div>
    <p class="row"><button class="btn" data-try-plane>Show me a plane</button></p>
    <h4>From v2.73: Homes for sale and sold as price tags, and every kind of ship, navies included</h4>
    <div class="newlist">
      <span>${g('house', '#ff5a5f')}<b>Homes:</b> zoom in to a town and homes appear as price tags, red for sale and violet sold. Click one for its price, rooms, size, history and the spot from above. Sold homes in France, England and Wales need nothing; homes for sale in the US need your own free RentCast key.</span>
      <span>${g('ship', '#c8b6ff')}<b>Every kind of ship:</b> cargo, tankers, ferries, fishing boats, navy ships, coast guard and more, each in its colour, counted in the Live ships panel with one press to show only one kind.</span>
      <span>${g('ship', '#3ecf8e')}<b>Ships keep moving:</b> between reports each ship slides on along its course at its last speed, so the map shows where it should be now.</span>
    </div>
    <p class="row"><button class="btn" data-new-layer="homes">Show homes</button><button class="btn ghost" data-new-layer="ships">Show ships</button></p>
    <h4>From v2.72: Drop in: walk the street, or see the spot in everyone’s photos</h4>
    <div class="newlist">
      <span>${g('pin', '#f0a020')}<b>The figure:</b> drag the little walker from the map controls onto the map and let go (or press P). Blue dots show where street-level pictures exist while you carry it.</span>
      <span>${g('eye', '#93b6ff')}<b>Street view:</b> stand inside 360° panoramas people have shared openly (Panoramax, and Mapillary with your own token), look around, and follow the arrows on the ground from picture to picture.</span>
      <span>${g('camera', '#ffd37a')}<b>Photo view:</b> the openly licensed photos taken around the spot (Wikimedia Commons), each standing where it was taken and facing the way the camera faced. Step into one and turn to the next.</span>
    </div>
    <p class="row"><button class="btn" data-dropin-here="1">Drop in where I am looking</button></p>
    <h4>From v2.71: modern private jets, ships in detail, a Command look with a radar, and a list of everything in view</h4>
    <div class="newlist">
      <span>${g('plane', '#93b6ff')}<b>Modern business jets:</b> six real 3D models (Gulfstream G550, Challenger 650, Citation X, Falcon 50, PC-24, Phenom 100) now cover about 50 private-jet types, each at its own length. Click a private jet, then Close up.</span>
      <span>${g('ship', '#7fd4ff')}<b>Ships in detail:</b> rails, cranes, lifeboats, pipe runs, hatch covers, fenders and flybridges: every kind of ship carries what its kind carries.</span>
      <span>${g('radio', '#ffc266')}<b>Command look and radar:</b> Style studio → Command gives the screen the feel of a strategy game’s command console. The radar (B) is a small map of the whole world; click it to fly there.</span>
      <span>${g('moon', '#c7a6ff')}<b>A tidier solar system:</b> no stray lines near a planet, no piled-up names, and a pop-up on every name: what it is, how far now, and what a click does.</span>
      <span>${g('eye', '#9fe6ff')}<b>In view, as a list:</b> press I for everything the view shows as text, nearest the middle first, with how far and which way. Tab through it; Enter opens a card. Made for the keyboard and screen readers.</span>
      <span>${g('badge', '#ffd37a')}<b>High contrast:</b> white or black panels and full-strength words. On by itself when your system asks for more contrast, or choose it in Style studio.</span>
    </div>
    <p class="row"><button class="btn" data-tool="maplist">In view, as a list</button><button class="btn ghost" data-tool="studio">Style studio</button><button class="btn ghost" data-tool="radar">Radar</button><button class="btn ghost" data-space="system">Solar system</button></p>
    <h4>From v2.70: Flight watch for several flights at once, and live video from the ISS</h4>
    <div class="newlist">
      <span>${g('plane', '#93b6ff')}<b>Flight watch:</b> press Watch on up to eight plane cards and follow them side by side: height, speed, heading and the last hour’s climb and descent, with a note when one squawks an emergency, lands, takes off or drops out of the feed.</span>
      <span>${g('sat', '#ffd37a')}<b>Live from the ISS:</b> three live cameras outside the space station, next to where it is over right now. Nothing loads from YouTube until you press Play.</span>
    </div>
    <p class="row"><button class="btn" data-isslive="0">Live from the ISS</button></p>
    <h4>From v2.69: faster start-up, Sites at risk for your own places, and a Style studio</h4>
    <div class="newlist">
      <span>${g('bolt', '#ffd37a')}<b>Starts faster:</b> the first seconds now fetch 7.8 MB instead of 13.9 MB. The cameras start as dots and load their names and pictures when you zoom in.</span>
      <span>${g('pin', '#ffcf7a')}<b>Sites at risk:</b> paste or open your own list of places and see which are near the week’s earthquakes, fires, disaster alerts, storms, volcanoes or conflict zones, each with its reasons.</span>
      <span>${g('eye', '#c4adff')}<b>Style studio:</b> your accent colour, the size of the words, the corners and the globe’s picture, or a preset such as Night ops or Large print.</span>
    </div>
    <p class="row"><button class="btn" data-tool="sites">Sites at risk</button><button class="btn ghost" data-tool="studio">Style studio</button></p>
    <h4>From v2.68: Where was this? gives a radius you can defend, with the evidence for and against it</h4>
    <div class="newlist">
      <span>${g('pin', '#5fe3ff')}<b>A radius, not just a country:</b> the smallest circle holding 80 % of the clues’ weight, drawn on the globe, with each clue marked ✓ or ✗.</span>
    </div>
    <p class="row"><button class="btn ghost" data-try-where="1">Where was this?</button></p>
    <h4>From v2.67: NASA’s data in three tools: asteroids passing the Earth, planets round other stars, a week of fires</h4>
    <div class="newlist">
      <span>${g('rocket', '#ffb35a')}<b>Asteroid tracker:</b> in the space view’s solar system card, every asteroid NASA JPL says will pass within 0.05 AU of the Earth in the next 60 days, drawn on their orbits.</span>
      <span>${g('sun', '#ffd27a')}<b>Exoplanet hunter:</b> every planet found round another star on a map of the sky, each system with its habitable zone, and a hunt for a planet in its star’s light.</span>
      <span>${g('flame', '#ff6a3c')}<b>NASA fire map:</b> any of the last 7 days with NASA’s satellite picture, its fire detections and the named wildfires.</span>
    </div>
    <p class="row"><button class="btn ghost" data-space="system">Asteroid tracker</button><button class="btn ghost" data-tool="exoplanets">Exoplanet hunter</button><button class="btn ghost" data-tool="firemap">NASA fire map</button></p>
    <h4>From v2.66: motion: cards, lists and the front page that move like anime.js</h4>
    <div class="newlist">
      <span>${g('eye', '#9fd0ff')}<b>Cards that assemble themselves:</b> open anything and its picture settles, the title rises, the figures arrive as a staggered grid on a spring and the buttons follow, in under a second. A card updating itself stays still.</span>
      <span>${g('pin', '#ffcf7a')}<b>The front page moves:</b> a field of dots behind the headline ripples out from wherever you click, the orbit lines draw themselves round the globe, and the numbers count up.</span>
      <span>${g('clock', '#7ee0b0')}<b>Calm when you want it:</b> Settings → Calm motion keeps everything still, and so does your system’s reduce-motion setting.</span>
    </div>
    <h4>From v2.65: transit routes, the whole network, and a click that zooms to the thing</h4>
    <div class="newlist">
      <span>${g('bus', '#ffcf6b')}<b>Where a bus is going:</b> click a bus, tram or train in Boston or Toronto (Live transit) and its whole line is drawn in its own colour with every stop and the next ones ahead. <b>Whole network</b> draws every line in the city; click a line for its page.</span>
      <span>${g('pin', '#9fd0ff')}<b>Click a thing, see that thing:</b> the camera comes to what you click, framed to its size: close for a landmark, a whole cable or conflict area, a city by its people. Off in Settings → Zoom to what I click.</span>
      <span>${g('plane', '#7ee0b0')}<b>Landing gear to scale:</b> the Boeing 737s and the A330 no longer stand on stilts.</span>
    </div>
    <h4>From v2.64: helicopters in detail, a plain map, and NASA’s machines</h4>
    <div class="newlist">
      <span>${g('plane', '#7ee0b0')}<b>Helicopters like the planes:</b> open a helicopter and its card shows a detailed 3D model of the real type: R44, Bell 206, H125, H145, AW139, Black Hawk or Huey (a close relative for the rest, named).</span>
      <span>${g('eye', '#9fd0ff')}<b>A plain, sharp map:</b> zooming into a city keeps the normal straight-down view; leaning over and the tilt-shift blur are only on if you tick them (Map → 3D cities), and the crosshair only if you turn it on (X).</span>
      <span>${g('rocket', '#ffb347')}<b>NASA’s machines:</b> rovers, landers, probes, telescopes and satellites with NASA’s own renderings and 3D models to turn, the rocket and hardware that got them there, and real NASA photos, including the ones they took. <button class="btn ghost" data-hw="perseverance">Show me Perseverance</button></span>
      <span>${g('clock', '#ffcf7a')}<b>Loading screen:</b> a small turning Earth while the real one is drawn; the Earth’s pictures now download with the page.</span>
    </div>
    <h4>From v2.63: a city closer to real life</h4>
    <div class="newlist">
      <span>${g('city', '#ffcf7a')}<b>Buildings shade each other:</b> in a street close-up the Sun’s shadows fall on the neighbours’ walls and roofs too, with soft edges, and move with the Sun clock.</span>
      <span>${g('camera', '#9fd0ff')}<b>One click to the real city:</b> Real-life 3D… in the city view opens the steps for your own free key, which turns the drawn city into Google’s photographed one.</span>
    </div>
    <h4>From v2.62: shadows where the real Sun puts them, and a Sun clock</h4>
    <div class="newlist">
      <span>${g('city', '#ffcf7a')}<b>Real shadows in the city:</b> zoom into a street and every building and tree throws its shadow where the Sun really is there now: short at a summer noon, long on a winter afternoon, none at night. A low Sun turns the light golden.</span>
      <span>${g('sun', '#ffb347')}<b>The Sun clock:</b> in a street close-up, drag the bar at the foot of the view to move the Sun through the day, or pick 21 June, 20 March or 21 December, and watch the shadows swing round; the whole globe follows. Now brings it back.</span>
    </div>
    <h4>From v2.61: each view keeps its own overlays, a locator that knows when it cannot help</h4>
    <div class="newlist">
      <span>${g('eye', '#9fd0ff')}<b>Nothing from the globe over space:</b> fly out to a planet (or dock, or stand on a hilltop) and the Detect boxes, the heads-up display and the other globe tools go; Detect comes back when you return to the globe.</span>
      <span>${g('pin', '#ff8a65')}<b>Where was this? knows when it cannot help:</b> a plain picture, a screenshot, a page of text, a close-up face, silence, a beep or a clip too short is turned away with the reason (Use it anyway if you disagree). A recording’s echoes say whether it was indoors, in a big hall or outdoors, and a kookaburra or howler monkeys point to their part of the world. <button class="btn ghost" data-try-where="1">Try it</button></span>
      <span>${g('ship', '#7ee0b0')}<b>Ships under a real sky:</b> the ship close-up has the sky behind it and the sea runs out to a hazy horizon.</span>
    </div>
    <h4>From v2.60: Where was this? from anywhere, ships under way, real building colours</h4>
    <div class="newlist">
      <span>${g('pin', '#ff8a65')}<b>Where was this?, from anywhere:</b> drop a photo or a sound recording on the globe (or on the home page), paste one, or press <kbd>W</kbd>. The photo AI now also looks for the side of the road, the writing on signs and snow, palms or desert, and the pins show each country’s share. <button class="btn ghost" data-try-where="1">Try it</button></span>
      <span>${g('ship', '#7ee0b0')}<b>Ships under way:</b> open a ship that is moving and choose Under way: open sea running past at its speed, a gentle roll and pitch, and its wake fanning out behind in the 19.5° wedge every ship makes.</span>
      <span>${g('city', '#e3b55b')}<b>Real building colours:</b> in drawn city close-ups, buildings take the wall and roof colours mapped in OpenStreetMap (or a colour from their mapped material: brick, stone, glass, tiles, slate, copper).</span>
    </div>
    <h4>From v2.59: Planes in flight, a trail back out, balconies</h4>
    <div class="newlist">
      <span>${g('plane', '#7ee0b0')}<b>In flight:</b> open a plane that is in the air and choose In flight: its wheels are up, its nose rises as it climbs, its lights flash as the real ones do (red on the left wingtip, green on the right, white strobes, a red beacon), each engine leaves a contrail at cruise height and cloud lies far below. <button class="btn ghost" data-try-plane="1">Show me a plane</button></span>
      <span>${g('pin', '#9fd0ff')}<b>Where am I:</b> a trail at the foot of the globe names where you are, from the world down to the nearest town (World › Europe › France › Paris). Click a step to fly back out to it, or press <kbd>O</kbd> to step out one level.</span>
      <span>${g('city', '#e3b55b')}<b>Balconies:</b> in drawn city close-ups, blocks of flats have balconies with railings and shadows, and windows lit at night no longer flicker.</span>
    </div>
    <h4>From v2.58: Easier to find your way, ships and streets in more detail</h4>
    <div class="newlist">
      <span>${g('eye', '#9fd0ff')}<b>Every key on one sheet:</b> press <kbd>?</kbd> for all the keyboard shortcuts, grouped by what they do (also under Tools, and in <kbd>Ctrl</kbd>+<kbd>K</kbd>). The browser’s Back button now steps back through the cards you opened, then closes the last one. <button class="btn ghost" data-keys-open="1">Show the keys</button></span>
      <span>${g('ship', '#7ee0b0')}<b>Ships with real hull lines:</b> up close, a ship has a raked bow with a bulb under the water, a round bilge, a stern that sweeps up over its propeller and rudder, a mast with radar, anchors, mooring bitts, a lifeboat, draught marks, and its name painted on the bows and the stern.</span>
      <span>${g('city', '#e3b55b')}<b>Roofs with their real shape:</b> in a drawn city close-up, roofs follow OpenStreetMap’s mapped shape (gabled, hipped, pyramid or single slope), houses with none get a typical pitched roof, big flat roofs carry their air-conditioning plant and lift rooms, and walls have cornices and sills. A fault from v2.47 that hid the drawn buildings is fixed.</span>
    </div>
    <h4>From v2.57: Polish: planes stand on their own wheels, and links go where they point</h4>
    <div class="newlist">
      <span>${g('plane', '#7ee0b0')}<b>The real landing gear:</b> up close, each airliner stands on its own type’s gear at its real spacing: 18 wheels under a 747, 22 under an A380, six-wheel bogies under a 777 and the A350-1000, the A340’s centre leg and the An-225’s 32 wheels. The plane card counts them. ATR 72s are drawn from the ATR 42 model, stretched to their length. <button class="btn ghost" data-try-plane="1">Show me a plane</button></span>
      <span>${g('pin', '#9fd0ff')}<b>Links that work in an open atlas:</b> paste a shared view into the address bar, or go Back and Forward, and the globe flies there with its layers and item.</span>
      <span>${g('alert', '#e3b55b')}<b>Photos that fail quietly:</b> camera walls, news, landmarks and launch pages handle a missing picture without tripping the page’s security policy, and counts read “1 natural event”.</span>
    </div>
    <h4>From v2.56: The outbreak simulator: how a germ would travel the world, and what stops it</h4>
    <div class="newlist">
      <span>${g('microbe', '#e85d75')}<b>Watch it spread:</b> pick a fictional germ (how contagious, how long it hides, how deadly, how it spreads) and the city where it starts, and watch it ride the world’s real scheduled flights and roads, day by day, as a heat map on the globe with the busiest routes for infected travellers lit up. <button class="btn ghost" data-outbreak-open="1">Try the outbreak simulator</button></span>
      <span>${g('person', '#2dd4bf')}<b>Run the response:</b> testing and isolation, travel limits, masks or bed nets, a vaccine, and how soon to act. See the curve bend, a situation report of each turning point, the hotspots, and the lives saved against doing nothing.</span>
      <span>${g('alert', '#e3b55b')}<b>Hypothetical and educational:</b> a textbook SEIR model on 1,500 cities, after the global travel models epidemiologists use (GLEAM and others), with every assumption written down. The germs are made up; it forecasts nothing.</span>
    </div>
    <h4>From v2.55: Flight status: is it on time?</h4>
    <div class="newlist">
      <span>${g('plane', '#7ee0b0')}<b>On time, late or early:</b> open a plane and see when it left and when it gets in, against the timetable, with the terminal, gate and baggage belt, and a timeline from gate to gate. <button class="btn ghost" data-try-plane="1">Show me a flight</button></span>
      <span>${g('clock', '#ffd37a')}<b>Where it goes next:</b> when this aircraft can be ready again, and whether its next flight will leave late because of it.</span>
      <span>${g('pin', '#9fd0ff')}<b>Making a connection?</b> Type your next flight’s time and see whether it is comfortable, tight or at risk. Plus the flight number’s on-time record for the past week.</span>
      <span>${g('alert', '#e3b55b')}<b>Honest about guesses:</b> without a timetable, times are worked out from where the plane is and how fast it is flying, and are marked as estimates. Add a free AeroDataBox key for the timetable and gates.</span>
    </div>
    <h4>From v2.54: Where was this? now has real AI, examples to try, and checks every file</h4>
    <div class="newlist">
      <span>${g('camera', '#ff8a65')}<b>Photo AI, on the website too:</b> StreetCLIP, a model trained on street-level photos, names the likeliest country and then the city, running on your own computer (on the graphics card where it can). In tests it placed Tokyo, Lisbon, Bangkok and Nairobi correctly. <button class="btn ghost" data-try-where="1">Try it</button></span>
      <span>${g('radio', '#7fb6ff')}<b>Sound AI:</b> Whisper works out which language is spoken and writes the words down; CLAP names the sounds around, such as a call to prayer or rainforest, and a few of those point to parts of the world.</span>
      <span>${g('pin', '#ffd37a')}<b>Examples:</b> four photos and three recordings from Wikimedia Commons to try, with the answer hidden until you look and every author and licence credited.</span>
      <span>${g('lock', '#6fe7ff')}<b>Every file is checked and rebuilt:</b> its real type is read from its first bytes, SVG, web pages, scripts and programs are turned away, size and picture dimensions are capped, and the photo or sound is redrawn into a new clean file before anything else sees it.</span>
    </div>
    <h4>From v2.53: Fly into a city at its real size</h4>
    <div class="newlist">
      <span>${g('city', '#9fd3ff')}<b>Snow-globe view:</b> as you zoom down into a city the view leans over, so the buildings stand up in front of you, and a tilt-shift lens keeps the middle sharp and softens the top and bottom, the way a very good camera makes a real city look like a model. <button class="btn ghost" data-try-city="1">Take me to a city</button></span>
      <span>${g('camera', '#ffcf6e')}<b>Live cameras in the city:</b> the public cameras around you float over their real spots as small live screens, refreshed every 20 seconds; click one to watch it. About 2,500 more US traffic cameras, 700 of them live video, join the camera layer.</span>
      <span>${g('tower', '#6fe7ff')}<b>Photoreal 3D cities:</b> give your own Google Map Tiles key (or a Cesium ion token, or any 3D Tiles address) under Map → 3D cities and the photographed 3D city streams in as you zoom, at true scale and lit by the real Sun. Without a key the open map city now has its roofs from the real aerial photograph.</span>
    </div>
    <h4>From v2.52: A photoreal Earth, and the world right now</h4>
    <div class="newlist">
      <span>${g('water', '#7fb6ff')}<b>Real air:</b> the blue haze over the ground, the thin blue line at the edge of the Earth and the red light where the Sun sets are now worked out from how sunlight scatters in the air, not painted on.</span>
      <span>${g('storm', '#e8eef5')}<b>Today’s real clouds:</b> the cloud cover of the last few hours from weather satellites, wrapped round the globe, lit by the real Sun, with their shadows on the ground and the city lights dimmed under them. Refreshed every 3 hours.</span>
      <span>${g('eye', '#6fe7ff')}<b>Future view:</b> a heads-up layer with a longitude ring that shows where the Sun is overhead, the day and night line traced in light, a faint grid with a scan sweep, and a card of what is moving in the world right now, with every simulation one click away. Turn it off with the new button or U. <button class="btn ghost" data-try-future="1">Show me</button></span>
      <span>${g('sun', '#ffd37a')}<b>Vivid:</b> a new map style with the whole planet in daylight under the live clouds.</span>
    </div>
    <h4>From v2.51: The impact simulator: a nuclear blast or an asteroid, anywhere</h4>
    <div class="newlist">
      <span>${g('nuclear', '#ff7a3d')}<b>Nuclear blast:</b> pick a weapon from Little Boy to Tsar Bomba (or any yield), click a place, and watch the flash, the fireball, the shock wave and the mushroom cloud, with the rings of blast, heat and radiation, fallout downwind and a rough count of people hurt. <button class="btn ghost" data-impact-open="nuke">Try the nuclear simulator</button></span>
      <span>${g('rocket', '#ffcf6b')}<b>Asteroid impact:</b> choose its size, speed, angle and what it is made of, or a famous one (Chelyabinsk, Tunguska, Meteor Crater, Chicxulub). It slows and breaks up in the air, then bursts in the sky or digs a crater; at sea it raises waves. <button class="btn ghost" data-impact-open="rock">Try the asteroid simulator</button></span>
      <span>${g('alert', '#e3b55b')}<b>An educational simulation:</b> textbook physics from Glasstone &amp; Dolan, Collins and others, with every assumption written down. Not a forecast of any real event.</span>
    </div>
    <h4>From v2.50: Real 3D aircraft</h4>
    <div class="newlist">
      <span>${g('plane', '#9fd0ff')}<b>The real thing up close:</b> open a plane and its close-up is now a detailed 3D model of that exact type, made by FlightGear’s modellers: every A320 and 737, the A330, A340, A350, A380, 747, 757, 767, 777 and 787, regional jets, turboprops, a business jet, a light aircraft, a glider and a helicopter. <button class="btn ghost" data-try-plane="1">Show me a plane</button></span>
      <span>${g('plane', '#ffcf7a')}<b>True to size:</b> each is scaled to the type’s real length, and a type with no model of its own (a 777-300ER, a 737 MAX) borrows its closest relative’s and says so.</span>
      <span>${g('plane', '#b9c7d6')}<b>On its wheels:</b> landing gear under every airliner so it stands on the apron, in the maker’s own colours.</span>
    </div>
    <h4>From v2.49: Planets, ships and planes that look more real</h4>
    <div class="newlist">
      <span>${g('moon', '#ecd9a8')}<b>Saturn’s rings cast their shadow</b> across its clouds, worked out from where the Sun really is, and the giants darken towards their edges like the real ones in telescope and spacecraft photos. <button class="btn ghost" data-try-saturn="1">Show me Saturn</button></span>
      <span>${g('moon', '#e8c9a0')}<b>Living clouds:</b> the bands of Jupiter, Saturn, Uranus and Neptune drift slowly against each other, as the jet streams on giant planets do.</span>
      <span>${g('moon', '#e0805a')}<b>Truer colours:</b> Mars’s dark ground is the dusky brown the rovers see, not blue, and the full Moon and other bare worlds glow brighter when the Sun is right behind you.</span>
      <span>${g('ship', '#6fb7ff')}<b>Ships in real sunlight:</b> the bridge and the container stacks throw their shadows across the deck and onto the quay, with white water where the hull meets the sea.</span>
      <span>${g('plane', '#9fd0ff')}<b>Cleaner aircraft:</b> just what you see on a real airliner from the side: the two front windscreen panes, one row of passenger windows and the main door.</span>
    </div>
    <h4>From v2.48: Aircraft that look like real ones</h4>
    <div class="newlist">
      <span>${g('plane', '#9fd0ff')}<b>Real shapes:</b> wings, tail and fin with a true aerofoil thickness and the upward tilt of real wings, engines with a rounded intake, a core exhaust and a cone, flap fairings under the wing and a tail that sweeps up.</span>
      <span>${g('plane', '#ffcf7a')}<b>Real details:</b> the airline’s name along the side, a grey belly, door seams, propeller blades you can count, and a cabin and wing struts on small planes.</span>
      <span>${g('plane', '#b9c7d6')}<b>On a real apron:</b> concrete slabs, a taxi line under the nose wheel and the Sun’s own shadow on the ground.</span>
    </div>
    <h4>From v2.47: A more lifelike sky, planes, ships and cities</h4>
    <div class="newlist">
      <span>${g('moon', '#c9d8f2')}<b>The real stars:</b> 8,920 stars you could see by eye on a dark night, each at its true place, brightness and colour, from a star catalogue. In space, <b>Stars</b> names the brightest and draws the 88 constellations. <button class="btn ghost" data-try-stars="1">Look at the stars</button></span>
      <span>${g('plane', '#9fd0ff')}<b>Aircraft up close:</b> lit by the whole sky, with passenger windows, doors, a windscreen, engine fans and the wheels down on the ground.</span>
      <span>${g('ship', '#6fb7ff')}<b>Ships up close:</b> a rippled sea that mirrors the sky, cabin windows on every deck and containers in the weathered colours of real ones.</span>
      <span>${g('city', '#e3b55b')}<b>Cities up close:</b> light from the open sky, streets darker between tall buildings, the Sun caught in glass towers, and roofs that are not one flat colour.</span>
    </div>
    <h4>From v2.46: Where was this? From a photo or a sound to a pin</h4>
    <div class="newlist">
      <span>${g('pin', '#ff8a65')}<b>Where was this?</b> Give it a photo or a sound recording and the globe flies to where it was most likely taken, with how sure it is and why. It reads the GPS in a photo, the place a phone writes into a video or voice memo, the camera clock and the mains hum; add the side of the road, words on signs or the language you hear. Nothing is uploaded. <button class="btn ghost" data-try-where="1">Try it</button></span>
      <span>${g('chip', '#b39dff')}<b>On-device AI in the desktop app:</b> a picture model and a speech model download once when you ask and run on your computer, adding what the photo looks like and the words spoken to the clues. The web page uses the clues alone.</span>
    </div>
    <h4>From v2.45: a more lifelike Earth and planets, and a quieter space view</h4>
    <div class="newlist">
      <span>${g('water', '#6fb7ff')}<b>The sea moves:</b> waves catch the Sun in a sparkling glint path that shifts as you zoom, the water mirrors the sky at a low angle, haze thickens towards the edge of the Earth and city lights glow at night. Choose <b>Ultra</b> under Performance for the sharpest picture.</span>
      <span>${g('moon', '#d9d6cc')}<b>Planets in relief:</b> the Moon, Mercury, Mars and the small worlds show their highlands and craters in raking light, and worlds with air (Venus, Mars, the giants, Titan) wear a thin glowing halo.</span>
      <span>${g('eye', '#5fe3ff')}<b>Space without the Earth’s clutter:</b> out in space, the Earth’s pins, hover tips and clicks no longer answer the mouse.</span>
      <span>${g('badge', '#7bd88f')}<b>Safer:</b> the desktop app moves to Tauri 2.13 (fixing the moderate GTK binding alert), and photos and archive links from outside services are limited to secure (https) addresses.</span>
    </div>
    <h4>From v2.44: the world’s shipwrecks, and a sharper Analyst</h4>
    <div class="newlist">
      <span>${g('anchor', '#d9824b')}<b>Shipwrecks:</b> every wreck in Wikidata with a position, coloured by age and sized by lives lost, each card led by a photograph of the ship, with when it was lost, how many died and how deep it lies. <button class="btn ghost" data-gev-wrecks="1">Turn on shipwrecks</button></span>
      <span>${g('ask', '#5fe3ff')}<b>The Analyst asks more [A]:</b> “oldest shipwrecks in view”, “deadliest shipwrecks worldwide”, “newest dams”, then “which of those is closest?” to ask again of what it just found. <button class="btn ghost" data-gev-analyst="1">Ask something</button></span>
    </div>
    <h4>From v2.43: ask the globe, and the world’s dams</h4>
    <div class="newlist">
      <span>${g('ask', '#5fe3ff')}<b>Analyst [A]:</b> ask in plain words (“fastest planes in view”, “how many ships within 200 km?”, “deepest earthquakes worldwide”) and get a count and a ranked list you can click. It reads the question on this device and sends nothing anywhere. <button class="btn ghost" data-gev-analyst="1">Ask something</button></span>
      <span>${g('hydro', '#6fb7ff')}<b>Dams:</b> every dam of 30 m or more in Wikidata, shaded by height, with its river, the year it was built, its hydro capacity, its rank, and its own photograph. <button class="btn ghost" data-gev-dams="1">Turn on dams</button></span>
    </div>
    <h4>Also from v2.42: lock on, see the whole picture, direct the camera</h4>
    <div class="newlist">
      <span>${g('lock', '#7dffb2')}<b>Track anything [F]:</b> open a plane, ship, satellite, vehicle or place and press Track. The camera locks on, a fading trail grows behind it, a readout gives its height, speed and heading, and the nearest live camera within 50 km is one click away.</span>
      <span>${g('globe2', '#5fe3ff')}<b>Global context [G]:</b> one switch for the full picture (flights, ships, satellites, quakes, fires, disaster alerts, storms, conflicts and news) over the whole Earth. Press G again for your exact view and layers back. <button class="btn ghost" data-gctx="1">Try it</button></span>
      <span>${g('film', '#ffcf6b')}<b>Scene director:</b> keep views as shots and play them as a smooth camera tour, record it as a video clip, or share it as a link. <button class="btn ghost" data-gev-dir="1">Open the director</button></span>
      <span>${g('camera', '#eef3f6')}<b>Real photos on more cards:</b> flight cards now lead with the real aircraft; satellites, rockets, landmarks, ports and power plants are looked up by name. When only a photo of the same type exists it says so (“Same type, not this aircraft”).</span>
      <span>${g('eye', '#d9d9d9')}<b>Noir:</b> a black-and-white film look (key 7), next to night vision, thermal and CRT.</span>
    </div>
    <h4>And from v2.41: track, listen, plan and draw, after God’s Eye View</h4>
    <div class="newlist">
      <span>${g('radio', '#ffcf6b')}<b>World radio:</b> thousands of stations that stream online, at the places they broadcast from. Click one to listen and drag the tuner: the globe flies from station to station. <button class="btn ghost" data-gev="radio">Turn on world radio</button></span>
      <span>${g('eye', '#7dffb2')}<b>Detection boxes [D]:</b> corner brackets and an id on every plane, ship, satellite, vehicle and pin in view, with a sweep and the track count. <button class="btn ghost" data-gev="detect">Try it</button></span>
      <span>${g('target', '#5fe3ff')}<b>Contacts [N]:</b> everything tracked within 250 km of the middle of the view, nearest first; press N to jump to the next. <button class="btn ghost" data-gev="contacts">Open contacts</button></span>
      <span>${g('route', '#5fe3ff')}<b>Directions:</b> click a start and a finish for a drive, walk or cycle route along real roads, with every turn, then fly along it. <button class="btn ghost" data-gev="directions">Plan a route</button></span>
      <span>${g('pen', '#ffcf6b')}<b>Draw:</b> areas, lines and pins on the real world, named and coloured, measured, kept on this device and saved as GeoJSON. <button class="btn ghost" data-gev="draw">Start drawing</button></span>
      <span>${g('bus', '#ffcf6b')}<b>Live transit and bike share:</b> every bus, tram and train in Boston and Toronto with trails, and live bikes and docks in nine cities.</span>
      <span>${g('camera', '#eef3f6')}<b>Real photos first:</b> cards open with a real photograph of that aircraft, that ship or the place, credited to its photographer. Where the atlas has to draw something (a typical plane or ship model, simulated traffic), the view now says plainly that it is a representation.</span>
    </div>
    <h4>From v2.40: stand on the hills and look across the city</h4>
    <div class="newlist">
      <span>${g('peak', '#9fd3ff')}<b>Hilltop view:</b> zoom in on a city and press the tilt button (or V). You stand on the highest ground nearby with the real hills rising around you out to about 30 km, the satellite picture draped over them and the buildings standing up. <button class="btn ghost" data-try-hill>Try it over Rio de Janeiro</button></span>
      <span>${g('city', '#ffd166')}<b>Labels pop up</b> over the sights, peaks, parks, lakes and districts you can see, with how far and which way. Click one to turn to it or walk over.</span>
      <span>${g('eye', '#c9b79a')}<b>Look around</b> by dragging, with the arrow keys or the turn buttons; go up to drone or helicopter height, or stretch gentle hills taller.</span>
      <span>${g('badge', '#8fe3b0')}<b>Safer and easier to use:</b> 11 known problems in the desktop app’s parts fixed, and the whole atlas checked against the WCAG 2.2 AA accessibility standard.</span>
    </div>
    <h4>From v2.39: a wildfire tracker</h4>
    <div class="newlist">
      <span>${g('flame', '#ff9a3c')}<b>Fires by age:</b> every NASA FIRMS hot spot is now coloured by how long ago a satellite saw it, pale yellow in the last 3 hours to red a day ago, so the burning edge of a fire is its brightest side. <button class="btn ghost" data-tool="wildfires">Try the wildfire tracker</button></span>
      <span>${g('eye', '#ffd37a')}<b>Each fire’s page:</b> click a hot spot for its whole fire: how much ground it has burnt, which way and how fast it is spreading, whether it is growing, the fire weather, and its spread played back pass by pass over up to 7 days, on a map and on the globe.</span>
      <span>${g('peak', '#c9b79a')}<b>See it in person:</b> stand on the real ground 1.5 km from the fire’s edge, on the side you choose, and watch the flames, the glow of the fire line, the smoke drifting with the live wind and the ground already burnt. Walk closer, climb a ridge or rise in a helicopter.</span>
    </div>
    <h4>From v2.38: a world clock, and a steadier website</h4>
    <div class="newlist">
      <span>${g('clock', '#9fe6ff')}<b>World clock:</b> the time now in sixteen cities from Honolulu to Sydney, whether the Sun is up there, how far each is ahead of or behind you, and a bar of each city’s day. Click a city to fly there. It is under Tools, then Time. <button class="btn ghost" data-tool="clock">Try the world clock</button></span>
      <span>${g('pin', '#7fe3c4')}<b>Find a meeting time:</b> tick the cities you need and it lists the hours in the next day that fall inside 08:00 to 18:00 in all of them, in your time and theirs. Your choice is kept on this device.</span>
      <span>${g('server', '#e3b55b')}<b>A steadier website:</b> when GitHub’s publishing step fails, which happens now and then for reasons on GitHub’s side, it now waits and tries once more by itself.</span>
    </div>
    <h4>From v2.37: visitors from other stars</h4>
    <div class="newlist">
      <span>${g('sat', '#c7a6ff')}<b>The three interstellar objects:</b> ʻOumuamua (2017), Borisov (2019) and 3I/ATLAS (2025), the only things known to have come in from another star, drawn on their real open paths through the solar system and labelled where they are now. <button class="btn ghost" data-space-visitor="atlas3i">Try 3I/ATLAS</button></span>
      <span>${g('eye', '#7fe3c4')}<b>Each one’s story:</b> how far out it is and how fast it is leaving, when it passed closest to the Sun and the Earth, who found it and what it is made of. <button class="btn ghost" data-space-visitor="oumuamua">Try ʻOumuamua</button></span>
    </div>
    <h4>From v2.36: a sleeker atlas, and the spacecraft at work</h4>
    <div class="newlist">
      <span>${g('eye', '#93b6ff')}<b>Sleeker:</b> the map buttons are one frosted stack and the live bar is frosted too, so the globe shows through; each layer fits on one line with its source underneath, an info button instead of Learn; quieter status bar, softer panels that slide in.</span>
      <span>${g('sat', '#b7a3ff')}<b>Spacecraft at work:</b> Webb and Euclid at L2, SOHO, DSCOVR, Aditya-L1 and ACE at L1, the six orbiters and two rovers at Mars, and how long a radio signal takes to each. <button class="btn ghost" data-space-craft="jwst">Try Webb</button></span>
      <span>${g('rocket', '#ffb347')}<b>Parker Solar Probe:</b> how far from the Sun it is right now on its 88-day orbit, and when it next dives to 6.1 million km from the surface at about 190 km/s. Plus the missions on the way: Europa Clipper, JUICE, BepiColombo, Lucy, Hera and Psyche. <button class="btn ghost" data-space-craft="parker">Try Parker</button></span>
    </div>
    <h4>From v2.35: countries in the news</h4>
    <div class="newlist">
      <span>${g('news', '#b7a3ff')}<b>The world’s news on the map:</b> every country shaded by how many headlines name it in the last 48 hours, by its name, its people or its capital, from public broadcasters and established newspapers only. <button class="btn ghost" data-ix-layer="countrynews">Try it</button></span>
      <span>${g('pin', '#f07a63')}<b>Coloured by what the news is about:</b> conflict, politics, economy and markets, courts and regulation, technology, climate or society, so you can see at a glance where the fighting, the elections and the markets are.</span>
      <span>${g('eye', '#7fe3c4')}<b>Click a country:</b> its stories sorted by angle, with a button to its full country page.</span>
    </div>
    <h4>From v2.34: asteroids that pass the Earth</h4>
    <div class="newlist">
      <span>${g('sat', '#ff9d7a')}<b>Six asteroids on their real orbits:</b> Apophis, Didymos and its moon Dimorphos, Eros, Psyche, Ryugu and Itokawa, drawn in the solar system with where each is now, within 2 % of NASA JPL’s distances. <button class="btn ghost" data-space-asteroid="apophis">Try Apophis</button></span>
      <span>${g('eye', '#7fe3c4')}<b>When each passes the Earth:</b> the next close pass in kilometres and Moon distances. Apophis comes within 32,000 km of the ground on 13 April 2029, closer than the TV satellites, and you will see it without a telescope.</span>
      <span>${g('rocket', '#ffb37a')}<b>The missions:</b> DART knocking Dimorphos into a shorter orbit, Hera on its way there, Hayabusa and Hayabusa2 bringing dust home from Itokawa and Ryugu, and Psyche flying to a metal world. <button class="btn ghost" data-space-asteroid="didymos">Try Didymos</button></span>
    </div>
    <h4>From v2.33: companies in the news, and the ISS from every side</h4>
    <div class="newlist">
      <span>${g('news', '#8fb3ff')}<b>Companies in the news:</b> Apple, Nvidia, Microsoft and the rest at their headquarters, sized by how many stories name them in the last 48 hours, from public broadcasters and established newspapers only (state-run outlets left out). Each story is sorted by angle: politics, economy and markets, courts and regulation, conflict, technology. <button class="btn ghost" data-ix-layer="companynews">Try it</button></span>
      <span>${g('pin', '#7fe3c4')}<b>Where those stories are, and every country in the news:</b> the countries a company’s stories name are buttons to their pages, and every country page now has an In the news section by angle. <button class="btn ghost" data-country-cc="US">Try the United States</button></span>
      <span>${g('rocket', '#7ef0b0')}<b>Dock with the ISS, looking around:</b> drag to swing the view, scroll or pinch to zoom, Space to pause, and a new view straight down at the Earth from under the station, with city lights at night and sharp satellite imagery of the ground below. <button class="btn ghost" data-dock>Try it</button></span>
      <span>${g('eye', '#c9c4ba')}<b>Smoother zooming:</b> no more spiky shards or night-time blotches while you zoom in on the map.</span>
    </div>
    <h4>From v2.32: the famous comets</h4>
    <div class="newlist">
      <span>${g('sat', '#9fe6ff')}<b>Six comets on their real orbits:</b> Halley, Encke, Swift–Tuttle, Tempel–Tuttle, 67P (Rosetta’s comet) and Hale–Bopp, drawn in the solar system with a tail when one is near the Sun. <button class="btn ghost" data-space-comet="halley">Try Halley’s Comet</button></span>
      <span>${g('eye', '#7fe3c4')}<b>Where each is now:</b> how far from the Sun and the Earth, how fast, falling in or climbing out, which constellation, and an orbit drawn from above with the planets. <button class="btn ghost" data-space-comet="encke">Try Encke (tail now)</button></span>
      <span>${g('moon', '#c9c4ba')}<b>When they come back and what they leave:</b> the next closest pass, the meteor showers made from their dust with the next peak, and the spacecraft that visited.</span>
    </div>
    <h4>From v2.31: tonight’s sky and the far spacecraft</h4>
    <div class="newlist">
      <span>${g('eye', '#7fe3c4')}<b>Tonight:</b> from wherever the globe is looking, when it is fully dark and which planets are up in those hours, how high, which way and how bright. <button class="btn ghost" data-space="system">Open the solar system</button></span>
      <span>${g('moon', '#c9c4ba')}<b>The next 60 days:</b> the Moon’s phases, the Moon passing close to planets, oppositions, meteor shower peaks and eclipses, and the Moon’s month ahead on its own page.</span>
      <span>${g('rocket', '#ffb37a')}<b>The far spacecraft:</b> how far the Voyagers and New Horizons are from Earth now, how long a command takes there and back, Voyager 1 reaching one light-day from the Sun, and the star each will pass next.</span>
    </div>
    <h4>From v2.30: the Sun, the planets and their moons in depth</h4>
    <div class="newlist">
      <span>${g('moon', '#c9c4ba')}<b>Standing there:</b> on every planet, moon and small world, what you would weigh, how high you could jump, how big and bright the Sun looks, and how long its day and year are. <button class="btn ghost" data-space="mars">Try Mars</button></span>
      <span>${g('rocket', '#ffb37a')}<b>Getting there:</b> how long the trip takes, the speed a rocket must add, and the next launch window, worked out from where the planets really are. <button class="btn ghost" data-space="titan">Try Titan</button></span>
      <span>${g('eye', '#7fe3c4')}<b>In our sky, its air, its size and its missions:</b> when it rises and sets where you were looking, the best night to see it, what its air is made of, the body drawn to scale next to the Earth, and every spacecraft that went there.</span>
    </div>
    <h4>From v2.29: markets, cloud regions and AI labs in depth</h4>
    <div class="newlist">
      <span>${g('bank', '#e9f2f7')}<b>Markets:</b> the local time at every exchange, central bank and financial centre, whether it is trading and for how long, the world’s trading day as a 24-hour strip with a line for now, and every exchange open right now. <button class="btn ghost" data-ix-layer="economic" data-ix-id="nyse" data-ix-name="new york stock exchange">Try the New York Stock Exchange</button></span>
      <span>${g('server', '#6fb8ff')}<b>Cloud regions:</b> how fast each answers the world’s biggest cities, at the speed of light in fibre, and how many people live within 10 and 30 milliseconds, ringed on the globe. <button class="btn ghost" data-ix-layer="cloud" data-ix-id="aws-us-east-1">Try Amazon’s Virginia region</button></span>
      <span>${g('bolt', '#b7a3ff')}<b>AI labs:</b> what each works on, the labs and tech companies around it, and the compute near it.</span>
    </div>
    <h4>From v2.28: conflict zones, watch regions and military bases in depth</h4>
    <div class="newlist">
      <span>${g('swords', '#f07a63')}<b>Conflict zones:</b> how big each drawn theatre is against a country you know, the countries it covers, the people in its cities and towns, the bases in and near it by the power that runs them, and the nuclear plants, ports, pipelines and chokepoints at stake. <button class="btn ghost" data-ix-layer="conflicts" data-ix-id="sudan">Try Sudan</button></span>
      <span>${g('eye', '#f07a63')}<b>Watch regions:</b> the same for everything within 500 km, ringed on the globe, and the nearest conflict.</span>
      <span>${g('badge', '#6fb8ff')}<b>Military bases:</b> the network each belongs to, the other powers’ bases within 1,000 km joined by lines, and the chokepoint and conflict it overlooks. <button class="btn ghost" data-ix-layer="bases" data-ix-id="camp_lemonnier">Try Camp Lemonnier</button></span>
    </div>
    <h4>From v2.27: spaceports and mines in depth</h4>
    <div class="newlist">
      <span>${g('rocket', '#ffd37a')}<b>Spaceports:</b> the speed Earth’s spin lends a rocket there, the flattest orbit it can reach, the directions a rocket can fly while staying over open sea (a fan on the globe) and the orbits those lead to, plus its launches and neighbours. <button class="btn ghost" data-ix-layer="spaceports" data-ix-id="vandenberg" data-ix-name="vandenberg">Try Vandenberg</button></span>
      <span>${g('mine', '#c9a66b')}<b>Mines and plants:</b> what the mineral is for and who mines most of it, the site’s share of the world’s output, the line to its export port, where it is refined and priced, and other mines of the same mineral. <button class="btn ghost" data-ix-layer="mining" data-ix-id="escondida">Try Escondida</button></span>
    </div>
    <h4>From v2.26: chokepoints, pipelines, trade routes and AI data centres in depth</h4>
    <div class="newlist">
      <span>${g('strait', '#e3b55b')}<b>Chokepoints:</b> how narrow each one is, the ships passing it now and which way they are heading, the trade routes that rely on it, the pipelines built to avoid it and what happens if it closes.</span>
      <span>${g('oil', '#c9803e')}<b>Pipelines:</b> what each one carries as a flow you can picture (an Olympic pool every few minutes, a share of the world’s oil or gas), how long it takes end to end, and every country on its line. <button class="btn ghost" data-ix-layer="pipelines" data-ix-id="sumed">Try the SUMED pipeline</button></span>
      <span>${g('ship', '#e3b55b')}<b>Trade routes:</b> stop by stop with the distance and days at sea, the chokepoints each one relies on and the ships at its stops now. <button class="btn ghost" data-ix-layer="routes" data-ix-id="china-europe-suez">Try China → Europe</button></span>
      <span>${g('chip', '#b7a3ff')}<b>AI data centres:</b> the electricity each cluster’s chips need, as homes and reactors, the big power stations near it and its owners’ other sites. All four work offline, from the atlas’s own data.</span>
    </div>
    <h4>From v2.25: live watch, and the whole atlas offline</h4>
    <div class="newlist">
      <span>${g('storm', '#ffc140')}<b>Hurricane forecasts:</b> every active Atlantic and eastern Pacific storm with its forecast track, its points out to five days and the cone of uncertainty, in the Saffir–Simpson colours.</span>
      <span>${g('bolt', '#ffd23f')}<b>Lightning:</b> where it struck in the last 15 minutes across the Americas and the Pacific.</span>
      <span>${g('flame', '#ff5a28')}<b>Wildfire outlines:</b> the mapped edge of every current US fire, with its size, containment, cause and crews.</span>
      <span>${g('alert', '#ffb020')}<b>Restricted airspace:</b> where aircraft and drones may not fly over the United States, with each area’s floor, ceiling and hours.</span>
      <span>${g('sat', '#ff3b30')}<b>GPS interference:</b> where aircraft report they cannot trust their GPS, square by square. All five are in Layers → Live Earth.</span>
      <span>${g('eye', '#9fd3ff')}<b>Offline, everything:</b> space, the small worlds, city close-ups, Dock with the ISS and the new layers now keep working with no internet, from what this device saved, each saying how old it is.</span>
    </div>
    <h4>From v2.24: dock with the ISS</h4>
    <div class="newlist">
      <span>${g('rocket', '#7ef0b0')}<b>Fly a capsule to the space station:</b> from 200 m out to its forward docking port, by hand or on autopilot, over the part of the Earth the real station is above right now. Contact only counts as gently and as straight as a real docking must be. <button class="btn ghost" data-dock>Try it</button></span>
      <span>${g('pin', '#ffd37a')}<b>Positions in search:</b> type a latitude and longitude (any common way of writing it) or paste a geo: link to fly straight there.</span>
    </div>
    <h4>From v2.23: references and assumptions on record</h4>
    <div class="newlist">
      <span>${g('dossier', '#9fd3ff')}<b>What the atlas assumes:</b> every release now writes down what it takes as true without checking, what it simplifies and by how much, and why it chose its sources. About and sources links to the list.</span>
    </div>
    <h4>From v2.22: the small worlds</h4>
    <div class="newlist">
      <span>${g('moon', '#b8a48e')}<b>Phobos and Deimos:</b> Mars's two little moons, in their real lumpy shapes, where they really are now (from Lainey's theory of the Martian moons). Phobos goes round Mars three times a day.</span>
      <span>${g('peak', '#c9c3b8')}<b>Ceres, Vesta and Bennu:</b> the biggest world in the asteroid belt, the second biggest asteroid (in its real shape, with its giant south-pole crater) and the near-Earth asteroid OSIRIS-REx brought a sample home from, each on its orbit with NASA's maps. Zoom in on the inner solar system to find them, or pick them on the solar system card.</span>
      <span>${g('moon', '#bfb3a6')}<b>Charon:</b> Pluto's big moon, hanging over the same spot of Pluto as the two turn face to face.</span>
    </div>
    <h4>From v2.21: moons of Saturn, Uranus and Neptune</h4>
    <div class="newlist">
      <span>${g('moon', '#d9a964')}<b>13 more moons:</b> Titan, Enceladus, Mimas, Tethys, Dione, Rhea and Iapetus round Saturn; Miranda, Ariel, Umbriel, Titania and Oberon round Uranus; and Triton round Neptune. Each one is where it really is now (from the TASS 1.7 and GUST86 theories), with its NASA map, its facts, and buttons on its planet's card to fly between them. Where no spacecraft has photographed a moon, its map is plain grey.</span>
      <span>${g('bolt', '#ffe066')}<b>Planets on slow devices:</b> the planets now appear within 5 seconds even when the device is busy the whole time.</span>
    </div>
    <h4>From v2.20: the whole solar system</h4>
    <div class="newlist">
      <span>${g('moon', '#ffd27a')}<b>Space opens on the solar system:</b> press the planet button and you see every planet where it is today, with its orbit, from above. Drag to turn, right-drag (or two fingers) to slide, scroll to zoom, and click any planet to fly there. The card lists how far each one is from the Sun and how long its sunlight takes.</span>
      <span>${g('sat', '#a9c2e6')}<b>The belts and the farthest spacecraft:</b> the asteroid belt, with the gaps Jupiter's pull clears, and the Kuiper belt beyond Neptune, each rock turning at its own speed with the time machine. Zoom out to find Voyager 1 and 2 and New Horizons; click one for how far it is and how long a radio signal takes.</span>
      <span>${g('peak', '#e3a27a')}<b>Fly much closer:</b> on the Moon, Mars and Mercury, sharper NASA map tiles load for the patch you are looking at as you go down, to the finest level NASA publishes (about 80 m per pixel on the Moon). You can fly in until one map pixel is about a quarter of a screen pixel, and fine grain keeps the closest views from looking smeared.</span>
    </div>
    <h4>From v2.19: a whole city up close</h4>
    <div class="newlist">
      <span>${g('peak', '#9fd3ff')}<b>Tilt:</b> press the tilt button (or V) when you are zoomed in, and the view swings down so you look across the city instead of straight down, with the sky above the horizon. Shift + drag up or down tilts by hand. Links keep the tilt.</span>
      <span>${g('city', '#f2c66d')}<b>Buildings with windows:</b> every building has rows of windows a storey apart, glass towers have curtain walls and shops have shop windows at street level. Walls are lit from where the Sun really is, and after dark the windows light up, more in the evening, fewer after midnight.</span>
      <span>${g('leaf', '#7bd389')}<b>Parks, woods, rivers and lakes:</b> drawn from OpenStreetMap, with trees, and water that ripples and catches the Sun. Streets have pavements, lane lines (yellow in the Americas), zebra crossings and street lamps that pool light on the road at night.</span>
    </div>
    <h4>From v2.18: close-ups that behave like the real thing</h4>
    <div class="newlist">
      <span>${g('car', '#f2c66d')}<b>Traffic that drives like traffic:</b> zoomed in to street level, every simulated car, van, lorry and bus keeps a safe gap to the one ahead, brakes and pulls away smoothly, slows for junctions and queues at red lights on town roads. The roads are real; the traffic is still simulated.</span>
      <span>${g('ship', '#7ad3ff')}<b>Ships with wakes:</b> every moving ship drags a foam wake that spreads at the Kelvin angle (19.5°), the angle every boat's wake makes on calm water, longer and brighter the faster it goes.</span>
      <span>${g('moon', '#ffd27a')}<b>Lights after dark:</b> where it is night, ships show their navigation lights (white masthead and stern, red to port, green to starboard) and vehicles their headlights and red tail lights, brighter when they brake.</span>
    </div>
    <h4>From v2.17: the Earth sooner, and never a black globe</h4>
    <div class="newlist">
      <span>${g('bolt', '#ffe066')}<b>The whole Earth sooner:</b> the relief and ocean-glint maps (600 kB) now arrive just after the first view instead of before it, and the sharper 4K Earth waits until the live layers are in (and is skipped on slow or data-saver connections). Measured on a throttled phone connection, the finished Earth appears 14 to 17 % sooner.</span>
      <span>${g('sat', '#7ad3ff')}<b>No black globe:</b> when you zoom in close, the satellite photos load tile by tile; until they do (or if they cannot load at all) the Sun-lit Earth now shows underneath instead of black.</span>
      <span>${g('plane', '#e9f2f7')}<b>Planes that look like planes:</b> zoom right in with Live flights on and planes are painted white like real aircraft, shrink to their true size near the ground, and carry their real lights: red on the left wingtip, green on the right, flashing white strobes and a red beacon. They glide smoothly between reports.</span>
      <span>${g('ix', '#7ed6c4')}<b>A calmer whole-globe view:</b> undersea cables fade back when you see the whole planet, so the land and the live pins read first, and come back fully as you zoom in.</span>
    </div>
    <h4>From v2.16: closer, faster, truer to life</h4>
    <div class="newlist">
      <span>${g('ship', '#4aa3ff')}<b>Lifelike close-ups:</b> zoom right in with Live ships on and each ship becomes a 3D model at its real size, gliding on its heading. Below about 6 km, cars, vans, lorries and buses drive the real roads among the buildings. The traffic is simulated (the map says so); switch it off in Map.</span>
      <span>${g('bolt', '#ffe066')}<b>Faster first view:</b> all start-up scripts are fetched at once, and the big camera list, flight tables and star map wait until the globe is on screen, so less than half as much is downloaded before it appears.</span>
      <span>${g('leaf', '#72d2be')}<b>Animals in pictures:</b> every animal's page opens with a strip of openly licensed photos from the wild (press one to see it large, with its photographer), its family tree, a short summary and its conservation status.</span>
      <span>${g('camera', '#7ad3ff')}<b>About 1,700 more cameras:</b> road cameras in Colorado, Pennsylvania, Wisconsin, Virginia and Singapore, volcano cameras from GeoNet and the US Geological Survey, and BC Ferries terminals, from the checked Open Eagle Eye list. Turn on Public webcams worldwide.</span>
      <span>${g('eye', '#e8dcc2')}<b>Print look:</b> press 6 (or Map, then Print) to see the whole globe as halftone dots in ink on paper, like an old atlas plate.</span>
    </div>
<h4>From v2.15: the air you breathe, storm warnings and a voice</h4>
    <div class="newlist">
      <span>${g('air', '#5fc77a')}<b>Air quality everywhere:</b> about 400 places coloured by the air index now. Click one for who should take care and what to do, the main pollutant and why, each pollutant against the World Health Organization guideline, the dose as cigarettes, the next five days hour by hour with the cleanest hours to go out, UV, desert dust and pollen. Click any spot on the ground for its air too.</span>
      <span>${g('warn', '#ff4d4d')}<b>US weather warnings:</b> every live tornado, thunderstorm, flood, winter storm, heat and fire-weather alert from the National Weather Service, drawn as the exact area it covers. Its page says how serious, how soon and how sure in plain words, the time left, the cities and people inside, and what to do.</span>
      <span>${g('radio', '#93b6ff')}<b>Listen and sound:</b> the headphones button in any page reads it aloud. Switch on the speaker in the top bar for soft cues when something big happens.</span>
    </div>
    <h3>Click anything for the whole story</h3>
    <div class="newlist">
      <span>${g('anchor', '#9fc3e6')}<b>Every port:</b> the waves, wind and water temperature now, the tide over three days, a cut-away of its depths with which of nine ships can get in, what limits entry, the cargo it handles and the live ships in port.</span>
      <span>${g('ix', '#7ed6c4')}<b>Every undersea cable:</b> how long light takes to cross it, where it lands, which countries have little else to fall back on, and ships stopped over its route now.</span>
      <span>${g('plane', '#4aa3ff')}<b>Every plane and ship:</b> flight number, airline, a 3D model of the exact aircraft and its route; a ship's flag, type, size and which canal locks it fits.</span>
      <span>${g('quake', '#f79d5c')}<b>Every earthquake, storm, volcano and wildfire:</b> shaking, how the fault moved and its waves crossing the globe; a storm's category and track; who lives near a volcano.</span>
      <span>${g('city', '#e9f2f7')}<b>Every country and city:</b> its people as figures, against the world, the weather and daylight there, how to fly there.</span>
      <span>${g('rocket', '#ffd37a')}<b>Every satellite and launch:</b> what it is for and where it flies next; a live countdown, the weather at the pad and the flight plan.</span>
      <span>${g('pin', '#d6a243')}<b>Landmarks, the Moon and planets, eclipses</b>, plane trails, ship wakes, a new look by day and by night, and a home page that tells the story.</span>
    </div>
    <p class="sub">Fixed: links someone shared now keep their live flights, ships and cameras on a first visit, and ports now show their cargo-pier and oil-terminal depths, which the World Port Index import had been missing.</p>
    <h4>From v2.12 — news from around the world, and free live news channels</h4>
    <div class="newlist">
      <span>${g('news', '#ff9ec7')}<b>A News tab in the rail:</b> the latest headlines from 16 news organisations’ own feeds, from every region, with a filter by region or word. Each story opens on the publisher’s site.</span>
      <span>${g('camera', '#7ed6c4')}<b>Live TV:</b> 22 free news channels, from Al Jazeera, DW and NHK World to CBS News, Africanews and ABC Australia, played from each broadcaster’s own official stream. Sound starts muted.</span>
      <span>${g('dossier', '#e3b55b')}<b>Who owns it:</b> every headline and channel is labelled public, state-funded or commercial.</span>
    </div>
    <h4>From v2.11 — cameras worldwide, property and industry</h4>
    <div class="newlist">
      <span>${g('camera', '#7ed6c4')}<b>Cameras from 22 more agencies:</b> U.S. states from Arizona to Washington, Edmonton, Ottawa and Toronto, Singapore, Japan, Italy, Sweden and Poland, plus 900 public webcams in 74 countries from Osiris’s list.</span>
      <span>${g('factory', '#ff6b5a')}<b>Economy, property and industry:</b> house prices by area, U.S. home values and rents, homes sold in England and Wales, what each country exports, heavy industry and mapped factories.</span>
      <span>${g('dossier', '#e3b55b')}<b>The rest of World Monitor’s map:</b> military bases, technology offices, cloud regions, AI labs, startups, financial centres, mining and commodity hubs.</span>
      <span>${g('anchor', '#9fc3e6')}<b>Markers that share a spot</b> fan out up close, and a “+N” badge lists every one of them.</span>
    </div>
    <h4>From v2.10 — Global Intelligence Atlas (GIA) gets its own repository</h4>
    <div class="newlist">
      <span>${g('dossier', '#e3b55b')}<b>One app, web and desktop:</b> the website and the desktop app run exactly the same code, so every layer and tool is in both. The desktop app adds native fetching, the flights board feed, the ship collector and system notifications.</span>
      <span>${g('anchor', '#7ed6c4')}<b>Faster in the browser:</b> the globe engine and the first modules load in parallel, and on repeat visits the engine, Earth textures and images come straight from the offline cache while it refreshes in the background.</span>
    </div>
    <h4>From v2.9 — open data in place of World Monitor’s lists</h4>
    <div class="newlist">
      <span>${g('anchor', '#9fc3e6')}<b>Open data for infrastructure:</b> seven layers can now draw independently sourced open data, refreshed monthly: every large, medium and small port in the NGA World Port Index (with channel depths and the longest ship each takes), nuclear power plants, spaceports, stock exchanges, central banks and critical-mineral mines from Wikidata, every submarine cable on TeleGeography’s map, and the EIA’s oil chokepoints.</span>
      <span>${g('dossier', '#7ed6c4')}<b>About → Datasets:</b> choose open data where it is available (the default), open data only, or World Monitor’s curated lists as before, and see which source each layer is drawing. World Monitor stays credited either way.</span>
    </div>
    <h4>From v2.8 — pesticides measured in rivers, lakes and wells</h4>
    <div class="newlist">
      <span>${g('water', '#4fb3d9')}<b>Pesticides in rivers and wells:</b> sample results from the Water Quality Portal (U.S. Geological Survey, EPA, states and tribes) for 15 pesticides, including atrazine, glyphosate, 2,4-D, chlorpyrifos and imidacloprid, over the last three years. Pick one pesticide, wells, rivers or lakes, and detections only. Red sites were above an EPA drinking-water limit; click one for every chemical found, its highest value, how often it was found and a link to the raw results.</span>
    </div>
    <h4>From v2.7 — pollution burden by neighbourhood and environmental violations</h4>
    <div class="newlist">
      <span>${g('alert', '#ff4e6a')}<b>Pollution burden, California tracts:</b> CalEnviroScreen 4.0 for every census tract. Choose the overall score or one of its indicators (pesticide use nearby, fine particles, diesel, drinking water, traffic, asthma, poverty and more) and see each neighbourhood’s percentile.</span>
      <span>${g('badge', '#ff4e6a')}<b>Environmental violations:</b> U.S. facilities the EPA or a state found in violation, took action against or fined, from ECHO. Click one for its inspections, penalties and the EPA’s full report.</span>
    </div>
    <h4>From v2.6 — chemicals and environment, down to the square mile</h4>
    <div class="newlist">
      <span>${g('spray', '#ff8a4c')}<b>Pesticide use, California:</b> every farm pesticide application reported to the state, added up for each square mile. Pick one chemical, such as 1,3-dichloropropene or glyphosate, and tick “Aerial applications only” to see crop dusting. Click a square for its pounds, the main chemicals, the crop and the survey section.</span>
      <span>${g('spray', '#e3c45b')}<b>Pesticide estimates, U.S. counties:</b> the USGS estimate of each pesticide used on farms in every county of the lower 48 states.</span>
      <span>${g('factory', '#c8a2ff')}<b>Toxic chemical releases:</b> every facility in the EPA Toxics Release Inventory, with its top chemicals and how much were carcinogens.</span>
    </div>
    <h4>From v2.5 — layers that describe themselves, editions and plug-ins</h4>
    <div class="newlist">
      <span>${g('dossier', '#7ed6c4')}<b>Layer manifest:</b> About → Layer manifest lists every layer with its data sources, their licences, how often it refreshes and what it can do. Download it as JSON.</span>
      <span>${g('city', '#e3b55b')}<b>Editions:</b> one codebase, several atlases. Add <code>?edition=classroom</code> for schools (no surveillance cameras, plate readers, crime, conflict or Intel) or <code>?edition=lite</code> for slow devices; site owners set it in <code>config.json</code>.</span>
      <span>${g('sun', '#ffd166')}<b>Plug-ins:</b> add a layer without touching the app. Try <code>?plugins=daylength</code> for hours of daylight today at every latitude; the guide is in <code>app/plugins/README.md</code>.</span>
    </div>
    <h4>From v2.4 — replay the last two weeks</h4>
    <div class="newlist">
      <span>${g('clock', '#c8a2ff')}<b>Replay the last days:</b> a new layer under Live. Every aircraft, every ship and the disaster alerts in force, saved once an hour for 14 days, with the earthquakes of the day before each hour. Drag the slider under the layer or press Play; day and night follow the replayed hour, and turning the layer off returns to now.</span>
      <span>${g('dossier', '#e3b55b')}<b>Reference projects:</b> About and Credits now list 20 open-source projects Atlas learns from for visuals, presentation, frameworks and modelling theory, such as CesiumJS, deck.gl, kepler.gl, D3, H3, FilterPy and MovingPandas.</span>
    </div>
    <h4>From v2.3 — real terrain and buildings at street level</h4>
    <div class="newlist">
      <span>${g('plane', '#8ecbff')}<b>Street level:</b> open a flight and choose Street level. You stand in the real landscape below, with hills from Terrain Tiles and buildings from OpenStreetMap, where the plane is 30° above the horizon. A gold ring marks where it is. Its height is measured from the real ground there, not from sea level.</span>
      <span>${g('camera', '#ffcf6e')}<b>3D surroundings:</b> every camera card has a 3D surroundings button: the hills and buildings around the camera, with a pin where it stands. Drag to turn, scroll to zoom.</span>
    </div>
    <h4>From v2.2 — ships worldwide, webcams everywhere and an Intel section</h4>
    <div class="newlist">
      <span>${g('ship', '#4aa3ff')}<b>Ships worldwide:</b> Live ships now covers the world from AISStream, every vessel heard in the last 30 minutes. On the desktop app, add your own free AISStream key under the layer for ships in view as they move. Without a key the layer still shows the Baltic.</span>
      <span>${g('camera', '#ffcf6e')}<b>Public webcams worldwide:</b> about 170,000 webcams their owners publish on purpose, on every continent: roads and borders, cities, beaches, ski resorts, volcanoes and weather stations.</span>
      <span>${g('eye', '#e3b55b')}<b>Intel:</b> a new section on the left with declassified government documents, a redaction inspector that shows whether a PDF’s black boxes really hide the words, photo location, a shadow clock and a web archive lookup.</span>
      <span>${g('server', '#7ed6c4')}<b>Intelligence toolkit:</b> Tools → look up a domain, an internet address, a software flaw, a sanctions listing or a crypto wallet, adapted from Osiris.</span>
    </div>
    <h4>From v2.1 — fires, radar, alerts and a health check</h4>
    <div class="newlist">
      <span>${g('flame', '#ff7a3c')}<b>Fire hotspots:</b> every active fire NASA’s VIIRS satellites detected in the last 24 hours, coloured by how intensely it burns. Zoom in and click one for its heat output and when it was seen.</span>
      <span>${g('storm', '#5aa9ff')}<b>Weather radar:</b> rain and snow from RainViewer’s global radar mosaic for the past two hours, with a time slider and a Play button under the layer.</span>
      <span>${g('alert', '#e3b55b')}<b>Watch areas:</b> Tools → Watch areas. Draw a circle, pick what to watch for (earthquakes above a magnitude, disaster alerts, emergency squawks, fires, a surge of news) and get a notification when it happens. Stored only on this device.</span>
      <span>${g('server', '#7ed6c4')}<b>Data health:</b> Tools → Data health shows every source’s last update, count and error in one place. A weekly check opens a GitHub issue when a source breaks.</span>
      <span>${g('server', '#7ed6c4')}<b>Check every source now:</b> reads every service live with the atlas’s own code (v2.92).</span>
      <span>${g('plane', '#8ecbff')}<b>Real aircraft types:</b> a weekly table from the OpenSky Network aircraft database fills in each plane’s type, so its shape, the flights board and search by type are right far more often.</span>
      <span>${g('camera', '#7ed6c4')}<b>Cameras fixed:</b> Québec, New Zealand and British Columbia cameras now load their pictures; names in Iceland and New Zealand are right.</span>
    </div>
    <h4>From v2.0 — now its own project</h4>
    <p>Terra Atlas has a new name and a home of its own. World Monitor, where the project began, is credited in About and in the references.</p>
    <h4>From v1.12 — 3D planes, sharper maps and news that always loads</h4>
    <div class="newlist">
      <span>${g('plane', '#8ecbff')}<b>Planes by type:</b> wide-bodies, narrow-bodies, regional jets, turboprops, business jets, light aircraft, helicopters and fast jets each have their own shape, and become 3D models when you zoom in. Very close, they are drawn at their real size.</span>
      <span>${g('eye', '#ffd37a')}<b>What it looks like from the ground:</b> open a flight for a 3D close-up next to a person for scale, then see it from below at its real height, next to the Moon at its true size, or through binoculars.</span>
      <span>${g('news', '#ff9ec7')}<b>News always loads:</b> when the GDELT news service blocks browsers or is down, the map reads a copy the live-data job saves every 20 minutes.</span>
      <span>${g('pin', '#7ed6c4')}<b>Easier zooming:</b> the mouse wheel zooms towards the cursor and covers orbit to street level in about 30 notches; every card for a place on the ground has “Zoom to street level”; double-click dives in faster.</span>
      <span>${g('sun', '#ffd37a')}<b>No more grey haze:</b> sharp satellite imagery now switches in from about 4,800 km up instead of 760 km, pulsing rings shrink as you zoom instead of washing over the map, and night shading follows you down to the ground.</span>
      <span>${g('camera', '#7ed6c4')}<b>More cameras:</b> new sources in Germany, Spain, Iceland, Taiwan (live motion pictures), New Zealand, New South Wales, British Columbia and Québec, collected daily.</span>
    </div>
    <h4>From v1.11 — a cleaner layout where nothing overlaps</h4>
    <div class="newlist">
      <span>${g('pin', '#e3b55b')}<b>Sections on the left</b> (Layers, Live, Explore, Tools, Saved, About) open one at a time; details of anything you click open on the right. The globe takes the space in between, so panels never cover each other.</span>
      <span>${g('eye', '#7ed6c4')}<b>Layers:</b> filter by typing, see every active layer in “On the map” (click × to hide one), and fold groups away. Options appear only for layers that are on.</span>
      <span>${g('news', '#ff9ec7')}<b>Live:</b> an at-a-glance board: earthquakes today, aircraft tracked, where the ISS is, the next launch, disaster alerts, the Moon and the Sun.</span>
      <span>${g('ix', '#eef3f6')}<b>Tools:</b> measure, trace, sky, area scan, flights board, ride the ISS, time machine, share and save, all in one place. The Details panel has a Back button, and Esc closes panels.</span>
      <span>${g('bolt', '#ffe066')}<b>Faster:</b> undersea cables and pipelines draw in one batch instead of 90, earthquake pulses animate on the graphics card, and the drawing resolution adapts to your screen size.</span>
    </div>
    <h4>From v1.10 — smooth and steady, plus the sky above you</h4>
    <div class="newlist">
      <span>${g('sat', '#b7a3ff')}<b>Sky above here:</b> click any spot on the ground, then “Sky above here” for a live chart of the Sun, Moon, satellites and planes overhead.</span>
      <span>${g('plane', '#8ecbff')}Planes now glide on the graphics card, perfectly smooth at any frame rate. Hover a plane for its callsign, height and speed.</span>
      <span>${g('alert', '#f07a63')}<b>Fixed:</b> the screen could flash blank when the globe was still; very large camera and plate-reader sets could stop the map updating; hovering countries caused stutter.</span>
      <span>${g('city', '#eef3f6')}Place names no longer pile on top of each other, markers stop reshuffling every time you pause, and labels fade out at the planet’s edge.</span>
    </div>
    <p class="muted">The flight snapshot now refreshes every 4 minutes instead of waiting for GitHub’s unreliable 10-minute schedule.</p>
    <h4>From v1.9 — planes that glide, airport boards, flight search and shareable links</h4>
    <div class="newlist">
      <span>${g('plane', '#8ecbff')}Planes now glide smoothly along their heading between updates instead of jumping every few seconds.</span>
      <span>${g('pin', '#b7c8d6')}Click an airport for its <b>arrivals, departures and planes on the ground</b> right now, with landing estimates.</span>
      <span>${g('eye', '#e3b55b')}Press <kbd>Ctrl</kbd>+<kbd>K</kbd> and type a callsign (BAW12), an airline prefix (UAL for every United flight), a registration or an aircraft type (A388).</span>
      <span>${g('ix', '#7ed6c4')}<b>Copy a link</b> from any card: it opens the same view, layers and selected item for whoever you send it to.</span>
    </div>
    <p class="muted">Flights on the website come from a snapshot GitHub Actions takes every 10 minutes with an OpenSky API login, about 9,600 aircraft worldwide.</p>
    <h4>From v1.8 — every marker is now the shape of what it is</h4>
    <p class="sub">No more identical bubbles: a wildfire is a flame, an earthquake a seismogram, a ship a ship. Bigger quakes and bigger power stations get bigger symbols.</p>
    <div class="newlist">
      <span>${g('flame', '#ff8a4c')}Wildfire</span><span>${g('quake', '#f79d5c')}Earthquake</span><span>${g('storm', '#9fc3e6')}Tropical storm</span><span>${g('volcano', '#ff6f61')}Volcano</span>
      <span>${g('ship', '#4aa3ff')}Cargo ship</span><span>${g('tanker', '#4aa3ff')}Tanker</span><span>${g('ferry', '#4aa3ff')}Ferry</span><span>${g('sailboat', '#4aa3ff')}Sailing boat</span>
      <span>${g('nuclear', '#9ff0c9')}Nuclear plant</span><span>${g('wind', '#d9f2ff')}Wind farm</span><span>${g('solar', '#ffe066')}Solar farm</span><span>${g('hydro', '#4aa3ff')}Hydro dam</span>
      <span>${g('camera', '#7ed6c4')}Traffic camera</span><span>${g('alpr', '#f07a63')}Plate reader</span><span>${g('car', '#ffd37a')}Vehicle crime</span><span>${g('rocket', '#ff9e5e')}Rocket launch</span>
    </div>
    <p class="muted">Each layer now has a key of its symbols: click one (in the layer list or in Learn) to hide or show that kind, for example only wildfires, or no thefts. Click a “+N” badge to zoom into a cluster. Symbols also appear in hover cards, field notes and the Live feed.</p>
    <h4>From v1.7 — live flights everywhere, a smoother globe, and the Moon</h4>
    <p class="sub">Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (or the ⌘K button at the top) to find anything, then try these:</p>
    <div class="starts">
      <button class="tour-card" data-start="flights"><b>✈ Live flights that actually load</b><span>Browsers block flight trackers, so the website now reads a worldwide snapshot refreshed every 10 minutes and moves each plane forward along its heading. The desktop app reads them live.</span></button>
      <button class="tour-card" data-start="board"><b>▦ Flights board</b><span>How many planes are up, height bands, the fastest (jet-stream riders), the highest, and any emergency squawks. Click one to open its seatback view.</span></button>
      <button class="tour-card" data-start="ride"><b>🛰 Ride along with the ISS</b><span>The camera follows the space station at 27,600 km/h, telling you which country or ocean it is over and whether it is day or night below.</span></button>
      <button class="tour-card" data-start="moon"><b>🌔 Moon and tides</b><span>Where the Moon is overhead right now, its phase, the next full moon, and the two tidal bulges.</span></button>
      <button class="tour-card" data-start="palette"><b>⌘ Command palette and saved views</b><span>Every layer, preset, tour, base map, 2,500 cities and your own bookmarked views, one keystroke away.</span></button>
    </div>
    <p class="muted">Faster too: the globe stops redrawing when nothing moves (dropping to 5 frames a second while still, full speed the moment you touch it), shaders no longer block start-up, and every layer now shows in plain words where its data came from.</p>
    <h4>From v1.6 — time and connections</h4>
    <p class="sub">Click the clock at the bottom for the time machine, press C to trace any place, and look for these:</p>
    <div class="starts">
      <button class="tour-card" data-start="pur"><b>☁ Crop dusting in California</b><span>Pesticides sprayed from the air, square mile by square mile, from the state’s own use reports.</span></button>
      <button class="tour-card" data-start="history"><b>⏪ Replay the last two weeks</b><span>Every aircraft, ship and disaster alert, hour by hour, with a slider and a Play button. Day and night follow the replayed hour.</span></button>
      <button class="tour-card" data-start="replay"><b>⏱ Replay a week of earthquakes</b><span>The time machine runs the planet at one hour per second — the Sun, satellites and the ISS move with it.</span></button>
      <button class="tour-card" data-start="trace"><b>⌁ Trace how a place is connected</b><span>Internet exchanges, undersea cables to every coast they reach, power, airport, cameras, and beams to the satellites overhead.</span></button>
      <button class="tour-card" data-start="launches"><b>🚀 Rocket launches</b><span>The next 25 launches worldwide with countdowns and live webcasts.</span></button>
      <button class="tour-card" data-start="wind"><b>≋ Wind and temperature now</b><span>Thousands of streaks drifting with the real wind over a temperature map.</span></button>
      <button class="tour-card" data-start="alerts"><b>⚠ Disaster alerts</b><span>United Nations–EU GDACS orange and red alerts.</span></button>
    </div>
    <p class="muted">Pins now sit on the ground and stay clickable all the way down to street level, and the one you clicked stays pinned.</p>
    <h4>From v1.5 — faster, smoother, more detail</h4>
    <p class="sub">v1.5 rebuilds how markers are drawn: one draw call for every column, pins and names as cached sprites, map-style decluttering with “+N” cluster badges, label cards on the nearest pins, hover cards everywhere, work split into small slices so the page never freezes, and an automatic quality governor (bottom right, with a live frame-rate meter).</p>
    <h4>From v1.4 — the connected planet</h4>
    <p class="sub">v1.4 added the Overwatch HUD, NASA satellite overlays, power plants, internet buildings, live radio receivers and ships.</p>
    <div class="starts">
      <button class="tour-card" data-start="hud"><b>◎ Overwatch HUD + Area scan</b><span>A heads-up display over the globe; press S to scan everything around the crosshair — flights, satellites overhead, cameras, networks, power, weather.</span></button>
      <button class="tour-card" data-start="rain"><b>☂ Rain falling right now</b><span>NASA’s 30-minute global precipitation wrapped around the globe. Also clouds, fires, night lights, ocean temperature, smoke, snow.</span></button>
      <button class="tour-card" data-start="connected"><b>⌁ The connected planet</b><span>Cables, internet exchanges, 10,700 power plants, flights and ships in one view.</span></button>
      <button class="tour-card" data-start="radio"><b>📻 Listen live</b><span>Public shortwave receivers around the world — click one and tune the radio from that spot.</span></button>
      <button class="tour-card" data-start="ships"><b>⚓ Live ships</b><span>Ships broadcasting AIS (Automatic Identification System), worldwide when a key is set, otherwise the Baltic.</span></button>
    </div>
    <h4>From v1.3</h4>
    <p class="sub">Look for the <em class="new">new</em> tags in Layers, the red Live ticker at the top, and these one-click starts:</p>
    <div class="starts">
      <button class="tour-card" data-start="flights"><b>✈ Every flight in the sky</b><span>Live plane pointers on their real headings. Click one for the seatback flight view.</span></button>
      <button class="tour-card" data-start="cams"><b>📹 Live cameras, Los Angeles</b><span>Thousands of traffic cameras worldwide, with a camera wall.</span></button>
      <button class="tour-card" data-start="news"><b>News pins</b><span>Places in the news in the last 24 hours, with headlines.</span></button>
      <button class="tour-card" data-start="crime"><b>▣ Crime map, Chicago</b><span>Official incident reports as 3D hexagon columns and pins.</span></button>
      <button class="tour-card" data-start="live"><b>Live tour</b><span>Sit back while the globe flies from event to event.</span></button>
    </div>
    <h4>Also new</h4><p>An <b>Apply</b> button for layer changes, quick presets, live counts next to every layer, flight emergency alerts, licence-plate readers, city names, airports, and navigation that slows down as you zoom in.</p>`, 'whatsnew');
  titleIn(document.querySelector('#notes-body > h3')); // v2.66 the title rises letter by letter (motion.js)
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-start]'); if (!b) return;
  const k = b.dataset.start;
  const setLayers = (ids) => { state.pending.clear(); for (const l of LAYERS) if (ids.includes(l.id) !== state.on.has(l.id)) state.pending.set(l.id, ids.includes(l.id)); applyPending(); };
  if (k === 'replay') replayQuakes();
  if (k === 'trace') { setMode('trace'); tracer.trace(33.74, -118.29); }
  if (k === 'launches') { setLayers(['sun', 'borders', 'cities', 'launches', 'stations']); globe.pointOfView({ lat: 28, lng: -60, altitude: 2.2 }, 1800); showLearn('launches'); }
  if (k === 'wind') { setLayers(['sun', 'borders', 'cities', 'wind']); globe.pointOfView({ lat: 20, lng: -40, altitude: 2.3 }, 1800); showLearn('wind'); }
  if (k === 'alerts') { setLayers(['sun', 'borders', 'cities', 'alerts', 'quakes']); globe.pointOfView({ lat: 15, lng: 100, altitude: 2.3 }, 1800); showLearn('alerts'); }
  if (k === 'hud') { setLook('hud'); globe.pointOfView({ lat: 34.05, lng: -118.25, altitude: 0.12 }, 1800); setTimeout(() => hud.scan(), 2400); }
  if (k === 'rain') { state.opts.overlay.kind = 'rain'; delete state.data.overlay; setLayers(['sun', 'borders', 'cities', 'overlay']); globe.pointOfView({ lat: 10, lng: 110, altitude: 2.4 }, 1800); showLearn('overlay'); }
  if (k === 'connected') { preset(0); globe.pointOfView({ lat: 45, lng: 5, altitude: 1.4 }, 1800); }
  if (k === 'radio') { setLayers(['sun', 'borders', 'cities', 'radio']); globe.pointOfView({ lat: 45, lng: -20, altitude: 2 }, 1800); showLearn('radio'); }
  if (k === 'pur') { setLayers(['sun', 'borders', 'cities', 'pur']); globe.pointOfView({ lat: 36.6, lng: -120.2, altitude: 0.35 }, 1800); showLearn('pur'); }
  if (k === 'history') { setLayers(['sun', 'borders', 'cities', 'replay']); globe.pointOfView({ lat: 45, lng: -30, altitude: 2.4 }, 1800); showLearn('replay'); }
  if (k === 'ships') { setLayers(['borders', 'cities', 'ships']); globe.pointOfView({ lat: 59.8, lng: 24.5, altitude: 0.25 }, 1800); showLearn('ships'); }
  if (k === 'flights') { setLayers(['sun', 'borders', 'cities', 'aircraft', 'airports']); globe.pointOfView({ lat: 38, lng: -95, altitude: 1.3 }, 1800); showLearn('aircraft'); }
  if (k === 'cams') { setLayers(['borders', 'cities', 'cameras', 'alpr']); globe.pointOfView({ lat: 34.05, lng: -118.25, altitude: 0.05 }, 2000); showLearn('cameras'); setTimeout(() => api.openWall(), 3500); }
  if (k === 'news') { setLayers(['sun', 'borders', 'cities', 'news']); globe.pointOfView({ lat: 25, lng: 20, altitude: 2.3 }, 1800); showLearn('news'); }
  if (k === 'crime') { setLayers(['borders', 'cities', 'crime']); globe.pointOfView({ lat: 41.88, lng: -87.66, altitude: 0.03 }, 2000); setTimeout(() => showLearn('crime'), 2600); }
  if (k === 'board') { if (!state.on.has('aircraft')) setLayers([...state.on, 'aircraft']); setTimeout(() => extras.flightsBoard(), state.data.aircraft ? 0 : 4000); }
  if (k === 'ride') { if (!state.on.has('stations')) setLayers([...state.on, 'stations']); setTimeout(() => extras.ride(true), state.data.stations ? 0 : 2500); }
  if (k === 'moon') { setLayers(['sun', 'borders', 'cities', 'moon']); const m = astro.moonState(clock.date()); globe.pointOfView({ lat: m.lat, lng: m.lng, altitude: 2.4 }, 1800); showLearn('moon'); }
  if (k === 'palette') extras.open();
  if (k === 'live') { setLayers(['sun', 'borders', 'cities', 'quakes', 'events', 'news', 'aircraft']); setTimeout(() => document.querySelector('[data-livetour]')?.click() ?? live.openFeed(), 300); live.openFeed(); }
});
function welcome() {
  openNotes('Welcome', `<h3>A living Earth to explore</h3>
    <p>Drag to spin the globe and scroll or pinch to zoom — all the way down to streets, using satellite tiles once you get close. Click anything to open its field notes; click empty ground for the weather and the nearest plate boundary; click a country for its fact card.</p>
    <p>New here? Start with a short guided tour.</p>
    ${TOURS.slice(0, 3).map((t) => `<button class="tour-card" data-tour="${t.id}"><b>${esc(t.title)}</b><span>${esc(t.blurb)}</span></button>`).join('')}
    <p class="muted">Built on <a href="https://github.com/koala73/worldmonitor" target="_blank" rel="noopener">World Monitor</a> by Elie Habib. Every source is listed under About.</p>`);
}
const params = new URLSearchParams(location.search);
if (params.get('tour')) { setMode('tours'); startTour(params.get('tour')); }
if (params.get('mode')) setMode(params.get('mode'));
// v2.91 ?tool=<id> (toolreg.js: nuke, asteroid, outbreak, firemap, clock…) opens that tool once the globe is up; with a
// place in the link (#@lat,lng,alt) a nuclear blast or an asteroid aims at the middle of that view
if (toolLink) {
  const u = new URL(location.href); u.searchParams.delete('tool'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  const t = toolFor(toolLink);
  if (t) setTimeout(() => { runTool(t.id); if ((t.id === 'nuke' || t.id === 'asteroid') && location.hash.includes('@')) { let n = 0; const aim = () => { const b = document.querySelector('[data-im-here]'); if (b) b.click(); else if (n++ < 40) setTimeout(aim, 250); }; aim(); } }, 900);
}
// v2.60 ?where=1 opens Where was this?; ?where=file picks up the file the home page handed over; ?where=<example> opens that example
if (params.get('where')) {
  const w = params.get('where'); const u = new URL(location.href); u.searchParams.delete('where'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  if (w === 'file') takeHandoff().then((f) => (f ? openWhereWithFile(api, f) : openWhereWas(api)));
  else if (/^[a-z0-9-]{1,40}$/.test(w) && w !== '1') openWhereExample(api, w); else openWhereWas(api);
}
setLook(params.get('look') ?? 'normal');
if (window.__TAURI_INTERNALS__) {
  document.body.classList.add('desktop');
  // Desktop app: send outside links to the system browser instead of a dead new-window request.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="http"]');
    if (a && new URL(a.href).origin !== location.origin) { e.preventDefault(); window.__TAURI_INTERNALS__.invoke('plugin:opener|open_url', { url: a.href }); }
  });
}
window.gia = { companyJetsLoad: () => cjLoad() /* v2.84 */, boot, pegman, cleanView, farEarth: () => !!state.farEarth, openDropIn, motion: { stats: () => motionStats(), level: () => motionLevel(), set: (l) => setMotion(l) }, fit: { to: (ref, shape, at) => fitTo(ref, shape, at), pick: (ref, shape, at) => pickSelect(ref, shape, at), last: () => fitClick.last, get on() { return fitClick.on; } }, nasaMedia: () => nasaMedia, crumbs, scenes, sunclock, cosmos, layerManifest, loadPlugins, applyEdition, health, watch, updates, planeCounts, lightCount, gov: () => gov, extras: () => extras, tracer: () => tracer, markers, pickAt: (x, y) => pickAt(x, y), live, applyPending, preset, VERSION, globe, state, setBase, toggleLayer, startTour, setMode, select, closeup: () => closeup, tilt: (d) => setTilt(d).then((t) => t.effective()), tilter: () => tilter, gev: () => gev, tracker: () => tracker, analyst: () => analyst, view: () => viewOf(state.pov), openHill: () => openHill(), showLearn, surfaceClick, countryAt, setLook, refreshLayer, flightState, clock, earthfx: () => earthfx, holo: () => holo, city: () => city }; // for tinkering in the console

// Fewer words on screen: long explanatory lines in the section drawer fold to one line ending in "…"; click or
// press Enter on one to read it all. Short notes and status lines are left as they are.
{
  const fold = (root) => root.querySelectorAll('.sect-body p.muted:not([data-fold]), .sect-body > p:not([class]):not([data-fold])').forEach((p) => {
    p.dataset.fold = '';
    if (p.textContent.trim().length < 110 || p.querySelector('input, button, select')) return;
    p.classList.add('fold'); p.tabIndex = 0; p.setAttribute('role', 'button'); p.setAttribute('aria-expanded', 'false'); p.title = 'Show the full text';
  });
  const toggle = (e) => {
    const p = e.target.closest('.fold'); if (!p || e.target.closest('a')) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); const open = p.getAttribute('aria-expanded') !== 'true'; p.setAttribute('aria-expanded', String(open)); p.title = open ? '' : 'Show the full text';
  };
  const drawer = $('#layers');
  drawer.addEventListener('click', toggle); drawer.addEventListener('keydown', toggle);
  $('#notes').addEventListener('click', toggle); $('#notes').addEventListener('keydown', toggle); // item cards fold their long text too
  fold(drawer); new MutationObserver(() => fold(drawer)).observe(drawer, { childList: true, subtree: true });
}
