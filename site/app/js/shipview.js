// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: what a ship looks like, and what it carries.
// Ships do not broadcast whether they carry containers, ore or gas: AIS (Automatic Identification System) gives only
// a broad type (cargo, tanker, passenger, fishing...). So the kind of ship is read from that type, its size and its
// name (container lines, gas carriers and car carriers name their ships in recognisable ways), and the page says
// which it was. Each kind is built here in 3D at the ship's real length, beam and draught, loaded with its cargo:
// container stacks in the line's mix of colours, hatch covers over ore and grain, a tanker's pipe deck, the domes
// of a gas carrier, a car carrier's tall box, a cruise ship's decks. The sea is see-through so the part of the hull
// under water, its draught, shows. A 1.8 m person on the quay gives the scale.
// v2.74 Naval and service vessels have kinds of their own (a warship's kind is a best guess from its length, because
// AIS has one type for them all), and seven kinds are shown with a detailed real 3D model where one fits (shipmodels.js):
// the drawn ship shows at once, the real model takes its place when it has loaded, and the note says which is shown.
import { skyEnvironment, filmic, paint, seaNormals, skyDome } from './realism.js';
import { THREE } from '../vendor/vendor.min.mjs';
import { realShipModel, loadShipModel } from './shipmodels.js';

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
  // v2.74 naval and service vessels, which used to fall to the plain 'Ship'
  carrier: { label: 'Aircraft carrier', L: 333, B: 41, T: 11 },
  amphib: { label: 'Amphibious ship', L: 208, B: 32, T: 7 },
  destroyer: { label: 'Destroyer or cruiser', L: 155, B: 19, T: 6.5 },
  frigate: { label: 'Frigate', L: 135, B: 15, T: 5 },
  patrol: { label: 'Corvette or patrol ship', L: 80, B: 12, T: 3.6 },
  patrolboat: { label: 'Patrol boat', L: 25, B: 6, T: 1.6 },
  submarine: { label: 'Submarine', L: 110, B: 10, T: 9 },
  cutter: { label: 'Coast guard or rescue cutter', L: 90, B: 13, T: 4 },
  police: { label: 'Law enforcement boat', L: 15, B: 4.2, T: 1 },
  pilot: { label: 'Pilot boat', L: 16, B: 5, T: 1.4 },
  sar: { label: 'Search and rescue lifeboat', L: 17, B: 5.3, T: 1.4 },
  workboat: { label: 'Harbour workboat', L: 20, B: 6.5, T: 2 },
  dredger: { label: 'Dredger', L: 110, B: 20, T: 7 },
  supply: { label: 'Offshore supply ship', L: 80, B: 18, T: 6 },
  research: { label: 'Research ship', L: 90, B: 17, T: 5.5 },
  icebreaker: { label: 'Icebreaker', L: 120, B: 26, T: 9 },
  hsc: { label: 'High-speed ferry', L: 90, B: 26, T: 3.5 },
  hovercraft: { label: 'Hovercraft', L: 25, B: 12, T: 0.3 },
  medical: { label: 'Hospital ship', L: 150, B: 22, T: 6 },
  other: { label: 'Ship', L: 80, B: 15, T: 5 },
};
const CONTAINER_LINES = /\b(MAERSK|MSC|CMA CGM|COSCO|EVER|OOCL|HAPAG|ONE|YM|YANG MING|ZIM|HMM|APL|WAN HAI|KOTA|X-PRESS|SEASPAN|CONTAINER|NORTHERN|SANTA|BAY BRIDGE|CSCL|SITC|KMTC|TS LINES|EVERGREEN)\b/;
const GAS = /\b(LNG|LPG|GAS|METHANE|ARCTIC|FLEX|CLEAN)\b/;
const CARS = /\b(HIGHWAY|LEADER|GLOVIS|AUTO|HOEGH|HÖEGH|ACE|EUKOR|WALLENIUS|CAR CARRIER|DRIVE|EXPRESS AUTO)\b/;
const BULK = /\b(BULK|BULKER|ORE|CAPE|COAL|GRAIN|MINER|IRON|NAVIOS|STAR BULK|GOLDEN|PACIFIC BASIN)\b/;
const CRUISE = /(OF THE SEAS|PRINCESS|CARNIVAL|AIDA|COSTA|CELEBRITY|NORWEGIAN|QUEEN|VIKING|SILVER|HOLLAND|SEABOURN|MEIN SCHIFF|EXPLORER|ODYSSEY|MSC (WORLD|MERAVIGLIA|BELLISSIMA|GRANDIOSA|SEASIDE|VIRTUOSA|EURIBIA))/;

// v2.74 What a name can say about a naval or service vessel. AIS has one type for every warship (35, "military
// operations"), so the kind of naval ship is a best guess from its length, and the page says so (docs/ASSUMPTIONS.md).
const NAVY_NAME = /\b(WARSHIP|NAVAL VESSEL|NAVY|MARINE NATIONALE|ARMADA)\b|^(USS|HMS|HMAS|HMCS|HMNZS|HNLMS|HDMS|HNOMS|HSWMS|FGS|ROKS|TCG|ESPS|NRP|ORP)\s/;
const SUB_NAME = /\b(SUBMARINE|SUBMERSIBLE)\b|^(SSN|SSK|SSBN|SSGN)\b/;
const CG_NAME = /\b(COAST ?GUARD|COASTGUARD|USCGC?|CCGS|KUSTWACHT|GUARDIA COSTIERA|GUARDACOSTAS?|GARDE[- ]COTES?|KYSTVAKT|KUSTBEVAKNING|KBV)\b/;
const SAR_NAME = /\b(RESCUE|SAR|RNLI|LIFEBOAT|SNSM|DGZRS|KNRM|SALVAMAR|SALVAMENTO|SEENOTRETTER|REDNINGSSELSKAPET)\b/;
const POLICE_NAME = /\b(POLICE|POLIZEI|POLITIE|POLICIA|CUSTOMS|DOUANE|ZOLL|BORDER (FORCE|GUARD)|GUARDIA CIVIL|GUARDIA DI FINANZA|SHERIFF|HARBOU?R (MASTER|PATROL))\b/;
const DREDGE_NAME = /\b(DREDGER?|DREDGING|HOPPER|BAGGER)\b/;
const RESEARCH_NAME = /\b(RESEARCH|SURVEY|SURVEYOR|OCEANOGRAPH\w*|HYDROGRAPH\w*|SEISMIC|R\/V|RV)\b/;
const SUPPLY_NAME = /\b(SUPPLY|SUPPLIER|OFFSHORE|PSV|AHTS|PLATFORM|SUBSEA|STANDBY)\b/;
const ICE_NAME = /\b(ICE ?BREAKER|ISBRYTER|ISBRYTAREN|LEDOKOL|POLAR STAR|POLAR SEA)\b/;
/** The kind of naval ship for a length in metres (null when it broadcast none): [id, what the page says]. */
export function navalKind(L) {
  const by = 'its broadcast type, military, and its length: a best guess, because the Automatic Identification System (AIS) has one type for every warship';
  if (!(L > 0)) return ['frigate', 'its broadcast type, military; it gave no size, so the commonest kind of large warship is shown'];
  if (L >= 275) return ['carrier', by]; if (L >= 180) return ['amphib', by]; if (L >= 140) return ['destroyer', by];
  if (L >= 88) return ['frigate', by]; if (L >= 45) return ['patrol', by]; return ['patrolboat', by];
}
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
    if (L > 0 && L < 130 && DREDGE_NAME.test(name)) return pick('dredger', 'its name');
    if (L > 0 && L < 130 && SUPPLY_NAME.test(name)) return pick('supply', 'its name');
    if (L > 0 && L < 130 && RESEARCH_NAME.test(name)) return pick('research', 'its name');
    return L >= 160 ? pick('bulk', 'its type and size, a best guess (most large cargo ships are bulk carriers)') : pick('general', 'its type and size, a best guess');
  }
  // v2.74 naval and service vessels: the broadcast type first, then what the name says, then the size
  if (SUB_NAME.test(name)) return pick('submarine', 'its name');
  if (CG_NAME.test(name)) return pick(L > 0 && L < 45 ? 'patrolboat' : 'cutter', 'its name, a coast guard vessel, and its size');
  if (t === 35 || NAVY_NAME.test(name)) { const [id, how] = navalKind(L); return pick(id, t === 35 ? how : how.replace('its broadcast type, military,', 'its name, a naval vessel,').replace('its broadcast type, military;', 'its name, a naval vessel;')); }
  if (t === 51 || SAR_NAME.test(name)) return pick(L >= 40 ? 'cutter' : 'sar', t === 51 ? 'its broadcast type, search and rescue, and its size' : 'its name and its size');
  if (t === 50 || (/\bPILOTS?\b/.test(name) && L < 60)) return pick('pilot', t === 50 ? 'its broadcast type' : 'its name');
  if (t === 55 || POLICE_NAME.test(name)) return pick(L >= 45 ? 'cutter' : 'police', t === 55 ? 'its broadcast type, law enforcement, and its size' : 'its name and its size');
  if (t === 33 || DREDGE_NAME.test(name)) return pick('dredger', t === 33 ? 'its broadcast type' : 'its name');
  if (t === 58) return pick(L >= 60 ? 'medical' : 'sar', 'its broadcast type, medical transport, and its size');
  if (t >= 40 && t <= 49) return /\bHOVER/.test(name) ? pick('hovercraft', 'its broadcast type, high-speed craft, and its name') : pick('hsc', 'its broadcast type, high-speed craft');
  if (ICE_NAME.test(name)) return pick('icebreaker', 'its name');
  if (RESEARCH_NAME.test(name)) return pick('research', 'its name');
  if (SUPPLY_NAME.test(name)) return pick('supply', 'its name');
  if (t === 53 || t === 54 || t === 34) return pick(L >= 45 ? 'supply' : 'workboat', `its broadcast type, ${t === 53 ? 'port tender' : t === 54 ? 'anti-pollution vessel' : 'diving support'}, and its size`);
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
    // v2.74 what the naval and service kinds are for (they carry no cargo to count); sizes are what is usual for the kind
    case 'carrier': return 'It carries aircraft, not cargo: a carrier this size has roughly 40 to 75 aircraft and several thousand people on board.';
    case 'amphib': return 'It carries troops, their vehicles and landing craft, with helicopters on its flight deck.';
    case 'destroyer': case 'frigate': return 'A warship: it carries weapons, radars and usually a helicopter, not cargo.';
    case 'patrol': return 'A small warship for coastal waters and patrols; no cargo.';
    case 'patrolboat': return 'A fast boat for patrols close to shore; no cargo.';
    case 'submarine': return 'It was on the surface when it broadcast: a submarine can only be seen on AIS while surfaced.';
    case 'cutter': return 'It patrols, enforces the law at sea and goes to ships in trouble; no cargo.';
    case 'police': return 'It patrols harbours and coasts for the police, customs or border force; no cargo.';
    case 'pilot': return 'It takes harbour pilots out to arriving ships and brings them back; no cargo.';
    case 'sar': return 'It goes out to people and boats in trouble, in any weather, and is built to right itself if it capsizes.';
    case 'workboat': return 'A working boat of the harbour: stores, crews, lines and odd jobs.';
    case 'dredger': return `Very roughly ${fmt(r(L * B * T * 0.35))} cubic metres of sand and mud in its hopper, sucked up from the seabed to keep channels deep.`;
    case 'supply': return 'It carries pipes, containers, fuel and drilling fluids on its long open deck to oil, gas and wind sites at sea.';
    case 'research': return 'It carries scientists and their instruments: winches, a stern frame and laboratories instead of cargo.';
    case 'icebreaker': return 'No cargo: its heavy rounded bow rides up on the ice and breaks it with the ship\'s weight, opening a lane for others.';
    case 'hsc': return `Roughly ${fmt(r(L * B * 0.4))} passengers, often with cars, at 30 knots or more on two slim hulls.`;
    case 'hovercraft': return 'Passengers, on a cushion of air held in by its rubber skirt, so it can cross water, mud and beach alike.';
    case 'medical': return 'A floating hospital: wards and operating theatres instead of cargo, marked with red crosses.';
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

