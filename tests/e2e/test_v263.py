# SPDX-License-Identifier: AGPL-3.0-only
# v2.63: a city closer to real life. Buildings and trees shade each other (a shadow map drawn from the Sun each time it
# moves), the sky over a tilted street follows the atlas clock (so the Sun clock turns the sky to day or night), and the
# city view has a one-click way to the real photographed 3D buildings with your own key. Runs with the page's own
# security policy in force, and fails on any shader error.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');localStorage.setItem('gia-theme','dark')}catch(e){}"
LA=51.5; LO=-0.1
def way(els, tags, pts):
    els.append({'type':'way','id':len(els)+10,'tags':tags,'geometry':[{'lat':LA+y/111320,'lon':LO+x/(111320*0.6225)} for x,y in pts+[pts[0]]]})
# A 40 m tower and, north-west of it, a 6 m block whose roof lies in the tower's shadow when the Sun is 45° up in the
# south-east; a second 6 m block to the south-west that nothing shades.
def street():
    els=[]
    way(els, {'building':'office','height':'40'}, [(0,0),(10,0),(10,10),(0,10)])
    way(els, {'building':'office','height':'6','roof:shape':'flat'}, [(-20,20),(-10,20),(-10,30),(-20,30)])
    way(els, {'building':'office','height':'6','roof:shape':'flat'}, [(-40,-20),(-30,-20),(-30,-10),(-40,-10)])
    return els
RENDER="""async ([els, sun, bake, pts]) => { const { THREE } = await import('/app/vendor/vendor.min.mjs'); const w = await import('/app/js/world.js');
  let cv = document.querySelector('#__sm'); if (!cv) { cv = document.createElement('canvas'); cv.width = 1200; cv.height = 600; cv.id = '__sm'; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(cv); }
  const r = window.__smR ??= new THREE.WebGLRenderer({ canvas: cv, antialias: false, stencil: true, preserveDrawingBuffer: true }); r.setSize(1200, 600, false);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0xa9c8e6); const world = w.buildWorld(els, 51.5, -0.1, []); sc.add(world.group);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0xb0b4aa })); g.position.z = -0.05; sc.add(g);
  const cam = new THREE.OrthographicCamera(-80, 80, 40, -40, 1, 1000); cam.position.set(0, 0, 400); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
  const s = new THREE.Vector3(...sun); world.update({ night: 0, camLocal: new THREE.Vector3(0, 0, 60), sunLocal: s, haze: 9000, hour: 12 });
  const baked = bake ? world.bakeShadows(r, s, 1024) : false; r.render(sc, cam);
  const gl = r.getContext(); const at = ([x, y]) => { const px = new Uint8Array(4); gl.readPixels(Math.round((x + 80) * 7.5), Math.round((y + 40) * 7.5), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px].slice(0, 3); };
  const out = { baked, ...world.stats(), px: pts.map(at) }; world.dispose(); return out; }"""
