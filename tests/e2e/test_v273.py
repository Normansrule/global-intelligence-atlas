# SPDX-License-Identifier: AGPL-3.0-only
# v2.73 Homes for sale and sold (homes.js) and every kind of ship, navy and coast guard included, that keeps moving
# between reports (shipfleet.js, networks.js): the app itself, with made-up answers from each source.
import sys, os, json, time, urllib.parse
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
H={'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}
calls={'rentcast':[], 'dvf':[], 'ppd':[], 'pc':[]}
def rentcast(route):
    rq=route.request
    if rq.method=='OPTIONS': return route.fulfill(status=204, headers=H)
    calls['rentcast'].append((rq.url, rq.headers.get('x-api-key')))
    if rq.headers.get('x-api-key')!='test-key': return route.fulfill(status=401, body='{"error":"auth"}', headers=H)
    rows=[{'id':f'h{i}','formattedAddress':f'{1200+i} Oak St, Austin, TX 78701','city':'Austin','state':'TX','zipCode':'78701','latitude':30.2672+0.002*(i%5-2),'longitude':-97.7431+0.002*(i//5-2),'propertyType':'Single Family' if i%2 else 'Condo','bedrooms':i%5,'bathrooms':1+i%3,'squareFootage':900+110*i,'yearBuilt':1960+2*i,'price':250000+37500*i,'listingType':'Standard','listedDate':'2026-11-02T00:00:00.000Z','lastSeenDate':'2026-12-19T00:00:00.000Z','daysOnMarket':10+i,'mlsName':'ACTRIS','mlsNumber':str(1000+i),'listingOffice':{'name':'Oak Realty','website':'https://oak.example/'},'listingAgent':{'name':'A. Agent'},'history':{'2026-11-02':{'event':'Sale Listing','price':260000+37500*i}}} for i in range(25)]
    route.fulfill(status=200, body=json.dumps(rows), headers=H)
def dvf(route):
    calls['dvf'].append(route.request.url)
    sq=lambda x,y: {'type':'Polygon','coordinates':[[[x,y],[x+0.0004,y],[x+0.0004,y+0.0004],[x,y+0.0004],[x,y]]]}
    f=[{'type':'Feature','geometry':sq(2.3522+0.001*(i%4-2), 48.8566+0.001*(i//4-2)),'properties':{'idmutation':i,'valeurfonc':str(300000+25000*i),'datemut':'2025-0%d-11'%(1+i%9),'libtypbien':'UN APPARTEMENT' if i%3 else 'UNE MAISON','libnatmut':'Vente','sbati':str(30+5*i),'l_codinsee':['75104'],'nblocmut':1}} for i in range(16)]
    f.append({'type':'Feature','geometry':sq(2.35,48.85),'properties':{'idmutation':99,'valeurfonc':'50000','libtypbien':'TERRAIN','libnatmut':'Vente'}})
    route.fulfill(status=200, body=json.dumps({'type':'FeatureCollection','features':f}), headers=H)
def postcodes(route):
    calls['pc'].append(route.request.url)
    route.fulfill(status=200, body=json.dumps({'status':200,'result':[{'postcode':'M1 %dA%s'%(1+i//3,'EFG'[i%3]),'latitude':53.4781+0.001*(i%3-1),'longitude':-2.2377+0.001*(i//3-1)} for i in range(9)]}), headers=H)
def ppd(route):
    q=urllib.parse.unquote(route.request.url); calls['ppd'].append(q)
    v=lambda x: {'value':x}
    b=[{'postcode':v('M1 %dA%s'%(1+i//3,'EFG'[i%3])),'street':v('PORTLAND STREET'),'town':v('MANCHESTER'),'amount':v(str(180000+9000*i)),'date':v('2025-06-%02d'%(10+i)),'type':v('terraced' if i%2 else 'flat-maisonette'),'estate':v('leasehold'),'newBuild':v('false'),'id':v('T%d'%i)} for i in range(9)]
    route.fulfill(status=200, body=json.dumps({'results':{'bindings':b}}), headers=H)
now=int(time.time()*1000)
def ships(route):
    r=lambda mmsi,la,lo,sog,cog,nav,name,typ,age=4: [mmsi,la,lo,sog,cog,None,nav,(now-age*60000)//60000,name,typ]
    rows=[r(563000001,1.25,103.80,12,90,0,'MOCK STAR',70), r(338000001,1.26,103.82,15,270,0,'USNS MERCY',0), r(232000001,1.24,103.78,0,0,5,'HMS DEFENDER',35),
          r(366912345,1.27,103.81,8,180,0,'CUTTER 12',0), r(316000001,1.23,103.83,6,0,0,'CCGS AMUNDSEN',55), r(211000001,1.22,103.79,9,45,0,'TANK ONE',80),
          r(211000002,1.28,103.77,4,10,0,'FISH ONE',30), r(211000003,1.21,103.84,0,0,1,'ANCHORED CARGO',71), r(211000004,1.29,103.85,7,200,0,'INSPIRE',0)]
    route.fulfill(status=200, body=json.dumps({'generatedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now/1000-120)),'src':'AISStream','fields':['mmsi','lat','lng','sog','cog','hdg','nav','t','name','type'],'rows':rows}), headers=H)
import re
VERSION=re.search(r"export const VERSION = '([^']+)'", open(os.path.join(sys.argv[-1], '..', '..', 'site', 'app', 'js', 'main.js')).read()).group(1) # whatever this build is: the What's new card must not open over the test
INIT="try{localStorage.setItem('global-intelligence-atlas-version','"+VERSION+"');if(!sessionStorage.getItem('t273')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-rentcast');localStorage.removeItem('gia-rentcast-cache');sessionStorage.setItem('t273','1')}}catch(e){}"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.route('**/api.rentcast.io/**', rentcast); pg.route('**/apidf-preprod.cerema.fr/**', dvf); pg.route('**/api.postcodes.io/**', postcodes); pg.route('**/landregistry.data.gov.uk/**', ppd)
    pg.route(lambda u: '/live-data/ships.json' in u, ships)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    # ------------------------------------------------------------------ ships
    pg.goto('http://localhost:8765/app/#@1.25,103.8,0.05&l=borders,ships', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.wait_for_function("() => (gia.state.data.ships ?? []).length === 9", timeout=60000); pg.wait_for_timeout(1200)
    pts=pg.evaluate("() => Object.fromEntries(gia.state.chan.ships.points.map((p) => [p.label, { c: p.color, lat: p.lat, lng: p.lng, raw: [p.ref.d.lat0, p.ref.d.lng0] }]))")
    check('each kind has its colour: cargo green, tanker red, fishing orange, navy lavender, coast guard yellow', pts['MOCK STAR']['c']=='#3ecf8e' and pts['TANK ONE']['c']=='#ff6b6b' and pts['FISH ONE']['c']=='#ffa24c' and pts['USNS MERCY']['c']=='#c8b6ff' and pts['CCGS AMUNDSEN']['c']=='#ffe066' and pts['CUTTER 12']['c']=='#ffe066', {k:v['c'] for k,v in pts.items()})
    check('stopped ships are grey whatever their kind', pts['HMS DEFENDER']['c']=='#c9dcec' and pts['ANCHORED CARGO']['c']=='#c9dcec')
    east=pts['MOCK STAR']['lng']-pts['MOCK STAR']['raw'][1]; west=pts['USNS MERCY']['lng']-pts['USNS MERCY']['raw'][1]
    check('a ship heading east has moved east of its last report, one heading west has moved west, a moored one has not moved', 0.005 < east < 0.04 and -0.05 < west < -0.005 and pts['HMS DEFENDER']['lng']==pts['HMS DEFENDER']['raw'][1] and abs(pts['MOCK STAR']['lat']-1.25) < 1e-4, (east, west))
    a=pts['MOCK STAR']['lng']; pg.wait_for_timeout(9000); b2=pg.evaluate("() => gia.state.chan.ships.points.find((p) => p.label === 'MOCK STAR').lng")
    check('ships keep moving without a new download', b2 > a, (a, b2))
    pg.click('.rail [data-section=layers]'); pg.wait_for_timeout(400)
    if not pg.evaluate("() => document.body.classList.contains('left-open')"): pg.click('.rail [data-section=layers]'); pg.wait_for_timeout(400)
    OPEN="(g) => { const b = document.querySelector(`[data-gtoggle=\"${g}\"]`); if (b?.getAttribute('aria-expanded') === 'false') b.click(); }"
    pg.evaluate(OPEN, 'live'); pg.wait_for_timeout(300)
    pg.wait_for_function("() => document.querySelector('[data-lpanel=\"ships\"] .fleet-chip')", timeout=20000)
    chips=pg.evaluate("() => Object.fromEntries([...document.querySelectorAll('[data-lpanel=\"ships\"] .fleet-chip')].map((c) => [c.dataset.fleet, c.querySelector('b')?.textContent]))")
    check('the panel counts every kind on the map', chips.get('cargo')=='2' and chips.get('military')=='2' and chips.get('government')=='2' and chips.get('tanker')=='1' and chips.get('fishing')=='1' and chips.get('other')=='1', chips)
    navy=pg.evaluate("() => [...document.querySelectorAll('[data-lpanel=\"ships\"] .fleet-list li')].map((l) => l.textContent.trim())")
    check('navy and coast guard ships are listed by name with their flag', len(navy)==4 and any('USNS MERCY' in x and 'United States' in x for x in navy) and any('HMS DEFENDER' in x and 'United Kingdom' in x and 'stopped' in x for x in navy), navy)
    pg.evaluate("() => document.querySelector('[data-lpanel=\"ships\"] [data-fleet=\"military\"]').click()"); pg.wait_for_timeout(500)
    f=pg.evaluate("() => ({ n: gia.state.chan.ships.pick.length, pressed: document.querySelector('[data-lpanel=\"ships\"] [data-fleet=\"military\"]').getAttribute('aria-pressed'), all: !!document.querySelector('[data-lpanel=\"ships\"] .fleet-chip.all'), focus: document.activeElement?.dataset?.fleet })")
    check('pressing Navy ships shows only them, and keeps the keyboard on the button', f['n']==2 and f['pressed']=='true' and f['all'] and f['focus']=='military', f)
    if AXE: v=axe(pg, "'[data-lpanel=\"ships\"]'"); check('ship panel passes the accessibility check (WCAG 2.2 AA)', not v, v)
    pg.evaluate("() => document.querySelector('[data-lpanel=\"ships\"] [data-fleet=\"\"]').click()"); pg.wait_for_timeout(400)
    check('Every ship brings them all back', pg.evaluate("() => gia.state.chan.ships.pick.length")==9)
    pg.evaluate("() => document.querySelector('[data-ship-go=\"338000001\"]').click()"); pg.wait_for_timeout(1800)
    card=pg.inner_text('#notes-body')
    check('a navy ship card says it is a navy ship, how that is known, and why few are on the map', 'USNS MERCY' in card and 'Navy ship' in card and 'read from its name' in card and 'switch it off' in card and 'Where it should be now' in card and 'Fleet and Marine Tracker' in pg.inner_html('#notes-body'), card[:500])
    pg.evaluate("() => gia.select({ layer: 'ships', d: gia.state.data.ships.find((s) => s.mmsi === 366912345) })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('a US federal radio number is read as coast guard, and the card says so', 'Coast guard, police or rescue boat' in card and '3669' in card, card[:300])
    pg.evaluate("() => gia.select({ layer: 'ships', d: gia.state.data.ships.find((s) => s.mmsi === 563000001) })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('a cargo ship card is as before, with its kind and a Show only button', 'Cargo ship' in card and 'Singapore' in card and 'Show only cargo ships' in card and 'read from its name' not in card, card[:300])
    pg.screenshot(path=os.path.join(SHOTS,'v273-ships.png'))
    # ------------------------------------------------------------------ homes: sold, France
    pg.evaluate("() => { gia.toggleLayer('ships', false); gia.globe.pointOfView({ lat: 48.8566, lng: 2.3522, altitude: 0.012 }, 0); gia.toggleLayer('homes', true); }")
    pg.wait_for_function("() => (gia.state.data.homes?.rows ?? []).length >= 16", timeout=40000); pg.wait_for_timeout(800)
    d=pg.evaluate("() => ({ n: gia.state.data.homes.rows.length, src: [...new Set(gia.state.data.homes.rows.map((r) => r.src))], tags: gia.state.chan.homes.points.slice(0, 3).map((p) => p.label), col: gia.state.chan.homes.points[0].color })")
    check('Paris: 16 homes sold (land left out), as violet price tags in euros', d['n']==16 and d['src']==['dvf'] and all(t.startswith('€') and t.endswith('K') for t in d['tags']) and d['col']=='#a98bff' and len(calls['dvf'])>=1 and 'in_bbox=' in calls['dvf'][0], (d, calls['dvf'][:1]))
    check('nothing is asked of RentCast or the Land Registry in France', not calls['rentcast'] and not calls['ppd'])
    pg.evaluate("() => gia.select({ layer: 'homes', d: gia.state.data.homes.rows[1] })"); pg.wait_for_timeout(700)
    card=pg.inner_text('#notes-body')
    check('a sold card: price, Sold, kind, floor area, price per m², date, source', '€325,000' in card and 'Sold' in card and 'Flat' in card and '35 m²' in card and 'Price per m²' in card and '11 Feb 2025' in card and 'DVF' in card, card[:500])
    check('the card shows the spot from above and says it is not a listing photo', pg.evaluate("() => { const i = document.querySelector('#notes .hm-aerial img'); return !!i && /World_Imagery\\/MapServer\\/tile\\/18\\//.test(i.src) && /Not a photo from the listing/.test(document.querySelector('#notes .hm-aerial figcaption').textContent) }"))
    # ------------------------------------------------------------------ homes: sold, England
    pg.evaluate("() => { gia.closeup?.(); gia.globe.pointOfView({ lat: 53.4781, lng: -2.2377, altitude: 0.012 }, 0); }")
    pg.wait_for_function("() => (gia.state.data.homes?.rows ?? []).some((r) => r.src === 'ppd')", timeout=40000); pg.wait_for_timeout(500)
    r=pg.evaluate("() => gia.state.data.homes.rows.filter((r) => r.src === 'ppd')")
    check('Manchester: 9 sales from the Land Registry at their postcodes, in pounds', len(r)==9 and r[0]['cur']=='GBP' and r[0]['street']=='Portland Street, Manchester' and len(calls['pc'])>=1 and 'M1 1AE' in calls['ppd'][0], (len(r), calls['pc'][:1]))
    check('no house number is asked for or kept', not any('paon' in q.lower() or 'saon' in q.lower() for q in calls['ppd']) and not any(any(ch.isdigit() for ch in x['street']) for x in r))
    pg.evaluate("() => gia.select({ layer: 'homes', d: gia.state.data.homes.rows.find((r) => r.src === 'ppd') })"); pg.wait_for_timeout(600)
    card=pg.inner_text('#notes-body')
    check('an English sold card: price, street, postcode, tenure, source', '£180,000' in card and 'Portland Street' in card and 'M1 1AE' in card and 'Leasehold' in card and 'HM Land Registry' in card, card[:400])
    # ------------------------------------------------------------------ homes: for sale, United States
    pg.evaluate("() => gia.globe.pointOfView({ lat: 30.2672, lng: -97.7431, altitude: 0.012 }, 0)"); pg.wait_for_timeout(2500)
    pg.wait_for_function("() => document.querySelector('[data-lpanel=\"homes\"] [data-homes-key]')", timeout=20000)
    pg.evaluate(OPEN, 'econ'); pg.wait_for_timeout(300)
    t=pg.inner_text('[data-lpanel="homes"]')
    check('Austin without a key: no call is made, and the panel asks for a key and links to Zillow', not calls['rentcast'] and 'RentCast key' in t and 'Zillow' in t and 'add your free RentCast key' in t, t[:400])
    pg.fill('[data-lpanel="homes"] [data-homes-key] input', 'wrong-key'); pg.evaluate("() => document.querySelector('[data-lpanel=\"homes\"] [data-homes-key] button[type=submit]').click()")
    pg.wait_for_function("() => /refused the key/.test(document.querySelector('[data-lpanel=\"homes\"]')?.textContent ?? '')", timeout=30000)
    check('a wrong key: the panel says the key was refused', True)
    pg.fill('[data-lpanel="homes"] [data-homes-key] input', 'test-key'); pg.evaluate("() => document.querySelector('[data-lpanel=\"homes\"] [data-homes-key] button[type=submit]').click()")
    pg.wait_for_function("() => (gia.state.data.homes?.rows ?? []).filter((r) => r.src === 'rentcast').length === 25", timeout=40000); pg.wait_for_timeout(800)
    n0=len(calls['rentcast'])
    d=pg.evaluate("() => ({ tags: gia.state.chan.homes.points.filter((p) => p.ref.d.src === 'rentcast').slice(0, 40).map((p) => p.label), col: gia.state.chan.homes.points.find((p) => p.ref.d.src === 'rentcast').color, key: localStorage.getItem('gia-rentcast'), cached: Object.keys(JSON.parse(localStorage.getItem('gia-rentcast-cache'))).length })")
    check('with a key: 25 homes for sale as red price tags in dollars; the key stays in this browser', len(d['tags'])==25 and all(x.startswith('$') for x in d['tags']) and d['col']=='#ff5a5f' and d['key']=='test-key' and calls['rentcast'][-1][1]=='test-key' and 'radius=' in calls['rentcast'][-1][0], d)
    pg.evaluate("() => gia.select({ layer: 'homes', d: gia.state.data.homes.rows.find((r) => r.id === 'rc:h3') })"); pg.wait_for_timeout(700)
    card=pg.inner_text('#notes-body')
    check('a for-sale card: price, beds, baths, size, price per sq ft, days on market, office, history', '$362,500' in card and 'For sale' in card and '3 bd' in card and '1,230 sq ft' in card and 'Price per sq ft' in card and '$295' in card and 'Days on the market' in card and 'Oak Realty' in card and 'Price history' in card, card[:600])
    links=pg.evaluate("() => [...document.querySelectorAll('#notes .quick a')].map((a) => a.href)")
    check('the card links to Zillow and the listing office, all https', any('zillow.com/homes/1203-Oak-St' in l for l in links) and any('oak.example' in l for l in links) and all(l.startswith('https://') for l in links), links)
    if AXE: v=axe(pg, "'#notes'"); check('home card passes the accessibility check (WCAG 2.2 AA)', not v, v)
    pg.screenshot(path=os.path.join(SHOTS,'v273-homes.png'))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 30.2680, lng: -97.7425, altitude: 0.012 }, 0)"); pg.wait_for_timeout(3000)
    check('a small move asks RentCast nothing new (each call counts on the free plan)', len(calls['rentcast'])==n0, (n0, len(calls['rentcast'])))
    if AXE: v=axe(pg, "'[data-lpanel=\"homes\"]'"); check('homes panel passes the accessibility check (WCAG 2.2 AA)', not v, v)
    pg.evaluate("() => document.querySelector('[data-homes-forget]').click()"); pg.wait_for_timeout(1500)
    f=pg.evaluate("() => ({ key: localStorage.getItem('gia-rentcast'), cache: localStorage.getItem('gia-rentcast-cache'), left: gia.state.data.homes.rows.filter((r) => r.src === 'rentcast').length })")
    check('Forget removes the key and every saved listing', f['key'] is None and f['cache'] is None and f['left']==0, f)
    man={l['id']: l for l in pg.evaluate("() => gia.layerManifest()")['layers']}
    check('Homes is in the economy group with its sources named', man['homes']['group']=='econ' and len(man['homes']['sources'])==6 and all(s['name'] and s['license'] for s in man['homes']['sources']), man['homes']['sources'])
    check('no page errors', not errors, errors[:5])
    b.close()
print(f'\nSUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