// ------------------------------------------------------------------ v2.74 naval and service vessels, drawn
/** Guard rails: a stanchion every few metres and two rails, following the deck's edge and its rise to the bow. */
function guardRails(add, hull, L, x0, x1, h = 1.1, inset = 0.12, c = '#e9edf0') {
  const n = Math.max(6, Math.min(64, Math.round((x1 - x0) / Math.max(2.2, L / 70)))); const t = Math.max(0.05, Math.min(0.16, L * 0.0007));
  for (const sy of [-1, 1]) { let px = null; let py = 0; let pz = 0;
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const z = hull.deckZ(x); const y = sy * Math.max(0.1, hull.widthAt(x, z - 0.05) - inset);
      add(box(x, y, z, t, t, h), c);
      if (px !== null) for (const k of [1, 0.55]) { const dx = x - px; const dy = y - py; const len = Math.hypot(dx, dy); const g = new THREE.BoxGeometry(len, t * 0.8, t * 0.8); g.rotateZ(Math.atan2(dy, dx)); g.translate((x + px) / 2, (y + py) / 2, (z + pz) / 2 + h * k); add(g, c); }
      px = x; py = y; pz = z; } }
}
const SERVICE = new Set(['carrier', 'amphib', 'destroyer', 'frigate', 'patrol', 'cutter', 'patrolboat', 'police', 'submarine', 'pilot', 'sar', 'workboat', 'dredger', 'supply', 'research', 'icebreaker', 'hsc', 'hovercraft', 'medical']);
/** How much of the length the bow's taper takes, by kind (the deck plan, the foam round the hull and the name all use it). */
export function bowOf(cls, L) {
  if (cls === 'sail' || cls === 'yacht') return 0.35;
  if (['destroyer', 'frigate', 'patrol', 'cutter'].includes(cls)) return 0.3;
  if (['patrolboat', 'police', 'pilot', 'sar', 'workboat'].includes(cls)) return 0.35;
  if (cls === 'carrier' || cls === 'icebreaker') return 0.2;
  if (['amphib', 'dredger', 'supply', 'research', 'medical'].includes(cls)) return 0.17;
  return L < 60 ? 0.25 : 0.14;
}
/**
 * The naval and service kinds, each drawn from its length and beam with what ships of the kind usually carry: a
 * warship's gun, missile cells, raked bridge, pyramid mast, funnels, hangar and flight deck; a carrier's angled deck,
 * island and lifts; an amphibious ship's full-length deck and stern gate; a surfaced submarine's fin and rudder; a
 * cutter's stripe; the small fast boats of pilots, lifeboat crews, police and navies; a dredger's hopper and suction
 * pipes; a supply ship's long working deck; a research ship's stern frame; an icebreaker's twin funnels and
 * helicopter deck; a catamaran ferry's two hulls; a hovercraft's skirt and propellers; a hospital ship's red crosses.
 * These are the usual arrangement of each kind, not a survey of any one ship (docs/ASSUMPTIONS.md, v2.74).
 */
