#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Global Intelligence Atlas v2.54: download the example photos and recordings for "Where was this?".

The list, with each file's author, licence and SHA-256, is site/app/data/where-examples.json. Every file comes from
Wikimedia Commons over HTTPS and must match its SHA-256 exactly; a file that does not is not saved. The files go to
site/app/examples/where/ together with CREDITS.md (who made each one and under which licence).
Standard library only, so it runs anywhere Python 3.8+ does (the publish script, GitHub Actions).

One example deliberately carries a position: the Lisbon photo gets the place its photographer recorded on Commons
written into a fresh EXIF block (as a phone would), so the "exact position" path can be tried. Its card says so.

  python3 tools/fetch-where-examples.py            # fetch what is missing
  python3 tools/fetch-where-examples.py --check    # only check the files already there (exit 1 if any is wrong)
"""
import hashlib, json, os, struct, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = os.path.join(ROOT, 'site', 'app', 'data', 'where-examples.json')
OUT = os.path.join(ROOT, 'site', 'app', 'examples', 'where')
MAX = 3 * 1024 * 1024
MAGIC = {'jpg': [b'\xff\xd8\xff'], 'ogg': [b'OggS'], 'oga': [b'OggS'], 'wav': [b'RIFF']}
UA = 'GlobalIntelligenceAtlas-examples/2.54 (https://github.com/Normansrule/global-intelligence-atlas)'


def gps_exif(lat, lng):
    """A minimal big-endian EXIF APP1 segment holding only a GPS position (GPSVersion, Lat/Ref, Lng/Ref)."""
    def rat3(v):
        v = abs(v); d = int(v); m = int((v - d) * 60); s = round(((v - d) * 60 - m) * 60 * 10000)
        return struct.pack('>6I', d, 1, m, 1, s, 10000)
    entries = []  # (tag, type, count, value-bytes)
    entries.append((0x0000, 1, 4, b'\x02\x03\x00\x00'))
    entries.append((0x0001, 2, 2, (b'N' if lat >= 0 else b'S') + b'\x00\x00\x00'))
    entries.append((0x0002, 5, 3, rat3(lat)))
    entries.append((0x0003, 2, 2, (b'E' if lng >= 0 else b'W') + b'\x00\x00\x00'))
    entries.append((0x0004, 5, 3, rat3(lng)))
    # TIFF header (8) + IFD0 with one entry (GPS pointer) at 8: 2 + 12 + 4 = 18 -> GPS IFD at 26
    gps_at = 26; n = len(entries); data_at = gps_at + 2 + n * 12 + 4
    ifd0 = struct.pack('>H', 1) + struct.pack('>HHII', 0x8825, 4, 1, gps_at) + struct.pack('>I', 0)
    gps = struct.pack('>H', n); blob = b''
    for tag, typ, cnt, val in entries:
        if len(val) <= 4:
            gps += struct.pack('>HHI', tag, typ, cnt) + val
        else:
            gps += struct.pack('>HHII', tag, typ, cnt, data_at + len(blob)); blob += val
    gps += struct.pack('>I', 0)
    tiff = b'MM\x00\x2a' + struct.pack('>I', 8) + ifd0 + gps + blob
    body = b'Exif\x00\x00' + tiff
    return b'\xff\xe1' + struct.pack('>H', len(body) + 2) + body


def strip_app_segments(jpg):
    """Drop every APPn and comment segment after SOI (the existing metadata), keep the rest byte for byte."""
    out = bytearray(jpg[:2]); i = 2
    while i + 4 <= len(jpg) and jpg[i] == 0xFF:
        m = jpg[i + 1]
        if m == 0xDA: break
        ln = struct.unpack('>H', jpg[i + 2:i + 4])[0]
        if not (0xE0 <= m <= 0xEF or m == 0xFE): out += jpg[i:i + 2 + ln]
        i += 2 + ln
    return bytes(out + jpg[i:])


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                if not r.geturl().startswith('https://upload.wikimedia.org/'): raise ValueError('redirected off Wikimedia')
                data = r.read(MAX + 1)
                if len(data) > MAX: raise ValueError('larger than 3 MB')
                return data
        except Exception as e:  # noqa: BLE001 - report and retry
            err = e; time.sleep(2 * (attempt + 1))
    raise err


def main():
    check = '--check' in sys.argv
    items = json.load(open(LIST, encoding='utf-8'))['examples']
    os.makedirs(OUT, exist_ok=True); bad = 0; credits = []
    for it in items:
        path = os.path.join(OUT, it['file']); ext = it['file'].rsplit('.', 1)[-1]
        if not os.path.isfile(path) and not check:
            try:
                data = get(it['src'])
            except Exception as e:  # noqa: BLE001
                print(f"  could not download {it['file']}: {e}"); bad += 1; continue
            if hashlib.sha256(data).hexdigest() != it['sha256']:
                print(f"  {it['file']}: the download does not match its SHA-256, so it was not saved"); bad += 1; continue
            if not any(data.startswith(m) for m in MAGIC[ext]):
                print(f"  {it['file']}: not a {ext} file, not saved"); bad += 1; continue
            if ext == 'jpg':
                data = strip_app_segments(data)
                if it.get('gps'): data = data[:2] + gps_exif(*it['gps']) + data[2:]
            with open(path, 'wb') as f: f.write(data)
            print(f"  saved {it['file']} ({len(data) // 1024} KB)")
        elif os.path.isfile(path):
            data = open(path, 'rb').read()
            if not any(data.startswith(m) for m in MAGIC[ext]) or len(data) > MAX:
                print(f"  {it['file']} is not what it should be"); bad += 1
        credits.append(f"| {it['file']} | {it['title']} | {it['author']} | {it['licence']} | {it['page']} |")
    if not check:
        with open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8') as f:
            f.write('# Example files for "Where was this?"\n\nAll from Wikimedia Commons, downloaded and checked by '
                    '`tools/fetch-where-examples.py` (SHA-256 of each original is in `site/app/data/where-examples.json`). '
                    'Their metadata was removed; the Lisbon photo was given the position its photographer recorded on Commons '
                    'so the exact-position path can be tried. When you open one in the app it goes through the same checks '
                    'and rebuilding as any file you upload.\n\n| File | What | Author | Licence | Source |\n|---|---|---|---|---|\n'
                    + '\n'.join(credits) + '\n')
    print(f"{len(items) - bad} of {len(items)} example files ready in site/app/examples/where/")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
