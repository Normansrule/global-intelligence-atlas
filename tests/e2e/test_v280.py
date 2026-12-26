# SPDX-License-Identifier: AGPL-3.0-only
# v2.80 Before and after: NASA's daily satellite picture (GIBS) of the middle of the view on two days, under a slider.
# GIBS is not reached in tests: its tiles are answered here with small pictures, one colour per day, so the test can
# tell which day shows on which side of the divider.
import sys, os, io, re
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
from PIL import Image
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]; seen=[]
def jpg(rgb):
    b=io.BytesIO(); Image.new('RGB', (256, 256), rgb).save(b, 'JPEG', quality=80); return b.getvalue()
A_RGB=(200, 60, 40); B_RGB=(40, 90, 210)
TILES={}
def gibs(route):
    u=route.request.url; seen.append(u)
    m=re.search(r'/default/(\d{4}-\d{2}-\d{2})/', u); day=m.group(1) if m else ''
    rgb=A_RGB if day==TILES.get('a') else B_RGB
    route.fulfill(status=200, content_type='image/jpeg', body=jpg(rgb), headers={'access-control-allow-origin': '*'})
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.route('**/gibs.earthdata.nasa.gov/**', gibs)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@48.85,2.35,0.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(3000)
    check('version 2.80', pg.evaluate("() => gia.VERSION")=='2.96')
    # the Tools panel lists it
    pg.click('.rail [data-section="tools"]'); pg.wait_for_timeout(600)
    check('Tools lists Before and after', pg.locator('[data-tool="beforeafter"]').count()==1)
    TILES['a']='2026-11-01'; TILES['b']='2026-12-15'
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.evaluate("() => document.activeElement?.blur?.()")
    pg.keyboard.press('j'); pg.wait_for_timeout(1200)
    st=pg.evaluate("() => ({ open: gia.beforeAfter?.isOpen?.(), s: gia.beforeAfter?.state?.() })")
    check('J opens Before and after at the middle of the view', st['open'] and abs(st['s']['lat']-48.85)<1 and abs(st['s']['lng']-2.35)<1, st)
    check('…zoomed to about the same ground (zoom 5 to 9 at this height)', 5 <= st['s']['z'] <= 9, st['s'])
    pg.evaluate("() => gia.beforeAfter.open({ a: '2026-11-01', b: '2026-12-15', quiet: true })"); pg.wait_for_timeout(2000)
    urls=[u for u in seen if 'VIIRS_NOAA20_CorrectedReflectance_TrueColor' in u]
    check('both days are asked of NASA GIBS (true colour, VIIRS on NOAA-20, which took over from Suomi NPP)', any('/2026-11-01/' in u for u in urls) and any('/2026-12-15/' in u for u in urls), urls[-4:])
    tags=pg.evaluate("() => [...document.querySelectorAll('.ba-tag')].map((e) => e.textContent)")
    check('…each side is labelled with its day', 'Before' in tags[0] and '2026' in tags[0] and 'After' in tags[1], tags)
    def colour(x, y):
        return pg.evaluate("([x, y]) => { const e = document.elementFromPoint(x, y); return e?.tagName === 'IMG' ? e.closest('.ba-side').classList.contains('ba-after') ? 'b' : 'a' : e?.className }", [x, y])
    box=pg.evaluate("() => { const r = document.querySelector('.ba-view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")
    cy=box[1]+box[3]*0.4
    check('left of the line shows the before day, right the after day', colour(box[0]+box[2]*0.25, cy)=='a' and colour(box[0]+box[2]*0.75, cy)=='b', [colour(box[0]+box[2]*0.25, cy), colour(box[0]+box[2]*0.75, cy)])
    pg.screenshot(path=os.path.join(SHOTS, 'v280-compare.png'))
    # dragging moves the line
    pg.mouse.move(box[0]+box[2]*0.5, cy); pg.mouse.down(); pg.mouse.move(box[0]+box[2]*0.8, cy, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    sp=pg.evaluate("() => gia.beforeAfter.state().split")
    check('dragging moves the divider', 0.75 < sp < 0.85, sp)
    check('…and the before day now fills more of the frame', colour(box[0]+box[2]*0.7, cy)=='a')
    # keyboard: the divider is a range input
    pg.focus('.ba-range'); pg.keyboard.press('Home'); pg.wait_for_timeout(200)
    check('the divider works from the keyboard (Home puts it at the left edge)', pg.evaluate("() => gia.beforeAfter.state().split") < 0.02)
    pg.keyboard.press('End'); pg.wait_for_timeout(200)
    check('…End at the right', pg.evaluate("() => gia.beforeAfter.state().split") > 0.98)
    # swap, picture and zoom
    pg.click('.ba-swap'); pg.wait_for_timeout(300)
    s2=pg.evaluate("() => gia.beforeAfter.state()")
    check('Swap trades the two days', s2['a']=='2026-12-15' and s2['b']=='2026-11-01', s2)
    pg.select_option('.ba-layer', 'fire'); pg.wait_for_timeout(600)
    check('the burn-scar picture asks GIBS for the false-colour layer', any('BandsM11-I2-I1' in u for u in seen))
    z0=pg.evaluate("() => gia.beforeAfter.state().z"); pg.click('.ba-zout'); pg.wait_for_timeout(300)
    check('zoom out goes one level out', pg.evaluate("() => gia.beforeAfter.state().z")==z0-1)
    wv=pg.get_attribute('.ba-wv', 'href')
    check('Open in NASA Worldview links the same place and day', wv.startswith('https://worldview.earthdata.nasa.gov/') and '2026-11-01' in wv, wv)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    check('Esc closes it', pg.evaluate("() => !gia.beforeAfter.isOpen() && !document.body.classList.contains('ba-open')"))
    # a fire's card offers it for that spot
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.beforeAfter = '-33.80000,150.90000'; b.id = 'bafake'; document.body.appendChild(b); }")
    pg.evaluate("() => document.getElementById('bafake').click()"); pg.wait_for_timeout(800)
    s3=pg.evaluate("() => gia.beforeAfter.state()")
    check('a card\u2019s Before and after button opens it at that spot, close in', pg.evaluate("() => gia.beforeAfter.isOpen()") and abs(s3['lat']+33.8)<0.01 and s3['z']==8, s3)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # shortcuts sheet
    pg.keyboard.press('?'); pg.wait_for_timeout(600)
    check('the shortcuts sheet lists J', pg.evaluate("() => [...document.querySelectorAll('kbd')].some((k) => k.textContent.trim() === 'J')"))
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
