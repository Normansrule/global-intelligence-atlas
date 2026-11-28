# SPDX-License-Identifier: AGPL-3.0-only
# v2.40 the hilltop view (hilltop.js, hillmath.js), accessibility to WCAG 2.2 AA (checked with axe-core) and the
# framing guard (guard.js). The hilltop view runs on a made-up valley town (hillworld.py): its heights, picture,
# buildings and places all come from the same lat/lng sums, so every tile agrees with every other.
import sys, os, math, hashlib
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
import hillworld as W
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.41');localStorage.setItem('gia-theme','%s')}catch(e){}"
# axe-core 4.10.2 (MPL-2.0), installed by the CI step; its SHA-256 is checked so a changed file cannot run here
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
check('axe-core 4.10.2 is the exact file expected', AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA)
TAGS="['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']"
def axe(pg, ctx='document'):
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: %s }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % (ctx, TAGS))
route=W.route(handler)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS+['--disable-features=LocalNetworkAccessChecks'])  # lets the made-up site below frame localhost
    # ---------------------------------------------------------------- accessibility of the app in both themes
    for theme in ('dark', 'light'):
        ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % theme)
        pg.goto('http://localhost:8765/app/#@30,10,2.2&l=borders,quakes,fires', wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe && gia.state.data.quakes", timeout=60000); pg.wait_for_timeout(3000)
        if theme=='dark': check('version 2.40', pg.evaluate("() => gia.VERSION")=='2.41')
        v=axe(pg); check(f'the app meets WCAG 2.2 AA in the {theme} theme (axe-core: no violations)', not v, v)
        if theme=='dark':
            check('the page itself is not marked as a ticked radio button', pg.evaluate("() => document.body.getAttribute('aria-checked')") is None)
            pg.click('.rail [data-section=tools]'); pg.wait_for_timeout(300); pg.click('#sect-tools [data-tool=clock]'); pg.wait_for_timeout(400)
            v=axe(pg); check('… and with a tool open', not v, v)
        ctx.close()
    ctx=b.new_context(viewport={'width':1280,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.goto('http://localhost:8765/fluid/', wait_until='load'); pg.wait_for_timeout(2000)
    n=pg.evaluate("() => [...document.querySelectorAll('.dg input, .dg select')].filter((e) => !e.getAttribute('aria-label')).length")
    check('every control in the fluid lab has a name a screen reader can say', n==0 and not axe(pg), n)
    ctx.close()
    # ---------------------------------------------------------------- security.txt and the framing guard
    pg=b.new_page(); r=pg.goto('http://localhost:8765/.well-known/security.txt'); t=r.text()
    import re, datetime
    ex=re.search(r'^Expires: (\S+)', t, re.M)
    check('security.txt says where to report a problem, and has not expired', r.ok and 'Contact: https://github.com/' in t and ex and datetime.datetime.fromisoformat(ex.group(1).replace('Z', '+00:00')) > datetime.datetime.now(datetime.timezone.utc), t[:200])
    def stranger(route):
        if route.request.url.startswith('https://stranger.example/frame'): return route.fulfill(status=200, body='<!doctype html><title>x</title><iframe id="f" src="http://localhost:8765/learn/" width="800" height="600"></iframe>', headers={'Content-Type':'text/html'})
        return handler(route)
    pg.route('**/*', stranger); pg.goto('https://stranger.example/frame', wait_until='load'); pg.wait_for_timeout(2500)
    fr=pg.frame_locator('#f')
    check('another site framing the Atlas only gets a link to open it in its own tab', fr.locator('#gia-framed').count()==1 and fr.locator('#gia-framed').get_attribute('target')=='_blank')
    pg.goto('http://localhost:8765/learn/', wait_until='load'); pg.wait_for_timeout(500)
    check('… while the page on its own is untouched', pg.locator('#gia-framed').count()==0)
    pg.close()
    # ---------------------------------------------------------------- the hilltop view
    pg=b.new_page(viewport={'width':1440,'height':900}); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/*', route); pg.add_init_script(INIT % 'dark')
    pg.goto(f'http://localhost:8765/app/#@{W.LAT},{W.LNG},0.004&l=borders', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(2500)
    pg.click('#tilt')
    pg.wait_for_function("() => gia.hilltop && gia.hilltop.state().ready", timeout=90000)
    pg.wait_for_function("() => gia.hilltop.state().imagery.near && gia.hilltop.state().imagery.far", timeout=60000); pg.wait_for_timeout(1500)
    s=pg.evaluate("() => gia.hilltop.state()")
    check('the tilt button opens the hilltop view, over the whole window', pg.evaluate("() => { const o = document.querySelector('.ht-overlay'); const r = o.getBoundingClientRect(); return o.getAttribute('role') === 'dialog' && r.width === innerWidth && r.height === innerHeight; }"))
    check('you stand on the highest ground a few km out, not in the middle of the town', not s['hill']['flat'] and s['hill']['relief'] > 400 and 2500 < s['hill']['dist'] < 4600, s['hill'])
    z=pg.evaluate("() => [gia.hilltop.eyeZ(), gia.hilltop.zAt(0, 0)]")
    check('… high above the town, facing it', z[0]-z[1] > 450 and abs(((s['yaw']-s['hill']['facing']+540)%360)-180) < 1 and s['pitch'] < 0, (z, s['yaw'], s['hill']['facing'], s['pitch']))
    check('real hills near and far (two height grids, out to 30 km), with the satellite picture draped over them', s['nearN']==241 and s['farN']==129 and s['imagery']['near'] and s['imagery']['far'], s)
    check('the town’s buildings stand up, the tallest found', s['buildings'] > 400 and s['tallest']['name']=='Torre Uno' and s['tallest']['h']==180, (s['buildings'], s['tallest']))
    P=pg.evaluate("() => gia.hilltop.pois()")
    names={q['name'] for q in P}
    check('labels for the sights, peaks, parks, districts and the lake, plus the tallest building and the highest ground', {'Monte Prova','Civic Museum','Parco Grande','Old Town','Lago Chiaro','Torre Uno','Belvedere'} <= names and any(q['kind']=='Highest ground' for q in P), names)
    check('labels pop up over what you can see', s['shown'] >= 3 and pg.locator('.ht-pop.on').count()==s['shown'], s['shown'])
    pg.screenshot(path=os.path.join(SHOTS, 'v240-hilltop.png'))
    v=axe(pg, "document.querySelector('.ht-overlay')")
    check('the hilltop view meets WCAG 2.2 AA too (axe-core)', not v, v)
    # the land in front hides what is behind it
    hid=pg.evaluate("() => { const h = gia.hilltop; const s = h.state(); return h.pois().filter((p) => !p.seen).length; }")
    check('labels behind a ridge stay hidden', hid >= 1, hid)
    # heights to stand at, and taller hills
    e0=pg.evaluate("() => gia.hilltop.eyeZ()"); pg.click('[data-ht-eye="2"]'); pg.wait_for_timeout(300); e2=pg.evaluate("() => gia.hilltop.eyeZ()")
    check('Helicopter lifts you 420 m higher', abs((e2-e0)-420) < 0.5 and pg.get_attribute('[data-ht-eye="2"]', 'aria-checked')=='true', (e0, e2))
    pg.click('[data-ht-eye="0"]')
    h1=pg.evaluate(f"() => gia.hilltop.zAt({s['hill']['x']}, {s['hill']['y']})"); pg.click('[data-ht-relief="2"]'); pg.wait_for_timeout(500); h2=pg.evaluate(f"() => gia.hilltop.zAt({s['hill']['x']}, {s['hill']['y']})")
    check('Hills ×2 draws the land twice as tall above the town', abs(h2-2*h1) < 1, (h1, h2))
    pg.screenshot(path=os.path.join(SHOTS, 'v240-hilltop-x2.png'))
    pg.click('[data-ht-relief="1"]'); pg.wait_for_timeout(300)
    # looking around without dragging (WCAG 2.5.7) and with the keyboard
    y0=pg.evaluate("() => gia.hilltop.state().yaw"); pg.click('[data-ht-turn="right"]'); y1=pg.evaluate("() => gia.hilltop.state().yaw")
    pg.focus('.ht-canvas'); pg.keyboard.press('ArrowLeft'); y2=pg.evaluate("() => gia.hilltop.state().yaw")
    check('the turn buttons and the arrow keys look around', abs(((y1-y0+540)%360)-180-15) < 0.01 and abs(((y2-y1+540)%360)-180+6) < 0.01, (y0, y1, y2))
    pg.mouse.move(700, 600); pg.mouse.down(); pg.mouse.move(500, 600, steps=5); pg.mouse.up(); y3=pg.evaluate("() => gia.hilltop.state().yaw")
    check('… and so does dragging', abs(((y3-y2+540)%360)-180) > 5, (y2, y3))
    # a label's card
    first=pg.locator('.ht-pop.on').first; nm=first.locator('b').inner_text(); first.click(); pg.wait_for_timeout(300)
    card=pg.locator('.ht-card').inner_text()
    check('a label opens a card: how far, which way and how high', nm in card and ' to the ' in card and 'above sea level' in card, card)
    pg.click('.ht-card [data-ht=lookat]'); pg.wait_for_timeout(1600)
    st=pg.evaluate("() => gia.hilltop.state()"); pz=next(q for q in pg.evaluate("() => gia.hilltop.pois()") if q['name']==nm)
    want=math.degrees(math.atan2(pz['x']-st['x'], pz['y']-st['y']))%360
    check('… and “Turn to it” turns you to face it', abs(((st['yaw']-want+540)%360)-180) < 2, (st['yaw'], want))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('Esc closes the card first', pg.locator('.ht-card').is_hidden() and pg.locator('.ht-overlay').count()==1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    check('… then the view, back to the globe still tilted, focus on the tilt button', pg.locator('.ht-overlay').count()==0 and pg.get_attribute('#tilt', 'aria-pressed')=='true' and pg.evaluate("() => document.activeElement.id")=='tilt' and pg.evaluate("() => !gia.hilltop"))
    pg.keyboard.press('v'); pg.wait_for_timeout(500)
    check('V turns the tilt off', pg.evaluate("gia.tilter().get()")==0 and pg.get_attribute('#tilt', 'aria-pressed')=='false')
    # flat land: start from drone height, and say why
    pg.evaluate("() => gia.openHill()"); pg.wait_for_function("() => gia.hilltop && gia.hilltop.state().ready", timeout=60000)
    pg.keyboard.press('v'); pg.wait_for_timeout(600)
    check('V inside the view closes it and turns the tilt off', pg.locator('.ht-overlay').count()==0 and pg.evaluate("gia.tilter().get()")==0)
    check('no page errors', not errs, errs[:3])
    pg.close()
    pg=b.new_page(viewport={'width':1280,'height':800}); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    from mock import _png_px, _terrarium
    FLAT=_png_px(256, 256, lambda x, y: _terrarium(15))
    def flat(route):
        if 'elevation-tiles-prod/terrarium/' in route.request.url: return route.fulfill(status=200, body=FLAT, headers={'Content-Type':'image/png','Access-Control-Allow-Origin':'*'})
        return handler(route)  # the default mock otherwise: no imagery, no places
    pg.route('**/*', flat); pg.add_init_script(INIT % 'dark')
    pg.goto('http://localhost:8765/app/#@10,10,0.004&l=borders', wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
    pg.evaluate("() => gia.openHill()"); pg.wait_for_function("() => gia.hilltop && gia.hilltop.state().ready", timeout=60000); pg.wait_for_timeout(800)
    s=pg.evaluate("() => gia.hilltop.state()"); hud=pg.locator('.ht-hud').inner_text()
    check('on flat land it starts at drone height and says so; land coloured by height when there is no picture', s['hill']['flat'] and s['eye']==1 and 'nearly flat' in hud and not s['imagery']['near'], (s['hill'], s['eye'], hud))
    check('… and still works with no OpenStreetMap places', 'OpenStreetMap places did not load' in hud and s['pois'] >= 1 and not errs, (hud, errs[:2]))
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
