// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: real 3D aircraft (v2.50).
// Detailed models of 39 aircraft (covering 68 type designators), from the Flightradar24 3D view set (github.com/Flightradar24/fr24-3d-models,
// GPL-2.0), which were made from FlightGear's aircraft (FGMEMBERS). They were converted from glTF 1.0 to glTF 2.0 and
// compressed (quantized geometry, WebP textures at 1,024 px; no meshopt, whose decoder is WebAssembly and not allowed by the CSP) by tools/build-aircraft-models.mjs; the models themselves
// stay under GPL-2.0 (LICENSES/fr24-3d-models-GPL-2.0.txt). They are in the makers' plain house colours, not an
// airline's paint. A type with no model of its own borrows its nearest relative's (the 737 MAX 8 the 737-800), scaled
// to the type's real length; everything else keeps the drawn model from planes3d.js.
import { THREE } from '../vendor/vendor.min.mjs';
import { REAL_MORE, GEAR_MORE, OWN_GEAR_MORE, ORIENTED, SIT } from './planemodels-more.js'; // v2.74 more real aircraft types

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
  C550: ['citation'], C551: ['citation'], P28A: ['pa28'], P28B: ['pa28'], P28R: ['pa28'], AS21: ['ask21'],
  // v2.64 Helicopters, from FlightGear's own models (FGMEMBERS, GPL-2.0) by tools/build-heli-models.py; v2.74: 33 of them,
  // each with rotors that turn. A type with no model of its own names the close relative it is drawn with, or, marked
  // 'like', a helicopter of about its size and layout that is not a relative (the note then says so).
  R44: ['h-r44'], R22: ['h-r22'], R66: ['h-r44', 'Robinson R44'],
  B06: ['h-b206'], B06T: ['h-b206', 'Bell 206 JetRanger'], B505: ['h-b206', 'Bell 206 JetRanger'],
  B407: ['h-b407'], B427: ['h-b407', 'Bell 407', 'like'], B429: ['h-b407', 'Bell 407', 'like'],
  B430: ['h-b430'], B230: ['h-b430', 'Bell 430'], B222: ['h-b430', 'Bell 430'],
  UH1: ['h-uh1'], HUEY: ['h-uh1'], B214: ['h-uh1', 'UH-1 Huey'], B212: ['h-b212'], UH1N: ['h-b212'], B412: ['h-b412'], UH1Y: ['h-b412', 'Bell 412'],
  AS50: ['h-as350'], H125: ['h-as350'], AS55: ['h-as350', 'AS350'],
  EC30: ['h-ec130'], H130: ['h-ec130'], EC20: ['h-ec130', 'EC130', 'like'],
  EC35: ['h-ec135'], EC45: ['h-ec145'], H145: ['h-ec145', 'EC145'], BK17: ['h-bk117'], B105: ['h-bo105'],
  AS65: ['h-as365'], S65C: ['h-as365', 'AS365 Dauphin'], EC55: ['h-as365', 'AS365 Dauphin'], H160: ['h-as365', 'AS365 Dauphin', 'like'],
  AS32: ['h-as332'], AS3B: ['h-as332', 'AS332 Super Puma'], EC25: ['h-as332', 'AS332 Super Puma'], PUMA: ['h-as332', 'AS332 Super Puma'],
  A139: ['h-aw139'], A149: ['h-aw139', 'AW139'], A169: ['h-aw139', 'AW139', 'like'], A189: ['h-aw139', 'AW139'], A109: ['h-aw139', 'AW139', 'like'], A119: ['h-aw139', 'AW139', 'like'], EC75: ['h-aw139', 'AW139', 'like'], H175: ['h-aw139', 'AW139', 'like'],
  S76: ['h-s76'], H60: ['h-uh60'], S70: ['h-uh60'], UH60: ['h-uh60'], S92: ['h-uh60', 'UH-60 Black Hawk'], NH90: ['h-uh60', 'UH-60 Black Hawk', 'like'],
  S58P: ['h-s58'], S58T: ['h-s58', 'piston-engined S-58'], WESX: ['h-s58', 'Sikorsky S-58'],
  H47: ['h-ch47'], H46: ['h-ch47', 'CH-47 Chinook'], H53: ['h-ch53', 'CH-53E Super Stallion'], H53S: ['h-ch53'], V22: ['h-v22'],
  H64: ['h-ah64'], TIGR: ['h-tiger'], MI24: ['h-mi24'], KA50: ['h-ka50'], KA52: ['h-ka50', 'Ka-50'], OH1: ['h-oh1'],
  ALO2: ['h-alo2'], LAMA: ['h-alo2', 'Alouette II'], ALO3: ['h-alo3'], GAZL: ['h-gazelle'],
  H500: ['h-md500', 'Hughes OH-6 Cayuse'], EXPL: ['h-md900'],
  // v2.71 Modern business jets, from FlightGear's own models (GPL-2.0) by tools/build-jet-models.py; gear is drawn by realGear.
  GLF5: ['j-g550'], GA5C: ['j-g550', 'Gulfstream G550'], GLF6: ['j-g550', 'Gulfstream G550'], GA6C: ['j-g550', 'Gulfstream G550'],
  GA7C: ['j-g550', 'Gulfstream G550'], GA8C: ['j-g550', 'Gulfstream G550'], GLF4: ['j-g550', 'Gulfstream G550'], GLEX: ['j-g550', 'Gulfstream G550'],
  GL5T: ['j-g550', 'Gulfstream G550'], GL7T: ['j-g550', 'Gulfstream G550'], GL8T: ['j-g550', 'Gulfstream G550'],
  CL60: ['j-cl650'], CL30: ['j-cl650', 'Challenger 650'], CL35: ['j-cl650', 'Challenger 650'], G280: ['j-cl650', 'Challenger 650'], GALX: ['j-cl650', 'Challenger 650'],
  F2TH: ['j-cl650', 'Challenger 650'], E545: ['j-cl650', 'Challenger 650'], E550: ['j-cl650', 'Challenger 650'], H25B: ['j-cl650', 'Challenger 650'],
  PC24: ['j-pc24'], LJ35: ['j-pc24', 'Pilatus PC-24'], LJ40: ['j-pc24', 'Pilatus PC-24'], LJ45: ['j-pc24', 'Pilatus PC-24'], LJ60: ['j-pc24', 'Pilatus PC-24'],
  LJ75: ['j-pc24', 'Pilatus PC-24'], BE40: ['j-pc24', 'Pilatus PC-24'], HDJT: ['j-pc24', 'Pilatus PC-24'], C25C: ['j-pc24', 'Pilatus PC-24'],
  E50P: ['j-phenom'], E55P: ['j-phenom', 'Phenom 100'], C510: ['j-phenom', 'Phenom 100'], EA50: ['j-phenom', 'Phenom 100'], SF50: ['j-phenom', 'Phenom 100'],
  C525: ['j-phenom', 'Phenom 100'], C25A: ['j-phenom', 'Phenom 100'], C25B: ['j-phenom', 'Phenom 100'], C25M: ['j-phenom', 'Phenom 100'], PRM1: ['j-phenom', 'Phenom 100'],
  C750: ['j-c750'], C700: ['j-c750', 'Citation X'], C68A: ['j-c750', 'Citation X'], C680: ['j-c750', 'Citation X'], C56X: ['j-c750', 'Citation X'], C650: ['j-c750', 'Citation X'],
  FA50: ['j-fa50'], F900: ['j-fa50', 'Falcon 50'], FA7X: ['j-fa50', 'Falcon 50'], FA8X: ['j-fa50', 'Falcon 50'], FA6X: ['j-fa50', 'Falcon 50'],
};
Object.assign(REAL, REAL_MORE);
/** v2.64 Is this model file a helicopter? (Its highest point is the rotor mast, not a tail fin.) */
export const isHeliFile = (f) => f === 'heli' || /^h-/.test(String(f));
/** Models that carry their own wheels or skids (light aircraft, the glider, the helicopter): no gear is added. */
const OWN_GEAR = new Set(['citation', 'pa28', 'ask21', 'heli', 'h-r44', 'h-b206', 'h-as350', 'h-ec145', 'h-aw139', 'h-uh60', 'h-uh1']);
for (const f of OWN_GEAR_MORE) OWN_GEAR.add(f);
const BASE = new URL('../models/aircraft/', import.meta.url);
/** The model file for a type, or null: { file, url, as } (as = the related type drawn, when not exact). */
export function realModel(type) {
  const r = REAL[String(type ?? '').toUpperCase()]; if (!r) return null;
  return { file: r[0], url: new URL(`${r[0]}.glb`, BASE).href, as: r[1] ?? null, like: r[2] === 'like' };
}

