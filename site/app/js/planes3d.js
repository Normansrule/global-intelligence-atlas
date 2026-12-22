// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: aircraft shapes by type.
// Each plane is sorted into one of eight classes (wide-body, narrow-body, regional jet, turboprop, business
// jet, light aircraft, helicopter, fast jet) from its ICAO type code, its broadcast emitter category or, when
// neither is known, its speed and height. Every class has two procedural models built from the same
// measurements: a flat top-view silhouette for the zoomed-out map (a few dozen triangles) and a low-poly 3D
// model for close views and the "from the ground" viewer (about 300 triangles). typeModel() at the bottom rebuilds
// the 3D parts for one exact type (Boeing 777-300ER) for the flight view. Both are built in model
// units: the nose is at +Y = 1, the tail at −1, the right wing towards +X and up is +Z.
import { THREE } from '../vendor/vendor.min.mjs';

// Real sizes (metres) of a typical member of each class, used for true-scale drawing and the ground view.
export const CLASSES = {
  heavy: { label: 'Wide-body airliner', eg: 'Boeing 777-300ER', L: 73.9, S: 64.8, H: 18.5, scale: 1.3 },
  narrow: { label: 'Narrow-body airliner', eg: 'Airbus A320', L: 37.6, S: 35.8, H: 11.8, scale: 1 },
  regional: { label: 'Regional jet', eg: 'Embraer E175', L: 31.7, S: 26.0, H: 9.9, scale: 0.88 },
  turboprop: { label: 'Turboprop', eg: 'ATR 72', L: 27.2, S: 27.1, H: 7.7, scale: 0.88 },
  bizjet: { label: 'Business jet', eg: 'Bombardier Challenger 350', L: 20.9, S: 21.0, H: 6.1, scale: 0.78 },
  light: { label: 'Light aircraft', eg: 'Cessna 172', L: 8.3, S: 11.0, H: 2.7, scale: 0.66 },
  heli: { label: 'Helicopter', eg: 'Airbus H135', L: 12.2, S: 10.2, H: 3.5, scale: 0.7 },
  fighter: { label: 'Fast jet', eg: 'F-16 Fighting Falcon', L: 15.1, S: 9.96, H: 4.9, scale: 0.8 },
};
export const CLASS_IDS = Object.keys(CLASSES);
/** v2.47 the ICAO type of each class's example, so a plane whose exact type is unknown still gets the detailed model. */
export const CLASS_TYPE = { heavy: 'B77W', narrow: 'A320', regional: 'E175', turboprop: 'AT76', bizjet: 'CL35', light: 'C172' };

// ICAO aircraft type designators (Doc 8643), matched by pattern.
const TYPE_RULES = [
  ['heli', /^(R22|R44|R66|EC\d\d|H1[0-9]\d|H160|H175|H215|H225|AS\d\d|AS3B|AS5N|S76|S92|S61|S64|A109|A119|A139|A169|A189|B06T?|B105|B212|B230|B407|B412|B427|B429|B430|B505|BK17|MI\d+|KA\d\d|UH1Y?|H60|H47|H53|H64|EH10|AW\d+|NH90|TIGR|LYNX|EN28|EN48|MD\d00|H500|HUCO|PUMA|ALO3|EXPL|GAZL|S300|CABR|ALO2|LAMA|S58[TP]|WESX|V22|OH1|H46|H53S|B222|B214|S65C|A149|HUEY|UH1N|UH60|S70)$/], // v2.74 more helicopters (the V-22 tiltrotor is drawn with them)
  ['fighter', /^(F1[4568]|F22|F35|FA18|F18[EFS]?|EUFI|TOR|RFAL|MIR2|M2000|JAS39|SU(?!95)\d\d|MG\d\d|MIG\d+|J10|J20|JF17|T38|T45|HAWK|M346|L39|A10|AV8B|HARR|F5|F4|AJET|ALPH|L159|T50|FA50|T7|A4|SB37|SB39)$/],
  ['heavy', /^(B74\w|B76\w|B77\w|B78\w|B79\w|A30[0-9B]\w?|A310|A33\w|A34\w|A35\w|A38\w|MD11|DC10|L101|IL96|IL76|A124|A225|AN22|C5M?|C17|A400|KC10|K35R|C135|E3TF|E3CF|B52|KC46|B2|BLCF|A3ST|A337|B1|TU95)$/],
  ['regional', /^(CRJ\w|E135|E145|E45X|E170|E175|E75[LS]|E190|E195|E290|E295|F70|F100|RJ70|RJ85|RJ1H|B46[123]|SU95|AJ27|A148|A158)$/],
  ['narrow', /^(A31[89]|A32\w|A2\dN|BCS[13]|B71\w|B72\w|B73\w|B75\w|B3[789]M|MD8\w|MD9\w|DC9\w|C919|T204|T154|Y42|B190B|B70[13]|B720|S210|T134)$/],
  ['turboprop', /^(AT4\w|AT7\w|ATR\w|DH8\w|DHC[2-7]|SF34|SB20|JS3\d|JS41|D328|B190|BE20|BE30|BE9[LT]|B350|PC12|C208|C30J|C130|L410|AN2[46]|AN30|AN32|MA60|Y12|F50|F27|SH36|SW4|E120|P180|TBM\d|KODI|PC6T?|C212|CN35|C295|P3|E110|PC21|PC9|T6|TEX2|DHC6|AT8T|M28|AN12|CL2T|CL2P|C160|E2|C2|YS11|SC7|BN2T|CAT)$/],
  ['bizjet', /^(C25\w|C5\d\w|C56X|C68A|C700|C750|GLF\d|GL5T|GL7T|GLEX|G280|GA\dC|CL30|CL35|CL60|FA\d\w|F2TH|F900|FA7X|FA8X|LJ\d\d|PC24|E50P|E55P|E545|E550|HDJT|H25B|BE40|PRM1|SF50|EA50|C510|ASTR|G150|GALX|WW24)$/],
  ['light', /^(C1\d\d|C2[01]\d|C3\d\d|C4\d\d|P28\w|PA\d\d\w?|P32\w|P46T|SR2\d|DA[24]\d|DA62|BE3[3-6]|BE55|BE58|BE76|M20\w|C82\w|AA5|GLAS|TB\d\d|RV\d+|A210|DR40|C77R|C72R|BL8|CH7\w|PIVI|ULAC|ECHO|G115|GLID|DG\d+|AS\d\dK?|ASK\d+|LS\d|DUOD|S12|J3|CUB|BALL|AMPH|SIRA|EV97|TECN|P92|C42|WT9|ZLIN|Z42|Z43|SUBA|SAVG|PNR\w|NG5|CP10|PTS[12]|ST75|DHC1|Z50|Y18T|AEST|AN2|P06T)$/],
];
// OpenSky / ADS-B emitter categories (see tools/fetch-live.mjs)
const CAT = { 2: 'light', 4: 'narrow', 5: 'narrow', 6: 'heavy', 7: 'fighter', 8: 'heli', 9: 'light', 10: 'light', 12: 'light', 14: 'light' };

