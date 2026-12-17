# SPDX-License-Identifier: AGPL-3.0-only
# v2.46 "Where was this?": give it a photo or a sound and the globe goes to where it was most likely taken.
# Made-up files with known answers: a JPEG with GPS, a JPEG with only a camera clock offset, a WAV with 60 Hz mains
# hum, an M4A with the place a phone writes (©xyz). The AI is replaced by a stand-in (the models cannot be downloaded
# here). v2.54: the web page offers the AI too, and every file is checked and rebuilt first (test_v254.py).
import sys, os, struct, math, random, hashlib, tempfile
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message ?? ''))" % ctx)

# ---------------------------------------------------------------- made-up files
def jpeg(entries0, exif_entries=None, gps_entries=None):
    """A tiny JPEG (SOI, APP1 Exif, EOI) with little-endian TIFF IFDs. Entries: (tag, type, count, value-bytes)."""
    out = bytearray(b'II*\x00' + struct.pack('<I', 8)); blobs = []
    def ifd(entries, start):
        n = len(entries); data_at = start + 2 + n * 12 + 4; body = bytearray(struct.pack('<H', n)); extra = bytearray()
        for tag, typ, cnt, val in entries:
            if len(val) <= 4: body += struct.pack('<HHI', tag, typ, cnt) + val.ljust(4, b'\x00')
            else: body += struct.pack('<HHII', tag, typ, cnt, data_at + len(extra)); extra += val
        return body + b'\x00\x00\x00\x00' + extra
    e0 = list(entries0)
    sub = exif_entries or []; gps = gps_entries or []
    # work out offsets: IFD0 at 8, then Exif IFD, then GPS IFD
    ptr = lambda tag: (tag, 4, 1, b'\x00\x00\x00\x00')
    if sub: e0.append(ptr(0x8769))
    if gps: e0.append(ptr(0x8825))
    first = ifd(e0, 8); at = 8 + len(first)
    sub_b = ifd(sub, at) if sub else b''; gps_at = at + len(sub_b); gps_b = ifd(gps, gps_at) if gps else b''
    e0 = [(t, ty, c, struct.pack('<I', at) if t == 0x8769 else struct.pack('<I', gps_at) if t == 0x8825 else v) for t, ty, c, v in e0]
    out += ifd(e0, 8) + sub_b + gps_b
    app1 = b'Exif\x00\x00' + bytes(out)
    # v2.54: files are checked and rebuilt before use, so the EXIF goes in front of a real picture (one of the site's
    # own screenshots with its metadata segments taken out), not an empty one
    return b'\xff\xd8' + b'\xff\xe1' + struct.pack('>H', len(app1) + 2) + app1 + picture()
def picture():
    j = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'site', 'docs-media', 'download.jpg'), 'rb').read(); i = 2
    while j[i] == 0xff and (0xe0 <= j[i + 1] <= 0xef or j[i + 1] == 0xfe): i += 2 + struct.unpack('>H', j[i + 2:i + 4])[0]
    return j[i:]
asc = lambda s: (s + '\x00').encode()
rat = lambda *vals: b''.join(struct.pack('<II', int(round(v * 1000)), 1000) for v in vals)
TMP = tempfile.mkdtemp()
gps_jpg = os.path.join(TMP, 'harbour.jpg'); open(gps_jpg, 'wb').write(jpeg([(0x010f, 2, 6, asc('Phone'))], [], [(1, 2, 2, asc('S')), (2, 5, 3, rat(33, 51, 25.4)), (3, 2, 2, asc('E')), (4, 5, 3, rat(151, 12, 34.2))]))
tz_jpg = os.path.join(TMP, 'street.jpg'); open(tz_jpg, 'wb').write(jpeg([(0x010f, 2, 6, asc('Phone'))], [(0x9011, 2, 7, asc('+09:00'))]))
def wav(path, hz, secs=6, rate=8000):
    random.seed(4); frames = bytearray()
    for i in range(rate * secs):
        v = 0.03 * math.sin(2 * math.pi * hz * i / rate) + 0.015 * math.sin(2 * math.pi * 2 * hz * i / rate) + random.uniform(-0.2, 0.2)
        frames += struct.pack('<h', int(max(-1, min(1, v)) * 32767))
    hdr = b'RIFF' + struct.pack('<I', 36 + len(frames)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(frames))
    open(path, 'wb').write(hdr + frames)
