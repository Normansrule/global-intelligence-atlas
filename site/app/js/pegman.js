// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.72: the drop-in figure. A little walker sits with the map controls. Drag it onto the
// map and let go to drop in there (streetview.js opens over the window); click it, or press P, to drop in at the
// middle of the view. While you hold it over a town, the street-level pictures people have shared there show as
// blue dots (bright where they are 360° panoramas), so you can see where you will be able to walk.
import { parsePanoramax } from './svmath.js';

const MAX_ALT = 0.06; // dots only once the view is about a city across (globe.gl altitude, Earth radii)
const PANORAMAX = (w, s, e, n) => `https://api.panoramax.xyz/api/search?bbox=${[w, s, e, n].map((v) => v.toFixed(5)).join(',')}&limit=500`;

/**
 * @param {{ globe: any, globeEl: HTMLElement, button: HTMLElement, getFeed: Function, state: any, inSpace: () => boolean, open: (lat: number, lng: number, how: string) => void, toast: (m: string) => void }} o
 */
export function installPegman({ globe, globeEl, button, getFeed, state, inSpace, open, toast }) {
  const ghost = document.createElement('div'); ghost.className = 'peg-ghost'; ghost.hidden = true; ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = `${button.querySelector('svg')?.outerHTML ?? ''}<i class="peg-ring"></i><span class="peg-chip"></span>`;
  const dots = document.createElement('canvas'); dots.className = 'peg-dots'; dots.hidden = true; dots.setAttribute('aria-hidden', 'true');
  globeEl.parentElement.append(dots); document.body.append(ghost);
  let drag = null; let cover = []; let coverKey = ''; let skipClick = 0;

  const at = (cx, cy) => { const r = globeEl.getBoundingClientRect(); if (cx < r.left || cy < r.top || cx > r.right || cy > r.bottom) return null; return globe.toGlobeCoords(cx - r.left, cy - r.top); };
  async function coverage() {
    if ((state.pov?.altitude ?? 9) > MAX_ALT) { cover = []; return; }
    const r = globeEl.getBoundingClientRect(); const c = [[0, 0], [r.width, 0], [0, r.height], [r.width, r.height], [r.width / 2, r.height / 2]].map(([x, y]) => globe.toGlobeCoords(x, y)).filter(Boolean);
    if (c.length < 3) return;
    const lats = c.map((p) => p.lat); const lngs = c.map((p) => p.lng); const box = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
    const key = box.map((v) => v.toFixed(3)).join(','); if (key === coverKey) return; coverKey = key;
    try { cover = parsePanoramax(await getFeed('panoramax', PANORAMAX(...box), { ttl: 3600_000 })); } catch { cover = []; }
    paint();
  }
  function paint() {
    const r = globeEl.getBoundingClientRect(); const k = Math.min(2, devicePixelRatio);
    dots.width = r.width * k; dots.height = r.height * k; dots.style.width = `${r.width}px`; dots.style.height = `${r.height}px`;
    const g = dots.getContext('2d'); g.scale(k, k); g.clearRect(0, 0, r.width, r.height);
    for (const p of cover) { const s = globe.getScreenCoords(p.lat, p.lng, 0); if (!s) continue; g.fillStyle = p.pano ? 'rgba(80, 170, 255, 0.95)' : 'rgba(80, 170, 255, 0.55)'; g.beginPath(); g.arc(s.x, s.y, p.pano ? 3.2 : 2.4, 0, Math.PI * 2); g.fill(); }
    dots.dataset.count = String(cover.length);
  }
  const near = (cx, cy) => { const r = globeEl.getBoundingClientRect(); return cover.some((p) => { const s = globe.getScreenCoords(p.lat, p.lng, 0); return s && Math.hypot(s.x + r.left - cx, s.y + r.top - cy) < 28; }); };
  function moveGhost(cx, cy) {
    ghost.style.transform = `translate(${cx - 18}px, ${cy - 46}px)`; const fig = ghost.querySelector('svg'); if (fig) fig.style.transform = `rotate(${Math.max(-25, Math.min(25, (cx - (drag?.lx ?? cx)) * 1.5))}deg)`; // it swings as you carry it
    const g = at(cx, cy); const chip = ghost.querySelector('.peg-chip');
    chip.textContent = !g ? 'Drop it on the map' : near(cx, cy) ? 'Street pictures here' : (state.pov?.altitude ?? 9) > MAX_ALT ? 'Let go to drop in' : 'Photos nearby, maybe';
    ghost.classList.toggle('peg-ok', !!g); if (drag) drag.lx = cx;
  }
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || inSpace()) return;
    drag = { x: e.clientX, y: e.clientY, live: false, id: e.pointerId }; button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.live && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!drag.live) { drag.live = true; ghost.hidden = false; dots.hidden = false; document.body.classList.add('peg-dragging'); button.setAttribute('aria-pressed', 'true'); coverage(); }
    moveGhost(e.clientX, e.clientY);
  });
  const finish = (e, cancel) => {
    if (!drag) return; const d = drag; drag = null; ghost.hidden = true; dots.hidden = true; document.body.classList.remove('peg-dragging'); button.setAttribute('aria-pressed', 'false');
    if (!d.live || cancel) return; // a click: handled below
    skipClick = performance.now();
    const g = at(e.clientX, e.clientY);
    if (!g) { toast('Drop the figure on the map to see that spot from the ground.'); return; }
    open(g.lat, g.lng, 'drag');
  };
  button.addEventListener('pointerup', (e) => finish(e, false));
  button.addEventListener('pointercancel', (e) => finish(e, true));
  button.addEventListener('lostpointercapture', (e) => { if (drag?.live) finish(e, false); });
  button.addEventListener('click', () => { if (performance.now() - skipClick < 400) return; dropMiddle(); });
  function dropMiddle() {
    if (inSpace()) { toast('Come back to the Earth first: the figure drops onto the globe.'); return; }
    const p = state.pov ?? { lat: 0, lng: 0 }; open(p.lat, p.lng, 'middle');
  }
  // the globe moves under the dots while you hold the figure
  const timer = setInterval(() => { if (drag?.live) { coverage(); paint(); } }, 700);
  return { dropMiddle, coverage: () => cover, paint, stop: () => clearInterval(timer), get dragging() { return !!drag?.live; } };
}
