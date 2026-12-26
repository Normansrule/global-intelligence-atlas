// SPDX-License-Identifier: AGPL-3.0-only
// v2.75 languages (i18n.js): which language is used, how one phrase is swapped, and the Spanish dictionary itself
// (every entry a real change, key hints and numbers kept, no markup).
import { pickLang, translate, LANGS } from '../../site/app/js/i18n.js';
import { readFileSync, readdirSync } from 'node:fs';
let pass = 0; let fail = 0;
const check = (n, ok, info = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ` ${JSON.stringify(info)}`}`); };
const es = JSON.parse(readFileSync(new URL('../../site/app/i18n/es.json', import.meta.url), 'utf8'));

check('five languages, each named in itself', Object.keys(LANGS).join() === 'en,es,fr,de,pt' && LANGS.es === 'Español' && LANGS.fr === 'Français' && LANGS.de === 'Deutsch' && LANGS.pt === 'Português');
check('a choice wins over the browser', pickLang('en', 'es-ES') === 'en' && pickLang('es', 'en-GB') === 'es');
check('no choice: Spanish for a browser set to Spanish (es, es-MX), English for the rest', pickLang(null, 'es') === 'es' && pickLang(null, 'es-MX') === 'es' && pickLang(null, 'en-US') === 'en' && pickLang(null, 'et') === 'en' && pickLang(null, 'fr-CA') === 'fr' && pickLang(null, 'de') === 'de' && pickLang(null, 'pt_BR') === 'pt' && pickLang(null, 'fra') === 'en' && pickLang(null, undefined) === 'en');
check('an unknown saved value is ignored', pickLang('xx', 'en') === 'en');
check('a phrase is swapped whole, its white space kept', translate('  Layers\n', es) === '  Capas\n', translate('  Layers\n', es));
check('line breaks inside a phrase do not stop a match', translate('Moon and\n   planets', es) === es['Moon and planets']);
check('an unknown phrase stays (null), and so does a single letter', translate('Qwerty asdf', es) === null && translate('A', es) === null);
check('no part of a longer sentence is swapped', translate('Layers of the atmosphere', es) === null);
const entries = Object.entries(es);
check('about 700 phrases', entries.length >= 680, entries.length);
check('every entry changes something and none is empty', entries.every(([k, v]) => v && v.trim() && v !== k), entries.filter(([k, v]) => !v || v === k).slice(0, 5));
check('no markup in any entry', entries.every(([k, v]) => !/[<>]/.test(v)), entries.filter(([, v]) => /[<>]/.test(v)).slice(0, 3));
const hints = (s) => (s.match(/\((?:[A-Z?\/\\]|Esc|Ctrl\+K|1–7)\)|\[[A-Z]\]|⌘K/g) ?? []).sort().join(' ');
check('key hints survive: (B), [C], ⌘K, (?), 1–7', entries.every(([k, v]) => hints(k) === hints(v)), entries.filter(([k, v]) => hints(k) !== hints(v)).slice(0, 5));
const nums = (s) => (s.replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1').match(/\d[\d,.]*/g) ?? []).map((x) => x.replace(/[,.]/g, '')).sort().join(' ');
check('numbers survive', entries.filter(([k, v]) => nums(k) !== nums(v)).length <= 6, entries.filter(([k, v]) => nums(k) !== nums(v)).slice(0, 8));
check('the product’s name is never translated', entries.every(([k, v]) => !k.includes('Global Intelligence Atlas') || v.includes('Global Intelligence Atlas')));
check('white space is tidy (no doubled or edge spaces)', entries.every(([k, v]) => v === v.trim() && !/ {2}/.test(v)));
for (const [k, v] of [['Layers', 'Capas'], ['Tools', 'Herramientas'], ['Earthquakes', 'Terremotos'], ['Language', 'Idioma'], ['Night', 'Noche']]) check(`${k} → ${v}`, es[k] === v, es[k]);

// the other dictionaries: the same phrases (a phrase spelt the same in that language is left out), the same rules
// every phrase is English text that is really in the app's code or page
const src = ['js', 'index.html'].flatMap((d) => { const p = new URL(`../../site/app/${d}`, import.meta.url); return d === 'js' ? readdirSync(p).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`../../site/app/js/${f}`, import.meta.url), 'utf8')) : [readFileSync(p, 'utf8')]; }).join('\n').replace(/\s+/g, ' ').replace(/&amp;/g, '&');
// v2.77: number patterns ("{0} h ago", written by hand for text the code builds round a number) are checked below
// for their placeholders instead; three phrases are joined from parts in the code
const BUILT = new Set(['Fast quality (automatic)', 'Balanced quality (automatic)', 'Best quality (automatic)']);
const inPattern = (k) => k.includes('{0}');
const keys = { has: (k) => BUILT.has(k) || inPattern(k) || src.includes(k) || src.includes(k.replace(/&/g, '&amp;')) || src.includes(k.replace(/'/g, "\\'")) };
for (const [code, min, pairs] of [['fr', 660, [['Layers', 'Calques'], ['Tools', 'Outils'], ['Language', 'Langue']]], ['de', 660, [['Layers', 'Ebenen'], ['Tools', 'Werkzeuge'], ['Language', 'Sprache']]], ['pt', 680, [['Layers', 'Camadas'], ['Tools', 'Ferramentas'], ['Language', 'Idioma']]]]) {
  const d = Object.entries(JSON.parse(readFileSync(new URL(`../../site/app/i18n/${code}.json`, import.meta.url), 'utf8')));
  const bad = d.filter(([k, v]) => !keys.has(k) || !v || v === k || v !== v.trim() || / {2}/.test(v) || /[<>]/.test(v) || hints(k) !== hints(v) || (k.includes('Global Intelligence Atlas') && !v.includes('Global Intelligence Atlas')));
  check(`${code}: ${min} phrases or more, all of them in the app's English, changed, tidy, key hints and the name kept`, d.length >= min && !bad.length, [d.length, bad.slice(0, 4)]);
  check(`${code}: numbers survive`, d.filter(([k, v]) => nums(k) !== nums(v)).length <= 6, d.filter(([k, v]) => nums(k) !== nums(v)).slice(0, 8));
  const o = Object.fromEntries(d); check(`${code}: ${pairs.map((x) => x.join(' → ')).join(', ')}`, pairs.every(([k, v]) => o[k] === v), pairs.map(([k]) => o[k]));
}

