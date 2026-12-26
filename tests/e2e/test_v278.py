# SPDX-License-Identifier: AGPL-3.0-only
# v2.78 Earth and space, two views, and a cleaner, more realistic globe: the Earth hangs in real space on both themes;
# zoomed far out its symbols, lines and pop-ups go; scrolling out further hands over to the solar system (where the
# Earth's own panel steps aside); Clean view (H) puts every panel away.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
VIS_TIPS="() => [...document.querySelectorAll('.hovertip, .scene-tooltip')].some((e) => !e.hidden && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.05 && e.textContent.trim())"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','light');localStorage.setItem('global-intelligence-atlas-section','layers')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,10,2.2', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(5000)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    bg=pg.evaluate("() => ({ stars: gia.cosmos.stars.visible, theme: document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') })")
    check('day theme: the Earth hangs among the stars, not on paper', bg['stars'] is True and bg['theme']=='light', bg)
    px=pg.evaluate("() => { const r = gia.globe.renderer(); gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 2.2 }, 0); r.render(gia.globe.scene(), gia.globe.camera()); const gl = r.getContext(); const p = new Uint8Array(4); gl.readPixels(6, 6, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return [...p].slice(0, 3); }")
    check('…the sky behind it is dark space (a corner of the stage)', max(px) < 70, px)
    near=pg.evaluate("() => ({ far: gia.farEarth(), markers: gia.markers?.object?.visible ?? null })")
    check('near the Earth: symbols on, not far', near['far'] is False and near['markers'] is not False, near)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 7 }, 0)"); pg.wait_for_timeout(1500)
    far=pg.evaluate("() => ({ far: gia.farEarth(), attr: document.body.hasAttribute('data-far-earth'), markers: gia.markers?.object?.visible ?? null, holo: gia.holo().stats().visible })")
    check('far out (about 45,000 km): the Earth is a planet, its symbols and the Future view grid go', far['far'] and far['attr'] and far['markers'] is False and far['holo'] is False, far)
    tips=False
    for y in range(250, 700, 60):
        for x in range(500, 1100, 60):
            pg.mouse.move(x, y); pg.wait_for_timeout(40)
            if pg.evaluate(VIS_TIPS): tips=True
    check('…and nothing on it answers the pointer (no pop-ups over the starfield)', not tips and pg.evaluate("() => gia.pickAt ? gia.pickAt(720, 450) == null : true"))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 2.2 }, 0)"); pg.wait_for_timeout(1500)
    back=pg.evaluate("() => ({ far: gia.farEarth(), markers: gia.markers?.object?.visible ?? null, holo: gia.holo().stats().visible })")
    check('back near: they all return', back['far'] is False and back['markers'] is not False and back['holo'], back)
    # scrolling out past the farthest Earth view hands over to the solar system
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 13 }, 0)"); pg.wait_for_timeout(800)
    layers_open=pg.evaluate("() => document.body.classList.contains('left-open')")
    box=pg.evaluate("() => { const r = document.getElementById('globe').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }")
    pg.mouse.move(box[0], box[1])
    for k in range(8): pg.mouse.wheel(0, 240); pg.wait_for_timeout(120)
    pg.wait_for_timeout(5000)
    sp=pg.evaluate("() => ({ focus: gia.cosmos.focus(), scene: document.body.dataset.scene, left: document.body.classList.contains('left-open'), view: getComputedStyle(document.querySelector('#view-btn')).display })")
    check('scrolling out past the farthest Earth view opens the whole solar system', sp['focus']=='system' and sp['scene']=='space', sp)
    check('…where the Earth\u2019s layers panel and base-map button step aside', (not layers_open or not sp['left']) and sp['view']=='none', [layers_open, sp])
    pg.screenshot(path=os.path.join(SHOTS, 'v278-space.png'))
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_timeout(4000)
    ret=pg.evaluate("() => ({ scene: document.body.dataset.scene, left: document.body.classList.contains('left-open') })")
    check('back to the Earth: the layers panel comes back', ret['scene']=='globe' and (ret['left'] or not layers_open), [layers_open, ret])
    # Clean view
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 2.2 }, 0)"); pg.wait_for_timeout(800)
    pg.keyboard.press('h'); pg.wait_for_timeout(1200)
    cv=pg.evaluate("() => ({ on: document.body.classList.contains('clean-view'), top: getComputedStyle(document.querySelector('.topbar')).display, rail: getComputedStyle(document.querySelector('.rail')).display, w: gia.globe.width(), h: gia.globe.height() })")
    check('Clean view (H): every panel and bar put away, the globe edge to edge', cv['on'] and cv['top']=='none' and cv['rail']=='none' and cv['w']==1440 and cv['h']==900, cv)
    pg.screenshot(path=os.path.join(SHOTS, 'v278-clean.png'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(1000)
    check('…and Esc brings them back', pg.evaluate("() => !document.body.classList.contains('clean-view') && getComputedStyle(document.querySelector('.topbar')).display !== 'none'"))
    check('the keyboard shortcuts sheet lists H', pg.evaluate("async () => (await import('./js/keys.js')).KEYS.flatMap(([, r]) => r).some(([k, w]) => k[0] === 'H' && /Clean view/.test(w))"))
    check('no page errors', not errors, errors[:3])
    ctx.close(); b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
