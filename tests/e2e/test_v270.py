# SPDX-License-Identifier: AGPL-3.0-only
# v2.70 Flight watch (several flights side by side, after Osiris's FlightWatchPanel) and Live from the ISS (after
# Osiris's SpaceCam): the app itself.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, ctx):
    if not AXE: return []
    try: pg.wait_for_function("() => ![...document.querySelectorAll('#notes *, #fw-dock *')].some((e) => (e.style.opacity !== '' && e.style.opacity !== '1') || /translate|scale/.test(e.style.transform))", timeout=4000)
    except Exception: pass
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');if(!sessionStorage.getItem('t270')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-flightwatch');sessionStorage.setItem('t270','1')}}catch(e){}"
errors=[]; got=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('request', lambda r: got.append(r.url))
    pg.goto('http://localhost:8765/app/#@51,-20,1.6&l=borders,aircraft', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.wait_for_function("() => (gia.state.data.aircraft?.ac ?? []).filter((a) => !a.ground && a.call).length > 3", timeout=60000); pg.wait_for_timeout(800)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    check('Flight watch is not loaded at start-up when nothing is watched', not any('flightwatch.js' in u for u in got) and not pg.evaluate("() => !!document.getElementById('fw-dock')"))
    ids=pg.evaluate("() => gia.state.data.aircraft.ac.filter((a) => !a.ground && a.call && a.altFt > 5000).slice(0, 3).map((a) => String(a.id))")
    # ---- the Watch button on a plane card
    pg.evaluate("(id) => gia.select({ layer: 'aircraft', d: gia.state.data.aircraft.ac.find((a) => String(a.id) === id) })", ids[0])
    pg.wait_for_function("(id) => document.querySelector(`#notes [data-fw-add=\"${id}\"]`)", arg=ids[0], timeout=30000)
    pg.evaluate("(id) => document.querySelector(`#notes [data-fw-add=\"${id}\"]`).click()", ids[0])
    pg.wait_for_function("() => document.querySelectorAll('#fw-dock li').length === 1", timeout=30000)
    check('the plane card has a Watch button, and it puts the flight in the dock', pg.evaluate("() => gia.flightWatch.list.length")==1)
    for i in ids[1:]:
        pg.evaluate("(id) => gia.select({ layer: 'aircraft', d: gia.state.data.aircraft.ac.find((a) => String(a.id) === id) })", i)
        pg.wait_for_function("(id) => document.querySelector(`#notes [data-fw-add=\"${id}\"]`)", arg=i, timeout=30000)
        pg.evaluate("(id) => document.querySelector(`#notes [data-fw-add=\"${id}\"]`).click()", i); pg.wait_for_timeout(200)
    pg.evaluate("(id) => document.querySelector(`#notes [data-fw-add=\"${id}\"]`).click()", ids[-1]); pg.wait_for_timeout(200)
    d=pg.evaluate("() => ({ rows: [...document.querySelectorAll('#fw-dock li')].map((l) => l.querySelector('.fw-num').textContent.trim()), head: document.querySelector('#fw-dock header').textContent, kept: JSON.parse(localStorage.getItem('gia-flightwatch')).length, layer: gia.state.on.has('aircraft') })")
    check('three flights side by side, each with its height, speed and heading; the same one is not added twice', len(d['rows'])==3 and all(('ft' in r or 'FL' in r) and 'kt' in r for r in d['rows']) and '3 of 8' in d['head'] and d['kept']==3, d)
    # ---- events: emergency squawk, landed, lost, back
    pg.evaluate("(id) => { const a = gia.state.data.aircraft.ac.find((x) => String(x.id) === id); a.squawk = '7700'; gia.flightWatch.look(); }", ids[0])
    e=pg.evaluate("() => ({ em: document.querySelectorAll('#fw-dock li.em').length, log: document.querySelector('.fw-log')?.textContent ?? '', toast: document.querySelector('.toast')?.textContent ?? '' })")
    check('an emergency squawk (7700) marks the row red and says so in the dock and a note', e['em']==1 and '7700' in e['log'] and 'general emergency' in e['log'], e)
    pg.evaluate("(id) => { const a = gia.state.data.aircraft.ac.find((x) => String(x.id) === id); a.ground = true; a.altFt = 0; gia.flightWatch.look(); }", ids[1])
    check('…a flight on the ground after flying is noted as landed', 'has landed' in pg.evaluate("() => gia.flightWatch.log[0].text") and 'on the ground' in pg.evaluate("() => document.querySelectorAll('#fw-dock .fw-num')[1].textContent"))
    # the feed loses the third one: shift the clock six minutes on so it counts as lost
    lost=pg.evaluate("""(id) => { const ac = gia.state.data.aircraft.ac; const i = ac.findIndex((x) => String(x.id) === id); const [a] = ac.splice(i, 1);
      const real = Date.now; Date.now = () => real() + 6 * 60_000; try { gia.flightWatch.look(); } finally { Date.now = real; }
      const r = { lost: document.querySelectorAll('#fw-dock li.lost').length, text: gia.flightWatch.log[0].text }; ac.push(a); gia.flightWatch.look(); r.back = gia.flightWatch.log[0].text; return r; }""", ids[2])
    check('…one not in the feed for 5 minutes is marked lost, and noted again when it is back', lost['lost']==1 and 'not been seen' in lost['text'] and 'back in the feed' in lost['back'], lost)
    pg.screenshot(path=os.path.join(SHOTS,'v270-watch.png'))
    v=axe(pg, "'#fw-dock'"); check('the Flight watch dock meets WCAG 2.2 AA (axe-core)', not v, v)
    # ---- go to, fold, remove, kept after a reload
    pg.evaluate("(id) => document.querySelector(`#fw-dock [data-fw-go=\"${id}\"]`).click()", ids[1]); pg.wait_for_timeout(600)
    check('clicking a row opens that flight', pg.evaluate("(id) => { const f = gia.flightState.selected; return String(f?.id ?? f ?? '') === id; }", ids[1]), pg.evaluate("() => JSON.stringify(gia.flightState.selected)?.slice(0, 80)"))
    pg.evaluate("() => document.querySelector('[data-fw-fold]').click()")
    check('the dock folds to its header', pg.evaluate("() => document.querySelectorAll('#fw-dock li').length === 0 && document.querySelector('[data-fw-fold]').getAttribute('aria-expanded') === 'false'"))
    pg.evaluate("() => document.querySelector('[data-fw-fold]').click()")
    pg.evaluate("(id) => document.querySelector(`#fw-dock [data-fw-del=\"${id}\"]`).click()", ids[2])
    check('× takes a flight off the list', pg.evaluate("() => gia.flightWatch.list.length")==2 and len(pg.evaluate("() => JSON.parse(localStorage.getItem('gia-flightwatch'))"))==2)
    pg.reload(wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.flightWatch && document.querySelectorAll('#fw-dock li').length === 2", timeout=90000)
    check('the watched flights are there again after a reload', [w['id'] for w in pg.evaluate("() => gia.flightWatch.list")]==ids[:2])
    # ---- Live from the ISS
    got.clear()
    pg.evaluate("() => { const r = document.querySelector('.rail [data-section=\"tools\"]'); if (document.body.classList.contains('left-open')) r.click(); r.click(); }"); pg.wait_for_timeout(400)
    check('Tools has a Live from the ISS button', pg.evaluate("() => /Live from the ISS/.test(document.querySelector('#sect-tools [data-isslive]')?.textContent ?? '')"))
    pg.evaluate("() => document.querySelector('#sect-tools [data-isslive]').click()")
    pg.wait_for_function("() => document.querySelector('#notes .il-frame')", timeout=30000); pg.wait_for_timeout(300)
    s=pg.evaluate("() => ({ title: document.querySelector('#notes-title')?.textContent ?? '', frames: document.querySelectorAll('#notes iframe').length, play: !!document.querySelector('#notes [data-isslive-play]'), picks: document.querySelectorAll('#notes .il-pick button').length, lede: document.querySelector('.il-lede').textContent })")
    check('the panel opens with three cameras and a Play button, and no video yet', 'ISS' in s['title'] and s['frames']==0 and s['play'] and s['picks']==3 and not any('youtube' in u for u in got), s)
    check('…and says where the station is now', 'Right now it is' in s['lede'], s['lede'])
    pg.evaluate("() => document.querySelectorAll('.toast').forEach((t) => { t.style.visibility = 'hidden'; })")
    pg.screenshot(path=os.path.join(SHOTS,'v270-isslive-before.png'))
    v=axe(pg, "'#notes'"); check('the Live from the ISS panel meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.querySelectorAll('#notes .il-pick button')[1].click()")
    pg.wait_for_function("() => document.querySelector('#notes .il-pick [aria-pressed=\"true\"]')?.textContent === 'Earth view'", timeout=30000)
    pg.evaluate("() => document.querySelector('#notes [data-isslive-play]').click()")
    pg.wait_for_function("() => document.querySelector('#notes .il-frame iframe')", timeout=30000)
    f=pg.evaluate("() => { const i = document.querySelector('#notes .il-frame iframe'); return { src: i.src, title: i.title, pressed: document.querySelector('#notes .il-pick [aria-pressed=\"true\"]').textContent }; }")
    check('Play loads the chosen camera from youtube-nocookie, muted', f['src'].startswith('https://www.youtube-nocookie.com/embed/tj4knR4r1UU') and 'mute=1' in f['src'] and f['pressed']=='Earth view', f)
    pg.screenshot(path=os.path.join(SHOTS,'v270-isslive.png'))
    # the ISS card itself has the button
    pg.evaluate("() => gia.toggleLayer('stations', true)")
    pg.wait_for_function("() => (gia.state.chan.stations?.points ?? []).some((p) => p.label === 'ISS')", timeout=60000)
    pg.evaluate("() => { const p = gia.state.chan.stations.points.find((x) => x.label === 'ISS'); gia.select(p.ref); }"); has='ok'
    pg.wait_for_function("() => document.querySelector('#notes [data-isslive]')", timeout=30000)
    check('the ISS card has a Live video button', has=='ok' and pg.evaluate("() => !!document.querySelector('#notes [data-isslive]')"), has)
    check('no page errors', not errors, errors[:3])
    b.close()
print(f"SUMMARY {sum(res)} / {len(res)}")