let loaderP = null;
const loader = () => (loaderP ??= import('../vendor/gltf.min.mjs').then(({ GLTFLoader }) => new GLTFLoader()));
const files = new Map(); // file -> Promise<THREE.Group> (as loaded, shared; each use clones it)

/**
 * The real model of `type`, turned into the atlas's plane frame (nose towards +Y, up +Z, right wing +X, metres),
 * centred on its length and span with the wheels' contact patch at z = 0 when `gear` is on. Scaled to `length`
 * metres when given (a relative or a stretch), else at the model's own size.
 * Resolves { group, gear, box, L, S, H, file, as, rotors }, or rejects when the file cannot load. For a helicopter L, S
 * and H are measured with the rotors turning, and `rotors` (makeRotors below) turns them.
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
  if (!isHeliFile(m.file) && !ORIENTED.has(m.file)) { const top = topPoint(inner); const b = new THREE.Box3().setFromObject(inner); if (top.y > (b.min.y + b.max.y) / 2) inner.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI)); }
  // v2.74 a helicopter is measured with its rotors turning (each rotor's whole disc), as its published length is
  const heli = isHeliFile(m.file); const rotors = heli ? makeRotors(inner) : null;
  const box0 = new THREE.Box3().setFromObject(inner); rotors?.grow(box0, inner); const size0 = box0.getSize(new THREE.Vector3());
  const s = length ? length / size0.y : 1; inner.scale.multiplyScalar(s); inner.position.multiplyScalar(s);
  const box = new THREE.Box3().setFromObject(inner); rotors?.grow(box, inner); const c = box.getCenter(new THREE.Vector3());
  inner.position.x -= c.x; inner.position.y -= c.y; inner.position.z -= c.z; box.translate(c.negate());
  inner.traverse((o) => { if (o.isMesh && !o.name.endsWith('-disc')) { o.castShadow = true; o.receiveShadow = true; const mt = o.material; if (mt?.isMeshStandardMaterial) { mt.envMapIntensity = 0.9; if (!mt.map && mt.metalness > 0.5) mt.roughness = Math.max(mt.roughness, 0.25); } } });
  const L = box.max.y - box.min.y; const S = box.max.x - box.min.x; const H = box.max.z - box.min.z;
  const gear = OWN_GEAR.has(m.file) || heli ? { group: new THREE.Group(), bottom: box.min.z } : realGear(inner, box, L, S, cls, m.file, type);
  // v2.74 a model built with its own retractable gear as a separate part (tools/build-more-aircraft.py names it `gear`):
  // planeview.js hides it in the air. Fixed gear stays down in flight, as on the real aeroplane.
  const ownGear = /^p-/.test(m.file) ? inner.getObjectByName('gear') ?? null : null;
  const fixedGear = /^p-/.test(m.file) && OWN_GEAR.has(m.file) && !ownGear;
  // v2.74 a tail-dragger was built sitting on its tail wheel, nose up; `level(true)` turns it back level for the air.
  const tilt = new THREE.Group(); tilt.add(inner); const sit = SIT[m.file] ?? 0;
  const level = (on) => { tilt.rotation.x = on && sit ? -sit * Math.PI / 180 : 0; };
  const group = new THREE.Group(); group.add(tilt); group.add(gear.group); group.userData.real = m.file;
  return { group, gear: gear.group, ownGear, fixedGear, sit, level, wheelZ: gear.bottom, box, L, S, H, file: m.file, as: m.as, like: m.like, rotors };
}

/** How a turning rotor is shown. `turns` is what the eye is given, in turns a second: far below the real speed, because
 *  a rotor at 400 turns a minute moves 40° between two frames and its blades would flicker or seem to stand still or run
 *  backwards (temporal aliasing). So the blades turn slowly enough to follow and a translucent disc carries the speed:
 *  faint at ground idle with solid blades, strong in flight with the blades faded to a blur. */
