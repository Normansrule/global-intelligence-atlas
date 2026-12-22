# SPDX-License-Identifier: AGPL-3.0-only
# v2.72 drop in: a made-up street for the tests, in the shapes the real services answer with (checked against
# api.panoramax.xyz and commons.wikimedia.org on 2026-12-19). Only used when MOCK_SV=1, so older tests keep the
# one-picture answers in gevmock.py.
#   Main Street runs east from (48.86, 2.30): eight 360-degree panoramas 10 m apart, one sequence.
#   Side Street runs north from the third panorama: four ordinary photos 10 m apart, another sequence.
#   Twelve Commons photos stand round a square 60 m north-east: four say which way the camera faced, four give the
#   place they show, four say neither. One SVG map and one sound file must be left out.
import json, io, math, os, re, urllib.parse
import gevmock

ON = os.environ.get('MOCK_SV') == '1'
LAT0, LNG0 = 48.86, 2.30
M_LAT = 110540.0; M_LNG = 111320.0 * math.cos(math.radians(LAT0))
def at(x, y): return [round(LNG0 + x / M_LNG, 7), round(LAT0 + y / M_LAT, 7)]
CALLS = {'search': 0, 'item': 0, 'commons': 0, 'mapillary': 0, 'img': 0}

def _item(i, seq, xy, heading, pano, n, by='A. Walker', lic='CC-BY-SA-4.0'):
    pid = f'{seq}-{i}'
    links = [{'rel': 'license', 'href': 'https://creativecommons.org/licenses/by-sa/4.0/'}, {'rel': 'self', 'href': f'https://api.panoramax.xyz/api/collections/{seq}/items/{pid}'}]
    if i > 0: links.append({'rel': 'prev', 'id': f'{seq}-{i-1}', 'href': f'https://api.panoramax.xyz/api/collections/{seq}/items/{seq}-{i-1}', 'geometry': {'type': 'Point', 'coordinates': n(i - 1)}})
    if n(i + 1): links.append({'rel': 'next', 'id': f'{seq}-{i+1}', 'href': f'https://api.panoramax.xyz/api/collections/{seq}/items/{seq}-{i+1}', 'geometry': {'type': 'Point', 'coordinates': n(i + 1)}})
    io_ = {'camera_model': 'Max', 'field_of_view': 360, 'sensor_array_dimensions': [5760, 2880]} if pano else {'camera_model': 'Phone', 'field_of_view': 70, 'sensor_array_dimensions': [4000, 3000]}
    kind = 'pano' if pano else 'flat'
    return {'type': 'Feature', 'id': pid, 'collection': seq, 'geometry': {'type': 'Point', 'coordinates': xy}, 'links': links,
            'providers': [{'name': by, 'roles': ['producer']}],
            'assets': {k: {'href': f'https://sv.test.invalid/{kind}/{pid}/{k}.jpg'} for k in ('hd', 'sd', 'thumb')},
            'properties': {'license': lic, 'datetime': f'2025-0{1 + i % 9}-15T10:00:00+00:00', 'view:azimuth': heading, 'geovisio:producer': 'walker@example.org', 'pers:interior_orientation': io_}}

MAIN = [at(i * 10, 0) for i in range(8)]
SIDE = [at(20, 10 + i * 10) for i in range(4)]
ITEMS = [_item(i, 'main', MAIN[i], 90, True, lambda k: MAIN[k] if 0 <= k < 8 else None) for i in range(8)] + \
        [_item(i, 'side', SIDE[i], 0, False, lambda k: SIDE[k] if 0 <= k < 4 else None, by='B. Rider', lic='etalab-2.0') for i in range(4)]
BY_ID = {f['id']: f for f in ITEMS}

