# SPDX-License-Identifier: AGPL-3.0-only
# v2.85 Outlook: what may happen next. The live-data bot's outlook.json, NOAA space weather, the hurricane and launch
# snapshots are answered here in their published formats; the USGS feed comes from mock.py (an M6.8 off Honshu six
# hours ago, which must get aftershock odds).
import sys, os, json, time
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
NOW=time.time()
iso=lambda d: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(NOW+d*86400))
def it(**k): return {'p': None, 'value': None, 'method': None, 'detail': None, 'updated': None, 'n': None, 'vol': None, 'url': None, **k}
OUTLOOK={'generatedAt': iso(-0.02), 'sources': {'polymarket': {'ok': True, 'n': 2, 'at': iso(-0.02)}, 'metaculus': {'ok': True, 'n': 1, 'at': iso(-0.02)}, 'views': {'ok': True, 'n': 2, 'at': iso(-0.5)}, 'imf': {'ok': True, 'n': 1, 'at': iso(-0.5)}, 'elections': {'ok': True, 'n': 1, 'at': iso(-0.5)}, 'manifold': {'ok': False, 'note': 'HTTP 503 from api.manifold.markets', 'failedAt': iso(-0.02)}},
  'parts': {
    'polymarket': [it(id='poly:1', cat='conflict', title='Russia x Ukraine ceasefire in 2027?', p=0.31, when=iso(370), src='polymarket', kind='market', url='https://polymarket.com/event/ru-ua-2027', lat=60.0, lng=100.0, cc='RU', country='Russia', vol=3200000),
                   it(id='poly:2', cat='economy', title='US recession in 2027?', p=0.22, when=iso(380), src='polymarket', kind='market', url='https://polymarket.com/event/us-recession-2027', lat=38.0, lng=-97.0, cc='US', country='United States', vol=1800000)],
    'metaculus': [it(id='metaculus:101', cat='conflict', title='Will China invade Taiwan before 2028?', p=0.06, when=iso(375), src='metaculus', kind='crowd', url='https://www.metaculus.com/questions/101/', lat=23.5, lng=121.0, cc='TW', country='Taiwan', n=900)],
    'views': [it(id='views:SD', cat='conflict', title='Deadly fighting in Sudan in January 2027 (25 or more deaths)', p=0.97, value='about 812 deaths expected', when=iso(36), src='views', kind='model', url='https://viewsforecasting.org/', lat=15.0, lng=30.0, cc='SD', country='Sudan', method='VIEWS fatalities model'),
              it(id='views:ML', cat='conflict', title='Deadly fighting in Mali in January 2027 (25 or more deaths)', p=0.62, value='about 40 deaths expected', when=iso(36), src='views', kind='model', url='https://viewsforecasting.org/', lat=17.0, lng=-4.0, cc='ML', country='Mali')],
    'imf': [it(id='imf:SDN:2027', cat='economy', title='Sudan’s economy shrinks 4.2 % in 2027', value='-4.2 % growth, prices up 80.0 %', when=iso(370), src='imf', kind='official', url='https://www.imf.org/external/datamapper/NGDP_RPCH@WEO/SDN', lat=15.0, lng=30.0, cc='SD', country='Sudan')],
    'elections': [it(id='wd:Q1', cat='politics', title='2027 French presidential election', when=iso(110), src='wikidata', kind='scheduled', url='https://www.wikidata.org/wiki/Q1', lat=46.0, lng=2.0, cc='FR', country='France')],
    'manifold': [],
  }}
