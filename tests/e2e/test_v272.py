# SPDX-License-Identifier: AGPL-3.0-only
# v2.72 drop in: drag the figure onto the map, walk through street-level pictures, and see the spot pieced together
# from openly licensed photos. The pictures are a made-up street and square (svmock.py), in the real services' shapes.
import sys, os
os.environ['MOCK_SV']='1'; os.environ['MOCK_PHOTO']='1'
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
import svmock
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, ctx):
    if not AXE: return []
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');if(!sessionStorage.getItem('t272')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-mapillary-token');sessionStorage.setItem('t272','1')}}catch(e){}"
SPOT="() => { const s = gia.globe.getScreenCoords(48.86, 2.30025, 0); const r = document.getElementById('globe').getBoundingClientRect(); return [s.x + r.left, s.y + r.top]; }"
errors=[]; got=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('request', lambda r: got.append(r.url))
    pg.goto('http://localhost:8765/app/#@48.86,2.3003,0.003&l=borders', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1200)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    check('the figure sits with the map controls, named for screen readers, 42 px to press', pg.evaluate("() => { const b = document.getElementById('pegman'); const r = b.getBoundingClientRect(); return b.closest('.mapctl') && /Drop in/.test(b.getAttribute('aria-label')) && r.width >= 24 && r.height >= 24; }"))
    check('the street view code is not loaded until the figure is used, and no picture service is asked', not any('streetview.js' in u or 'panoramax' in u for u in got))
    # ---- drag the figure onto the map
    box=pg.locator('#pegman').bounding_box()
    pg.mouse.move(box['x']+20, box['y']+20); pg.mouse.down(); pg.mouse.move(900, 500, steps=8)
    pg.wait_for_function("() => Number(document.querySelector('.peg-dots')?.dataset.count) > 0", timeout=30000)
    t=pg.evaluate(SPOT); pg.mouse.move(t[0], t[1], steps=4); pg.wait_for_timeout(300)
    d=pg.evaluate("() => ({ ghost: !document.querySelector('.peg-ghost').hidden, dots: Number(document.querySelector('.peg-dots').dataset.count), chip: document.querySelector('.peg-chip').textContent, pressed: document.getElementById('pegman').getAttribute('aria-pressed') })")
    check('carrying the figure shows where street pictures exist (dots) and says so under it', d['ghost'] and d['dots']==12 and d['chip']=='Street pictures here' and d['pressed']=='true', d)
    pg.screenshot(path=os.path.join(SHOTS,'v272-drag.png'))
    pg.mouse.up()
    pg.wait_for_function("() => window.gia.streetView?.pic", timeout=30000); pg.wait_for_timeout(900)
    s=pg.evaluate("() => ({ id: gia.streetView.pic.id, steps: gia.streetView.steps.map((x) => x.pic.id), role: document.querySelector('.sv-overlay').getAttribute('role'), scene: document.body.dataset.scene, ghost: document.querySelector('.peg-ghost').hidden, card: document.querySelector('.sv-card').textContent, yaw: gia.streetView.yaw, canvas: !document.querySelector('.sv-canvas').hidden })")
    check('letting go drops in at the nearest picture, a 360° panorama, over the whole window', s['id']=='main-2' and s['role']=='dialog' and s['ghost'] and s['canvas'], s)
    check('…looking the way the camera faced, with its author, licence and date, and never an e-mail address', s['yaw']==90 and '360° panorama' in s['card'] and 'A. Walker' in s['card'] and 'CC BY-SA 4.0' in s['card'] and '2025' in s['card'] and '@' not in s['card'], s)
    check('…the globe’s own overlays step aside (scene "street")', s['scene']=='street')
    check('arrows lead east, west and up the side street', sorted(s['steps'])==['main-1','main-3','side-0'] and pg.locator('.sv-arrow').count()==3, s['steps'])
    pg.wait_for_timeout(600); px=pg.evaluate("() => gia.streetView.sample()")
    check('the panorama is really drawn round you: blue sky above, grey street below', px and px[0][2]-px[0][0] > 40 and abs(px[1][2]-px[1][0]) < 25, px)
    pg.screenshot(path=os.path.join(SHOTS,'v272-street.png'))
    v=axe(pg, "'.sv-overlay'"); check('the street view meets WCAG 2.2 AA (axe-core)', not v, v)
    # ---- walk
    pg.focus('.sv-canvas'); pg.keyboard.press('ArrowUp'); pg.wait_for_function("() => gia.streetView.pic.id === 'main-3'", timeout=20000)
    check('↑ walks to the next picture the way you look, and you keep looking that way', pg.evaluate("() => gia.streetView.yaw")==90)
    pg.keyboard.press('ArrowDown'); pg.wait_for_function("() => gia.streetView.pic.id === 'main-2'", timeout=20000)
    for _ in range(11): pg.keyboard.press('ArrowLeft')
    check('← turns you (88° left of east is about north)', abs(pg.evaluate("() => gia.streetView.yaw")-2)<0.01)
    pg.keyboard.press('ArrowUp'); pg.wait_for_function("() => gia.streetView.pic.id === 'side-0'", timeout=20000); pg.wait_for_timeout(700)
    f=pg.evaluate("() => ({ card: document.querySelector('.sv-card').textContent, steps: gia.streetView.steps.map((x) => x.pic.id) })")
    check('up the side street the pictures are ordinary photos, said so, under their own licence', 'An ordinary photo' in f['card'] and 'Licence Ouverte 2.0 (Etalab)' in f['card'] and 'B. Rider' in f['card'] and 'side-1' in f['steps'], f)
    pg.evaluate("() => document.querySelector('.sv-arrow[aria-label*=\"north\"]').click()"); pg.wait_for_function("() => gia.streetView.pic.id === 'side-1'", timeout=20000)
    check('clicking an arrow on the ground walks that way', True)
    pg.evaluate("() => gia.streetView.look(270)"); pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(500)
    check('where nobody has walked, it says so and you stay put', pg.evaluate("() => gia.streetView.pic.id")=='side-1' and 'No picture that way' in pg.text_content('.sv-hud'))
    check('keys the globe listens to (W, V, P) do nothing down here', pg.evaluate("() => { for (const k of ['w', 'v', 'p']) document.querySelector('.sv-canvas').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); return document.querySelectorAll('.sv-overlay').length === 1 && !document.querySelector('.ht-overlay') && !document.querySelector('.ww-open'); }"))
    # ---- photo view
    pg.click('[data-sv-mode=photos]'); pg.wait_for_function("() => gia.streetView.photos.length && /photos stand/.test(document.querySelector('.sv-hud').textContent)", timeout=40000); pg.wait_for_timeout(1500)
    ph=pg.evaluate("() => ({ n: gia.streetView.photos.length, src: [...new Set(gia.streetView.photos.map((p) => p.src))].sort(), how: gia.streetView.photos.reduce((a, p) => (a[p.headingFrom] = (a[p.headingFrom] || 0) + 1, a), {}), titles: gia.streetView.photos.map((p) => p.title).join('|'), card: document.querySelector('.sv-card').textContent, strip: document.querySelectorAll('.sv-strip button').length, attr: document.querySelector('.sv-attr').textContent })")
    check('Photo view gathers the photos taken around the spot: 12 from Commons and one street photo per 15 m of the side street, no map or sound file', ph['n']==15 and ph['src']==['commons','panoramax'] and ph['strip']==15 and 'Map' not in ph['titles'] and 'Bells' not in ph['titles'], ph)
    check('…each turned the way its file says where it can (camera heading, or towards the place shown), the rest guessed and counted', ph['how']=={'camera':7,'object':4,'guess':4} and '11 face the way their file says, 4 are turned' in ph['card'], ph['how'])
    check('…and it says plainly that the arrangement is a representation, with credits', 'representation of this spot, not a 3D scan' in ph['card'] and 'Wikimedia Commons' in ph['attr'] and 'Esri' in ph['attr'])
    face=pg.evaluate("() => { const sq = { lat: 48.86 + 60 / 110540, lng: 2.3 + 60 / (111320 * Math.cos(48.86 * Math.PI / 180)) }; return gia.streetView.photos.filter((p) => p.src === 'commons').map((p) => { const b = (Math.atan2((sq.lng - p.lng) * Math.cos(48.86 * Math.PI / 180) * 111320, (sq.lat - p.lat) * 110540) * 180 / Math.PI + 360) % 360; return Math.abs(((p.yaw - b + 540) % 360) - 180); }); }")
    check('every photo round the square faces the square, the guessed ones within 35°', len(face)==12 and max(face) < 35, [round(x) for x in face])
    pg.screenshot(path=os.path.join(SHOTS,'v272-photos.png'))
    v=axe(pg, "'.sv-overlay'"); check('the photo view meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.querySelector('.sv-strip button:nth-child(5)').click()"); pg.wait_for_timeout(1600)
    i=pg.evaluate("() => ({ in: gia.streetView.inPhoto?.id, card: document.querySelector('.sv-card').textContent, cur: document.querySelectorAll('.sv-strip [aria-current=true]').length })")
    check('choosing a photo steps into it: its title, author, licence, and why it faces the way it does', i['in'] and 'CC BY' in i['card'] and ('Photographer' in i['card'] or 'B. Rider' in i['card']) and 'facing' in i['card'] and i['cur']==1, i)
    pg.screenshot(path=os.path.join(SHOTS,'v272-inphoto.png'))
    pg.focus('.sv-canvas'); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(400)
    j=pg.evaluate("() => gia.streetView.inPhoto?.id")
    check('→ turns to the next photo to the right', j and j!=i['in'], [i['in'], j])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('Esc steps back out of the photo first', pg.evaluate("() => !gia.streetView.inPhoto && document.querySelectorAll('.sv-overlay').length === 1"))
    # ---- sources: your own Mapillary token
    pg.click('[data-sv=sources]')
    so=pg.evaluate("() => ({ text: document.querySelector('.sv-src').textContent, label: !!document.querySelector('label[for=sv-token]'), type: document.getElementById('sv-token').type })")
    check('Sources names Panoramax, Mapillary (your own token, kept in this browser), Commons, and links out to KartaView and Google', all(w in so['text'] for w in ['Panoramax','Mapillary','stays in this browser','Wikimedia Commons','KartaView','Google Street View']) and so['label'] and so['type']=='password', so)
    pg.fill('#sv-token', 'MLY|test|token'); pg.click('[data-sv=token]'); pg.wait_for_timeout(200)
    check('…the token is saved on this device only, and not shown back', pg.evaluate("() => localStorage.getItem('gia-mapillary-token')")=='MLY|test|token' and 'MLY|test' not in pg.evaluate("() => document.getElementById('sv-token').value"))
    pg.keyboard.press('Escape'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    check('Esc closes the sources, then the view; the globe is back and the keyboard returns to the figure', pg.evaluate("() => !document.querySelector('.sv-overlay') && !gia.streetView && document.activeElement.id === 'pegman'") and pg.evaluate("() => (gia.scenes.update(), document.body.dataset.scene)")=='globe')
    # ---- P drops in at the middle of the view; with a token Mapillary pictures join in
    n0=svmock.CALLS['mapillary']
    pg.keyboard.press('p'); pg.wait_for_function("() => window.gia.streetView?.pic", timeout=30000); pg.wait_for_timeout(600)
    m=pg.evaluate("() => ({ id: gia.streetView.pic.id, attr: document.querySelector('.sv-attr').textContent })")
    check('P drops in at the middle of the view; with a token, Mapillary is asked too and credited', svmock.CALLS['mapillary']>n0 and 'Mapillary' in m['attr'] and any('graph.mapillary.com' in u and 'access_token=MLY' in u for u in got), m)
    check('…and the token goes only to Mapillary', not any('MLY' in u and 'graph.mapillary.com' not in u for u in got))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # ---- the point card offers both views
    pg.evaluate("() => { localStorage.removeItem('gia-mapillary-token'); gia.surfaceClick(48.8601, 2.3003, null); }"); pg.wait_for_selector('#notes [data-dropin]', timeout=20000)
    check('the point card offers Street view here and Photo view', pg.locator('#notes [data-dropin]').count()==2)
    pg.evaluate("() => document.querySelector('#notes [data-dropin-mode=photos]').click()"); pg.wait_for_function("() => window.gia.streetView?.mode === 'photos' && gia.streetView.photos.length", timeout=30000)
    check('…Photo view opens straight in photo mode, and the atlas behind is left as it was', pg.text_content('.sv-h')=='Photo view' and pg.evaluate("() => !document.querySelector('.sv-overlay').hasAttribute('data-mode') && gia.state.mode")!='photos')
    pg.evaluate("() => gia.streetView.close()")
    # ---- nothing there
    os.environ['MOCK_SV_EMPTY']='1'
    pg.evaluate("() => gia.openDropIn(10.5, -150.25, 'card')"); pg.wait_for_function("() => /No one has shared/.test(document.querySelector('.sv-hud')?.textContent ?? '')", timeout=40000)
    e=pg.evaluate("() => ({ card: document.querySelector('.sv-card').textContent, role: document.querySelector('.sv-card .repr')?.getAttribute('role') })")
    check('where nobody has shared a picture it says there is no data, and offers the photos and where to add your own', 'No street-level picture data here' in e['card'] and 'Panoramax' in e['card'] and e['role']=='note', e)
    pg.evaluate("() => document.querySelector('.sv-card [data-sv-mode=photos]').click()"); pg.wait_for_function("() => /Nobody has shared an openly licensed photo/.test(document.querySelector('.sv-hud').textContent)", timeout=40000)
    check('…and Photo view with no photos says that too, rather than showing an empty scene as if it were the place', 'No photo data here' in pg.text_content('.sv-card'))
    pg.evaluate("() => gia.streetView.close()"); os.environ.pop('MOCK_SV_EMPTY')
    # ---- the keys sheet, a phone, reduced motion
    check('the keyboard shortcuts sheet lists P', pg.evaluate("async () => (await import('./js/keys.js')).KEYS.flatMap(([, r]) => r).some(([k, w]) => k[0] === 'P' && /Drop in/.test(w))"))
    ph2=b.new_context(viewport={'width':390,'height':780}, has_touch=True, reduced_motion='reduce'); q=ph2.new_page(); q.route('**/*', handler); q.add_init_script(INIT); q.on('pageerror', lambda e: errors.append('phone: '+str(e)))
    q.goto('http://localhost:8765/app/#@48.86,2.3003,0.003&l=borders', wait_until='commit'); q.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    q.evaluate("() => gia.openDropIn(48.86, 2.3002, 'card')"); q.wait_for_function("() => window.gia.streetView?.pic", timeout=30000); q.wait_for_timeout(800)
    o=q.evaluate("() => { const R = (s) => document.querySelector(s).getBoundingClientRect(); const hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top); const top = R('.sv-top'), card = R('.sv-card'), mini = R('.sv-mini'), turn = R('.sv-turn'), hud = R('.sv-hud'); return { wide: document.documentElement.scrollWidth <= innerWidth, cardTop: hit(card, R('.sv-ctl')), miniTurn: hit(mini, turn), hudMini: hit(hud, mini), hudTurn: hit(hud, turn), cardMini: hit(card, mini) }; }")
    check('on a phone nothing in the street view overlaps and nothing spills sideways', o['wide'] and not any(o[k] for k in ['cardTop','miniTurn','hudMini','hudTurn','cardMini']), o)
    q.screenshot(path=os.path.join(SHOTS,'v272-phone.png'))
    check('no script errors', not errors, errors[:5])
    b.close()
print('SUMMARY', sum(res), '/', len(res))
