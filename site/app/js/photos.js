// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.41 (v2.42: by name, and same type said so): real photographs first. Every card the atlas opens tries, in order:
//   • an aircraft: a photo of that exact aircraft by its transponder address (Planespotters.net public photo API);
//   • a ship: a photo of that exact ship by its IMO number, then by its name (Wikimedia Commons);
//   • v2.42: a named thing (landmark, port, plant, satellite, rocket…) by its name; failing the exact plane or ship,
//     a photo of the same type or kind, captioned so ("Same type, not this aircraft");
//   • anything else with a place: real photographs taken within 3 km of it (Wikimedia Commons, by location).
// Each photo carries its photographer and licence and links to its page, as both services ask. When there is no photo
// the card says so rather than showing a drawing. Pure helpers are exported for tests.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** v2.45 only https addresses from a feed become a picture or a link (no javascript:, data: or plain http). */
export const httpsOnly = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : '');
const strip = (h) => String(h ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

export const planespottersUrl = (hex) => `https://api.planespotters.net/pub/photos/hex/${encodeURIComponent(String(hex).toLowerCase())}`;
const COMMONS = 'https://commons.wikimedia.org/w/api.php?format=json&origin=*&action=query&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=640';
export const commonsNearUrl = (lat, lng, m = 3000) => `${COMMONS}&generator=geosearch&ggscoord=${lat.toFixed(5)}%7C${lng.toFixed(5)}&ggsradius=${m}&ggsnamespace=6&ggslimit=12`;
export const commonsFileUrl = (file) => `${COMMONS}&titles=${encodeURIComponent(`File:${String(file).replace(/^File:/, '')}`)}`;
export const commonsSearchUrl = (q) => `${COMMONS}&generator=search&gsrnamespace=6&gsrlimit=6&gsrsearch=${encodeURIComponent(q)}`;

/** Planespotters answer → photos [{src, page, by, licence}]. */
export function parsePlanespotters(j) {
  return (j?.photos ?? []).filter((p) => httpsOnly(p?.thumbnail_large?.src || p?.thumbnail?.src)).slice(0, 3)
    .map((p) => ({ src: httpsOnly(p.thumbnail_large?.src || p.thumbnail.src), page: httpsOnly(p.link) || 'https://www.planespotters.net/', by: p.photographer || 'Planespotters.net', licence: '© the photographer, via Planespotters.net' }));
}
/** Commons query answer → photos (raster photographs only, nearest / best first). */
export function parseCommons(j, max = 6) {
  const pages = Object.values(j?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0]; if (!ii) continue;
    const src = httpsOnly(ii.thumburl || ii.url); if (!src || !/\.(jpe?g|png|webp)(\?|$)/i.test(ii.url ?? src)) continue;
    const m = ii.extmetadata ?? {};
    if (/map|diagram|logo|flag|coat of arms|locator/i.test(p.title ?? '')) continue;
    out.push({ src, page: httpsOnly(ii.descriptionurl) || 'https://commons.wikimedia.org/', by: strip(m.Artist?.value) || 'Wikimedia Commons contributor', licence: strip(m.LicenseShortName?.value) || 'see the file page', title: String(p.title ?? '').replace(/^File:/, '').replace(/\.[a-z]+$/i, '') });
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

/** Layers whose cards name one real thing (a landmark, a port, a satellite…), so a photo can be searched by its name. */
export const NAMED = ['landmarks', 'ports', 'power', 'nuclear', 'airports', 'satellites', 'stations', 'spaceports', 'mining', 'internet', 'datacenters', 'ailabs', 'techhqs', 'bases', 'chokepoints', 'cities', 'launches', 'dams', 'shipwrecks'];
const NO_NEARBY = ['aircraft', 'satellites', 'stations', 'sun', 'moon', 'planets', 'launches'];
/** A card's position, from its probe ([lat, lng] or {lat, lng}) or the thing itself; null without a real one. */
export function placeOf(card, d = {}) {
  const pr = card?.probe;
  const c = Array.isArray(pr) ? pr : pr && typeof pr === 'object' ? [pr.lat, pr.lng ?? pr.lon] : [d.lat, d.lng ?? d.lon];
  return c.length === 2 && c.every((v) => v != null && v !== '' && Number.isFinite(Number(v))) ? c.map(Number) : null;
}
/** v2.42: the searches to try, in order, as [source, url, parser, caption]. The exact thing first, then a thing of
 * the same name, then (said so in the caption) the same type or kind, then photos taken nearby. */
export function photoPlan(ref, card) {
  const d = ref?.d ?? {}; const layer = ref?.layer; const tries = [];
  const hex = d.id ?? d.hex ?? '';
  if (layer === 'aircraft') {
    if (/^[0-9a-f]{6}$/i.test(hex)) tries.push(['planespotters', planespottersUrl(hex), parsePlanespotters, 'This aircraft']);
    const type = card?.photo?.type; if (type && String(type).length > 2) tries.push(['commons', commonsSearchUrl(`"${type}" aircraft`), parseCommons, `Same type (${type}), not this aircraft`]);
  }
  if (layer === 'ships') {
    const imo = card?.photo?.imo ?? d.imo; const name = card?.photo?.name ?? d.name; const kind = card?.photo?.kind;
    if (imo && /^\d{7}$/.test(String(imo))) tries.push(['commons', commonsSearchUrl(`"IMO ${imo}"`), parseCommons, 'This ship']);
    if (name && String(name).length > 3) tries.push(['commons', commonsSearchUrl(`"${name}" ship`), parseCommons, 'A ship of this name']);
    if (kind && String(kind).length > 2) tries.push(['commons', commonsSearchUrl(`${kind} at sea`), parseCommons, `A ${String(kind).toLowerCase()} like it, not this ship`]);
  }
  if (card?.photo?.file) tries.push(['commons', commonsFileUrl(card.photo.file), parseCommons, card.photo.what ?? 'This place']); // v2.43: the item's own photo
  if (NAMED.includes(layer)) {
    const name = String(card?.photo?.q ?? card?.title ?? '').split('|')[0].trim();
    if (name.length > 3) tries.push(['commons', commonsSearchUrl(`"${name}"`), parseCommons, layer === 'satellites' || layer === 'stations' ? 'This spacecraft' : layer === 'launches' ? 'This rocket' : card?.photo?.what ?? 'This place']);
  }
  const at = placeOf(card, d);
  if (at && !NO_NEARBY.includes(layer)) tries.push(['commons', commonsNearUrl(at[0], at[1]), parseCommons, 'Photos taken nearby']);
  return tries;
}

/** Fill `el` with real photos for a selected thing. `getFeed` is feeds.js's; `alive()` says the card is still open. */
export async function fillPhotos(el, ref, card, { getFeed, alive = () => true }) {
  if (!el) return;
  const tries = photoPlan(ref, card);
  for (const [id, url, parse, what] of tries) {
    try {
      const ps = parse(await getFeed(id, url, { ttl: 86_400_000, timeout: 12_000 }));
      if (!alive()) return;
      if (ps.length) { el.innerHTML = photosHtml(ps, what); return; }
    } catch { /* next source */ }
  }
  if (alive() && tries.length) el.innerHTML = '<p class="muted nophoto">No photograph of this is published on Planespotters.net or Wikimedia Commons yet.</p>';
}
