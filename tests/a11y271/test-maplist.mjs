// SPDX-License-Identifier: AGPL-3.0-only
// v2.71 In view, as a list (maplist.js): which things count as in view, their names, how far and which way from the
// middle, one entry per thing, nearest first, and the text a screen reader hears.
import { collect, bearingWords, whereWords, nameOf, horizonDeg, kmBetween, listHtml, MAX_PER } from '../../site/app/js/maplist.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

check('London to Paris is about 344 km', Math.abs(kmBetween(51.5074, -0.1278, 48.8566, 2.3522) - 344) < 3, kmBetween(51.5074, -0.1278, 48.8566, 2.3522));
check('Paris is south-east of London', bearingWords(51.5074, -0.1278, 48.8566, 2.3522) === 'south-east');
check('due north, east, south, west', ['north', 'east', 'south', 'west'].join() === [bearingWords(0, 0, 10, 0), bearingWords(0, 0, 0, 10), bearingWords(0, 0, -10, 0), bearingWords(0, 0, 0, -10)].join());
check('distance words: at the middle, tenths under 10 km, whole under 100, tens above', whereWords(0.4, 'north') === 'at the middle' && whereWords(4.26, 'east') === '4.3 km east' && whereWords(42.4, 'west') === '42 km west' && whereWords(1234, 'south') === '1,230 km south');
check('the horizon: 90° far away, about 25° from 0.1 Earth radii up', Math.abs(horizonDeg(1e9) - 90) < 0.01 && Math.abs(horizonDeg(0.1) - 24.6) < 0.1, horizonDeg(0.1));
check('names: the drawn label first', nameOf({ label: 'ISS', ref: { d: { name: 'ISS (ZARYA)' } } }) === 'ISS');
check('…else the data (title, name, call sign, a quake’s title)', nameOf({ ref: { d: { title: 'Eiffel Tower' } } }) === 'Eiffel Tower' && nameOf({ ref: { d: { call: 'BAW12  ' } } }) === 'BAW12' && nameOf({ ref: { d: { properties: { title: 'M 5.1 - near Lima' } } } }) === 'M 5.1 - near Lima');
check('…else the hover text without its markup', nameOf({ tip: '<b>Port of Rotterdam</b><br>Netherlands', ref: { d: {} } }) === 'Port of Rotterdam · Netherlands');
check('…else the layer’s name', nameOf({ ref: { d: { lat: 1, lng: 2, i: 7 } } }, 'Traffic cameras') === 'Traffic cameras');

const pov = { lat: 48.85, lng: 2.35, altitude: 0.1 };
const a = { lat: 48.86, lng: 2.29 }; const b = { lat: 51.5, lng: -0.12 }; const far = { lat: -33.9, lng: 151.2 };
const shared = { name: 'Same thing' };
const layers = [
  { id: 'landmarks', label: 'Landmarks', items: [{ ...a, ref: { layer: 'landmarks', d: { title: 'Eiffel Tower' } } }, { ...b, ref: { layer: 'landmarks', d: { title: 'Big Ben' } } }, { ...far, ref: { layer: 'landmarks', d: { title: 'Opera House' } } }] },
  { id: 'cities', label: 'Cities', items: [{ lat: 48.85, lng: 2.35, text: 'Paris', ref: { d: shared } }, { lat: 48.85, lng: 2.35, label: 'Paris again', ref: { d: shared } }, { lat: NaN, lng: 0, ref: { d: {} } }, { lat: 1, lng: 1 }] },
  { id: 'empty', label: 'Nothing here', items: [{ ...far, ref: { d: {} } }] },
];
const g = collect(layers, pov);
check('things beyond the horizon are left out, and so are layers with nothing in view', g.length === 2 && !g.some((x) => x.id === 'empty') && !g.flatMap((x) => x.items).some((i) => i.name === 'Opera House'), g.map((x) => x.id));
const lm = g.find((x) => x.id === 'landmarks');
check('nearest the middle first, with how far and which way', lm.items[0].name === 'Eiffel Tower' && lm.items[1].name === 'Big Ben' && lm.items[1].dir === 'north-west' && Math.round(lm.items[1].km / 10) === 34, lm.items);
const ci = g.find((x) => x.id === 'cities');
check('one entry per thing, even when two channels draw it; entries without a place or a reference are skipped', ci.n === 1 && ci.items[0].name === 'Paris', ci);
check('only what is on the screen, when the screen test is given', collect(layers, pov, { onScreen: (lat) => lat < 50 }).find((x) => x.id === 'landmarks').n === 1);
const many = [{ id: 'q', label: 'Quakes', items: Array.from({ length: 80 }, (_, i) => ({ lat: 48 + i * 0.01, lng: 2.35, ref: { d: { title: `Q${i}` } } })) }];
const gm = collect(many, pov);
check(`at most ${MAX_PER} per layer, with the full count kept`, gm[0].items.length === MAX_PER && gm[0].n === 80, [gm[0].items.length, gm[0].n]);
check('the layer with something nearest the middle comes first (Paris before the Eiffel Tower)', collect([...layers, ...many], pov).map((x) => x.id).join() === 'cities,landmarks,q', collect([...layers, ...many], pov).map((x) => x.id));

const h = listHtml(g, 'Paris, France');
check('the summary a screen reader hears: how many things, where, how many layers', /3 things in view around Paris, France, from 2 layers/.test(h) && /aria-live="polite"/.test(h), h.slice(0, 200));
check('each thing is a button in a list under its layer’s heading', (h.match(/<button class="ml-row"/g) || []).length === 3 && (h.match(/<h4 id="ml-h-/g) || []).length === 2 && /<ul class="ml-list">/.test(h));
check('names are escaped', !/<b>/.test(listHtml([{ id: 'x', label: 'X', n: 1, items: [{ name: '<b>x</b>', km: 1, dir: 'north' }] }])));
check('nothing in view says what to do', /Nothing from the layers that are on is in this view/.test(listHtml([])) && /turn on more layers \(L\)/.test(listHtml([])));
check('a long layer says “nearest 30 of 80”', /nearest 30 of 80/.test(listHtml(gm)));

console.log(`SUMMARY ${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
