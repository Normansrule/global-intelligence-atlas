# SPDX-License-Identifier: AGPL-3.0-only
# v2.88 Space weather now: NOAA's R/S/G scales, the solar wind at L1, the Sun's X-rays and the K-index. The test
# serves an M6.3 flare (radio blackout R2), a minor radiation storm (S1) and Kp 6.33 (G2) in NOAA's 2026 formats
# (objects, unquoted numbers), and the old "first row holds the keys" K-index table in a second check.
import sys, os, json, datetime
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
now=datetime.datetime.now(datetime.timezone.utc).replace(second=0, microsecond=0)
T=lambda m: (now-datetime.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%SZ')
T2=lambda m: (now-datetime.timedelta(minutes=m)).strftime('%Y-%m-%d %H:%M:%S.000')
day=lambda k, r, s, g: {"DateStamp": (now+datetime.timedelta(days=k)).strftime('%Y-%m-%d'), "TimeStamp": "00:00:00", "R": {"Scale": str(r), "Text": ["none","minor","moderate"][r], "MinorProb": "35", "MajorProb": "10"}, "S": {"Scale": str(s), "Text": "minor" if s else "none", "Prob": "15"}, "G": {"Scale": str(g), "Text": "moderate" if g else "none"}}
SCALES={"-1": day(-1,1,0,1), "0": day(0,1,1,1), "1": day(1,0,0,2), "2": day(2,0,0,1), "3": day(3,0,0,0)}
WIND=[{"time_tag": T(m), "active": True, "source": "DSCOVR", "proton_speed": 720 - m * 0.1, "proton_density": 7.5} for m in range(1440, -1, -10)]
MAG=[{"time_tag": T(m), "active": True, "source": "DSCOVR", "bt": 14, "bz_gsm": -12 if m < 300 else 3} for m in range(1440, -1, -10)]
XR=[]
for m in range(1440, -1, -5):
    f=6.3e-5 if m <= 10 else 2e-6
    XR.append({"time_tag": T(m), "satellite": 19, "flux": f, "observed_flux": f, "energy": "0.1-0.8nm"}); XR.append({"time_tag": T(m), "satellite": 19, "flux": f/10, "observed_flux": f/10, "energy": "0.05-0.4nm"})
KP=[{"time_tag": T2(m), "Kp": 6.33 if m == 0 else 3.0, "a_running": 80, "station_count": 8} for m in range(1440, -1, -180)]
FEEDS={'noaa-scales.json': SCALES, 'rtsw_wind_1m.json': WIND, 'rtsw_mag_1m.json': MAG, 'xrays-1-day.json': XR, 'noaa-planetary-k-index.json': KP}
def h(route):
    u=route.request.url
    if 'services.swpc.noaa.gov' in u:
        for k, v in FEEDS.items():
            if u.split('?')[0].endswith(k): return route.fulfill(status=200, body=json.dumps(v), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
        return route.fulfill(status=200, body='{"type":"MultiPoint","coordinates":[],"Forecast Time":"x"}' if 'ovation' in u else '[]', headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
    return handler(route)
M="async () => { const m = await import('./js/spaceweather.js'); return "
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', h)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@-10,-170,2.4', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.89', pg.evaluate("() => gia.VERSION")=='2.96')
    fc=pg.evaluate(M+"[m.flareClass(6.3e-5), m.flareClass(2.04e-6), m.flareClass(1.2e-4), m.flareClass(3e-8), m.radioLevel(6.3e-5), m.radioLevel(2.1e-3), m.stormLevel(6.33), m.stormLevel(4.67)]; }")
    check('flare classes and NOAA levels come out right (M6.3 = R2, Kp 6.33 = G2)', fc==['M6.3','C2.0','X1.2','A3.0',2,5,2,0], fc)
    old=pg.evaluate(M+"m.readKp([['time_tag','Kp','a_running','station_count'],['2026-01-01 00:00:00.000','5.67','48','8'],['2026-01-01 03:00:00.000','4.00','27','8']]).last.kp; }")
    new=pg.evaluate(M+"m.readKp([{time_tag:'2026-06-01T00:00:00', Kp: 2.33}]).last.kp; }")
    check('the K-index reads in both the old table layout and the 2026 objects', old==4 and new==2.33, [old, new])
    check('the layer is listed', pg.evaluate("async () => (await import('./js/layers.js')).layerById.spacewx?.label") == 'Space weather now')
    pg.evaluate("() => gia.toggleLayer('spacewx', true)"); pg.wait_for_timeout(4000)
    d=pg.evaluate("() => { const d = gia.state.data.spacewx; return d && { R: d.scales.now.R, S: d.scales.now.S, v: d.wind.last.v, bz: d.wind.lastMag.bz, x: d.xray.last.f, peak: d.xray.peak.f, kp: d.kp.last.kp, days: d.scales.days.length }; }")
    check('it loads the five NOAA feeds', d and d['R']==1 and d['S']==1 and d['v']==720 and d['bz']==-12 and abs(d['x']-6.3e-5)<1e-9 and d['kp']==6.33 and d['days']==3, d)
    ch=pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.spacewx; const c = l.channels(gia.state.data.spacewx, { now: new Date() }); const u = c.custom[0]?.obj?.material?.uniforms; return { n: c.custom.length, day: u?.uDayA.value, cap: u?.uCapA.value, labels: c.points.map((p) => p.label), lv: (await import('./js/spaceweather.js')).levels(gia.state.data.spacewx) }; }")
    check('the flare raises the radio blackout to R2 although the NOAA scale still says R1', ch['lv']=={'R':2,'S':1,'G':2}, ch['lv'])
    check('the sunlit side and both polar caps are shaded, with an R2 label under the Sun', ch['n'] == 1 and ch['day'] > 0.2 and ch['cap'] > 0.15 and 'Radio blackout R2' in ch['labels'], ch)
    pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.spacewx; gia.select({ layer: 'spacewx', d: gia.state.data.spacewx }); }"); pg.wait_for_timeout(1200)
    txt=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('the card shows R2, S1 and G2 with plain words', 'R2' in txt and 'S1' in txt and 'G2' in txt and 'Shortwave radio fades' in txt and 'polar caps' in txt, txt[:300])
    check('…the solar wind, Bz, the flare and the K-index', '720 km/s' in txt and '-12.0 nT' in txt and 'southward' in txt and 'M6.3' in txt and '6.33' in txt, txt[:600])
    check('…two sparklines and the three-day outlook', pg.evaluate("() => document.querySelectorAll('#notes-body .sw-spark').length")==2 and pg.evaluate("() => document.querySelectorAll('#notes-body .sw-out tbody tr').length")==3)
    sh=pg.evaluate("() => { let o = null; gia.globe.scene().traverse((x) => { if (x.name === 'spacewx-shade') o = x; }); return o && { visible: o.visible }; }")
    check('the shading shell is on the globe', sh and sh['visible'], sh)
    pg.screenshot(path=f'{SHOTS}/v288-spaceweather.png')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
