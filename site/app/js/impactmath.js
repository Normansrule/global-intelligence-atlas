// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.51: the sums behind the impact simulator (impactsim.js), kept apart from three.js so
// they can be tested on their own. AN EDUCATIONAL SIMULATION: rough, public, textbook scaling laws, not a prediction
// of any real event. Every number and the reasoning behind it is listed in docs/ASSUMPTIONS.md (v2.51).
//   Nuclear: cube-root blast scaling and thermal fluence after Glasstone & Dolan (1977); casualty rates by
//   overpressure band after the Office of Technology Assessment (1979); idealised fallout ellipses in the spirit of
//   Glasstone & Dolan chapter 9.
//   Asteroid: entry, break-up, airburst, crater, fireball, air blast and ground shaking from Collins, Melosh & Marcus
//   (2005), the paper behind Imperial College and Purdue's "Impact: Earth!"; the ocean wave from Ward & Asphaug (2000)
//   style 1/r decay of the rim wave.
// Units: metres, seconds, kilograms and joules unless a name says otherwise (Km, Kt, Mt, Psi).

export const KT = 4.184e12; // joules in one kiloton of TNT
const MT = 1000 * KT;
const PSI = 6894.76; // pascals
const G = 9.81;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ presets (public figures)
/** Nuclear weapons and tests, with their published yields in kilotons. */
export const WEAPONS = [
  { id: 'davy', name: 'Davy Crockett (W54)', kt: 0.02, burst: 'surface', note: 'the smallest US warhead, 1960s' },
  { id: 'littleboy', name: 'Little Boy, Hiroshima 1945', kt: 15, burst: 'air', hob: 600, note: 'burst about 600 m up' },
  { id: 'fatman', name: 'Fat Man, Nagasaki 1945', kt: 21, burst: 'air', hob: 500, note: 'burst about 500 m up' },
  { id: 'w76', name: 'W76-1 submarine warhead', kt: 100, burst: 'air' },
  { id: 'w87', name: 'W87 missile warhead', kt: 300, burst: 'air' },
  { id: 'w88', name: 'W88 submarine warhead', kt: 475, burst: 'air' },
  { id: 'b83', name: 'B83 bomb', kt: 1200, burst: 'air', note: 'the largest US weapon in service' },
  { id: 'bravo', name: 'Castle Bravo test, 1954', kt: 15000, burst: 'surface', note: 'the largest US test, a surface burst' },
  { id: 'tsar', name: 'Tsar Bomba test, 1961', kt: 50000, burst: 'air', hob: 4000, note: 'the largest ever, burst 4 km up' },
];
/** Asteroids and famous impacts. Diameter m, density kg/m³, speed km/s, angle from the horizontal in degrees. */
export const ROCKS = [
  { id: 'chelyabinsk', name: 'Chelyabinsk, Russia 2013', d: 19, rho: 3300, v: 19.2, angle: 18, note: 'burst 30 km up; 1,500 people hurt, mostly by glass' },
  { id: 'tunguska', name: 'Tunguska, Siberia 1908', d: 60, rho: 3000, v: 15, angle: 45, note: 'flattened 2,000 km² of forest' },
  { id: 'barringer', name: 'Meteor Crater, Arizona', d: 50, rho: 7800, v: 12.8, angle: 45, note: 'an iron, about 50,000 years ago' },
  { id: 'apophis', name: 'Apophis, if it hit', d: 340, rho: 3200, v: 12.6, angle: 45, note: 'it will miss: 32,000 km away, 13 April 2029' },
  { id: 'bennu', name: 'Bennu, if it hit', d: 490, rho: 1190, v: 12.7, angle: 45, note: 'a rubble pile; 1 in 2,700 chance in 2182' },
  { id: 'chicxulub', name: 'Chicxulub, 66 million years ago', d: 10000, rho: 2630, v: 20, angle: 60, note: 'ended the age of the dinosaurs' },
];
export const DENSITIES = [['Ice (comet)', 1000], ['Porous rock', 1500], ['Dense rock', 3000], ['Iron', 7800]];

