# SPDX-License-Identifier: AGPL-3.0-only
# v2.51: the impact simulator. A nuclear blast or an asteroid anywhere on the globe: the flash, the fireball, the shock
# wave, the damage rings, the mushroom cloud and fallout; the meteor's track, airburst or crater and the ocean wave;
# a rough count of people hurt. Labelled as an educational simulation.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.70');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
SIM="/app/js/impactsim.js"
import time
def until(pg, js, timeout=40):
    """Polls an async expression of the simulator's stats() (wait_for_function does not await promises)."""
    end=time.time()+timeout
    while time.time()<end:
        if pg.evaluate(f"async () => {{ const s = (await import('{SIM}')).stats(); return !!({js}); }}"): return True
        pg.wait_for_timeout(500)
    return False
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.70', pg.evaluate("() => gia.VERSION")=='2.70')
    pg.click('.rail [data-section="tools"]'); pg.wait_for_selector('[data-impact-open="nuke"]', timeout=15000)
    check('Tools has a Simulate group with the nuclear and asteroid simulators', pg.evaluate("() => !!document.querySelector('[data-impact-open=\"nuke\"]') && !!document.querySelector('[data-impact-open=\"rock\"]')"))
    pg.click('[data-impact-open="nuke"]'); pg.wait_for_selector('.im-edu', timeout=20000)
    check('the panel says plainly that it is an educational simulation', pg.evaluate("() => /Educational simulation/.test(document.querySelector('.im-edu')?.textContent ?? '') && /not a forecast/.test(document.querySelector('.im-edu').textContent)"))
    check('…and Detonate waits for a place', pg.evaluate("() => document.querySelector('[data-im-go]').disabled"))
    # a click on the globe chooses ground zero (through the app's own ground-click path)
    pg.evaluate("() => gia.surfaceClick(48.8566, 2.3522, null)")
    try: pg.wait_for_function("() => /Paris/.test(document.querySelector('.im-at')?.textContent ?? '') && !document.querySelector('[data-im-go]').disabled", timeout=15000); ok=True
    except Exception: ok=False
    check('clicking the globe sets ground zero, named after the nearest city', ok, pg.evaluate("() => document.querySelector('.im-at')?.textContent"))
    r=pg.evaluate("() => ({ rings: [...document.querySelectorAll('.im-rings summary span')].map((s) => s.textContent), head: document.querySelector('.im-head b')?.textContent, dead: document.querySelector('.im-cas b')?.textContent })")
    check('the results list the fireball, blast, heat and radiation rings and a death estimate', r['head']=='15 kilotons of TNT' and all(any(k in x for x in r['rings']) for k in ['Fireball','20 psi','5 psi','1 psi','Third-degree','500 rem']) and r['dead'] not in (None,'none'), r)
    pg.select_option('[data-im="preset"]', 'bravo')
    try: pg.wait_for_function("() => /Fallout/.test(document.querySelector('.im-rings')?.textContent ?? '')", timeout=10000); ok=True
    except Exception: ok=False
    check('a ground burst (Castle Bravo) adds fallout plumes and a crater', ok and pg.evaluate("() => /Crater about/.test(document.querySelector('.im-extra')?.textContent ?? '')"))
    pg.select_option('[data-im="preset"]', 'littleboy'); pg.wait_for_timeout(500)
    pg.click('[data-im-go]')
    ok=until(pg, "s.phase === 'run' && s.cloud && s.rings.includes('psi1')")
    s=pg.evaluate(f"async () => (await import('{SIM}')).stats()")
    check('Detonate plays it on the globe: the shock reaches every ring and the mushroom cloud rises', ok and all(k in s['rings'] for k in ['fireball','psi20','psi5','psi1']), s)
    pg.screenshot(path=os.path.join(SHOTS, 'v251-nuke.png'))
    # the asteroid: an airburst, a crater and the ocean
    pg.click('[data-im-mode="rock"]'); pg.wait_for_selector('[data-im="d"]', timeout=10000)
    pg.select_option('[data-im="preset"]', 'chelyabinsk'); pg.wait_for_timeout(400)
    pg.evaluate("() => gia.surfaceClick(55.15, 61.4, null)")
    try: pg.wait_for_function("() => /bursts/.test(document.querySelector('.im-story')?.textContent ?? '')", timeout=15000); ok=True
    except Exception: ok=False
    c=pg.evaluate(f"async () => (await import('{SIM}')).stats()")
    check('Chelyabinsk bursts in the sky, with no crater and no deaths', ok and c['fx']['burstKm'] and c['fx']['crater'] is None and c['cas']['dead'] < 1, c)
    pg.select_option('[data-im="preset"]', 'barringer'); pg.wait_for_timeout(300)
    pg.evaluate("() => gia.surfaceClick(35.03, -111.02, null)")
    try: pg.wait_for_function("() => /crater/.test(document.querySelector('.im-story')?.textContent ?? '')", timeout=15000); ok=True
    except Exception: ok=False
    pg.evaluate(f"async () => (await import('{SIM}')).go({{ noTilt: true }})")
    ok2=until(pg, "s.meteor && s.rings.includes('crater')")
    check('Meteor Crater: the meteor comes in and leaves a crater ring', ok and ok2, pg.evaluate(f"async () => (await import('{SIM}')).stats()"))
    pg.wait_for_timeout(2500); pg.screenshot(path=os.path.join(SHOTS, 'v251-crater.png'))
    pg.select_option('[data-im="preset"]', 'apophis'); pg.wait_for_timeout(300)
    pg.evaluate("() => gia.surfaceClick(35, -40, null)")
    try: pg.wait_for_function("() => /Waves about/.test(document.querySelector('.im-story')?.textContent ?? '') && /ocean/.test(document.querySelector('.im-tag')?.textContent ?? '')", timeout=15000); ok=True
    except Exception: ok=False
    check('in the middle of the Atlantic it knows it is sea and works out the waves', ok, pg.evaluate("() => document.querySelector('.im-story')?.textContent"))
    pg.click('[data-im-clear]'); pg.wait_for_timeout(500)
    check('Clear takes everything off the globe', pg.evaluate("() => !gia.globe.scene().getObjectByName('impact-sim')"))
    ctx.close()
    # What's new, and the hook for other panels
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.70'", "'2.49'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2\.[5-9][0-9]/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new leads with the impact simulator', pg.evaluate("() => /impact simulator/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('#notes [data-impact-open="rock"]')
    try: pg.wait_for_function("() => !!document.querySelector('[data-im=\"d\"]')", timeout=20000); ok=True
    except Exception: ok=False
    check('…and Try the asteroid simulator opens it', ok)
    check('other panels can find it (data-sim-impact-ready)', pg.evaluate("() => !!document.querySelector('[data-sim-impact-ready]')"))
    ctx.close()
    check('no page errors', not errors, errors[:3])
print(f'SUMMARY {sum(res)} / {len(res)}')
