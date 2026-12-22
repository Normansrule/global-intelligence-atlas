// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.75: languages, first step (the rest of roadmap item 11). Spanish, French, German and
// Portuguese (one dictionary each, i18n/<code>.json, the same phrases) for the frame of the
// app: the top bar, the sections, the layers and their groups, the tools, the shortcuts sheet, Style studio, the
// status bar. The words stay in the code in English; a dictionary (i18n/es.json, about 700 entries) gives the Spanish
// for each whole phrase, and this module swaps the phrases it knows, in the page and in anything drawn later. A
// phrase it does not know stays in English, so nothing breaks and nothing is half-translated inside a sentence.
// Not translated yet: the cards' own text, live data (headlines, place names from the feeds) and What's new.
export const LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const KEY = 'gia-lang';
const ATTRS = ['title', 'aria-label', 'placeholder'];

/** The language to use: the one chosen, else the browser's own when the atlas has it (es-MX → es), else English. */
export function pickLang(saved, browser) {
  if (saved && LANGS[saved]) return saved;
  const b = String(browser ?? '').toLowerCase().split(/[-_]/)[0];
  return LANGS[b] ? b : 'en';
}
/** One phrase: its translation with the same white space round it, or null when the dictionary has none. */
export function translate(text, dict) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(text ?? '')); const core = m[2].replace(/\s+/g, ' ');
  if (core.length < 2) return null; const t = dict[core]; if (t) return m[1] + t + m[3];
  // v2.76: a label and its value in one piece of text ("Nearest airport: Heathrow") swaps the label only
  const lv = /^([^:]{2,48}:)\s+(\S[\s\S]*)$/.exec(core); const tl = lv && dict[lv[1]];
  return tl ? `${m[1]}${tl} ${lv[2]}${m[3]}` : null;
}
// [translate="no"] (the HTML attribute browsers' own translators obey) keeps names and quoted data as they are
const SKIP = '#globe, script, style, textarea, [data-noi18n], [translate="no"], [lang]:not(html), .ticker, .newsfeed';
/** Swap every phrase the dictionary knows under `root` (text and the title, aria-label and placeholder attributes). */
export function translateTree(root, dict, seen = new WeakMap()) {
  let n = 0; if (!root) return 0;
  const el0 = root.nodeType === 1 ? root : root.parentElement; if (!el0 || el0.closest?.(SKIP)) return 0;
  const doEl = (el) => { for (const a of ATTRS) { const v = el.getAttribute?.(a); if (!v) continue; const t = translate(v, dict); if (t && t !== v) { el.setAttribute(a, t); n++; } } };
  if (root.nodeType === 3) { const t = translate(root.nodeValue, dict); if (t && seen.get(root) !== t) { root.nodeValue = t; seen.set(root, t); n++; } return n; }
  doEl(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (x) => (x.nodeType === 1 && x.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let x; while ((x = w.nextNode())) {
    if (x.nodeType === 1) doEl(x);
    else { const t = translate(x.nodeValue, dict); if (t && seen.get(x) !== t) { x.nodeValue = t; seen.set(x, t); n++; } }
  }
  return n;
}

let state = { lang: 'en', dict: null, n: 0 };
/** Start: read the choice, load the dictionary when it is not English, translate the page and keep it translated. */
export async function installI18n() {
  let saved = null; try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
  const lang = pickLang(saved, navigator.language); state.lang = lang;
  if (lang === 'en') return api;
  try { state.dict = await (await fetch(new URL(`../i18n/${lang}.json`, import.meta.url))).json(); } catch { state.lang = 'en'; return api; }
  document.documentElement.lang = lang; const seen = new WeakMap();
  state.n += translateTree(document.body, state.dict, seen);
  let queue = new Set(); let timer = 0;
  const flush = () => { timer = 0; const q = queue; queue = new Set(); for (const node of q) if (node.isConnected) state.n += translateTree(node, state.dict, seen); };
  new MutationObserver((ms) => {
    for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach((x) => queue.add(x)); else if (m.type === 'characterData') queue.add(m.target); else if (m.type === 'attributes') queue.add(m.target); }
    if (queue.size && !timer) timer = setTimeout(flush, 60);
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return api;
}
/** Choose a language: kept in this browser; the page is loaded again so every panel is drawn in it from the start. */
export function setLang(lang) { if (!LANGS[lang]) return; try { localStorage.setItem(KEY, lang); } catch { /* this visit only */ } if (lang !== state.lang) location.reload(); }
const api = { get lang() { return state.lang; }, get count() { return state.n; }, setLang, LANGS };
