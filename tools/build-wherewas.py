#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Build site/app/data/wherewas.json for "Where was this?" (v2.46): one row per country with the clues a photo or a
# recording can give away. Run from the repository root:  python3 tools/build-wherewas.py
#   p   [lat, lng]   the capital (Natural Earth populated places in data/cities.json) or, failing that, the middle of
#                    the country's largest outline (data/countries.geojson)
#   d   'L' or 'R'   the side of the road traffic keeps to
#   hz  [50] / [60] / [50, 60]   mains electricity frequency (the hum in recordings)
#   tz  [min, max]   standard UTC offsets in hours (daylight saving adds an hour, handled in the app)
#   s   scripts seen on signs (besides Latin, which is everywhere)
#   l   main languages, as ISO 639-1 codes
#   r   (v2.68) the radius in km of a circle as big as the country (all its outlines, holes taken out): how far the
#       answer can be from the middle when all we know is the country
# The lists below are written from general references (see docs/ASSUMPTIONS.md, v2.46): they are clues, not law.
import json, math, os, sys
REPO = sys.argv[1] if len(sys.argv) > 1 else '.'
P = lambda *a: os.path.join(REPO, *a)

LEFT = set('GB IE MT CY JP AU NZ IN PK BD LK NP BT TH MY SG ID BN TL HK MO ZA NA BW ZW ZM MZ MW TZ KE UG LS SZ MU SC JM BS BB TT GY SR AG DM GD KN LC VC FJ PG SB WS TO KI TV NR MV IM JE GG FK KY VG VI AI MS TC BM SH CK NU NF PN'.split())
HZ60 = set('US CA MX GT BZ SV HN NI CR PA CO VE EC PE BR GY SR CU DO HT BS TT PR BM KY AG VI KN MS TC AW CW SX KR TW PH SA LR GU AS FM MH PW MP JP'.split())
HZ50AND60 = {'JP'}  # 50 Hz in the east (Tokyo), 60 Hz in the west (Osaka)
SCRIPTS = {
    'Cyrillic': 'RU UA BY BG RS MK KZ KG TJ MN ME BA',
    'Greek': 'GR CY', 'Hebrew': 'IL', 'Armenian': 'AM', 'Georgian': 'GE',
    'Arabic': 'SA AE QA KW BH OM YE IQ SY JO LB PS EG LY TN DZ MA EH SD MR IR AF PK KM DJ TD',
    'Thaana': 'MV', 'Ethiopic': 'ET ER', 'Devanagari': 'IN NP', 'Bengali': 'BD IN', 'Gurmukhi': 'IN', 'Gujarati': 'IN',
    'Tamil': 'IN LK SG', 'Telugu': 'IN', 'Kannada': 'IN', 'Malayalam': 'IN', 'Sinhala': 'LK', 'Thai': 'TH', 'Lao': 'LA',
    'Khmer': 'KH', 'Myanmar': 'MM', 'Tibetan': 'CN BT', 'Hangul': 'KR KP', 'Kana': 'JP', 'Han': 'CN TW HK MO SG JP',
    'Mongolian': 'CN', 'Tifinagh': 'MA DZ',
}
LANGS = {
    'en': 'GB IE US CA AU NZ ZA IN PK NG GH KE UG TZ ZM ZW BW NA SG PH JM BS BB TT GY BZ MT FJ PG SB LR SL GM MW LS SZ RW SS CM IM JE GG GI BM KY VG VI AI MS TC FK SH AG DM GD KN LC VC KI TV NR TO WS VU MH FM PW GU AS MP CK NU NF PN',
    'es': 'ES MX GT BZ SV HN NI CR PA CO VE EC PE BO CL AR UY PY CU DO PR GQ US',
    'pt': 'PT BR AO MZ CV GW ST TL MO', 'fr': 'FR BE CH LU MC CA HT SN CI ML BF NE GN BJ TG CM GA CG CD CF TD MG KM DJ RW BI SC MU NC PF WF PM BL MF MA DZ TN VU',
    'de': 'DE AT CH LI LU BE', 'it': 'IT SM VA CH', 'nl': 'NL BE SR AW CW SX', 'ru': 'RU BY KZ KG UA', 'uk': 'UA', 'be': 'BY',
    'pl': 'PL', 'cs': 'CZ', 'sk': 'SK', 'sl': 'SI', 'hr': 'HR BA', 'sr': 'RS BA ME XK', 'bs': 'BA', 'mk': 'MK', 'bg': 'BG', 'ro': 'RO MD', 'hu': 'HU',
    'sq': 'AL XK MK', 'el': 'GR CY', 'tr': 'TR CY', 'sv': 'SE FI AX', 'no': 'NO', 'da': 'DK FO GL', 'fi': 'FI', 'is': 'IS', 'et': 'EE', 'lv': 'LV', 'lt': 'LT',
    'ga': 'IE', 'cy': 'GB', 'mt': 'MT', 'ka': 'GE', 'hy': 'AM', 'az': 'AZ', 'kk': 'KZ', 'uz': 'UZ', 'tk': 'TM', 'ky': 'KG', 'tg': 'TJ', 'mn': 'MN',
    'ar': 'SA AE QA KW BH OM YE IQ SY JO LB PS EG LY TN DZ MA EH SD MR KM DJ TD SO', 'he': 'IL', 'fa': 'IR AF TJ', 'ps': 'AF PK', 'ur': 'PK IN',
    'hi': 'IN', 'bn': 'BD IN', 'pa': 'IN PK', 'gu': 'IN', 'ta': 'IN LK SG', 'te': 'IN', 'kn': 'IN', 'ml': 'IN', 'mr': 'IN', 'ne': 'NP', 'si': 'LK', 'dv': 'MV',
    'zh': 'CN TW HK MO SG', 'ja': 'JP', 'ko': 'KR KP', 'th': 'TH', 'lo': 'LA', 'km': 'KH', 'my': 'MM', 'vi': 'VN', 'id': 'ID', 'ms': 'MY BN SG', 'tl': 'PH',
    'sw': 'TZ KE UG', 'am': 'ET', 'ti': 'ER ET', 'so': 'SO DJ', 'ha': 'NG NE', 'yo': 'NG BJ', 'ig': 'NG', 'zu': 'ZA', 'xh': 'ZA', 'af': 'ZA NA', 'mg': 'MG',
    'rw': 'RW', 'sn': 'ZW', 'ln': 'CD CG', 'wo': 'SN', 'qu': 'PE BO EC', 'gn': 'PY', 'ht': 'HT', 'mi': 'NZ', 'sm': 'WS', 'to': 'TO', 'fj': 'FJ',
    'eu': 'ES', 'ca': 'ES AD', 'gl': 'ES', 'lb': 'LU',
}
TZ = {  # standard offsets for countries that span zones or keep an offset far from their longitude
    'RU': [2, 12], 'US': [-10, -5], 'CA': [-8, -3.5], 'BR': [-5, -2], 'AU': [8, 10.5], 'MX': [-8, -5], 'ID': [7, 9], 'KZ': [5, 6],
    'MN': [7, 8], 'CD': [1, 2], 'CL': [-6, -4], 'PT': [-1, 0], 'GL': [-4, 0], 'KI': [12, 14], 'FM': [10, 11], 'PF': [-10, -9],
    'EC': [-6, -5], 'ES': [0, 1], 'FR': [1, 1], 'CN': [8, 8], 'IN': [5.5, 5.5], 'NP': [5.75, 5.75], 'IR': [3.5, 3.5], 'AF': [4.5, 4.5],
    'MM': [6.5, 6.5], 'LK': [5.5, 5.5], 'AR': [-3, -3], 'VE': [-4, -4], 'IS': [0, 0], 'NZ': [12, 12.75], 'FJ': [12, 12], 'TO': [13, 13],
    'WS': [13, 13], 'GB': [0, 0], 'IE': [0, 0], 'MA': [1, 1], 'EH': [1, 1], 'BO': [-4, -4], 'PY': [-3, -3], 'UY': [-3, -3], 'GY': [-4, -4],
    'SR': [-3, -3], 'NA': [2, 2], 'BY': [3, 3], 'TR': [3, 3], 'NG': [1, 1], 'SG': [8, 8], 'MY': [8, 8], 'PH': [8, 8], 'JP': [9, 9],
    'KR': [9, 9], 'KP': [9, 9], 'NO': [1, 1], 'SE': [1, 1], 'BE': [1, 1], 'NL': [1, 1], 'LU': [1, 1], 'DE': [1, 1], 'PL': [1, 1],
    'GE': [4, 4], 'AM': [4, 4], 'AZ': [4, 4], 'UZ': [5, 5], 'TM': [5, 5], 'TJ': [5, 5], 'KG': [6, 6], 'PK': [5, 5], 'BD': [6, 6], 'BT': [6, 6],
    'TH': [7, 7], 'VN': [7, 7], 'KH': [7, 7], 'LA': [7, 7], 'TW': [8, 8], 'HK': [8, 8], 'MO': [8, 8], 'PG': [10, 10], 'SB': [11, 11],
    'VU': [11, 11], 'NC': [11, 11], 'CV': [-1, -1], 'SN': [0, 0], 'GM': [0, 0], 'GN': [0, 0], 'ML': [0, 0], 'MR': [0, 0], 'BF': [0, 0],
    'CI': [0, 0], 'GH': [0, 0], 'TG': [0, 0], 'LR': [0, 0], 'SL': [0, 0], 'GW': [0, 0], 'DZ': [1, 1], 'TN': [1, 1], 'LY': [2, 2], 'EG': [2, 2],
    'SA': [3, 3], 'IQ': [3, 3], 'KW': [3, 3], 'QA': [3, 3], 'BH': [3, 3], 'YE': [3, 3], 'AE': [4, 4], 'OM': [4, 4], 'ET': [3, 3], 'KE': [3, 3],
    'TZ': [3, 3], 'UG': [3, 3], 'SO': [3, 3], 'DJ': [3, 3], 'ER': [3, 3], 'MG': [3, 3], 'KM': [3, 3], 'SD': [2, 2], 'SS': [2, 2], 'ZA': [2, 2],
    'MV': [5, 5], 'MU': [4, 4], 'SC': [4, 4], 'RE': [4, 4], 'CU': [-5, -5], 'JM': [-5, -5], 'HT': [-5, -5], 'DO': [-4, -4], 'PR': [-4, -4],
    'PA': [-5, -5], 'CO': [-5, -5], 'PE': [-5, -5], 'GT': [-6, -6], 'SV': [-6, -6], 'HN': [-6, -6], 'NI': [-6, -6], 'CR': [-6, -6], 'BZ': [-6, -6],
    'AS': [-11, -11], 'GU': [10, 10], 'MP': [10, 10], 'MH': [12, 12], 'TV': [12, 12], 'NR': [12, 12], 'WF': [12, 12], 'CK': [-10, -10], 'NU': [-11, -11],
    'PN': [-8, -8], 'FK': [-3, -3], 'GS': [-2, -2], 'SH': [0, 0], 'FO': [0, 0], 'PM': [-3, -3], 'BM': [-4, -4],
}
SKIP = {'AQ', 'HM', 'GS', 'TF', 'UM', 'IO', 'BV'}