function buildService(cls, { L, B, T }, seed) {
  const P = []; const add = (g, c) => P.push([g, c]); const xs = -L / 2; const R = rng(seed); void R;
  const GREY = '#8a949c'; const UPPER = '#9ba5ac'; const DECK = '#586169'; const DARK = '#23282d'; const WHITE = '#f1f3f4'; const GLASS = '#1c2a36'; const RED = '#9b2a22'; const STEEL = '#c9d0d5';
  const sph = (x, y, z, r, c) => { const g = new THREE.SphereGeometry(r, 12, 8); g.translate(x, y, z); add(g, c); };
  /** A block with a side profile [[x, z], ...] drawn across a width w (raked fronts, funnels, fins). */
  const prof = (pts, w, y = 0) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, y + w / 2, 0); return g; };
  const ring = (x, y, z, r, c, t = 0.1) => { const g = new THREE.RingGeometry(r * (1 - t), r, 28); g.translate(x, y, z); add(g, c); };
  const helo = (x, y, z, r, c = '#f4f6f7') => { ring(x, y, z, r, c); for (const dy of [-0.3, 0.3]) add(box(x, y + dy * r, z, r * 0.7, r * 0.09, 0.03), c); add(box(x, y, z, r * 0.09, r * 0.6, 0.03), c); };
  const dome = (x, y, z, r, c = '#f7f9fa') => { add(cyl(x, y, z, r * 0.4, r * 0.9, 8), UPPER); sph(x, y, z + r * 1.7, r, c); };
  const pole = (x, y, z, r, h, c = STEEL) => add(cyl(x, y, z, r, h, 6), c);
  const slant = (x, y, z, len, r, ang, c, seg = 8) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); g.rotateY(-ang); g.translate(x, y, z); add(g, c); };
  /** A mast: a tapering four-sided tower with yards, a radar bar and lights. Returns its top. */
  const mast = (x, z, h, w, c = UPPER) => { const g = new THREE.CylinderGeometry(w * 0.12, w * 0.5, h, 4); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 4); g.translate(x, 0, z + h / 2); add(g, c);
    for (const [k, ww] of [[0.55, 2.4], [0.8, 1.6]]) add(box(x, 0, z + h * k, w * 0.12, w * ww, w * 0.1), c);
    add(box(x + w * 0.3, 0, z + h * 0.4, w * 0.18, w * 1.5, w * 0.22), '#f4f6f7'); pole(x, 0, z + h, w * 0.05, h * 0.28); add(box(x, 0, z + h * 1.28, 0.35, 0.35, 0.35), '#fdfefe'); return z + h * 1.3; };
  const boat = (x, y, z, len, c = '#3d4a56', top = '#ff7a1a') => { const g = new THREE.CapsuleGeometry(len * 0.16, len * 0.62, 4, 8); g.rotateZ(Math.PI / 2); g.scale(1, 1, 0.7); g.translate(x, y, z + len * 0.12); add(g, c); add(box(x - len * 0.1, y, z + len * 0.2, len * 0.3, len * 0.2, len * 0.12), top); };
  const bands = (c, F, extra = []) => [[-T - 1, -0.15, RED], [-0.15, 0.3, '#1b1f23'], ...extra, [extra.length ? extra[extra.length - 1][1] : 0.3, F * 3, c]];
  const hullOf = (F, bowK, bnd, opt) => { const h = hullParts(L, B, T, F, bowK, { bands: bnd, ...opt }); P.push(...h.parts); return h; };
  /** A stripe painted on both sides of the hull, leaning forward, from the waterline to the deck. */
  const stripe = (hull, x, w, lean, c) => { for (const sy of [-1, 1]) { const z0 = 0.35; const z1 = hull.deckZ(x) - 0.1; const v = []; for (const [xx, z] of [[x, z0], [x + w, z0], [x + w + lean, z1], [x + lean, z1]]) v.push(xx, sy * (hull.widthAt(xx, z) + 0.04), z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(sy > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); add(g, c); } };
  const D = 2.6; let F = 3; let top = 10; let hull = null; let std = true; // std: the usual rudder, propeller, anchors and draught marks
  switch (cls) {
    case 'destroyer': case 'frigate': case 'patrol': case 'cutter': {
      F = Math.max(2.2, L * 0.048); const cut = cls === 'cutter'; const hc = cut ? WHITE : GREY; const sc = cut ? '#f4f1e6' : UPPER; const big = L >= 110; const w = B * 0.72;
      hull = hullOf(F, 0.3, bands(hc, F), { deckC: cut ? '#7b6f5c' : DECK, sheer: 0.55, flare: 0.3, bulb: L > 120 });
      if (cut) { stripe(hull, L * 0.2, L * 0.035, L * 0.03, '#d7301f'); stripe(hull, L * 0.2 - L * 0.012, L * 0.008, L * 0.03, '#1d4e89'); }
      { const gx = L * 0.3; const gz = hull.deckZ(gx); const k = big ? 1 : 0.62; // the gun on the forecastle
        add(cyl(gx, 0, gz, 1.9 * k, 0.5 * k, 12), sc); add(prof([[gx - 2 * k, gz + 0.5 * k], [gx + 1.6 * k, gz + 0.5 * k], [gx + 0.9 * k, gz + 2.6 * k], [gx - 2 * k, gz + 2.6 * k]], 2.6 * k), sc); slant(gx + 3.6 * k, 0, gz + 2 * k, 5.4 * k, 0.16 * k, 0.12, DARK); }
      if (!cut && L >= 100) { const vx = L * 0.215; const vz = hull.deckZ(vx); add(box(vx, 0, vz, L * 0.045, B * 0.42, 0.45), '#6f7880'); for (let i = 0; i < 4; i++) add(box(vx + (i - 1.5) * L * 0.011, 0, vz + 0.45, 0.12, B * 0.42, 0.04), DARK); for (const k of [-0.5, 0, 0.5]) add(box(vx, k * B * 0.2, vz + 0.45, L * 0.045, 0.12, 0.04), DARK); } // missile cells set in the deck
      const b0 = L * 0.15; const b1 = -L * 0.03; const hb = D * (big ? 4 : L >= 60 ? 3 : 2);
      add(box((b0 + b1) / 2 - L * 0.01, 0, F, (b0 - b1) * 1.25, w * 1.12, D), sc); // the deckhouse the bridge stands on
      add(prof([[b1, F + D], [b0, F + D], [b0 - hb * 0.28, F + D + hb], [b1, F + D + hb]], w), sc);
      { const g = new THREE.BoxGeometry(0.12, w * 0.92, hb * 0.2); g.rotateY(-Math.atan(0.28)); g.translate(b0 - hb * 0.28 * 0.86 + 0.06, 0, F + D + hb * 0.84); add(g, GLASS); }
      add(box(b0 - hb * 0.28 - (b0 - b1) * 0.2, 0, F + D + hb * 0.76, (b0 - b1) * 0.4, w * 1.006, hb * 0.16), GLASS); // the bridge windows, front and sides
      add(box(b0 - hb * 0.3 - 1.2, 0, F + D + hb * 0.68, 1.8, Math.min(B * 0.98, w * 1.3), 0.25), sc); // bridge wings
      for (let z = F + D + 1.4; z < F + D + hb * 0.66; z += D) for (const sy of [-1, 1]) for (let i = 0; i < 4; i++) add(cyl(b1 + (b0 - b1) * (0.2 + i * 0.16), sy * (w / 2 + 0.02), z, 0.22, 0.01, 8).rotateX(0), GLASS); // (flat discs lie on the deckhouse side as portholes are too small to matter at this size)
      if (cls === 'destroyer') for (const sy of [-1, 1]) { const g = new THREE.CylinderGeometry(hb * 0.24, hb * 0.24, 0.2, 8); g.rotateZ(Math.PI / 8); g.translate(b0 - hb * 0.5, sy * (w / 2 + 0.05), F + D + hb * 0.38); add(g, '#737d85'); } // flat radar panels on the bridge sides
      const mx = (b0 + b1) / 2 - L * 0.01; const mh = Math.max(5, L * 0.085); top = mast(mx, F + D + hb, mh, Math.max(1.6, B * 0.2), cut ? WHITE : '#7f8990');
      dome(b0 - hb * 0.6, 0, F + D + hb, Math.max(0.5, B * 0.045));
      // amidships: funnels on a deckhouse, boats in davits, canisters
      const m0 = b1; const m1 = -L * 0.16; add(box((m0 + m1) / 2, 0, F, m0 - m1, w * 0.96, D * (big ? 2 : 1)), sc);
      const nf = cls === 'destroyer' ? 2 : 1; const fz = F + D * (big ? 2 : 1); const fh = Math.max(3.5, L * 0.045);
      for (let i = 0; i < nf; i++) { const fx = nf === 2 ? (i ? m1 + L * 0.03 : m0 - L * 0.045) : (m0 + m1) / 2 - L * 0.01; const a = Math.max(1.6, L * 0.022);
        add(prof([[fx - a, fz], [fx + a, fz], [fx + a * 0.55, fz + fh], [fx - a * 1.15, fz + fh]], w * 0.42), sc); add(prof([[fx - a * 1.13, fz + fh * 0.86], [fx + a * 0.6, fz + fh * 0.86], [fx + a * 0.55, fz + fh * 1.02], [fx - a * 1.15, fz + fh * 1.02]], w * 0.43), DARK);
        if (cut) add(box(fx - a * 0.2, 0, fz + fh * 0.5, a * 1.5, w * 0.425, fh * 0.14), '#d7301f'); }
      if (!cut && big) for (const sy of [-1, 1]) for (const k of [0, 1]) slant((m0 + m1) / 2 + L * 0.02, sy * (w * 0.2 + k * 0.9), fz + 1.2, Math.max(4, L * 0.03), 0.38, sy * 0 + 0.45, '#7f8990'); // anti-ship missile canisters, angled up
      for (const sy of [-1, 1]) { const bl = Math.max(4, Math.min(8, L * 0.05)); boat((m0 + m1) / 2 - L * 0.035, sy * (w * 0.5 + bl * 0.12), F + D * 0.9, bl, cut ? '#ff7a1a' : '#3d4a56', cut ? '#f4f6f7' : '#2b3035'); for (const d of [-0.3, 0.3]) add(box((m0 + m1) / 2 - L * 0.035 + bl * d, sy * w * 0.5, F, 0.22, 0.22, D * 1.6), STEEL);
        for (let i = 0; i < 3; i++) slant(m0 - L * 0.01 - i * 1.5, sy * (w * 0.48 + 0.4), F + D * (big ? 2 : 1) + 0.4, 1.2, 0.3, 0, '#f4f6f7'); } // life raft canisters
      // aft: the hangar, a close-in gun on its roof, and the flight deck
      const h0 = m1; const h1 = -L * 0.27; const hh = D * (L >= 80 ? 2 : 1.4);
      if (L >= 70) { add(box((h0 + h1) / 2, 0, F, h0 - h1, w * 0.94, hh), sc); add(box(h1 - 0.06, 0, F + 0.2, 0.12, w * 0.7, hh * 0.82), '#5f686f'); for (let i = 1; i < 5; i++) add(box(h1 - 0.1, 0, F + 0.2 + hh * 0.82 * i / 5, 0.08, w * 0.7, 0.07), '#4a5258'); // the hangar door
        if (!cut) { add(cyl(h1 + L * 0.03, 0, F + hh, 0.8, 1.4, 10), '#f4f6f7'); sph(h1 + L * 0.03, 0, F + hh + 1.9, 0.8, '#f4f6f7'); slant(h1 + L * 0.03 - 1, 0, F + hh + 1.3, 1.6, 0.1, -0.2, DARK); } else dome(h1 + L * 0.03, 0, F + hh, 0.8); }
      { const fx = (h1 + xs) / 2 + L * 0.005; const fzz = F + 0.06; const r = Math.min(B * 0.3, (h1 - xs) * 0.3); helo(fx, 0, fzz, r); add(box(fx, 0, fzz, (h1 - xs) * 0.8, 0.14, 0.03), '#f4f6f7'); for (const sy of [-1, 1]) add(box(fx, sy * hull.widthAt(fx, F - 0.1) * 0.86, fzz, (h1 - xs) * 0.8, 0.14, 0.03), '#f4d03f'); }
      pole(L / 2 - L * 0.012, 0, hull.deckZ(L / 2 - L * 0.012), 0.07, Math.max(2, L * 0.02)); pole(xs + L * 0.01, 0, F, 0.07, Math.max(2.5, L * 0.025));
      guardRails(add, hull, L, xs + L * 0.015, L / 2 - L * 0.02, 1.0, 0.1, cut ? '#e9edf0' : '#b8c0c6');
      break;
    }
    case 'carrier': case 'amphib': {
      const cv = cls === 'carrier'; const deckW = cv ? Math.max(B, L * 0.2) : B; const hullB = cv ? Math.min(B, L * 0.125) : B * 0.96; F = Math.max(12, L * (cv ? 0.058 : 0.07)); // deckW: a Nimitz is 41 m wide at the waterline, 77 m across the flight deck with its lifts
      const h = hullParts(L * 0.985, hullB, T, F - 1.2, cv ? 0.2 : 0.17, { bands: bands(GREY, F), deckC: '#3e454b', sheer: 0, flare: cv ? 0.9 : 0.15, bulb: true }); P.push(...h.parts); hull = h; std = false;
      const hw = deckW / 2; const xf = L / 2; const dk = new THREE.Shape(); // the flight deck's outline, seen from above (y is to port)
      if (cv) { dk.moveTo(xs, -hw * 0.62); dk.lineTo(xs + L * 0.1, -hw * 0.98); dk.lineTo(L * 0.2, -hw * 0.98); dk.lineTo(L * 0.34, -hw * 0.5); dk.lineTo(xf - L * 0.02, -hw * 0.42); dk.lineTo(xf, -hw * 0.3); dk.lineTo(xf, hw * 0.3); dk.lineTo(xf - L * 0.02, hw * 0.42);
        dk.lineTo(L * 0.18, hw * 0.55); dk.lineTo(L * 0.1, hw); dk.lineTo(-L * 0.2, hw); dk.lineTo(-L * 0.3, hw * 0.62); dk.lineTo(xs, hw * 0.6); }
      else { dk.moveTo(xs, -hw); dk.lineTo(xf - L * 0.1, -hw); dk.lineTo(xf, -hw * 0.45); dk.lineTo(xf, hw * 0.45); dk.lineTo(xf - L * 0.1, hw); dk.lineTo(xs, hw); }
      dk.closePath(); add(slab(dk, F - 1.2, F), '#454c52'); { const g = new THREE.ShapeGeometry(dk); g.translate(0, 0, F + 0.02); add(g, '#3a4046'); }
      const mark = (x0, y0, x1, y1, wd, c) => { const len = Math.hypot(x1 - x0, y1 - y0); const g = new THREE.BoxGeometry(len, wd, 0.03); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, F + 0.06); add(g, c); };
      const ix = cv ? -L * 0.13 : L * 0.02; const il = cv ? L * 0.075 : L * 0.22; const iw = Math.max(5, deckW * (cv ? 0.11 : 0.2)); const iy = -(hw - iw / 2 - 0.6); const ih = D * (cv ? 6 : 5); // the island, to starboard
      add(prof([[ix - il / 2, F], [ix + il / 2, F], [ix + il / 2 - ih * 0.12, F + ih], [ix - il / 2 + ih * 0.06, F + ih]], iw, iy), UPPER);
      for (const k of [0.62, 0.8]) add(box(ix, iy, F + ih * k, il * 0.86, iw * 1.01, ih * 0.07), GLASS); add(box(ix + il * 0.2, iy, F + ih, il * 0.5, iw * 1.25, 0.4), UPPER); // two rows of windows: the navigating bridge and flying control
      top = mast(ix - il * 0.05, F + ih, Math.max(9, L * 0.045), Math.max(3, iw * 0.5), '#7f8990'); dome(ix + il * 0.3, iy, F + ih + 0.4, Math.max(1.2, iw * 0.2)); dome(ix - il * 0.36, iy, F + ih, Math.max(1, iw * 0.16));
      if (!cv) { for (const dx of [-0.2, 0.12]) { const fx = ix + il * dx; const a = il * 0.07; add(prof([[fx - a, F + ih], [fx + a, F + ih], [fx + a * 0.7, F + ih + D * 1.6], [fx - a * 1.1, F + ih + D * 1.6]], iw * 0.6, iy), UPPER); add(box(fx - a * 0.2, iy, F + ih + D * 1.6, a * 1.8, iw * 0.62, 0.5), DARK); } }
      if (cv) { // the angled landing deck, the catapult tracks, the lifts and aircraft parked along the starboard side
        const ax0 = xs + L * 0.02; const ay0 = -hw * 0.18; const ax1 = L * 0.17; const ay1 = hw * 0.72; mark(ax0, ay0, ax1, ay1, 0.5, '#f4d03f'); const nx = -(ay1 - ay0) / Math.hypot(ax1 - ax0, ay1 - ay0) * hw * 0.42; const ny = (ax1 - ax0) / Math.hypot(ax1 - ax0, ay1 - ay0) * hw * 0.42;
        mark(ax0 + nx, ay0 + ny, ax1 + nx, ay1 + ny, 0.45, '#f4f6f7'); mark(ax0 - nx, ay0 - ny, ax1 - nx, ay1 - ny, 0.45, '#f4f6f7'); for (let i = 1; i <= 4; i++) { const k = 0.1 + i * 0.045; mark(ax0 + (ax1 - ax0) * k + nx * 0.9, ay0 + (ay1 - ay0) * k + ny * 0.9, ax0 + (ax1 - ax0) * k - nx * 0.9, ay0 + (ay1 - ay0) * k - ny * 0.9, 0.18, DARK); } // arrester wires
        for (const [y0, y1] of [[-hw * 0.2, -hw * 0.24], [hw * 0.16, hw * 0.2]]) mark(L * 0.18, y0, xf - L * 0.015, y1, 0.6, '#2a2f34'); mark(-L * 0.05, hw * 0.3, L * 0.14, hw * 0.52, 0.6, '#2a2f34'); mark(L * 0.2, 0, xf - L * 0.02, 0, 0.3, '#f4f6f7');
        for (const [lx, sy] of [[L * 0.2, -1], [L * 0.02, -1], [-L * 0.26, -1], [-L * 0.24, 1]]) { const lw = L * 0.065; const ld = deckW * 0.13; const y = sy * (hw * (sy < 0 ? 0.98 : 1) + ld * 0.12); add(box(lx, y, F - 1.2, lw, ld, 1.2), '#454c52'); add(box(lx, y, F + 0.02, lw * 0.96, ld * 0.94, 0.03), '#3a4046'); for (const d of [-0.5, 0.5]) mark(lx + lw * d, y - ld * 0.47, lx + lw * d, y + ld * 0.47, 0.25, '#f4d03f');
          add(box(lx, sy * (hullB * 0.5 + (hw - hullB * 0.5) * 0.45), F * 0.48, lw * 1.1, 0.4, F * 0.3), '#1f2428'); } // the hangar opening behind each lift
        const jet = (x, y, a) => { const s2 = new THREE.Shape(); s2.moveTo(9, 0); s2.lineTo(1.5, 1.1); s2.lineTo(-3, 5.8); s2.lineTo(-5.5, 5.8); s2.lineTo(-4, 1.2); s2.lineTo(-8, 2.6); s2.lineTo(-8.6, 0); s2.lineTo(-8, -2.6); s2.lineTo(-4, -1.2); s2.lineTo(-5.5, -5.8); s2.lineTo(-3, -5.8); s2.lineTo(1.5, -1.1); s2.closePath();
          const g = new THREE.ExtrudeGeometry(s2, { depth: 1.1, bevelEnabled: false }); g.rotateZ(a); g.translate(x, y, F + 1.3); add(g, '#aeb6bc'); const fin = new THREE.BoxGeometry(3, 0.25, 2.6); fin.translate(-6.5, 0, 1.6); fin.rotateZ(a); fin.translate(x, y, F + 1.6); add(fin, '#aeb6bc'); for (const d of [[4, 0], [-3, 2], [-3, -2]]) { const leg = new THREE.BoxGeometry(0.3, 0.3, 1.3); leg.translate(d[0], d[1], -0.65); leg.rotateZ(a); leg.translate(x, y, F + 1.3); add(leg, DARK); } };
        for (let i = 0; i < 7; i++) jet(L * 0.3 + i * L * 0.024, -hw * 0.34 + i * hw * 0.012, 2.3); for (let i = 0; i < 5; i++) jet(-L * 0.2 - i * L * 0.028, -hw * 0.78 + i * 0.4, 1.9); for (let i = 0; i < 3; i++) jet(-L * 0.36 - i * L * 0.03, hw * 0.3, -1.2);
      } else { // landing spots down the port side, a stern gate for the landing craft, a crane abaft the island
        for (let i = 0; i < 6; i++) { const x = xs + L * 0.1 + i * L * 0.135; ring(x, hw * 0.4, F + 0.06, Math.min(hw * 0.32, L * 0.03), '#f4f6f7', 0.08); add(box(x, hw * 0.4, F + 0.06, 0.3, Math.min(hw * 0.5, L * 0.045), 0.03), '#f4f6f7'); }
        mark(xs + L * 0.02, hw * 0.4, xf - L * 0.08, hw * 0.4, 0.3, '#f4d03f'); mark(xs + L * 0.02, -hw * 0.12, xf - L * 0.08, -hw * 0.12, 0.3, '#f4f6f7');
        add(box(xs + 0.25, 0, 0.6, 0.5, hullB * 0.62, F * 0.55), '#2b3035'); for (let k = 1; k < 4; k++) add(box(xs + 0.05, 0, 0.6 + F * 0.55 * k / 4, 0.3, hullB * 0.62, 0.18), '#4a5258');
        pole(ix - il * 0.62, iy, F, 0.5, D * 3, '#f0b429'); slant(ix - il * 0.62 - 5, iy, F + D * 3 + 2, 12, 0.3, -0.35, '#f0b429'); for (const sy of [-1, 1]) for (const k of [0.25, -0.2]) boat(L * k, sy * (hullB / 2 + 1.2), F * 0.55, Math.min(11, L * 0.05)); }
      for (const [x, y] of cv ? [[xs + L * 0.04, -hw * 0.56], [L * 0.24, hw * 0.52], [xf - L * 0.05, -hw * 0.4]] : [[xs + L * 0.02, -hw * 0.9], [xf - L * 0.12, hw * 0.8]]) { add(cyl(x, y, F, 0.9, 1.5, 10), '#f4f6f7'); sph(x, y, F + 2, 0.9, '#f4f6f7'); } // close-in guns at the deck edge
      { const n = 40; const pts = dk.getPoints(); for (let i = 0; i < pts.length; i++) { const a = pts[i]; const b = pts[(i + 1) % pts.length]; const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 1) continue; const g = new THREE.BoxGeometry(len, 0.9, 0.5); g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x)); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, F - 1.0); add(g, '#2f353a'); } void n; } // the safety nets and walkway round the deck edge
      break;
    }
    case 'submarine': {
      std = false; const r = B / 2; const zc = Math.max(r - T, -r * 0.82); F = Math.max(0.3, zc + r); // surfaced: most of the hull is under water
      { const g = new THREE.CapsuleGeometry(r, Math.max(1, L * 0.72 - 2 * r), 12, 32); g.rotateZ(Math.PI / 2); g.translate(L * 0.14, 0, zc); add(g, '#1c1f22');
        const tail = new THREE.ConeGeometry(r, L * 0.3, 32, 4, true); tail.rotateZ(Math.PI / 2); tail.translate(xs + L * 0.15, 0, zc); add(tail, '#1c1f22'); }
      { // the flood holes: rows of slots low down each side of the casing, where the sea runs in and out of the free-flooding space
        const zh = zc + r * 0.9; const half = Math.sqrt(Math.max(0, r * r - (zh - zc) ** 2)); const n = Math.max(20, Math.min(90, Math.round(L * 0.6)));
        for (const sy of [-1, 1]) for (let i = 0; i < n; i++) { const x = -L * 0.18 + (L * 0.58 * i) / (n - 1); if (Math.abs(x - L * 0.2) < Math.max(6, L * 0.11) * 0.55) continue; add(box(x, sy * (half + 0.02), zh - 0.12, Math.max(0.35, L * 0.004), 0.06, 0.24), '#0b0c0d'); } }
      add(box(L * 0.1, 0, zc + r * 0.97, L * 0.62, r * 0.5, r * 0.06), '#2a2e32'); // the flat casing on top, to walk on
      const sx = L * 0.2; const sl = Math.max(6, L * 0.11); const sh = r * 1.15; const sz = zc + r * 0.9; // the fin (sail)
      add(prof([[sx - sl / 2, sz], [sx + sl / 2, sz], [sx + sl / 2 - sh * 0.18, sz + sh], [sx - sl / 2 + sh * 0.05, sz + sh]], r * 0.42), '#1c1f22'); { const g = new THREE.CylinderGeometry(r * 0.21, r * 0.21, sh * 0.99, 12, 1, false, -Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.rotateZ(-Math.PI / 2); g.translate(sx + sl / 2 - sh * 0.09, 0, sz + sh / 2); add(g, '#1c1f22'); }
      for (const sy of [-1, 1]) add(box(sx + sl * 0.1, sy * r * 0.55, sz + sh * 0.5, sl * 0.3, r * 0.7, 0.18), '#1c1f22'); // the hydroplanes on the fin
      for (const [dx, hh, rr, c] of [[0.2, 0.9, 0.09, '#8f9aa3'], [0, 1.3, 0.07, '#8f9aa3'], [-0.2, 0.6, 0.12, '#5d666d'], [-0.32, 0.4, 0.05, '#c9d0d5']]) pole(sx + sl * dx, 0, sz + sh, Math.max(0.05, rr * r * 0.25), sh * hh, c); // periscope, radio and radar masts
      add(box(sx + sl * 0.33, 0, sz + sh, sl * 0.25, r * 0.36, 0.5), '#1c1f22'); add(box(sx + sl * 0.33, 0, sz + sh + 0.5, sl * 0.2, r * 0.3, 0.25), GLASS); // the bridge cockpit at the top of the fin
      add(prof([[xs + L * 0.02, zc], [xs + L * 0.07, zc], [xs + L * 0.055, zc + r * 1.55], [xs + L * 0.025, zc + r * 1.55]], 0.3), '#1c1f22'); add(prof([[xs + L * 0.02, zc], [xs + L * 0.07, zc], [xs + L * 0.055, zc - r * 1.3], [xs + L * 0.025, zc - r * 1.3]], 0.3), '#1c1f22'); // upper and lower rudders
      for (const sy of [-1, 1]) add(box(xs + L * 0.045, sy * r * 0.8, zc - 0.1, L * 0.04, r * 1.2, 0.2), '#1c1f22'); // stern planes
      { const pd = r * 1.1; for (let k = 0; k < 7; k++) { const bl = new THREE.BoxGeometry(pd * 0.06, pd * 0.22, pd * 0.5); bl.rotateX(-0.5); bl.translate(0, 0, pd * 0.27); bl.rotateX((k / 7) * Math.PI * 2); bl.translate(xs + L * 0.004, 0, zc); add(bl, '#c49a4a'); } }
      for (const k of [0.42, 0.3, -0.1]) { const g = new THREE.CircleGeometry(r * 0.13, 12); g.translate(L * k, 0, zc + r * 1.035); add(g, '#3a3f44'); } // hatches
      for (let z = Math.ceil(zc - r * 0.5); z <= 1; z += 1) { const w = Math.sqrt(Math.max(0, r * r - (z - zc) ** 2)); for (const sy of [-1, 1]) add(box(L * 0.4, sy * (w + 0.03), z - 0.1, 0.3, 0.05, 0.2), '#f4f6f7'); } // draught marks
      { const n = 10; for (const sy of [-1, 1]) for (let i = 0; i <= n; i++) { const x = sx - sl * 0.15 + sl * 0.48 * i / n; add(box(x, sy * r * 0.17, sz + sh, 0.05, 0.05, 1.0), '#b8c0c6'); } for (const sy of [-1, 1]) add(box(sx + sl * 0.09, sy * r * 0.17, sz + sh + 1.0, sl * 0.48, 0.05, 0.05), '#b8c0c6'); } // a rail round the bridge at the top of the fin, rigged when surfaced
      for (const k of [0.36, -0.05]) { add(cyl(L * k, 0, zc + r * 1.03, r * 0.11, 0.25, 16), '#2a2e32'); add(cyl(L * k, 0, zc + r * 1.03 + 0.25, r * 0.06, 0.12, 16), '#33383d'); } // the escape hatches' raised trunks
      add(cyl(L * 0.44, r * 0.18, zc + r * 1.0, 0.35, 0.5, 12), '#2a2e32'); add(cyl(L * 0.44, -r * 0.18, zc + r * 1.0, 0.35, 0.5, 12), '#2a2e32'); // mooring bollards and capstan forward
      top = sz + sh * 2.3; break;
    }
    case 'patrolboat': case 'police': case 'pilot': case 'sar': case 'workboat': {
      F = Math.max(0.9, L * 0.075); const [hc, sc, dc] = { patrolboat: [GREY, UPPER, DECK], police: ['#1d3557', WHITE, '#7b8794'], pilot: ['#1b1f23', '#f39c12', '#4a5258'], sar: ['#1d3a6b', '#f26a1b', '#59626a'], workboat: ['#1f4d3a', WHITE, '#4a5258'] }[cls];
      hull = hullOf(F, 0.35, bands(hc, F), { deckC: dc, sheer: 0.6, flare: 0.35 });
      if (cls !== 'patrolboat' && cls !== 'police') add(slab(plan(L * 1.012, B * 1.05, 0.35), F * 0.58, F * 0.84), '#141618'); // the rubber fender all round
      if (cls === 'police') stripe(hull, L * 0.12, L * 0.05, L * 0.04, '#f4f6f7');
      const long = cls === 'sar' || cls === 'pilot'; const a0 = L * (cls === 'workboat' ? 0.3 : 0.2); const a1 = -L * (long ? 0.2 : cls === 'workboat' ? 0.02 : 0.12); const hh = Math.max(2.1, L * 0.115); const w = B * 0.64; const rk = 0.5;
      add(prof([[a1 - hh * 0.12, F], [a0, F], [a0 - hh * rk, F + hh], [a1, F + hh]], w), sc);
      { const g = new THREE.BoxGeometry(0.08, w * 0.9, hh * 0.52); g.rotateY(-Math.atan(rk)); g.translate(a0 - hh * rk * 0.66 + 0.05, 0, F + hh * 0.66); add(g, GLASS); } // the raked windscreen
      add(box((a0 - hh * rk + a1) / 2 - 0.1, 0, F + hh * 0.5, (a0 - hh * rk - a1) * 0.86, w * 1.012, hh * 0.3), GLASS); add(box((a0 - hh * rk + a1) / 2, 0, F + hh, (a0 - hh * rk - a1) * 1.06, w * 1.08, 0.12), sc === WHITE ? '#e3e7ea' : sc);
      const mx = (a0 + a1) / 2 - hh * 0.3; const mh = Math.max(1.6, L * 0.1); // the mast: radar, lights and aerials
      for (const sy of [-1, 1]) { const g = new THREE.BoxGeometry(0.12, 0.12, mh * 1.05); g.rotateX(sy * 0.22); g.translate(mx, sy * w * 0.2, F + hh + mh * 0.5); add(g, STEEL); } add(box(mx, 0, F + hh + mh * 0.62, 0.5, w * 0.5, 0.1), STEEL); add(box(mx, 0, F + hh + mh * 0.66, 0.3, Math.max(1, w * 0.42), 0.16), '#f4f6f7'); add(box(mx, 0, F + hh + mh, 0.25, 0.25, 0.25), '#fdfefe');
      pole(mx - 0.4, w * 0.3, F + hh, 0.03, mh * 1.5, '#e9edf0'); pole(mx - 0.4, -w * 0.3, F + hh, 0.03, mh * 1.3, '#e9edf0'); sph(mx + 0.9, 0, F + hh + 0.35, Math.max(0.22, L * 0.012), '#f7f9fa');
      top = F + hh + mh * 1.5;
      if (cls === 'patrolboat') { const gx = L * 0.3; const gz = hull.deckZ(gx); add(cyl(gx, 0, gz, 0.5, 0.9, 8), UPPER); slant(gx + 1, 0, gz + 1.05, 2.2, 0.06, 0.1, DARK); add(box(gx - 0.1, 0, gz + 0.8, 0.7, 0.5, 0.45), UPPER); boat(-L * 0.3, 0, F + 0.3, Math.min(6, L * 0.2), '#3d4a56', '#2b3035'); add(box(-L * 0.3, 0, F, L * 0.22, B * 0.4, 0.3), DECK); }
      if (cls === 'police') { add(box(mx + 1.2, 0, F + hh + 0.12, 0.3, w * 0.6, 0.18), '#1f6fd6'); boat(-L * 0.3, 0, F + 0.25, Math.min(4.5, L * 0.22), '#3d4a56', '#f4f6f7'); }
      if (cls === 'pilot') { for (const sy of [-1, 1]) { for (let i = 0; i < 7; i++) add(box(a0 + L * 0.02 - i * (a0 - a1) / 6, sy * (w / 2 + 0.28), F, 0.06, 0.06, 1.05), '#f4f6f7'); add(box((a0 + a1) / 2 + L * 0.01, sy * (w / 2 + 0.28), F + 1.05, (a0 - a1) * 1.04, 0.07, 0.07), '#f4f6f7'); } // the hand rails pilots hold as they step across
        add(box(a0 + L * 0.08, 0, hull.deckZ(a0 + L * 0.08), L * 0.1, B * 0.4, 0.08), '#c0392b'); } // the boarding area forward, painted red
      if (cls === 'sar') { add(prof([[a1 - L * 0.1, F], [a1 - hh * 0.12, F], [a1, F + hh * 0.7], [a1 - L * 0.08, F + hh * 0.7]], w * 0.9), sc); for (const sy of [-1, 1]) { const g = new THREE.TorusGeometry(0.38, 0.1, 6, 14); g.rotateX(Math.PI / 2); g.translate(a1 + L * 0.06, sy * (w / 2 + 0.06), F + hh * 0.55); add(g, '#f4f6f7'); }
        add(box(xs + L * 0.1, 0, F, L * 0.12, B * 0.7, 0.07), '#c8a165'); boat(xs + L * 0.11, 0, F + 0.1, Math.min(3.8, L * 0.2), '#3d4a56', '#f26a1b'); } // the survivors' cabin aft, lifebuoys, and the small boat on the stern
      if (cls === 'workboat') { for (const sy of [-1, 1]) { add(box(L / 2 - L * 0.04, sy * B * 0.16, F * 0.5, 0.4, B * 0.18, F * 0.9), '#141618'); for (let k = 0; k < 5; k++) { const x = -L * 0.36 + k * L * 0.16; const tr = Math.max(0.32, B * 0.05); const g = new THREE.TorusGeometry(tr, tr * 0.38, 6, 12); g.rotateX(Math.PI / 2); g.translate(x, sy * (hull.widthAt(x, F * 0.6) + tr * 0.3), F * 0.62); add(g, '#111315'); } } // push knees and tyre fenders
        pole(-L * 0.2, B * 0.2, F, 0.16, hh * 1.1, '#f0b429'); slant(-L * 0.2 - L * 0.07, B * 0.2, F + hh * 1.1 + L * 0.02, L * 0.16, 0.1, -0.3, '#f0b429'); add(box(-L * 0.3, -B * 0.1, F, L * 0.12, B * 0.3, 0.9), '#2f6f9f'); add(box(-L * 0.4, 0, F, 0.4, B * 0.4, 0.7), '#34495e'); } // a deck crane, a store box and the towing bitts
      guardRails(add, hull, L, cls === 'pilot' ? L * 0.34 : L * 0.2, L / 2 - L * 0.03, 0.85, 0.07, '#cfd6dc'); guardRails(add, hull, L, xs + L * 0.02, a1 - L * 0.02, 0.85, 0.07, '#cfd6dc');
      break;
    }
    case 'dredger': case 'supply': case 'research': case 'icebreaker': case 'medical': {
      F = Math.max(2.4, L * (cls === 'icebreaker' ? 0.075 : cls === 'supply' ? 0.05 : 0.055));
      const hc = { dredger: '#1f3b57', supply: '#c0392b', research: '#1d4e89', icebreaker: '#b5281c', medical: WHITE }[cls]; const sc = cls === 'icebreaker' ? '#efe2b8' : WHITE;
      hull = hullOf(F, bowOf(cls, L), bands(hc, F, cls === 'medical' ? [[0.3, F * 0.5, WHITE], [F * 0.5, F * 0.64, '#2e7d4f']] : []), { deckC: cls === 'supply' ? '#6d5a48' : cls === 'medical' ? '#8a9198' : '#4f5a62', sheer: cls === 'icebreaker' ? 0.5 : 0.35, flare: cls === 'icebreaker' ? 0.3 : 0.14, bulb: cls === 'medical' });
      const house = (x0, x1, w, decks, c = sc, glass = true) => { let z = F; let a0 = x0; const a1 = x1; let ww = w; for (let i = 0; i < decks; i++) { add(box((a0 + a1) / 2, 0, z, a0 - a1, ww, D), c); if (glass) { add(box(a0 + 0.02, 0, z + D * 0.5, 0.08, ww * 0.86, D * 0.3), GLASS); for (const sy of [-1, 1]) add(box((a0 + a1) / 2, sy * (ww / 2 + 0.02), z + D * 0.5, (a0 - a1) * 0.88, 0.08, D * 0.3), GLASS); } z += D; if (i >= 1) { a0 -= (x0 - x1) * 0.04; ww *= 0.96; } } return z; };
      const wheel = (x0, x1, w, z, c = sc) => { add(box((x0 + x1) / 2, 0, z, x0 - x1, w, D), c); add(box(x0 - 0.3, 0, z + D * 0.42, 0.7, w * 1.01, D * 0.42), GLASS); add(box((x0 + x1) / 2 + (x0 - x1) * 0.15, 0, z + D * 0.42, (x0 - x1) * 0.62, w * 1.012, D * 0.42), GLASS); add(box((x0 + x1) / 2, 0, z + D, (x0 - x1) * 1.08, Math.min(B, w * 1.3), 0.22), c); return z + D + 0.22; };
      const funnel = (x, y, z, a, h, w, c, cap = DARK) => { add(prof([[x - a, z], [x + a, z], [x + a * 0.6, z + h], [x - a * 1.1, z + h]], w, y), c); add(prof([[x - a * 1.08, z + h * 0.84], [x + a * 0.64, z + h * 0.84], [x + a * 0.6, z + h * 1.02], [x - a * 1.1, z + h * 1.02]], w * 1.02, y), cap); };
      const crane = (x, y, z, h, reach, c = '#f0b429') => { add(cyl(x, y, z, Math.max(0.3, h * 0.07), h, 10), c); add(box(x, y, z + h, h * 0.22, h * 0.22, h * 0.16), c); slant(x - reach * 0.46, y, z + h + reach * 0.16, reach, Math.max(0.14, h * 0.035), -0.32, c); };
      if (cls === 'dredger') { // bridge forward, a hopper of sand amidships, a suction pipe down each side on three gantries, the funnel aft
        const z = house(L * 0.4, L * 0.27, B * 0.86, 3); const zt = wheel(L * 0.4, L * 0.3, B * 0.9, z); top = mast(L * 0.34, zt, Math.max(5, L * 0.06), Math.max(1.4, B * 0.1));
        const h0 = L * 0.22; const h1 = -L * 0.26; const co = Math.max(1.6, B * 0.09); add(box((h0 + h1) / 2, 0, F, h0 - h1, B * 0.74, co), '#31404d'); add(box((h0 + h1) / 2, 0, F + co * 0.55, (h0 - h1) * 0.97, B * 0.66, co * 0.5), '#b79a6b'); // the hopper's coaming and its load
        for (let i = 0; i < 5; i++) add(box(h0 - (h0 - h1) * (i + 0.5) / 5, 0, F + co, 0.5, B * 0.74, 0.4), '#31404d'); add(cyl((h0 + h1) / 2 + L * 0.1, 0, F + co, B * 0.05, co * 1.2, 10), '#8f9aa3');
        for (const sy of [-1, 1]) { const y = sy * (B / 2 + 0.2); slant((h0 + h1) / 2 - L * 0.02, y, F + 1.3, (h0 - h1) * 1.08, Math.max(0.45, B * 0.028), 0, '#d98a1c', 10); add(box(h1 - L * 0.045, y, F + 0.2, L * 0.03, B * 0.1, 1.6), '#d98a1c'); // the suction pipe and its drag head, stowed on deck
          for (const k of [0.1, 0.5, 0.9]) { const x = h0 - (h0 - h1) * k; add(box(x, sy * B * 0.44, F, 0.5, 0.5, 4.2), '#f0b429'); add(box(x, sy * (B * 0.44 + 0.7), F + 4.2, 0.5, 2.2, 0.45), '#f0b429'); } }
        slant(L * 0.455, 0, hull.deckZ(L * 0.45) + 1.4, L * 0.06, Math.max(0.35, B * 0.02), 0.5, '#d98a1c'); // the bow pipe that sprays the load ashore
        const za = house(-L * 0.3, -L * 0.43, B * 0.8, 2); funnel(-L * 0.37, 0, za, L * 0.022, Math.max(5, L * 0.05), B * 0.3, hc); crane(-L * 0.29, 0, za, 5, L * 0.12);
      } else if (cls === 'supply') { // everything forward: a tall accommodation block; then a long clear deck with cargo rails
        const z = house(L * 0.43, L * 0.2, B * 0.9, 4); const zt = wheel(L * 0.42, L * 0.26, B * 0.96, z); top = mast(L * 0.33, zt, Math.max(5, L * 0.07), Math.max(1.4, B * 0.11)); dome(L * 0.29, B * 0.2, zt, Math.max(0.6, B * 0.05)); dome(L * 0.29, -B * 0.22, zt, Math.max(0.45, B * 0.035));
        for (const sy of [-1, 1]) { funnel(L * 0.23, sy * B * 0.32, z, L * 0.012, D * 1.8, B * 0.1, WHITE); const lb = Math.min(7, L * 0.08); boat(L * 0.31, sy * (B * 0.45 + lb * 0.1), F + D * 2, lb, '#ff7a1a', '#ff7a1a');
          add(box(-L * 0.12, sy * B * 0.4, F, L * 0.6, 0.5, 2.6), '#e9edf0'); for (let i = 0; i < 8; i++) add(box(L * 0.17 - i * L * 0.083, sy * B * 0.4, F, 0.7, 0.7, 2.9), '#8f9aa3'); } // the cargo rails either side of the deck
        const cs = ['#2f6f9f', '#a33b2e', '#c8862a', '#2e6b3f', '#6d7378']; for (let i = 0; i < 5; i++) add(box(L * 0.12 - i * 6.6, (i % 2 ? 1 : -1) * B * 0.14, F, 6.06, 2.44, 2.6), cs[i]); // a few containers
        for (let i = 0; i < 7; i++) for (let k = 0; k < 2 - (i % 2); k++) slant(-L * 0.25, (i - 3) * 0.62 + k * 0.3, F + 0.32 + k * 0.56, L * 0.2, 0.28, 0, '#7f8c8d'); // a rack of drill pipe
        add(cyl(xs + L * 0.02, 0, F, 0.5, 0.01, 8), DARK); { const g = new THREE.CylinderGeometry(0.6, 0.6, B * 0.7, 12); g.translate(xs + L * 0.012, 0, F + 0.3); add(g, '#5d666d'); } crane(L * 0.16, B * 0.36, F, 6, L * 0.2); // the stern roller and the deck crane
      } else if (cls === 'research') { // accommodation forward of amidships, a working deck aft with a stern frame, cranes and a winch
        const z = house(L * 0.36, -L * 0.02, B * 0.84, 3); const zt = wheel(L * 0.34, L * 0.2, B * 0.88, z); top = mast(L * 0.24, zt, Math.max(6, L * 0.09), Math.max(1.5, B * 0.12)); dome(L * 0.1, 0, z, Math.max(1, B * 0.09)); dome(L * 0.17, B * 0.24, z, Math.max(0.5, B * 0.04));
        funnel(L * 0.02, 0, z, L * 0.025, Math.max(4, L * 0.05), B * 0.3, hc); add(box(L * 0.02, 0, z + Math.max(4, L * 0.05) * 0.45, L * 0.04, B * 0.305, 0.8), WHITE);
        for (const sy of [-1, 1]) { const lb = Math.min(7, L * 0.07); boat(L * 0.1, sy * (B * 0.42 + lb * 0.12), F + D * 2, lb, '#ff7a1a', '#ff7a1a'); const g = new THREE.BoxGeometry(0.6, 0.6, Math.max(7, B * 0.5)); g.rotateY(0.45); g.translate(xs + L * 0.06, sy * B * 0.3, F + Math.max(7, B * 0.5) * 0.45); add(g, '#f0b429'); } // the stern frame's legs, leaning out over the water
        add(box(xs + L * 0.035, 0, F + Math.max(7, B * 0.5) * 0.88, 0.6, B * 0.6 + 0.6, 0.6), '#f0b429'); { const g = new THREE.CylinderGeometry(B * 0.07, B * 0.07, B * 0.26, 14); g.translate(-L * 0.2, 0, F + B * 0.08); add(g, '#7f8c8d'); for (const sy of [-1, 1]) add(box(-L * 0.2, sy * B * 0.14, F, 0.8, 0.3, B * 0.17), '#34495e'); }
        add(box(-L * 0.08, -B * 0.2, F, 6.06, 2.44, 2.6), '#d9dcd6'); add(box(-L * 0.08, B * 0.2, F, 6.06, 2.44, 2.6), '#2f6f9f'); crane(-L * 0.12, B * 0.36, F, 5, L * 0.14); crane(-L * 0.3, -B * 0.36, F, 4, L * 0.1); add(box(-L * 0.26, 0, F + 0.04, L * 0.34, B * 0.7, 0.05), '#8a6d4b'); // laboratory containers, cranes and the wooden working deck
      } else if (cls === 'icebreaker') { // a tall block well forward, twin funnels, a helicopter deck aft
        const z = house(L * 0.3, -L * 0.08, B * 0.8, 5); const zt = wheel(L * 0.29, L * 0.16, B * 0.9, z); top = mast(L * 0.2, zt, Math.max(8, L * 0.09), Math.max(1.8, B * 0.1)); add(box(L * 0.2, 0, zt + Math.max(8, L * 0.09) * 0.62, 1.6, 1.6, 1.6), sc); // the crow's nest, for conning through ice
        dome(L * 0.1, 0, z, Math.max(1, B * 0.06)); for (const sy of [-1, 1]) { funnel(-L * 0.02, sy * B * 0.2, z, L * 0.02, Math.max(5, L * 0.055), B * 0.16, '#efe2b8'); add(box(-L * 0.02, sy * B * 0.2, z + Math.max(5, L * 0.055) * 0.4, L * 0.032, B * 0.163, 1.1), hc); const lb = Math.min(8, L * 0.06); boat(L * 0.08, sy * (B * 0.41 + lb * 0.12), F + D * 2, lb, '#ff7a1a', '#ff7a1a'); }
        const hx = -L * 0.3; add(box(hx, 0, F, L * 0.2, B * 0.82, D), '#59636b'); helo(hx, 0, F + D + 0.05, Math.min(B * 0.32, L * 0.08), '#f4d03f'); add(box(hx + L * 0.13, 0, F, L * 0.06, B * 0.5, D * 2), sc); add(box(hx + L * 0.1 - 0.05, 0, F + D * 0.1, 0.1, B * 0.4, D * 1.7), '#5f686f'); crane(-L * 0.14, B * 0.3, F + D, 5, L * 0.12);
        for (const sy of [-1, 1]) add(box(L * 0.36, sy * (hull.widthAt(L * 0.36, 0.5) + 0.05), -0.6, L * 0.2, 0.1, 1.6), '#7a1f17'); // the ice belt: thicker plating at the waterline
      } else { // a hospital ship: a long white house, red crosses on the sides and the funnel, lifeboats and a helicopter deck
        const z = house(L * 0.3, -L * 0.3, B * 0.9, 4); const zt = wheel(L * 0.3, L * 0.2, B * 0.94, z); top = mast(L * 0.24, zt, Math.max(6, L * 0.06), Math.max(1.6, B * 0.1)); const fh = Math.max(6, L * 0.055); funnel(-L * 0.12, 0, z, L * 0.03, fh, B * 0.32, WHITE, '#c9d0d5');
        const cross = (x, y, zc2, s2, ax) => { if (ax === 'y') { add(box(x, y, zc2 - s2 * 0.15, s2, 0.12, s2 * 0.3), '#d7301f'); add(box(x, y, zc2 - s2 * 0.5, s2 * 0.3, 0.12, s2), '#d7301f'); } else { add(box(x, y, zc2, s2, s2 * 0.3, 0.05), '#d7301f'); add(box(x, y, zc2, s2 * 0.3, s2, 0.05), '#d7301f'); } };
        for (const sy of [-1, 1]) { for (const k of [0.22, -0.05, -0.25]) cross(L * k, sy * (B * 0.45 + 0.08), F + D * 2, D * 2.4, 'y'); cross(-L * 0.125, sy * (B * 0.16 + 0.1), z + fh * 0.5, fh * 0.5, 'y'); for (let i = 0; i < 4; i++) boat(L * 0.12 - i * L * 0.09, sy * (B * 0.45 + 1.2), F + D * 2.9, Math.min(9, L * 0.05), '#ff7a1a', '#ff7a1a'); }
        cross(L * 0.05, 0, z + 0.06, B * 0.5, 'z'); helo(-L * 0.38, 0, F + 0.06, Math.min(B * 0.3, L * 0.06), '#d7301f');
      }
      guardRails(add, hull, L, xs + L * 0.02, L / 2 - L * 0.02, 1.05, 0.12);
      break;
    }
    case 'hsc': { // a catamaran: two slim hulls, a bridging deck, a low streamlined cabin with the wheelhouse on top
      std = false; F = Math.max(2.6, L * 0.045); const hb = B * 0.2; const off = B / 2 - hb / 2;
      for (const sy of [-1, 1]) { const h = hullParts(L, hb, T, F, 0.3, { bands: bands('#f4f6f7', F, [[0.3, F * 0.45, '#1d4e89']]), deckC: '#e3e7ea', sheer: 0.1, flare: 0.05 }); for (const [g, c] of h.parts) { g.translate(0, sy * off, 0); P.push([g, c]); } add(box(xs + 0.5, sy * off, -T * 0.6, 1.4, hb * 0.7, T * 0.9), '#5d666d'); } // each hull and its water jets
      add(box(-L * 0.03, 0, F * 0.55, L * 0.9, B * 0.82, F * 0.45), '#e3e7ea'); const z0 = F; const hh = D * 2.3; const w = B * 0.98;
      add(prof([[xs + L * 0.02, z0], [L * 0.36, z0], [L * 0.2, z0 + hh], [xs + L * 0.06, z0 + hh]], w), '#f4f6f7'); add(prof([[L * 0.36, z0], [L * 0.47, z0], [L * 0.36, z0 + D * 0.6]], w * 0.5), '#f4f6f7');
      for (const k of [0.28, 0.68]) add(box(-L * 0.08, 0, z0 + hh * k, L * 0.66, w * 1.004, hh * 0.2), GLASS); { const g = new THREE.BoxGeometry(0.1, w * 0.9, hh * 0.5); g.rotateY(-Math.atan((L * 0.16) / hh)); g.translate(L * 0.275, 0, z0 + hh * 0.55); add(g, GLASS); }
      add(prof([[L * 0.02, z0 + hh], [L * 0.2, z0 + hh], [L * 0.14, z0 + hh + D], [L * 0.03, z0 + hh + D]], w * 0.42), '#f4f6f7'); add(box(L * 0.09, 0, z0 + hh + D * 0.45, L * 0.115, w * 0.425, D * 0.35), GLASS); { const g = new THREE.BoxGeometry(0.1, w * 0.4, D * 0.5); g.rotateY(-Math.atan(L * 0.06 / D)); g.translate(L * 0.172, 0, z0 + hh + D * 0.55); add(g, GLASS); }
      top = mast(L * 0.06, z0 + hh + D, Math.max(3, L * 0.04), Math.max(1.2, B * 0.06), '#e3e7ea'); dome(-L * 0.02, 0, z0 + hh, Math.max(0.6, B * 0.03));
      add(box(-L * 0.36, 0, z0 + hh * 0.5, L * 0.012, w * 1.006, hh * 0.3), '#1d4e89'); for (const sy of [-1, 1]) add(prof([[-L * 0.3, z0 + hh], [-L * 0.24, z0 + hh], [-L * 0.27, z0 + hh + D * 0.9], [-L * 0.31, z0 + hh + D * 0.9]], B * 0.08, sy * B * 0.3), '#1d4e89'); // twin exhaust fins aft
      add(box(xs + L * 0.02, 0, F * 0.6, 0.3, B * 0.5, F * 0.9), '#9aa5ad'); // the stern door for cars
      break;
    }
    case 'hovercraft': { // it rides on its skirt, clear of the water
      std = false; const sk = Math.max(1, L * 0.055); F = sk + 0.5;
      add(slab(plan(L, B, 0.22), 0.02, sk), '#17191b'); add(slab(plan(L * 0.97, B * 0.95, 0.2, 0.2), sk * 0.2, sk * 0.75), '#23282d'); add(slab(plan(L * 0.95, B * 0.92, 0.2), sk, F), '#e3e7ea'); add(slab(plan(L * 0.955, B * 0.925, 0.2), sk + 0.15, sk + 0.3), '#c0392b');
      const hh = Math.max(2.3, L * 0.1); const w = B * 0.5; add(prof([[-L * 0.22, F], [L * 0.34, F], [L * 0.26, F + hh], [-L * 0.2, F + hh]], w), '#f4f6f7'); add(box(L * 0.02, 0, F + hh * 0.5, L * 0.4, w * 1.01, hh * 0.3), GLASS);
      { const g = new THREE.BoxGeometry(0.08, w * 0.9, hh * 0.5); g.rotateY(-Math.atan(L * 0.08 / hh)); g.translate(L * 0.293, 0, F + hh * 0.62); add(g, GLASS); } add(box(L * 0.16, 0, F + hh, L * 0.1, w * 0.5, hh * 0.35), '#f4f6f7'); add(box(L * 0.205, 0, F + hh * 1.1, 0.1, w * 0.46, hh * 0.2), GLASS); // the control cabin on the roof
      const pr = Math.min(B * 0.2, L * 0.11); for (const sy of [-1, 1]) { const y = sy * B * 0.24; const x = -L * 0.34; const zc = F + pr * 1.25; const g = new THREE.CylinderGeometry(pr, pr * 0.94, pr * 0.7, 20, 1, true); g.rotateZ(Math.PI / 2); g.translate(x, y, zc); add(g, '#f4f6f7'); // each propeller in its duct, on a pylon, with rudders behind
        add(box(x, y, F, pr * 0.5, pr * 0.3, pr * 0.4), '#e3e7ea'); const hub = new THREE.CylinderGeometry(pr * 0.14, pr * 0.14, pr * 0.8, 10); hub.rotateZ(Math.PI / 2); hub.translate(x, y, zc); add(hub, '#5d666d'); for (let k = 0; k < 4; k++) { const bl = new THREE.BoxGeometry(0.08, pr * 0.18, pr * 0.92); bl.translate(0, 0, pr * 0.46); bl.rotateX((k / 4) * Math.PI * 2 + 0.4); bl.translate(x, y, zc); add(bl, '#2b3035'); }
        for (const d of [-0.4, 0.4]) add(box(x - pr * 0.6, y + d * pr, zc - pr * 0.9, pr * 0.5, 0.08, pr * 1.8), '#c0392b'); }
      add(cyl(-L * 0.1, 0, F + hh, B * 0.1, 0.5, 14), '#c9d0d5'); top = Math.max(F + hh * 1.5, F + pr * 2.4); pole(L * 0.1, 0, F + hh * 1.35, 0.04, hh * 0.8, '#e9edf0');
      { const pts = plan(L * 1.004, B * 1.004, 0.22).getSpacedPoints(Math.max(60, Math.min(140, Math.round((L + B) * 2.2)))); // the skirt's fingers: the segments of rubber all round its lower edge
        for (let i = 0; i < pts.length - 1; i++) { const a2 = pts[i]; const b2 = pts[i + 1]; const g = new THREE.BoxGeometry(Math.hypot(b2.x - a2.x, b2.y - a2.y) * 0.82, 0.14, sk * 0.55); g.rotateZ(Math.atan2(b2.y - a2.y, b2.x - a2.x)); g.translate((a2.x + b2.x) / 2, (a2.y + b2.y) / 2, sk * 0.3); add(g, '#0f1011'); } }
      for (const sy of [-1, 1]) { const n = Math.max(8, Math.round(L * 0.4 / 1.6)); for (let i = 0; i <= n; i++) add(box(-L * 0.18 + (L * 0.4 * i) / n, sy * (w / 2 + 0.03), F + hh * 0.35, 0.12, 0.04, hh * 0.3), '#f4f6f7'); // the window frames
        for (let i = 0; i < 4; i++) add(cyl(L * 0.3 - i * L * 0.07, sy * (w / 2 + B * 0.1), F, 0.38, 0.9, 12), '#f4f6f7'); // life raft canisters on the side decks
        const rn = Math.max(10, Math.round(L * 0.9)); for (let i = 0; i <= rn; i++) add(box(-L * 0.44 + (L * 0.84 * i) / rn, sy * B * 0.44, F, 0.05, 0.05, 0.9), '#cfd6dc'); add(box(-L * 0.02, sy * B * 0.44, F + 0.9, L * 0.84, 0.05, 0.05), '#cfd6dc'); } // rails along the side decks
      break;
    }
    default: break;
  }
  if (std && hull) fittings(add, cls, { L, B, T, F, small: L < 60, hull, bridge: null });
  else if (hull && cls !== 'hsc') { // big flat-tops: twin rudders and four propellers are not drawn; one of each, and the anchors
    fittings(add, cls, { L: L * 0.985, B: Math.min(B, L * 0.125), T, F: F * 0.5, small: false, hull, bridge: null });
  }
  return { geometry: merge(P), F, top };
}

