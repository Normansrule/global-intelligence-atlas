# SPDX-License-Identifier: AGPL-3.0-only
# v2.55: flight status on the plane card. Departure and arrival against the timetable, how late or early, terminal,
# gate and baggage belt, a timeline from gate to gate, the aircraft's next flight and the knock-on delay, a connection
# check and the flight number's on-time record. Without a timetable, every time is worked out from the plane's live
# position and speed and marked as estimated. Runs with the page's own Content Security Policy (CSP).
import sys, os, json, time
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.64');localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-aerodatabox')}catch(e){}"
FS="/app/js/flightstatus.js"
KEY='test-key-123'
NOW=time.time()
def z(dt_min): return time.strftime('%Y-%m-%d %H:%MZ', time.gmtime(NOW+dt_min*60))
LHR={'icao':'EGLL','iata':'LHR','name':'London Heathrow','municipalityName':'London','timeZone':'Europe/London'}
JFK={'icao':'KJFK','iata':'JFK','name':'New York John F Kennedy','municipalityName':'New York','timeZone':'America/New_York'}
def flight(num, call, dep, arr, sched_dep, sched_arr, status='Expected', rev_dep=None, runway=None, rev_arr=None, hex_=None, **kw):
    d={'airport':dep,'scheduledTime':{'utc':z(sched_dep)}}; a={'airport':arr,'scheduledTime':{'utc':z(sched_arr)}}
    if rev_dep is not None: d['revisedTime']={'utc':z(rev_dep)}
    if runway is not None: d['runwayTime']={'utc':z(runway)}
    if rev_arr is not None: a['revisedTime']={'utc':z(rev_arr)}
    d.update(kw.get('dx',{})); a.update(kw.get('ax',{}))
    return {'number':num,'callSign':call,'status':status,'departure':d,'arrival':a,'aircraft':{'reg':'G-STBA','modeS':(hex_ or 'ABCDEF').upper(),'model':'Boeing 777-300ER'},'airline':{'name':'British Airways','iata':'BA','icao':'BAW'}}
