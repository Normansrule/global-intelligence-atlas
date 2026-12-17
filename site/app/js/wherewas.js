// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.46, v2.54: "Where was this?" Give it a photo or a sound recording and it works out where
// it was most likely taken, flies there and drops a pin, with how sure it is and why.
//   Clues: the position a phone wrote into the file (photo GPS, or the place tag in videos and voice memos); the
//   camera's offset from UTC; mains hum (50 or 60 Hz) in a recording; and what you can see or hear: which side cars
//   drive on, words on signs (their writing system and language), the language spoken.
//   AI (v2.54: on the web page and in the app, see whereai.js): StreetCLIP or CLIP for the country and then the city
//   in a photo; Whisper for the language spoken and the words; CLAP for the sounds around.
//   Safety (v2.54): every file passes upload-guard.js (size, real type, picture size, no SVG/HTML/scripts) and is then
//   rebuilt by sanitise.js; only the rebuilt copy is shown, played or given to the AI. Nothing is uploaded anywhere.
//   Examples (v2.54): openly licensed photos and recordings from Wikimedia Commons (data/where-examples.json).
//   v2.60: easier to start (drop or paste a file anywhere on the globe, W, the home page's drop zone, ?where= links),
//   the photo AI also looks for the clues a person would (side of the road, writing on signs, snow, palms, desert;
//   snow plus the camera's month gives the hemisphere), an "every file" switch, and percentages on the pins.
//   v2.61: files that say nothing about where on Earth are turned away with the reason (a plain picture, a screenshot,
//   a document or drawing, a close-up face or plate; silence, a beep, a studio track, a clip too short), unless the
//   file carries its own position; "Use it anyway" overrides. What the sound itself says: indoors or out, a big hall.
import { readExif } from './photo-osint.js';
import { scriptsOf, latinLangs, offsetHours, mp4Location, mainsHum, rankCountries, confidence, whisperLang, offsetBand, SCENES, sceneClues, cityCandidates, rankPlaces, LOOKS, lookClues, exifMonth, KINDS, pictureKind, pictureCheck, soundCheck, acoustics , candidateDisks, defensibleRadius, radiusWords, evidence } from './wheremath.js';
import { inspectUpload, cleanPosition, cleanOffset, cleanText } from './upload-guard.js';
import { readHead, rebuildImage, rebuildSound } from './sanitise.js';
import { smallCircle } from './astro.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (p) => (p >= 0.995 ? '99 %' : p < 0.01 ? '<1 %' : `${Math.round(p * 100)} %`);
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
let C = null; let CITIES = null; let EX = null; let x = null;
const st = { file: null, kind: null, exact: null, tz: null, hz: null, hum: null, drive: '', text: '', lang: '', ai: null, aiText: '', heard: '', notes: [], scenes: [], places: null, clean: null, sound: null, example: null, seq: 0, looks: [], seen: [], month: null, rejected: null, anyway: false, acoustic: null };
const data = () => (C ??= fetch(new URL('../data/wherewas.json', import.meta.url)).then((r) => r.json()).then((j) => j.countries));
const cities = () => (CITIES ??= fetch(new URL('../data/cities.json', import.meta.url)).then((r) => r.json()).then((j) => j.rows));
const examples = () => (EX ??= fetch(new URL('../data/where-examples.json', import.meta.url)).then((r) => r.json()).then((j) => j.examples).catch(() => []));
const exampleUrl = (f) => new URL(`../examples/where/${encodeURIComponent(f)}`, import.meta.url).href;
const langName = (() => { let d = null; try { d = new Intl.DisplayNames(['en'], { type: 'language' }); } catch { /* old browsers: codes */ } return (c) => { try { return d?.of(c) ?? c; } catch { return c; } }; })();
const aiOn = () => typeof WebAssembly === 'object' && window.isSecureContext !== false;
const aiEngine = async () => window.__giaWhereAI ?? (await import('./whereai.js')).engine;
// names as people say them, for the AI's "a photo taken in …" prompts
const SAY = { 'United States of America': 'the United States', 'United Kingdom': 'the United Kingdom', 'United Republic of Tanzania': 'Tanzania', 'Republic of Serbia': 'Serbia', 'Hong Kong S.A.R.': 'Hong Kong', 'Macao S.A.R': 'Macau', eSwatini: 'Eswatini', 'The Bahamas': 'the Bahamas', Philippines: 'the Philippines', Netherlands: 'the Netherlands', 'United Arab Emirates': 'the United Arab Emirates', 'Czechia': 'the Czech Republic', 'Democratic Republic of the Congo': 'the Democratic Republic of the Congo', 'Republic of the Congo': 'the Republic of the Congo', 'Dominican Republic': 'the Dominican Republic', 'Central African Republic': 'the Central African Republic' };
const sayName = (n) => SAY[n] ?? n;