// ------------------------------------------------------------------ shared: air blast
/**
 * Peak overpressure (Pa) at ground range r (m) from an explosion of eKt kilotons, burst at hob metres.
 * Collins et al. (2005) eq. 54: the 1 kt surface-burst curve (Px = 75 kPa at rx = 290 m) scaled by the cube root of
 * the energy. For a burst above the ground we take that curve at the slant distance and multiply it by a ground
 * reflection factor that grows from 1 at the surface to 1.5 at and above the optimum height of burst (about 220 m
 * for 1 kt): an approximation that lands close to Glasstone & Dolan's height-of-burst curves for 5 psi and that
 * gives a few kPa under the Chelyabinsk airburst, as measured.
 */
export function overpressure(r, eKt, hob = 0) {
  const s = Math.cbrt(Math.max(eKt, 1e-9)); const r1 = r / s; const z1 = Math.max(hob, 0) / s;
  const x = Math.max(Math.hypot(r1, z1), 1);
  return ((75000 * 290) / (4 * x)) * (1 + 3 * (290 / x) ** 1.3) * (1 + 0.5 * Math.min(1, z1 / 220));
}
/** Ground range (m) where the overpressure falls to `pa` (0 if it never reaches it). Bisection on a falling curve. */
export function rangeForPressure(pa, eKt, hob = 0) {
  const f = (r) => overpressure(r, eKt, hob) - pa;
  let hi = 1e3 * Math.cbrt(Math.max(eKt, 1e-9)) * 300; if (f(1) < 0) return 0; let lo = 1;
  for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); if (f(m) > 0) lo = m; else hi = m; }
  return lo;
}
/** Peak wind speed (m/s) behind a shock of overpressure p (Pa), Collins et al. (2005) eq. 60. */
export const windBehind = (p) => ((5 * p) / (7 * 101325)) * (340 / Math.sqrt(1 + (6 * p) / (7 * 101325)));

// ------------------------------------------------------------------ nuclear
/** Height (km) of the top of the mushroom cloud: read off Glasstone & Dolan fig. 2.16 and the Tsar Bomba film. */
export function cloudTopKm(kt) {
  const T = [[0.01, 1.0], [1, 4.5], [10, 9.5], [20, 12], [100, 16], [1000, 22], [10000, 35], [50000, 64], [1e6, 90]];
  const x = Math.log10(Math.max(kt, 0.01));
  for (let i = 1; i < T.length; i++) {
    const [a, ya] = T[i - 1]; const [b, yb] = T[i];
    if (x <= Math.log10(b)) { const t = (x - Math.log10(a)) / (Math.log10(b) - Math.log10(a)); return ya + (yb - ya) * t; }
  }
  return 90;
}
/** Optimum height of burst (m) for the 5 psi range: about 220 m × W^(1/3) for W in kt (Glasstone & Dolan fig. 3.73). */
export const optimumHob = (kt) => 220 * Math.cbrt(kt);
/** Ground range (m) of thermal fluence `q` (J/m²) from `kt` with thermal fraction f: Q = f·E·τ/(4πr²), τ = e^(−r/12 km). */
function thermalRange(q, kt, f) {
  const E = kt * KT * f; let r = Math.sqrt(E / (4 * Math.PI * q));
  for (let i = 0; i < 60; i++) r = Math.sqrt((E * Math.exp(-r / 12000)) / (4 * Math.PI * q));
  return r;
}
const ground = (R, h) => (R > h ? Math.sqrt(R * R - h * h) : 0); // ground range under a burst h up
/** Fluence (cal/cm²) for third-degree burns on bare skin, growing slowly with yield (Glasstone & Dolan table 12.17). */
export const thirdDegreeCal = (kt) => 6 * Math.max(kt, 0.01) ** 0.074;

/**
 * Everything for one nuclear burst. o: { kt, burst: 'air' | 'surface', hob (m, air only; default optimum),
 * fission (0..1), windKmh, windFrom (deg, where the wind blows from) }.
 */
