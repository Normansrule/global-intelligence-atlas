// SPDX-License-Identifier: AGPL-3.0-only
// v2.40 hilltop view: where to stand, which way is which, which labels to show and which imagery tiles to fetch.
import assert from 'node:assert/strict';
import { pickHill, bearingOf, compassWord, horizonKm, distWords, poiKind, choosePois, placeLabels, drapeTiles, tileXY, tileCorner, sunVector, EYES } from '../../site/app/js/hillmath.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
// a 6 km grid: a plain at 100 m with one hill 3 km north-east rising to 450 m
const grid = (fn, n = 61, radiusM = 6000) => { const h = new Float32Array(n * n); const step = (2 * radiusM) / (n - 1); for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) h[r * n + c] = fn(-radiusM + c * step, -radiusM + r * step); return { n, radiusM, heights: h, ground: fn(0, 0) }; };
const hillNE = grid((x, y) => 100 + 350 * Math.exp(-(((x - 2100) ** 2 + (y - 2100) ** 2) / 600 ** 2)));

t('you stand on the highest ground near the place, facing back towards it', () => {
  const h = pickHill(hillNE);
  assert.ok(Math.abs(h.x - 2100) <= 200 && Math.abs(h.y - 2100) <= 200, JSON.stringify(h));
  assert.ok(h.relief > 300 && !h.flat);
  assert.ok(Math.abs(h.facing - 225) < 5, h.facing); // looking south-west, back at the place
});
t('never on top of the place itself, and flat land is called flat', () => {
  const bump = pickHill(grid((x, y) => 100 + 200 * Math.exp(-(x * x + y * y) / 300 ** 2)));
  assert.ok(Math.hypot(bump.x, bump.y) >= 700, JSON.stringify(bump));
  const flat = pickHill(grid(() => 12)); assert.ok(flat.flat && flat.relief === 0);
});
t('the sea is never a place to stand', () => {
  const coast = pickHill(grid((x) => (x > 1000 ? 0 : 30 + x * 0.001)));
  assert.ok(coast.x <= 1000 && coast.h > 0.5, JSON.stringify(coast));
});
t('bearings and compass words', () => {
  assert.equal(Math.round(bearingOf(0, 1)), 0); assert.equal(Math.round(bearingOf(1, 0)), 90); assert.equal(Math.round(bearingOf(0, -1)), 180); assert.equal(Math.round(bearingOf(-1, 0)), 270);
  assert.equal(compassWord(44), 'north-east'); assert.equal(compassWord(359), 'north'); assert.equal(compassWord(-90), 'west'); assert.equal(compassWord(200), 'south');
});
t('how far you can see and distances in words', () => {
  assert.ok(Math.abs(horizonKm(100) - 35.7) < 0.1); assert.equal(horizonKm(-5), 0);
  assert.equal(distWords(340), '340 m'); assert.equal(distWords(2440), '2.4 km'); assert.equal(distWords(18400), '18 km');
});
t('three heights to stand at, lowest first', () => { assert.deepEqual(EYES.map((e) => e.m), [30, 120, 450]); });
t('OpenStreetMap places sorted into kinds; unwanted ones left out', () => {
  assert.equal(poiKind({ natural: 'peak' }).kind, 'Peak'); assert.equal(poiKind({ tourism: 'museum' }).kind, 'Museum');
  assert.equal(poiKind({ historic: 'castle' }).kind, 'Castle'); assert.equal(poiKind({ place: 'suburb' }).kind, 'District');
  assert.equal(poiKind({ historic: 'memorial' }), null); assert.equal(poiKind({ shop: 'bakery' }), null);
  assert.ok(poiKind({ natural: 'peak' }).rank < poiKind({ leisure: 'park' }).rank);
});
t('labels: no name twice, best ranked and nearest first, capped', () => {
  const list = [{ name: 'Park', rank: 4, dist: 10 }, { name: 'Peak', rank: 1, dist: 5000 }, { name: 'park', rank: 4, dist: 5 }, { name: 'Museum', rank: 2, dist: 300 }];
  const out = choosePois(list, 3); assert.deepEqual(out.map((p) => p.name), ['Peak', 'Museum', 'park']);
});
t('labels never overlap; the more important one keeps its place and the other is lifted onto a longer stem', () => {
  const m = placeLabels([{ x: 0, y: 100, w: 100, h: 30, prio: 5 }, { x: 50, y: 110, w: 100, h: 30, prio: 1 }, { x: 300, y: 100, w: 80, h: 30, prio: 9 }]);
  assert.equal(m.get(1), 0); assert.equal(m.get(2), 0); assert.equal(m.get(0), 40);
  const full = placeLabels([{ x: 0, y: 10, w: 100, h: 30, prio: 1 }, { x: 0, y: 10, w: 100, h: 30, prio: 2 }]);
  assert.ok(full.has(0) && !full.has(1)); // no room above the top of the screen
});
t('imagery tiles cover the land around a point within the limit', () => {
  const d = drapeTiles(44.5, 10, 6000, 81); assert.ok(d.tiles.length <= 81 && d.z >= 13, JSON.stringify({ z: d.z, n: d.tiles.length }));
  const [nwLat, nwLng] = tileCorner(d.x0, d.y0, d.z); const [seLat, seLng] = tileCorner(d.x0 + d.nx, d.y0 + d.ny, d.z);
  assert.ok(nwLat > 44.5 + 6000 / 110540 && seLat < 44.5 - 6000 / 110540 && nwLng < 10 - 0.07 && seLng > 10 + 0.07);
  assert.deepEqual(tileXY(0, 0, 1), [1, 1]);
});
t('the Sun overhead points up; at sunrise in the east it points east', () => {
  const up = sunVector(90, 0); assert.ok(Math.abs(up[2] - 1) < 1e-9);
  const east = sunVector(0, 90); assert.ok(Math.abs(east[0] - 1) < 1e-9 && Math.abs(east[2]) < 1e-9);
});
console.log(`SUMMARY ${ok} / ${ok}`);
