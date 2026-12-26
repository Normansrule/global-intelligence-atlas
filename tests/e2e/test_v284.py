# SPDX-License-Identifier: AGPL-3.0-only
# v2.84 company jets: the Tools entry, the panel (caveat, hints with evidence, jets in the feed, trips, companies),
# the note on a company jet's flight card, nothing loaded at start-up, and the panel when no jet list exists yet.
# Fleet and trips are made up here (three aircraft from the mocked feed become company jets).
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-flightwatch')}catch(e){}"
H={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}
state={'fleet':None,'corp':None}
def corp_route(route):
    u=route.request.url
    if u.endswith('/aircraft-db/fleet.json') and state['fleet']: return route.fulfill(status=200, body=state['fleet'], headers=H)
    if u.endswith('/live-data/corpjets.json') and state['corp']: return route.fulfill(status=200, body=state['corp'], headers=H)
    return route.fulfill(status=404, body='404: Not Found', headers={'Access-Control-Allow-Origin':'*'})
def visit(icao, co, apt, iata, lat, lng, t, city): return [icao, co, 'N'+icao[:4].upper(), 'GLF6', apt, iata, apt, city, 'US', lat, lng, t]
errors=[]; got=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.route('**/aircraft-db/fleet.json', corp_route); pg.route('**/live-data/corpjets.json', corp_route); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('request', lambda r: got.append(r.url))
    pg.goto('http://localhost:8765/app/#@41,-95,1.6&l=borders,aircraft', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.wait_for_function("() => (gia.state.data.aircraft?.ac ?? []).filter((a) => !a.ground && a.call).length > 3", timeout=60000); pg.wait_for_timeout(600)
    check('nothing of company jets loads at start-up', not any('corpjets' in u for u in got))
    # ---- no jet list yet
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.tool = 'corpjets'; b.id = 'cj-test'; document.body.appendChild(b); b.click(); b.remove(); }") # the same button as in Tools
    pg.wait_for_function("() => document.querySelector('#notes .cj') || /not built yet/.test(document.getElementById('notes-body')?.textContent ?? '')", timeout=30000)
    t=pg.evaluate("() => document.getElementById('notes-body').textContent")
    check('without a jet list the panel says it is not built yet, how to build it, and shows the caveat', 'not built yet' in t and 'Aircraft types' in t and 'Speculation, not news' in t, t[:300])
    # ---- with a made-up fleet and trips
    ac=pg.evaluate("() => gia.state.data.aircraft.ac.filter((a) => !a.ground && a.call && a.altFt > 5000).slice(0, 3).map((a) => ({ id: String(a.id), lat: a.lat, lng: a.lng, call: a.call }))")
    oxy, brk, wmt = ac[0]['id'], ac[1]['id'], ac[2]['id']
    state['fleet']=json.dumps({'generatedAt':'2026-12-21T03:41:00Z','fields':['icao','reg','type','company','via'],'companies':63,'jets':[[oxy,'N1OXY','GLF5','oxy','owner'],[brk,'N2BRK','GLF6','brk','operator'],[wmt,'N3WMT','GLF6','wmt','owner']]})
    from datetime import datetime, timedelta, timezone
    now=datetime.now(timezone.utc); iso=lambda d: (now-timedelta(days=d)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    V=[visit(oxy,'oxy','KOMA','OMA',41.303,-95.894,iso(3),'Omaha'), visit(oxy,'oxy','KOMA','OMA',41.303,-95.894,iso(1),'Omaha'), visit(brk,'brk','KOMA','OMA',41.303,-95.894,iso(1.2),'Omaha'),
       visit(wmt,'wmt','KTEB','TEB',40.850,-74.061,iso(2),'Teterboro'), visit(oxy,'oxy','KHOU','HOU',29.646,-95.279,iso(4),'Houston')]
    state['corp']=json.dumps({'generatedAt':iso(0.002),'fleet':3,'fields':['icao','company','reg','type','airport','iata','name','city','cc','lat','lng','t'],'visits':V,
        'nowFields':['icao','company','call','lat','lng','altFt','ground','kt','trk'],'now':[[a['id'],c,a['call'],a['lat'],a['lng'],35000,0,450,90] for a,c in zip(ac,['oxy','brk','wmt'])]})
    pg.evaluate("async () => { await gia.companyJets.load(true); await gia.companyJets.open(''); }")
    pg.wait_for_function("() => document.querySelector('#notes .cj-hints')", timeout=30000)
    d=pg.evaluate("""() => ({ hints: [...document.querySelectorAll('.cj-hint')].map((h) => h.querySelector('summary').textContent.replace(/\\s+/g, ' ').trim()),
      first: document.querySelector('.cj-hint details').open, ev: [...document.querySelectorAll('.cj-hint:first-child .cj-ev li')].map((l) => l.textContent),
      air: document.querySelectorAll('.cj-list')[0].querySelectorAll('li').length, trips: document.querySelectorAll('.cj-list')[1].querySelectorAll('li').length,
      chips: document.querySelectorAll('.cj-chip').length, has: document.querySelectorAll('.cj-chip.has').length, caveat: document.querySelector('.cj-caveat')?.textContent ?? '', faintFolded: !!document.querySelector('.cj-faint:not([open]) .cj-faint, details.cj-faint:not([open])') && [...document.querySelectorAll('.cj-faint .cj-hint')].length >= 3 })""")
    check('top hint: Berkshire Hathaway and Occidental Petroleum, worth a look, open with its evidence', d['hints'] and 'Berkshire Hathaway' in d['hints'][0] and 'Occidental' in d['hints'][0] and 'worth a look' in d['hints'][0] and d['first'], d)
    check('the evidence names the airport, the distance to the head office and the other jet', any('OMA' in e and 'km from Berkshire Hathaway' in e for e in d['ev']) and any('same airport' in e for e in d['ev']), d['ev'])
    check('Walmart at Teterboro gives only faint hints (New York holds many head offices), folded away', all('faint' in h for h in d['hints'] if 'Walmart' in h) and any('Walmart' in h for h in d['hints']) and d['faintFolded'], d['hints'])
    check('no label stronger than "worth a look"', not any(w in ' '.join(d['hints']).lower() for w in ['strong', 'confirmed', 'certain', 'likely']))
    check('three jets in the feed, five trips, 63 companies with three that have jets, the caveat on top', d['air']==3 and d['trips']==5 and d['chips']==63 and d['has']==3 and 'weak signal' in d['caveat'], d)
    os.makedirs(SHOTS, exist_ok=True); pg.screenshot(path=os.path.join(SHOTS,'v284-company-jets.png'))
    if AXE:
        pg.evaluate(AXE); v=pg.evaluate("async () => (await axe.run('#notes', { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))")
        check('the panel meets WCAG 2.2 AA (axe-core)', not v, v)
    # ---- one company
    pg.evaluate("() => document.querySelector('.cj-chip[data-cj-co=\"oxy\"]').click()")
    pg.wait_for_function("() => /Occidental Petroleum/.test(document.querySelector('.cj-co')?.textContent ?? '')", timeout=20000)
    o=pg.evaluate("() => ({ co: document.querySelector('.cj-co').textContent, trips: document.querySelectorAll('.cj-list')[1].querySelectorAll('li').length })")
    check('a company chip shows that company: ticker, head office, its jets and trips', 'OXY' in o['co'] and 'Houston' in o['co'] and '1 jet' in o['co'] and o['trips']==3, o)
    # ---- a jet in the feed opens its flight card, with the company note
    pg.evaluate("() => document.querySelector('[data-cj-co=\"\"]').click()"); pg.wait_for_function("() => document.querySelector('.cj-hints')", timeout=20000)
    pg.evaluate("(id) => document.querySelector(`[data-cj-ac=\"${id}\"]`).click()", oxy)
    pg.wait_for_function("() => /Company jet/.test(document.getElementById('deck-corp')?.textContent ?? '')", timeout=30000)
    c=pg.evaluate("() => document.getElementById('deck-corp').textContent.replace(/\\s+/g, ' ')")
    check('the flight card of a company jet says whose it is, as on the register, and that who is on board is not known', 'Occidental Petroleum' in c and 'owner' in c and 'not known' in c and 'OMA' in c, c[:300])
    check('…with a line near the top naming the company', 'Company jet · Occidental Petroleum (OXY)' in pg.evaluate("() => document.getElementById('deck-corp-tag').hidden ? '' : document.getElementById('deck-corp-tag').textContent"))
    pg.screenshot(path=os.path.join(SHOTS,'v284-card.png'))
    pg.evaluate("() => gia.select({ layer: 'aircraft', d: gia.state.data.aircraft.ac.find((a) => a.call && !['%s','%s','%s'].includes(String(a.id))) })" % (oxy, brk, wmt)); pg.wait_for_timeout(1500)
    check('another plane’s card has no company note', pg.evaluate("() => (document.getElementById('deck-corp')?.textContent ?? '').trim()")=='')
    h=pg.evaluate("async () => (await gia.companyJets.hints(3)).map((x) => [x.a, x.b, x.label])")
    check('gia.companyJets.hints() gives the pairs for other panels', h and h[0][:2]==['brk','oxy'], h)
    check('no page errors', not errors, errors)
    b.close()
print(f"\nSUMMARY {sum(res)} / {len(res)}")
sys.exit(0 if all(res) else 1)
