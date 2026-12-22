// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.73: homes for sale and homes sold, the arithmetic and the reading of each source.
// Pure functions (no DOM, no network) for homes.js and its tests.
//  • For sale, United States: RentCast's sale-listings API (public listings gathered from listing services), with the
//    viewer's own free key, kept in their browser only.
//  • Sold, France: Demandes de valeurs foncières (DVF), every property sale registered by the tax authority, open data
//    (Licence Ouverte 2.0), served by Cerema's "API données foncières" (DVF+ open data, geomutations by box).
//  • Sold, England and Wales: HM Land Registry Price Paid Data (Open Government Licence) through its SPARQL endpoint,
//    for the postcodes around the view (postcodes.io).
// A sale is shown at street level: the house number is left out on purpose (docs/ASSUMPTIONS.md v2.73).

/** "$450K", "$1.25M", "£325K", "€89K": the short price on a map tag. */
export function priceTag(x, cur = 'USD') {
  const n = Number(x); if (!Number.isFinite(n) || n <= 0) return '';
  const sym = { USD: '$', GBP: '£', EUR: '€', CAD: 'C$', AUD: 'A$' }[cur] ?? '';
  if (n >= 1e6) return `${sym}${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M`;
  if (n >= 1e3) return `${sym}${Math.round(n / 1e3)}K`;
  return `${sym}${Math.round(n)}`;
}
/** "$449,900": the full price on a card. */
export function priceFull(x, cur = 'USD') {
  const n = Number(x); if (!Number.isFinite(n) || n <= 0) return '—';
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n).replace('US$', '$'); } catch { return `${Math.round(n)} ${cur}`; }
}

