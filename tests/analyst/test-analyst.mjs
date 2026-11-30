// SPDX-License-Identifier: AGPL-3.0-only
// v2.43: the Analyst (analyst.js) reads a plain question and answers from what is loaded; dams (dams.js) from Wikidata.
// v2.44: shipwrecks (shipwrecks.js), oldest / newest / deadliest, and follow-up questions.
import assert from 'node:assert/strict';
import { parseQuestion, answer, sentence, inScope, EXAMPLES, SUBJECTS, valueText } from '../../site/app/js/analyst.js';
import { parseWrecks, yearOf, wreckAge, wreckColour, WRECKS_SPARQL, wrecksUrl } from '../../site/app/js/shipwrecks.js';
import { parseDams, damColour, damWords, DAMS_SPARQL, damsUrl } from '../../site/app/js/dams.js';
import { photoPlan } from '../../site/app/js/photos.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const view = { lat: 0, lng: 0, radiusKm: 500 };
const pk = (layer, d) => ({ lat: d.lat, lng: d.lng, ref: { layer, d } });

t('a question names a subject, a measure, an order and a scope', () => {
  assert.deepEqual(parseQuestion('Fastest planes in view'), { subject: 'aircraft', metric: 'speed', order: 'desc', near: false, count: false, scope: 'view', n: 10 });
  const q = parseQuestion('How many ships within 200 km?'); assert.equal(q.subject, 'ships'); assert.equal(q.count, true); assert.equal(q.scope, 200);
  assert.equal(parseQuestion('ships within 10 miles').scope.toFixed(2), '16.09');
  const d = parseQuestion('deepest earthquakes worldwide'); assert.equal(d.metric, 'depth'); assert.equal(d.scope, 'world');
  assert.equal(parseQuestion('top 3 tallest dams').n, 3); assert.equal(parseQuestion('5 slowest trains').order, 'asc');
  assert.equal(parseQuestion('Nearest cameras').near, true);
  assert.equal(parseQuestion('what is the weather'), null); assert.equal(parseQuestion(''), null);
  // a measure the subject has no figure for falls back to one it has
  assert.equal(parseQuestion('fastest satellites').metric, 'height');
  for (const e of EXAMPLES) assert.ok(parseQuestion(e), e);
});
t('scope: in view is the view radius, a distance is from the middle, worldwide is everything', () => {
  assert.ok(inScope('view', view, 4, 0)); assert.ok(!inScope('view', view, 5, 0)); // 445 km and 556 km
  assert.ok(inScope(600, view, 5, 0)); assert.ok(inScope('world', view, -60, 170));
});
t('the answer ranks by the measure, skips what does not report it, counts each thing once', () => {
  const a1 = { lat: 1, lng: 1, kt: 480, id: 'a1', call: 'BAW1' }; const a2 = { lat: 2, lng: 0, kt: 300, call: 'DLH2' }; const a3 = { lat: 0.5, lng: 0, call: 'X3' }; const far = { lat: 40, lng: 0, kt: 600, call: 'FAR' };
  const picks = [pk('aircraft', a1), pk('aircraft', a2), pk('aircraft', a3), pk('aircraft', far), pk('aircraft', a1)];
  const p = parseQuestion('fastest planes in view'); const a = answer(p, picks, view);
  assert.equal(a.total, 3); assert.equal(a.measured, 2); assert.equal(a.unit, 'km/h');
  assert.deepEqual(a.top.map((r) => r.name), ['BAW1', 'DLH2']); assert.ok(Math.abs(a.top[0].value - 888.96) < 0.01);
  assert.equal(sentence(p, a), '3 planes in view. The fastest is BAW1, 889 km/h.');
  const w = answer(parseQuestion('fastest planes worldwide'), picks, view); assert.equal(w.top[0].name, 'FAR');
  const n = answer(parseQuestion('how many planes'), picks, view); assert.deepEqual(n.top.map((r) => r.name), ['X3', 'BAW1', 'DLH2']);
  assert.equal(sentence(parseQuestion('how many planes'), n), '3 planes in view. The nearest is X3, 56 km away.');
  assert.equal(sentence(p, answer(p, [], view)), '0 planes in view.');
});
t('a moving thing is placed where it is now, not where its pick was drawn', () => {
  const d = { lat: 30, lng: 0, kt: 400, call: 'MOVED' }; const a = answer(parseQuestion('fastest planes'), [{ lat: 0, lng: 0, ref: { layer: 'aircraft', d } }], view);
  assert.equal(a.total, 0);
});
t('every subject names its things and has the measures its words promise', () => {
  assert.equal(SUBJECTS.quakes.name({ properties: { mag: 6.24, place: 'off Chile' } }), 'M6.2 off Chile');
  assert.equal(SUBJECTS.fires.metrics.size[0]([0, 0, 120]), 120);
  assert.equal(SUBJECTS.dams.metrics.height[0]({ height: 305 }), 305);
});

