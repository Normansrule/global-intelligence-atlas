// SPDX-License-Identifier: AGPL-3.0-only
// v2.69 Sites at risk (sitesrisk.js): reading a list of places, the reach rules, the levels, the CSV out; and the
// light camera file (tools/camera-points.mjs).
import { readFileSync } from 'node:fs';
import { parseSites, assess, assessAll, hazardsFrom, toCsv, quakeReachKm, inRing, cells, EXAMPLE, LEVELS } from '../../site/app/js/sitesrisk.js';
import { cameraPoints } from '../../tools/camera-points.mjs';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

const a = parseSites('name,lat,lng\nTaipei office,25.033,121.565\n"Acme, Inc.",35.68,139.77\nno position,,\n');
check('a CSV with a header: names (quoted commas too), positions, and a row with no position skipped', a.sites.length === 2 && a.sites[1].name === 'Acme, Inc.' && a.skipped === 1, a);
const b = parseSites('Site;Latitude;Longitude\nOslo;59,91;10,75\nBergen;60.39;5.32');
check('semicolons and other column names (Latitude, Longitude)', b.sites.length === 1 && b.sites[0].name === 'Bergen' && b.skipped === 1, b);
const c = parseSites('Lisbon, 38.72, -9.14\n-33.87, 151.21\n# a comment\nnonsense line');
check('plain lines: "name, lat, lng" and "lat, lng"; comments and junk left out', c.sites.length === 2 && c.sites[0].name === 'Lisbon' && c.sites[1].lat === -33.87 && c.skipped === 1, c);
const g = parseSites(JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'Depot' }, geometry: { type: 'Point', coordinates: [3.39, 6.45] } }, { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[10, 50], [11, 50], [11, 51], [10, 50]]] } }] }));
check('GeoJSON: points by their place, other shapes by their first corner', g.sites.length === 2 && g.sites[0].name === 'Depot' && g.sites[0].lat === 6.45 && g.sites[1].lng === 10, g);
check('latitude out of range is refused', parseSites('x,95,10').sites.length === 0);
check('the example list reads as 12 places', parseSites(EXAMPLE).sites.length === 12);
check('quoted cells', JSON.stringify(cells('"a ""b""",c')) === JSON.stringify(['a "b"', 'c']));

check('earthquake reach: 50 km at M5, 100 km at M6, 200 km at M7', quakeReachKm(5) === 50 && quakeReachKm(6) === 100 && quakeReachKm(7) === 200);
const site = { name: 'Tokyo', lat: 35.68, lng: 139.77 };
const hz = {
  quakes: [{ lat: 35.9, lng: 140.3, mag: 6.8, place: 'off Chiba' }, { lat: 35.7, lng: 139.8, mag: 3.9 }, { lat: 40, lng: 143, mag: 5.2 }],
  fires: [[35.70, 139.78, 12], [35.71, 139.79, 8], [36.5, 139.0, 40]],
  alerts: [{ lat: 34.5, lng: 138.5, level: 'Orange', type: 'TC', name: 'Typhoon X' }, { lat: 20, lng: 130, level: 'Red', type: 'TC', name: 'Far away' }],
  events: [{ lat: 35.36, lng: 138.73, cat: 'volcanoes', title: 'Fuji' }],
  zones: [],
};
const r = assess(site, hz);
check('a strong quake nearby makes it High; a small one and a far one are left out', r.level === 3 && r.reasons[0].kind === 'quake' && r.reasons.filter((x) => x.kind === 'quake').length === 1, r);
check('fire hot spots within 10 km are counted, farther ones not', r.reasons.some((x) => x.kind === 'fire' && /2 fire hot spots/.test(x.text)), r.reasons);
check('an orange cyclone alert within 300 km counts; a red one 2,000 km away does not', r.reasons.filter((x) => x.kind === 'alert').length === 1);
check('a volcano 100 km away is beyond its 50 km reach', !r.reasons.some((x) => x.kind === 'event'));
const zone = { name: 'Zone A', coords: [[30, 50], [32, 50], [32, 52], [30, 52], [30, 50]] };
check('inside a conflict zone is High; 50 km outside its edge is Watch', assess({ lat: 51, lng: 31 }, { zones: [zone] }).level === 3 && assess({ lat: 49.6, lng: 31 }, { zones: [zone] }).level === 1 && inRing(51, 31, zone.coords) && !inRing(49, 31, zone.coords));
const all = assessAll([{ name: 'Calm', lat: -40, lng: -70 }, site], hz);
check('worst first; a place with nothing near is Clear', all[0].name === 'Tokyo' && all[1].level === 0 && LEVELS[all[1].level] === 'Clear');
const hf = hazardsFrom({ quakes: [{ geometry: { coordinates: [140, 35, 10] }, properties: { mag: 5, place: 'p', time: 1 } }], fires: { rows: [[1, 2, 3]] }, events: [{ title: 'S', categories: [{ id: 'severeStorms' }], geometry: [{ type: 'Point', coordinates: [1, 2] }, { type: 'Point', coordinates: [3, 4] }] }] });
check('the layers’ data is read as hazards (USGS features, FIRMS rows, the latest EONET point)', hf.quakes[0].lat === 35 && hf.fires.length === 1 && hf.events[0].lat === 4 && hf.events[0].cat === 'severeStorms', hf);
const csv = toCsv(all);
check('the results as CSV, with commas in reasons quoted', csv.startsWith('name,latitude,longitude,level,reasons\n') && csv.split('\n')[1].startsWith('Tokyo,35.68000,139.77000,High,"M6.8'), csv.split('\n')[1]);

const full = { generatedAt: 't', sources: [{ name: 'A', count: 2, state: 'ok' }], cams: [['a', 'n', 39.42001, -123.80783, 'i', '', 0, ''], ['b', 'm', -33.5, 151.2, 'j', '', 0, '']] };
const pts = cameraPoints(full);
check('the light camera file: positions to a thousandth of a degree, in the same order, and the counts', pts.n === 2 && pts.p.join() === '39420,-123808,-33500,151200' && pts.sources[0].count === 2 && !('state' in pts.sources[0]), pts);
const real = JSON.parse(readFileSync(new URL('../../site/app/data/cameras.json', import.meta.url))); const lite = JSON.parse(readFileSync(new URL('../../site/app/data/cameras-pts.json', import.meta.url)));
check('the shipped light file matches the shipped camera list', lite.n === real.cams.length && lite.generatedAt === real.generatedAt && lite.p[2 * 100] === Math.round(real.cams[100][2] * 1000));
console.log(`SUMMARY ${pass} / ${pass + fail}`);
if (fail) process.exitCode = 1;
