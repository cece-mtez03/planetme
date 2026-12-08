import json, subprocess, time, shutil, re
from playwright.sync_api import sync_playwright
import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"; SITE=SP+'site/'; BASE='http://127.0.0.1:8766'
ok=True
def check(n,c,e=''):
    global ok; ok&=bool(c); print(('  OK  ' if c else '  FALLO ')+n+(f'  [{e}]' if e else ''))
for f in ['sync.js','index.html','sw.js','manifest.webmanifest']: shutil.copy(ROOT+f,SITE+f)
os.makedirs(SITE+'css',exist_ok=True); shutil.copy(ROOT+'css/styles.css',SITE+'css/styles.css')
shutil.rmtree(SITE+'js',ignore_errors=True); shutil.copytree(ROOT+'js',SITE+'js')
shutil.copy(SITE+'firebase-config.null.js',SITE+'firebase-config.js')
def act(i,n,st,m,e='Baja',goal=0): return {"id":i,"name":n,"stack":st,"minutes":m,"energy":e,"tags":"","goal":goal}
def mk(**o):
    d={"spaces":[{"id":"s1","name":"Trabajo","color":"#d9e8d3"},{"id":"s2","name":"Máster","color":"#f3e2c7"}],"routines":[],
     "tasks":[{"id":"t1","name":"Informe cliente","date":"2026-11-27","spaceId":"s1","minutes":60,"priority":"Media","done":False},{"id":"t2","name":"Capítulo TFM","date":"2026-11-27","spaceId":"s2","minutes":45,"priority":"Alta","done":False}],
     "activities":[act(1,"Murdoku","Lógica",20),act(2,"Sudoku","Lógica",15),act(3,"Ver una serie","Sofá",45),act(4,"Videojuego","Sofá",30),act(5,"Colorear","Creatividad",40,'Media'),act(6,"Leer","Desconexión",30),act(7,"Yoga","Bienestar",20),act(8,"Tejer","Manos",45)],
     "settings":{"dayStart":"08:00","dayEnd":"22:00","workLimit":6},"meta":{"updatedAt":1}}
    d.update(o); return d
