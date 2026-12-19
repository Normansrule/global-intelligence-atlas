# SPDX-License-Identifier: AGPL-3.0-only
# v2.67 NASA's data in three tools: the asteroid tracker in the space view (JPL close approaches + orbits), the
# exoplanet hunter (NASA Exoplanet Archive: sky map, systems with habitable zones, a hunt on a simulated light curve)
# and the NASA fire map (any of the last 7 days: GIBS satellite picture, FIRMS hot spots of that day, EONET named fires).
# The live-data files are stand-ins shaped like the bot's (NASA's hosts are not reachable from the test machine).
import sys, os, json, time, math
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.70');localStorage.setItem('gia-theme','dark')}catch(e){}"
NOW=time.time()*1000; DAY=864e5
iso=lambda ms: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(ms/1000))
# ---- neo.json: five passes, two with orbits (Apophis-like elements)
EL=[0.7461,0.1911,3.341,203.9,126.7,2461365.5,0.9223,323.5,None,None,1,'Aten']
EL2=[0.95,0.25,6.1,80.0,40.0,2461380.25,1.2667,520.7,0.05,0.2,0,'Apollo']
NEO=json.dumps({'generatedAt':iso(NOW-3600e3),'src':'NASA JPL CNEOS close approaches + Small-Body Database','fields':[],
  'rows':[['2026 XQ','(2026 XQ)',NOW+2*DAY,0.0012,0.00119,0.00121,8.4,27.3,None,'< 00:01'],
          ['2019 AB2','(2019 AB2)',NOW+5*DAY,0.012,0.0119,0.0121,12.1,22.4,None,'00:03'],
          ['99942','99942 Apophis (2004 MN4)',NOW+20*DAY,0.04,0.04,0.04,7.4,19.1,0.34,'< 00:01'],
          ['2021 ZZ','(2021 ZZ)',NOW+40*DAY,0.03,0.029,0.031,15.0,24.0,None,'01:10'],
          ['2026 WP','(2026 WP)',NOW-3*DAY,0.002,0.002,0.002,10.0,28.0,None,'< 00:01']],
  'el':{'99942':EL,'2019 AB2':EL2}})
# ---- exoplanets.json: a few real ones, plus stand-ins spread over the sky
F=['pl_name','hostname','ra','dec','sy_dist','pl_orbper','pl_orbsmax','pl_rade','pl_bmasse','pl_eqt','pl_insol','discoverymethod','disc_year','disc_facility','st_teff','st_rad','st_mass','sy_vmag','sy_pnum']
R=[['TRAPPIST-1 e','TRAPPIST-1',346.62,-5.04,12.43,6.101,0.02925,0.92,0.69,250,0.646,'Transit',2017,'Spitzer',2566,0.119,0.09,18.8,7],
   ['TRAPPIST-1 b','TRAPPIST-1',346.62,-5.04,12.43,1.5109,0.0115,1.116,1.37,400,4.15,'Transit',2016,'TRAPPIST',2566,0.119,0.09,18.8,7],
   ['WASP-12 b','WASP-12',97.64,29.67,427,1.0914,0.0234,21.3,470,2580,9000,'Transit',2008,'SuperWASP',6360,1.66,1.43,11.6,1],
   ['51 Peg b','51 Peg',344.37,20.77,15.47,4.2308,0.0527,None,150,None,None,'Radial Velocity',1995,'Haute-Provence Observatory',5768,1.15,1.09,5.46,1],
   ['Kepler-186 f','Kepler-186',298.65,43.95,177.6,129.94,0.432,1.17,None,188,0.29,'Transit',2014,'Kepler',3755,0.52,0.54,15.3,5]]
