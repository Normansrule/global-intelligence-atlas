// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.61: each view keeps its own overlays. The globe's tools draw on top of the globe (Detect
// boxes, the heads-up display's reticle and counts, the tracking reticle and bar, the where-am-I trail, the Future
// view's card, the ISS ride chip, the hover tip); out in space, docking with the ISS, on a hilltop or in a fire's
// ground view they mean nothing, so they go when you leave the globe and the ones that were on come back when you return.
//   Scene: 'globe' | 'space' | 'dock' | 'hilltop' | 'fire' | 'street' (v2.72), on <body data-scene>, so the style sheet hides what the
//   JavaScript does not switch off (atlas.css "v2.61"). A tool that follows the globe camera (tracking, the ISS ride)
//   is stopped rather than paused: coming back, the view is yours.

/** Which view is in front now, from the page itself (so every way in and out is caught, buttons, keys and links). */
export function sceneOf(doc = document, inSpace = () => false) {
  const shown = (sel) => [...doc.querySelectorAll(sel)].some((e) => !e.hidden && e.isConnected && getComputedStyle(e).display !== 'none');
  if (shown('.dock')) return 'dock';
  if (shown('.ht-overlay')) return 'hilltop';
  if (shown('.fv-overlay')) return 'fire';
  if (shown('.sv-overlay')) return 'street'; // v2.72 drop in
  if (inSpace() || doc.body.classList.contains('in-space')) return 'space';
  return 'globe';
}

/**
 * tools: [{ id, on: () => bool, off: () => void, back?: () => void }]. Leaving the globe, every tool that is on is
 * switched off; coming back, those with `back` are switched on again. Returns { scene, update, paused, stop }.
 */
export function installScenes({ tools, inSpace = () => false, every = 400, onChange = () => {} }) {
  let scene = 'globe'; const paused = new Set();
  document.body.dataset.scene = scene;
  function update() {
    const next = sceneOf(document, inSpace); if (next === scene) return scene;
    const was = scene; scene = next; document.body.dataset.scene = next;
    if (was === 'globe') for (const t of tools) { let on = false; try { on = !!t.on(); } catch { /* not ready */ } if (on) { t.off(); if (t.back) paused.add(t.id); } }
    if (next === 'globe') { for (const t of tools) if (paused.has(t.id)) t.back?.(); paused.clear(); }
    onChange(next, was); return next;
  }
  const timer = setInterval(update, every);
  return { scene: () => scene, update, paused: () => [...paused], stop: () => clearInterval(timer) };
}