/** { cls, how } where how is 'type', 'category' or 'estimate'. */
export function classify(a) {
  const t = String(a.type ?? '').toUpperCase();
  if (t) for (const [cls, re] of TYPE_RULES) if (re.test(t)) return { cls, how: 'type' };
  // ICAO aircraft class from the type table (H = helicopter, L1P = single piston, L2T = twin turboprop, L4J = four jets)
  const k = String(a.icaoClass ?? '');
  if (k) { if (k[0] === 'H' || k[0] === 'G') return { cls: 'heli', how: 'type' }; if (/^L\dP/.test(k)) return { cls: 'light', how: 'type' }; if (/^L\dT/.test(k)) return { cls: 'turboprop', how: 'type' }; if (/^L4J/.test(k)) return { cls: 'heavy', how: 'type' }; }
  const c = typeof a.cat === 'string' ? ({ A1: 2, A2: 3, A3: 4, A4: 5, A5: 6, A6: 7, A7: 8, B1: 9, B2: 10, B4: 12, B6: 14 })[a.cat] : a.cat;
  if (c === 3) return { cls: (a.kt ?? 0) > 300 || a.altFt > 28000 ? 'bizjet' : 'turboprop', how: 'category' };
  if (CAT[c]) return { cls: CAT[c], how: 'category' };
  // No type and no category: a guess from how it flies.
  const kt = a.kt ?? 0; const ft = a.altFt ?? 0;
  if (a.ground) return { cls: 'narrow', how: 'estimate' };
  if (ft < 3500 && kt > 0 && kt < 120) return { cls: 'light', how: 'estimate' };
  if (ft < 12000 && kt < 190) return { cls: 'light', how: 'estimate' };
  if (ft < 26000 && kt < 310) return { cls: 'turboprop', how: 'estimate' };
  if (ft > 41500) return { cls: 'bizjet', how: 'estimate' };
  return { cls: 'narrow', how: 'estimate' };
}
export function classOf(a) {
  if (a._cls === undefined || a._clsT !== a.type || a._clsC !== a.cat) { const r = classify(a); a._cls = r.cls; a._clsHow = r.how; a._clsT = a.type; a._clsC = a.cat; }
  return a._cls;
}

// ---------------------------------------------------------------- measurements, in model units
// r fuselage radius; wing/stab: y of root mid-chord, root chord cr, tip chord ct, half-span s, sweep°, z;
// fin: root chord cr, tip chord ct, height h, sweep°; eng: nacelles [x, y, z, radius, length, prop radius]
const T = 0.022; // wing thickness
const SPEC = {
  heavy: { r: 0.084, nose: 0.2, wing: { y: 0.04, cr: 0.44, ct: 0.1, s: 0.877, sw: 32, z: -0.035 }, stab: { y: -0.86, cr: 0.21, ct: 0.07, s: 0.29, sw: 35 }, fin: { y: -0.83, cr: 0.25, ct: 0.09, h: 0.22, sw: 40 }, eng: [[0.3, 0.2, -0.1, 0.052, 0.2]] },
  narrow: { r: 0.105, nose: 0.2, wing: { y: 0.02, cr: 0.4, ct: 0.1, s: 0.95, sw: 25, z: -0.05 }, stab: { y: -0.84, cr: 0.21, ct: 0.08, s: 0.34, sw: 30 }, fin: { y: -0.81, cr: 0.28, ct: 0.1, h: 0.3, sw: 38 }, eng: [[0.34, 0.2, -0.12, 0.056, 0.2]] },
  regional: { r: 0.095, nose: 0.2, wing: { y: 0.0, cr: 0.38, ct: 0.09, s: 0.82, sw: 25, z: -0.045 }, stab: { y: -0.85, cr: 0.21, ct: 0.08, s: 0.33, sw: 30 }, fin: { y: -0.81, cr: 0.28, ct: 0.1, h: 0.32, sw: 40 }, eng: [[0.29, 0.17, -0.11, 0.05, 0.2]] },
  turboprop: { r: 0.1, nose: 0.16, wing: { y: 0.1, cr: 0.18, ct: 0.1, s: 0.99, sw: 3, z: 0.1 }, stab: { y: -0.92, cr: 0.15, ct: 0.08, s: 0.3, sw: 10, top: true }, fin: { y: -0.84, cr: 0.32, ct: 0.15, h: 0.33, sw: 35 }, eng: [[0.3, 0.24, 0.07, 0.042, 0.26, 0.145]] },
  bizjet: { r: 0.12, nose: 0.24, wing: { y: -0.04, cr: 0.4, ct: 0.12, s: 1.0, sw: 28, z: -0.07 }, stab: { y: -0.95, cr: 0.2, ct: 0.1, s: 0.33, sw: 30, top: true }, fin: { y: -0.86, cr: 0.3, ct: 0.18, h: 0.3, sw: 45 }, eng: [[0.19, -0.55, 0.05, 0.065, 0.28]] },
  light: { r: 0.13, nose: 0.12, taper: true, wing: { y: 0.3, cr: 0.36, ct: 0.3, s: 1.33, sw: 0, z: 0.13 }, stab: { y: -0.88, cr: 0.22, ct: 0.15, s: 0.42, sw: 5 }, fin: { y: -0.84, cr: 0.26, ct: 0.14, h: 0.32, sw: 30 }, prop: 0.23 },
  fighter: { r: 0.075, nose: 0.35, wing: { y: -0.18, cr: 0.62, ct: 0.1, s: 0.66, sw: 40, z: 0 }, stab: { y: -0.84, cr: 0.25, ct: 0.08, s: 0.37, sw: 40 }, fin: { y: -0.78, cr: 0.32, ct: 0.1, h: 0.33, sw: 45 } },
};

