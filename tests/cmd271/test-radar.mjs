// SPDX-License-Identifier: AGPL-3.0-only
// v2.71 the radar (radar.js): where a place lands on the small world map and back, the outline of what the globe
// shows, which dots are drawn, and the words a screen reader hears. Also the business jets' place in the type table.
import { project, unproject, destination, footprint, blips, radarWords, MAX_BLIPS } from '../../site/app/js/radar.js';
import { readFileSync, existsSync } from 'node:fs';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

check('0° N 0° E is the middle of the map', project(0, 0, 360, 180).join() === '180,90');
check('the north pole is the top edge, 180° W the left edge', project(90, -180, 360, 180).join() === '0,0');
check('longitudes wrap: 190° E is 170° W', near(project(0, 190, 360, 180)[0], project(0, -170, 360, 180)[0]));
{ const p = unproject(...project(48.85, 2.35, 232, 116), 232, 116); check('there and back again (Paris)', near(p.lat, 48.85, 1e-9) && near(p.lng, 2.35, 1e-9), p); }
check('a click outside the map stays inside the world', unproject(-50, 999, 232, 116).lat === -90 && unproject(-50, 999, 232, 116).lng === -180);
{ const d = destination(0, 0, 90, 0); check('90° of arc north of the equator is the pole', near(d.lat, 90, 1e-6), d); }
{ const d = destination(0, 170, 20, 90); check('eastwards across the date line', near(d.lat, 0, 1e-6) && near(d.lng, -170, 1e-6), d); }
{ const f = footprint({ lat: 0, lng: 0, altitude: 2.5 }, 4); check('from 2.5 Earth radii up the globe shows 73° round the middle', near(f[0].lat, 73.398, 0.01) && near(f[1].lng, 73.398, 0.01), f); }
{ const f = footprint({ lat: 10, lng: 20, altitude: 0.0001 }, 8); check('very close in, the outline never shrinks to nothing (0.4° at least)', f.every((p) => Math.hypot(p.lat - 10, p.lng - 20) > 0.3), f[0]); }
check('the outline has as many points as asked', footprint({ lat: 0, lng: 0, altitude: 1 }, 96).length === 96);
{ const b = blips([{ id: 'a', color: '#f00', items: [{ lat: 1, lng: 2 }, { x: 1 }, null, { geometry: { coordinates: [5, 6] } }, { lat: 'x', lng: 3 }] }]); check('only things with a place become dots (GeoJSON too)', b[0].n === 2 && b[0].pts[1].join() === '6,5', b); }
{ const many = Array.from({ length: 10000 }, (_, i) => ({ lat: (i % 170) - 85, lng: (i % 360) - 180 })); const b = blips([{ id: 'x', color: '#fff', items: many }])[0]; check(`a crowded layer is thinned evenly to at most ${MAX_BLIPS} dots, its count kept`, b.n === 10000 && b.pts.length <= MAX_BLIPS && b.pts.length > MAX_BLIPS * 0.8, b.pts.length); }
{ const w = radarWords([{ id: 'quakes', label: 'earthquakes', n: 300 }, { id: 'c', label: 'city names', n: 45 }, { id: 'z', label: 'borders', n: 0 }], 'Libya'); check('the words: the count, the biggest layers, the place, what a click does', /345 things/.test(w) && /300 earthquakes, 45 city names/.test(w) && /looking at Libya/.test(w) && /Click the map to fly there/.test(w) && !/borders/.test(w), w); }
check('with nothing on, it says so', /No layer with places is on/.test(radarWords([], '')));

// the business jets (v2.71): every type in the table points at a model file that exists and is credited
const src = readFileSync(new URL('../../site/app/js/planemodels.js', import.meta.url), 'utf8');
const jets = [...src.matchAll(/([A-Z0-9]{3,4}): \['(j-[a-z0-9]+)'/g)].map((m) => [m[1], m[2]]);
const files = [...new Set(jets.map((j) => j[1]))]; const credits = readFileSync(new URL('../../site/app/models/aircraft/CREDITS.md', import.meta.url), 'utf8');
check('about 50 business-jet types use the six new models', jets.length >= 48 && files.length === 6, [jets.length, files]);
check('each model file exists, is under 1.2 MB and is credited', files.every((f) => existsSync(new URL(`../../site/app/models/aircraft/${f}.glb`, import.meta.url)) && readFileSync(new URL(`../../site/app/models/aircraft/${f}.glb`, import.meta.url)).length < 1.2e6 && credits.includes(`\`${f}.glb\``)));
for (const [t, f] of [['GLF5', 'j-g550'], ['GLEX', 'j-g550'], ['CL35', 'j-cl650'], ['C68A', 'j-c750'], ['PC24', 'j-pc24'], ['E55P', 'j-phenom'], ['FA7X', 'j-fa50']]) check(`${t} is drawn with ${f}`, jets.some((j) => j[0] === t && j[1] === f));
check('the old Citation II keeps its own model (it is that type)', /C550: \['citation'\]/.test(src));
check('each jet has its gear dimensions on record', files.every((f) => new RegExp(`'${f}': \\[`).test(src)));

console.log(`SUMMARY ${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
