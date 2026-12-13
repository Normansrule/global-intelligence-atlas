// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: what a ship looks like, and what it carries.
// Ships do not broadcast whether they carry containers, ore or gas: AIS (Automatic Identification System) gives only
// a broad type (cargo, tanker, passenger, fishing...). So the kind of ship is read from that type, its size and its
// name (container lines, gas carriers and car carriers name their ships in recognisable ways), and the page says
// which it was. Each kind is built here in 3D at the ship's real length, beam and draught, loaded with its cargo:
// container stacks in the line's mix of colours, hatch covers over ore and grain, a tanker's pipe deck, the domes
// of a gas carrier, a car carrier's tall box, a cruise ship's decks. The sea is see-through so the part of the hull
// under water, its draught, shows. A 1.8 m person on the quay gives the scale.
import { skyEnvironment, filmic, paint, seaNormals, skyDome } from './realism.js';
import { THREE } from '../vendor/vendor.min.mjs';

const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });

/** The kinds of ship: name, typical size (m) and what the cargo line says. */
export const SHIP_CLASSES = {
  container: { label: 'Container ship', L: 300, B: 45, T: 13 },
  bulk: { label: 'Bulk carrier', L: 225, B: 32, T: 13 },
  general: { label: 'General cargo ship', L: 120, B: 18, T: 7 },
  car: { label: 'Car carrier', L: 200, B: 32, T: 9.5 },
  tanker: { label: 'Tanker', L: 250, B: 44, T: 15 },
  gas: { label: 'Liquefied gas carrier', L: 290, B: 46, T: 11.5 },
  cruise: { label: 'Cruise ship', L: 300, B: 38, T: 8.5 },
  ferry: { label: 'Passenger ferry', L: 170, B: 27, T: 6 },
  fishing: { label: 'Fishing boat', L: 40, B: 10, T: 5 },
  tug: { label: 'Tug', L: 30, B: 11, T: 5 },
  sail: { label: 'Sailing boat', L: 14, B: 4.2, T: 2.1 },
  yacht: { label: 'Motor yacht', L: 25, B: 6, T: 2 },
  other: { label: 'Ship', L: 80, B: 15, T: 5 },
};
const CONTAINER_LINES = /\b(MAERSK|MSC|CMA CGM|COSCO|EVER|OOCL|HAPAG|ONE|YM|YANG MING|ZIM|HMM|APL|WAN HAI|KOTA|X-PRESS|SEASPAN|CONTAINER|NORTHERN|SANTA|BAY BRIDGE|CSCL|SITC|KMTC|TS LINES|EVERGREEN)\b/;
const GAS = /\b(LNG|LPG|GAS|METHANE|ARCTIC|FLEX|CLEAN)\b/;
const CARS = /\b(HIGHWAY|LEADER|GLOVIS|AUTO|HOEGH|HÖEGH|ACE|EUKOR|WALLENIUS|CAR CARRIER|DRIVE|EXPRESS AUTO)\b/;
const BULK = /\b(BULK|BULKER|ORE|CAPE|COAL|GRAIN|MINER|IRON|NAVIOS|STAR BULK|GOLDEN|PACIFIC BASIN)\b/;
const CRUISE = /(OF THE SEAS|PRINCESS|CARNIVAL|AIDA|COSTA|CELEBRITY|NORWEGIAN|QUEEN|VIKING|SILVER|HOLLAND|SEABOURN|MEIN SCHIFF|EXPLORER|ODYSSEY|MSC (WORLD|MERAVIGLIA|BELLISSIMA|GRANDIOSA|SEASIDE|VIRTUOSA|EURIBIA))/;

/** Which kind of ship this is, and how we know: { id, label, how }. */
export function shipClass(meta = {}) {
  const t = Number(meta.shipType) || 0; const name = String(meta.name ?? '').toUpperCase(); const L = Number(meta.length) || 0;
  const pick = (id, how) => ({ id, label: SHIP_CLASSES[id].label, how });
  if (t === 30) return pick('fishing', 'its broadcast type');
  if (t === 31 || t === 32 || t === 52) return pick('tug', 'its broadcast type');
  if (t === 36) return pick('sail', 'its broadcast type');
  if (t === 37) return pick('yacht', 'its broadcast type');
  if (t >= 60 && t <= 69) return CRUISE.test(name) ? pick('cruise', 'its name') : L >= 230 ? pick('cruise', 'its type and size, a best guess') : pick('ferry', 'its type and size, a best guess');
  if (t >= 80 && t <= 89) return GAS.test(name) ? pick('gas', 'its name') : pick('tanker', 'its broadcast type');
  if (t >= 70 && t <= 79) {
    if (GAS.test(name) && /\b(LNG|LPG|GAS)\b/.test(name)) return pick('gas', 'its name');
    if (CARS.test(name)) return pick('car', 'its name');
    if (CONTAINER_LINES.test(name)) return pick('container', 'its name');
    if (BULK.test(name)) return pick('bulk', 'its name');
    return L >= 160 ? pick('bulk', 'its type and size, a best guess (most large cargo ships are bulk carriers)') : pick('general', 'its type and size, a best guess');
  }
  return pick('other', t ? 'its broadcast type' : 'nothing it broadcast');
}
/** Its real size where it broadcast one (draught in decimetres from AIS), else the kind's typical size. */
export function shipDims(cls, meta = {}) {
  const c = SHIP_CLASSES[cls] ?? SHIP_CLASSES.other; const real = Number(meta.length) > 0;
  const L = real ? Number(meta.length) : c.L; const B = Math.min(Number(meta.width) || (real ? (L * c.B) / c.L : c.B), L / 2.4);
  const T = Number(meta.draught) > 0 ? Number(meta.draught) / 10 : (c.T * L) / c.L;
  return { L, B, T: Math.min(T, L / 9), real };
}
/** What it carries when full, in words, from its size (rough rules fitted to real ships). */
export function cargoWords(cls, { L, B, T }) {
  const dwt = L * B * T * 0.8 * 1.025 * 0.85; const r = (x, s = 2) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - s + 1); return Math.round(x / p) * p; };
  switch (cls) {
    case 'container': { const teu = Math.exp(1.77 * Math.log(L * B) - 7.79); return `About ${fmt(r(teu))} containers when full, counted in twenty-foot equivalent units (TEU): everything from trainers to televisions.`; }
    case 'bulk': return `About ${fmt(r(dwt))} tonnes of loose cargo in its holds when full: iron ore, coal or grain, poured in from above.`;
    case 'general': return `About ${fmt(r(dwt))} tonnes of mixed cargo: steel, timber, machinery and crates, lifted on and off by its own cranes.`;
    case 'tanker': return `About ${fmt(r(dwt))} tonnes of oil or chemicals when full${dwt > 50_000 ? `, around ${fmt(r(dwt * 7.33, 1))} barrels of crude` : ''}.`;
    case 'gas': { const m3 = 13 * L * B; return `About ${fmt(r(m3))} cubic metres of gas, cooled to a liquid (−162 °C for natural gas) so it takes 600 times less room.`; }
    case 'car': return `About ${fmt(r(L * B * 1.0))} cars on a dozen decks inside, driven on and off up its ramp.`;
    case 'cruise': return `About ${fmt(r(L * B * 0.32))} passengers and ${fmt(r(L * B * 0.12))} crew.`;
    case 'ferry': return `About ${fmt(r(L * B * 0.35))} passengers, with cars and lorries on its vehicle decks.`;
    case 'fishing': return 'Its catch, kept chilled or frozen in the hold.';
    case 'tug': return 'No cargo: it pushes and pulls ships many times its size into their berths.';
    default: return '';
  }
}

