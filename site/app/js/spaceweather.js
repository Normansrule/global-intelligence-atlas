// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.88 Space weather now: NOAA's space weather scales (radio blackouts R, solar radiation
// storms S, geomagnetic storms G) for today and the next three days, the solar wind arriving at the L1 point, the
// Sun's X-ray brightness (solar flares) and the planetary K-index, all from the NOAA Space Weather Prediction Center
// (SWPC), with no key. On the globe: the sunlit side where a flare is blacking out shortwave (HF) radio, darkest
// where the Sun is high, and the polar caps where a radiation storm absorbs HF radio (polar cap absorption).
// SWPC changed several JSON formats in 2026 (SCN 26-21): K-index rows became objects and values became numbers, so
// every reader below accepts both the old "first row holds the keys" tables and the new objects.
import { THREE } from '../vendor/vendor.min.mjs';
import { getFeed } from './feeds.js';
import { subsolarPoint } from './astro.js';
import { URLS, GEOMAG_N, GEOMAG_S, flareClass, radioLevel, stormLevel, readScales, readWind, readXray, readKp } from './spaceweathermath.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tip = (t, s = '') => `<div class="tip"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}</div>`;
const D = Math.PI / 180;
export * from './spaceweathermath.js';

// ------------------------------------------------------------------ shapes on the globe
/** Angular distance in degrees between two points. */
export const arcDeg = (a, b) => { const c = Math.sin(a[0] * D) * Math.sin(b[0] * D) + Math.cos(a[0] * D) * Math.cos(b[0] * D) * Math.cos((a[1] - b[1]) * D); return Math.acos(Math.max(-1, Math.min(1, c))) / D; };
export const LEVEL_COLOUR = ['#7fb7a4', '#f2d46b', '#f5a45b', '#ef7a52', '#e0496a', '#b23a8f'];
export const LEVEL_WORD = ['none', 'minor', 'moderate', 'strong', 'severe', 'extreme'];

