# SPDX-License-Identifier: AGPL-3.0-only
# v2.79 a made-up old town for the city model and building tests: this container cannot reach OpenStreetMap, the
# imagery or the elevation servers, so the tests serve their own. It is built the way OpenStreetMap maps a real town:
# courtyard blocks as multipolygon relations, rows of gabled houses, a cathedral drawn part by part (nave, crossing,
# dome, a tower with its spire), a church with an onion dome in a park, a cluster of glass towers, and mapped trees.
# Its aerial photograph is painted from the same plan (roofs, streets, courtyards, the park), and the ground is a
# gentle hill, so pictures from the tests look like a town and not like noise.
import io, json, math, random
from PIL import Image, ImageDraw, ImageFilter

M_LAT = 111320.0
def mlng(lat): return 111320.0 * math.cos(math.radians(lat))

class Town:
    def __init__(self, lat, lng, seed=7):
        self.lat, self.lng = lat, lng; R = random.Random(seed); self.R = R
        self.els = []; self.paint = []  # paint: (kind, [(x, y)...], colour)
        self.nid = 1
        def ll(x, y): return {'lat': lat + y / M_LAT, 'lon': lng + x / mlng(lat)}
        def way(tags, pts, paint=None):
            self.els.append({'type': 'way', 'id': self.nid, 'tags': tags, 'geometry': [ll(x, y) for x, y in pts + [pts[0]]]}); self.nid += 1
            if paint: self.paint.append((paint[0], pts, paint[1]))
        def rel(tags, outer, inner, paint):
            self.els.append({'type': 'relation', 'id': self.nid, 'tags': {'type': 'multipolygon', **tags}, 'members': [
                {'type': 'way', 'role': 'outer', 'geometry': [ll(x, y) for x, y in outer + [outer[0]]]},
                {'type': 'way', 'role': 'inner', 'geometry': [ll(x, y) for x, y in inner + [inner[0]]]}]}); self.nid += 1
            self.paint.append(('roof', outer, paint)); self.paint.append(('yard', inner, (92, 104, 78)))
        def circle(cx, cy, r, n=24): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
        self.circle = circle
        WALLS = ['#e8dcc4', '#d9c3a0', '#c98f6b', '#efe7d6', '#b9b2a6', '#d6b98c', '#cfa98a', '#e3d3b5']
        ROOFS = [(150, 78, 56), (126, 70, 52), (96, 96, 102), (140, 90, 64), (110, 110, 112)]
        BW, BH, ST = 86, 64, 16  # block size and street width (m)
        for bi in range(-6, 7):
            for bj in range(-7, 8):
                x0 = bi * (BW + ST) - BW / 2; y0 = bj * (BH + ST) - BH / 2; x1 = x0 + BW; y1 = y0 + BH
                cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
                if abs(bi) <= 1 and abs(bj) <= 1:
                    continue  # the cathedral square
                if bi in (2, 3) and bj in (-3, -2):
                    if bi == 2 and bj == -3: self.park(x0, y0, x1 + BW + ST, y1 + BH + ST, way)
                    continue
                if bi >= 4 and bj >= 3:  # the business district: glass towers on plinths
                    h = R.choice([92, 118, 136, 154, 104]); w = R.uniform(26, 34)
                    way({'building': 'office', 'height': str(h)}, [(cx - w, cy - w * 0.8), (cx + w, cy - w * 0.8), (cx + w, cy + w * 0.8), (cx - w, cy + w * 0.8)], ('roof', (88, 98, 108)))
                    continue
                if R.random() < 0.62:  # a courtyard block of flats
                    d = R.uniform(13, 17); lv = R.choice([4, 5, 5, 6, 6, 7])
                    tags = {'building': 'apartments', 'building:levels': str(lv), 'roof:levels': '1', 'building:colour': R.choice(WALLS), 'roof:colour': R.choice(['#8e4a38', '#5b5f66', '#7a4636'])}
                    rel(tags, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], [(x0 + d, y0 + d), (x1 - d, y0 + d), (x1 - d, y1 - d), (x0 + d, y1 - d)], R.choice(ROOFS))
                else:  # a row of gabled town houses on each long side
                    for side in (0, 1):
                        x = x0
                        while x < x1 - 6:
                            w = min(R.uniform(7, 11), x1 - x); lv = R.choice([3, 3, 4, 4, 5]); dd = R.uniform(11, 14)
                            ya, yb = (y0, y0 + dd) if side == 0 else (y1 - dd, y1)
                            way({'building': 'house', 'building:levels': str(lv), 'roof:shape': 'gabled', 'building:colour': R.choice(WALLS)}, [(x, ya), (x + w, ya), (x + w, yb), (x, yb)], ('roof', R.choice(ROOFS)))
                            x += w
                    self.paint.append(('yard', [(x0, y0 + 14), (x1, y0 + 14), (x1, y1 - 14), (x0, y1 - 14)], (88, 110, 70)))
        # the cathedral on its square: the outline, then its parts
        self.paint.append(('plaza', [(-150, -110), (150, -110), (150, 110), (-150, 110)], (196, 186, 166)))
        way({'building': 'cathedral', 'name': 'Cathedral of the Test', 'height': '96', 'wikipedia': 'en:Cathedral', 'start_date': '1248', 'amenity': 'place_of_worship'}, [(-70, -20), (54, -20), (54, 20), (-70, 20)], ('roof', (70, 78, 84)))
        way({'building:part': 'yes', 'height': '34', 'roof:shape': 'gabled', 'roof:height': '9', 'building:colour': '#cbbd9e', 'roof:colour': '#4f5a61'}, [(-50, -13), (30, -13), (30, 13), (-50, 13)])
        way({'building:part': 'yes', 'height': '30', 'roof:shape': 'gabled', 'roof:height': '8', 'building:colour': '#cbbd9e', 'roof:colour': '#4f5a61'}, [(14, -20), (40, -20), (40, 20), (14, 20)])
        way({'building:part': 'yes', 'height': '22', 'building:colour': '#c6b897'}, [(30, -13), (54, -13), (54, 13), (30, 13)])
        way({'building:part': 'yes', 'min_height': '30', 'height': '62', 'roof:shape': 'dome', 'roof:height': '16', 'building:colour': '#cbbd9e', 'roof:colour': '#5f9c86'}, circle(27, 0, 11, 28))
        way({'building:part': 'yes', 'height': '96', 'roof:shape': 'pyramidal', 'roof:height': '34', 'building:colour': '#c2b391', 'roof:colour': '#3f474d'}, [(-70, -9), (-52, -9), (-52, 9), (-70, 9)])
        # a church with an onion dome in the park
        px, py = 2.5 * (BW + ST), -2.5 * (BH + ST)
        way({'building': 'church', 'name': 'Church of the Onion', 'height': '30', 'amenity': 'place_of_worship'}, [(px - 9, py - 14), (px + 9, py - 14), (px + 9, py + 14), (px - 9, py + 14)], ('roof', (180, 150, 70)))
        way({'building:part': 'yes', 'height': '14', 'building:colour': '#f1ead8'}, [(px - 9, py - 14), (px + 9, py - 14), (px + 9, py + 14), (px - 9, py + 14)])
        way({'building:part': 'yes', 'min_height': '14', 'height': '30', 'roof:shape': 'onion', 'roof:height': '11', 'building:colour': '#f1ead8', 'roof:colour': '#d4a83c'}, circle(px, py, 5.5, 24))
        # one named glass tower
        way({'building': 'office', 'height': '182', 'name': 'Test Tower', 'building:material': 'glass'}, [(5.0 * (BW + ST) - 22, 4.0 * (BH + ST) - 22), (5.0 * (BW + ST) + 22, 4.0 * (BH + ST) - 22), (5.0 * (BW + ST) + 22, 4.0 * (BH + ST) + 22), (5.0 * (BW + ST) - 22, 4.0 * (BH + ST) + 22)], ('roof', (90, 100, 112)))

    def park(self, x0, y0, x1, y1, way):
        way({'leisure': 'park', 'name': 'Test Park'}, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], ('park', (78, 112, 60)))
        for _ in range(140):
            x = self.R.uniform(x0 + 4, x1 - 4); y = self.R.uniform(y0 + 4, y1 - 4)
            if abs(x - 2.5 * 102) < 22 and abs(y + 2.5 * 80) < 26: continue
            self.els.append({'type': 'node', 'id': self.nid, 'lat': self.lat + y / M_LAT, 'lon': self.lng + x / mlng(self.lat), 'tags': {'natural': 'tree'}}); self.nid += 1
            self.paint.append(('tree', self.circle(x, y, self.R.uniform(3, 5), 8), (44, 74, 38)))

    def overpass(self): return json.dumps({'elements': self.els})

    # ---- the aerial photograph, one 256 px map tile at a time
    def tile(self, z, x, y):
        n = 2 ** z; S = 512
        def px(lat, lng):
            fx = (lng + 180) / 360 * n; r = math.radians(lat); fy = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n
            return ((fx - x) * S, (fy - y) * S)
        def local(pt): return px(self.lat + pt[1] / M_LAT, self.lng + pt[0] / mlng(self.lat))
        im = Image.new('RGB', (S, S), (104, 104, 100)); d = ImageDraw.Draw(im)
        order = {'park': 0, 'plaza': 1, 'yard': 2, 'roof': 3, 'tree': 4}
        for kind, pts, col in sorted(self.paint, key=lambda p: order[p[0]]):
            poly = [local(p) for p in pts]
            if all(q[0] < -50 or q[0] > S + 50 for q in poly) or all(q[1] < -50 or q[1] > S + 50 for q in poly): continue
            d.polygon(poly, fill=col)
        # texture: a little grain, like a real photograph
        R = random.Random(z * 1_000_003 + x * 1009 + y)
        noise = Image.effect_noise((S, S), 22).convert('L')
        im = Image.composite(im, Image.new('RGB', (S, S), (0, 0, 0)), noise.point(lambda v: 235 + v // 12 if v < 255 else 255))
        im = im.filter(ImageFilter.GaussianBlur(0.6)).resize((256, 256), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'JPEG', quality=86); return b.getvalue()

    # ---- the ground: a gentle hill to the north-east of the square, in Terrarium encoding
    def height(self, lat, lng):
        X = (lng - self.lng) * mlng(self.lat); Y = (lat - self.lat) * M_LAT
        return 42 + 28 * math.exp(-((X - 420) ** 2 + (Y - 380) ** 2) / (520 ** 2)) - 6 * math.exp(-((X + 500) ** 2 + (Y + 300) ** 2) / (400 ** 2))
    def terrain(self, z, x, y):
        n = 2 ** z; im = Image.new('RGB', (256, 256)); P = im.load()
        for j in range(0, 256):
            fy = y + (j + 0.5) / 256; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * fy / n))))
            for i in range(0, 256):
                lng = (x + (i + 0.5) / 256) / n * 360 - 180; v = self.height(lat, lng) + 32768
                P[i, j] = (int(v // 256), int(v) % 256, int((v % 1) * 256))
        b = io.BytesIO(); im.save(b, 'PNG'); return b.getvalue()

def router(town, fallback):
    """A Playwright route handler serving the town's map data, photograph and ground, and `fallback` for the rest."""
    cache = {}
    def handler(route):
        u = route.request.url
        if 'overpass-api.de/api/interpreter' in u:
            return route.fulfill(status=200, body=town.overpass(), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
        if 'World_Imagery/MapServer/tile/' in u:
            z, y, x = [int(v) for v in u.split('/tile/')[1].split('?')[0].split('/')[:3]]
            k = ('p', z, x, y); cache[k] = cache.get(k) or town.tile(z, x, y)
            return route.fulfill(status=200, body=cache[k], headers={'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*'})
        if 'elevation-tiles-prod/terrarium/' in u:
            z, x, y = [int(v.split('.')[0]) for v in u.split('/terrarium/')[1].split('/')[:3]]
            k = ('t', z, x, y); cache[k] = cache.get(k) or town.terrain(z, x, y)
            return route.fulfill(status=200, body=cache[k], headers={'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*'})
        return fallback(route)
    return handler
