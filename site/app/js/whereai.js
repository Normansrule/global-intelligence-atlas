// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.54: the AI behind "Where was this?", on the web page and in the desktop app alike.
// Nothing runs until you press a button. The models then download once from Hugging Face (pinned to exact versions)
// into this browser's cache and run on this computer, on the graphics card (WebGPU) when there is one; the photo or
// recording itself never leaves the computer. Only the rebuilt, metadata-free copy made by sanitise.js is given to them.
//   Photo:  StreetCLIP (Haas, Alberti & Skreta, 2023), a CLIP model trained on 1.1 million street-level photos to
//           tell countries and cities apart, when the graphics card can run it; otherwise OpenAI's CLIP ViT-B/32
//           (Radford et al., 2021). Step 1 shares out the country; step 2 compares the likeliest countries' cities;
//           v2.60 step 3 looks for clues a person would (the side of the road, the writing on signs, snow, palms, desert).
//   Speech: Whisper (Radford et al., 2023) first works out which language is spoken (the same first step OpenAI's
//           detect_language takes), then writes the words down in that language.
//   Sounds: CLAP (Wu et al., 2023) compares the recording with descriptions of sounds (a call to prayer, rainforest,
//           traffic…); a few of them point to parts of the world (wheremath.js SCENES).
// The runtime is Transformers.js 4.3.2 (Apache-2.0), vendored in app/vendor/transformers. Its WebAssembly engine
// (27 MB, the "asyncify" build that this version of Transformers.js loads for both WebGPU and plain WebAssembly) is
// fetched from a pinned onnxruntime-web release and checked against its SHA-256 before it is used.

