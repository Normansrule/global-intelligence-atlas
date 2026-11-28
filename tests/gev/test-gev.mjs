// SPDX-License-Identifier: AGPL-3.0-only
// v2.41 (after God's Eye View): radio stations and the tuner, routes in words, areas on the sphere, GeoJSON both ways,
// transit and bike-share feeds, what is in view, contacts, and real photos.
import assert from 'node:assert/strict';
import {
  slimStations, genreOf, tunerStations, tunerIndex, dialMHz, routeUrl, stepText, parseRoute, alongLine, ringAreaKm2, pathKm,
  toGeoJSON, fromGeoJSON, shapeFacts, parseMbta, mbtaMode, parseUmo, remember, joinGbfs, bikeColour, nearestBikes, bikeUrls,
  facing, contacts, tagOf, distKm,
} from '../../site/app/js/gev.js';
import { parsePlanespotters, parseCommons, photosHtml, commonsNearUrl, planespottersUrl } from '../../site/app/js/photos.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };

t('stations: only HTTPS streams with a real position, no repeats', () => {
  const s = slimStations([
    { stationuuid: 'a', name: 'BBC World Service', url_resolved: 'https://stream.live/bbc', geo_lat: 51.5, geo_long: -0.12, tags: 'news,talk', country: 'United Kingdom', clickcount: 900 },
    { stationuuid: 'a', name: 'dup', url_resolved: 'https://x', geo_lat: 1, geo_long: 1 },
    { stationuuid: 'b', name: 'Plain http', url_resolved: 'http://insecure', geo_lat: 10, geo_long: 10 },
    { stationuuid: 'c', name: 'Null island', url_resolved: 'https://n', geo_lat: 0, geo_long: 0 },
    { stationuuid: 'd', name: 'No place', url_resolved: 'https://n', geo_lat: null, geo_long: null },
  ]);
  assert.equal(s.length, 1); assert.equal(s[0].name, 'BBC World Service'); assert.deepEqual(s[0].tags, ['news', 'talk']);
  assert.equal(genreOf(s[0]), 'news'); assert.equal(genreOf({ tags: ['classical'] }), 'classical'); assert.equal(genreOf({ tags: [] }), 'radio');
});
t('the tuner runs west to east through the nearest stations, and the needle lands on one', () => {
  const st = [[0, 10], [0, -5], [0, 3], [0, 170], [1, 0]].map(([lat, lng], i) => ({ id: String(i), lat, lng }));
  const tu = tunerStations(st, 0, 0, 4);
  assert.deepEqual(tu.map((s) => s.lng), [-5, 0, 3, 10]); // the far one (170°) is not among the 4 nearest
  assert.equal(tunerIndex(0, 4), 0); assert.equal(tunerIndex(1, 4), 3); assert.equal(tunerIndex(0.5, 4), 2); assert.equal(tunerIndex(0.5, 0), -1);
  assert.equal(dialMHz(0, 5), '87.5'); assert.equal(dialMHz(4, 5), '108.0');
});
t('routes: OSRM URL, steps in plain words, and no route said plainly', () => {
  assert.match(routeUrl('foot', [52.5, 13.4], [52.6, 13.5]), /routed-foot\/route\/v1\/driving\/13\.400000,52\.500000;13\.500000,52\.600000\?overview=full&geometries=geojson&steps=true/);
  assert.equal(stepText({ name: 'Unter den Linden', maneuver: { type: 'turn', modifier: 'left' } }), 'Turn left onto Unter den Linden');
  assert.equal(stepText({ name: '', maneuver: { type: 'roundabout', exit: 2 } }), 'At the roundabout take exit 2');
  assert.equal(stepText({ name: 'Main St', maneuver: { type: 'depart', bearing_after: 90 } }), 'Start on Main St heading east');
  assert.equal(stepText({ maneuver: { type: 'arrive', modifier: 'right' } }), 'Arrive (on the right)');
  const r = parseRoute({ code: 'Ok', routes: [{ distance: 2500, duration: 600, geometry: { coordinates: [[13.4, 52.5], [13.41, 52.51]] }, legs: [{ steps: [{ distance: 2500, duration: 600, name: 'A', maneuver: { type: 'depart', location: [13.4, 52.5] } }] }] }] });
  assert.equal(r.km, 2.5); assert.deepEqual(r.pts[0], [52.5, 13.4]); assert.equal(r.steps[0].lat, 52.5);
  assert.throws(() => parseRoute({ code: 'NoRoute' }), /no road or path/);
});
t('flying along a line: evenly spaced points with a heading', () => {
  const a = alongLine([[0, 0], [0, 1], [1, 1]], 21);
  assert.equal(a.length, 21); assert.ok(Math.abs(a[10].lng - 1) < 0.01 && Math.abs(a[10].lat) < 0.01);
  assert.ok(Math.abs(a[2].hdg - 90) < 0.5); assert.ok(a[18].hdg < 1 || a[18].hdg > 359);
});
t('areas and lengths on the sphere', () => {
  const sq = [[0, 0], [0, 1], [1, 1], [1, 0]]; // about 111 km × 111 km at the equator
  assert.ok(Math.abs(ringAreaKm2(sq) - 12364) < 60, ringAreaKm2(sq));
  assert.ok(Math.abs(pathKm([[0, 0], [0, 1]]) - 111.2) < 0.3);
  assert.match(shapeFacts({ kind: 'area', pts: sq }), /km² · edge 44\d km/);
});
t('GeoJSON out (anticlockwise rings, [lng, lat]) and back in', () => {
  const shapes = [{ id: '1', kind: 'area', name: 'Box', color: '#ffcf6b', pts: [[0, 0], [1, 0], [1, 1], [0, 1]] }, { id: '2', kind: 'pin', name: 'P', color: '#5fe3ff', pts: [[51.5, -0.1]] }];
  const gj = toGeoJSON(shapes);
  const ring = gj.features[0].geometry.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]); assert.deepEqual(gj.features[1].geometry.coordinates, [-0.1, 51.5]);
  let s = 0; for (let i = 1; i < ring.length; i++) s += (ring[i][0] - ring[i - 1][0]) * (ring[i][1] + ring[i - 1][1]); assert.ok(s < 0, 'anticlockwise');
  const back = fromGeoJSON(gj, 7);
  assert.equal(back.length, 2); assert.equal(back[0].kind, 'area'); assert.equal(back[0].pts.length, 4); assert.equal(back[1].name, 'P');
  assert.equal(fromGeoJSON({ type: 'Point', coordinates: [500, 0] }).length, 0); // nonsense is skipped
});
t('transit: MBTA and Umo feeds in one shape, trails remembered', () => {
  const m = parseMbta({ data: [{ id: 'y1', attributes: { latitude: 42.35, longitude: -71.06, bearing: 90, current_status: 'IN_TRANSIT_TO', label: '1234', speed: 10, updated_at: '2026-11-28T06:00:00Z' }, relationships: { route: { data: { id: 'Green-B' } } } }] });
  assert.equal(m[0].mode, 'tram'); assert.equal(m[0].kmh, 36); assert.equal(m[0].status, 'in transit to');
  assert.equal(mbtaMode('Red'), 'subway'); assert.equal(mbtaMode('CR-Worcester'), 'rail'); assert.equal(mbtaMode('Boat-F1'), 'ferry'); assert.equal(mbtaMode('39'), 'bus');
  const u = parseUmo({ vehicle: [{ id: '4401', routeTag: '504', lat: '43.65', lon: '-79.38', heading: '270', secsSinceReport: '10', speedKmHr: '12' }, { id: 'x', lat: '0', lon: '0' }] }, 'ttc', 1e12);
  assert.equal(u.length, 1); assert.equal(u[0].mode, 'tram'); assert.equal(u[0].at, 1e12 - 10000);
  const h = new Map(); remember(h, [{ id: 'a', lat: 1, lng: 1 }]); remember(h, [{ id: 'a', lat: 1, lng: 1.1 }, { id: 'b', lat: 0, lng: 0 }]); remember(h, [{ id: 'a', lat: 1, lng: 1.2 }]);
  assert.equal(h.get('a').length, 3); assert.ok(!h.has('b'));
});
t('bike share: GBFS joined, coloured, nearest system', () => {
  const s = joinGbfs({ data: { stations: [{ station_id: 1, name: 'W 52 St', lat: 40.76, lon: -73.98, capacity: 30 }] } }, { data: { stations: [{ station_id: '1', num_bikes_available: 2, num_docks_available: 27, num_ebikes_available: 1, is_renting: 1, last_reported: 1764300000 }] } });
  assert.equal(s[0].bikes, 2); assert.equal(s[0].ebikes, 1); assert.equal(bikeColour(s[0]), '#ffcf6b'); assert.equal(bikeColour({ ...s[0], bikes: 0 }), '#ff6b5e');
  assert.equal(nearestBikes(48.85, 2.3).id, 'par'); assert.match(bikeUrls('nyc').status, /gbfs\.lyft\.com\/gbfs\/2\.3\/bkn\/en\/station_status\.json$/);
});
t('detection: only what faces the camera; contacts nearest first', () => {
  assert.ok(facing(0, 0, 2, 0, 50)); assert.ok(!facing(0, 0, 2, 0, 120)); assert.ok(!facing(0, 0, 0.05, 0, 20));
  const picks = [{ lat: 0, lng: 1, ref: { layer: 'aircraft', d: { call: 'BAW1' } } }, { lat: 0, lng: 0.2, ref: { layer: 'ships', d: { name: 'EVER GIVEN' } } }, { lat: 0, lng: 9, ref: { layer: 'aircraft', d: {} } }];
  const c = contacts(picks, 0, 0, 250);
  assert.equal(c.length, 2); assert.equal(tagOf(c[0].ref.layer, c[0].ref.d), 'EVER GIVEN'); assert.ok(Math.abs(c[1].brg - 90) < 1);
  assert.ok(Math.abs(distKm(0, 0, 0, 1) - 111.2) < 0.3);
});
t('real photos: Planespotters and Commons answers, credited; maps and logos skipped', () => {
  assert.equal(planespottersUrl('ABC123'), 'https://api.planespotters.net/pub/photos/hex/abc123');
  assert.match(commonsNearUrl(51.5, -0.12), /generator=geosearch&ggscoord=51\.50000%7C-0\.12000/);
  const p = parsePlanespotters({ photos: [{ thumbnail_large: { src: 'https://t.plnspttrs.net/x.jpg' }, link: 'https://www.planespotters.net/photo/1', photographer: 'Jane Doe' }] });
  assert.equal(p[0].by, 'Jane Doe');
  const c = parseCommons({ query: { pages: { 1: { index: 2, title: 'File:Big Ben.jpg', imageinfo: [{ url: 'https://u/Big_Ben.jpg', thumburl: 'https://u/640px-Big_Ben.jpg', descriptionurl: 'https://c/File:Big_Ben.jpg', extmetadata: { Artist: { value: '<a href="x">Alice</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }, 2: { index: 1, title: 'File:London locator map.png', imageinfo: [{ url: 'https://u/map.png' }] }, 3: { index: 3, title: 'File:Icon.svg', imageinfo: [{ url: 'https://u/i.svg' }] } } } });
  assert.equal(c.length, 1); assert.equal(c[0].by, 'Alice'); assert.equal(c[0].licence, 'CC BY-SA 4.0');
  assert.match(photosHtml(c, 'Photos taken nearby'), /Alice · CC BY-SA 4\.0/); assert.equal(photosHtml([]), '');
});
console.log(`${ok} / 10 passed`);
