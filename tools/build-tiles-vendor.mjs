#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Rebuild site/app/vendor/tiles.min.mjs (v2.53): 3DTilesRendererJS (NASA-AMMOS, Apache-2.0) with three.js's glTF and
// Draco loaders, for the photoreal 3D cities. three.js itself is NOT bundled again: every `three` import is pointed
// at the THREE already in vendor.min.mjs, so the tiles share one three.js with the globe (one renderer, one set of
// classes). Also copies three.js's pure-JavaScript Draco decoder (no WebAssembly: the page's Content Security
// Policy does not allow it) to site/app/vendor/draco/.
//   npm i --no-save esbuild three@0.186.0 3d-tiles-renderer@0.4.19
//   node tools/build-tiles-vendor.mjs
import { build } from 'esbuild';
import { writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import * as THREE from 'three';

const shim = '.three-shim.mjs'; const entry = '.tiles-entry.mjs';
const names = Object.keys(THREE).filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && k !== 'default');
writeFileSync(shim, `import { THREE } from './vendor.min.mjs';\nexport const { ${names.join(', ')} } = THREE;\n`);
writeFileSync(entry, [
  "export { TilesRenderer, GlobeControls, WGS84_ELLIPSOID } from '3d-tiles-renderer';",
  "export { GoogleCloudAuthPlugin, CesiumIonAuthPlugin, GLTFExtensionsPlugin, TilesFadePlugin, UpdateOnChangePlugin } from '3d-tiles-renderer/plugins';",
  "export { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';",
  "export { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';",
].join('\n'));
const threeShim = { name: 'three-shim', setup(b) {
  b.onResolve({ filter: /^three$/ }, () => ({ path: './vendor.min.mjs#three', namespace: 'shim' }));
  b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: `import { THREE } from './vendor.min.mjs';\n${names.map((n) => `export const ${n} = THREE.${n};`).join('\n')}`, loader: 'js' }));
  b.onResolve({ filter: /^\.\/vendor\.min\.mjs$/ }, () => ({ path: './vendor.min.mjs', external: true }));
} };
try {
  await build({ entryPoints: [entry], bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'eof', outfile: 'site/app/vendor/tiles.min.mjs', plugins: [threeShim] });
  mkdirSync('site/app/vendor/draco', { recursive: true });
  copyFileSync('node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js', 'site/app/vendor/draco/draco_decoder.js');
  console.log('wrote site/app/vendor/tiles.min.mjs and site/app/vendor/draco/draco_decoder.js');
} finally { rmSync(entry, { force: true }); rmSync(shim, { force: true }); }
