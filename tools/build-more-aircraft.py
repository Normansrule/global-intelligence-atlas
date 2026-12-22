#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Build more real aircraft models (site/app/models/aircraft/p-*.glb) from FlightGear's aircraft (v2.74).

Alek (20 December 2026): "when I say boat and aircraft and helicopter I mean build all of them as detailed as
possible". The airliners of v2.50, the helicopters of v2.64 and the business jets of v2.71 left every other kind of
aeroplane as a generic drawn shape: light aircraft, turboprops, older airliners, military transports and fast jets.
These are FlightGear's own aircraft for those types (github.com/FGMEMBERS and FlightGear's base data, GPL-2.0).

A FlightGear aircraft is a set of AC3D files placed and animated by XML model files. This reads a model's XML, follows
its sub-models, works out which parts FlightGear itself would show on a parked aircraft seen from outside (its
"select" conditions, with the aircraft's own default properties), leaves out everything that is not the outside of the
machine (cockpit, crew, weapons, lights' halos, effects, ground equipment), and writes one glTF 2.0 binary per
aircraft: smooth-shaded as AC3D's crease angle asks, plain materials, its own textures. The landing gear is found from
the animations that move it and either kept with the airframe (fixed gear), written as a second node named "gear"
(retractable gear that the type really has: the atlas can hide it in flight) or left out (the atlas adds its own).

    mkdir -p /tmp/fgair && cd /tmp/fgair
    python3 tools/build-more-aircraft.py --fetch /tmp/fgair      # clones each source at the commit on record
    python3 tools/build-more-aircraft.py /tmp/fgair              # writes /tmp/fgair/out/p-*.glb
    python3 tools/build-more-aircraft.py --optimise /tmp/fgair   # runs glTF-Transform on each, into site/app/models/aircraft/
    (one model: add its file names, e.g. `python3 tools/build-more-aircraft.py /tmp/fgair p-c172 p-f16`)

Frames: AC3D is y-up; FlightGear's model frame is x aft, y right, z up (an AC point (x, y, z) is (x, -z, y) there);
glTF is y-up, and like the atlas's other models these face -z (so glTF = (y, z, x) of FlightGear's frame).
No meshopt and no Draco: their decoders are WebAssembly, which the atlas's Content Security Policy does not allow.
"""
import io, json, math, os, re, struct, subprocess, sys
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------ what is not the outside of the aircraft
# sub-model files (by path or name)
PATH_SKIP = re.compile(
    r'interior|instrument|panel|pilot|people|crew|pushback|effect|sound|light|beacon|strobe|immat|regist|camera|shadow|seat|mfd|'
    r'switch|cockpit|gauge|pedal|yoke|stick|knob|display|placard|dialog|smoke|rain|wiper|passenger|human|person|'
    r'armament|weapon|missile|bomb|pylon|stores|aim-?\d|agm|gbu|mk-?8\d|sidewinder|amraam|rocket|gun|chock|cone|cover|'
    r'towbar|tug|ladder|stair|jetway|gpu|ground|flag|rbf|remove|hud|vapou?r|contrail|trail|exhaust|flame|burner|reheat|'
    r'heat|wake|spray|splash|vortex|fire|crash|wreck|damage|parachute|chute|drogue|hose|basket|carrier|catapult|'
    r'operator|loadmaster|marshal|menu|canvas|hotspot|tutorial|procedural|tank|fuel|cargo|payload|load|winch|sling|'
    r'banner|glider|oxygen|radio|gps|garmin|kx\d|kap\d|kt\d|autopilot|compass|clock|altimeter|asi\b|hsi|adf|vor|'
    r'checklist|map\b|bag|luggage|blur|disc|disk|fast|wash|flare|halo|glow|tracer|shell|pax|dummy|puppet|girl|man\b|'
    r'woman|soldier|troop|para|static|tie-?down|wingtie|pitot-?cover|protect|tent|hangar|sock|vent|door-?int|trim-?wheel|'
    r'lever|handle|button|needle|annunciat|radar-?scope|rwr|scope|ecm|chaff|decoy|laser|flir|pod\b|targeting|ejection', re.I)
# objects inside an AC3D file (by name), more careful: many airframes call their parts "panel" or "screen"
OBJ_SKIP = re.compile(
    r'pilot|copilot|crew|passenger|human|^pax|interior|cockpit|instrument|gauge|yoke|pedal|throttle|^hud|mfd|needle|knob|'
    r'switch|placard|chock|tiedown|tie_down|rbf|remove_?before|missile|bomb|pylon|drop_?tank|ext_?tank|rocket|aim-?\d|agm|gbu|'
    r'sidewinder|vapou?r|contrail|flame|burner|afterburn|reheat|heat|blur|prop_?dis[ck]|dis[ck]_?prop|fast_?prop|prop_?fast|'
    r'spinning|shadow|light_?cone|cone_?light|beam|halo|flare|glow|lightvol|^seat|seat\d|seats|headrest|glareshield|'
    r'dashboard|joystick|stick_|^stick|rudder_?pedal|compass|checklist|sunvisor|visor|carpet|floor(?!at)|upholst|bulkhead_?int|'
    r'trimwheel|lever|handle_?int|headset|helmet|mask|immat|regist|callsign|tail_?number|pushback|towbar|gpu|ladder|'
    r'stairs?$|boarding|tracer|smoke|spark|splash|spray|rain|cover|protec|bache|cache|housse', re.I)
# objects painted with a cockpit or cabin texture
TEX_SKIP = re.compile(r'interior|panel|cockpit|instr|pedestal|seat|[-_.]int[-_.]|gauge|cabin|radio|yoke|pilot|crew|dash|console|overhead|hud|mfd', re.I)
# what is landing gear, by the property that moves it and by name
GEAR_PROP = re.compile(r'gear/gear|gear\[|/gear/|^gear/|gear-|wheel|compression|rollspeed|caster|steer|tyre|tire|wow|nose-?leg|bogey|bogie', re.I)
GEAR_NAME = re.compile(
    r'wheel|tyre|tire|(^|[^a-z])gear|landing_?gear|oleo|bogie|bogey|scissor|torque_?link|^roue|^jante|^pneu|^jambe|^train|^axe|'
    r'^frein|^verin|^contrefiche|^amorti|^fourche|^trappe|^porte[ADG]|fahrwerk|^rad[_.]|shock|^[nm]lg|[._-][nm]lg|nose_?leg|main_?leg|'
    r'nose_?strut|main_?strut|gear_?strut|gear_?door|geardoor|^nw|^mw|nosegear|maingear|^lmg|^rmg|^ng[._-]|^mg[._-]|^lg[._-]|'
    r'brake_?dis|hub|rim\b|axle|drag_?brace|side_?brace|retract|uplock|downlock|fender|mudguard|spat|wheelpant|wheel_?fairing', re.I)

# ------------------------------------------------------------------ small matrices
def mat4_mul(a, b): return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
def ident(): return [[1.0 if i == j else 0.0 for j in range(4)] for i in range(4)]
def trans(x, y, z): m = ident(); m[0][3], m[1][3], m[2][3] = x, y, z; return m
def rot(axis, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); m = ident()
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i][i], m[i][j], m[j][i], m[j][j] = c, -s, s, c; return m
def apply(m, p): return (m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2] + m[0][3], m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2] + m[1][3], m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2] + m[2][3])
def det3(m): return (m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]))

# ------------------------------------------------------------------ files
def find_ci(base, rel):
    """A path under base, whatever the letter case of its parts ('..' goes up)."""
    p = base
    for part in rel.replace('\\', '/').split('/'):
        if part in ('', '.'): continue
        if part == '..': p = os.path.dirname(p.rstrip('/')); continue
        if not os.path.isdir(p): return None
        names = os.listdir(p)
        hit = part if part in names else next((d for d in names if d.lower() == part.lower()), None)
        if not hit: return None
        p = os.path.join(p, hit)
    return p
def resolve(root, cur_dir, path):
    """A model path: 'Aircraft/<Name>/...' inside the repository (any letter case), else relative to cur_dir."""
    path = path.strip()
    m = re.match(r'/?Aircraft/([^/]+)/(.*)', path)
    if m:
        base = os.path.dirname(root.rstrip('/'))
        for d in os.listdir(base):
            if d.lower() == m.group(1).lower() and find_ci(os.path.join(base, d), m.group(2)): return find_ci(os.path.join(base, d), m.group(2))
        return find_ci(root, m.group(2))
    return find_ci(cur_dir, path)
def overlay(el, sub):
    """FlightGear's include: the included file's values first, the element's own on top (same name, same index)."""
    def indexed(parent):
        out = {}; count = {}
        for c in parent:
            if not isinstance(c.tag, str): continue
            n = c.get('n'); i = int(n) if n and n.isdigit() else count.get(c.tag, 0); count[c.tag] = i + 1; out[(c.tag, i)] = c
        return out
    mine = indexed(el); at = 0
    for key, c in indexed(sub).items():
        m = mine.get(key)
        if m is None or (c.tag in ('model', 'animation', 'effect') and el.tag != 'sim'): el.insert(at, c); at += 1
        elif len(m) and len(c): overlay(m, c)
        # else: the element's own value wins
CUR_ROOT = [None]  # the repository being read (for include="Aircraft/<Name>/..." paths)
def parse_xml(path, depth=0):
    """An XML file with its include="..." attributes followed (FlightGear's PropertyList includes)."""
    try: root = ET.parse(path).getroot()
    except ET.ParseError:
        try:
            s = open(path, encoding='latin-1').read(); s = re.sub(r'&(?!(amp|lt|gt|quot|apos|#\d+);)', '&amp;', s)
            s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
            root = ET.fromstring(s.encode('utf-8', 'ignore'))
        except Exception: return None
    except Exception: return None
    if depth > 6: return root
    d = os.path.dirname(path)
    def expand(el):
        for c in list(el): expand(c)
        inc = el.attrib.pop('include', None)
        if inc:
            q = resolve(CUR_ROOT[0], d, inc) if CUR_ROOT[0] else find_ci(d, inc)
            sub = parse_xml(q, depth + 1) if q and os.path.isfile(q) else None
            if sub is not None: overlay(el, sub)
    expand(root)
    for parent in list(root.iter()):  # omit-node="y": the element's children belong to its parent
        for c in list(parent):
            if c.get('omit-node') == 'y':
                i = list(parent).index(c); parent.remove(c)
                for j, k in enumerate(list(c)): parent.insert(i + j, k)
    return root

# ------------------------------------------------------------------ FlightGear properties and conditions
def norm_prop(p): return re.sub(r'\[0\]', '', (p or '').strip().lstrip('/'))
def value_of(s):
    s = (s or '').strip()
    if s.lower() == 'true': return 1.0
    if s.lower() == 'false': return 0.0
    try: return float(s)
    except ValueError: return s
class Props:
    """The aircraft's default properties (its -set.xml and what that includes), with the state of a parked aircraft
    seen from outside on top: wheels down, engines stopped, nobody looking out from the cockpit."""
    STATE = [(r'gear/gear(\[\d+\])?/position-norm$', 1.0), (r'gear.*/wow$', 1.0), (r'controls/gear/gear-down$', 1.0), (r'gear/position-norm$', 1.0),
             (r'gear.*position-norm', 1.0), (r'sim/current-view/internal$', 0.0), (r'sim/current-view/view-number$', 1.0), (r'rembrandt', 0.0),
             (r'sim/crashed$', 0.0), (r'sim/time/sun-angle-rad$', 0.3), (r'sim/multiplay/generic', 0.0), (r'engines/.*(rpm|running|n1|n2)$', 0.0),
             (r'rotors?/', 0.0), (r'sim/model/.*(shadow|lod|high)', 1.0)]
    def __init__(self, root, setfile, extra=None):
        self.d = {}; self.extra = [(re.compile(k), v) for k, v in (extra or {}).items()]; self.state = [(re.compile(k), v) for k, v in self.STATE]
        if setfile: self.load(root, setfile, '', 0)
    def load(self, root, path, prefix, depth):
        if depth > 6 or not path or not os.path.exists(path): return
        t = parse_xml(path)
        if t is not None: self.walk(root, os.path.dirname(path), t, prefix, depth)
    def walk(self, root, d, el, prefix, depth):
        count = {}
        for c in el:
            if not isinstance(c.tag, str): continue
            n = c.get('n'); i = int(n) if n and n.isdigit() else count.get(c.tag, 0); count[c.tag] = i + 1
            p = f'{prefix}/{c.tag}' + (f'[{i}]' if i else '')
            if len(c): self.walk(root, d, c, p, depth)
            elif c.text and c.text.strip(): self.d[norm_prop(p)] = value_of(c.text)
    def get(self, p):
        p = norm_prop(p)
        for r, v in self.extra:
            if r.search(p): return v
        for r, v in self.state:
            if r.search(p): return v
        return self.d.get(p, 0.0)
    def truth(self, el):
        """A FlightGear <condition> (its children are and-ed)."""
        return all(self.term(c) for c in el if isinstance(c.tag, str))
    def term(self, c):
        t = c.tag
        if t == 'and': return all(self.term(x) for x in c)
        if t == 'or': return any(self.term(x) for x in c)
        if t == 'not': return not all(self.term(x) for x in c)
        if t == 'property': v = self.get(c.text); return bool(v) and v != 'false'
        if t in ('equals', 'not-equals', 'less-than', 'greater-than', 'less-than-equals', 'greater-than-equals'):
            vals = [self.get(x.text) if x.tag == 'property' else value_of(x.text) for x in c if x.tag in ('property', 'value')]
            if len(vals) < 2: return True
            a, b = vals[0], vals[1]
            if isinstance(a, str) != isinstance(b, str): a, b = str(a), str(b)
            return {'equals': a == b, 'not-equals': a != b, 'less-than': a < b, 'greater-than': a > b, 'less-than-equals': a <= b, 'greater-than-equals': a >= b}[t]
        return True

def offsets_of(el):
    o = el.find('offsets') if el is not None else None
    if o is None: return ident()
    def g(k):
        try: return float((o.findtext(k) or '0').strip() or 0)
        except ValueError: return 0.0
    # FlightGear: rotate (roll about x, pitch about y, heading about z), then move
    return mat4_mul(trans(g('x-m'), g('y-m'), g('z-m')), mat4_mul(rot('z', g('heading-deg')), mat4_mul(rot('y', g('pitch-deg')), rot('x', g('roll-deg')))))

class Ctx:
    def __init__(self, root, props, cfg):
        self.root = root; self.props = props; self.cfg = cfg; self.parts = []; self.left = []; self.hidden = []
        self.skip = re.compile(cfg['skip'], re.I) if cfg.get('skip') else None
        self.keep = re.compile(cfg['keep'], re.I) if cfg.get('keep') else None
        self.gear_re = re.compile(cfg['gear_names'], re.I) if cfg.get('gear_names') else None
        self.not_gear = re.compile(cfg['not_gear'], re.I) if cfg.get('not_gear') else None

def read_animations(tree, ctx):
    """From a model XML: the names FlightGear would hide on a parked aircraft seen from outside, and the names that
    move with the landing gear."""
    hide = set(); gear = set(); alias = {}; texov = {}
    anims = [a for a in tree.iter('animation')]
    for a in anims:  # an animation with a <name> makes a group of its objects
        nm = (a.findtext('name') or '').strip(); objs = [(o.text or '').strip() for o in a.findall('object-name')]
        if nm and objs and not a.findtext('type'): alias[nm] = objs
        elif nm and objs: alias.setdefault(nm, objs)
    def expand(names, seen=()):
        out = []
        for n in names:
            out.append(n)
            if n in alias and n not in seen: out.extend(expand(alias[n], (*seen, n)))
        return out
    for a in anims:
        typ = (a.findtext('type') or '').strip().lower(); objs = expand([(o.text or '').strip() for o in a.findall('object-name')])
        if typ == 'material' and a.findtext('texture-prop'):  # a livery: the texture named by a property
            base = (a.findtext('property-base') or '').strip(); v = ctx.props.get((base.rstrip('/') + '/' if base else '') + a.findtext('texture-prop').strip())
            if isinstance(v, str) and v:
                for n in (objs or ['*']): texov[n] = v
        if not objs: continue
        cond = a.find('condition'); text = ' '.join((e.text or '') for e in a.iter() if e.tag in ('property', 'min-property', 'max-property'))
        if typ == 'select' and cond is not None and not ctx.props.truth(cond): hide.update(objs)
        elif typ == 'range':
            try: mn = float((a.findtext('min-m') or '0').strip() or 0)
            except ValueError: mn = 0
            if mn >= 30: hide.update(objs)  # a far-away stand-in for the detailed parts
        elif typ in ('billboard', 'dist-scale', 'flash'): hide.update(objs)  # lights' halos
        elif typ == 'scale':
            def f(k, dflt):
                try: return float((a.findtext(k) or dflt).strip())
                except ValueError: return float(dflt)
            v = ctx.props.get(a.findtext('property')) if a.findtext('property') else 0.0
            v = v if isinstance(v, float) else 0.0
            if a.find('interpolation') is None and any(abs(v * f(ax + '-factor', '1' if a.findtext('property') else '0') + f(ax + '-offset', '0')) < 1e-6 for ax in 'xyz') and (a.findtext('x-factor') or a.findtext('y-factor') or a.findtext('z-factor') or a.findtext('x-offset')): hide.update(objs)
        if typ in ('rotate', 'translate', 'select', 'spin', 'scale') and GEAR_PROP.search(text): gear.update(objs)
    return hide, gear, texov

def walk_model(ctx, xml_path, M, depth=0, in_gear=False, top=True):
    if depth > 7 or not xml_path or not os.path.exists(xml_path): return
    tree = parse_xml(xml_path)
    if tree is None: return
    d = os.path.dirname(xml_path)
    if not top: M = mat4_mul(M, offsets_of(tree))  # a sub-model's own offsets
    hide, gear, texov = read_animations(tree, ctx)
    p = tree.findtext('path')
    if p:
        q = resolve(ctx.root, d, p)
        if q and q.lower().endswith('.ac'): ctx.parts.append((q, M, hide, gear, in_gear, {k: (v, d) for k, v in texov.items()}))
        elif q and q.lower().endswith('.xml'): walk_model(ctx, q, M, depth + 1, in_gear, False)
    for sub in tree.findall('model'):
        sp = (sub.findtext('path') or '').strip(); name = (sub.findtext('name') or '').strip(); both = sp + ' ' + name
        if not sp: continue
        kept = ctx.keep and ctx.keep.search(both)
        if not kept and (PATH_SKIP.search(both) or (ctx.skip and ctx.skip.search(both))): ctx.left.append(sp); continue
        if name in hide and not kept: ctx.hidden.append(f'{name} (sub-model)'); continue
        cond = sub.find('condition')
        if cond is not None and not ctx.props.truth(cond) and not kept: ctx.hidden.append(f'{name or sp} (condition)'); continue
        q = resolve(ctx.root, d, sp)
        if not q: continue
        g = in_gear or name in gear or bool(GEAR_NAME.search(os.path.basename(sp)) or GEAR_NAME.search(name))
        if g and ctx.not_gear and ctx.not_gear.search(both): g = False
        M2 = mat4_mul(M, offsets_of(sub))
        if q.lower().endswith('.ac'): ctx.parts.append((q, M2, set(), set(), g, {}))
        else: walk_model(ctx, q, M2, depth + 1, g, False)

# ------------------------------------------------------------------ AC3D
def parse_ac(path, ctx, hide, gear, all_gear, texov):
    """Objects of an AC3D file as [{name, tex, verts, surfs, M, gear, crease}], leaving out what is hidden or not outside."""
    lines = open(path, encoding='latin-1').read().splitlines(); i = 1; mats = []
    def tok(s): return re.findall(r'"[^"]*"|\S+', s)
    while i < len(lines) and not lines[i].startswith('OBJECT'):
        if lines[i].startswith('MATERIAL'):
            t = tok(lines[i])
            def g(k, n=3):
                try: j = t.index(k); return [float(x) for x in t[j + 1:j + 1 + n]]
                except (ValueError, IndexError): return [0.8] * n
            mats.append({'rgb': g('rgb'), 'emis': g('emis'), 'trans': g('trans', 1)[0] if 'trans' in t else 0.0, 'name': t[1].strip('"')})
        i += 1
    objs = []
    def read_obj(i, parentM, hidden, is_gear, ptex):
        o = {'name': '', 'tex': None, 'verts': [], 'surfs': [], 'loc': [0, 0, 0], 'rot': None, 'texrep': (1, 1), 'texoff': (0, 0), 'crease': 61.0}
        i += 1; kids = 0
        while i < len(lines):
            t = tok(lines[i])
            if not t: i += 1; continue
            k = t[0]
            if k == 'name': o['name'] = t[1].strip('"') if len(t) > 1 else ''
            elif k == 'texture':
                if o['tex'] is None and len(t) > 1: o['tex'] = t[1].strip('"')  # the first is the base texture
            elif k == 'texrep': o['texrep'] = (float(t[1]), float(t[2]))
            elif k == 'texoff': o['texoff'] = (float(t[1]), float(t[2]))
            elif k == 'crease': o['crease'] = float(t[1])
            elif k == 'loc': o['loc'] = [float(x) for x in t[1:4]]
            elif k == 'rot': o['rot'] = [float(x) for x in t[1:10]]
            elif k == 'data':
                n = int(t[1]); i += 1; got = 0  # the data may hold line breaks
                while i < len(lines) and got < n: got += len(lines[i]) + 1; i += 1
                continue
            elif k == 'numvert':
                n = int(t[1]); o['verts'] = [([float(x) for x in lines[i + 1 + j].split()[:3]] + [0.0, 0.0, 0.0])[:3] for j in range(n)]; i += n
            elif k == 'numsurf':
                n = int(t[1]); i += 1
                for _ in range(n):
                    while not lines[i].startswith('SURF'): i += 1
                    flags = int(tok(lines[i])[1], 0); i += 1; mat = 0
                    while not lines[i].startswith('refs'):
                        if lines[i].startswith('mat'): mat = int(lines[i].split()[1])
                        i += 1
                    r = int(lines[i].split()[1]); refs = [lines[i + 1 + j].split() for j in range(r)]; i += r + 1
                    o['surfs'].append((flags, mat, [(int(a[0]), float(a[1]) if len(a) > 1 else 0.0, float(a[2]) if len(a) > 2 else 0.0) for a in refs if a]))
                continue
            elif k == 'kids':
                kids = int(t[1]); i += 1; break
            i += 1
        L = ident()
        if o['rot']:
            r = o['rot']; L = [[r[0], r[3], r[6], 0], [r[1], r[4], r[7], 0], [r[2], r[5], r[8], 0], [0, 0, 0, 1]]
        L[0][3], L[1][3], L[2][3] = o['loc']
        Mo = mat4_mul(parentM, L); nm = o['name']
        kept = bool(ctx.keep and ctx.keep.search(nm))
        hide_me = hidden or (not kept and (nm in hide or bool(OBJ_SKIP.search(nm)) or bool(ctx.skip and ctx.skip.search(nm)) or bool(o['tex'] and o['surfs'] and TEX_SKIP.search(os.path.basename(o['tex'].replace('\\', '/'))))))
        if hide_me and not hidden and (o['surfs'] or kids): ctx.hidden.append(f'{nm} ({len(o["surfs"])})' if o['surfs'] else f'{nm} (a group of {kids})')
        g = is_gear or nm in gear or bool(GEAR_NAME.search(nm)) or bool(ctx.gear_re and ctx.gear_re.search(nm))
        if g and not is_gear and ctx.not_gear and ctx.not_gear.search(nm): g = False
        tx = texov.get(nm) or ptex
        if not hide_me and o['verts'] and o['surfs']: o['M'] = Mo; o['gear'] = g; o['texov'] = tx; objs.append(o)
        for _ in range(kids):
            while i < len(lines) and not lines[i].startswith('OBJECT'): i += 1
            if i >= len(lines): break
            i = read_obj(i, Mo, hide_me, g, tx)
        return i
    while i < len(lines):
        if lines[i].startswith('OBJECT'): i = read_obj(i, ident(), False, all_gear, texov.get('*'))
        else: i += 1
    return mats, objs

# AC (x, y, z) -> FlightGear model frame (x, -z, y)
AC2FG = [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]]
# FlightGear (x aft, y right, z up) -> glTF (y, z, x)
FG2GL = [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1]]