// ------------------------------------------------------------------ building the ship
function rng(seed) { let s = (Number(seed) || 1) % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function merge(parts) {
  const geos = parts.map(([g]) => { const ng = g.index ? g.toNonIndexed() : g; if (!ng.attributes.normal) ng.computeVertexNormals(); return ng; });
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3); const col = new Float32Array(n * 3); let o = 0; const c = new THREE.Color();
  geos.forEach((g, i) => {
    pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); c.set(parts[i][1]);
    for (let k = o; k < o + g.attributes.position.count * 3; k += 3) { col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
    o += g.attributes.position.count * 3; g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}
/** The deck plan: a square stern, straight sides, a pointed bow (x forward, y across). */
function plan(L, B, bow = 0.16, inset = 0) {
  const h = B / 2 - inset; const x0 = -L / 2 + inset; const xb = L / 2 - L * bow; const s = new THREE.Shape();
  s.moveTo(x0, -h * 0.85); s.quadraticCurveTo(x0, -h, x0 + B * 0.12, -h); s.lineTo(xb, -h); s.quadraticCurveTo(L / 2 - inset, -h * 0.75, L / 2 - inset, 0);
  s.quadraticCurveTo(L / 2 - inset, h * 0.75, xb, h); s.lineTo(x0 + B * 0.12, h); s.quadraticCurveTo(x0, h, x0, h * 0.85); s.closePath();
  return s;
}
const slab = (shape, z0, z1) => { const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, z0); return g; };
const box = (x, y, z, dx, dy, dz) => { const g = new THREE.BoxGeometry(dx, dy, dz); g.translate(x, y, z + dz / 2); return g; };
const cyl = (x, y, z, r, h, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return g; };
const BOX_COLORS = ['#a33b2e', '#2f6f9f', '#2e6b3f', '#c8862a', '#6d7378', '#b5562a', '#d9dcd6', '#4f5d6b', '#1f5a7a', '#8a2f2a', '#c9a227', '#3d7f9c']; // v2.47 the weathered reds, blues, greens and greys of real boxes (was brighter)

/**
 * v2.58 A lofted hull instead of a straight-sided slab: a flat bottom with a rounded bilge, sides that flare out
 * towards the deck at the bow, a fine entry and a raked stem, a raised forecastle (sheer), a bulbous bow on big ships
 * and a transom stern. bands = [[z0, z1, colour], ...] paint the hull in strips (antifouling, boot top, topsides,
 * a stripe); the deck is capped in deckC. Station spacing is finer at the bow, where the shape changes.
 */
export function hullParts(L, B, T, F, bowK, { bands, deckC, bulb = false, sheer = 0.25, flare = 0.12 }) {
  const N = 34; const xs = []; for (let i = 0; i <= N; i++) { const u = i / N; xs.push(-L / 2 + L * (u < 0.7 ? u * 0.82 / 0.7 * 1 : 0.82 + (u - 0.7) / 0.3 * 0.18)); }
  const xb = L / 2 - L * bowK; const xt = -L / 2 + L * 0.06; const r = Math.min(T * 0.45, B * 0.12);
  const halfW = (x) => { if (x > xb) { const t = (x - xb) / (L / 2 - xb); return (B / 2) * Math.sqrt(Math.max(0, 1 - t ** 1.7)); } if (x < xt) { const t = (xt - x) / (xt + L / 2); return (B / 2) * (1 - 0.12 * t * t); } return B / 2; };
  const bowness = (x) => (x > xb ? (x - xb) / (L / 2 - xb) : 0);
  const deckZ = (x) => F + Math.max(0, (x - (L / 2 - L * 0.16)) / (L * 0.16)) ** 2 * F * sheer;
  // the section at station x: (y, z) from the keel's centre line up to the deck edge, as a function of height
  const run = L * (bowK > 0.2 ? 0.14 : 0.1); // the stern's run: the bottom sweeps up to the counter over the propeller
  const keelZ = (x) => -T + Math.max(0, bowness(x) - 0.72) / 0.28 * T * 0.85 + Math.max(0, (-L / 2 + run - x) / run) ** 1.6 * T * 0.82; // the forefoot rises to the stem
  const widthAt = (x, z) => {
    const w = halfW(x); const b = bowness(x); const zk = keelZ(x);
    if (z <= zk) return 0;
    const fine = 1 - 0.75 * b * Math.max(0, 1 - (z - zk) / Math.max(0.1, (deckZ(x) - zk)));
    const bil = z < zk + r ? Math.sqrt(Math.max(0, 1 - ((zk + r - z) / r) ** 2)) : 1; // round bilge
    const fl = z > 0 ? 1 + flare * b * (z / Math.max(0.1, deckZ(x))) : 1;
    return Math.max(0, (w - r + r * bil) * fine * fl - (z < zk + r ? 0 : 0));
  };
  const P = []; const mk = (verts, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  for (const [z0, z1, col] of bands) {
    const K = Math.max(2, Math.ceil((z1 - z0) / Math.max(0.6, T / 4)) + 1); const v = []; const idx = [];
    for (const side of [-1, 1]) {
      const base = v.length / 3;
      for (let i = 0; i <= N; i++) for (let k = 0; k < K; k++) { const x = xs[i]; const zt = Math.min(z1, deckZ(x)); const z = Math.max(keelZ(x), z0 + (Math.max(z0, zt) - z0) * k / (K - 1)); v.push(x, side * widthAt(x, z), z); }
      for (let i = 0; i < N; i++) for (let k = 0; k < K - 1; k++) { const a = base + i * K + k, b = a + K, c = a + 1, d = b + 1; if (side > 0) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, c, d, b); }
    }
    P.push([mk(v, idx), col]);
  }
  { // the flat bottom between the two bilges
    const v = []; const idx = [];
    for (let i = 0; i <= N; i++) { const x = xs[i]; const z = keelZ(x) + 0.001; const w = Math.max(0, widthAt(x, keelZ(x) + 0.02) * 0.98); v.push(x, -w, z, x, w, z); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    P.push([mk(v, idx), bands[0][2]]);
  }
  { // the deck, at the sheer
    const v = []; const idx = [];
    for (let i = 0; i <= N; i++) { const x = xs[i]; const z = deckZ(x); const w = widthAt(x, z - 0.01); v.push(x, -w, z, x, w, z); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    P.push([mk(v, idx), deckC]);
  }
  { // the transom: the flat stern plate
    const x = xs[0]; const v = [x, 0, keelZ(x)]; const idx = []; const K = 12; const zt = deckZ(x);
    for (let k = 0; k <= K; k++) { const z = keelZ(x) + (zt - keelZ(x)) * k / K; v.push(x, -widthAt(x, z), z, x, widthAt(x, z), z); }
    for (let k = 0; k < K; k++) { const a = 1 + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    P.push([mk(v, idx), bands[bands.length - 1][2]]);
  }
  if (bulb) { // the bulbous bow, under the waterline at the stem, which cuts the bow wave
    const g = new THREE.SphereGeometry(1, 16, 10); g.scale(L * 0.032, B * 0.085, T * 0.2); g.translate(L / 2 - L * 0.022, 0, -T * 0.6); P.push([g, bands[0][2]]);
  }
  return { parts: P, deckZ, widthAt, keelZ };
}

/** The ship as one geometry with a colour per part. Returns { geometry, F (freeboard, m), top (highest point, m) }. */
export function buildShip(cls, { L, B, T }, seed = 1) {
  const R = rng(seed); const P = []; const add = (g, c) => P.push([g, c]);
  const small = L < 60; const F = small ? Math.max(1.2, L * 0.07) : Math.max(3, Math.min(14, L * (cls === 'tanker' || cls === 'bulk' ? 0.03 : 0.045)));
  const hullC = { container: '#22313f', bulk: '#7b2d26', general: '#2c3e50', car: '#eef1f4', tanker: '#5b1f1a', gas: '#24405e', cruise: '#f5f7fa', ferry: '#f2f4f7', fishing: '#1f5f8b', tug: '#c0392b', sail: '#f8f9fa', yacht: '#fbfcfd', other: '#4d5d6c' }[cls] ?? '#4d5d6c';
  const bow = cls === 'sail' || cls === 'yacht' ? 0.35 : small ? 0.25 : 0.14;
  // v2.58 the lofted hull: antifouling red under water, a black boot top at the waterline, the hull colour above, a
  // stripe on passenger ships and car carriers; deck() now only chooses the deck's colour (the hull caps it).
  let deckC = '#5d6d7e'; const deck = (c) => { deckC = c; };
  const stripe = cls === 'cruise' || cls === 'ferry' || cls === 'car';
  const bands = [[-T - 1, -0.15, '#9b2a22'], [-0.15, 0.45, '#1b1f23'], ...(stripe ? [[0.45, F * 0.55, hullC], [F * 0.55, F * 0.7, '#1d4e89'], [F * 0.7, F * 2, hullC]] : [[0.45, F * 2, hullC]])];
  const big = L >= 120 && !['sail', 'yacht', 'fishing', 'tug'].includes(cls);
  const hullFns = { bands, bulb: big && cls !== 'cruise' ? true : big, deckC: null };
  let bridgeAt = null;
  const bridge = (x, w, h, c = '#f4f6f7', funnel = '#c0392b') => {
    const len = Math.max(4, L * 0.07); add(box(x, 0, F, len, w, h), c); bridgeAt = { x, len, w, h };
    add(box(x + len * 0.1, 0, F + h, len * 0.5, Math.min(B * 1.0, w * 1.15), Math.max(1.2, h * 0.09)), c); // bridge with its wings
    add(box(x + len * 0.25, 0, F + h * 0.86, len * 0.06, w * 1.001, h * 0.06), '#1b2631'); // windows
    add(box(x - len * 0.55, 0, F, len * 0.35, w * 0.35, h * 1.05), funnel);
    // v2.47 a row of cabin windows on every deck (about 2.8 m apart) on the front and both sides of the accommodation block
    for (let z = F + 1.6; z < F + h * 0.78; z += 2.8) {
      add(box(x + len / 2 + 0.02, 0, z, 0.08, w * 0.82, 0.75), '#26323e');
      for (const sy of [-1, 1]) add(box(x, sy * (w / 2 + 0.02), z, len * 0.84, 0.08, 0.75), '#26323e');
    }
    add(box(x - len * 0.55, 0, F + h * 1.05 - Math.max(0.8, h * 0.08), len * 0.36, w * 0.36, Math.max(0.8, h * 0.08)), '#1b1f23'); // the funnel's soot-black top
    return len;
  };
  const top = { z: F };
  switch (cls) {
    case 'container': {
      deck('#3b4a57'); const bx = -L / 2 + L * 0.2; const tiers = Math.max(2, Math.min(9, Math.round(B / 6))); const rows = Math.max(3, Math.floor((B - 2) / 2.5));
      const hb = tiers * 2.6 + 6; bridge(bx, B * 0.8, hb);
      const start = bx + L * 0.05; const end = L / 2 - L * 0.13; const bays = Math.floor((end - start) / 12.8);
      const mix = BOX_COLORS.slice(0).sort(() => R() - 0.5).slice(0, 5);
      for (let i = 0; i < bays; i++) {
        const x = start + i * 12.8 + 6.4; const nt = Math.max(1, tiers - (R() < 0.2 ? Math.floor(R() * 3) : 0));
        // each row of a bay is one stack; a new box is drawn only where the colour changes (a few hundred parts, not thousands)
        for (let r = 0; r < rows; r++) {
          const y = (r - (rows - 1) / 2) * 2.5; let k0 = 0; let col = mix[Math.floor(R() * mix.length)];
          for (let k = 1; k <= nt; k++) { if (k === nt || R() < 0.35) { add(box(x, y, F + 0.6 + k0 * 2.6, 12.2, 2.44, (k - k0) * 2.6 - 0.05), col); k0 = k; col = R() < 0.12 ? BOX_COLORS[Math.floor(R() * BOX_COLORS.length)] : mix[Math.floor(R() * mix.length)]; } }
        }
      }
      top.z = F + hb; break;
    }
    case 'bulk': case 'general': {
      deck(cls === 'bulk' ? '#4d5656' : '#5d6d7e'); const hb = Math.max(8, Math.min(22, L * 0.07)); bridge(-L / 2 + L * 0.06, B * 0.85, hb, '#f4f6f7', '#1b2631');
      const start = -L / 2 + L * 0.16; const end = L / 2 - L * 0.12; const n = Math.max(2, Math.round((end - start) / (cls === 'bulk' ? 26 : 30))); const pitch = (end - start) / n;
      for (let i = 0; i < n; i++) {
        const x = start + pitch * (i + 0.5); add(box(x, 0, F, pitch * 0.7, B * 0.66, Math.max(1.5, B * 0.07)), cls === 'bulk' ? '#b03a2e' : '#2e4053');
        if ((cls === 'general' || L < 200) && i < n - 1) { // deck cranes between the hatches
          const cx = x + pitch / 2; const hc = Math.max(6, B * 0.6); add(cyl(cx, 0, F, Math.max(0.6, B * 0.04), hc), '#f0b429');
          const jib = new THREE.BoxGeometry(pitch * 0.9, 0.6, 0.6); jib.rotateY(-0.5); jib.translate(cx + pitch * 0.35, 0, F + hc + pitch * 0.2); add(jib, '#f0b429');
        }
      }
      top.z = F + hb; break;
    }
    case 'tanker': {
      deck('#7d3a2e'); const hb = Math.max(9, Math.min(24, L * 0.07)); bridge(-L / 2 + L * 0.06, B * 0.85, hb, '#f4f6f7', '#1b2631');
      const s = -L / 2 + L * 0.15; const e = L / 2 - L * 0.1;
      add(box((s + e) / 2, 0, F, e - s, Math.max(1, B * 0.06), Math.max(1, B * 0.04)), '#d5d8dc'); // the pipe deck along the middle
      for (const y of [-1, 1]) add(box((s + e) / 2, y * B * 0.08, F + 0.3, e - s, 0.5, 0.5), '#aab7b8');
      add(box(0, 0, F, Math.max(2, L * 0.02), B * 0.9, Math.max(1.5, B * 0.05)), '#c0392b'); // the manifold, where the hoses connect
      for (let i = 0; i < 4; i++) add(cyl(s + (e - s) * (0.15 + i * 0.23), B * 0.25, F, Math.max(0.4, B * 0.015), Math.max(2, B * 0.08), 8), '#d5d8dc');
      top.z = F + hb; break;
    }
    case 'gas': {
      deck('#3b4a57'); const hb = Math.max(12, Math.min(28, L * 0.08)); bridge(-L / 2 + L * 0.06, B * 0.85, hb, '#f4f6f7', '#1b2631');
      const s = -L / 2 + L * 0.2; const e = L / 2 - L * 0.12; const n = L > 200 ? 4 : 3; const r = Math.min(B * 0.42, (e - s) / n / 2.1);
      for (let i = 0; i < n; i++) { const x = s + ((e - s) / n) * (i + 0.5); add(cyl(x, 0, F, r * 1.02, r * 0.35, 24), '#d5d8dc'); const g = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.translate(x, 0, F + r * 0.35); add(g, '#f2f3f4'); }
      add(box((s + e) / 2, 0, F + r * 0.3, e - s, 1.2, 1.2), '#aab7b8');
      top.z = F + Math.max(hb, r * 1.35); break;
    }
    case 'car': {
      const H = Math.max(18, Math.min(34, B * 1.0)); const s = -L / 2 + 1; const e = L / 2 - L * 0.06;
      add(slab(plan(e - s, B, 0.08, 0.2), F, F + H).translate((s + e) / 2 - 0, 0, 0), '#eef1f4');
      add(box((s + e) / 2, 0, F + H * 0.35, (e - s) * 0.98, B * 1.003, 2), '#1d4e89');
      add(box(e - L * 0.06, 0, F + H * 0.88, L * 0.04, B * 1.004, H * 0.07), '#1b2631'); // the bridge windows, high at the front
      add(box(-L / 2 + L * 0.1, 0, F + H, L * 0.05, B * 0.3, 3), '#1b2631');
      top.z = F + H; break;
    }
    case 'cruise': case 'ferry': {
      const n = cls === 'cruise' ? Math.max(5, Math.min(16, Math.round(L / 24))) : Math.max(2, Math.min(7, Math.round(L / 30))); const dh = 2.9;
      let z = F; let len = L * 0.82; let w = B * 0.94; let x = -L * 0.04;
      for (let i = 0; i < n; i++) {
        add(box(x, 0, z, len, w, dh), '#f8f9fa'); add(box(x, 0, z + dh * 0.45, len * 1.002, w * 1.004, dh * 0.3), i % 4 === 3 ? '#1d4e89' : '#2c3e50');
        z += dh; if (i > n * 0.55) { len *= 0.94; w *= 0.97; x -= L * 0.004; }
      }
      if (cls === 'cruise') for (const y of [-1, 1]) { const nb = Math.max(4, Math.round(L / 30)); for (let i = 0; i < nb; i++) add(box(-L * 0.3 + (i * L * 0.55) / (nb - 1), y * (B * 0.47 - 0.2), F + 4 * dh, Math.min(9, L * 0.03), 2.6, 2.4), '#e67e22'); } // lifeboats
      add(cyl(-L * 0.28, 0, z, Math.max(2, B * 0.1), Math.max(4, L * 0.035), 16), cls === 'cruise' ? '#c0392b' : '#1d4e89');
      add(box(L * 0.25, 0, z - dh * 0.6, Math.max(4, L * 0.04), w * 1.003, dh * 0.4), '#1b2631');
      top.z = z + Math.max(4, L * 0.035); break;
    }
    case 'fishing': {
      deck('#7f8c8d'); const hb = Math.max(3.5, L * 0.12);
      add(box(L * 0.18, 0, F, L * 0.18, B * 0.7, hb), '#f4f6f7'); add(box(L * 0.2, 0, F + hb * 0.62, L * 0.181, B * 0.701, hb * 0.2), '#1b2631');
      add(cyl(L * 0.18, 0, F + hb, 0.25, hb * 1.2, 6), '#bdc3c7');
      for (const y of [-1, 1]) add(box(-L * 0.42, y * B * 0.38, F, 0.6, 0.6, hb * 1.3), '#f39c12'); add(box(-L * 0.42, 0, F + hb * 1.3, 0.6, B * 0.82, 0.6), '#f39c12'); // the gantry that hauls the nets
      top.z = F + hb * 2.2; break;
    }
    case 'tug': {
      deck('#2c3e50'); const hb = Math.max(4, L * 0.2);
      add(box(0, 0, F, L * 0.35, B * 0.7, hb * 0.6), '#f4f6f7'); add(box(L * 0.03, 0, F + hb * 0.6, L * 0.2, B * 0.6, hb * 0.4), '#f4f6f7'); add(box(L * 0.03, 0, F + hb * 0.78, L * 0.201, B * 0.601, hb * 0.15), '#1b2631');
      add(box(-L * 0.18, 0, F, L * 0.08, B * 0.25, hb * 0.9), '#f0b429'); add(slab(plan(L * 1.02, B * 1.04, 0.25), F * 0.4, F * 0.85), '#1b1b1b'); // fenders all round
      top.z = F + hb; break;
    }
    case 'sail': {
      deck('#d7ccc8'); add(box(-L * 0.05, 0, F, L * 0.3, B * 0.5, 0.9), '#f8f9fa');
      const m = L * 1.35; add(cyl(L * 0.08, 0, F, 0.09, m, 6), '#bdc3c7');
      const tri = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); return g; };
      add(tri([[L * 0.08, F + 1.2], [L * 0.08, F + m * 0.97], [-L * 0.34, F + 1.4]]), '#fdfefe');
      add(tri([[L * 0.1, F + m * 0.85], [L * 0.47, F + 0.6], [L * 0.12, F + 0.9]]), '#eaf2f8');
      top.z = F + m; break;
    }
    case 'yacht': {
      add(box(-L * 0.05, 0, F, L * 0.55, B * 0.8, F * 1.1), '#fbfcfd'); add(box(-L * 0.02, 0, F + F * 0.45, L * 0.5, B * 0.81, F * 0.3), '#1b2631');
      add(box(-L * 0.1, 0, F + F * 1.1, L * 0.3, B * 0.6, F * 0.7), '#fbfcfd'); top.z = F * 2.8; break;
    }
    default: { deck('#5d6d7e'); const hb = Math.max(5, L * 0.08); bridge(L * 0.05, B * 0.7, hb, '#ecf0f1', '#2c3e50'); top.z = F + hb; }
  }
  const hull = hullParts(L, B, T, F, bow, { ...hullFns, deckC, sheer: small ? 0.15 : 0.3 });
  P.unshift(...hull.parts);
  fittings(add, cls, { L, B, T, F, small, hull, top: top.z, bridge: bridgeAt });
  return { geometry: merge(P), F, top: top.z };
}

/**
 * v2.58 The fittings every real ship has, sized to it: the rudder and propeller under the stern (seen through the
 * water), anchors in their pockets at the bow, a radar mast with two turning-radar housings and the masthead light
 * on the bridge top, red and green sidelights on the bridge wings, a forward mast, the freefall lifeboat on its ramp
 * at the stern of cargo ships, mooring bollards in pairs along the deck edge and draught marks on the bow and stern.
 */
function fittings(add, cls, { L, B, T, F, small, hull, bridge }) {
  const xs = -L / 2;
  // rudder and propeller: the propeller's diameter is about two thirds of the draught on a cargo ship
  const pd = Math.max(0.5, T * (small ? 0.55 : 0.68)); const pz = -T + pd / 2 + T * 0.06;
  add(box(xs + Math.max(0.4, L * 0.004), 0, -T * 0.92, Math.max(0.6, L * 0.012), Math.max(0.12, B * 0.012), T * 0.9), '#7b2d26');
  { const hub = new THREE.CylinderGeometry(pd * 0.12, pd * 0.16, pd * 0.35, 10); hub.rotateZ(Math.PI / 2); hub.translate(xs + L * 0.022, 0, pz); add(hub, '#c49a4a');
    for (let k = 0; k < (small ? 3 : 5); k++) { const bl = new THREE.BoxGeometry(pd * 0.06, pd * 0.2, pd * 0.48); bl.rotateX(-0.35); bl.translate(0, 0, pd * 0.26); bl.rotateX((k / (small ? 3 : 5)) * Math.PI * 2); bl.translate(xs + L * 0.022, 0, pz); add(bl, '#c49a4a'); } }
  if (cls === 'sail') return; // a sailing boat has its keel, mast and sails already
  // anchors and their pockets just aft of the stem, a little below the deck
  for (const sy of [-1, 1]) { const x = L / 2 - L * 0.06; const z = hull.deckZ(x) - Math.max(0.6, F * 0.25); const y = sy * (hull.widthAt(x, z) + 0.02);
    add(box(x, y, z - Math.max(0.4, B * 0.025), Math.max(0.6, B * 0.05), 0.15, Math.max(0.8, B * 0.05)), '#1b1f23'); }
  if (!small && bridge) {
    const top = F + bridge.h + Math.max(1.2, bridge.h * 0.09); const mx = bridge.x + bridge.len * 0.2;
    add(cyl(mx, 0, top, Math.max(0.15, B * 0.006), Math.max(4, B * 0.18), 8), '#e5e8e8'); // the radar mast
    for (const [dz, w] of [[0.45, 0.22], [0.75, 0.16]]) add(box(mx, 0, top + Math.max(4, B * 0.18) * dz, 0.35, B * w, 0.25), '#f4f6f7'); // two radar scanners
    add(box(mx, 0, top + Math.max(4, B * 0.18) + 0.1, 0.5, 0.5, 0.5), '#fdfefe'); // the masthead light
    for (const [sy, c] of [[-1, '#2ecc71'], [1, '#e74c3c']]) add(box(bridge.x + bridge.len * 0.35, sy * Math.min(B * 0.5, bridge.w * 0.575), top - Math.max(1.2, bridge.h * 0.09), 0.6, 0.3, 0.6), c); // starboard green (y < 0 is the right side looking forward), port red
    // the foremast near the bow
    const fx = L / 2 - L * 0.08; add(cyl(fx, 0, hull.deckZ(fx), Math.max(0.12, B * 0.005), Math.max(5, B * 0.25), 8), '#f0b429');
    if (['container', 'bulk', 'general', 'tanker', 'gas', 'other'].includes(cls)) { // the freefall lifeboat on its ramp behind the accommodation
      const lb = Math.max(5, Math.min(9, L * 0.03)); const g = new THREE.CapsuleGeometry(lb * 0.17, lb * 0.66, 4, 10); g.rotateZ(Math.PI / 2); g.rotateY(0.5); g.translate(xs + L * 0.02 + lb * 0.3, 0, F + bridge.h * 0.25); add(g, '#ff7a1a');
      add(box(xs + L * 0.02 + lb * 0.3, 0, F, lb * 0.9, lb * 0.5, bridge.h * 0.18), '#d5d8dc');
    }
    // mooring bollards in pairs along both edges of the deck, at the bow and the stern
    for (const fx2 of [L / 2 - L * 0.11, L / 2 - L * 0.15, xs + L * 0.035, xs + L * 0.07]) for (const sy of [-1, 1]) { const z = hull.deckZ(fx2); const y = sy * (hull.widthAt(fx2, z - 0.05) - Math.max(0.6, B * 0.04));
      for (const d of [-0.5, 0.5]) add(cyl(fx2 + d * Math.max(0.6, B * 0.03), y, z, Math.max(0.18, B * 0.008), Math.max(0.5, B * 0.02), 8), '#1b1f23'); }
  }
  // draught marks: white figures every metre up the bow and the stern, from the keel to the waterline and above
  for (const x of [L / 2 - L * 0.045, xs + L * 0.012]) for (let z = Math.ceil(-T); z <= Math.min(2, F * 0.5); z += 1) {
    const w = hull.widthAt(x, z); if (w <= 0.05) continue; for (const sy of [-1, 1]) add(box(x, sy * (w + 0.02), z - 0.1, Math.max(0.2, L * 0.002), 0.05, 0.2), '#f4f6f7');
  }
}

/**
 * v2.58 The ship's name as it is painted on real ships: in white or black capitals high on both sides of the bow and
 * across the stern, from the name it broadcasts over AIS. Drawn on a canvas once, as flat decals on the lofted hull.
 */
function shipName(scene, raw, cls, { L, B, T }, F) {
  const text = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9 .\-&'ÄÖÜÅÆØÉ]/g, '').trim().slice(0, 24); const out = [];
  if (!text || cls === 'sail' || L < 12 || typeof document === 'undefined') return out;
  const light = ['car', 'cruise', 'ferry', 'yacht'].includes(cls); const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128;
  const g = cv.getContext('2d'); g.font = '700 92px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = light ? '#1b2a3a' : '#f4f6f7'; g.fillText(text, 512, 68, 1000);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const h = Math.max(0.5, Math.min(3.2, F * 0.22)); const w = h * 8; const hull = hullParts(L, B, T, F, cls === 'yacht' ? 0.35 : L < 60 ? 0.25 : 0.14, { bands: [[-T, F, '#000']], deckC: '#000' });
  const mat = () => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const x = L / 2 - L * 0.12 - w * 0.2; const z = hull.deckZ(x) - h * 0.9;
  for (const sy of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat()); m.rotation.x = Math.PI / 2; if (sy < 0) m.rotation.y = 0; else m.rotation.y = Math.PI;
    m.position.set(x, sy * (hull.widthAt(x, z) + 0.06), z); if (sy > 0) m.rotation.set(Math.PI / 2, Math.PI, 0); else m.rotation.set(Math.PI / 2, 0, 0); m.userData.text = text; scene.add(m); out.push(m); }
  { const xs = -L / 2 - 0.06; const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w, B * 0.8), Math.min(w, B * 0.8) / 8), mat()); m.rotation.set(Math.PI / 2, -Math.PI / 2, 0); m.position.set(xs, 0, F * 0.7); m.userData.text = text; scene.add(m); out.push(m); }
  return out;
}

