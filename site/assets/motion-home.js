// SPDX-License-Identifier: AGPL-3.0-only
// v2.66 The front page in motion, after anime.js (animejs.com), using anime.js itself through app/js/motion.js:
//  • a field of dots behind the headline that ripples out from wherever you click or point, in a staggered grid wave
//    (the effect anime.js is known for), once on arrival and now and then while it is on screen;
//  • the globe's orbit lines draw themselves in, then turn with the page as before;
//  • "Ways in" arrives as a grid that pops up from the middle on a spring;
//  • the inventory numbers count up with anime.js's easing.
// With reduce-motion in the system, or Calm motion in the app's settings, none of it runs and the page is as written.
import { anime, motionLevel, gridIn, drawIn, countUp } from '../app/js/motion.js';

const state = { dots: 0, ripples: 0, cols: 0, rows: 0, drawn: false, grid: false };
window.giaHome = { motion: () => ({ ...state, level: motionLevel() }) };
const full = motionLevel() === 'full';
document.documentElement.classList.toggle('motion-full', full);

// ---------------------------------------------------------------- the dot field
const hero = document.querySelector('.hero');
if (hero && full) {
  const field = document.createElement('div'); field.className = 'dotfield'; field.setAttribute('aria-hidden', 'true');
  const W = hero.clientWidth || 600; const H = hero.clientHeight || 500;
  const cols = Math.max(8, Math.min(26, Math.round(W / 34))); const rows = Math.max(6, Math.min(18, Math.round(H / 34)));
  field.style.setProperty('--cols', String(cols));
  for (let i = 0; i < cols * rows; i++) field.appendChild(document.createElement('i'));
  hero.prepend(field); state.dots = cols * rows; state.cols = cols; state.rows = rows;
  const dots = field.children;
  let busy = false; let seen = true;
  const ripple = async (from = 'center') => {
    if (busy || !seen || motionLevel() !== 'full') return; busy = true; state.ripples++;
    try {
      const { animate, stagger } = await anime();
      await animate(dots, {
        scale: [{ to: [1, 2.2], ease: 'outSine', duration: 260 }, { to: 1, ease: 'inOutQuad', duration: 700 }],
        opacity: [{ to: [0.16, 0.6], duration: 260 }, { to: 0.16, duration: 900 }],
        delay: stagger(42, { grid: [cols, rows], from }),
      });
    } catch { /* no anime.js (offline): the dots just stay */ } finally { busy = false; }
  };
  const nearest = (e) => { const r = field.getBoundingClientRect(); const c = Math.min(cols - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * cols))); const ro = Math.min(rows - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * rows))); return ro * cols + c; };
  hero.addEventListener('pointerdown', (e) => { if (!e.target.closest('a, button, input, label, select, textarea')) ripple(nearest(e)); });
  if ('IntersectionObserver' in window) new IntersectionObserver(([x]) => { seen = x.isIntersecting; }).observe(hero);
  setTimeout(() => ripple('center'), 500);
  setInterval(() => { if (!document.hidden) ripple(Math.floor(Math.random() * cols * rows)); }, 7000);
}

// ---------------------------------------------------------------- the orbit lines draw themselves
const stage = document.querySelector('.journey-stage .stage');
if (stage && full) {
  fetch(new URL('orbits.svg', import.meta.url)).then((r) => (r.ok ? r.text() : Promise.reject())).then((txt) => {
    const box = document.createElement('div'); box.className = 'orbits-drawn'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = txt.replace(/stroke="#000"/, 'stroke="currentColor"'); // our own file, served with the page
    const svg = box.querySelector('svg'); if (!svg) return;
    svg.removeAttribute('width'); svg.removeAttribute('height');
    stage.prepend(box); stage.classList.add('has-orbits');
    return drawIn(svg, { duration: 1600, gap: 70 }).then(() => { state.drawn = true; });
  }).catch(() => { /* the plain orbits stay */ });
}

// ---------------------------------------------------------------- Ways in: a grid from the middle
const ways = document.querySelector('.index');
if (ways && full && 'IntersectionObserver' in window) {
  const items = [...ways.children];
  for (const li of items) { li.removeAttribute('data-reveal'); li.classList.add('in'); } // site.js's plain reveal steps aside
  const io = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; io.disconnect(); gridIn(items, { from: 'center' }).then(() => { state.grid = true; }); }, { threshold: 0.15 });
  io.observe(ways);
}

// ---------------------------------------------------------------- the inventory numbers
const inv = document.querySelector('.inventory');
if (inv && full && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(([x]) => {
    if (!x.isIntersecting) return; io.disconnect();
    inv.querySelectorAll('summary > b').forEach((b, i) => { const n = Number(b.textContent.replace(/[^\d]/g, '')); if (n) setTimeout(() => countUp(b, n, { duration: 1400 }), i * 90); });
  }, { threshold: 0.2 });
  io.observe(inv);
}
