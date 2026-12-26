# SPDX-License-Identifier: AGPL-3.0-only
# v2.87 Car parks, how full (parking.js, parkingmath.js): the app itself, with the live-data job's two files answered
# here (made-up readings in its own format: three Nuremberg department-store car parks 70 % full where they are usually
# 30 %, town-centre car parks, an old count, a Hong Kong car park that gives only free places) and OpenStreetMap car
# parks with no count round one of them. The car-park sources themselves are made to fail, so nothing live sneaks in.
import sys, os, json, time, re
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, ctx):
    if not AXE: return []
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
H={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}
VERSION=re.search(r"export const VERSION = '([^']+)'", open(os.path.join(sys.argv[-1], '..', '..', 'site', 'app', 'js', 'main.js')).read()).group(1)
NOW=int(time.time()*1000)
FIELDS=['id','src','name','city','lat','lng','kind','total','free','at','state','flag','url']
rows=[]
for i,(n,cap) in enumerate([('Parkhaus Galeria Kaufhof',600),('Parkhaus Karstadt',500),('Parkhaus Wöhrl',400)]):
    rows.append([f'pdd:nbg{i}','parkendd',n,'Nuremberg',49.4530+0.002*i,11.0770+0.002*i,'shopping',cap,round(cap*0.3),NOW-5*60_000,'open',None,''])
