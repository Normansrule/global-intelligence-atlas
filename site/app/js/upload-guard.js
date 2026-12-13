// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.54: the gate every file a person gives "Where was this?" passes through before anything
// else touches it. A file is only ever treated as data: it is never shown as a page, run, or put into the page as HTML.
//   1. Size: refused before it is read if it is bigger than the limit for its kind.
//   2. Content, not name: the first bytes ("magic numbers") must be one of the photo or sound formats below. SVG, HTML,
//      XML, PDF, scripts, archives and programs are refused whatever the file is called, and so is a file whose name
//      or stated type says one kind while its bytes say another (a classic way to smuggle a page in as a "photo").
//   3. Size of the picture: the width and height are read from the header first, so a small file that would unpack into
//      a huge picture (a "decompression bomb") is refused before it is decoded.
//   4. Clues are read from the original bytes by parsers that check every offset, and only numbers in range survive
//      (a latitude between -90 and 90, an offset between -12 and +14 hours).
//   5. Then the file is rebuilt from scratch (sanitise.js in the page): a photo is decoded and drawn into a new JPEG and
//      a recording is decoded and written out as a new WAV, so no metadata, hidden text, trailing data or second file
//      glued to the end survives. Only the rebuilt copy is shown, played or given to the AI.
// The functions here are pure (bytes in, verdict out) so they are tested in Node (tests/wherewas/test-upload-guard.mjs).

export const LIMITS = {
  image: 25 * 1024 * 1024, // 25 MB: a full-size phone photo is 3 to 12 MB
  sound: 60 * 1024 * 1024, // 60 MB: about an hour of MP3, a few minutes of WAV or phone video
  pixels: 50e6, // 50 megapixels: larger than any phone camera, far below what would exhaust memory
  side: 20000, // longest side in pixels
  nameChars: 80,
};

