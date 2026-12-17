# SPDX-License-Identifier: AGPL-3.0-only
# v2.61: each view keeps its own overlays (Detect boxes, the heads-up display, tracking, the ISS ride and the hover tip
# go when you fly out to space and Detect comes back when you return), "Where was this?" turns away photos and
# recordings with no clue to where on Earth they were made (with the reason, and Use it anyway), says what the echoes
# tell about the place, and knows a few animals of one region; ships sit under a real sky with a horizon.
import sys, os, json, struct, math, random, importlib.util
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark')}catch(e){}"
spec = importlib.util.spec_from_file_location('fwe', os.path.join(ROOT, 'tools', 'fetch-where-examples.py')); fwe = importlib.util.module_from_spec(spec); spec.loader.exec_module(fwe)
PIC = fwe.strip_app_segments(open(os.path.join(ROOT, 'site', 'docs-media', 'download.jpg'), 'rb').read())
TMP = os.path.join(SHOTS, 'v261-files'); os.makedirs(TMP, exist_ok=True)
def wav(name, secs, f):
    rate = 16000; fr = bytearray()
    for i in range(int(rate * secs)): fr += struct.pack('<h', max(-32767, min(32767, int(f(i / rate) * 32767))))
    p = os.path.join(TMP, name); open(p, 'wb').write(b'RIFF' + struct.pack('<I', 36 + len(fr)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(fr)) + bytes(fr)); return p
random.seed(3)
def claps(t):  # three claps in a room whose echo dies in about 0.8 s, and faint noise
    v = random.uniform(-0.0005, 0.0005)
    for st in (0.3, 1.5, 2.7):
        if t >= st: v += random.uniform(-0.5, 0.5) * 10 ** (-3 * (t - st) / 0.8)
    return v
