#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# v2.81 Global Intelligence Atlas: writes site/app/data/book-map.json, the map the printed Atlas book is drawn from.
#     python3 tools/build-book-map.py            (from the repository root)
# Natural Earth 1:50 million countries, rivers and lakes (public domain, naturalearthdata.com, read from the
# nvkelso/natural-earth-vector repository on GitHub). Natural Earth's own label points (LABEL_X/Y), its seven-colour
# map colouring (MAPCOLOR7, so no two neighbours share a colour) and its label rank (MIN_LABEL) are kept.
# Points are rounded to 0.02° (about 2 km, finer than a printed line at 1:20 million) and stored as whole numbers in
# hundredths of a degree, each ring as deltas from the point before, so the file stays small.
import json, sys, urllib.request

BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
OUT = 'site/app/data/book-map.json'
STEP = 2  # hundredths of a degree


def get(name):
    with urllib.request.urlopen(BASE + name + '.geojson', timeout=90) as r:
        return json.loads(r.read().decode('utf-8'))


def ring(coords):
    out = []; last = None; px = py = 0
    for lng, lat in ((c[0], c[1]) for c in coords):
        x = round(lng * 100 / STEP) * STEP; y = round(lat * 100 / STEP) * STEP
        if (x, y) == last: continue
        last = (x, y); out += [x - px, y - py]; px, py = x, y
    return out if len(out) >= 6 else None


def polys(geom):
    if not geom: return []
    ps = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [[r for r in (ring(rr) for rr in p) if r] for p in ps]


def lines(geom):
    if not geom: return []
    ls = geom['coordinates'] if geom['type'] == 'MultiLineString' else [geom['coordinates']]
    return [r for r in (ring(l) for l in ls) if r and len(r) >= 4]


def main():
    countries = []
    for f in get('ne_50m_admin_0_countries')['features']:
        p = f['properties']
        cc = p.get('ISO_A2_EH') if p.get('ISO_A2_EH') not in (None, '-99') else p.get('ISO_A2')
        countries.append({'cc': cc if cc and cc != '-99' else '', 'n': p['NAME'], 'a3': p.get('ADM0_A3', ''),
                          'l': [round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2)], 'c': p.get('MAPCOLOR7', 1),
                          'r': p.get('MIN_LABEL', 5), 'p': [q for q in polys(f['geometry']) if q]})
    rivers = []
    for f in get('ne_50m_rivers_lake_centerlines')['features']:
        p = f['properties']
        if (p.get('scalerank') or 9) > 6: continue
        rivers.append({'n': p.get('name') or '', 'r': p.get('scalerank'), 'l': lines(f['geometry'])})
    lakes = []
    for f in get('ne_50m_lakes')['features']:
        p = f['properties']
        if (p.get('scalerank') or 9) > 3: continue
        lakes.append({'n': p.get('name') or '', 'r': p.get('scalerank'), 'p': [q for q in polys(f['geometry']) if q]})
    out = {'about': 'Natural Earth 1:50m countries, rivers (scale rank up to 6) and lakes (up to 3), public domain. Rings are deltas in hundredths of a degree [lng, lat, ...]. Built by tools/build-book-map.py (v2.81).',
           'source': 'Natural Earth (naturalearthdata.com), public domain, via github.com/nvkelso/natural-earth-vector',
           'countries': countries, 'rivers': rivers, 'lakes': lakes}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    print(f'{OUT}: {len(countries)} countries, {len(rivers)} rivers, {len(lakes)} lakes')


if __name__ == '__main__':
    sys.exit(main())
