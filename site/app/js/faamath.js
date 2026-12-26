// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.89: reading the FAA's National Airspace System status XML. No DOM and no imports, so
// the live-data job (tools/fetch-live.mjs, Node) and the browser (faadelays.js) share it.
export const FAA_URL = 'https://nasstatus.faa.gov/api/airport-status-information';
// ------------------------------------------------------------------ reading the FAA's XML
const unxml = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (x, name) => { const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(x); return m ? unxml(m[1]) : ''; };
const blocks = (x, name) => [...x.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1]);

/** "1 hour and 11 minutes", "37 minutes", "2 hours" → minutes (null when there is no number). */
export function minutesOf(text) {
  const s = String(text ?? '').toLowerCase(); if (!s) return null;
  const h = /(\d+)\s*hour/.exec(s); const m = /(\d+)\s*min/.exec(s);
  if (!h && !m) return null;
  return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
}
/** Kinds, most disruptive now first (closures are mostly planned, often overnight), with their colour and plain name. */
export const KINDS = {
  stop: { rank: 5, colour: '#e0496a', word: 'Ground stop' },
  gdp: { rank: 4, colour: '#ef7a52', word: 'Ground delay program' },
  delay: { rank: 3, colour: '#f2b84b', word: 'Delays' },
  closure: { rank: 2, colour: '#9aa6b2', word: 'Closed' },
  deice: { rank: 1, colour: '#8fc7e8', word: 'Deicing' },
};

/** Every program in the FAA's XML as plain objects: { arpt, kind, reason, avg, max, min, trend, dir, end, start, reopen }. */
export function parseFaa(xml) {
  const x = String(xml ?? ''); const out = [];
  const updated = tag(x, 'Update_Time');
  for (const b of blocks(x, 'Ground_Delay')) out.push({ arpt: tag(b, 'ARPT'), kind: 'gdp', reason: tag(b, 'Reason'), avg: minutesOf(tag(b, 'Avg')), max: minutesOf(tag(b, 'Max')), avgText: tag(b, 'Avg'), maxText: tag(b, 'Max') });
  for (const b of blocks(x, 'Program')) out.push({ arpt: tag(b, 'ARPT'), kind: 'stop', reason: tag(b, 'Reason'), end: tag(b, 'End_Time') });
  for (const b of blocks(x, 'Delay')) {
    const ad = /<Arrival_Departure(?:\s+Type="([^"]*)")?[^>]*>([\s\S]*?)<\/Arrival_Departure>/.exec(b);
    const inner = ad ? ad[2] : b;
    out.push({ arpt: tag(b, 'ARPT'), kind: 'delay', reason: tag(b, 'Reason'), dir: ad?.[1] ?? '', min: minutesOf(tag(inner, 'Min')), max: minutesOf(tag(inner, 'Max')), minText: tag(inner, 'Min'), maxText: tag(inner, 'Max'), trend: tag(inner, 'Trend') });
  }
  for (const b of blocks(x, 'Airport')) out.push({ arpt: tag(b, 'ARPT'), kind: 'closure', reason: tag(b, 'Reason'), start: tag(b, 'Start'), reopen: tag(b, 'Reopen') });
  for (const b of blocks(x, 'Deicing')) out.push({ arpt: tag(b, 'ARPT'), kind: 'deice', reason: tag(b, 'Reason') || 'deicing', start: tag(b, 'Start') });
  return { updated, items: out.filter((p) => /^[A-Z0-9]{3,4}$/.test(p.arpt)) };
}

/** One entry per airport: its programs, most serious first, and the worst kind. */
export function byAirport(items) {
  const m = new Map();
  for (const p of items) { if (!m.has(p.arpt)) m.set(p.arpt, []); m.get(p.arpt).push(p); }
  return [...m].map(([arpt, list]) => { list.sort((a, b) => KINDS[b.kind].rank - KINDS[a.kind].rank); return { arpt, list, worst: list[0].kind }; })
    .sort((a, b) => KINDS[b.worst].rank - KINDS[a.worst].rank || a.arpt.localeCompare(b.arpt));
}

/** A closure "reason" is often a raw NOTAM ("!SNA 11/007 SNA AD AP CLSD..."): keep it short and readable. */
export function plainReason(p) {
  const r = String(p.reason ?? '').replace(/\s+/g, ' ').trim();
  if (p.kind === 'closure' && /^!|CLSD/.test(r)) return /RWY|RUNWAY/i.test(r) && !/AD AP CLSD/.test(r) ? 'runway closure notice' : 'closed by notice to air missions (NOTAM)';
  return r.toLowerCase().replace(/^wx:?/, 'weather: ').replace(/\s+/g, ' ').trim() || 'no reason given';
}
const mins = (n) => (n == null ? '' : n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`);
export function oneLine(p) {
  if (p.kind === 'stop') return `Ground stop${p.end ? ` until ${p.end}` : ''}: flights to here are held at their departure airports`;
  if (p.kind === 'gdp') return `Ground delay program: average ${mins(p.avg) || p.avgText}, up to ${mins(p.max) || p.maxText}`;
  if (p.kind === 'delay') return `${p.dir || 'Arrival and departure'} delays ${p.min != null ? `${mins(p.min)} to ` : ''}${mins(p.max) || p.maxText}${p.trend ? `, ${p.trend.toLowerCase()}` : ''}`;
  if (p.kind === 'closure') return `Closed${p.reopen ? `, reopens ${p.reopen}` : ''}`;
  return 'Deicing in progress';
}