for i in range(60): R.append([f'Mock-{i} b',f'Mock-{i}',(i*37)%360,((i*53)%150)-75,50+i*7,2+(i%9)*0.7,None,8+(i%5)*2,None,900,None,['Transit','Radial Velocity','Microlensing','Imaging','Astrometry'][i%5],2000+i%26,'Mock survey',5000+i*20,0.9,0.95,10,1])
EXO=json.dumps({'generatedAt':iso(NOW-7200e3),'src':'NASA Exoplanet Archive, Planetary Systems Composite Parameters','fields':F,'rows':R})
# ---- fires: the live 24 hours and the bot's 7 days
def mins(ms): return int(ms/60000)
day=lambda k: time.strftime('%Y-%m-%d', time.gmtime((NOW-k*DAY)/1000))
def fire(lat,lng,n,ms): return [[round(lat+0.003*j,3),round(lng+0.002*j,3),20+j,2,mins(ms+j*60000),1] for j in range(n)]
LIVE=fire(38.3,-120.4,12,NOW-5*3600e3)
d3=time.strptime(day(3),'%Y-%m-%d'); D3=__import__('calendar').timegm(d3)*1000+12*3600e3
d5=time.strptime(day(5),'%Y-%m-%d'); D5=__import__('calendar').timegm(d5)*1000+12*3600e3
OLD=fire(-12.5,-55.0,9,D3)+fire(-12.6,-55.1,5,D3+3600e3)+fire(60.0,100.0,4,D5)
FIRES=json.dumps({'generatedAt':iso(NOW-600e3),'src':'NASA FIRMS · VIIRS NOAA-20, global 24 hours','fields':['lat','lng','frp','conf','t','day'],'rows':LIVE})
def pack(rows):
    la=round(rows[0][0],3); lo=round(rows[0][1],3); return [la,lo,[[round((r[0]-la)*1000),round((r[1]-lo)*1000),r[2],r[3],r[4],r[5]] for r in rows]]
SPREAD=json.dumps({'generatedAt':iso(NOW-1800e3),'src':'NASA FIRMS · VIIRS NOAA-20, global 7 days','fields':[],'fires':[pack(fire(-12.5,-55.0,9,D3)+fire(-12.6,-55.1,5,D3+3600e3)),pack(fire(60.0,100.0,4,D5)),pack(LIVE)]})
EONET=json.dumps({'events':[{'id':'EONET_9','title':'Ridge Fire, California','categories':[{'id':'wildfires','title':'Wildfires'}],'sources':[{'id':'InciWeb','url':'https://inciweb.wildfire.gov/x'}],'geometry':[{'type':'Point','date':iso(NOW-4*DAY),'coordinates':[-120.5,38.2],'magnitudeValue':1200,'magnitudeUnit':'acres'},{'type':'Point','date':iso(NOW-DAY),'coordinates':[-120.4,38.3],'magnitudeValue':5400,'magnitudeUnit':'acres'}]},
  {'id':'EONET_8','title':'Tropical Storm X','categories':[{'id':'severeStorms','title':'Severe Storms'}],'sources':[],'geometry':[{'type':'Point','date':iso(NOW-DAY),'coordinates':[140,15]}]}]})
J={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}
gibs=[]
def local(route):
    u=route.request.url
    if '/live-data/neo.json' in u: return route.fulfill(status=200, body=NEO, headers=J)
    if '/live-data/exoplanets.json' in u: return route.fulfill(status=200, body=EXO, headers=J)
    if '/live-data/fires-spread.json' in u: return route.fulfill(status=200, body=SPREAD, headers=J)
    if '/live-data/fires.json' in u: return route.fulfill(status=200, body=FIRES, headers=J)
    if 'eonet.gsfc.nasa.gov' in u: return route.fulfill(status=200, body=EONET, headers=J)
    if 'gibs.earthdata.nasa.gov' in u: gibs.append(u)
    return handler(route)
