#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
# v2.81 Global Intelligence Atlas: writes site/app/data/country-facts.json, the facts every country page and the
# printed Atlas book need when there is no internet. Run from the repository root:
#     python3 tools/build-country-facts.py
# Sources (all read from GitHub, so the build needs nothing else):
#   mledoze/countries (Open Database License 1.0): names, capital and its position, region, area, languages,
#     money, calling code, web suffix, neighbours, driving side, demonym, time zones, United Nations membership.
#   datasets/population and datasets/gdp (Open Data Commons Public Domain Dedication; the numbers are the World
#     Bank's World Development Indicators, CC BY 4.0): the newest population and gross domestic product (GDP).
# The live REST Countries and World Bank answers stay first in the app; this file is the offline copy and the book's.
import csv, io, json, sys, urllib.request
from datetime import date

RAW = 'https://raw.githubusercontent.com/'
URLS = {
    'countries': RAW + 'mledoze/countries/master/countries.json',
    'population': RAW + 'datasets/population/main/data/population.csv',
    'gdp': RAW + 'datasets/gdp/main/data/gdp.csv',
}
OUT = 'site/app/data/country-facts.json'


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode('utf-8')


def newest(text):
    """ISO3 -> (value, year) from a World Bank style CSV: Country Name, Country Code, Year, Value."""
    best = {}
    for row in csv.DictReader(io.StringIO(text)):
        try:
            y = int(row['Year']); v = float(row['Value'])
        except (KeyError, ValueError):
            continue
        cc = row['Country Code']
        if cc not in best or y > best[cc][1]:
            best[cc] = (v, y)
    return best


def tel(idd):
    suf = idd.get('suffixes') or []
    return idd.get('root', '') + (suf[0] if len(suf) == 1 else '')


def main():
    countries = json.loads(get(URLS['countries']))
    pop = newest(get(URLS['population']))
    gdp = newest(get(URLS['gdp']))
    a3to2 = {c['cca3']: c['cca2'] for c in countries}
    # the capital's position from the bundled Natural Earth places (mledoze has none): the biggest capital-flagged place
    caps = {}
    for name, lat, lng, p_, capital, cc, _r in json.load(open('site/app/data/cities.json', encoding='utf-8'))['rows']:
        if capital and (cc not in caps or p_ > caps[cc][2]): caps[cc] = (lat, lng, p_)
    rows = {}
    for c in countries:
        cc = c['cca2']
        cap = (c.get('capital') or [''])[0]
        capll = (c.get('capitalInfo') or {}).get('latlng') or list(caps.get(cc, ())[:2])
        p = pop.get(c['cca3']); g = gdp.get(c['cca3'])
        rows[cc] = {
            'n': c['name']['common'],
            'o': c['name']['official'],
            'a3': c['cca3'],
            'cap': cap,
            'capll': [round(capll[0], 3), round(capll[1], 3)] if len(capll) == 2 else None,
            'reg': c.get('region', ''),
            'sub': c.get('subregion', ''),
            'area': c.get('area'),
            'lang': list((c.get('languages') or {}).values()),
            'cur': [f"{v.get('name', k)} ({k})" for k, v in (c.get('currencies') or {}).items()],
            'tel': tel(c.get('idd') or {}),
            'tld': (c.get('tld') or [''])[0],
            'bor': [a3to2.get(b, b) for b in c.get('borders') or []],
            'land': bool(c.get('landlocked')),
            'dem': ((c.get('demonyms') or {}).get('eng') or {}).get('m', ''),
            'll': [round(x, 2) for x in (c.get('latlng') or [])][:2],
            'un': bool(c.get('unMember')),
            'ind': c.get('independent'),
            'pop': int(p[0]) if p else None, 'popY': p[1] if p else None,
            'gdp': round(g[0]) if g else None, 'gdpY': g[1] if g else None,
        }
    out = {
        'about': 'Country facts for offline use and the printed Atlas book (v2.81). Built by tools/build-country-facts.py.',
        'sources': {
            'facts': 'mledoze/countries, Open Database License 1.0 (https://github.com/mledoze/countries)',
            'population': 'World Bank World Development Indicators SP.POP.TOTL, CC BY 4.0, via datasets/population (PDDL)',
            'gdp': 'World Bank World Development Indicators NY.GDP.MKTP.CD (current US dollars), CC BY 4.0, via datasets/gdp (PDDL)',
        },
        'generatedAt': date.today().isoformat(),
        'fields': {'n': 'name', 'o': 'official name', 'a3': 'ISO 3166-1 alpha-3', 'cap': 'capital', 'capll': 'capital lat,lng',
                   'reg': 'region', 'sub': 'subregion', 'area': 'km²', 'lang': 'languages', 'cur': 'currencies',
                   'tel': 'calling code', 'tld': 'web suffix', 'bor': 'neighbours (alpha-2)', 'land': 'landlocked',
                   'dem': 'demonym', 'll': 'centre lat,lng', 'un': 'UN member', 'ind': 'independent',
                   'pop': 'population', 'popY': 'its year', 'gdp': 'GDP, current US$', 'gdpY': 'its year'},
        'rows': rows,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    print(f'{OUT}: {len(rows)} countries, population for {sum(1 for r in rows.values() if r["pop"])}, GDP for {sum(1 for r in rows.values() if r["gdp"])}')


if __name__ == '__main__':
    sys.exit(main())