// [format, kind, test(bytes)]: checked in order. Only these are accepted.
const ascii = (b, at, s) => { if (b.length < at + s.length) return false; for (let i = 0; i < s.length; i++) if (b[at + i] !== s.charCodeAt(i)) return false; return true; };
const FTYP_IMAGE = ['heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1', 'avif', 'avis'];
const FTYP_AV = ['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'M4A ', 'M4B ', 'M4V ', 'qt  ', 'avc1', '3gp4', '3gp5', '3gp6', '3g2a', 'dash', 'MSNV', 'f4v '];
const brand = (b) => (b.length >= 12 && ascii(b, 4, 'ftyp') ? String.fromCharCode(b[8], b[9], b[10], b[11]) : null);
const FORMATS = [
  ['jpeg', 'image', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['png', 'image', (b) => ascii(b, 0, '\x89PNG\r\n\x1a\n')],
  ['gif', 'image', (b) => ascii(b, 0, 'GIF87a') || ascii(b, 0, 'GIF89a')],
  ['webp', 'image', (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')],
  ['heic', 'image', (b) => FTYP_IMAGE.includes(brand(b))],
  ['wav', 'sound', (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE')],
  ['ogg', 'sound', (b) => ascii(b, 0, 'OggS')],
  ['flac', 'sound', (b) => ascii(b, 0, 'fLaC')],
  ['mp3', 'sound', (b) => ascii(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)],
  ['aac', 'sound', (b) => b[0] === 0xff && (b[1] & 0xf6) === 0xf0],
  ['mp4', 'sound', (b) => FTYP_AV.includes(brand(b))], // phone videos and voice memos: only their sound and place tag are used
  ['webm', 'sound', (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3],
];
// What a file must never be, with the reason given to the person. Checked on the first bytes, before the formats.
const REFUSE = [
  [(t) => /<svg[\s>]/i.test(t), 'This is an SVG drawing. SVG files can carry scripts, so they are not accepted. Save it as a PNG or JPEG first.'],
  [(t) => /<!doctype\s+html|<html[\s>]|<script[\s>]|<iframe[\s>]|<body[\s>]|<head[\s>]|javascript:/i.test(t), 'This is a web page (HTML), not a photo or a recording, so it was not opened.'],
  [(t) => /^\s*<\?xml/i.test(t), 'This is an XML file, not a photo or a recording, so it was not opened.'],
  [(t) => t.startsWith('%PDF'), 'This is a PDF document, not a photo or a recording.'],
  [(t) => t.startsWith('PK\x03\x04') || t.startsWith('Rar!') || t.startsWith('7z\xbc\xaf'), 'This is an archive (ZIP, RAR or 7z), not a photo or a recording.'],
  [(t) => t.startsWith('MZ') || t.startsWith('\x7fELF') || /^\xcf\xfa\xed\xfe|^\xfe\xed\xfa/.test(t), 'This is a program, not a photo or a recording, so it was not opened.'],
  [(t) => t.startsWith('#!'), 'This is a script, not a photo or a recording, so it was not opened.'],
];

const EXT = {
  jpeg: ['jpg', 'jpeg', 'jpe', 'jfif'], png: ['png'], gif: ['gif'], webp: ['webp'], heic: ['heic', 'heif', 'avif', 'hif'],
  wav: ['wav', 'wave'], ogg: ['ogg', 'oga', 'opus', 'ogv'], flac: ['flac'], mp3: ['mp3'], aac: ['aac'],
  mp4: ['mp4', 'm4a', 'm4b', 'm4v', 'mov', 'qt', '3gp', '3g2'], webm: ['webm', 'weba'],
};

/** A file name made safe to show: no control or direction-changing characters, no path, at most 80 characters.
 *  (It is still escaped wherever it is shown; this stops a name like "photo‮gpj.exe" reading as "photoexe.jpg".) */
export function cleanName(name) {
  let s = String(name ?? '').split(/[\\/]/).pop() ?? '';
  s = s.replace(/[\u0000-\u001f\u007f-\u009f؜​-‏‪-‮⁠-⁯﻿￹-￻]/g, '');
  s = s.normalize('NFC').trim();
  if (s.length > LIMITS.nameChars) { const dot = s.lastIndexOf('.'); const ext = dot > 0 && s.length - dot <= 6 ? s.slice(dot) : ''; s = `${s.slice(0, LIMITS.nameChars - ext.length - 1)}…${ext}`; }
  return s || 'unnamed file';
}

/** Width and height from an image header, without decoding it. null if they cannot be found. */
export function imageSize(b, format) {
  const u16 = (i) => (b[i] << 8) | b[i + 1]; const u32 = (i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const le16 = (i) => b[i] | (b[i + 1] << 8); const le24 = (i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  try {
    if (format === 'png') return b.length >= 24 && ascii(b, 12, 'IHDR') ? { w: u32(16), h: u32(20) } : null;
    if (format === 'gif') return b.length >= 10 ? { w: le16(6), h: le16(8) } : null;
    if (format === 'webp') {
      if (ascii(b, 12, 'VP8X') && b.length >= 30) return { w: le24(24) + 1, h: le24(27) + 1 };
      if (ascii(b, 12, 'VP8L') && b.length >= 25) { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (v & 0x3fff) + 1, h: ((v >>> 14) & 0x3fff) + 1 }; }
      if (ascii(b, 12, 'VP8 ') && b.length >= 30) return { w: le16(26) & 0x3fff, h: le16(28) & 0x3fff };
      return null;
    }
    if (format === 'jpeg') {
      let o = 2; let guard = 0;
      while (o + 9 < b.length && guard++ < 4096) {
        if (b[o] !== 0xff) { o++; continue; } // tolerate fill bytes
        const m = b[o + 1];
        if (m === 0xff) { o++; continue; }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { o += 2; continue; }
        const len = u16(o + 2); if (len < 2) return null;
        // start of frame: baseline, progressive, lossless and the arithmetic variants (not DHT C4, JPG C8, DAC CC)
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16(o + 7), h: u16(o + 5) };
        if (m === 0xda || m === 0xd9) return null; // image data before any frame header
        o += 2 + len;
      }
      return null;
    }
  } catch { return null; }
  return null;
}

/** The verdict on a file before anything decodes it.
 *  file: { name, type, size }; head: the first bytes (at least 64 KB, or all of a smaller file).
 *  → { ok: true, kind: 'image'|'sound', format, name, w?, h? } or { ok: false, reason, name } */
export function inspectUpload(file, head) {
  const name = cleanName(file?.name);
  const no = (reason) => ({ ok: false, reason, name });
  const size = Number(file?.size);
  if (!Number.isFinite(size) || size <= 0) return no('The file is empty.');
  const b = head instanceof Uint8Array ? head : new Uint8Array(head ?? []);
  if (b.length < 12) return no('The file is too short to be a photo or a recording.');
  // the first 1 KB read as text (one character per byte, BOMs and leading blanks skipped) for the refusal checks
  let t = ''; for (let i = 0; i < Math.min(b.length, 1024); i++) t += String.fromCharCode(b[i]);
  const text = t.replace(/^(\xef\xbb\xbf|\xff\xfe|\xfe\xff)/, '').replace(/^[\s\0]+/, '');
  const fmt = FORMATS.find(([, , test]) => test(b));
  if (!fmt) {
    for (const [test, reason] of REFUSE) if (test(text) || test(text.replace(/\0/g, ''))) return no(reason);
    return no('This does not look like a photo (JPEG, PNG, WebP, GIF, HEIC) or a recording (MP3, M4A, WAV, OGG, FLAC, MP4, WebM), so it was not opened.');
  }
  const [format, kind] = fmt;
  // a real photo or recording does not start with markup; one that claims a format but carries a page in its first
  // kilobyte (after the magic number) is refused too
  if (/<svg[\s>]|<script[\s>]|<!doctype\s+html|<html[\s>]/i.test(text.slice(4))) return no('This file mixes a photo or sound header with web page code, so it was not opened.');
  if (size > LIMITS[kind]) return no(`The file is ${(size / 1048576).toFixed(0)} MB; the limit for a ${kind === 'image' ? 'photo' : 'recording'} is ${LIMITS[kind] / 1048576} MB.`);
  // name and stated type must agree with the bytes (an unknown or missing extension is fine; a different one is not)
  const ext = (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? '').toLowerCase();
  const allExt = Object.values(EXT).flat();
  if (ext && allExt.includes(ext) && !EXT[format].includes(ext)) {
    const sameFamily = kind === 'sound' && Object.entries(EXT).some(([f, list]) => list.includes(ext) && FORMATS.find((x) => x[0] === f)?.[1] === 'sound');
    if (!sameFamily) return no(`The name says .${ext} but the file is really ${format.toUpperCase()}, so it was not opened. Rename it if you trust it.`);
  }
  if (ext && !allExt.includes(ext) && /^(svg|svgz|html?|xhtml|xml|js|mjs|php|exe|dll|bat|cmd|ps1|sh|jar|hta|pdf|zip)$/.test(ext)) return no(`Files ending in .${ext} are not accepted here.`);
  const type = String(file?.type ?? '').toLowerCase();
  if (type && !/^(image|audio|video)\//.test(type) && type !== 'application/ogg' && type !== 'application/octet-stream') return no(`The browser says this is ${type.slice(0, 40)}, not a photo or a recording.`);
  if (type && /svg|html|xml/.test(type)) return no('SVG, HTML and XML files are not accepted.');
  if (kind === 'image' && format !== 'heic') {
    const d = imageSize(b, format);
    if (!d || !d.w || !d.h) return no('The picture header is damaged, so it was not opened.');
    if (d.w > LIMITS.side || d.h > LIMITS.side || d.w * d.h > LIMITS.pixels) return no(`The picture is ${d.w} × ${d.h} pixels, more than the ${LIMITS.pixels / 1e6} megapixel limit, so it was not opened.`);
    return { ok: true, kind, format, name, w: d.w, h: d.h };
  }
  return { ok: true, kind, format, name };
}

/** Clues read from a file are numbers or short text; anything out of range is dropped. */
export function cleanPosition(lat, lng) {
  const a = Number(lat); const o = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(o) || Math.abs(a) > 90 || Math.abs(o) > 180 || (a === 0 && o === 0)) return null;
  return { lat: Math.round(a * 1e6) / 1e6, lng: Math.round(o * 1e6) / 1e6 };
}
export function cleanOffset(h) { const v = Number(h); return h != null && Number.isFinite(v) && v >= -12 && v <= 14 ? Math.round(v * 4) / 4 : null; }
export function cleanText(s, max = 400) { return String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f‪-‮⁦-⁩]/g, '').slice(0, max); }

/** Mono samples (−1..1) → a 16-bit PCM WAV file: the rebuilt copy of a recording. */
export function encodeWav(samples, rate) {
  const n = samples.length; const buf = new ArrayBuffer(44 + n * 2); const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, Number.isFinite(samples[i]) ? samples[i] : 0)); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Uint8Array(buf);
}
