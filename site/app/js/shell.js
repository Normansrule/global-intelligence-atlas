// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the app shell. A rail of sections on the left (Layers, Live, Explore, Tools, Saved, About)
// opens one section at a time in the left drawer; details of whatever you click open in the right drawer.
// The globe gets whatever space is left, so panels never cover each other or the controls.
import { listIn } from './motion.js';
import { glyphSvg } from './icons.js';
import { installOsint, osintSection } from './osint.js';
import { clockHtml, DEFAULT_PICKS, CITY } from './worldclock.js';
import { biggestHtml } from './firetracker.js';

const TITLES = { layers: 'Layers', map: 'Map style', live: 'Live now', explore: 'Explore', tools: 'Tools', news: 'News', intel: 'Open-source intelligence', saved: 'Saved views', about: 'About and sources' };
// openNotes() calls whose content is a "section" rather than the details of one thing
export const SECTION_FOR_KEY = { live: 'live', views: 'saved', about: 'about' };
export const SECTION_FOR_TITLE = { 'About and sources': 'about', 'Saved views': 'saved', 'Live now': 'live', 'Guided tours': 'explore' };

export function installShell(x) {
  const { $, esc } = x;
  let current = 'layers'; let key = 'section:layers';
  const body = (s) => document.querySelector(`#sect-${s} .sect-body`);

  function setOpen(open) {
    document.body.classList.toggle('left-open', open);
    installOsint({ show, back: () => tools() });
  document.querySelectorAll('.rail [data-section]').forEach((b) => b.setAttribute('aria-pressed', String(open && b.dataset.section === current)));
    try { localStorage.setItem('global-intelligence-atlas-section', open ? current : ''); } catch { /* private mode */ }
  }
  /** Show a section; `html` replaces its content when given (routed from openNotes). */
  let shown = null; // v2.66 what the drawer showed last, so it only moves in when something new opens
  function show(section, title, html, k) {
    current = section; key = k ?? `section:${section}`;
    const fresh = shown !== key || !document.body.classList.contains('left-open'); shown = key;
    // narrower windows (and phones) show one drawer at a time
    if (innerWidth < 1280 && document.body.classList.contains('right-open')) x.closeDetails();
    document.querySelectorAll('.drawer .sect').forEach((el) => { el.hidden = el.id !== `sect-${section}`; });
    $('#drawer-title').textContent = title ?? TITLES[section];
    if (html != null) { const b = body(section); if (b) { b.innerHTML = html; b.scrollTop = 0; if (b.parentElement) b.parentElement.scrollTop = 0; } } // v2.38: the section, not its body, is what scrolls
    setOpen(true);
    if (fresh) { const sec = document.getElementById(`sect-${section}`); const b = sec?.querySelector('.sect-body'); if (b) listIn(section === 'layers' ? sec.querySelectorAll('.group, .sect-body > *') : b.children); } // v2.66 motion.js
  }
  function close() { setOpen(false); key = null; }
  const isOpen = (k) => document.body.classList.contains('left-open') && key === k;

  function explore() {
    const g = (n, c) => glyphSvg(n, c, 22);
    const tours = x.TOURS.map((t) => `<button class="tour-card" data-tour="${t.id}"><b>${esc(t.title)}</b><span>${esc(t.blurb)}</span></button>`).join('');
    show('explore', 'Explore', `
      <h4>Start here</h4>
      <div class="toolgrid">
        <button class="tool" data-start="live">${g('news', '#ff9ec7')}<b>Live tour</b><small>Sit back while the globe flies from event to event.</small></button>
        <button class="tool" data-start="flights">${g('plane', '#8ecbff')}<b>Live flights</b><small>About 10,000 aircraft, gliding in real time.</small></button>
        <button class="tool" data-start="connected">${g('ix', '#7ed6c4')}<b>Connected planet</b><small>Cables, internet buildings, power, ships.</small></button>
        <button class="tool" data-space="moon">${g('moon', '#e8e6df')}<b>Fly to the Moon</b><small>Where it is now, lit by the real Sun.</small></button>
        <button class="tool" data-space="system">${g('sun', '#ffd27a')}<b>The solar system</b><small>Every planet where it is now; click one to fly there.</small></button>
        <button class="tool" data-eclipses="1">${g('eclipse', '#ffd27a')}<b>Eclipses</b><small>The next ones, and watch them happen.</small></button>
        <button class="tool" data-start="moon">${g('moon', '#e8eef3')}<b>Moon and tides</b><small>Phase, distance and the two tidal bulges.</small></button>
        <button class="tool" data-start="wind">${g('dust', '#9fe3ff')}<b>Wind now</b><small>Streaks drifting with the real wind.</small></button>
        <button class="tool" data-start="cams">${g('camera', '#7ed6c4')}<b>Live cameras</b><small>Traffic cameras and a camera wall.</small></button>
      </div>
      <h4>Guided tours</h4>${tours}
      <h4>Test yourself</h4>
      <button class="tour-card" data-mode="quiz"><b>Where on Earth?</b><span>Eight places, click where you think each one is. Closer guesses score more.</span></button>
      <h4>Read more</h4>
      <div class="row"><a class="btn ghost" href="../learn/">Lessons</a><a class="btn ghost" href="../fluid/">Fluid lab</a><a class="btn ghost" href="../download/">Desktop app</a><a class="btn ghost" href="../">Home page</a></div>
      <p class="muted" style="margin-top:12px"><button class="btn ghost" data-whatsnew="1">What’s new in this version</button></p>`);
  }
  function tools() {
    const g = (n, c) => glyphSvg(n, c, 22);
    show('tools', 'Tools', `
      <p class="muted">Each tool works on whatever you are looking at. Keyboard shortcuts are in brackets. <button class="btn ghost" data-keys-open="1">All keys (?)</button></p>
      <h4>Measure and analyse</h4>
      <div class="toolgrid">
        <button class="tool" data-mode="measure">${g('pin', '#e3b55b')}<b>Measure</b><small>Great-circle distance, bearing and light-speed delay.</small></button>
        <button class="tool" data-mode="trace">${g('ix', '#7ed6c4')}<b>Trace [C]</b><small>How a place is wired to the world.</small></button>
        <button class="tool" data-tool="sky">${g('sat', '#b7a3ff')}<b>Sky above here</b><small>Sun, Moon, satellites and planes overhead.</small></button>
        <button class="tool" data-hudscan="1">${g('eye', '#9ff8e8')}<b>Area scan [S]</b><small>Everything around the centre of the view.</small></button>
      </div>
      <h4>Track, plan and draw</h4>
      <div class="toolgrid">
        <button class="tool" data-gev="detect" aria-pressed="${document.body.classList.contains('detect-on')}">${g('eye', '#7dffb2')}<b>Detection boxes [D]</b><small>A box and an id on everything tracked in view.</small></button>
        <button class="tool" data-gev="contacts">${g('target', '#5fe3ff')}<b>Contacts [N]</b><small>Everything tracked within 250 km, nearest first.</small></button>
        <button class="tool" data-gev="directions">${g('route', '#5fe3ff')}<b>Directions</b><small>Drive, walk or cycle from A to B, then fly it.</small></button>
        <button class="tool" data-gev="draw">${g('pen', '#ffcf6b')}<b>Draw</b><small>Areas, lines and pins, measured and kept.</small></button>
        <button class="tool" data-track="1" aria-pressed="false">${g('lock', '#7dffb2')}<b>Track what is open [F]</b><small>Camera lock, a trail and a live readout.</small></button>
        <button class="tool" data-gctx="1" aria-pressed="false">${g('globe2', '#5fe3ff')}<b>Global context [G]</b><small>The full picture, then your view back.</small></button>
        <button class="tool" data-gev-analyst="1">${g('ask', '#5fe3ff')}<b>Analyst [A]</b><small>Ask what is on the globe; get a ranked list.</small></button>
        <button class="tool" data-gev-dir="1">${g('film', '#ffcf6b')}<b>Scene director</b><small>Shots, smooth camera tours, clips.</small></button>
        <button class="tool" data-gev="radio">${g('radio', '#ffcf6b')}<b>World radio</b><small>Listen to stations around the world.</small></button>
      </div>
      <h4>Simulate</h4>
      <div class="toolgrid">
        <button class="tool" data-impact-open="nuke">${g('nuclear', '#ff7a3d')}<b>Nuclear blast</b><small>Pick a weapon, click a place: fireball, blast rings, cloud, fallout.</small></button>
        <button class="tool" data-impact-open="rock">${g('rocket', '#ffcf6b')}<b>Asteroid impact</b><small>Size, speed and angle: airburst or crater, quake, ocean waves.</small></button>
        <button class="tool" data-outbreak-open="1">${g('microbe', '#e85d75')}<b>Outbreak spread</b><small>A fictional germ on real flights; try testing, travel limits, masks, vaccines.</small></button>
      </div>
      <h4>Monitor</h4>
      <div class="toolgrid">
        <button class="tool" data-tool="firemap">${g('flame', '#ff6a3c')}<b>NASA fire map</b><small>Any of the last 7 days: NASA's satellite picture, its fire detections and the named fires.</small></button>
        <button class="tool" data-tool="wildfires">${g('flame', '#ff9a3c')}<b>Wildfire tracker</b><small>The biggest fires now, how they spread, and the view from the ground.</small></button>
        <button class="tool" data-tool="sites">${g('pin', '#ffcf7a')}<b>Sites at risk</b><small>Your own list of places checked against quakes, fires, alerts, storms and conflict.</small></button>
        <button class="tool" data-watch="open">${g('alert', '#e3b55b')}<b>Watch areas</b><small>Get notified about quakes, alerts, emergencies and fires in places you choose.</small></button>
        <button class="tool" data-health="open">${g('server', '#7ed6c4')}<b>Data health</b><small>Is every source working? Last update, counts and errors.</small></button>
        <button class="tool" data-offline="open">${g('server', '#e3b55b')}<b>Offline kit</b><small>What works with no internet, save it all, where am I.</small></button>
      </div>
      <h4>Flights and space</h4>
      <div class="toolgrid">
        <button class="tool" data-board="1">${g('plane', '#8ecbff')}<b>Flights board</b><small>Fastest, highest, emergencies.</small></button>
        <button class="tool" data-ride="on">${g('sat', '#ffd37a')}<b>Ride with the ISS</b><small>The camera follows the station.</small></button>
        <button class="tool" data-tool="exoplanets">${g('sun', '#ffd27a')}<b>Exoplanet hunter</b><small>Every planet found round another star, and a hunt for one yourself.</small></button>
        <button class="tool" data-isslive="0">${g('camera', '#9fe6ff')}<b>Live from the ISS</b><small>Video from cameras outside the station, with where it is now.</small></button>
        <button class="tool" data-dock>${g('rocket', '#7ef0b0')}<b>Dock with the ISS</b><small>Fly a capsule to its docking port.</small></button>
        <button class="tool" data-tool="find">${g('plane', '#e3b55b')}<b>Find a flight</b><small>Callsign, airline, registration or type.</small></button>
        <button class="tool" data-wall="1">${g('camera', '#7ed6c4')}<b>Camera wall</b><small>Every live camera in view.</small></button>
      </div>
      <h4>Time</h4>
      <div class="toolgrid">
        <button class="tool" data-tool="clock">${g('clock', '#9fe6ff')}<b>World clock</b><small>The time in 16 cities, and when their working hours overlap.</small></button>
        <button class="tool" data-tool="time">${g('sun', '#ffd37a')}<b>Time machine</b><small>Run the planet forwards or back, up to 7 days.</small></button>
        <button class="tool" data-start="replay">${g('quake', '#f79d5c')}<b>Replay quakes</b><small>A week of earthquakes at an hour a second.</small></button>
      </div>
      <h4>Look and access</h4>
      <div class="toolgrid">
        <button class="tool" data-tool="radar" aria-pressed="false">${g('radio', '#ffc266')}<b>Radar</b><small>A small map of the whole world in the corner, a dot for everything on the layers that are on. Click it to fly there (B).</small></button>
        <button class="tool" data-tool="maplist">${g('eye', '#9fe6ff')}<b>In view, as a list</b><small>Everything the view shows as text, nearest first, for the keyboard and screen readers (I).</small></button>
        <button class="tool" data-tool="studio">${g('eye', '#c4adff')}<b>Style studio</b><small>Accent colour, size of the words, corners and the globe's picture.</small></button>
      </div>
      <h4>Share and keep</h4>
      <div class="toolgrid">
        <button class="tool" data-share="1">${g('ix', '#eef3f6')}<b>Copy a link</b><small>This view, these layers, what is selected.</small></button>
        <button class="tool" data-view-save="1">${g('pin', '#eef3f6')}<b>Save this view</b><small>Keep it under Saved.</small></button>
        <button class="tool" data-tool="shot">${g('eye', '#eef3f6')}<b>Picture</b><small>Save the globe as a PNG.</small></button>
        <button class="tool" data-tool="spin">${g('moon', '#eef3f6')}<b>Spin [R]</b><small>Rotate the globe slowly.</small></button>
      </div>${osintSection(glyphSvg)}`);
  }

  function open(section) {
    if (document.body.classList.contains('left-open') && current === section) return close();
    if (section === 'layers') return show('layers');
    if (section === 'map') return show('map');
    if (section === 'live') return x.openLive();
    if (section === 'explore') return explore();
    if (section === 'tools') return tools();
    if (section === 'saved') return x.openSaved();
    if (section === 'about') return x.openAbout();
    if (extra[section]) return extra[section]();
  }
  // sections added by other modules (newsdesk.js, intel.js): register(section, open)
  const extra = {};
  const register = (section, fn) => { extra[section] = fn; };
  document.querySelectorAll('.rail [data-section]').forEach((b) => b.addEventListener('click', () => open(b.dataset.section)));
  $('#drawer-close')?.addEventListener('click', close);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]'); if (!t) return;
    const k = t.dataset.tool;
    if (k === 'sky') x.sky();
    if (k === 'time') { $('#timebar').hidden = !$('#timebar').hidden; }
    if (k === 'shot') $('#shot')?.click();
    if (k === 'spin') $('#spin')?.click();
    if (k === 'find') { x.palette(); }
    if (k === 'clock') worldClock();
    if (k === 'wildfires') wildfires();
    if (k === 'exoplanets' || k === 'firemap') lazyTool(k);
  });
  // v2.67 the exoplanet hunter (exohunt.js) and the NASA fire map (firemap.js): loaded the first time they are opened
  const lazy = {};
  async function lazyTool(k) {
    const wrap = { show: (title, html, key) => show('tools', title, html, key), isOpen };
    if (!lazy[k]) lazy[k] = k === 'exoplanets' ? import('./exohunt.js').then((m) => m.installExo(wrap)) : import('./firemap.js').then((m) => m.installFireMap(wrap));
    const t = await lazy[k]; window.gia && (window.gia[k === 'exoplanets' ? 'exoHunt' : 'fireMap'] = t);
    return k === 'exoplanets' ? t.open('home') : t.open();
  }
  // v2.38 the world clock: shown in the Tools section, redrawn every 20 seconds while it is open
  const here = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();
  let picks = DEFAULT_PICKS;
  try { const saved = JSON.parse(localStorage.getItem('global-intelligence-atlas-clock') ?? 'null'); if (Array.isArray(saved)) picks = saved.filter((id) => CITY[id]); } catch { /* private mode */ }
  let clockTimer = null;
  function worldClock(keepScroll) {
    const sc = document.querySelector('#sect-tools'); const top = sc?.scrollTop ?? 0;
    show('tools', 'World clock', clockHtml(Date.now(), picks, here), 'tool:clock');
    if (keepScroll && sc) { sc.scrollTop = top; requestAnimationFrame(() => { sc.scrollTop = top; }); } // the browser can reset it once the ticked box is replaced
    clearInterval(clockTimer);
    clockTimer = setInterval(() => { if (isOpen('tool:clock')) worldClock(true); else clearInterval(clockTimer); }, 20000);
  }
  document.addEventListener('change', (e) => {
    const t = e.target.closest?.('[data-wc-pick]'); if (!t) return;
    const id = t.dataset.wcPick; picks = t.checked ? [...new Set([...picks, id])] : picks.filter((p) => p !== id);
    picks = Object.keys(CITY).filter((k) => picks.includes(k)); // keep west-to-east order
    try { localStorage.setItem('global-intelligence-atlas-clock', JSON.stringify(picks)); } catch { /* private mode */ }
    worldClock(true);
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-wc-back]')) tools(); });
  // v2.39 the wildfire tracker: the biggest fires burning now (firetracker.js)
  async function wildfires() {
    const back = '<p class="row"><button class="btn ghost" data-wc-back="1">Back to Tools</button></p>';
    show('tools', 'Wildfire tracker', '<p class="muted">Grouping the latest NASA FIRMS hot spots into fires…</p>', 'tool:wildfires');
    let rows = window.gia?.state?.data?.fires?.rows;
    if (!rows) { try { rows = (await (await import('./hazards.js')).loadFireRows()).rows; } catch { rows = []; } }
    const html = await biggestHtml(rows);
    if (isOpen('tool:wildfires')) show('tools', 'Wildfire tracker', html + back, 'tool:wildfires');
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.target.matches('input, select, textarea')) return;
    if (document.querySelector('#palette:not([hidden])')) return;
    if (document.body.classList.contains('left-open') && !document.body.classList.contains('right-open')) close();
  });
  // restore the last open section (Layers on a first visit)
  let last = 'layers'; try { last = localStorage.getItem('global-intelligence-atlas-section') ?? 'layers'; } catch { /* ignore */ }
  if (matchMedia('(max-width: 860px)').matches) close(); else if (!last) close(); else if (last === 'layers' || !['explore', 'tools', 'news', 'intel'].includes(last)) show('layers'); else setTimeout(() => open(last), 0);
  return { show, close, open, isOpen, current: () => current, explore, tools, register, worldClock, wildfires };
}
