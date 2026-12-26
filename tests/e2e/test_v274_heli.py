# SPDX-License-Identifier: AGPL-3.0-only
# v2.74 helicopters: every helicopter is a real, openly licensed 3D model (FlightGear, GPL-2.0) whose rotors are
# separate named parts that turn. Checks the files themselves (each parses, is small enough, names its rotors and
# says which way and how fast they turn, uses no compression that needs WebAssembly), the type table, the figures in
# flightdb, and in the browser that the rotors turn in every view, blur in flight, and stand still when the device
# asks for less motion. Runs with the page's own security policy in force.
import sys, os, re, json, struct, math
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
helis=sorted(f for f in os.listdir(DIR) if re.match(r'h-.*\.glb$', f))
docs={}; bad=[]
for f in helis:
    try: docs[f]=gltf(os.path.join(DIR, f))
    except Exception as e: bad.append((f, str(e)))
check('thirty or more helicopter models, and every one is a well-formed glTF 2 file', len(helis) >= 30 and not bad, (len(helis), bad))
sizes={f: os.path.getsize(os.path.join(DIR, f)) for f in helis}
check('none is over 4 MB and they average under 1.5 MB', max(sizes.values()) < 4e6 and sum(sizes.values()) / len(sizes) < 1.5e6, (max(sizes.values()), sum(sizes.values()) / len(sizes)))
ext=sorted({e for d in docs.values() for e in d.get('extensionsRequired', []) + d.get('extensionsUsed', [])})
check('no compression that needs WebAssembly (no Draco, no meshopt): only quantised numbers and WebP pictures', all(e in ('KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_materials_emissive_strength', 'KHR_texture_transform') for e in ext), ext)
def rotors(d): return [n for n in d['nodes'] if re.match(r'rotor-(main|tail)(-\d+)?$', n.get('name', ''))]
norot=[f for f, d in docs.items() if not any(n['name'].startswith('rotor-main') for n in rotors(d))]
check('every one has its main rotor as a separate named part', not norot, norot)
def good(n):
    x=n.get('extras') or {}; a=x.get('axis')
    return isinstance(a, list) and len(a)==3 and abs(math.sqrt(sum(v * v for v in a)) - 1) < 1e-3 and x.get('kind') in ('main', 'tail') and isinstance(x.get('rpm'), (int, float)) and 100 < x['rpm'] < 7000 and x.get('radius', 0) > 0.2 and len(n.get('children', []))==1 and 'translation' in n