def smooth(tris, norms, crease):
    """Vertex normals: each corner takes the area-weighted mean of the faces round its vertex that lie within the
    crease angle of its own face (AC3D's rule). tris: [(i0, i1, i2)], norms: [(nx, ny, nz) unnormalised]."""
    cosc = math.cos(math.radians(min(crease, 179.0))); unit = []
    for n in norms:
        l = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) or 1.0; unit.append((n[0] / l, n[1] / l, n[2] / l))
    adj = {}
    for t, tri in enumerate(tris):
        for v in tri: adj.setdefault(v, []).append(t)
    out = []
    for t, tri in enumerate(tris):
        u = unit[t]; row = []
        for v in tri:
            x = y = z = 0.0
            for s in adj[v]:
                w = unit[s]
                if s == t or u[0] * w[0] + u[1] * w[1] + u[2] * w[2] >= cosc: n = norms[s]; x += n[0]; y += n[1]; z += n[2]
            l = math.sqrt(x * x + y * y + z * z)
            row.append((x / l, y / l, z / l) if l > 1e-12 else u)
        out.append(row)
    return out

def debrand(path, opt, outdir, name):
    """An airline's paint taken off a texture sheet: the atlas shows types, not owners. Every strongly coloured mark
    (titles, cheat lines, the tail logo) is painted over with the sheet's own plain base colour; windows, doors, panel
    lines and shading (which are grey or black) stay. opt: sat (how coloured a mark must be), rects (areas blanked
    whatever their colour, as fractions of the sheet: x0, y0, x1, y1 from the top left), keep (areas left alone),
    base (the plain colour, else the sheet's commonest light grey). sat False leaves coloured paint alone (a type's
    usual scheme kept) so that only marks (below) go. marks (v2.75): areas holding an operator's name or a
    registration; in each, the pixels far (thr) from the colour round its edge are filled smoothly from what surrounds
    them, so the baked shading carries on under where the letters were."""
    from PIL import Image, ImageFilter
    import numpy as np
    dst = os.path.join(outdir, 'tex', f'{name}-{os.path.splitext(os.path.basename(path))[0]}.png'); os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(path); im.load(); alpha = im.getchannel('A') if im.mode in ('RGBA', 'LA') else None
    a = np.asarray(im.convert('RGB')).astype(np.float32); h, w = a.shape[:2]
    mx = a.max(2); mn = a.min(2); sat = (mx - mn) / np.maximum(mx, 1.0)
    m = (sat > opt['sat'] if opt.get('sat') is not False else np.zeros(sat.shape, bool)) if 'sat' in opt else (sat > 0.22)
    m &= (mx > opt.get('dark', 40))
    plain = (sat < 0.08) & (mx > 170) & ~m
    base = np.array(opt['base'], np.float32) if opt.get('base') else (np.median(a[plain], axis=0) if plain.sum() > 100 else np.array([232, 232, 232], np.float32))
    grow = max(1, int(opt.get('grow', 2) * w / 1024))
    mm = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * grow + 1))) > 0
    for x0, y0, x1, y1 in opt.get('keep', []): mm[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = False
    a[mm] = base
    for x0, y0, x1, y1 in opt.get('rects', []):  # a blanked area takes the colour of what surrounds it
        X0, Y0, X1, Y1 = int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)
        ring = np.concatenate([a[max(0, Y0 - 2):Y0 + 1, X0:X1].reshape(-1, 3), a[Y1:Y1 + 3, X0:X1].reshape(-1, 3), a[Y0:Y1, max(0, X0 - 2):X0 + 1].reshape(-1, 3), a[Y0:Y1, X1:X1 + 3].reshape(-1, 3)])
        a[Y0:Y1, X0:X1] = np.median(ring, axis=0) if len(ring) else base
    for x0, y0, x1, y1 in opt.get('marks', []):
        X0, Y0, X1, Y1 = int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h); sub = a[Y0:Y1, X0:X1]
        ring = np.median(np.concatenate([sub[0], sub[-1], sub[:, 0], sub[:, -1]]), axis=0)  # the colour round the mark
        ink = np.sqrt(((sub - ring) ** 2).sum(2)) > opt.get('thr', 60)
        ink = np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * grow + 1))) > 0
        f = sub.copy(); f[ink] = np.median(sub[~ink], axis=0) if (~ink).any() else ring
        for _ in range(600):  # a smooth fill: each filled pixel becomes the mean of its four neighbours
            p = np.pad(f, ((1, 1), (1, 1), (0, 0)), mode='edge')
            f[ink] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)[ink]
        a[Y0:Y1, X0:X1] = f
    out = Image.fromarray(a.astype(np.uint8))
    if alpha is not None: out.putalpha(alpha)
    out.save(dst); return dst

