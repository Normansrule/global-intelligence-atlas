// SPDX-License-Identifier: AGPL-3.0-only
// Runs before the page paints so a saved light or dark choice never flashes the other theme first.
try { const t = localStorage.getItem('gia-theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch {}
// Marks the page as scripted so arrival and scroll-reveal styles apply only when the script that ends them runs.
document.documentElement.classList.add('js');
// v2.69 Style Studio (studio.js, after Osiris's): the look you chose is applied here too, before the first paint.
// Only known names and clamped numbers are read back, so nothing else stored under the key can reach the page.
// The selectors are doubled (:root:root) so they win over atlas.css, which loads after this script.
(function () {
  var A = { ultramarine: ['#1d4f9e', '#93b6ff'], teal: ['#0b6560', '#5fe3d0'], crimson: ['#a3202f', '#ff9aa5'], violet: ['#5b3aa8', '#c4adff'], amber: ['#7a4a00', '#ffc266'], forest: ['#2f6b1f', '#a4e38f'] };
  var S = { compact: 0.92, normal: 1, large: 1.1, larger: 1.2 };
  var R = { square: [2, 1, 2], paper: [6, 4, 4], round: [14, 10, 999] };
  // v2.71 high contrast (roadmap item 11): pure black and white panels, full-strength words and lines, wider focus rings.
  // Also applied by itself when the system asks for more contrast (atlas.css, @media (prefers-contrast: more)).
  var HC = ':root:root{--ground:#ffffff;--chrome:#ffffff;--panel:#ffffff;--sunk:#efefef;--line:#1d2433;--ink:#000000;--ink-2:#23272f;--accent-2:#0d4d42;--red:#8a1f18;--ochre:#5c3c00;--ok:#0d4d42;--warn:#5c3c00;--danger:#8a1f18;--danger-ink:#8a1f18}:root:root[data-theme="dark"]{--ground:#000000;--chrome:#000000;--panel:#000000;--sunk:#111111;--line:#d6dde6;--ink:#ffffff;--ink-2:#e2e8ef;--accent-2:#9ef0dd;--red:#ffa596;--ochre:#ffd27a;--ok:#9ef0dd;--warn:#ffd27a;--danger:#ffa596;--danger-ink:#ffc9bf}@media (prefers-color-scheme:dark){:root:root:not([data-theme="light"]){--ground:#000000;--chrome:#000000;--panel:#000000;--sunk:#111111;--line:#d6dde6;--ink:#ffffff;--ink-2:#e2e8ef;--accent-2:#9ef0dd;--red:#ffa596;--ochre:#ffd27a;--ok:#9ef0dd;--warn:#ffd27a;--danger:#ffa596;--danger-ink:#ffc9bf}}:root:root :focus-visible{outline:3px solid var(--accent)!important;outline-offset:2px!important}';
  var clamp = function (v, a, b, d) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  function css(p) {
    p = p || {}; var out = '';
    var a = A[p.accent]; if (a && p.accent !== 'ultramarine') {
      out += ':root:root{--accent:' + a[0] + ';--on-accent:#fff}:root:root[data-theme="dark"]{--accent:' + a[1] + ';--on-accent:#0b1524}@media (prefers-color-scheme:dark){:root:root:not([data-theme="light"]){--accent:' + a[1] + ';--on-accent:#0b1524}}';
    }
    var s = S[p.scale]; if (s && s !== 1) {
      var f = function (px) { return (Math.round(px * s * 10) / 10) + 'px'; };
      out += ':root:root{--fs-micro:' + f(11) + ';--fs-caption:' + f(12.5) + ';--fs-small:' + f(14) + ';--fs-body:' + f(15) + ';--fs-lead:' + f(17) + '}';
    }
    if (p.panels === 'high') out += HC;
    var r = R[p.shape]; if (r && p.shape !== 'paper') out += ':root:root{--r-panel:' + r[0] + 'px;--r-ctl:' + r[1] + 'px;--r-pill:' + r[2] + 'px}';
    var b = clamp(p.bright, 0.7, 1.4, 1), c = clamp(p.contrast, 0.7, 1.5, 1), sa = clamp(p.sat, 0, 1.8, 1);
    if (b !== 1 || c !== 1 || sa !== 1) out += '#globe canvas{filter:brightness(' + b + ') contrast(' + c + ') saturate(' + sa + ')}';
    return out;
  }
  function apply(p) {
    var el = document.getElementById('studio-style'); var t = css(p);
    if (!el) { el = document.createElement('style'); el.id = 'studio-style'; (document.head || document.documentElement).appendChild(el); }
    // v2.71 the Command look (atlas.css, [data-console="command"]); high contrast, when chosen, comes first
    if (p && p.console === 'command' && p.panels !== 'high') document.documentElement.dataset.console = 'command'; else delete document.documentElement.dataset.console;
    el.textContent = t; return t;
  }
  window.giaStudio = { ACCENTS: A, SCALES: S, SHAPES: R, PANELS: { system: 1, high: 1 }, CONSOLES: { standard: 1, command: 1 }, HC: HC, css: css, apply: apply };
  try { var p = JSON.parse(localStorage.getItem('gia-studio') || 'null'); if (p) apply(p); } catch (e) { /* private mode or nothing saved */ }
})();