seen=[]; keyleak=[]
def adb(route):
    r=route.request; u=r.url
    if r.method=='OPTIONS': return route.fulfill(status=204, headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET'})
    seen.append((u, r.headers.get('x-rapidapi-key'), r.headers.get('x-rapidapi-host')))
    hx=STATE.get('hex','abcdef')
    cur=flight('BA 117','BAW117',LHR,JFK,-240,30,'EnRoute',rev_dep=-200,runway=-185,hex_=hx,dx={'terminal':'5','gate':'B42','checkInDesk':'Zone E'},ax={'terminal':'7','gate':'4','baggageBelt':'3'})
    nxt=flight('BA 114','BAW114',JFK,LHR,60,480,hex_=hx,dx={'gate':'6'})
    if '/flights/callsign/' in u: body=[cur]
    elif '/flights/icao24/' in u: body=[cur,nxt]
    elif '/flights/number/BA117/' in u:
        body=[flight('BA 117','BAW117',LHR,JFK,-1440*k-240,-1440*k+30,'Canceled' if dl is None else 'Arrived',rev_arr=None if dl is None else -1440*k+30+dl) for k,dl in zip(range(7,0,-1),[0,-3,25,50,10,None,5])]
    else: body=[]
    return route.fulfill(status=200, body=json.dumps(body), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
def spy(req):
    if 'aerodatabox' in req.url: return
    if KEY in req.url or any(KEY in str(v) for v in req.headers.values()): keyleak.append(req.url)
STATE={}
ROUTE="""(a) => { gia.flightState.route['BAW117'] = { origin: { iata_code: 'LHR', icao_code: 'EGLL', name: 'Heathrow', municipality: 'London', latitude: 51.4700, longitude: -0.4543 },
  destination: { iata_code: 'JFK', icao_code: 'KJFK', name: 'John F Kennedy', municipality: 'New York', latitude: 40.6413, longitude: -73.7781 }, source: 'schedule' }; }"""
PICK="""() => { const a = (gia.state.data.aircraft?.ac ?? []).find((x) => !x.ground) ?? gia.state.data.aircraft?.ac?.[0]; if (!a) return null;
  Object.assign(a, { call: 'BAW117', type: 'B77W', lat: 52.0, lng: -35.0, altFt: 37000, kt: 480, vs: 0, trk: 265, ground: false });
  gia.select({ layer: 'aircraft', d: a }); return a.id; }"""
errors=[]; csp=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page()
    pg.route('**/*', handler); pg.route('https://aerodatabox.p.rapidapi.com/**', adb); pg.on('request', spy)
    pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.goto('http://localhost:8765/app/#@45,-30,2.2&l=aircraft', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && (gia.state.data.aircraft?.ac?.length ?? 0) > 0", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.64', pg.evaluate("() => gia.VERSION")=='2.64')
    pg.evaluate(ROUTE); hx=pg.evaluate(PICK); STATE['hex']=hx
    try: pg.wait_for_selector('#deck-status .fs .fs-line li', timeout=20000); ok=True
    except Exception: ok=False
    check('opening a plane shows a flight status panel with a gate-to-gate timeline', ok and pg.evaluate("() => document.querySelectorAll('#deck-status .fs-line li').length")==6)
    pg.wait_for_timeout(1500)
    s=pg.evaluate("() => ({ pill: document.querySelector('.fs-pill')?.textContent, src: document.querySelector('.fs-src')?.textContent, ends: document.querySelector('.fs-ends')?.innerText, now: document.querySelector('.fs-line li.now span')?.textContent, note: document.querySelector('.fs-note')?.textContent })")
    check('without a timetable it gives a landing time and says it is estimated, with no delay claimed', 'Lands about' in (s['pill'] or '') and 'estimated' in s['pill'] and 'late' not in s['pill'], s)
    check('…and says the times come from live position and speed', 'live position and speed' in (s['src'] or '') and 'Estimated from the plane' in (s['note'] or ''), s)
    check('both ends are named (LHR, JFK) and marked est.', 'LHR' in s['ends'] and 'JFK' in s['ends'] and s['ends'].count('est.')==2, s['ends'])
    check('cruising over the Atlantic, the timeline is at Cruise', s['now']=='Cruise', s)
    st=pg.evaluate(f"async () => {{ const s = (await import('{FS}')).lastStatus(); return {{ dep: s.times.dep.best, off: s.times.off.best, on: s.times.on.best, arr: s.times.arr.best, now: Date.now() }}; }}")
    check('the estimates run in order: gate, take-off, now, landing, gate', st['dep'] < st['off'] < st['now'] < st['on'] < st['arr'], st)
    check('the remaining 2,700 km or so at 480 knots comes to about 3 to 4 hours in the air', 170 <= (st['on']-st['now'])/60000 <= 240, (st['on']-st['now'])/60000)
    pg.click('[data-fs="next"] summary')
    nx=pg.inner_text('[data-fs="next"] .fs-body')
    check('Where this plane goes next: the earliest it could leave again, with a 70-minute turn for a 777', 'earliest it could leave again' in nx and '70-minute turnaround' in nx, nx)
    # a connection: 30 minutes after the estimated arrival is at risk; 2 hours is comfortable
    def hhmm(ms, tz=None): return pg.evaluate("([t, tz]) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(tz ? { timeZone: tz } : {}) })", [ms, tz])
    pg.click('[data-fs="conn"] summary')
    pg.fill('[data-fs-in="time"]', hhmm(st['arr']+30*60000)); pg.wait_for_timeout(300)
    c1=pg.evaluate("() => document.querySelector('[data-fs-conn]')?.dataset.fsConn")
    pg.fill('[data-fs-in="time"]', hhmm(st['arr']+125*60000)); pg.wait_for_timeout(300)
    c2=pg.evaluate("() => document.querySelector('[data-fs-conn]')?.dataset.fsConn")
    pg.select_option('[data-fs-in="kind"]', 'intl'); pg.fill('[data-fs-in="time"]', hhmm(st['arr']+100*60000)); pg.wait_for_timeout(300)
    c3=pg.evaluate("() => document.querySelector('[data-fs-conn]')?.dataset.fsConn")
    check('connection check: 30 min is at risk, 2 h is comfortable, 100 min with an international change is tight', (c1,c2,c3)==('risk','ok','tight'), (c1,c2,c3))
    pg.click('[data-fs="hist"] summary'); pg.wait_for_timeout(300)
    check('without a key the on-time record says it needs schedule data', 'needs schedule data' in pg.inner_text('[data-fs="hist"] .fs-body'))
    check('nothing was sent to AeroDataBox without a key', not seen, seen)
    pg.screenshot(path=os.path.join(SHOTS, 'v255-estimate.png'))
    # ------------------------------------------------ with the viewer's own AeroDataBox key
    pg.click('[data-fs="data"] summary'); pg.fill('[data-fs-in="key"]', KEY); pg.click('[data-fs-act="save"]')
    try: pg.wait_for_function("() => /late/.test(document.querySelector('.fs-pill')?.textContent ?? '')", timeout=15000); ok=True
    except Exception: ok=False
    s=pg.evaluate("() => ({ pill: document.querySelector('.fs-pill')?.textContent, tone: document.querySelector('.fs-pill')?.dataset.tone, src: document.querySelector('.fs-src')?.textContent, ends: document.querySelector('.fs-ends')?.innerText, chips: [...document.querySelectorAll('.fs-chip')].map((c) => c.textContent) })")
    check('with a key it reads the timetable: the flight is late, against the scheduled arrival', ok and s['tone'] in ('warn','bad'), s)
    check('…the source is named, with the status (en route)', 'AeroDataBox' in s['src'] and 'en route' in s['src'], s['src'])
    check('…terminal, gate, check-in and baggage belt are shown', all(x in s['chips'] for x in ['Terminal5','GateB42','Check-inZone E','Terminal7','Gate4','Bags3']), s['chips'])
    check('…the reported take-off is used, and the departure shows the scheduled time struck through', 'reported' in s['ends'] and pg.evaluate("() => !!document.querySelector('.fs-end s')"), s['ends'])
    check('the key is sent only to AeroDataBox, in its RapidAPI header', seen and all(k==KEY and h=='aerodatabox.p.rapidapi.com' for _,k,h in seen) and not keyleak, (seen[:2], keyleak[:2]))
    check('…and is not shown back in the field', pg.input_value('[data-fs-in="key"]') == '••••••••')
    nx=pg.inner_text('[data-fs="next"] .fs-body')
    check('its next flight (BA 114 from New York) is named, with the knock-on delay worked out', 'BA 114' in nx and 'likely to leave about' in nx and 'min late' in nx, nx)
    pg.evaluate("() => { const d = document.querySelector('[data-fs=\"hist\"]'); d.open = false; }"); pg.click('[data-fs="hist"] summary')
    try: pg.wait_for_selector('[data-fs-ontime]', timeout=10000); ok=True
    except Exception: ok=False
    h=pg.evaluate("() => ({ pct: document.querySelector('[data-fs-ontime]')?.dataset.fsOntime, text: document.querySelector('.fs-rec')?.textContent, bars: document.querySelectorAll('.fs-bars li').length })")
    check('on-time record for the last week: 4 of 7 within 15 min (57%), one cancelled, a bar per flight', ok and h['pct']=='57' and '1 cancelled' in h['text'] and h['bars']==7, h)
    n_before=len(seen); pg.evaluate("() => { const d = document.querySelector('[data-fs=\"hist\"]'); d.open = false; }"); pg.click('[data-fs="hist"] summary'); pg.wait_for_timeout(500)
    check('looking again does not spend another call on the free plan', len(seen)==n_before, len(seen)-n_before)
    pg.locator('#deck-status').scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    pg.locator('#deck-status').screenshot(path=os.path.join(SHOTS, 'v255-status.png'))
    pg.click('[data-fs-act="forget"]'); pg.wait_for_timeout(300)
    check('Forget removes the key from the browser', pg.evaluate("() => localStorage.getItem('gia-aerodatabox')") is None)
    check('the page loads the panel under its own CSP, with no CSP errors', not csp, csp[:3])
    ctx.close()
    # ------------------------------------------------ a phone, and What's new
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@45,-30,2.2&l=aircraft', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && (gia.state.data.aircraft?.ac?.length ?? 0) > 0", timeout=90000); pg.wait_for_timeout(1000)
    pg.evaluate(ROUTE); pg.evaluate(PICK)
    try: pg.wait_for_selector('#deck-status .fs-ends .fs-end', timeout=20000); ok=True
    except Exception: ok=False
    w=pg.evaluate("() => { const f = document.querySelector('#deck-status .fs'); return f && { sw: f.scrollWidth, cw: f.clientWidth, right: f.getBoundingClientRect().right }; }")
    check('on a phone the panel fits without sideways scrolling', ok and w and w['sw'] <= w['cw'] + 1 and w['right'] <= 391, w)
    ctx.close()
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT.replace("'2.64'", "'2.49'"))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    try: pg.wait_for_function("() => /What’s new in v2\.[5-9][0-9]/.test(document.querySelector('#notes')?.textContent ?? '')", timeout=60000); ok=True
    except Exception: ok=False
    check('What’s new has flight status, with a Show me a flight button', ok and pg.evaluate("() => /Flight status/.test(document.querySelector('#notes')?.textContent ?? '') && /Show me a flight/.test(document.querySelector('#notes').textContent)"))
    ctx.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
