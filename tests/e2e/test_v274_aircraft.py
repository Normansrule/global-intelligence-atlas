# SPDX-License-Identifier: AGPL-3.0-only
# v2.74 more aircraft: light aircraft, turboprops, older airliners, military transports, bombers, trainers and fighters
# are real, openly licensed 3D models (FlightGear, GPL-2.0) built by tools/build-more-aircraft.py. Checks the files
# (each parses, is small enough, uses no compression that needs WebAssembly), the type table (exact designators that
# flightdb knows, relatives only with a length to scale them to), and in the browser, with the page's own security
# policy in force, that the Close up shows the real model the right way round, standing on its wheels, with a truthful
# note.
import sys, os, re, json, struct
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
VERSION=re.search(r"export const VERSION = '([^']+)'", open(os.path.join(ROOT, 'site/app/js/main.js'), encoding='utf8').read()).group(1)
INIT="try{localStorage.setItem('global-intelligence-atlas-version','%s');localStorage.setItem('gia-theme','dark')}catch(e){}" % VERSION
DIR=os.path.join(ROOT, 'site/app/models/aircraft')
# ---------------------------------------------------------------- the files
def gltf(path):
    b=open(path, 'rb').read(); magic, ver, total=struct.unpack('<4sII', b[:12]); n, kind=struct.unpack('<I4s', b[12:20])
    assert magic==b'glTF' and ver==2 and total==len(b) and kind==b'JSON'
    return json.loads(b[20:20+n])
planes=sorted(f for f in os.listdir(DIR) if re.match(r'p-.*\.glb$', f))
docs={}; bad=[]
for f in planes:
    try: docs[f]=gltf(os.path.join(DIR, f))
    except Exception as e: bad.append((f, str(e)))
check('a hundred or more aeroplane models, and every one is a well-formed glTF 2 file', len(planes) >= 100 and not bad, (len(planes), bad))
sizes={f: os.path.getsize(os.path.join(DIR, f)) for f in planes}
check('none is over 2.5 MB and together they stay under 45 MB', max(sizes.values()) < 2.5e6 and sum(sizes.values()) < 45e6, (max(sizes.items(), key=lambda kv: kv[1]), sum(sizes.values())))
ext=sorted({e for d in docs.values() for e in d.get('extensionsRequired', []) + d.get('extensionsUsed', [])})
check('no compression that needs WebAssembly (no Draco, no meshopt): only quantised numbers and WebP pictures', all(e in ('KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform') for e in ext), ext)
credit=[f for f, d in docs.items() if 'FlightGear' not in d.get('asset', {}).get('copyright', '') or 'GPL-2.0' not in d['asset']['copyright']]
check('each file names its FlightGear source and its licence (GPL-2.0) inside it', not credit, credit[:5])
tool=open(os.path.join(ROOT, 'tools/build-more-aircraft.py'), encoding='utf8').read()
check('the build tool lists every aeroplane file with the commit it was built from, so each can be rebuilt', all(re.search(r"file='%s'[^\n]*commit='[0-9a-f]{40}'" % f[:-4], tool) for f in planes), [f for f in planes if not re.search(r"file='%s'[^\n]*commit='[0-9a-f]{40}'" % f[:-4], tool)])
check('…and stands on its own (it does not import the helicopter tool, which changes separately)', 'build-heli-models' not in re.sub(r'#.*', '', tool) and 'import build_heli' not in tool)
errors=[]; csp=[]
MOUNT="""async ([t, c, ground, view]) => { const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb(); window.__v274a?.remove();
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box); window.__v274a = box;
  const pv = await import('/app/js/planeview.js'); const P = pv.mountPlaneView(box, { lat: 51.47, lng: -0.45, altFt: ground ? 0 : 3000, ground, gs: 0, trk: 90, call: c, type: t });
  for (let i = 0; i < 80 && P.stats().realWanted && !P.stats().real && !P.stats().realErr; i++) await new Promise((r) => setTimeout(r, 500));
  if (view) box.querySelector(`[data-pv="${view}"]`)?.click();
  await new Promise((r) => setTimeout(r, 1200)); const s = P.stats(); s.note = box.querySelector('.pv-note')?.textContent ?? ''; return s; }"""
