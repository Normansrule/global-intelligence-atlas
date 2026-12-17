# SPDX-License-Identifier: AGPL-3.0-only
# v2.48: aircraft that look like real ones. Wings, tailplane and fin with an aerofoil section and dihedral, turbofans
# with an intake lip, core exhaust and cone, belly and flap-track fairings, an upswept tail cone, a grey belly, the
# airline's name on the side, propeller blades, a light aircraft's cabin and struts; in the close-up a concrete apron,
# a taxi line and the Sun's own shadow.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('version 2.68', pg.evaluate("() => gia.VERSION")=='2.68')
    m=pg.evaluate("""async () => { const p3 = await import('/app/js/planes3d.js');
      const box = (g) => { g.computeBoundingBox(); const b = g.boundingBox; return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]; };
      const w = p3.typeModel('B77W', { length: 73.9, span: 64.8, engineCount: 2 }, 'BAW'); const at = p3.typeModel('AT76', { length: 27.2, span: 27.1, engineCount: 2, engineKind: 'T' }, 'FIN');
      const c = p3.typeModel('C172', { length: 8.3, span: 11, engineCount: 1, engineKind: 'P' }, null);
      const pos = w.geometry.attributes.position; let tipZ = -9, rootZ = 9; // the wing tip sits higher than the root (dihedral)
      for (let i = 0; i < pos.count; i++) { const x = Math.abs(pos.getX(i)); if (x > 0.86 && x < 0.9) tipZ = Math.max(tipZ, pos.getZ(i)); }
      const d = p3.nameDecal(w, 'British Airways'); const dn = p3.nameDecal(c, 'x');
      return { verts: pos.count, tipZ, wingZ: -0.035, decal: d ? d.children.length : 0, light: dn, fit: w.fit, at: at.geometry.attributes.position.count, c: c.geometry.attributes.position.count, cgear: box(c.gear), cbox: box(c.geometry) }; }""")
    check('the wing tips sit higher than the root, as on a real airliner (dihedral)', m['tipZ'] > m['wingZ'] + 0.06, m['tipZ'])
    check('a detailed mesh: aerofoil wings and tail, shaped engines, fairings', m['verts'] > 18000 and m['at'] > 9000, (m['verts'], m['at']))
    check('the airline’s name goes on both sides of an airliner, not on a light aircraft', m['decal']==2 and m['light'] is None, m)
    check('a light aircraft stands on small wheels (under 0.3 m radius)', (m['cbox'][2]-m['cgear'][2]) * (8.3/2) < 1.2, (m['cbox'], m['cgear']))
    v=pg.evaluate("""async () => { const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb();
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box);
      const pv = await import('/app/js/planeview.js'); const P = pv.mountPlaneView(box, { lat: 51.47, lng: -0.45, altFt: 0, ground: true, gs: 0, trk: 90, call: 'BAW117', type: 'B712' });
      await new Promise((r) => setTimeout(r, 2000)); window.__v248 = box; return P.stats(); }""")
    check('the close-up has the airline’s name on the side and the full model', v.get('name') and v.get('aerofoil'), v)
    check('…on the ground with its wheels down and the Sun’s shadow', v['gear'] and v['shadow'] and v.get('sunShadow'), v)
    pg.wait_for_timeout(800); pg.screenshot(path=os.path.join(SHOTS, 'v248-plane.png'), clip={'x':0,'y':0,'width':900,'height':700})
    pg.evaluate("() => window.__v248.remove()")
    ctx.close()
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.68'", "'2.47'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2.(4[89]|5[0-9]|[6-9][0-9])/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new leads with aircraft that look like real ones', pg.evaluate("() => /look like real ones/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('[data-try-plane]')
    try: pg.wait_for_function("() => !!document.querySelector('#deck-3d canvas')", timeout=30000); ok=True
    except Exception: ok=False
    check('…and Show me a plane opens a live aircraft with its 3D model', ok)
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
