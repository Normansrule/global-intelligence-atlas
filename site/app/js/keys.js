// SPDX-License-Identifier: AGPL-3.0-only
// v2.58 Keyboard shortcuts: one sheet that lists every key the globe answers to, grouped by what it does.
// Press ? to open it (Esc or ? again closes it). The keys themselves stay where they were wired up (main.js,
// nav.js, tracker.js, gevtools.js, analyst.js, holo.js, hud.js, extras.js); this file only names them, so the
// e2e test (test_v258.py) presses each listed key and checks that something answers.

/** [keys, what it does] in groups. A key written 'Ctrl+K' is a chord; '1–7' is a range. */
export const KEYS = [
  ['Find and move', [
    [['Ctrl+K'], 'Find anything: a place, flight, layer, tour or action'],
    [['/'], 'Search the map'],
    [['←', '↑', '→', '↓'], 'Move the view'],
    [['+', '−'], 'Zoom in and out'],
    [['R'], 'Spin the globe on or off'],
    [['V'], 'Tilt the view to the horizon, or back to straight down'],
    [['Esc'], 'Close the card, tool or tour that is open, or leave space'],
    [['Alt+←'], 'Back: the card before this one, then the view before'],
    [['O'], 'Out one level: town, country, continent, world (the trail at the foot of the globe)'],
  ]],
  ['Open', [
    [['L'], 'Layers'],
    [['I'], 'In view, as a list: everything the view shows, as text (for the keyboard and screen readers)'],
    [['T'], 'Guided tours'],
    [['K'], 'Simulate: a nuclear blast, an asteroid strike or an outbreak, anywhere'],
    [['A'], 'Ask the Analyst about what is in view'],
    [['G'], 'Global context: what is happening around the view'],
    [['U'], 'Future view: the next hours and days over the globe'],
    [['X'], 'Crosshair in the middle of the screen (off until you turn it on)'],
    [['H'], 'Clean view: only the globe and the stars, every panel put away (H or Esc brings them back)'],
    [['?'], 'This list of keys'],
  ]],
  ['Tools', [
    [['M'], 'Measure a distance'],
    [['B'], 'Radar: a small map of the whole world with everything on it; click it to fly there'],
    [['C'], 'Trace connections: cables, power, airports'],
    [['W'], 'Where was this? Find a place from a photo or a sound (or drop or paste one on the globe)'],
    [['P'], 'Drop in at the middle of the view: street view you can walk through, and photo view (or drag the figure onto the map)'],
    [['Q'], 'Quiz'],
    [['E'], 'Outlook: what may happen next, each forecast with its chance, date and source'],
    [['J'], 'Before and after: NASA’s satellite picture of the middle of the view on two days, with a slider between them'],
    [['F'], 'Track the open plane, ship or satellite (again to stop)'],
    [['D'], 'Detect boxes around everything in view'],
    [['N'], 'Next tracked thing near the middle of the view'],
    [['S'], 'Scan, in the heads-up display (HUD) look'],
  ]],
  ['Time and looks', [
    [['['], 'Slower time'],
    [[']'], 'Faster time'],
    [['\\'], 'Back to live time'],
    [['1–7'], 'Looks: Normal, Night vision, Thermal, Cathode-ray tube (CRT) screen, Heads-up display (HUD), Print, Noir'],
  ]],
];

export function installKeys({ esc, openAbout }) {
  const box = document.createElement('div');
  box.id = 'keys'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'keys-h');
  const kb = (k) => (k.length > 1 && k.includes('+') ? k.split('+') : [k]).map((p) => `<kbd>${esc(p)}</kbd>`).join('+');
  box.innerHTML = `<div class="keys-card"><header><h2 id="keys-h">Keyboard shortcuts</h2><button class="btn ghost" data-keys-close="1" aria-label="Close">Esc</button></header>
    <div class="keys-grid">${KEYS.map(([group, rows]) => `<section><h3>${esc(group)}</h3><dl>${rows.map(([keys, what]) => `<dt>${keys.map(kb).join(' ')}</dt><dd>${esc(what)}</dd>`).join('')}</dl></section>`).join('')}</div>
    <p class="keys-foot">Keys wait while you type in a box. <button class="btn ghost" data-keys-about="1">About and sources</button></p></div>`;
  document.body.appendChild(box);
  let back = null;
  function open() { back = document.activeElement; box.hidden = false; box.querySelector('[data-keys-close]').focus(); }
  function close() { if (box.hidden) return; box.hidden = true; if (back?.isConnected) back.focus?.(); }
  box.addEventListener('click', (e) => {
    if (e.target === box || e.target.closest('[data-keys-close]')) close();
    else if (e.target.closest('[data-keys-about]')) { close(); openAbout(); }
  });
  // capture, so Esc closes this sheet first and nothing underneath also answers it
  document.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (e.key === 'Tab') { e.preventDefault(); box.querySelector(document.activeElement?.matches('[data-keys-close]') ? '[data-keys-about]' : '[data-keys-close]').focus(); return; } // keep focus inside
    if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); // the globe's own keys wait while the sheet is open
  }, true);
  return { open, close, isOpen: () => !box.hidden, toggle: () => (box.hidden ? open() : close()) };
}
