#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Build the real helicopter models (site/app/models/aircraft/h-*.glb) from FlightGear's aircraft (v2.64, reworked v2.74).

FlightGear's FGMEMBERS helicopters (GPL-2.0, like the planes of v2.50) are AC3D files placed by XML model files
(the airframe, then the main and tail rotors as sub-models with their offsets). This reads a model's XML, follows its
sub-models, leaves out everything that is not the outside of the machine (cockpit, instruments, pilots, lights,
effects, ground crew, the "blurred disc" stand-ins FlightGear swaps in at speed), applies each part's offsets, and
writes one glTF 2.0 binary per helicopter with plain materials and its textures.

v2.74: every rotor is its own part. The XML's rotate/spin animations driven by a rotor property say which objects
turn, about which centre and axis; those objects go into a node named `rotor-main` (`rotor-main-2` for the second
rotor of a tandem, coaxial, side-by-side or tilt-rotor machine) or `rotor-tail`, whose origin is the hub. The node's
`extras` carry { kind, axis (unit vector in the file's frame), rpm (the type's normal rotor speed), radius (m) } so
the atlas can turn it (site/app/js/planemodels.js). A rotor node holds no mesh itself (its one child does), so
quantization, which rewrites the transforms of mesh nodes, leaves the hub where it is. Shading is smooth below each
object's crease angle (61 degrees when the file gives none, as FlightGear does), flat above it.

    for r in R44 R22 Bell-206 bell407 ...; do git clone --depth 1 https://github.com/FGMEMBERS/$r /home/user/work/src/fg/$r; done
    python3 tools/build-heli-models.py /home/user/work/src/fg            # writes <dir>/out/h-*.glb (and h-*.json, what was found)
    python3 tools/build-heli-models.py /home/user/work/src/fg h-r44      # one of them
    python3 tools/build-heli-models.py --optimize /home/user/work/src/fg/out site/app/models/aircraft   # runs, for each file:
        npx -y @gltf-transform/cli@4 optimize out/h-r44.glb site/app/models/aircraft/h-r44.glb --compress quantize \
            --texture-compress webp --texture-size 1024 --flatten false --join false --instance false --palette false --simplify false
        (no meshopt and no Draco: the page's security policy allows no WebAssembly; --flatten false and --join false keep the
        rotor nodes; OPTIMIZE below lists the one file that is simplified)
    python3 tools/build-heli-models.py --check site/app/models/aircraft  # every h-*.glb still has its rotor nodes and extras