// v2.77: number patterns and parts joined by " · "
{ const { byPattern } = await import('../../site/app/js/i18n.js'); const d = { '{0} h ago': 'hace {0} h', '{0} of {1}': '{0} de {1}', '{0} km from the view': 'a {0} km de la vista', Earthquake: 'Terremoto' };
  check('a number pattern keeps the numbers as written ("3 h ago" → "hace 3 h", "1,204 of 4,000" → "1,204 de 4,000")', byPattern('3 h ago', d) === 'hace 3 h' && byPattern('1,204 of 4,000', d) === '1,204 de 4,000', [byPattern('3 h ago', d), byPattern('1,204 of 4,000', d)]);
  check('a pattern fits the whole phrase only, and only numbers fill it', byPattern('3 h ago today', d) === null && byPattern('many h ago', d) === null && byPattern('M5.1 Tonga', d) === null);
  check('parts joined by " · " are swapped one by one, the rest kept', translate('Earthquake · 3 h ago · 120 km from the view', d) === 'Terremoto · hace 3 h · a 120 km de la vista' && translate('M5.1 Tonga · 3 h ago', d) === 'M5.1 Tonga · hace 3 h' && translate('M5.1 Tonga · Fiji', d) === null);
  for (const code of ['es', 'fr', 'de', 'pt']) { const o = JSON.parse(readFileSync(new URL(`../../site/app/i18n/${code}.json`, import.meta.url), 'utf8')); const pats = Object.entries(o).filter(([k]) => k.includes('{0}'));
    check(`${code}: 30 or more number patterns, each keeping every placeholder`, pats.length >= 30 && pats.every(([k, v]) => [...k.matchAll(/\{\d\}/g)].map((x) => x[0]).sort().join() === [...v.matchAll(/\{\d\}/g)].map((x) => x[0]).sort().join()), pats.length); }
}

console.log(`SUMMARY ${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