// fuselage radius at y (nose +1, tail −1)
function bodyProfile(sp) {
  const r = sp.r; const n = sp.nose;
  const tail = sp.taper ? [[0.02, -1], [r * 0.35, -0.9], [r * 0.6, -0.5], [r, 0.05]] : [[0.012, -1], [r * 0.3, -0.95], [r * 0.7, -0.8], [r, -0.55]];
  // v2.47 a blunt, rounded nose (a superellipse, as on airliners) rather than a cone
  const nose = sp.nose >= 0.3 ? [[r, 1 - n], [r * 0.85, 1 - n * 0.5], [r * 0.55, 1 - n * 0.2], [0.004, 1]]
    : [0, 0.25, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 1].map((t) => [Math.max(0.004, r * Math.pow(1 - Math.pow(t, 2.4), 1 / 2.4)), 1 - n + n * t]);
  return [...tail, ...nose];
}
function wingShape(w, mirror = true) {
  const tan = Math.tan((w.sw * Math.PI) / 180);
  const leR = w.y + w.cr / 2; const teR = w.y - w.cr / 2; const leT = leR - w.s * tan; const teT = leT - w.ct;
  const pts = mirror ? [[-w.s, leT], [0, leR], [w.s, leT], [w.s, teT], [0, teR], [-w.s, teT]] : [];
  return pts.map(([x, y]) => new THREE.Vector2(x, y));
}
function finShape(f, zb) {
  const tan = Math.tan((f.sw * Math.PI) / 180); const le = f.y + f.cr / 2;
  return [[le, zb], [le - f.h * tan, zb + f.h], [le - f.h * tan - f.ct, zb + f.h], [f.y - f.cr / 2, zb]].map(([u, v]) => new THREE.Vector2(u, v));
}
const extrude = (pts, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth, bevelEnabled: false, curveSegments: 1 });
// v2.48 a lifting surface with a real aerofoil section (NACA four-digit thickness, a little camber on wings), lofted
// through stations {p: leading edge [x, y, z], c: chord, t: thickness/chord}. The chord runs towards −Y; thick is the
// axis the section is thick along ([0,0,1] for wings and tailplanes, [1,0,0] for the fin). Closed at the last station.
function aerofoil(stations, thick = [0, 0, 1], camber = 0) {
  const M = 12; const xs = []; for (let i = 0; i <= M; i++) xs.push((1 - Math.cos((Math.PI * i) / M)) / 2); // packed at both edges
  const yt = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const yc = (x) => camber * (x < 0.4 ? (2 * 0.4 * x - x * x) / 0.16 : ((1 - 0.8) + 2 * 0.4 * x - x * x) / 0.36);
  const ring = []; for (let i = M; i >= 0; i--) ring.push([xs[i], 1]); for (let i = 1; i < M; i++) ring.push([xs[i], -1]); // TE→LE on top, LE→TE below
  const pos = []; const idx = []; const R = ring.length;
  for (const st of stations) for (const [x, side] of ring) {
    const h = (yc(x) + side * yt(x, st.t)) * st.c;
    pos.push(st.p[0] + thick[0] * h, st.p[1] - x * st.c, st.p[2] + thick[2] * h);
  }
  for (let k = 0; k + 1 < stations.length; k++) for (let i = 0; i < R; i++) { const a = k * R + i; const b = k * R + ((i + 1) % R); idx.push(a, b, a + R, b, b + R, a + R); }
  const tip = (stations.length - 1) * R; const c = pos.length / 3; const l = stations[stations.length - 1];
  pos.push(l.p[0], l.p[1] - l.c * 0.3, l.p[2]); for (let i = 0; i < R; i++) idx.push(tip + i, tip + ((i + 1) % R), c); // close the tip
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  geo.computeVertexNormals(); return geo;
}
/** A mirror image across x = 0 with the triangles turned so the outside stays outside. */
function mirrorX(geo) { const m = geo.clone(); m.scale(-1, 1, 1); const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } m.index.needsUpdate = true; m.computeVertexNormals(); return m; }

/** Concatenate geometries into one non-indexed position+normal geometry (with a colour per part when given). */
function merge(geos, colors) {
  const parts = geos.map((g) => { const ng = g.index ? g.toNonIndexed() : g; if (!ng.attributes.normal) ng.computeVertexNormals(); return ng; });
  const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3); const col = colors ? new Float32Array(n * 3) : null; let o = 0;
  parts.forEach((g, i) => {
    pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o);
    if (col && colors[i] == null && g.attributes.color) col.set(g.attributes.color.array, o); // v2.48 a part painted per vertex (the fuselage's belly)
    else if (col) { const c = new THREE.Color(colors[i]); for (let k = o; k < o + g.attributes.position.count * 3; k += 3) { col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; } }
    o += g.attributes.position.count * 3;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function build3D(cls) {
  const g = [];
  if (cls === 'heli') {
    const body = new THREE.SphereGeometry(1, 12, 8); body.scale(0.2, 0.42, 0.21); body.translate(0, 0.32, 0); g.push(body);
    const boom = new THREE.CylinderGeometry(0.03, 0.055, 0.95, 6); boom.translate(0, -0.42, 0.06); g.push(boom);
    const fin = extrude(finShape({ y: -0.88, cr: 0.2, ct: 0.12, h: 0.22, sw: 30 }, 0.05), 0.015); fin.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.0075, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); g.push(fin);
    const stab = extrude(wingShape({ y: -0.78, cr: 0.09, ct: 0.07, s: 0.16, sw: 0 }), 0.012); stab.translate(0, 0, 0.05); g.push(stab);
    for (const a of [0.25, 1.82]) { const b = new THREE.BoxGeometry(1.66, 0.055, 0.012); b.rotateZ(a); b.translate(0, 0.3, 0.27); g.push(b); }
    const hub = new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8); hub.rotateX(Math.PI / 2); hub.translate(0, 0.3, 0.22); g.push(hub);
    const tr = new THREE.CylinderGeometry(0.11, 0.11, 0.008, 12); tr.rotateZ(Math.PI / 2); tr.translate(0.03, -0.9, 0.12); g.push(tr);
    for (const x of [-0.17, 0.17]) { const s = new THREE.BoxGeometry(0.022, 0.72, 0.02); s.translate(x, 0.3, -0.23); g.push(s); }
    return merge(g);
  }
  const sp = SPEC[cls];
  g.push(new THREE.LatheGeometry(bodyProfile(sp).map(([r, y]) => new THREE.Vector2(r, y)), 8));
  const w = extrude(wingShape(sp.wing), T); w.translate(0, 0, sp.wing.z - T / 2); g.push(w);
  const finBase = sp.r * 0.55; const fin = extrude(finShape(sp.fin, finBase), 0.02);
  fin.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.01, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); g.push(fin);
  const stabZ = sp.stab.top ? finBase + sp.fin.h - 0.01 : sp.r * 0.3;
  const stabY = sp.stab.top ? sp.fin.y - sp.fin.h * Math.tan((sp.fin.sw * Math.PI) / 180) - 0.02 : sp.stab.y;
  const st = extrude(wingShape({ ...sp.stab, y: stabY }), 0.014); st.translate(0, 0, stabZ - 0.007); g.push(st);
  for (const [x, y, z, re, len, prop] of sp.eng ?? []) {
    for (const sx of [-1, 1]) {
      const e = new THREE.CylinderGeometry(re * 0.92, re, len, 8, 1, false); e.translate(sx * x, y, z); g.push(e);
      if (prop) { const p = new THREE.CylinderGeometry(prop, prop, 0.006, 14); p.translate(sx * x, y + len / 2 + 0.01, z); g.push(p); }
      if (cls !== 'bizjet' && !prop) { const py = extrude([[-0.01, 0], [0.01, 0], [0.01, len * 0.7], [-0.01, len * 0.7]].map(([a, b]) => new THREE.Vector2(a, b)), 0.05); py.translate(sx * x, y - len * 0.45, z + re * 0.6); g.push(py); }
    }
  }
  if (sp.prop) { const p = new THREE.CylinderGeometry(sp.prop, sp.prop, 0.008, 14); p.translate(0, 1.005, 0); g.push(p); }
  return merge(g);
}