Frames: AC3D is y-up; FlightGear's model frame is x aft, y right, z up (an AC point (x, y, z) is (x, -z, y) there);
glTF is y-up, and like the planes' models these face -z (so glTF = (y, z, x) of FlightGear's frame).
"""
import io, json, math, os, re, struct, sys
import xml.etree.ElementTree as ET
from PIL import Image

# file, FlightGear repository, top model XML, what it is, main rotor rpm, tail rotor rpm, options
# options: skip (more parts to leave out), tex (another picture), tint, grid (merge close points), fan (blades the XML
# cannot place), rotors (rotors named by hand), pose (folded parts spread), drop (a loose piece inside an object, by box),
# rotor_d (the real main rotor diameter, where the model's blades are drawn short; see build())
# Rotor speeds are each type's normal (100 %) figure as published in its flight manual or type certificate data sheet,
# rounded; the ones marked ~ in docs/ASSUMPTIONS.md (v2.74) are worked out from the rotor's size and a typical tip speed.
HELIS = [
    ('h-r44', 'R44', 'Models/main.xml', 'Robinson R44', 400, 2426, {}),
    ('h-b206', 'Bell-206', 'Models/bell206.xml', 'Bell 206 JetRanger', 394, 2550, {}),
    ('h-as350', 'AS350', 'Models/AS350-Squirrel.xml', 'Airbus H125 (AS350)', 390, 2086, {}),
    ('h-ec145', 'EC145', 'Models/EC-145.xml', 'Airbus H145 (EC145)', 383, 2169, {}),
    ('h-aw139', 'AW139', 'Models/aw139.xml', 'Leonardo AW139', 296, 1435, {'tex': {'defaultaw139ext': 'Models/span_cg139ext.png'}}),
    ('h-uh60', 'UH-60', 'Models/uh60.xml', 'Sikorsky UH-60 Black Hawk', 258, 1190, {}),
    ('h-uh1', 'UH-1', 'Models/uh1.xml', 'Bell UH-1 Iroquois', 324, 1654, {'rotor_d': 14.63}),
    # v2.74
    ('h-r22', 'R22', 'Models/R22.xml', 'Robinson R22', 510, 3396, {'skip': 'Fblade'}),
    ('h-b407', 'bell407', 'Models/Bell-407.xml', 'Bell 407', 413, 2500, {}),
    ('h-b430', 'bell430', 'Models/Bell-430.xml', 'Bell 430', 348, 1880, {'drop': [(r'^bell430_6\.001$', [0.0, -0.1, 6.3], [0.2, 0.8, 9.4])]}),  # the parked tail rotor's tie-down strap
    ('h-b412', 'UH-1', 'Models/412-Griffin.xml', 'Bell 412', 324, 1660, {}),
    ('h-b212', 'UH-1', 'Models/212-TwinHuey.xml', 'Bell 212 Twin Huey', 324, 1660, {'rotor_d': 14.69}),
    ('h-bo105', 'bo105', 'Models/bo105.xml', 'MBB Bo 105', 424, 2220, {'skip': 'gatling|barrel_|^hot$|wire_cutter|Lspider_i|halo|^emblem', 'tint': {r'^livery\.rgb$': [0.838, 0.762, 0.0]}}),
    ('h-bk117', 'BK117', 'Models/bk117.xml', 'MBB/Kawasaki BK 117', 383, 2169, {}),
    ('h-ec130', 'ec130', 'Models/ec130b4.xml', 'Airbus EC130 B4', 394, 3550, {'skip': '_t2|mgpu|cable|backpack|ski_pack|Luggage/|basket|snowshoes|FLIR|wirecutter|luggage.*w|antenna_roof_frontl_tilt|dme_small|vuhf_front|adf_roof|antenna_square_tail[34]|halo'}),
    ('h-ec135', 'ec135', 'Models/ec135.xml', 'Airbus H135 (EC135 P2)', 395, 3584, {'skip': 'highskid|midskid|snowboard|^IBF$|BigRadom|nosefl|wirecutter|FLIR|Loudspeaker|Hellas|multifunctioncarrier|roundstep|sandfilter|buckle|triangle'}),
    ('h-as365', 'Dauphin', 'Models/dauphin.xml', 'Airbus AS365 Dauphin', 350, 3665, {}),
    ('h-as332', 'AS332', 'Models/as332.xml', 'Airbus AS332 Super Puma', 265, 1278, {}),
    ('h-gazelle', 'Gazelle', 'Models/Gazelle.xml', 'Aerospatiale SA 342 Gazelle', 378, 5774, {}),
    ('h-alo2', 'Alouette-II', 'Models/alouette.xml', 'Sud Aviation Alouette II', 360, 2020, {'rotor_d': 10.2}),
    ('h-alo3', 'Alouette-III', 'Models/Alouette-III-sc_jsb.xml', 'Sud Aviation Alouette III', 353, 2001,
     {'skip': 'rescue|Treuil|Ski$|Gabarit|Rotor-PaleD|Flou', 'fan': {'Pale1_rb': 120, 'Pale2_rb': 240}, 'rotors': [('al3-rotor', 'main'), ('Rotor-Pales-Queue|Rotor-Queue-Tete', 'tail')]}),
    ('h-s76', 'Sikorsky-76C', 'Models/s76c.xml', 'Sikorsky S-76C', 293, 1620, {}),
    ('h-s58', 'Sikorsky-S58', 'Models/s58.xml', 'Sikorsky S-58', 221, 1400, {}),
    ('h-ch47', 'ch47', 'Models/CH47.xml', 'Boeing CH-47 Chinook', 225, 225, {}),
    ('h-ch53', 'ch53e', 'Models/ch53e.xml', 'Sikorsky CH-53E Super Stallion', 179, 699,
     {'grid': 0.03, 'skip': 'RotProp', 'rotors': [(r'^PaleFix|^BS\d|^PfixM|^Hub-C|^Hub-Top', 'main'), ('^TailRotorBlades|^TailRotBase', 'tail')]}),
    ('h-ah64', 'AH-64_Apache', 'Models/WAH-64_Apache.xml', 'Boeing AH-64 Apache', 289, 1403, {}),
    ('h-mi24', 'Mil-Mi-24', 'Models/mi24.xml', 'Mil Mi-24', 240, 1112, {'rotor_d': 17.3}),
    ('h-ka50', 'Ka-50', 'Models/ka50.xml', 'Kamov Ka-50', 310, 310, {'rotor_d': 14.5}),
    ('h-oh1', 'OH-1', 'Models/OH-1.xml', 'Kawasaki OH-1', 330, 4000, {'rotor_d': 11.6}),
    ('h-md500', 'OH-6', 'Models/OH-6.xml', 'Hughes OH-6 Cayuse (MD 500 family)', 483, 2930, {}),
    ('h-v22', 'V22-Osprey', 'Models/v22.xml', 'Bell Boeing V-22 Osprey', 397, 397, {'pose': {'blade_folding': 0}}),
    ('h-tiger', 'Tigre', 'Models/tigre.xml', 'Airbus Tiger', 322, 1600, {}),
    ('h-md900', 'MD900', 'Models/md902.xml', 'MD 902 Explorer', 392, 0, {'skip': 'loudspeakers|multifunction|multi(left|right)|bear-paws|wirecutter|Radar-nose|nose-mount|longerskids'}),
]
# glTF-Transform's options for each file, after the ones every file gets (COMMON)
COMMON = '--compress quantize --texture-compress webp --texture-size 1024 --flatten false --join false --instance false --palette false'
OPTIMIZE = {'h-ch53': '--simplify true --simplify-error 0.001'}  # the rest: --simplify false (every triangle kept)
# parts that are not the outside of the machine
SKIP = re.compile(r'interior|instrument|panel|pilot|people|crew|pushback|effect|sound|light|beacon|strobe|immat|tvcam|camera|'
                  r'shadow|seat|mfd|switch|gun|sprayer|hoist|cockpit|gauge|float|cargo|rope|stretcher|cabin|pedal|cyclic|'
                  r'collective|knob|needle|display|screen|placard|livery-select|dialog|smoke|dust|rain|wiper|lamp|spot|'
                  r'fuel|patient|medic|winch|bambi|bucket|sling|load|copilot|passenger|search|particle|hotspot|hud|osd', re.I)
# FlightGear's stand-ins for a rotor at speed (a blurred disc swapped in for the blades): never part of the still model
BLUR = re.compile(r'blur|disc|disk|fast|propdisc|rotating', re.I)
# an animation property that turns a rotor round (not its flapping, coning, pitch or a gauge needle)
SPIN_PROP = re.compile(r'rotor.*(rpm|position-deg|/pos)|blade.*position-deg|engines/engine.*rpm|propeller', re.I)
NOT_SPIN = re.compile(r'incidence|flap|cone|tilt|torque|brake|collective|cyclic|needle|norm', re.I)

def mat4_mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def ident(): return [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)]
def trans(x, y, z): m = ident(); m[0][3], m[1][3], m[2][3] = x, y, z; return m
def rot(axis, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); m = ident()
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i][i], m[i][j], m[j][i], m[j][j] = c, -s, s, c; return m
def apply(m, p): return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] + m[i][3] for i in range(3)]
def apply_dir(m, p): return [m[i][0] * p[0] + m[i][1] * p[1] + m[i][2] * p[2] for i in range(3)]
def norm(v): l = math.sqrt(sum(c * c for c in v)) or 1.0; return [c / l for c in v]
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

def resolve(root, cur_dir, path):
    """A model path: 'Aircraft/<Name>/...' inside the repository (any letter case), else relative to cur_dir."""
    m = re.match(r'/?Aircraft/([^/]+)/(.*)', path)
    if m:
        base = os.path.dirname(root.rstrip('/'))
        for d in os.listdir(base):
            if d.lower() == m.group(1).lower() and find_ci(os.path.join(base, d), m.group(2)): return find_ci(os.path.join(base, d), m.group(2))
        return find_ci(root, m.group(2))
    return find_ci(cur_dir, path)
def find_ci(base, rel):
    p = base
    for part in rel.split('/'):
        if part in ('', '.'): continue
        if part == '..': p = os.path.dirname(p); continue
        if not os.path.isdir(p): return None
        hit = next((d for d in os.listdir(p) if d == part), None) or next((d for d in os.listdir(p) if d.lower() == part.lower()), None)
        if not hit: return None
        p = os.path.join(p, hit)
    return p

def fnum(el, k, d=0.0):
    try: return float((el.findtext(k) or '').strip() or d)
    except ValueError: return d
def offsets_of(el):
    m = ident(); o = el.find('offsets') if el is not None else None
    if o is None: return m
    g = lambda k: fnum(o, k)
    # FlightGear: rotate (roll about x, pitch about y, heading about z), then move
    m = mat4_mul(trans(g('x-m'), g('y-m'), g('z-m')), mat4_mul(rot('z', g('heading-deg')), mat4_mul(rot('y', g('pitch-deg')), rot('x', g('roll-deg')))))
    return m

def spin_anims(tree, M, rotors, opts):
    """The rotor-turning animations of one XML file: [(set of object names or None for the whole file, rotor record)]."""
    out = []
    # an animation with a name and no type only names a group of objects (which may hold other groups and sub-models)
    grp = {}
    for an in tree.findall('animation'):
        if an.findtext('name') and not (an.findtext('type') or '').strip(): grp.setdefault(an.findtext('name').strip(), set()).update((o.text or '').strip() for o in an.findall('object-name'))
    def expand(names, seen=()):
        r = set()
        for n in names: r.add(n); r |= expand(grp[n], seen + (n,)) if n in grp and n not in seen else set()
        return r
    # blades drawn on top of one another and fanned out by FlightGear (blade[1]/position-deg is blade[0]'s plus 360/N)
    nblades = {}
    for an in tree.findall('animation'):
        m = BLADE_N.search((an.findtext('property') or '').strip())
        if m and (an.findtext('type') or '').strip() == 'rotate': nblades.setdefault(m.group(1), set()).add(int(m.group(2) or 0))
    for an in tree.findall('animation'):
        ty = (an.findtext('type') or '').strip(); prop = (an.findtext('property') or '').strip()
        if ty not in ('rotate', 'spin') or not SPIN_PROP.search(prop) or NOT_SPIN.search(prop): continue
        names = expand({(o.text or '').strip() for o in an.findall('object-name')})
        if names and all(SKIP.search(n) for n in names): continue
        c = an.find('center'); a = an.find('axis')
        cen = [fnum(c, 'x-m'), fnum(c, 'y-m'), fnum(c, 'z-m')] if c is not None else [0.0, 0.0, 0.0]
        ax = [0.0, 0.0, 1.0]
        if a is not None:
            if a.find('x1-m') is not None and a.find('x2-m') is not None:
                p1 = [fnum(a, 'x1-m'), fnum(a, 'y1-m'), fnum(a, 'z1-m')]; p2 = [fnum(a, 'x2-m'), fnum(a, 'y2-m'), fnum(a, 'z2-m')]
                cen = [(p1[i] + p2[i]) / 2 for i in range(3)]; ax = [p2[i] - p1[i] for i in range(3)]
            else: ax = [fnum(a, 'x'), fnum(a, 'y'), fnum(a, 'z')]
        if not any(ax): continue
        if fnum(an, 'factor', 1.0) < 0: ax = [-c for c in ax]
        cg = apply(M, cen); ag = norm(apply_dir(M, ax))
        # the same rotor again (each blade often has its own animation); a coaxial pair turns opposite ways about one line
        rec = next((r for r in rotors if dot(r['axis'], ag) > 0.97 and line_dist(r, cg) < 0.35), None)
        if rec is None: rec = {'c': cg, 'axis': ag, 'P': [], 'prop': prop}; rotors.append(rec)
        m = BLADE_N.search(prop); phase = 0.0
        if m and ty == 'rotate' and len(nblades.get(m.group(1), ())) > 1 and int(m.group(2) or 0) > 0:
            phase = (int(m.group(2)) * 360.0 / (max(nblades[m.group(1)]) + 1) + fnum(an, 'offset-deg')) * (-1 if fnum(an, 'factor', 1.0) < 0 else 1)
        out.append((names or None, rec, turn_about(cg, ag, phase) if phase else None))
    out.sort(key=lambda t: t[2] is None)  # an object in a blade's own animation and the whole rotor's takes the blade's
    return out
BLADE_N = re.compile(r'rotors?/(\w+)/blade(?:\[(\d+)\])?/position-deg')
def turn_about(c, a, deg):
    """The 4x4 that turns points by deg about the line through c along the unit vector a (Rodrigues)."""
    t = math.radians(deg); co, si = math.cos(t), math.sin(t); x, y, z = a
    R = [[co + x * x * (1 - co), x * y * (1 - co) - z * si, x * z * (1 - co) + y * si, 0],
         [y * x * (1 - co) + z * si, co + y * y * (1 - co), y * z * (1 - co) - x * si, 0],
         [z * x * (1 - co) - y * si, z * y * (1 - co) + x * si, co + z * z * (1 - co), 0], [0, 0, 0, 1]]
    return mat4_mul(trans(*c), mat4_mul(R, trans(-c[0], -c[1], -c[2])))
def line_dist(r, p):
    d = [p[i] - r['c'][i] for i in range(3)]; t = dot(d, r['axis']); return math.sqrt(max(0.0, dot(d, d) - t * t))

def pose_anims(tree, opts):
    """Parts that the file draws folded or stowed and FlightGear moves into place: opts['pose'] gives the value of the
    property that drives them (the V-22's blades are drawn folded; blade_folding = 0 spreads them). Rotations only."""
    out = []
    for an in tree.findall('animation'):
        prop = (an.findtext('property') or '').strip()
        val = next((v for rx, v in opts.get('pose', {}).items() if re.search(rx, prop)), None)
        if val is None or (an.findtext('type') or '').strip() != 'rotate': continue
        tab = [(fnum(e, 'ind'), fnum(e, 'dep')) for e in an.findall('interpolation/entry')]
        if tab:
            tab.sort(); deg = tab[0][1] if val <= tab[0][0] else tab[-1][1]
            for (x0, y0), (x1, y1) in zip(tab, tab[1:]):
                if x0 <= val <= x1 and x1 > x0: deg = y0 + (y1 - y0) * (val - x0) / (x1 - x0)
        else: deg = (val + fnum(an, 'offset-deg')) * fnum(an, 'factor', 1.0)
        c = an.find('center'); a = an.find('axis')
        cen = [fnum(c, 'x-m'), fnum(c, 'y-m'), fnum(c, 'z-m')] if c is not None else [0.0, 0.0, 0.0]
        ax = norm([fnum(a, 'x'), fnum(a, 'y'), fnum(a, 'z')]) if a is not None else [0.0, 0.0, 1.0]
        if deg: out.append(({(o.text or '').strip() for o in an.findall('object-name')}, turn_about(cen, ax, deg)))
    return out

def walk_model(root, xml_path, M, out, rotors, opts, depth=0, skipped=None, ctx=None):
    if depth > 6 or not xml_path or not os.path.exists(xml_path): return
    try: tree = ET.parse(xml_path).getroot()
    except ET.ParseError: return
    d = os.path.dirname(xml_path)
    anims = spin_anims(tree, M, rotors, opts)
    whole = next((t[1] for t in anims if t[0] is None), None)
    ctx = ctx or whole
    p = tree.findtext('path')
    if p:
        q = resolve(root, d, p.strip())
        if q and q.lower().endswith('.ac'): out.append((q, M, ctx, anims, pose_anims(tree, opts)))
        elif q and q.lower().endswith('.xml'): walk_model(root, q, M, out, rotors, opts, depth + 1, skipped, ctx)
    skip = opts.get('skip')
    for sub in tree.findall('model'):
        sp = (sub.findtext('path') or '').strip(); name = (sub.findtext('name') or '').strip()
        if not sp or SKIP.search(sp) or SKIP.search(name) or BLUR.search(name) or (skip and (skip.search(sp) or skip.search(name))): (skipped is not None and skipped.append(sp or name)); continue
        q = resolve(root, d, sp)
        if not q: continue
        M2 = mat4_mul(M, offsets_of(sub))
        for rx, deg in opts.get('fan', {}).items():  # blades drawn on top of one another that the XML cannot place (see HELIS)
            if re.search(rx, sp, re.I): M2 = mat4_mul(M2, rot('z', deg))
        c2 = ctx or next((t[1] for t in anims if t[0] and name in t[0]), None)
        if q.lower().endswith('.ac'): out.append((q, M2, c2, [], []))
        else: walk_model(root, q, M2, out, rotors, opts, depth + 1, skipped, c2)

# ------------------------------------------------------------------ AC3D
def parse_ac(path, opts):
    lines = open(path, encoding='latin-1').read().splitlines(); i = 1; mats = []
    skip = opts.get('skip'); keep = opts.get('keep')
    def tok(s): return re.findall(r'"[^"]*"|\S+', s)
    while i < len(lines) and not lines[i].startswith('OBJECT'):
        if lines[i].startswith('MATERIAL'):
            t = tok(lines[i]); g = lambda k, n=3: [float(x) for x in t[t.index(k) + 1:t.index(k) + 1 + n]]
            mats.append({'rgb': g('rgb'), 'trans': g('trans', 1)[0] if 'trans' in t else 0.0, 'name': t[1].strip('"')})
        i += 1
    objs = []
    def read_obj(i, parentM, hidden, path_names):
        o = {'name': '', 'tex': None, 'verts': [], 'surfs': [], 'loc': [0, 0, 0], 'rot': None, 'texrep': (1, 1), 'texoff': (0, 0), 'crease': 61.0}
        i += 1; kids = 0
        while i < len(lines):
            t = tok(lines[i])
            if not t: i += 1; continue
            k = t[0]
            if k == 'name': o['name'] = t[1].strip('"')
            elif k == 'texture': o['tex'] = o['tex'] or t[1].strip('"')  # AC3D 12 lists more than one; the first is the colour map
            elif k == 'texrep': o['texrep'] = (float(t[1]), float(t[2]))
            elif k == 'texoff': o['texoff'] = (float(t[1]), float(t[2]))
            elif k == 'loc': o['loc'] = [float(x) for x in t[1:4]]
            elif k == 'rot': o['rot'] = [float(x) for x in t[1:10]]
            elif k == 'crease': o['crease'] = float(t[1])
            elif k == 'data':  # the data follows, t[1] characters of it (it may span lines)
                n = int(t[1]); i += 1; got = 0
                while i < len(lines) and got < n: got += len(lines[i]) + 1; i += 1
                continue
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
        Mo = mat4_mul(parentM, L); nm = o['name']
        kept = bool(keep and keep.search(nm))
        hide = hidden or (not kept and (bool(SKIP.search(nm)) or bool(BLUR.search(nm)) or nm.lower() in ('glass_inside',) or bool(skip and skip.search(nm))))
        o['path'] = path_names + [nm]
        if not hide and o['verts'] and o['surfs']: o['M'] = Mo; objs.append(o)
        for _ in range(kids): i = read_obj(i, Mo, hide, o['path'])
        return i
    while i < len(lines):
        if lines[i].startswith('OBJECT'): i = read_obj(i, ident(), False, [])
        else: i += 1
    return mats, objs

_texcache = {}
def find_tex(root, ac, name, opts):
    """The file of a texture named in an AC file: beside it, in a Textures folder, or anywhere in the repository (some
    files carry the author's own C:\\ path). opts['tex'] swaps one picture for another (to choose a paint scheme)."""
    name = name.replace('\\', '/'); b = os.path.basename(name); d = os.path.dirname(ac)
    for rx, to in opts.get('tex', {}).items():
        if re.search(rx, b, re.I): return find_ci(root, to)
    key = (d, name)
    if key in _texcache: return _texcache[key]
    tp = None
    for cand in ([find_ci(d, name)] if not re.match(r'^(\w:|/|\.\./\.\./)', name) else []) + [find_ci(d, b), find_ci(os.path.join(d, 'Textures'), b), find_ci(os.path.dirname(d), b)]:
        if cand and os.path.isfile(cand): tp = cand; break
    if not tp:
        for dp, dn, fn in os.walk(root):
            if '.git' in dp: continue
            hit = next((f for f in fn if f.lower() == b.lower()), None)
            if hit: tp = os.path.join(dp, hit); break
    _texcache[key] = tp; return tp

# a light's glow (a small picture of a halo or a star that FlightGear shows only when the light is on), never the airframe
LIGHT_TEX = re.compile(r'^(lights?|halo|glow)\d*\.(png|rgb)$', re.I)
LIGHT_OBJ = re.compile(r'^(halo|flare)(\.\d+)?$', re.I)
def drop_pieces(surfs, V, lo, hi):
    """The faces of one AC object less each connected piece (faces that share a corner, or a point at the same place)
    that lies wholly inside the box lo..hi (glTF frame, metres)."""
    par = list(range(len(V)))
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    seen = {}
    for i, v in enumerate(V):
        k = tuple(round(c, 4) for c in v)
        if k in seen: par[f(i)] = f(seen[k])
        else: seen[k] = i
    for fl, mi, refs in surfs:
        for r in refs[1:]: par[f(r[0])] = f(refs[0][0])
    box = {}
    for fl, mi, refs in surfs:
        for r in refs:
            b = box.setdefault(f(r[0]), [[1e9] * 3, [-1e9] * 3]); p = V[r[0]]
            for i in range(3): b[0][i] = min(b[0][i], p[i]); b[1][i] = max(b[1][i], p[i])
    inside = lambda b: all(lo[i] <= b[0][i] and b[1][i] <= hi[i] for i in range(3))
    return [s for s in surfs if not inside(box[f(s[2][0][0])])]

# AC (x, y, z) -> FlightGear model frame (x, -z, y)
AC2FG = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]
# FlightGear (x aft, y right, z up) -> glTF (y, z, x)
FG2GL = [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]]

