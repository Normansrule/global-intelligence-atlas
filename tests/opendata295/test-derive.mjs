// SPDX-License-Identifier: AGPL-3.0-only
// v2.95: checks tools/open-derive.mjs (conflict zones and watch regions from UCDP events, Epoch AI's data centres and
// the address searches) and runs tools/fetch-open-data.mjs on stand-in files, with no network.
//   node tests/opendata295/test-derive.mjs
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseCsv, ucdpEvent, mergeEvents, conflictZones, watchRegions, hull, middle, epochRow, geocodeQueries, sideName, sidesOf, bareAdm } from '../../tools/open-derive.mjs';
import { candidateLinks, ISO2 } from '../../tools/fetch-open-data.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let pass = 0; let n = 0;
const check = (name, ok, info = '') => { n++; if (ok) pass++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`, ok ? '' : JSON.stringify(info).slice(0, 600)); };

// ------------------------------------------------------------------ CSV
const csv = parseCsv('\uFEFFa,b,c\r\n1,"two, with comma","three ""quoted""\nover two lines"\n\n4,5,6\n');
check('CSV: byte-order mark, quoted commas, doubled quotes, line breaks inside quotes, blank lines', csv.length === 2 && csv[0].a === '1' && csv[0].b === 'two, with comma' && csv[0].c === 'three "quoted"\nover two lines' && csv[1].c === '6', csv);

// ------------------------------------------------------------------ UCDP events
const H = 'id,type_of_violence,conflict_name,side_a,side_b,where_prec,adm_1,latitude,longitude,country,date_start,best';
const row = (id, kind, conflict, a, b, prec, adm, lat, lon, country, date, best) => [id, kind, `"${conflict}"`, `"${a}"`, `"${b}"`, prec, `"${adm}"`, lat, lon, `"${country}"`, `${date} 00:00:00.000`, best].join(',');
const ev1 = [H,
  row(1, 1, 'Russia - Ukraine', 'Government of Russia (Soviet Union)', 'Government of Ukraine', 1, 'Donetsk oblast', 48.0, 37.8, 'Ukraine', '2026-11-20', 400),
  row(2, 1, 'Russia - Ukraine', 'Government of Russia (Soviet Union)', 'Government of Ukraine', 2, 'Donetsk oblast', 48.5, 37.6, 'Ukraine', '2026-11-25', 300),
  row(3, 1, 'Russia - Ukraine', 'Government of Russia (Soviet Union)', 'Government of Ukraine', 3, 'Zaporizhzhya oblast', 47.6, 36.4, 'Ukraine', '2026-06-01', 500),
  row(4, 3, 'XXX475 - Civilians', 'XXX475', 'Civilians', 1, 'Borno state', 11.8, 13.1, 'Nigeria', '2026-11-28', 120),
  row(5, 2, 'XXX475 - XXX100', 'XXX475', 'XXX100', 2, 'Borno state', 12.1, 13.6, 'Nigeria', '2026-08-01', 30),
  row(6, 1, 'Iran - Israel, United States of America', 'Government of Iran', 'Government of Israel, Government of United States of America', 1, 'Tehran province', 35.7, 51.4, 'Iran', '2026-11-30', 80),
  row(7, 1, 'Somewhere', 'A', 'B', 6, '', 10, 10, 'Somewhere', '2026-11-30', 999),
  row(8, 1, 'Faraway', 'A', 'B', 1, 'Old province', 0, 50, 'Faraway', '2025-01-01', 999),
].join('\n');
const ev2 = [H, row(2, 1, 'Russia - Ukraine', 'Government of Russia (Soviet Union)', 'Government of Ukraine', 2, 'Donetsk oblast', 48.5, 37.6, 'Ukraine', '2026-11-25', 350)].join('\n');
const e1 = ucdpEvent(parseCsv(ev1)[0]);
check('UCDP event: names tidied ("Government of Russia (Soviet Union)" → "Government of Russia"), date and deaths read', e1.sides[0] === 'Government of Russia' && e1.date === '2026-11-20' && e1.deaths === 400 && e1.kind === 'state', e1);
check('UCDP event: country-wide or sea events (where_prec 5 to 7) are left off the map', ucdpEvent(parseCsv(ev1)[6]) === null);
check('unnamed actors written out, several actors on a side split', sideName('XXX475') === 'Unidentified armed group' && sidesOf('Government of Israel, Government of United States of America').length === 2 && bareAdm('Taiz governorate') === 'Taiz' && bareAdm('Gaza Strip') === 'Gaza Strip');
const ev = mergeEvents([parseCsv(ev1), parseCsv(ev2)]);
check('several files merged, each event once, the later file’s revision kept', ev.length === 7 && ev.find((e) => e.id === '2').deaths === 350, ev.length);
const zs = conflictZones(ev, { minDeaths: 100 });
const ua = zs.find((z) => z.name.startsWith('Ukraine'));
check('conflict zones: touching grid squares in one country make one zone, named after its deadliest provinces', zs.length === 2 && ua && ua.name === 'Ukraine: Donetsk and Zaporizhzhya' && ua.deaths === 1250 && ua.events === 3, zs.map((z) => [z.name, z.deaths]));
check('conflict zones: intensity from deaths, parties without civilians, the outline closed, longitude first', ua.intensity === 'high' && ua.parties.join() === 'Government of Russia,Government of Ukraine' && JSON.stringify(ua.coords[0]) === JSON.stringify(ua.coords.at(-1)) && ua.coords.every(([x, y]) => x > 30 && y > 40), ua);
const ng = zs.find((z) => z.name.startsWith('Nigeria'));
check('conflict zones: a zone from one or two places gets a small square, medium below 1,000 deaths, low below 250', ng && ng.intensity === 'low' && ng.coords.length === 5 && ng.parties[0] === 'Unidentified armed group', ng);
check('conflict zones: the 365 days up to the latest event only; below the threshold left out', !zs.some((z) => z.name.startsWith('Faraway')) && !zs.some((z) => z.name.startsWith('Iran')) && ua.from === '2025-12-01' && ua.to === '2026-11-30', zs.map((z) => z.name));
check('conflict zones: the description gives events, deaths, dates and kinds of violence', /3 events with 1,250 deaths \(UCDP best estimate\) from 2025-12-01 to 2026-11-30: 100 % in fighting that involves a state/.test(ua.description), ua.description);
const ws = watchRegions(ev, { minDeaths: 50 });
const don = ws.find((w) => w.name === 'Donetsk');
check('watch regions: provinces by deaths in the last 90 days, at the death-weighted middle', ws[0].name === 'Donetsk' && don.deaths === 750 && Math.abs(don.lat - (48 * 400 + 48.5 * 350) / 750) < 0.002 && don.location === 'Donetsk oblast, Ukraine', ws);
check('watch regions: rising, falling, steady or new against the 90 days before', don.trend === 'new' && ws.find((w) => w.name === 'Borno').trend === 'rising' && ws.find((w) => w.name === 'Borno').before === 30 && !ws.some((w) => w.name === 'Zaporizhzhya'), ws.map((w) => [w.name, w.trend]));
const ws2 = watchRegions([...ev, { ...ev[0], id: 'x', date: '2026-08-15', deaths: 1000 }], { minDeaths: 50 });
check('watch regions: falling when the 90 days before had far more', ws2.find((w) => w.name === 'Donetsk').trend === 'falling' && ws2.find((w) => w.name === 'Donetsk').before === 1000, ws2);
const hu = hull([[0, 0], [2, 0], [2, 2], [0, 2], [1, 1]], 0);
check('outline: convex hull without inner points, closed', hu.length === 5 && !hu.some(([x, y]) => x === 1 && y === 1), hu);
check('middle weighted by deaths', JSON.stringify(middle([{ lon: 0, lat: 0, deaths: 1 }, { lon: 10, lat: 10, deaths: 3 }])) === '[7.5,7.5]');
check('candidate-event links read from UCDP’s download page', JSON.stringify(candidateLinks('<a href="https://ucdp.uu.se/downloads/candidateged/GEDEvent_v26_0_11.csv">x</a><a href="candidateged/GEDEvent_v26_0_10.csv">y</a><a href="candidateged/a.xlsx">z</a>', 'https://ucdp.uu.se/downloads/')) === JSON.stringify(['https://ucdp.uu.se/downloads/candidateged/GEDEvent_v26_0_11.csv', 'https://ucdp.uu.se/downloads/candidateged/GEDEvent_v26_0_10.csv']));

// ------------------------------------------------------------------ Epoch AI and the address searches
const EH = 'Name,Current H100 equivalents,Current power (MW),Current total capital cost (2025 USD billions),Owner,Users,Current chip types,All chip types,Country,Address';
const epoch = [EH,
  'Colossus 2,1475492.67,1246,47.2009,SpaceXAI #confident,"Anthropic #confident, Cursor #likely",B200 #confident,"B200,B300",United States,"5420 Tulane Rd, Memphis, TN 38109"',
  'DayOne Kempas,480638.7,421.69,10,DayOne,,H100,H100,Malaysia,"HP79+MP, 81300 Johor Bahru, Johor, Malaysia"',
  'Planned One,0,0,,Someone,,,,United States,"Holly Ridge, LA 71269"',
  'No Address,5,5,,X,,,,Finland,',
  'China Mobile Horinger,34916,72,,China Mobile,,,,China,"Yun Zhan Xi Jie, Hu He Hao Te Shi, China, 010111"',
].join('\n');
const dc = parseCsv(epoch).map(epochRow);
check('Epoch AI rows: confidence tags removed, figures rounded, planned when it has no chips or power yet', dc[0].owner === 'SpaceXAI' && dc[0].users === 'Anthropic, Cursor' && dc[0].h100e === 1475493 && dc[0].powerMW === 1246 && dc[0].costBn === 47.2 && dc[0].status === 'existing' && dc[2].status === 'planned' && dc[0].id === 'epoch-colossus-2', dc[0]);
const gq = geocodeQueries(dc[0].address, dc[0].country).map((x) => x.q);
check('address searches: the whole address with its country first, then shorter', gq[0] === '5420 Tulane Rd, Memphis, TN 38109, United States' && gq[1] === 'Memphis, TN 38109, United States' && gq.length === 3, gq);
const pq = geocodeQueries(dc[1].address, dc[1].country).map((x) => x.q);
check('address searches: a short Plus Code is dropped, the country not added twice', pq[0] === '81300 Johor Bahru, Johor, Malaysia' && !pq.some((q) => q.endsWith('Malaysia, Malaysia')), pq);
const cq = geocodeQueries(dc[4].address, dc[4].country).map((x) => x.q);
check('address searches: never the country and a postcode alone (it finds a postcode anywhere)', !cq.some((q) => /^China, 010111/.test(q)) && cq.at(-1) === 'Hu He Hao Te Shi, China, 010111', cq);
check('no address, no searches; country codes for the countries in the list', geocodeQueries('', 'Finland').length === 0 && ISO2['United States'] === 'us' && ISO2.China === 'cn');

// ------------------------------------------------------------------ the monthly job, offline
const tmp = mkdtempSync(join(tmpdir(), 'gia295-')); const out = join(tmp, 'out'); const ud = join(tmp, 'ucdp'); mkdirSync(ud); mkdirSync(out);
// enough zones and regions for the job's own minimum (10 of each)
const many = [H]; let id = 100;
for (let k = 0; k < 12; k++) for (let j = 0; j < 3; j++) many.push(row(id++, 1, `Conflict ${k}`, `Side ${k}`, 'Government', 1, `Province ${k}`, -40 + k * 7 + j * 0.2, -150 + k * 25, `Country ${k}`, `2026-11-${10 + j}`, 60));
writeFileSync(join(ud, 'a.csv'), ev1); writeFileSync(join(ud, 'b.csv'), many.join('\n'));
const epochFile = join(tmp, 'dc.csv');
const rows = [EH]; for (let k = 0; k < 32; k++) rows.push(`Site ${k},${1000 * (k + 1)},${k + 1},,Owner ${k},,H100,H100,United States,"${k} Main St, Town ${k}, TX 7${String(k).padStart(4, '0')}"`);
writeFileSync(epochFile, rows.join('\n'));
const cache = {}; for (let k = 0; k < 32; k++) { const [first, second] = geocodeQueries(`${k} Main St, Town ${k}, TX 7${String(k).padStart(4, '0')}`, 'United States'); if (k % 2) cache[`${first.q}|us`] = [30 + k / 10, -97, 30]; else { cache[`${first.q}|us`] = null; cache[`${second.q}|us`] = k === 4 ? [31, -97, 8] : [31, -97 + k / 10, 16]; } }
writeFileSync(join(out, 'geocode-cache.json'), JSON.stringify(cache));
execFileSync(process.execPath, [join(ROOT, 'tools/fetch-open-data.mjs'), out, 'conflicts,hotspots,datacenters'], { env: { ...process.env, UCDP_DIR: ud, EPOCH_FILE: epochFile, NOMINATIM: '0' }, stdio: 'pipe' });
const st = JSON.parse(readFileSync(join(out, 'status.json'), 'utf8'));
const cz = JSON.parse(readFileSync(join(out, 'conflicts.json'), 'utf8')); const hz = JSON.parse(readFileSync(join(out, 'hotspots.json'), 'utf8')); const dz = JSON.parse(readFileSync(join(out, 'datacenters.json'), 'utf8'));
check('job: conflict zones and watch regions written with their source and dates', st.feeds.conflicts?.ok && st.feeds.hotspots?.ok && cz.rows.length >= 12 && hz.rows.length >= 10 && /UCDP/.test(cz.src) && cz.to === '2026-11-30', st.feeds);
const site1 = dz.rows.find((d) => d.name === 'Site 1'); const site2 = dz.rows.find((d) => d.name === 'Site 2');
check('job: data centres placed from the cache, at the address or the town, a state-level answer refused', st.feeds.datacenters?.ok && dz.rows.length === 31 && site1.placed === 'address' && site2.placed === 'town' && dz.unplaced.join() === 'Site 4' && /Epoch AI/.test(dz.src), st.feeds.datacenters);
check('job: the cache is kept for the next run', Object.keys(JSON.parse(readFileSync(join(out, 'geocode-cache.json'), 'utf8'))).length === Object.keys(cache).length);

console.log(`SUMMARY ${pass} / ${n}`);
if (pass !== n) process.exitCode = 1;