SCALES={'-1': {}, '0': {}, '1': {'DateStamp': iso(1)[:10], 'R': {'MinorProb': '35', 'MajorProb': '10'}, 'S': {'Prob': '5'}, 'G': {'Scale': '0'}}}
GEOMAG=':Product: 3-Day Geomagnetic Forecast\nNOAA Geomagnetic Activity Probabilities\nA. Middle Latitudes\nActive                    25/20/10\nMinor storm               15/10/05\nModerate storm            05/01/01\nStrong-Extreme storm      01/01/01\n'
NHC={'generatedAt': iso(0), 'storms': [{'id': 'al142026', 'name': 'Hurricane Ivo', 'windKt': 70, 'lat': 20, 'lng': -70, 'url': 'https://www.nhc.noaa.gov/text/MIATCMAT4.shtml', 'points': [{'tau': 0, 'windKt': 70, 'lat': 20, 'lng': -70}, {'tau': 48, 'windKt': 115, 'lat': 23, 'lng': -74}]}]}
LAUNCH={'results': [{'id': 'l1', 'name': 'Falcon 9 | Starlink', 'net': iso(2), 'probability': 80, 'pad': {'latitude': '28.56', 'longitude': '-80.57', 'location': {'name': 'Cape Canaveral, FL, USA'}}}]}
def j(route, body, ct='application/json'):
    route.fulfill(status=200, body=body if isinstance(body, str) else json.dumps(body), headers={'Content-Type': ct, 'Access-Control-Allow-Origin': '*'})
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.route('**/live-data/outlook.json*', lambda r: j(r, OUTLOOK))
    pg.route('**/live-data/nhc.json*', lambda r: j(r, NHC))
    pg.route('**/live-data/launches-upcoming.json*', lambda r: j(r, LAUNCH))
    pg.route('**/services.swpc.noaa.gov/products/noaa-scales.json*', lambda r: j(r, SCALES))
    pg.route('**/services.swpc.noaa.gov/text/3-day-geomag-forecast.txt*', lambda r: j(r, GEOMAG, 'text/plain'))
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,20,2.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(3000)
    pg.click('.rail [data-section="tools"]'); pg.wait_for_timeout(600)
    check('Tools lists the Outlook', pg.locator('[data-tool="outlook"]').count()>=1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate("() => document.activeElement?.blur?.()")
    pg.keyboard.press('e')
    pg.wait_for_function("() => window.gia.outlook && gia.outlook.stats().n > 0 && document.querySelector('.ol-list')", timeout=30000); pg.wait_for_timeout(800)
    s=pg.evaluate("() => gia.outlook.stats()")
    check('E opens the Outlook in the Tools drawer', pg.evaluate("() => gia.outlook.isOpen()"), s)
    ids=pg.evaluate("() => gia.outlook.items().map((x) => x.id)")
    check('the bot\u2019s forecasts are all there (markets, Metaculus, VIEWS, IMF, elections)', all(k in ids for k in ['poly:1', 'poly:2', 'metaculus:101', 'views:SD', 'views:ML', 'imf:SDN:2027', 'wd:Q1']), ids)
    check('NOAA space weather straight from NOAA: radio blackout 45 %, storm odds from the 3-day text', any(i=='swpc:r:1' for i in ids) and any(i=='swpc:g:1' for i in ids) and abs(pg.evaluate("() => gia.outlook.items().find((x) => x.id === 'swpc:r:1').p")-0.45)<1e-9, [i for i in ids if i.startswith('swpc')])
    check('the hurricane\u2019s forecast peak (category 4) and the launch\u2019s weather go chance (80 %)', 'nhc:al142026' in ids and 'll2:l1' in ids and 'category 4' in pg.evaluate("() => gia.outlook.items().find((x) => x.id === 'nhc:al142026').title"), ids)
    q=pg.evaluate("() => gia.outlook.items().find((x) => x.id === 'as:q0')")
    check('aftershock odds for the M6.8 off Honshu, labelled as the Atlas\u2019s own estimate with its method', q and q['kind']=='estimate' and 0.05 < q['p'] < 0.99 and 'Reasenberg' in q['method'], q)
    jets=pg.evaluate("() => gia.outlook.items().filter((x) => x.src === 'jets').length")
    check('no company-jet signals made up when that layer is not loaded', jets==0, jets)
    txt=pg.inner_text('.ol')
    check('rows read: what, the chance in words, when, who', '31 %' in txt and 'unlikely' in txt and 'Polymarket' in txt and '97 %' in txt, txt[:400])
    check('chips by kind with counts', pg.locator('[data-ol-cat="conflict"]').count()==1 and pg.locator('[data-ol-cat="space"]').count()==1)
    check('the failed source is named in How to read these', 'not reached (HTTP 503' in pg.text_content('.ol-how'))
    check('pins on the globe while the Outlook is open', s['pins'] >= 9 and s['pinsVisible'] and s['onGlobe'], s)
    pg.screenshot(path=os.path.join(SHOTS, 'v285-outlook.png'))
    # filter and order
    pg.click('[data-ol-cat="conflict"]'); pg.wait_for_timeout(400)
    cats=pg.evaluate("() => [...document.querySelectorAll('.ol-row')].map((r) => r.dataset.cat)")
    check('Conflict shows only conflict', len(cats)==4 and set(cats)=={'conflict'}, cats)
    pg.select_option('[data-ol-sort]', 'likely'); pg.wait_for_timeout(400)
    first=pg.evaluate("() => document.querySelector('.ol-row .ol-t b').textContent")
    check('Most likely puts Sudan (97 %) first', 'Sudan' in first, first)
    # a row opens to its method and source, and the globe turns there
    pg.click('[data-ol-item="views:SD"]'); pg.wait_for_timeout(500)
    more=pg.inner_text('.ol-row.open .ol-more')
    check('a row opens: kind, what the number means, how, source link', 'Research model' in more and 'of ten forecasts like this, about 10 come true' in more and pg.locator('.ol-row.open a[href="https://viewsforecasting.org/"]').count()==1, more)
    pg.click('.ol-row.open [data-ol-fly]'); pg.wait_for_timeout(2800)
    pov=pg.evaluate("() => gia.state ? gia.state.pov : null") or pg.evaluate("() => ({ lat: gia.outlook.stats().open })")
    check('Show on the globe turns the globe to Sudan', pov and abs(pov.get('lat', 0)-15)<3 and abs(pov.get('lng', 0)-30)<3, pov)
    # clicking a pin opens its row
    pg.click('[data-ol-cat="all"]'); pg.wait_for_timeout(500)
    xy=pg.evaluate("""() => { const c = gia.globe.renderer().domElement; const r = c.getBoundingClientRect();
      for (const x of gia.outlook.items()) { if (x._lat == null) continue; const s = gia.globe.getScreenCoords(x._lat, x._lng, 0.012); const cx = s.x + r.left, cy = s.y + r.top;
        if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight || document.elementFromPoint(cx, cy) !== c) continue; const h = gia.outlook.pinAt(cx, cy); if (h && h.id === x.id) return { x: cx, y: cy, id: x.id }; } return null; }""")
    check('…the pins sit where their forecasts are (one found on the near side of the globe)', xy is not None, xy)
    if xy:
        pg.mouse.click(xy['x'], xy['y']); pg.wait_for_timeout(600)
    st=pg.evaluate("() => gia.outlook.stats().open")
    check('clicking a pin opens its row', xy and st==xy['id'], [st, xy])
    # Future view card offers it
    check('the Future view card lists the Outlook', pg.locator('.fx-sim[data-tool="outlook"]').count()==1)
    # keys sheet and What's new
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate("() => document.activeElement?.blur?.()")
    pg.keyboard.press('?'); pg.wait_for_timeout(500)
    check('the keys sheet lists E', 'Outlook' in pg.inner_text('#keys'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # the toggle keeps pins after the drawer closes
    pg.keyboard.press('e'); pg.wait_for_timeout(1300)
    check('E again closes it and the pins go', not pg.evaluate("() => gia.outlook.isOpen()") and not pg.evaluate("() => gia.outlook.stats().pinsVisible"))
    pg.keyboard.press('e'); pg.wait_for_timeout(800)
    pg.check('[data-ol-pins]'); pg.wait_for_timeout(200); pg.keyboard.press('e'); pg.wait_for_timeout(1300)
    check('Keep on the globe keeps the pins with the drawer shut', pg.evaluate("() => gia.outlook.stats().pinsVisible"))
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
