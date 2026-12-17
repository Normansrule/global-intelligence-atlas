// SPDX-License-Identifier: AGPL-3.0-only
// v2.67 the pure maths behind the asteroid tracker (neo.js), the exoplanet hunter (exoplanets.js) and the NASA fire
// map (firemap.js), on API answers shaped like the real ones (JPL CAD and SBDB, the Exoplanet Archive, NASA EONET).
import { cdMs, parseCad, parseSbdb, packEl, unpackEl, sizeFromH, neoList, moonWords, cadUrl } from '../../site/app/js/neo.js';
import { packExo, unpackExo, EXO_FIELDS, hz, inHz, transitOf, lightCurve, guessPeriod, judge, sizeClass, tally, systems, huntable, exoUrl } from '../../site/app/js/exoplanets.js';
import { lastDays, byDay, namedFires, biggest } from '../../site/app/js/firemap.js';
import { cometPos } from '../../site/app/js/comets.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// ---- asteroids
check('CNEOS times: "2026-Dec-20 14:33" is 20 December 2026 14:33 UTC', cdMs('2026-Dec-20 14:33') === Date.UTC(2026, 11, 20, 14, 33));
const cad = { signature: { version: '1.5' }, count: 2, fields: ['des', 'orbit_id', 'jd', 'cd', 'dist', 'dist_min', 'dist_max', 'v_rel', 'v_inf', 't_sigma_f', 'h', 'diameter', 'diameter_sigma', 'fullname'],
  data: [['2026 XA1', '3', '2461400.1', '2026-Dec-20 14:33', '0.00128', '0.00127', '0.00129', '9.21', '9.2', '< 00:01', '27.1', null, null, '       (2026 XA1)'], ['99942', '220', '2462240.4', '2029-Apr-13 21:46', '0.000254', '0.000254', '0.000254', '7.42', '5.84', '< 00:01', '19.09', '0.34', '0.04', '     99942 Apophis (2004 MN4)']] };
const rows = parseCad(cad);
check('the close-approach rows keep designation, name, time, distance (AU), speed, brightness and size', rows.length === 2 && rows[0][0] === '2026 XA1' && rows[0][1] === '(2026 XA1)' && Math.abs(rows[0][3] - 0.00128) < 1e-9 && rows[1][8] === 0.34 && rows[1][7] === 19.09, rows);
const s = sizeFromH(22);
check('size from brightness: H 22 is about 106 m (bright) to 237 m (dark) across', s[0] > 100 && s[0] < 112 && s[1] > 230 && s[1] < 245, s);
const sb = { object: { fullname: '99942 Apophis (2004 MN4)', pha: true, orbit_class: { name: 'Aten' } }, orbit: { elements: [{ name: 'e', value: '0.1911' }, { name: 'a', value: '0.9223' }, { name: 'q', value: '0.7461' }, { name: 'i', value: '3.341' }, { name: 'om', value: '203.9' }, { name: 'w', value: '126.7' }, { name: 'ma', value: '10' }, { name: 'tp', value: '2461365.5' }, { name: 'per', value: '323.5' }] }, phys_par: [{ name: 'diameter', value: '0.34' }] };
const el = parseSbdb(sb);
check('the SBDB orbit becomes Kepler elements (node from om, exact perihelion Julian day) and survives packing', el.node === 203.9 && el.tpJd === 2461365.5 && el.pha && el.kind === 'Aten' && JSON.stringify(unpackEl(packEl(el))) === JSON.stringify({ ...el }), el);
const at = (jd) => Math.hypot(...cometPos(el, jd));
check('…and the Kepler position at perihelion is the perihelion distance', Math.abs(at(2461365.5) - 0.7461) < 1e-6, at(2461365.5));
const list = neoList({ rows, el: { 99942: packEl(el) } }, Date.UTC(2026, 11, 14));
check('the tracker list: soonest first, distances in Moon distances, with the orbit attached when known', list[0].des === '2026 XA1' && Math.abs(list[0].ld - 0.498) < 0.01 && list[1].el && !list[0].el, list.map((n) => [n.des, n.ld]));
check('…in words: "50% of the way to the Moon"', moonWords(list[0].ld) === '50% of the way to the Moon', moonWords(list[0].ld));
check('the query asks 7 days back to 60 days ahead within 0.05 AU', /date-min=2026-12-07&date-max=2027-02-12&dist-max=0.05/.test(cadUrl(Date.UTC(2026, 11, 14))), cadUrl(Date.UTC(2026, 11, 14)));