export function nukeEffects(o) {
  const kt = Math.max(0.001, +o.kt || 0); const air = o.burst !== 'surface';
  const hob = air ? (o.hob ?? optimumHob(kt)) : 0;
  const fireball = 66 * kt ** 0.4 * (air ? 1 : 1.26); // max radius, m (66 m·W^0.4; a surface burst's is 2^(1/3) larger)
  const fr = air ? 0.35 : 0.18; // share of the energy that leaves as heat (half for a surface burst)
  const q3 = thirdDegreeCal(kt) * 41840; const q1 = (q3 / 41840 / 3) * 41840;
  const rad500 = 700 * kt ** 0.19 * (kt > 5000 ? 0.92 : 1); // 500 rem prompt dose, m (fit to Glasstone ch. 8)
  const rings = [
    { id: 'fireball', label: 'Fireball', km: fireball / 1000, color: '#fff3b0', what: 'Everything inside is vaporised.' },
    { id: 'psi20', label: 'Heavy blast (20 psi)', km: rangeForPressure(20 * PSI, kt, hob) / 1000, color: '#ff4b3e', what: 'Concrete buildings are destroyed; almost no one survives.' },
    { id: 'rad', label: 'Radiation (500 rem)', km: rad500 / 1000, color: '#7dff7a', what: 'Without care, about half the people here die of radiation sickness within weeks.' },
    { id: 'psi5', label: 'Moderate blast (5 psi)', km: rangeForPressure(5 * PSI, kt, hob) / 1000, color: '#ff8a3d', what: 'Most homes collapse; many deaths, injuries are everywhere.' },
    { id: 'thermal', label: 'Third-degree burns', km: ground(thermalRange(q3, kt, fr), hob) / 1000, color: '#ffc14d', what: 'Full-thickness burns on bare skin; clothes and dry wood can catch fire.' },
    { id: 'psi1', label: 'Light blast (1 psi)', km: rangeForPressure(1 * PSI, kt, hob) / 1000, color: '#9fb6c9', what: 'Windows shatter; flying glass injures people.' },
    { id: 'thermal1', label: 'First-degree burns', km: ground(thermalRange(q1, kt, fr), hob) / 1000, color: '#ffe7a3', what: 'Like a bad sunburn on bare skin.' },
  ];
  const crater = air && hob > fireball ? 0 : 20 * Math.cbrt(kt) * 2; // apparent crater diameter in dry soil, m
  const fallout = air && hob > fireball ? [] : falloutPlumes(kt * (o.fission ?? 0.5), o.windKmh ?? 24, o.windFrom ?? 270, fireball / 1000);
  const topKm = cloudTopKm(kt);
  return { kind: 'nuke', kt, joules: kt * KT, air, hob, rings: rings.sort((a, b) => a.km - b.km), crater, fallout, cloud: { topKm, radiusKm: topKm * 0.45 }, hiroshimas: kt / 15 };
}
/**
 * Idealised fallout: three ellipses of the dose rate one hour after the burst (1,000, 100 and 10 rad/h) stretched
 * downwind. Lengths grow with the square root of the fission yield and of the wind speed; widths are a sixth of the
 * length. Illustrative only: real fallout follows the winds at every height, and rain brings it down in hot spots.
 */
export function falloutPlumes(fissionKt, windKmh, windFrom, upwindKm = 1) {
  const mt = Math.max(fissionKt, 0) / 1000; if (mt <= 0) return [];
  const to = (windFrom + 180) % 360; const w = Math.sqrt(Math.max(windKmh, 2) / 24);
  return /** @type {[number, string][]} */ ([[1000, '#b05cff'], [100, '#c98bff'], [10, '#e3c4ff']]).map(([dose, color]) => {
    const len = 160 * Math.sqrt(mt) * w * Math.sqrt(100 / dose);
    return { dose, color, lengthKm: len, widthKm: len / 6, upwindKm: Math.max(upwindKm, len * 0.04), bearing: to, label: `${dose.toLocaleString('en')} rad/h after 1 h` };
  });
}

