// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.73: every kind of ship, navies and coast guards included, and ships that keep moving
// between reports. Pure helpers (no DOM, no imports) for the Live ships layer in networks.js and its tests.
//
// What a ship is: its AIS (Automatic Identification System) type code (ITU-R M.1371 table 53) says most of it.
// Navies and coast guards often leave the type blank or send 35 ("military operations") or 55 ("law enforcement"),
// so when the type does not settle it the ship's name is read too ("USNS", "HMS", "COAST GUARD"…), and the card
// says when a kind came from the name. US federal ships are given radio numbers that start 3669.
// Where it is now: a ship's last report can be a few minutes old. Between reports a ship under way keeps its
// course and speed, so the map moves it on along its course (dead reckoning) for at most 20 minutes.

/** Broad kinds, in the order the filter shows them: [id, plural label, colour, one of them]. */
export const FLEET = [
  ['cargo', 'Cargo ships', '#3ecf8e', 'Cargo ship'],
  ['tanker', 'Tankers', '#ff6b6b', 'Tanker'],
  ['passenger', 'Passenger ships and ferries', '#4aa3ff', 'Passenger ship or ferry'],
  ['fishing', 'Fishing vessels', '#ffa24c', 'Fishing vessel'],
  ['military', 'Navy ships', '#c8b6ff', 'Navy ship'],
  ['government', 'Coast guard, police and rescue', '#ffe066', 'Coast guard, police or rescue boat'],
  ['tug', 'Tugs and towing', '#4fd6d6', 'Tug'],
  ['service', 'Work boats: dredgers, divers, pilots, tenders', '#b0c4d4', 'Work boat'],
  ['highspeed', 'High-speed craft', '#7ee0ff', 'High-speed craft'],
  ['leisure', 'Sailing and pleasure boats', '#e78af2', 'Sailing or pleasure boat'],
  ['other', 'Other or not stated', '#8a96a3', 'Other or not stated'],
];
export const FLEET_LABEL = Object.fromEntries(FLEET.map(([k, l]) => [k, l]));
export const FLEET_ONE = Object.fromEntries(FLEET.map(([k, , , o]) => [k, o]));
export const FLEET_COLOUR = Object.fromEntries(FLEET.map(([k, , c]) => [k, c]));

// Name prefixes navies use for their own ships (UK HMS, US USS/USNS, Canada HMCS, Australia HMAS, New Zealand HMNZS,
// Netherlands HNLMS/Zr.Ms., Norway HNoMS/KNM, Denmark HDMS, Sweden HSwMS, Germany FGS, Italy ITS/Nave, Spain ESPS,
// Portugal NRP, Poland ORP, Turkey TCG, South Korea ROKS, India INS, Pakistan PNS, Bangladesh BNS, Indonesia KRI,
// Malaysia KD, Singapore RSS, Argentina ARA, Peru BAP, Mexico ARM, Taiwan ROCS, Philippines BRP, Thailand HTMS,
// South Africa SAS, Ireland LÉ). Ambiguous short ones (FS, HS, JS, SPS) are left out:
// merchant ships carry them too.
const NAVY_PREFIX = /^(?:NATO\s+)?(?:WARSHIP|USS|USNS|HMS|HMCS|HMAS|HMNZS|HNLMS|ZR\.?\s?MS\.?|HNOMS|KNM|HDMS|HSWMS|FGS|ITS|NAVE|ESPS|NRP|ORP|TCG|ROKS|INS|PNS|BNS|KRI|KD|RSS|ARA|BAP|ARM|ROCS|BRP|HTMS|SAS|LÉ)\.?\s/i;
const NAVY_WORD = /\b(?:WARSHIP|NAVY|NAVAL|MARINE NATIONALE|MARINA MILITARE|BUNDESMARINE)\b/i;
const GOV_WORD = /\b(?:COAST\s?GUARD|COASTGUARD|USCGC|CCGS|KUSTBEVAKNING|GUARDIA\s+COSTIERA|GUARDIA\s+CIVIL|GUARDA\s+COSTEIRA|GARDE[- ]C[ÔO]TES|POLICE|POLIZIA|POLIZEI|POLITIE|POLITI|POLICIA|SALVAMENTO|RESCUE|LIFEBOAT|RNLI|BORDER\s?FORCE|CUSTOMS|DOUANE|ZOLL|FISHERIES\s+PROTECTION|SEA\s?SHEPHERD)\b/i;

