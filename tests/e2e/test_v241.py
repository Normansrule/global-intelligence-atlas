# SPDX-License-Identifier: AGPL-3.0-only
# v2.41 features after God's Eye View (gevtools.js, gev.js) and real photos first (photos.js): world radio and its
# tuner, live transit, bike share, directions, drawing, contacts, detection boxes, the representation notes and the
# photo strip. Every feed is a sample in its own format (gevmock.py).
import sys, os, hashlib, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.62');localStorage.setItem('gia-theme','%s');localStorage.removeItem('global-intelligence-atlas-drawings')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
TAGS="['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']"
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: %s }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % (ctx, TAGS))
def shot(pg, name): pg.screenshot(path=os.path.join(SHOTS, name))
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % 'dark')
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@46,8,1.1&l=sun,borders', wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe && gia.gev && gia.gev()", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.62', pg.evaluate("() => gia.VERSION")=='2.62')
    check('the four new layers are registered, with their sources', pg.evaluate("() => { const L = gia.layerManifest().layers; return ['worldradio','transit','bikeshare','drawings'].every((id) => L.some((m) => m.id === id && m.sources.every((s) => s.name))); }"))

    # ---------------------------------------------------------------- world radio
    pg.evaluate("() => gia.toggleLayer('worldradio', true)"); pg.wait_for_function("() => gia.state.data.worldradio?.list?.length", timeout=30000)
    n=pg.evaluate("() => gia.state.data.worldradio.list.length")
    check('world radio loads the HTTPS stations and drops the plain-http one', n==80, n)
    pg.evaluate("() => gia.select({ layer: 'worldradio', d: gia.state.data.worldradio.list[5] })"); pg.wait_for_timeout(1500)
    check('a station card has Play and a tuner across the nearest stations', pg.evaluate("() => !!document.querySelector('#notes [data-radio-play]') && document.querySelectorAll('#notes .tuner-ticks i').length === 60"))
    before=pg.evaluate("() => document.querySelector('#notes h3').textContent")
    pg.evaluate("() => { const r = document.querySelector('[data-radio-tuner]'); r.value = String(Math.min(Number(r.max), Number(r.value) + 7)); r.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(1800)
    after=pg.evaluate("() => document.querySelector('#notes h3').textContent")
    check('dragging the tuner opens the next station along the dial', before!=after and 'Radio Test' in after, (before, after))
    try: pg.wait_for_function("() => /A\\. Photographer · CC BY-SA 4\\.0/.test(document.querySelector('#sel-photo')?.textContent ?? '')", timeout=20000)  # v2.56: the photo arrives later on slower software graphics
    except Exception: pass
    check('the card shows a real photo strip, credited', pg.evaluate("() => /A\\. Photographer · CC BY-SA 4\\.0/.test(document.querySelector('#sel-photo')?.textContent ?? '')"))
    pg.wait_for_timeout(800); shot(pg, 'v241-radio.png')
    v=axe(pg, "'#notes'"); check('the radio card meets WCAG 2.2 AA (axe-core)', not v, v)

    # ---------------------------------------------------------------- detection boxes and contacts over Boston transit
    pg.evaluate("() => { gia.closeNotes?.(); gia.toggleLayer('worldradio', false); gia.toggleLayer('transit', true); gia.globe.pointOfView({ lat: 42.36, lng: -71.07, altitude: 0.05 }, 0); }")
    pg.wait_for_function("() => gia.state.data.transit?.vehicles?.length", timeout=30000); pg.wait_for_timeout(1500)
    nv=pg.evaluate("() => gia.state.data.transit.vehicles.length")
    check('live transit reads Boston and Toronto together', nv==64, nv)
    modes=pg.evaluate("() => [...new Set(gia.state.data.transit.vehicles.map((v) => v.mode))].sort().join(',')")
    check('subway, tram, rail, bus and ferry are told apart', modes=='bus,ferry,rail,subway,tram', modes)
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('d'); pg.wait_for_timeout(1200)
    cnt=pg.evaluate("() => gia.gev().detectCount()")
    check('D draws detection boxes on the vehicles in view', cnt>=20 and pg.evaluate("() => !document.getElementById('detect').hidden"), cnt)
    shot(pg, 'v241-detect.png')
    pg.evaluate("() => gia.gev().contacts()"); pg.wait_for_timeout(600)
    nc=pg.evaluate("() => document.querySelectorAll('#sect-tools .contact').length")
    check('Contacts lists what is tracked within 250 km, nearest first', nc>=30, nc)
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('n'); pg.wait_for_timeout(1200)
    check('N opens the nearest contact', pg.evaluate("() => /Transit vehicle|Live transit/.test(document.querySelector('#notes')?.textContent ?? '') && document.querySelector('#sect-tools .contact.on') !== null"))
    shot(pg, 'v241-contacts.png')
    v=axe(pg, "'#sect-tools'"); check('Contacts meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.keyboard.press('d')

    # ---------------------------------------------------------------- directions in Paris
    pg.evaluate("() => { gia.closeNotes?.(); gia.toggleLayer('transit', false); gia.globe.pointOfView({ lat: 48.862, lng: 2.315, altitude: 0.03 }, 0); gia.gev().directions(); }"); pg.wait_for_timeout(800)
    pg.evaluate("() => { gia.surfaceClick(48.8584, 2.2945, null); }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { gia.surfaceClick(48.8606, 2.3376, null); }"); pg.wait_for_function("() => gia.gev().route.res", timeout=20000); pg.wait_for_timeout(800)
    txt=pg.evaluate("() => document.querySelector('#sect-tools').textContent")
    check('Directions: two clicks give a route with its length, time and turns', '3.6 km' in txt and 'Turn left onto Avenue de New York' in txt, txt[:300])
    pg.evaluate("() => document.querySelector('[data-route-step=\"1\"]').click()"); pg.wait_for_timeout(1200)
    check('a turn shows a real street-level photo there', pg.evaluate("() => !!document.querySelector('.step-photo img')"))
    shot(pg, 'v241-directions.png')
    v=axe(pg, "'#sect-tools'"); check('Directions meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.querySelector('[data-route-save]').click()")

    # ---------------------------------------------------------------- draw
    pg.evaluate("() => gia.gev().draw()"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-draw-kind=\"area\"]').click()")
    for la, lo in [(48.865, 2.30), (48.865, 2.33), (48.852, 2.33), (48.852, 2.30)]: pg.evaluate(f"() => gia.surfaceClick({la}, {lo}, null)"); pg.wait_for_timeout(150)
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
    shapes=pg.evaluate("() => gia.gev().shapes().map((s) => s.kind + ':' + s.pts.length)")
    check('Draw: an area of four corners is kept, with the route saved before it', shapes==['line:5', 'area:4'], shapes)
    check('it is measured on the sphere and kept on this device', pg.evaluate("() => /km² · edge/.test(document.querySelector('#sect-tools').textContent) && JSON.parse(localStorage.getItem('global-intelligence-atlas-drawings')).length === 2"))
    gj=pg.evaluate("async () => { const m = await import('./js/gev.js'); return m.toGeoJSON(gia.gev().shapes()); }")
    check('drawings save as GeoJSON', gj['type']=='FeatureCollection' and gj['features'][1]['geometry']['type']=='Polygon')
    shot(pg, 'v241-draw.png')
    v=axe(pg, "'#sect-tools'"); check('Draw meets WCAG 2.2 AA (axe-core)', not v, v)

    # ---------------------------------------------------------------- bike share
    pg.evaluate("() => gia.globe.pointOfView({ lat: 40.755, lng: -73.985, altitude: 0.02 }, 0)"); pg.wait_for_timeout(800); pg.evaluate("() => gia.toggleLayer('bikeshare', true)")
    pg.wait_for_function("() => gia.state.data.bikeshare?.stations?.length", timeout=30000)
    bs=pg.evaluate("() => [gia.state.data.bikeshare.sys, gia.state.data.bikeshare.stations.length]")
    check('bike share picks the system nearest the view (Citi Bike)', bs==['nyc', 30], bs)

    # ---------------------------------------------------------------- real photos and the representation notes
    pg.evaluate("() => gia.select({ layer: 'bikeshare', d: { ...gia.state.data.bikeshare.stations[3], sys: 'nyc' } })"); pg.wait_for_timeout(1500)
    check('a place card leads with a real photo taken nearby', pg.evaluate("() => !!document.querySelector('#sel-photo .realphoto img')"))
    src=open(os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'app', 'js', 'planeview.js')).read()+open(os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'app', 'js', 'shipview.js')).read()+open(os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'app', 'js', 'fireview.js')).read()+open(os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'app', 'js', 'hilltop.js')).read()
    check('every drawn close-up (plane, ship, fire, hilltop) says it is a representation', src.count('class="repr') >= 4 and src.count('representation') >= 4)
    check('no errors on the page', not errors, errors[:3])
    ctx.close()

    # light theme look of the radio card
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % 'light')
    pg.goto('http://localhost:8765/app/#@8,2,1.2&l=sun,borders,worldradio', wait_until='commit'); pg.wait_for_function("() => window.gia && gia.state.data.worldradio?.list?.length", timeout=60000); pg.wait_for_timeout(1500)
    pg.evaluate("() => gia.select({ layer: 'worldradio', d: gia.state.data.worldradio.list[65] })"); pg.wait_for_timeout(1800)
    shot(pg, 'v241-radio-light.png')
    v=axe(pg, "'#notes'"); check('the radio card meets WCAG 2.2 AA in the light theme too', not v, v)
    ctx.close(); b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
