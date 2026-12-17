# SPDX-License-Identifier: AGPL-3.0-only
# v2.57: polish. Each real 3D aircraft stands on its own type's landing gear (wheel counts and layout per type, the
# gear on the plane card), ATR 72s use the ATR 42 model as a relative, a view link pasted into an open atlas goes
# there (hashchange), pictures fall back without inline handlers (no Content Security Policy violations), and the
# Future view card says "1 natural event". Runs with the page's own security policy in force.
import sys, os, re, glob
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark')}catch(e){}"
# ---------------------------------------------------------------- no inline handlers left in the app's own HTML
inline=[f for f in glob.glob(os.path.join(ROOT, 'site/**/*.js'), recursive=True) if not f.endswith('guard.js') and re.search(r' on(error|load|click)="', open(f, encoding='utf-8').read())]
check('no app script writes inline onerror/onload/onclick attributes', not inline, inline)
errors=[]; csp=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text[:160]) if 'Content Security Policy' in m.text and 'inline event handler' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.68', pg.evaluate("() => gia.VERSION")=='2.68')
    # ---- landing gear per type
    g=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const out = {};
      for (const t of ['A320', 'B738', 'B744', 'A388', 'B77W', 'A346', 'A343', 'B789', 'A225', 'CRJ9']) { const m = await pm.loadRealModel(t, {}); out[t] = { wheels: m.gear.userData.wheels, table: pm.gearWheels(pm.gearOf(t)), below: m.wheelZ <= m.box.min.z }; }
      out.A35K = pm.gearOf('A35K')?.[2]; out.A359 = pm.gearOf('A359')?.[2]; out.at76 = pm.realModel('AT76'); return out; }""")
    want={'A320': 6, 'B738': 6, 'B744': 18, 'A388': 22, 'B77W': 14, 'A346': 14, 'A343': 12, 'B789': 10, 'A225': 32}
    check('each type stands on its real number of wheels (747 18, A380 22, 777 14, A340-600 14, A340-300 12, An-225 32)', all(g[t]['wheels']==n and g[t]['table']==n for t, n in want.items()), {t: g[t] for t in want})
    check('types without a table entry keep class-typical gear (CRJ900: six wheels)', g['CRJ9']['wheels']==6 and g['CRJ9']['table'] is None, g['CRJ9'])
    check('the tyres sit below the airframe on every type', all(g[t]['below'] for t in want), g)
    check('a relative’s model takes the flown type’s own gear (A350-1000 six-wheel bogies on the A350-900 model)', g['A35K']==3 and g['A359']==2, g)
    check('ATR 72-600 is drawn from the ATR 42 model, named as a relative', g['at76'] and g['at76']['file']=='atr42' and g['at76']['as']=='ATR 42', g['at76'])
    txt=pg.evaluate("""async () => { const fl = await import('/app/js/flights.js'); const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb();
      return typeof fl.aircraftRows === 'function' ? fl.aircraftRows({ id: '4ca1d3', type: 'B744', call: 'BAW1' }, null).map((r) => r.join(': ')).join(' | ') : null; }""")
    check('the plane card names the gear (“18 wheels: two main legs with four-wheel bogies, two body legs …”)', txt and '18 wheels: two main legs with four-wheel bogies, two body legs with four-wheel bogies' in txt, txt)
    # ---- a link pasted into the open atlas
    pg.evaluate("() => { location.hash = '#@48.858,2.294,0.300&l=landmarks' }")
    ok=pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat - 48.858) < 0.3 && Math.abs(gia.globe.pointOfView().lng - 2.294) < 0.3 && gia.globe.pointOfView().altitude < 0.5", timeout=20000) and True
    check('a view link pasted into an open atlas flies there', ok, pg.evaluate("() => gia.globe.pointOfView()"))
    check('…and turns on the link’s layers', pg.evaluate("() => gia.state.on.has('landmarks')"))
    pg.evaluate("() => { location.hash = '#@-33.857,151.215,1.000' }")
    ok=pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat + 33.857) < 0.3 && Math.abs(gia.globe.pointOfView().lng - 151.215) < 0.3", timeout=20000) and True
    check('another link moves on again, keeping the layers already on', ok and pg.evaluate("() => gia.state.on.has('landmarks')"))
    pg.evaluate("() => history.back()")
    try: ok=pg.wait_for_function("() => Math.abs(gia.globe.pointOfView().lat - 48.858) < 0.3", timeout=20000) and True
    except Exception: ok=False; print(pg.evaluate("() => [location.hash, history.length]"))
    check('Back returns to the previous link’s view', ok, pg.evaluate("() => gia.globe.pointOfView()"))
    pg.evaluate("() => { location.hash = '#@999,abc,1' }"); pg.wait_for_timeout(800)
    check('a broken link is ignored without an error', not errors, errors)
    # ---- pictures without inline handlers
    pg.evaluate("() => gia.toggleLayer('cameras', true)"); pg.wait_for_function("() => gia.state.chan.cameras", timeout=30000)
    pg.evaluate("() => { const ch = gia.state.chan.cameras; const r = [...(ch.points ?? []), ...(ch.pick ?? [])].map((p) => p.ref).filter(Boolean)[0]; gia.select(r); }")
    pg.wait_for_selector('.camwall img', state='attached', timeout=20000)
    pg.wait_for_timeout(2500)
    check('the camera wall’s pictures carry data-fallback, not onerror', pg.evaluate("() => { const im = [...document.querySelectorAll('.camwall img[src]')]; return im.length > 0 && im.every((i) => i.dataset.fallback === 'hide' && !i.hasAttribute('onerror')); }"))
    check('…and the page logs no security-policy violation for inline handlers', not csp, csp[:3])
    # ---- singular counts on the Future view card
    pg.evaluate("() => gia.toggleLayer('events', true)"); pg.wait_for_function("() => gia.state.data.events", timeout=30000); pg.wait_for_timeout(3000)
    lbl=pg.evaluate("() => { const r = document.querySelector('.fx-row[data-fx-layer=\"events\"]'); return r ? r.querySelector('b').textContent + ' ' + r.querySelector('span').textContent : ''; }")
    n, _, word = lbl.partition(' ')
    check('the Future view card counts in the singular for one (“1 natural event”) and the plural otherwise', lbl and ((n == '1' and word == 'natural event') or (n not in ('', '1') and word == 'natural events')), lbl)
    check('no page errors', not errors, errors[:3])
    pg.screenshot(path=os.path.join(SHOTS, 'v257.png'))
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
