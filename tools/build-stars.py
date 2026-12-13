#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Build site/app/data/stars.json (v2.47): every star the eye can see on a dark night (magnitude 6.5 and brighter, about
# 8,900 stars) from the HYG database v3.8 (Nash, 2023; CC BY-SA 4.0, so stars.json is CC BY-SA 4.0 too).
# Download hyg_v38.csv.gz from https://github.com/astronexus/HYG-Database (hyg/v3/) and run, from the repository root:
#   python3 tools/build-stars.py path/to/hyg_v38.csv.gz
# Each star is [right ascension in degrees, declination in degrees (J2000), visual magnitude, B-V colour index];
# names lists the brightest stars that have a proper name, as [index, name].
import csv, gzip, io, json, sys
MAXMAG = 6.5
src = sys.argv[1]
rows = []
with gzip.open(src, 'rt', encoding='utf-8') as f:
    for r in csv.DictReader(f):
        if r['proper'] == 'Sol' or not r['mag']: continue
        m = float(r['mag'])
        if m > MAXMAG: continue
        ci = float(r['ci']) if r['ci'] else 0.6  # a few stars have no colour index: a Sun-like white-yellow
        rows.append((m, round(float(r['ra']) * 15, 3), round(float(r['dec']), 3), round(m, 2), round(ci, 2), r['proper']))
rows.sort()
stars = [[ra, dec, m, ci] for _, ra, dec, m, ci, _ in rows]
names = [[i, p] for i, (m, *_, p) in enumerate(rows) if p and m < 2.6]
out = {'source': 'HYG database v3.8 (David Nash, astronexus), CC BY-SA 4.0; stars of magnitude 6.5 and brighter. Built by tools/build-stars.py.',
       'license': 'CC BY-SA 4.0', 'stars': stars, 'names': names}
with open('site/app/data/stars.json', 'w') as f: json.dump(out, f, separators=(',', ':')); f.write('\n')
print(f'{len(stars)} stars, {len(names)} named, brightest {rows[0][5]} {rows[0][0]}')