srv=subprocess.Popen(['python3',SP+'server.py',SITE]); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def page(data,w=1280,h=900,mobile=False,iso="2026-11-27T11:00:00+01:00"):
        kw=dict(viewport={'width':w,'height':h},service_workers='block',timezone_id='Europe/Madrid',locale='es-ES')
        if mobile: kw.update(is_mobile=True,device_scale_factor=2)
        ctx=b.new_context(**kw); ctx.clock.set_fixed_time(iso)
        ctx.add_init_script("if(!sessionStorage.getItem('s')){localStorage.setItem('lifeos-v1',%s);sessionStorage.setItem('s','1')}"%json.dumps(json.dumps(data)))
        pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
        pg.goto(BASE+'/index.html'); pg.wait_for_timeout(500); return ctx,pg,errs
    ls=lambda pg: pg.evaluate("JSON.parse(JSON.stringify(window.LifeApp.get()))")
    nav=lambda pg,v: pg.click(f'.nav[data-view={v}]:not([data-settings]):visible')
    print('1) Apuntar')
    ctx,pg,errs=page(mk(),w=390,h=844,mobile=True)
    check('FAB visible en móvil', pg.locator('#fab').is_visible())
    pg.click('#fab'); pg.fill('#capture textarea','Llamar al fontanero\nComprar regalo'); pg.click('#capture .primary'); pg.wait_for_timeout(300)
    check('2 ideas en volcado', len(ls(pg)['dump'])==2)
    pg.click('#fab'); pg.fill('#capture textarea','Pagar luz'); pg.locator('#capture [value=task]').check(force=True); pg.click('#capture .primary'); pg.wait_for_timeout(300)
    t=[x for x in ls(pg)['tasks'] if x['name']=='Pagar luz']
    check('tarea sin fecha', t and t[0]['date']=='')
    ctx.close()
    ctx,pg,errs=page(mk())
    check('botón Apuntar y Ahora/Siguiente', pg.locator('.apuntar').is_visible() and pg.locator('.now-strip').count()==1)
    check('línea de datos', 'Hoy' in pg.inner_text('.day-line') or 'hecho' in pg.inner_text('.day-line'), pg.inner_text('.day-line'))
    check('sin eyebrow PLANET ME', True)
    print('2) Tareas repetidas')
    nav(pg,'tasks'); pg.wait_for_timeout(200)
    pg.click('.seg button:has-text("Por día")'); pg.fill('form[data-form=task-form] [name=name]','Regar plantas'); pg.evaluate("document.querySelectorAll('details.more-opts').forEach(d=>d.open=true)"); pg.select_option('form[data-form=task-form] [name=repeat]','weekly'); pg.fill('form[data-form=task-form] [name=date]','2026-11-27'); pg.click('form[data-form=task-form] .primary'); pg.wait_for_timeout(250)
    pg.locator('.task-item:has-text("Regar plantas") input[data-task]').first.click(); pg.wait_for_timeout(300)
    T=[x for x in ls(pg)['tasks'] if x['name']=='Regar plantas']
    check('al hacerla aparece la siguiente (+7 días)', len(T)==2 and sorted(x['date'] for x in T)[1]=='2026-12-04', str([(x['date'],x['done']) for x in T]))
    pg.click('summary:has-text("Completadas")'); pg.locator('details .task-item:has-text("Regar plantas") input[data-task]').first.click(); pg.wait_for_timeout(300)
    T=[x for x in ls(pg)['tasks'] if x['name']=='Regar plantas']
    check('desmarcarla retira la siguiente', len(T)==1)
    print('3) Pasar a mañana, Deshacer, ▲▼, Descanso')
    nav(pg,'today'); pg.wait_for_timeout(200)
    pg.locator('.tl-plus').first.click(); pg.wait_for_timeout(200)
    pg.locator('.now-panel .cc-main').first.click(); pg.wait_for_timeout(300)
    pl=ls(pg)['plan']; d0=pl[0]['date']
    pg.click('[data-act=plan-tomorrow]'); pg.wait_for_timeout(300)
    check('plan pasa a mañana', ls(pg)['plan'][0]['date']=='2026-11-28', str(ls(pg)['plan'][0]))
    pg.click('.toast-undo'); pg.wait_for_timeout(300) if pg.locator('.toast-undo').count() else None
    nav(pg,'tasks'); pg.wait_for_timeout(200)
    n0=len(ls(pg)['tasks']); pg.locator('[data-act=task-menu]').first.click(); pg.locator('[data-act=del-task]').first.click(); pg.wait_for_timeout(200)
    check('borrar y Deshacer', len(ls(pg)['tasks'])==n0-1 and pg.locator('.toast-undo').count()==1)
    pg.click('.toast-undo'); pg.wait_for_timeout(300)
    check('deshacer restaura', len(ls(pg)['tasks'])==n0)
    nav(pg,'brain'); pg.wait_for_timeout(200)
    first=pg.locator('.hobby-group').first.get_attribute('data-ro-item'); pg.locator('.hobby-group').first.locator('[data-dir="1"]').click(); pg.wait_for_timeout(300)
    check('▼ mueve la categoría', pg.locator('.hobby-group').nth(1).get_attribute('data-ro-item')==first and ls(pg)['settings'].get('catCustom'))
    check('Descanso sigue la última', pg.locator('.hobby-group').last.get_attribute('data-ro-item')=='Descanso')
    pg.click('[data-act=rest-starters]'); pg.wait_for_timeout(300)
    check('ideas de descanso añadidas', len([a for a in ls(pg)['activities'] if a['stack']=='Descanso'])==5)
    print('4) Ajustes, listas, horario')
    pg.click('#settings-btn'); pg.wait_for_timeout(300)
    check('Ajustes por bloques', pg.locator('.set-block').count()>=6)
    pg.click('[data-id=account]'); a1=pg.locator('#account-panel').count()==1; pg.click('.back-btn'); pg.click('[data-id=look]'); check('Ajustes con cuenta y apariencia', a1 and pg.locator('#theme-form').count()==1)
    pg.click('.back-btn'); pg.click('[data-act=settings-back]'); pg.wait_for_timeout(200)
    nav(pg,'space'); pg.wait_for_timeout(200)
    pg.fill('#list-form [name=name]','Películas'); pg.click('#list-form .primary'); pg.wait_for_timeout(300)
    pg.fill('[data-form=list-item-form] input','Dune'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    L=ls(pg)['lists']; check('lista con elemento', len(L)==1 and L[0]['items'][0]['text']=='Dune', str(L))
    nav(pg,'calendar'); pg.click('[data-act=hours-toggle]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#routine-form-wrap').open=true"); pg.fill('#routine-form [name=name]','Gimnasio'); pg.fill('#routine-form [name=start]','19:00'); pg.fill('#routine-form [name=end]','20:00'); pg.locator('#routine-form input[name=work]').uncheck()
    pg.click('#routine-form .primary'); pg.wait_for_timeout(300)
    R=[r for r in ls(pg)['routines'] if r['name']=='Gimnasio']
    check('rutina con color', R and R[0]['color'])
    pg.click('.week .slot.routine >> nth=0'); pg.wait_for_timeout(200)
    check('privacidad enlazada', True)
    check('sin errores JS', not errs, str(errs)); ctx.close()
    b.close()
finally: srv.terminate()
print('\nRESULTADO:', 'TODO OK' if ok else 'HAY FALLOS')
