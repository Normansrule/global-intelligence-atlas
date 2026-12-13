// SPDX-License-Identifier: AGPL-3.0-only
// v2.54 "Where was this?": the upload gate (site/app/js/upload-guard.js) against real headers and hostile files.
// Every file below is built byte by byte here, so the test needs no fixtures and shows exactly what is being tried.
import { inspectUpload, cleanName, imageSize, cleanPosition, cleanOffset, cleanText, encodeWav, LIMITS } from '../../site/app/js/upload-guard.js';
const res = []; const check = (n, ok, info = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}`, ok ? '' : JSON.stringify(info)); };
const enc = (s) => new TextEncoder().encode(s);
const cat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const file = (name, bytes, type = '') => [{ name, type, size: bytes.length }, bytes];
const be32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];

// minimal but real headers
const jpeg = (w, h) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0,
  0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0xff, 0xd9]);
const png = (w, h) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...be32(w), ...be32(h), 8, 2, 0, 0, 0, 0, 0, 0, 0]);
const gif = cat(enc('GIF89a'), new Uint8Array([10, 0, 20, 0, 0, 0, 0]));
const webp = cat(enc('RIFF'), new Uint8Array([30, 0, 0, 0]), enc('WEBPVP8X'), new Uint8Array([10, 0, 0, 0, 0, 0, 0, 0, 0xff, 3, 0, 0xff, 1, 0]));
const wav = encodeWav(new Float32Array(800), 8000);

let [f, b] = file('street.jpg', jpeg(4032, 3024), 'image/jpeg');
let v = inspectUpload(f, b); check('a normal JPEG photo passes, size read from its header', v.ok && v.kind === 'image' && v.w === 4032 && v.h === 3024, v);
check('PNG, GIF and WebP headers pass with their sizes', imageSize(png(640, 480), 'png').w === 640 && imageSize(gif, 'gif').h === 20 && inspectUpload(...file('a.webp', webp)).ok && imageSize(webp, 'webp').w === 1024 && imageSize(webp, 'webp').h === 512, [imageSize(png(640, 480), 'png'), imageSize(webp, 'webp')]);
check('WAV, OGG, FLAC, MP3, M4A and WebM recordings pass', [
  file('a.wav', wav), file('a.ogg', cat(enc('OggS'), new Uint8Array(40))), file('a.flac', cat(enc('fLaC'), new Uint8Array(40))),
  file('a.mp3', cat(enc('ID3'), new Uint8Array(40))), file('memo.m4a', cat(new Uint8Array([0, 0, 0, 32]), enc('ftypM4A '), new Uint8Array(40))),
  file('a.webm', new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...new Array(40).fill(0)])),
].every(([x, y]) => inspectUpload(x, y).ok && inspectUpload(x, y).kind === 'sound'));
check('a phone video (MP4/MOV) is accepted for its sound and place tag', inspectUpload(...file('clip.mov', cat(new Uint8Array([0, 0, 0, 20]), enc('ftypqt  '), new Uint8Array(40)))).ok);

const svg = enc('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script></svg>');
v = inspectUpload(...file('cute-cat.jpg', svg, 'image/jpeg')); check('an SVG with a script, named .jpg and typed image/jpeg, is refused', !v.ok && /SVG|XML/.test(v.reason), v);
v = inspectUpload(...file('map.svg', enc('<svg viewBox="0 0 1 1"></svg>'), 'image/svg+xml')); check('a plain SVG is refused', !v.ok, v);
v = inspectUpload(...file('photo.png', enc('\ufeff  <!DOCTYPE html><html><body><script>fetch("//evil")</script>'))); check('an HTML page (even with a BOM and spaces first) is refused', !v.ok && /web page/.test(v.reason), v);
v = inspectUpload(...file('x.gif', enc('<iframe src="javascript:alert(1)">'))); check('an iframe snippet is refused', !v.ok, v);
v = inspectUpload(...file('doc.jpg', enc('%PDF-1.7\n1 0 obj'))); check('a PDF is refused', !v.ok && /PDF/.test(v.reason), v);
v = inspectUpload(...file('photos.jpg', cat(enc('PK\x03\x04'), new Uint8Array(40)))); check('a ZIP archive is refused', !v.ok && /archive/.test(v.reason), v);
v = inspectUpload(...file('song.mp3', cat(enc('MZ'), new Uint8Array(60)))); check('a Windows program is refused', !v.ok && /program/.test(v.reason), v);
v = inspectUpload(...file('a.wav', enc('#!/bin/sh\nrm -rf ~\n'))); check('a shell script is refused', !v.ok, v);
v = inspectUpload(...file('poly.jpg', cat(new Uint8Array([0xff, 0xd8, 0xff, 0xfe, 0, 40]), enc('<script>alert(document.domain)</script>'), new Uint8Array(30)))); check('a JPEG header followed by a script in the first kilobyte is refused', !v.ok && /web page code/.test(v.reason), v);
v = inspectUpload(...file('photo.png', jpeg(100, 100))); check('a JPEG named .png is refused (name and content disagree)', !v.ok && /really JPEG/.test(v.reason), v);
v = inspectUpload(...file('voice.mp3', wav)); check('a WAV named .mp3 still passes (both are recordings, rebuilt anyway)', v.ok && v.kind === 'sound', v);
v = inspectUpload(...file('photo.jpg.html', jpeg(10, 10))); check('a double extension ending in .html is refused', !v.ok, v);
v = inspectUpload(...file('photo.jpg', jpeg(10, 10), 'text/html')); check('a file the browser types as text/html is refused', !v.ok, v);
v = inspectUpload(...file('bomb.png', png(60000, 60000))); check('a decompression bomb (60,000 × 60,000 PNG in a few bytes) is refused before decoding', !v.ok && /megapixel/.test(v.reason), v);
v = inspectUpload(...file('wide.jpg', jpeg(30000, 10))); check('a picture wider than 20,000 pixels is refused', !v.ok, v);
v = inspectUpload({ name: 'big.jpg', type: 'image/jpeg', size: LIMITS.image + 1 }, jpeg(10, 10)); check('a photo over 25 MB is refused unread', !v.ok && /25 MB/.test(v.reason), v);
v = inspectUpload({ name: 'big.wav', type: 'audio/wav', size: LIMITS.sound + 1 }, wav); check('a recording over 60 MB is refused unread', !v.ok && /60 MB/.test(v.reason), v);
v = inspectUpload(...file('broken.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0]))); check('a JPEG with no frame header is refused as damaged', !v.ok && /damaged/.test(v.reason), v);
v = inspectUpload(...file('e.jpg', new Uint8Array(0))); check('an empty file is refused', !v.ok, v);
v = inspectUpload(...file('random.bin', Uint8Array.from({ length: 200 }, (_, i) => (i * 97 + 13) & 255))); check('random bytes are refused', !v.ok, v);
check('direction-changing characters cannot disguise a name', cleanName('invoice\u202Egpj.exe') === 'invoicegpj.exe' && !/[\u202a-\u202e]/.test(cleanName('a\u202Db')));
check('paths, control characters and very long names are cut', cleanName('C:\\Users\\x\\..\\evil\u0000.jpg') === 'evil.jpg' && cleanName('a'.repeat(300) + '.jpeg').length <= 80 && cleanName('a'.repeat(300) + '.jpeg').endsWith('.jpeg'));
check('a name with HTML stays text (it is escaped where shown; here it is only shortened)', cleanName('<img src=x onerror=alert(1)>.jpg').includes('<img'));
check('positions out of range are dropped', cleanPosition(91, 0) === null && cleanPosition(0, 0) === null && cleanPosition('NaN', 3) === null && cleanPosition(35.6586912345, 139.7018) .lat === 35.658691);
check('UTC offsets out of range are dropped', cleanOffset(15) === null && cleanOffset(-12) === -12 && cleanOffset(5.75) === 5.75 && cleanOffset(null) === null);
check('text from a file loses control and direction characters and is capped', cleanText('a\u0000b\u202ec'.repeat(1)) === 'abc' && cleanText('x'.repeat(1000)).length === 400);
const w = encodeWav(Float32Array.from([0, 1, -1, 2, NaN]), 16000);
check('the rebuilt WAV has a clean 44-byte header and clipped samples', String.fromCharCode(...w.slice(0, 4)) === 'RIFF' && String.fromCharCode(...w.slice(8, 12)) === 'WAVE' && w.length === 54 && new DataView(w.buffer).getInt16(46, true) === 32767 && new DataView(w.buffer).getInt16(52, true) === 0);
const ok = res.every(Boolean); console.log(`${res.filter(Boolean).length}/${res.length} passed`); process.exit(ok ? 0 : 1);
