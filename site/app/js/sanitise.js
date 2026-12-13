// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.54: rebuilds an accepted file from scratch so nothing but pixels or sound survives
// (see upload-guard.js for the checks that run first). The browser's own decoders read the file; the result is drawn
// or rendered into a brand-new JPEG or WAV. Metadata (EXIF, XMP, IPTC, ID3, place tags), comments, colour profiles,
// thumbnails, anything glued after the end of the picture and any second file hidden inside it are all left behind.
// Each step has a time limit, so a file built to make a decoder spin cannot freeze the page.
import { encodeWav, LIMITS } from './upload-guard.js';

const MAX_SIDE = 2048; // enough for the AI (it looks at 224 to 336 pixels) and for a preview
const MAX_SECONDS = 120; // the AI listens to at most two minutes
const timeout = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(`${what} took too long, so it was stopped.`)), ms))]);

/** The first bytes of a file, for upload-guard's checks, without reading the rest. */
export async function readHead(file, n = 64 * 1024) { return new Uint8Array(await file.slice(0, n).arrayBuffer()); }

/** Accepted photo → { blob: a new JPEG with no metadata, w, h }, redrawn in a worker that is ended if it takes too
 *  long. Throws a readable Error if it cannot be decoded. Falls back to the page itself where workers cannot draw. */
export async function rebuildImage(file) {
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function') {
    let w = null;
    try { w = new Worker(new URL('./sanitise-worker.js', import.meta.url), { type: 'module', name: 'gia-sanitise' }); } catch { w = null; }
    if (w) {
      const r = await new Promise((ok) => {
        const t = setTimeout(() => { w.terminate(); ok({ ok: false, slow: true }); }, 20000);
        w.onmessage = (e) => { clearTimeout(t); w.terminate(); ok(e.data ?? { ok: false }); };
        w.onerror = (e) => { e.preventDefault?.(); clearTimeout(t); w.terminate(); ok({ ok: false, broken: true }); };
        w.postMessage(file);
      });
      if (r.ok && r.blob) return { blob: r.blob, w: r.w, h: r.h };
      if (r.slow) throw new Error('Opening the picture took too long, so it was stopped.');
      if (r.size) throw new Error('The picture is too large to open safely.');
      if (!r.broken) throw new Error('This browser could not open the picture (HEIC photos need converting to JPEG first), so nothing from it was used.');
    }
  }
  return rebuildImageHere(file);
}
async function rebuildImageHere(file) {
  let bmp;
  try { bmp = await timeout(createImageBitmap(file, { imageOrientation: 'from-image' }), 15000, 'Opening the picture'); } catch (e) {
    throw new Error(/took too long/.test(e?.message) ? e.message : 'This browser could not open the picture (HEIC photos need converting to JPEG first), so nothing from it was used.');
  }
  try {
    if (!bmp.width || !bmp.height || bmp.width * bmp.height > LIMITS.pixels) throw new Error('The picture is too large to open safely.');
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)); const w = Math.max(1, Math.round(bmp.width * k)); const h = Math.max(1, Math.round(bmp.height * k));
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = cv.getContext('2d', { alpha: false }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    const blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/jpeg', quality: 0.9 }) : await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9));
    if (!blob) throw new Error('The picture could not be rebuilt.');
    return { blob, w, h };
  } finally { bmp.close?.(); }
}

/** Accepted recording (its bytes) → { wav: a new mono WAV Blob, pcm16k, pcm48k (first 10 s), seconds, rate, ch0 (for the hum check) }. */
export async function rebuildSound(buf) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let audio;
  try { audio = await timeout(new Ctx(1, 2, 44100).decodeAudioData(buf.slice(0)), 20000, 'Opening the recording'); } catch (e) {
    throw new Error(/took too long/.test(e?.message) ? e.message : 'This browser could not open the recording, so nothing from it was used.');
  }
  const secs = Math.min(audio.duration, MAX_SECONDS);
  const render = async (rate, s) => { const off = new Ctx(1, Math.max(1, Math.ceil(s * rate)), rate); const src = off.createBufferSource(); src.buffer = audio; src.connect(off.destination); src.start(); return (await timeout(off.startRendering(), 20000, 'Reading the recording')).getChannelData(0); };
  const pcm16k = await render(16000, secs); const pcm48k = await render(48000, Math.min(secs, 10));
  // the hum check wants the original rate (up to 30 s); first channel only
  const ch0 = audio.getChannelData(0).subarray(0, Math.min(audio.length, Math.round(audio.sampleRate * 30)));
  return { wav: new Blob([encodeWav(pcm16k, 16000)], { type: 'audio/wav' }), pcm16k, pcm48k, seconds: secs, full: audio.duration, rate: audio.sampleRate, ch0 };
}
