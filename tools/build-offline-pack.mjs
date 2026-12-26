#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: writes site/app/data/offline-pack.json, the list of files that "Save everything for
// offline" (Tools → Offline kit) stores on a device. Every file the site serves, except the README media, the
// video sources and anything over 25 MB. Run it after adding or removing files:  node tools/build-offline-pack.mjs
// The files bots rebuild (cameras, webcams, sanctions lists) keep their names, so the list stays right between runs;
// a file that has gone is skipped on the device, never an error.
// v2.81: two parts, so a device short of space can leave the 3D models out: 'models' is every file under app/models/
// (the 3D aircraft, ships and helicopters), 'core' the rest (the site, every dataset, texture and the Atlas book).
// `node tools/build-offline-pack.mjs --check` fails when files were added or removed since the list was built (the
// Tests workflow runs it, so "Save everything" can no longer fall behind the site, as it had from v2.45 to v2.80).
// Only the list of paths is compared: the data bots change file sizes every day.
import { readdirSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'site');
const SKIP_DIR = new Set(['docs-media', 'node_modules', '.git']);
const SKIP_FILE = /(^|\/)(\.|offline-pack\.json$)|\.(map|md|mp4|webm|mov)$|^app\/vendor\/transformers\//i; // v2.46: the AI runtime is only used by the desktop app
const MAX = 25 * 1024 * 1024;
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name); const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIR.has(name)) walk(p); continue; }
    const rel = relative(ROOT, p).split(sep).join('/');
    if (SKIP_FILE.test(rel) || st.size > MAX) continue;
    // index.html pages are stored under their folder address too, which is how they are opened
    const path = rel.replace(/(^|\/)index\.html$/, '$1') || './';
    files.push([path, st.size]);
  }
})(ROOT);
const bytes = files.reduce((s, [, b]) => s + b, 0);
const partOf = (p) => (p.startsWith('app/models/') ? 'models' : 'core');
const part = (name) => { const f = files.filter(([p]) => partOf(p) === name); return { count: f.length, bytes: f.reduce((s, [, b]) => s + b, 0) }; };
const OUT = join(ROOT, 'app', 'data', 'offline-pack.json');
if (process.argv.includes('--check')) {
  const old = JSON.parse(readFileSync(OUT, 'utf8'));
  const have = new Set(old.files.map(([p]) => p)); const want = new Set(files.map(([p]) => p));
  const added = [...want].filter((p) => !have.has(p)); const gone = [...have].filter((p) => !want.has(p));
  if (added.length || gone.length) {
    console.error(`offline-pack.json is out of date: ${added.length} new files not in it (${added.slice(0, 8).join(', ')}${added.length > 8 ? ', …' : ''}), ${gone.length} listed files gone (${gone.slice(0, 8).join(', ')}). Run: node tools/build-offline-pack.mjs`);
    process.exit(1);
  }
  console.log(`offline-pack.json is up to date: ${files.length} files`);
  process.exit(0);
}
const out = { note: 'Built by tools/build-offline-pack.mjs. Paths are relative to the site root. parts (v2.81): "models" is every file under app/models/, "core" the rest.', generatedAt: new Date().toISOString().slice(0, 10), count: files.length, bytes, parts: { core: part('core'), models: part('models') }, files };
writeFileSync(OUT, `${JSON.stringify(out)}\n`);
console.log(`offline-pack.json: ${files.length} files, ${(bytes / 1048576).toFixed(1)} MB (core ${(out.parts.core.bytes / 1048576).toFixed(1)} MB, 3D models ${(out.parts.models.bytes / 1048576).toFixed(1)} MB)`);