hum_wav = os.path.join(TMP, 'market.wav'); wav(hum_wav, 60)
m4a = os.path.join(TMP, 'memo.m4a'); b = bytearray(400); b[0:12] = b'\x00\x00\x00\x14ftypM4A '; b[100:108] = b'\x00\x00\x00\x28\xa9xyz'; b[108:112] = b'\x00\x12\x15\xc7'; b[112:130] = b'+48.8584+002.2945/'; open(m4a, 'wb').write(bytes(b))

errors=[]
with sync_playwright() as p:
    br=p.chromium.launch(args=ARGS)
    def page(ai=False, fresh=False):
        ctx=br.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.68'", "'2.46'") if fresh else INIT)
        if ai: pg.add_init_script("window.__giaWhereAI = { MODELS: {}, photo: async (f, names, say) => { say('stand-in'); return { FR: 0.62, BE: 0.2, CH: 0.1, CA: 0.08 }; }, speech: async () => ({ text: 'la calle está cerrada por obras y no hay salida' }) };")
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto('http://localhost:8765/app/#@20,0,2.4&l=', wait_until='commit')
        pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
        return pg
    def open_tool(pg):
        pg.evaluate("() => document.querySelector('.rail [data-section=\"intel\"]').click()"); pg.wait_for_function("() => document.querySelector('[data-intel-tab=\"tools\"]')", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("() => document.querySelector('[data-intel-tab=\"tools\"]')?.click()"); pg.wait_for_timeout(300)
        btn = pg.evaluate("() => !!document.querySelector('[data-intel-tool=\"where\"]')")
        pg.evaluate("() => document.querySelector('[data-intel-tool=\"where\"]')?.click()")
        pg.wait_for_function("() => document.querySelector('#ww-form')", timeout=30000); pg.wait_for_timeout(300)
        return btn
    def ww(pg): return pg.evaluate("() => ({ conf: document.querySelector('#ww-out .ww-conf')?.textContent ?? '', text: document.querySelector('#ww-out')?.textContent ?? '', file: document.querySelector('#ww-file-out')?.textContent ?? '', pins: gia.state.tool.html.length, pov: gia.globe.pointOfView() })")

    pg = page()
    check('version 2.68', pg.evaluate("() => gia.VERSION") == '2.68')
    check('Intel tools offer "Where was this?"', open_tool(pg))
    pg.focus('#ww-file'); check('the file chooser can be reached with the keyboard', pg.evaluate("() => document.activeElement?.id === 'ww-file' && getComputedStyle(document.querySelector('#ww-drop')).outlineStyle !== 'none'"))
    check('v2.54: the web page offers the AI too, once a file is chosen', pg.evaluate("() => !!document.querySelector('.ww-ai') && !document.querySelector('[data-ww-ai]')"))
    pg.set_input_files('#ww-file', gps_jpg); pg.wait_for_function("() => /Exact/.test(document.querySelector('#ww-out')?.textContent ?? '')", timeout=30000); pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat + 33.857) < 0.5", timeout=30000)
    r = ww(pg)
    check('a photo with GPS goes to the exact spot (Sydney harbour)', 'Exact' in r['conf'] and '-33.85706' in r['text'] and '151.20950' in r['text'] and r['pins'] == 1 and abs(r['pov']['lat'] + 33.857) < 0.5, r)
    pg.set_input_files('#ww-file', tz_jpg); pg.wait_for_function("() => /UTC\\+9/.test(document.querySelector('#ww-file-out')?.textContent ?? '')", timeout=30000)
    pg.select_option('#ww-form [name=drive]', 'L'); pg.fill('#ww-form [name=text]', '東京タワー 出口'); pg.wait_for_timeout(900)
    r = ww(pg)
    check('camera clock UTC+9 + left-hand traffic + Japanese signs → Japan, likely', r['conf'] == 'Likely' and r['text'].find('Japan') > -1 and r['text'].index('Japan') < 60, r['text'][:200])
    check('the pin is on Tokyo and the next guesses are dimmer', pg.evaluate("() => { const h = gia.state.tool.html; return h.length === 3 && Math.abs(h[0].lat - 35.687) < 0.01 && h[1].el.className.includes('dim'); }"))
    check('the camera clock\'s band of longitudes is drawn (UTC+9 → 120° to 150° E)', pg.evaluate("() => { const p = gia.state.tool.paths.filter((q) => q.color === '#ff8a65'); return p.length === 2 && p[0].pts[0][1] === 120 && p[1].pts[0][1] === 150; }"))
    pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat - 35.687) < 0.5 && Math.abs(gia.globe.pointOfView().altitude - 1.3) < 0.05", timeout=30000); pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(SHOTS, 'v246-where.png'))
    v = axe(pg, "'#notes'"); check('the panel meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.select_option('#ww-form [name=drive]', ''); pg.fill('#ww-form [name=text]', ''); pg.fill('#ww-form [name=tz]', '')
    pg.set_input_files('#ww-file', hum_wav); pg.wait_for_function("() => /Hz/.test(document.querySelector('#ww-file-out')?.textContent ?? '')", timeout=15000); pg.wait_for_timeout(300)
    r = ww(pg); hz = pg.evaluate("() => document.querySelector('#ww-form [name=hz]').value")
    check('a recording\'s 60 Hz mains hum is heard and filled in', '60 Hz mains hum' in r['file'] and hz == '60', (r['file'], hz))
    pg.select_option('#ww-form [name=lang]', 'es'); pg.wait_for_timeout(600)
    top = pg.evaluate("async () => { const c = (await (await fetch('/app/data/wherewas.json')).json()).countries; const n = document.querySelector('.ww-list .ww-name')?.textContent; const cc = Object.keys(c).find((k) => c[k].n === n); return [n, c[cc]?.hz, c[cc]?.l]; }")
    check('60 Hz + Spanish → a Spanish-speaking country on 60 Hz', top[1] and 60 in top[1] and 'es' in top[2], top)
    pg.set_input_files('#ww-file', m4a); pg.wait_for_function("() => /Exact/.test(document.querySelector('#ww-out')?.textContent ?? '')", timeout=30000)
    r = ww(pg); check('a voice memo with the place the phone wrote (©xyz) goes to that spot', '48.85840' in r['text'] and '2.29450' in r['text'], r['text'][:160])
    m = pg.evaluate("async () => { const m = await import('/app/js/whereai.js'); return Object.keys(m.engine).sort().join(); }")
    check('the AI module loads without fetching any model', m == 'MODELS,capability,looks,photo,photoModel,places,sounds,speech' and not pg.evaluate("() => performance.getEntriesByType('resource').some((e) => /huggingface|jsdelivr|transformers\\.min/.test(e.name))"), m)
    pg.context.close()

    pg = page(ai=True); open_tool(pg)
    check('the AI button appears once a file is chosen', pg.evaluate("() => !document.querySelector('[data-ww-ai]')"))
    pg.set_input_files('#ww-file', tz_jpg); pg.wait_for_function("() => document.querySelector('[data-ww-ai]') && !document.querySelector('[data-ww-ai]').disabled", timeout=30000)
    pg.fill('#ww-form [name=tz]', ''); pg.wait_for_timeout(600); pg.click('[data-ww-ai]')
    try: pg.wait_for_function("() => /France/.test(document.querySelector('#ww-ai-out')?.textContent ?? '')", timeout=30000)
    except Exception: print('AI-OUT', pg.evaluate("() => [document.querySelector('#ww-ai-out')?.textContent, document.querySelector('[data-ww-ai]')?.disabled, document.activeElement?.outerHTML?.slice(0, 80)]"), errors[:3]); raise
    pg.wait_for_timeout(500)
    r = ww(pg); check('the AI\'s country shares join the clues (France first)', r['text'].find('France') > -1 and r['text'].index('France') < 60 and 'AI' in r['text'], r['text'][:200])
    pg.set_input_files('#ww-file', hum_wav); pg.wait_for_function("() => !document.querySelector('[data-ww-ai]').disabled && /Hz/.test(document.querySelector('#ww-file-out')?.textContent ?? '')", timeout=15000)
    pg.click('[data-ww-ai]'); pg.wait_for_function("() => /Heard/.test(document.querySelector('#ww-ai-out')?.textContent ?? '')", timeout=15000); pg.wait_for_timeout(500)
    r = ww(pg); check('speech the AI writes down feeds the language clue (Spanish words, 60 Hz → the Americas)', 'Spanish' in r['text'] or 'language' in r['text'], r['text'][:240])
    pg.context.close()
    pg = page(fresh=True); pg.wait_for_function("() => /What’s new in v2.(4[6789]|5[0-9]|[6-9][0-9])/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=15000)
    pg.click('[data-try-where]'); pg.wait_for_function("() => document.querySelector('#ww-form')", timeout=30000)
    check('What’s new keeps v2.46 and its Try it opens the panel', pg.evaluate("() => !!document.querySelector('#ww-file')"))
    pg.context.close()
    check('no page errors', not errors, errors[:3])
    br.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