function build2D(cls) {
  const shapes = [];
  if (cls === 'heli') {
    const ring = new THREE.Shape(); ring.absarc(0, 0.3, 0.84, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0.3, 0.72, 0, Math.PI * 2, true); ring.holes.push(hole); shapes.push(ring);
    const body = new THREE.Shape(); body.absellipse(0, 0.3, 0.2, 0.42, 0, Math.PI * 2, false); shapes.push(body);
    shapes.push(new THREE.Shape([[-0.045, 0], [0.045, 0], [0.03, -0.92], [-0.03, -0.92]].map(([x, y]) => new THREE.Vector2(x, y))));
    shapes.push(new THREE.Shape(wingShape({ y: -0.8, cr: 0.1, ct: 0.08, s: 0.2, sw: 0 })));
    for (const a of [0.25, 1.82]) { const c = Math.cos(a); const s = Math.sin(a); shapes.push(new THREE.Shape([[-0.84, -0.03], [0.84, -0.03], [0.84, 0.03], [-0.84, 0.03]].map(([x, y]) => new THREE.Vector2(x * c - y * s, 0.3 + x * s + y * c)))); }
  } else {
    const sp = SPEC[cls]; const prof = bodyProfile(sp);
    shapes.push(new THREE.Shape([...prof.map(([r, y]) => new THREE.Vector2(r, y)), ...prof.slice().reverse().map(([r, y]) => new THREE.Vector2(-r, y))]));
    shapes.push(new THREE.Shape(wingShape(sp.wing)));
    const stabY = sp.stab.top ? sp.fin.y - sp.fin.h * Math.tan((sp.fin.sw * Math.PI) / 180) - 0.02 : sp.stab.y;
    shapes.push(new THREE.Shape(wingShape({ ...sp.stab, y: stabY })));
    for (const [x, y, , re, len] of sp.eng ?? []) for (const sx of [-1, 1]) shapes.push(new THREE.Shape([[sx * x - re, y - len / 2], [sx * x + re, y - len / 2], [sx * x + re, y + len / 2], [sx * x - re, y + len / 2]].map(([a, b]) => new THREE.Vector2(a, b))));
  }
  return merge(shapes.map((s) => new THREE.ShapeGeometry(s, 6)));
}

const cache = new Map();
/** The model for a class: kind '2d' (map silhouette) or '3d'. Cached; do not dispose. */
export function planeGeometry(cls, kind = '3d') {
  const k = `${cls}:${kind}`;
  if (!cache.has(k)) cache.set(k, kind === '2d' ? build2D(cls) : build3D(cls));
  return cache.get(k);
}
/** Half the real length in globe units (R = 100 ↔ 6,371 km), for true-scale drawing up close. */
export const trueHalfLength = (cls) => (CLASSES[cls].L / 2) / 63710;

// ---------------------------------------------------------------- one model per aircraft type
// The class models above are a typical member of each class. For the flight view the same parts are rebuilt for the
// exact type: its real length and wingspan, how many engines it has and where (under the wings, on the tail, or two
// under the wings and one in the fin like the MD-11), high or low wing, T-tail, the 747's upper deck, the A380's
// double deck, winglets, and the airline's tail colour. Model units as above: nose at +Y = 1, so 1 unit = half the length.
const TAILS = { // fin colour, engine colour: the airline's livery, roughly
  BAW: ['#1b2a5c', '#c8ccd4'], VIR: ['#c8102e', '#c8102e'], DLH: ['#05164d', '#05164d'], AFR: ['#ffffff', '#c9ced6'], KLM: ['#00a1de', '#00a1de'],
  UAE: ['#d71a21', '#d8dbe0'], QTR: ['#5c0632', '#5c0632'], ETD: ['#bd8b13', '#c9ced6'], THY: ['#c8102e', '#c8102e'], SIA: ['#1d3c78', '#c9ced6'],
  CPA: ['#006564', '#c9ced6'], QFA: ['#e40000', '#c9ced6'], ANA: ['#13448f', '#c9ced6'], JAL: ['#ffffff', '#c9ced6'], UAL: ['#0b2c64', '#0b2c64'],
  DAL: ['#0b1f4a', '#0b1f4a'], AAL: ['#3c4b5c', '#9aa4b0'], SWA: ['#304cb2', '#c9ced6'], ACA: ['#1c1c1c', '#1c1c1c'], RYR: ['#073590', '#c9ced6'],
  EZY: ['#ff6600', '#ff6600'], WZZ: ['#c6007e', '#c6007e'], IBE: ['#d7192d', '#c9ced6'], AZA: ['#00843d', '#c9ced6'], SAS: ['#000a60', '#c9ced6'],
  FIN: ['#0b1560', '#c9ced6'], SWR: ['#e3001b', '#c9ced6'], AUA: ['#e3001b', '#c9ced6'], TAP: ['#e3001b', '#00843d'], EIN: ['#00826a', '#c9ced6'],
  KAL: ['#3b84c4', '#c9ced6'], CCA: ['#ffffff', '#c9ced6'], CES: ['#1a2e6c', '#c9ced6'], CSN: ['#1b4f9c', '#c9ced6'], AIC: ['#e31837', '#c9ced6'],
  IGO: ['#1a2d78', '#1a2d78'], SVA: ['#00553d', '#c9ced6'], ETH: ['#078930', '#c9ced6'], LAN: ['#1b0088', '#c9ced6'], AVA: ['#d71920', '#c9ced6'],
  JBU: ['#003876', '#003876'], ASA: ['#01426a', '#c9ced6'], NKS: ['#ffe600', '#ffe600'], FDX: ['#4d148c', '#c9ced6'], UPS: ['#351c15', '#c9ced6'],
  VLG: ['#ffcc00', '#ffcc00'], EWG: ['#a3195b', '#c9ced6'], NAX: ['#d81939', '#c9ced6'], LOT: ['#11397f', '#c9ced6'], GIA: ['#00a3b2', '#c9ced6'],
};
const AFT = /^(CRJ\w|E13\d|E14\d|E45X|MD8\w|MD9\w|DC9\w|B71\w|F70|F100|F28|GLF\d|GL\w\w|G[1-9]\d0|C25\w|C5\d\w|C56X|C650|C68A|C700|C750|CL\d\d|FA\d\w|F2TH|F900|LJ\d\d|E5[05]P|E545|E550|PRM1|H25\w|BE40|PC24|IL62|VC10|T154|B72\w|YK42|SU95|ASTR|G280)$/;
const TRI_FIN = /^(MD11|DC10|L101)$/; // two engines under the wings, the third in the fin
const HIGH = /^(AT4\w|AT7\w|DH8\w|DHC\d|C130|C30J|A400|C17|B46\w|RJ\w\w|A124|A225|AN\d+|IL76|F50|F27|D328|C212|CN35|C295|L410|C208|C172|C182|C152|DA42|DA40|PC6T|Y12|MA60|BN2P)$/;
const TTAIL = /^(AT4\w|AT7\w|DH8D|A400|C17|B46\w|RJ\w\w|IL76|F50|F27|D328|PC12)$/;

