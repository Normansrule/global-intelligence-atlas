# SPDX-License-Identifier: AGPL-3.0-only
# v2.77 languages, third step (roadmap item 11): text the atlas builds round a number ("13 layers", "3 h ago",
# "120 km from the view") in Spanish, French, German and Portuguese, the numbers kept. The app itself.
import sys, os, re
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
TEXT="() => document.body.innerText"
def page(b, loc, lang):
    ctx=b.new_context(viewport={'width':1440,'height':900}, locale=loc); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('global-intelligence-atlas-section','layers');localStorage.setItem('gia-lang','%s')}catch(e){}" % lang)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone && gia.i18n && gia.i18n.count > 50", timeout=90000); pg.wait_for_timeout(5000)
    return ctx, pg
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx, pg = page(b, 'es-ES', 'es')
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    t=pg.evaluate(TEXT)
    check('the layer count in Spanish ("13 capas"), not "13 layers"', re.search(r'\b\d+ capas\b', t) and not re.search(r'\b\d+ layers\b', t), re.findall(r'.{0,20}\b\d+ (?:layers|capas)\b', t)[:3])
    pg.click('.rail [data-section="live"]'); pg.wait_for_timeout(2500)
    ji=pg.evaluate("() => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && / · /.test(e.textContent) && /\\d+ (h|min|d) ago|hace \\d+ (h|min|d)/.test(e.textContent)).map((e) => e.textContent.trim()).slice(0, 6)")
    check('"Just in": "Terremoto · hace 3 h · a 120 km de la vista", the numbers as they were', ji and all(re.search(r'hace \d+ (h|min|d)', x) and 'ago' not in x and 'from the view' not in x for x in ji) and any(x.startswith('Terremoto · ') for x in ji), ji)
    left=re.findall(r'[^\n]{0,30}\b\d+ (?:h|min) ago\b[^\n]{0,20}', pg.evaluate(TEXT))
    check('no "… h ago" or "… min ago" left anywhere on the page', not left, left[:4])
    pg.screenshot(path=os.path.join(SHOTS, 'v277-es.png'))
    ctx.close()
    for loc, lang, want, word in [('fr-FR', 'fr', r'\b\d+ calques\b', r'il y a \d+'), ('de-DE', 'de', r'\b\d+ Ebenen\b', r'vor \d+'), ('pt-BR', 'pt', r'\b\d+ camadas\b', r'há \d+')]:
        c2, p2 = page(b, loc, lang); t2=p2.evaluate(TEXT)
        check(f'{lang}: the layer count and "… ago" in {lang}', re.search(want, t2) and re.search(word, t2) and not re.search(r'\b\d+ (?:h|min) ago\b', t2), (re.findall(r'.{0,15}\b\d+ \w+\b', t2)[:4]))
        c2.close()
    c3, p3 = page(b, 'en-GB', 'en') if False else (None, None)
    ctx=b.new_context(viewport={'width':1440,'height':900}, locale='en-GB'); p3=ctx.new_page(); p3.route('**/*', handler)
    p3.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-lang','en')}catch(e){}")
    p3.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit'); p3.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); p3.wait_for_timeout(4000)
    check('English is untouched ("13 layers", "3 h ago")', re.search(r'\b\d+ layers\b', p3.evaluate(TEXT)) and re.search(r'\b\d+ (?:h|min|d) ago\b|just now', p3.evaluate(TEXT)))
    ctx.close(); b.close()
    check('no page errors', not errors, errors[:3])
print(f"SUMMARY {sum(res)} / {len(res)}")
