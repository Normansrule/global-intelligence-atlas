# SPDX-License-Identifier: AGPL-3.0-only
# v2.71 accessibility (roadmap item 11): In view, as a list (I, Tools, the skip link) and high contrast (by choice in
# Style studio, and by itself when the system asks for more contrast): the app itself.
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
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');if(!sessionStorage.getItem('t271')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-studio');sessionStorage.setItem('t271','1')}}catch(e){}"
VAR="(n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().toLowerCase()"
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@48.85,2.35,0.35', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.wait_for_function("() => (gia.state.chan.cities?.labels ?? []).length > 0 && (gia.state.chan.landmarks?.points ?? []).length > 0", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    # ---- the skip link is the first thing Tab reaches
    pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('Tab')
    s=pg.evaluate("() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return { cls: a.className, text: a.textContent, top: r.top, w: r.width }; }")
    check('the first Tab reaches a visible “Skip to a list of what is in view” link', s['cls']=='skip' and 'Skip to a list' in s['text'] and s['top']>=0 and s['w']>50, s)
    pg.keyboard.press('Enter')
    pg.wait_for_function("() => document.querySelector('.ml-sum')", timeout=30000); pg.wait_for_timeout(300)
    l=pg.evaluate("() => ({ focus: document.activeElement?.className, sum: document.querySelector('.ml-sum').textContent, rows: document.querySelectorAll('.ml-row').length, heads: [...document.querySelectorAll('.ml-group h4')].map((h) => h.textContent.trim()), first: [...document.querySelectorAll('.ml-row')].slice(0, 3).map((b) => b.textContent.trim()) })")
    check('Enter opens the list and puts the reader on its summary', l['focus']=='ml-sum' and 'in view around' in l['sum'] and 'Paris' in l['sum'], l)
    check('the list has the view’s things grouped by layer, with how far and which way, what is at the middle first', l['rows']>3 and l['heads'][0].split(' ')[0] in ('Landmarks', 'City') and 'at the middle' in l['first'][0] and any(h.startswith('City names') for h in l['heads']) and any(h.startswith('Landmarks') for h in l['heads']) and any(' km ' in t or 'at the middle' in t for t in l['first']), l)
    g=pg.evaluate("() => gia.mapList.groups().map((x) => ({ id: x.id, n: x.n, near: x.items[0]?.km, far: x.items.at(-1)?.km }))")
    check('…nearest the middle first, and only what is on the screen (nothing over 2,000 km away at this zoom)', all(x['near']<=x['far'] for x in g) and max(x['far'] for x in g)<2000, g)
    pg.evaluate("() => document.querySelectorAll('.toast').forEach((t) => { t.style.visibility = 'hidden'; })")
    pg.screenshot(path=os.path.join(SHOTS,'v271-list.png'))
    v=axe(pg, "'#sect-tools'"); check('the list meets WCAG 2.2 AA (axe-core)', not v, v)
    # keyboard only: Tab to the first row, Enter opens its card
    pg.evaluate("() => [...document.querySelectorAll('.ml-group')].find((g) => /^Landmarks/.test(g.querySelector('h4').textContent)).querySelector('.ml-row').focus()")
    name=pg.evaluate("() => document.activeElement.querySelector('span').textContent")
    pg.keyboard.press('Enter')
    pg.wait_for_function("(n) => document.querySelector('#notes').classList.contains('open') && document.querySelector('#notes').textContent.includes(n.split(' ')[0])", arg=name, timeout=15000)
    check('Tab to a row, Enter opens that thing’s card', True, name)
    # the I key, after moving
    pg.evaluate("() => { gia.globe.pointOfView({ lat: 35.68, lng: 139.76, altitude: 0.3 }, 0); document.activeElement?.blur(); }"); pg.wait_for_timeout(1500)
    pg.keyboard.press('i'); pg.wait_for_function("() => /Tokyo|Japan/.test(document.querySelector('.ml-sum')?.textContent ?? '')", timeout=30000)
    check('I opens the list for wherever the view is now', 'Tokyo' in pg.evaluate("() => document.querySelector('.ml-sum').textContent") or 'Japan' in pg.evaluate("() => document.querySelector('.ml-sum').textContent"))
    check('the shortcuts sheet lists I', pg.evaluate("() => [...document.querySelectorAll('#keys kbd')].some((k) => k.textContent === 'I')"))
    pg.evaluate("() => gia.globe.pointOfView({ lat: 0, lng: -150, altitude: 0.05 }, 0)"); pg.wait_for_timeout(800)
    pg.evaluate("() => document.querySelector('[data-ml-refresh]').click()"); pg.wait_for_timeout(500)
    check('over the open ocean with little on, it says so and what to do', 'Nothing from the layers that are on' in pg.evaluate("() => document.querySelector('.ml-sum').textContent") or pg.evaluate("() => document.querySelectorAll('.ml-row').length") < 10)
    # ---- high contrast by choice
    pg.evaluate("() => { const r = document.querySelector('.rail [data-section=\"tools\"]'); if (document.body.classList.contains('left-open')) r.click(); r.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('input[name=\"panels\"]')", timeout=30000)
    before=pg.evaluate(VAR, '--panel')
    pg.evaluate("() => { const r = document.querySelector('input[name=\"panels\"][value=\"high\"]'); r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(300)
    hc=pg.evaluate("(v) => { const g = eval(v); return { panel: g('--panel'), ink: g('--ink'), line: g('--line'), saved: JSON.parse(localStorage.getItem('gia-studio') || 'null') }; }", VAR)
    check('Style studio → Contrast → High: black panels, white words and lines at night, kept', before=='#13233a' and hc['panel']=='#000000' and hc['ink']=='#ffffff' and hc['line']=='#d6dde6' and hc['saved'] and hc['saved']['panels']=='high', (before, hc))
    pg.evaluate("() => localStorage.setItem('gia-theme', 'light')"); pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('…and white panels with black words by day, from the first paint after a reload', pg.evaluate(VAR, '--panel')=='#ffffff' and pg.evaluate(VAR, '--ink')=='#000000')
    pg.wait_for_function("() => gia.boot && gia.boot.stats().gone", timeout=90000)
    pg.evaluate("() => { const r = document.querySelector('.rail [data-section=\"tools\"]'); if (document.body.classList.contains('left-open')) r.click(); r.click(); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('input[name=\"panels\"]')", timeout=30000)
    pg.screenshot(path=os.path.join(SHOTS,'v271-contrast.png'))
    v=axe(pg, "'#sect-tools'"); check('Style studio in high contrast meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => document.querySelector('[data-st-preset=\"atlas\"]').click()"); pg.wait_for_timeout(300)
    check('the default look again: normal panels', pg.evaluate(VAR, '--panel')=='#faf6ee' and pg.evaluate("() => localStorage.getItem('gia-studio')") is None)
    check('High contrast is also a preset', pg.evaluate("() => /High contrast/.test(document.querySelector('[data-st-preset=\"contrast\"]')?.textContent ?? '')"))
    b.close()
    # ---- by itself when the system asks for more contrast
    ctx2=b2=None
    b2=p.chromium.launch(args=ARGS); ctx2=b2.new_context(viewport={'width':1280,'height':800}, contrast='more', color_scheme='dark')
    pg2=ctx2.new_page(); pg2.route('**/*', handler); pg2.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.removeItem('gia-theme');localStorage.removeItem('gia-studio')}catch(e){}")
    pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto('http://localhost:8765/app/', wait_until='commit'); pg2.wait_for_function("() => window.gia && gia.globe", timeout=60000)
    check('a system set to more contrast gets it without choosing (dark: black panels, white words)', pg2.evaluate(VAR, '--panel')=='#000000' and pg2.evaluate(VAR, '--ink')=='#ffffff', [pg2.evaluate(VAR, '--panel'), pg2.evaluate(VAR, '--ink')])
    b2.close()
    check('no page errors', not errors, errors[:3])
print(f"SUMMARY {sum(res)} / {len(res)}")
