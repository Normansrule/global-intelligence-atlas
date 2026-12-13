// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.55: the arithmetic behind flight status (flightstatus.js). Pure functions, no DOM, so
// tests/flightstatus/test-flightstatusmath.mjs can check them in Node.
// Every number here is either read from a schedule source (AeroDataBox, when the viewer adds a key, or OpenSky's
// flight list) or worked out from the plane's live position and speed. Worked-out values carry est: true and the
// card labels them "estimated". The allowances (taxi times, approach time, turnaround, minimum connection time) are
// typical industry figures, listed in docs/ASSUMPTIONS.md under v2.55.

export const MIN = 60_000;
/** Typical taxi times in minutes, out to the runway and in to the gate (larger airports and big jets take longer). */
export const TAXI = { out: 15, in: 8, inHeavy: 11 };
/** Shortest turnaround at the gate by size class (ICAO wake category: L light, M medium, H heavy, J super). */
export const TURN = { L: 20, M: 35, H: 70, J: 90 };
/** Minimum connection times used when the viewer doesn't give one, in minutes. */
export const MCT = { same: 45, terminal: 75, intl: 90 };
/** On time means within 15 minutes of the schedule (the US Department of Transportation and Eurocontrol use this). */
export const ON_TIME_MIN = 15;

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** Minutes in the air still to go, from the distance left and the ground speed: the last 200 km are flown slower,
 *  descending and on approach (the average of the present speed and a 260 km/h final approach), plus 4 minutes for
 *  sequencing and the landing roll. Null when the plane is on the ground or too slow to judge. */
export function minutesToLanding({ togoKm, kt, ground }) {
  if (ground || togoKm == null || !kt) return null;
  const gs = kt * 1.852; if (gs < 150) return null;
  const slow = (gs + 260) / 2;
  const far = Math.max(0, togoKm - 200); const near = Math.min(togoKm, 200);
  return (far / gs + near / slow) * 60 + 4;
}
/** Minutes since take-off, worked backwards from the distance flown: the first 200 km are a climb at the average of
 *  the present speed and 300 km/h. Only used when no source gives the real take-off time. */
export function minutesSinceTakeoff({ doneKm, kt }) {
  if (doneKm == null || !kt) return null;
  const gs = Math.max(300, kt * 1.852); const climb = (gs + 300) / 2;
  return (Math.min(doneKm, 200) / climb + Math.max(0, doneKm - 200) / gs) * 60;
}
/** A typical gate-to-gate time for a flight of this great-circle length, in minutes (40 minutes of taxi, climb and
 *  approach plus 13.5 km a minute, about 810 km/h). Used only to compare with "a typical flight this long". */
export const typicalBlockMin = (km) => (km == null ? null : 40 + km / 13.5);

/** Parses the times sources give: ISO strings, AeroDataBox's "2026-12-02 10:05Z" / "2026-12-02 11:05+01:00", or
 *  Unix seconds. Returns milliseconds or null. */
export function parseTime(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v < 1e11 ? v * 1000 : v;
  if (typeof v === 'object') return parseTime(v.utc ?? v.local ?? null);
  const s = String(v).trim().replace(' ', 'T').replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
  const t = Date.parse(s); return Number.isFinite(t) ? t : null;
}
/** Delay in whole minutes (positive late, negative early). */
export const delayMin = (best, sched) => (best == null || sched == null ? null : Math.round((best - sched) / MIN));
/** Words and a tone for a delay: on time within 5 minutes either way (as flight boards show it). */
export function delayWords(d) {
  if (d == null) return { text: 'No schedule', tone: 'none' };
  if (Math.abs(d) <= 5) return { text: 'On time', tone: 'ok' };
  const h = Math.abs(d) >= 60 ? `${Math.floor(Math.abs(d) / 60)} h ${String(Math.abs(d) % 60).padStart(2, '0')} min` : `${Math.abs(d)} min`;
  if (d < 0) return { text: `${h} early`, tone: 'ok' };
  return { text: `${h} late`, tone: d >= 45 ? 'bad' : 'warn' };
}

/**
 * Everything the card shows about times, from what is known. `live` is the plane now (lat/lng not needed here):
 * { doneKm, togoKm, kt, ground, wake }. `sched` is a schedule record (normalised AeroDataBox or OpenSky, may be
 * null). `now` in ms. Returns gate and runway times at both ends, each { sched, best, src } where src is 'live'
 * (reported by the source), 'est' (worked out here) or null, plus the delays and the phase index for the timeline.
 */