def build(cfg, base, outdir):
    name = cfg['file']; root = os.path.join(base, cfg['repo']); CUR_ROOT[0] = root
    if not os.path.isdir(root): print(f'{name}: no folder {root}'); return None
    setfile = find_ci(root, cfg['set']) if cfg.get('set') else None
    props = Props(root, setfile, cfg.get('props'))
    if cfg.get('livery'):  # a livery file sets properties (the texture's name among them)
        lv = find_ci(root, cfg['livery'])
        if lv: props.load(root, lv, '', 0)
        else: print(f'{name}: livery {cfg["livery"]} not found')
    tp = cfg.get('top') or props.d.get('sim/model/path')
    top = resolve(root, root, tp) if isinstance(tp, str) else None
    if not top: print(f'{name}: model {tp} not found in {root}'); return None
    ctx = Ctx(root, props, cfg)
    if top.lower().endswith('.ac'): ctx.parts.append((top, ident(), set(), set(), False, {}))
    else: walk_model(ctx, top, ident())
    mode = cfg.get('gear', 'own')  # 'fixed': part of the airframe; 'own': a node of its own; 'strip': left out
    texmap = {k.lower(): v for k, v in (cfg.get('tex') or {}).items()}
    opaque = re.compile(cfg['opaque'], re.I) if cfg.get('opaque') else None
    groups = {'body': {}, 'gear': {}}; gearpts = []; tris_n = 0; log = []; deb = {k.lower(): v for k, v in (cfg.get('debrand') or {}).items()}; debdone = {}
    for ac, M, hide, gear, all_gear, texov in ctx.parts:
        mats, objs = parse_ac(ac, ctx, hide, gear, all_gear, texov)
        for o in objs:
            if o['gear'] and mode == 'strip': ctx.hidden.append(f'{o["name"]} (gear)'); continue
            W = mat4_mul(FG2GL, mat4_mul(M, mat4_mul(AC2FG, o['M'])))
            flip = det3(W) < 0
            V = [apply(W, v) for v in o['verts']]
            if o['gear']: gearpts.extend(tuple(v[:3]) for v in V)
            tex = None
            if o['tex']:
                tn = os.path.basename(o['tex'].replace('\\', '/')).lower()
                if tn in texmap: tex = find_ci(root, texmap[tn]) if texmap[tn] else None
                elif o['texov']:
                    v, xd = o['texov']; tex = find_ci(xd, v) or find_ci(os.path.dirname(ac), v) or find_ci(root, v) or find_ci(os.path.join(root, 'Models'), v)
                    if not tex: tex = find_ci(os.path.dirname(ac), o['tex'])
                else: tex = find_ci(os.path.dirname(ac), o['tex']) or find_ci(os.path.dirname(os.path.dirname(ac)), o['tex']) or resolve(root, os.path.dirname(ac), o['tex'])
                if tex and not os.path.isfile(tex): tex = None
                if tex and (os.path.basename(tex).lower() in deb or '*' in deb):
                    if tex not in debdone: debdone[tex] = debrand(tex, deb.get(os.path.basename(tex).lower(), deb.get('*')), outdir, name)
                    tex = debdone[tex]
            su, sv = o['texrep']; ou, ov = o['texoff']
            # triangles (a fan per face: AC3D faces are nearly all triangles and convex quads), by smoothing
            by = {}  # (material, two-sided) -> [smooth tris], [flat tris]
            for flags, mi, refs in o['surfs']:
                if flags & 0xF or len(refs) < 3: continue  # lines, not faces
                k = (mi, bool(flags & 0x20)); b = by.setdefault(k, ([], []))
                for j in range(1, len(refs) - 1):
                    tri = (refs[0], refs[j + 1], refs[j]) if flip else (refs[0], refs[j], refs[j + 1])
                    if tri[0][0] >= len(V) or tri[1][0] >= len(V) or tri[2][0] >= len(V): continue
                    b[0 if (flags & 0x10 or cfg.get('soften')) else 1].append(tri)
            # smoothing runs over all the object's smooth faces together, whatever their material
            alltri = []; allnorm = []; owner = []
            for k, (sm, fl) in by.items():
                for kind, lst in ((1, sm), (0, fl)):
                    for tri in lst:
                        a, b2, c = V[tri[0][0]], V[tri[1][0]], V[tri[2][0]]
                        n = ((b2[1] - a[1]) * (c[2] - a[2]) - (b2[2] - a[2]) * (c[1] - a[1]), (b2[2] - a[2]) * (c[0] - a[0]) - (b2[0] - a[0]) * (c[2] - a[2]), (b2[0] - a[0]) * (c[1] - a[1]) - (b2[1] - a[1]) * (c[0] - a[0]))
                        alltri.append(tri); allnorm.append(n); owner.append((k, kind))
            idx = [t for t, ow in enumerate(owner) if ow[1] == 1]
            sn = dict(zip(idx, smooth([tuple(r[0] for r in alltri[t]) for t in idx], [allnorm[t] for t in idx], cfg.get('soften') or o['crease']))) if idx else {}
            cnt = 0
            for t, tri in enumerate(alltri):
                (mi, two), kind = owner[t]
                m = mats[mi] if mi < len(mats) else {'rgb': [0.8, 0.8, 0.8], 'trans': 0.0, 'emis': [0, 0, 0]}
                rgb = (cfg.get('recolour') or {}).get(m.get('name'), m['rgb'])  # an untextured source's colours, toned down where they are garish
                key = (tex or '', tuple(round(c, 2) for c in rgb), round(m['trans'], 1), two)
                g = groups['gear' if (o['gear'] and mode == 'own') else 'body'].setdefault(key, {'P': [], 'N': [], 'T': []})
                if kind == 1: nn = sn[t]
                else:
                    n = allnorm[t]; l = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) or 1.0; u = (n[0] / l, n[1] / l, n[2] / l); nn = (u, u, u)
                for c in range(3):
                    r = tri[c]; g['P'].extend(V[r[0]]); g['N'].extend(nn[c]); g['T'].extend((r[1] * su + ou, 1.0 - (r[2] * sv + ov)))
                cnt += 1
            tris_n += cnt; log.append((cnt, o['name'], os.path.basename(ac), 'gear' if o['gear'] else '', os.path.basename(tex) if tex else ''))
    if cfg.get('sit'): log.append((0, f'sat on its tail wheel: {sit(groups, gearpts):.1f} degrees nose up', '', '', ''))
    if cfg.get('level'): log.append((0, f'levelled on its nose and main wheels: {level(groups, gearpts):.2f} degrees nose up', '', '', ''))
    info = write_glb(name, groups, outdir, cfg, opaque)
    os.makedirs(os.path.join(outdir, 'log'), exist_ok=True)
    with open(os.path.join(outdir, 'log', name + '.txt'), 'w') as f:
        f.write(f'set file: {setfile}\nparts: {[os.path.relpath(p[0], root) for p in ctx.parts]}\nsub-models left out: {ctx.left}\nhidden: {ctx.hidden}\n\n')
        for row in sorted(log, reverse=True): f.write('%7d  %-40s %-28s %-5s %s\n' % row)
    print(f'{name}: {tris_n:,} triangles from {len(ctx.parts)} files, {info["images"]} textures, {info["bytes"] / 1e6:.1f} MB; gear {mode}: {sum(r[0] for r in log if r[3]):,} triangles; left out {len(ctx.left)} sub-models, {len(ctx.hidden)} objects')
    return info

