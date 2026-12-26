// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.91: every tool in one list, so each one is easy to reach.
// The list draws the Tools section (with a "Find a tool" box and the last tools you used at the top), the new Simulate
// section on the rail (key K), the tools in the command palette (Ctrl+K), and the links that open one tool straight
// away (app/?tool=nuke). Each tool keeps its own trigger where it was wired up: a click on an element with its
// attribute (every one is a delegated document listener) or its key. This file only names them and fires them.

/** The groups, in the order the Tools section shows them. Simulate leads, because it was the hardest to find. */
export const GROUPS = ['Simulate', 'Measure and analyse', 'Track, plan and draw', 'Monitor', 'Flights and space', 'Time', 'Look and access', 'Share and keep'];

/**
 * One row per tool. attr: the attributes of the element that opens it (the same element the feature already listens
 * for); key: its keyboard shortcut (shown, and pressed when the tool has no element); href: a page of its own;
 * words: other names people search for; pal: false when the command palette already lists it as an action.
 */
export const TOOLS = [
  // Simulate
  { id: 'nuke', g: 'Simulate', glyph: 'nuclear', c: '#ff7a3d', label: 'Nuclear blast', blurb: 'Pick a weapon, click a place: fireball, blast rings, cloud, fallout.', attr: 'data-impact-open="nuke"', words: 'nuke bomb atomic hydrogen explosion nukemap warhead detonate impact simulator' },
  { id: 'asteroid', g: 'Simulate', glyph: 'rocket', c: '#ffcf6b', label: 'Asteroid impact', blurb: 'Size, speed and angle: airburst or crater, quake, ocean waves.', attr: 'data-impact-open="rock"', words: 'meteor meteorite comet strike crater tsunami impact simulator space rock' },
  { id: 'outbreak', g: 'Simulate', glyph: 'microbe', c: '#e85d75', label: 'Outbreak spread', blurb: 'A fictional germ on real flights; try testing, travel limits, masks, vaccines.', attr: 'data-outbreak-open="1"', words: 'pandemic epidemic virus disease plague germ infection contagion simulator' },
  { id: 'eclipse', g: 'Simulate', glyph: 'eclipse', c: '#ffd27a', label: 'Eclipses', blurb: 'The next ones, and watch them happen.', attr: 'data-eclipses="1"', words: 'solar lunar eclipse shadow totality' },
  { id: 'replay', g: 'Simulate', glyph: 'quake', c: '#f79d5c', label: 'Replay quakes', blurb: 'A week of earthquakes at an hour a second.', attr: 'data-start="replay"', words: 'earthquake replay week timelapse', pal: false },
  { id: 'dock', g: 'Simulate', glyph: 'rocket', c: '#7ef0b0', label: 'Dock with the ISS', blurb: 'Fly a capsule to its docking port.', attr: 'data-dock', words: 'space station capsule docking dragon soyuz international space station', pal: false },
  // Measure and analyse
  { id: 'measure', g: 'Measure and analyse', glyph: 'pin', c: '#e3b55b', label: 'Measure', blurb: 'Great-circle distance, bearing and light-speed delay.', attr: 'data-mode="measure"', key: 'M', words: 'distance ruler bearing elevation profile' },
  { id: 'trace', g: 'Measure and analyse', glyph: 'ix', c: '#7ed6c4', label: 'Trace', blurb: 'How a place is wired to the world.', attr: 'data-mode="trace"', key: 'C', words: 'connections cables internet power', pal: false },
  { id: 'where', g: 'Measure and analyse', glyph: 'camera', c: '#9fe6ff', label: 'Where was this?', blurb: 'Find a place from a photo or a sound.', key: 'W', words: 'geolocate photo picture sound locate image', pal: false },
  { id: 'sky', g: 'Measure and analyse', glyph: 'sat', c: '#b7a3ff', label: 'Sky above here', blurb: 'Sun, Moon, satellites and planes overhead.', attr: 'data-tool="sky"', words: 'overhead satellites planets stars', pal: false },
  { id: 'scan', g: 'Measure and analyse', glyph: 'eye', c: '#9ff8e8', label: 'Area scan', blurb: 'Everything around the centre of the view.', attr: 'data-hudscan="1"', key: 'S', words: 'scan nearby around' },
  { id: 'analyst', g: 'Measure and analyse', glyph: 'ask', c: '#5fe3ff', label: 'Analyst', blurb: 'Ask what is on the globe; get a ranked list.', attr: 'data-gev-analyst="1"', key: 'A', words: 'ask question query rank' },
  { id: 'context', g: 'Measure and analyse', glyph: 'globe2', c: '#5fe3ff', label: 'Global context', blurb: 'The full picture, then your view back.', attr: 'data-gctx="1"', key: 'G', words: 'overview whole world context', pressed: () => document.body.classList.contains('context-on') },
  // Track, plan and draw
  { id: 'detect', g: 'Track, plan and draw', glyph: 'eye', c: '#7dffb2', label: 'Detection boxes', blurb: 'A box and an id on everything tracked in view.', attr: 'data-gev="detect"', key: 'D', words: 'boxes detect identify', pressed: () => document.body.classList.contains('detect-on') },
  { id: 'contacts', g: 'Track, plan and draw', glyph: 'target', c: '#5fe3ff', label: 'Contacts', blurb: 'Everything tracked within 250 km, nearest first.', attr: 'data-gev="contacts"', key: 'N', words: 'nearby nearest tracked' },
  { id: 'track', g: 'Track, plan and draw', glyph: 'lock', c: '#7dffb2', label: 'Track what is open', blurb: 'Camera lock, a trail and a live readout.', attr: 'data-track="1"', key: 'F', words: 'follow lock camera' },
  { id: 'directions', g: 'Track, plan and draw', glyph: 'route', c: '#5fe3ff', label: 'Directions', blurb: 'Drive, walk or cycle from A to B, then fly it.', attr: 'data-gev="directions"', words: 'route drive walk cycle navigate' },
  { id: 'draw', g: 'Track, plan and draw', glyph: 'pen', c: '#ffcf6b', label: 'Draw', blurb: 'Areas, lines and pins, measured and kept.', attr: 'data-gev="draw"', words: 'draw polygon area annotate' },
  { id: 'director', g: 'Track, plan and draw', glyph: 'film', c: '#ffcf6b', label: 'Scene director', blurb: 'Shots, smooth camera tours, clips.', attr: 'data-gev-dir="1"', words: 'video film camera tour record' },
  { id: 'dropin', g: 'Track, plan and draw', glyph: 'person', c: '#ffd37a', label: 'Drop in', blurb: 'Street view and photo view at the middle of the map.', key: 'P', words: 'street view pegman panorama walk photo', pal: false },
  { id: 'radio', g: 'Track, plan and draw', glyph: 'radio', c: '#ffcf6b', label: 'World radio', blurb: 'Listen to stations around the world.', attr: 'data-gev="radio"', words: 'radio music listen stations' },
  // Monitor
  { id: 'outlook', g: 'Monitor', glyph: 'eye', c: '#cfe6ff', label: 'Outlook', blurb: 'What may happen next: conflict, politics, economy, storms, space weather, with each forecast\'s odds and source.', attr: 'data-tool="outlook"', key: 'E', words: 'forecast prediction odds future events' },
  { id: 'firemap', g: 'Monitor', glyph: 'flame', c: '#ff6a3c', label: 'NASA fire map', blurb: 'Any of the last 7 days: NASA\'s satellite picture, its fire detections and the named fires.', attr: 'data-tool="firemap"', words: 'fire firms wildfire satellite' },
  { id: 'wildfires', g: 'Monitor', glyph: 'flame', c: '#ff9a3c', label: 'Wildfire tracker', blurb: 'The biggest fires now, how they spread, and the view from the ground.', attr: 'data-tool="wildfires"', words: 'fire wildfire bushfire spread' },
  { id: 'sites', g: 'Monitor', glyph: 'pin', c: '#ffcf7a', label: 'Sites at risk', blurb: 'Your own list of places checked against quakes, fires, alerts, storms and conflict.', attr: 'data-tool="sites"', words: 'risk assets places portfolio' },
  { id: 'watch', g: 'Monitor', glyph: 'alert', c: '#e3b55b', label: 'Watch areas', blurb: 'Get notified about quakes, alerts, emergencies and fires in places you choose.', attr: 'data-watch="open"', words: 'notify alert notification' },
  { id: 'health', g: 'Monitor', glyph: 'server', c: '#7ed6c4', label: 'Data health', blurb: 'Is every source working? Last update, counts and errors.', attr: 'data-health="open"', words: 'status sources feeds errors' },
  { id: 'offline', g: 'Monitor', glyph: 'server', c: '#e3b55b', label: 'Offline kit', blurb: 'What works with no internet, save it all, where am I.', attr: 'data-offline="open"', words: 'offline no internet save download' },
  { id: 'book', g: 'Monitor', glyph: 'pen', c: '#d9c7a0', label: 'Atlas book', blurb: 'The whole atlas to print or keep as a PDF, for use with no computer.', href: 'book.html', words: 'print pdf book paper' },
  // Flights and space
  { id: 'find', g: 'Flights and space', glyph: 'plane', c: '#e3b55b', label: 'Find a flight', blurb: 'Callsign, airline, registration or type.', attr: 'data-tool="find"', words: 'flight callsign airline search', pal: false },
  { id: 'board', g: 'Flights and space', glyph: 'plane', c: '#8ecbff', label: 'Flights board', blurb: 'Fastest, highest, emergencies.', attr: 'data-board="1"', words: 'flights fastest highest emergency squawk', pal: false },
  { id: 'corpjets', g: 'Flights and space', glyph: 'plane', c: '#e3b55b', label: 'Company jets', blurb: 'Jets of big companies, where they went, and trips that might hint at a deal (speculation).', attr: 'data-tool="corpjets"', words: 'business jet merger deal corporate ceo' },
  { id: 'ride', g: 'Flights and space', glyph: 'sat', c: '#ffd37a', label: 'Ride with the ISS', blurb: 'The camera follows the station.', attr: 'data-ride="on"', words: 'iss space station follow', pal: false },
  { id: 'isslive', g: 'Flights and space', glyph: 'camera', c: '#9fe6ff', label: 'Live from the ISS', blurb: 'Video from cameras outside the station, with where it is now.', attr: 'data-isslive="0"', words: 'iss video stream earth from space' },
  { id: 'exoplanets', g: 'Flights and space', glyph: 'sun', c: '#ffd27a', label: 'Exoplanet hunter', blurb: 'Every planet found round another star, and a hunt for one yourself.', attr: 'data-tool="exoplanets"', words: 'exoplanet planets stars transit kepler tess' },
  { id: 'system', g: 'Flights and space', glyph: 'sun', c: '#ffd27a', label: 'The solar system', blurb: 'Every planet where it is now; click one to fly there.', attr: 'data-space="system"', words: 'planets space sun mars jupiter saturn' },
  { id: 'wall', g: 'Flights and space', glyph: 'camera', c: '#7ed6c4', label: 'Camera wall', blurb: 'Every live camera in view.', attr: 'data-wall="1"', words: 'webcams cameras live video', pal: false },
  // Time
  { id: 'clock', g: 'Time', glyph: 'clock', c: '#9fe6ff', label: 'World clock', blurb: 'The time in 16 cities, and when their working hours overlap.', attr: 'data-tool="clock"', words: 'time zones meeting planner' },
  { id: 'time', g: 'Time', glyph: 'sun', c: '#ffd37a', label: 'Time machine', blurb: 'Run the planet forwards or back, up to 7 days.', attr: 'data-tool="time"', words: 'time travel past future speed' },
  { id: 'beforeafter', g: 'Time', glyph: 'sat', c: '#9fe6ff', label: 'Before and after', blurb: 'NASA\'s satellite picture of this place on two days, with a slider between them.', attr: 'data-tool="beforeafter"', key: 'J', words: 'compare satellite change slider' },
  { id: 'future', g: 'Time', glyph: 'storm', c: '#9fd0ff', label: 'Future view', blurb: 'The next hours and days over the globe.', key: 'U', words: 'forecast weather next days hologram' },
  // Look and access
  { id: 'radar', g: 'Look and access', glyph: 'radio', c: '#ffc266', label: 'Radar', blurb: 'A small map of the whole world in the corner, a dot for everything on the layers that are on. Click it to fly there.', attr: 'data-tool="radar"', key: 'B', words: 'minimap overview corner' },
  { id: 'maplist', g: 'Look and access', glyph: 'eye', c: '#9fe6ff', label: 'In view, as a list', blurb: 'Everything the view shows as text, nearest first, for the keyboard and screen readers.', attr: 'data-tool="maplist"', key: 'I', words: 'list text screen reader accessibility' },
  { id: 'studio', g: 'Look and access', glyph: 'eye', c: '#c4adff', label: 'Style studio', blurb: 'Accent colour, size of the words, corners and the globe\'s picture.', attr: 'data-tool="studio"', words: 'theme colour font size language settings' },
  { id: 'clean', g: 'Look and access', glyph: 'globe2', c: '#eef3f6', label: 'Clean view', blurb: 'Only the globe and the stars; every panel put away.', key: 'H', words: 'hide panels fullscreen present' },
  { id: 'keys', g: 'Look and access', glyph: 'ask', c: '#eef3f6', label: 'Keyboard shortcuts', blurb: 'Every key the globe answers to.', attr: 'data-keys-open="1"', key: '?', words: 'keys shortcuts hotkeys', pal: false },
  // Share and keep
  { id: 'share', g: 'Share and keep', glyph: 'ix', c: '#eef3f6', label: 'Copy a link', blurb: 'This view, these layers, what is selected.', attr: 'data-share="1"', words: 'share link url' },
  { id: 'save', g: 'Share and keep', glyph: 'pin', c: '#eef3f6', label: 'Save this view', blurb: 'Keep it under Saved.', attr: 'data-view-save="1"', words: 'bookmark save', pal: false },
  { id: 'saved', g: 'Share and keep', glyph: 'pin', c: '#eef3f6', label: 'Saved views', blurb: 'The views you kept.', attr: 'data-section-open="saved"', words: 'bookmarks saved', pal: false },
  { id: 'shot', g: 'Share and keep', glyph: 'eye', c: '#eef3f6', label: 'Picture', blurb: 'Save the globe as a PNG.', attr: 'data-tool="shot"', words: 'screenshot image png', pal: false },
  { id: 'spin', g: 'Share and keep', glyph: 'moon', c: '#eef3f6', label: 'Spin', blurb: 'Rotate the globe slowly.', attr: 'data-tool="spin"', key: 'R', words: 'rotate auto-rotate', pal: false },
];
export const TOOL = Object.fromEntries(TOOLS.map((t) => [t.id, t]));
/** Old and other names a link may use for a tool (?tool=impact opens the nuclear blast). */
export const ALIAS = { impact: 'nuke', nuclear: 'nuke', bomb: 'nuke', rock: 'asteroid', meteor: 'asteroid', plague: 'outbreak', pandemic: 'outbreak', epidemic: 'outbreak', eclipses: 'eclipse', quakes: 'replay' };
export const toolFor = (id) => TOOL[String(id ?? '').toLowerCase()] ?? TOOL[ALIAS[String(id ?? '').toLowerCase()]] ?? null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** How well a tool matches what was typed: 0 for no match, higher for a better one. Every word typed must be found. */
export function matchScore(t, q) {
  const words = String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return 1;
  const label = t.label.toLowerCase(); const all = `${label} ${t.blurb} ${t.words ?? ''} ${t.g}`.toLowerCase();
  if (!words.every((w) => all.includes(w))) return 0;
  const q1 = words.join(' ');
  return label.startsWith(q1) ? 4 : label.includes(q1) ? 3 : words.every((w) => label.includes(w)) ? 2.5 : 1;
}

