# SPDX-License-Identifier: AGPL-3.0-only
# v2.90 river levels and flood gauges: the National Weather Service's National Water Prediction Service (NWPS). The test
# packs NWPS-style gauge records (a major flood, a moderate one forecast to rise, a river near flood stage, a quiet river
# forecast to flood, a gauge with no flood stage, one out of service) into the live-data snapshot river-gauges.json, and
# serves one gauge's detail record and stage-and-flow series to its card.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
def gauge(lid, name, st, lat, lng, cat, stage, fcat='fcst_not_current', fstage=-999, flow=-999):
    return {'lid':lid,'name':name,'state':{'abbreviation':st},'latitude':lat,'longitude':lng,
            'status':{'observed':{'primary':stage,'primaryUnit':'ft','secondary':flow,'secondaryUnit':'kcfs','floodCategory':cat,'validTime':'2026-12-24T19:30:00Z'},
                      'forecast':{'primary':fstage,'primaryUnit':'ft','secondary':-999,'secondaryUnit':'kcfs','floodCategory':fcat,'validTime':'2026-12-26T00:00:00Z'}}}
RAW=[gauge('CNJC1','Conejo Creek above Highway 101','CA',34.2367,-118.9647,'major',22.59),
     gauge('RIVM7','Mississippi River at Riverside','MO',38.2,-90.4,'moderate',31.2,'major',35.4,412.0),
     gauge('ACTI2','Illinois River at Hardin','IL',39.16,-90.62,'action',25.1,'action',25.3),
     gauge('QUIT1','Quiet River at Mill Town','TX',30.5,-97.7,'no_flooding',4.2,'minor',18.0),
     gauge('NOST1','Small Creek at Ford','KS',38.9,-97.2,'not_defined',2.1),
     gauge('GONE1','Old Gauge at Nowhere','NE',41.0,-99.0,'out_of_service',-999)]
DETAIL={'lid':'RIVM7','flood':{'stageUnits':'ft','categories':{'major':{'stage':34,'flow':-9999},'moderate':{'stage':29,'flow':-9999},'minor':{'stage':21,'flow':-9999},'action':{'stage':19,'flow':-9999}},
        'crests':{'historic':[{'occurredTime':'1993-08-01T00:00:00Z','stage':42.72,'flow':369500},{'occurredTime':'2019-06-09T03:00:00Z','stage':39.01,'flow':0},{'occurredTime':'1973-04-28T00:00:00Z','stage':36.89,'flow':535000},{'occurredTime':'2000-01-01T00:00:00Z','stage':-999,'flow':0}]}}}
def series(t0, n, step_h, f):
    import datetime
    base=datetime.datetime.fromisoformat(t0.replace('Z','+00:00'))
    return [{'validTime':(base+datetime.timedelta(hours=i*step_h)).strftime('%Y-%m-%dT%H:%M:%SZ'),'primary':f(i),'secondary':-999} for i in range(n)]
SF={'observed':{'primaryName':'Stage','primaryUnits':'ft','data':series('2026-12-14T19:30:00Z',41,6,lambda i: 18+i*0.33 if i<40 else 31.2)+[{'validTime':'2026-12-24T20:00:00Z','primary':-999,'secondary':-999}]},
    'forecast':{'primaryUnits':'ft','data':series('2026-12-25T00:00:00Z',12,6,lambda i: 31.5+min(i,6)*0.65-max(0,i-6)*0.5)}}
