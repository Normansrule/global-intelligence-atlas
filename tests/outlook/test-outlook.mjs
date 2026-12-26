// SPDX-License-Identifier: AGPL-3.0-only
// v2.85 the Outlook's forecast readers (site/app/js/outlook.js): each source's published format, where a question is,
// what kind it is, the aftershock formula, and the rules that keep odds honest (no made-up chances, no noise).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as O from '../../site/app/js/outlook.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const idx = O.placeIndex(JSON.parse(readFileSync(new URL('../../site/app/data/country-facts.json', import.meta.url))).rows);
const NOW = Date.parse('2026-12-23T20:00:00Z');

t('places: the first country named, longest names first, demonyms and everyday names', () => {
  assert.equal(O.placeOf('Will Russia and Ukraine sign a ceasefire?', idx).country, 'Russia');
  assert.equal(O.placeOf('Fighting in South Sudan', idx).cc, 'SS');
  assert.equal(O.placeOf('Will the Fed cut rates in March?', idx).cc, 'US');
  assert.equal(O.placeOf('Iranian oil exports', idx).cc, 'IR');
  assert.equal(O.placeOf('Will Gaza see a truce?', idx).cc, 'PS');
  assert.equal(O.placeOf('Who will win the World Cup?', idx), null);
  assert.equal(O.placeOfA3('NGA', idx).country, 'Nigeria');
});
t('kinds: conflict before politics, economy, hazards, space; sport and coins left out', () => {
  assert.equal(O.categorize('Israel strikes Iran by March?'), 'conflict');
  assert.equal(O.categorize('Will Macron resign?'), 'politics');
  assert.equal(O.categorize('US recession in 2027?'), 'economy');
  assert.equal(O.categorize('Category 5 hurricane landfall in 2027?'), 'hazards');
  assert.equal(O.categorize('Starship reaches orbit?'), 'space');
  assert.ok(O.isNoise('Will Bitcoin hit $200k?')); assert.ok(O.isNoise('NBA Finals winner')); assert.ok(!O.isNoise('Will China blockade Taiwan?'));
});
t('Polymarket: Yes price from JSON-string outcomes, two likeliest answers of a many-market event, small and noisy markets out', () => {
  const ev = [
    { title: 'Russia x Ukraine ceasefire in 2027?', slug: 'ru-ua-2027', volume: 3.2e6, endDate: '2027-12-31T00:00:00Z', markets: [{ id: 'm1', question: 'Russia x Ukraine ceasefire in 2027?', outcomes: '["Yes","No"]', outcomePrices: '["0.31","0.69"]', volumeNum: 3.2e6, active: true, closed: false }] },
    { title: 'Next Prime Minister of Japan', slug: 'jp-pm', volume: 900000, markets: [
      { id: 'a', groupItemTitle: 'Taro', question: 'Taro?', outcomes: '["Yes","No"]', outcomePrices: '["0.12","0.88"]' },
      { id: 'b', groupItemTitle: 'Hanako', question: 'Hanako?', outcomes: '["Yes","No"]', outcomePrices: '["0.55","0.45"]' },
      { id: 'c', groupItemTitle: 'Jiro', question: 'Jiro?', outcomes: '["Yes","No"]', outcomePrices: '["0.20","0.80"]' }] },
    { title: 'Bitcoin above 150k?', volume: 9e6, markets: [{ id: 'x', outcomes: '["Yes","No"]', outcomePrices: '["0.4","0.6"]' }] },
    { title: 'Tiny question about Peru', volume: 1000, markets: [{ id: 'y', outcomes: '["Yes","No"]', outcomePrices: '["0.4","0.6"]' }] },
  ];
  const its = O.parsePolymarket(ev, idx);
  assert.equal(its.length, 3);
  assert.equal(its[0].p, 0.31); assert.equal(its[0].cat, 'conflict'); assert.equal(its[0].kind, 'market'); assert.equal(its[0].url, 'https://polymarket.com/event/ru-ua-2027'); assert.equal(its[0].country, 'Russia');
  assert.deepEqual(its.slice(1).map((x) => x.title), ['Next Prime Minister of Japan: Hanako', 'Next Prime Minister of Japan: Jiro']);
  assert.equal(its[1].cc, 'JP'); assert.equal(its[1].cat, 'politics');
});
t('Manifold: binary, open, 20 traders or more', () => {
  const its = O.parseManifold([
    { id: '1', question: 'Will Germany enter a recession in 2027?', probability: 0.37, outcomeType: 'BINARY', uniqueBettorCount: 80, url: 'https://manifold.markets/x/germany', closeTime: Date.parse('2027-12-31') },
    { id: '2', question: 'Will my cat sleep?', probability: 0.9, outcomeType: 'BINARY', uniqueBettorCount: 200 },
    { id: '3', question: 'Will Chile change its constitution?', probability: 0.2, outcomeType: 'BINARY', uniqueBettorCount: 4 },
    { id: '4', question: 'Who wins in Brazil?', outcomeType: 'MULTIPLE_CHOICE', uniqueBettorCount: 300 },
  ], idx);
  assert.equal(its.length, 1); assert.equal(its[0].kind, 'play'); assert.equal(its[0].cc, 'DE'); assert.equal(its[0].cat, 'economy'); assert.equal(its[0].n, 80);
});
t('Metaculus: the recency-weighted community prediction, 30 forecasters or more', () => {
  const j = { results: [
    { id: 101, title: 'Will China invade Taiwan before 2028?', nr_forecasters: 900, question: { type: 'binary', scheduled_resolve_time: '2028-01-01T00:00:00Z', aggregations: { recency_weighted: { latest: { centers: [0.06], forecast_values: [0.94, 0.06] } } } } },
    { id: 102, title: 'Will Kenya hold its election on time?', nr_forecasters: 45, question: { type: 'binary', aggregations: { recency_weighted: { latest: { forecast_values: [0.2, 0.8] } } } } },
    { id: 103, title: 'Quiet question', nr_forecasters: 3, question: { type: 'binary', aggregations: { recency_weighted: { latest: { centers: [0.5] } } } } },
    { id: 104, title: 'Hidden prediction', nr_forecasters: 300, question: { type: 'binary', aggregations: {} } },
  ] };
  const its = O.parseMetaculus(j, idx);
  assert.deepEqual(its.map((x) => [x.p, x.cc, x.cat]), [[0.06, 'CN', 'conflict'], [0.8, 'KE', 'politics']]);
  assert.equal(its[0].url, 'https://www.metaculus.com/questions/101/');
});
t('VIEWS: the newest country-month file on the data page; the first month; chance and expected deaths per country', () => {
  const page = '<a href="https://viewsforecasting.org/wp-content/uploads/2026/11/fatalities003_2026_10_t01_cm.csv">Oct</a> <a href="https://viewsforecasting.org/wp-content/uploads/2026/12/fatalities003_2026_11_t01_cm.csv">Nov</a>';
  assert.equal(O.viewsCsvLink(page), 'https://viewsforecasting.org/wp-content/uploads/2026/12/fatalities003_2026_11_t01_cm.csv');
  assert.equal(O.viewsMonth(565), '2027-01');
  const csv = 'month_id,country_id,isoab,name,sb_main_mean,sb_main_dich,sb_main_mean_ln\n565,1,SDN,Sudan,812.4,0.97,6.7\n565,2,NOR,Norway,0.01,0.002,0.01\n565,3,MLI,Mali,40.2,0.62,3.7\n566,1,SDN,Sudan,700,0.95,6.5\n';
  const v = O.parseViews(csv, idx);
  assert.equal(v.month, '2027-01'); assert.equal(v.items.length, 3);
  assert.equal(v.items[0].country, 'Sudan'); assert.equal(v.items[0].p, 0.97); assert.match(v.items[0].value, /812 deaths/); assert.equal(v.items[0].kind, 'model'); assert.match(v.items[0].title, /January 2027/);
  const ln = O.parseViews('month_id,isoab,main_mean_ln\n565,SDN,6.7\n', idx);
  assert.match(ln.items[0].value, /about 81[0-9] deaths/);
});
t('IMF: the world, the G20, every economy expected to shrink, inflation over 25 %', () => {
  const g = { values: { NGDP_RPCH: { W00: { 2027: 3.1 }, USA: { 2027: 1.9 }, SDN: { 2027: -4.2 }, NOR: { 2027: 1.5 }, ARG: { 2027: 4.5 } } } };
  const i = { values: { PCPIPCH: { USA: { 2027: 2.4 }, ARG: { 2027: 31 }, SDN: { 2027: 80 } } } };
  const its = O.parseImf(g, i, 2027, idx);
  const ids = its.map((x) => x.id).sort();
  assert.deepEqual(ids, ['imf:ARG:2027', 'imf:SDN:2027', 'imf:USA:2027', 'imf:world:2027']);
  const sdn = its.find((x) => x.id === 'imf:SDN:2027'); assert.match(sdn.title, /shrinks 4\.2 %/); assert.equal(sdn.p, null);
});
t('elections from Wikidata: national only, one per country and day, a date and no odds', () => {
  const b = (q, l, d, iso) => ({ e: { value: `http://www.wikidata.org/entity/${q}` }, eLabel: { value: l }, date: { value: d }, iso: { value: iso } });
  const its = O.parseElections({ results: { bindings: [b('Q1', '2027 French presidential election', '2027-04-11T00:00:00Z', 'FRA'), b('Q2', '2027 French presidential election, first round', '2027-04-11T00:00:00Z', 'FRA'), b('Q3', '2027 Paris municipal election', '2027-03-15T00:00:00Z', 'FRA'), b('Q4', 'Q4', '2027-05-01T00:00:00Z', 'KEN')] } }, idx);
  assert.equal(its.length, 1); assert.equal(its[0].kind, 'scheduled'); assert.equal(its[0].p, null); assert.equal(its[0].cc, 'FR'); assert.equal(its[0].url, 'https://www.wikidata.org/wiki/Q1');
  assert.match(O.electionsQuery(NOW), /2026-12-23T00:00:00Z/);
});
t('NOAA space weather: radio blackout and radiation storm chances, geomagnetic storm chances from the 3-day text', () => {
  const s = { '-1': {}, 0: {}, 1: { DateStamp: '2026-12-24', R: { MinorProb: '35', MajorProb: '10' }, S: { Prob: '5' }, G: { Scale: '0' } }, 2: { DateStamp: '2026-12-25', R: { MinorProb: '30', MajorProb: '5' }, S: { Prob: '5' } } };
  const sc = O.parseScales(s, NOW);
  assert.equal(sc.length, 2); assert.equal(sc[0].p, 0.45); assert.equal(sc[1].p, 0.05); assert.equal(sc[0].cat, 'space');
  const txt = ':Product: 3-Day Geomagnetic Forecast\nNOAA Geomagnetic Activity Probabilities 24 Dec-26 Dec\nA. Middle Latitudes\nActive                    25/20/10\nMinor storm               15/10/05\nModerate storm            05/01/01\nStrong-Extreme storm      01/01/01\nB. High Latitudes\nMinor storm               30/25/15\n';
  const gm = O.parseGeomag(txt, NOW);
  assert.equal(gm[0].p, 0.21); assert.equal(gm.length, 2); assert.equal(gm[1].p, 0.12);
});
t('hurricanes: the forecast peak from the NHC advisory, with its category', () => {
  const its = O.parseStorms([{ id: 'al142026', name: 'Hurricane Ivo', windKt: 70, url: 'https://www.nhc.noaa.gov/text/MIATCMAT4.shtml', points: [{ tau: 0, windKt: 70, lat: 20, lng: -70 }, { tau: 48, windKt: 115, lat: 23, lng: -74 }, { tau: 96, windKt: 90, lat: 27, lng: -78 }] }], NOW);
  assert.equal(its.length, 1); assert.match(its[0].title, /category 4 hurricane \(115 knots\) in about 2 days/); assert.equal(its[0].lat, 23);
  assert.equal(O.stormCat(64), 1); assert.equal(O.stormCat(137), 5); assert.equal(O.stormCat(50), 0);
});
t('launches: the next two weeks, with the range weather officer\u2019s go chance when there is one', () => {
  const j = { results: [
    { id: 'l1', name: 'Falcon 9 | Starlink', net: '2026-12-26T03:00:00Z', probability: 80, pad: { latitude: '28.56', longitude: '-80.57', location: { name: 'Cape Canaveral, FL, USA' } } },
    { id: 'l2', name: 'Long March 5', net: '2026-12-29T03:00:00Z', probability: -1, pad: { latitude: '19.6', longitude: '110.9', location: { name: 'Wenchang' } } },
    { id: 'l3', name: 'Far away', net: '2027-03-01T00:00:00Z', probability: 90, pad: {} },
  ] };
  const its = O.parseLaunches(j, NOW);
  assert.equal(its.length, 2); assert.equal(its[0].p, 0.8); assert.equal(its[1].p, null); assert.equal(its[0].lat, 28.56);
});
t('aftershocks: the Reasenberg and Jones (1989) generic model, worked by hand', () => {
  // N(M>=6, days 1..8 after an M7): 10^(-1.67 + 0.91) x [(8.05^-0.08 - 1.05^-0.08) / -0.08]
  const byHand = 10 ** (-1.67 + 0.91) * ((8.05 ** -0.08 - 1.05 ** -0.08) / -0.08);
  assert.ok(Math.abs(O.aftershockN(7, 6, 1, 8) - byHand) < 1e-12);
  assert.ok(Math.abs(O.aftershockP(7, 6, 1, 8) - (1 - Math.exp(-byHand))) < 1e-12);
  // the rate falls with time and with the gap in magnitude
  assert.ok(O.aftershockP(7, 6, 1, 8) > O.aftershockP(7, 6, 20, 27)); assert.ok(O.aftershockP(7, 5, 1, 8) > O.aftershockP(7, 6, 1, 8));
  const f = [{ id: 'q1', properties: { mag: 7.1, time: NOW - 2 * 86400000, place: '80 km E of Somewhere', url: 'https://earthquake.usgs.gov/earthquakes/eventpage/q1' }, geometry: { coordinates: [142, 38, 20] } }, { id: 'q2', properties: { mag: 5.4, time: NOW }, geometry: { coordinates: [0, 0, 0] } }, { id: 'q3', properties: { mag: 6.5, time: NOW - 40 * 86400000 }, geometry: { coordinates: [0, 0, 0] } }];
  const its = O.parseAftershocks(f, NOW);
  assert.equal(its.length, 1); assert.equal(its[0].kind, 'estimate'); assert.match(its[0].title, /M6 or more/); assert.match(its[0].method, /Reasenberg and Jones/); assert.ok(its[0].p > 0.05 && its[0].p < 0.6, its[0].p);
});
t('honest odds: items keep p null where a source gives none; percentages and words', () => {
  assert.equal(O.item({ title: 'x', p: 'abc' }).p, null); assert.equal(O.item({ title: 'x', p: 1.4 }).p, 1); assert.equal(O.item({ title: '' }), null);
  assert.equal(O.item({ title: 'x', url: 'javascript:alert(1)' }).url, null);
  assert.equal(O.pct(0.004), '<1 %'); assert.equal(O.pct(0.5), '50 %'); assert.equal(O.oddsWord(0.7), 'likely'); assert.equal(O.oddsWord(0.02), 'almost no chance');
});
t('merging and sorting: past items out, duplicates once; soonest, likeliest, most traded', () => {
  const a = O.item({ id: 'a', title: 'A', p: 0.2, when: '2027-01-05T00:00:00Z', vol: 10 }); const b = O.item({ id: 'b', title: 'B', p: 0.9, when: '2027-06-01T00:00:00Z', vol: 500 });
  const old = O.item({ id: 'o', title: 'Old', p: 0.5, when: '2026-11-01T00:00:00Z' }); const nod = O.item({ id: 'n', title: 'No date', p: 0.6 });
  const m = O.merge([[a, b, old], [a, nod]], NOW);
  assert.deepEqual(m.map((x) => x.id), ['a', 'b', 'n']);
  assert.deepEqual(O.sortItems(m, 'soon').map((x) => x.id), ['a', 'b', 'n']);
  assert.deepEqual(O.sortItems(m, 'likely').map((x) => x.id), ['b', 'n', 'a']);
  assert.deepEqual(O.sortItems(m, 'big').map((x) => x.id), ['b', 'a', 'n']);
});
console.log(`SUMMARY ${ok} / 14`);
