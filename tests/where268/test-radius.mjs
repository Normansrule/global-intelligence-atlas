// SPDX-License-Identifier: AGPL-3.0-only
// v2.68 the radius you can defend (wheremath.js): disks for the candidates, the lens-area share, the smallest circle
// holding 80 % of the weight, its words, and the evidence list; plus the country sizes in data/wherewas.json.
import { readFileSync } from 'node:fs';
import { gcKm, diskShare, weightWithin, radiusFor, candidateDisks, defensibleRadius, radiusWords, evidence, rankCountries, TARGET, CITY_KM } from '../../site/app/js/wheremath.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

check('great-circle distance: Lisbon to Madrid about 503 km', near(gcKm([38.72, -9.14], [40.42, -3.70]), 503, 3));
check('a disk inside the circle counts whole, one outside not at all', diskShare(10, 20, 100) === 1 && diskShare(500, 20, 100) === 0);
check('a circle inside the disk holds its share of the area (R²/s²)', near(diskShare(0, 100, 50), 0.25, 1e-9));
check('two equal circles a radius apart overlap by 39.1 % (the lens area)', near(diskShare(100, 100, 100), (2 * Math.PI / 3 - Math.sqrt(3) / 2) / Math.PI, 1e-9));
const one = [{ at: [0, 0], km: 300, w: 1 }];
check('one country-sized disk: 80 % of it lies within √0.8 × its radius (268 km of 300)', near(radiusFor(one, [0, 0]), 300 * Math.sqrt(TARGET), 0.01));
const C = JSON.parse(readFileSync(new URL('../../site/app/data/wherewas.json', import.meta.url))).countries;
check('every country has a size: the United States about 1,770 km, France about 450, Singapore small', near(C.US.r, 1766, 40) && near(C.FR.r, 448, 30) && C.SG.r <= 20 && Object.values(C).every((c) => c.r > 0));
const ranked = [{ cc: 'PT', p: 0.7, why: ['lang', 'drive'] }, { cc: 'ES', p: 0.3, why: ['drive'] }];
const parts = candidateDisks({ PT: { n: 'Portugal', c: [39.6, -8.0], r: 170 }, ES: { n: 'Spain', c: [40.2, -3.6], r: 400 } }, ranked, { place: { cc: 'PT', name: 'Lisbon', lat: 38.72, lng: -9.14 }, placeShare: 0.6 });
check('the photo AI’s city takes its share of its country as a small disk', parts.length === 3 && parts[0].label === 'Lisbon' && parts[0].km === CITY_KM && near(parts[0].w, 0.42, 1e-9) && near(parts.reduce((a, q) => a + q.w, 0), 1, 1e-9), parts);
const r = defensibleRadius(parts);
check('the circle holds 80 % of the weight, and no smaller circle round the same point does', near(weightWithin(parts, r.at, r.km), TARGET, 1e-3) && weightWithin(parts, r.at, r.km * 0.97) < TARGET && !r.wide, r);
check('…and it is the smallest of the candidates’ middles', parts.every((q) => radiusFor(parts, q.at) >= r.km - 1e-6));
const strong = defensibleRadius(candidateDisks({ PT: { n: 'Portugal', c: [39.6, -8.0], r: 170 } }, [{ cc: 'PT', p: 1, why: [] }], { place: { cc: 'PT', name: 'Lisbon', lat: 38.72, lng: -9.14 }, placeShare: 0.95 }));
check('a confident city pick gives a city-sized circle round the city', strong.around === 'Lisbon' && strong.km < CITY_KM, strong);
const exact = defensibleRadius(candidateDisks({}, [], { exact: { lat: -33.857, lng: 151.21 } }));
check('a position in the file: within 50 m', exact.kind === 'exact' && radiusWords(exact.km).startsWith('within') && exact.km < 0.06, exact);
const all = Object.entries(C).map(([cc]) => ({ cc, p: 1 / Object.keys(C).length, why: [] }));
check('with nothing to go on the circle is too wide to be a place', defensibleRadius(candidateDisks(C, all)).wide);
check('radius words round to what the clues support', radiusWords(143.2) === 'within 150 km' && radiusWords(7.4) === 'within 7 km' && radiusWords(1240) === 'within 1,300 km' && radiusWords(0.033) === 'within 35 m');
const rk = rankCountries(C, { drive: 'L', langs: ['es'] });
const ev = evidence(rk.ranked, rk.used, { drive: 'L', langs: ['es'] });
check('the evidence: each clue, what it says, how many countries fit it, for or against the answer', ev.length === 2 && ev.some((e) => e.clue === 'drive' && e.value === 'traffic on the left' && e.fits === 60) && ev.some((e) => !e.agrees), ev);
const jp = rankCountries(C, { drive: 'L', tz: 9, scripts: ['Han', 'Kana'] });
const jr = defensibleRadius(candidateDisks(C, jp.ranked, { used: jp.used }));
check('Japanese writing, left-hand traffic and a UTC+9 clock: about 300 km round the middle of Japan (only Japan fits all three)', jr.around === 'Japan' && near(jr.km, C.JP.r * Math.sqrt(TARGET), 2) && !jr.wide, jr);
const loose = defensibleRadius(candidateDisks(C, jp.ranked));
check('…while counting every country by its ranking weight would only say "somewhere round Asia"', loose.km > 1000, loose.km);
console.log(`SUMMARY ${pass} / ${pass + fail}`);
if (fail) process.exitCode = 1;
