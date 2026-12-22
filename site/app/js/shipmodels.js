// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: real 3D ships (v2.74).
// Detailed models of seven vessels from FlightGear's base data (gitlab.com/flightgear/fgdata, GNU GPL, version 2 text; four of
// them converted by FlightGear from the Naval Postgraduate School's SAVAGE archive, three-clause BSD notice): a
// Nimitz-class aircraft carrier, a Ticonderoga-class cruiser, an Oliver Hazard Perry-class frigate, a San Antonio-class
// amphibious transport dock, an 11 m cruising sloop, a 215 m cruise ship and a 70 m stern trawler. tools/build-ship-models.py turned them into glTF 2.0 in the
// ship frame below; they are quantized, with WebP textures (no meshopt, no Draco: their decoders are WebAssembly,
// which the Content Security Policy does not allow). See site/app/models/ships/CREDITS.md.
//
// A ship's Automatic Identification System (AIS) broadcast gives only a broad type, a name and a size, never a class.
// So a model here is a stand-in for the KIND of ship, scaled to the broadcast length, and the view says so; it is called
// the ship itself only when the broadcast name is the name of the ship the model was made from. Every other kind of
// ship keeps the drawn model from shipview.js, which was judged the more lifelike of the two (docs/ASSUMPTIONS.md),
// and so does a ship too far from a model's own size for the model to be a fair stand-in.
//
// Frames. The files: +X towards the bow, +Y up, +Z to starboard, metres, the origin amidships on the centre line at
// the waterline. shipview.js: +x towards the bow, +y to port, +z up, the sea at z = 0. loadShipModel() turns one into
// the other (a quarter turn about x).
import { THREE } from '../vendor/vendor.min.mjs';

/**
 * The models. L, B, top, draught: the model's own overall length, greatest width, height above and depth below its
 * waterline (m). real: the real ship's published length overall, beam and draught (m); for a generic design (of: null)
 * the design's own length and beam and a usual draught for it. noun: 'ship' or 'boat', for the words. wlB: the hull's width at the
 * waterline (m), for the foam round it. fit: the range of broadcast lengths (as a multiple of the real length) the
 * model may stand in for. beam: whether the broadcast beam is applied (not for the carrier, whose flight deck
 * overhangs the hull so that "beam" can mean either). same: names that are the very ship the model was made from.
 * sisters: names of ships of the same class (only looked at for a ship of the right kind and length).
 */
