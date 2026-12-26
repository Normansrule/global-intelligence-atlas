# SPDX-License-Identifier: AGPL-3.0-only
# v2.91 Simulators and tools, one step away: the Simulate section on the rail (K), the Tools section drawn from one list
# (toolreg.js) with a "Find a tool" box and Recent, every tool in the command palette by its other names, links that
# open a tool (app/?tool=nuke, with a place: ground zero there), "Use the middle of the view" in the impact simulator,
# and Saved moved into Tools on phones so the tab bar still fits.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.removeItem('gia-recent-tools')}catch(e){}"
READY="() => window.gia && gia.boot && gia.boot.stats().gone"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script(INIT); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit'); pg.wait_for_function(READY, timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.91', pg.evaluate("() => gia.VERSION")=='2.96')
    # ---- the list itself
    reg=pg.evaluate("async () => { const m = await import('./js/toolreg.js'); return { n: m.TOOLS.length, ids: m.TOOLS.map((t) => t.id), groups: m.GROUPS, bad: m.TOOLS.filter((t) => !m.GROUPS.includes(t.g) || !(t.attr || t.key || t.href)).map((t) => t.id), first: m.TOOLS.slice(0, 3).map((t) => t.id), alias: [m.toolFor('impact')?.id, m.toolFor('METEOR')?.id, m.toolFor('pandemic')?.id, m.toolFor('nope')], score: [m.matchScore(m.TOOL.nuke, 'nuke'), m.matchScore(m.TOOL.nuke, 'tsunami'), m.matchScore(m.TOOL.asteroid, 'tsunami')] }; }")
    check('one list of every tool (about 50), each in a group and each with a way to open it', reg['n'] >= 48 and not reg['bad'] and len(set(reg['ids']))==reg['n'], reg)
    check('Simulate is the first group, led by the nuclear blast, the asteroid and the outbreak', reg['groups'][0]=='Simulate' and reg['first']==['nuke','asteroid','outbreak'], reg['first'])
    check('other names find the right tool (impact, meteor, pandemic)', reg['alias']==['nuke','asteroid','outbreak',None] and reg['score'][0]>0 and reg['score'][1]==0 and reg['score'][2]>0, reg)
    # ---- the rail: Simulate, right after Tools
    rail=pg.evaluate("() => [...document.querySelectorAll('.rail button')].map((b) => b.dataset.section)")
    check('Simulate is on the rail, right after Tools', rail[rail.index('tools')+1]=='simulate', rail)
    pg.click('.rail button[data-section="simulate"]'); pg.wait_for_selector('#sect-simulate .sim-big', timeout=10000); pg.wait_for_timeout(700)
    sim=pg.evaluate("() => ({ title: document.querySelector('#drawer-title').textContent, big: [...document.querySelectorAll('#sect-simulate .sim-big b')].map((b) => b.textContent.trim()), more: document.querySelectorAll('#sect-simulate .toolgrid .tool').length, pressed: document.querySelector('.rail [data-section=\"simulate\"]').getAttribute('aria-pressed'), edu: document.querySelector('#sect-simulate .sim-edu')?.textContent ?? '' })")
    check('Simulate shows the three simulators large, then more to play out, and says they are educational', sim['title']=='Simulate' and sim['big']==['Nuclear blast','Asteroid impact','Outbreak spread'] and sim['more']>=4 and sim['pressed']=='true' and 'not forecasts' in sim['edu'], sim)
    pg.screenshot(path=os.path.join(SHOTS, 'v291-simulate.png'))
    pg.click('#sect-simulate [data-impact-open="nuke"]'); pg.wait_for_function("() => document.querySelector('[data-im-here]')", timeout=30000); pg.wait_for_timeout(400)
    check('one click opens the nuclear simulator, with Simulate still lit on the rail', pg.evaluate("() => document.querySelector('#drawer-title').textContent")=='Impact simulator' and pg.evaluate("() => document.querySelector('.rail [data-section=\"simulate\"]').getAttribute('aria-pressed')")=='true')
    pg.evaluate("() => gia.globe.pointOfView({ lat: 48.86, lng: 2.35, altitude: 0.4 }, 0)"); pg.wait_for_timeout(500)
    pg.click('[data-im-here]'); pg.wait_for_function("() => /Ground zero/.test(document.querySelector('.im-at')?.textContent ?? '') && !document.querySelector('[data-im-go]').disabled", timeout=30000)
    gz=pg.evaluate("() => document.querySelector('.im-at').textContent")
    check('“Use the middle of the view” sets ground zero there (Paris) without a tap', 'Ground zero' in gz and ('Paris' in gz or 'France' in gz or '48.8' in gz), gz)
    pg.click('[data-wc-back]'); pg.wait_for_selector('#sect-simulate .sim-big', timeout=10000)
    check('Back goes back to Simulate', pg.evaluate("() => document.querySelector('#drawer-title').textContent")=='Simulate')
    # ---- K opens Simulate
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.evaluate("() => document.activeElement?.blur()")
    pg.keyboard.press('k'); pg.wait_for_timeout(500)
    check('K opens Simulate', pg.evaluate("() => document.body.classList.contains('left-open') && !document.querySelector('#sect-simulate').hidden"))
    keys=pg.evaluate("async () => (await import('./js/keys.js')).KEYS.flatMap(([, r]) => r).find(([k]) => k[0] === 'K')?.[1] ?? ''")
    check('…and the shortcuts sheet lists it', 'Simulate' in keys, keys)
    # ---- Tools: the search box and Recent
    pg.click('.rail button[data-section="tools"]'); pg.wait_for_selector('#tool-filter', timeout=10000); pg.wait_for_timeout(600)
    t=pg.evaluate("() => ({ h: [...document.querySelectorAll('#tool-list h4')].map((h) => h.textContent), cards: document.querySelectorAll('#tool-list .tool').length, osint: !!document.querySelector('#tool-osint .osint-ask'), keys: [...document.querySelectorAll('#tool-list .tool b kbd')].map((k) => k.textContent) })")
    check('Tools opens with a Find a tool box; Recent (the nuclear blast you just used) comes first, then Simulate, then every group', t['h'][:2]==['Recent','Simulate'] and 'Share and keep' in t['h'] and t['cards']>=50 and t['osint'], t['h'])
    check('each card shows its key (M, C, W, P, U, H …)', all(k in t['keys'] for k in ['M','C','W','P','U','H','J','E']), t['keys'])
    pg.fill('#tool-filter', 'meteor'); pg.wait_for_timeout(300)
    f=pg.evaluate("() => ({ names: [...document.querySelectorAll('#tool-list .tool b')].map((b) => b.firstChild.textContent.trim()), osint: document.querySelector('#tool-osint').hidden, focus: document.activeElement?.id })")
    check('typing “meteor” leaves the asteroid simulator, and the box keeps its focus', f['names'][:1]==['Asteroid impact'] and f['osint'] and f['focus']=='tool-filter', f)
    pg.fill('#tool-filter', 'zzzz'); pg.wait_for_timeout(200)
    check('nothing found says so', 'No tool by that name' in pg.inner_text('#tool-list'))
    pg.fill('#tool-filter', 'world clock'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
    check('Enter opens the first tool found (World clock)', pg.evaluate("() => document.querySelector('#drawer-title').textContent")=='World clock')
    pg.click('[data-wc-back]'); pg.wait_for_selector('#tool-filter', timeout=10000); pg.fill('#tool-filter', ''); pg.wait_for_timeout(300)
    rec=pg.evaluate("() => [...document.querySelectorAll('#tool-list .tool-recent .tool')].map((x) => x.dataset.tid)")
    check('Recent keeps the last tools used, newest first', rec[:2]==['clock','nuke'], rec)
    pg.screenshot(path=os.path.join(SHOTS, 'v291-tools.png'))
    # ---- a key-only tool from its card: Clean view (H)
    pg.click('#tool-list [data-tid="clean"]'); pg.wait_for_timeout(400)
    check('a tool that only had a key (Clean view, H) now has a card that works', pg.evaluate("() => document.body.classList.contains('clean-view')"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # ---- the command palette finds every tool
    pg.keyboard.press('Control+k'); pg.wait_for_selector('#palette:not([hidden])', timeout=5000); pg.wait_for_timeout(200)
    top=pg.evaluate("() => [...document.querySelectorAll('#pal-list li b')].slice(0, 6).map((b) => b.textContent)")
    check('the empty palette leads with the simulators', top[:3]==['Nuclear blast','Asteroid impact','Outbreak spread'], top)
    found={}
    for q in ['nuke','pandemic','fire map','exoplanet','outlook']:
        pg.fill('#pal-q', q); pg.wait_for_timeout(150); found[q]=pg.evaluate("() => document.querySelector('#pal-list li b')?.textContent")
    check('…and finds tools by other names: nuke, pandemic, fire map, exoplanet, outlook', found=={'nuke':'Nuclear blast','pandemic':'Outbreak spread','fire map':'NASA fire map','exoplanet':'Exoplanet hunter','outlook':'Outlook'}, found)
    pg.fill('#pal-q', 'pandemic'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
    check('Enter runs it: the outbreak simulator opens', pg.evaluate("() => document.querySelector('#drawer-title').textContent")=='Outbreak simulator' or pg.evaluate("() => /utbreak/.test(document.querySelector('#drawer-title').textContent)"), pg.evaluate("() => document.querySelector('#drawer-title').textContent"))
    # ---- What's new
    pg.evaluate("() => gia.whatsNew ? gia.whatsNew() : document.querySelector('[data-whatsnew]')?.click()"); pg.wait_for_timeout(300)
    ctx.close()
    # ---- a link that opens a tool: the home page's ?tool=nuke with a place
    ctx2=b.new_context(viewport={'width':1440,'height':900}); pg2=ctx2.new_page(); pg2.route('**/*', handler); pg2.add_init_script(INIT); pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto('http://localhost:8765/app/?tool=nuke#@40.71,-74.01,0.35&b=daynight&l=cities,borders', wait_until='commit'); pg2.wait_for_function(READY, timeout=90000)
    pg2.wait_for_function("() => /Ground zero/.test(document.querySelector('.im-at')?.textContent ?? '')", timeout=40000)
    l=pg2.evaluate("() => ({ title: document.querySelector('#drawer-title').textContent, at: document.querySelector('.im-at').textContent, url: location.search })")
    check('app/?tool=nuke#@New York opens the nuclear simulator aimed at New York, and the address drops ?tool', l['title']=='Impact simulator' and ('New York' in l['at'] or 'Manhattan' in l['at'] or '40.7' in l['at'] or 'United States' in l['at']) and l['url']=='', l)
    home=open(os.path.join(sys.argv[-1], '..', '..', 'site', 'index.html'), encoding='utf-8').read()
    check('the home page opens each simulator straight away', all(f'app/?tool={x}' in home for x in ['nuke','asteroid','outbreak']))
    ctx2.close()
    # ---- a phone: the tab bar still fits; Saved lives in Tools
    ctx3=b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, device_scale_factor=2); pg3=ctx3.new_page(); pg3.route('**/*', handler); pg3.add_init_script(INIT); pg3.on('pageerror', lambda e: errors.append(str(e)))
    pg3.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit'); pg3.wait_for_function(READY, timeout=90000); pg3.wait_for_timeout(1200)
    tabs=pg3.evaluate("() => [...document.querySelectorAll('.rail button')].filter((b) => b.offsetWidth > 0).map((b) => [b.dataset.section, b.scrollWidth <= b.clientWidth + 1])")
    check('phone tab bar: Simulate is there, Saved is not, and every name fits its tab', 'simulate' in [s for s,_ in tabs] and 'saved' not in [s for s,_ in tabs] and all(ok for _,ok in tabs), tabs)
    pg3.tap('.rail button[data-section="simulate"]'); pg3.wait_for_selector('#sect-simulate .sim-big', timeout=10000); pg3.wait_for_timeout(700)
    pg3.screenshot(path=os.path.join(SHOTS, 'v291-phone.png'))
    pg3.tap('.rail button[data-section="tools"]'); pg3.wait_for_selector('#tool-filter', timeout=10000); pg3.fill('#tool-filter', 'saved'); pg3.wait_for_timeout(300)
    pg3.tap('#tool-list [data-tid="saved"]'); pg3.wait_for_timeout(600)
    check('…Saved views opens from Tools on a phone', pg3.evaluate("() => !document.querySelector('#sect-saved').hidden"))
    ctx3.close()
    check('no page errors', not errors, errors[:3])
    b.close()
print('SUMMARY', sum(res), '/', len(res))
sys.exit(0 if all(res) else 1)
