# SPDX-License-Identifier: AGPL-3.0-only
# v2.60: "Where was this?" easier to start and sharper (a drop zone on the home page that hands the file to the globe,
# drop or paste a photo or recording anywhere on the globe, W, ?where= links, the photo AI looking for the clues a
# person would: the side of the road, writing on signs, snow, palms, desert, and snow with the camera's month giving
# the hemisphere; percentages on the pins; an "every file" switch), ships under way (Kelvin wake, roll and pitch),
# and real building and roof colours from OpenStreetMap. Runs with the page's own security policy in force.
import sys, os, json, importlib.util
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"

spec = importlib.util.spec_from_file_location('fwe', os.path.join(ROOT, 'tools', 'fetch-where-examples.py')); fwe = importlib.util.module_from_spec(spec); spec.loader.exec_module(fwe)
PIC = fwe.strip_app_segments(open(os.path.join(ROOT, 'site', 'docs-media', 'download.jpg'), 'rb').read())
LISBON = PIC[:2] + fwe.gps_exif(38.714418, -9.128485) + PIC[2:]
EX = json.load(open(os.path.join(ROOT, 'site', 'app', 'data', 'where-examples.json'), encoding='utf-8'))['examples']
def examples_route(route):
    name = route.request.url.split('/app/examples/where/')[1].split('?')[0]
    if not any(e['file'] == name for e in EX): return route.fulfill(status=404, body='')
    return route.fulfill(status=200, body=LISBON if name.startswith('lisbon') else PIC, headers={'Content-Type': 'image/jpeg'})
TMP = os.path.join(SHOTS, 'v260-files'); os.makedirs(TMP, exist_ok=True)
PHOTO = os.path.join(TMP, 'street.jpg'); open(PHOTO, 'wb').write(PIC)

STAND_IN = """window.__giaWhereAI = {
  MODELS: {}, photoModel: async () => ({ name: 'Stand-in', mb: 1, licence: 'test' }),
  photo: async (blob, names, say) => { window.__aiRuns = (window.__aiRuns ?? 0) + 1; return { shares: { RU: 0.4, UA: 0.2, FR: 0.2, GB: 0.2 }, model: { name: 'Stand-in' } }; },
  places: async (blob, cands) => ({}),
  looks: async (blob, groups) => { window.__groups = groups.map((g) => g.key + ':' + g.labels.length); const pick = { drive: 'cars driving on the right-hand side of the road', script: 'a sign written in Cyrillic letters', land: 'snow on the ground' };
    return Object.fromEntries(groups.map((g) => [g.key, g.labels.map((l) => ({ label: l, p: l === pick[g.key] ? 0.8 : 0.2 / (g.labels.length - 1) }))])); },
  speech: async () => ({ text: '', lang: null, langP: 0, langs: [] }), sounds: async (pcm, labels) => labels.map((l) => ({ label: l, p: 0.01 })),
};"""
DROP = """async ([sel, kind]) => { const r = await fetch('/docs-media/download.jpg'); const b = await r.blob();
  const f = kind === 'text' ? new File(['hello'], 'notes.txt', { type: 'text/plain' }) : new File([b], 'dropped.jpg', { type: 'image/jpeg' });
  const dt = new DataTransfer(); dt.items.add(f); const el = document.querySelector(sel);
  el.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true })); const over = document.body.classList.contains('ww-dropping');
  el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); return over; }"""
PASTE = """async () => { const b = await (await fetch('/docs-media/download.jpg')).blob(); const dt = new DataTransfer(); dt.items.add(new File([b], 'image.png', { type: 'image/jpeg' }));
  document.querySelector('#globe').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }"""