// ------------------------------------------------------------------ asteroid
/**
 * Everything for one asteroid. o: { d (m), rho (kg/m³), v (km/s), angle (deg from horizontal), water (bool), depth (m) }.
 * Entry after Collins et al. (2005) eqs. 1–20: strength from density, break-up altitude, the pancake spreading to
 * seven times its size, airburst if that happens above the ground.
 */
export function asteroidEffects(o) {
  const L0 = Math.max(0.5, +o.d); const ri = +o.rho || 3000; const v0 = (+o.v || 17) * 1000; const th = Math.min(90, Math.max(5, +o.angle || 45)) * D2R;
  const m = (ri * Math.PI * L0 ** 3) / 6; const E0 = 0.5 * m * v0 ** 2;
  const H = 8000; const rho0 = 1; const CD = 2; const fp = 7;
  const Yi = 10 ** (2.107 + 0.0624 * Math.sqrt(ri));
  const If = (4.07 * CD * H * Yi) / (ri * L0 * v0 ** 2 * Math.sin(th));
  const air = (z) => rho0 * Math.exp(-z / H);
  const vIntact = (z) => v0 * Math.exp((-3 * air(z) * CD * H) / (4 * ri * L0 * Math.sin(th)));
  let breakup = null; let burst = null; let vImpact; let Lground = L0;
  if (If >= 1) vImpact = vIntact(0);
  else {
    const zs = -H * (Math.log(Yi / (rho0 * v0 ** 2)) + 1.308 - 0.314 * If - 1.303 * Math.sqrt(1 - If));
    breakup = Math.max(zs, 0); const vs = vIntact(breakup); const l = L0 * Math.sin(th) * Math.sqrt(ri / (CD * air(breakup)));
    const zb = breakup - 2 * H * Math.log(1 + (l / (2 * H)) * Math.sqrt(fp * fp - 1));
    const Lz = (z) => L0 * Math.sqrt(1 + ((2 * H) / l) ** 2 * (Math.exp((breakup - z) / (2 * H)) - 1) ** 2);
    // velocity after break-up: v(z) = v(z*)·exp(−(3/4)·CD·ρ(z*)/(ρi·L0³·sinθ)·∫_z^z* e^((z*−z')/H)·L(z')² dz')
    const vAfter = (z) => { const n = 400; let s = 0; const dz = (breakup - z) / n; for (let i = 0; i < n; i++) { const zz = z + (i + 0.5) * dz; s += Math.exp((breakup - zz) / H) * Lz(zz) ** 2 * dz; } return vs * Math.exp((-0.75 * CD * air(breakup) * s) / (ri * L0 ** 3 * Math.sin(th))); };
    if (zb > 0) { burst = zb; vImpact = vAfter(zb); } else { vImpact = vAfter(0); Lground = Math.min(Lz(0), L0 * fp); }
  }
  const E = 0.5 * m * vImpact ** 2; // what is left on reaching the ground (or at the burst)
  const Eatm = burst != null ? E0 : E0 - E; const eKt = (burst != null ? E0 : E) / KT;
  const out = { kind: 'rock', joules: E0, kt: E0 / KT, mt: E0 / MT, mass: m, strength: Yi, breakupKm: breakup != null ? breakup / 1000 : null, burstKm: burst != null ? burst / 1000 : null, impactKms: vImpact / 1000, groundJoules: burst != null ? 0 : E, lostToAir: Eatm, hiroshimas: E0 / KT / 15, everyYears: 109 * Math.max(E0 / MT, 1e-6) ** 0.78 };
  // ---- crater (only if something reaches the ground)
  let crater = null; let tsunami = null;
  if (burst == null) {
    const water = !!o.water; const depth = water ? Math.max(0, +o.depth || 3700) : 0;
    let v = vImpact; const rt = 2500; // target rock density
    if (water) {
      const tcw = 1.365 * (ri / 1000) ** (1 / 3) * L0 ** 0.78 * v ** 0.44 * G ** -0.22 * Math.sin(th) ** (1 / 3); // transient cavity in the water, m
      v = v * Math.exp((-3 * 1000 * 0.877 * depth) / (2 * ri * L0 * Math.sin(th))); // slowed on the way to the sea floor (CD 0.877 in water)
      const rimWave = Math.min(tcw / 14, depth); const rimR = tcw * 0.75;
      tsunami = { cavityM: tcw, rimWaveM: rimWave, at: (km) => Math.max(0, rimWave * Math.min(1, rimR / (km * 1000))) };
    }
    const Dtc = 1.161 * (ri / rt) ** (1 / 3) * L0 ** 0.78 * v ** 0.44 * G ** -0.22 * Math.sin(th) ** (1 / 3);
    const simple = Dtc < 2560;
    const Dfr = simple ? 1.25 * Dtc : (1.17 * Dtc ** 1.13) / 3200 ** 0.13;
    const depthFr = simple ? 0.2 * Dfr : 400 * (Dfr / 1000) ** 0.3; // simple craters are about a fifth as deep as wide; complex: 0.4·D^0.3 km
    crater = (!water || Dtc > depth * 0.5) && v > 500 ? { diameter: Dfr, depth: depthFr, simple, transient: Dtc } : null;
    out.magnitude = 0.67 * Math.log10(E) - 5.87;
  }
  // ---- fireball and heat (Collins eqs. 32–41; needs a fast enough body to make a fireball at all)
  const Eh = burst != null ? E0 : E; const fireR = 0.002 * Math.cbrt(Eh);
  const eta = 3e-3; const scale = Math.max(Eh / MT, 1e-6) ** (1 / 6);
  const heatR = (mj) => { const R = Math.sqrt((eta * Eh) / (2 * Math.PI * mj * 1e6 * scale)); const h = burst ?? 0; return R > h ? Math.sqrt(R * R - h * h) : 0; }; // ground range under a burst h up
  const hot = v0 >= 15000;
  // ---- air blast at the ground
  const blastKt = eKt; const hob = burst ?? 0;
  const rings = [
    ...(crater ? [{ id: 'crater', label: 'Crater', km: crater.diameter / 2000, color: '#5b4636', what: `A crater ${fmtLen(crater.diameter)} wide and ${fmtLen(crater.depth)} deep.` }] : []),
    ...(burst == null || burst < fireR ? [{ id: 'fireball', label: 'Fireball', km: fireR / 1000, color: '#fff3b0', what: 'Vaporised rock and air hotter than the Sun’s surface.' }] : []),
    { id: 'psi20', label: 'Heavy blast (20 psi)', km: rangeForPressure(20 * PSI, blastKt, hob) / 1000, color: '#ff4b3e', what: 'Concrete buildings are destroyed.' },
    { id: 'psi5', label: 'Moderate blast (5 psi)', km: rangeForPressure(5 * PSI, blastKt, hob) / 1000, color: '#ff8a3d', what: 'Most homes collapse; forests are flattened.' },
    ...(hot ? [{ id: 'thermal', label: 'Third-degree burns', km: heatR(0.42) / 1000, color: '#ffc14d', what: 'Burns through the skin; trees and grass catch fire.' }] : []),
    { id: 'psi1', label: 'Light blast (1 psi)', km: rangeForPressure(1 * PSI, blastKt, hob) / 1000, color: '#9fb6c9', what: 'Windows shatter.' },
    { id: 'glass', label: 'Some windows break', km: rangeForPressure(0.25 * PSI, blastKt, hob) / 1000, color: '#c9d6e3', what: 'A sharp bang; weaker windows break and flying glass cuts people near them, as at Chelyabinsk in 2013.' },
  ].filter((r) => r.km > 0.0005);
  if (tsunami) for (const km of [100, 1000]) out[`wave${km}`] = tsunami.at(km);
  return { ...out, crater, tsunami, rings: rings.sort((a, b) => a.km - b.km) };
}

