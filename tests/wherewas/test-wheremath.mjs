// SPDX-License-Identifier: AGPL-3.0-only
// v2.46 "Where was this?": the clue sums (site/app/js/wheremath.js) on made-up inputs with known answers.
import { readFileSync } from 'node:fs';
import { scriptsOf, latinLangs, offsetHours, iso6709, mp4Location, mainsHum, rankCountries, confidence } from '../../site/app/js/wheremath.js';
const C = JSON.parse(readFileSync(new URL('../../site/app/data/wherewas.json', import.meta.url))).countries;
const res = []; const check = (n, ok, info = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}`, ok ? '' : info); };
check('scripts: Cyrillic, Han + Kana, Hangul, Thai', scriptsOf('Москва').join() === 'Cyrillic' && scriptsOf('東京タワー').sort().join() === 'Han,Kana' && scriptsOf('서울').join() === 'Hangul' && scriptsOf('กรุงเทพ').join() === 'Thai', scriptsOf('東京タワー'));
check('Latin languages from sign words', latinLangs('Salida — calle cerrada por obras')[0]?.lang === 'es' && latinLangs('Ausgang: die Straße ist geschlossen')[0]?.lang === 'de', latinLangs('Salida — calle cerrada por obras'));
check('UTC offsets', offsetHours('+09:00') === 9 && offsetHours('-05:30') === -5.5 && offsetHours('x') === null);
check('ISO 6709 positions', JSON.stringify(iso6709('+35.6895+139.6917+040.000/')) === JSON.stringify({ lat: 35.6895, lng: 139.6917, alt: 40 }) && iso6709('+00.0000+000.0000/') === null);
const mp4 = new Uint8Array(200); mp4.set([0, 0, 0, 40, 0xa9, 0x78, 0x79, 0x7a, 0, 18, 0x15, 0xc7], 50); mp4.set(new TextEncoder().encode('-33.8688+151.2093/'), 62);
const loc = mp4Location(mp4.buffer); check('the place a phone wrote into a recording (©xyz)', loc && Math.abs(loc.lat + 33.8688) < 1e-6 && Math.abs(loc.lng - 151.2093) < 1e-6, loc);
const rate = 8000; const tone = (hz) => Float32Array.from({ length: rate * 4 }, (_, i) => 0.02 * Math.sin(2 * Math.PI * hz * i / rate) + 0.01 * Math.sin(2 * Math.PI * 2 * hz * i / rate) + 0.3 * (Math.sin(i * 12.9898) * 43758.5453 % 1));
check('mains hum at 50 Hz and 60 Hz is told apart', mainsHum(tone(50), rate).hz === 50 && mainsHum(tone(60), rate).hz === 60, [mainsHum(tone(50), rate), mainsHum(tone(60), rate)]);
const noise = Float32Array.from({ length: rate * 4 }, (_, i) => Math.sin(i * 78.233) * 43758.5453 % 1);
check('no hum, no answer', mainsHum(noise, rate).hz === null, mainsHum(noise, rate));
let r = rankCountries(C, { drive: 'L', hz: 50, scripts: ['Han', 'Kana'] });
check('left-hand traffic + 50 Hz + Japanese writing → Japan', r.ranked[0].cc === 'JP' && confidence(r.ranked, r.used).level === 3, r.ranked.slice(0, 3));
r = rankCountries(C, { tz: -3, langs: ['pt'] });
check('UTC−3 + Portuguese → Brazil first', r.ranked[0].cc === 'BR', r.ranked.slice(0, 3));
r = rankCountries(C, { drive: 'L' });
check('one weak clue gives a wide guess, not a certainty', confidence(r.ranked, r.used).level === 1 && r.ranked[0].p < 0.1, confidence(r.ranked, r.used));
r = rankCountries(C, { drive: 'R', ai: { FR: 0.7, BE: 0.2, CH: 0.1 } });
check('the app\'s AI guess is weighed in with the clues', r.ranked[0].cc === 'FR' && r.used.includes('ai'), r.ranked.slice(0, 3));
check('every country row has a place, side, hum, offsets', Object.values(C).every((c) => c.p.length === 2 && /[LR]/.test(c.d) && c.hz.length && c.tz.length === 2) && Object.keys(C).length > 200);
console.log(`SUMMARY ${res.filter(Boolean).length} / ${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
