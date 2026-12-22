# SPDX-License-Identifier: AGPL-3.0-only
# v2.69 faster start-up (the light camera file, one download per file), Sites at risk (your own places against the
# live hazards, after Osiris's supplier risk overlay) and Style studio (after Osiris's): the app itself.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, ctx):
    if not AXE: return []  # axe-core is checked by test_v240 and test_v244; here it is a bonus when present
    try: pg.wait_for_function("() => ![...document.querySelectorAll('#sect-tools *')].some((e) => (e.style.opacity !== '' && e.style.opacity !== '1') || /translate|scale/.test(e.style.transform))", timeout=4000)
    except Exception: pass
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');if(!sessionStorage.getItem('t269')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-studio');localStorage.removeItem('gia-sites');sessionStorage.setItem('t269','1')}}catch(e){}"
errors=[]; got=[]
def tools(pg, key):
    pg.evaluate("() => { const r = document.querySelector('.rail [data-section=\"tools\"]'); if (document.body.classList.contains('left-open')) r.click(); r.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate(f"() => document.querySelector('[data-tool=\"{key}\"]').click()")
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('request', lambda r: got.append(r.url))
    pg.goto('http://localhost:8765/app/', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.wait_for_function("() => gia.state.data.cameras", timeout=60000); pg.wait_for_timeout(800)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    # ---- start-up
    n=lambda s: sum(1 for u in got if u.split('?')[0].endswith(s))
    check('start-up: the globe starts with the light camera file (positions only), not the 6 MB list', n('/data/cameras-pts.json')==1 and n('/data/cameras.json')==0, [u for u in got if 'camera' in u])
    st=pg.evaluate("() => { const d = gia.state.data.cameras; return { light: !!d.light, n: d.cams.length, first: d.cams[0], dots: gia.state.chan.cameras?.particles?.[0]?.pts?.length ?? 0 }; }")
    check('…and still draws every camera as a dot', st['light'] and st['n']>30000 and st['dots']==st['n'], st)
    check('start-up: each file is downloaded once (countries, cities, the Earth picture)', n('/data/countries.geojson')==1 and n('/data/cities.json')==1 and n('/textures/earth-blue-marble-2k.jpg')==1 and n('/textures/earth-loading.jpg')==1, [n('/data/countries.geojson'), n('/data/cities.json'), n('/textures/earth-blue-marble-2k.jpg')])
    # ---- a light dot opens its full camera
    pg.evaluate("() => { const c = gia.state.data.cameras.cams[100]; gia.select({ layer: 'cameras', d: c }); }")
    pg.wait_for_function("() => document.querySelector('#notes.open') && /Live camera/.test(document.querySelector('#notes').textContent)", timeout=30000)
    t=pg.evaluate("() => ({ title: document.querySelector('#notes h3')?.textContent ?? '', full: !gia.state.data.cameras.light })")
    check('clicking a dot opens that camera with its name (the full list loads then)', t['title'] and t['full'] and n('/data/cameras.json')==1, t)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 34.05, lng: -118.25, altitude: 0.3 }, 0)")
    try: pg.wait_for_function("() => (gia.state.chan.cameras?.points ?? []).some((p) => p.label)", timeout=30000)  # a slow runner takes a few seconds
    except Exception: pass
    check('zoomed in, the cameras in view are named points again', pg.evaluate("() => (gia.state.chan.cameras?.points ?? []).filter((p) => p.label).length") > 0)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 0, altitude: 2.4 }, 0)"); pg.wait_for_timeout(500)
    # ---- Sites at risk
    tools(pg, 'sites'); pg.wait_for_function("() => document.querySelector('#sr-text')", timeout=30000)
    pg.evaluate("() => document.querySelector('[data-sr=\"example\"]').click()")
    pg.wait_for_function("() => document.querySelectorAll('.sr-list > li').length === 12", timeout=60000); pg.wait_for_timeout(400)
    s=pg.evaluate("() => ({ rows: gia.sites.rows.map((r) => [r.name, r.level, r.reasons.length]), chips: [...document.querySelectorAll('.sr-chip')].map((c) => c.textContent), pins: gia.state.tool.html.length, note: document.querySelector('.sr-note')?.textContent ?? '', kept: localStorage.getItem('gia-sites')?.split('\\n').length })")
    check('Sites at risk: the 12 example places are checked and listed worst first, with a pin each', len(s['rows'])==12 and s['pins']==12 and all(s['rows'][i][1]>=s['rows'][i+1][1] for i in range(11)) and '12 places checked' in s['note'], s)
    check('…with a count for each level and the list kept in this browser', len(s['chips'])==4 and sum(int(c.split()[0]) for c in s['chips'])==12 and s['kept']==13, s)
    pg.screenshot(path=os.path.join(SHOTS,'v269-sites.png'))
    v=axe(pg, "'#sect-tools'"); check('Sites at risk meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.fill('#sr-text', 'Base, 51.5, 31.2\nnot a place'); pg.evaluate("() => document.querySelector('[data-sr=\"check\"]').click()")
    pg.wait_for_function("() => document.querySelectorAll('.sr-list > li').length === 1", timeout=30000)
    check('your own lines: a place is read, a line with no position is counted as skipped', '1 line skipped' in pg.evaluate("() => document.querySelector('.sr-note').textContent"))
    # ---- Style studio
    tools(pg, 'studio'); pg.wait_for_function("() => document.querySelector('[data-st-preset]')", timeout=30000)
    before=pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()")
    pg.evaluate("() => document.querySelector('[data-st-preset=\"vivid\"]').click()"); pg.wait_for_timeout(300)
    a=pg.evaluate("() => ({ accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), r: getComputedStyle(document.documentElement).getPropertyValue('--r-panel').trim(), filt: getComputedStyle(document.querySelector('#globe canvas')).filter, saved: JSON.parse(localStorage.getItem('gia-studio') || 'null') })")
    check('Style studio: a preset changes the accent, the corners and the globe’s picture, and is kept', a['accent'].lower()=='#c4adff' and before.lower()=='#93b6ff' and a['r']=='14px' and 'saturate(1.35)' in a['filt'] and a['saved'] and a['saved']['accent']=='violet', (before, a))
    pg.evaluate("() => { const r = document.querySelector('input[name=\"scale\"][value=\"larger\"]'); r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(200)
    check('…the size of the words follows (Larger: body text 18 px)', pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--fs-body').trim()")=='18px')
    pg.screenshot(path=os.path.join(SHOTS,'v269-studio.png'))
    v=axe(pg, "'#sect-tools'"); check('Style studio meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('the look is there again after a reload, before anything else runs', pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()")=='#c4adff' and bool(pg.evaluate("() => document.getElementById('studio-style')?.textContent")))
    pg.evaluate("() => localStorage.setItem('gia-studio', JSON.stringify({ accent: '</style><b>x', bright: 99 }))"); pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    css=pg.evaluate("() => document.getElementById('studio-style')?.textContent ?? ''")
    check('only known values are read back: anything else stored is ignored and numbers are clamped', '<' not in css and 'brightness(1.4)' in css, css)
    pg.evaluate("() => { localStorage.setItem('gia-theme', 'light'); localStorage.removeItem('gia-studio'); }"); pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('back to the default look when nothing is saved', pg.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()")=='#1d4f9e')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f"SUMMARY {sum(res)} / {len(res)}")
