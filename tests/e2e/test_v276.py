# SPDX-License-Identifier: AGPL-3.0-only
# v2.76 languages, second step (roadmap item 11): the cards' own words in Spanish, French, German and Portuguese,
# names and quoted data left as they are, and a Translate link on every headline. The app itself.
import sys, os, json, datetime
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, sel):
    if not AXE: return []
    pg.evaluate(AXE)
    return pg.evaluate("async (s) => (await axe.run(s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))", sel)
now=datetime.datetime.now(datetime.timezone.utc); iso=lambda m: (now-datetime.timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
HEAD={'updated': iso(3), 'items': [{'t':'Flooding closes roads across the region','u':'https://www.bbc.com/news/1','at':iso(5),'p':'bbc','r':'europe','f':'bbc:3'},
  {'t':'News','u':'https://www.aljazeera.com/4','at':iso(200),'p':'aljazeera','r':'mideast','f':'aljazeera:0'}]}
def news(route):
    k=route.request.url.split('/news-data/')[1].split('?')[0]; body={'headlines.json':HEAD,'channels.json':{'updated': iso(3), 'channels': []}}.get(k)
    if body is None: return route.fulfill(status=404, body='', headers={'Access-Control-Allow-Origin':'*'})
    return route.fulfill(status=200, body=json.dumps(body), headers={'Content-Type':'application/json','Access-Control-Allow-Origin':'*'})
READY="() => window.gia && gia.boot && gia.boot.stats().gone && gia.i18n && gia.i18n.count > 50"
PARIS="() => gia.select({ layer: 'cities', d: gia.state.data.cities.find((c) => c.name === 'Paris') })"
DTS="() => [...document.querySelectorAll('#notes-body dt')].map((d) => d.textContent.trim())"
errors=[]
def page(b, loc, lang):
    ctx=b.new_context(viewport={'width':1440,'height':900}, locale=loc); pg=ctx.new_page(); pg.route('**/*', handler); pg.route('**/news-data/**', news)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('global-intelligence-atlas-section','layers');localStorage.setItem('gia-lang','%s')}catch(e){}" % lang)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@48.8,2.3,1.6', wait_until='commit'); return ctx, pg
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx, pg = page(b, 'es-ES', 'es'); pg.wait_for_function(READY, timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    pg.evaluate(PARIS); pg.wait_for_function("() => [...document.querySelectorAll('#notes-body dt')].length > 3", timeout=30000)
    try: pg.wait_for_function("() => /Tiempo ahora/.test(document.querySelector('#notes-body').innerText)", timeout=20000)
    except Exception: pass
    pg.wait_for_timeout(800); dts=pg.evaluate(DTS)
    check("a city's card in Spanish: Tiempo ahora, Elevación del terreno, Zona horaria", {'Tiempo ahora','Zona horaria'} <= set(dts) and any(d.startswith('Elevación') for d in dts), dts)
    en=[d for d in dts if d in ('Weather now','Ground elevation','Time zone','Population','Country','Local time','Sunrise','Sunset')]
    check('none of its labels is left in English', not en, en)
    t=pg.evaluate("() => { const s = document.querySelector('#notes-body h3 span[translate=\"no\"]'); return s ? s.textContent : null; }")
    check('its name stays as it is (Paris, marked translate="no")', t=='Paris', t)
    v=axe(pg, '#notes'); check('the card in Spanish meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.screenshot(path=os.path.join(SHOTS, 'v276-card-es.png'))
    ab=pg.evaluate("() => document.querySelector('#notes-body details.more summary')?.textContent ?? ''")
    check('"About this layer" and its text are Spanish', 'capa' in ab.lower(), ab)
    lab=pg.evaluate("async () => { const m = await import('./js/i18n.js'); const d = { 'Nearest airport:': 'Aeropuerto más cercano:' }; return [m.translate('Nearest airport: Orly', d), m.translate('  Nearest airport:   Orly ', d), m.translate('Nearest airports: Orly', d), m.translate('Paris: Orly', d)]; }")
    check('a label with its value in one text swaps the label only ("Aeropuerto más cercano: Orly")', lab[0]=='Aeropuerto más cercano: Orly' and lab[1]=='  Aeropuerto más cercano: Orly ' and lab[2] is None and lab[3] is None, lab)
    # ---- the Analyst's examples stay English (it reads English questions)
    pg.keyboard.press('Escape'); pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('a'); pg.wait_for_timeout(1500)
    ex=pg.evaluate("() => [...document.querySelectorAll('.an-ex .chip-q')].map((b) => b.textContent)")
    check("the Analyst's example questions stay in English, the language it reads", len(ex)>3 and ex[0]=='Fastest planes in view', ex[:3])
    pg.keyboard.press('Escape')
    # ---- News: headlines as written, a Translate link per headline
    pg.click('.rail [data-section="news"]'); pg.wait_for_function("() => document.querySelectorAll('#news-list li').length >= 2", timeout=30000); pg.wait_for_timeout(600)
    nw=pg.evaluate("() => [...document.querySelectorAll('#news-list li')].map((li) => ({ t: li.querySelector('a')?.textContent, tr: li.querySelector('a.news-tr')?.getAttribute('href') ?? '', lab: li.querySelector('a.news-tr')?.textContent }))")
    check('headlines stay as their publishers wrote them (even one that is a dictionary word)', [x['t'] for x in nw]==['Flooding closes roads across the region','News'], nw)
    check('each headline has a Traducir link to Google Translate into Spanish, with only its words', all(x['lab']=='Traducir' and x['tr'].startswith('https://translate.google.com/?sl=auto&tl=es&text=') for x in nw) and 'Flooding%20closes' in nw[0]['tr'], nw)
    rel=pg.evaluate("() => [...document.querySelectorAll('a.news-tr')].every((a) => a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel))")
    check('the link opens in a new tab without passing the page', rel)
    sz=pg.evaluate("() => performance.getEntriesByType('resource').filter((r) => /i18n\\/es\\.json/.test(r.name)).map((r) => r.decodedBodySize)")
    check('the Spanish dictionary holds 6,000 phrases or more and loads once', len(sz)==1 and pg.evaluate("async () => Object.keys(await (await fetch('i18n/es.json')).json()).length") >= 6000, sz)
    ctx.close()
    # ---- French, German, Portuguese cards
    for loc, lang, want in [('fr-FR', 'fr', 'Fuseau horaire'), ('de-DE', 'de', 'Zeitzone'), ('pt-BR', 'pt', 'Fuso horário')]:
        c2, p2 = page(b, loc, lang); p2.wait_for_function(READY, timeout=90000); p2.wait_for_timeout(1000)
        p2.evaluate(PARIS); p2.wait_for_function("() => [...document.querySelectorAll('#notes-body dt')].length > 3", timeout=30000); p2.wait_for_timeout(2500)
        d2=p2.evaluate(DTS); check(f'a city card in {lang}: {want}', want in d2, d2)
        if lang=='de': p2.screenshot(path=os.path.join(SHOTS, 'v276-card-de.png'))
        c2.close()
    # ---- English: nothing loaded, no Translate links
    c3, p3 = page(b, 'en-GB', 'en'); p3.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); p3.wait_for_timeout(1500)
    p3.click('.rail [data-section="news"]'); p3.wait_for_function("() => document.querySelectorAll('#news-list li').length >= 2", timeout=30000)
    check('in English no dictionary loads and headlines have no Translate link', not p3.evaluate("() => performance.getEntriesByType('resource').some((r) => /i18n\\//.test(r.name))") and p3.evaluate("() => !document.querySelector('a.news-tr')"))
    c3.close(); b.close()
    check('no page errors', not errors, errors[:3])
print(f"SUMMARY {sum(res)} / {len(res)}")
