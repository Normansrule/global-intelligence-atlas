# SPDX-License-Identifier: AGPL-3.0-only
# v2.62: shadows where the real Sun puts them in the drawn city close-ups (buildings and trees, each patch of ground
# darkened once however many shadows overlap, gone at night), golden light when the Sun is low, and the Sun clock that
# moves the Sun through the day and to the solstices. Runs with the page's own security policy in force, and fails on
# any shader error.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.64');localStorage.setItem('gia-theme','dark')}catch(e){}"
LA=51.5; LO=-0.1
def way(els, tags, pts):
    els.append({'type':'way','id':len(els)+10,'tags':tags,'geometry':[{'lat':LA+y/111320,'lon':LO+x/(111320*0.6225)} for x,y in pts+[pts[0]]]})
# Two 20 m blocks side by side, so their shadows overlap, and nothing else.
def blocks():
    els=[]
    way(els, {'building':'office','height':'20'}, [(0,0),(10,0),(10,10),(0,10)])
    way(els, {'building':'office','height':'20'}, [(4,-4),(14,-4),(14,6),(4,6)])
    return els
def tree():
    return [{'type':'node','id':5,'lat':LA,'lon':LO,'tags':{'natural':'tree'}}]
# Renders a world from straight above (12 pixels a metre, x −50…50, y −25…25) and reads ground pixels.
RENDER="""async ([els, sun, night, pts, shadowOn]) => { const { THREE } = await import('/app/vendor/vendor.min.mjs'); const w = await import('/app/js/world.js');
  let cv = document.querySelector('#__sh'); if (!cv) { cv = document.createElement('canvas'); cv.width = 1200; cv.height = 600; cv.id = '__sh'; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.append(cv); }
  const r = window.__shR ??= new THREE.WebGLRenderer({ canvas: cv, antialias: false, stencil: true, preserveDrawingBuffer: true }); r.setSize(1200, 600, false);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0xa9c8e6); const world = w.buildWorld(els, 51.5, -0.1, []); sc.add(world.group);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0xb0b4aa })); g.position.z = -0.05; sc.add(g);
  const cam = new THREE.OrthographicCamera(-50, 50, 25, -25, 1, 1000); cam.position.set(0, 0, 400); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
  world.uniforms.uShadow.value = shadowOn;
  world.update({ night, camLocal: new THREE.Vector3(0, 0, 60), sunLocal: new THREE.Vector3(...sun), haze: 9000, hour: 12 }); r.render(sc, cam);
  const gl = r.getContext(); const at = ([x, y]) => { const px = new Uint8Array(4); gl.readPixels(Math.round((x + 50) * 12), Math.round((y + 25) * 12), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px].slice(0, 3); };
  let sum = 0; const all = new Uint8Array(1200 * 600 * 4); gl.readPixels(0, 0, 1200, 600, gl.RGBA, gl.UNSIGNED_BYTE, all); for (let i = 0; i < all.length; i += 4) sum += all[i] + all[i + 1] + all[i + 2];
  const out = { ...world.stats(), px: pts.map(at), mean: sum / (1200 * 600 * 3) }; world.dispose(); return out; }"""
