// SPDX-License-Identifier: AGPL-3.0-only
// v2.92: the source checks (site/app/js/sourcecheck.js) on stand-in answers in each service's format: a check passes
// when the atlas's reader finds enough in the answer, fails when the format changed or the service failed, and a
// service that only wants a key counts as optional. Also checks that the live-data workflow hands over to the next
// run and checks out the cities file the air quality step reads.
//   node tests/sourcecheck292/test-sourcecheck.mjs   → "SUMMARY n / n"
import { readFileSync } from 'node:fs';
import { CHECKS, runCheck, runChecks, indexFrom, markdown } from '../../site/app/js/sourcecheck.js';

const res = [];
const check = (name, ok, info = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`, ok ? '' : info); };
const ROOT = new URL('../../', import.meta.url);
const ctx = { index: indexFrom(() => JSON.parse(readFileSync(new URL('site/app/data/country-facts.json', ROOT), 'utf8'))) };
const by = (key) => CHECKS.find((c) => (c.key ?? c.id) === key);
const now = Date.now(); const iso = (t) => new Date(t).toISOString().replace(/\.\d+Z$/, 'Z');

// stand-in answers, matched by a piece of the address
const XRAY = Array.from({ length: 120 }, (_, i) => ({ time_tag: iso(now - (120 - i) * 60_000), energy: '0.1-0.8nm', observed_flux: 2e-6 + i * 1e-8 }));
const KP = Array.from({ length: 8 }, (_, i) => ({ time_tag: iso(now - (8 - i) * 3 * 3600e3).slice(0, 19), Kp: 2.33 + i * 0.1 }));
const KP_OLD = [['time_tag', 'Kp', 'a_running', 'station_count'], ...KP.map((r) => [r.time_tag.replace('T', ' '), String(r.Kp), '7', '8'])];
const SCALES = { '-1': { DateStamp: '2026-12-23', R: { Scale: 0 }, S: { Scale: 0 }, G: { Scale: 1 } }, 0: { DateStamp: '2026-12-24', TimeStamp: '21:00:00', R: { Scale: '1', Text: 'minor' }, S: { Scale: 0 }, G: { Scale: 0 } }, 1: { DateStamp: '2026-12-25', R: { MinorProb: 35, MajorProb: 5 }, S: { Prob: 1 }, G: { Scale: 1 } }, 2: { DateStamp: '2026-12-26', R: { MinorProb: 30, MajorProb: 5 }, S: { Prob: 1 }, G: { Scale: 0 } }, 3: { DateStamp: '2026-12-27', R: { MinorProb: 30, MajorProb: 5 }, S: { Prob: 1 }, G: { Scale: 0 } } };
const WIND = Array.from({ length: 60 }, (_, i) => ({ time_tag: iso(now - (60 - i) * 60_000), active: true, proton_speed: 420 + i, proton_density: 4.1 }));
const MAG = Array.from({ length: 60 }, (_, i) => ({ time_tag: iso(now - (60 - i) * 60_000), active: true, bz_gsm: -2 + i * 0.05, bt: 6 }));
const FAA = '<?xml version="1.0"?><AIRPORT_STATUS_INFORMATION><Update_Time>Thu Dec 24 21:00:00 2026 GMT</Update_Time><Delay_type><Ground_Delay_List><Ground_Delay><ARPT>SFO</ARPT><Reason>low ceilings</Reason><Avg>45 minutes</Avg><Max>1 hour and 30 minutes</Max></Ground_Delay></Ground_Delay_List></Delay_type></AIRPORT_STATUS_INFORMATION>';
const MBTA = { data: Array.from({ length: 12 }, (_, i) => ({ id: `y${i}`, attributes: { latitude: 42.35 + i * 0.001, longitude: -71.06, bearing: 90, label: `${1800 + i}` }, relationships: { route: { data: { id: i % 2 ? 'Red' : '39' } } } })) };
const PANO = { features: [{ id: 'p1', geometry: { coordinates: [2.2945, 48.8584] }, assets: { sd: { href: 'https://panoramax.example/sd.jpg' } }, properties: { datetime: '2025-06-01T10:00:00Z', license: 'CC-BY-SA-4.0' } }] };
const NASA = { collection: { items: [{ data: [{ nasa_id: 'PIA16239', media_type: 'image', title: 'Curiosity self-portrait', center: 'JPL' }], links: [{ render: 'image', href: 'https://images-assets.nasa.gov/image/PIA16239/PIA16239~thumb.jpg' }] }] } };
const HK_INFO = { results: Array.from({ length: 25 }, (_, i) => ({ park_Id: `hk${i}`, name: `Car park ${i}`, district: 'Central & Western District', latitude: 22.28, longitude: 114.15 + i * 0.001, privateCar: { space: 200 }, opening_status: 'OPEN' })) };
const HK_VAC = { results: Array.from({ length: 25 }, (_, i) => ({ park_Id: `hk${i}`, privateCar: [{ vacancy_type: 'A', vacancy: 40 + i, lastupdate: new Date(now + 8 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') }] })) };
function stand(map) {
  return async (url, o = {}) => {
    for (const [k, v] of map) if (url.includes(k)) { if (v instanceof Error) throw v; return o.type === 'text' ? String(v) : typeof v === 'string' ? JSON.parse(v) : structuredClone(v); }
    throw new Error(`HTTP 404 (no stand-in for ${url})`);
  };
}
const good = stand([['noaa-scales.json', SCALES], ['xrays-1-day', XRAY], ['planetary-k-index', KP], ['rtsw_wind', WIND], ['rtsw_mag', MAG], ['airport-status-information', FAA], ['api-v3.mbta.com/vehicles', MBTA], ['api.panoramax.xyz', PANO], ['images-api.nasa.gov', NASA], ['data=info', HK_INFO], ['data=vacancy', HK_VAC]]);

// 1. each reader on answers in today's formats
const R = {};
for (const k of ['swpc-scales', 'swpc-xray', 'swpc-kp', 'swpc-wind', 'faanas', 'mbta', 'panoramax', 'nasaimages', 'hkparking']) R[k] = await runCheck(by(k), good, ctx);
check('space weather: scales read as today plus three days', R['swpc-scales'].ok && R['swpc-scales'].n === 4 && /today R1 S0 G0/.test(R['swpc-scales'].note), R['swpc-scales']);
check('space weather: 120 X-ray readings, wind and field readings', R['swpc-xray'].ok && R['swpc-xray'].n === 120 && R['swpc-wind'].ok && R['swpc-wind'].n === 60, [R['swpc-xray'], R['swpc-wind']]);
check('space weather: the K-index in the 2026 object format', R['swpc-kp'].ok && R['swpc-kp'].n === 8 && /Kp now 3\.03/.test(R['swpc-kp'].note), R['swpc-kp']);
check('airport delays: the FAA document gives the ground delay program at SFO', R.faanas.ok && R.faanas.n === 1 && /1 programs at 1 airports/.test(R.faanas.note), R.faanas);
check('transit, street level, NASA photos, Hong Kong car parks: each reader finds its items', R.mbta.n === 12 && R.panoramax.n === 1 && R.nasaimages.n === 1 && R.hkparking.n === 25 && [R.mbta, R.panoramax, R.nasaimages, R.hkparking].every((r) => r.ok), [R.mbta, R.panoramax, R.nasaimages, R.hkparking]);
// the old K-index table (first row = keys) still reads
const kpOld = await runCheck(by('swpc-kp'), stand([['planetary-k-index', KP_OLD]]), ctx);
check('…and the K-index in the old table format', kpOld.ok && kpOld.n === 8, kpOld);

// 2. a changed format or a failing service fails the check, with the reason
const changed = await runCheck(by('swpc-xray'), stand([['xrays-1-day', XRAY.map((r) => ({ ...r, energy: '0.05-0.4nm' }))]]), ctx);
check('a changed format fails: no 0.1–0.8 nm readings means no flares on the globe', !changed.ok && changed.n === 0 && /expected at least 60/.test(changed.note), changed);
const notFaa = await runCheck(by('faanas'), stand([['airport-status-information', '<html>maintenance</html>']]), ctx);
check('an FAA page that is not the status document fails', !notFaa.ok && /not the FAA status document/.test(notFaa.note), notFaa);
const down = await runCheck(by('mbta'), stand([['api-v3.mbta.com', new Error('HTTP 503')]]), ctx);
check('a service error fails with its status', !down.ok && down.note === 'HTTP 503' && !down.soft, down);
const tokenOnly = await runCheck(by('metaculus'), stand([['metaculus.com', new Error('HTTP 403')]]), ctx);
check('Metaculus asking for a token is optional, not broken', !tokenOnly.ok && tokenOnly.soft && /METACULUS_TOKEN/.test(tokenOnly.note), tokenOnly);

// 3. running many, the list and the report
const all = await runChecks(CHECKS, good, ctx, { parallel: 6 });
check('every check gives one result in list order', all.length === CHECKS.length && all.every((r, i) => r.key === (CHECKS[i].key ?? CHECKS[i].id)), all.length);
const keys = CHECKS.map((c) => c.key ?? c.id);
check('check keys are unique', new Set(keys).size === keys.length, keys);
const src = readFileSync(new URL('site/app/js/sources.js', ROOT), 'utf8');
const missing = [...new Set(CHECKS.map((c) => c.id))].filter((id) => !new RegExp(`^  ${id}: \\{`, 'm').test(src));
check('every check names a source credited in sources.js', !missing.length, missing);
check('the checks cover space weather, airport delays, the Outlook, transit, homes, car parks and NASA', ['swpc', 'faanas', 'polymarket', 'mbta', 'dvf', 'landregistry', 'parkendd', 'jplcad', 'exoarchive', 'nasaimages', 'panoramax'].every((id) => CHECKS.some((c) => c.id === id)));
const md = markdown(all);
check('the report is a table with a row per check', md.split('\n').length === CHECKS.length + 2 && md.includes('| ✅ | swpc-scales |') && md.includes('| ⚪ |') === all.some((r) => r.soft));
check('no check runs in the browser that the browser cannot read (FAA sends no CORS headers)', by('faanas').where === 'server' && CHECKS.filter((c) => c.where === 'browser').length >= 20);

// 4. the live-data workflow (v2.92 fixes)
const live = readFileSync(new URL('.github/workflows/live.yml', ROOT), 'utf8');
check('the live-data job checks out the cities file its air quality step reads', /\/site\/app\/data\/cities\.json/.test(live));
check('each live-data run starts the next one, and the news and replay jobs', /gh workflow run live\.yml --ref main/.test(live) && /for w in news\.yml history\.yml/.test(live) && /actions: write/.test(live) && /chain != 'no'/.test(live));
const health = readFileSync(new URL('.github/workflows/health.yml', ROOT), 'utf8');
check('the source probe runs after a publish that changes the checks, with the readers checked out', /paths: \['site\/app\/js\/sourcecheck\.js'/.test(health) && /site\/app\/js\n/.test(health) && /country-facts\.json/.test(health));

console.log(`SUMMARY ${res.filter(Boolean).length} / ${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