errs=[]; csp=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror', lambda e: errs.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.route('**/*', local); pg.add_init_script(INIT)
    pg.goto('http://localhost:8765/app/#@20,0,2.4&l=borders', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.cosmos && gia.boot && gia.boot.stats().gone", timeout=60000); pg.wait_for_timeout(1000)
    check('version 2.70', pg.evaluate("() => gia.VERSION")=='2.70')
    # ---------------------------------------------------------------- asteroid tracker
    pg.evaluate("() => gia.cosmos.explore('system', { instant: true })"); pg.wait_for_timeout(3500)
    pg.wait_for_function("() => document.querySelectorAll('[data-neo-slot] [data-space-neo]').length >= 4", timeout=20000)
    rows=pg.evaluate("() => [...document.querySelectorAll('[data-neo-slot] [data-space-neo]')].map((b) => b.textContent.trim())")
    check('the solar system card has the asteroid tracker: the coming passes soonest first, then the last week', rows[:4]==['2026 XQ','2019 AB2','99942 Apophis (2004 MN4)','2021 ZZ'] and rows[-1]=='2026 WP', rows)
    t=pg.evaluate("() => document.querySelector('[data-neo-slot]').innerText")
    check('…with distances as Moon distances (2026 XQ at 0.5 × Moon) and NASA JPL named as the source', '0.5 × Moon' in t and 'NASA JPL' in t, t[:300])
    st=pg.evaluate("() => { const s = gia.cosmos.neo.state(); return { lines: !!s.lines && s.lines.geometry.attributes.position.count, shown: s.shown.map((n) => n.des), labels: document.querySelectorAll('.space-label.neo').length }; }")
    check('the rocks whose orbits JPL gave are drawn on their orbits, with labels', st['lines'] and st['lines'] > 300 and st['shown']==['2019 AB2','99942'] and st['labels']==2, st)
    pg.click('[data-neo-slot] [data-space-neo]:has-text("2026 XQ")'); pg.wait_for_timeout(800)
    t=pg.evaluate("() => document.querySelector('#notes-body').innerText")
    check('an asteroid’s card: when, how close (inside the Moon’s orbit), how fast, its size from its brightness', '2026 XQ' in t and 'inside the Moon’s orbit' in t and 'km/s' in t and 'from its brightness' in t and 'not on course to hit' not in t.lower() or ('No asteroid on this list is on course to hit the Earth' in t), t[:500])
    pg.screenshot(path=os.path.join(SHOTS,'v267-neo.png'))
    pg.evaluate("() => gia.cosmos.explore('earth', { instant: true })"); pg.wait_for_timeout(2000)
    # ---------------------------------------------------------------- exoplanet hunter
    pg.click('.rail [data-section="tools"]'); pg.wait_for_timeout(600)
    pg.click('[data-tool="exoplanets"]')
    pg.wait_for_function("() => document.querySelector('.exo-sky')", timeout=20000); pg.wait_for_timeout(500)
    t=pg.evaluate("() => document.querySelector('#sect-tools').innerText")
    check('Tools → Exoplanet hunter: every planet and star counted', '65 planets round 64 other stars' in t.replace('\n',' '), t[:300])
    near=pg.evaluate("() => [...document.querySelectorAll('#sect-tools .sys-table [data-exo-host]')].map((b) => b.textContent)")
    check('…the Earth-sized planets in the conservative habitable zone listed: TRAPPIST-1 e (not the hot TRAPPIST-1 b, nor Kepler-186 f at 0.29 × the Earth’s sunlight, just outside)', near==['TRAPPIST-1 e'], near)
    px=pg.evaluate("() => { const c = document.querySelector('.exo-sky'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] > 100) n++; return n; }")
    check('the sky map draws the stars', px > 30, px)
    box=pg.evaluate("() => { const c = document.querySelector('.exo-sky').getBoundingClientRect(); return [c.left + c.width * (1 - 346.62 / 360), c.top + c.height * (0.5 + 5.04 / 180)]; }")
    pg.mouse.click(box[0], box[1]); pg.wait_for_timeout(600)
    t=pg.evaluate("() => document.querySelector('#sect-tools').innerText")
    check('clicking TRAPPIST-1 on the sky opens its system: a red dwarf, its planets, the habitable zone', 'TRAPPIST-1' in pg.evaluate("() => document.body.innerText") and 'red dwarf' in t and 'habitable zone' in t and pg.evaluate("() => !!document.querySelector('.exo-sys') && document.querySelectorAll('tr.exo-hz').length") == 1, t[:400])
    pg.evaluate("async () => { const m = await import('/app/js/exohunt.js'); m.newHunt('WASP-12 b', 42); m.exo.view = 'hunt'; gia.exoHunt.paint(); }"); pg.wait_for_timeout(500)
    h=pg.evaluate("async () => { const m = await import('/app/js/exohunt.js'); const h = m.exo.hunt; return { t0: h.lc.t0, P: h.tr.period * 24, span: h.lc.t[h.lc.t.length - 1], depth: h.tr.depth }; }")
    check('the hunt: WASP-12 b’s dips are 1.5% deep, every 26.2 hours', 0.013 < h['depth'] < 0.018 and abs(h['P'] - 26.19) < 0.05, h)
    rect=pg.evaluate("() => { const r = document.querySelector('.exo-curve').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")
    k=0
    while h['t0'] + k*h['P'] < h['span'] - 2 and k < 5:
        tt=h['t0']+k*h['P']; x=rect[0] + (8 + tt/h['span']*(680-16))/680*rect[2]
        if k != 2: pg.mouse.click(x, rect[1] + rect[3]*0.5); pg.wait_for_timeout(150); rect=pg.evaluate("() => { const r = document.querySelector('.exo-curve').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")
        k+=1
    pg.click('[data-exo-check]'); pg.wait_for_timeout(400)
    t=pg.evaluate("() => document.querySelector('#sect-tools').innerText")
    check('marking the dips (one skipped) and checking finds the planet and names it', 'Found it' in t and 'WASP-12 b' in t and 'SuperWASP' in t, t[:600])
    check('…and says the curve is simulated from the catalogue, not the telescope’s data', 'Simulated from the catalogue' in t and 'not the telescope' in t)
    pg.screenshot(path=os.path.join(SHOTS,'v267-hunt.png'))
    # ---------------------------------------------------------------- NASA fire map
    pg.click('.rail [data-section="tools"]'); pg.wait_for_timeout(300)
    if not pg.evaluate("() => !!document.querySelector('[data-tool=\"firemap\"]')"): pg.click('.rail [data-section="tools"]'); pg.wait_for_timeout(300)
    pg.click('[data-tool="firemap"]')
    pg.wait_for_function("() => document.querySelectorAll('[data-fm-day]').length >= 7", timeout=20000); pg.wait_for_timeout(800)
    t=pg.evaluate("() => document.querySelector('#sect-tools').innerText")
    bars=pg.evaluate("() => [...document.querySelectorAll('.fm-day')].map((b) => [b.dataset.fmDay, b.querySelector('small').textContent])")
    check('Tools → NASA fire map: a bar for each of the last 7 days with its hot-spot count', len(bars)==7 and dict(bars).get(day(3))=='14' and dict(bars).get(day(5))=='4', bars)
    check('…and the wildfires NASA EONET follows by name, with size and agency (not the storm)', 'Ridge Fire, California' in t and '5,400 acres' in t and 'InciWeb' in t and 'Tropical Storm' not in t, t[:800])
    on=pg.evaluate("() => [gia.state.on.has('fires'), gia.state.on.has('events')]")
    check('…the fire hot spots and named events go on', on==[True, True], on)
    pg.click(f'[data-fm-day="{day(3)}"]'); pg.wait_for_timeout(2500)
    s=pg.evaluate("() => ({ base: gia.state.base, date: gia.state.gibsDate, rows: gia.state.data.fires?.rows?.length, note: gia.state.data.fires?.statusNote })")
    check('picking a day shows NASA’s satellite picture of that day and only that day’s hot spots', s['base']=='gibs' and s['date']==day(3) and s['rows']==14 and day(3) in (s['note'] or ''), s)
    pg.wait_for_timeout(1500)
    check('…the satellite tiles asked for are that day’s', any(day(3) in u for u in gibs), gibs[:2])
    t=pg.evaluate("() => document.querySelector('#sect-tools').innerText")
    check('…with that day’s biggest fires listed', 'The biggest fires that day' in t and '-12.5' in t, t[:600])
    pg.screenshot(path=os.path.join(SHOTS,'v267-firemap.png'))
    pg.click('[data-fm-day="live"]'); pg.wait_for_timeout(2000)
    s=pg.evaluate("() => ({ date: gia.state.gibsDate, rows: gia.state.data.fires?.rows?.length })")
    check('Back to live returns the last 24 hours', s['date'] is None and s['rows']==12, s)
    check('no page errors and nothing blocked by the security policy', not errs and not csp, (errs[:3], csp[:3]))
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
