import json, subprocess, time, shutil, re
from playwright.sync_api import sync_playwright

import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"
SITE = SP + 'site/'
BASE = 'http://127.0.0.1:8766'
ok = True
def check(n, c, e=''):
    global ok; ok &= bool(c); print(('  OK  ' if c else '  FALLO ') + n + (f'  [{e}]' if e else ''))

# --- copia del código actual al sitio de pruebas (sin Firebase)
for f in ['sync.js', 'index.html', 'sw.js', 'manifest.webmanifest']:
    shutil.copy(ROOT + f, SITE + f)
os.makedirs(SITE + 'css', exist_ok=True); shutil.copy(ROOT + 'css/styles.css', SITE + 'css/styles.css')
shutil.rmtree(SITE + 'js', ignore_errors=True); shutil.copytree(ROOT+'js', SITE + 'js')
shutil.copy(SITE + 'firebase-config.null.js', SITE + 'firebase-config.js')

def mk(**over):
    d = {
        "spaces": [{"id": "s1", "name": "Trabajo", "color": "#d9e8d3"}, {"id": "s2", "name": "Máster", "color": "#f3e2c7"}, {"id": "s3", "name": "Boda", "color": "#f2d9d6"}],
        "routines": [{"id": "r1", "name": "Trabajo", "days": [0, 1, 2, 3, 4, 5, 6], "start": "08:00", "end": "18:00", "work": True}],
        "tasks": [
            {"id": "t1", "name": "Informe cliente", "date": "2026-11-24", "spaceId": "s1", "minutes": 60, "priority": "Media", "done": False},
            {"id": "t2", "name": "Urgente trabajo", "date": "2026-11-24", "spaceId": "s1", "minutes": 30, "priority": "Alta", "done": False},
            {"id": "t3", "name": "Capítulo TFM", "date": "2026-11-25", "spaceId": "s2", "minutes": 45, "priority": "Media", "done": False},
            {"id": "t4", "name": "Comprar regalo", "date": "", "spaceId": "s3", "minutes": 20, "priority": "Baja", "done": False}],
        "activities": [
            {"id": 1, "name": "Murdoku", "stack": "Sofá", "minutes": 20, "energy": "Baja", "tags": "", "goal": 0},
            {"id": 2, "name": "Leer un capítulo", "stack": "Desconexión", "minutes": 30, "energy": "Baja", "tags": "", "goal": 3},
            {"id": 3, "name": "Colorear por números", "stack": "Creatividad", "minutes": 40, "energy": "Media", "tags": "", "goal": 0},
            {"id": 4, "name": "Ver una serie", "stack": "Sofá", "minutes": 45, "energy": "Baja", "tags": "", "goal": 0}],
        "settings": {"dayStart": "08:00", "dayEnd": "22:00", "season": "otono", "phase": "manana", "workLimit": 6},
        "meta": {"updatedAt": 1}}
    d.update(over); return d

srv = subprocess.Popen(['python3', SP + 'server.py', SITE]); time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        def page(data, w=1100, h=900, mobile=False):
            kw = dict(viewport={'width': w, 'height': h}, service_workers='block', timezone_id='Europe/Madrid', locale='es-ES')
            if mobile: kw.update(is_mobile=True, device_scale_factor=2)
            ctx = b.new_context(**kw)
            ctx.clock.set_fixed_time("2026-11-24T10:00:00+01:00")
            ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}" % json.dumps(json.dumps(data)))
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('dialog', lambda d: d.accept())
            pg.goto(BASE + '/index.html'); pg.wait_for_timeout(500)
            return ctx, pg, errs
        app = lambda pg: pg.inner_text('#app')
        opn = lambda pg: pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
        ls = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('lifeos-v1'))")

        print('A) Tarjetas por hueco')
        d = mk(); d['routines'][0]['end'] = '12:00'
        ctx, pg, errs = page(d)
        check('hay tarjetas por hueco', pg.locator('.sugg').count() >= 1 and pg.locator('.sugg .cat-card').count() >= 2)
        pg.click('.sugg .cat-card .cc-main >> nth=0'); pg.wait_for_timeout(300)
        check('tocar una tarjeta la mete en tu día', pg.locator('.timeline li.k-plan .tl-body').count() == 1)
        check('sin errores JS', not errs, str(errs)); ctx.close()
        print('B) Registrar un hobby en otra fecha')
        ctx, pg, errs = page(mk())
        (pg.click('.nav[data-view=brain]:not([data-settings]):visible'), pg.click('.hseg button:has-text("Tracker")')); pg.wait_for_timeout(300)
        check('formulario con ayer por defecto', pg.input_value('#log-form [name=date]') == '2026-11-23')
        pg.select_option('#log-form [name=hobby]', label='Ver una serie'); pg.click('#log-form .primary'); pg.wait_for_timeout(300)
        lg = ls(pg)['log']
        check('se guarda con fecha de ayer', len(lg) == 1 and lg[0]['date'] == '2026-11-23' and lg[0]['activityId'] == 4, str(lg))
        check('el tracker lo cuenta', '1 sesión' in pg.inner_text('.tracker') and 'última: ayer' in pg.inner_text('#app'))
        pg.fill('.date-edit', '2026-11-20'); pg.dispatch_event('.date-edit', 'change'); pg.wait_for_timeout(300)
        check('se puede cambiar la fecha de una sesión', ls(pg)['log'][0]['date'] == '2026-11-20')
        pg.screenshot(path=SP + 'shots/v11-tracker.png', full_page=True)
        check('sin errores JS', not errs, str(errs)); ctx.close()
        ctx, pg, errs = page(mk(), w=390, h=800, mobile=True)
        pg.screenshot(path=SP + 'shots/v11-movil-dia.png', full_page=True)
        ctx.close()
        b.close()
finally:
    srv.terminate()
print('\nRESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
