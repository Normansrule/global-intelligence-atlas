// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas — v2.64 the machines themselves. For NASA's rovers, landers, probes, telescopes and Earth
// satellites: NASA's own full rendering of the spacecraft, its 3D model to turn round (from NASA's 3D Resources, free
// and without copyright, compressed by tools/build-space-models.sh), what carried it there, and real photographs from
// NASA's Image and Video Library in three rows: the real machine being built and launched, the ride there, and what
// it saw (the pictures it took). The photo rows are searched when the card opens (images-api.nasa.gov, no key); when
// that does not answer, Wikimedia Commons is searched instead (it holds NASA's public-domain pictures too).
// Each photo links to its NASA page. Pure helpers are exported for the tests.
import { commonsSearchUrl, parseCommons, httpsOnly } from './photos.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BASE = new URL('../models/space/', import.meta.url);
const IMG = new URL('../img/space/', import.meta.url);

/**
 * Each machine: name, what it is (kind), where (body), model (3D file, when NASA publishes one as glTF), its size for
 * the scale line (size, metres, longest side as built), the ride there (ride: [[part, what it did]]), and the three
 * photo searches (q: real machine, trip: getting there, saw: its own pictures). match finds it by a name on a card.
 */
export const HARDWARE = {
  perseverance: { name: 'Perseverance rover', kind: 'Mars rover', body: 'mars', model: 'perseverance', size: 3.0, match: /perseverance|mars 2020/i,
    ride: [['Atlas V 541 rocket', 'Lifted it from Cape Canaveral on 30 July 2020'], ['Cruise stage', 'Flew it 470 million km to Mars in 203 days, steering with small thrusters'], ['Aeroshell and heat shield', 'Took the heat of entry, up to about 1,300 °C'], ['Parachute', '21.5 m across, opened at nearly twice the speed of sound'], ['Sky crane', 'A rocket-powered platform that lowered the rover on cables, then flew away'], ['Ingenuity', 'The helicopter that rode under its belly']],
    q: 'Perseverance rover assembly', trip: 'Mars 2020 launch Atlas V', saw: 'Perseverance Mastcam-Z' },
  ingenuity: { name: 'Ingenuity Mars helicopter', kind: 'Mars helicopter', body: 'mars', model: 'ingenuity', size: 1.2, match: /ingenuity/i,
    ride: [['Perseverance', 'Rode folded under the rover’s belly and was set down on 3 April 2021']],
    q: 'Ingenuity Mars helicopter', trip: 'Ingenuity Perseverance belly', saw: 'Ingenuity color camera' },
  curiosity: { name: 'Curiosity rover', kind: 'Mars rover', body: 'mars', model: null, size: 2.9, match: /curiosity|\bmsl\b|mars science laboratory/i,
    ride: [['Atlas V 541 rocket', 'Launched from Cape Canaveral on 26 November 2011'], ['Cruise stage', 'Eight and a half months to Mars'], ['Aeroshell and heat shield', 'The largest heat shield flown to another planet at the time, 4.5 m across'], ['Sky crane', 'The first sky crane landing, on 6 August 2012']],
    q: 'Curiosity rover assembly', trip: 'Mars Science Laboratory launch Atlas V', saw: 'Curiosity Mastcam Mount Sharp' },
  insight: { name: 'InSight lander', kind: 'Mars lander', body: 'mars', model: 'insight', size: 6.0, match: /insight/i,
    ride: [['Atlas V 401 rocket', 'The first interplanetary launch from the US west coast, Vandenberg, 5 May 2018'], ['MarCO cubesats', 'Two briefcase-sized spacecraft that flew along and relayed its landing live'], ['Aeroshell, parachute and retro-rockets', 'Landed it on three legs on 26 November 2018']],
    q: 'InSight lander', trip: 'InSight launch Atlas V Vandenberg', saw: 'InSight lander seismometer Mars image' },
  mer: { name: 'Spirit and Opportunity rovers', kind: 'Mars rovers', body: 'mars', model: null, size: 1.6, match: /spirit|opportunity|mars exploration rover/i,
    ride: [['Delta II rockets', 'Two launches from Cape Canaveral, June and July 2003'], ['Airbags', 'They bounced across the ground inside a ball of airbags, then rolled to a stop']],
    q: 'Mars Exploration Rover assembly', trip: 'Mars Exploration Rover launch Delta II', saw: 'Opportunity rover Pancam' },
  viking: { name: 'Viking lander', kind: 'Mars lander', body: 'mars', model: 'viking', size: 3.0, match: /viking/i,
    ride: [['Titan IIIE / Centaur rocket', 'Viking 1 and 2 launched from Cape Canaveral in August and September 1975'], ['Viking orbiter', 'Each lander rode on an orbiter, which picked the landing site from orbit'], ['Aeroshell, parachute and retro-rockets', 'The first successful landings on Mars, 1976']],
    q: 'Viking lander', trip: 'Viking launch Titan Centaur', saw: 'Viking lander Mars surface' },
  mro: { name: 'Mars Reconnaissance Orbiter', kind: 'Mars orbiter', body: 'mars', model: 'mro', size: 13.6, match: /mars reconnaissance orbiter|\bmro\b/i,
    ride: [['Atlas V 401 rocket', 'Launched from Cape Canaveral on 12 August 2005'], ['Aerobraking', 'Dipped into the top of Mars’s air about 400 times to shrink its orbit']],
    q: 'Mars Reconnaissance Orbiter', trip: 'Mars Reconnaissance Orbiter launch', saw: 'HiRISE' },
  'apollo-lm': { name: 'Apollo Lunar Module', kind: 'Moon lander', body: 'moon', model: 'apollo-lm', size: 9.4, match: /apollo (1[1-7])|lunar module/i,
    ride: [['Saturn V rocket', '111 m tall, the most powerful rocket flown until 2022'], ['Command and Service Module', 'Carried the crew to the Moon and back; one astronaut stayed in it in orbit'], ['Lunar Module', 'Its descent stage stayed on the Moon as the launch pad for the ascent stage']],
    q: 'Apollo lunar module', trip: 'Apollo Saturn V launch', saw: 'Apollo lunar surface Hasselblad' },
  lro: { name: 'Lunar Reconnaissance Orbiter', kind: 'Moon orbiter', body: 'moon', model: 'lro', size: 3.9, match: /lunar reconnaissance orbiter|\blro\b/i,
    ride: [['Atlas V 401 rocket', 'Launched with LCROSS on 18 June 2009']],
    q: 'Lunar Reconnaissance Orbiter', trip: 'LRO LCROSS launch Atlas V', saw: 'LROC Apollo landing site' },
  juno: { name: 'Juno', kind: 'Jupiter orbiter', body: 'jupiter', model: 'juno', size: 20.1, match: /\bjuno\b/i,
    ride: [['Atlas V 551 rocket', 'Launched on 5 August 2011'], ['Earth flyby', 'Swung past Earth in October 2013 to pick up speed'], ['Three solar wings', 'The farthest-out spacecraft powered by sunlight when it arrived']],
    q: 'Juno spacecraft', trip: 'Juno launch Atlas V', saw: 'JunoCam Jupiter' },
  cassini: { name: 'Cassini–Huygens', kind: 'Saturn orbiter', body: 'saturn', model: 'cassini', size: 6.8, match: /cassini|huygens/i,
    ride: [['Titan IVB / Centaur rocket', 'Launched on 15 October 1997'], ['Four gravity assists', 'Venus twice, Earth and Jupiter, almost 7 years to Saturn'], ['Huygens probe', 'Rode along and parachuted onto Titan in January 2005']],
    q: 'Cassini spacecraft', trip: 'Cassini launch Titan IV', saw: 'Cassini Saturn rings' },
  voyager: { name: 'Voyager', kind: 'Probe beyond the planets', body: 'system', model: 'voyager', size: 3.7, match: /voyager/i,
    ride: [['Titan IIIE / Centaur rocket', 'Voyager 2 launched on 20 August 1977, Voyager 1 on 5 September'], ['Golden Record', 'A gold-plated disc of sounds and pictures from Earth'], ['Plutonium power', 'Radioisotope generators: sunlight is far too weak out there']],
    q: 'Voyager spacecraft', trip: 'Voyager launch Titan Centaur', saw: 'Voyager Jupiter Saturn image' },
  parker: { name: 'Parker Solar Probe', kind: 'Sun probe', body: 'sun', model: 'parker', size: 3.0, match: /parker/i,
    ride: [['Delta IV Heavy rocket', 'Launched on 12 August 2018'], ['Heat shield', '11.4 cm of carbon foam: about 1,400 °C on the front, about 30 °C behind'], ['Venus flybys', 'Seven passes to fall closer to the Sun']],
    q: 'Parker Solar Probe', trip: 'Parker Solar Probe launch Delta IV Heavy', saw: 'Parker Solar Probe WISPR' },
  dawn: { name: 'Dawn', kind: 'Asteroid belt probe', body: 'ceres', model: 'dawn', size: 19.7, match: /\bdawn\b/i,
    ride: [['Delta II rocket', 'Launched on 27 September 2007'], ['Ion engines', 'Pushed by xenon ions; the first spacecraft to orbit two other worlds, Vesta and Ceres']],
    q: 'Dawn spacecraft', trip: 'Dawn launch Delta II', saw: 'Dawn Ceres' },
  'osiris-rex': { name: 'OSIRIS-REx', kind: 'Asteroid sample return', body: 'bennu', model: 'osiris-rex', size: 6.2, match: /osiris/i,
    ride: [['Atlas V 411 rocket', 'Launched on 8 September 2016'], ['Sampling arm', 'Touched Bennu for six seconds in October 2020'], ['Sample capsule', 'Landed in Utah on 24 September 2023 with 121.6 g of asteroid']],
    q: 'OSIRIS-REx spacecraft', trip: 'OSIRIS-REx launch', saw: 'OSIRIS-REx Bennu' },
  hubble: { name: 'Hubble Space Telescope', kind: 'Space telescope', body: 'earth', model: 'hubble', size: 13.2, match: /hubble|^hst$/i,
    ride: [['Space Shuttle Discovery', 'Carried to orbit on STS-31, 24 April 1990'], ['Five servicing missions', 'Astronauts fixed its mirror’s flaw in 1993 and upgraded it four more times']],
    q: 'Hubble Space Telescope', trip: 'Hubble STS-31 Discovery deploy', saw: 'Hubble image galaxy' },
  jwst: { name: 'James Webb Space Telescope', kind: 'Space telescope', body: 'l2', model: 'jwst', size: 21.2, match: /webb|jwst/i,
    ride: [['Ariane 5 rocket', 'Launched from Kourou, French Guiana, on 25 December 2021'], ['Folded up', 'Its mirror and tennis-court-sized sunshield unfolded on the way to L2']],
    q: 'James Webb Space Telescope', trip: 'Webb Ariane 5 launch', saw: 'Webb image' },
  landsat8: { name: 'Landsat 8', kind: 'Earth-watching satellite', body: 'earth', model: 'landsat8', size: 9.9, match: /landsat ?8/i,
    ride: [['Atlas V 401 rocket', 'Launched from Vandenberg on 11 February 2013']],
    q: 'Landsat 8 satellite', trip: 'Landsat 8 launch', saw: 'Landsat 8 image' },
  terra: { name: 'Terra', kind: 'Earth-watching satellite', body: 'earth', model: null, size: 6.8, match: /^terra\b/i,
    ride: [['Atlas IIAS rocket', 'Launched from Vandenberg on 18 December 1999']],
    q: 'Terra satellite', trip: 'Terra launch Atlas', saw: 'MODIS Terra' },
  aqua: { name: 'Aqua', kind: 'Earth-watching satellite', body: 'earth', model: 'aqua', size: 16.7, match: /^aqua\b/i,
    ride: [['Delta II rocket', 'Launched from Vandenberg on 4 May 2002']],
    q: 'Aqua satellite', trip: 'Aqua launch Delta II', saw: 'MODIS Aqua' },
  tdrs: { name: 'Tracking and Data Relay Satellite', kind: 'Relay satellite', body: 'earth', model: 'tdrs', size: 17.4, match: /\btdrs\b/i,
    ride: [['Space Shuttle, then Atlas rockets', 'Each one relays the International Space Station’s and Hubble’s data to the ground']],
    q: 'TDRS satellite', trip: 'TDRS launch', saw: 'TDRS' },
};
export const HW_IDS = Object.keys(HARDWARE);
/** Which machines are at (or came from) each world, for its page. */
export const AT = Object.fromEntries(['mars', 'moon', 'jupiter', 'saturn', 'sun', 'ceres', 'vesta', 'bennu', 'earth', 'system'].map((b) => [b, HW_IDS.filter((k) => HARDWARE[k].body === b || (b === 'vesta' && k === 'dawn'))]));