/** Everything the flight view needs to draw one type. info: flightdb model() (may be null), airline: ICAO code. */
export function typeModel(type, info, airline) {
  const t = String(type ?? '').toUpperCase(); const cls = classify({ type: t, ...(info?.engineKind === 'P' ? { icaoClass: 'L1P' } : {}) }).cls;
  const C = CLASSES[cls]; const L = info?.length ?? C.L; const S = info?.span ?? C.S;
  const key = `${t}|${cls}|${airline ?? ''}`;
  if (cache.has(key)) return cache.get(key);
  if (cls === 'heli' || cls === 'fighter') { const m = { geometry: planeGeometry(cls, '3d'), L, S, H: C.H, cls, generic: true }; cache.set(key, m); return m; }
  const sp = JSON.parse(JSON.stringify(SPEC[cls]));
  const n = info?.engineCount ?? (cls === 'light' ? 1 : 2); const prop = info?.engineKind === 'T' || info?.engineKind === 'P' || cls === 'turboprop' || cls === 'light';
  const aft = !prop && (info?.aft || AFT.test(t)); const triFin = TRI_FIN.test(t); const high = HIGH.test(t); const tTail = TTAIL.test(t) || aft;
  const halfSpan = S / L; const f = halfSpan / sp.wing.s;
  sp.wing.s = halfSpan; sp.wing.ct *= Math.sqrt(f); sp.wing.cr *= Math.min(1.4, Math.sqrt(f)); sp.stab.s *= Math.min(1.5, Math.sqrt(f));
  if (/^A38/.test(t)) sp.r *= 1.18; if (/^(B77|A35|B78)/.test(t)) sp.r *= 0.95; if (/^(B73|B3\dM)/.test(t)) sp.r *= 1.05;
  if (high) sp.wing.z = sp.r * 0.88; if (tTail) sp.stab.top = true;
  const [tail, eng] = TAILS[airline] ?? ['#d9dee5', '#b8c0ca'];
  const W = '#f1f3f6'; const WING = '#c3cad3'; const g = []; const col = [];
  const add = (geo, c) => { g.push(geo); col.push(c); };
  const parts = { doors: 0, cockpitPanes: 0, windowRows: 0 }; // v2.49 what the outside shows, for the tests and the card
  // v2.47 an airliner's nose is not a bullet: the crown slopes down to the cockpit and a tip below the middle while the
  // belly stays nearly straight. droop() bends any part on the nose the same way, so the windscreen stays on the skin.
  const n0 = 1 - sp.nose; const tail0 = sp.taper ? 0.05 : -0.5; const droop = (geo) => { const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) { const y = a.getY(i); const z = a.getZ(i);
      if (y > n0) { const u = (y - n0) / sp.nose; a.setZ(i, z - (z + sp.r) * 0.33 * u * u); }
      else if (y < tail0) { const u = (tail0 - y) / (1 + tail0); a.setZ(i, z + (sp.r - z) * 0.5 * u * u); } } // v2.48 the tail cone sweeps up: the belly rises, the crown stays level
    a.needsUpdate = true; geo.computeVertexNormals(); return geo; };
  const body = droop(new THREE.LatheGeometry(bodyProfile(sp).map(([r, y]) => new THREE.Vector2(r, y)), 32)); // v2.47 rounder (was 14 sides)
  const sz = /^A38/.test(t) ? 1.25 : 1;
  if (sz !== 1) body.scale(1, 1, sz); // two full decks
  { const a = body.attributes.position; const c = new Float32Array(a.count * 3); const top = new THREE.Color(W); const belly = new THREE.Color(cls === 'light' ? W : '#c9ced5');
    for (let i = 0; i < a.count; i++) { const f = THREE.MathUtils.smoothstep(-a.getZ(i) / (sp.r * sz), 0.32, 0.42); const k = top.clone().lerp(belly, f); c.set([k.r, k.g, k.b], i * 3); }
    body.setAttribute('color', new THREE.BufferAttribute(c, 3)); } // v2.48 a light grey belly below the window line, as most liveries have
  add(body, null);
  // v2.47 passenger windows (about 0.36 × 0.24 m every 0.53 m, the usual cabin pitch) and the main doors
  if (cls !== 'light') {
    const k = L / 2; const biz = cls === 'bizjet'; const wh = (biz ? 0.45 : 0.36) / k; const ww = (biz ? 0.34 : 0.24) / k; const pitch = (biz ? 1.05 : 0.53) / k; // a business jet has a few big windows
    // The row sits about a metre above the cabin floor: near the widest point of a wide-body, a little above it on a
    // narrow-body (it was a quarter of the radius too high, near the crown). The A380 has a row on each deck.
    const rows = sz > 1 ? [-0.22, 0.5] : cls === 'heavy' ? [0.06] : [0.13];
    const last = cls === 'heavy' ? -0.6 : -0.52; // the cabin ends where the tail cone starts to narrow
    for (const zr of rows) {
      parts.windowRows++; const lean = Math.asin(Math.min(0.95, zr)); const rr = sp.r + 0.0008;
      for (let y = n0 - 0.012 - 0.535 / k - 0.75 / k; y > last + 0.02 + 1.3 / k; y -= pitch) for (const sx of [-1, 1]) {
        const b = new THREE.BoxGeometry(0.0025, ww, wh); b.rotateY(-sx * lean); // flush with the curved side, not sticking out
        b.translate(sx * rr * Math.cos(lean), y, rr * Math.sin(lean) * sz); add(b, '#16202a');
      }
    }
    const dz = (rows[0] - 0.16) * sp.r * sz; // a door runs from the floor to just above the windows
    const dl = Math.asin(Math.max(-0.95, Math.min(0.95, dz / sp.r)));
    // v2.49 (Alek: two front windows, the passenger windows and the main door is enough): one door, the forward
    // passenger door on the left side (-x; passengers board from the left on almost every airliner), seen by its seam.
    for (const yd of [n0 - 0.012]) for (const sx of [-1]) { parts.doors++; const d = new THREE.BoxGeometry(0.002, 1.07 / k, 1.9 / k); d.rotateY(-sx * dl); d.translate(sx * (sp.r + 0.0004) * Math.cos(dl), yd, dz); add(d, '#e9edf1');
      for (const [w0, h0, oy, oz] of [[1.07, 0.05, 0, 0.95], [1.07, 0.05, 0, -0.95], [0.05, 1.9, 0.535, 0], [0.05, 1.9, -0.535, 0]]) { const e = new THREE.BoxGeometry(0.0024, w0 / k, h0 / k); e.rotateY(-sx * dl); e.translate(sx * (sp.r + 0.0006) * Math.cos(dl) - sx * Math.sin(dl) * 0 , yd + oy / k, dz + oz / k); add(e, '#7d858e'); } } // v2.48 a door is seen by its seam, not as a grey slab // the front and rear doors
  }
  { // v2.47 cockpit windows: two front panes either side of a centre post and a side window behind each, cut from the
    // nose's own curve (so they lie on the skin), on its sloping upper part. Not on a light aircraft's canopy.
    const nr = (u) => Math.max(0.004, sp.r * Math.pow(1 - Math.pow(u, 2.4), 1 / 2.4)) + 0.0012;
    const pane = (u0, u1, phi0, phi1) => { const pts = []; for (let i = 0; i <= 4; i++) { const u = u0 + (u1 - u0) * i / 4; pts.push(new THREE.Vector2(nr(u), n0 + sp.nose * u)); }
      add(droop(new THREE.LatheGeometry(pts, 6, phi0, phi1 - phi0)), '#1d2733'); parts.cockpitPanes++; };
    if (cls === 'light') { // a light aircraft's cabin: a sloping windscreen behind the engine cowling and big side windows under the wing
      const cab = (y0, y1, phi0, phi1, k0 = 1) => { const pts = [new THREE.Vector2(sp.r * k0 + 0.002, y0), new THREE.Vector2(sp.r + 0.002, y1)].reverse(); add(new THREE.LatheGeometry(pts, 8, phi0, phi1 - phi0), '#1d2733'); };
      cab(n0 - 0.16, n0 - 0.02, -0.75, 0.75); for (const sx of [-1, 1]) cab(n0 - 0.5, n0 - 0.17, ...(sx > 0 ? [0.55, 1.35] : [-1.35, -0.55]));
    } else if (sp.nose < 0.3) for (const sx of [-1, 1]) { const f = (a, b) => (sx > 0 ? [a, b] : [-b, -a]);
      pane(0.44, 0.62, ...f(0.1, 0.8)); } } // v2.49 just the two front windscreen panes either side of the centre post (side panes dropped)
  if (/^B74/.test(t)) { const hump = new THREE.SphereGeometry(1, 14, 8); hump.scale(sp.r * 0.8, 0.36, sp.r * 0.85); hump.translate(0, 0.6, sp.r * 0.55); add(hump, W); }
  const tan = Math.tan((sp.wing.sw * Math.PI) / 180); const leAt = (x) => sp.wing.y + sp.wing.cr / 2 - x * tan;
  // v2.48 the wing: an aerofoil 13% thick at the root thinning to 9% at the tip, raised towards the tips (dihedral: about
  // 6° on low-wing jets, 1° on high wings), and on jets a trailing edge that runs nearly straight out to the engines
  // (the "kink" every airliner has) before it sweeps back to the tip.
  const dih = Math.tan(((high ? 1 : prop || cls === 'light' ? 3 : 6) * Math.PI) / 180); const wz = (x) => sp.wing.z + Math.abs(x) * dih;
  { const W0 = sp.wing; const kink = prop || cls === 'light' ? null : 0.33 * W0.s; const teR = leAt(0) - W0.cr; const teTip = leAt(W0.s) - W0.ct;
    const teAt = (x) => (kink == null ? teR + (teTip - teR) * (x / W0.s) : x < kink ? teR - (x / kink) * W0.cr * 0.12 : (teR - W0.cr * 0.12) + (teTip - teR + W0.cr * 0.12) * ((x - kink) / (W0.s - kink)));
    const xs = kink == null ? [0, 0.5 * W0.s, W0.s] : [0, kink * 0.5, kink, 0.66 * W0.s, W0.s];
    const stns = xs.map((x) => ({ p: [x, leAt(x), wz(x)], c: leAt(x) - teAt(x), t: 0.13 - 0.04 * (x / W0.s) }));
    const wg = aerofoil(stns, [0, 0, 1], 0.02); add(wg, WING); add(mirrorX(wg), WING);
    if (!prop && !high && cls !== 'light') { // the flap-track fairings: pods under the trailing edge, three a side
      for (const f of [0.22, 0.45, 0.66]) for (const sx of [-1, 1]) { const x = f * W0.s; const pod = new THREE.SphereGeometry(1, 10, 6); pod.scale(0.012 * Math.min(1.3, halfSpan), (leAt(x) - teAt(x)) * 0.5, 0.016);
        pod.translate(sx * x, teAt(x) + (leAt(x) - teAt(x)) * 0.25, wz(x) - 0.012); add(pod, WING); } }
    if (!high && cls !== 'light') { const fair = new THREE.SphereGeometry(1, 20, 10); fair.scale(sp.r * 0.92, W0.cr * 0.78, sp.r * 0.42); fair.translate(0, sp.wing.y - W0.cr * 0.05, -sp.r * sz * 0.62); add(fair, '#c9ced5'); } } // the belly fairing over the wing root
  if (!prop && cls !== 'light' && !/^(B74[^4]|B76[^34]|B77|B78|A30|A31|A34|MD|DC|B71|B72|F\d|K35)/.test(t)) { // winglets or sharklets (the 777, 787 and A340 have raked tips instead)
    const h = 0.09 * Math.min(1.4, halfSpan); for (const sx of [-1, 1]) { const wl = extrude(finShape({ y: leAt(halfSpan) - sp.wing.ct * 0.4, cr: sp.wing.ct * 0.8, ct: sp.wing.ct * 0.35, h, sw: 40 }, wz(halfSpan)), 0.008); wl.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, sx * halfSpan - 0.004, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); add(wl, tail); }
  }
  const finBase = sp.r * 0.55; const ftan = Math.tan((sp.fin.sw * Math.PI) / 180); const fle = sp.fin.y + sp.fin.cr / 2;
  add(aerofoil([0, 0.5, 1].map((u) => ({ p: [0, fle - u * sp.fin.h * ftan, finBase * 0.4 + u * (sp.fin.h + finBase * 0.6)], c: sp.fin.cr + (sp.fin.ct - sp.fin.cr) * u, t: 0.11 })), [1, 0, 0]), tail); // v2.48 the fin, rooted inside the fuselage
  const stabZ = sp.stab.top ? finBase + sp.fin.h - 0.01 : sp.r * 0.3;
  const stabY = sp.stab.top ? sp.fin.y - sp.fin.h * Math.tan((sp.fin.sw * Math.PI) / 180) - 0.02 : sp.stab.y;
  { const S0 = sp.stab; const stan = Math.tan((S0.sw * Math.PI) / 180); const sle = stabY + S0.cr / 2; const sd = sp.stab.top ? 0 : Math.tan((7 * Math.PI) / 180);
    const sg = aerofoil([0, 1].map((u) => ({ p: [u * S0.s, sle - u * S0.s * stan, stabZ + u * S0.s * sd], c: S0.cr + (S0.ct - S0.cr) * u, t: 0.1 }))); // v2.48 with the tailplane's own dihedral
    add(sg, sp.stab.top ? tail : WING); add(mirrorX(sg), sp.stab.top ? tail : WING); }
  // engines: radius from the class model, scaled for very large twins
  const re = (sp.eng?.[0]?.[3] ?? 0.05) * (n === 2 && cls === 'heavy' ? 1.25 : n >= 4 ? 0.85 : 1); const len = sp.eng?.[0]?.[4] ?? 0.2;
  // v2.48 a turbofan's real outline (a lathe about its axis): a rounded intake lip, the fat fan cowl, the fan nozzle,
  // then the narrower core cowl and the exhaust cone; a turboprop's nacelle is a rounded pod that tapers behind the wing.
  const lathe = (pts, x, y, z, c) => { const g0 = new THREE.LatheGeometry(pts.map(([r, dy]) => new THREE.Vector2(r, y + dy)), 28); g0.rotateY(Math.PI / 2); g0.translate(x, 0, z); add(g0, c); };
  const nacelle = (x, y, z, r = re, l = len) => {
    const f = y + l / 2;
    if (prop) { lathe([[0.001, 0.02 * l], [r * 0.55, 0], [r * 0.95, -0.12 * l], [r, -0.3 * l], [r * 0.85, -0.75 * l], [r * 0.35, -1.25 * l], [0.001, -1.4 * l]].map(([a, b]) => [a, b + l / 2]), x, y, z, eng); return; }
    lathe([[r * 0.8, -0.1 * l], [r * 0.84, -0.01 * l], [r * 0.91, 0.005 * l], [r * 0.98, -0.04 * l], [r, -0.25 * l], [r * 0.97, -0.5 * l], [r * 0.86, -0.78 * l], [r * 0.78, -0.86 * l]].map(([a, b]) => [a, b + l / 2]), x, y, z, eng);
    lathe([[r * 0.78, -0.86 * l], [r * 0.6, -0.86 * l], [r * 0.58, -0.95 * l], [r * 0.46, -1.12 * l], [r * 0.3, -1.12 * l]].map(([a, b]) => [a, b + l / 2]), x, y, z, '#9aa2ab'); // the core cowl and nozzle
    lathe([[r * 0.3, -1.12 * l], [r * 0.18, -1.24 * l], [0.001, -1.34 * l]].map(([a, b]) => [a, b + l / 2]), x, y, z, '#6c737b'); // the exhaust cone
    const fan = new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.003, 28); fan.translate(x, f - 0.1 * l, z); add(fan, '#1c2128'); // the dark fan face deep in the intake
    const cone = new THREE.ConeGeometry(r * 0.24, r * 0.55, 16); cone.translate(x, f - 0.1 * l + r * 0.27, z); add(cone, '#d6dbe0'); // and its spinner
  };
  // v2.48 real propeller blades (seen still, as on the ground) instead of a grey disc: six on the ATR 72-600, Dash 8-400,
  // A400M and C-130J, four on other turboprops, two on light aircraft; tapered, with a slight pitch, and a spinner.
  const blades = cls === 'light' ? 2 : /^(AT7|AT4[3-6]|DH8D|A400|C30J)/.test(t) ? 6 : 4;
  const propDisc = (x, y, z, r) => {
    for (let i = 0; i < blades; i++) { const b0 = new THREE.CylinderGeometry(r * 0.035, r * 0.07, r * 0.95, 6); b0.scale(1, 1, 0.25); b0.rotateY(0.35); b0.rotateX(Math.PI / 2); b0.translate(0, 0, r * 0.5); b0.rotateY((i * 2 * Math.PI) / blades + 0.3); b0.translate(x, y, z); add(b0, '#2a2e33'); }
    const sp0 = new THREE.ConeGeometry(r * 0.16, r * 0.38, 16); sp0.translate(x, y + r * 0.12, z); add(sp0, eng); };
  if (cls === 'light' && n === 1) { propDisc(0, 1.005, 0, sp.prop ?? 0.23);
    if (high) for (const sx of [-1, 1]) { const x1 = halfSpan * 0.42; const a0 = new THREE.Vector3(sx * sp.r * 0.95, leAt(0) - sp.wing.cr * 0.4, -sp.r * 0.5); const b1 = new THREE.Vector3(sx * x1, leAt(x1) - sp.wing.ct * 0.4, wz(x1) - 0.01);
      // v2.48 the wing struts of a high-wing light aircraft
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b1.clone().sub(a0).normalize()); const st0 = new THREE.CylinderGeometry(0.006, 0.006, a0.distanceTo(b1), 6); st0.applyQuaternion(q); st0.translate((a0.x + b1.x) / 2, (a0.y + b1.y) / 2, (a0.z + b1.z) / 2); add(st0, WING); } }
  else if (aft) {
    const rear = Math.min(n, triFin ? 2 : n); const x = sp.r + re * 1.15;
    for (const sx of rear === 1 ? [0] : [-1, 1]) nacelle(sx * x, -0.5, sp.r * 0.35);
    if (n === 3) nacelle(0, -0.62, sp.r + re * 0.6); // the 727's and Falcon's third engine on top of the tail
  } else {
    const wingEng = triFin ? 2 : n; const per = Math.max(1, Math.round(wingEng / 2));
    const xs = per === 1 ? [0.34 * halfSpan] : [0.27 * halfSpan, 0.55 * halfSpan];
    for (const x0 of xs) for (const sx of [-1, 1]) {
      const x = sx * (prop ? x0 * 0.85 : x0); const y = leAt(Math.abs(x)) + (prop ? 0.02 : len * 0.32);
      const z = high ? wz(x) - re * (prop ? 0.55 : 0.9) : wz(x) - re * (prop ? 0.3 : 1.15);
      nacelle(x, y, z, prop ? re * 0.75 : re, prop ? len * 1.2 : len);
      if (!prop && !high) { const py = new THREE.BoxGeometry(0.01, len * 0.9, Math.max(0.01, wz(x) - z)); py.translate(x, y - len * 0.25, (wz(x) + z) / 2 + 0.004); add(py, eng); } // the pylon holding it under the wing
      if (prop) propDisc(x, y + len * 0.6 + 0.01, z, Math.min(0.14, halfSpan * 0.13));
    }
    if (triFin) nacelle(0, sp.fin.y + 0.02, finBase + re * 0.9, re * 0.9, len * 1.1);
  }
  // v2.47 landing gear, kept apart so it shows only on the ground: a nose leg and the main legs at the wing root
  const main = merge(g, col); main.computeBoundingBox();
  const gg = []; const gc = []; const gk = L / 2; const wr0 = (cls === 'heavy' ? 0.62 : cls === 'turboprop' || cls === 'regional' ? 0.42 : cls === 'light' ? 0.19 : cls === 'bizjet' ? 0.33 : 0.55) / gk;
  // the legs are long enough that the tyres sit below the lowest engine with about half a metre to spare
  const legH = Math.max(sp.r * 0.6 * sz, -sp.r * sz * 0.6 - (main.boundingBox.min.z - (cls === 'light' ? 0.12 : 0.5) / gk) - wr0 * 1.2);
  const leg = (x, y, bogie, wr = wr0) => {
    const st = new THREE.CylinderGeometry(0.05 / gk * 2, 0.05 / gk * 2, legH, 8); st.rotateX(Math.PI / 2); st.translate(x, y, -sp.r * sz * 0.6 - legH / 2 + 0.01); gg.push(st); gc.push('#aeb5bd');
    const zw = -sp.r * sz * 0.6 - legH - wr0 * 1.2 + wr; // every tyre touches the same ground
    for (const dy of bogie) for (const dx of cls === 'light' ? [0] : [-1, 1]) { const w = new THREE.CylinderGeometry(wr, wr, wr * 0.7, 16); w.rotateZ(Math.PI / 2); w.translate(x + dx * wr * 0.45, y + dy * wr * 2.2, zw); gg.push(w); gc.push('#1b1d20'); }
  };
  leg(0, 1 - sp.nose - 0.06, [0], wr0 * 0.62); // the nose wheels are smaller than the main ones
  const mainY = leAt(sp.r) - sp.wing.cr * 0.55; const mainBogie = cls === 'heavy' ? [-1, 0, 1] : [0];
  for (const sx of [-1, 1]) leg(sx * sp.r * (high ? 1.05 : 0.85), mainY, mainBogie);
  if (/^(A38|B74)/.test(t)) for (const sx of [-1, 1]) leg(sx * sp.r * 0.35, mainY - 0.03, [-0.5, 0.5]);
  const gear = merge(gg, gc); gear.computeBoundingBox();
  const m = { geometry: main, gear, parts, L, S, H: C.H * (L / C.L), cls, generic: false, livery: !!TAILS[airline], n, aft, high, tTail, prop, triFin,
    fit: { livery: !!TAILS[airline], r: sp.r, n0, sz, row: cls === 'light' ? null : sz > 1 ? 0.5 : cls === 'heavy' ? 0.06 : 0.13, k: L / 2, tail } };
  m.geometry.computeBoundingBox();
  cache.set(key, m); return m;
}

