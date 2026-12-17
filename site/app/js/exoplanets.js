// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.67: the exoplanet hunter's numbers. Every confirmed planet round another star, from the
// NASA Exoplanet Archive's Planetary Systems Composite Parameters table (pscomppars, one row per planet with the best
// value of each column), which the live-data bot fetches once a day as exoplanets.json. These pure functions group the
// planets into systems, place the habitable zone, and make the light curve for the hunt: a planet crossing its star
// dims it by (planet radius ÷ star radius)², for a time set by its orbit. The curve is SIMULATED from those catalogue
// numbers with made-up noise; it is not the telescope's own measurements. See docs/ASSUMPTIONS.md (v2.67).

export const EXO_FIELDS = ['pl_name', 'hostname', 'ra', 'dec', 'sy_dist', 'pl_orbper', 'pl_orbsmax', 'pl_rade', 'pl_bmasse', 'pl_eqt', 'pl_insol', 'discoverymethod', 'disc_year', 'disc_facility', 'st_teff', 'st_rad', 'st_mass', 'sy_vmag', 'sy_pnum'];
export const exoUrl = () => `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=${encodeURIComponent(`select ${EXO_FIELDS.join(',')} from pscomppars`)}&format=json`;
const R_EARTH_PER_SUN = 109.076; const LY_PER_PC = 3.26156;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const round = (v, d) => (v == null || !Number.isFinite(+v) ? null : Math.round(+v * 10 ** d) / 10 ** d);

/** The archive's JSON rows packed as arrays (the bot); numbers rounded to what the site shows. */
export function packExo(rows) {
  const dp = { ra: 4, dec: 4, sy_dist: 2, pl_orbper: 5, pl_orbsmax: 4, pl_rade: 3, pl_bmasse: 2, pl_eqt: 0, pl_insol: 3, st_teff: 0, st_rad: 3, st_mass: 3, sy_vmag: 2 };
  return rows.map((r) => EXO_FIELDS.map((f) => (f in dp ? round(r[f], dp[f]) : r[f] ?? null)));
}
/** exoplanets.json back into objects. */
export function unpackExo(j) {
  const f = j?.fields ?? EXO_FIELDS;
  return (j?.rows ?? []).map((r) => { const o = {}; f.forEach((k, i) => { o[k] = r[i]; }); return o; });
}

/** The method colours on the sky map and the legend. */
export const METHODS = [
  ['Transit', '#ffd27a', 'the star dims as the planet crosses it'],
  ['Radial Velocity', '#7fc8ff', 'the star wobbles towards and away from us'],
  ['Microlensing', '#c79bff', 'the star’s gravity briefly magnifies a star behind it'],
  ['Imaging', '#7fe3a8', 'a picture of the planet itself'],
  ['other', '#d9d9d9', 'timing, astrometry and the rest'],
];
export const methodColor = (m) => (METHODS.find((x) => x[0] === m) ?? METHODS.at(-1))[1];

/** Planet size words (radius in Earth radii): the "radius gap" near 1.6 separates mostly-rocky from gas-wrapped. */
export function sizeClass(re) {
  if (re == null) return { w: 'size unknown', k: 'unknown' };
  return re < 1.6 ? { w: 'probably rocky (under 1.6 × Earth)', k: 'rocky' } : re < 4 ? { w: 'a mini-Neptune or super-Earth', k: 'sub' } : re < 10 ? { w: 'Neptune-sized', k: 'nep' } : { w: 'a gas giant', k: 'giant' };
}

/** The star's light output in Suns: L = R² (T / 5772 K)⁴. */
export function lum(p) { return p.st_rad && p.st_teff ? p.st_rad ** 2 * (p.st_teff / 5772) ** 4 : null; }
/** Sunlight the planet gets, in Earth's (the archive's figure, else L / a²). */
export function insol(p) { if (p.pl_insol != null) return p.pl_insol; const L = lum(p); return L && p.pl_orbsmax ? L / p.pl_orbsmax ** 2 : null; }
/**
 * The conservative habitable zone, as distances from the star (AU): between the light a world gets at the runaway-
 * greenhouse limit (1.107 × Earth's) and the maximum-greenhouse limit (0.356 ×), the Sun-like values of Kopparapu et al.
 * (2014), used for every star (Approximation: the limits shift a little with the star's temperature).
 */
export const HZ_IN = 1.107; export const HZ_OUT = 0.356;
export function hz(p) { const L = lum(p); return L ? { inner: Math.sqrt(L / HZ_IN), outer: Math.sqrt(L / HZ_OUT) } : null; }
export function inHz(p) { const s = insol(p); return s != null && s <= HZ_IN && s >= HZ_OUT; }
/** Rocky-size and in the habitable zone: the "could it be like Earth?" shortlist. */
export const earthLike = (p) => inHz(p) && p.pl_rade != null && p.pl_rade < 1.6;