/** One tool's card: the same element its feature listens for, with its glyph, name, shortcut and one line. */
export function cardHtml(t, glyph) {
  const name = `<b>${esc(t.label)}${t.key ? ` <kbd>${esc(t.key)}</kbd>` : ''}</b>`;
  const pressed = t.pressed ? ` aria-pressed="${t.pressed() ? 'true' : 'false'}"` : '';
  const inner = `${glyph(t.glyph, t.c, 22)}${name}<small>${esc(t.blurb)}</small>`;
  const tid = `data-tid="${t.id}"`;
  if (t.href) return `<a class="tool" ${tid} href="${esc(t.href)}" target="_blank" rel="noopener">${inner}</a>`;
  if (!t.attr) return `<button class="tool" type="button" ${tid} data-tool-key="${esc(t.key)}">${inner}</button>`;
  return `<button class="tool" type="button" ${tid} ${t.attr}${pressed}>${inner}</button>`;
}

/** The Tools section: Recent (when there is any), then every group. q filters it. */
export function toolsHtml(glyph, { q = '', recent = [] } = {}) {
  const hit = TOOLS.filter((t) => matchScore(t, q) > 0);
  if (q.trim()) {
    const best = hit.map((t) => [matchScore(t, q), t]).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
    return best.length ? `<div class="toolgrid">${best.map((t) => cardHtml(t, glyph)).join('')}</div>` : `<p class="muted tf-none">No tool by that name. Try a word like blast, fire, flight or time.</p>`;
  }
  const rec = recent.map(toolFor).filter(Boolean).slice(0, 4);
  return (rec.length ? `<h4>Recent</h4><div class="toolgrid tool-recent">${rec.map((t) => cardHtml(t, glyph)).join('')}</div>` : '')
    + GROUPS.map((g) => `<h4>${esc(g)}</h4><div class="toolgrid">${TOOLS.filter((t) => t.g === g).map((t) => cardHtml(t, glyph)).join('')}</div>`).join('');
}

