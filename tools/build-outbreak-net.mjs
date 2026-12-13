#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.56: builds site/app/data/outbreak-net.json, the travel network the outbreak simulator
// runs on. Everything comes from data already in the repository, so it works offline and needs no key:
//   - the places: every city in site/app/data/cities.json (Natural Earth populated places, public domain) with at
//     least MIN_POP people (metro estimate);
//   - the flights between them: site/app/data/flightdb/from/*.json (scheduled routes from Virtual Radar Server's
//     standing data, public domain), one entry per route with the number of scheduled flight numbers on it. Each
//     airport is tied to the nearest of those cities within AIRPORT_KM; the counts on every route that joins two
//     different cities are added up per pair.
//   - the scale: the counts are turned into passengers a day by sharing out IATA's 2023 world total (4.35 billion
//     passengers a year, about 11.9 million a day) in proportion to them, over ALL routes, mapped or not.
// Run:  node tools/build-outbreak-net.mjs        (writes the file)
//       node tools/build-outbreak-net.mjs --check (fails if the file is out of date)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../site/app/data/', import.meta.url);
const MIN_POP = 300_000; const AIRPORT_KM = 90; const PAX_PER_DAY = 4.35e9 / 365;
const read = (p) => JSON.parse(readFileSync(new URL(p, ROOT)));
const gc = (a, b, c, d) => { const r = Math.PI / 180; const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };

const cities = read('cities.json').rows.filter((r) => r[3] >= MIN_POP).sort((a, b) => b[3] - a[3]);
const nodes = cities.map((r) => [r[0], +r[1].toFixed(3), +r[2].toFixed(3), r[3], r[5] || '']);
const airports = read('flightdb/airports.json').rows; // [icao, iata, name, city, cc, lat, lng]
const nodeOf = airports.map((a) => {
  let best = -1; let bk = AIRPORT_KM;
  for (let i = 0; i < nodes.length; i++) { const n = nodes[i]; if (Math.abs(n[1] - a[5]) > 1.2) continue; const k = gc(a[5], a[6], n[1], n[2]); if (k < bk) { bk = k; best = i; } }
  return best;
});
const byIcao = new Map(airports.map((a, i) => [a[0], i]));
let total = 0; const pair = new Map();
for (const f of readdirSync(new URL('flightdb/from/', ROOT)).filter((x) => x.endsWith('.json')).sort()) {
  const d = read(`flightdb/from/${f}`);
  for (const [icao, list] of Object.entries(d)) {
    const a = byIcao.get(icao);
    for (const [to, n] of list) {
      total += n; const i = a == null ? -1 : nodeOf[a]; const j = nodeOf[to] ?? -1;
      if (i < 0 || j < 0 || i === j) continue;
      const k = i * 100000 + j; pair.set(k, (pair.get(k) ?? 0) + n);
    }
  }
}
const scale = PAX_PER_DAY / total; const air = [];
for (const [k, n] of [...pair].sort((x, y) => x[0] - y[0])) { const pax = Math.round(n * scale); if (pax >= 1) air.push(Math.floor(k / 100000), k % 100000, pax); }
const out = {
  source: 'Natural Earth populated places (cities of 300,000 people or more) and Virtual Radar Server standing data routes (both public domain), scaled to IATA 2023 passenger totals; built by tools/build-outbreak-net.mjs',
  fields: { nodes: ['name', 'lat', 'lng', 'pop', 'cc'], air: 'flat triples: from node, to node, passengers a day' },
  minPop: MIN_POP, paxPerDay: Math.round(PAX_PER_DAY), routeCountTotal: total, nodes, air,
};
const json = `${JSON.stringify(out)}\n`;
const path = new URL('outbreak-net.json', ROOT);
if (process.argv.includes('--check')) {
  let old = ''; try { old = readFileSync(path, 'utf8'); } catch { /* missing */ }
  if (old !== json) { console.error('outbreak-net.json is out of date: run node tools/build-outbreak-net.mjs'); process.exit(1); }
  console.log('outbreak-net.json is up to date');
} else {
  writeFileSync(path, json);
  const linked = new Set(); for (let i = 0; i < air.length; i += 3) { linked.add(air[i]); linked.add(air[i + 1]); }
  console.log(`${nodes.length} cities (${(nodes.reduce((s, n) => s + n[3], 0) / 1e9).toFixed(2)} billion people), ${linked.size} with flights, ${air.length / 3} city pairs, ${(json.length / 1024).toFixed(0)} kB`);
}