// ---- exoplanets
const raw = [
  { pl_name: 'HD 209458 b', hostname: 'HD 209458', ra: 330.79, dec: 18.88, sy_dist: 48.3, pl_orbper: 3.52475, pl_orbsmax: 0.04707, pl_rade: 15.6, pl_bmasse: 219, pl_eqt: 1449, pl_insol: null, discoverymethod: 'Radial Velocity', disc_year: 1999, disc_facility: 'W. M. Keck Observatory', st_teff: 6091, st_rad: 1.19, st_mass: 1.23, sy_vmag: 7.65, sy_pnum: 1 },
  { pl_name: 'TRAPPIST-1 e', hostname: 'TRAPPIST-1', ra: 346.62, dec: -5.04, sy_dist: 12.43, pl_orbper: 6.101, pl_orbsmax: 0.02925, pl_rade: 0.920, pl_bmasse: 0.69, pl_eqt: 250, pl_insol: 0.646, discoverymethod: 'Transit', disc_year: 2017, disc_facility: 'Spitzer', st_teff: 2566, st_rad: 0.119, st_mass: 0.09, sy_vmag: 18.8, sy_pnum: 7 },
  { pl_name: 'WASP-12 b', hostname: 'WASP-12', ra: 97.64, dec: 29.67, sy_dist: 427, pl_orbper: 1.0914, pl_orbsmax: 0.0234, pl_rade: 21.3, pl_bmasse: 470, pl_eqt: 2580, pl_insol: 9000, discoverymethod: 'Transit', disc_year: 2008, disc_facility: 'SuperWASP', st_teff: 6360, st_rad: 1.66, st_mass: 1.43, sy_vmag: 11.6, sy_pnum: 1 },
];
const back = unpackExo({ fields: EXO_FIELDS, rows: packExo(raw) });
check('the archive rows pack and unpack (rounded to what is shown)', back.length === 3 && back[1].pl_name === 'TRAPPIST-1 e' && back[1].pl_insol === 0.646 && back[0].pl_orbper === 3.52475, back[1]);
const sun = hz({ st_rad: 1, st_teff: 5772 });
check('the Sun’s habitable zone: 0.95 to 1.68 AU (Kopparapu et al., 2014)', Math.abs(sun.inner - 0.950) < 0.01 && Math.abs(sun.outer - 1.676) < 0.01, sun);
check('TRAPPIST-1 e is rocky-sized and in its star’s habitable zone; WASP-12 b is a gas giant far inside it', inHz(back[1]) && sizeClass(back[1].pl_rade).k === 'rocky' && !inHz(back[2]) && sizeClass(back[2].pl_rade).k === 'giant');
const tr = transitOf(back[0]);
check('HD 209458 b’s transit: about 1.4% deep and about 3 hours long (measured: 1.5%, 3.0 h)', tr.depth > 0.0125 && tr.depth < 0.016 && tr.hours > 2.6 && tr.hours < 3.5, tr);
const lc = lightCurve(tr, { days: 30, stepH: 0.5, seed: 7 });
const lowest = [...lc.f].map((v, i) => [v, lc.t[i]]).sort((a, b) => a[0] - b[0]).slice(0, 5);
check('the simulated curve dips at the planet’s times (t0 + n × period) and nowhere else', lowest.every(([, t]) => { const ph = ((t - lc.t0) % (tr.period * 24) + tr.period * 24) % (tr.period * 24); return Math.min(ph, tr.period * 24 - ph) < tr.hours; }), lowest);
const P = tr.period * 24; const marks = [lc.t0, lc.t0 + P, lc.t0 + 3 * P, lc.t0 + 4 * P];
check('the player’s period from their marks, even with a dip missed', Math.abs(guessPeriod(marks) - P) < 0.01, guessPeriod(marks));
check('judging: right within 5%; half the period is “too frequent”; double is “missed every other”', judge(P * 1.02, tr.period).ok && /twice too frequent/.test(judge(P / 2, tr.period).w) && /missed every other/.test(judge(P * 2, tr.period).w));
const t = tally(back);
check('the counts by method and the systems', t.n === 3 && t.stars === 3 && t.by.Transit === 2 && t.by['Radial Velocity'] === 1 && t.earthLike === 1 && systems(back).length === 3, t);
check('the hunt uses transiting planets with dips deep and frequent enough (WASP-12 b; TRAPPIST-1 e’s dips last under an hour, too brief to see at this sampling)', huntable(back).map((p) => p.pl_name).join() === 'WASP-12 b', huntable(back).map((p) => p.pl_name));
check('the bot’s archive query asks the composite table for every column it needs', decodeURIComponent(exoUrl()).includes('from pscomppars') && EXO_FIELDS.every((f) => decodeURIComponent(exoUrl()).includes(f)));

// ---- fire map
const now = Date.UTC(2026, 11, 14, 12);
const days = lastDays(now);
check('the fire map’s days: the 7 whole UTC days before today, oldest first', days.length === 7 && days[0] === '2026-12-07' && days[6] === '2026-12-13', days);
const min = (d, h) => (Date.UTC(2026, 11, d, h)) / 60000;
const fr = [[10, 20, 50, 2, min(12, 3), 1], [10.001, 20.001, 40, 2, min(12, 4), 1], [10.002, 20.0, 30, 2, min(12, 5), 1], [-5, 30, 10, 1, min(13, 13), 1]];
const bd = byDay(fr);
check('hot spots grouped by UTC day', bd['2026-12-12'].length === 3 && bd['2026-12-13'].length === 1, Object.keys(bd));
check('the day’s biggest fires (3 or more hot spots)', biggest(bd['2026-12-12']).length === 1 && biggest(bd['2026-12-12'])[0].n === 3);
const ev = { events: [{ id: 'EONET_1', title: 'Ridge Fire, California', categories: [{ id: 'wildfires' }], sources: [{ id: 'InciWeb', url: 'https://inciweb.wildfire.gov/x' }], geometry: [{ type: 'Point', date: '2026-12-10T00:00:00Z', coordinates: [-120.5, 38.2], magnitudeValue: 1200, magnitudeUnit: 'acres' }, { type: 'Point', date: '2026-12-12T00:00:00Z', coordinates: [-120.4, 38.3], magnitudeValue: 5400, magnitudeUnit: 'acres' }] }, { id: 'EONET_2', title: 'Storm', categories: [{ id: 'severeStorms' }], geometry: [{ type: 'Point', date: '2026-12-12T00:00:00Z', coordinates: [0, 0] }] }] };
const nf = namedFires(ev.events);
check('named fires from EONET: wildfires only, latest place and size (acres), with the reporting agency', nf.length === 1 && nf[0].lat === 38.3 && nf[0].acres === 5400 && nf[0].sources[0].id === 'InciWeb', nf);

console.log(`SUMMARY ${pass} / ${pass + fail}`);
if (fail) process.exitCode = 1;
