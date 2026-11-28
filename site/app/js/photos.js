// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.41: real photographs first. Every card the atlas opens tries, in order:
//   • an aircraft: a photo of that exact aircraft by its transponder address (Planespotters.net public photo API);
//   • a ship: a photo of that exact ship by its IMO number, then by its name (Wikimedia Commons);
//   • anything else with a place: real photographs taken within 3 km of it (Wikimedia Commons, by location).
// Each photo carries its photographer and licence and links to its page, as both services ask. When there is no photo
// the card says so rather than showing a drawing. Pure helpers are exported for tests.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const strip = (h) => String(h ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

export const planespottersUrl = (hex) => `https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(String(hex).toLowerCase())}`;
const COMMONS = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=640';
export const commonsNearUrl = (lat, lng, m = 3000) => `${COMMONS}&generator=geosearch&ggscoord=${lat.toFixed(5)}%7C${lng.toFixed(5)}&ggsradius=${m}&ggsnamespace=6&ggslimit=12`;
export const commonsSearchUrl = (q) => `${COMMONS}&generator=search&gsrnamespace=6&gsrlimit=6&gsrsearch=${encodeURIComponent(q)}`;

/** Planespotters answer → photos [{src, page, by, licence}]. */
export function parsePlanespotters(j) {
  return (j?.photos ?? []).filter((p) => p?.thumbnail_large?.src || p?.thumbnail?.src).slice(0, 3)
    .map((p) => ({ src: p.thumbnail_large?.src ?? p.thumbnail.src, page: p.link, by: p.photographer || 'Planespotters.net', licence: '© the photographer, via Planespotters.net' }));
}
/** Commons query answer → photos (raster photographs only, nearest / best first). */
export function parseCommons(j, max = 6) {
  const pages = Object.values(j?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0]; if (!ii) continue;
    const src = ii.thumburl || ii.url; if (!src || !/\.(jpe?g|png|webp)(\?|$)/i.test(ii.url ?? src)) continue;
    const m = ii.extmetadata ?? {};
    if (/map|diagram|logo|flag|coat of arms|locator/i.test(p.title ?? '')) continue;
    out.push({ src, page: ii.descriptionurl, by: strip(m.Artist?.value) || 'Wikimedia Commons contributor', licence: strip(m.LicenseShortName?.value) || 'see the file page', title: String(p.title ?? '').replace(/^File:/, '').replace(/\.[a-z]+$/i, '') });
    if (out.length >= max) break;
  }
  return out;
}
/** The photo strip's HTML: a hero photo and up to three more, each credited. */
export function photosHtml(ps, what = 'Photos nearby') {
  if (!ps.length) return '';
  const [h, ...rest] = ps;
  const cap = (p) => `${esc(p.by)} · ${esc(p.licence)}`;
  return `<figure class="realphoto"><a href="${esc(h.page)}" target="_blank" rel="noopener"><img src="${esc(h.src)}" alt="${esc(h.title ?? what)}" loading="lazy" data-fallback="figure"/></a><figcaption>${esc(what)} · ${cap(h)}</figcaption></figure>${rest.length ? `<div class="realphoto-more">${rest.slice(0, 3).map((p) => `<a href="${esc(p.page)}" target="_blank" rel="noopener" title="${cap(p)}"><img src="${esc(p.src)}" alt="${esc(p.title ?? '')}" loading="lazy" data-fallback="remove"/></a>`).join('')}</div>` : ''}`;
}

/** Fill `el` with real photos for a selected thing. `getFeed` is feeds.js's; `alive()` says the card is still open. */
export async function fillPhotos(el, ref, card, { getFeed, alive = () => true }) {
  if (!el) return;
  const d = ref?.d ?? {}; const layer = ref?.layer;
  const pr = card?.probe; const cand = Array.isArray(pr) ? pr : pr && typeof pr === 'object' ? [pr.lat, pr.lng ?? pr.lon] : [d.lat, d.lng ?? d.lon];
  const at = cand.map(Number).every(Number.isFinite) && cand.length === 2 && cand[0] != null && cand[1] != null ? cand.map(Number) : null;
  const tries = [];
  if (layer === 'aircraft' && /^[0-9a-f]{6}$/i.test(d.id ?? d.hex ?? '')) tries.push(['planespotters', planespottersUrl(d.id ?? d.hex), parsePlanespotters, 'This aircraft']);
  if (layer === 'ships') {
    const imo = card?.photo?.imo ?? d.imo; const name = card?.photo?.name ?? d.name;
    if (imo && /^\d{7}$/.test(String(imo))) tries.push(['commons', commonsSearchUrl(`"IMO ${imo}"`), parseCommons, 'This ship']);
    if (name && String(name).length > 3) tries.push(['commons', commonsSearchUrl(`"${name}" ship`), parseCommons, 'A ship of this name']);
  }
  if (at && !['aircraft', 'satellites', 'stations', 'sun', 'moon', 'planets'].includes(layer)) tries.push(['commons', commonsNearUrl(at[0], at[1]), parseCommons, 'Photos taken nearby']);
  for (const [id, url, parse, what] of tries) {
    try {
      const ps = parse(await getFeed(id, url, { ttl: 86_400_000, timeout: 12_000 }));
      if (!alive()) return;
      if (ps.length) { el.innerHTML = photosHtml(ps, what); return; }
    } catch { /* next source */ }
  }
  if (alive() && tries.length) el.innerHTML = '<p class="muted nophoto">No photograph of this is published on Planespotters.net or Wikimedia Commons yet.</p>';
}
