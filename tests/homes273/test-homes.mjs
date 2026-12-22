// SPDX-License-Identifier: AGPL-3.0-only
// v2.73 Homes (homesmath.js) and every kind of ship (shipfleet.js): the reading of each source and the arithmetic.
import * as H from '../../site/app/js/homesmath.js';
import { FLEET, fleetKind, kindNote, fleetCounts, deadReckon, advance } from '../../site/app/js/shipfleet.js';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };

// ---- prices and addresses
check('price tags: $450K, $1.25M, $12.5M, £325K, €89K', H.priceTag(449900) === '$450K' && H.priceTag(1250000) === '$1.25M' && H.priceTag(12500000) === '$12.5M' && H.priceTag(325000, 'GBP') === '£325K' && H.priceTag(89000, 'EUR') === '€89K', [H.priceTag(449900), H.priceTag(1250000), H.priceTag(12500000)]);
check('no price, no tag', H.priceTag(0) === '' && H.priceTag(null) === '' && H.priceFull(null) === '—');
check('full price has the currency sign and no pence', H.priceFull(449900) === '$449,900' && H.priceFull(325000, 'GBP') === '£325,000', [H.priceFull(449900), H.priceFull(325000, 'GBP')]);
check('street only: the house number goes', H.streetOnly('1204 Oak St, Austin, TX 78701') === 'Oak St, Austin, TX 78701', H.streetOnly('1204 Oak St, Austin, TX 78701'));
check('street only: flat and unit go too', H.streetOnly('12B High Street, Flat 3, Leeds') === 'High Street, Leeds' && H.streetOnly('77 Elm Ave Apt 4, Reno, NV') === 'Elm Ave, Reno, NV', [H.streetOnly('12B High Street, Flat 3, Leeds'), H.streetOnly('77 Elm Ave Apt 4, Reno, NV')]);
check('street only: French "12 bis rue"', H.streetOnly('12 bis Rue de la Paix, Paris') === 'Rue de la Paix, Paris', H.streetOnly('12 bis Rue de la Paix, Paris'));
// ---- where each source is asked
check('coverage: Austin is US, Paris is France, Leeds is England and Wales', H.covers('US', 30.27, -97.74) && H.covers('FR', 48.86, 2.35) && H.covers('EW', 53.8, -1.55));
check('coverage: Tokyo is none of them; Honolulu and Anchorage are US', !H.covers('US', 35.7, 139.7) && !H.covers('FR', 35.7, 139.7) && !H.covers('EW', 35.7, 139.7) && H.covers('US', 21.3, -157.85) && H.covers('US', 61.2, -149.9));
// ---- RentCast
const u = H.rentcastUrl(30.2672, -97.7431, 3.2);
check('RentCast address: point, radius in miles, active only, capped', /latitude=30\.26720&longitude=-97\.74310&radius=3\.2&status=Active&limit=200$/.test(u) && u.startsWith('https://api.rentcast.io/v1/listings/sale?'), u);
check('RentCast radius is kept between 0.2 and 25 miles', /radius=25\.0/.test(H.rentcastUrl(0, 0, 400)) && /radius=0\.2/.test(H.rentcastUrl(0, 0, 0)));
const rc = H.fromRentCast([
  { id: 'a1', formattedAddress: '1204 Oak St, Austin, TX 78701', city: 'Austin', state: 'TX', zipCode: '78701', latitude: 30.27, longitude: -97.74, propertyType: 'Single Family', bedrooms: 3, bathrooms: 2, squareFootage: 1850, lotSize: 6000, yearBuilt: 1987, price: 449900, listingType: 'Standard', listedDate: '2026-11-02T00:00:00.000Z', lastSeenDate: '2026-12-18T10:00:00.000Z', daysOnMarket: 47, hoa: { fee: 120 }, mlsName: 'ACTRIS', mlsNumber: '123', listingOffice: { name: 'Oak Realty', website: 'javascript:alert(1)' }, listingAgent: { name: 'A. Agent' }, history: { '2026-11-02': { event: 'Sale Listing', price: 469900 }, '2026-12-01': { event: 'Price Change', price: 449900 } } },
  { id: 'a2', latitude: 30.28, longitude: -97.75, price: 0 }, { id: 'a3', price: 100 }, null,
  { id: 'a4', latitude: 30.29, longitude: -97.76, price: 310000, bedrooms: 0, listingOffice: { name: 'X', website: 'https://x.example/' } },
]);
check('RentCast: listings without a price or a place are dropped', rc.length === 2, rc.length);
check('RentCast: the figures come through', rc[0].beds === 3 && rc[0].baths === 2 && rc[0].sqft === 1850 && rc[0].dom === 47 && rc[0].hoa === 120 && rc[0].listed === '2026-11-02' && rc[0].mls === 'ACTRIS 123' && rc[0].status === 'sale' && rc[0].cur === 'USD', rc[0]);
check('RentCast: price history newest first', rc[0].hist.length === 2 && rc[0].hist[0].day === '2026-12-01' && rc[0].hist[0].price === 449900, rc[0].hist);
check('RentCast: only https links are kept', rc[0].officeUrl === '' && rc[1].officeUrl === 'https://x.example/', [rc[0].officeUrl, rc[1].officeUrl]);
check('RentCast: a studio is 0 bedrooms, not missing', rc[1].beds === 0);
check('not an array (an error body) gives no rows', H.fromRentCast({ error: 'x' }).length === 0);
// ---- DVF
const du = H.dvfUrl(48.8566, 2.3522, 1, 2023);
check('DVF address: a small box west,south,east,north and a first year', /in_bbox=2\.\d+,48\.\d+,2\.\d+,48\.\d+&anneemut_min=2023&page_size=500$/.test(du), du);
const box = du.match(/in_bbox=([^&]+)/)[1].split(',').map(Number);
check('DVF box is at most 0.04° tall however far out you are', Math.abs((H.dvfUrl(48.85, 2.35, 50, 2023).match(/in_bbox=([^&]+)/)[1].split(',').map(Number)[3] - H.dvfUrl(48.85, 2.35, 50, 2023).match(/in_bbox=([^&]+)/)[1].split(',').map(Number)[1]) - 0.04) < 1e-6 && box[0] < box[2] && box[1] < box[3], box);
const sq = (x, y) => ({ type: 'Polygon', coordinates: [[[x, y], [x + 0.001, y], [x + 0.001, y + 0.001], [x, y + 0.001]]] });
const dvf = H.fromDVF({ features: [
  { geometry: sq(2.35, 48.85), properties: { idmutation: 1, valeurfonc: '520000.00', datemut: '2025-03-03', libtypbien: 'UN APPARTEMENT', libnatmut: 'Vente', sbati: '52.00', l_codinsee: ['75104'], nblocmut: 1 } },
  { geometry: { type: 'MultiPolygon', coordinates: [sq(2.36, 48.86).coordinates] }, properties: { idmutation: 2, valeurfonc: 310000, datemut: '2024-07-01', libtypbien: 'UNE MAISON', libnatmut: 'Vente', sbati: 95 } },
  { geometry: sq(2.37, 48.87), properties: { idmutation: 3, valeurfonc: 90000, libtypbien: 'TERRAIN DE TYPE TAB', libnatmut: 'Vente' } },
  { geometry: sq(2.37, 48.87), properties: { idmutation: 4, valeurfonc: 90000, libtypbien: 'UNE MAISON', libnatmut: 'Echange' } },
  { geometry: null, properties: { idmutation: 5, valeurfonc: 1, libtypbien: 'UNE MAISON' } },
] });
check('DVF: houses and flats sold, not land, exchanges or sales with no place', dvf.length === 2 && dvf[0].type === 'Flat' && dvf[1].type === 'House', dvf.map((r) => r.type));
check('DVF: price, date, floor area, in euros, at the parcel’s centre', dvf[0].price === 520000 && dvf[0].date === '2025-03-03' && dvf[0].m2 === 52 && dvf[0].cur === 'EUR' && Math.abs(dvf[0].lat - 48.8505) < 1e-6 && Math.abs(dvf[0].lng - 2.3505) < 1e-6, dvf[0]);
// ---- Price Paid Data
const q = H.ppdQuery(['M1 1AE', 'm1 2ab', 'DROP TABLE', 'M1"} x', 'SW1A 2AA'], '2024-12-20');
check('Land Registry query: only real postcodes get in', q.includes('"M1 1AE"^^xsd:string "M1 2AB"^^xsd:string "SW1A 2AA"^^xsd:string') && !/DROP|"\}/.test(q), q.slice(300, 520));
check('Land Registry query: standard sales since the date, newest first', q.includes('?date >= "2024-12-20"^^xsd:date') && q.includes('"standard"') && /ORDER BY DESC\(\?date\) LIMIT 400/.test(q));
check('Land Registry address carries the query', H.ppdUrl('SELECT 1').startsWith('https://landregistry.data.gov.uk/landregistry/query?output=json&query=SELECT%201'));
const v = (x) => ({ value: x });
const ppd = H.fromPPD({ results: { bindings: [
  { postcode: v('M1 1AE'), street: v('PORTLAND STREET'), town: v('MANCHESTER'), amount: v('215000'), date: v('2025-06-12'), type: v('flat-maisonette'), estate: v('leasehold'), newBuild: v('false'), id: v('X1') },
  { postcode: v('ZZ9 9ZZ'), amount: v('1'), date: v('2025-01-01'), type: v('detached'), id: v('X2') },
] } }, new Map([['M1 1AE', [53.4781, -2.2377]]]));
check('Land Registry: one sale, at its postcode, street and town in ordinary capitals', ppd.length === 1 && ppd[0].price === 215000 && ppd[0].cur === 'GBP' && ppd[0].street === 'Portland Street, Manchester' && ppd[0].lat === 53.4781 && ppd[0].tenure === 'Leasehold' && ppd[0].newBuild === false, ppd);
check('Land Registry: no house number is asked for at all', !/paon|saon/i.test(q));
check('postcodes.io: radius is capped at 2 km', /radius=2000&limit=100$/.test(H.postcodesUrl(53.48, -2.24, 9000)), H.postcodesUrl(53.48, -2.24, 9000));
// ---- looking further, the area in numbers
const z = H.zillowArea(30.27, -97.74, 3); const st = JSON.parse(decodeURIComponent(z.split('searchQueryState=')[1]));
check('Zillow link carries the box round the view', z.startsWith('https://www.zillow.com/homes/for_sale/?searchQueryState=') && st.mapBounds.north > 30.27 && st.mapBounds.south < 30.27 && st.mapBounds.west < -97.74 && st.mapBounds.east > -97.74, st);
check('look further: US has Zillow first, Canada REALTOR.ca, anywhere else a web search', H.lookFurther('US', 30, -97, 'Austin')[0].label.startsWith('Zillow') && H.lookFurther('CA', 43.6, -79.4)[0].url.includes('realtor.ca/map#') && H.lookFurther('JP', 35.7, 139.7, 'Tokyo').length === 1 && H.lookFurther('JP', 35.7, 139.7, 'Tokyo')[0].url.includes('Tokyo'));
check('every look-further link is https', ['US', 'CA', 'GB', 'FR', 'AU', 'DE', 'ES', 'IT', 'PT', ''].every((c) => H.lookFurther(c, 10, 10, 'X').every((l) => l.url.startsWith('https://'))));
const s = H.areaStats([...rc, ...dvf, ...ppd]);
check('area: counts and middle prices', s.sale === 2 && s.sold === 3 && s.saleMedian === (449900 + 310000) / 2 && s.soldMedian === 310000, s);
check('area: price per square foot and per square metre', Math.round(s.perSqft) === 243 && Math.round(s.perM2) === Math.round((520000 / 52 + 310000 / 95) / 2), [s.perSqft, s.perM2]);
check('area: nothing loaded gives nulls, not NaN', H.areaStats([]).saleMedian === null && H.areaStats([]).sale === 0);
const t = H.tileOf(51.5074, -0.1278, 18);
check('aerial tile of central London at zoom 18', t.x === 130978 && t.y === 87169 && t.z === 18, t);

// ---- every kind of ship
const k = (t2, n = '', m = 211000000) => fleetKind(t2, n, m).kind;
check('AIS type codes: cargo, tanker, passenger, fishing, tug, leisure', k(70) === 'cargo' && k(79) === 'cargo' && k(84) === 'tanker' && k(60) === 'passenger' && k(30) === 'fishing' && k(52) === 'tug' && k(31) === 'tug' && k(37) === 'leisure');
check('AIS type codes: 35 navy; 51, 55, 58 government; 33, 50, 53 work boats; 40s high speed', k(35) === 'military' && k(51) === 'government' && k(55) === 'government' && k(58) === 'government' && k(33) === 'service' && k(50) === 'service' && k(53) === 'service' && k(45) === 'highspeed');
check('a blank type with a navy name is a navy ship, and the card can say why', k(0, 'USNS MERCY') === 'military' && k(null, 'HMS DEFENDER') === 'military' && k(90, 'FGS BAYERN') === 'military' && /name/.test(kindNote(fleetKind(0, 'USS NIMITZ'))));
check('coast guard, police and rescue by name', k(0, 'CCGS AMUNDSEN') === 'government' && k(0, 'US COAST GUARD 45601') === 'government' && k(99, 'POLIZEI 4') === 'government' && k(0, 'RNLI LIFEBOAT 17-21') === 'government');
check('a merchant type is trusted over its name', k(70, 'HMS TRADER') === 'cargo' && k(80, 'INS ENERGY') === 'tanker' && k(37, 'NAVY BLUE') === 'leisure');
check('ordinary names that only start alike stay ordinary', k(0, 'INSPIRE') === 'other' && k(0, 'ARABELLA') === 'other' && k(0, 'KDX STAR') === 'other' && k(0, 'SASKIA') === 'other' && k(0, 'NAVEGANTE') === 'other', [k(0, 'INSPIRE'), k(0, 'ARABELLA'), k(0, 'NAVEGANTE')]);
check('US federal radio numbers (3669…) with nothing else to go on', fleetKind(0, '', 366912345).kind === 'government' && fleetKind(0, '', 366912345).by === 'number' && /3669/.test(kindNote(fleetKind(0, '', 366912345))) && k(0, '', 367912345) === 'other');
check('a type that says it needs no note', kindNote(fleetKind(35)) === '' && fleetKind(0).by === null);
const cnt = fleetCounts([{ t: 70 }, { t: 70 }, { t: 35 }, { t: 0 }], (x) => fleetKind(x.t).kind);
check('counting: every kind has a number, and they add up', cnt.cargo === 2 && cnt.military === 1 && cnt.other === 1 && cnt.tanker === 0 && cnt.total === 4 && FLEET.every(([id]) => Number.isInteger(cnt[id])), cnt);
check('every kind has a label, a colour and a singular', FLEET.length === 11 && FLEET.every(([id, l, c, o]) => id && l && /^#[0-9a-f]{6}$/.test(c) && o) && new Set(FLEET.map((f) => f[2])).size === 11);
// ---- ships that keep moving
const T = 1_800_000_000_000; const ship = { lat: 0, lng: 0, sog: 12, cog: 90, t: T, nav: 0 };
let p = deadReckon(ship, T + 10 * 60_000);
check('12 knots east for 10 minutes is 2 nautical miles (3.704 km) along the equator', Math.abs(p.lng - 3.704 / 111.195) < 1e-4 && Math.abs(p.lat) < 1e-9 && p.min === 10, p);
p = deadReckon({ ...ship, cog: 0, lat: 50 }, T + 30 * 60_000);
check('never more than 20 minutes on: 4 nautical miles north', p.min === 20 && Math.abs((p.lat - 50) * 60 - 4) < 0.01, p);
check('moored, anchored, aground or slow ships stay put', [1, 5, 6].every((n) => deadReckon({ ...ship, nav: n }, T + 600_000).min === 0) && deadReckon({ ...ship, sog: 0.3 }, T + 600_000).lng === 0);
check('no course (360 = not available), a silly speed or no time: stays put', deadReckon({ ...ship, cog: 360 }, T + 600_000).min === 0 && deadReckon({ ...ship, sog: 102.3 }, T + 600_000).min === 0 && deadReckon({ ...ship, t: 0 }, T).min === 0 && deadReckon({ ...ship, cog: null }, T + 600_000).min === 0);
check('a report from the future does not move it backwards', deadReckon(ship, T - 60_000).min === 0 && deadReckon(ship, T - 60_000).lng === 0);
{ const fleet = [{ ...ship }, { ...ship, sog: 0 }]; const n1 = advance(fleet, T + 10 * 60_000); const a1 = fleet[0].lng; advance(fleet, T + 10 * 60_000);
  check('advance() moves ships in place once per moment, keeps the reported spot, and leaves still ships alone', n1 === 1 && fleet[0].lng0 === ship.lng && fleet[0].lng === a1 && a1 !== ship.lng && fleet[1].lng === ship.lng && Math.abs(deadReckon(fleet[0], T + 10 * 60_000).lng - a1) < 1e-12); }
p = deadReckon({ ...ship, lng: 179.99 }, T + 20 * 60_000);
check('crossing the 180° meridian wraps round', p.lng < -179.9 && p.lng > -180, p);

console.log(`\nSUMMARY ${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
