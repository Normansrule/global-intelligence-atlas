// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.70: Live from the ISS. Video from cameras outside the International Space Station,
// beside the globe that shows where the station is right now. The three streams are the ones Osiris (simplifaisoul,
// 2026) found to be live, playable and allowed in other sites when it checked eleven well-known "24/7 ISS" streams;
// NASA's own stream ids no longer play in other sites. They are YouTube streams through youtube-nocookie.com and load
// only when you press play, so nothing is fetched from YouTube before that. A stream can go dark (the station on the
// night side shows black, and a channel can end a stream), so each one has a link to watch it on YouTube itself.
export const FEEDS = [
  { id: 'sen', label: '4K Earth', detail: 'Sen’s own 4K cameras mounted on the ISS', video: 'fO9e9jnhYK8' },
  { id: 'earth', label: 'Earth view', detail: 'ISS external camera looking down', video: 'tj4knR4r1UU' },
  { id: 'overview', label: 'Overview', detail: 'ISS overview camera, wide', video: 'OKQEMp2555A' },
];
export const embedUrl = (f) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(f.video)}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1`;
export const watchUrl = (f) => `https://www.youtube.com/watch?v=${encodeURIComponent(f.video)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The panel: a stream picker, the player (only after Play), and where the station is. */
export function issLiveHtml(i = 0, playing = false, where = '') {
  const f = FEEDS[i] ?? FEEDS[0];
  return `<p class="il-lede">Live video from cameras outside the International Space Station, 400 km up, going round the Earth every 92 minutes.${where ? ` Right now it is ${/^near /.test(where) ? `<b>${esc(where)}</b>` : `over <b>${esc(where)}</b>`}.` : ''}</p>
    <div class="il-pick" role="group" aria-label="Choose a camera">${FEEDS.map((x, k) => `<button class="btn${k === i ? '' : ' ghost'}" data-isslive="${k}" aria-pressed="${k === i}">${esc(x.label)}</button>`).join('')}</div>
    <div class="il-frame">${playing ? `<iframe src="${embedUrl(f)}" title="${esc(f.label)}: ${esc(f.detail)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe>` : `<button class="il-play" data-isslive-play="${i}"><span aria-hidden="true">▶</span> Play ${esc(f.label)}<small>Loads the video from YouTube (no cookies)</small></button>`}</div>
    <p class="il-note">${esc(f.detail)}. Black means the station is over the night side; a frozen or grey picture usually means the stream is between passes or has ended: try another camera. <a href="${watchUrl(f)}" target="_blank" rel="noopener">Watch on YouTube</a></p>
    <p class="row"><button class="btn ghost" data-ride="on">Ride along with the ISS on the globe</button></p>`;
}
