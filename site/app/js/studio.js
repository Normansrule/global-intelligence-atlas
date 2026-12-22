// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.69: Style Studio (Tools → Look). Choose the accent colour, the size of the words, the
// shape of the corners and how the globe's picture looks (brightness, contrast, colour), or start from a preset. The
// idea follows Osiris's Style Studio (simplifaisoul, 2026); here it changes the atlas's own design tokens (atlas.css),
// so every panel follows. Each accent has a day and a night shade, both at least 4.5 : 1 against the panels (WCAG 2.2
// AA for text). The CSS itself is built by theme-boot.js, which also applies the saved look before the first paint.
const KEY = 'gia-studio';
export const DEFAULT = { accent: 'ultramarine', scale: 'normal', shape: 'paper', panels: 'system', console: 'standard', bright: 1, contrast: 1, sat: 1 };
export const PRESETS = {
  atlas: ['Atlas', DEFAULT],
  ops: ['Night ops', { accent: 'teal', scale: 'compact', shape: 'square', panels: 'system', bright: 0.95, contrast: 1.15, sat: 0.8 }],
  vivid: ['Vivid', { accent: 'violet', scale: 'normal', shape: 'round', panels: 'system', bright: 1.05, contrast: 1.1, sat: 1.35 }],
  calm: ['Calm', { accent: 'forest', scale: 'normal', shape: 'paper', panels: 'system', bright: 0.97, contrast: 0.95, sat: 0.75 }],
  print: ['Large print', { accent: 'ultramarine', scale: 'larger', shape: 'paper', panels: 'system', bright: 1, contrast: 1.1, sat: 1 }],
  command: ['Command', { accent: 'amber', scale: 'normal', shape: 'square', panels: 'system', console: 'command', bright: 1, contrast: 1.1, sat: 0.9 }],
  contrast: ['High contrast', { accent: 'ultramarine', scale: 'large', shape: 'square', panels: 'high', bright: 1, contrast: 1.1, sat: 1 }],
};
const NAMES = { ultramarine: 'Ultramarine', teal: 'Teal', crimson: 'Crimson', violet: 'Violet', amber: 'Amber', forest: 'Forest' };
const SIZE = { compact: 'Compact', normal: 'Normal', large: 'Large', larger: 'Larger' };
const SHAPE = { square: 'Square', paper: 'Paper (default)', round: 'Round' };
const PANELS = { system: 'As my system asks (default)', high: 'High' };
const CONSOLES = { standard: 'Standard (default)', command: 'Command: a strategy game’s command screen' };
/** A look with only known values, numbers clamped (the same limits theme-boot.js uses). */
export function clean(p = {}) {
  const st = window.giaStudio; const num = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : d);
  return { accent: st?.ACCENTS[p.accent] ? p.accent : DEFAULT.accent, scale: st?.SCALES[p.scale] ? p.scale : DEFAULT.scale, shape: st?.SHAPES[p.shape] ? p.shape : DEFAULT.shape, panels: st?.PANELS?.[p.panels] ? p.panels : DEFAULT.panels, console: st?.CONSOLES?.[p.console] ? p.console : DEFAULT.console,
    bright: num(p.bright, 0.7, 1.4, 1), contrast: num(p.contrast, 0.7, 1.5, 1), sat: num(p.sat, 0, 1.8, 1) };
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null') ?? DEFAULT); } catch { return { ...DEFAULT }; } }
export function save(p) {
  const c = clean(p); window.giaStudio?.apply(c);
  try { if (JSON.stringify(c) === JSON.stringify(DEFAULT)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode: this visit only */ }
  return c;
}

export function installStudio(show) {
  let p = load();
  const radios = (name, opts, v) => Object.entries(opts).map(([k, l]) => `<label class="st-opt"><input type="radio" name="${name}" value="${k}" ${k === v ? 'checked' : ''} data-st="${name}"/><span>${l}</span></label>`).join('');
  const slider = (k, label, min, max) => `<label class="st-slide"><span>${label} <output data-st-out="${k}">${Math.round(p[k] * 100)} %</output></span><input type="range" min="${min}" max="${max}" step="0.05" value="${p[k]}" data-st="${k}" aria-label="${label}"/></label>`;
  const html = () => {
    const A = window.giaStudio?.ACCENTS ?? {};
    return `<p class="st-howto">Make the atlas look the way you like. Every panel follows; your choice is kept in this browser.</p>
      <h4>Start from</h4><div class="st-presets">${Object.entries(PRESETS).map(([k, [l]]) => `<button class="btn ghost" data-st-preset="${k}">${l}</button>`).join('')}</div>
      <h4>Language</h4><div class="st-row" role="radiogroup" aria-label="Language">${[['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['pt', 'Português']].map(([k, l]) => `<label class="st-opt"><input type="radio" name="lang" value="${k}" data-lang="${k}" ${k === (/^(es|fr|de|pt)$/.test(document.documentElement.lang) ? document.documentElement.lang : 'en') ? 'checked' : ''}/><span lang="${k}">${l}</span></label>`).join('')}</div>
      <p class="small st-note">A translation covers the frame of the atlas (menus, layers, tools, shortcuts). Cards and live data stay in English for now.</p>
      <h4>Accent</h4><div class="st-swatches" role="radiogroup" aria-label="Accent colour">${Object.keys(A).map((k) => `<label class="st-sw" title="${NAMES[k]}"><input type="radio" name="accent" value="${k}" ${k === p.accent ? 'checked' : ''} data-st="accent"/><i style="--sw-d:${A[k][0]};--sw-n:${A[k][1]}"></i><span>${NAMES[k]}</span></label>`).join('')}</div>
      <h4>Size of the words</h4><div class="st-row" role="radiogroup" aria-label="Size of the words">${radios('scale', SIZE, p.scale)}</div>
      <h4>Contrast of the words and panels</h4><div class="st-row" role="radiogroup" aria-label="Contrast of the words and panels">${radios('panels', PANELS, p.panels)}</div>
      <h4>Look of the screen</h4><div class="st-row" role="radiogroup" aria-label="Look of the screen">${radios('console', CONSOLES, p.console)}</div>
      <h4>Corners</h4><div class="st-row" role="radiogroup" aria-label="Corners">${radios('shape', SHAPE, p.shape)}</div>
      <h4>The globe’s picture</h4>${slider('bright', 'Brightness', 0.7, 1.4)}${slider('contrast', 'Contrast', 0.7, 1.5)}${slider('sat', 'Colour', 0, 1.8)}
      <p class="row"><button class="btn ghost" data-st-preset="atlas">Back to the default look</button></p>
      <p class="small st-note">The globe’s brightness, contrast and colour are a filter over the finished picture; on a slow graphics chip leave them at 100 % for the smoothest movement.</p>`;
  };
  const render = () => show('Style studio', html(), 'tool:studio');
  const sync = () => { for (const k of ['bright', 'contrast', 'sat']) { const o = document.querySelector(`[data-st-out="${k}"]`); if (o) o.textContent = `${Math.round(p[k] * 100)} %`; } };
  document.addEventListener('input', (e) => { const k = e.target.dataset?.st; if (!k) return; p = save({ ...p, [k]: e.target.type === 'range' ? Number(e.target.value) : e.target.value }); sync(); });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-st-preset]'); if (!b) return; p = save({ ...PRESETS[b.dataset.stPreset]?.[1] }); render(); });
  return { open: render, get look() { return { ...p }; }, set: (q) => { p = save(q); render(); } };
}