badx=[(f, n['name'], n.get('extras')) for f, d in docs.items() for n in rotors(d) if not good(n)]
check('each rotor says where its hub is, which way its shaft points and how fast the real one turns', not badx, badx[:4])
mainrpm={f: [n['extras']['rpm'] for n in rotors(d) if n['extras']['kind']=='main'] for f, d in docs.items()}
check('main rotor speeds are believable (150 to 550 turns a minute; tail rotors faster)', all(150 <= r <= 550 for v in mainrpm.values() for r in v) and all(n['extras']['rpm'] >= 600 for d in docs.values() for n in rotors(d) if n['extras']['kind']=='tail'), {f: v for f, v in mainrpm.items() if not all(150 <= r <= 550 for r in v)})
two=lambda f: sum(1 for n in rotors(docs[f]) if n['extras']['kind']=='main')
check('the Chinook, the Ka-50 and the V-22 each have two main rotors, turning opposite ways', all(two(f)==2 for f in ('h-ch47.glb', 'h-ka50.glb', 'h-v22.glb')) and all((lambda r: sum(a * b for a, b in zip(r[0]['extras']['axis'], r[1]['extras']['axis'])) < -0.9)([n for n in rotors(docs[f]) if n['extras']['kind']=='main']) for f in ('h-ch47.glb', 'h-ka50.glb', 'h-v22.glb')), {f: [n['extras'] for n in rotors(docs[f])] for f in ('h-ch47.glb', 'h-ka50.glb', 'h-v22.glb') if f in docs})
blur=[(f, n['name']) for f, d in docs.items() for n in d['nodes'] if re.search(r'blur|disc|disk|propdisc', n.get('name', ''), re.I)]
check('the source models’ own painted blur discs are left out (the app draws the blur itself)', not blur, blur[:5])
tool=open(os.path.join(ROOT, 'tools/build-heli-models.py'), encoding='utf8').read()
check('the build tool lists every helicopter file, so each can be rebuilt', all(f"'{f[:-4]}'" in tool for f in helis), [f for f in helis if f"'{f[:-4]}'" not in tool])
fdb=open(os.path.join(ROOT, 'site/app/js/flightdb.js'), encoding='utf8').read()
check('flightdb has the helicopters’ figures (rotor diameter, not “wingspan”)', all(re.search(r"\b%s: H\('" % t, fdb) for t in ('R22', 'B407', 'EC35', 'AS65', 'S76', 'H47', 'H53', 'H64', 'MI24', 'KA50', 'ALO3', 'GAZL', 'EXPL', 'V22')) and 'rotor' in fdb)
errors=[]; csp=[]
MOUNT="""async ([ty, alt, kt, mode]) => { const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb(); window.__h?.remove();
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;width:900px;z-index:9999;background:#000'; document.body.append(box); window.__h = box;
  const pv = await import('/app/js/planeview.js'); const P = pv.mountPlaneView(box, { lat: 51.47, lng: -0.45, altFt: alt, ground: alt === 0, kt, vs: 0, trk: 90, call: 'GBHEL', type: ty, cat: 8 }); window.__P = P;
  for (let i = 0; i < 80 && P.stats().realWanted && !P.stats().real && !P.stats().realErr; i++) await new Promise((r) => setTimeout(r, 500));
  if (mode) box.querySelector(`[data-pv="${mode}"]`).click();
  await new Promise((r) => setTimeout(r, 900)); const s = P.stats(); s.note = box.querySelector('.pv-note')?.textContent ?? '';
  // v2.77: wait for the next drawn frame rather than a fixed 300 ms (the GitHub runner draws a frame far less often);
  // up to 6 s, then take what there is (a rotor held still by "reduce motion" never changes)
  const a0 = JSON.stringify((s.rotors?.list ?? []).map((x) => x.angle));
  for (let i = 0; i < 30; i++) { await new Promise((r) => setTimeout(r, 200)); s.later = P.stats().rotors; if (i >= 1 && JSON.stringify((s.later?.list ?? []).map((x) => x.angle)) !== a0) break; }
  return s; }"""
def turned(s):
    a=(s.get('rotors') or {}).get('list') or []; b=(s.get('later') or {}).get('list') or []
    return bool(a) and len(a)==len(b) and all(x['angle'] != y['angle'] and x['q'] != y['q'] for x, y in zip(a, b))
