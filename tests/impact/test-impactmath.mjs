// SPDX-License-Identifier: AGPL-3.0-only
// v2.51 the impact simulator's physics (site/app/js/impactmath.js): blast, heat, radiation, fallout, the asteroid's
// entry and break-up, craters, ocean waves and the rough count of people. Checked against published reference points.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../site/app/js/impactmath.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const ring = (fx, id) => fx.rings.find((r) => r.id === id)?.km;
const near = (x, lo, hi, what) => assert.ok(x >= lo && x <= hi, `${what}: ${x}`);
const rows = JSON.parse(readFileSync(new URL('../../site/app/data/cities.json', import.meta.url))).rows;

t('Hiroshima: fireball about 200 m, 5 psi about 1.2 km, burns about 2 km, 500 rem about 1.2 km', () => {
  const fx = M.nukeEffects({ kt: 15, burst: 'air', hob: 600 });
  near(ring(fx, 'fireball'), 0.15, 0.25, 'fireball'); near(ring(fx, 'psi5'), 1.0, 1.5, '5 psi'); near(ring(fx, 'thermal'), 1.6, 2.6, 'third-degree'); near(ring(fx, 'rad'), 1.0, 1.4, '500 rem');
  assert.equal(fx.crater, 0); assert.equal(fx.fallout.length, 0); // a high airburst leaves no crater and little fallout
});
t('blast scales with the cube root of the yield; heat reaches further for big bombs', () => {
  const a = M.rangeForPressure(5 * 6894.76, 1); const b = M.rangeForPressure(5 * 6894.76, 1000);
  near(b / a, 9.9, 10.1, 'ratio of 5 psi ranges for 1000×');
  const mt = M.nukeEffects({ kt: 1000, burst: 'air' }); near(ring(mt, 'psi5'), 4, 6.5, '1 Mt 5 psi'); near(ring(mt, 'thermal'), 8, 13, '1 Mt third-degree');
  assert.ok(M.thirdDegreeCal(1000) > M.thirdDegreeCal(1));
});
t('a surface burst digs a crater and drops fallout downwind, longer in a stronger wind', () => {
  const s = M.nukeEffects({ kt: 1000, burst: 'surface', windKmh: 24, windFrom: 270 });
  near(s.crater, 300, 500, 'crater diameter m'); assert.equal(s.fallout.length, 3); assert.equal(s.fallout[0].bearing, 90);
  assert.ok(s.fallout[2].lengthKm > s.fallout[0].lengthKm);
  const w = M.nukeEffects({ kt: 1000, burst: 'surface', windKmh: 60, windFrom: 270 }); assert.ok(w.fallout[1].lengthKm > s.fallout[1].lengthKm);
  near(M.cloudTopKm(50000), 60, 68, 'Tsar Bomba cloud top km'); near(M.cloudTopKm(15), 10, 13, 'Hiroshima cloud top km');
});
t('Chelyabinsk bursts high in the sky: no crater, about half a megaton, a few kPa on the ground', () => {
  const fx = M.asteroidEffects(M.ROCKS.find((r) => r.id === 'chelyabinsk'));
  near(fx.mt, 0.4, 0.6, 'Mt'); near(fx.burstKm, 22, 40, 'burst altitude km'); assert.equal(fx.crater, null);
  near(M.overpressure(0, fx.kt, fx.burstKm * 1000), 1000, 6000, 'ground-zero Pa'); assert.ok(ring(fx, 'glass') > 10);
});
t('Meteor Crater: an iron reaches the ground and digs about 1.2 km', () => {
  const fx = M.asteroidEffects(M.ROCKS.find((r) => r.id === 'barringer'));
  assert.equal(fx.burstKm, null); near(fx.crater.diameter, 1000, 1700, 'crater m'); assert.ok(fx.crater.simple); near(fx.magnitude, 4.5, 6, 'magnitude');
});
t('Tunguska bursts a few km up; Chicxulub makes a complex crater 100+ km wide', () => {
  const tu = M.asteroidEffects(M.ROCKS.find((r) => r.id === 'tunguska')); near(tu.burstKm, 2, 12, 'Tunguska burst km'); assert.ok(ring(tu, 'psi1') > 20);
  const cx = M.asteroidEffects(M.ROCKS.find((r) => r.id === 'chicxulub')); assert.ok(!cx.crater.simple); near(cx.crater.diameter / 1000, 80, 200, 'Chicxulub km'); near(cx.magnitude, 9, 11, 'magnitude');
  assert.ok(cx.everyYears > 1e7 && tu.everyYears < 2000, `${cx.everyYears} ${tu.everyYears}`);
});
t('in the ocean: a wave that shrinks with distance, and a deep sea can swallow the crater', () => {
  const fx = M.asteroidEffects({ d: 340, rho: 3200, v: 12.6, angle: 45, water: true, depth: 4000 });
  assert.ok(fx.tsunami && fx.wave100 > fx.wave1000 && fx.wave1000 > 0.5, JSON.stringify([fx.wave100, fx.wave1000]));
  assert.ok(fx.tsunami.rimWaveM <= 4000);
  const shallow = M.asteroidEffects({ d: 340, rho: 3200, v: 12.6, angle: 45, water: true, depth: 100 }); assert.ok(shallow.crater);
});
t('people: a city hit counts thousands, open ocean counts none, a bigger bomb counts more', () => {
  const lb = M.WEAPONS.find((w) => w.id === 'littleboy');
  const paris = M.casualties(48.8566, 2.3522, M.nukeEffects(lb), rows); assert.ok(paris.dead > 10000 && paris.hurt > paris.dead * 0.5, JSON.stringify(paris).slice(0, 120)); assert.equal(paris.cities[0].name, 'Paris');
  const sea = M.casualties(0, -30, M.nukeEffects(lb), rows); assert.equal(sea.dead + sea.hurt, 0);
  const big = M.casualties(48.8566, 2.3522, M.nukeEffects({ kt: 1000, burst: 'air' }), rows); assert.ok(big.dead > paris.dead * 3);
  const ch = M.casualties(55.15, 61.4, M.asteroidEffects(M.ROCKS.find((r) => r.id === 'chelyabinsk')), rows); assert.equal(Math.round(ch.dead), 0); near(ch.hurt, 300, 10000, 'Chelyabinsk hurt');
});
t('geometry and words', () => {
  const [a, b] = M.destination(10, 20, 90, 500); near(M.gcKm(10, 20, a, b), 499.9, 500.1, 'round trip');
  const c = M.circle(0, 0, 100, 8); assert.equal(c.length, 9); for (const [x, y] of c) near(M.gcKm(0, 0, x, y), 99.9, 100.1, 'circle');
  const p = M.plume(0, 0, 90, 100, 20, 5); assert.ok(p.some(([, y]) => y > 0.85)); // reaches ~100 km east
  assert.equal(M.fmtEnergy(15), '15 kilotons of TNT'); assert.equal(M.fmtEnergy(1200), '1.2 megatons of TNT'); assert.equal(M.fmtEnergy(0.02), '20 tonnes of TNT');
  assert.equal(M.fmtPeople(0.2), 'none'); assert.equal(M.fmtPeople(2.3e6), '2.3 million');
  near(M.ktFromSlider(M.sliderFromKt(15)), 14.8, 15.2, 'slider');
});
console.log(`SUMMARY ${ok} / ${ok}`);
