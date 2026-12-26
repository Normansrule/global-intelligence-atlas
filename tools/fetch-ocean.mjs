#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.82: sample the ocean's surface current (speed and the way it flows) and sea surface
// temperature on a 3° grid over the sea from the Open-Meteo marine API (CC BY 4.0; currents from Copernicus Marine
// SMOC and temperature from Météo-France, both about 8 km) and write site/app/data/ocean.json for the Ocean currents
// layer (wind.js oceanLayer). Runs inside the Pages deploy. The ocean model updates once a day, so when the copy on the
// live site is less than 20 hours old it is reused and nothing is asked of Open-Meteo: about 4,000 sea points once a
// day, well inside the free allowance. Land points (inside a country outline) are skipped.
import { readFileSync, writeFileSync } from 'node:fs';
const OUT = 'site/app/data/ocean.json';
const LIVE = process.env.OCEAN_LIVE_URL ?? 'https://normansrule.github.io/global-intelligence-atlas/app/data/ocean.json';
const STEP = 3; const LAT0 = -78; const LON0 = -180; const NLAT = 54; const NLON = 120; // -78 … 81, -180 … 177
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'GlobalIntelligenceAtlas/2.82 (educational map)' };

// 1. Reuse the live copy while it is fresh.
try {
  const r = await fetch(LIVE, { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (r.ok) {
    const j = await r.json();
    if (j?.nlat === NLAT && Date.now() - Date.parse(j.generatedAt) < 20 * 3600_000) { writeFileSync(OUT, JSON.stringify(j)); console.log(`ocean.json: reused the live copy from ${j.generatedAt}`); process.exit(0); }
  }
} catch (e) { console.warn(`live copy: ${e.message}`); }

// 2. Which grid points are sea: outside every country outline (ray casting on the atlas's own outlines).
const geo = JSON.parse(readFileSync('site/app/data/countries.geojson', 'utf8'));
const rings = geo.features.filter((f) => f.geometry).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((p) => p[0]);
const boxes = rings.map((r) => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]));
function onLand(lat, lng) {
  for (let k = 0; k < rings.length; k++) {
    const b = boxes[k]; if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
    const r = rings[k]; let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]; const [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) return true;
  }
  return lat < -70; // Antarctica's ice shelves
}
const n = NLAT * NLON; const u = new Array(n).fill(null); const v = new Array(n).fill(null); const t = new Array(n).fill(null);
const sea = [];
for (let i = 0; i < NLAT; i++) for (let j = 0; j < NLON; j++) { const lat = LAT0 + i * STEP; const lng = LON0 + j * STEP; if (!onLand(lat, lng)) sea.push([i * NLON + j, lat, lng]); }

// 3. Ask for the sea points, 100 at a time.
const toMs = { 'km/h': 1 / 3.6, 'm/s': 1, kn: 0.514444, mph: 0.44704 };
let ok = 0;
if (process.env.OCEAN_DRY) { console.log(`sea points: ${sea.length} of ${n}`); process.exit(0); }
for (let k = 0; k < sea.length; k += 100) {
  const chunk = sea.slice(k, k + 100);
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${chunk.map((p) => p[1]).join(',')}&longitude=${chunk.map((p) => p[2]).join(',')}&current=ocean_current_velocity,ocean_current_direction,sea_surface_temperature`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60_000) });
      if (r.status === 429) { await sleep(20_000 * (attempt + 1)); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); const arr = Array.isArray(j) ? j : [j];
      arr.forEach((o, m) => {
        const c = o.current ?? {}; const idx = chunk[m][0]; const f = toMs[o.current_units?.ocean_current_velocity ?? 'km/h'] ?? 1 / 3.6;
        if (c.ocean_current_velocity != null && c.ocean_current_direction != null) {
          const s = c.ocean_current_velocity * f; const dir = (c.ocean_current_direction * Math.PI) / 180; // the way it flows TO
          u[idx] = Math.round(s * Math.sin(dir) * 100) / 100; v[idx] = Math.round(s * Math.cos(dir) * 100) / 100; ok += 1;
        }
        if (c.sea_surface_temperature != null) t[idx] = Math.round(c.sea_surface_temperature * 10) / 10;
      });
      break;
    } catch (e) { console.warn(`chunk ${k}: ${e.message}`); await sleep(5000); }
  }
  await sleep(1500);
}
if (ok < sea.length * 0.6) { console.error(`Only ${ok}/${sea.length} sea points answered; not writing ocean.json`); process.exit(0); }
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), source: 'Open-Meteo marine API (CC BY 4.0): Copernicus Marine SMOC currents, Météo-France sea surface temperature', step: STEP, lat0: LAT0, lon0: LON0, nlat: NLAT, nlon: NLON, u, v, t }));
console.log(`ocean.json: ${ok} of ${sea.length} sea points`);
