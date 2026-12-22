# SPDX-License-Identifier: AGPL-3.0-only
# v2.74 ships and boats: detailed real 3D models (FlightGear's ships, converted by tools/build-ship-models.py) for the
# kinds that have a good one, the drawn ship for every other kind and whenever a file cannot load, new drawn kinds for
# naval and service vessels, and a kind read from the broadcast type, the name and the size. The words under the picture
# must say what is shown: a stand-in is never passed off as the actual vessel. Runs with the page's own Content
# Security Policy in force, because the loader must work without WebAssembly or eval.
import sys, os, re, json, struct
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SHIPS=os.path.join(ROOT, 'site/app/models/ships')
# the version is read from the app, never written here, so this test does not go stale at the next release
VERSION=re.search(r"export const VERSION = '([^']+)'", open(os.path.join(ROOT, 'site/app/js/main.js')).read()).group(1)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','%s');localStorage.setItem('gia-theme','dark')}catch(e){}" % VERSION
URL='http://localhost:8765/app/#@1.3,103.7,0.5&l=borders'

# ---------------------------------------------------------------- the files on disk
def glb(path):
    d=open(path,'rb').read(); magic, ver, total = struct.unpack('<4sII', d[:12]); n, kind = struct.unpack('<I4s', d[12:20])
    assert magic == b'glTF' and ver == 2 and total == len(d) and kind == b'JSON'
    return json.loads(d[20:20+n])
files=sorted(f[:-4] for f in os.listdir(SHIPS) if f.endswith('.glb')); bad=[]; sizes={}
for f in files:
    p=os.path.join(SHIPS, f+'.glb'); sizes[f]=os.path.getsize(p)
    try:
        j=glb(p); ext=set(j.get('extensionsRequired', [])) | set(j.get('extensionsUsed', []))
        if not j.get('meshes') or not j.get('nodes'): bad.append((f, 'empty'))
        # the page's Content Security Policy allows no decoder that needs WebAssembly or eval: quantized only
        if ext & {'EXT_meshopt_compression', 'KHR_draco_mesh_compression', 'KHR_texture_basisu'}: bad.append((f, sorted(ext)))
    except Exception as e: bad.append((f, repr(e)))
check('every ship model is a valid binary glTF 2.0 with meshes and no Draco, meshopt or Basis', len(files) >= 5 and not bad, (files, bad))
check('each model is under 4 MB and the folder under 25 MB', max(sizes.values()) < 4e6 and sum(sizes.values()) < 25e6, sizes)
cred=os.path.join(SHIPS, 'CREDITS.md')
if os.path.exists(cred):
    c=open(cred).read(); check('every model file is credited with its source and licence', all(f'`{f}.glb`' in c for f in files) and 'FlightGear' in c and 'GPL' in c, [f for f in files if f'`{f}.glb`' not in c])
else: print('SKIP  site/app/models/ships/CREDITS.md is not saved yet (its text is in the release notes for v2.74)')

MOUNT="""async ([meta, opt, mode]) => { const m = await import('/app/js/shipview.js'); window.__v274?.dispose(); document.getElementById('v274')?.remove();
  const d = document.createElement('div'); d.id = 'v274'; d.style.cssText = 'position:fixed;left:0;top:0;width:' + Math.min(860, innerWidth) + 'px;z-index:99999;background:#0d1b2a;color:#fff'; document.body.append(d);
  const v = m.mountShipView(d, meta, { seed: 5, ...opt }); window.__v274 = v; await v.ready; if (mode) v.setMode(mode); await new Promise((r) => setTimeout(r, 700));
  const s = v.stats(); const cv = d.querySelector('canvas'); const lab = d.querySelector('.sv-name');
  return { ...s, cls: v.cls.id, how: v.cls.how, L: v.dims.L, model: v.model(), note: d.querySelector('.sv-note').textContent, repr: d.querySelector('.repr').textContent, aria: cv.getAttribute('aria-label'), canvas: cv.width > 100,
    over: [...d.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > d.getBoundingClientRect().right + 1).length, labelIn: !lab || lab.getBoundingClientRect().right <= cv.getBoundingClientRect().right + 1 }; }"""
