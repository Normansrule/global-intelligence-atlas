# SPDX-License-Identifier: AGPL-3.0-only
# v2.45: a more lifelike Earth (moving sea and sun glint, haze, city glow, an Ultra quality level), relief and air
# halos on the planets, space mode no longer answering the Earth's pins and hover tips, and links from photo feeds
# limited to https.
import sys, os, hashlib
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,10,2.2&l=airports', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.cosmos", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.68', pg.evaluate("() => gia.VERSION")=='2.68')
    # ---------------------------------------------------------------- quality and the sea shader
    opts=pg.evaluate("() => [...document.querySelectorAll('#quality option')].map((o) => o.value)")
    check('the quality menu offers Ultra above High', opts[:3] == ['auto', 'ultra', 'high'], opts)
    u=pg.evaluate("() => { const u = gia.globe.globeMaterial().uniforms; return { t: u.uTime?.value, fx: u.fx?.value, z: u.zoomK?.value }; }")
    check('the Earth shader has time, effects strength and zoom', u['t'] is not None and u['fx'] == 1 and u['z'] is not None and 0 <= u['z'] < 0.3, u)
    pg.wait_for_timeout(700)
    t2=pg.evaluate("() => gia.globe.globeMaterial().uniforms.uTime.value")
    check('the sea moves (its clock runs)', t2 > u['t'], [u['t'], t2])
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 0.05 }, 0)"); pg.wait_for_timeout(600)
    z2=pg.evaluate("() => gia.globe.globeMaterial().uniforms.zoomK.value")
    check('waves get finer as you zoom in (zoomK rises)', z2 > 0.5, z2)
    pg.select_option('#quality', 'ultra'); pg.wait_for_timeout(400)
    check('Ultra keeps the sea and haze at full strength', pg.evaluate("() => gia.globe.globeMaterial().uniforms.fx.value") == 1)
    pg.select_option('#quality', 'fast'); pg.wait_for_timeout(400)
    check('Fast turns the sea and haze effects off', pg.evaluate("() => gia.globe.globeMaterial().uniforms.fx.value") == 0)
    pg.select_option('#quality', 'high'); pg.wait_for_timeout(300)
    v=axe(pg, "'#quality'"); check('the quality menu meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => gia.globe.pointOfView({ lat: 20, lng: 10, altitude: 2.2 }, 0)"); pg.wait_for_timeout(800)
    # ---------------------------------------------------------------- space mode ignores the Earth's widgets
    mid=pg.evaluate("() => { const r = document.querySelector('#globe').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }")
    pg.evaluate("() => gia.cosmos.explore('moon', { instant: true })"); pg.wait_for_function("() => document.body.classList.contains('in-space')", timeout=20000); pg.wait_for_timeout(1500)
    check('in space, nothing on the Earth is picked under the mouse', pg.evaluate("([x, y]) => gia.pickAt(x, y)", mid) is None)
    pg.mouse.move(mid[0], mid[1]); pg.mouse.move(mid[0] + 20, mid[1] + 10); pg.wait_for_timeout(400)
    tip=pg.evaluate("() => { const t = document.querySelector('.hovertip'); return !t || t.hidden || getComputedStyle(t).visibility === 'hidden'; }")
    check('in space, no Earth hover tip appears', tip)
    pins=pg.evaluate("() => [...document.querySelectorAll('.pinx')].filter((e) => getComputedStyle(e).visibility !== 'hidden' || getComputedStyle(e).pointerEvents !== 'none').length")
    check('in space, the Earth\'s pins are hidden and cannot be clicked', pins == 0, pins)
    sel=pg.evaluate("() => gia.state.sel?.layer ?? null")
    pg.mouse.click(mid[0] + 20, mid[1] + 10); pg.wait_for_timeout(500)
    check('in space, a click does not open an Earth card', pg.evaluate("() => gia.state.sel?.layer ?? null") in (None, sel))
    # ---------------------------------------------------------------- planets: relief and air
    d=pg.evaluate("""() => { const { B } = gia.cosmos.debug(); const f = (id) => ({ bump: B[id].mesh.material.uniforms.bump?.value ?? null, halo: !!B[id].halo, haloSc: B[id].halo?.scale.x ?? 0 });
      return { moon: f('moon'), mars: f('mars'), jupiter: f('jupiter'), titan: f('titan'), mercury: f('mercury') }; }""")
    check('rocky worlds get relief from their imagery, gas giants none', d['moon']['bump'] > 0 and d['mercury']['bump'] > 0 and 0 < d['mars']['bump'] < d['moon']['bump'] and d['jupiter']['bump'] == 0, d)
    check('worlds with air get a halo above the edge, airless ones none', d['mars']['halo'] and d['jupiter']['halo'] and d['titan']['halo'] and not d['moon']['halo'] and not d['mercury']['halo'] and d['titan']['haloSc'] > d['mars']['haloSc'], d)
    pg.screenshot(path=os.path.join(SHOTS, 'v245-moon.png'))
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_function("() => !document.body.classList.contains('in-space')", timeout=20000); pg.wait_for_timeout(1200)
    check('back on the Earth, picking works again', pg.evaluate("() => !gia.state.space"))
    # ---------------------------------------------------------------- hostile photo feeds
    h=pg.evaluate("""async () => { const m = await import('/app/js/photos.js');
      const ps = m.parsePlanespotters({ photos: [{ thumbnail: { src: 'javascript:alert(1)' } }, { thumbnail: { src: 'https://t.example/a.jpg' }, link: 'javascript:alert(2)' }] });
      const cs = m.parseCommons({ query: { pages: { 1: { index: 1, title: 'File:A.jpg', imageinfo: [{ url: 'data:image/jpeg;base64,AA.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg' }] },
        2: { index: 2, title: 'File:B.jpg', imageinfo: [{ url: 'https://upload.wikimedia.org/b.jpg', descriptionurl: 'javascript:alert(3)', extmetadata: { Artist: { value: '<img src=x onerror=alert(4)>Ann' } } }] } } } });
      const html = m.photosHtml([...ps, ...cs]);
      return { ps: ps.map((x) => [x.src, x.page]), cs: cs.map((x) => [x.src, x.page, x.by]), bad: /javascript:|data:|<img src=x|onerror/i.test(html), http: m.httpsOnly('http://plain.example/a.jpg') }; }""")
    check('photo feeds keep only https pictures and links', h['ps'] == [['https://t.example/a.jpg', 'https://www.planespotters.net/']] and h['cs'] == [['https://upload.wikimedia.org/b.jpg', 'https://commons.wikimedia.org/', 'Ann']] and h['http'] == '', h)
    check('no script, data address or markup from a feed reaches the page', not h['bad'], h)
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