def build(name, root, top, label, rpm_main, rpm_tail, opts, outdir):
    parts = []; skipped = []; rotors = []
    opts = dict(opts)
    for k in ('skip', 'keep', 'spin'):
        if isinstance(opts.get(k), str): opts[k] = re.compile(opts[k], re.I)
    M0 = ident()
    walk_model(root, os.path.join(root, top), M0, parts, rotors, opts, 0, skipped)
    manual = []  # rotors named by hand where the XML has no usable animation: (regex on object or file name, kind)
    for rx, kind in opts.get('rotors', []):
        rec = {'c': None, 'axis': None, 'P': [], 'prop': 'by name', 'kind': kind}; rotors.append(rec); manual.append((re.compile(rx, re.I), rec))
    groups = {}  # (rotor record index or -1, texture path or '', material rgb, transparency, two-sided) -> {'P': [], 'N': [], 'T': []}
    tris = 0; names_seen = []
    for ac, M, ctx, anims, poses in parts:
        mats, objs = parse_ac(ac, opts)
        base = os.path.basename(ac)
        for o in objs:
            rec = ctx; fan = None
            for names, r, ph in anims:
                if names and any(n in names for n in o['path']):
                    if rec is None: rec = r
                    fan = ph; break
            for rx, r in manual:
                if any(rx.search(n) for n in o['path']) or rx.search(base): rec = r; break
            if opts.get('spin') and rec is not None and not rec.get('kind') and not any(opts['spin'].search(n) for n in o['path'] + [base]): rec = None
            ri = rotors.index(rec) if rec is not None else -1
            P = None
            for names, pm in poses:  # the first in the file is the outermost
                if any(n in names for n in o['path']): P = mat4_mul(P, pm) if P else pm
            W = mat4_mul(FG2GL, mat4_mul(mat4_mul(fan, M) if fan else M, mat4_mul(P, mat4_mul(AC2FG, o['M'])) if P else mat4_mul(AC2FG, o['M'])))
            V = [apply(W, v) for v in o['verts']]
            if o['tex'] and LIGHT_TEX.search(os.path.basename(o['tex'].replace('\\', '/'))) or LIGHT_OBJ.search(o['name']): continue
            for rx, lo, hi in opts.get('drop', ()):  # a loose piece inside one object (see HELIS): its connected faces go
                if any(re.search(rx, n) for n in o['path']): o['surfs'] = drop_pieces(o['surfs'], V, lo, hi)
            tex = None
            if o['tex']: tex = find_tex(root, ac, o['tex'], opts)
            # face normals (Newell's method), then per-corner normals smoothed below the crease angle
            faces = []; at = {}
            grid = opts.get('grid')  # a very heavy model: points closer than this many metres become one (see HELIS)
            if grid:
                cell = {}; remap = []
                for v in V: remap.append(cell.setdefault((round(v[0] / grid), round(v[1] / grid), round(v[2] / grid)), len(remap)))
            for flags, mi, refs in o['surfs']:
                if flags & 0xF or len(refs) < 3: continue  # lines, not faces
                if grid:
                    r2 = []
                    for r in refs:
                        if not r2 or remap[r[0]] != r2[-1][0]: r2.append((remap[r[0]], r[1], r[2]))
                    if len(r2) > 1 and r2[0][0] == r2[-1][0]: r2.pop()
                    refs = r2
                    if len({r[0] for r in refs}) < 3: continue
                pts = [V[r[0]] for r in refs]; nx = ny = nz = 0.0
                for k in range(len(pts)):
                    p, q = pts[k], pts[(k + 1) % len(pts)]
                    nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1])
                l = math.sqrt(nx * nx + ny * ny + nz * nz)
                if l < 1e-12: continue
                f = (flags, mi, refs, (nx, ny, nz), (nx / l, ny / l, nz / l)); faces.append(f)
                if flags & 0x10:
                    for r in refs: at.setdefault(r[0], []).append(f)
            if V: names_seen.append((base, '/'.join(o['path']), ri, len(faces), [round((min(v[i] for v in V) + max(v[i] for v in V)) / 2, 2) for i in range(3)], os.path.basename(tex or '')))
            cosc = math.cos(math.radians(min(180.0, max(0.0, o['crease']))))
            su, sv = o['texrep']; ou, ov = o['texoff']
            for flags, mi, refs, nw, nu in faces:
                m = mats[mi] if mi < len(mats) else {'rgb': [0.8, 0.8, 0.8], 'trans': 0}
                key = (ri, tex or '', tuple(round(c, 3) for c in m['rgb']), round(m['trans'], 2), bool(flags & 0x20))
                g = groups.setdefault(key, {'P': [], 'N': [], 'T': []})
                cn = []
                for r in refs:
                    if flags & 0x10:
                        sx = sy = sz = 0.0
                        for f2 in at.get(r[0], ()):
                            if f2[4][0] * nu[0] + f2[4][1] * nu[1] + f2[4][2] * nu[2] >= cosc: sx += f2[3][0]; sy += f2[3][1]; sz += f2[3][2]
                        l = math.sqrt(sx * sx + sy * sy + sz * sz)
                        cn.append((sx / l, sy / l, sz / l) if l > 1e-12 else nu)
                    else: cn.append(nu)
                for k in range(1, len(refs) - 1):  # a fan (AC3D faces are nearly all triangles and convex quads)
                    for j in (0, k, k + 1):
                        r = refs[j]; g['P'].extend(V[r[0]]); g['N'].extend(cn[j]); g['T'].extend([r[1] * su + ou, 1.0 - (r[2] * sv + ov)])
                        if rec is not None: rec['P'].append(V[r[0]])
                    tris += 1
    # each rotor: its hub (the point of its axis nearest the middle of its parts), kind and radius
    live = []
    for rec in rotors:
        if not rec['P']: continue
        lo = [min(p[i] for p in rec['P']) for i in range(3)]; hi = [max(p[i] for p in rec['P']) for i in range(3)]; mid = [(lo[i] + hi[i]) / 2 for i in range(3)]
        if rec['axis'] is None:  # named by hand: the axis is the direction its points spread least in, the hub their middle
            import numpy as np
            A = np.array(rec['P']); c = A.mean(axis=0); w, v = np.linalg.eigh(np.cov((A - c).T)); ax = [float(x) for x in v[:, 0]]
            if ax[1 if rec['kind'] == 'main' else 0] < 0: ax = [-x for x in ax]
            rec['axisGL'] = ax; rec['hub'] = [float(x) for x in c]
        else:
            ax = norm(apply_dir(FG2GL, rec['axis'])); c = apply(FG2GL, rec['c'])
            t = dot([mid[i] - c[i] for i in range(3)], ax); rec['axisGL'] = ax; rec['hub'] = [c[i] + ax[i] * t for i in range(3)]
        h = rec['hub']; ax = rec['axisGL']; r2 = 0.0
        for p in rec['P']:
            d = [p[i] - h[i] for i in range(3)]; t = dot(d, ax); r2 = max(r2, dot(d, d) - t * t)
        rec['radius'] = math.sqrt(r2)
        if not rec.get('kind'): rec['kind'] = 'main' if abs(ax[1]) > 0.7 else 'tail'
        live.append(rec)
    # opts['rotor_d']: the real main rotor diameter, for a model whose blades are drawn short (its body is to scale):
    # each main rotor is stretched outwards from a quarter of its radius, so the hub stays as drawn and the tips reach
    # the real diameter
    if opts.get('rotor_d'):
        for rec in live:
            if rec['kind'] != 'main': continue
            ri = rotors.index(rec); h = rec['hub']; ax = rec['axisGL']; R0 = rec['radius']; R1 = opts['rotor_d'] / 2; r0 = R0 * 0.25
            for key, g in groups.items():
                if key[0] != ri: continue
                P = g['P']
                for i in range(0, len(P), 3):
                    d = [P[i + j] - h[j] for j in range(3)]; t = dot(d, ax); q = [d[j] - t * ax[j] for j in range(3)]; r = math.sqrt(dot(q, q))
                    if r > r0:
                        k = (r0 + (r - r0) * (R1 - r0) / (R0 - r0)) / r
                        for j in range(3): P[i + j] = h[j] + t * ax[j] + q[j] * k
            rec['radius'] = R1
    # main rotors from the front (or the lower of a coaxial pair) back; tail rotors after them
    mains = sorted([r for r in live if r['kind'] == 'main'], key=lambda r: (round(r['hub'][2], 1), round(r['hub'][0], 1), r['hub'][1]))
    tails = sorted([r for r in live if r['kind'] == 'tail'], key=lambda r: -r['radius'])
    for i, r in enumerate(mains): r['node'] = 'rotor-main' if i == 0 else f'rotor-main-{i + 1}'; r['rpm'] = rpm_main
    for i, r in enumerate(tails): r['node'] = 'rotor-tail' if i == 0 else f'rotor-tail-{i + 1}'; r['rpm'] = rpm_tail
    info = write_glb(name, groups, rotors, outdir, label, tris, parts, skipped, opts)
    info['rotors'] = [{'node': r['node'], 'hub': [round(c, 3) for c in r['hub']], 'axis': [round(c, 4) for c in r['axisGL']], 'radius': round(r['radius'], 3), 'rpm': r['rpm'], 'prop': r['prop']} for r in mains + tails]
    info['objects'] = names_seen; info['skipped'] = skipped
    json.dump(info, open(os.path.join(outdir, name + '.json'), 'w'), indent=0)
    print('   rotors: ' + ('; '.join(f"{r['node']} r={r['radius']:.2f} m hub={[round(c, 2) for c in r['hub']]} axis={[round(c, 2) for c in r['axisGL']]}" for r in mains + tails) or 'NONE FOUND'))
    return info