def still(s):
    a=(s.get('rotors') or {}).get('list') or []; b=(s.get('later') or {}).get('list') or []
    return bool(a) and all(x['angle']==y['angle'] and x['q']==y['q'] for x, y in zip(a, b))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.boot", timeout=60000)
    check('the page’s own security policy is in force for this run', pg.evaluate("() => !!document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')"))
    # ---------------------------------------------------------------- the type table
    t=pg.evaluate("""async () => { const pm = await import('/app/js/planemodels.js'); const p3 = await import('/app/js/planes3d.js'); const fdb = await import('/app/js/flightdb.js'); await fdb.loadFlightDb();
      const out = { map: {}, heliTypes: [], notHeli: [], specs: {} };
      for (const ty of Object.keys(pm.REAL)) { const m = pm.realModel(ty); if (!pm.isHeliFile(m.file)) continue; out.heliTypes.push([ty, m.file, m.as ?? null]); if (p3.classify({ type: ty }).cls !== 'heli') out.notHeli.push(ty); }
      for (const ty of ['R44', 'R22', 'B06', 'B407', 'B412', 'EC35', 'EC45', 'AS50', 'AS65', 'AS32', 'A139', 'S76', 'S92', 'H60', 'H47', 'H53S', 'H64', 'MI24', 'KA50', 'V22', 'EC30', 'B105', 'GAZL', 'ALO3', 'EXPL', 'H500', 'TIGR', 'R66', 'A109']) { const m = pm.realModel(ty); out.map[ty] = [m?.file ?? null, m?.as ?? null]; }
      for (const ty of ['R44', 'EC35', 'H47', 'S92', 'V22']) { const i = fdb.model(ty); out.specs[ty] = i && { name: i.name, overall: i.overall ?? null, rotor: i.rotor ?? null, length: i.length ?? null, span: i.span ?? null, heli: i.heli ?? false }; }
      return out; }""")
    m=t['map']
    own={'R44': 'h-r44', 'R22': 'h-r22', 'B06': 'h-b206', 'B407': 'h-b407', 'B412': 'h-b412', 'EC35': 'h-ec135', 'EC45': 'h-ec145', 'AS50': 'h-as350', 'AS65': 'h-as365', 'AS32': 'h-as332', 'A139': 'h-aw139', 'S76': 'h-s76', 'H60': 'h-uh60', 'H47': 'h-ch47', 'H53S': 'h-ch53', 'H64': 'h-ah64', 'MI24': 'h-mi24', 'KA50': 'h-ka50', 'V22': 'h-v22', 'EC30': 'h-ec130', 'B105': 'h-bo105', 'GAZL': 'h-gazelle', 'ALO3': 'h-alo3', 'EXPL': 'h-md900', 'TIGR': 'h-tiger'}
    check('each common type gets its own model (R44, Bell 407, H135, AW139, S-76, Chinook, Apache…) and says so plainly', all(m[k]==[v, None] for k, v in own.items()), {k: m[k] for k, v in own.items() if m[k] != [v, None]})
    check('a type with no model of its own borrows a named close relative (S-92, R66, AW109, MD 500)', m['S92'][0]=='h-uh60' and 'Black Hawk' in m['S92'][1] and m['R66'][0]=='h-r44' and 'R44' in m['R66'][1] and m['A109'][0]=='h-aw139' and m['A109'][1] and m['H500'][0]=='h-md500' and m['H500'][1], {k: m[k] for k in ('S92', 'R66', 'A109', 'H500')})
    files={f for _, f, _ in t['heliTypes']}
    check('every helicopter type in the table points at a file that exists, and every file is used', all(f + '.glb' in helis for f in files) and all(h[:-4] in files for h in helis) and len(t['heliTypes']) >= 70, (len(t['heliTypes']), sorted(f for f in files if f + '.glb' not in helis), [h for h in helis if h[:-4] not in files]))
    check('…and every one of those types is classed as a helicopter', not t['notHeli'], t['notHeli'])
    sp=t['specs']
    check('flightdb gives a helicopter its overall length and rotor diameter, never a “wingspan”', all(sp[k] and sp[k]['heli'] and sp[k]['rotor'] and sp[k]['length'] is None and sp[k]['span'] is None for k in sp) and sp['R44']['overall']==11.66 and sp['H47']['rotor']==18.29, sp)
    # ---------------------------------------------------------------- every model loads, to scale, rotors found
    L=pg.evaluate("""async (types) => { const pm = await import('/app/js/planemodels.js'); const fdb = await import('/app/js/flightdb.js'); const out = {};
      for (const ty of types) { try { const i = fdb.model(ty); const r = await pm.loadRealModel(ty, { length: i?.overall ?? null, cls: 'heli' }); let tris = 0; r.group.traverse((o) => { if (o.isMesh && !/-disc$/.test(o.name)) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
        out[ty] = { file: r.file, L: r.L, S: r.S, H: r.H, tris, rotors: r.rotors.list.map((x) => [x.name, x.kind, x.rpm, x.radius]), overall: i?.overall ?? null, rotor: i?.rotor ?? null, gear: !!r.gear }; } catch (e) { out[ty] = { err: String(e) }; } } return out; }""", [k for k, f, a in t['heliTypes'] if a is None])
    errs={k: v for k, v in L.items() if 'err' in v}
    check('every helicopter model loads in the app with its rotors found', not errs and all(any(r[1]=='main' for r in v['rotors']) for v in L.values()) and len({v['file'] for v in L.values()}) >= 30, errs or {k: v['rotors'] for k, v in L.items() if not any(r[1]=='main' for r in v['rotors'])})
    check('each is a detailed model (over 5,000 triangles)', all(v['tris'] > 5000 for v in L.values()), {k: int(v['tris']) for k, v in L.items() if v['tris'] <= 5000})
    offL={k: (round(v['L'], 2), v['overall']) for k, v in L.items() if v['overall'] and abs(v['L'] - v['overall']) > 0.05}
    check('each is as long, rotors turning, as the maker says', not offL, offL)
    offR={k: (round(2 * max(r[3] for r in v['rotors'] if r[1]=='main'), 2), v['rotor']) for k, v in L.items() if v['rotor'] and abs(2 * max(r[3] for r in v['rotors'] if r[1]=='main') / v['rotor'] - 1) > 0.12}
    check('…and its main rotor comes out within 12% of the real diameter (a check on the model’s proportions)', not offR, offR)
    check('heights are believable (2 to 9.5 m)', all(2 < v['H'] < 9.5 for v in L.values()), {k: round(v['H'], 1) for k, v in L.items() if not 2 < v['H'] < 9.5})
    # ---------------------------------------------------------------- the rotors turn
    s=pg.evaluate(MOUNT, ['EC35', 0, 0, None])
    pg.screenshot(path=os.path.join(SHOTS, 'v274-heli-close.png'), clip={'x':0,'y':0,'width':900,'height':560})
    r=s.get('rotors') or {}
    check('the H135 (EC135) is shown as its own model with a main rotor and a tail rotor', (s.get('real') or {}).get('file')=='h-ec135' and sorted(x['kind'] for x in r.get('list', []))==['main', 'tail'], (s.get('real'), r))
    check('Close up: the rotors turn (their angle changes from frame to frame)', r.get('look')=='idle' and turned(s), r)
    check('…slowly enough to follow, with the blades solid and only a faint disc', all(x['blade']==1 and 0 < x['disc'] < 0.2 for x in r.get('list', [])), r)
    check('…and the note says so, with the real speed', 'turn slowly here' in s['note'] and '395 times a minute' in s['note'] and 'helicopter' in s['note'] and 'wingspan' not in s['note'], s['note'])
    check('it stands on its own skids (no added wheels)', not s.get('gear'), s.get('gear'))
    s=pg.evaluate(MOUNT, ['H47', 1500, 110, 'flight'])
    pg.screenshot(path=os.path.join(SHOTS, 'v274-heli-flight.png'), clip={'x':0,'y':0,'width':900,'height':560})
    r=s.get('rotors') or {}; f=s.get('flight') or {}
    check('In flight: a Chinook’s two rotors are a blur (faint blades inside a translucent disc) and still turning', r.get('look')=='flight' and len(r.get('list', []))==2 and turned(s) and all(x['blade'] < 0.5 and x['disc'] > 0.2 for x in r['list']), r)
    check('…nose a few degrees down as helicopters fly, no contrail, plain ground below', -6 <= f.get('pitch', 9) < -1 and f.get('trails')==0 and 'nose down' in s['note'] and 'plain ground' in s['note'] and 'contrail' not in s['note'], (f.get('pitch'), f.get('trails'), s['note'][:200]))
    li=f.get('lights') or {}
    check('…its side lights sit on the body, not out on a rotor tip', li.get('left') and li.get('right') and abs(li['left'][0]) < 4 and abs(li['right'][0]) < 4, li)
    s=pg.evaluate(MOUNT, ['R44', 800, 5, 'flight'])
    check('a helicopter that is barely moving is shown hovering, level', (s.get('flight') or {}).get('pitch')==0 and 'hovering' in s['note'], ((s.get('flight') or {}).get('pitch'), s['note'][:120]))
    s=pg.evaluate(MOUNT, ['KA50', 3000, 120, 'ground'])
    check('From the ground: the rotors still turn (two on one mast for the Ka-50)', (s.get('real') or {}).get('file')=='h-ka50' and turned(s) and len(s['rotors']['list'])==2, s.get('rotors'))
    s=pg.evaluate(MOUNT, ['S76', 1200, 90, 'bino'])
    check('Binoculars: the rotors turn there too', (s.get('real') or {}).get('file')=='h-s76' and turned(s), s.get('rotors'))
    s=pg.evaluate(MOUNT, [None, 1500, 80, None])
    check('a helicopter that sends no type is still the commonest one, the H125, with turning rotors, and says so', (s.get('real') or {}).get('file')=='h-as350' and 'does not say which type' in s['note'] and turned(s), (s.get('real'), s['note'][:160]))
    s=pg.evaluate(MOUNT, ['V22', 9000, 220, 'flight'])
    check('the V-22 is called a tiltrotor and its note is honest about how it is drawn', (s.get('real') or {}).get('file')=='h-v22' and 'tiltrotor' in s['note'] and 'nose down' not in s['note'] and 'rotors up' in s['note'], s['note'][:300])
    s=pg.evaluate(MOUNT, ['S92', 0, 0, None])
    check('a borrowed relative says which it is and that it is scaled to this type’s length', (s.get('real') or {}).get('file')=='h-uh60' and 'its close relative the' in s['note'] and 'scaled to this type’s length' in s['note'] and abs(s['real']['L'] - 20.88) < 0.05, (s.get('real'), s['note'][:220]))
    s=pg.evaluate(MOUNT, ['NH90', 0, 0, None])
    check('a type drawn with a helicopter that is not its relative (the NH90 as a Black Hawk) says so, and does not call it a relative', (s.get('real') or {}).get('file')=='h-uh60' and 'not a relative' in s['note'] and 'close relative' not in s['note'], s['note'][:260])
    s=pg.evaluate(MOUNT, ['B738', 0, 0, None])
    check('an airliner is untouched: no rotors, wheels down on the apron', s.get('rotors') is None and (s.get('real') or {}).get('file') and 'helicopter' not in s['note'], (s.get('real'), s.get('rotors')))
    pg.evaluate("() => window.__h?.remove()")
    ctx.close()
    # ---------------------------------------------------------------- less motion asked for
    ctx=b.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce'); pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text else None)
    pg.goto('http://localhost:8765/app/#@20,80,3.2&l=', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe && gia.boot", timeout=60000)
    s=pg.evaluate(MOUNT, ['EC35', 0, 0, None]); r=s.get('rotors') or {}
    check('with “reduce motion” on the rotors stand still, blades solid, no disc', r.get('look')=='stop' and still(s) and all(x['disc']==0 and x['blade']==1 for x in r.get('list', [])), r)
    check('…and the note says why, and how fast the real one turns', 'asks for less motion' in s['note'] and '395 times a minute' in s['note'], s['note'])
    s=pg.evaluate(MOUNT, ['H47', 1500, 110, 'flight'])
    check('…in flight too', (s.get('rotors') or {}).get('look')=='stop' and still(s), s.get('rotors'))
    pg.evaluate("() => window.__h?.remove()")
    check('no script errors', not errors, errors[:3])
    check('nothing was blocked by the page’s security policy (no WebAssembly, no eval, no inline script)', not csp, csp[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
