// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: real 3D aircraft (v2.50).
// Detailed models of 39 aircraft (covering 68 type designators), from the Flightradar24 3D view set (github.com/Flightradar24/fr24-3d-models,
// GPL-2.0), which were made from FlightGear's aircraft (FGMEMBERS). They were converted from glTF 1.0 to glTF 2.0 and
// compressed (quantized geometry, WebP textures at 1,024 px; no meshopt, whose decoder is WebAssembly and not allowed by the CSP) by tools/build-aircraft-models.mjs; the models themselves
// stay under GPL-2.0 (LICENSES/fr24-3d-models-GPL-2.0.txt). They are in the makers' plain house colours, not an
// airline's paint. A type with no model of its own borrows its nearest relative's (the 737 MAX 8 the 737-800), scaled
// to the type's real length; everything else keeps the drawn model from planes3d.js.
import { THREE } from '../vendor/vendor.min.mjs';

/** ICAO type designator -> [model file, the type the model really is (when it is a relative)]. */
export const REAL = {
  A318: ['a318'], A319: ['a319'], A19N: ['a319', 'A319'], A320: ['a320'], A20N: ['a320', 'A320'], A321: ['a321'], A21N: ['a321', 'A321'],
  A332: ['a332'], A333: ['a333'], A339: ['a333', 'A330-300'], A342: ['a343', 'A340-300'], A343: ['a343'], A345: ['a346', 'A340-600'], A346: ['a346'],
  A359: ['a359'], A35K: ['a359', 'A350-900'], A388: ['a380'], A3ST: ['beluga'], A225: ['an225'],
  B736: ['b736'], B737: ['b737'], B738: ['b738'], B739: ['b739'], B37M: ['b737', '737-700'], B38M: ['b738', '737-800'], B39M: ['b739', '737-900'],
  B744: ['b744'], B74F: ['b744', '747-400'], B748: ['b748'], B752: ['b752'], B753: ['b753'], B762: ['b762'], B763: ['b763'], B764: ['b764'],
  B772: ['b772'], B77L: ['b772', '777-200'], B773: ['b773'], B77W: ['b773', '777-300'], B77F: ['b772', '777-200'],
  B788: ['b788'], B789: ['b789'], B78X: ['b789', '787-9'],
  BCS1: ['cs300', 'A220-300'], BCS3: ['cs300'], CRJ7: ['crj700'], CRJ9: ['crj900'], CRJX: ['crj900', 'CRJ900'],
  E170: ['e170'], E75L: ['e170', 'Embraer 170'], E75S: ['e170', 'Embraer 170'], E190: ['e190'], E195: ['e190', 'Embraer 190'],
  AT43: ['atr42'], AT45: ['atr42'], AT46: ['atr42'], AT72: ['atr42', 'ATR 42'], AT75: ['atr42', 'ATR 42'], AT76: ['atr42', 'ATR 42'], DH8D: ['q400'], B461: ['bae146'], B462: ['bae146'], B463: ['bae146'], RJ85: ['bae146', 'BAe 146-200'], RJ1H: ['bae146', 'BAe 146-300'],
  C550: ['citation'], C551: ['citation'], P28A: ['pa28'], P28B: ['pa28'], P28R: ['pa28'], AS21: ['ask21'], EC35: ['heli'],
  // v2.64 Helicopters, from FlightGear's own models (FGMEMBERS, GPL-2.0) by tools/build-heli-models.py.
  R44: ['h-r44'], R22: ['h-r44', 'Robinson R44'], R66: ['h-r44', 'Robinson R44'],
  B06: ['h-b206'], B06T: ['h-b206', 'Bell 206'], B407: ['h-b206', 'Bell 206'], B505: ['h-b206', 'Bell 206'],
  AS50: ['h-as350'], AS55: ['h-as350', 'AS350'], AS3B: ['h-as350', 'AS350'], EC30: ['h-as350', 'AS350'], H125: ['h-as350'], H130: ['h-as350', 'AS350'],
  EC45: ['h-ec145'], BK17: ['h-ec145', 'EC145'], H145: ['h-ec145'], EC55: ['h-ec145', 'EC145'], EC75: ['h-aw139', 'AW139'], H160: ['h-aw139', 'AW139'], H175: ['h-aw139', 'AW139'],
  A139: ['h-aw139'], A169: ['h-aw139', 'AW139'], A189: ['h-aw139', 'AW139'], S76: ['h-aw139', 'AW139'], A109: ['h-aw139', 'AW139'],
  H60: ['h-uh60'], S70: ['h-uh60'], UH60: ['h-uh60'], S92: ['h-uh60', 'UH-60 Black Hawk'], NH90: ['h-uh60', 'UH-60 Black Hawk'],
  UH1: ['h-uh1'], UH1N: ['h-uh1', 'UH-1 Huey'], UH1Y: ['h-uh1', 'UH-1 Huey'], B212: ['h-uh1', 'UH-1 Huey'], B412: ['h-uh1', 'UH-1 Huey'], HUEY: ['h-uh1'],
};
/** v2.64 Is this model file a helicopter? (Its highest point is the rotor mast, not a tail fin.) */
export const isHeliFile = (f) => f === 'heli' || /^h-/.test(String(f));
/** Models that carry their own wheels or skids (light aircraft, the glider, the helicopter): no gear is added. */
const OWN_GEAR = new Set(['citation', 'pa28', 'ask21', 'heli', 'h-r44', 'h-b206', 'h-as350', 'h-ec145', 'h-aw139', 'h-uh60', 'h-uh1']);
const BASE = new URL('../models/aircraft/', import.meta.url);
/** The model file for a type, or null: { file, url, as } (as = the related type drawn, when not exact). */
export function realModel(type) {
  const r = REAL[String(type ?? '').toUpperCase()]; if (!r) return null;
  return { file: r[0], url: new URL(`${r[0]}.glb`, BASE).href, as: r[1] ?? null };
}

