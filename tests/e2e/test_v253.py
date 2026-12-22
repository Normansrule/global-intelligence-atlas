# SPDX-License-Identifier: AGPL-3.0-only
# v2.53: the city view. Leaning in as you zoom, the tilt-shift lens, live camera screens over their spots, roofs from the
# aerial photograph, and photoreal 3D Tiles placed on the globe at true scale. This build machine cannot reach Google's
# tiles (and has no key), so a made-up tileset stands in (tests/e2e/tiles, make_test_tiles.py): Draco-compressed like
# Google's, its ground 10 m above the WGS 84 ellipsoid at lower Manhattan. The aerial photo is a made-up noise picture.
# The page's Content Security Policy is left on, so the Draco decoder must run without WebAssembly.
import sys, os, math
os.environ['MOCK_PHOTO'] = '1'
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');localStorage.setItem('gia-theme','dark')}catch(e){}"
# v2.64: leaning in and the lens are off unless ticked, so this test ticks them (p:2 = settings made from v2.64 on)
LEAN="try{if(!localStorage.getItem('gia-city'))localStorage.setItem('gia-city',JSON.stringify({p:2,lean:true,lens:true,cams:true}))}catch(e){}"
TILES="try{localStorage.setItem('gia-city',JSON.stringify({p:2,lean:true,lens:true,cams:true,src:{provider:'url',url:'https://tiles.test.invalid/tileset.json'}}))}catch(e){}"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # ---------------------------------------------------------------- pure helpers
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT + LEAN)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@40.7075,-74.0110,0.0005&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.city && gia.city()", timeout=60000)
    check('version 2.76', pg.evaluate("() => gia.VERSION") == '2.76')
    h=pg.evaluate("""async () => { const m = await import('/app/js/citymode.js'); const t = await import('/app/js/citytiles.js'); const w = await import('/app/js/world.js');
      const e = t.ecef(0, 0, 0); const p = t.ecef(90, 0, 0);
      const T = (await import('/app/vendor/vendor.min.mjs')).THREE; const M = t.tilesToGlobe(new T.Matrix4(), 100, 40.7075, -74.011, 10); const g = t.ecef(40.7075, -74.011, 10); const v = new T.Vector3(...g).applyMatrix4(M); const c = gia.globe.getCoords(40.7075, -74.011, 0);
      const up = t.ecef(40.7075, -74.011, 1010); const vu = new T.Vector3(...up).applyMatrix4(M); const cu = gia.globe.getCoords(40.7075, -74.011, 1000 / 6371000);
      const east = t.ecef(40.7075, -74.011 + 1000 / (111320 * Math.cos(40.7075 * Math.PI / 180)), 10); const ve = new T.Vector3(...east).applyMatrix4(M);
      return { eq: e[0], pole: p[2], groundErr: Math.hypot(v.x - c.x, v.y - c.y, v.z - c.z) * 63710, upErr: Math.hypot(vu.x - cu.x, vu.y - cu.y, vu.z - cu.z) * 63710, eastM: Math.hypot(ve.x - v.x, ve.y - v.y, ve.z - v.z) * 63710,
        lean: [m.leanFor(0.05), m.leanFor(0.02), m.leanFor(0.002), m.leanFor(0.0004), m.leanFor(0.0001)], lens: [m.lensFor(0.01, 50), m.lensFor(0.0005, 50), m.lensFor(0.0005, 5)],
        pick: m.pickScreens([{ x: 0, y: 0, d: 3 }, { x: 10, y: 0, d: 1 }, { x: 400, y: 0, d: 2 }], 8, 150).map((s) => s.d),
        credits: t.sortCredits(['Data A; Data B', 'Data B', 'Data C; Data B', 'Data A']), tiles: w.photoTiles(40.7075, -74.011, 1000, 100).length, z: w.photoTiles(40.7075, -74.011, 1000, 100)[0].z }; }""")
    check('the WGS 84 ellipsoid: 6,378,137 m at the equator, 6,356,752 m at the pole', abs(h['eq'] - 6378137) < 0.01 and abs(h['pole'] - 6356752.314) < 0.01, h)
    check('tiles go onto the globe at true scale: the ground spot lands on the globe surface, 1 km up lands 1 km up, 1 km east is 1 km', h['groundErr'] < 0.01 and h['upErr'] < 0.5 and abs(h['eastM'] - 1000) < 2, h)
    check('the view leans in only below 130 km, to 55° near the ground', h['lean'][0] == 0 and h['lean'][1] == 0 and 20 < h['lean'][2] < 55 and h['lean'][3] == 55 and h['lean'][4] == 55, h['lean'])
    check('the lens grows as you come down and lean over', h['lens'][0] == 0 and h['lens'][1] > 0.5 and h['lens'][2] == 0, h['lens'])
    check('live screens: nearest the middle first, none on top of another', h['pick'] == [1, 2], h['pick'])
    check('tile credits: most common first, joined by semicolons', h['credits'] == 'Data B; Data A; Data C', h['credits'])
    check('the aerial photo of 2 km round a spot: at most 100 tiles, as sharp as that allows', h['tiles'] <= 100 and h['z'] >= 17, h)
    # ---------------------------------------------------------------- the open map city
    try: pg.wait_for_function("() => gia.closeup()?.stats()?.photo", timeout=60000); ok=True
    except Exception: ok=False
    st=pg.evaluate("() => gia.closeup().stats()")
    check('without a key: the open map city takes its roofs from the aerial photograph', ok and st['photo']['tiles'] > 20 and st['world']['photo'], {k: st.get(k) for k in ('photo', 'buildings')})
    pg.wait_for_timeout(2500)
    c=pg.evaluate("() => gia.city().stats()")
    check('coming down into a city, the view leans in by itself', c['lean'] > 45 and pg.evaluate("() => gia.tilter()?.get()") > 45, c)
    check('…and the tilt-shift lens comes on', c['lens'] > 0.5 and pg.evaluate("() => document.querySelector('.city-lens').classList.contains('on')"), c)
    check('the city bar says true scale and open map 3D', pg.evaluate("() => { const h = document.querySelector('.city-hud'); return !h.hidden && /true scale/.test(h.textContent) && /Open map 3D/.test(h.textContent); }"))
    try: pg.wait_for_function("() => document.querySelectorAll('.cam-screen').length >= 3", timeout=30000); ok=True
    except Exception: ok=False
    sc=pg.evaluate("() => [...document.querySelectorAll('.cam-screen')].map((e) => ({ n: e.querySelector('.cap').textContent, img: e.querySelector('img')?.src ?? '', x: e.getBoundingClientRect().x }))")
    check('live camera screens float over their spots in the city', ok and len(sc) >= 3 and all(s['n'] for s in sc), sc[:3])
    check('…each showing the camera’s own latest picture', all(s['img'].startswith('http') or s['img'] == '' for s in sc) and any(s['img'] for s in sc), sc[:3])
    pg.screenshot(path=os.path.join(SHOTS, 'v253-open-city.png'))
    pg.locator('.cam-screen').first.click(); pg.wait_for_timeout(800)
    check('clicking a screen opens that camera', pg.evaluate("() => /Live camera/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.keyboard.press('Escape')
    # your own tilt wins
    pg.evaluate("() => gia.tilt(20)"); pg.wait_for_timeout(600)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.709, lng: -74.01, altitude: 0.0004 }, 0)"); pg.wait_for_timeout(800)
    check('a tilt you set yourself is left alone', abs(pg.evaluate("() => gia.tilter().get()") - 20) < 0.5, pg.evaluate("() => gia.city().stats()"))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7, lng: -74, altitude: 0.5 }, 0)"); pg.wait_for_timeout(900)
    cs=pg.evaluate("() => gia.city().stats()")
    check('back up high the city view lets go (your own tilt is kept) and the lens goes', cs['lean'] == 0 and cs['manual'] is False and cs['lens'] == 0 and abs(pg.evaluate("() => gia.tilter().get()") - 20) < 0.5, cs)
    pg.evaluate("() => gia.tilt(0)"); pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7075, lng: -74.011, altitude: 0.0005 }, 0)"); pg.wait_for_timeout(1500)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7075, lng: -74.011, altitude: 0.0004 }, 0)"); pg.wait_for_timeout(1200)
    check('…and leans in again next time you come down', pg.evaluate("() => gia.tilter().get()") > 45, pg.evaluate("() => gia.city().stats()"))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7, lng: -74, altitude: 0.5 }, 0)"); pg.wait_for_timeout(900)
    check('…and straightens up on the way out', pg.evaluate("() => gia.tilter().get()") == 0, pg.evaluate("() => gia.city().stats()"))
    check('…and the screens and city bar are gone', pg.evaluate("() => document.querySelector('.city-cams').hidden && document.querySelector('.city-hud').hidden"))
    # settings
    pg.click('[data-sect="map"], button[aria-label="Map"]') if pg.locator('[data-sect="map"]').count() else None
    check('Map → 3D cities offers Google, Cesium ion and any 3D Tiles address', pg.evaluate("() => [...document.querySelectorAll('#city-src-kind option')].map((o) => o.value).join(',')") == ',google,ion,url')
    ctx.close()
    # ---------------------------------------------------------------- photoreal 3D Tiles (a stand-in tileset)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT + TILES)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@40.7075,-74.0110,0.02&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.city && gia.city()", timeout=60000)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7075, lng: -74.011, altitude: 0.0006 }, 0)")
    try: pg.wait_for_function("() => gia.city().tiles.stats().measured && Math.abs(gia.city().tiles.stats().ground - 10) < 0.5", timeout=60000); ok=True
    except Exception: ok=False
    t=pg.evaluate("() => gia.city().tiles.stats()")
    check('the photoreal tiles stream in (Draco meshes decoded with no WebAssembly, under the page’s security policy)', ok and t['tiles'] >= 1 and not t['error'], t)
    check('…the ground under the view is measured (10 m above the ellipsoid here) and laid on the globe’s surface', ok and abs(t['ground'] - 10) < 0.5, t)
    check('…and the globe’s own surface steps aside under them', t['covering'] and not pg.evaluate("() => { let g = null; const m = gia.globe.globeMaterial(); gia.globe.scene().traverse((o) => { if (o.material === m) g = o; }); return g.parent.visible; }"), t)
    check('the open map city steps aside for the photographed one', pg.evaluate("() => gia.closeup()?.stats()?.street") in (False, None))
    check('the city bar says Photoreal 3D, with the tiles’ credits on the map', pg.evaluate("() => /Photoreal 3D/.test(document.querySelector('.city-hud').textContent) && /Test city/.test(document.querySelector('.city-credit').textContent) && !document.querySelector('.city-credit').hidden"))
    px=pg.evaluate("""() => { const c = gia.globe.renderer().domElement; gia.globe.renderer().render(gia.globe.scene(), gia.globe.camera()); const g = c.getContext('webgl2') ?? c.getContext('webgl'); const w = c.width, h = c.height; const a = new Uint8Array(4); g.readPixels(w >> 1, h >> 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, a); return [...a]; }""")
    check('the middle of the picture is the city (drawn, not empty)', px[3] > 0 and sum(px[:3]) > 6, px)
    check('…coloured by the light there now (the city grade is compiled into the tiles’ shaders)', pg.evaluate("() => gia.globe.renderer().info.programs.some((p) => String(p.cacheKey).includes('gia-city-grade'))"))
    pg.screenshot(path=os.path.join(SHOTS, 'v253-photoreal.png'))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7075, lng: -74.011, altitude: 0.5 }, 0)"); pg.wait_for_timeout(700)
    check('up high the tiles stop and the globe comes back', not pg.evaluate("() => gia.city().tiles.stats().on") and not pg.evaluate("() => gia.city().tiles.stats().covering"))
    pg.evaluate("() => gia.city().setSource(null)"); pg.wait_for_timeout(300)
    check('choosing open map data turns the tiles off', pg.evaluate("() => gia.city().tiles.stats().source") is None)
    ctx.close()
    # ---------------------------------------------------------------- What's new and the Simulate row
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.76'", "'2.52'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,10,2.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2\.(5[3-9]|[6-9][0-9])/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new leads with flying into a city at its real size', pg.evaluate("() => /real size/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('#notes [data-try-city]'); pg.wait_for_timeout(5500)
    pv=pg.evaluate("() => gia.state.pov")
    check('…and Take me to a city flies down into the nearest big city', pv['altitude'] < 0.002 and abs(pv['lat'] - 48.8584) < 0.05, pv)
    check('Future view’s Simulate row has City in 3D', pg.evaluate("() => [...document.querySelectorAll('.fx-sim')].some((b) => b.textContent === 'City in 3D')"))
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