/** The ship's broad kind and how it was known: { kind, by: 'type' | 'name' | 'number' | null }. */
export function fleetKind(type, name = '', mmsi = null) {
  const t = Number(type) || 0; const n = String(name ?? '').trim();
  const byType = (() => {
    if (t >= 70 && t <= 79) return 'cargo';
    if (t >= 80 && t <= 89) return 'tanker';
    if (t >= 60 && t <= 69) return 'passenger';
    if (t >= 40 && t <= 49) return 'highspeed';
    if (t === 30) return 'fishing';
    if (t === 35) return 'military';
    if (t === 51 || t === 55 || t === 58 || t === 59) return 'government';
    if (t === 31 || t === 32 || t === 52) return 'tug';
    if (t === 33 || t === 34 || t === 50 || t === 53 || t === 54) return 'service';
    if (t === 36 || t === 37) return 'leisure';
    return null;
  })();
  // A clear merchant, fishing or leisure type is trusted; a name only decides when the type is blank, "other" or reserved.
  if (byType && byType !== 'other') {
    if (byType === 'government' && (NAVY_PREFIX.test(n) || NAVY_WORD.test(n))) return { kind: 'military', by: 'name' };
    return { kind: byType, by: 'type' };
  }
  if (n && (NAVY_PREFIX.test(n) || NAVY_WORD.test(n))) return { kind: 'military', by: 'name' };
  if (n && GOV_WORD.test(n)) return { kind: 'government', by: 'name' };
  if (/^3669\d{5}$/.test(String(mmsi ?? ''))) return { kind: 'government', by: 'number' };
  return { kind: 'other', by: t ? 'type' : null };
}

/** How the kind was known, in words for the card ('' when the ship's own type said it). */
export function kindNote(k) {
  if (k.by === 'name') return 'read from its name: its radio does not say';
  if (k.by === 'number') return 'its radio number starts 3669, a block the US keeps for federal ships';
  return '';
}

/** Count ships by kind: { cargo: 12, … }, plus total. kindOf(s) returns a kind id. */
export function fleetCounts(ships, kindOf) {
  const out = Object.fromEntries(FLEET.map(([k]) => [k, 0])); let total = 0;
  for (const s of ships) { const k = kindOf(s); out[k] = (out[k] ?? 0) + 1; total++; }
  out.total = total; return out;
}

const RAD = Math.PI / 180; const EARTH_KM = 6371.0088;
/** Where a ship under way is now, from its last report: course over ground (degrees) and speed (knots) kept for the
 *  time since (at most maxMin minutes). Moored, anchored, slow (< 0.5 kn) or courseless ships stay where they were.
 *  Returns { lat, lng, min } (min = minutes moved on, 0 when it stayed). */
export function deadReckon(s, now, maxMin = 20) {
  const sog = Number(s?.sog); const cog = s?.cog == null ? NaN : Number(s.cog);
  const lat0 = s?.lat0 ?? s?.lat; const lng0 = s?.lng0 ?? s?.lng; // the reported spot (advance() keeps it in lat0, lng0)
  if (!s?.t || !(sog >= 0.5) || sog > 60 || !(cog >= 0 && cog < 360) || s.nav === 1 || s.nav === 5 || s.nav === 6) return { lat: lat0, lng: lng0, min: 0 };
  const min = Math.max(0, Math.min(maxMin, (now - s.t) / 60_000)); if (!min) return { lat: lat0, lng: lng0, min: 0 };
  const d = (sog * 1.852 * min / 60) / EARTH_KM; const b = cog * RAD; const p1 = lat0 * RAD; const l1 = lng0 * RAD;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: p2 / RAD, lng: ((l2 / RAD + 540) % 360) - 180, min: Math.round(min * 10) / 10 };
}

/** Move every ship to where it should be now, in place, so the symbol, its wake, a click and a fly-to all agree.
 *  The reported spot stays in lat0, lng0. Returns how many moved. */
export function advance(ships, now, maxMin = 20) {
  let n = 0;
  for (const s of ships ?? []) {
    if (s.lat0 == null) { s.lat0 = s.lat; s.lng0 = s.lng; }
    const p = deadReckon(s, now, maxMin);
    if (p.lat !== s.lat || p.lng !== s.lng) { s.lat = p.lat; s.lng = p.lng; n++; }
  }
  return n;
}

/** Where to read about navies' movements when their ships are not broadcasting. */
export const NAVY_LINKS = [
  { label: 'USNI News Fleet and Marine Tracker (weekly)', url: 'https://news.usni.org/category/fleet-tracker' },
];