// v2.60 Under way: the ship at its broadcast speed on open sea, rolling and pitching a little, with its bow and stern
// waves and the wake behind it. A ship moving steadily through deep water leaves Kelvin's pattern: a wedge that opens
// at 19.47 degrees either side of its track whatever the speed (Thomson, 1887), filled with curved transverse crests
// a wavelength of 2πU²/g apart (U its speed, g gravity) and lined by short divergent crests; the stern adds churned,
// propeller-white water down the middle. The crest shapes are drawn to look right, not solved (see docs/ASSUMPTIONS.md).
export const KELVIN_HALF_ANGLE = Math.asin(1 / 3) * 180 / Math.PI; // 19.47°
/** Transverse wave crest spacing in metres for a speed in knots (deep water): λ = 2πU²/g. */
export const wakeWavelength = (kn) => { const u = Math.max(0, +kn || 0) * 0.514444; return (2 * Math.PI * u * u) / 9.81; };
/** Roll period in seconds from the beam (IMO 2008 Intact Stability Code weather criterion: T = 2CB/√GM, C ≈ 0.4)
 *  with a typical laden metacentric height of 1.5 m; and a gentle roll and pitch, smaller on bigger ships. */
export function seaMotion(L, B) {
  const roll = { T: (0.8 * B) / Math.sqrt(1.5), deg: Math.max(0.6, Math.min(4, 4 - L / 90)) };
  const pitch = { T: Math.max(4, 0.55 * Math.sqrt(L)), deg: Math.max(0.15, Math.min(1.5, 1.6 - L / 250)) };
  return { roll, pitch };
}
function wakeMaterial(L, B, kn) {
  const U = Math.max(0.5, kn * 0.514444); const k = 9.81 / (U * U);
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uU: { value: U }, uL: { value: L }, uB: { value: B }, uK: { value: k } },
    vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uU, uL, uB, uK; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      float kelvin(float d, float y){
        if (d <= 0.0) return 0.0;
        float r = abs(y) / d;                                   // tangent of the angle off the track
        float arm = exp(-pow((r - 0.354) / 0.05, 2.0));          // the cusp line at 19.47 degrees
        float inside = smoothstep(0.40, 0.30, r);
        float trans = 0.5 + 0.5 * cos(uK * d * (1.0 - 0.5 * r * r));          // transverse crests, curving back
        float divg = 0.5 + 0.5 * cos(uK * 2.2 * (0.35 * d + 0.95 * abs(y)));  // short divergent crests
        return exp(-d / (uL * 2.5)) * (arm * (0.55 + 0.45 * divg) + inside * 0.22 * trans);
      }
      void main(){
        float x = vP.x; float y = vP.y; float hl = uL * 0.5;
        float a = kelvin(hl - x, y) * 0.8 + kelvin(-hl - x, y) * 0.6;   // the bow's and the stern's wave systems
        float d = -hl - x;
        if (d > 0.0) { float w = uB * 0.6 * (1.0 + sqrt(d / uL)); float c = smoothstep(w, w * 0.4, abs(y));
          float nn = n2(vec2((x + uT * uU) * 0.15, y * 0.3)); a += c * exp(-d / (uL * 3.0)) * (0.55 + 0.45 * nn); }
        a *= 0.5 + 0.5 * n2(vec2((x + uT * uU) * 0.4, y * 0.4));
        gl_FragColor = vec4(0.93, 0.96, 0.98, clamp(a, 0.0, 0.9));
      }` });
}

/** The 3D view: the ship slowly turning on a see-through sea, a quay and a 1.8 m person beside it; v2.60 or under way. */
export function mountShipView(host, meta = {}, { seed = 1, cls: forced = null, name = null, sog = null } = {}) {
  if (!host) return null;
  const c = forced ? { id: forced, label: SHIP_CLASSES[forced].label, how: null } : shipClass(meta); const dims = shipDims(c.id, meta);
  host.innerHTML = `<div class="sv"><p class="repr" role="note">No photograph or 3D scan of this exact ship exists, so this is a representation: a model of its kind at its broadcast length and beam, loaded the way ships of its kind usually are. Its real photo, when one is published, is at the top of this card.</p>${+sog >= 1 ? '<div class="pv-modes sv-modes" role="radiogroup" aria-label="View"><button role="radio" data-svm="quay" aria-checked="true">Alongside</button><button role="radio" data-svm="sea" aria-checked="false">Under way</button></div>' : ''}<canvas class="sv-canvas" role="img" aria-label="3D model of a ${c.label.toLowerCase()}"></canvas><p class="sv-note muted"></p></div>`;
  const canvas = host.querySelector('canvas'); const note = host.querySelector('.sv-note');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { host.querySelector('.sv').innerHTML = `<p class="muted">${c.label}. The 3D ship needs WebGL.</p>`; return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cc4e8);
  const cam = new THREE.PerspectiveCamera(35, 2, 0.1, 20000); cam.up.set(0, 0, 1);
  // v2.47 lit by the whole sky with a filmic curve; the sea is a rippled mirror of that sky that drifts with time
  filmic(renderer, 1.05); scene.add(new THREE.HemisphereLight(0xeef6ff, 0x30404a, 0.6)); const sun = new THREE.DirectionalLight(0xfff4e6, 2.5); sun.position.set(0.5, -0.7, 1); scene.add(sun);
  scene.environment = skyEnvironment(renderer, sun.position, 1);
  // v2.61 the sky itself behind the ship, with a horizon where the sea meets it (was one flat colour)
  const dome = skyDome(sun.position, 1, 100000); scene.add(dome); scene.background = dome.userData.horizon();
  const { geometry, F, top } = buildShip(c.id, dims, seed);
  const ship = new THREE.Mesh(geometry, paint('hull', { vertexColors: true })); const hullG = new THREE.Group(); hullG.add(ship); scene.add(hullG);
  const L = dims.L; const B = dims.B;
  const decals = shipName(scene, name ?? meta.name, c.id, dims, F); // v2.58 its broadcast name on both bows and the stern
  decals.forEach((d) => hullG.add(d)); // v2.60 they roll with the hull
  // v2.49 the Sun's real shadows, as in the plane close-up: the bridge and stacks shade the deck and cargo, and the ship
  // throws its shadow on the quay and (faintly, through the water's own reflection) on the sea. One map sized to the ship.
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; scene.add(sun.target);
  { const half = Math.max(L, B * 3) * 0.7; const sc = sun.shadow.camera; sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.near = 1; sc.far = half * 8; sc.updateProjectionMatrix();
    sun.position.set(0.5, -0.7, 1).normalize().multiplyScalar(half * 3); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = Math.max(0.05, L / 2000); }
  ship.castShadow = true; ship.receiveShadow = true;
  const ripples = seaNormals().clone(); ripples.needsUpdate = true; ripples.repeat.set((L / 12) * 5, (L / 12) * 5); // v2.61 the sea runs out to the horizon haze (was 8 lengths across)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(L * 40, L * 40), new THREE.MeshStandardMaterial({ color: 0x0f3b57, metalness: 0, roughness: 0.08, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.0, transparent: true, opacity: 0.86, depthWrite: false })); sea.receiveShadow = true; scene.add(sea);
  // v2.49 a thin band of churned white water where the hull meets the sea
  const bowK = c.id === 'sail' || c.id === 'yacht' ? 0.35 : L < 60 ? 0.25 : 0.14; const ring = plan(L + Math.max(1, B * 0.12), B * 1.1, bowK); ring.holes.push(plan(L, B, bowK));
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(ring, 6), new THREE.MeshBasicMaterial({ color: 0xe8f1f6, transparent: true, opacity: 0.55, depthWrite: false })); foam.position.z = 0.06; scene.add(foam);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(L * 1.4, Math.max(8, B * 0.8), 2.5), paint('matte', { color: 0x8c8f91 })); quay.position.set(0, B / 2 + Math.max(4, B * 0.4) + 1, 0.4); quay.receiveShadow = true; quay.castShadow = true; scene.add(quay);
  const person = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: 0xff8f3a }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.15, 10), m); b.rotation.x = Math.PI / 2; b.position.z = 1.0; person.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), m); h.position.z = 1.7; person.add(h); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.45, 8), m); l.rotation.x = Math.PI / 2; l.position.z = 0.22; person.add(l); }
  person.position.set(L * 0.3, B / 2 + 2.5, 1.65); scene.add(person);
  // v2.60 under way: the wake, a bigger sea that runs past, a gentle roll and pitch; the quay and person stay ashore
  const kn = Math.max(0, +sog || 0); const motion = seaMotion(L, B);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(L * 7, L * 5.2), wakeMaterial(L, B, kn)); wake.position.set(L / 2 + 2 - L * 3.5, 0, 0.08); wake.visible = false; scene.add(wake);
  const skyC = dome.userData.horizon(); let mode = 'quay';
  const pitches = L / 105;
  const quayNote = () => `${name ?? c.label}${c.how ? ` (from ${c.how})` : ''}, drawn to ${forced ? 'scale' : dims.real ? 'its real size' : 'a typical size'}: ${fmt(L)} m long, ${fmt(B)} m wide, ${fmt(dims.T, 1)} m under water${pitches >= 0.8 ? `, as long as ${fmt(pitches, 1)} football pitches` : ''}. ${cargoWords(c.id, dims)} The orange figure on the quay is a 1.8 m person.`;
  const seaNote = () => `${name ?? c.label} under way at ${fmt(kn, 1)} knots (${fmt(kn * 1.852)} km/h), as it last broadcast. Behind it is its wake: the bow and stern each make a wedge of waves that opens ${fmt(KELVIN_HALF_ANGLE, 1)} degrees either side of the track at any speed, with crests about ${fmt(wakeWavelength(kn))} m apart at this speed, and churned water from the propeller down the middle. It rolls about once every ${fmt(motion.roll.T)} s. The sea and the waves are drawn, not measured.`;
  note.textContent = quayNote();
  function setMode(m) {
    mode = m === 'sea' && kn >= 1 ? 'sea' : 'quay'; const sea2 = mode === 'sea';
    quay.visible = !sea2; person.visible = !sea2; wake.visible = sea2;
    sea.scale.set(sea2 ? 2 : 1, sea2 ? 2 : 1, 1); ripples.repeat.set((L / 12) * 5 * (sea2 ? 2 : 1), (L / 12) * 5 * (sea2 ? 2 : 1));
    scene.fog = sea2 ? new THREE.Fog(skyC, L * 5, L * 20) : new THREE.Fog(skyC, L * 5, L * 18); // v2.61 the sea fades into the horizon haze
    if (!sea2) hullG.rotation.set(0, 0, 0);
    host.querySelectorAll('[data-svm]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.svm === mode)));
    note.textContent = sea2 ? seaNote() : quayNote(); draw(performance.now());
  }
  host.querySelector('.sv-modes')?.addEventListener('click', (e) => { const b = e.target.closest('[data-svm]'); if (b) setMode(b.dataset.svm); });
  let raf = 0; const t0 = performance.now(); const R = Math.max(L * 0.78, top * 2.2);
  function size() { const w = canvas.clientWidth || 300; const h = Math.round(w * 0.55); if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }
  function draw(now) {
    if (!renderer) return; if (!host.isConnected) { dispose(); return; } size();
    const t = (now - t0) / 1000;
    if (mode === 'sea') {
      // from astern and to one side, so the wake opens out behind; the sea runs past at the ship's own speed
      const a = reduceMotion ? -2.5 : -2.5 + Math.sin(t * 0.05) * 0.5; const Rs = R * 1.5;
      cam.position.set(Math.cos(a) * Rs, Math.sin(a) * Rs, Rs * 0.2 + top * 0.35); cam.lookAt(-L * 0.3, 0, Math.max(F * 0.5, top * 0.25)); // v2.61 lower, so the horizon shows
      if (!reduceMotion) {
        const u = kn * 0.514444; const tile = (L * 80) / ((L / 12) * 10); ripples.offset.set((t * u) / tile, t * 0.004);
        hullG.rotation.x = Math.sin((2 * Math.PI * t) / motion.roll.T) * motion.roll.deg * Math.PI / 180;
        hullG.rotation.y = Math.sin((2 * Math.PI * t) / motion.pitch.T + 1.1) * motion.pitch.deg * Math.PI / 180;
        hullG.position.z = Math.sin((2 * Math.PI * t) / (motion.pitch.T * 0.9)) * Math.min(0.6, B * 0.01);
      }
      wake.material.uniforms.uT.value = reduceMotion ? 0 : t;
    } else {
      const a = reduceMotion ? -2.2 : -2.2 + t * 0.18; cam.position.set(Math.cos(a) * R, Math.sin(a) * R, R * 0.38 + top * 0.3); cam.lookAt(0, 0, Math.max(F, top * 0.3));
      if (!reduceMotion) ripples.offset.set(t * 0.012, t * 0.007);
    }
    dome.userData.follow(cam); renderer.render(scene, cam);
  }
  function loop(now) { raf = 0; if (!document.hidden) draw(now); if (renderer && !reduceMotion) raf = requestAnimationFrame(loop); }
  function dispose() { cancelAnimationFrame(raf); raf = 0; if (renderer) { geometry.dispose(); ripples.dispose(); decals.forEach((d) => { d.geometry.dispose(); d.material.map?.dispose(); d.material.dispose(); }); wake.geometry.dispose(); wake.material.dispose(); dome.geometry.dispose(); dome.material.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; } }
  raf = requestAnimationFrame(loop); draw(performance.now());
  return { cls: c, dims, dispose, setMode, stats: () => ({ sky: !!dome.parent, fog: !!scene.fog, mode, quay: quay.visible, wake: wake.visible, kn, wavelength: wakeWavelength(kn), halfAngle: KELVIN_HALF_ANGLE, roll: motion.roll, pitch: motion.pitch, rollNow: hullG.rotation.x, names: decals.length, nameText: decals[0]?.userData.text ?? null, filmic: renderer?.toneMapping === THREE.ACESFilmicToneMapping, env: !!scene.environment, ripples: !!sea.material.normalMap, verts: geometry.attributes.position.count, sunShadow: !!renderer?.shadowMap.enabled && sun.castShadow && ship.castShadow, foam: !!foam.parent }) };
}

// ------------------------------------------------------------------ small side-on pictures for lists (one shared renderer)
let thumbR = null; const thumbs = new Map();
/** A side-on picture of a kind of ship at a given size, as a data URL (cached); null without WebGL. */
export function shipThumb(cls, dims) {
  const key = `${cls}|${Math.round(dims.L)}|${Math.round(dims.B)}`; if (thumbs.has(key)) return thumbs.get(key);
  let url = null;
  try {
    if (!thumbR) { const cv = document.createElement('canvas'); thumbR = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); thumbR.setPixelRatio(1); thumbR.setSize(192, 72, false); }
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff, 0x404850, 2.3)); const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(0.3, -1, 0.8); scene.add(sun);
    const { geometry, top } = buildShip(cls, { ...dims, T: dims.T }, 7); const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); scene.add(mesh);
    const L = dims.L; const zMin = -dims.T * 0.4; const h = Math.max(top - zMin, L / 2.66) * 1.08;
    const cam = new THREE.OrthographicCamera(-L * 0.54, L * 0.54, h * 0.62, -h * 0.46, 0.1, L * 10); cam.up.set(0, 0, 1);
    cam.position.set(-L * 0.12, -L * 3, L * 0.5 + (top + zMin) / 2); cam.lookAt(0, 0, (top + zMin) / 2 - h * 0.08); cam.updateProjectionMatrix();
    thumbR.setClearColor(0x000000, 0); thumbR.render(scene, cam); url = thumbR.domElement.toDataURL('image/png'); geometry.dispose();
  } catch { url = null; }
  thumbs.set(key, url); return url;
}
/** Swap each [data-sv="kind|length|beam|draught"] placeholder under root for its picture, a few at a time after the page
 *  has drawn, so the first picture (which compiles the shaders) never holds up the page. */
export function paintThumbs(root) {
  const todo = [...(root?.querySelectorAll('[data-sv]') ?? [])];
  const step = () => {
    const t0 = performance.now();
    while (todo.length && performance.now() - t0 < 30) {
      const el = todo.shift(); if (!el.isConnected) continue; const [c, L, B, T] = el.dataset.sv.split('|'); const u = shipThumb(c, { L: +L, B: +B, T: +T });
      if (u) { el.innerHTML = `<img class="sv-thumb" src="${u}" alt="" width="96" height="36">`; el.classList.add('has-sv'); } el.removeAttribute('data-sv');
    }
    if (todo.length) setTimeout(step, 16);
  };
  setTimeout(step, 60);
}
