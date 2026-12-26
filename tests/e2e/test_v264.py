# SPDX-License-Identifier: AGPL-3.0-only
# v2.64: helicopters as detailed 3D models (7 FlightGear helicopters), the plain map view by default (no automatic
# lean-in, no blur lens, never drawn below screen sharpness, the crosshair off until asked for), a loading screen that
# waits for the Earth to be drawn, and NASA's machines (renderings, 3D models, the ride there and real NASA photos).
# NASA's picture library is not reachable from the build machine, so its answers are made up here (same shape).
# Runs with the page's own security policy in force.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"
JPG=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tile.jpg'), 'rb').read()
nasa_calls=[]
def nasa(route):
    u=route.request.url; nasa_calls.append(u)
    if 'FAILNASA' in u: return route.fulfill(status=500, body='{}', headers={'Access-Control-Allow-Origin':'*'})
    items=[{'data':[{'nasa_id':f'PIA2{i}','title':f'NASA photo {i}','media_type':'image','center':'JPL','date_created':'2021-03-04T00:00:00Z'}],'links':[{'href':f'https://images-assets.nasa.gov/image/PIA2{i}/PIA2{i}~thumb.jpg','render':'image'}]} for i in range(5)]
    items.insert(1, {'data':[{'nasa_id':'vid1','title':'a video','media_type':'video'}],'links':[{'href':'https://images-assets.nasa.gov/video/x.jpg'}]})
    items.insert(2, {'data':[{'nasa_id':'bad"id','title':'bad id','media_type':'image'}],'links':[{'href':'https://images-assets.nasa.gov/image/y.jpg'}]})
    items.insert(3, {'data':[{'nasa_id':'http1','title':'plain http','media_type':'image'}],'links':[{'href':'http://images-assets.nasa.gov/image/z.jpg'}]})
    route.fulfill(status=200, body=json.dumps({'collection':{'items':items}}), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
def commons(route):
    pages={'1':{'index':1,'title':'File:Rover.jpg','imageinfo':[{'url':'https://upload.wikimedia.org/a/Rover.jpg','thumburl':'https://upload.wikimedia.org/a/640px-Rover.jpg','descriptionurl':'https://commons.wikimedia.org/wiki/File:Rover.jpg','extmetadata':{'Artist':{'value':'NASA/JPL-Caltech'},'LicenseShortName':{'value':'Public domain'}}}]}}
    route.fulfill(status=200, body=json.dumps({'query':{'pages':pages}}), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
errors=[]; csp=[]
# ---------------------------------------------------------------- files on record
models=sorted(f for f in os.listdir(os.path.join(ROOT, 'site/app/models/space')) if f.endswith('.glb'))
renders=sorted(f for f in os.listdir(os.path.join(ROOT, 'site/app/img/space')) if f.endswith('.jpg'))
credits=open(os.path.join(ROOT, 'site/app/models/space/CREDITS.md')).read()
check('NASA’s spacecraft models and renderings are on record with their source', len(models) >= 15 and len(renders) >= 20 and all(f'`{m}`' in credits for m in models + renders), [m for m in models + renders if f'`{m}`' not in credits])
check('…and stay small enough to serve (under 12 MB, none over 2 MB)', sum(os.path.getsize(os.path.join(ROOT, 'site/app/models/space', m)) for m in models) < 12e6 and max(os.path.getsize(os.path.join(ROOT, 'site/app/models/space', m)) for m in models) < 2e6)
hcred=open(os.path.join(ROOT, 'site/app/models/aircraft/CREDITS.md')).read()
helis=[f'h-{x}.glb' for x in ('r44', 'b206', 'as350', 'ec145', 'aw139', 'uh60', 'uh1')]
check('seven helicopter models, each credited with its FlightGear source', all(os.path.exists(os.path.join(ROOT, 'site/app/models/aircraft', h)) and f'`{h}`' in hcred for h in helis))
html=open(os.path.join(ROOT, 'site/app/index.html')).read()
check('the Earth’s two pictures start downloading with the page', 'rel="preload" as="image" href="textures/earth-blue-marble-2k.jpg"' in html and 'href="textures/earth-night-2k.jpg"' in html)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.route('https://images-api.nasa.gov/**', nasa)
    pg.route('https://images-assets.nasa.gov/**', lambda r: r.fulfill(status=200, body=JPG, headers={'Content-Type':'image/jpeg'}))
    pg.route('https://commons.wikimedia.org/w/api.php**', commons)
    pg.route('https://upload.wikimedia.org/**', lambda r: r.fulfill(status=200, body=JPG, headers={'Content-Type':'image/jpeg'}))
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text and ('WebAssembly' in m.text or 'eval' in m.text) else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.boot", timeout=60000)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    # ---------------------------------------------------------------- loading screen
    pg.wait_for_function("() => gia.boot.stats().gone", timeout=30000)
    bs=pg.evaluate("() => ({ ...gia.boot.stats(), steps: document.querySelectorAll('#loading .ld-steps li').length, done: document.querySelectorAll('#loading .ld-steps li.done').length })")
    check('the loading screen went because the Earth was drawn (all three steps done), not on a timer', bs['why']=='drawn' and bs['done']==3 and bs['steps']==3, bs)
    # ---------------------------------------------------------------- the plain view by default
    pp=pg.evaluate("() => gia.city().prefs()")
    check('leaning in and the tilt-shift lens are off by default', pp['lean'] is False and pp['lens'] is False, pp)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.7075, lng: -74.011, altitude: 0.0006 }, 0)"); pg.wait_for_timeout(2500)
    cs=pg.evaluate("() => ({ ...gia.city().stats(), tilt: gia.tilter()?.get?.() ?? 0, lensOn: document.querySelector('.city-lens')?.classList.contains('on') ?? false })")
    check('coming down into a city the map stays straight down and sharp (no lean, no lens)', cs['lean']==0 and cs['tilt']==0 and not cs['lensOn'] and cs['lens']==0, cs)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 80, altitude: 3.2 }, 0)"); pg.wait_for_timeout(600)
    pr=pg.evaluate("() => gia.globe.renderer().getPixelRatio()")
    check('the globe is never drawn with fewer pixels than the screen has', pr >= 1, pr)
    hx=pg.evaluate("() => ({ on: gia.holo().on, cross: gia.holo().stats().crosshair, shown: getComputedStyle(document.querySelector('.fx-reticle')).display !== 'none' })")
    check('the crosshair is off by default', hx['cross'] is False and not hx['shown'], hx)
    pg.keyboard.press('x'); pg.wait_for_timeout(200)
    hx2=pg.evaluate("() => ({ cross: gia.holo().stats().crosshair, shown: getComputedStyle(document.querySelector('.fx-reticle')).display !== 'none', box: document.querySelector('[data-fx-cross]')?.checked, kept: localStorage.getItem('gia-crosshair') })")
    check('…X (or the tick box) turns it on, and it is remembered', hx2['cross'] and hx2['shown'] and hx2['box'] and hx2['kept']=='1', hx2)
    pg.keyboard.press('x'); pg.wait_for_timeout(200)
    check('…and off again', pg.evaluate("() => getComputedStyle(document.querySelector('.fx-reticle')).display") == 'none')
    check('the shortcuts sheet lists X for the crosshair', "[['X'], 'Crosshair" in open(os.path.join(ROOT, 'site/app/js/keys.js')).read())
    # ---------------------------------------------------------------- helicopters
    t=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const types = ['R44', 'B06', 'AS50', 'EC45', 'A139', 'H60', 'UH1', 'B407', 'S92'];
      const out = {}; for (const ty of types) { const m = pm.realModel(ty); const r = await pm.loadRealModel(ty, {}); let n = 0; r.group.traverse((o) => { if (o.isMesh && !/-disc$/.test(o.name)) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); /* v2.74 the files are indexed: count triangles, not the drawn rotor discs */
        out[ty] = { file: m.file, as: m.as, L: r.L, S: r.S, H: r.H, tris: n, heli: pm.isHeliFile(m.file) }; } return out; }""")
    check('nine helicopter types get a real model (the S-92 borrows a relative and says which; since v2.74 the Bell 407 has its own)', all(v['heli'] for v in t.values()) and t['B407']['file']=='h-b407' and t['B407']['as'] is None and t['S92']['file']=='h-uh60' and 'Black Hawk' in t['S92']['as'] and t['R44']['as'] is None, {k: (v['file'], v['as']) for k, v in t.items()})
    check('each one is a detailed model (over 8,000 triangles), not the drawn stand-in', all(v['tris'] > 8000 for v in t.values()), {k: int(v['tris']) for k, v in t.items()})
    check('…at its real size: an R44 about 11.7 m long with its rotors, a Black Hawk about 20 m', 10.5 < t['R44']['L'] < 13 and 18 < t['H60']['L'] < 21.5 and all(2.5 < v['H'] < 6 for v in t.values()), {k: (round(v['L'], 1), round(v['H'], 1)) for k, v in t.items()})
    MOUNT="""async ([ty, alt]) => { const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb(); window.__h?.remove();
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box); window.__h = box;
      const pv = await import('/app/js/planeview.js'); const P = pv.mountPlaneView(box, { lat: 51.47, lng: -0.45, altFt: alt, ground: alt === 0, gs: 0, trk: 90, call: 'GBHEL', type: ty, cat: 8 });
      for (let i = 0; i < 80 && P.stats().realWanted && !P.stats().real && !P.stats().realErr; i++) await new Promise((r) => setTimeout(r, 500));
      await new Promise((r) => setTimeout(r, 1000)); const s = P.stats(); s.note = box.querySelector('.pv-note')?.textContent ?? ''; return s; }"""
    s=pg.evaluate(MOUNT, ['EC45', 0])
    pg.screenshot(path=os.path.join(SHOTS, 'v264-heli.png'), clip={'x':0,'y':0,'width':900,'height':560})
    check('the aircraft card shows a helicopter as its real 3D model', (s.get('real') or {}).get('file')=='h-ec145' and (s['real']['meshes'] >= 1) and s['real']['textured'], s.get('real'))
    check('…and says it is the helicopter, to scale, with the rotors turning', 'helicopter' in s['note'] and 'rotors turning' in s['note'], s['note'])
    s2=pg.evaluate(MOUNT, [None, 1500])
    check('a helicopter that sends no type is shown as the commonest one, the H125, and the card says so', (s2.get('real') or {}).get('file')=='h-as350' and 'does not say which type' in s2['note'], (s2.get('real'), s2['note'][:160]))
    pg.evaluate("() => window.__h?.remove()")
    # ---------------------------------------------------------------- NASA's machines
    h=pg.evaluate("""async () => { const m = await import('/app/js/nasamedia.js');
      const files = await Promise.all(m.HW_IDS.map(async (k) => [k, m.modelUrl(k) ? (await fetch(m.modelUrl(k), { method: 'HEAD' })).ok : null, (await fetch(m.renderUrl(k), { method: 'HEAD' })).ok]));
      return { ids: m.HW_IDS.length, files, f: ['Perseverance', 'Perseverance rover', 'HST', 'Apollo 15', 'Apollo 1', 'TERRA', 'AQUARIUS', 'LANDSAT 8', 'Viking 2', 'Spirit', 'Mars Reconnaissance Orbiter', 'James Webb Space Telescope', 'Starlink-1234'].map((n) => [n, m.hwFor(n)]),
        mars: m.AT.mars.length, moon: m.AT.moon, parse: m.parseNasa({ collection: { items: [{ data: [{ nasa_id: 'A1', title: 'ok', media_type: 'image' }], links: [{ href: 'https://x.nasa.gov/a.jpg' }] }, { data: [{ nasa_id: 'A2', media_type: 'image' }], links: [{ href: 'javascript:alert(1)' }] }, { data: [{ nasa_id: '<b>', media_type: 'image' }], links: [{ href: 'https://x.nasa.gov/b.jpg' }] }] } }) }; }""")
    check('every machine’s rendering, and its 3D model where NASA publishes one, is there', all(r[2] and r[1] is not False for r in h['files']) and sum(1 for r in h['files'] if r[1]) >= 15, [r for r in h['files'] if not r[2] or r[1] is False])
    fm=dict(h['f'])
    check('a card’s name finds its machine (Perseverance, HST, Apollo 15, TERRA, Landsat 8, Viking 2…) and nothing else', fm['Perseverance']=='perseverance' and fm['Perseverance rover']=='perseverance' and fm['HST']=='hubble' and fm['Apollo 15']=='apollo-lm' and fm['Apollo 1'] is None and fm['TERRA']=='terra' and fm['AQUARIUS'] is None and fm['LANDSAT 8']=='landsat8' and fm['Viking 2']=='viking' and fm['Spirit']=='mer' and fm['Mars Reconnaissance Orbiter']=='mro' and fm['James Webb Space Telescope']=='jwst' and fm['Starlink-1234'] is None, fm)
    check('NASA’s answers: only images, only https, only safe ids', len(h['parse'])==1 and h['parse'][0]['page']=='https://images.nasa.gov/details/A1', h['parse'])
    check('Mars has its machines listed (rovers, landers, helicopter, orbiter), the Moon its lander and orbiter', h['mars'] >= 7 and set(h['moon'])=={'apollo-lm', 'lro'}, h)
    pg.evaluate("() => gia.nasaMedia().card('perseverance')"); pg.wait_for_timeout(1500)
    try: pg.wait_for_function("() => (document.querySelector('#notes-body .hw-hero img')?.naturalWidth ?? 0) > 200", timeout=15000)  # slower on the GitHub runner
    except Exception: pass
    c=pg.evaluate("() => { const n = document.querySelector('#notes-body'); return { title: n.querySelector('h3')?.textContent, hero: n.querySelector('.hw-hero img')?.naturalWidth ?? 0, ride: n.querySelectorAll('.hw-ride li').length, rows: [...n.querySelectorAll('[data-hw-row]')].map((e) => [e.dataset.hwRow, e.dataset.hwFrom, e.querySelectorAll('.hw-strip a').length, [...e.querySelectorAll('.hw-strip a')].every((a) => a.href.startsWith('https://images.nasa.gov/details/'))]) }; }")
    check('a machine’s card: NASA’s full rendering, how it got there (rocket, cruise stage, heat shield, sky crane…)', 'Perseverance' in (c['title'] or '') and c['hero'] > 200 and c['ride'] >= 5, c)
    check('…and three rows of real NASA photos (the machine, the ride, what it saw), each linked to its NASA page', len(c['rows'])==3 and [r[0] for r in c['rows']]==['q', 'trip', 'saw'] and all(r[1]=='nasa' and r[2]==4 and r[3] for r in c['rows']), c['rows'])
    check('…searched for this machine and its launch and its own pictures', any('Perseverance' in u for u in nasa_calls) and any('Atlas' in u for u in nasa_calls) and any('Mastcam' in u for u in nasa_calls), nasa_calls[:4])
    pg.click('#notes-body [data-hw-3d]')
    try: pg.wait_for_function("() => gia.nasaMedia().stats().model", timeout=60000); ok=True
    except Exception: ok=False
    st=pg.evaluate("() => gia.nasaMedia().stats()")
    pg.wait_for_timeout(800); pg.screenshot(path=os.path.join(SHOTS, 'v264-rover.png'))
    check('“Turn it in 3D” loads NASA’s own model of the rover (Draco, decoded without WebAssembly) at its real size', ok and st['k']=='perseverance' and st['model']['meshes'] > 50 and 2 < max(st['model']['size']) < 4 and not st['err'], st)
    px=pg.evaluate("() => { const c = document.querySelector('.hw-canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); const d = new Uint8Array(4 * 40 * 40); g.readPixels(c.width / 2 - 20, c.height / 2 - 20, 40, 40, g.RGBA, g.UNSIGNED_BYTE, d); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] + d[i + 1] + d[i + 2] > 30) n++; return n; }")
    check('…and draws it (the middle of the picture is the rover, not empty)', px > 200, px)
    # a NASA library that does not answer: Wikimedia Commons instead
    pg.evaluate("""async () => { const m = await import('/app/js/nasamedia.js'); const d = document.createElement('div'); d.id = '__hw'; d.innerHTML = '<div data-hw-q="FAILNASA rover"></div>'; document.body.append(d); await m.fillHw(d); }""")
    fb=pg.evaluate("() => { const e = document.querySelector('#__hw [data-hw-q]'); const r = [e.dataset.hwFrom, e.querySelectorAll('img').length]; document.querySelector('#__hw').remove(); return r; }")
    check('when NASA’s library does not answer, Wikimedia Commons is searched instead', fb==['commons', 1], fb)
    # where the machines show up
    pg.evaluate("() => gia.cosmos.explore('mars', { instant: true })"); pg.wait_for_timeout(2500)
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.spaceCard = '1'; document.body.append(b); b.click(); b.remove(); }"); pg.wait_for_timeout(1500)
    mars=pg.evaluate("() => [...document.querySelectorAll('#notes-body .hw-chip')].map((b) => b.dataset.hw)")
    check('the Mars page lists NASA’s machines there', len(mars) >= 7 and 'perseverance' in mars and 'ingenuity' in mars, mars)
    if mars:
        pg.evaluate("() => document.querySelector('#notes-body .hw-chip[data-hw=\"ingenuity\"]').click()"); pg.wait_for_timeout(1200)
        check('…and one click opens a machine’s card', 'Ingenuity' in pg.evaluate("() => document.querySelector('#notes-body h3')?.textContent ?? ''"))
    sat=pg.evaluate("async () => { const s = await import('/app/js/satdetail.js'); return [s.satHtml({ name: 'HST', norad: 20580 }).includes('data-hw-sec=\"hubble\"'), s.satHtml({ name: 'STARLINK-1007', norad: 44713 }).includes('data-hw-sec')]; }")
    check('Hubble’s satellite card carries its machine section; an ordinary satellite does not', sat==[True, False], sat)
    pg.evaluate("() => gia.cosmos.explore('earth', { instant: true })"); pg.wait_for_timeout(1500)
    check('no page errors', not errors, errors[:3])
    check('nothing broke the page’s security policy (no eval, no WebAssembly)', not csp, csp[:2])
    ctx.close()
    # ---------------------------------------------------------------- settings saved before v2.64, and a slow Earth
    ctx=b.new_context(viewport={'width':1200,'height':760}); pg=ctx.new_page()
    held=[]
    def slow(route):
        if 'earth-blue-marble-2k' in route.request.url: held.append(route); return
        return handler(route)
    pg.route('**/*', slow)
    pg.add_init_script(INIT + "try{if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('gia-city',JSON.stringify({lean:true,lens:true,cams:false}))}}catch(e){}")
    pg.goto('http://localhost:8765/app/', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.city && gia.city()", timeout=60000); pg.wait_for_timeout(1200)
    w=pg.evaluate("() => ({ ...gia.boot.stats(), shown: !document.querySelector('#loading').classList.contains('gone') })")
    try: pg.screenshot(path=os.path.join(SHOTS, 'v264-loading.png'), timeout=8000)  # on the GitHub runner the held picture can hold up the font wait
    except Exception: pass
    check('while the Earth’s picture is still on its way, the loading screen stays up', not w['gone'] and w['shown'] and 'earth' not in w['done'], w)
    for r in held: handler(r)
    try: pg.wait_for_function("() => gia.boot.stats().gone", timeout=15000); ok=True
    except Exception: ok=False
    check('…and goes once it has arrived and the Earth is drawn', ok and pg.evaluate("() => gia.boot.stats().why")=='drawn', pg.evaluate("() => gia.boot.stats()"))
    pc=pg.evaluate("() => gia.city().prefs()")
    check('settings saved before v2.64 lose the lean-in and lens they never chose, and keep the rest', pc['lean'] is False and pc['lens'] is False and pc['cams'] is False and pc.get('p')==2, pc)
    ctx.close(); b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
