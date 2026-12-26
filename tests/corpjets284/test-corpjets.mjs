// SPDX-License-Identifier: AGPL-3.0-only
// v2.84 company jets (corpjets.js): which register entries count as a company's jet, when a jet counts as arriving,
// how possible deal hints are weighed, and the weekly table job end to end on a small made-up register.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync as rf } from 'node:fs';
import { COMPANIES, matchCompany, airportFinder, arrivals, hints, label, homeBase, km, byId } from '../../site/app/js/corpjets.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// --- the company list
check('every company has an id, name, head office on Earth and a pattern that compiles', COMPANIES.every((c) => c.id && c.name && Math.abs(c.hq[0]) <= 90 && Math.abs(c.hq[1]) <= 180 && new RegExp(c.re)));
check('ids are unique', new Set(COMPANIES.map((c) => c.id)).size === COMPANIES.length);
check('no pattern matches another company’s own name', COMPANIES.every((c) => COMPANIES.every((d) => d.id === c.id || !new RegExp(c.re).test(d.name.toUpperCase()))));

// --- matching
check('owner Wal-Mart Stores Inc, a jet → Walmart, via owner', JSON.stringify(matchCompany({ owner: 'Wal-Mart Stores Inc', cls: 'L2J' })) === '{"id":"wmt","via":"owner"}');
check('operator only → via operator', matchCompany({ owner: 'Somebody Aviation LLC', operator: 'Berkshire Hathaway Inc', cls: 'L2J' })?.via === 'operator');
check('a trustee owner rules it out even when the operator is a company', matchCompany({ owner: 'Bank of Utah Trustee', operator: 'Walmart Inc', cls: 'L2J' }) === null);
check('a trust rules it out', matchCompany({ owner: 'Apple Inc Trust', cls: 'L2J' }) === null);
check('helicopters and turboprops are not counted', matchCompany({ owner: 'Walmart Inc', cls: 'H2T' }) === null && matchCompany({ owner: 'Walmart Inc', cls: 'L2T' }) === null);
check('no owner, no match', matchCompany({ cls: 'L2J' }) === null && matchCompany() === null);
check('a person’s name does not match', matchCompany({ owner: 'John Apple', cls: 'L2J' }) === null && matchCompany({ owner: 'Mary Target', cls: 'L2J' }) === null);
check('Apple Inc matches, Apple Leisure Group does not', matchCompany({ owner: 'APPLE INC', cls: 'L2J' })?.id === 'aapl' && matchCompany({ owner: 'Apple Leisure Group', cls: 'L2J' }) === null);

// --- airports and arrivals
const airports = JSON.parse(rf(new URL('../../site/app/data/airports.json', import.meta.url), 'utf8'));
const near = airportFinder(airports);
const oma = near(41.303, -95.894, 10);
check('nearest airport to Eppley Airfield is OMA', oma?.iata === 'OMA', oma);
check('no airport in mid-Atlantic', near(30, -40, 10) === null);
check('km: London to Paris about 344', Math.abs(km(51.507, -0.128, 48.857, 2.352) - 344) < 3);
const fleet = new Map([['a1b2c3', ['N1OXY', 'GLF5', 'oxy']], ['c3d4e5', ['N2BRK', 'GLF6', 'brk']], ['d4e5f6', ['N3WMT', 'GLF6', 'wmt']]]);
const T = Date.parse('2026-12-20T15:00:00Z');
const row = (id, lat, lng, alt, ground, kt) => [id, 'X', lat, lng, alt, ground, kt, 0, 0, '', null, null, 0];
let v = arrivals([], [row('a1b2c3', 41.31, -95.90, 1500, 0, 140), row('zzzzzz', 41.31, -95.90, 1500, 0, 140), row('d4e5f6', 41.31, -95.90, 35000, 0, 450)], fleet, near, T);
check('a low, slow company jet near Omaha is one arrival; a stranger and a cruising jet are not', v.length === 1 && v[0][0] === 'a1b2c3' && v[0][5] === 'OMA' && v[0][1] === 'oxy' && v[0][2] === 'N1OXY', v);
v = arrivals(v, [row('a1b2c3', 41.30, -95.89, 0, 1, 10)], fleet, near, T + 3_600_000);
check('the same jet on the ground an hour later is not counted again', v.length === 1);
v = arrivals(v, [row('a1b2c3', 41.30, -95.89, 0, 1, 10)], fleet, near, T + 13 * 3_600_000);
check('…but 13 hours later it is a new visit', v.length === 2);
v = arrivals(v, [], fleet, near, T + 50 * 86_400_000);
check('visits older than 45 days are dropped', v.length === 0);

