# SPDX-License-Identifier: AGPL-3.0-only
# v2.89 US airport delays: the FAA's National Airspace System status as pins at US airports. The test serves an
# FAA-style XML document (ground stop at ATL, ground delay program at SFO, departure delays at ORD, a closure at SNA)
# to the parser, and the same programs as the live-data snapshot faa-delays.json to the layer.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
XML="""<?xml version="1.0" encoding="UTF-8"?><AIRPORT_STATUS_INFORMATION><Update_Time>Wed Dec 24 15:05:45 2026 GMT</Update_Time><Dtd_File>http://www.fly.faa.gov/AirportStatus.dtd</Dtd_File>
<Delay_type><Name>Ground Stop Programs</Name><Ground_Stop_List><Program><ARPT>ATL</ARPT><Reason>thunderstorms</Reason><End_Time>12:30 pm EST</End_Time></Program></Ground_Stop_List></Delay_type>
<Delay_type><Name>Ground Delay Programs</Name><Ground_Delay_List><Ground_Delay><ARPT>SFO</ARPT><Reason>low ceilings</Reason><Avg>1 hour and 11 minutes</Avg><Max>2 hours and 5 minutes</Max></Ground_Delay></Ground_Delay_List></Delay_type>
<Delay_type><Name>General Arrival/Departure Delay Info</Name><Arrival_Departure_Delay_List><Delay><ARPT>ORD</ARPT><Reason>WX:Wind</Reason><Arrival_Departure Type="Departure"><Min>16 minutes</Min><Max>30 minutes</Max><Trend>Increasing</Trend></Arrival_Departure></Delay></Arrival_Departure_Delay_List></Delay_type>
<Delay_type><Name>Airport Closures</Name><Airport_Closure_List><Airport><ARPT>SNA</ARPT><Reason>!SNA 12/007 SNA AD AP CLSD DLY 0700-1300</Reason><Start>Dec 20 at 07:00 UTC.</Start><Reopen>Dec 28 at 13:00 UTC.</Reopen></Airport></Airport_Closure_List></Delay_type>
</AIRPORT_STATUS_INFORMATION>"""
SNAP=None
def h(route):
    u=route.request.url
    if '/live-data/faa-delays.json' in u: return route.fulfill(status=200, body=json.dumps(SNAP), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
    if 'nasstatus.faa.gov' in u: return route.fulfill(status=200, body=XML, headers={'Content-Type':'application/xml','Access-Control-Allow-Origin':'*'})
    return handler(route)
M="async () => { const m = await import('./js/faamath.js'); return "
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', h)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@37,-95,1.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.89', pg.evaluate("() => gia.VERSION")=='2.96')
    mins=pg.evaluate(M+"[m.minutesOf('1 hour and 11 minutes'), m.minutesOf('37 minutes'), m.minutesOf('2 hours'), m.minutesOf('')]; }")
    check('FAA durations become minutes', mins==[71, 37, 120, None], mins)
    parsed=pg.evaluate(M+"m.parseFaa("+json.dumps(XML)+"); }")
    SNAP={'generatedAt':'2026-12-24T15:06:00Z','updated':parsed['updated'],'items':parsed['items']}
    kinds={i['arpt']:i['kind'] for i in parsed['items']}
    check('the XML gives a ground stop, a ground delay program, delays and a closure', kinds=={'ATL':'stop','SFO':'gdp','ORD':'delay','SNA':'closure'} and parsed['updated'].startswith('Wed Dec 24'), parsed)
    ord_=[i for i in parsed['items'] if i['arpt']=='ORD'][0]; sfo=[i for i in parsed['items'] if i['arpt']=='SFO'][0]
    check('…with the numbers in it', ord_['dir']=='Departure' and ord_['min']==16 and ord_['max']==30 and ord_['trend']=='Increasing' and sfo['avg']==71 and sfo['max']==125, [ord_, sfo])
    words=pg.evaluate(M+"[m.plainReason({ kind: 'closure', reason: '!SNA 12/007 SNA AD AP CLSD' }), m.plainReason({ kind: 'delay', reason: 'WX:Wind' }), m.oneLine({ kind: 'gdp', avg: 71, max: 125 })]; }")
    check('raw notices and codes become plain words', words==['closed by notice to air missions (NOTAM)','weather: wind','Ground delay program: average 1 h 11 min, up to 2 h 5 min'], words)
    check('the layer is listed', pg.evaluate("async () => (await import('./js/layers.js')).layerById.faadelays?.label") == 'US airport delays')
    pg.evaluate("() => gia.toggleLayer('faadelays', true)"); pg.wait_for_timeout(4000)
    d=pg.evaluate("() => { const d = gia.state.data.faadelays; return d && { via: d.via, n: d.list.length, placed: d.placed.map((a) => [a.arpt, a.worst, Math.round(a.apt.lat)]) }; }")
    check('it loads the snapshot and places every airport', d and d['via']=='snapshot' and d['n']==4 and len(d['placed'])==4, d)
    check('…most disruptive first: the ground stop at Atlanta, then the delay program at San Francisco', d and d['placed'][0]==['ATL','stop',34] and d['placed'][1][:2]==['SFO','gdp'], d)
    pts=pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.faadelays; const c = l.channels(gia.state.data.faadelays); return { n: c.points.length, rings: c.rings.length, labels: c.points.map((p) => p.label) }; }")
    check('pins for all four, pulsing rings for the stop and the delay program', pts['n']==4 and pts['rings']==2 and 'ATL · Ground stop' in pts['labels'], pts)
    pg.evaluate("() => { const a = gia.state.data.faadelays.list.find((x) => x.arpt === 'SFO'); gia.select({ layer: 'faadelays', d: a }); }"); pg.wait_for_timeout(1200)
    txt=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('the card says what is happening in plain words', 'Ground delay program' in txt and 'average 1 h 11 min' in txt and 'low ceilings' in txt and 'FAA' in txt, txt[:300])
    pg.screenshot(path=f'{SHOTS}/v289-delays.png')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
