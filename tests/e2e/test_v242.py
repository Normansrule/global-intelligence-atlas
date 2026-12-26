# SPDX-License-Identifier: AGPL-3.0-only
# v2.42, after God's Eye View (tracker.js, trackmath.js) and real photos on more cards (photos.js): Track anything with
# its trail, readout and camera hand-off; Global context and back; the Scene director (play, link, clip); Noir.
import sys, os, hashlib
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','%s');localStorage.removeItem('global-intelligence-atlas-scene')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    # v2.77: let the panel's fade-in finish first (a hint caught at 10 % opacity mid-fade fails the contrast check)
    pg.evaluate("async () => { for (let i = 0; i < 30 && document.getAnimations().some((a) => a.playState === 'running' && a.effect?.target?.closest?.('.panel, section, aside')); i++) await new Promise((r) => setTimeout(r, 100)); }")
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
def shot(pg, name): pg.screenshot(path=os.path.join(SHOTS, name))
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % 'dark')
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@50,0,1.4&l=sun,borders,aircraft', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.tracker && gia.tracker() && gia.state.data.aircraft?.ac?.length", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')

    # ---------------------------------------------------------------- Track anything: a flight
    pg.evaluate("() => { const a = gia.state.data.aircraft.ac.find((x) => x.kt > 200 && !x.ground && /^[0-9a-f]{6}$/.test(x.id)); window.__a = a.id; gia.select({ layer: 'aircraft', d: a }); }"); pg.wait_for_timeout(1500)
    try: pg.wait_for_function("() => /This aircraft · Test Photographer/.test(document.querySelector('#deck-realphoto')?.textContent ?? '')", timeout=12000)
    except Exception: pass
    check('the flight card leads with the real aircraft, credited', pg.evaluate("() => !!document.querySelector('#deck-realphoto .realphoto img') && /This aircraft · Test Photographer/.test(document.querySelector('#deck-realphoto').textContent)"))
    pg.evaluate("() => document.querySelector('#notes [data-track]').click()"); pg.wait_for_timeout(1500)
    try: pg.wait_for_function("() => gia.tracker().trail() >= 2", timeout=15000) # the trail grows with each position update; slow software graphics take longer
    except Exception: pass
    t=pg.evaluate("() => ({ key: gia.tracker().tracking(), trail: gia.tracker().trail(), bar: document.querySelector('#trackbar')?.innerText ?? '', hidden: document.querySelector('#trackbar')?.hidden, pressed: document.querySelector('#notes [data-track]')?.getAttribute('aria-pressed') })")
    check('Track locks on: a key, a growing trail and a readout with height, speed, heading and position', t['key']=='id:'+pg.evaluate("() => window.__a") and t['trail']>=2 and all(k in t['bar'] for k in ['ALT','SPD','HDG','POS']) and not t['hidden'] and t['pressed']=='true', t)
    try: pg.wait_for_function("() => { const a = gia.state.data.aircraft.ac.find((x) => x.id === window.__a); const v = gia.state.pov; return Math.hypot(a.lat - v.lat, a.lng - v.lng) < 0.6 && gia.globe.pointOfView().altitude < 0.37; }", timeout=20000) # v2.48: the camera's flight can take a while in slow software graphics
    except Exception: pass
    near=pg.evaluate("() => { const a = gia.state.data.aircraft.ac.find((x) => x.id === window.__a); const v = gia.state.pov; return Math.hypot(a.lat - v.lat, a.lng - v.lng); }")
    check('the camera zooms in and stays on the tracked plane', near < 0.6 and pg.evaluate("() => gia.globe.pointOfView().altitude") < 0.37, near)
    shot(pg, 'v242-track.png')
    v=axe(pg, "'#trackbar'"); check('the tracking readout meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('f'); pg.wait_for_timeout(400)
    check('F lets go', pg.evaluate("() => gia.tracker().tracking() === null && document.querySelector('#trackbar').hidden"))

    # ---------------------------------------------------------------- the nearest live camera
    pg.evaluate("async () => { gia.closeNotes?.(); const j = await (await fetch('data/cameras.json')).json(); const c = j.cams.find((x) => x[4]); gia.tracker().track({ layer: 'landmarks', d: { name: 'Test spot', lat: c[2] + 0.03, lng: c[3] } }); }")
    pg.wait_for_function("() => gia.tracker().trackCamera()", timeout=20000); pg.wait_for_timeout(500)
    cam=pg.evaluate("() => gia.tracker().trackCamera()?.km ?? null")
    check('a tracked place offers the nearest live camera within 50 km', cam is not None and cam < 10 and pg.evaluate("() => !!document.querySelector('[data-track-cam]')"), cam)
    pg.evaluate("() => document.querySelector('[data-track-cam]').click()"); pg.wait_for_timeout(1500)
    check('one click hands off to that camera', pg.evaluate("() => /Live camera/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.evaluate("() => { gia.tracker().untrack(true); gia.closeNotes?.(); }")

    # ---------------------------------------------------------------- Global context
    pg.evaluate("() => gia.globe.pointOfView({ lat: 41.9, lng: 12.5, altitude: 0.3 }, 0)"); pg.wait_for_timeout(600)
    before=pg.evaluate("() => [...gia.state.on].sort()")
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('g'); pg.wait_for_timeout(2600)
    g=pg.evaluate("() => ({ on: gia.tracker().contextOn(), added: gia.tracker().contextAdded(), alt: gia.globe.pointOfView().altitude, layers: [...gia.state.on] })")
    check('G turns on the full picture over the whole Earth', g['on'] and all(x in g['layers'] for x in ['ships','satellites','quakes','fires','alerts']) and g['alt']>2, g)
    shot(pg, 'v242-context.png')
    pg.keyboard.press('g')
    try: pg.wait_for_function("() => { const p = gia.globe.pointOfView(); return Math.abs(p.altitude - 0.3) < 0.02 && Math.abs(p.lat - 41.9) < 0.05; }", timeout=12000) # wait for the camera to arrive
    except Exception: pass
    after=pg.evaluate("() => [...gia.state.on].sort()"); pov=pg.evaluate("() => gia.globe.pointOfView()")
    check('G again gives back exactly your layers and your view', after==before and abs(pov['lat']-41.9)<0.05 and abs(pov['altitude']-0.3)<0.02, (before, after, pov))

    # ---------------------------------------------------------------- Scene director
    pg.evaluate("() => gia.tracker().director()"); pg.wait_for_timeout(400)
    pg.evaluate("() => { gia.globe.pointOfView({ lat: 48.8584, lng: 2.2945, altitude: 0.05 }, 0); }"); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('[data-dir-add]').click()")
    pg.evaluate("() => { gia.globe.pointOfView({ lat: 40.6892, lng: -74.0445, altitude: 0.08 }, 0); }"); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('[data-dir-add]').click()")
    pg.evaluate("() => { const i = document.querySelector('[data-dir-sec=\"1\"]'); i.value = '2'; i.dispatchEvent(new Event('change', { bubbles: true })); }")
    check('the director keeps two shots', pg.evaluate("() => gia.tracker().shots().length === 2 && document.querySelectorAll('.shots-list li').length === 2 && gia.tracker().shots()[1].sec === 2"))
    shot(pg, 'v242-director.png')
    v=axe(pg, "'#sect-tools'"); check('the director meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.querySelector('[data-dir-play]').click()"); pg.wait_for_timeout(1300)
    mid=pg.evaluate("() => ({ playing: gia.tracker().playing(), alt: gia.globe.pointOfView().altitude })")
    pg.wait_for_function("() => !gia.tracker().playing()", timeout=15000)
    end=pg.evaluate("() => gia.globe.pointOfView()")
    check('Play flies between the shots, rising over the Atlantic, and ends on the last one', mid['playing'] and mid['alt'] > 0.3 and abs(end['lat']-40.6892)<0.01 and abs(end['lng']+74.0445)<0.01, (mid, end))
    pg.evaluate("() => document.querySelector('[data-dir-rec]').click()")
    pg.wait_for_function("() => !gia.tracker().playing()", timeout=20000); pg.wait_for_timeout(1500)
    clip=pg.evaluate("() => gia.tracker().clipBytes()")
    check('Record a clip gives a video to download', clip > 1000 and pg.evaluate("() => !!document.querySelector('a[download=\"atlas-tour.webm\"]')"), clip)
    link=pg.evaluate("() => gia.tracker().shareLink()")
    check('the tour fits in a link', 'sc=48.8584%2C2.2945' in link, link)
    ctx.close()

    # a shared tour link opens the director with its shots, in the light theme; plus Noir and photos by name
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % 'light')
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(link.replace('#', '#').split('#')[0] + '#' + link.split('#', 1)[1], wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.tracker && gia.tracker() && gia.tracker().shots().length === 2", timeout=60000); pg.wait_for_timeout(3500)
    check('a shared tour link opens the director with its shots', pg.evaluate("() => document.querySelectorAll('.shots-list li').length === 2"))
    v=axe(pg, "'#sect-tools'"); check('the director meets WCAG 2.2 AA in the light theme too', not v, v)
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('7'); pg.wait_for_timeout(600)
    check('7 is Noir: black-and-white film', pg.evaluate("() => document.body.dataset.look === 'noir' && /grayscale\\(1\\)/.test(getComputedStyle(document.querySelector('#globe canvas')).filter)"))
    shot(pg, 'v242-noir.png'); pg.keyboard.press('1')
    pg.evaluate("() => gia.toggleLayer('landmarks', true)"); pg.wait_for_function("() => (gia.state.data.landmarks?.length ?? gia.state.data.landmarks?.list?.length ?? 0) > 0", timeout=30000)
    pg.evaluate("() => { const L = gia.state.data.landmarks; const d = (Array.isArray(L) ? L : L.list ?? L.items)[0]; gia.select({ layer: 'landmarks', d }); }"); pg.wait_for_timeout(2000)
    check('a landmark card looks its photo up by name', pg.evaluate("() => /This place · A\\. Photographer/.test(document.querySelector('#sel-photo')?.textContent ?? '') && !!document.querySelector('#notes [data-track]')"), pg.evaluate("() => document.querySelector('#sel-photo')?.textContent"))
    root=os.path.join(os.path.dirname(__file__), '..', '..', 'site', 'app', 'js')
    src=''.join(open(os.path.join(root, f)).read() for f in ['docking.js', 'surroundings.js'])
    check('the ISS docking scene and the 3D surroundings say they are representations', src.count('class="repr') == 2)
    check('no errors on the page', not errors, errors[:3])
    ctx.close(); b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
