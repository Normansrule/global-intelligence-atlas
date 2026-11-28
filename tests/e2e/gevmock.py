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

def route(u):
    """(status, body, content type) for a v2.41 request, or None."""
    js = lambda o: (200, json.dumps(o), 'application/json')
    if '.api.radio-browser.info/json/stations/search' in u: return js(STATIONS)
    if '.api.radio-browser.info/json/url/' in u: return js({'ok': True})
    if 'streams.example.org' in u: return (404, '', 'text/plain')
    if 'routing.openstreetmap.de/routed-' in u: return js(osrm(u))
    if 'api-v3.mbta.com/vehicles' in u: return js(mbta())
    if 'retro.umoiq.com/service/publicJSONFeed' in u: return js(umo())
    if 'gbfs.lyft.com/gbfs/' in u or 'velib-metropole-opendata' in u or 'tor.publicbikesystem.net' in u: return js(gbfs(u))
    if 'api.planespotters.net/pub/photos/' in u: return js(PLANESPOTTERS)
    if 'commons.wikimedia.org/w/api.php' in u: return js(COMMONS)
    if 'api.panoramax.xyz/api/search' in u: return js(PANORAMAX)
    if 't.plnspttrs.net' in u or 'upload.wikimedia.org' in u or 'panoramax.example.org' in u: return (200, JPG, 'image/jpeg')
    return None
