// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.54: redraws a photo into a new JPEG away from the page (see sanitise.js). Running it in
// a worker keeps the globe smooth while a large photo is decoded, and lets the page stop a decode that runs too long
// by ending the worker. It receives a File and sends back a Blob; it never touches the page.
const MAX_SIDE = 2048; const MAX_PIXELS = 50e6;
self.onmessage = async (e) => {
  let bmp = null;
  try {
    bmp = await createImageBitmap(e.data, { imageOrientation: 'from-image' });
    if (!bmp.width || !bmp.height || bmp.width * bmp.height > MAX_PIXELS) throw new Error('size');
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)); const w = Math.max(1, Math.round(bmp.width * k)); const h = Math.max(1, Math.round(bmp.height * k));
    const cv = new OffscreenCanvas(w, h); const g = cv.getContext('2d', { alpha: false });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h);
    const blob = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    self.postMessage({ ok: true, blob, w, h });
  } catch (err) { self.postMessage({ ok: false, size: err?.message === 'size' }); } finally { bmp?.close?.(); }
};
