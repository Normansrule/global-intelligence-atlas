# SPDX-License-Identifier: AGPL-3.0-only
# v2.54 "Where was this?": example photos and recordings, the AI's two steps (country, then city), the language a
# recording is spoken in, the sounds around it, and the upload gate and rebuild against hostile files.
# The example files are served from fixtures built here (the real ones come from Wikimedia Commons at publish time),
# and the AI is a stand-in (the models cannot be downloaded here); test-upload-guard.mjs covers the gate byte by byte.
import sys, os, struct, math, random, hashlib, importlib.util, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message ?? ''))" % ctx)

# ---------------------------------------------------------------- fixtures
spec = importlib.util.spec_from_file_location('fwe', os.path.join(ROOT, 'tools', 'fetch-where-examples.py')); fwe = importlib.util.module_from_spec(spec); spec.loader.exec_module(fwe)
PIC = fwe.strip_app_segments(open(os.path.join(ROOT, 'site', 'docs-media', 'download.jpg'), 'rb').read())  # a real picture, no metadata
LISBON = PIC[:2] + fwe.gps_exif(38.714418, -9.128485) + PIC[2:]  # what the publish tool makes of the Lisbon example
def wav(secs=4, rate=16000, seed=1):
    random.seed(seed); fr = bytearray()
    for i in range(rate * secs): fr += struct.pack('<h', int((0.2 * math.sin(2 * math.pi * 220 * i / rate) * math.sin(math.pi * i / rate * 3) + random.uniform(-0.05, 0.05)) * 32767))
    return b'RIFF' + struct.pack('<I', 36 + len(fr)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(fr)) + bytes(fr)
SOUND = wav()
EX = json.load(open(os.path.join(ROOT, 'site', 'app', 'data', 'where-examples.json'), encoding='utf-8'))['examples']
def fixture(name): return LISBON if name.startswith('lisbon') else PIC if name.endswith('.jpg') else SOUND  # sounds: WAV bytes under the .ogg name (both recordings, rebuilt anyway)
def examples_route(route):
    name = route.request.url.split('/app/examples/where/')[1].split('?')[0]
    if name == 'CREDITS.md': return route.fulfill(status=200, body='# Example files\n', headers={'Content-Type': 'text/markdown'})
    if not any(e['file'] == name for e in EX): return route.fulfill(status=404, body='')
    return route.fulfill(status=200, body=fixture(name), headers={'Content-Type': 'image/jpeg' if name.endswith('.jpg') else 'audio/ogg'})
# hostile files
TMP = os.path.join(SHOTS, 'v254-files'); os.makedirs(TMP, exist_ok=True)
def put(name, data): p = os.path.join(TMP, name); open(p, 'wb').write(data); return p
svg = put('cute-cat.jpg', b'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" onload="window.__pwned=1"><script>window.__pwned=2</script></svg>')
html = put('photo.png', b'\xef\xbb\xbf  <!DOCTYPE html><html><body><script>window.__pwned=3</script>')
# a real JPEG with a comment segment and trailing bytes carrying script, and a GPS position: the gate's first-kilobyte
# check passes it (the script is further in), so it is the rebuild that has to leave everything but pixels behind
com = b'x' * 1200 + b'<script>window.__pwned=4</script>'
poly = put('holiday.jpg', LISBON[:2] + b'\xff\xfe' + struct.pack('>H', len(com) + 2) + com + LISBON[2:] + b'<script>window.__pwned=5</script>PK\x03\x04hidden.zip')
named = put('<img src=x onerror="window.__pwned=6">.jpg', PIC)
bomb = put('bomb.png', b'\x89PNG\r\n\x1a\n' + b'\x00\x00\x00\x0dIHDR' + struct.pack('>II', 60000, 60000) + b'\x08\x02\x00\x00\x00' + b'\x00' * 20)