const ROTOR_LOOK = {
  stop: { main: 0, tail: 0, blade: 1, disc: 0 },
  idle: { main: 0.55, tail: 1.3, blade: 1, disc: 0.1 },
  flight: { main: 1.9, tail: 2.6, blade: 0.22, disc: 0.34 },
};
let discTex = null;
/** The blur of a turning rotor: a soft grey ring, thin at the hub, darker towards the tips, with a hint of the blades. */
function rotorDiscTexture() {
  if (discTex) return discTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 6, 128, 128, 127);
  gr.addColorStop(0, 'rgba(40,44,48,0)'); gr.addColorStop(0.12, 'rgba(40,44,48,0.35)'); gr.addColorStop(0.7, 'rgba(40,44,48,0.8)'); gr.addColorStop(0.93, 'rgba(40,44,48,1)'); gr.addColorStop(0.985, 'rgba(120,112,60,0.9)'); gr.addColorStop(1, 'rgba(40,44,48,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'destination-out'; // lighter and darker sectors, as a blurred rotor shows
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 130, (i * Math.PI) / 3, (i * Math.PI) / 3 + 0.5); g.closePath(); g.fill(); }
  discTex = new THREE.CanvasTexture(c); discTex.colorSpace = THREE.SRGBColorSpace; return discTex;
}
/**
 * v2.74 The rotors of a helicopter model: the nodes named rotor-main, rotor-main-2, rotor-tail… that
 * tools/build-heli-models.py writes, each with its hub at the node's origin and { kind, axis, rpm, radius } in its
 * extras. Returns { list, set(look), tick(seconds), look, grow(box, root) }: set('stop' | 'idle' | 'flight') chooses how
 * they are shown (ROTOR_LOOK), tick turns them. Each rotor's materials are its own copies, so fading the blades of one
 * helicopter does not fade another's.
 */