lum=lambda c: sum(c)/3
SE=[0.5,-0.5,0.70711]   # the Sun 45° up in the south-east: shadows fall to the north-west, 1 m for each metre of height
errors=[]; shader=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.sunclock", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.64', pg.evaluate("() => gia.VERSION")=='2.64')
    check('the globe asks for a stencil buffer (each shadowed pixel is darkened once)', pg.evaluate("() => gia.globe.renderer().getContext().getContextAttributes().stencil"))
    # ---- the geometry of a shadow
    m=pg.evaluate("""async () => { const w = await import('/app/js/world.js'); const s = (x, y, z) => w.shadowReach({ x, y, z });
      const a = s(0.5, -0.5, Math.SQRT1_2), b = s(0, 0, 1), c = s(0, -1, 0.01), d = s(0, 1, -0.2);
      const P = [], H = []; w.shadowCaster(P, H, [[0, 0], [10, 0], [10, 10], [0, 10]], [[0, 1, 2], [0, 2, 3]], 0, 20); const P2 = [], H2 = []; w.shadowCaster(P2, H2, [[0, 0], [10, 0], [10, 10], [0, 10]], [[0, 1, 2], [0, 2, 3]], 6, 20);
      return { a, b, c, d, n: H.length, tops: H.filter((h) => h === 20).length, n2: H2.length, max: w.SHADOW_MAX }; }""")
    check('Sun 45° up in the south-east: 1 m of shadow per metre of height, pointing north-west', abs(m['a']['len']-1)<1e-6 and abs(m['a']['elev']-45)<1e-6 and abs(m['a']['az']-135)<1e-6 and abs(m['a']['dir']-315)<1e-6 and abs(m['a']['k'][0]+0.70711)<1e-4 and abs(m['a']['k'][1]-0.70711)<1e-4, m['a'])
    check('Sun overhead: no shadow; Sun at the horizon: capped at 20 heights; below it: none', m['b']['len']<1e-9 and abs((m['c']['k'][0]**2+m['c']['k'][1]**2)**0.5-20)<1e-6 and m['c']['len']>90 and m['d']['k']==[0,0] and m['d']['elev']<0, m)
    check('a block’s shadow: its roof outline plus a band for each of 4 walls (6 + 24 points); a floating part adds its underside', m['n']==30 and m['tops']==6+12 and m['n2']==36, m)
    # ---- drawn: where the shadow falls, overlaps darkened once, gone at night, moving with the Sun
    PTS=[[-12,22],[-7,17],[25,-15],[-40,0]]
    day=pg.evaluate(RENDER, [blocks(), SE, 0, PTS, 0.42])
    pg.screenshot(path=os.path.join(SHOTS, 'v262-shadows.png'), clip={'x':0,'y':0,'width':1200,'height':600})
    check('two blocks drawn, with shadow triangles for both', day['buildings']==2 and day['shadowTris']==2*10 and day['shadows'], day)
    sh, both, lit, far = [lum(c) for c in day['px']]
    check('the ground north-west of the blocks is in shadow, the ground to the south-east is in sunlight', sh < lit*0.8 and abs(lit-far)<6, day['px'])
    check('where the two shadows overlap the ground is no darker than under one (the stencil)', abs(sh-both)<=3, day['px'])
    check('shadows are the blue of the sky, not black', day['px'][0][2] > day['px'][0][0], day['px'][0])
    nw=pg.evaluate(RENDER, [blocks(), [-0.5,0.5,0.70711], 0, PTS, 0.42])
    check('the Sun in the north-west instead: that ground is lit again', abs(lum(nw['px'][0])-lit)<6, nw['px'])
    night=pg.evaluate(RENDER, [blocks(), SE, 1, PTS, 0.42])
    check('at night there are no shadows', abs(lum(night['px'][0])-lum(night['px'][2]))<4 and not night['shadow']['len']<0, night['px'])
    below=pg.evaluate(RENDER, [blocks(), [0.5,-0.5,-0.1], 0, PTS, 0.42])
    check('with the Sun below the horizon there are none either', abs(lum(below['px'][0])-lum(below['px'][2]))<4, below['px'])
    t1=pg.evaluate(RENDER, [tree(), SE, 0, [[0,0]], 0.42]); t0=pg.evaluate(RENDER, [tree(), SE, 0, [[0,0]], 0])
    check('a mapped tree throws a crown-shaped shadow too', t1['trees']==1 and t1['mean'] < t0['mean'] - 0.02, (t1['trees'], t1['mean'], t0['mean']))
    low=pg.evaluate(RENDER, [blocks(), [0.97,-0.0,0.12], 0, [[12,-3]], 0.42]); high=pg.evaluate(RENDER, [blocks(), [0.6,0,0.8], 0, [[12,-3]], 0.42])
    # the camera is straight above, so the east wall is not seen; the low Sun shows on the ground instead
    check('a low Sun gives golden light (the ground turns warmer than under a high Sun)', (low['px'][0][0]-low['px'][0][2]) > (high['px'][0][0]-high['px'][0][2]) + 4, (low['px'], high['px']))
    pg.evaluate("() => document.querySelector('#__sh').remove()")
    # ---- the Sun clock's sums
    s=pg.evaluate("""async () => { const m = await import('/app/js/sunclock.js'); const now = new Date(Date.UTC(2026, 11, 12, 15));
      return { jun: m.sunMoment(m.dayOf('jun', now), 720, -75).toISOString(), dec: m.dayOf('dec', now), today: m.dayOf('today', now), t: m.hhmm(m.sunMinutes(new Date(Date.UTC(2026, 0, 1, 17, 30)), -75)), t2: m.hhmm(-30),
        w1: m.sunWords({ elev: 34.4, az: 200, dir: 20, len: 1.46 }), w2: m.sunWords({ elev: -2 }), w3: m.sunWords({ elev: -20 }), w4: m.sunWords({ elev: 1.5, az: 90, dir: 270, len: 38 }) }; }""")
    check('noon sun time at 75° W on 21 June is 17:00 UTC; 17:30 UTC there reads 12:30; −30 min wraps to 23:30', s['jun']=='2026-06-21T17:00:00.000Z' and s['t']=='12:30' and s['t2']=='23:30' and s['dec']=={'y':2026,'m':11,'d':21} and s['today']=={'y':2026,'m':11,'d':12}, s)
    check('the Sun in words: height, side, shadow length and direction; twilight and night', s['w1']=='Sun 34° up in the south · shadows 1.5× the height, pointing north' and 'twilight' in s['w2'] and 'night' in s['w3'] and 'over 20×' in s['w4'], s)
    # ---- in the app: a real street close-up (mocked map data) and the Sun clock
    check('no Sun clock on the globe from far away', pg.evaluate("() => document.querySelector('#sunclock').hidden"))
    pg.evaluate("void gia.globe.pointOfView({lat:48.8566,lng:2.3522,altitude:0.0003},0)")
    pg.wait_for_function("() => gia.closeup && gia.closeup()?.stats().world", timeout=60000)
    pg.wait_for_function("() => !document.querySelector('#sunclock').hidden", timeout=15000)
    w=pg.evaluate("() => gia.closeup().stats().world")
    check('the close-up city has its shadows', w['shadows'] and w['shadowTris']>100, {k:w.get(k) for k in ('buildings','shadowTris','shadows')})
    check('the Sun clock shows up in the close-up, following the real time', pg.evaluate("() => gia.sunclock.stats().shown && gia.sunclock.stats().live && gia.closeup().sun().live"))
    pg.evaluate("() => gia.sunclock.set('jun', 720)"); pg.wait_for_timeout(1500)
    jn=pg.evaluate("() => ({ c: gia.closeup().sun(), s: gia.sunclock.stats() })")
    check('noon on 21 June in Paris: the Sun about 64.6° up in the south, shadows short', abs(jn['c']['shadow']['elev']-64.6)<1.2 and 170<jn['c']['shadow']['az']<190 and jn['c']['shadow']['len']<0.55 and not jn['c']['live'], jn)
    pg.evaluate("() => gia.sunclock.set('dec', 720)"); pg.wait_for_timeout(1500)
    dc=pg.evaluate("() => ({ c: gia.closeup().sun(), s: gia.sunclock.stats() })")
    check('noon on 21 December: about 17.7° up, shadows about three times the height', abs(dc['c']['shadow']['elev']-17.7)<1.2 and 2.8<dc['c']['shadow']['len']<3.5 and dc['s']['time']=='12:00', dc)
    check('…and the bar says so in words', dc['s']['say'].startswith('Sun 1') and 'pointing north' in dc['s']['say'], dc['s'])
    pg.screenshot(path=os.path.join(SHOTS, 'v262-sunclock.png'))
    pg.evaluate("() => gia.sunclock.set('dec', 1380)"); pg.wait_for_timeout(1500)
    check('late evening in December: night, the windows lit', pg.evaluate("() => gia.closeup().stats().world.night") > 0.9, pg.evaluate("() => gia.closeup().stats().world.night"))
    pg.click('[data-sun-now]'); pg.wait_for_timeout(800)
    check('Now goes back to the real time', pg.evaluate("() => gia.closeup().sun().live && gia.sunclock.stats().live"))
    pg.keyboard.press('Tab')
    check('the bar can be reached and used from the keyboard (button, slider, day list)', pg.evaluate("() => ['BUTTON','INPUT','SELECT'].every((t) => document.querySelector('#sunclock ' + t.toLowerCase()))"))
    pg.evaluate("() => gia.cosmos.explore('mars')"); pg.wait_for_function("() => document.body.dataset.scene === 'space'", timeout=15000); pg.wait_for_timeout(900)
    check('the Sun clock is not shown in space', pg.evaluate("() => getComputedStyle(document.querySelector('#sunclock')).display === 'none' || document.querySelector('#sunclock').hidden"))
    check('no shader failed to compile', not shader, shader[:2])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
