// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: what a plane looks like, close up and from the ground.
// A small 3D viewer inside the flight panel. "Close up" turns the aircraft's class model at its real size
// next to a 1.8 m person. "From the ground" puts you on the ground below, looking up at 60° to where the
// plane really is (its true height and size), with the Moon drawn at its true size for comparison.
// "Binoculars" is the same view magnified ten times. All sizes are real, which is the point: an airliner
// at cruise height is smaller in the sky than the Moon. "Street level" stands you in the real landscape (terrain and
// OpenStreetMap buildings, landscape.js) at the spot from which the plane is 30° above the horizon.
import { THREE } from '../vendor/vendor.min.mjs';
import { CLASSES, CLASS_TYPE, classOf, nameDecal, planeGeometry, typeModel } from './planes3d.js';
import { realModel, loadRealModel, isHeliFile } from './planemodels.js';
import { LIVERY_MORE } from './planemodels-more.js';
const MILITARY = new Set(LIVERY_MORE.military); // v2.74 models shown in an air force's colours
import { model as typeInfo, decodeCall } from './flightdb.js';
import { solarElevation } from './astro.js';
import { skyEnvironment, filmic, paint, contactShadow, apron } from './realism.js';
import { buildLandscape, disposeLandscape, landscapeMaterial, toLatLng } from './landscape.js';
import { flightScene } from './planeflight.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const D2R = Math.PI / 180;
const MOON_DEG = 0.52;
const fmtDeg = (d) => (d >= 1 ? `${d.toFixed(1)}°` : d >= 0.1 ? `${d.toFixed(2)}°` : `${(d * 60).toFixed(1)} arcminutes`);

/** Geometry of the ground view: where the observer is relative to the plane, and how big it looks. */
export function groundView(a) {
  const c = CLASSES[classOf(a)];
  const onGround = a.ground || (a.altFt ?? 0) < 150;
  const hM = onGround ? 1.7 : (a.altFt ?? 0) / 3.281; // height above you
  const el = onGround ? 2 : 60; // degrees above the horizon you look up
  const slant = onGround ? 150 : hM / Math.sin(el * D2R);
  const size = Math.max(c.L, c.S); const deg = (2 * Math.atan(size / 2 / slant)) / D2R;
  const overhead = onGround ? deg : (2 * Math.atan(size / 2 / hM)) / D2R;
  return { cls: c, onGround, hM, el, slant, deg, overhead, armMm: 650 * Math.tan(deg * D2R) };
}

const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
/** "Boeing 777-300ER, drawn to scale: 73.9 m long, 64.8 m wingspan, two jet engines under the wings." */
function typeNote(info, tm, airline, real = null) {
  const where = tm.prop && tm.n === 1 ? 'in the nose' : tm.triFin ? '(two under the wings, one in the tail fin)' : tm.aft ? (tm.n === 3 ? 'at the tail, one on top' : 'on the tail') : tm.high ? 'under a high wing' : 'under the wings';
  const kind = { J: 'jet', T: 'turboprop', P: 'piston' }[info.engineKind] ?? '';
  const eng = tm.n ? `${WORDS[tm.n] ?? tm.n} ${kind} engine${tm.n === 1 ? '' : 's'} ${where}` : '';
  const fit = info.length ? `${info.length} m long, ${info.span} m wingspan` : `about ${Math.round(tm.L)} m long (typical of its class)`;
  if (real && isHeliFile(real.file)) return `${info.name}, a detailed 3D model of the ${TILTROTOR.test(info.type ?? '') ? 'tiltrotor, shown with its rotors pointing up as it has them to hover and land (in fast flight the real one tilts them forwards like propellers)' : 'helicopter'}${real.as ? ` (${real.like ? `no model of this type is available, so it is drawn as a helicopter of about its size and layout that is not a relative, the ${real.as}` : `its close relative the ${real.as}`}${info.overall ?? info.length ? ', scaled to this type’s length' : ', at that model’s own size'})` : ''}, to scale: ${Math.round(real.L * 10) / 10} m long with the rotors turning, ${Math.round(real.H * 10) / 10} m tall. ${rotorNote(real)} Shown in one owner’s colours, not this one’s. The orange figure is a 1.8 m person.`;
  if (real) return `${info.name}, a detailed 3D model of the type${real.as ? ` (its close relative the ${real.as}, scaled to this type’s length)` : ''}, to scale: ${info.length ? `${info.length} m long` : `${Math.round(real.L)} m long`}, ${Math.round(real.S * 10) / 10} m wingspan as drawn${eng ? `, ${eng}` : ''}${tm.tTail ? ', T-tail' : ''}. ${paintNote(real.file, airline)} The orange figure is a 1.8 m person.`;
  return `${info.name}, drawn to scale: ${fit}${eng ? `, ${eng}` : ''}${tm.tTail ? ', T-tail' : ''}.${tm.livery ? ' Tail in the airline’s colours.' : ''} The orange figure is a 1.8 m person.`;
}

