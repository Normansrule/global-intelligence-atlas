// SPDX-License-Identifier: AGPL-3.0-only
// v2.72 drop in: the arithmetic and parsing in site/app/js/svmath.js. Run: node tests/sv272/test-svmath.mjs
import * as m from '../../site/app/js/svmath.js';
let pass = 0; let n = 0;
const check = (name, ok, info = '') => { n++; if (ok) pass++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const near = (a, b, e = 0.5) => Math.abs(a - b) <= e;
const o = { lat: 48.86, lng: 2.3 };

// ---- geometry
const p100 = m.fromXY(o, 100, 0); const q = m.fromXY(o, 0, 50);
check('100 m east is 100 m away, bearing 90', near(m.distM(o, p100), 100, 0.01) && near(m.bearing(o, p100), 90, 0.01));
check('50 m north is bearing 0; toXY undoes fromXY', near(m.bearing(o, q), 0, 0.01) && near(m.toXY(o, q.lat, q.lng)[1], 50, 0.001));
check('angleDiff wraps round north', m.angleDiff(350, 10) === 20 && m.angleDiff(10, 350) === 20 && m.angleDiff(0, 180) === 180);
check('compass words', m.compass(0) === 'north' && m.compass(44) === 'north-east' && m.compass(-90) === 'west' && m.compass(359) === 'north');
const bb = m.bboxAround(o, 100);
check('a box of 100 m round a point is [west, south, east, north]', bb[0] < o.lng && bb[2] > o.lng && bb[1] < o.lat && bb[3] > o.lat && near(m.distM(o, { lat: bb[3], lng: o.lng }), 100, 0.1));

// ---- Panoramax, in the shape api.panoramax.xyz answered with on 2026-12-19
const feat = (id, lng, lat, extra = {}, props = {}) => ({ id, collection: 'seq1', geometry: { type: 'Point', coordinates: [lng, lat] }, providers: [{ name: 'Cyril5C', roles: ['producer'] }],
  assets: { hd: { href: `https://s.example/${id}/hd.jpg` }, sd: { href: `https://s.example/${id}/sd.jpg` }, thumb: { href: `https://s.example/${id}/thumb.jpg` } },
  links: [{ rel: 'self', href: `https://api.panoramax.xyz/api/collections/seq1/items/${id}` }, { rel: 'next', id: 'n1', href: 'https://api.panoramax.xyz/api/collections/seq1/items/n1', geometry: { type: 'Point', coordinates: [lng + 0.0001, lat] } }],
  properties: { license: 'CC-BY-SA-4.0', datetime: '2024-09-15T17:03:59+00:00', 'view:azimuth': 55, 'pers:pitch': 3.9, 'geovisio:producer': 'someone@example.org', 'pers:interior_orientation': { field_of_view: 360, sensor_array_dimensions: [5760, 2880] }, ...props }, ...extra });
const px = m.parsePanoramax({ features: [feat('a', 2.3, 48.86), feat('b', 2.3001, 48.86, {}, { 'pers:interior_orientation': { field_of_view: 76 }, license: 'etalab-2.0', 'view:azimuth': undefined }),
  feat('c', 2.3002, 48.86, { providers: [] }, { 'pers:interior_orientation': { sensor_array_dimensions: [4000, 2000] } }), { id: 'bad', geometry: null, assets: {} }, feat('d', 2.3, 48.86, { assets: { sd: { href: 'http://insecure.example/x.jpg' } } })] });
check('Panoramax: three usable pictures, the one without a position and the one over plain http dropped', px.length === 3 + 0 && px.map((p) => p.id).join() === 'a,b,c', px.map((p) => p.id));
check('…a field of view of 360 is a panorama, 76 is a photo, 2:1 pixels with no field of view is a panorama', px[0].pano && !px[1].pano && px[2].pano && px[1].fov === 76);
check('…heading from view:azimuth, null when missing', px[0].heading === 55 && px[1].heading === null);
check('…licence in words, author from providers, never an e-mail address', px[0].licence === 'CC BY-SA 4.0' && px[1].licence === 'Licence Ouverte 2.0 (Etalab)' && px[0].by === 'Cyril5C' && px[2].by === '', [px[0].by, px[2].by]);
check('…next link kept with its place; a page link to the picture', px[0].next?.id === 'n1' && near(px[0].next.lng, 2.3001, 1e-6) && px[0].prev === null && px[0].page.includes('pic=a') && px[0].page.includes('seq=seq1'));

// ---- Mapillary
const ml = m.parseMapillary({ data: [{ id: 1, computed_geometry: { coordinates: [2.3, 48.86] }, compass_angle: 12, computed_compass_angle: 14, is_pano: true, captured_at: 1717236000000, thumb_2048_url: 'https://m.example/1.jpg', creator: { username: 'u' } }, { id: 2, geometry: { coordinates: [2.3, 48.86] } }] });
check('Mapillary: the computed heading and place win, a picture with no image link is dropped', ml.length === 1 && ml[0].heading === 14 && ml[0].pano && ml[0].by === 'u' && ml[0].date.startsWith('2024-06-01') && ml[0].licence === 'CC BY-SA 4.0', ml);

// ---- Commons
check('heading from {{Location|…|heading:320.1}}', near(m.headingFromWikitext('{{Location|48.858219|2.294486|heading:320.109009}}'), 320.1, 0.01));
check('…from a compass word, from {{Location dec}}, with other parameters first', m.headingFromWikitext('{{Location dec|48.8|2.2|region:FR_heading:SW}}') === 225 && m.headingFromWikitext('{{location|48|51|29|N|2|17|40|E|type:camera_heading:90}}') === 90);
check('…none when the page does not say, and never from an {{Object location}}', m.headingFromWikitext('{{Location|48.8|2.2}}') === null && m.headingFromWikitext('{{Object location|48.8|2.2|heading:10}}') === null && m.headingFromWikitext('') === null);
const page = (id, title, coords, text, mime = 'image/jpeg') => [id, { pageid: id, title, coordinates: coords, revisions: [{ slots: { main: { '*': text } } }], imageinfo: [{ mime, thumburl: `https://t.example/${id}.jpg`, thumbwidth: 1024, thumbheight: 512, descriptionurl: `https://commons.wikimedia.org/wiki/${id}`, extmetadata: { Artist: { value: '<a href="x">Ann &amp; Bo</a>' }, LicenseShortName: { value: 'CC BY 4.0' }, ObjectName: { value: 'A view' }, DateTimeOriginal: { value: '2010-06-27 21:16' } } }] }];
const cam = { lat: 48.86, lon: 2.3, type: 'camera', primary: '' };
const cj = { query: { pages: Object.fromEntries([
  page(1, 'File:One.jpg', [cam], '{{Location|48.86|2.3|heading:120}}'),
  page(2, 'File:Two.jpg', [cam, { lat: 48.8609, lon: 2.3, type: 'landmark' }], ''),
  page(3, 'File:Three.jpg', [{ lat: 48.8601, lon: 2.3002, primary: '' }], ''),
  page(4, 'File:Map of the town.svg', [cam], '', 'image/svg+xml'), page(5, 'File:Bells.ogg', [cam], '', 'application/ogg'), page(6, 'File:Street plan 1900.jpg', [cam], ''), page(7, 'File:No place.jpg', [], ''),
]) } };
const cm = m.parseCommons(cj);
check('Commons: photos only (no map, sound, plan or file without a place)', cm.map((p) => p.id).sort().join() === '1,2,3', cm.map((p) => p.title));
const c1 = cm.find((p) => p.id === '1'); const c2 = cm.find((p) => p.id === '2'); const c3 = cm.find((p) => p.id === '3');
check('…heading from the file page; else towards the place the photo shows; else unknown', c1.heading === 120 && c1.headingFrom === 'camera' && near(c2.heading, 0, 0.1) && c2.headingFrom === 'object' && c3.heading === null);
check('…credit without markup, licence, date, shape', c1.by === 'Ann & Bo' && c1.licence === 'CC BY 4.0' && c1.date === '2010-06-27' && c1.aspect === 2 && c1.page.startsWith('https://commons.wikimedia.org/'));
const g = m.guessHeadings([{ id: 'x', lat: 48.86, lng: 2.3, heading: null }, { id: 'y', ...m.fromXY(o, 0, 60), heading: 10 }, { id: 'z', ...m.fromXY(o, 0, 80), heading: 20 }]);
check('a photo that does not say where it faced is turned towards the others, and marked as a guess', near(g[0].heading, 0, 0.5) && g[0].headingFrom === 'guess' && g[1].heading === 10 && !g[1].headingFrom);
check('…a lone photo faces north rather than nowhere', m.guessHeadings([{ id: 'x', lat: 1, lng: 1, heading: null }])[0].heading === 0);

// ---- walking
const P = (id, x, y, more = {}) => ({ id, src: 'panoramax', ...m.fromXY(o, x, y), pano: true, ...more });
const street = [P('p0', 0, 0), P('p1', 10, 0), P('p2', 20, 0), P('p3', 30, 0), P('s0', 20, 10), P('far', 300, 0), P('dup', 0.5, 0)];
check('the nearest picture to a point; a panorama beats a slightly nearer photo', m.nearest(street, m.fromXY(o, 11, 1)).id === 'p1' && m.nearest([P('flat', 0, 3, { pano: false }), P('pan', 0, 8)], o).id === 'pan' && m.nearest([], o) === null);
const st = m.neighbours(street, street[2]);
check('from the third picture you can go east, west and north, to the nearest picture each way', st.map((s) => s.pic.id).join() === 's0,p3,p1' && near(st[1].bearing, 90, 0.1) && near(st[1].dist, 10, 0.1) && st[1].words === '10 m east', st.map((s) => [s.pic.id, Math.round(s.bearing)]));
check('…not to one half a metre away, nor 300 m away', !m.neighbours(street, street[0]).some((s) => s.pic.id === 'dup' || s.pic.id === 'far'));
const withNext = { ...street[3], next: { id: 'nx', href: 'https://api.panoramax.xyz/x', ...m.fromXY(o, 75, 0) } };
const sn = m.neighbours(street, withNext);
check('the next picture of the sequence is offered even when it has not been loaded (a stub), up to 80 m on', sn.some((s) => s.pic.id === 'nx' && s.pic.stub && near(s.dist, 45, 0.5)), sn.map((s) => s.pic.id));
check('the step ahead is the one nearest the way you look, within 60 degrees', m.stepAhead(st, 80).pic.id === 'p3' && m.stepAhead(st, 300).pic.id === 'p1' && m.stepAhead(st, 180) === null);

// ---- the photo view
const laid = m.layoutPhotos([{ id: 'a', ...m.fromXY(o, 30, 0), heading: 90, aspect: 2 }, { id: 'b', ...m.fromXY(o, 0, 10), heading: 0 }, { id: 'c', ...m.fromXY(o, 900, 0), heading: 0 }], o);
check('photos stand where they were taken, nearest first, the far one left out', laid.map((p) => p.id).join() === 'b,a' && near(laid[1].cx, 30, 0.01) && near(laid[1].cy, 0, 0.01));
check('…each frame 9 m in front of its camera, the way it faced, shaped like the photo', near(laid[1].x, 39, 0.01) && near(laid[1].y, 0, 0.01) && near(laid[0].y, 19, 0.01) && laid[1].w / laid[1].h === 2 && near(laid[0].w / laid[0].h, 4 / 3, 0.001));
const ring = m.layoutPhotos([0, 60, 120, 180, 240, 300].map((h, i) => ({ id: `r${i}`, ...m.fromXY(o, 10 * i, 0), heading: h })), o);
const r0 = ring.find((p) => p.id === 'r0');
check('turning right goes to the photo turned a little further right, left to the one turned left', m.turnTo(ring, r0, 1).id === 'r1' && m.turnTo(ring, r0, -1).id === 'r5' && m.turnTo([r0], r0, 1) === null);

const pc = m.photoCentre([...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ x: 100 + i, y: 50 })), { x: 900, y: 900 }]);
check('the photo view looks at the middle of the photos, not at one stray photo far away', near(pc.x, 104, 1) && pc.y === 50 && pc.dist >= 60 && pc.dist < 200 && m.photoCentre([]).dist === 170, pc);
const crowd = m.neighbours([P('a', 0, 0), P('near', 0, 8), P('behind', 12, 28)], P('a', 0, 0));
check('a far picture straight behind a near one is reached through the near one', crowd.map((s) => s.pic.id).join() === 'near', crowd.map((s) => s.pic.id));

// ---- words
check('dates and ages in words', m.dateWords('2024-09-15T17:03:59+00:00') === '15 September 2024' && m.dateWords('') === '' && m.dateWords('nonsense') === '' && m.ageWords('2023-01-01', new Date('2026-12-20')) === '3 years ago' && m.ageWords('2026-06-01', new Date('2026-12-20')) === 'in the last year');
check('the search widens from the street to the town', m.RADII.join() === '40,150,600,2500');

console.log(`SUMMARY ${pass} / ${n}`);
process.exit(pass === n ? 0 : 1);