/** Distance in light years. */
export const ly = (p) => (p.sy_dist != null ? p.sy_dist * LY_PER_PC : null);

/** Planets grouped by star, each sorted outwards. */
export function systems(planets) {
  const m = new Map();
  for (const p of planets) { if (!m.has(p.hostname)) m.set(p.hostname, { host: p.hostname, ra: p.ra, dec: p.dec, dist: p.sy_dist, teff: p.st_teff, rad: p.st_rad, mass: p.st_mass, vmag: p.sy_vmag, planets: [] }); m.get(p.hostname).planets.push(p); }
  for (const s of m.values()) s.planets.sort((a, b) => (a.pl_orbper ?? a.pl_orbsmax ?? 1e9) - (b.pl_orbper ?? b.pl_orbsmax ?? 1e9));
  return [...m.values()];
}

/** Counts for the header. */
export function tally(planets) {
  const by = {}; for (const p of planets) { const k = METHODS.some((x) => x[0] === p.discoverymethod) ? p.discoverymethod : 'other'; by[k] = (by[k] ?? 0) + 1; }
  const years = planets.map((p) => p.disc_year).filter(Boolean);
  return { n: planets.length, stars: new Set(planets.map((p) => p.hostname)).size, by, earthLike: planets.filter(earthLike).length, first: Math.min(...years), latest: Math.max(...years), thisYear: planets.filter((p) => p.disc_year === Math.max(...years)).length };
}

/** The star's colour from its temperature (a blackbody tint, roughly). */
export function starColor(t) {
  if (!t) return '#fff4e0';
  return t < 3500 ? '#ff9a5a' : t < 4500 ? '#ffc07a' : t < 5300 ? '#ffe0a8' : t < 6000 ? '#fff4e0' : t < 7500 ? '#f4f6ff' : '#c9d8ff';
}
/** The star's kind in words. */
export function starWords(s) {
  const t = s.teff; const k = !t ? 'a star' : t < 3900 ? 'a red dwarf (M)' : t < 5300 ? 'an orange dwarf (K)' : t < 6000 ? 'a yellow star like the Sun (G)' : t < 7500 ? 'a yellow-white star (F)' : 'a hot white star (A or hotter)';
  return `${k}${t ? `, ${fmt(t)} K` : ''}${s.rad ? `, ${fmt(s.rad, 2)} × the Sun’s size` : ''}`;
}

/** Semi-major axis (AU): the archive's, else Kepler's third law from the period and the star's mass. */
export function axis(p) { if (p.pl_orbsmax) return p.pl_orbsmax; if (!p.pl_orbper) return null; const yr = p.pl_orbper / 365.25; return Math.cbrt((p.st_mass ?? 1) * yr * yr); }

/**
 * What a transit of planet p looks like: depth (fraction of the light), duration (hours, crossing the middle of the
 * star: T = P/π × asin(R★ / a)) and period (days). null when the catalogue lacks a number it needs.
 */
export function transitOf(p) {
  const a = axis(p); if (!p.pl_rade || !p.st_rad || !p.pl_orbper || !a) return null;
  const k = p.pl_rade / (p.st_rad * R_EARTH_PER_SUN); const rsAu = (p.st_rad * 695700) / 149597870.7;
  const hours = ((p.pl_orbper * 24) / Math.PI) * Math.asin(Math.min(1, rsAu / a));
  return { depth: k * k, hours, period: p.pl_orbper };
}

/** A repeatable random number source (so a hunt can be replayed). */
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

/**
 * The simulated light curve: `days` of brightness every `stepH` hours, 1 = the star alone, with the planet's dips at
 * a random first time and Gaussian noise of `noise` (a fraction). Returns { t: hours[], f: flux[], t0 (hours) }.
 */
export function lightCurve(tr, { days = 30, stepH = 0.5, noise, seed = 1 } = {}) {
  const r = rng(seed); const n = Math.round((days * 24) / stepH); const P = tr.period * 24; const t0 = r() * Math.min(P, days * 24 * 0.4);
  const sig = noise ?? tr.depth / 4; const half = tr.hours / 2; const ing = Math.min(half, Math.max(0.1, tr.hours * 0.12));
  const t = new Float32Array(n); const f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const h = i * stepH; let ph = (h - t0) % P; if (ph < 0) ph += P; if (ph > P / 2) ph -= P; const x = Math.abs(ph);
    const dip = x >= half ? 0 : x <= half - ing ? tr.depth : (tr.depth * (half - x)) / ing; // a trapezoid: in, flat bottom, out
    t[i] = h; f[i] = 1 - dip + gauss(r) * sig;
  }
  return { t, f, t0 };
}