export const SHIP_MODELS = {
  'carrier-nimitz': { kind: 'an aircraft carrier', cls: 'Nimitz class, United States Navy', of: 'USS Harry S. Truman (CVN-75)', L: 335.7, B: 86.7, top: 65.1, draught: 3.1, wlB: 40.8, real: [332.8, 76.8, 11.3], fit: [0.72, 1.12], beam: false, hullNo: '75',
    same: /\bTRUMAN\b/, sisters: /\b(NIMITZ|EISENHOWER|VINSON|ROOSEVELT|LINCOLN|WASHINGTON|STENNIS|REAGAN|BUSH)\b/, tris: 66_873,
    gaps: 'The model ends just under the waterline, so the 11 m of hull below it is not shown. Four aircraft are parked on deck; a working carrier has dozens.' },
  'cruiser-ticonderoga': { kind: 'a cruiser or large destroyer', cls: 'Ticonderoga class, United States Navy', of: 'USS Lake Champlain (CG-57)', L: 171.9, B: 20.6, top: 43.8, draught: 7.8, wlB: 16.8, real: [172.8, 16.8, 10.2], fit: [0.8, 1.25], beam: true, hullNo: '57',
    same: /\bLAKE CHAMPLAIN\b/, sisters: /\b(BUNKER HILL|MOBILE BAY|ANTIETAM|LEYTE GULF|SAN JACINTO|PHILIPPINE SEA|PRINCETON|NORMANDY|MONTEREY|CHANCELLORSVILLE|ROBERT SMALLS|COWPENS|GETTYSBURG|CHOSIN|HUE CITY|SHILOH|VELLA GULF|PORT ROYAL|CAPE ST GEORGE|LAKE ERIE)\b/, tris: 102_117 },
  'frigate-perry': { kind: 'a frigate', cls: 'Oliver Hazard Perry class, United States Navy', of: 'USS Oliver Hazard Perry (FFG-7)', L: 131.8, B: 16.5, top: 34.9, draught: 0, wlB: 13.7, real: [135.6, 13.7, 6.7], fit: [0.64, 1.2], beam: true, hullNo: '7',
    same: /\bOLIVER HAZARD PERRY\b/, sisters: null, tris: 6_957, gaps: 'The model ends at the waterline, so the hull below it is not shown.' },
  'lpd-sanantonio': { kind: 'an amphibious ship', cls: 'San Antonio class amphibious transport dock, United States Navy', of: 'USS San Antonio (LPD-17)', L: 208.1, B: 33.8, top: 44.1, draught: 6.1, wlB: 31.9, real: [208.5, 31.9, 7.0], fit: [0.8, 1.32], beam: true, hullNo: '17',
    same: /\bSAN ANTONIO\b/, sisters: /\b(NEW ORLEANS|MESA VERDE|GREEN BAY|NEW YORK|SAN DIEGO|ANCHORAGE|ARLINGTON|SOMERSET|JOHN P\.? MURTHA|PORTLAND|FORT LAUDERDALE|RICHARD M\.? MCCOOL)\b/, tris: 3_179 },
  'sail-sloop': { kind: 'a sailing yacht', cls: 'a cruising sloop under mainsail and jib', of: null, noun: 'boat', L: 11.4, B: 3.6, top: 16.3, draught: 1.7, wlB: 3.2, real: [11.4, 3.6, 1.8], fit: [0.5, 2.3], beam: true, hullNo: null, same: null, sisters: null, tris: 921 },
  // v2.74 two civilian kinds where the real model is clearly more lifelike than the drawn one (docs/ASSUMPTIONS.md)
  'cruise-generic': { kind: 'a cruise ship', cls: 'a generic design of about 215 m from the 1990s', of: null, noun: 'ship', L: 215.5, B: 27.3, top: 40.9, draught: 0.1, wlB: 16.3, real: [215.5, 25.9, 7.5], fit: [0.7, 1.45], beam: true, hullNo: null, same: null, sisters: null, tris: 1_426,
    gaps: 'The model ends at the waterline, so the hull below it is not shown. Its funnel is painted plain white: it carries no cruise line\'s colours.' },
  'trawler-large': { kind: 'a large fishing trawler', cls: 'a stern trawler of about 70 m', of: null, noun: 'ship', L: 69.5, B: 13.7, top: 19.0, draught: 2.0, wlB: 8.6, real: [69.5, 9.1, 5.0], fit: [0.65, 1.45], beam: true, hullNo: null, same: null, sisters: null, tris: 551,
    gaps: 'The model\'s hull stops a little under the waterline, so most of the hull below it is not shown.' },
};
/** Which model stands in for which kind of ship (shipview.js's SHIP_CLASSES ids). Kinds not listed stay drawn. */
export const KIND_MODEL = { carrier: 'carrier-nimitz', destroyer: 'cruiser-ticonderoga', frigate: 'frigate-perry', amphib: 'lpd-sanantonio', sail: 'sail-sloop', cruise: 'cruise-generic', fishing: 'trawler-large' };
/** How far a model's width may be changed to match a broadcast beam: no more than 15 % narrower or 20 % wider. */
export const BEAM_FIT = [0.85, 1.2];
const BASE = new URL('../models/ships/', import.meta.url);
const fmt = (n, d = 0) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: d });

/**
 * The real model for a kind of ship at its size, or null when the kind has none or the ship is too far from the
 * model's own size for it to be a fair stand-in. dims = { L, B, T } (m), meta = the AIS fields (name is used).
 * Returns { file, url, model, scale, beamK, exact, sister, stretched }.
 */
export function realShipModel(cls, dims = {}, meta = {}) {
  const file = KIND_MODEL[cls]; const m = SHIP_MODELS[file]; const L = Number(dims.L) || 0; if (!m || !(L > 0)) return null;
  const k = L / m.real[0]; if (k < m.fit[0] || k > m.fit[1]) return null;
  const scale = L / m.L; const name = String(meta.name ?? '').toUpperCase();
  let beamK = 1;
  if (m.beam && Number(dims.B) > 0) beamK = Math.max(BEAM_FIT[0], Math.min(BEAM_FIT[1], (dims.B / L) / (m.real[1] / m.real[0])));
  if (Math.abs(beamK - 1) < 0.03) beamK = 1;
  const near = Math.abs(k - 1) < 0.06; const navy = !!m.of; // only a model of one real ship can be that ship or her sister
  const exact = navy && near && !!m.same?.test(name); const sister = navy && near && !exact && !!m.sisters?.test(name);
  return { file, url: new URL(`${file}.glb`, BASE).href, model: m, scale, beamK, exact, sister, stretched: beamK !== 1 };
}

