# SPDX-License-Identifier: AGPL-3.0-only
# v2.94 signed automatic updates in the desktop app. The page runs as it does inside the desktop app (a stand-in for
# Tauri's bridge answers update_check and update_install, and fetch_text with an ordinary fetch), and as the web app.
import sys, os, json
sys.path.insert(0, sys.argv[-1]); from mock import handler, ARGS
from playwright.sync_api import sync_playwright
res=[]
def check(n, ok, info=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ')+n, '' if ok else info)
SHOTS=os.environ.get('SHOT_DIR', '/tmp')
errors=[]
BRIDGE="""
window.__updateAnswer = { current: '2.94.0', version: '2.95.0', notes: 'River gauges on the globe, steadier live data and fixes.', date: '2026-12-30T10:00:00Z' };
window.__calls = [];
window.__TAURI_INTERNALS__ = { invoke: async (cmd, a) => {
  window.__calls.push(cmd);
  if (cmd === 'fetch_text') { const r = await fetch(a.url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }
  if (cmd === 'update_check') { const x = window.__updateAnswer; if (typeof x === 'string') throw x; return x; }
  if (cmd === 'update_install') return true;
  throw new Error('unknown command ' + cmd);
} };
try { localStorage.setItem('global-intelligence-atlas-version', '2.96'); } catch (e) {}
"""
def boot(pg):
    pg.goto('http://localhost:8765/app/', wait_until='commit')
    pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(800)
def about(pg):
    pg.evaluate("() => gia.setMode('about')"); pg.wait_for_timeout(700)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    # 1. as the desktop app
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script(BRIDGE); pg.on('pageerror', lambda e: errors.append(str(e)))
    boot(pg)
    check('version 2.94', pg.evaluate("() => gia.VERSION")=='2.96')
    check('the desktop app has the updater', pg.evaluate("() => gia.updates.available") is True)
    about(pg)
    check('About offers "Check for updates" in the desktop app', pg.locator('[data-update="check"]').count()==1)
    pg.locator('[data-update="check"]').click(); pg.wait_for_timeout(800)
    st=pg.evaluate("() => document.querySelector('[data-update-state]')?.dataset.updateState")
    txt=pg.evaluate("() => document.querySelector('#notes-body')?.textContent.replace(/\\s+/g, ' ') ?? ''")
    check('a newer signed release is offered with its version, date and notes', st=='available' and 'Version 2.95.0 is ready (you have 2.94.0)' in txt and 'Released 2026-12-30' in txt and 'River gauges on the globe' in txt, [st, txt[:240]])
    pg.screenshot(path=f'{SHOTS}/v294-update.png')
    pg.locator('[data-update="install"]').click(); pg.wait_for_timeout(500)
    check('Install and restart asks the app to install', 'update_install' in pg.evaluate("() => window.__calls"))
    pg.evaluate("() => { window.__updateAnswer = { current: '2.94.0', version: '2.95.0', notes: '<i>x</i><img src=x>' }; }")
    about(pg); pg.locator('[data-update="check"]').click(); pg.wait_for_timeout(600)
    check('release notes are shown as text, never as HTML', pg.evaluate("() => !document.querySelector('#notes-body i, #notes-body img') && document.querySelector('#notes-body').textContent.includes('<i>x</i>')"))
    pg.evaluate("() => { window.__updateAnswer = { current: '2.94.0', version: null }; }")
    about(pg); pg.locator('[data-update="check"]').click(); pg.wait_for_timeout(600)
    check('up to date says so', pg.evaluate("() => document.querySelector('[data-update-state]')?.dataset.updateState")=='current' and 'newest version (2.94.0)' in pg.evaluate("() => document.querySelector('#notes-body').textContent"))
    pg.evaluate("() => { window.__updateAnswer = 'updates are not set up in this build: download new versions from the Releases page'; }")
    about(pg); pg.locator('[data-update="check"]').click(); pg.wait_for_timeout(600)
    check('a build without the signing key points to the Releases page', pg.evaluate("() => document.querySelector('[data-update-state]')?.dataset.updateState")=='off' and pg.locator('#notes-body a[href*="/releases/latest"]').count()==1)
    pg.evaluate("() => { window.__updateAnswer = 'error sending request'; }")
    about(pg); pg.locator('[data-update="check"]').click(); pg.wait_for_timeout(600)
    check('a failed check says what failed', pg.evaluate("() => document.querySelector('[data-update-state]')?.dataset.updateState")=='error' and 'error sending request' in pg.evaluate("() => document.querySelector('#notes-body').textContent"))
    ctx.close()
    # 2. the daily quiet check, a little after start
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script(BRIDGE); pg.on('pageerror', lambda e: errors.append(str(e)))
    boot(pg); pg.wait_for_function("() => window.__calls.includes('update_check')", timeout=40000); pg.wait_for_timeout(400)
    t=pg.evaluate("() => [document.querySelector('#toast, .toast')?.textContent ?? '', window.__calls.filter((c) => c === 'update_check').length, localStorage.getItem('global-intelligence-atlas-update-checked')]")
    check('once a day it checks by itself and says when a version is ready', t[1]==1 and t[2] and 'Version 2.95.0' in t[0], t)
    pg.reload(wait_until='commit'); pg.wait_for_function("() => window.gia && gia.boot && gia.boot.stats().gone", timeout=90000); pg.wait_for_timeout(21000)
    check('…and not again the same day', pg.evaluate("() => window.__calls.filter((c) => c === 'update_check').length")==0)
    ctx.close()
    # 3. the web app
    ctx=b.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); pg.route('**/*', handler)
    pg.add_init_script("try{localStorage.setItem('global-intelligence-atlas-version','2.96')}catch(e){}"); pg.on('pageerror', lambda e: errors.append(str(e)))
    boot(pg); about(pg)
    check('the web app has no updater (it is always the newest)', pg.evaluate("() => gia.updates.available") is False and pg.locator('[data-update="check"]').count()==0)
    check('no page errors', not errors, errors[:3])
    b.close()
print(f'SUMMARY {sum(res)} / {len(res)}')
sys.exit(0 if all(res) else 1)
