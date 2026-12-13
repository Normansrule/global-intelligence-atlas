# SPDX-License-Identifier: AGPL-3.0-only
# v2.47: a more lifelike sky (the naked-eye stars from the HYG catalogue at their true place, brightness and colour;
# star names and constellation figures in space), aircraft and ships lit by the whole sky with more detail (windows,
# doors, engine fans, landing gear; a rippled sea that mirrors the sky; cabin windows), and city close-ups with sky light.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.62');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
errors=[]
# ---------------------------------------------------------------- the data, read straight from the files
st=json.load(open(os.path.join(ROOT, 'site/app/data/stars.json')))
s0=st['stars'][0]; names={n for _, n in st['names']}
check('8,920 naked-eye stars (magnitude 6.5 and brighter), brightest first', len(st['stars'])==8920 and all(r[2] <= 6.5 for r in st['stars']) and st['stars'][0][2] <= st['stars'][-1][2], len(st['stars']))
check('Sirius is the brightest, at its catalogue place (RA 101.29°, Dec −16.72°)', abs(s0[0]-101.29)<0.05 and abs(s0[1]+16.72)<0.05 and abs(s0[2]+1.44)<0.02, s0)
check('the bright stars carry their names (Vega, Betelgeuse, Polaris is too faint for the list)', {'Sirius','Vega','Betelgeuse','Rigel','Canopus'} <= names and 'CC BY-SA 4.0' in st['license'], sorted(names)[:8])
con=json.load(open(os.path.join(ROOT, 'site/app/data/constellations.json')))['constellations']
check('all 88 constellations, each with its figure and where its name goes', len(con)==88 and all(c['l'] and len(c['at'])==2 for c in con.values()) and con['Ori']['n']=='Orion', len(con))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.cosmos", timeout=60000)
    check('version 2.62', pg.evaluate("() => gia.VERSION")=='2.62')
    pg.wait_for_function("() => gia.cosmos.starField.count > 0", timeout=30000); pg.wait_for_timeout(1500)
    try: pg.wait_for_function("() => gia.cosmos.starField.visible", timeout=20000) # v2.49: the sky engine loads when the browser is idle (up to 5 s), later under slow software graphics
    except Exception: pass
    f=pg.evaluate("() => gia.cosmos.starField")
    check('the stars are drawn behind the globe at night', f['count']==8920 and f['visible'], f)
    check('…without the constellation figures, which belong to space', not f['lines'] and not f['labels'], f)
    c=pg.evaluate("async () => { const m = await import('/app/js/cosmos.js'); return [m.starRgb(-0.3), m.starRgb(0.65), m.starRgb(1.6)]; }")
    check('star colours follow the colour index: blue-white hot stars, yellow-white Sun-like, orange-red cool', c[0][2] > c[0][0] and c[2][0] > c[2][2] + 0.25 and abs(c[1][0]-1) < 0.01 and c[1][2] > 0.8, c)
    # ---------------------------------------------------------------- space: names and figures
    pg.evaluate("() => gia.cosmos.explore('system', { instant: true })"); pg.wait_for_function("() => gia.cosmos.starField.lines", timeout=20000); pg.wait_for_timeout(2500)
    f=pg.evaluate("() => gia.cosmos.starField")
    check('in space the 88 constellations are drawn and named, with the brightest stars', f['constellations']==88 and f['lines'] and len(f['labels']) >= 5 and any(x.isupper() or x[0].isupper() for x in f['labels']), f)
    check('…only once where two stars look like one (Rigil Kentaurus and Toliman)', pg.evaluate("() => [...document.querySelectorAll('.sky-star')].filter((e) => /Rigil Kentaurus|Toliman/.test(e.textContent)).length") == 1)
    pg.screenshot(path=os.path.join(SHOTS, 'v247-sky.png'))
    pg.click('.space-bar .sb-stars'); pg.wait_for_timeout(800)
    f2=pg.evaluate("() => gia.cosmos.starField"); pressed=pg.get_attribute('.space-bar .sb-stars', 'aria-pressed')
    check('Stars on the space bar turns the names and figures off (the stars stay)', not f2['lines'] and not f2['labels'] and f2['visible'] and pressed=='false', (f2, pressed))
    pg.click('.space-bar .sb-stars'); pg.wait_for_timeout(300)
    pg.evaluate("() => gia.cosmos.explore('jupiter', { instant: true })"); pg.wait_for_timeout(3000)
    hidden=pg.evaluate("""() => { const r = document.querySelector('#globe canvas, canvas').getBoundingClientRect(); const { B } = gia.cosmos.debug(); return [...document.querySelectorAll('.sky-labels span')].filter((e) => !e.hidden).length; }""")
    check('…and they come back, round Jupiter too', hidden >= 1, hidden)
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_timeout(1500)
    # ---------------------------------------------------------------- aircraft and ships lit by the sky
    v=pg.evaluate("""async () => { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box);
      const a = document.createElement('div'); const s = document.createElement('div'); box.append(a, s);
      const pv = await import('/app/js/planeview.js'); const sv = await import('/app/js/shipview.js'); const p3 = await import('/app/js/planes3d.js');
      const P = pv.mountPlaneView(a, { lat: 51.47, lng: -0.45, altFt: 0, ground: true, gs: 0, trk: 90, call: 'BAW117', cat: 'A5' });
      const S = sv.mountShipView(s, { length: 300, width: 48, draught: 14, type: 70 }, { cls: 'container' });
      await new Promise((r) => setTimeout(r, 1500));
      const m = p3.typeModel('B77W', { length: 73.9, span: 64.8 }, null);
      const out = { plane: P.stats(), ship: S.stats(), gear: !!m.gear && m.gear.boundingBox.min.z < m.geometry.boundingBox.min.z, verts: m.geometry.attributes.position.count };
      window.__v247 = { a, s }; return out; }""")
    check('the aircraft is lit by the whole sky through a filmic curve, with a shadow under it', v['plane']['filmic'] and v['plane']['env'] and v['plane']['shadow'], v)
    check('an aircraft of unknown type still gets the detailed model, wheels down on the ground', v['plane']['gear'] and v['plane']['verts'] > 10000, v)
    check('the detailed model has windows, doors, fans and landing gear below the fuselage', v['gear'] and v['verts'] > 10000, v)
    check('the ship sits on a rippled sea that mirrors the sky', v['ship']['filmic'] and v['ship']['env'] and v['ship']['ripples'], v)
    pg.wait_for_timeout(1000); pg.screenshot(path=os.path.join(SHOTS, 'v247-closeups.png'))
    pg.evaluate("() => window.__v247.a.parentElement.remove()")
    ctx.close()
    # ---------------------------------------------------------------- What's new
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.62'", "'2.46'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2.(4[789]|5[0-9]|[6-9][0-9])/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new keeps the lifelike sky, planes, ships and cities', pg.evaluate("() => /A more lifelike sky/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('[data-try-stars]'); pg.wait_for_function("() => document.body.classList.contains('in-space')", timeout=20000)
    check('…and its button flies out to look at the stars', True)
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