/** The machine a card's name is about, or null ('Perseverance rover', 'HST', 'Apollo 15'). */
export function hwFor(name) {
  const s = String(name ?? ''); if (!s) return null;
  return HW_IDS.find((k) => HARDWARE[k].match.test(s)) ?? null;
}
export const modelUrl = (k) => (HARDWARE[k]?.model ? new URL(`${HARDWARE[k].model}.glb`, BASE).href : null);
export const renderUrl = (k) => (HARDWARE[k] ? new URL(`${k}.jpg`, IMG).href : null);
export const nasaSearchUrl = (q, n = 6) => `https://images-api.nasa.gov/search?media_type=image&page_size=${n}&q=${encodeURIComponent(q)}`;

/** NASA Image and Video Library answer → photos [{src, page, by, licence, title}] (images only, https only). */
export function parseNasa(j, max = 4) {
  const out = [];
  for (const it of j?.collection?.items ?? []) {
    const d = it?.data?.[0]; const src = httpsOnly(it?.links?.find?.((l) => l?.render === 'image' || /\.(jpe?g|png)$/i.test(l?.href ?? ''))?.href);
    if (!d || !src || d.media_type !== 'image' || !/^[\w.-]+$/.test(String(d.nasa_id ?? ''))) continue;
    out.push({ src, page: `https://images.nasa.gov/details/${d.nasa_id}`, title: String(d.title ?? '').slice(0, 120), by: String(d.photographer || d.secondary_creator || (d.center ? `NASA ${d.center}` : 'NASA')).slice(0, 80), licence: 'NASA', date: String(d.date_created ?? '').slice(0, 10) });
    if (out.length >= max) break;
  }
  return out;
}