/** The ship as one geometry with a colour per part. Returns { geometry, F (freeboard, m), top (highest point, m) }. */
export function buildShip(cls, { L, B, T }, seed = 1) {
  if (SERVICE.has(cls)) return buildService(cls, { L, B, T }, seed); // v2.74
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
  detail(add, cls, { L, B, T, F, small, hull, top: top.z, bridge: bridgeAt, R });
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
 * v2.71 The small things that make a ship read as a ship, each sized from its length and beam: guard rails with
 * stanchions round the weather deck, satellite domes, a second mast light and stores cranes on the accommodation,
 * lashing bridges between container bays, ribbed hatch covers and their coamings, a tanker's pipe runs, vents, hose
 * cranes and helicopter mark, the pipe tower and dome on each gas tank, a car carrier's vents, side doors and stern
 * ramp, a cruise ship's pool, radomes, helicopter deck and tenders, a ferry's lifeboats and bow door, a trawler's net
 * drum, floats and deck lights, a tug's tyre fenders, towing winch and fire monitor, a motor yacht's flybridge,
 * radar arch, tender and bathing platform, a sailing boat's boom, guard wires, wheel and cabin windows.
 * What ships of each kind usually carry, not a survey of this one ship (docs/ASSUMPTIONS.md, v2.71).
 */
function detail(add, cls, { L, B, T, F, small, hull, top, bridge, R }) {
  const xs = -L / 2; const steel = '#d5d8dc'; const dark = '#1b2631'; const sph = (x, y, z, r, c) => { const g = new THREE.SphereGeometry(r, 12, 8); g.translate(x, y, z); add(g, c); };
  const rails = (...a) => guardRails(add, hull, L, ...a); // guard rails round the weather deck
  if (bridge) { // the accommodation block of a cargo ship
    const { x, len, w, h } = bridge; const zt = F + h + Math.max(1.2, h * 0.09);
    for (const [dx, sy, r] of [[0.05, -0.28, 0.9], [-0.12, 0.3, 0.65]]) { const rr = Math.max(0.5, Math.min(1.6, B * 0.03 * r)); add(cyl(x + len * dx, sy * w, zt, rr * 0.35, rr * 0.8, 8), steel); sph(x + len * dx, sy * w, zt + rr * 1.5, rr, '#f7f9fa'); } // satellite domes
    for (const sy of [-1, 1]) { // a stores crane each side, abaft the bridge, and a lifeboat in davits on passenger-sized blocks
      const cx = x - len * 0.3; const cy = sy * w * 0.42; const ch = Math.max(2.5, h * 0.22); add(cyl(cx, cy, F + h * 0.5, Math.max(0.18, B * 0.008), ch, 8), '#f0b429');
      const jib = new THREE.BoxGeometry(Math.max(3, len * 0.55), 0.3, 0.3); jib.rotateY(-0.35); jib.translate(cx - Math.max(3, len * 0.55) * 0.42, cy, F + h * 0.5 + ch + 0.5); add(jib, '#f0b429');
      const lb = Math.max(4, Math.min(8, L * 0.028)); const g = new THREE.CapsuleGeometry(lb * 0.16, lb * 0.6, 4, 8); g.rotateZ(Math.PI / 2); g.translate(x + len * 0.05, sy * (w / 2 + lb * 0.2), F + h * 0.55); add(g, '#ff7a1a');
      for (const d of [-0.3, 0.3]) add(box(x + len * 0.05 + lb * d, sy * (w / 2 + lb * 0.1), F + h * 0.55, 0.2, lb * 0.3, lb * 0.34), steel); // its davits
    }
    for (const sy of [-1, 1]) for (const k of [0.3, 0.7]) add(cyl(x - len * 0.55 + (k - 0.5) * len * 0.12, sy * w * 0.06, F + h * 1.05, Math.max(0.15, w * 0.012), Math.max(0.8, h * 0.07), 8), '#2b2f33'); // exhaust pipes out of the funnel
    add(box(x - len * 0.55, 0, F + h * 0.72, len * 0.352, w * 0.352, h * 0.12), '#f4f6f7'); // the funnel's band
  }
  const cargo = ['container', 'bulk', 'general', 'tanker', 'gas', 'other'].includes(cls);
  if (cargo && !small) rails(xs + L * 0.02, L / 2 - L * 0.015);
  switch (cls) {
    case 'container': { // lashing bridges: a thin frame across the ship between every two bays
      const bx = xs + L * 0.2; const start = bx + L * 0.05; const end = L / 2 - L * 0.13; const bays = Math.floor((end - start) / 12.8); const hgt = Math.max(5, Math.min(13, B * 0.28));
      for (let i = 0; i <= bays; i += 2) { const x = start + i * 12.8; const w = Math.min(B * 0.96, hull.widthAt(x, F) * 2 - 0.6); if (w < 4) continue;
        for (const sy of [-1, 1]) add(box(x, sy * w / 2, F, 0.35, 0.35, hgt), '#8f9aa3'); add(box(x, 0, F + hgt, 0.35, w, 0.3), '#8f9aa3'); add(box(x, 0, F + hgt * 0.5, 0.25, w, 0.2), '#8f9aa3'); }
      break;
    }
    case 'bulk': case 'general': { // ribbed hatch covers on their coamings, and a mast house at each crane
      const start = xs + L * 0.16; const end = L / 2 - L * 0.12; const n = Math.max(2, Math.round((end - start) / (cls === 'bulk' ? 26 : 30))); const pitch = (end - start) / n; const hc = Math.max(1.5, B * 0.07);
      for (let i = 0; i < n; i++) { const x = start + pitch * (i + 0.5);
        add(box(x, 0, F, pitch * 0.74, B * 0.7, hc * 0.45), '#3b4248'); // the coaming
        const ribs = Math.max(4, Math.round(pitch * 0.7 / 2.4)); for (let k = 0; k < ribs; k++) add(box(x + (k - (ribs - 1) / 2) * (pitch * 0.7 / ribs), 0, F + hc, 0.25, B * 0.64, 0.18), cls === 'bulk' ? '#8f2f25' : '#22313f');
        add(box(x, 0, F + hc, pitch * 0.7, 0.3, 0.2), cls === 'bulk' ? '#8f2f25' : '#22313f'); // where the two halves of the cover meet
        for (const sy of [-1, 1]) add(cyl(x + pitch * 0.42, sy * B * 0.4, F, Math.max(0.25, B * 0.012), Math.max(1.6, B * 0.07), 8), steel); } // tank vents by each hatch
      break;
    }
    case 'tanker': {
      const s = xs + L * 0.15; const e = L / 2 - L * 0.1; const run = e - s;
      for (const y of [-0.2, -0.14, 0.14, 0.2]) add(box((s + e) / 2, y * B, F + 0.25, run, Math.max(0.3, B * 0.012), Math.max(0.3, B * 0.012)), y < 0 ? '#b9770e' : '#aab7b8'); // cargo lines, port and starboard
      const n = Math.max(6, Math.round(run / 22)); for (let i = 0; i < n; i++) { const x = s + (run * (i + 0.5)) / n; add(box(x, 0, F, 0.5, B * 0.46, Math.max(0.8, B * 0.035)), '#aab7b8'); // pipe supports across
        for (const sy of [-1, 1]) { add(cyl(x, sy * B * 0.33, F, Math.max(0.2, B * 0.008), Math.max(1.4, B * 0.055), 8), steel); add(cyl(x, sy * B * 0.33, F + Math.max(1.4, B * 0.055), Math.max(0.35, B * 0.014), 0.3, 8), '#c0392b'); } } // tank vents with their red caps
      for (const sy of [-1, 1]) { const ch = Math.max(7, B * 0.3); add(cyl(L * 0.03, sy * B * 0.3, F, Math.max(0.4, B * 0.016), ch, 10), '#f0b429'); const jib = new THREE.BoxGeometry(B * 0.4, 0.5, 0.5); jib.rotateY(-0.3); jib.rotateZ(sy * Math.PI / 2); jib.translate(L * 0.03, sy * B * 0.13, F + ch + B * 0.05); add(jib, '#f0b429'); } // hose cranes at the manifold
      { const hx = L / 2 - L * 0.065; const hz = hull.deckZ(hx) + 0.06; const r = Math.min(B * 0.2, 8, hull.widthAt(hx, hz - 0.1) * 0.8); const ring = new THREE.RingGeometry(r * 0.9, r, 32); ring.translate(hx, 0, hz); add(ring, '#f4d03f'); // the helicopter mark forward: a circle and an H
        for (const dy of [-0.3, 0.3]) add(box(hx, dy * r, hz, r * 0.7, r * 0.09, 0.03), '#f4f6f7'); add(box(hx, 0, hz, r * 0.09, r * 0.6, 0.03), '#f4f6f7'); }
      break;
    }
    case 'gas': { // each tank's dome with its pipe tower, and the walkway's supports
      const s = xs + L * 0.2; const e = L / 2 - L * 0.12; const n = L > 200 ? 4 : 3; const r = Math.min(B * 0.42, (e - s) / n / 2.1);
      for (let i = 0; i < n; i++) { const x = s + ((e - s) / n) * (i + 0.5); const zt = F + r * 1.35;
        add(cyl(x, 0, zt - r * 0.05, r * 0.14, r * 0.22, 12), steel); add(cyl(x, 0, zt + r * 0.17, r * 0.03, r * 0.5, 6), '#f0b429'); add(box(x, 0, zt + r * 0.1, r * 0.5, 0.25, 0.25), '#aab7b8');
        for (const sy of [-1, 1]) add(box(x, sy * r * 0.72, F, r * 0.16, r * 0.16, r * 0.38), '#8f9aa3'); }
      break;
    }
    case 'car': { // rows of vents on the top deck, the side doors and the stern quarter ramp, stowed upright
      const H = Math.max(18, Math.min(34, B * 1.0)); const s = xs + 1; const e = L / 2 - L * 0.06; const n = Math.max(6, Math.round((e - s) / 14));
      for (let i = 0; i < n; i++) for (const sy of [-1, 1]) add(box(s + ((e - s) * (i + 0.5)) / n, sy * B * 0.3, F + H, 2.2, 1.6, 1.3), '#cfd6dc');
      for (const sy of [-1, 1]) add(box(L * 0.05, sy * (B / 2 + 0.06), F + 0.8, L * 0.07, 0.12, Math.min(7, H * 0.3)), '#cdd3d9'); // side door
      add(box(xs + 1.2, -B * 0.2, F + 0.5, 0.8, B * 0.42, H * 0.62), '#bfc7ce'); for (let k = 1; k < 5; k++) add(box(xs + 0.75, -B * 0.2, F + 0.5 + (H * 0.62 * k) / 5, 0.2, B * 0.42, 0.25), '#8f9aa3'); // the ramp and its ribs
      for (const k of [0.2, 0.5, 0.8]) add(box((s + e) / 2, 0, F + H * k, (e - s) * 0.985, B * 1.002, 0.18), '#c3cad1'); // plate lines along the side
      break;
    }
    case 'cruise': case 'ferry': {
      const cr = cls === 'cruise'; const zt = top - Math.max(4, L * 0.035);
      if (cr) { add(box(L * 0.02, 0, zt, L * 0.12, B * 0.3, 0.25), '#35a7d6'); add(box(L * 0.02, 0, zt, L * 0.14, B * 0.36, 0.12), '#c8a165'); // the pool in its teak surround
        for (const dx of [-0.16, -0.2]) sph(L * dx, 0, zt + Math.max(2.5, B * 0.09), Math.max(2, B * 0.07), '#f7f9fa'); // radomes
        for (const sy of [-1, 1]) for (let i = 0; i < 2; i++) { const lb = Math.min(12, L * 0.035); add(box(L * (0.3 + i * 0.05), sy * (B * 0.47 - 0.2), F + 4 * 2.9, lb, 2.8, 2.6), '#f4f6f7'); add(box(L * (0.3 + i * 0.05), sy * (B * 0.47 - 0.2), F + 4 * 2.9 + 2.6, lb * 0.6, 2.4, 0.5), '#e67e22'); } // tenders
        add(box(-L * 0.36, 0, zt - 2.9 * 2, L * 0.06, B * 0.6, 0.3), '#2d6a4f'); } // a sports court aft
      else for (const sy of [-1, 1]) for (let i = 0; i < Math.max(2, Math.round(L / 45)); i++) add(box(-L * 0.25 + i * Math.max(12, L * 0.11), sy * (B * 0.47 - 0.2), zt - 2.9 * 0.9, Math.min(8, L * 0.05), 2.4, 2.1), '#e67e22'); // lifeboats
      { const hx = L / 2 - L * 0.1; const hz = hull.deckZ(hx) + 0.06; const r = Math.min(B * 0.28, 9); const ring = new THREE.RingGeometry(r * 0.88, r, 28); ring.translate(hx, 0, hz); add(ring, cr ? '#f4d03f' : '#f4f6f7'); if (cr) { for (const dy of [-0.3, 0.3]) add(box(hx, dy * r, hz, r * 0.7, r * 0.09, 0.03), '#f4f6f7'); add(box(hx, 0, hz, r * 0.09, r * 0.6, 0.03), '#f4f6f7'); } }
      add(cyl(L * 0.2, 0, zt, Math.max(0.2, B * 0.008), Math.max(6, B * 0.25), 8), '#e5e8e8'); for (const dz of [0.5, 0.8]) add(box(L * 0.2, 0, zt + Math.max(6, B * 0.25) * dz, 0.4, B * 0.16, 0.3), '#f4f6f7'); // the mast with its radars
      if (!cr) add(box(L / 2 - L * 0.03, 0, F * 0.35, 0.25, B * 0.3, F * 0.6), '#9aa5ad'); // the bow door
      rails(L / 2 - L * 0.16, L / 2 - L * 0.012); rails(xs + L * 0.01, xs + L * 0.08);
      break;
    }
    case 'fishing': { // the net drum and trawl doors aft, floats, deck lights, the wheelhouse rail
      const hb = Math.max(3.5, L * 0.12); const drum = new THREE.CylinderGeometry(hb * 0.28, hb * 0.28, B * 0.5, 14); drum.translate(-L * 0.3, 0, F + hb * 0.32); add(drum, '#2e6b3f');
      for (const sy of [-1, 1]) { add(box(-L * 0.3, sy * B * 0.27, F, 0.3, 0.3, hb * 0.5), '#7f8c8d'); add(box(-L * 0.46, sy * B * 0.36, F + hb * 0.2, 0.25, 1.2, hb * 0.5), '#5d4037'); // trawl doors hung at the stern
        for (let k = 0; k < 4; k++) sph(-L * 0.08 + k * 0.8, sy * B * 0.36, F + 0.45, 0.38, k % 2 ? '#ff7a1a' : '#f4d03f'); } // floats
      add(box(-L * 0.12, 0, F, L * 0.1, B * 0.3, 0.6), '#34495e'); // the fish hatch
      for (const dx of [0.12, 0.24]) add(box(L * dx, 0, F + hb * 1.02, 0.3, B * 0.5, 0.2), '#fdfefe'); // deck lights on the wheelhouse top
      add(box(L * 0.18, 0, F + hb * 1.6, 0.25, B * 0.3, 0.2), '#f4f6f7'); rails(L * 0.3, L / 2 - L * 0.03, 0.9);
      break;
    }
    case 'tug': { // tyre fenders down both sides, the towing winch and hook aft, a fire monitor and the mast
      const hb = Math.max(4, L * 0.2);
      for (const sy of [-1, 1]) for (let k = 0; k < 7; k++) { const x = -L * 0.38 + k * L * 0.12; const tr = Math.max(0.45, B * 0.055); const g = new THREE.TorusGeometry(tr, tr * 0.38, 6, 12); g.rotateX(Math.PI / 2); g.translate(x, sy * (hull.widthAt(x, F * 0.6) + tr * 0.3), F * 0.6); add(g, '#111315'); }
      const drum = new THREE.CylinderGeometry(hb * 0.2, hb * 0.2, B * 0.4, 12); drum.translate(-L * 0.28, 0, F + hb * 0.22); add(drum, '#7f8c8d'); for (const sy of [-1, 1]) add(box(-L * 0.28, sy * B * 0.22, F, 0.5, 0.25, hb * 0.45), '#34495e');
      add(box(-L * 0.4, 0, F, 0.5, B * 0.5, hb * 0.28), '#f0b429'); // the towing bar
      add(cyl(L * 0.03, 0, F + hb, 0.14, hb * 0.9, 6), '#e5e8e8'); add(box(L * 0.03, 0, F + hb * 1.5, 0.3, B * 0.3, 0.2), '#f4f6f7'); for (const dz of [1.7, 1.85]) add(box(L * 0.03, 0, F + hb * dz, 0.3, 0.3, 0.3), '#fdfefe');
      add(cyl(L * 0.12, 0, F + hb, 0.18, 0.9, 6), '#c0392b'); { const g = new THREE.CylinderGeometry(0.12, 0.18, 1.4, 8); g.rotateZ(Math.PI / 2 - 0.5); g.translate(L * 0.14, 0, F + hb + 1.1); add(g, '#c0392b'); } // fire monitor
      rails(L * 0.22, L / 2 - L * 0.04, 0.9);
      break;
    }
    case 'yacht': { // the flybridge with its screen and radar arch, a tender on the bathing platform, side windows
      const z1 = F + F * 1.1; const z2 = z1 + F * 0.7;
      add(box(-L * 0.08, 0, z2, L * 0.26, B * 0.56, 0.1), '#e9edf0'); { const g = new THREE.BoxGeometry(0.12, B * 0.56, F * 0.45); g.rotateY(0.6); g.translate(L * 0.045, 0, z2 + F * 0.2); add(g, '#35576b'); } // the flybridge screen, raked
      for (const sy of [-1, 1]) { const g = new THREE.BoxGeometry(L * 0.07, 0.14, F * 0.9); g.rotateY(-0.45); g.translate(-L * 0.17, sy * B * 0.27, z2 + F * 0.4); add(g, '#fbfcfd'); } add(box(-L * 0.19, 0, z2 + F * 0.82, L * 0.03, B * 0.56, 0.14), '#fbfcfd'); // the radar arch
      sph(-L * 0.19, 0, z2 + F * 0.82 + 0.45, Math.max(0.3, B * 0.07), '#f7f9fa'); add(box(-L * 0.19, B * 0.14, z2 + F * 0.9, L * 0.02, B * 0.12, 0.12), '#e5e8e8');
      add(box(xs + L * 0.035, 0, 0.35, L * 0.07, B * 0.8, 0.12), '#c8a165'); { const g = new THREE.CapsuleGeometry(B * 0.11, L * 0.09, 4, 8); g.rotateZ(Math.PI / 2); g.rotateZ(Math.PI / 2); g.translate(xs + L * 0.11, 0, F + B * 0.12); add(g, '#3d4a56'); } // the bathing platform and the tender across the stern
      add(box(L * 0.3, 0, hull.deckZ(L * 0.3), L * 0.09, B * 0.2, 0.12), '#c8a165'); // a sun pad forward
      { const g = new THREE.BoxGeometry(0.12, B * 0.76, F * 0.7); g.rotateY(0.75); g.translate(L * 0.235, 0, F + F * 0.75); add(g, '#1b2631'); } // the raked windscreen
      rails(L * 0.12, L / 2 - L * 0.02, 0.75, 0.08, '#cfd6dc');
      break;
    }
    case 'sail': { // the boom, guard wires on stanchions, the wheel, cabin windows and the pulpit at the bow
      add(box(-L * 0.13, 0, F + 1.25, L * 0.43, 0.14, 0.14), '#bdc3c7'); rails(xs + L * 0.04, L / 2 - L * 0.03, 0.6, 0.05, '#cfd6dc');
      for (const sy of [-1, 1]) add(box(-L * 0.05, sy * (B * 0.25 + 0.01), F + 0.4, L * 0.24, 0.03, 0.25), '#1b2631');
      { const g = new THREE.TorusGeometry(0.42, 0.04, 6, 16); g.rotateY(Math.PI / 2); g.translate(-L * 0.3, 0, F + 0.95); add(g, '#bdc3c7'); add(box(-L * 0.3, 0, F, 0.12, 0.12, 0.95), '#f8f9fa'); }
      add(box(-L * 0.36, 0, F * 0.9, L * 0.14, B * 0.5, 0.06), '#c8a165'); // the cockpit's teak floor
      break;
    }
    default: break;
  }
  void T; void dark; void R;
}

/**
 * v2.58 The ship's name as it is painted on real ships: in white or black capitals high on both sides of the bow and
 * across the stern, from the name it broadcasts over AIS. Drawn on a canvas once, as flat decals on the lofted hull.
 */
const NO_HULL_NAME = new Set(['submarine', 'hovercraft', 'hsc', 'carrier', 'amphib']); // no plain hull side to paint it on: the name is shown as a label instead
function shipName(scene, raw, cls, { L, B, T }, F) {
  const text = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9 .\-&'ÄÖÜÅÆØÉ]/g, '').trim().slice(0, 24); const out = [];
  if (!text || cls === 'sail' || NO_HULL_NAME.has(cls) || L < 12 || typeof document === 'undefined') return out;
  const light = ['car', 'cruise', 'ferry', 'yacht', 'cutter', 'medical'].includes(cls); const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128;
  const g = cv.getContext('2d'); g.font = '700 92px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = light ? '#1b2a3a' : '#f4f6f7'; g.fillText(text, 512, 68, 1000);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const h = Math.max(0.5, Math.min(3.2, F * 0.22)); const w = h * 8; const hull = hullParts(L, B, T, F, bowOf(cls, L), { bands: [[-T, F, '#000']], deckC: '#000' });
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
  const built = buildShip(c.id, dims, seed); const geometry = built.geometry; let F = built.F; let top = built.top;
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
  const bowK = bowOf(c.id, L); const fw = c.id === 'carrier' ? Math.min(B, L * 0.125) : c.id === 'submarine' ? B * 0.6 : B; const ring = plan(L + Math.max(1, fw * 0.12), fw * 1.1, bowK); ring.holes.push(plan(L, fw, bowK));
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(ring, 6), new THREE.MeshBasicMaterial({ color: 0xe8f1f6, transparent: true, opacity: 0.55, depthWrite: false })); foam.position.z = 0.06; scene.add(foam);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(L * 1.4, Math.max(8, B * 0.8), 2.5), paint('matte', { color: 0x8c8f91 })); quay.position.set(0, B / 2 + Math.max(4, B * 0.4) + 1, 0.4); quay.receiveShadow = true; quay.castShadow = true; scene.add(quay);
  const person = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: 0xff8f3a }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.15, 10), m); b.rotation.x = Math.PI / 2; b.position.z = 1.0; person.add(b); const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), m); h.position.z = 1.7; person.add(h); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.45, 8), m); l.rotation.x = Math.PI / 2; l.position.z = 0.22; person.add(l); }
  person.position.set(L * 0.3, B / 2 + 2.5, 1.65); scene.add(person);
  // v2.60 under way: the wake, a bigger sea that runs past, a gentle roll and pitch; the quay and person stay ashore
  const kn = Math.max(0, +sog || 0); const motion = seaMotion(L, B);
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(L * 7, L * 5.2), wakeMaterial(L, B, kn)); wake.position.set(L / 2 + 2 - L * 3.5, 0, 0.08); wake.visible = false; scene.add(wake);
  const skyC = dome.userData.horizon(); let mode = 'quay';
  const pitches = L / 105;
  let real = null; // v2.74 the real model, once it has loaded: { file, note, ... }
  const sizeWords = () => `${fmt(L)} m long, ${fmt(B)} m wide, ${fmt(dims.T, 1)} m under water${pitches >= 0.8 ? `, as long as ${fmt(pitches, 1)} football pitches` : ''}`;
  const quayNote = () => (real
    ? `${name ?? c.label}${c.how ? ` (from ${c.how})` : ''}. ${real.note} ${dims.real ? 'It broadcast its size' : 'A typical size for the kind'}: ${sizeWords()}. ${cargoWords(c.id, dims)} The orange figure on the quay is a 1.8 m person.`.replace('.  ', '. ')
    : `${name ?? c.label}${c.how ? ` (from ${c.how})` : ''}, drawn to ${forced ? 'scale' : dims.real ? 'its real size' : 'a typical size'}: ${sizeWords()}. ${cargoWords(c.id, dims)} The orange figure on the quay is a 1.8 m person.`);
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
  let raf = 0; const t0 = performance.now(); let R = Math.max(L * 0.78, top * 2.2);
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
  // v2.74 the ship's name as a label over the picture when it is not painted on the hull (kinds with no plain hull
  // side, and real models, whose hulls the painted name does not fit)
  const svEl = host.querySelector('.sv'); const reprEl = host.querySelector('.repr'); let label = null;
  function nameLabel() {
    const text = String(name ?? meta.name ?? '').trim().slice(0, 32); if (!text || label || !canvas.parentNode) return;
    const wrap = document.createElement('div'); wrap.className = 'sv-stage'; wrap.style.position = 'relative'; canvas.parentNode.insertBefore(wrap, canvas); wrap.appendChild(canvas);
    label = document.createElement('span'); label.className = 'sv-name'; label.textContent = text;
    Object.assign(label.style, { position: 'absolute', left: '8px', bottom: '8px', padding: '2px 8px', borderRadius: '6px', background: 'rgba(8, 20, 32, 0.72)', color: '#fff', font: '600 12px/1.5 system-ui, sans-serif', letterSpacing: '0.04em', pointerEvents: 'none', maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
    wrap.appendChild(label);
  }
  if (!decals.length && c.id !== 'sail') nameLabel();
  // v2.74 a detailed real model where one fits this kind and size: the drawn ship is on screen at once and stays if the
  // file cannot load; the real one takes its place, the camera and the quay step back to fit it, and the words change.
  const want = forced ? null : realShipModel(c.id, dims, { ...meta, name: name ?? meta.name });
  const ready = !want ? Promise.resolve(null) : loadShipModel(c.id, dims, { ...meta, name: name ?? meta.name }).then((m) => {
    if (!renderer || !host.isConnected) return null;
    real = m; hullG.add(m.group); ship.visible = false; decals.forEach((d) => { d.visible = false; }); nameLabel();
    top = m.top; F = Math.min(top * 0.3, Math.max(F, 1)); R = Math.max(L * 0.78, top * 2.2, m.halfBeam * 3.2);
    // the foam where this hull meets the sea, and the quay clear of its widest point (a carrier's deck overhangs)
    { const k = c.id === 'sail' ? 0.4 : 0.3; const rg = plan(L * 0.985 + Math.max(0.4, m.wlB * 0.12), m.wlB * 1.1, k); rg.holes.push(plan(L * 0.975, m.wlB * 0.98, k)); foam.geometry.dispose(); foam.geometry = new THREE.ShapeGeometry(rg, 6); }
    quay.position.y = m.halfBeam + Math.max(4, B * 0.4) + 1; person.position.y = m.halfBeam + 2.5;
    { const half = Math.max(L, m.halfBeam * 6, top * 2) * 0.7; const sc = sun.shadow.camera; sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.far = half * 8; sc.updateProjectionMatrix(); sun.position.set(0.5, -0.7, 1).normalize().multiplyScalar(half * 3); }
    if (reprEl) reprEl.textContent = m.exact ? `A representation: a 3D model of this ship made some years ago by FlightGear's volunteers, not a scan or a photograph. Its real photo, when one is published, is at the top of this card.`
      : `A representation, not this exact ${m.model.noun ?? 'ship'}: a detailed 3D model of ${m.model.kind}${m.model.of ? ` (${m.model.cls})` : ''}, scaled to ${dims.real ? 'its broadcast' : 'a typical'} length. The Automatic Identification System (AIS) gives only a broad type, a name and a size. Its real photo, when one is published, is at the top of this card.`;
    canvas.setAttribute('aria-label', `3D model of ${m.model.kind}`);
    note.textContent = mode === 'sea' ? seaNote() : quayNote(); draw(performance.now());
    return m;
  }).catch(() => null); // the drawn ship stays
  void svEl;
  raf = requestAnimationFrame(loop); draw(performance.now());
  return { cls: c, dims, dispose, setMode, ready, model: () => real?.file ?? null, stats: () => ({ sky: !!dome.parent, fog: !!scene.fog, mode, quay: quay.visible, wake: wake.visible, kn, wavelength: wakeWavelength(kn), halfAngle: KELVIN_HALF_ANGLE, roll: motion.roll, pitch: motion.pitch, rollNow: hullG.rotation.x, names: decals.length, nameText: decals[0]?.userData.text ?? null, filmic: renderer?.toneMapping === THREE.ACESFilmicToneMapping, env: !!scene.environment, ripples: !!sea.material.normalMap, verts: geometry.attributes.position.count, real: real?.file ?? null, wanted: want?.file ?? null, drawn: ship.visible, label: label?.textContent ?? null, exact: !!real?.exact, stretched: !!real?.stretched, top, sunShadow: !!renderer?.shadowMap.enabled && sun.castShadow && ship.castShadow, foam: !!foam.parent }) };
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
