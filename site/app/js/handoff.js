// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.60: hands a file from the home page to the globe. The home page's "Where was this?"
// drop zone keeps the photo or recording in this browser's own storage (IndexedDB, same site only) and opens the
// globe at app/?where=file; the globe takes it back out once and deletes it. Nothing leaves the computer.
const DB = 'gia-handoff'; const STORE = 'files'; const KEY = 'where';
const MAX_AGE = 10 * 60 * 1000; // a file left behind (the globe never opened) is ignored after ten minutes

function db() {
  return new Promise((ok, no) => {
    if (typeof indexedDB === 'undefined') { no(new Error('no IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
function tx(d, mode, fn) {
  return new Promise((ok, no) => { const t = d.transaction(STORE, mode); const s = t.objectStore(STORE); const req = fn(s); t.oncomplete = () => ok(req?.result); t.onerror = () => no(t.error); });
}
/** Keep one file for the globe to pick up. */
export async function putHandoff(file) {
  const d = await db();
  try { await tx(d, 'readwrite', (s) => s.put({ blob: file, name: file.name, type: file.type, at: Date.now() }, KEY)); } finally { d.close(); }
}
/** Take the waiting file (once), as a File, or null. */
export async function takeHandoff() {
  let d; try { d = await db(); } catch { return null; }
  try {
    const v = await tx(d, 'readonly', (s) => s.get(KEY)); await tx(d, 'readwrite', (s) => s.delete(KEY));
    if (!v?.blob || Date.now() - (v.at ?? 0) > MAX_AGE) return null;
    return new File([v.blob], String(v.name ?? 'file').slice(0, 200), { type: v.type || v.blob.type || '' });
  } catch { return null; } finally { d.close(); }
}
