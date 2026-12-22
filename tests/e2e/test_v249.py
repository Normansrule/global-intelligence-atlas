# SPDX-License-Identifier: AGPL-3.0-only
# v2.49: planets, ships and planes that look more real. Saturn's rings shade its clouds, the giants darken towards their
# edges and their cloud bands drift, Mars loses the blue cast of its map, bare worlds brighten at full phase; ships get
# the Sun's real shadows and white water at the hull; airliners show just two windscreen panes, one row of passenger
# windows and the main door.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.cosmos", timeout=60000)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    # ---------------------------------------------------------------- aircraft: the simple, real set of openings
    m=pg.evaluate("""async () => { const p3 = await import('/app/js/planes3d.js');
      const f = (t, i) => p3.typeModel(t, i, 'BAW').parts;
      return { w: f('B77W', { length: 73.9, span: 64.8, engineCount: 2 }), n: f('A320', { length: 37.6, span: 35.8, engineCount: 2 }), a: f('A388', { length: 72.7, span: 79.8, engineCount: 4 }) }; }""")
    check('an airliner has two windscreen panes, one row of passenger windows and one main door', m['w'] == {'doors': 1, 'cockpitPanes': 2, 'windowRows': 1} and m['n'] == m['w'], m)
    check('…and the A380 keeps a row on each of its two decks', m['a']['windowRows'] == 2 and m['a']['doors'] == 1, m['a'])
    # ---------------------------------------------------------------- planets
    pg.evaluate("() => gia.cosmos.explore('saturn', { instant: true })"); pg.wait_for_function("() => document.body.classList.contains('in-space')", timeout=30000)
    try: pg.wait_for_function("() => gia.cosmos.debug().B.saturn.mesh.material.uniforms.ringS.value.w > 0", timeout=20000); ok=True
    except Exception: ok=False
    pg.wait_for_timeout(2500)
    u=pg.evaluate("""() => { const { B } = gia.cosmos.debug(); const U = (id) => B[id].mesh.material.uniforms;
      const s = U('saturn'); return { ring: s.ringS.value.toArray(), ringTex: !!s.ringMap.value.image?.width, sunO: s.sunO.value.toArray(), giants: ['jupiter', 'saturn', 'uranus', 'neptune'].map((id) => U(id).giant.value),
        rock: ['moon', 'mercury', 'mars'].map((id) => U(id).giant.value), dust: U('mars').dust.value, other: U('venus').dust.value, venus: U('venus').giant.value }; }""")
    check('Saturn gets its rings’ shadow (the ring strip and span, its flattening and the Sun’s direction)', ok and u['ringTex'] and u['ring'][0] > 1.2 and u['ring'][1] > 2.2 and 0.89 < u['ring'][2] < 0.91 and u['sunO'] != [0, 1, 0], u)
    check('the four giants and cloudy Venus darken towards the edge; rocky worlds do not', all(g > 0 for g in u['giants']) and u['venus'] > 0 and all(g == 0 for g in u['rock']), u)
    check('only Mars gets the dust colour adjustment', u['dust'] == 1 and u['other'] == 0, u)
    pg.screenshot(path=os.path.join(SHOTS, 'v249-saturn.png'))
    pg.evaluate("() => gia.cosmos.explore('mars', { instant: true })"); pg.wait_for_timeout(5000)
    pg.screenshot(path=os.path.join(SHOTS, 'v249-mars.png'))
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_function("() => !document.body.classList.contains('in-space')", timeout=20000)
    # ---------------------------------------------------------------- ships
    s=pg.evaluate("""async () => { const sv = await import('/app/js/shipview.js'); const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#fff'; document.body.append(box);
      const v = sv.mountShipView(box, { length: 366, width: 51 }, { cls: 'container' }); await new Promise((r) => setTimeout(r, 2500)); window.__v249 = box; return v.stats(); }""")
    check('the ship close-up casts the Sun’s real shadows (deck, cargo, quay)', s.get('sunShadow'), s)
    check('…with white water where the hull meets the sea', s.get('foam'), s)
    pg.locator('.sv-canvas').first.screenshot(path=os.path.join(SHOTS, 'v249-ship.png'))
    pg.evaluate("() => window.__v249.remove()")
    ctx.close()
    # ---------------------------------------------------------------- What's new
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.76'", "'2.48'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2.(49|5[0-9]|[6-9][0-9])/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new leads with planets, ships and planes that look more real', pg.evaluate("() => /look more real/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('[data-try-saturn]')
    try: pg.wait_for_function("() => document.body.classList.contains('in-space') && gia.cosmos.debug().st.focus === 'saturn'", timeout=30000); ok=True
    except Exception: ok=False
    check('…and Show me Saturn flies there', ok)
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
