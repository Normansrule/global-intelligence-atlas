// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.71: In view, as a list. Everything the globe shows in the current view, as plain text
// grouped by layer, nearest the middle first, each with how far and which way it is from the middle. Made for the
// keyboard and for screen readers (roadmap item 11, "a keyboard and screen-reader list view of what is on the map"),
// and handy for anyone: Tab through it, Enter opens that thing's card. Press I, or Tools → In view, as a list.
// Pure helpers first (nameOf, bearingWords, kmBetween, collect), then the panel.
export const MAX_PER = 30;
const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (h) => String(h ?? '').replace(/<br\s*\/?>/gi, ' · ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function kmBetween(lat1, lng1, lat2, lng2) {
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way the second place is from the first, in one of eight words. */
export function bearingWords(lat1, lng1, lat2, lng2) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return POINTS[Math.round(deg / 45) % 8];
}
/** How far and which way, for reading aloud: "at the middle", "40 km north-east", "1,200 km west". */
export function whereWords(km, dir) {
  if (km < 1) return 'at the middle';
  const n = km < 10 ? Math.round(km * 10) / 10 : km < 100 ? Math.round(km) : Math.round(km / 10) * 10;
  return `${n.toLocaleString('en-GB')} km ${dir}`;
}
/** A short name for one thing on the map, from what its layer drew, else from its data, else the layer's own name. */
export function nameOf(item, fallback = 'Unnamed') {
  const d = item?.ref?.d ?? {};
  const pick = item.label || item.text || d.title || d.name || d.call?.trim?.() || d.properties?.title || d.properties?.name || d.place || plain(item.tip).slice(0, 90);
  return String(pick || fallback).trim() || fallback;
}
/** The horizon seen from a camera `alt` Earth radii above the ground, as an angle (degrees) from the middle. */
export const horizonDeg = (alt) => (Math.acos(1 / (1 + Math.max(0, alt))) * 180) / Math.PI;

/**
 * Group what is in view. `layers` = [{ id, label, items: [{ lat, lng, ref, label?, text?, tip? }] }]; `pov` = { lat, lng,
 * altitude }; `onScreen(lat, lng)` (optional) says whether a place is inside the window. Each thing is listed once
 * (several channels can draw the same thing), nearest the middle first, at most `max` per layer; `n` counts them all. Layers come in order of their nearest thing.
 */
export function collect(layers, pov, { max = MAX_PER, onScreen = null } = {}) {
  const cap = horizonDeg(pov.altitude) * (Math.PI / 180) * R * 0.98; // a little inside the horizon, where things are readable
  const out = [];
  for (const l of layers) {
    const seen = new Set(); const items = [];
    for (const it of l.items ?? []) {
      if (!it?.ref || !Number.isFinite(it.lat) || !Number.isFinite(it.lng)) continue;
      const key = it.ref.d ?? it; if (seen.has(key)) continue; seen.add(key);
      const km = kmBetween(pov.lat, pov.lng, it.lat, it.lng); if (km > cap) continue;
      if (onScreen && !onScreen(it.lat, it.lng)) continue;
      items.push({ km, it });
    }
    if (!items.length) continue;
    items.sort((a, b) => a.km - b.km);
    out.push({ id: l.id, label: l.label, n: items.length, items: items.slice(0, max).map(({ km, it }) => ({ name: nameOf(it, l.label), lat: it.lat, lng: it.lng, km, dir: bearingWords(pov.lat, pov.lng, it.lat, it.lng), ref: it.ref })) });
  }
  return out.sort((a, b) => a.items[0].km - b.items[0].km || b.n - a.n); // the layer with something nearest the middle first
}

export function listHtml(groups, where = '') {
  const total = groups.reduce((s, g) => s + g.n, 0);
  if (!total) return `<p class="ml-sum" tabindex="-1" aria-live="polite">Nothing from the layers that are on is in this view${where ? ` of ${esc(where)}` : ''}. Zoom out, move, or turn on more layers (L).</p>`;
  let k = 0;
  return `<p class="ml-sum" tabindex="-1" aria-live="polite">${total.toLocaleString('en-GB')} thing${total === 1 ? '' : 's'} in view${where ? ` around ${esc(where)}` : ''}, from ${groups.length} layer${groups.length === 1 ? '' : 's'}. Nearest the middle first; Enter opens one.</p>
    <p class="row"><button class="btn ghost" data-ml-refresh>Update to this view</button></p>
    ${groups.map((g) => `<section class="ml-group" aria-labelledby="ml-h-${esc(g.id)}"><h4 id="ml-h-${esc(g.id)}">${esc(g.label)} <small>${g.n > g.items.length ? `nearest ${g.items.length} of ${g.n.toLocaleString('en-GB')}` : g.n.toLocaleString('en-GB')}</small></h4>
      <ul class="ml-list">${g.items.map((x) => `<li><button class="ml-row" data-ml-go="${k++}"><span>${esc(x.name)}</span><small>${esc(whereWords(x.km, x.dir))}</small></button></li>`).join('')}</ul></section>`).join('')}`;
}

export function installMapList(api, show) {
  let refs = [];
  function groups() {
    const { state, LAYERS, globe } = api;
    const box = globe.renderer?.().domElement?.getBoundingClientRect?.();
    const onScreen = box ? (lat, lng) => { const p = globe.getScreenCoords(lat, lng, 0); return p && p.x >= 0 && p.y >= 0 && p.x <= box.width && p.y <= box.height; } : null;
    const layers = LAYERS.filter((l) => state.on.has(l.id) && state.chan[l.id]).map((l) => {
      const ch = state.chan[l.id];
      return { id: l.id, label: String(l.label).replace(/ \([^()]+\)$/, ''), items: [...(ch.points ?? []), ...(ch.labels ?? []), ...(ch.html ?? []), ...(ch.pick ?? [])] };
    });
    return collect(layers, state.pov, { onScreen });
  }
  function open() {
    const g = groups(); refs = g.flatMap((x) => x.items.map((i) => i.ref));
    const where = api.placeName?.(api.state.pov.lat, api.state.pov.lng) ?? '';
    show('In view, as a list', listHtml(g, where), 'tool:maplist');
    return g;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-ml-refresh]')) { open(); document.querySelector('.ml-sum')?.focus?.(); return; }
    const b = e.target.closest?.('[data-ml-go]'); if (!b) return;
    const ref = refs[Number(b.dataset.mlGo)]; if (!ref) return;
    api.select(ref); const d = ref.d ?? {}; const lat = d.lat ?? d.geometry?.coordinates?.[1]; const lng = d.lng ?? d.geometry?.coordinates?.[0];
    if (Number.isFinite(lat) && Number.isFinite(lng)) api.fly(lat, lng, Math.min(api.state.pov.altitude, 1.2), false);
  });
  return { open, groups, get refs() { return refs.slice(); } };
}
