// SPDX-License-Identifier: AGPL-3.0-only
// v2.42: Track anything, Global context, the Scene director (trackmath.js) and the wider real-photo search (photos.js).
import assert from 'node:assert/strict';
import { idOf, findLive, pushTrail, motion, readout, nearestCamera, contextPlan, CONTEXT_LAYERS, encodeScene, decodeScene, sceneSeconds, between, easeInOut, MAX_SHOTS } from '../../site/app/js/trackmath.js';
import { photoPlan, placeOf } from '../../site/app/js/photos.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };

t('one thing keeps one key across refreshes, and is found again in a new pick list', () => {
  assert.equal(idOf({ id: 'abc123', name: 'X' }), 'id:abc123'); assert.equal(idOf({ mmsi: 235000000 }), 'mmsi:235000000');
  assert.equal(idOf({ norad: 25544, name: 'ISS' }), 'norad:25544'); assert.equal(idOf({ name: 'Etna' }), 'name:Etna'); assert.equal(idOf({}), null);
  const picks = [{ lat: 1, lng: 1, ref: { layer: 'ships', d: { mmsi: 1 } } }, { lat: 2, lng: 3, ref: { layer: 'ships', d: { mmsi: 2, sog: 10 } } }];
  assert.equal(findLive(picks, 'mmsi:2').lng, 3); assert.equal(findLive(picks, 'mmsi:9'), null); assert.equal(findLive(null, 'mmsi:2'), null);
});
t('the trail skips repeats, keeps the newest, and gives speed and heading', () => {
  const tr = []; pushTrail(tr, 0, 0, 0); pushTrail(tr, 0, 0.00001, 500); assert.equal(tr.length, 1);
  pushTrail(tr, 0, 0.1, 60_000); // 11.1 km east in a minute
  const m = motion(tr); assert.ok(Math.abs(m.kmh - 667) < 3, m.kmh); assert.ok(Math.abs(m.hdg - 90) < 0.5);
  for (let i = 0; i < 80; i++) pushTrail(tr, i, 0, i * 1000, 60); assert.equal(tr.length, 60);
  assert.equal(motion([{ lat: 0, lng: 0, t: 0 }]), null);
});
t('the readout says what the feed says, else what the trail shows', () => {
  const r = Object.fromEntries(readout({ altFt: 37000, kt: 450, trk: 92 }, 51.47, -0.45));
  assert.equal(r.ALT, '37,000 ft'); assert.equal(r.SPD, '833 km/h'); assert.equal(r.HDG, '092°'); assert.equal(r.POS, '51.470N 0.450W');
  const s = Object.fromEntries(readout({ altKm: 420 }, 0, 0, [{ lat: 0, lng: 0, t: 0 }, { lat: 0, lng: 1, t: 15_000 }]));
  assert.equal(s.ALT, '420 km'); assert.ok(/^26,\d{3} km\/h$/.test(s.SPD), s.SPD); assert.equal(s.HDG, '090°');
  assert.equal(Object.fromEntries(readout({ ground: true, altFt: 0 }, 0, 0)).ALT, 'on the ground');
});
t('the nearest live camera within 50 km, never one without a picture', () => {
  const cams = [{ name: 'far', lat: 1, lng: 0, img: 'a' }, { name: 'near', lat: 0.1, lng: 0, img: 'b' }, { name: 'blind', lat: 0.01, lng: 0 }];
  const n = nearestCamera(cams, 0, 0); assert.equal(n.cam.name, 'near'); assert.ok(Math.abs(n.km - 11.1) < 0.1);
  assert.equal(nearestCamera(cams, 10, 10), null);
});
t('global context adds only what is off, so leaving takes off only those', () => {
  assert.deepEqual(contextPlan(['aircraft', 'borders'], ['borders', 'aircraft', 'ships', 'quakes'], ['borders', 'aircraft', 'ships', 'quakes']), ['ships', 'quakes']);
  assert.deepEqual(contextPlan([], ['ships', 'nosuch'], ['ships']), ['ships']);
  assert.ok(CONTEXT_LAYERS.includes('aircraft') && CONTEXT_LAYERS.includes('satellites'));
});
t('a tour survives a link: shots in, shots out, nonsense dropped', () => {
  const shots = [{ lat: 48.8584, lng: 2.2945, alt: 0.01, sec: 1 }, { lat: 40.6892, lng: -74.0445, alt: 0.02, sec: 6 }];
  const text = encodeScene(shots); assert.equal(text, '48.8584,2.2945,0.01,1;40.6892,-74.0445,0.02,6');
  assert.deepEqual(decodeScene(text), shots);
  assert.deepEqual(decodeScene('91,0,1,1;0,0,0,1;x;10,10,1,99'), [{ lat: 10, lng: 10, alt: 1, sec: 30 }]);
  assert.equal(decodeScene(Array(60).fill('1,1,1,1').join(';')).length, MAX_SHOTS); assert.equal(sceneSeconds(shots), 6);
});
t('the camera between shots eases, goes the short way round the date line and rises on long hops', () => {
  assert.equal(easeInOut(0), 0); assert.equal(easeInOut(1), 1); assert.equal(easeInOut(0.5), 0.5);
  const a = { lat: 0, lng: 170, alt: 0.1 }; const b = { lat: 0, lng: -170, alt: 0.1 };
  const mid = between(a, b, 0.5); assert.ok(Math.abs(Math.abs(mid.lng) - 180) < 1e-6, mid.lng);
  const far = between({ lat: 48.8, lng: 2.3, alt: 0.01 }, { lat: 40.7, lng: -74, alt: 0.01 }, 0.5); assert.ok(far.alt > 0.5, far.alt);
  const end = between(a, b, 1); assert.equal(end.lng, -170); assert.ok(Math.abs(end.alt - 0.1) < 1e-9);
});
t('real photos: exact thing first, then by name, then the same type said so, then nearby', () => {
  const plane = photoPlan({ layer: 'aircraft', d: { id: '4ca1d3', lat: 53, lng: -6 } }, { photo: { type: 'Boeing 737-800' } });
  assert.deepEqual(plane.map((x) => x[3]), ['This aircraft', 'Same type (Boeing 737-800), not this aircraft']);
  assert.match(plane[1][1], /gsrsearch=%22Boeing%20737-800%22%20aircraft/);
  const ship = photoPlan({ layer: 'ships', d: { lat: 1, lng: 1 } }, { photo: { imo: 9811000, name: 'EVER GIVEN', kind: 'Cargo ship' } });
  assert.deepEqual(ship.map((x) => x[3]), ['This ship', 'A ship of this name', 'A cargo ship like it, not this ship', 'Photos taken nearby']);
  assert.deepEqual(photoPlan({ layer: 'satellites', d: { lat: 1, lng: 1 } }, { title: 'Hubble Space Telescope' }).map((x) => x[3]), ['This spacecraft']);
  assert.deepEqual(photoPlan({ layer: 'launches', d: {} }, { title: 'Falcon 9 Block 5 | Starlink 12-3' }).map((x) => x[1].includes('%22Falcon%209%20Block%205%22')), [true]);
  assert.deepEqual(photoPlan({ layer: 'landmarks', d: { lat: 48.8584, lng: 2.2945 } }, { title: 'Eiffel Tower' }).map((x) => x[3]), ['This place', 'Photos taken nearby']);
  assert.equal(photoPlan({ layer: 'quakes', d: {} }, { title: 'M6.8 Off the east coast', probe: [undefined, undefined] }).length, 0);
  assert.deepEqual(placeOf({ probe: { lat: 1, lng: 2 } }), [1, 2]); assert.equal(placeOf({}, { lat: null, lng: 1 }), null);
});
console.log(`${ok} / 8 passed`);
