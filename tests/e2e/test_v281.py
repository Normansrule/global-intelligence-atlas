# SPDX-License-Identifier: AGPL-3.0-only
# v2.81: the Atlas with no internet and on paper.
# The Atlas book (book.html) lays out the whole atlas as printed pages: cover, world and continent maps, plates,
# today's world, time zones, every country, the big cities and airports, the night sky, the Moon, the planets and
# finding your way. It must build at A4 and at Letter with nothing overflowing its page, and print to a PDF.
# The Offline kit says how ready the device is, saves today's world (every live layer once, for the book too) and
# saves NASA's satellite map, which the service worker then answers for any day with no internet.
# Runs with the page's own security policy in force (no bypass), mocked feeds, and a stand-in GIBS tile.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.abspath(os.path.join(HERE, '..', '..'))
VER='2.96'
INIT="try{localStorage.setItem('global-intelligence-atlas-version','%s');localStorage.setItem('gia-theme','dark')}catch(e){}" % VER
TILE=open(os.path.join(HERE, 'tile.jpg'), 'rb').read()
errors=[]
def gibs(route):
    route.fulfill(status=200, body=TILE, headers={'Content-Type': 'image/jpeg', 'Access-Control-Allow-Origin': '*'})
BOOK_READY="() => document.body.dataset.ready === '1'"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # ---------------------------------------------------------------- the Atlas book
    for paper, want in [('a4', 'A4'), ('letter', 'letter')]:
        pg=b.new_page(viewport={'width': 1200, 'height': 900}); pg.route('**/*', handler)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(f'http://localhost:8765/app/book.html?paper={paper}', wait_until='load')
        pg.wait_for_function(BOOK_READY, timeout=120000)
        info=pg.evaluate("""() => ({ pages: document.querySelectorAll('#book .page').length, over: document.body.dataset.overflow || '',
          toc: [...document.querySelectorAll('.toc li')].length, tocNums: [...document.querySelectorAll('.toc li b')].every((e) => /^\\d+$/.test(e.textContent.trim())),
          secs: [...new Set([...document.querySelectorAll('#book .page[data-sec]')].map((e) => e.dataset.sec))],
          size: document.getElementById('page-size').textContent,
          w: document.querySelector('#book .page').getBoundingClientRect().width,
          countries: document.querySelectorAll('.page[data-sec=countries] tbody tr').length,
          maps: document.querySelectorAll('#book svg.map').length, numbered: [...document.querySelectorAll('#book .page .pf .pn')].filter((e) => /\\d/.test(e.textContent)).length })""")
        check(f'the book builds at {paper.upper()} with 40 or more pages and nothing overflowing a page', info['pages'] >= 40 and not info['over'], {k: info[k] for k in ['pages', 'over']})
        check(f'{paper.upper()}: the page size is set for print ({want}) and every page has its number', f'size: {want} portrait' in info['size'] and info['numbered'] >= info['pages'] - 1, (info['size'], info['numbered'], info['pages']))
        if paper == 'a4':
            check('the contents list every section with its page number', info['toc'] >= 12 and info['tocNums'], info['toc'])
            need=['cover', 'world', 'continents', 'countries', 'cities', 'airports', 'sky', 'moon', 'planets', 'wayfinding', 'sources']
            check('the sections are all there: maps, every country, cities, airports, sky, Moon, planets, finding your way, sources', all(s in info['secs'] for s in need), info['secs'])
            check('every country has a row (240 or more)', info['countries'] >= 240, info['countries'])
            check('the maps are drawn as vectors (sharp at any print size)', info['maps'] >= 12, info['maps'])
            # today's pages from the mocked live feeds (no saved copy yet)
            today=pg.evaluate("() => document.querySelector('.page[data-sec=today]')?.innerText ?? ''")
            check("today's world comes from the live feeds when there is no saved copy", 'Honshu' in today or 'M6.8' in today or 'M 6.8' in today, today[:300])
            # black and white for a plain printer
            pg.check('#bk-bw'); pg.wait_for_timeout(300)
            check('black and white mode for a plain printer', pg.evaluate("() => document.body.classList.contains('bw')"))
            pdf=pg.pdf(prefer_css_page_size=True, print_background=True)
            npages=pdf.count(b'/Type /Page') - pdf.count(b'/Type /Pages')
            check('it prints to a PDF with one PDF page per book page', abs(npages - info['pages']) <= 1 and len(pdf) > 500000, (npages, info['pages'], len(pdf)))
        pg.close()
    # one section only
    pg=b.new_page(viewport={'width': 1200, 'height': 900}); pg.route('**/*', handler)
    pg.goto('http://localhost:8765/app/book.html?only=sky,moon', wait_until='load'); pg.wait_for_function(BOOK_READY, timeout=60000)
    secs=pg.evaluate("() => [...new Set([...document.querySelectorAll('#book .page[data-sec]')].map((e) => e.dataset.sec))]")
    check('?only= prints just the sections asked for', set(secs) <= {'cover', 'sky', 'moon'} and 'sky' in secs and 'moon' in secs, secs)
    pg.close()

    # ---------------------------------------------------------------- the offline pack, kept up to date
    pack=json.load(open(os.path.join(ROOT, 'site', 'app', 'data', 'offline-pack.json')))
    paths={p for p, _ in pack['files']}
    check('the offline pack lists the book and its data, split into core and 3D models', all(x in paths for x in ['app/book.html', 'app/js/book.js', 'app/data/book-map.json', 'app/data/country-facts.json'])
          and pack['parts']['core']['count'] + pack['parts']['models']['count'] == len(pack['files']), pack.get('parts'))

    # ---------------------------------------------------------------- the Offline kit
    ctx=b.new_context(viewport={'width': 1440, 'height': 900}, service_workers='allow')
    ctx.route('https://gibs.earthdata.nasa.gov/**', gibs)  # the service worker's own fetches go through the context
    ctx.add_init_script(INIT)
    pg=ctx.new_page(); pg.route('**/*', lambda r: gibs(r) if 'gibs.earthdata.nasa.gov' in r.request.url else handler(r))
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.goto('http://localhost:8765/app/#@20,10,2.6', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.globe", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.89', pg.evaluate("() => gia.VERSION")=='2.96')
    reg=pg.evaluate("async () => { await navigator.serviceWorker.register('../sw.js'); await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller }")
    if not reg:
        pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.globe && navigator.serviceWorker.controller", timeout=90000); pg.wait_for_timeout(1500)
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.offline = 'open'; b.id = '__ok'; document.body.append(b); b.click(); }")
    pg.wait_for_function("() => !!document.querySelector('#ok-ready li')", timeout=20000)
    kit=pg.evaluate("() => document.querySelector('#notes-body')?.innerText ?? ''")
    check('the kit says how ready the device is for no internet', all(x in kit for x in ['Ready for no internet', "Today's world", 'The satellite map', 'not saved yet']), kit[:400])
    check('the kit opens the Atlas book and offers the core or the 3D models too', pg.evaluate("() => !!document.querySelector('a[href=\"book.html\"][data-ok=book]') && !!document.querySelector('[data-ok=pack-all]')") and 'With the 3D models too' in kit)
    check('Tools has the Atlas book', pg.evaluate("() => /book\\.html/.test(document.querySelector('#tools-grid, .tools, body').innerHTML)"))
    # save today's world: every live layer once, the clock left alone
    clock0=pg.evaluate("() => document.querySelector('#clock').innerText")
    pg.click('[data-ok=world]')
    pg.wait_for_function("() => /^(Saved|Could not)/.test(document.querySelector('#ok-world-state')?.textContent ?? '')", timeout=150000)
    ws=pg.evaluate("() => document.querySelector('#ok-world-state').textContent")
    dg=pg.evaluate("async () => { const d = await (await import('./js/lastknown.js')).loadDigest(); return d && { n: d.items.length, layers: d.layers.length, kinds: [...new Set(d.items.map((i) => i.kind))], q: d.items.some((i) => i.kind === 'quake' && i.mag >= 4.5 && Number.isFinite(i.lat)) }; }")
    check("Save today's world keeps what every live layer showed, quakes with their size and place", ws.startswith('Saved') and dg and dg['n'] >= 20 and dg['layers'] >= 5 and dg['q'], (ws, dg))
    check('…without moving the time machine', 'LIVE' in pg.evaluate("() => document.querySelector('#clock').innerText") and 'LIVE' in clock0)
    # the book uses the saved copy
    bk=ctx.new_page(); bk.route('**/*', handler)
    bk.goto('http://localhost:8765/app/book.html?only=today', wait_until='load'); bk.wait_for_function(BOOK_READY, timeout=60000)
    check("the book's today pages say they come from the copy saved on this device", 'saved on this device' in bk.evaluate("() => document.querySelector('.page[data-sec=today]')?.innerText ?? ''"))
    bk.close()
    # save the satellite map round the view, then answer a tile of another day with no internet
    pg.click('[data-ok=map-area]')
    pg.wait_for_function("() => /^Saved \\d/.test(document.querySelector('#ok-map-state')?.textContent ?? '')", timeout=120000)
    ms=pg.evaluate("() => document.querySelector('#ok-map-state').textContent")
    check('Save this area in detail keeps NASA satellite tiles, zoom 6 to 9', ms.startswith('Saved') and int(ms.split()[1].replace(',', '')) >= 100, ms)
    ctx.set_offline(True)
    off=pg.evaluate("""() => fetch('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/2020-01-01/GoogleMapsCompatible_Level9/6/27/33.jpg')
      .then((r) => r.status + ' ' + r.headers.get('content-type')).catch((e) => 'ERR ' + e)""")
    check('with no internet a satellite tile of any day comes from the saved map', off.startswith('200') and 'jpeg' in off, off)
    ctx.set_offline(False)
    rd=pg.evaluate("() => document.querySelector('#ok-ready')?.innerText ?? ''")
    check('the readiness list now shows the saved world and map', 'saved just now' in rd and 'tiles' in rd, rd)
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}'); sys.exit(0 if all(res) else 1)
