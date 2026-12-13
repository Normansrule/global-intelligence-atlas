// SPDX-License-Identifier: AGPL-3.0-only
// v2.55 flight status arithmetic (site/app/js/flightstatusmath.js): landing and take-off estimates from live position
// and speed, delays against the schedule, connection risk, the aircraft's next flight and the on-time record.
import assert from 'node:assert/strict';
import * as M from '../../site/app/js/flightstatusmath.js';

let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const near = (x, lo, hi, what) => assert.ok(x >= lo && x <= hi, `${what}: ${x}`);
const NOW = Date.parse('2026-12-02T12:00:00Z');

t('landing estimate: 1,000 km to go at 480 kt is about 1 h 22 min (cruise, then a slower approach)', () => {
  const m = M.minutesToLanding({ togoKm: 1000, kt: 480, ground: false });
  near(m, 75, 90, 'minutes'); // 800 km at 889 km/h = 54 min, 200 km at 574 km/h = 21 min, + 4
  assert.equal(M.minutesToLanding({ togoKm: 1000, kt: 480, ground: true }), null);
  assert.equal(M.minutesToLanding({ togoKm: 1000, kt: 60 }), null); // too slow to judge
});
t('take-off worked back from 2,000 km flown at 480 kt: about 2 h 20 min ago', () => near(M.minutesSinceTakeoff({ doneKm: 2000, kt: 480 }), 130, 150, 'minutes'));
t('AeroDataBox times parse, with Z, offsets and a space', () => {
  assert.equal(M.parseTime('2026-12-02 10:05Z'), Date.parse('2026-12-02T10:05:00Z'));
  assert.equal(M.parseTime('2026-12-02 11:05+01:00'), Date.parse('2026-12-02T10:05:00Z'));
  assert.equal(M.parseTime({ utc: '2026-12-02 10:05Z', local: 'x' }), Date.parse('2026-12-02T10:05:00Z'));
  assert.equal(M.parseTime(1764669900), 1764669900000); assert.equal(M.parseTime(''), null);
});
t('delay words: within 5 min is on time; early; late; 45+ min is shown as bad', () => {
  assert.equal(M.delayWords(4).text, 'On time'); assert.equal(M.delayWords(-12).text, '12 min early');
  assert.deepEqual(M.delayWords(20), { text: '20 min late', tone: 'warn' }); assert.deepEqual(M.delayWords(95), { text: '1 h 35 min late', tone: 'bad' });
});
t('in the air with a schedule: arrival from the live estimate, delay against the timetable, reported take-off kept', () => {
  const sched = M.fromAeroDataBox({ number: 'BA 117', status: 'EnRoute', departure: { airport: { iata: 'LHR', timeZone: 'Europe/London' }, scheduledTime: { utc: '2026-12-02 09:00Z' }, revisedTime: { utc: '2026-12-02 09:20Z' }, runwayTime: { utc: '2026-12-02 09:38Z' }, terminal: '5', gate: 'B42' }, arrival: { airport: { iata: 'JFK', timeZone: 'America/New_York' }, scheduledTime: { utc: '2026-12-02 13:00Z' }, terminal: '7' }, aircraft: { reg: 'G-STBA', modeS: '406B70' } });
  assert.equal(sched.depGate, 'B42'); assert.equal(sched.hex, '406b70'); assert.equal(sched.depActual, Date.parse('2026-12-02T09:20:00Z'));
  const T = M.flightTimes({ doneKm: 2500, togoKm: 1000, kt: 480, vs: 0, ground: false, wake: 'H' }, sched, NOW);
  assert.equal(T.off.src, 'live'); assert.equal(T.off.best, Date.parse('2026-12-02T09:38:00Z')); assert.equal(T.depDelay, 20);
  assert.equal(T.arr.src, 'est'); near(T.arrDelay, 20, 45, 'arrival delay'); assert.equal(T.phase, 3);
});
t('no schedule: times are estimates and there is no delay to claim', () => {
  const T = M.flightTimes({ doneKm: 300, togoKm: 900, kt: 450, vs: 1500, ground: false, wake: 'M' }, null, NOW);
  assert.equal(T.dep.src, 'est'); assert.equal(T.arr.src, 'est'); assert.equal(T.arrDelay, null); assert.equal(T.typicalDiff, null);
  assert.ok(T.dep.best < T.off.best && T.off.best < NOW && NOW < T.on.best && T.on.best < T.arr.best);
});
t('connections: comfortable, tight, at risk, missed; a published minimum can be given in minutes', () => {
  const arr = NOW; const at = (m) => arr + m * M.MIN;
  assert.equal(M.connection(arr, at(120), 'same').level, 'ok'); assert.equal(M.connection(arr, at(55), 'same').level, 'tight');
  assert.equal(M.connection(arr, at(60), 'intl').level, 'risk'); assert.equal(M.connection(arr, at(-5)).level, 'missed');
  assert.equal(M.connection(arr, at(40), 30).spare, 10);
});
t('the next flight: a 35-minute turn for a narrow-body; knock-on delay when it lands late', () => {
  assert.equal(M.nextReady(NOW, 'M'), NOW + 35 * M.MIN); assert.equal(M.nextReady(NOW, 'J'), NOW + 90 * M.MIN);
  assert.deepEqual(M.knockOn(NOW, 'M', NOW + 20 * M.MIN), { ready: NOW + 35 * M.MIN, late: 15, slack: 0 });
  const cur = { to: { icao: 'KJFK' }, arrSched: NOW }; const list = [{ from: { icao: 'EGLL' }, depSched: NOW + 1 }, { from: { icao: 'KJFK' }, depSched: NOW + 7200_000, number: 'BA 112' }, { from: { icao: 'KJFK' }, depSched: NOW + 3600_000, number: 'BA 114' }];
  assert.equal(M.pickNext(list, cur).number, 'BA 114');
});
t('on-time record: share within 15 minutes, cancellations count against it', () => {
  const h = (d) => ({ arrSched: NOW, arrActual: NOW + d * M.MIN });
  const r = M.onTimeRecord([h(-5), h(10), h(40), h(16), { cancelled: true }, { arrSched: NOW }]);
  assert.equal(r.n, 5); assert.equal(r.cancelled, 1); assert.equal(r.onTimePct, 40); assert.equal(r.worst, 40); assert.equal(r.avgDelay, 17);
});
t('picking today’s flight from a list prefers the one that left last, and this airframe', () => {
  const l = [{ depSched: NOW - 30 * 3600_000, hex: 'abc' }, { depSched: NOW - 2 * 3600_000, hex: 'abc', id: 1 }, { depSched: NOW + 3600_000, hex: 'abc' }, { depSched: NOW - 3600_000, hex: 'zzz' }];
  assert.equal(M.pickCurrent(l, NOW, 'abc').id, 1);
});
console.log(`SUMMARY ${ok} / 10`);