lum=lambda c: sum(c)/3
SE=[0.5,-0.5,0.70711]; NW=[-0.5,0.5,0.70711]
errors=[]; shader=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.sunclock", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    # ---- buildings shade each other
    PTS=[[-15,25],[-35,-15],[-17,27]]
    off=pg.evaluate(RENDER, [street(), SE, False, PTS])
    on=pg.evaluate(RENDER, [street(), SE, True, PTS])
    pg.screenshot(path=os.path.join(SHOTS, 'v263-shademap.png'), clip={'x':0,'y':0,'width':1200,'height':600})
    check('the shadow map is drawn from the Sun', on['baked'] and on['shadowMap'] and on['bakes']==1, {k:on.get(k) for k in ('baked','shadowMap','bakes')})
    check('the low roof in the tower’s shadow turns dark (before v2.63 it stayed sunlit)', lum(on['px'][0]) < lum(off['px'][0]) - 12 and lum(on['px'][2]) < lum(off['px'][2]) - 12, (on['px'], off['px']))
    check('…the roof nothing shades keeps its sunlight', abs(lum(on['px'][1]) - lum(off['px'][1])) < 4, (on['px'][1], off['px'][1]))
    nw=pg.evaluate(RENDER, [street(), NW, True, PTS])
    check('with the Sun in the north-west the same roof is in sunlight again', abs(lum(nw['px'][0]) - lum(off['px'][0])) < 6, (nw['px'][0], off['px'][0]))
    low=pg.evaluate(RENDER, [street(), [0.5,-0.5,-0.2], True, PTS])
    check('no shadow map when the Sun is below the horizon', not low['baked'] and not low['shadowMap'])
    pg.evaluate("() => document.querySelector('#__sm').remove()")
    # ---- in the app: a street close-up (mocked map data)
    pg.evaluate("void gia.globe.pointOfView({lat:48.8566,lng:2.3522,altitude:0.0003},0)")
    pg.wait_for_function("() => gia.closeup && gia.closeup()?.stats().world", timeout=60000)
    pg.wait_for_function("() => !document.querySelector('#sunclock').hidden", timeout=15000)
    pg.evaluate("() => gia.sunclock.set('jun', 720)"); pg.wait_for_function("() => gia.closeup().stats().world.shadowMap", timeout=15000)
    b1=pg.evaluate("() => gia.closeup().stats().world.bakes")
    pg.evaluate("() => gia.sunclock.set('jun', 720)"); pg.wait_for_timeout(1500)
    b2=pg.evaluate("() => gia.closeup().stats().world.bakes")
    pg.evaluate("() => gia.sunclock.set('jun', 900)"); pg.wait_for_timeout(1500)
    b3=pg.evaluate("() => gia.closeup().stats().world.bakes")
    check('the close-up city draws its shadow map, and only again when the Sun moves', b1>=1 and b2==b1 and b3==b1+1, (b1,b2,b3))
    pg.evaluate("() => gia.sunclock.set('dec', 1380)"); pg.wait_for_timeout(1500)
    check('at night there is no shadow map', not pg.evaluate("() => gia.closeup().stats().world.shadowMap"))
    # ---- the sky over a tilted street follows the atlas clock
    pg.evaluate("async () => { await gia.tilt(50); }"); pg.wait_for_timeout(1200)
    up="() => { const s = gia.tilter().sky().sun; const c = gia.globe.getCoords(48.8566, 2.3522, 0); const l = Math.hypot(c.x, c.y, c.z); const m = Math.hypot(...s); return (s[0] * c.x + s[1] * c.y + s[2] * c.z) / l / m; }"
    night=pg.evaluate(up)
    pg.evaluate("() => gia.sunclock.set('jun', 720)"); pg.wait_for_timeout(1800)
    noon=pg.evaluate(up)
    check('the tilted sky’s Sun is below Paris at 23:00 and high over it at noon on 21 June (the clock moves it)', night < -0.1 and noon > 0.85, (night, noon))
    pg.screenshot(path=os.path.join(SHOTS, 'v263-street.png'))
    # ---- one click to the real photographed city
    hud=pg.evaluate("() => { const b = document.querySelector('[data-city-real]'); return b && !b.hidden && getComputedStyle(b).display !== 'none'; }")
    check('the city view offers Real-life 3D when no key is set', hud)
    pg.click('[data-city-real]'); pg.wait_for_timeout(900)
    f=pg.evaluate("() => ({ kind: document.querySelector('#city-src-kind').value, key: !document.querySelector('#city-src-key').hidden, focus: document.activeElement?.id, help: document.querySelector('#city-src-help')?.textContent ?? '' })")
    check('…which opens Map → 3D cities with Google chosen, its steps shown and the key box ready', f['kind']=='google' and f['key'] and f['focus']=='city-src-key' and 'Map Tiles API' in f['help'], f)
    check('no shader failed to compile', not shader, shader[:2])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