def write_glb(name, groups, rotors, outdir, label, tris, parts, skipped, opts):
    buf = bytearray(); views = []; accs = []; images = []; textures = []; materials = []; texidx = {}; matidx = {}
    def add_view(data, target=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); buf.extend(data); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, n, kind):
        data = struct.pack('<%df' % len(arr), *arr); bv = add_view(data, 34962)
        acc = {'bufferView': bv, 'componentType': 5126, 'count': n, 'type': kind}
        if kind == 'VEC3':
            acc['min'] = [min(arr[i::3]) for i in range(3)]; acc['max'] = [max(arr[i::3]) for i in range(3)]
        accs.append(acc); return len(accs) - 1
    def tex_of(path):
        if path in texidx: return texidx[path]
        try: im = Image.open(path); im.load()
        except Exception: texidx[path] = None; return None
        alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        if alpha and im.convert('RGBA').getextrema()[3][0] >= 250: alpha = False  # an alpha channel that is opaque everywhere
        im = im.convert('RGBA' if alpha else 'RGB'); s = 1024 / max(im.size)
        if s < 1: im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        b = io.BytesIO(); (im.save(b, 'PNG') if alpha else im.save(b, 'JPEG', quality=88)); bv = add_view(b.getvalue())
        images.append({'bufferView': bv, 'mimeType': 'image/png' if alpha else 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
        texidx[path] = (len(textures) - 1, alpha); return texidx[path]
    prims = {}  # rotor index or -1 -> primitives
    for (ri, tex, rgb, tr, two), g in groups.items():
        n = len(g['P']) // 3
        if not n: continue
        P = g['P']
        if ri >= 0:  # a rotor's points are kept relative to its hub
            h = rotors[ri]['hub']; P = [P[i] - h[i % 3] for i in range(len(P))]
        pa = add_acc(P, n, 'VEC3'); na = add_acc(g['N'], n, 'VEC3')
        t = tex_of(tex) if tex else None
        ta = add_acc(g['T'], n, 'VEC2') if t else None
        mk = (tex if t else '', rgb if not t else None, tr, two)
        if mk not in matidx:
            mat = {'pbrMetallicRoughness': {'baseColorFactor': [*rgb, 1.0 - tr], 'metallicFactor': 0.1, 'roughnessFactor': 0.55}, 'doubleSided': two}
            if t:  # opts['tint']: a paint colour the aircraft's own variant file gives a plain white picture
                tint = next((c for rx, c in opts.get('tint', {}).items() if re.search(rx, os.path.basename(tex), re.I)), [1, 1, 1])
                mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': t[0]}; mat['pbrMetallicRoughness']['baseColorFactor'] = [*tint, 1.0 - tr]
            if tr > 0.05 or (t and t[1]): mat['alphaMode'] = 'BLEND' if tr > 0.05 else 'MASK'
            materials.append(mat); matidx[mk] = len(materials) - 1
        prims.setdefault(ri, []).append({'attributes': {'POSITION': pa, 'NORMAL': na, **({'TEXCOORD_0': ta} if t else {})}, 'material': matidx[mk]})
    nodes = [{'name': name, 'children': []}]; meshes = []
    def add_mesh(pr, nm): meshes.append({'primitives': pr, 'name': nm}); return len(meshes) - 1
    if -1 in prims: nodes.append({'name': 'body', 'mesh': add_mesh(prims[-1], 'body')}); nodes[0]['children'].append(len(nodes) - 1)
    for ri, rec in enumerate(rotors):
        if ri not in prims: continue
        nodes.append({'name': rec['node'] + '-mesh', 'mesh': add_mesh(prims[ri], rec['node'])})
        nodes.append({'name': rec['node'], 'translation': rec['hub'], 'children': [len(nodes) - 1],
                      'extras': {'kind': rec['kind'], 'axis': [round(c, 5) for c in rec['axisGL']], 'rpm': rec['rpm'], 'radius': round(rec['radius'], 3)}})
        nodes[0]['children'].append(len(nodes) - 1)
    gl = {'asset': {'version': '2.0', 'generator': 'GIA build-heli-models.py', 'copyright': f'{label}: FlightGear FGMEMBERS, GPL-2.0'},
          'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': nodes, 'meshes': meshes,
          'materials': materials, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if images: gl['images'] = images; gl['textures'] = textures; gl['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(buf) % 4: buf.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(outdir, exist_ok=True); open(os.path.join(outdir, name + '.glb'), 'wb').write(out)
    print(f'{name}: {tris:,} triangles from {len(parts)} parts, {len(images)} textures, {len(out) / 1e6:.1f} MB (left out: {len(skipped)})')
    return {'name': name, 'tris': tris, 'parts': [os.path.basename(p[0]) for p in parts]}

def glb_json(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20 + n])
def check(folder):
    """Every h-*.glb: no meshopt or Draco, and rotor nodes that still carry their axis, rpm and radius."""
    bad = 0
    for f in sorted(os.listdir(folder)):
        if not re.match(r'h-.*\.glb$', f): continue
        g = glb_json(os.path.join(folder, f)); rot = [n for n in g['nodes'] if re.match(r'rotor-(main|tail)(-\d)?$', n.get('name', ''))]
        ext = [e for e in g.get('extensionsUsed', []) if 'meshopt' in e or 'draco' in e]
        ok = rot and not ext and all({'axis', 'rpm', 'radius', 'kind'} <= set(n.get('extras', {})) and 'mesh' not in n and n.get('children') for n in rot)
        bad += not ok
        print(('ok   ' if ok else 'BAD  ') + f"{f}: {os.path.getsize(os.path.join(folder, f)) / 1e6:.2f} MB, " + ', '.join(f"{n['name']} {n['extras'].get('rpm')} rpm r={n['extras'].get('radius')}" for n in rot) + (f' {ext}' if ext else ''))
    return bad

def optimize(src, dst, only):
    import subprocess
    for name, *_ in HELIS:
        if only and name not in only: continue
        cmd = ['npx', '-y', '@gltf-transform/cli@4', 'optimize', os.path.join(src, name + '.glb'), os.path.join(dst, name + '.glb')] + COMMON.split() + OPTIMIZE.get(name, '--simplify false').split()
        r = subprocess.run(cmd, capture_output=True, text=True)
        print(f"{name}: {os.path.getsize(os.path.join(dst, name + '.glb')) / 1e6:.2f} MB" if r.returncode == 0 else f'{name}: FAILED\n{r.stdout[-400:]}{r.stderr[-400:]}', flush=True)

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--check': sys.exit(1 if check(sys.argv[2]) else 0)
    if len(sys.argv) > 3 and sys.argv[1] == '--optimize': optimize(sys.argv[2], sys.argv[3], set(sys.argv[4:])); sys.exit(0)
    base = sys.argv[1] if len(sys.argv) > 1 else '/home/user/work/src/fg'
    only = set(sys.argv[2:])
    for name, repo, top, label, rpm_main, rpm_tail, opts in HELIS:
        if only and name not in only: continue
        root = os.path.join(base, repo)
        if not os.path.exists(os.path.join(root, top)):
            alt = [f for f in os.listdir(os.path.join(root, 'Models')) if f.lower().endswith('.xml')] if os.path.isdir(os.path.join(root, 'Models')) else []
            print(f'{name}: {top} not found; Models/ has {alt[:12]}'); continue
        build(name, root, top, label, rpm_main, rpm_tail, opts, os.path.join(base, 'out'))