/** v2.48 the airline's name along both sides of the forward fuselage, above the windows, as liveries have it: a pair of
 *  thin panels in model units (add them to the plane mesh). Its lettering is plain capitals, not the airline's own type. */
export function nameDecal(m, text) {
  const f = m?.fit; if (!f || f.row == null || !text) return null;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const g = cv.getContext('2d');
  const word = String(text).toUpperCase(); let px = 84; g.font = `700 ${px}px Inter, "Segoe UI", Arial, sans-serif`;
  while (g.measureText(word).width > 1000 && px > 30) { px -= 4; g.font = `700 ${px}px Inter, "Segoe UI", Arial, sans-serif`; }
  const c = new THREE.Color(f.tail).convertLinearToSRGB(); const ink = !f.livery || c.r + c.g + c.b > 2.4 ? '#1b2a5c' : f.tail; // a white or unknown tail gets navy lettering
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 512, 66);
  const used = Math.min(1, (g.measureText(word).width + 30) / 1024);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });
  const h = Math.min(1.44 / f.k, f.r * 0.55); const w = h * 8; // letters about a metre tall, less on a small fuselage
  const zc = (f.row + 0.42) * f.r; const lean = Math.asin(Math.min(0.9, zc / f.r)); const R = f.r * 1.004; const yc = f.n0 - 2.2 / f.k - w * used / 2; // starting just behind the front door
  const grp = new THREE.Group();
  for (const sx of [-1, 1]) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, sx, 0), new THREE.Vector3(-sx * Math.sin(lean), 0, Math.cos(lean)), new THREE.Vector3(sx * Math.cos(lean), 0, Math.sin(lean)));
    M.setPosition(sx * R * Math.cos(lean), yc, R * Math.sin(lean) * f.sz); mesh.applyMatrix4(M); mesh.renderOrder = 2; grp.add(mesh);
  }
  grp.userData.dispose = () => { tex.dispose(); mat.dispose(); grp.children.forEach((x) => x.geometry.dispose()); };
  return grp;
}