let loaderP = null;
const loader = () => (loaderP ??= import('../vendor/gltf.min.mjs').then(({ GLTFLoader }) => new GLTFLoader()));
const files = new Map(); // file -> Promise<THREE.Group> (as loaded, shared; each use clones it)

/**
 * The real model of `type`, turned into the atlas's plane frame (nose towards +Y, up +Z, right wing +X, metres),
 * centred on its length and span with the wheels' contact patch at z = 0 when `gear` is on. Scaled to `length`
 * metres when given (a relative or a stretch), else at the model's own size.
 * Resolves { group, gear, box, L, S, H, file, as }, or rejects when the file cannot load.
 */
export async function loadRealModel(type, { length = null, cls = 'narrow' } = {}) {
  const m = realModel(type); if (!m) throw new Error('no model for ' + type);
  if (!files.has(m.file)) files.set(m.file, loader().then((l) => l.loadAsync(m.url)).then((g) => g.scene));
  let src; try { src = await files.get(m.file); } catch (e) { files.delete(m.file); throw e; }
  const inner = src.clone(true);
  // v2.65 a few files carry stray line drawings (the 737-600, -700 and -900 have a line set 5 m under the belly) that
  // are not part of the aircraft; measured with the rest they stretched the landing gear down to them, 6.5 m long.
  { const stray = []; inner.traverse((o) => { if (o.isLine || o.isLineSegments || o.isPoints) stray.push(o); }); stray.forEach((o) => o.removeFromParent()); }
  // glTF: +Y up and the fuselage along Z (these models fly towards −Z). Atlas: +Y forward, +Z up, +X the right wing.
  inner.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  // Check which way the nose points from the fin: the highest point of an airliner is the top of its tail.
  // A helicopter's highest point is its rotor mast, so its files are already the right way round (tools/build-heli-models.py).
  if (!isHeliFile(m.file)) { const top = topPoint(inner); const b = new THREE.Box3().setFromObject(inner); if (top.y > (b.min.y + b.max.y) / 2) inner.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI)); }
  const box0 = new THREE.Box3().setFromObject(inner); const size0 = box0.getSize(new THREE.Vector3());
  const s = length ? length / size0.y : 1; inner.scale.multiplyScalar(s); inner.position.multiplyScalar(s);
  const box = new THREE.Box3().setFromObject(inner); const c = box.getCenter(new THREE.Vector3());
  inner.position.x -= c.x; inner.position.y -= c.y; inner.position.z -= c.z; box.translate(c.negate());
  inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const mt = o.material; if (mt?.isMeshStandardMaterial) { mt.envMapIntensity = 0.9; if (!mt.map && mt.metalness > 0.5) mt.roughness = Math.max(mt.roughness, 0.25); } } });
  const L = box.max.y - box.min.y; const S = box.max.x - box.min.x; const H = box.max.z - box.min.z;
  const gear = OWN_GEAR.has(m.file) ? { group: new THREE.Group(), bottom: box.min.z } : realGear(inner, box, L, S, cls, m.file, type);
  const group = new THREE.Group(); group.add(inner); group.add(gear.group); group.userData.real = m.file;
  return { group, gear: gear.group, wheelZ: gear.bottom, box, L, S, H, file: m.file, as: m.as };
}

