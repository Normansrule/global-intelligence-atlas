# SPDX-License-Identifier: AGPL-3.0-only
# v2.53 test data: a tiny 3D Tiles set (one tile, made-up blocks on a ground square) at lower Manhattan, standing in
# for Google Photorealistic 3D Tiles, which this build machine cannot reach and which need a key. Writes
# tests/e2e/tiles/tileset.json and tests/e2e/tiles/city.glb, then a Draco-compressed copy city-draco.glb (Google's tiles are
# Draco-compressed, so the test also exercises the decoder under the page's Content Security Policy):
#   python3 tests/e2e/make_test_tiles.py
#   npx @gltf-transform/cli draco tests/e2e/tiles/city.glb tests/e2e/tiles/city-draco.glb
import json, math, os, struct, random

LAT, LNG, H0 = 40.7075, -74.0110, 10.0  # the ground is 10 m above the ellipsoid here (made up, measured by the app)
A, E2 = 6378137.0, 6.69437999014e-3
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tiles')

def ecef(lat, lng, h):
    p, l = math.radians(lat), math.radians(lng); s = math.sin(p); N = A / math.sqrt(1 - E2 * s * s)
    return [(N + h) * math.cos(p) * math.cos(l), (N + h) * math.cos(p) * math.sin(l), (N * (1 - E2) + h) * s]

def enu_matrix(lat, lng, h):  # column-major, as 3D Tiles wants
    p, l = math.radians(lat), math.radians(lng); sp, cp, sl, cl = math.sin(p), math.cos(p), math.sin(l), math.cos(l)
    x, y, z = ecef(lat, lng, h)
    return [-sl, cl, 0, 0, -sp * cl, -sp * sl, cp, 0, cp * cl, cp * sl, sp, 0, x, y, z, 1]

pos, col, idx = [], [], []
def quad(a, b, c, d, rgb):
    i = len(pos) // 3
    for v in (a, b, c, d): pos.extend(v); col.extend(rgb)
    idx.extend([i, i + 1, i + 2, i, i + 2, i + 3])
def box(e0, n0, e1, n1, h, rgb):
    # glTF is y-up: (east, up, -north)
    P = lambda e, n, u: (e, u, -n)
    quad(P(e0, n0, h), P(e1, n0, h), P(e1, n1, h), P(e0, n1, h), [min(1, c * 1.15) for c in rgb])  # roof
    for (ea, na, eb, nb) in ((e0, n0, e1, n0), (e1, n0, e1, n1), (e1, n1, e0, n1), (e0, n1, e0, n0)):
        quad(P(ea, na, 0), P(eb, nb, 0), P(eb, nb, h), P(ea, na, h), rgb)

quad((-600, 0, 600), (600, 0, 600), (600, 0, -600), (-600, 0, -600), [0.42, 0.44, 0.40])  # the ground, 1.2 km square
random.seed(53)
for gx in range(-5, 6):
    for gy in range(-5, 6):
        if (gx, gy) == (0, 0): continue
        e, n = gx * 100 + random.uniform(-15, 15), gy * 100 + random.uniform(-15, 15); w = random.uniform(25, 45)
        h = random.choice([20, 35, 60, 90, 150, 240])
        box(e - w / 2, n - w / 2, e + w / 2, n + w / 2, h, [random.uniform(0.45, 0.8)] * 2 + [random.uniform(0.5, 0.85)])

def pad(b, ch=b'\x00'): return b + ch * ((4 - len(b) % 4) % 4)
pb = struct.pack(f'<{len(pos)}f', *pos); cb = struct.pack(f'<{len(col)}f', *col); ib = struct.pack(f'<{len(idx)}I', *idx)
binb = pad(pb) + pad(cb) + pad(ib)
xs, ys, zs = pos[0::3], pos[1::3], pos[2::3]
gltf = {
    'asset': {'version': '2.0', 'copyright': 'Test city (made up)'},
    'extensionsUsed': ['KHR_materials_unlit'],
    'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
    'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'COLOR_0': 1}, 'indices': 2, 'material': 0}]}],
    'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1]}, 'extensions': {'KHR_materials_unlit': {}}}],
    'buffers': [{'byteLength': len(binb)}],
    'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(pb)}, {'buffer': 0, 'byteOffset': len(pad(pb)), 'byteLength': len(cb)}, {'buffer': 0, 'byteOffset': len(pad(pb)) + len(pad(cb)), 'byteLength': len(ib)}],
    'accessors': [
        {'bufferView': 0, 'componentType': 5126, 'count': len(pos) // 3, 'type': 'VEC3', 'min': [min(xs), min(ys), min(zs)], 'max': [max(xs), max(ys), max(zs)]},
        {'bufferView': 1, 'componentType': 5126, 'count': len(col) // 3, 'type': 'VEC3'},
        {'bufferView': 2, 'componentType': 5125, 'count': len(idx), 'type': 'SCALAR'},
    ],
}
js = pad(json.dumps(gltf, separators=(',', ':')).encode(), b' ')
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'city.glb'), 'wb').write(glb)
tileset = {'asset': {'version': '1.1', 'tilesetVersion': 'v2.53 test'}, 'geometricError': 2000,
           'root': {'transform': enu_matrix(LAT, LNG, H0), 'boundingVolume': {'box': [0, 0, 120, 600, 0, 0, 0, 600, 0, 0, 0, 130]},
                    'geometricError': 0, 'refine': 'REPLACE', 'content': {'uri': 'city-draco.glb'}}}
json.dump(tileset, open(os.path.join(OUT, 'tileset.json'), 'w'), indent=1)
print('wrote', OUT, len(glb), 'bytes,', len(idx) // 3, 'triangles')
