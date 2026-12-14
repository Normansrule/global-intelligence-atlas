#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Build the real helicopter models (site/app/models/aircraft/h-*.glb) from FlightGear's aircraft (v2.64).

FlightGear's FGMEMBERS helicopters (GPL-2.0, like the planes of v2.50) are AC3D files placed by XML model files
(the airframe, then the main and tail rotors as sub-models with their offsets). This reads a model's XML, follows its
sub-models, leaves out everything that is not the outside of the machine (cockpit, instruments, pilots, lights,
effects, ground crew), applies each part's offsets, and writes one glTF 2.0 binary per helicopter with plain
materials and its textures. glTF-Transform then welds, quantizes and compresses it as for the planes.

    for r in R44 Bell-206 AS350 EC145 AW139 UH-60 UH-1; do git clone --depth 1 https://github.com/FGMEMBERS/$r /tmp/fg/$r; done
    python3 tools/build-heli-models.py /tmp/fg            # writes /tmp/fg/out/*.glb
    npx @gltf-transform/cli@4 optimize /tmp/fg/out/h-r44.glb site/app/models/aircraft/h-r44.glb \
        --compress quantize --texture-compress webp --texture-size 1024   (each file; 512 for h-as350, h-aw139, h-uh1)

Frames: AC3D is y-up; FlightGear's model frame is x aft, y right, z up (an AC point (x, y, z) is (x, -z, y) there);
glTF is y-up, and like the planes' models these face −z (so glTF = (y, z, x) of FlightGear's frame).
"""
import io, json, math, os, re, struct, sys
import xml.etree.ElementTree as ET
from PIL import Image

# file, FlightGear repository, top model XML (relative to the repository), type designators it is drawn for
HELIS = [
    ('h-r44', 'R44', 'Models/main.xml', 'Robinson R44'),
    ('h-b206', 'Bell-206', 'Models/bell206.xml', 'Bell 206 JetRanger'),
    ('h-as350', 'AS350', 'Models/AS350-Squirrel.xml', 'Airbus H125 (AS350)'),
    ('h-ec145', 'EC145', 'Models/EC-145.xml', 'Airbus H145 (EC145)'),
    ('h-aw139', 'AW139', 'Models/aw139.xml', 'Leonardo AW139'),
    ('h-uh60', 'UH-60', 'Models/uh60.xml', 'Sikorsky UH-60 Black Hawk'),
    ('h-uh1', 'UH-1', 'Models/uh1.xml', 'Bell UH-1 Iroquois'),
]
# parts that are not the outside of the machine
SKIP = re.compile(r'interior|instrument|panel|pilot|people|crew|pushback|effect|sound|light|beacon|strobe|immat|tvcam|camera|'
                  r'shadow|seat|mfd|switch|gun|sprayer|hoist|cockpit|gauge|float|cargo|rope|stretcher|cabin|pedal|cyclic|'
                  r'collective|knob|needle|display|screen|placard|livery-select|dialog|smoke|dust|rain|wiper|lamp|spot|'
                  r'fuel|patient|medic|winch|bambi|bucket|sling|load|copilot|passenger|search', re.I)

def mat4_mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def ident(): return [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)]
def trans(x, y, z): m = ident(); m[0][3], m[1][3], m[2][3] = x, y, z; return m
def rot(axis, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); m = ident()
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i][i], m[i][j], m[j][i], m[j][j] = c, -s, s, c; return m
def apply(m, p): return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] + m[i][3] for i in range(3)]
def apply_dir(m, p): return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] for i in range(3)]

def resolve(root, cur_dir, path):
    """A model path: 'Aircraft/<Name>/...' inside the repository (any letter case), else relative to cur_dir."""
    m = re.match(r'Aircraft/([^/]+)/(.*)', path)
    if m:
        base = os.path.dirname(root.rstrip('/'))
        for d in os.listdir(base):
            if d.lower() == m.group(1).lower(): return find_ci(os.path.join(base, d), m.group(2))
        return find_ci(root, m.group(2))
    return find_ci(cur_dir, path)
def find_ci(base, rel):
    p = base
    for part in rel.split('/'):
        if part in ('', '.'): continue
        if not os.path.isdir(p): return None
        hit = next((d for d in os.listdir(p) if d == part), None) or next((d for d in os.listdir(p) if d.lower() == part.lower()), None)
        if not hit: return None
        p = os.path.join(p, hit)
    return p

def offsets_of(el):
    m = ident(); o = el.find('offsets') if el is not None else None
    if o is None: return m
    g = lambda k: float((o.findtext(k) or '0').strip() or 0)
    # FlightGear: rotate (roll about x, pitch about y, heading about z), then move
    m = mat4_mul(trans(g('x-m'), g('y-m'), g('z-m')), mat4_mul(rot('z', g('heading-deg')), mat4_mul(rot('y', g('pitch-deg')), rot('x', g('roll-deg')))))
    return m

def walk_model(root, xml_path, M, out, depth=0, skipped=None):
    if depth > 6 or not xml_path or not os.path.exists(xml_path): return
    try: tree = ET.parse(xml_path).getroot()
    except ET.ParseError: return
    d = os.path.dirname(xml_path)
    p = tree.findtext('path')
    if p:
        q = resolve(root, d, p.strip())
        if q and q.lower().endswith('.ac'): out.append((q, M))
        elif q and q.lower().endswith('.xml'): walk_model(root, q, M, out, depth + 1, skipped)
    for sub in tree.findall('model'):
        sp = (sub.findtext('path') or '').strip(); name = (sub.findtext('name') or '')
        if not sp or SKIP.search(sp) or SKIP.search(name): (skipped is not None and skipped.append(sp or name)); continue
        q = resolve(root, d, sp)
        if not q: continue
        M2 = mat4_mul(M, offsets_of(sub))
        if q.lower().endswith('.ac'): out.append((q, M2))
        else: walk_model(root, q, M2, out, depth + 1, skipped)

# ------------------------------------------------------------------ AC3D
def parse_ac(path):
    lines = open(path, encoding='latin-1').read().splitlines(); i = 1; mats = []
    def tok(s): return re.findall(r'"[^"]*"|\S+', s)
    while i < len(lines) and lines[i].startswith('MATERIAL'):
        t = tok(lines[i]); g = lambda k, n=3: [float(x) for x in t[t.index(k) + 1:t.index(k) + 1 + n]]
        mats.append({'rgb': g('rgb'), 'trans': g('trans', 1)[0] if 'trans' in t else 0.0, 'name': t[1].strip('"')}); i += 1
    objs = []
    def read_obj(i, parentM, hidden):
        o = {'name': '', 'tex': None, 'verts': [], 'surfs': [], 'loc': [0, 0, 0], 'rot': None, 'texrep': (1, 1), 'texoff': (0, 0)}
        i += 1; kids = 0
        while i < len(lines):
            t = tok(lines[i])
            if not t: i += 1; continue
            k = t[0]
            if k == 'name': o['name'] = t[1].strip('"')
            elif k == 'texture': o['tex'] = t[1].strip('"')
            elif k == 'texrep': o['texrep'] = (float(t[1]), float(t[2]))
            elif k == 'texoff': o['texoff'] = (float(t[1]), float(t[2]))
            elif k == 'loc': o['loc'] = [float(x) for x in t[1:4]]
            elif k == 'rot': o['rot'] = [float(x) for x in t[1:10]]
            elif k == 'data': i += 1  # the data line follows
            elif k == 'url' or k == 'crease' or k == 'hidden' or k == 'locked' or k == 'subdiv' or k == 'folded': pass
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
        hide = hidden or bool(SKIP.search(o['name'])) or o['name'].lower() in ('glass_inside',)
        if not hide and o['verts'] and o['surfs']: o['M'] = Mo; objs.append(o)
        for _ in range(kids): i = read_obj(i, Mo, hide)
        return i
    while i < len(lines):
        if lines[i].startswith('OBJECT'): i = read_obj(i, ident(), False)
        else: i += 1
    return mats, objs

# AC (x, y, z) -> FlightGear model frame (x, -z, y)
AC2FG = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]
# FlightGear (x aft, y right, z up) -> glTF (y, z, x)
FG2GL = [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]]

def build(name, root, top, label, outdir):
    parts = []; skipped = []
    walk_model(root, os.path.join(root, top), ident(), parts, 0, skipped)
    groups = {}  # (texture path or '', material rgb, transparency, two-sided) -> {'P': [], 'N': [], 'T': []}
    tris = 0
    for ac, M in parts:
        mats, objs = parse_ac(ac)
        for o in objs:
            W = mat4_mul(FG2GL, mat4_mul(M, mat4_mul(AC2FG, o['M'])))
            V = [apply(W, v) for v in o['verts']]
            tex = None
            if o['tex']:
                tp = find_ci(os.path.dirname(ac), o['tex']) or find_ci(os.path.join(os.path.dirname(ac), '..'), o['tex'])
                tex = tp if tp and os.path.exists(tp) else None
            for flags, mi, refs in o['surfs']:
                if flags & 0xF or len(refs) < 3: continue  # lines, not faces
                m = mats[mi] if mi < len(mats) else {'rgb': [0.8, 0.8, 0.8], 'trans': 0}
                key = (tex or '', tuple(round(c, 3) for c in m['rgb']), round(m['trans'], 2), bool(flags & 0x20))
                g = groups.setdefault(key, {'P': [], 'N': [], 'T': []})
                pts = [V[r[0]] for r in refs]
                ax, ay, az = pts[0]; bx, by, bz = pts[1]; cx, cy, cz = pts[2]
                n = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)]
                # a better normal for polygons: Newell's method
                nx = ny = nz = 0.0
                for k in range(len(pts)):
                    p, q = pts[k], pts[(k + 1) % len(pts)]
                    nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1])
                l = math.sqrt(nx * nx + ny * ny + nz * nz) or math.sqrt(sum(c * c for c in n)) or 1.0
                nn = [nx / l, ny / l, nz / l]
                su, sv = o['texrep']; ou, ov = o['texoff']
                for k in range(1, len(refs) - 1):  # a fan (AC3D faces are nearly all triangles and convex quads)
                    for r in (refs[0], refs[k], refs[k + 1]):
                        g['P'].extend(V[r[0]]); g['N'].extend(nn); g['T'].extend([r[1] * su + ou, 1.0 - (r[2] * sv + ov)])
                    tris += 1
    return write_glb(name, groups, outdir, label, tris, parts, skipped)

def write_glb(name, groups, outdir, label, tris, parts, skipped):
    buf = bytearray(); views = []; accs = []; meshes_prims = []; images = []; textures = []; materials = []; texidx = {}
    def add_view(data, target=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); buf.extend(data); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, n, kind):
        data = struct.pack('<%df' % len(arr), *arr); bv = add_view(data, 34962)
        comps = {'VEC3': 3, 'VEC2': 2}[kind]; acc = {'bufferView': bv, 'componentType': 5126, 'count': n, 'type': kind}
        if kind == 'VEC3':
            acc['min'] = [min(arr[i::3]) for i in range(3)]; acc['max'] = [max(arr[i::3]) for i in range(3)]
        accs.append(acc); return len(accs) - 1
    def tex_of(path):
        if path in texidx: return texidx[path]
        try: im = Image.open(path); im.load()
        except Exception: texidx[path] = None; return None
        alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        im = im.convert('RGBA' if alpha else 'RGB'); s = 1024 / max(im.size)
        if s < 1: im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        b = io.BytesIO(); (im.save(b, 'PNG') if alpha else im.save(b, 'JPEG', quality=88)); bv = add_view(b.getvalue())
        images.append({'bufferView': bv, 'mimeType': 'image/png' if alpha else 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
        texidx[path] = (len(textures) - 1, alpha); return texidx[path]
    for (tex, rgb, tr, two), g in groups.items():
        n = len(g['P']) // 3
        if not n: continue
        pa = add_acc(g['P'], n, 'VEC3'); na = add_acc(g['N'], n, 'VEC3'); ta = add_acc(g['T'], n, 'VEC2')
        mat = {'pbrMetallicRoughness': {'baseColorFactor': [*rgb, 1.0 - tr], 'metallicFactor': 0.1, 'roughnessFactor': 0.55}, 'doubleSided': two}
        t = tex_of(tex) if tex else None
        if t: mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': t[0]}; mat['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1.0 - tr]
        if tr > 0.05 or (t and t[1]): mat['alphaMode'] = 'BLEND' if tr > 0.05 else 'MASK'
        materials.append(mat)
        meshes_prims.append({'attributes': {'POSITION': pa, 'NORMAL': na, **({'TEXCOORD_0': ta} if t else {})}, 'material': len(materials) - 1})
    gl = {'asset': {'version': '2.0', 'generator': 'GIA build-heli-models.py', 'copyright': f'{label}: FlightGear FGMEMBERS, GPL-2.0'},
          'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name}], 'meshes': [{'primitives': meshes_prims}],
          'materials': materials, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if images: gl['images'] = images; gl['textures'] = textures; gl['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(buf) % 4: buf.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(outdir, exist_ok=True); open(os.path.join(outdir, name + '.glb'), 'wb').write(out)
    print(f'{name}: {tris:,} triangles from {len(parts)} parts, {len(images)} textures, {len(out) / 1e6:.1f} MB (left out: {len(skipped)})')
    return {'name': name, 'tris': tris, 'parts': [os.path.basename(p) for p, _ in parts]}

if __name__ == '__main__':
    base = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fg'
    only = set(sys.argv[2:])
    for name, repo, top, label in HELIS:
        if only and name not in only: continue
        root = os.path.join(base, repo)
        if not os.path.exists(os.path.join(root, top)):
            alt = [f for f in os.listdir(os.path.join(root, 'Models')) if f.lower().endswith('.xml')] if os.path.isdir(os.path.join(root, 'Models')) else []
            print(f'{name}: {top} not found; Models/ has {alt[:12]}'); continue
        build(name, root, top, label, os.path.join(base, 'out'))