/** The highest vertex of the model (the top of the fin on an airliner), in its parent's frame. */
function topPoint(root) {
  const best = new THREE.Vector3(0, 0, -Infinity); const v = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.z > best.z) best.copy(v); } });
  return best;
}
/** The lowest point of the airframe near (x, y), metres: where a gear leg meets the belly or the wing. */
function bellyAt(root, x, y, r) {
  let z = Infinity; const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; const M = o.matrixWorld;
    for (let i = 0; i < p.count; i += 1) { v.fromBufferAttribute(p, i).applyMatrix4(M); if (Math.abs(v.x - x) < r && Math.abs(v.y - y) < r && v.z < z) z = v.z; } });
  return z;
}
/**
 * v2.57 Each type's own landing gear: [main gear track (m, between the legs' centre lines), wheelbase (m, nose gear to
 * the main gear's centre), axles on each main leg (1 = two wheels side by side, 2 = a four-wheel bogie, 3 = six),
 * extra legs]. Rounded from the makers' airport planning documents (Airbus "Aircraft Characteristics", Boeing
 * "Airplane Characteristics for Airport Planning"); see docs/ASSUMPTIONS.md v2.57. Extra legs: body gear behind the
 * wing gear on the 747 and A380 ({ track, axles, dy }), the centre leg of the A340 ({ track: 0, axles, dy }), and the
 * An-225's seven pairs of legs a side (rows).
 */
export const GEAR = {
  a318: [7.6, 10.3, 1], a319: [7.6, 11.0, 1], a320: [7.6, 12.6, 1], a321: [7.6, 16.9, 1],
  a332: [10.7, 22.2, 2], a333: [10.7, 25.4, 2], a359: [10.6, 28.7, 2], beluga: [9.6, 18.6, 2],
  a343: [10.7, 25.4, 2, [{ track: 0, axles: 1, dy: -1.2 }]], a346: [10.7, 32.9, 2, [{ track: 0, axles: 2, dy: -1.6 }]],
  a380: [12.5, 30.4, 2, [{ track: 5.3, axles: 3, dy: -3.6 }]],
  b736: [5.7, 11.2, 1], b737: [5.7, 12.6, 1], b738: [5.7, 15.6, 1], b739: [5.7, 17.2, 1],
  b744: [11.0, 25.6, 2, [{ track: 3.8, axles: 2, dy: -3.4 }]], b748: [11.0, 29.7, 2, [{ track: 3.8, axles: 2, dy: -3.4 }]],
  b752: [7.3, 18.3, 2], b753: [7.3, 22.4, 2], b762: [9.3, 19.7, 2], b763: [9.3, 22.8, 2], b764: [9.3, 26.2, 2],
  b772: [11.0, 25.9, 3], b773: [11.0, 31.2, 3], b788: [9.8, 22.8, 2], b789: [9.8, 25.6, 2],
  an225: [7.0, 27.0, 1, [{ rows: 7, pitch: 1.95 }]],
};
/** Types drawn with a relative's model whose own gear differs from it (the A350-1000's six-wheel bogies). */
export const GEAR_TYPE = { A35K: [10.7, 32.5, 3], B78X: [9.8, 28.0, 2] };
/** The gear of an ICAO type: its own entry, else its model file's; null for types without a model or a table entry. */
export function gearOf(type) { const t = String(type ?? '').toUpperCase(); return GEAR_TYPE[t] ?? GEAR[REAL[t]?.[0]] ?? null; }
/** How many wheels a gear entry (or a model file's gear) has, nose included, for the card and the tests. */
export function gearWheels(spec) {
  const g = typeof spec === 'string' ? GEAR[spec] : spec; if (!g) return null;
  const [, , axles, extra = []] = g; let n = 2 + 2 * 2 * axles;
  for (const e of extra) n += e.rows ? 2 * 2 * (e.rows - 1) + 2 /* two nose legs */ : (e.track ? 2 : 1) * 2 * e.axles;
  return n;
}
/** Most of these models were made for flight and have no wheels: legs, bogies and tyres where the real type has them
 *  (GEAR above), or typical of the class for the rest, long enough to keep the engines about 0.6 m off the ground. */