for i in range(4): rows.append([f'pdd:nbgc{i}','parkendd',f'Parkhaus Altstadt {i}','Nuremberg',49.4500-0.002*i,11.0700-0.002*i,'city',300,150,NOW-5*60_000,'open',None,''])
rows.append(['pdd:old','parkendd','Parkhaus Alt','Nuremberg',49.4450,11.0600,'city',200,20,NOW-5*3600_000,'open',None,''])
rows.append(['hk:9','hk','Festival Walk Carpark','Kowloon City, Hong Kong',22.3373,114.1747,'shopping',None,87,NOW-3*60_000,'open',None,''])
for i in range(3): rows.append([f'sxb:{i}','strasbourg',['Gare Wodli','Bateliers','Austerlitz'][i],'Strasbourg',48.58+0.003*i,7.74,'city' if i else 'station',400,200,NOW-4*60_000,'open',None,''])
PARKING={'generatedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(NOW/1000-120)),'fields':FIELDS,'sources':{'parkendd:Nuernberg':'8'},'rows':rows}
day=NOW//86400_000
lot=lambda m,dd: {'m':[m]*168,'n':'X'*168,'d0':day,'d':dd,'t':[0,0],'k':'shopping','c':'Nuremberg','cap':500}
USUAL={'generatedAt':PARKING['generatedAt'],'since':'2026-10-01T00:00:00Z','slots':168,'lots':{f'pdd:nbg{i}':lot(30,[30]*7+[45]*7) for i in range(3)}}
USUAL['lots']['pdd:nbgc0']={**lot(50,[]),'k':'city'}
OSM={'elements':[{'type':'way','id':701,'center':{'lat':49.4542,'lon':11.0795},'tags':{'amenity':'parking','capacity':'180'}},{'type':'node','id':702,'lat':49.4544,'lon':11.0797,'tags':{'shop':'department_store','name':'Kaufhaus Test'}},
                 {'type':'way','id':703,'center':{'lat':49.4560,'lon':11.0700},'tags':{'amenity':'parking','name':'Parkplatz Klinikum','capacity':'90'}}]}
calls={'osm':0,'direct':0}
def fail(route):
    calls['direct']+=1; route.fulfill(status=503, body='{}', headers=H)
def osm(route):
    if 'amenity' in route.request.url and 'parking' in route.request.url: calls['osm']+=1; return route.fulfill(status=200, body=json.dumps(OSM), headers=H)
    return handler(route)
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    for h in ['api.parkendd.de','api.data.gov.hk','data.stad.gent','data.strasbourg.eu','api.mobidata-bw.de']: pg.route(f'https://{h}/**', fail)
    pg.route('**/live-data/parking.json*', lambda r: r.fulfill(status=200, body=json.dumps(PARKING), headers=H))
    pg.route('**/live-data/parking-usual.json*', lambda r: r.fulfill(status=200, body=json.dumps(USUAL), headers=H))
    pg.route('https://overpass-api.de/**', osm)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','%s')}catch(e){}" % VERSION)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@49.453,11.077,0.08', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(2000)
    pg.evaluate("() => gia.toggleLayer('parking', true)")
    pg.wait_for_function("() => (gia.state.data.parking?.rows ?? []).length >= 10", timeout=40000); pg.wait_for_timeout(1500)
    d=pg.evaluate("() => ({ n: gia.state.data.parking.rows.length, live: gia.state.data.parking.live, via: gia.state.data.parking.via, pts: gia.state.chan.parking.points.length, labels: gia.state.chan.parking.points.map((p) => p.label), parts: gia.state.chan.parking.particles.reduce((s, g) => s + g.pts.length, 0) })")
    check('the live-data copy is read: 12 car parks, 10 counted live, none from the sources themselves', d['n']==12 and d['live']==10 and d['via']=='snapshot' and calls['direct']==0, (d, calls))
    check('every car park is a dot at any zoom, and close in a pin with its fill', d['parts']==12 and d['pts']>=8 and '70 %' in d['labels'] and '50 %' in d['labels'], d)
    cols=pg.evaluate("() => Object.fromEntries(gia.state.chan.parking.points.map((p) => [p.ref.d.id, p.color]))")
    check('colours: 70 % amber-red, 50 % amber, old count grey', cols.get('pdd:nbg0')!=cols.get('pdd:nbgc0') and cols.get('pdd:old')=='#8a97a8', cols)
    # the panel
    pg.click('.rail [data-section="layers"]'); pg.wait_for_timeout(500)
    pg.evaluate("() => { const g = document.querySelector('[data-gtoggle=\"econ\"]'); if (g?.getAttribute('aria-expanded') === 'false') g.click(); document.getElementById('ly-parking')?.scrollIntoView({ block: 'center' }); }"); pg.wait_for_timeout(600)
    pg.wait_for_function("() => document.querySelector('[data-lpanel=\"parking\"] .pk-panel')", timeout=20000)
    t=pg.inner_text('[data-lpanel="parking"]')
    check('the panel: how many are counted, the three kinds of number, the colour scale', '10' in t and 'car parks counted live' in t and 'Measured' in t and 'Estimate' in t and 'Unknown' in t, t[:400])
    check('Notable now: Nuremberg’s shopping car parks much busier than usual, with the numbers', 'Shopping car parks in Nuremberg: much busier than usual' in t and '3 shopping car parks counted live, 70 % full' in t and 'usual for this hour and weekday 30 %' in t, t[:900])
    check('the town table: fill now, +40 against usual, +15 on last week', re.search(r'Nuremberg[\s\S]{0,80}70 %[\s\S]{0,20}\+40[\s\S]{0,20}\+15', t) is not None, t[:900])
    if AXE: v=axe(pg, "'[data-lpanel=\"parking\"]'"); check('car-parks panel passes the accessibility check (WCAG 2.2 AA)', not v, v)
    # a measured card
    pg.evaluate("() => gia.select({ layer: 'parking', d: gia.state.data.parking.rows.find((r) => r.id === 'pdd:nbg0') })"); pg.wait_for_timeout(800)
    card=pg.inner_text('#notes-body')
    check('measured card: 70 % full, free places, how fresh, much busier than usual (+40), this week against last', '70 %' in card and 'full now' in card and '180' in card and '600' in card and 'Counted live, 5 min ago' in card and 'Much busier than usual' in card and '+40 points' in card and 'This week 45 %' in card and 'last week 30 %' in card, card[:700])
    check('the card draws its usual week (7 × 24) and the spot from above, and says what car parks cannot tell', pg.locator('#notes-body .pk-week rect').count()==168 and pg.locator('#notes-body .pk-aerial img').count()==1 and 'footfall, not profit' in card, card[-400:])
    links=pg.evaluate("() => [...document.querySelectorAll('#notes-body a[href]')].map((a) => a.href)")
    check('the card links to Esri Wayback to compare dates from above', any('livingatlas.arcgis.com/wayback' in l for l in links), links)
    if AXE: v=axe(pg, "'#notes'"); check('car-park card passes the accessibility check (WCAG 2.2 AA)', not v, v)
    pg.screenshot(path=os.path.join(SHOTS,'v287-card.png'))
    # an old count and a count of free places only
    pg.evaluate("() => gia.select({ layer: 'parking', d: gia.state.data.parking.rows.find((r) => r.id === 'pdd:old') })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('an old count is labelled old, never as now', 'Count is old' in card and 'full now' not in card, card[:300])
    pg.evaluate("() => gia.select({ layer: 'parking', d: gia.state.data.parking.rows.find((r) => r.id === 'hk:9') })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('a car park that publishes only free places shows those, with no made-up fill', '87' in card and 'places free now' in card and 'not published' in card and '%' not in card.split('Free places')[0].replace('100 %',''), card[:300])
    # close in: OpenStreetMap car parks with no count, estimate only where 3 measured ones of the same kind are near
    pg.evaluate("() => { gia.closeNotes?.(); gia.globe.pointOfView({ lat: 49.4540, lng: 11.0790, altitude: 0.008 }, 0); gia.refreshLayer('parking'); }")
    pg.wait_for_function("() => (gia.state.data.parking?.unknown ?? []).length >= 2", timeout=40000); pg.wait_for_timeout(800)
    u=pg.evaluate("() => gia.state.data.parking.unknown.map((r) => ({ name: r.name, kind: r.kind, est: r.est, fill: r.fill }))")
    k=next((x for x in u if x['name']=='Kaufhaus Test car park'), None); h=next((x for x in u if x['name']=='Parkplatz Klinikum'), None)
    check('a car park by a department store gets an estimate from the 3 measured shopping car parks, and no count', k and k['kind']=='shopping' and k['est'] and k['est']['n']==3 and abs(k['est']['fill']-0.7)<0.01 and k['fill'] is None, u)
    check('a hospital car park with no measured neighbours stays unknown', h and h['kind']=='hospital' and h['est'] is None, u)
    lab=pg.evaluate("() => gia.state.chan.parking.points.filter((p) => p.ref.d.src === 'osm').map((p) => p.label)")
    check('estimates are labelled “est.” on the globe; unknown ones “?”', '~70 % est.' in lab and '?' in lab, lab)
    pg.evaluate("() => gia.select({ layer: 'parking', d: gia.state.data.parking.unknown.find((r) => r.name === 'Kaufhaus Test car park') })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('the estimate card says it is an estimate, from what, and not a count', 'Estimate, not a count' in card and 'Nobody publishes a count' in card and '3 shopping car parks' in card, card[:500])
    pg.screenshot(path=os.path.join(SHOTS,'v287-estimate.png'))
    # the Outlook shows the measured signal under Business
    pg.evaluate("() => { gia.closeNotes?.(); document.activeElement?.blur?.(); }"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.keyboard.press('e')
    pg.wait_for_function("() => window.gia.outlook && gia.outlook.items().some((x) => x.src === 'parking')", timeout=30000)
    o=pg.evaluate("() => gia.outlook.items().filter((x) => x.src === 'parking').map((x) => ({ cat: x.cat, kind: x.kind, title: x.title, p: x.p, value: x.value }))")
    check('the Outlook lists it under Business as a measured signal, with no odds', o and all(x['cat']=='business' and x['kind']=='signal' and x['p'] is None for x in o) and any('Nuremberg' in x['title'] for x in o) and 'measured' in o[0]['value'], o)
    man={l['id']: l for l in pg.evaluate("() => gia.layerManifest()")['layers']}
    check('Car parks is in the economy group with every source named and licensed', man['parking']['group']=='econ' and len(man['parking']['sources'])==9 and all(s['name'] and s['license'] for s in man['parking']['sources']), man['parking'].get('sources'))
    check('no page errors', not errors, errors[:5])
    b.close()
print(f'\nSUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