function reset() { Object.assign(st, { file: null, kind: null, exact: null, tz: null, hum: null, ai: null, aiText: '', heard: '', notes: [], scenes: [], places: null, clean: null, sound: null, example: null, flown: '', looks: [], seen: [], month: null, rejected: null, anyway: false, acoustic: null }); }

export function openWhereWas(api) {
  x = api; reset();
  return Promise.all([data(), examples()]).then(([c, ex]) => {
    const langs = [...new Set(Object.values(c).flatMap((r) => r.l))].map((l) => [l, langName(l)]).sort((a, b) => a[1].localeCompare(b[1]));
    x.openNotes('Where was this?', `<p>Give it a photo or a sound recording and the globe goes to where it was most likely taken, with how sure it is and why. The file is checked, rebuilt and read on this computer and never uploaded.</p>
      <label class="intel-drop" id="ww-drop"><input type="file" id="ww-file" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,audio/*,video/mp4,video/quicktime,.m4a,.mp3,.wav,.ogg,.oga,.opus,.flac,.heic,.webm" class="sr-file" /><b>Choose a photo or a recording</b><span>or drop it here, or paste a picture (Ctrl+V) · photos up to 25 MB, recordings up to 60 MB</span></label>
      ${ex.length ? `<div class="ww-examples"><h4>Or try an example</h4><div class="ww-ex-row">${ex.map((e) => `<button type="button" class="ww-ex" data-ww-example="${esc(e.id)}" title="${esc(e.title)}">${e.kind === 'photo' ? `<img src="${esc(exampleUrl(e.file))}" alt="" loading="lazy" data-fallback="hide" />` : '<span class="ww-ex-wave" aria-hidden="true"></span>'}<span>${esc(e.title)}</span><small>${e.kind === 'photo' ? 'photo' : 'sound'}</small></button>`).join('')}</div><p class="muted ww-ex-credit">From Wikimedia Commons; authors and licences are shown with each one and in <a href="${esc(exampleUrl('CREDITS.md'))}" target="_blank" rel="noopener">CREDITS.md</a>.</p></div>` : ''}
      <div id="ww-file-out" aria-live="polite"></div>
      <div id="ww-out" aria-live="polite"></div>
      <form id="ww-form" class="intel-form ww-form">
        <h4>What can you see or hear?</h4>
        <label>Cars drive on the <select name="drive"><option value="">not sure</option><option value="R">right</option><option value="L">left</option></select></label>
        <label class="wide">Words on signs, shops or number plates <input name="text" type="text" maxlength="400" placeholder="type or paste them, any language" autocomplete="off"></label>
        <label>Language spoken or written <select name="lang"><option value="">not sure</option>${langs.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select></label>
        <label>Mains hum in the recording <select name="hz"><option value="">not sure</option><option value="50">50 Hz</option><option value="60">60 Hz</option></select></label>
        <label>Camera clock, hours from UTC <input name="tz" type="number" step="0.25" min="-12" max="14" placeholder="e.g. 9 or -5"></label>
      </form>
      ${aiOn() ? `<div class="ww-ai"><h4>Ask the AI</h4><p class="muted" id="ww-ai-what">Choose a file or an example first. The models download once from Hugging Face and then run on this computer${'gpu' in navigator ? ', on the graphics card where it can' : ''}; your file is never sent anywhere.</p><div class="row" id="ww-ai-btns"></div><label class="ww-auto"><input type="checkbox" id="ww-auto"${autoAI() ? ' checked' : ''}> Ask the AI on every file I give it</label><div id="ww-ai-out" aria-live="polite"></div></div>` : '<p class="muted ww-app-note">This browser cannot run the AI models (it has no WebAssembly). The clues still work.</p>'}
      <h4>How it works</h4>
      <p class="muted">Each clue keeps the countries it fits and pushes the others down without ruling them out, because any one clue can be wrong: a camera clock left on home time, an imported car, a sign in a visitor's language. A position written into the file by the phone beats everything else. The photo AI was trained on street-level pictures: it knows what places tend to look like (roads, plants, buildings, light), not the exact spot, so it names a country and then the likeliest city. Without an exact position the pin marks that city or the capital, not the street.</p>
      <p class="muted"><b>Safety.</b> Before anything opens a file, its real type is read from its first bytes (not its name), SVG, web pages, scripts, documents and programs are turned away, the size and the picture's dimensions are checked, and then the photo or sound is redrawn into a brand-new file with no metadata or hidden content. Clues such as a GPS position are read first, as plain numbers.</p>`, 'tool:where');
    aiButtons(); run();
  });
}

