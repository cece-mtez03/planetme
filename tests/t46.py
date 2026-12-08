import json, subprocess, time, shutil, re
from playwright.sync_api import sync_playwright
import os
SP = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = SP + "../"; SITE=SP+'site/'; BASE='http://127.0.0.1:8766'
ok=True
def gridclick(pg, hhmm):
    h,m=map(int,hhmm.split(':')); col=pg.locator('.day.today .gcol'); lo=int(pg.locator('.gweek').get_attribute('data-lo'))
    y=((h*60+m)-lo*60)*0.8; col.click(position={'x':20,'y':y}); pg.wait_for_timeout(200)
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
S_='/tmp/claude-0/-home-claude/4b5216e2-35e6-548f-8662-19d294c43659/scratchpad/'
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
    d=mk(); T=d['tasks']; print([ (t['id'],t['name'],t.get('date')) for t in T][:3])
    for i,m in enumerate((120,110,130)):
        T.append({"id":"h%d"%i,"name":"Corregir exámenes","done":True,"doneAt":"2026-11-%02d"%(10+i),"actual":m,"minutes":0,"priority":"Media","spaceId":T[0].get('spaceId'),"date":"2026-11-%02d"%(10+i)})
    ctx,pg,errs=page(d,w=1280,h=1400); nav(pg,'tasks'); pg.wait_for_timeout(200)
    first=pg.locator('.task-item:has([data-act=task-menu])').first
    name=first.locator('.task-main span').first.inner_text()
    first.locator('[data-act=task-menu]').click(); pg.wait_for_timeout(100); pg.locator('.task-menu [data-act=task-work]').first.click(); pg.wait_for_timeout(150)
    pg.click('.work-form [data-act=work-add][data-min="30"]'); pg.wait_for_timeout(200)
    t0=[t for t in ls(pg)['tasks'] if t['name']==name][0]
    check('sesión guardada y sigue pendiente',t0.get('sessions') and t0['sessions'][0]['min']==30 and not t0['done'],t0)
    check('muestra trabajada',('Trabajada 1 vez' in pg.inner_text('#app')))
    # otra sesión por formulario
    pg.locator('.task-item:has([data-act=task-menu])').first.locator('[data-act=task-menu]').click(); pg.wait_for_timeout(100); pg.locator('.task-menu [data-act=task-work]').first.click(); pg.wait_for_timeout(100)
    pg.fill('.work-form input[name=min]','45'); pg.click('.work-form .inline-min button'); pg.wait_for_timeout(200)
    check('2 sesiones 75 min',sum(x['min'] for x in [t for t in ls(pg)['tasks'] if t['name']==name][0]['sessions'])==75 and 'Trabajada 2 veces' in pg.inner_text('#app'))
    # completar con sesiones: actual = suma, sin preguntar
    pg.screenshot(path=S_+'t46_a.png')
    pg.locator('.task-item',has_text=name).first.locator('input[type=checkbox]').check(); pg.wait_for_timeout(300)
    t0=[t for t in ls(pg)['tasks'] if t['name']==name][0]
    check('actual = suma sin preguntar',t0['actual']==75 and pg.locator('.work-form [data-act=actual-set]').count()==0,t0.get('actual'))
    # completar sin sesiones: pregunta
    nm2=[t for t in ls(pg)['tasks'] if not t['done'] and not t.get('sessions')][0]['name']
    pg.locator('.task-item',has_text=nm2).first.locator('input[type=checkbox]').check(); pg.wait_for_timeout(300)
    check('pregunta cuánto tardaste',pg.locator('.work-form [data-act=actual-set]').count()>0)
    pg.screenshot(path=S_+'t46_b.png')
    pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); pg.click('.work-form [data-act=actual-set][data-min="60"]'); pg.wait_for_timeout(200)
    check('actual 60',[t for t in ls(pg)['tasks'] if t['name']==nm2][0]['actual']==60)
    # estimación al escribir
    nav(pg,'tasks'); pg.wait_for_timeout(300)
    inp=pg.locator('form input[name=name][placeholder="Nueva tarea…"]:visible').first
    inp.fill('Corregir examenes 3B'); inp.dispatch_event('input'); pg.wait_for_timeout(200)
    ht=pg.locator('.est-hint').first.inner_text(); print(ht)
    check('sueles tardar 2 h',('Sueles tardar' in ht and '2 h' in ht and '3 veces' in ht),ht)
    pg.locator('.est-hint [data-act=use-est]').first.click(); pg.wait_for_timeout(100)
    check('usar rellena minutos',pg.locator('form:has(input[name=name][placeholder="Nueva tarea…"]) select[name=minutes]').first.input_value()=='120')
    # repetida no hereda
    check('sin errores',not errs,errs)
    b.close()
finally: srv.terminate()
print('TODO OK' if ok else 'HAY FALLOS')
