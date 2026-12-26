# SPDX-License-Identifier: AGPL-3.0-only
# v2.65: landing gear to scale (stray line drawings in a few aircraft files no longer stretch the legs), a click that zooms
# to fit what was clicked (its whole shape, or its real size), and live transit with each vehicle's route, its stops and
# the next ones ahead, and each city's whole network line by line. The MBTA and Umo answers are made up here in their own
# formats (gevmock.py). Runs with the page's own security policy in force.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
import gevmock
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"
errors=[]; csp=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text and ('WebAssembly' in m.text or 'eval' in m.text) else None)
    pg.goto('http://localhost:8765/app/#@20,-40,2.6&l=quakes', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.boot && gia.fit", timeout=60000)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    pg.wait_for_function("() => gia.boot.stats().gone", timeout=30000)
    # ---------------------------------------------------------------- landing gear to scale
    g=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const { THREE } = await import('/app/vendor/vendor.min.mjs');
      const files = [...new Set(Object.values(pm.REAL).map((r) => r[0]))].filter((f) => !/^[ph]-/.test(f)); /* v2.74: the 138 p-* and h-* models have their own checks (test_v274_aircraft, test_v274_heli); loading all 182 here took over 5 minutes */ const out = {};
      for (const f of files) { const ty = Object.keys(pm.REAL).find((k) => pm.REAL[k][0] === f && !pm.REAL[k][1]) ?? Object.keys(pm.REAL).find((k) => pm.REAL[k][0] === f);
        const m = await pm.loadRealModel(ty, {}); if (!m) continue; const inner = m.group.children[0]; inner.updateMatrixWorld(true);
        let belly = Infinity; let lines = 0; const v = new THREE.Vector3();
        inner.traverse((o) => { if (o.isLine || o.isPoints) lines++; if (!o.isMesh) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < 0.5 && Math.abs(v.y) < m.L * 0.1 && v.z < belly) belly = v.z; } });
        out[f] = { gap: +(belly - m.wheelZ).toFixed(2), lines, heli: pm.isHeliFile(f) }; }
      return out; }""")
    jets={f: x for f, x in g.items() if not x['heli']}
    check('every aircraft model stands on its wheels at its real height: belly at most 3 m above the ground, not on stilts', len(jets) >= 25 and all(0 <= x['gap'] <= 3.0 for x in jets.values()), {f: x['gap'] for f, x in jets.items() if not 0 <= x['gap'] <= 3.0})
    b73=[g[f]['gap'] for f in g if f.startswith('b73')]
    check('…the Boeing 737s, whose files carry a stray line drawing 5 m under the belly, sit about a metre up as the real ones do', b73 and all(x < 2.0 for x in b73), b73)
    check('…and no stray line drawings are left in any model', all(x['lines']==0 for x in g.values()), [f for f, x in g.items() if x['lines']])
    # ---------------------------------------------------------------- the camera height that fits a thing (fitmath.js)
    f=pg.evaluate("""async () => { const m = await import('/app/js/fitmath.js');
      return { lm: m.fitView('landmarks', { lat: 48.858, lng: 2.294 }), q5: m.fitView('quakes', { geometry: { type: 'Point', coordinates: [140, 35] }, properties: { mag: 5 } }),
        q8: m.fitView('quakes', { geometry: { type: 'Point', coordinates: [140, 35] }, properties: { mag: 8 } }),
        city1: m.fitView('cities', { lat: 1, lng: 1, pop: 200000 }), city2: m.fitView('cities', { lat: 1, lng: 1, pop: 20000000 }),
        cable: m.fitView('cables', { points: [[170, -40], [-170, -35], [-150, 20]] }), zone: m.fitView('conflicts', { coords: [[30, 45], [40, 45], [40, 52], [30, 52]] }),
        plane: m.fitView('aircraft', { lat: 1, lng: 2 }), sat: m.fitView('satellites', { lat: 1, lng: 2 }), bad: m.fitView('ports', { lat: 'x' }) }; }""")
    check('a landmark is shown close (about 2 km of view), an airport-sized thing wider', f['lm'] and f['lm']['altitude'] < 0.0006 and f['lm']['km']==1.2, f['lm'])
    check('an earthquake is framed by how far its shaking reaches: a magnitude 8 far wider than a 5', f['q8']['altitude'] > 20 * f['q5']['altitude'], (f['q5'], f['q8']))
    check('a city by how many live there', f['city2']['altitude'] > 3 * f['city1']['altitude'], (f['city1'], f['city2']))
    check('a cable across the 180° line is framed the short way round, all of it', f['cable'] and (f['cable']['lng'] < -160 or f['cable']['lng'] > 170) and f['cable']['km'] > 5000, f['cable'])
    check('an area is framed whole, centred on its middle', abs(f['zone']['lat']-48.5) < 0.01 and abs(f['zone']['lng']-35) < 0.01 and 600 < f['zone']['km'] < 900, f['zone'])
    check('planes, satellites and bad positions leave the camera alone', f['plane'] is None and f['sat'] is None and f['bad'] is None, f)
    # ---------------------------------------------------------------- click a quake on the globe: the camera comes to it
    pg.wait_for_function("() => gia.state.data.quakes?.length", timeout=30000); pg.wait_for_timeout(1500)
    target=pg.evaluate("""() => { const W = innerWidth, H = innerHeight; const qs = gia.state.data.quakes.slice().sort((a, b) => (b.properties.mag ?? 0) - (a.properties.mag ?? 0));
      const rc = document.getElementById('globe').getBoundingClientRect(); // screen coordinates from the globe are relative to its box
      for (const q of qs) { const [lng, lat] = q.geometry.coordinates; const s = gia.globe.getScreenCoords(lat, lng, 0.01); if (!s) continue; const X = s.x + rc.left; const Y = s.y + rc.top;
        if (X > 300 && X < W - 480 && Y > 120 && Y < H - 120 && document.elementFromPoint(X, Y)?.closest('#globe') && gia.globe.toGlobeCoords(s.x, s.y)) { const h = gia.pickAt(s.x, s.y); if (h?.ref?.d === q) return { x: X, y: Y, lat, lng, mag: q.properties.mag }; } }
      return null; }""")
    if target:
        alt0=pg.evaluate("() => gia.globe.pointOfView().altitude")
        pg.mouse.click(target['x'], target['y']); pg.wait_for_timeout(2200)
        pov=pg.evaluate("() => gia.globe.pointOfView()"); last=pg.evaluate("() => gia.fit.last()")
        check('clicking an earthquake opens its card and flies to it, framed by its size', last and last['layer']=='quakes' and abs(pov['lat']-target['lat']) < 0.5 and pov['altitude'] < alt0 * 0.5 and abs(pov['altitude']-last['altitude']) < last['altitude'] * 0.2, (target, pov, last, alt0))
        check('…and its card is open', 'earthquake' in pg.evaluate("() => document.querySelector('#notes-body h3')?.textContent ?? ''"))
    else: check('clicking an earthquake opens its card and flies to it, framed by its size', False, 'no quake on screen to click')
    pg.evaluate("() => { gia.closeNotes?.(); gia.globe.pointOfView({ lat: 20, lng: -40, altitude: 2.6 }, 0); }"); pg.wait_for_timeout(500)
    st=pg.evaluate("() => { const t = document.getElementById('fit-click'); return { box: !!t, on: t?.checked, apiOn: gia.fit.on }; }")
    check('Settings has “Zoom to what I click”, on by default', st=={'box': True, 'on': True, 'apiOn': True}, st)
    pg.evaluate("() => { const t = document.getElementById('fit-click'); t.checked = false; t.dispatchEvent(new Event('change')); }")
    moved=pg.evaluate("() => { const q = gia.state.data.quakes[0]; gia.fit.pick({ layer: 'quakes', d: q }); return gia.globe.pointOfView().altitude; }"); pg.wait_for_timeout(600)
    check('…turned off, a click opens the card and the camera stays put (and that is remembered)', abs(pg.evaluate("() => gia.globe.pointOfView().altitude")-2.6) < 0.01 and pg.evaluate("() => localStorage.getItem('gia-fit-click')")=='off')
    pg.evaluate("() => { const t = document.getElementById('fit-click'); t.checked = true; t.dispatchEvent(new Event('change')); gia.closeNotes?.(); }")
    # ---------------------------------------------------------------- transit: a vehicle's route
    pg.evaluate("() => { gia.toggleLayer('quakes', false); gia.toggleLayer('transit', true); gia.globe.pointOfView({ lat: 42.355, lng: -71.06, altitude: 0.02 }, 0); }")
    pg.wait_for_function("() => gia.state.data.transit?.vehicles?.length", timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("() => { const v = gia.state.data.transit.vehicles.find((x) => x.route === 'Red'); gia.fit.pick({ layer: 'transit', d: v }); }")
    try: pg.wait_for_function("() => document.querySelector('#tr-line .tr-route')", timeout=15000)
    except Exception: pass
    pg.wait_for_timeout(1200)
    c=pg.evaluate("""() => { const n = document.querySelector('#notes-body'); return { title: n.querySelector('h3')?.textContent, name: n.querySelector('.tr-name b')?.textContent, colour: n.querySelector('.tr-name i')?.style.background,
      head: n.querySelector('.tr-route .sub')?.textContent, ahead: [...n.querySelectorAll('.tr-ahead [data-tr-stop]')].length, stops: n.querySelectorAll('.tr-stops li').length,
      facts: n.querySelector('.tr-route .facts')?.textContent ?? '', fitBtn: !!n.querySelector('[data-tr-fit="mbta:Red"]'), netBtn: !!n.querySelector('[data-tr-net="mbta"]'),
      drawn: (gia.state.chan.transit?.custom ?? []).length, stopPts: (gia.state.chan.transit?.points ?? []).filter((p) => !p.ref).length, alt: gia.globe.pointOfView().altitude }; }""")
    check('clicking a subway train shows the line it runs: its name and the agency’s own colour', 'Red' in (c['title'] or '') and c['name']=='Red Line' and c['colour'] in ('rgb(218, 41, 28)', '#da291c'), c)
    check('…where it is going, the next stops ahead and every stop on the line', 'Ashmont' in (c['head'] or '') and c['ahead'] >= 1 and c['stops']==7, c)
    check('…its length, and how many of its trains are out now', 'km end to end' in c['facts'] and 'Out now' in c['facts'], c['facts'])
    check('…and the whole line is drawn on the map, with its stops', c['drawn'] >= 1 and c['stopPts']==7, c)
    check('…the camera comes down to the train (a few km of view)', c['alt'] < 0.001, c['alt'])
    check('the route was asked for once (its typical shapes) and its stops once', gevmock.TRANSIT_CALLS['patterns']==1 and gevmock.TRANSIT_CALLS['stops']==1, gevmock.TRANSIT_CALLS)
    pg.evaluate("() => document.querySelector('[data-tr-fit=\"mbta:Red\"]').click()"); pg.wait_for_timeout(1600)
    lf=pg.evaluate("() => gia.fit.last()")
    check('“Whole route” frames the whole line', lf and lf['layer']=='transit' and 4 < lf['km'] < 8, lf)
    pg.screenshot(path=os.path.join(SHOTS, 'v265-route.png'))
    # ---------------------------------------------------------------- transit: the whole network
    pg.evaluate("() => document.querySelector('[data-tr-net=\"mbta\"]').click()")
    try: pg.wait_for_function("() => (gia.state.chan.transit?.lines?.[0]?.items?.length ?? 0) > 10", timeout=15000)
    except Exception: pass
    pg.wait_for_timeout(1000)
    net=pg.evaluate("""() => { const it = gia.state.chan.transit?.lines?.[0]?.items ?? []; const keys = [...new Set(it.map((i) => i.ref.d.key))];
      return { keys, rapid: ['Red', 'Orange', 'Blue', 'Mattapan', 'Green-B', 'Green-C', 'Green-D', 'Green-E'].every((r) => keys.includes('mbta:' + r)), pressed: document.querySelector('[data-tr-net="mbta"]')?.getAttribute('aria-pressed') }; }""")
    check('“Whole network” draws every Boston line: subway and light rail always, and every route with a vehicle out', net['rapid'] and all(k in net['keys'] for k in ['mbta:39', 'mbta:1', 'mbta:CR-Worcester', 'mbta:Boat-F1']), net)
    check('…in one request for the city (typical shapes only)', gevmock.TRANSIT_CALLS['patterns']==2, gevmock.TRANSIT_CALLS)
    check('…and the button says it is on', net['pressed']=='true', net)
    pg.evaluate("() => { gia.closeNotes?.(); gia.globe.pointOfView({ lat: 42.355, lng: -71.06, altitude: 0.004 }, 0); }"); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(SHOTS, 'v265-network.png'))
    pg.evaluate("() => { const it = gia.state.chan.transit.lines[0].items.find((i) => i.ref.d.key === 'mbta:Orange'); gia.fit.pick(it.ref); }")
    try: pg.wait_for_function("() => /whole line/.test(document.querySelector('#notes-body .sub')?.textContent ?? '') && document.querySelector('#tr-line .tr-stops')", timeout=15000)
    except Exception: pass
    ln=pg.evaluate("() => ({ title: document.querySelector('#notes-body h3')?.textContent, sub: document.querySelector('#notes-body .sub')?.textContent, stops: document.querySelectorAll('#tr-line .tr-stops li').length, last: gia.fit.last() })")
    check('clicking a line of the network opens that line’s page with its stops, framed whole', 'Orange' in (ln['title'] or '') and 'whole line' in (ln['sub'] or '') and ln['stops']==7 and ln['last']['km'] > 4, ln)
    # ---------------------------------------------------------------- Toronto: a streetcar's route from Umo
    pg.evaluate("() => { gia.closeNotes?.(); gia.globe.pointOfView({ lat: 43.65, lng: -79.39, altitude: 0.02 }, 0); const v = gia.state.data.transit.vehicles.find((x) => x.op === 'ttc' && x.route === '504'); gia.fit.pick({ layer: 'transit', d: v }); }")
    try: pg.wait_for_function("() => document.querySelector('#tr-line .tr-route')", timeout=15000)
    except Exception: pass
    t=pg.evaluate("() => ({ name: document.querySelector('.tr-name b')?.textContent, colour: document.querySelector('.tr-name i')?.style.background, stops: document.querySelectorAll('.tr-stops li').length, head: document.querySelector('.tr-route .sub')?.textContent })")
    check('a Toronto streetcar shows its route from Umo: 504 King in the TTC’s red, with its stops and directions', t['name']=='504 King' and t['colour'] in ('rgb(255, 0, 0)', '#ff0000') and t['stops']==4 and 'East' in (t['head'] or ''), t)
    pg.evaluate("() => document.querySelector('[data-tr-net=\"ttc\"]').click()")
    try: pg.wait_for_function("() => (gia.state.chan.transit?.lines?.[0]?.items ?? []).some((i) => i.ref.d.key === 'ttc:29')", timeout=15000); okt=True
    except Exception: okt=False
    check('…and Toronto’s whole network is fetched route by route (every route with a vehicle out)', okt and gevmock.TRANSIT_CALLS['umo']==2, gevmock.TRANSIT_CALLS)
    learn=pg.evaluate("async () => { const m = await import('/app/js/layers.js'); return m.layerById.transit?.learn?.what ?? ''; }")
    check('the layer’s About text says how to see a route and the whole network', 'Whole network' in learn and 'route' in learn, learn[:120])
    check('no page errors', not errors, errors[:3])
    check('nothing broke the page’s security policy (no eval, no WebAssembly)', not csp, csp[:2])
    ctx.close(); b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
