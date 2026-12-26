# SPDX-License-Identifier: AGPL-3.0-only
# v2.92 every source checked with the atlas's own readers: Data health → "Check every source now" asks each service
# that browsers can read for a small live answer and reads it with the code that draws the layer. The test answers
# space weather, transit, street level, NASA photos and Hong Kong car parks in today's formats, answers one service
# in a changed format, and lets every other service fail, then checks each lands in the right row.
import sys, os, json, time
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
now=time.time()
def iso(t): return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(t))
ANS={
  'noaa-scales.json': {'0': {'DateStamp':'2026-12-24','TimeStamp':'21:00:00','R':{'Scale':'0'},'S':{'Scale':'0'},'G':{'Scale':'1'}}, '1': {'DateStamp':'2026-12-25','R':{'MinorProb':30,'MajorProb':5},'S':{'Prob':1},'G':{'Scale':1}}, '2': {'DateStamp':'2026-12-26','R':{'MinorProb':30,'MajorProb':5},'S':{'Prob':1},'G':{'Scale':0}}, '3': {'DateStamp':'2026-12-27','R':{'MinorProb':30,'MajorProb':5},'S':{'Prob':1},'G':{'Scale':0}}},
  'xrays-1-day': [{'time_tag':iso(now-(120-i)*60),'energy':'0.1-0.8nm','observed_flux':2e-6} for i in range(120)],
  'planetary-k-index': [{'time_tag':iso(now-(8-i)*10800)[:19],'Kp':2.33} for i in range(8)],
  'rtsw_wind': [{'time_tag':iso(now-(60-i)*60),'active':True,'proton_speed':430,'proton_density':4} for i in range(60)],
  'rtsw_mag': [{'time_tag':iso(now-(60-i)*60),'active':True,'bz_gsm':-1,'bt':5} for i in range(60)],
  'api-v3.mbta.com/vehicles': {'data':[{'id':f'y{i}','attributes':{'latitude':42.35,'longitude':-71.06,'bearing':0,'label':str(i)},'relationships':{'route':{'data':{'id':'Red'}}}} for i in range(12)]},
  'api.panoramax.xyz': {'features':[{'id':'p1','geometry':{'coordinates':[2.2945,48.8584]},'assets':{'sd':{'href':'https://panoramax.example/sd.jpg'}},'properties':{'datetime':'2025-06-01T10:00:00Z'}}]},
  # a changed format: NASA's search answers without the collection wrapper, so no photos would show
  'images-api.nasa.gov': {'items':[]},
}
def h(route):
    u=route.request.url
    for k,v in ANS.items():
        if k in u: return route.fulfill(status=200, body=json.dumps(v), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    return handler(route)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', h)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1000)
    check('version 2.92', pg.evaluate("() => gia.VERSION")=='2.96')
    n=pg.evaluate("async () => (await import('./js/sourcecheck.js')).CHECKS.length")
    nb=pg.evaluate("async () => (await import('./js/sourcecheck.js')).CHECKS.filter((c) => c.where !== 'server').length")
    check('the list holds every source the atlas reads', n>=35 and nb>=20, [n, nb])
    pg.evaluate("() => gia.health.show()"); pg.wait_for_timeout(1500)
    btn=pg.locator('#notes-body [data-health="checkall"]').first
    check('Data health offers "Check every source now"', btn.count()>=1 and btn.inner_text().strip()=='Check every source now', btn.count())
    btn.click()
    pg.wait_for_function("() => { const r = gia.health.results(); return r && !r.running; }", timeout=120000); pg.wait_for_timeout(800)
    r=pg.evaluate("() => Object.fromEntries(gia.health.results().results.map((x) => [x.key, { ok: x.ok, soft: x.soft, n: x.n, note: x.note }]))")
    check('every browser check gave a result', len(r)==nb, len(r))
    good=['swpc-scales','swpc-xray','swpc-kp','swpc-wind','mbta','panoramax']
    check('services answering in today\'s format pass', all(r.get(k,{}).get('ok') for k in good), {k:r.get(k) for k in good})
    check('…with what the reader found', r['swpc-xray']['n']==120 and r['mbta']['n']==12 and 'R0' in r['swpc-scales']['note'], [r['swpc-xray'], r['mbta'], r['swpc-scales']])
    check('a service answering in a changed format fails', r['nasaimages']['ok'] is False and 'expected at least' in r['nasaimages']['note'], r['nasaimages'])
    failing=[k for k,v in r.items() if not v['ok'] and not v['soft']]
    check('services that did not answer fail, and none passes by accident', len(failing)>=10 and all(k not in failing for k in good), failing)
    body=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('the panel lists every check under its own heading', 'Every source, checked now' in body and body.count('read by the live-data job')==n-nb, [body.count('read by the live-data job'), n-nb])
    check('the button offers to check again', pg.locator('#notes-body [data-health="checkall"]').count()==1 and pg.locator('#notes-body [data-health="checkall"]').inner_text().strip()=='Check every source again')
    rows=pg.evaluate("() => document.querySelectorAll('#notes-body [data-h]').length")
    check('one row per check, at least', rows>=n, rows)
    pg.evaluate("() => { const b = document.querySelector('#notes-body'); if (b) b.scrollTop = 0; b?.querySelector('h4')?.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{SHOTS}/v292-health.png')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
