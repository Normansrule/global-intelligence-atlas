# SPDX-License-Identifier: AGPL-3.0-only
# v2.96 smoke and dust forecast: the CAMS global forecast via Open-Meteo, sampled into data/smoke.json at deploy. The
# test builds a grid with the atlas's own fold() from Open-Meteo-style answers: a smoke plume over northern India that
# grows, Saharan dust, clean air elsewhere; then checks the reader, the colours, the hot spots, the layer and its card.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
GRID=None
def h(route):
    u=route.request.url
    if '/app/data/smoke.json' in u: return route.fulfill(status=200, body=json.dumps(GRID), headers={'Content-Type':'application/json'})
    return handler(route)
BUILD = """async () => { const m = await import('./js/smokemath.js');
  const pts = m.gridPoints(); const g = m.emptyGrid(); const t0 = new Date(Date.UTC(2026, 11, 25));
  const times = Array.from({ length: 96 }, (_, i) => new Date(+t0 + i * 3600e3).toISOString().slice(0, 16));
  for (let k = 0; k < pts.length; k += 100) {
    const chunk = pts.slice(k, k + 100);
    const answers = chunk.map(([, lat, lng]) => {
      const smoke = Math.abs(lat - 28) <= 4 && lng >= 76 && lng <= 84; const sahara = lat >= 16 && lat <= 24 && lng >= -4 && lng <= 12;
      return { hourly: { time: times, pm2_5: times.map((_, i) => smoke ? 60 + i * 2 : sahara ? 150 : 5), dust: times.map(() => sahara ? 900 : 1) } };
    });
    m.fold(g, chunk, answers);
  }
  return { generatedAt: '2026-12-25T06:00:00Z', source: 'test', ...g };
}"""
M="async () => { const m = await import('./js/smokemath.js'); return "
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', h)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@25,40,2.2', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(1500)
    check('version 2.96', pg.evaluate("() => gia.VERSION")=='2.96')
    GRID=pg.evaluate(BUILD)
    check('Open-Meteo answers fold into a 4-day grid, every 3 hours, 4° apart', GRID['steps']==32 and GRID['nlat']*GRID['nlon']==3150 and GRID['t0']=='2026-12-25T00:00:00Z' and GRID['pm'][0][0]==5, {k: GRID[k] for k in ('steps','nlat','nlon','t0')})
    g=json.dumps(GRID)
    v=pg.evaluate(M+"(d => [m.valueAt(d, 'pm', 0, 28, 80), m.valueAt(d, 'pm', 4, 28, 80), m.valueAt(d, 'pm', 0, 34, 82), m.valueAt(d, 'pm', 0, -50, 100), m.valueAt(d, 'pm', 0, 28, 180), m.valueAt(d, 'pm', 0, 28, -180)])("+g+"); }")
    check('values between grid points blend the four around them; the date line wraps', v[0]==60 and v[1]==60+12*2 and 5 < v[2] < 60 and v[3]==5 and v[4]==v[5], v)
    px=pg.evaluate(M+"[m.pixel(5, 1), m.pixel(60, 1), m.pixel(300, 2), m.pixel(150, 900), m.pmBand(9)[1], m.pmBand(36)[1], m.pmBand(130)[1]]; }")
    check('clean air stays clear; smoke takes the US bands; dust is sand coloured', px[0][3]==0 and px[1][3]>0 and px[2][3]>px[1][3] and px[3][:3]==[214,170,104] and px[4:]==['Good','Unhealthy for sensitive groups','Very unhealthy'], px)
    hs=pg.evaluate(M+"m.hotspots("+g+", 8, 10).map((x) => [x.lat, x.lng, x.pm, x.dust]); }")
    check('the worst places, spread apart: the Sahara and northern India', 2 <= len(hs) <= 4 and any(16 <= x[0] <= 24 and -4 <= x[1] <= 12 and x[3]==900 for x in hs) and any(24 <= x[0] <= 32 and 76 <= x[1] <= 84 for x in hs), hs)
    w=pg.evaluate(M+"[m.plainWords(30, 2), m.plainWords(80, 5), m.plainWords(150, 900), m.plainWords(null, null)]; }")
    check('plain words with advice', w[0].startswith('Fine particles about 30 µg/m³: moderate.') and 'keep outdoor effort short' in w[1] and 'Desert dust is a large part of it (900 µg/m³)' in w[2] and w[3]=='No forecast for this spot.', w)
    sa=pg.evaluate(M+"(d => { const s = m.seriesAt(d, 28, 80); return [s.rows.length, Math.round(s.peak.pm), s.peak.t.toISOString()]; })("+g+"); }")
    check('a place over four days, with its worst moment', sa==[32, 60+31*3*2, '2026-12-28T21:00:00.000Z'], sa)
    check('the layer is listed with Air quality', pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.smoke; return l && [l.label, l.group]; }")==['Smoke and dust forecast','science'])
    pg.evaluate("() => gia.toggleLayer('smoke', true)"); pg.wait_for_timeout(4000)
    st=pg.evaluate("() => { const d = gia.state.data.smoke; let shell = null; gia.globe.scene().traverse((o) => { if (o.name === 'smoke-shell') shell = o; }); return { steps: d && d.steps, shell: !!shell, map: !!(shell && shell.material.map), img: shell && shell.material.map && shell.material.map.image.width }; }")
    check('it loads the grid and paints it on a shell over the globe', st['steps']==32 and st['shell'] and st['map'] and st['img']==360, st)
    img=pg.evaluate("async () => { const m = await import('./js/smoke.js'); const { W, img } = m.stepImage(gia.state.data.smoke, 0); const at = (lat, lng) => img[((Math.floor((90 - lat)) * W) + Math.floor(lng + 180)) * 4 + 3]; return [at(28, 80), at(20, 4), at(-40, -100)]; }")
    check('the picture: smoke and dust visible, clean air transparent', img[0]>0 and img[1]>0 and img[2]==0, img)
    pn=pg.evaluate("() => { const t = document.getElementById('smoke-slider'); return t && [t.max, document.getElementById('smoke-time').textContent]; }")
    check('a time slider under the layer', pn and pn[0]=='31' and 'UTC' in pn[1], pn)
    pg.evaluate("() => { const s = document.getElementById('smoke-slider'); s.value = '20'; s.dispatchEvent(new Event('input', { bubbles: true })); }"); pg.wait_for_timeout(600)
    moved=pg.evaluate("() => document.getElementById('smoke-time').textContent")
    check('moving the slider moves the forecast time', 'Dec 27' in moved, moved)
    pg.evaluate("async () => { const l = (await import('./js/layers.js')).layerById.smoke; const c = l.channels(gia.state.data.smoke); const p = c.points.find((x) => x.label.startsWith('Smoke')); gia.select(p.ref); }"); pg.wait_for_timeout(1500)
    txt=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('a place card: plain words, four days of bars, the worst moment', 'Smoke and haze near' in txt and 'unhealthy' in txt.lower() and 'Worst: about' in txt and pg.evaluate("() => document.querySelectorAll('#notes-body .sm-bars rect').length")==32, txt[:400])
    pg.screenshot(path=f'{SHOTS}/v296-smoke.png')
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
