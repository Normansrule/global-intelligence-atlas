# SPDX-License-Identifier: AGPL-3.0-only
# v2.59: planes in flight (the In flight view: wheels up, nose angle from the live climb, navigation lights on each
# model's own wingtips, strobes and beacons that flash, contrails above 26,000 ft, a cloud deck far below), the
# where-am-I trail at the foot of the globe (World › continent › country › town; click a step or press O to fly back
# out), and balconies on blocks of flats in drawn city close-ups. Runs with the page's own security policy in force.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.70');localStorage.setItem('gia-theme','dark')}catch(e){}"
B744={'id':'4ca1d3','type':'B744','call':'BAW1','lat':51.0,'lng':-20.0,'altFt':37000,'kt':480,'vs':0,'trk':270}
A320={'id':'4ca1d4','type':'A320','call':'EZY12','lat':51.0,'lng':0.0,'altFt':9000,'kt':280,'vs':2200,'trk':90}
MOUNT="""async (ac) => { document.querySelector('#__pv')?.remove(); const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb();
  const box = document.createElement('div'); box.id = '__pv'; box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:99999;background:#000'; document.body.append(box);
  const m = await import('/app/js/planeview.js'); window.__V = m.mountPlaneView(box, ac); window.__AC = ac;
  for (let i = 0; i < 100 && window.__V.stats().realWanted && !window.__V.stats().real && !window.__V.stats().realErr; i++) await new Promise((r) => setTimeout(r, 200));
  return { btn: !box.querySelector('[data-pv="flight"]').hidden }; }"""