def tilt(groups, th):
    """Turn every point and normal about the x axis by th radians (positive: nose, at -z, goes up). glTF frame: y up."""
    c, s_ = math.cos(th), math.sin(th)
    for part in groups.values():
        for g in part.values():
            for arr in (g['P'], g['N']):
                for i in range(0, len(arr), 3):
                    y, z = arr[i + 1], arr[i + 2]; arr[i + 1] = y * c - z * s_; arr[i + 2] = y * s_ + z * c

def sit(groups, gearpts):
    """A tail-dragger as it stands on the ground: FlightGear draws it level (its flight model tilts it), so on its own
    wheels its tail wheel would hang in the air. Turn it nose up about its main wheels until the tail wheel touches.
    glTF frame: y up, nose towards -z. gearpts: (x, y, z) of the landing gear. Returns the angle (degrees)."""
    pts = [(g['P'][i + 1], g['P'][i + 2]) for part in groups.values() for g in part.values() for i in range(0, len(g['P']), 3)]
    z0 = min(p[1] for p in pts); z1 = max(p[1] for p in pts); L = z1 - z0
    front = [(p[1], p[2]) for p in gearpts if p[2] < (z0 + z1) / 2] or [p for p in pts if z0 + 0.2 * L < p[1] < z0 + 0.55 * L]
    ym, zm = min(front, key=lambda p: p[0])  # the main wheels: the lowest landing gear in the front half (not the propeller)
    th = min(math.atan2(y - ym, z - zm) for y, z in pts if z > zm + 0.3 * L)  # the first point behind them to reach the ground
    tilt(groups, th)
    return math.degrees(th)