SQ = (60, 60)  # the square the Commons photos look at
def _commons():
    pages = {}
    for i in range(12):
        a = math.radians(i * 30); cx, cy = SQ[0] + 40 * math.sin(a), SQ[1] + 40 * math.cos(a)
        lng, lat = at(cx, cy); face = (i * 30 + 180) % 360  # facing the square
        coords = [{'lat': lat, 'lon': lng, 'primary': '', 'type': 'camera'}]
        text = '{{Information|description=A photo}}'
        if i % 3 == 0: text += '{{Location|%s|%s|heading:%s}}' % (lat, lng, face)
        elif i % 3 == 1: o = at(*SQ); coords.append({'lat': o[1], 'lon': o[0], 'type': 'landmark'})
        pages[str(100 + i)] = {'pageid': 100 + i, 'ns': 6, 'title': f'File:Test square view {i}.jpg', 'coordinates': coords,
            'revisions': [{'slots': {'main': {'*': text}}}],
            'imageinfo': [{'mime': 'image/jpeg', 'width': 4000, 'height': 3000, 'thumbwidth': 1024, 'thumbheight': 768,
                'thumburl': f'https://sv.test.invalid/photo/{i}/1024px.jpg', 'url': f'https://sv.test.invalid/photo/{i}/full.jpg',
                'descriptionurl': f'https://commons.wikimedia.org/wiki/File:Test_square_view_{i}.jpg',
                'extmetadata': {'ObjectName': {'value': f'Test square, view {i}'}, 'ImageDescription': {'value': f'The <b>square</b> seen from spot {i}'}, 'Artist': {'value': f'<a href="x">Photographer {i}</a>'}, 'LicenseShortName': {'value': 'CC BY-SA 4.0' if i % 2 else 'CC BY 4.0'}, 'DateTimeOriginal': {'value': '2023-06-0%d 12:00:00' % (1 + i % 9)}}}]}
    o = at(*SQ)
    pages['200'] = {'pageid': 200, 'ns': 6, 'title': 'File:Map of the test square.svg', 'coordinates': [{'lat': o[1], 'lon': o[0], 'primary': ''}], 'imageinfo': [{'mime': 'image/svg+xml', 'thumburl': 'https://sv.test.invalid/photo/99/map.png', 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Map.svg', 'extmetadata': {}}]}
    pages['201'] = {'pageid': 201, 'ns': 6, 'title': 'File:Bells of the test square.ogg', 'coordinates': [{'lat': o[1], 'lon': o[0], 'primary': ''}], 'imageinfo': [{'mime': 'application/ogg', 'url': 'https://sv.test.invalid/photo/98/bells.ogg', 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Bells.ogg', 'extmetadata': {}}]}
    return {'batchcomplete': '', 'query': {'pages': pages}}
COMMONS = _commons()

MAPILLARY = {'data': [{'id': '9001', 'computed_geometry': {'type': 'Point', 'coordinates': at(35, -8)}, 'compass_angle': 270, 'is_pano': True, 'captured_at': 1717236000000,
                       'thumb_256_url': 'https://sv.test.invalid/pano/mly-9001/thumb.jpg', 'thumb_2048_url': 'https://sv.test.invalid/pano/mly-9001/sd.jpg', 'thumb_original_url': 'https://sv.test.invalid/pano/mly-9001/hd.jpg', 'creator': {'username': 'mly_user'}}]}

_IMG = {}
def _picture(kind, key):
    """A made-up picture: a striped sky-and-street panorama with the compass letters on it, or a coloured photo."""
    k = (kind, key)
    if k in _IMG: return _IMG[k]
    try:
        from PIL import Image, ImageDraw
        seed = sum(ord(c) for c in key)
        if kind == 'pano':
            w, h = 1024, 512; im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
            for y in range(h):
                t = y / h; c = (int(90 + 120 * t), int(150 + 70 * t), int(230 - 20 * t)) if t < 0.5 else (int(70 + 60 * (t - 0.5)), int(72 + 50 * (t - 0.5)), int(78 + 40 * (t - 0.5)))
                d.line([(0, y), (w, y)], fill=c)
            for i in range(16):  # houses along the horizon, different in every picture
                x = i * 64 + (seed * 7 + i * 13) % 30; hh = 30 + (seed * (i + 3)) % 90
                d.rectangle([x, 256 - hh, x + 44, 262], fill=(120 + (seed + i * 40) % 100, 100 + (i * 23) % 80, 90 + (seed * i) % 70))
            for i, word in enumerate(['N', 'E', 'S', 'W']):  # the picture's middle is its heading (east for Main Street)
                d.text(((i * 256 + 512 - 256) % w, 280), word, fill=(255, 255, 255))
        else:
            w, h = 640, 480; im = Image.new('RGB', (w, h), (60 + seed * 37 % 160, 80 + seed * 53 % 140, 90 + seed * 71 % 130)); d = ImageDraw.Draw(im)
            d.rectangle([0, 300, w, h], fill=(90, 90, 96)); d.polygon([(200, 300), (320, 120 + seed % 60), (440, 300)], fill=(200, 180, 150)); d.text((20, 20), key, fill=(255, 255, 255))
        b = io.BytesIO(); im.save(b, 'JPEG', quality=80); _IMG[k] = b.getvalue()
    except Exception:
        _IMG[k] = gevmock.JPG
    return _IMG[k]

def js(o): return (200, json.dumps(o), 'application/json')
def route(u):
    if not ON: return None
    if 'api.panoramax.xyz/api/search' in u:
        CALLS['search'] += 1
        m = re.search(r'bbox=([-\d.,]+)', urllib.parse.unquote(u)); w, s, e, n = [float(v) for v in m.group(1).split(',')]
        if os.environ.get('MOCK_SV_EMPTY') == '1' or (n - s) > 2: return js({'type': 'FeatureCollection', 'features': []})
        return js({'type': 'FeatureCollection', 'features': [f for f in ITEMS if w <= f['geometry']['coordinates'][0] <= e and s <= f['geometry']['coordinates'][1] <= n]})
    if 'api.panoramax.xyz/api/collections/' in u:
        CALLS['item'] += 1; f = BY_ID.get(u.rstrip('/').split('/')[-1].split('?')[0]); return js(f) if f else (404, '{}', 'application/json')
    if 'commons.wikimedia.org/w/api.php' in u and 'generator=geosearch' in u:
        CALLS['commons'] += 1; return js(COMMONS if os.environ.get('MOCK_SV_EMPTY') != '1' else {'batchcomplete': ''})
    if 'graph.mapillary.com/images' in u:
        CALLS['mapillary'] += 1; return js(MAPILLARY) if 'access_token=MLY' in u else (401, '{"error":{}}', 'application/json')
    if u.startswith('https://sv.test.invalid/'):
        CALLS['img'] += 1; p = u.split('/'); return (200, _picture('pano' if p[3] == 'pano' else 'photo', p[4]), 'image/jpeg')
    return None
