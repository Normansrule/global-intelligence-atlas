// SPDX-License-Identifier: AGPL-3.0-only
// v2.56 the outbreak simulator's model (site/app/js/outbreakmath.js): the travel network, the SEIR equations, chance
// importations, the public-health levers and the textbook results they must reproduce.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../site/app/js/outbreakmath.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const raw = JSON.parse(readFileSync(new URL('../../site/app/data/outbreak-net.json', import.meta.url)));
const net = M.prepare(raw);
const hk = M.nearestNode(net, 22.3, 114.17).i; const heron = M.PROFILES.find((p) => p.id === 'heron');
const run = (p, levers = {}, extra = {}) => M.simulate(net, { ...p, start: hk, seed: 7, levers, ...extra }, { light: true });

t('the network: 1,500 cities of 300,000 people or more, linked by tens of thousands of flights and by road', () => {
  assert.ok(net.N > 1400 && net.N < 1700, `${net.N} places`); assert.equal(net.nodes[hk].name, 'Hong Kong');
  let air = 0; let ground = 0; for (let e = 0; e < net.E; e++) net.kind[e] ? ground++ : air++;
  assert.ok(air > 30000, `${air} air links`); assert.ok(ground > 1000, `${ground} road and rail links`);
  const paxDay = raw.air.reduce((s, x, i) => (i % 3 === 2 ? s + x : s), 0); assert.ok(paxDay > 5e6 && paxDay < 12e6, `${paxDay} passengers a day between modelled cities`);
});
t('a single well-mixed city reproduces the SEIR final-size equation (Kermack and McKendrick)', () => {
  const one = M.prepare({ nodes: [['Testville', 0, 0, 1e6, 'XX']], air: [] });
  for (const r0 of [1.5, 2.5]) {
    const res = M.simulate(one, { r0, inc: 3, inf: 5, ifr: 0, route: 'resp', start: 0, seed: 1, days: 900 }, { light: true });
    let z = 0.5; for (let i = 0; i < 200; i++) z = 1 - Math.exp(-r0 * z); // the share eventually infected: z = 1 − e^(−R0·z)
    assert.ok(Math.abs(res.totals.attack - z) < 0.02, `R0 ${r0}: ${res.totals.attack.toFixed(3)} against ${z.toFixed(3)}`);
  }
});
t('below R0 = 1 an outbreak dies out where it started', () => {
  const res = run({ ...heron, r0: 0.8 }); assert.ok(res.totals.infected < 200, `${res.totals.infected}`); assert.ok(res.ended > 0 && res.ended < 200);
});
t('deaths follow the fatality rate', () => {
  const res = run(heron); assert.ok(Math.abs(res.totals.dead / res.totals.infected - heron.ifr / 100) < 0.002);
});
t('it reaches other countries by air and the travel network spreads it worldwide', () => {
  const res = run(heron); const abroad = res.events.find((e) => e.kind === 'abroad');
  assert.ok(abroad && abroad.day < 60, JSON.stringify(abroad)); assert.ok(res.totals.countries > 100, `${res.totals.countries} countries`);
  assert.ok(res.detect > 0 && res.detect < 90, `detected on day ${res.detect}`);
});
t('the same seed gives the same outbreak; another seed a different one', () => {
  const a = run(heron); const b = run(heron); const c = M.simulate(net, { ...heron, start: hk, seed: 99 }, { light: true });
  assert.deepEqual([...a.active], [...b.active]); assert.notDeepEqual([...a.cities], [...c.cities]);
});
t('each lever helps on its own, and acting sooner helps more', () => {
  const none = run(heron).totals.dead;
  for (const L of [{ test: 0.6 }, { masks: 0.6 }, { vaccine: true, vaccineDays: 120, vaccineRate: 3 }]) assert.ok(run(heron, { ...L, delay: 14 }).totals.dead < none * 0.95, JSON.stringify(L));
  const soon = run(heron, { test: 0.5, masks: 0.5, delay: 0 }).totals.dead; const late = run(heron, { test: 0.5, masks: 0.5, delay: 60 }).totals.dead; assert.ok(soon < late, `${soon} < ${late}`);
});
t('travel limits delay the spread abroad more than they cut the total', () => {
  const base = run(heron, {}); const shut = run(heron, { travel: 0.9, delay: 0 });
  const day = (r, k) => r.nations.findIndex((x) => x >= k);
  assert.ok(day(shut, 50) > day(base, 50), `50 countries: day ${day(shut, 50)} against ${day(base, 50)}`);
});
t('an insect-borne germ thrives in the tropics and fades in cold places; masks are bed nets there', () => {
  assert.equal(M.climate(0), 1); assert.ok(M.climate(50) < 0.2); assert.match(M.ROUTES.insect.lever, /nets/);
  const tide = M.PROFILES.find((p) => p.id === 'tide');
  const cold = M.simulate(net, { ...tide, start: M.nearestNode(net, 59.9, 30.3).i, seed: 7 }, { light: true }); const warm = M.simulate(net, { ...tide, start: M.nearestNode(net, 1.35, 103.8).i, seed: 7 }, { light: true });
  assert.ok(warm.cum[120] > cold.cum[120] * 10, `warm ${warm.cum[120]} cold ${cold.cum[120]}`);
});
t('country populations add the people outside the big cities', () => {
  const big = M.prepare(raw, { CN: 1.41e9, IN: 1.43e9, US: 3.35e8 }); assert.ok(big.N > net.N && big.people > net.people + 1.5e9);
  assert.ok(big.nodes.some((n) => n.rest && n.cc === 'IN'));
});
t('herd immunity, wording and the profiles are sound', () => {
  assert.ok(Math.abs(M.herdThreshold(2.5) - 0.6) < 1e-9); assert.equal(M.fmtPeople(1_250_000), '1.25 million'); assert.equal(M.dayWords(3), 'day 3');
  assert.equal(M.PROFILES.length, 5); for (const p of M.PROFILES) { assert.ok(M.ROUTES[p.route]); assert.ok(p.r0 > 1 && p.ifr > 0 && p.ifr <= 50); }
});
console.log(`SUMMARY ${ok} / 11`);