// ------------------------------------------------------------------ people
/**
 * Rough casualty estimate. fx: the effects above; cities: rows of [name, lat, lng, pop]. Each city's people are
 * spread around its centre with Clark's (1951) exponential fall-off (15,000 per km² in the middle, so the spread
 * grows with the population), and the people under the damage are counted on a polar grid around ground zero.
 * Rates by overpressure band after OTA (1979): above 12 psi 98 % dead; 5–12 psi 50 % dead, 40 % hurt; 2–5 psi 5 %
 * dead, 45 % hurt; 1–2 psi 25 % hurt (and for asteroids 0.2 % hurt by glass down to 0.25 psi, matched loosely to Chelyabinsk); third-degree burns beyond 5 psi add 10 % dead and 25 % hurt of those left.
 * People outside the cities in the list (Natural Earth's larger places) are not counted.
 */
export function casualties(lat, lng, fx, cities) {
  const kt = fx.kind === 'rock' ? (fx.burstKm != null ? fx.kt : fx.groundJoules / KT) : fx.kt; const hob = fx.kind === 'rock' ? (fx.burstKm ?? 0) * 1000 : fx.hob;
  const r12 = rangeForPressure(12 * PSI, kt, hob) / 1000; const r5 = rangeForPressure(5 * PSI, kt, hob) / 1000;
  const r2 = rangeForPressure(2 * PSI, kt, hob) / 1000; const r1 = rangeForPressure(1 * PSI, kt, hob) / 1000;
  const rth = fx.rings.find((r) => r.id === 'thermal')?.km ?? 0;
  const rg = fx.kind === 'rock' ? rangeForPressure(0.25 * PSI, kt, hob) / 1000 : 0; // asteroids: flying glass well beyond 1 psi (Chelyabinsk)
  const reach = Math.min(Math.max(r1, rth, rg), 15000);
  const near = [];
  for (const c of cities) { const [name, cl, cg, pop] = c; if (!(pop > 0)) continue; const b = Math.sqrt(pop / (2 * Math.PI * 15000)); const dc = gcKm(lat, lng, cl, cg); if (dc - 8 * b <= reach) near.push({ name, cl, cg, b, dc, pop, k: pop / (2 * Math.PI * b * b), dead: 0, hurt: 0, point: false }); }
  let dead = 0; let hurt = 0; let people = 0;
  const NR = 60; const NA = 36;
  const rate = (d) => {
    let pd = 0; let ph = 0;
    if (d < r12) pd = 0.98; else if (d < r5) { pd = 0.5; ph = 0.4; } else if (d < r2) { pd = 0.05; ph = 0.45; } else if (d < r1) ph = 0.25; else if (d < rg) ph = 0.002;
    if (d < rth && d >= r5) { const left = 1 - pd - ph; pd += 0.1 * left; ph += 0.25 * left; }
    return [pd, ph];
  };
  // a city much smaller than the grid's spacing where it lies is counted as a point at its centre
  const spacing = (d) => Math.max(reach * (1.5 / NR) * Math.sqrt(Math.max(d, 1) / reach), (2 * Math.PI * d) / NA);
  for (const c of near) {
    c.point = 3 * c.b < spacing(c.dc); if (!c.point || c.dc > reach) continue;
    const [pd, ph] = rate(c.dc); people += c.pop; dead += c.pop * pd; hurt += c.pop * ph; c.dead += c.pop * pd; c.hurt += c.pop * ph;
  }
  const spread = near.filter((c) => !c.point);
  if (near.length && reach > 0) {
    for (let i = 0; i < NR; i++) {
      const ra = reach * (i / NR) ** 1.5; const rb = reach * ((i + 1) / NR) ** 1.5; const d = (ra + rb) / 2; // finer near ground zero
      const [pd, ph] = rate(d);
      const area = (Math.PI * (rb * rb - ra * ra)) / NA;
      for (let j = 0; j < NA; j++) {
        const [pl, pg] = destination(lat, lng, ((j + 0.5) / NA) * 360, d);
        for (const c of spread) { const dist = gcKm(pl, pg, c.cl, c.cg); if (dist > 9 * c.b) continue; const n = c.k * Math.exp(-dist / c.b) * area; people += n; dead += n * pd; hurt += n * ph; c.dead += n * pd; c.hurt += n * ph; }
      }
    }
  }
  const hit = near.filter((c) => c.dead + c.hurt >= 1).map(({ name, dead: cd, hurt: ch, cl, cg }) => ({ name, dead: cd, hurt: ch, km: gcKm(lat, lng, cl, cg) }));
  hit.sort((a, b) => b.dead + b.hurt - (a.dead + a.hurt));
  return { dead, hurt, people, cities: hit.slice(0, 6), bands: { r12, r5, r2, r1 } };
}

