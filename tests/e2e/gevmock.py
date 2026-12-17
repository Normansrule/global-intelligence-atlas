# SPDX-License-Identifier: AGPL-3.0-only
# Sample answers for the v2.41 features (gevtools.js, photos.js), each in its service's own format, so the tests never
# depend on a live feed: Radio Browser stations, an OSRM route, MBTA and Umo vehicles, GBFS bike stations,
# Planespotters and Wikimedia Commons photos, and a Panoramax street photo. Photos are the test tile image.
import json, math, os, time
HERE = os.path.dirname(__file__)
JPG = open(os.path.join(HERE, 'tile.jpg'), 'rb').read()
now = time.time()

# ---- Radio Browser: 80 stations around Europe and West Africa, plus one plain-http stream that must be dropped
_TAGS = ['news,talk', 'pop,hits', 'rock', 'classical', 'jazz', 'dance,electronic', 'folk,traditional', 'sport', '']
STATIONS = []
for i in range(80):
    lat = 35 + (i * 7.3) % 25 if i < 60 else 4 + (i % 10) * 1.1
    lng = -10 + (i * 13.7) % 40 if i < 60 else -15 + (i % 20) * 1.6
    STATIONS.append({'stationuuid': f'st-{i:03d}', 'name': f'Radio Test {i}', 'url_resolved': f'https://streams.example.org/s{i}.mp3', 'homepage': f'https://radio{i}.example.org/',
                     'favicon': 'https://upload.wikimedia.org/logo.png', 'tags': _TAGS[i % len(_TAGS)], 'country': 'Testland', 'countrycode': 'TL', 'state': f'Town {i}', 'language': 'english',
                     'codec': 'MP3', 'bitrate': 128, 'votes': 10, 'clickcount': 1000 - i, 'geo_lat': round(lat, 4), 'geo_long': round(lng, 4)})
STATIONS.insert(0, {'stationuuid': 'insecure', 'name': 'Plain http', 'url_resolved': 'http://x.example.org/', 'geo_lat': 50, 'geo_long': 5})

# ---- OSRM: a route through a few streets of central Paris
def osrm(u):
    pts = [[2.2945, 48.8584], [2.3010, 48.8610], [2.3120, 48.8650], [2.3250, 48.8660], [2.3376, 48.8606]]
    steps = [{'distance': 0 if k == len(pts) - 1 else 900, 'duration': 0 if k == len(pts) - 1 else 120, 'name': ['Quai Branly', 'Avenue de New York', 'Cours la Reine', 'Quai des Tuileries', ''][k],
              'maneuver': {'type': 'depart' if k == 0 else 'arrive' if k == len(pts) - 1 else 'turn', 'modifier': 'left' if k % 2 else 'right', 'location': p, 'bearing_after': 60}} for k, p in enumerate(pts)]
    return {'code': 'Ok', 'routes': [{'distance': 3600, 'duration': 480, 'geometry': {'type': 'LineString', 'coordinates': pts}, 'legs': [{'steps': steps}]}], 'waypoints': []}

