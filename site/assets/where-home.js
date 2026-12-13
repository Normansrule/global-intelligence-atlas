// SPDX-License-Identifier: AGPL-3.0-only
// Global Intelligence Atlas v2.60: the home page's "Where was this?" drop zone. A photo or recording dropped here (or
// anywhere on the page, or chosen) is kept in this browser (handoff.js) and the globe opens with it at app/?where=file.
// The globe checks and rebuilds the file before anything reads it (upload-guard.js, sanitise.js).
import { putHandoff } from '../app/js/handoff.js';

const zone = document.getElementById('where-drop'); const input = document.getElementById('where-file');
const ok = (f) => !!f && (/^(image|audio)\//.test(f.type || '') || /^video\/(mp4|quicktime|webm)$/.test(f.type || '') || /\.(jpe?g|png|webp|gif|heic|heif|m4a|mp3|wav|ogg|oga|opus|flac|mp4|mov|webm)$/i.test(f.name || ''));
async function go(f) {
  if (!ok(f)) { zone?.querySelector('span')?.replaceChildren('That is not a photo or a sound recording. Try a JPEG, PNG, HEIC, MP3, M4A, WAV or a phone video.'); return; }
  zone?.classList.add('busy'); zone?.querySelector('span')?.replaceChildren('Opening the globe…');
  try { await putHandoff(f); location.href = 'app/?where=file'; } catch { location.href = 'app/?where=1'; }
}
input?.addEventListener('change', () => { const f = input.files?.[0]; input.value = ''; if (f) go(f); });
const files = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
document.addEventListener('dragover', (e) => { if (!files(e)) return; e.preventDefault(); zone?.classList.add('over'); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) zone?.classList.remove('over'); });
document.addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); zone?.classList.remove('over'); go(e.dataTransfer.files?.[0]); });
document.addEventListener('paste', (e) => { if (e.target.closest?.('input, textarea')) return; const f = [...(e.clipboardData?.files ?? [])][0]; if (ok(f)) { e.preventDefault(); go(f); } });