SNAP=None
def h(route):
    u=route.request.url
    if '/live-data/river-gauges.json' in u: return route.fulfill(status=200, body=json.dumps(SNAP), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    if 'api.water.noaa.gov/nwps/v1/gauges/RIVM7/stageflow' in u: return route.fulfill(status=200, body=json.dumps(SF), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    if 'api.water.noaa.gov/nwps/v1/gauges/RIVM7' in u: return route.fulfill(status=200, body=json.dumps(DETAIL), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    return handler(route)
M="async () => { const m = await import('./js/rivermath.js'); return "
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', h)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@37,-95,1.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.91', pg.evaluate("() => gia.VERSION")=='2.96')
    rows=pg.evaluate(M+"m.ROW_FIELDS.length && "+json.dumps(RAW)+".map(m.packGauge).filter(Boolean); }")
    SNAP={'generatedAt':'2026-12-24T19:40:00Z','fields':pg.evaluate(M+"m.ROW_FIELDS; }"),'rows':rows}
    cats={r[0]:r[5] for r in rows}
    check('gauges pack into rows; the one out of service is left out', cats=={'CNJC1':'major','RIVM7':'moderate','ACTI2':'action','QUIT1':'normal','NOST1':'nostage'}, cats)
    r7=[r for r in rows if r[0]=='RIVM7'][0]; c1=[r for r in rows if r[0]=='CNJC1'][0]
    check('…readings kept, "no value" (-999) becomes empty, a stale forecast is dropped', r7[6]==31.2 and r7[8]==412 and r7[11]=='major' and r7[12]==35.4 and c1[8] is None and c1[11] is None, [r7, c1])
    wt=pg.evaluate(M+"[m.worst({ cat: 'normal', fcat: 'minor' }), m.worst({ cat: 'moderate', fcat: 'action' }), m.trend({ stage: 31.2, fstage: 35.4 }), m.trend({ stage: 25.1, fstage: 25.2 }), m.trend({ stage: 9, fstage: 6 })]; }")
    check('a river forecast to flood shows the forecast; rising, steady and falling', wt==['minor','moderate','rising','steady','falling'], wt)
    st={'action':19,'minor':21,'moderate':29,'major':34}
    words=pg.evaluate(M+"[5, 20, 31.2, 35].map((v) => m.plainWords(v, "+json.dumps(st)+")).concat([m.plainWords(2.1, {}), m.plainWords(null, {})]); }")
    check('where the river is against its flood stages, in plain words', words==['5.0 ft: 14.0 ft below action stage (19.0 ft).','20.0 ft, above action stage: 1.0 ft below flood stage (21.0 ft).','31.2 ft, above moderate flood stage: 2.8 ft below major flood stage (34.0 ft).','35.0 ft: 1.0 ft above major flood stage.','2.1 ft. No flood stage is set for this gauge.','No current reading.'], words)
    sv=pg.evaluate("async () => { const m = await import('./js/rivermath.js'); const s = m.seriesOf("+json.dumps(SF)+"); const c = m.crestOf(s.fc); const st = m.stagesOf("+json.dumps(DETAIL)+"); const svg = m.hydroSvg(s, st); return { obs: s.obs.length, fc: s.fc.length, crest: c.v, st, crests: m.crestsOf("+json.dumps(DETAIL)+").map((x) => x.stage), bands: (svg.match(/<rect/g) || []).length, paths: (svg.match(/<path/g) || []).length }; }")
    check('the series drop empty readings and keep the last week; the forecast crest is found', sv['obs']==29 and sv['fc']==12 and sv['crest']==35.4, sv)
    check('flood stages, record crests and a hydrograph with its flood bands', sv['st']==st and sv['crests']==[42.72,39.01,36.89] and sv['bands']>=3 and sv['paths']==2, sv)
    check('the layer is listed', pg.evaluate("async () => (await import('./js/layers.js')).layerById.rivers?.label") == 'River levels and floods')
    pg.evaluate("() => gia.toggleLayer('rivers', true)"); pg.wait_for_timeout(4000)
    d=pg.evaluate("() => { const d = gia.state.data.rivers; return d && { n: d.gauges.length, alert: d.alert.map((g) => [g.lid, g.w]) }; }")
    check('it loads the snapshot; worst first (now or forecast), with the quiet river that is forecast to flood among them', d and d['n']==5 and d['alert']==[['CNJC1','major'],['RIVM7','major'],['QUIT1','minor'],['ACTI2','action']], d)
    ch=pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.rivers; const c = l.channels(gia.state.data.rivers, { view: { lat: 37, lng: -95, altitude: 2, radiusKm: 5000 } }); return { pts: c.points.length, rings: c.rings.length, dots: c.particles.reduce((s, x) => s + x.pts.length, 0), pick: c.pick.length, big: c.points.filter((p) => p.label).map((p) => p.label) }; }")
    check('pins for the four to watch, rings only where it floods now, dots and clicks for every gauge', ch['pts']==4 and ch['rings']==2 and ch['dots']==1 and ch['pick']==5 and 'Conejo Creek above Highway 101' in ch['big'], ch)
    pg.evaluate("() => { const g = gia.state.data.rivers.gauges.find((x) => x.lid === 'RIVM7'); gia.select({ layer: 'rivers', d: g }); }"); pg.wait_for_timeout(2500)
    txt=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('the card: now, the forecast, plain words, crest, stages and records', 'Moderate flooding now' in txt and '31.2 ft' in txt and 'Forecast: major flooding' in txt and '2.8 ft below major flood stage' in txt and 'Forecast crest: 35.4 ft' in txt and 'Major flood' in txt and '42.72 ft (1993)' in txt and pg.evaluate("() => !!document.querySelector('#notes-body .rv-hydro')"), txt[:500])
    pg.screenshot(path=f'{SHOTS}/v290-rivers.png')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
