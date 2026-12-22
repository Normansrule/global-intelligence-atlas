# SPDX-License-Identifier: AGPL-3.0-only
# v2.50: real 3D aircraft. The plane close-up loads a detailed model of the exact type (the Flightradar24 3D view set,
# made from FlightGear's aircraft, GPL-2.0), scaled to the type's real length, a close relative when the type has no
# model of its own, with landing gear added under airliners. Runs with the page's own Content Security Policy in force,
# because the loader must work without WebAssembly or eval.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');localStorage.setItem('gia-theme','dark')}catch(e){}"
MOUNT="""async ([t, c, ground]) => { const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb(); window.__v250?.remove();
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box); window.__v250 = box;
  const pv = await import('/app/js/planeview.js'); const P = pv.mountPlaneView(box, { lat: 51.47, lng: -0.45, altFt: ground ? 0 : 3000, ground, gs: 0, trk: 90, call: c, type: t });
  for (let i = 0; i < 80 && P.stats().realWanted && !P.stats().real && !P.stats().realErr; i++) await new Promise((r) => setTimeout(r, 500));
  await new Promise((r) => setTimeout(r, 1200)); const s = P.stats(); s.note = box.querySelector('.pv-note')?.textContent ?? ''; return s; }"""
errors=[]; csp=[]
# ---------------------------------------------------------------- files on record
credits=open(os.path.join(ROOT, 'site/app/models/aircraft/CREDITS.md')).read()
models=sorted(f[:-4] for f in os.listdir(os.path.join(ROOT, 'site/app/models/aircraft')) if f.endswith('.glb'))
check('every model file is credited with its FlightGear source', all(f'`{m}.glb`' in credits for m in models) and len(models) >= 35, (len(models), [m for m in models if f'`{m}.glb`' not in credits]))
check('the models’ own licence (GPL-2.0) is in LICENSES', 'GNU GENERAL PUBLIC LICENSE' in open(os.path.join(ROOT, 'LICENSES/fr24-3d-models-GPL-2.0.txt')).read() and 'Version 2' in open(os.path.join(ROOT, 'LICENSES/fr24-3d-models-GPL-2.0.txt')).read())
own=[m for m in models if not m.startswith('p-')]  # the v2.50 set, the helicopters (h-) and the business jets (j-); the v2.74 p- aircraft are checked by their own test
check('the set stays small enough to serve (under 70 MB with the v2.74 helicopters, none over 4 MB)', sum(os.path.getsize(os.path.join(ROOT, 'site/app/models/aircraft', m + '.glb')) for m in own) < 70e6 and max(os.path.getsize(os.path.join(ROOT, 'site/app/models/aircraft', m + '.glb')) for m in models) < 4e6)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text and ('WebAssembly' in m.text or 'eval' in m.text) else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    t=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const files = [...new Set(Object.values(pm.REAL).map((r) => r[0]))];
      const ok = await Promise.all(files.map((f) => fetch(pm.realModel(Object.keys(pm.REAL).find((k) => pm.REAL[k][0] === f)).url, { method: 'HEAD' }).then((r) => r.ok, () => false)));
      return { missing: files.filter((f, i) => !ok[i]), n: Object.keys(pm.REAL).length, w: pm.realModel('b77w'), a: pm.realModel('A320'), none: pm.realModel('T204') }; }""")
    check('every type in the table points at a model file that is there', not t['missing'] and t['n'] >= 60, t['missing'])
    check('a type with no model of its own names the relative it borrows (777-300ER → 777-300)', t['w']['file'] == 'b773' and t['w']['as'] == '777-300' and t['a']['as'] is None, t)
    check('…and a type with no model at all has none', t['none'] is None)
    s=pg.evaluate(MOUNT, ['A320', 'DLH4AB', True])
    r=s.get('real') or {}
    check('the A320 close-up is the real model, loaded under the page’s own security policy', r.get('file') == 'a320' and not s.get('realErr') and r.get('textured') and r.get('meshes', 0) >= 5, s)
    check('…at the A320’s real length (37.6 m) and a span close to its real 34–36 m', abs(r.get('L', 0) - 37.6) < 0.05 and 31 < r.get('S', 0) < 37, r)
    check('…standing on added landing gear, with the Sun’s shadow', s.get('gear') and s.get('shadow') and s.get('sunShadow'), s)
    check('…and the card says it is the type’s model in the maker’s colours, not the airline’s paint', 'detailed 3D model of the type' in s['note'] and 'not the airline' in s['note'], s['note'])
    pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(SHOTS, 'v250-a320.png'), clip={'x':0,'y':0,'width':900,'height':640})
    s=pg.evaluate(MOUNT, ['B77W', 'BAW117', True]); r=s.get('real') or {}
    check('a 777-300ER is drawn with the 777-300 model, stretched to its 73.9 m and saying so', r.get('file') == 'b773' and abs(r.get('L', 0) - 73.9) < 0.05 and 'close relative the 777-300' in s['note'], (r, s['note'][:200]))
    pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(SHOTS, 'v250-b77w.png'), clip={'x':0,'y':0,'width':900,'height':640})
    s=pg.evaluate(MOUNT, ['EC35', 'CHX1', True])
    check('the helicopter stands on its own skids (no added wheels)', (s.get('real') or {}).get('file') == 'h-ec135' and not s.get('gear'), s)
    s=pg.evaluate(MOUNT, ['T204', 'BAW117', True])
    check('a type with no model keeps the drawn one, with the airline’s name on the side', not s.get('real') and not s.get('realWanted') and s.get('name') and s.get('aerofoil'), s)
    pg.evaluate("() => window.__v250?.remove()")
    ctx.close()
    # ---------------------------------------------------------------- What's new
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.76'", "'2.49'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2\.[5-9][0-9]/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new leads with real 3D aircraft', pg.evaluate("() => /Real 3D aircraft/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('[data-try-plane]')
    try: pg.wait_for_function("() => !!document.querySelector('#deck-3d canvas')", timeout=30000); ok=True
    except Exception: ok=False
    check('…and Show me a plane opens a live airliner in 3D', ok)
    ctx.close()
    check('no page errors and no security-policy refusals', not errors and not csp, (errors[:3], csp[:2]))
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
