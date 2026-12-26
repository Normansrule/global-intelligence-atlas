# SPDX-License-Identifier: AGPL-3.0-only
# v2.58: easier to find your way (every key on one sheet behind ?, the browser's Back steps back through the cards you
# opened), ships with real hull lines and their names painted on, roofs with their real shape in the drawn city
# close-ups (OpenStreetMap roof:shape, typical pitched roofs on houses, rooftop plant), and the building shader that
# had not compiled since v2.47. Runs with the page's own security policy in force, and fails on any shader error.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"
# A street (local metres, 51.5° N): houses with each roof shape and some with none, houses turned a little, flats,
# an office block and a tower, so every roof path is drawn.
def street():
    els=[]; k=[1]; la=51.5; lo=-0.1
    def way(tags, pts):
        k[0]+=1; els.append({'type':'way','id':k[0],'tags':tags,'geometry':[{'lat':la+y/111320,'lon':lo+x/(111320*0.6225)} for x,y in pts+[pts[0]]]})
    shapes=['gabled','hipped','pyramidal','skillion',None,None,'gabled','hipped']
    for i in range(8):
        t={'building':'house','building:levels':'2'}
        if shapes[i]: t['roof:shape']=shapes[i]
        way(t, [(i*14,0),(i*14+9,0),(i*14+9,11),(i*14,11)])
    for i in range(6): way({'building':'house','building:levels':'2'}, [(i*14+6,24),(i*14+15,26),(i*14+13,37),(i*14+4,35)])
    way({'building':'house','roof:shape':'dome'}, [(0,60),(9,60),(9,69),(0,69)])
    way({'building':'apartments','building:levels':'6'}, [(-40,-5),(-12,-5),(-12,30),(-40,30)])
    way({'building':'office','building:levels':'5'}, [(130,-10),(175,-10),(175,30),(130,30)])
    way({'building':'office','building:levels':'30'}, [(-40,50),(-10,50),(-10,80),(-40,80)])
    return els
