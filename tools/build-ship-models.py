#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Build the real ship models (site/app/models/ships/*.glb) from FlightGear's base data (v2.74).

FlightGear's ships are AC3D files (Models/Maritime and Models/Geometry of gitlab.com/flightgear/fgdata, GNU GPL with the
version 2 text in its LICENSE.md; many were converted by FlightGear from the Naval Postgraduate School's SAVAGE archive, whose own notice is a
three-clause BSD one). This reads each chosen model's AC3D file(s), leaves out everything that is not the vessel
(wakes, bow waves, light cones, flags, crew, glide-path aids), turns it into the atlas's ship frame and writes one
glTF 2.0 binary per ship. glTF-Transform then welds, quantizes and compresses it (no meshopt, no Draco: the app's
Content Security Policy allows no WebAssembly).

    mkdir -p /home/user/work/src/ships/dl /home/user/work/src/ships/fgdata && cd /home/user/work/src/ships
    for p in Models/Maritime Models/Geometry; do curl -L -o dl/$(echo $p | tr / _).zip \
        "https://gitlab.com/api/v4/projects/flightgear%2Ffgdata/repository/archive.zip?path=$p&sha=<commit>"; done
    (cd fgdata && unzip -q ../dl/Models_Maritime.zip && unzip -q ../dl/Models_Geometry.zip \
        && ln -s fgdata-*-Models-Maritime/Models/Maritime M && ln -s fgdata-*-Models-Geometry/Models/Geometry G)
    python3 -I tools/build-ship-models.py /home/user/work/src/ships/fgdata          # writes ../out/*.glb and ../out/ships.json
    mkdir -p /home/user/work/src/ships/opt
    for f in /home/user/work/src/ships/out/*.glb; do n=$(basename "$f")
        x=; [ $n = cruiser-ticonderoga.glb ] && x='--simplify-error 0.0004'   # 180,059 -> 102,117 triangles, to stay under 4 MB
        npx -y @gltf-transform/cli@4 optimize "$f" /home/user/work/src/ships/opt/$n --compress quantize --texture-compress webp --texture-size 1024 $x
        python3 -I tools/build-ship-models.py x --pack /home/user/work/src/ships/opt/$n site/app/models/ships/$n; done   # normals to bytes, UVs to 16 bits

    python3 -I tools/build-ship-models.py <fgdata> --inspect M/Military/LHA1.ac     # list a file's objects and sizes

Frames. AC3D is y-up; FlightGear's model frame is x aft, y to starboard, z up (an AC point (x, y, z) is (x, -z, y)
there). The atlas's ship glTF frame (shipmodels.js turns it into shipview's): +X towards the bow, +Y up, +Z to
starboard, metres, the origin amidships on the centre line AT THE WATERLINE (y = 0 is the sea). Each entry below says
where the source's waterline is (`wl`, metres up in the source; FlightGear places these models with z = 0 at sea
level, which was checked against each hull's boot topping or draught in the renders) and whether the source's bow
points the other way (`flip`).
"""
import io, json, math, os, re, struct, sys
from PIL import Image

# Parts that are not the vessel itself, whatever the model.
SKIP = re.compile(r'wake|sillage|bow[-_ ]?wave|foam|spray|smoke|steam|glide|flols|wave-?off|cut[-_]?light|datum|light[-_ ]?cone|halo|'
                  r'^flag|ensign|foxtrot|golf|crew|person|people|pilot|shadow|collision|wire[-_ ]?contact|catapult[-_ ]?contact|hot[-_ ]?spot|'
                  r'^sea$|^water$|^ocean$|rembrandt|lightmap|procedural', re.I)

# ship(file name, [(AC3D file relative to the fgdata folder, objects to leave out or None, objects to keep or None)],
#      what the model really is, the real ship's (length overall, beam, draught) in metres, options)
#   flip: the source's bow is at +x of FlightGear's frame (not −x); mirror: the source is left-handed;
#   wl: the source height of the waterline (m; 0, FlightGear's sea level, unless said); scale_to: bring a source in
#   other units to this length (m); centre_beam: the source is not on its own centre line; skip: more names to leave out.
SHIPS = []
def ship(name, files, what, real, **kw): SHIPS.append((name, files, what, real, kw))

def mat4_mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def ident(): return [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)]
def apply(m, p): return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] + m[i][3] for i in range(3)]

def find_ci(base, rel):
    p = base
    for part in rel.replace('\\', '/').split('/'):
        if part in ('', '.'): continue
        if not os.path.isdir(p): return None
        hit = next((d for d in os.listdir(p) if d == part), None) or next((d for d in os.listdir(p) if d.lower() == part.lower()), None)
        if not hit: return None
        p = os.path.join(p, hit)
    return p

# ------------------------------------------------------------------ AC3D (as in tools/build-heli-models.py, plus crease angles)
def parse_ac(path, skip=None):
    lines = open(path, encoding='latin-1').read().splitlines(); i = 1; mats = []
    def tok(s): return re.findall(r'"[^"]*"|\S+', s)
    while i < len(lines) and not lines[i].startswith('OBJECT'):
        if lines[i].startswith('MATERIAL'):
            t = tok(lines[i]); g = lambda k, n=3: [float(x) for x in t[t.index(k) + 1:t.index(k) + 1 + n]]
            mats.append({'rgb': g('rgb'), 'emis': g('emis') if 'emis' in t else [0, 0, 0], 'spec': g('spec') if 'spec' in t else [0, 0, 0],
                         'shi': g('shi', 1)[0] if 'shi' in t else 0, 'trans': g('trans', 1)[0] if 'trans' in t else 0.0, 'name': t[1].strip('"')})
        i += 1
    objs = []
    def read_obj(i, parentM, hidden, path_names):
        o = {'name': '', 'tex': None, 'verts': [], 'surfs': [], 'loc': [0, 0, 0], 'rot': None, 'texrep': (1, 1), 'texoff': (0, 0), 'crease': 45.0}
        i += 1; kids = 0
        while i < len(lines):
            t = tok(lines[i])
            if not t: i += 1; continue
            k = t[0]
            if k == 'name': o['name'] = t[1].strip('"')
            elif k == 'texture': o['tex'] = t[1].strip('"') if len(t) > 1 else None
            elif k == 'texrep': o['texrep'] = (float(t[1]), float(t[2]))
            elif k == 'texoff': o['texoff'] = (float(t[1]), float(t[2]))
            elif k == 'loc': o['loc'] = [float(x) for x in t[1:4]]
            elif k == 'rot': o['rot'] = [float(x) for x in t[1:10]]
            elif k == 'crease': o['crease'] = float(t[1])
            elif k == 'data':
                n = int(t[1]); i += 1; got = len(lines[i]) if i < len(lines) else 0
                while got < n and i + 1 < len(lines): i += 1; got += 1 + len(lines[i])
            elif k == 'numvert':
                n = int(t[1]); o['verts'] = [[float(x) for x in lines[i + 1 + j].split()[:3]] for j in range(n)]; i += n
            elif k == 'numsurf':
                n = int(t[1]); i += 1
                for _ in range(n):
                    flags = int(tok(lines[i])[1], 0); i += 1; mat = 0
                    while not lines[i].startswith('refs'):
                        if lines[i].startswith('mat'): mat = int(lines[i].split()[1])
                        i += 1
                    r = int(lines[i].split()[1]); refs = [lines[i + 1 + j].split() for j in range(r)]; i += r + 1
                    o['surfs'].append((flags, mat, [(int(a[0]), float(a[1]) if len(a) > 1 else 0.0, float(a[2]) if len(a) > 2 else 0.0) for a in refs]))
                continue
            elif k == 'kids':
                kids = int(t[1]); i += 1; break
            i += 1
        L = ident()
        if o['rot']:
            r = o['rot']; L = [[r[0], r[3], r[6], 0], [r[1], r[4], r[7], 0], [r[2], r[5], r[8], 0], [0, 0, 0, 1]]
        L[0][3], L[1][3], L[2][3] = o['loc']
        Mo = mat4_mul(parentM, L)
        hide = hidden or bool(SKIP.search(o['name'])) or bool(skip and skip.search(o['name']))
        o['path'] = '/'.join(path_names + [o['name']]); o['hidden'] = hide; o['M'] = Mo
        if o['verts'] and o['surfs']: objs.append(o)
        for _ in range(kids): i = read_obj(i, Mo, hide, path_names + [o['name']])
        return i
    while i < len(lines):
        if lines[i].startswith('OBJECT'): i = read_obj(i, ident(), False, [])
        else: i += 1
    return mats, objs

AC2FG = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]       # AC (x, y, z) -> FlightGear (x, -z, y)
FG2SHIP = [[-1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]     # FlightGear (x aft, y starboard, z up) -> glTF (+X bow, +Y up, +Z starboard)
FLIP = [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]]       # half a turn about the vertical

def newell(pts):
    nx = ny = nz = 0.0
    for k in range(len(pts)):
        p, q = pts[k], pts[(k + 1) % len(pts)]
        nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1])
    l = math.sqrt(nx * nx + ny * ny + nz * nz)
    return ([nx / l, ny / l, nz / l], l) if l > 1e-12 else ([0.0, 1.0, 0.0], 0.0)

def inspect(base, rel):
    mats, objs = parse_ac(os.path.join(base, rel))
    lo = [1e9] * 3; hi = [-1e9] * 3
    for o in objs:
        W = mat4_mul(AC2FG, o['M']); V = [apply(W, v) for v in o['verts']]
        a = [min(v[k] for v in V) for k in range(3)]; b = [max(v[k] for v in V) for k in range(3)]
        if not o['hidden']:
            lo = [min(lo[k], a[k]) for k in range(3)]; hi = [max(hi[k], b[k]) for k in range(3)]
        print(f"{'-' if o['hidden'] else ' '} {o['path'][:60]:60s} v={len(o['verts']):6d} s={len(o['surfs']):6d} tex={os.path.basename(o['tex'] or '-'):24s} x[{a[0]:8.1f},{b[0]:8.1f}] y[{a[1]:7.1f},{b[1]:7.1f}] z[{a[2]:7.1f},{b[2]:7.1f}]")
    print('kept box (FlightGear frame: x aft, y starboard, z up):', [round(v, 2) for v in lo], [round(v, 2) for v in hi], 'L=%.1f B=%.1f H=%.1f' % (hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]))

def build(base, name, files, what, real, kw, outdir):
    groups = {}; tris = 0; nparts = 0; left = []; todo = []
    for rel, fskip, fonly in files:
        ac = os.path.join(base, rel); extra = kw.get('skip')
        skip = re.compile('|'.join(x for x in (fskip, extra) if x), re.I) if (fskip or extra) else None
        mats, objs = parse_ac(ac, skip)
        for o in objs:
            if o['hidden'] or (fonly and not re.search(fonly, o['path'], re.I)): left.append(o['name']); continue
            W = mat4_mul(AC2FG, o['M']); todo.append((ac, mats, o, [apply(W, v) for v in o['verts']]))
    if not todo: print(f'{name}: nothing kept'); return None
    # which way the source lies: FlightGear's own ships have x aft; the SAVAGE conversions kept their own axes and units
    ext = [max(v[k] for _, _, _, V in todo for v in V) - min(v[k] for _, _, _, V in todo for v in V) for k in range(3)]
    R = FG2SHIP
    if kw.get('axis', 'auto') == 'y' or (kw.get('axis', 'auto') == 'auto' and ext[1] > ext[0] * 1.2):
        R = mat4_mul(R, [[0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])  # the source's length runs along y: a quarter turn
    if kw.get('flip'): R = mat4_mul(FLIP, R)
    if kw.get('mirror'): R = mat4_mul([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 0], [0, 0, 0, 1]], R)  # a source drawn left-handed (island on the wrong side)
    sc = 1.0
    if kw.get('scale_to'): sc = kw['scale_to'] / max(ext[0], ext[1])  # a source in feet or arbitrary units, brought to the real length
    elif kw.get('scale'): sc = kw['scale']
    for ac, mats, o, Vfg in todo:
            nparts += 1
            V = [[c * sc for c in apply(R, v)] for v in Vfg]
            tex = None
            if o['tex']:
                tp = find_ci(os.path.dirname(ac), o['tex']) or find_ci(os.path.dirname(ac), os.path.basename(o['tex']))
                if tp and not os.path.exists(tp): tp = None
                if not tp:  # an SGI .rgb named where a .png was shipped, or the other way round
                    stem = os.path.splitext(os.path.basename(o['tex']))[0]
                    for ext2 in ('.png', '.rgb', '.jpg'):
                        q = find_ci(os.path.dirname(ac), stem + ext2)
                        if q: tp = q; break
                tex = tp
            faces = []
            for flags, mi, refs in o['surfs']:
                if flags & 0xF or len(refs) < 3: continue  # lines, not faces
                pts = [V[r[0]] for r in refs]; n, area = newell(pts)
                if area <= 0: continue
                if kw.get('mirror'): n = [-c for c in n]; refs = refs[::-1]
                faces.append((flags, mi, refs, n, area))
            # smooth shading as AC3D does it: a vertex shares the normals of the smooth faces round it that lie within
            # the object's crease angle of this face
            cosc = math.cos(math.radians(min(180.0, max(0.0, o['crease']))))
            vf = {}
            for fi, (flags, mi, refs, n, area) in enumerate(faces):
                if flags & 0x10:
                    for r in refs: vf.setdefault(r[0], []).append(fi)
            su, sv = o['texrep']; ou, ov = o['texoff']
            for fi, (flags, mi, refs, n, area) in enumerate(faces):
                m = mats[mi] if mi < len(mats) else {'rgb': [0.8, 0.8, 0.8], 'trans': 0, 'emis': [0, 0, 0], 'spec': [0, 0, 0], 'shi': 0}
                if kw.get('skip_rgb') and not tex and tuple(round(c, 3) for c in m['rgb']) in kw['skip_rgb']: continue  # helper surfaces in one flat colour
                key = (tex or '', tuple(round(c, 3) for c in m['rgb']), round(m['trans'], 2), bool(flags & 0x20), round(min(1.0, max(m['spec'])), 1) if m.get('shi', 0) > 40 else 0.0)
                g = groups.setdefault(key, {'P': [], 'N': [], 'T': []})
                def vn(r):
                    if not (flags & 0x10): return n
                    ax = ay = az = 0.0
                    for fj in vf.get(r[0], ()):
                        nj = faces[fj][3]
                        if nj[0] * n[0] + nj[1] * n[1] + nj[2] * n[2] >= cosc:
                            w = faces[fj][4]; ax += nj[0] * w; ay += nj[1] * w; az += nj[2] * w
                    l = math.sqrt(ax * ax + ay * ay + az * az)
                    return [ax / l, ay / l, az / l] if l > 1e-12 else n
                for k in range(1, len(refs) - 1):  # a fan (AC3D faces are nearly all triangles and convex quads)
                    for r in (refs[0], refs[k], refs[k + 1]):
                        g['P'].extend(V[r[0]]); g['N'].extend(vn(r)); g['T'].extend([r[1] * su + ou, 1.0 - (r[2] * sv + ov)])
                    tris += 1
    # centre: amidships on the centre line, the waterline at y = 0
    xs = [v for g in groups.values() for v in g['P'][0::3]]; ys = [v for g in groups.values() for v in g['P'][1::3]]; zs = [v for g in groups.values() for v in g['P'][2::3]]
    if not xs: print(f'{name}: nothing kept'); return None
    cx = (min(xs) + max(xs)) / 2; wl = float(kw.get('wl', 0.0)); cz = kw.get('cz')
    if kw.get('wl_frac') is not None: wl = min(ys) + (max(ys) - min(ys)) * kw['wl_frac']  # a source with no sea level of its own
    if cz is None: cz = (min(zs) + max(zs)) / 2 if kw.get('centre_beam') else 0.0
    for g in groups.values():
        P = g['P']
        for i in range(0, len(P), 3): P[i] -= cx; P[i + 1] -= wl; P[i + 2] -= cz
    L = max(xs) - min(xs); B = max(zs) - min(zs); top = max(ys) - wl; keel = wl - min(ys)
    info = {'file': name, 'what': what, 'modelL': round(L, 2), 'modelB': round(B, 2), 'modelDraught': round(keel, 2), 'modelTop': round(top, 2),
            'real': real, 'credit': kw.get('credit'), 'tris': tris, 'parts': nparts, 'source': [f for f, *_ in files]}
    write_glb(name, groups, outdir, what, kw.get('licence', 'FlightGear fgdata, GNU GPL (version 2 text in its LICENSE.md)'), kw.get('texfix'))
    print(f"{name}: {tris:,} triangles from {nparts} objects; L {L:.1f} m, B {B:.1f} m, draught {keel:.1f} m, top {top:.1f} m (left out {len(left)}: {sorted(set(left))[:14]})")
    return info

def write_glb(name, groups, outdir, label, licence, texfix=None):
    buf = bytearray(); views = []; accs = []; prims = []; images = []; textures = []; materials = []; texidx = {}
    def add_view(data, target=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); buf.extend(data); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, n, kind):
        bv = add_view(struct.pack('<%df' % len(arr), *arr), 34962); acc = {'bufferView': bv, 'componentType': 5126, 'count': n, 'type': kind}
        if kind == 'VEC3': acc['min'] = [min(arr[i::3]) for i in range(3)]; acc['max'] = [max(arr[i::3]) for i in range(3)]
        accs.append(acc); return len(accs) - 1
    def tex_of(path):
        if path in texidx: return texidx[path]
        try: im = Image.open(path); im.load()
        except Exception: texidx[path] = None; return None
        fix = (texfix or {}).get(os.path.basename(path))
        if fix: im = fix(im.convert('RGB'))  # a change to the source's texture (said in CREDITS.md under "Changes made")
        alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        if alpha:
            im = im.convert('RGBA'); lo, _ = im.getchannel('A').getextrema()
            if lo >= 250: alpha = False
        im = im.convert('RGBA' if alpha else 'RGB'); s = 2048 / max(im.size)
        if s < 1: im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        b = io.BytesIO(); (im.save(b, 'PNG') if alpha else im.save(b, 'JPEG', quality=90)); bv = add_view(b.getvalue())
        images.append({'bufferView': bv, 'mimeType': 'image/png' if alpha else 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
        texidx[path] = (len(textures) - 1, alpha); return texidx[path]
    for (tex, rgb, tr, two, spec), g in groups.items():
        n = len(g['P']) // 3
        if not n: continue
        pa = add_acc(g['P'], n, 'VEC3'); na = add_acc(g['N'], n, 'VEC3')
        mat = {'pbrMetallicRoughness': {'baseColorFactor': [*rgb, 1.0 - tr], 'metallicFactor': 0.0, 'roughnessFactor': 0.75 - 0.35 * spec}, 'doubleSided': True}
        t = tex_of(tex) if tex else None
        attrs = {'POSITION': pa, 'NORMAL': na}
        if t:
            attrs['TEXCOORD_0'] = add_acc(g['T'], n, 'VEC2'); mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': t[0]}
            # AC3D multiplies the texture by the material colour; near-white stays white
            mat['pbrMetallicRoughness']['baseColorFactor'] = [*(rgb if min(rgb) < 0.75 else (1, 1, 1)), 1.0 - tr]
        if tr > 0.05: mat['alphaMode'] = 'BLEND'
        elif t and t[1]: mat['alphaMode'] = 'MASK'; mat['alphaCutoff'] = 0.4
        materials.append(mat); prims.append({'attributes': attrs, 'material': len(materials) - 1})
    gl = {'asset': {'version': '2.0', 'generator': 'GIA build-ship-models.py', 'copyright': f'{label}: {licence}'},
          'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}], 'meshes': [{'primitives': prims}],
          'materials': materials, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if images: gl['images'] = images; gl['textures'] = textures; gl['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(buf) % 4: buf.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(outdir, exist_ok=True); open(os.path.join(outdir, name + '.glb'), 'wb').write(out)


# ------------------------------------------------------------------ packing (after glTF-Transform)
def pack(src, dst):
    """Make an optimized glb smaller without WebAssembly decoders: normals as signed bytes, texture coordinates as
    unsigned 16-bit numbers scaled back by KHR_texture_transform (one per material), every accessor in its own view."""
    f = open(src, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + n]); bin0 = f[20 + n + 8:]
    CS = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def read(ai):
        a = j['accessors'][ai]; bv = j['bufferViews'][a['bufferView']]; c, sz = CS[a['componentType']]; k = NC[a['type']]
        st = bv.get('byteStride') or sz * k; off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        return [struct.unpack_from('<%d%s' % (k, c), bin0, off + i * st) for i in range(a['count'])]
    roles = {}; mat_of = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, ai in p['attributes'].items(): roles.setdefault(ai, set()).add(k); mat_of.setdefault(ai, set()).add(p.get('material'))
            if 'indices' in p: roles.setdefault(p['indices'], set()).add('idx')
    buf = bytearray(); views = []
    def view(data, target=None, align=4):
        while len(buf) % align: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data)}
        if target: v['target'] = target
        buf.extend(data); views.append(v); return len(views) - 1
    used = set()
    for ai, a in enumerate(j['accessors']):
        if 'bufferView' not in a: continue
        rows = read(ai); c, sz = CS[a['componentType']]; k = NC[a['type']]; r = roles.get(ai, set())
        if r == {'NORMAL'} and a['componentType'] == 5122:
            rows = [tuple(max(-127, min(127, round(x / 32767 * 127))) for x in row) for row in rows]; a['componentType'] = 5120; a['normalized'] = True; c = 'b'
            rows = [row + (0,) for row in rows]; data = b''.join(struct.pack('<4b', *row) for row in rows)  # four bytes a vertex: attributes must start on a 4-byte boundary
            bv = view(data, 34962); views[bv]['byteStride'] = 4; a['bufferView'] = bv; a.pop('byteOffset', None); continue
        if r == {'TEXCOORD_0'} and a['componentType'] == 5126 and len(mat_of[ai]) == 1 and next(iter(mat_of[ai])) is not None and next(iter(mat_of[ai])) not in used:
            mi = next(iter(mat_of[ai])); tex = j['materials'][mi].get('pbrMetallicRoughness', {}).get('baseColorTexture')
            if tex is not None and 'extensions' not in tex and rows:
                lo = [min(row[i] for row in rows) for i in range(2)]; hi = [max(row[i] for row in rows) for i in range(2)]; rg = [max(1e-6, hi[i] - lo[i]) for i in range(2)]
                if max(rg) < 60:
                    used.add(mi); tex['extensions'] = {'KHR_texture_transform': {'offset': lo, 'scale': rg}}
                    rows = [tuple(round((row[i] - lo[i]) / rg[i] * 65535) for i in range(2)) for row in rows]
                    a['componentType'] = 5123; a['normalized'] = True; a.pop('min', None); a.pop('max', None); c = 'H'
        data = b''.join(struct.pack('<%d%s' % (k, c), *row) for row in rows)
        bv = view(data, 34963 if r == {'idx'} else 34962 if r else None); a['bufferView'] = bv; a.pop('byteOffset', None)
    for im in j.get('images', []):
        b0 = j['bufferViews'][im['bufferView']]; im['bufferView'] = view(bin0[b0.get('byteOffset', 0):b0.get('byteOffset', 0) + b0['byteLength']])
    j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(buf)}]
    if used:
        for key in ('extensionsUsed', 'extensionsRequired'): j[key] = sorted(set(j.get(key, [])) | {'KHR_texture_transform'})
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(buf) % 4: buf.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    open(dst, 'wb').write(out); print(f'{os.path.basename(dst)}: {len(f) / 1e6:.2f} MB -> {len(out) / 1e6:.2f} MB')

# ------------------------------------------------------------------ the fleet
# Chosen by looking at each one beside the atlas's drawn ship of the same kind (see docs/ASSUMPTIONS.md, v2.74): only
# models that are clearly more lifelike than the drawn one are here. The cruise ship's texture is changed so that it
# carries no company's emblem (plain_funnel). The rest of Models/Maritime (container ship, which carries a shipping
# line's name; tanker, freighter, ferries, small trawler, barge, LHA-1, LCM-6, PSC-9, CG-47, Carrier_A01) are low-detail
# or untextured, and the drawn models are better. Models/Geometry/Kuznetsov is left out because its mesh is credited to
# a Sketchfab upload whose own licence fgdata does not state; Clemenceau is an untextured hull only.
ship('carrier-nimitz', [('G/Nimitz/truman.ac', None, None), ('G/Nimitz/truman-parks-and-objects.ac', None, r'Deck-Park/(FA18|A-6)$')],
     'Nimitz-class aircraft carrier (USS Harry S. Truman, CVN-75), with four aircraft parked on deck', (332.8, 76.8, 11.3),
     skip_rgb={(0.773, 0.788, 0.0)},  # FlightGear's walkable-surface helpers (hangar-walk, deck-walk, PriFly-walk, ...): flat lime planes that show through the hangar openings
     credit='Vivian Meazza, Alexis Bory, Michael Habarta (truman.xml); based on the work of user "karla", who gave permission to use it for FlightGear; streamlined by Thorsten Renk')
ship('cruiser-ticonderoga', [('M/Military/CG-57-high-detail/CG-57.ac', None, None)],
     'Ticonderoga-class guided-missile cruiser (USS Lake Champlain, CG-57)', (172.8, 16.8, 10.2), credit='FlightGear contributors; no author named')
ship('frigate-perry', [('M/Military/OliverPerryFFG.ac', None, None)],
     'Oliver Hazard Perry-class frigate (FFG-7)', (135.6, 13.7, 6.7), credit='Alexis Bory (Military/README; readme.savage also lists a SAVAGE OliverPerryFFG.ac)')
ship('lpd-sanantonio', [('M/Military/LPD17.ac', None, None)],
     'San Antonio-class amphibious transport dock (LPD-17)', (208.5, 31.9, 7.0),
     credit='Naval Postgraduate School SAVAGE project (Military/readme.savage); converted by FlightGear; no author named', licence='SAVAGE three-clause BSD notice; FlightGear fgdata, GNU GPL (version 2 text in its LICENSE.md)')
ship('sail-sloop', [('M/Civilian/SailBoatUnderSail.ac', None, None)],
     'Cruising sloop of about 11 m under mainsail and jib', (11.4, 3.6, 1.8), scale_to=11.4, centre_beam=True,
     credit='Naval Postgraduate School SAVAGE project; converted by FlightGear', licence='SAVAGE three-clause BSD notice; FlightGear fgdata, GNU GPL (version 2 text in its LICENSE.md)')

def plain_funnel(im):
    """CruiseShip's texture: paint out a holiday company's sun emblem on the funnel and its name on the hull, so the
    stand-in carries no real line's markings. The funnel becomes plain white with a black top."""
    px = im.load(); W, H = im.size; k = W / 512
    def fill(x0, y0, x1, y1, col, test=lambda c: sum(c) > 150):
        for y in range(int(y0 * k), int(y1 * k)):
            for x in range(int(x0 * k), int(x1 * k)):
                if 0 <= x < W and 0 <= y < H and test(px[x, y]): px[x, y] = col
    fill(100, 24, 192, 68, (236, 239, 241))           # the funnel's side (the sun on blue)
    fill(100, 24, 192, 31, (30, 32, 35))              # its black top
    fill(336, 80, 358, 96, (240, 242, 243), lambda c: True)  # the company's name on the hull, amidships
    return im

ship('cruise-generic', [('M/Civilian/CruiseShip.ac', None, None)],
     'Cruise ship of about 215 m (a generic 1990s design)', (215.5, 25.9, 7.5), texfix={'MAPTEST.png': plain_funnel},
     credit='Naval Postgraduate School SAVAGE project; converted by FlightGear', licence='SAVAGE three-clause BSD notice; FlightGear fgdata, GNU GPL (version 2 text in its LICENSE.md)')
ship('trawler-large', [('M/Civilian/LargeTrawler.ac', None, None)],
     'Large stern trawler of about 70 m (its hull 9.1 m wide; its booms reach 13.7 m)', (69.5, 9.1, 5.0),
     credit='Naval Postgraduate School SAVAGE project; converted by FlightGear', licence='SAVAGE three-clause BSD notice; FlightGear fgdata, GNU GPL (version 2 text in its LICENSE.md)')

if __name__ == '__main__':
    base = sys.argv[1] if len(sys.argv) > 1 else '/home/user/work/src/ships/fgdata'
    if '--inspect' in sys.argv:
        for rel in sys.argv[sys.argv.index('--inspect') + 1:]: print('==', rel); inspect(base, rel)
        sys.exit(0)
    if '--pack' in sys.argv: i = sys.argv.index('--pack'); pack(sys.argv[i + 1], sys.argv[i + 2]); sys.exit(0)
    if '--survey' in sys.argv:  # every file named, as it comes, into out/survey/ to be looked at
        for rel in sys.argv[sys.argv.index('--survey') + 1:]:
            build(base, re.sub(r'[^a-z0-9]+', '-', os.path.splitext(rel)[0].lower()).strip('-'), [(rel, None, None)], rel, None, {}, os.path.join(os.path.dirname(base.rstrip('/')), 'out', 'survey'))
        sys.exit(0)
    only = set(a for a in sys.argv[2:] if not a.startswith('-')); outdir = os.path.join(os.path.dirname(base.rstrip('/')), 'out'); infos = []
    for name, files, what, real, kw in SHIPS:
        if only and name not in only: continue
        if not all(os.path.exists(os.path.join(base, f)) for f, *_ in files): print(f'{name}: source missing {[f for f, *_ in files]}'); continue
        info = build(base, name, files, what, real, kw, outdir)
        if info: infos.append(info)
    if infos and not only: json.dump(infos, open(os.path.join(outdir, 'ships.json'), 'w'), indent=1)