export function makeRotors(root) {
  const list = [];
  root.traverse((o) => {
    const u = o.userData; if (!/^rotor-(main|tail)(-\d+)?$/.test(o.name) || !Array.isArray(u?.axis) || !(u.radius > 0)) return;
    const axis = new THREE.Vector3(...u.axis).normalize(); const mats = [];
    o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.userData.wasTransparent = m.material.transparent; m.material.userData.opacity0 = m.material.opacity; mats.push(m.material); } });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(u.radius, 56), new THREE.MeshBasicMaterial({ map: rotorDiscTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: true }));
    disc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis); disc.visible = false; disc.name = o.name + '-disc'; disc.renderOrder = 3; o.add(disc);
    list.push({ node: o, name: o.name, kind: u.kind === 'tail' ? 'tail' : 'main', axis, rpm: +u.rpm || 0, radius: +u.radius, angle: 0, q0: o.quaternion.clone(), mats, disc });
  });
  const q = new THREE.Quaternion(); const api = { list, look: 'stop' };
  api.set = (look) => {
    const k = ROTOR_LOOK[look] ? look : 'stop'; api.look = k; const L = ROTOR_LOOK[k];
    for (const r of list) {
      r.disc.visible = L.disc > 0; r.disc.material.opacity = L.disc * (r.kind === 'tail' ? 1.25 : 1);
      for (const m of r.mats) { const fade = L.blade < 1; m.transparent = fade || m.userData.wasTransparent; m.opacity = m.userData.opacity0 * L.blade; m.depthWrite = !fade; m.needsUpdate = true; }
      r.node.traverse((o) => { if (o.isMesh && o !== r.disc) o.castShadow = L.blade === 1; });
    }
  };
  api.tick = (dt) => {
    const L = ROTOR_LOOK[api.look]; const t = Math.min(0.1, Math.max(0, dt));
    for (const r of list) { const w = L[r.kind]; if (!w) continue; r.angle = (r.angle + w * 2 * Math.PI * t) % (2 * Math.PI); r.node.quaternion.copy(r.q0).multiply(q.setFromAxisAngle(r.axis, r.angle)); }
  };
  /** Widen a box (in the frame root's parent uses) to hold every rotor's whole disc. */
  api.grow = (box, top) => {
    top.updateMatrixWorld(true); const c = new THREE.Vector3(); const a = new THREE.Vector3(); const sc = new THREE.Vector3(); const e = new THREE.Vector3();
    for (const r of list) {
      r.node.getWorldPosition(c); a.copy(r.axis).transformDirection(r.node.matrixWorld); r.node.matrixWorld.decompose(e, q, sc); const R = r.radius * Math.abs(sc.x);
      e.set(R * Math.sqrt(Math.max(0, 1 - a.x * a.x)), R * Math.sqrt(Math.max(0, 1 - a.y * a.y)), R * Math.sqrt(Math.max(0, 1 - a.z * a.z)));
      box.expandByPoint(c.clone().add(e)); box.expandByPoint(c.clone().sub(e));
    }
    return box;
  };
  return api;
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
  // v2.71 business jets: track and wheelbase rounded from the makers' published three-view drawings (Approximation).
  'j-g550': [4.2, 13.7, 1], 'j-cl650': [3.2, 10.6, 1], 'j-c750': [3.4, 9.0, 1], 'j-fa50': [4.0, 7.2, 1], 'j-pc24': [2.9, 6.2, 1], 'j-phenom': [2.9, 4.7, 1],
};
Object.assign(GEAR, GEAR_MORE);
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
  const heavy = L > 50; const small = L < 20; const jet = /^j-/.test(String(file)); // v2.71 a business jet: small tyres, low belly
  const wr = jet ? Math.min(0.45, Math.max(0.27, L * 0.019)) : spec ? (spec[2] >= 2 ? 0.64 : L > 40 ? 0.6 : 0.56) : heavy ? 0.62 : cls === 'turboprop' || cls === 'regional' ? 0.42 : small ? 0.2 : 0.55;
  const ground = box.min.z - (jet ? Math.max(0.35, L * 0.03) : small ? 0.12 : 0.6); // tyres' bottom: below the lowest engine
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
