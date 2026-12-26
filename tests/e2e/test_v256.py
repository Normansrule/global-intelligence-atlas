# SPDX-License-Identifier: AGPL-3.0-only
# v2.56: the outbreak simulator. A fictional germ spreading on the world's real flights from a city you choose, as a
# heat map and route arcs on the globe, with a public-health response (testing, travel limits, masks, a vaccine),
# a timeline chart, a situation report and the lives saved against no response. Labelled hypothetical and educational.
import sys, os, time
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark');localStorage.setItem('global-intelligence-atlas-quality','high')}catch(e){}"
SIM="/app/js/outbreaksim.js"
def stats(pg): return pg.evaluate(f"async () => (await import('{SIM}')).stats()")
def until(pg, js, timeout=60):
    """Polls an expression of the simulator's stats() (wait_for_function does not await promises)."""
    end=time.time()+timeout
    while time.time()<end:
        if pg.evaluate(f"async () => {{ const s = (await import('{SIM}')).stats(); return !!({js}); }}"): return True
        pg.wait_for_timeout(400)
    return False
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # the page's own security policy stays on: the model runs in a module worker, which it must allow
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(2500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    pg.click('.rail [data-section="tools"]'); pg.wait_for_selector('[data-outbreak-open]', timeout=15000)
    check('Tools → Simulate has the outbreak simulator next to the impact simulators', pg.evaluate("() => { const b = document.querySelector('[data-outbreak-open]'); return !!b && b.parentElement === document.querySelector('[data-impact-open=\"nuke\"]').parentElement && /Outbreak spread/.test(b.textContent); }"))
    pg.click('[data-outbreak-open]'); pg.wait_for_selector('.ob-edu', timeout=20000)
    check('the panel says plainly that it is hypothetical, educational and fictional', pg.evaluate("() => { const t = document.querySelector('.ob-edu').textContent; return /Hypothetical and educational/.test(t) && /fictional/.test(t) && /Not a forecast/.test(t); }"))
    ok=until(pg, "s.ready && s.start === 'Hong Kong'")
    check('it loads the travel network and starts in Hong Kong by default', ok, stats(pg))
    check('the pathogen is set with generic numbers only: profile, route, R0, hidden days, infectious days, fatality', pg.evaluate("() => ['profile','r0','inc','inf','ifr'].every((k) => document.querySelector(`[data-ob=\"${k}\"]`)) && document.querySelectorAll('[data-ob-route]').length === 3"))
    # a click on the globe moves the start (through the app's own ground-click path)
    pg.evaluate("() => gia.surfaceClick(51.5, -0.12, null)")
    ok=until(pg, "s.start === 'London'", 15)
    check('clicking the globe moves the start to the nearest city', ok and pg.evaluate("() => /London/.test(document.querySelector('.ob-at').textContent)"), stats(pg))
    pg.click('[data-ob-hub="Hong Kong"]'); until(pg, "s.start === 'Hong Kong'", 10)
    pg.click('[data-ob-go]')
    ok=until(pg, "s.phase === 'run' && s.totals && s.playing")
    s=stats(pg)
    check('Start works the outbreak out in a worker and starts playing', ok and s['worker'], s)
    check('…and with no response it reaches more than 100 countries', s['totals'] and s['totals']['countries']>100, s.get('totals'))
    pg.evaluate(f"async () => (await import('{SIM}')).setDay(90)"); pg.wait_for_timeout(600)
    s=stats(pg)
    check('on day 90 the heat map glows over many cities and arcs show infected travellers', s['day']==90 and s['hot']>50 and s['arcs']>5, s)
    check('the tiles, the R number, the chart and the situation report follow the day', pg.evaluate("() => document.querySelectorAll('.ob-tiles > div').length === 4 && /Rₜ/.test(document.querySelector('.ob-rt').textContent) && !!document.querySelector('.ob-chart polygon.area') && /Detected/.test(document.querySelector('.ob-log').textContent) && /First case abroad/.test(document.querySelector('.ob-log').textContent)"))
    check('hotspots are listed and each flies to its city', pg.evaluate("() => document.querySelectorAll('.ob-hot [data-ob-fly]').length >= 3"))
    pg.screenshot(path=os.path.join(SHOTS, 'v256-outbreak.png'))
    before=s['totals']['dead']
    # the response: every lever, acting at once, then the comparison with doing nothing
    pg.evaluate("""() => { const set = (k, v) => { const el = document.querySelector(`[data-ob="${k}"]`); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      set('test', 60); set('masks', 60); set('travel', 50); }""")
    pg.click('[data-ob-delay="0"]')
    pg.check('[data-ob="vaccine"]'); pg.wait_for_selector('[data-ob="vaccineDays"]', timeout=5000)
    ok=until(pg, f"s.totals && s.totals.dead < {before} * 0.7 && s.vaxStart > 0 && !s.busy", 60)
    s=stats(pg)
    check('the response is worked out again at once and cuts deaths by more than 30 %', ok, s.get('totals'))
    check('…the chart marks detection, the response and the vaccine, with the no-response curve dashed', pg.evaluate("() => !!document.querySelector('.ob-chart .m-detect') && !!document.querySelector('.ob-chart .m-respond') && !!document.querySelector('.ob-chart .m-vaccine') && !!document.querySelector('.ob-chart polyline.base')"))
    check('…and it says how many lives the response saved', pg.evaluate("() => /lives saved/.test(document.querySelector('.ob-saved')?.textContent ?? '')"), pg.evaluate("() => document.querySelector('.ob-sum')?.textContent"))
    pg.select_option('[data-ob="profile"]', 'tide')
    check('an insect-borne profile turns the mask lever into bed nets and repellent', pg.evaluate("() => /Bed nets/.test(document.querySelector('.ob-form:nth-of-type(2)')?.textContent ?? document.body.textContent)"))
    pg.click('[data-ob-clear]'); pg.wait_for_timeout(500)
    check('Clear takes everything off the globe', not stats(pg)['onGlobe'])
    ctx.close()
    # What's new, and the Future view card's Simulate row
    ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.96'", "'2.49'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit'); pg.wait_for_function("() => /What’s new in v2\.[5-9][0-9]/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000)
    check('What’s new has the outbreak simulator', pg.evaluate("() => /outbreak simulator/.test(document.querySelector('#notes')?.textContent ?? '')"))
    pg.click('#notes [data-outbreak-open]')
    try: pg.wait_for_selector('.ob-edu', timeout=20000); ok=True
    except Exception: ok=False
    check('…and Try the outbreak simulator opens it', ok)
    check('other panels can find it (data-sim-outbreak-ready) and the Future view card offers it', pg.evaluate("() => !!document.querySelector('[data-sim-outbreak-ready]') && (!document.querySelector('.fx-sims') || !!document.querySelector('.fx-sims [data-sim=\"outbreak\"]'))"))
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
