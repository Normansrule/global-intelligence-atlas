# SPDX-License-Identifier: AGPL-3.0-only
# v2.66: motion after anime.js (animejs.com), using anime.js itself (MIT): cards that assemble themselves, drawers whose
# rows slide in, a title that rises letter by letter, a toast on a spring; on the front page a dot field that ripples
# in a staggered grid wave, orbit lines that draw themselves, Ways in popping up as a grid, numbers counting up.
# The end state is always the page as written; Calm motion and the system's reduce-motion keep everything still.
import sys, os, json, re
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
INIT="try{localStorage.setItem('global-intelligence-atlas-version','2.96');localStorage.setItem('gia-theme','dark')}catch(e){}"
errors=[]; csp=[]; anime_req=[]
vend=os.path.join(ROOT, 'site/app/vendor/anime.esm.min.js')
head=open(vend, encoding='utf-8').read(400)
check('anime.js is bundled with the atlas (version 5, MIT) and its licence is kept', '@license MIT' in head and 'v5.' in head and os.path.exists(os.path.join(ROOT, 'LICENSES/animejs-MIT.txt')) and 'anime.js' in open(os.path.join(ROOT, 'NOTICE.md')).read(), head[:120])
src=open(vend, encoding='utf-8').read()
check('…and it has no eval or WebAssembly, so it runs under the page’s security policy', 'eval(' not in src and 'new Function' not in src and 'WebAssembly' not in src)
LEAK="""() => [...document.querySelectorAll('#notes-body *')].filter((e) => { const s = getComputedStyle(e); return (e.style.opacity !== '' && e.style.opacity !== '1') || /translate|scale\\(0|rotate/.test(e.style.transform) || (Number(s.opacity) < 0.99 && !e.closest('[hidden]') && e.offsetParent && !e.matches('.muted, small, .sub, .tip, [disabled], .ghost, img')); }).map((e) => e.tagName + '.' + e.className + ' ' + e.style.cssText).slice(0, 5)"""
def settled(pg, ms=4000):
    # The guard finishes every move after at most 1.5 s, but a busy test machine can run that timer late: wait for it.
    try: pg.wait_for_function("() => (" + LEAK + ")().length === 0", timeout=ms)
    except Exception: pass
    return pg.evaluate(LEAK)
