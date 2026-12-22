# SPDX-License-Identifier: AGPL-3.0-only
# v2.68 "Where was this?" gives a radius you can defend: "within N km of …" on 80 % of the clues' weight, a dashed
# circle of that size on the globe, and each clue listed for or against the answer with how many countries it leaves.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');localStorage.setItem('gia-theme','dark')}catch(e){}"
errors=[]
ST="async () => { const m = await import('/app/js/wherewas.js'); const r = m.whereWas.state.radius; const c = gia.state.tool.paths.filter((p) => p.color === '#5fe3ff'); return { r: r && { km: r.km, at: r.at, wide: r.wide, around: r.around, ev: r.ev }, circle: c.length, pts: c[0]?.pts?.length ?? 0, first: c[0]?.pts?.[0] ?? null, text: document.querySelector('#ww-out .ww-radius')?.innerText ?? '' }; }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1440,'height':900}); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@20,0,2.4&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1500)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    pg.evaluate("() => document.querySelector('.rail [data-section=\"intel\"]').click()"); pg.wait_for_function("() => document.querySelector('[data-intel-tab=\"tools\"]')", timeout=20000); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('[data-intel-tab=\"tools\"]')?.click()"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.querySelector('[data-intel-tool=\"where\"]')?.click()")
    pg.wait_for_function("() => document.querySelector('#ww-form')", timeout=30000); pg.wait_for_timeout(300)
    # ---- Japan: left-hand traffic + Japanese writing + a UTC+9 camera clock
    pg.select_option('#ww-form [name=drive]', 'L'); pg.fill('#ww-form [name=text]', '東京タワー 出口'); pg.fill('#ww-form [name=tz]', '9'); pg.wait_for_timeout(1200)
    s=pg.evaluate(ST)
    check('strong clues give a radius: within a few hundred km of the middle of Japan', s['r'] and not s['r']['wide'] and 200 < s['r']['km'] < 400 and s['r']['around']=='Japan' and 'of the middle of Japan' in s['text'] and '80 %' in s['text'], s)
    check('…drawn on the globe as a dashed circle of that radius round that point', s['circle']==1 and s['pts']>100 and abs(pg.evaluate(f"async () => {{ const m = await import('/app/js/wheremath.js'); return m.gcKm({s['r']['at']}, [{s['first'][0]}, {s['first'][1]}]); }}") - s['r']['km']) < 2, s)
    ev={e['clue']:e for e in s['r']['ev']}
    check('…with the evidence: each clue, what it says and how many countries it leaves (writing: Kana, 1 country)', ev.get('script',{}).get('fits')==1 and ev['drive']['value']=='traffic on the left' and ev['tz']['value']=='UTC+9' and all(e['agrees'] for e in ev.values()) and '✓' in s['text'] and 'fits 1 of' in s['text'], ev)
    check('the clock lines are still drawn beside the circle', pg.evaluate("() => gia.state.tool.paths.filter((q) => q.color === '#ff8a65').length")==2)
    pg.evaluate("() => document.querySelector('.ww-radius')?.scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(SHOTS,'v268-radius.png'))
    # ---- a clue against the answer is shown as against
    pg.select_option('#ww-form [name=lang]', 'es'); pg.wait_for_timeout(1000)
    s=pg.evaluate(ST)
    ag=[e for e in s['r']['ev'] if not e['agrees']]
    check('a clue that does not fit the answer is listed against it (✗), not hidden', len(ag)==1 and ag[0]['clue']=='lang' and '✗' in s['text'] and 'does not fit the answer' in s['text'], s['r']['ev'])
    # ---- one weak clue: too wide to be a place, and no circle
    pg.select_option('#ww-form [name=lang]', ''); pg.select_option('#ww-form [name=drive]', ''); pg.fill('#ww-form [name=text]', ''); pg.fill('#ww-form [name=tz]', ''); pg.select_option('#ww-form [name=hz]', '50'); pg.wait_for_timeout(1200)
    s=pg.evaluate(ST)
    check('one weak clue (50 Hz hum) is not narrowed to one region: it says so and draws no circle', s['r'] and s['r']['wide'] and 'Not yet narrowed' in s['text'] and s['circle']==0, s)
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