export function flightTimes(live, sched, now) {
  const S = sched ?? {}; const heavy = live.wake === 'H' || live.wake === 'J';
  const dep = { sched: S.depSched ?? null, best: null, src: null };
  const off = { sched: null, best: null, src: null };
  const on = { sched: null, best: null, src: null };
  const arr = { sched: S.arrSched ?? null, best: null, src: null };
  // departure: the source's actual or revised time, else worked back from the distance flown
  if (S.takeoff != null) { off.best = S.takeoff; off.src = 'live'; }
  if (S.depActual != null) { dep.best = S.depActual; dep.src = 'live'; }
  if (!live.ground && off.best == null) { const m = minutesSinceTakeoff(live); if (m != null) { off.best = now - m * MIN; off.src = 'est'; } }
  if (dep.best == null && off.best != null) { dep.best = off.best - TAXI.out * MIN; dep.src = 'est'; }
  if (off.best == null && dep.best != null && !live.ground) { off.best = dep.best + TAXI.out * MIN; off.src = 'est'; }
  if (dep.best == null && live.ground) { dep.best = S.depRevised ?? dep.sched; dep.src = S.depRevised != null ? 'live' : dep.sched != null ? 'sched' : null; }
  // arrival: from live position and speed (preferred while flying: it moves with the wind), the source's otherwise
  const m = minutesToLanding(live);
  if (m != null) { on.best = now + m * MIN; on.src = 'est'; arr.best = on.best + (heavy ? TAXI.inHeavy : TAXI.in) * MIN; arr.src = 'est'; }
  else if (S.arrRevised != null) { arr.best = S.arrRevised; arr.src = 'live'; on.best = arr.best - (heavy ? TAXI.inHeavy : TAXI.in) * MIN; on.src = 'est'; }
  else if (live.ground && arr.sched != null && dep.best != null && dep.sched != null) { arr.best = arr.sched + (dep.best - dep.sched); arr.src = 'est'; }
  const srcArr = S.arrRevised ?? null; // what the airline or airport says, shown beside our estimate
  if (dep.sched != null) off.sched = dep.sched + TAXI.out * MIN;
  if (arr.sched != null) on.sched = arr.sched - (heavy ? TAXI.inHeavy : TAXI.in) * MIN;
  const depDelay = delayMin(dep.best, dep.sched); const arrDelay = delayMin(arr.best, arr.sched);
  // compared with a typical flight this long, when there's no schedule but the take-off time is real
  const total = live.doneKm != null && live.togoKm != null ? live.doneKm + live.togoKm : null;
  const typical = off.src === 'live' && on.best != null && total != null ? Math.round((on.best - off.best) / MIN + TAXI.out + TAXI.in - typicalBlockMin(total)) : null;
  return { dep, off, on, arr, depDelay, arrDelay, srcArr, typicalDiff: typical, phase: phaseIndex(live, now, { off, on }) };
}
/** Where the flight is on the timeline: 0 at the gate, 1 taxiing out, 2 climbing, 3 cruising, 4 descending, 5 landed. */
export function phaseIndex(live, now, t) {
  if (live.ground) return (live.doneKm ?? 0) > 50 && (live.togoKm ?? 1e9) < 30 ? 5 : (live.kt ?? 0) > 3 ? 1 : 0;
  if (live.vs > 400 && (live.doneKm ?? 1e9) < 300) return 2;
  if (live.vs < -400 || (live.togoKm != null && live.togoKm < 150)) return 4;
  return 3;
}

/**
 * Connection risk. arrBest: when this plane is expected at the gate (ms). nextDep: the connecting flight's
 * departure (ms). kind: 'same' | 'terminal' | 'intl' or a number of minutes (the airport's published minimum).
 * Returns the spare minutes after the minimum connection time and a verdict.
 */
export function connection(arrBest, nextDep, kind = 'same') {
  if (arrBest == null || nextDep == null) return null;
  const mct = typeof kind === 'number' ? kind : MCT[kind] ?? MCT.same;
  const gap = Math.round((nextDep - arrBest) / MIN); const spare = gap - mct;
  const level = gap < 0 ? 'missed' : spare < 0 ? 'risk' : spare < 20 ? 'tight' : 'ok';
  const text = { missed: 'You land after it leaves', risk: 'At risk', tight: 'Tight', ok: 'Comfortable' }[level];
  return { gap, mct, spare, level, text };
}
/** When this aircraft could leave again from where it is going: at the gate plus the shortest turnaround. */
export function nextReady(arrBest, wake) { return arrBest == null ? null : arrBest + (TURN[wake] ?? TURN.M) * MIN; }
/** For a next flight with a schedule: how late it would leave if the aircraft is the one flying it. */
export function knockOn(arrBest, wake, nextDepSched) {
  const ready = nextReady(arrBest, wake); if (ready == null || nextDepSched == null) return null;
  const late = Math.round((ready - nextDepSched) / MIN);
  return { ready, late: Math.max(0, late), slack: Math.max(0, -late) };
}

/** On-time record from past flights [{ arrSched, arrActual, cancelled }]: share within 15 minutes, average and
 *  worst delay, cancellations. Flights with no actual time (and not cancelled) are left out. */
