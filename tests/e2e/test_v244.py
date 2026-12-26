# SPDX-License-Identifier: AGPL-3.0-only
# v2.44, after God's Eye View: Shipwrecks (shipwrecks.js) from Wikidata, each card led by a photograph of the ship;
# the Analyst (analyst.js) asks for the oldest, newest and deadliest, and follows up on its last answer.
import sys, os, hashlib
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','%s')}catch(e){}"
AXE_PATHS=[os.environ.get('AXE_JS', ''), '/tmp/axe/node_modules/axe-core/axe.min.js', '/tmp/claude-0/axe/node_modules/axe-core/axe.min.js']
AXE_SHA='b511cd9dec01c76f4b2ad1723b66b6db37d4c2eb4ed199076e1829d9ee7b75e3'
AXE=next((open(p).read() for p in AXE_PATHS if p and os.path.exists(p)), None)
AXE_OK = AXE and hashlib.sha256(AXE.encode()).hexdigest()==AXE_SHA
def axe(pg, ctx):
    if not AXE_OK: return ['axe-core missing']
    # v2.68: wait for the v2.66 motion (a drawer row fading in) to finish, so axe reads the final colours, not a frame
    # half-way through a fade, which a busy test machine can leave on screen for a moment
    try: pg.wait_for_function("(sel) => { const r = document.querySelector(sel); return !r || ![r, ...r.querySelectorAll('*')].some((e) => (e.style.opacity !== '' && e.style.opacity !== '1') || /translate|scale/.test(e.style.transform)); }", arg=ctx.strip("'"), timeout=4000)
    except Exception: pass
    pg.evaluate(AXE)
    return pg.evaluate("async () => (await axe.run(%s, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }, resultTypes: ['violations'] })).violations.map((v) => v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))" % ctx)
def shot(pg, name): pg.screenshot(path=os.path.join(SHOTS, name))
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    for theme in ['dark', 'light']:
        ctx=b.new_context(viewport={'width':1440,'height':900}, bypass_csp=True); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT % theme)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto('http://localhost:8765/app/#@45,-30,1.8&l=sun,borders', wait_until='commit')
        pg.wait_for_function("() => window.gia && gia.analyst && gia.analyst()", timeout=60000); pg.wait_for_timeout(1500)
        pg.evaluate("() => gia.toggleLayer('shipwrecks', true)")
        pg.wait_for_function("() => (gia.state.data.shipwrecks?.length ?? 0) > 0 && gia.state.chan?.shipwrecks", timeout=30000); pg.wait_for_timeout(800)
        if theme == 'dark':
            check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
            ds=pg.evaluate("() => gia.state.data.shipwrecks.map((d) => [d.name, d.year, d.deaths])")
            check('Shipwrecks load from Wikidata, one per wreck, the most lives lost first', [d[0] for d in ds] == ['Titanic', 'Lusitania', 'Mary Rose', 'SS Edmund Fitzgerald', 'Kyrenia ship'] and ds[0][2] == 1517 and ds[2][1] == 1545 and ds[4][1] == -300, ds)
            pts=pg.evaluate("() => gia.state.chan.shipwrecks.points.map((x) => x.label)")
            check('zoomed out, the wrecks with a photo or 100 or more dead show', sorted(pts) == ['Lusitania', 'Mary Rose', 'Titanic'], pts)
            pg.evaluate("() => { const d = gia.state.data.shipwrecks[0]; gia.select({ layer: 'shipwrecks', d }); }")
            try: pg.wait_for_function("() => /This ship · A\\. Photographer/.test(document.querySelector('#sel-photo')?.textContent ?? '')", timeout=12000)
            except Exception: pass
            card=pg.evaluate("() => ({ photo: document.querySelector('#sel-photo')?.textContent ?? '', text: document.querySelector('#notes')?.textContent ?? '' })")
            check('a wreck card leads with a photograph of the ship, credited', 'This ship · A. Photographer' in card['photo'], card['photo'])
            check('with when it was lost and how long ago, lives lost, depth, year built and flag', all(k in card['text'] for k in ['1912 (', 'years ago)', '1,517', '3,800 m', '1911', 'United Kingdom']), card['text'][:400])
            shot(pg, 'v244-wreck.png')
            v=axe(pg, "'#notes'"); check('the wreck card meets WCAG 2.2 AA (axe-core)', not v, v)
            pg.evaluate("() => gia.closeNotes?.()")
            # ------------------------------------------------------------ the Analyst: oldest, deadliest, and a follow-up
            pg.evaluate("() => gia.analyst().ask('Oldest shipwrecks worldwide')"); pg.wait_for_timeout(300)
            t=pg.evaluate("() => document.querySelector('.an-answer')?.textContent ?? ''")
            check('oldest: a year, BC kept', t == '5 shipwrecks loaded worldwide. The oldest is Kyrenia ship, 300 BC.', t)
            pg.evaluate("() => gia.analyst().ask('Deadliest shipwrecks worldwide')"); pg.wait_for_timeout(300)
            t=pg.evaluate("() => document.querySelector('.an-answer')?.textContent ?? ''")
            rows=pg.evaluate("() => [...document.querySelectorAll('.an-list li small')].map((x) => x.textContent)")
            check('deadliest: lives lost, ranked', 'The deadliest is Titanic, 1,517 lives lost.' in t and rows[0].startswith('1,517 lives lost') and len(rows) == 4, (t, rows))
            pg.evaluate("() => gia.globe.pointOfView({ lat: 50.5, lng: -3, altitude: 0.3 }, 0)"); pg.wait_for_function("() => Math.abs(gia.state.pov.lat - 50.5) < 0.5 && Math.abs(gia.state.pov.lng + 3) < 0.5", timeout=15000); pg.wait_for_timeout(300)
            pg.fill('#an-q', 'Which of those is closest?'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
            t=pg.evaluate("() => document.querySelector('.an-answer')?.textContent ?? ''")
            check('"which of those is closest?" asks again of the last answer', t.startswith('4 shipwrecks in the last answer. The nearest is Mary Rose'), t)
            shot(pg, 'v244-analyst.png')
            v=axe(pg, "'#sect-tools'"); check('the Analyst meets WCAG 2.2 AA (axe-core)', not v, v)
        else:
            pg.evaluate("() => gia.analyst().ask('newest shipwrecks worldwide')"); pg.wait_for_timeout(300)
            t=pg.evaluate("() => document.querySelector('.an-answer')?.textContent ?? ''")
            check('newest (light theme)', 'The newest is SS Edmund Fitzgerald, 1975.' in t, t)
            v=axe(pg, "'#sect-tools'"); check('the Analyst meets WCAG 2.2 AA in the light theme too', not v, v)
            pg.evaluate("() => { const d = gia.state.data.shipwrecks.find((x) => x.name === 'Kyrenia ship'); gia.select({ layer: 'shipwrecks', d }); }"); pg.wait_for_timeout(1500)
            check('an ancient wreck reads in BC', '300 BC' in pg.evaluate("() => document.querySelector('#notes')?.textContent ?? ''"))
            v=axe(pg, "'#notes'"); check('the wreck card meets WCAG 2.2 AA in the light theme too', not v, v)
            shot(pg, 'v244-wreck-light.png')
        ctx.close()
    check('no errors on the page', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
