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

        print('1) Día con 10 h de trabajo: solo tareas de trabajo prioritarias')
        ctx, pg, errs = page(mk())
        t = app(pg)
        check('aviso «10 h de trabajo»', '10 h de trabajo' in t)
        check('las sugerencias ya no incluyen tareas', 'TAREA' not in pg.inner_text('.sugg') and 'Urgente trabajo' not in pg.inner_text('.sugg'))
        check('hueco empieza a las 18:00', '18:00–22:00' in t, re.findall(r'\d\d:\d\d–\d\d:\d\d', pg.inner_text('.sugg'))[:1])
        ctx.close()
        d = mk(); d['tasks'] = [x for x in d['tasks'] if x['id'] != 't2']
        ctx, pg, errs = page(d)
        ctx.close()
        d = mk(); d['routines'][0]['end'] = '12:00'; d['tasks'] = [x for x in d['tasks'] if x['id'] != 't2']  # 4 h: no es día pesado
        ctx, pg, errs = page(d)
        check('con 4 h de trabajo no hay aviso', 'de trabajo, así que' not in app(pg))
        ctx.close()

        print('2) Tocar una sugerencia la añade a tu día')
        ctx, pg, errs = page(mk())
        n0 = pg.locator('.sugg-opt').count()
        (opn(pg), pg.click('.sugg-opt[data-kind=hobby]')); pg.wait_for_timeout(300)
        life = pg.inner_text('.timeline')
        check('aparece en tu día (línea de tiempo)', '18:00' in life, life.replace('\n', ' ')[:100])
        check('aparece en la agenda «Tu día»', pg.locator('.timeline li.k-plan').count() == 1)
        check('el hueco se recalcula (ya no empieza a las 18:00)', '18:00–22:00' not in pg.inner_text('.sugg'), re.findall(r'\d\d:\d\d–\d\d:\d\d', pg.inner_text('.sugg'))[:1])
        (opn(pg), pg.click('.sugg-opt[data-kind=hobby]')); pg.wait_for_timeout(300)
        (opn(pg), pg.click('.sugg-opt[data-kind=rest]')); pg.wait_for_timeout(300)
        check('3 elementos en tu día', pg.locator('.timeline li.k-plan .tl-body').count() == 3)
        pg.locator('.timeline input[data-plan]').nth(0).check(); pg.wait_for_timeout(300)
        check('marcar un hobby del plan crea una sesión en el tracker', len(ls(pg)['log']) == 1)
        (pg.click('.nav[data-view=brain]:not([data-settings]):visible'), pg.click('.hseg button:has-text("Tracker")')); pg.wait_for_timeout(300)
        check('el tracker muestra 1 sesión', '1 sesión' in pg.inner_text('.tracker'), pg.inner_text('.tracker')[:160].replace('\n', ' '))
        pg.click('.nav[data-view=today]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        pg.locator('.timeline input[data-plan]').nth(0).uncheck(); pg.wait_for_timeout(300)
        check('desmarcarlo retira la sesión', len(ls(pg)['log']) == 0)
        pg.click('.timeline [data-act=del-plan]'); pg.wait_for_timeout(300)
        check('se puede quitar de tu día', pg.locator('.timeline li.k-plan .tl-body').count() == 2)
        pg.screenshot(path=SP + 'shots/v10-midia.png', full_page=True)
        check('sin errores JS', not errs, str(errs)); ctx.close()

        print('3) Calendario: editar el horario fijo y Google en Ajustes')
        ctx, pg, errs = page(mk())
        pg.click('.nav[data-view=calendar]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        check('con Mi horario cerrado no sale Google', pg.locator('#import-ics').count() == 0)
        pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
        check('Mi horario abierto: sale Google Calendar', pg.locator('#import-ics').count() > 0)
        pg.locator('.gweek [data-act=cal-routine]').first.click(); pg.wait_for_timeout(300); pg.click('#cal-panel [data-act=edit-routine]'); pg.wait_for_timeout(500)
        check('el formulario se rellena con el horario', pg.input_value('#routine-form [name=name]') == 'Trabajo' and pg.input_value('#routine-form [name=end]') == '18:00')
        pg.evaluate("document.querySelector('#routine-form-wrap').open=true"); pg.fill('#routine-form [name=name]', 'Trabajo mañanas'); pg.fill('#routine-form [name=end]', '15:00')
        pg.locator('#routine-form input[name=day][value="0"]').uncheck(force=True); pg.locator('#routine-form input[name=day][value="6"]').uncheck(force=True)
        pg.click('#routine-form .primary'); pg.wait_for_timeout(400)
        r = ls(pg)['routines']
        check('se modifica sin duplicar ni borrar', len(r) == 1 and r[0]['name'] == 'Trabajo mañanas' and r[0]['end'] == '15:00' and sorted(r[0]['days']) == [1, 2, 3, 4, 5], str(r))
        check('conserva su id', r[0]['id'] == 'r1')
        pg.screenshot(path=SP + 'shots/v10-calendario.png')
        pg.click('.nav[data-view=today]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        check('Mi día: ahora son 7 h de trabajo y aplica la regla', '7 h de trabajo' in app(pg), '')
        check('sin errores JS', not errs, str(errs)); ctx.close()

        print('4) Hobbies: formulario al final, sugerencia de tiempo y tracker')
        ctx, pg, errs = page(mk())
        pg.click('.nav[data-view=brain]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        order = pg.evaluate("""(() => { const q = s => document.querySelector(s).getBoundingClientRect().top;
          return [q('.hobby-groups'), q('#activity-form-panel')]; })()""")
        check('orden: hobbies < añadir hobby, y sin «encaja ahora»', order == sorted(order) and pg.locator('.plan').count()==0, str([round(x) for x in order]))
        pg.type('#activity-form [name=name]', 'Hacer un puzzle', delay=15); pg.wait_for_timeout(200)
        f = lambda n: pg.input_value(f'#activity-form [name={n}]')
        check('sugiere 30 min, energía baja, categoría Sofá, 3 veces/semana', (f('minutes'), f('energy'), f('stack'), f('goal')) == ('30', 'Baja', 'Sofá', '3'), str((f('minutes'), f('energy'), f('stack'), f('goal'))))
        hint = pg.inner_text('#hobby-hint')
        check('muestra el consejo con el tiempo', '30 min' in hint and 'Hoy te cabe a las 18:00' in hint, hint)
        pg.fill('#activity-form [name=minutes]', '25'); pg.dispatch_event('#activity-form [name=minutes]', 'input')
        pg.type('#activity-form [name=name]', ' grande', delay=15); pg.wait_for_timeout(200)
        check('si cambias los minutos a mano, ya no los pisa', f('minutes') == '25')
        pg.click('#activity-form .primary'); pg.wait_for_timeout(300)
        a = [x for x in ls(pg)['activities'] if 'puzzle' in x['name']][0]
        check('se guarda con la categoría y el objetivo', a['stack'] == 'Sofá' and a['goal'] == 3 and a['minutes'] == 25, str(a))
        pg.fill('#activity-form [name=name]', 'Xyzzy raro'); pg.dispatch_event('#activity-form [name=name]', 'input'); pg.wait_for_timeout(200)
        check('hobby desconocido: lo dice y deja la categoría vacía', 'No lo conozco' in pg.inner_text('#hobby-hint') and f('stack') == '')
        pg.fill('#activity-form [name=name]', ''); pg.dispatch_event('#activity-form [name=name]', 'input')
        pg.click('.stack-card:has-text("Murdoku") [data-act=log-hobby]'); pg.wait_for_timeout(300)
        check('«✓ Hecho hoy» lo registra', len(ls(pg)['log']) == 1 and 'hoy ✓' in pg.inner_text('.stack-card:has-text("Murdoku")'))
        pg.click('.stack-card:has-text("Leer un capítulo") [data-act=hobby-menu]'); pg.click('.stack-card:has-text("Leer un capítulo") [data-act=edit-activity]'); pg.wait_for_timeout(500)
        y0 = pg.evaluate('window.scrollY')
        check('editar abre el formulario en la propia tarjeta, sin saltar', pg.input_value('.stack-card.editing [name=name]') == 'Leer un capítulo' and abs(pg.evaluate('window.scrollY') - y0) < 5)
        pg.fill('.stack-card.editing [name=minutes]', '35'); pg.click('.stack-card.editing .primary'); pg.wait_for_timeout(250)
        check('guardar actualiza el hobby', [a['minutes'] for a in ls(pg)['activities'] if a['name'] == 'Leer un capítulo'] == [35] and len(ls(pg)['activities']) == len(set(a['id'] for a in ls(pg)['activities'])))
        pg.click('.stack-card:has-text("Leer un capítulo") [data-act=hobby-menu]'); pg.click('.stack-card:has-text("Leer un capítulo") [data-act=edit-activity]'); pg.wait_for_timeout(250)
        pg.click('[data-act=cancel-edit]'); pg.wait_for_timeout(200)
        check('sin errores JS', not errs, str(errs)); ctx.close()

        print('5) Tracker: racha y progreso hacia el objetivo')
        d = mk(); d['log'] = [{"id": "a1", "date": "2026-11-23", "activityId": 2, "minutes": 30}, {"id": "a2", "date": "2026-11-24", "activityId": 2, "minutes": 30}, {"id": "a3", "date": "2026-11-22", "activityId": 1, "minutes": 20}]
        ctx, pg, errs = page(d)
        (pg.click('.nav[data-view=brain]:not([data-settings]):visible'), pg.click('.hseg button:has-text("Tracker")')); pg.wait_for_timeout(300)
        tr = ' '.join(pg.inner_text('#app').split())
        check('racha de 3 días seguidos', 'racha actual 3 días seguidos' in tr.lower(), tr.replace('\n', ' ')[:200])
        check('progreso del objetivo (2 de 3)', '2 de 3' in tr)
        check('la barra refleja el 67 %', '67%' in pg.inner_html('#app'))
        pg.screenshot(path=SP + 'shots/v10-tracker.png', full_page=True)
        ctx.close()

        print('6) El plan sugerido mezcla categorías')
        d = mk(); d['activities'] = [
            {"id": 1, "name": "Murdoku", "stack": "Sofá", "minutes": 20, "energy": "Baja", "tags": ""},
            {"id": 2, "name": "Ver una serie", "stack": "Sofá", "minutes": 25, "energy": "Baja", "tags": ""},
            {"id": 3, "name": "Videojuego", "stack": "Sofá", "minutes": 30, "energy": "Baja", "tags": ""},
            {"id": 4, "name": "Puzzle", "stack": "Sofá", "minutes": 20, "energy": "Baja", "tags": ""},
            {"id": 5, "name": "Colorear", "stack": "Creatividad", "minutes": 40, "energy": "Baja", "tags": ""},
            {"id": 6, "name": "Leer", "stack": "Desconexión", "minutes": 30, "energy": "Baja", "tags": ""}]
        # un solo día de Mi día: las opciones de hobby son de categorías distintas
        ctx, pg, errs = page(d)
        cats = set()
        for x in (opn(pg), pg.locator('.sugg-opt[data-kind=hobby]').all_inner_texts())[1][:2]:
            m = re.search(r'min · ([^)·]+)', x); cats.add(m.group(1).strip() if m else x)
        check('Mi día: las 2 ideas de hobby son de categorías distintas', len(cats) == 2, str(cats))
        ctx.close()

        print('7) Móvil: formulario de hobbies legible')
        ctx, pg, errs = page(mk(), w=390, h=800, mobile=True)
        pg.click('.nav[data-view=brain]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        pg.locator('#activity-form-panel').scroll_into_view_if_needed(); pg.wait_for_timeout(200)
        pg.fill('#activity-form [name=name]', 'Yoga'); pg.dispatch_event('#activity-form [name=name]', 'input'); pg.wait_for_timeout(200)
        boxes = pg.evaluate("""[...document.querySelectorAll('#activity-form .fld')].map(l => { const r = l.querySelector('input,select').getBoundingClientRect(); return [l.innerText.split('\\n')[0], Math.round(r.width)]; })""")
        check('todos los campos ocupan el ancho y tienen etiqueta', all(w > 250 for _, w in boxes), str(boxes))
        pg.locator('#activity-form-panel').screenshot(path=SP + 'shots/v10-movil-hobby.png')
        pg.click('.nav[data-view=today]:not([data-settings]):visible'); pg.wait_for_timeout(300)
        pg.screenshot(path=SP + 'shots/v10-movil-dia.png', full_page=False)
        ctx.close()
        b.close()
finally:
    srv.terminate()
print('\nRESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