const VENDOR = new URL('../vendor/transformers/', import.meta.url);
const ORT = '1.31.0-dev.20260914-8d85527a0';
const WASM_FILE = 'ort-wasm-simd-threaded.asyncify.wasm';
const WASM_URLS = [`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT}/dist/${WASM_FILE}`, `https://unpkg.com/onnxruntime-web@${ORT}/dist/${WASM_FILE}`];
export const WASM_SHA256 = '49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082';
// Models, each pinned to a commit so what downloads is what was tested (2 December 2026).
export const MODELS = {
  street: { id: 'onnx-community/StreetCLIP-ONNX', rev: '74e0446086f4821fcbf29f66b5cbb5c0efad5d44', mb: 300, dtype: 'q4f16', name: 'StreetCLIP', licence: 'CC BY-NC 4.0 (non-commercial use)', template: 'A Street View photo in {}.' },
  clip: { id: 'Xenova/clip-vit-base-patch32', rev: '6b7c523703ae26e39be4b03774966f8571c7f523', mb: 155, dtype: 'q8', name: 'CLIP ViT-B/32', licence: 'MIT', template: 'a photo taken in {}.' },
  // Whisper base, not tiny: in tests tiny wrote Malayalam speech down as Japanese-looking noise; base got it right.
  // The encoder stays at full precision (the 8-bit one loses too much), the decoder is 8-bit.
  speech: { id: 'onnx-community/whisper-base', rev: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c', mb: 140, dtype: { encoder_model: 'fp32', decoder_model_merged: 'q8' }, name: 'Whisper base', licence: 'MIT (weights), Apache-2.0 (ONNX conversion)' },
  sounds: { id: 'Xenova/clap-htsat-unfused', rev: 'c28f2883575e590e04d3146ff0713c2448d691ba', mb: 160, dtype: 'q8', name: 'CLAP', licence: 'Apache-2.0' },
};

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
let lib = null; let gpu = null;

/** What this computer can run: WebGPU with 16-bit floats lets the larger, better photo model run at a usable speed. */
export async function capability() {
  if (gpu) return gpu;
  gpu = { webgpu: false, f16: false };
  try { const a = await navigator.gpu?.requestAdapter?.(); if (a) gpu = { webgpu: true, f16: a.features?.has?.('shader-f16') === true }; } catch { /* no WebGPU */ }
  return gpu;
}
export async function photoModel() { const c = await capability(); return c.webgpu && c.f16 ? MODELS.street : MODELS.clip; }

async function load(progress) {
  if (lib) return lib;
  progress?.('Loading the AI engine…');
  const m = await import(new URL('transformers.min.js', VENDOR).href);
  let buf = null; let last = '';
  for (const url of WASM_URLS) {
    try {
      const r = await fetch(url, { credentials: 'omit', cache: 'force-cache' }); if (!r.ok) { last = `HTTP ${r.status}`; continue; }
      const b = await r.arrayBuffer();
      if (hex(await crypto.subtle.digest('SHA-256', b)) === WASM_SHA256) { buf = b; break; }
      last = 'it did not match the expected file';
    } catch (e) { last = e?.message ?? 'no connection'; }
  }
  if (!buf) throw new Error(`The AI engine could not be downloaded safely (${last}), so nothing was run.`);
  const onnx = m.env.backends.onnx;
  onnx.wasm.wasmPaths = { mjs: new URL('ort-wasm-simd-threaded.asyncify.mjs', VENDOR).href, wasm: URL.createObjectURL(new Blob([buf], { type: 'application/wasm' })) };
  onnx.wasm.numThreads = 1; // no cross-origin isolation on GitHub Pages or in the app window, so one thread
  onnx.wasm.proxy = false;
  m.env.allowLocalModels = false; m.env.allowRemoteModels = true; m.env.useBrowserCache = true;
  lib = m; return m;
}
const say = (progress, md) => (e) => { if (e?.status === 'progress' && e.total) progress?.(`Downloading ${md.name}: ${Math.round((e.loaded / e.total) * 100)} % of about ${md.mb} MB (once)`); };
const pipes = {};
async function pipe(key, task, progress) {
  if (pipes[key]) return pipes[key];
  const m = await load(progress); const md = MODELS[key]; const c = await capability();
  progress?.(`Getting ${md.name} ready (about ${md.mb} MB, downloaded once)…`);
  const device = key === 'street' || (key === 'clip' && c.webgpu) ? 'webgpu' : 'wasm';
  pipes[key] = await m.pipeline(task, md.id, { revision: md.rev, dtype: md.dtype, device, progress_callback: say(progress, md) });
  return pipes[key];
}
const toShares = (out, keyOf) => { const r = {}; for (const o of out) { const k = keyOf(o.label); if (k != null) r[k] = (r[k] ?? 0) + o.score; } return r; };

/** Step 1. Clean photo (Blob) → { shares: { cc: p }, model } over the given countries ({ cc: name }). */
async function photo(blob, names, progress) {
  const md = await photoModel(); const clf = await pipe(md === MODELS.street ? 'street' : 'clip', 'zero-shot-image-classification', progress);
  progress?.(`${md.name} is looking at the photo…`);
  const ccs = Object.keys(names); const labels = ccs.map((cc) => names[cc]); const by = new Map(labels.map((l, i) => [l, ccs[i]]));
  const url = URL.createObjectURL(blob);
  try { return { shares: toShares(await clf(url, labels, { hypothesis_template: md.template }), (l) => by.get(l)), model: md }; } finally { URL.revokeObjectURL(url); }
}
/** Step 2. Clean photo + candidate places [{ key, label }] ("Osaka, Japan") → { key: p } (shares within the list). */
async function places(blob, cands, progress) {
  const md = await photoModel(); const clf = await pipe(md === MODELS.street ? 'street' : 'clip', 'zero-shot-image-classification', progress);
  progress?.('Comparing the photo with the likeliest cities…');
  const by = new Map(cands.map((c) => [c.label, c.key])); const url = URL.createObjectURL(blob);
  try { return toShares(await clf(url, cands.map((c) => c.label), { hypothesis_template: md.template }), (l) => by.get(l)); } finally { URL.revokeObjectURL(url); }
}

/** v2.60 Clean photo + groups [{ key, labels: [text] }] → { key: [{ label, p }] }: what the photo model sees (the side
 *  of the road, a script on a sign, snow or palms), each group shared out on its own. Same model, already downloaded. */
async function looks(blob, groups, progress) {
  const md = await photoModel(); const clf = await pipe(md === MODELS.street ? 'street' : 'clip', 'zero-shot-image-classification', progress);
  progress?.(`${md.name} is looking for clues: the road, signs and the land…`);
  const url = URL.createObjectURL(blob); const out = {};
  try { for (const g of groups) out[g.key] = (await clf(url, g.labels, { hypothesis_template: 'a photo of {}.' })).map((o) => ({ label: o.label, p: o.score })); } finally { URL.revokeObjectURL(url); }
  return out;
}

/** Mono 16 kHz samples → { text, lang, langP, langs: [[code, p]] }: which language is spoken, then the words. */
async function speech(pcm16k, progress) {
  const asr = await pipe('speech', 'automatic-speech-recognition', progress); const m = await load();
  progress?.('Working out which language is spoken…');
  // Language: one decoder step after <|startoftranscript|> on the first 30 seconds, read only at the language tokens.
  const { input_features } = await asr.processor(pcm16k.subarray(0, 16000 * 30));
  const gc = asr.model.generation_config; const ids = gc.lang_to_id ?? {};
  const start = gc.decoder_start_token_id ?? asr.tokenizer.model?.tokens_to_ids?.get?.('<|startoftranscript|>');
  const out = await asr.model({ input_features, decoder_input_ids: new m.Tensor('int64', BigInt64Array.from([BigInt(start)]), [1, 1]) });
  const v = out.logits.data; const vocab = out.logits.dims.at(-1); const base = v.length - vocab;
  const langs = Object.entries(ids).map(([tok, id]) => [tok.replace(/[<|>]/g, ''), Number(v[base + id])]);
  const mx = Math.max(...langs.map((l) => l[1])); const ex = langs.map(([k, x]) => [k, Math.exp(x - mx)]); const sum = ex.reduce((a, l) => a + l[1], 0) || 1;
  const ranked = ex.map(([k, x]) => [k, x / sum]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const [lang, langP] = ranked[0] ?? [null, 0];
  progress?.('Writing down what is said…');
  const r = await asr(pcm16k, { language: lang ?? undefined, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
  return { text: String(r?.text ?? '').trim(), lang, langP, langs: ranked };
}

/** Mono 48 kHz samples + descriptions → [{ label, p }] best first. */
async function sounds(pcm48k, labels, progress) {
  const clf = await pipe('sounds', 'zero-shot-audio-classification', progress);
  progress?.('Listening to the sounds around…');
  const out = await clf(pcm48k.subarray(0, 48000 * 10), labels);
  return out.map((o) => ({ label: o.label, p: o.score })).sort((a, b) => b.p - a.p);
}

/** The engine "Where was this?" uses (tests put a stand-in on window.__giaWhereAI). */
export const engine = { photo, places, looks, speech, sounds, capability, photoModel, MODELS };
