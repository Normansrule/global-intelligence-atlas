#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Rebuild the real aircraft models (site/app/models/aircraft/*.glb) and their loader (site/app/vendor/gltf.min.mjs).
//
// Models: the Flightradar24 3D view set (https://github.com/Flightradar24/fr24-3d-models, GPL-2.0; made from
// FlightGear's FGMEMBERS aircraft). They ship as glTF 1.0, which three.js no longer reads, so each is upgraded to
// glTF 2.0 with gltf-pipeline, then compressed with glTF-Transform (quantized geometry, KHR_mesh_quantization, and
// WebP textures at most 1,024 px). The set was 93 MB as published and is about 25 MB after this. Meshopt would
// halve that again, but its decoder is WebAssembly, which the atlas's Content Security Policy does not allow.
// The models themselves stay GPL-2.0 (LICENSES/fr24-3d-models-GPL-2.0.txt, site/app/models/aircraft/CREDITS.md).
// Loader: three.js's GLTFLoader, bundled against the THREE already inside
// vendor.min.mjs (a shim maps `import 'three'` to it), so three.js is not shipped twice.
//
//   git clone --depth 1 https://github.com/Flightradar24/fr24-3d-models /tmp/fr24
//   npm i --no-save esbuild three@0.186.0 gltf-pipeline @gltf-transform/cli@4
//   node tools/build-aircraft-models.mjs /tmp/fr24          # models and loader
//   node tools/build-aircraft-models.mjs --loader-only      # only the loader
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';

const OUT = 'site/app/models/aircraft';
// Left out: millennium_falcon (fiction, CC BY 4.0), cs100 (its texture shows as noise once compressed; the A220-100
// is drawn with the cs300 model scaled to its length). The ICAO type -> model table is in site/app/js/planemodels.js.
const SKIP = new Set(['millennium_falcon', 'cs100', 'santa']);

async function loaderBundle() {
  const tmp = '.gltf-vendor'; mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'entry.mjs'), "export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';\n");
  const names = Object.keys(THREE).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k));
  writeFileSync(join(tmp, 'three-shim.mjs'), `import { THREE } from './vendor.min.mjs';\nexport const { ${names.join(', ')} } = THREE;\n`);
  const shim = { name: 'three-shim', setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: join(process.cwd(), tmp, 'three-shim.mjs') }));
    b.onResolve({ filter: /vendor\.min\.mjs$/ }, () => ({ path: './vendor.min.mjs', external: true })); } };
  try {
    await build({ entryPoints: [join(tmp, 'entry.mjs')], bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'eof', plugins: [shim], outfile: 'site/app/vendor/gltf.min.mjs' });
    console.log('wrote site/app/vendor/gltf.min.mjs');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

function models(src) {
  const dir = join(src, 'models'); const tmp = '.aircraft-v2'; mkdirSync(tmp, { recursive: true }); mkdirSync(OUT, { recursive: true });
  try {
    for (const f of readdirSync(dir).filter((n) => /\.(glb|gltf)$/.test(n))) {
      const name = f.replace(/\.(glb|gltf)$/, ''); if (SKIP.has(name)) continue;
      const v2 = join(tmp, `${name}.glb`); const out = join(OUT, `${name}.glb`);
      execFileSync('npx', ['gltf-pipeline', '-i', join(dir, f), '-o', v2], { stdio: 'inherit' });
      execFileSync('npx', ['gltf-transform', 'optimize', v2, out, '--compress', 'quantize', '--texture-compress', 'webp', '--texture-size', '1024', '--simplify', 'false'], { stdio: 'inherit' });
      console.log(`${name}: ${(statSync(out).size / 1e6).toFixed(2)} MB`);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const args = process.argv.slice(2);
if (!args.includes('--loader-only')) { if (!args[0]) { console.error('usage: node tools/build-aircraft-models.mjs <fr24-3d-models checkout> | --loader-only'); process.exit(2); } models(args[0]); }
await loaderBundle();
