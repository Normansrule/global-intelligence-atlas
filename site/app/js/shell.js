// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas: the app shell. A rail of sections on the left (Layers, Live, Explore, Tools, Saved, About)
// opens one section at a time in the left drawer; details of whatever you click open in the right drawer.
// The globe gets whatever space is left, so panels never cover each other or the controls.
import { listIn } from './motion.js';
import { glyphSvg } from './icons.js';
import { installOsint, osintSection } from './osint.js';
import { clockHtml, DEFAULT_PICKS, CITY } from './worldclock.js';
import { biggestHtml } from './firetracker.js';
import { toolsHtml, simulateHtml, readRecent, noteRecent } from './toolreg.js'; // v2.91 every tool in one list

const TITLES = { layers: 'Layers', map: 'Map style', live: 'Live now', explore: 'Explore', tools: 'Tools', simulate: 'Simulate', news: 'News', intel: 'Open-source intelligence', saved: 'Saved views', about: 'About and sources' };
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
    const rail = current === 'tools' && lastList === 'simulate' && key?.startsWith('tool:') ? 'simulate' : current; // v2.91 a simulator opened from Simulate keeps Simulate lit
    document.querySelectorAll('.rail [data-section]').forEach((b) => b.setAttribute('aria-pressed', String(open && b.dataset.section === rail)));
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
  // v2.91 Tools is drawn from one list (toolreg.js): a box to find a tool, the last ones used, then every group, with
  // Simulate first. Typing filters the cards in place, so the box keeps its focus.
  let lastList = 'tools'; let toolQ = '';
  function tools() {
    lastList = 'tools';
    const g = (n, c, s = 22) => glyphSvg(n, c, s);
    show('tools', 'Tools', `
      <div class="tool-filter"><input id="tool-filter" type="search" placeholder="Find a tool…" aria-label="Find a tool" autocomplete="off" value="${esc(toolQ)}" /><button class="btn ghost" data-keys-open="1" title="Every keyboard shortcut (?)">Keys</button></div>
      <div id="tool-list">${toolsHtml(g, { q: toolQ, recent: readRecent() })}</div>
      <div id="tool-osint"${toolQ ? ' hidden' : ''}>${osintSection(glyphSvg)}</div>`);
  }
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'tool-filter') return;
    toolQ = e.target.value; const list = document.getElementById('tool-list'); if (!list) return;
    list.innerHTML = toolsHtml((n, c, s = 22) => glyphSvg(n, c, s), { q: toolQ, recent: readRecent() });
    const os = document.getElementById('tool-osint'); if (os) os.hidden = !!toolQ.trim();
  });
  document.addEventListener('keydown', (e) => { // Enter in the box opens the first tool it found
    if (e.target.id !== 'tool-filter' || e.key !== 'Enter') return;
    e.preventDefault(); document.querySelector('#tool-list .tool')?.click();
  });
  // v2.91 the Simulate section (rail, or K): the nuclear blast, the asteroid and the outbreak, then the other things to play out
  function simulate() { lastList = 'simulate'; show('simulate', 'Simulate', simulateHtml(glyphSvg)); }
  const back = () => (lastList === 'simulate' ? simulate() : tools());
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-tid]'); if (t) noteRecent(t.dataset.tid);
    const k = e.target.closest?.('[data-tool-key]'); // a tool that only has a key (W, P, U, H): press it for them
    if (k) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k.dataset.toolKey.toLowerCase(), bubbles: true, cancelable: true }));
    const so = e.target.closest?.('[data-section-open]'); if (so) open(so.dataset.sectionOpen);
  });
  document.addEventListener('keydown', (e) => { // K opens (or closes) Simulate
    if ((e.key !== 'k' && e.key !== 'K') || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    if (document.querySelector('#palette:not([hidden]), #keys:not([hidden])')) return;
    e.preventDefault(); open('simulate');
  });

  function open(section) {
    if (document.body.classList.contains('left-open') && current === section) return close();
    if (section === 'layers') return show('layers');
    if (section === 'map') return show('map');
    if (section === 'live') return x.openLive();
    if (section === 'explore') return explore();
    if (section === 'tools') return tools();
    if (section === 'simulate') return simulate();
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
  document.addEventListener('click', (e) => { if (e.target.closest('[data-wc-back]')) back(); });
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
  if (matchMedia('(max-width: 860px)').matches) close(); else if (!last) close(); else if (last === 'layers' || !['explore', 'tools', 'simulate', 'news', 'intel'].includes(last)) show('layers'); else setTimeout(() => open(last), 0);
  return { show, close, open, isOpen, current: () => current, explore, tools, simulate, register, worldClock, wildfires };
}