const ROWS = [['q', 'The real machine', 'built, tested and flown'], ['trip', 'Getting there', 'the rocket and the ride'], ['saw', 'What it saw', 'pictures it took']];
/** The card section for one machine: NASA's rendering, a button to turn its 3D model, the ride there, three photo rows. */
export function hwSection(k, { open = true } = {}) {
  const h = HARDWARE[k]; if (!h) return '';
  const ride = h.ride.map(([p, w]) => `<li><b>${esc(p)}</b> ${esc(w)}</li>`).join('');
  return `<details class="qd-sec hw" data-hw-sec="${k}"${open ? ' open' : ''}><summary><span>The machine</span><small>${esc(h.kind)}</small></summary><div>
    <figure class="hw-hero"><div class="hw-stage" data-hw-stage="${k}"><img src="${esc(renderUrl(k))}" alt="NASA’s rendering of ${esc(h.name)}" loading="eager" decoding="async" data-fallback="figure" /></div>
      <figcaption>${esc(h.name)}, NASA’s own full rendering${h.size ? ` · about ${h.size} m across as built` : ''} · NASA 3D Resources (no copyright)${h.model ? ` <button type="button" class="btn ghost hw-turn" data-hw-3d="${k}">Turn it in 3D</button>` : ''}</figcaption></figure>
    <h4 class="hw-h">How it got there</h4><ol class="hw-ride">${ride}</ol>
    ${ROWS.map(([f, t, s]) => `<h4 class="hw-h">${t} <small>${s}</small></h4><div class="hw-photos" data-hw-q="${esc(h[f])}" data-hw-row="${f}"><p class="muted small">Looking in NASA’s picture library…</p></div>`).join('')}
    <p class="muted small">Photos: NASA Image and Video Library (images.nasa.gov); NASA pictures are not copyrighted in the United States. Each one links to its page.</p>
  </div></details>`;
}
/** A list of a world's machines, as buttons that open each one's card. */
export function hwListSection(body) {
  const ks = AT[body] ?? []; if (!ks.length) return '';
  return `<details class="qd-sec"><summary><span>NASA’s machines here</span><small>${ks.length}</small></summary><div><p>The rovers, landers and spacecraft, as NASA renders them, with the rockets that took them and the real pictures they sent back.</p>
    <div class="hw-list">${ks.map((k) => `<button type="button" class="hw-chip" data-hw="${k}"><img src="${esc(renderUrl(k))}" alt="" loading="lazy" data-fallback="hide" /><span>${esc(HARDWARE[k].name)}</span></button>`).join('')}</div></div></details>`;
}
/** A strip of photos (each linked to its NASA page) for one row. */
export function stripHtml(ps, cap) {
  if (!ps.length) return '<p class="muted small">No pictures found for this right now.</p>';
  return `<div class="hw-strip">${ps.map((p) => `<a href="${esc(p.page)}" target="_blank" rel="noopener" title="${esc(p.title)}${p.date ? ` (${esc(p.date)})` : ''}"><img src="${esc(p.src)}" alt="${esc(p.title || cap)}" loading="lazy" data-fallback="hide" /><span>${esc(p.title || cap)}</span><small>${esc(p.by)}</small></a>`).join('')}</div>`;
}