errors=[]; shader=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.70', pg.evaluate("() => gia.VERSION")=='2.70')
    # ---- the pose from the live data
    pose=pg.evaluate("""async () => { const f = await import('/app/js/planeflight.js');
      return { level: f.flightPose({ kt: 480, vs: 0 }), climb: f.flightPose({ kt: 280, vs: 2200 }), down: f.flightPose({ kt: 300, vs: -1800 }), steep: f.flightPose({ kt: 150, vs: 6000 }),
        trailHigh: f.contrails({ altFt: 37000 }), trailLow: f.contrails({ altFt: 20000 }), trailGround: f.contrails({ altFt: 30000, ground: true }) }; }""")
    check('level cruise: nose up 2.5° (a typical cruise angle of attack)', abs(pose['level']['pitch']-2.5)<1e-9, pose['level'])
    check('climbing 2,200 ft/min at 280 kt: nose up about 7°; descending: nose down a little; never beyond 16°', 6.5<pose['climb']['pitch']<7.5 and pose['down']['pitch']<0 and pose['steep']['pitch']==16, pose)
    check('contrails above 26,000 ft only, and never on the ground', pose['trailHigh'] and not pose['trailLow'] and not pose['trailGround'], pose)
    # ---- the In flight view
    btn=pg.evaluate(MOUNT, B744)['btn']
    pg.click('#__pv [data-pv="flight"]'); pg.wait_for_timeout(800)
    st=pg.evaluate("() => window.__V.stats()")
    f=st.get('flight') or {}; L=f.get('lights', {})
    check('an airborne plane offers In flight, and it shows the plane in the air', btn and st['mode']=='flight' and f, (btn, st.get('mode')))
    check('…on its real model, wheels up', (st.get('real') or {}).get('file')=='b744' and not st['gear'], st.get('real'))
    check('…its navigation lights on its own wingtips (left red at −x, right green at +x, mirror images) and at the tail', L.get('left') and L['left'][0] < -25 and abs(L['left'][0]+L['right'][0]) < 0.5 and L['tail'][1] < -30, L)
    check('…beacons on the top and bottom of the fuselage', L.get('top') and L.get('bottom') and L['top'][2] > L['bottom'][2] + 4, L)
    check('…four contrails at 37,000 ft, and the cloud deck far below (about 9 km)', f.get('trails')==4 and -9800 < f.get('deckZ', 0) < -8800, f)
    lit=pg.evaluate("""async () => { const f = await import('/app/js/planeflight.js'); const s = new Set(), b = new Set(); for (let ms = 0; ms < 1200; ms += 10) { s.add(f.lightsAt(ms).strobe); b.add(f.lightsAt(ms).beacon); } let on = 0; for (let ms = 0; ms < 1200; ms++) on += f.lightsAt(ms).strobe ? 1 : 0; return { s: [...s], b: [...b], on }; }""")
    check('the strobes flash: on and off, twice per 1.2 s cycle (0.16 s lit); the beacon too', True in lit['s'] and False in lit['s'] and True in lit['b'] and False in lit['b'] and 150 <= lit['on'] <= 170, lit)
    live=pg.evaluate("""async () => { const f = await import('/app/js/planeflight.js'); const ts = new Set(); let ok = true; const t0 = performance.now(); while (performance.now() - t0 < 3000 && ts.size < 4) { const fl = window.__V.stats().flight; if (fl.tickAt != null) { ts.add(fl.tickAt); if (fl.strobeOn !== f.lightsAt(fl.tickAt).strobe) ok = false; } await new Promise((r) => requestAnimationFrame(r)); } return { ticks: ts.size, ok }; }""")
    check('…and the open view drives them every frame by that rule (a busy test machine draws few frames)', live['ticks'] >= 2 and live['ok'], live)
    note=pg.evaluate("() => document.querySelector('#__pv .pv-note').textContent")
    check('the note says what is real and what is drawn (cloud deck not today’s clouds)', 'wheels up' in note and 'not today’s clouds' in note and 'red on the left wingtip' in note, note[:200])
    pg.screenshot(path=os.path.join(SHOTS, 'v259-flight.png'), clip={'x':0,'y':0,'width':900,'height':640})
    pg.evaluate(MOUNT, A320); pg.click('#__pv [data-pv="flight"]'); pg.wait_for_timeout(600)
    f2=pg.evaluate("() => window.__V.stats().flight")
    check('an A320 climbing at 9,000 ft: nose up about 7°, no contrails, cloud closer below', f2 and 6.5 < f2['pitch'] < 7.5 and f2['trails']==0 and -2000 < f2['deckZ'] < -1000, f2)
    landed=pg.evaluate("() => { Object.assign(window.__AC, { altFt: 0, ground: true, kt: 12 }); window.__V.update(); return { mode: window.__V.stats().mode, hidden: document.querySelector('#__pv [data-pv=\"flight\"]').hidden, gear: window.__V.stats().real ? true : window.__V.stats().gear }; }")
    check('when it lands it goes back to Close up, and In flight is no longer offered', landed['mode']=='close' and landed['hidden'], landed)
    gbtn=pg.evaluate(MOUNT, {**A320, 'altFt': 0, 'ground': True, 'kt': 5})['btn']
    check('a plane on the ground does not offer In flight', not gbtn)
    pg.evaluate("() => { window.__V.dispose(); document.querySelector('#__pv').remove(); }")
    # ---- where am I
    t=pg.evaluate("""async () => { const c = await import('/app/js/crumbs.js'); const g = await (await fetch('/app/data/countries.geojson')).json(); const at = c.countryIndex(g.features);
      const cities = [{ name: 'Paris', lat: 48.857, lng: 2.352, pop: 11000000, cc: 'FR' }, { name: 'Versailles', lat: 48.805, lng: 2.12, pop: 85000, cc: 'FR' }];
      const paris = c.trailFor({ lat: 48.86, lng: 2.34, altitude: 0.02 }, { country: at(48.86, 2.34), cities }).map((x) => x.name);
      const high = c.trailFor({ lat: 48.86, lng: 2.34, altitude: 0.5 }, { country: at(48.86, 2.34), cities }).map((x) => x.name);
      const sea = c.trailFor({ lat: 30, lng: -40, altitude: 0.5 }, { country: at(30, -40), cities }).map((x) => x.level);
      const far = c.trailFor({ lat: 30, lng: -40, altitude: 2.4 }, {}).length;
      const fr = c.frameOf(at(48.86, 2.34), 48.86, 2.34);
      return { paris, high, sea, far, fr, cont: ['BR', 'PA', 'RU', 'TR', 'EG', 'NZ', 'AQ'].map(c.continentOf) }; }""")
    check('over Paris, low: World › Europe › France › Paris', t['paris']==['World','Europe','France','Paris'], t['paris'])
    check('higher up the town drops off; over the open sea the trail names the ocean; from far away only World', t['high']==['World','Europe','France'] and t['sea']==['world','sea'] and t['far']==1, t)
    check('continents by the United Nations regions (Panama in North America, Russia in Europe, Türkiye in Asia)', t['cont']==['South America','North America','Europe','Asia','Africa','Oceania','Antarctica'], t['cont'])
    check('France’s step frames mainland France, not its overseas territories', 42 < t['fr'][0] < 51 and -5 < t['fr'][1] < 8 and t['fr'][2] < 0.6, t['fr'])
    pg.evaluate("() => gia.globe.pointOfView({ lat: 48.857, lng: 2.35, altitude: 0.02 }, 0)")
    pg.wait_for_function("() => /Paris/.test(document.querySelector('#crumbs')?.textContent ?? '') && !document.querySelector('#crumbs').hidden", timeout=15000)
    check('the trail shows at the foot of the globe, the last step marked as where you are', pg.evaluate("() => document.querySelector('#crumbs [aria-current]')?.textContent")=='Paris' and pg.evaluate("() => document.querySelectorAll('#crumbs button').length")==3)
    pg.screenshot(path=os.path.join(SHOTS, 'v259-crumbs.png'))
    pg.keyboard.press('o'); pg.wait_for_function("() => gia.globe.pointOfView().altitude > 0.1", timeout=15000); pg.wait_for_timeout(2600)
    check('O steps out one level (to France)', pg.evaluate("() => gia.crumbs.trail().map((x) => x.name).join(' › ')")=='World › Europe › France', pg.evaluate("() => gia.crumbs.trail()"))
    pg.wait_for_function("() => document.querySelector('#crumbs [data-crumb=\"0\"]')", timeout=5000); pg.click('#crumbs [data-crumb="0"]')
    pg.wait_for_function("() => gia.globe.pointOfView().altitude > 2", timeout=15000)
    check('clicking World flies all the way out', True)
    pg.keyboard.press('?'); pg.wait_for_timeout(200)
    check('the shortcuts sheet lists O', 'Out one level' in pg.evaluate("() => document.querySelector('#keys').textContent")); pg.keyboard.press('Escape')
    # ---- balconies
    bal=pg.evaluate("""async () => { const w = await import('/app/js/world.js'); const la = 51.5, lo = -0.1; let id = 100;
      const way = (tags, pts) => ({ type: 'way', id: ++id, tags, geometry: [...pts, pts[0]].map(([x, y]) => ({ lat: la + y / 111320, lon: lo + x / (111320 * 0.6225) })) });
      const els = []; for (let i = 0; i < 12; i++) els.push(way({ building: 'apartments', 'building:levels': '6' }, [[i * 40, 0], [i * 40 + 28, 0], [i * 40 + 28, 20], [i * 40, 20]]));
      for (let i = 0; i < 6; i++) els.push(way({ building: 'office', 'building:levels': '6' }, [[i * 40, 60], [i * 40 + 28, 60], [i * 40 + 28, 80], [i * 40, 80]]));
      els.push(way({ building: 'apartments', 'building:levels': '2' }, [[0, 120], [20, 120], [20, 135], [0, 135]]));
      const world = w.buildWorld(els, la, lo, []); const info = world.buildings.geometry.attributes.aInfo; const ids = new Set(); const pos = world.buildings.geometry.attributes.position;
      for (let i = 0; i < info.count; i++) if (info.getY(i) === 4) ids.add(Math.round(pos.getY(i) / 50));
      let offices = 0; let low = 0; for (let i = 0; i < info.count; i++) { if (info.getY(i) === 4 && pos.getY(i) > 50 && pos.getY(i) < 100) offices++; if (info.getY(i) === 4 && pos.getY(i) > 110) low++; }
      const flats = new Set(); for (let i = 0; i < info.count; i++) if (info.getY(i) === 4 && pos.getY(i) < 30) flats.add(Math.floor((pos.getX(i) + 1) / 40));
      return { flats: flats.size, offices, low }; }""")
    check('most blocks of flats get balconies (not every one), offices and low flats none', 5 <= bal['flats'] <= 11 and bal['offices']==0 and bal['low']==0, bal)
    check('no shader failed to compile', not shader, shader[:2])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
