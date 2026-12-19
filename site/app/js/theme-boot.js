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
    var r = R[p.shape]; if (r && p.shape !== 'paper') out += ':root:root{--r-panel:' + r[0] + 'px;--r-ctl:' + r[1] + 'px;--r-pill:' + r[2] + 'px}';
    var b = clamp(p.bright, 0.7, 1.4, 1), c = clamp(p.contrast, 0.7, 1.5, 1), sa = clamp(p.sat, 0, 1.8, 1);
    if (b !== 1 || c !== 1 || sa !== 1) out += '#globe canvas{filter:brightness(' + b + ') contrast(' + c + ') saturate(' + sa + ')}';
    return out;
  }
  function apply(p) {
    var el = document.getElementById('studio-style'); var t = css(p);
    if (!el) { el = document.createElement('style'); el.id = 'studio-style'; (document.head || document.documentElement).appendChild(el); }
    el.textContent = t; return t;
  }
  window.giaStudio = { ACCENTS: A, SCALES: S, SHAPES: R, css: css, apply: apply };
  try { var p = JSON.parse(localStorage.getItem('gia-studio') || 'null'); if (p) apply(p); } catch (e) { /* private mode or nothing saved */ }
})();