function aiButtons() {
  const box = document.querySelector('#ww-ai-btns'); const what = document.querySelector('#ww-ai-what'); if (!box) return;
  if (!st.kind) { box.innerHTML = ''; return; }
  if (st.kind === 'photo') {
    aiEngine().then(async (e) => {
      const md = (await e.photoModel?.()) ?? e.MODELS?.clip ?? { name: 'the picture model', mb: 150, licence: '' };
      if (what) what.textContent = `${md.name} (about ${md.mb} MB, downloaded once; licence ${md.licence || 'see the references'}) looks at the rebuilt photo and shares the world out by country, then compares the likeliest countries' cities. It runs on this computer.`;
      box.innerHTML = '<button class="btn" type="button" data-ww-ai="photo">Ask the AI where this is</button>';
    });
  } else {
    if (what) what.textContent = 'Whisper (about 140 MB) works out which language is spoken and writes the words down; CLAP (about 160 MB) names the sounds around. Each downloads once and runs on this computer.';
    box.innerHTML = '<button class="btn" type="button" data-ww-ai="speech">Which language is spoken?</button><button class="btn ghost" type="button" data-ww-ai="sounds">What can be heard?</button>';
  }
}

/** Every file, chosen, dropped or an example, comes through here. */
async function readFile(f, example = null) {
  const out = document.querySelector('#ww-file-out'); if (!out) return;
  const seq = ++st.seq; reset(); st.example = example; document.querySelector('#ww-ai-out')?.replaceChildren();
  out.innerHTML = '<p class="muted">Checking the file…</p>';
  const head = await readHead(f); const v = inspectUpload(f, head);
  if (!v.ok) { out.innerHTML = `<p class="err ww-refused"><b>Not opened:</b> ${esc(v.reason)}</p><p class="muted">${esc(v.name)}</p>`; aiButtons(); run(); return; }
  out.innerHTML = `<p class="muted">Reading ${esc(v.name)}…</p>`;
  let buf = await f.arrayBuffer(); if (seq !== st.seq) return;
  st.kind = v.kind === 'image' ? 'photo' : 'sound';
  // 1. clues from the original bytes, as numbers only, by parsers that check every offset
  try {
    if (v.format === 'jpeg') {
      const e = readExif(buf); const pos = cleanPosition(e?.lat, e?.lng);
      if (pos) st.exact = { ...pos, how: 'the GPS position the camera wrote into the photo' };
      st.month = exifMonth(e?.tags?.DateTimeOriginal ?? e?.tags?.DateTime);
      const off = cleanOffset(offsetHours(e?.tags?.OffsetTimeOriginal)); if (off != null) { st.tz = off; st.notes.push(`The camera clock was set to UTC${off >= 0 ? '+' : '−'}${Math.abs(off)}.`); }
      if (e && !pos) st.notes.push('The photo has camera details but no position (often removed when a photo is shared).');
      if (!e) st.notes.push('No camera details in this file: it was probably shared through an app that removes them.');
    } else if (v.kind === 'image') st.notes.push(`${v.format.toUpperCase()} files carry no camera position, so the picture itself is the clue.`);
    else if (v.format === 'mp4') { const loc = mp4Location(buf); const pos = cleanPosition(loc?.lat, loc?.lng); if (pos) st.exact = { ...pos, how: 'the place the phone wrote into the recording' }; }
  } catch { st.notes.push('The file\'s details could not be read, so they were not used.'); }
  // 2. rebuild: only the new copy is used from here on, and the original bytes are let go
  let rebuilt = '';
  try {
    if (st.kind === 'photo') {
      const r = await rebuildImage(f); if (seq !== st.seq) return; st.clean = r.blob;
      // v2.61 a first look at the pixels: an almost plain picture cannot be placed
      try { const bm = await createImageBitmap(r.blob); const cv = new OffscreenCanvas(64, 64); const g = cv.getContext('2d'); g.drawImage(bm, 0, 0, 64, 64); bm.close?.();
        const pc = pictureCheck(g.getImageData(0, 0, 64, 64).data, 64, 64); if (!pc.ok && !st.exact) st.rejected = { reason: pc.reason, by: 'the picture' }; } catch { /* no canvas here: skip the check */ }
      rebuilt = `<figure class="ww-preview"><img alt="The rebuilt photo" src="${esc(URL.createObjectURL(r.blob))}" /><figcaption class="muted">Checked and rebuilt: ${v.format.toUpperCase()} ${kb(f.size)} → clean JPEG ${kb(r.blob.size)}, ${r.w} × ${r.h}, no metadata.</figcaption></figure>`;
    } else {
      const s = await rebuildSound(buf); if (seq !== st.seq) return; st.sound = s;
      st.hum = mainsHum(s.ch0, s.rate);
      // v2.61 silence, a beep or a clip too short says nothing; otherwise what the echoes say about the place
      const sc = soundCheck(s.ch0, s.rate); if (!sc.ok && !st.exact) st.rejected = { reason: sc.reason, by: 'the recording' };
      if (sc.ok) { st.acoustic = acoustics(s.ch0, s.rate); if (st.acoustic.say) st.notes.push(`It sounds like ${st.acoustic.say}${st.acoustic.rt60 != null ? `: echoes die away in about ${st.acoustic.rt60 < 1 ? st.acoustic.rt60.toFixed(2) : st.acoustic.rt60.toFixed(1)} s` : ''}. That tells the kind of place, not where on Earth.`); }
      if (st.hum.hz) st.notes.push(`There is a faint ${st.hum.hz} Hz mains hum (${st.hum.hz === 60 ? 'mostly the Americas, Saudi Arabia, South Korea, Taiwan, the Philippines and western Japan' : 'most of the world outside the Americas'}).`);
      else st.notes.push('No clear mains hum (50 or 60 Hz) in this recording.');
      rebuilt = `<figure class="ww-preview"><audio controls preload="metadata" src="${esc(URL.createObjectURL(s.wav))}"></audio><figcaption class="muted">Checked and rebuilt: ${v.format.toUpperCase()} ${kb(f.size)} → clean WAV of the first ${Math.round(s.seconds)} s${s.full > s.seconds ? ` (of ${Math.round(s.full)} s)` : ''}, no tags.</figcaption></figure>`;
    }
  } catch (e) {
    // Could not be rebuilt: nothing from the file is shown, played or given to the AI. A position or clock offset
    // already read from it as plain numbers is kept (phone videos often carry a sound track this browser cannot decode).
    const keep = st.exact || st.tz != null;
    if (!keep) { reset(); out.innerHTML = `<p class="err ww-refused"><b>Not opened:</b> ${esc(e?.message ?? 'the file could not be rebuilt.')}</p>`; aiButtons(); run(); return; }
    st.clean = null; st.sound = null; st.kind = null;
    rebuilt = `<p class="muted ww-refused">${esc(e?.message ?? 'The file could not be rebuilt.')} Only the ${st.exact ? 'position' : 'camera clock'} read from it is used.</p>`;
  } finally { buf = null; }
  const form = document.querySelector('#ww-form');
  if (form) { if (st.tz != null) form.tz.value = st.tz; if (st.hum?.hz) form.hz.value = String(st.hum.hz); }
  const exNote = example ? `<p class="muted ww-ex-src">Example: ${esc(example.title)} · ${esc(example.author)} · ${esc(example.licence)} · <a href="${esc(example.page)}" target="_blank" rel="noopener">source</a>. ${esc(example.try)}</p>` : '';
  out.innerHTML = `<h4>${esc(v.name)}</h4>${exNote}${rebuilt}${st.exact ? `<p class="intel-verdict"><b>Exact:</b> ${esc(st.exact.how)}.</p>` : ''}${st.notes.map((n) => `<p class="muted">${esc(n)}</p>`).join('')}${example ? `<details class="ww-answer"><summary>Show the answer</summary><p>${esc(example.answer)}</p>${example.at ? `<button class="btn ghost" type="button" data-fly="${+example.at[0]},${+example.at[1]},0.05">Go to the real place</button>` : ''}</details>` : ''}`;
  aiButtons(); run(); out.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); // v2.61 the answer, not the examples, in view
  if (autoAI() && aiOn() && (st.clean || st.sound) && !st.rejected) askAI(st.clean ? 'photo' : 'speech');
}