// ------------------------------------------------------------------ geometry and words
export function gcKm(a1, o1, a2, o2) {
  const p1 = a1 * D2R; const p2 = a2 * D2R; const dp = p2 - p1; const dl = (o2 - o1) * D2R;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** The point `km` away from lat/lng along `bearing` degrees, on a sphere of radius 6,371 km. */
export function destination(lat, lng, bearing, km) {
  const d = km / 6371; const b = bearing * D2R; const p = lat * D2R; const l = lng * D2R;
  const p2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
  const l2 = l + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(p2));
  return [p2 / D2R, ((((l2 / D2R) + 540) % 360) - 180)];
}
/** A circle of radius km around a point as [lat, lng] pairs. */
export const circle = (lat, lng, km, n = 96) => Array.from({ length: n + 1 }, (_, i) => destination(lat, lng, (i / n) * 360, km));
/** An ellipse stretched along `bearing`: from `back` km behind the point to `len` km ahead, `width` km across. */
export function plume(lat, lng, bearing, len, width, back, n = 72) {
  const c = (len - back) / 2; const a = (len + back) / 2; const b = width / 2;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 * Math.PI; const x = c + a * Math.cos(t); const y = b * Math.sin(t); // x along the wind, y across
    return destination(lat, lng, (bearing + Math.atan2(y, x) / D2R + 360) % 360, Math.hypot(x, y));
  });
}
export const fmtLen = (m) => (m < 1 ? `${Math.round(m * 100)} cm` : m < 950 ? `${Math.round(m)} m` : m < 9500 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000).toLocaleString('en')} km`);
export const fmtKm = (km) => fmtLen(km * 1000);
export function fmtEnergy(kt) {
  if (kt < 1) return `${+(kt * 1000).toPrecision(2)} tonnes of TNT`;
  if (kt < 1000) return `${+kt.toPrecision(3)} kilotons of TNT`;
  if (kt < 1e4) return `${+(kt / 1000).toPrecision(3)} megatons of TNT`;
  if (kt < 1e9) return `${Math.round(kt / 1000).toLocaleString('en')} megatons of TNT`;
  return `${+(kt / 1e9).toPrecision(3)} million megatons of TNT`;
}
export function fmtPeople(n) {
  if (n < 1) return 'none';
  if (n < 1000) return String(Math.round(n / 10) * 10 || Math.round(n));
  if (n < 1e6) return `${Math.round(n / 1000).toLocaleString('en')},000`;
  return `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} million`;
}
export function fmtYears(y) {
  if (y < 1) return 'several times a year';
  if (y < 100) return `about every ${Math.round(y)} years`;
  if (y < 1e6) return `about once every ${(+y.toPrecision(2)).toLocaleString('en')} years`;
  return `about once every ${+(y / 1e6).toPrecision(2)} million years`;
}
/** Logarithmic slider: position 0..1000 ↔ yield 0.01 kt .. 100 Mt. */
export const ktFromSlider = (s) => 10 ** (-2 + (s / 1000) * 7);
export const sliderFromKt = (kt) => Math.round(((Math.log10(kt) + 2) / 7) * 1000);
