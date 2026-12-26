// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.56: the outbreak simulator's model. A HYPOTHETICAL, EDUCATIONAL model of how an
// infection could travel between the world's cities, and how a public-health response changes that. The pathogens
// are fictional and generic (four numbers and a route); nothing here describes, or helps with, any real agent.
//
// The model is a metapopulation SEIR model, the textbook approach behind global travel models such as GLEAM
// (Balcan et al., 2009) and the airline-network studies of Colizza et al. (2006) and Brockmann & Helbing (2013):
//   - every city is one well-mixed population, split into Susceptible, Exposed (infected, not yet infectious),
//     Infectious and Removed (recovered or dead), with vaccinated people moved out of Susceptible;
//   - inside a city new infections are beta * S * I / N a day, with beta = R0 / (days infectious) (Kermack &
//     McKendrick, 1927; Anderson & May, 1991);
//   - between cities, people who are infected but not yet sick (and some who are) travel on the scheduled flights in
//     data/outbreak-net.json and, over short distances, by road and rail (a gravity-style link between neighbours);
//   - the first infected traveller to reach a city is a matter of chance (a Poisson draw from a seeded random number
//     generator, so the same settings always give the same run); after that the flows are averaged.
// Every assumption and number is listed in docs/ASSUMPTIONS.md (v2.56).

/** How the infection passes from person to person, and which everyday measure slows it. */
export const ROUTES = {
  resp: { label: 'Respiratory', what: 'Through the air: coughs, sneezes and shared rooms.', lever: 'Masks and distancing', leverEff: 0.45, isoEff: 0.6, climate: false, travelSick: 0.25 },
  contact: { label: 'Close contact', what: 'Through touch and body fluids, mostly among households and carers.', lever: 'Protective gear and safe care', leverEff: 0.55, isoEff: 0.8, climate: false, travelSick: 0.1 },
  insect: { label: 'Insect-borne', what: 'Carried between people by mosquitoes, so it thrives where it is warm.', lever: 'Bed nets, repellent and mosquito control', leverEff: 0.5, isoEff: 0.3, climate: true, travelSick: 0.25 },
};

/** Fictional pathogen profiles, chosen to show different shapes of outbreak. Not modelled on any real agent. */
export const PROFILES = [
  { id: 'kestrel', name: 'Kestrel (mild and fast)', route: 'resp', r0: 1.5, inc: 2, inf: 4, ifr: 0.1, note: 'Spreads quickly but rarely kills, like a bad winter season. Hard to stop, easy to survive.' },
  { id: 'heron', name: 'Heron (a pandemic test)', route: 'resp', r0: 2.8, inc: 4, inf: 7, ifr: 0.7, note: 'Passes on before people feel ill, so it is on planes before anyone knows. The classic planning scenario.' },
  { id: 'ember', name: 'Ember (severe, slow)', route: 'contact', r0: 1.8, inc: 9, inf: 9, ifr: 30, note: 'Very dangerous to the people who catch it, but only spreads through close contact, so isolation works well.' },
  { id: 'tide', name: 'Tide (insect-borne)', route: 'insect', r0: 2.4, inc: 6, inf: 6, ifr: 0.2, note: 'Needs mosquitoes, so it takes hold in warm places and fizzles in cold ones.' },
  { id: 'glass', name: 'Glass (extremely contagious)', route: 'resp', r0: 9, inc: 10, inf: 8, ifr: 0.05, note: 'One of the most contagious profiles possible but rarely fatal. Vaccination matters most.' },
];

export const DEFAULT_LEVERS = { test: 0, travel: 0, masks: 0, vaccine: false, vaccineDays: 300, vaccineRate: 2, delay: 14 };
export const DETECT_AT = 1000;   // the outbreak is noticed once about this many people have been infected
export const VAX_EFFICACY = 0.9; // share of vaccinated people protected
export const VAX_CAP = 0.8;      // the most of any city's people who will be vaccinated
export const DAYS = 540;         // the simulation runs for 18 months

