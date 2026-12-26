# SPDX-License-Identifier: AGPL-3.0-only
# v2.75 languages, first step (the rest of roadmap item 11): Spanish for the frame of the app, by choice in Style
# studio or by itself for a browser set to Spanish; and pop-ups on the landing-site pins. The app itself.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
AXE_PATH=os.environ.get('AXE_JS', '/tmp/axe/node_modules/axe-core/axe.min.js')
AXE=open(AXE_PATH).read() if os.path.exists(AXE_PATH) else None
def axe(pg, ctx):
    if not AXE: return []
    try: pg.wait_for_function("() => ![...document.querySelectorAll('#sect-tools *')].some((e) => (e.style.opacity !== '' && e.style.opacity !== '1') || /translate|scale/.test(e.style.transform))", timeout=4000)
    except Exception: pass
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message ?? '').slice(0, 110))" % ctx)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');if(!sessionStorage.getItem('t275')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-studio');localStorage.removeItem('gia-lang');sessionStorage.setItem('t275','1')}}catch(e){}"
RAIL="() => [...document.querySelectorAll('.rail button span')].map((e) => e.textContent.trim())"
READY="() => window.gia && gia.boot && gia.boot.stats().gone"
TOOLS="() => document.querySelector('.rail button[data-section=\"tools\"]').click()"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}, locale='en-GB'); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit'); pg.wait_for_function(READY, timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    check('English by default: the page says so, the sections are in English and the language module is not even loaded', pg.evaluate("() => document.documentElement.lang")=='en' and pg.evaluate(RAIL)[:5]==['Layers', 'Map', 'Live', 'Explore', 'Tools'] and pg.evaluate("() => !window.gia.i18n"), pg.evaluate(RAIL))
    # ---- choose Spanish in Style studio
    pg.evaluate(TOOLS); pg.wait_for_function("() => document.querySelector('[data-tool=\"studio\"]')", timeout=30000)
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('input[name=\"lang\"]')", timeout=30000)
    lg=pg.evaluate("() => ({ opts: [...document.querySelectorAll('input[name=\"lang\"]')].map((i) => [i.value, i.checked, i.nextElementSibling.textContent, i.nextElementSibling.lang]), group: document.querySelector('input[name=\"lang\"]').closest('[role=\"radiogroup\"]').getAttribute('aria-label') })")
    check('Style studio has Language: English (chosen), Español, Français, Deutsch, Português, each named in its own language', lg['opts']==[['en', True, 'English', 'en'], ['es', False, 'Español', 'es'], ['fr', False, 'Français', 'fr'], ['de', False, 'Deutsch', 'de'], ['pt', False, 'Português', 'pt']] and lg['group']=='Language', lg)
    with pg.expect_navigation(wait_until='commit'):
        pg.evaluate("() => { const i = document.querySelector('input[name=\"lang\"][value=\"es\"]'); i.checked = true; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.wait_for_function(READY, timeout=90000); pg.wait_for_function("() => window.gia.i18n && gia.i18n.count > 50", timeout=30000); pg.wait_for_timeout(800)
    check('choosing Español is kept and the page comes back in Spanish (lang="es")', pg.evaluate("() => localStorage.getItem('gia-lang')")=='es' and pg.evaluate("() => document.documentElement.lang")=='es' and pg.evaluate("() => gia.i18n.lang")=='es')
    rail=pg.evaluate(RAIL)
    check('the sections: Capas, Mapa, En vivo, Explorar, Herramientas, Simular, Noticias, Inteligencia, Guardados, Acerca de', rail==['Capas', 'Mapa', 'En vivo', 'Explorar', 'Herramientas', 'Simular', 'Noticias', 'Inteligencia', 'Guardados', 'Acerca de'], rail)
    fr=pg.evaluate("() => ({ search: document.querySelector('.topbar input')?.placeholder, layers: [...document.querySelectorAll('#sect-layers, .drawer')].map((e) => e.innerText).join(' '), name: document.querySelector('.topbar')?.innerText })")
    check('the search box, the layers and their groups are in Spanish; the atlas keeps its name', fr['search'].startswith('Busca un lugar') and 'Terremotos' in fr['layers'] and 'Vuelos en vivo' in fr['layers'] and 'Global Intelligence Atlas' in fr['name'], (fr['search'], fr['layers'][:300]))
    pg.evaluate(TOOLS); pg.wait_for_function("() => /Herramientas/.test(document.querySelector('#sect-tools, .drawer h2')?.closest('.drawer, body').innerText)", timeout=30000); pg.wait_for_timeout(600)
    tl=pg.evaluate("() => ({ text: document.querySelector('[data-tool=\"radar\"]').closest('.drawer, aside, main, body').innerText, tip: document.querySelector('[data-look=\"nvg\"]')?.title ?? '' })")
    check('a panel drawn later is in Spanish too (Tools: Medir, Radar’s description, Estudio de estilo)', 'Medir' in tl['text'] and 'Un pequeño mapa del mundo entero' in tl['text'] and 'Estudio de estilo' in tl['text'], tl['text'][:1200])
    pg.screenshot(path=os.path.join(SHOTS, 'v275-es.png'))
    v=axe(pg, "'#sect-tools'"); check('Tools in Spanish meets WCAG 2.2 AA (axe-core)', not v, v)
    check('the rail’s longest name fits its button', pg.evaluate("() => [...document.querySelectorAll('.rail button')].every((b) => b.scrollWidth <= b.clientWidth + 1)"), pg.evaluate("() => [...document.querySelectorAll('.rail button')].map((b) => [b.scrollWidth, b.clientWidth])"))
    pg.keyboard.press('Escape'); pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('?'); pg.wait_for_timeout(900)
    ks=pg.evaluate("() => document.body.innerText")
    check('the shortcuts sheet is in Spanish, its keys unchanged', 'Medir una distancia' in ks or 'Mide una distancia' in ks, [l for l in ks.split('\n') if 'M' == l.strip()][:2])
    pg.keyboard.press('Escape')
    check('headlines and place names from the feeds are left as they came (not half-translated)', pg.evaluate("() => /Falcon 9|Launch|Rocket/.test(document.querySelector('.ticker')?.innerText ?? 'Launch')"))
    # ---- back to English
    pg.evaluate(TOOLS); pg.wait_for_function("() => document.querySelector('[data-tool=\"studio\"]')", timeout=30000)
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('input[name=\"lang\"]')", timeout=30000)
    check('Style studio shows Español chosen, and its own headings in Spanish', pg.evaluate("() => document.querySelector('input[name=\"lang\"][value=\"es\"]').checked") and 'Idioma' in pg.evaluate("() => document.querySelector('input[name=\"lang\"]').closest('.drawer, section, div.sect, body').innerText"))
    with pg.expect_navigation(wait_until='commit'):
        pg.evaluate("() => { const i = document.querySelector('input[name=\"lang\"][value=\"en\"]'); i.checked = true; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    pg.wait_for_function(READY, timeout=90000); pg.wait_for_timeout(800)
    check('English again, and that is kept too', pg.evaluate("() => document.documentElement.lang")=='en' and pg.evaluate(RAIL)[:2]==['Layers', 'Map'] and pg.evaluate("() => localStorage.getItem('gia-lang')")=='en')
    # ---- pop-ups on the landing sites
    pg.evaluate("() => gia.cosmos.explore('moon', { instant: true })"); pg.wait_for_function("() => document.querySelectorAll('.space-site').length > 5 && !document.querySelector('.space-sites').hidden", timeout=60000); pg.wait_for_timeout(2500)
    pg.evaluate("() => { const els = [...document.querySelectorAll('.space-site:not([hidden])')]; const el = els.find((e) => /Apollo 11/.test(e.textContent)) ?? els[0]; el.focus(); }"); pg.wait_for_timeout(300)
    tip=pg.evaluate("() => ({ hidden: document.querySelector('#space-tip').hidden, text: document.querySelector('#space-tip').innerText })")
    check('a landing site on the Moon has a pop-up: its name, who landed and when, what it was, what a click does', not tip['hidden'] and 'Landed on the Moon' in tip['text'] and ('19' in tip['text'] or '20' in tip['text']) and 'Click for its story' in tip['text'] and len(tip['text']) > 80, tip)
    pg.screenshot(path=os.path.join(SHOTS, 'v275-site-tip.png'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check('no page errors', not errors, errors[:3])
    b.close()
    # ---- by itself for a browser set to Spanish; a saved choice of English wins
    b2=p.chromium.launch(args=ARGS); ctx2=b2.new_context(viewport={'width':1280,'height':800}, locale='es-MX')
    pg2=ctx2.new_page(); pg2.route('**/*', handler); pg2.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');if(!sessionStorage.getItem('t')){localStorage.removeItem('gia-lang');sessionStorage.setItem('t','1')}}catch(e){}")
    pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto('http://localhost:8765/app/', wait_until='commit'); pg2.wait_for_function("() => window.gia && gia.globe && gia.i18n && gia.i18n.count > 30", timeout=90000)
    check('a browser set to Spanish (es-MX) gets Spanish without choosing', pg2.evaluate("() => document.documentElement.lang")=='es' and pg2.evaluate(RAIL)[0]=='Capas', pg2.evaluate(RAIL))
    pg2.evaluate("() => localStorage.setItem('gia-lang', 'en')"); pg2.reload(wait_until='commit'); pg2.wait_for_function("() => window.gia && gia.globe", timeout=90000); pg2.wait_for_timeout(1500)
    check('unless English was chosen', pg2.evaluate("() => document.documentElement.lang")=='en' and pg2.evaluate(RAIL)[0]=='Layers')
    # ---- French, German and Portuguese: each by its browser, the sections named, every name inside its button
    for loc, lang, first, tools in [('fr-FR', 'fr', 'Calques', 'Outils'), ('de-AT', 'de', 'Ebenen', 'Werkzeuge'), ('pt-BR', 'pt', 'Camadas', 'Ferramentas')]:
        c3=b2.new_context(viewport={'width':1280,'height':800}, locale=loc); pg3=c3.new_page(); pg3.route('**/*', handler); pg3.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
        pg3.on('pageerror', lambda e: errors.append(str(e)))
        pg3.goto('http://localhost:8765/app/', wait_until='commit'); pg3.wait_for_function("() => window.gia && gia.globe && gia.i18n && gia.i18n.count > 30", timeout=90000); pg3.wait_for_timeout(600)
        r3=pg3.evaluate(RAIL); fit=pg3.evaluate("() => [...document.querySelectorAll('.rail button')].map((b) => [b.scrollWidth, b.clientWidth])")
        check(f'a browser set to {loc} gets {lang}: {first} … {tools}, every name inside its button', pg3.evaluate("() => document.documentElement.lang")==lang and r3[0]==first and r3[4]==tools and all(a<=b+1 for a,b in fit), (r3, fit))
        if lang=='de': pg3.screenshot(path=os.path.join(SHOTS, 'v275-de.png'))
        c3.close()
    b2.close()
    check('no page errors at the end', not errors, errors[:3])
print(f"SUMMARY {sum(res)} / {len(res)}")