REBUILT = "() => /Checked and rebuilt|Exact/.test(document.querySelector('#ww-file-out')?.textContent ?? '')"
errors=[]; shader=[]; csp=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    def page(url='http://localhost:8765/app/#@20,0,2.4&l=', ai=True, w=1440):
        pg=b.new_page(viewport={'width':w,'height':900}); pg.route('**/*', handler); pg.route('**/app/examples/where/**', examples_route); pg.add_init_script(INIT)
        pg.add_init_script("window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));")
        if ai: pg.add_init_script(STAND_IN)
        pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition opt-in disabled' not in str(e) else None)  # Chromium aborts the home page's fade into the globe page (also on its plain link): browser noise
        pg.on('console', lambda m: shader.append(m.text[:200]) if 'Shader Error' in m.text or 'not compiled' in m.text else None)
        pg.goto(url, wait_until='commit'); return pg
    def ready(pg): pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(1200)
    def closed(pg): pg.evaluate("() => document.activeElement?.blur?.()"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

    # ---- the sums: what the photo model saw becomes soft clues
    pg=page(); ready(pg)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    m=pg.evaluate("""async () => { const w = await import('/app/js/wheremath.js'); const C = (await (await fetch('/app/data/wherewas.json')).json()).countries;
      const g = (key, label, p) => { const L = w.LOOKS.find((x) => x.key === key).labels; return L.map((l) => ({ label: l[0], p: l[0] === label ? p : (1 - p) / (L.length - 1) })); };
      const snowJuly = w.lookClues({ land: g('land', 'snow on the ground', 0.8) }, C, 7); const snowJan = w.lookClues({ land: g('land', 'snow on the ground', 0.8) }, C, 1);
      const left = w.lookClues({ drive: g('drive', 'cars driving on the left-hand side of the road', 0.85) }, C); const weak = w.lookClues({ drive: g('drive', 'cars driving on the left-hand side of the road', 0.55) }, C);
      const none = w.lookClues({ script: g('script', 'a scene with no writing', 0.9) }, C); const cyr = w.lookClues({ script: g('script', 'a sign written in Cyrillic letters', 0.7) }, C);
      const rk = w.rankCountries(C, { looks: cyr.looks }).ranked; const desert = w.lookClues({ land: g('land', 'a dry, sandy or rocky desert', 0.7) }, C);
      return { july: snowJuly.looks.map((l) => [l.note, l.set.has('AR'), l.set.has('NO'), l.set.has('CL')]), jan: snowJan.looks.map((l) => [l.note, l.set.has('NO'), l.set.has('AR')]),
        left: left.looks.length && left.looks[0].set.has('GB') && !left.looks[0].set.has('FR'), weak: weak.looks.length, weakSeen: weak.seen.length,
        none: none.looks.length, noneSeen: none.seen[0]?.say, cyrTop: rk.slice(0, 8).every((r) => C[r.cc].s.includes('Cyrillic')), desertSA: desert.looks[0]?.set.has('SA'), desertFR: desert.looks[0]?.set.has('FR'),
        month: [w.exifMonth('2024:07:14 10:02:11'), w.exifMonth('2024-12-01'), w.exifMonth('nonsense'), w.exifMonth('2024:13:01')], groups: w.LOOKS.map((x) => x.key) }; }""")
    check('snow in July: the far south (Argentina, Chile) fits, Norway does not, as two soft clues', len(m['july'])==2 and m['july'][1][1] and m['july'][1][3] and not m['july'][1][2], m['july'])
    check('…snow in January points north instead', len(m['jan'])==2 and m['jan'][1][1] and not m['jan'][1][2], m['jan'])
    check('traffic on the left (85 %) keeps left-driving countries; at 55 % it is only reported', m['left'] and m['weak']==0 and m['weakSeen']==1, m)
    check('a scene with no writing is neutral; Cyrillic writing puts Cyrillic countries on top; desert fits Saudi Arabia, not France', m['none']==0 and m['noneSeen']=='no writing' and m['cyrTop'] and m['desertSA'] and not m['desertFR'], m)
    check('the camera month is read from EXIF dates, nonsense ignored', m['month']==[7, 12, None, None], m['month'])

    # ---- from anywhere on the globe: W, drop, paste
    pg.keyboard.press('w'); pg.wait_for_function("() => document.querySelector('#notes.open #ww-form')", timeout=30000)
    check('W opens Where was this?', True); closed(pg)
    check('Esc closes it again', not pg.evaluate("() => !!document.querySelector('#notes.open')"))
    over=pg.evaluate(DROP, ['#globe canvas', 'photo']); pg.wait_for_function(REBUILT, timeout=30000)
    check('a photo dropped on the globe shows the drop target and opens Where was this? with it', over and 'dropped.jpg' in pg.evaluate("() => document.querySelector('#ww-file-out h4')?.textContent"), over)
    check('…the drop target goes away after the drop', not pg.evaluate("() => document.body.classList.contains('ww-dropping')"))
    pg.click('[data-ww-ai="photo"]'); pg.wait_for_function("() => /It also saw/.test(document.querySelector('#ww-ai-out')?.textContent ?? '')", timeout=20000); pg.wait_for_timeout(400)
    ai=pg.evaluate("() => ({ seen: [...document.querySelectorAll('.ww-chip')].map((c) => c.textContent + (c.classList.contains('used') ? '*' : '')), groups: window.__groups, tags: [...document.querySelectorAll('.pin.tagged')].map((p) => p.dataset.tag), out: document.querySelector('#ww-out').textContent })")
    check('the AI also looks for the road, writing and land (3 groups) and shows what it saw, used ones marked', ai['groups']==['drive:3', 'script:13', 'land:5'] and len(ai['seen'])==3 and all(s.endswith('*') for s in ai['seen']), ai)
    check('…its clues count ("what the AI saw") and Russia leads', 'what the AI saw' in ai['out'] and ai['out'].find('Russia') >= 0 and ai['out'].find('Russia') < ai['out'].find('%'), ai['out'][:200])
    check('the pins carry the country and its share', len(ai['tags'])==3 and ai['tags'][0].startswith('Russia') and ai['tags'][0].endswith('%'), ai['tags'])
    pg.screenshot(path=os.path.join(SHOTS, 'v260-where.png'))
    pg.check('#ww-auto'); pg.wait_for_timeout(200)
    runs=pg.evaluate("() => window.__aiRuns"); pg.evaluate(PASTE); pg.wait_for_function(f"() => (window.__aiRuns ?? 0) > {runs}", timeout=20000)
    check('a pasted picture goes into the open panel, and with "every file" on the AI runs by itself', pg.evaluate("() => /pasted-/.test(document.querySelector('#ww-file-out h4')?.textContent ?? '')"), pg.evaluate("() => document.querySelector('#ww-file-out h4')?.textContent"))
    check('…the switch is remembered', pg.evaluate("() => localStorage.getItem('global-intelligence-atlas-where-auto')")=='on')
    pg.evaluate("() => localStorage.setItem('global-intelligence-atlas-where-auto', 'off')"); closed(pg)
    pg.evaluate(DROP, ['#globe canvas', 'text']); pg.wait_for_timeout(600)
    check('a dropped text file does not open it (a short note says what to drop)', not pg.evaluate("() => !!document.querySelector('#notes.open #ww-form')"))
    pg.keyboard.press('?'); pg.wait_for_timeout(200)
    check('the shortcuts sheet lists W', 'Where was this?' in pg.evaluate("() => document.querySelector('#keys').textContent")); pg.keyboard.press('Escape')

    # ---- ships under way
    sv=pg.evaluate("""async () => { const m = await import('/app/js/shipview.js'); const mk = (sog) => { document.querySelector('#__sv')?.remove(); const box = document.createElement('div'); box.id = '__sv'; box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:99999;background:#000'; document.body.append(box); return [box, m.mountShipView(box, { name: 'MAERSK ESSEX', length: 0 }, { cls: 'container', name: 'MAERSK ESSEX', sog })]; };
      const [b0, v0] = mk(0); const moored = !b0.querySelector('[data-svm]'); v0.dispose();
      const [box, v] = mk(18); const btn = !!box.querySelector('[data-svm="sea"]'); box.querySelector('[data-svm="sea"]').click(); await new Promise((r) => setTimeout(r, 1500));
      const sea = v.stats(); const note = box.querySelector('.sv-note').textContent; window.__SV = v;
      return { moored, btn, sea: { mode: sea.mode, wake: sea.wake, quay: sea.quay, wl: sea.wavelength, half: sea.halfAngle, rollT: sea.roll.T, rollNow: sea.rollNow, checked: box.querySelector('[data-svm="sea"]').getAttribute('aria-checked') }, note,
        wl: [m.wakeWavelength(10), m.wakeWavelength(20)], motion: [m.seaMotion(60, 12).roll.deg, m.seaMotion(366, 51).roll.deg] }; }""")
    check('a moored ship has no Under way button; one making 18 knots has', sv['moored'] and sv['btn'], sv)
    s=sv['sea']
    check('Under way: the wake shows, the quay and person go, the ship rolls', s['mode']=='sea' and s['wake'] and not s['quay'] and abs(s['rollNow'])>1e-5 and s['checked']=='true', s)
    check('Kelvin\'s 19.47° wedge; crests 2πU²/g apart (54.9 m at 18 knots, four times as far at twice the speed)', abs(s['half']-19.47)<0.01 and abs(s['wl']-54.92)<0.05 and abs(sv['wl'][1]/sv['wl'][0]-4)<1e-9, sv['wl'])
    check('…small ships roll more than big ones; the note gives the speed and the crest spacing', sv['motion'][0]>sv['motion'][1] and '18 knots' in sv['note'] and '55 m apart' in sv['note'], [sv['motion'], sv['note'][:160]])
    pg.screenshot(path=os.path.join(SHOTS, 'v260-under-way.png'), clip={'x':0,'y':0,'width':900,'height':560})
    back=pg.evaluate("() => { document.querySelector('#__sv [data-svm=\"quay\"]').click(); const s = window.__SV.stats(); window.__SV.dispose(); document.querySelector('#__sv').remove(); return { mode: s.mode, quay: s.quay, wake: s.wake, roll: s.rollNow }; }")
    check('back alongside: quay again, no wake, upright', back['mode']=='quay' and back['quay'] and not back['wake'] and back['roll']==0, back)

    # ---- real colours on drawn buildings
    col=pg.evaluate("""async () => { const w = await import('/app/js/world.js'); const la = 51.5, lo = -0.1; let id = 500;
      const way = (tags, pts) => ({ type: 'way', id: ++id, tags, geometry: [...pts, pts[0]].map(([x, y]) => ({ lat: la + y / 111320, lon: lo + x / (111320 * 0.6225) })) });
      const els = [way({ building: 'house', 'building:colour': '#3366cc', 'roof:colour': 'red' }, [[0, 0], [10, 0], [10, 8], [0, 8]]), way({ building: 'yes', 'building:material': 'brick', 'roof:material': 'copper', 'building:levels': '3' }, [[30, 0], [45, 0], [45, 12], [30, 12]]), way({ building: 'yes', 'building:levels': '3' }, [[60, 0], [75, 0], [75, 12], [60, 12]])];
      const world = w.buildWorld(els, la, lo, []); const g = world.buildings.geometry; const c = g.attributes.aCol; const pos = g.attributes.position; const n = g.attributes.normal;
      let blue = 0; for (let i = 0; i < c.count; i++) if (pos.getX(i) < 12 && Math.abs(n.getZ(i)) < 0.1 && Math.abs(c.getX(i) - 0x33 / 255) < 1e-6 && Math.abs(c.getZ(i) - 0xcc / 255) < 1e-6) blue++;
      return { counts: world.stats?.() ?? null, blue, parse: [w.osmColour('#C0A080'), w.osmColour('ca8'), w.osmColour('light grey'), w.osmColour('Brown;red'), w.osmColour('sort of blue'), w.osmColour('')],
        mat: w.taggedColours({ 'building:material': 'brick', 'roof:material': 'roof_tiles' }), none: w.taggedColours({ building: 'yes' }) }; }""")
    P=col['parse']
    check('OpenStreetMap colours read: #hex, short hex, names with spaces, the first of a list; unknown words ignored', P[0]==[192/255,160/255,128/255] and P[1]==[0xcc/255,0xaa/255,0x88/255] and P[2] is not None and P[3] is not None and P[4] is None and P[5] is None, P)
    check('materials give colours when no colour is mapped; untagged buildings keep a typical one', col['mat']['wall'] is not None and col['mat']['roof'] is not None and col['none']=={'wall': None, 'roof': None}, col)
    check('a house mapped blue is drawn blue', col['blue']>=6, col['blue'])
    check('the city counts say how many walls and roofs have mapped colours', (col['counts'] or {}).get('wallsTagged')==2 and (col['counts'] or {}).get('roofsTagged')==2, col['counts'])
    check('no shader failed to compile', not shader, shader[:2])
    csp += pg.evaluate("() => window.__csp")
    pg.close()

    # ---- links: ?where=1, ?where=<example>
    pg=page('http://localhost:8765/app/?where=1#@20,0,2.4&l='); ready(pg); pg.wait_for_function("() => document.querySelector('#ww-form')", timeout=30000)
    check('?where=1 opens Where was this? and the address loses ?where', 'where=' not in pg.url, pg.url)
    pg.close()
    pg=page('http://localhost:8765/app/?where=lisbon#@20,0,2.4&l='); ready(pg); pg.wait_for_function(REBUILT, timeout=30000)
    check('?where=lisbon opens that example (its GPS gives the exact spot)', 'Exact' in pg.evaluate("() => document.querySelector('#ww-out')?.textContent ?? ''"))
    csp += pg.evaluate("() => window.__csp"); pg.close()

    # ---- the home page drop zone hands the file to the globe
    pg=page('http://localhost:8765/', ai=True); pg.wait_for_selector('#where-drop', timeout=30000)
    check('the home page has a Where was this? drop zone with examples', 'Where was this?' in pg.evaluate("() => document.querySelector('#where-drop').textContent") and pg.evaluate("() => document.querySelectorAll('.where-ex a[href^=\"app/?where=\"]').length")==4)
    pg.screenshot(path=os.path.join(SHOTS, 'v260-home.png'), clip={'x':0,'y':0,'width':1440,'height':900})
    pg.set_input_files('#where-file', PHOTO)
    pg.wait_for_url('**/app/**', timeout=30000); ready(pg); pg.wait_for_function(REBUILT, timeout=30000)
    check('choosing a photo there opens the globe with it, checked and rebuilt', 'street.jpg' in pg.evaluate("() => document.querySelector('#ww-file-out h4')?.textContent ?? ''") and 'where=' not in pg.url, pg.url)
    left=pg.evaluate("""() => new Promise((ok) => { const r = indexedDB.open('gia-handoff', 1); r.onsuccess = () => { const t = r.result.transaction('files', 'readonly').objectStore('files').count(); t.onsuccess = () => ok(t.result); }; r.onerror = () => ok(-1); })""")
    check('…and the handed-over copy is deleted once taken', left==0, left)
    csp += pg.evaluate("() => window.__csp"); pg.close()
    check('no security policy violations', not csp, csp[:3])
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