const D2R = Math.PI / 180;
export const gcKm = (a, b, c, d) => { const x = Math.sin(((c - a) * D2R) / 2) ** 2 + Math.cos(a * D2R) * Math.cos(c * D2R) * Math.sin(((d - b) * D2R) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };

/** A small, fast, seeded random number generator (mulberry32), so a run can be repeated exactly. */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A Poisson draw with mean m (Knuth's method; a normal approximation for large m). */
export function poisson(m, rand) {
  if (m <= 0) return 0; if (m > 30) return Math.max(0, Math.round(m + Math.sqrt(m) * gauss(rand)));
  const L = Math.exp(-m); let k = 0; let p = 1; do { k++; p *= rand(); } while (p > L); return k - 1;
}
const gauss = (rand) => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());

/** How well mosquitoes do at a latitude: full in the tropics, fading to a tenth by 40 degrees (approximation). */
export const climate = (lat) => { const a = Math.abs(lat); return a <= 20 ? 1 : a >= 40 ? 0.1 : 1 - (0.9 * (a - 20)) / 20; };

/**
 * Turns the JSON network into typed arrays, adds road and rail links between neighbouring cities, and (when country
 * populations are known) a "rest of the country" population for everyone who lives outside the big cities.
 * @param {{nodes: Array, air: number[]}} raw  data/outbreak-net.json
 * @param {Record<string, number>} [countryPop] people per country (ISO 3166-1 alpha-2), optional
 */
export function prepare(raw, countryPop = null) {
  const nodes = raw.nodes.map(([name, lat, lng, pop, cc]) => ({ name, lat, lng, pop, cc, rest: false }));
  const city = nodes.length;
  const links = []; // [from, to, people a day, kind 0 air / 1 ground]
  for (let i = 0; i < raw.air.length; i += 3) links.push([raw.air[i], raw.air[i + 1], raw.air[i + 2], 0]);
  // road and rail: neighbours within 400 km swap people every day, more when they are close (gravity-style)
  for (let i = 0; i < city; i++) for (let j = i + 1; j < city; j++) {
    const a = nodes[i]; const b = nodes[j]; if (Math.abs(a.lat - b.lat) > 4) continue; const d = gcKm(a.lat, a.lng, b.lat, b.lng); if (d > 400) continue;
    const m = 2e-4 * Math.min(a.pop, b.pop) * Math.exp(-d / 120); if (m < 1) continue;
    links.push([i, j, m, 1], [j, i, m, 1]);
  }
  if (countryPop) {
    const byCc = new Map(); for (let i = 0; i < city; i++) { const c = nodes[i].cc; if (!c) continue; if (!byCc.has(c)) byCc.set(c, []); byCc.get(c).push(i); }
    for (const [cc, list] of byCc) {
      const total = countryPop[cc]; if (!total) continue; const inCities = list.reduce((s, i) => s + nodes[i].pop, 0); const rest = total - inCities; if (rest < 200000) continue;
      let la = 0; let lo = 0; for (const i of list) { la += nodes[i].lat * nodes[i].pop; lo += nodes[i].lng * nodes[i].pop; }
      const r = nodes.length; nodes.push({ name: `rest of ${cc}`, lat: la / inCities, lng: lo / inCities, pop: rest, cc, rest: true });
      for (const i of list) { const m = 1e-3 * Math.min(rest, nodes[i].pop); links.push([i, r, m, 1], [r, i, m, 1]); }
    }
  }
  const N = nodes.length; const E = links.length;
  const from = new Int32Array(E); const to = new Int32Array(E); const pax = new Float32Array(E); const kind = new Uint8Array(E);
  links.forEach(([a, b, p, k], e) => { from[e] = a; to[e] = b; pax[e] = p; kind[e] = k; });
  const pop = new Float64Array(N); const lat = new Float32Array(N); const lng = new Float32Array(N); const clim = new Float32Array(N);
  nodes.forEach((n, i) => { pop[i] = n.pop; lat[i] = n.lat; lng[i] = n.lng; clim[i] = climate(n.lat); });
  // nobody can leave a city faster than its whole population in a day: scale outflows down if needed
  const out = new Float64Array(N); for (let e = 0; e < E; e++) out[from[e]] += pax[e];
  for (let e = 0; e < E; e++) { const f = out[from[e]] / pop[from[e]]; if (f > 0.2) pax[e] *= 0.2 / f; }
  return { nodes, N, E, from, to, pax, kind, pop, lat, lng, clim, people: pop.reduce((s, x) => s + x, 0), countries: new Set(nodes.map((n) => n.cc).filter(Boolean)).size };
}

/** The nearest place in the network to a point (cities only, never a "rest of" population). */
export function nearestNode(net, lat, lng) {
  let best = 0; let bk = Infinity;
  for (let i = 0; i < net.N; i++) { if (net.nodes[i].rest) continue; const k = gcKm(lat, lng, net.lat[i], net.lng[i]); if (k < bk) { bk = k; best = i; } }
  return { i: best, km: bk };
}

/** The herd-immunity threshold for a basic reproduction number: the share that must be immune for spread to fall. */
export const herdThreshold = (r0) => Math.max(0, 1 - 1 / r0);

/**
 * Runs one outbreak.
 * @param net  from prepare()
 * @param {object} p    { r0, inc, inf, ifr (percent), route, start (node), seed, days, levers: { test, travel, masks (0..1),
 *             vaccine (bool), vaccineDays (after detection), vaccineRate (% of people a week), delay (days after
 *             detection before the measures start) } }
 * @param {object} [opt]  { light: true skips the per-city history (used for the no-response comparison) }
 */
export function simulate(net, p, opt = {}) {
  const N = net.N; const days = p.days ?? DAYS; const route = ROUTES[p.route] ?? ROUTES.resp; const L = { ...DEFAULT_LEVERS, ...(p.levers ?? {}) };
  const rand = rng(p.seed ?? 1); const sigma = 1 / Math.max(0.5, p.inc); const gamma = 1 / Math.max(1, p.inf); const ifr = Math.min(0.9, Math.max(0, p.ifr / 100));
  const beta0 = p.r0 * gamma;
  const S = Float64Array.from(net.pop); const Ex = new Float64Array(N); const I = new Float64Array(N); const R = new Float64Array(N); const V = new Float64Array(N); const D = new Float64Array(N);
  const vaxDone = new Float64Array(N);
  const first = new Int16Array(N).fill(-1); const via = new Int32Array(N).fill(-1);
  const start = p.start ?? 0; const seedN = 5; Ex[start] = seedN; S[start] -= seedN; first[start] = 0;
  const active = new Float32Array(days + 1); const cum = new Float32Array(days + 1); const dead = new Float32Array(days + 1); const vax = new Float32Array(days + 1);
  const cities = new Uint16Array(days + 1); const nations = new Uint16Array(days + 1); const rt = new Float32Array(days + 1);
  const hist = opt.light ? null : new Float32Array((days + 1) * N); // active infections (E + I) per city per day
  const flows = opt.light ? null : []; // per day: the busiest routes for infected travellers [from, to, people]
  const events = []; let detect = -1; let respond = -1; let vaxStart = -1; let peak = 0; let peakDay = 0; let cumInf = seedN; let ended = -1;
  const seenCc = new Set([net.nodes[start].cc]); let reached = 1; const firstAbroad = { done: false };
  const record = (t) => {
    let a = 0; let d = 0; let v = 0; let s = 0; for (let i = 0; i < N; i++) { a += Ex[i] + I[i]; d += D[i]; v += V[i]; s += S[i]; }
    active[t] = a; cum[t] = cumInf; dead[t] = d; vax[t] = v; cities[t] = reached; nations[t] = seenCc.size;
    rt[t] = p.r0 * mod(t) * (s / net.people);
    if (hist) for (let i = 0; i < N; i++) hist[t * N + i] = Ex[i] + I[i];
    if (a > peak) { peak = a; peakDay = t; }
  };
  const on = (t) => respond >= 0 && t >= respond;
  const mod = (t) => on(t) ? (1 - L.masks * route.leverEff) * (1 - L.test * route.isoEff * 0.75) : 1;
  events.push({ day: 0, kind: 'start', text: `First infections in ${net.nodes[start].name}.`, node: start });
  record(0);
  const SUB = 4; const dt = 1 / SUB; const carriers = new Float64Array(N); const top = [];
  for (let t = 1; t <= days; t++) {
    const m = mod(t);
    // 1. inside every city: four quarter-day steps of the SEIR equations
    for (let s = 0; s < SUB; s++) for (let i = 0; i < N; i++) {
      if (Ex[i] + I[i] < 1e-6) continue;
      const b = beta0 * m * (route.climate ? net.clim[i] : 1);
      const inf = Math.min(S[i], (b * S[i] * I[i] / net.pop[i]) * dt); const prog = Ex[i] * sigma * dt; const rem = I[i] * gamma * dt;
      S[i] -= inf; Ex[i] += inf - prog; I[i] += prog - rem; D[i] += rem * ifr; R[i] += rem * (1 - ifr); cumInf += inf;
    }
    // 2. travel: infected people ride the day's flights, roads and railways
    const air = on(t) ? 1 - L.travel : 1; const ground = on(t) ? 1 - L.travel * 0.5 : 1;
    for (let i = 0; i < N; i++) carriers[i] = Ex[i] + I[i] * route.travelSick;
    const moveE = new Float64Array(N); const moveI = new Float64Array(N); top.length = 0; let topMin = 0;
    for (let e = 0; e < net.E; e++) {
      const a = net.from[e]; const c = carriers[a]; if (c < 1e-4) continue;
      const share = (net.pax[e] * (net.kind[e] ? ground : air)) / net.pop[a]; const mE = Ex[a] * share; const mI = I[a] * route.travelSick * share; let moved = mE + mI;
      const b = net.to[e];
      if (first[b] < 0) { // nobody infected there yet: whether someone arrives today is down to chance
        const k = poisson(moved, rand); if (!k) continue;
        first[b] = t; via[b] = a; reached++; moved = k;
        const n = net.nodes[b]; const fromN = net.nodes[a];
        if (!n.rest && n.cc && !seenCc.has(n.cc)) {
          seenCc.add(n.cc);
          if (!firstAbroad.done) { firstAbroad.done = true; events.push({ day: t, kind: 'abroad', text: `First case abroad: ${n.name}, ${net.kind[e] ? 'overland' : 'by air'} from ${fromN.name}.`, node: b }); }
        }
        moveE[b] += k; Ex[a] = Math.max(0, Ex[a] - k); // the traveller arrives incubating
      } else { moveE[b] += mE; moveI[b] += mI; Ex[a] -= mE; I[a] -= mI; }
      if (flows && !net.kind[e] && moved >= 0.5 && (top.length < 30 || moved > topMin)) {
        top.push([a, b, moved]); if (top.length > 30) { top.sort((x, y) => y[2] - x[2]); top.length = 30; } topMin = top.length >= 30 ? top[top.length - 1][2] : 0;
      }
    }
    for (let i = 0; i < N; i++) { Ex[i] += moveE[i]; I[i] += moveI[i]; }
    if (flows) flows.push(top.sort((x, y) => y[2] - x[2]).slice(0, 30));
    // 3. vaccination: from the day a vaccine is ready, a share of each city's people every day
    if (vaxStart >= 0 && t >= vaxStart) {
      const per = L.vaccineRate / 100 / 7;
      for (let i = 0; i < N; i++) { const room = net.pop[i] * VAX_CAP - vaxDone[i]; if (room <= 0) continue; const doses = Math.min(room, net.pop[i] * per); vaxDone[i] += doses; const prot = Math.min(S[i], doses * VAX_EFFICACY * (S[i] / net.pop[i])); S[i] -= prot; V[i] += prot; }
    }
    // 4. the response: detection, measures, vaccine
    if (detect < 0 && cumInf >= DETECT_AT) {
      detect = t; respond = t + Math.max(0, L.delay | 0);
      events.push({ day: t, kind: 'detect', text: `Detected: health authorities spot an unusual cluster (${Math.round(cumInf).toLocaleString('en')} infected so far).` });
      if (L.test > 0 || L.travel > 0 || L.masks > 0) events.push({ day: respond, kind: 'respond', text: `Response begins: ${[L.test > 0 && `testing and isolation ${Math.round(L.test * 100)} %`, L.travel > 0 && `travel cut ${Math.round(L.travel * 100)} %`, L.masks > 0 && `${route.lever.toLowerCase()} ${Math.round(L.masks * 100)} %`].filter(Boolean).join(', ')}.` });
      if (L.vaccine) { vaxStart = t + Math.max(30, L.vaccineDays | 0); events.push({ day: vaxStart, kind: 'vaccine', text: `A vaccine is ready: ${L.vaccineRate} % of people a week.` }); }
    }
    record(t);
    if (ended < 0 && active[t] < 1 && t > 5) { ended = t; events.push({ day: t, kind: 'end', text: 'No one is infectious any more: the outbreak is over.' }); }
  }
  // the moments people remember: the peak, a million infected, every 25 countries
  events.push({ day: peakDay, kind: 'peak', text: `The peak: ${fmtPeople(peak)} people infected at once.` });
  const mil = cum.findIndex((x) => x >= 1e6); if (mil > 0) events.push({ day: mil, kind: 'million', text: 'One million people infected.' });
  for (let k = 25; k <= 200; k += 25) { const d = nations.findIndex((x) => x >= k); if (d > 0) events.push({ day: d, kind: 'countries', text: `${k} countries and territories have cases.` }); }
  events.sort((a, b) => a.day - b.day || (a.kind === 'start' ? -1 : 0));
  return { N, days, active, cum, dead, vax, cities, nations, rt, hist, flows, first, via, events: events.filter((e) => e.day <= days), detect, respond, vaxStart, peak, peakDay, ended,
    totals: { infected: cum[days], dead: dead[days], cities: reached, countries: seenCc.size, attack: cum[days] / net.people } };
}

/** Everything the panel shows for one day of a run. */
export function dayStats(res, t) {
  t = Math.max(0, Math.min(res.days, t | 0));
  return { day: t, active: res.active[t], infected: res.cum[t], dead: res.dead[t], vaccinated: res.vax[t], cities: res.cities[t], countries: res.nations[t], rt: res.rt[t] };
}

/** The cities with the most active infections on a day. */
export function hotCities(net, res, t, n = 5) {
  if (!res.hist) return []; const row = (t | 0) * res.N; const list = [];
  for (let i = 0; i < res.N; i++) { const v = res.hist[row + i]; if (v >= 1) list.push([i, v]); }
  return list.sort((a, b) => b[1] - a[1]).slice(0, n).map(([i, v]) => ({ i, name: net.nodes[i].name, cc: net.nodes[i].cc, active: v, per100k: (v / net.pop[i]) * 1e5 }));
}

export function fmtPeople(n) {
  n = Math.round(n); if (n < 1) return 'none'; if (n < 1000) return n.toLocaleString('en');
  if (n < 1e6) return `${+(n / 1e3).toPrecision(3)} thousand`; if (n < 1e9) return `${+(n / 1e6).toPrecision(3)} million`; return `${+(n / 1e9).toPrecision(3)} billion`;
}
export const fmtPct = (x) => (x >= 10 ? `${Math.round(x)} %` : x >= 1 ? `${+x.toFixed(1)} %` : x >= 0.1 ? `${+x.toFixed(2)} %` : `${+x.toFixed(3)} %`);
/** A day number as a date-free phrase: "day 47 (week 7)". */
export const dayWords = (d) => `day ${d}${d >= 14 ? ` (${d >= 60 ? `month ${Math.floor(d / 30.44) + 1}` : `week ${Math.floor(d / 7) + 1}`})` : ''}`;