geo = json.load(open(P('site/app/data/countries.geojson')))
cities = json.load(open(P('site/app/data/cities.json')))
F = cities['fields']; I = {k: F.index(k) for k in F}
caps = {}
for r in cities['rows']:
    if r[I['capital']] == 1 and r[I['cc']] not in caps: caps[r[I['cc']]] = (r[I['lat']], r[I['lon']], r[I['name']])

def ring_centre(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    best = max(polys, key=lambda p: len(p[0]))[0]
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(best, best[1:]):
        c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    if abs(a) < 1e-9: return sum(p[1] for p in best) / len(best), sum(p[0] for p in best) / len(best)
    return cy / (3 * a), cx / (3 * a)

def area_km2(geom):
    """Area of all the outlines (holes subtracted), on a local equal-area flattening per ring: good to a few per cent."""
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    tot = 0.0
    for poly in polys:
        for k, ring in enumerate(poly):
            lat0 = sum(p[1] for p in ring) / len(ring); kx = 111.320 * math.cos(math.radians(lat0)); ky = 110.574
            a = 0.0
            for (x0, y0), (x1, y1) in zip(ring, ring[1:]): a += (x0 * kx) * (y1 * ky) - (x1 * kx) * (y0 * ky)
            tot += abs(a) / 2 * (1 if k == 0 else -1)
    return max(tot, 1.0)

rows = {}
for f in geo['features']:
    cc = f['properties']['ISO3166-1-Alpha-2']; cc = 'TW' if cc == 'CN-TW' else cc
    if cc == '-99' or cc in SKIP or cc in rows: continue
    cap = caps.get(cc)
    if not f.get('geometry') and not cap: continue
    lat, lng = ring_centre(f['geometry']) if f.get('geometry') else cap[:2]
    p = [round(cap[0], 3), round(cap[1], 3)] if cap else [round(lat, 3), round(lng, 3)]
    tz = TZ.get(cc)
    if tz is None: o = round(lng / 15 * 2) / 2; tz = [o, o]
    hz = [50, 60] if cc in HZ50AND60 else [60] if cc in HZ60 else [50]
    s = sorted(k for k, v in SCRIPTS.items() if cc in v.split())
    l = sorted(k for k, v in LANGS.items() if cc in v.split())
    rows[cc] = {'n': f['properties']['name'], 'p': p, 'c': [round(lat, 2), round(lng, 2)], 'd': 'L' if cc in LEFT else 'R', 'hz': hz, 'tz': tz, 's': s, 'l': l, 'r': round(math.sqrt(area_km2(f['geometry']) / math.pi)) if f.get('geometry') else 10}
out = {'source': 'Built by tools/build-wherewas.py from Natural Earth (countries, capitals) and the tables in that script; see docs/ASSUMPTIONS.md (v2.46).', 'countries': rows}
json.dump(out, open(P('site/app/data/wherewas.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'countries;', sum(1 for r in rows.values() if r['d'] == 'L'), 'drive on the left;', sum(1 for r in rows.values() if 60 in r['hz']), 'with 60 Hz')