/** Fill every photo row inside root that has not been filled: NASA's library first, then Wikimedia Commons. */
export async function fillHw(root, { fetchJson = (u) => fetch(u, { signal: AbortSignal.timeout?.(9000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))) } = {}) {
  const rows = [...(root?.querySelectorAll?.('[data-hw-q]:not([data-hw-done])') ?? [])];
  await Promise.all(rows.map(async (el) => {
    el.setAttribute('data-hw-done', '1'); const q = el.dataset.hwQ; let ps = []; let from = 'nasa';
    try { ps = parseNasa(await fetchJson(nasaSearchUrl(q))); } catch { /* try Commons */ }
    if (!ps.length) { from = 'commons'; try { ps = parseCommons(await fetchJson(commonsSearchUrl(`${q} NASA`)), 4).map((p) => ({ ...p, title: p.title ?? q })); } catch { /* none */ } }
    el.dataset.hwFrom = ps.length ? from : 'none'; el.innerHTML = stripHtml(ps, q);
  }));
  return rows.length;
}

/** Turn a machine's 3D model in its card: loaded on the first click (GLTF + the JavaScript Draco decoder, no WebAssembly). */
let libs = null;
async function loadLibs() {
  libs ??= Promise.all([import('../vendor/vendor.min.mjs'), import('../vendor/tiles.min.mjs')]).then(([v, t]) => {
    const loader = new t.GLTFLoader(); const draco = new t.DRACOLoader().setDecoderPath(new URL('../vendor/draco/', import.meta.url).href).setDecoderConfig({ type: 'js' });
    loader.setDRACOLoader(draco); return { THREE: v.THREE, loader };
  }).catch((e) => { libs = null; throw e; });
  return libs;
}
export async function show3d(k, stage, { reduceMotion = false } = {}) {
  const url = modelUrl(k); if (!url || !stage) return null;
  stage.classList.add('busy');
  const { THREE, loader } = await loadLibs(); const gltf = await loader.loadAsync(url);
  const W = Math.max(240, stage.clientWidth || 320); const H = Math.round(W * 0.62);
  const canvas = document.createElement('canvas'); canvas.className = 'hw-canvas'; canvas.setAttribute('aria-label', `${HARDWARE[k].name} in 3D: drag to turn it`);
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(W, H, false);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3226, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(3, 5, 4); scene.add(sun);
  const obj = gltf.scene; const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
  obj.position.sub(c); const g = new THREE.Group(); g.add(obj); scene.add(g);
  const rad = Math.max(size.x, size.y, size.z) * 0.62 || 1; const cam = new THREE.PerspectiveCamera(35, W / H, rad / 100, rad * 100);
  let yaw = 0.7; let pitch = 0.32; let drag = null; let raf = 0; let meshes = 0; obj.traverse((o) => { if (o.isMesh) meshes++; });
  const place = () => { cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(rad * 3.1); cam.lookAt(0, 0, 0); };
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] - (e.clientX - drag[0]) * 0.01; pitch = Math.max(-1.3, Math.min(1.3, drag[3] + (e.clientY - drag[1]) * 0.01)); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  stage.replaceChildren(canvas); stage.classList.remove('busy');
  const tick = () => { if (!canvas.isConnected) { r.dispose(); r.forceContextLoss?.(); return; } if (!drag && !reduceMotion) yaw += 0.004; place(); r.render(scene, cam); raf = requestAnimationFrame(tick); };
  tick();
  stage.dataset.hw3d = 'on'; return { meshes, size: [size.x, size.y, size.z], stop: () => cancelAnimationFrame(raf) };
}

