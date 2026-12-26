#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.96: the smoke and dust forecast grid. Asks Open-Meteo's air-quality API (CC BY 4.0; the
// Copernicus Atmosphere Monitoring Service (CAMS) global forecast) for fine particles (PM2.5) and desert dust every 3
// hours for 4 days on a 4° grid (3,150 points), and writes site/app/data/smoke.json for the Smoke and dust forecast
// layer (site/app/js/smoke.js). Runs inside the Pages deploy. CAMS issues a new global forecast twice a day, so a copy
// on the live site under 12 hours old is reused and nothing is asked: at most about 6,300 points a day, inside the free
// allowance.
import { writeFileSync } from 'node:fs';
import { NLAT, gridPoints, chunkUrl, fold, emptyGrid } from '../site/app/js/smokemath.js';
const OUT = process.argv[2] ?? 'site/app/data/smoke.json';
const LIVE = process.env.SMOKE_LIVE_URL ?? 'https://normansrule.github.io/global-intelligence-atlas/app/data/smoke.json';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'GlobalIntelligenceAtlas/2.96 (educational map)' };

try {
  const r = await fetch(LIVE, { headers: UA, signal: AbortSignal.timeout(30_000) });
  if (r.ok) {
    const j = await r.json();
    if (j?.nlat === NLAT && Date.now() - Date.parse(j.generatedAt) < 12 * 3600_000) { writeFileSync(OUT, JSON.stringify(j)); console.log(`smoke.json: reused the live copy from ${j.generatedAt}`); process.exit(0); }
  }
} catch (e) { console.warn(`live copy: ${e.message}`); }

const pts = gridPoints(); const grid = emptyGrid(); let ok = 0;
for (let k = 0; k < pts.length; k += 100) {
  const chunk = pts.slice(k, k + 100);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await fetch(chunkUrl(chunk), { headers: UA, signal: AbortSignal.timeout(60_000) });
      if (r.status === 429) { await sleep(20_000 * (attempt + 1)); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); const arr = Array.isArray(j) ? j : [j];
      fold(grid, chunk, arr); ok += arr.filter((o) => o?.hourly?.time).length;
      break;
    } catch (e) { console.warn(`chunk ${k}: ${e.message}`); await sleep(5000); }
  }
  await sleep(1200);
}
if (ok < pts.length * 0.8 || !grid.t0) { console.error(`Only ${ok}/${pts.length} points answered; not writing smoke.json`); process.exit(0); }
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), source: 'Open-Meteo air-quality API (CC BY 4.0): Copernicus Atmosphere Monitoring Service (CAMS) global forecast', ...grid }));
console.log(`smoke.json: ${ok} of ${pts.length} points, ${grid.steps} steps from ${grid.t0}`);