def level(groups, gearpts):
    """A nose-wheel aeroplane whose legs FlightGear draws at different extensions (its flight model compresses them), so
    that on the apron it would rest on its nose wheel with the main wheels a few centimetres up. Tilt it about x until
    the lowest points of the nose wheel and of the main wheels are level. gearpts: (x, y, z), glTF frame. Returns degrees."""
    pts = gearpts or [tuple(g['P'][i:i + 3]) for part in groups.values() for g in part.values() for i in range(0, len(g['P']), 3)]
    mains = [p for p in pts if abs(p[0]) >= 0.4]
    _, ym, zm = min(mains, key=lambda p: p[1])
    allp = [tuple(g['P'][i:i + 3]) for part in groups.values() for g in part.values() for i in range(0, len(g['P']), 3)]
    nose = [p for p in pts if abs(p[0]) < 0.8 and p[2] < zm - 1.0] or [p for p in allp if abs(p[0]) < 0.8 and p[2] < zm - 1.0]  # a nose leg can sit a little off the centre line
    _, yn, zn = min(nose, key=lambda p: p[1])
    th = math.atan((yn - ym) / (zn - zm))
    tilt(groups, th)
    return math.degrees(th)

def write_glb(name, groups, outdir, cfg, opaque):
    from PIL import Image
    buf = bytearray(); views = []; accs = []; images = []; textures = []; materials = []; texidx = {}; matidx = {}
    def add_view(data, target=None):
        while len(buf) % 4: buf.append(0)
        off = len(buf); buf.extend(data); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def add_acc(arr, n, kind):
        data = struct.pack('<%df' % len(arr), *arr); bv = add_view(data, 34962)
        acc = {'bufferView': bv, 'componentType': 5126, 'count': n, 'type': kind}
        if kind == 'VEC3': acc['min'] = [min(arr[i::3]) for i in range(3)]; acc['max'] = [max(arr[i::3]) for i in range(3)]
        accs.append(acc); return len(accs) - 1
    cap = cfg.get('texsize', 1024)
    def tex_of(path):
        if path in texidx: return texidx[path]
        try: im = Image.open(path); im.load()
        except Exception: texidx[path] = None; return None
        alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        if alpha:
            a = im.convert('RGBA').getchannel('A'); h = a.histogram(); low = sum(h[:128]) / max(1, sum(h))
            if low < 0.005 or (opaque and opaque.search(os.path.basename(path))): alpha = False  # an alpha channel that hides nothing (or is used for shine, not for holes)
        im = im.convert('RGBA' if alpha else 'RGB'); s = cap / max(im.size)
        if s < 1: im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
        b = io.BytesIO(); (im.save(b, 'PNG') if alpha else im.save(b, 'JPEG', quality=90)); bv = add_view(b.getvalue())
        images.append({'bufferView': bv, 'mimeType': 'image/png' if alpha else 'image/jpeg'}); textures.append({'source': len(images) - 1, 'sampler': 0})
        texidx[path] = (len(textures) - 1, alpha); return texidx[path]
    nodes = []; meshes = []
    for part in ('body', 'gear'):
        prims = []
        for (tex, rgb, tr, two), g in groups[part].items():
            n = len(g['P']) // 3
            if not n: continue
            t = tex_of(tex) if tex else None
            glass = tr > 0.05
            if glass:  # windows: dark, nearly opaque glass (the cockpit behind them is left out)
                col = [min(1.0, c * 0.35 + 0.03) for c in rgb] + [0.88]; mat = {'pbrMetallicRoughness': {'baseColorFactor': col, 'metallicFactor': 0.6, 'roughnessFactor': 0.12}, 'alphaMode': 'BLEND', 'doubleSided': two}
                if t and not t[1]: mat = {'pbrMetallicRoughness': {'baseColorFactor': [0.5, 0.5, 0.5, 0.92], 'baseColorTexture': {'index': t[0]}, 'metallicFactor': 0.5, 'roughnessFactor': 0.15}, 'alphaMode': 'BLEND', 'doubleSided': two}
            else:
                mat = {'pbrMetallicRoughness': {'baseColorFactor': [*rgb, 1.0], 'metallicFactor': 0.1, 'roughnessFactor': 0.55}, 'doubleSided': two}
                if t:
                    mat['pbrMetallicRoughness']['baseColorTexture'] = {'index': t[0]}
                    if cfg.get('whitetex', True): mat['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1]
                    if t[1]: mat['alphaMode'] = 'MASK'; mat['alphaCutoff'] = 0.4
            mk = json.dumps(mat, sort_keys=True)
            if mk not in matidx: materials.append(mat); matidx[mk] = len(materials) - 1
            pa = add_acc(g['P'], n, 'VEC3'); na = add_acc(g['N'], n, 'VEC3')
            attrs = {'POSITION': pa, 'NORMAL': na}
            if t: attrs['TEXCOORD_0'] = add_acc(g['T'], n, 'VEC2')
            prims.append({'attributes': attrs, 'material': matidx[mk]})
        if prims: meshes.append({'primitives': prims, 'name': part}); nodes.append({'mesh': len(meshes) - 1, 'name': name if part == 'body' else 'gear'})
    gl = {'asset': {'version': '2.0', 'generator': 'Global Intelligence Atlas build-more-aircraft.py', 'copyright': f'{cfg["label"]}: FlightGear ({cfg["repo"]}), GPL-2.0'},
          'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes,
          'materials': materials, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if images: gl['images'] = images; gl['textures'] = textures; gl['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]
    js = json.dumps(gl, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(buf) % 4: buf.append(0)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
    os.makedirs(outdir, exist_ok=True); open(os.path.join(outdir, name + '.glb'), 'wb').write(out)
    return {'images': len(images), 'bytes': len(out)}

def optimise(cfg, base, dest):
    src = os.path.join(base, 'out', cfg['file'] + '.glb'); dst = os.path.join(dest, cfg['file'] + '.glb')
    # no join or flatten: the "gear" node must stay a node of its own; no meshopt, no Draco (WebAssembly decoders)
    cmd = [*(os.environ.get('GLTF_TRANSFORM', 'npx -y @gltf-transform/cli@4').split()), 'optimize', src, dst, '--compress', 'quantize', '--texture-compress', 'webp', '--texture-size', str(cfg.get('texopt', 1024)),
           '--join', 'false', '--flatten', 'false', '--instance', 'false', '--palette', 'false', '--simplify', 'true' if cfg.get('simplify') else 'false',
           *(['--simplify-error', str(cfg['simplify']), '--simplify-ratio', '0'] if cfg.get('simplify') else [])]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(cfg['file'], 'optimised:', f'{os.path.getsize(dst) / 1e6:.2f} MB' if r.returncode == 0 and os.path.exists(dst) else r.stderr[-400:])

FG = 'https://github.com/FGMEMBERS/'
# file, source, the aircraft's -set.xml (its defaults and its top model), what it is, and the choices made for it:
#   gear 'fixed' (part of the airframe), 'own' (kept, as a node named "gear") or 'strip' (left out: the atlas adds gear)
#   livery: the plainest paint the source has; skip / keep: more parts to leave out or keep, by name
#   sit: a tail-dragger, turned nose up about its main wheels until its tail wheel touches the ground
#   level: a nose-wheel aeroplane drawn with its legs at different extensions, tilted until all its wheels touch
#   recolour: plain colours for an untextured source's materials, by material name
#   soften: a crease angle for sources whose faces are all flat (fewer vertices, a smoother skin); simplify: mesh error allowed
MODELS = [
    dict(file='p-c172', level=True, set='c172p-set.xml', label='Cessna 172P Skyhawk', gear='fixed', commit='66ae50bd092ab2487caea3f53fbee7640920cdb9', url='https://github.com/c172p-team/c172p', repo='c172p', livery='Models/Liveries/N301DP.xml', simplify=0.001),
    dict(file='p-f16', level=True, repo='f16', commit='01f1d26b728ab328a47a42a09e866223b3d62758', set='f16-set.xml', livery='Models/Liveries/usaf.xml', label='General Dynamics F-16 Fighting Falcon', gear='own'),
    dict(file='p-b717', keep='FairingPylons', repo='717', commit='5232761c52ca3673b055ecbdd0474c1bcb466e42', set='717-200-set.xml', label='Boeing 717-200', gear='strip', debrand={'*': {}}, simplify=0.001),
    dict(file='p-c130', repo='C130', commit='bbacb7a22c59932e19f4074e4b21232a0f53e727', set='c130-set.xml', livery='Models/Liveries/default.xml', label='Lockheed C-130 Hercules', gear='own', simplify=0.001),
    dict(file='p-c182', level=True, repo='c182s', commit='ef35ae89b422b4f78c0f6125035681b0eb41dd3c', set='c182s-set.xml', livery='Models/Liveries/blank.xml', gear='fixed', label='Cessna 182S Skylane', skip='TrenDEL|^Strobe|\\.cs(\\.|$)', simplify=0.001),
    dict(file='p-c152', repo='c152', commit='b8286b92050c4b77050ea262f6d2dedcc587b219', set='c152-set.xml', gear='fixed', label='Cessna 152', simplify=0.001),
    dict(file='p-sr22', repo='Cirrus-SR22', commit='08eb5bfde7b59b5a4e0659b2594d2184d914737e', set='sr22-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Cirrus SR22', simplify=0.001),
    dict(file='p-j3', sit=True, repo='J3Cub', commit='5eb867236222cd1c143af580c02fcc4398f410ba', set='J3Cub-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Piper J-3 Cub', simplify=0.001),
    dict(file='p-pa34', level=True, keep='^PaxDoor', repo='SenecaII', commit='dd6b839bc9c7f559c0c156db1c963546c2035da2', set='SenecaII-set.xml', livery='Models/Liveries/N301SE.xml', gear='own', label='Piper PA-34 Seneca II', simplify=0.001, debrand={'d-gear.png': {'sat': False, 'marks': [(0.640, 0.200, 0.790, 0.2445), (0.205, 0.498, 0.350, 0.539)]}}),  # the registration N301SE painted out
    dict(file='p-dr40', repo='DR400', commit='0e6a9d2a576b5ec8001971e00f9e94dfa42af505', set='dr400-120-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Robin DR400', simplify=0.001),
    dict(file='p-pc12', repo='PC-12', commit='f53d372adc5d1d78e4f13a41586f4955588e4a02', set='pc12-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Pilatus PC-12', simplify=0.001),
    dict(file='p-pc6', sit=True, repo='PC-6', commit='e4b5776dde5b041171fb5a5ab641e92edc81ec7f', set='PC6-B2H4-set.xml', livery='Models/Liveries/blank.xml', gear='fixed', label='Pilatus PC-6 Porter', simplify=0.001),
    dict(file='p-b190', repo='B1900D', commit='677e8b6c16da64905823757dd57f98f497ea9b37', set='b1900d-set.xml', livery='Models/Liveries/N1900R.xml', gear='own', label='Beechcraft 1900D', debrand={'*': {}}),
    dict(file='p-dhc2', sit=True, repo='dhc2', commit='440dfacd2e01bbaa87f6f9459d2443566e8a91cd', set='dhc2W-set.xml', gear='fixed', label='De Havilland Canada DHC-2 Beaver', simplify=0.001),
    dict(file='p-dhc6', repo='dhc6', commit='ed826b950acfe9aed737808f24ddb26a4f9a8c78', set='dhc6-set.xml', gear='fixed', label='De Havilland Canada DHC-6 Twin Otter', debrand={'*': {}}, livery='Models/Liveries/RNA.xml', simplify=0.001),
    dict(file='p-dhc3', sit=True, repo='dhc3', commit='55f740eae78e192e3ed95aa9bb2477cbba74ada7', set='dhc3W-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='De Havilland Canada DHC-3 Otter', simplify=0.002),
    dict(file='p-b350', not_gear='^MainEntranceTrim$', repo='KingAir-350', commit='e13255f4c965b033b0d85dfe48490d942bd07f7c', set='KingAir-350-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Beechcraft King Air 350', simplify=0.001),
    dict(file='p-be20', repo='Beechcraft-King-Air', commit='c97350b25423e6881262d4c10f999b4085736e4b', set='kingair-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Beechcraft King Air', simplify=0.001),
    dict(file='p-da40', level=True, repo='Diamond-DA40', commit='1b1223fde49dfcc19ef81f65d039e10d56bd4689', set='da40-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Diamond DA40', simplify=0.001),
    dict(file='p-da42', repo='Diamond-DA42', commit='e698a26d51e71b20f34548879bea080156454b99', set='da42-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Diamond DA42 Twin Star', simplify=0.001),
    dict(file='p-c208', repo='Cessna-208-Caravan', commit='bef8825540ff63fae760993211243e08493d9544', set='caravanW-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Cessna 208 Caravan', simplify=0.001),
    dict(file='p-c337', level=True, repo='Cessna337', commit='893e5a04f90c12ba631e87f748e1a4c9bfa49d5f', set='Cessna337-set.xml', gear='own', label='Cessna 337 Skymaster', simplify=0.001, debrand={'livery_ec-isd.png': {'sat': False, 'thr': 70, 'marks': [(0.655, 0.084, 0.684, 0.1015), (0.684, 0.084, 0.745, 0.1030), (0.695, 0.2625, 0.758, 0.2815), (0.758, 0.2625, 0.782, 0.2796)]}}),  # EC-ISD and the flag painted out
    dict(file='p-c421', level=True, repo='Cessna-421-Golden-Eagle', commit='7ed263927c6536e34910c48defdea6e7026e0452', set='c421-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Cessna 421 Golden Eagle', simplify=0.001),
    dict(file='p-pa24', level=True, repo='pa24-250', commit='402a20d45e407a5bfabc11e16a01e2c6124b53ab', set='pa24-250-CIII-set.xml', gear='own', label='Piper PA-24 Comanche', simplify=0.001),
    dict(file='p-pa22', level=True, repo='pa22', commit='c60a48bed21167e27c927a4e1375d58d9f48926b', set='pa22-160-set.xml', gear='fixed', label='Piper PA-22 Tri-Pacer'),
    dict(file='p-g115', repo='Grob-G115', commit='cfb733084c81e725c2865f7cc8acb4eeab795a79', set='g115-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Grob G 115', simplify=0.001),
    dict(file='p-p06t', level=True, not_gear='^porte[DG]$', repo='Tecnam-P2006T', commit='6cfddb684fdb2cce6f57a01e13f58a76f9aff27d', set='p2006t-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Tecnam P2006T', simplify=0.001),
    dict(file='p-p92', repo='Tecnam-P92', commit='cd9557ce56543aedc79098882a78e8cca106bf62', set='p92-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Tecnam P92 Echo', simplify=0.001),
    dict(file='p-aest', level=True, repo='Aerostar-700', commit='3b5d35e0cb6cf7fa81804ff40642f396ad2664f9', set='aerostar700-set.xml', gear='own', label='Piper Aerostar 700', simplify=0.001),
    dict(file='p-bn2', repo='BN-2', commit='7041aa58ab2d001f670442df28e178b4b6be1538', set='bn2-set.xml', gear='fixed', label='Britten-Norman BN-2 Islander', livery='Models/Liveries/default.xml', debrand={'*': {'rects': [(0.56, 0.31, 0.69, 0.35), (0.03, 0.42, 0.16, 0.455), (0.51, 0.06, 0.58, 0.08), (0.51, 0.24, 0.58, 0.265), (0.07, 0.09, 0.17, 0.11), (0.07, 0.21, 0.17, 0.23), (0.68, 0.08, 0.75, 0.14), (0.68, 0.18, 0.75, 0.27)]}}),
    dict(file='p-yk18', not_gear='^porte([DG]|droite|gauche)$', repo='Yak-18T', commit='f618387dc1cc978a0ee2f835c4047834ec3761d8', set='yak18t-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Yakovlev Yak-18T', simplify=0.001, debrand={'texture.png': {'sat': False, 'marks': [(0.252, 0.194, 0.344, 0.212), (0.262, 0.211, 0.322, 0.233), (0.666, 0.362, 0.756, 0.377), (0.680, 0.376, 0.738, 0.399)]}}),  # Aeroflot's name and badge painted out
    dict(file='p-st75', sit=True, repo='Stearman', commit='db57b5b2c33eac5463c1b0ace6804ea1c265e306', set='stearman-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Boeing Stearman', simplify=0.001),
    dict(file='p-dhc1', sit=True, repo='dhc1', commit='f507260d6d5f260c938ea930e7e3cbc19bcfa9b6', set='dhc1-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='De Havilland Canada DHC-1 Chipmunk', simplify=0.001),
    dict(file='p-z50', sit=True, repo='Zlin-50lx', commit='d93046ce7ae65d8ce4fd2cbce1f87be79597c5b3', set='z50lx-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Zlin Z-50', simplify=0.001),
    dict(file='p-pts1', sit=True, repo='PittsS1C', commit='299db7cc25acf8e430a4540b7f4507ddb065a233', set='pittss1c-set.xml', gear='fixed', label='Pitts S-1 Special', simplify=0.001),
    dict(file='p-cp10', sit=True, repo='Cap10B', commit='23b9e3c9f5c1c86289c1b172b63b34fdcedc8dad', set='cap10b-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Mudry CAP 10', simplify=0.001),
    dict(file='p-dv20', repo='Katana', commit='fbdbfb8f3a5fb9d812be79d91e78ed6333f46ee6', set='katana-set.xml', livery='Models/Liveries/default.xml', gear='fixed', label='Diamond DA20 Katana', simplify=0.001),
    dict(file='p-an2', sit=True, skip='^Paneli$|^Salon$|^Kresla$|^Gruz', recolour={'ac3dmat6': [0.33, 0.42, 0.27], 'ac3dmat7': [0.22, 0.29, 0.18], 'ac3dmat10.001': [0.16, 0.16, 0.17]}, repo='an2', commit='f82fcc3082d79268d0dd5979ded473f8a78f260b', set='an2-set.xml', gear='fixed', label='Antonov An-2', simplify=0.001),
    dict(file='p-e145', repo='Embraer-ERJ-145', commit='6bb8e16db9772e5b9a6012de7c955e064c6550e1', set='erj145-set.xml', livery='Models/Liveries/default.xml', gear='strip', label='Embraer ERJ 145', debrand={'*': {}}, simplify=0.001),
    dict(file='p-f100', repo='fokker100', commit='f302c725ef7c29946b882f727c6234434011cb50', set='fokker100-set.xml', livery='Models/f100/Liveries/Fokker100.xml', gear='strip', label='Fokker 100'),
    dict(file='p-d328', repo='Do328', commit='852026b6b0f113c3636260e520e228c799892bcb', set='do328-110-set.xml', gear='strip', label='Dornier 328', simplify=0.001),
    dict(file='p-d228', repo='Do-228', commit='502b22e1c55ea28d9668e088fea25fbabf6171fc', set='do228-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Dornier 228', simplify=0.001),
    dict(file='p-md11', keep='^Pylons$', repo='MD-11', commit='63ba452c1f001d283babeb9887446290a40609d8', set='MD-11-set.xml', livery='Models/Liveries/MCD.xml', gear='strip', label='McDonnell Douglas MD-11', simplify=0.001),
    dict(file='p-b722', repo='727-230', commit='ba983e8ef20ec363bd7d56c6fbc9aa24ea329375', set='727-230-JSB-set.xml', livery='Models/Liveries/BOE.xml', gear='strip', label='Boeing 727-200', simplify=0.001),
    dict(file='p-dc10', repo='DC-10-30', commit='ed4c5ee72c5b9d51efef510f876ab5786b731cb5', set='DC-10-30-set.xml', gear='strip', label='McDonnell Douglas DC-10-30', simplify=0.001),
    dict(file='p-b732', repo='737-200', commit='fe8e7bf298520df997a2288a93a2e06d0876c313', set='737-200-set.xml', livery='Models/Liveries/default.xml', gear='strip', label='Boeing 737-200', debrand={'*': {'rects': [(0.21, 0.03, 0.36, 0.065), (0.64, 0.17, 0.80, 0.20)]}}, skip='stair', simplify=0.001),
    dict(file='p-b733', keep='pylon', repo='737-300', commit='832d6691a7b210afd4b90ac046e838a1bade2e1f', set='737-300-set.xml', gear='strip', label='Boeing 737-300', simplify=0.001),
    dict(file='p-b735', keep='pylon', repo='737-500', commit='295beeb9107265ca6c956ed31f6671cc6544b0d5', set='737-500-set.xml', livery='Models/Liveries/White.xml', gear='strip', label='Boeing 737-500', simplify=0.002),
    dict(file='p-a306', repo='A300-600', commit='ddcb7ecbecf8f46bdf2b7a36ed5c31396f106dc0', set='A300-603-set.xml', gear='strip', label='Airbus A300-600', debrand={'*': {'rects': [(0.04, 0.30, 0.11, 0.33), (0.29, 0.475, 0.36, 0.505), (0.90, 0.73, 0.97, 0.765), (0.69, 0.91, 0.76, 0.94)]}}, simplify=0.001),
    dict(file='p-a310', repo='A310', commit='33700b4580f17601e4c436d31bf531bc7ec2e6d4', set='A310-308-set.xml', livery='Models/Liveries/Airbus90.xml', gear='strip', label='Airbus A310', simplify=0.001),
    dict(file='p-l101', repo='L1011', commit='1c81ca158e04c7cd1ae104bbaec35bf42233fe6e', set='L1011-1-set.xml', livery='Models/Liveries/prototype.xml', gear='strip', label='Lockheed L-1011 TriStar', simplify=0.001),
    dict(file='p-t154', repo='tu154b', commit='5a44bbfbf999a13f2272b8579dd2b711122476b8', set='tu154b-set.xml', gear='strip', label='Tupolev Tu-154B', debrand={'*': {}}, simplify=0.001),
    dict(file='p-t134', repo='Tu-134', commit='89c70241bacbcffd8ed4a488c669571b2d07a102', set='tu134-set.xml', livery='Models/Liveries/default.xml', gear='strip', label='Tupolev Tu-134', debrand={'*': {}}, simplify=0.001),
    dict(file='p-il76', repo='Il-76', commit='9fb7222c86bcfdaa39bb9c258c47b9be14b4dd26', set='il76-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Ilyushin Il-76', debrand={'*': {}}, simplify=0.001),
    dict(file='p-a124', repo='An-124', commit='4633cc1c2a414598c498c7d0bd89d2b3047d539e', set='An-124-set.xml', livery='Models/Liveries/Antonov.xml', gear='own', label='Antonov An-124 Ruslan', simplify=0.001),
    dict(file='p-an12', level=True, repo='Antonov-An-12', commit='8926b7deb83750572833b11b9c7c629306851b58', set='an12-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Antonov An-12', simplify=0.001),
    dict(file='p-dc3', sit=True, not_gear='^porteA$', repo='Douglas-DC3', commit='ba1072891af6a16066578f11c880ce115cff07d0', set='dc-3-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Douglas DC-3', debrand={'*': {}}, texopt=1024, simplify=0.002),
    dict(file='p-dc6', repo='DC6', commit='93b85a97efa5274cca16849c72aea5367e309ca2', set='dc6-set.xml', gear='strip', label='Douglas DC-6B', debrand={'*': {'rects': [(0.23, 0.145, 0.54, 0.165), (0.46, 0.425, 0.78, 0.445)]}}),
    dict(file='p-l410', repo='Let-L410', commit='dc653f62189fc43c37a8bd3736690df97b35097b', set='l410-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Let L-410 Turbolet', debrand={'*': {'rects': [(0.42, 0.645, 0.55, 0.685)]}}, simplify=0.001),
    dict(file='p-crj2', keep='Eng\\dPylon', repo='CRJ200', commit='4ae57306711bb54757b7c0767b53edc2b5e6bc46', set='CRJ200-set.xml', gear='strip', label='Bombardier CRJ200', debrand={'*': {}}, simplify=0.001),
    dict(file='p-dh8c', recolour={'ac3dmat5': [0.16, 0.18, 0.21]}, repo='DHC8', commit='37ed47c80200d7879ebcd11a3139abbb026d8498', set='dhc8-set.xml', gear='strip', label='De Havilland Canada Dash 8-300', debrand={'*': {}}, simplify=0.001),
    dict(file='p-dhc4', level=True, repo='dhc4', commit='4b03db5e6e99459b6a98e5a55656214f12f72170', set='dhc4-set.xml', livery='Models/Liveries/default.xml', gear='own', label='De Havilland Canada DHC-4 Caribou', simplify=0.001),
    dict(file='p-ys11', repo='YS-11', commit='7924e018b2872bbc90e3954fbec05a6a3d412c7a', set='YS-11-set.xml', gear='strip', label='NAMC YS-11', debrand={'ys-11.png': {'sat': False, 'marks': [(0.527, 0.190, 0.575, 0.206), (0.059, 0.491, 0.107, 0.507)]}}),  # the registration JA8611 painted out
    dict(file='p-sc7', repo='Skyvan', commit='48716b45adec5ff24b1bced59d460c88f6d6c25c', set='skyvan-set.xml', livery='Models/Liveries/basic.xml', gear='fixed', label='Short SC.7 Skyvan', simplify=0.001),
    dict(file='p-s210', repo='Caravelle', commit='aeb2c6c942fa99209c3b6af77ed2f0bc23e1561b', set='caravelle-set.xml', livery='Models/Liveries/default.xml', gear='strip', label='Sud Aviation Caravelle', debrand={'*': {'rects': [(0.05, 0.80, 0.14, 0.90), (0.63, 0.76, 0.73, 0.87), (0.38, 0.04, 0.56, 0.065), (0.46, 0.175, 0.62, 0.195), (0.09, 0.895, 0.16, 0.91), (0.61, 0.86, 0.69, 0.875)]}}, simplify=0.001),
    dict(file='p-cons', repo='Lockheed1049h', commit='6a990b3f99b3764d6c1323689fb6618313ac4fab', set='Lockheed1049h-set.xml', gear='strip', label='Lockheed L-1049 Super Constellation', debrand={'*': {}}, simplify=0.001),
    dict(file='p-tu95', repo='TU-95', commit='e8a7e6d1282ae591def2657e5aae9b90ba014f82', set='tu95-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Tupolev Tu-95', simplify=0.001),
    dict(file='p-b74s', repo='747SP', commit='a215d642f6cc28cc7677ec0395386155e9a995cf', set='747SP-set.xml', livery='Models/Liveries/Default.xml', gear='strip', label='Boeing 747SP', simplify=0.001),
    dict(file='p-b703', keep='^pylon', repo='707-320', commit='c5e583dac2c918ac65117af6a9094ea2fe603abe', set='707-320C-set.xml', gear='strip', label='Boeing 707-320C', debrand={'*': {}}),
    dict(file='p-f15', repo='F-15', commit='ec74a747b5aac8b0f80d194b604d51c915168afd', set='f15c-set.xml', gear='own', label='McDonnell Douglas F-15C Eagle', soften=40, simplify=0.001, skip='Fasteners|^tank-|CanopyWire|convexhull|ShootLight|ReadyLight|CanopyMirror'),
    dict(file='p-f18', repo='f18', commit='d4b736d4d990c83fe98598278bfc3db6d34af720', set='f18-set.xml', gear='own', label='McDonnell Douglas F/A-18 Hornet'),
    dict(file='p-f22', repo='F-22', commit='da046fba441d9fb513b981905bcee80fd61e6706', set='F-22-jsbsim-set.xml', gear='own', label='Lockheed Martin F-22 Raptor', simplify=0.001),
    dict(file='p-f35', repo='F-35B', commit='2726b3bdf3c7c54ea09a5d4a248e86a739604ca7', set='F-35B-yasim-set.xml', livery='Models/Liveries/Default.xml', gear='own', label='Lockheed Martin F-35B Lightning II', simplify=0.001),
    dict(file='p-a10', repo='A-10', commit='89a5e6f5f23dcc68d35b030b946d8406cb412dc3', set='A-10-set.xml', gear='own', label='Fairchild Republic A-10 Thunderbolt II', simplify=0.002),
    dict(file='p-eufb', level=True, repo='EF2000', commit='2dfebe9614fe186e99d3c213139b42c224de4fa8', set='EF2000-set.xml', gear='own', label='Eurofighter Typhoon', simplify=0.001),
    dict(file='p-tor', repo='Tornado', commit='11c8cca2bc18f8be62f6a02d59b2ad6aef77ebc2', set='tornado-IDS-set.xml', gear='own', label='Panavia Tornado', skip='innerwingtank|FuelHose|^guns', simplify=0.001),
    dict(file='p-sb37', repo='JA37', commit='29bd9e51475df2120697acc3b9c3657a43992518', set='JA37-Viggen-set.xml', gear='own', label='Saab 37 Viggen', skip='^blah|gunpod|mirrorholder|inside', simplify=0.001),
    dict(file='p-sb39', level=True, repo='JAS39-Gripen', commit='cd4cd2f42a8d8495abccaedaffca080b5b3d476c', set='gripen-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Saab JAS 39 Gripen', simplify=0.001),
    dict(file='p-mir2', repo='Mirage-2000', commit='abecc6ebce2b15dcd96b611884ab68b612a566b4', set='m2000-5-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Dassault Mirage 2000-5', skip='fuel-truck|parking|external-power|BIPLACE|perche|echelle|ladder|cache|logos', simplify=0.001),
    dict(file='p-su27', repo='Su-27', commit='a9c4863886a5835dfa4406698dd4557fbf72a3aa', set='SU-27-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Sukhoi Su-27'),
    dict(file='p-mg29', not_gear='^Louvers', repo='MiG-29', commit='646e9f9d6b958773e69cbde74602642c91fcfcaf', set='Mig-29-set.xml', gear='own', label='Mikoyan MiG-29'),
    dict(file='p-hawk', repo='BAe-Hawk', commit='ae03ac7038d5970ae0abba2b5719da5b1fe1656a', set='hawkT2-set.xml', livery='Models/liveries/s100a.xml', gear='own', label='BAE Systems Hawk T2', simplify=0.001),
    dict(file='p-t38', repo='T38', commit='22ef0585687a963b6635d7881e827ef89cc94a4b', set='T38-set.xml', gear='own', label='Northrop T-38 Talon'),
    dict(file='p-pc7', repo='pc7', commit='6b4d4f418cd2e6604036e7c2cec048db779ec644', set='pc7-set.xml', gear='own', label='Pilatus PC-7', simplify=0.001),
    dict(file='p-pc21', level=True, repo='PC-21', commit='bffe975944451b3e732c0e32962837b1aa2b592b', set='PC-21-set.xml', livery='Models/Liveries/Default.xml', gear='own', label='Pilatus PC-21', simplify=0.001),
    dict(file='p-ajet', level=True, repo='Alphajet', commit='e0862454d94a4f859edf82f5f587785eb2e9e029', set='alphajet-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Dassault/Dornier Alpha Jet', simplify=0.001),
    dict(file='p-l39', repo='L39', commit='db4e20d88a78b3af2c8fb01f3078efb1220a6364', set='l39-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Aero L-39 Albatros', skip='external_tank|^gun', simplify=0.001),
    dict(file='p-l159', repo='L-159', commit='715db8c58d83e4901c70e681ea728f92ad211f8e', set='L-159-set.xml', gear='own', label='Aero L-159 ALCA', simplify=0.001),
    dict(file='p-t6', repo='T-6', commit='15837eeccf087353a1636992ded82585f87d5dbb', set='T-6-set.xml', gear='own', label='Beechcraft T-6 Texan II', simplify=0.001),
    dict(file='p-c17', repo='C-17', commit='c5e85f7b510b0a0f123554336b5539aa020faee2', set='C-17-set.xml', livery='Models/Liveries/Blank.xml', gear='own', label='Boeing C-17 Globemaster III', simplify=0.001),
    dict(file='p-c5', keep='^Pylon', repo='C-5', commit='33ec1e31edba664cabd01b759be07501206ad0f4', set='C-5-set.xml', livery='Models/Liveries/White.xml', gear='own', label='Lockheed C-5 Galaxy', simplify=0.002),
    dict(file='p-a400', repo='A400M', commit='9afb7547648050c551df09152f5b2d113613a8c5', set='a400m-set.xml', gear='own', label='Airbus A400M Atlas', simplify=0.001),
    dict(file='p-c160', repo='C-160-Transall', commit='c4ef6d11cf9c2e6083f8aadf11c113330bd155eb', set='c160-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Transall C-160', simplify=0.001),
    dict(file='p-k35r', repo='KC135', commit='a5ce4e384158e88820ede7d55838044cbf74f7f6', set='KC135-set.xml', gear='strip', label='Boeing KC-135 Stratotanker'),
    dict(file='p-e3', keep='^pylon', repo='E3B', commit='cce46d4f6505bde34c63cbf3f537f1341d18c3dd', set='E3B-set.xml', livery='Models/Liveries/NATO.xml', gear='strip', label='Boeing E-3 Sentry', simplify=0.001),
    dict(file='p-b52', repo='B-52F', commit='344df48dcb8231742615ef5f17bfb5a24b06f9cf', set='B-52F-set.xml', gear='own', label='Boeing B-52 Stratofortress', simplify=0.001),
    dict(file='p-b1', repo='B-1B', commit='b3c3292579cfd5c8831fe9fc15c5c20e9df34085', set='B-1B-set.xml', gear='own', label='Rockwell B-1B Lancer', simplify=0.002),
    dict(file='p-b2', level=True, keep='^cockpit_glass', repo='B-2', commit='7c82ca7f00efab7988b43fad49c4bc2bf71d3ada', set='B-2-set.xml', gear='own', label='Northrop B-2 Spirit'),
    dict(file='p-cl2t', repo='Bombardier-415', commit='0ecb1a95d5a3c02c6196f3eeb2a9341988067e34', set='cl415-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Canadair CL-415', simplify=0.001),
    dict(file='p-cat', repo='PBY-Catalina', commit='aaca79a83c9feadc8f52de497d64876636889b9e', set='PBY-5A-set.xml', props={'sim/multiplay/generic/float$': 1.0}, gear_names='Train|Roue', keep='Train', livery='Models/Liveries/default.xml', gear='own', label='Consolidated PBY-5A Catalina', simplify=0.001),
    dict(file='p-e2', keep='rotodome-pylon', repo='E-2C', commit='99d023a66de39ea1c04e862646851c3c7ca0b9be', set='E-2C-set.xml', gear='own', label='Grumman E-2C Hawkeye', simplify=0.001),
    dict(file='p-c2', level=True, repo='C-2A', commit='60124379374c1b2ff7ee4c525f775d456acc94f7', set='c-2a-set.xml', livery='Models/Liveries/default.xml', gear='own', label='Grumman C-2A Greyhound', simplify=0.001),
    dict(file='p-f14', repo='F-14B', commit='685f1efa4a8bd35eb1e85ec7d2255ef03e85cfb4', set='f-14b-set.xml', livery='Models/Liveries/checkmates.xml', gear='own', label='Grumman F-14 Tomcat', simplify=0.001),
    dict(file='p-a4', level=True, repo='a4', commit='b98c23fcdf2218b6e3eb44314342fbf0381ca311', set='a4f-set.xml', gear='own', label='Douglas A-4 Skyhawk', simplify=0.001),
    dict(file='p-mg21', repo='MiG-21bis', commit='e311484c897339337c464f9f0cacd458ade68962', set='MiG-21bis-set.xml', livery='Models/Liveries/Default.xml', gear='own', label='Mikoyan-Gurevich MiG-21bis', simplify=0.001),
]
for _m in MODELS: _m.setdefault('url', FG + _m['repo'])

def fetch(base):
    for repo, (url, commit) in sorted({c['repo']: (c['url'], c['commit']) for c in MODELS}.items()):
        d = os.path.join(base, repo)
        if os.path.isdir(d): continue
        if 'gitlab.com/flightgear/fgdata' in url:  # one folder of FlightGear's base data
            sub = url.split('/-/tree/')[1].split('/', 1)[1]
            os.makedirs(d, exist_ok=True)
            subprocess.run(f'curl -sSL "https://gitlab.com/api/v4/projects/flightgear%2Ffgdata/repository/archive.tar.gz?sha={commit}&path={sub}" | tar xz --strip-components=4 -C "{d}"', shell=True, check=False)
        else:
            subprocess.run(['git', 'clone', '-q', url, d], check=False); subprocess.run(['git', '-C', d, 'checkout', '-q', commit], check=False)

if __name__ == '__main__':
    args = sys.argv[1:]; mode = 'build'
    if args and args[0] in ('--fetch', '--optimise'): mode = args.pop(0)[2:]
    base = args[0] if args else '/tmp/fgair'; only = set(args[1:])
    if mode == 'fetch': fetch(base); sys.exit(0)
    dest = os.environ.get('DEST') or os.path.join(HERE, '..', 'site', 'app', 'models', 'aircraft')
    for cfg in MODELS:
        if only and cfg['file'] not in only: continue
        if mode == 'optimise': optimise(cfg, base, dest); continue
        if cfg.get('prepare'): cfg['prepare'](os.path.join(base, cfg['repo']))
        build(cfg, base, os.path.join(base, 'out'))
