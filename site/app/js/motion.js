// SPDX-License-Identifier: AGPL-3.0-only
// v2.66 Motion, after anime.js (animejs.com), using anime.js itself (MIT, vendor/anime.esm.min.js, loaded the first time
// something moves): cards that assemble themselves (picture, title, figures in a staggered grid with a spring, then the
// buttons), numbers that count up, lines that draw themselves, titles that rise letter by letter.
// Every move only fades and slides what is already in place: the end state is the page as written, inline styles are
// cleared afterwards, nothing waits for an animation to be usable. With "reduce motion" in the system, or Settings →
// Motion → Calm, nothing moves.
const KEY = 'gia-motion';
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const stats = { loaded: false, runs: 0, cards: 0, counts: 0, draws: 0, titles: 0, failed: 0, last: null };
let lib = null;

/** 'full', 'calm' (the user turned it down) or 'off' (the system asks for reduced motion). */
export function motionLevel() {
  if (reduced()) return 'off';
  try { return localStorage.getItem(KEY) === 'calm' ? 'calm' : 'full'; } catch { return 'full'; }
}
export function setMotion(level) {
  try { localStorage.setItem(KEY, level === 'calm' ? 'calm' : 'full'); } catch { /* private mode */ }
  if (typeof document !== 'undefined') document.documentElement.dataset.motion = motionLevel();
}
const on = () => motionLevel() === 'full';
/** anime.js, loaded once, on first use (never part of start-up). */
export function anime() {
  lib ??= import(new URL('../vendor/anime.esm.min.js', import.meta.url).href).then((m) => { stats.loaded = true; return m; }).catch((e) => { stats.failed++; lib = null; throw e; });
  return lib;
}
const clean = (m, a) => { try { m.cleanInlineStyles?.(a); } catch { /* already gone */ } };
/** Whatever happens (a slow machine, a hidden tab), a move is finished and its styles cleared after `ms`. */
const guard = (m, a, ms, after) => { if (a) setTimeout(() => { try { if (!a.completed) a.complete?.(); } catch { /* gone */ } clean(m, a); after?.(); }, ms); return a; };
const run = async (fn) => { if (!on()) return null; try { const m = await anime(); stats.runs++; return fn(m); } catch { stats.failed++; return null; } };
const visible = (el) => { const r = el.getBoundingClientRect(); return r.bottom > -40 && r.top < innerHeight + 40 && r.width > 0; };
const pick = (root, sel, max = 24) => [...root.querySelectorAll(sel)].filter(visible).slice(0, max);

let current = null;
/**
 * A card arriving: its picture settles, the title and line under it rise, the figures come in as a staggered grid on a
 * spring, then the buttons. Only what is on screen moves (at most a few dozen things), in under a second.
 */