/** v2.74 How the model is painted, said truthfully: a military type keeps a typical air force's colours and national
 *  markings; the more aeroplanes of v2.74 wear one of the type's own colour schemes (plain, the maker's, or a former
 *  operator's with its name painted out); the airliners of v2.50 and the business jets of v2.71 the maker's plain colours. */
function paintNote(file, airline) {
  if (MILITARY.has(file)) return 'Shown in a typical air force’s colours, with its national markings, not this aircraft’s own.';
  if (/^p-/.test(String(file))) return `Shown in one of the type’s usual colour schemes, not ${airline ? 'the airline’s' : 'this aircraft’s own'} paint.`;
  return `Shown in the maker’s plain colours, not ${airline ? 'the airline’s' : 'an airline’s'} paint.`;
}

/** v2.74 A tiltrotor is drawn with the helicopters; its notes say how it differs. */
const TILTROTOR = /^(V22|B609|AW609)$/;
/** v2.74 What the rotors are doing, said truthfully: turning (slowed for the eye, with the real speed), or still and why. */
export function rotorNote(real) {
  const list = real?.rotors?.list ?? []; const mains = list.filter((r) => r.kind === 'main');
  if (!mains.length) return 'Its rotors are drawn still.';
  const many = mains.length > 1; const rpm = mains[0].rpm;
  if (real.rotors.look === 'stop') return `Its rotors are still here because your device asks for less motion; ${many ? 'each of its real main rotors' : 'the real main rotor'} turns about ${rpm} times a minute.`;
  return real.rotors.look === 'flight'
    ? `Its rotors are at flight speed, drawn as the blur the eye sees: ${many ? 'each of the real main rotors' : 'the real main rotor'} turns about ${rpm} times a minute.`
    : `Its rotors turn slowly here so that the blades can be followed; ${many ? 'each of the real main rotors' : 'the real main rotor'} turns about ${rpm} times a minute in flight.`;
}

