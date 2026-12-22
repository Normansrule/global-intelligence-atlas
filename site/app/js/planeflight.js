// SPDX-License-Identifier: AGPL-3.0-only
// v2.59 "In flight": an airborne plane up close as it is in the air, not parked on an apron. Its wheels are up, its
// nose is raised by its climb (or lowered by its descent) as the live vertical rate says, a deck of cloud lies far
// below at a typical height, and its lights work as the real ones do: a red navigation light on the left wingtip,
// green on the right and white at the tail, white strobes on both wingtips flashing twice a second and a red beacon
// on the top and bottom of the fuselage flashing about once a second. Above 26,000 ft each engine leaves a contrail.
// The pose comes from the live data; the clouds and lights are drawn to look right (the real clouds are on the globe).
import { THREE } from '../vendor/vendor.min.mjs';

const D2R = Math.PI / 180;
/** Nose angle from the live data: the flight path angle (climb over ground speed) plus a typical 2.5° cruise angle of attack. */
/** Which flashing lights are lit at time `now` (ms): strobes double-flash every 1.2 s, the red beacon flashes every 1 s, each flash 0.08–0.1 s. */
export function lightsAt(now) {
  const t = (now / 1000) % 1.2;
  return { strobe: t < 0.08 || (t > 0.2 && t < 0.28), beacon: (now / 1000) % 1 < 0.1 };
}

export function flightPose(a = {}, heli = false) {
  if (heli) return heliPose(a);
  const fpm = Number.isFinite(a.vs) ? a.vs : 0; const kt = Math.max(120, a.kt ?? 450);
  const g = Math.atan2(fpm * 0.3048 / 60, kt * 0.514444) / D2R; // climb in m/s over ground speed in m/s
  const pitch = Math.max(-6, Math.min(16, g + 2.5));
  return { gamma: g, pitch, climbing: fpm > 300, descending: fpm < -300, fpm };
}
/** v2.74 A helicopter's attitude: it tilts its rotor, and so its nose, down to fly forwards. About 1° for every 28 knots
 *  up to 6° is a typical figure (it varies with the type and its load); below 20 knots it is hovering and sits level. */