const B = (id, name, lat, lng, h, more = {}) => ({ d: { value: `http://www.wikidata.org/entity/${id}` }, dLabel: { value: name }, coord: { value: `Point(${lng} ${lat})` }, h: { value: String(h) }, ...more });
t('dams: one per item, tallest first, with river, country, year, photo and capacity', () => {
  const j = { results: { bindings: [
    B('Q1', 'Jinping-I Dam', 28.18, 101.63, 305, { riverLabel: { value: 'Yalong River' }, countryLabel: { value: 'China' }, inc: { value: '2013-01-01T00:00:00Z' }, image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Jinping%20I_dam.jpg' }, w: { value: '3600000000' } }),
    B('Q1', 'Jinping-I Dam', 28.18, 101.63, 300),
    B('Q2', 'Hoover Dam', 36.0156, -114.7378, 221.4, { riverLabel: { value: 'Q99' } }),
    B('Q3', 'Q3', 10, 10, 50), B('Q4', 'Low weir', 10, 10, 12), B('Q5', 'Nowhere', 0, 0, 80, { coord: { value: 'bad' } }),
  ] } };
  const ds = parseDams(j); assert.equal(ds.length, 2);
  assert.deepEqual(ds[0], { id: 'Q1', name: 'Jinping-I Dam', lat: 28.18, lng: 101.63, height: 305, river: 'Yalong River', country: 'China', year: 2013, file: 'Jinping I dam.jpg', mw: 3600 });
  assert.equal(ds[1].river, null); assert.equal(ds[1].file, null);
  assert.deepEqual(parseDams(null), []);
});
t('dams: the query asks for normalised heights, and colour and words grow with height', () => {
  assert.match(DAMS_SPARQL, /psn:P2048/); assert.match(damsUrl(), /^https:\/\/query\.wikidata\.org\/sparql\?format=json&query=/);
  assert.notEqual(damColour(30), damColour(300)); assert.equal(damColour(250), damColour(400));
  assert.match(damWords(305), /Eiffel/); assert.match(damWords(221), /Hoover/); assert.match(damWords(35), /10-storey/);
});
t('a card that names its own Commons file leads with that exact photo', () => {
  const plan = photoPlan({ layer: 'dams', d: { name: 'Hoover Dam', lat: 36, lng: -114.7 } }, { title: 'Hoover Dam', photo: { file: 'Hoover Dam 2010.jpg', q: 'Hoover Dam', what: 'This dam' } });
  assert.ok(plan.length >= 2); assert.match(plan[0][1], /titles=File%3AHoover%20Dam%202010\.jpg/); assert.equal(plan[0][3], 'This dam');
  assert.match(plan[1][1], /gsrsearch=%22Hoover%20Dam%22/); assert.equal(plan[1][3], 'This dam'); // then by name, still captioned as the dam
});
const W = (id, name, lat, lng, more = {}) => ({ w: { value: `http://www.wikidata.org/entity/${id}` }, wLabel: { value: name }, coord: { value: `Point(${lng} ${lat})` }, ...more });
t('shipwrecks: one per item, the most lives lost first, the year lost from either date, BC years kept', () => {
  const ds = parseWrecks({ results: { bindings: [
    W('Q1', 'Titanic', 41.73, -49.95, { lost: { value: '1912-04-15T00:00:00Z' }, deaths: { value: '1500' }, depth: { value: '3800' }, countryLabel: { value: 'United Kingdom' }, image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/RMS%20Titanic_3.jpg' }, built: { value: '1911-05-31T00:00:00Z' } }),
    W('Q1', 'Titanic', 41.73, -49.95, { deaths: { value: '1517' } }),
    W('Q2', 'Mary Rose', 50.77, -1.1, { when: { value: '1545-07-19T00:00:00Z' }, deaths: { value: '500' }, countryLabel: { value: 'Q123' } }),
    W('Q3', 'Kyrenia ship', 35.34, 33.32, { lost: { value: '-0300-01-01T00:00:00Z' } }),
    W('Q4', 'Q4', 1, 1), W('Q5', 'Bad', 0, 0, { coord: { value: 'nope' } }),
  ] } });
  assert.deepEqual(ds.map((d) => d.name), ['Titanic', 'Mary Rose', 'Kyrenia ship']);
  assert.deepEqual(ds[0], { id: 'Q1', name: 'Titanic', lat: 41.73, lng: -49.95, year: 1912, built: 1911, deaths: 1517, depth: 3800, country: 'United Kingdom', file: 'RMS Titanic 3.jpg' });
  assert.equal(ds[1].year, 1545); assert.equal(ds[1].country, null); assert.equal(ds[2].year, -300);
  assert.equal(yearOf('-0480-01-01T00:00:00Z'), -480); assert.equal(yearOf(null), null);
  assert.equal(wreckAge(1912, 2026), '114 years ago'); assert.equal(wreckAge(-300, 2026), '300 BC, about 2,326 years ago'); assert.equal(wreckAge(null), null);
  assert.notEqual(wreckColour(2000), wreckColour(1500)); assert.match(WRECKS_SPARQL, /Q852190/); assert.match(wrecksUrl(), /^https:\/\/query\.wikidata\.org\/sparql/);
});
t('oldest, newest and deadliest, shown as years and lives; "which of those" asks the last answer again', () => {
  const p = parseQuestion('oldest shipwrecks worldwide'); assert.equal(p.subject, 'shipwrecks'); assert.equal(p.metric, 'age'); assert.equal(p.order, 'asc');
  assert.equal(parseQuestion('sunken ships nearby').subject, 'shipwrecks'); assert.equal(parseQuestion('sunken ships nearby').near, true);
  assert.equal(parseQuestion('deadliest shipwrecks').metric, 'deaths'); assert.equal(parseQuestion('newest dams').order, 'desc');
  assert.equal(valueText(-300, 'year'), '300 BC'); assert.equal(valueText(1912, 'year'), '1912'); assert.equal(valueText(1517, 'lives lost'), '1,517 lives lost');
  const wrecks = [{ name: 'Titanic', lat: 41.7, lng: -49.9, year: 1912, deaths: 1517 }, { name: 'Mary Rose', lat: 50.8, lng: -1.1, year: 1545, deaths: 500 }, { name: 'Kyrenia', lat: 35.3, lng: 33.3, year: -300 }];
  const picks = wrecks.map((d) => pk('shipwrecks', d)); const v = { lat: 50, lng: 0, radiusKm: 300 };
  const a = answer(p, picks, v); assert.equal(sentence(p, a), '3 shipwrecks loaded worldwide. The oldest is Kyrenia, 300 BC.');
  const d = parseQuestion('deadliest shipwrecks worldwide'); const ad = answer(d, picks, v); assert.equal(sentence(d, ad), '3 shipwrecks loaded worldwide. The deadliest is Titanic, 1,517 lives lost.');
  const f = parseQuestion('which of those is closest?', d); assert.equal(f.followUp, true); assert.equal(f.subject, 'shipwrecks'); assert.equal(f.near, true);
  const af = answer(f, ad.all.slice(0, 2), v); assert.equal(sentence(f, af), '2 shipwrecks in the last answer. The nearest is Mary Rose, 118 km away.');
  assert.equal(parseQuestion('which of those is closest?'), null); // nothing asked before
});
console.log(`SUMMARY ${ok} / 10`);