export function onTimeRecord(past) {
  const done = (past ?? []).filter((f) => f.cancelled || (f.arrSched != null && f.arrActual != null));
  if (!done.length) return null;
  const flown = done.filter((f) => !f.cancelled); const d = flown.map((f) => delayMin(f.arrActual, f.arrSched));
  const onTime = d.filter((x) => x <= ON_TIME_MIN).length;
  return {
    n: done.length, flown: flown.length, cancelled: done.length - flown.length,
    onTimePct: flown.length ? Math.round((onTime / done.length) * 100) : 0,
    avgDelay: d.length ? Math.round(d.reduce((s, x) => s + Math.max(0, x), 0) / d.length) : null,
    worst: d.length ? Math.max(...d) : null, delays: d,
  };
}

/** AeroDataBox flight record → the shape above (fields documented at aerodatabox.com, "FlightContract"). */
export function fromAeroDataBox(f) {
  if (!f) return null;
  const D = f.departure ?? {}; const A = f.arrival ?? {};
  const apt = (x) => x?.airport && { iata: x.airport.iata ?? null, icao: x.airport.icao ?? null, name: x.airport.name ?? x.airport.shortName ?? null, city: x.airport.municipalityName ?? null, tz: x.airport.timeZone ?? null };
  const status = String(f.status ?? 'Unknown');
  return {
    source: 'aerodatabox', number: f.number ?? null, status,
    cancelled: /^Cancel/i.test(status), diverted: /^Divert/i.test(status),
    from: apt(D), to: apt(A),
    depSched: parseTime(D.scheduledTime), depRevised: parseTime(D.revisedTime), depActual: /Departed|EnRoute|Approaching|Arrived|Diverted/.test(status) ? parseTime(D.revisedTime) : null,
    takeoff: parseTime(D.runwayTime),
    arrSched: parseTime(A.scheduledTime), arrRevised: parseTime(A.revisedTime) ?? parseTime(A.predictedTime), arrActual: /Arrived/.test(status) ? parseTime(A.revisedTime) ?? parseTime(A.runwayTime) : null,
    depTerminal: D.terminal ?? null, depGate: D.gate ?? null, checkIn: D.checkInDesk ?? null,
    arrTerminal: A.terminal ?? null, arrGate: A.gate ?? null, belt: A.baggageBelt ?? null,
    reg: f.aircraft?.reg ?? null, hex: f.aircraft?.modeS?.toLowerCase?.() ?? null, model: f.aircraft?.model ?? null,
    callsign: f.callSign ?? null, updated: parseTime(f.lastUpdatedUtc),
  };
}
/** OpenSky "flights by aircraft" record → the shape above. OpenSky's times are when receivers first and last heard
 *  the plane (close to take-off and landing, not gate times), and its airports are its own estimates. */
export function fromOpenSky(f) {
  if (!f) return null;
  return { source: 'opensky', takeoff: parseTime(f.firstSeen), arrActual: f.lastSeen ? parseTime(f.lastSeen) : null, fromIcao: f.estDepartureAirport ?? null, toIcao: f.estArrivalAirport ?? null, callsign: (f.callsign ?? '').trim() || null };
}
/** Picks, from a list of a flight number's records, the one this plane is flying now: the one whose departure is
 *  nearest before now (or nearest at all), matching the aircraft when the source says which. */
export function pickCurrent(list, now, hex) {
  const xs = (list ?? []).filter(Boolean);
  const mine = hex ? xs.filter((f) => !f.hex || f.hex === hex) : xs;
  const pool = mine.length ? mine : xs;
  let best = null; let score = Infinity;
  for (const f of pool) {
    const t = f.takeoff ?? f.depActual ?? f.depRevised ?? f.depSched; if (t == null) continue;
    const s = t <= now ? now - t : (t - now) * 3; // a flight that hasn't left yet is a worse guess for a plane in the air
    if (s < score) { score = s; best = f; }
  }
  return best;
}
/** The aircraft's next flight after this one: the earliest scheduled departure from where this one lands, after it. */
export function pickNext(list, current) {
  if (!current) return null;
  const after = current.arrSched ?? current.depSched ?? 0; const at = current.to?.icao ?? current.to?.iata;
  return (list ?? []).filter((f) => f && f.depSched != null && f.depSched > after && f !== current && (!at || (f.from?.icao ?? f.from?.iata) === at))
    .sort((a, b) => a.depSched - b.depSched)[0] ?? null;
}
/** The day-of-month range for AeroDataBox's history call: the seven days before `now`, as local dates. */
export function historyRange(now) {
  const d = (t) => new Date(t).toISOString().slice(0, 10);
  return [d(now - 7 * 86_400_000), d(now - 86_400_000)];
}
export const clampPct = (x) => clamp(Math.round(x), 0, 100);