errors=[]; shader=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    # ---- every key on one sheet
    pg.keyboard.press('?')
    sheet=pg.evaluate("() => { const k = document.querySelector('#keys'); return k && { open: !k.hidden, rows: k.querySelectorAll('dt').length, groups: [...k.querySelectorAll('h3')].map((h) => h.textContent), keys: [...k.querySelectorAll('dt kbd')].map((x) => x.textContent), focus: k.contains(document.activeElement) }; }")
    check('? opens the keyboard shortcuts sheet, in groups, with focus inside it', sheet and sheet['open'] and sheet['rows']>=24 and len(sheet['groups'])==4 and sheet['focus'], sheet)
    want=['Ctrl','K','/','R','V','Esc','L','T','A','G','U','?','M','C','Q','F','D','N','S','[',']','\\','+','−']
    check('…listing the keys the globe answers to (Ctrl+K, /, arrows, R, V, L, T, A, G, U, M, C, Q, F, D, N, S, [ ] \\, 1–7)', sheet and all(k in sheet['keys'] for k in want) and '1–7' in sheet['keys'], [k for k in want if k not in (sheet or {}).get('keys', [])])
    pg.keyboard.press('l'); pg.wait_for_timeout(200)
    check('…while it is open the globe’s own keys wait (L does not open Layers under it)', pg.evaluate("() => !document.querySelector('#keys').hidden"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('Esc closes it', pg.evaluate("() => document.querySelector('#keys').hidden"))
    pg.keyboard.press('?'); pg.click('[data-keys-about]'); pg.wait_for_timeout(600)
    check('About and sources is a button on the sheet', pg.evaluate("() => document.querySelector('#keys').hidden && /About/.test(document.querySelector('#drawer-title')?.textContent ?? '')"), pg.evaluate("() => document.querySelector('#drawer-title')?.textContent"))
    pg.keyboard.press('Control+k'); pg.fill('#pal-q', 'keyboard'); pg.wait_for_timeout(200)
    check('the command palette has “Keyboard shortcuts”', 'Keyboard shortcuts' in pg.evaluate("() => document.querySelector('#pal-list').textContent"))
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check('…which opens the sheet', pg.evaluate("() => !document.querySelector('#keys').hidden")); pg.keyboard.press('Escape')
    # ---- Back through the cards you opened
    pg.evaluate("() => gia.toggleLayer('quakes', true)"); pg.wait_for_function("() => gia.state.chan.quakes && (gia.state.chan.quakes.points ?? []).length > 3", timeout=30000)
    pick="(i) => { const ch = gia.state.chan.quakes; const r = [...(ch.points ?? []), ...(ch.pick ?? [])].map((p) => p.ref).filter(Boolean)[i]; gia.select(r); return document.querySelector('#notes h3')?.textContent; }"
    titles=[pg.evaluate(pick, i) for i in range(3)]
    state=lambda: pg.evaluate("() => [document.body.classList.contains('right-open'), document.querySelector('#notes h3')?.textContent, history.state?.depth ?? 0]")
    check('each card opened is a step in the browser history', state()[2]==3, state())
    pg.evaluate("() => history.back()"); pg.wait_for_function("() => (history.state?.depth ?? 0) === 2", timeout=5000); pg.wait_for_timeout(300)
    s1=state(); pg.evaluate("() => history.back()"); pg.wait_for_function("() => (history.state?.depth ?? 0) === 1", timeout=5000); pg.wait_for_timeout(300)
    s2=state(); pg.evaluate("() => history.back()"); pg.wait_for_function("() => !history.state", timeout=5000); pg.wait_for_timeout(300)
    s3=state()
    check('Back steps back through them, card by card, then closes the last', s1[:2]==[True, titles[1]] and s2[:2]==[True, titles[0]] and not s3[0], (titles, s1, s2, s3))
    pg.evaluate(pick, 0); pg.evaluate(pick, 1); pg.wait_for_timeout(200)
    pg.click('#notes [data-close="notes"]'); pg.wait_for_function("() => !history.state", timeout=5000); pg.wait_for_timeout(300)
    check('closing a card with × takes its steps out of the history again', not pg.evaluate("() => document.body.classList.contains('right-open')") and pg.evaluate("() => (history.state?.depth ?? 0) === 0"))
    check('…and the address still describes the view (no item in it)', 'sel=' not in pg.evaluate("() => location.hash") and 'l=' in pg.evaluate("() => location.hash"), pg.evaluate("() => location.hash"))
    pg.evaluate(pick, 0); pg.wait_for_timeout(200); pg.click('#notes [data-close="notes"]'); pg.wait_for_timeout(600)
    # ---- ships
    hull=pg.evaluate("""async () => { const sv = await import('/app/js/shipview.js'); const L = 366, B = 51, T = 15.5, F = 9;
      const h = sv.hullParts(L, B, T, F, 0.14, { bands: [[-T - 1, -0.15, '#9b2a22'], [-0.15, 0.45, '#1b1f23'], [0.45, F * 2, '#22303c']], deckC: '#5d6d7e', bulb: true });
      const s = sv.buildShip('container', sv.shipDims('container', {}), 3);
      return { mid: h.widthAt(0, 0), bow: h.widthAt(L / 2 - 2, 0), stern: h.widthAt(-L / 2 + 1, 0), keelMid: h.keelZ(0), keelStern: h.keelZ(-L / 2 + 1), keelBow: h.keelZ(L / 2 - 1), verts: s.geometry.attributes.position.count }; }""")
    check('the hull narrows to a fine bow and a slightly narrower stern', hull['bow'] < hull['mid']*0.4 and hull['mid']*0.8 < hull['stern'] < hull['mid'], hull)
    check('…its bottom sweeps up at the stern over the propeller and at the forefoot', hull['keelStern'] > hull['keelMid'] + 8 and hull['keelBow'] > hull['keelMid'] + 8, hull)
    check('a container ship is drawn in detail (more than 20,000 vertices)', hull['verts'] > 20000, hull)
    sv=pg.evaluate("""async () => { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:450px;z-index:99999;background:#000'; box.id = '__sv'; document.body.append(box);
      const m = await import('/app/js/shipview.js'); window.__S = m.mountShipView(box, { name: 'Maersk Essex', length: 0 }, { cls: 'container' }); await new Promise((r) => setTimeout(r, 2500));
      const st = window.__S.stats(); const sail = m.mountShipView(document.createElement('div'), { name: 'Blue Wind' }, { cls: 'sail' }); const ss = sail.stats(); sail.dispose(); return { st, sail: ss.names }; }""")
    check('the ship’s own name is painted on both bows and the stern, in capitals', sv['st']['names']==3 and sv['st']['nameText']=='MAERSK ESSEX', sv)
    check('…but not on a sailing boat', sv['sail']==0, sv)
    pg.screenshot(path=os.path.join(SHOTS, 'v258-ship.png'), clip={'x':0,'y':0,'width':800,'height':450})
    pg.evaluate("() => { window.__S.dispose(); document.querySelector('#__sv').remove(); }")
    # ---- roofs
    r=pg.evaluate("""async () => { const w = await import('/app/js/world.js'); const a = 0.6; const rot = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a) + 5, x * Math.sin(a) + y * Math.cos(a) - 3];
      const box = w.orientedBox([[0, 0], [12, 0], [12, 8], [0, 8]].map(rot));
      const rect = [[0, 0], [12, 0], [12, 8], [0, 8]]; const out = { L: box.L, W: box.W, fill: box.fill };
      for (const sh of ['gabled', 'hipped', 'pyramidal', 'skillion', 'dome', null]) { const t = { building: 'house' }; if (sh) t['roof:shape'] = sh; out[sh ?? 'none'] = w.roofOf(t, 2, rect, 7, 0.1).shape; }
      out.noneHigh = w.roofOf({ building: 'house' }, 2, rect, 7, 0.9).shape; out.office = w.roofOf({ building: 'office' }, 0, rect, 20, 0.1).shape; out.mapped = w.roofOf({ building: 'house', 'roof:shape': 'gabled', 'roof:height': '2.5' }, 2, rect, 7, 0.1).rh;
      out.lshape = w.roofOf({ building: 'house' }, 2, [[0, 0], [12, 0], [12, 4], [4, 4], [4, 12], [0, 12]], 7, 0.1).shape;
      const g = w.roofOf({ building: 'house', 'roof:shape': 'gabled' }, 2, rect, 7, 0.1); const gp = w.roofPlanes(g); const z = (P, x, y) => Math.min(...P.map(([p, q, c]) => p * x + q * y + c));
      out.gRidge = z(gp, 6, 4) - g.rh; out.gEave = z(gp, 6, 0); out.gEnd = z(gp, 0, 4) - g.rh;
      const hp = w.roofPlanes({ ...g, shape: 'hipped' }); out.hEnd = z(hp, 0, 4); out.hRidge = z(hp, 6, 4) - g.rh;
      return out; }""")
    check('the smallest box around a turned footprint is found (12 × 8 m)', abs(r['L']-12)<0.01 and abs(r['W']-8)<0.01 and r['fill']>0.99, r)
    check('mapped roof shapes are drawn as mapped; a dome is drawn as a dome (v2.79; flat before); houses with none get gabled or hipped', r['gabled']=='gabled' and r['hipped']=='hipped' and r['pyramidal']=='pyramidal' and r['skillion']=='skillion' and r['dome']=='dome' and r['none']=='gabled' and r['noneHigh']=='hipped', r)
    check('…an office with no tag keeps a flat roof, an L-shaped house too, and roof:height is honoured', r['office']=='flat' and r['lshape']=='flat' and abs(r['mapped']-2.5)<1e-9, r)
    check('a gable’s ridge runs along the middle at full height, its eaves and gable end where they should be', abs(r['gRidge'])<1e-9 and abs(r['gEave'])<1e-9 and abs(r['gEnd'])<1e-9 and abs(r['hRidge'])<1e-9 and abs(r['hEnd'])<1e-9, r)
    city=pg.evaluate("""async (els) => { const { THREE } = await import('/app/vendor/vendor.min.mjs'); const w = await import('/app/js/world.js');
      const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 600; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; cv.id = '__city'; document.body.append(cv);
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setSize(1200, 600, false);
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0xa9c8e6); const world = w.buildWorld(els, 51.5, -0.1, []); sc.add(world.group);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ color: 0x8a8f86 })); g.position.z = -0.05; sc.add(g);
      const cam = new THREE.PerspectiveCamera(40, 2, 1, 5000); cam.up.set(0, 0, 1); cam.position.set(50, -55, 22); cam.lookAt(50, 15, 4);
      world.update({ night: 0, camLocal: cam.position, sunLocal: new THREE.Vector3(-0.5, -0.7, 0.55), haze: 2500, hour: 12 }); r.render(sc, cam);
      const gl = r.getContext(); const at = (x, y) => { const px = new Uint8Array(4); gl.readPixels(x, 600 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px].slice(0, 3); };
      return { ...world.stats(), wall: at(550, 380), ground: at(600, 560) }; }""", street())
    check('the drawn street: 14 pitched roofs on the houses, the dome-tagged one not pitched', city['buildings']==18 and city['pitched']==14 and city['homes']==15, city)
    check('…plant on the big flat roofs and a lift room on the tower', city['plant']>=3, city)
    check('the drawn buildings show up (a house wall in front of the camera, not the grey ground)', sum(abs(x-y) for x,y in zip(city['wall'], city['ground']))>60, (city['wall'], city['ground']))
    pg.screenshot(path=os.path.join(SHOTS, 'v258-roofs.png'), clip={'x':0,'y':0,'width':1200,'height':600})
    pg.evaluate("() => document.querySelector('#__city').remove()")
    # ---- small things
    pg.evaluate("() => gia.setBase('no-such-style')"); pg.wait_for_timeout(300)
    check('an unknown map style name changes nothing and throws nothing', pg.evaluate("() => gia.state.base") in ('daynight','vivid','bluemarble','gibs','imagery','streets','night','weather') and not errors, errors)
    check('no shader failed to compile', not shader, shader[:2])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
