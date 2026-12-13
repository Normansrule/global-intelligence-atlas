#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# Build site/app/data/constellations.json (v2.47): the 88 constellations' usual stick figures and where to write their
# names, from d3-celestial 0.7.35 by Olaf Frohn (BSD 3-Clause, LICENSES/d3-celestial-BSD-3-Clause.txt).
# Unpack the npm package (https://registry.npmjs.org/d3-celestial/-/d3-celestial-0.7.35.tgz) and run, from the repository root:
#   python3 tools/build-constellations.py path/to/package/data
# Coordinates are right ascension and declination in degrees (J2000); d3-celestial stores right ascension as −180…180.
import json, os, sys
d = sys.argv[1]
lines = json.load(open(os.path.join(d, 'constellations.lines.json')))['features']
names = {f['id']: f for f in json.load(open(os.path.join(d, 'constellations.json')))['features']}
ra = lambda x: round(x % 360, 2)
out = {}
for f in lines:
    n = names.get(f['id']); 
    if not n: continue
    at = n['geometry']['coordinates']
    out[f['id']] = {'n': n['properties']['name'], 'at': [ra(at[0]), round(at[1], 2)], 'l': [[[ra(p[0]), round(p[1], 2)] for p in seg] for seg in f['geometry']['coordinates']]}
doc = {'source': 'd3-celestial 0.7.35 (Olaf Frohn), BSD 3-Clause; built by tools/build-constellations.py', 'constellations': out}
with open('site/app/data/constellations.json', 'w') as fh: json.dump(doc, fh, separators=(',', ':')); fh.write('\n')
print(len(out), 'constellations,', sum(len(c['l']) for c in out.values()), 'line strips')