STAND_IN = """window.__giaWhereAI = {
  MODELS: {}, photoModel: async () => ({ name: 'Stand-in', mb: 1, licence: 'test' }),
  photo: async (blob, names, say) => { window.__aiGot = blob.type + ' ' + blob.size; say('stand-in looking'); return { shares: { JP: 0.7, KR: 0.15, CN: 0.1, TW: 0.05 }, model: { name: 'Stand-in' } }; },
  places: async (blob, cands) => { window.__cands = cands.map((c) => c.key); const r = {}; for (const c of cands) r[c.key] = c.key === 'JP|Ōsaka' ? 0.6 : 0.4 / cands.length; return r; },
  speech: async (pcm) => { window.__pcm = pcm.length; return { text: 'Strajk został zakończony', lang: 'pl', langP: 0.98, langs: [['pl', 0.98], ['ru', 0.01]] }; },
  sounds: async (pcm, labels) => labels.map((l) => ({ label: l, p: /adhan/.test(l) ? 0.97 : 0.01 })),
};"""

errors=[]
with sync_playwright() as p:
    br=p.chromium.launch(args=ARGS)
    def page(ai=False, csp_bypass=True):
        ctx=br.new_context(viewport={'width':1440,'height':900}, bypass_csp=csp_bypass); pg=ctx.new_page()
        pg.route('**/*', handler); pg.route('**/app/examples/where/**', examples_route); pg.add_init_script(INIT)
        pg.add_init_script("window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));")
        if ai: pg.add_init_script(STAND_IN)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto('http://localhost:8765/app/#@20,0,2.4&l=', wait_until='commit')
        pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
        return pg
    def open_tool(pg):
        pg.evaluate("() => document.querySelector('.rail [data-section=\"intel\"]').click()"); pg.wait_for_function("() => document.querySelector('[data-intel-tab=\"tools\"]')", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("() => document.querySelector('[data-intel-tab=\"tools\"]')?.click()"); pg.wait_for_timeout(300)
        pg.evaluate("() => document.querySelector('[data-intel-tool=\"where\"]')?.click()")
        pg.wait_for_function("() => document.querySelector('#ww-form')", timeout=30000); pg.wait_for_timeout(300)
    out = lambda pg, sel='#ww-out': pg.evaluate(f"() => document.querySelector('{sel}')?.textContent ?? ''")
    def example(pg, i):
        pg.click(f'[data-ww-example="{i}"]'); pg.wait_for_function("() => /Checked and rebuilt|Exact/.test(document.querySelector('#ww-file-out')?.textContent ?? '')", timeout=30000); pg.wait_for_timeout(300)

    # ---- examples, the AI's two steps, speech and sounds (stand-in AI)
    pg = page(ai=True); workers = []; pg.on('worker', lambda w: workers.append(w.url)); open_tool(pg)
    n = pg.evaluate("() => document.querySelectorAll('[data-ww-example]').length")
    check('seven examples are offered (four photos, three recordings)', n == 7 and pg.evaluate("() => document.querySelectorAll('[data-ww-example] img').length") == 4, n)
    check('the examples credit Wikimedia Commons and link CREDITS.md', pg.evaluate("() => /Wikimedia Commons/.test(document.querySelector('.ww-ex-credit')?.textContent) && /CREDITS\\.md$/.test(document.querySelector('.ww-ex-credit a')?.href)"))
    pg.wait_for_function("() => [...document.querySelectorAll('[data-ww-example] img')].every((i) => i.complete && i.naturalWidth > 0)", timeout=20000)
    example(pg, 'lisbon'); pg.wait_for_function("() => /Exact/.test(document.querySelector('#ww-out')?.textContent ?? '')", timeout=30000)
    t = out(pg); fo = out(pg, '#ww-file-out')
    check('the Lisbon example goes straight to its position (38.7144, −9.1284)', '38.7144' in t and '-9.1284' in t, t[:160])
    check('an example shows its author, licence and source, and hides the answer until asked', 'Daniel Sparing' in fo and 'CC BY 2.0' in fo and pg.evaluate("() => { const d = document.querySelector('.ww-answer'); return d && !d.open && /Alfama/.test(d.textContent) && !!d.querySelector('[data-fly]'); }"), fo[:200])
    check('the photo was rebuilt in a worker', any('sanitise-worker' in w for w in workers), workers)
    example(pg, 'shibuya'); pg.wait_for_function("() => document.querySelector('[data-ww-ai=\"photo\"]')", timeout=20000)
    check('a photo with no position: no answer yet, the AI is offered', out(pg).strip() == '' and 'Stand-in' in out(pg, '#ww-ai-what'), out(pg)[:120])
    pg.click('[data-ww-ai="photo"]'); pg.wait_for_function("() => /Likeliest city/.test(document.querySelector('#ww-out')?.textContent ?? '')", timeout=30000); pg.wait_for_timeout(500)
    t = out(pg); got = pg.evaluate("() => window.__aiGot"); cands = pg.evaluate("() => window.__cands")
    check('the AI is given only the rebuilt JPEG', got and got.startswith('image/jpeg'), got)
    check('step 2 compares the cities of the three likeliest countries', cands and all(k.split('|')[0] in ('JP', 'KR', 'CN') for k in cands) and 'JP|Tokyo' in cands and 'KR|Seoul' in cands, cands)
    check('Japan first, likeliest city Ōsaka, and the pin is on Ōsaka', t.find('Japan') > -1 and t.index('Japan') < 40 and 'Ōsaka' in t and pg.evaluate("() => Math.abs(gia.state.tool.html[0].lat - 34.752) < 0.01"), t[:200])
    pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat - 34.752) < 0.5", timeout=30000); pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(SHOTS, 'v254-where-city.png'))
    v = axe(pg, "'#notes'"); check('the panel with examples, preview and AI result meets WCAG 2.2 AA (axe-core)', not v, v)
    example(pg, 'walesa'); pg.wait_for_function("() => document.querySelector('[data-ww-ai=\"speech\"]')", timeout=20000)
    check('a recording is rebuilt into a clean WAV that plays from this page', pg.evaluate("() => /^blob:/.test(document.querySelector('.ww-preview audio')?.src ?? '')") and 'clean WAV' in out(pg, '#ww-file-out'))
    pg.click('[data-ww-ai="speech"]'); pg.wait_for_function("() => /Language/.test(document.querySelector('#ww-ai-out')?.textContent ?? '')", timeout=30000); pg.wait_for_timeout(600)
    t = out(pg); ai = out(pg, '#ww-ai-out')
    check('Whisper\'s language (Polish 98 %) is shown and the words are written down', 'Polish' in ai and '98 %' in ai and 'zakończony' in ai, ai)
    check('the language spoken puts Poland first', t.find('Poland') > -1 and t.index('Poland') < 40 and 'language' in t, t[:200])
    check('the speech model is given 16 kHz samples', pg.evaluate("() => window.__pcm") == 16000 * 4, pg.evaluate("() => window.__pcm"))
    example(pg, 'adhan'); pg.wait_for_function("() => document.querySelector('[data-ww-ai=\"sounds\"]')", timeout=20000)
    pg.click('[data-ww-ai="sounds"]'); pg.wait_for_function("() => /call to prayer/.test(document.querySelector('#ww-ai-out')?.textContent ?? '')", timeout=30000); pg.wait_for_timeout(600)
    t = out(pg); ai = out(pg, '#ww-ai-out')
    top = pg.evaluate("async () => { const n = document.querySelector('.ww-list .ww-name')?.textContent; const m = await import('/app/js/wheremath.js'); const c = (await (await fetch('/app/data/wherewas.json')).json()).countries; const cc = Object.keys(c).find((k) => c[k].n === n); return [n, m.MUSLIM_MAJORITY.has(cc)]; }")
    check('a call to prayer heard by CLAP is a soft clue for countries where most people are Muslim', 'most people are Muslim' in ai and 'sounds' in t and top[1], (ai, top))
    pg.context.close()

    # ---- hostile files (CSP bypassed here on purpose: if markup ever reached the page, its scripts would run)
    pg = page(); open_tool(pg)
    def pick(path, until="/Not opened|Checked and rebuilt|Exact/"):
        pg.set_input_files('#ww-file', path); pg.wait_for_function(f"() => {until}.test(document.querySelector('#ww-file-out')?.textContent ?? '')", timeout=30000); pg.wait_for_timeout(300); return out(pg, '#ww-file-out')
    t = pick(svg); check('an SVG with scripts, named .jpg, is refused and nothing in it runs', 'Not opened' in t and 'SVG' in t and pg.evaluate("() => window.__pwned") is None, t)
    t = pick(html); check('a web page named .png is refused', 'Not opened' in t and 'web page' in t, t)
    t = pick(bomb); check('a 60,000 × 60,000 PNG is refused before it is decoded', 'Not opened' in t and 'megapixel' in t, t)
    t = pick(poly); pg.wait_for_function("() => /Exact/.test(document.querySelector('#ww-out')?.textContent ?? '')", timeout=30000)
    clean = pg.evaluate("async () => { const { whereWas } = await import('/app/js/wherewas.js'); const b = whereWas.state.clean; if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()); const s = Array.from(u, (x) => String.fromCharCode(x)).join(''); return { type: b.type, jpeg: u[0] === 0xff && u[1] === 0xd8, script: s.includes('script'), exif: s.includes('Exif'), zip: s.includes('PK\\x03\\x04'), end: u[u.length - 2] === 0xff && u[u.length - 1] === 0xd9 }; }")
    check('a JPEG hiding script and a zip is rebuilt with only its pixels (no script, Exif or zip left)', clean and clean['jpeg'] and clean['end'] and not clean['script'] and not clean['exif'] and not clean['zip'], clean)
    check('its position was still read first, as numbers', '38.7144' in out(pg), out(pg)[:120])
    check('the preview shows the rebuilt copy, not the original', pg.evaluate("() => /^blob:/.test(document.querySelector('.ww-preview img')?.src ?? '') && /clean JPEG/.test(document.querySelector('.ww-preview figcaption')?.textContent)"))
    t = pick(named); check('a file name with markup is shown as text', '<img src=x' in t and pg.evaluate("() => !document.querySelector('#ww-file-out img[src=\"x\"]') && window.__pwned === undefined"), t[:120])
    check('nothing in any file ran', pg.evaluate("() => window.__pwned") is None)
    pg.context.close()

    # ---- the real Content Security Policy: WebAssembly allowed, eval still blocked
    pg = page(csp_bypass=False)
    csp = pg.evaluate("() => document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content ?? ''")
    check('the page\'s CSP allows WebAssembly (\'wasm-unsafe-eval\') but not \'unsafe-eval\'', "'wasm-unsafe-eval'" in csp and "'unsafe-eval'" not in csp.replace("'wasm-unsafe-eval'", ''), csp[:200])
    r = pg.evaluate("async () => { let wasm = false, ev = false; try { await WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0])); wasm = true; } catch {} try { (0, eval)('1'); ev = true; } catch {} return { wasm, ev }; }")
    check('under that CSP WebAssembly compiles and eval is still blocked', r['wasm'] and not r['ev'], r)
    m = pg.evaluate("async () => { const m = await import('/app/js/whereai.js'); const a = await fetch('/app/vendor/transformers/ort-wasm-simd-threaded.asyncify.mjs'); const j = await fetch('/app/vendor/transformers/ort-wasm-simd-threaded.jsep.mjs'); return { sha: m.WASM_SHA256, models: Object.keys(m.MODELS).sort().join(), asy: a.ok, jsep: j.ok, revs: Object.values(m.MODELS).every((x) => /^[0-9a-f]{40}$/.test(x.rev)) }; }")
    check('the engine the vendored Transformers.js loads (asyncify) is shipped and pinned by SHA-256; every model is pinned to a commit',
          m['sha'] == '49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082' and m['asy'] and not m['jsep'] and m['models'] == 'clip,sounds,speech,street' and m['revs'], m)
    check('no CSP violations other than the eval test', not [v for v in pg.evaluate("() => window.__csp") if not v.endswith(' eval')], pg.evaluate("() => window.__csp"))
    check('no model or engine is fetched until asked', not pg.evaluate("() => performance.getEntriesByType('resource').some((e) => /huggingface|jsdelivr|unpkg|transformers\\.min/.test(e.name))"))
    pg.context.close()
    check('no page errors', not errors, errors[:3])
    br.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