/** Wire the buttons once: "Turn it in 3D" and the machine chips (which open the machine's own card). */
export function installNasaMedia({ openNotes, reduceMotion = false } = {}) {
  const last = { k: null, model: null, err: '' };
  function card(k) {
    const h = HARDWARE[k]; if (!h) return;
    openNotes?.('Space', `<h3 class="withglyph"><span class="space-glyph" style="--c:#ffd27a">⚙</span><span>${esc(h.name)}</span></h3><p class="sub">${esc(h.kind)} · NASA</p>${hwSection(k)}`, `space:hw:${k}`);
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-hw-3d]');
    if (t) { const k = t.getAttribute('data-hw-3d'); const stage = t.closest('.hw-hero')?.querySelector('.hw-stage'); t.disabled = true; t.textContent = 'Loading the 3D model…';
      show3d(k, stage, { reduceMotion }).then((m) => { if (!m) throw new Error('no 3D model for ' + k); last.k = k; last.model = m; t.textContent = 'Drag to turn it'; }).catch((err) => { last.err = String(err?.message ?? err); t.disabled = false; t.textContent = 'The 3D model did not load; try again'; stage?.classList.remove('busy'); });
      return; }
    const c = e.target.closest?.('[data-hw]'); if (c) card(c.dataset.hw);
  });
  return { card, fill: (root) => fillHw(root), stats: () => ({ ...last, model: last.model ? { meshes: last.model.meshes, size: last.model.size } : null }) };
}
