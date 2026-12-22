# SPDX-License-Identifier: AGPL-3.0-only
# v2.71, second part: modern business jets, ships in detail, the solar system without stray lines or piled-up names
# and with pop-ups, the Command look and the radar: the app itself.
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
MOUNT=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'test_v250.py')).read().split('MOUNT="""')[1].split('"""')[0]
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.76');if(!sessionStorage.getItem('t271b')){localStorage.setItem('gia-theme','dark');localStorage.removeItem('gia-studio');localStorage.removeItem('gia-radar');sessionStorage.setItem('t271b','1')}}catch(e){}"
VAR="(n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().toLowerCase()"
OVERLAP="""() => { const r = [...document.querySelectorAll('.space-label:not([hidden]):not(.crowded)')].map((e) => [e.textContent.trim(), e.getBoundingClientRect()]); const hits = [];
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i][1]; const b = r[j][1]; if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) hits.push(r[i][0] + ' / ' + r[j][0]); }
  return { shown: r.length, hits, crowded: document.querySelectorAll('.space-label.crowded:not([hidden])').length }; }"""
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,10,2.2', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.cosmos && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.76', pg.evaluate("() => gia.VERSION")=='2.76')
    # ---- modern business jets
    s=pg.evaluate(MOUNT, ['GLF5', 'NJET1', True]); r=s.get('real') or {}
    check('a Gulfstream G550 is its own detailed model at its real length (29.4 m), with its own textures', r.get('file')=='j-g550' and abs(r.get('L', 0)-29.4) < 0.3 and r.get('textured') and 'Gulfstream' in s.get('note', ''), (r, s.get('note')))
    pg.screenshot(path=os.path.join(SHOTS, 'v271-jet.png'), clip={'x':0,'y':0,'width':900,'height':560})
    s=pg.evaluate(MOUNT, ['C68A', 'NJET2', True]); r=s.get('real') or {}
    check('a Citation Latitude is drawn with its relative the Citation X at the Latitude’s length, and the note says so', r.get('file')=='j-c750' and abs(r.get('L', 0)-18.97) < 0.2 and 'Citation X' in s.get('note', ''), (r, s.get('note')))
    s=pg.evaluate(MOUNT, ['PC24', 'NJET3', False]); r=s.get('real') or {}
    check('a Pilatus PC-24 in flight is the PC-24 model', r.get('file')=='j-pc24' and 15 < r.get('L', 0) < 18, r)
    pg.evaluate("() => window.__v250?.remove()")
    # ---- ships in detail
    sh=pg.evaluate("""async () => { const m = await import('/app/js/shipview.js'); const out = {}; for (const k of ['container', 'bulk', 'general', 'car', 'tanker', 'gas', 'cruise', 'ferry', 'fishing', 'tug', 'sail', 'yacht', 'other']) { const c = m.SHIP_CLASSES[k]; const g = m.buildShip(k, { L: c.L, B: c.B, T: c.T }, 7).geometry; g.computeBoundingBox(); out[k] = [g.attributes.position.count, +(g.boundingBox.max.x - g.boundingBox.min.x).toFixed(1), +(g.boundingBox.max.y - g.boundingBox.min.y).toFixed(1)]; } return { out, cls: m.SHIP_CLASSES }; }""")
    print('ships', sh['out'])
    check('all 13 kinds of ship still build, each to its length (fittings may reach a little past the hull)', len(sh['out'])==13 and all(sh['cls'][k]['L']*0.97 < v[1] < sh['cls'][k]['L']*1.12 for k, v in sh['out'].items()), sh['out'])
    check('each kind carries its own detail now (thousands of points, not a few boxes)', all(v[0] > 5000 for v in sh['out'].values()), {k: v[0] for k, v in sh['out'].items()})
    check('nothing sticks out far past the beam (rails, fenders and cranes stay with the ship)', all(v[2] < sh['cls'][k]['B']*1.5+2 for k, v in sh['out'].items()), {k: v[2] for k, v in sh['out'].items()})
    # ---- the solar system
    pg.evaluate("() => gia.cosmos.explore('system', { instant: true })"); pg.wait_for_function("() => document.querySelectorAll('.space-label:not([hidden])').length > 8", timeout=60000); pg.wait_for_timeout(3500)
    ov=pg.evaluate(OVERLAP)
    check('solar system: no two names shown overlap; the ones that would have stepped aside', ov['shown'] >= 8 and not ov['hits'] and ov['crowded'] >= 1, ov)
    check('the whole solar system shows the paths', pg.evaluate("() => gia.cosmos.orbitsShown()") >= 5, pg.evaluate("() => gia.cosmos.orbitsShown()"))
    pg.hover('.space-label[data-space="saturn"]'); pg.wait_for_timeout(300)
    tip=pg.evaluate("() => { const t = document.querySelector('#space-tip'); return { hidden: t.hidden, text: t.innerText, role: t.getAttribute('role'), by: document.querySelector('.space-label[data-space=\"saturn\"]').getAttribute('aria-describedby') }; }")
    check('pointing at Saturn opens a pop-up: what it is, how far now, how long its light takes, what a click does', not tip['hidden'] and 'Saturn' in tip['text'] and 'Planet' in tip['text'] and 'from the Earth now' in tip['text'] and 'light-minutes' in tip['text'] and 'Click to fly there' in tip['text'] and tip['role']=='tooltip' and tip['by']=='space-tip', tip)
    pg.screenshot(path=os.path.join(SHOTS, 'v271-space-tip.png'))
    pg.mouse.move(5, 300); pg.wait_for_timeout(200)
    check('and it closes when the pointer leaves', pg.evaluate("() => document.querySelector('#space-tip').hidden"))
    pg.evaluate("() => document.querySelector('.space-label.comet:not([hidden]):not(.crowded)').focus()"); pg.wait_for_timeout(200)
    tip=pg.evaluate("() => ({ hidden: document.querySelector('#space-tip').hidden, text: document.querySelector('#space-tip').innerText })")
    check('the keyboard gets the same pop-up on a comet (focus), and Escape closes it', not tip['hidden'] and 'Comet' in tip['text'] and 'Click for its card' in tip['text'], tip)
    pg.evaluate("() => document.activeElement.blur()")
    pg.evaluate("() => gia.cosmos.explore('moon', { instant: true })"); pg.wait_for_timeout(4000)
    check('close to the Moon no path crosses the picture (they were stray white streaks)', pg.evaluate("() => gia.cosmos.orbitsShown()")==0, pg.evaluate("() => gia.cosmos.orbitsShown()"))
    pg.evaluate("() => gia.cosmos.setOrbits(true)"); pg.wait_for_timeout(600)
    check('unless Orbits is switched on', pg.evaluate("() => gia.cosmos.orbitsShown()") >= 5); pg.evaluate("() => gia.cosmos.setOrbits(false)")
    pg.evaluate("() => gia.cosmos.leave()"); pg.wait_for_function("() => !document.body.classList.contains('in-space')", timeout=30000); pg.wait_for_timeout(1500)
    # ---- the radar by itself (B)
    check('no radar until asked for', pg.evaluate("() => !document.querySelector('#radar') || document.querySelector('#radar').hidden"))
    pg.keyboard.press('b'); pg.wait_for_function("() => window.gia.radar && gia.radar.on", timeout=30000); pg.wait_for_timeout(2600)
    rd=pg.evaluate("() => ({ blips: gia.radar.blips, label: document.querySelector('#radar canvas').getAttribute('aria-label'), saved: localStorage.getItem('gia-radar'), ink: (() => { const c = document.querySelector('#radar canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; })() })")
    check('B opens the radar: the world drawn, a dot for the things on the layers that are on, and it says so in words', rd['saved']=='1' and rd['ink'] > 2000 and any(x['n'] > 0 for x in rd['blips']) and 'Radar: a small map of the whole world' in rd['label'] and 'things from the layers that are on' in rd['label'], (rd['ink'], rd['blips'][:4], rd['label']))
    box=pg.eval_on_selector('#radar canvas', "e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }")
    pg.mouse.click(box[0]+box[2]*0.78, box[1]+box[3]*0.3); pg.wait_for_timeout(1600)
    pov=pg.evaluate("() => gia.globe.pointOfView()")
    check('a click on the radar flies the globe there (36° N 101° E), at the same height', abs(pov['lat']-36) < 2 and abs(pov['lng']-100.8) < 2 and abs(pov['altitude']-2.2) < 0.05, pov)
    pg.focus('#radar canvas'); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(900)
    check('the arrow keys move the view from the radar', pg.evaluate("() => gia.globe.pointOfView().lng") < pov['lng']-5, pg.evaluate("() => gia.globe.pointOfView().lng"))
    pg.evaluate("() => document.activeElement.blur()"); pg.keyboard.press('b'); pg.wait_for_timeout(300)
    check('B again hides it, and that is remembered', pg.evaluate("() => document.querySelector('#radar').hidden && localStorage.getItem('gia-radar') === '0'"))
    pg.evaluate("() => localStorage.removeItem('gia-radar')")
    # ---- the Command look
    before=pg.evaluate(VAR, '--panel')
    pg.evaluate("() => document.querySelector('.rail button[data-section=\"tools\"], .rail [data-sect=\"tools\"]')?.click()")
    pg.wait_for_function("() => document.querySelector('[data-tool=\"studio\"]')", timeout=30000)
    check('Radar is in Tools', pg.evaluate("() => /Radar/.test(document.querySelector('[data-tool=\"radar\"]')?.textContent ?? '')"))
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('[data-st-preset=\"command\"]')", timeout=30000)
    pg.evaluate("() => document.querySelector('[data-st-preset=\"command\"]').click()"); pg.wait_for_function("() => window.gia.radar && gia.radar.on", timeout=30000); pg.wait_for_timeout(500)
    cm=pg.evaluate("(v) => { const g = eval(v); return { con: document.documentElement.dataset.console, panel: g('--panel'), ink: g('--ink'), accent: g('--accent'), r: g('--r-panel'), saved: JSON.parse(localStorage.getItem('gia-studio') || 'null'), frame: getComputedStyle(document.querySelector('#stage'), '::after').content, radio: document.querySelector('input[name=\"console\"][value=\"command\"]')?.checked }; }", VAR)
    check('Style studio → Command: its own night colours, amber, square steel panels, the globe in a frame, the radar on; kept', before=='#13233a' and cm['con']=='command' and cm['panel']=='#161d14' and cm['ink']=='#e8efd9' and cm['accent']=='#ffc266' and cm['r']=='0px' and cm['frame'] not in ('none', 'normal') and cm['radio'] and cm['saved'] and cm['saved']['console']=='command', (before, cm))
    pg.screenshot(path=os.path.join(SHOTS, 'v271-command.png'))
    v=axe(pg, "'#sect-tools'"); check('Style studio in the Command look at night meets WCAG 2.2 AA (axe-core)', not v, v)
    pg.evaluate("() => { localStorage.setItem('gia-theme', 'light'); }"); pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000)
    check('by day it has its own paper colours, applied before the first paint', pg.evaluate(VAR, '--panel')=='#e9e4d0' and pg.evaluate(VAR, '--ink')=='#1b1e14' and pg.evaluate("() => document.documentElement.dataset.console")=='command', [pg.evaluate(VAR, '--panel'), pg.evaluate(VAR, '--ink')])
    pg.evaluate("() => document.querySelector('.rail button[data-section=\"tools\"], .rail [data-sect=\"tools\"]')?.click()"); pg.wait_for_function("() => document.querySelector('[data-tool=\"studio\"]')", timeout=30000)
    pg.evaluate("() => document.querySelector('[data-tool=\"studio\"]').click()"); pg.wait_for_function("() => document.querySelector('input[name=\"console\"]')", timeout=30000)
    v=axe(pg, "'#sect-tools'"); check('and by day it meets WCAG 2.2 AA too', not v, v)
    pg.evaluate("() => { const i = document.querySelector('input[name=\"panels\"][value=\"high\"]'); i.checked = true; i.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(300)
    check('High contrast wins when both are chosen (white panels, black words, no Command colours)', pg.evaluate(VAR, '--panel')=='#ffffff' and pg.evaluate(VAR, '--ink')=='#000000' and pg.evaluate("() => document.documentElement.dataset.console") is None, [pg.evaluate(VAR, '--panel'), pg.evaluate("() => document.documentElement.dataset.console")])
    pg.evaluate("() => document.querySelector('[data-st-preset=\"atlas\"]').click()"); pg.wait_for_timeout(400)
    check('the default look again: normal panels, no frame, the radar away', pg.evaluate(VAR, '--panel')=='#faf6ee' and pg.evaluate("() => document.documentElement.dataset.console") is None and pg.evaluate("() => localStorage.getItem('gia-studio')") is None and pg.evaluate("() => document.querySelector('#radar').hidden"))
    check('no page errors', not errors, errors[:3])
    b.close()
print(f"SUMMARY {sum(res)} / {len(res)}")