ROOM = wav('room-claps.wav', 4, claps)
TONE = wav('test-tone.wav', 3, lambda t: 0.3 * math.sin(2 * math.pi * 1000 * t))
SHORT = wav('blip.wav', 0.8, lambda t: random.uniform(-0.2, 0.2))
def plain_png(path, w, h, rgb):
    # A flat-colour PNG written by hand (zlib + crc32), so the test needs no Pillow: the GitHub runner has none.
    import zlib, struct
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
PLAIN = os.path.join(TMP, 'plain.png'); plain_png(PLAIN, 400, 300, (120, 150, 200))
PHOTO = os.path.join(TMP, 'street.jpg'); open(PHOTO, 'wb').write(PIC)
STAND_IN = """window.__giaWhereAI = {
  MODELS: {}, photoModel: async () => ({ name: 'Stand-in', mb: 1, licence: 'test' }),
  photo: async () => ({ shares: { FR: 0.5, BE: 0.3, CH: 0.2 }, model: { name: 'Stand-in' } }), places: async () => ({}),
  looks: async (blob, groups) => Object.fromEntries(groups.map((g) => [g.key, g.labels.map((l) => ({ label: l, p: g.key === 'kind' ? (l === (window.__kind ?? '') ? 0.9 : 0.1 / (g.labels.length - 1)) : 1 / g.labels.length }))])),
  speech: async () => ({ text: '', lang: null, langP: 0, langs: [] }),
  sounds: async (pcm, labels) => labels.map((l) => ({ label: l, p: l === (window.__heard ?? '') ? 0.9 : 0.1 / (labels.length - 1) })),
};"""
errors=[]; shader=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT); pg.add_init_script(STAND_IN)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@30,10,2.2&l=quakes,cities', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.scenes", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.68', pg.evaluate("() => gia.VERSION")=='2.68')
    shown = """() => Object.fromEntries(['#detect', '#hud', '#crumbs'].map((s) => { const e = document.querySelector(s); return [s, !!e && !e.hidden && getComputedStyle(e).display !== 'none']; }))"""
    # ---- overlays in space
    pg.keyboard.press('d'); pg.wait_for_timeout(400); pg.keyboard.press('5'); pg.wait_for_timeout(600)
    g=pg.evaluate(shown)
    check('on the globe: Detect boxes and the heads-up display show, the scene is the globe', g['#detect'] and g['#hud'] and pg.evaluate("() => document.body.dataset.scene")=='globe', g)
    pg.evaluate("() => gia.cosmos.explore('mars')"); pg.wait_for_function("() => document.body.dataset.scene === 'space'", timeout=15000); pg.wait_for_timeout(600)
    s=pg.evaluate(shown)
    check('out at Mars: Detect is switched off and the heads-up display and trail are hidden', not s['#detect'] and not s['#hud'] and not s['#crumbs'] and not pg.evaluate("() => document.body.classList.contains('detect-on')"), s)
    check('…and Detect is remembered to come back', pg.evaluate("() => gia.scenes.paused()")==['detect'], pg.evaluate("() => gia.scenes.paused()"))
    pg.screenshot(path=os.path.join(SHOTS, 'v261-space.png'))
    pg.keyboard.press('s'); pg.wait_for_timeout(300)
    check('S does not scan in space', not pg.evaluate("() => document.querySelector('#hud').classList.contains('scanning')"))
    pg.evaluate("() => gia.cosmos.leave ? gia.cosmos.leave() : gia.cosmos.explore('earth')"); pg.wait_for_function("() => document.body.dataset.scene === 'globe'", timeout=20000); pg.wait_for_timeout(600)
    back=pg.evaluate(shown)
    check('back on the globe: Detect and the heads-up display return', back['#detect'] and back['#hud'] and pg.evaluate("() => document.body.classList.contains('detect-on')"), back)
    pg.keyboard.press('d'); pg.keyboard.press('1'); pg.wait_for_timeout(300)
    sc=pg.evaluate("""async () => { const m = await import('/app/js/scenes.js'); const d = document.createElement('div'); d.className = 'dock'; document.body.append(d); const a = m.sceneOf(); d.hidden = true; const b = m.sceneOf(); d.remove();
      const h = document.createElement('div'); h.className = 'ht-overlay'; document.body.append(h); const c = m.sceneOf(); h.remove(); return [a, b, c, m.sceneOf()]; }""")
    check('docking and the hilltop view count as their own scenes; hidden ones do not', sc==['dock', 'globe', 'hilltop', 'globe'], sc)

    # ---- the sums
    m=pg.evaluate("""async () => { const w = await import('/app/js/wheremath.js'); const C = (await (await fetch('/app/data/wherewas.json')).json()).countries;
      const k = (label, p) => w.KINDS.map(([l]) => ({ label: l, p: l === label ? p : (1 - p) / (w.KINDS.length - 1) }));
      const shot = w.pictureKind(k('a screenshot of a computer screen or a phone app', 0.85)); const street = w.pictureKind(k('a photo taken outdoors of a street, buildings or a landscape', 0.85)); const room = w.pictureKind(k('a photo taken indoors in a room', 0.9));
      const sc = (label) => w.sceneClues(w.SCENES.map((s) => ({ label: s.label, p: s.label === label ? 0.9 : 0.1 / (w.SCENES.length - 1) })), C);
      const kook = sc('a kookaburra laughing'); const beep = sc('electronic beeps or a test tone'); const howl = sc('howler monkeys roaring in a forest');
      const flat = new Uint8ClampedArray(64 * 64 * 4).fill(140); const noisy = flat.map((v, i) => (i % 4 === 3 ? 255 : (i * 7919) % 255));
      return { shot, street, room, kook: kook.scenes.map((s) => [s.note, s.set.has('AU'), s.set.has('BR')]), beep: beep.reject, howl: howl.scenes[0]?.set.has('BR') && !howl.scenes[0]?.set.has('AU'), flat: w.pictureCheck(flat, 64, 64).ok, noisy: w.pictureCheck(noisy, 64, 64).ok }; }""")
    check('a screenshot is turned away; a street or a room is kept', m['shot']['reject'] and not m['street']['reject'] and not m['room']['reject'], m)
    check('a kookaburra points to Australia, howler monkeys to the Americas; a test tone is turned away, not a clue', m['kook']==[['Australia (and New Guinea)', True, False]] and m['howl'] and m['beep'] and m['beep']['say']=='beeps or a test tone', m)
    check('a plain one-colour picture fails the first look; a busy one passes', not m['flat'] and m['noisy'], m)

    # ---- in the panel
    pg.keyboard.press('w'); pg.wait_for_function("() => document.querySelector('#notes.open #ww-form')", timeout=30000)
    def give(path, done="() => /Checked and rebuilt|Not opened|Exact/.test(document.querySelector('#ww-file-out')?.textContent ?? '')"):
        pg.set_input_files('#ww-file', path); pg.wait_for_function(done, timeout=30000); pg.wait_for_timeout(500)
        return pg.evaluate("() => ({ out: document.querySelector('#ww-out').textContent, file: document.querySelector('#ww-file-out').textContent, pins: document.querySelectorAll('.pin.ww').length })")
    r=give(PLAIN)
    check('a plain picture is turned away with the reason and no pins', 'Not used' in r['out'] and 'plain colour' in r['out'] and r['pins']==0, r['out'][:200])
    pg.screenshot(path=os.path.join(SHOTS, 'v261-reject.png'))
    pg.select_option('#ww-form select[name="drive"]', 'L'); pg.wait_for_timeout(500)
    check('…a clue typed in does not override it', 'Not used' in pg.evaluate("() => document.querySelector('#ww-out').textContent"))
    pg.click('[data-ww-anyway]'); pg.wait_for_timeout(500)
    r2=pg.evaluate("() => document.querySelector('#ww-out').textContent")
    check('…Use it anyway ranks it on the clues given', 'Not used' not in r2 and 'side of the road' in r2, r2[:160])
    pg.select_option('#ww-form select[name="drive"]', '')
    r=give(TONE)
    check('a test tone is turned away', 'Not used' in r['out'] and 'steady tone' in r['out'], r['out'][:200])
    r=give(SHORT)
    check('a clip under 1.5 s is turned away', 'Not used' in r['out'] and 'too short' in r['out'], r['out'][:200])
    r=give(ROOM)
    check('claps in a room: kept, and the echoes say indoors, dying away in under a second', 'Not used' not in r['out'] and 'indoors, in an ordinary room' in r['file'] and 'not where on Earth' in r['file'], r['file'][:300])
    pg.evaluate("() => { window.__heard = 'electronic beeps or a test tone'; }")
    pg.click('[data-ww-ai="sounds"]'); pg.wait_for_function("() => /Not used/.test(document.querySelector('#ww-out').textContent)", timeout=20000)
    check('…but if the sound AI is sure it is beeps, it is turned away after all', 'hears beeps or a test tone' in pg.evaluate("() => document.querySelector('#ww-out').textContent"))
    r=give(PHOTO)
    check('a real photo passes the first look', 'Not used' not in r['out'], r['out'][:160])
    pg.evaluate("() => { window.__kind = 'a screenshot of a computer screen or a phone app'; }")
    pg.click('[data-ww-ai="photo"]'); pg.wait_for_function("() => /Not used/.test(document.querySelector('#ww-out').textContent)", timeout=20000)
    check('…the photo AI calling it a screenshot turns it away before any country is guessed', 'sees a screenshot' in pg.evaluate("() => document.querySelector('#ww-out').textContent") and pg.evaluate("() => document.querySelectorAll('.pin.ww').length")==0)
    pg.evaluate("() => { window.__kind = 'a photo taken outdoors of a street, buildings or a landscape'; }")
    give(PHOTO); pg.click('[data-ww-ai="photo"]'); pg.wait_for_function("() => /France/.test(document.querySelector('#ww-out').textContent)", timeout=20000)
    check('…a street photo goes on to the country step', 'Not used' not in pg.evaluate("() => document.querySelector('#ww-out').textContent"))
    pg.keyboard.press('Escape')

    # ---- the ship's sky
    sv=pg.evaluate("""async () => { const m = await import('/app/js/shipview.js'); const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:99999'; document.body.append(box);
      const v = m.mountShipView(box, { name: 'NORDIC SPIRIT' }, { cls: 'tanker', name: 'NORDIC SPIRIT', sog: 12 }); box.querySelector('[data-svm="sea"]').click(); await new Promise((r) => setTimeout(r, 1200)); const s = v.stats(); v.dispose(); box.remove(); return s; }""")
    check('ships sit under a real sky dome with a horizon haze', sv['sky'] and sv['fog'], sv)
    check('no shader failed to compile', not shader, shader[:2])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