export function heliPose(a = {}) {
  const fpm = Number.isFinite(a.vs) ? a.vs : 0; const kt = Math.max(0, a.kt ?? 0); const hover = kt < 20;
  const g = Math.atan2(fpm * 0.3048 / 60, Math.max(10, kt) * 0.514444) / D2R;
  const pitch = hover ? 0 : -Math.max(0, Math.min(6, kt / 28));
  return { gamma: g, pitch, climbing: fpm > 300, descending: fpm < -300, fpm, hover, heli: true };
}
/** Contrails need cold air: drawn above 26,000 ft (where the air is usually below about −40 °C). */
export const contrails = (a = {}) => !a.ground && (a.altFt ?? 0) > 26000;
/** Where the lights go: the outermost points of the model (in its own units), found from its vertices. */
export function lightPoints(obj, skip = null) {
  obj.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(); const v = new THREE.Vector3();
  let L = null; let R = null; let T = null; let top = null; let bot = null; const box = new THREE.Box3().setFromObject(obj).applyMatrix4(inv);
  // the hidden landing gear is left out, and so is anything `skip` names (v2.74 a helicopter's turning rotors)
  const walk = (o, fn) => { if (!o.visible || (skip && skip(o))) return; fn(o); for (const ch of o.children) walk(ch, fn); };
  if (skip) { box.makeEmpty(); walk(obj, (o) => { if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } }); }
  const len = box.max.y - box.min.y; const midY = (box.max.y + box.min.y) / 2;
  walk(obj, (o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const p = o.geometry.attributes.position; const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const step = Math.max(1, Math.floor(p.count / 40000));
    for (let i = 0; i < p.count; i += step) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      if (!L || v.x < L.x) L = v.clone(); if (!R || v.x > R.x) R = v.clone(); if (!T || v.y < T.y) T = v.clone();
      if (Math.abs(v.x) < len * 0.03 && Math.abs(v.y - midY) < len * 0.12) { if (!top || v.z > top.z) top = v.clone(); if (!bot || v.z < bot.z) bot = v.clone(); }
    }
  });
  return { left: L, right: R, tail: T, top, bottom: bot, box };
}
/** A soft white cloud deck: a big disc with a canvas noise texture (no image to download). */
function cloudTexture(base = '#dfe6ec', puff = [255, 255, 255]) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256); const rgb = puff.join(',');
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 420; i++) { const x = rnd() * 256; const y = rnd() * 256; const r = 6 + rnd() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},0.55)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** The pieces of the flight scene, added once to the plane view's scene; show(a, obj, k) poses them for a plane. */
export function flightScene(scene) {
  const group = new THREE.Group(); group.name = 'in-flight'; group.visible = false; scene.add(group);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), new THREE.MeshBasicMaterial({ map: cloudTexture(), fog: true }));
  group.add(deck);
  // v2.74 a low helicopter has plain ground below it instead of a cloud deck (most fly beneath the cloud): a mottled
  // grey-green surface, not the real landscape
  const land = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), new THREE.MeshBasicMaterial({ map: cloudTexture('#6f7d63', [96, 112, 84]), fog: true }));
  land.material.map.repeat.set(160, 160); land.visible = false; group.add(land);
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const dot = (color, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: glow, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); p.renderOrder = 5; return p; };
  const nav = { left: dot(0xff1a1a, 14), right: dot(0x1aff5a, 14), tail: dot(0xffffff, 11) };
  const strobes = [dot(0xffffff, 26), dot(0xffffff, 26)]; const beacons = [dot(0xff2010, 18), dot(0xff2010, 18)];
  const lights = new THREE.Group(); for (const p of [...Object.values(nav), ...strobes, ...beacons]) lights.add(p);
  const trailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, map: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })() });
  const trails = new THREE.Group();
  let state = null;
  function show(a, obj, k, { engines = 2, S = 30, L = 35, heli = false, skip = null } = {}) {
    group.visible = true;
    const pose = flightPose(a, heli); const altM = Math.max(heli ? 30 : 300, (a.altFt ?? 30000) / 3.281);
    obj.position.set(0, 0, 0); obj.rotation.set(pose.pitch * D2R, 0, 0);
    trails.clear(); obj.remove(trails); obj.add(lights); const pts = lightPoints(obj, skip); const at = (p, v) => p && v.geometry.attributes.position.setXYZ(0, p.x, p.y, p.z);
    for (const [key, p] of Object.entries(nav)) { at(pts[key], p); p.geometry.attributes.position.needsUpdate = true; }
    at(pts.left, strobes[0]); at(pts.right, strobes[1]); at(pts.top, beacons[0]); at(pts.bottom, beacons[1]);
    for (const p of [...strobes, ...beacons]) p.geometry.attributes.position.needsUpdate = true;
    // the cloud deck: tops about 2 km up over most of the world (low and middle cloud), never closer than 300 m below
    const top = Math.min(2000, altM * 0.45); deck.position.set(0, 0, -(altM - top));
    // v2.74 a helicopter below 2,000 m: plain ground at its height above sea level instead (the real ground may be higher)
    const overGround = heli && altM < 2000; deck.visible = !overGround; land.visible = overGround; if (overGround) land.position.set(0, 0, -altM);
    for (const p of strobes) p.userData.off = heli; // helicopters carry no wingtip strobes
    // contrails: one per engine, starting about a wingspan behind it, 600 m long and fading
    const on = !heli && contrails(a); // a helicopter flies too low and too slowly to leave one
    if (on) {
      const n = Math.max(1, Math.min(4, engines)); const xs = n === 1 ? [0] : n === 2 ? [-0.26, 0.26] : n === 3 ? [-0.26, 0, 0.26] : [-0.38, -0.2, 0.2, 0.38];
      const span = pts.right && pts.left ? (pts.right.x - pts.left.x) : S / k; const back = pts.tail ? pts.tail.y : -L / 2 / k;
      for (const x of xs) { const len = 600 / k; const w = Math.max(1.2, S * 0.04) / k; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), trailMat); m.position.set(x * span, back - len / 2 - (S * 0.4) / k, (pts.left?.z ?? 0)); m.rotation.y = 0; trails.add(m);
        const m2 = m.clone(); m2.rotation.y = Math.PI / 2; trails.add(m2); }
      obj.add(trails);
    }
    state = { pose, deckZ: overGround ? land.position.z : deck.position.z, ground: overGround, heli, trails: on ? trails.children.length / 2 : 0, lights: pts };
    return state;
  }
  function hide(obj) { group.visible = false; obj?.remove(lights); obj?.remove(trails); state = null; }
  /** Called each frame: strobes double-flash every 1.2 s, beacons flash every 1 s, each flash 0.08 s. */
  let tickAt = null;
  function tick(now) {
    if (!group.visible) return;
    tickAt = now; const { strobe: st, beacon: b } = lightsAt(now);
    for (const p of strobes) p.visible = st && !p.userData.off; for (const p of beacons) p.visible = b;
  }
  return { group, show, hide, tick, state: () => state, strobeOn: () => strobes[0].visible, tickAt: () => tickAt, dispose() { glow.dispose(); deck.geometry.dispose(); deck.material.map.dispose(); deck.material.dispose(); land.geometry.dispose(); land.material.map.dispose(); land.material.dispose(); trailMat.map.dispose(); trailMat.dispose(); } };
}