// ------------------------------------------------------------------ the card
function spark(rows, key, { w = 300, h = 54, zero = false, colour = '#e3b55b', unit = '' } = {}) {
  const pts = rows.filter((r) => r[key] != null); if (pts.length < 2) return '<p class="muted">No recent readings.</p>';
  const t0 = +pts[0].t; const t1 = +pts.at(-1).t || t0 + 1; let lo = Math.min(...pts.map((r) => r[key])); let hi = Math.max(...pts.map((r) => r[key]));
  if (zero) { const m = Math.max(Math.abs(lo), Math.abs(hi), 5); lo = -m; hi = m; } if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  const X = (t) => 2 + ((t - t0) / (t1 - t0)) * (w - 4); const Y = (v) => 4 + (1 - (v - lo) / (hi - lo)) * (h - 8);
  const d = pts.map((r, i) => `${i ? 'L' : 'M'}${X(+r.t).toFixed(1)},${Y(r[key]).toFixed(1)}`).join('');
  return `<svg class="sw-spark" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(key)} over the last day">
    ${zero ? `<line x1="0" x2="${w}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="sw-zero"/>` : ''}<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.4"/>
    <text x="4" y="10">${Math.round(hi).toLocaleString()}${unit}</text><text x="4" y="${h - 2}">${Math.round(lo).toLocaleString()}${unit}</text></svg>`;
}
const badge = (L, lv, text) => `<div class="sw-badge" style="--c:${LEVEL_COLOUR[lv]}"><b>${L}${lv}</b><span>${esc(text || LEVEL_WORD[lv])}</span></div>`;
const ago = (t) => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

/** What the readings mean in plain words, the most serious first. */
export function plainWords(s) {
  const out = []; const R = s.R ?? 0; const S = s.S ?? 0; const G = s.G ?? 0;
  if (R >= 3) out.push('Shortwave radio is blacked out across much of the sunlit side for up to an hour or more; aviation and ship radio switch to satellite links.');
  else if (R >= 1) out.push('Shortwave radio fades on the sunlit side for minutes to tens of minutes; low-frequency navigation signals can drift.');
  if (S >= 1) out.push(`Energetic protons are reaching the Earth: shortwave radio is absorbed over the polar caps${S >= 3 ? ', polar flights are rerouted and astronauts shelter' : ''}.`);
  if (G >= 3) out.push('A strong geomagnetic storm: power grids correct voltages, satellite positioning (GPS) is less accurate, and the aurora can be seen far from the poles.');
  else if (G >= 1) out.push('A geomagnetic storm: the aurora reaches further from the poles than usual and power grids see small fluctuations.');
  if (!out.length) out.push('Quiet: no radio blackouts, radiation storms or geomagnetic storms right now.');
  return out;
}
export function cardHtml(d) {
  const fx = d.xray?.last?.f; const { R, S, G } = levels(d);
  const v = d.wind?.last; const b = d.wind?.lastMag;
  const south = b?.bz != null && b.bz < -5;
  const rows = [
    ['Solar wind', v ? `${Math.round(v.v).toLocaleString()} km/s${v.n != null ? `, ${v.n.toFixed(1)} protons/cm³` : ''} (${ago(v.t)})` : '—'],
    ['Magnetic field, north–south (Bz)', b ? `${b.bz.toFixed(1)} nT${south ? ', southward: opens the Earth’s field to the solar wind' : ''}` : '—'],
    ['Sun’s X-rays now', fx ? `${flareClass(fx)} (${ago(d.xray.last.t)})` : '—'],
    ['Biggest flare in the last day', d.xray?.peak ? `${flareClass(d.xray.peak.f)} at ${d.xray.peak.t.toISOString().slice(11, 16)} UTC` : '—'],
    ['Planetary K-index', d.kp?.last ? `${d.kp.last.kp.toFixed(2)} (highest in 24 h: ${d.kp.max24.toFixed(2)})` : '—'],
  ];
  const outlook = (d.scales?.days ?? []).map((x) => `<tr><th scope="row">${esc(x.date ?? '')}</th><td>${x.minor != null ? `${x.minor} %` : '—'}</td><td>${x.major != null ? `${x.major} %` : '—'}</td><td>${x.sProb != null ? `${x.sProb} %` : '—'}</td><td>${badge('G', x.G, '')}</td></tr>`).join('');
  return `<div class="sw">
    <div class="sw-badges">${badge('R', R, 'Radio blackouts')}${badge('S', S, 'Radiation storm')}${badge('G', G, 'Geomagnetic storm')}</div>
    <ul class="sw-plain">${plainWords({ R, S, G }).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <dl class="rows">${rows.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl>
    <h4>Solar wind speed, last day</h4>${spark(d.wind?.w ?? [], 'v', { unit: ' km/s' })}
    <h4>Bz, last day (below the line = southward)</h4>${spark(d.wind?.m ?? [], 'bz', { zero: true, colour: '#7fc1e0', unit: ' nT' })}
    ${outlook ? `<h4>The next three days (NOAA)</h4><table class="sw-out"><thead><tr><th scope="col">Day</th><th scope="col">Minor blackout</th><th scope="col">Major blackout</th><th scope="col">Radiation storm</th><th scope="col">Geomagnetic</th></tr></thead><tbody>${outlook}</tbody></table>` : ''}
    <p class="muted">NOAA Space Weather Prediction Center: scales, real-time solar wind at L1 (about 1.5 million km towards the Sun, roughly 30 to 60 minutes ahead of the Earth), GOES X-ray sensor, planetary K-index. Levels shown are the higher of NOAA’s current scale and what the latest readings give.</p>
  </div>`;
}

// ------------------------------------------------------------------ the layer
/** R, S and G levels now: the higher of NOAA’s scale and the latest readings. */
export function levels(d) {
  const sc = d.scales?.now ?? {};
  return { R: Math.max(sc.R ?? 0, radioLevel(d.xray?.last?.f ?? 0)), S: sc.S ?? 0, G: Math.max(sc.G ?? 0, stormLevel(d.kp?.last?.kp)) };
}
/** A point on the globe as a unit vector, in three-globe's axes (y up through the North Pole, z through 0° E). */
const unit = (lat, lng) => new THREE.Vector3(Math.cos(lat * D) * Math.sin(lng * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lng * D));
/**
 * One transparent shell just above the ground, shaded on the GPU: the sunlit side for a radio blackout (stronger
 * where the Sun is higher, fading out at the day–night line) and the caps within 30° of the geomagnetic poles for a
 * radiation storm.
 */
let shell = null;
function shadeMesh() {
  if (shell) return shell;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uSun: { value: new THREE.Vector3(0, 0, 1) }, uN: { value: unit(...GEOMAG_N) }, uS: { value: unit(...GEOMAG_S) }, uDayA: { value: 0 }, uCapA: { value: 0 }, uDayC: { value: new THREE.Color('#f5a45b') }, uCapC: { value: new THREE.Color('#f2d46b') } },
    vertexShader: 'varying vec3 vN; void main() { vN = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun, uN, uS, uDayC, uCapC; uniform float uDayA, uCapA; varying vec3 vN;
      void main() {
        float mu = dot(vN, uSun);
        float day = uDayA * smoothstep(0.0, 0.12, mu) * (0.45 + 0.55 * mu);
        float cap = uCapA * max(smoothstep(0.84, 0.88, dot(vN, uN)), smoothstep(0.84, 0.88, dot(vN, uS)));
        float a = day + cap * (1.0 - day);
        if (a < 0.004) discard;
        vec3 c = (uDayC * day + uCapC * cap) / max(day + cap, 1e-4);
        gl_FragColor = vec4(c, a);
      }`,
  });
  const obj = new THREE.Mesh(new THREE.SphereGeometry(100.35, 128, 64), mat); obj.name = 'spacewx-shade'; obj.renderOrder = 2; obj.raycast = () => {};
  shell = { obj }; return shell;
}
export const spaceWeatherLayer = {
  id: 'spacewx', group: 'live', label: 'Space weather now', swatch: '#f2d46b', on: false, refresh: 5 * 60_000, timeDriven: true,
  sources: ['swpc', 'swpcscales', 'swpcrtsw', 'goesxray'],
  async load() {
    const get = (k) => getFeed('swpc', URLS[k], { ttl: 4 * 60_000 }).catch(() => null);
    const [scales, wind, mag, xray, kp] = await Promise.all(['scales', 'wind', 'mag', 'xray', 'kp'].map(get));
    if (!scales && !wind && !xray && !kp) throw new Error('NOAA’s space weather feeds did not answer');
    return { scales: readScales(scales), wind: readWind(wind, mag), xray: readXray(xray), kp: readKp(kp), at: Date.now() };
  },
  channels(d, ctx) {
    const { R, S } = levels(d); const now = ctx?.now ?? new Date();
    const s = subsolarPoint(now); const ref = { layer: 'spacewx', d };
    if (!R && !S) return { custom: [], points: [] };
    const mesh = shadeMesh(); const u = mesh.obj.material.uniforms;
    u.uSun.value.copy(unit(s.lat, s.lng)); u.uDayA.value = R ? 0.16 + R * 0.05 : 0; u.uCapA.value = S ? 0.16 + S * 0.05 : 0;
    u.uDayC.value.set(LEVEL_COLOUR[R]); u.uCapC.value.set(LEVEL_COLOUR[S]);
    const points = R ? [{ lat: s.lat, lng: s.lng, alt: 0.04, r: 0.45, color: LEVEL_COLOUR[R], label: `Radio blackout R${R}`, tip: tip(`Radio blackout R${R} (${LEVEL_WORD[R]})`, `shortwave radio fades on the sunlit side · X-rays ${flareClass(d.xray?.last?.f)}`), ref }] : [];
    return { custom: [mesh], points };
  },
  describe(d) {
    const { R, S, G } = levels(d);
    return { title: 'Space weather now', sub: `R${R} · S${S} · G${G}`, html: cardHtml(d) };
  },
  describeLayer(d) {
    const { R, S, G } = levels(d);
    return { rows: [['Now', `R${R} radio blackouts · S${S} radiation storm · G${G} geomagnetic storm`], ['Solar wind', d.wind?.last ? `${Math.round(d.wind.last.v)} km/s` : '—'], ['Sun’s X-rays', flareClass(d.xray?.last?.f)]] };
  },
  learn: {
    what: 'The Sun’s weather as it reaches the Earth, on NOAA’s three scales: radio blackouts (R, from solar flares), solar radiation storms (S, from energetic protons) and geomagnetic storms (G, from the solar wind shaking the Earth’s magnetic field), each from 1 (minor) to 5 (extreme). During a blackout the sunlit side is shaded, darkest where the Sun is high; during a radiation storm the polar caps are.',
    how: 'NOAA’s GOES satellites measure the Sun’s X-rays every minute; the DSCOVR and ACE spacecraft at the L1 point measure the solar wind about 30 to 60 minutes before it reaches the Earth; ground magnetometers give the K-index every three hours. The shaded areas are drawn from the Sun’s position, not from NOAA’s absorption model.',
    try: 'Open the card when the Bz line dips well below zero for hours with a fast solar wind: that is when geomagnetic storms build, and the Aurora forecast layer spreads towards the equator.',
    refs: ['swpc', 'swpcscales', 'swpcrtsw', 'goesxray', 'kp', 'igrf14', 'scn2621'],
  },
};
