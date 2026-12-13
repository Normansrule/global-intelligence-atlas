// SPDX-License-Identifier: AGPL-3.0-only
// v2.62 The Sun clock: in a street close-up, the buildings and trees throw their shadows where the real Sun puts them
// right now. This small bar at the foot of the view moves the Sun through the day (and to the longest and shortest
// days and the equinox), so you can watch the shadows swing round, stretch at sunset and the windows come on at dusk.
// It moves the app's own clock (the time machine), so the Sun over the globe, the day and night line and the stars
// all agree with the shadows in the street; Now (or Live) brings everything back to the real time.
// Times are local sun time (noon = the Sun at its highest over that spot), worked out from the longitude alone, so
// they can differ from the clocks there by the time zone and summer time.

const pad = (n) => String(n).padStart(2, '0');
/** Minutes after local sun midnight → "hh:mm". */
export const hhmm = (m) => `${pad(Math.floor((((m % 1440) + 1440) % 1440) / 60))}:${pad(Math.floor(((m % 60) + 60) % 60))}`;
/** Local sun time at a longitude, in minutes after midnight. */
export const sunMinutes = (date, lng) => (((date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60 + lng * 4) % 1440) + 1440) % 1440;
/** The day chosen: 'today', or a solstice or equinox of this year: { y, m (0-11), d }. */
export function dayOf(choice, now = new Date()) {
  const y = now.getUTCFullYear();
  if (choice === 'jun') return { y, m: 5, d: 21 };
  if (choice === 'dec') return { y, m: 11, d: 21 };
  if (choice === 'mar') return { y, m: 2, d: 20 };
  return { y, m: now.getUTCMonth(), d: now.getUTCDate() };
}
/** The moment that is `minutes` of local sun time on that day at longitude `lng`. */
export function sunMoment(day, minutes, lng) { return new Date(Date.UTC(day.y, day.m, day.d) + (minutes - lng * 4) * 60_000); }
/** Words for the Sun: "Sun 34° up · shadows 1.5× as long as the buildings are tall", or below the horizon. */
export function sunWords(shadow) {
  if (!shadow) return '';
  if (shadow.elev <= 0) return shadow.elev > -6 ? 'Sun just below the horizon: twilight, no shadows' : 'Sun below the horizon: night';
  const len = shadow.len; const x = len < 0.1 ? 'almost none' : len >= 20 ? 'over 20× the height' : `${len < 10 ? len.toFixed(1) : Math.round(len)}× the height`;
  return `Sun ${Math.round(shadow.elev)}° up in the ${compass(shadow.az)} · shadows ${x}, pointing ${compass(shadow.dir)}`;
}
const compass = (deg) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/**
 * Mounts the bar. `closeup()` returns the close-up (closeup.js) or null until it loads. Returns { el, update(), set(day,
 * minutes), live(), stats() }.
 */
export function installSunClock({ closeup, clock = null, host = document.body, every = 500 }) {
  const el = document.createElement('div'); el.id = 'sunclock'; el.hidden = true; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Sun clock: move the Sun through the day');
  el.innerHTML = `<button type="button" data-sun-now aria-pressed="true" title="Back to the real time">Now</button>
    <label class="sc-time"><span class="sr-only">Local sun time</span><input type="range" min="0" max="1435" step="5" value="720" data-sun-time aria-describedby="sc-say"></label>
    <b data-sun-clock title="Local sun time: noon is when the Sun is highest here">12:00</b>
    <label><span class="sr-only">Day</span><select data-sun-day><option value="today">Today</option><option value="jun">21 June</option><option value="mar">20 March</option><option value="dec">21 December</option></select></label>
    <span id="sc-say" class="sc-say" data-sun-say aria-live="polite"></span>`;
  host.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const st = { live: true, day: 'today', min: 720, lng: 0, shown: false };
  function apply() {
    const cu = closeup(); if (!cu?.setSunTime) return;
    const when = st.live ? null : sunMoment(dayOf(st.day), st.min, st.lng);
    if (clock) { if (when) { clock.set(+when); clock.pause(true); } else clock.live(); cu.setSunTime(null); cu.resun?.(); } else cu.setSunTime(when);
    $('[data-sun-now]').setAttribute('aria-pressed', String(st.live));
  }
  $('[data-sun-time]').addEventListener('input', (e) => { st.live = false; st.min = Number(e.target.value); apply(); paint(); });
  $('[data-sun-day]').addEventListener('change', (e) => { st.day = e.target.value; st.live = false; apply(); paint(); });
  $('[data-sun-now]').addEventListener('click', () => { st.live = true; st.day = 'today'; $('[data-sun-day]').value = 'today'; apply(); paint(); });
  function paint() {
    const s = closeup()?.sun?.(); if (!s) return;
    if (s.lng != null) st.lng = s.lng;
    if (clock) st.live = clock.isLive();
    $('[data-sun-now]').setAttribute('aria-pressed', String(st.live));
    if (st.live || (clock && document.activeElement !== $('[data-sun-time]'))) { st.min = Math.round(sunMinutes(s.when, st.lng) / 5) * 5 % 1440; $('[data-sun-time]').value = String(st.min); }
    $('[data-sun-clock]').textContent = hhmm(st.min);
    const say = sunWords(s.shadow); if ($('[data-sun-say]').textContent !== say) $('[data-sun-say]').textContent = say;
  }
  function update() {
    const s = closeup()?.sun?.(); const want = !!s?.world && (document.body.dataset.scene ?? 'globe') === 'globe';
    if (want !== st.shown) { st.shown = want; el.hidden = !want; document.body.classList.toggle('sun-clock', want); }
    if (want) paint();
  }
  const timer = setInterval(update, every);
  return {
    el, update,
    /** Put the Sun at `minutes` of local sun time on `day` ('today', 'jun', 'mar', 'dec'). */
    set(day = 'today', minutes = 720) { st.day = day; st.min = minutes; st.live = false; $('[data-sun-day]').value = day; $('[data-sun-time]').value = String(minutes); apply(); paint(); },
    live() { $('[data-sun-now]').click(); },
    stats: () => ({ shown: st.shown, live: st.live, day: st.day, min: st.min, time: hhmm(st.min), say: $('[data-sun-say]').textContent }),
    stop() { clearInterval(timer); el.remove(); },
  };
}