/** A street address without its house or flat number: "1204 Oak St, Apt 3, Austin, TX" → "Oak St, Austin, TX". */
export function streetOnly(addr) {
  const parts = String(addr ?? '').split(',').map((p) => p.trim()).filter(Boolean)
    .filter((p) => !/^(?:apt|apartment|unit|suite|ste|flat|#)\b/i.test(p) && !/^#?\d+[a-z]?$/i.test(p));
  if (!parts.length) return '';
  parts[0] = parts[0].replace(/^(?:\d+[a-z]?(?:[-–/]\d+[a-z]?)?|[a-z]?\d+)\s+(?:bis\s+|ter\s+)?/i, '').replace(/\s+(?:apt|unit|#)\s*\S+$/i, '');
  return parts.filter(Boolean).join(', ');
}

// ----------------------------------------------------------------------------- where each source covers
/** Rough boxes (south, west, north, east) for "is this view where the source has data". A box only decides whether
 *  to ask; the source itself returns nothing outside its country. */
const BOXES = {
  US: [[24.4, -125.0, 49.4, -66.9], [51.2, -179.2, 71.5, -129.9], [18.9, -160.3, 22.3, -154.8]], // lower 48, Alaska, Hawaii
  FR: [[42.3, -4.9, 51.1, 8.3], [41.3, 8.5, 43.1, 9.6]], // mainland France and Corsica
  EW: [[49.85, -6.45, 55.82, 1.8]], // England and Wales (Scotland's sales are not in Price Paid Data)
};
export const covers = (region, lat, lng) => (BOXES[region] ?? []).some(([s, w, n, e]) => lat >= s && lat <= n && lng >= w && lng <= e);

// ----------------------------------------------------------------------------- RentCast (for sale, US)
export const RENTCAST = 'https://api.rentcast.io/v1/listings/sale';
/** Sale listings within a radius (miles, RentCast's unit: at most 100) of a point, newest first. */
export const rentcastUrl = (lat, lng, miles, limit = 200) => `${RENTCAST}?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}&radius=${Math.max(0.2, Math.min(25, miles)).toFixed(1)}&status=Active&limit=${Math.max(1, Math.min(500, limit))}`;
const num = (x) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const isoDay = (t) => (t ? String(t).slice(0, 10) : null);
const httpsOnly = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : '');

/** RentCast answer (an array of listings) → rows for the map. */
export function fromRentCast(list) {
  return (Array.isArray(list) ? list : []).map((l) => {
    const lat = num(l?.latitude); const lng = num(l?.longitude); const price = num(l?.price);
    if (lat == null || lng == null || !price) return null;
    const hist = Object.entries(l.history ?? {}).map(([day, h]) => ({ day, event: h?.event ?? '', price: num(h?.price), type: h?.listingType ?? '' })).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 8);
    return {
      id: `rc:${l.id ?? `${lat},${lng}`}`, src: 'rentcast', status: 'sale', lat, lng, price, cur: 'USD',
      beds: num(l.bedrooms), baths: num(l.bathrooms), sqft: num(l.squareFootage), lot: num(l.lotSize), year: num(l.yearBuilt),
      type: l.propertyType ?? '', listingType: l.listingType ?? '', address: l.formattedAddress ?? '', street: streetOnly(l.formattedAddress),
      city: l.city ?? '', state: l.state ?? '', zip: l.zipCode ?? '', listed: isoDay(l.listedDate), seen: isoDay(l.lastSeenDate), dom: num(l.daysOnMarket),
      hoa: num(l.hoa?.fee), mls: l.mlsNumber ? `${l.mlsName ? `${l.mlsName} ` : ''}${l.mlsNumber}` : '',
      office: l.listingOffice?.name ?? '', officeUrl: httpsOnly(l.listingOffice?.website), agent: l.listingAgent?.name ?? '', builder: l.builder?.name ?? '', hist,
    };
  }).filter(Boolean);
}

// ----------------------------------------------------------------------------- DVF (sold, France)
export const DVF = 'https://apidf-preprod.cerema.fr/dvf_opendata/geomutations/';
/** Sales inside a box round a point (half-width km), the last few years. The API refuses big boxes, so it stays small. */
export function dvfUrl(lat, lng, km, fromYear) {
  const dLat = Math.min(0.02, km / 111); const dLng = dLat / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const r = (x) => x.toFixed(5);
  return `${DVF}?in_bbox=${r(lng - dLng)},${r(lat - dLat)},${r(lng + dLng)},${r(lat + dLat)}&anneemut_min=${fromYear}&page_size=500`;
}
const ringCentre = (geom) => {
  const rings = geom?.type === 'Polygon' ? [geom.coordinates[0]] : geom?.type === 'MultiPolygon' ? geom.coordinates.map((p) => p[0]) : geom?.type === 'Point' ? [[geom.coordinates]] : [];
  let x = 0; let y = 0; let n = 0; for (const ring of rings) for (const [a, b] of ring ?? []) { x += a; y += b; n++; }
  return n ? [y / n, x / n] : null;
};
const DVF_KIND = (lib) => { const s = String(lib ?? '').toUpperCase(); return /MAISON/.test(s) ? 'House' : /APPARTEMENT/.test(s) ? 'Flat' : /TERRAIN/.test(s) ? 'Land' : /DEPENDANCE|DÉPENDANCE/.test(s) ? 'Outbuilding' : /ACTIVIT/.test(s) ? 'Business premises' : s ? 'Mixed' : ''; };
/** DVF+ geomutations (GeoJSON features) → sold rows: homes only (houses and flats), at the parcel's centre. */
export function fromDVF(fc) {
  return (fc?.features ?? []).map((f) => {
    const p = f?.properties ?? {}; const at = ringCentre(f?.geometry); const price = num(p.valeurfonc);
    const kind = DVF_KIND(p.libtypbien);
    if (!at || !price || !(kind === 'House' || kind === 'Flat')) return null;
    if (p.libnatmut && !/^vente/i.test(String(p.libnatmut))) return null; // sales only, not exchanges or expropriations
    return { id: `dvf:${p.idmutation ?? `${at}`}`, src: 'dvf', status: 'sold', lat: at[0], lng: at[1], price, cur: 'EUR', type: kind, sqft: null,
      m2: num(p.sbati) || null, date: isoDay(p.datemut), year: null, rooms: null, commune: (p.l_codinsee ?? [])[0] ?? '', units: num(p.nblocmut), street: '' };
  }).filter(Boolean);
}

// ----------------------------------------------------------------------------- Price Paid Data (sold, England and Wales)
/** postcodes.io: up to 100 postcodes within 2 km of a point, nearest first. */
export const postcodesUrl = (lat, lng, m = 1500) => `https://api.postcodes.io/postcodes?lon=${lng.toFixed(5)}&lat=${lat.toFixed(5)}&radius=${Math.min(2000, Math.round(m))}&limit=100`;
export const PPD = 'https://landregistry.data.gov.uk/landregistry/query';
/** One SPARQL query for every standard sale in these postcodes since a date (ISO day). */
export function ppdQuery(postcodes, since) {
  const safe = postcodes.map((p) => String(p).toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim()).filter((p) => /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(p));
  return `PREFIX lrppi: <http://landregistry.data.gov.uk/def/ppi/>
PREFIX lrcommon: <http://landregistry.data.gov.uk/def/common/>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT ?postcode ?street ?town ?amount ?date ?type ?estate ?newBuild ?id WHERE {
  VALUES ?postcode { ${safe.map((p) => `"${p}"^^xsd:string`).join(' ')} }
  ?addr lrcommon:postcode ?postcode .
  ?tx lrppi:propertyAddress ?addr ; lrppi:pricePaid ?amount ; lrppi:transactionDate ?date ; lrppi:transactionId ?id ;
      lrppi:propertyType/skos:prefLabel ?type ; lrppi:transactionCategory/skos:prefLabel ?cat .
  OPTIONAL { ?addr lrcommon:street ?street } OPTIONAL { ?addr lrcommon:town ?town }
  OPTIONAL { ?tx lrppi:estateType/skos:prefLabel ?estate } OPTIONAL { ?tx lrppi:newBuild ?newBuild }
  FILTER (?date >= "${since}"^^xsd:date && CONTAINS(LCASE(STR(?cat)), "standard"))
} ORDER BY DESC(?date) LIMIT 400`;
}
export const ppdUrl = (q) => `${PPD}?output=json&query=${encodeURIComponent(q)}`;
const titleCase = (s) => String(s ?? '').toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
/** SPARQL JSON results → sold rows, each at its postcode's centre (at: postcode → [lat, lng]). */
export function fromPPD(j, at) {
  return (j?.results?.bindings ?? []).map((b) => {
    const pc = b.postcode?.value; const ll = at.get?.(pc) ?? at[pc]; const price = num(b.amount?.value);
    if (!ll || !price) return null;
    const type = String(b.type?.value ?? '').replace(/^./, (c) => c.toUpperCase());
    return { id: `ppd:${b.id?.value ?? `${pc}${b.date?.value}${price}`}`, src: 'ppd', status: 'sold', lat: ll[0], lng: ll[1], price, cur: 'GBP',
      type: type === 'Other' ? 'Other' : type, date: isoDay(b.date?.value), street: [titleCase(b.street?.value), titleCase(b.town?.value)].filter(Boolean).join(', '),
      postcode: pc, tenure: b.estate?.value ? titleCase(b.estate.value) : '', newBuild: String(b.newBuild?.value) === 'true' };
  }).filter(Boolean);
}

// ----------------------------------------------------------------------------- looking further: the listing sites
/** Zillow's map for a box (its own address format: a search state with the map's bounds). */
export function zillowArea(lat, lng, km) {
  const dLat = km / 111; const dLng = dLat / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const st = { mapBounds: { north: +(lat + dLat).toFixed(4), south: +(lat - dLat).toFixed(4), east: +(lng + dLng).toFixed(4), west: +(lng - dLng).toFixed(4) }, isMapVisible: true };
  return `https://www.zillow.com/homes/for_sale/?searchQueryState=${encodeURIComponent(JSON.stringify(st))}`;
}
/** Realtor.ca's map at a point. */
export const realtorCa = (lat, lng) => `https://www.realtor.ca/map#ZoomLevel=14&Center=${lat.toFixed(5)}%2C${lng.toFixed(5)}&Sort=6-D&PropertySearchTypeId=1&TransactionTypeId=2&Currency=CAD`;
/** Where to look at homes for sale here, by country code (ISO 3166). place is a town name for the search boxes. */
export function lookFurther(cc, lat, lng, place = '', km = 3) {
  const q = encodeURIComponent(place || `${lat.toFixed(4)},${lng.toFixed(4)}`);
  const out = [];
  if (cc === 'US') out.push({ label: 'Zillow: this area', url: zillowArea(lat, lng, km) }, { label: 'Redfin', url: 'https://www.redfin.com/' }, { label: 'Realtor.com', url: 'https://www.realtor.com/' });
  else if (cc === 'CA') out.push({ label: 'REALTOR.ca: this area', url: realtorCa(lat, lng) });
  else if (cc === 'GB') out.push({ label: 'Zoopla', url: `https://www.zoopla.co.uk/for-sale/property/?q=${q}` }, { label: 'Rightmove', url: 'https://www.rightmove.co.uk/' }, { label: 'Land Registry: sold prices', url: 'https://landregistry.data.gov.uk/app/ppd' });
  else if (cc === 'FR') out.push({ label: 'DVF: every sale on the official map', url: 'https://explore.data.gouv.fr/fr/immobilier' }, { label: 'SeLoger', url: 'https://www.seloger.com/' });
  else if (cc === 'AU') out.push({ label: 'Domain', url: 'https://www.domain.com.au/' }, { label: 'realestate.com.au', url: 'https://www.realestate.com.au/' });
  else if (cc === 'DE') out.push({ label: 'ImmoScout24', url: 'https://www.immobilienscout24.de/' });
  else if (cc === 'ES' || cc === 'IT' || cc === 'PT') out.push({ label: 'idealista', url: `https://www.idealista.com/${cc === 'ES' ? '' : cc === 'IT' ? 'it/' : 'pt/'}` });
  out.push({ label: 'Search the web', url: `https://www.google.com/search?q=${encodeURIComponent(`homes for sale near ${place || `${lat.toFixed(3)}, ${lng.toFixed(3)}`}`)}` });
  return out;
}

// ----------------------------------------------------------------------------- the area in numbers
const median = (a) => { const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/** For sale and sold in a set of rows: counts, median prices (per currency), median price per square foot / metre. */
export function areaStats(rows) {
  const sale = rows.filter((r) => r.status === 'sale'); const sold = rows.filter((r) => r.status === 'sold');
  return {
    sale: sale.length, sold: sold.length,
    saleMedian: median(sale.map((r) => r.price)), saleCur: sale[0]?.cur ?? 'USD',
    perSqft: median(sale.filter((r) => r.sqft > 100).map((r) => r.price / r.sqft)),
    soldMedian: median(sold.map((r) => r.price)), soldCur: sold[0]?.cur ?? null,
    perM2: median(sold.filter((r) => r.m2 > 9).map((r) => r.price / r.m2)),
    dom: median(sale.map((r) => r.dom)),
  };
}

/** The Web Mercator tile (x, y) holding a point at a zoom: for the aerial picture on a card. */
export function tileOf(lat, lng, z) {
  const n = 2 ** z; const x = Math.floor(((lng + 180) / 360) * n);
  const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return { x, y, z };
}
