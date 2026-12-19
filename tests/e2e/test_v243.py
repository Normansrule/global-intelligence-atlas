# SPDX-License-Identifier: AGPL-3.0-only
# v2.43, after God's Eye View: the Analyst (analyst.js) answers plain questions from what is loaded, with a ranked list
# you can click; Dams (dams.js) from Wikidata, each card led by the dam's own Commons photograph.
import sys, os, hashlib
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.70');localStorage.setItem('gia-theme','%s')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
def shot(pg, name): pg.screenshot(path=os.path.join(SHOTS, name))
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    for theme in ['dark', 'light']:
        ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % theme)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto('http://localhost:8765/app/#@50,0,1.4&l=sun,borders,aircraft', wait_until='commit')
        pg.wait_for_function("() => window.gia && gia.analyst && gia.analyst() && gia.state.chan?.aircraft && gia.state.data.aircraft?.ac?.length", timeout=60000); pg.wait_for_timeout(2500)
        if theme == 'dark':
            check('version 2.70', pg.evaluate("() => gia.VERSION")=='2.70')
            # ------------------------------------------------------------ the Analyst, from the key
            pg.evaluate("() => document.activeElement?.blur()"); pg.keyboard.press('a'); pg.wait_for_timeout(500)
            check('A opens the Analyst with the question box focused and examples', pg.evaluate("() => document.activeElement?.id === 'an-q' && document.querySelectorAll('.an-ex .chip-q').length >= 5"))
            pg.fill('#an-q', 'Fastest planes in view'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
            a=pg.evaluate("() => ({ text: document.querySelector('.an-answer')?.textContent ?? '', n: document.querySelectorAll('.an-list li').length, last: gia.analyst().last() })")
            top=a['last'] and a['last']['a']['top']
            speeds=[r['value'] for r in (top or [])]
            check('it answers in a sentence with a count and the fastest plane', a['text'].startswith(f"{a['last']['a']['total']:,} planes in view") and 'The fastest is' in a['text'] and 'km/h' in a['text'], a['text'])
            check('and a ranked list, fastest first, every one in view', a['n'] >= 2 and speeds == sorted(speeds, reverse=True) and all(r['dist'] <= pg.evaluate("() => gia.view().radiusKm") for r in top), (a['n'], speeds))
            shot(pg, 'v243-analyst.png')
            pg.evaluate("() => document.querySelector('[data-an-open=\"0\"]').click()"); pg.wait_for_timeout(1500)
            check('one click opens that plane', pg.evaluate("() => (gia.flightState.selected ?? gia.state.selected?.d?.id) === gia.analyst().last().a.top[0].ref.d.id"), pg.evaluate("() => [gia.flightState.selected, gia.analyst().last().a.top[0].ref.d.id]"))
            v=axe(pg, "'#sect-tools'"); check('the Analyst meets WCAG 2.2 AA (axe-core)', not v, v)
            # ------------------------------------------------------------ a layer that is off: the answer offers to turn it on
            pg.evaluate("() => gia.analyst().ask('Tallest dams in view')"); pg.wait_for_timeout(300)
            check('a question about a layer that is off offers to turn it on', pg.evaluate("() => !!document.querySelector('[data-an-on=\"dams\"]')"))
            pg.evaluate("() => gia.globe.pointOfView({ lat: 30.6, lng: 111.0, altitude: 0.1 }, 0)"); pg.wait_for_function("() => Math.abs(gia.state.pov.lat - 30.6) < 0.5 && Math.abs(gia.state.pov.lng - 111) < 0.5", timeout=15000); pg.wait_for_timeout(300)
            pg.evaluate("() => document.querySelector('[data-an-on=\"dams\"]').click()")
            pg.wait_for_function("() => gia.analyst().last()?.p.subject === 'dams'", timeout=30000); pg.wait_for_timeout(300)
            d=pg.evaluate("() => ({ text: document.querySelector('.an-answer')?.textContent ?? '', names: gia.analyst().last().a.top.map((r) => r.name) })")
            check('then answers: the tallest dam in view first, in metres', d['names'][:3] == ['Three Gorges Dam', 'Geheyan Dam', 'Gezhouba Dam'] and 'The highest is Three Gorges Dam, 181 m' in d['text'], d)
            w=pg.evaluate("() => { gia.analyst().ask('tallest dams worldwide'); return gia.analyst().last().a.top[0].name; }")
            check('worldwide reaches past the view', w == 'Jinping-I Dam', w)
            # ------------------------------------------------------------ Dams: the layer and the card
            ds=pg.evaluate("() => (gia.state.data.dams ?? []).map((d) => d.name)")
            check('Dams load from Wikidata, tallest first', ds[:2] == ['Jinping-I Dam', 'Hoover Dam'] and len(ds) == 5, ds)
            pg.evaluate("() => { const d = gia.state.data.dams.find((x) => x.name === 'Three Gorges Dam'); gia.select({ layer: 'dams', d }); }"); pg.wait_for_timeout(2500)
            card=pg.evaluate("() => ({ photo: document.querySelector('#sel-photo')?.textContent ?? '', text: document.querySelector('#notes')?.textContent ?? '' })")
            check('a dam card leads with its own photograph, credited', 'This dam · A. Photographer' in card['photo'], card['photo'])
            check('with its height in words, rank, river, year and hydro capacity', all(k in card['text'] for k in ['181 m (taller than the Great Pyramid)', '3 of 5', 'Yangtze', '2003', '22,500 MW']), card['text'][:400])
            shot(pg, 'v243-dam.png')
            v=axe(pg, "'#notes'"); check('the dam card meets WCAG 2.2 AA (axe-core)', not v, v)
            pg.evaluate("() => gia.closeNotes?.()")
            # ------------------------------------------------------------ from the Tools menu and What's new
            pg.evaluate("() => document.querySelector('#drawer-close')?.click()"); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('.rail [data-section=\"tools\"]').click()"); pg.wait_for_timeout(500)
            check('the Tools menu has the Analyst, and it opens from there', pg.evaluate("() => { const b = document.querySelector('[data-gev-analyst]'); if (!b) return false; b.click(); return !!document.querySelector('#an-q'); }"))
        else:
            pg.evaluate("() => document.querySelector('[data-gev-analyst]') ? document.querySelector('[data-gev-analyst]').click() : gia.analyst().panel()"); pg.wait_for_timeout(400)
            pg.evaluate("() => gia.analyst().ask('How many planes within 2000 km?')"); pg.wait_for_timeout(400)
            t=pg.evaluate("() => document.querySelector('.an-answer')?.textContent ?? ''")
            check('a count within a distance, nearest first (light theme)', 'within 2,000 km of the middle of the view' in t and 'The nearest is' in t, t)
            shot(pg, 'v243-analyst-light.png')
            v=axe(pg, "'#sect-tools'"); check('the Analyst meets WCAG 2.2 AA in the light theme too', not v, v)
            check('a question it cannot read says what it can count', pg.evaluate("() => { gia.analyst().ask('what is the meaning of life'); return /I can count and rank/.test(document.querySelector('#an-out').textContent); }"))
        ctx.close()
    check('no errors on the page', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