# How the model stands, in the atlas's frame (nose +Y, up +Z), as the Close up places it: the lowest point of the
# wheels at the apron. Which way the nose points: the highest point of a conventional aeroplane is its fin, behind the
# middle. On its wheels: the points that touch the ground lie on both sides of the centre line (the main wheels), and
# for added gear, the airframe is above the tyres.
STAND="""async (types) => { const pm = await import('/app/js/planemodels.js'); const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb(); const { THREE } = await import('/app/vendor/vendor.min.mjs'); const out = {};
  for (const ty of types) { try { const i = fdb.model(ty); const r = await pm.loadRealModel(ty, { length: i?.length ?? null });
    r.group.updateMatrixWorld(true); const v = new THREE.Vector3(); const air = []; const tyres = [];
    const walk = (o, into) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); into.push([v.x, v.y, v.z]); } } o.children.forEach((c) => walk(c, into)); };
    walk(r.group.children[0], air); walk(r.gear, tyres);
    const all = air.concat(tyres); const low = Math.min(...all.map((p) => p[2])); const top = all.reduce((a, b) => (b[2] > a[2] ? b : a));
    const ys = all.map((p) => p[1]); const mid = (Math.min(...ys) + Math.max(...ys)) / 2;
    const touch = all.filter((p) => p[2] < low + 0.05); const mid0 = touch.filter((p) => Math.abs(p[0]) < 0.25); const side = touch.filter((p) => Math.abs(p[0]) > 0.25);
    out[ty] = { file: r.file, as: r.as, L: r.L, S: r.S, wheelZ: r.wheelZ, low, airLow: Math.min(...air.map((p) => p[2])), added: tyres.length > 0,
      finAft: top[1] < mid, tailWheelAft: mid0.length > 0 && side.length > 0 && Math.max(...mid0.map((p) => p[1])) < Math.min(...side.map((p) => p[1])) - 0.2 * r.L, left: touch.some((p) => p[0] < -0.25), right: touch.some((p) => p[0] > 0.25), frontTouch: touch.some((p) => p[1] > Math.max(...ys) - 0.04 * r.L) }; } catch (e) { out[ty] = { err: String(e) }; } }
  return out; }"""
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.boot", timeout=60000)
    check('the page’s own security policy is in force for this run', pg.evaluate("() => !!document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')"))
    check('the app is the version main.js says', pg.evaluate("() => gia.VERSION")==VERSION)
    # ---------------------------------------------------------------- the type table
    t=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const more = await import('/app/js/planemodels-more.js'); const p3 = await import('/app/js/planes3d.js'); const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb();
      const types = await (await fetch('/app/data/flightdb/types.json')).json(); const out = { rows: [], files: [] };
      for (const [ty, [file, as]] of Object.entries(more.REAL_MORE)) { const i = fdb.model(ty); out.rows.push({ ty, file, as: as ?? null, known: !!types[ty], name: i?.name ?? null, length: i?.length ?? null, cls: p3.classify({ type: ty }).cls, real: pm.realModel(ty)?.file ?? null }); }
      const files = [...new Set(Object.values(more.REAL_MORE).map((r) => r[0]))];
      const ok = await Promise.all(files.map((f) => fetch(new URL(`../models/aircraft/${f}.glb`, new URL('/app/js/', location.href)).href, { method: 'HEAD' }).then((r) => r.ok, () => false)));
      out.missing = files.filter((f, i) => !ok[i]); out.files = files; out.oriented = files.filter((f) => f.startsWith('p-') && !more.ORIENTED.has(f));
      out.gearless = files.filter((f) => f.startsWith('p-') && !more.OWN_GEAR_MORE.includes(f) && !more.GEAR_MORE[f]);
      return out; }""")
    rows=t['rows']
    check('a hundred and forty or more more ICAO designators now have a real model', len(rows) >= 140, len(rows))
    check('every one points at a model file that is there, and every new file is used', not t['missing'] and all(f[:-4] in t['files'] for f in planes), (t['missing'], [f for f in planes if f[:-4] not in t['files']]))
    check('planemodels.js takes them all in (its realModel finds each)', all(r['real']==r['file'] for r in rows), [r['ty'] for r in rows if r['real'] != r['file']])
    check('every designator is a real ICAO type that flightdb knows, with a proper name', all(r['known'] and r['name'] for r in rows), [r['ty'] for r in rows if not (r['known'] and r['name'])])
    check('a type drawn with a relative has its own length on record (so the model is scaled to it and the card can say so)', all(r['length'] for r in rows if r['as']), [r['ty'] for r in rows if r['as'] and not r['length']])
    check('no aeroplane is classed as a helicopter', not [r for r in rows if r['cls']=='heli'], [r['ty'] for r in rows if r['cls']=='heli'])
    check('each new model is marked as built facing the atlas’s way, and has either its own gear or a gear entry', not t['oriented'] and not t['gearless'], (t['oriented'], t['gearless']))
    # ---------------------------------------------------------------- how they stand
    S=pg.evaluate(STAND, ['C172', 'PA34', 'DC3', 'J3', 'B732', 'MD82', 'B712', 'CRJ2', 'C130', 'A400', 'C17', 'F16', 'F15', 'EUFI', 'B52', 'CAT'])
    errs={k: v for k, v in S.items() if 'err' in v}
    check('the sample of models load in the app', not errs, errs)
    ok=lambda v: 'err' not in v
    conv=[k for k in S if k != 'CAT']; TAIL=('DC3', 'J3')  # a tail-dragger sits tail down, so its cockpit can be higher than its fin
    check('each faces the right way: nose towards +Y, its fin behind the middle', all(ok(S[k]) and (S[k]['finAft'] or (k in TAIL and S[k]['tailWheelAft'])) for k in conv), {k: S[k] for k in conv if not (ok(S[k]) and (S[k]['finAft'] or (k in TAIL and S[k]['tailWheelAft'])))})
    own=[k for k, v in S.items() if ok(v) and not v['added']]; add=[k for k, v in S.items() if ok(v) and v['added']]
    check('models with their own wheels stand on them: the lowest points are on both sides of the centre line, not a propeller or a nose', all(S[k]['left'] and S[k]['right'] and abs(S[k]['wheelZ'] - S[k]['low']) < 1e-6 for k in own) and len(own) >= 10, {k: S[k] for k in own if not (S[k]['left'] and S[k]['right'])})
    check('tail-draggers sit on their tail wheels (the DC-3 and the Cub are not level with the tail in the air)', all(ok(S[k]) and not S[k]['added'] and S[k]['tailWheelAft'] for k in TAIL), {k: S[k] for k in TAIL})
    check('airliners whose own gear was left out get added gear under them, tyres on the apron and the airframe above', set(add) >= {'B732', 'MD82', 'B712', 'CRJ2'} and all(abs(S[k]['wheelZ'] - S[k]['low']) < 0.02 and S[k]['airLow'] > S[k]['wheelZ'] + 0.3 for k in add), {k: S[k] for k in add})
    check('…a relative is scaled to the type’s own length (an MD-82 drawn with the 717 is 45.1 m long)', abs(S['MD82']['L'] - 45.1) < 0.05 and S['MD82']['as']=='Boeing 717' and S['MD82']['file']=='p-b717', S['MD82'])
    # ---------------------------------------------------------------- the Close up
    shots=[('C172', 'GABCD', 'light'), ('B732', 'NAX221', 'jet'), ('C130', 'RCH123', 'transport'), ('F16', 'VIPER1', 'fighter')]
    want={'C172': 'p-c172', 'B732': 'p-b732', 'C130': 'p-c130', 'F16': 'p-f16'}
    for ty, call, tag in shots:
        s=pg.evaluate(MOUNT, [ty, call, True, None]); r=s.get('real') or {}
        check(f'Close up of a {ty} ({tag}) is its real model, textured, with no load error', r.get('file')==want[ty] and r.get('textured') and not s.get('realErr') and r.get('meshes', 0) >= 2, (r, s.get('realErr')))
        check(f'…and the card says it is a detailed model of the type, to scale', 'detailed 3D model of the type' in s['note'] and 'close relative' not in s['note'] and 'to scale' in s['note'], s['note'][:220])
        pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(SHOTS, f'v274-aircraft-{tag}.png'), clip={'x':0,'y':0,'width':900,'height':640})
    s=pg.evaluate(MOUNT, ['MD82', 'DAL1', True, None]); r=s.get('real') or {}
    check('an MD-82 is drawn with its relative the Boeing 717 at its own length, and the card says so', r.get('file')=='p-b717' and abs(r.get('L', 0) - 45.1) < 0.1 and 'close relative the Boeing 717' in s['note'] and s.get('gear'), (r, s['note'][:200]))
    s=pg.evaluate(MOUNT, ['B712', 'HAL1', False, 'flight']); r=s.get('real') or {}
    check('in flight (the In flight view) the added gear is put away', r.get('file')=='p-b717' and s.get('mode')=='flight' and not s.get('gear'), (s.get('mode'), s.get('gear')))
    # in the air: the model's own retractable gear goes up, a tail-dragger flies level, fixed gear stays down, and
    # a military type's card says it wears an air force's colours (not "the maker's plain colours")
    s=pg.evaluate(MOUNT, ['DC3', 'TST3', False, 'flight']); r=s.get('real') or {}
    check('in flight a DC-3 has its own wheels up and is drawn level (on the apron it sits on its tail wheel)', r.get('file')=='p-dc3' and s.get('mode')=='flight' and r.get('ownGear') is False and abs(r.get('pitch', 0) + 11.4) < 0.05 and 'drawn level' in s['note'], (r, s['note'][:160]))
    pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(SHOTS, 'v274-aircraft-dc3-flight.png'), clip={'x':0,'y':0,'width':900,'height':640})
    s=pg.evaluate(MOUNT, ['C172', 'TST4', False, 'flight']); r=s.get('real') or {}
    check('…a Cessna 172 keeps its fixed wheels down, and the card says so', r.get('fixedGear') and r.get('ownGear') is None and 'fixed wheels down' in s['note'] and 'wheels up' not in s['note'], (r, s['note'][:160]))
    s=pg.evaluate(MOUNT, ['F16', 'VIPER1', True, None])
    check('…and a military type is said to wear an air force’s colours, not the maker’s plain ones', 'air force’s colours' in s['note'] and 'maker’s plain' not in s['note'], s['note'][:220])
    pg.evaluate("() => window.__v274a?.remove()")
    check('no page errors and no security-policy refusals', not errors and not [c for c in csp if 'WebAssembly' in c or 'eval' in c or 'script-src' in c], (errors[:3], csp[:2]))
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