# ---- MBTA and Umo: vehicles that move a little every call (so trails grow)
_calls = {'n': 0}
def mbta():
    _calls['n'] += 1; k = _calls['n']
    routes = ['Red', 'Orange', 'Green-B', 'CR-Worcester', '39', '1', 'Boat-F1']
    data = [{'id': f'y{i}', 'type': 'vehicle', 'attributes': {'latitude': 42.34 + (i % 8) * 0.006 + k * 0.0004, 'longitude': -71.09 + (i // 8) * 0.008, 'bearing': 45, 'current_status': 'IN_TRANSIT_TO', 'label': str(1000 + i), 'speed': 8, 'updated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())},
             'relationships': {'route': {'data': {'id': routes[i % len(routes)], 'type': 'route'}}}} for i in range(40)]
    return {'data': data, 'jsonapi': {'version': '1.0'}}
def umo():
    return {'vehicle': [{'id': str(4000 + i), 'routeTag': '504' if i % 3 == 0 else '29', 'lat': f'{43.64 + (i % 6) * 0.005:.5f}', 'lon': f'{-79.40 + (i // 6) * 0.007:.5f}', 'heading': '90', 'secsSinceReport': '12', 'speedKmHr': '18', 'predictable': 'true'} for i in range(24)], 'lastTime': {'time': str(int(now * 1000))}}

# ---- GBFS: 30 stations in Manhattan (Citi Bike) and 20 in Paris (Vélib')
def gbfs(u):
    paris = 'velib' in u; n = 20 if paris else 30
    lat0, lng0 = (48.856, 2.34) if paris else (40.75, -73.99)
    if 'station_information' in u:
        return {'last_updated': int(now), 'ttl': 60, 'data': {'stations': [{'station_id': str(i), 'name': f'{"Rue" if paris else "W"} {i} St', 'lat': lat0 + (i % 6) * 0.004, 'lon': lng0 + (i // 6) * 0.005, 'capacity': 25} for i in range(n)]}}
    return {'last_updated': int(now), 'ttl': 60, 'data': {'stations': [{'station_id': str(i), 'num_bikes_available': (i * 3) % 13, 'num_ebikes_available': i % 3, 'num_docks_available': 25 - (i * 3) % 13, 'is_renting': 1, 'last_reported': int(now) - 60} for i in range(n)]}}

PLANESPOTTERS = {'photos': [{'id': '1', 'thumbnail': {'src': 'https://t.plnspttrs.net/1/test_280.jpg'}, 'thumbnail_large': {'src': 'https://t.plnspttrs.net/1/test_420.jpg'}, 'link': 'https://www.planespotters.net/photo/1/test', 'photographer': 'Test Photographer'}]}
COMMONS = {'query': {'pages': {'1': {'index': 1, 'title': 'File:Real place photo.jpg', 'imageinfo': [{'url': 'https://upload.wikimedia.org/real.jpg', 'thumburl': 'https://upload.wikimedia.org/640px-real.jpg', 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Real_place_photo.jpg', 'extmetadata': {'Artist': {'value': '<a href="x">A. Photographer</a>'}, 'LicenseShortName': {'value': 'CC BY-SA 4.0'}}}]},
                               '2': {'index': 2, 'title': 'File:Second.jpg', 'imageinfo': [{'url': 'https://upload.wikimedia.org/second.jpg', 'thumburl': 'https://upload.wikimedia.org/640px-second.jpg', 'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Second.jpg', 'extmetadata': {}}]}}}}
PANORAMAX = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'id': 'p1', 'geometry': {'type': 'Point', 'coordinates': [2.3, 48.86]}, 'assets': {'thumb': {'href': 'https://panoramax.example.org/thumb.jpg'}, 'hd': {'href': 'https://panoramax.example.org/hd.jpg'}}, 'properties': {}}]}

# v2.43 dams: a Wikidata Query Service answer in its own format (the Three Gorges, Hoover, Jinping-I and a few small ones)
def _dam(q, name, lat, lng, h, river=None, country=None, inc=None, image=None, w=None):
    b = {'d': {'type': 'uri', 'value': f'http://www.wikidata.org/entity/{q}'}, 'dLabel': {'type': 'literal', 'value': name},
         'coord': {'type': 'literal', 'value': f'Point({lng} {lat})'}, 'h': {'type': 'literal', 'value': str(h)}}
    if river: b['riverLabel'] = {'type': 'literal', 'value': river}
    if country: b['countryLabel'] = {'type': 'literal', 'value': country}
    if inc: b['inc'] = {'type': 'literal', 'value': inc}
    if image: b['image'] = {'type': 'uri', 'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/' + image}
    if w: b['w'] = {'type': 'literal', 'value': str(w)}
    return b
DAMS = {'head': {'vars': ['d']}, 'results': {'bindings': [
    _dam('Q12514', 'Three Gorges Dam', 30.8233, 111.0036, 181, 'Yangtze', "People's Republic of China", '2003-01-01T00:00:00Z', 'Three%20Gorges%20Dam.jpg', 22500000000),
    _dam('Q190340', 'Hoover Dam', 36.0156, -114.7378, 221.4, 'Colorado River', 'United States of America', '1936-01-01T00:00:00Z', 'Hoover%20Dam.jpg', 2080000000),
    _dam('Q1186513', 'Jinping-I Dam', 28.1844, 101.6306, 305, 'Yalong River', "People's Republic of China", '2013-01-01T00:00:00Z', None, 3600000000),
    _dam('Q900001', 'Gezhouba Dam', 30.7378, 111.2733, 47, 'Yangtze', "People's Republic of China", '1988-01-01T00:00:00Z'),
    _dam('Q900002', 'Geheyan Dam', 30.4128, 111.0711, 151, 'Qing River', "People's Republic of China"),
]}}

# v2.44 shipwrecks: a Wikidata Query Service answer in its own format
def _wreck(q, name, lat, lng, lost=None, deaths=None, depth=None, country=None, image=None, built=None, when=None):
    b = {'w': {'type': 'uri', 'value': f'http://www.wikidata.org/entity/{q}'}, 'wLabel': {'type': 'literal', 'value': name}, 'coord': {'type': 'literal', 'value': f'Point({lng} {lat})'}}
    for k, v in [('lost', lost), ('when', when), ('built', built)]:
        if v: b[k] = {'type': 'literal', 'value': v}
    if deaths is not None: b['deaths'] = {'type': 'literal', 'value': str(deaths)}
    if depth is not None: b['depth'] = {'type': 'literal', 'value': str(depth)}
    if country: b['countryLabel'] = {'type': 'literal', 'value': country}
    if image: b['image'] = {'type': 'uri', 'value': 'http://commons.wikimedia.org/wiki/Special:FilePath/' + image}
    return b
WRECKS = {'head': {'vars': ['w']}, 'results': {'bindings': [
    _wreck('Q25173', 'Titanic', 41.7325, -49.9469, '1912-04-15T00:00:00Z', 1500, 3800, 'United Kingdom', 'RMS%20Titanic%203.jpg', '1911-05-31T00:00:00Z'),
    _wreck('Q25173', 'Titanic', 41.7325, -49.9469, None, 1517),
    _wreck('Q190100', 'Lusitania', 51.41, -8.55, '1915-05-07T00:00:00Z', 1198, 93, 'United Kingdom', 'Lusitania.jpg'),
    _wreck('Q216500', 'Mary Rose', 50.7667, -1.1, None, 500, 11, 'Kingdom of England', None, '1511-01-01T00:00:00Z', '1545-07-19T00:00:00Z'),
    _wreck('Q1166300', 'SS Edmund Fitzgerald', 46.9996, -85.1083, '1975-11-10T00:00:00Z', 29, 162, 'United States of America'),
    _wreck('Q900010', 'Kyrenia ship', 35.34, 33.32, '-0300-01-01T00:00:00Z'),
]}}


# ---- v2.65 transit lines: MBTA route patterns with their shapes (Google encoded polylines) and stops, and Umo routeConfig
def _enc(pts):
    out = []; plat = plng = 0
    for lat, lng in pts:
        for v, pv in ((round(lat * 1e5), plat), (round(lng * 1e5), plng)):
            d = v - pv; d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20: out.append(chr((0x20 | (d & 0x1f)) + 63)); d >>= 5
            out.append(chr(d + 63))
        plat, plng = round(lat * 1e5), round(lng * 1e5)
    return ''.join(out)
MBTA_COL = {'Red': 'DA291C', 'Orange': 'ED8B00', 'Blue': '003DA5', 'Mattapan': 'DA291C', '39': 'FFC72C', '1': 'FFC72C', 'CR-Worcester': '80276C', 'Boat-F1': '008EAA'}
def _mbta_line(route, k):
    lng = -71.09 + (k % 8) * 0.008
    return [(42.33 + i * 0.004, lng + (i % 3) * 0.001) for i in range(14)]
def mbta_patterns(u):
    import urllib.parse as up
    q = up.parse_qs(up.urlparse(u).query); routes = q.get('filter[route]', [''])[0].split(',')
    data = []; inc = []
    for k, r in enumerate(routes):
        if not r: continue
        t = 0 if r.startswith('Green') or r == 'Mattapan' else 1 if r in ('Red', 'Orange', 'Blue') else 2 if r.startswith('CR-') else 4 if r.startswith('Boat') else 3
        inc.append({'type': 'route', 'id': r, 'attributes': {'short_name': '' if t < 3 else r, 'long_name': f'{r} Line' if t < 2 else f'{r} test route', 'color': MBTA_COL.get(r, '00843D'), 'type': t}})
        pts = _mbta_line(r, k)
        for d, typ, pp in ((0, 1, pts), (1, 1, pts[::-1]), (0, 3, pts[:5])):
            pid = f'{r}-{d}-{typ}'
            data.append({'type': 'route_pattern', 'id': pid, 'attributes': {'name': f'{r} {d}', 'direction_id': d, 'typicality': typ},
                         'relationships': {'route': {'data': {'type': 'route', 'id': r}}, 'representative_trip': {'data': {'type': 'trip', 'id': 't' + pid}}}})
            inc.append({'type': 'trip', 'id': 't' + pid, 'attributes': {'headsign': ('Alewife' if d else 'Ashmont') if r == 'Red' else f'End {d}'}, 'relationships': {'shape': {'data': {'type': 'shape', 'id': 's' + pid}}}})
            inc.append({'type': 'shape', 'id': 's' + pid, 'attributes': {'polyline': _enc(pp)}})
    return {'data': data, 'included': inc, 'jsonapi': {'version': '1.0'}}
def mbta_stops(u):
    import urllib.parse as up
    r = up.parse_qs(up.urlparse(u).query).get('filter[route]', [''])[0]
    pts = _mbta_line(r, 0)
    return {'data': [{'type': 'stop', 'id': f'{r}-s{i}', 'attributes': {'name': f'{r} Stop {i}', 'latitude': lat, 'longitude': lng}} for i, (lat, lng) in enumerate(pts) if i % 2 == 0]}
def umo_route(u):
    import urllib.parse as up
    r = up.parse_qs(up.urlparse(u).query).get('r', ['504'])[0]
    pts = [(43.635 + i * 0.002, -79.42 + i * 0.006) for i in range(12)]
    return {'route': {'tag': r, 'title': f'{r}-King' if r == '504' else f'{r}-Dufferin', 'color': 'ff0000' if r == '504' else '0000ff',
                      'stop': [{'tag': str(i), 'title': f'Stop {r}-{i}', 'lat': f'{la:.5f}', 'lon': f'{ln:.5f}'} for i, (la, ln) in enumerate(pts) if i % 3 == 0],
                      'direction': [{'title': 'East'}, {'title': 'West'}], 'path': [{'point': [{'lat': f'{la:.5f}', 'lon': f'{ln:.5f}'} for la, ln in pts[:7]]}, {'point': [{'lat': f'{la:.5f}', 'lon': f'{ln:.5f}'} for la, ln in pts[6:]]}]}}
TRANSIT_CALLS = {'patterns': 0, 'stops': 0, 'umo': 0}

def route(u):
    """(status, body, content type) for a v2.41 request, or None."""
    js = lambda o: (200, json.dumps(o), 'application/json')
    if 'query.wikidata.org/sparql' in u and 'Q12323' in __import__('urllib.parse').parse.unquote(u): return js(DAMS)
    if 'query.wikidata.org/sparql' in u and 'Q852190' in __import__('urllib.parse').parse.unquote(u): return js(WRECKS)
    if '.api.radio-browser.info/json/stations/search' in u: return js(STATIONS)
    if '.api.radio-browser.info/json/url/' in u: return js({'ok': True})
    if 'streams.example.org' in u: return (404, '', 'text/plain')
    if 'routing.openstreetmap.de/routed-' in u: return js(osrm(u))
    if 'api-v3.mbta.com/vehicles' in u: return js(mbta())
    if 'api-v3.mbta.com/route_patterns' in u: TRANSIT_CALLS['patterns'] += 1; return js(mbta_patterns(u))
    if 'api-v3.mbta.com/stops' in u: TRANSIT_CALLS['stops'] += 1; return js(mbta_stops(u))
    if 'retro.umoiq.com/service/publicJSONFeed' in u and 'command=routeConfig' in u: TRANSIT_CALLS['umo'] += 1; return js(umo_route(u))
    if 'retro.umoiq.com/service/publicJSONFeed' in u: return js(umo())
    if 'gbfs.lyft.com/gbfs/' in u or 'velib-metropole-opendata' in u or 'tor.publicbikesystem.net' in u: return js(gbfs(u))
    if 'api.planespotters.net/pub/photos/' in u: return js(PLANESPOTTERS)
    if 'commons.wikimedia.org/w/api.php' in u: return js(COMMONS)
    if 'api.panoramax.xyz/api/search' in u: return js(PANORAMAX)
    if 't.plnspttrs.net' in u or 'upload.wikimedia.org' in u or 'panoramax.example.org' in u: return (200, JPG, 'image/jpeg')
    return None