async function openExample(id) {
  const e = (await examples()).find((r) => r.id === id); const out = document.querySelector('#ww-file-out'); if (!e) return;
  try {
    const r = await fetch(exampleUrl(e.file), { credentials: 'same-origin' }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const blob = await r.blob(); readFile(new File([blob], e.file, { type: blob.type }), e);
  } catch { if (out) out.innerHTML = '<p class="err">This example has not been downloaded on this copy of the site yet (tools/fetch-where-examples.py fetches them).</p>'; }
}

function cluesOf() {
  const f = document.querySelector('#ww-form'); const v = (k) => f?.elements[k]?.value ?? '';
  const text = cleanText(`${v('text')} ${st.aiText}`.trim(), 800);
  const scripts = scriptsOf(text); const lat = latinLangs(text);
  const langs = [v('lang'), ...(st.heard ? [st.heard] : []), ...(!scripts.length && lat[0]?.hits >= 2 ? [lat[0].lang] : [])].filter(Boolean);
  const tz = v('tz') === '' ? null : +v('tz');
  return { drive: v('drive') || undefined, hz: v('hz') ? +v('hz') : undefined, tz: Number.isFinite(tz) ? tz : undefined, scripts, langs: [...new Set(langs)], ai: st.ai ?? undefined, scenes: st.scenes, looks: st.looks, _latin: lat[0] };
}

// fly only when the answer changes, so typing a clue that keeps the same leader does not restart the camera
function flyOnce(key, lat, lng, alt) { if (st.flown === key) return; st.flown = key; x.fly(lat, lng, alt, false); }

async function run() {
  const out = document.querySelector('#ww-out'); if (!out || !x) return;
  const c = await data(); const clues = cluesOf();
  const { ranked, used } = rankCountries(c, clues); const conf = confidence(ranked, used);
  if (st.exact) {
    const { lat, lng } = st.exact;
    out.innerHTML = `<div class="ww-result exact"><p class="ww-conf l3">Exact</p><p>From ${esc(st.exact.how)}: <b>${lat.toFixed(5)}, ${lng.toFixed(5)}</b>.</p>
      <div class="row"><button class="btn" data-fly="${lat},${lng},0.02">Go there</button><button class="btn ghost" data-fly="${lat},${lng},0.0015">Street level</button></div>
      <p class="ww-radius-line"><b>${esc(radiusWords(0.05))}</b> of that point, if the position is genuine: phones record their place to within a few tens of metres in the open.</p>
      <p class="muted">A position in a file can be edited, and some apps add the place you shared from rather than where it was taken.</p></div>`;
    st.radius = { at: [lat, lng], km: 0.05, target: 1, wide: false, kind: 'exact', ev: [] };
    x.clearTool(); x.setPins([{ lat, lng, cls: 'ww' }]); flyOnce(`${lat},${lng}`, lat, lng, 0.05); return;
  }
  if (st.rejected && !st.anyway) {
    out.innerHTML = `<div class="ww-result ww-reject" role="status"><p class="ww-conf l0">Not used</p><p><b>This ${esc(st.rejected.by.replace(/^the /, ''))} has no clue to where on Earth it was made.</b> ${esc(st.rejected.reason)}</p><p class="muted">A file that carries its own position (a phone photo with GPS, a voice memo with a place tag) is never turned away.</p><button class="btn ghost" type="button" data-ww-anyway="1">Use it anyway</button></div>`;
    st.flown = ''; x.clearTool(); return;
  }
  if (!used.length) { out.innerHTML = ''; st.flown = ''; x.clearTool(); return; }
  const why = { drive: 'side of the road', hz: 'mains hum', tz: 'camera clock', script: 'writing', lang: 'language', ai: 'AI', scene: 'sounds', look: 'what the AI saw' };
  const top = ranked.slice(0, 6);
  // the city the photo AI picked, if it is in the leading country
  const place = st.places?.find((p) => p.cc === top[0].cc && p.p / (ranked[0].p || 1) > 0) ?? null;
  const placeShare = place ? (st.places.filter((p) => p.cc === place.cc).reduce((a, p) => a + p.p, 0) || 1) : 1;
  // v2.68 a radius you can defend, with the evidence for and against it (wheremath.js)
  const rad = defensibleRadius(candidateDisks(c, ranked, { place, placeShare: place ? place.p / placeShare : 0, used }));
  const ev = evidence(ranked, used, clues); st.radius = rad ? { ...rad, ev } : null;
  const radHtml = rad ? `<div class="ww-radius"><p class="ww-radius-line">${rad.wide ? `<b>Not yet narrowed to one region</b>: 80 % of the clues’ weight is spread over ${esc(radiusWords(rad.km).replace('within ', ''))} or more. Another clue (a sign, the language, the side of the road) would tighten it.` : `<b>${esc(radiusWords(rad.km)[0].toUpperCase() + radiusWords(rad.km).slice(1))}</b> of ${rad.kind === 'city' ? esc(rad.around) : `the middle of ${esc(rad.around)}`}, on 80 % of the clues’ weight, if the clues you can check yourself are right. The dashed circle on the globe.`}</p>
    <ul class="ww-evidence">${ev.map((e) => `<li class="${e.agrees ? 'for' : 'against'}"><span class="ww-ev-mark" aria-hidden="true">${e.agrees ? '✓' : '✗'}</span><span><b>${esc(e.name)}</b>${e.value ? `: ${esc(e.value)}` : ''} <small>${e.agrees ? 'fits the answer' : 'does not fit the answer'} · ${e.fits === e.of ? 'fits every country' : `fits ${e.fits} of ${e.of} countries`}${e.soft ? ' · a soft clue' : ''}</small></span></li>`).join('')}</ul></div>` : '';
  out.innerHTML = `<div class="ww-result"><p class="ww-conf l${conf.level}">${esc(conf.word)}</p>
    <p><b>${esc(c[top[0].cc].n)}</b> ${pct(top[0].p)}. Clues used: ${[...new Set(used)].map((u) => why[u]).join(', ')}.${clues.scripts.length ? ` Writing seen: ${esc(clues.scripts.join(', '))}.` : ''}${clues._latin && !clues.scripts.length && clues._latin.hits >= 2 ? ` The words read as ${esc(langName(clues._latin.lang))}.` : ''}</p>
    ${place ? `<p class="ww-place">Likeliest city: <b>${esc(place.name)}</b> (${pct(place.p / placeShare)} of the ${esc(c[place.cc].n)} share). <button class="btn ghost" type="button" data-fly="${+place.lat},${+place.lng},0.08">Go to ${esc(place.name)}</button></p>` : ''}
    ${radHtml}
    <ol class="ww-list">${top.map((r) => `<li><button class="ww-row" data-fly="${c[r.cc].p[0]},${c[r.cc].p[1]},1.1"><span class="ww-name">${esc(c[r.cc].n)}</span><span class="ww-bar" style="--p:${Math.max(2, Math.round(r.p * 100))}%"></span><span class="ww-pct">${pct(r.p)}</span></button><small class="muted">${r.why.length ? `fits: ${[...new Set(r.why)].map((w) => why[w]).join(', ')}` : 'fits none of the clues'}</small></li>`).join('')}</ol>
    ${clues.tz != null ? `<p class="muted">The two orange lines mark the longitudes a UTC${clues.tz >= 0 ? '+' : '−'}${Math.abs(clues.tz)} clock roughly covers.</p>` : ''}<p class="muted">An estimate, not a measurement. ${place ? 'The pin marks the likeliest city, not the spot in the photo.' : 'The pin marks the country\'s capital, not the spot in the photo.'}</p></div>`;
  x.clearTool();
  const pins = top.slice(0, 3).map((r, i) => ({ lat: c[r.cc].p[0], lng: c[r.cc].p[1], cls: i ? 'ww dim' : 'ww', tag: `${c[r.cc].n} ${pct(r.p)}` }));
  if (place) pins[0] = { lat: place.lat, lng: place.lng, cls: 'ww', tag: `${place.name} · ${c[top[0].cc].n} ${pct(top[0].p)}` };
  x.setPins(pins);
  // the camera clock's band of longitudes, drawn as two faint meridians so the clue can be seen on the globe
  const paths = clues.tz != null ? offsetBand(clues.tz).map((lng) => ({ pts: Array.from({ length: 61 }, (_, i) => [-75 + i * 2.5, lng, 0.004]), color: '#ff8a65', stroke: 1.4, passive: true })) : [];
  // v2.68 the circle: dashed, round the point the radius is measured from
  if (rad && !rad.wide) paths.push({ pts: smallCircle(rad.at[0], rad.at[1], rad.km / 111.195, 144).map(([a, b]) => [a, b, 0.005]), color: '#5fe3ff', stroke: 1.6, dash: [0.02, 0.012], passive: true });
  if (paths.length) { x.state.tool.paths = paths; x.compose(); }
  if (place) flyOnce(`${place.cc}|${place.name}`, place.lat, place.lng, conf.level >= 2 ? 0.6 : 1.4);
  else flyOnce(top[0].cc, c[top[0].cc].p[0], c[top[0].cc].p[1], conf.level >= 2 ? 1.3 : 2.2);
}

async function askAI(what) {
  const out = document.querySelector('#ww-ai-out'); const btns = [...document.querySelectorAll('[data-ww-ai]')]; if (!out || !st.kind) return;
  const say = (m) => { out.innerHTML = `<p class="muted">${esc(cleanText(m, 200))}</p>`; };
  const seq = st.seq; btns.forEach((b) => { b.disabled = true; });
  try {
    const eng = await aiEngine(); const c = await data();
    if (what === 'photo') {
      if (!st.clean) throw new Error('Choose a photo first.');
      // v2.61 step 0: what kind of picture it is; a screenshot, a page of text or a close-up face says nothing about a place
      if (eng.looks && !st.exact && !st.anyway) {
        const k = pictureKind((await eng.looks(st.clean, [{ key: 'kind', labels: KINDS.map((x) => x[0]) }], say))?.kind); if (seq !== st.seq) return;
        if (k.reject) { st.rejected = { reason: `The AI sees ${k.kind} (${pct(k.p)}), which says nothing about where on Earth it was taken.`, by: 'the picture' }; out.innerHTML = `<p class="muted">Not looked at further: it looks like ${esc(k.kind)}.</p>`; run(); btns.forEach((b) => { b.disabled = false; }); return; }
      }
      const names = Object.fromEntries(Object.entries(c).map(([cc, r]) => [cc, sayName(r.n)]));
      const r = await eng.photo(st.clean, names, say); if (seq !== st.seq) return;
      const shares = r?.shares ?? r ?? {}; st.ai = shares;
      const best = Object.entries(shares).sort((a, b) => b[1] - a[1]);
      // step 2: cities of the three likeliest countries (country share × city share)
      st.places = null;
      if (eng.places && best.length) {
        const cands = cityCandidates(await cities(), best.slice(0, 3).map(([cc]) => cc), names);
        if (cands.length) { const cs = await eng.places(st.clean, cands, say); if (seq !== st.seq) return; st.places = rankPlaces(shares, cs ?? {}, cands); }
      }
      // v2.60 step 3: the clues a person would look for, from the same model
      st.looks = []; st.seen = [];
      if (eng.looks) { const g = await eng.looks(st.clean, LOOKS.map((l) => ({ key: l.key, labels: l.labels.map((x) => x[0]) })), say); if (seq !== st.seq) return; Object.assign(st, lookClues(g, c, st.month)); }
      const model = r?.model?.name ? `${r.model.name}'s` : 'The picture model\'s';
      out.innerHTML = `<p>${esc(model)} best matches: ${best.slice(0, 3).map(([cc, p]) => `<b>${esc(c[cc]?.n ?? cc)}</b> ${pct(p)}`).join(', ')}.${st.places?.[0] ? ` Likeliest city: <b>${esc(st.places[0].name)}</b>.` : ''}</p>${st.seen.length ? `<p class="ww-seen">It also saw: ${st.seen.map((h) => `<span class="ww-chip${st.looks.some((l) => l.say === h.say) ? ' used' : ''}">${esc(h.say)} ${pct(h.p)}</span>`).join(' ')}</p>${st.looks.length ? `<p class="muted">${st.looks.map((l) => `${esc(l.say[0].toUpperCase() + l.say.slice(1))} points to ${esc(l.note)}`).join('; ')}: added as soft clues.</p>` : ''}` : ''}<p class="muted">It judges what places look like (roads, signs, plants, buildings, light), so it is one more clue alongside yours.</p>`;
    } else if (what === 'speech') {
      if (!st.sound) throw new Error('Choose a recording first.');
      const r = await eng.speech(st.sound.pcm16k, say); if (seq !== st.seq) return;
      st.aiText = cleanText(r?.text ?? ''); st.heard = r?.lang && (r.langP ?? 1) >= 0.5 ? whisperLang(r.lang) : '';
      const langs = (r?.langs ?? []).filter((l) => l[1] >= 0.05).map(([k, p]) => `${esc(langName(whisperLang(k)))} ${pct(p)}`).join(', ');
      out.innerHTML = `${langs ? `<p>Language: ${langs}.${st.heard ? '' : ' Not sure enough to use as a clue.'}</p>` : ''}${st.aiText ? `<p>Heard: “${esc(st.aiText.slice(0, 400))}${st.aiText.length > 400 ? '…' : ''}”</p><p class="muted">The language and any words go into the clues.</p>` : '<p class="muted">No speech was heard.</p>'}`;
    } else if (what === 'sounds') {
      if (!st.sound) throw new Error('Choose a recording first.');
      const scores = await eng.sounds(st.sound.pcm48k, SCENES.map((s) => s.label), say); if (seq !== st.seq) return;
      const { heard, scenes, reject } = sceneClues(scores, c); st.scenes = scenes;
      if (reject && !st.exact && !st.anyway) st.rejected = { reason: `The AI hears ${reject.say} (${pct(reject.p)}), which says nothing about where it was recorded.`, by: 'the recording' };
      out.innerHTML = `<p>Heard: ${heard.length ? heard.map((h) => `${esc(h.say)} ${pct(h.p)}`).join(', ') : 'nothing it recognises clearly'}.</p>${scenes.length ? `<p class="muted">${scenes.map((s) => `${esc(s.say[0].toUpperCase() + s.say.slice(1))} points to ${esc(s.note)}`).join('; ')}: added as a soft clue.</p>` : '<p class="muted">None of these sounds points to one part of the world, so the ranking is unchanged.</p>'}`;
    }
    run();
  } catch (e) { out.innerHTML = `<p class="err">${esc(cleanText(e?.message ?? 'The AI did not run.', 300))}</p>`; }
  btns.forEach((b) => { b.disabled = false; });
}

const AUTO = 'global-intelligence-atlas-where-auto';
function autoAI() { try { return localStorage.getItem(AUTO) === 'on'; } catch { return false; } }
document.addEventListener('change', (e) => {
  if (e.target.id === 'ww-auto') { try { localStorage.setItem(AUTO, e.target.checked ? 'on' : 'off'); } catch { /* private mode */ } if (e.target.checked && (st.clean || st.sound) && !st.ai && !st.heard) askAI(st.clean ? 'photo' : 'speech'); return; }
  if (e.target.id === 'ww-file' && e.target.files?.[0]) { readFile(e.target.files[0]); e.target.value = ''; }
  else if (e.target.closest?.('#ww-form')) run();
});
document.addEventListener('input', (e) => { if (e.target.closest?.('#ww-form') && e.target.tagName === 'INPUT') { clearTimeout(run.t); run.t = setTimeout(run, 350); } });
document.addEventListener('submit', (e) => { if (e.target.id === 'ww-form') { e.preventDefault(); run(); } });
document.addEventListener('click', (e) => {
  const ai = e.target.closest?.('[data-ww-ai]'); if (ai) { askAI(ai.dataset.wwAi); return; }
  const ex = e.target.closest?.('[data-ww-example]'); if (ex) openExample(ex.dataset.wwExample);
  if (e.target.closest?.('[data-ww-anyway]')) { st.anyway = true; run(); }
});
document.addEventListener('dragover', (e) => { const d = e.target.closest?.('#ww-drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', (e) => { e.target.closest?.('#ww-drop')?.classList.remove('over'); });
document.addEventListener('drop', (e) => { const d = e.target.closest?.('#ww-drop'); if (!d) return; e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files?.[0]; if (f) readFile(f); });
/** v2.60 Open the panel with a file already in it (dropped or pasted on the globe, or handed over by the home page). */
export async function openWhereWithFile(api, f) { await openWhereWas(api); return readFile(f); }
/** v2.60 Open the panel on one of the examples (?where=lisbon). */
export async function openWhereExample(api, id) { await openWhereWas(api); return openExample(id); }
/** v2.60 Is this a file "Where was this?" can read (a picture, a sound or a phone video)? By its declared type only: upload-guard.js checks the real bytes. */
export const whereFile = (f) => !!f && (/^(image|audio)\/|^video\/(mp4|quicktime|webm)$/.test(f.type || '') || /\.(jpe?g|png|webp|gif|heic|heif|m4a|mp3|wav|ogg|oga|opus|flac|mp4|mov|webm)$/i.test(f.name ?? ''));
/** For tests: read a file as if dropped. */
export const whereWas = { readFile, run, openExample, state: st };