function realGear(root, box, L, S, cls, file, type) {
  const group = new THREE.Group(); const legMat = new THREE.MeshStandardMaterial({ color: 0xb8bfc7, metalness: 0.7, roughness: 0.35 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.85 }); const hubMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.6, roughness: 0.4 });
  const spec = GEAR_TYPE[String(type ?? '').toUpperCase()] ?? GEAR[file];
  const heavy = L > 50; const small = L < 20; const wr = spec ? (spec[2] >= 2 ? 0.64 : L > 40 ? 0.6 : 0.56) : heavy ? 0.62 : cls === 'turboprop' || cls === 'regional' ? 0.42 : small ? 0.2 : 0.55;
  const ground = box.min.z - (small ? 0.12 : 0.6); // tyres' bottom: below the lowest engine
  const noseY = box.max.y - L * (small ? 0.12 : 0.1);
  const mainY = spec ? Math.max(box.min.y + L * 0.3, noseY - Math.min(spec[1], L * 0.62)) : box.min.y + L * (heavy ? 0.47 : 0.45);
  const track = spec ? spec[0] / 2 : Math.max(1.2, S * (heavy ? 0.085 : 0.1));
  const axleGap = (r) => r * 2.35;
  const leg = (x, y, axles, r) => {
    const top = bellyAt(root, x, y, Math.max(0.6, L * 0.02)); const t = Number.isFinite(top) ? top + 0.2 : box.min.z + (box.max.z - box.min.z) * 0.25;
    const h = Math.max(0.3, t - (ground + r)); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * (r / 0.5), 0.1 * (r / 0.5), h, 10), legMat);
    st.rotation.x = Math.PI / 2; st.position.set(x, y, ground + r + h / 2); group.add(st);
    const ys = axles === 1 ? [0] : axles === 2 ? [-0.5, 0.5] : [-1, 0, 1];
    if (axles > 1) { // the bogie beam the axles hang from
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, axleGap(r) * (ys.length - 1) + 0.5, 0.26), legMat); beam.position.set(x, y, ground + r); group.add(beam);
    }
    for (const dy of ys) for (const dx of small ? [0] : [-1, 1]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.7, 18), tyreMat); w.rotation.z = Math.PI / 2; w.position.set(x + dx * r * 0.5, y + dy * axleGap(r), ground + r); group.add(w);
      if (!small) { const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.72, 12), hubMat); hub.rotation.z = Math.PI / 2; hub.position.copy(w.position); group.add(hub); }
    }
  };
  const extra = spec?.[3] ?? [];
  const rows = extra.find((e) => e.rows);
  if (rows) { for (const dx of [-0.7, 0.7]) leg(dx, noseY, 1, wr * 0.65); } else leg(0, noseY, 1, wr * 0.65);
  if (rows) { for (let i = 0; i < rows.rows; i++) for (const sx of [-1, 1]) leg(sx * track, mainY + (i - (rows.rows - 1) / 2) * rows.pitch, 1, wr); }
  else for (const sx of [-1, 1]) leg(sx * track, mainY, spec ? spec[2] : heavy ? 3 : 1, wr);
  for (const e of extra) if (!e.rows) { if (e.track) { for (const sx of [-1, 1]) leg(sx * e.track / 2, mainY + e.dy, e.axles, wr); } else leg(0, mainY + e.dy, e.axles, wr * 0.95); }
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.userData.wheels = group.children.filter((o) => o.geometry?.type === 'CylinderGeometry' && o.material === tyreMat).length;
  return { group, bottom: ground };
}
