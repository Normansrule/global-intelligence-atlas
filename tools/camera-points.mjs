// SPDX-License-Identifier: AGPL-3.0-only
// v2.69 speed: the small companion to site/app/data/cameras.json that the globe loads at start-up.
// cameras.json (36,000 cameras, about 1 MB compressed) holds each camera's name, picture address and stream; the
// world view only needs where the dots go. cameras-pts.json keeps, in the same order, each camera's position in
// thousandths of a degree (about 110 m, finer than a dot ever is at that height) as one flat list of whole numbers,
// plus the counts per source for the layer's legend. The full list loads when you zoom in, open a camera, search or
// enter a city close-up. Run by tools/fetch-cameras.mjs after it writes cameras.json; also on its own:
//   node tools/camera-points.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function cameraPoints(full) {
  const p = new Array(full.cams.length * 2);
  full.cams.forEach((c, i) => { p[2 * i] = Math.round(c[2] * 1000); p[2 * i + 1] = Math.round(c[3] * 1000); });
  return { generatedAt: full.generatedAt, n: full.cams.length, sources: full.sources.map((s) => ({ name: s.name, count: s.count })), p };
}
export function writeCameraPoints(src = 'site/app/data/cameras.json', out = 'site/app/data/cameras-pts.json') {
  const pts = cameraPoints(JSON.parse(readFileSync(src, 'utf8'))); writeFileSync(out, JSON.stringify(pts)); return pts;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const r = writeCameraPoints(); console.log(`cameras-pts.json: ${r.n} cameras`); }
