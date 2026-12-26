# SPDX-License-Identifier: AGPL-3.0-only
# v2.79: 3D cities closer to the real thing. Buildings are drawn the way OpenStreetMap maps them (Simple 3D Buildings):
# a building made of parts (a nave, a tower, a dome on a drum) is drawn part by part with the outline hidden; domes,
# onion domes and cones are curved roofs; courtyards (inner rings) stay open; churches and castles get stone walls.
# The City model (after the Osiris cut-out) lifts a block of the city out as a 3D model on a table: the real ground
# (Terrain Tiles), the aerial photograph on top, every building, lit by the Sun at that place and time. Runs on a
# made-up town (cityfixture.py) with the page's own security policy in force and fails on any shader error.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from cityfixture import Town, router
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
VER='2.96'
INIT="try{localStorage.setItem('global-intelligence-atlas-version','%s');localStorage.setItem('gia-theme','dark')}catch(e){}" % VER
LA, LO = 48.8566, 2.3522
town = Town(LA, LO)
errors=[]; shader=[]
OPEN="""async ([la, lo, size]) => { const m = await import('/app/js/citymodel.js'); window.__m?.close();
  window.__m = m.openCityModel({ lat: la, lng: lo, label: 'Test Town', size, now: () => new Date('2026-06-21T12:30:00Z') }); await window.__m.ready; return __m.stats(); }"""
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}, accept_downloads=True); pg.route('**/*', router(town, handler)); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=90000); pg.wait_for_timeout(1200)
    check('version '+VER, pg.evaluate("() => gia.VERSION")==VER)
    # ---- buildings as OpenStreetMap maps them
    it=pg.evaluate("""async (els) => { const w = await import('/app/js/world.js'); const items = w.buildingItems(els, %f, %f);
      const cat = items.filter((i) => i.parent?.name === 'Cathedral of the Test');
      return { n: items.length, parts: items.parts, dropped: items.dropped, holes: items.filter((i) => i.holes.length).length,
        cat: cat.length, catOutline: items.some((i) => i.tags?.name === 'Cathedral of the Test' && !i.part),
        curved: ['dome', 'onion', 'cone', 'gabled', 'flat'].map((s) => w.curvedHeight(s, [[0, 0], [10, 0], [10, 10], [0, 10]])) }; }""" % (LA, LO), town.els)
    check('a building mapped in parts is drawn part by part, its outline hidden', it['parts'] >= 5 and it['dropped'] >= 2 and it['cat'] >= 4 and not it['catOutline'], it)
    check('courtyards (inner rings of a multipolygon) are kept as holes', it['holes'] >= 20, it['holes'])
    check('domes, onion domes and cones get a height of their own; other roofs none', it['curved'][0] > 0 and it['curved'][1] > it['curved'][0] and it['curved'][2] > it['curved'][1] and not any(it['curved'][3:]), it['curved'])
    # ---- the City model
    s=pg.evaluate(OPEN, [LA, LO, 1000])
    pg.wait_for_timeout(800); s=pg.evaluate("() => __m.stats()"); pg.screenshot(path=os.path.join(SHOTS, 'v279-model.png'))
    check('the City model opens on the real ground with the aerial photograph on top', s['ready'] and s['ground'] and s['photo'] and not s['err'], s)
    check('…every building in the block is in it, part by part, with curved roofs and courtyards', s['buildings'] > 500 and s['parts'] >= 5 and s['curved'] >= 2 and s['courtyards'] >= 20 and s['outlinesHidden'] >= 2, s)
    check('…the ground rises as the hill does (Terrain Tiles)', 20 < s['relief_m'] < 60, s['relief_m'])
    check('…lit by the Sun at that place and time, buildings shading each other', s['sun']['el'] > 50 and s['shadowMap'] and s['bakes'] >= 1, s['sun'])
    labels=pg.evaluate("() => [...document.querySelectorAll('.cm-overlay .cm-pin')].map((e) => e.textContent.trim())")
    check('the named buildings carry their names, a building of parts once', 'Cathedral of the Test' in labels and 'Church of the Onion' in labels and labels.count('Cathedral of the Test') == 1, labels)
    # click a building: the 96 m tower of the cathedral
    pg.evaluate("() => { const i = __m.meta().findIndex((m) => m.h === 96); __m.select(i, true); }"); pg.wait_for_timeout(500)
    card=pg.evaluate("() => { const c = document.querySelector('.cm-overlay .cm-card'); return c && !c.hidden ? c.innerText : ''; }")
    check('a click on a building opens its card: the name and kind of the whole building, height as mapped, roof', 'Cathedral of the Test' in card and 'Cathedral' in card and '96 m, as mapped' in card and 'pyramidal' in card, card)
    pg.screenshot(path=os.path.join(SHOTS, 'v279-card.png'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('Esc closes the card first…', pg.evaluate("() => document.querySelector('.cm-overlay .cm-card').hidden") and pg.evaluate("() => !!document.querySelector('.cm-overlay')"))
    # relief ×3
    g1=pg.evaluate("() => __m.groundAt(300, 300) - __m.groundAt(-300, -300)")
    pg.click('[data-cm-relief="3"]'); pg.wait_for_timeout(400)
    g3=pg.evaluate("() => __m.groundAt(300, 300) - __m.groundAt(-300, -300)")
    check('hills ×3 makes the ground three times as steep', abs(g3 - 3*g1) < max(1, abs(g1)*0.15) and abs(g1) > 2, (g1, g3))
    # night
    pg.evaluate("() => { const r = document.querySelector('[data-cm=time]'); r.value = '1380'; r.dispatchEvent(new Event('input')); }"); pg.wait_for_timeout(400)
    n=pg.evaluate("() => __m.stats()")
    check('the time slider turns the model to night: lit windows, no shadow map', n['night'] > 0.9 and not n['shadowMap'] and not n['live'], n)
    pg.screenshot(path=os.path.join(SHOTS, 'v279-night.png'))
    pg.click('[data-cm=now]'); pg.wait_for_timeout(300)
    check('Now puts the Sun back', pg.evaluate("() => __m.stats().live && __m.stats().night === 0"))
    # save a picture
    with pg.expect_download(timeout=15000) as dl: pg.click('[data-cm=save]')
    path=dl.value.path(); head=open(path,'rb').read(8) if path else b''
    check('Save picture downloads a PNG of the view', dl.value.suggested_filename == 'city-model-test-town.png' and head.startswith(b'\x89PNG') and os.path.getsize(path) > 50000, (dl.value.suggested_filename, os.path.getsize(path) if path else 0))
    # a smaller block
    pg.click('[data-cm-size="500"]')
    pg.wait_for_function("() => __m.stats().ready && __m.stats().size === 500", timeout=60000)
    s5=pg.evaluate("() => __m.stats()")
    check('a 500 m block loads again with fewer buildings', 50 < s5['buildings'] < s['buildings'] and s5['photo'] and s5['ground'], (s5['buildings'], s['buildings']))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('…and Esc closes the model', not pg.evaluate("() => !!document.querySelector('.cm-overlay')"))
    # the City model button in the city view
    pg.evaluate("void gia.globe.pointOfView({lat:%f,lng:%f,altitude:0.0003},0)" % (LA, LO)); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.cityModel = ''; b.id = '__cmb'; document.body.append(b); b.click(); }")
    pg.wait_for_function("() => !!document.querySelector('.cm-overlay')", timeout=20000)
    check('the City model button opens the block round the middle of the view', pg.evaluate("() => !!document.querySelector('.cm-overlay [data-cm-size=\"1000\"][aria-checked=true]')"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('no shader errors', not shader, shader[:3])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