/** The Simulate section: the three simulators large, then the other things to play out. */
export function simulateHtml(glyph) {
  const big = ['nuke', 'asteroid', 'outbreak'].map((id) => TOOL[id]);
  const more = TOOLS.filter((t) => t.g === 'Simulate' && !big.includes(t)).concat([TOOL.time, TOOL.future]);
  return `<p class="sim-edu muted">Educational simulations from public physics and health models; not forecasts.</p>
    <div class="simgrid">${big.map((t) => cardHtml(t, (n, c) => glyph(n, c, 34)).replace('class="tool"', 'class="tool sim-big"')).join('')}</div>
    <h4>Also play out</h4><div class="toolgrid">${more.map((t) => cardHtml(t, glyph)).join('')}</div>`;
}

// ------------------------------------------------------------ recent tools (kept in this browser)
export const RECENT_KEY = 'gia-recent-tools';
export function readRecent() { try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(r) ? r.filter((id) => TOOL[id]) : []; } catch { return []; } }
export function noteRecent(id) {
  if (!TOOL[id]) return readRecent();
  const r = [id, ...readRecent().filter((x) => x !== id)].slice(0, 4);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* private mode */ }
  return r;
}

/** Open a tool from anywhere (the palette, a link): fire its own trigger, as a click on its card would. */
export function runTool(id) {
  const t = toolFor(id); if (!t) return false;
  noteRecent(t.id);
  if (t.href) { window.open(t.href, '_blank', 'noopener'); return true; }
  if (!t.attr) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: t.key.toLowerCase(), bubbles: true, cancelable: true })); return true; }
  const host = document.createElement('div'); host.hidden = true; host.innerHTML = cardHtml(t, () => ''); document.body.append(host);
  try { host.firstElementChild.click(); } finally { host.remove(); }
  return true;
}