def page(ctx, url):
    pg=ctx.new_page(); pg.route('**/*', handler); pg.add_init_script(INIT)
    pg.on('pageerror', lambda e: errors.append(str(e)) if 'ViewTransition' not in str(e) else None)
    pg.on('console', lambda m: csp.append(m.text) if 'Content Security Policy' in m.text and ('WebAssembly' in m.text or 'eval' in m.text or 'script-src' in m.text) else None)
    pg.on('request', lambda r: anime_req.append(r.url) if 'anime.esm' in r.url else None)
    pg.goto(url, wait_until='commit'); return pg
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # ---------------------------------------------------------------- the app
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=page(ctx, 'http://localhost:8765/app/#@20,0,2.4&l=')
    pg.wait_for_function("() => window.gia && gia.boot && gia.motion && gia.boot.stats().gone", timeout=60000)
    check('version 2.78', pg.evaluate("() => gia.VERSION")=='2.96')
    st=pg.evaluate("() => gia.motion.stats()")
    check('anime.js is not part of start-up: nothing is fetched until something first moves', not st['loaded'] and not anime_req, (st, anime_req))
    pg.evaluate("() => gia.select({ layer: 'landmarks', d: { title: 'Eiffel Tower', name: 'Eiffel Tower', lat: 48.858, lng: 2.294, kind: 'tower' } })")
    pg.wait_for_function("() => gia.motion.stats().cards >= 1", timeout=10000); pg.wait_for_timeout(1600)
    st=pg.evaluate("() => gia.motion.stats()")
    check('opening a card loads anime.js once and the card assembles itself (title, figures, buttons in turn)', st['loaded'] and st['cards']==1 and st['last']['n'] >= 3 and len(anime_req)==1, (st, anime_req))
    leak=settled(pg)
    check('…and when it is done every part is fully there, with no leftover styles', not leak, leak)
    pg.evaluate("() => gia.select({ layer: 'landmarks', d: { title: 'Eiffel Tower', name: 'Eiffel Tower', lat: 48.858, lng: 2.294, kind: 'tower' } })"); pg.wait_for_timeout(600)
    check('a card refreshing itself stays still (only a new card moves in)', pg.evaluate("() => gia.motion.stats().cards")==1, pg.evaluate("() => gia.motion.stats()"))
    # v2.70: look at every frame for 2 s, not one moment at 140 ms (a slow GitHub runner can be before or after it)
    mid=pg.evaluate("() => new Promise((ok) => { gia.select({ layer: 'landmarks', d: { title: 'Big Ben', name: 'Big Ben', lat: 51.5007, lng: -0.1246, kind: 'tower' } }); const t0 = performance.now(); const seen = []; const look = () => { const s = [...document.querySelectorAll('#notes-body h3, #notes-body .sub, #notes-body .quick > *')].map((e) => e.style.cssText).join('|'); if (/opacity|transform|translate/.test(s)) return ok(s); if (performance.now() - t0 > 2000) return ok(seen.join('') || s); requestAnimationFrame(look); }; requestAnimationFrame(look); })"); pg.wait_for_timeout(1400)
    check('…while a different card does', pg.evaluate("() => gia.motion.stats().cards")==2)
    check('…mid-way its parts are on their way in (moved by anime.js), not hidden by the page', 'opacity' in mid or 'transform' in mid or 'translate' in mid, mid[:200])
    leak=settled(pg)
    check('…and that one too ends fully there', not leak, leak)
    # What's new: the title rises letter by letter and goes back to plain text
    pg.evaluate("() => { const b = document.createElement('button'); b.dataset.whatsnew = '1'; b.hidden = true; document.getElementById('notes-body').appendChild(b); b.click(); b.remove(); }")
    pg.wait_for_timeout(150)
    split=pg.evaluate("() => document.querySelectorAll('#notes-body > h3 span').length")
    pg.wait_for_timeout(2600)
    h3=pg.evaluate("() => { const h = document.querySelector('#notes-body > h3'); return { text: h.textContent, spans: h.querySelectorAll('span').length, label: h.getAttribute('aria-label'), titles: gia.motion.stats().titles }; }")
    check('What’s new: its title rises letter by letter', split > 20 and h3['titles'] >= 1, (split, h3))
    check('…and is plain text again afterwards (same words, nothing left over for screen readers)', h3['spans']==0 and h3['label'] is None and len(h3['text']) > 20 and '  ' not in h3['text'], h3)
    pg.screenshot(path=os.path.join(SHOTS, 'v266-whatsnew.png'))
    # the left drawer: its rows slide in when a section opens
    r0=pg.evaluate("() => gia.motion.stats().runs")
    pg.evaluate("() => document.querySelector('.rail [data-section=\"tools\"]').click()"); pg.wait_for_timeout(1200)
    check('opening a drawer section slides its rows in, one after another', pg.evaluate("() => gia.motion.stats().runs") > r0)
    check('…and they end fully there', pg.evaluate("() => [...document.querySelectorAll('#sect-tools .sect-body > *')].every((e) => e.style.opacity === '' && !e.style.transform)"))
    # Calm motion
    st=pg.evaluate("() => { const t = document.getElementById('calm-motion'); return { box: !!t, checked: t?.checked, disabled: t?.disabled }; }")
    check('Settings has “Calm motion”, off by default', st=={'box': True, 'checked': False, 'disabled': False}, st)
    pg.evaluate("() => { const t = document.getElementById('calm-motion'); t.checked = true; t.dispatchEvent(new Event('change')); }")
    c0=pg.evaluate("() => gia.motion.stats().cards")
    pg.evaluate("() => gia.select({ layer: 'landmarks', d: { title: 'Colosseum', name: 'Colosseum', lat: 41.89, lng: 12.49, kind: 'ruin' } })"); pg.wait_for_timeout(500)
    check('…turned on, cards open still (and it is remembered, and the page knows)', pg.evaluate("() => gia.motion.stats().cards")==c0 and pg.evaluate("() => [gia.motion.level(), localStorage.getItem('gia-motion'), document.documentElement.dataset.motion]")==['calm', 'calm', 'calm'])
    pg.evaluate("() => { const t = document.getElementById('calm-motion'); t.checked = false; t.dispatchEvent(new Event('change')); }")
    check('no page errors in the app', not errors, errors[:3])
    ctx.close()
    # ---------------------------------------------------------------- the system asks for reduced motion
    anime_req.clear()
    ctx=b.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce'); pg=page(ctx, 'http://localhost:8765/app/#@20,0,2.4&l=')
    pg.wait_for_function("() => window.gia && gia.motion && gia.boot.stats().gone", timeout=60000)
    pg.evaluate("() => gia.select({ layer: 'landmarks', d: { title: 'Eiffel Tower', name: 'Eiffel Tower', lat: 48.858, lng: 2.294 } })"); pg.wait_for_timeout(800)
    rm=pg.evaluate("() => ({ level: gia.motion.level(), st: gia.motion.stats(), dis: document.getElementById('calm-motion')?.disabled, checked: document.getElementById('calm-motion')?.checked })")
    check('with reduce-motion in the system nothing moves and anime.js is never even fetched; Calm is shown on and fixed', rm['level']=='off' and rm['st']['cards']==0 and not rm['st']['loaded'] and not anime_req and rm['dis'] and rm['checked'], (rm, anime_req))
    ctx.close()
    # ---------------------------------------------------------------- the front page
    anime_req.clear(); errors.clear()
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=page(ctx, 'http://localhost:8765/')
    pg.wait_for_load_state('load'); pg.wait_for_timeout(600)
    pg.screenshot(path=os.path.join(SHOTS, 'v266-home-ripple.png'))
    try: pg.wait_for_function("() => window.giaHome && giaHome.motion().ripples >= 1 && giaHome.motion().drawn", timeout=15000)
    except Exception: pass
    hm=pg.evaluate("() => ({ ...giaHome.motion(), field: !!document.querySelector('.hero > .dotfield[aria-hidden=\"true\"]'), shapes: document.querySelectorAll('.orbits-drawn svg circle, .orbits-drawn svg ellipse').length, h1: document.querySelector('.hero h1').textContent })")
    check('the front page: a field of dots behind the headline ripples out in a staggered wave', hm['dots'] >= 60 and hm['ripples'] >= 1 and hm['field'], hm)
    check('…the orbit lines round the globe draw themselves in', hm['drawn'] and hm['shapes'] >= 10, hm)
    check('…and the headline is untouched', hm['h1']=='The world right now, counted', hm['h1'])
    n0=pg.evaluate("() => giaHome.motion().ripples")
    pg.mouse.click(660, 130); pg.wait_for_timeout(1800)
    check('…clicking the dots sends a wave out from where you clicked', pg.evaluate("() => giaHome.motion().ripples") > n0)
    inv0=pg.evaluate("() => [...document.querySelectorAll('.inventory summary > b')].map((b) => b.textContent)")
    pg.evaluate("() => document.querySelector('.inventory').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(300)
    mid=pg.evaluate("() => [...document.querySelectorAll('.inventory summary > b')].map((b) => b.textContent)")
    pg.wait_for_timeout(2400)
    inv1=pg.evaluate("() => [...document.querySelectorAll('.inventory summary > b')].map((b) => b.textContent)")
    check('the inventory numbers count up and land on the real numbers', inv1==inv0 and mid!=inv0, (inv0, mid, inv1))
    pg.evaluate("() => document.querySelector('.index').scrollIntoView({ block: 'center' })")
    try: pg.wait_for_function("() => giaHome.motion().grid", timeout=10000)
    except Exception: pass
    wg=pg.evaluate("() => ({ grid: giaHome.motion().grid, clean: [...document.querySelectorAll('.index > li')].every((li) => li.style.opacity === '' && !li.style.transform && getComputedStyle(li).opacity === '1') })")
    check('“Ways in” pops up as a grid from the middle, and every card ends fully there', wg['grid'] and wg['clean'], wg)
    pg.evaluate("() => scrollTo(0, 0)"); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(SHOTS, 'v266-home.png'))
    check('no page errors on the front page', not errors, errors[:3])
    ctx.close()
    anime_req.clear()
    ctx=b.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce'); pg=page(ctx, 'http://localhost:8765/')
    pg.wait_for_load_state('load'); pg.wait_for_timeout(1500)
    check('…with reduce-motion: no dots, no drawing, no anime.js, everything simply there', pg.evaluate("() => !document.querySelector('.dotfield') && !document.querySelector('.orbits-drawn') && giaHome.motion().level === 'off'") and not anime_req, anime_req)
    ctx.close()
    check('nothing broke the pages’ security policy', not csp, csp[:2])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