export function cardIn(root) {
  if (!root || !on()) return Promise.resolve(null);
  return run((m) => {
    const { createTimeline, stagger, spring } = m;
    try { current?.revert?.(); } catch { /* finished */ }
    const pic = pick(root, ':scope > .sel-photo img, :scope > #sel-wiki img, .hw-hero img, :scope > figure img', 2);
    const head = pick(root, ':scope > h3, :scope > .sub, :scope > p.sub, .tr-name', 4);
    const tiles = pick(root, '.facts > div, .tr-route .facts > div', 18);
    const rows = pick(root, '.newlist > span, .tour-list > .tour-card, .hw-list > .hw-chip', 14);
    const btns = pick(root, '.quick > *, :scope > .row > .btn, .tr-route .row > .btn, .tr-ahead .chip', 12);
    if (!pic.length && !head.length && !tiles.length && !rows.length && !btns.length) return null;
    const cols = Math.max(1, Math.round((root.clientWidth || 320) / 110));
    const tl = createTimeline({ defaults: { ease: 'outQuart' }, onComplete: (t) => clean(m, t) });
    if (pic.length) tl.add(pic, { opacity: { from: 0 }, scale: { from: 1.06 }, duration: 700 }, 0);
    if (head.length) tl.add(head, { opacity: { from: 0 }, y: { from: 14 }, duration: 520, delay: stagger(60) }, 60);
    if (tiles.length) tl.add(tiles, { opacity: { from: 0 }, scale: { from: 0.9 }, y: { from: 8 }, ease: spring({ bounce: 0.3, duration: 450 }), delay: stagger(30, { grid: [cols, Math.ceil(tiles.length / cols)], from: 'first' }) }, 140);
    if (rows.length) tl.add(rows, { opacity: { from: 0 }, x: { from: -16 }, duration: 480, delay: stagger(45) }, 160);
    if (btns.length) tl.add(btns, { opacity: { from: 0 }, y: { from: 10 }, ease: spring({ bounce: 0.35, duration: 420 }), delay: stagger(30) }, 200);
    guard(m, tl, 1500); current = tl; stats.cards++; stats.last = { kind: 'card', n: pic.length + head.length + tiles.length + rows.length + btns.length, tiles: tiles.length, cols };
    return tl;
  });
}
/** A list arriving (a drawer, the layer groups): rows slide in one after another. */
export function listIn(nodes, { x = -14, gap = 32 } = {}) {
  const els = [...nodes].filter(visible).slice(0, 30); if (!els.length || !on()) return Promise.resolve(null);
  return run((m) => guard(m, m.animate(els, { opacity: { from: 0 }, x: { from: x }, duration: 460, ease: 'outQuart', delay: m.stagger(Math.min(gap, 500 / els.length)), onComplete: (a) => clean(m, a) }), 1400));
}
/** A grid arriving: cells pop up from where you are looking (the centre by default), on a spring. */
export function gridIn(nodes, { from = 'center', cols = null } = {}) {
  const els = [...nodes].filter(visible).slice(0, 40); if (!els.length || !on()) return Promise.resolve(null);
  return run((m) => {
    const c = cols ?? Math.max(1, Math.round(els[0].parentElement.clientWidth / Math.max(1, els[0].clientWidth)));
    return guard(m, m.animate(els, { opacity: { from: 0 }, scale: { from: 0.86 }, rotateX: { from: 18 }, y: { from: 18 }, ease: m.spring({ bounce: 0.3, duration: 700 }), delay: m.stagger(55, { grid: [c, Math.ceil(els.length / c)], from }), onComplete: (a) => clean(m, a) }), 2600);
  });
}
/** A number counting up to its value (slowing into it); the text is the exact value at the end, whatever happens. */
export function countUp(el, to, { duration = 1100, format = (v) => Math.round(v).toLocaleString('en') } = {}) {
  if (!el || !Number.isFinite(+to)) return Promise.resolve(null);
  const end = () => { el.textContent = format(+to); };
  if (!on()) { end(); return Promise.resolve(null); }
  return run((m) => { const o = { v: 0 }; stats.counts++; return m.animate(o, { v: +to, duration, ease: 'outExpo', onUpdate: () => { el.textContent = format(o.v); }, onComplete: end }); }).then((a) => { if (!a) end(); return a; });
}
/** Lines that draw themselves: every path, circle and ellipse in an SVG, one after another. */
export function drawIn(svg, { duration = 1400, gap = 120, loop = false } = {}) {
  if (!svg || !on()) return Promise.resolve(null);
  return run((m) => {
    const shapes = svg.querySelectorAll('path, circle, ellipse, line, polyline'); if (!shapes.length) return null;
    stats.draws++;
    return m.animate(m.svg.createDrawable(shapes), { draw: loop ? ['0 0', '0 1', '1 1'] : ['0 0', '0 1'], duration, delay: m.stagger(gap), ease: 'inOutQuad', loop, onComplete: loop ? undefined : (a) => clean(m, a) });
  });
}
/** A title rising letter by letter (the words keep together; the letters go back to plain text afterwards). */
export function titleIn(el, { stagger: gap = 22 } = {}) {
  if (!el || !on()) return Promise.resolve(null);
  return run((m) => {
    const label = el.textContent; el.setAttribute('aria-label', label);
    const sp = m.splitText(el, { words: { wrap: 'clip' }, chars: true, accessible: false });
    sp.chars.forEach((c) => c.setAttribute('aria-hidden', 'true'));
    stats.titles++;
    let back = false; const plain = () => { if (back) return; back = true; try { sp.revert(); } catch { /* left as spans: still the same text */ } el.removeAttribute('aria-label'); };
    const a = m.animate(sp.chars, { y: { from: '110%' }, rotate: { from: 10 }, opacity: { from: 0 }, ease: m.spring({ bounce: 0.28, duration: 650 }), delay: m.stagger(Math.min(gap, 700 / Math.max(1, sp.chars.length))), onComplete: plain });
    return guard(m, a, 2000, plain);
  });
}
/** A small spring pop (a toast, a chip that changed). */
export function pop(el) {
  if (!el || !on()) return Promise.resolve(null);
  return run((m) => guard(m, m.animate(el, { scale: { from: 0.88 }, opacity: { from: 0 }, y: { from: 12 }, ease: m.spring({ bounce: 0.45, duration: 500 }), onComplete: (a) => clean(m, a) }), 1200));
}
export const motionStats = () => ({ ...stats, level: motionLevel() });
if (typeof document !== 'undefined') document.documentElement.dataset.motion = motionLevel();
