// SPDX-License-Identifier: AGPL-3.0-only
// v2.87 car parks (site/app/js/parkingmath.js): each source read from a real answer recorded on 23 December 2026,
// fill, freshness, merging, the usual level learned hour by hour, estimates, and the rules that keep measured,
// estimated and unknown apart.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../../site/app/js/parkingmath.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8'));
const NOW = Date.parse('2026-12-23T22:45:00Z');

t('fill: 0 empty to 1 full, more free than places counts as empty, no capacity gives no fill', () => {
  assert.equal(P.fillOf(400, 100), 0.75); assert.equal(P.fillOf(400, 486), 0); assert.equal(P.fillOf(400, 0), 1);
  assert.equal(P.fillOf(null, 10), null); assert.equal(P.fillOf(0, 0), null); assert.equal(P.fillOf(100, null), null);
});
t('kinds: shops, stations, hospitals, venues, work, town centre (from the name)', () => {
  assert.equal(P.kindOf('Galeria Kaufhof (Unt. Königstr.)'), 'shopping'); assert.equal(P.kindOf('Parkhaus Wöhrl'), 'shopping'); assert.equal(P.kindOf('P1 Esplanade - Centre commercial'), 'shopping');
  assert.equal(P.kindOf('Telford Plaza I Carpark'), 'shopping'); assert.equal(P.kindOf('Parkhaus Hauptbahnhof'), 'station'); assert.equal(P.kindOf('P+R The Loop'), 'station');
  assert.equal(P.kindOf('Parking Hôpital Hautepierre'), 'hospital'); assert.equal(P.kindOf('Parking Zénith'), 'venue'); assert.equal(P.kindOf('Altmarkt'), 'city');
  assert.equal(P.kindOf('Parking Gare Wodli'), 'station'); assert.equal(P.kindOf('Technology Plaza'), 'work');
});
t('ParkAPI (Dresden): coordinates, places, states; nodata lots have no fill', () => {
  const r = P.fromParkenDD(fx('parkendd-dresden.json'), 'Dresden');
  assert.ok(r.length >= 10); assert.ok(r.every((x) => x.id.startsWith('pdd:') && x.city === 'Dresden' && x.at === Date.parse('2026-12-23T22:26:35Z')));
  const alt = r.find((x) => x.name === 'Altmarkt'); assert.equal(alt.total, 400); assert.equal(alt.fill, 0); // 486 free of 400
  assert.ok(r.filter((x) => x.state === 'nodata').every((x) => x.fill == null));
});
t('Hong Kong: counts (type A) with capacity give fill; without capacity only free places; names to kinds', () => {
  const r = P.fromHongKong(fx('hk-info.json'), fx('hk-vacancy.json'));
  assert.equal(r.length, 10); assert.ok(r.some((x) => x.fill != null)); assert.ok(r.some((x) => x.total == null && x.free != null));
  const now = Math.max(...r.map((x) => x.at)) + 60_000;
  assert.ok(r.filter((x) => x.total == null && x.state === 'open').every((x) => P.liveness(x, now) === 'free'));
  assert.ok(r.every((x) => x.city.endsWith('Hong Kong') && Math.abs(x.lat - 22.3) < 0.4));
});
t('Ghent, Strasbourg, MobiData BW: fill, time, closed; MobiData sites without a live count left out', () => {
  const g = P.fromGent(fx('gent.json')); assert.equal(g.length, 6); assert.ok(g.every((x) => x.city === 'Ghent' && x.at && x.total > 0));
  const s = P.fromStrasbourg(fx('strasbourg.json')); assert.ok(s.length >= 6); assert.ok(s.every((x) => !/^Parking /.test(x.name) && x.city === 'Strasbourg'));
  const m = P.fromMobiData(fx('mobidata.json')); assert.ok(m.length >= 4 && m.length < 15); assert.ok(m.every((x) => x.free != null && x.city === 'Stuttgart'));
  assert.equal(m.find((x) => x.name.startsWith('Galeria')).kind, 'shopping');
});
t('freshness: live under 90 minutes, then stale; feeds silent for a week are dropped; 1970 placeholders have no time', () => {
  const r = { fill: 0.5, free: 5, total: 10, state: 'open', at: NOW - 30 * 60_000 };
  assert.equal(P.liveness(r, NOW), 'live'); assert.equal(P.liveness({ ...r, at: NOW - 200 * 60_000 }, NOW), 'stale');
  assert.equal(P.liveness({ ...r, state: 'closed' }, NOW), 'closed'); assert.equal(P.liveness({ ...r, at: null }, NOW), 'stale');
  const old = { id: 'x', src: 'a', lat: 1, lng: 1, total: 10, at: NOW - 8 * 86400_000 }; assert.equal(P.mergeRows([old], NOW).length, 0);
  const m = P.fromMobiData({ items: [{ id: 1, name: 'X', lat: 48, lon: 9, capacity: 10, realtime_free_capacity: 2, realtime_data_updated_at: '1970-01-01T00:00:00Z' }] }); assert.equal(m[0].at, null);
});
t('merging: the same car park from two feeds is kept once (the fresher); neighbours of different size stay', () => {
  const a = { id: 'pdd:1', src: 'parkendd', lat: 48.0, lng: 7.85, total: 400, at: NOW - 600_000 };
  const b = { id: 'mbw:1', src: 'mobidata', lat: 48.0003, lng: 7.8504, total: 410, at: NOW - 60_000 };
  const c = { id: 'mbw:2', src: 'mobidata', lat: 48.0004, lng: 7.8503, total: 90, at: NOW - 60_000 };
  const m = P.mergeRows([a, b, c], NOW); assert.deepEqual(m.map((x) => x.id).sort(), ['mbw:1', 'mbw:2']);
});
t('usual level: learned per hour of the week, shown only after 6 readings, then compared in points', () => {
  let u = null; const id = 'gent:x'; const base = Date.parse('2026-11-04T14:10:00Z'); // a Wednesday, 14 UTC
  for (let w = 0; w < 5; w++) u = P.learn(u, [{ id, kind: 'shopping', city: 'Ghent', total: 100, fill: 0.4, free: 60, state: 'open', at: base + w * 7 * 86400_000 }], base + w * 7 * 86400_000);
  assert.equal(P.usualAt(u, id, base + 35 * 86400_000), null); // 5 readings: still learning
  u = P.learn(u, [{ id, kind: 'shopping', city: 'Ghent', total: 100, fill: 0.4, free: 60, state: 'open', at: base + 35 * 86400_000 }], base + 35 * 86400_000);
  assert.equal(P.usualAt(u, id, base + 42 * 86400_000), 0.4); assert.equal(P.usualAt(u, id, base + 42 * 86400_000 + 3600_000), null); // the next hour has nothing
  assert.deepEqual(P.compareWords(0.75, 0.4), { pts: 35, word: 'much busier than usual', tone: 'up' });
  assert.equal(P.compareWords(0.43, 0.4).word, 'about as busy as usual'); assert.equal(P.compareWords(0.3, 0.4).word, 'quieter than usual');
  assert.equal(P.slotOf(Date.parse('2026-12-21T00:30:00Z')), 0); assert.equal(P.slotOf(Date.parse('2026-12-27T23:59:00Z')), 167);
});
t('usual level: stale and closed readings teach nothing; the mean moves slowly once a slot is full', () => {
  const id = 'a'; const at = Date.parse('2026-12-02T10:05:00Z');
  let u = P.learn(null, [{ id, fill: 0.9, total: 10, free: 1, state: 'open', at: at - 3 * 3600_000 }, { id: 'b', fill: null, state: 'closed', at }], at);
  assert.equal(Object.keys(u.lots).length, 0);
  for (let i = 0; i < 20; i++) u = P.learn(u, [{ id, kind: 'city', city: 'X', fill: 0.5, total: 10, free: 5, state: 'open', at: at + i * 7 * 86400_000 }], at + i * 7 * 86400_000);
  const t2 = at + 20 * 7 * 86400_000; u = P.learn(u, [{ id, kind: 'city', city: 'X', fill: 1, total: 10, free: 0, state: 'open', at: t2 }], t2);
  assert.ok(Math.abs(P.usualAt(u, id, t2) - 0.54) < 0.011); // one odd reading moves it about 1/12 of the way
});
t('week trend: last 7 days against the 7 before, only with 5 days in each', () => {
  const id = 'a'; let u = null; const d0 = Date.parse('2026-12-01T12:00:00Z');
  for (let d = 0; d < 15; d++) u = P.learn(u, [{ id, kind: 'shopping', city: 'X', fill: d < 7 ? 0.4 : 0.6, total: 100, free: 0, state: 'open', at: d0 + d * 86400_000 }], d0 + d * 86400_000);
  const tr = P.weekTrend(u, id); assert.equal(Math.round(tr.pts), 20); assert.equal(tr.before, 0.4); assert.equal(tr.now, 0.6);
  assert.equal(P.weekTrend({ lots: { id: { d: [40, 40, 40, -1, -1, -1, -1, 60, 60, 60, 60, 60, 60, 60] } } }, 'id'), null);
});
t('estimates: only from 3 or more live car parks of the same kind within 15 km, capacity-weighted', () => {
  const L = (fill, total, lat = 48, kind = 'shopping') => ({ kind, fill, total, free: 0, lat, lng: 9, state: 'open', at: NOW - 60_000 });
  assert.equal(P.estimateFor(48, 9, 'shopping', [L(0.2, 100), L(0.8, 100)], { now: NOW }), null);
  const e = P.estimateFor(48, 9, 'shopping', [L(0.2, 100), L(0.8, 300), L(0.5, 100), L(0.9, 100, 48, 'city'), L(0.9, 100, 49)], { now: NOW });
  assert.equal(e.n, 3); assert.ok(Math.abs(e.fill - 0.62) < 1e-9);
});
t('OpenStreetMap car parks: tied to the nearest big shop within 200 m, never given a count', () => {
  const j = { elements: [
    { type: 'way', id: 1, center: { lat: 48.0, lon: 9.0 }, tags: { amenity: 'parking', capacity: '250' } },
    { type: 'node', id: 2, lat: 48.0005, lon: 9.0005, tags: { shop: 'supermarket', brand: 'Kaufland' } },
    { type: 'way', id: 3, center: { lat: 48.1, lon: 9.1 }, tags: { amenity: 'parking' } },
    { type: 'way', id: 4, center: { lat: 48.2, lon: 9.2 }, tags: { amenity: 'parking', name: 'Parkhaus Hauptbahnhof', parking: 'multi-storey' } },
  ] };
  const r = P.fromOsm(j); assert.equal(r.length, 2);
  assert.deepEqual([r[0].name, r[0].kind, r[0].fill, r[0].state, r[0].total], ['Kaufland car park', 'shopping', null, 'unknown', 250]);
  assert.equal(r[1].kind, 'station');
});
t('areas and hints: measured shopping car parks only, against usual, with the evidence spelled out', () => {
  const id = (i) => `s${i}`; let u = null; const at0 = Date.parse('2026-11-04T14:10:00Z');
  const rows = (fill, at) => [0, 1, 2].map((i) => ({ id: id(i), src: 'x', name: `Galeria ${i}`, city: 'Nuremberg', kind: 'shopping', lat: 49.45, lng: 11.07 + i / 1000, total: 400, free: Math.round(400 * (1 - fill)), fill, state: 'open', at }));
  for (let w = 0; w < 7; w++) u = P.learn(u, rows(0.3, at0 + w * 7 * 86400_000), at0 + w * 7 * 86400_000);
  const now = at0 + 7 * 7 * 86400_000; const live = rows(0.7, now);
  const A = P.areas(live, u, now); assert.equal(A[0].kinds.shopping.n, 3); assert.equal(A[0].kinds.shopping.vs.word, 'much busier than usual');
  const H = P.hints(live, u, now); assert.ok(H.length >= 1); assert.equal(H[0].kind, 'measured'); assert.match(H[0].title, /Nuremberg: much busier than usual/); assert.match(H[0].evidence.join(' '), /3 shopping car parks counted live, 70 % full/);
  assert.equal(P.hints(live.slice(0, 2), u, now).filter((h) => h.id.startsWith('parking:now')).length, 0); // fewer than 3: no town hint
  assert.deepEqual(P.hints(rows(0.7, now), null, now), []); // nothing learned yet: no hint at all
});
t('pack and unpack keep every field and recompute fill', () => {
  const r = P.fromGent(fx('gent.json')); const back = P.unpack({ rows: P.pack(r) });
  assert.equal(back.length, r.length); assert.equal(back[0].name, r[0].name); assert.ok(Math.abs(back[0].fill - r[0].fill) < 1e-9); assert.equal(back[0].at, r[0].at);
});

console.log(`SUMMARY ${ok} / 14`);
