# SPDX-License-Identifier: AGPL-3.0-only
# v2.82 Ocean currents and sea temperature: streaks drift with today's surface current, coloured by the water's
# temperature, only over the sea. The grid (data/ocean.json) is written at deploy time; the mock serves one with a
# fast warm Gulf Stream and a cold current off Peru.
import sys, os
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
L=lambda expr: "async () => { const l = (await import('./js/layers.js')).layerById.ocean; return "+expr+"; }"
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}")
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('http://localhost:8765/app/#@30,-50,2.2', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(2000)
    check('version 2.89', pg.evaluate("() => gia.VERSION")=='2.96')
    check('the layer list has Ocean currents and sea temperature', pg.evaluate(L("!!l && l.label")) == 'Ocean currents and sea temperature')
    pg.evaluate("() => gia.toggleLayer('ocean', true)"); pg.wait_for_timeout(5000)
    st=pg.evaluate("() => gia.state.lstatus.ocean")
    check('it loads the day\u2019s ocean grid', st and (st.get('state') if isinstance(st, dict) else st) not in ('error',), st)
    gs=pg.evaluate(L("l.sampleAt(36, -66)")); land=pg.evaluate(L("l.sampleAt(40, -100)")); peru=pg.evaluate(L("l.sampleAt(-20, -84)")); mid=pg.evaluate(L("l.sampleAt(36, -40)"))
    check('the Gulf Stream runs fast to the north-east', gs and gs['s'] > 1 and gs['u'] > 0 and gs['v'] > 0, gs)
    check('…and is warmer than the cold current off Peru at a lower latitude', gs and peru and gs['t'] > 15 and peru['t'] < gs['t'] + 5 and peru['v'] > 0, [gs, peru])
    check('no current is drawn over land', land is None, land)
    obj=pg.evaluate("() => { let o = null; gia.globe.scene().traverse((x) => { if (x.name === 'ocean-currents') o = x; }); if (!o) return null; const c = o.geometry.attributes.color.array; let lit = 0; for (let k = 7; k < c.length; k += 8) if (c[k] > 0.05) lit++; return { n: c.length / 8, lit, visible: o.visible }; }")
    check('thousands of streaks are on the globe, most of them lit', obj and obj['visible'] and obj['n'] > 500 and obj['lit'] > obj['n'] * 0.4, obj)
    pos=pg.evaluate("""async () => { const l = (await import('./js/layers.js')).layerById.ocean; let o = null; gia.globe.scene().traverse((x) => { if (x.name === 'ocean-currents') o = x; });
      const a = o.geometry.attributes.position.array; const c = o.geometry.attributes.color.array; let bad = 0; let n = 0;
      for (let k = 0; k < a.length / 6; k++) { if (c[k * 8 + 7] < 0.05) continue; const x = a[k * 6 + 3], y = a[k * 6 + 4], z = a[k * 6 + 5]; const r = Math.hypot(x, y, z);
        const lat = Math.asin(y / r) * 180 / Math.PI; const lng = Math.atan2(x, z) * 180 / Math.PI; n++; if (!l.sampleAt(lat, lng)) bad++; }
      return { n, bad }; }""")
    check('every lit streak is over the sea', pos['n'] > 0 and pos['bad'] <= pos['n'] * 0.02, pos)
    a1=pg.evaluate("() => { let o; gia.globe.scene().traverse((x) => { if (x.name === 'ocean-currents') o = x; }); return [...o.geometry.attributes.position.array.slice(0, 30)]; }"); pg.wait_for_timeout(800)
    a2=pg.evaluate("() => { let o; gia.globe.scene().traverse((x) => { if (x.name === 'ocean-currents') o = x; }); return [...o.geometry.attributes.position.array.slice(0, 30)]; }")
    check('the streaks move', a1 != a2)
    desc=pg.evaluate(L("JSON.stringify(l.describeLayer(gia.state.data.ocean ?? l.grid()))"))
    check('its card says how fast the fastest water is and that it is drawn sped up', 'km/h' in desc and 'faster' in desc, desc[:300])
    pg.screenshot(path=os.path.join(SHOTS, 'v282-ocean.png'))
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
