// SPDX-License-Identifier: AGPL-3.0-only
// v2.94 signed automatic updates in the desktop app (roadmap item 10). The Rust side (desktop/src-tauri/src/updates.rs)
// asks the latest GitHub Release for a newer version and installs it only if its signature matches the key built into
// the app. This module asks once a day, a little after start, and tells the viewer when one is ready; About → Check for
// updates opens a card with the version, the release notes and "Install and restart". Nothing happens in the web app,
// which is always the newest version.

const KEY = 'global-intelligence-atlas-update-checked';
const DAY = 24 * 3600_000;

/** The card's words for an answer from update_check, or for its error. Kept apart so the test can read it. */
export function describeUpdate(found, err, esc = (s) => String(s)) {
  if (err) {
    const msg = String(err?.message ?? err);
    if (/not set up/i.test(msg)) return { state: 'off', html: `<p>This copy of the app does not update itself. New versions are on the <a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest" target="_blank" rel="noopener">Releases page</a>.</p>` };
    return { state: 'error', html: `<p>Could not check for updates: ${esc(msg)}. Try again later, or see the <a href="https://github.com/Normansrule/global-intelligence-atlas/releases/latest" target="_blank" rel="noopener">Releases page</a>.</p>` };
  }
  if (!found?.version) return { state: 'current', html: `<p>You have the newest version (${esc(found?.current ?? '')}).</p>` };
  const notes = String(found.notes ?? '').trim();
  return {
    state: 'available',
    html: `<p><b>Version ${esc(found.version)}</b> is ready (you have ${esc(found.current)}).${found.date ? ` Released ${esc(String(found.date).slice(0, 10))}.` : ''}</p>
      ${notes ? `<p class="muted">${esc(notes.slice(0, 600))}${notes.length > 600 ? '…' : ''}</p>` : ''}
      <p class="muted">The download is checked against the signature key built into this app before it is installed.</p>
      <p class="row"><button class="btn" data-update="install">Install and restart</button></p>`,
  };
}

export function installUpdates(api) {
  const tauri = typeof window !== 'undefined' ? /** @type {any} */ (window).__TAURI_INTERNALS__ : null;
  if (!api.isDesktop || !tauri) return { available: false, check: async () => null };
  const invoke = (cmd) => tauri.invoke(cmd);
  let last = null;

  async function check() {
    try { last = { found: await invoke('update_check') }; } catch (e) { last = { err: e }; }
    try { localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ }
    return last;
  }
  function show() {
    const d = describeUpdate(last?.found, last?.err, api.esc);
    api.openNotes('Updates', `<div data-update-state="${d.state}">${d.html}</div>`, 'updates');
  }
  // once a day, 20 seconds after start, quietly
  let lastAt = 0; try { lastAt = Number(localStorage.getItem(KEY)) || 0; } catch { /* storage blocked */ }
  if (Date.now() - lastAt > DAY) setTimeout(async () => {
    if (!navigator.onLine) return;
    const r = await check();
    if (r.found?.version) api.toast(`Version ${r.found.version} of the atlas is ready: About → Check for updates`);
  }, 20_000);

  document.addEventListener('click', async (e) => {
    const b = /** @type {HTMLButtonElement | null} */ (/** @type {Element} */ (e.target).closest?.('[data-update]')); if (!b) return;
    if (b.dataset.update === 'check') {
      api.openNotes('Updates', '<p class="muted">Checking for a newer version…</p>', 'updates');
      await check(); show();
    } else if (b.dataset.update === 'install') {
      b.disabled = true; b.textContent = 'Downloading…';
      try {
        const done = await invoke('update_install');
        if (!done) { last = { found: { current: last?.found?.current, version: null } }; show(); }
      } catch (err) { last = { err }; show(); }
    }
  });
  return { available: true, check, show, last: () => last };
}