export function mountPlaneView(host, a) {
  if (!host) return null;
  host.innerHTML = `<div class="pv">
    <div class="pv-modes" role="radiogroup" aria-label="Aircraft view">
      <button role="radio" data-pv="close" aria-checked="true">Close up</button>
      <button role="radio" data-pv="flight" aria-checked="false" hidden>In flight</button>
      <button role="radio" data-pv="ground" aria-checked="false">From the ground</button>
      <button role="radio" data-pv="bino" aria-checked="false">Binoculars 10×</button>
      <button role="radio" data-pv="street" aria-checked="false">Street level</button>
    </div>
    <p class="repr" role="note">No photograph or 3D scan of this exact aircraft exists, so this is a representation: a model of its type (or, where there is none, of a close relative or a similar aircraft, as the note below says) at its real size, placed where its live position says. Its real photo, when one exists, is at the top of this card.</p>
    <canvas class="pv-canvas" aria-label="3D view of the aircraft"></canvas>
    <p class="pv-note muted"></p></div>`;
  const canvas = host.querySelector('canvas'); const note = host.querySelector('.pv-note');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false }); } catch { host.querySelector('.pv').innerHTML = '<p class="muted">The 3D aircraft view needs WebGL.</p>'; return null; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 2, 0.1, 30000); cam.up.set(0, 0, 1);
  // v2.47 lit by the whole sky (an environment map with the Sun in it) through a filmic curve, not two flat lamps
  filmic(renderer, 1.05); scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a4136, 0.7));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.6); sun.position.set(0.4, -0.6, 1); scene.add(sun);
  // v2.48 a real shadow from the Sun on the apron in the close-up (a shadow map sized to the plane), over the soft contact shadow
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; scene.add(sun.target);
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const setSky = (day) => { scene.environment = skyEnvironment(renderer, sun.position, day); };
  const fly = flightScene(scene); // v2.59 the plane in the air, for airborne planes (planeflight.js)
  setSky(1);
  let mode = 'close'; let raf = 0; let lastDraw = null; let t0 = performance.now(); let cls = null; let shapeKey = null; let dims = null; let tm = null;
  const mat = paint('metal', { color: 0xe9eef3, flat: true });
  const matType = paint('metal', { vertexColors: true }); matType.metalness = 0.3; // the exact type, with its airline's tail
  const plane = new THREE.Mesh(new THREE.BufferGeometry(), mat); plane.castShadow = true; scene.add(plane);
  const gearMat = paint('metal', { vertexColors: true }); gearMat.metalness = 0.2; gearMat.roughness = 0.5;
  let decal = null;
  // v2.50 the real 3D model of the type (planemodels.js), when there is one: loaded in the background; the drawn model
  // shows until it arrives, and stays if it cannot load
  let real = null; let realKey = null; let realErr = null;
  const gear = new THREE.Mesh(new THREE.BufferGeometry(), gearMat); gear.visible = false; gear.castShadow = true; plane.add(gear); // v2.47 wheels down on the ground matType.fog = false;
  // a 1.8 m person, and the ground, for "Close up"
  const person = new THREE.Group();
  { const m = new THREE.MeshLambertMaterial({ color: 0xffb36b });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.1, 10), m); body.rotation.x = Math.PI / 2; body.position.z = 0.95; person.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), m); head.position.z = 1.66; person.add(head);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.45, 8), m); legs.rotation.x = Math.PI / 2; legs.position.z = 0.22; person.add(legs); }
  scene.add(person);
  const shadow = contactShadow(1, 1, 0.03); scene.add(shadow); // v2.47 the plane's soft shadow on the apron
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), paint("matte", { color: 0xd8dade })); scene.add(ground);
  { const t = apron().clone(); t.needsUpdate = true; t.repeat.set(40, 40); ground.material.map = t; ground.material.roughness = 0.92; ground.receiveShadow = true; } // v2.48 concrete apron slabs, not a grey sheet
  const taxi = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 400), new THREE.MeshStandardMaterial({ color: 0xe8b52a, roughness: 0.8 })); taxi.position.z = 0.015; taxi.receiveShadow = true; ground.add(taxi); // the yellow taxi line under the nose wheel
  const grid = new THREE.GridHelper(200, 20, 0x5d6e5a, 0x4c5b4a); grid.rotation.x = Math.PI / 2; scene.add(grid);
  // the Moon at its true size, and a contrail for planes high enough to leave one
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xf3f1e6 })); scene.add(moon);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })); scene.add(trail);
  // street level: the landscape (loaded on first use), and a ring that keeps the far-off plane findable
  const landMat = landscapeMaterial(); const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd37a, depthTest: false, transparent: true, fog: false }));
  ring.renderOrder = 10; ring.visible = false; scene.add(ring);
  mat.fog = false; moon.material.fog = false; trail.material.fog = false;
  let land = null; let landBusy = null; let landErr = '';
  { const warm = new THREE.Mesh(new THREE.BufferGeometry(), landMat); scene.add(warm); renderer.compileAsync?.(scene, cam).catch(() => {}).finally(() => warm.removeFromParent()); } // compile the landscape shader now, not on first use

  function dayOf() { const e = solarElevation(a.lat, a.lng, new Date()); return e > 8 ? 1 : e > 0 ? 0.7 : e > -6 ? 0.3 : 0.06; }
  function skyColor() {
    const e = solarElevation(a.lat, a.lng, new Date());
    return e > 8 ? 0x7fb2e6 : e > 0 ? 0xc9a184 : e > -6 ? 0x41507a : 0x0b1530;
  }
  function setup() {
    const c = classOf(a);
    // the exact type when the registry knows it (Boeing 777-300ER, in the airline's tail colour), else the class model
    const info = a.type ? typeInfo(a.type) : null; const al = decodeCall(a.call)?.code ?? null;
    const key = info ? `${a.type}|${al}` : c;
    if (key !== shapeKey) {
      shapeKey = key; cls = c; tm = info ? typeModel(a.type, info, al) : CLASS_TYPE[c] ? typeModel(CLASS_TYPE[c], { length: CLASSES[c].L, span: CLASSES[c].S }, al) : null; // v2.47 the detailed model for the class example too
      plane.geometry = tm ? tm.geometry : planeGeometry(c, '3d'); plane.material = tm && !tm.generic ? matType : mat;
      dims = tm ? { ...CLASSES[c], L: tm.L, S: tm.S } : CLASSES[c];
      plane.scale.setScalar(dims.L / 2); plane.geometry.computeBoundingBox();
      gear.geometry = tm?.gear ?? new THREE.BufferGeometry();
      if (decal) { decal.removeFromParent(); decal.userData.dispose(); decal = null; }
      if (real) { real.group.removeFromParent(); real = null; } realErr = null;
      // v2.64 a helicopter that sends no type is shown as the commonest one, the Airbus H125 (and the note says so)
      const rType = a.type ?? (c === 'heli' ? 'AS50' : null);
      const rm = rType ? realModel(rType) : null; realKey = rm ? key : null;
      if (rm) loadRealModel(rType, { length: info?.length ?? info?.overall ?? null, cls: c }).then((r) => { if (realKey !== key || !renderer) return; real = r; dims = { ...dims, L: r.L, S: r.S }; scene.add(r.group); setup(); if (!raf && moving() && !reduceMotion) raf = requestAnimationFrame(loop); }) /* v2.71 frame the model as loaded (a type with no length on record) */
        .catch((e) => { realErr = String(e?.message ?? e); });
      decal = tm && !tm.generic ? nameDecal(tm, decodeCall(a.call)?.airline) : null; if (decal) plane.add(decal); // v2.48 the airline's name on the side
    }
    const C = dims; const bb0 = plane.geometry.boundingBox;
    const onGround = !!(a.ground || (a.altFt ?? 0) < 150);
    const flyBtn = host.querySelector('[data-pv="flight"]'); if (flyBtn) flyBtn.hidden = onGround; if (onGround && mode === 'flight') mode = 'close'; // landed: back to the apron
    gear.visible = !!tm?.gear && (mode === 'close' || onGround);
    // v2.50 obj is what is drawn: the real model (in metres, k = 1) or the drawn one (model units, k = half its length)
    const obj = real ? real.group : plane; const k = real ? 1 : C.L / 2; plane.visible = !real;
    if (real) { const down = mode === 'close' || onGround; real.gear.visible = down; if (real.ownGear) real.ownGear.visible = down; real.level?.(!down && mode === 'flight'); } // v2.74 the model's own retractable gear goes up, and a tail-dragger flies level
    // v2.74 a helicopter's rotors: turning slowly on the apron, a blur in the air; still when the device asks for less motion
    if (real?.rotors) real.rotors.set(reduceMotion ? 'stop' : mode === 'close' || onGround ? 'idle' : 'flight');
    // with the wheels down, the lowest point is the bottom of the tyres
    const bb = real ? { min: { x: real.box.min.x, y: real.box.min.y, z: real.gear.visible ? real.wheelZ : real.box.min.z }, max: real.box.max }
      : gear.visible ? { min: { x: bb0.min.x, y: bb0.min.y, z: Math.min(bb0.min.z, tm.gear.boundingBox.min.z) }, max: bb0.max } : bb0;
    host.querySelectorAll('[data-pv]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.pv === mode)));
    const close = mode === 'close';
    sun.castShadow = false; sun.position.set(0.4, -0.6, 1); sun.target.position.set(0, 0, 0);
    person.visible = close; ground.visible = close; grid.visible = false; shadow.visible = close; moon.visible = !close; trail.visible = false; ring.visible = false;
    if (land) land.group.visible = mode === 'street';
    scene.fog = null;
    fly.hide(plane); if (real) fly.hide(real.group);
    if (mode === 'flight') { inFlight(C, k, obj, info, al); cam.updateProjectionMatrix(); draw(performance.now()); return; }
    const g = groundView(a);
    if (mode === 'street') { street(C, k, bb, obj); cam.updateProjectionMatrix(); draw(performance.now()); return; }
    if (close) {
      scene.background = new THREE.Color(0x9cc4e8); setSky(1);
      obj.position.set(0, 0, -bb.min.z * k + (gear.visible || real ? 0 : 0.3)); obj.rotation.set(0, 0, 0);
      { const half = Math.max(C.L, C.S) * 0.62; const cam0 = sun.shadow.camera; cam0.left = cam0.bottom = -half; cam0.right = cam0.top = half; cam0.near = 1; cam0.far = half * 6; cam0.updateProjectionMatrix();
        sun.target.position.set(0, 0, 0); sun.position.set(0.4, -0.6, 1).normalize().multiplyScalar(half * 3); sun.castShadow = true; }
      shadow.scale.set((bb.max.x - bb.min.x) * k * 0.9, (bb.max.y - bb.min.y) * k * 0.95, 1); shadow.position.set((bb.max.x + bb.min.x) / 2 * k, (bb.max.y + bb.min.y) / 2 * k, 0.03);
      person.position.set(C.S * 0.25 + 3, C.L * 0.2, 0);
      ground.position.z = 0; grid.position.z = 0.01;
      cam.fov = 40; cam.near = 0.1; cam.far = 3000;
      note.textContent = tm && info ? typeNote(info, tm, al, real) : real && c === 'heli' ? `Helicopter${a._clsHow === 'type' ? '' : ' (best guess from ' + (a._clsHow === 'category' ? 'its broadcast size category' : 'its speed and height') + ')'} · it does not say which type, so this is the commonest one, an Airbus H125 (AS350), in detail: ${Math.round(real.L * 10) / 10} m long with the rotors turning. ${rotorNote(real)} The orange figure is a 1.8 m person.` : `${C.label}${a._clsHow === 'type' ? '' : ' (best guess from ' + (a._clsHow === 'category' ? 'its broadcast size category' : 'its speed and height') + ')'} · drawn as a typical ${C.eg}: ${C.L} m long, ${C.S} m ${c === 'heli' ? 'rotor' : 'wingspan'}. The orange figure is a 1.8 m person.`;
    } else {
      scene.background = new THREE.Color(skyColor()); setSky(dayOf());
      // observer at the origin; the plane due north at the chosen elevation, flying its real heading
      const d = g.slant; const el = g.el * D2R;
      obj.position.set(0, d * Math.cos(el), g.onGround ? 0 : d * Math.sin(el));
      if (g.onGround) obj.position.z = -bb.min.z * k - 1.7;
      obj.rotation.set(0, 0, -(a.trk ?? 0) * D2R);
      const dist = 2000; const off = 1.3 * D2R; const md = new THREE.Vector3(Math.sin(off) * Math.cos(el + 0.5 * off), Math.cos(off) * Math.cos(el + 0.5 * off), Math.sin(el + 0.5 * off));
      moon.position.copy(md.multiplyScalar(dist)); moon.scale.setScalar(dist * Math.tan((MOON_DEG / 2) * D2R)); moon.lookAt(0, 0, 0);
      moon.visible = !g.onGround;
      if (!g.onGround && a.altFt > 26000) { // a contrail stretching back along the track
        const len = 3000; const h = (a.trk ?? 0) * D2R; trail.visible = true;
        trail.scale.set(C.S * 0.12, len, C.S * 0.06); trail.rotation.set(0, 0, -h);
        trail.position.set(obj.position.x - Math.sin(h) * (len / 2 + C.L / 2), obj.position.y - Math.cos(h) * (len / 2 + C.L / 2), obj.position.z);
      }
      cam.position.set(0, 0, 0); cam.fov = mode === 'bino' ? 2 : 20; cam.near = 0.5; cam.far = 30000;
      cam.lookAt(obj.position);
      const moonTxt = g.deg >= MOON_DEG ? `${(g.deg / MOON_DEG).toFixed(1)} times as wide as the Moon` : `about 1/${Math.max(1, Math.round(MOON_DEG / g.deg))} of the Moon’s width`;
      note.textContent = g.onGround
        ? `Standing 150 m away, the ${C.label.toLowerCase()} spans ${fmtDeg(g.deg)} of your view.`
        : `${Math.round(a.altFt).toLocaleString()} ft up, seen ${g.el}° above the horizon (${(g.slant / 1000).toFixed(1)} km away), it spans ${fmtDeg(g.deg)}: ${moonTxt}, or a ${g.armMm < 1 ? 'grain of sand' : `${g.armMm.toFixed(1)} mm object`} held at arm’s length. Straight overhead it would span ${fmtDeg(g.overhead)}.${mode === 'bino' ? ' Binoculars magnify ten times (this frame is 2° tall).' : ' This frame shows a 20° patch of sky, about two fists at arm’s length.'} The white disc is the Moon at its true size.`;
    }
    cam.updateProjectionMatrix();
    draw(performance.now());
  }
  // v2.59 In flight: the plane in the air at its real attitude, its lights working, cloud far below
  function inFlight(C, k, obj, info, al) {
    const e = solarElevation(a.lat, a.lng, new Date()); const altFrac = Math.min(1, (a.altFt ?? 0) / 40000);
    const sky = new THREE.Color(skyColor()).lerp(new THREE.Color(e > 0 ? 0x2f68c0 : 0x050a1c), altFrac * 0.55); // the sky darkens with height
    scene.background = sky; setSky(dayOf()); scene.fog = new THREE.Fog(sky.getHex(), 4000, 45000);
    person.visible = false; ground.visible = false; shadow.visible = false; moon.visible = false; trail.visible = false;
    const heli = cls === 'heli';
    const tilt = heli && TILTROTOR.test(a.type ?? '');
    const st = fly.show(tilt ? { ...a, kt: 0 } : a, obj, k, { engines: info?.engineCount ?? (CLASSES[cls]?.eng ?? 2), S: C.S, L: C.L, heli, skip: heli ? (o) => /^rotor-/.test(o.name) : null });
    cam.fov = 40; cam.near = 0.5; cam.far = 80000;
    const p = st.pose; const ft = Math.round(a.altFt ?? 0).toLocaleString();
    const how = p.climbing ? `climbing ${Math.round(p.fpm).toLocaleString()} ft a minute, nose up ${p.pitch.toFixed(1)}°` : p.descending ? `descending ${Math.round(-p.fpm).toLocaleString()} ft a minute, nose at ${p.pitch.toFixed(1)}°` : `level, nose up ${p.pitch.toFixed(1)}° as airliners cruise`;
    if (heli) {
      const move = tilt ? `flying at ${Math.round(a.kt ?? 0)} knots (drawn level with its rotors up; at this speed the real one may have them tilted forwards)` : p.hover ? 'hovering, level' : `flying forwards at ${Math.round(a.kt ?? 0)} knots, nose down ${Math.abs(p.pitch).toFixed(1)}° as helicopters do to pull themselves along`;
      const rest = real && tm && info ? typeNote(info, tm, al, real) : real ? `Shown as the commonest helicopter, an Airbus H125 (AS350), because this one does not say which type it is. ${rotorNote(real)}` : 'Drawn as a typical helicopter, with its rotors still.';
      note.textContent = `In flight at ${ft} ft, ${p.climbing ? `climbing ${Math.round(p.fpm).toLocaleString()} ft a minute, ` : p.descending ? `descending ${Math.round(-p.fpm).toLocaleString()} ft a minute, ` : ''}${move}. Its lights flash as the real ones do: red on the left side, green on the right, white at the tail and a red beacon. ${st.ground ? 'The surface below is plain ground at the height its altitude gives, not the real landscape (Street level shows that).' : 'The cloud deck below is drawn at a typical height, not today’s clouds (those are on the globe).'} ${rest}`;
      return;
    }
    note.textContent = `In flight at ${ft} ft, ${how}, ${real?.fixedGear ? 'its fixed wheels down as on the real one' : 'wheels up'}${real?.sit ? ' (drawn level: on the ground it sits on its tail wheel)' : ''}. Its lights flash as the real ones do: red on the left wingtip, green on the right, white at the tail, white strobes and a red beacon.${st.trails ? ` At this height each engine leaves a contrail (${st.trails}).` : ''} The cloud deck below is drawn at a typical height, not today’s clouds (those are on the globe).${tm && info ? ` ${typeNote(info, tm, al, real)}` : ''}`;
  }
  // Street level: you stand where the plane is 30° above the horizon to the north (150 m away if it is on the ground).
  function street(C, k, bb, plane) {
    moon.visible = false; scene.background = new THREE.Color(skyColor()); setSky(dayOf());
    if (!land) {
      note.textContent = landErr || 'Loading the terrain and buildings around you…';
      if (!landBusy && !landErr) {
        const onGround = a.ground || (a.altFt ?? 0) < 150; const dh = onGround ? 150 : Math.max(200, ((a.altFt ?? 0) / 3.281) / Math.tan(30 * D2R));
        const [lat, lng] = toLatLng(a.lat, a.lng, 0, -dh);
        landBusy = buildLandscape(lat, lng, { radiusM: 2500, buildingsM: 800, material: landMat })
          .then((l) => { land = { ...l, lat, lng, dh, onGround }; scene.add(l.group); })
          .catch((e) => { landErr = `The landscape did not load (${e.message}).`; })
          .finally(() => { landBusy = null; if (mode === 'street' && renderer) setup(); });
      }
      return;
    }
    land.group.visible = true;
    const sky = scene.background.getHex(); scene.fog = new THREE.Fog(sky, 1200, 2600);
    const eye = 1.7; const altM = (a.altFt ?? 0) / 3.281;
    const above = land.onGround ? 0 : Math.max(30, altM - land.ground - eye); // height above your eyes, from the real ground here
    if (land.onGround) plane.position.set(0, land.dh, land.elevAt(0, land.dh) - bb.min.z * k);
    else plane.position.set(0, land.dh, eye + above);
    plane.rotation.set(0, 0, -(a.trk ?? 0) * D2R);
    const d = plane.position.length(); const el = Math.atan2(plane.position.z - eye, land.dh) / D2R;
    cam.position.set(0, 0, eye); cam.fov = 55; cam.near = 0.5; cam.far = 80000;
    const pitch = land.onGround ? 4 : Math.max(5, el - 14);
    cam.lookAt(0, 100, eye + 100 * Math.tan(pitch * D2R));
    ring.visible = !land.onGround; ring.position.copy(plane.position); ring.scale.setScalar(Math.max(C.L, d * Math.tan(1.1 * D2R))); ring.lookAt(cam.position);
    const b = land.buildings;
    const what = b?.count ? `${b.count.toLocaleString()} buildings from OpenStreetMap (${b.mapped + b.floors ? `${Math.round(((b.mapped + b.floors) / b.count) * 100)}% with mapped heights or floors` : 'typical heights'})` : 'no mapped buildings nearby';
    note.textContent = `${land.onGround ? `On the ground 150 m from the ${C.label.toLowerCase()}` : `${Math.round(above).toLocaleString()} m above the ground here, ${el.toFixed(0)}° up and ${(d / 1000).toFixed(1)} km away (the gold ring marks it)`}. Ground ${Math.round(land.ground)} m above sea level · terrain from Terrain Tiles · ${what}.${land.notes.length ? ` ${land.notes.join(' ')}` : ''}`;
  }
  function size() {
    const w = canvas.clientWidth || 300; const h = Math.round(w * 0.6);
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  }
  function draw(now) {
    if (!renderer) return;
    if (!host.isConnected || !canvas.isConnected) { dispose(); return; }
    size();
    if (mode === 'flight') fly.tick(now);
    if (real?.rotors && !reduceMotion) real.rotors.tick((now - (lastDraw ?? now)) / 1000); // v2.74
    lastDraw = now;
    if (mode === 'close' || mode === 'flight') {
      const C = dims ?? CLASSES[cls]; const r = Math.max(C.L, C.S) * (tm ? 0.95 : 1.15) * (mode === 'flight' ? 1.1 : 1); const ang = reduceMotion ? 0.8 : 0.8 + ((now - t0) / 1000) * 0.25;
      cam.position.set(Math.cos(ang) * r, Math.sin(ang) * r, r * 0.42); cam.lookAt(0, 0, (real ? real.group : plane).position.z * 0.7);
    }
    renderer.render(scene, cam);
  }
  // v2.74 a helicopter's rotors keep the picture moving in every view (From the ground, Binoculars, Street level too)
  const moving = () => mode === 'close' || mode === 'flight' || !!real?.rotors?.list.length;
  function loop(now) { raf = 0; if (document.hidden) { raf = requestAnimationFrame(loop); return; } draw(now); if (moving() && !reduceMotion && renderer) raf = requestAnimationFrame(loop); }
  function dispose() { cancelAnimationFrame(raf); raf = 0; fly.dispose(); if (land) { disposeLandscape(land.group); land = null; } if (renderer) { renderer.dispose(); renderer.forceContextLoss?.(); renderer = null; } }
  host.querySelector('.pv-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pv]'); if (!b) return;
    mode = b.dataset.pv; setup(); if (!raf && moving()) raf = requestAnimationFrame(loop);
  });
  setup(); raf = requestAnimationFrame(loop);
  return {
    /** Call when the class or the numbers change (new type from the registry, a new position). */
    update() { if (renderer) setup(); },
    dispose,
    /** v2.47 for tests: how it is lit and what is drawn. */
    stats: () => ({ mode, flight: fly.state() ? { pitch: fly.state().pose.pitch, deckZ: fly.state().deckZ, trails: fly.state().trails, lights: Object.fromEntries(Object.entries(fly.state().lights).filter(([kk]) => kk !== 'box').map(([kk, v]) => [kk, v ? [v.x, v.y, v.z] : null])), strobeOn: fly.strobeOn(), tickAt: fly.tickAt() } : null, filmic: renderer?.toneMapping === THREE.ACESFilmicToneMapping, env: !!scene.environment, gear: gear.visible, shadow: shadow.visible, verts: plane.geometry.attributes.position?.count ?? 0, name: !!decal?.parent && plane.visible, aerofoil: !!tm && !tm.generic, rotors: real?.rotors ? { look: real.rotors.look, list: real.rotors.list.map((r) => ({ name: r.name, kind: r.kind, rpm: r.rpm, radius: r.radius, angle: r.angle, q: r.node.quaternion.toArray(), disc: r.disc.visible ? r.disc.material.opacity : 0, blade: r.mats[0]?.opacity ?? 1 })) } : null, real: real ? { file: real.file, as: real.as, L: real.L, S: real.S, H: real.H, ownGear: real.ownGear ? real.ownGear.visible : null, fixedGear: !!real.fixedGear, pitch: real.group.children[0].rotation.x * 180 / Math.PI, meshes: (() => { let n = 0; real.group.traverse((o) => { if (o.isMesh) n++; }); return n; })(), textured: (() => { let t = false; real.group.traverse((o) => { if (o.material?.map) t = true; }); return t; })() } : null, realWanted: !!realKey, realErr, sunShadow: sun.castShadow && renderer?.shadowMap.enabled }),
  };
}
