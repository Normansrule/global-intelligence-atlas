# SPDX-License-Identifier: AGPL-3.0-only
# v2.52: a photoreal Earth (physical air, live clouds and their shadows, the Vivid style) and Future view (the heads-up
# layer and The world right now card with its Simulate row). The cloud map is a made-up noise picture in tests
# (clouds-test.jpg, served by mock.py): this build machine cannot reach the live map's host.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.68');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@10,100,2.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.earthfx && gia.earthfx()", timeout=60000)
    check('version 2.68', pg.evaluate("() => gia.VERSION")=='2.68')
    # ---------------------------------------------------------------- the air
    u=pg.evaluate("""() => { const m = gia.globe.globeMaterial(); const s = m.fragmentShader; return { on: m.uniforms.atmoOn?.value, n: m.uniforms.atmoN?.value, gain: m.uniforms.atmoGain?.value, march: /atmScatter\\(cameraPosition/.test(s), beta: /ATM_BR = vec3\\(0\\.24\\d+, 0\\.57\\d+, 1\\.40\\d+\\)/.test(s) }; }""")
    check('the Earth shader marches the light scattered by the air (Rayleigh coefficients per scene unit, 1.5× thicker air)', u['on'] == 1 and u['march'] and u['beta'] and u['n'] == 16, u)
    air=pg.evaluate("() => { let a = null; gia.globe.scene().traverse((o) => { if (o.material?.fragmentShader?.includes('atmScatter') && o.material.side === 1) a = o; }); return a ? { shared: a.material.uniforms.atmoOn === gia.globe.globeMaterial().uniforms.atmoOn } : null; }")
    check('…and the air beyond the Earth’s edge uses the same model', air and air['shared'], air)
    # ---------------------------------------------------------------- the clouds
    try: pg.wait_for_function("() => gia.earthfx().stats().clouds", timeout=30000); ok=True
    except Exception: ok=False
    st=pg.evaluate("() => gia.earthfx().stats()")
    check('the live cloud map wraps the Sun-lit Earth', ok and st['src'] == 'live' and st['cloudOn'] == 1, st)
    check('…credited (Live Cloud Maps, EUMETSAT) under the map', 'EUMETSAT' in pg.inner_text('#attribution'))
    check('…and the ground shader casts their shadows and dims the city lights under them', pg.evaluate("() => { const s = gia.globe.globeMaterial().fragmentShader; return /cloudShade/.test(s) && /night\\.rgb \\*= 1\\.0 - 0\\.65 \\* cloudHere/.test(s); }"))
    pg.evaluate("() => gia.toggleLayer('skyfx', true)"); pg.wait_for_timeout(600)
    check('the real clouds step aside for the modelled weather clouds', not pg.evaluate("() => gia.earthfx().stats().clouds"))
    pg.evaluate("() => gia.toggleLayer('skyfx', false)"); pg.wait_for_timeout(400)
    check('…and come back when the Weather layer goes', pg.evaluate("() => gia.earthfx().stats().clouds"))
    pg.evaluate("() => gia.setBase('imagery')"); pg.wait_for_timeout(400)
    check('no real clouds over satellite map tiles', not pg.evaluate("() => gia.earthfx().stats().clouds"))
    # ---------------------------------------------------------------- Vivid
    pg.evaluate("() => gia.setBase('vivid')"); pg.wait_for_timeout(600)
    v=pg.evaluate("() => ({ allDay: gia.globe.globeMaterial().uniforms.allDay?.value, clouds: gia.earthfx().stats().clouds, btn: !!document.querySelector('[data-base=vivid]') })")
    check('Vivid lights the whole planet, under the live clouds', v['allDay'] == 1 and v['clouds'] and v['btn'], v)
    pg.evaluate("() => gia.setBase('daynight')"); pg.wait_for_timeout(300)
    check('…and Day/night goes back to the real Sun', pg.evaluate("() => gia.globe.globeMaterial().uniforms.allDay.value") == 0)
    # ---------------------------------------------------------------- Future view
    h=pg.evaluate("() => gia.holo().stats()")
    check('Future view is on by default: grid, longitude ring and the Sun’s longitude', h['on'] and h['visible'], h)
    sub=pg.evaluate("async () => { const a = await import('/app/js/astro.js'); return a.subsolarPoint(gia.clock.date()).lng; }")
    check('…the ring’s Sun mark sits over the subsolar point', abs(((h['sunLng'] - sub + 540) % 360) - 180) < 0.5, [h['sunLng'], sub])
    pg.evaluate("() => { gia.state.data.aircraft = gia.state.data.aircraft ?? { ac: [] }; }")
    pg.wait_for_timeout(2500)
    card=pg.evaluate("() => { const c = document.querySelector('.fx-now'); return { shown: !!c && !c.hidden, rows: c ? c.querySelectorAll('.fx-row').length : 0, sims: c ? [...c.querySelectorAll('.fx-sim')].map((b) => b.textContent) : [] }; }")
    check('The world right now lists live counts', card['shown'] and card['rows'] >= 1, card)
    check('…and every simulation (eclipse, quake replay, ISS docking, hilltop, night sky)', all(x in card['sims'] for x in ['Eclipse', 'Quake replay', 'Dock with ISS', 'Hilltop', 'Night sky']), card['sims'])
    pg.screenshot(path=os.path.join(SHOTS, 'v252-earth.png'))
    pg.keyboard.press('u'); pg.wait_for_timeout(300)
    off=pg.evaluate("() => ({ s: gia.holo().stats(), pressed: document.querySelector('#future').getAttribute('aria-pressed'), stored: localStorage.getItem('gia-future') })")
    check('U (or the Future view button) turns it off, and that is remembered', not off['s']['on'] and not off['s']['visible'] and off['pressed'] == 'false' and off['stored'] == '0', off)
    pg.click('#future'); pg.wait_for_timeout(300)
    check('…and on again', pg.evaluate("() => gia.holo().stats().on"))
    pg.evaluate("() => gia.cosmos.explore('mars', { instant: true })"); pg.wait_for_function("() => document.body.classList.contains('in-space')", timeout=30000); pg.wait_for_timeout(500)
    check('the heads-up layer stays out of the way in space', not pg.evaluate("() => gia.holo().stats().visible"))
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_function("() => !document.body.classList.contains('in-space')", timeout=20000); pg.wait_for_timeout(500)
    check('…and comes back on the Earth', pg.evaluate("() => gia.holo().stats().visible"))
    ctx.close()
    # ---------------------------------------------------------------- What's new
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.68'", "'2.49'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2\.[5-9][0-9]/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new has the photoreal Earth', pg.evaluate("() => /photoreal Earth/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('[data-try-future]'); pg.wait_for_timeout(800)
    check('…and Show me turns Future view on over the Sun-lit Earth', pg.evaluate("() => gia.holo().stats().on && ['daynight', 'vivid'].includes(gia.state.base)"))
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
