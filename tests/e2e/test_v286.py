# SPDX-License-Identifier: AGPL-3.0-only
# v2.86 Elevation profile: measure between two points and the Measure card draws the ground (and the sea floor)
# under the line, from Terrain Tiles. The mock serves one terrain tile whose height rises 1 m per pixel eastward.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
P="async () => { const pf = await import('./js/profile.js'); return "
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@46.5,8,6', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.89', pg.evaluate("() => gia.VERSION")=='2.96')
    ends=pg.evaluate(P+"pf.along([46.5, 7.9], [46.6, 8.3], 100); }")
    check('the samples run along the line from the first point to the second', len(ends)==101 and abs(ends[0][0]-46.5)<1e-6 and abs(ends[-1][1]-8.3)<1e-6 and ends[50][2] > 0, [ends[0], ends[-1]])
    z1=pg.evaluate(P+"pf.pickZoom(pf.along([46.5, 7.9], [46.6, 8.3], 240)); }"); z2=pg.evaluate(P+"pf.pickZoom(pf.along([51.5, -0.1], [40.7, -74], 240)); }")
    check('a short line is read close up and an ocean crossing far out, never more than 24 tiles', z1['z'] >= 11 and z2['z'] <= 7 and len(z1['tiles']) <= 24 and len(z2['tiles']) <= 24, [z1['z'], z2['z']])
    st=pg.evaluate(P+"pf.stats([[0,0,0,100],[0,0,1,300],[0,0,2,250],[0,0,3,-40],[0,0,4,50]]); }")
    check('climb, descent, highest and lowest are worked out', round(st['up'])==290 and round(st['down'])==340 and st['hi'][3]==300 and st['lo'][3]==-40, st)
    svg=pg.evaluate(P+"pf.profileSvg([[0,0,0,-3000],[0,0,50,-4200],[0,0,100,20],[0,0,150,800]]); }")
    check('below sea level the chart shows water over the sea floor', 'pf-sea' in svg and 'pf-below' in svg and '<rect x=' in svg, svg[:200])
    pg.evaluate("() => { gia.setMode('measure'); gia.surfaceClick(46.55, 7.95, null); gia.surfaceClick(46.62, 8.25, null); }")
    pg.wait_for_selector('#notes-body .pf', timeout=20000)
    txt=pg.evaluate("() => document.querySelector('#notes-body').textContent")
    check('the Measure card shows the elevation profile with its figures', 'Elevation profile' in txt and 'Highest' in txt and 'Climb along the way' in txt and 'Terrain Tiles' in txt, txt[:300])
    n=pg.evaluate("() => document.querySelectorAll('#notes-body .pf-svg path').length")
    check('the chart is drawn', n >= 2, n)
    box=pg.evaluate("() => { const r = document.querySelector('#notes-body .pf-hit').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
    pg.mouse.move(box[0]+box[2]*0.7, box[1]+box[3]*0.5); pg.wait_for_timeout(300)
    rd=pg.evaluate("() => document.querySelector('#notes-body .pf-read').textContent")
    check('moving along the chart reads the height at that point', ' along: ' in rd and ' m' in rd, rd)
    pins=pg.evaluate("() => gia.state.tool.html.map((h) => h.el.className)")
    check('…and marks that spot on the globe', any('pf-here' in c for c in pins), pins)
    pg.focus('#notes-body .pf-svg'); pg.keyboard.press('Home'); pg.wait_for_timeout(200); r0=pg.evaluate("() => document.querySelector('#notes-body .pf-read').textContent")
    pg.keyboard.press('End'); pg.wait_for_timeout(200); r1=pg.evaluate("() => document.querySelector('#notes-body .pf-read').textContent")
    check('the arrow, Home and End keys move along it too', r0.startswith('0') and r0 != r1, [r0, r1])
    pg.screenshot(path=f'{SHOTS}/v286-profile.png')
    pg.evaluate("() => gia.surfaceClick(10, 10, null)")
    check('a new first point clears the old profile', pg.evaluate("() => !document.querySelector('#notes-body .pf')"))
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