/** The player's period from the dips they marked (hours): the spacing that best fits all marks as whole multiples. */
export function guessPeriod(marks) {
  const m = [...marks].sort((a, b) => a - b); if (m.length < 2) return null;
  const gaps = m.slice(1).map((x, i) => x - m[i]).filter((g) => g > 0.2); if (!gaps.length) return null;
  const base = Math.min(...gaps); // a missed dip makes a gap twice (or three times) as long
  const k = gaps.map((g) => Math.max(1, Math.round(g / base))); const tot = k.reduce((s, x) => s + x, 0);
  return gaps.reduce((s, g) => s + g, 0) / tot;
}
/** How close the guess is: within 5% counts as found. */
export function judge(guessH, periodD) {
  if (!guessH) return { ok: false, w: 'Mark at least two dips.' };
  const P = periodD * 24; const err = Math.abs(guessH - P) / P;
  for (const m of [2, 3]) if (Math.abs(guessH * m - P) / P < 0.05) return { ok: false, err, w: `Close: your dips are ${m === 2 ? 'twice' : 'three times'} too frequent. Some of them are noise.` };
  for (const m of [2, 3]) if (Math.abs(guessH / m - P) / P < 0.05) return { ok: false, err, w: `Close: you missed ${m === 2 ? 'every other' : 'two in three'} dips. Look between your marks.` };
  return err < 0.05 ? { ok: true, err, w: `Found it: ${fmt(guessH / 24, 2)} days, against the catalogue’s ${fmt(periodD, 2)}.` } : { ok: false, err, w: `Not yet: ${fmt(guessH / 24, 2)} days is ${fmt(err * 100)}% off.` };
}

/** Planets good for the hunt: transiting, dips deep enough and frequent enough to see in 30 days. */
export function huntable(planets) {
  return planets.filter((p) => p.discoverymethod === 'Transit' && p.pl_orbper > 0.6 && p.pl_orbper < 12 && (() => { const t = transitOf(p); return t && t.depth > 0.0008 && t.hours > 1; })());
}

/** A to-scale drawing of a system from above: the orbits, the habitable zone (green band) and the planets. */
export function systemSvg(s, size = 300) {
  const ps = s.planets.map((p) => ({ p, a: axis(p) })).filter((x) => x.a);
  const z = hz({ st_rad: s.rad, st_teff: s.teff }); const far = Math.max(...ps.map((x) => x.a), z ? Math.min(z.outer, Math.max(...ps.map((x) => x.a), 0.05) * 3) : 0, 0.02);
  const c = size / 2; const k = (c - 14) / far; const cls = (p) => sizeClass(p.pl_rade).k;
  const col = { rocky: '#e3a86b', sub: '#8fd0ff', nep: '#5f9dff', giant: '#f0c27a', unknown: '#cccccc' };
  const zone = z ? `<circle cx="${c}" cy="${c}" r="${((z.inner + z.outer) / 2 * k).toFixed(1)}" fill="none" stroke="#3ecf7a" stroke-opacity="0.28" stroke-width="${Math.max(1, (z.outer - z.inner) * k).toFixed(1)}"/>` : '';
  const orbits = ps.map((x, i) => { const r = x.a * k; const ang = (i * 2.4) % (2 * Math.PI); const pr = Math.max(2.2, Math.min(7, 1.6 + Math.sqrt(x.p.pl_rade ?? 2))); return `<circle cx="${c}" cy="${c}" r="${r.toFixed(1)}" fill="none" stroke="#ffffff" stroke-opacity="0.22"/><circle cx="${(c + r * Math.cos(ang)).toFixed(1)}" cy="${(c + r * Math.sin(ang)).toFixed(1)}" r="${pr.toFixed(1)}" fill="${col[cls(x.p)]}"><title>${esc(x.p.pl_name)}</title></circle>`; }).join('');
  const scale = far >= 1 ? `${fmt(far, 1)} AU` : `${fmt(far, 3)} AU`;
  return `<svg class="exo-sys" viewBox="0 0 ${size} ${size}" role="img" aria-label="The ${esc(s.host)} system from above, to scale${z ? ', with the habitable zone in green' : ''}">${zone}${orbits}<circle cx="${c}" cy="${c}" r="4" fill="${starColor(s.teff)}"/><text x="6" y="${size - 6}" fill="#9fb3c8" font-size="10">edge = ${scale} from the star</text></svg>`;
}
