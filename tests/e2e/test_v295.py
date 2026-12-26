# SPDX-License-Identifier: AGPL-3.0-only
# v2.95 open data for conflict zones, watch regions (both derived from UCDP's candidate events) and AI data centres
# (Epoch AI, placed with OpenStreetMap's Nominatim). The open-data branch is served from v295-open.json: real rows
# from a run of tools/fetch-open-data.mjs on 25 December 2026.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
HERE=os.path.dirname(os.path.abspath(__file__))
OPEN=json.load(open(os.path.join(HERE, 'v295-open.json'), encoding='utf-8'))
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}"
def open_route(route):
    k=route.request.url.split('/open-data/')[1].split('?')[0]
    if k in OPEN: return route.fulfill(status=200, body=json.dumps(OPEN[k]), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    return route.fulfill(status=404, body='404: Not Found', headers={'Access-Control-Allow-Origin':'*'})
def page(b, url, serve=True):
    pg=b.new_page(viewport={'width':1440,'height':900}); errs=[]
    pg.on('pageerror', lambda e: errs.append(getattr(e,'stack',str(e))[:400]))
    pg.route('**/*', handler)
    if serve: pg.route('**/open-data/**', open_route)
    pg.add_init_script(INIT); pg.goto(url, wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(6000); return pg, errs
def card(pg, layer, i):
    pg.evaluate(f"() => gia.select({{ layer: '{layer}', d: gia.state.data.{layer}[{i}] }})")
    pg.wait_for_function("() => (document.querySelector('#gx-head, #ix-head')?.textContent ?? '').trim().length > 0", timeout=20000); pg.wait_for_timeout(500)
    return pg.evaluate("() => document.querySelector('#notes-body')?.innerText.replace(/\\s+/g, ' ') ?? ''")
L='l=borders,conflicts,hotspots,datacenters'
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg, errs = page(b, f'http://localhost:8765/app/#@42,30,2.2&{L}')
    check('version 2.96', pg.evaluate("() => gia.VERSION")=='2.96')
    o=pg.evaluate("async () => { const m = await import('./js/opendata.js'); return { o: { ...m.origins }, wm: m.WM_ONLY, z: gia.state.data.conflicts?.length, h: gia.state.data.hotspots?.length, d: gia.state.data.datacenters?.length, note: gia.state.lstatus.conflicts?.note, dnote: gia.state.lstatus.datacenters?.note } }")
    check('the three layers draw open data when the branch has their files', o['o'].get('conflicts')=='open' and o['o'].get('hotspots')=='open' and o['o'].get('datacenters')=='open' and o['z']==2 and o['h']==2 and o['d']==3, o)
    check('only pipelines and trade routes still have World Monitor’s list alone', o['wm']==['pipelines','routes'], o['wm'])
    check('the status names UCDP and Epoch AI with their terms', 'UCDP' in (o['note'] or '') and 'CC BY 4.0' in (o['note'] or '') and 'Epoch AI' in (o['dnote'] or ''), o)
    poly=pg.evaluate("() => gia.state.chan.conflicts?.polygons?.length")
    check('each conflict zone is drawn as an outline on the globe', poly==2, poly)
    t=card(pg, 'conflicts', 0)
    check('conflict card: UCDP’s outline explained (not a front line), the dates, the deaths and the parties', 'Uppsala Conflict Data Program' in t and 'not a front line' in t and '2026-01-01' in t and '5,898' in t and 'Government of Ukraine' in t, t[:500])
    check('conflict card links to UCDP, not a Wikipedia search for a made-up name', pg.locator('#notes-body a[href="https://ucdp.uu.se/"]').count()>=1 and pg.locator('#notes-body a[href*="Special:Search"]').count()==0)
    pg.screenshot(path=os.path.join(SHOTS, 'v295-conflicts.png'))
    t=card(pg, 'hotspots', 0)
    check('watch region card: deaths in 90 days and the trend, the province and the comparison', '425 deaths in 90 days, falling' in t and 'Donetsk oblast, Ukraine' in t and 'against 607' in t, t[:500])
    pg.wait_for_timeout(1500); t=pg.evaluate("() => document.querySelector('#gx-near')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('the nearest conflict is from the drawn (open) zones', 'Ukraine: Donetsk and Zaporizhzhya' in t and 'World Monitor' not in t, t[-400:])
    t=card(pg, 'datacenters', 0)
    check('data centre card: H100 equivalents, chips, users, cost', '1,475,493' in t and 'H100 equivalents' in t and 'B200, B300' in t and 'Anthropic' in t and '47.2 billion' in t, t[:600])
    pg.wait_for_timeout(1500); t=pg.evaluate("() => document.querySelector('#notes-body')?.innerText.replace(/\\s+/g, ' ') ?? ''")
    check('data centre card: Epoch AI’s own power figure, not the chip-count estimate', '1,246 MW' in t and 'Epoch AI’s estimate' in t and 'when its chips run flat out' not in t, t[:900])
    t=card(pg, 'datacenters', 1)
    check('a site found only by its town says so', 'drawn at its town' in t, t[:500])
    t=card(pg, 'datacenters', 2)
    check('a planned site with no chips yet: no power invented', 'planned' in t and 'cannot be estimated' in t, t[:500])
    pg.evaluate("() => gia.setMode('about')"); pg.wait_for_timeout(700); pg.click('[data-datasets]'); pg.wait_for_timeout(1000)
    d=dict(pg.evaluate("() => [...document.querySelectorAll('[data-ds]')].map(r => [r.dataset.ds, r.cells[1].textContent + ' | ' + r.cells[2].textContent])"))
    check('About → Datasets: the three layers show their open source; pipelines still none', 'UCDP' in d.get('conflicts','') and 'Open data' in d.get('hotspots','') and 'Epoch AI' in d.get('datacenters','') and 'None yet' in d.get('pipelines',''), d)
    check('no page errors', not errs, errs[:3]); pg.close()
    # no branch yet: World Monitor's lists, as before
    pg, errs = page(b, f'http://localhost:8765/app/#@42,30,2.2&{L}', serve=False)
    o=pg.evaluate("async () => { const m = await import('./js/opendata.js'); return { o: { ...m.origins }, z: gia.state.data.conflicts?.length, d: gia.state.data.datacenters?.length } }")
    check('without the files: World Monitor’s conflict zones and data centres, as before', o['o'].get('conflicts')=='worldmonitor' and o['o'].get('datacenters')=='worldmonitor' and o['z']>=5 and o['d']>=100, o)
    t=card(pg, 'conflicts', 0)
    check('World Monitor’s zones keep their own wording', 'as World Monitor draws it' in t, t[:300])
    check('no page errors (fallback)', not errs, errs[:3])
    b.close()
print(f"SUMMARY {sum(res)} / {len(res)}")
