// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — v2.64 the loading screen. It used to go as soon as the globe engine started, which was
// often before the Earth's picture had arrived, so the first thing you saw was a dark or half-drawn ball. Now it stays,
// with a small turning Earth, a bar and three steps (the atlas, the Earth's surface, the first picture), until the Earth
// itself is on screen. It never waits for live data (planes, earthquakes): those fill in afterwards. A Skip button
// shows after 4 seconds, and it lets go by itself after 12 whatever happens (a slow or blocked picture never traps you).
export const STEPS = ['code', 'earth', 'draw'];

export function installLoadScreen(el, { cap = 12000, skipAfter = 4000 } = {}) {
  const t0 = performance.now(); const done = new Set(); let gone = false; let goneAt = null; let why = null;
  const bar = el?.querySelector('.ld-bar'); const msg = el?.querySelector('.ld-msg'); const skip = el?.querySelector('.ld-skip');
  const MSG = { code: 'Loading the Earth…', earth: 'Drawing the Earth…', draw: 'Here it is' };
  function finish(reason) {
    if (gone) return; gone = true; goneAt = Math.round(performance.now() - t0); why = reason;
    el?.classList.add('gone'); el?.setAttribute('aria-busy', 'false');
    setTimeout(() => { if (el) el.hidden = true; }, 700); // after the fade, out of the way of screen readers and clicks
  }
  function step(id) {
    if (!STEPS.includes(id) || done.has(id)) return; done.add(id);
    el?.querySelector(`[data-ld="${id}"]`)?.classList.add('done');
    if (bar) bar.style.setProperty('--ld', String(Math.max(0.08, done.size / STEPS.length)));
    const next = STEPS.find((s) => !done.has(s)); if (msg) msg.textContent = MSG[next ? STEPS[STEPS.indexOf(next) - 1] ?? 'code' : 'draw'] ?? MSG.code;
    if (done.size === STEPS.length) setTimeout(() => finish('drawn'), 250);
  }
  el?.setAttribute('aria-busy', 'true');
  if (skip) { setTimeout(() => { if (!gone) skip.hidden = false; }, skipAfter); skip.addEventListener('click', () => finish('skipped')); }
  setTimeout(() => finish('timeout'), cap);
  return { step, finish, get gone() { return gone; }, stats: () => ({ done: [...done], gone, goneAt, why }) };
}