/** What the view shows, in plain words, for the note under the picture and the notice above it. */
export function shipModelNote(r, dims, { military = false } = {}) {
  const m = r.model; const L = fmt(dims.L); void military;
  const size = `scaled to ${dims.real === false ? 'a typical' : 'its broadcast'} length of ${L} m${r.stretched ? ` and made ${fmt(Math.abs(r.beamK - 1) * 100)}% ${r.beamK > 1 ? 'wider' : 'narrower'} to come nearer its ${fmt(dims.B, 1)} m beam` : ''}`;
  const noun = m.noun ?? 'ship';
  let lead;
  if (r.exact) lead = `A detailed 3D model of ${m.of}, the ship this name belongs to, ${size}. It shows the ship as modelled some years ago, not as she is today.`;
  else if (r.sister) lead = `A detailed 3D model of a ship of the ${m.cls}, the class this ship's name belongs to, ${size}. The model was made from ${m.of}, so it is a sister ship, not this exact one${m.hullNo ? `, and the number ${m.hullNo} painted on it is hers` : ''}.`;
  else if (m.of) lead = `A detailed 3D model of ${m.kind}, ${size}. Not this exact ship: the model shows ${m.of}, ${m.cls}${m.hullNo ? `, and her number ${m.hullNo} is painted on it` : ''}.`;
  else lead = `A detailed 3D model of ${m.kind}, ${m.cls}, ${size}. Not this exact ${noun}.`;
  return `${lead}${m.gaps ? ` ${m.gaps}` : ''}`;
}

let loaderP = null;
const loader = () => (loaderP ??= import('../vendor/gltf.min.mjs').then(({ GLTFLoader }) => new GLTFLoader()));
const files = new Map(); // file -> Promise<THREE.Group> (as loaded and prepared once; each use clones it, sharing geometry and materials)
/** Which model files have been asked for so far (for tests: nothing loads before a ship that needs it is shown). */
export const loadedShipFiles = () => [...files.keys()];

function prepare(scene) {
  scene.traverse((o) => {
    if (o.isLine || o.isLineSegments || o.isPoints) { o.visible = false; return; }
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    for (const mt of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!mt) continue;
      // painted steel under the sky: not shiny, lit from both sides (many of these hulls are single skins), and a
      // little of its own shadow kept off double-sided faces
      if (mt.isMeshStandardMaterial) { mt.metalness = 0; mt.roughness = Math.max(0.55, mt.roughness ?? 0.7); mt.envMapIntensity = 0.85; }
      mt.shadowSide = THREE.FrontSide;
      if (mt.map) { mt.map.anisotropy = 4; mt.map.needsUpdate = true; }
      if (mt.transparent && mt.opacity > 0.9) { mt.transparent = false; mt.depthWrite = true; }
    }
  });
  return scene;
}

/**
 * The real model for this kind and size, in shipview's frame (+x bow, +y port, +z up, the sea at z = 0), scaled to
 * dims.L and, within BEAM_FIT, to dims.B. Resolves { group, file, model, scale, beamK, exact, sister, stretched, box,
 * top (m above the sea), halfBeam (m, the widest point), wlB (m, width at the waterline), note } and rejects when
 * the kind has no model or the file cannot load (the caller keeps its drawn ship).
 */
export async function loadShipModel(cls, dims = {}, meta = {}, { military = Number(meta.shipType) === 35 } = {}) {
  const r = realShipModel(cls, dims, meta); if (!r) throw new Error(`no real model for ${cls} at ${dims.L} m`);
  if (!files.has(r.file)) files.set(r.file, loader().then((l) => l.loadAsync(r.url)).then((g) => prepare(g.scene)));
  let src; try { src = await files.get(r.file); } catch (e) { files.delete(r.file); throw e; }
  const inner = src.clone(true); inner.rotation.x = Math.PI / 2; // glTF (X, Y, Z) -> ship (X, -Z, Y)
  const group = new THREE.Group(); group.add(inner); group.scale.set(r.scale, r.scale * r.beamK, r.scale); group.userData.real = r.file;
  group.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(group);
  return { ...r, group, box, top: box.max.z, halfBeam: Math.max(box.max.y, -box.min.y), wlB: r.model.wlB * r.scale * r.beamK, note: shipModelNote(r, dims, { military }) };
}