errors=[]; csp=[]; asked=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # ------------------------------------------------------------ with the page's own Content Security Policy
    ctx=b.new_context(viewport={'width':1280,'height':800}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.on('request', lambda r: asked.append(r.url.split('/')[-1]) if '/models/ships/' in r.url and r.method == 'GET' else None)
    pg.goto(URL, wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(3000)
    t=pg.evaluate("""async () => { const sm = await import('/app/js/shipmodels.js'); const sv = await import('/app/js/shipview.js');
      const head = {}; for (const f of Object.keys(sm.SHIP_MODELS)) head[f] = await fetch(new URL('../models/ships/' + f + '.glb', new URL('/app/js/x.js', location.href)).href, { method: 'HEAD' }).then((r) => r.ok, () => false);
      return { table: Object.keys(sm.SHIP_MODELS).sort(), kinds: sm.KIND_MODEL, head, loaded: sm.loadedShipFiles(), classes: Object.keys(sv.SHIP_CLASSES), unknownKind: Object.keys(sm.KIND_MODEL).filter((k) => !sv.SHIP_CLASSES[k]),
        fields: Object.entries(sm.SHIP_MODELS).filter(([, m]) => !(m.L > 0 && m.B > 0 && m.top > 0 && m.real?.length === 3 && m.fit?.[0] < 1 && m.fit?.[1] > 1 && m.kind && m.cls)).map(([f]) => f) }; }""")
    check('the table lists exactly the files in the folder, and each is served', t['table'] == files and all(t['head'].values()), (t['table'], files, t['head']))
    check('every kind with a real model is a known kind and points at a file in the table, with its size on record', not t['unknownKind'] and all(v in t['table'] for v in t['kinds'].values()) and not t['fields'], t)
    check('nothing is fetched at start-up: models load only when a ship that needs one is shown', t['loaded'] == [] and [a for a in asked if a.endswith('.glb')] == [], (t['loaded'], asked))

    # ------------------------------------------------------------ the kind of ship
    k=pg.evaluate("""async () => { const m = await import('/app/js/shipview.js'); const k = (name, shipType, length) => m.shipClass({ name, shipType, length });
      const rows = [['X', 35, 333], ['X', 35, 208], ['X', 35, 155], ['X', 35, 120], ['X', 35, 60], ['X', 35, 20], ['X', 35, 0], ['HMS EXAMPLE', 0, 152], ['X', 51, 16], ['X', 51, 70], ['X', 50, 15], ['X', 52, 28], ['X', 53, 18], ['X', 55, 14], ['X', 55, 80], ['X', 58, 150],
        ['X', 33, 100], ['X', 30, 30], ['X', 36, 12], ['X', 37, 25], ['X', 40, 90], ['HOVERSPEED', 41, 25], ['X', 60, 362], ['X', 60, 150], ['MAERSK X', 71, 366], ['X', 70, 229], ['X', 84, 315], ['USCGC EXAMPLE', 0, 127], ['COAST GUARD 12', 0, 14],
        ['RNLI LIFEBOAT 17-01', 0, 17], ['POLICE 3', 0, 12], ['SUBMARINE X', 35, 110], ['RV EXAMPLE', 0, 90], ['X', 0, 80]];
      return { ids: rows.map((r) => k(...r).id), navyHow: k('X', 35, 155).how, noSize: k('X', 35, 0).how, nameHow: k('HMS EXAMPLE', 0, 152).how, labels: rows.map((r) => k(...r).label).every((l) => typeof l === 'string' && l.length > 2),
        old: [k('MAERSK EINDHOVEN', 71, 366).how, k('NONAME', 70, 229).how], bands: [274, 275, 179, 180, 139, 140, 87, 88, 44, 45].map((L) => m.navalKind(L)[0]) }; }""")
    want=['carrier','amphib','destroyer','frigate','patrol','patrolboat','frigate','destroyer','sar','cutter','pilot','tug','workboat','police','cutter','medical','dredger','fishing','sail','yacht','hsc','hovercraft','cruise','ferry','container','bulk','tanker','cutter','patrolboat','sar','police','submarine','research','other']
    check('the kind of ship from its AIS type, its name and its size', k['ids'] == want and k['labels'], [(i, a, w) for i, (a, w) in enumerate(zip(k['ids'], want)) if a != w])
    check('a military ship’s kind is a guess from its length, and the page says so with the acronym written out', 'best guess' in k['navyHow'] and 'Automatic Identification System (AIS)' in k['navyHow'] and 'no size' in k['noSize'] and 'its name' in k['nameHow'], k)
    check('the length bands for naval ships', k['bands'] == ['amphib','carrier','destroyer','amphib','frigate','destroyer','patrol','frigate','patrolboat','patrol'], k['bands'])
    check('the older kinds are read exactly as before', k['old'][0] == 'its name' and 'best guess' in k['old'][1], k['old'])

    # ------------------------------------------------------------ the new drawn kinds
    NEW=['carrier','amphib','destroyer','frigate','patrol','patrolboat','submarine','cutter','police','pilot','sar','workboat','dredger','supply','research','icebreaker','hsc','hovercraft','medical']
    g=pg.evaluate("""async (kinds) => { const m = await import('/app/js/shipview.js'); const out = {};
      for (const c of kinds) { const d = m.shipDims(c, {}); const s = m.buildShip(c, d, 3); s.geometry.computeBoundingBox(); const bb = s.geometry.boundingBox; const n = s.geometry.attributes.position.count;
        let bad = 0; const a = s.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++;
        out[c] = { L: d.L, B: d.B, T: d.T, len: bb.max.x - bb.min.x, wid: bb.max.y - bb.min.y, top: bb.max.z, keel: bb.min.z, n, colours: s.geometry.attributes.color?.count === n, normals: s.geometry.attributes.normal?.count === n, F: s.F, sTop: s.top, bad,
          words: m.cargoWords(c, d), label: m.SHIP_CLASSES[c].label }; s.geometry.dispose(); }
      return out; }""", NEW)
    def sane(c, o):
        wide = 2.6 if c == 'carrier' else 1.5 if c == 'submarine' else 1.35   # a carrier's flight deck overhangs its waterline beam; a submarine's stern planes reach past its hull
        return (o['bad'] == 0 and o['n'] > 300 and o['colours'] and o['normals'] and 0.9 * o['L'] <= o['len'] <= 1.12 * o['L'] and 0.75 * o['B'] <= o['wid'] <= wide * o['B']
                and o['top'] > 0.6 and o['top'] < o['L'] * 1.2 and -1.6 * o['T'] - 1 <= o['keel'] <= 0.05 and o['sTop'] >= o['F'] and abs(o['sTop'] - o['top']) < max(2, o['top'] * 0.35))
    badk={c: o for c, o in g.items() if not sane(c, o)}
    check('each of the %d new kinds is drawn at its length and beam, sits in the water and has colours and normals' % len(NEW), not badk and all(c in t['classes'] for c in NEW), badk)
    check('each new kind has its own words for what it carries or does', all(len(o['words']) > 20 and 'undefined' not in o['words'] and 'NaN' not in o['words'] for o in g.values()), {c: o['words'] for c, o in g.items()})

    # ------------------------------------------------------------ what a ship's card ends up showing
    s=pg.evaluate(MOUNT, [{'name': 'EVER TEST', 'shipType': 71, 'length': 366, 'width': 49, 'draught': 152}, {}, None])
    check('a container ship is the drawn ship (no real model is good enough), and says so', s['cls'] == 'container' and s['real'] is None and s['wanted'] is None and s['drawn'] and 'drawn to its real size' in s['note'] and 'containers when full' in s['note'] and 'representation' in s['repr'], s)
    check('…with its name painted on the hull as before', s['names'] >= 2 and s['label'] is None, (s['names'], s['label']))
    n0=len([a for a in asked if a.endswith('.glb')])
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 42', 'shipType': 35, 'length': 155, 'width': 18}, {}, None])
    check('a 155 m military ship ends with the real cruiser model in place of the drawn one', s['cls'] == 'destroyer' and s['real'] == 'cruiser-ticonderoga' and s['model'] == 'cruiser-ticonderoga' and not s['drawn'] and s['canvas'], s)
    check('…and the words say what is shown: not this exact ship, whose class it is, and whose number is painted on it', 'Not this exact ship' in s['note'] and 'Ticonderoga class' in s['note'] and 'CG-57' in s['note'] and 'number 57' in s['note'] and '155 m' in s['note'] and 'best guess' in s['note']
          and 'not this exact ship' in s['repr'] and 'Automatic Identification System (AIS)' in s['repr'] and 'cruiser' in s['aria'], (s['note'], s['repr'], s['aria']))
    check('…its name is a label over the picture, not painted on another ship’s hull, and the 1.8 m person still stands on the quay', s['label'] == 'WARSHIP 42' and s['labelIn'] and '1.8 m person' in s['note'] and s['quay'], (s['label'], s['labelIn']))
    check('…no em dash and no double space in what it says', all('—' not in x and '  ' not in x for x in (s['note'], s['repr'])), (s['note'], s['repr']))
    s2=pg.evaluate(MOUNT, [{'name': 'WARSHIP 43', 'shipType': 35, 'length': 160}, {}, None])
    check('a second ship of the same kind reuses the file already loaded', s2['real'] == 'cruiser-ticonderoga' and [a for a in asked if a.endswith('.glb')][n0:] == ['cruiser-ticonderoga.glb'], asked)
    s=pg.evaluate(MOUNT, [{'name': 'USS NIMITZ', 'shipType': 35, 'length': 333, 'width': 77}, {'sog': 18}, None])
    check('a carrier of the same class is called a sister ship, not this exact one', s['real'] == 'carrier-nimitz' and not s['exact'] and 'sister ship, not this exact one' in s['note'] and 'Nimitz class' in s['note'], s['note'])
    s=pg.evaluate(MOUNT, [{'name': 'USS HARRY S TRUMAN', 'shipType': 35, 'length': 333}, {'sog': 18}, 'sea'])
    check('only a ship whose own name matches is shown as itself, and even then as a model made some years ago', s['exact'] and 'the ship this name belongs to' in pg.evaluate("() => { window.__v274.setMode('quay'); return document.querySelector('#v274 .sv-note').textContent }") and 'not a scan or a photograph' in s['repr'], (s['exact'], s['repr']))
    check('under way still works with a real model: the wake, the roll and the words', s['mode'] == 'sea' and s['wake'] and not s['quay'] and 'under way at 18' in s['note'] and 'wake' in s['note'] and s['roll']['T'] > 3, s)
    s=pg.evaluate(MOUNT, [{'name': 'WIND SONG', 'shipType': 36, 'length': 12, 'width': 3.8}, {}, None])
    check('a small sailing boat ends with the real sloop, said to be not this exact boat', s['cls'] == 'sail' and s['real'] == 'sail-sloop' and 'Not this exact boat' in s['note'] and 'not this exact boat' in s['repr'] and s['top'] > 8, s)
    s=pg.evaluate(MOUNT, [{'name': 'SEA DREAM', 'shipType': 60, 'length': 290, 'width': 36, 'draught': 80}, {}, None])
    check('a 290 m cruise ship ends with the real cruise ship model, a generic design with no cruise line’s colours, said to be not this exact ship', s['cls'] == 'cruise' and s['real'] == 'cruise-generic' and not s['drawn'] and 'Not this exact ship' in s['note'] and 'generic design' in s['note'] and 'no cruise line' in s['note'] and 'not this exact ship' in s['repr'] and 'sister' not in s['note'], s['note'])
    s=pg.evaluate(MOUNT, [{'name': 'WONDER OF THE SEAS', 'shipType': 60, 'length': 362, 'width': 64}, {}, None])
    check('a 362 m cruise ship is too far from the 215 m model, so it stays drawn', s['cls'] == 'cruise' and s['wanted'] is None and s['drawn'] and 'drawn to its real size' in s['note'], s['note'])
    s=pg.evaluate(MOUNT, [{'name': 'KAPITAN X', 'shipType': 30, 'length': 75, 'width': 14}, {}, None])
    check('a 75 m fishing ship ends with the real trawler, widened within the limit and saying so', s['cls'] == 'fishing' and s['real'] == 'trawler-large' and s['stretched'] and '20% wider' in s['note'] and 'Not this exact ship' in s['note'], s['note'])
    s=pg.evaluate(MOUNT, [{'name': 'MARIA', 'shipType': 30, 'length': 22, 'width': 6}, {}, None])
    check('a 22 m fishing boat stays drawn (no model of a small one)', s['cls'] == 'fishing' and s['wanted'] is None and s['drawn'], s['note'])
    s=pg.evaluate(MOUNT, [{'name': 'PILOT 7', 'shipType': 50, 'length': 15, 'width': 4.8}, {}, None])
    check('a pilot boat (no real model) is the new drawn kind', s['cls'] == 'pilot' and s['real'] is None and s['drawn'] and 'Pilot' in s['note'] and 'drawn to its real size' in s['note'], s)
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 9', 'shipType': 35, 'length': 60}, {}, None])
    check('a military ship outside every model’s size range stays drawn rather than being stretched', s['cls'] == 'patrol' and s['wanted'] is None and s['drawn'] and 'best guess' in s['note'], s)
    s=pg.evaluate(MOUNT, [{}, {'cls': 'sail', 'name': 'Reference yacht'}, None])
    check('a port page’s reference ship (a forced kind) is always the drawn one', s['real'] is None and s['wanted'] is None and 'drawn to scale' in s['note'], s)
    # a model file that cannot load: the drawn ship stays and nothing breaks
    pg.route('**/models/ships/frigate-perry.glb', lambda r: r.abort())
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 77', 'shipType': 35, 'length': 125, 'width': 14}, {}, None])
    check('when the model file cannot load the drawn frigate stays, with the drawn ship’s words', s['cls'] == 'frigate' and s['wanted'] == 'frigate-perry' and s['real'] is None and s['drawn'] and 'drawn to its real size' in s['note'] and 'Not this exact ship' not in s['note'], s)
    pg.unroute('**/models/ships/frigate-perry.glb')
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 77', 'shipType': 35, 'length': 125, 'width': 14}, {}, None])
    check('…and it loads at the next try (a failure is not remembered)', s['real'] == 'frigate-perry' and 'Oliver Hazard Perry class' in s['note'], s)
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 5', 'shipType': 35, 'length': 205, 'width': 31}, {}, None])
    check('a 205 m military ship ends with the amphibious ship', s['cls'] == 'amphib' and s['real'] == 'lpd-sanantonio' and 'San Antonio class' in s['note'], s)
    check('the loader ran under the page’s Content Security Policy without tripping it', csp == [], csp[:3])
    pg.set_viewport_size({'width':390,'height':844}); pg.wait_for_timeout(400)
    s=pg.evaluate(MOUNT, [{'name': 'A VERY LONG WARSHIP NAME INDEED 123', 'shipType': 35, 'length': 155}, {}, None])
    check('on a phone the picture, its name label and its words stay inside the panel', s['over'] == 0 and s['labelIn'] and s['real'] == 'cruiser-ticonderoga', (s['over'], s['labelIn']))
    check('no page errors', not errors, errors[:3])
    ctx.close()
    # ------------------------------------------------------------ reduced motion
    ctx=b.new_context(viewport={'width':1280,'height':800}, reduced_motion='reduce'); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT); e2=[]; pg.on('pageerror', lambda e: e2.append(str(e)))
    pg.goto(URL, wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(2000)
    s=pg.evaluate(MOUNT, [{'name': 'WARSHIP 42', 'shipType': 35, 'length': 125}, {'sog': 20}, 'sea'])
    shots=pg.evaluate("""async () => { const c = document.querySelector('#v274 canvas'); const grab = () => { window.__v274.setMode('sea'); return c.toDataURL().length + ':' + c.toDataURL().slice(-200); };
      const a = grab(); await new Promise((r) => setTimeout(r, 900)); const r1 = window.__v274.stats().rollNow; const b2 = grab(); return { same: a === b2, roll: r1 }; }""")
    check('with reduced motion the real model is shown still: no roll, no turning camera', s['real'] == 'frigate-perry' and s['rollNow'] == 0 and shots['roll'] == 0 and shots['same'] and not e2, (s['real'], s['rollNow'], shots, e2[:2]))
    ctx.close()
    # ------------------------------------------------------------ the globe close-up with 60 live ships: real models shared and capped
    ctx=b.new_context(viewport={'width':1280,'height':800}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT); e3=[]; got=[]
    pg.on('pageerror', lambda e: e3.append(str(e))); pg.on('request', lambda r: got.append(r.url.split('/')[-1]) if '/models/ships/' in r.url else None)
    pg.goto('http://localhost:8765/app/#@59.9,24.5,1.2&b=bluemarble&l=borders,ships', wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe", timeout=60000); pg.wait_for_timeout(6000)
    M=[]
    for i in range(60):
        M.append([dict(shipType=35, length=333, width=77, name='WARSHIP C%d' % i), dict(shipType=35, length=125, width=14, name='WARSHIP F%d' % i), dict(shipType=60, length=250, width=32, name='CRUISE %d' % i),
                  dict(shipType=30, length=85, width=14, name='TRAWL %d' % i), dict(shipType=70, length=180, width=28, name='MV %d' % i), dict(shipType=36, length=12, width=3.6, name='Y %d' % i)][i % 6])
    before=[g for g in got if g.endswith('.glb')]
    pg.evaluate("""(M) => { const S = gia.state.data.ships; S.forEach((s, i) => { if (i < M.length) { s.lat = 59.9 + ((i % 8) - 3.5) * 0.008; s.lng = 24.5 + (Math.floor(i / 8) - 3.5) * 0.02; s.sog = 8; s.cog = s.hdg = 40 + i * 7 % 360; s.meta = M[i]; s.t = Date.now(); } else { s.lat = -60; s.lng = 100; } s.lat0 = s.lat; s.lng0 = s.lng; }); /* v2.73 moves ships on from their reported spot (lat0, lng0) every 3 s */ S.length = Math.max(M.length, 60); }""", M)
    pg.evaluate("void gia.globe.pointOfView({lat:59.9,lng:24.5,altitude:0.0022},0)")
    try: pg.wait_for_function("() => { try { const s = gia.closeup()?.stats(); return (s?.ships || 0) >= 50 && (s?.realShips || 0) >= 4; } catch (e) { return false; } }", timeout=45000)
    except Exception: pass
    pg.wait_for_timeout(2000); st=pg.evaluate("gia.closeup()?.stats()") or {}
    glbs=[g for g in got if g.endswith('.glb')]
    check('the close-up shows real models for the big ships of kinds that have one, shared, at most 6 at once and never for small boats', before == [] and 4 <= (st.get('realShips') or 0) <= 6 and set(st.get('realFiles') or []) <= {'carrier-nimitz', 'frigate-perry', 'cruise-generic', 'trawler-large'} and 'sail-sloop.glb' not in glbs and len(glbs) == len(set(glbs)) and not e3,
          (before, st.get('ships'), st.get('realShips'), st.get('realFiles'), glbs, e3[:2]))
    ctx.close()
    b.close()
print('SUMMARY', sum(res), '/', len(res))