// --- hints
const visit = (icao, company, apt, iata, lat, lng, t, city = '') => [icao, company, 'N' + icao, 'GLF5', apt, iata, apt, city, 'US', lat, lng, t];
const V = [
  visit('a1b2c3', 'oxy', 'KOMA', 'OMA', 41.303, -95.894, '2026-12-20T15:00:00.000Z', 'Omaha'),
  visit('a1b2c3', 'oxy', 'KOMA', 'OMA', 41.303, -95.894, '2026-12-22T15:00:00.000Z', 'Omaha'),
  visit('c3d4e5', 'brk', 'KOMA', 'OMA', 41.303, -95.894, '2026-12-22T09:00:00.000Z', 'Omaha'),
  visit('d4e5f6', 'wmt', 'KTEB', 'TEB', 40.850, -74.061, '2026-12-21T12:00:00.000Z', 'Teterboro'),
  visit('a1b2c3', 'oxy', 'KHOU', 'HOU', 29.646, -95.279, '2026-12-19T12:00:00.000Z', 'Houston'),
];
const H = hints(V);
const ob = H.find((h) => h.a === 'brk' && h.b === 'oxy');
check('Occidental to Omaha twice, with Berkshire’s jet there the same day → the top pair, “worth a look”', H[0] === ob && ob.label === 'worth a look' && ob.days === 2, H);
check('its evidence names the airport, the distance and the other jet', ob.evidence.some((e) => /OMA/.test(e) && /km from Berkshire Hathaway/.test(e)) && ob.evidence.some((e) => /same airport/.test(e)), ob.evidence);
check('Berkshire’s own jet at home makes no pair the other way', !H.some((h) => h.evidence.some((e) => /UTC: Berkshire Hathaway's/.test(e))));
check('a trip home (Occidental to Houston) makes no pair with Occidental', !H.some((h) => h.evidence.some((e) => /HOU/.test(e) && /Occidental Petroleum's/.test(e))));
const teb = H.filter((h) => h.evidence.some((e) => /TEB/.test(e)));
check('Walmart to Teterboro is split between several New York companies, each faint', teb.length >= 3 && teb.every((h) => h.label === 'faint'), teb.map((h) => [h.a, h.b, h.score]));
check('labels never go beyond “worth a look”', label(99) === 'worth a look' && label(0.6) === 'weak' && label(0.1) === 'faint');
const R = [1, 2, 3, 4].map((i) => visit('d4e5f6', 'wmt', 'KMSP', 'MSP', 44.882, -93.222, `2026-12-1${i}T12:00:00.000Z`, 'Minneapolis'));
check('a routine airport (a quarter of trips, three or more) gives no hint', hints(R).length === 0);
check('home base: the most visited airport', homeBase(R, 'wmt')?.airport === 'KMSP' && homeBase(R, 'oxy') === null);
check('hints accept objects as well as rows', hints([{ icao: 'a1b2c3', company: 'oxy', airport: 'KOMA', iata: 'OMA', lat: 41.303, lng: -95.894, t: '2026-12-20T15:00:00.000Z' }]).length === 1);
check('byId', byId.brk.city === 'Omaha');

// --- the weekly job on a made-up register
const dir = mkdtempSync(join(tmpdir(), 'adb-'));
const lines = ["'icao24','registration','typecode','icaoaircraftclass','operator','owner'"];
for (let i = 0; i < 10_050; i++) lines.push(`'${(0x100000 + i).toString(16)}','N${i}','B738','L2J','',''`);
lines.push("'a1b2c3','N1OXY','GLF5','L2J','','Occidental Petroleum Corp'", "'a1b2c4','N9TRU','GLF6','L2J','Walmart Inc','Wells Fargo Trust Co Trustee'", "'a1b2c5','N7PPL','C25B','L2J','','John Smith'");
writeFileSync(join(dir, 'db.csv'), lines.join('\n'));
execFileSync('node', [new URL('../../tools/build-aircraft-db.mjs', import.meta.url).pathname, join(dir, 'out')], { env: { ...process.env, AIRCRAFT_DB_CSV: join(dir, 'db.csv') }, stdio: 'pipe' });
const fl = JSON.parse(readFileSync(join(dir, 'out', 'fleet.json'), 'utf8'));
check('the weekly job keeps only the company jet (not the trustee’s or the person’s)', fl.jets.length === 1 && fl.jets[0][0] === 'a1b2c3' && fl.jets[0][3] === 'oxy', fl.jets);
check('fleet.json holds no owner names', !JSON.stringify(fl).includes('John') && !JSON.stringify(fl).includes('Wells'));

console.log(`\nSUMMARY ${pass} / ${pass + fail}`);
if (fail) process.exit(1);
